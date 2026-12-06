import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const [placesSetting, geminiSetting] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: 'GOOGLE_PLACES_API_KEY' } }),
      prisma.systemSetting.findUnique({ where: { key: 'GEMINI_API_KEY' } })
    ]);
    const key = placesSetting?.value || process.env.GOOGLE_PLACES_API_KEY || '';
    const geminiKey = geminiSetting?.value || process.env.GEMINI_API_KEY || '';
    const openaiConfigured = Boolean(process.env.OPENAI_API_KEY);
    return NextResponse.json({
      configured: Boolean(key),
      masked: key ? `${key.slice(0, 6)}…${key.slice(-4)}` : '',
      geminiConfigured: Boolean(geminiKey),
      geminiMasked: geminiKey ? `${geminiKey.slice(0, 6)}…${geminiKey.slice(-4)}` : '',
      openaiConfigured
    });
  } catch (error) {
    return NextResponse.json({ error: 'Errore lettura impostazioni LWA' }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { apiKey, geminiApiKey } = body;

    if (apiKey !== undefined) {
      const clean = String(apiKey || '').trim();
      if (!clean) {
        await prisma.systemSetting.deleteMany({ where: { key: 'GOOGLE_PLACES_API_KEY' } });
      } else {
        await prisma.systemSetting.upsert({
          where: { key: 'GOOGLE_PLACES_API_KEY' },
          update: { value: clean },
          create: { key: 'GOOGLE_PLACES_API_KEY', value: clean }
        });
      }
    }

    if (geminiApiKey !== undefined) {
      const cleanGem = String(geminiApiKey || '').trim();
      if (!cleanGem) {
        await prisma.systemSetting.deleteMany({ where: { key: 'GEMINI_API_KEY' } });
      } else {
        await prisma.systemSetting.upsert({
          where: { key: 'GEMINI_API_KEY' },
          update: { value: cleanGem },
          create: { key: 'GEMINI_API_KEY', value: cleanGem }
        });
      }
    }

    const [placesSetting, geminiSetting] = await Promise.all([
      prisma.systemSetting.findUnique({ where: { key: 'GOOGLE_PLACES_API_KEY' } }),
      prisma.systemSetting.findUnique({ where: { key: 'GEMINI_API_KEY' } })
    ]);
    const key = placesSetting?.value || process.env.GOOGLE_PLACES_API_KEY || '';
    const geminiKey = geminiSetting?.value || process.env.GEMINI_API_KEY || '';

    return NextResponse.json({
      success: true,
      configured: Boolean(key),
      masked: key ? `${key.slice(0, 6)}…${key.slice(-4)}` : '',
      geminiConfigured: Boolean(geminiKey),
      geminiMasked: geminiKey ? `${geminiKey.slice(0, 6)}…${geminiKey.slice(-4)}` : '',
      openaiConfigured: Boolean(process.env.OPENAI_API_KEY)
    });
  } catch (error) {
    return NextResponse.json({ error: 'Errore salvataggio chiave API' }, { status: 500 });
  }
}
