import { NextResponse } from 'next/server';
import { put } from '@vercel/blob';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// POST /api/ig-feed/upload - Carica immagini (foto, thumb, poster, avatar) o piccoli video
export async function POST(request) {
  try {
    const formData = await request.formData();
    const file = formData.get('file');
    const folder = String(formData.get('folder') || 'media').replace(/[^a-zA-Z0-9_-]/g, '');

    if (!file) {
      return NextResponse.json({ error: 'Nessun file fornito' }, { status: 400 });
    }

    const mimeType = file.type || 'application/octet-stream';
    const safeName = (file.name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');

    // Se Vercel Blob è configurato (produzione), carica lì in modalità privata
    if (process.env.BLOB_READ_WRITE_TOKEN) {
      try {
        const blob = await put(`ig-feed/${folder}/${Date.now()}_${safeName}`, file, {
          access: 'private',
          contentType: mimeType
        });
        return NextResponse.json({ url: blob.url, mimeType });
      } catch (blobErr) {
        console.warn('[IG Feed Upload] Blob put fallback to data URL:', blobErr?.message);
      }
    }

    // Fallback locale (senza BLOB_READ_WRITE_TOKEN): salva data URI compatto nel DB
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length > 4 * 1024 * 1024) {
      return NextResponse.json(
        { error: 'File troppo grande senza Vercel Blob configurato (max 4MB in locale)' },
        { status: 413 }
      );
    }
    const dataUrl = `data:${mimeType};base64,${buffer.toString('base64')}`;
    return NextResponse.json({ url: dataUrl, mimeType });
  } catch (error) {
    console.error('[IG Feed Upload] Error:', error);
    return NextResponse.json({ error: error.message || 'Errore upload media' }, { status: 500 });
  }
}
