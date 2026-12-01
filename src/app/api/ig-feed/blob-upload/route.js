import { NextResponse } from 'next/server';
import { handleUpload } from '@vercel/blob/client';

export const dynamic = 'force-dynamic';

// POST /api/ig-feed/blob-upload - Upload diretto browser -> Vercel Blob (per video Reel > 4MB senza limiti serverless)
export async function POST(request) {
  if (!process.env.BLOB_READ_WRITE_TOKEN) {
    return NextResponse.json({ error: 'Vercel Blob non configurato' }, { status: 501 });
  }

  try {
    const body = await request.json();
    const jsonResponse = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        if (!pathname.startsWith('ig-feed/')) {
          throw new Error('Percorso file non consentito');
        }
        return {
          allowedContentTypes: [
            'image/jpeg',
            'image/png',
            'image/webp',
            'image/gif',
            'video/mp4',
            'video/quicktime',
            'video/webm'
          ],
          maximumSizeInBytes: 100 * 1024 * 1024, // fino a 100MB per i Reel
          addRandomSuffix: true
        };
      },
      onUploadCompleted: async () => {
        // Nessuna azione server-side richiesta qui: il client registra poi il post con l'URL ottenuto
      }
    });

    return NextResponse.json(jsonResponse);
  } catch (error) {
    console.error('[IG Feed Blob Upload] Error:', error);
    return NextResponse.json({ error: error.message || 'Errore token upload' }, { status: 400 });
  }
}
