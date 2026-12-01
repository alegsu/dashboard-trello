import { NextResponse } from 'next/server';
import { get } from '@vercel/blob';
import { prisma } from '@/utils/prisma';
import { decrypt } from '@/utils/auth';
import { safeParseHighlights } from '@/utils/igFeed';

export const dynamic = 'force-dynamic';

// GET /api/ig-feed/media/[id]?kind=media|thumb|poster|avatar|hl_0&share=<token>
export async function GET(request, { params }) {
  try {
    const { id } = await params;
    const { searchParams } = new URL(request.url);
    const kind = searchParams.get('kind') || 'media';
    const shareToken = searchParams.get('share') || '';

    // Verifica autenticazione: sessione GestionAle OPPURE shareToken valido
    const sessionCookie = request.cookies.get('session')?.value;
    const session = sessionCookie ? await decrypt(sessionCookie) : null;

    let rawUrl = null;
    let fallbackMime = 'image/jpeg';

    if (kind === 'avatar' || kind.startsWith('hl_')) {
      const feed = await prisma.instagramFeed.findUnique({
        where: { id },
        select: { id: true, avatarUrl: true, highlights: true, shareToken: true, shareEnabled: true }
      });
      if (!feed) {
        return NextResponse.json({ error: 'Feed non trovato' }, { status: 404 });
      }
      const allowed = Boolean(session) || (feed.shareEnabled && shareToken && feed.shareToken === shareToken);
      if (!allowed) {
        return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 });
      }
      if (kind === 'avatar') {
        rawUrl = feed.avatarUrl;
      } else {
        const hls = safeParseHighlights(feed.highlights);
        const slideMatch = kind.match(/^hl_(\d+)_s_(\d+)$/);
        if (slideMatch) {
          const hIdx = parseInt(slideMatch[1], 10);
          const sIdx = parseInt(slideMatch[2], 10);
          rawUrl = hls[hIdx]?.slides?.[sIdx]?.imageUrl || null;
        } else {
          const idx = parseInt(kind.replace('hl_', ''), 10);
          rawUrl = hls[idx]?.coverUrl || null;
        }
      }
    } else {
      const post = await prisma.instagramFeedPost.findUnique({
        where: { id },
        include: {
          feed: { select: { shareToken: true, shareEnabled: true } }
        }
      });
      if (!post) {
        return NextResponse.json({ error: 'Post non trovato' }, { status: 404 });
      }
      const allowed = Boolean(session) || (post.feed?.shareEnabled && shareToken && post.feed?.shareToken === shareToken);
      if (!allowed) {
        return NextResponse.json({ error: 'Non autorizzato' }, { status: 401 });
      }
      if (kind === 'thumb') {
        rawUrl = post.thumbUrl || post.posterUrl || post.mediaUrl;
      } else if (kind === 'poster') {
        rawUrl = post.posterUrl || post.thumbUrl || post.mediaUrl;
      } else {
        rawUrl = post.mediaUrl;
        fallbackMime = post.mediaMime || 'image/jpeg';
      }
    }

    if (!rawUrl) {
      return NextResponse.json({ error: 'Media non disponibile' }, { status: 404 });
    }

    // 1. Data URI salvato in DB (fallback locale / piccoli file)
    if (rawUrl.startsWith('data:')) {
      const match = rawUrl.match(/^data:([^;]+);base64,(.*)$/s);
      if (!match) {
        return NextResponse.json({ error: 'Data URI non valido' }, { status: 400 });
      }
      const contentType = match[1] || fallbackMime;
      const buf = Buffer.from(match[2], 'base64');
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Length': String(buf.length),
          'Cache-Control': 'private, max-age=86400'
        }
      });
    }

    // 2. Vercel Blob (privato)
    if (rawUrl.includes('blob.vercel-storage.com')) {
      const result = await get(rawUrl, { access: 'private' });
      if (!result || !result.stream) {
        return NextResponse.json({ error: 'Blob non trovato' }, { status: 404 });
      }
      const headers = {
        'Content-Type': result.blob.contentType || fallbackMime,
        'Cache-Control': 'private, max-age=86400'
      };
      if (result.blob.size) {
        headers['Content-Length'] = String(result.blob.size);
      }
      return new NextResponse(result.stream, { status: 200, headers });
    }

    // 3. URL esterno pubblico
    return NextResponse.redirect(rawUrl);
  } catch (error) {
    console.error('[IG Feed Media Proxy] Error:', error);
    return NextResponse.json({ error: 'Errore caricamento media' }, { status: 500 });
  }
}
