import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { makeDefaultHandle, serializeFeed } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/ig-feed/[clientId]/import-sheet - Salva nel feed i post importati dal piano editoriale
export async function POST(request, { params }) {
  try {
    const { clientId } = await params;
    const body = await request.json();

    const mode = ['prepend', 'upsert_by_date', 'replace'].includes(body.mode) ? body.mode : 'prepend';
    const items = Array.isArray(body.posts) ? body.posts.filter((p) => p && p.mediaUrl) : [];
    const sourceSheetUrl = body.saveSheetUrl && body.sourceSheetUrl ? String(body.sourceSheetUrl).trim() : null;
    const avatarUrl = body.avatarUrl ? String(body.avatarUrl) : null;

    if (items.length === 0) {
      return NextResponse.json({ error: 'Nessun post con immagine da importare' }, { status: 400 });
    }

    let feed = await prisma.instagramFeed.findUnique({ where: { clientId } });
    if (!feed) {
      const client = await prisma.client.findUnique({ where: { id: clientId } });
      if (!client) {
        return NextResponse.json({ error: 'Cliente non trovato' }, { status: 404 });
      }
      feed = await prisma.instagramFeed.create({
        data: {
          clientId,
          handle: makeDefaultHandle(client.name),
          displayName: client.name
        }
      });
    }

    // Aggiorna opzionalmente link Google Sheet salvato e/o avatar logo
    const feedPatch = {};
    if (sourceSheetUrl) feedPatch.sourceSheetUrl = sourceSheetUrl;
    if (avatarUrl) feedPatch.avatarUrl = avatarUrl;
    if (Object.keys(feedPatch).length > 0) {
      await prisma.instagramFeed.update({
        where: { id: feed.id },
        data: feedPatch
      });
    }

    let createdCount = 0;
    let updatedCount = 0;

    if (mode === 'replace') {
      await prisma.instagramFeedPost.deleteMany({ where: { feedId: feed.id } });
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        await prisma.instagramFeedPost.create({
          data: {
            feedId: feed.id,
            type: item.type === 'reel' ? 'reel' : 'post',
            showInGrid: item.showInGrid !== false,
            mediaUrl: String(item.mediaUrl),
            thumbUrl: item.thumbUrl ? String(item.thumbUrl) : null,
            posterUrl: item.posterUrl ? String(item.posterUrl) : null,
            mediaMime: item.mediaMime ? String(item.mediaMime) : 'image/jpeg',
            caption: item.caption ? String(item.caption) : '',
            captionEn: item.captionEn ? String(item.captionEn) : '',
            location: item.location ? String(item.location) : '',
            scheduledDate: item.scheduledDate ? new Date(`${item.scheduledDate}T12:00:00Z`) : null,
            approvalStatus: ['DRAFT', 'PENDING', 'APPROVED', 'CHANGES'].includes(item.approvalStatus)
              ? item.approvalStatus
              : 'DRAFT',
            clientNote: item.clientNote ? String(item.clientNote) : '',
            order: i
          }
        });
        createdCount++;
      }
    } else if (mode === 'upsert_by_date') {
      const existingPosts = await prisma.instagramFeedPost.findMany({
        where: { feedId: feed.id },
        orderBy: [{ order: 'asc' }, { createdAt: 'desc' }]
      });

      const usedExistingIds = new Set();
      const newItems = [];

      for (const item of items) {
        const targetDate = item.scheduledDate || '';
        const match = targetDate
          ? existingPosts.find((ep) => {
              if (usedExistingIds.has(ep.id) || !ep.scheduledDate) return false;
              const epDate = new Date(ep.scheduledDate).toISOString().slice(0, 10);
              return epDate === targetDate;
            })
          : null;

        if (match) {
          usedExistingIds.add(match.id);
          await prisma.instagramFeedPost.update({
            where: { id: match.id },
            data: {
              type: item.type === 'reel' ? 'reel' : 'post',
              mediaUrl: String(item.mediaUrl),
              thumbUrl: item.thumbUrl ? String(item.thumbUrl) : null,
              posterUrl: item.posterUrl ? String(item.posterUrl) : null,
              mediaMime: item.mediaMime ? String(item.mediaMime) : 'image/jpeg',
              caption: item.caption !== undefined ? String(item.caption) : match.caption,
              captionEn: item.captionEn !== undefined ? String(item.captionEn) : match.captionEn,
              approvalStatus: ['DRAFT', 'PENDING', 'APPROVED', 'CHANGES'].includes(item.approvalStatus)
                ? item.approvalStatus
                : match.approvalStatus
            }
          });
          updatedCount++;
        } else {
          newItems.push(item);
        }
      }

      if (newItems.length > 0) {
        await prisma.instagramFeedPost.updateMany({
          where: { feedId: feed.id },
          data: { order: { increment: newItems.length } }
        });

        for (let i = 0; i < newItems.length; i++) {
          const item = newItems[i];
          await prisma.instagramFeedPost.create({
            data: {
              feedId: feed.id,
              type: item.type === 'reel' ? 'reel' : 'post',
              showInGrid: item.showInGrid !== false,
              mediaUrl: String(item.mediaUrl),
              thumbUrl: item.thumbUrl ? String(item.thumbUrl) : null,
              posterUrl: item.posterUrl ? String(item.posterUrl) : null,
              mediaMime: item.mediaMime ? String(item.mediaMime) : 'image/jpeg',
              caption: item.caption ? String(item.caption) : '',
              captionEn: item.captionEn ? String(item.captionEn) : '',
              location: item.location ? String(item.location) : '',
              scheduledDate: item.scheduledDate ? new Date(`${item.scheduledDate}T12:00:00Z`) : null,
              approvalStatus: ['DRAFT', 'PENDING', 'APPROVED', 'CHANGES'].includes(item.approvalStatus)
                ? item.approvalStatus
                : 'DRAFT',
              clientNote: item.clientNote ? String(item.clientNote) : '',
              order: i
            }
          });
          createdCount++;
        }
      }
    } else {
      // prepend
      await prisma.instagramFeedPost.updateMany({
        where: { feedId: feed.id },
        data: { order: { increment: items.length } }
      });

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        await prisma.instagramFeedPost.create({
          data: {
            feedId: feed.id,
            type: item.type === 'reel' ? 'reel' : 'post',
            showInGrid: item.showInGrid !== false,
            mediaUrl: String(item.mediaUrl),
            thumbUrl: item.thumbUrl ? String(item.thumbUrl) : null,
            posterUrl: item.posterUrl ? String(item.posterUrl) : null,
            mediaMime: item.mediaMime ? String(item.mediaMime) : 'image/jpeg',
            caption: item.caption ? String(item.caption) : '',
            captionEn: item.captionEn ? String(item.captionEn) : '',
            location: item.location ? String(item.location) : '',
            scheduledDate: item.scheduledDate ? new Date(`${item.scheduledDate}T12:00:00Z`) : null,
            approvalStatus: ['DRAFT', 'PENDING', 'APPROVED', 'CHANGES'].includes(item.approvalStatus)
              ? item.approvalStatus
              : 'DRAFT',
            clientNote: item.clientNote ? String(item.clientNote) : '',
            order: i
          }
        });
        createdCount++;
      }
    }

    const updatedFeed = await prisma.instagramFeed.findUnique({
      where: { id: feed.id },
      include: {
        client: { select: { id: true, name: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    return NextResponse.json({
      feed: serializeFeed(updatedFeed, { isPublic: false }),
      createdCount,
      updatedCount
    });
  } catch (error) {
    console.error('[IG Sheet Import Commit] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Errore durante il salvataggio dei post importati' },
      { status: 500 }
    );
  }
}
