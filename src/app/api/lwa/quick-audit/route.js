import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { auditWebsite, computeGlobalOpportunityScore, deriveBrandNameFromAudit, normalizeUrl } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/lwa/quick-audit - Analisi istantanea di un singolo sito web (con WHOIS/Hosting incluso!)
export async function POST(request) {
  try {
    const body = await request.json();
    const { url, businessName = '', sector = '', city = '', designRating = 'NONE', includeWhois = true, workspace = 'ShinyUp' } = body;

    if (!url || !String(url).trim()) {
      return NextResponse.json({ error: 'Inserisci un URL valido da analizzare' }, { status: 400 });
    }

    const normalized = normalizeUrl(url);
    const audit = await auditWebsite(normalized, { includeWhois: Boolean(includeWhois) });
    const derivedName = deriveBrandNameFromAudit({
      businessName,
      siteName: audit.site_name,
      pageTitle: audit.page_title,
      url: audit.url_final || normalized
    });

    const level2 = audit.whois && Object.keys(audit.whois).length > 0 ? { whois: audit.whois } : null;

    const validDesign = ['NONE', 'MODERNO', 'DATATO', 'BRUTTO'].includes(designRating) ? designRating : 'NONE';
    const techHealth = audit.reachable ? Math.max(0, 100 - (audit.opportunity_score || 0)) : 0;
    const computed = computeGlobalOpportunityScore({
      technicalScore: techHealth,
      designRating: validDesign,
      reachable: Boolean(audit.reachable),
      hasWebsite: Boolean(normalized)
    });

    const saved = await prisma.lwaLead.create({
      data: {
        workspace: String(workspace || 'ShinyUp').trim() || 'ShinyUp',
        campaignId: null, // Standalone single-site quick audit
        name: derivedName.slice(0, 120),
        category: String(sector || '').trim(),
        city: String(city || '').trim(),
        website: audit.url_final || normalized,
        phone: audit.contacts?.phones?.[0] || '',
        analyzed: true,
        reachable: Boolean(audit.reachable),
        httpStatus: audit.http_status,
        loadTimeMs: audit.load_time_ms,
        technicalScore: techHealth,
        designRating: validDesign,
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
        auditJson: JSON.stringify(audit),
        level2Json: level2 ? JSON.stringify(level2) : null
      }
    });

    return NextResponse.json({
      lead: {
        ...saved,
        audit,
        level2
      }
    }, { status: 201 });
  } catch (error) {
    console.error('[LWA Quick Audit POST]', error);
    return NextResponse.json({ error: error.message || 'Errore analisi sito web' }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) return NextResponse.json({ error: 'ID richiesto' }, { status: 400 });
    await prisma.lwaLead.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Errore eliminazione analisi' }, { status: 500 });
  }
}
