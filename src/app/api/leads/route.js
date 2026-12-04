import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { backfillWorkspaceOutreachToPipeline } from '@/utils/outreachPipelineSync';

export const dynamic = 'force-dynamic';

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = searchParams.get('workspace');

    // Backfill automatico una-tantum per eventuali email Sitoh!/LWA inviate prima del sync automatico
    if (workspace && workspace !== 'ALL') {
      await backfillWorkspaceOutreachToPipeline(workspace).catch(() => {});
    }

    const [leads, outreachList] = await Promise.all([
      prisma.lead.findMany({
        where: workspace && workspace !== 'ALL' ? { brand: workspace } : undefined,
        include: {
          assignedTo: true
        },
        orderBy: [
          { stageEnteredAt: 'asc' },
          { createdAt: 'asc' }
        ]
      }),
      prisma.lwaOutreachEmail.findMany({
        where: {
          ...(workspace && workspace !== 'ALL' ? { workspace } : {}),
          status: { in: ['SENT', 'REPLIED', 'DECLINED'] }
        },
        select: {
          id: true,
          pipelineLeadId: true,
          toEmail: true,
          businessName: true,
          website: true,
          subject: true,
          status: true,
          sentAt: true,
          repliedAt: true,
          replySnippet: true,
          declinedAt: true
        },
        orderBy: { sentAt: 'desc' },
        take: 400
      })
    ]);

    // Aggrega storico email per lead (match per pipelineLeadId oppure email)
    const byLeadId = new Map();
    const byEmail = new Map();
    for (const em of outreachList) {
      if (em.pipelineLeadId) {
        if (!byLeadId.has(em.pipelineLeadId)) byLeadId.set(em.pipelineLeadId, []);
        byLeadId.get(em.pipelineLeadId).push(em);
      }
      const normEm = String(em.toEmail || '').trim().toLowerCase();
      if (normEm) {
        if (!byEmail.has(normEm)) byEmail.set(normEm, []);
        byEmail.get(normEm).push(em);
      }
    }

    const enrichedLeads = leads.map((lead) => {
      const matched =
        byLeadId.get(lead.id) ||
        (lead.email ? byEmail.get(String(lead.email).trim().toLowerCase()) : null) ||
        [];

      if (matched.length === 0) {
        return { ...lead, outreachSummary: null };
      }

      const latest = matched[0];
      const repliedEntry = matched.find(m => m.status === 'REPLIED');
      const declinedEntry = matched.find(m => m.status === 'DECLINED');
      const effectiveStatus = repliedEntry
        ? 'REPLIED'
        : declinedEntry
          ? 'DECLINED'
          : 'SENT';

      return {
        ...lead,
        outreachSummary: {
          totalSent: matched.length,
          status: effectiveStatus,
          lastSentAt: latest.sentAt,
          subject: latest.subject,
          website: latest.website || '',
          repliedAt: repliedEntry?.repliedAt || null,
          replySnippet: repliedEntry?.replySnippet || '',
          declinedAt: declinedEntry?.declinedAt || null
        }
      };
    });

    return NextResponse.json(enrichedLeads);
  } catch (error) {
    console.error('Error fetching leads:', error);
    return NextResponse.json({ error: 'Errore durante il fetch dei lead' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      companyName,
      contactName,
      email,
      phone,
      value,
      source,
      brand,
      status,
      assignedToId,
      notes,
      nextActionDate,
      appointmentDate,
      appointmentNote
    } = body;

    if (!companyName) {
      return NextResponse.json({ error: 'Il nome azienda è obbligatorio' }, { status: 400 });
    }

    const newLead = await prisma.lead.create({
      data: {
        companyName,
        contactName,
        email,
        phone,
        value: value ? parseFloat(value) : null,
        source,
        brand: brand || 'ShinyUp',
        status: status || 'LEAD',
        stageEnteredAt: new Date(),
        notes,
        assignedToId: assignedToId || null,
        nextActionDate: nextActionDate ? new Date(nextActionDate) : null,
        appointmentDate: appointmentDate ? new Date(appointmentDate) : null,
        appointmentNote: appointmentNote || null
      },
      include: {
        assignedTo: true
      }
    });

    return NextResponse.json(newLead);
  } catch (error) {
    console.error('Error creating lead:', error);
    return NextResponse.json({ error: 'Errore durante la creazione del lead' }, { status: 500 });
  }
}
