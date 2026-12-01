import { upload } from '@vercel/blob/client';

/**
 * Ridimensiona un'immagine su canvas e restituisce un Blob JPEG ottimizzato.
 */
export function resizeImageToBlob(fileOrBlob, maxDim = 1440, quality = 0.85) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(fileOrBlob);
    const img = new Image();
    img.onload = () => {
      try {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#000000';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        canvas.toBlob(
          (blob) => {
            URL.revokeObjectURL(url);
            if (blob) resolve(blob);
            else reject(new Error('Impossibile comprimere immagine'));
          },
          'image/jpeg',
          quality
        );
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
    img.src = url;
  });
}

/**
 * Estrae un frame di anteprima (poster + thumbnail) da un file video MP4/MOV/WebM.
 */
export function extractVideoPosterBlobs(videoFile) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(videoFile);
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';

    let settled = false;
    const finish = (res) => {
      if (settled) return;
      settled = true;
      URL.revokeObjectURL(url);
      resolve(res);
    };

    const timeout = setTimeout(() => finish({ posterBlob: null, thumbBlob: null }), 8000);

    video.onloadeddata = () => {
      try {
        const seekTime = video.duration && video.duration > 0.3 ? 0.25 : 0;
        video.currentTime = seekTime;
      } catch {
        capture();
      }
    };

    const capture = () => {
      clearTimeout(timeout);
      try {
        const w = video.videoWidth || 720;
        const h = video.videoHeight || 1280;

        const makeCanvasBlob = (maxD, q) =>
          new Promise((res) => {
            let cw = w;
            let ch = h;
            if (cw > maxD || ch > maxD) {
              if (cw >= ch) {
                ch = Math.round((ch * maxD) / cw);
                cw = maxD;
              } else {
                cw = Math.round((cw * maxD) / ch);
                ch = maxD;
              }
            }
            const c = document.createElement('canvas');
            c.width = cw;
            c.height = ch;
            const ctx = c.getContext('2d');
            ctx.drawImage(video, 0, 0, cw, ch);
            c.toBlob((b) => res(b), 'image/jpeg', q);
          });

        Promise.all([makeCanvasBlob(900, 0.82), makeCanvasBlob(420, 0.76)]).then(
          ([posterBlob, thumbBlob]) => finish({ posterBlob, thumbBlob })
        );
      } catch {
        finish({ posterBlob: null, thumbBlob: null });
      }
    };

    video.onseeked = capture;
    video.onerror = () => {
      clearTimeout(timeout);
      finish({ posterBlob: null, thumbBlob: null });
    };

    video.src = url;
  });
}

/**
 * Carica un file/blob su Vercel Blob (multipart diretto per video/file grandi) o tramite /api/ig-feed/upload.
 */
export async function uploadIgMedia(fileOrBlob, filename, folder = 'media', onProgress = null) {
  const safeName = (filename || 'media').replace(/[^a-zA-Z0-9._-]/g, '_');
  const mime = fileOrBlob.type || 'application/octet-stream';
  const isLarge = (fileOrBlob.size || 0) > 3.2 * 1024 * 1024;
  const isVideo = mime.startsWith('video/');

  // Per video o file grandi (> 3.2MB), usa upload diretto client -> Vercel Blob (multipart, nessun limite 4.5MB)
  if (isLarge || isVideo) {
    try {
      const pathname = `ig-feed/${folder}/${Date.now()}_${safeName}`;
      const blob = await upload(pathname, fileOrBlob, {
        access: 'private',
        handleUploadUrl: '/api/ig-feed/blob-upload',
        multipart: (fileOrBlob.size || 0) > 5 * 1024 * 1024,
        contentType: mime,
        onUploadProgress: onProgress
          ? (ev) => onProgress(Math.round(ev.percentage || 0))
          : undefined
      });
      return { url: blob.url, mimeType: mime };
    } catch (err) {
      // Se in locale non c'è Vercel Blob e il file è piccolo, prova fallback server upload
      if ((fileOrBlob.size || 0) > 3.8 * 1024 * 1024) {
        throw new Error(`Upload video fallito: ${err?.message || 'verifica Vercel Blob'}`);
      }
    }
  }

  const fd = new FormData();
  fd.append('file', fileOrBlob, safeName);
  fd.append('folder', folder);

  const res = await fetch('/api/ig-feed/upload', {
    method: 'POST',
    body: fd
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || `Errore upload (${res.status})`);
  }

  return res.json();
}
