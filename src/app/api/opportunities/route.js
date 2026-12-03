import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

function parseArray(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function serializeOpportunity(opp) {
  return {
    ...opp,
    flags: parseArray(opp.flags),
    services: parseArray(opp.services)
  };
}

export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const workspace = searchParams.get('workspace');

    const list = await prisma.opportunity.findMany({
      where: workspace && workspace !== 'ALL' ? { brand: workspace } : undefined,
      include: {
        spottedBy: { select: { id: true, name: true, email: true } }
      },
      orderBy: { createdAt: 'desc' }
    });
    return NextResponse.json(list.map(serializeOpportunity));
  } catch (error) {
    console.error('[Opportunities GET] Error:', error);
    return NextResponse.json({ error: 'Errore nel caricamento delle opportunità' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const {
      businessName,
      sector,
      city,
      website,
      instagram,
      facebook,
      contactName,
      email,
      phone,
      brand,
      priority,
      status,
      flags,
      services,
      designRating,
      technicalScore,
      opportunityScore,
      notes,
      spottedById
    } = body;

    if (!businessName || !String(businessName).trim()) {
      return NextResponse.json({ error: 'Il nome dell’attività è obbligatorio' }, { status: 400 });
    }

    const created = await prisma.opportunity.create({
      data: {
        businessName: String(businessName).trim(),
        sector: sector ? String(sector).trim() : null,
        city: city ? String(city).trim() : null,
        website: website ? String(website).trim() : null,
        instagram: instagram ? String(instagram).trim() : null,
        facebook: facebook ? String(facebook).trim() : null,
        contactName: contactName ? String(contactName).trim() : null,
        email: email ? String(email).trim() : null,
        phone: phone ? String(phone).trim() : null,
        brand: brand || 'ShinyUp',
        priority: ['ALTA', 'MEDIA', 'BASSA'].includes(priority) ? priority : 'MEDIA',
        status: ['NUOVA', 'DA_VALUTARE', 'DA_CONTATTARE', 'CONTATTATA', 'CONVERTITA', 'SCARTATA'].includes(status)
          ? status
          : 'NUOVA',
        flags: JSON.stringify(Array.isArray(flags) ? flags : []),
        services: JSON.stringify(Array.isArray(services) ? services : []),
        designRating: ['NONE', 'MODERNO', 'DATATO', 'BRUTTO'].includes(designRating) ? designRating : 'NONE',
        technicalScore: technicalScore !== undefined && technicalScore !== null && technicalScore !== '' ? parseInt(technicalScore, 10) : null,
        opportunityScore: opportunityScore !== undefined && opportunityScore !== null && opportunityScore !== '' ? parseInt(opportunityScore, 10) : null,
        notes: notes ? String(notes) : null,
        spottedById: spottedById || null
      },
      include: {
        spottedBy: { select: { id: true, name: true, email: true } }
      }
    });

    return NextResponse.json(serializeOpportunity(created), { status: 201 });
  } catch (error) {
    console.error('[Opportunities POST] Error:', error);
    return NextResponse.json({ error: 'Errore creazione opportunità' }, { status: 500 });
  }
}
