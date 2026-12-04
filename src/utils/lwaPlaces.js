import { detectSocialPlatform } from './lwaAnalyzer.js';

export const ITALIAN_REGIONS = [
  'Abruzzo',
  'Basilicata',
  'Calabria',
  'Campania',
  'Emilia-Romagna',
  'Friuli-Venezia Giulia',
  'Lazio',
  'Liguria',
  'Lombardia',
  'Marche',
  'Molise',
  'Piemonte',
  'Puglia',
  'Sardegna',
  'Sicilia',
  'Toscana',
  'Trentino-Alto Adige',
  'Umbria',
  "Valle d'Aosta",
  'Veneto'
];

export const FALLBACK_REGION_CAPS = {
  Abruzzo: ['67100', '65121', '66100', '64100'],
  Basilicata: ['85100', '75100'],
  Calabria: ['88100', '87100', '89125', '88900', '89900'],
  Campania: ['80121', '84121', '81100', '83100', '82100'],
  'Emilia-Romagna': ['40121', '41121', '43121', '42121', '47921', '48121', '44121', '29121', '47121'],
  'Friuli-Venezia Giulia': ['34121', '33100', '33170', '34170'],
  Lazio: ['00184', '00144', '04100', '03100', '01100', '02100'],
  Liguria: ['16121', '19121', '17100', '18100'],
  Lombardia: ['20121', '24121', '25121', '22100', '21100', '27100', '26100', '46100', '20900', '26900'],
  Marche: ['60121', '61121', '62100', '63100', '63900'],
  Molise: ['86100', '86170'],
  Piemonte: ['10121', '28100', '15121', '12100', '14100', '13900', '13100', '28921'],
  Puglia: ['70121', '73100', '74121', '71121', '72100', '76121'],
  Sardegna: ['09124', '07100', '08100', '09170'],
  Sicilia: ['90133', '95124', '98122', '96100', '97100', '91100', '92100', '93100', '94100'],
  Toscana: ['50122', '56121', '53100', '51100', '57121', '55100', '52100', '58100', '59100', '54100'],
  'Trentino-Alto Adige': ['38122', '39100'],
  Umbria: ['06121', '05100'],
  "Valle d'Aosta": ['11100'],
  Veneto: ['30121', '37121', '35121', '36100', '31100', '45100', '32100']
};

const PLACES_TEXT_SEARCH_URL = 'https://places.googleapis.com/v1/places:searchText';
const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.addressComponents',
  'places.location',
  'places.nationalPhoneNumber',
  'places.internationalPhoneNumber',
  'places.websiteUri',
  'places.googleMapsUri',
  'places.businessStatus',
  'places.primaryType',
  'places.primaryTypeDisplayName',
  'places.rating',
  'places.userRatingCount',
  'nextPageToken'
].join(',');

const GEO_RESOLVE_FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.addressComponents',
  'places.location',
  'places.viewport',
  'places.types'
].join(',');

export function parseCapsInput(capsText) {
  if (!capsText) return [];
  const matches = String(capsText).match(/\b\d{5}\b/g) || [];
  return Array.from(new Set(matches));
}

function normalizeGeoString(str = '') {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\/.*$/, '') // es. "Trentino-Alto Adige/Südtirol" -> "trentino-alto adige"
    .replace(/[^a-z0-9]/g, '');
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = d => (d * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildBoundingRectangle(center, radiusKm, viewport = null) {
  const dLat = radiusKm / 111.32;
  const cosLat = Math.max(0.2, Math.cos((center.lat * Math.PI) / 180));
  const dLng = radiusKm / (111.32 * cosLat);

  let lowLat = center.lat - dLat;
  let highLat = center.lat + dLat;
  let lowLng = center.lng - dLng;
  let highLng = center.lng + dLng;

  // Se Google restituisce una viewport sensata (non l'intera Italia), uniscila per coprire tutto il comune/CAP
  if (
    viewport?.low &&
    viewport?.high &&
    typeof viewport.low.latitude === 'number' &&
    typeof viewport.high.latitude === 'number'
  ) {
    const latSpan = Math.abs(viewport.high.latitude - viewport.low.latitude);
    const lngSpan = Math.abs(viewport.high.longitude - viewport.low.longitude);
    if (latSpan > 0 && latSpan < 0.8 && lngSpan > 0 && lngSpan < 1.0) {
      lowLat = Math.min(lowLat, viewport.low.latitude);
      highLat = Math.max(highLat, viewport.high.latitude);
      lowLng = Math.min(lowLng, viewport.low.longitude);
      highLng = Math.max(highLng, viewport.high.longitude);
    }
  }

  return {
    low: {
      latitude: Math.max(-85, Math.min(85, lowLat)),
      longitude: Math.max(-180, Math.min(180, lowLng))
    },
    high: {
      latitude: Math.max(-85, Math.min(85, highLat)),
      longitude: Math.max(-180, Math.min(180, highLng))
    }
  };
}

function extractAddressParts(components = [], formattedAddress = '') {
  let cap = '';
  let city = '';
  let province = '';
  let region = '';
  for (const comp of components) {
    const types = comp.types || [];
    const longText = comp.longText || '';
    const shortText = comp.shortText || '';
    if (types.includes('postal_code') && !cap) cap = longText || shortText;
    else if (types.includes('locality') && !city) city = longText;
    else if (types.includes('administrative_area_level_3') && !city) city = longText;
    else if (types.includes('administrative_area_level_2') && !province) province = shortText || longText;
    else if (types.includes('administrative_area_level_1') && !region) region = longText;
  }
  if (!cap && formattedAddress) {
    const m = String(formattedAddress).match(/\b(\d{5})\b/);
    if (m) cap = m[1];
  }
  return { cap, city, province, region };
}

/**
 * Risolve le coordinate esatte (lat/lng, viewport, comune, provincia, regione)
 * di un CAP o di una Città italiana prima di lanciare la ricerca attività.
 * Questo impedisce a Google Places di "riempire" i risultati mancanti con il centro Italia (Roma 00xxx).
 */
async function resolveTargetLocation({ apiKey, target }) {
  const queryParts = [];
  if (target.cap) queryParts.push(target.cap);
  if (target.city) queryParts.push(target.city);
  if (target.region) queryParts.push(target.region);
  queryParts.push('Italia');
  const textQuery = queryParts.filter(Boolean).join(' ');

  try {
    const resp = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': GEO_RESOLVE_FIELD_MASK
      },
      body: JSON.stringify({
        textQuery,
        languageCode: 'it',
        regionCode: 'IT',
        pageSize: 5
      })
    });
    if (!resp.ok) return null;
    const data = await resp.json();
    const candidates = (data.places || []).filter(
      p => typeof p?.location?.latitude === 'number' && typeof p?.location?.longitude === 'number'
    );
    if (!candidates.length) return null;

    const normRegion = normalizeGeoString(target.region);
    const normCity = normalizeGeoString(target.city);

    let best = null;
    if (target.cap) {
      best =
        candidates.find(p => {
          const parts = extractAddressParts(p.addressComponents, p.formattedAddress);
          return (p.types || []).includes('postal_code') && parts.cap === target.cap;
        }) ||
        candidates.find(p => {
          const parts = extractAddressParts(p.addressComponents, p.formattedAddress);
          return parts.cap === target.cap;
        }) ||
        candidates.find(p => {
          const parts = extractAddressParts(p.addressComponents, p.formattedAddress);
          return parts.cap && parts.cap.slice(0, 3) === target.cap.slice(0, 3);
        });
    } else if (target.city) {
      best =
        candidates.find(p => {
          const parts = extractAddressParts(p.addressComponents, p.formattedAddress);
          const isLocality =
            (p.types || []).includes('locality') || (p.types || []).includes('administrative_area_level_3');
          const regionOk = !normRegion || normalizeGeoString(parts.region) === normRegion;
          return isLocality && regionOk;
        }) ||
        candidates.find(p => {
          const parts = extractAddressParts(p.addressComponents, p.formattedAddress);
          const regionOk = !normRegion || normalizeGeoString(parts.region) === normRegion;
          return normalizeGeoString(parts.city).includes(normCity) && regionOk;
        }) ||
        candidates[0];
    }

    if (!best) return null;
    const parts = extractAddressParts(best.addressComponents, best.formattedAddress);
    return {
      center: {
        lat: best.location.latitude,
        lng: best.location.longitude
      },
      viewport: best.viewport || null,
      city: parts.city || target.city || '',
      province: parts.province || '',
      region: parts.region || target.region || '',
      cap: parts.cap || target.cap || ''
    };
  } catch {
    return null;
  }
}

async function searchPlacesForTarget({
  apiKey,
  categoryQuery,
  displayCategoryLabel,
  googleType = null,
  strictCategory = false,
  strictCapFilter = false,
  target,
  maxPerTarget = 20
}) {
  // Arricchisci la query testuale con il comune/provincia reale del CAP (es. "Pizzeria 31031 Caerano di San Marco TV Italia")
  const suffixTokens = [];
  const pushUnique = val => {
    const clean = String(val || '').trim();
    if (!clean) return;
    if (!suffixTokens.some(t => t.toLowerCase() === clean.toLowerCase())) {
      suffixTokens.push(clean);
    }
  };

  if (target.cap) pushUnique(target.cap);
  if (target.resolved?.city) pushUnique(target.resolved.city);
  else if (target.city) pushUnique(target.city);
  if (target.resolved?.province) pushUnique(target.resolved.province);
  if (target.resolved?.region) pushUnique(target.resolved.region);
  else if (target.region) pushUnique(target.region);

  const textQuery = `${categoryQuery} ${suffixTokens.join(' ')} Italia`.replace(/\s+/g, ' ').trim();

  // Bounding box geografico RIGIDO per impedire risultati fuori zona (es. Roma 00xxx)
  let locationRestriction = null;
  if (target.resolved?.center) {
    const radiusKm = target.cap ? (strictCapFilter ? 9 : 18) : 22;
    locationRestriction = {
      rectangle: buildBoundingRectangle(target.resolved.center, radiusKm, target.resolved.viewport)
    };
  }

  const collected = [];
  let pageToken = null;
  let useGoogleType = Boolean(googleType);

  while (collected.length < maxPerTarget) {
    const payload = {
      textQuery,
      languageCode: 'it',
      regionCode: 'IT',
      pageSize: Math.min(20, maxPerTarget - collected.length)
    };
    if (locationRestriction) {
      payload.locationRestriction = locationRestriction;
    }
    if (useGoogleType && googleType) {
      payload.includedType = googleType;
      if (strictCategory) {
        payload.strictTypeFiltering = true;
      }
    }
    if (pageToken) payload.pageToken = pageToken;

    let resp = await fetch(PLACES_TEXT_SEARCH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK
      },
      body: JSON.stringify(payload)
    });

    // Fallback automatico: se Google Places rifiuta includedType (400), riprova pulito via textQuery GMB!
    if (!resp.ok && resp.status === 400 && useGoogleType) {
      useGoogleType = false;
      delete payload.includedType;
      delete payload.strictTypeFiltering;
      resp = await fetch(PLACES_TEXT_SEARCH_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': FIELD_MASK
        },
        body: JSON.stringify(payload)
      });
    }

    if (!resp.ok) {
      let msg = await resp.text();
      try {
        const j = JSON.parse(msg);
        msg = j?.error?.message || msg;
      } catch {}
      throw new Error(`Errore Google Places API (${resp.status}): ${msg}`);
    }

    const data = await resp.json();
    const places = data.places || [];
    if (!places.length) break;

    for (const p of places) {
      if (p.businessStatus === 'CLOSED_PERMANENTLY') continue;
      const parts = extractAddressParts(p.addressComponents, p.formattedAddress);
      const rawWebsite = String(p.websiteUri || '').trim();
      const socialPlatform = detectSocialPlatform(rawWebsite);

      collected.push({
        placeId: p.id || '',
        name: p.displayName?.text || String(p.displayName || 'Senza nome'),
        // Categoria ufficiale Google Business Profile restituita da Google (con fallback alla categoria GMB cercata)
        category: p.primaryTypeDisplayName?.text || displayCategoryLabel || categoryQuery,
        primaryType: p.primaryType || '',
        address: p.formattedAddress || '',
        // Mai forzare target.cap / target.region se Google non li ha restituiti: preserva sempre i dati geografici reali!
        cap: parts.cap || '',
        city: parts.city || '',
        province: parts.province || '',
        region: parts.region || '',
        phone: p.nationalPhoneNumber || p.internationalPhoneNumber || '',
        website: socialPlatform ? rawWebsite : rawWebsite, // Manteniamo anche il link social così l'audit lo rileva come "Solo pagina social" (100/100)!
        googleMapsUrl: p.googleMapsUri || '',
        rating: typeof p.rating === 'number' ? p.rating : null,
        ratingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null,
        _lat: typeof p.location?.latitude === 'number' ? p.location.latitude : null,
        _lng: typeof p.location?.longitude === 'number' ? p.location.longitude : null
      });
    }

    pageToken = data.nextPageToken;
    if (!pageToken) break;
  }

  return collected.slice(0, maxPerTarget);
}

export async function discoverBusinesses({
  apiKey,
  categoryQuery,
  googleType = null,
  strictCategory = false,
  region = '',
  capsText = '',
  city = '',
  strictCapFilter = false,
  excludeKeywords = '',
  companiesOnly = false,
  maxResults = 25
}) {
  if (!apiKey) {
    throw new Error('Chiave Google Places API mancante. Configurala nel pulsante "Impostazioni API".');
  }

  const caps = parseCapsInput(capsText);
  const cleanRegion = String(region || '').trim();
  const cleanCity = String(city || '').trim();
  const targets = [];

  if (caps.length > 0) {
    for (const cap of caps.slice(0, 12)) {
      targets.push({ cap, city: cleanCity, region: cleanRegion });
    }
  } else if (cleanCity) {
    targets.push({ city: cleanCity, region: cleanRegion });
  } else if (cleanRegion) {
    targets.push({ region: cleanRegion });
    const sampleCaps = FALLBACK_REGION_CAPS[cleanRegion] || [];
    for (const c of sampleCaps.slice(0, 4)) {
      targets.push({ cap: c, region: cleanRegion });
    }
  } else {
    throw new Error('Specifica almeno una Regione, una Città o uno o più CAP.');
  }

  // Pre-risolvi coordinate geografiche reali per tutti i target CAP o Città (in parallelo)
  await Promise.all(
    targets.map(async target => {
      if (target.cap || target.city) {
        target.resolved = await resolveTargetLocation({ apiKey, target });
      }
    })
  );

  let effectiveQuery = String(categoryQuery || '').trim();
  if (companiesOnly) {
    effectiveQuery = `${effectiveQuery} ("sede" OR "s.r.l." OR "s.p.a." OR "azienda")`;
  }

  const excluded = String(excludeKeywords || '')
    .split(',')
    .map(k => k.trim().toLowerCase())
    .filter(Boolean);
  const capSet = new Set(caps);
  const capFirstDigits = new Set(caps.map(c => c[0]));
  const requestedHasRomeCap = caps.some(c => c.startsWith('00'));
  const normRequestedRegion = normalizeGeoString(cleanRegion);

  const seen = new Set();
  const results = [];
  const perTarget = Math.max(10, Math.min(20, maxResults));

  for (const target of targets) {
    if (results.length >= maxResults) break;
    const batch = await searchPlacesForTarget({
      apiKey,
      categoryQuery: effectiveQuery,
      displayCategoryLabel: String(categoryQuery || '').trim(),
      googleType,
      strictCategory,
      strictCapFilter,
      target,
      maxPerTarget: perTarget
    });

    const targetCenter = target.resolved?.center || null;
    const normTargetRegion = normalizeGeoString(target.resolved?.region || cleanRegion);
    const maxDistKm = target.cap ? (strictCapFilter ? 15 : 30) : 45;

    for (const item of batch) {
      if (!item.placeId || seen.has(item.placeId)) continue;

      // 1) Filtro CAP esatto se richiesto dall'utente
      if (strictCapFilter && capSet.size > 0 && !capSet.has(item.cap)) continue;

      // 2) Guardia geografica per distanza reale (Haversine) dal centro del CAP/Città risolto
      let distKm = null;
      if (targetCenter && item._lat !== null && item._lng !== null) {
        distKm = haversineKm(targetCenter.lat, targetCenter.lng, item._lat, item._lng);
        if (distKm > maxDistKm) continue;
      }

      // 3) Guardia Regione esplicita selezionata dall'utente
      if (normRequestedRegion && item.region) {
        const normItemReg = normalizeGeoString(item.region);
        if (normItemReg && normItemReg !== normRequestedRegion) continue;
      }

      // 4) Guardia anti-Roma / fuori area quando si cercano CAP (anche senza strictCapFilter)
      if (caps.length > 0) {
        // Se la regione del risultato differisce da quella del CAP risolto ed è oltre 20 km (es. Roma/Lazio per un CAP del Veneto), scarta!
        if (normTargetRegion && item.region) {
          const normItemReg = normalizeGeoString(item.region);
          if (normItemReg && normItemReg !== normTargetRegion && (distKm === null || distKm > 20)) {
            continue;
          }
        }
        // Fallback di sicurezza nel caso raro in cui il geocoding del CAP non fosse riuscito
        if (!targetCenter && item.cap && /^\d{5}$/.test(item.cap)) {
          if (!requestedHasRomeCap && item.cap.startsWith('00')) continue;
          if (!capFirstDigits.has(item.cap[0])) continue;
        }
      }

      // 5) Esclusioni per parole chiave
      if (excluded.length > 0) {
        const hay = `${item.name} ${item.category}`.toLowerCase();
        if (excluded.some(ex => hay.includes(ex))) continue;
      }

      seen.add(item.placeId);
      const { _lat, _lng, ...cleanItem } = item;
      results.push(cleanItem);
      if (results.length >= maxResults) break;
    }
  }

  return results;
}
