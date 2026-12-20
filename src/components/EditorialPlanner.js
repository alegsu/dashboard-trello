'use client';

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Plus, FileSpreadsheet, Share2, Calendar as CalendarIcon, Table2,
  Upload, Sparkles, Languages, ExternalLink, Trash2, Copy, CheckCircle2,
  AlertCircle, Clock, ChevronLeft, ChevronRight, X, Image as ImageIcon,
  Film, Lock, Unlock, LayoutGrid, Megaphone, MessageSquare, StickyNote
} from 'lucide-react';
import styles from './EditorialPlanner.module.css';
import { resizeImageToBlob, extractVideoPosterBlobs, uploadIgMedia } from '@/utils/igMediaClient';
import { formatItalianDateTime } from '@/utils/igFeed';
import InstagramSheetImportModal from './InstagramSheetImportModal';

const CHANNEL_LIST = ['IG', 'FB', 'LI', 'TT'];

const FORMAT_OPTIONS = [
  'FOTO',
  'CAROSELLO',
  'REEL',
  'VIDEO',
  'FOTO + GRAFICA',
  'STORIES'
];

const OBJECTIVE_OPTIONS = [
  '',
  'AWARENESS',
  'ENGAGEMENT',
  'INFORMARE',
  'CONVERTIRE'
];

const TOPIC_PRESETS = [
  'Prodotto / Servizi',
  'Lifestyle',
  'Destinazioni / Territorio',
  'Consigli & Guide',
  'New Entry / Novità',
  'Dietro le quinte',
  'Eventi / Promo',
  'Recensioni / Clienti',
  'Altro'
];

const PUBLISH_STATUS_OPTIONS = [
  { id: 'DRAFT', label: '📝 Bozza' },
  { id: 'READY', label: '✅ Pronto' },
  { id: 'SCHEDULED', label: '🗓️ Schedulato' },
  { id: 'PUBLISHED', label: '🚀 Pubblicato' }
];

function parseChannelsSet(str = '') {
  const parts = String(str || '')
    .toUpperCase()
    .split(/[^A-Z]+/)
    .filter(Boolean);
  return new Set(parts);
}

function formatChannelsSet(set) {
  const ordered = CHANNEL_LIST.filter((c) => set.has(c));
  return ordered.length > 0 ? ordered.join(', ') : 'IG';
}

function getMonthKey(dateObj) {
  return `${dateObj.getFullYear()}-${String(dateObj.getMonth() + 1).padStart(2, '0')}`;
}

function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === 'ALL') return 'Tutti i mesi';
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1, 15));
  const label = d.toLocaleDateString('it-IT', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export default function EditorialPlanner({
  clients = [],
  members = [],
  currentUser = null,
  activeAgency = 'ShinyUp',
  initialClientId = '',
  onClientChange,
  onOpenIgFeed,
  onNotesCountChanged
}) {
  const [feedSummaries, setFeedSummaries] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState(initialClientId || '');
  const [feed, setFeed] = useState(null);
  const [loading, setLoading] = useState(false);
  const [toastMsg, setToastMsg] = useState('');

  // Views & Filters
  const [layout, setLayout] = useState('table'); // 'table' | 'calendar'
  const [monthFilter, setMonthFilter] = useState('ALL'); // 'ALL' | 'YYYY-MM'
  const [statusFilter, setStatusFilter] = useState('all'); // 'all' | 'draft' | 'pending' | 'approved' | 'changes' | 'published'
  const [searchQuery, setSearchQuery] = useState('');

  // Modals & Drawer
  const [showImportModal, setShowImportModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [editingPostId, setEditingPostId] = useState(null);
  const [drawerDraft, setDrawerDraft] = useState(null);
  const [savingDrawer, setSavingDrawer] = useState(false);
  const [uploadingMedia, setUploadingMedia] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);

  const quickUploadPostIdRef = useRef(null);
  const quickFileInputRef = useRef(null);
  const drawerFileInputRef = useRef(null);

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? '' : prev)), 2600);
  }, []);

  useEffect(() => {
    if (initialClientId && initialClientId !== selectedClientId) {
      setSelectedClientId(initialClientId);
    }
  }, [initialClientId]);

  // Active clients sorted (those with posts first)
  const activeClients = useMemo(() => {
    const visible = (clients || []).filter((c) => c.status !== 'NASCOSTO' && c.status !== 'OBSOLETO');
    const sMap = new Map(feedSummaries.map((s) => [s.clientId, s]));
    return [...visible].sort((a, b) => {
      const aHas = (sMap.get(a.id)?.postsCount || 0) > 0 ? 1 : 0;
      const bHas = (sMap.get(b.id)?.postsCount || 0) > 0 ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
      return a.name.localeCompare(b.name);
    });
  }, [clients, feedSummaries]);

  const refreshSummaries = useCallback(async () => {
    try {
      const res = await fetch(`/api/ig-feed?brand=${encodeURIComponent(activeAgency)}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setFeedSummaries(Array.isArray(data) ? data : []);
        if (!selectedClientId && !initialClientId) {
          if (data.length > 0 && clients.some((c) => c.id === data[0].clientId)) {
            setSelectedClientId(data[0].clientId);
          } else if (clients.length > 0) {
            const first = clients.find((c) => c.status !== 'NASCOSTO' && c.status !== 'OBSOLETO') || clients[0];
            if (first) setSelectedClientId(first.id);
          }
        }
      }
    } catch {}
  }, [activeAgency, selectedClientId, initialClientId, clients]);

  useEffect(() => {
    refreshSummaries();
  }, [refreshSummaries]);

  const loadFeed = useCallback(async (cid) => {
    if (!cid) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/ig-feed/${cid}`, { cache: 'no-store' });
      const data = await res.json();
      if (res.ok && !data.error) {
        setFeed(data);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedClientId) {
      loadFeed(selectedClientId);
      setEditingPostId(null);
      setDrawerDraft(null);
    }
  }, [selectedClientId, loadFeed]);

  const handleSelectClient = (cid) => {
    setSelectedClientId(cid);
    setMonthFilter('ALL');
    onClientChange?.(cid);
  };

  // Posts sorted chronologically
  const allPosts = useMemo(() => {
    const list = [...(feed?.posts || [])];
    list.sort((a, b) => {
      if (a.scheduledDate && b.scheduledDate) return a.scheduledDate.localeCompare(b.scheduledDate);
      if (a.scheduledDate) return -1;
      if (b.scheduledDate) return 1;
      return (a.order ?? 0) - (b.order ?? 0);
    });
    return list;
  }, [feed?.posts]);

  // Available months for quick navigation
  const availableMonths = useMemo(() => {
    const set = new Set();
    for (const p of allPosts) {
      if (p.scheduledDate) set.add(p.scheduledDate.slice(0, 7));
    }
    set.add(getMonthKey(new Date()));
    return Array.from(set).sort();
  }, [allPosts]);

  // Filtered posts
  const filteredPosts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allPosts.filter((p) => {
      if (monthFilter !== 'ALL' && (!p.scheduledDate || !p.scheduledDate.startsWith(monthFilter))) {
        return false;
      }
      if (statusFilter === 'approved' && p.approvalStatus !== 'APPROVED') return false;
      if (statusFilter === 'changes' && p.approvalStatus !== 'CHANGES') return false;
      if (statusFilter === 'pending' && p.approvalStatus !== 'PENDING') return false;
      if (statusFilter === 'draft' && (p.approvalStatus !== 'DRAFT' || p.publishStatus === 'PUBLISHED' || p.publishStatus === 'SCHEDULED')) return false;
      if (statusFilter === 'scheduled' && p.publishStatus !== 'SCHEDULED') return false;
      if (statusFilter === 'published' && p.publishStatus !== 'PUBLISHED') return false;
      if (statusFilter === 'unread_notes' && !p.clientNoteUnread) return false;
      if (statusFilter === 'assigned_me' && (!currentUser || p.noteAssigneeId !== currentUser.id)) return false;
      if (q) {
        const hay = `${p.caption} ${p.captionEn} ${p.topic} ${p.objective} ${p.formatLabel} ${p.channels} ${p.storiesNote} ${p.internalNote} ${p.clientNote}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [allPosts, monthFilter, statusFilter, searchQuery]);

  // Stats
  const stats = useMemo(() => {
    let draft = 0, pending = 0, approved = 0, changes = 0, scheduled = 0, published = 0, unreadNotes = 0, assignedToMe = 0;
    for (const p of allPosts) {
      if (monthFilter !== 'ALL' && (!p.scheduledDate || !p.scheduledDate.startsWith(monthFilter))) continue;
      if (p.approvalStatus === 'APPROVED') approved++;
      else if (p.approvalStatus === 'CHANGES') changes++;
      else if (p.approvalStatus === 'PENDING') pending++;
      else draft++;
      if (p.publishStatus === 'SCHEDULED') scheduled++;
      if (p.publishStatus === 'PUBLISHED') published++;
      if (p.clientNoteUnread) unreadNotes++;
      if (currentUser && p.noteAssigneeId === currentUser.id) assignedToMe++;
    }
    const total = draft + pending + approved + changes;
    return { total, draft, pending, approved, changes, scheduled, published, unreadNotes, assignedToMe };
  }, [allPosts, monthFilter, currentUser]);

  // Patch single post helper
  const patchPost = async (postId, patch, toastText = null) => {
    setFeed((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        posts: prev.posts.map((p) => (p.id === postId ? { ...p, ...patch } : p))
      };
    });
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
        setFeed((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            posts: prev.posts.map((p) => (p.id === postId ? data.post : p))
          };
        });
        if (editingPostId === postId) {
          setDrawerDraft((prev) => (prev ? { ...prev, ...data.post } : prev));
        }
        if (patch.clientNoteUnread !== undefined || patch.noteAssigneeId !== undefined) {
          refreshSummaries();
          onNotesCountChanged?.();
        }
        if (toastText) showToast(toastText);
      }
    } catch (e) {
      console.error(e);
    }
  };

  // Update agencyBrand or share settings on feed
  const updateFeedSettings = async (patch, toastText = null) => {
    if (!feed) return;
    setFeed((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && !data.error) {
        setFeed(data);
        if (toastText) showToast(toastText);
      }
    } catch {}
  };

  // Create new blank editorial post (optionally for a specific date)
  const handleCreatePost = async (dateStr = '') => {
    if (!feed) return;
    const defaultDate =
      dateStr ||
      (monthFilter !== 'ALL' ? `${monthFilter}-01` : new Date().toISOString().slice(0, 10));

    try {
      const res = await fetch(`/api/ig-feed/${feed.clientId}/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'post',
          formatLabel: 'FOTO',
          channels: 'IG',
          scheduledDate: defaultDate,
          approvalStatus: 'DRAFT',
          publishStatus: 'DRAFT',
          mediaUrl: ''
        })
      });
      const data = await res.json();
      if (res.ok && data.feed) {
        setFeed(data.feed);
        refreshSummaries();
        const newId = data.createdIds?.[0];
        const createdPost = data.feed.posts.find((p) => p.id === newId);
        if (createdPost) {
          setEditingPostId(createdPost.id);
          setDrawerDraft({ ...createdPost });
        }
        showToast('Nuovo contenuto creato!');
      }
    } catch (e) {
      showToast('Errore creazione contenuto');
    }
  };

  // Duplicate post
  const handleDuplicatePost = async (post) => {
    if (!feed) return;
    try {
      const res = await fetch(`/api/ig-feed/${feed.clientId}/posts`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: post.type,
          formatLabel: post.formatLabel,
          channels: post.channels,
          topic: post.topic,
          objective: post.objective,
          storiesNote: post.storiesNote,
          driveUrl: post.driveUrl,
          internalNote: post.internalNote,
          isAdv: post.isAdv,
          caption: post.caption,
          captionEn: post.captionEn,
          scheduledDate: post.scheduledDate || null,
          approvalStatus: 'DRAFT',
          publishStatus: 'DRAFT',
          mediaUrl: ''
        })
      });
      const data = await res.json();
      if (res.ok && data.feed) {
        setFeed(data.feed);
        refreshSummaries();
        showToast('Contenuto duplicato (carica il nuovo visual)');
      }
    } catch {}
  };

  // Delete post
  const handleDeletePost = async (postId) => {
    if (!window.confirm('Eliminare definitivamente questo contenuto dal Piano Editoriale e dal Feed?')) return;
    try {
      const res = await fetch(`/api/ig-feed/posts/${postId}`, { method: 'DELETE' });
      if (res.ok) {
        setFeed((prev) => ({
          ...prev,
          posts: (prev?.posts || []).filter((p) => p.id !== postId)
        }));
        if (editingPostId === postId) {
          setEditingPostId(null);
          setDrawerDraft(null);
        }
        refreshSummaries();
        showToast('Contenuto eliminato');
      }
    } catch {}
  };

  // Upload media (image or video) for any post
  const handleUploadMediaForPost = async (postId, file) => {
    if (!file || !postId) return;
    setUploadingMedia(true);
    try {
      const isVideo = file.type.startsWith('video/');
      let patch = {};
      if (isVideo) {
        const [{ posterBlob, thumbBlob }, mediaUp] = await Promise.all([
          extractVideoPosterBlobs(file),
          uploadIgMedia(file, file.name, 'reels')
        ]);
        let posterUrl = null;
        let thumbUrl = null;
        if (posterBlob) {
          const pUp = await uploadIgMedia(posterBlob, `poster_${Date.now()}.jpg`, 'posters');
          posterUrl = pUp.url;
        }
        if (thumbBlob) {
          const tUp = await uploadIgMedia(thumbBlob, `thumb_${Date.now()}.jpg`, 'thumbs');
          thumbUrl = tUp.url;
        }
        patch = {
          type: 'reel',
          formatLabel: 'REEL',
          mediaUrl: mediaUp.url,
          posterUrl,
          thumbUrl,
          mediaMime: file.type || 'video/mp4'
        };
      } else {
        const [mediaBlob, thumbBlob] = await Promise.all([
          resizeImageToBlob(file, 1200, 0.84),
          resizeImageToBlob(file, 420, 0.78)
        ]);
        const [mediaUp, thumbUp] = await Promise.all([
          uploadIgMedia(mediaBlob, `img_${Date.now()}.jpg`, 'media'),
          uploadIgMedia(thumbBlob, `thumb_${Date.now()}.jpg`, 'thumbs')
        ]);
        patch = {
          mediaUrl: mediaUp.url,
          thumbUrl: thumbUp.url,
          mediaMime: 'image/jpeg'
        };
      }

      await patchPost(postId, patch, 'Visual aggiornato!');
    } catch (err) {
      showToast(err?.message || 'Errore upload media');
    } finally {
      setUploadingMedia(false);
      if (quickFileInputRef.current) quickFileInputRef.current.value = '';
      if (drawerFileInputRef.current) drawerFileInputRef.current.value = '';
    }
  };

  // Save drawer changes
  const handleSaveDrawer = async () => {
    if (!drawerDraft || !editingPostId) return;
    setSavingDrawer(true);
    await patchPost(
      editingPostId,
      {
        scheduledDate: drawerDraft.scheduledDate || null,
        channels: drawerDraft.channels || 'IG',
        formatLabel: drawerDraft.formatLabel || '',
        type: drawerDraft.type || 'post',
        topic: drawerDraft.topic || '',
        objective: drawerDraft.objective || '',
        storiesNote: drawerDraft.storiesNote || '',
        driveUrl: drawerDraft.driveUrl || '',
        internalNote: drawerDraft.internalNote || '',
        isAdv: Boolean(drawerDraft.isAdv),
        publishStatus: drawerDraft.publishStatus || 'DRAFT',
        caption: drawerDraft.caption || '',
        captionEn: drawerDraft.captionEn || '',
        clientNote: drawerDraft.clientNote || ''
      },
      'Contenuto salvato!'
    );
    setSavingDrawer(false);
  };

  // AI Draft caption for single post in drawer
  const handleAiGenerateDrawerCaption = async () => {
    if (!drawerDraft || !feed) return;
    setAiBusy(true);
    try {
      const res = await fetch('/api/ig-feed/import-sheet/generate-captions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          clientId: feed.clientId,
          brandName: feed.displayName || feed.clientName || '',
          aiTonePrompt: feed.aiTonePrompt || '',
          bilingual: Boolean(feed.bilingual),
          items: [
            {
              tempId: drawerDraft.id,
              scheduledDate: drawerDraft.scheduledDate,
              formatRaw: drawerDraft.formatLabel || drawerDraft.type,
              topic: drawerDraft.topic,
              objective: drawerDraft.objective,
              content: drawerDraft.caption || drawerDraft.topic || 'Contenuto social del brand',
              note: drawerDraft.internalNote || ''
            }
          ]
        })
      });
      const data = await res.json();
      const generated = data?.captions?.[drawerDraft.id];
      if (generated?.caption) {
        setDrawerDraft((prev) => ({
          ...prev,
          caption: generated.caption,
          ...(generated.captionEn ? { captionEn: generated.captionEn } : {})
        }));
        showToast('✨ Bozza copy AI generata! Clicca Salva per confermare.');
      } else {
        showToast(data.error || 'Impossibile generare il copy');
      }
    } catch {
      showToast('Errore chiamata AI');
    } finally {
      setAiBusy(false);
    }
  };

  // AI Translate IT -> EN in drawer
  const handleAiTranslateDrawer = async () => {
    if (!drawerDraft?.caption?.trim() || !feed) return;
    setAiBusy(true);
    try {
      const res = await fetch('/api/ig-feed/translate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: drawerDraft.caption,
          from: 'it',
          clientId: feed.clientId
        })
      });
      const data = await res.json();
      if (res.ok && data.translated) {
        setDrawerDraft((prev) => ({ ...prev, captionEn: data.translated }));
        showToast('🌐 Traduzione inglese pronta!');
      } else {
        showToast(data.error || 'Errore traduzione');
      }
    } catch {
      showToast('Errore traduzione AI');
    } finally {
      setAiBusy(false);
    }
  };

  // Build calendar cells for active month (when layout === 'calendar')
  const activeCalendarMonth = monthFilter !== 'ALL' ? monthFilter : (availableMonths[availableMonths.length - 1] || getMonthKey(new Date()));
  const calendarDays = useMemo(() => {
    const [y, m] = activeCalendarMonth.split('-').map(Number);
    const first = new Date(Date.UTC(y, m - 1, 1));
    const startOffset = (first.getUTCDay() + 6) % 7; // Monday = 0
    const startDate = new Date(Date.UTC(y, m - 1, 1 - startOffset));
    const cells = [];
    const todayStr = new Date().toISOString().slice(0, 10);
    for (let i = 0; i < 42; i++) {
      const d = new Date(startDate.getTime() + i * 86400000);
      const ymd = d.toISOString().slice(0, 10);
      const isCurrentMonth = d.getUTCMonth() === m - 1;
      const dayPosts = filteredPosts.filter((p) => p.scheduledDate === ymd);
      cells.push({ ymd, dayNum: d.getUTCDate(), isCurrentMonth, isToday: ymd === todayStr, posts: dayPosts });
    }
    // Trim trailing week if completely outside month
    if (cells.slice(35).every((c) => !c.isCurrentMonth)) {
      return cells.slice(0, 35);
    }
    return cells;
  }, [activeCalendarMonth, filteredPosts]);

  const stepCalendarMonth = (delta) => {
    const [y, m] = activeCalendarMonth.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1 + delta, 1));
    setMonthFilter(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`);
  };

  const publicShareUrl =
    typeof window !== 'undefined' && feed?.shareToken
      ? `${window.location.origin}/feed/${feed.shareToken}`
      : '';

  return (
    <div className={styles.wrap}>
      {/* Hidden Quick File Input */}
      <input
        ref={quickFileInputRef}
        type="file"
        accept="image/*,video/mp4,video/quicktime,video/webm"
        style={{ display: 'none' }}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && quickUploadPostIdRef.current) {
            handleUploadMediaForPost(quickUploadPostIdRef.current, f);
          }
        }}
      />

      {/* Top Toolbar */}
      <div className={styles.toolbar}>
        <div className={styles.toolbarGroup}>
          <select
            className={styles.clientSelect}
            value={selectedClientId}
            onChange={(e) => handleSelectClient(e.target.value)}
            title="Seleziona Cliente"
          >
            <option value="">-- Seleziona Cliente --</option>
            {activeClients.map((c) => {
              const s = feedSummaries.find((x) => x.clientId === c.id);
              const unreadSuffix = s?.unreadNotesCount ? ` · 🔴 ${s.unreadNotesCount} note` : '';
              return (
                <option key={c.id} value={c.id}>
                  {s?.postsCount ? '📋 ' : ''}{c.name}{s?.postsCount ? ` (${s.postsCount})` : ''}{unreadSuffix}
                </option>
              );
            })}
          </select>

          {feed && (
            <>
              {/* View Switch Table / Calendar */}
              <div className={styles.viewSwitch}>
                <button
                  type="button"
                  className={`${styles.viewBtn} ${layout === 'table' ? styles.viewBtnActive : ''}`}
                  onClick={() => setLayout('table')}
                >
                  <Table2 size={14} /> Tabella
                </button>
                <button
                  type="button"
                  className={`${styles.viewBtn} ${layout === 'calendar' ? styles.viewBtnActive : ''}`}
                  onClick={() => {
                    setLayout('calendar');
                    if (monthFilter === 'ALL') setMonthFilter(availableMonths[availableMonths.length - 1] || getMonthKey(new Date()));
                  }}
                >
                  <CalendarIcon size={14} /> Calendario
                </button>
              </div>
            </>
          )}
        </div>

        {feed && (
          <div className={styles.toolbarGroup}>
            <button
              type="button"
              className={`${styles.btn} ${styles.btnPrimary}`}
              onClick={() => handleCreatePost()}
            >
              <Plus size={15} /> Nuovo Contenuto
            </button>
            <button
              type="button"
              className={styles.btn}
              onClick={() => setShowImportModal(true)}
              title="Importa o sincronizza da Google Sheet / Excel (.xlsx)"
            >
              <FileSpreadsheet size={14} style={{ color: '#10b981' }} />
              <span>{feed.sourceSheetUrl ? 'Sincronizza Sheet' : 'Importa Sheet'}</span>
            </button>
            {onOpenIgFeed && (
              <button
                type="button"
                className={styles.btn}
                onClick={() => onOpenIgFeed(feed.clientId)}
                title="Anteprima interna della griglia Instagram"
              >
                <LayoutGrid size={14} style={{ color: '#e1306c' }} />
                <span>Griglia IG</span>
              </button>
            )}
            <button
              type="button"
              className={`${styles.btn} ${styles.btnSuccess}`}
              onClick={() => setShowShareModal(true)}
            >
              <Share2 size={14} />
              <span>Link Cliente</span>
            </button>
          </div>
        )}
      </div>

      {/* Body */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
          Caricamento Piano Editoriale…
        </div>
      ) : !feed ? (
        <div style={{ textAlign: 'center', padding: '60px 20px', color: 'var(--text-secondary)' }}>
          <div style={{ fontSize: 40, marginBottom: 10 }}>📋</div>
          <h3 style={{ margin: '0 0 6px', color: 'var(--text-primary)' }}>Piano Editoriale Interno</h3>
          <p style={{ maxWidth: 460, margin: '0 auto' }}>
            Seleziona un cliente per gestire il piano editoriale direttamente dentro GestionAle (o importare da Google Sheet) e condividere il link di approvazione brandizzato.
          </p>
        </div>
      ) : (
        <>
          {/* Filter + Month + Search Strip */}
          <div className={styles.filterBar}>
            <div className={styles.kpiPills}>
              {[
                { id: 'all', label: `Tutti (${stats.total})` },
                { id: 'unread_notes', label: `🔴 Note da leggere (${stats.unreadNotes})`, highlight: stats.unreadNotes > 0 },
                ...(currentUser ? [{ id: 'assigned_me', label: `👤 Assegnate a me (${stats.assignedToMe})` }] : []),
                { id: 'draft', label: `📝 Bozze (${stats.draft})` },
                { id: 'pending', label: `⏳ Da confermare (${stats.pending})` },
                { id: 'approved', label: `✅ Confermati (${stats.approved})` },
                { id: 'changes', label: `✏️ Modifiche (${stats.changes})` },
                { id: 'scheduled', label: `🗓️ Schedulati (${stats.scheduled})` },
                { id: 'published', label: `🚀 Pubblicati (${stats.published})` }
              ].map((k) => (
                <button
                  key={k.id}
                  type="button"
                  className={`${styles.kpiPill} ${statusFilter === k.id ? styles.kpiPillActive : ''}`}
                  style={
                    k.highlight && statusFilter !== k.id
                      ? { borderColor: '#ef4444', background: 'rgba(239, 68, 68, 0.16)', color: '#fca5a5', fontWeight: 700 }
                      : undefined
                  }
                  onClick={() => setStatusFilter(k.id)}
                >
                  {k.label}
                </button>
              ))}
            </div>

            <div className={styles.toolbarGroup}>
              <div className={styles.monthNav}>
                <button type="button" className={styles.iconBtn} onClick={() => stepCalendarMonth(-1)} title="Mese precedente">
                  <ChevronLeft size={15} />
                </button>
                <select
                  className={styles.inlineSelect}
                  style={{ border: 'none', background: 'transparent', fontWeight: 700 }}
                  value={layout === 'calendar' ? activeCalendarMonth : monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                >
                  {layout === 'table' && <option value="ALL">Tutti i mesi</option>}
                  {availableMonths.map((mk) => (
                    <option key={mk} value={mk}>{formatMonthLabel(mk)}</option>
                  ))}
                </select>
                <button type="button" className={styles.iconBtn} onClick={() => stepCalendarMonth(1)} title="Mese successivo">
                  <ChevronRight size={15} />
                </button>
              </div>

              <input
                type="text"
                className={styles.searchInput}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cerca copy, topic, note…"
              />
            </div>
          </div>

          {/* TABLE VIEW */}
          {layout === 'table' ? (
            <div className={styles.tableShell}>
              {filteredPosts.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--text-secondary)' }}>
                  <p style={{ margin: '0 0 12px' }}>Nessun contenuto trovato per questi filtri.</p>
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPrimary}`}
                    onClick={() => handleCreatePost()}
                  >
                    <Plus size={14} /> Crea il primo contenuto
                  </button>
                </div>
              ) : (
                <table className={styles.table}>
                  <thead>
                    <tr>
                      <th style={{ width: 64 }}>Visual</th>
                      <th style={{ width: 132 }}>Data</th>
                      <th style={{ width: 138 }}>Canali</th>
                      <th style={{ width: 130 }}>Formato</th>
                      <th style={{ width: 140 }}>Obiettivo</th>
                      <th>Contenuto / Copy</th>
                      <th style={{ width: 165 }}>Approvazione</th>
                      <th style={{ width: 138 }}>Stato</th>
                      <th style={{ width: 88 }}>Azioni</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredPosts.map((p) => {
                      const chSet = parseChannelsSet(p.channels);
                      const isLocked = Boolean(p.approvalLocked);
                      const isApproved = p.approvalStatus === 'APPROVED';
                      const isChanges = p.approvalStatus === 'CHANGES';
                      const imgSrc = p.thumbSrc || p.posterSrc || p.mediaSrc;

                      return (
                        <tr
                          key={p.id}
                          className={isApproved ? styles.rowApproved : isChanges ? styles.rowChanges : ''}
                        >
                          {/* Visual Thumbnail */}
                          <td>
                            <button
                              type="button"
                              className={styles.thumbBtn}
                              onClick={() => {
                                quickUploadPostIdRef.current = p.id;
                                quickFileInputRef.current?.click();
                              }}
                              title="Clicca per caricare o sostituire foto/video"
                            >
                              {imgSrc ? (
                                <img src={imgSrc} alt="" />
                              ) : (
                                <Upload size={16} />
                              )}
                              <span className={styles.thumbOverlay}>
                                <Upload size={14} />
                              </span>
                            </button>
                          </td>

                          {/* Date */}
                          <td>
                            <input
                              type="date"
                              className={styles.inlineDate}
                              value={p.scheduledDate || ''}
                              onChange={(e) => patchPost(p.id, { scheduledDate: e.target.value || null })}
                            />
                          </td>

                          {/* Channels multi-toggle */}
                          <td>
                            <div className={styles.channelGroup}>
                              {CHANNEL_LIST.map((ch) => {
                                const on = chSet.has(ch);
                                const extraCls =
                                  ch === 'IG' ? styles.chChipIg : ch === 'TT' ? styles.chChipTt : ch === 'LI' ? styles.chChipLi : '';
                                return (
                                  <button
                                    key={ch}
                                    type="button"
                                    className={`${styles.chChip} ${extraCls} ${on ? styles.chChipOn : ''}`}
                                    onClick={() => {
                                      const next = new Set(chSet);
                                      if (next.has(ch)) next.delete(ch);
                                      else next.add(ch);
                                      patchPost(p.id, { channels: formatChannelsSet(next) });
                                    }}
                                  >
                                    {ch}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          {/* Format */}
                          <td>
                            <select
                              className={styles.inlineSelect}
                              value={p.formatLabel || (p.type === 'reel' ? 'REEL' : 'FOTO')}
                              onChange={(e) => {
                                const val = e.target.value;
                                const isReel = val === 'REEL' || val === 'VIDEO';
                                patchPost(p.id, { formatLabel: val, type: isReel ? 'reel' : 'post' });
                              }}
                            >
                              {FORMAT_OPTIONS.map((f) => (
                                <option key={f} value={f}>{f}</option>
                              ))}
                              {p.formatLabel && !FORMAT_OPTIONS.includes(p.formatLabel) && (
                                <option value={p.formatLabel}>{p.formatLabel}</option>
                              )}
                            </select>
                          </td>

                          {/* Objective */}
                          <td>
                            <select
                              className={styles.inlineSelect}
                              value={p.objective || ''}
                              onChange={(e) => patchPost(p.id, { objective: e.target.value })}
                            >
                              <option value="">— Obiettivo —</option>
                              {OBJECTIVE_OPTIONS.filter(Boolean).map((o) => (
                                <option key={o} value={o}>{o}</option>
                              ))}
                              {p.objective && !OBJECTIVE_OPTIONS.includes(p.objective) && (
                                <option value={p.objective}>{p.objective}</option>
                              )}
                            </select>
                          </td>

                          {/* Copy & Meta Preview */}
                          <td
                            className={styles.copyCell}
                            onClick={() => {
                              setEditingPostId(p.id);
                              setDrawerDraft({ ...p });
                            }}
                          >
                            <div className={styles.copyPreview}>
                              {p.caption?.trim() || <span style={{ color: 'var(--text-secondary)', fontStyle: 'italic' }}>Clicca per scrivere copy, topic o brief…</span>}
                            </div>
                            <div className={styles.copyMetaRow}>
                              {p.topic && <span className={styles.miniTag}>🏷️ {p.topic}</span>}
                              {p.isAdv && <span className={`${styles.miniTag} ${styles.miniTagAdv}`}><Megaphone size={10} /> ADV</span>}
                              {p.storiesNote && <span className={styles.miniTag}>📱 Stories</span>}
                              {p.internalNote && <span className={`${styles.miniTag} ${styles.miniTagNote}`}><StickyNote size={10} /> Note team</span>}
                              {p.clientNoteUnread ? (
                                <button
                                  type="button"
                                  className={styles.miniTag}
                                  style={{ background: 'rgba(239, 68, 68, 0.22)', color: '#fca5a5', border: '1px solid rgba(239, 68, 68, 0.5)', cursor: 'pointer' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    patchPost(p.id, { clientNoteUnread: false }, 'Nota segnata come letta ✓');
                                  }}
                                  title="Clicca per segnare la nota cliente come letta"
                                >
                                  🔴 Da leggere · Segna letta
                                </button>
                              ) : p.clientNote ? (
                                <button
                                  type="button"
                                  className={`${styles.miniTag} ${styles.miniTagClientNote}`}
                                  style={{ border: 'none', cursor: 'pointer' }}
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    patchPost(p.id, { clientNoteUnread: true }, 'Nota segnata come da leggere 📩');
                                  }}
                                  title="Nota già letta — clicca per risegnarla da leggere"
                                >
                                  <MessageSquare size={10} /> Nota letta (risegna)
                                </button>
                              ) : null}
                              {p.noteAssignee && (
                                <span
                                  className={styles.miniTag}
                                  style={{ background: 'rgba(59, 130, 246, 0.2)', color: '#93c5fd', border: '1px solid rgba(59, 130, 246, 0.4)' }}
                                >
                                  👤 {p.noteAssignee.name}
                                </span>
                              )}
                              {p.driveUrl && (
                                <a
                                  href={p.driveUrl}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={styles.miniTag}
                                  style={{ color: '#60a5fa', textDecoration: 'none' }}
                                  onClick={(e) => e.stopPropagation()}
                                  title="Apri cartella materiali Drive"
                                >
                                  <ExternalLink size={10} /> Drive
                                </a>
                              )}
                            </div>
                          </td>

                          {/* Client Approval Status */}
                          <td>
                            {isApproved ? (
                              <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
                                <span className={`${styles.approvalPill} ${styles.apApproved}`}>
                                  {isLocked ? <Lock size={11} /> : <CheckCircle2 size={11} />}
                                  <span>Approvato</span>
                                </span>
                                {p.approvedAt && (
                                  <span style={{ fontSize: 10.5, color: 'var(--text-secondary)' }}>
                                    {formatItalianDateTime(p.approvedAt)}{p.approvedBy ? ` · ${p.approvedBy}` : ''}
                                  </span>
                                )}
                              </div>
                            ) : isChanges ? (
                              <span className={`${styles.approvalPill} ${styles.apChanges}`}>
                                <AlertCircle size={11} /> Modifiche
                              </span>
                            ) : p.approvalStatus === 'PENDING' ? (
                              <span className={`${styles.approvalPill} ${styles.apPending}`}>
                                <Clock size={11} /> In approvazione
                              </span>
                            ) : (
                              <button
                                type="button"
                                className={`${styles.approvalPill} ${styles.apDraft}`}
                                style={{ border: '1px dashed var(--border-color)', cursor: 'pointer' }}
                                onClick={() => patchPost(p.id, { approvalStatus: 'PENDING' }, 'Inviato in approvazione')}
                                title="Segna pronto per approvazione cliente"
                              >
                                Bozza → Invia
                              </button>
                            )}
                          </td>

                          {/* Internal Publish Status */}
                          <td>
                            <select
                              className={styles.inlineSelect}
                              value={p.publishStatus || 'DRAFT'}
                              onChange={(e) => patchPost(p.id, { publishStatus: e.target.value })}
                            >
                              {PUBLISH_STATUS_OPTIONS.map((opt) => (
                                <option key={opt.id} value={opt.id}>{opt.label}</option>
                              ))}
                            </select>
                          </td>

                          {/* Quick Actions */}
                          <td>
                            <div style={{ display: 'inline-flex', gap: 2 }}>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                title="Duplica contenuto"
                                onClick={() => handleDuplicatePost(p)}
                              >
                                <Copy size={14} />
                              </button>
                              <button
                                type="button"
                                className={styles.iconBtn}
                                style={{ color: '#f87171' }}
                                title="Elimina contenuto"
                                onClick={() => handleDeletePost(p.id)}
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              )}
            </div>
          ) : (
            /* MONTHLY VISUAL CALENDAR VIEW */
            <div>
              <div className={styles.calGrid}>
                {['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].map((d) => (
                  <div key={d} className={styles.calHead}>{d}</div>
                ))}
                {calendarDays.map((cell) => (
                  <div
                    key={cell.ymd}
                    className={`${styles.calCell} ${!cell.isCurrentMonth ? styles.calCellOther : ''} ${cell.isToday ? styles.calCellToday : ''}`}
                  >
                    <div className={styles.calDayHeader}>
                      <span>{cell.dayNum}</span>
                      <button
                        type="button"
                        className={styles.calAddBtn}
                        onClick={() => handleCreatePost(cell.ymd)}
                        title={`Aggiungi contenuto il ${cell.ymd}`}
                      >
                        <Plus size={12} />
                      </button>
                    </div>
                    {cell.posts.map((p) => {
                      const imgSrc = p.thumbSrc || p.posterSrc || p.mediaSrc;
                      const isApproved = p.approvalStatus === 'APPROVED';
                      return (
                        <button
                          key={p.id}
                          type="button"
                          className={`${styles.calPostChip} ${isApproved ? styles.calPostChipApproved : ''}`}
                          onClick={() => {
                            setEditingPostId(p.id);
                            setDrawerDraft({ ...p });
                          }}
                        >
                          {imgSrc ? <img src={imgSrc} alt="" /> : <ImageIcon size={16} style={{ flex: 'none', opacity: 0.5 }} />}
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: 10, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 4 }}>
                              <span>{p.formatLabel || (p.type === 'reel' ? 'REEL' : 'POST')}</span>
                              {isApproved && <span style={{ color: '#34d399' }}>✓</span>}
                            </div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                              {p.caption?.trim() || p.topic || '(Senza testo)'}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}

      {/* SLIDE-OVER DETAIL EDITOR DRAWER */}
      {drawerDraft && editingPostId && (
        <div className={styles.drawerBackdrop} onClick={() => setEditingPostId(null)}>
          <aside className={styles.drawerPanel} onClick={(e) => e.stopPropagation()}>
            <div className={styles.drawerHeader}>
              <div>
                <h3 style={{ margin: 0, fontSize: 15 }}>Dettaglio Contenuto</h3>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>
                  Sincronizzato in tempo reale con Griglia IG e Portale Approvazione Cliente
                </div>
              </div>
              <button type="button" className={styles.iconBtn} onClick={() => setEditingPostId(null)}>
                <X size={18} />
              </button>
            </div>

            <div className={styles.drawerBody}>
              {/* Visual Upload */}
              <input
                ref={drawerFileInputRef}
                type="file"
                accept="image/*,video/mp4,video/quicktime,video/webm"
                style={{ display: 'none' }}
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleUploadMediaForPost(editingPostId, f);
                }}
              />
              <div className={styles.mediaDropBox} onClick={() => drawerFileInputRef.current?.click()}>
                {drawerDraft.thumbSrc || drawerDraft.posterSrc || drawerDraft.mediaSrc ? (
                  <img
                    src={drawerDraft.thumbSrc || drawerDraft.posterSrc || drawerDraft.mediaSrc}
                    alt=""
                    className={styles.mediaDropThumb}
                  />
                ) : (
                  <div className={styles.mediaDropThumb} style={{ display: 'grid', placeItems: 'center', color: 'var(--text-secondary)' }}>
                    <ImageIcon size={24} />
                  </div>
                )}
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 700, fontSize: 13 }}>
                    {uploadingMedia ? 'Caricamento e compressione…' : (drawerDraft.mediaSrc ? 'Sostituisci Foto o Video Reel' : 'Carica Foto o Video Reel')}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                    Clicca per scegliere dal computer (JPG, PNG, MP4/MOV). Ottimizzazione automatica.
                  </div>
                </div>
              </div>

              {/* Pianificazione */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionTitle}>📅 Pianificazione</div>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>Data pubblicazione</label>
                    <input
                      type="date"
                      className={styles.input}
                      value={drawerDraft.scheduledDate || ''}
                      onChange={(e) => setDrawerDraft((prev) => ({ ...prev, scheduledDate: e.target.value }))}
                    />
                  </div>
                  <div className={styles.field}>
                    <label>Formato</label>
                    <select
                      className={styles.input}
                      value={drawerDraft.formatLabel || (drawerDraft.type === 'reel' ? 'REEL' : 'FOTO')}
                      onChange={(e) => {
                        const val = e.target.value;
                        setDrawerDraft((prev) => ({
                          ...prev,
                          formatLabel: val,
                          type: val === 'REEL' || val === 'VIDEO' ? 'reel' : 'post'
                        }));
                      }}
                    >
                      {FORMAT_OPTIONS.map((f) => <option key={f} value={f}>{f}</option>)}
                    </select>
                  </div>
                </div>

                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>Canali Social</label>
                    <div className={styles.channelGroup} style={{ paddingTop: 4 }}>
                      {CHANNEL_LIST.map((ch) => {
                        const set = parseChannelsSet(drawerDraft.channels);
                        const on = set.has(ch);
                        const extraCls = ch === 'IG' ? styles.chChipIg : ch === 'TT' ? styles.chChipTt : ch === 'LI' ? styles.chChipLi : '';
                        return (
                          <button
                            key={ch}
                            type="button"
                            className={`${styles.chChip} ${extraCls} ${on ? styles.chChipOn : ''}`}
                            style={{ padding: '5px 10px', fontSize: 11 }}
                            onClick={() => {
                              const next = new Set(set);
                              if (next.has(ch)) next.delete(ch);
                              else next.add(ch);
                              setDrawerDraft((prev) => ({ ...prev, channels: formatChannelsSet(next) }));
                            }}
                          >
                            {ch}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                  <div className={styles.field}>
                    <label>Stato Lavorazione Interno</label>
                    <select
                      className={styles.input}
                      value={drawerDraft.publishStatus || 'DRAFT'}
                      onChange={(e) => setDrawerDraft((prev) => ({ ...prev, publishStatus: e.target.value }))}
                    >
                      {PUBLISH_STATUS_OPTIONS.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
                    </select>
                  </div>
                </div>

                <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 12.5, cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={Boolean(drawerDraft.isAdv)}
                    onChange={(e) => setDrawerDraft((prev) => ({ ...prev, isAdv: e.target.checked }))}
                  />
                  <span>📣 Contenuto sponsorizzato (ADV)</span>
                </label>
              </div>

              {/* Strategia & Materiali */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionTitle}>🎯 Strategia &amp; Materiali</div>
                <div className={styles.grid2}>
                  <div className={styles.field}>
                    <label>Topic / Rubrica</label>
                    <input
                      list="editorial-topic-presets"
                      className={styles.input}
                      value={drawerDraft.topic || ''}
                      onChange={(e) => setDrawerDraft((prev) => ({ ...prev, topic: e.target.value }))}
                      placeholder="Es. Lifestyle, Destinazioni…"
                    />
                    <datalist id="editorial-topic-presets">
                      {TOPIC_PRESETS.map((t) => <option key={t} value={t} />)}
                    </datalist>
                  </div>
                  <div className={styles.field}>
                    <label>Obiettivo</label>
                    <select
                      className={styles.input}
                      value={drawerDraft.objective || ''}
                      onChange={(e) => setDrawerDraft((prev) => ({ ...prev, objective: e.target.value }))}
                    >
                      <option value="">— Nessuno —</option>
                      {OBJECTIVE_OPTIONS.filter(Boolean).map((o) => <option key={o} value={o}>{o}</option>)}
                    </select>
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Link Drive / Materiali (foto, video, Canva)</label>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <input
                      className={styles.input}
                      value={drawerDraft.driveUrl || ''}
                      onChange={(e) => setDrawerDraft((prev) => ({ ...prev, driveUrl: e.target.value }))}
                      placeholder="https://drive.google.com/…"
                    />
                    {drawerDraft.driveUrl && (
                      <a
                        href={drawerDraft.driveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={styles.btn}
                        style={{ textDecoration: 'none' }}
                      >
                        <ExternalLink size={14} />
                      </a>
                    )}
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Stories abbinate (opzionale)</label>
                  <textarea
                    className={styles.textarea}
                    rows={2}
                    value={drawerDraft.storiesNote || ''}
                    onChange={(e) => setDrawerDraft((prev) => ({ ...prev, storiesNote: e.target.value }))}
                    placeholder="Es. Riproporre il post in formato stories con sondaggio…"
                  />
                </div>
              </div>

              {/* Copy & AI */}
              <div className={styles.sectionCard}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <span className={styles.sectionTitle}>✍️ Copy / Caption</span>
                  <div style={{ display: 'inline-flex', gap: 6 }}>
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ padding: '4px 8px', fontSize: 11.5 }}
                      onClick={handleAiGenerateDrawerCaption}
                      disabled={aiBusy}
                    >
                      <Sparkles size={12} /> {aiBusy ? 'AI…' : 'Genera bozza AI'}
                    </button>
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ padding: '4px 8px', fontSize: 11.5 }}
                      onClick={handleAiTranslateDrawer}
                      disabled={aiBusy || !drawerDraft.caption?.trim()}
                    >
                      <Languages size={12} /> Traduci EN
                    </button>
                  </div>
                </div>

                <div className={styles.field}>
                  <label>Testo principale (visibile al cliente)</label>
                  <textarea
                    className={styles.textarea}
                    rows={5}
                    value={drawerDraft.caption || ''}
                    onChange={(e) => setDrawerDraft((prev) => ({ ...prev, caption: e.target.value }))}
                    placeholder="Scrivi il copy del post (o un brief e clicca 'Genera bozza AI')…"
                  />
                </div>

                {(feed.bilingual || drawerDraft.captionEn) && (
                  <div className={styles.field}>
                    <label>English Copy</label>
                    <textarea
                      className={styles.textarea}
                      rows={4}
                      value={drawerDraft.captionEn || ''}
                      onChange={(e) => setDrawerDraft((prev) => ({ ...prev, captionEn: e.target.value }))}
                      placeholder="English version…"
                    />
                  </div>
                )}
              </div>

              {/* Note Interne & Approvazione Cliente */}
              <div className={styles.sectionCard}>
                <div className={styles.sectionTitle}>💬 Note &amp; Approvazione Cliente</div>
                <div className={styles.field}>
                  <label>Note interne del team (NON visibili al cliente)</label>
                  <textarea
                    className={styles.textarea}
                    rows={2}
                    value={drawerDraft.internalNote || ''}
                    onChange={(e) => setDrawerDraft((prev) => ({ ...prev, internalNote: e.target.value }))}
                    placeholder="Appunti interni per grafici, copywriter o social media manager…"
                  />
                </div>

                {/* Stato Lettura & Assegnazione Nota/Modifica Cliente */}
                <div
                  style={{
                    padding: '10px 12px',
                    borderRadius: 9,
                    background: drawerDraft.clientNoteUnread ? 'rgba(239, 68, 68, 0.1)' : 'var(--bg-secondary)',
                    border: drawerDraft.clientNoteUnread ? '1px solid rgba(239, 68, 68, 0.4)' : '1px solid var(--border-color)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, color: drawerDraft.clientNoteUnread ? '#fca5a5' : 'var(--text-primary)' }}>
                      {drawerDraft.clientNoteUnread ? '🔴 Nota / modifica cliente DA LEGGERE' : '💬 Nota / modifica cliente'}
                    </span>
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ padding: '4px 9px', fontSize: 11.5 }}
                      onClick={() => {
                        const nextUnread = !drawerDraft.clientNoteUnread;
                        setDrawerDraft((prev) => ({ ...prev, clientNoteUnread: nextUnread }));
                        patchPost(
                          editingPostId,
                          { clientNoteUnread: nextUnread },
                          nextUnread ? 'Segnata come da leggere 📩' : 'Segnata come letta ✓'
                        );
                      }}
                    >
                      {drawerDraft.clientNoteUnread ? '✓ Segna come letta' : '📩 Segna come da leggere'}
                    </button>
                  </div>

                  {drawerDraft.clientNoteUpdatedAt && (
                    <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>
                      Aggiornata dal cliente il {formatItalianDateTime(drawerDraft.clientNoteUpdatedAt)}
                    </div>
                  )}

                  <textarea
                    className={styles.textarea}
                    rows={2}
                    value={drawerDraft.clientNote || ''}
                    onChange={(e) => setDrawerDraft((prev) => ({ ...prev, clientNote: e.target.value }))}
                    placeholder="Eventuali richieste o note scritte dal cliente dal portale…"
                  />

                  <div className={styles.field}>
                    <label>👤 Assegna questa nota / modifica a un collaboratore (invia notifica + appare in &ldquo;La Mia Giornata&rdquo;)</label>
                    <select
                      className={styles.input}
                      value={drawerDraft.noteAssigneeId || ''}
                      onChange={(e) => {
                        const nextUid = e.target.value || null;
                        const assignedUser = members.find((m) => m.id === nextUid) || null;
                        setDrawerDraft((prev) => ({
                          ...prev,
                          noteAssigneeId: nextUid,
                          noteAssignee: assignedUser ? { id: assignedUser.id, name: assignedUser.name, email: assignedUser.email } : null
                        }));
                        patchPost(
                          editingPostId,
                          { noteAssigneeId: nextUid },
                          assignedUser ? `Nota assegnata a ${assignedUser.name} (notifica inviata)` : 'Assegnazione rimossa'
                        );
                      }}
                    >
                      <option value="">— Nessun collaboratore assegnato —</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>{m.name}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {drawerDraft.approvalLocked && (
                  <div style={{ padding: '10px 12px', borderRadius: 8, background: 'rgba(16, 185, 129, 0.14)', border: '1px solid rgba(16, 185, 129, 0.4)', fontSize: 12 }}>
                    <div style={{ fontWeight: 700, color: '#34d399', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                      <span>✓ Approvato dal cliente {drawerDraft.approvedAt ? `il ${formatItalianDateTime(drawerDraft.approvedAt)}` : ''}</span>
                      <button
                        type="button"
                        className={styles.btn}
                        style={{ padding: '3px 8px', fontSize: 11 }}
                        onClick={() => {
                          if (window.confirm('Sbloccare questo contenuto per consentire una nuova revisione del cliente?')) {
                            patchPost(editingPostId, { unlockApproval: true, approvalStatus: 'PENDING' }, 'Contenuto riaperto per revisione');
                          }
                        }}
                      >
                        <Unlock size={11} /> Sblocca
                      </button>
                    </div>
                    {drawerDraft.approvedBy && <div style={{ color: 'var(--text-secondary)', marginTop: 2 }}>Referente: {drawerDraft.approvedBy}</div>}
                  </div>
                )}
              </div>
            </div>

            <div className={styles.drawerFooter}>
              <button
                type="button"
                className={styles.btn}
                style={{ color: '#f87171', borderColor: 'rgba(248,113,113,0.35)' }}
                onClick={() => handleDeletePost(editingPostId)}
              >
                <Trash2 size={14} /> Elimina
              </button>
              <div style={{ display: 'inline-flex', gap: 8 }}>
                <button type="button" className={styles.btn} onClick={() => setEditingPostId(null)}>
                  Chiudi
                </button>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPrimary}`}
                  onClick={handleSaveDrawer}
                  disabled={savingDrawer}
                >
                  {savingDrawer ? 'Salvataggio…' : 'Salva Modifiche'}
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Sheet Import Modal */}
      {showImportModal && feed && (
        <InstagramSheetImportModal
          feed={feed}
          onClose={() => setShowImportModal(false)}
          onImported={(data) => {
            if (data?.feed) {
              setFeed(data.feed);
              refreshSummaries();
              showToast(`Importati ${data.createdCount || 0} contenuti nel Piano Editoriale!`);
            }
          }}
        />
      )}

      {/* Quick Share & Brand Modal */}
      {showShareModal && feed && (
        <div className={styles.modalBackdrop} onClick={() => setShowShareModal(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>🔗 Link Approvazione — {feed.clientName}</h3>
              <button type="button" className={styles.iconBtn} onClick={() => setShowShareModal(false)}>
                <X size={16} />
              </button>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: 'var(--bg-primary)', border: '1px solid var(--border-color)', marginBottom: 12 }}>
              <div>
                <div style={{ fontWeight: 700, fontSize: 13 }}>Brand pagina cliente</div>
                <div style={{ fontSize: 11.5, color: 'var(--text-secondary)' }}>Impostato automaticamente sull&apos;agenzia del cliente</div>
              </div>
              <span
                className={`${styles.brandBtn} ${(feed.agencyBrand || activeAgency) === 'Daphlab' ? styles.brandBtnDaph : styles.brandBtnShiny}`}
                style={{ cursor: 'default' }}
              >
                {feed.agencyBrand || activeAgency}
              </span>
            </div>

            <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
              <input className={styles.input} readOnly value={publicShareUrl} onFocus={(e) => e.target.select()} />
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPrimary}`}
                onClick={() => {
                  navigator.clipboard?.writeText(publicShareUrl);
                  showToast('Link copiato!');
                }}
              >
                <Copy size={14} /> Copia
              </button>
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <a
                href={publicShareUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.btn}
                style={{ textDecoration: 'none' }}
              >
                <ExternalLink size={14} /> Apri Pagina Cliente ({feed.agencyBrand || 'ShinyUp'})
              </a>
              <button type="button" className={styles.btn} onClick={() => setShowShareModal(false)}>
                Chiudi
              </button>
            </div>
          </div>
        </div>
      )}

      {toastMsg && <div className={styles.toast}>{toastMsg}</div>}
    </div>
  );
}
