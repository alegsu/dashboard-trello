"use client";
import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { RefreshCw, Download, Mail, Eye, ExternalLink, Search, X } from 'lucide-react';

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

function StatusBadge({ status }) {
  if (status === 'REPLIED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, background: 'rgba(16,185,129,0.2)', color: '#34d399', border: '1px solid rgba(16,185,129,0.45)', whiteSpace: 'nowrap' }}>
        💬 Risposta ricevuta
      </span>
    );
  }
  if (status === 'DECLINED') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, background: 'rgba(239,68,68,0.18)', color: '#f87171', border: '1px solid rgba(239,68,68,0.45)', whiteSpace: 'nowrap' }}>
        🚫 Click NO
      </span>
    );
  }
  if (status === 'ERROR') {
    return (
      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 800, background: 'rgba(245,158,11,0.18)', color: '#fbbf24', border: '1px solid rgba(245,158,11,0.45)', whiteSpace: 'nowrap' }}>
        ⚠️ Errore invio
      </span>
    );
  }
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '3px 9px', borderRadius: '999px', fontSize: '0.72rem', fontWeight: 700, background: 'rgba(56,189,248,0.16)', color: '#7dd3fc', border: '1px solid rgba(56,189,248,0.4)', whiteSpace: 'nowrap' }}>
      ✉️ Inviata (in attesa)
    </span>
  );
}

export default function OutreachListView({
  activeWorkspace = 'Sitoh!',
  emails = [],
  stageBySlug = {},
  leads = [],
  onOpenLeadModal,
  onGoToAnalyzer,
  onRefreshAll
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [checkingReplies, setCheckingReplies] = useState(false);
  const [checkFeedback, setCheckFeedback] = useState('');
  const [previewEmail, setPreviewEmail] = useState(null);

  const stats = useMemo(() => ({
    total: emails.length,
    uniqueCompanies: new Set(emails.map(e => (e.toEmail || e.businessName || '').trim().toLowerCase())).size,
    sent: emails.filter(e => e.status === 'SENT').length,
    replied: emails.filter(e => e.status === 'REPLIED').length,
    declined: emails.filter(e => e.status === 'DECLINED').length,
    errors: emails.filter(e => e.status === 'ERROR').length
  }), [emails]);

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
    return emails.filter(item => {
      if (statusFilter !== 'ALL' && item.status !== statusFilter) return false;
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
  }, [emails, search, statusFilter]);

  const handleCheckReplies = async () => {
    setCheckingReplies(true);
    setCheckFeedback('');
    try {
      const res = await fetch('/api/lwa/outreach/check-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: activeWorkspace })
      });
      const data = await res.json();
      if (!res.ok) {
        setCheckFeedback(`⚠️ ${data.error || 'Errore controllo casella IMAP'}`);
      } else {
        setCheckFeedback(
          data.newlyReplied > 0
            ? `🎉 Trovate ${data.newlyReplied} nuove risposte su ${data.checkedMessages} email IMAP — spostate automaticamente in Pipeline (🎯 Opportunità)!`
            : `✅ Controllate ${data.checkedMessages} email IMAP — nessuna nuova risposta al momento.`
        );
        await onRefreshAll?.();
      }
    } catch {
      setCheckFeedback('⚠️ Errore di connessione durante il controllo IMAP');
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
        'Stato Email': item.status === 'REPLIED' ? 'Risposta ricevuta' : item.status === 'DECLINED' ? 'Click NO' : item.status === 'ERROR' ? 'Errore' : 'Inviata',
        'Colonna Pipeline': stageLabel,
        'Oggetto Mail': item.subject || '',
        'Data Risposta': item.repliedAt ? formatItDateTime(item.repliedAt) : '',
        'Risposta / Note': item.replySnippet || item.errorMessage || ''
      };
    });
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Mail Inviate');
    XLSX.writeFile(wb, `Mail_Inviate_${activeWorkspace.replace(/[^a-z0-9]/gi, '_')}_${new Date().toISOString().slice(0, 10)}.xlsx`);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, overflow: 'hidden' }}>
      {/* Top KPI + Actions Strip */}
      <div style={{ padding: '0.85rem 1.8rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', display: 'flex', gap: '0.75rem', flexWrap: 'wrap', alignItems: 'center' }}>
        <button
          type="button"
          onClick={() => setStatusFilter('ALL')}
          style={{
            textAlign: 'left',
            padding: '0.45rem 0.9rem',
            background: statusFilter === 'ALL' ? 'rgba(59,130,246,0.16)' : 'var(--bg-primary)',
            borderRadius: '8px',
            border: statusFilter === 'ALL' ? '1px solid #3b82f6' : '1px solid var(--border-color)',
            borderTop: '3px solid #3b82f6',
            cursor: 'pointer',
            color: 'inherit',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)', textTransform: 'uppercase', fontWeight: 700 }}>
            📬 Totale Mail Inviate
          </span>
          <strong style={{ fontSize: '1.08rem', color: 'var(--text-primary)' }}>
            {stats.total} <span style={{ fontSize: '0.7rem', fontWeight: 500, color: 'var(--text-secondary)' }}>({stats.uniqueCompanies} aziende)</span>
          </strong>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(prev => (prev === 'SENT' ? 'ALL' : 'SENT'))}
          style={{
            textAlign: 'left',
            padding: '0.45rem 0.9rem',
            background: statusFilter === 'SENT' ? 'rgba(56,189,248,0.2)' : 'var(--bg-primary)',
            borderRadius: '8px',
            border: statusFilter === 'SENT' ? '1px solid #38bdf8' : '1px solid var(--border-color)',
            borderTop: '3px solid #38bdf8',
            cursor: 'pointer',
            color: 'inherit',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <span style={{ fontSize: '0.65rem', color: '#7dd3fc', textTransform: 'uppercase', fontWeight: 700 }}>
            ✉️ In Attesa
          </span>
          <strong style={{ fontSize: '1.08rem', color: 'var(--text-primary)' }}>
            {stats.sent} {statusFilter === 'SENT' ? '✓' : ''}
          </strong>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(prev => (prev === 'REPLIED' ? 'ALL' : 'REPLIED'))}
          style={{
            textAlign: 'left',
            padding: '0.45rem 0.9rem',
            background: statusFilter === 'REPLIED' ? 'rgba(16,185,129,0.22)' : 'var(--bg-primary)',
            borderRadius: '8px',
            border: statusFilter === 'REPLIED' ? '1px solid #10b981' : '1px solid var(--border-color)',
            borderTop: '3px solid #10b981',
            cursor: 'pointer',
            color: 'inherit',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <span style={{ fontSize: '0.65rem', color: '#34d399', textTransform: 'uppercase', fontWeight: 700 }}>
            💬 Risposte
          </span>
          <strong style={{ fontSize: '1.08rem', color: stats.replied > 0 ? '#10b981' : 'var(--text-primary)' }}>
            {stats.replied} {statusFilter === 'REPLIED' ? '✓' : ''}
          </strong>
        </button>

        <button
          type="button"
          onClick={() => setStatusFilter(prev => (prev === 'DECLINED' ? 'ALL' : 'DECLINED'))}
          style={{
            textAlign: 'left',
            padding: '0.45rem 0.9rem',
            background: statusFilter === 'DECLINED' ? 'rgba(239,68,68,0.2)' : 'var(--bg-primary)',
            borderRadius: '8px',
            border: statusFilter === 'DECLINED' ? '1px solid #ef4444' : '1px solid var(--border-color)',
            borderTop: '3px solid #ef4444',
            cursor: 'pointer',
            color: 'inherit',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          <span style={{ fontSize: '0.65rem', color: '#f87171', textTransform: 'uppercase', fontWeight: 700 }}>
            🚫 Click NO
          </span>
          <strong style={{ fontSize: '1.08rem', color: 'var(--text-primary)' }}>
            {stats.declined} {statusFilter === 'DECLINED' ? '✓' : ''}
          </strong>
        </button>

        {stats.errors > 0 && (
          <button
            type="button"
            onClick={() => setStatusFilter(prev => (prev === 'ERROR' ? 'ALL' : 'ERROR'))}
            style={{
              textAlign: 'left',
              padding: '0.45rem 0.9rem',
              background: statusFilter === 'ERROR' ? 'rgba(245,158,11,0.2)' : 'var(--bg-primary)',
              borderRadius: '8px',
              border: statusFilter === 'ERROR' ? '1px solid #f59e0b' : '1px solid var(--border-color)',
              borderTop: '3px solid #f59e0b',
              cursor: 'pointer',
              color: 'inherit',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            <span style={{ fontSize: '0.65rem', color: '#fbbf24', textTransform: 'uppercase', fontWeight: 700 }}>
              ⚠️ Errori
            </span>
            <strong style={{ fontSize: '1.08rem', color: '#fbbf24' }}>
              {stats.errors} {statusFilter === 'ERROR' ? '✓' : ''}
            </strong>
          </button>
        )}

        <div style={{ marginLeft: 'auto', display: 'flex', gap: '0.55rem', alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
            <Search size={14} style={{ position: 'absolute', left: '9px', color: 'var(--text-secondary)', pointerEvents: 'none' }} />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cerca attività, email, oggetto…"
              style={{
                padding: '0.42rem 0.7rem 0.42rem 1.9rem',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontSize: '0.8rem',
                width: '215px'
              }}
            />
          </div>

          <button
            type="button"
            disabled={checkingReplies}
            onClick={handleCheckReplies}
            style={{
              padding: '0.44rem 0.9rem',
              borderRadius: '7px',
              border: 'none',
              background: 'linear-gradient(135deg, #6366f1, #4f46e5)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.8rem',
              cursor: checkingReplies ? 'wait' : 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
          >
            <RefreshCw size={13} /> {checkingReplies ? 'Controllo IMAP…' : 'Controlla Risposte (IMAP)'}
          </button>

          {filteredEmails.length > 0 && (
            <button
              type="button"
              onClick={handleExportExcel}
              style={{
                padding: '0.44rem 0.8rem',
                borderRadius: '7px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-primary)',
                color: 'var(--text-primary)',
                fontWeight: 600,
                fontSize: '0.8rem',
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '5px'
              }}
            >
              <Download size={13} /> Excel
            </button>
          )}
        </div>
      </div>

      {checkFeedback && (
        <div style={{ padding: '0.55rem 1.8rem', background: 'rgba(99,102,241,0.12)', borderBottom: '1px solid rgba(99,102,241,0.35)', fontSize: '0.82rem', color: 'var(--text-primary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span>{checkFeedback}</span>
          <button type="button" onClick={() => setCheckFeedback('')} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* Full Table */}
      <div style={{ flex: 1, overflow: 'auto', padding: '1rem 1.8rem 1.8rem' }}>
        {filteredEmails.length === 0 ? (
          <div style={{ padding: '3rem 1.5rem', textAlign: 'center', border: '1px dashed var(--border-color)', borderRadius: '12px', background: 'var(--bg-secondary)', color: 'var(--text-secondary)' }}>
            <div style={{ fontSize: '2.2rem', marginBottom: '0.5rem' }}>📬</div>
            <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.4rem' }}>
              {emails.length === 0
                ? `Nessuna email inviata ancora nello spazio "${activeWorkspace}"`
                : 'Nessuna email corrisponde ai filtri selezionati'}
            </strong>
            <span style={{ fontSize: '0.84rem', display: 'block', marginBottom: '1rem' }}>
              {emails.length === 0
                ? 'Seleziona le attività in Analisi Web (LWA) e invia una mail di presentazione Sitoh!: compariranno qui e automaticamente nella Pipeline.'
                : 'Prova a rimuovere i filtri di stato o la ricerca testuale.'}
            </span>
            {emails.length === 0 && onGoToAnalyzer && (
              <button
                type="button"
                onClick={onGoToAnalyzer}
                style={{ padding: '0.5rem 1.1rem', borderRadius: '8px', border: 'none', background: '#3b82f6', color: '#fff', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
              >
                🔬 Vai ad Analisi Web (LWA)
              </button>
            )}
          </div>
        ) : (
          <div style={{ border: '1px solid var(--border-color)', borderRadius: '10px', overflow: 'hidden', background: 'var(--bg-elevated)' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.81rem' }}>
              <thead>
                <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', textAlign: 'left', color: 'var(--text-secondary)', fontSize: '0.7rem', textTransform: 'uppercase' }}>
                  <th style={{ padding: '0.7rem 0.8rem', width: 130 }}>Data Invio</th>
                  <th style={{ padding: '0.7rem 0.8rem' }}>Attività &amp; Sito</th>
                  <th style={{ padding: '0.7rem 0.8rem' }}>Email Contattata</th>
                  <th style={{ padding: '0.7rem 0.8rem' }}>Oggetto &amp; Risposta</th>
                  <th style={{ padding: '0.7rem 0.8rem', width: 155 }}>Stato Mail</th>
                  <th style={{ padding: '0.7rem 0.8rem', width: 165 }}>Colonna Pipeline</th>
                  <th style={{ padding: '0.7rem 0.8rem', width: 135, textAlign: 'right' }}>Azioni</th>
                </tr>
              </thead>
              <tbody>
                {filteredEmails.map((item) => {
                  const fullLead =
                    (item.pipelineLeadId && leadsById.get(item.pipelineLeadId)) ||
                    (item.pipelineLead?.id && leadsById.get(item.pipelineLead.id)) ||
                    (item.toEmail && leadsByEmail.get(item.toEmail.trim().toLowerCase())) ||
                    null;
                  const stageSlug = fullLead?.status || item.pipelineLead?.status || null;
                  const stageObj = stageSlug ? stageBySlug[stageSlug] : null;

                  return (
                    <tr key={item.id} style={{ borderBottom: '1px solid var(--border-color)' }}>
                      <td style={{ padding: '0.7rem 0.8rem', color: 'var(--text-secondary)', whiteSpace: 'nowrap', fontSize: '0.75rem' }}>
                        <div>{formatItDateTime(item.sentAt)}</div>
                        {item.repliedAt && (
                          <div style={{ color: '#34d399', fontSize: '0.68rem', marginTop: '2px', fontWeight: 700 }}>
                            ↳ Risp. {formatItDateTime(item.repliedAt)}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '0.7rem 0.8rem' }}>
                        <div style={{ fontWeight: 700, color: 'var(--text-primary)' }}>{item.businessName}</div>
                        {item.website && (
                          <a
                            href={item.website.startsWith('http') ? item.website : `https://${item.website}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ fontSize: '0.72rem', color: 'var(--accent-primary)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '3px', marginTop: '2px' }}
                          >
                            🌐 {item.website.replace(/^https?:\/\//i, '').replace(/\/+$/, '').slice(0, 40)} <ExternalLink size={10} />
                          </a>
                        )}
                      </td>

                      <td style={{ padding: '0.7rem 0.8rem', color: '#7dd3fc', fontWeight: 600, fontSize: '0.78rem' }}>
                        {item.toEmail}
                      </td>

                      <td style={{ padding: '0.7rem 0.8rem', maxWidth: '320px' }}>
                        <div style={{ color: 'var(--text-primary)', fontWeight: 600, fontSize: '0.77rem' }}>
                          {item.subject}
                        </div>
                        {item.replySnippet && (
                          <div
                            style={{
                              marginTop: '4px',
                              padding: '4px 8px',
                              borderRadius: '6px',
                              background: 'rgba(16,185,129,0.12)',
                              border: '1px solid rgba(16,185,129,0.32)',
                              color: '#a7f3d0',
                              fontSize: '0.72rem',
                              lineHeight: 1.35,
                              maxHeight: '54px',
                              overflow: 'hidden'
                            }}
                          >
                            💬 {item.replySnippet}
                          </div>
                        )}
                        {item.status === 'ERROR' && item.errorMessage && (
                          <div style={{ marginTop: '4px', fontSize: '0.71rem', color: '#fbbf24' }}>
                            ⚠️ {item.errorMessage}
                          </div>
                        )}
                      </td>

                      <td style={{ padding: '0.7rem 0.8rem' }}>
                        <StatusBadge status={item.status} />
                      </td>

                      <td style={{ padding: '0.7rem 0.8rem' }}>
                        {stageSlug ? (
                          <button
                            type="button"
                            onClick={() => fullLead && onOpenLeadModal?.(fullLead)}
                            disabled={!fullLead}
                            title={fullLead ? 'Clicca per aprire la scheda in Pipeline' : ''}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              padding: '3px 9px',
                              borderRadius: '999px',
                              border: `1px solid ${(stageObj?.color || '#3b82f6')}66`,
                              background: `${stageObj?.color || '#3b82f6'}22`,
                              color: 'var(--text-primary)',
                              fontSize: '0.73rem',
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

                      <td style={{ padding: '0.7rem 0.8rem', textAlign: 'right', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'inline-flex', gap: '5px' }}>
                          <button
                            type="button"
                            onClick={() => setPreviewEmail(item)}
                            title="Visualizza il testo HTML inviato e l'eventuale risposta"
                            style={{
                              padding: '4px 8px',
                              borderRadius: '6px',
                              border: '1px solid var(--border-color)',
                              background: 'var(--bg-primary)',
                              color: 'var(--text-primary)',
                              fontSize: '0.72rem',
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
                              title="Apri scheda Lead nella Pipeline"
                              style={{
                                padding: '4px 8px',
                                borderRadius: '6px',
                                border: '1px solid rgba(16,185,129,0.45)',
                                background: 'rgba(16,185,129,0.14)',
                                color: '#34d399',
                                fontSize: '0.72rem',
                                fontWeight: 700,
                                cursor: 'pointer'
                              }}
                            >
                              🤝 Scheda
                            </button>
                          )}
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
                  <Mail size={16} color="#38bdf8" />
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
