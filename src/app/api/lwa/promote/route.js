import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { mapLwaLeadToOpportunity } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';

// POST /api/lwa/promote - Passa uno o più siti analizzati direttamente nelle Opportunità CRM
export async function POST(request) {
  try {
    const { leadIds, brand = 'ShinyUp', workspace, spottedById = null } = await request.json();
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'Seleziona almeno un sito da passare in Opportunità' }, { status: 400 });
    }

    const leads = await prisma.lwaLead.findMany({
      where: { id: { in: leadIds } }
    });

    const createdOpportunities = [];
    const updatedLeadIds = {};

    for (const lead of leads) {
      // Se già collegato a un'opportunità ancora esistente, salta duplicati
      if (lead.opportunityId) {
        const existingOpp = await prisma.opportunity.findUnique({ where: { id: lead.opportunityId } });
        if (existingOpp) {
          updatedLeadIds[lead.id] = existingOpp.id;
          continue;
        }
      }

      const targetBrand = lead.workspace || workspace || brand || 'ShinyUp';
      const payload = mapLwaLeadToOpportunity(lead, { brand: targetBrand, spottedById });
      const created = await prisma.opportunity.create({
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
        data: { opportunityId: created.id }
      });

      updatedLeadIds[lead.id] = created.id;
      createdOpportunities.push({
        ...created,
        flags: payload.flags,
        services: payload.services
      });
    }

    return NextResponse.json({
      createdCount: createdOpportunities.length,
      opportunities: createdOpportunities,
      leadOpportunityMap: updatedLeadIds
    });
  } catch (error) {
    console.error('[LWA Promote POST]', error);
    return NextResponse.json({ error: error.message || 'Errore passaggio in Opportunità' }, { status: 500 });
  }
}
