import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';

export const dynamic = 'force-dynamic';

// PUT /api/ig-feed/public/[token]/reorder - Riordinamento dal link pubblico (solo in modalità COLLAB)
export async function PUT(request, { params }) {
  try {
    const { token } = await params;
    const { orderedIds } = await request.json();

    const feed = await prisma.instagramFeed.findUnique({ where: { shareToken: token } });
    if (!feed || !feed.shareEnabled) {
      return NextResponse.json({ error: 'Feed non trovato' }, { status: 404 });
    }
    if (feed.shareMode !== 'COLLAB') {
      return NextResponse.json({ error: 'Riordinamento consentito solo in modalità Collaborativa' }, { status: 403 });
    }
    if (!Array.isArray(orderedIds) || orderedIds.length === 0) {
      return NextResponse.json({ error: 'orderedIds richiesto' }, { status: 400 });
    }

    const lockedCount = await prisma.instagramFeedPost.count({
      where: { feedId: feed.id, approvalLocked: true }
    });
    if (lockedCount > 0) {
      return NextResponse.json(
        { error: 'Alcuni contenuti sono già approvati definitivamente e bloccati: il riordinamento non è consentito.' },
        { status: 403 }
      );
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
    console.error('[IG Feed Public Reorder] Error:', error);
    return NextResponse.json({ error: 'Errore riordinamento' }, { status: 500 });
  }
}
