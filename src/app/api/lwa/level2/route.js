import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { analyzeWhoisHosting, enrichCompanyOpenCorporates } from '@/utils/lwaAnalyzer';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/lwa/level2 - Esegue 2° livello (WHOIS, Hosting, Server OS, OpenCorporates) sui lead selezionati
export async function POST(request) {
  try {
    const { leadIds } = await request.json();
    if (!Array.isArray(leadIds) || leadIds.length === 0) {
      return NextResponse.json({ error: 'Seleziona almeno un sito' }, { status: 400 });
    }

    const leads = await prisma.lwaLead.findMany({
      where: { id: { in: leadIds.slice(0, 10) } }
    });

    const results = await Promise.all(
      leads.map(async (lead) => {
        const [whois, company] = await Promise.all([
          lead.website ? analyzeWhoisHosting(lead.website).catch(() => ({})) : Promise.resolve({}),
          enrichCompanyOpenCorporates(lead.name).catch(() => ({}))
        ]);
        const level2 = { whois, company, enrichedAt: new Date().toISOString() };
        const updated = await prisma.lwaLead.update({
          where: { id: lead.id },
          data: { level2Json: JSON.stringify(level2) }
        });
        return {
          ...updated,
          audit: updated.auditJson ? JSON.parse(updated.auditJson) : null,
          level2
        };
      })
    );

    return NextResponse.json({ leads: results });
  } catch (error) {
    console.error('[LWA Level2 POST]', error);
    return NextResponse.json({ error: error.message || 'Errore arricchimento 2° livello' }, { status: 500 });
  }
}
