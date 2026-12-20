import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { needsProxy, buildMediaProxyUrl, isVideoMimeOrUrl } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// GET /api/ig-feed/notes?brand=ShinyUp|Daphlab&assigneeId=...
// Restituisce il contatore note/modifiche cliente non lette e l'elenco delle note assegnate all'utente (per "La Mia Giornata" e badge header)
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const brand = searchParams.get('brand');
    const validBrand = brand === 'ShinyUp' || brand === 'Daphlab' ? brand : null;
    const assigneeId = searchParams.get('assigneeId') || '';

    const brandWhere = validBrand ? { feed: { client: { agencyBrand: validBrand } } } : {};

    // Conteggio globale note/modifiche non lette per l'agenzia attiva
    const unreadCount = await prisma.instagramFeedPost.count({
      where: {
        ...brandWhere,
        clientNoteUnread: true
      }
    });

    // Se è richiesto assigneeId, restituisce anche tutte le note/modifiche assegnate a quell'utente
    let assignedItems = [];
    let assignedUnreadCount = 0;

    if (assigneeId) {
      const assignedPosts = await prisma.instagramFeedPost.findMany({
        where: {
          noteAssigneeId: assigneeId,
          ...brandWhere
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
                  agencyBrand: true
                }
              }
            }
          }
        },
        orderBy: [{ clientNoteUnread: 'desc' }, { clientNoteUpdatedAt: 'desc' }, { scheduledDate: 'asc' }]
      });

      assignedUnreadCount = assignedPosts.filter((p) => p.clientNoteUnread).length;
      assignedItems = assignedPosts.map((p) => {
        const v = p.updatedAt ? new Date(p.updatedAt).getTime() : 1;
        const isVideo = isVideoMimeOrUrl(p.mediaMime, p.mediaUrl);
        const mediaSrc = p.mediaUrl
          ? (needsProxy(p.mediaUrl) ? buildMediaProxyUrl(p.id, 'media', { v }) : p.mediaUrl)
          : '';
        const thumbSrc = p.thumbUrl
          ? (needsProxy(p.thumbUrl) ? buildMediaProxyUrl(p.id, 'thumb', { v }) : p.thumbUrl)
          : (!isVideo ? mediaSrc : '');

        return {
          id: p.id,
          clientId: p.feed?.clientId || '',
          clientName: p.feed?.client?.name || p.feed?.displayName || 'Cliente',
          clientColor: p.feed?.client?.color || '#3b82f6',
          agencyBrand: p.feed?.client?.agencyBrand || 'ShinyUp',
          scheduledDate: p.scheduledDate ? new Date(p.scheduledDate).toISOString().slice(0, 10) : '',
          formatLabel: p.formatLabel || (p.type === 'reel' ? 'REEL' : 'FOTO'),
          channels: p.channels || 'IG',
          caption: p.caption || '',
          thumbSrc,
          approvalStatus: p.approvalStatus || 'DRAFT',
          publishStatus: p.publishStatus || 'DRAFT',
          clientNote: p.clientNote || '',
          clientNoteUnread: Boolean(p.clientNoteUnread),
          clientNoteUpdatedAt: p.clientNoteUpdatedAt ? new Date(p.clientNoteUpdatedAt).toISOString() : null,
          noteAssigneeId: p.noteAssigneeId,
          noteAssignee: p.noteAssignee || null
        };
      });
    }

    return NextResponse.json({
      unreadCount,
      assignedCount: assignedItems.length,
      assignedUnreadCount,
      assignedItems
    });
  } catch (error) {
    console.error('[IG Feed Notes GET] Error:', error);
    return NextResponse.json({ error: 'Errore caricamento note social' }, { status: 500 });
  }
}
