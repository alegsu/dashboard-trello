"use client";
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Mail, Send, Settings, Inbox, RefreshCw, CheckCircle2, AlertCircle,
  X, Eye, Trash2, Check, MessageSquareReply, Server, Sparkles
} from 'lucide-react';
import {
  getPrimaryEmailFromLead,
  extractLeadIssuesForEmail,
  buildDefaultSitohSubject,
  buildDefaultSitohIntro,
  buildSitohHtmlEmail,
  buildSitohPlainText
} from '@/utils/sitohEmailTemplate';

export default function SitohEmailModal({
  isOpen,
  initialTab = 'compose', // 'compose' | 'history' | 'settings'
  selectedLeads = [],
  activeWorkspace = 'Sitoh!',
  currentUser,
  onClose,
  onOutreachUpdated
}) {
  const [tab, setTab] = useState(initialTab);
  const [mailConfig, setMailConfig] = useState(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  // Settings form state
  const [cfgForm, setCfgForm] = useState({
    fromName: 'Sitoh! — Siti web per chi lavora davvero',
    fromEmail: '',
    replyTo: '',
    senderPhone: '',
    noRedirectUrl: 'https://sitoh.it/proposta-sitoh/',
    smtpHost: '',
    smtpPort: 465,
    smtpSecure: true,
    smtpUser: '',
    smtpPass: '',
    imapHost: '',
    imapPort: 993,
    imapSecure: true,
    imapUser: '',
    imapPass: '',
    imapFolder: 'INBOX'
  });
  const [savingCfg, setSavingCfg] = useState(false);
  const [testingCfg, setTestingCfg] = useState(null); // 'smtp' | 'imap' | 'both' | null
  const [testResult, setTestResult] = useState(null);

  // Compose state
  const [recipients, setRecipients] = useState([]);
  const [previewIdx, setPreviewIdx] = useState(0);
  const [customSubjectOverride, setCustomSubjectOverride] = useState('');
  const [customIntroOverride, setCustomIntroOverride] = useState('');
  const [customClosing, setCustomClosing] = useState(
    'Non ti chiediamo di immaginarlo: se vuoi, ti prepariamo una demo gratuita del vostro nuovo sito con i vostri testi, orari e contatti. La guardi con calma, senza alcun impegno, e decidi solo se ti piace.'
  );
  const [yesCtaText, setYesCtaText] = useState('✅ SÌ, MI INTERESSA! Fammi vedere la demo →');
  const [noCtaText, setNoCtaText] = useState('No, non mi interessa');
  const [noRedirectUrl, setNoRedirectUrl] = useState('https://sitoh.it/proposta-sitoh/');
  const [ctaUrl, setCtaUrl] = useState('https://www.sitoh.it');
  const [showPricing, setShowPricing] = useState(true);
  const [previewPaneMode, setPreviewPaneMode] = useState('preview'); // 'preview' | 'html'
  const [customHtmlOverride, setCustomHtmlOverride] = useState('');
  const [sending, setSending] = useState(false);
  const [sendSummary, setSendSummary] = useState(null);

  // Outreach history & IMAP reply monitor state
  const [history, setHistory] = useState([]);
  const [historyStats, setHistoryStats] = useState({ total: 0, sent: 0, replied: 0, declined: 0, errors: 0, archived: 0 });
  const [historySubTab, setHistorySubTab] = useState('ACTIVE_ALL'); // ACTIVE_ALL | REPLIED | SENT | DECLINED | ARCHIVED
  const [checkingReplies, setCheckingReplies] = useState(false);
  const [replyCheckMsg, setReplyCheckMsg] = useState('');

  const handleToggleArchiveEmail = async (id, archived) => {
    try {
      const res = await fetch('/api/lwa/outreach', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: activeWorkspace, ids: [id], archived })
      });
      if (res.ok) {
        await loadConfigAndHistory();
      }
    } catch {}
  };

  const onOutreachUpdatedRef = useRef(onOutreachUpdated);
  useEffect(() => {
    onOutreachUpdatedRef.current = onOutreachUpdated;
  }, [onOutreachUpdated]);

  const wasOpenRef = useRef(false);

  useEffect(() => {
    if (isOpen && !wasOpenRef.current) {
      setTab(initialTab);
      setSendSummary(null);
      setTestResult(null);
      setReplyCheckMsg('');
      const mapped = (selectedLeads || []).map((lead) => ({
        lwaLeadId: lead.id,
        businessName: lead.name || '',
        website: lead.website || '',
        city: lead.city || '',
        category: lead.category || '',
        opportunityScore: lead.opportunityScore ?? 0,
        toEmail: getPrimaryEmailFromLead(lead),
        allEmails: lead.audit?.contacts?.emails || [],
        issues: extractLeadIssuesForEmail(lead),
        included: Boolean(getPrimaryEmailFromLead(lead)),
        lead
      }));
      setRecipients(mapped);
      setPreviewIdx(0);
    }
    wasOpenRef.current = isOpen;
  }, [isOpen, initialTab, selectedLeads]);

  const loadConfigAndHistory = useCallback(async () => {
    if (!isOpen) return;
    setLoadingConfig(true);
    try {
      const ws = encodeURIComponent(activeWorkspace || 'Sitoh!');
      const [resCfg, resHist] = await Promise.all([
        fetch(`/api/lwa/mail-config?workspace=${ws}`, { cache: 'no-store' }),
        fetch(`/api/lwa/outreach?workspace=${ws}`, { cache: 'no-store' })
      ]);
      if (resCfg.ok) {
        const c = await resCfg.json();
        setMailConfig(c);
        setNoRedirectUrl(c.noRedirectUrl || 'https://sitoh.it/proposta-sitoh/');
        setCfgForm((prev) => ({
          ...prev,
          fromName: c.fromName || prev.fromName,
          fromEmail: c.fromEmail || '',
          replyTo: c.replyTo || '',
          senderPhone: c.senderPhone || '',
          noRedirectUrl: c.noRedirectUrl || 'https://sitoh.it/proposta-sitoh/',
          smtpHost: c.smtpHost || '',
          smtpPort: c.smtpPort || 465,
          smtpSecure: c.smtpSecure !== false,
          smtpUser: c.smtpUser || '',
          smtpPass: '',
          imapHost: c.imapHost || '',
          imapPort: c.imapPort || 993,
          imapSecure: c.imapSecure !== false,
          imapUser: c.imapUser || '',
          imapPass: '',
          imapFolder: c.imapFolder || 'INBOX'
        }));
      }
      if (resHist.ok) {
        const h = await resHist.json();
        setHistory(h.emails || []);
        setHistoryStats(h.stats || { total: 0, sent: 0, replied: 0, errors: 0 });
        onOutreachUpdatedRef.current?.(h.emails || []);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingConfig(false);
    }
  }, [isOpen, activeWorkspace]);

  useEffect(() => {
    if (isOpen) {
      loadConfigAndHistory();
    }
  }, [isOpen, activeWorkspace, loadConfigAndHistory]);

  const activePreviewRecipient = recipients[previewIdx] || recipients[0] || {
    businessName: 'Pizzeria da Mario',
    website: 'www.pizzeriadamario.it',
    toEmail: 'info@pizzeriadamario.it',
    issues: [
      'La grafica appare datata rispetto agli standard di oggi: chi vi scopre da telefono decide in 3 secondi se contattarvi o passare oltre.',
      'Alcuni dettagli lato Privacy / Cookie / HTTPS e dati aziendali nel footer andrebbero sistemati per stare tranquilli con le norme attuali.'
    ],
    lead: { name: 'Pizzeria da Mario', website: 'www.pizzeriadamario.it' }
  };

  const previewSubject = useMemo(() => {
    if (customSubjectOverride.trim()) return customSubjectOverride.trim();
    return buildDefaultSitohSubject(activePreviewRecipient.lead || activePreviewRecipient);
  }, [customSubjectOverride, activePreviewRecipient]);

  const generatedPreviewHtml = useMemo(() => {
    const replyEmail = cfgForm.replyTo || cfgForm.fromEmail || cfgForm.smtpUser || 'ciao@sitoh.it';
    return buildSitohHtmlEmail({
      businessName: activePreviewRecipient.businessName,
      website: activePreviewRecipient.website,
      issues: activePreviewRecipient.issues || [],
      customIntro: customIntroOverride.trim() || buildDefaultSitohIntro(activePreviewRecipient.lead || activePreviewRecipient),
      customClosing,
      yesCtaText,
      noCtaText,
      ctaUrl,
      replyEmail,
      noUrl: '{{NO_URL}}',
      senderName: cfgForm.fromName || 'Il team di Sitoh!',
      senderPhone: cfgForm.senderPhone || '',
      showPricing
    });
  }, [activePreviewRecipient, customIntroOverride, customClosing, yesCtaText, noCtaText, ctaUrl, cfgForm.replyTo, cfgForm.fromEmail, cfgForm.smtpUser, cfgForm.fromName, cfgForm.senderPhone, showPricing]);

  const previewHtml = customHtmlOverride.trim() ? customHtmlOverride : generatedPreviewHtml;

  const readyRecipients = useMemo(
    () => recipients.filter((r) => r.included && r.toEmail && r.toEmail.includes('@')),
    [recipients]
  );

  if (!isOpen) return null;

  const handleSaveConfig = async (e) => {
    e.preventDefault();
    setSavingCfg(true);
    setTestResult(null);
    try {
      const res = await fetch('/api/lwa/mail-config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: activeWorkspace, ...cfgForm })
      });
      const data = await res.json();
      if (res.ok) {
        setMailConfig(data.config);
        setCfgForm((prev) => ({ ...prev, smtpPass: '', imapPass: '' }));
        setTestResult({ saved: true, message: `✅ Configurazione SMTP / IMAP salvata per "${activeWorkspace}"!` });
      } else {
        setTestResult({ saved: false, message: data.error || 'Errore salvataggio' });
      }
    } finally {
      setSavingCfg(false);
    }
  };

  const handleTestServer = async (testType) => {
    setTestingCfg(testType);
    setTestResult(null);
    try {
      const res = await fetch('/api/lwa/mail-config', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: activeWorkspace, testType, ...cfgForm })
      });
      const data = await res.json();
      setTestResult(data);
    } catch {
      setTestResult({ error: 'Errore di rete durante il test server' });
    } finally {
      setTestingCfg(null);
    }
  };

  const handleSendEmails = async () => {
    if (readyRecipients.length === 0) return;
    if (!mailConfig?.smtpConfigured) {
      alert(`Configura prima il Server in Uscita (SMTP) nella scheda "⚙️ Server Mail" per lo spazio ${activeWorkspace}.`);
      setTab('settings');
      return;
    }
    if (!window.confirm(`Inviare l'email di presentazione Sitoh! a ${readyRecipients.length} ${readyRecipients.length === 1 ? 'destinatario' : 'destinatari'}?`)) {
      return;
    }

    setSending(true);
    setSendSummary(null);
    try {
      const payloadItems = readyRecipients.map((r) => {
        const subject = customSubjectOverride.trim() || buildDefaultSitohSubject(r.lead || r);
        const intro = customIntroOverride.trim() || buildDefaultSitohIntro(r.lead || r);
        return {
          lwaLeadId: r.lwaLeadId,
          businessName: r.businessName,
          website: r.website,
          toEmail: r.toEmail.trim(),
          subject,
          issues: r.issues || [],
          customIntro: intro,
          customClosing,
          yesCtaText,
          noCtaText,
          noRedirectUrl: noRedirectUrl.trim(),
          ctaUrl,
          showPricing,
          customHtml: customHtmlOverride.trim() ? customHtmlOverride : null
        };
      });

      const res = await fetch('/api/lwa/outreach', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspace: activeWorkspace,
          sentById: currentUser?.id || null,
          items: payloadItems
        })
      });
      const data = await res.json();
      if (!res.ok) {
        setSendSummary({ ok: false, message: data.error || 'Errore durante invio email' });
      } else {
        setSendSummary({
          ok: true,
          message: `🚀 Invio completato: ${data.sentCount} inviate${data.savedToSentCount > 0 ? ` (salvate anche in "${data.sentMailboxPath || 'Posta Inviata'}" del tuo host ✓)` : ''} e tracciate in Pipeline (1° Contatto)${data.errorCount > 0 ? `, ${data.errorCount} errori` : ''}${data.skippedCount > 0 ? `, ${data.skippedCount} disiscritti esclusi` : ''}!`
        });
        await loadConfigAndHistory();
      }
    } catch {
      setSendSummary({ ok: false, message: 'Errore di connessione durante invio email' });
    } finally {
      setSending(false);
    }
  };

  const handleCheckReplies = async () => {
    setCheckingReplies(true);
    setReplyCheckMsg('');
    try {
      const res = await fetch('/api/lwa/outreach/check-replies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspace: activeWorkspace })
      });
      const data = await res.json();
      if (!res.ok) {
        setReplyCheckMsg(`⚠️ ${data.error || 'Errore controllo IMAP'}`);
      } else {
        const updated = data.emails || [];
        setHistory(updated);
        setHistoryStats({
          total: updated.length,
          sent: updated.filter(e => e.status === 'SENT').length,
          replied: updated.filter(e => e.status === 'REPLIED').length,
          declined: updated.filter(e => e.status === 'DECLINED').length,
          errors: updated.filter(e => e.status === 'ERROR').length
        });
        onOutreachUpdated?.(updated);
        setReplyCheckMsg(
          data.newlyReplied > 0
            ? `🎉 Trovate ${data.newlyReplied} nuove risposte su ${data.checkedMessages} email IMAP — spostate automaticamente in Pipeline (🎯 Opportunità)!`
            : `✅ Controllate ${data.checkedMessages} email in IMAP — nessuna nuova risposta al momento.`
        );
      }
    } catch {
      setReplyCheckMsg('⚠️ Errore di connessione durante il controllo IMAP');
    } finally {
      setCheckingReplies(false);
    }
  };

  const inputStyle = {
    width: '100%',
    padding: '0.48rem 0.65rem',
    borderRadius: '6px',
    border: '1px solid var(--border-color)',
    background: 'var(--bg-primary)',
    color: 'var(--text-primary)',
    fontSize: '0.82rem',
    fontFamily: 'inherit'
  };

  return (
    <div
      style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)', zIndex: 10050, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}
      onClick={onClose}
    >
      <div
        style={{
          background: 'var(--bg-primary)',
          border: '1px solid var(--border-color)',
          borderRadius: '14px',
          width: '1180px',
          maxWidth: '98vw',
          height: '90vh',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden',
          boxShadow: '0 24px 60px rgba(0,0,0,0.55)'
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div style={{ padding: '0.95rem 1.4rem', borderBottom: '1px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.8rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.8rem', flexWrap: 'wrap' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '3px 10px', borderRadius: '999px', background: '#faf8f4', color: '#111', border: '1.5px solid #111', boxShadow: '3px 3px 0 #b9d9ea', fontWeight: 900, fontSize: '0.92rem' }}>
              Sitoh<span style={{ background: '#b9d9ea', border: '1px solid #111', borderRadius: '999px', padding: '0 5px', fontSize: '0.78rem' }}>!</span>
            </div>
            <div>
              <h2 style={{ margin: 0, fontSize: '1.08rem', color: 'var(--text-primary)' }}>
                Email di Presentazione &amp; Monitoraggio Risposte ({activeWorkspace})
              </h2>
              <div style={{ fontSize: '0.73rem', color: 'var(--text-secondary)', display: 'flex', gap: '0.7rem', alignItems: 'center', marginTop: '2px' }}>
                <span>SMTP Uscita: <strong style={{ color: mailConfig?.smtpConfigured ? '#10b981' : '#f59e0b' }}>{mailConfig?.smtpConfigured ? '● Configurato' : '○ Da configurare'}</strong></span>
                <span>IMAP Entrata: <strong style={{ color: mailConfig?.imapConfigured ? '#10b981' : '#f59e0b' }}>{mailConfig?.imapConfigured ? '● Configurato' : '○ Da configurare'}</strong></span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
            <div style={{ display: 'inline-flex', background: 'var(--bg-primary)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)', gap: '3px' }}>
              <button
                type="button"
                onClick={() => setTab('compose')}
                style={{ padding: '0.38rem 0.75rem', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, background: tab === 'compose' ? '#10b981' : 'transparent', color: tab === 'compose' ? '#fff' : 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Send size={13} /> Componi ({readyRecipients.length})
              </button>
              <button
                type="button"
                onClick={() => setTab('history')}
                style={{ padding: '0.38rem 0.75rem', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, background: tab === 'history' ? '#6366f1' : 'transparent', color: tab === 'history' ? '#fff' : 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Inbox size={13} /> Inviate &amp; Risposte ({historyStats.replied}/{historyStats.total})
              </button>
              <button
                type="button"
                onClick={() => setTab('settings')}
                style={{ padding: '0.38rem 0.75rem', borderRadius: '6px', border: 'none', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 700, background: tab === 'settings' ? 'var(--accent-primary)' : 'transparent', color: tab === 'settings' ? '#0f172a' : 'var(--text-secondary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}
              >
                <Settings size={13} /> Server SMTP / IMAP
              </button>
            </div>
            <button type="button" onClick={onClose} style={{ background: 'transparent', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', padding: '4px' }}>
              <X size={20} />
            </button>
          </div>
        </div>

        {/* BODY */}
        <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', display: 'flex' }}>
          {tab === 'compose' ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'minmax(350px, 0.95fr) minmax(420px, 1.15fr)', flex: 1, minHeight: 0 }}>
              {/* LEFT: Recipients + Copy Customization */}
              <div style={{ padding: '1rem 1.2rem', borderRight: '1px solid var(--border-color)', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
                {!mailConfig?.smtpConfigured && !loadingConfig && (
                  <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'rgba(245, 158, 11, 0.14)', border: '1px solid rgba(245, 158, 11, 0.45)', fontSize: '0.78rem', color: '#fcd34d', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                    <span>⚠️ Server SMTP in uscita non ancora configurato per <strong>{activeWorkspace}</strong>.</span>
                    <button type="button" onClick={() => setTab('settings')} style={{ padding: '3px 8px', borderRadius: '5px', border: 'none', background: '#f59e0b', color: '#0f172a', fontWeight: 700, fontSize: '0.72rem', cursor: 'pointer', whiteSpace: 'nowrap' }}>
                      Configura ora
                    </button>
                  </div>
                )}

                {/* Recipients List */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                    <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>
                      🎯 Destinatari selezionati ({readyRecipients.length} pronti su {recipients.length})
                    </strong>
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)' }}>Clicca una riga per l&apos;anteprima →</span>
                  </div>

                  {recipients.length === 0 ? (
                    <div style={{ padding: '0.9rem', borderRadius: '8px', border: '1px dashed var(--border-color)', fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      Nessun sito selezionato dalla tabella LWA. Stai visualizzando un&apos;anteprima dimostrativa del template Sitoh!: seleziona uno o più siti nella tabella LWA per inviare.
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '215px', overflowY: 'auto' }}>
                      {recipients.map((r, idx) => {
                        const isPrev = idx === previewIdx;
                        const normEmail = String(r.toEmail || '').trim().toLowerCase();
                        const normName = String(r.businessName || '').trim().toLowerCase();
                        const prevSent = history.find(
                          (h) =>
                            h.status !== 'ERROR' &&
                            ((r.lwaLeadId && h.lwaLeadId === r.lwaLeadId) ||
                              (normEmail && String(h.toEmail || '').trim().toLowerCase() === normEmail) ||
                              (normName && normName.length >= 3 && String(h.businessName || '').trim().toLowerCase() === normName))
                        );
                        return (
                          <div
                            key={r.lwaLeadId || idx}
                            onClick={() => setPreviewIdx(idx)}
                            style={{
                              padding: '0.5rem 0.65rem',
                              borderRadius: '8px',
                              border: isPrev ? '1.5px solid #38bdf8' : prevSent ? '1px solid rgba(249,115,22,0.55)' : '1px solid var(--border-color)',
                              background: isPrev ? 'rgba(56, 189, 248, 0.1)' : prevSent ? 'rgba(249,115,22,0.08)' : 'var(--bg-secondary)',
                              cursor: 'pointer',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '4px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                              <input
                                type="checkbox"
                                checked={r.included}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) => {
                                  const checked = e.target.checked;
                                  setRecipients((prev) => prev.map((x, i) => (i === idx ? { ...x, included: checked } : x)));
                                }}
                              />
                              <strong style={{ fontSize: '0.8rem', color: 'var(--text-primary)', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                {r.businessName}
                              </strong>
                              {prevSent && (
                                <span
                                  title={`Già inviata a ${prevSent.toEmail} il ${prevSent.sentAt ? new Date(prevSent.sentAt).toLocaleString('it-IT') : ''}`}
                                  style={{ fontSize: '0.66rem', fontWeight: 800, padding: '1px 6px', borderRadius: '999px', background: 'rgba(249,115,22,0.22)', color: '#fb923c', border: '1px solid rgba(249,115,22,0.55)', whiteSpace: 'nowrap' }}
                                >
                                  ⚠️ Già contattato {prevSent.sentAt ? new Date(prevSent.sentAt).toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' }) : ''}
                                </span>
                              )}
                              <span style={{ fontSize: '0.68rem', fontWeight: 700, padding: '1px 6px', borderRadius: '8px', background: r.opportunityScore >= 55 ? 'rgba(239,68,68,0.18)' : 'rgba(245,158,11,0.16)', color: r.opportunityScore >= 55 ? '#f87171' : '#fbbf24' }}>
                                Opp. {r.opportunityScore}
                              </span>
                            </div>
                            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }} onClick={(e) => e.stopPropagation()}>
                              <input
                                type="email"
                                value={r.toEmail}
                                placeholder="Inserisci email destinatario…"
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setRecipients((prev) =>
                                    prev.map((x, i) =>
                                      i === idx ? { ...x, toEmail: val, included: val.includes('@') ? true : x.included } : x
                                    )
                                  );
                                }}
                                style={{
                                  flex: 1,
                                  padding: '0.3rem 0.5rem',
                                  borderRadius: '5px',
                                  border: r.toEmail && r.toEmail.includes('@') ? '1px solid rgba(16,185,129,0.45)' : '1px solid rgba(239,68,68,0.45)',
                                  background: 'var(--bg-primary)',
                                  color: 'var(--text-primary)',
                                  fontSize: '0.75rem'
                                }}
                              />
                              {r.allEmails.length > 1 && (
                                <select
                                  value={r.toEmail}
                                  onChange={(e) => {
                                    const val = e.target.value;
                                    setRecipients((prev) => prev.map((x, i) => (i === idx ? { ...x, toEmail: val, included: true } : x)));
                                  }}
                                  style={{ padding: '0.28rem', borderRadius: '5px', border: '1px solid var(--border-color)', background: 'var(--bg-primary)', color: 'var(--text-secondary)', fontSize: '0.7rem', maxWidth: '110px' }}
                                >
                                  {r.allEmails.map((em) => (
                                    <option key={em} value={em}>{em}</option>
                                  ))}
                                </select>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Email Template Customization */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border-color)' }}>
                  <strong style={{ fontSize: '0.84rem', color: 'var(--text-primary)' }}>✍️ Personalizza Testi Sitoh!</strong>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Oggetto (lascia vuoto per oggetto automatico personalizzato col dominio)
                    <input
                      type="text"
                      value={customSubjectOverride}
                      onChange={(e) => setCustomSubjectOverride(e.target.value)}
                      placeholder={buildDefaultSitohSubject(activePreviewRecipient.lead || activePreviewRecipient)}
                      style={inputStyle}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Fumetto iniziale (lascia vuoto per testo automatico col nome azienda &amp; sito)
                    <textarea
                      rows={2}
                      value={customIntroOverride}
                      onChange={(e) => setCustomIntroOverride(e.target.value)}
                      placeholder={buildDefaultSitohIntro(activePreviewRecipient.lead || activePreviewRecipient)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </label>

                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Proposta demo gratuita
                    <textarea
                      rows={3}
                      value={customClosing}
                      onChange={(e) => setCustomClosing(e.target.value)}
                      style={{ ...inputStyle, resize: 'vertical' }}
                    />
                  </label>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Pulsante Verde (SÌ — mailto precompilato)
                      <input type="text" value={yesCtaText} onChange={(e) => setYesCtaText(e.target.value)} style={inputStyle} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      Pulsante Secondario (NO → Landing &amp; Pipeline NO)
                      <input type="text" value={noCtaText} onChange={(e) => setNoCtaText(e.target.value)} style={inputStyle} />
                    </label>
                  </div>

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      🔗 Link sito Sitoh!
                      <input type="text" value={ctaUrl} onChange={(e) => setCtaUrl(e.target.value)} style={inputStyle} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.74rem', color: 'var(--text-secondary)' }}>
                      🔗 Link pagina &ldquo;No, non mi interessa&rdquo; (sul tuo sito)
                      <input
                        type="url"
                        value={noRedirectUrl}
                        onChange={(e) => setNoRedirectUrl(e.target.value)}
                        placeholder="es. https://www.sitoh.it/peccato"
                        style={inputStyle}
                      />
                    </label>
                  </div>
                  <div style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', marginTop: '-4px' }}>
                    ℹ️ Il click su &ldquo;No&rdquo; sposta sempre prima il contatto nella colonna <strong>🚫 No</strong> della Pipeline, poi lo reindirizza subito al link qui sopra (se lasciato vuoto usa la pagina interna Sitoh!).
                  </div>

                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.78rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={showPricing} onChange={(e) => setShowPricing(e.target.checked)} />
                    💶 Includi box prezzo trasparente Sitoh! (99 €/mese × 12 mesi, poi resta tuo)
                  </label>
                </div>

                {sendSummary && (
                  <div style={{ padding: '0.65rem 0.85rem', borderRadius: '8px', background: sendSummary.ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)', border: `1px solid ${sendSummary.ok ? '#10b981' : '#ef4444'}`, color: sendSummary.ok ? '#34d399' : '#fca5a5', fontSize: '0.8rem', fontWeight: 700 }}>
                    {sendSummary.message}
                  </div>
                )}

                <div style={{ marginTop: 'auto', paddingTop: '0.6rem', display: 'flex', gap: '0.6rem' }}>
                  <button
                    type="button"
                    disabled={sending || readyRecipients.length === 0}
                    onClick={handleSendEmails}
                    style={{
                      flex: 1,
                      padding: '0.7rem 1rem',
                      borderRadius: '999px',
                      border: '2px solid #111',
                      background: readyRecipients.length === 0 ? '#475569' : '#111111',
                      color: '#faf8f4',
                      boxShadow: readyRecipients.length === 0 ? 'none' : '4px 4px 0 #b9d9ea',
                      fontWeight: 800,
                      fontSize: '0.88rem',
                      cursor: sending || readyRecipients.length === 0 ? 'not-allowed' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '7px'
                    }}
                  >
                    <Send size={15} />
                    {sending
                      ? 'Invio email in corso…'
                      : `Invia Email Sitoh! (${readyRecipients.length} ${readyRecipients.length === 1 ? 'destinatario' : 'destinatari'})`}
                  </button>
                </div>
              </div>

              {/* RIGHT: Live HTML Preview OR Direct Raw HTML Code Editor */}
              <div style={{ display: 'flex', flexDirection: 'column', background: '#eae6de', minHeight: 0 }}>
                <div style={{ padding: '0.6rem 1rem', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', fontSize: '0.76rem', color: 'var(--text-secondary)', display: 'flex', flexDirection: 'column', gap: '5px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                    <strong style={{ color: 'var(--text-primary)', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                      <Eye size={13} /> {previewPaneMode === 'preview' ? 'Anteprima HTML Live' : 'Editor Codice HTML'} — {activePreviewRecipient.businessName}
                    </strong>
                    <div style={{ display: 'inline-flex', gap: '4px', alignItems: 'center' }}>
                      {customHtmlOverride.trim() && (
                        <button
                          type="button"
                          onClick={() => setCustomHtmlOverride('')}
                          title="Torna al template automatico Sitoh!"
                          style={{ padding: '2px 7px', borderRadius: '5px', border: '1px solid rgba(245,158,11,0.5)', background: 'rgba(245,158,11,0.14)', color: '#fbbf24', fontSize: '0.68rem', fontWeight: 700, cursor: 'pointer' }}
                        >
                          ↺ Ripristina template
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setPreviewPaneMode('preview')}
                        style={{ padding: '3px 8px', borderRadius: '5px', border: '1px solid var(--border-color)', background: previewPaneMode === 'preview' ? 'var(--accent-primary)' : 'var(--bg-primary)', color: previewPaneMode === 'preview' ? '#0f172a' : 'var(--text-secondary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        👁️ Anteprima
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!customHtmlOverride.trim()) {
                            setCustomHtmlOverride(generatedPreviewHtml);
                          }
                          setPreviewPaneMode('html');
                        }}
                        style={{ padding: '3px 8px', borderRadius: '5px', border: '1px solid var(--border-color)', background: previewPaneMode === 'html' ? '#6366f1' : 'var(--bg-primary)', color: previewPaneMode === 'html' ? '#fff' : 'var(--text-secondary)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                      >
                        {'</>'} Modifica HTML
                      </button>
                    </div>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem', overflow: 'hidden' }}>
                    <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      <strong>Oggetto:</strong> {previewSubject}
                    </div>
                    <span style={{ fontSize: '0.7rem', color: '#38bdf8', whiteSpace: 'nowrap' }}>A: {activePreviewRecipient.toEmail || '(nessuna email)'}</span>
                  </div>
                </div>

                {previewPaneMode === 'html' ? (
                  <div style={{ flex: 1, display: 'flex', flexDirection: 'column', background: '#0f172a', minHeight: 0 }}>
                    <div style={{ padding: '0.4rem 0.85rem', background: 'rgba(99,102,241,0.15)', borderBottom: '1px solid rgba(99,102,241,0.3)', fontSize: '0.7rem', color: '#c7d2fe' }}>
                      💡 Puoi modificare liberamente qualsiasi testo o tag HTML. Mantieni <code>{'{{NO_URL}}'}</code> sul pulsante «No» per mantenere il tracking automatico verso la landing &amp; pipeline NO!
                    </div>
                    <textarea
                      value={customHtmlOverride || generatedPreviewHtml}
                      onChange={(e) => setCustomHtmlOverride(e.target.value)}
                      spellCheck={false}
                      style={{
                        flex: 1,
                        width: '100%',
                        padding: '0.85rem',
                        border: 'none',
                        outline: 'none',
                        resize: 'none',
                        background: '#0b1120',
                        color: '#e2e8f0',
                        fontFamily: "'JetBrains Mono', Consolas, monospace",
                        fontSize: '0.76rem',
                        lineHeight: 1.5
                      }}
                    />
                  </div>
                ) : (
                  <iframe
                    title="Anteprima Email HTML Sitoh!"
                    srcDoc={previewHtml}
                    style={{ flex: 1, width: '100%', border: 'none', background: '#faf8f4' }}
                  />
                )}
              </div>
            </div>
          ) : tab === 'history' ? (
            /* ==================== OUTREACH HISTORY & IMAP REPLY MONITOR ==================== */
            <div style={{ flex: 1, padding: '1.1rem 1.4rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.7rem' }}>
                <div style={{ display: 'inline-flex', background: 'var(--bg-secondary)', padding: '3px', borderRadius: '8px', border: '1px solid var(--border-color)', gap: '3px', flexWrap: 'wrap' }}>
                  {[
                    { id: 'ACTIVE_ALL', label: '📋 Attive', count: history.filter(e => !e.archivedAt).length },
                    { id: 'REPLIED', label: '💬 Risposte', count: history.filter(e => !e.archivedAt && e.status === 'REPLIED').length },
                    { id: 'SENT', label: '⏳ In attesa', count: history.filter(e => !e.archivedAt && e.status === 'SENT').length },
                    { id: 'DECLINED', label: '🚫 NO / Errori', count: history.filter(e => !e.archivedAt && (e.status === 'DECLINED' || e.status === 'ERROR')).length },
                    { id: 'ARCHIVED', label: '📦 Archiviate', count: history.filter(e => Boolean(e.archivedAt)).length }
                  ].map((st) => {
                    const active = historySubTab === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => setHistorySubTab(st.id)}
                        style={{
                          padding: '0.35rem 0.7rem',
                          borderRadius: '6px',
                          border: 'none',
                          background: active ? '#f97316' : 'transparent',
                          color: active ? '#fff' : 'var(--text-secondary)',
                          fontWeight: active ? 700 : 600,
                          fontSize: '0.76rem',
                          cursor: 'pointer',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px'
                        }}
                      >
                        <span>{st.label}</span>
                        <span style={{ fontSize: '0.67rem', padding: '1px 5px', borderRadius: '999px', background: active ? 'rgba(0,0,0,0.22)' : 'var(--bg-primary)' }}>
                          {st.count}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  disabled={checkingReplies}
                  onClick={handleCheckReplies}
                  style={{
                    padding: '0.45rem 0.9rem',
                    borderRadius: '7px',
                    border: 'none',
                    background: '#f97316',
                    color: '#fff',
                    fontWeight: 700,
                    fontSize: '0.79rem',
                    cursor: checkingReplies ? 'wait' : 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px'
                  }}
                >
                  <RefreshCw size={13} /> {checkingReplies ? 'Controllo IMAP…' : 'Controlla Risposte (IMAP)'}
                </button>
              </div>

              {replyCheckMsg && (
                <div style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                  {replyCheckMsg}
                </div>
              )}

              {(() => {
                const visibleHistory = history.filter((em) => {
                  if (historySubTab === 'ARCHIVED') return Boolean(em.archivedAt);
                  if (em.archivedAt) return false;
                  if (historySubTab === 'REPLIED') return em.status === 'REPLIED';
                  if (historySubTab === 'SENT') return em.status === 'SENT';
                  if (historySubTab === 'DECLINED') return em.status === 'DECLINED' || em.status === 'ERROR';
                  return true;
                });

                if (visibleHistory.length === 0) {
                  return (
                    <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--text-secondary)', border: '1px dashed var(--border-color)', borderRadius: '10px', fontSize: '0.84rem' }}>
                      <Mail size={28} style={{ opacity: 0.45, marginBottom: '0.5rem' }} />
                      <div>{historySubTab === 'ARCHIVED' ? 'Nessuna email archiviata.' : 'Nessuna email in questa scheda.'}</div>
                    </div>
                  );
                }

                return (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem' }}>
                    {visibleHistory.map((em) => {
                      const isReplied = em.status === 'REPLIED';
                      const isDeclined = em.status === 'DECLINED';
                      const isError = em.status === 'ERROR';
                      const isArchived = Boolean(em.archivedAt);
                      return (
                        <div
                          key={em.id}
                          style={{
                            padding: '0.8rem 1rem',
                            borderRadius: '10px',
                            background: 'var(--bg-secondary)',
                            border: isReplied ? '1px solid rgba(16,185,129,0.55)' : (isDeclined || isError) ? '1px solid rgba(239,68,68,0.45)' : '1px solid var(--border-color)',
                            borderLeft: `4px solid ${isReplied ? '#10b981' : (isDeclined || isError) ? '#ef4444' : '#38bdf8'}`,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.35rem'
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '0.5rem' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                              <strong style={{ fontSize: '0.88rem', color: 'var(--text-primary)' }}>{em.businessName}</strong>
                              <span style={{ fontSize: '0.75rem', color: '#38bdf8' }}>{em.toEmail}</span>
                              {em.website && (
                                <span style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>({em.website.replace(/^https?:\/\//i, '')})</span>
                              )}
                            </div>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                              <span style={{ fontSize: '0.71rem', color: 'var(--text-secondary)' }}>
                                {new Date(em.sentAt).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                              </span>
                              <span
                                style={{
                                  fontSize: '0.71rem',
                                  fontWeight: 700,
                                  padding: '2px 8px',
                                  borderRadius: '999px',
                                  background: isReplied ? 'rgba(16,185,129,0.18)' : (isDeclined || isError) ? 'rgba(239,68,68,0.18)' : 'rgba(56,189,248,0.16)',
                                  color: isReplied ? '#34d399' : (isDeclined || isError) ? '#f87171' : '#7dd3fc'
                                }}
                              >
                                {isReplied ? '💬 Risposta' : isDeclined ? '🚫 Click NO' : isError ? '⚠️ Errore' : '✉️ In attesa'}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleToggleArchiveEmail(em.id, !isArchived)}
                                title={isArchived ? 'Ripristina nelle mail attive' : 'Nascondi / archivia questa email'}
                                style={{
                                  padding: '2px 7px',
                                  borderRadius: '6px',
                                  border: '1px solid var(--border-color)',
                                  background: 'var(--bg-primary)',
                                  color: isArchived ? '#34d399' : 'var(--text-secondary)',
                                  fontSize: '0.7rem',
                                  fontWeight: 600,
                                  cursor: 'pointer'
                                }}
                              >
                                {isArchived ? '↩️ Ripristina' : '📦 Nascondi'}
                              </button>
                          </div>
                        </div>

                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          <strong>Oggetto:</strong> {em.subject}
                        </div>

                        {isDeclined && (
                          <div style={{ fontSize: '0.76rem', color: '#fca5a5', background: 'rgba(239,68,68,0.1)', padding: '0.45rem 0.65rem', borderRadius: '6px' }}>
                            🚫 Ha cliccato &ldquo;No, non mi interessa&rdquo; il {em.declinedAt ? new Date(em.declinedAt).toLocaleString('it-IT') : ''} — ha visto la landing Sitoh! 99€/mese ed è stato spostato automaticamente nella colonna Pipeline <strong>🚫 No</strong>.
                          </div>
                        )}

                        {isError && em.errorMessage && (
                          <div style={{ fontSize: '0.76rem', color: '#fca5a5', background: 'rgba(239,68,68,0.1)', padding: '0.4rem 0.6rem', borderRadius: '6px' }}>
                            Errore SMTP: {em.errorMessage}
                          </div>
                        )}

                        {isReplied && (
                          <div style={{ marginTop: '0.25rem', padding: '0.65rem 0.85rem', borderRadius: '8px', background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.35)', fontSize: '0.8rem', color: 'var(--text-primary)' }}>
                            <div style={{ fontSize: '0.72rem', color: '#34d399', fontWeight: 700, marginBottom: '3px' }}>
                              💬 Risposta da {em.replyFrom || em.toEmail} · {em.repliedAt ? new Date(em.repliedAt).toLocaleString('it-IT') : ''}
                              {em.replySubject ? ` — ${em.replySubject}` : ''}
                            </div>
                            <div style={{ whiteSpace: 'pre-wrap', lineHeight: 1.45 }}>{em.replySnippet}</div>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                );
              })()}
            </div>
          ) : (
            /* ==================== SMTP & IMAP SERVER SETTINGS ==================== */
            <form onSubmit={handleSaveConfig} style={{ flex: 1, padding: '1.2rem 1.6rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <div style={{ fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                Configura i server di posta per lo spazio <strong style={{ color: 'var(--text-primary)' }}>{activeWorkspace}</strong>. Il server in uscita (<strong>SMTP</strong>) invia le email HTML Sitoh!; il server in entrata (<strong>IMAP</strong>) permette di monitorare automaticamente le risposte dei clienti.
              </div>

              {/* Sender Identity */}
              <div style={{ padding: '0.95rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)' }}>
                <strong style={{ display: 'block', fontSize: '0.86rem', color: 'var(--text-primary)', marginBottom: '0.65rem' }}>
                  👤 Identità Mittente (Visualizzata nella mail Sitoh!)
                </strong>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '0.7rem' }}>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Nome Mittente
                    <input value={cfgForm.fromName} onChange={(e) => setCfgForm(p => ({ ...p, fromName: e.target.value }))} placeholder="Sitoh! — Siti web per chi lavora davvero" style={inputStyle} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Email Mittente (From)
                    <input type="email" value={cfgForm.fromEmail} onChange={(e) => setCfgForm(p => ({ ...p, fromEmail: e.target.value }))} placeholder="ciao@sitoh.it" style={inputStyle} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Email per Risposte (Reply-To, opz.)
                    <input type="email" value={cfgForm.replyTo} onChange={(e) => setCfgForm(p => ({ ...p, replyTo: e.target.value }))} placeholder="ciao@sitoh.it" style={inputStyle} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    Telefono / WhatsApp in firma (opz.)
                    <input value={cfgForm.senderPhone} onChange={(e) => setCfgForm(p => ({ ...p, senderPhone: e.target.value }))} placeholder="+39 3..." style={inputStyle} />
                  </label>
                  <label style={{ gridColumn: '1 / -1', display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                    🔗 Link default pagina &ldquo;No, non mi interessa&rdquo; (sul sito www.sitoh.it — il click registra comunque il NO in Pipeline prima del redirect!)
                    <input type="url" value={cfgForm.noRedirectUrl} onChange={(e) => setCfgForm(p => ({ ...p, noRedirectUrl: e.target.value }))} placeholder="es. https://www.sitoh.it/peccato (opzionale)" style={inputStyle} />
                  </label>
                </div>
              </div>

              {/* SMTP & IMAP side by side */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                {/* SMTP OUTGOING */}
                <div style={{ padding: '0.95rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.86rem', color: '#38bdf8' }}>📤 Server in Uscita (SMTP)</strong>
                    <button
                      type="button"
                      disabled={testingCfg === 'smtp'}
                      onClick={() => handleTestServer('smtp')}
                      style={{ padding: '3px 9px', borderRadius: '6px', border: '1px solid #38bdf8', background: 'transparent', color: '#38bdf8', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      {testingCfg === 'smtp' ? 'Test…' : '🧪 Testa SMTP'}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Host SMTP
                      <input value={cfgForm.smtpHost} onChange={(e) => setCfgForm(p => ({ ...p, smtpHost: e.target.value }))} placeholder="es. mail.sitoh.it / smtps.aruba.it" style={inputStyle} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Porta
                      <input type="number" value={cfgForm.smtpPort} onChange={(e) => setCfgForm(p => ({ ...p, smtpPort: parseInt(e.target.value, 10) || 465 }))} style={inputStyle} />
                    </label>
                  </div>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Username SMTP
                    <input value={cfgForm.smtpUser} onChange={(e) => setCfgForm(p => ({ ...p, smtpUser: e.target.value }))} placeholder="ciao@sitoh.it" style={inputStyle} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Password SMTP {mailConfig?.smtpPassSet && <span style={{ color: '#10b981' }}>(già salvata — lascia vuoto per mantenerla)</span>}
                    <input type="password" value={cfgForm.smtpPass} onChange={(e) => setCfgForm(p => ({ ...p, smtpPass: e.target.value }))} placeholder={mailConfig?.smtpPassSet ? '••••••••••••' : 'Password / App Password'} style={inputStyle} />
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                    <input type="checkbox" checked={cfgForm.smtpSecure} onChange={(e) => setCfgForm(p => ({ ...p, smtpSecure: e.target.checked }))} />
                    Usa SSL/TLS diretto (porta 465 — deseleziona per STARTTLS porta 587)
                  </label>
                </div>

                {/* IMAP INCOMING */}
                <div style={{ padding: '0.95rem', borderRadius: '10px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <strong style={{ fontSize: '0.86rem', color: '#a5b4fc' }}>📥 Server in Entrata (IMAP · Risposte)</strong>
                    <button
                      type="button"
                      disabled={testingCfg === 'imap'}
                      onClick={() => handleTestServer('imap')}
                      style={{ padding: '3px 9px', borderRadius: '6px', border: '1px solid #a5b4fc', background: 'transparent', color: '#a5b4fc', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      {testingCfg === 'imap' ? 'Test…' : '🧪 Testa IMAP'}
                    </button>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '0.5rem' }}>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Host IMAP
                      <input value={cfgForm.imapHost} onChange={(e) => setCfgForm(p => ({ ...p, imapHost: e.target.value }))} placeholder="es. mail.sitoh.it / imaps.aruba.it" style={inputStyle} />
                    </label>
                    <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Porta
                      <input type="number" value={cfgForm.imapPort} onChange={(e) => setCfgForm(p => ({ ...p, imapPort: parseInt(e.target.value, 10) || 993 }))} style={inputStyle} />
                    </label>
                  </div>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Username IMAP
                    <input value={cfgForm.imapUser} onChange={(e) => setCfgForm(p => ({ ...p, imapUser: e.target.value }))} placeholder="ciao@sitoh.it" style={inputStyle} />
                  </label>
                  <label style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                    Password IMAP {mailConfig?.imapPassSet && <span style={{ color: '#10b981' }}>(già salvata — lascia vuoto per mantenerla)</span>}
                    <input type="password" value={cfgForm.imapPass} onChange={(e) => setCfgForm(p => ({ ...p, imapPass: e.target.value }))} placeholder={mailConfig?.imapPassSet ? '••••••••••••' : 'Password / App Password'} style={inputStyle} />
                  </label>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.76rem', color: 'var(--text-primary)', cursor: 'pointer' }}>
                      <input type="checkbox" checked={cfgForm.imapSecure} onChange={(e) => setCfgForm(p => ({ ...p, imapSecure: e.target.checked }))} />
                      SSL/TLS (993)
                    </label>
                    <label style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', color: 'var(--text-secondary)' }}>
                      Cartella:
                      <input value={cfgForm.imapFolder} onChange={(e) => setCfgForm(p => ({ ...p, imapFolder: e.target.value }))} style={{ ...inputStyle, width: '95px', padding: '0.25rem 0.45rem' }} />
                    </label>
                  </div>
                </div>
              </div>

              {/* Test / Save Feedback */}
              {testResult && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                  {testResult.message && (
                    <div style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: testResult.saved ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)', border: `1px solid ${testResult.saved ? '#10b981' : '#ef4444'}`, color: testResult.saved ? '#34d399' : '#fca5a5', fontSize: '0.82rem', fontWeight: 700 }}>
                      {testResult.message}
                    </div>
                  )}
                  {testResult.smtp && (
                    <div style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: testResult.smtp.ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)', border: `1px solid ${testResult.smtp.ok ? '#10b981' : '#ef4444'}`, color: testResult.smtp.ok ? '#34d399' : '#fca5a5', fontSize: '0.8rem', fontWeight: 700 }}>
                      📤 SMTP: {testResult.smtp.ok ? '✅' : '❌'} {testResult.smtp.message}
                    </div>
                  )}
                  {testResult.imap && (
                    <div style={{ padding: '0.6rem 0.85rem', borderRadius: '8px', background: testResult.imap.ok ? 'rgba(16,185,129,0.16)' : 'rgba(239,68,68,0.16)', border: `1px solid ${testResult.imap.ok ? '#10b981' : '#ef4444'}`, color: testResult.imap.ok ? '#34d399' : '#fca5a5', fontSize: '0.8rem', fontWeight: 700 }}>
                      📥 IMAP: {testResult.imap.ok ? '✅' : '❌'} {testResult.imap.message}
                    </div>
                  )}
                </div>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '0.6rem', marginTop: 'auto' }}>
                <button
                  type="button"
                  disabled={Boolean(testingCfg)}
                  onClick={() => handleTestServer('both')}
                  style={{ padding: '0.55rem 1rem', borderRadius: '8px', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontWeight: 700, fontSize: '0.82rem', cursor: 'pointer' }}
                >
                  {testingCfg === 'both' ? 'Test in corso…' : '🧪 Testa SMTP & IMAP'}
                </button>
                <button
                  type="submit"
                  disabled={savingCfg}
                  style={{ padding: '0.55rem 1.25rem', borderRadius: '8px', border: 'none', background: '#10b981', color: '#fff', fontWeight: 700, fontSize: '0.84rem', cursor: 'pointer' }}
                >
                  {savingCfg ? 'Salvataggio…' : '💾 Salva Configurazione Server'}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
