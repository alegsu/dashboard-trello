import { NextResponse } from 'next/server';
import zlib from 'zlib';
import crypto from 'crypto';
import fs from 'fs/promises';
import path from 'path';
import os from 'os';
import { put } from '@vercel/blob';
import { extractGoogleSheetId, parseEditorialXlsx } from '@/utils/igSheetParser';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

async function storeExtractedImage(imgObj, batchId, idx) {
  if (!imgObj || !imgObj.bytes) return null;
  const ext = (imgObj.ext || 'png').replace(/[^a-z0-9]/gi, '').toLowerCase() || 'png';
  const mimeType = imgObj.mimeType || 'image/png';
  const sizeKB = Math.round(imgObj.bytes.byteLength / 1024);

  if (process.env.BLOB_READ_WRITE_TOKEN) {
    try {
      const pathname = `ig-feed/sheet-import/${batchId}_${idx}.${ext}`;
      const blob = await put(pathname, Buffer.from(imgObj.bytes), {
        access: 'private',
        contentType: mimeType
      });
      return {
        imageRef: blob.url,
        previewUrl: `/api/ig-feed/import-sheet/image?blob=${encodeURIComponent(blob.url)}`,
        mimeType,
        sizeKB
      };
    } catch (err) {
      console.warn('[IG Sheet Import] Blob upload fallback to temp file:', err?.message);
    }
  }

  // Fallback locale: salva in /tmp/ig-sheet-import/ (zero limiti JSON e zero peso DB prima della conferma)
  const tempDir = path.join(os.tmpdir(), 'ig-sheet-import');
  await fs.mkdir(tempDir, { recursive: true });
  const fileName = `${batchId}_${idx}.${ext}`;
  await fs.writeFile(path.join(tempDir, fileName), Buffer.from(imgObj.bytes));
  return {
    imageRef: `local:${fileName}`,
    previewUrl: `/api/ig-feed/import-sheet/image?local=${encodeURIComponent(fileName)}`,
    mimeType,
    sizeKB
  };
}

async function runInBatches(items, batchSize, worker) {
  const results = new Array(items.length);
  for (let i = 0; i < items.length; i += batchSize) {
    const slice = items.slice(i, i + batchSize);
    const out = await Promise.all(slice.map((item, j) => worker(item, i + j)));
    for (let j = 0; j < out.length; j++) {
      results[i + j] = out[j];
    }
  }
  return results;
}

function extractFilenameFromHeader(disposition = '') {
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;\n]+)/i);
  if (utf8Match) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const plainMatch = disposition.match(/filename="?([^";\n]+)"?/i);
  return plainMatch ? plainMatch[1].trim() : '';
}

// POST /api/ig-feed/import-sheet/parse - Risolve il download diretto CORS del Google Sheet (o parsing server di fallback)
export async function POST(request) {
  try {
    const body = await request.json().catch(() => ({}));
    const sheetUrl = String(body.sheetUrl || '').trim();
    const mode = body.mode === 'server' ? 'server' : 'resolve';

    if (!sheetUrl) {
      return NextResponse.json({ error: 'Inserisci il link del Google Sheet' }, { status: 400 });
    }

    const sheetId = extractGoogleSheetId(sheetUrl);
    if (!sheetId) {
      return NextResponse.json(
        { error: 'Link Google Sheet non valido. Copia l’URL completo (es. https://docs.google.com/spreadsheets/d/.../edit)' },
        { status: 400 }
      );
    }

    const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=xlsx`;

    // FAST PATH (default): risolvi il redirect 307 di Google verso googleusercontent.com (CORS Access-Control-Allow-Origin: *)
    // così il browser scarica ed elabora direttamente lo .xlsx + tutte le immagini in memoria senza limiti 4.5MB né /tmp!
    if (mode === 'resolve') {
      const hop = await fetch(exportUrl, {
        cache: 'no-store',
        redirect: 'manual',
        headers: { 'User-Agent': 'GestionAle/1.0' }
      });

      const location = hop.headers.get('location') || '';
      if (
        hop.status === 401 ||
        hop.status === 403 ||
        location.includes('accounts.google.com') ||
        location.includes('ServiceLogin')
      ) {
        return NextResponse.json(
          {
            error:
              'Il Google Sheet è privato o non accessibile. Imposta la condivisione su "Chiunque abbia il link → Visualizzatore", oppure scaricalo (File → Scarica → Microsoft Excel .xlsx) e caricalo dalla scheda "Carica file .xlsx".'
          },
          { status: 403 }
        );
      }

      if (hop.status >= 300 && hop.status < 400 && location) {
        return NextResponse.json({
          strategy: 'direct',
          downloadUrl: location,
          sheetId
        });
      }

      // Se Google ha risposto direttamente 200 senza redirect
      const ct = (hop.headers.get('content-type') || '').toLowerCase();
      if (hop.ok && !ct.includes('text/html')) {
        const ab = await hop.arrayBuffer();
        const buf = Buffer.from(ab);
        if (buf.length >= 100 && buf.readUInt16LE(0) === 0x4b50 && buf.length <= 3.2 * 1024 * 1024) {
          const fileName =
            extractFilenameFromHeader(hop.headers.get('content-disposition') || '') ||
            `sheet_${sheetId.slice(0, 8)}.xlsx`;
          return NextResponse.json({
            strategy: 'inline',
            fileName,
            base64: buf.toString('base64')
          });
        }
      }

      if (!hop.ok) {
        return NextResponse.json(
          { error: `Impossibile accedere al Google Sheet (HTTP ${hop.status}). Verifica che sia condiviso in lettura.` },
          { status: 403 }
        );
      }
    }

    // FALLBACK SERVER MODE
    const res = await fetch(exportUrl, {
      cache: 'no-store',
      redirect: 'follow',
      headers: {
        'User-Agent': 'GestionAle/1.0'
      }
    });

    const contentType = (res.headers.get('content-type') || '').toLowerCase();
    if (res.status === 401 || res.status === 403 || contentType.includes('text/html')) {
      return NextResponse.json(
        {
          error:
            'Il Google Sheet è privato o non accessibile. Imposta la condivisione su "Chiunque abbia il link → Visualizzatore", oppure scaricalo (File → Scarica → Microsoft Excel .xlsx) e caricalo dalla scheda "Carica file .xlsx".'
        },
        { status: 403 }
      );
    }

    if (!res.ok) {
      return NextResponse.json(
        { error: `Errore nel download del Google Sheet (HTTP ${res.status})` },
        { status: 502 }
      );
    }

    const arrayBuffer = await res.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    if (buffer.length < 100 || buffer.readUInt16LE(0) !== 0x4b50) {
      return NextResponse.json(
        {
          error:
            'Il file scaricato da Google Sheets non è un file Excel valido. Verifica che il foglio sia condiviso in lettura ("Chiunque abbia il link").'
        },
        { status: 400 }
      );
    }

    const fileName = extractFilenameFromHeader(res.headers.get('content-disposition') || '') || `sheet_${sheetId.slice(0, 8)}.xlsx`;
    const parsed = await parseEditorialXlsx(buffer, {
      fileName,
      inflateRawFn: (u8) => zlib.inflateRawSync(u8)
    });

    const batchId = `${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

    // Deduplica eventuali immagini condivise (stesso mediaPath)
    const uniqueMediaMap = new Map();
    const queue = [];

    const registerImg = (img) => {
      if (!img || !img.bytes) return null;
      const key = img.mediaPath || `anon_${queue.length}`;
      if (!uniqueMediaMap.has(key)) {
        const idx = queue.length;
        uniqueMediaMap.set(key, idx);
        queue.push(img);
      }
      return uniqueMediaMap.get(key);
    };

    const logoIdx = registerImg(parsed.logoImage);
    const sheetPostImgIdx = parsed.sheets.map((s) => s.posts.map((p) => registerImg(p.image)));

    const storedList = await runInBatches(queue, 5, (img, idx) => storeExtractedImage(img, batchId, idx));

    const logo = logoIdx !== null && logoIdx !== undefined ? storedList[logoIdx] : null;

    const serializedSheets = parsed.sheets.map((s, sIdx) => ({
      name: s.name,
      layout: s.layout,
      baseYear: s.baseYear,
      baseMonth: s.baseMonth,
      postsCount: s.postsCount,
      igPostsCount: s.igPostsCount,
      imagesCount: s.imagesCount,
      posts: s.posts.map((p, pIdx) => {
        const imgIdx = sheetPostImgIdx[sIdx][pIdx];
        const storedImg = imgIdx !== null && imgIdx !== undefined ? storedList[imgIdx] : null;
        return {
          tempId: p.tempId,
          sheetName: p.sheetName,
          scheduledDate: p.scheduledDate,
          formatRaw: p.formatRaw,
          type: p.type,
          socialRaw: p.socialRaw,
          hasInstagram: p.hasInstagram,
          statusRaw: p.statusRaw,
          approvalStatus: p.approvalStatus,
          topic: p.topic,
          objective: p.objective,
          eventi: p.eventi,
          content: p.content,
          captionEn: p.captionEn || '',
          stories: p.stories,
          driveLink: p.driveLink,
          driveLabel: p.driveLabel,
          inspoLinks: p.inspoLinks || [],
          note: p.note,
          image: storedImg
        };
      })
    }));

    return NextResponse.json({
      fileName: parsed.fileName,
      sheetNames: parsed.sheetNames,
      logo,
      sheets: serializedSheets
    });
  } catch (error) {
    console.error('[IG Sheet Parse] Error:', error);
    return NextResponse.json(
      { error: error?.message || 'Errore durante l’analisi del Google Sheet' },
      { status: 500 }
    );
  }
}
