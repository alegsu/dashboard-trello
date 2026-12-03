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
        const audit = await auditWebsite(lead.website, { includeWhois: false });
        const techHealth = audit.reachable ? Math.max(0, 100 - (audit.opportunity_score || 0)) : 0;
        const computed = computeGlobalOpportunityScore({
          technicalScore: techHealth,
          designRating: lead.designRating || 'NONE',
          reachable: Boolean(audit.reachable),
          hasWebsite: Boolean(lead.website)
        });
        const saved = await prisma.lwaLead.update({
          where: { id: lead.id },
          data: {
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
