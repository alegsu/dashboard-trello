import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { prisma } from '@/utils/prisma';
import { makeDefaultHandle, serializeFeed } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// GET /api/ig-feed/[clientId] - Recupera o inizializza il feed Instagram di un cliente
export async function GET(request, { params }) {
  try {
    const { clientId } = await params;
    const client = await prisma.client.findUnique({
      where: { id: clientId },
      select: { id: true, name: true }
    });
    if (!client) {
      return NextResponse.json({ error: 'Cliente non trovato' }, { status: 404 });
    }

    let feed = await prisma.instagramFeed.findUnique({
      where: { clientId },
      include: {
        client: { select: { id: true, name: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    if (!feed) {
      feed = await prisma.instagramFeed.create({
        data: {
          clientId: client.id,
          handle: makeDefaultHandle(client.name),
          displayName: client.name,
          category: '',
          bio: '',
          website: '',
          followersCount: '0',
          followingCount: '0',
          highlights: JSON.stringify([]),
          bilingual: false,
          shareEnabled: true,
          shareMode: 'APPROVE'
        },
        include: {
          client: { select: { id: true, name: true } },
          posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
        }
      });
    }

    return NextResponse.json(serializeFeed(feed, { isPublic: false }));
  } catch (error) {
    console.error('[IG Feed GET client] Error:', error);
    return NextResponse.json({ error: 'Errore nel caricamento del feed' }, { status: 500 });
  }
}

// PUT /api/ig-feed/[clientId] - Aggiorna profilo Instagram, highlights e impostazioni condivisione
export async function PUT(request, { params }) {
  try {
    const { clientId } = await params;
    const body = await request.json();

    const existing = await prisma.instagramFeed.findUnique({ where: { clientId } });
    if (!existing) {
      return NextResponse.json({ error: 'Feed non trovato' }, { status: 404 });
    }

    const updateData = {};
    if (body.handle !== undefined) updateData.handle = String(body.handle).trim().replace(/^@/, '');
    if (body.displayName !== undefined) updateData.displayName = String(body.displayName);
    if (body.category !== undefined) updateData.category = String(body.category);
    if (body.bio !== undefined) updateData.bio = String(body.bio);
    if (body.website !== undefined) updateData.website = String(body.website).trim();
    if (body.avatarUrl !== undefined) updateData.avatarUrl = body.avatarUrl || null;
    if (body.followersCount !== undefined) updateData.followersCount = String(body.followersCount);
    if (body.followingCount !== undefined) updateData.followingCount = String(body.followingCount);
    if (body.bilingual !== undefined) updateData.bilingual = Boolean(body.bilingual);
    if (body.aiTonePrompt !== undefined) updateData.aiTonePrompt = String(body.aiTonePrompt);
    if (body.shareEnabled !== undefined) updateData.shareEnabled = Boolean(body.shareEnabled);
    if (body.shareMode !== undefined && ['VIEW', 'APPROVE', 'COLLAB'].includes(body.shareMode)) {
      updateData.shareMode = body.shareMode;
    }
    if (body.regenerateToken) {
      updateData.shareToken = crypto.randomBytes(12).toString('base64url');
    }
    if (body.highlights !== undefined) {
      // Preserva eventuali coverUrl già salvate se il client rimanda l'URL proxy
      let prevHighlights = [];
      try { prevHighlights = JSON.parse(existing.highlights || '[]'); } catch {}
      const prevById = new Map(prevHighlights.map(h => [h.id, h]));

      const normalized = (Array.isArray(body.highlights) ? body.highlights : []).map((h, idx) => {
        const id = h.id || `hl_${Date.now()}_${idx}`;
        let coverUrl = h.coverUrl || null;
        if (coverUrl && coverUrl.startsWith('/api/ig-feed/media/')) {
          coverUrl = prevById.get(id)?.coverUrl || null;
        }
        return {
          id,
          label: String(h.label || '').slice(0, 30),
          icon: String(h.icon || 'sparkles'),
          coverUrl
        };
      });
      updateData.highlights = JSON.stringify(normalized);
    }

    const updated = await prisma.instagramFeed.update({
      where: { clientId },
      data: updateData,
      include: {
        client: { select: { id: true, name: true } },
        posts: { orderBy: [{ order: 'asc' }, { createdAt: 'desc' }] }
      }
    });

    return NextResponse.json(serializeFeed(updated, { isPublic: false }));
  } catch (error) {
    console.error('[IG Feed PUT client] Error:', error);
    return NextResponse.json({ error: 'Errore salvataggio profilo Instagram' }, { status: 500 });
  }
}
