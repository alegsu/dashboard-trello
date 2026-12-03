// Catalogo ufficiale categorie Google Business Profile (Google My Business) in Italiano
// con mappatura ai tipi ufficiali Google Places API (New) Table A (quando presente corrispondenza 1:1).

export const GMB_CATEGORY_GROUPS = [
  '🏨 Ospitalità & Turismo',
  '🍽️ Ristorazione & Food',
  '💅 Benessere & Estetica',
  '🩺 Salute & Medicina',
  '🔧 Artigiani, Casa & Edilizia',
  '🚗 Automotive & Nautica',
  '💼 Professionisti & B2B',
  '🛍️ Negozi & Retail',
  '🏋️ Sport, Eventi & Servizi'
];

export const GMB_CATEGORIES = [
  // Ospitalità & Turismo
  { label: 'Hotel', group: '🏨 Ospitalità & Turismo', googleType: 'hotel', keywords: ['albergo', 'alberghi', 'hotellerie'] },
  { label: 'Bed & Breakfast', group: '🏨 Ospitalità & Turismo', googleType: 'bed_and_breakfast', keywords: ['b&b', 'affittacamere', 'camere'] },
  { label: 'Agriturismo', group: '🏨 Ospitalità & Turismo', googleType: 'lodging', keywords: ['fattoria', 'campagna', 'vacanze'] },
  { label: 'Resort', group: '🏨 Ospitalità & Turismo', googleType: 'resort_hotel', keywords: ['villaggio turistico', 'spa hotel', 'luxury'] },
  { label: 'Casa vacanze', group: '🏨 Ospitalità & Turismo', googleType: 'lodging', keywords: ['appartamenti vacanza', 'residence', 'affitti brevi'] },
  { label: 'Campeggio', group: '🏨 Ospitalità & Turismo', googleType: 'campground', keywords: ['camping', 'glamping', 'area camper'] },
  { label: 'Ostello', group: '🏨 Ospitalità & Turismo', googleType: 'hostel', keywords: ['ostelli'] },
  { label: 'Motel', group: '🏨 Ospitalità & Turismo', googleType: 'motel', keywords: ['motel'] },
  { label: 'Agenzia di viaggi', group: '🏨 Ospitalità & Turismo', googleType: 'travel_agency', keywords: ['tour operator', 'viaggi', 'vacanze'] },
  { label: 'Stabilimento balneare', group: '🏨 Ospitalità & Turismo', googleType: null, keywords: ['bagno', 'lido', 'spiaggia'] },

  // Ristorazione & Food
  { label: 'Ristorante', group: '🍽️ Ristorazione & Food', googleType: 'restaurant', keywords: ['ristoranti', 'trattoria', 'osteria'] },
  { label: 'Ristorante italiano', group: '🍽️ Ristorazione & Food', googleType: 'italian_restaurant', keywords: ['trattoria', 'osteria', 'cucina tipica'] },
  { label: 'Pizzeria', group: '🍽️ Ristorazione & Food', googleType: 'pizza_restaurant', keywords: ['pizzerie', 'pizza', 'pizzeria al taglio'] },
  { label: 'Ristorante di pesce', group: '🍽️ Ristorazione & Food', googleType: 'seafood_restaurant', keywords: ['pesce', 'crudo', 'mare'] },
  { label: 'Braceria / Steakhouse', group: '🍽️ Ristorazione & Food', googleType: 'steak_house', keywords: ['carne', 'bistecca', 'griglieria'] },
  { label: 'Ristorante sushi', group: '🍽️ Ristorazione & Food', googleType: 'sushi_restaurant', keywords: ['sushi', 'giapponese', 'fusion'] },
  { label: 'Bar / Caffetteria', group: '🍽️ Ristorazione & Food', googleType: 'cafe', keywords: ['bar', 'caffè', 'caffetteria', 'bistrot'] },
  { label: 'Cocktail bar / Pub', group: '🍽️ Ristorazione & Food', googleType: 'bar', keywords: ['pub', 'birreria', 'enoteca', 'lounge'] },
  { label: 'Pasticceria', group: '🍽️ Ristorazione & Food', googleType: 'bakery', keywords: ['pasticcerie', 'dolci', 'torte', 'forno'] },
  { label: 'Panificio', group: '🍽️ Ristorazione & Food', googleType: 'bakery', keywords: ['forno', 'pane', 'panetteria'] },
  { label: 'Gelateria', group: '🍽️ Ristorazione & Food', googleType: 'ice_cream_shop', keywords: ['gelato', 'gelaterie'] },
  { label: 'Cantina / Azienda vinicola', group: '🍽️ Ristorazione & Food', googleType: 'winery', keywords: ['vini', 'vino', 'vigneto', 'degustazione'] },
  { label: 'Enoteca', group: '🍽️ Ristorazione & Food', googleType: 'liquor_store', keywords: ['vini', 'bottiglieria', 'wine shop'] },
  { label: 'Macelleria', group: '🍽️ Ristorazione & Food', googleType: 'butcher_shop', keywords: ['carne', 'salumeria', 'norcineria'] },
  { label: 'Gastronomia', group: '🍽️ Ristorazione & Food', googleType: null, keywords: ['rosticceria', 'alimentari', 'salumeria'] },
  { label: 'Supermercato / Alimentari', group: '🍽️ Ristorazione & Food', googleType: 'supermarket', keywords: ['market', 'spesa', 'alimentari'] },
  { label: 'Servizio catering', group: '🍽️ Ristorazione & Food', googleType: null, keywords: ['catering', 'banqueting', 'ricevimenti'] },
  { label: 'Azienda agricola', group: '🍽️ Ristorazione & Food', googleType: null, keywords: ['olio', 'frantoio', 'fattoria', 'bio', 'prodotti tipici'] },

  // Benessere & Estetica
  { label: 'Centro estetico', group: '💅 Benessere & Estetica', googleType: 'beauty_salon', keywords: ['estetista', 'estetica', 'beauty', 'epilazione', 'laser'] },
  { label: 'Parrucchiere', group: '💅 Benessere & Estetica', googleType: 'hair_salon', keywords: ['parrucchieri', 'salone', 'hair stylist', 'acconciatore'] },
  { label: 'Barbiere', group: '💅 Benessere & Estetica', googleType: 'barber_shop', keywords: ['barber', 'barberia', 'barba'] },
  { label: 'Centro unghie / Nail salon', group: '💅 Benessere & Estetica', googleType: 'nail_salon', keywords: ['onicotecnica', 'unghie', 'manicure'] },
  { label: 'Centro benessere / Spa', group: '💅 Benessere & Estetica', googleType: 'spa', keywords: ['terme', 'massaggi', 'wellness', 'sauna'] },
  { label: 'Tatuatore / Studio tattoo', group: '💅 Benessere & Estetica', googleType: null, keywords: ['tattoo', 'tatuaggi', 'piercing'] },

  // Salute & Medicina
  { label: 'Dentista / Studio dentistico', group: '🩺 Salute & Medicina', googleType: 'dentist', keywords: ['odontoiatra', 'clinica dentale', 'ortodonzia'] },
  { label: 'Studio medico / Poliambulatorio', group: '🩺 Salute & Medicina', googleType: 'doctor', keywords: ['medico', 'clinica', 'specialista', 'dermatologo', 'oculista'] },
  { label: 'Fisioterapista', group: '🩺 Salute & Medicina', googleType: 'physiotherapist', keywords: ['fisioterapia', 'osteopata', 'riabilitazione'] },
  { label: 'Chiropratico / Osteopata', group: '🩺 Salute & Medicina', googleType: 'chiropractor', keywords: ['osteopatia', 'posturale'] },
  { label: 'Psicologo / Psicoterapeuta', group: '🩺 Salute & Medicina', googleType: null, keywords: ['psicologia', 'terapia'] },
  { label: 'Nutrizionista / Dietista', group: '🩺 Salute & Medicina', googleType: null, keywords: ['dieta', 'nutrizione'] },
  { label: 'Farmacia', group: '🩺 Salute & Medicina', googleType: 'pharmacy', keywords: ['parafarmacia', 'farmacie'] },
  { label: 'Ottico', group: '🩺 Salute & Medicina', googleType: null, keywords: ['occhiali', 'ottica', 'optometrista'] },
  { label: 'Veterinario / Clinica veterinaria', group: '🩺 Salute & Medicina', googleType: 'veterinary_care', keywords: ['veterinari', 'animali'] },

  // Artigiani, Casa & Edilizia
  { label: 'Impresa edile', group: '🔧 Artigiani, Casa & Edilizia', googleType: null, keywords: ['edilizia', 'costruzioni', 'ristrutturazioni', 'muratore'] },
  { label: 'Idraulico / Termoidraulica', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'plumber', keywords: ['idraulici', 'caldaie', 'climatizzatori', 'riscaldamento'] },
  { label: 'Elettricista', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'electrician', keywords: ['elettricisti', 'impianti elettrici', 'fotovoltaico', 'domotica'] },
  { label: 'Coperture e tetti', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'roofing_contractor', keywords: ['tetti', 'lattoneria', 'impermeabilizzazioni'] },
  { label: 'Imbianchino / Pittore edile', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'painter', keywords: ['tinteggiature', 'cartongesso', 'decorazioni'] },
  { label: 'Fabbro / Serramenti', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'locksmith', keywords: ['infissi', 'finestre', 'porte blindate', 'carpenteria'] },
  { label: 'Falegname / Falegnameria', group: '🔧 Artigiani, Casa & Edilizia', googleType: null, keywords: ['legno', 'mobili su misura', 'arredi'] },
  { label: 'Azienda di traslochi', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'moving_company', keywords: ['traslochi', 'sgomberi'] },
  { label: 'Impresa di pulizie', group: '🔧 Artigiani, Casa & Edilizia', googleType: null, keywords: ['pulizie', 'sanificazioni'] },
  { label: 'Giardiniere / Vivaio', group: '🔧 Artigiani, Casa & Edilizia', googleType: null, keywords: ['giardinaggio', 'piante', 'paesaggista'] },
  { label: 'Impianti fotovoltaici / Energie rinnovabili', group: '🔧 Artigiani, Casa & Edilizia', googleType: null, keywords: ['solare', 'pannelli', 'energia'] },
  { label: 'Ferramenta', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'hardware_store', keywords: ['utensileria', 'brico'] },
  { label: 'Negozio di arredamento', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'furniture_store', keywords: ['mobili', 'cucine', 'divani', 'interior design', 'showroom'] },
  { label: 'Materiali edili / Showroom ceramiche', group: '🔧 Artigiani, Casa & Edilizia', googleType: 'home_improvement_store', keywords: ['piastrelle', 'pavimenti', 'arredo bagno'] },

  // Automotive & Nautica
  { label: 'Concessionaria auto', group: '🚗 Automotive & Nautica', googleType: 'car_dealer', keywords: ['auto', 'rivenditore auto', 'usato', 'automobili'] },
  { label: 'Officina meccanica / Riparazione auto', group: '🚗 Automotive & Nautica', googleType: 'car_repair', keywords: ['meccanico', 'autofficina', 'tagliando', 'gommista', 'carrozzeria'] },
  { label: 'Autolavaggio', group: '🚗 Automotive & Nautica', googleType: 'car_wash', keywords: ['detailing', 'lavaggio auto'] },
  { label: 'Noleggio auto', group: '🚗 Automotive & Nautica', googleType: 'car_rental', keywords: ['autonoleggio', 'noleggio furgoni', 'noleggio lungo termine'] },
  { label: 'Distributore di carburante', group: '🚗 Automotive & Nautica', googleType: 'gas_station', keywords: ['carburanti', 'stazione di servizio', 'benzinaio'] },
  { label: 'Porto turistico / Marina', group: '🚗 Automotive & Nautica', googleType: 'marina', keywords: ['nautica', 'ormeggio', 'yacht', 'cantiere navale'] },
  { label: 'Noleggio barche / Charter nautico', group: '🚗 Automotive & Nautica', googleType: null, keywords: ['barche', 'gommoni', 'yacht', 'charter'] },
  { label: 'Concessionaria moto', group: '🚗 Automotive & Nautica', googleType: null, keywords: ['moto', 'scooter', 'officina moto'] },

  // Professionisti & B2B
  { label: 'Agenzia immobiliare', group: '💼 Professionisti & B2B', googleType: 'real_estate_agency', keywords: ['immobili', 'case', 'immobiliare'] },
  { label: 'Avvocato / Studio legale', group: '💼 Professionisti & B2B', googleType: 'lawyer', keywords: ['legale', 'avvocati'] },
  { label: 'Commercialista / Studio contabile', group: '💼 Professionisti & B2B', googleType: 'accounting', keywords: ['contabilità', 'fiscale', 'consulente del lavoro', 'tributarista'] },
  { label: 'Notaio', group: '💼 Professionisti & B2B', googleType: null, keywords: ['studio notarile'] },
  { label: 'Architetto / Studio di architettura', group: '💼 Professionisti & B2B', googleType: null, keywords: ['architettura', 'interior designer'] },
  { label: 'Ingegnere / Studio tecnico', group: '💼 Professionisti & B2B', googleType: null, keywords: ['ingegneria', 'geometra'] },
  { label: 'Agenzia assicurativa', group: '💼 Professionisti & B2B', googleType: 'insurance_agency', keywords: ['assicurazioni', 'broker'] },
  { label: 'Consulente aziendale', group: '💼 Professionisti & B2B', googleType: null, keywords: ['consulenza', 'finanza', 'b2b'] },
  { label: 'Azienda manifatturiera / Produzione', group: '💼 Professionisti & B2B', googleType: null, keywords: ['industria', 'fabbrica', 'meccanica di precisione', 'b2b'] },
  { label: 'Azienda di logistica e trasporti', group: '💼 Professionisti & B2B', googleType: null, keywords: ['autotrasporti', 'spedizioni', 'magazzino'] },
  { label: 'Tipografia / Stampa digitale', group: '💼 Professionisti & B2B', googleType: null, keywords: ['stampa', 'insegne', 'cartotecnica'] },

  // Negozi & Retail
  { label: 'Negozio di abbigliamento', group: '🛍️ Negozi & Retail', googleType: 'clothing_store', keywords: ['moda', 'boutique', 'vestiti'] },
  { label: 'Negozio di scarpe', group: '🛍️ Negozi & Retail', googleType: 'shoe_store', keywords: ['calzature', 'pelletteria'] },
  { label: 'Gioielleria', group: '🛍️ Negozi & Retail', googleType: 'jewelry_store', keywords: ['oreficeria', 'orologeria', 'gioielli'] },
  { label: 'Fioraio / Fiorista', group: '🛍️ Negozi & Retail', googleType: 'florist', keywords: ['fiori', 'bouquet', 'addobbi floreali'] },
  { label: 'Negozio di biciclette', group: '🛍️ Negozi & Retail', googleType: 'bicycle_store', keywords: ['bici', 'e-bike', 'cicli'] },
  { label: 'Negozio di articoli sportivi', group: '🛍️ Negozi & Retail', googleType: 'sporting_goods_store', keywords: ['sport', 'outdoor', 'abbigliamento sportivo'] },
  { label: 'Negozio di animali', group: '🛍️ Negozi & Retail', googleType: 'pet_store', keywords: ['pet shop', 'toelettatura', 'cani', 'gatti'] },
  { label: 'Negozio di elettronica / Informatica', group: '🛍️ Negozi & Retail', googleType: 'electronics_store', keywords: ['computer', 'telefonia', 'assistenza pc'] },
  { label: 'Libreria / Cartoleria', group: '🛍️ Negozi & Retail', googleType: 'book_store', keywords: ['libri', 'cartoleria'] },
  { label: 'Negozio di articoli da regalo', group: '🛍️ Negozi & Retail', googleType: 'gift_shop', keywords: ['bomboniere', 'oggettistica', 'casa'] },

  // Sport, Eventi & Servizi
  { label: 'Palestra / Centro fitness', group: '🏋️ Sport, Eventi & Servizi', googleType: 'gym', keywords: ['fitness', 'pilates', 'yoga', 'crossfit', 'personal trainer'] },
  { label: 'Circolo sportivo / Tennis / Padel', group: '🏋️ Sport, Eventi & Servizi', googleType: null, keywords: ['padel', 'tennis', 'calcetto', 'piscina', 'golf'] },
  { label: 'Location per matrimoni', group: '🏋️ Sport, Eventi & Servizi', googleType: 'wedding_venue', keywords: ['villa matrimoni', 'matrimonio', 'wedding', 'tenuta'] },
  { label: 'Location per eventi', group: '🏋️ Sport, Eventi & Servizi', googleType: 'event_venue', keywords: ['eventi', 'congressi', 'feste'] },
  { label: 'Fotografo / Studio fotografico', group: '🏋️ Sport, Eventi & Servizi', googleType: null, keywords: ['fotografia', 'video', 'matrimoni'] },
  { label: 'Scuola di formazione / Accademia', group: '🏋️ Sport, Eventi & Servizi', googleType: 'school', keywords: ['corsi', 'scuola di lingue', 'scuola guida', 'danza', 'musica'] },
  { label: 'Asilo nido / Scuola materna', group: '🏋️ Sport, Eventi & Servizi', googleType: 'preschool', keywords: ['infanzia', 'bambini'] },
  { label: 'Lavanderia / Tintoria', group: '🏋️ Sport, Eventi & Servizi', googleType: 'laundry', keywords: ['lavasecco', 'stireria'] },
  { label: 'Onoranze funebri', group: '🏋️ Sport, Eventi & Servizi', googleType: 'funeral_home', keywords: ['pompe funebri'] }
];

export function findGmbCategory(input) {
  const norm = String(input || '').trim().toLowerCase();
  if (!norm) return null;
  return (
    GMB_CATEGORIES.find(c => c.label.toLowerCase() === norm) ||
    GMB_CATEGORIES.find(c => c.googleType && c.googleType.toLowerCase() === norm) ||
    null
  );
}

export function searchGmbCategories(query, limit = 18) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return GMB_CATEGORIES.slice(0, limit);
  const scored = [];
  for (const cat of GMB_CATEGORIES) {
    const labelLow = cat.label.toLowerCase();
    const groupLow = cat.group.toLowerCase();
    let score = 0;
    if (labelLow === q) score = 100;
    else if (labelLow.startsWith(q)) score = 80;
    else if (labelLow.includes(q)) score = 60;
    else if ((cat.keywords || []).some(k => k.toLowerCase().startsWith(q))) score = 50;
    else if ((cat.keywords || []).some(k => k.toLowerCase().includes(q))) score = 40;
    else if (groupLow.includes(q)) score = 20;
    if (score > 0) scored.push({ cat, score });
  }
  scored.sort((a, b) => b.score - a.score || a.cat.label.localeCompare(b.cat.label, 'it'));
  return scored.slice(0, limit).map(s => s.cat);
}
