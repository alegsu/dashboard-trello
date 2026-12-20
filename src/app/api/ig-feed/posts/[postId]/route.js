import { NextResponse } from 'next/server';
import { del } from '@vercel/blob';
import { prisma } from '@/utils/prisma';
import { serializeFeed, safeParseApprovalLog } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// PUT /api/ig-feed/posts/[postId] - Aggiorna un singolo post/reel
export async function PUT(request, { params }) {
  try {
    const { postId } = await params;
    const body = await request.json();

    const existing = await prisma.instagramFeedPost.findUnique({
      where: { id: postId },
      include: {
        feed: {
          include: {
            client: { select: { id: true, name: true, agencyBrand: true } }
          }
        }
      }
    });
    if (!existing) {
      return NextResponse.json({ error: 'Post non trovato' }, { status: 404 });
    }

    const data = {};
    if (body.type !== undefined && ['post', 'reel'].includes(body.type)) data.type = body.type;
    if (body.formatLabel !== undefined) data.formatLabel = String(body.formatLabel);
    if (body.channels !== undefined) data.channels = String(body.channels);
    if (body.topic !== undefined) data.topic = String(body.topic);
    if (body.objective !== undefined) data.objective = String(body.objective);
    if (body.storiesNote !== undefined) data.storiesNote = String(body.storiesNote);
    if (body.driveUrl !== undefined) data.driveUrl = String(body.driveUrl);
    if (body.internalNote !== undefined) data.internalNote = String(body.internalNote);
    if (body.isAdv !== undefined) data.isAdv = Boolean(body.isAdv);
    if (body.publishStatus !== undefined && ['DRAFT', 'READY', 'SCHEDULED', 'PUBLISHED'].includes(body.publishStatus)) {
      data.publishStatus = body.publishStatus;
    }
    if (body.showInGrid !== undefined) data.showInGrid = Boolean(body.showInGrid);
    if (body.caption !== undefined) data.caption = String(body.caption);
    if (body.captionEn !== undefined) data.captionEn = String(body.captionEn);
    if (body.location !== undefined) data.location = String(body.location);
    if (body.clientNote !== undefined) data.clientNote = String(body.clientNote);
    if (body.clientNoteUnread !== undefined) data.clientNoteUnread = Boolean(body.clientNoteUnread);
    if (body.noteAssigneeId !== undefined) {
      data.noteAssigneeId = body.noteAssigneeId ? String(body.noteAssigneeId) : null;
    }
    if (body.approvalStatus !== undefined && ['DRAFT', 'PENDING', 'APPROVED', 'CHANGES'].includes(body.approvalStatus)) {
      data.approvalStatus = body.approvalStatus;
      const existingLog = safeParseApprovalLog(existing.approvalLog);
      const now = new Date();
      if (body.approvalStatus === 'APPROVED' && !existing.approvedAt) {
        data.approvedAt = now;
        data.approvedBy = body.approvedBy ? String(body.approvedBy).trim().slice(0, 80) : 'Agenzia';
        data.approvalLog = JSON.stringify([
          ...existingLog,
          { at: now.toISOString(), action: 'AGENCY_APPROVED', actor: data.approvedBy, note: '' }
        ]);
      }
    }
    if (body.unlockApproval === true) {
      const existingLog = safeParseApprovalLog(existing.approvalLog);
      const now = new Date();
      data.approvalLocked = false;
      data.approvalStatus = body.approvalStatus && ['DRAFT', 'PENDING', 'CHANGES'].includes(body.approvalStatus)
        ? body.approvalStatus
        : 'PENDING';
      data.approvedAt = null;
      data.approvedBy = null;
      data.approvalLog = JSON.stringify([
        ...existingLog,
        { at: now.toISOString(), action: 'AGENCY_UNLOCKED', actor: 'Agenzia', note: 'Riaperto per nuova approvazione cliente' }
      ]);
    } else if (body.approvalLocked !== undefined) {
      data.approvalLocked = Boolean(body.approvalLocked);
    }
    if (body.scheduledDate !== undefined) {
      data.scheduledDate = body.scheduledDate ? new Date(body.scheduledDate) : null;
    }
    if (body.mediaUrl !== undefined && !String(body.mediaUrl).startsWith('/api/ig-feed/media/')) {
      data.mediaUrl = String(body.mediaUrl);
    }
    if (body.thumbUrl !== undefined && !String(body.thumbUrl).startsWith('/api/ig-feed/media/')) {
      data.thumbUrl = body.thumbUrl ? String(body.thumbUrl) : null;
    }
    if (body.posterUrl !== undefined && !String(body.posterUrl).startsWith('/api/ig-feed/media/')) {
      data.posterUrl = body.posterUrl ? String(body.posterUrl) : null;
    }
    if (body.mediaMime !== undefined) {
      data.mediaMime = body.mediaMime ? String(body.mediaMime) : null;
    }

    await prisma.instagramFeedPost.update({
      where: { id: postId },
      data
    });

    // Notifica collaboratore se gli è stata appena assegnata una nota/modifica cliente
    if (
      body.noteAssigneeId &&
      body.noteAssigneeId !== existing.noteAssigneeId &&
      body.noteAssigneeId !== body.authorId
    ) {
      try {
        const assignee = await prisma.user.findUnique({ where: { id: String(body.noteAssigneeId) } });
        if (assignee) {
          let assignerName = 'Un collega';
          if (body.authorId) {
            const authorUser = await prisma.user.findUnique({ where: { id: String(body.authorId) } });
            if (authorUser?.name) assignerName = authorUser.name;
          }
          const clientName = existing.feed?.client?.name || existing.feed?.displayName || 'Cliente';
          const clientId = existing.feed?.clientId || '';
          const dateLabel = existing.scheduledDate
            ? new Date(existing.scheduledDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })
            : '';
          const notePreview = (body.clientNote !== undefined ? String(body.clientNote) : (existing.clientNote || '')).trim().slice(0, 90);
          const msg = `💬 ${assignerName} ti ha assegnato una nota/modifica per "${clientName}"${dateLabel ? ` (${dateLabel})` : ''}${notePreview ? `: "${notePreview}"` : ''}`;
          const link = `/?tool=ped${clientId ? `&client=${encodeURIComponent(clientId)}` : ''}`;

          await prisma.notification.create({
            data: {
              userId: assignee.id,
              message: msg,
              link
            }
          });

          if (assignee.email && assignee.notifyAssignedCard !== false) {
            await prisma.pendingNotification.create({
              data: {
                userId: assignee.id,
                type: 'ASSIGN',
                message: msg,
                link
              }
            });
          }
        }
      } catch (notifyErr) {
        console.warn('[IG Feed Note Assign Notification] Warning:', notifyErr?.message);
      }
    }

    const feed = await prisma.instagramFeed.findUnique({
      where: { id: existing.feedId },
      include: {
        client: { select: { id: true, name: true, agencyBrand: true } },
        posts: {
          orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
          include: { noteAssignee: { select: { id: true, name: true, email: true } } }
        }
      }
    });

    const serialized = serializeFeed(feed, { isPublic: false });
    const updatedPost = serialized.posts.find(p => p.id === postId);

    return NextResponse.json({ post: updatedPost });
  } catch (error) {
    console.error('[IG Feed PUT post] Error:', error);
    return NextResponse.json({ error: 'Errore salvataggio post' }, { status: 500 });
  }
}

// DELETE /api/ig-feed/posts/[postId] - Elimina un post/reel e ripulisce eventuali file su Vercel Blob
export async function DELETE(request, { params }) {
  try {
    const { postId } = await params;
    const existing = await prisma.instagramFeedPost.findUnique({
      where: { id: postId },
      include: {
        feed: {
          include: {
            client: { select: { id: true, name: true, agencyBrand: true } }
          }
        }
      }
    });
    if (!existing) {
      return NextResponse.json({ error: 'Post non trovato' }, { status: 404 });
    }

    await prisma.instagramFeedPost.delete({ where: { id: postId } });

    // Best-effort cleanup of Vercel Blobs
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      const urlsToDelete = [existing.mediaUrl, existing.thumbUrl, existing.posterUrl]
        .filter(u => u && u.includes('blob.vercel-storage.com'));
      if (urlsToDelete.length > 0) {
        del(urlsToDelete).catch(err => console.warn('[IG Feed] Blob delete warning:', err?.message));
      }
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('[IG Feed DELETE post] Error:', error);
    return NextResponse.json({ error: 'Errore eliminazione post' }, { status: 500 });
  }
}
