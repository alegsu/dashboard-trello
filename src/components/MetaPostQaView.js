"use client";

import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import {
  ShieldCheck,
  AlertTriangle,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
  Settings,
  Sparkles,
  Copy,
  Check,
  ExternalLink,
  Image as ImageIcon,
  FileText,
  Link2,
  Calendar,
  Search,
  X,
  Eye,
  Square,
  Plus,
  Trash2,
  ChevronDown,
  ChevronUp,
  Info
} from 'lucide-react';

function formatScheduledIt(iso, createdFallbackIso = null) {
  const target = iso || createdFallbackIso;
  if (!target) return 'Programmato in BM';
  const d = new Date(target);
  if (Number.isNaN(d.getTime())) return 'Programmato in BM';
  try {
    const formatted = new Intl.DateTimeFormat('it-IT', {
      weekday: 'short',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    }).format(d);
    return iso ? formatted : `Programmato (caricato ${formatted})`;
  } catch {
    return target;
  }
}

function getStatusMeta(audit) {
  if (!audit) {
    return {
      key: 'UNANALYZED',
      label: 'Da analizzare',
      color: '#94a3b8',
      bg: 'rgba(148, 163, 184, 0.14)',
      border: 'rgba(148, 163, 184, 0.35)'
    };
  }
  if (audit.resolved) {
    return {
      key: 'RESOLVED',
      label: 'Corretto in BM',
      color: '#10b981',
      bg: 'rgba(16, 185, 129, 0.14)',
      border: 'rgba(16, 185, 129, 0.4)'
    };
  }
  if (audit.status === 'CRITICAL') {
    return {
      key: 'CRITICAL',
      label: 'Errori Critici',
      color: '#ef4444',
      bg: 'rgba(239, 68, 68, 0.14)',
      border: 'rgba(239, 68, 68, 0.45)'
    };
  }
  if (audit.status === 'WARNING') {
    return {
      key: 'WARNING',
      label: 'Avvisi',
      color: '#f59e0b',
      bg: 'rgba(245, 158, 11, 0.14)',
      border: 'rgba(245, 158, 11, 0.45)'
    };
  }
  return {
    key: 'OK',
    label: 'Tutto OK',
    color: '#22c55e',
    bg: 'rgba(34, 197, 94, 0.14)',
    border: 'rgba(34, 197, 94, 0.4)'
  };
}

function getSeverityStyle(sev) {
  if (sev === 'CRITICAL') {
    return { label: 'CRITICO', color: '#ef4444', bg: 'rgba(239,68,68,0.14)', border: 'rgba(239,68,68,0.4)' };
  }
  if (sev === 'WARNING') {
    return { label: 'AVVISO', color: '#f59e0b', bg: 'rgba(245,158,11,0.14)', border: 'rgba(245,158,11,0.4)' };
  }
  return { label: 'INFO', color: '#38bdf8', bg: 'rgba(56,189,248,0.14)', border: 'rgba(56,189,248,0.35)' };
}

function getScopeLabel(issue) {
  if (issue?.scope === 'IMAGE') {
    return issue.imageIndex ? `Immagine #${issue.imageIndex}` : 'Immagine';
  }
  if (issue?.scope === 'COHERENCE') {
    return 'Coerenza Testo/Grafica';
  }
  return 'Caption';
}

export default function MetaPostQaView({ clients = [] }) {
  const [settings, setSettings] = useState(null);
  const [loadingSettings, setLoadingSettings] = useState(true);

  const [pages, setPages] = useState([]);
  const [loadingPages, setLoadingPages] = useState(false);
  const [selectedPageId, setSelectedPageId] = useState('ALL');

  const [posts, setPosts] = useState([]);
  const [pageErrors, setPageErrors] = useState([]);
  const [loadingPosts, setLoadingPosts] = useState(false);
  const [errorBanner, setErrorBanner] = useState('');

  const [statusFilter, setStatusFilter] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [analyzingIds, setAnalyzingIds] = useState(() => new Set());
  const [batchProgress, setBatchProgress] = useState(null); // { done, total }
  const stopBatchRef = useRef(false);

  const [copiedId, setCopiedId] = useState(null);
  const [expandedOcr, setExpandedOcr] = useState(() => new Set());
  const [lightboxImage, setLightboxImage] = useState(null); // { url, caption }

  // Settings Modal State
  const [showSettingsModal, setShowSettingsModal] = useState(false);
  const [tokenInput, setTokenInput] = useState('');
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingToken, setTestingToken] = useState(false);
  const [testResult, setTestResult] = useState(null);
  const [settingsMsg, setSettingsMsg] = useState('');
  const [pageClientMapDraft, setPageClientMapDraft] = useState({});
  const [manualPageForm, setManualPageForm] = useState({ id: '', name: '', accessToken: '' });

  const loadSettings = useCallback(async () => {
    setLoadingSettings(true);
    try {
      const res = await fetch('/api/meta-qa/settings');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore lettura configurazione');
      setSettings(data);
      setPageClientMapDraft(data.pageClientMap || {});
      return data;
    } catch (err) {
      setErrorBanner(err.message);
      return null;
    } finally {
      setLoadingSettings(false);
    }
  }, []);

  const loadPages = useCallback(async () => {
    setLoadingPages(true);
    setErrorBanner('');
    try {
      const res = await fetch('/api/meta-qa/pages');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore recupero Pagine Meta');
      setPages(data.pages || []);
      return data.pages || [];
    } catch (err) {
      setErrorBanner(err.message);
      setPages([]);
      return [];
    } finally {
      setLoadingPages(false);
    }
  }, []);

  const loadPosts = useCallback(async (pageId = selectedPageId) => {
    setLoadingPosts(true);
    setErrorBanner('');
    setPageErrors([]);
    try {
      const res = await fetch(`/api/meta-qa/posts?pageId=${encodeURIComponent(pageId)}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore recupero post schedulati');
      setPosts(data.posts || []);
      setPageErrors(data.pageErrors || []);
    } catch (err) {
      setErrorBanner(err.message);
    } finally {
      setLoadingPosts(false);
    }
  }, [selectedPageId]);

  useEffect(() => {
    let active = true;
    (async () => {
      const cfg = await loadSettings();
      if (!active || !cfg?.configured) return;
      const loadedPages = await loadPages();
      if (!active) return;
      if (loadedPages.length > 0) {
        await loadPosts('ALL');
      }
    })();
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handlePageChange = async (newPageId) => {
    setSelectedPageId(newPageId);
    await loadPosts(newPageId);
  };

  const analyzeSinglePost = async (post, { force = false } = {}) => {
    setAnalyzingIds((prev) => new Set(prev).add(post.metaPostId));
    try {
      const res = await fetch('/api/meta-qa/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metaPostId: post.metaPostId,
          pageId: post.pageId,
          pageName: post.pageName,
          clientId: post.clientId,
          message: post.message,
          imageUrls: post.imageUrls,
          scheduledTime: post.scheduledTime,
          permalinkUrl: post.permalinkUrl,
          mediaType: post.mediaType,
          force
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Analisi fallita');

      setPosts((prev) =>
        prev.map((p) =>
          p.metaPostId === post.metaPostId ? { ...p, audit: data.audit } : p
        )
      );
      return data.audit;
    } catch (err) {
      setErrorBanner(`Errore analisi post (${post.pageName}): ${err.message}`);
      return null;
    } finally {
      setAnalyzingIds((prev) => {
        const next = new Set(prev);
        next.delete(post.metaPostId);
        return next;
      });
    }
  };

  const analyzeAllPending = async () => {
    const targets = posts.filter((p) => !p.audit || p.audit.stale);
    if (targets.length === 0) return;

    stopBatchRef.current = false;
    setBatchProgress({ done: 0, total: targets.length });

    for (let i = 0; i < targets.length; i++) {
      if (stopBatchRef.current) break;
      await analyzeSinglePost(targets[i], { force: Boolean(targets[i].audit?.stale) });
      setBatchProgress({ done: i + 1, total: targets.length });
    }

    setBatchProgress(null);
  };

  const toggleResolved = async (post) => {
    if (!post.audit?.id) return;
    const nextResolved = !post.audit.resolved;
    try {
      const res = await fetch(`/api/meta-qa/audit/${encodeURIComponent(post.audit.id)}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ resolved: nextResolved })
      });
      if (!res.ok) throw new Error('Errore aggiornamento stato');
      setPosts((prev) =>
        prev.map((p) =>
          p.metaPostId === post.metaPostId
            ? { ...p, audit: { ...p.audit, resolved: nextResolved } }
            : p
        )
      );
    } catch (err) {
      setErrorBanner(err.message);
    }
  };

  const copyText = async (id, text) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((curr) => (curr === id ? null : curr)), 2000);
    } catch {
      // Fallback
    }
  };

  const toggleOcr = (postId) => {
    setExpandedOcr((prev) => {
      const next = new Set(prev);
      if (next.has(postId)) next.delete(postId);
      else next.add(postId);
      return next;
    });
  };

  // Settings actions
  const handleTestToken = async () => {
    setTestingToken(true);
    setTestResult(null);
    setSettingsMsg('');
    try {
      const res = await fetch('/api/meta-qa/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'test',
          accessToken: tokenInput.trim() || undefined
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Token non valido');
      setTestResult({
        ok: true,
        message: `Connessione riuscita (${data.me?.name || 'Meta Account'}) — trovate ${data.pagesCount} pagine Facebook.`
      });
    } catch (err) {
      setTestResult({ ok: false, message: err.message });
    } finally {
      setTestingToken(false);
    }
  };

  const handleSaveSettings = async () => {
    setSavingSettings(true);
    setSettingsMsg('');
    try {
      const payload = { pageClientMap: pageClientMapDraft };
      if (tokenInput.trim()) {
        payload.accessToken = tokenInput.trim();
      }
      const res = await fetch('/api/meta-qa/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore salvataggio');
      setSettings(data);
      setTokenInput('');
      setSettingsMsg('Configurazione salvata!');
      const loadedPages = await loadPages();
      if (loadedPages.length > 0) {
        await loadPosts(selectedPageId);
      }
    } catch (err) {
      setSettingsMsg(`Errore: ${err.message}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddManualPage = async () => {
    if (!manualPageForm.id.trim() || !manualPageForm.accessToken.trim()) return;
    setSavingSettings(true);
    setSettingsMsg('');
    try {
      const res = await fetch('/api/meta-qa/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ addManualPage: manualPageForm })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Errore aggiunta pagina');
      setSettings(data);
      setManualPageForm({ id: '', name: '', accessToken: '' });
      setSettingsMsg('Pagina manuale aggiunta!');
      await loadPages();
    } catch (err) {
      setSettingsMsg(`Errore: ${err.message}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleRemoveManualPage = async (id) => {
    setSavingSettings(true);
    try {
      const res = await fetch('/api/meta-qa/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ removeManualPageId: id })
      });
      const data = await res.json();
      if (res.ok) {
        setSettings(data);
        await loadPages();
      }
    } finally {
      setSavingSettings(false);
    }
  };

  const stats = useMemo(() => {
    let critical = 0;
    let warning = 0;
    let ok = 0;
    let unanalyzed = 0;
    let resolved = 0;
    for (const p of posts) {
      const st = getStatusMeta(p.audit).key;
      if (st === 'CRITICAL') critical++;
      else if (st === 'WARNING') warning++;
      else if (st === 'OK') ok++;
      else if (st === 'RESOLVED') resolved++;
      else unanalyzed++;
    }
    const pendingToAnalyze = posts.filter((p) => !p.audit || p.audit.stale).length;
    return { total: posts.length, critical, warning, ok, unanalyzed, resolved, pendingToAnalyze };
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return posts.filter((p) => {
      const st = getStatusMeta(p.audit).key;
      if (statusFilter !== 'ALL' && st !== statusFilter) return false;
      if (!q) return true;
      const hay = `${p.pageName} ${p.message} ${p.audit?.summary || ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [posts, statusFilter, searchQuery]);

  if (loadingSettings) {
    return (
      <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--text-secondary)' }}>
        Caricamento modulo Controllo Post Meta…
      </div>
    );
  }

  return (
    <div style={{ padding: '0 1rem 2rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
      {/* Header Bar */}
      <div
        style={{
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color)',
          borderRadius: '14px',
          padding: '1rem 1.25rem',
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.85rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: '12px',
              background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff',
              flexShrink: 0
            }}
          >
            <ShieldCheck size={22} />
          </div>
          <div>
            <h2 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
              Controllo Post Schedulati — Meta Business Manager
            </h2>
            <p style={{ margin: '0.15rem 0 0', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
              Analisi AI (testo + OCR immagini/caroselli + coerenza date e prezzi) direttamente via Meta Graph API
            </p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem', flexWrap: 'wrap' }}>
          {settings?.configured && (
            <>
              <select
                value={selectedPageId}
                onChange={(e) => handlePageChange(e.target.value)}
                disabled={loadingPages || loadingPosts}
                style={{
                  background: 'var(--bg-primary)',
                  color: 'var(--text-primary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  padding: '0.45rem 0.75rem',
                  fontSize: '0.85rem',
                  minWidth: '210px'
                }}
              >
                <option value="ALL">🌐 Tutte le Pagine ({pages.length})</option>
                {pages.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.instagramUsername ? `(@${p.instagramUsername})` : ''}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => loadPosts(selectedPageId)}
                disabled={loadingPosts}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.4rem',
                  padding: '0.48rem 0.85rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-elevated)',
                  color: 'var(--text-primary)',
                  fontSize: '0.84rem',
                  fontWeight: 600,
                  cursor: loadingPosts ? 'wait' : 'pointer'
                }}
              >
                <RefreshCw size={15} className={loadingPosts ? 'spin' : ''} />
                {loadingPosts ? 'Caricamento…' : 'Aggiorna da Meta'}
              </button>

              {batchProgress ? (
                <button
                  type="button"
                  onClick={() => {
                    stopBatchRef.current = true;
                  }}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.48rem 0.9rem',
                    borderRadius: '8px',
                    border: '1px solid #ef4444',
                    background: 'rgba(239,68,68,0.15)',
                    color: '#ef4444',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: 'pointer'
                  }}
                >
                  <Square size={14} /> Stop ({batchProgress.done}/{batchProgress.total})
                </button>
              ) : (
                <button
                  type="button"
                  onClick={analyzeAllPending}
                  disabled={stats.pendingToAnalyze === 0 || loadingPosts}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.4rem',
                    padding: '0.48rem 0.95rem',
                    borderRadius: '8px',
                    border: 'none',
                    background:
                      stats.pendingToAnalyze > 0
                        ? 'linear-gradient(135deg, #2563eb, #7c3aed)'
                        : 'var(--bg-elevated)',
                    color: stats.pendingToAnalyze > 0 ? '#ffffff' : 'var(--text-secondary)',
                    fontSize: '0.84rem',
                    fontWeight: 700,
                    cursor: stats.pendingToAnalyze > 0 ? 'pointer' : 'not-allowed',
                    opacity: stats.pendingToAnalyze > 0 ? 1 : 0.6
                  }}
                >
                  <Sparkles size={15} />
                  Analizza Non Verificati ({stats.pendingToAnalyze})
                </button>
              )}
            </>
          )}

          <button
            type="button"
            onClick={() => {
              setSettingsMsg('');
              setTestResult(null);
              setShowSettingsModal(true);
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              padding: '0.48rem 0.85rem',
              borderRadius: '8px',
              border: '1px solid var(--border-color)',
              background: 'var(--bg-elevated)',
              color: 'var(--text-primary)',
              fontSize: '0.84rem',
              fontWeight: 600,
              cursor: 'pointer'
            }}
          >
            <Settings size={15} /> Configura API Meta
          </button>
        </div>
      </div>

      {/* Info note about Meta API scope */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.6rem',
          padding: '0.6rem 0.95rem',
          borderRadius: '10px',
          background: 'rgba(56, 189, 248, 0.08)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          fontSize: '0.8rem',
          color: 'var(--text-secondary)'
        }}
      >
        <Info size={16} style={{ color: '#38bdf8', flexShrink: 0 }} />
        <span>
          <strong>Copertura API Meta:</strong> vengono importati automaticamente tutti i <strong>post schedulati</strong>, <strong>Reel e Video programmati</strong> su Facebook e i <strong>cross-post Facebook + Instagram</strong>. Le <em>Storie programmate</em> e i post programmati <em>solo</em> su Instagram non sono esposti da Meta tramite API pubbliche.
        </span>
      </div>

      {errorBanner && (
        <div
          style={{
            padding: '0.75rem 1rem',
            borderRadius: '10px',
            background: 'rgba(239, 68, 68, 0.12)',
            border: '1px solid rgba(239, 68, 68, 0.4)',
            color: '#f87171',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '0.75rem',
            fontSize: '0.86rem'
          }}
        >
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <AlertCircle size={16} /> {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            style={{ background: 'none', border: 'none', color: 'inherit', cursor: 'pointer' }}
          >
            <X size={16} />
          </button>
        </div>
      )}

      {pageErrors.length > 0 && (
        <div
          style={{
            padding: '0.7rem 1rem',
            borderRadius: '10px',
            background: 'rgba(245, 158, 11, 0.1)',
            border: '1px solid rgba(245, 158, 11, 0.35)',
            color: '#fbbf24',
            fontSize: '0.82rem'
          }}
        >
          <strong>Alcune pagine non hanno risposto:</strong>{' '}
          {pageErrors.map((e) => `${e.pageName} (${e.error})`).join(' • ')}
        </div>
      )}

      {/* Not configured onboarding state */}
      {!settings?.configured ? (
        <div
          style={{
            background: 'var(--bg-secondary)',
            border: '1px solid var(--border-color)',
            borderRadius: '14px',
            padding: '2.2rem 1.5rem',
            maxWidth: '760px',
            margin: '1rem auto',
            textAlign: 'center',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '1rem'
          }}
        >
          <div
            style={{
              width: 58,
              height: 58,
              borderRadius: '16px',
              background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#fff'
            }}
          >
            <ShieldCheck size={30} />
          </div>
          <h3 style={{ margin: 0, fontSize: '1.25rem', color: 'var(--text-primary)' }}>
            Collega il tuo Meta Business Manager
          </h3>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--text-secondary)', maxWidth: '580px', lineHeight: 1.55 }}>
            Inserisci un <strong>System User Token</strong> di Meta Business Manager per leggere automaticamente tutti i post schedulati delle tue Pagine e controllarli con l&apos;AI (ortografia, grammatica, OCR del testo nelle grafiche e coerenza date/prezzi).
          </p>
          <div
            style={{
              textAlign: 'left',
              background: 'var(--bg-primary)',
              border: '1px solid var(--border-color)',
              borderRadius: '10px',
              padding: '1rem 1.2rem',
              fontSize: '0.83rem',
              color: 'var(--text-secondary)',
              width: '100%',
              lineHeight: 1.65
            }}
          >
            <strong style={{ color: 'var(--text-primary)', display: 'block', marginBottom: '0.35rem' }}>
              Come ottenere il Token permanente (2 minuti):
            </strong>
            1. Apri <strong>Meta Business Settings</strong> → <em>Utenti</em> → <em>Utenti di sistema</em>.<br />
            2. Crea (o seleziona) un Utente di Sistema Admin e assegna le <strong>Pagine</strong> dei clienti (con accesso contenuti).<br />
            3. Clicca <strong>Genera nuovo token</strong>, scegli la tua App Meta (scadenza: <em>Mai</em>) e spunta i permessi:<br />
            <code style={{ color: '#38bdf8' }}>pages_show_list</code>,{' '}
            <code style={{ color: '#38bdf8' }}>pages_read_engagement</code>,{' '}
            <code style={{ color: '#38bdf8' }}>pages_manage_posts</code>.<br />
            4. Copia il token e incollalo qui sotto.
          </div>
          <button
            type="button"
            onClick={() => setShowSettingsModal(true)}
            style={{
              padding: '0.65rem 1.4rem',
              borderRadius: '10px',
              border: 'none',
              background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
              color: '#fff',
              fontWeight: 700,
              fontSize: '0.92rem',
              cursor: 'pointer',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem'
            }}
          >
            <Settings size={17} /> Configura Token Meta
          </button>
        </div>
      ) : (
        <>
          {/* KPI Summary Cards */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
              gap: '0.75rem'
            }}
          >
            {[
              { key: 'ALL', label: 'Totale Schedulati', value: stats.total, color: 'var(--text-primary)' },
              { key: 'UNANALYZED', label: 'Da Analizzare', value: stats.unanalyzed, color: '#94a3b8' },
              { key: 'CRITICAL', label: 'Errori Critici', value: stats.critical, color: '#ef4444' },
              { key: 'WARNING', label: 'Avvisi', value: stats.warning, color: '#f59e0b' },
              { key: 'OK', label: 'Tutto OK', value: stats.ok, color: '#22c55e' },
              { key: 'RESOLVED', label: 'Corretti in BM', value: stats.resolved, color: '#10b981' }
            ].map((kpi) => {
              const active = statusFilter === kpi.key;
              return (
                <button
                  key={kpi.key}
                  type="button"
                  onClick={() => setStatusFilter(kpi.key)}
                  style={{
                    textAlign: 'left',
                    background: active ? 'var(--bg-elevated)' : 'var(--bg-secondary)',
                    border: active ? `1.5px solid ${kpi.color}` : '1px solid var(--border-color)',
                    borderRadius: '12px',
                    padding: '0.8rem 1rem',
                    cursor: 'pointer',
                    transition: 'transform 0.12s ease'
                  }}
                >
                  <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)', fontWeight: 600 }}>
                    {kpi.label}
                  </div>
                  <div style={{ fontSize: '1.5rem', fontWeight: 800, color: kpi.color, marginTop: '0.2rem' }}>
                    {kpi.value}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Search Bar */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
            <div style={{ position: 'relative', flex: '1 1 280px', maxWidth: '460px' }}>
              <Search
                size={15}
                style={{
                  position: 'absolute',
                  left: 11,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  color: 'var(--text-secondary)'
                }}
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca per pagina, testo del post o errore…"
                style={{
                  width: '100%',
                  padding: '0.5rem 0.75rem 0.5rem 2.1rem',
                  borderRadius: '8px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                  color: 'var(--text-primary)',
                  fontSize: '0.85rem'
                }}
              />
            </div>
            <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
              Visualizzati {filteredPosts.length} di {posts.length} post schedulati
            </span>
          </div>

          {/* Posts List */}
          {loadingPosts ? (
            <div
              style={{
                padding: '3rem',
                textAlign: 'center',
                color: 'var(--text-secondary)',
                background: 'var(--bg-secondary)',
                borderRadius: '14px',
                border: '1px solid var(--border-color)'
              }}
            >
              Recupero post schedulati da Meta Business Manager…
            </div>
          ) : filteredPosts.length === 0 ? (
            <div
              style={{
                padding: '2.5rem',
                textAlign: 'center',
                color: 'var(--text-secondary)',
                background: 'var(--bg-secondary)',
                borderRadius: '14px',
                border: '1px solid var(--border-color)'
              }}
            >
              {posts.length === 0
                ? 'Nessun post schedulato trovato sulle Pagine selezionate.'
                : 'Nessun post corrisponde ai filtri attuali.'}
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              {filteredPosts.map((post) => {
                const audit = post.audit;
                const statusMeta = getStatusMeta(audit);
                const isAnalyzing = analyzingIds.has(post.metaPostId);
                const isOcrOpen = expandedOcr.has(post.metaPostId);
                const issues = audit?.issues || [];
                // Deduplicate identical OCR texts across frames of the same video for cleaner display
                const rawOcrTexts = (audit?.ocrTexts || []).filter((o) => o?.text?.trim());
                const ocrTexts = [];
                const seenOcrText = new Set();
                for (const o of rawOcrTexts) {
                  const norm = o.text.trim().replace(/\s+/g, ' ');
                  if (seenOcrText.has(norm)) continue;
                  seenOcrText.add(norm);
                  ocrTexts.push(o);
                }

                return (
                  <div
                    key={post.metaPostId}
                    style={{
                      background: 'var(--bg-secondary)',
                      border: `1px solid ${statusMeta.border}`,
                      borderRadius: '14px',
                      overflow: 'hidden',
                      display: 'flex',
                      flexDirection: 'column'
                    }}
                  >
                    {/* Card Top Bar */}
                    <div
                      style={{
                        padding: '0.75rem 1.1rem',
                        background: 'var(--bg-elevated)',
                        borderBottom: '1px solid var(--border-color)',
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                        {post.pagePictureUrl && (
                          <img
                            src={post.pagePictureUrl}
                            alt={post.pageName}
                            style={{ width: 28, height: 28, borderRadius: '50%', objectFit: 'cover' }}
                          />
                        )}
                        <strong style={{ fontSize: '0.94rem', color: 'var(--text-primary)' }}>
                          {post.pageName}
                        </strong>
                        {post.instagramUsername && (
                          <span style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                            @{post.instagramUsername}
                          </span>
                        )}
                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            fontSize: '0.78rem',
                            padding: '0.2rem 0.55rem',
                            borderRadius: '999px',
                            background: 'var(--bg-primary)',
                            border: '1px solid var(--border-color)',
                            color: 'var(--text-primary)',
                            fontWeight: 600
                          }}
                        >
                          <Calendar size={13} /> {formatScheduledIt(post.scheduledTime, post.createdTime)}
                        </span>
                        <span
                          style={{
                            fontSize: '0.74rem',
                            padding: '0.18rem 0.5rem',
                            borderRadius: '6px',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-secondary)',
                            textTransform: 'uppercase',
                            fontWeight: 700
                          }}
                        >
                          {post.mediaType === 'reel'
                            ? `🎬 Reel (${post.imageUrls.length} frame)`
                            : post.mediaType === 'video'
                              ? `🎥 Video (${post.imageUrls.length} frame)`
                              : post.imageUrls.length > 1
                                ? `Carosello (${post.imageUrls.length})`
                                : post.imageUrls.length === 1
                                  ? 'Foto'
                                  : 'Testo'}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                        {audit?.stale && (
                          <span
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              padding: '0.2rem 0.55rem',
                              borderRadius: '999px',
                              background: 'rgba(245,158,11,0.16)',
                              color: '#fbbf24',
                              border: '1px solid rgba(245,158,11,0.4)'
                            }}
                          >
                            ⚠️ Modificato in BM
                          </span>
                        )}

                        <span
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            fontSize: '0.78rem',
                            fontWeight: 800,
                            padding: '0.24rem 0.65rem',
                            borderRadius: '999px',
                            background: statusMeta.bg,
                            color: statusMeta.color,
                            border: `1px solid ${statusMeta.border}`
                          }}
                        >
                          {statusMeta.key === 'CRITICAL' && <AlertCircle size={13} />}
                          {statusMeta.key === 'WARNING' && <AlertTriangle size={13} />}
                          {(statusMeta.key === 'OK' || statusMeta.key === 'RESOLVED') && (
                            <CheckCircle2 size={13} />
                          )}
                          {statusMeta.label}
                          {audit && !audit.resolved ? ` • ${audit.score}/100` : ''}
                        </span>

                        <button
                          type="button"
                          onClick={() => analyzeSinglePost(post, { force: Boolean(audit) })}
                          disabled={isAnalyzing}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.35rem',
                            padding: '0.34rem 0.7rem',
                            borderRadius: '8px',
                            border: 'none',
                            background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
                            color: '#fff',
                            fontSize: '0.78rem',
                            fontWeight: 700,
                            cursor: isAnalyzing ? 'wait' : 'pointer',
                            opacity: isAnalyzing ? 0.7 : 1
                          }}
                        >
                          <Sparkles size={13} />
                          {isAnalyzing ? 'Analisi in corso…' : audit ? 'Rianalizza' : 'Analizza AI'}
                        </button>

                        {audit && (audit.status === 'CRITICAL' || audit.status === 'WARNING') && (
                          <button
                            type="button"
                            onClick={() => toggleResolved(post)}
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '0.3rem',
                              padding: '0.34rem 0.65rem',
                              borderRadius: '8px',
                              border: '1px solid var(--border-color)',
                              background: audit.resolved
                                ? 'rgba(16,185,129,0.16)'
                                : 'var(--bg-primary)',
                              color: audit.resolved ? '#10b981' : 'var(--text-primary)',
                              fontSize: '0.78rem',
                              fontWeight: 600,
                              cursor: 'pointer'
                            }}
                          >
                            <Check size={13} />
                            {audit.resolved ? 'Riapri' : 'Segna corretto'}
                          </button>
                        )}

                        <a
                          href={post.permalinkUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '0.3rem',
                            padding: '0.34rem 0.65rem',
                            borderRadius: '8px',
                            border: '1px solid var(--border-color)',
                            background: 'var(--bg-primary)',
                            color: 'var(--text-secondary)',
                            fontSize: '0.78rem',
                            fontWeight: 600,
                            textDecoration: 'none'
                          }}
                        >
                          <ExternalLink size={13} /> Meta
                        </a>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div
                      style={{
                        display: 'grid',
                        gridTemplateColumns:
                          post.imageUrls.length > 0 ? 'minmax(220px, 280px) 1fr' : '1fr',
                        gap: '1.1rem',
                        padding: '1rem 1.15rem'
                      }}
                    >
                      {/* Media Column */}
                      {post.imageUrls.length > 0 && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                          <div
                            onClick={() =>
                              setLightboxImage({
                                url: post.imageUrls[0],
                                caption: `${post.pageName} — Immagine #1`
                              })
                            }
                            style={{
                              position: 'relative',
                              borderRadius: '10px',
                              overflow: 'hidden',
                              border: '1px solid var(--border-color)',
                              cursor: 'zoom-in',
                              background: '#0b1120'
                            }}
                          >
                            <img
                              src={post.imageUrls[0]}
                              alt="Anteprima post"
                              style={{
                                width: '100%',
                                maxHeight: '260px',
                                objectFit: 'contain',
                                display: 'block'
                              }}
                            />
                            <span
                              style={{
                                position: 'absolute',
                                bottom: 6,
                                right: 6,
                                background: 'rgba(0,0,0,0.72)',
                                color: '#fff',
                                fontSize: '0.7rem',
                                padding: '2px 7px',
                                borderRadius: '6px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 4
                              }}
                            >
                              <Eye size={11} /> Ingrandisci
                            </span>
                          </div>

                          {post.imageUrls.length > 1 && (
                            <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                              {post.imageUrls.map((u, idx) => (
                                <button
                                  key={`${post.metaPostId}_img_${idx}`}
                                  type="button"
                                  onClick={() =>
                                    setLightboxImage({
                                      url: u,
                                      caption: `${post.pageName} — Immagine #${idx + 1}`
                                    })
                                  }
                                  style={{
                                    padding: 0,
                                    border: '1px solid var(--border-color)',
                                    borderRadius: '6px',
                                    overflow: 'hidden',
                                    width: 52,
                                    height: 52,
                                    position: 'relative',
                                    cursor: 'zoom-in',
                                    background: '#0b1120'
                                  }}
                                >
                                  <img
                                    src={u}
                                    alt={`Slide ${idx + 1}`}
                                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                  />
                                  <span
                                    style={{
                                      position: 'absolute',
                                      top: 2,
                                      left: 2,
                                      background: 'rgba(0,0,0,0.75)',
                                      color: '#fff',
                                      fontSize: '0.65rem',
                                      fontWeight: 700,
                                      padding: '0 4px',
                                      borderRadius: '4px'
                                    }}
                                  >
                                    #{idx + 1}
                                  </span>
                                </button>
                              ))}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Content & QA Report Column */}
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem', minWidth: 0 }}>
                        {/* Original Caption */}
                        <div>
                          <div
                            style={{
                              fontSize: '0.74rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              color: 'var(--text-secondary)',
                              marginBottom: '0.3rem',
                              display: 'flex',
                              alignItems: 'center',
                              gap: '0.35rem'
                            }}
                          >
                            <FileText size={13} /> Testo / Caption Schedulata
                          </div>
                          <div
                            style={{
                              background: 'var(--bg-primary)',
                              border: '1px solid var(--border-color)',
                              borderRadius: '9px',
                              padding: '0.7rem 0.85rem',
                              fontSize: '0.86rem',
                              color: 'var(--text-primary)',
                              whiteSpace: 'pre-wrap',
                              lineHeight: 1.5,
                              maxHeight: '190px',
                              overflowY: 'auto'
                            }}
                          >
                            {post.message?.trim() ? (
                              post.message
                            ) : (
                              <em style={{ color: 'var(--text-secondary)' }}>(Nessuna caption)</em>
                            )}
                          </div>
                        </div>

                        {/* Audit Report */}
                        {audit ? (
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                            <div
                              style={{
                                fontSize: '0.85rem',
                                color: 'var(--text-primary)',
                                padding: '0.55rem 0.8rem',
                                borderRadius: '8px',
                                background: statusMeta.bg,
                                border: `1px solid ${statusMeta.border}`
                              }}
                            >
                              <strong>Esito AI:</strong> {audit.summary}
                            </div>

                            {issues.length > 0 && (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                                {issues.map((issue, idx) => {
                                  const sev = getSeverityStyle(issue.severity);
                                  return (
                                    <div
                                      key={idx}
                                      style={{
                                        background: 'var(--bg-primary)',
                                        border: `1px solid ${sev.border}`,
                                        borderLeft: `4px solid ${sev.color}`,
                                        borderRadius: '8px',
                                        padding: '0.65rem 0.85rem',
                                        display: 'flex',
                                        flexDirection: 'column',
                                        gap: '0.35rem'
                                      }}
                                    >
                                      <div
                                        style={{
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '0.45rem',
                                          flexWrap: 'wrap'
                                        }}
                                      >
                                        <span
                                          style={{
                                            fontSize: '0.68rem',
                                            fontWeight: 800,
                                            padding: '0.12rem 0.45rem',
                                            borderRadius: '5px',
                                            background: sev.bg,
                                            color: sev.color
                                          }}
                                        >
                                          {sev.label}
                                        </span>
                                        <span
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: 4,
                                            fontSize: '0.74rem',
                                            fontWeight: 700,
                                            color: 'var(--text-primary)'
                                          }}
                                        >
                                          {issue.scope === 'IMAGE' ? (
                                            <ImageIcon size={13} />
                                          ) : issue.scope === 'COHERENCE' ? (
                                            <Link2 size={13} />
                                          ) : (
                                            <FileText size={13} />
                                          )}
                                          {getScopeLabel(issue)}
                                        </span>
                                        {issue.category && (
                                          <span
                                            style={{
                                              fontSize: '0.7rem',
                                              padding: '0.1rem 0.42rem',
                                              borderRadius: '4px',
                                              background: 'var(--bg-elevated)',
                                              color: 'var(--text-secondary)',
                                              fontWeight: 600
                                            }}
                                          >
                                            {issue.category}
                                          </span>
                                        )}
                                      </div>

                                      {(issue.original || issue.suggestion) && (
                                        <div style={{ fontSize: '0.84rem', display: 'flex', flexWrap: 'wrap', gap: '0.4rem', alignItems: 'center' }}>
                                          {issue.original && (
                                            <span
                                              style={{
                                                background: 'rgba(239,68,68,0.14)',
                                                color: '#fca5a5',
                                                padding: '0.12rem 0.45rem',
                                                borderRadius: '5px',
                                                textDecoration: 'line-through'
                                              }}
                                            >
                                              {issue.original}
                                            </span>
                                          )}
                                          {issue.original && issue.suggestion && (
                                            <span style={{ color: 'var(--text-secondary)' }}>→</span>
                                          )}
                                          {issue.suggestion && (
                                            <span
                                              style={{
                                                background: 'rgba(34,197,94,0.15)',
                                                color: '#86efac',
                                                padding: '0.12rem 0.45rem',
                                                borderRadius: '5px',
                                                fontWeight: 600
                                              }}
                                            >
                                              {issue.suggestion}
                                            </span>
                                          )}
                                        </div>
                                      )}

                                      {issue.explanation && (
                                        <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
                                          {issue.explanation}
                                        </div>
                                      )}
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            {/* Suggested Corrected Copy */}
                            {audit.correctedCopy && (
                              <div
                                style={{
                                  background: 'rgba(34, 197, 94, 0.07)',
                                  border: '1px solid rgba(34, 197, 94, 0.3)',
                                  borderRadius: '9px',
                                  padding: '0.7rem 0.85rem'
                                }}
                              >
                                <div
                                  style={{
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'space-between',
                                    marginBottom: '0.4rem'
                                  }}
                                >
                                  <span style={{ fontSize: '0.76rem', fontWeight: 700, color: '#4ade80' }}>
                                    ✨ Caption Corretta Pronta da Copiare
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => copyText(post.metaPostId, audit.correctedCopy)}
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: 4,
                                      padding: '0.22rem 0.6rem',
                                      borderRadius: '6px',
                                      border: '1px solid rgba(34,197,94,0.4)',
                                      background: 'rgba(34,197,94,0.15)',
                                      color: '#4ade80',
                                      fontSize: '0.75rem',
                                      fontWeight: 700,
                                      cursor: 'pointer'
                                    }}
                                  >
                                    {copiedId === post.metaPostId ? (
                                      <>
                                        <Check size={13} /> Copiata!
                                      </>
                                    ) : (
                                      <>
                                        <Copy size={13} /> Copia
                                      </>
                                    )}
                                  </button>
                                </div>
                                <div
                                  style={{
                                    fontSize: '0.84rem',
                                    color: 'var(--text-primary)',
                                    whiteSpace: 'pre-wrap',
                                    lineHeight: 1.5
                                  }}
                                >
                                  {audit.correctedCopy}
                                </div>
                              </div>
                            )}

                            {/* OCR Extracted Text Accordion */}
                            {ocrTexts.length > 0 && (
                              <div>
                                <button
                                  type="button"
                                  onClick={() => toggleOcr(post.metaPostId)}
                                  style={{
                                    background: 'none',
                                    border: 'none',
                                    padding: 0,
                                    color: 'var(--text-secondary)',
                                    fontSize: '0.78rem',
                                    fontWeight: 600,
                                    cursor: 'pointer',
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: 4
                                  }}
                                >
                                  {isOcrOpen ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                  Testo letto nelle immagini (OCR: {ocrTexts.length})
                                </button>
                                {isOcrOpen && (
                                  <div
                                    style={{
                                      marginTop: '0.4rem',
                                      display: 'flex',
                                      flexDirection: 'column',
                                      gap: '0.35rem'
                                    }}
                                  >
                                    {ocrTexts.map((o, i) => (
                                      <div
                                        key={i}
                                        style={{
                                          fontSize: '0.79rem',
                                          background: 'var(--bg-primary)',
                                          border: '1px solid var(--border-color)',
                                          borderRadius: '7px',
                                          padding: '0.5rem 0.7rem',
                                          color: 'var(--text-secondary)',
                                          whiteSpace: 'pre-wrap'
                                        }}
                                      >
                                        <strong style={{ color: 'var(--text-primary)' }}>
                                          Immagine #{o.imageIndex || i + 1}:
                                        </strong>{' '}
                                        {o.text}
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div
                            style={{
                              padding: '0.8rem 1rem',
                              borderRadius: '9px',
                              border: '1px dashed var(--border-color)',
                              color: 'var(--text-secondary)',
                              fontSize: '0.83rem'
                            }}
                          >
                            Post non ancora analizzato. Clicca <strong>Analizza AI</strong> per verificare ortografia, grammatica, testo nelle immagini e coerenza dei contenuti.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      {/* Lightbox Modal */}
      {lightboxImage && (
        <div
          onClick={() => setLightboxImage(null)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.82)',
            backdropFilter: 'blur(4px)',
            zIndex: 10000,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '92vw',
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.6rem',
              alignItems: 'center'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', color: '#fff' }}>
              <span style={{ fontSize: '0.9rem', fontWeight: 600 }}>{lightboxImage.caption}</span>
              <button
                type="button"
                onClick={() => setLightboxImage(null)}
                style={{ background: 'none', border: 'none', color: '#fff', cursor: 'pointer' }}
              >
                <X size={22} />
              </button>
            </div>
            <img
              src={lightboxImage.url}
              alt={lightboxImage.caption}
              style={{
                maxWidth: '90vw',
                maxHeight: '80vh',
                objectFit: 'contain',
                borderRadius: '10px',
                border: '1px solid rgba(255,255,255,0.2)'
              }}
            />
          </div>
        </div>
      )}

      {/* Settings Modal */}
      {showSettingsModal && (
        <div
          onClick={() => setShowSettingsModal(false)}
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(4px)',
            zIndex: 9999,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem'
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '14px',
              width: '680px',
              maxWidth: '96vw',
              maxHeight: '88vh',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden'
            }}
          >
            <div
              style={{
                padding: '1rem 1.25rem',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                background: 'var(--bg-primary)'
              }}
            >
              <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--text-primary)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <Settings size={18} /> Configurazione Meta Business Manager API
              </h3>
              <button
                type="button"
                onClick={() => setShowSettingsModal(false)}
                style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <X size={20} />
              </button>
            </div>

            <div style={{ padding: '1.2rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              {/* System User Token */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
                <label style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                  System User Token (Meta Business Manager)
                </label>
                {settings?.hasSystemToken && (
                  <div style={{ fontSize: '0.78rem', color: '#4ade80' }}>
                    Token attuale salvato: <code>{settings.maskedToken}</code>
                  </div>
                )}
                <input
                  type="password"
                  value={tokenInput}
                  onChange={(e) => setTokenInput(e.target.value)}
                  placeholder="Incolla qui il nuovo System User Token (EAAG...)"
                  style={{
                    width: '100%',
                    padding: '0.55rem 0.75rem',
                    borderRadius: '8px',
                    border: '1px solid var(--border-color)',
                    background: 'var(--bg-primary)',
                    color: 'var(--text-primary)',
                    fontSize: '0.85rem'
                  }}
                />
                <div style={{ fontSize: '0.76rem', color: 'var(--text-secondary)' }}>
                  Permessi richiesti sul token: <code>pages_show_list</code>, <code>pages_read_engagement</code>, <code>pages_manage_posts</code>.
                </div>

                <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.2rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleTestToken}
                    disabled={testingToken}
                    style={{
                      padding: '0.45rem 0.85rem',
                      borderRadius: '8px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      fontSize: '0.82rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {testingToken ? 'Verifica in corso…' : '🔍 Testa Connessione'}
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveSettings}
                    disabled={savingSettings}
                    style={{
                      padding: '0.45rem 1rem',
                      borderRadius: '8px',
                      border: 'none',
                      background: 'linear-gradient(135deg, #2563eb, #7c3aed)',
                      color: '#fff',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer'
                    }}
                  >
                    {savingSettings ? 'Salvataggio…' : 'Salva Configurazione'}
                  </button>
                </div>

                {testResult && (
                  <div
                    style={{
                      marginTop: '0.35rem',
                      padding: '0.55rem 0.75rem',
                      borderRadius: '8px',
                      fontSize: '0.81rem',
                      background: testResult.ok ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)',
                      border: `1px solid ${testResult.ok ? 'rgba(34,197,94,0.4)' : 'rgba(239,68,68,0.4)'}`,
                      color: testResult.ok ? '#4ade80' : '#f87171'
                    }}
                  >
                    {testResult.message}
                  </div>
                )}
              </div>

              {/* Optional Page -> Client Mapping */}
              {pages.length > 0 && clients.length > 0 && (
                <div
                  style={{
                    borderTop: '1px solid var(--border-color)',
                    paddingTop: '1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.55rem'
                  }}
                >
                  <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                    Associazione Pagine → Clienti GestionAle (Opzionale)
                  </strong>
                  <span style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                    Associando una Pagina a un Cliente, l&apos;AI riceverà automaticamente il tono di voce e le note del cliente per verificare meglio i nomi brand.
                  </span>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.45rem', maxHeight: '200px', overflowY: 'auto' }}>
                    {pages.map((p) => (
                      <div
                        key={p.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          gap: '0.6rem',
                          padding: '0.4rem 0.6rem',
                          background: 'var(--bg-primary)',
                          borderRadius: '8px',
                          border: '1px solid var(--border-color)'
                        }}
                      >
                        <span style={{ fontSize: '0.82rem', color: 'var(--text-primary)', fontWeight: 600 }}>
                          {p.name}
                        </span>
                        <select
                          value={pageClientMapDraft[p.id] || ''}
                          onChange={(e) =>
                            setPageClientMapDraft((prev) => ({
                              ...prev,
                              [p.id]: e.target.value
                            }))
                          }
                          style={{
                            background: 'var(--bg-secondary)',
                            color: 'var(--text-primary)',
                            border: '1px solid var(--border-color)',
                            borderRadius: '6px',
                            padding: '0.3rem 0.5rem',
                            fontSize: '0.8rem',
                            maxWidth: '220px'
                          }}
                        >
                          <option value="">— Nessun cliente —</option>
                          {clients.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Optional Manual Page Token */}
              <div
                style={{
                  borderTop: '1px solid var(--border-color)',
                  paddingTop: '1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.55rem'
                }}
              >
                <strong style={{ fontSize: '0.86rem', color: 'var(--text-primary)' }}>
                  Pagine con Page Token dedicato (Opzionale)
                </strong>
                <span style={{ fontSize: '0.77rem', color: 'var(--text-secondary)' }}>
                  Usa questa sezione solo se vuoi collegare singole pagine tramite Page ID + Page Access Token senza un System User globale.
                </span>

                {(settings?.manualPages || []).length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                    {settings.manualPages.map((mp) => (
                      <div
                        key={mp.id}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          padding: '0.4rem 0.65rem',
                          borderRadius: '8px',
                          background: 'var(--bg-primary)',
                          border: '1px solid var(--border-color)',
                          fontSize: '0.8rem'
                        }}
                      >
                        <span>
                          <strong>{mp.name}</strong> (ID: {mp.id}) — <code>{mp.maskedToken}</code>
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveManualPage(mp.id)}
                          style={{ background: 'none', border: 'none', color: '#ef4444', cursor: 'pointer' }}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.45rem' }}>
                  <input
                    type="text"
                    placeholder="Page ID (es. 1029384756)"
                    value={manualPageForm.id}
                    onChange={(e) => setManualPageForm((p) => ({ ...p, id: e.target.value }))}
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: '0.81rem'
                    }}
                  />
                  <input
                    type="text"
                    placeholder="Nome Pagina"
                    value={manualPageForm.name}
                    onChange={(e) => setManualPageForm((p) => ({ ...p, name: e.target.value }))}
                    style={{
                      padding: '0.45rem 0.65rem',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: '0.81rem'
                    }}
                  />
                </div>
                <div style={{ display: 'flex', gap: '0.45rem' }}>
                  <input
                    type="password"
                    placeholder="Page Access Token"
                    value={manualPageForm.accessToken}
                    onChange={(e) => setManualPageForm((p) => ({ ...p, accessToken: e.target.value }))}
                    style={{
                      flex: 1,
                      padding: '0.45rem 0.65rem',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-primary)',
                      color: 'var(--text-primary)',
                      fontSize: '0.81rem'
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleAddManualPage}
                    disabled={savingSettings || !manualPageForm.id.trim() || !manualPageForm.accessToken.trim()}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: 4,
                      padding: '0.45rem 0.8rem',
                      borderRadius: '7px',
                      border: '1px solid var(--border-color)',
                      background: 'var(--bg-elevated)',
                      color: 'var(--text-primary)',
                      fontSize: '0.81rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    <Plus size={14} /> Aggiungi
                  </button>
                </div>
              </div>

              {settingsMsg && (
                <div style={{ fontSize: '0.82rem', color: settingsMsg.startsWith('Errore') ? '#f87171' : '#4ade80', fontWeight: 600 }}>
                  {settingsMsg}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
