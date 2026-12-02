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

export async function PUT(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const data = {};
    if (body.businessName !== undefined) data.businessName = String(body.businessName).trim();
    if (body.sector !== undefined) data.sector = body.sector ? String(body.sector).trim() : null;
    if (body.city !== undefined) data.city = body.city ? String(body.city).trim() : null;
    if (body.website !== undefined) data.website = body.website ? String(body.website).trim() : null;
    if (body.instagram !== undefined) data.instagram = body.instagram ? String(body.instagram).trim() : null;
    if (body.facebook !== undefined) data.facebook = body.facebook ? String(body.facebook).trim() : null;
    if (body.contactName !== undefined) data.contactName = body.contactName ? String(body.contactName).trim() : null;
    if (body.email !== undefined) data.email = body.email ? String(body.email).trim() : null;
    if (body.phone !== undefined) data.phone = body.phone ? String(body.phone).trim() : null;
    if (body.brand !== undefined) data.brand = String(body.brand || 'ShinyUp');
    if (body.priority !== undefined && ['ALTA', 'MEDIA', 'BASSA'].includes(body.priority)) {
      data.priority = body.priority;
    }
    if (body.status !== undefined && ['NUOVA', 'DA_VALUTARE', 'DA_CONTATTARE', 'CONTATTATA', 'CONVERTITA', 'SCARTATA'].includes(body.status)) {
      data.status = body.status;
    }
    if (body.flags !== undefined) {
      data.flags = JSON.stringify(Array.isArray(body.flags) ? body.flags : []);
    }
    if (body.services !== undefined) {
      data.services = JSON.stringify(Array.isArray(body.services) ? body.services : []);
    }
    if (body.designRating !== undefined && ['NONE', 'MODERNO', 'DATATO', 'BRUTTO'].includes(body.designRating)) {
      data.designRating = body.designRating;
    }
    if (body.technicalScore !== undefined) {
      data.technicalScore = body.technicalScore !== null && body.technicalScore !== '' ? parseInt(body.technicalScore, 10) : null;
    }
    if (body.opportunityScore !== undefined) {
      data.opportunityScore = body.opportunityScore !== null && body.opportunityScore !== '' ? parseInt(body.opportunityScore, 10) : null;
    }
    if (body.notes !== undefined) data.notes = body.notes ? String(body.notes) : null;
    if (body.spottedById !== undefined) data.spottedById = body.spottedById || null;
    if (body.convertedLeadId !== undefined) data.convertedLeadId = body.convertedLeadId || null;

    const updated = await prisma.opportunity.update({
      where: { id },
      data,
      include: {
        spottedBy: { select: { id: true, name: true, email: true } }
      }
    });

    return NextResponse.json(serializeOpportunity(updated));
  } catch (error) {
    console.error('[Opportunities PUT] Error:', error);
    return NextResponse.json({ error: 'Errore aggiornamento opportunità' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    await prisma.opportunity.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[Opportunities DELETE] Error:', error);
    return NextResponse.json({ error: 'Errore eliminazione opportunità' }, { status: 500 });
  }
}
