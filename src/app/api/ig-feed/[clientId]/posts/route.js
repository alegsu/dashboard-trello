import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { makeDefaultHandle, serializeFeed } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// POST /api/ig-feed/[clientId]/posts - Aggiunge uno o più post/reel in cima al feed
export async function POST(request, { params }) {
  try {
    const { clientId } = await params;
    const body = await request.json();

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

    const items = Array.isArray(body.posts) ? body.posts : [body];
    if (items.length === 0) {
      return NextResponse.json({ error: 'Nessun post da creare' }, { status: 400 });
    }

    // Sposta gli ordini esistenti in avanti così i nuovi post appaiono in cima al feed (come su Instagram)
    const shiftBy = items.length;
    await prisma.instagramFeedPost.updateMany({
      where: { feedId: feed.id },
      data: { order: { increment: shiftBy } }
    });

    const created = [];
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const isVideo = Boolean(item.mediaMime?.startsWith('video/'));
      const post = await prisma.instagramFeedPost.create({
        data: {
          feedId: feed.id,
          type: item.type || (isVideo ? 'reel' : 'post'),
          formatLabel: item.formatLabel ? String(item.formatLabel) : '',
          channels: item.channels ? String(item.channels) : 'IG',
          topic: item.topic ? String(item.topic) : '',
          objective: item.objective ? String(item.objective) : '',
          storiesNote: item.storiesNote ? String(item.storiesNote) : '',
          driveUrl: item.driveUrl ? String(item.driveUrl) : '',
          internalNote: item.internalNote ? String(item.internalNote) : '',
          isAdv: Boolean(item.isAdv),
          publishStatus: ['DRAFT', 'READY', 'SCHEDULED', 'PUBLISHED'].includes(item.publishStatus) ? item.publishStatus : 'DRAFT',
          showInGrid: item.showInGrid !== undefined ? Boolean(item.showInGrid) : true,
          mediaUrl: item.mediaUrl ? String(item.mediaUrl) : '',
          thumbUrl: item.thumbUrl ? String(item.thumbUrl) : null,
          posterUrl: item.posterUrl ? String(item.posterUrl) : null,
          mediaMime: item.mediaMime ? String(item.mediaMime) : null,
          caption: item.caption ? String(item.caption) : '',
          captionEn: item.captionEn ? String(item.captionEn) : '',
          location: item.location ? String(item.location) : '',
          scheduledDate: item.scheduledDate ? new Date(`${String(item.scheduledDate).slice(0, 10)}T12:00:00Z`) : null,
          approvalStatus: item.approvalStatus || 'DRAFT',
          clientNote: item.clientNote ? String(item.clientNote) : '',
          order: i
        }
      });
      created.push(post);
    }

    const updatedFeed = await prisma.instagramFeed.findUnique({
      where: { id: feed.id },
      include: {
        client: { select: { id: true, name: true, agencyBrand: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    return NextResponse.json({
      feed: serializeFeed(updatedFeed, { isPublic: false }),
      createdIds: created.map(c => c.id)
    }, { status: 201 });
  } catch (error) {
    console.error('[IG Feed POST posts] Error:', error);
    return NextResponse.json({ error: error.message || 'Errore creazione post' }, { status: 500 });
  }
}
