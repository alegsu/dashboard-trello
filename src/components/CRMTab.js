"use client";
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import LeadModal from './LeadModal';
import OpportunitiesView from './OpportunitiesView';
import LwaAnalyzerView from './LwaAnalyzerView';
import OutreachListView from './OutreachListView';
import confetti from 'canvas-confetti';
import {
  resolveWorkspaceFromBoard,
  getWorkspaceColor,
  getDaysInStage
} from '@/utils/permissions';
import {
  Settings, Plus, Trash2, ArrowUp, ArrowDown, Calendar, Clock,
  AlertTriangle, ChevronLeft, ChevronRight, X, Check
} from 'lucide-react';

const STAGE_COLOR_PRESETS = [
  '#10b981', '#64748b', '#3b82f6', '#6366f1', '#a855f7',
  '#f59e0b', '#ec4899', '#22c55e', '#ef4444', '#06b6d4', '#f97316'
];

const WEEKDAYS_IT = ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'];
const MONTHS_IT = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

function formatDateKey(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function CRMTab({ users = [], currentUser, activeBoard, boards = [], onSelectBoard }) {
  const [crmSubTab, setCrmSubTab] = useState('pipeline'); // 'pipeline' | 'outreach' | 'calendar' | 'opportunities' | 'analyzer'
  const [stages, setStages] = useState([]);
  const [leads, setLeads] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [outreachEmails, setOutreachEmails] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editingLead, setEditingLead] = useState(null);

  // Stage Manager Modal
  const [showStageManager, setShowStageManager] = useState(false);
  const [newStageLabel, setNewStageLabel] = useState('');
  const [newStageColor, setNewStageColor] = useState('#3b82f6');
  const [newStageFollowUp, setNewStageFollowUp] = useState('3');
  const [newStageHint, setNewStageHint] = useState('');
  const [savingStage, setSavingStage] = useState(false);

  // Drag & Drop State
  const [draggedLeadId, setDraggedLeadId] = useState(null);
  const [dragOverStage, setDragOverStage] = useState(null);

  // Pipeline Filters
  const [userFilter, setUserFilter] = useState('ALL');
  const [onlyOverdueFilter, setOnlyOverdueFilter] = useState(false);
  const [outreachFilter, setOutreachFilter] = useState('ALL'); // ALL | CONTACTED | REPLIED | DECLINED | NOT_CONTACTED
  const [searchFilter, setSearchFilter] = useState('');

  // Calendar Month State
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Workspace derivation strictly bound to activeBoard
  const workspaceOptions = useMemo(() => {
    const seen = new Map();
    for (const b of boards) {
      const ws = resolveWorkspaceFromBoard(b.name);
      if (!seen.has(ws)) {
        seen.set(ws, { boardId: b.id, boardName: b.name, workspace: ws });
      }
    }
    return Array.from(seen.values());
  }, [boards]);

  const activeWorkspace = useMemo(() => {
    if (activeBoard?.name) return resolveWorkspaceFromBoard(activeBoard.name);
    if (workspaceOptions.length > 0) return workspaceOptions[0].workspace;
    return 'ShinyUp';
  }, [activeBoard, workspaceOptions]);

  const workspaceColor = getWorkspaceColor(activeWorkspace);

  const fetchWorkspaceData = useCallback(async () => {
    setLoading(true);
    try {
      const wsParam = encodeURIComponent(activeWorkspace);
      const t = Date.now();
      const [resStages, resLeads, resOpps, resOutreach] = await Promise.all([
        fetch(`/api/crm/stages?workspace=${wsParam}&t=${t}`, { cache: 'no-store' }),
        fetch(`/api/leads?workspace=${wsParam}&t=${t}`, { cache: 'no-store' }),
        fetch(`/api/opportunities?workspace=${wsParam}&t=${t}`, { cache: 'no-store' }),
        fetch(`/api/lwa/outreach?workspace=${wsParam}&t=${t}`, { cache: 'no-store' })
      ]);
      if (resStages.ok) setStages(await resStages.json());
      if (resLeads.ok) setLeads(await resLeads.json());
      if (resOpps.ok) setOpportunities(await resOpps.json());
      if (resOutreach.ok) {
        const od = await resOutreach.json();
        setOutreachEmails(od.emails || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => {
    fetchWorkspaceData();
  }, [fetchWorkspaceData]);

  // Refresh silenzioso Pipeline + Lista Mail Inviate (usato al cambio sub-tab e dopo invio mail / risposte / promozione LWA)
  const refreshPipelineData = useCallback(async () => {
    try {
      const wsParam = encodeURIComponent(activeWorkspace);
      const t = Date.now();
      const [resStages, resLeads, resOutreach] = await Promise.all([
        fetch(`/api/crm/stages?workspace=${wsParam}&t=${t}`, { cache: 'no-store' }),
        fetch(`/api/leads?workspace=${wsParam}&t=${t}`, { cache: 'no-store' }),
        fetch(`/api/lwa/outreach?workspace=${wsParam}&t=${t}`, { cache: 'no-store' })
      ]);
      if (resStages.ok) setStages(await resStages.json());
      if (resLeads.ok) setLeads(await resLeads.json());
      if (resOutreach.ok) {
        const od = await resOutreach.json();
        setOutreachEmails(od.emails || []);
      }
    } catch {}
  }, [activeWorkspace]);

  useEffect(() => {
    if (crmSubTab === 'pipeline' || crmSubTab === 'calendar' || crmSubTab === 'outreach') {
      refreshPipelineData();
    }
  }, [crmSubTab, refreshPipelineData]);

  // Include any legacy lead status column as safety bucket if not in stages
  const effectiveStages = useMemo(() => {
    const slugs = new Set(stages.map(s => s.slug));
    const extras = [];
    for (const l of leads) {
      if (l.status && !slugs.has(l.status)) {
        slugs.add(l.status);
        extras.push({
          id: `legacy-${l.status}`,
          slug: l.status,
          label: l.status === 'CONTATTATO' ? 'In Contatto (Legacy)' : l.status,
          color: '#64748b',
          followUpDays: 3,
          autoActionHint: 'Sposta questo lead in una delle nuove colonne (es. 1° Contatto)',
          isVirtual: true
        });
      }
    }
    return [...stages, ...extras];
  }, [stages, leads]);

  const stageBySlug = useMemo(() => {
    const map = {};
    for (const s of effectiveStages) map[s.slug] = s;
    return map;
  }, [effectiveStages]);

  const isLeadOverdue = useCallback((lead) => {
    const st = stageBySlug[lead.status];
    if (!st || !st.followUpDays || st.followUpDays <= 0) return false;
    return getDaysInStage(lead.stageEnteredAt, lead.createdAt) >= st.followUpDays;
  }, [stageBySlug]);

  const overdueCount = useMemo(
    () => leads.filter(l => isLeadOverdue(l)).length,
    [leads, isLeadOverdue]
  );

  const upcomingAppointmentsCount = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return leads.filter(l => l.appointmentDate && new Date(l.appointmentDate) >= startOfToday).length;
  }, [leads]);

  const outreachKpis = useMemo(() => {
    let contacted = 0;
    let replied = 0;
    let declined = 0;
    for (const l of leads) {
      if (l.outreachSummary) {
        contacted++;
        if (l.outreachSummary.status === 'REPLIED') replied++;
        if (l.outreachSummary.status === 'DECLINED') declined++;
      }
    }
    return { contacted, replied, declined };
  }, [leads]);

  const filteredLeads = useMemo(() => {
    const q = searchFilter.trim().toLowerCase();
    return leads.filter(l => {
      if (userFilter !== 'ALL' && l.assignedToId !== userFilter) return false;
      if (onlyOverdueFilter && !isLeadOverdue(l)) return false;
      if (outreachFilter === 'CONTACTED' && !l.outreachSummary) return false;
      if (outreachFilter === 'REPLIED' && l.outreachSummary?.status !== 'REPLIED') return false;
      if (outreachFilter === 'DECLINED' && l.outreachSummary?.status !== 'DECLINED') return false;
      if (outreachFilter === 'NOT_CONTACTED' && l.outreachSummary) return false;
      if (q) {
        const hay = [l.companyName, l.contactName, l.email, l.phone, l.source, l.notes].filter(Boolean).join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [leads, userFilter, onlyOverdueFilter, outreachFilter, searchFilter, isLeadOverdue]);

  // Drag & Drop handlers
  const handleDragStart = (e, leadId) => {
    setDraggedLeadId(leadId);
    if (e.dataTransfer) {
      e.dataTransfer.effectAllowed = 'move';
      e.dataTransfer.setData('text/plain', leadId);
    }
  };

  const handleDragOver = (e, stageSlug) => {
    e.preventDefault();
    if (dragOverStage !== stageSlug) setDragOverStage(stageSlug);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setDragOverStage(null);
  };

  const handleDrop = async (e, destStageSlug) => {
    e.preventDefault();
    setDragOverStage(null);
    if (!draggedLeadId) return;

    const leadToMove = leads.find(l => l.id === draggedLeadId);
    if (!leadToMove || leadToMove.status === destStageSlug) {
      setDraggedLeadId(null);
      return;
    }

    const leadId = draggedLeadId;
    const nowIso = new Date().toISOString();

    // Optimistic update: reset stageEnteredAt immediately so timer restarts from Oggi
    setLeads(prev =>
      prev.map(l =>
        l.id === leadId ? { ...l, status: destStageSlug, stageEnteredAt: nowIso } : l
      )
    );
    setDraggedLeadId(null);

    try {
      const res = await fetch(`/api/leads/${leadId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: destStageSlug })
      });
      if (!res.ok) {
        fetchWorkspaceData();
      } else {
        const updated = await res.json();
        setLeads(prev => prev.map(l => (l.id === updated.id ? updated : l)));
        if (destStageSlug === 'VINTO') triggerConfetti();
      }
    } catch {
      fetchWorkspaceData();
    }
  };

  const handleDragEnd = () => {
    setDraggedLeadId(null);
    setDragOverStage(null);
  };

  const triggerConfetti = () => {
    const duration = 2600;
    const animationEnd = Date.now() + duration;
    const defaults = { startVelocity: 30, spread: 360, ticks: 60, zIndex: 10000 };
    const randomInRange = (min, max) => Math.random() * (max - min) + min;
    const interval = setInterval(() => {
      const timeLeft = animationEnd - Date.now();
      if (timeLeft <= 0) return clearInterval(interval);
      const particleCount = 45 * (timeLeft / duration);
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.1, 0.3), y: Math.random() - 0.2 } }));
      confetti(Object.assign({}, defaults, { particleCount, origin: { x: randomInRange(0.7, 0.9), y: Math.random() - 0.2 } }));
    }, 250);
  };

  const handleConvertToClient = async (lead) => {
    if (!window.confirm(`Creare un nuovo cliente per "${lead.companyName}"?`)) return;
    try {
      const res = await fetch('/api/clients', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: lead.companyName,
          email: lead.email || '',
          phone: lead.phone || '',
          notes: `Spazio: ${lead.brand}\nReferente: ${lead.contactName || ''}\nFonte: ${lead.source || ''}\n\nNote commerciali: ${lead.notes || ''}`
        })
      });
      if (res.ok) {
        alert('Cliente creato con successo! Ora puoi chiudere questo lead.');
        setEditingLead(null);
      } else {
        alert('Errore durante la creazione del cliente.');
      }
    } catch {
      alert('Errore di connessione.');
    }
  };

  // Stage Manager CRUD
  const handleCreateStage = async (e) => {
    e.preventDefault();
    if (!newStageLabel.trim()) return;
    setSavingStage(true);
    try {
      const res = await fetch('/api/crm/stages', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: activeWorkspace,
          label: newStageLabel.trim(),
          color: newStageColor,
          followUpDays: parseInt(newStageFollowUp, 10) || 0,
          autoActionHint: newStageHint.trim()
        })
      });
      if (res.ok) {
        setNewStageLabel('');
        setNewStageHint('');
        setNewStageFollowUp('3');
        await fetchWorkspaceData();
      } else {
        const d = await res.json();
        alert(d.error || 'Errore creazione colonna');
      }
    } finally {
      setSavingStage(false);
    }
  };

  const handleUpdateStageField = async (stageId, patch) => {
    setStages(prev => prev.map(s => (s.id === stageId ? { ...s, ...patch } : s)));
    await fetch(`/api/crm/stages/${stageId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(patch)
    });
  };

  const handleMoveStage = async (idx, delta) => {
    const targetIdx = idx + delta;
    if (targetIdx < 0 || targetIdx >= stages.length) return;
    const reordered = [...stages];
    const [moved] = reordered.splice(idx, 1);
    reordered.splice(targetIdx, 0, moved);
    const withOrders = reordered.map((s, i) => ({ ...s, order: i }));
    setStages(withOrders);
    await fetch('/api/crm/stages', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ stageIds: withOrders.map(s => s.id) })
    });
  };

  const handleDeleteStage = async (stage) => {
    if (!window.confirm(`Eliminare la colonna "${stage.label}"? Eventuali lead presenti verranno spostati in sicurezza nella colonna Opportunità/prima colonna.`)) return;
    const res = await fetch(`/api/crm/stages/${stage.id}`, { method: 'DELETE' });
    if (res.ok) {
      await fetchWorkspaceData();
    } else {
      const d = await res.json();
      alert(d.error || 'Errore eliminazione colonna');
    }
  };

  // Calendar grid computation
  const calendarGrid = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1);
    const startOffset = (firstDay.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push({ date: new Date(year, month, 1 - (startOffset - i)), inMonth: false });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push({ date: new Date(year, month, d), inMonth: true });
    }
    while (cells.length % 7 !== 0) {
      const nextIdx = cells.length - startOffset - daysInMonth + 1;
      cells.push({ date: new Date(year, month + 1, nextIdx), inMonth: false });
    }
    return cells;
  }, [calMonth]);

  const eventsByDay = useMemo(() => {
    const map = {};
    const addEvent = (dateStr, ev) => {
      if (!dateStr) return;
      const d = new Date(dateStr);
      if (Number.isNaN(d.getTime())) return;
      const key = formatDateKey(d);
      if (!map[key]) map[key] = [];
      map[key].push(ev);
    };
    for (const lead of leads) {
      if (lead.appointmentDate) {
        addEvent(lead.appointmentDate, {
          type: 'appointment',
          time: new Date(lead.appointmentDate).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' }),
          dateObj: new Date(lead.appointmentDate),
          lead
        });
      }
      if (lead.nextActionDate) {
        addEvent(lead.nextActionDate, {
          type: 'reminder',
          time: '',
          dateObj: new Date(lead.nextActionDate),
          lead
        });
      }
    }
    for (const k of Object.keys(map)) {
      map[k].sort((a, b) => a.dateObj - b.dateObj);
    }
    return map;
  }, [leads]);

  const chronologicalAppointments = useMemo(() => {
    return leads
      .filter(l => l.appointmentDate)
      .sort((a, b) => new Date(a.appointmentDate) - new Date(b.appointmentDate));
  }, [leads]);

  const activeOpportunitiesCount = opportunities.filter(
    o => o.status !== 'SCARTATA' && o.status !== 'CONVERTITA'
  ).length;

  const todayKey = formatDateKey(new Date());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', background: 'var(--bg-primary)' }}>
      {/* Header & Workspace Switcher + Sub-tabs */}
      <div style={{ padding: '1rem 1.8rem', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '1.2rem', flexWrap: 'wrap' }}>
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
              <h1 style={{ margin: 0, fontSize: '1.35rem', color: 'var(--text-primary)' }}>
                {crmSubTab === 'pipeline'
                  ? '🤝 Pipeline Commerciale'
                  : crmSubTab === 'outreach'
                    ? '📬 Registro Mail Inviate'
                    : crmSubTab === 'calendar'
                      ? '📆 Calendario Appuntamenti'
                      : crmSubTab === 'opportunities'
                        ? '🎯 Radar Opportunità'
                        : '🔬 Analisi Web Opportunità (LWA)'}
              </h1>

              {/* Active Workspace Scope Pill / Switcher */}
              <div
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  padding: '0.2rem 0.6rem',
                  borderRadius: '999px',
                  background: `${workspaceColor}22`,
                  border: `1px solid ${workspaceColor}66`,
                  color: workspaceColor,
                  fontSize: '0.76rem',
                  fontWeight: 700
                }}
                title="I dati commerciali (Pipeline, Mail Inviate, Appuntamenti, Opportunità, Analisi LWA) sono isolati per spazio di lavoro"
              >
                <span>🏢 Spazio:</span>
                {workspaceOptions.length > 1 && onSelectBoard ? (
                  <select
                    value={activeBoard?.id || workspaceOptions[0]?.boardId || ''}
                    onChange={(e) => onSelectBoard(e.target.value)}
                    style={{
                      background: 'transparent',
                      border: 'none',
                      color: workspaceColor,
                      fontWeight: 800,
                      fontSize: '0.76rem',
                      cursor: 'pointer',
                      outline: 'none'
                    }}
                  >
                    {workspaceOptions.map(opt => (
                      <option key={opt.boardId} value={opt.boardId} style={{ background: '#0f172a', color: '#fff' }}>
                        {opt.workspace}
                      </option>
                    ))}
                  </select>
                ) : (
                  <span>{activeWorkspace}</span>
                )}
              </div>
            </div>
            <p style={{ margin: '0.2rem 0 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              {crmSubTab === 'pipeline'
                ? 'Pipeline semiautomatica con timer di permanenza per colonna (i più vecchi sempre in alto per priorità di ricontatto).'
                : crmSubTab === 'outreach'
                  ? `Elenco completo di tutte le attività contattate via email nello spazio ${activeWorkspace}, con stato risposte e colonna Pipeline live.`
                  : crmSubTab === 'calendar'
                    ? `Appuntamenti commerciali e reminder schedulati per lo spazio ${activeWorkspace}.`
                    : crmSubTab === 'opportunities'
                      ? `Opportunità rilevate per ${activeWorkspace}: spunta il flag "In Pipeline" per spostarle direttamente nella colonna 🎯 Opportunità.`
                      : `Scansioni siti web e ricerche aziende isolate nello spazio ${activeWorkspace}.`}
            </p>
          </div>

          {/* Sub-Tab Switcher */}
          <div style={{ display: 'inline-flex', background: 'var(--bg-secondary)', padding: '4px', borderRadius: '10px', border: '1px solid var(--border-color)', gap: '4px', flexWrap: 'wrap' }}>
            <button
              type="button"
              onClick={() => setCrmSubTab('pipeline')}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.82rem',
                background: crmSubTab === 'pipeline' ? 'var(--accent-primary)' : 'transparent',
                color: crmSubTab === 'pipeline' ? '#0f172a' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>🤝 Pipeline</span>
              <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '10px', background: crmSubTab === 'pipeline' ? 'rgba(0,0,0,0.18)' : 'var(--bg-elevated)' }}>
                {leads.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCrmSubTab('outreach')}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.82rem',
                background: crmSubTab === 'outreach' ? '#0ea5e9' : 'transparent',
                color: crmSubTab === 'outreach' ? '#ffffff' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>📬 Mail Inviate</span>
              <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '10px', background: crmSubTab === 'outreach' ? 'rgba(0,0,0,0.22)' : 'var(--bg-elevated)' }}>
                {outreachEmails.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCrmSubTab('calendar')}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.82rem',
                background: crmSubTab === 'calendar' ? '#6366f1' : 'transparent',
                color: crmSubTab === 'calendar' ? '#ffffff' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>📆 Appuntamenti</span>
              <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '10px', background: crmSubTab === 'calendar' ? 'rgba(0,0,0,0.22)' : 'var(--bg-elevated)' }}>
                {upcomingAppointmentsCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCrmSubTab('opportunities')}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.82rem',
                background: crmSubTab === 'opportunities' ? '#10b981' : 'transparent',
                color: crmSubTab === 'opportunities' ? '#ffffff' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>🎯 Opportunità</span>
              <span style={{ fontSize: '0.7rem', padding: '1px 6px', borderRadius: '10px', background: crmSubTab === 'opportunities' ? 'rgba(0,0,0,0.22)' : 'var(--bg-elevated)' }}>
                {activeOpportunitiesCount}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCrmSubTab('analyzer')}
              style={{
                padding: '0.42rem 0.85rem',
                borderRadius: '7px',
                border: 'none',
                cursor: 'pointer',
                fontWeight: 700,
                fontSize: '0.82rem',
                background: crmSubTab === 'analyzer' ? '#3b82f6' : 'transparent',
                color: crmSubTab === 'analyzer' ? '#ffffff' : 'var(--text-secondary)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px'
              }}
            >
              <span>🔬 Analisi Web (LWA)</span>
            </button>
          </div>
        </div>

        {(crmSubTab === 'pipeline' || crmSubTab === 'calendar') && (
          <div style={{ display: 'flex', gap: '0.6rem', alignItems: 'center', flexWrap: 'wrap' }}>
            {crmSubTab === 'pipeline' && (
              <>
                <input
                  type="text"
                  value={searchFilter}
                  onChange={e => setSearchFilter(e.target.value)}
                  placeholder="Cerca azienda, email, fonte…"
                  style={{ fontFamily: 'inherit', padding: '0.45rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.8rem', width: '175px' }}
                />

                <select
                  value={outreachFilter}
                  onChange={e => setOutreachFilter(e.target.value)}
                  style={{
                    fontFamily: 'inherit',
                    padding: '0.45rem 0.6rem',
                    borderRadius: '6px',
                    border: outreachFilter !== 'ALL' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                    background: outreachFilter !== 'ALL' ? 'rgba(56,189,248,0.14)' : 'var(--bg-secondary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.8rem'
                  }}
                >
                  <option value="ALL">📬 Tutti i contatti</option>
                  <option value="CONTACTED">✉️ Contattati via Mail ({outreachKpis.contacted})</option>
                  <option value="REPLIED">💬 Con Risposta ({outreachKpis.replied})</option>
                  <option value="DECLINED">🚫 Click NO ({outreachKpis.declined})</option>
                  <option value="NOT_CONTACTED">🆕 Non contattati via mail</option>
                </select>

                <select
                  value={userFilter}
                  onChange={e => setUserFilter(e.target.value)}
                  style={{ fontFamily: 'inherit', padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                >
                  <option value="ALL">Tutti i Commerciali</option>
                  {users.map(u => (
                    <option key={u.id} value={u.id}>{u.name}</option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setShowStageManager(true)}
                  style={{
                    padding: '0.45rem 0.85rem',
                    background: 'var(--bg-secondary)',
                    border: '1px solid var(--border-color)',
                    color: 'var(--text-primary)',
                    borderRadius: '6px',
                    cursor: 'pointer',
                    fontWeight: 600,
                    fontSize: '0.82rem',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.35rem'
                  }}
                  title="Aggiungi, rinomina, riordina colonne e imposta i timer di ricontatto"
                >
                  <Settings size={14} /> Colonne & Timer
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => setEditingLead({ brand: activeWorkspace, status: effectiveStages[0]?.slug || 'LEAD' })}
              style={{
                padding: '0.48rem 0.95rem',
                background: 'var(--accent-primary)',
                border: 'none',
                color: '#0f172a',
                borderRadius: '6px',
                cursor: 'pointer',
                fontWeight: 'bold',
                fontSize: '0.84rem'
              }}
            >
              + Nuovo Lead
            </button>
          </div>
        )}
      </div>

      {loading ? (
        <div style={{ padding: '2.5rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
          Caricamento spazio commerciale <strong>{activeWorkspace}</strong>…
        </div>
      ) : crmSubTab === 'opportunities' ? (
        <OpportunitiesView
          opportunities={opportunities}
          users={users}
          currentUser={currentUser}
          activeWorkspace={activeWorkspace}
          onOpportunityCreated={(created) => setOpportunities(prev => [created, ...prev])}
          onOpportunityUpdated={(updated) => setOpportunities(prev => prev.map(o => o.id === updated.id ? updated : o))}
          onOpportunityDeleted={(id) => setOpportunities(prev => prev.filter(o => o.id !== id))}
          onPromoteToLead={(createdLead) => {
            if (createdLead.brand === activeWorkspace) {
              setLeads(prev => [createdLead, ...prev]);
            }
          }}
        />
      ) : crmSubTab === 'outreach' ? (
        <OutreachListView
          activeWorkspace={activeWorkspace}
          emails={outreachEmails}
          stageBySlug={stageBySlug}
          leads={leads}
          onOpenLeadModal={(lead) => setEditingLead(lead)}
          onGoToAnalyzer={() => setCrmSubTab('analyzer')}
          onRefreshAll={refreshPipelineData}
        />
      ) : crmSubTab === 'analyzer' ? (
        <LwaAnalyzerView
          currentUser={currentUser}
          activeWorkspace={activeWorkspace}
          onOpportunitiesPromoted={(newOpps) => {
            const matching = newOpps.filter(o => o.brand === activeWorkspace);
            if (matching.length > 0) setOpportunities(prev => [...matching, ...prev]);
          }}
          onOpportunitySynced={(updatedOpp) => {
            setOpportunities(prev => prev.map(o => (o.id === updatedOpp.id ? updatedOpp : o)));
          }}
          onPipelineUpdated={refreshPipelineData}
        />
      ) : crmSubTab === 'calendar' ? (
        /* ==================== INTERNAL APPOINTMENT CALENDAR ==================== */
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2.2fr) minmax(300px, 1fr)', gap: '1.2rem', padding: '1.2rem 1.8rem', flex: 1, overflowY: 'auto' }}>
          {/* Month Grid */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.8rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  type="button"
                  onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1))}
                  style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.35rem', color: 'var(--text-primary)', cursor: 'pointer' }}
                >
                  <ChevronLeft size={16} />
                </button>
                <h2 style={{ margin: 0, fontSize: '1.05rem', minWidth: '170px', textAlign: 'center', color: 'var(--text-primary)' }}>
                  {MONTHS_IT[calMonth.getMonth()]} {calMonth.getFullYear()}
                </h2>
                <button
                  type="button"
                  onClick={() => setCalMonth(new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1))}
                  style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '0.35rem', color: 'var(--text-primary)', cursor: 'pointer' }}
                >
                  <ChevronRight size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const n = new Date();
                    setCalMonth(new Date(n.getFullYear(), n.getMonth(), 1));
                  }}
                  style={{ marginLeft: '0.4rem', padding: '0.3rem 0.65rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.78rem', cursor: 'pointer' }}
                >
                  Oggi
                </button>
              </div>
              <div style={{ display: 'flex', gap: '0.8rem', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#6366f1' }} /> Appuntamento
                </span>
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#f59e0b' }} /> Reminder
                </span>
              </div>
            </div>

            {/* Weekday Header */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px' }}>
              {WEEKDAYS_IT.map(day => (
                <div key={day} style={{ textAlign: 'center', fontSize: '0.74rem', fontWeight: 700, color: 'var(--text-secondary)', padding: '0.3rem 0', textTransform: 'uppercase' }}>
                  {day}
                </div>
              ))}
            </div>

            {/* Day Cells */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: '4px', flex: 1 }}>
              {calendarGrid.map((cell, idx) => {
                const key = formatDateKey(cell.date);
                const dayEvents = eventsByDay[key] || [];
                const isToday = key === todayKey;
                return (
                  <div
                    key={idx}
                    style={{
                      minHeight: '96px',
                      background: isToday ? 'rgba(99, 102, 241, 0.12)' : 'var(--bg-primary)',
                      border: isToday ? '1px solid #6366f1' : '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '0.35rem',
                      opacity: cell.inMonth ? 1 : 0.42,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '3px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '0.75rem', fontWeight: isToday ? 800 : 600, color: isToday ? '#a5b4fc' : 'var(--text-secondary)' }}>
                        {cell.date.getDate()}
                      </span>
                      <button
                        type="button"
                        title="Fissa nuovo appuntamento in questa data"
                        onClick={() => {
                          const pre = new Date(cell.date);
                          pre.setHours(10, 0, 0, 0);
                          setEditingLead({
                            brand: activeWorkspace,
                            status: effectiveStages.find(s => s.slug === 'PRIMO_CONTATTO')?.slug || effectiveStages[0]?.slug || 'LEAD',
                            appointmentDate: pre.toISOString()
                          });
                        }}
                        style={{
                          background: 'transparent',
                          border: 'none',
                          color: 'var(--text-secondary)',
                          cursor: 'pointer',
                          fontSize: '0.78rem',
                          padding: '0 3px',
                          lineHeight: 1
                        }}
                      >
                        +
                      </button>
                    </div>
                    {dayEvents.map((ev, eIdx) => {
                      const st = stageBySlug[ev.lead.status];
                      const isApp = ev.type === 'appointment';
                      return (
                        <button
                          key={`${ev.lead.id}-${ev.type}-${eIdx}`}
                          type="button"
                          onClick={() => setEditingLead(ev.lead)}
                          title={`${ev.lead.companyName}${ev.lead.appointmentNote ? ` — ${ev.lead.appointmentNote}` : ''} (${st?.label || ev.lead.status})`}
                          style={{
                            textAlign: 'left',
                            padding: '2px 5px',
                            borderRadius: '4px',
                            border: 'none',
                            borderLeft: `3px solid ${isApp ? '#6366f1' : '#f59e0b'}`,
                            background: isApp ? 'rgba(99, 102, 241, 0.2)' : 'rgba(245, 158, 11, 0.16)',
                            color: 'var(--text-primary)',
                            fontSize: '0.68rem',
                            cursor: 'pointer',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {ev.time ? <strong>{ev.time} </strong> : '🔔 '}
                          {ev.lead.companyName}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Chronological Agenda Sidebar */}
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '12px', padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.7rem' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '0.96rem', color: 'var(--text-primary)' }}>
                📋 Agenda Appuntamenti ({chronologicalAppointments.length})
              </h3>
              <button
                type="button"
                onClick={() => {
                  const pre = new Date();
                  pre.setHours(pre.getHours() + 1, 0, 0, 0);
                  setEditingLead({
                    brand: activeWorkspace,
                    status: effectiveStages.find(s => s.slug === 'PRIMO_CONTATTO')?.slug || 'LEAD',
                    appointmentDate: pre.toISOString()
                  });
                }}
                style={{ fontSize: '0.74rem', padding: '0.28rem 0.6rem', borderRadius: '6px', border: 'none', background: '#6366f1', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
              >
                + Fissa
              </button>
            </div>

            {chronologicalAppointments.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '2rem 1rem', color: 'var(--text-secondary)', fontSize: '0.84rem', border: '1px dashed var(--border-color)', borderRadius: '8px' }}>
                <Calendar size={28} style={{ opacity: 0.5, marginBottom: '0.5rem' }} />
                <div>Nessun appuntamento fissato per <strong>{activeWorkspace}</strong>.</div>
                <div style={{ fontSize: '0.76rem', marginTop: '0.35rem' }}>
                  Apri un lead o clicca &ldquo;+&rdquo; su un giorno del calendario per schedulare 1°, 2°, 3° contatto o call!
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', overflowY: 'auto' }}>
                {chronologicalAppointments.map(lead => {
                  const dt = new Date(lead.appointmentDate);
                  const isPast = dt < new Date();
                  const st = stageBySlug[lead.status];
                  return (
                    <div
                      key={lead.id}
                      onClick={() => setEditingLead(lead)}
                      style={{
                        padding: '0.7rem 0.85rem',
                        borderRadius: '8px',
                        background: 'var(--bg-primary)',
                        border: '1px solid var(--border-color)',
                        borderLeft: `4px solid ${isPast ? '#ef4444' : '#6366f1'}`,
                        cursor: 'pointer'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                        <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>{lead.companyName}</strong>
                        <span style={{ fontSize: '0.68rem', padding: '2px 6px', borderRadius: '8px', background: `${st?.color || '#64748b'}22`, color: st?.color || '#94a3b8', fontWeight: 700 }}>
                          {st?.label || lead.status}
                        </span>
                      </div>
                      <div style={{ fontSize: '0.78rem', fontWeight: 700, color: isPast ? '#f87171' : '#a5b4fc', marginTop: '0.25rem' }}>
                        📆 {dt.toLocaleDateString('it-IT', { weekday: 'short', day: '2-digit', month: 'short' })} alle {dt.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                        {isPast && ' (Passato)'}
                      </div>
                      {lead.appointmentNote && (
                        <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                          💬 {lead.appointmentNote}
                        </div>
                      )}
                      {lead.contactName && (
                        <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', marginTop: '0.25rem' }}>
                          👤 {lead.contactName} {lead.phone ? `· 📞 ${lead.phone}` : ''}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      ) : (
        /* ==================== PIPELINE KANBAN VIEW ==================== */
        <>
          {/* KPI Summary Strip */}
          <div style={{ padding: '0.85rem 1.8rem', display: 'flex', gap: '0.85rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', flexWrap: 'wrap', alignItems: 'center' }}>
            <div style={{ padding: '0.45rem 0.9rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column' }}>
              <span style={{ fontSize: '0.66rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Totale Pipeline</span>
              <strong style={{ fontSize: '1.1rem', color: 'var(--text-primary)' }}>{leads.length}</strong>
            </div>

            <button
              type="button"
              onClick={() => setOnlyOverdueFilter(prev => !prev)}
              style={{
                textAlign: 'left',
                padding: '0.45rem 0.9rem',
                background: onlyOverdueFilter ? 'rgba(239, 68, 68, 0.2)' : 'var(--bg-primary)',
                borderRadius: '8px',
                border: onlyOverdueFilter ? '1px solid #ef4444' : '1px solid var(--border-color)',
                borderTop: '3px solid #ef4444',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                color: 'inherit'
              }}
              title="Clicca per filtrare solo i lead il cui timer di colonna ha raggiunto la soglia di ricontatto"
            >
              <span style={{ fontSize: '0.66rem', color: '#f87171', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                🔥 Da Ricontattare (Timer)
              </span>
              <strong style={{ fontSize: '1.1rem', color: overdueCount > 0 ? '#ef4444' : 'var(--text-primary)' }}>
                {overdueCount} {onlyOverdueFilter ? '✓' : ''}
              </strong>
            </button>

            <button
              type="button"
              onClick={() => setOutreachFilter(prev => (prev === 'CONTACTED' ? 'ALL' : 'CONTACTED'))}
              style={{
                textAlign: 'left',
                padding: '0.45rem 0.9rem',
                background: outreachFilter === 'CONTACTED' ? 'rgba(56, 189, 248, 0.2)' : 'var(--bg-primary)',
                borderRadius: '8px',
                border: outreachFilter === 'CONTACTED' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
                borderTop: '3px solid #38bdf8',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                color: 'inherit'
              }}
              title="Clicca per vedere solo le attività già contattate via email"
            >
              <span style={{ fontSize: '0.66rem', color: '#7dd3fc', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                ✉️ Contattate Mail
              </span>
              <strong style={{ fontSize: '1.1rem', color: 'var(--text-primary)' }}>
                {outreachKpis.contacted} {outreachFilter === 'CONTACTED' ? '✓' : ''}
              </strong>
            </button>

            <button
              type="button"
              onClick={() => setOutreachFilter(prev => (prev === 'REPLIED' ? 'ALL' : 'REPLIED'))}
              style={{
                textAlign: 'left',
                padding: '0.45rem 0.9rem',
                background: outreachFilter === 'REPLIED' ? 'rgba(16, 185, 129, 0.22)' : 'var(--bg-primary)',
                borderRadius: '8px',
                border: outreachFilter === 'REPLIED' ? '1px solid #10b981' : '1px solid var(--border-color)',
                borderTop: '3px solid #10b981',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                color: 'inherit'
              }}
              title="Clicca per filtrare le attività che hanno risposto alla mail"
            >
              <span style={{ fontSize: '0.66rem', color: '#34d399', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                💬 Risposte Mail
              </span>
              <strong style={{ fontSize: '1.1rem', color: outreachKpis.replied > 0 ? '#10b981' : 'var(--text-primary)' }}>
                {outreachKpis.replied} {outreachFilter === 'REPLIED' ? '✓' : ''}
              </strong>
            </button>

            <button
              type="button"
              onClick={() => setCrmSubTab('calendar')}
              style={{
                textAlign: 'left',
                padding: '0.45rem 0.9rem',
                background: 'var(--bg-primary)',
                borderRadius: '8px',
                border: '1px solid var(--border-color)',
                borderTop: '3px solid #6366f1',
                display: 'flex',
                flexDirection: 'column',
                cursor: 'pointer',
                color: 'inherit'
              }}
            >
              <span style={{ fontSize: '0.66rem', color: '#a5b4fc', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 700 }}>
                📆 Appuntamenti Futuri
              </span>
              <strong style={{ fontSize: '1.1rem', color: 'var(--text-primary)' }}>{upcomingAppointmentsCount}</strong>
            </button>

            {effectiveStages.map(stage => {
              const count = filteredLeads.filter(l => l.status === stage.slug).length;
              if (count === 0) return null;
              return (
                <div key={stage.slug} style={{ padding: '0.45rem 0.85rem', background: 'var(--bg-primary)', borderRadius: '8px', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', borderTop: `3px solid ${stage.color}` }}>
                  <span style={{ fontSize: '0.66rem', color: 'var(--text-secondary)', textTransform: 'uppercase', letterSpacing: '0.4px' }}>{stage.label}</span>
                  <strong style={{ fontSize: '1.05rem', color: 'var(--text-primary)' }}>{count}</strong>
                </div>
              );
            })}
          </div>

          {/* Kanban Columns */}
          <div style={{ display: 'flex', gap: '0.9rem', padding: '1.2rem 1.8rem', overflowX: 'auto', flex: 1, alignItems: 'flex-start' }}>
            {effectiveStages.map(stage => {
              // STRICT OLDEST-FIRST SORTING BY stageEnteredAt (longest waiting at top!)
              const stageLeads = filteredLeads
                .filter(l => l.status === stage.slug)
                .sort((a, b) => {
                  const ta = new Date(a.stageEnteredAt || a.createdAt).getTime();
                  const tb = new Date(b.stageEnteredAt || b.createdAt).getTime();
                  return ta - tb;
                });

              const totalValue = stageLeads.reduce((acc, l) => acc + (l.value || 0), 0);

              return (
                <div
                  key={stage.slug}
                  style={{
                    flex: '0 0 270px',
                    width: '270px',
                    background: 'var(--bg-secondary)',
                    borderRadius: '10px',
                    border: '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    maxHeight: '100%'
                  }}
                >
                  {/* Column Header */}
                  <div style={{ padding: '0.75rem 0.9rem', borderBottom: `2px solid ${stage.color}`, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.4rem' }}>
                    <div style={{ minWidth: 0 }}>
                      <h3 style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span style={{ display: 'inline-block', width: '9px', height: '9px', borderRadius: '50%', background: stage.color, flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{stage.label}</span>
                      </h3>
                      <div style={{ fontSize: '0.66rem', color: 'var(--text-secondary)', marginTop: '2px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        <span>↑ Più vecchi in alto</span>
                        {stage.followUpDays > 0 && (
                          <span title={stage.autoActionHint || ''} style={{ color: '#f59e0b', fontWeight: 700 }}>
                            · ⏱️ SLA {stage.followUpDays}g
                          </span>
                        )}
                      </div>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, background: 'var(--bg-elevated)', padding: '0.12rem 0.48rem', borderRadius: '12px', color: 'var(--text-primary)' }}>
                        {stageLeads.length}
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingLead({ brand: activeWorkspace, status: stage.slug })}
                        title={`Aggiungi lead direttamente in "${stage.label}"`}
                        style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '2px 4px', fontSize: '1rem', lineHeight: 1 }}
                      >
                        +
                      </button>
                    </div>
                  </div>

                  {/* Stage Value Summary */}
                  <div style={{ padding: '0.35rem 0.9rem', fontSize: '0.7rem', color: 'var(--text-secondary)', display: 'flex', justifyContent: 'space-between', background: 'rgba(0,0,0,0.06)' }}>
                    <span>Valore stimato</span>
                    <strong style={{ color: 'var(--text-primary)' }}>€{totalValue.toLocaleString('it-IT')}</strong>
                  </div>

                  {/* Droppable Area */}
                  <div
                    onDragOver={(e) => handleDragOver(e, stage.slug)}
                    onDragLeave={handleDragLeave}
                    onDrop={(e) => handleDrop(e, stage.slug)}
                    style={{
                      padding: '0.55rem',
                      flex: 1,
                      overflowY: 'auto',
                      minHeight: '160px',
                      background: dragOverStage === stage.slug ? 'rgba(59, 130, 246, 0.12)' : 'transparent',
                      transition: 'background 0.2s ease'
                    }}
                  >
                    {stageLeads.map(lead => {
                      const days = getDaysInStage(lead.stageEnteredAt, lead.createdAt);
                      const sla = stage.followUpDays || 0;
                      const isOverdue = sla > 0 && days >= sla;
                      const isWarning = sla > 0 && !isOverdue && days >= Math.max(1, sla - 1);

                      const timerBg = isOverdue
                        ? 'rgba(239, 68, 68, 0.18)'
                        : isWarning
                          ? 'rgba(245, 158, 11, 0.18)'
                          : 'rgba(16, 185, 129, 0.14)';
                      const timerColor = isOverdue
                        ? '#f87171'
                        : isWarning
                          ? '#fbbf24'
                          : '#34d399';
                      const timerBorder = isOverdue
                        ? '1px solid rgba(239, 68, 68, 0.45)'
                        : isWarning
                          ? '1px solid rgba(245, 158, 11, 0.45)'
                          : '1px solid rgba(16, 185, 129, 0.3)';

                      return (
                        <div
                          key={lead.id}
                          draggable={true}
                          onDragStart={(e) => handleDragStart(e, lead.id)}
                          onDragEnd={handleDragEnd}
                          onClick={() => setEditingLead(lead)}
                          style={{
                            userSelect: 'none',
                            padding: '0.75rem',
                            margin: '0 0 0.55rem 0',
                            background: 'var(--bg-elevated)',
                            borderRadius: '8px',
                            boxShadow: draggedLeadId === lead.id ? '0 5px 15px rgba(0,0,0,0.25)' : '0 1px 3px rgba(0,0,0,0.12)',
                            border: isOverdue ? '1px solid rgba(239, 68, 68, 0.5)' : '1px solid var(--border-color)',
                            borderLeft: `3px solid ${isOverdue ? '#ef4444' : stage.color}`,
                            opacity: draggedLeadId === lead.id ? 0.5 : 1,
                            cursor: 'grab'
                          }}
                        >
                          {/* Company + Value */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '0.4rem', marginBottom: '0.4rem' }}>
                            <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)', wordBreak: 'break-word' }}>
                              {lead.companyName}
                            </strong>
                            {lead.value > 0 && (
                              <span style={{ fontSize: '0.72rem', fontWeight: 'bold', color: '#10b981', background: 'rgba(16, 185, 129, 0.12)', padding: '1px 5px', borderRadius: '4px', whiteSpace: 'nowrap' }}>
                                €{lead.value.toLocaleString('it-IT')}
                              </span>
                            )}
                          </div>

                          {/* Stage Timer Pill + Outreach Email Tracking Pill */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.45rem' }}>
                            <span
                              title={stage.autoActionHint ? `Timer colonna · Azione suggerita: ${stage.autoActionHint}` : 'Giorni di permanenza in questa colonna'}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                fontSize: '0.68rem',
                                fontWeight: 700,
                                padding: '2px 7px',
                                borderRadius: '999px',
                                background: timerBg,
                                color: timerColor,
                                border: timerBorder
                              }}
                            >
                              {isOverdue ? <AlertTriangle size={11} /> : <Clock size={11} />}
                              {days === 0 ? 'Oggi' : `${days}g in colonna`}
                              {isOverdue ? ' · Ricontatta!' : ''}
                            </span>

                            {lead.outreachSummary && (
                              <span
                                title={`Oggetto: ${lead.outreachSummary.subject || ''}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '3px',
                                  fontSize: '0.66rem',
                                  fontWeight: 800,
                                  padding: '2px 7px',
                                  borderRadius: '999px',
                                  background:
                                    lead.outreachSummary.status === 'REPLIED'
                                      ? 'rgba(16, 185, 129, 0.22)'
                                      : lead.outreachSummary.status === 'DECLINED'
                                        ? 'rgba(239, 68, 68, 0.2)'
                                        : 'rgba(56, 189, 248, 0.18)',
                                  color:
                                    lead.outreachSummary.status === 'REPLIED'
                                      ? '#34d399'
                                      : lead.outreachSummary.status === 'DECLINED'
                                        ? '#f87171'
                                        : '#7dd3fc',
                                  border:
                                    lead.outreachSummary.status === 'REPLIED'
                                      ? '1px solid rgba(16, 185, 129, 0.45)'
                                      : lead.outreachSummary.status === 'DECLINED'
                                        ? '1px solid rgba(239, 68, 68, 0.4)'
                                        : '1px solid rgba(56, 189, 248, 0.35)'
                                }}
                              >
                                {lead.outreachSummary.status === 'REPLIED'
                                  ? '💬 Risposta!'
                                  : lead.outreachSummary.status === 'DECLINED'
                                    ? '🚫 Click NO'
                                    : `✉️ Mail ${lead.outreachSummary.lastSentAt ? new Date(lead.outreachSummary.lastSentAt).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }) : ''}${lead.outreachSummary.totalSent > 1 ? ` ×${lead.outreachSummary.totalSent}` : ''}`}
                              </span>
                            )}
                          </div>

                          {/* Reply Snippet Preview */}
                          {lead.outreachSummary?.status === 'REPLIED' && lead.outreachSummary?.replySnippet && (
                            <div
                              style={{
                                fontSize: '0.7rem',
                                padding: '0.28rem 0.45rem',
                                borderRadius: '6px',
                                background: 'rgba(16, 185, 129, 0.12)',
                                border: '1px solid rgba(16, 185, 129, 0.3)',
                                color: '#a7f3d0',
                                marginBottom: '0.45rem',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap'
                              }}
                              title={lead.outreachSummary.replySnippet}
                            >
                              “{lead.outreachSummary.replySnippet.replace(/\s+/g, ' ').slice(0, 80)}”
                            </div>
                          )}

                          {/* Email & Phone quick preview */}
                          {(lead.email || lead.phone) && (
                            <div style={{ fontSize: '0.69rem', color: 'var(--text-secondary)', marginBottom: '0.35rem', display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              {lead.email && (
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', color: '#7dd3fc' }}>
                                  ✉️ {lead.email}
                                </span>
                              )}
                              {lead.phone && (
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  📞 {lead.phone}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Scheduled Appointment Badge */}
                          {lead.appointmentDate && (
                            <div
                              style={{
                                fontSize: '0.72rem',
                                padding: '0.28rem 0.45rem',
                                borderRadius: '6px',
                                background: 'rgba(99, 102, 241, 0.15)',
                                border: '1px solid rgba(99, 102, 241, 0.35)',
                                color: '#c7d2fe',
                                marginBottom: '0.45rem',
                                display: 'flex',
                                flexDirection: 'column',
                                gap: '1px'
                              }}
                            >
                              <span style={{ fontWeight: 700 }}>
                                📆 {new Date(lead.appointmentDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}{' '}
                                {new Date(lead.appointmentDate).toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })}
                              </span>
                              {lead.appointmentNote && (
                                <span style={{ fontSize: '0.68rem', opacity: 0.9, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  {lead.appointmentNote}
                                </span>
                              )}
                            </div>
                          )}

                          {/* Contact & Reminder */}
                          <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', marginBottom: '0.45rem', display: 'flex', justifyContent: 'space-between', gap: '4px' }}>
                            <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {lead.contactName ? `👤 ${lead.contactName}` : (lead.source ? `📌 ${lead.source}` : 'Nessun referente')}
                            </span>
                            {lead.nextActionDate && (
                              <span style={{ color: new Date(lead.nextActionDate) < new Date() ? '#ef4444' : '#3b82f6', fontWeight: 'bold', whiteSpace: 'nowrap' }}>
                                🔔 {new Date(lead.nextActionDate).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}
                              </span>
                            )}
                          </div>

                          {/* Footer: Workspace + Assignee */}
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '0.35rem', paddingTop: '0.35rem', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
                            <span style={{ fontSize: '0.64rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: workspaceColor, fontWeight: 'bold' }}>
                              {lead.brand}
                            </span>

                            {lead.assignedTo && (
                              <span title={`Assegnato a ${lead.assignedTo.name}`} style={{ width: '20px', height: '20px', borderRadius: '50%', background: 'var(--accent-primary)', color: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.62rem', fontWeight: 'bold' }}>
                                {lead.assignedTo.name.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {/* Quick "+ Aggiungi Colonna" column button at the end of Kanban */}
            <button
              type="button"
              onClick={() => setShowStageManager(true)}
              style={{
                flex: '0 0 210px',
                minHeight: '140px',
                borderRadius: '10px',
                border: '2px dashed var(--border-color)',
                background: 'rgba(255,255,255,0.02)',
                color: 'var(--text-secondary)',
                cursor: 'pointer',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                fontSize: '0.84rem',
                fontWeight: 700
              }}
            >
              <Plus size={22} />
              <span>Aggiungi / Gestisci Colonne</span>
              <span style={{ fontSize: '0.7rem', fontWeight: 400, opacity: 0.8 }}>Es. 4° Contatto, Demo, Timer SLA</span>
            </button>
          </div>
        </>
      )}

      {/* ==================== LEAD MODAL ==================== */}
      {editingLead && (
        <LeadModal
          lead={editingLead}
          users={users}
          stages={effectiveStages.filter(s => !s.isVirtual)}
          activeWorkspace={activeWorkspace}
          availableWorkspaces={workspaceOptions.map(w => w.workspace)}
          onClose={() => setEditingLead(null)}
          onUpdate={(updatedLead) => {
            if (updatedLead.brand !== activeWorkspace) {
              // Moved to another workspace -> remove from current view
              setLeads(prev => prev.filter(l => l.id !== updatedLead.id));
              return;
            }
            setLeads(prev => {
              const exists = prev.find(l => l.id === updatedLead.id);
              if (exists) return prev.map(l => (l.id === updatedLead.id ? updatedLead : l));
              return [...prev, updatedLead];
            });
          }}
          onDelete={(id) => setLeads(prev => prev.filter(l => l.id !== id))}
          onConvertToClient={handleConvertToClient}
        />
      )}

      {/* ==================== STAGE & AUTOMATION MANAGER MODAL ==================== */}
      {showStageManager && (
        <div
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 10000, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
          onClick={() => setShowStageManager(false)}
        >
          <div
            style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '12px', width: '780px', maxWidth: '100%', maxHeight: '90vh', overflowY: 'auto', padding: '1.5rem', boxShadow: '0 20px 50px rgba(0,0,0,0.5)' }}
            onClick={e => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.8rem' }}>
              <div>
                <h2 style={{ margin: 0, fontSize: '1.18rem', color: 'var(--text-primary)' }}>
                  ⚙️ Colonne Pipeline & Timer Semiautomatici ({activeWorkspace})
                </h2>
                <p style={{ margin: '0.25rem 0 0', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                  Personalizza le colonne (es. 1° Contatto, 2° Contatto, 3° Contatto, Preventivo…) e imposta dopo quanti giorni scatta l&apos;avviso di ricontatto automatico.
                </p>
              </div>
              <button type="button" onClick={() => setShowStageManager(false)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
                <X size={20} />
              </button>
            </div>

            {/* Existing Stages List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.2rem' }}>
              {stages.map((st, idx) => (
                <div
                  key={st.id}
                  style={{
                    display: 'grid',
                    gridTemplateColumns: '56px 32px 1.2fr 95px 1.6fr 36px',
                    gap: '0.5rem',
                    alignItems: 'center',
                    padding: '0.55rem 0.65rem',
                    background: 'var(--bg-secondary)',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)'
                  }}
                >
                  <div style={{ display: 'flex', gap: '2px' }}>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveStage(idx, -1)}
                      style={{ padding: '4px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', color: 'var(--text-primary)', cursor: idx === 0 ? 'not-allowed' : 'pointer', opacity: idx === 0 ? 0.35 : 1 }}
                      title="Sposta prima"
                    >
                      <ArrowUp size={12} />
                    </button>
                    <button
                      type="button"
                      disabled={idx === stages.length - 1}
                      onClick={() => handleMoveStage(idx, 1)}
                      style={{ padding: '4px', background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: '4px', color: 'var(--text-primary)', cursor: idx === stages.length - 1 ? 'not-allowed' : 'pointer', opacity: idx === stages.length - 1 ? 0.35 : 1 }}
                      title="Sposta dopo"
                    >
                      <ArrowDown size={12} />
                    </button>
                  </div>

                  <input
                    type="color"
                    value={st.color}
                    onChange={(e) => handleUpdateStageField(st.id, { color: e.target.value })}
                    style={{ width: '28px', height: '28px', border: 'none', background: 'transparent', cursor: 'pointer', padding: 0 }}
                    title="Colore colonna"
                  />

                  <input
                    type="text"
                    value={st.label}
                    onChange={(e) => setStages(prev => prev.map(x => (x.id === st.id ? { ...x, label: e.target.value } : x)))}
                    onBlur={(e) => handleUpdateStageField(st.id, { label: e.target.value })}
                    style={{ padding: '0.38rem 0.5rem', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 600 }}
                    placeholder="Nome colonna"
                  />

                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }} title="Giorni dopo i quali scatta l'avviso ricontatto (0 = disattivo)">
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>⏱️</span>
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={st.followUpDays ?? 0}
                      onChange={(e) => {
                        const v = Math.max(0, parseInt(e.target.value, 10) || 0);
                        setStages(prev => prev.map(x => (x.id === st.id ? { ...x, followUpDays: v } : x)));
                      }}
                      onBlur={(e) => handleUpdateStageField(st.id, { followUpDays: Math.max(0, parseInt(e.target.value, 10) || 0) })}
                      style={{ width: '50px', padding: '0.35rem', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.8rem', textAlign: 'center' }}
                    />
                    <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>g</span>
                  </div>

                  <input
                    type="text"
                    value={st.autoActionHint || ''}
                    onChange={(e) => setStages(prev => prev.map(x => (x.id === st.id ? { ...x, autoActionHint: e.target.value } : x)))}
                    onBlur={(e) => handleUpdateStageField(st.id, { autoActionHint: e.target.value })}
                    style={{ padding: '0.38rem 0.5rem', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-secondary)', fontSize: '0.76rem' }}
                    placeholder="Azione semiautomatica / promemoria..."
                  />

                  <button
                    type="button"
                    onClick={() => handleDeleteStage(st)}
                    style={{ padding: '5px', background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.35)', borderRadius: '5px', color: '#ef4444', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                    title="Elimina colonna"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>

            {/* Add New Column Form */}
            <form
              onSubmit={handleCreateStage}
              style={{ padding: '0.9rem', borderRadius: '10px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.3)', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}
            >
              <strong style={{ fontSize: '0.86rem', color: '#34d399' }}>+ Aggiungi Nuova Colonna</strong>
              <div style={{ display: 'grid', gridTemplateColumns: '1.3fr 110px 1.6fr', gap: '0.6rem', alignItems: 'center' }}>
                <input
                  type="text"
                  required
                  value={newStageLabel}
                  onChange={e => setNewStageLabel(e.target.value)}
                  placeholder="Es. 4° Contatto, Demo Fissata, In Attesa Firma..."
                  style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.84rem' }}
                />
                <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Timer:</span>
                  <input
                    type="number"
                    min="0"
                    max="90"
                    value={newStageFollowUp}
                    onChange={e => setNewStageFollowUp(e.target.value)}
                    style={{ width: '52px', padding: '0.42rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.82rem', textAlign: 'center' }}
                  />
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>g</span>
                </div>
                <input
                  type="text"
                  value={newStageHint}
                  onChange={e => setNewStageHint(e.target.value)}
                  placeholder="Nota azione semiautomatica (opzionale)"
                  style={{ padding: '0.45rem 0.6rem', borderRadius: '6px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontSize: '0.82rem' }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-secondary)' }}>Colore:</span>
                  {STAGE_COLOR_PRESETS.map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setNewStageColor(c)}
                      style={{
                        width: '20px',
                        height: '20px',
                        borderRadius: '50%',
                        background: c,
                        border: newStageColor === c ? '2px solid #fff' : '1px solid transparent',
                        cursor: 'pointer'
                      }}
                    />
                  ))}
                </div>
                <button
                  type="submit"
                  disabled={savingStage}
                  style={{ padding: '0.48rem 1rem', borderRadius: '6px', border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                >
                  <Plus size={15} /> {savingStage ? 'Creazione…' : 'Aggiungi Colonna'}
                </button>
              </div>
            </form>

            <div style={{ marginTop: '1rem', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setShowStageManager(false)}
                style={{ padding: '0.5rem 1.2rem', borderRadius: '6px', border: 'none', background: 'var(--accent-primary)', color: '#0f172a', fontWeight: 700, cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
              >
                <Check size={15} /> Fatto
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
