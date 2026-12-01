import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [campaigns, quickAudits] = await Promise.all([
      prisma.lwaCampaign.findMany({
        orderBy: { createdAt: 'desc' },
        include: {
          _count: { select: { leads: true } }
        }
      }),
      prisma.lwaLead.findMany({
        where: { campaignId: null },
        orderBy: { createdAt: 'desc' },
        take: 100
      })
    ]);

    return NextResponse.json({
      campaigns,
      quickAudits: quickAudits.map(l => ({
        ...l,
        audit: l.auditJson ? JSON.parse(l.auditJson) : null,
        level2: l.level2Json ? JSON.parse(l.level2Json) : null
      }))
    });
  } catch (error) {
    console.error('[LWA Campaigns GET]', error);
    return NextResponse.json({ error: 'Errore caricamento storico analisi' }, { status: 500 });
  }
}
