'use client';

import React, { useState, useMemo, useEffect, useCallback, useRef } from 'react';
import {
  ChevronLeft, ChevronRight, Calendar as CalendarIcon, Loader, X,
  ExternalLink, CheckCircle2, Clock, AlertTriangle, Users, Filter,
  Image as ImageIcon, ClipboardList, CalendarCheck2, Rocket
} from 'lucide-react';
import { formatItalianDateTime } from '@/utils/igFeed';

const MONTH_NAMES = [
  'Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
  'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'
];

function toYmd(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getCalendarStatusBadge(item) {
  if (item.publishStatus === 'PUBLISHED') {
    return {
      key: 'published',
      label: 'PUBBLICATO',
      icon: '🚀',
      bg: 'rgba(20, 184, 166, 0.22)',
      border: '#14b8a6',
      color: '#2dd4bf'
    };
  }
  if (item.publishStatus === 'SCHEDULED') {
    return {
      key: 'scheduled',
      label: 'SCHEDULATO',
      icon: '🗓️',
      bg: 'rgba(139, 92, 246, 0.25)',
      border: '#8b5cf6',
      color: '#c4b5fd'
    };
  }
  if (item.approvalStatus === 'APPROVED') {
    return {
      key: 'approved',
      label: 'CONFERMATO',
      icon: '✅',
      bg: 'rgba(16, 185, 129, 0.22)',
      border: '#10b981',
      color: '#34d399'
    };
  }
  if (item.approvalStatus === 'CHANGES') {
    return {
      key: 'changes',
      label: 'DA MODIFICARE',
      icon: '✏️',
      bg: 'rgba(245, 158, 11, 0.22)',
      border: '#f59e0b',
      color: '#fbbf24'
    };
  }
  if (item.approvalStatus === 'PENDING') {
    return {
      key: 'pending',
      label: 'DA CONFERMARE',
      icon: '⏳',
      bg: 'rgba(59, 130, 246, 0.22)',
      border: '#3b82f6',
      color: '#93c5fd'
    };
  }
  return {
    key: 'draft',
    label: 'BOZZA',
    icon: '📝',
    bg: 'rgba(148, 163, 184, 0.16)',
    border: 'rgba(148, 163, 184, 0.45)',
    color: '#cbd5e1'
  };
}

export default function SocialCalendar({ clients = [], activeAgency = 'ShinyUp', users = [], currentUser = null, onOpenPlanner, onNotesCountChanged }) {
  const [viewMode, setViewMode] = useState('monthly'); // 'weekly' | 'monthly'
  const [currentDate, setCurrentDate] = useState(() => new Date());
  const [items, setItems] = useState([]);
  const [isLoading, setIsLoading] = useState(false);

  // Filters (isolato rigidamente sull'agenzia selezionata in alto a destra)
  const [selectedClientIds, setSelectedClientIds] = useState([]); // empty = ALL clients of activeAgency
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [clientSearch, setClientSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'draft' | 'pending' | 'approved' | 'changes' | 'scheduled' | 'published'
  const [filterUser, setFilterUser] = useState('');

  // Quick detail modal
  const [selectedItem, setSelectedItem] = useState(null);
  const [updatingItem, setUpdatingItem] = useState(false);
  const pickerRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target)) {
        setShowClientPicker(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  // Generate Monday-to-Sunday days for weekly or monthly view
  const days = useMemo(() => {
    const list = [];
    const base = new Date(currentDate);
    base.setHours(0, 0, 0, 0);

    if (viewMode === 'weekly') {
      const dow = (base.getDay() + 6) % 7; // Mon = 0
      const monday = new Date(base);
      monday.setDate(base.getDate() - dow);
      for (let i = 0; i < 7; i++) {
        const d = new Date(monday);
        d.setDate(monday.getDate() + i);
        list.push(d);
      }
    } else {
      const y = base.getFullYear();
      const m = base.getMonth();
      const firstOfMonth = new Date(y, m, 1);
      const lastOfMonth = new Date(y, m + 1, 0);
      const startPad = (firstOfMonth.getDay() + 6) % 7;
      for (let i = startPad; i > 0; i--) {
        list.push(new Date(y, m, 1 - i));
      }
      for (let i = 1; i <= lastOfMonth.getDate(); i++) {
        list.push(new Date(y, m, i));
      }
      const endDow = (lastOfMonth.getDay() + 6) % 7;
      const endPad = 6 - endDow;
      for (let i = 1; i <= endPad; i++) {
        list.push(new Date(y, m + 1, i));
      }
    }
    return list;
  }, [currentDate, viewMode]);

  const fetchItems = useCallback(async () => {
    if (days.length === 0) return;
    setIsLoading(true);
    try {
      const start = toYmd(days[0]);
      const end = toYmd(days[days.length - 1]);
      const res = await fetch(`/api/ig-feed/calendar?start=${start}&end=${end}&brand=${encodeURIComponent(activeAgency)}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setItems(Array.isArray(data.items) ? data.items : []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [days, activeAgency]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const activeClientsList = useMemo(() => {
    const visible = (clients || []).filter((c) => c.status !== 'NASCOSTO' && c.status !== 'OBSOLETO');
    const counts = new Map();
    for (const it of items) {
      counts.set(it.clientId, (counts.get(it.clientId) || 0) + 1);
    }
    return [...visible].sort((a, b) => {
      const ca = counts.get(a.id) || 0;
      const cb = counts.get(b.id) || 0;
      if ((ca > 0) !== (cb > 0)) return cb - ca;
      return a.name.localeCompare(b.name);
    });
  }, [clients, items]);

  const itemsCountByClient = useMemo(() => {
    const map = new Map();
    for (const it of items) {
      map.set(it.clientId, (map.get(it.clientId) || 0) + 1);
    }
    return map;
  }, [items]);

  // Base filtered (by client, user — agency is already isolated at API level)
  const baseFilteredItems = useMemo(() => {
    const selSet = new Set(selectedClientIds);
    return items.filter((it) => {
      if ((it.agencyBrand || 'ShinyUp') !== activeAgency) return false;
      if (selSet.size > 0 && !selSet.has(it.clientId)) return false;
      if (filterUser && !(it.collaboratorIds || []).includes(filterUser)) return false;
      return true;
    });
  }, [items, activeAgency, selectedClientIds, filterUser]);

  const statusCounts = useMemo(() => {
    const c = { all: baseFilteredItems.length, draft: 0, pending: 0, approved: 0, changes: 0, scheduled: 0, published: 0 };
    for (const it of baseFilteredItems) {
      const badge = getCalendarStatusBadge(it);
      if (c[badge.key] !== undefined) c[badge.key]++;
    }
    return c;
  }, [baseFilteredItems]);

  const visibleItems = useMemo(() => {
    if (statusFilter === 'all') return baseFilteredItems;
    return baseFilteredItems.filter((it) => getCalendarStatusBadge(it).key === statusFilter);
  }, [baseFilteredItems, statusFilter]);

  const itemsByDay = useMemo(() => {
    const map = new Map();
    for (const it of visibleItems) {
      if (!it.scheduledDate) continue;
      if (!map.has(it.scheduledDate)) map.set(it.scheduledDate, []);
      map.get(it.scheduledDate).push(it);
    }
    return map;
  }, [visibleItems]);

  const handlePrev = () => {
    const d = new Date(currentDate);
    if (viewMode === 'weekly') d.setDate(d.getDate() - 7);
    else d.setMonth(d.getMonth() - 1);
    setCurrentDate(d);
  };

  const handleNext = () => {
    const d = new Date(currentDate);
    if (viewMode === 'weekly') d.setDate(d.getDate() + 7);
    else d.setMonth(d.getMonth() + 1);
    setCurrentDate(d);
  };

  const handleToday = () => setCurrentDate(new Date());

  const toggleClientSelection = (cid) => {
    setSelectedClientIds((prev) =>
      prev.includes(cid) ? prev.filter((id) => id !== cid) : [...prev, cid]
    );
  };

  // Drag & drop rescheduling across days
  const handleDropOnDay = async (e, targetYmd) => {
    e.preventDefault();
    const postId = e.dataTransfer.getData('text/plain');
    if (!postId || !targetYmd) return;

    setItems((prev) => prev.map((it) => (it.id === postId ? { ...it, scheduledDate: targetYmd } : it)));
    try {
      await fetch(`/api/ig-feed/posts/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scheduledDate: `${targetYmd}T12:00:00Z` })
      });
    } catch (err) {
      console.error(err);
    }
  };

  // Quick status update from detail modal
  const handleQuickPatchItem = async (postId, patch) => {
    setUpdatingItem(true);
    try {
      const res = await fetch(`/api/ig-feed/posts/${postId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...patch,
          ...(currentUser?.id ? { authorId: currentUser.id } : {})
        })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.post) {
        const mergedPatch = {
          approvalStatus: data.post.approvalStatus,
          approvalLocked: data.post.approvalLocked,
          approvedAt: data.post.approvedAt,
          approvedBy: data.post.approvedBy,
          publishStatus: data.post.publishStatus,
          clientNoteUnread: data.post.clientNoteUnread,
          noteAssigneeId: data.post.noteAssigneeId,
          noteAssignee: data.post.noteAssignee
        };
        setItems((prev) => prev.map((it) => (it.id === postId ? { ...it, ...mergedPatch } : it)));
        setSelectedItem((prev) => (prev && prev.id === postId ? { ...prev, ...mergedPatch } : prev));
        if (patch.clientNoteUnread !== undefined || patch.noteAssigneeId !== undefined) {
          onNotesCountChanged?.();
        }
      }
    } catch (err) {
      console.error(err);
    } finally {
      setUpdatingItem(false);
    }
  };

  const todayYmd = toYmd(new Date());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '0 0.9rem 1.5rem' }}>
      {/* Top Toolbar */}
      <div
        style={{
          padding: '0.8rem 1rem',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '0.75rem',
          borderRadius: '12px',
          border: '1px solid var(--border-color)',
          background: 'var(--bg-glass)',
          backdropFilter: 'blur(12px)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
          <h2 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '1.05rem' }}>
            <CalendarIcon size={18} /> Calendario Multi-Cliente
          </h2>

          {/* Weekly / Monthly switch */}
          <div style={{ display: 'inline-flex', background: 'var(--bg-primary)', borderRadius: '8px', padding: 2, border: '1px solid var(--border-color)' }}>
            {[
              { id: 'weekly', label: 'Settimana' },
              { id: 'monthly', label: 'Mese' }
            ].map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => setViewMode(m.id)}
                style={{
                  padding: '0.35rem 0.85rem',
                  background: viewMode === m.id ? 'var(--accent-primary)' : 'transparent',
                  color: viewMode === m.id ? '#0f172a' : 'var(--text-primary)',
                  border: 'none',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  fontWeight: 700,
                  fontSize: '0.8rem'
                }}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Multi-Client Selector Dropdown */}
          <div ref={pickerRef} style={{ position: 'relative' }}>
            <button
              type="button"
              onClick={() => setShowClientPicker((v) => !v)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                padding: '0.4rem 0.85rem',
                borderRadius: '8px',
                border: selectedClientIds.length > 0 ? '1px solid var(--accent-primary)' : '1px solid var(--border-color)',
                background: selectedClientIds.length > 0 ? 'rgba(59, 130, 246, 0.16)' : 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.82rem',
                fontWeight: 700,
                cursor: 'pointer'
              }}
            >
              <Users size={14} />
              <span>
                {selectedClientIds.length === 0
                  ? 'Tutti i clienti'
                  : selectedClientIds.length === 1
                  ? (activeClientsList.find((c) => c.id === selectedClientIds[0])?.name || '1 cliente')
                  : `${selectedClientIds.length} clienti selezionati`}
              </span>
            </button>

            {showClientPicker && (
              <div
                style={{
                  position: 'absolute',
                  top: 'calc(100% + 6px)',
                  left: 0,
                  width: 290,
                  maxHeight: 360,
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 12,
                  boxShadow: '0 16px 40px rgba(0,0,0,0.45)',
                  zIndex: 60,
                  display: 'flex',
                  flexDirection: 'column',
                  overflow: 'hidden'
                }}
              >
                <div style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <input
                    type="text"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Cerca cliente…"
                    style={{
                      width: '100%',
                      padding: '6px 8px',
                      borderRadius: 6,
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: 12
                    }}
                  />
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 6 }}>
                    <button
                      type="button"
                      onClick={() => setSelectedClientIds([])}
                      style={{ flex: 1, padding: '4px 6px', fontSize: 11, fontWeight: 700, borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', cursor: 'pointer' }}
                    >
                      Mostra Tutti
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const withPosts = activeClientsList.filter((c) => (itemsCountByClient.get(c.id) || 0) > 0).map((c) => c.id);
                        setSelectedClientIds(withPosts);
                      }}
                      style={{ flex: 1, padding: '4px 6px', fontSize: 11, fontWeight: 700, borderRadius: 6, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--accent-primary)', cursor: 'pointer' }}
                    >
                      Solo con post
                    </button>
                  </div>
                </div>

                <div style={{ overflowY: 'auto', padding: '6px' }}>
                  {activeClientsList
                    .filter((c) => !clientSearch.trim() || c.name.toLowerCase().includes(clientSearch.trim().toLowerCase()))
                    .map((c) => {
                      const checked = selectedClientIds.includes(c.id);
                      const count = itemsCountByClient.get(c.id) || 0;
                      return (
                        <label
                          key={c.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            gap: 8,
                            padding: '6px 8px',
                            borderRadius: 7,
                            cursor: 'pointer',
                            background: checked ? 'rgba(59, 130, 246, 0.14)' : 'transparent',
                            fontSize: 12.5
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleClientSelection(c.id)}
                            />
                            <span style={{ width: 9, height: 9, borderRadius: '50%', background: c.color || '#3b82f6', flex: 'none' }} />
                            <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: checked ? 700 : 500 }}>
                              {c.name}
                            </span>
                          </span>
                          {count > 0 && (
                            <span style={{ fontSize: 10.5, fontWeight: 700, padding: '1px 6px', borderRadius: 999, background: 'rgba(255,255,255,0.08)', color: 'var(--text-secondary)' }}>
                              {count}
                            </span>
                          )}
                        </label>
                      );
                    })}
                </div>
              </div>
            )}
          </div>

          {/* Team Member Filter */}
          <select
            value={filterUser}
            onChange={(e) => setFilterUser(e.target.value)}
            style={{ background: 'var(--bg-primary)', color: 'var(--text-primary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '0.4rem 0.6rem', fontSize: '0.82rem' }}
          >
            <option value="">Tutti i collaboratori</option>
            {users.map((u) => (
              <option key={u.id} value={u.id}>{u.name}</option>
            ))}
          </select>
        </div>

        {/* Date Navigation */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
          <strong style={{ minWidth: 195, textAlign: 'center', fontSize: '0.95rem' }}>
            {viewMode === 'weekly' && days.length >= 7
              ? `${days[0].getDate()} ${MONTH_NAMES[days[0].getMonth()].slice(0, 3)} – ${days[6].getDate()} ${MONTH_NAMES[days[6].getMonth()].slice(0, 3)} ${days[6].getFullYear()}`
              : `${MONTH_NAMES[currentDate.getMonth()]} ${currentDate.getFullYear()}`}
          </strong>
          <div style={{ display: 'inline-flex', gap: 4 }}>
            <button type="button" onClick={handlePrev} style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '0.35rem 0.45rem', cursor: 'pointer', color: 'var(--text-primary)' }}>
              <ChevronLeft size={16} />
            </button>
            <button type="button" onClick={handleToday} style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '0.35rem 0.75rem', cursor: 'pointer', color: 'var(--text-primary)', fontWeight: 700, fontSize: '0.8rem' }}>
              Oggi
            </button>
            <button type="button" onClick={handleNext} style={{ background: 'var(--bg-primary)', border: '1px solid var(--border-color)', borderRadius: 6, padding: '0.35rem 0.45rem', cursor: 'pointer', color: 'var(--text-primary)' }}>
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Live Status Legend & Clickable Filter Pills */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          {[
            { id: 'all', label: `Tutti (${statusCounts.all})`, accent: 'var(--accent-primary)' },
            { id: 'pending', label: `⏳ Da confermare (${statusCounts.pending})`, accent: '#3b82f6' },
            { id: 'approved', label: `✅ Confermati (${statusCounts.approved})`, accent: '#10b981' },
            { id: 'changes', label: `✏️ Da modificare (${statusCounts.changes})`, accent: '#f59e0b' },
            { id: 'scheduled', label: `🗓️ Schedulati (${statusCounts.scheduled})`, accent: '#8b5cf6' },
            { id: 'published', label: `🚀 Pubblicati (${statusCounts.published})`, accent: '#14b8a6' },
            { id: 'draft', label: `📝 Bozze (${statusCounts.draft})`, accent: '#94a3b8' }
          ].map((pill) => {
            const active = statusFilter === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setStatusFilter(pill.id)}
                style={{
                  padding: '0.35rem 0.75rem',
                  borderRadius: '999px',
                  fontSize: '0.76rem',
                  fontWeight: 700,
                  cursor: 'pointer',
                  border: active ? `1.5px solid ${pill.accent}` : '1px solid var(--border-color)',
                  background: active ? pill.accent : 'var(--bg-glass)',
                  color: active ? '#0f172a' : 'var(--text-primary)'
                }}
              >
                {pill.label}
              </button>
            );
          })}
        </div>

        {selectedClientIds.length > 0 && (
          <button
            type="button"
            onClick={() => setSelectedClientIds([])}
            style={{ background: 'transparent', border: 'none', color: 'var(--accent-primary)', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer' }}
          >
            ✕ Mostra tutti i clienti
          </button>
        )}
      </div>

      {/* Calendar Grid */}
      <div style={{ position: 'relative' }}>
        {isLoading && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(15, 23, 42, 0.35)', borderRadius: 12, display: 'grid', placeItems: 'center', zIndex: 15 }}>
            <Loader size={28} className="spin" />
          </div>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: '0.45rem' }}>
          {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((d) => (
            <div
              key={d}
              style={{
                textAlign: 'center',
                fontWeight: 800,
                fontSize: '0.75rem',
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: 'var(--text-secondary)',
                padding: '0.45rem',
                background: 'var(--bg-glass)',
                borderRadius: '8px',
                border: '1px solid var(--border-color)'
              }}
            >
              {d}
            </div>
          ))}

          {days.map((dayObj) => {
            const ymd = toYmd(dayObj);
            const isToday = ymd === todayYmd;
            const isCurrentMonth = viewMode === 'weekly' || dayObj.getMonth() === currentDate.getMonth();
            const dayItems = itemsByDay.get(ymd) || [];

            return (
              <div
                key={ymd}
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => handleDropOnDay(e, ymd)}
                style={{
                  minHeight: viewMode === 'weekly' ? '420px' : '148px',
                  background: isToday ? 'rgba(59, 130, 246, 0.08)' : 'var(--bg-glass)',
                  border: isToday ? '1.5px solid var(--accent-primary)' : '1px solid var(--border-color)',
                  borderRadius: '10px',
                  padding: '0.45rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.4rem',
                  opacity: isCurrentMonth ? 1 : 0.42,
                  minWidth: 0
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: '0.78rem', fontWeight: 800, color: isToday ? 'var(--accent-primary)' : 'var(--text-secondary)' }}>
                  <span>
                    {dayObj.getDate()}
                    {viewMode === 'weekly' && ` ${MONTH_NAMES[dayObj.getMonth()].slice(0, 3)}`}
                  </span>
                  {dayItems.length > 0 && (
                    <span style={{ fontSize: '0.68rem', padding: '1px 6px', borderRadius: 999, background: 'rgba(255,255,255,0.08)' }}>
                      {dayItems.length}
                    </span>
                  )}
                </div>

                {dayItems.map((it) => {
                  const badge = getCalendarStatusBadge(it);
                  return (
                    <div
                      key={it.id}
                      draggable
                      onDragStart={(e) => e.dataTransfer.setData('text/plain', it.id)}
                      onClick={() => setSelectedItem(it)}
                      style={{
                        background: 'var(--bg-primary)',
                        border: `1px solid ${badge.border}`,
                        borderLeft: `4px solid ${it.clientColor || '#3b82f6'}`,
                        borderRadius: '8px',
                        padding: '6px 7px',
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '4px',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.16)'
                      }}
                    >
                      {/* Client Name + Mini Thumb */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        {it.thumbSrc ? (
                          <img
                            src={it.thumbSrc}
                            alt=""
                            style={{ width: 26, height: 32, borderRadius: 4, objectFit: 'cover', flex: 'none' }}
                          />
                        ) : (
                          <div style={{ width: 26, height: 32, borderRadius: 4, background: 'rgba(255,255,255,0.06)', display: 'grid', placeItems: 'center', flex: 'none', color: 'var(--text-secondary)' }}>
                            <ImageIcon size={12} />
                          </div>
                        )}
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: '0.73rem', fontWeight: 800, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {it.clientName}
                          </div>
                          <div style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {it.formatLabel} · {it.channels}
                          </div>
                        </div>
                      </div>

                      {/* Copy snippet */}
                      {it.caption && (
                        <div style={{ fontSize: '0.69rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {it.caption}
                        </div>
                      )}

                      {/* Unread note / Assignee mini-row */}
                      {(it.clientNoteUnread || it.noteAssignee) && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexWrap: 'wrap' }}>
                          {it.clientNoteUnread && (
                            <span style={{ fontSize: '0.6rem', fontWeight: 800, padding: '1px 5px', borderRadius: 4, background: 'rgba(239, 68, 68, 0.24)', color: '#fca5a5', border: '1px solid rgba(239, 68, 68, 0.5)' }}>
                              🔴 Nota da leggere
                            </span>
                          )}
                          {it.noteAssignee && (
                            <span style={{ fontSize: '0.6rem', fontWeight: 700, padding: '1px 5px', borderRadius: 4, background: 'rgba(59, 130, 246, 0.2)', color: '#93c5fd' }}>
                              👤 {it.noteAssignee.name}
                            </span>
                          )}
                        </div>
                      )}

                      {/* High-Visibility Status Badge from Client Preview + SCHEDULATO */}
                      <div
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 4,
                          fontSize: '0.64rem',
                          fontWeight: 800,
                          letterSpacing: '0.03em',
                          padding: '2px 6px',
                          borderRadius: '5px',
                          background: badge.bg,
                          color: badge.color,
                          border: `1px solid ${badge.border}`,
                          width: '100%'
                        }}
                      >
                        <span>{badge.icon}</span>
                        <span>{badge.label}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Quick Detail & Scheduling Modal */}
      {selectedItem && (() => {
        const badge = getCalendarStatusBadge(selectedItem);
        const publicUrl =
          typeof window !== 'undefined' && selectedItem.shareToken
            ? `${window.location.origin}/feed/${selectedItem.shareToken}`
            : '';

        return (
          <div
            onClick={() => setSelectedItem(null)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.68)',
              backdropFilter: 'blur(3px)',
              zIndex: 1100,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              padding: 16
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                width: 620,
                maxWidth: '100%',
                maxHeight: '90vh',
                overflowY: 'auto',
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: 14,
                boxShadow: '0 24px 60px rgba(0,0,0,0.5)'
              }}
            >
              {/* Header */}
              <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <span style={{ width: 12, height: 12, borderRadius: '50%', background: selectedItem.clientColor || '#3b82f6' }} />
                  <h3 style={{ margin: 0, fontSize: 16 }}>{selectedItem.clientName}</h3>
                  <span
                    style={{
                      fontSize: 11,
                      fontWeight: 800,
                      padding: '3px 9px',
                      borderRadius: 999,
                      background: badge.bg,
                      color: badge.color,
                      border: `1px solid ${badge.border}`
                    }}
                  >
                    {badge.icon} {badge.label}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                >
                  <X size={18} />
                </button>
              </div>

              {/* Body */}
              <div style={{ padding: 18, display: 'grid', gridTemplateColumns: selectedItem.mediaSrc ? '200px minmax(0, 1fr)' : '1fr', gap: 16 }}>
                {selectedItem.mediaSrc && (
                  <div style={{ borderRadius: 10, overflow: 'hidden', background: '#000', border: '1px solid var(--border-color)', alignSelf: 'start' }}>
                    <img
                      src={selectedItem.thumbSrc || selectedItem.mediaSrc}
                      alt=""
                      style={{ width: '100%', display: 'block', objectFit: 'cover' }}
                    />
                  </div>
                )}

                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 12, color: 'var(--text-secondary)' }}>
                    <span>📅 <strong>{selectedItem.scheduledDate}</strong></span>
                    <span>•</span>
                    <span>🎬 <strong>{selectedItem.formatLabel}</strong></span>
                    <span>•</span>
                    <span>📱 <strong>{selectedItem.channels}</strong></span>
                  </div>

                  {selectedItem.approvedAt && (
                    <div style={{ padding: '7px 10px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', color: '#34d399', fontSize: 12, fontWeight: 700 }}>
                      ✅ Confermato dal cliente il {formatItalianDateTime(selectedItem.approvedAt)}
                      {selectedItem.approvedBy ? ` · ${selectedItem.approvedBy}` : ''}
                    </div>
                  )}

                  <div style={{ padding: '10px 12px', borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', fontSize: 13, lineHeight: 1.5, whiteSpace: 'pre-wrap', maxHeight: 170, overflowY: 'auto' }}>
                    {selectedItem.caption || <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>(Nessun testo inserito)</span>}
                  </div>

                  {(selectedItem.clientNote || selectedItem.clientNoteUnread || selectedItem.noteAssigneeId) && (
                    <div
                      style={{
                        padding: '10px 12px',
                        borderRadius: 8,
                        background: selectedItem.clientNoteUnread ? 'rgba(239, 68, 68, 0.14)' : 'rgba(245, 158, 11, 0.14)',
                        border: selectedItem.clientNoteUnread ? '1px solid rgba(239, 68, 68, 0.45)' : '1px solid rgba(245, 158, 11, 0.4)',
                        fontSize: 12,
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 8
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                        <strong>
                          {selectedItem.clientNoteUnread ? '🔴 Nota cliente (DA LEGGERE)' : '💬 Nota cliente'}
                        </strong>
                        <button
                          type="button"
                          disabled={updatingItem}
                          onClick={() => handleQuickPatchItem(selectedItem.id, { clientNoteUnread: !selectedItem.clientNoteUnread })}
                          style={{
                            padding: '3px 8px',
                            borderRadius: 6,
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: 'pointer',
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-primary)'
                          }}
                        >
                          {selectedItem.clientNoteUnread ? '✓ Segna come letta' : '📩 Segna da leggere'}
                        </button>
                      </div>
                      {selectedItem.clientNote && <div style={{ whiteSpace: 'pre-wrap' }}>{selectedItem.clientNote}</div>}
                    </div>
                  )}

                  {/* Assegna nota / modifica a un collaboratore */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 11.5, fontWeight: 700, color: 'var(--text-secondary)' }}>👤 Assegna nota/modifica a:</span>
                    <select
                      value={selectedItem.noteAssigneeId || ''}
                      disabled={updatingItem}
                      onChange={(e) => handleQuickPatchItem(selectedItem.id, { noteAssigneeId: e.target.value || null })}
                      style={{
                        padding: '5px 8px',
                        borderRadius: 7,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)',
                        fontSize: 12,
                        fontWeight: 600
                      }}
                    >
                      <option value="">— Nessuno —</option>
                      {users.map((u) => (
                        <option key={u.id} value={u.id}>{u.name}</option>
                      ))}
                    </select>
                  </div>

                  {/* Quick 1-Click Status Buttons including SCHEDULATO */}
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase', color: 'var(--text-secondary)', marginBottom: 6 }}>
                      Aggiorna stato rapido:
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        disabled={updatingItem}
                        onClick={() => handleQuickPatchItem(selectedItem.id, { publishStatus: 'SCHEDULED' })}
                        style={{
                          padding: '6px 11px',
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 800,
                          cursor: 'pointer',
                          border: '1.5px solid #8b5cf6',
                          background: selectedItem.publishStatus === 'SCHEDULED' ? '#8b5cf6' : 'rgba(139, 92, 246, 0.16)',
                          color: selectedItem.publishStatus === 'SCHEDULED' ? '#ffffff' : '#c4b5fd',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <CalendarCheck2 size={14} /> SCHEDULATO
                      </button>

                      <button
                        type="button"
                        disabled={updatingItem}
                        onClick={() => handleQuickPatchItem(selectedItem.id, { publishStatus: 'PUBLISHED' })}
                        style={{
                          padding: '6px 11px',
                          borderRadius: 8,
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: 'pointer',
                          border: '1px solid #14b8a6',
                          background: selectedItem.publishStatus === 'PUBLISHED' ? '#14b8a6' : 'rgba(20, 184, 166, 0.15)',
                          color: selectedItem.publishStatus === 'PUBLISHED' ? '#0f172a' : '#2dd4bf',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 5
                        }}
                      >
                        <Rocket size={13} /> Pubblicato
                      </button>

                      {!selectedItem.approvalLocked && (
                        <>
                          <button
                            type="button"
                            disabled={updatingItem}
                            onClick={() => handleQuickPatchItem(selectedItem.id, { approvalStatus: 'PENDING', publishStatus: 'READY' })}
                            style={{
                              padding: '6px 10px',
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: 'pointer',
                              border: '1px solid #3b82f6',
                              background: 'rgba(59, 130, 246, 0.14)',
                              color: '#93c5fd',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            <Clock size={13} /> Da confermare
                          </button>

                          <button
                            type="button"
                            disabled={updatingItem}
                            onClick={() => handleQuickPatchItem(selectedItem.id, { approvalStatus: 'CHANGES', publishStatus: 'DRAFT' })}
                            style={{
                              padding: '6px 10px',
                              borderRadius: 8,
                              fontSize: 12,
                              fontWeight: 700,
                              cursor: 'pointer',
                              border: '1px solid #f59e0b',
                              background: 'rgba(245, 158, 11, 0.14)',
                              color: '#fbbf24',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 4
                            }}
                          >
                            <AlertTriangle size={13} /> Da modificare
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div style={{ padding: '12px 18px', borderTop: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', gap: 8, flexWrap: 'wrap' }}>
                  {onOpenPlanner && (
                    <button
                      type="button"
                      onClick={() => {
                        const cid = selectedItem.clientId;
                        setSelectedItem(null);
                        onOpenPlanner(cid);
                      }}
                      style={{
                        padding: '7px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--accent-primary)',
                        background: 'var(--accent-primary)',
                        color: '#0f172a',
                        fontWeight: 700,
                        fontSize: 12.5,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <ClipboardList size={14} /> Apri nel Piano Editoriale
                    </button>
                  )}
                  {publicUrl && (
                    <a
                      href={publicUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        padding: '7px 12px',
                        borderRadius: 8,
                        border: '1px solid var(--border-color)',
                        background: 'var(--bg-primary)',
                        color: 'var(--text-primary)',
                        fontWeight: 600,
                        fontSize: 12.5,
                        textDecoration: 'none',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 6
                      }}
                    >
                      <ExternalLink size={13} /> Apri Preview Cliente
                    </a>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setSelectedItem(null)}
                  style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-primary)', fontWeight: 600, fontSize: 12.5, cursor: 'pointer' }}
                >
                  Chiudi
                </button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
