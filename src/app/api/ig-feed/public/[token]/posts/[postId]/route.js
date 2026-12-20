import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { serializeFeed, safeParseApprovalLog } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

function extractClientIp(request) {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim().slice(0, 64);
  return (request.headers.get('x-real-ip') || '').trim().slice(0, 64) || null;
}

// PUT /api/ig-feed/public/[token]/posts/[postId] - Approvazione blindata / richieste modifica cliente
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
      return NextResponse.json({ error: 'Questo link è in sola lettura' }, { status: 403 });
    }

    const post = await prisma.instagramFeedPost.findUnique({ where: { id: postId } });
    if (!post || post.feedId !== feed.id) {
      return NextResponse.json({ error: 'Contenuto non trovato' }, { status: 404 });
    }

    // BLOCCO RIGIDO LATO SERVER: una volta approvato e blindato, il cliente NON può più modificare nulla!
    if (post.approvalLocked) {
      return NextResponse.json(
        {
          error: 'Questo contenuto è già stato approvato ed è in preparazione per la schedulazione.',
          locked: true,
          approvedAt: post.approvedAt,
          approvedBy: post.approvedBy
        },
        { status: 403 }
      );
    }

    const now = new Date();
    const actor = String(body.approvedBy || body.actor || '').trim().slice(0, 80) || 'Cliente';
    const clientIp = extractClientIp(request);
    const existingLog = safeParseApprovalLog(post.approvalLog);

    const data = {};

    // Solo COLLAB può modificare copy/location/formato PRIMA del blocco definitivo
    if (feed.shareMode === 'COLLAB') {
      if (body.caption !== undefined) data.caption = String(body.caption);
      if (body.captionEn !== undefined) data.captionEn = String(body.captionEn);
      if (body.location !== undefined) data.location = String(body.location);
      if (body.type !== undefined && ['post', 'reel'].includes(body.type)) data.type = body.type;
      if (body.showInGrid !== undefined) data.showInGrid = Boolean(body.showInGrid);
    }

    if (body.clientNote !== undefined) {
      const nextNote = String(body.clientNote);
      data.clientNote = nextNote;
      const prevTrim = String(post.clientNote || '').trim();
      const nextTrim = nextNote.trim();
      if (nextTrim && nextTrim !== prevTrim) {
        data.clientNoteUnread = true;
        data.clientNoteUpdatedAt = now;
      } else if (!nextTrim) {
        data.clientNoteUnread = false;
      }
    }

    if (body.approvalStatus === 'APPROVED') {
      // Richiede conferma esplicita (evita click accidentali o chiamate non confermate)
      if (body.confirmLock !== true) {
        return NextResponse.json(
          { error: 'È richiesta la conferma esplicita per bloccare definitivamente l’approvazione.' },
          { status: 400 }
        );
      }
      data.approvalStatus = 'APPROVED';
      data.approvalLocked = true;
      data.approvedAt = now;
      data.approvedBy = actor;
      data.approvalIp = clientIp;
      const finalNote = body.clientNote !== undefined ? String(body.clientNote).trim() : (post.clientNote || '').trim();
      if (finalNote && finalNote !== String(post.clientNote || '').trim()) {
        data.clientNoteUnread = true;
        data.clientNoteUpdatedAt = now;
      }
      data.approvalLog = JSON.stringify([
        ...existingLog,
        {
          at: now.toISOString(),
          action: 'APPROVED_LOCKED',
          actor,
          note: finalNote
        }
      ]);
    } else if (body.approvalStatus === 'CHANGES') {
      data.approvalStatus = 'CHANGES';
      data.clientNoteUnread = true;
      data.clientNoteUpdatedAt = now;
      const finalNote = body.clientNote !== undefined ? String(body.clientNote).trim() : (post.clientNote || '').trim();
      data.approvalLog = JSON.stringify([
        ...existingLog,
        {
          at: now.toISOString(),
          action: 'CHANGES_REQUESTED',
          actor,
          note: finalNote
        }
      ]);
    } else if (body.approvalStatus === 'PENDING') {
      data.approvalStatus = 'PENDING';
    }

    await prisma.instagramFeedPost.update({
      where: { id: postId },
      data
    });

    const refreshed = await prisma.instagramFeed.findUnique({
      where: { id: feed.id },
      include: {
        client: { select: { id: true, name: true, agencyBrand: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    const serialized = serializeFeed(refreshed, { isPublic: true, shareToken: token });
    const updatedPost = serialized.posts.find((p) => p.id === postId);

    return NextResponse.json({ post: updatedPost });
  } catch (error) {
    console.error('[IG Feed Public PUT post] Error:', error);
    return NextResponse.json({ error: 'Errore salvataggio approvazione' }, { status: 500 });
  }
}
