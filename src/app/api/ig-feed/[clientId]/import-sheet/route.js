import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { makeDefaultHandle, serializeFeed } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/ig-feed/[clientId]/import-sheet - Salva nel feed (anche a blocchi) i post importati dal piano editoriale
export async function POST(request, { params }) {
  try {
    const { clientId } = await params;
    const body = await request.json();

    const mode = ['prepend', 'upsert_by_date', 'replace'].includes(body.mode) ? body.mode : 'prepend';
    const items = Array.isArray(body.posts) ? body.posts.filter((p) => p && p.mediaUrl) : [];
    const batchIndex = Number.isInteger(body.batchIndex) ? body.batchIndex : 0;
    const startOrder = Number.isInteger(body.startOrder) ? body.startOrder : 0;
    const totalPosts = Number.isInteger(body.totalPosts) && body.totalPosts > 0 ? body.totalPosts : items.length;
    const isFinalBatch = body.isFinalBatch !== false;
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

    // Solo sul primo batch: aggiorna metadati feed e prepara gli ordini esistenti
    if (batchIndex === 0) {
      const feedPatch = {};
      if (sourceSheetUrl) feedPatch.sourceSheetUrl = sourceSheetUrl;
      if (avatarUrl) feedPatch.avatarUrl = avatarUrl;
      if (Object.keys(feedPatch).length > 0) {
        await prisma.instagramFeed.update({
          where: { id: feed.id },
          data: feedPatch
        });
      }

      if (mode === 'replace') {
        await prisma.instagramFeedPost.deleteMany({ where: { feedId: feed.id } });
      } else {
        // Sposta tutti i post esistenti oltre il totale dei post in arrivo
        await prisma.instagramFeedPost.updateMany({
          where: { feedId: feed.id },
          data: { order: { increment: totalPosts } }
        });
      }
    }

    let createdCount = 0;
    let updatedCount = 0;

    if (mode === 'upsert_by_date') {
      // Cerca solo tra i post pre-esistenti (order >= totalPosts) per evitare di sovrascrivere post appena creati in questo import
      const existingPosts = await prisma.instagramFeedPost.findMany({
        where: { feedId: feed.id, order: { gte: totalPosts } },
        orderBy: [{ order: 'asc' }, { createdAt: 'desc' }]
      });

      const usedExistingIds = new Set();

      for (let i = 0; i < items.length; i++) {
        const item = items[i];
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
              ...(item.formatLabel !== undefined && { formatLabel: String(item.formatLabel || '') }),
              ...(item.channels !== undefined && { channels: String(item.channels || 'IG') }),
              ...(item.topic !== undefined && { topic: String(item.topic || '') }),
              ...(item.objective !== undefined && { objective: String(item.objective || '') }),
              ...(item.storiesNote !== undefined && { storiesNote: String(item.storiesNote || '') }),
              ...(item.driveUrl !== undefined && { driveUrl: String(item.driveUrl || '') }),
              ...(item.internalNote !== undefined && { internalNote: String(item.internalNote || '') }),
              ...(item.publishStatus !== undefined && ['DRAFT', 'READY', 'SCHEDULED', 'PUBLISHED'].includes(item.publishStatus) && { publishStatus: item.publishStatus }),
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
          await prisma.instagramFeedPost.create({
            data: {
              feedId: feed.id,
              type: item.type === 'reel' ? 'reel' : 'post',
              formatLabel: item.formatLabel ? String(item.formatLabel) : '',
              channels: item.channels ? String(item.channels) : 'IG',
              topic: item.topic ? String(item.topic) : '',
              objective: item.objective ? String(item.objective) : '',
              storiesNote: item.storiesNote ? String(item.storiesNote) : '',
              driveUrl: item.driveUrl ? String(item.driveUrl) : '',
              internalNote: item.internalNote ? String(item.internalNote) : '',
              publishStatus: ['DRAFT', 'READY', 'SCHEDULED', 'PUBLISHED'].includes(item.publishStatus) ? item.publishStatus : 'DRAFT',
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
              order: startOrder + i
            }
          });
          createdCount++;
        }
      }
    } else {
      // 'replace' o 'prepend'
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        await prisma.instagramFeedPost.create({
          data: {
            feedId: feed.id,
            type: item.type === 'reel' ? 'reel' : 'post',
            formatLabel: item.formatLabel ? String(item.formatLabel) : '',
            channels: item.channels ? String(item.channels) : 'IG',
            topic: item.topic ? String(item.topic) : '',
            objective: item.objective ? String(item.objective) : '',
            storiesNote: item.storiesNote ? String(item.storiesNote) : '',
            driveUrl: item.driveUrl ? String(item.driveUrl) : '',
            internalNote: item.internalNote ? String(item.internalNote) : '',
            publishStatus: ['DRAFT', 'READY', 'SCHEDULED', 'PUBLISHED'].includes(item.publishStatus) ? item.publishStatus : 'DRAFT',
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
            order: startOrder + i
          }
        });
        createdCount++;
      }
    }

    if (!isFinalBatch) {
      return NextResponse.json({
        ok: true,
        createdCount,
        updatedCount
      });
    }

    // Sul batch finale: normalizza gli indici order (0..N-1) e restituisci il feed completo
    const allPosts = await prisma.instagramFeedPost.findMany({
      where: { feedId: feed.id },
      orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
      select: { id: true, order: true }
    });
    await Promise.all(
      allPosts.map((p, idx) =>
        p.order !== idx
          ? prisma.instagramFeedPost.update({ where: { id: p.id }, data: { order: idx } })
          : Promise.resolve()
      )
    );

    const updatedFeed = await prisma.instagramFeed.findUnique({
      where: { id: feed.id },
      include: {
        client: { select: { id: true, name: true, agencyBrand: true } },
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
