import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { auditWebsite, harvestEmailsForWebsite, computeGlobalOpportunityScore } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/lwa/find-emails - Recupero approfondito email (Contatti, Privacy, Iubenda, Cloudflare, Sitemap, MX)
export async function POST(request) {
  try {
    const { leadIds } = await request.json();
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'leadIds richiesto' }, { status: 400 });
    }

    const leads = await prisma.lwaLead.findMany({
      where: { id: { in: leadIds.slice(0, 6) } }
    });

    let foundCount = 0;
    const syncedOpportunities = [];

    const updatedLeads = await Promise.all(
      leads.map(async (lead) => {
        let audit = {};
        try {
          audit = lead.auditJson ? JSON.parse(lead.auditJson) : {};
        } catch {}

        const existingEmails = Array.isArray(audit?.contacts?.emails) ? audit.contacts.emails : [];
        const existingSources = audit?.contacts?.emailSources || {};
        const existingPec = Array.isArray(audit?.contacts?.pecEmails) ? audit.contacts.pecEmails : [];

        // Se il lead non ha sito web, restituiamo lo stato attuale senza errori
        if (!lead.website) {
          return {
            ...lead,
            audit,
            level2: lead.level2Json ? JSON.parse(lead.level2Json) : null
          };
        }

        // Se il sito era marcato non raggiungibile ma non è un social (tranne linktree), eseguiamo un audit fresco che include anche il recupero email!
        const isPureSocial = /facebook\.com|instagram\.com|linkedin\.com|tiktok\.com|youtube\.com/i.test(lead.website);
        let refreshedAudit = null;
        if (!lead.reachable && !isPureSocial) {
          refreshedAudit = await auditWebsite(lead.website, { includeWhois: false }).catch(() => null);
        }

        const baseAudit = refreshedAudit?.reachable ? refreshedAudit : audit;
        const harvested = await harvestEmailsForWebsite({
          url: lead.website,
          finalUrl: baseAudit.url_final || lead.website,
          deep: true
        }).catch(() => ({
          emails: [],
          pecEmails: [],
          emailSources: {},
          pagesChecked: [],
          mxValid: false,
          suggestedEmail: ''
        }));

        // Unisci email trovate preservando eventuali email inserite manualmente
        const manualEmails = existingEmails.filter(e => existingSources[e] === 'Manuale');
        const mergedEmails = Array.from(
          new Set([
            ...manualEmails,
            ...(harvested.emails || []),
            ...(baseAudit?.contacts?.emails || []),
            ...existingEmails
          ].filter(Boolean))
        ).slice(0, 8);

        const mergedPec = Array.from(
          new Set([
            ...(harvested.pecEmails || []),
            ...(baseAudit?.contacts?.pecEmails || []),
            ...existingPec
          ].filter(Boolean))
        ).slice(0, 4);

        const mergedSources = {
          ...(baseAudit?.contacts?.emailSources || {}),
          ...(harvested.emailSources || {}),
          ...existingSources
        };

        if (mergedEmails.length > existingEmails.length) {
          foundCount++;
        }

        const nextAudit = {
          ...baseAudit,
          contacts: {
            ...(baseAudit.contacts || {}),
            emails: mergedEmails,
            pecEmails: mergedPec,
            emailSources: mergedSources,
            mxValid: Boolean(harvested.mxValid),
            suggestedEmail: mergedEmails.length === 0 ? (harvested.suggestedEmail || '') : '',
            emailCheckedAt: new Date().toISOString()
          }
        };

        const updateData = {
          auditJson: JSON.stringify(nextAudit)
        };

        // Se il sito era KO e ora è raggiungibile, aggiorna anche i punteggi tecnici
        if (refreshedAudit?.reachable && !lead.reachable) {
          const techHealth = Math.max(0, 100 - (refreshedAudit.opportunity_score || 0));
          const computed = computeGlobalOpportunityScore({
            technicalScore: techHealth,
            designRating: lead.designRating || 'NONE',
            reachable: true,
            hasWebsite: Boolean(lead.website)
          });
          Object.assign(updateData, {
            analyzed: true,
            reachable: true,
            httpStatus: refreshedAudit.http_status,
            loadTimeMs: refreshedAudit.load_time_ms,
            technicalScore: techHealth,
            opportunityScore: computed.opportunityScore,
            opportunityLabel: computed.opportunityLabel,
            normativaGrade: refreshedAudit.normativa?.grade || 'nd',
            normativaScore: refreshedAudit.normativa?.score || 0,
            cmsGrade: refreshedAudit.cms?.grade || 'nd',
            cmsSummary: refreshedAudit.cms?.summary || '',
            responsiveGrade: refreshedAudit.responsive?.grade || 'nd',
            responsiveScore: refreshedAudit.responsive?.score || 0,
            aggiornamentoGrade: refreshedAudit.aggiornamento?.grade || 'nd',
            aggiornamentoScore: refreshedAudit.aggiornamento?.score || 0
          });
        }

        const saved = await prisma.lwaLead.update({
          where: { id: lead.id },
          data: updateData
        });

        // Sincronizza subito la mail trovata nella scheda Opportunità / Pipeline se già collegata e priva di email!
        if (saved.opportunityId && mergedEmails.length > 0) {
          const opp = await prisma.opportunity.findUnique({ where: { id: saved.opportunityId } });
          if (opp && !opp.email) {
            const savedOpp = await prisma.opportunity.update({
              where: { id: opp.id },
              data: { email: mergedEmails[0] },
              include: { spottedBy: { select: { id: true, name: true, email: true } } }
            });
            let flags = [];
            let services = [];
            try { flags = JSON.parse(savedOpp.flags || '[]'); } catch {}
            try { services = JSON.parse(savedOpp.services || '[]'); } catch {}
            syncedOpportunities.push({ ...savedOpp, flags, services });
          }
        }

        return {
          ...saved,
          audit: nextAudit,
          level2: saved.level2Json ? JSON.parse(saved.level2Json) : null
        };
      })
    );

    return NextResponse.json({
      leads: updatedLeads,
      foundCount,
      syncedOpportunities
    });
  } catch (error) {
    console.error('[LWA Find Emails POST]', error);
    return NextResponse.json({ error: error.message || 'Errore durante la ricerca approfondita email' }, { status: 500 });
  }
}
