import { NextResponse } from 'next/server';
import OpenAI from 'openai';
import { prisma } from '@/utils/prisma';
import { computePostContentHash, downloadImageAsDataUrl } from '@/utils/metaGraph';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

function formatItalianDateTime(isoString) {
  if (!isoString) return 'Non specificata';
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return 'Non specificata';
  try {
    return new Intl.DateTimeFormat('it-IT', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Rome'
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

export async function POST(request) {
  try {
    const apiKey = process.env.OPENAI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: 'OPENAI_API_KEY non configurata sul server.' },
        { status: 500 }
      );
    }

    const body = await request.json();
    const {
      metaPostId,
      pageId,
      pageName,
      clientId,
      message = '',
      imageUrls = [],
      scheduledTime = null,
      permalinkUrl = null,
      mediaType = 'photo',
      force = false
    } = body || {};

    if (!metaPostId || !pageId) {
      return NextResponse.json(
        { error: 'metaPostId e pageId sono obbligatori.' },
        { status: 400 }
      );
    }

    const cleanImageUrls = Array.isArray(imageUrls)
      ? imageUrls.filter((u) => typeof u === 'string' && u.trim().length > 0).slice(0, 8)
      : [];

    const contentHash = computePostContentHash({
      message,
      imageUrls: cleanImageUrls,
      scheduledTime
    });

    if (!force) {
      const existing = await prisma.metaPostAudit.findUnique({
        where: { metaPostId: String(metaPostId) }
      });
      if (existing && existing.contentHash === contentHash) {
        return NextResponse.json({
          cached: true,
          audit: {
            id: existing.id,
            status: existing.status,
            score: existing.score,
            summary: existing.summary,
            issues: JSON.parse(existing.issuesJson || '[]'),
            correctedCopy: existing.correctedCopy,
            ocrTexts: JSON.parse(existing.ocrTextsJson || '[]'),
            resolved: existing.resolved,
            analyzedAt: existing.analyzedAt,
            stale: false
          }
        });
      }
    }

    // Optional client context from GestionAle DB
    let clientContext = '';
    if (clientId) {
      const client = await prisma.client.findUnique({
        where: { id: String(clientId) },
        select: {
          name: true,
          notes: true,
          instagramFeed: {
            select: {
              handle: true,
              displayName: true,
              aiTonePrompt: true
            }
          }
        }
      });
      if (client) {
        const parts = [`Cliente associato: ${client.name}`];
        if (client.instagramFeed?.handle) parts.push(`Handle IG: @${client.instagramFeed.handle}`);
        if (client.instagramFeed?.aiTonePrompt) {
          parts.push(`Tono di voce / linee guida: ${client.instagramFeed.aiTonePrompt.slice(0, 500)}`);
        }
        if (client.notes) parts.push(`Note cliente: ${client.notes.slice(0, 400)}`);
        clientContext = parts.join('\n');
      }
    }

    // Download Meta CDN images server-side as base64 data URLs so OpenAI Vision can always read them reliably
    const downloadedImages = [];
    const failedImages = [];
    for (let i = 0; i < cleanImageUrls.length; i++) {
      try {
        const dataUrl = await downloadImageAsDataUrl(cleanImageUrls[i]);
        downloadedImages.push({ index: i + 1, dataUrl });
      } catch (err) {
        failedImages.push({ index: i + 1, reason: err?.message || 'Download fallito' });
      }
    }

    const scheduledFormatted = formatItalianDateTime(scheduledTime);
    const todayFormatted = formatItalianDateTime(new Date().toISOString());

    const systemPrompt = `Sei un Senior Social Media Quality Assurance Editor & Correttore di Bozze multilingua (Italiano e Inglese) di un'agenzia di comunicazione.
Il tuo compito è analizzare un post schedulato su Meta Business Manager (sia il TESTO/CAPTION sia TUTTE LE IMMAGINI/GRAFICHE/FRAME allegati) per individuare OGNI errore prima che vada online.
Rileva automaticamente la lingua del testo (italiano, inglese o bilingue) e verifica ortografia, grammatica e contenuto nella lingua corretta!

ESEGUI QUESTI CONTROLLI RIGOROSI:
1. ORTOGRAFIA E GRAMMATICA (Testo Caption, se presente):
   - Errori di battitura, refusi, doppie sbagliate, parole mancanti, troncate o ripetute (sia in italiano che in inglese).
   - In italiano: accenti e apostrofi errati (es. "qual'è" -> "qual è", "un pò"/"pò" -> "un po'", "fà" -> "fa", "stà" -> "sta", "perchè" -> "perché", "è/e", "a/ha", "o/ho").
   - Concordanze grammaticali, punteggiatura errata, spazi mancanti o doppi, hashtag scritti male o troncati (es. "#YachtCharte" invece di "#YachtCharter").
   - Link incompleti, numeri di telefono o email con formato sospetto, placeholder dimenticati (es. "[INSERIRE LINK]", "TBD", "XXX").

2. CONTROLLO VISIVO E OCR DELLE IMMAGINI/GRAFICHE (SEMPRE OBBLIGATORIO ANCHE SE LA CAPTION È VUOTA!):
   - Leggi con estrema attenzione OGNI parola presente in ogni immagine/slide/frame (titoli, sottotitoli, badge, date, prezzi, indirizzi, siti web, numeri di telefono, call-to-action, testi in piccolo o in sovrimpressione).
   - Anche se la caption è vuota, esegui un controllo ortografico, grammaticale e di contenuto approfondito su TUTTO il testo presente nelle immagini (nella lingua in cui è scritto: italiano, inglese, ecc.).
   - Segnala OGNI errore ortografico, refuso, accento sbagliato, parola tagliata ai bordi, testo sovrapposto/illeggibile o errore fattuale/geografico presente nella grafica.
   - Specifica sempre il numero esatto dell'immagine (imageIndex: 1, 2, ...).

3. COERENZA DI CONTENUTO E CALENDARIO:
   - Confronta le date e i giorni della settimana citati nella caption o nelle immagini con il calendario reale E con la DATA DI PUBBLICAZIONE SCHEDULATA del post (se disponibile).
     Esempio: se il post è schedulato per Giovedì 24 Dicembre 2026 e dice "Domani venerdì 25", è corretto; se dice "Oggi mercoledì" o "Sabato 25" quando il 25 è venerdì, è un ERRORE CRITICO.
   - Confronta ciò che dice l'immagine con ciò che dice la caption: luoghi/destinazioni, prezzi, percentuali di sconto, date, orari, indirizzi, nomi di prodotti/brand devono coincidere! Se divergono (es. caption sulla Croazia ma grafica sulle Baleari, oppure sconto 20% in grafica vs 30% in caption), è un ERRORE CRITICO di coerenza.
   - NON segnalare la caption vuota come WARNING o CRITICAL (su Storie/Reel con testo nella grafica è spesso intenzionale): se proprio vuoi notarlo, usa solo severity "INFO", mai "WARNING".

REGOLE DI VALUTAZIONE:
- Non inventare errori inesistenti! Se un post (testo e/o immagini) è scritto bene e coerente, restituisci status "OK", score 95-100 e issues [].
- Rispetta lo stile social (emoji, termini marketing, nomi brand/locali, toponimi nella lingua locale): non segnalarli come errori critici.
- Severity:
  - "CRITICAL": refuso/errore ortografico evidente (in testo o immagine), hashtag troncato, data/giorno sbagliato, incoerenza grave (luogo/prezzo/data/orario) tra testo e grafica, placeholder dimenticato, link rotto/incompleto.
  - "WARNING": errore di punteggiatura/stile evidente, frase ambigua o poco chiara, testo piccolo tagliato o difficile da leggere nella grafica, piccola imperfezione grammaticale.
  - "INFO": suggerimento opzionale di miglioramento copy/CTA.
- status globale:
  - "CRITICAL" se c'è almeno 1 issue CRITICAL
  - "WARNING" se non ci sono CRITICAL ma almeno 1 WARNING
  - "OK" se ci sono solo 0 issue o solo INFO

RISPONDI ESCLUSIVAMENTE CON UN OGGETTO JSON VALIDO CON QUESTA STRUTTURA ESATTA:
{
  "status": "CRITICAL" | "WARNING" | "OK",
  "score": 0-100,
  "summary": "Breve sintesi chiara in italiano (1-2 frasi)",
  "ocrTexts": [
    { "imageIndex": 1, "text": "Testo trascritto dall'immagine 1 (stringa vuota se nessun testo)" }
  ],
  "issues": [
    {
      "severity": "CRITICAL" | "WARNING" | "INFO",
      "scope": "TEXT" | "IMAGE" | "COHERENCE",
      "imageIndex": null | 1,
      "category": "ORTOGRAFIA" | "GRAMMATICA" | "CONTENUTO" | "COERENZA" | "DATA_ORARIO" | "GRAFICA",
      "original": "Frammento esatto con l'errore",
      "suggestion": "Versione corretta consigliata",
      "explanation": "Spiegazione breve e chiara dell'errore"
    }
  ],
  "correctedCopy": "Intera caption corretta pronta da copiare (oppure null se la caption non ha bisogno di correzioni)"
}`;

    const userTextParts = [
      `Pagina Facebook: ${pageName || pageId}`,
      clientContext ? `\n${clientContext}` : '',
      `Tipo post: ${mediaType}`,
      `Data/ora odierna di riferimento: ${todayFormatted}`,
      `Data/ora pubblicazione SCHEDULATA: ${scheduledFormatted}`,
      `Numero immagini allegate: ${downloadedImages.length}${failedImages.length > 0 ? ` (${failedImages.length} non scaricabili)` : ''}`,
      `\n--- TESTO / CAPTION DEL POST ---\n${message?.trim() ? message : '(Nessun testo / caption vuota)'}`
    ]
      .filter(Boolean)
      .join('\n');

    const userContent = [{ type: 'text', text: userTextParts }];
    for (const img of downloadedImages) {
      userContent.push({
        type: 'text',
        text: `Immagine #${img.index}:`
      });
      userContent.push({
        type: 'image_url',
        image_url: {
          url: img.dataUrl,
          detail: 'high'
        }
      });
    }

    const openai = new OpenAI({ apiKey });
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o',
      temperature: 0.1,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userContent }
      ]
    });

    const rawJson = completion.choices?.[0]?.message?.content || '{}';
    let parsed;
    try {
      parsed = JSON.parse(rawJson);
    } catch {
      throw new Error('Risposta AI non valida (JSON malformato).');
    }

    const issues = Array.isArray(parsed.issues) ? parsed.issues : [];
    const ocrTexts = Array.isArray(parsed.ocrTexts) ? parsed.ocrTexts : [];

    // Enforce consistent status derived from issues
    const hasCritical = issues.some((i) => i?.severity === 'CRITICAL');
    const hasWarning = issues.some((i) => i?.severity === 'WARNING');
    const status = hasCritical ? 'CRITICAL' : hasWarning ? 'WARNING' : 'OK';

    const scoreNum = Number(parsed.score);
    const score = Number.isFinite(scoreNum)
      ? Math.max(0, Math.min(100, Math.round(scoreNum)))
      : status === 'CRITICAL'
        ? 45
        : status === 'WARNING'
          ? 78
          : 100;

    const summary =
      typeof parsed.summary === 'string' && parsed.summary.trim()
        ? parsed.summary.trim()
        : status === 'OK'
          ? 'Nessun errore rilevato nel testo e nelle immagini.'
          : `Rilevati ${issues.length} elementi da verificare.`;

    const correctedCopy =
      typeof parsed.correctedCopy === 'string' && parsed.correctedCopy.trim()
        ? parsed.correctedCopy.trim()
        : null;

    if (failedImages.length > 0) {
      issues.push({
        severity: 'WARNING',
        scope: 'IMAGE',
        imageIndex: failedImages[0].index,
        category: 'GRAFICA',
        original: `${failedImages.length} immagine/i non scaricata/e`,
        suggestion: 'Verifica manualmente le immagini direttamente in Business Suite',
        explanation: `Non è stato possibile scaricare ${failedImages.length} immagine/i dai server Meta per l'analisi visiva.`
      });
    }

    const saved = await prisma.metaPostAudit.upsert({
      where: { metaPostId: String(metaPostId) },
      update: {
        pageId: String(pageId),
        pageName: String(pageName || pageId),
        clientId: clientId ? String(clientId) : null,
        scheduledTime: scheduledTime ? new Date(scheduledTime) : null,
        message: String(message || ''),
        imageUrls: JSON.stringify(cleanImageUrls),
        permalinkUrl: permalinkUrl ? String(permalinkUrl) : null,
        contentHash,
        status,
        score,
        summary,
        issuesJson: JSON.stringify(issues),
        correctedCopy,
        ocrTextsJson: JSON.stringify(ocrTexts),
        resolved: false,
        analyzedAt: new Date()
      },
      create: {
        metaPostId: String(metaPostId),
        pageId: String(pageId),
        pageName: String(pageName || pageId),
        clientId: clientId ? String(clientId) : null,
        scheduledTime: scheduledTime ? new Date(scheduledTime) : null,
        message: String(message || ''),
        imageUrls: JSON.stringify(cleanImageUrls),
        permalinkUrl: permalinkUrl ? String(permalinkUrl) : null,
        contentHash,
        status,
        score,
        summary,
        issuesJson: JSON.stringify(issues),
        correctedCopy,
        ocrTextsJson: JSON.stringify(ocrTexts),
        resolved: false,
        analyzedAt: new Date()
      }
    });

    return NextResponse.json({
      cached: false,
      audit: {
        id: saved.id,
        status: saved.status,
        score: saved.score,
        summary: saved.summary,
        issues,
        correctedCopy: saved.correctedCopy,
        ocrTexts,
        resolved: saved.resolved,
        analyzedAt: saved.analyzedAt,
        stale: false
      }
    });
  } catch (error) {
    console.error('[meta-qa/analyze POST]', error);
    return NextResponse.json(
      { error: error?.message || "Errore durante l'analisi AI del post" },
      { status: 500 }
    );
  }
}
