import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { DEFAULT_CRM_STAGES } from '@/utils/permissions';
import { outreachSuppressionKey } from '@/utils/outreachSuppression';
import { getWorkspaceMailConfig } from '../../../mail-config/route';

export const dynamic = 'force-dynamic';

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Cache-Control': 'no-store'
};

function excludedResponse() {
  return NextResponse.json({ error: 'Contatto disiscritto dagli inviti', status: 'UNSUBSCRIBED' }, {
    status: 409,
    headers: CORS_HEADERS
  });
}

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

function buildRedirectWithParams(rawTarget, { businessName, website, token }) {
  const normalized = /^https?:\/\//i.test(rawTarget) ? rawTarget : `https://${rawTarget}`;
  const parsed = new URL(normalized);
  if (businessName) parsed.searchParams.set('azienda', businessName);
  const cleanSite = String(website || '').replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  if (cleanSite) parsed.searchParams.set('sito', cleanSite);
  if (token) parsed.searchParams.set('token', token);
  return parsed.toString();
}

async function ensureStageForWorkspace(workspace, stageDef) {
  const existing = await prisma.crmStage.findMany({
    where: { workspace },
    orderBy: { order: 'asc' }
  });

  if (existing.length === 0) {
    await prisma.crmStage.createMany({
      data: DEFAULT_CRM_STAGES.map((s) => ({
        workspace,
        slug: s.slug,
        label: s.label,
        color: s.color,
        order: s.order,
        followUpDays: s.followUpDays,
        autoActionHint: s.autoActionHint
      })),
      skipDuplicates: true
    });
  }

  const found = await prisma.crmStage.findFirst({
    where: { workspace, slug: stageDef.slug }
  });

  if (!found) {
    const maxOrder = existing.reduce((m, s) => Math.max(m, s.order), 0);
    await prisma.crmStage.create({
      data: {
        workspace,
        slug: stageDef.slug,
        label: stageDef.label,
        color: stageDef.color,
        order: maxOrder + 1,
        followUpDays: stageDef.followUpDays ?? 0,
        autoActionHint: stageDef.autoActionHint || null
      }
    });
  }
}

async function moveOutreachToPipelineStage(outreach, { targetSlug, sourceLabel, noteLine, phone = '' }) {
  const workspace = outreach.workspace || 'Sitoh!';
  if (targetSlug === 'NO') {
    await ensureStageForWorkspace(workspace, {
      slug: 'NO',
      label: '🚫 No',
      color: '#dc2626',
      followUpDays: 0,
      autoActionHint: 'Ha cliccato "No, non mi interessa" dalla mail Sitoh!'
    });
  } else {
    await ensureStageForWorkspace(workspace, {
      slug: 'OPPORTUNITA',
      label: '🎯 Opportunità',
      color: '#10b981',
      followUpDays: 2,
      autoActionHint: 'Ha mostrato interesse dalla mail/landing Sitoh! — ricontatta subito'
    });
  }

  let lead = null;
  if (outreach.pipelineLeadId) {
    lead = await prisma.lead.findUnique({ where: { id: outreach.pipelineLeadId } });
  }
  if (!lead && outreach.toEmail) {
    lead = await prisma.lead.findFirst({
      where: {
        brand: workspace,
        OR: [
          { email: outreach.toEmail },
          { companyName: outreach.businessName }
        ]
      }
    });
  }

  const timestamp = new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome' });
  const appendedNote = `[${timestamp}] ${noteLine}`;

  if (lead) {
    lead = await prisma.lead.update({
      where: { id: lead.id },
      data: {
        status: targetSlug,
        stageEnteredAt: new Date(),
        ...(phone && !lead.phone ? { phone } : {}),
        notes: lead.notes ? `${lead.notes}\n\n${appendedNote}` : appendedNote
      }
    });
  } else {
    const initialNotes = [
      outreach.website ? `Sito web: ${outreach.website}` : '',
      `Email contattata: ${outreach.toEmail}`,
      `Oggetto mail: ${outreach.subject}`,
      '',
      appendedNote
    ].filter(Boolean).join('\n');

    lead = await prisma.lead.create({
      data: {
        companyName: outreach.businessName,
        email: outreach.toEmail,
        phone: phone || null,
        brand: workspace,
        status: targetSlug,
        stageEnteredAt: new Date(),
        source: sourceLabel,
        notes: initialNotes,
        assignedToId: outreach.sentById || null
      }
    });
  }

  return lead;
}

// GET /api/lwa/outreach/response/[token]
// - Se chiamato con ?action=no dal pulsante della mail: registra NO + sposta in Pipeline "🚫 No" + redirect immediato alla pagina configurata (es. su sitoh.it) o alla landing interna!
// - Altrimenti restituisce i dati JSON per la landing interna.
export async function GET(request, { params }) {
  try {
    const { token } = await params;
    const { searchParams } = new URL(request.url);
    const action = searchParams.get('action');
    const redirectParam = String(searchParams.get('redirect') || '').trim();

    const outreach = await prisma.lwaOutreachEmail.findUnique({
      where: { trackingToken: token }
    });

    if (!outreach) {
      if (action === 'no' && /^https?:\/\//i.test(redirectParam)) {
        return NextResponse.redirect(redirectParam);
      }
      return NextResponse.json({ error: 'Link non trovato o scaduto' }, { status: 404 });
    }

    const cfg = await getWorkspaceMailConfig(outreach.workspace);
    const replyEmail = cfg.replyTo || cfg.fromEmail || cfg.smtpUser || 'ciao@sitoh.it';

    if (action === 'reconsider') {
      const key = outreachSuppressionKey(outreach.workspace || 'Sitoh!', outreach.toEmail);
      if (await prisma.systemSetting.findUnique({ where: { key } })) return excludedResponse();
      const phone = String(searchParams.get('phone') || '').trim();
      const note = String(searchParams.get('note') || '').trim();
      const lead = await moveOutreachToPipelineStage(outreach, {
        targetSlug: 'OPPORTUNITA',
        sourceLabel: 'Landing Sitoh! (Ci ha ripensato - SÌ)',
        phone,
        noteLine: `🔥 CI HA RIPENSATO dalla landing Sitoh! Vuole vedere la demo gratuita a 99 €/mese.${phone ? ` Telefono: ${phone}.` : ''}${note ? ` Nota: ${note}` : ''}`
      });

      const snippet = [
        '🔥 CI HA RIPENSATO dalla landing Sitoh! Vuole vedere la demo gratuita a 99 €/mese!',
        phone ? `📞 Telefono lasciato: ${phone}` : '',
        note ? `💬 Nota: ${note}` : ''
      ].filter(Boolean).join('\n');

      await prisma.lwaOutreachEmail.update({
        where: { id: outreach.id },
        data: {
          status: 'REPLIED',
          repliedAt: new Date(),
          replyFrom: outreach.toEmail,
          replySubject: `🔥 Ci ha ripensato — Demo Sitoh! a 99€/mese (${outreach.businessName})`,
          replySnippet: snippet,
          pipelineLeadId: lead.id
        }
      });

      if (redirectParam && /^https?:\/\//i.test(redirectParam)) {
        return NextResponse.redirect(redirectParam);
      }
      return NextResponse.json(
        { ok: true, status: 'REPLIED', businessName: outreach.businessName },
        { headers: CORS_HEADERS }
      );
    }

    if (action === 'no') {
      if (outreach.status !== 'REPLIED' && outreach.status !== 'DECLINED') {
        const lead = await moveOutreachToPipelineStage(outreach, {
          targetSlug: 'NO',
          sourceLabel: 'Email Sitoh! (Click No)',
          noteLine: '🚫 Ha cliccato "No, non mi interessa" dalla mail di presentazione Sitoh! → inserito automaticamente nella pipeline NO.'
        });

        await prisma.lwaOutreachEmail.update({
          where: { id: outreach.id },
          data: {
            status: 'DECLINED',
            declinedAt: outreach.declinedAt || new Date(),
            pipelineLeadId: lead.id
          }
        });
      }

      const rawTarget = redirectParam || String(cfg.noRedirectUrl || 'https://sitoh.it/proposta-sitoh/').trim();
      if (rawTarget) {
        try {
          const finalUrl = buildRedirectWithParams(rawTarget, {
            businessName: outreach.businessName,
            website: outreach.website,
            token
          });
          return NextResponse.redirect(finalUrl);
        } catch {}
      }

      // Fallback alla landing interna Sitoh!
      const fallbackUrl = new URL(`/sitoh-response/${token}`, request.url);
      return NextResponse.redirect(fallbackUrl);
    }

    return NextResponse.json(
      {
        businessName: outreach.businessName,
        website: outreach.website,
        status: outreach.status,
        workspace: outreach.workspace,
        replyEmail,
        senderPhone: cfg.senderPhone || ''
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('[Outreach Response GET]', error);
    return NextResponse.json({ error: 'Errore caricamento pagina' }, { status: 500 });
  }
}

// POST /api/lwa/outreach/response/[token] - Registra la scelta o la disiscrizione dagli inviti.
export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json({ error: 'Richiesta non valida' }, { status: 400, headers: CORS_HEADERS });
    }
    const action = body.action ?? 'no';
    if (!['no', 'reconsider', 'unsubscribe'].includes(action)) {
      return NextResponse.json({ error: 'Scelta non valida' }, { status: 400, headers: CORS_HEADERS });
    }
    const phone = String(body.phone || '').trim();
    const note = String(body.note || '').trim();

    const outreach = await prisma.lwaOutreachEmail.findUnique({
      where: { trackingToken: token }
    });

    if (!outreach) {
      return NextResponse.json({ error: 'Link non trovato' }, { status: 404, headers: CORS_HEADERS });
    }

    const workspace = outreach.workspace || 'Sitoh!';
    const key = outreachSuppressionKey(workspace, outreach.toEmail);
    if (action === 'unsubscribe') {
      const now = new Date();
      const changes = [
        prisma.systemSetting.upsert({ where: { key }, create: { key, value: now.toISOString() }, update: {} }),
        prisma.lwaOutreachEmail.update({
          where: { id: outreach.id },
          data: { status: 'DECLINED', declinedAt: outreach.declinedAt || now }
        })
      ];
      if (outreach.pipelineLeadId) {
        changes.push(prisma.lead.updateMany({
          where: { id: outreach.pipelineLeadId, brand: workspace, status: { not: 'NO' } },
          data: { status: 'NO', stageEnteredAt: now }
        }));
      }
      await prisma.$transaction(changes);
      return NextResponse.json({ ok: true, status: 'UNSUBSCRIBED' }, { headers: CORS_HEADERS });
    }
    if (action === 'reconsider' && await prisma.systemSetting.findUnique({ where: { key } })) {
      return excludedResponse();
    }

    const cfg = await getWorkspaceMailConfig(outreach.workspace);
    const replyEmail = cfg.replyTo || cfg.fromEmail || cfg.smtpUser || 'ciao@sitoh.it';

    if (action === 'no') {
      // Se aveva già ripensato/risposto positivamente, non sovrascrivere con NO se è un semplice refresh
      if (outreach.status === 'REPLIED' && !body.force) {
        return NextResponse.json({
          ok: true,
          status: outreach.status,
          businessName: outreach.businessName,
          website: outreach.website,
          replyEmail,
          senderPhone: cfg.senderPhone || ''
        }, { headers: CORS_HEADERS });
      }

      const lead = await moveOutreachToPipelineStage(outreach, {
        targetSlug: 'NO',
        sourceLabel: 'Email Sitoh! (Click No)',
        noteLine: '🚫 Ha cliccato "No, non mi interessa" dalla mail di presentazione Sitoh! → inserito automaticamente nella pipeline NO.'
      });

      await prisma.lwaOutreachEmail.update({
        where: { id: outreach.id },
        data: {
          status: 'DECLINED',
          declinedAt: outreach.declinedAt || new Date(),
          pipelineLeadId: lead.id
        }
      });

      return NextResponse.json({
        ok: true,
        status: 'DECLINED',
        businessName: outreach.businessName,
        website: outreach.website,
        replyEmail,
        senderPhone: cfg.senderPhone || ''
      }, { headers: CORS_HEADERS });
    }

    // ACTION === 'reconsider': il prospect sulla landing del "NO" ci ha ripensato e vuole la demo a 99€/mese!
    const lead = await moveOutreachToPipelineStage(outreach, {
      targetSlug: 'OPPORTUNITA',
      sourceLabel: 'Landing Sitoh! (Ci ha ripensato - SÌ)',
      phone,
      noteLine: `🔥 CI HA RIPENSATO dalla landing Sitoh! Vuole vedere la demo gratuita a 99 €/mese.${phone ? ` Telefono: ${phone}.` : ''}${note ? ` Nota: ${note}` : ''}`
    });

    const snippet = [
      '🔥 CI HA RIPENSATO dalla landing Sitoh! Vuole vedere la demo gratuita a 99 €/mese!',
      phone ? `📞 Telefono lasciato: ${phone}` : '',
      note ? `💬 Nota: ${note}` : ''
    ].filter(Boolean).join('\n');

    await prisma.lwaOutreachEmail.update({
      where: { id: outreach.id },
      data: {
        status: 'REPLIED',
        repliedAt: new Date(),
        replyFrom: outreach.toEmail,
        replySubject: `🔥 Ci ha ripensato — Demo Sitoh! a 99€/mese (${outreach.businessName})`,
        replySnippet: snippet,
        pipelineLeadId: lead.id
      }
    });

    return NextResponse.json(
      {
        ok: true,
        status: 'REPLIED',
        businessName: outreach.businessName,
        website: outreach.website,
        replyEmail,
        senderPhone: cfg.senderPhone || ''
      },
      { headers: CORS_HEADERS }
    );
  } catch (error) {
    console.error('[Outreach Response POST]', error);
    return NextResponse.json({ error: 'Errore registrazione risposta' }, { status: 500, headers: CORS_HEADERS });
  }
}
