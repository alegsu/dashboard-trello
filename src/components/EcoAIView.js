"use client";
import React, { useState, useMemo } from 'react';
import { Copy, Check, RotateCcw, Sparkles, Info, Zap, Droplets, Trees, Flame } from 'lucide-react';

// 10 modelli AI più popolari e recenti (parametri basati su letteratura pubblica:
// EcoLogits, Epoch AI, Luccioni et al., Google 2025 median prompt report, Patterson et al.)
const ECO_MODELS = [
  {
    id: 'gemini-2.5-flash',
    name: 'Gemini 2.5 Flash',
    provider: 'Google',
    tier: 'Ultra-Eco',
    badgeColor: '#10b981',
    whPer1kIn: 0.03,
    whPer1kOut: 0.14,
    thinkingMultiplier: 1.0,
    pue: 1.09,
    wueLitersPerKwh: 1.45,
    carbonGPerKwh: 290,
    note: 'Architettura leggera ad altissima efficienza su TPU Google.'
  },
  {
    id: 'gpt-4o-mini',
    name: 'GPT-4o mini',
    provider: 'OpenAI',
    tier: 'Leggero',
    badgeColor: '#22c55e',
    whPer1kIn: 0.04,
    whPer1kOut: 0.18,
    thinkingMultiplier: 1.0,
    pue: 1.18,
    wueLitersPerKwh: 1.85,
    carbonGPerKwh: 380,
    note: 'Ideale per email, riassunti e compiti rapidi a basso impatto.'
  },
  {
    id: 'llama-4-maverick',
    name: 'Llama 4 Maverick',
    provider: 'Meta (Open)',
    tier: 'MoE Bilanciato',
    badgeColor: '#06b6d4',
    whPer1kIn: 0.09,
    whPer1kOut: 0.42,
    thinkingMultiplier: 1.0,
    pue: 1.15,
    wueLitersPerKwh: 1.75,
    carbonGPerKwh: 350,
    note: 'Mixture-of-Experts: attiva solo una parte dei parametri per token.'
  },
  {
    id: 'gpt-4o',
    name: 'GPT-4o',
    provider: 'OpenAI',
    tier: 'Standard',
    badgeColor: '#3b82f6',
    whPer1kIn: 0.14,
    whPer1kOut: 0.65,
    thinkingMultiplier: 1.0,
    pue: 1.18,
    wueLitersPerKwh: 1.85,
    carbonGPerKwh: 380,
    note: 'Modello general-purpose più diffuso; consumo medio-moderato.'
  },
  {
    id: 'claude-4-sonnet',
    name: 'Claude 4 Sonnet',
    provider: 'Anthropic',
    tier: 'Bilanciato Pro',
    badgeColor: '#6366f1',
    whPer1kIn: 0.16,
    whPer1kOut: 0.78,
    thinkingMultiplier: 1.15,
    pue: 1.15,
    wueLitersPerKwh: 1.70,
    carbonGPerKwh: 340,
    note: 'Ottimo compromesso tra qualità di scrittura/codice e consumi.'
  },
  {
    id: 'gemini-2.5-pro',
    name: 'Gemini 2.5 Pro',
    provider: 'Google',
    tier: 'Frontier',
    badgeColor: '#8b5cf6',
    whPer1kIn: 0.20,
    whPer1kOut: 0.95,
    thinkingMultiplier: 1.6,
    pue: 1.09,
    wueLitersPerKwh: 1.45,
    carbonGPerKwh: 290,
    note: 'Include ragionamento interno; data center Google tra i più efficienti.'
  },
  {
    id: 'deepseek-r1',
    name: 'DeepSeek R1',
    provider: 'DeepSeek',
    tier: 'Reasoning',
    badgeColor: '#f59e0b',
    whPer1kIn: 0.30,
    whPer1kOut: 1.65,
    thinkingMultiplier: 2.8,
    pue: 1.25,
    wueLitersPerKwh: 2.10,
    carbonGPerKwh: 520,
    note: 'Genera lunghi blocchi di chain-of-thought; rete elettrica mediamente più carbon-intensive.'
  },
  {
    id: 'gpt-5-o3',
    name: 'GPT-5 / o3 Reasoning',
    provider: 'OpenAI',
    tier: 'Ragionamento Profondo',
    badgeColor: '#f97316',
    whPer1kIn: 0.40,
    whPer1kOut: 2.40,
    thinkingMultiplier: 3.4,
    pue: 1.18,
    wueLitersPerKwh: 1.85,
    carbonGPerKwh: 380,
    note: 'Ragionamento multi-step: produce 3×–5× token interni invisibili rispetto alla risposta.'
  },
  {
    id: 'claude-4-opus',
    name: 'Claude 4 Opus (Thinking)',
    provider: 'Anthropic',
    tier: 'Heavy Frontier',
    badgeColor: '#ef4444',
    whPer1kIn: 0.45,
    whPer1kOut: 2.60,
    thinkingMultiplier: 2.6,
    pue: 1.15,
    wueLitersPerKwh: 1.70,
    carbonGPerKwh: 340,
    note: 'Modello di fascia massima: altissima qualità ma consumo per prompt molto elevato.'
  },
  {
    id: 'multimodal-gen',
    name: 'Immagine / Video AI (Midjourney / Veo / Sora)',
    provider: 'Diffusion / Video',
    tier: 'Multimodale Pesante',
    badgeColor: '#e11d48',
    isMediaGen: true,
    fixedImageWh: 3.4,
    fixedVideoWh: 22.0,
    pue: 1.20,
    wueLitersPerKwh: 1.95,
    carbonGPerKwh: 390,
    note: 'La generazione di immagini HD o clip video richiede da 10× a 100× l’energia di un prompt testuale.'
  }
];

const OUTPUT_PRESETS = [
  { id: 'short', label: 'Breve (~150 tok)', tokens: 150, desc: 'Risposta secca / email veloce' },
  { id: 'medium', label: 'Media (~600 tok)', tokens: 600, desc: 'Spiegazione / bozza post' },
  { id: 'long', label: 'Lunga (~1.800 tok)', tokens: 1800, desc: 'Articolo / piano editoriale' },
  { id: 'deep', label: 'Report (~4.000 tok)', tokens: 4000, desc: 'Analisi completa / codice' }
];

const SCALE_PRESETS = [
  { id: '1', label: '1× Prompt', mult: 1, sub: 'Singola esecuzione' },
  { id: '20', label: '20× / giorno', mult: 20, sub: 'Giornata lavorativa' },
  { id: '600', label: '600× / mese', mult: 600, sub: 'Un mese di uso' },
  { id: '10000', label: '10.000× Team', mult: 10000, sub: 'Azienda / anno' },
  { id: '100000', label: '100.000× Scala', mult: 100000, sub: 'App / campagna' }
];

const SAMPLE_PROMPTS = [
  {
    label: '✉️ Email veloce',
    output: 'short',
    text: 'Ciao! Per favore riscrivi in modo gentile e professionale questa email per ricordare al cliente che ci servono le foto entro venerdì. Grazie mille!'
  },
  {
    label: '📝 Piano Editoriale',
    output: 'long',
    text: 'Agisci come Social Media Manager senior per un cantiere navale di lusso in Liguria. Crea un piano editoriale Instagram di 12 post per il prossimo mese con hook, copy italiano/inglese, hashtag mirati, idea visuale per Reel e call to action per generare richieste di refit e rimessaggio.'
  },
  {
    label: '🧠 Strategia Complessa',
    output: 'deep',
    text: 'Analizza il posizionamento digitale di una PMI italiana B2B del settore nautico con sito web datato e zero campagne ADV. Prepara una strategia completa in 6 mesi suddivisa in: 1) Restyling sito web e compliance GDPR, 2) SEO locale e internazionale, 3) Funnel Google Ads + Meta Ads, 4) Budget stimato e KPI mensili attesi.'
  },
  {
    label: '🎬 Video / Immagine AI',
    output: 'medium',
    modelId: 'multimodal-gen',
    text: 'Genera un video cinematografico 4K drone shot di uno yacht di 35 metri che naviga al tramonto lungo la costa ligure con acqua cristallina, luce calda dorata e ripresa fluida in slow motion.'
  }
];

function estimateImpact(model, { promptText, outputTokens, hasImageAttachment, hasDocAttachment, hasWebSearch, scaleMult }) {
  const cleanText = String(promptText || '').trim();
  const chars = cleanText.length;
  const words = cleanText ? cleanText.split(/\s+/).length : 0;

  // Stima token italiano (~3.8 char/token) + allegati opzionali
  let inputTokens = chars > 0 ? Math.max(4, Math.ceil(chars / 3.8)) : 0;
  if (hasImageAttachment) inputTokens += 1100;
  if (hasDocAttachment) inputTokens += 4500;

  // Rilevazione automatica se un prompt su modello media chiede un video vs immagine
  const asksVideo = /\b(video|clip|animazione|reel|drone shot|slow motion|filmato|sora|veo|runway)\b/i.test(cleanText);

  let rawComputeWh = 0;
  let effectiveOutTokens = outputTokens;

  if (chars === 0 && !hasImageAttachment && !hasDocAttachment) {
    return {
      empty: true,
      chars: 0,
      words: 0,
      inputTokens: 0,
      outputTokens: 0,
      effectiveOutTokens: 0,
      asksVideo: false,
      energyWh: 0,
      waterMl: 0,
      co2Grams: 0,
      iceCm2: 0,
      penguinsCount: 0,
      treeHours: 0,
      treesYear: 0,
      carMeters: 0,
      phoneCharges: 0,
      ledMinutes: 0,
      coffees: 0,
      grade: 'A+',
      gradeColor: '#10b981'
    };
  }

  if (model.isMediaGen) {
    rawComputeWh = asksVideo ? model.fixedVideoWh : model.fixedImageWh;
    // Prompt molto lungo aggiunge leggero overhead di text-encoder
    rawComputeWh += (inputTokens / 1000) * 0.08;
  } else {
    effectiveOutTokens = Math.round(outputTokens * (model.thinkingMultiplier || 1));
    rawComputeWh =
      (inputTokens / 1000) * model.whPer1kIn +
      (effectiveOutTokens / 1000) * model.whPer1kOut;
    // Overhead base di attivazione GPU/context per richiesta
    rawComputeWh += 0.04;
  }

  if (hasWebSearch) {
    rawComputeWh += 0.32;
  }

  // Energia totale data center (incluso PUE di raffreddamento/infrastruttura)
  const singleEnergyWh = rawComputeWh * model.pue;
  const energyWh = singleEnergyWh * scaleMult;
  const energyKwh = energyWh / 1000;

  // Acqua evaporata (diretta + indiretta cooling data center) in mL
  // WUE medio 1.45 - 2.10 L/kWh + quota idrica produzione elettrica (~1.2 L/kWh)
  const totalLitersPerKwh = model.wueLitersPerKwh + 1.2;
  const waterLiters = energyKwh * totalLitersPerKwh;
  const waterMl = waterLiters * 1000;

  // CO2e in grammi
  const co2Grams = energyKwh * model.carbonGPerKwh;
  const co2Kg = co2Grams / 1000;

  // Ghiaccio marino perso (Notz & Stroeve, Science: ~3 m² per tonnellata CO2 = 0.03 cm² per grammo CO2)
  const iceCm2 = co2Grams * 0.03;
  const iceM2 = iceCm2 / 10000;
  // Spazio vitale/orma di 1 pinguino imperatore su banchisa (~0.35 m² = 3.500 cm²)
  const penguinsCount = iceCm2 / 3500;

  // Albero maturo assorbe ~21 kg CO2/anno = ~2.397 g/ora = ~57.5 g/giorno
  const treeHours = co2Grams / 2.397;
  const treesYear = co2Kg / 21;

  // Equivalenze quotidiane
  const carMeters = (co2Grams / 120) * 1000; // auto benzina media 120 g CO2/km
  const phoneCharges = energyWh / 15; // smartphone medio 15 Wh
  const ledMinutes = (energyWh / 10) * 60; // lampadina LED 10W
  const coffees = energyWh / 18; // ~18 Wh per scaldare una tazzina di espresso

  // Eco-Grade basato sull'energia del singolo prompt (indipendente dal moltiplicatore di scala!)
  let grade = 'A+';
  let gradeColor = '#10b981';
  if (singleEnergyWh > 12) { grade = 'F'; gradeColor = '#e11d48'; }
  else if (singleEnergyWh > 5) { grade = 'E'; gradeColor = '#ef4444'; }
  else if (singleEnergyWh > 2.2) { grade = 'D'; gradeColor = '#f97316'; }
  else if (singleEnergyWh > 0.9) { grade = 'C'; gradeColor = '#f59e0b'; }
  else if (singleEnergyWh > 0.35) { grade = 'B'; gradeColor = '#3b82f6'; }
  else if (singleEnergyWh > 0.14) { grade = 'A'; gradeColor = '#22c55e'; }

  return {
    empty: false,
    chars,
    words,
    inputTokens,
    outputTokens,
    effectiveOutTokens,
    asksVideo,
    singleEnergyWh,
    energyWh,
    energyKwh,
    waterMl,
    waterLiters,
    co2Grams,
    co2Kg,
    iceCm2,
    iceM2,
    penguinsCount,
    treeHours,
    treesYear,
    carMeters,
    phoneCharges,
    ledMinutes,
    coffees,
    grade,
    gradeColor
  };
}

function fmtNum(val, decimals = 2) {
  if (!Number.isFinite(val)) return '0';
  if (val >= 1000) return Math.round(val).toLocaleString('it-IT');
  if (val >= 100) return val.toFixed(1).replace('.', ',');
  if (val >= 1) return val.toFixed(decimals).replace('.', ',');
  if (val >= 0.01) return val.toFixed(2).replace('.', ',');
  return val.toFixed(3).replace('.', ',');
}

function formatWater(ml) {
  if (ml >= 1000) return { main: `${fmtNum(ml / 1000, 2)} L`, unit: 'Litri d’acqua' };
  return { main: `${fmtNum(ml, 1)} mL`, unit: 'Millilitri d’acqua' };
}

function formatWaterMetaphor(ml) {
  if (ml < 5) return `≈ ${Math.max(1, Math.round(ml * 20))} gocce d'acqua`;
  if (ml < 180) return `≈ ${fmtNum(ml / 15, 1)} cucchiai d'acqua`;
  if (ml < 500) return `≈ ${fmtNum(ml / 200, 1)} bicchieri d'acqua`;
  if (ml < 50000) return `≈ ${fmtNum(ml / 500, 1)} bottigliette da 500 mL`;
  return `≈ ${fmtNum(ml / 50000, 1)} docce complete (50 L)`;
}

function formatIce(cm2) {
  if (cm2 >= 10000) return { main: `${fmtNum(cm2 / 10000, 2)} m²`, sub: 'di banchisa polare' };
  return { main: `${fmtNum(cm2, 2)} cm²`, sub: 'di ghiaccio marino' };
}

function formatPenguinMetaphor(penguinsCount, iceCm2) {
  if (penguinsCount >= 1) {
    return `🐧 Habitat di ${fmtNum(penguinsCount, 1)} pinguini imperatore a rischio!`;
  }
  const pawPrints = iceCm2 / 65; // ~65 cm² impronta zampa pinguino
  if (pawPrints >= 0.5) {
    return `🐧 ≈ ${fmtNum(pawPrints, 1)} impronte di zampa di pinguino su ghiaccio`;
  }
  return `🐧 ≈ ${fmtNum((iceCm2 / 3500) * 100, 2)}% dello spazio vitale di 1 pinguino`;
}

function formatTreeMetaphor(treeHours, treesYear) {
  if (treesYear >= 1) {
    return `🌳 Serve il lavoro di ${fmtNum(treesYear, 1)} alberi maturi per 1 anno`;
  }
  if (treeHours >= 24) {
    return `🌳 ${fmtNum(treeHours / 24, 1)} giorni di fotosintesi di 1 albero maturo`;
  }
  if (treeHours >= 1) {
    return `🌳 ${fmtNum(treeHours, 1)} ore di lavoro di 1 albero maturo`;
  }
  return `🌳 ${Math.max(1, Math.round(treeHours * 60))} minuti di lavoro di 1 albero maturo`;
}

function formatEnergy(wh) {
  if (wh >= 1000) return `${fmtNum(wh / 1000, 2)} kWh`;
  return `${fmtNum(wh, 2)} Wh`;
}

function formatCo2(g) {
  if (g >= 1000) return `${fmtNum(g / 1000, 2)} kg CO₂`;
  return `${fmtNum(g, 2)} g CO₂`;
}

function formatDistance(meters) {
  if (meters >= 1000) return `${fmtNum(meters / 1000, 2)} km`;
  if (meters >= 1) return `${fmtNum(meters, 1)} metri`;
  return `${Math.max(1, Math.round(meters * 100))} cm`;
}

export default function EcoAIView() {
  const [promptText, setPromptText] = useState(SAMPLE_PROMPTS[1].text);
  const [selectedModelId, setSelectedModelId] = useState('gpt-4o');
  const [outputPreset, setOutputPreset] = useState('long');
  const [scaleId, setScaleId] = useState('600');
  const [hasImageAttachment, setHasImageAttachment] = useState(false);
  const [hasDocAttachment, setHasDocAttachment] = useState(false);
  const [hasWebSearch, setHasWebSearch] = useState(false);
  const [showMethod, setShowMethod] = useState(false);
  const [copied, setCopied] = useState(false);

  const selectedModel = useMemo(
    () => ECO_MODELS.find(m => m.id === selectedModelId) || ECO_MODELS[0],
    [selectedModelId]
  );

  const outputTokens = useMemo(
    () => OUTPUT_PRESETS.find(o => o.id === outputPreset)?.tokens || 600,
    [outputPreset]
  );

  const scalePreset = useMemo(
    () => SCALE_PRESETS.find(s => s.id === scaleId) || SCALE_PRESETS[0],
    [scaleId]
  );

  const calcArgs = useMemo(
    () => ({
      promptText,
      outputTokens,
      hasImageAttachment,
      hasDocAttachment,
      hasWebSearch,
      scaleMult: scalePreset.mult
    }),
    [promptText, outputTokens, hasImageAttachment, hasDocAttachment, hasWebSearch, scalePreset.mult]
  );

  const impact = useMemo(
    () => estimateImpact(selectedModel, calcArgs),
    [selectedModel, calcArgs]
  );

  // Confronto istantaneo tra tutti i 10 modelli sul medesimo prompt
  const modelComparison = useMemo(() => {
    const list = ECO_MODELS.map(m => ({
      model: m,
      est: estimateImpact(m, calcArgs)
    }));
    const maxWh = Math.max(0.001, ...list.map(x => x.est.energyWh));
    return list.map(item => ({
      ...item,
      pct: Math.min(100, Math.max(2, (item.est.energyWh / maxWh) * 100))
    }));
  }, [calcArgs]);

  const ecoBest = modelComparison[0]; // Gemini 2.5 Flash
  const savingsPct = useMemo(() => {
    if (impact.empty || !ecoBest || ecoBest.model.id === selectedModel.id || impact.energyWh <= 0) return 0;
    return Math.max(0, Math.round((1 - ecoBest.est.energyWh / impact.energyWh) * 100));
  }, [impact, ecoBest, selectedModel.id]);

  // Suggerimenti automatici sul testo del prompt (100% locale, zero AI!)
  const promptTips = useMemo(() => {
    if (impact.empty) return [];
    const tips = [];
    const low = promptText.toLowerCase();
    if (/\b(ciao|buongiorno|per favore|grazie mille|cortesemente|ti chiedo gentilmente)\b/i.test(low)) {
      tips.push('💬 Hai incluso formule di cortesia ("ciao", "per favore", "grazie"): simpatiche, ma su 10.000 prompt generano token extra che consumano acqua ed energia senza migliorare la risposta!');
    }
    if (selectedModel.thinkingMultiplier > 2 && impact.words < 25) {
      tips.push(`🧠 Stai usando un modello Reasoning pesante (${selectedModel.name}) per un prompt molto breve (${impact.words} parole): per richieste semplici un modello leggero consuma fino al 90% in meno.`);
    }
    if (savingsPct >= 45 && !selectedModel.isMediaGen) {
      tips.push(`🌿 Passando a ${ecoBest.model.name} per questo stesso prompt risparmieresti circa il ${savingsPct}% di acqua, CO₂ ed energia!`);
    }
    if (hasDocAttachment) {
      tips.push('📄 Allegare interi PDF/documenti moltiplica i token in ingresso: incollare solo il paragrafo utile abbatte fino al 75% del consumo.');
    }
    if (selectedModel.isMediaGen) {
      tips.push(`🎬 La generazione ${impact.asksVideo ? 'Video AI' : 'Immagini AI'} è la categoria più energivora: affina bene il prompt testuale prima di generare per evitare rigenerazioni inutili.`);
    }
    return tips;
  }, [impact, promptText, selectedModel, savingsPct, ecoBest, hasDocAttachment]);

  const handleCopyReport = () => {
    if (impact.empty) return;
    const w = formatWater(impact.waterMl);
    const ice = formatIce(impact.iceCm2);
    const text = [
      `🌿 STIMA IMPATTO ECOLOGICO PROMPT AI — ${selectedModel.name} (${scalePreset.label})`,
      `• Prompt: ${impact.words} parole (~${impact.inputTokens} token input + ~${impact.effectiveOutTokens} token output/thinking)`,
      `• Eco-Score: ${impact.grade}`,
      `• 💧 Acqua evaporata: ${w.main} (${formatWaterMetaphor(impact.waterMl)})`,
      `• 🌳 CO₂ & Alberi: ${formatCo2(impact.co2Grams)} (${formatTreeMetaphor(impact.treeHours, impact.treesYear)})`,
      `• 🐧 Ghiaccio dei Pinguini: ${ice.main} ${ice.sub} (${formatPenguinMetaphor(impact.penguinsCount, impact.iceCm2)})`,
      `• ⚡ Energia: ${formatEnergy(impact.energyWh)} (≈ ${fmtNum(impact.phoneCharges, 2)} ricariche smartphone · ${formatDistance(impact.carMeters)} in auto)`,
      savingsPct > 20 ? `• 💡 Risparmio scegliendo ${ecoBest.model.name}: -${savingsPct}% di impatto ecologico!` : ''
    ].filter(Boolean).join('\n');

    navigator.clipboard?.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const waterFmt = formatWater(impact.waterMl);
  const iceFmt = formatIce(impact.iceCm2);

  return (
    <div style={{ padding: '1.4rem 1.8rem 3rem', maxWidth: '1380px', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      {/* Hero Header */}
      <div
        style={{
          padding: '1.25rem 1.5rem',
          borderRadius: '14px',
          background: 'linear-gradient(135deg, rgba(16, 185, 129, 0.16), rgba(6, 182, 212, 0.10), rgba(15, 23, 42, 0.4))',
          border: '1px solid rgba(16, 185, 129, 0.35)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
            <h1 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--text-primary)' }}>
              🌿 Eco AI — Calcolatore Impatto Ecologico Prompt
            </h1>
            <span style={{ fontSize: '0.7rem', fontWeight: 800, textTransform: 'uppercase', padding: '2px 8px', borderRadius: '999px', background: 'rgba(16, 185, 129, 0.2)', color: '#34d399', border: '1px solid rgba(16, 185, 129, 0.5)' }}>
              🧪 Sperimentale · Solo Ale
            </span>
            <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '999px', background: 'rgba(59, 130, 246, 0.15)', color: '#93c5fd', border: '1px solid rgba(59, 130, 246, 0.35)' }}>
              ⚡ Stima locale · Zero consumo AI
            </span>
          </div>
          <p style={{ margin: '0.3rem 0 0', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
            Incolla qualsiasi prompt qui sotto: il simulatore ne calcola all&apos;istante l&apos;impronta ecologica (acqua, alberi, ghiaccio dei pinguini, energia) <strong>senza inviarlo né elaborarlo con alcuna AI</strong>.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
          <button
            type="button"
            disabled={impact.empty}
            onClick={handleCopyReport}
            style={{
              padding: '0.5rem 0.95rem',
              borderRadius: '8px',
              border: '1px solid rgba(16, 185, 129, 0.5)',
              background: copied ? '#10b981' : 'rgba(16, 185, 129, 0.15)',
              color: copied ? '#fff' : '#34d399',
              fontWeight: 700,
              fontSize: '0.82rem',
              cursor: impact.empty ? 'not-allowed' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            {copied ? <Check size={14} /> : <Copy size={14} />}
            {copied ? 'Report copiato!' : 'Copia Report Impatto'}
          </button>
        </div>
      </div>

      {/* Main Split: Left Input & Model Controls | Right Impact Dashboard */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1.05fr) minmax(360px, 1.35fr)', gap: '1.25rem', alignItems: 'start' }}>
        {/* LEFT COLUMN: Prompt Input + Controls */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {/* Prompt Box */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
              <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>✍️ Inserisci il Prompt da stimare</strong>
              <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                {SAMPLE_PROMPTS.map(sp => (
                  <button
                    key={sp.label}
                    type="button"
                    onClick={() => {
                      setPromptText(sp.text);
                      if (sp.output) setOutputPreset(sp.output);
                      if (sp.modelId) setSelectedModelId(sp.modelId);
                    }}
                    style={{
                      fontSize: '0.7rem',
                      padding: '2px 7px',
                      borderRadius: '6px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-secondary)',
                      cursor: 'pointer'
                    }}
                  >
                    {sp.label}
                  </button>
                ))}
                {promptText && (
                  <button
                    type="button"
                    onClick={() => setPromptText('')}
                    title="Svuota prompt"
                    style={{ fontSize: '0.7rem', padding: '2px 6px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.35)', background: 'transparent', color: '#f87171', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '3px' }}
                  >
                    <RotateCcw size={10} /> Pulisci
                  </button>
                )}
              </div>
            </div>

            <textarea
              rows={6}
              value={promptText}
              onChange={e => setPromptText(e.target.value)}
              placeholder="Scrivi o incolla qui il tuo prompt... la stima ecologica si aggiorna in tempo reale senza eseguire alcuna chiamata AI!"
              style={{
                width: '100%',
                padding: '0.75rem',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.88rem',
                lineHeight: 1.5,
                fontFamily: 'inherit',
                resize: 'vertical',
                outline: 'none'
              }}
            />

            {/* Live Token Counter Strip */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
              <div style={{ display: 'flex', gap: '0.8rem', flexWrap: 'wrap' }}>
                <span>Caratteri: <strong style={{ color: 'var(--text-primary)' }}>{impact.chars}</strong></span>
                <span>Parole: <strong style={{ color: 'var(--text-primary)' }}>{impact.words}</strong></span>
                <span>Token input: <strong style={{ color: '#38bdf8' }}>~{impact.inputTokens.toLocaleString('it-IT')}</strong></span>
                {!selectedModel.isMediaGen && (
                  <span>
                    Token output{selectedModel.thinkingMultiplier > 1 ? ' (+thinking)' : ''}:{' '}
                    <strong style={{ color: '#a78bfa' }}>~{impact.effectiveOutTokens.toLocaleString('it-IT')}</strong>
                  </span>
                )}
              </div>
            </div>

            {/* Extra Context Switches */}
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.4rem', borderTop: '1px solid var(--border-color)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', padding: '4px 8px', borderRadius: '6px', background: hasImageAttachment ? 'rgba(59,130,246,0.16)' : 'var(--bg-primary)', border: hasImageAttachment ? '1px solid #3b82f6' : '1px solid var(--border-color)', cursor: 'pointer', color: 'var(--text-primary)' }}>
                <input type="checkbox" checked={hasImageAttachment} onChange={e => setHasImageAttachment(e.target.checked)} />
                🖼️ +Immagine allegata
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', padding: '4px 8px', borderRadius: '6px', background: hasDocAttachment ? 'rgba(139,92,246,0.16)' : 'var(--bg-primary)', border: hasDocAttachment ? '1px solid #8b5cf6' : '1px solid var(--border-color)', cursor: 'pointer', color: 'var(--text-primary)' }}>
                <input type="checkbox" checked={hasDocAttachment} onChange={e => setHasDocAttachment(e.target.checked)} />
                📄 +PDF / Doc (10 pag.)
              </label>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.76rem', padding: '4px 8px', borderRadius: '6px', background: hasWebSearch ? 'rgba(16,185,129,0.16)' : 'var(--bg-primary)', border: hasWebSearch ? '1px solid #10b981' : '1px solid var(--border-color)', cursor: 'pointer', color: 'var(--text-primary)' }}>
                <input type="checkbox" checked={hasWebSearch} onChange={e => setHasWebSearch(e.target.checked)} />
                🌐 +Ricerca Web
              </label>
            </div>
          </div>

          {/* Model Picker (10 Popular & Recent Models) */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <strong style={{ fontSize: '0.9rem', color: 'var(--text-primary)' }}>🤖 Scegli il Modello AI (10 più usati)</strong>
              <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>Dal più leggero al più energivoro</span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.45rem' }}>
              {ECO_MODELS.map(m => {
                const active = m.id === selectedModelId;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setSelectedModelId(m.id)}
                    style={{
                      textAlign: 'left',
                      padding: '0.55rem 0.7rem',
                      borderRadius: '8px',
                      cursor: 'pointer',
                      border: active ? `2px solid ${m.badgeColor}` : '1px solid var(--border-color)',
                      background: active ? `${m.badgeColor}20` : 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '2px',
                      transition: 'all 0.15s ease'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '4px' }}>
                      <strong style={{ fontSize: '0.8rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{m.name}</strong>
                      <span style={{ width: 8, height: 8, borderRadius: '50%', background: m.badgeColor, flexShrink: 0 }} />
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.68rem', color: 'var(--text-secondary)' }}>
                      <span>{m.provider}</span>
                      <span style={{ color: m.badgeColor, fontWeight: 700 }}>{m.tier}</span>
                    </div>
                  </button>
                );
              })}
            </div>
            <div style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', padding: '0.45rem 0.65rem', borderRadius: '6px', background: 'var(--bg-primary)', borderLeft: `3px solid ${selectedModel.badgeColor}` }}>
              <strong>{selectedModel.name}:</strong> {selectedModel.note}
            </div>
          </div>

          {/* Expected Output Length + Scale Multiplier */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
            {!selectedModel.isMediaGen && (
              <div>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                  📏 Lunghezza risposta attesa
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.4rem' }}>
                  {OUTPUT_PRESETS.map(p => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setOutputPreset(p.id)}
                      title={p.desc}
                      style={{
                        padding: '0.42rem 0.35rem',
                        borderRadius: '7px',
                        fontSize: '0.72rem',
                        fontWeight: outputPreset === p.id ? 700 : 500,
                        cursor: 'pointer',
                        border: outputPreset === p.id ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                        background: outputPreset === p.id ? 'rgba(59, 130, 246, 0.2)' : 'var(--bg-primary)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div>
              <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '0.45rem' }}>
                🔁 Scala di simulazione (&ldquo;E se lo ripetessi…&rdquo;)
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '0.4rem' }}>
                {SCALE_PRESETS.map(s => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => setScaleId(s.id)}
                    title={s.sub}
                    style={{
                      padding: '0.45rem 0.3rem',
                      borderRadius: '7px',
                      fontSize: '0.72rem',
                      fontWeight: scaleId === s.id ? 800 : 500,
                      cursor: 'pointer',
                      border: scaleId === s.id ? '1px solid #10b981' : '1px solid var(--border-color)',
                      background: scaleId === s.id ? 'rgba(16, 185, 129, 0.2)' : 'var(--bg-primary)',
                      color: scaleId === s.id ? '#34d399' : 'var(--text-primary)'
                    }}
                  >
                    <div>{s.label}</div>
                    <div style={{ fontSize: '0.62rem', opacity: 0.78, fontWeight: 400 }}>{s.sub}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: High-Impact Eco Cards + Comparison */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          {impact.empty ? (
            <div style={{ padding: '4rem 2rem', textAlign: 'center', background: 'var(--bg-secondary)', borderRadius: '12px', border: '1px dashed var(--border-color)', color: 'var(--text-secondary)' }}>
              <div style={{ fontSize: '3rem', marginBottom: '0.6rem' }}>🌍🐧🌳💧</div>
              <h3 style={{ margin: '0 0 0.4rem', color: 'var(--text-primary)' }}>Scrivi o incolla un prompt per calcolarne il peso ecologico</h3>
              <p style={{ margin: 0, fontSize: '0.86rem' }}>
                Scegli uno degli esempi rapidi a sinistra oppure scrivi il tuo testo: la stima è immediata e non consuma alcuna AI!
              </p>
            </div>
          ) : (
            <>
              {/* Top Eco-Score Banner */}
              <div
                style={{
                  padding: '1rem 1.25rem',
                  borderRadius: '12px',
                  background: 'var(--bg-secondary)',
                  border: `1px solid ${impact.gradeColor}66`,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '1rem',
                  flexWrap: 'wrap'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.9rem' }}>
                  <div
                    style={{
                      width: '56px',
                      height: '56px',
                      borderRadius: '14px',
                      background: `${impact.gradeColor}22`,
                      border: `2px solid ${impact.gradeColor}`,
                      color: impact.gradeColor,
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 900,
                      fontSize: '1.35rem',
                      lineHeight: 1
                    }}
                    title="Eco-Score per singolo prompt"
                  >
                    <span>{impact.grade}</span>
                    <span style={{ fontSize: '0.52rem', textTransform: 'uppercase', letterSpacing: '0.4px', marginTop: '2px' }}>ECO</span>
                  </div>
                  <div>
                    <div style={{ fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.6px', color: 'var(--text-secondary)', fontWeight: 700 }}>
                      Impatto Stimato · {selectedModel.name} · <span style={{ color: '#34d399' }}>{scalePreset.label}</span>
                    </div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', marginTop: '2px' }}>
                      {formatEnergy(impact.energyWh)} · {waterFmt.main} acqua · {formatCo2(impact.co2Grams)}
                    </div>
                    {selectedModel.isMediaGen && (
                      <div style={{ fontSize: '0.73rem', color: '#fb7185', marginTop: '2px', fontWeight: 600 }}>
                        Modalità rilevata: {impact.asksVideo ? '🎬 Generazione Video AI (altissimo consumo)' : '🖼️ Generazione Immagine HD'}
                      </div>
                    )}
                  </div>
                </div>

                {savingsPct > 15 && !selectedModel.isMediaGen && (
                  <button
                    type="button"
                    onClick={() => setSelectedModelId(ecoBest.model.id)}
                    style={{
                      padding: '0.5rem 0.85rem',
                      borderRadius: '9px',
                      border: '1px solid rgba(16, 185, 129, 0.55)',
                      background: 'rgba(16, 185, 129, 0.14)',
                      color: '#34d399',
                      fontSize: '0.76rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      textAlign: 'left'
                    }}
                  >
                    <div>🌿 Risparmia -{savingsPct}%</div>
                    <div style={{ fontSize: '0.66rem', opacity: 0.9 }}>Prova con {ecoBest.model.name} →</div>
                  </button>
                )}
              </div>

              {/* 4 HERO METRIC CARDS: Water, Penguins, Trees, Energy */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '0.85rem' }}>
                {/* 1. WATER */}
                <div style={{ padding: '1.05rem', borderRadius: '12px', background: 'linear-gradient(160deg, rgba(14, 165, 233, 0.16), var(--bg-secondary))', border: '1px solid rgba(14, 165, 233, 0.4)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: '#38bdf8' }}>💧 Acqua Evaporata</span>
                    <span style={{ fontSize: '1.35rem' }}>💧</span>
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                    {waterFmt.main}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#7dd3fc' }}>
                    {formatWaterMetaphor(impact.waterMl)}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 'auto', paddingTop: '4px' }}>
                    Raffreddamento server GPU + produzione elettrica data center.
                  </div>
                </div>

                {/* 2. PENGUINS & POLAR ICE */}
                <div style={{ padding: '1.05rem', borderRadius: '12px', background: 'linear-gradient(160deg, rgba(99, 102, 241, 0.18), var(--bg-secondary))', border: '1px solid rgba(129, 140, 248, 0.45)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: '#a5b4fc' }}>🐧 Ghiaccio dei Pinguini</span>
                    <span style={{ fontSize: '1.35rem' }}>🐧</span>
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                    {iceFmt.main}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#c7d2fe' }}>
                    {formatPenguinMetaphor(impact.penguinsCount, impact.iceCm2)}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 'auto', paddingTop: '4px' }}>
                    Stima ghiaccio marino sciolto (Notz &amp; Stroeve, Science: ~3 m²/t CO₂).
                  </div>
                </div>

                {/* 3. TREES & CO2 */}
                <div style={{ padding: '1.05rem', borderRadius: '12px', background: 'linear-gradient(160deg, rgba(16, 185, 129, 0.16), var(--bg-secondary))', border: '1px solid rgba(16, 185, 129, 0.4)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: '#34d399' }}>🌳 Alberi &amp; CO₂e</span>
                    <span style={{ fontSize: '1.35rem' }}>🌳</span>
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                    {formatCo2(impact.co2Grams)}
                  </div>
                  <div style={{ fontSize: '0.82rem', fontWeight: 700, color: '#6ee7b7' }}>
                    {formatTreeMetaphor(impact.treeHours, impact.treesYear)}
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 'auto', paddingTop: '4px' }}>
                    1 albero maturo assorbe circa 21 kg di CO₂ all&apos;anno (~57,5 g/giorno).
                  </div>
                </div>

                {/* 4. ENERGY & EVERYDAY EQUIVALENTS */}
                <div style={{ padding: '1.05rem', borderRadius: '12px', background: 'linear-gradient(160deg, rgba(245, 158, 11, 0.16), var(--bg-secondary))', border: '1px solid rgba(245, 158, 11, 0.4)', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span style={{ fontSize: '0.74rem', fontWeight: 800, textTransform: 'uppercase', color: '#fbbf24' }}>⚡ Energia &amp; Vita Quotidiana</span>
                    <span style={{ fontSize: '1.35rem' }}>⚡</span>
                  </div>
                  <div style={{ fontSize: '1.75rem', fontWeight: 900, color: 'var(--text-primary)', lineHeight: 1.1 }}>
                    {formatEnergy(impact.energyWh)}
                  </div>
                  <div style={{ fontSize: '0.78rem', fontWeight: 700, color: '#fde68a', display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <span>📱 {fmtNum(impact.phoneCharges, 2)} ricariche</span>
                    <span>· 🚗 {formatDistance(impact.carMeters)} auto</span>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: 'auto', paddingTop: '4px' }}>
                    💡 LED 10W accesa per {impact.ledMinutes >= 60 ? `${fmtNum(impact.ledMinutes / 60, 1)} ore` : `${fmtNum(impact.ledMinutes, 1)} min`} · ☕ {fmtNum(impact.coffees, 2)} caffè
                  </div>
                </div>
              </div>

              {/* Eco Optimization Tips */}
              {promptTips.length > 0 && (
                <div style={{ padding: '0.85rem 1rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.82rem', color: '#34d399', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <Sparkles size={14} /> Come ridurre l&apos;impatto di questo prompt
                  </strong>
                  {promptTips.map((tip, idx) => (
                    <div key={idx} style={{ fontSize: '0.78rem', color: 'var(--text-primary)', lineHeight: 1.45 }}>
                      {tip}
                    </div>
                  ))}
                </div>
              )}

              {/* 10-Model Bar Comparison Chart */}
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.4rem' }}>
                  <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>
                    📊 Confronto dei 10 Modelli sullo stesso prompt ({scalePreset.label})
                  </strong>
                  <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Clicca una riga per selezionare il modello</span>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {modelComparison.map(({ model: m, est, pct }) => {
                    const isSel = m.id === selectedModelId;
                    const w = formatWater(est.waterMl);
                    return (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setSelectedModelId(m.id)}
                        style={{
                          textAlign: 'left',
                          padding: '0.45rem 0.65rem',
                          borderRadius: '8px',
                          border: isSel ? `1.5px solid ${m.badgeColor}` : '1px solid transparent',
                          background: isSel ? `${m.badgeColor}18` : 'var(--bg-primary)',
                          cursor: 'pointer',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '4px'
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', fontSize: '0.76rem' }}>
                          <span style={{ fontWeight: isSel ? 800 : 600, color: 'var(--text-primary)' }}>
                            {m.name} {isSel && '◀'}
                          </span>
                          <span style={{ color: 'var(--text-secondary)', fontSize: '0.72rem', whiteSpace: 'nowrap' }}>
                            💧 <strong style={{ color: '#38bdf8' }}>{w.main}</strong> · 🌳 {formatCo2(est.co2Grams)} · ⚡ {formatEnergy(est.energyWh)}
                          </span>
                        </div>
                        <div style={{ height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.06)', overflow: 'hidden' }}>
                          <div
                            style={{
                              height: '100%',
                              width: `${pct}%`,
                              background: m.badgeColor,
                              borderRadius: 4,
                              transition: 'width 0.25s ease'
                            }}
                          />
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}

          {/* Scientific Methodology Collapsible Footer */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '10px', padding: '0.75rem 1rem' }}>
            <button
              type="button"
              onClick={() => setShowMethod(prev => !prev)}
              style={{ width: '100%', background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 700, padding: 0 }}
            >
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                <Info size={14} /> Metodologia &amp; Fonti Scientifiche della Stima
              </span>
              <span>{showMethod ? '▲ Nascondi' : '▼ Mostra formule'}</span>
            </button>
            {showMethod && (
              <div style={{ marginTop: '0.6rem', fontSize: '0.74rem', color: 'var(--text-secondary)', lineHeight: 1.55, display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                <div>• <strong>Tokenizzazione locale:</strong> ~1 token ogni 3,8 caratteri in italiano (nessun invio a server esterni). Per i modelli <em>Reasoning</em> viene applicato un moltiplicatore di token di ragionamento interno (2,6×–3,4×).</div>
                <div>• <strong>Energia (Wh):</strong> stima per 1.000 token input/output calibrata sui benchmark pubblici (<em>EcoLogits, Epoch AI, Google DeepMind 2025, Luccioni et al.</em>) moltiplicata per il <strong>PUE</strong> del provider (1,09 Google – 1,25 media).</div>
                <div>• <strong>Acqua (mL/L):</strong> somma del raffreddamento evaporativo diretto (WUE 1,45–2,10 L/kWh) e dell&apos;acqua indiretta nella generazione elettrica (~1,2 L/kWh).</div>
                <div>• <strong>Ghiaccio dei Pinguini:</strong> basato sullo studio di <em>Notz &amp; Stroeve (Science)</em> secondo cui ogni tonnellata di CO₂ emessa corrisponde a ~3 m² di perdita di banchisa marina (~0,03 cm² per grammo di CO₂); 1 pinguino imperatore ≈ 0,35 m² di spazio vitale.</div>
                <div>• <strong>Alberi &amp; Auto:</strong> 1 albero maturo assorbe ~21 kg CO₂/anno (~57,5 g/giorno); auto benzina media europea ≈ 120 g CO₂/km; smartphone ≈ 15 Wh/ricarica.</div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
