import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { needsProxy, buildMediaProxyUrl, isVideoMimeOrUrl } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// GET /api/ig-feed/calendar?start=YYYY-MM-DD&end=YYYY-MM-DD
// Restituisce tutti i contenuti editoriali di tutti i clienti nell'intervallo selezionato, completi di stato cliente + schedulazione
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const startStr = searchParams.get('start');
    const endStr = searchParams.get('end');
    const brand = searchParams.get('brand');
    const validBrand = brand === 'ShinyUp' || brand === 'Daphlab' ? brand : null;

    if (!startStr || !endStr) {
      return NextResponse.json({ error: 'Parametri start e end richiesti' }, { status: 400 });
    }

    const startDate = new Date(`${startStr.slice(0, 10)}T00:00:00.000Z`);
    const endDate = new Date(`${endStr.slice(0, 10)}T23:59:59.999Z`);

    const posts = await prisma.instagramFeedPost.findMany({
      where: {
        scheduledDate: {
          gte: startDate,
          lte: endDate
        },
        ...(validBrand ? { feed: { client: { agencyBrand: validBrand } } } : {})
      },
      include: {
        noteAssignee: { select: { id: true, name: true, email: true } },
        feed: {
          select: {
            id: true,
            clientId: true,
            displayName: true,
            shareToken: true,
            client: {
              select: {
                id: true,
                name: true,
                color: true,
                agencyBrand: true,
                status: true,
                collaborators: { select: { id: true, name: true } }
              }
            }
          }
        }
      },
      orderBy: [{ scheduledDate: 'asc' }, { order: 'asc' }]
    });

    const items = posts.map((p) => {
      const v = p.updatedAt ? new Date(p.updatedAt).getTime() : 1;
      const isVideo = isVideoMimeOrUrl(p.mediaMime, p.mediaUrl);
      const mediaSrc = p.mediaUrl
        ? (needsProxy(p.mediaUrl) ? buildMediaProxyUrl(p.id, 'media', { v }) : p.mediaUrl)
        : '';
      const thumbSrc = p.thumbUrl
        ? (needsProxy(p.thumbUrl) ? buildMediaProxyUrl(p.id, 'thumb', { v }) : p.thumbUrl)
        : (p.posterUrl
            ? (needsProxy(p.posterUrl) ? buildMediaProxyUrl(p.id, 'poster', { v }) : p.posterUrl)
            : (!isVideo ? mediaSrc : ''));

      return {
        id: p.id,
        feedId: p.feedId,
        clientId: p.feed?.clientId || '',
        clientName: p.feed?.client?.name || p.feed?.displayName || 'Cliente',
        clientColor: p.feed?.client?.color || '#3b82f6',
        agencyBrand: p.feed?.client?.agencyBrand || 'ShinyUp',
        shareToken: p.feed?.shareToken || '',
        collaboratorIds: (p.feed?.client?.collaborators || []).map((c) => c.id),
        collaboratorNames: (p.feed?.client?.collaborators || []).map((c) => c.name),
        scheduledDate: p.scheduledDate ? new Date(p.scheduledDate).toISOString().slice(0, 10) : '',
        type: p.type || (isVideo ? 'reel' : 'post'),
        formatLabel: p.formatLabel || (p.type === 'reel' ? 'REEL' : 'FOTO'),
        channels: p.channels || 'IG',
        topic: p.topic || '',
        objective: p.objective || '',
        storiesNote: p.storiesNote || '',
        driveUrl: p.driveUrl || '',
        internalNote: p.internalNote || '',
        isAdv: Boolean(p.isAdv),
        isVideo,
        mediaSrc,
        thumbSrc,
        caption: p.caption || '',
        captionEn: p.captionEn || '',
        approvalStatus: p.approvalStatus || 'DRAFT',
        approvalLocked: Boolean(p.approvalLocked),
        approvedAt: p.approvedAt ? new Date(p.approvedAt).toISOString() : null,
        approvedBy: p.approvedBy || '',
        clientNote: p.clientNote || '',
        clientNoteUnread: Boolean(p.clientNoteUnread),
        clientNoteUpdatedAt: p.clientNoteUpdatedAt ? new Date(p.clientNoteUpdatedAt).toISOString() : null,
        noteAssigneeId: p.noteAssigneeId || null,
        noteAssignee: p.noteAssignee || null,
        publishStatus: p.publishStatus || 'DRAFT'
      };
    });

    return NextResponse.json({ items });
  } catch (error) {
    console.error('[IG Feed Multi-Client Calendar] Error:', error);
    return NextResponse.json({ error: 'Errore caricamento calendario multi-cliente' }, { status: 500 });
  }
}
