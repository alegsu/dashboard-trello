import tls from 'tls';
import net from 'net';
import http from 'http';
import https from 'https';
import zlib from 'zlib';
import dns from 'dns/promises';

const CLEAN_HEADERS = {
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'it-IT,it;q=0.9,en;q=0.8'
};

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'Accept-Language': 'it-IT,it;q=0.9,en-US;q=0.8,en;q=0.7',
  'Upgrade-Insecure-Requests': '1'
};

const PRIVACY_RE = /(privacy[\s\-_]*policy|informativa[\s\-_]*privacy|tutela[\s\-_]*privacy|trattamento[\s\-_]*dati|gdpr|privacy)/i;
const COOKIE_POLICY_RE = /(cookie[\s\-_]*policy|informativa[\s\-_]*cookie|gestione[\s\-_]*cookie|cookies)/i;
const PIVA_RE = /(p\.?\s*iva|p\.?\s*i\.?\s*[:\-]?\s*(?:it)?\s*\d|partita\s+iva|c\.?\s*f\.?|cod\.?\s*fisc\.?|codice\s+fiscale|vat\s*(?:id|no|number|n\.?)?|rea\s+[a-z]{2}[\s\-]*\d+)/i;
const PIVA_NUMBER_RE = /\b(?:IT\s?)?\d{11}\b/i;
const PEC_RE = /[a-z0-9._%+\-]+@(?:pec|legalmail|postecert|arubapec|cert)[a-z0-9.\-]*\.[a-z]{2,}/i;
const EMAIL_RE = /[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}/g;
const COPYRIGHT_YEAR_RE = /(?:©|&copy;|copyright|\(c\))\s*(?:20\d{2}\s*[-–/]\s*)?(20\d{2})/gi;
const FOOTER_YEAR_RE = /\b(20[0-3]\d)\b/g;
const TIME_DATE_RE = /\b(20[1-3]\d)-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])\b/;
const SITEMAP_YEAR_RE = /<lastmod>\s*(20\d{2})-/gi;
const WP_VERSION_RE = /WordPress\s*([\d.]+)/i;
const JQUERY_VER_RE = /jquery[.\-/]v?(\d+)\.(\d+)/i;
const JQUERY_OLD_RE = /jquery[.\-/]v?(1|2)\.\d+/i;

const CMP_SIGNATURES = {
  Iubenda: ['iubenda.com', 'iubenda_cs', '_iub'],
  Cookiebot: ['cookiebot.com', 'cybotcookiebot'],
  Complianz: ['complianz', 'cmplz-'],
  CookieYes: ['cookieyes.com', 'cky-', 'cookie-law-info', 'wt-cli', 'cli-bar'],
  MyAgilePrivacy: ['my-agile-privacy', 'map_cookie', 'myagileprivacy'],
  'Moove GDPR': ['moove-gdpr', 'moove_gdpr'],
  'Real Cookie Banner': ['real-cookie-banner', 'rcb-'],
  CookieScript: ['cookie-script.com', 'cookiescript'],
  PrivacyLab: ['privacylab.it'],
  OneTrust: ['onetrust.com', 'optanon'],
  Usercentrics: ['usercentrics.eu', 'uc-cmp'],
  CookieNotice: ['cookie-notice', 'cn-accept-cookie', 'cookie_notice'],
  'Borlabs Cookie': ['borlabs-cookie'],
  Didomi: ['didomi.io'],
  Quantcast: ['quantcast.mgr.consensu.org'],
  'Generico / Custom Banner': [
    'cookie-banner',
    'cookiebanner',
    'cookie_consent',
    'cookieconsent',
    'gdpr-cookie',
    'eu-cookie-law',
    'cookie-alert',
    'ginger-cookie',
    'av-cookie',
    'avia-cookie',
    'tarteaucitron',
    'klaro',
    'axeptio',
    'termly.io',
    'osano.com',
    'cookiehub',
    'shopify-pc__banner',
    'wix-cookie',
    'accetta tutti i cookie',
    'accetta i cookie',
    'accetta cookie',
    'rifiuta tutti i cookie',
    'preferenze cookie',
    'impostazioni cookie'
  ]
};

const IGNORED_EMAIL_DOMAINS = [
  'example.com',
  'example.it',
  'domain.com',
  'dominio.it',
  'sentry.io',
  'wixpress.com',
  'wix.com',
  'w3.org',
  'schema.org',
  'googleapis.com',
  'googleusercontent.com',
  'iubenda.com',
  'cookiebot.com',
  'complianz.io',
  'cookieyes.com',
  'onetrust.com',
  'privacylab.it',
  'shinystat.com',
  'gravatar.com',
  'wordpress.org',
  'wordpress.com',
  'elementor.com',
  'cloudflare.com',
  'jquery.com',
  'fontawesome.com',
  'google.com',
  'facebook.com',
  'instagram.com',
  'twitter.com',
  'linkedin.com',
  'youtube.com',
  'whatsapp.com',
  'linktr.ee',
  'shopify.com',
  'squarespace.com',
  'webflow.com',
  'jimdo.com',
  'aruba.it',
  'register.it',
  'siteground.com'
];
const IGNORED_EMAIL_LOCAL_PREFIXES = [
  'noreply',
  'no-reply',
  'no_reply',
  'donotreply',
  'do-not-reply',
  'mailer-daemon',
  'postmaster',
  'hostmaster',
  'abuse',
  'webmaster@wix',
  'your@',
  'nome@',
  'name@',
  'email@'
];
const IGNORED_EMAIL_EXTS = ['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.ico', '.css', '.js', '.woff', '.woff2', '.ttf', '.eot', '.pdf', '.mp4'];
const FREE_EMAIL_PROVIDERS = [
  'gmail.com',
  'googlemail.com',
  'libero.it',
  'virgilio.it',
  'alice.it',
  'tiscali.it',
  'hotmail.it',
  'hotmail.com',
  'outlook.it',
  'outlook.com',
  'live.it',
  'live.com',
  'yahoo.it',
  'yahoo.com',
  'tin.it',
  'tim.it',
  'fastwebnet.it',
  'icloud.com',
  'me.com',
  'email.it',
  'inwind.it',
  'iol.it',
  'katamail.com',
  'proton.me',
  'protonmail.com'
];
const PEC_EMAIL_RE = /(?:^pec@|^postacert@|^postacertificata@|@(?:[a-z0-9.\-]*\.)?(?:pec|legalmail|postecert|postacertificata|arubapec|registerpec|twtcert|cert|sicurezzapostale|telecompost|namirialcert|actaliscertymail|gigapec|interfreepec|pecmail|mypec)\.[a-z]{2,}|@pec\.[a-z0-9.\-]+\.[a-z]{2,})/i;

const SOCIAL_DOMAINS = {
  facebook: ['facebook.com', 'fb.com'],
  instagram: ['instagram.com'],
  linkedin: ['linkedin.com'],
  youtube: ['youtube.com', 'youtu.be'],
  tiktok: ['tiktok.com'],
  x: ['twitter.com', 'x.com'],
  whatsapp: ['wa.me', 'api.whatsapp.com'],
  linktree: ['linktr.ee']
};

export function normalizeUrl(url) {
  const clean = String(url || '').trim();
  if (!clean) return '';
  if (!/^https?:\/\//i.test(clean)) return `https://${clean}`;
  return clean;
}

export function extractRegistrableDomain(urlOrDomain) {
  const raw = String(urlOrDomain || '').trim().toLowerCase();
  if (!raw) return '';
  let host = '';
  try {
    host = raw.includes('://') ? new URL(raw).hostname : raw.split('/')[0].split(':')[0];
  } catch {
    host = raw.split('/')[0].split(':')[0];
  }
  host = host.replace(/^\.+|\.+$/g, '');
  if (host.startsWith('www.')) host = host.slice(4);
  return host;
}

export function detectSocialPlatform(url) {
  if (!url) return null;
  try {
    const candidate = String(url).trim();
    const parsed = new URL(candidate.includes('://') ? candidate : `https://${candidate}`);
    const host = parsed.hostname.toLowerCase();
    for (const [platform, domains] of Object.entries(SOCIAL_DOMAINS)) {
      if (domains.some(d => host === d || host.endsWith(`.${d}`))) {
        return platform;
      }
    }
  } catch {
    return null;
  }
  return null;
}

function stripTags(html) {
  return String(html || '')
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&copy;/gi, '©')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractAnchorTags(html) {
  const results = [];
  const re = /<a\b([^>]*?)>([\s\S]*?)<\/a>/gi;
  let m;
  while ((m = re.exec(html)) !== null) {
    const attrs = m[1] || '';
    const hrefMatch = attrs.match(/href\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
    if (!hrefMatch) continue;
    const href = (hrefMatch[1] ?? hrefMatch[2] ?? hrefMatch[3] ?? '').trim();
    const text = stripTags(m[2] || '');
    results.push({ href, text });
  }
  return results;
}

function extractMetaContent(html, metaName) {
  const re = new RegExp(`<meta\\b[^>]*\\bname\\s*=\\s*["']?${metaName}["']?[^>]*>`, 'i');
  const m = html.match(re);
  if (!m) return null;
  const contentMatch = m[0].match(/content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return contentMatch ? (contentMatch[1] ?? contentMatch[2] ?? contentMatch[3] ?? '').trim() : '';
}

function extractFooterText(html, fullText) {
  const parts = [];
  const re = /<footer\b[^>]*>([\s\S]*?)<\/footer>/gi;
  let m;
  while ((m = re.exec(html || '')) !== null) {
    parts.push(stripTags(m[1]));
  }
  const tail = String(fullText || '').slice(-3500);
  if (parts.length > 0) {
    return `${parts.join(' ')} ${tail}`.trim();
  }
  return String(fullText || '').slice(-4500);
}

function extractMetaProperty(html, propName) {
  const re = new RegExp(`<meta\\b[^>]*\\b(?:property|name)\\s*=\\s*["']?${propName}["']?[^>]*>`, 'i');
  const m = html.match(re);
  if (!m) return '';
  const contentMatch = m[0].match(/content\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/i);
  return contentMatch ? (contentMatch[1] ?? contentMatch[2] ?? contentMatch[3] ?? '').trim() : '';
}

const GENERIC_TITLE_WORDS = new Set([
  'home', 'homepage', 'home page', 'benvenuto', 'benvenuti', 'welcome',
  'index', 'pagina iniziale', 'sito ufficiale', 'official site',
  'official website', 'default', 'inizio', 'main', 'start', 'untitled',
  'nuovo sito', 'coming soon', 'under construction', 'manutenzione'
]);

export function deriveBrandNameFromAudit({ businessName = '', siteName = '', pageTitle = '', url = '' }) {
  const manual = String(businessName || '').trim();
  if (manual) return manual;

  const cleanSeg = (s) => String(s || '').replace(/^[\s|\-–—·•:]+|[\s|\-–—·•:]+$/g, '').trim();

  const isUseful = (s) => {
    const clean = cleanSeg(s);
    if (!clean || clean.length < 2) return false;
    if (GENERIC_TITLE_WORDS.has(clean.toLowerCase())) return false;
    return true;
  };

  if (isUseful(siteName)) return cleanSeg(siteName).slice(0, 120);

  if (pageTitle) {
    const parts = String(pageTitle)
      .split(/\s*[|\-–—·•:]\s*/)
      .map(cleanSeg)
      .filter(Boolean);
    for (const part of parts) {
      if (isUseful(part)) return part.slice(0, 120);
    }
  }

  // Fallback: formato dominio pulito (es. www.miosito.it o miosito.it)
  const cleanHost = formatVisibleWebsite(url);
  return cleanHost || extractRegistrableDomain(url) || String(url || '').trim();
}

export function formatVisibleWebsite(url) {
  const raw = String(url || '').trim();
  if (!raw) return '';
  try {
    const parsed = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const path = parsed.pathname && parsed.pathname !== '/' ? parsed.pathname.replace(/\/$/, '') : '';
    return `${parsed.hostname}${path}`;
  } catch {
    return raw.replace(/^https?:\/\//i, '').replace(/\/$/, '');
  }
}

function extractTitle(html) {
  const m = html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i);
  return m ? stripTags(m[1]).slice(0, 160) : '';
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

function fetchHtmlViaNodeHttp(url, timeoutMs = 8000, headers = CLEAN_HEADERS, maxRedirects = 5) {
  return new Promise((resolve, reject) => {
    let currentUrl = url;
    let redirects = 0;

    const doRequest = (target) => {
      let parsed;
      try {
        parsed = new URL(target);
      } catch (err) {
        return reject(err);
      }
      const lib = parsed.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          protocol: parsed.protocol,
          hostname: parsed.hostname,
          port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
          path: `${parsed.pathname || '/'}${parsed.search || ''}`,
          method: 'GET',
          headers: { ...headers, 'Accept-Encoding': 'gzip, deflate, br' },
          timeout: timeoutMs,
          rejectUnauthorized: false
        },
        (res) => {
          const status = res.statusCode || 0;
          if ([301, 302, 303, 307, 308].includes(status) && res.headers.location && redirects < maxRedirects) {
            redirects++;
            res.resume();
            try {
              currentUrl = new URL(res.headers.location, target).toString();
              return doRequest(currentUrl);
            } catch (err) {
              return reject(err);
            }
          }

          const chunks = [];
          let totalBytes = 0;
          const MAX_BYTES = 2 * 1024 * 1024;
          res.on('data', (chunk) => {
            if (totalBytes < MAX_BYTES) {
              chunks.push(chunk);
              totalBytes += chunk.length;
            }
          });
          res.on('end', () => {
            let buf = Buffer.concat(chunks);
            const enc = String(res.headers['content-encoding'] || '').toLowerCase();
            try {
              if (enc.includes('gzip')) buf = zlib.gunzipSync(buf);
              else if (enc.includes('br')) buf = zlib.brotliDecompressSync(buf);
              else if (enc.includes('deflate')) buf = zlib.inflateSync(buf);
            } catch {}
            const flatHeaders = {};
            for (const [k, v] of Object.entries(res.headers || {})) {
              flatHeaders[k.toLowerCase()] = Array.isArray(v) ? v.join(', ') : String(v || '');
            }
            resolve({
              status,
              finalUrl: currentUrl,
              headers: flatHeaders,
              html: buf.toString('utf8')
            });
          });
          res.on('error', reject);
        }
      );
      req.on('timeout', () => {
        req.destroy(new Error('Request timeout'));
      });
      req.on('error', reject);
      req.end();
    };

    doRequest(currentUrl);
  });
}

function buildUrlCandidates(targetUrl) {
  const list = [];
  const pushUnique = (u) => {
    if (u && !list.includes(u)) list.push(u);
  };
  try {
    const parsed = new URL(targetUrl);
    const suffix = `${parsed.pathname}${parsed.search}`;
    const hasWww = parsed.hostname.toLowerCase().startsWith('www.');
    const altHost = hasWww ? parsed.hostname.slice(4) : `www.${parsed.hostname}`;
    const portPart = parsed.port && parsed.port !== '80' && parsed.port !== '443' ? `:${parsed.port}` : '';

    // PRIORITÀ ASSOLUTA A HTTPS (anche se Google Places aveva salvato http://!)
    // Evita falsi "Non sicuro / NO HTTPS" su siti perfettamente funzionanti in HTTPS che non forzano redirect 301 da HTTP.
    pushUnique(`https://${parsed.hostname}${portPart}${suffix}`);
    pushUnique(`https://${altHost}${portPart}${suffix}`);
    pushUnique(`http://${parsed.hostname}${portPart}${suffix}`);
    pushUnique(`http://${altHost}${portPart}${suffix}`);
  } catch {
    pushUnique(targetUrl);
  }
  return list;
}

async function resilientFetchHtml(targetUrl) {
  const candidates = buildUrlCandidates(targetUrl);
  let lastError = null;
  let lastStatus = null;
  let lastUrl = targetUrl;
  let lastHeaders = {};

  // 1. Tenta sempre prima HTTPS (con CLEAN_HEADERS per evitare WAF anti-spoofing, poi BROWSER_HEADERS)
  const headerStrategies = [CLEAN_HEADERS, BROWSER_HEADERS];

  for (let cIdx = 0; cIdx < candidates.length; cIdx++) {
    const candidate = candidates[cIdx];
    const timeoutMs = cIdx === 0 ? 9000 : 6500;
    for (const hdrs of headerStrategies) {
      try {
        const resp = await fetchWithTimeout(candidate, { headers: hdrs, redirect: 'follow' }, timeoutMs);
        lastStatus = resp.status;
        lastUrl = resp.url || candidate;
        lastHeaders = Object.fromEntries(resp.headers.entries());
        if (resp.status < 400) {
          const html = await resp.text();
          if (html && html.length > 40) {
            return { ok: true, status: resp.status, finalUrl: lastUrl, headers: lastHeaders, html, insecureTlsFallback: false };
          }
        }
        // Se 403/406/429 riprova con l'altra strategia di header; se 404/5xx prova il candidato successivo
        if (![403, 406, 429].includes(resp.status)) {
          break;
        }
      } catch (err) {
        const causeMsg = err?.cause?.code || err?.cause?.message || err?.message || 'Connessione fallita';
        lastError = String(causeMsg);
      }
    }
  }

  // 2. Fallback Node http/https con rejectUnauthorized: false (gestisce catene SSL intermedie incomplete tipo Aruba/OVH)
  for (const candidate of candidates.slice(0, 3)) {
    for (const hdrs of headerStrategies) {
      try {
        const res = await fetchHtmlViaNodeHttp(candidate, 7500, hdrs);
        lastStatus = res.status;
        lastUrl = res.finalUrl || candidate;
        lastHeaders = res.headers || {};
        if (res.status > 0 && res.status < 400 && res.html && res.html.length > 40) {
          return {
            ok: true,
            status: res.status,
            finalUrl: lastUrl,
            headers: lastHeaders,
            html: res.html,
            insecureTlsFallback: candidate.startsWith('https://')
          };
        }
      } catch (err) {
        lastError = String(err?.code || err?.message || lastError || 'Connessione fallita');
      }
    }
  }

  return {
    ok: false,
    status: lastStatus,
    finalUrl: lastUrl,
    headers: lastHeaders,
    html: '',
    error: lastError ? lastError.slice(0, 160) : (lastStatus ? `HTTP ${lastStatus}` : 'Connessione fallita')
  };
}

function certMatchesHostname(cert, hostname) {
  if (!cert || !hostname) return false;
  const target = hostname.toLowerCase();
  const names = [];
  if (cert.subjectaltname) {
    for (const entry of String(cert.subjectaltname).split(',')) {
      const m = entry.trim().match(/^DNS:(.+)$/i);
      if (m) names.push(m[1].trim().toLowerCase());
    }
  }
  if (cert.subject?.CN) names.push(String(cert.subject.CN).trim().toLowerCase());
  return names.some((pattern) => {
    if (pattern === target) return true;
    if (pattern.startsWith('*.')) {
      const base = pattern.slice(2);
      return target.endsWith(`.${base}`) && target.slice(0, -base.length - 1).indexOf('.') === -1;
    }
    return false;
  });
}

function inspectCertRelaxed(hostname) {
  return new Promise((resolve) => {
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      resolve(val);
    };
    try {
      const socket = tls.connect(
        { host: hostname, port: 443, servername: hostname, timeout: 4000, rejectUnauthorized: false },
        () => {
          try {
            const cert = socket.getPeerCertificate();
            socket.end();
            if (!cert || !cert.valid_to) return finish({ ssl_valid: false });
            const expDate = new Date(cert.valid_to);
            const startDate = cert.valid_from ? new Date(cert.valid_from) : null;
            const now = Date.now();
            const daysLeft = Math.floor((expDate.getTime() - now) / (1000 * 60 * 60 * 24));
            const isNotYetValid = startDate && startDate.getTime() > now;
            const isSelfSigned = Boolean(
              cert.issuer?.CN && cert.subject?.CN && cert.issuer.CN === cert.subject.CN
            );
            const hostOk = certMatchesHostname(cert, hostname);
            const browserOk = daysLeft > 0 && !isNotYetValid && !isSelfSigned && hostOk;
            finish({
              ssl_valid: browserOk,
              ssl_chain_incomplete: browserOk ? true : undefined,
              ssl_days_left: daysLeft,
              ssl_expires: expDate.toISOString().slice(0, 10)
            });
          } catch {
            finish({ ssl_valid: false });
          }
        }
      );
      socket.on('error', () => finish({ ssl_valid: false }));
      socket.on('timeout', () => {
        socket.destroy();
        finish({});
      });
    } catch {
      finish({});
    }
  });
}

export function checkSslExpiry(hostname) {
  return new Promise((resolve) => {
    if (!hostname) return resolve({});
    let done = false;
    const finish = (val) => {
      if (done) return;
      done = true;
      resolve(val);
    };
    try {
      const socket = tls.connect(
        { host: hostname, port: 443, servername: hostname, timeout: 4500, rejectUnauthorized: true },
        () => {
          try {
            const cert = socket.getPeerCertificate();
            socket.end();
            if (cert && cert.valid_to) {
              const expDate = new Date(cert.valid_to);
              const daysLeft = Math.floor((expDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24));
              finish({
                ssl_valid: daysLeft > 0,
                ssl_days_left: daysLeft,
                ssl_expires: expDate.toISOString().slice(0, 10)
              });
              return;
            }
            finish({ ssl_valid: true, ssl_days_left: null, ssl_expires: null });
          } catch {
            finish({ ssl_valid: true, ssl_days_left: null, ssl_expires: null });
          }
        }
      );
      socket.on('error', async (err) => {
        const code = String(err?.code || '');
        // Errori di catena intermedia incompleta: i browser (Chrome/Safari) risolvono via AIA e mostrano lucchetto verde valido!
        if (code === 'UNABLE_TO_VERIFY_LEAF_SIGNATURE' || code === 'UNABLE_TO_GET_ISSUER_CERT_LOCALLY' || code === 'UNABLE_TO_GET_ISSUER_CERT') {
          const relaxed = await inspectCertRelaxed(hostname);
          return finish(relaxed);
        }
        finish({ ssl_valid: false, ssl_days_left: null, ssl_expires: null, ssl_error: code || undefined });
      });
      socket.on('timeout', () => {
        socket.destroy();
        finish({});
      });
    } catch {
      finish({});
    }
  });
}

async function fetchSitemapLatestYear(baseUrl) {
  try {
    const parsed = new URL(baseUrl);
    const root = `${parsed.protocol}//${parsed.host}`;
    for (const p of ['/sitemap.xml', '/sitemap_index.xml']) {
      for (const hdrs of [CLEAN_HEADERS, BROWSER_HEADERS]) {
        try {
          const resp = await fetchWithTimeout(`${root}${p}`, { headers: hdrs, redirect: 'follow' }, 3500);
          if (resp.ok) {
            const text = await resp.text();
            if (text.toLowerCase().includes('<lastmod>')) {
              const years = [];
              let m;
              SITEMAP_YEAR_RE.lastIndex = 0;
              while ((m = SITEMAP_YEAR_RE.exec(text)) !== null) {
                years.push(parseInt(m[1], 10));
              }
              if (years.length) return Math.max(...years);
            }
          }
          break;
        } catch {}
      }
    }
  } catch {}
  return null;
}

// 1. NORMATIVA (GDPR / Italia)
function analyzeNormativa({ finalUrl, html, anchors, pageText, footerText, sslValid }) {
  const lowerHtml = html.toLowerCase();
  const isHttps = finalUrl.toLowerCase().startsWith('https://');

  let hasPrivacy = false;
  let hasCookiePolicy = false;
  for (const a of anchors) {
    const combined = `${a.text} ${a.href}`;
    if (PRIVACY_RE.test(combined)) hasPrivacy = true;
    if (COOKIE_POLICY_RE.test(combined)) hasCookiePolicy = true;
  }
  if (!hasPrivacy && (lowerHtml.includes('iubenda.com/privacy-policy') || lowerHtml.includes('privacylab.it') || lowerHtml.includes('my-agile-privacy'))) hasPrivacy = true;
  if (!hasCookiePolicy && (lowerHtml.includes('iubenda.com/privacy-policy') || lowerHtml.includes('privacylab.it') || lowerHtml.includes('cookie-policy') || lowerHtml.includes('my-agile-privacy'))) hasCookiePolicy = true;

  const detectedCmp = [];
  for (const [name, sigs] of Object.entries(CMP_SIGNATURES)) {
    if (sigs.some(s => lowerHtml.includes(s.toLowerCase()))) {
      detectedCmp.push(name);
    }
  }
  const hasCookieBanner = detectedCmp.length > 0;
  if (!hasCookiePolicy && hasCookieBanner && (detectedCmp.includes('Iubenda') || detectedCmp.includes('Complianz') || detectedCmp.includes('Cookiebot') || detectedCmp.includes('MyAgilePrivacy'))) {
    hasCookiePolicy = true;
  }

  const hasPivaLabel = PIVA_RE.test(footerText) || PIVA_RE.test(pageText);
  const hasPivaDigits = PIVA_NUMBER_RE.test(footerText) || PIVA_NUMBER_RE.test(pageText) || /\b(?:IT\s?)?(?:\d[\s.\-]?){11}\b/i.test(footerText);
  const hasPiva = (hasPivaLabel && hasPivaDigits) || (PIVA_RE.test(footerText) && /\d{8,11}/.test(footerText));
  const hasPec = PEC_RE.test(pageText);

  let score = 0;
  const issues = [];

  if (isHttps && sslValid !== false) score += 25;
  else issues.push('Sito non in HTTPS o certificato SSL non valido');

  if (hasPrivacy) score += 25;
  else issues.push('Link Privacy Policy assente o non rilevato');

  if (hasCookieBanner) score += 25;
  else issues.push('Cookie Banner (CMP) non rilevato');

  if (hasCookiePolicy) score += 10;
  else issues.push('Cookie Policy dedicata assente');

  if (hasPiva) score += 15;
  else issues.push('Partita IVA / dati societari obbligatori assenti nel footer');

  let grade = 'rosso';
  let summary = `Non conforme (${issues.length} mancanze gravi)`;
  if (score >= 80) {
    grade = 'verde';
    summary = 'Conforme sui controlli principali';
  } else if (score >= 45) {
    grade = 'giallo';
    summary = `Parziale (${issues.length} criticità rilevate)`;
  }

  return {
    grade,
    score,
    summary,
    issues,
    details: {
      https: isHttps,
      ssl_valid: sslValid ?? null,
      privacy_policy: hasPrivacy,
      cookie_policy: hasCookiePolicy,
      cookie_banner: hasCookieBanner,
      detected_cmp: detectedCmp,
      partita_iva_footer: hasPiva,
      pec_presente: hasPec
    }
  };
}

// 2. CMS & TECH STACK
function analyzeCms({ html, headers }) {
  const lowerHtml = html.toLowerCase();
  const lowerHeaders = {};
  for (const [k, v] of Object.entries(headers || {})) {
    lowerHeaders[k.toLowerCase()] = String(v || '').toLowerCase();
  }

  const metaGenerator = extractMetaContent(html, 'generator') || '';
  const lowerGen = metaGenerator.toLowerCase();

  let detectedCms = 'Custom / Sconosciuto';
  const builders = [];
  const technologies = [];
  let cmsVersion = '';

  if (lowerHtml.includes('wp-content/') || lowerHtml.includes('wp-includes/') || lowerGen.includes('wordpress')) {
    detectedCms = 'WordPress';
    const m = metaGenerator.match(WP_VERSION_RE);
    if (m) cmsVersion = m[1];
    if (lowerHtml.includes('elementor')) builders.push('Elementor');
    if (lowerHtml.includes('et_pb_') || lowerHtml.includes('divi')) builders.push('Divi');
    if (lowerHtml.includes('wpbakery') || lowerHtml.includes('js_composer')) builders.push('WPBakery');
    if (lowerHtml.includes('woocommerce')) technologies.push('WooCommerce');
  } else if (lowerHtml.includes('cdn.shopify.com') || lowerGen.includes('shopify') || 'x-shopify-stage' in lowerHeaders) {
    detectedCms = 'Shopify';
  } else if (lowerHtml.includes('wixstatic.com') || lowerGen.includes('wix.com') || 'x-wix-request-id' in lowerHeaders) {
    detectedCms = 'Wix';
  } else if (lowerHtml.includes('squarespace.com') || lowerHtml.includes('static1.squarespace.com')) {
    detectedCms = 'Squarespace';
  } else if (lowerHtml.includes('website-files.com') || lowerGen.includes('webflow')) {
    detectedCms = 'Webflow';
  } else if (lowerHtml.includes('prestashop') || lowerGen.includes('prestashop')) {
    detectedCms = 'PrestaShop';
  } else if (lowerHtml.includes('/media/jui/') || lowerGen.includes('joomla')) {
    detectedCms = 'Joomla';
  } else if (lowerHtml.includes('mage/cookies') || lowerHtml.includes('magento')) {
    detectedCms = 'Magento';
  } else if (lowerGen.includes('drupal') || lowerHtml.includes('/sites/default/files/')) {
    detectedCms = 'Drupal';
  } else if (lowerHtml.includes('jimdo')) {
    detectedCms = 'Jimdo';
  } else if (lowerHtml.includes('aruba') && lowerHtml.includes('supersite')) {
    detectedCms = 'Aruba SuperSite';
  } else if (lowerHtml.includes('__next') || lowerHtml.includes('/_next/static/')) {
    detectedCms = 'Next.js (Custom)';
  } else if (lowerHtml.includes('__nuxt') || lowerHtml.includes('/_nuxt/')) {
    detectedCms = 'Nuxt.js (Custom)';
  } else if (lowerHtml.includes('react') && lowerHtml.includes('root')) {
    detectedCms = 'React / SPA Custom';
  }

  if (lowerHtml.includes('bootstrap')) technologies.push('Bootstrap');
  if (lowerHtml.includes('tailwind')) technologies.push('Tailwind CSS');
  if (lowerHtml.includes('googletagmanager.com') || lowerHtml.includes('gtag(')) technologies.push('Google Analytics / GTM');
  if (lowerHtml.includes('connect.facebook.net') || lowerHtml.includes('fbq(')) technologies.push('Meta Pixel');

  const jqMatch = lowerHtml.match(JQUERY_VER_RE);
  const jqueryVersion = jqMatch ? `${jqMatch[1]}.${jqMatch[2]}` : '';
  if (jqueryVersion) technologies.push(`jQuery ${jqueryVersion}`);

  const issues = [];
  let grade = 'verde';
  let score = 85;

  if (['Wix', 'Jimdo', 'Aruba SuperSite', 'Joomla'].includes(detectedCms)) {
    grade = 'giallo';
    score = 55;
    issues.push(`Piattaforma limitata o datata (${detectedCms})`);
  } else if (detectedCms === 'Custom / Sconosciuto') {
    grade = 'giallo';
    score = 65;
    issues.push('Sito statico o custom senza CMS moderno rilevato');
  }

  if (jqMatch && parseInt(jqMatch[1], 10) < 3) {
    issues.push(`jQuery obsoleto rilevato (v${jqueryVersion})`);
    score = Math.max(30, score - 25);
    if (grade === 'verde') grade = 'giallo';
  }

  let summary = detectedCms;
  if (builders.length) summary = `${detectedCms} (${builders.join(', ')})`;
  else if (cmsVersion) summary = `${detectedCms} v${cmsVersion}`;

  return {
    grade,
    score,
    summary,
    issues,
    details: {
      detected_cms: detectedCms,
      cms_version: cmsVersion,
      builders,
      technologies,
      meta_generator: metaGenerator,
      server: headers?.server || '',
      powered_by: headers?.['x-powered-by'] || ''
    }
  };
}

// 3. RESPONSIVE / MOBILE
function analyzeResponsive({ html }) {
  const vpRaw = extractMetaContent(html, 'viewport');
  const hasViewport = vpRaw !== null;
  const vpContent = (vpRaw || '').toLowerCase();
  const hasDeviceWidth = vpContent.includes('width=device-width');

  const lowerHtml = html.toLowerCase();
  const hasMediaQueries =
    lowerHtml.includes('@media') ||
    lowerHtml.includes('bootstrap') ||
    lowerHtml.includes('tailwind') ||
    lowerHtml.includes('elementor') ||
    lowerHtml.includes('wp-block') ||
    lowerHtml.includes('responsive') ||
    lowerHtml.includes('flex-wrap') ||
    lowerHtml.includes('grid-template') ||
    lowerHtml.includes('srcset=') ||
    lowerHtml.includes('<picture') ||
    lowerHtml.includes('et_pb_') ||
    lowerHtml.includes('vc_row') ||
    lowerHtml.includes('avia_') ||
    lowerHtml.includes('fl-row') ||
    lowerHtml.includes('wixstatic') ||
    lowerHtml.includes('squarespace') ||
    lowerHtml.includes('webflow') ||
    lowerHtml.includes('shopify') ||
    /\b(?:col-(?:xs|sm|md|lg|xl)|container-fluid|d-flex|uikit|swiper|slick-|owl-carousel|flatsome|astra|generatepress|kadence|oceanwp|bricks)\b/i.test(lowerHtml);

  const hasExternalStylesheet = /<link[^>]+rel=["'][^"']*stylesheet/i.test(lowerHtml);

  const hasFramesetOrTableLayout =
    lowerHtml.includes('<frameset') || (lowerHtml.match(/<table\b/g)?.length || 0) >= 6;

  let score = 0;
  const issues = [];

  if (hasViewport && hasDeviceWidth) {
    score += 65;
  } else if (hasViewport) {
    score += 35;
    issues.push('Meta viewport presente ma privo di width=device-width');
  } else {
    issues.push('Meta tag viewport assente (sito probabilmente non responsive su smartphone)');
  }

  if (hasMediaQueries) {
    score += 30;
  } else if (hasViewport && hasDeviceWidth && hasExternalStylesheet && !hasFramesetOrTableLayout) {
    // Siti puliti con CSS esterno e meta viewport corretto: non penalizzarli ingiustamente come "non responsive"
    score += 20;
  } else {
    issues.push('Nessuna regola CSS o framework responsive rilevato nella pagina');
  }

  if (hasFramesetOrTableLayout) {
    score = Math.max(0, score - 25);
    issues.push('Struttura HTML datata (frameset o layout a tabelle multiple)');
  }

  score = Math.max(0, Math.min(100, score));
  const grade = score >= 80 ? 'verde' : score >= 45 ? 'giallo' : 'rosso';
  const summary =
    grade === 'verde'
      ? 'Ottimizzato per mobile (viewport & CSS OK)'
      : grade === 'giallo'
        ? `Adattamento mobile parziale (${issues.length} criticità)`
        : `Non responsive su mobile (${issues.length} problemi gravi)`;

  return {
    grade,
    score,
    summary,
    issues,
    details: {
      method: 'html_mobile_audit',
      has_viewport: hasViewport,
      viewport_content: vpContent,
      has_device_width: hasDeviceWidth,
      has_media_queries: hasMediaQueries
    }
  };
}

// 4. AGGIORNAMENTO / FRESHNESS
function analyzeAggiornamento({ finalUrl, html, headers, pageText, footerText, sitemapYear, sslInfo }) {
  const currentYear = new Date().getUTCFullYear();
  const lowerHtml = html.toLowerCase();

  // 1. Copyright year
  const copyrightYears = [];
  COPYRIGHT_YEAR_RE.lastIndex = 0;
  let m;
  while ((m = COPYRIGHT_YEAR_RE.exec(pageText)) !== null) {
    const yr = parseInt(m[1], 10);
    if (yr >= 2000 && yr <= currentYear + 1) copyrightYears.push(yr);
  }
  if (copyrightYears.length === 0) {
    FOOTER_YEAR_RE.lastIndex = 0;
    while ((m = FOOTER_YEAR_RE.exec(footerText)) !== null) {
      const yr = parseInt(m[1], 10);
      if (yr >= 2005 && yr <= currentYear + 1) copyrightYears.push(yr);
    }
  }
  const latestCopyrightYear = copyrightYears.length ? Math.max(...copyrightYears) : null;

  // 2. <time> dates
  const contentYears = [];
  const timeRe = /<time\b[^>]*>([\s\S]*?)<\/time>/gi;
  while ((m = timeRe.exec(html)) !== null) {
    const dtMatch = m[0].match(TIME_DATE_RE);
    if (dtMatch) {
      const yr = parseInt(dtMatch[1], 10);
      if (yr >= 2005 && yr <= currentYear + 1) contentYears.push(yr);
    }
  }
  const latestContentYear = contentYears.length ? Math.max(...contentYears) : null;

  // 3. Last-Modified HTTP header
  const lastModRaw = headers?.['last-modified'] || '';
  let lastModYear = null;
  if (lastModRaw) {
    const parsed = new Date(lastModRaw);
    if (!isNaN(parsed.getTime())) lastModYear = parsed.getUTCFullYear();
  }

  const observed = [latestCopyrightYear, latestContentYear, sitemapYear, lastModYear].filter(y => y !== null && y !== undefined);
  const freshestYear = observed.length ? Math.max(...observed) : null;

  const hasOldJquery = JQUERY_OLD_RE.test(lowerHtml);
  const hasDeprecatedHtml = lowerHtml.includes('.swf') || lowerHtml.includes('<marquee');
  const isHttps = finalUrl.toLowerCase().startsWith('https://');
  const hasMixedHttp = isHttps && /<script[^>]+src=["']http:\/\//i.test(lowerHtml);

  let score = 80;
  const issues = [];

  if (freshestYear !== null) {
    const age = currentYear - freshestYear;
    if (age <= 1) {
      score = 90;
    } else if (age <= 3) {
      score = 60;
      issues.push(`Ultimo riferimento/aggiornamento visibile fermo al ${freshestYear} (${age} anni fa)`);
    } else {
      score = 25;
      issues.push(`Sito datato: ultimo anno rilevato ${freshestYear} (${age} anni fa)`);
    }
  } else {
    score = 60;
    issues.push('Anno di copyright o data di aggiornamento non presenti sul sito');
  }

  if (hasOldJquery) {
    score -= 20;
    issues.push('Libreria JavaScript obsoleta (jQuery 1.x / 2.x)');
  }
  if (hasDeprecatedHtml) {
    score -= 30;
    issues.push('Tag o tecnologie HTML deprecate (Flash/marquee)');
  }
  if (hasMixedHttp) {
    score -= 10;
    issues.push('Risorse caricate in HTTP non sicuro su pagina HTTPS');
  }
  if (sslInfo && sslInfo.ssl_valid === false && isHttps) {
    score -= 25;
    issues.push('Certificato SSL scaduto o non valido');
  }

  score = Math.max(0, Math.min(100, score));
  let grade = 'rosso';
  let summary = `Obsoleto / non aggiornato (${freshestYear || 'criticità multiple'})`;
  if (score >= 75) {
    grade = 'verde';
    summary = freshestYear ? `Aggiornato (riferimento ${freshestYear})` : 'Nessun segnale di obsolescenza';
  } else if (score >= 45) {
    grade = 'giallo';
    summary = `Parzialmente datato (${freshestYear || 'data assente'})`;
  }

  return {
    grade,
    score,
    summary,
    issues,
    details: {
      freshest_year: freshestYear,
      copyright_year: latestCopyrightYear,
      content_year: latestContentYear,
      sitemap_year: sitemapYear,
      last_modified: lastModRaw || null,
      old_jquery: hasOldJquery,
      deprecated_html: hasDeprecatedHtml,
      ssl_info: sslInfo || {}
    }
  };
}

// 5. CONTACTS, SOCIALS & DEEP EMAIL HARVESTER
function decodeHtmlEntities(str = '') {
  return String(str || '')
    .replace(/&#x([0-9a-f]{1,6});/gi, (_, hex) => {
      const n = parseInt(hex, 16);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    })
    .replace(/&#(\d{1,7});/g, (_, dec) => {
      const n = parseInt(dec, 10);
      return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
    })
    .replace(/&commat;/gi, '@')
    .replace(/&period;/gi, '.')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&');
}

function decodeCfEmail(hexStr = '') {
  const clean = String(hexStr || '').trim();
  if (!/^[0-9a-f]{4,}$/i.test(clean) || clean.length % 2 !== 0) return '';
  try {
    const key = parseInt(clean.slice(0, 2), 16);
    let out = '';
    for (let i = 2; i < clean.length; i += 2) {
      out += String.fromCharCode(parseInt(clean.slice(i, i + 2), 16) ^ key);
    }
    return out;
  } catch {
    return '';
  }
}

export function isPecEmail(email) {
  return PEC_EMAIL_RE.test(String(email || '').trim().toLowerCase());
}

export function sanitizeEmailCandidate(raw) {
  let clean = decodeHtmlEntities(String(raw || ''))
    .trim()
    .toLowerCase();
  try {
    if (clean.includes('%')) clean = decodeURIComponent(clean).trim().toLowerCase();
  } catch {}
  clean = clean
    .replace(/^mailto:/i, '')
    .split(/[?#\s]/)[0]
    .replace(/^[\s"'<>(\[{,;:.]+|[\s"'<>)\]},;:.]+$/g, '');

  if (!clean || clean.length < 6 || clean.length > 120 || !clean.includes('@')) return '';
  const parts = clean.split('@');
  if (parts.length !== 2) return '';
  const [local, domain] = parts;
  if (!local || !domain || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.')) return '';
  if (!/^[a-z0-9._%+\-]+$/.test(local) || !/^[a-z0-9.\-]+\.[a-z]{2,12}$/.test(domain)) return '';
  if (IGNORED_EMAIL_EXTS.some(ext => clean.endsWith(ext))) return '';
  if (/\d+x\d+/.test(local) || /@\d+x\./.test(clean)) return '';
  if (IGNORED_EMAIL_LOCAL_PREFIXES.some(pref => (pref.includes('@') ? clean.startsWith(pref) : local === pref || local.startsWith(`${pref}.`) || local.startsWith(`${pref}-`)))) {
    return '';
  }
  if (IGNORED_EMAIL_DOMAINS.some(bad => domain === bad || domain.endsWith(`.${bad}`))) return '';
  return clean;
}

function detectFooterCreditDomains(html = '', siteBaseDomain = '') {
  const creditDomains = new Set();
  const re = /(?:credits?|realizzato\s+da|web\s*agency|sviluppato\s+da|powered\s+by|design\s+by|sito\s+web\s+by)[\s\S]{0,180}?href=["'](https?:\/\/[^"']+)["']/gi;
  let m;
  while ((m = re.exec(html || '')) !== null) {
    const dom = extractRegistrableDomain(m[1]);
    if (dom && dom !== siteBaseDomain) creditDomains.add(dom);
  }
  return creditDomains;
}

function extractEmailsFromRawHtml(html = '') {
  if (!html) return [];
  const found = [];
  const seen = new Set();
  const push = (raw) => {
    const clean = sanitizeEmailCandidate(raw);
    if (clean && !seen.has(clean)) {
      seen.add(clean);
      found.push(clean);
    }
  };

  // 1. Cloudflare email obfuscation (data-cfemail & /cdn-cgi/l/email-protection#HEX)
  const cfRe1 = /data-cfemail=["']([0-9a-f]{4,})["']/gi;
  let m;
  while ((m = cfRe1.exec(html)) !== null) {
    push(decodeCfEmail(m[1]));
  }
  const cfRe2 = /\/cdn-cgi\/l\/email-protection#([0-9a-f]{4,})/gi;
  while ((m = cfRe2.exec(html)) !== null) {
    push(decodeCfEmail(m[1]));
  }

  // 2. JSON-LD structured data (<script type="application/ld+json">)
  const ldRe = /<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  while ((m = ldRe.exec(html)) !== null) {
    const block = m[1] || '';
    const emailFieldRe = /"email"\s*:\s*"([^"]+)"/gi;
    let em;
    while ((em = emailFieldRe.exec(block)) !== null) {
      push(em[1]);
    }
  }

  // 3. Decodifica HTML entities (cattura anche WordPress antispambot()!)
  const decoded = decodeHtmlEntities(html);

  // 4. Tutti i link mailto: nell'HTML decodificato
  const mailtoRe = /mailto:([^"'\s<>?&]+)/gi;
  while ((m = mailtoRe.exec(decoded)) !== null) {
    push(m[1]);
  }

  // 5. Testo visibile pulito (sostituisce i tag con SPAZIO per evitare fusioni tipo "TV0423info@sito.itPranzo"!)
  const spacedText = decoded
    .replace(/<script[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ');

  EMAIL_RE.lastIndex = 0;
  while ((m = EMAIL_RE.exec(spacedText)) !== null) {
    push(m[0]);
  }

  // 6. Pattern anti-spam testuali comuni: "info [at] dominio.it", "info (chiocciola) dominio.it"
  const obfRe = /([a-zA-Z0-9._%+\-]{1,40})\s*(?:\[at\]|\(at\)|\[chiocciola\]|\(chiocciola\)|\s+at\s+)\s*([a-zA-Z0-9.\-]{2,50})\s*(?:\.|\[dot\]|\(dot\)|\[punto\])\s*([a-zA-Z]{2,8})/gi;
  while ((m = obfRe.exec(spacedText)) !== null) {
    push(`${m[1]}@${m[2]}.${m[3]}`);
  }

  return found;
}

function rankAndSplitEmails(entries = [], { siteBaseDomain = '', creditDomains = new Set() } = {}) {
  // entries: [{ email, source }]
  const byEmail = new Map();
  for (const item of entries) {
    const clean = sanitizeEmailCandidate(item.email);
    if (!clean) continue;
    if (!byEmail.has(clean)) {
      byEmail.set(clean, { email: clean, source: item.source || 'Sito' });
    }
  }

  const scoreEmail = (email) => {
    const [local, domain] = email.split('@');
    let score = 0;
    const isOwnDomain = siteBaseDomain && (domain === siteBaseDomain || domain.endsWith(`.${siteBaseDomain}`));
    const isFree = FREE_EMAIL_PROVIDERS.includes(domain);
    const isCredit = creditDomains.has(domain) || Array.from(creditDomains).some(cd => domain.endsWith(`.${cd}`));

    if (isOwnDomain) score += 100;
    else if (isFree) score += 60;
    else if (!isCredit) score += 35;
    else score -= 80;

    if (/^(info|contatti|contact|ciao|hello|prenotazioni|booking|ordini|amministrazione|segreteria|commerciale|vendite|ufficio|direzione|reception|staff)$/.test(local)) {
      score += 20;
    }
    if (/^(privacy|dpo|gdpr|legal|cookie|ufficiolegale)$/.test(local)) {
      score -= 18;
    }
    return score;
  };

  const standard = [];
  const pec = [];
  for (const entry of byEmail.values()) {
    if (isPecEmail(entry.email)) pec.push(entry);
    else standard.push(entry);
  }

  standard.sort((a, b) => scoreEmail(b.email) - scoreEmail(a.email));
  // Se abbiamo almeno una mail non-agency, scarta eventuali email dell'agenzia web nei crediti del footer
  const nonCredit = standard.filter(e => {
    const dom = e.email.split('@')[1] || '';
    return !creditDomains.has(dom);
  });
  const finalStandard = nonCredit.length > 0 ? nonCredit : standard;

  const emailSources = {};
  for (const e of [...finalStandard, ...pec]) {
    emailSources[e.email] = e.source;
  }

  return {
    emails: finalStandard.map(e => e.email).slice(0, 6),
    pecEmails: pec.map(e => e.email).slice(0, 4),
    emailSources
  };
}

function classifySubpageLabel(url = '', anchorText = '') {
  const hay = `${url} ${anchorText}`.toLowerCase();
  if (hay.includes('iubenda.com')) return 'Iubenda';
  if (/contatt|contact|scrivici|dove-siamo|prenot|booking/.test(hay)) return 'Contatti';
  if (/privacy|gdpr|informativa|cookie|legal|note-legali|termini/.test(hay)) return 'Privacy Policy';
  if (/chi-siamo|about|azienda|storia|locale|studio/.test(hay)) return 'Chi siamo';
  return 'Sottopagina';
}

function collectCandidateContactUrls({ finalUrl, html, anchors = [], maxPages = 5 }) {
  let origin = '';
  let baseDomain = '';
  let langPrefix = '';
  try {
    const u = new URL(finalUrl);
    origin = u.origin;
    baseDomain = extractRegistrableDomain(u.hostname);
    const lp = u.pathname.match(/^\/([a-z]{2}(?:_[a-z]{2})?)\//i);
    if (lp) langPrefix = `/${lp[1]}`;
  } catch {
    return [];
  }

  const candidates = [];
  const seenUrls = new Set([finalUrl.replace(/\/+$/, '')]);
  const addCandidate = (rawUrl, priority, label) => {
    if (!rawUrl || rawUrl.startsWith('#') || rawUrl.startsWith('mailto:') || rawUrl.startsWith('tel:') || rawUrl.startsWith('javascript:')) return;
    try {
      const abs = new URL(rawUrl, finalUrl);
      if (!['http:', 'https:'].includes(abs.protocol)) return;
      if (/\.(jpg|jpeg|png|gif|svg|webp|pdf|zip|css|js|mp4|xml)$/i.test(abs.pathname)) return;
      abs.hash = '';
      const norm = abs.toString().replace(/\/+$/, '');
      if (seenUrls.has(norm)) return;

      const dom = extractRegistrableDomain(abs.hostname);
      const isIubenda = dom === 'iubenda.com' && /\/privacy-policy\/\d+/.test(abs.pathname);
      const isSameSite = dom === baseDomain;
      if (!isSameSite && !isIubenda) return;

      seenUrls.add(norm);
      candidates.push({ url: abs.toString(), priority, label: label || classifySubpageLabel(abs.toString()) });
    } catch {}
  };

  // 1. Link <a> trovati in homepage
  for (const { href, text } of anchors) {
    const hay = `${href} ${text}`.toLowerCase();
    if (/iubenda\.com\/privacy-policy\/\d+/.test(hay)) {
      addCandidate(href, 100, 'Iubenda');
    } else if (/contatt|contact|scrivici|dove[\-_ ]?siamo|prenot/.test(hay)) {
      addCandidate(href, 95, 'Contatti');
    } else if (/privacy|informativa|note[\-_ ]?legali|legal|gdpr/.test(hay)) {
      addCandidate(href, 85, 'Privacy Policy');
    } else if (/cookie/.test(hay)) {
      addCandidate(href, 75, 'Privacy Policy');
    } else if (/chi[\-_ ]?siamo|about|azienda|storia|info/.test(hay)) {
      addCandidate(href, 65, 'Chi siamo');
    }
  }

  // 2. ID Iubenda incorporati in JS (es. "cookiePolicyId": 69456280) anche se non c'è un <a> visibile
  const iubIdRe = /(?:iubenda\.com\/privacy-policy\/|cookiePolicyId["']?\s*[:=]\s*["']?)(\d{6,10})/gi;
  let im;
  while ((im = iubIdRe.exec(html || '')) !== null) {
    addCandidate(`https://www.iubenda.com/privacy-policy/${im[1]}`, 92, 'Iubenda');
  }

  // 3. Fallback su percorsi italiani standard se la homepage ha pochi link (es. menu JS / one-page)
  const fallbackPaths = [
    { path: `${langPrefix}/contatti/`, prio: 50, label: 'Contatti' },
    { path: `${langPrefix}/privacy-policy/`, prio: 45, label: 'Privacy Policy' },
    { path: `${langPrefix}/privacy/`, prio: 40, label: 'Privacy Policy' },
    { path: `${langPrefix}/contact/`, prio: 35, label: 'Contatti' },
    { path: `${langPrefix}/chi-siamo/`, prio: 30, label: 'Chi siamo' }
  ];
  if (candidates.length < 3) {
    for (const fb of fallbackPaths) {
      addCandidate(`${origin}${fb.path}`, fb.prio, fb.label);
    }
  }

  return candidates.sort((a, b) => b.priority - a.priority).slice(0, maxPages);
}

async function fetchSubpageHtmlFast(url, timeoutMs = 4500) {
  for (const hdrs of [CLEAN_HEADERS, BROWSER_HEADERS]) {
    try {
      const resp = await fetchWithTimeout(url, { headers: hdrs, redirect: 'follow' }, timeoutMs);
      if (resp.status >= 200 && resp.status < 400) {
        const ct = (resp.headers.get('content-type') || '').toLowerCase();
        if (ct && !ct.includes('html') && !ct.includes('text') && !ct.includes('xml')) return '';
        const text = await resp.text();
        if (text && text.length > 40) return text;
      }
      if (![403, 406, 429].includes(resp.status)) break;
    } catch {}
  }
  return '';
}

async function discoverContactUrlsFromSitemap(origin) {
  const found = [];
  for (const path of ['/sitemap_index.xml', '/page-sitemap.xml', '/sitemap.xml']) {
    try {
      const resp = await fetchWithTimeout(`${origin}${path}`, { headers: CLEAN_HEADERS, redirect: 'follow' }, 3500);
      if (!resp.ok) continue;
      const xml = await resp.text();
      const locs = Array.from(xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)).map(m => m[1]);
      for (const loc of locs) {
        if (/contatt|contact|privacy|cookie|legal|note-legali|chi-siamo|about|informativa|dove-siamo/i.test(loc) && !loc.endsWith('.xml')) {
          found.push(loc);
        }
      }
      if (found.length >= 4) break;
    } catch {}
  }
  return Array.from(new Set(found)).slice(0, 4);
}

export async function checkDomainMx(urlOrDomain) {
  const domain = extractRegistrableDomain(urlOrDomain);
  if (!domain || IGNORED_EMAIL_DOMAINS.some(d => domain === d || domain.endsWith(`.${d}`))) {
    return { domain, hasMx: false, mxHosts: [] };
  }
  try {
    const records = await Promise.race([
      dns.resolveMx(domain),
      new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 3000))
    ]);
    const valid = (records || []).filter(r => r?.exchange && r.exchange !== '.');
    return {
      domain,
      hasMx: valid.length > 0,
      mxHosts: valid.map(r => r.exchange).slice(0, 3)
    };
  } catch {
    return { domain, hasMx: false, mxHosts: [] };
  }
}

function extractContacts({ anchors, pageText, html = '', finalUrl = '' }) {
  const siteBaseDomain = extractRegistrableDomain(finalUrl);
  const creditDomains = detectFooterCreditDomains(html, siteBaseDomain);
  const emailEntries = [];
  const phones = [];
  const seenPhones = new Set();
  const socials = {};

  for (const { href } of anchors) {
    const lower = href.toLowerCase();
    if (lower.startsWith('mailto:')) {
      emailEntries.push({ email: href.slice(7).split('?')[0], source: 'Homepage' });
    } else if (lower.startsWith('tel:')) {
      const phone = decodeURIComponent(href.slice(4)).trim();
      if (phone && !seenPhones.has(phone)) {
        seenPhones.add(phone);
        phones.push(phone);
      }
    } else if (lower.startsWith('http')) {
      try {
        const host = new URL(href).hostname.toLowerCase();
        for (const [platform, domains] of Object.entries(SOCIAL_DOMAINS)) {
          if (!socials[platform] && domains.some(d => host.includes(d))) {
            if (lower.includes('sharer.php') || lower.includes('/intent/')) continue;
            socials[platform] = href;
            break;
          }
        }
      } catch {}
    }
  }

  // Estrazione avanzata da HTML grezzo (Cloudflare cfemail, JSON-LD, HTML entities, testo pulito, offuscamento [at])
  for (const em of extractEmailsFromRawHtml(html || pageText)) {
    emailEntries.push({ email: em, source: 'Homepage' });
  }

  const ranked = rankAndSplitEmails(emailEntries, { siteBaseDomain, creditDomains });

  return {
    emails: ranked.emails,
    pecEmails: ranked.pecEmails,
    emailSources: ranked.emailSources,
    phones: phones.slice(0, 4),
    socials
  };
}

/**
 * Motore approfondito di recupero email per un sito aziendale:
 * 1) Homepage (Cloudflare cfemail + JSON-LD + HTML entities + mailto + testo)
 * 2) Sottopagine chiave (Contatti, Privacy Policy, Iubenda, Chi siamo) in parallelo
 * 3) In modalità deep: Sitemap XML + Linktree bio-follower + verifica DNS MX per suggerimento info@dominio
 */
export async function harvestEmailsForWebsite({
  url,
  html = '',
  anchors = null,
  finalUrl = '',
  deep = false
}) {
  const targetUrl = normalizeUrl(url);
  if (!targetUrl) {
    return { emails: [], pecEmails: [], emailSources: {}, pagesChecked: [], mxValid: false, suggestedEmail: '' };
  }

  let effectiveHtml = html;
  let effectiveFinalUrl = finalUrl || targetUrl;
  let effectiveAnchors = anchors;

  // Caso speciale: Linktree / Bio page → prova comunque a leggere la pagina e seguire eventuale link al sito reale
  const socialPlat = detectSocialPlatform(targetUrl);
  if (socialPlat && socialPlat !== 'linktree') {
    return { emails: [], pecEmails: [], emailSources: {}, pagesChecked: [], mxValid: false, suggestedEmail: '' };
  }

  if (!effectiveHtml) {
    const fetched = await resilientFetchHtml(targetUrl);
    if (!fetched.ok || !fetched.html) {
      // Anche se il sito non risponde, controlla se il dominio ha MX attivi per suggerire info@dominio
      if (deep && !socialPlat) {
        const mx = await checkDomainMx(targetUrl);
        return {
          emails: [],
          pecEmails: [],
          emailSources: {},
          pagesChecked: [],
          mxValid: mx.hasMx,
          suggestedEmail: mx.hasMx && mx.domain ? `info@${mx.domain}` : ''
        };
      }
      return { emails: [], pecEmails: [], emailSources: {}, pagesChecked: [], mxValid: false, suggestedEmail: '' };
    }
    effectiveHtml = fetched.html;
    effectiveFinalUrl = fetched.finalUrl || targetUrl;
  }

  if (!effectiveAnchors) {
    effectiveAnchors = extractAnchorTags(effectiveHtml);
  }

  const siteBaseDomain = extractRegistrableDomain(effectiveFinalUrl);
  const creditDomains = detectFooterCreditDomains(effectiveHtml, siteBaseDomain);
  const entries = [];
  const pagesChecked = [effectiveFinalUrl];

  for (const em of extractEmailsFromRawHtml(effectiveHtml)) {
    entries.push({ email: em, source: socialPlat === 'linktree' ? 'Linktree' : 'Homepage' });
  }

  // Se è Linktree e non abbiamo trovato mail, controlla se linka a un sito proprietario esterno
  if (socialPlat === 'linktree' && entries.length === 0) {
    const externalSite = effectiveAnchors.find(a => {
      if (!a.href.startsWith('http')) return false;
      const dom = extractRegistrableDomain(a.href);
      return dom && !IGNORED_EMAIL_DOMAINS.some(bad => dom === bad || dom.endsWith(`.${bad}`)) && !detectSocialPlatform(a.href) && !/google\.|g\.page|g\.co|drive\.google|maps\.app|tripadvisor|thefork|deliveroo|justeat|glovo/i.test(a.href);
    });
    if (externalSite) {
      const subHtml = await fetchSubpageHtmlFast(externalSite.href, 4500);
      if (subHtml) {
        pagesChecked.push(externalSite.href);
        for (const em of extractEmailsFromRawHtml(subHtml)) {
          entries.push({ email: em, source: 'Sito da Linktree' });
        }
      }
    }
  }

  const initialRanked = rankAndSplitEmails(entries, { siteBaseDomain, creditDomains });
  // Se in homepage non abbiamo trovato nessuna email standard (o siamo in modalità deep), scansiona le sottopagine chiave!
  const shouldCrawlSubpages = !socialPlat && (initialRanked.emails.length === 0 || deep);

  if (shouldCrawlSubpages) {
    const maxPages = deep ? 7 : 4;
    let candidates = collectCandidateContactUrls({
      finalUrl: effectiveFinalUrl,
      html: effectiveHtml,
      anchors: effectiveAnchors,
      maxPages
    });

    if (deep && candidates.length < maxPages) {
      try {
        const origin = new URL(effectiveFinalUrl).origin;
        const sitemapUrls = await discoverContactUrlsFromSitemap(origin);
        const existingSet = new Set(candidates.map(c => c.url.replace(/\/+$/, '')));
        for (const su of sitemapUrls) {
          const norm = su.replace(/\/+$/, '');
          if (!existingSet.has(norm)) {
            existingSet.add(norm);
            candidates.push({ url: su, priority: 70, label: classifySubpageLabel(su) });
          }
        }
        candidates = candidates.slice(0, maxPages);
      } catch {}
    }

    const subResults = await Promise.all(
      candidates.map(async (cand) => {
        const subHtml = await fetchSubpageHtmlFast(cand.url, deep ? 5500 : 4000);
        if (!subHtml) return { cand, emails: [] };
        // Anche dentro /privacy-policy potrebbe esserci un embed Iubenda!
        const subEmails = extractEmailsFromRawHtml(subHtml);
        if (subEmails.length === 0 && !cand.url.includes('iubenda.com')) {
          const iubMatch = subHtml.match(/(?:iubenda\.com\/privacy-policy\/|cookiePolicyId["']?\s*[:=]\s*["']?)(\d{6,10})/i);
          if (iubMatch) {
            const iubHtml = await fetchSubpageHtmlFast(`https://www.iubenda.com/privacy-policy/${iubMatch[1]}`, 4000);
            if (iubHtml) {
              return { cand: { ...cand, label: 'Iubenda' }, emails: extractEmailsFromRawHtml(iubHtml) };
            }
          }
        }
        return { cand, emails: subEmails };
      })
    );

    for (const sr of subResults) {
      pagesChecked.push(sr.cand.url);
      for (const em of sr.emails) {
        entries.push({ email: em, source: sr.cand.label });
      }
    }
  }

  const finalRanked = rankAndSplitEmails(entries, { siteBaseDomain, creditDomains });

  // Se non abbiamo trovato alcuna email ma siamo in modalità deep su un sito proprietario, controlla DNS MX per suggerimento 1-click
  let mxValid = false;
  let suggestedEmail = '';
  if (deep && finalRanked.emails.length === 0 && !socialPlat && siteBaseDomain) {
    const mx = await checkDomainMx(siteBaseDomain);
    mxValid = mx.hasMx;
    if (mx.hasMx && mx.domain) {
      suggestedEmail = `info@${mx.domain}`;
    }
  }

  return {
    emails: finalRanked.emails,
    pecEmails: finalRanked.pecEmails,
    emailSources: finalRanked.emailSources,
    pagesChecked: pagesChecked.slice(0, 10),
    mxValid,
    suggestedEmail
  };
}

// 6. OPPORTUNITY SCORE & SALES PITCH
function computeOpportunity(audit) {
  if (!audit.reachable) {
    return {
      opportunity_score: 92,
      opportunity_label: 'Alta (Sito irraggiungibile)',
      sales_pitch_points: [
        `Il sito (${audit.url_input}) non è raggiungibile o genera errore (${audit.error || audit.http_status || 'timeout'}).`,
        'Ottimo gancio per proporre rifacimento completo o messa in sicurezza.'
      ]
    };
  }

  const normDef = 100 - (audit.normativa?.score || 0);
  const respDef = 100 - (audit.responsive?.score || 0);
  const aggDef = 100 - (audit.aggiornamento?.score || 0);
  const cmsDef = 100 - (audit.cms?.score || 0);

  let oppScore = Math.round(normDef * 0.30 + respDef * 0.30 + aggDef * 0.25 + cmsDef * 0.15);
  oppScore = Math.max(0, Math.min(100, oppScore));

  const label = oppScore >= 55 ? 'Alta' : oppScore >= 30 ? 'Media' : 'Bassa';

  const pitch = [];
  for (const [catLabel, cat] of [
    ['Normativa', audit.normativa],
    ['Responsive', audit.responsive],
    ['Aggiornamento', audit.aggiornamento],
    ['CMS', audit.cms]
  ]) {
    for (const issue of (cat?.issues || []).slice(0, 2)) {
      pitch.push(`[${catLabel}] ${issue}`);
    }
  }

  if (pitch.length === 0) {
    pitch.push('Sito tecnicamente in buono stato: proporre SEO, campagne ADV, social o restyling evolutivo.');
  }

  return {
    opportunity_score: oppScore,
    technical_score: 100 - oppScore,
    opportunity_label: label,
    sales_pitch_points: pitch.slice(0, 6)
  };
}

export const DESIGN_RATING_META = {
  NONE: { id: 'NONE', label: 'Non valutato', short: '— Non valutato', delta: 0, color: '#94a3b8' },
  MODERNO: { id: 'MODERNO', label: '✨ Bello / Moderno', short: '✨ Moderno', delta: -15, color: '#10b981' },
  DATATO: { id: 'DATATO', label: '😐 Datato / Migliorabile', short: '😐 Datato', delta: 25, color: '#f59e0b' },
  BRUTTO: { id: 'BRUTTO', label: '💀 Brutto / Obsoleto', short: '💀 Brutto', delta: 45, color: '#ef4444' }
};

export function computeGlobalOpportunityScore({ technicalScore = 50, designRating = 'NONE', reachable = true, hasWebsite = true }) {
  if (!hasWebsite) {
    return {
      opportunityScore: 100,
      siteQualityScore: 0,
      technicalScore: 0,
      opportunityLabel: 'Alta (Senza sito web)'
    };
  }
  if (!reachable) {
    return {
      opportunityScore: 92,
      siteQualityScore: 8,
      technicalScore: 8,
      opportunityLabel: 'Alta (Sito irraggiungibile)'
    };
  }

  const cleanTech = Math.max(0, Math.min(100, Number(technicalScore) || 0));
  const techOpp = 100 - cleanTech;
  let opp = techOpp;

  if (designRating === 'MODERNO') {
    opp = Math.max(5, Math.min(100, techOpp - 15));
  } else if (designRating === 'DATATO') {
    opp = Math.max(45, Math.min(100, techOpp + 25));
  } else if (designRating === 'BRUTTO') {
    opp = Math.max(65, Math.min(100, techOpp + 45));
  }

  let label = opp >= 55 ? 'Alta' : opp >= 30 ? 'Media' : 'Bassa';
  if (designRating === 'BRUTTO' && cleanTech >= 65) {
    label = 'Alta (Design da rifare)';
  } else if (designRating === 'DATATO' && cleanTech >= 65) {
    label = opp >= 55 ? 'Alta (Design datato)' : 'Media (Design datato)';
  }

  return {
    opportunityScore: opp,
    siteQualityScore: 100 - opp,
    technicalScore: cleanTech,
    opportunityLabel: label
  };
}

// 7. WHOIS / RDAP + HOSTING PROVIDER + SERVER OS
function detectServerOs(headers) {
  const lower = {};
  for (const [k, v] of Object.entries(headers || {})) {
    lower[k.toLowerCase()] = String(v || '');
  }
  const server = lower.server || '';
  const poweredBy = lower['x-powered-by'] || '';
  const combined = `${server} ${poweredBy}`.toLowerCase();

  let serverOs = 'Non rilevabile (nascosto dal server)';
  if (['microsoft-iis', 'iis/', 'asp.net', 'win32', 'win64', 'windows'].some(k => combined.includes(k))) {
    serverOs = 'Windows Server';
  } else if (['ubuntu', 'debian', 'centos', 'red hat', 'rhel', 'fedora', 'alma', 'rocky', 'unix', 'linux'].some(k => combined.includes(k))) {
    serverOs = 'Linux';
  } else if (['nginx', 'apache', 'litespeed', 'openresty', 'caddy'].some(k => combined.includes(k))) {
    serverOs = 'Linux (probabile - Apache/Nginx)';
  } else if (['cloudflare', 'vercel', 'netlify', 'amazons3', 'cloudfront', 'shopify', 'wix', 'fastly', 'ghs'].some(k => combined.includes(k))) {
    serverOs = 'Cloud / CDN (OS nascosto)';
  }

  return {
    server_os: serverOs,
    web_server: server || 'Non esposto',
    powered_by: poweredBy || 'Non esposto'
  };
}

async function lookupRdap(domain) {
  const urls = [`https://rdap.org/domain/${domain}`];
  if (domain.endsWith('.it')) urls.unshift(`https://rdap.nic.it/domain/${domain}`);

  for (const rdapUrl of urls) {
    try {
      const resp = await fetchWithTimeout(rdapUrl, { redirect: 'follow' }, 5500);
      if (!resp.ok) continue;
      const data = await resp.json();

      let registrar = '';
      for (const ent of data.entities || []) {
        const roles = (ent.roles || []).map(r => String(r).toLowerCase());
        if (roles.includes('registrar')) {
          const vcard = ent.vcardArray;
          if (Array.isArray(vcard) && Array.isArray(vcard[1])) {
            for (const item of vcard[1]) {
              if (Array.isArray(item) && item[0] === 'fn' && item.length >= 4) {
                registrar = String(item[3]).trim();
                break;
              }
            }
          }
          if (!registrar) registrar = String(ent.handle || '').trim();
          if (registrar) break;
        }
      }

      const nameservers = (data.nameservers || [])
        .map(ns => String(ns.ldhName || '').toLowerCase())
        .filter(Boolean)
        .slice(0, 6);

      let created = '';
      let expires = '';
      for (const ev of data.events || []) {
        const action = String(ev.eventAction || '').toLowerCase();
        const dateVal = String(ev.eventDate || '').slice(0, 10);
        if (action === 'registration' && !created) created = dateVal;
        if ((action === 'expiration' || action === 'registrar expiration') && !expires) expires = dateVal;
      }

      return { registrar, nameservers, created_date: created, expires_date: expires };
    } catch {}
  }
  return {};
}

function lookupWhoisPort43(domain) {
  return new Promise((resolve) => {
    const tld = domain.includes('.') ? domain.split('.').pop().toLowerCase() : '';
    const serverMap = {
      it: 'whois.nic.it',
      eu: 'whois.eu',
      com: 'whois.verisign-grs.com',
      net: 'whois.verisign-grs.com',
      org: 'whois.pir.org',
      info: 'whois.afilias.net'
    };
    const host = serverMap[tld] || 'whois.iana.org';
    let settled = false;
    const finish = (val) => {
      if (settled) return;
      settled = true;
      resolve(val);
    };

    try {
      const sock = net.createConnection({ host, port: 43, timeout: 4500 }, () => {
        sock.write(`${domain}\r\n`);
      });
      let raw = '';
      sock.on('data', (chunk) => { raw += chunk.toString('utf8'); });
      sock.on('end', () => {
        if (!raw) return finish({});
        let registrar = '';
        let created = '';
        let expires = '';
        const nameservers = [];
        let inReg = false;
        let inNs = false;
        for (const line of raw.split(/\r?\n/)) {
          const s = line.trim();
          const low = s.toLowerCase();
          if (!s) {
            inReg = false;
            inNs = false;
            continue;
          }
          if (low === 'registrar') { inReg = true; inNs = false; continue; }
          if (low === 'nameservers') { inNs = true; inReg = false; continue; }
          if (inReg && !registrar) {
            const m = s.match(/(?:organization|name)\s*:\s*(.+)/i);
            if (m) registrar = m[1].trim();
          } else if (inNs && !s.includes(':') && s.includes('.')) {
            nameservers.push(s.toLowerCase());
          }
          if (!registrar) {
            const m = s.match(/registrar\s*:\s*(.+)/i);
            if (m) registrar = m[1].trim();
          }
          if (!created) {
            const m = s.match(/(?:created|creation date)\s*:\s*(\d{4}-\d{2}-\d{2})/i);
            if (m) created = m[1];
          }
          if (!expires) {
            const m = s.match(/(?:expire date|registry expiry date|registrar registration expiration date)\s*:\s*(\d{4}-\d{2}-\d{2})/i);
            if (m) expires = m[1];
          }
          const mNs = s.match(/name server\s*:\s*(\S+)/i);
          if (mNs) {
            const nsVal = mNs[1].trim().toLowerCase();
            if (!nameservers.includes(nsVal)) nameservers.push(nsVal);
          }
        }
        finish({ registrar, nameservers: nameservers.slice(0, 6), created_date: created, expires_date: expires });
      });
      sock.on('error', () => finish({}));
      sock.on('timeout', () => {
        sock.destroy();
        finish({});
      });
    } catch {
      finish({});
    }
  });
}

async function lookupIpProvider(ip) {
  if (!ip) return {};
  try {
    const resp = await fetchWithTimeout(`https://ipwho.is/${ip}`, {}, 5000);
    if (!resp.ok) return {};
    const data = await resp.json();
    if (data.success === false) return {};
    const conn = data.connection || {};
    return {
      hosting_provider: conn.org || conn.isp || '',
      isp: conn.isp || '',
      asn: conn.asn ? `AS${conn.asn}` : '',
      server_country: data.country || ''
    };
  } catch {
    return {};
  }
}

export async function analyzeWhoisHosting(urlOrDomain, headers = null) {
  const domain = extractRegistrableDomain(urlOrDomain);
  if (!domain) return { error: 'Dominio non valido' };

  let lookupHost = domain;
  try {
    if (String(urlOrDomain).includes('://')) {
      lookupHost = new URL(urlOrDomain).hostname || domain;
    }
  } catch {}

  const [ip, rdap, p43, probedHeaders] = await Promise.all([
    dns.lookup(lookupHost).then(r => r.address).catch(() => ''),
    lookupRdap(domain),
    lookupWhoisPort43(domain),
    headers
      ? Promise.resolve(headers)
      : (async () => {
          for (const scheme of ['https', 'http']) {
            for (const hdrs of [CLEAN_HEADERS, BROWSER_HEADERS]) {
              try {
                const r = await fetchWithTimeout(`${scheme}://${lookupHost}`, { headers: hdrs, redirect: 'follow' }, 5000);
                return Object.fromEntries(r.headers.entries());
              } catch {}
            }
          }
          return {};
        })()
  ]);

  const osInfo = detectServerOs(probedHeaders);
  const ipInfo = await lookupIpProvider(ip);

  const registrar = rdap.registrar || p43.registrar || '';
  const nameservers = rdap.nameservers?.length ? rdap.nameservers : (p43.nameservers || []);
  const createdDate = rdap.created_date || p43.created_date || '';
  const expiresDate = rdap.expires_date || p43.expires_date || '';

  return {
    domain,
    ip: ip || 'Non risolto',
    hosting_provider: ipInfo.hosting_provider || registrar || 'Non rilevato',
    isp: ipInfo.isp || '',
    asn: ipInfo.asn || '',
    server_country: ipInfo.server_country || '',
    registrar: registrar || 'Non disponibile',
    nameservers,
    created_date: createdDate,
    expires_date: expiresDate,
    server_os: osInfo.server_os,
    web_server: osInfo.web_server,
    powered_by: osInfo.powered_by
  };
}

// 8. OPENCORPORATES ENRICHMENT
export async function enrichCompanyOpenCorporates(companyName) {
  if (!companyName || companyName.length < 3) return {};
  try {
    const clean = companyName.split(/\s[-–]\s|\bvia\b|\bviale\b|\bpiazza\b/i)[0].trim();
    const url = `https://api.opencorporates.com/v0.4/companies/search?q=${encodeURIComponent(clean)}&jurisdiction_code=it&per_page=5`;
    const resp = await fetchWithTimeout(url, { headers: { 'User-Agent': 'LeadWebAnalyzer/1.0', Accept: 'application/json' } }, 7000);
    if (!resp.ok) return {};
    const data = await resp.json();
    const companies = data?.results?.companies || [];
    if (!companies.length) return {};

    const stops = new Set(['di', 'del', 'della', 'dei', 'degli', 'il', 'la', 'le', 'lo', 'e', 'it']);
    const tokenize = (s) => new Set(String(s || '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(w => w && !stops.has(w)));
    const qWords = tokenize(clean);

    let best = null;
    let bestScore = 0;
    for (const item of companies) {
      const c = item.company || {};
      const cWords = tokenize(c.name);
      let overlap = 0;
      for (const w of qWords) if (cWords.has(w)) overlap++;
      if (overlap > bestScore) {
        bestScore = overlap;
        best = c;
      }
    }
    if (!best || bestScore === 0) return {};

    const yearMatch = String(best.incorporation_date || '').match(/\b(19|20)\d{2}\b/);
    return {
      opencorp_name: best.name || '',
      opencorp_number: best.company_number || '',
      opencorp_url: best.opencorporates_url || '',
      legal_form: best.company_type || '',
      founded_year: yearMatch ? parseInt(yearMatch[0], 10) : null,
      company_status: best.inactive ? 'Inattiva / Cessata' : 'Attiva'
    };
  } catch {
    return {};
  }
}

// MAIN ORCHESTRATOR: auditWebsite
export async function auditWebsite(url, { includeWhois = false } = {}) {
  const targetUrl = normalizeUrl(url);
  const audit = {
    url_input: url || '',
    url_final: '',
    page_title: '',
    reachable: false,
    http_status: null,
    load_time_ms: null,
    error: null,
    normativa: { grade: 'nd', score: 0, summary: '', details: {}, issues: [] },
    cms: { grade: 'nd', score: 0, summary: '', details: {}, issues: [] },
    responsive: { grade: 'nd', score: 0, summary: '', details: {}, issues: [] },
    aggiornamento: { grade: 'nd', score: 0, summary: '', details: {}, issues: [] },
    contacts: { emails: [], phones: [], socials: {} },
    whois: {},
    opportunity_score: 0,
    opportunity_label: 'Da verificare',
    sales_pitch_points: []
  };

  if (!targetUrl) {
    audit.error = 'Nessun sito web presente';
    audit.opportunity_score = 100;
    audit.opportunity_label = 'Alta (Senza sito web)';
    audit.normativa = { grade: 'rosso', score: 0, summary: 'Sito assente', details: {}, issues: ['Nessun sito web proprietario'] };
    audit.cms = { grade: 'nd', score: 0, summary: 'Assente', details: { detected_cms: 'Nessun sito' }, issues: [] };
    audit.responsive = { grade: 'rosso', score: 0, summary: 'Sito assente', details: {}, issues: ['Nessun sito web proprietario'] };
    audit.aggiornamento = { grade: 'rosso', score: 0, summary: 'Sito assente', details: {}, issues: ['Nessun sito web proprietario'] };
    audit.sales_pitch_points = [
      "L'attività non risulta avere un sito web proprietario.",
      'Opportunità immediata: proporre realizzazione sito web aziendale a norma GDPR e mobile-first.'
    ];
    return audit;
  }

  const socialPlat = detectSocialPlatform(targetUrl);
  if (socialPlat) {
    audit.reachable = false;
    audit.opportunity_score = 100;
    audit.opportunity_label = 'Alta (Solo pagina social)';
    audit.contacts.socials = { [socialPlat]: targetUrl };
    if (socialPlat === 'linktree') {
      const bioHarvest = await harvestEmailsForWebsite({ url: targetUrl, deep: false }).catch(() => null);
      if (bioHarvest?.emails?.length) {
        audit.contacts.emails = bioHarvest.emails;
        audit.contacts.pecEmails = bioHarvest.pecEmails || [];
        audit.contacts.emailSources = bioHarvest.emailSources || {};
      }
    }
    audit.normativa = { grade: 'rosso', score: 0, summary: 'Sito assente (solo social)', details: {}, issues: ['Nessun sito web proprietario'] };
    audit.cms = { grade: 'nd', score: 0, summary: 'Solo social', details: { detected_cms: 'Nessun sito' }, issues: [] };
    audit.responsive = { grade: 'rosso', score: 0, summary: 'Sito assente (solo social)', details: {}, issues: ['Nessun sito web proprietario'] };
    audit.aggiornamento = { grade: 'rosso', score: 0, summary: 'Sito assente (solo social)', details: {}, issues: ['Nessun sito web proprietario'] };
    audit.sales_pitch_points = [
      `L'azienda utilizza solo una pagina ${socialPlat} (${targetUrl}) al posto di un sito web.`,
      'Opportunità immediata: proporre un sito web aziendale proprietario a norma GDPR.'
    ];
    return audit;
  }

  const startMs = Date.now();
  const fetched = await resilientFetchHtml(targetUrl);
  const html = fetched.html || '';
  const headers = fetched.headers || {};
  const finalUrl = fetched.finalUrl || targetUrl;

  audit.http_status = fetched.status;
  audit.url_final = finalUrl;
  audit.reachable = Boolean(fetched.ok && html);
  if (!audit.reachable) {
    audit.error = fetched.error || 'Connessione fallita';
  }

  audit.load_time_ms = Date.now() - startMs;

  if (!audit.reachable || !html) {
    audit.normativa = { grade: 'rosso', score: 0, summary: 'Sito non raggiungibile', details: {}, issues: ['Sito non raggiungibile'] };
    audit.cms = { grade: 'nd', score: 0, summary: 'N/D', details: { detected_cms: 'N/D' }, issues: [] };
    audit.responsive = { grade: 'rosso', score: 0, summary: 'Sito non raggiungibile', details: {}, issues: ['Sito non raggiungibile'] };
    audit.aggiornamento = { grade: 'rosso', score: 0, summary: 'Sito non raggiungibile', details: {}, issues: ['Sito non raggiungibile'] };
    Object.assign(audit, computeOpportunity(audit));
    return audit;
  }

  audit.page_title = extractTitle(html);
  audit.site_name = extractMetaProperty(html, 'og:site_name') || extractMetaProperty(html, 'application-name') || '';
  const anchors = extractAnchorTags(html);
  const pageText = stripTags(html);
  const footerText = extractFooterText(html, pageText);

  let hostname = '';
  let isHttps = false;
  try {
    const parsed = new URL(finalUrl);
    hostname = parsed.hostname;
    isHttps = parsed.protocol === 'https:';
  } catch {}

  const [sslInfo, sitemapYear, whoisData, harvestedEmails] = await Promise.all([
    isHttps && hostname ? checkSslExpiry(hostname) : Promise.resolve({}),
    fetchSitemapLatestYear(finalUrl),
    includeWhois ? analyzeWhoisHosting(finalUrl, headers).catch(() => ({})) : Promise.resolve({}),
    harvestEmailsForWebsite({ url: finalUrl, html, anchors, finalUrl, deep: false }).catch(() => null)
  ]);

  audit.normativa = analyzeNormativa({
    finalUrl,
    html,
    anchors,
    pageText,
    footerText,
    sslValid: sslInfo?.ssl_valid
  });
  audit.cms = analyzeCms({ html, headers });
  audit.responsive = analyzeResponsive({ html });
  audit.aggiornamento = analyzeAggiornamento({
    finalUrl,
    html,
    headers,
    pageText,
    footerText,
    sitemapYear,
    sslInfo
  });
  const baseContacts = extractContacts({ anchors, pageText, html, finalUrl });
  audit.contacts = {
    ...baseContacts,
    emails: harvestedEmails?.emails?.length ? harvestedEmails.emails : baseContacts.emails,
    pecEmails: harvestedEmails?.pecEmails?.length ? harvestedEmails.pecEmails : (baseContacts.pecEmails || []),
    emailSources: harvestedEmails?.emailSources && Object.keys(harvestedEmails.emailSources).length
      ? harvestedEmails.emailSources
      : (baseContacts.emailSources || {})
  };
  audit.whois = whoisData || {};

  Object.assign(audit, computeOpportunity(audit));
  return audit;
}

/**
 * Converte automaticamente un LwaLead analizzato in un payload pronto per il modello Opportunity di GestionAle!
 */
export function mapLwaLeadToOpportunity(lead, { brand = 'ShinyUp', spottedById = null } = {}) {
  let audit = {};
  let level2 = {};
  try { audit = lead.auditJson ? JSON.parse(lead.auditJson) : {}; } catch {}
  try { level2 = lead.level2Json ? JSON.parse(lead.level2Json) : {}; } catch {}

  const flags = new Set();
  const services = new Set();

  if (!lead.website) {
    flags.add('SITO_ASSENTE');
    services.add('Sito Web / Restyling');
  } else if (!lead.reachable) {
    flags.add('SITO_MALE');
    services.add('Sito Web / Restyling');
  }

  const norm = audit.normativa || {};
  if (norm.details?.https === false || norm.details?.ssl_valid === false) {
    flags.add('NO_HTTPS');
    services.add('Sito Web / Restyling');
  }
  if (norm.grade === 'rosso' || norm.grade === 'giallo' || norm.details?.cookie_banner === false || norm.details?.privacy_policy === false || norm.details?.partita_iva_footer === false) {
    flags.add('NON_A_NORMA');
    services.add('Adeguamento GDPR & Cookie');
  }

  const resp = audit.responsive || {};
  if (resp.grade === 'rosso' || resp.grade === 'giallo') {
    flags.add('SITO_MALE');
    services.add('Sito Web / Restyling');
  }

  const agg = audit.aggiornamento || {};
  if (agg.grade === 'rosso' || agg.grade === 'giallo') {
    flags.add('SITO_VECCHIO');
    services.add('Sito Web / Restyling');
  }

  const cms = audit.cms || {};
  const techs = cms.details?.technologies || [];
  if (lead.reachable && !techs.includes('Google Analytics / GTM')) {
    flags.add('SEO_DEBOLE');
    services.add('SEO & Google Business');
  }
  if (lead.reachable && !techs.includes('Meta Pixel')) {
    flags.add('NO_ADV');
    services.add('Campagne ADV (Meta/Google)');
  }

  const socials = audit.contacts?.socials || {};
  if (!socials.instagram && !socials.facebook) {
    flags.add('NO_SOCIAL');
    services.add('Gestione Social');
  }

  const designRating = lead.designRating || 'NONE';
  if (designRating === 'BRUTTO' || designRating === 'DATATO') {
    flags.add('DESIGN_BRUTTO');
    services.add('Sito Web / Restyling');
  }

  const techHealth =
    typeof lead.technicalScore === 'number' && lead.technicalScore > 0
      ? lead.technicalScore
      : (lead.reachable ? Math.max(0, 100 - (audit.opportunity_score || lead.opportunityScore || 0)) : 0);

  const computed = computeGlobalOpportunityScore({
    technicalScore: techHealth,
    designRating,
    reachable: Boolean(lead.reachable),
    hasWebsite: Boolean(lead.website)
  });

  const finalOppScore = computed.opportunityScore;
  const priority =
    finalOppScore >= 55 ? 'ALTA' : finalOppScore >= 30 ? 'MEDIA' : 'BASSA';

  const pitchPoints = [...(audit.sales_pitch_points || [])];
  if (designRating === 'BRUTTO') {
    pitchPoints.unshift('[Design / Estetica] Aspetto grafico giudicato Brutto / Obsoleto nonostante la base tecnica: forte leva commerciale per proporre un restyling moderno.');
  } else if (designRating === 'DATATO') {
    pitchPoints.unshift('[Design / Estetica] Design grafico datato e migliorabile: ottima leva per proporre un nuovo sito moderno e ad alta conversione.');
  }

  const whois = level2.whois || audit.whois || {};
  const designMeta = DESIGN_RATING_META[designRating] || DESIGN_RATING_META.NONE;
  const notesLines = [
    `🔬 Analisi Web Automatica (LWA) — Opportunità Globale: ${finalOppScore}/100 (${computed.opportunityLabel}) · Qualità Sito: ${computed.siteQualityScore}/100`,
    `• Salute Tecnica (4 pilastri): ${techHealth}/100 | Valutazione Design/Estetica: ${designMeta.label}`,
    `• Normativa GDPR: ${lead.normativaGrade.toUpperCase()} (${lead.normativaScore}/100) — ${norm.summary || ''}`,
    `• CMS / Stack: ${lead.cmsSummary || 'N/D'}`,
    `• Responsive Mobile: ${lead.responsiveGrade.toUpperCase()} (${lead.responsiveScore}/100) — ${resp.summary || ''}`,
    `• Aggiornamento: ${lead.aggiornamentoGrade.toUpperCase()} (${lead.aggiornamentoScore}/100) — ${agg.summary || ''}`,
    whois.hosting_provider ? `• Hosting / Registrar: ${whois.hosting_provider}${whois.registrar ? ` / ${whois.registrar}` : ''}` : '',
    lead.rating ? `• Google Maps: ⭐ ${lead.rating} (${lead.ratingCount || 0} recensioni)` : '',
    pitchPoints.length ? `\n💡 Leve Commerciali per la chiamata:\n- ${pitchPoints.join('\n- ')}` : ''
  ].filter(Boolean);

  return {
    businessName: deriveBrandNameFromAudit({
      businessName: GENERIC_TITLE_WORDS.has(String(lead.name || '').trim().toLowerCase()) ? '' : lead.name,
      siteName: audit.site_name,
      pageTitle: audit.page_title,
      url: lead.website
    }),
    sector: lead.category || null,
    city: [lead.city, lead.province].filter(Boolean).join(' ') || lead.region || null,
    website: lead.website || null,
    instagram: socials.instagram || null,
    facebook: socials.facebook || null,
    contactName: null,
    email: audit.contacts?.emails?.[0] || null,
    phone: lead.phone || audit.contacts?.phones?.[0] || null,
    brand,
    priority,
    status: 'DA_CONTATTARE',
    flags: Array.from(flags),
    services: Array.from(services),
    designRating,
    technicalScore: techHealth,
    opportunityScore: finalOppScore,
    notes: notesLines.join('\n'),
    spottedById
  };
}
