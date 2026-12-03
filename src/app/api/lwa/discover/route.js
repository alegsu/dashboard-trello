import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { discoverBusinesses } from '@/utils/lwaPlaces';
import { findGmbCategory } from '@/utils/gmbCategories';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      category,
      googleType = null,
      strictCategory = false,
      region = '',
      caps = '',
      city = '',
      strictCapFilter = false,
      excludeKeywords = '',
      companiesOnly = false,
      maxResults = 25,
      createdById = null,
      workspace = 'ShinyUp'
    } = body;

    if (!category || !String(category).trim()) {
      return NextResponse.json({ error: 'Seleziona o inserisci una categoria Google My Business (es. Hotel, Ristorante, Idraulico)' }, { status: 400 });
    }

    const matchedGmb = findGmbCategory(category);
    const resolvedGoogleType = googleType || matchedGmb?.googleType || null;

    const setting = await prisma.systemSetting.findUnique({ where: { key: 'GOOGLE_PLACES_API_KEY' } });
    const apiKey = setting?.value || process.env.GOOGLE_PLACES_API_KEY || '';
    if (!apiKey) {
      return NextResponse.json(
        { error: 'Google Places API Key non configurata. Clicca su "Impostazioni API" per inserirla.' },
        { status: 400 }
      );
    }

    const places = await discoverBusinesses({
      apiKey,
      categoryQuery: String(category).trim(),
      googleType: resolvedGoogleType,
      strictCategory: Boolean(strictCategory && resolvedGoogleType),
      region: String(region || '').trim(),
      capsText: String(caps || '').trim(),
      city: String(city || '').trim(),
      strictCapFilter: Boolean(strictCapFilter),
      excludeKeywords: String(excludeKeywords || ''),
      companiesOnly: Boolean(companiesOnly),
      maxResults: Math.min(60, Math.max(5, parseInt(maxResults, 10) || 25))
    });

    const cleanWorkspace = String(workspace || 'ShinyUp').trim() || 'ShinyUp';

    const campaign = await prisma.lwaCampaign.create({
      data: {
        workspace: cleanWorkspace,
        category: String(category).trim(),
        region: String(region || city || '').trim(),
        caps: String(caps || '').trim(),
        totalFound: places.length,
        totalAnalyzed: 0,
        status: places.length > 0 ? 'RUNNING' : 'DONE',
        createdById: createdById || null
      }
    });

    const createdLeads = [];
    for (const p of places) {
      const lead = await prisma.lwaLead.create({
        data: {
          workspace: cleanWorkspace,
          campaignId: campaign.id,
          placeId: p.placeId || null,
          name: p.name,
          category: p.category || String(category).trim(),
          address: p.address || '',
          cap: p.cap || '',
          city: p.city || '',
          province: p.province || '',
          region: p.region || '',
          phone: p.phone || '',
          website: p.website || '',
          googleMapsUrl: p.googleMapsUrl || '',
          rating: p.rating,
          ratingCount: p.ratingCount,
          analyzed: false
        }
      });
      createdLeads.push({ ...lead, audit: null, level2: null });
    }

    return NextResponse.json({ campaign, leads: createdLeads }, { status: 201 });
  } catch (error) {
    console.error('[LWA Discover POST]', error);
    return NextResponse.json({ error: error.message || 'Errore ricerca aziende' }, { status: 500 });
  }
}
