import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { computeGlobalOpportunityScore } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';

// PUT /api/lwa/leads/[id] - Aggiorna designRating e/o email manuale, sincronizzando con l'Opportunità collegata
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { designRating, email } = body;

    const hasDesignUpdate = designRating !== undefined;
    const hasEmailUpdate = email !== undefined;

    if (!hasDesignUpdate && !hasEmailUpdate) {
      return NextResponse.json({ error: 'Nessun campo da aggiornare' }, { status: 400 });
    }

    if (hasDesignUpdate && !['NONE', 'MODERNO', 'DATATO', 'BRUTTO'].includes(designRating)) {
      return NextResponse.json({ error: 'Valutazione design non valida' }, { status: 400 });
    }

    const existing = await prisma.lwaLead.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: 'Analisi non trovata' }, { status: 404 });
    }

    let audit = {};
    try { audit = existing.auditJson ? JSON.parse(existing.auditJson) : {}; } catch {}

    const nextDesign = hasDesignUpdate ? designRating : (existing.designRating || 'NONE');
    const techHealth =
      existing.technicalScore > 0
        ? existing.technicalScore
        : (existing.reachable ? Math.max(0, 100 - (audit.opportunity_score ?? existing.opportunityScore ?? 0)) : 0);

    const computed = computeGlobalOpportunityScore({
      technicalScore: techHealth,
      designRating: nextDesign,
      reachable: Boolean(existing.reachable),
      hasWebsite: Boolean(existing.website)
    });

    const leadUpdateData = {};
    if (hasDesignUpdate) {
      leadUpdateData.designRating = nextDesign;
      leadUpdateData.technicalScore = techHealth;
      leadUpdateData.opportunityScore = computed.opportunityScore;
      leadUpdateData.opportunityLabel = computed.opportunityLabel;
    }

    let cleanedManualEmail = null;
    if (hasEmailUpdate) {
      const rawEmail = String(email || '').trim().toLowerCase();
      if (rawEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail)) {
        return NextResponse.json({ error: 'Formato email non valido' }, { status: 400 });
      }
      cleanedManualEmail = rawEmail;
      const prevContacts = audit.contacts || { emails: [], phones: [], socials: {} };
      const prevEmails = Array.isArray(prevContacts.emails) ? prevContacts.emails : [];
      const prevSources = { ...(prevContacts.emailSources || {}) };

      let nextEmails;
      if (rawEmail) {
        nextEmails = [rawEmail, ...prevEmails.filter(e => e.toLowerCase() !== rawEmail)].slice(0, 8);
        prevSources[rawEmail] = 'Manuale';
      } else {
        // Rimozione della prima email (o pulizia)
        nextEmails = prevEmails.slice(1);
      }

      audit = {
        ...audit,
        contacts: {
          ...prevContacts,
          emails: nextEmails,
          emailSources: prevSources,
          suggestedEmail: rawEmail ? '' : (prevContacts.suggestedEmail || '')
        }
      };
      leadUpdateData.auditJson = JSON.stringify(audit);
    }

    const updated = await prisma.lwaLead.update({
      where: { id },
      data: leadUpdateData
    });

    // Se già collegata a un'Opportunità nel Radar, sincronizza designRating e/o email!
    let syncedOpportunity = null;
    if (existing.opportunityId) {
      const opp = await prisma.opportunity.findUnique({ where: { id: existing.opportunityId } });
      if (opp) {
        let flags = [];
        let services = [];
        try { flags = JSON.parse(opp.flags || '[]'); } catch {}
        try { services = JSON.parse(opp.services || '[]'); } catch {}

        const oppUpdateData = {};
        if (hasDesignUpdate) {
          if (nextDesign === 'BRUTTO' || nextDesign === 'DATATO') {
            if (!flags.includes('DESIGN_BRUTTO')) flags.push('DESIGN_BRUTTO');
            if (!services.includes('Sito Web / Restyling')) services.push('Sito Web / Restyling');
          } else {
            flags = flags.filter(f => f !== 'DESIGN_BRUTTO');
          }
          const newPriority =
            computed.opportunityScore >= 55 ? 'ALTA' : computed.opportunityScore >= 30 ? 'MEDIA' : 'BASSA';
          oppUpdateData.designRating = nextDesign;
          oppUpdateData.technicalScore = techHealth;
          oppUpdateData.opportunityScore = computed.opportunityScore;
          oppUpdateData.priority = newPriority;
          oppUpdateData.flags = JSON.stringify(flags);
          oppUpdateData.services = JSON.stringify(services);
        }
        if (hasEmailUpdate && cleanedManualEmail !== null) {
          oppUpdateData.email = cleanedManualEmail || null;
        }

        if (Object.keys(oppUpdateData).length > 0) {
          const savedOpp = await prisma.opportunity.update({
            where: { id: opp.id },
            data: oppUpdateData,
            include: {
              spottedBy: { select: { id: true, name: true, email: true } }
            }
          });
          syncedOpportunity = { ...savedOpp, flags, services };
        }
        // Se l'opportunità era già in Pipeline, aggiorna anche l'email sul Lead in Pipeline!
        if (hasEmailUpdate && cleanedManualEmail !== null && opp.convertedLeadId) {
          await prisma.lead.update({
            where: { id: opp.convertedLeadId },
            data: { email: cleanedManualEmail || null }
          }).catch(() => {});
        }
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
    return NextResponse.json({ error: error.message || 'Errore aggiornamento lead' }, { status: 500 });
  }
}
