import RAW_GMB_IT from './gmbCategoriesIt.json';

// Set verificato di tipi ufficiali Google Places API (New) Table A accettati da `includedType`
const PLACES_TABLE_A_TYPES = new Set([
  'accounting', 'art_gallery', 'auto_parts_store', 'bakery', 'bar', 'barber_shop',
  'beauty_salon', 'bed_and_breakfast', 'bicycle_store', 'book_store', 'butcher_shop',
  'cafe', 'campground', 'car_dealer', 'car_rental', 'car_repair', 'car_wash',
  'catering_service', 'chiropractor', 'clothing_store', 'consultant', 'dentist',
  'doctor', 'electrician', 'electronics_store', 'event_venue', 'farm', 'fitness_center',
  'florist', 'funeral_home', 'furniture_store', 'gas_station', 'gift_shop', 'golf_course',
  'gym', 'hair_salon', 'hardware_store', 'home_goods_store', 'home_improvement_store',
  'hospital', 'hostel', 'hotel', 'ice_cream_shop', 'insurance_agency', 'italian_restaurant',
  'jewelry_store', 'laundry', 'lawyer', 'liquor_store', 'locksmith', 'lodging', 'marina',
  'motel', 'moving_company', 'nail_salon', 'painter', 'pet_store', 'pharmacy',
  'physiotherapist', 'pizza_restaurant', 'plumber', 'preschool', 'real_estate_agency',
  'resort_hotel', 'restaurant', 'roofing_contractor', 'school', 'seafood_restaurant',
  'shoe_store', 'spa', 'sporting_goods_store', 'steak_house', 'storage', 'supermarket',
  'sushi_restaurant', 'travel_agency', 'veterinary_care', 'wedding_venue', 'winery'
]);

// Categorie più usate commercialmente (mostrate in cima quando il campo ricerca è vuoto)
const POPULAR_GCIDS = [
  'hotel', 'bed_and_breakfast', 'farmstay', 'resort_hotel',
  'restaurant', 'pizza_restaurant', 'winery', 'bakery', 'cafe', 'bar', 'ice_cream_shop',
  'shipyard', 'boat_dealer', 'boat_builder', 'marina', 'yacht_club', 'boat_rental_service',
  'beauty_salon', 'hair_salon', 'barber_shop', 'spa',
  'dentist', 'doctor', 'physiotherapist', 'pharmacy', 'veterinary_care', 'optician',
  'plumber', 'electrician', 'construction_company', 'carpenter', 'painter', 'locksmith',
  'car_dealer', 'car_repair', 'gas_station', 'fuel_supplier',
  'real_estate_agency', 'lawyer', 'accounting', 'architect', 'insurance_agency', 'travel_agency',
  'furniture_store', 'clothing_store', 'jewelry_store', 'florist', 'hardware_store',
  'gym', 'wedding_venue', 'photographer', 'caterer'
];

const POPULAR_RANK = new Map(POPULAR_GCIDS.map((id, idx) => [id, idx]));

// Sinonimi comuni in italiano per trovare subito la categoria GMB ufficiale anche usando parole quotidiane
const SYNONYM_KEYWORDS = {
  hotel: ['albergo', 'alberghi', 'hotellerie'],
  farmstay: ['agriturismo', 'agriturismi', 'fattoria'],
  shipyard: ['cantieri navali', 'nautica', 'refit', 'barche', 'yacht'],
  boat_dealer: ['nautica', 'rivenditore barche', 'yacht'],
  boat_builder: ['costruttore barche', 'nautica', 'cantieri'],
  boat_rental_service: ['charter', 'noleggio barche', 'gommoni'],
  marina: ['porto turistico', 'ormeggio', 'nautica'],
  winery: ['cantina', 'cantine', 'azienda vinicola', 'vino', 'vini'],
  car_repair: ['meccanico', 'officina meccanica', 'autofficina'],
  car_dealer: ['concessionaria auto', 'rivenditore auto', 'automobili'],
  gas_station: ['benzinaio', 'carburanti', 'stazione di servizio'],
  fuel_supplier: ['carburanti', 'gasolio', 'petroli'],
  hair_salon: ['parrucchiere', 'parrucchieri', 'salone capelli'],
  beauty_salon: ['estetista', 'centro estetico', 'estetica'],
  dentist: ['studio dentistico', 'odontoiatra', 'clinica dentale'],
  plumber: ['idraulici', 'termoidraulica', 'caldaie'],
  electrician: ['elettricisti', 'impianti elettrici'],
  construction_company: ['impresa edile', 'edilizia', 'costruzioni', 'ristrutturazioni'],
  real_estate_agency: ['immobiliare', 'immobili', 'case'],
  accounting: ['commercialista', 'studio contabile', 'fiscale'],
  lawyer: ['studio legale', 'avvocati'],
  furniture_store: ['mobili', 'arredamento', 'cucine', 'divani'],
  wedding_venue: ['matrimoni', 'villa matrimoni', 'ricevimenti']
};

function stripAccents(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

// Catalogo completo di tutte le 3.979 categorie ufficiali Google Business Profile (Italia / Italiano)
export const GMB_CATEGORIES = RAW_GMB_IT.map(([gcid, label]) => ({
  gcid,
  label,
  labelNorm: stripAccents(label),
  googleType: PLACES_TABLE_A_TYPES.has(gcid) ? gcid : null,
  popularRank: POPULAR_RANK.has(gcid) ? POPULAR_RANK.get(gcid) : 9999,
  keywords: SYNONYM_KEYWORDS[gcid] || []
}));

export const GMB_TOTAL_COUNT = GMB_CATEGORIES.length;

export const POPULAR_GMB_LABELS = GMB_CATEGORIES
  .filter(c => c.popularRank < 9999)
  .sort((a, b) => a.popularRank - b.popularRank)
  .map(c => c.label);

const BY_LABEL_NORM = new Map();
const BY_GCID = new Map();
for (const c of GMB_CATEGORIES) {
  if (!BY_LABEL_NORM.has(c.labelNorm)) BY_LABEL_NORM.set(c.labelNorm, c);
  if (!BY_GCID.has(c.gcid)) BY_GCID.set(c.gcid, c);
}

export function findGmbCategory(input) {
  const norm = stripAccents(String(input || '').trim());
  if (!norm) return null;
  return BY_LABEL_NORM.get(norm) || BY_GCID.get(norm) || null;
}

export function searchGmbCategories(query, limit = 25) {
  const q = stripAccents(String(query || '').trim());
  if (!q) {
    return GMB_CATEGORIES
      .filter(c => c.popularRank < 9999)
      .sort((a, b) => a.popularRank - b.popularRank)
      .slice(0, limit);
  }

  const tokens = q.split(/\s+/).filter(Boolean);
  const scored = [];

  for (const cat of GMB_CATEGORIES) {
    let score = 0;
    if (cat.labelNorm === q || cat.gcid === q) {
      score = 200;
    } else if (cat.labelNorm.startsWith(q)) {
      score = 140;
    } else if (cat.labelNorm.includes(q)) {
      score = 100;
    } else if (tokens.length > 1 && tokens.every(t => cat.labelNorm.includes(t))) {
      score = 85;
    } else if (cat.keywords.length > 0 && cat.keywords.some(k => k.includes(q) || q.includes(k))) {
      score = 75;
    } else if (cat.gcid.includes(q)) {
      score = 50;
    }

    if (score > 0) {
      // Leggero boost alle categorie più comuni a parità di match
      if (cat.popularRank < 9999) score += 12;
      scored.push({ cat, score });
    }
  }

  scored.sort(
    (a, b) =>
      b.score - a.score ||
      a.cat.label.length - b.cat.label.length ||
      a.cat.label.localeCompare(b.cat.label, 'it')
  );

  return scored.slice(0, limit).map(s => s.cat);
}
