import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { auditWebsite, computeGlobalOpportunityScore } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/lwa/audit-batch - Analizza un lotto di lead (es. 5 alla volta) in parallelo e salva su DB
export async function POST(request) {
  try {
    const { leadIds, campaignId } = await request.json();
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'leadIds richiesto' }, { status: 400 });
    }

    const leads = await prisma.lwaLead.findMany({
      where: { id: { in: leadIds.slice(0, 8) } }
    });

    const updatedLeads = await Promise.all(
      leads.map(async (lead) => {
        let prevAudit = {};
        try { prevAudit = lead.auditJson ? JSON.parse(lead.auditJson) : {}; } catch {}
        const prevEmails = Array.isArray(prevAudit?.contacts?.emails) ? prevAudit.contacts.emails : [];
        const prevSources = prevAudit?.contacts?.emailSources || {};
        const preservedEmails = prevEmails.filter(e => {
          const src = String(prevSources[e] || '');
          return src === 'Manuale' || src.startsWith('AI Web') || src.startsWith('Google AI');
        });

        const audit = await auditWebsite(lead.website, { includeWhois: false });
        if (preservedEmails.length > 0) {
          const mergedEmails = Array.from(new Set([...preservedEmails, ...(audit.contacts?.emails || [])])).slice(0, 8);
          audit.contacts = {
            ...(audit.contacts || { emails: [], phones: [], socials: {} }),
            emails: mergedEmails,
            emailSources: { ...(audit.contacts?.emailSources || {}), ...prevSources }
          };
        }

        // Se Google Places aveva salvato http:// ma il sito funziona regolarmente in HTTPS, aggiorna l'URL a https://
        let normalizedWebsite = lead.website;
        if (audit.reachable && audit.url_final?.startsWith('https://') && String(lead.website || '').toLowerCase().startsWith('http://')) {
          normalizedWebsite = audit.url_final;
        }

        const techHealth = audit.reachable ? Math.max(0, 100 - (audit.opportunity_score || 0)) : 0;
        const computed = computeGlobalOpportunityScore({
          technicalScore: techHealth,
          designRating: lead.designRating || 'NONE',
          reachable: Boolean(audit.reachable),
          hasWebsite: Boolean(normalizedWebsite)
        });
        const saved = await prisma.lwaLead.update({
          where: { id: lead.id },
          data: {
            website: normalizedWebsite,
            analyzed: true,
            reachable: Boolean(audit.reachable),
            httpStatus: audit.http_status,
            loadTimeMs: audit.load_time_ms,
            technicalScore: techHealth,
            opportunityScore: computed.opportunityScore,
            opportunityLabel: computed.opportunityLabel,
            normativaGrade: audit.normativa?.grade || 'nd',
            normativaScore: audit.normativa?.score || 0,
            cmsGrade: audit.cms?.grade || 'nd',
            cmsSummary: audit.cms?.summary || '',
            responsiveGrade: audit.responsive?.grade || 'nd',
            responsiveScore: audit.responsive?.score || 0,
            aggiornamentoGrade: audit.aggiornamento?.grade || 'nd',
            aggiornamentoScore: audit.aggiornamento?.score || 0,
            auditJson: JSON.stringify(audit)
          }
        });

        // Se già collegata a un'Opportunità senza email, sincronizza la prima email trovata!
        const firstEmail = audit.contacts?.emails?.[0];
        if (saved.opportunityId && firstEmail) {
          const opp = await prisma.opportunity.findUnique({ where: { id: saved.opportunityId } });
          if (opp && !opp.email) {
            await prisma.opportunity.update({ where: { id: opp.id }, data: { email: firstEmail } });
          }
        }

        return {
          ...saved,
          audit,
          level2: saved.level2Json ? JSON.parse(saved.level2Json) : null
        };
      })
    );

    if (campaignId) {
      const analyzedCount = await prisma.lwaLead.count({
        where: { campaignId, analyzed: true }
      });
      const totalCount = await prisma.lwaLead.count({ where: { campaignId } });
      await prisma.lwaCampaign.update({
        where: { id: campaignId },
        data: {
          totalAnalyzed: analyzedCount,
          status: analyzedCount >= totalCount ? 'DONE' : 'RUNNING'
        }
      });
    }

    return NextResponse.json({ leads: updatedLeads });
  } catch (error) {
    console.error('[LWA Audit Batch POST]', error);
    return NextResponse.json({ error: error.message || 'Errore durante analisi lotto' }, { status: 500 });
  }
}
