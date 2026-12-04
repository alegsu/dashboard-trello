"use client";
import React, { useState } from 'react';
import styles from './CardModal.module.css';
import { DEFAULT_CRM_STAGES, getDaysInStage } from '@/utils/permissions';

function toDatetimeLocalValue(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function LeadModal({
  lead,
  onClose,
  onUpdate,
  onDelete,
  users = [],
  stages = [],
  activeWorkspace = 'ShinyUp',
  availableWorkspaces = ['ShinyUp', 'Daphlab', 'Sitoh!'],
  onConvertToClient
}) {
  const effectiveStages = stages.length > 0 ? stages : DEFAULT_CRM_STAGES;
  const workspaceOptions = Array.from(
    new Set([activeWorkspace, lead?.brand, ...availableWorkspaces].filter(Boolean))
  );

  const [formData, setFormData] = useState({
    companyName: lead?.companyName || '',
    contactName: lead?.contactName || '',
    email: lead?.email || '',
    phone: lead?.phone || '',
    value: lead?.value ?? '',
    source: lead?.source || '',
    brand: lead?.brand || activeWorkspace || 'ShinyUp',
    status: lead?.status || effectiveStages[0]?.slug || 'LEAD',
    notes: lead?.notes || '',
    assignedToId: lead?.assignedToId || '',
    nextActionDate: lead?.nextActionDate ? new Date(lead.nextActionDate).toISOString().split('T')[0] : '',
    appointmentDate: toDatetimeLocalValue(lead?.appointmentDate),
    appointmentNote: lead?.appointmentNote || ''
  });

  const [saving, setSaving] = useState(false);

  const currentStage = effectiveStages.find(s => s.slug === (lead?.status || formData.status));
  const daysInStage = lead?.id ? getDaysInStage(lead.stageEnteredAt, lead.createdAt) : 0;

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);

    const payload = {
      ...formData,
      appointmentDate: formData.appointmentDate ? new Date(formData.appointmentDate).toISOString() : null,
      appointmentNote: formData.appointmentNote?.trim() || null
    };

    try {
      if (lead?.id) {
        const res = await fetch(`/api/leads/${lead.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          onUpdate(await res.json());
          onClose();
        }
      } else {
        const res = await fetch('/api/leads', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          onUpdate(await res.json());
          onClose();
        }
      }
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm('Vuoi davvero eliminare questo Lead?')) return;
    setSaving(true);
    const res = await fetch(`/api/leads/${lead.id}`, { method: 'DELETE' });
    if (res.ok) {
      onDelete(lead.id);
      onClose();
    }
    setSaving(false);
  };

  const inputStyle = {
    padding: '0.5rem',
    borderRadius: '6px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-secondary)',
    color: 'var(--text-primary)',
    fontFamily: 'inherit',
    fontSize: '0.85rem'
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={e => e.stopPropagation()} style={{ maxWidth: '660px', padding: '1.8rem', maxHeight: '92vh', overflowY: 'auto' }}>
        <button className={styles.closeBtn} onClick={onClose}>&times;</button>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.6rem', marginBottom: '1rem', paddingRight: '2rem' }}>
          <h2 style={{ margin: 0, color: 'var(--text-primary)', fontSize: '1.25rem' }}>
            {lead?.id ? `Modifica Lead — ${lead.companyName}` : 'Nuovo Lead / Contatto'}
          </h2>
          {lead?.id && (
            <span
              style={{
                fontSize: '0.75rem',
                fontWeight: 700,
                padding: '0.25rem 0.65rem',
                borderRadius: '999px',
                background:
                  currentStage?.followUpDays > 0 && daysInStage >= currentStage.followUpDays
                    ? 'rgba(239, 68, 68, 0.18)'
                    : 'rgba(59, 130, 246, 0.16)',
                color:
                  currentStage?.followUpDays > 0 && daysInStage >= currentStage.followUpDays
                    ? '#f87171'
                    : '#60a5fa',
                border:
                  currentStage?.followUpDays > 0 && daysInStage >= currentStage.followUpDays
                    ? '1px solid rgba(239, 68, 68, 0.45)'
                    : '1px solid rgba(59, 130, 246, 0.35)'
              }}
            >
              ⏱️ In colonna da {daysInStage === 0 ? 'oggi' : `${daysInStage} ${daysInStage === 1 ? 'giorno' : 'giorni'}`}
              {currentStage?.followUpDays > 0 ? ` (SLA ${currentStage.followUpDays}g)` : ''}
            </span>
          )}
        </div>

        {lead?.id && lead?.outreachSummary && (
          <div
            style={{
              marginBottom: '0.85rem',
              padding: '0.65rem 0.85rem',
              borderRadius: '8px',
              background:
                lead.outreachSummary.status === 'REPLIED'
                  ? 'rgba(16, 185, 129, 0.14)'
                  : lead.outreachSummary.status === 'DECLINED'
                    ? 'rgba(239, 68, 68, 0.14)'
                    : 'rgba(56, 189, 248, 0.14)',
              border:
                lead.outreachSummary.status === 'REPLIED'
                  ? '1px solid rgba(16, 185, 129, 0.45)'
                  : lead.outreachSummary.status === 'DECLINED'
                    ? '1px solid rgba(239, 68, 68, 0.45)'
                    : '1px solid rgba(56, 189, 248, 0.4)',
              fontSize: '0.79rem',
              color: 'var(--text-primary)'
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', fontWeight: 700 }}>
              <span>
                {lead.outreachSummary.status === 'REPLIED'
                  ? '💬 Ha risposto alla mail!'
                  : lead.outreachSummary.status === 'DECLINED'
                    ? '🚫 Ha cliccato "No, non mi interessa"'
                    : `✉️ Contattata via mail (${lead.outreachSummary.totalSent} ${lead.outreachSummary.totalSent === 1 ? 'invio' : 'invii'})`}
              </span>
              {lead.outreachSummary.lastSentAt && (
                <span style={{ fontSize: '0.72rem', opacity: 0.85 }}>
                  Ultimo invio: {new Date(lead.outreachSummary.lastSentAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>
            {lead.outreachSummary.subject && (
              <div style={{ fontSize: '0.74rem', color: 'var(--text-secondary)', marginTop: '3px' }}>
                Oggetto: <em>{lead.outreachSummary.subject}</em>
              </div>
            )}
            {lead.outreachSummary.replySnippet && (
              <div style={{ marginTop: '6px', padding: '0.45rem 0.6rem', borderRadius: '6px', background: 'rgba(0,0,0,0.22)', fontSize: '0.76rem', whiteSpace: 'pre-wrap' }}>
                {lead.outreachSummary.replySnippet}
              </div>
            )}
          </div>
        )}

        {lead?.id && currentStage?.autoActionHint && (
          <div style={{ marginBottom: '1rem', padding: '0.55rem 0.8rem', borderRadius: '8px', background: 'rgba(16, 185, 129, 0.08)', border: '1px solid rgba(16, 185, 129, 0.25)', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            ⚡ <strong style={{ color: '#34d399' }}>Azione suggerita fase ({currentStage.label}):</strong> {currentStage.autoActionHint}
          </div>
        )}

        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '0.95rem' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Azienda (Obbligatorio)
              <input required type="text" name="companyName" value={formData.companyName} onChange={handleChange} style={inputStyle} />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Referente
              <input type="text" name="contactName" value={formData.contactName} onChange={handleChange} style={inputStyle} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Email
              <input type="email" name="email" value={formData.email} onChange={handleChange} style={inputStyle} />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Telefono
              <input type="text" name="phone" value={formData.phone} onChange={handleChange} style={inputStyle} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Colonna Pipeline
              <select name="status" value={formData.status} onChange={handleChange} style={inputStyle}>
                {effectiveStages.map(s => (
                  <option key={s.slug} value={s.slug}>
                    {s.label}
                  </option>
                ))}
                {!effectiveStages.some(s => s.slug === formData.status) && formData.status && (
                  <option value={formData.status}>{formData.status}</option>
                )}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Valore Stimato (€)
              <input type="number" name="value" value={formData.value} onChange={handleChange} style={inputStyle} />
            </label>
          </div>

          {/* Appuntamento a Calendario Interno */}
          <div style={{ padding: '0.85rem', borderRadius: '8px', background: 'rgba(99, 102, 241, 0.08)', border: '1px solid rgba(99, 102, 241, 0.3)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.55rem' }}>
              <strong style={{ fontSize: '0.84rem', color: '#a5b4fc' }}>📆 Appuntamento a Calendario Interno</strong>
              {formData.appointmentDate && (
                <button
                  type="button"
                  onClick={() => setFormData(prev => ({ ...prev, appointmentDate: '', appointmentNote: '' }))}
                  style={{ fontSize: '0.72rem', background: 'transparent', border: 'none', color: '#f87171', cursor: 'pointer' }}
                >
                  Rimuovi appuntamento
                </button>
              )}
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1.3fr', gap: '0.8rem' }}>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem' }}>
                Data e Ora Appuntamento
                <input
                  type="datetime-local"
                  name="appointmentDate"
                  value={formData.appointmentDate}
                  onChange={handleChange}
                  style={{ ...inputStyle, colorScheme: 'dark' }}
                />
              </label>
              <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.78rem' }}>
                Oggetto / Nota Appuntamento
                <input
                  type="text"
                  name="appointmentNote"
                  value={formData.appointmentNote}
                  onChange={handleChange}
                  placeholder="Es. Call conoscitiva, Presentazione preventivo, 2° contatto..."
                  style={inputStyle}
                />
              </label>
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Reminder (Prossima Azione)
              <input type="date" name="nextActionDate" value={formData.nextActionDate} onChange={handleChange} style={{ ...inputStyle, colorScheme: 'dark' }} />
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Fonte (Sito, Radar Opportunità, Passaparola...)
              <input type="text" name="source" value={formData.source} onChange={handleChange} style={inputStyle} />
            </label>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.9rem' }}>
            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Spazio di Lavoro / Brand
              <select name="brand" value={formData.brand} onChange={handleChange} style={inputStyle}>
                {workspaceOptions.map(ws => (
                  <option key={ws} value={ws}>{ws}</option>
                ))}
              </select>
            </label>

            <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
              Commerciale Assegnato
              <select name="assignedToId" value={formData.assignedToId} onChange={handleChange} style={inputStyle}>
                <option value="">Nessuno</option>
                {users.map(u => (
                  <option key={u.id} value={u.id}>{u.name}</option>
                ))}
              </select>
            </label>
          </div>

          <label style={{ display: 'flex', flexDirection: 'column', gap: '0.3rem', fontSize: '0.82rem' }}>
            Note / Appunti Commerciali
            <textarea name="notes" value={formData.notes} onChange={handleChange} rows={4} style={{ ...inputStyle, resize: 'vertical' }} />
          </label>

          <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '0.5rem' }}>
            <div>
              {lead?.id && (
                <button type="button" onClick={handleDelete} disabled={saving} style={{ padding: '0.6rem 1rem', background: 'transparent', border: '1px solid var(--status-danger)', color: 'var(--status-danger)', borderRadius: '6px', cursor: 'pointer' }}>
                  Elimina
                </button>
              )}
            </div>

            <div style={{ display: 'flex', gap: '0.8rem' }}>
              <button type="button" onClick={onClose} style={{ padding: '0.6rem 1rem', background: 'var(--bg-elevated)', border: '1px solid var(--border-color)', color: 'var(--text-primary)', borderRadius: '6px', cursor: 'pointer' }}>
                Annulla
              </button>
              <button type="submit" disabled={saving} style={{ padding: '0.6rem 1.2rem', background: 'var(--accent-primary)', border: 'none', color: '#0f172a', borderRadius: '6px', cursor: 'pointer', fontWeight: 'bold' }}>
                {saving ? 'Salvataggio...' : 'Salva Lead'}
              </button>
            </div>
          </div>

          {lead?.id && lead?.status === 'VINTO' && onConvertToClient && (
            <div style={{ marginTop: '0.8rem', borderTop: '1px solid var(--border-color)', paddingTop: '0.9rem', textAlign: 'center' }}>
              <button type="button" onClick={() => onConvertToClient(lead)} style={{ padding: '0.75rem 1.4rem', background: 'linear-gradient(135deg, #34d399, #10b981)', border: 'none', color: '#fff', borderRadius: '8px', cursor: 'pointer', fontWeight: 'bold', fontSize: '0.95rem', boxShadow: '0 4px 10px rgba(16, 185, 129, 0.3)' }}>
                🎉 Converti in Cliente Operativo! 🎉
              </button>
              <p style={{ fontSize: '0.75rem', color: 'var(--text-secondary)', marginTop: '0.4rem' }}>Crea un nuovo Cliente nella Dashboard usando i dati di questo Lead.</p>
            </div>
          )}
        </form>
      </div>
    </div>
  );
}
