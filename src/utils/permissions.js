export const APP_TABS = [
  { key: 'kanban', label: 'Kanban', icon: '📋', description: 'Bacheche operative e schede' },
  { key: 'social', label: 'Social', icon: '📅', description: 'Piano editoriale e Feed Editor IG' },
  { key: 'projects', label: 'Progetti', icon: '🏢', description: 'Gestione progetti e task' },
  { key: 'clients', label: 'Clienti', icon: '👥', description: 'Anagrafica clienti e KPI' },
  { key: 'accesses', label: 'Accessi', icon: '🔑', description: 'Cassaforte credenziali e accessi' },
  { key: 'crm', label: 'Commerciale', icon: '🤝', description: 'Pipeline, Opportunità, LWA e Appuntamenti' },
  { key: 'management', label: 'Management', icon: '👑', description: 'Analytics e report direzione' }
];

export function parseAllowedTabs(raw) {
  if (raw === null || raw === undefined || raw === '') return null;
  if (Array.isArray(raw)) return raw.filter(Boolean);
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(Boolean) : null;
  } catch {
    return null;
  }
}

export function getUserAllowedTabs(user) {
  if (!user) return ['kanban'];
  const custom = parseAllowedTabs(user.allowedTabs);
  if (custom !== null) {
    return custom;
  }
  // Default legacy behavior when user has not been manually customized yet
  const defaults = ['kanban', 'social', 'projects', 'clients', 'accesses'];
  if (user.role === 'admin' || user.hasCrmAccess) {
    defaults.push('crm');
  }
  if (user.role === 'admin') {
    defaults.push('management');
  }
  return defaults;
}

export function canAccessTab(user, tabKey) {
  if (!user) return false;
  if (tabKey === 'settings') return true;
  return getUserAllowedTabs(user).includes(tabKey);
}

export function resolveWorkspaceFromBoard(boardName) {
  const clean = String(boardName || '').trim();
  if (!clean) return 'ShinyUp';
  const low = clean.toLowerCase();
  if (low.includes('shinyup')) return 'ShinyUp';
  if (low.includes('daph')) return 'Daphlab';
  if (low.includes('sitoh')) return 'Sitoh!';
  return clean;
}

export function getWorkspaceColor(workspace) {
  const low = String(workspace || '').toLowerCase();
  if (low.includes('daph')) return '#9d4edd';
  if (low.includes('sitoh')) return '#f97316';
  if (low.includes('shinyup')) return '#38bdf8';
  return '#10b981';
}

export const DEFAULT_CRM_STAGES = [
  {
    slug: 'OPPORTUNITA',
    label: '🎯 Opportunità',
    color: '#10b981',
    order: 0,
    followUpDays: 3,
    autoActionHint: 'Verifica leve commerciali e prepara primo approccio'
  },
  {
    slug: 'LEAD',
    label: 'Da Contattare',
    color: '#64748b',
    order: 1,
    followUpDays: 3,
    autoActionHint: 'Primo tentativo di contatto entro 3 giorni'
  },
  {
    slug: 'PRIMO_CONTATTO',
    label: '1° Contatto',
    color: '#3b82f6',
    order: 2,
    followUpDays: 4,
    autoActionHint: 'Ricontatta telefonicamente o via WhatsApp se nessuna risposta'
  },
  {
    slug: 'SECONDO_CONTATTO',
    label: '2° Contatto',
    color: '#6366f1',
    order: 3,
    followUpDays: 5,
    autoActionHint: 'Invia mini-audit o caso studio mirato e fissa call'
  },
  {
    slug: 'TERZO_CONTATTO',
    label: '3° Contatto',
    color: '#a855f7',
    order: 4,
    followUpDays: 7,
    autoActionHint: 'Ultimo follow-up commerciale o parcheggio lead'
  },
  {
    slug: 'PREVENTIVO',
    label: 'Preventivo',
    color: '#f59e0b',
    order: 5,
    followUpDays: 5,
    autoActionHint: 'Chiama per raccogliere feedback sul preventivo inviato'
  },
  {
    slug: 'TRATTATIVA',
    label: 'In Trattativa',
    color: '#ec4899',
    order: 6,
    followUpDays: 7,
    autoActionHint: 'Risolvi ultime obiezioni e fissa chiusura contratto'
  },
  {
    slug: 'VINTO',
    label: 'Vinto',
    color: '#22c55e',
    order: 7,
    followUpDays: 0,
    autoActionHint: 'Converti in Cliente e avvia onboarding'
  },
  {
    slug: 'PERSO',
    label: 'Perso',
    color: '#ef4444',
    order: 8,
    followUpDays: 0,
    autoActionHint: 'Lead archiviato o da risentire nei prossimi mesi'
  },
  {
    slug: 'NO',
    label: '🚫 No',
    color: '#dc2626',
    order: 9,
    followUpDays: 0,
    autoActionHint: 'Ha cliccato "No, non mi interessa" dalla mail Sitoh!'
  }
];

export function getDaysInStage(stageEnteredAt, fallbackDate) {
  const ref = stageEnteredAt || fallbackDate;
  if (!ref) return 0;
  const d = new Date(ref);
  if (Number.isNaN(d.getTime())) return 0;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startRef = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(0, Math.round((startToday - startRef) / (1000 * 60 * 60 * 24)));
}
