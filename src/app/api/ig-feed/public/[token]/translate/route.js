import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { translateIgCaption } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// POST /api/ig-feed/public/[token]/translate - Traduzione AI nel link collaborativo (solo COLLAB + bilingual)
export async function POST(request, { params }) {
  try {
    const { token } = await params;
    const { text, from = 'it' } = await request.json();

    const feed = await prisma.instagramFeed.findUnique({
      where: { shareToken: token },
      include: { client: { select: { name: true } } }
    });
    if (!feed || !feed.shareEnabled || feed.shareMode !== 'COLLAB') {
      return NextResponse.json({ error: 'Traduzione non consentita in questa modalità' }, { status: 403 });
    }

    const translated = await translateIgCaption({
      text,
      from,
      brandName: feed.displayName || feed.client?.name || '',
      aiTonePrompt: feed.aiTonePrompt || ''
    });

    return NextResponse.json({ translated });
  } catch (error) {
    console.error('[IG Feed Public Translate] Error:', error);
    return NextResponse.json({ error: error.message || 'Traduzione non riuscita' }, { status: 500 });
  }
}
