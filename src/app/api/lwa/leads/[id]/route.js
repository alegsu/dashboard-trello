import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { auditWebsite, computeGlobalOpportunityScore, normalizeUrl } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// PUT /api/lwa/leads/[id] - Aggiorna designRating, email, website (con eventuale ri-analisi) e/o phone, sincronizzando con Opportunità e Pipeline
export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();
    const { designRating, email, website, phone, reaudit = false } = body;

    const hasDesignUpdate = designRating !== undefined;
    const hasEmailUpdate = email !== undefined;
    const hasWebsiteUpdate = website !== undefined;
    const hasPhoneUpdate = phone !== undefined;

    if (!hasDesignUpdate && !hasEmailUpdate && !hasWebsiteUpdate && !hasPhoneUpdate) {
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

    const leadUpdateData = {};
    let nextWebsite = existing.website || '';
    let nextPhone = existing.phone || '';
    let nextReachable = Boolean(existing.reachable);
    let freshAudit = null;

    // 1. Aggiornamento Sito Web (con eventuale analisi immediata!)
    if (hasWebsiteUpdate) {
      const rawWeb = String(website || '').trim();
      nextWebsite = rawWeb ? normalizeUrl(rawWeb) : '';
      leadUpdateData.website = nextWebsite;

      if (reaudit && nextWebsite) {
        const prevEmails = Array.isArray(audit?.contacts?.emails) ? audit.contacts.emails : [];
        const prevSources = audit?.contacts?.emailSources || {};
        const preservedEmails = prevEmails.filter(e => {
          const src = String(prevSources[e] || '');
          return src === 'Manuale' || src.startsWith('AI Web') || src.startsWith('Google AI');
        });

        freshAudit = await auditWebsite(nextWebsite, { includeWhois: false });
        if (preservedEmails.length > 0) {
          freshAudit.contacts = {
            ...(freshAudit.contacts || { emails: [], phones: [], socials: {} }),
            emails: Array.from(new Set([...preservedEmails, ...(freshAudit.contacts?.emails || [])])).slice(0, 8),
            emailSources: { ...(freshAudit.contacts?.emailSources || {}), ...prevSources }
          };
        }
        if (freshAudit.reachable && freshAudit.url_final?.startsWith('https://')) {
          nextWebsite = freshAudit.url_final;
          leadUpdateData.website = nextWebsite;
        }
        audit = freshAudit;
        nextReachable = Boolean(freshAudit.reachable);
        leadUpdateData.analyzed = true;
        leadUpdateData.reachable = nextReachable;
        leadUpdateData.httpStatus = freshAudit.http_status;
        leadUpdateData.loadTimeMs = freshAudit.load_time_ms;
        leadUpdateData.normativaGrade = freshAudit.normativa?.grade || 'nd';
        leadUpdateData.normativaScore = freshAudit.normativa?.score || 0;
        leadUpdateData.cmsGrade = freshAudit.cms?.grade || 'nd';
        leadUpdateData.cmsSummary = freshAudit.cms?.summary || '';
        leadUpdateData.responsiveGrade = freshAudit.responsive?.grade || 'nd';
        leadUpdateData.responsiveScore = freshAudit.responsive?.score || 0;
        leadUpdateData.aggiornamentoGrade = freshAudit.aggiornamento?.grade || 'nd';
        leadUpdateData.aggiornamentoScore = freshAudit.aggiornamento?.score || 0;
        leadUpdateData.auditJson = JSON.stringify(audit);
      } else if (!nextWebsite) {
        nextReachable = false;
        leadUpdateData.reachable = false;
      }
    }

    // 2. Aggiornamento Telefono
    if (hasPhoneUpdate) {
      nextPhone = String(phone || '').trim().slice(0, 40);
      leadUpdateData.phone = nextPhone;
    }

    const nextDesign = hasDesignUpdate ? designRating : (existing.designRating || 'NONE');
    const techHealth = freshAudit
      ? (freshAudit.reachable ? Math.max(0, 100 - (freshAudit.opportunity_score || 0)) : 0)
      : (existing.technicalScore > 0
          ? existing.technicalScore
          : (nextReachable ? Math.max(0, 100 - (audit.opportunity_score ?? existing.opportunityScore ?? 0)) : 0));

    const computed = computeGlobalOpportunityScore({
      technicalScore: techHealth,
      designRating: nextDesign,
      reachable: nextReachable,
      hasWebsite: Boolean(nextWebsite)
    });

    if (hasDesignUpdate || freshAudit || (hasWebsiteUpdate && !nextWebsite)) {
      leadUpdateData.designRating = nextDesign;
      leadUpdateData.technicalScore = techHealth;
      leadUpdateData.opportunityScore = computed.opportunityScore;
      leadUpdateData.opportunityLabel = computed.opportunityLabel;
    }

    // 3. Aggiornamento Email manuale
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

    // Sincronizza con Opportunità e Pipeline se già collegata
    let syncedOpportunity = null;
    if (existing.opportunityId) {
      const opp = await prisma.opportunity.findUnique({ where: { id: existing.opportunityId } });
      if (opp) {
        let flags = [];
        let services = [];
        try { flags = JSON.parse(opp.flags || '[]'); } catch {}
        try { services = JSON.parse(opp.services || '[]'); } catch {}

        const oppUpdateData = {};
        const pipelineUpdateData = {};
        if (hasDesignUpdate || freshAudit) {
          if (nextDesign === 'BRUTTO' || nextDesign === 'DATATO') {
            if (!flags.includes('DESIGN_BRUTTO')) flags.push('DESIGN_BRUTTO');
            if (!services.includes('Sito Web / Restyling')) services.push('Sito Web / Restyling');
          } else if (hasDesignUpdate) {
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
          pipelineUpdateData.email = cleanedManualEmail || null;
        }
        if (hasWebsiteUpdate) {
          oppUpdateData.website = nextWebsite || null;
          pipelineUpdateData.website = nextWebsite || null;
        }
        if (hasPhoneUpdate) {
          oppUpdateData.phone = nextPhone || null;
          pipelineUpdateData.phone = nextPhone || null;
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
        if (Object.keys(pipelineUpdateData).length > 0 && opp.convertedLeadId) {
          await prisma.lead.update({
            where: { id: opp.convertedLeadId },
            data: pipelineUpdateData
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
