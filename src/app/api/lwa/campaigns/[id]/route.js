import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const campaign = await prisma.lwaCampaign.findUnique({
      where: { id },
      include: {
        leads: {
          orderBy: [{ opportunityScore: 'desc' }, { createdAt: 'asc' }]
        }
      }
    });
    if (!campaign) {
      return NextResponse.json({ error: 'Ricerca non trovata' }, { status: 404 });
    }
    return NextResponse.json({
      ...campaign,
      leads: campaign.leads.map(l => ({
        ...l,
        audit: l.auditJson ? JSON.parse(l.auditJson) : null,
        level2: l.level2Json ? JSON.parse(l.level2Json) : null
      }))
    });
  } catch (error) {
    console.error('[LWA Campaign GET]', error);
    return NextResponse.json({ error: 'Errore caricamento ricerca' }, { status: 500 });
  }
}

export async function DELETE(request, { params }) {
  try {
    const { id } = await params;
    await prisma.lwaCampaign.delete({ where: { id } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json({ error: 'Errore eliminazione ricerca' }, { status: 500 });
  }
}
