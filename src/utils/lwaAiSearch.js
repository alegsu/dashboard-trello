import OpenAI from 'openai';
import { prisma } from './prisma';
import { isPecEmail, sanitizeEmailCandidate, normalizeUrl } from './lwaAnalyzer';

const DIRECTORY_DOMAINS = [
  'facebook.com',
  'fb.com',
  'instagram.com',
  'linkedin.com',
  'tiktok.com',
  'youtube.com',
  'twitter.com',
  'x.com',
  'tripadvisor.it',
  'tripadvisor.com',
  'paginegialle.it',
  'paginebianche.it',
  'tuttocitta.it',
  'virgilio.it',
  'yelp.it',
  'yelp.com',
  'booking.com',
  'airbnb.it',
  'airbnb.com',
  'expedia.it',
  'thefork.it',
  'thefork.com',
  'sluurpy.it',
  'restaurantguru.com',
  'restaurantguru.it',
  'nicelocal.it',
  'cybo.com',
  'cylex-italia.it',
  'kompass.com',
  'ufficiocamerale.it',
  'reportaziende.it',
  'fatturatoitalia.it',
  'registroimprese.it',
  'prontoimprese.it',
  'misterimprese.it',
  'informazione-aziende.it',
  'azienda-online.it',
  'google.com',
  'google.it',
  'maps.google.com',
  'campagnamica.it',
  'agriturismo.it',
  'agriturismo.net',
  'bed-and-breakfast.it',
  'turismo.it',
  'veneto.eu',
  'wikipedia.org'
];

const DIRECTORY_EMAIL_DOMAINS = [
  'paginegialle.it',
  'paginebianche.it',
  'italiaonline.it',
  'tripadvisor.com',
  'tripadvisor.it',
  'booking.com',
  'thefork.it',
  'thefork.com',
  'sluurpy.it',
  'restaurantguru.com',
  'cylex.it',
  'misterimprese.it',
  'ufficiocamerale.it',
  'campagnamica.it',
  'coldiretti.it',
  'agriturismo.it',
  'agriturismo.net',
  'bed-and-breakfast.it',
  'trustpilot.com',
  'google.com',
  'facebook.com',
  'meta.com'
];

function isDirectoryHost(urlStr = '') {
  try {
    const host = new URL(normalizeUrl(urlStr)).hostname.toLowerCase().replace(/^www\./, '');
    return DIRECTORY_DOMAINS.some(d => host === d || host.endsWith(`.${d}`));
  } catch {
    return true;
  }
}

function isDirectoryEmail(email = '') {
  const parts = String(email || '').toLowerCase().split('@');
  if (parts.length !== 2) return true;
  const domain = parts[1];
  return DIRECTORY_EMAIL_DOMAINS.some(d => domain === d || domain.endsWith(`.${d}`));
}

function extractJsonObject(rawText = '') {
  const txt = String(rawText || '').trim();
  if (!txt) return null;
  // Strip ```json ... ``` fences if present
  const cleaned = txt.replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/i, '').trim();
  try {
    return JSON.parse(cleaned);
  } catch {}
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {}
  }
  return null;
}

function extractFallbackEmailsFromText(rawText = '') {
  const re = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
  const matches = String(rawText || '').match(re) || [];
  return Array.from(new Set(matches));
}

function buildSearchPrompt({ name, city, province, cap, address, category, website }) {
  const locationParts = [address, cap, city, province].filter(Boolean).join(', ');
  return [
    `Trova i contatti pubblici ufficiali (soprattutto indirizzo EMAIL) di questa attività italiana cercando su Google / web (sito ufficiale, elenchi locali, portali turistici/Camere di Commercio, Campagna Amica, Pagine Gialle, Facebook, TripAdvisor):`,
    `- Nome attività: "${name || ''}"`,
    locationParts ? `- Località / Indirizzo: "${locationParts}"` : '',
    category ? `- Categoria: "${category}"` : '',
    website ? `- Sito web noto: "${website}"` : '- Sito web noto: nessuno (o solo social)',
    ``,
    `Rispondi ESCLUSIVAMENTE con un oggetto JSON valido (senza markdown né testo extra) con questi campi:`,
    `{`,
    `  "emails": ["email1@esempio.it"],`,
    `  "pecEmails": ["pec@pec.it"],`,
    `  "website": "https://... oppure stringa vuota",`,
    `  "phone": "numero telefono oppure stringa vuota",`,
    `  "sourceNote": "breve fonte es. Campagna Amica / PagineGialle / sito"`,
    `}`,
    ``,
    `REGOLE FERREE:`,
    `1. Inserisci SOLO email REALMENTE trovate nei risultati di ricerca per QUESTA specifica attività (nella stessa città/zona). NON inventare o ipotizzare mai email generiche come info@nomeazienda.it se non compaiono letteralmente in una fonte trovata.`,
    `2. Escludi email di portali/directory (es. info@paginegialle.it, info@agriturismo.it, info@campagnamica.it).`,
    `3. Metti le PEC in "pecEmails" e le email normali (anche gmail/libero/virgilio/dominio proprio) in "emails".`,
    `4. In "website" inserisci un sito ufficiale SOLO se è il sito proprietario dell'attività (NON Facebook, Instagram, TripAdvisor, PagineGialle, Booking, Agriturismo.it).`,
    `5. Se non trovi email verificate, restituisci "emails": [].`
  ]
    .filter(Boolean)
    .join('\n');
}

function normalizeAiSearchResult(rawText, providerLabel) {
  const parsed = extractJsonObject(rawText);
  const rawEmails = [];
  const rawPec = [];

  if (parsed && typeof parsed === 'object') {
    if (Array.isArray(parsed.emails)) rawEmails.push(...parsed.emails);
    if (typeof parsed.email === 'string') rawEmails.push(parsed.email);
    if (Array.isArray(parsed.pecEmails)) rawPec.push(...parsed.pecEmails);
    if (typeof parsed.pec === 'string') rawPec.push(parsed.pec);
  } else {
    // Fallback regex extraction if model returned plain text
    rawEmails.push(...extractFallbackEmailsFromText(rawText));
  }

  const emails = [];
  const pecEmails = [];
  const seen = new Set();

  for (const candidate of [...rawEmails, ...rawPec]) {
    const clean = sanitizeEmailCandidate(candidate);
    if (!clean || seen.has(clean) || isDirectoryEmail(clean)) continue;
    seen.add(clean);
    if (isPecEmail(clean)) {
      pecEmails.push(clean);
    } else {
      emails.push(clean);
    }
  }

  let website = '';
  if (parsed?.website && typeof parsed.website === 'string') {
    const trimmed = parsed.website.trim();
    if (trimmed && !isDirectoryHost(trimmed)) {
      website = normalizeUrl(trimmed);
    }
  }

  const phone = typeof parsed?.phone === 'string' ? parsed.phone.trim().slice(0, 40) : '';
  const sourceNote = typeof parsed?.sourceNote === 'string' ? parsed.sourceNote.trim().slice(0, 60) : '';

  const emailSources = {};
  const tag = sourceNote ? `${providerLabel} (${sourceNote})` : providerLabel;
  for (const em of emails) {
    emailSources[em] = tag.length <= 36 ? tag : providerLabel;
  }

  return {
    emails: emails.slice(0, 5),
    pecEmails: pecEmails.slice(0, 3),
    emailSources,
    website,
    phone,
    provider: providerLabel,
    sourceNote
  };
}

export async function getAiSearchConfig() {
  let geminiDbKey = '';
  try {
    const setting = await prisma.systemSetting.findUnique({ where: { key: 'GEMINI_API_KEY' } });
    geminiDbKey = String(setting?.value || '').trim();
  } catch {}
  const geminiKey = geminiDbKey || String(process.env.GEMINI_API_KEY || '').trim();
  const openaiKey = String(process.env.OPENAI_API_KEY || '').trim();
  return {
    geminiKey,
    openaiKey,
    hasGemini: Boolean(geminiKey),
    hasOpenAI: Boolean(openaiKey),
    enabled: Boolean(geminiKey || openaiKey)
  };
}

async function searchWithGeminiGoogleGrounding(prompt, apiKey) {
  const models = ['gemini-2.5-flash', 'gemini-2.0-flash'];
  let lastErr = null;
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 18000);
    try {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            tools: [{ google_search: {} }],
            generationConfig: {
              temperature: 0.1
            }
          })
        }
      );
      if (!resp.ok) {
        const errTxt = await resp.text().catch(() => '');
        lastErr = new Error(`Gemini ${model} HTTP ${resp.status}: ${errTxt.slice(0, 140)}`);
        continue;
      }
      const data = await resp.json();
      const parts = data?.candidates?.[0]?.content?.parts || [];
      const text = parts.map(p => p?.text || '').join('\n').trim();
      if (text) {
        return normalizeAiSearchResult(text, 'Google AI');
      }
    } catch (err) {
      lastErr = err;
    } finally {
      clearTimeout(timer);
    }
  }
  if (lastErr) console.warn('[LWA AI Search][Gemini]', lastErr.message);
  return null;
}

async function searchWithOpenAiWebSearch(prompt, apiKey, { city = '' } = {}) {
  const openai = new OpenAI({ apiKey, timeout: 22000 });
  const userLocation = {
    type: 'approximate',
    country: 'IT',
    ...(city ? { city: String(city).slice(0, 60) } : {})
  };

  // 1. Primary: OpenAI Responses API with live web_search tool (gpt-4o-mini)
  try {
    const response = await openai.responses.create({
      model: 'gpt-4o-mini',
      tools: [
        {
          type: 'web_search',
          search_context_size: 'medium',
          user_location: userLocation
        }
      ],
      input: prompt
    });
    const text =
      response?.output_text ||
      (Array.isArray(response?.output)
        ? response.output
            .flatMap(o => (Array.isArray(o.content) ? o.content : []))
            .map(c => c?.text || '')
            .join('\n')
        : '');
    if (text && text.trim()) {
      return normalizeAiSearchResult(text, 'AI Web');
    }
  } catch (err) {
    console.warn('[LWA AI Search][OpenAI responses web_search]', err?.message || err);
  }

  // 2. Fallback: web_search_preview tool if account uses preview tool name
  try {
    const response = await openai.responses.create({
      model: 'gpt-4o-mini',
      tools: [{ type: 'web_search_preview', user_location: userLocation }],
      input: prompt
    });
    const text = response?.output_text || '';
    if (text && text.trim()) {
      return normalizeAiSearchResult(text, 'AI Web');
    }
  } catch (err) {
    console.warn('[LWA AI Search][OpenAI responses web_search_preview]', err?.message || err);
  }

  // 3. Fallback: Chat Completions search-preview model
  try {
    const completion = await openai.chat.completions.create({
      model: 'gpt-4o-mini-search-preview',
      web_search_options: {
        search_context_size: 'medium',
        user_location: {
          type: 'approximate',
          approximate: {
            country: 'IT',
            ...(city ? { city: String(city).slice(0, 60) } : {})
          }
        }
      },
      messages: [{ role: 'user', content: prompt }]
    });
    const text = completion?.choices?.[0]?.message?.content || '';
    if (text && text.trim()) {
      return normalizeAiSearchResult(text, 'AI Web');
    }
  } catch (err) {
    console.warn('[LWA AI Search][OpenAI chat search-preview]', err?.message || err);
  }

  return null;
}

/**
 * Cerca email, eventuale sito ufficiale e telefono di un'attività italiana
 * usando ricerca web AI in tempo reale (Gemini Google Search Grounding o OpenAI Web Search).
 */
export async function findBusinessContactsViaAiSearch({
  name,
  city = '',
  province = '',
  cap = '',
  address = '',
  category = '',
  website = '',
  config = null
}) {
  if (!name || String(name).trim().length < 2) {
    return { emails: [], pecEmails: [], emailSources: {}, website: '', phone: '', provider: '', attempted: false };
  }

  const cfg = config || (await getAiSearchConfig());
  if (!cfg.enabled) {
    return { emails: [], pecEmails: [], emailSources: {}, website: '', phone: '', provider: '', attempted: false };
  }

  const prompt = buildSearchPrompt({ name, city, province, cap, address, category, website });

  // Prefer Gemini Google Search Grounding (stesso motore di Google AI Overview!) se configurato
  if (cfg.hasGemini) {
    const gemRes = await searchWithGeminiGoogleGrounding(prompt, cfg.geminiKey);
    if (gemRes && (gemRes.emails.length > 0 || gemRes.pecEmails.length > 0 || gemRes.website)) {
      return { ...gemRes, attempted: true };
    }
  }

  // OpenAI Web Search (già attivo su Vercel tramite OPENAI_API_KEY!)
  if (cfg.hasOpenAI) {
    const oaiRes = await searchWithOpenAiWebSearch(prompt, cfg.openaiKey, { city });
    if (oaiRes) {
      return { ...oaiRes, attempted: true };
    }
  }

  return { emails: [], pecEmails: [], emailSources: {}, website: '', phone: '', provider: '', attempted: true };
}
