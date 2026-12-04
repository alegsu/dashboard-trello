import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { mapLwaLeadToOpportunity } from '@/utils/lwaAnalyzer';
import { ensureWorkspaceStage } from '@/utils/outreachPipelineSync';

export const dynamic = 'force-dynamic';

// POST /api/lwa/promote - Passa uno o più siti analizzati nelle Opportunità CRM e/o direttamente in Pipeline!
export async function POST(request) {
  try {
    const {
      leadIds,
      brand = 'ShinyUp',
      workspace,
      spottedById = null,
      sendToPipeline = false,
      pipelineStage = 'OPPORTUNITA'
    } = await request.json();

    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'Seleziona almeno un sito da trasferire' }, { status: 400 });
    }

    const leads = await prisma.lwaLead.findMany({
      where: { id: { in: leadIds } }
    });

    const createdOpportunities = [];
    const createdPipelineLeads = [];
    const updatedLeadIds = {};

    for (const lead of leads) {
      const targetBrand = lead.workspace || workspace || brand || 'ShinyUp';
      const payload = mapLwaLeadToOpportunity(lead, { brand: targetBrand, spottedById });

      // 1. Crea o recupera la scheda Opportunità (Radar)
      let opp = null;
      if (lead.opportunityId) {
        opp = await prisma.opportunity.findUnique({ where: { id: lead.opportunityId } });
      }

      if (!opp) {
        opp = await prisma.opportunity.create({
          data: {
            businessName: payload.businessName,
            sector: payload.sector,
            city: payload.city,
            website: payload.website,
            instagram: payload.instagram,
            facebook: payload.facebook,
            contactName: payload.contactName,
            email: payload.email,
            phone: payload.phone,
            brand: payload.brand,
            priority: payload.priority,
            status: payload.status,
            flags: JSON.stringify(payload.flags),
            services: JSON.stringify(payload.services),
            designRating: payload.designRating || 'NONE',
            technicalScore: payload.technicalScore ?? null,
            opportunityScore: payload.opportunityScore ?? null,
            notes: payload.notes,
            spottedById: payload.spottedById
          },
          include: {
            spottedBy: { select: { id: true, name: true, email: true } }
          }
        });

        await prisma.lwaLead.update({
          where: { id: lead.id },
          data: { opportunityId: opp.id }
        });

        createdOpportunities.push({
          ...opp,
          flags: payload.flags,
          services: payload.services
        });
      }

      updatedLeadIds[lead.id] = opp.id;

      // 2. Se richiesto, inserisci o aggiorna direttamente nella Pipeline CRM!
      if (sendToPipeline) {
        const targetSlug = pipelineStage || 'OPPORTUNITA';
        await ensureWorkspaceStage(targetBrand, {
          slug: targetSlug,
          label: targetSlug === 'OPPORTUNITA' ? '🎯 Opportunità' : 'Da Contattare',
          color: targetSlug === 'OPPORTUNITA' ? '#10b981' : '#64748b',
          followUpDays: 3,
          autoActionHint: 'Verifica leve commerciali e prepara primo approccio'
        });

        let pipelineLead = null;
        if (opp.convertedLeadId) {
          pipelineLead = await prisma.lead.findUnique({ where: { id: opp.convertedLeadId } });
        }
        if (!pipelineLead && payload.email) {
          pipelineLead = await prisma.lead.findFirst({
            where: { brand: targetBrand, email: { equals: payload.email, mode: 'insensitive' } }
          });
        }
        if (!pipelineLead) {
          pipelineLead = await prisma.lead.findFirst({
            where: { brand: targetBrand, companyName: { equals: payload.businessName, mode: 'insensitive' } }
          });
        }

        if (!pipelineLead) {
          const leadNotes = [
            payload.website ? `🌐 Sito web: ${payload.website}` : '🚫 Senza sito web',
            payload.sector ? `📂 Categoria: ${payload.sector}` : '',
            payload.city ? `📍 Zona: ${payload.city}` : '',
            '',
            payload.notes || ''
          ].filter(Boolean).join('\n');

          pipelineLead = await prisma.lead.create({
            data: {
              companyName: payload.businessName,
              email: payload.email || null,
              phone: payload.phone || null,
              brand: targetBrand,
              status: targetSlug,
              stageEnteredAt: new Date(),
              source: 'Analisi Web (LWA)',
              notes: leadNotes,
              assignedToId: spottedById || null
            },
            include: { assignedTo: true }
          });
          createdPipelineLeads.push(pipelineLead);
        } else if (payload.email && !pipelineLead.email) {
          pipelineLead = await prisma.lead.update({
            where: { id: pipelineLead.id },
            data: {
              email: payload.email,
              ...(!pipelineLead.phone && payload.phone ? { phone: payload.phone } : {})
            },
            include: { assignedTo: true }
          });
        }

        if (opp.convertedLeadId !== pipelineLead.id) {
          await prisma.opportunity.update({
            where: { id: opp.id },
            data: { convertedLeadId: pipelineLead.id, status: 'CONVERTITA' }
          });
        }
      }
    }

    return NextResponse.json({
      createdCount: createdOpportunities.length,
      pipelineCreatedCount: createdPipelineLeads.length,
      opportunities: createdOpportunities,
      pipelineLeads: createdPipelineLeads,
      leadOpportunityMap: updatedLeadIds
    });
  } catch (error) {
    console.error('[LWA Promote POST]', error);
    return NextResponse.json({ error: error.message || 'Errore passaggio in Opportunità / Pipeline' }, { status: 500 });
  }
}
