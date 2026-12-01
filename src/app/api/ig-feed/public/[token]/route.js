import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { serializeFeed } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// GET /api/ig-feed/public/[token] - Recupera il feed condiviso pubblicamente col cliente
export async function GET(request, { params }) {
  try {
    const { token } = await params;
    const feed = await prisma.instagramFeed.findUnique({
      where: { shareToken: token },
      include: {
        client: { select: { id: true, name: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    if (!feed || !feed.shareEnabled) {
      return NextResponse.json({ error: 'Anteprima feed non trovata o non più attiva' }, { status: 404 });
    }

    return NextResponse.json(serializeFeed(feed, { isPublic: true, shareToken: token }));
  } catch (error) {
    console.error('[IG Feed Public GET] Error:', error);
    return NextResponse.json({ error: 'Errore caricamento anteprima' }, { status: 500 });
  }
}
