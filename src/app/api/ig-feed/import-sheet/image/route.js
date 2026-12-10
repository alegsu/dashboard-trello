import { NextResponse } from 'next/server';
import { get } from '@vercel/blob';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';

export const dynamic = 'force-dynamic';

const MIME_MAP = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif'
};

// GET /api/ig-feed/import-sheet/image?blob=... | ?local=...
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const blobUrl = searchParams.get('blob');
    const localName = searchParams.get('local');

    if (blobUrl) {
      let parsedUrl;
      try {
        parsedUrl = new URL(blobUrl);
      } catch {
        return NextResponse.json({ error: 'URL blob non valido' }, { status: 400 });
      }
      if (
        parsedUrl.protocol !== 'https:' ||
        !parsedUrl.hostname.endsWith('.blob.vercel-storage.com') ||
        !parsedUrl.pathname.includes('/ig-feed/sheet-import/')
      ) {
        return NextResponse.json({ error: 'Percorso blob non consentito' }, { status: 403 });
      }

      const result = await get(blobUrl, { access: 'private' });
      if (!result || !result.stream) {
        return NextResponse.json({ error: 'Immagine non trovata' }, { status: 404 });
      }

      const headers = {
        'Content-Type': result.blob.contentType || 'image/png',
        'Cache-Control': 'private, max-age=3600'
      };
      if (result.blob.size) headers['Content-Length'] = String(result.blob.size);
      return new NextResponse(result.stream, { status: 200, headers });
    }

    if (localName) {
      if (!/^[a-zA-Z0-9._-]+$/.test(localName)) {
        return NextResponse.json({ error: 'Nome file non valido' }, { status: 400 });
      }
      const filePath = path.join(os.tmpdir(), 'ig-sheet-import', localName);
      const buf = await fs.readFile(filePath);
      const ext = (localName.split('.').pop() || 'png').toLowerCase();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          'Content-Type': MIME_MAP[ext] || 'image/png',
          'Content-Length': String(buf.length),
          'Cache-Control': 'private, max-age=3600'
        }
      });
    }

    return NextResponse.json({ error: 'Parametro immagine mancante' }, { status: 400 });
  } catch (error) {
    console.error('[IG Sheet Image Preview] Error:', error);
    return NextResponse.json({ error: 'Impossibile caricare l’anteprima' }, { status: 404 });
  }
}
