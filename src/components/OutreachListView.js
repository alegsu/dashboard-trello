"use client";
import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { RefreshCw, Download, Mail, Eye, ExternalLink, Search, X, Archive, ArchiveRestore } from 'lucide-react';

function formatItDateTime(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('it-IT', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

function getAgeDays(iso) {
  if (!iso) return 0;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 0;
  const now = new Date();
  const startToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startDate = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  return Math.max(0, Math.round((startToday - startDate) / (1000 * 60 * 60 * 24)));
}

function StatusBadge({ status }) {
  if (status === 'REPLIED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: 'rgba(16,185,129,0.16)', color: '#34d399', border: '1px solid rgba(16,185,129,0.4)', whiteSpace: 'nowrap' }}>
        💬 Risposta
      </span>
    );
  }
  if (status === 'DECLINED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: 'rgba(239,68,68,0.15)', color: '#f87171', border: '1px solid rgba(239,68,68,0.4)', whiteSpace: 'nowrap' }}>
        🚫 Click NO
      </span>
    );
  }
  if (status === 'ERROR') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: 'rgba(245,158,11,0.15)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.4)', whiteSpace: 'nowrap' }}>
        ⚠️ Errore
      </span>
    );
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 600, background: 'rgba(56,189,248,0.14)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.35)', whiteSpace: 'nowrap' }}>
      ✉️ In attesa
    </span>
  );
}

export default function OutreachListView({
  activeWorkspace = 'Sitoh!',
  workspaceColor = '#f97316',
  emails = [],
  stageBySlug = {},
  leads = [],
  onOpenLeadModal,
  onGoToAnalyzer,
  onRefreshAll
}) {
  // Clean segmented tabs: ACTIVE_ALL | REPLIED | SENT | DECLINED | ARCHIVED
  const [activeTab, setActiveTab] = useState('ACTIVE_ALL');
  const [ageFilter, setAgeFilter] = useState('ALL'); // ALL | LAST_7 | LAST_30 | OLDER_14 | OLDER_30
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState([]);
  const [checkingReplies, setCheckingReplies] = useState(false);
  const [archiving, setArchiving] = useState(false);
  const [feedback, setFeedback] = useState('');
  const [previewEmail, setPreviewEmail] = useState(null);

  const activeEmails = useMemo(() => emails.filter(e => !e.archivedAt), [emails]);
  const archivedEmails = useMemo(() => emails.filter(e => Boolean(e.archivedAt)), [emails]);

  const counts = useMemo(() => ({
    activeAll: activeEmails.length,
    replied: activeEmails.filter(e => e.status === 'REPLIED').length,
    sent: activeEmails.filter(e => e.status === 'SENT').length,
    declined: activeEmails.filter(e => e.status === 'DECLINED' || e.status === 'ERROR').length,
    archived: archivedEmails.length,
    olderThan14Active: activeEmails.filter(e => e.status !== 'REPLIED' && getAgeDays(e.sentAt) >= 14).length
  }), [activeEmails, archivedEmails]);

  const leadsById = useMemo(() => new Map(leads.map(l => [l.id, l])), [leads]);
  const leadsByEmail = useMemo(() => {
    const m = new Map();
    for (const l of leads) {
      if (l.email) m.set(l.email.trim().toLowerCase(), l);
    }
    return m;
  }, [leads]);

  const filteredEmails = useMemo(() => {
    const q = search.trim().toLowerCase();
    const base = activeTab === 'ARCHIVED' ? archivedEmails : activeEmails;
    return base.filter(item => {
      if (activeTab === 'REPLIED' && item.status !== 'REPLIED') return false;
      if (activeTab === 'SENT' && item.status !== 'SENT') return false;
      if (activeTab === 'DECLINED' && item.status !== 'DECLINED' && item.status !== 'ERROR') return false;

      if (ageFilter !== 'ALL') {
        const age = getAgeDays(item.sentAt);
        if (ageFilter === 'LAST_7' && age > 7) return false;
        if (ageFilter === 'LAST_30' && age > 30) return false;
        if (ageFilter === 'OLDER_14' && age < 14) return false;
        if (ageFilter === 'OLDER_30' && age < 30) return false;
      }

      if (q) {
        const hay = [
          item.businessName,
          item.toEmail,
          item.website,
          item.subject,
          item.replySnippet,
          item.replyFrom
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activeEmails, archivedEmails, activeTab, ageFilter, search]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setSelectedIds([]);
  };

  const toggleSelect = (id) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const toggleSelectAll = () => {
    const visibleIds = filteredEmails.map(e => e.id);
    if (visibleIds.length > 0 && visibleIds.every(id => selectedIds.includes(id))) {
      setSelectedIds([]);
    } else {
      setSelectedIds(visibleIds);
    }
  };

  const handleArchiveAction = async ({ ids = [], olderThanDays = 0, statusTarget = '', archived = true, confirmMsg = '' }) => {
    if (confirmMsg && !window.confirm(confirmMsg)) return;
    setArchiving(true);
    setFeedback('');
    try {
      const res = await fetch('/api/lwa/outreach', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: activeWorkspace,
          ids,
          olderThanDays,
          statusTarget,
          archived
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(`⚠️ ${data.error || 'Errore archiviazione'}`);
      } else {
        setSelectedIds([]);
        setFeedback(
          archived
            ? `📦 ${data.updatedCount} ${data.updatedCount === 1 ? 'email nascosta' : 'email nascoste'} nella scheda Archiviate.`
            : `↩️ ${data.updatedCount} ${data.updatedCount === 1 ? 'email ripristinata' : 'email ripristinate'} nelle mail attive.`
        );
        await onRefreshAll?.();
      }
    } catch {
      setFeedback('⚠️ Errore di connessione durante archiviazione');
    } finally {
      setArchiving(false);
    }
  };

  const handleCheckReplies = async () => {
    setCheckingReplies(true);
    setFeedback('');
    try {
      const res = await fetch('/api/lwa/outreach/check-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: activeWorkspace })
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback(`⚠️ ${data.error || 'Errore controllo casella IMAP'}`);
      } else {
        setFeedback(
          data.newlyReplied > 0
            ? `🎉 Trovate ${data.newlyReplied} nuove risposte su ${data.checkedMessages} email IMAP — spostate automaticamente in Pipeline (🎯 Opportunità)!`
            : `✅ Controllate ${data.checkedMessages} email IMAP — nessuna nuova risposta al momento.`
        );
        await onRefreshAll?.();
      }
    } catch {
      setFeedback('⚠️ Errore di connessione durante il controllo IMAP');
    } finally {
      setCheckingReplies(false);
    }
  };

  const handleExportExcel = () => {
    if (filteredEmails.length === 0) return;
    const rows = filteredEmails.map(item => {
      const linkedLead =
        (item.pipelineLeadId && leadsById.get(item.pipelineLeadId)) ||
        (item.pipelineLead?.id && leadsById.get(item.pipelineLead.id)) ||
        (item.toEmail && leadsByEmail.get(item.toEmail.trim().toLowerCase())) ||
        item.pipelineLead ||
        null;
      const stageLabel = linkedLead?.status ? (stageBySlug[linkedLead.status]?.label || linkedLead.status) : '—';
      return {
        'Data Invio': formatItDateTime(item.sentAt),
        'Attività': item.businessName,
        'Email Contattata': item.toEmail,
        'Sito Web': item.website || '',
        'Stato Email': item.status === 'REPLIED' ? 'Risposta ricevuta' : item.status === 'DECLINED' ? 'Click NO' : item.status === 'ERROR' ? 'Errore' : 'In attesa',
        'Archiviata': item.archivedAt ? 'SÌ' : 'NO',
        'Colonna Pipeline': stageLabel,
        'Oggetto Mail': item.subject || '',
        'Data Risposta': item.repliedAt ? formatItDateTime(item.repliedAt) : '',
        'Risposta / Note': item.replySnippet || item.errorMessage || ''
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mail Inviate');
    XLSX.writeFile(wb, `Mail_Sitoh_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  const tabs = [
    { id: 'ACTIVE_ALL', label: 'Attive', count: counts.activeAll },
    { id: 'REPLIED', label: 'Risposte', count: counts.replied, highlight: counts.replied > 0 ? '#10b981' : null },
    { id: 'SENT', label: 'In attesa', count: counts.sent },
    { id: 'DECLINED', label: 'Rifiutate / Errori', count: counts.declined },
    { id: 'ARCHIVED', label: 'Archiviate', count: counts.archived }
  ];

  const isArchivedTab = activeTab === 'ARCHIVED';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Compact Unified Sub-Header: Tabs + Search + Actions */}
      <div style={{ padding: '0.42rem 1.25rem', background: 'var(--bg-primary)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
        {/* Clean Status / Archive Tabs */}
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', flexWrap: 'wrap' }}>
          {tabs.map(t => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleTabChange(t.id)}
                style={{
                  padding: '0.3rem 0.65rem',
                  borderRadius: '6px',
                  border: active ? `1px solid ${(t.highlight || workspaceColor)}55` : '1px solid transparent',
                  cursor: 'pointer',
                  fontWeight: active ? 700 : 500,
                  fontSize: '0.76rem',
                  background: active ? `${(t.highlight || workspaceColor)}1c` : 'transparent',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '5px'
                }}
              >
                <span>{t.label}</span>
                <span style={{ fontSize: '0.67rem', padding: '0px 5px', borderRadius: '4px', background: 'var(--bg-secondary)', color: active ? 'var(--text-primary)' : (t.highlight || 'var(--text-secondary)'), border: '1px solid var(--border-color)' }}>
                  {t.count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Right: Search, Date Filter, Archive & IMAP */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
            <Search size={12} style={{ position: 'absolute', left: '8px', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca attività, email…"
              style={{
                padding: '0.28rem 0.55rem 0.28rem 1.7rem',
                borderRadius: '5px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                color: 'var(--text-primary)',
                fontSize: '0.75rem',
                width: '170px'
              }}
            />
          </div>

          <select
            value={ageFilter}
            onChange={(e) => setAgeFilter(e.target.value)}
            style={{
              padding: '0.28rem 0.45rem',
              borderRadius: '5px',
              border: ageFilter !== 'ALL' ? `1px solid ${workspaceColor}` : '1px solid var(--border-color)',
              background: 'var(--bg-secondary)',
              color: 'var(--text-primary)',
              fontSize: '0.75rem'
            }}
          >
            <option value="ALL">Data: Tutte</option>
            <option value="LAST_7">Ultimi 7 giorni</option>
            <option value="LAST_30">Ultimi 30 giorni</option>
            <option value="OLDER_14">Oltre 14 giorni</option>
            <option value="OLDER_30">Oltre 30 giorni</option>
          </select>

          {selectedIds.length > 0 && (
            <button
              type="button"
              disabled={archiving}
              onClick={() => handleArchiveAction({ ids: selectedIds, archived: !isArchivedTab })}
              style={{
                padding: '0.28rem 0.65rem',
                borderRadius: '5px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                color: isArchivedTab ? '#34d399' : '#fbbf24',
                fontWeight: 600,
                fontSize: '0.74rem',
                cursor: archiving ? 'wait' : 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              {isArchivedTab ? <ArchiveRestore size={12} /> : <Archive size={12} />}
              {isArchivedTab ? `Ripristina (${selectedIds.length})` : `Archivia (${selectedIds.length})`}
            </button>
          )}

          {!isArchivedTab && counts.olderThan14Active > 0 && (
            <button
              type="button"
              disabled={archiving}
              onClick={() =>
                handleArchiveAction({
                  olderThanDays: 14,
                  statusTarget: 'SENT',
                  archived: true,
                  confirmMsg: `Archiviare le mail "In attesa" più vecchie di 14 giorni? Potrai sempre rivederle nella scheda Archiviate.`
                })
              }
              style={{
                padding: '0.28rem 0.6rem',
                borderRadius: '5px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: 'var(--text-secondary)',
                fontWeight: 500,
                fontSize: '0.74rem',
                cursor: archiving ? 'wait' : 'pointer'
              }}
            >
              Archivia &gt;14gg
            </button>
          )}

          {activeTab === 'DECLINED' && counts.declined > 0 && (
            <button
              type="button"
              disabled={archiving}
              onClick={() =>
                handleArchiveAction({
                  statusTarget: 'DECLINED',
                  archived: true,
                  confirmMsg: `Archiviare tutti i "Click NO"?`
                })
              }
              style={{
                padding: '0.28rem 0.6rem',
                borderRadius: '5px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: 'var(--text-secondary)',
                fontWeight: 500,
                fontSize: '0.74rem',
                cursor: archiving ? 'wait' : 'pointer'
              }}
            >
              Archivia NO
            </button>
          )}

          <button
            type="button"
            disabled={checkingReplies}
            onClick={handleCheckReplies}
            style={{
              padding: '0.3rem 0.7rem',
              borderRadius: '5px',
              border: 'none',
              background: workspaceColor,
              color: '#fff',
              fontWeight: 600,
              fontSize: '0.75rem',
              cursor: checkingReplies ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '5px'
            }}
          >
            <RefreshCw size={12} /> {checkingReplies ? 'Controllo…' : 'Controlla risposte'}
          </button>

          {filteredEmails.length > 0 && (
            <button
              type="button"
              onClick={handleExportExcel}
              style={{
                padding: '0.28rem 0.6rem',
                borderRadius: '5px',
                border: '1px solid var(--border-color)',
                background: 'transparent',
                color: 'var(--text-secondary)',
                fontWeight: 600,
                fontSize: '0.74rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px'
              }}
            >
              <Download size={12} /> Excel
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div style={{ padding: '0.5rem 1.8rem', background: 'rgba(59,130,246,0.1)', borderBottom: '1px solid rgba(59,130,246,0.28)', fontSize: '0.8rem', color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{feedback}</span>
          <button type="button" onClick={() => setFeedback('')} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Full Table */}
      <div style={{ flex: 1, overflow: 'auto', padding: '1rem 1.8rem 1.8rem' }}>
        {filteredEmails.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', border: '1px dashed var(--border-color)', borderRadius: '10px', background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
            <div style={{ fontSize: '2rem', marginBottom: '0.5rem' }}>{isArchivedTab ? '📦' : '📬'}</div>
            <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
              {isArchivedTab
                ? 'Nessuna email archiviata'
                : emails.length === 0
                  ? `Nessuna email inviata ancora in "${activeWorkspace}"`
                  : 'Nessuna email in questa scheda'}
            </strong>
            <span style={{ fontSize: '0.82rem', display: 'block', marginBottom: '0.9rem' }}>
              {isArchivedTab
                ? 'Le email nascoste o archiviate dalle altre schede compariranno qui.'
                : emails.length === 0
                  ? 'Seleziona le attività in Ricerca & Analisi (LWA) e invia una mail di presentazione Sitoh!.'
                  : 'Prova a cambiare tab o filtro data.'}
            </span>
            {emails.length === 0 && onGoToAnalyzer && (
              <button
                type="button"
                onClick={onGoToAnalyzer}
                style={{ padding: '0.48rem 1rem', borderRadius: '7px', border: 'none', background: workspaceColor, color: '#fff', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
              >
                🔬 Vai a Ricerca &amp; Analisi (LWA)
              </button>
            )}
          </div>
        ) : (
          <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden', background: 'var(--bg-elevated)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.8rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)', fontSize: '0.69rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.65rem 0.6rem', width: 32, textAlign: 'center' }}>
                    <input
                      type="checkbox"
                      checked={filteredEmails.length > 0 && filteredEmails.every(e => selectedIds.includes(e.id))}
                      onChange={toggleSelectAll}
                      title="Seleziona tutte"
                    />
                  </th>
                  <th style={{ padding: '0.65rem 0.7rem', width: 128 }}>Data Invio</th>
                  <th style={{ padding: '0.65rem 0.7rem' }}>Attività &amp; Sito</th>
                  <th style={{ padding: '0.65rem 0.7rem' }}>Email</th>
                  <th style={{ padding: '0.65rem 0.7rem' }}>Oggetto &amp; Risposta</th>
                  <th style={{ padding: '0.65rem 0.7rem', width: 130 }}>Stato</th>
                  <th style={{ padding: '0.65rem 0.7rem', width: 155 }}>Pipeline</th>
                  <th style={{ padding: '0.65rem 0.7rem', width: 165, textAlign: 'right' }}>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmails.map((item) => {
                  const isSelected = selectedIds.includes(item.id);
                  const fullLead =
                    (item.pipelineLeadId && leadsById.get(item.pipelineLeadId)) ||
                    (item.pipelineLead?.id && leadsById.get(item.pipelineLead.id)) ||
                    (item.toEmail && leadsByEmail.get(item.toEmail.trim().toLowerCase())) ||
                    null;
                  const stageSlug = fullLead?.status || item.pipelineLead?.status || null;
                  const stageObj = stageSlug ? stageBySlug[stageSlug] : null;
                  const ageDays = getAgeDays(item.sentAt);

                  return (
                    <tr
                      key={item.id}
                      style={{
                        borderBottom: '1px solid var(--border-color)',
                        background: isSelected ? 'rgba(56,189,248,0.06)' : 'transparent'
                      }}
                    >
                      <td style={{ padding: '0.65rem 0.6rem', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleSelect(item.id)}
                        />
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontSize: '0.74rem' }}>
                        <div>{formatItDateTime(item.sentAt)}</div>
                        <div style={{ fontSize: '0.67rem', opacity: 0.75, marginTop: '2px' }}>
                          {ageDays === 0 ? 'Oggi' : ageDays === 1 ? 'Ieri (1g fa)' : `${ageDays}g fa`}
                        </div>
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item.businessName}</div>
                        {item.website && (
                          <a
                            href={item.website.replace(/^http:\/\//i, 'https://').startsWith('https://') ? item.website.replace(/^http:\/\//i, 'https://') : `https://${item.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '0.71rem', color: 'var(--accent-primary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}
                          >
                            {item.website.replace(/^https?:\/\//i, '').replace(/\/+$/, '').slice(0, 38)} <ExternalLink size={10} />
                          </a>
                        )}
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem', color: '#7dd3fc', fontWeight: 600, fontSize: '0.76rem' }}>
                        {item.toEmail}
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem', maxWidth: '300px' }}>
                        <div style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.76rem' }}>
                          {item.subject}
                        </div>
                        {item.replySnippet && (
                          <div
                            style={{
                              marginTop: '4px',
                              padding: '4px 7px',
                              borderRadius: '6px',
                              background: 'rgba(16,185,129,0.12)',
                              border: '1px solid rgba(16,185,129,0.3)',
                              color: '#a7f3d0',
                              fontSize: '0.71rem',
                              lineHeight: 1.35,
                              maxHeight: '48px',
                              overflow: 'hidden'
                            }}
                          >
                            💬 {item.replySnippet}
                          </div>
                        )}
                        {item.status === 'ERROR' && item.errorMessage && (
                          <div style={{ marginTop: '4px', fontSize: '0.7rem', color: '#fbbf24' }}>
                            ⚠️ {item.errorMessage}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem' }}>
                        <StatusBadge status={item.status} />
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem' }}>
                        {stageSlug ? (
                          <button
                            type="button"
                            onClick={() => fullLead && onOpenLeadModal?.(fullLead)}
                            disabled={!fullLead}
                            title={fullLead ? 'Apri scheda nella Pipeline' : ''}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              border: `1px solid ${(stageObj?.color || '#3b82f6')}55`,
                              background: `${stageObj?.color || '#3b82f6'}1c`,
                              color: 'var(--text-primary)',
                              fontSize: '0.72rem',
                              fontWeight: 700,
                              cursor: fullLead ? 'pointer' : 'default',
                              whiteSpace: 'nowrap'
                            }}
                          >
                            <span style={{ width: 7, height: 7, borderRadius: '50%', background: stageObj?.color || '#3b82f6' }} />
                            {stageObj?.label || stageSlug}
                          </button>
                        ) : (
                          <span style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>—</span>
                        )}
                      </td>

                      <td style={{ padding: '0.65rem 0.7rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '4px' }}>
                          <button
                            type="button"
                            onClick={() => setPreviewEmail(item)}
                            title="Anteprima email inviata e risposta"
                            style={{
                              padding: '4px 8px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-primary)',
                              color: 'var(--text-primary)',
                              fontSize: '0.71rem',
                              fontWeight: 600,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <Eye size={12} /> Mail
                          </button>
                          {fullLead && (
                            <button
                              type="button"
                              onClick={() => onOpenLeadModal?.(fullLead)}
                              title="Apri scheda Lead in Pipeline"
                              style={{
                                padding: '4px 8px',
                                borderRadius: '6px',
                                border: '1px solid rgba(16,185,129,0.4)',
                                background: 'rgba(16,185,129,0.12)',
                                color: '#34d399',
                                fontSize: '0.71rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              Scheda
                            </button>
                          )}
                          <button
                            type="button"
                            disabled={archiving}
                            onClick={() => handleArchiveAction({ ids: [item.id], archived: !isArchivedTab })}
                            title={isArchivedTab ? 'Ripristina tra le mail attive' : 'Nascondi / archivia questa email'}
                            style={{
                              padding: '4px 7px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-primary)',
                              color: isArchivedTab ? '#34d399' : 'var(--text-secondary)',
                              fontSize: '0.71rem',
                              cursor: archiving ? 'wait' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center'
                            }}
                          >
                            {isArchivedTab ? <ArchiveRestore size={12} /> : <Archive size={12} />}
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

      {/* Email Preview Modal */}
      {previewEmail && (
        <div
          onClick={() => setPreviewEmail(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 10060, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: '12px',
              width: '760px',
              maxWidth: '96vw',
              maxHeight: '90vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              boxShadow: '0 20px 60px rgba(0,0,0,0.5)'
            }}
          >
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '1rem' }}>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Mail size={16} color={workspaceColor} />
                  <strong style={{ fontSize: '0.98rem', color: 'var(--text-primary)' }}>{previewEmail.businessName}</strong>
                  <StatusBadge status={previewEmail.status} />
                </div>
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  A: <strong style={{ color: '#7dd3fc' }}>{previewEmail.toEmail}</strong> · Inviata il {formatItDateTime(previewEmail.sentAt)}
                </div>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-primary)', marginTop: '2px' }}>
                  Oggetto: <strong>{previewEmail.subject}</strong>
                </div>
              </div>
              <button type="button" onClick={() => setPreviewEmail(null)} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}>
                <X size={18} />
              </button>
            </div>

            {previewEmail.replySnippet && (
              <div style={{ padding: '0.8rem 1.25rem', background: 'rgba(16,185,129,0.12)', borderBottom: '1px solid rgba(16,185,129,0.35)' }}>
                <div style={{ fontSize: '0.76rem', fontWeight: 800, color: '#34d399', marginBottom: '4px' }}>
                  💬 Risposta ricevuta il {formatItDateTime(previewEmail.repliedAt)} ({previewEmail.replyFrom || previewEmail.toEmail})
                </div>
                <div style={{ fontSize: '0.82rem', color: 'var(--text-primary)', whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>
                  {previewEmail.replySnippet}
                </div>
              </div>
            )}

            <div style={{ flex: 1, overflow: 'hidden', background: '#f8fafc', minHeight: '420px' }}>
              <iframe
                title="Anteprima Email Inviata"
                srcDoc={previewEmail.htmlBody || '<p>Nessun contenuto HTML disponibile</p>'}
                sandbox=""
                style={{ width: '100%', height: '100%', minHeight: '420px', border: 'none' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
