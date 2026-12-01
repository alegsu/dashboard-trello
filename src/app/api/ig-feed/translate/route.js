import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { translateIgCaption } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

// POST /api/ig-feed/translate - Traduce il copy IT <-> EN con OpenAI rispettando hashtag, emoji e tono
export async function POST(request) {
  try {
    const { text, from = 'it', feedId } = await request.json();
    if (!text || !text.trim()) {
      return NextResponse.json({ translated: '' });
    }

    let brandName = '';
    let aiTonePrompt = '';
    if (feedId) {
      const feed = await prisma.instagramFeed.findUnique({
        where: { id: feedId },
        include: { client: { select: { name: true } } }
      });
      if (feed) {
        brandName = feed.displayName || feed.client?.name || '';
        aiTonePrompt = feed.aiTonePrompt || '';
      }
    }

    const translated = await translateIgCaption({ text, from, brandName, aiTonePrompt });
    return NextResponse.json({ translated });
  } catch (error) {
    console.error('[IG Feed Translate] Error:', error);
    return NextResponse.json({ error: error.message || 'Traduzione non riuscita' }, { status: 500 });
  }
}
