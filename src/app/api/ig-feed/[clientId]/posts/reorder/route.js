import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

// PUT /api/ig-feed/[clientId]/posts/reorder - Riordina i post del feed in una singola transazione
export async function PUT(request, { params }) {
  try {
    const { clientId } = await params;
    const { orderedIds } = await request.json();

    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return NextResponse.json({ error: 'orderedIds richiesto' }, { status: 400 });
    }

    const feed = await prisma.instagramFeed.findUnique({ where: { clientId } });
    if (!feed) {
      return NextResponse.json({ error: 'Feed non trovato' }, { status: 404 });
    }

    await prisma.$transaction(
      orderedIds.map((id, idx) =>
        prisma.instagramFeedPost.updateMany({
          where: { id, feedId: feed.id },
          data: { order: idx }
        })
      )
    );

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[IG Feed Reorder] Error:', error);
    return NextResponse.json({ error: 'Errore riordinamento feed' }, { status: 500 });
  }
}
