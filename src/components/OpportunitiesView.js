"use client";
import React, { useState, useMemo } from 'react';
import {
  Search, Plus, Globe, Phone, Mail, Edit2,
  Trash2, ArrowRightCircle, LayoutGrid, List, X
} from 'lucide-react';
import { POPULAR_GMB_LABELS, searchGmbCategories, GMB_TOTAL_COUNT } from '@/utils/gmbCategories';

function IgIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

function FbIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
    </svg>
  );
}

export const OPPORTUNITY_FLAGS = [
  // Sito & Normativa
  { id: 'DESIGN_BRUTTO', label: 'Design brutto / non moderno', emoji: '🎨', group: 'web', color: '#e11d48' },
  { id: 'SITO_VECCHIO', label: 'Sito vecchio', emoji: '🕸️', group: 'web', color: '#f97316' },
  { id: 'SITO_MALE', label: 'Sito fatto male / non responsive', emoji: '📱', group: 'web', color: '#ef4444' },
  { id: 'SITO_ASSENTE', label: 'Nessun sito web', emoji: '🚫', group: 'web', color: '#dc2626' },
  { id: 'NON_A_NORMA', label: 'Non a norma (GDPR/Cookie)', emoji: '⚖️', group: 'web', color: '#eab308' },
  { id: 'NO_HTTPS', label: 'No HTTPS / Non sicuro', emoji: '🔓', group: 'web', color: '#f43f5e' },
  { id: 'SEO_DEBOLE', label: 'SEO / Google debole', emoji: '🔍', group: 'web', color: '#06b6d4' },
  { id: 'ECOMMERCE', label: 'Opportunità E-commerce', emoji: '🛒', group: 'web', color: '#14b8a6' },
  // Social & Marketing
  { id: 'SOCIAL_PESSIMI', label: 'Social pessimi', emoji: '📉', group: 'social', color: '#ec4899' },
  { id: 'SOCIAL_FERMI', label: 'Social fermi / inattivi', emoji: '⏸️', group: 'social', color: '#a855f7' },
  { id: 'NO_SOCIAL', label: 'Assente sui social', emoji: '📵', group: 'social', color: '#6366f1' },
  { id: 'NO_ADV', label: 'Nessuna ADV attiva', emoji: '📢', group: 'social', color: '#3b82f6' },
  { id: 'BRANDING', label: 'Branding / Foto datate', emoji: '🎨', group: 'social', color: '#8b5cf6' },
  { id: 'NEWSLETTER', label: 'Nessuna Newsletter / DEM', emoji: '✉️', group: 'social', color: '#10b981' }
];

export const PROPOSED_SERVICES = [
  'Sito Web / Restyling',
  'Adeguamento GDPR & Cookie',
  'Gestione Social',
  'Campagne ADV (Meta/Google)',
  'SEO & Google Business',
  'E-commerce',
  'Shooting Foto / Video',
  'Branding & Identità',
  'Newsletter / DEM'
];

export const OPPORTUNITY_STATUSES = [
  { id: 'NUOVA', label: '🆕 Nuova', color: '#3b82f6' },
  { id: 'DA_VALUTARE', label: '🔎 Da valutare', color: '#8b5cf6' },
  { id: 'DA_CONTATTARE', label: '📞 Da contattare', color: '#f59e0b' },
  { id: 'CONTATTATA', label: '✉️ Contattata', color: '#06b6d4' },
  { id: 'CONVERTITA', label: '📌 In Pipeline (Opportunità)', color: '#10b981' },
  { id: 'SCARTATA', label: '🗑️ Scartata', color: '#64748b' }
];

export const OPPORTUNITY_PRIORITIES = [
  { id: 'ALTA', label: '🔥 Alta', color: '#ef4444', bg: 'rgba(239, 68, 68, 0.14)' },
  { id: 'MEDIA', label: '🟡 Media', color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.14)' },
  { id: 'BASSA', label: '🟢 Bassa', color: '#10b981', bg: 'rgba(16, 185, 129, 0.14)' }
];

export const DESIGN_RATING_OPTIONS = [
  { id: 'NONE', label: '— Aspetto non valutato', short: '— Design', color: '#94a3b8', bg: 'rgba(148,163,184,0.14)', impact: '' },
  { id: 'MODERNO', label: '✨ Bello / Moderno', short: '✨ Moderno', color: '#10b981', bg: 'rgba(16,185,129,0.16)', impact: '-15 opp.' },
  { id: 'DATATO', label: '😐 Datato / Migliorabile', short: '😐 Datato', color: '#f59e0b', bg: 'rgba(245,158,11,0.16)', impact: '+25 opp.' },
  { id: 'BRUTTO', label: '💀 Brutto / Obsoleto', short: '💀 Brutto', color: '#ef4444', bg: 'rgba(239,68,68,0.16)', impact: '+45 opp.' }
];

const DESIGN_MAP = Object.fromEntries(DESIGN_RATING_OPTIONS.map(d => [d.id, d]));

function computeOppScoreFromDesign(technicalScore, designRating) {
  const hasTech = technicalScore !== null && technicalScore !== undefined && !isNaN(Number(technicalScore));
  const baseTech = hasTech ? Math.max(0, Math.min(100, Number(technicalScore))) : 60;
  const techOpp = 100 - baseTech;
  if (designRating === 'MODERNO') return Math.max(5, Math.min(100, techOpp - 15));
  if (designRating === 'DATATO') return Math.max(45, Math.min(100, techOpp + 25));
  if (designRating === 'BRUTTO') return Math.max(65, Math.min(100, techOpp + 45));
  return hasTech ? techOpp : null;
}

const FLAG_MAP = Object.fromEntries(OPPORTUNITY_FLAGS.map(f => [f.id, f]));
const STATUS_MAP = Object.fromEntries(OPPORTUNITY_STATUSES.map(s => [s.id, s]));
const PRIORITY_MAP = Object.fromEntries(OPPORTUNITY_PRIORITIES.map(p => [p.id, p]));

function normalizeUrl(url) {
  if (!url) return '';
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

function formatWebsiteLabel(url) {
  if (!url) return '';
  const clean = String(url).trim().replace(/^https?:\/\//i, '').replace(/\/+$/, '');
  return clean.length > 42 ? `${clean.slice(0, 42)}…` : clean;
}

function normalizeInstagramUrl(ig) {
  if (!ig) return '';
  const trimmed = ig.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://instagram.com/${trimmed.replace(/^@/, '')}`;
}

function emptyDraft(currentUser, activeWorkspace = 'ShinyUp') {
  return {
    id: null,
    businessName: '',
    sector: '',
    city: '',
    website: '',
    instagram: '',
    facebook: '',
    contactName: '',
    email: '',
    phone: '',
    brand: activeWorkspace || 'ShinyUp',
    priority: 'MEDIA',
    status: 'NUOVA',
    flags: [],
    services: [],
    designRating: 'NONE',
    technicalScore: null,
    opportunityScore: null,
    notes: '',
    spottedById: currentUser?.id || ''
  };
}

const DEFAULT_CATEGORIES = POPULAR_GMB_LABELS;

export default function OpportunitiesView({
  opportunities = [],
  users = [],
  currentUser,
  activeWorkspace = 'ShinyUp',
  onOpportunityCreated,
  onOpportunityUpdated,
  onOpportunityDeleted,
  onPromoteToLead
}) {
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'table'
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [flagFilter, setFlagFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ACTIVE'); // ACTIVE | ALL | <statusId>
  const [priorityFilter, setPriorityFilter] = useState('ALL');
  const [toastMsg, setToastMsg] = useState('');

  const [editing, setEditing] = useState(null);
  const [showOppGmbDropdown, setShowOppGmbDropdown] = useState(false);
  const [customFlagInput, setCustomFlagInput] = useState('');
  const [saving, setSaving] = useState(false);
  const [promotingId, setPromotingId] = useState(null);

  // KPI metrics
  const stats = useMemo(() => {
    const active = opportunities.filter(o => o.status !== 'SCARTATA' && o.status !== 'CONVERTITA');
    const high = active.filter(o => o.priority === 'ALTA').length;
    const toContact = active.filter(o => o.status === 'DA_CONTATTARE' || o.status === 'NUOVA').length;
    const webIssues = active.filter(o =>
      (o.flags || []).some(f => ['DESIGN_BRUTTO', 'SITO_VECCHIO', 'SITO_MALE', 'SITO_ASSENTE', 'NON_A_NORMA', 'NO_HTTPS'].includes(f))
    ).length;
    const socialIssues = active.filter(o =>
      (o.flags || []).some(f => ['SOCIAL_PESSIMI', 'SOCIAL_FERMI', 'NO_SOCIAL', 'NO_ADV'].includes(f))
    ).length;
    const converted = opportunities.filter(o => o.status === 'CONVERTITA').length;
    return { activeCount: active.length, high, toContact, webIssues, socialIssues, converted };
  }, [opportunities]);

  // Distinct categories with counts for fast filtering
  const categoryStats = useMemo(() => {
    const map = new Map();
    let uncategorized = 0;
    for (const o of opportunities) {
      const raw = String(o.sector || '').trim();
      if (!raw) {
        uncategorized++;
        continue;
      }
      const key = raw.toLowerCase();
      if (!map.has(key)) map.set(key, { key, label: raw, count: 0 });
      map.get(key).count++;
    }
    const list = Array.from(map.values()).sort((a, b) => a.label.localeCompare(b.label, 'it'));
    return { list, uncategorized };
  }, [opportunities]);

  const categorySuggestions = useMemo(() => {
    const seen = new Set();
    const out = [];
    for (const c of [...categoryStats.list.map(x => x.label), ...DEFAULT_CATEGORIES]) {
      const k = c.toLowerCase();
      if (!seen.has(k)) {
        seen.add(k);
        out.push(c);
      }
    }
    return out;
  }, [categoryStats]);

  // Filtered list
  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return opportunities.filter(o => {
      if (statusFilter === 'ACTIVE') {
        if (o.status === 'SCARTATA' || o.status === 'CONVERTITA') return false;
      } else if (statusFilter !== 'ALL' && o.status !== statusFilter) {
        return false;
      }
      if (categoryFilter === 'NONE') {
        if (String(o.sector || '').trim()) return false;
      } else if (categoryFilter !== 'ALL') {
        if (String(o.sector || '').trim().toLowerCase() !== categoryFilter) return false;
      }
      if (priorityFilter !== 'ALL' && o.priority !== priorityFilter) return false;
      if (flagFilter === 'GROUP_WEB') {
        if (!(o.flags || []).some(f => ['DESIGN_BRUTTO', 'SITO_VECCHIO', 'SITO_MALE', 'SITO_ASSENTE', 'NON_A_NORMA', 'NO_HTTPS', 'SEO_DEBOLE', 'ECOMMERCE'].includes(f))) return false;
      } else if (flagFilter === 'GROUP_SOCIAL') {
        if (!(o.flags || []).some(f => ['SOCIAL_PESSIMI', 'SOCIAL_FERMI', 'NO_SOCIAL', 'NO_ADV', 'BRANDING', 'NEWSLETTER'].includes(f))) return false;
      } else if (flagFilter !== 'ALL') {
        if (!(o.flags || []).includes(flagFilter)) return false;
      }
      if (q) {
        const hay = [
          o.businessName,
          o.sector,
          o.city,
          o.contactName,
          o.notes,
          o.website,
          o.instagram,
          ...(o.flags || []).map(f => FLAG_MAP[f]?.label || f),
          ...(o.services || [])
        ].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [opportunities, search, categoryFilter, flagFilter, statusFilter, priorityFilter]);

  const openNew = () => {
    setCustomFlagInput('');
    setEditing(emptyDraft(currentUser, activeWorkspace));
  };

  const openEdit = (opp) => {
    setCustomFlagInput('');
    setEditing({
      ...opp,
      sector: opp.sector || '',
      city: opp.city || '',
      website: opp.website || '',
      instagram: opp.instagram || '',
      facebook: opp.facebook || '',
      contactName: opp.contactName || '',
      email: opp.email || '',
      phone: opp.phone || '',
      notes: opp.notes || '',
      flags: Array.isArray(opp.flags) ? [...opp.flags] : [],
      services: Array.isArray(opp.services) ? [...opp.services] : [],
      designRating: opp.designRating || 'NONE',
      technicalScore: opp.technicalScore ?? null,
      opportunityScore: opp.opportunityScore ?? null,
      spottedById: opp.spottedById || ''
    });
  };

  const toggleFlag = (flagId) => {
    setEditing(prev => {
      if (!prev) return prev;
      const exists = prev.flags.includes(flagId);
      return {
        ...prev,
        flags: exists ? prev.flags.filter(f => f !== flagId) : [...prev.flags, flagId]
      };
    });
  };

  const addCustomFlag = () => {
    const val = customFlagInput.trim();
    if (!val) return;
    setEditing(prev => {
      if (!prev) return prev;
      if (prev.flags.includes(val)) return prev;
      return { ...prev, flags: [...prev.flags, val] };
    });
    setCustomFlagInput('');
  };

  const toggleService = (srv) => {
    setEditing(prev => {
      if (!prev) return prev;
      const exists = prev.services.includes(srv);
      return {
        ...prev,
        services: exists ? prev.services.filter(s => s !== srv) : [...prev.services, srv]
      };
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing?.businessName?.trim()) {
      alert("Inserisci il nome dell'attività.");
      return;
    }
    setSaving(true);
    try {
      const isNew = !editing.id;
      const url = isNew ? '/api/opportunities' : `/api/opportunities/${editing.id}`;
      const res = await fetch(url, {
        method: isNew ? 'POST' : 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(editing)
      });
      const data = await res.json();
      if (!res.ok) {
        alert(data.error || 'Errore salvataggio opportunità');
        return;
      }
      if (isNew) onOpportunityCreated?.(data);
      else onOpportunityUpdated?.(data);
      setEditing(null);
    } catch {
      alert('Errore di connessione');
    } finally {
      setSaving(false);
    }
  };

  const handleQuickDesignChange = async (opp, newDesign) => {
    const newScore = computeOppScoreFromDesign(opp.technicalScore, newDesign);
    let nextFlags = Array.isArray(opp.flags) ? [...opp.flags] : [];
    let nextServices = Array.isArray(opp.services) ? [...opp.services] : [];
    if (newDesign === 'BRUTTO' || newDesign === 'DATATO') {
      if (!nextFlags.includes('DESIGN_BRUTTO')) nextFlags.push('DESIGN_BRUTTO');
      if (!nextServices.includes('Sito Web / Restyling')) nextServices.push('Sito Web / Restyling');
    } else {
      nextFlags = nextFlags.filter(f => f !== 'DESIGN_BRUTTO');
    }
    const nextPriority =
      newScore !== null
        ? (newScore >= 55 ? 'ALTA' : newScore >= 30 ? 'MEDIA' : 'BASSA')
        : opp.priority;

    try {
      const res = await fetch(`/api/opportunities/${opp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          designRating: newDesign,
          opportunityScore: newScore,
          priority: nextPriority,
          flags: nextFlags,
          services: nextServices
        })
      });
      if (res.ok) {
        onOpportunityUpdated?.(await res.json());
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleQuickStatusChange = async (opp, newStatus) => {
    try {
      const res = await fetch(`/api/opportunities/${opp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        const updated = await res.json();
        onOpportunityUpdated?.(updated);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleDelete = async (opp) => {
    if (!window.confirm(`Eliminare definitivamente l'opportunità "${opp.businessName}"?`)) return;
    try {
      const res = await fetch(`/api/opportunities/${opp.id}`, { method: 'DELETE' });
      if (res.ok) {
        onOpportunityDeleted?.(opp.id);
        if (editing?.id === opp.id) setEditing(null);
      }
    } catch {
      alert('Errore eliminazione');
    }
  };

  const handlePromote = async (opp) => {
    if (opp.status === 'CONVERTITA' || promotingId === opp.id) return;
    setPromotingId(opp.id);
    try {
      const flagLabels = (opp.flags || []).map(f => FLAG_MAP[f] ? `${FLAG_MAP[f].emoji} ${FLAG_MAP[f].label}` : `🏷️ ${f}`);
      const notesParts = [
        flagLabels.length ? `Criticità / Flag rilevati:\n- ${flagLabels.join('\n- ')}` : '',
        opp.services?.length ? `Servizi da proporre: ${opp.services.join(', ')}` : '',
        opp.website ? `Sito web: ${opp.website}` : '',
        opp.instagram ? `Instagram: ${opp.instagram}` : '',
        opp.facebook ? `Facebook: ${opp.facebook}` : '',
        opp.sector || opp.city ? `Settore/Zona: ${[opp.sector, opp.city].filter(Boolean).join(' · ')}` : '',
        opp.notes ? `\nNote:\n${opp.notes}` : ''
      ].filter(Boolean).join('\n');

      const leadRes = await fetch('/api/leads', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          companyName: opp.businessName,
          contactName: opp.contactName || '',
          email: opp.email || '',
          phone: opp.phone || '',
          brand: opp.brand || activeWorkspace || 'ShinyUp',
          status: 'OPPORTUNITA', // Passa direttamente nella colonna 🎯 Opportunità (NON nella colonna Lead!)
          source: 'Radar Opportunità',
          notes: notesParts,
          assignedToId: opp.spottedById || currentUser?.id || null
        })
      });

      if (!leadRes.ok) {
        alert('Errore passaggio nella Pipeline');
        return;
      }
      const createdLead = await leadRes.json();

      // Marca l'opportunità come CONVERTITA (in pipeline)
      const oppRes = await fetch(`/api/opportunities/${opp.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'CONVERTITA', convertedLeadId: createdLead.id })
      });
      if (oppRes.ok) {
        onOpportunityUpdated?.(await oppRes.json());
      }
      onPromoteToLead?.(createdLead);
      if (editing?.id === opp.id) setEditing(null);
      setToastMsg(`✅ "${opp.businessName}" aggiunta in Pipeline nella colonna 🎯 Opportunità!`);
      setTimeout(() => setToastMsg(''), 3500);
    } catch {
      alert('Errore durante il passaggio in Pipeline');
    } finally {
      setPromotingId(null);
    }
  };

  const renderFlagChip = (f, small = false) => {
    const def = FLAG_MAP[f];
    const color = def?.color || '#64748b';
    const text = def ? `${def.emoji} ${def.label}` : `🏷️ ${f}`;
    return (
      <span
        key={f}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '4px',
          fontSize: small ? '0.68rem' : '0.72rem',
          fontWeight: 600,
          padding: small ? '2px 6px' : '3px 8px',
          borderRadius: '12px',
          background: `${color}1f`,
          color,
          border: `1px solid ${color}44`,
          whiteSpace: 'nowrap'
        }}
      >
        {text}
      </span>
    );
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, position: 'relative' }}>
      {toastMsg && (
        <div style={{ position: 'fixed', bottom: '1.5rem', right: '1.5rem', zIndex: 10001, background: '#10b981', color: '#fff', padding: '0.65rem 1.1rem', borderRadius: '8px', fontWeight: 700, fontSize: '0.84rem', boxShadow: '0 8px 24px rgba(0,0,0,0.35)' }}>
          {toastMsg}
        </div>
      )}
      {/* KPI Quick-Filter Strip */}
      <div style={{ padding: '0.9rem 2rem', display: 'flex', gap: '0.8rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => { setStatusFilter('ACTIVE'); setPriorityFilter('ALL'); setFlagFilter('ALL'); }}
          style={{ textAlign: 'left', padding: '0.5rem 1rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', borderTop: '3px solid var(--accent-primary)', cursor: 'pointer', color: 'inherit' }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>Opportunità Attive</div>
          <strong style={{ fontSize: '1.15rem' }}>{stats.activeCount}</strong>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('ACTIVE'); setPriorityFilter('ALTA'); setFlagFilter('ALL'); }}
          style={{ textAlign: 'left', padding: '0.5rem 1rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', borderTop: '3px solid #ef4444', cursor: 'pointer', color: 'inherit' }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>🔥 Priorità Alta</div>
          <strong style={{ fontSize: '1.15rem', color: '#ef4444' }}>{stats.high}</strong>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('ACTIVE'); setPriorityFilter('ALL'); setFlagFilter('GROUP_WEB'); }}
          style={{ textAlign: 'left', padding: '0.5rem 1rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', borderTop: '3px solid #f97316', cursor: 'pointer', color: 'inherit' }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>🕸️ Sito / GDPR</div>
          <strong style={{ fontSize: '1.15rem', color: '#f97316' }}>{stats.webIssues}</strong>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('ACTIVE'); setPriorityFilter('ALL'); setFlagFilter('GROUP_SOCIAL'); }}
          style={{ textAlign: 'left', padding: '0.5rem 1rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', borderTop: '3px solid #ec4899', cursor: 'pointer', color: 'inherit' }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>📉 Social / ADV</div>
          <strong style={{ fontSize: '1.15rem', color: '#ec4899' }}>{stats.socialIssues}</strong>
        </button>

        <button
          type="button"
          onClick={() => { setStatusFilter('CONVERTITA'); setPriorityFilter('ALL'); setFlagFilter('ALL'); }}
          style={{ textAlign: 'left', padding: '0.5rem 1rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', borderTop: '3px solid #10b981', cursor: 'pointer', color: 'inherit' }}
        >
          <div style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', textTransform: 'uppercase' }}>📌 In Pipeline (Opp.)</div>
          <strong style={{ fontSize: '1.15rem', color: '#10b981' }}>{stats.converted}</strong>
        </button>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.6rem', alignItems: 'center' }}>
          <button
            type="button"
            onClick={openNew}
            style={{ padding: '0.55rem 1.1rem', background: 'linear-gradient(135deg, #10b981, #059669)', border: 'none', color: '#fff', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', display: 'flex', alignItems: 'center', gap: '0.4rem', boxShadow: '0 2px 10px rgba(16,185,129,0.28)' }}
          >
            <Plus size={16} /> Nuova Opportunità
          </button>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div style={{ padding: '0.8rem 2rem', display: 'flex', gap: '0.6rem', flexWrap: 'wrap', alignItems: 'center', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-primary)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.35rem 0.7rem', flex: '1 1 220px', maxWidth: '340px' }}>
          <Search size={14} color="var(--text-secondary)" />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Cerca attività, città, settore, note…"
            style={{ border: 'none', background: 'transparent', color: 'var(--text-primary)', outline: 'none', width: '100%', fontSize: '0.84rem' }}
          />
          {search && (
            <button type="button" onClick={() => setSearch('')} style={{ border: 'none', background: 'transparent', color: 'var(--text-secondary)', cursor: 'pointer', padding: 0 }}>
              <X size={13} />
            </button>
          )}
        </div>

        <select
          value={categoryFilter}
          onChange={e => setCategoryFilter(e.target.value)}
          style={{
            padding: '0.42rem 0.6rem',
            borderRadius: '6px',
            border: categoryFilter !== 'ALL' ? '1px solid #8b5cf6' : '1px solid var(--border-color)',
            background: categoryFilter !== 'ALL' ? 'rgba(139, 92, 246, 0.14)' : 'var(--bg-secondary)',
            color: 'var(--text-primary)',
            fontSize: '0.82rem',
            fontWeight: categoryFilter !== 'ALL' ? 700 : 400
          }}
        >
          <option value="ALL">📂 Tutte le Categorie</option>
          {categoryStats.list.map(cat => (
            <option key={cat.key} value={cat.key}>
              {cat.label} ({cat.count})
            </option>
          ))}
          {categoryStats.uncategorized > 0 && (
            <option value="NONE">— Senza categoria ({categoryStats.uncategorized})</option>
          )}
        </select>

        <select value={flagFilter} onChange={e => setFlagFilter(e.target.value)} style={{ padding: '0.42rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}>
          <option value="ALL">🏷️ Tutti i Flag</option>
          <option value="GROUP_WEB">🕸️ Tutti i problemi Sito / GDPR</option>
          <option value="GROUP_SOCIAL">📉 Tutti i problemi Social / ADV</option>
          <optgroup label="Flag specifici">
            {OPPORTUNITY_FLAGS.map(f => (
              <option key={f.id} value={f.id}>{f.emoji} {f.label}</option>
            ))}
          </optgroup>
        </select>

        <select value={statusFilter} onChange={e => setStatusFilter(e.target.value)} style={{ padding: '0.42rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}>
          <option value="ACTIVE">Solo Attive (no scartate/convertite)</option>
          <option value="ALL">Tutti gli Stati</option>
          {OPPORTUNITY_STATUSES.map(s => (
            <option key={s.id} value={s.id}>{s.label}</option>
          ))}
        </select>

        <select value={priorityFilter} onChange={e => setPriorityFilter(e.target.value)} style={{ padding: '0.42rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}>
          <option value="ALL">Tutte le Priorità</option>
          {OPPORTUNITY_PRIORITIES.map(p => (
            <option key={p.id} value={p.id}>{p.label}</option>
          ))}
        </select>

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.3rem', background: 'var(--bg-secondary)', padding: '3px', borderRadius: '6px', border: '1px solid var(--border-color)' }}>
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            title="Vista Schede"
            style={{ border: 'none', borderRadius: '4px', padding: '0.3rem 0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', background: viewMode === 'cards' ? 'var(--accent-primary)' : 'transparent', color: viewMode === 'cards' ? '#0f172a' : 'var(--text-secondary)', fontWeight: 600 }}
          >
            <LayoutGrid size={14} /> Schede
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            title="Vista Tabella"
            style={{ border: 'none', borderRadius: '4px', padding: '0.3rem 0.5rem', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', background: viewMode === 'table' ? 'var(--accent-primary)' : 'transparent', color: viewMode === 'table' ? '#0f172a' : 'var(--text-secondary)', fontWeight: 600 }}
          >
            <List size={14} /> Tabella
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div style={{ padding: '1.2rem 2rem 2rem', overflowY: 'auto', flex: 1 }}>
        {filtered.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '3.5rem 1rem', color: 'var(--text-secondary)', border: '1px dashed var(--border-color)', borderRadius: '12px', background: 'var(--bg-secondary)' }}>
            <div style={{ fontSize: '2.5rem', marginBottom: '0.6rem' }}>🎯</div>
            <h3 style={{ margin: '0 0 0.4rem', color: 'var(--text-primary)' }}>Nessuna opportunità trovata</h3>
            <p style={{ margin: '0 auto 1.2rem', maxWidth: '460px', fontSize: '0.88rem' }}>
              Quando incontri un&apos;attività con un sito vecchio, non a norma GDPR, social trascurati o un potenziale da sviluppare, salvala qui con flag e note per contattarla al momento giusto.
            </p>
            <button
              type="button"
              onClick={openNew}
              style={{ padding: '0.55rem 1.2rem', background: '#10b981', border: 'none', color: '#fff', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold' }}
            >
              + Aggiungi la prima Opportunità
            </button>
          </div>
        ) : viewMode === 'cards' ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '1rem' }}>
            {filtered.map(opp => {
              const pri = PRIORITY_MAP[opp.priority] || PRIORITY_MAP.MEDIA;
              const st = STATUS_MAP[opp.status] || STATUS_MAP.NUOVA;
              return (
                <div
                  key={opp.id}
                  style={{
                    background: 'var(--bg-elevated)',
                    border: '1px solid var(--border-color)',
                    borderLeft: `4px solid ${pri.color}`,
                    borderRadius: '10px',
                    padding: '1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.7rem',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                  }}
                >
                  {/* Top Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.5rem' }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: '1rem', color: 'var(--text-primary)', wordBreak: 'break-word' }}>{opp.businessName}</strong>
                        <span style={{ fontSize: '0.65rem', fontWeight: 700, textTransform: 'uppercase', padding: '1px 6px', borderRadius: '4px', background: opp.brand === 'Daphlab' ? 'rgba(109,46,55,0.25)' : 'rgba(161,189,207,0.2)', color: opp.brand === 'Daphlab' ? '#f4a2ad' : '#a1bdcf' }}>
                          {opp.brand}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap', marginTop: '4px' }}>
                        {opp.sector ? (
                          <button
                            type="button"
                            onClick={() => setCategoryFilter(prev => (prev === opp.sector.trim().toLowerCase() ? 'ALL' : opp.sector.trim().toLowerCase()))}
                            title="Clicca per filtrare per questa categoria"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              padding: '2px 8px',
                              borderRadius: '12px',
                              background: 'rgba(139, 92, 246, 0.16)',
                              color: '#c4b5fd',
                              border: '1px solid rgba(139, 92, 246, 0.4)',
                              cursor: 'pointer'
                            }}
                          >
                            📂 {opp.sector}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEdit(opp)}
                            title="Aggiungi una categoria a questa attività"
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              fontSize: '0.68rem',
                              padding: '1px 7px',
                              borderRadius: '12px',
                              background: 'transparent',
                              color: 'var(--text-secondary)',
                              border: '1px dashed var(--border-color)',
                              cursor: 'pointer'
                            }}
                          >
                            + Categoria
                          </button>
                        )}
                        {opp.city && (
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                            📍 {opp.city}
                          </span>
                        )}
                      </div>
                      {opp.website && (
                        <a
                          href={normalizeUrl(opp.website)}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.78rem', fontWeight: 600, color: 'var(--accent-primary)', textDecoration: 'none', marginTop: '4px', wordBreak: 'break-all' }}
                        >
                          <Globe size={12} /> {formatWebsiteLabel(opp.website)}
                        </a>
                      )}
                    </div>

                    <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', borderRadius: '12px', background: pri.bg, color: pri.color, whiteSpace: 'nowrap' }}>
                      {pri.label}
                    </span>
                  </div>

                  {/* Visual Score & Design Breakdown (Tecnico vs Estetica) */}
                  {(() => {
                    const dRating = opp.designRating || 'NONE';
                    const dMeta = DESIGN_MAP[dRating] || DESIGN_MAP.NONE;
                    const hasTech = opp.technicalScore !== null && opp.technicalScore !== undefined;
                    const hasOpp = opp.opportunityScore !== null && opp.opportunityScore !== undefined;
                    const siteQuality = hasOpp ? Math.max(0, 100 - opp.opportunityScore) : null;
                    const isDesignPullDown = hasTech && opp.technicalScore >= 65 && (dRating === 'BRUTTO' || dRating === 'DATATO');

                    return (
                      <div style={{ padding: '0.5rem 0.65rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: `1px solid ${isDesignPullDown ? 'rgba(239,68,68,0.45)' : 'var(--border-color)'}`, display: 'flex', flexDirection: 'column', gap: '5px' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px', flexWrap: 'wrap', fontSize: '0.72rem' }}>
                          <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                            {hasTech && (
                              <span style={{ fontWeight: 700, color: opp.technicalScore >= 70 ? '#10b981' : opp.technicalScore >= 45 ? '#f59e0b' : '#ef4444' }}>
                                ⚙️ Tecnico {opp.technicalScore}/100
                              </span>
                            )}
                            <select
                              value={dRating}
                              onChange={e => handleQuickDesignChange(opp, e.target.value)}
                              title="Valutazione estetica / design del sito (incide sullo score)"
                              style={{
                                fontSize: '0.7rem',
                                fontWeight: dRating !== 'NONE' ? 700 : 500,
                                padding: '2px 6px',
                                borderRadius: '6px',
                                border: `1px solid ${dMeta.color}66`,
                                background: dMeta.bg,
                                color: dRating !== 'NONE' ? dMeta.color : 'var(--text-secondary)',
                                cursor: 'pointer'
                              }}
                            >
                              {DESIGN_RATING_OPTIONS.map(opt => (
                                <option key={opt.id} value={opt.id} style={{ background: '#1e293b', color: '#fff' }}>
                                  🎨 {opt.short}
                                </option>
                              ))}
                            </select>
                          </div>

                          {hasOpp && (
                            <span style={{ fontWeight: 800, color: siteQuality >= 70 ? '#10b981' : siteQuality >= 45 ? '#f59e0b' : '#ef4444', whiteSpace: 'nowrap' }}>
                              Sito {siteQuality}/100 · <span style={{ color: opp.opportunityScore >= 55 ? '#ef4444' : opp.opportunityScore >= 30 ? '#f59e0b' : '#10b981' }}>Opp. {opp.opportunityScore}</span>
                            </span>
                          )}
                        </div>

                        {isDesignPullDown && (
                          <div style={{ fontSize: '0.7rem', color: '#fca5a5', background: 'rgba(239,68,68,0.12)', padding: '3px 7px', borderRadius: '5px', fontWeight: 600 }}>
                            🎨 Tecnico OK ({opp.technicalScore}/100), ma penalizzato dal Design ({dMeta.short}) → alta leva restyling!
                          </div>
                        )}
                      </div>
                    );
                  })()}

                  {/* Flags */}
                  {opp.flags?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '5px' }}>
                      {opp.flags.map(f => renderFlagChip(f))}
                    </div>
                  )}

                  {/* Proposed Services */}
                  {opp.services?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-secondary)', marginRight: '2px' }}>Proporre:</span>
                      {opp.services.map(s => (
                        <span key={s} style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '4px', background: 'rgba(161, 189, 207, 0.12)', border: '1px solid var(--border-color)', color: 'var(--text-primary)' }}>
                          {s}
                        </span>
                      ))}
                    </div>
                  )}

                  {/* Quick Links & Contacts */}
                  {(opp.website || opp.instagram || opp.facebook || opp.phone || opp.email || opp.contactName) && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', fontSize: '0.75rem' }}>
                      {opp.website && (
                        <a href={normalizeUrl(opp.website)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--accent-primary)', textDecoration: 'none', maxWidth: '100%' }}>
                          <Globe size={12} /> {formatWebsiteLabel(opp.website)}
                        </a>
                      )}
                      {opp.instagram && (
                        <a href={normalizeInstagramUrl(opp.instagram)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: '#ec4899', textDecoration: 'none' }}>
                          <IgIcon size={12} /> IG
                        </a>
                      )}
                      {opp.facebook && (
                        <a href={normalizeUrl(opp.facebook)} target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: '#3b82f6', textDecoration: 'none' }}>
                          <FbIcon size={12} /> FB
                        </a>
                      )}
                      {opp.phone && (
                        <a href={`tel:${opp.phone}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', textDecoration: 'none' }}>
                          <Phone size={12} /> {opp.phone}
                        </a>
                      )}
                      {opp.email && (
                        <a href={`mailto:${opp.email}`} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '6px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', textDecoration: 'none' }}>
                          <Mail size={12} /> Email
                        </a>
                      )}
                    </div>
                  )}

                  {/* Notes */}
                  {opp.notes && (
                    <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)', background: 'var(--bg-secondary)', padding: '0.55rem 0.7rem', borderRadius: '6px', whiteSpace: 'pre-wrap', lineHeight: 1.4, maxHeight: '95px', overflowY: 'auto' }}>
                      {opp.notes}
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div style={{ marginTop: 'auto', paddingTop: '0.6rem', borderTop: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                    <select
                      value={opp.status}
                      onChange={e => handleQuickStatusChange(opp, e.target.value)}
                      style={{ fontSize: '0.74rem', fontWeight: 600, padding: '4px 6px', borderRadius: '6px', border: `1px solid ${st.color}66`, background: `${st.color}18`, color: 'var(--text-primary)', cursor: 'pointer' }}
                    >
                      {OPPORTUNITY_STATUSES.map(s => (
                        <option key={s.id} value={s.id} style={{ background: '#1e293b', color: '#fff' }}>{s.label}</option>
                      ))}
                    </select>

                    <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
                      <label
                        title={
                          opp.status === 'CONVERTITA'
                            ? 'Già presente in Pipeline (colonna 🎯 Opportunità)'
                            : 'Spunta per inviare automaticamente in Pipeline nella colonna 🎯 Opportunità (non Lead)'
                        }
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          padding: '4px 9px',
                          borderRadius: '6px',
                          border: opp.status === 'CONVERTITA' ? '1px solid rgba(16,185,129,0.5)' : '1px solid rgba(16,185,129,0.65)',
                          background: opp.status === 'CONVERTITA' ? 'rgba(16,185,129,0.16)' : 'rgba(16,185,129,0.08)',
                          color: '#34d399',
                          fontSize: '0.73rem',
                          fontWeight: 700,
                          cursor: opp.status === 'CONVERTITA' ? 'default' : 'pointer',
                          userSelect: 'none'
                        }}
                      >
                        <input
                          type="checkbox"
                          checked={opp.status === 'CONVERTITA'}
                          disabled={opp.status === 'CONVERTITA' || promotingId === opp.id}
                          onChange={() => handlePromote(opp)}
                          style={{ accentColor: '#10b981', cursor: opp.status === 'CONVERTITA' ? 'default' : 'pointer', margin: 0 }}
                        />
                        {promotingId === opp.id
                          ? 'Invio…'
                          : opp.status === 'CONVERTITA'
                            ? 'In Pipeline'
                            : 'In Pipeline'}
                      </label>
                      <button
                        type="button"
                        onClick={() => openEdit(opp)}
                        title="Modifica"
                        style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Edit2 size={13} />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(opp)}
                        title="Elimina"
                        style={{ padding: '5px 7px', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', cursor: 'pointer', display: 'inline-flex', alignItems: 'center' }}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Compact Table View */
          <div style={{ overflowX: 'auto', border: '1px solid var(--border-color)', borderRadius: '10px', background: 'var(--bg-elevated)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)', fontSize: '0.74rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.7rem 0.9rem' }}>Attività</th>
                  <th style={{ padding: '0.7rem 0.6rem' }}>Categoria</th>
                  <th style={{ padding: '0.7rem 0.6rem' }}>Priorità</th>
                  <th style={{ padding: '0.7rem 0.6rem' }}>Flag / Criticità</th>
                  <th style={{ padding: '0.7rem 0.6rem' }}>Link</th>
                  <th style={{ padding: '0.7rem 0.6rem' }}>Note</th>
                  <th style={{ padding: '0.7rem 0.6rem' }}>Stato</th>
                  <th style={{ padding: '0.7rem 0.9rem', textAlign: 'right' }}>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(opp => {
                  const pri = PRIORITY_MAP[opp.priority] || PRIORITY_MAP.MEDIA;
                  return (
                    <tr key={opp.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.65rem 0.9rem' }}>
                        <strong style={{ color: 'var(--text-primary)' }}>{opp.businessName}</strong>
                        {opp.website && (
                          <div style={{ marginTop: '2px' }}>
                            <a href={normalizeUrl(opp.website)} target="_blank" rel="noopener noreferrer" style={{ fontSize: '0.74rem', color: 'var(--accent-primary)', textDecoration: 'none' }}>
                              🌐 {formatWebsiteLabel(opp.website)}
                            </a>
                          </div>
                        )}
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                          {[opp.city, opp.brand].filter(Boolean).join(' · ')}
                        </div>
                      </td>
                      <td style={{ padding: '0.65rem 0.6rem', whiteSpace: 'nowrap' }}>
                        {opp.sector ? (
                          <button
                            type="button"
                            onClick={() => setCategoryFilter(prev => (prev === opp.sector.trim().toLowerCase() ? 'ALL' : opp.sector.trim().toLowerCase()))}
                            style={{ fontSize: '0.72rem', fontWeight: 700, padding: '2px 8px', borderRadius: '10px', background: 'rgba(139, 92, 246, 0.16)', color: '#c4b5fd', border: '1px solid rgba(139, 92, 246, 0.4)', cursor: 'pointer' }}
                          >
                            📂 {opp.sector}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => openEdit(opp)}
                            style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '8px', background: 'transparent', color: 'var(--text-secondary)', border: '1px dashed var(--border-color)', cursor: 'pointer' }}
                          >
                            + Categoria
                          </button>
                        )}
                      </td>
                      <td style={{ padding: '0.65rem 0.6rem' }}>
                        <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 7px', borderRadius: '10px', background: pri.bg, color: pri.color, whiteSpace: 'nowrap' }}>
                          {pri.label}
                        </span>
                      </td>
                      <td style={{ padding: '0.65rem 0.6rem', maxWidth: '280px' }}>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px' }}>
                          {(opp.flags || []).map(f => renderFlagChip(f, true))}
                        </div>
                      </td>
                      <td style={{ padding: '0.65rem 0.6rem', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', gap: '6px' }}>
                          {opp.website && <a href={normalizeUrl(opp.website)} target="_blank" rel="noopener noreferrer" title="Sito Web" style={{ color: 'var(--accent-primary)' }}><Globe size={15} /></a>}
                          {opp.instagram && <a href={normalizeInstagramUrl(opp.instagram)} target="_blank" rel="noopener noreferrer" title="Instagram" style={{ color: '#ec4899' }}><IgIcon size={15} /></a>}
                          {opp.facebook && <a href={normalizeUrl(opp.facebook)} target="_blank" rel="noopener noreferrer" title="Facebook" style={{ color: '#3b82f6' }}><FbIcon size={15} /></a>}
                          {opp.phone && <a href={`tel:${opp.phone}`} title={opp.phone} style={{ color: 'var(--text-primary)' }}><Phone size={15} /></a>}
                          {opp.email && <a href={`mailto:${opp.email}`} title={opp.email} style={{ color: 'var(--text-primary)' }}><Mail size={15} /></a>}
                        </div>
                      </td>
                      <td style={{ padding: '0.65rem 0.6rem', maxWidth: '220px', color: 'var(--text-secondary)', fontSize: '0.76rem' }}>
                        <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                          {opp.notes || '—'}
                        </div>
                      </td>
                      <td style={{ padding: '0.65rem 0.6rem' }}>
                        <select
                          value={opp.status}
                          onChange={e => handleQuickStatusChange(opp, e.target.value)}
                          style={{ fontSize: '0.74rem', padding: '3px 6px', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                        >
                          {OPPORTUNITY_STATUSES.map(s => (
                            <option key={s.id} value={s.id}>{s.label}</option>
                          ))}
                        </select>
                      </td>
                      <td style={{ padding: '0.65rem 0.9rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '5px', alignItems: 'center' }}>
                          <label
                            title={
                              opp.status === 'CONVERTITA'
                                ? 'Già in Pipeline (colonna 🎯 Opportunità)'
                                : 'Spunta per inviare in Pipeline nella colonna 🎯 Opportunità'
                            }
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '3px 7px',
                              borderRadius: '5px',
                              border: '1px solid rgba(16,185,129,0.55)',
                              background: opp.status === 'CONVERTITA' ? 'rgba(16,185,129,0.18)' : 'rgba(16,185,129,0.08)',
                              color: '#34d399',
                              fontSize: '0.71rem',
                              fontWeight: 700,
                              cursor: opp.status === 'CONVERTITA' ? 'default' : 'pointer'
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={opp.status === 'CONVERTITA'}
                              disabled={opp.status === 'CONVERTITA' || promotingId === opp.id}
                              onChange={() => handlePromote(opp)}
                              style={{ accentColor: '#10b981', margin: 0 }}
                            />
                            {promotingId === opp.id ? '…' : 'Pipeline'}
                          </label>
                          <button type="button" onClick={() => openEdit(opp)} style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', cursor: 'pointer' }}>
                            <Edit2 size={13} />
                          </button>
                          <button type="button" onClick={() => handleDelete(opp)} style={{ padding: '4px 7px', borderRadius: '5px', border: '1px solid rgba(239,68,68,0.35)', background: 'rgba(239,68,68,0.08)', color: '#ef4444', cursor: 'pointer' }}>
                            <Trash2 size={13} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {editing && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.7)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setEditing(null)}
        >
          <div
            style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '12px', width: '720px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem' }}>
              <h2 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--text-primary)' }}>
                {editing.id ? `🎯 Modifica Opportunità — ${editing.businessName}` : '🎯 Nuova Opportunità da Contattare'}
              </h2>
              <button type="button" onClick={() => setEditing(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {/* Basic Info */}
              <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: '0.7rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Nome Attività / Azienda *</label>
                  <input
                    required
                    value={editing.businessName}
                    onChange={e => setEditing(p => ({ ...p, businessName: e.target.value }))}
                    placeholder="es. Hotel Belvedere, Ristorante Da Mario…"
                    style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                  />
                </div>
                <div style={{ position: 'relative' }}>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>📂 Categoria Attività (GMB)</label>
                  <input
                    value={editing.sector}
                    onFocus={() => setShowOppGmbDropdown(true)}
                    onBlur={() => setTimeout(() => setShowOppGmbDropdown(false), 180)}
                    onChange={e => { setEditing(p => ({ ...p, sector: e.target.value })); setShowOppGmbDropdown(true); }}
                    placeholder="es. Cantiere navale, Hotel, Pizzeria…"
                    style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                  />
                  {showOppGmbDropdown && (
                    <div
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 4px)',
                        left: 0,
                        minWidth: '280px',
                        maxHeight: '220px',
                        overflowY: 'auto',
                        background: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderRadius: '8px',
                        boxShadow: '0 10px 25px rgba(0,0,0,0.45)',
                        zIndex: 600,
                        padding: '0.25rem'
                      }}
                    >
                      <div style={{ padding: '0.22rem 0.45rem', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-secondary)', borderBottom: '1px solid var(--border-color)', marginBottom: '2px' }}>
                        📍 {GMB_TOTAL_COUNT.toLocaleString('it-IT')} Categorie GMB (o scrivi a mano)
                      </div>
                      {searchGmbCategories(editing.sector, 30).map(cat => (
                        <button
                          key={cat.gcid}
                          type="button"
                          onMouseDown={(e) => {
                            e.preventDefault();
                            setEditing(p => ({ ...p, sector: cat.label }));
                            setShowOppGmbDropdown(false);
                          }}
                          style={{ width: '100%', textAlign: 'left', padding: '0.32rem 0.45rem', borderRadius: '5px', border: 'none', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer', fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', gap: '6px' }}
                        >
                          <span style={{ fontWeight: 600 }}>{cat.label}</span>
                          <span style={{ fontSize: '0.62rem', color: 'var(--text-secondary)', fontFamily: 'monospace' }}>{cat.gcid}</span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Città / Zona</label>
                  <input
                    value={editing.city}
                    onChange={e => setEditing(p => ({ ...p, city: e.target.value }))}
                    placeholder="es. Firenze, Milano…"
                    style={{ width: '100%', padding: '0.5rem 0.7rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}
                  />
                </div>
              </div>

              {/* Brand / Priority / Status / Design Rating */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '0.7rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Spazio / Brand</label>
                  <select value={editing.brand} onChange={e => setEditing(p => ({ ...p, brand: e.target.value }))} style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                    {Array.from(new Set([activeWorkspace, editing.brand, 'ShinyUp', 'Daphlab', 'Sitoh!'].filter(Boolean))).map(ws => (
                      <option key={ws} value={ws}>{ws}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>🎨 Aspetto / Design Sito</label>
                  <select
                    value={editing.designRating || 'NONE'}
                    onChange={e => {
                      const val = e.target.value;
                      setEditing(p => {
                        const newScore = computeOppScoreFromDesign(p.technicalScore, val);
                        let nextFlags = [...(p.flags || [])];
                        let nextServices = [...(p.services || [])];
                        if (val === 'BRUTTO' || val === 'DATATO') {
                          if (!nextFlags.includes('DESIGN_BRUTTO')) nextFlags.push('DESIGN_BRUTTO');
                          if (!nextServices.includes('Sito Web / Restyling')) nextServices.push('Sito Web / Restyling');
                        } else {
                          nextFlags = nextFlags.filter(f => f !== 'DESIGN_BRUTTO');
                        }
                        const nextPriority =
                          newScore !== null
                            ? (newScore >= 55 ? 'ALTA' : newScore >= 30 ? 'MEDIA' : 'BASSA')
                            : p.priority;
                        return {
                          ...p,
                          designRating: val,
                          opportunityScore: newScore,
                          priority: nextPriority,
                          flags: nextFlags,
                          services: nextServices
                        };
                      });
                    }}
                    style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: `1px solid ${(DESIGN_MAP[editing.designRating || 'NONE'] || DESIGN_MAP.NONE).color}`, background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 600 }}
                  >
                    {DESIGN_RATING_OPTIONS.map(d => (
                      <option key={d.id} value={d.id}>{d.label}{d.impact ? ` (${d.impact})` : ''}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Priorità</label>
                  <select value={editing.priority} onChange={e => setEditing(p => ({ ...p, priority: e.target.value }))} style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                    {OPPORTUNITY_PRIORITIES.map(p => <option key={p.id} value={p.id}>{p.label}</option>)}
                  </select>
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>Stato</label>
                  <select value={editing.status} onChange={e => setEditing(p => ({ ...p, status: e.target.value }))} style={{ width: '100%', padding: '0.5rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }}>
                    {OPPORTUNITY_STATUSES.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
                  </select>
                </div>
              </div>

              {/* Live Score Preview inside Modal if Technical or Design score is set */}
              {(editing.technicalScore !== null || editing.opportunityScore !== null || (editing.designRating && editing.designRating !== 'NONE')) && (() => {
                const tech = editing.technicalScore;
                const oppS = editing.opportunityScore;
                const qual = oppS !== null && oppS !== undefined ? Math.max(0, 100 - oppS) : null;
                const dMeta = DESIGN_MAP[editing.designRating || 'NONE'] || DESIGN_MAP.NONE;
                const isPull = tech !== null && tech >= 65 && (editing.designRating === 'BRUTTO' || editing.designRating === 'DATATO');
                return (
                  <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: isPull ? 'rgba(239,68,68,0.1)' : 'var(--bg-secondary)', border: `1px solid ${isPull ? 'rgba(239,68,68,0.4)' : 'var(--border-color)'}`, fontSize: '0.78rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
                    <span>
                      {tech !== null && <>⚙️ Salute Tecnica: <strong>{tech}/100</strong> · </>}
                      🎨 Design: <strong style={{ color: dMeta.color }}>{dMeta.label}</strong>
                      {isPull && <span style={{ color: '#fca5a5', marginLeft: 6 }}>(Tecnico OK, ma penalizzato dall&apos;estetica!)</span>}
                    </span>
                    {oppS !== null && (
                      <strong style={{ color: oppS >= 55 ? '#ef4444' : oppS >= 30 ? '#f59e0b' : '#10b981' }}>
                        Qualità Sito {qual}/100 · 🎯 Opp. {oppS}/100
                      </strong>
                    )}
                  </div>
                );
              })()}

              {/* Flags Section */}
              <div style={{ padding: '0.9rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 700, marginBottom: '0.55rem', color: 'var(--text-primary)' }}>
                  🚩 Flag &amp; Criticità rilevate (clicca per selezionare)
                </div>

                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Sito Web &amp; Normativa</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '0.75rem' }}>
                  {OPPORTUNITY_FLAGS.filter(f => f.group === 'web').map(f => {
                    const active = editing.flags.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFlag(f.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '16px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: active ? `1.5px solid ${f.color}` : '1px solid var(--border-color)',
                          background: active ? `${f.color}28` : 'var(--bg-primary)',
                          color: active ? f.color : 'var(--text-secondary)',
                          transition: 'all 0.15s'
                        }}
                      >
                        {active ? '✓ ' : ''}{f.emoji} {f.label}
                      </button>
                    );
                  })}
                </div>

                <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', textTransform: 'uppercase', marginBottom: '0.35rem' }}>Social, ADV &amp; Branding</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: '0.75rem' }}>
                  {OPPORTUNITY_FLAGS.filter(f => f.group === 'social').map(f => {
                    const active = editing.flags.includes(f.id);
                    return (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => toggleFlag(f.id)}
                        style={{
                          padding: '5px 10px',
                          borderRadius: '16px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: active ? `1.5px solid ${f.color}` : '1px solid var(--border-color)',
                          background: active ? `${f.color}28` : 'var(--bg-primary)',
                          color: active ? f.color : 'var(--text-secondary)',
                          transition: 'all 0.15s'
                        }}
                      >
                        {active ? '✓ ' : ''}{f.emoji} {f.label}
                      </button>
                    );
                  })}
                </div>

                {/* Custom Flags */}
                <div style={{ display: 'flex', gap: '6px', alignItems: 'center', flexWrap: 'wrap' }}>
                  {editing.flags.filter(f => !FLAG_MAP[f]).map(cf => (
                    <span key={cf} style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 8px', borderRadius: '12px', background: 'rgba(161,189,207,0.2)', fontSize: '0.74rem', fontWeight: 600 }}>
                      🏷️ {cf}
                      <button type="button" onClick={() => toggleFlag(cf)} style={{ border: 'none', background: 'transparent', color: 'inherit', cursor: 'pointer', padding: 0 }}>×</button>
                    </span>
                  ))}
                  <input
                    type="text"
                    value={customFlagInput}
                    onChange={e => setCustomFlagInput(e.target.value)}
                    onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomFlag(); } }}
                    placeholder="+ Aggiungi flag personalizzato…"
                    style={{ padding: '4px 8px', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.76rem', width: '210px' }}
                  />
                  {customFlagInput.trim() && (
                    <button type="button" onClick={addCustomFlag} style={{ padding: '4px 10px', borderRadius: '6px', border: 'none', background: 'var(--accent-primary)', color: '#0f172a', fontWeight: 700, fontSize: '0.74rem', cursor: 'pointer' }}>
                      Aggiungi
                    </button>
                  )}
                </div>
              </div>

              {/* Proposed Services */}
              <div>
                <label style={{ display: 'block', fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px' }}>
                  💼 Servizi da proporre
                </label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                  {PROPOSED_SERVICES.map(srv => {
                    const active = editing.services.includes(srv);
                    return (
                      <button
                        key={srv}
                        type="button"
                        onClick={() => toggleService(srv)}
                        style={{
                          padding: '4px 10px',
                          borderRadius: '6px',
                          fontSize: '0.75rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                          border: active ? '1px solid #10b981' : '1px solid var(--border-color)',
                          background: active ? 'rgba(16,185,129,0.18)' : 'var(--bg-secondary)',
                          color: active ? '#10b981' : 'var(--text-secondary)'
                        }}
                      >
                        {active ? '✓ ' : '+ '}{srv}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Links & Contact Details */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '0.7rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>🌐 Sito Web</label>
                  <input value={editing.website} onChange={e => setEditing(p => ({ ...p, website: e.target.value }))} placeholder="www.esempio.it" style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>📸 Instagram (@handle o link)</label>
                  <input value={editing.instagram} onChange={e => setEditing(p => ({ ...p, instagram: e.target.value }))} placeholder="@profilo" style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>📘 Facebook / Altro link</label>
                  <input value={editing.facebook} onChange={e => setEditing(p => ({ ...p, facebook: e.target.value }))} placeholder="facebook.com/…" style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>👤 Referente</label>
                  <input value={editing.contactName} onChange={e => setEditing(p => ({ ...p, contactName: e.target.value }))} placeholder="Nome referente" style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>📞 Telefono</label>
                  <input value={editing.phone} onChange={e => setEditing(p => ({ ...p, phone: e.target.value }))} placeholder="+39 …" style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }} />
                </div>
                <div>
                  <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>✉️ Email</label>
                  <input type="email" value={editing.email} onChange={e => setEditing(p => ({ ...p, email: e.target.value }))} placeholder="info@azienda.it" style={{ width: '100%', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)' }} />
                </div>
              </div>

              {/* Notes */}
              <div>
                <label style={{ display: 'block', fontSize: '0.76rem', color: 'var(--text-secondary)', marginBottom: '4px' }}>📝 Note &amp; Osservazioni</label>
                <textarea
                  rows={4}
                  value={editing.notes}
                  onChange={e => setEditing(p => ({ ...p, notes: e.target.value }))}
                  placeholder="Annota cosa hai notato (es. sito fermo al 2016, niente cookie banner né privacy policy, foto sgranate su IG, buon potenziale locale…)"
                  style={{ width: '100%', padding: '0.6rem 0.75rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontFamily: 'inherit', resize: 'vertical' }}
                />
              </div>

              {/* Modal Footer */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '0.6rem', borderTop: '1px solid var(--border-color)', gap: '0.6rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  {editing.id && (
                    <button type="button" onClick={() => handleDelete(editing)} style={{ padding: '0.5rem 0.9rem', borderRadius: '6px', border: '1px solid rgba(239,68,68,0.4)', background: 'rgba(239,68,68,0.1)', color: '#ef4444', cursor: 'pointer', fontWeight: 600 }}>
                      Elimina
                    </button>
                  )}
                  {editing.id && editing.status !== 'CONVERTITA' && (
                    <button type="button" onClick={() => handlePromote(editing)} style={{ padding: '0.5rem 0.9rem', borderRadius: '6px', border: 'none', background: '#10b981', color: '#fff', cursor: 'pointer', fontWeight: 700 }}>
                      📌 Sposta in Pipeline (colonna Opportunità)
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: '0.5rem' }}>
                  <button type="button" onClick={() => setEditing(null)} style={{ padding: '0.5rem 1rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'transparent', color: 'var(--text-primary)', cursor: 'pointer' }}>
                    Annulla
                  </button>
                  <button type="submit" disabled={saving} style={{ padding: '0.5rem 1.2rem', borderRadius: '6px', border: 'none', background: 'var(--accent-primary)', color: '#0f172a', fontWeight: 700, cursor: 'pointer' }}>
                    {saving ? 'Salvataggio…' : (editing.id ? 'Salva Modifiche' : 'Salva Opportunità')}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
