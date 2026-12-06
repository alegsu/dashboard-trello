import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { auditWebsite, harvestEmailsForWebsite, computeGlobalOpportunityScore } from '@/utils/lwaAnalyzer';
import { findBusinessContactsViaAiSearch, getAiSearchConfig } from '@/utils/lwaAiSearch';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const PURE_SOCIAL_RE = /facebook\.com|instagram\.com|linkedin\.com|tiktok\.com|youtube\.com/i;

// POST /api/lwa/find-emails - Recupero approfondito email (Sito/Contatti/Privacy/Iubenda + AI Web Search per chi non ha mail o sito)
export async function POST(request) {
  try {
    const { leadIds, forceAi = false } = await request.json();
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'leadIds richiesto' }, { status: 400 });
    }

    const leads = await prisma.lwaLead.findMany({
      where: { id: { in: leadIds.slice(0, 5) } }
    });

    const aiConfig = await getAiSearchConfig();
    let foundCount = 0;
    let aiFoundCount = 0;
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

        const hasWebsite = Boolean(lead.website && String(lead.website).trim());
        const isPureSocial = hasWebsite && PURE_SOCIAL_RE.test(lead.website);

        let refreshedAudit = null;
        let harvested = {
          emails: [],
          pecEmails: [],
          emailSources: {},
          pagesChecked: [],
          mxValid: false,
          suggestedEmail: ''
        };

        // 1. Scansione profonda del sito web (se presente e non solo social)
        if (hasWebsite && !isPureSocial) {
          if (!lead.reachable) {
            refreshedAudit = await auditWebsite(lead.website, { includeWhois: false }).catch(() => null);
          }
          const baseForCrawl = refreshedAudit?.reachable ? refreshedAudit : audit;
          harvested = await harvestEmailsForWebsite({
            url: lead.website,
            finalUrl: baseForCrawl.url_final || lead.website,
            deep: true
          }).catch(() => harvested);
        }

        const baseAudit = refreshedAudit?.reachable ? refreshedAudit : audit;
        const siteEmailsFound = Array.from(
          new Set([...(harvested.emails || []), ...(baseAudit?.contacts?.emails || [])].filter(Boolean))
        );

        // 2. AI Web Search (Google Search Grounding / OpenAI Web Search) — stile Google AI Overview!
        // Scatta automaticamente se non abbiamo trovato email sul sito, o se l'attività non ha sito / ha solo Facebook, oppure se richiesto esplicitamente (forceAi)
        let aiResult = null;
        const shouldRunAi = aiConfig.enabled && (forceAi || siteEmailsFound.length === 0 || !hasWebsite || isPureSocial);
        if (shouldRunAi) {
          aiResult = await findBusinessContactsViaAiSearch({
            name: lead.name,
            city: lead.city,
            province: lead.province,
            cap: lead.cap,
            address: lead.address,
            category: lead.category,
            website: lead.website,
            config: aiConfig
          }).catch(() => null);
          if (aiResult?.emails?.length > 0) {
            aiFoundCount++;
          }
        }

        // Unisci email trovate preservando eventuali email inserite manualmente
        const manualEmails = existingEmails.filter(e => existingSources[e] === 'Manuale');
        const mergedEmails = Array.from(
          new Set([
            ...manualEmails,
            ...(harvested.emails || []),
            ...(aiResult?.emails || []),
            ...(baseAudit?.contacts?.emails || []),
            ...existingEmails
          ].filter(Boolean))
        ).slice(0, 8);

        const mergedPec = Array.from(
          new Set([
            ...(harvested.pecEmails || []),
            ...(aiResult?.pecEmails || []),
            ...(baseAudit?.contacts?.pecEmails || []),
            ...existingPec
          ].filter(Boolean))
        ).slice(0, 4);

        const mergedSources = {
          ...(baseAudit?.contacts?.emailSources || {}),
          ...(harvested.emailSources || {}),
          ...(aiResult?.emailSources || {}),
          ...existingSources
        };

        if (mergedEmails.length > existingEmails.length) {
          foundCount++;
        }

        const discoveredWebsite =
          (!hasWebsite || isPureSocial) && aiResult?.website ? aiResult.website : (baseAudit?.contacts?.discoveredWebsite || '');

        const nextAudit = {
          ...baseAudit,
          contacts: {
            ...(baseAudit.contacts || {}),
            emails: mergedEmails,
            pecEmails: mergedPec,
            emailSources: mergedSources,
            mxValid: Boolean(harvested.mxValid || baseAudit?.contacts?.mxValid),
            suggestedEmail: mergedEmails.length === 0 ? (harvested.suggestedEmail || baseAudit?.contacts?.suggestedEmail || '') : '',
            discoveredWebsite: discoveredWebsite || undefined,
            aiSearchedAt: aiResult?.attempted ? new Date().toISOString() : (baseAudit?.contacts?.aiSearchedAt || undefined),
            aiProvider: aiResult?.provider || baseAudit?.contacts?.aiProvider || undefined,
            emailCheckedAt: new Date().toISOString()
          }
        };

        const updateData = {
          auditJson: JSON.stringify(nextAudit)
        };

        // Se il telefono era vuoto e l'AI lo ha trovato, salvalo!
        if (!lead.phone && aiResult?.phone) {
          updateData.phone = aiResult.phone;
        }

        // Se il sito era KO (o http://) e ora è raggiungibile in HTTPS, aggiorna punteggi e URL pulito
        if (refreshedAudit?.reachable) {
          if (refreshedAudit.url_final?.startsWith('https://') && lead.website?.startsWith('http://')) {
            updateData.website = refreshedAudit.url_final;
          }
          if (!lead.reachable) {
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
            if (opp.convertedLeadId) {
              await prisma.lead.update({
                where: { id: opp.convertedLeadId },
                data: { email: mergedEmails[0] }
              }).catch(() => {});
            }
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
      aiFoundCount,
      aiEnabled: aiConfig.enabled,
      aiProvider: aiConfig.hasGemini ? 'Google AI' : (aiConfig.hasOpenAI ? 'AI Web' : ''),
      syncedOpportunities
    });
  } catch (error) {
    console.error('[LWA Find Emails POST]', error);
    return NextResponse.json({ error: error.message || 'Errore durante la ricerca approfondita email' }, { status: 500 });
  }
}
