import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { computeGlobalOpportunityScore } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';

// PUT /api/lwa/leads/[id] - Aggiorna la valutazione estetica/design e ricalcola il punteggio globale
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { designRating } = body;

    if (!['NONE', 'MODERNO', 'DATATO', 'BRUTTO'].includes(designRating)) {
      return NextResponse.json({ error: 'Valutazione design non valida' }, { status: 400 });
    }

    const existing = await prisma.lwaLead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Analisi non trovata' }, { status: 404 });
    }

    let audit = {};
    try { audit = existing.auditJson ? JSON.parse(existing.auditJson) : {}; } catch {}

    const techHealth =
      existing.technicalScore > 0
        ? existing.technicalScore
        : (existing.reachable ? Math.max(0, 100 - (audit.opportunity_score ?? existing.opportunityScore ?? 0)) : 0);

    const computed = computeGlobalOpportunityScore({
      technicalScore: techHealth,
      designRating,
      reachable: Boolean(existing.reachable),
      hasWebsite: Boolean(existing.website)
    });

    const updated = await prisma.lwaLead.update({
      where: { id },
      data: {
        designRating,
        technicalScore: techHealth,
        opportunityScore: computed.opportunityScore,
        opportunityLabel: computed.opportunityLabel
      }
    });

    // Se già collegata a un'Opportunità nel Radar, aggiorna anche designRating, punteggio, priorità e flag DESIGN_BRUTTO!
    let syncedOpportunity = null;
    if (existing.opportunityId) {
      const opp = await prisma.opportunity.findUnique({ where: { id: existing.opportunityId } });
      if (opp) {
        let flags = [];
        let services = [];
        try { flags = JSON.parse(opp.flags || '[]'); } catch {}
        try { services = JSON.parse(opp.services || '[]'); } catch {}

        if (designRating === 'BRUTTO' || designRating === 'DATATO') {
          if (!flags.includes('DESIGN_BRUTTO')) flags.push('DESIGN_BRUTTO');
          if (!services.includes('Sito Web / Restyling')) services.push('Sito Web / Restyling');
        } else {
          flags = flags.filter(f => f !== 'DESIGN_BRUTTO');
        }

        const newPriority =
          computed.opportunityScore >= 55 ? 'ALTA' : computed.opportunityScore >= 30 ? 'MEDIA' : 'BASSA';

        const savedOpp = await prisma.opportunity.update({
          where: { id: opp.id },
          data: {
            designRating,
            technicalScore: techHealth,
            opportunityScore: computed.opportunityScore,
            priority: newPriority,
            flags: JSON.stringify(flags),
            services: JSON.stringify(services)
          },
          include: {
            spottedBy: { select: { id: true, name: true, email: true } }
          }
        });
        syncedOpportunity = { ...savedOpp, flags, services };
      }
    }

    return NextResponse.json({
      lead: {
        ...updated,
        audit,
        level2: updated.level2Json ? JSON.parse(updated.level2Json) : null
      },
      syncedOpportunity
    });
  } catch (error) {
    console.error('[LWA Lead PUT]', error);
    return NextResponse.json({ error: error.message || 'Errore aggiornamento design' }, { status: 500 });
  }
}
