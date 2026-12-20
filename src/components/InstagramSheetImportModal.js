'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  X, FileSpreadsheet, Link2, Upload, Sparkles, Check, ExternalLink,
  AlertCircle, Film, Image as ImageIcon, RefreshCw, ArrowDownUp
} from 'lucide-react';
import styles from './InstagramFeedView.module.css';
import { parseEditorialXlsx, buildSheetCaption } from '@/utils/igSheetParser';
import { resizeImageToBlob, uploadIgMedia } from '@/utils/igMediaClient';

function formatShortDate(ymd) {
  if (!ymd) return 'Senza data';
  try {
    const d = new Date(`${ymd}T12:00:00Z`);
    return d.toLocaleDateString('it-IT', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' });
  } catch {
    return ymd;
  }
}

const APPROVAL_BADGE = {
  APPROVED: { label: '✓ OK', bg: 'rgba(16, 185, 129, 0.16)', color: '#10b981' },
  PENDING: { label: '⏳ Attesa', bg: 'rgba(59, 130, 246, 0.16)', color: '#3b82f6' },
  CHANGES: { label: '⚠ Modifiche', bg: 'rgba(245, 158, 11, 0.16)', color: '#f59e0b' },
  DRAFT: { label: 'Bozza', bg: 'rgba(115, 115, 115, 0.15)', color: '#737373' }
};

export default function InstagramSheetImportModal({
  feed,
  onClose,
  onImported
}) {
  const [sourceTab, setSourceTab] = useState('url'); // 'url' | 'file'
  const [sheetUrl, setSheetUrl] = useState(feed?.sourceSheetUrl || '');
  const [saveSheetUrl, setSaveSheetUrl] = useState(true);
  const [parsing, setParsing] = useState(false);
  const [parseStatusText, setParseStatusText] = useState('');
  const [parseError, setParseError] = useState('');

  // Parsed workbook result
  const [parsedData, setParsedData] = useState(null); // { sourceType: 'url'|'file', fileName, sheets, logo }
  const [activeSheetIdx, setActiveSheetIdx] = useState(0);

  // Import configuration
  const [onlyInstagram, setOnlyInstagram] = useState(true);
  const [captionMode, setCaptionMode] = useState('sheet'); // 'sheet' | 'sheet_meta' | 'empty' | 'ai'
  const [importMode, setImportMode] = useState(() => (feed?.posts?.length ? 'upsert_by_date' : 'prepend'));
  const [sortOrder, setSortOrder] = useState('newest_first'); // 'newest_first' | 'chronological'
  const [useLogoAsAvatar, setUseLogoAsAvatar] = useState(false);

  // Per-post overrides (keyed by tempId)
  const [selectedMap, setSelectedMap] = useState({});
  const [typeOverrides, setTypeOverrides] = useState({});
  const [captionOverrides, setCaptionOverrides] = useState({});
  const [captionEnOverrides, setCaptionEnOverrides] = useState({});

  // AI caption generation state
  const [generatingAi, setGeneratingAi] = useState(false);
  const [aiError, setAiError] = useState('');

  // Commit state
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState('');
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const fileInputRef = useRef(null);
  const objectUrlsRef = useRef([]);

  const cleanupObjectUrls = () => {
    for (const u of objectUrlsRef.current) {
      try { URL.revokeObjectURL(u); } catch {}
    }
    objectUrlsRef.current = [];
  };

  useEffect(() => {
    return () => cleanupObjectUrls();
  }, []);

  const initializeSelectionFromSheets = (sheets, logoObj) => {
    const sel = {};
    for (const s of sheets) {
      for (const p of s.posts) {
        // Seleziona di default tutti i post IG che hanno un'immagine estratta
        sel[p.tempId] = Boolean(p.hasInstagram && p.image);
      }
    }
    setSelectedMap(sel);
    setTypeOverrides({});
    setCaptionOverrides({});
    setCaptionEnOverrides({});
    setAiError('');
    setActiveSheetIdx(0);
    setUseLogoAsAvatar(Boolean(logoObj && !feed?.avatarSrc));
  };

  const parseXlsxBufferInBrowser = async (arrayBuffer, { fileName, sourceType, sourceUrl = '' }) => {
    setParseStatusText('Estrazione post e immagini dal foglio…');
    const parsed = await parseEditorialXlsx(arrayBuffer, { fileName });

    const makeLocalImg = (img) => {
      if (!img || !img.bytes) return null;
      const blob = new Blob([img.bytes], { type: img.mimeType || 'image/png' });
      const previewUrl = URL.createObjectURL(blob);
      objectUrlsRef.current.push(previewUrl);
      return {
        blob,
        previewUrl,
        mimeType: img.mimeType || 'image/png',
        sizeKB: Math.round(img.bytes.byteLength / 1024)
      };
    };

    const logoObj = makeLocalImg(parsed.logoImage);
    const sheets = parsed.sheets.map((s) => ({
      ...s,
      posts: s.posts.map((p) => ({
        ...p,
        image: makeLocalImg(p.image)
      }))
    }));

    if (sheets.length === 0 || sheets.every((s) => s.posts.length === 0)) {
      throw new Error('Nessun post rilevato nel foglio. Assicurati che contenga il calendario settimanale o una tabella con colonne Data/Contenuto/Foto.');
    }

    setParsedData({
      sourceType,
      sourceUrl,
      fileName: fileName || 'Piano Editoriale.xlsx',
      sheets,
      logo: logoObj
    });
    initializeSelectionFromSheets(sheets, logoObj);
  };

  // 1. Parse Google Sheet: risolve l'URL diretto CORS (googleusercontent.com) e scarica/estrae nel browser!
  const handleParseGoogleSheet = async (urlOverride = null) => {
    const targetUrl = String(urlOverride ?? sheetUrl).trim();
    if (!targetUrl) {
      setParseError('Incolla il link del Google Sheet del cliente.');
      return;
    }
    setParsing(true);
    setParseStatusText('Connessione a Google Sheets…');
    setParseError('');
    cleanupObjectUrls();

    try {
      const res = await fetch('/api/ig-feed/import-sheet/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sheetUrl: targetUrl, mode: 'resolve' })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || `Errore lettura Google Sheet (${res.status})`);
      }

      // Strategia 1: Download diretto CORS dal CDN Google -> parsing 100% nel browser (zero limiti e zero 404!)
      if (data.strategy === 'direct' && data.downloadUrl) {
        setParseStatusText('Download foglio e immagini da Google…');
        try {
          const dlRes = await fetch(data.downloadUrl, { mode: 'cors', credentials: 'omit' });
          if (!dlRes.ok) throw new Error(`HTTP ${dlRes.status}`);
          const cd = dlRes.headers.get('content-disposition') || '';
          let fileName = `GoogleSheet_${(data.sheetId || '').slice(0, 6)}.xlsx`;
          const utf8M = cd.match(/filename\*=UTF-8''([^;\n]+)/i);
          const plainM = cd.match(/filename="?([^";\n]+)"?/i);
          if (utf8M) {
            try { fileName = decodeURIComponent(utf8M[1].trim()); } catch {}
          } else if (plainM) {
            fileName = plainM[1].trim();
          }
          const ab = await dlRes.arrayBuffer();
          await parseXlsxBufferInBrowser(ab, { fileName, sourceType: 'url', sourceUrl: targetUrl });
          return;
        } catch (directErr) {
          console.warn('[IG Sheet] Direct browser download fallback to server:', directErr?.message);
          // Fallback al parsing lato server se il browser blocca il fetch diretto
          setParseStatusText('Elaborazione lato server…');
          const srvRes = await fetch('/api/ig-feed/import-sheet/parse', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ sheetUrl: targetUrl, mode: 'server' })
          });
          const srvData = await srvRes.json().catch(() => ({}));
          if (!srvRes.ok) {
            throw new Error(srvData.error || `Errore lettura Google Sheet (${srvRes.status})`);
          }
          if (!srvData.sheets || srvData.sheets.every((s) => s.posts.length === 0)) {
            throw new Error('Nessun post rilevato nel foglio.');
          }
          setParsedData({
            sourceType: 'url',
            sourceUrl: targetUrl,
            fileName: srvData.fileName || 'Google Sheet',
            sheets: srvData.sheets,
            logo: srvData.logo || null
          });
          initializeSelectionFromSheets(srvData.sheets, srvData.logo);
          return;
        }
      }

      // Strategia 2: File piccolo restituito inline in base64
      if (data.strategy === 'inline' && data.base64) {
        const binStr = atob(data.base64);
        const bytes = new Uint8Array(binStr.length);
        for (let i = 0; i < binStr.length; i++) bytes[i] = binStr.charCodeAt(i);
        await parseXlsxBufferInBrowser(bytes.buffer, {
          fileName: data.fileName || 'GoogleSheet.xlsx',
          sourceType: 'url',
          sourceUrl: targetUrl
        });
        return;
      }

      // Strategia 3: risposta già parsata dal server
      if (!data.sheets || data.sheets.every((s) => s.posts.length === 0)) {
        throw new Error('Nessun post rilevato nel foglio. Controlla che contenga il calendario settimanale o una tabella con colonne Data/Contenuto/Foto.');
      }

      setParsedData({
        sourceType: 'url',
        sourceUrl: targetUrl,
        fileName: data.fileName || 'Google Sheet',
        sheets: data.sheets,
        logo: data.logo || null
      });
      initializeSelectionFromSheets(data.sheets, data.logo);
    } catch (err) {
      setParseError(err?.message || 'Impossibile leggere il Google Sheet');
    } finally {
      setParsing(false);
      setParseStatusText('');
    }
  };

  // 2. Parse local .xlsx directly in the browser (zero server payload limits!)
  const handleLocalFile = async (file) => {
    if (!file) return;
    if (!/\.xlsx$/i.test(file.name)) {
      setParseError('Carica un file in formato Excel (.xlsx). Da Google Sheets: File → Scarica → Microsoft Excel (.xlsx).');
      return;
    }

    setParsing(true);
    setParseStatusText('Lettura file Excel…');
    setParseError('');
    cleanupObjectUrls();

    try {
      const buf = await file.arrayBuffer();
      await parseXlsxBufferInBrowser(buf, { fileName: file.name, sourceType: 'file' });
    } catch (err) {
      console.error('[IG Sheet Local Parse] Error:', err);
      setParseError(err?.message || 'Errore durante la lettura del file .xlsx');
    } finally {
      setParsing(false);
      setParseStatusText('');
    }
  };

  const activeSheet = parsedData?.sheets?.[activeSheetIdx] || null;

  const visiblePosts = useMemo(() => {
    if (!activeSheet) return [];
    let list = activeSheet.posts.filter((p) => (onlyInstagram ? p.hasInstagram : true));
    if (sortOrder === 'newest_first') {
      list = [...list].reverse();
    }
    return list;
  }, [activeSheet, onlyInstagram, sortOrder]);

  const selectedPosts = useMemo(() => {
    return visiblePosts.filter((p) => selectedMap[p.tempId] && p.image);
  }, [visiblePosts, selectedMap]);

  const getEffectiveType = (p) => typeOverrides[p.tempId] || p.type || 'post';

  const getEffectiveCaption = (p) => {
    if (captionOverrides[p.tempId] !== undefined) return captionOverrides[p.tempId];
    if (captionMode === 'empty') return '';
    if (captionMode === 'sheet_meta') return buildSheetCaption(p, { includeMeta: true });
    return buildSheetCaption(p, { includeMeta: false });
  };

  const getEffectiveCaptionEn = (p) => {
    if (captionEnOverrides[p.tempId] !== undefined) return captionEnOverrides[p.tempId];
    return p.captionEn || '';
  };

  const toggleAllVisible = (checked) => {
    setSelectedMap((prev) => {
      const next = { ...prev };
      for (const p of visiblePosts) {
        if (p.image) next[p.tempId] = checked;
      }
      return next;
    });
  };

  // Generate AI captions for currently selected posts
  const handleGenerateAiCaptions = async (targetPosts = null) => {
    const list = targetPosts || selectedPosts;
    if (list.length === 0) return null;

    setGeneratingAi(true);
    setAiError('');
    try {
      const res = await fetch('/api/ig-feed/import-sheet/generate-captions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: feed.clientId,
          brandName: feed.displayName || feed.clientName || feed.handle || '',
          aiTonePrompt: feed.aiTonePrompt || '',
          bilingual: Boolean(feed.bilingual),
          items: list.map((p) => ({
            tempId: p.tempId,
            scheduledDate: p.scheduledDate,
            formatRaw: p.formatRaw,
            type: getEffectiveType(p),
            topic: p.topic,
            objective: p.objective,
            content: p.content,
            note: p.note
          }))
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Errore generazione copy AI');
      }
      const map = data.captions || {};
      setCaptionOverrides((prev) => {
        const next = { ...prev };
        for (const [id, val] of Object.entries(map)) {
          if (val?.caption) next[id] = val.caption;
        }
        return next;
      });
      if (feed.bilingual) {
        setCaptionEnOverrides((prev) => {
          const next = { ...prev };
          for (const [id, val] of Object.entries(map)) {
            if (val?.captionEn) next[id] = val.captionEn;
          }
          return next;
        });
      }
      return map;
    } catch (err) {
      setAiError(err?.message || 'Errore generazione AI');
      return null;
    } finally {
      setGeneratingAi(false);
    }
  };

  // Fetch image as Blob (either from local parsed Blob or authenticated previewUrl)
  const resolveImageBlob = async (imgObj) => {
    if (!imgObj) return null;
    if (imgObj.blob) return imgObj.blob;
    if (imgObj.previewUrl) {
      const r = await fetch(imgObj.previewUrl);
      if (!r.ok) throw new Error(`Download anteprima fallito (${r.status})`);
      return await r.blob();
    }
    return null;
  };

  // Optimize & upload one post image (returns { mediaUrl, thumbUrl, mediaMime })
  const uploadOptimizedPostImage = async (imgObj, safeBaseName) => {
    try {
      const rawBlob = await resolveImageBlob(imgObj);
      if (!rawBlob) throw new Error('Blob immagine non disponibile');

      const [mediaBlob, thumbBlob] = await Promise.all([
        resizeImageToBlob(rawBlob, 1200, 0.82),
        resizeImageToBlob(rawBlob, 420, 0.76)
      ]);

      const [mediaUp, thumbUp] = await Promise.all([
        uploadIgMedia(mediaBlob, `${safeBaseName}.jpg`, 'media'),
        uploadIgMedia(thumbBlob, `thumb_${safeBaseName}.jpg`, 'thumbs')
      ]);

      return {
        mediaUrl: mediaUp.url,
        thumbUrl: thumbUp.url,
        mediaMime: 'image/jpeg'
      };
    } catch (err) {
      // Fallback: se l'immagine originale è già su Vercel Blob (es. PNG > 4.5MB), usala direttamente
      if (imgObj?.imageRef && imgObj.imageRef.includes('blob.vercel-storage.com')) {
        return {
          mediaUrl: imgObj.imageRef,
          thumbUrl: null,
          mediaMime: imgObj.mimeType || 'image/png'
        };
      }
      throw err;
    }
  };

  const handleCommitImport = async () => {
    if (selectedPosts.length === 0) return;

    if (
      importMode === 'replace' &&
      (feed?.posts?.length || 0) > 0 &&
      !window.confirm(`Stai per sostituire tutti i ${feed.posts.length} post attualmente presenti nel feed con i ${selectedPosts.length} post del foglio. Continuare?`)
    ) {
      return;
    }

    setImporting(true);
    setParseError('');
    try {
      // Se l'utente ha scelto modalità AI ma non ha ancora generato le bozze, le generiamo ora
      let aiGeneratedMap = null;
      if (captionMode === 'ai') {
        const missingAi = selectedPosts.filter((p) => captionOverrides[p.tempId] === undefined);
        if (missingAi.length > 0) {
          setImportProgress(`Generazione bozze copy AI per ${missingAi.length} post…`);
          aiGeneratedMap = await handleGenerateAiCaptions(missingAi);
        }
      }

      // Opzionale: carica logo come avatar
      let avatarUrl = null;
      if (useLogoAsAvatar && parsedData?.logo) {
        setImportProgress('Ottimizzazione logo profilo…');
        try {
          const logoBlob = await resolveImageBlob(parsedData.logo);
          if (logoBlob) {
            const resizedAvatar = await resizeImageToBlob(logoBlob, 512, 0.88);
            const up = await uploadIgMedia(resizedAvatar, 'logo_avatar.jpg', 'avatars');
            avatarUrl = up.url;
          }
        } catch (err) {
          console.warn('[IG Sheet] Logo upload skipped:', err?.message);
        }
      }

      // Ottimizza e carica le immagini in piccoli batch da 3 in parallelo
      const readyPosts = new Array(selectedPosts.length);
      let doneCount = 0;

      for (let i = 0; i < selectedPosts.length; i += 3) {
        const chunk = selectedPosts.slice(i, i + 3);
        setImportProgress(`Ottimizzazione e caricamento immagini (${doneCount}/${selectedPosts.length})…`);
        await Promise.all(
          chunk.map(async (p, j) => {
            const idx = i + j;
            const baseName = `ped_${p.scheduledDate || idx}_${idx}`;
            const uploaded = await uploadOptimizedPostImage(p.image, baseName);

            let finalCaption = getEffectiveCaption(p);
            let finalCaptionEn = getEffectiveCaptionEn(p);
            if (aiGeneratedMap && aiGeneratedMap[p.tempId]) {
              if (aiGeneratedMap[p.tempId].caption) finalCaption = aiGeneratedMap[p.tempId].caption;
              if (aiGeneratedMap[p.tempId].captionEn) finalCaptionEn = aiGeneratedMap[p.tempId].captionEn;
            }

            const statusUpper = String(p.statusRaw || '').toUpperCase();
            let publishStatus = 'DRAFT';
            if (statusUpper.includes('PUBBLICAT')) publishStatus = 'PUBLISHED';
            else if (statusUpper.includes('PROGRAMMAT')) publishStatus = 'SCHEDULED';
            else if (statusUpper.includes('PRONTA') || statusUpper.includes('APPROVAT')) publishStatus = 'READY';

            readyPosts[idx] = {
              type: getEffectiveType(p),
              formatLabel: p.formatRaw || (getEffectiveType(p) === 'reel' ? 'REEL' : 'FOTO'),
              channels: p.socialRaw || 'IG',
              topic: (p.topic || '').replace(/\s+/g, ' ').trim(),
              objective: (p.objective || '').trim(),
              storiesNote: (p.stories || '').trim(),
              driveUrl: p.driveLink || '',
              internalNote: (p.note || '').trim(),
              publishStatus,
              showInGrid: true,
              mediaUrl: uploaded.mediaUrl,
              thumbUrl: uploaded.thumbUrl,
              mediaMime: uploaded.mediaMime,
              caption: finalCaption,
              captionEn: finalCaptionEn,
              scheduledDate: p.scheduledDate || null,
              approvalStatus: p.approvalStatus || 'DRAFT'
            };
            doneCount++;
            setImportProgress(`Ottimizzazione e caricamento immagini (${doneCount}/${selectedPosts.length})…`);
          })
        );
      }

      // Salva nel database a piccoli blocchi da 3 post per volta (evita qualsiasi limite di payload HTTP su Vercel!)
      const finalList = readyPosts.filter(Boolean);
      const SAVE_BATCH_SIZE = 3;
      let totalCreated = 0;
      let totalUpdated = 0;
      let finalFeed = null;

      for (let i = 0; i < finalList.length; i += SAVE_BATCH_SIZE) {
        const batchPosts = finalList.slice(i, i + SAVE_BATCH_SIZE);
        const batchIndex = Math.floor(i / SAVE_BATCH_SIZE);
        const isFinalBatch = i + SAVE_BATCH_SIZE >= finalList.length;

        setImportProgress(`Salvataggio nel Feed Instagram (${Math.min(i + batchPosts.length, finalList.length)}/${finalList.length})…`);

        const res = await fetch(`/api/ig-feed/${feed.clientId}/import-sheet`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mode: importMode,
            posts: batchPosts,
            batchIndex,
            startOrder: i,
            totalPosts: finalList.length,
            isFinalBatch,
            sourceSheetUrl: batchIndex === 0 && parsedData.sourceType === 'url' ? parsedData.sourceUrl : '',
            saveSheetUrl: batchIndex === 0 && parsedData.sourceType === 'url' && saveSheetUrl,
            avatarUrl: batchIndex === 0 ? avatarUrl : null
          })
        });

        const rawText = await res.text();
        let data = {};
        try { data = JSON.parse(rawText); } catch {}

        if (!res.ok) {
          const detail = data.error || rawText.slice(0, 140) || `HTTP ${res.status}`;
          throw new Error(`Errore salvataggio post importati (${res.status}): ${detail}`);
        }

        totalCreated += data.createdCount || 0;
        totalUpdated += data.updatedCount || 0;
        if (data.feed) finalFeed = data.feed;
      }

      onImported?.({
        feed: finalFeed,
        createdCount: totalCreated,
        updatedCount: totalUpdated
      });
      onClose?.();
    } catch (err) {
      setParseError(err?.message || 'Errore durante l’importazione nel feed');
    } finally {
      setImporting(false);
      setImportProgress('');
    }
  };

  return (
    <div className={styles.modalBackdrop} onClick={() => { if (!importing && !parsing) onClose?.(); }}>
      <div
        className={`${styles.modalBox} ${styles.sheetModalBox}`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className={styles.sheetModalHeader}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div className={styles.sheetIconBadge}>
              <FileSpreadsheet size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: 16 }}>Importa Piano Editoriale nel Feed</h3>
              <div style={{ fontSize: 12, color: 'var(--ig-mut)' }}>
                Estrae automaticamente immagini, date, formato (Post/Reel), stati e contenuti da Google Sheet o Excel
              </div>
            </div>
          </div>
          <button
            type="button"
            className={styles.btn}
            onClick={onClose}
            disabled={importing || parsing}
            style={{ padding: '4px 8px' }}
          >
            <X size={16} />
          </button>
        </div>

        {/* STEP 1: Source Picker */}
        {!parsedData ? (
          <div style={{ padding: '16px 20px 20px' }}>
            <div className={styles.sheetSourceTabs}>
              <button
                type="button"
                className={`${styles.sheetSourceTab} ${sourceTab === 'url' ? styles.sheetSourceTabActive : ''}`}
                onClick={() => { setSourceTab('url'); setParseError(''); }}
              >
                <Link2 size={14} />
                <span>Link Google Sheet</span>
              </button>
              <button
                type="button"
                className={`${styles.sheetSourceTab} ${sourceTab === 'file' ? styles.sheetSourceTabActive : ''}`}
                onClick={() => { setSourceTab('file'); setParseError(''); }}
              >
                <Upload size={14} />
                <span>Carica file Excel (.xlsx)</span>
              </button>
            </div>

            {sourceTab === 'url' ? (
              <div style={{ marginTop: 14 }}>
                <div className={styles.field}>
                  <label>URL Google Sheet del piano editoriale</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input
                      className={styles.input}
                      value={sheetUrl}
                      onChange={(e) => setSheetUrl(e.target.value)}
                      placeholder="https://docs.google.com/spreadsheets/d/.../edit?usp=sharing"
                      onKeyDown={(e) => { if (e.key === 'Enter' && !parsing) handleParseGoogleSheet(); }}
                      disabled={parsing}
                    />
                    <button
                      type="button"
                      className={`${styles.btn} ${styles.btnPri}`}
                      onClick={() => handleParseGoogleSheet()}
                      disabled={parsing || !sheetUrl.trim()}
                      style={{ whiteSpace: 'nowrap' }}
                    >
                      {parsing ? <RefreshCw size={14} className={styles.spin} /> : <FileSpreadsheet size={14} />}
                      <span>{parsing ? (parseStatusText || 'Analisi in corso…') : 'Analizza Sheet'}</span>
                    </button>
                  </div>
                </div>

                {feed?.sourceSheetUrl && (
                  <div className={styles.sheetSavedNotice}>
                    <Check size={14} style={{ color: '#10b981', flex: 'none' }} />
                    <span>
                      Link salvato per <strong>{feed.displayName || feed.clientName}</strong>. Clicca &ldquo;Analizza Sheet&rdquo; per aggiornare il feed con 1 click.
                    </span>
                  </div>
                )}

                <div className={styles.sheetTipBox}>
                  <strong>Come funziona:</strong> sul Google Sheet clicca <em>Condividi → Chiunque abbia il link (Visualizzatore)</em> e incolla l&apos;URL qui sopra.
                  Se il foglio è privato e non vuoi cambiare i permessi, scaricalo da Google Sheets (<em>File → Scarica → Microsoft Excel .xlsx</em>) e usa la scheda <strong>Carica file Excel (.xlsx)</strong>.
                </div>
              </div>
            ) : (
              <div style={{ marginTop: 14 }}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".xlsx"
                  style={{ display: 'none' }}
                  onChange={(e) => handleLocalFile(e.target.files?.[0])}
                />
                <div
                  className={`${styles.sheetDropzone} ${isDraggingFile ? styles.sheetDropzoneOver : ''}`}
                  onClick={() => { if (!parsing) fileInputRef.current?.click(); }}
                  onDragOver={(e) => { e.preventDefault(); setIsDraggingFile(true); }}
                  onDragLeave={() => setIsDraggingFile(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDraggingFile(false);
                    const f = e.dataTransfer?.files?.[0];
                    if (f) handleLocalFile(f);
                  }}
                >
                  <Upload size={28} style={{ color: '#0095f6', marginBottom: 8 }} />
                  <div style={{ fontWeight: 600, fontSize: 14 }}>
                    {parsing ? 'Estrazione post e immagini in corso…' : 'Trascina qui il file .xlsx o clicca per selezionarlo'}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--ig-mut)', marginTop: 4 }}>
                    Elaborazione diretta nel browser — nessun limite di dimensione anche con decine di immagini ad alta risoluzione
                  </div>
                </div>
              </div>
            )}

            {parseError && (
              <div className={styles.sheetErrorBox}>
                <AlertCircle size={16} style={{ flex: 'none', marginTop: 1 }} />
                <span>{parseError}</span>
              </div>
            )}
          </div>
        ) : (
          /* STEP 2: Preview & Import Options */
          <>
            <div className={styles.sheetModalBody}>
              {/* Workbook & Sheet bar */}
              <div className={styles.sheetMetaBar}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <span style={{ fontWeight: 700, fontSize: 13 }}>📄 {parsedData.fileName}</span>
                  {parsedData.sheets.length > 1 ? (
                    <select
                      className={styles.input}
                      style={{ width: 'auto', padding: '4px 8px', fontSize: 12 }}
                      value={activeSheetIdx}
                      onChange={(e) => setActiveSheetIdx(Number(e.target.value))}
                    >
                      {parsedData.sheets.map((s, idx) => (
                        <option key={s.name} value={idx}>
                          Foglio: {s.name} ({s.postsCount} post)
                        </option>
                      ))}
                    </select>
                  ) : activeSheet && (
                    <span className={styles.sheetPill}>Foglio: {activeSheet.name}</span>
                  )}
                  {activeSheet && (
                    <span className={styles.sheetPill}>
                      {activeSheet.igPostsCount} post IG · {activeSheet.imagesCount} immagini estratte
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => { cleanupObjectUrls(); setParsedData(null); setParseError(''); }}
                  disabled={importing}
                  style={{ fontSize: 12 }}
                >
                  Cambia foglio
                </button>
              </div>

              {/* Optional Logo as Avatar */}
              {parsedData.logo && (
                <label className={styles.sheetLogoBanner}>
                  <input
                    type="checkbox"
                    checked={useLogoAsAvatar}
                    onChange={(e) => setUseLogoAsAvatar(e.target.checked)}
                    disabled={importing}
                  />
                  <img src={parsedData.logo.previewUrl} alt="Logo" className={styles.sheetLogoThumb} />
                  <div style={{ fontSize: 12 }}>
                    <div style={{ fontWeight: 600 }}>Logo rilevato nell&apos;intestazione del foglio</div>
                    <div style={{ color: 'var(--ig-mut)' }}>
                      {feed?.avatarSrc
                        ? 'Spunta per sostituire l’attuale foto profilo del feed con questo logo'
                        : 'Verrà impostato automaticamente come foto profilo del feed'}
                    </div>
                  </div>
                </label>
              )}

              {/* 3 Config Boxes */}
              <div className={styles.sheetConfigGrid}>
                <div className={styles.sheetConfigCard}>
                  <label className={styles.sheetConfigLabel}>Copy (Caption) dei post</label>
                  <select
                    className={styles.input}
                    value={captionMode}
                    onChange={(e) => {
                      const val = e.target.value;
                      setCaptionMode(val);
                      if (val !== 'ai') setCaptionOverrides({});
                    }}
                    disabled={importing || generatingAi}
                  >
                    <option value="sheet">Testo del foglio (Contenuto)</option>
                    <option value="sheet_meta">Testo + Topic, Formato e Drive</option>
                    <option value="empty">Lascia copy vuoto</option>
                    <option value="ai">✨ Genera bozza copy AI dal brief</option>
                  </select>
                  {captionMode === 'ai' && (
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ marginTop: 6, width: '100%', fontSize: 12 }}
                      onClick={() => handleGenerateAiCaptions()}
                      disabled={generatingAi || importing || selectedPosts.length === 0}
                    >
                      <Sparkles size={13} />
                      <span>{generatingAi ? 'Generazione AI in corso…' : `Genera anteprima AI (${selectedPosts.length} post)`}</span>
                    </button>
                  )}
                </div>

                <div className={styles.sheetConfigCard}>
                  <label className={styles.sheetConfigLabel}>
                    Feed attuale ({feed?.posts?.length || 0} post)
                  </label>
                  <select
                    className={styles.input}
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value)}
                    disabled={importing}
                  >
                    <option value="prepend">Aggiungi in cima al feed</option>
                    <option value="upsert_by_date">Aggiorna per data (evita duplicati)</option>
                    <option value="replace">Sostituisci tutti i post esistenti</option>
                  </select>
                  {importMode === 'replace' && (feed?.posts?.length || 0) > 0 && (
                    <div style={{ fontSize: 11, color: '#f59e0b', marginTop: 4 }}>
                      ⚠ Eliminerà i {feed.posts.length} post attuali prima di importare.
                    </div>
                  )}
                </div>

                <div className={styles.sheetConfigCard}>
                  <label className={styles.sheetConfigLabel}>Ordine nella griglia</label>
                  <select
                    className={styles.input}
                    value={sortOrder}
                    onChange={(e) => setSortOrder(e.target.value)}
                    disabled={importing}
                  >
                    <option value="newest_first">Più recenti in alto (stile Instagram)</option>
                    <option value="chronological">Cronologico (dal 1° giorno in poi)</option>
                  </select>
                  {parsedData.sourceType === 'url' && (
                    <label style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11, color: 'var(--ig-mut)', marginTop: 6, cursor: 'pointer' }}>
                      <input
                        type="checkbox"
                        checked={saveSheetUrl}
                        onChange={(e) => setSaveSheetUrl(e.target.checked)}
                        disabled={importing}
                      />
                      <span>Salva link Sheet sul feed per re-import 1-click</span>
                    </label>
                  )}
                </div>
              </div>

              {(parseError || aiError) && (
                <div className={styles.sheetErrorBox}>
                  <AlertCircle size={15} style={{ flex: 'none', marginTop: 1 }} />
                  <span>{parseError || aiError}</span>
                </div>
              )}

              {/* Filter & bulk selection bar */}
              <div className={styles.sheetFilterBar}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={onlyInstagram}
                      onChange={(e) => setOnlyInstagram(e.target.checked)}
                    />
                    <span>Solo canali IG</span>
                  </label>
                  <button
                    type="button"
                    className={styles.btn}
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    onClick={() => toggleAllVisible(true)}
                  >
                    Seleziona tutti
                  </button>
                  <button
                    type="button"
                    className={styles.btn}
                    style={{ padding: '4px 8px', fontSize: 11 }}
                    onClick={() => toggleAllVisible(false)}
                  >
                    Deseleziona tutti
                  </button>
                </div>
                <span style={{ fontSize: 12, color: 'var(--ig-mut)', fontWeight: 600 }}>
                  <ArrowDownUp size={12} style={{ verticalAlign: '-1px', marginRight: 4 }} />
                  {selectedPosts.length} di {visiblePosts.length} post pronti per il feed
                </span>
              </div>

              {/* Preview Post Cards */}
              <div className={styles.sheetPostsGrid}>
                {visiblePosts.map((p) => {
                  const isSelected = Boolean(selectedMap[p.tempId] && p.image);
                  const effType = getEffectiveType(p);
                  const effCaption = getEffectiveCaption(p);
                  const badge = APPROVAL_BADGE[p.approvalStatus] || APPROVAL_BADGE.DRAFT;

                  return (
                    <div
                      key={p.tempId}
                      className={`${styles.sheetPostCard} ${!isSelected ? styles.sheetPostCardDim : ''}`}
                    >
                      {/* Thumbnail */}
                      <div className={styles.sheetPostThumbWrap}>
                        {p.image ? (
                          <img src={p.image.previewUrl} alt="" className={styles.sheetPostThumb} />
                        ) : (
                          <div className={styles.sheetPostNoImg}>
                            <ImageIcon size={20} />
                            <span>Senza foto</span>
                          </div>
                        )}
                        <label className={styles.sheetPostCheck} title={p.image ? 'Includi nel feed' : 'Nessuna immagine nel foglio'}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            disabled={!p.image || importing}
                            onChange={(e) => setSelectedMap((prev) => ({ ...prev, [p.tempId]: e.target.checked }))}
                          />
                        </label>
                        {p.formatRaw && (
                          <span className={styles.sheetPostFmtBadge}>{p.formatRaw}</span>
                        )}
                      </div>

                      {/* Details */}
                      <div className={styles.sheetPostInfo}>
                        <div className={styles.sheetPostMetaRow}>
                          <span className={styles.sheetPostDate}>{formatShortDate(p.scheduledDate)}</span>
                          <button
                            type="button"
                            className={`${styles.sheetTypePill} ${effType === 'reel' ? styles.sheetTypePillReel : ''}`}
                            onClick={() =>
                              setTypeOverrides((prev) => ({
                                ...prev,
                                [p.tempId]: effType === 'reel' ? 'post' : 'reel'
                              }))
                            }
                            title="Clicca per cambiare tra Post e Reel"
                            disabled={importing}
                          >
                            {effType === 'reel' ? <Film size={11} /> : <ImageIcon size={11} />}
                            <span>{effType === 'reel' ? 'Reel' : 'Post'}</span>
                          </button>
                          <span
                            className={styles.sheetStatusPill}
                            style={{ background: badge.bg, color: badge.color }}
                          >
                            {badge.label}
                          </span>
                          {p.driveLink && (
                            <a
                              href={p.driveLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className={styles.sheetDriveLink}
                              title={`Apri materiali: ${p.driveLabel || p.driveLink}`}
                            >
                              <ExternalLink size={11} />
                            </a>
                          )}
                        </div>

                        {p.socialRaw && (
                          <div style={{ fontSize: 10, color: 'var(--ig-mut)', marginBottom: 4 }}>
                            Canali: {p.socialRaw}{p.topic ? ` · ${p.topic.replace(/\s+/g, ' ')}` : ''}
                          </div>
                        )}

                        <textarea
                          className={styles.sheetCaptionInput}
                          value={effCaption}
                          onChange={(e) =>
                            setCaptionOverrides((prev) => ({
                              ...prev,
                              [p.tempId]: e.target.value
                            }))
                          }
                          placeholder={captionMode === 'empty' ? 'Copy vuoto (opzionale)' : 'Testo copy…'}
                          disabled={importing}
                          rows={3}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Footer */}
            <div className={styles.sheetModalFooter}>
              <div style={{ fontSize: 12, color: 'var(--ig-mut)', flex: 1 }}>
                {importing ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, color: '#0095f6', fontWeight: 600 }}>
                    <RefreshCw size={13} className={styles.spin} />
                    {importProgress || 'Importazione in corso…'}
                  </span>
                ) : (
                  <span>
                    Le immagini verranno compresse automaticamente in JPEG HD per una griglia leggera e veloce.
                  </span>
                )}
              </div>
              <button
                type="button"
                className={styles.btn}
                onClick={onClose}
                disabled={importing}
              >
                Annulla
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPri}`}
                onClick={handleCommitImport}
                disabled={importing || generatingAi || selectedPosts.length === 0}
              >
                <Check size={14} />
                <span>
                  {importing
                    ? 'Importazione…'
                    : `Importa ${selectedPosts.length} post nel Feed`}
                </span>
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
