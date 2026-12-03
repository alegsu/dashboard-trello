import { detectSocialPlatform } from './lwaAnalyzer';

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

export function parseCapsInput(capsText) {
  if (!capsText) return [];
  const matches = String(capsText).match(/\b\d{5}\b/g) || [];
  return Array.from(new Set(matches));
}

function extractAddressParts(components = []) {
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
  return { cap, city, province, region };
}

async function searchPlacesForTarget({
  apiKey,
  categoryQuery,
  displayCategoryLabel,
  googleType = null,
  strictCategory = false,
  target,
  maxPerTarget = 20
}) {
  const textQuery = `${categoryQuery} ${target.querySuffix || ''} Italia`.trim();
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
      const parts = extractAddressParts(p.addressComponents);
      const rawWebsite = String(p.websiteUri || '').trim();
      const socialPlatform = detectSocialPlatform(rawWebsite);

      collected.push({
        placeId: p.id || '',
        name: p.displayName?.text || String(p.displayName || 'Senza nome'),
        // Categoria ufficiale Google Business Profile restituita da Google (con fallback alla categoria GMB cercata)
        category: p.primaryTypeDisplayName?.text || displayCategoryLabel || categoryQuery,
        primaryType: p.primaryType || '',
        address: p.formattedAddress || '',
        cap: parts.cap || target.cap || '',
        city: parts.city || target.city || '',
        province: parts.province || '',
        region: parts.region || target.region || '',
        phone: p.nationalPhoneNumber || p.internationalPhoneNumber || '',
        website: socialPlatform ? rawWebsite : rawWebsite, // Manteniamo anche il link social così l'audit lo rileva come "Solo pagina social" (100/100)!
        googleMapsUrl: p.googleMapsUri || '',
        rating: typeof p.rating === 'number' ? p.rating : null,
        ratingCount: typeof p.userRatingCount === 'number' ? p.userRatingCount : null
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
  const targets = [];

  if (caps.length > 0) {
    for (const cap of caps.slice(0, 12)) {
      targets.push({ cap, region, querySuffix: `${cap} ${region}`.trim() });
    }
  } else if (city && city.trim()) {
    targets.push({ city: city.trim(), region, querySuffix: `${city.trim()} ${region}`.trim() });
  } else if (region && region.trim()) {
    targets.push({ region: region.trim(), querySuffix: region.trim() });
    const sampleCaps = FALLBACK_REGION_CAPS[region.trim()] || [];
    for (const c of sampleCaps.slice(0, 4)) {
      targets.push({ cap: c, region: region.trim(), querySuffix: `${c} ${region.trim()}` });
    }
  } else {
    throw new Error('Specifica almeno una Regione, una Città o uno o più CAP.');
  }

  let effectiveQuery = String(categoryQuery || '').trim();
  if (companiesOnly) {
    effectiveQuery = `${effectiveQuery} ("sede" OR "s.r.l." OR "s.p.a." OR "azienda")`;
  }

  const excluded = String(excludeKeywords || '')
    .split(',')
    .map(k => k.trim().toLowerCase())
    .filter(Boolean);
  const capSet = new Set(caps);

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
      target,
      maxPerTarget: perTarget
    });
    for (const item of batch) {
      if (!item.placeId || seen.has(item.placeId)) continue;
      if (strictCapFilter && capSet.size > 0 && !capSet.has(item.cap)) continue;
      if (excluded.length > 0) {
        const hay = `${item.name} ${item.category}`.toLowerCase();
        if (excluded.some(ex => hay.includes(ex))) continue;
      }
      seen.add(item.placeId);
      results.push(item);
      if (results.length >= maxResults) break;
    }
  }

  return results;
}
