import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { serializeFeed } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// PUT /api/ig-feed/public/[token]/posts/[postId] - Salva feedback/approvazione cliente o modifiche collaborative
export async function PUT(request, { params }) {
  try {
    const { token, postId } = await params;
    const body = await request.json();

    const feed = await prisma.instagramFeed.findUnique({
      where: { shareToken: token }
    });
    if (!feed || !feed.shareEnabled) {
      return NextResponse.json({ error: 'Link di condivisione non valido o disattivato' }, { status: 404 });
    }
    if (feed.shareMode === 'VIEW') {
      return NextResponse.json({ error: 'Questo feed è in sola lettura' }, { status: 403 });
    }

    const post = await prisma.instagramFeedPost.findUnique({ where: { id: postId } });
    if (!post || post.feedId !== feed.id) {
      return NextResponse.json({ error: 'Post non trovato in questo feed' }, { status: 404 });
    }

    const data = {};
    // Sia APPROVE che COLLAB possono approvare / richiedere modifiche / lasciare commento
    if (body.approvalStatus !== undefined && ['DRAFT', 'PENDING', 'APPROVED', 'CHANGES'].includes(body.approvalStatus)) {
      data.approvalStatus = body.approvalStatus;
    }
    if (body.clientNote !== undefined) {
      data.clientNote = String(body.clientNote);
    }

    // Solo COLLAB può modificare copy, location, formato e visibilità nel feed
    if (feed.shareMode === 'COLLAB') {
      if (body.caption !== undefined) data.caption = String(body.caption);
      if (body.captionEn !== undefined) data.captionEn = String(body.captionEn);
      if (body.location !== undefined) data.location = String(body.location);
      if (body.type !== undefined && ['post', 'reel'].includes(body.type)) data.type = body.type;
      if (body.showInGrid !== undefined) data.showInGrid = Boolean(body.showInGrid);
    }

    await prisma.instagramFeedPost.update({
      where: { id: postId },
      data
    });

    const refreshed = await prisma.instagramFeed.findUnique({
      where: { id: feed.id },
      include: {
        client: { select: { id: true, name: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    const serialized = serializeFeed(refreshed, { isPublic: true, shareToken: token });
    const updatedPost = serialized.posts.find(p => p.id === postId);

    return NextResponse.json({ post: updatedPost });
  } catch (error) {
    console.error('[IG Feed Public PUT post] Error:', error);
    return NextResponse.json({ error: 'Errore salvataggio modifiche' }, { status: 500 });
  }
}
