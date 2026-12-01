import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const setting = await prisma.systemSetting.findUnique({
      where: { key: 'GOOGLE_PLACES_API_KEY' }
    });
    const key = setting?.value || process.env.GOOGLE_PLACES_API_KEY || '';
    return NextResponse.json({
      configured: Boolean(key),
      masked: key ? `${key.slice(0, 6)}…${key.slice(-4)}` : ''
    });
  } catch (error) {
    return NextResponse.json({ error: 'Errore lettura impostazioni LWA' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const { apiKey } = await request.json();
    const clean = String(apiKey || '').trim();
    if (!clean) {
      await prisma.systemSetting.deleteMany({ where: { key: 'GOOGLE_PLACES_API_KEY' } });
      return NextResponse.json({ success: true, configured: false });
    }
    await prisma.systemSetting.upsert({
      where: { key: 'GOOGLE_PLACES_API_KEY' },
      update: { value: clean },
      create: { key: 'GOOGLE_PLACES_API_KEY', value: clean }
    });
    return NextResponse.json({
      success: true,
      configured: true,
      masked: `${clean.slice(0, 6)}…${clean.slice(-4)}`
    });
  } catch (error) {
    return NextResponse.json({ error: 'Errore salvataggio chiave API' }, { status: 500 });
  }
}
