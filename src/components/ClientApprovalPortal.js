'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  CheckCircle2, AlertTriangle, Clock, Calendar,
  Film, Image as ImageIcon, Sun, Moon, Printer, Maximize2, X,
  UserCheck, MessageSquare, CheckCheck, Sparkles
} from 'lucide-react';
import styles from './ClientApprovalPortal.module.css';
import { formatItalianDateTime } from '@/utils/igFeed';

function formatScheduledDate(ymd) {
  if (!ymd) return 'Data da definire';
  try {
    const d = new Date(`${ymd}T12:00:00Z`);
    return d.toLocaleDateString('it-IT', {
      weekday: 'short',
      day: '2-digit',
      month: 'long',
      year: 'numeric',
      timeZone: 'UTC'
    });
  } catch {
    return ymd;
  }
}

export default function ClientApprovalPortal({ initialFeed, shareToken }) {
  const [feed, setFeed] = useState(initialFeed);
  const [theme, setTheme] = useState('light');
  const [filter, setFilter] = useState('all'); // 'all' | 'pending' | 'locked' | 'changes'
  const [reviewerName, setReviewerName] = useState('');

  // Local drafts (only for UNLOCKED posts)
  const [noteDrafts, setNoteDrafts] = useState({});
  const [noteSaveState, setNoteSaveState] = useState({}); // { [postId]: 'saving' | 'saved' | 'error' }
  const noteTimersRef = useRef({});
  const lastSavedNoteRef = useRef({});
  const [captionDrafts, setCaptionDrafts] = useState({});
  const [captionEnDrafts, setCaptionEnDrafts] = useState({});

  // Busy & Toast
  const [savingId, setSavingId] = useState(null);
  const [toastMsg, setToastMsg] = useState('');

  // Confirmation modal: { mode: 'single', post } | { mode: 'bulk', posts }
  const [confirmModal, setConfirmModal] = useState(null);
  const [confirmError, setConfirmError] = useState('');
  const [confirmBusy, setConfirmBusy] = useState(false);

  // Lightbox preview
  const [lightboxPost, setLightboxPost] = useState(null);

  const isReadOnly = feed?.shareMode === 'VIEW';
  const canEditCopyBeforeLock = feed?.shareMode === 'COLLAB';

  // Remember reviewer name in localStorage per token
  useEffect(() => {
    try {
      const saved = localStorage.getItem(`ig_approver_${shareToken}`);
      if (saved) setReviewerName(saved);
    } catch {}
    return () => {
      Object.values(noteTimersRef.current).forEach((t) => clearTimeout(t));
    };
  }, [shareToken]);

  // Auto-save client note (debounced + immediate onBlur) so notes are NEVER lost even without pressing "Richiedi Modifiche"
  const persistClientNote = async (post, noteValue) => {
    if (!post || post.approvalLocked || isReadOnly) return;
    const prevSaved = lastSavedNoteRef.current[post.id] !== undefined ? lastSavedNoteRef.current[post.id] : (post.clientNote || '');
    if (noteValue === prevSaved) return;

    if (noteTimersRef.current[post.id]) {
      clearTimeout(noteTimersRef.current[post.id]);
      delete noteTimersRef.current[post.id];
    }

    setNoteSaveState((prev) => ({ ...prev, [post.id]: 'saving' }));
    try {
      const res = await fetch(`/api/ig-feed/public/${encodeURIComponent(shareToken)}/posts/${encodeURIComponent(post.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientNote: noteValue,
          approvedBy: reviewerName.trim() || 'Cliente'
        })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Errore salvataggio nota');
      lastSavedNoteRef.current[post.id] = noteValue;
      if (data.post) {
        setFeed((prev) => ({
          ...prev,
          posts: (prev?.posts || []).map((p) => (p.id === post.id ? data.post : p))
        }));
      }
      setNoteSaveState((prev) => ({ ...prev, [post.id]: 'saved' }));
    } catch {
      setNoteSaveState((prev) => ({ ...prev, [post.id]: 'error' }));
    }
  };

  const handleClientNoteInput = (post, val) => {
    setNoteDrafts((prev) => ({ ...prev, [post.id]: val }));
    if (noteTimersRef.current[post.id]) {
      clearTimeout(noteTimersRef.current[post.id]);
    }
    setNoteSaveState((prev) => ({ ...prev, [post.id]: 'saving' }));
    noteTimersRef.current[post.id] = setTimeout(() => {
      persistClientNote(post, val);
    }, 750);
  };

  const handleReviewerChange = (val) => {
    setReviewerName(val);
    try {
      localStorage.setItem(`ig_approver_${shareToken}`, val);
    } catch {}
  };

  const showToast = (msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 3000);
  };

  // Sort posts chronologically (if scheduledDate present) or by feed order
  const posts = useMemo(() => {
    const list = [...(feed?.posts || [])];
    list.sort((a, b) => {
      if (a.scheduledDate && b.scheduledDate) {
        return a.scheduledDate.localeCompare(b.scheduledDate);
      }
      if (a.scheduledDate) return -1;
      if (b.scheduledDate) return 1;
      return (a.order ?? 0) - (b.order ?? 0);
    });
    return list;
  }, [feed?.posts]);

  const stats = useMemo(() => {
    let locked = 0;
    let published = 0;
    let changes = 0;
    let pending = 0;
    let latestApprovedAt = null;
    for (const p of posts) {
      if (p.publishStatus === 'PUBLISHED') {
        published++;
      }
      if (p.approvalLocked || p.publishStatus === 'PUBLISHED') {
        locked++;
        if (p.approvedAt && (!latestApprovedAt || p.approvedAt > latestApprovedAt)) {
          latestApprovedAt = p.approvedAt;
        }
      } else if (p.approvalStatus === 'CHANGES') {
        changes++;
      } else {
        pending++;
      }
    }
    const pct = posts.length > 0 ? Math.round((locked / posts.length) * 100) : 0;
    return { total: posts.length, locked, published, changes, pending, pct, latestApprovedAt };
  }, [posts]);

  const unlockedPosts = useMemo(() => posts.filter((p) => !p.approvalLocked && p.publishStatus !== 'PUBLISHED'), [posts]);

  const filteredPosts = useMemo(() => {
    if (filter === 'published') return posts.filter((p) => p.publishStatus === 'PUBLISHED');
    if (filter === 'locked') return posts.filter((p) => p.approvalLocked || p.publishStatus === 'PUBLISHED');
    if (filter === 'changes') return posts.filter((p) => !p.approvalLocked && p.publishStatus !== 'PUBLISHED' && p.approvalStatus === 'CHANGES');
    if (filter === 'pending') return posts.filter((p) => !p.approvalLocked && p.publishStatus !== 'PUBLISHED' && p.approvalStatus !== 'CHANGES');
    return posts;
  }, [posts, filter]);

  const openSingleConfirm = (post) => {
    if (post.approvalLocked || isReadOnly) return;
    setConfirmError('');
    setConfirmModal({ mode: 'single', post });
  };

  const openBulkConfirm = () => {
    if (unlockedPosts.length === 0 || isReadOnly) return;
    setConfirmError('');
    setConfirmModal({ mode: 'bulk', posts: unlockedPosts });
  };

  const handleConfirmApproval = async () => {
    if (!confirmModal) return;
    setConfirmBusy(true);
    setConfirmError('');

    const actor = reviewerName.trim() || 'Cliente';

    try {
      if (confirmModal.mode === 'single') {
        const post = confirmModal.post;
        const payload = {
          approvalStatus: 'APPROVED',
          confirmLock: true,
          approvedBy: actor,
          clientNote: noteDrafts[post.id] !== undefined ? noteDrafts[post.id] : post.clientNote
        };
        if (canEditCopyBeforeLock) {
          if (captionDrafts[post.id] !== undefined) payload.caption = captionDrafts[post.id];
          if (captionEnDrafts[post.id] !== undefined) payload.captionEn = captionEnDrafts[post.id];
        }

        const res = await fetch(`/api/ig-feed/public/${encodeURIComponent(shareToken)}/posts/${encodeURIComponent(post.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Errore conferma (${res.status})`);
        }
        if (data.post) {
          setFeed((prev) => ({
            ...prev,
            posts: (prev?.posts || []).map((p) => (p.id === post.id ? data.post : p))
          }));
        }
        setConfirmModal(null);
        showToast(`✓ Contenuto approvato (${formatItalianDateTime(data.post?.approvedAt || new Date())})`);
      } else {
        const res = await fetch(`/api/ig-feed/public/${encodeURIComponent(shareToken)}/approve-bulk`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            postIds: confirmModal.posts.map((p) => p.id),
            confirmLock: true,
            approvedBy: actor
          })
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data.error || `Errore conferma multipla (${res.status})`);
        }
        if (data.feed) {
          setFeed(data.feed);
        }
        setConfirmModal(null);
        showToast(`✓ ${data.lockedCount} contenuti approvati e pronti per la schedulazione!`);
      }
    } catch (err) {
      setConfirmError(err?.message || 'Errore durante la conferma');
    } finally {
      setConfirmBusy(false);
    }
  };

  const handleRequestChanges = async (post) => {
    if (post.approvalLocked || isReadOnly) return;
    const note = (noteDrafts[post.id] !== undefined ? noteDrafts[post.id] : post.clientNote || '').trim();
    if (!note) {
      showToast('Scrivi nel campo note che modifica desideri prima di inviare la richiesta.');
      return;
    }

    setSavingId(post.id);
    try {
      const payload = {
        approvalStatus: 'CHANGES',
        approvedBy: reviewerName.trim() || 'Cliente',
        clientNote: note
      };
      if (canEditCopyBeforeLock) {
        if (captionDrafts[post.id] !== undefined) payload.caption = captionDrafts[post.id];
        if (captionEnDrafts[post.id] !== undefined) payload.captionEn = captionEnDrafts[post.id];
      }

      const res = await fetch(`/api/ig-feed/public/${encodeURIComponent(shareToken)}/posts/${encodeURIComponent(post.id)}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Errore invio richiesta modifiche');
      }
      if (data.post) {
        setFeed((prev) => ({
          ...prev,
          posts: (prev?.posts || []).map((p) => (p.id === post.id ? data.post : p))
        }));
      }
      showToast('✏️ Richiesta di modifica registrata per l’agenzia.');
    } catch (err) {
      showToast(err?.message || 'Errore salvataggio');
    } finally {
      setSavingId(null);
    }
  };

  const brandName = feed?.displayName || feed?.clientName || 'Cliente';
  const agencyBrand = feed?.agencyBrand === 'Daphlab' ? 'Daphlab' : 'ShinyUp';
  const isDaphlab = agencyBrand === 'Daphlab';

  return (
    <div className={`${styles.shell} ${theme === 'dark' ? styles.shellDark : ''} ${isDaphlab ? styles.shellDaphlab : ''}`}>
      {/* Sticky Top Header */}
      <header className={styles.topBar}>
        <div className={styles.brandAccentStrip} />
        <div className={styles.topBarInner}>
          <div className={styles.brandRow}>
            <div className={styles.brandLeft}>
              <div className={styles.brandAvatar}>
                {feed?.avatarSrc ? (
                  <img src={feed.avatarSrc} alt={brandName} />
                ) : (
                  brandName[0]?.toUpperCase() || 'C'
                )}
              </div>
              <div>
                <h1 className={styles.brandTitle}>{brandName}</h1>
                <div className={styles.brandSub}>
                  <span>Tool Piano Editoriale by</span>
                  {isDaphlab ? (
                    <span className={`${styles.agencyPill} ${styles.agencyPillDaphlab}`}>
                      <span className={styles.daphlabMark}>D</span>
                      <span>Daphlab</span>
                    </span>
                  ) : (
                    <span className={styles.agencyPill} title="ShinyUp">
                      <img src="/logo.png" alt="ShinyUp" className={styles.agencyPillLogo} />
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className={styles.topActions}>
              {!isReadOnly && unlockedPosts.length > 0 && (
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnApprove}`}
                  onClick={openBulkConfirm}
                >
                  <CheckCheck size={15} />
                  <span>Approva tutti ({unlockedPosts.length})</span>
                </button>
              )}
              <button
                type="button"
                className={styles.btn}
                onClick={() => window.print()}
                title="Stampa o salva il riepilogo PDF con date e orari di approvazione"
              >
                <Printer size={14} />
                <span>Stampa / PDF</span>
              </button>
              <button
                type="button"
                className={styles.btn}
                onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
                title="Cambia tema chiaro/scuro"
                style={{ padding: '8px 10px' }}
              >
                {theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
              </button>
            </div>
          </div>

          {/* Progress Bar + Summary Pills */}
          <div className={styles.progressWrap}>
            <div className={styles.progressTrack} aria-label="Avanzamento approvazione">
              <div className={styles.progressFill} style={{ width: `${stats.pct}%` }} />
            </div>
            <div className={styles.progressStats}>
              <span className={styles.statOk}>
                <CheckCircle2 size={12} />
                <span>{stats.locked} / {stats.total} Approvati ({stats.pct}%)</span>
              </span>
              {stats.pending > 0 && (
                <span className={styles.statPend}>
                  <Clock size={12} />
                  <span>{stats.pending} Da approvare</span>
                </span>
              )}
              {stats.changes > 0 && (
                <span className={styles.statWarn}>
                  <AlertTriangle size={12} />
                  <span>{stats.changes} Modifiche</span>
                </span>
              )}
            </div>
          </div>
        </div>
      </header>

      <main className={styles.main}>
        {/* All Approved Banner */}
        {stats.total > 0 && stats.locked === stats.total && (
          <div className={styles.allLockedBanner}>
            <div>
              <div className={styles.allLockedTitle}>
                <CheckCircle2 size={20} />
                <span>Tutti i {stats.total} contenuti sono stati approvati</span>
              </div>
              {stats.latestApprovedAt && (
                <div style={{ fontSize: 13, color: 'var(--ap-mut)', marginTop: 4 }}>
                  Ultima conferma registrata il <strong>{formatItalianDateTime(stats.latestApprovedAt)}</strong> · I contenuti sono pronti per la schedulazione.
                </div>
              )}
            </div>
            <button type="button" className={styles.btn} onClick={() => window.print()}>
              <Printer size={14} />
              <span>Salva PDF</span>
            </button>
          </div>
        )}

        {/* Filter & Reviewer Bar */}
        <div className={styles.controlsBar}>
          <div className={styles.filterGroup}>
            {[
              { id: 'all', label: `Tutti (${stats.total})` },
              { id: 'pending', label: `Da approvare (${stats.pending})` },
              { id: 'locked', label: `Approvati (${stats.locked})` },
              ...(stats.published > 0 ? [{ id: 'published', label: `🚀 Pubblicati (${stats.published})` }] : []),
              { id: 'changes', label: `Modifiche (${stats.changes})` }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                className={`${styles.filterPill} ${filter === tab.id ? styles.filterPillActive : ''}`}
                onClick={() => setFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {!isReadOnly && (
            <label className={styles.reviewerBox}>
              <UserCheck size={15} />
              <span>Chi approva:</span>
              <input
                type="text"
                className={styles.reviewerInput}
                value={reviewerName}
                onChange={(e) => handleReviewerChange(e.target.value)}
                placeholder="Nome e cognome (opzionale)"
              />
            </label>
          )}
        </div>

        {/* Review Cards */}
        {filteredPosts.length === 0 ? (
          <div
            style={{
              background: 'var(--ap-card)',
              border: '1px solid var(--ap-line)',
              borderRadius: 14,
              padding: '48px 20px',
              textAlign: 'center',
              color: 'var(--ap-mut)'
            }}
          >
            Nessun contenuto in questa categoria.
          </div>
        ) : (
          <div className={styles.cardsList}>
            {filteredPosts.map((post, idx) => {
              const isPublished = post.publishStatus === 'PUBLISHED';
              const isLocked = Boolean(post.approvalLocked) || isPublished;
              const isChanges = !isLocked && post.approvalStatus === 'CHANGES';
              const displayCaption = captionDrafts[post.id] !== undefined ? captionDrafts[post.id] : (post.caption || '');
              const displayCaptionEn = captionEnDrafts[post.id] !== undefined ? captionEnDrafts[post.id] : (post.captionEn || '');
              const displayNote = noteDrafts[post.id] !== undefined ? noteDrafts[post.id] : (post.clientNote || '');
              const approvedTimeStr = formatItalianDateTime(post.approvedAt);
              const lastChangeEntry = !isLocked
                ? [...(post.approvalLog || [])].reverse().find((e) => e.action === 'CHANGES_REQUESTED')
                : null;

              return (
                <article
                  key={post.id}
                  className={`${styles.postCard} ${isLocked ? styles.postCardLocked : ''} ${isChanges ? styles.postCardChanges : ''}`}
                >
                  {/* Left: Visual Media */}
                  <div className={styles.mediaCol} onClick={() => { if (post.mediaSrc) setLightboxPost(post); }}>
                    {post.mediaSrc ? (
                      post.isVideo ? (
                        <video
                          src={post.mediaSrc}
                          poster={post.posterSrc || post.thumbSrc || undefined}
                          controls
                          playsInline
                          onClick={(e) => e.stopPropagation()}
                        />
                      ) : (
                        <img src={post.mediaSrc || post.thumbSrc} alt="" loading="lazy" />
                      )
                    ) : (
                      <div className={styles.mediaPlaceholder}>
                        <ImageIcon size={28} />
                        <span>Visual in preparazione</span>
                      </div>
                    )}

                    <div className={styles.mediaBadgesTop}>
                      <span className={styles.mediaChip}>
                        <Calendar size={12} />
                        <span>{formatScheduledDate(post.scheduledDate)}</span>
                      </span>
                      <span className={styles.mediaChip}>
                        {post.type === 'reel' ? <Film size={12} /> : <ImageIcon size={12} />}
                        <span>{post.formatLabel || (post.type === 'reel' ? 'Reel' : 'Post')}</span>
                      </span>
                    </div>

                    {isLocked ? (
                      <div
                        className={styles.mediaStampLocked}
                        style={isPublished ? { background: 'rgba(13, 148, 136, 0.94)' } : undefined}
                      >
                        <CheckCircle2 size={14} />
                        <span>{isPublished ? 'PUBBLICATO' : 'APPROVATO'}</span>
                      </div>
                    ) : (
                      post.mediaSrc && !post.isVideo && (
                        <span className={styles.zoomHint}>
                          <Maximize2 size={11} /> Ingrandisci
                        </span>
                      )
                    )}
                  </div>

                  {/* Right: Approval Status + Copy + Controls */}
                  <div className={styles.contentCol}>
                    {/* High-visibility Status Banner */}
                    <div
                      className={`${styles.statusBanner} ${
                        isLocked
                          ? styles.statusBannerLocked
                          : isChanges
                          ? styles.statusBannerChanges
                          : styles.statusBannerPending
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <div className={styles.statusTitleLocked}>
                            <CheckCircle2 size={18} />
                            <span>{isPublished ? 'PUBBLICATO' : 'APPROVATO'}</span>
                            {post.publishStatus === 'SCHEDULED' && (
                              <span className={styles.schedPill}>🗓️ Schedulato</span>
                            )}
                            {isPublished && (
                              <span className={styles.schedPill}>🚀 Online</span>
                            )}
                          </div>
                          <span className={styles.timestampPill}>
                            <Calendar size={12} />
                            <span>
                              {approvedTimeStr ? `Il ${approvedTimeStr}` : (isPublished ? 'Già pubblicato' : 'Confermato')}
                              {post.approvedBy ? ` · ${post.approvedBy}` : ''}
                            </span>
                          </span>
                        </>
                      ) : isChanges ? (
                        <>
                          <div className={styles.statusTitleChanges}>
                            <AlertTriangle size={16} />
                            <span>MODIFICHE RICHIESTE</span>
                          </div>
                          <span className={styles.postIndex}>
                            {lastChangeEntry?.at ? `Inviata il ${formatItalianDateTime(lastChangeEntry.at)}` : `#${idx + 1}`}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className={styles.statusTitlePending}>
                            <Clock size={16} />
                            <span>IN ATTESA DI APPROVAZIONE</span>
                          </div>
                          <span className={styles.postIndex}>Contenuto #{idx + 1}</span>
                        </>
                      )}
                    </div>

                    {/* Copy & Notes */}
                    <div className={styles.cardBody}>
                      <div>
                        <div className={styles.copyBlockLabel}>
                          <span>Testo / Copy {feed?.bilingual ? '(Italiano)' : ''}</span>
                          {isLocked && (
                            <span style={{ color: 'var(--ap-ok)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                              <CheckCircle2 size={11} /> Confermato
                            </span>
                          )}
                        </div>
                        {canEditCopyBeforeLock && !isLocked ? (
                          <textarea
                            className={styles.copyTextarea}
                            value={displayCaption}
                            onChange={(e) => setCaptionDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                            placeholder="Testo del contenuto…"
                          />
                        ) : (
                          <div className={`${styles.copyReadonly} ${!displayCaption.trim() ? styles.copyEmpty : ''}`}>
                            {displayCaption.trim() || 'Nessun testo inserito.'}
                          </div>
                        )}
                      </div>

                      {feed?.bilingual && (
                        <div>
                          <div className={styles.copyBlockLabel}>
                            <span>English Copy</span>
                          </div>
                          {canEditCopyBeforeLock && !isLocked ? (
                            <textarea
                              className={styles.copyTextarea}
                              value={displayCaptionEn}
                              onChange={(e) => setCaptionEnDrafts((prev) => ({ ...prev, [post.id]: e.target.value }))}
                              placeholder="English caption…"
                            />
                          ) : (
                            <div className={`${styles.copyReadonly} ${!displayCaptionEn.trim() ? styles.copyEmpty : ''}`}>
                              {displayCaptionEn.trim() || 'No English copy provided.'}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Notes Area */}
                      {isLocked ? (
                        displayNote.trim() && (
                          <div className={styles.archivedNote}>
                            <strong>Nota registrata:</strong> {displayNote}
                          </div>
                        )
                      ) : !isReadOnly ? (
                        <div>
                          <div className={styles.copyBlockLabel}>
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                              <MessageSquare size={11} /> Note o richieste per l&apos;agenzia (salvataggio automatico)
                            </span>
                            {noteSaveState[post.id] === 'saving' && (
                              <span style={{ fontSize: 11, color: 'var(--ap-mut)', fontWeight: 600, textTransform: 'none' }}>
                                Salvataggio…
                              </span>
                            )}
                            {noteSaveState[post.id] === 'saved' && (
                              <span style={{ fontSize: 11, color: 'var(--ap-ok)', fontWeight: 700, textTransform: 'none' }}>
                                ✓ Nota salvata automaticamente
                              </span>
                            )}
                            {noteSaveState[post.id] === 'error' && (
                              <span style={{ fontSize: 11, color: 'var(--ap-danger)', fontWeight: 700, textTransform: 'none' }}>
                                ⚠ Riprova a salvare
                              </span>
                            )}
                          </div>
                          <textarea
                            className={styles.noteInput}
                            value={displayNote}
                            onChange={(e) => handleClientNoteInput(post, e.target.value)}
                            onBlur={(e) => persistClientNote(post, e.target.value)}
                            placeholder="Scrivi qui eventuali note o modifiche: verranno salvate automaticamente per l'agenzia…"
                            disabled={savingId === post.id}
                          />
                        </div>
                      ) : null}
                    </div>

                    {/* Footer: Approved Proof OR Action Buttons */}
                    <div className={`${styles.cardFooter} ${isLocked ? styles.cardFooterLocked : ''}`}>
                      {isLocked ? (
                        <div className={styles.lockedCertBox}>
                          <CheckCircle2 size={20} style={{ flex: 'none' }} />
                          <div>
                            <div>
                              Approvato
                              {approvedTimeStr ? ` il ${approvedTimeStr}` : ''}
                              {post.approvedBy ? ` da ${post.approvedBy}` : ''}.
                            </div>
                            <div className={styles.lockedCertMeta}>
                              {isPublished
                                ? 'Contenuto già pubblicato.'
                                : post.publishStatus === 'SCHEDULED'
                                ? 'Contenuto schedulato per la pubblicazione.'
                                : 'Contenuto confermato e pronto per la schedulazione.'}
                            </div>
                          </div>
                        </div>
                      ) : isReadOnly ? (
                        <span style={{ fontSize: 12, color: 'var(--ap-mut)' }}>
                          Modalità sola visualizzazione
                        </span>
                      ) : (
                        <>
                          <button
                            type="button"
                            className={`${styles.btn} ${styles.btnChanges}`}
                            onClick={() => handleRequestChanges(post)}
                            disabled={savingId === post.id}
                          >
                            <AlertTriangle size={14} />
                            <span>{savingId === post.id ? 'Invio…' : 'Richiedi Modifiche'}</span>
                          </button>

                          <button
                            type="button"
                            className={`${styles.btn} ${styles.btnApprove}`}
                            onClick={() => openSingleConfirm(post)}
                            disabled={savingId === post.id}
                          >
                            <CheckCircle2 size={14} />
                            <span>Approva contenuto</span>
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}

        {/* Co-Branded Agency Footer */}
        <footer className={styles.portalFooter}>
          <span>{brandName} · Approvazione Contenuti</span>
          <span className={styles.portalFooterBrand}>
            <span style={{ fontWeight: 500, color: 'var(--ap-mut)' }}>Tool Piano Editoriale by</span>
            {isDaphlab ? (
              <span className={`${styles.agencyPill} ${styles.agencyPillDaphlab}`}>
                <span className={styles.daphlabMark}>D</span>
                <span>Daphlab</span>
              </span>
            ) : (
              <span className={styles.agencyPill} title="ShinyUp">
                <img src="/logo.png" alt="ShinyUp" className={styles.agencyPillLogo} />
              </span>
            )}
          </span>
        </footer>
      </main>

      {/* CLEAN CONFIRMATION MODAL */}
      {confirmModal && (
        <div className={styles.modalBackdrop} onClick={() => { if (!confirmBusy) setConfirmModal(null); }}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
            <div className={styles.modalHeader}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <CheckCircle2 size={20} style={{ color: '#059669' }} />
                <h2 style={{ margin: 0, fontSize: 16 }}>
                  {confirmModal.mode === 'single'
                    ? 'Conferma approvazione'
                    : `Conferma approvazione (${confirmModal.posts.length} contenuti)`}
                </h2>
              </div>
              <button
                type="button"
                className={styles.btn}
                style={{ padding: '4px 8px' }}
                onClick={() => setConfirmModal(null)}
                disabled={confirmBusy}
              >
                <X size={16} />
              </button>
            </div>

            <div className={styles.modalBody}>
              {confirmModal.mode === 'single' ? (
                <div className={styles.confirmPreview}>
                  <img
                    src={confirmModal.post.thumbSrc || confirmModal.post.posterSrc || confirmModal.post.mediaSrc}
                    alt=""
                  />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontWeight: 700, fontSize: 13 }}>
                      {formatScheduledDate(confirmModal.post.scheduledDate)} · {confirmModal.post.type === 'reel' ? 'Reel' : 'Post'}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ap-mut)', marginTop: 2, overflow: 'hidden', textOverflow: 'ellipsis', display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical' }}>
                      {confirmModal.post.caption || '(Nessun testo)'}
                    </div>
                  </div>
                </div>
              ) : (
                <div className={styles.confirmPreview}>
                  <CheckCheck size={28} style={{ color: '#059669', flex: 'none' }} />
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 14 }}>
                      Approva tutti i {confirmModal.posts.length} contenuti rimanenti
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--ap-mut)' }}>
                      Ogni contenuto verrà confermato con data e ora di approvazione.
                    </div>
                  </div>
                </div>
              )}

              <div
                style={{
                  background: 'var(--ap-ok-bg)',
                  border: '1px solid var(--ap-ok-border)',
                  borderRadius: 10,
                  padding: '11px 14px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  fontSize: 13,
                  color: 'var(--ap-ink)'
                }}
              >
                <Sparkles size={16} style={{ color: '#059669', flex: 'none' }} />
                <span>
                  Confermando l&apos;approvazione {confirmModal.mode === 'single' ? 'il contenuto passa' : 'i contenuti passano'} subito in <strong>preparazione per la schedulazione</strong>.
                </span>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: 12, fontWeight: 700, color: 'var(--ap-mut)', marginBottom: 4 }}>
                  Il tuo nome (opzionale)
                </label>
                <input
                  type="text"
                  className={styles.reviewerInput}
                  style={{ width: '100%' }}
                  value={reviewerName}
                  onChange={(e) => handleReviewerChange(e.target.value)}
                  placeholder="Es. Mario Rossi"
                  disabled={confirmBusy}
                />
              </div>

              {confirmError && (
                <div style={{ color: 'var(--ap-danger)', background: 'var(--ap-danger-bg)', padding: '8px 12px', borderRadius: 8, fontSize: 12.5, fontWeight: 600 }}>
                  {confirmError}
                </div>
              )}
            </div>

            <div className={styles.modalFooter}>
              <button
                type="button"
                className={styles.btn}
                onClick={() => setConfirmModal(null)}
                disabled={confirmBusy}
              >
                Annulla
              </button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnApprove}`}
                onClick={handleConfirmApproval}
                disabled={confirmBusy}
              >
                <CheckCircle2 size={14} />
                <span>{confirmBusy ? 'Conferma in corso…' : 'Conferma approvazione'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {lightboxPost && (
        <div className={styles.lightbox} onClick={() => setLightboxPost(null)}>
          <button
            type="button"
            className={styles.lightboxClose}
            onClick={() => setLightboxPost(null)}
            aria-label="Chiudi"
          >
            <X size={22} />
          </button>
          {lightboxPost.isVideo ? (
            <video
              src={lightboxPost.mediaSrc}
              controls
              autoPlay
              playsInline
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <img
              src={lightboxPost.mediaSrc}
              alt=""
              onClick={(e) => e.stopPropagation()}
            />
          )}
        </div>
      )}

      {/* Toast */}
      {toastMsg && <div className={styles.toast}>{toastMsg}</div>}
    </div>
  );
}
