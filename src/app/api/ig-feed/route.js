import { NextResponse } from 'next/server';
import { prisma } from '@/utils/prisma';
import { buildMediaProxyUrl, needsProxy } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// Lista tutti i feed Instagram configurati (con conteggio post e info base per il selettore)
export async function GET() {
  try {
    const feeds = await prisma.instagramFeed.findMany({
      include: {
        client: { select: { id: true, name: true, color: true, status: true } },
        _count: { select: { posts: true } },
        posts: {
          select: { approvalStatus: true }
        }
      },
      orderBy: { updatedAt: 'desc' }
    });

    const summary = feeds.map((f) => {
      const feedVer = f.updatedAt ? new Date(f.updatedAt).getTime() : 1;
      const approved = f.posts.filter(p => p.approvalStatus === 'APPROVED').length;
      const changes = f.posts.filter(p => p.approvalStatus === 'CHANGES').length;
      const pending = f.posts.filter(p => p.approvalStatus === 'PENDING').length;
      return {
        id: f.id,
        clientId: f.clientId,
        clientName: f.client?.name || f.displayName,
        clientColor: f.client?.color || null,
        handle: f.handle,
        displayName: f.displayName,
        avatarSrc: f.avatarUrl
          ? (needsProxy(f.avatarUrl) ? buildMediaProxyUrl(f.id, 'avatar', { v: feedVer }) : f.avatarUrl)
          : null,
        postsCount: f._count.posts,
        approvedCount: approved,
        changesCount: changes,
        pendingCount: pending,
        shareToken: f.shareToken,
        shareEnabled: f.shareEnabled,
        shareMode: f.shareMode,
        updatedAt: f.updatedAt
      };
    });

    return NextResponse.json(summary);
  } catch (error) {
    console.error('[IG Feed GET list] Error:', error);
    return NextResponse.json({ error: 'Errore caricamento lista feed Instagram' }, { status: 500 });
  }
}
