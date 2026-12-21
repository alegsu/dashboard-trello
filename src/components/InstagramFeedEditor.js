'use client';

import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import {
  Sun, Moon, Share2, Copy, Upload, Settings2, Check, X, Trash2,
  ChevronLeft, ChevronRight, Volume2, VolumeX, Play, Sparkles,
  ExternalLink, RefreshCw, Calendar, MessageSquare, CheckCircle2,
  AlertCircle, Clock, Plus, Image as ImageIcon, Film, Link2, Languages, FileSpreadsheet,
  Lock, Unlock, ShieldCheck
} from 'lucide-react';
import styles from './InstagramFeedView.module.css';
import { resizeImageToBlob, extractVideoPosterBlobs, uploadIgMedia } from '@/utils/igMediaClient';
import { formatItalianDateTime } from '@/utils/igFeed';
import InstagramSheetImportModal from './InstagramSheetImportModal';

const HIGHLIGHT_ICONS = {
  sparkles: {
    label: 'Dettagli',
    svg: '<circle cx="12" cy="12" r="2"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/>'
  },
  bed: {
    label: 'Camere / Spazi',
    svg: '<path d="M3.5 18.5v-8h17v8M3.5 15h17M3.5 18.5v1.5M20.5 18.5v1.5M6 10.5V8.3c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1v2.2M12.5 10.5V8.3c0-.6.4-1 1-1H17c.6 0 1 .4 1 1v2.2"/>'
  },
  coffee: {
    label: 'Food & Drink',
    svg: '<path d="M5.5 10h11v3.5a5 5 0 0 1-5 5h-1a5 5 0 0 1-5-5zM16.5 11h1.3a2 2 0 0 1 0 4h-1.6M3.5 20.5h16M9.5 3.5c-.9 1.2.9 2.3 0 3.6M13 3.5c-.9 1.2.9 2.3 0 3.6"/>'
  },
  leaf: {
    label: 'Natura / Relax',
    svg: '<path d="M5 19.5C5 11 10 5.5 19.5 4.5 19.5 14 13.5 19.5 5 19.5zM5 19.5l9-9M9.5 15l-.3-3.6M12 12.5l3.4.2"/>'
  },
  art: {
    label: 'Arte & Design',
    svg: '<rect x="3.5" y="5" width="17" height="14"/><path d="M6.5 12 9 9.5l2.5 2.5L9 14.5zM10.5 12.5 13 10l2.5 2.5L13 15zM14.5 11.5 16.5 9.5l1.5 1.5-1.5 1.5"/>'
  },
  location: {
    label: 'Territorio',
    svg: '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.2"/>'
  },
  star: {
    label: 'Recensioni',
    svg: '<polygon points="12 3 14.9 8.8 21.3 9.7 16.6 14.2 17.7 20.6 12 17.6 6.3 20.6 7.4 14.2 2.7 9.7 9.1 8.8 12 3"/>'
  },
  bag: {
    label: 'Prodotti / Shop',
    svg: '<path d="M6 8h12l1 12H5L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>'
  },
  camera: {
    label: 'Shooting / Eventi',
    svg: '<path d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3"/>'
  }
};

const APPROVAL_META = {
  DRAFT: { label: 'Bozza', short: 'Bozza', color: '#737373' },
  PENDING: { label: 'In approvazione', short: 'In attesa', color: '#3b82f6' },
  APPROVED: { label: 'Approvato', short: 'OK', color: '#10b981' },
  CHANGES: { label: 'Da modificare', short: 'Modifiche', color: '#f59e0b' }
};

function kbClassFor(id) {
  let hash = 0;
  for (let i = 0; i < id.length; i++) hash = (hash * 31 + id.charCodeAt(i)) | 0;
  const idx = (Math.abs(hash) % 4) + 1;
  return styles[`kb${idx}`];
}

function countHashtags(text) {
  return (String(text || '').match(/#[\p{L}\p{N}_]+/gu) || []).length;
}

export default function InstagramFeedEditor({
  mode = 'agency', // 'agency' | 'public'
  clients = [],
  members = [],
  currentUser = null,
  activeAgency = 'ShinyUp',
  initialClientId = '',
  initialFeed = null,
  shareToken = null,
  onNotesCountChanged
}) {
  const isAgency = mode === 'agency';

  // Client list & summaries (agency only)
  const [feedSummaries, setFeedSummaries] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState(() => {
    if (!isAgency) return initialFeed?.clientId || '';
    if (initialClientId) return initialClientId;
    return '';
  });

  // Active Feed state
  const [feed, setFeed] = useState(initialFeed);
  const [loadingFeed, setLoadingFeed] = useState(false);
  const [theme, setTheme] = useState('light');
  const [tab, setTab] = useState('post'); // 'post' | 'reels' | 'tag'
  const [saveStatus, setSaveStatus] = useState('Pronto');
  const [toastMsg, setToastMsg] = useState('');

  // Drawer state
  const [openPostId, setOpenPostId] = useState(null);
  const [isPaused, setIsPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [videoLoading, setVideoLoading] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [trState, setTrState] = useState({ lang: '', text: '', kind: '' });

  // Modals
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showShareModal, setShowShareModal] = useState(false);
  const [showSheetImportModal, setShowSheetImportModal] = useState(false);
  const [profileDraft, setProfileDraft] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  // Story Highlights Editor & Viewer
  const [editingHighlight, setEditingHighlight] = useState(null);
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [uploadingHlMedia, setUploadingHlMedia] = useState(false);
  const [storyViewer, setStoryViewer] = useState(null); // { highlight, slideIndex }

  // Upload state
  const [uploading, setUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState('');
  const [isFileDropOver, setIsFileDropOver] = useState(false);
  const fileInputRef = useRef(null);
  const replaceMediaInputRef = useRef(null);
  const avatarInputRef = useRef(null);

  // Video cache & refs
  const videoRef = useRef(null);
  const videoCacheRef = useRef({});
  const videoPrefetchRef = useRef({});

  // Debounce save refs
  const saveTimersRef = useRef({});
  const pendingPayloadRef = useRef({});
  const editedLangRef = useRef({});

  // Drag & drop reorder state
  const gridRef = useRef(null);
  const dragRef = useRef(null);
  const [draggingId, setDraggingId] = useState(null);
  const justDraggedRef = useRef(false);

  // Permissions derived from mode + shareMode
  const canEditStructure = isAgency; // upload, delete, profile, share settings
  const canEditCopy = isAgency || feed?.shareMode === 'COLLAB';
  const canReorder = isAgency || feed?.shareMode === 'COLLAB';
  const canApprove = isAgency || feed?.shareMode === 'APPROVE' || feed?.shareMode === 'COLLAB';

  const showToast = useCallback((msg) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? '' : prev));
    }, 2200);
  }, []);

  // Sync external initialClientId changes
  useEffect(() => {
    if (isAgency && initialClientId) {
      setSelectedClientId(initialClientId);
    }
  }, [isAgency, initialClientId]);

  // Active clients sorted alphabetically (configured IG clients first!)
  const activeClients = useMemo(() => {
    const visible = (clients || []).filter(c => c.status !== 'NASCOSTO' && c.status !== 'OBSOLETO');
    const summaryMap = new Map(feedSummaries.map(s => [s.clientId, s]));
    return [...visible].sort((a, b) => {
      const aHas = (summaryMap.get(a.id)?.postsCount || 0) > 0 ? 1 : 0;
      const bHas = (summaryMap.get(b.id)?.postsCount || 0) > 0 ? 1 : 0;
      if (aHas !== bHas) return bHas - aHas;
      return a.name.localeCompare(b.name);
    });
  }, [clients, feedSummaries]);

  // Fetch summaries of configured feeds in agency mode (isolated by activeAgency)
  const refreshSummaries = useCallback(async () => {
    if (!isAgency) return;
    try {
      const res = await fetch(`/api/ig-feed?brand=${encodeURIComponent(activeAgency)}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        setFeedSummaries(Array.isArray(data) ? data : []);
        if (!selectedClientId && !initialClientId) {
          if (data.length > 0 && clients.some(c => c.id === data[0].clientId)) {
            setSelectedClientId(data[0].clientId);
          } else if (clients.length > 0) {
            const firstActive = clients.find(c => c.status !== 'NASCOSTO' && c.status !== 'OBSOLETO') || clients[0];
            if (firstActive) setSelectedClientId(firstActive.id);
          }
        }
      }
    } catch (e) {
      console.error(e);
    }
  }, [isAgency, activeAgency, selectedClientId, initialClientId, clients]);

  useEffect(() => {
    refreshSummaries();
  }, [refreshSummaries]);

  // Fetch selected client's feed in agency mode
  useEffect(() => {
    if (!isAgency || !selectedClientId) return;
    let cancelled = false;
    setLoadingFeed(true);
    setOpenPostId(null);
    fetch(`/api/ig-feed/${selectedClientId}`, { cache: 'no-store' })
      .then(r => r.json())
      .then(data => {
        if (!cancelled && data && !data.error) {
          setFeed(data);
          setSaveStatus('Pronto');
        }
      })
      .catch(err => console.error(err))
      .finally(() => {
        if (!cancelled) setLoadingFeed(false);
      });
    return () => { cancelled = true; };
  }, [isAgency, selectedClientId]);

  // Compute filtered list for current tab
  const posts = feed?.posts || [];
  const gridPosts = useMemo(() => posts.filter(p => p.showInGrid !== false), [posts]);
  const reelPosts = useMemo(() => posts.filter(p => p.type === 'reel'), [posts]);
  const currentList = tab === 'reels' ? reelPosts : gridPosts;

  const openPost = useMemo(() => {
    if (!openPostId) return null;
    return posts.find(p => p.id === openPostId) || null;
  }, [posts, openPostId]);

  const openIndexInList = useMemo(() => {
    if (!openPost) return -1;
    return currentList.findIndex(p => p.id === openPost.id);
  }, [currentList, openPost]);

  // Feed stats summary
  const approvalStats = useMemo(() => {
    let approved = 0, changes = 0, pending = 0;
    posts.forEach(p => {
      if (p.approvalStatus === 'APPROVED') approved++;
      else if (p.approvalStatus === 'CHANGES') changes++;
      else if (p.approvalStatus === 'PENDING') pending++;
    });
    return { approved, changes, pending };
  }, [posts]);

  // Prefetch video blob for smooth Safari/Chrome playback
  const prefetchVideo = useCallback(async (post) => {
    if (!post || !post.isVideo || !post.mediaSrc) return null;
    if (videoCacheRef.current[post.id]) return videoCacheRef.current[post.id];
    if (videoPrefetchRef.current[post.id]) return videoPrefetchRef.current[post.id];

    const promise = fetch(post.mediaSrc)
      .then(r => (r.ok ? r.blob() : null))
      .then(blob => {
        if (blob) {
          const objUrl = URL.createObjectURL(blob);
          videoCacheRef.current[post.id] = objUrl;
          return objUrl;
        }
        return null;
      })
      .catch(() => null)
      .finally(() => {
        delete videoPrefetchRef.current[post.id];
      });

    videoPrefetchRef.current[post.id] = promise;
    return promise;
  }, []);

  // Load video when drawer opens a video reel
  useEffect(() => {
    setIsPaused(false);
    setVideoProgress(0);
    setTrState({ lang: '', text: '', kind: '' });

    if (!openPost || !openPost.isVideo) {
      setVideoLoading(false);
      return;
    }

    let cancelled = false;
    setVideoLoading(true);
    prefetchVideo(openPost).then((objUrl) => {
      if (cancelled) return;
      const v = videoRef.current;
      if (v && objUrl) {
        v.src = objUrl;
        v.muted = muted;
        v.play().catch(() => {});
      }
      setVideoLoading(false);
    });

    return () => { cancelled = true; };
  }, [openPost?.id, openPost?.isVideo, prefetchVideo]);

  // Track video progress smoothly
  useEffect(() => {
    if (!openPost || !openPost.isVideo) return;
    let rafId = 0;
    const tick = () => {
      const v = videoRef.current;
      if (v && v.duration && !isNaN(v.duration)) {
        setVideoProgress(v.currentTime / v.duration);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [openPost?.id, openPost?.isVideo]);

  // Persist post patch to server
  const commitPostPatch = useCallback(async (postId, immediatePatch = null) => {
    if (saveTimersRef.current[postId]) {
      clearTimeout(saveTimersRef.current[postId]);
      delete saveTimersRef.current[postId];
    }
    const payload = {
      ...(pendingPayloadRef.current[postId] || {}),
      ...(immediatePatch || {})
    };
    delete pendingPayloadRef.current[postId];
    if (Object.keys(payload).length === 0) return;

    setSaveStatus('Salvataggio…');
    try {
      const endpoint = isAgency
        ? `/api/ig-feed/posts/${postId}`
        : `/api/ig-feed/public/${shareToken}/posts/${postId}`;

      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...payload,
          ...(isAgency && currentUser?.id ? { authorId: currentUser.id } : {})
        })
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        setSaveStatus(err.error || 'Errore salvataggio');
        return;
      }
      const data = await res.json().catch(() => null);
      if (data?.post) {
        setFeed((prev) => {
          if (!prev) return prev;
          return {
            ...prev,
            posts: prev.posts.map((p) =>
              p.id === postId
                ? {
                    ...p,
                    approvalStatus: data.post.approvalStatus,
                    approvalLocked: data.post.approvalLocked,
                    approvedAt: data.post.approvedAt,
                    approvedBy: data.post.approvedBy,
                    approvalLog: data.post.approvalLog,
                    publishStatus: data.post.publishStatus,
                    clientNoteUnread: data.post.clientNoteUnread,
                    clientNoteUpdatedAt: data.post.clientNoteUpdatedAt,
                    noteAssigneeId: data.post.noteAssigneeId,
                    noteAssignee: data.post.noteAssignee
                  }
                : p
            )
          };
        });
        if (payload.clientNoteUnread !== undefined || payload.noteAssigneeId !== undefined) {
          onNotesCountChanged?.();
        }
      }
      setSaveStatus('Salvato ✓');
    } catch {
      setSaveStatus('Non salvato: riprova');
    }
  }, [isAgency, shareToken]);

  // Update post optimistically + schedule debounced save
  const updatePostLocal = useCallback((postId, patch, { immediate = false } = {}) => {
    setFeed(prev => {
      if (!prev) return prev;
      return {
        ...prev,
        posts: prev.posts.map(p => (p.id === postId ? { ...p, ...patch } : p))
      };
    });

    pendingPayloadRef.current[postId] = {
      ...(pendingPayloadRef.current[postId] || {}),
      ...patch
    };

    if (immediate) {
      commitPostPatch(postId);
    } else {
      setSaveStatus('Modifiche da salvare…');
      if (saveTimersRef.current[postId]) clearTimeout(saveTimersRef.current[postId]);
      saveTimersRef.current[postId] = setTimeout(() => {
        commitPostPatch(postId);
      }, 750);
    }
  }, [commitPostPatch]);

  // AI Translation (IT <-> EN)
  const triggerTranslate = useCallback(async (postId, fromLang, sourceText) => {
    if (!feed?.bilingual || !canEditCopy || !sourceText?.trim()) return;
    const toLang = fromLang === 'it' ? 'en' : 'it';
    setTrState({ lang: toLang, text: 'Traduzione AI in corso…', kind: 'busy' });

    try {
      const endpoint = isAgency
        ? '/api/ig-feed/translate'
        : `/api/ig-feed/public/${shareToken}/translate`;

      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          text: sourceText,
          from: fromLang,
          feedId: feed.id
        })
      });
      const data = await res.json();
      if (!res.ok || !data.translated) {
        setTrState({ lang: toLang, text: data.error || 'Traduzione non riuscita', kind: 'err' });
        return;
      }
      const field = toLang === 'en' ? 'captionEn' : 'caption';
      updatePostLocal(postId, { [field]: data.translated }, { immediate: true });
      setTrState({ lang: toLang, text: 'Aggiornato con AI ✓', kind: 'ok' });
    } catch {
      setTrState({ lang: toLang, text: 'Errore traduzione', kind: 'err' });
    }
  }, [feed?.bilingual, feed?.id, canEditCopy, isAgency, shareToken, updatePostLocal]);

  // Persist new post order
  const persistOrder = useCallback(async (newPostsArray) => {
    const orderedIds = newPostsArray.map(p => p.id);
    setFeed(prev => (prev ? { ...prev, posts: newPostsArray } : prev));
    setSaveStatus('Salvataggio ordine…');
    try {
      const endpoint = isAgency
        ? `/api/ig-feed/${feed.clientId}/posts/reorder`
        : `/api/ig-feed/public/${shareToken}/reorder`;
      const res = await fetch(endpoint, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderedIds })
      });
      if (res.ok) setSaveStatus('Ordine salvato ✓');
      else setSaveStatus('Errore salvataggio ordine');
    } catch {
      setSaveStatus('Errore salvataggio ordine');
    }
  }, [isAgency, feed?.clientId, shareToken]);

  // Shift post left/right from drawer
  const shiftOpenPost = useCallback((delta) => {
    if (!openPost || !canReorder || tab !== 'post') return;
    const gIds = gridPosts.map(p => p.id);
    const k = gIds.indexOf(openPost.id);
    const j = k + delta;
    if (k < 0 || j < 0 || j >= gIds.length) return;
    [gIds[k], gIds[j]] = [gIds[j], gIds[k]];
    const byId = new Map(posts.map(p => [p.id, p]));
    const reordered = gIds.map(id => byId.get(id)).concat(posts.filter(p => !gIds.includes(p.id)));
    persistOrder(reordered);
  }, [openPost, canReorder, tab, gridPosts, posts, persistOrder]);

  // Navigate prev/next in drawer
  const stepDrawer = useCallback((delta) => {
    if (!openPost) return;
    commitPostPatch(openPost.id);
    const idx = currentList.findIndex(p => p.id === openPost.id);
    const target = currentList[idx + delta];
    if (target) setOpenPostId(target.id);
  }, [openPost, currentList, commitPostPatch]);

  const closeDrawer = useCallback(() => {
    if (openPost) commitPostPatch(openPost.id);
    setOpenPostId(null);
  }, [openPost, commitPostPatch]);

  // Keyboard shortcuts when drawer is open
  useEffect(() => {
    if (!openPostId) return;
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
      const typing = /TEXTAREA|INPUT/.test(document.activeElement?.tagName || '');
      if (!typing && e.key === 'ArrowLeft') stepDrawer(-1);
      if (!typing && e.key === 'ArrowRight') stepDrawer(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [openPostId, closeDrawer, stepDrawer]);

  // Pointer Drag & Drop for Grid Reordering (Mouse + Touch long-press!)
  const handleTilePointerDown = (e, post) => {
    if (!canReorder || tab !== 'post' || e.button > 0) return;
    const tileEl = e.currentTarget;
    dragRef.current = {
      postId: post.id,
      tileEl,
      startX: e.clientX,
      startY: e.clientY,
      pointerId: e.pointerId,
      isTouch: e.pointerType !== 'mouse',
      active: false,
      ghost: null,
      dx: 0,
      dy: 0,
      timer: null,
      latestOrderIds: gridPosts.map(p => p.id)
    };

    if (dragRef.current.isTouch) {
      dragRef.current.timer = setTimeout(() => {
        if (dragRef.current && !dragRef.current.active) {
          activateDrag();
        }
      }, 260);
    }
  };

  const activateDrag = useCallback(() => {
    const d = dragRef.current;
    if (!d || d.active) return;
    const rect = d.tileEl.getBoundingClientRect();
    const ghost = document.createElement('div');
    ghost.className = styles.ghost;
    ghost.style.width = `${rect.width}px`;
    ghost.style.height = `${rect.height}px`;
    const imgSrc = d.tileEl.querySelector('img')?.src;
    if (imgSrc) {
      const im = document.createElement('img');
      im.src = imgSrc;
      ghost.appendChild(im);
    }
    document.body.appendChild(ghost);
    d.ghost = ghost;
    d.dx = d.startX - rect.left;
    d.dy = d.startY - rect.top;
    d.active = true;
    ghost.style.left = `${d.startX - d.dx}px`;
    ghost.style.top = `${d.startY - d.dy}px`;
    setDraggingId(d.postId);
    try { navigator.vibrate?.(10); } catch {}
  }, []);

  useEffect(() => {
    const onPointerMove = (e) => {
      const d = dragRef.current;
      if (!d || e.pointerId !== d.pointerId) return;

      if (!d.active) {
        const dist = Math.hypot(e.clientX - d.startX, e.clientY - d.startY);
        if (d.isTouch) {
          if (dist > 10) {
            clearTimeout(d.timer);
            dragRef.current = null;
          }
          return;
        }
        if (dist < 6) return;
        activateDrag();
      }

      e.preventDefault();
      if (d.ghost) {
        d.ghost.style.left = `${e.clientX - d.dx}px`;
        d.ghost.style.top = `${e.clientY - d.dy}px`;
      }

      const el = document.elementFromPoint(e.clientX, e.clientY);
      const targetTile = el?.closest?.('[data-ig-tile-id]');
      if (targetTile && gridRef.current?.contains(targetTile)) {
        const targetId = targetTile.getAttribute('data-ig-tile-id');
        if (targetId && targetId !== d.postId) {
          setFeed(prev => {
            if (!prev) return prev;
            const visible = prev.posts.filter(p => p.showInGrid !== false);
            const hidden = prev.posts.filter(p => p.showInGrid === false);
            const a = visible.findIndex(p => p.id === d.postId);
            const b = visible.findIndex(p => p.id === targetId);
            if (a < 0 || b < 0 || a === b) return prev;
            const nextVisible = [...visible];
            const [moved] = nextVisible.splice(a, 1);
            nextVisible.splice(b, 0, moved);
            const combined = [...nextVisible, ...hidden];
            d.latestOrderIds = combined.map(p => p.id);
            return { ...prev, posts: combined };
          });
        }
      }
    };

    const endDrag = (cancel) => {
      const d = dragRef.current;
      if (!d) return;
      clearTimeout(d.timer);
      if (d.active) {
        d.ghost?.remove();
        setDraggingId(null);
        justDraggedRef.current = true;
        setTimeout(() => { justDraggedRef.current = false; }, 80);
        if (!cancel && d.latestOrderIds?.length) {
          setFeed(prev => {
            if (!prev) return prev;
            persistOrder(prev.posts);
            return prev;
          });
        }
      }
      dragRef.current = null;
    };

    const onPointerUp = (e) => {
      if (dragRef.current && e.pointerId === dragRef.current.pointerId) endDrag(false);
    };
    const onPointerCancel = (e) => {
      if (dragRef.current && e.pointerId === dragRef.current.pointerId) endDrag(true);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: false });
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    };
  }, [activateDrag, persistOrder]);

  // Multi-file Upload Handler (Photos & Video Reels)
  const handleFilesUpload = async (fileList) => {
    if (!isAgency || !feed || !fileList || fileList.length === 0) return;
    const files = Array.from(fileList).filter(f => f.type.startsWith('image/') || f.type.startsWith('video/'));
    if (files.length === 0) {
      showToast('Seleziona immagini (JPG, PNG, WebP) o video (MP4, MOV)');
      return;
    }

    setUploading(true);
    const createdPayloads = [];
    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const isVideo = file.type.startsWith('video/');
        setUploadProgressText(`Caricamento ${i + 1}/${files.length}: ${file.name}…`);

        if (isVideo) {
          const { posterBlob, thumbBlob } = await extractVideoPosterBlobs(file);
          const [mediaRes, posterRes, thumbRes] = await Promise.all([
            uploadIgMedia(file, file.name, `${feed.clientId}/vid`, (pct) => {
              setUploadProgressText(`Caricamento video ${i + 1}/${files.length} (${pct}%)…`);
            }),
            posterBlob ? uploadIgMedia(posterBlob, `${file.name}_poster.jpg`, `${feed.clientId}/poster`) : Promise.resolve(null),
            thumbBlob ? uploadIgMedia(thumbBlob, `${file.name}_thumb.jpg`, `${feed.clientId}/thumb`) : Promise.resolve(null)
          ]);
          createdPayloads.push({
            type: 'reel',
            showInGrid: true,
            mediaUrl: mediaRes.url,
            posterUrl: posterRes?.url || null,
            thumbUrl: thumbRes?.url || posterRes?.url || null,
            mediaMime: file.type || 'video/mp4',
            approvalStatus: 'DRAFT'
          });
        } else {
          const [fullBlob, thumbBlob] = await Promise.all([
            resizeImageToBlob(file, 1440, 0.86),
            resizeImageToBlob(file, 480, 0.78)
          ]);
          const baseName = file.name.replace(/\.[^.]+$/, '');
          const [fullRes, thumbRes] = await Promise.all([
            uploadIgMedia(fullBlob, `${baseName}.jpg`, `${feed.clientId}/img`),
            uploadIgMedia(thumbBlob, `${baseName}_t.jpg`, `${feed.clientId}/thumb`)
          ]);
          createdPayloads.push({
            type: 'post',
            showInGrid: true,
            mediaUrl: fullRes.url,
            thumbUrl: thumbRes.url,
            mediaMime: 'image/jpeg',
            approvalStatus: 'DRAFT'
          });
        }
      }

      if (createdPayloads.length > 0) {
        setUploadProgressText('Salvataggio nel feed…');
        const res = await fetch(`/api/ig-feed/${feed.clientId}/posts`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ posts: createdPayloads })
        });
        const data = await res.json();
        if (res.ok && data.feed) {
          setFeed(data.feed);
          refreshSummaries();
          showToast(`✅ ${createdPayloads.length} ${createdPayloads.length === 1 ? 'contenuto aggiunto' : 'contenuti aggiunti'} al feed!`);
        } else {
          showToast(data.error || 'Errore salvataggio contenuti');
        }
      }
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Errore caricamento file');
    } finally {
      setUploading(false);
      setUploadProgressText('');
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  // Replace media on existing open post
  const handleReplaceMedia = async (file) => {
    if (!isAgency || !openPost || !file) return;
    setSaveStatus('Aggiornamento media…');
    try {
      const isVideo = file.type.startsWith('video/');
      if (isVideo) {
        const { posterBlob, thumbBlob } = await extractVideoPosterBlobs(file);
        const [mediaRes, posterRes, thumbRes] = await Promise.all([
          uploadIgMedia(file, file.name, `${feed.clientId}/vid`),
          posterBlob ? uploadIgMedia(posterBlob, `${file.name}_poster.jpg`, `${feed.clientId}/poster`) : Promise.resolve(null),
          thumbBlob ? uploadIgMedia(thumbBlob, `${file.name}_thumb.jpg`, `${feed.clientId}/thumb`) : Promise.resolve(null)
        ]);
        const res = await fetch(`/api/ig-feed/posts/${openPost.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'reel',
            mediaUrl: mediaRes.url,
            posterUrl: posterRes?.url || null,
            thumbUrl: thumbRes?.url || posterRes?.url || null,
            mediaMime: file.type || 'video/mp4'
          })
        });
        const data = await res.json();
        if (res.ok && data.post) {
          delete videoCacheRef.current[openPost.id];
          setFeed(prev => ({ ...prev, posts: prev.posts.map(p => p.id === openPost.id ? data.post : p) }));
          showToast('Video sostituito ✓');
        }
      } else {
        const [fullBlob, thumbBlob] = await Promise.all([
          resizeImageToBlob(file, 1440, 0.86),
          resizeImageToBlob(file, 480, 0.78)
        ]);
        const baseName = file.name.replace(/\.[^.]+$/, '');
        const [fullRes, thumbRes] = await Promise.all([
          uploadIgMedia(fullBlob, `${baseName}.jpg`, `${feed.clientId}/img`),
          uploadIgMedia(thumbBlob, `${baseName}_t.jpg`, `${feed.clientId}/thumb`)
        ]);
        const res = await fetch(`/api/ig-feed/posts/${openPost.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            mediaUrl: fullRes.url,
            thumbUrl: thumbRes.url,
            posterUrl: null,
            mediaMime: 'image/jpeg'
          })
        });
        const data = await res.json();
        if (res.ok && data.post) {
          setFeed(prev => ({ ...prev, posts: prev.posts.map(p => p.id === openPost.id ? data.post : p) }));
          showToast('Immagine sostituita ✓');
        }
      }
      setSaveStatus('Salvato ✓');
    } catch (e) {
      showToast(e.message || 'Errore sostituzione media');
      setSaveStatus('Errore');
    } finally {
      if (replaceMediaInputRef.current) replaceMediaInputRef.current.value = '';
    }
  };

  // Delete open post
  const handleDeletePost = async () => {
    if (!isAgency || !openPost) return;
    if (!window.confirm('Eliminare definitivamente questo post dal feed?')) return;
    const idToDelete = openPost.id;
    try {
      const res = await fetch(`/api/ig-feed/posts/${idToDelete}`, { method: 'DELETE' });
      if (res.ok) {
        setFeed(prev => ({ ...prev, posts: prev.posts.filter(p => p.id !== idToDelete) }));
        setOpenPostId(null);
        refreshSummaries();
        showToast('Post eliminato');
      }
    } catch {
      showToast('Errore eliminazione post');
    }
  };

  // Profile & Highlights modal handlers
  const openProfileEditor = () => {
    if (!feed) return;
    setProfileDraft({
      handle: feed.handle || '',
      displayName: feed.displayName || '',
      category: feed.category || '',
      bio: feed.bio || '',
      website: feed.website || '',
      followersCount: feed.followersCount || '0',
      followingCount: feed.followingCount || '0',
      bilingual: Boolean(feed.bilingual),
      aiTonePrompt: feed.aiTonePrompt || '',
      highlights: (feed.highlights || []).map(h => ({
        ...h,
        bgColor: h.bgColor || '#f2e8da',
        iconColor: h.iconColor || '#7a5a42',
        coverPreview: h.coverUrl || null,
        slides: (h.slides || []).map(s => ({ ...s }))
      })),
      newAvatarUrl: undefined,
      avatarPreview: feed.avatarSrc
    });
    setShowProfileModal(true);
  };

  // Upload custom cover photo for a highlight inside Profile Modal
  const handleProfileHlCoverUpload = async (idx, file) => {
    if (!file || !feed) return;
    try {
      setSaveStatus('Caricamento copertina…');
      const blob = await resizeImageToBlob(file, 400, 0.86);
      const uploaded = await uploadIgMedia(blob, `hl_cover_${Date.now()}.jpg`, `${feed.clientId}/hl`);
      const preview = URL.createObjectURL(blob);
      setProfileDraft(p => ({
        ...p,
        highlights: p.highlights.map((x, i) => (i === idx ? { ...x, coverUrl: uploaded.url, coverPreview: preview } : x))
      }));
      setSaveStatus('Salvato in bozza');
      showToast('Copertina caricata — clicca Salva Profilo');
    } catch (e) {
      showToast(e.message || 'Errore caricamento copertina');
    }
  };

  // Direct Highlight Editor (click on any highlight bubble or "+ In evidenza")
  const openHighlightEditor = (hl) => {
    setEditingHighlight({
      id: hl.id,
      label: hl.label || '',
      icon: hl.icon || 'sparkles',
      bgColor: hl.bgColor || '#f2e8da',
      iconColor: hl.iconColor || '#7a5a42',
      coverUrl: hl.coverUrl || null,
      coverPreview: hl.coverUrl || null,
      slides: (hl.slides || []).map(s => ({ ...s, previewUrl: s.imageUrl || null })),
      isNew: false
    });
  };

  const openNewHighlightEditor = () => {
    setEditingHighlight({
      id: `hl_${Date.now()}`,
      label: '',
      icon: 'sparkles',
      bgColor: '#e8eef5',
      iconColor: '#1f2937',
      coverUrl: null,
      coverPreview: null,
      slides: [],
      isNew: true
    });
  };

  const handleEditingHlCoverUpload = async (file) => {
    if (!file || !feed) return;
    setUploadingHlMedia(true);
    try {
      const blob = await resizeImageToBlob(file, 400, 0.86);
      const uploaded = await uploadIgMedia(blob, `hl_cover_${Date.now()}.jpg`, `${feed.clientId}/hl`);
      const preview = URL.createObjectURL(blob);
      setEditingHighlight(prev => prev ? ({ ...prev, coverUrl: uploaded.url, coverPreview: preview }) : prev);
      showToast('Immagine di copertina caricata ✓');
    } catch (e) {
      showToast(e.message || 'Errore caricamento copertina');
    } finally {
      setUploadingHlMedia(false);
    }
  };

  const handleEditingHlSlidesUpload = async (fileList) => {
    if (!fileList || !fileList.length || !feed) return;
    const files = Array.from(fileList).filter(f => f.type.startsWith('image/'));
    if (!files.length) return;
    setUploadingHlMedia(true);
    try {
      const added = [];
      for (const file of files) {
        const blob = await resizeImageToBlob(file, 1080, 0.85);
        const uploaded = await uploadIgMedia(blob, `hl_slide_${Date.now()}.jpg`, `${feed.clientId}/hl-slides`);
        const preview = URL.createObjectURL(blob);
        added.push({
          id: `sl_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          imageUrl: uploaded.url,
          previewUrl: preview,
          text: ''
        });
      }
      setEditingHighlight(prev => prev ? ({
        ...prev,
        slides: [...(prev.slides || []), ...added]
      }) : prev);
      showToast(`${added.length} ${added.length === 1 ? 'immagine aggiunta' : 'immagini aggiunte'} alla storia ✓`);
    } catch (e) {
      showToast(e.message || 'Errore caricamento immagini storia');
    } finally {
      setUploadingHlMedia(false);
    }
  };

  const saveEditingHighlight = async () => {
    if (!feed || !editingHighlight) return;
    const label = editingHighlight.label.trim() || 'In evidenza';
    setSavingHighlight(true);
    try {
      const cleanHl = {
        id: editingHighlight.id,
        label,
        icon: editingHighlight.icon || 'sparkles',
        bgColor: editingHighlight.bgColor || '#f2e8da',
        iconColor: editingHighlight.iconColor || '#7a5a42',
        coverUrl: editingHighlight.coverUrl || null,
        slides: (editingHighlight.slides || []).map(s => ({
          id: s.id,
          imageUrl: s.imageUrl || null,
          text: s.text || ''
        }))
      };
      const existingList = feed.highlights || [];
      const exists = existingList.some(h => h.id === cleanHl.id);
      const nextHighlights = exists
        ? existingList.map(h => (h.id === cleanHl.id ? cleanHl : h))
        : [...existingList, cleanHl];

      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ highlights: nextHighlights })
      });
      const data = await res.json();
      if (res.ok && data.id) {
        setFeed(data);
        setEditingHighlight(null);
        showToast('Storia in evidenza salvata ✓');
      } else {
        showToast(data.error || 'Errore salvataggio storia');
      }
    } catch {
      showToast('Errore salvataggio storia');
    } finally {
      setSavingHighlight(false);
    }
  };

  const deleteEditingHighlight = async () => {
    if (!feed || !editingHighlight) return;
    if (editingHighlight.isNew) {
      setEditingHighlight(null);
      return;
    }
    if (!window.confirm(`Eliminare la storia in evidenza "${editingHighlight.label}"?`)) return;
    setSavingHighlight(true);
    try {
      const nextHighlights = (feed.highlights || []).filter(h => h.id !== editingHighlight.id);
      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ highlights: nextHighlights })
      });
      const data = await res.json();
      if (res.ok && data.id) {
        setFeed(data);
        setEditingHighlight(null);
        showToast('Storia in evidenza eliminata');
      }
    } catch {
      showToast('Errore eliminazione');
    } finally {
      setSavingHighlight(false);
    }
  };

  const moveEditingHighlight = async (delta) => {
    if (!feed || !editingHighlight || editingHighlight.isNew) return;
    const list = [...(feed.highlights || [])];
    const idx = list.findIndex(h => h.id === editingHighlight.id);
    const target = idx + delta;
    if (idx < 0 || target < 0 || target >= list.length) return;
    [list[idx], list[target]] = [list[target], list[idx]];
    try {
      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ highlights: list })
      });
      const data = await res.json();
      if (res.ok && data.id) {
        setFeed(data);
        showToast('Ordine aggiornato ✓');
      }
    } catch {}
  };

  const handleAvatarFile = async (file) => {
    if (!file || !feed) return;
    try {
      const blob = await resizeImageToBlob(file, 400, 0.85);
      const uploaded = await uploadIgMedia(blob, 'avatar.jpg', `${feed.clientId}/avatar`);
      const preview = URL.createObjectURL(blob);
      setProfileDraft(prev => ({ ...prev, newAvatarUrl: uploaded.url, avatarPreview: preview }));
      showToast('Avatar caricato — clicca Salva Profilo');
    } catch (e) {
      showToast(e.message || 'Errore caricamento avatar');
    }
  };

  const handleQuickAvatarUpload = async (file) => {
    if (!file || !feed || !isAgency) return;
    try {
      setSaveStatus('Caricamento avatar…');
      const blob = await resizeImageToBlob(file, 400, 0.85);
      const uploaded = await uploadIgMedia(blob, 'avatar.jpg', `${feed.clientId}/avatar`);
      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ avatarUrl: uploaded.url })
      });
      const data = await res.json();
      if (res.ok && data.id) {
        setFeed(data);
        refreshSummaries();
        showToast('Foto profilo aggiornata ✓');
      }
      setSaveStatus('Salvato ✓');
    } catch (e) {
      showToast(e.message || 'Errore caricamento foto profilo');
      setSaveStatus('Errore');
    }
  };

  const saveProfileDraft = async () => {
    if (!feed || !profileDraft) return;
    setSavingProfile(true);
    try {
      const body = {
        handle: profileDraft.handle,
        displayName: profileDraft.displayName,
        category: profileDraft.category,
        bio: profileDraft.bio,
        website: profileDraft.website,
        followersCount: profileDraft.followersCount,
        followingCount: profileDraft.followingCount,
        bilingual: profileDraft.bilingual,
        aiTonePrompt: profileDraft.aiTonePrompt,
        highlights: profileDraft.highlights
      };
      if (profileDraft.newAvatarUrl !== undefined) {
        body.avatarUrl = profileDraft.newAvatarUrl;
      }
      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body)
      });
      const data = await res.json();
      if (res.ok && data.id) {
        setFeed(data);
        refreshSummaries();
        setShowProfileModal(false);
        showToast('Profilo Instagram salvato ✓');
      } else {
        showToast(data.error || 'Errore salvataggio profilo');
      }
    } catch {
      showToast('Errore salvataggio profilo');
    } finally {
      setSavingProfile(false);
    }
  };

  // Share settings update
  const updateShareSettings = async (patch) => {
    if (!feed || !isAgency) return;
    try {
      const res = await fetch(`/api/ig-feed/${feed.clientId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch)
      });
      const data = await res.json();
      if (res.ok && data.id) {
        setFeed(data);
        refreshSummaries();
        showToast('Impostazioni condivisione aggiornate ✓');
      }
    } catch {
      showToast('Errore aggiornamento condivisione');
    }
  };

  // Clipboard helpers
  const copyText = async (txt, msg = 'Copiato negli appunti!') => {
    try {
      await navigator.clipboard.writeText(txt);
      showToast(msg);
    } catch {
      showToast('Copia non consentita dal browser');
    }
  };

  const copyAllCaptions = () => {
    if (!posts.length) {
      showToast('Nessun post nel feed');
      return;
    }
    const text = posts
      .map((p, i) => {
        const header = `${p.type === 'reel' ? 'REEL' : 'POST'} ${i + 1}${p.scheduledDate ? ` · ${p.scheduledDate}` : ''}${p.location ? ` · ${p.location}` : ''}`;
        if (feed?.bilingual) {
          return `${header}\n\nIT\n${p.caption?.trim() || '(copy da scrivere)'}\n\nEN\n${p.captionEn?.trim() || '(copy EN da scrivere)'}`;
        }
        return `${header}\n\n${p.caption?.trim() || '(copy da scrivere)'}`;
      })
      .join('\n\n———\n\n');
    copyText(text, feed?.bilingual ? 'Tutti i copy copiati (IT + EN)!' : 'Tutti i copy copiati!');
  };

  const publicShareUrl = useMemo(() => {
    if (!feed?.shareToken) return '';
    if (typeof window === 'undefined') return `/feed/${feed.shareToken}`;
    return `${window.location.origin}/feed/${feed.shareToken}`;
  }, [feed?.shareToken]);

  const toggleMediaPlayPause = () => {
    if (!openPost || openPost.type !== 'reel') return;
    if (openPost.isVideo && videoRef.current) {
      if (videoRef.current.paused) {
        videoRef.current.play().catch(() => {});
        setIsPaused(false);
      } else {
        videoRef.current.pause();
        setIsPaused(true);
      }
    } else {
      setIsPaused(prev => !prev);
    }
  };

  const toggleMute = (e) => {
    e.stopPropagation();
    const next = !muted;
    setMuted(next);
    if (videoRef.current) {
      videoRef.current.muted = next;
      if (!next) videoRef.current.play().catch(() => {});
    }
  };

  const cleanWebsiteHref = (w) => {
    if (!w) return '';
    return /^https?:\/\//i.test(w) ? w : `https://${w}`;
  };

  const cleanWebsiteLabel = (w) => String(w || '').replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');

  return (
    <div
      className={`${styles.root} ${!isAgency ? styles.rootPublic : ''} ${draggingId ? styles.dragging : ''}`}
      data-theme={theme}
    >
      {/* Top Bar */}
      <div className={styles.bar}>
        {isAgency ? (
          <>
            <select
              className={styles.clientSelect}
              value={selectedClientId}
              onChange={(e) => setSelectedClientId(e.target.value)}
              title="Seleziona cliente"
            >
              <option value="">-- Seleziona Cliente --</option>
              {activeClients.map((c) => {
                const s = feedSummaries.find(x => x.clientId === c.id);
                const countLabel = s?.postsCount ? ` (${s.postsCount} post)` : '';
                return (
                  <option key={c.id} value={c.id}>
                    {s?.postsCount ? '📸 ' : ''}{c.name}{countLabel}
                  </option>
                );
              })}
            </select>

            {feed && (
              <>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPri}`}
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploading}
                >
                  <Upload size={14} />
                  <span>{uploading ? 'Caricamento…' : 'Carica Foto / Reel'}</span>
                </button>
                <button
                  type="button"
                  className={styles.btn}
                  onClick={() => setShowSheetImportModal(true)}
                  disabled={uploading}
                  title={feed.sourceSheetUrl ? 'Aggiorna o importa dal Google Sheet collegato / file Excel' : 'Compila automaticamente il feed da Google Sheet o file Excel (.xlsx)'}
                >
                  <FileSpreadsheet size={14} style={{ color: '#10b981' }} />
                  <span>{feed.sourceSheetUrl ? 'Sincronizza Sheet' : 'Importa da Sheet'}</span>
                </button>
                <button type="button" className={styles.btn} onClick={openProfileEditor}>
                  <Settings2 size={14} />
                  <span>Profilo & Bio</span>
                </button>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnSuccess}`}
                  onClick={() => setShowShareModal(true)}
                >
                  <Share2 size={14} />
                  <span>Condividi Cliente</span>
                </button>
                <button type="button" className={styles.btn} onClick={copyAllCaptions}>
                  <Copy size={14} />
                  <span>Copia tutti i copy</span>
                </button>
              </>
            )}
          </>
        ) : (
          <>
            <span className={styles.barTitle}>{feed?.displayName || feed?.clientName || 'Anteprima Feed'}</span>
            <span className={styles.barSub}>anteprima feed Instagram</span>
            {feed?.shareMode === 'APPROVE' && (
              <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20, background: 'rgba(16,185,129,0.14)', color: '#10b981' }}>
                ✅ Approvazione attiva
              </span>
            )}
            {feed?.shareMode === 'COLLAB' && (
              <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 8px', borderRadius: 20, background: 'rgba(0,149,246,0.14)', color: '#0095f6' }}>
                ✍️ Modalità collaborativa
              </span>
            )}
          </>
        )}

        <div className={styles.barStatus}>
          {posts.length > 0 && (approvalStats.approved > 0 || approvalStats.changes > 0) && (
            <span style={{ display: 'inline-flex', gap: 6, marginRight: 6 }}>
              {approvalStats.approved > 0 && <span style={{ color: '#10b981', fontWeight: 600 }}>✓ {approvalStats.approved}</span>}
              {approvalStats.changes > 0 && <span style={{ color: '#f59e0b', fontWeight: 600 }}>⚠ {approvalStats.changes}</span>}
            </span>
          )}
          <span>{saveStatus}</span>
        </div>

        {!isAgency && canApprove && (
          <button type="button" className={styles.btn} onClick={copyAllCaptions}>
            <Copy size={14} />
            <span>Copia tutti i copy</span>
          </button>
        )}

        <button
          type="button"
          className={styles.btn}
          onClick={() => setTheme(t => (t === 'light' ? 'dark' : 'light'))}
          title={theme === 'light' ? 'Passa a tema scuro Instagram' : 'Passa a tema chiaro Instagram'}
        >
          {theme === 'light' ? <Moon size={14} /> : <Sun size={14} />}
        </button>
      </div>

      {/* Hidden File Inputs */}
      {isAgency && (
        <>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="image/*,video/mp4,video/quicktime,video/webm"
            style={{ display: 'none' }}
            onChange={(e) => handleFilesUpload(e.target.files)}
          />
          <input
            ref={replaceMediaInputRef}
            type="file"
            accept="image/*,video/mp4,video/quicktime,video/webm"
            style={{ display: 'none' }}
            onChange={(e) => handleReplaceMedia(e.target.files?.[0])}
          />
          <input
            ref={avatarInputRef}
            type="file"
            accept="image/*"
            style={{ display: 'none' }}
            onChange={(e) => handleQuickAvatarUpload(e.target.files?.[0])}
          />
        </>
      )}

      {/* Body */}
      {loadingFeed ? (
        <div className={styles.wrap} style={{ textAlign: 'center', paddingTop: 80, color: 'var(--ig-mut)' }}>
          Caricamento anteprima feed Instagram…
        </div>
      ) : !feed ? (
        <div className={styles.wrap} style={{ textAlign: 'center', paddingTop: 80 }}>
          <div style={{ fontSize: 42, marginBottom: 12 }}>📸</div>
          <h3 style={{ margin: '0 0 8px' }}>Editor & Visualizzatore Feed Instagram</h3>
          <p style={{ color: 'var(--ig-mut)', maxWidth: 420, margin: '0 auto 20px' }}>
            Seleziona un cliente dal menu in alto per costruire la griglia Instagram, caricare foto e Reel, scrivere i copy e generare il link di anteprima visuale da condividere col cliente.
          </p>
        </div>
      ) : (
        <main className={styles.wrap}>
          {/* Instagram Profile Header */}
          <section className={styles.prof}>
            <div className={styles.avWrap}>
              <div className={styles.av}>
                {feed.avatarSrc ? (
                  <img src={feed.avatarSrc} alt={feed.displayName || feed.handle} />
                ) : (
                  (feed.displayName || feed.handle || '?')[0].toUpperCase()
                )}
              </div>
              {isAgency && (
                <button
                  type="button"
                  className={styles.avEditBadge}
                  onClick={() => avatarInputRef.current?.click()}
                  title="Cambia foto profilo"
                >
                  <Plus size={14} />
                </button>
              )}
            </div>

            <div>
              <div className={styles.profRow}>
                <span className={styles.un}>{feed.handle || 'profilo_instagram'}</span>
                <button type="button" className={`${styles.btn} ${styles.btnPri} ${styles.profBtn}`}>Segui</button>
                <button type="button" className={`${styles.btn} ${styles.profBtn}`}>Messaggio</button>
                {isAgency ? (
                  <button type="button" className={`${styles.btn} ${styles.profBtn}`} onClick={openProfileEditor}>
                    Modifica
                  </button>
                ) : (
                  <button type="button" className={`${styles.btn} ${styles.profBtn}`}>Contatti</button>
                )}
              </div>

              <div className={styles.stats}>
                <span><b>{gridPosts.length}</b> post</span>
                <span><b>{feed.followersCount || '0'}</b> follower</span>
                <span><b>{feed.followingCount || '0'}</b> seguiti</span>
              </div>

              {feed.displayName && <div className={styles.name}>{feed.displayName}</div>}
              {feed.category && <div className={styles.cat}>{feed.category}</div>}
              {feed.bio && <div className={styles.bio}>{feed.bio}</div>}
              {feed.website && (
                <a
                  className={styles.bioLink}
                  href={cleanWebsiteHref(feed.website)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  <Link2 size={12} />
                  <span>{cleanWebsiteLabel(feed.website)}</span>
                </a>
              )}
            </div>
          </section>

          {/* Story Highlights */}
          {(feed.highlights?.length > 0 || isAgency) && (
            <div className={styles.hls}>
              {(feed.highlights || []).map((hl) => {
                const icDef = HIGHLIGHT_ICONS[hl.icon] || HIGHLIGHT_ICONS.sparkles;
                const slideCount = hl.slides?.length || 0;
                return (
                  <button
                    key={hl.id}
                    type="button"
                    className={styles.hl}
                    onClick={() => {
                      if (isAgency) {
                        openHighlightEditor(hl);
                      } else {
                        setStoryViewer({ highlight: hl, slideIndex: 0 });
                      }
                    }}
                    title={isAgency ? `Modifica storia "${hl.label}" (testo, copertina e slide)` : `Apri storia "${hl.label}"`}
                  >
                    <span className={`${styles.hlRing} ${slideCount > 0 ? styles.hlRingActive : ''}`}>
                      {hl.coverUrl ? (
                        <img className={styles.hlImg} src={hl.coverUrl} alt={hl.label} />
                      ) : (
                        <i
                          className={styles.hlCov}
                          style={{
                            background: hl.bgColor || '#f2e8da',
                            color: hl.iconColor || '#7a5a42'
                          }}
                        >
                          <svg
                            width="26"
                            height="26"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.4"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            dangerouslySetInnerHTML={{ __html: icDef.svg }}
                          />
                        </i>
                      )}
                      {slideCount > 0 && <span className={styles.hlSlideCount}>{slideCount}</span>}
                    </span>
                    <span className={styles.hlLabel}>{hl.label}</span>
                  </button>
                );
              })}
              {isAgency && (
                <button
                  type="button"
                  className={styles.hl}
                  style={{ color: 'var(--ig-mut)' }}
                  onClick={openNewHighlightEditor}
                  title="Aggiungi nuova Storia in Evidenza"
                >
                  <span className={styles.hlRing} style={{ display: 'grid', placeItems: 'center', borderStyle: 'dashed' }}>
                    <Plus size={20} />
                  </span>
                  <span className={styles.hlLabel}>Nuova</span>
                </button>
              )}
            </div>
          )}

          {/* Drag & Drop File Upload Bar (Agency Mode) */}
          {isAgency && (
            <div
              className={`${styles.uploadZone} ${isFileDropOver ? styles.uploadZoneActive : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsFileDropOver(true); }}
              onDragLeave={() => setIsFileDropOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsFileDropOver(false);
                if (e.dataTransfer?.files?.length) handleFilesUpload(e.dataTransfer.files);
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ display: 'flex', gap: 4, color: 'var(--ig-blue)' }}>
                  <ImageIcon size={18} />
                  <Film size={18} />
                </div>
                <div>
                  <div style={{ fontWeight: 600, fontSize: 13 }}>
                    {uploading ? uploadProgressText : 'Trascina qui foto o video Reel (anche multipli)'}
                  </div>
                  <div style={{ fontSize: 11, color: 'var(--ig-mut)' }}>
                    JPG, PNG, WebP (ottimizzati in automatico) · Video MP4/MOV fino a 100MB con estrazione cover
                  </div>
                </div>
              </div>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPri}`}
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
              >
                <Plus size={14} /> Aggiungi Media
              </button>
            </div>
          )}

          {/* Profile Tabs: POST / REEL / TAGGATI */}
          <nav className={styles.tabs} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'post'}
              className={`${styles.tab} ${tab === 'post' ? styles.tabActive : ''}`}
              onClick={() => setTab('post')}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" />
                <path d="M9 3v18M15 3v18M3 9h18M3 15h18" />
              </svg>
              <span>POST</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'reels'}
              className={`${styles.tab} ${tab === 'reels' ? styles.tabActive : ''}`}
              onClick={() => setTab('reels')}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <rect x="3" y="3" width="18" height="18" rx="4" />
                <path d="M3 8h18M8 3l3 5M14 3l3 5" />
                <path d="M10 11.5v5l4.5-2.5z" fill="currentColor" />
              </svg>
              <span>REEL ({reelPosts.length})</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === 'tag'}
              className={`${styles.tab} ${tab === 'tag' ? styles.tabActive : ''}`}
              onClick={() => setTab('tag')}
            >
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M4 4h16v13h-5l-3 3-3-3H4z" />
                <circle cx="12" cy="9.5" r="2.5" />
              </svg>
              <span>TAGGATI</span>
            </button>
          </nav>

          {/* 3-Column Grid */}
          <div
            ref={gridRef}
            className={`${styles.grid} ${tab === 'reels' ? styles.gridReels : ''}`}
            onDragStart={(e) => e.preventDefault()}
          >
            {tab === 'tag' ? (
              <div className={styles.empty}>Nessuna foto taggata</div>
            ) : currentList.length === 0 ? (
              <div className={styles.empty}>
                {tab === 'reels'
                  ? 'Nessun Reel ancora presente. Carica un video MP4 oppure apri un post e seleziona “Reel”.'
                  : (isAgency
                      ? 'Il feed è vuoto. Carica le prime foto o i primi Reel per iniziare il piano editoriale visuale!'
                      : 'Nessun contenuto ancora pubblicato in questa anteprima.')}
              </div>
            ) : (
              currentList.map((p) => {
                const hasCopy = Boolean(p.caption?.trim() || p.captionEn?.trim());
                const imgSrc = p.thumbSrc || p.posterSrc || p.mediaSrc;
                const isPhotoReel = p.type === 'reel' && !p.isVideo;
                return (
                  <button
                    key={p.id}
                    type="button"
                    data-ig-tile-id={p.id}
                    className={`${styles.tile} ${draggingId === p.id ? styles.tilePlaceholder : ''}`}
                    onPointerDown={(e) => handleTilePointerDown(e, p)}
                    onPointerEnter={() => { if (p.isVideo) prefetchVideo(p); }}
                    onClick={() => {
                      if (justDraggedRef.current) return;
                      setOpenPostId(p.id);
                    }}
                    aria-label={`Apri ${p.type === 'reel' ? 'reel' : 'post'}`}
                  >
                    {imgSrc ? (
                      <img
                        src={imgSrc}
                        alt=""
                        decoding="async"
                        className={`${styles.tileImg} ${isPhotoReel ? `${styles.kb} ${kbClassFor(p.id)}` : ''}`}
                      />
                    ) : (
                      <div style={{ width: '100%', height: '100%', display: 'grid', placeItems: 'center', color: 'var(--ig-mut)' }}>
                        <Film size={28} />
                      </div>
                    )}

                    {tab === 'reels' && p.showInGrid === false && (
                      <span className={styles.tileTag}>Solo Reel</span>
                    )}

                    {p.scheduledDate && tab === 'post' && (
                      <span className={styles.tileTag}>
                        {new Date(p.scheduledDate + 'T00:00:00').toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit' })}
                      </span>
                    )}

                    {p.type === 'reel' && (
                      <span className={styles.tileIcon}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M7 2h10a5 5 0 0 1 5 5v10a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5V7a5 5 0 0 1 5-5zm-3 6v9a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3V8zm1.5-2h3.2L6.9 4.1A3 3 0 0 0 5.5 6zm5.6 0h3.4l-2-2h-3.4zm5.8 0H20a3 3 0 0 0-3-2h-1.1zM10 10.5l5.5 3.2-5.5 3.2z" />
                        </svg>
                      </span>
                    )}

                    {hasCopy && <span className={styles.tileDot} title="Copy scritto" />}

                    {p.publishStatus === 'PUBLISHED' ? (
                      <span
                        className={styles.tileStatusBadge}
                        style={{ background: '#0d9488', color: '#ffffff' }}
                        title="Contenuto già pubblicato"
                      >
                        🚀 Pubblicato
                      </span>
                    ) : p.publishStatus === 'SCHEDULED' ? (
                      <span
                        className={styles.tileStatusBadge}
                        style={{ background: '#7c3aed', color: '#ffffff' }}
                        title="Contenuto schedulato"
                      >
                        🗓️ Schedulato
                      </span>
                    ) : p.approvalStatus === 'APPROVED' ? (
                      <span
                        className={`${styles.tileStatusBadge} ${styles.tileStatusApproved}`}
                        title={
                          p.approvedAt
                            ? `${p.approvalLocked ? 'Approvato e bloccato' : 'Approvato'} il ${formatItalianDateTime(p.approvedAt)}${p.approvedBy ? ` da ${p.approvedBy}` : ''}`
                            : 'Approvato'
                        }
                      >
                        {p.approvalLocked ? '🔒 OK' : '✓ OK'}
                      </span>
                    ) : p.approvalStatus === 'CHANGES' ? (
                      <span className={`${styles.tileStatusBadge} ${styles.tileStatusChanges}`}>⚠ Modifiche</span>
                    ) : p.approvalStatus === 'PENDING' ? (
                      <span className={`${styles.tileStatusBadge} ${styles.tileStatusPending}`}>⏳ Attesa</span>
                    ) : null}

                    <span className={styles.tileOverlay}>
                      <span>{hasCopy ? 'Copy scritto' : 'Copy da scrivere'}</span>
                      {p.clientNoteUnread ? (
                        <span style={{ fontSize: 10, fontWeight: 700, color: '#fca5a5' }}>🔴 Nota da leggere</span>
                      ) : p.clientNote?.trim() ? (
                        <span style={{ fontSize: 10, opacity: 0.9 }}>💬 Nota cliente</span>
                      ) : null}
                    </span>
                  </button>
                );
              })
            )}
          </div>

          {tab !== 'tag' && currentList.length > 0 && (
            <p className={styles.hint}>
              {tab === 'reels'
                ? 'Tutti i Reel · quelli con etichetta “Solo Reel” non compaiono nella griglia del profilo'
                : (canReorder
                    ? 'Clicca un post per vedere o scrivere il copy · trascina le foto per riordinare il feed (da telefono: tieni premuto e trascina) · il pallino indica i post con copy'
                    : 'Clicca un post o un Reel per vederlo a schermo intero, leggere il copy e lasciare la tua approvazione')}
            </p>
          )}
        </main>
      )}

      {/* POST / REEL SIDE DRAWER */}
      {openPost && (
        <>
          <div className={styles.scrim} onClick={closeDrawer} />
          <button type="button" className={styles.closeBtn} onClick={closeDrawer} aria-label="Chiudi">
            <X size={20} />
          </button>

          <aside className={styles.drawer} role="dialog" aria-modal="true">
            <button
              type="button"
              className={styles.navArrow}
              disabled={openIndexInList <= 0}
              onClick={() => stepDrawer(-1)}
              aria-label="Precedente"
            >
              <ChevronLeft size={18} />
            </button>

            <div className={styles.pv}>
              {/* Left: Media Pane */}
              <div
                className={`${styles.media} ${openPost.type === 'reel' ? styles.mediaReel : ''} ${isPaused ? styles.mediaPaused : ''}`}
                onClick={toggleMediaPlayPause}
              >
                <img
                  src={openPost.isVideo ? (openPost.posterSrc || openPost.thumbSrc) : openPost.mediaSrc}
                  alt=""
                  className={openPost.type === 'reel' && !openPost.isVideo ? `${styles.kb} ${kbClassFor(openPost.id)}` : ''}
                />

                {openPost.isVideo && (
                  <video
                    ref={videoRef}
                    playsInline
                    loop
                    muted={muted}
                    autoPlay
                    preload="auto"
                  />
                )}

                {openPost.isVideo && videoLoading && (
                  <span className={styles.videoLoading}>Caricamento video…</span>
                )}

                {openPost.type === 'reel' && isPaused && (
                  <div className={styles.playIcon}>
                    <Play size={56} fill="currentColor" />
                  </div>
                )}

                {openPost.type === 'reel' && (
                  <>
                    <div className={styles.prog}>
                      {openPost.isVideo ? (
                        <i className={styles.progBar} style={{ transform: `scaleX(${videoProgress})` }} />
                      ) : (
                        <i key={openPost.id} className={`${styles.progBar} ${styles.progAnim}`} />
                      )}
                    </div>
                    <button
                      type="button"
                      className={styles.muteBtn}
                      onClick={toggleMute}
                      title={muted ? 'Attiva audio' : 'Disattiva audio'}
                    >
                      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
                    </button>
                  </>
                )}
              </div>

              {/* Right: Copy & Controls Column */}
              <div className={styles.col}>
                {/* Post Header */}
                <div className={styles.hd}>
                  <div className={styles.sav}>
                    {feed.avatarSrc ? (
                      <img src={feed.avatarSrc} alt="" />
                    ) : (
                      (feed.displayName || feed.handle || '?')[0].toUpperCase()
                    )}
                  </div>
                  <div className={styles.who}>
                    <div>
                      <b>{feed.handle || 'profilo'}</b> • <span className={styles.fol}>Segui</span>
                    </div>
                    <input
                      className={styles.locInput}
                      value={openPost.location || ''}
                      readOnly={!canEditCopy}
                      placeholder={canEditCopy ? 'Aggiungi luogo…' : ''}
                      onChange={(e) => updatePostLocal(openPost.id, { location: e.target.value })}
                      onBlur={() => commitPostPatch(openPost.id)}
                    />
                  </div>
                  {isAgency && (
                    <div style={{ display: 'flex', gap: 4 }}>
                      <button
                        type="button"
                        className={styles.mvBtn}
                        onClick={() => replaceMediaInputRef.current?.click()}
                        title="Sostituisci immagine o video"
                      >
                        <ImageIcon size={14} />
                      </button>
                      <button
                        type="button"
                        className={styles.mvBtn}
                        style={{ color: '#ed4956' }}
                        onClick={handleDeletePost}
                        title="Elimina post"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  )}
                </div>

                {/* Caption + Approval Body */}
                <div className={styles.body}>
                  <div className={styles.capRow}>
                    <div className={styles.sav}>
                      {feed.avatarSrc ? (
                        <img src={feed.avatarSrc} alt="" />
                      ) : (
                        (feed.displayName || feed.handle || '?')[0].toUpperCase()
                      )}
                    </div>
                    <div className={styles.capCol}>
                      <div>
                        <b>{feed.handle || 'profilo'}</b>
                        <span className={styles.capMeta}>
                          · {openPost.type === 'reel' ? 'Reel' : 'Post'}
                          {openPost.showInGrid !== false
                            ? ` ${gridPosts.findIndex(x => x.id === openPost.id) + 1} di ${gridPosts.length}`
                            : ' · solo tab Reel'}
                        </span>
                      </div>

                      {/* Primary Caption (IT) */}
                      <div className={styles.langBar}>
                        <span className={styles.langLabel}>
                          {feed.bilingual ? 'Italiano · copy' : 'Copy del post'}
                        </span>
                        {trState.lang === 'it' && (
                          <span className={`${styles.trStatus} ${trState.kind === 'busy' ? styles.trBusy : trState.kind === 'err' ? styles.trErr : ''}`}>
                            {trState.text}
                          </span>
                        )}
                        {feed.bilingual && canEditCopy && openPost.caption?.trim() && (
                          <button
                            type="button"
                            className={styles.smallAction}
                            style={{ marginLeft: trState.lang === 'it' ? 0 : 'auto' }}
                            onClick={() => triggerTranslate(openPost.id, 'it', openPost.caption)}
                            title="Traduci in Inglese con AI"
                          >
                            ✨ Traduci in EN
                          </button>
                        )}
                        <button
                          type="button"
                          className={styles.smallAction}
                          onClick={() => copyText(openPost.caption || '', 'Copy copiato!')}
                        >
                          Copia
                        </button>
                      </div>

                      <textarea
                        className={styles.textarea}
                        value={openPost.caption || ''}
                        readOnly={!canEditCopy}
                        rows={Math.max(4, Math.min(12, (openPost.caption || '').split('\n').length + 2))}
                        placeholder={canEditCopy ? 'Scrivi il copy del post e gli hashtag…' : '(Nessun copy inserito)'}
                        onChange={(e) => {
                          editedLangRef.current[openPost.id + '_it'] = true;
                          updatePostLocal(openPost.id, { caption: e.target.value });
                        }}
                        onBlur={(e) => {
                          commitPostPatch(openPost.id);
                          if (feed.bilingual && editedLangRef.current[openPost.id + '_it']) {
                            delete editedLangRef.current[openPost.id + '_it'];
                            triggerTranslate(openPost.id, 'it', e.target.value);
                          }
                        }}
                      />

                      {/* Bilingual EN Caption */}
                      {feed.bilingual && (
                        <div className={styles.secondLang}>
                          <div className={styles.langBar}>
                            <span className={styles.langLabel}>English · copy</span>
                            {trState.lang === 'en' && (
                              <span className={`${styles.trStatus} ${trState.kind === 'busy' ? styles.trBusy : trState.kind === 'err' ? styles.trErr : ''}`}>
                                {trState.text}
                              </span>
                            )}
                            {canEditCopy && openPost.captionEn?.trim() && (
                              <button
                                type="button"
                                className={styles.smallAction}
                                style={{ marginLeft: trState.lang === 'en' ? 0 : 'auto' }}
                                onClick={() => triggerTranslate(openPost.id, 'en', openPost.captionEn)}
                                title="Traduci in Italiano con AI"
                              >
                                ✨ Traduci in IT
                              </button>
                            )}
                            <button
                              type="button"
                              className={styles.smallAction}
                              onClick={() => copyText(openPost.captionEn || '', 'Copy inglese copiato!')}
                            >
                              Copia
                            </button>
                          </div>

                          <textarea
                            className={styles.textarea}
                            value={openPost.captionEn || ''}
                            readOnly={!canEditCopy}
                            rows={Math.max(4, Math.min(12, (openPost.captionEn || '').split('\n').length + 2))}
                            placeholder={canEditCopy ? 'Write the caption in English…' : '(No English copy)'}
                            onChange={(e) => {
                              editedLangRef.current[openPost.id + '_en'] = true;
                              updatePostLocal(openPost.id, { captionEn: e.target.value });
                            }}
                            onBlur={(e) => {
                              commitPostPatch(openPost.id);
                              if (editedLangRef.current[openPost.id + '_en']) {
                                delete editedLangRef.current[openPost.id + '_en'];
                                triggerTranslate(openPost.id, 'en', e.target.value);
                              }
                            }}
                          />
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Scheduled Date (Agency) */}
                  {isAgency && (
                    <div style={{ marginTop: 12, display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: 'var(--ig-mut)' }}>
                      <Calendar size={14} />
                      <span>Data pubblicazione prevista:</span>
                      <input
                        type="date"
                        value={openPost.scheduledDate || ''}
                        onChange={(e) => updatePostLocal(openPost.id, { scheduledDate: e.target.value }, { immediate: true })}
                        style={{
                          background: 'var(--ig-soft)',
                          color: 'var(--ig-ink)',
                          border: '1px solid var(--ig-line)',
                          borderRadius: 6,
                          padding: '3px 6px',
                          fontSize: 12
                        }}
                      />
                    </div>
                  )}

                  {/* Approval & Client Feedback Box */}
                  {canApprove && (
                    <div
                      className={styles.approvalBox}
                      style={
                        openPost.approvalLocked
                          ? { border: '1.5px solid #10b981', background: 'rgba(16, 185, 129, 0.08)' }
                          : undefined
                      }
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 12, fontWeight: 700, gap: 6 }}>
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                          {openPost.approvalLocked && <ShieldCheck size={14} style={{ color: '#10b981' }} />}
                          <span>Stato Approvazione</span>
                        </span>
                        <span style={{ color: openPost.approvalLocked ? '#10b981' : (APPROVAL_META[openPost.approvalStatus]?.color || '#737373') }}>
                          {openPost.approvalLocked
                            ? '🔒 Approvato e Bloccato'
                            : (APPROVAL_META[openPost.approvalStatus]?.label || 'Bozza')}
                        </span>
                      </div>

                      {/* Timestamp certificato */}
                      {openPost.approvedAt && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: '8px 10px',
                            borderRadius: 8,
                            background: 'rgba(16, 185, 129, 0.14)',
                            border: '1px solid rgba(16, 185, 129, 0.4)',
                            color: '#059669',
                            fontSize: 12,
                            fontWeight: 700,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 2
                          }}
                        >
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                            <Lock size={12} />
                            <span>
                              {openPost.approvalLocked ? 'Approvazione blindata registrata' : 'Approvato'} il {formatItalianDateTime(openPost.approvedAt)}
                            </span>
                          </span>
                          {openPost.approvedBy && (
                            <span style={{ fontSize: 11, opacity: 0.9, fontWeight: 600 }}>
                              Confermato da: {openPost.approvedBy}
                            </span>
                          )}
                        </div>
                      )}

                      {openPost.approvalLocked ? (
                        isAgency && (
                          <div style={{ marginTop: 8, display: 'flex', justifyContent: 'flex-end' }}>
                            <button
                              type="button"
                              className={styles.approvalBtn}
                              style={{ fontSize: 11, padding: '5px 10px' }}
                              onClick={() => {
                                if (
                                  window.confirm(
                                    'Sbloccare questa approvazione? Il cliente potrà nuovamente modificare o riapprovare questo contenuto (la cronologia verrà comunque conservata).'
                                  )
                                ) {
                                  commitPostPatch(openPost.id, { unlockApproval: true, approvalStatus: 'PENDING' });
                                }
                              }}
                            >
                              <Unlock size={12} /> Sblocca approvazione (solo agenzia)
                            </button>
                          </div>
                        )
                      ) : (
                        <div className={styles.approvalBtns}>
                          <button
                            type="button"
                            className={`${styles.approvalBtn} ${openPost.approvalStatus === 'APPROVED' ? styles.approvalBtnActiveOk : ''}`}
                            onClick={() => updatePostLocal(openPost.id, { approvalStatus: 'APPROVED' }, { immediate: true })}
                          >
                            <CheckCircle2 size={13} /> Approva
                          </button>
                          <button
                            type="button"
                            className={`${styles.approvalBtn} ${openPost.approvalStatus === 'CHANGES' ? styles.approvalBtnActiveWarn : ''}`}
                            onClick={() => updatePostLocal(openPost.id, { approvalStatus: 'CHANGES' }, { immediate: true })}
                          >
                            <AlertCircle size={13} /> Modifiche
                          </button>
                          {isAgency && (
                            <button
                              type="button"
                              className={`${styles.approvalBtn} ${openPost.approvalStatus === 'PENDING' ? styles.approvalBtnActivePend : ''}`}
                              onClick={() => updatePostLocal(openPost.id, { approvalStatus: 'PENDING' }, { immediate: true })}
                            >
                              <Clock size={13} /> In attesa
                            </button>
                          )}
                        </div>
                      )}

                      {/* Stato Pubblicazione (Agenzia): Bozza / Pronto / Schedulato / Pubblicato */}
                      {isAgency && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--ig-line)' }}>
                          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--ig-mut)', marginBottom: 5 }}>
                            Stato Pubblicazione
                          </div>
                          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap' }}>
                            {[
                              { id: 'DRAFT', label: '📝 Bozza', bg: '#64748b' },
                              { id: 'READY', label: '✅ Pronto', bg: '#10b981' },
                              { id: 'SCHEDULED', label: '🗓️ Schedulato', bg: '#7c3aed' },
                              { id: 'PUBLISHED', label: '🚀 Pubblicato', bg: '#0d9488' }
                            ].map((st) => {
                              const active = (openPost.publishStatus || 'DRAFT') === st.id;
                              return (
                                <button
                                  key={st.id}
                                  type="button"
                                  className={styles.approvalBtn}
                                  style={
                                    active
                                      ? { background: st.bg, borderColor: st.bg, color: '#ffffff', flex: 'none', padding: '4px 8px', fontSize: 11 }
                                      : { flex: 'none', padding: '4px 8px', fontSize: 11 }
                                  }
                                  onClick={() => updatePostLocal(openPost.id, { publishStatus: st.id }, { immediate: true })}
                                >
                                  {st.label}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <textarea
                        className={styles.noteTextarea}
                        value={openPost.clientNote || ''}
                        readOnly={!isAgency && openPost.approvalLocked}
                        placeholder={isAgency ? 'Note o richieste del cliente su questo contenuto…' : 'Scrivi una nota o una richiesta di modifica per l’agenzia…'}
                        onChange={(e) => updatePostLocal(openPost.id, { clientNote: e.target.value })}
                        onBlur={() => commitPostPatch(openPost.id)}
                      />

                      {isAgency && (
                        <div style={{ marginTop: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, flexWrap: 'wrap' }}>
                            <span style={{ fontSize: 11, fontWeight: 700, color: openPost.clientNoteUnread ? '#ef4444' : 'var(--ig-mut)' }}>
                              {openPost.clientNoteUnread ? '🔴 Nota da leggere' : '💬 Stato nota: letta'}
                            </span>
                            <button
                              type="button"
                              className={styles.smallAction}
                              onClick={() => commitPostPatch(openPost.id, { clientNoteUnread: !openPost.clientNoteUnread })}
                            >
                              {openPost.clientNoteUnread ? '✓ Segna letta' : '📩 Segna da leggere'}
                            </button>
                          </div>

                          {members.length > 0 && (
                            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                              <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--ig-mut)', whiteSpace: 'nowrap' }}>👤 Assegna nota:</span>
                              <select
                                className={styles.input}
                                style={{ padding: '4px 7px', fontSize: 12 }}
                                value={openPost.noteAssigneeId || ''}
                                onChange={(e) => commitPostPatch(openPost.id, { noteAssigneeId: e.target.value || null })}
                              >
                                <option value="">— Nessuno —</option>
                                {members.map((m) => (
                                  <option key={m.id} value={m.id}>{m.name}</option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      )}

                      {/* Registro cronologico approvazioni */}
                      {isAgency && Array.isArray(openPost.approvalLog) && openPost.approvalLog.length > 0 && (
                        <div style={{ marginTop: 8, paddingTop: 8, borderTop: '1px dashed var(--ig-line)', fontSize: 11, color: 'var(--ig-mut)' }}>
                          <div style={{ fontWeight: 700, marginBottom: 4 }}>Registro approvazione:</div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                            {openPost.approvalLog.map((ev, eIdx) => (
                              <div key={eIdx}>
                                • <strong>{formatItalianDateTime(ev.at)}</strong> —{' '}
                                {ev.action === 'APPROVED_LOCKED'
                                  ? '🔒 Approvato e bloccato'
                                  : ev.action === 'CHANGES_REQUESTED'
                                  ? '✏️ Modifiche richieste'
                                  : ev.action === 'AGENCY_UNLOCKED'
                                  ? '🔓 Sbloccato da agenzia'
                                  : '✓ Approvato'}
                                {ev.actor ? ` (${ev.actor})` : ''}
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Instagram Action Row */}
                <div className={styles.acts}>
                  <div className={styles.actsRow}>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M12 20s-7.5-4.6-9.2-9.3C1.7 7.5 3.7 4 7.2 4c2 0 3.4 1.1 4.8 2.9C13.4 5.1 14.8 4 16.8 4c3.5 0 5.5 3.5 4.4 6.7C19.5 15.4 12 20 12 20z" />
                    </svg>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M20.7 16.5A9 9 0 1 0 17 20.3L22 22z" />
                    </svg>
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M22 3L9.2 10.1M22 3l-7 18-3.8-8.9L2 8.5z" />
                    </svg>
                    <span style={{ flex: 1 }} />
                    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <path d="M19 21l-7-6.5L5 21V3h14z" />
                    </svg>
                  </div>
                  <div className={styles.when}>
                    <span>
                      {openPost.type === 'reel' ? 'Reel' : 'Post'}
                      {openPost.scheduledDate
                        ? ` · Previsto il ${new Date(openPost.scheduledDate + 'T00:00:00').toLocaleDateString('it-IT')}`
                        : ` · ${APPROVAL_META[openPost.approvalStatus]?.label || 'Bozza'}`}
                    </span>
                    <span className={`${styles.cnt} ${(openPost.caption || '').length > 2200 ? styles.cntBad : ''}`}>
                      {(openPost.caption || '').length.toLocaleString('it-IT')}/2.200 · {countHashtags(openPost.caption)} hashtag
                    </span>
                  </div>
                </div>

                {/* Bottom Controls Bar */}
                {canEditCopy && (
                  <div className={styles.ed}>
                    {!openPost.isVideo && (
                      <div className={styles.seg} role="group" aria-label="Formato">
                        <button
                          type="button"
                          className={`${styles.segBtn} ${openPost.type === 'post' ? styles.segBtnActive : ''}`}
                          onClick={() => updatePostLocal(openPost.id, { type: 'post', showInGrid: true }, { immediate: true })}
                        >
                          Post
                        </button>
                        <button
                          type="button"
                          className={`${styles.segBtn} ${openPost.type === 'reel' ? styles.segBtnActive : ''}`}
                          onClick={() => updatePostLocal(openPost.id, { type: 'reel' }, { immediate: true })}
                        >
                          Reel
                        </button>
                      </div>
                    )}

                    {openPost.type === 'reel' && (
                      <button
                        type="button"
                        className={styles.btn}
                        style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                        onClick={() => {
                          const next = openPost.showInGrid === false;
                          updatePostLocal(openPost.id, { showInGrid: next }, { immediate: true });
                          showToast(next ? 'Visibile nella griglia profilo' : 'Solo tab Reel');
                        }}
                      >
                        {openPost.showInGrid !== false ? 'Nel feed: sì' : 'Nel feed: no'}
                      </button>
                    )}

                    {canReorder && tab === 'post' && (
                      <span className={styles.mv}>
                        <button
                          type="button"
                          className={styles.mvBtn}
                          disabled={openIndexInList <= 0}
                          onClick={() => shiftOpenPost(-1)}
                          title="Sposta prima nel feed"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <button
                          type="button"
                          className={styles.mvBtn}
                          disabled={openIndexInList < 0 || openIndexInList >= currentList.length - 1}
                          onClick={() => shiftOpenPost(1)}
                          title="Sposta dopo nel feed"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </span>
                    )}

                    <span style={{ marginLeft: 'auto', fontSize: 11, color: 'var(--ig-mut)' }}>{saveStatus}</span>
                  </div>
                )}
              </div>
            </div>

            <button
              type="button"
              className={styles.navArrow}
              disabled={openIndexInList < 0 || openIndexInList >= currentList.length - 1}
              onClick={() => stepDrawer(1)}
              aria-label="Successivo"
            >
              <ChevronRight size={18} />
            </button>
          </aside>
        </>
      )}

      {/* PROFILE & HIGHLIGHTS EDITOR MODAL (Agency Only) */}
      {isAgency && showProfileModal && profileDraft && (
        <div className={styles.modalBackdrop} onClick={() => setShowProfileModal(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>✏️ Profilo Instagram — {feed.clientName}</h3>
              <button type="button" className={styles.mvBtn} onClick={() => setShowProfileModal(false)}>
                <X size={16} />
              </button>
            </div>

            {/* Avatar Upload */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 16 }}>
              <div className={styles.av} style={{ width: 64, height: 64, fontSize: 22 }}>
                {profileDraft.avatarPreview ? (
                  <img src={profileDraft.avatarPreview} alt="" />
                ) : (
                  (profileDraft.displayName || '?')[0].toUpperCase()
                )}
              </div>
              <div>
                <label className={styles.btn} style={{ cursor: 'pointer' }}>
                  <Upload size={14} /> Carica Foto Profilo
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handleAvatarFile(e.target.files?.[0])}
                  />
                </label>
                {profileDraft.avatarPreview && (
                  <button
                    type="button"
                    className={styles.smallAction}
                    style={{ marginLeft: 10, color: '#ed4956' }}
                    onClick={() => setProfileDraft(p => ({ ...p, newAvatarUrl: null, avatarPreview: null }))}
                  >
                    Rimuovi
                  </button>
                )}
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div className={styles.field}>
                <label>Username (@handle)</label>
                <input
                  className={styles.input}
                  value={profileDraft.handle}
                  onChange={e => setProfileDraft(p => ({ ...p, handle: e.target.value }))}
                  placeholder="es. guelfoflorence"
                />
              </div>
              <div className={styles.field}>
                <label>Categoria</label>
                <input
                  className={styles.input}
                  value={profileDraft.category}
                  onChange={e => setProfileDraft(p => ({ ...p, category: e.target.value }))}
                  placeholder="es. Hotel, Ristorante, Brand…"
                />
              </div>
            </div>

            <div className={styles.field}>
              <label>Nome visualizzato in Bio</label>
              <input
                className={styles.input}
                value={profileDraft.displayName}
                onChange={e => setProfileDraft(p => ({ ...p, displayName: e.target.value }))}
                placeholder="es. Hotel Il Guelfo Bianco · Firenze"
              />
            </div>

            <div className={styles.field}>
              <label>Bio (supporta righe multiple ed emoji)</label>
              <textarea
                className={styles.input}
                rows={3}
                value={profileDraft.bio}
                onChange={e => setProfileDraft(p => ({ ...p, bio: e.target.value }))}
                placeholder="Scrivi la bio Instagram del cliente…"
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr', gap: 10 }}>
              <div className={styles.field}>
                <label>Sito Web</label>
                <input
                  className={styles.input}
                  value={profileDraft.website}
                  onChange={e => setProfileDraft(p => ({ ...p, website: e.target.value }))}
                  placeholder="es. ilguelfobianco.it"
                />
              </div>
              <div className={styles.field}>
                <label>Follower</label>
                <input
                  className={styles.input}
                  value={profileDraft.followersCount}
                  onChange={e => setProfileDraft(p => ({ ...p, followersCount: e.target.value }))}
                  placeholder="1.054"
                />
              </div>
              <div className={styles.field}>
                <label>Seguiti</label>
                <input
                  className={styles.input}
                  value={profileDraft.followingCount}
                  onChange={e => setProfileDraft(p => ({ ...p, followingCount: e.target.value }))}
                  placeholder="210"
                />
              </div>
            </div>

            {/* Bilingual & AI Translation */}
            <div style={{ padding: 12, borderRadius: 8, background: 'var(--ig-hl)', border: '1px solid var(--ig-line)', marginBottom: 14 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontWeight: 600, fontSize: 13 }}>
                <input
                  type="checkbox"
                  checked={profileDraft.bilingual}
                  onChange={e => setProfileDraft(p => ({ ...p, bilingual: e.target.checked }))}
                />
                <Languages size={15} />
                <span>Modalità Copy Bilingue (Italiano + Inglese con traduzione AI)</span>
              </label>
              {profileDraft.bilingual && (
                <div className={styles.field} style={{ marginTop: 10, marginBottom: 0 }}>
                  <label>Tono di voce per la traduzione AI (opzionale)</label>
                  <input
                    className={styles.input}
                    value={profileDraft.aiTonePrompt}
                    onChange={e => setProfileDraft(p => ({ ...p, aiTonePrompt: e.target.value }))}
                    placeholder="es. Caldo, elegante, raffinato ma naturale, mai troppo informale…"
                  />
                </div>
              )}
            </div>

            {/* Highlights Editor */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-mut)' }}>
                  Storie in Evidenza (testo, foto copertina o colore/icona)
                </label>
                <button
                  type="button"
                  className={styles.btn}
                  style={{ minHeight: 28, padding: '4px 10px', fontSize: 12 }}
                  onClick={() =>
                    setProfileDraft(p => ({
                      ...p,
                      highlights: [
                        ...p.highlights,
                        { id: `hl_${Date.now()}`, label: 'Nuova', icon: 'sparkles', bgColor: '#e8eef5', iconColor: '#1f2937', coverUrl: null, coverPreview: null, slides: [] }
                      ]
                    }))
                  }
                >
                  + Aggiungi
                </button>
              </div>
              {profileDraft.highlights.length === 0 ? (
                <div style={{ fontSize: 12, color: 'var(--ig-mut)' }}>
                  Nessuna storia in evidenza. Aggiungine una qui o cliccando &quot;+ Nuova&quot; sotto la bio.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {profileDraft.highlights.map((h, idx) => {
                    const icDef = HIGHLIGHT_ICONS[h.icon] || HIGHLIGHT_ICONS.sparkles;
                    return (
                      <div key={h.id} style={{ display: 'flex', gap: 8, alignItems: 'center', padding: 8, borderRadius: 8, border: '1px solid var(--ig-line)', background: 'var(--ig-hl)', flexWrap: 'wrap' }}>
                        {/* Mini Preview */}
                        <div style={{ width: 38, height: 38, borderRadius: '50%', overflow: 'hidden', border: '1px solid var(--ig-line)', flexShrink: 0, display: 'grid', placeItems: 'center', background: h.bgColor || '#f2e8da', color: h.iconColor || '#7a5a42' }}>
                          {h.coverPreview ? (
                            <img src={h.coverPreview} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                          ) : (
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" dangerouslySetInnerHTML={{ __html: icDef.svg }} />
                          )}
                        </div>

                        <input
                          className={styles.input}
                          style={{ flex: '1 1 120px' }}
                          value={h.label}
                          placeholder="Titolo storia…"
                          onChange={(e) => {
                            const val = e.target.value;
                            setProfileDraft(p => ({
                              ...p,
                              highlights: p.highlights.map((x, i) => (i === idx ? { ...x, label: val } : x))
                            }));
                          }}
                        />

                        {/* Upload Custom Image */}
                        <label className={styles.btn} style={{ minHeight: 30, padding: '4px 8px', fontSize: 12, cursor: 'pointer' }} title="Carica immagine di copertina">
                          <ImageIcon size={13} />
                          <span>{h.coverPreview ? 'Cambia foto' : 'Foto'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            style={{ display: 'none' }}
                            onChange={(e) => handleProfileHlCoverUpload(idx, e.target.files?.[0])}
                          />
                        </label>

                        {h.coverPreview ? (
                          <button
                            type="button"
                            className={styles.smallAction}
                            style={{ color: '#ed4956' }}
                            onClick={() =>
                              setProfileDraft(p => ({
                                ...p,
                                highlights: p.highlights.map((x, i) => (i === idx ? { ...x, coverUrl: null, coverPreview: null } : x))
                              }))
                            }
                            title="Rimuovi foto e usa icona"
                          >
                            Usa icona
                          </button>
                        ) : (
                          <>
                            <select
                              className={styles.input}
                              style={{ width: 118, padding: '6px' }}
                              value={h.icon || 'sparkles'}
                              onChange={(e) => {
                                const val = e.target.value;
                                setProfileDraft(p => ({
                                  ...p,
                                  highlights: p.highlights.map((x, i) => (i === idx ? { ...x, icon: val } : x))
                                }));
                              }}
                            >
                              {Object.entries(HIGHLIGHT_ICONS).map(([k, v]) => (
                                <option key={k} value={k}>{v.label}</option>
                              ))}
                            </select>
                            <input
                              type="color"
                              value={h.bgColor || '#f2e8da'}
                              title="Colore sfondo"
                              onChange={(e) => {
                                const val = e.target.value;
                                setProfileDraft(p => ({
                                  ...p,
                                  highlights: p.highlights.map((x, i) => (i === idx ? { ...x, bgColor: val } : x))
                                }));
                              }}
                              style={{ width: 28, height: 28, border: 0, padding: 0, cursor: 'pointer', background: 'none' }}
                            />
                            <input
                              type="color"
                              value={h.iconColor || '#7a5a42'}
                              title="Colore icona"
                              onChange={(e) => {
                                const val = e.target.value;
                                setProfileDraft(p => ({
                                  ...p,
                                  highlights: p.highlights.map((x, i) => (i === idx ? { ...x, iconColor: val } : x))
                                }));
                              }}
                              style={{ width: 28, height: 28, border: 0, padding: 0, cursor: 'pointer', background: 'none' }}
                            />
                          </>
                        )}

                        <button
                          type="button"
                          className={styles.mvBtn}
                          style={{ color: '#ed4956' }}
                          onClick={() =>
                            setProfileDraft(p => ({
                              ...p,
                              highlights: p.highlights.filter((_, i) => i !== idx)
                            }))
                          }
                          title="Elimina storia"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
              <div style={{ fontSize: 11, color: 'var(--ig-mut)', marginTop: 6 }}>
                💡 Suggerimento: clicca direttamente su qualsiasi bolla delle Storie in Evidenza nel profilo per aggiungere anche le singole slide (immagini + testi)!
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button type="button" className={styles.btn} onClick={() => setShowProfileModal(false)}>Annulla</button>
              <button
                type="button"
                className={`${styles.btn} ${styles.btnPri}`}
                onClick={saveProfileDraft}
                disabled={savingProfile}
              >
                {savingProfile ? 'Salvataggio…' : 'Salva Profilo'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SHARE LINK MODAL (Agency Only) */}
      {isAgency && showShareModal && feed && (
        <div className={styles.modalBackdrop} onClick={() => setShowShareModal(false)}>
          <div className={styles.modalBox} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>🔒 Portale Approvazione Blindata — {feed.clientName}</h3>
              <button type="button" className={styles.mvBtn} onClick={() => setShowShareModal(false)}>
                <X size={16} />
              </button>
            </div>

            <p style={{ fontSize: 13, color: 'var(--ig-mut)', marginTop: 0 }}>
              Invia questo link al cliente (via WhatsApp o Email): vedrà i contenuti uno per uno in un <strong>portale di approvazione dedicato</strong> (senza interfaccia Instagram). Una volta confermata l&apos;approvazione, giorno e orario vengono registrati e il cliente <strong>non potrà più modificare nulla</strong>.
            </p>

            {/* Brand agenzia sul portale cliente (sola lettura, legato all'agenzia del cliente) */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: 'var(--ig-hl)', border: '1px solid var(--ig-line)', marginBottom: 10 }}>
              <div>
                <div style={{ fontWeight: 600, fontSize: 13 }}>Brand pagina cliente</div>
                <div style={{ fontSize: 11, color: 'var(--ig-mut)' }}>Associato all&apos;agenzia del cliente</div>
              </div>
              <span
                style={{
                  padding: '4px 10px',
                  borderRadius: 7,
                  fontSize: 12,
                  fontWeight: 700,
                  background: (feed.agencyBrand || activeAgency) === 'Daphlab' ? 'rgba(139, 58, 70, 0.16)' : 'rgba(59, 130, 246, 0.14)',
                  color: (feed.agencyBrand || activeAgency) === 'Daphlab' ? '#9b3d4b' : '#2563eb'
                }}
              >
                {feed.agencyBrand || activeAgency}
              </span>
            </div>

            {/* Toggle enabled */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 12px', borderRadius: 8, background: 'var(--ig-hl)', border: '1px solid var(--ig-line)', marginBottom: 14 }}>
              <span style={{ fontWeight: 600, fontSize: 13 }}>Link pubblico attivo</span>
              <input
                type="checkbox"
                checked={feed.shareEnabled !== false}
                onChange={(e) => updateShareSettings({ shareEnabled: e.target.checked })}
                style={{ width: 18, height: 18, cursor: 'pointer' }}
              />
            </div>

            {/* Permission Mode */}
            <div className={styles.field}>
              <label>Permessi del cliente sul link condiviso</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                {[
                  { id: 'VIEW', title: '👁️ Sola Visualizzazione', desc: 'Il cliente può consultare contenuti e stato approvazioni senza poter confermare o modificare.' },
                  { id: 'APPROVE', title: '🔒 Approvazione Blindata (Consigliato)', desc: 'Il cliente può richiedere modifiche oppure confermare l’approvazione con blocco definitivo e data/ora certificata.' },
                  { id: 'COLLAB', title: '✍️ Modifica Testi + Approvazione Blindata', desc: 'Il cliente può rifinire i copy prima di approvare; appena conferma l’approvazione, tutto si blocca definitivamente.' }
                ].map(opt => (
                  <label
                    key={opt.id}
                    style={{
                      display: 'flex',
                      gap: 10,
                      alignItems: 'flex-start',
                      padding: '10px 12px',
                      borderRadius: 8,
                      border: `1.5px solid ${feed.shareMode === opt.id ? 'var(--ig-blue)' : 'var(--ig-line)'}`,
                      background: feed.shareMode === opt.id ? 'rgba(0,149,246,0.06)' : 'transparent',
                      cursor: 'pointer'
                    }}
                  >
                    <input
                      type="radio"
                      name="shareMode"
                      checked={feed.shareMode === opt.id}
                      onChange={() => updateShareSettings({ shareMode: opt.id })}
                      style={{ marginTop: 3 }}
                    />
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 13 }}>{opt.title}</div>
                      <div style={{ fontSize: 12, color: 'var(--ig-mut)' }}>{opt.desc}</div>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            {/* Share URL Box */}
            {feed.shareEnabled !== false && (
              <div style={{ marginTop: 14 }}>
                <label style={{ fontSize: 12, fontWeight: 600, color: 'var(--ig-mut)', display: 'block', marginBottom: 4 }}>
                  Link di Condivisione
                </label>
                <div style={{ display: 'flex', gap: 6 }}>
                  <input className={styles.input} readOnly value={publicShareUrl} onFocus={e => e.target.select()} />
                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnPri}`}
                    onClick={() => copyText(publicShareUrl, 'Link copiato! Pronto da inviare al cliente.')}
                  >
                    <Copy size={14} /> Copia
                  </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12 }}>
                  <a
                    href={publicShareUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={styles.btn}
                    style={{ textDecoration: 'none' }}
                  >
                    <ExternalLink size={14} /> Apri Portale Approvazione Cliente
                  </a>

                  <button
                    type="button"
                    className={`${styles.btn} ${styles.btnGhost}`}
                    style={{ fontSize: 12 }}
                    onClick={() => {
                      if (window.confirm('Generare un nuovo link? Il vecchio link smetterà di funzionare.')) {
                        updateShareSettings({ regenerateToken: true });
                      }
                    }}
                  >
                    <RefreshCw size={13} /> Rigenera Link
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* HIGHLIGHT EDITOR MODAL (Agency Only: Cover Image, Title, Colors & Story Slides) */}
      {isAgency && editingHighlight && (
        <div className={styles.modalBackdrop} onClick={() => setEditingHighlight(null)}>
          <div className={styles.modalBox} style={{ width: 620 }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <h3 style={{ margin: 0, fontSize: 16 }}>
                ✨ {editingHighlight.isNew ? 'Nuova Storia in Evidenza' : `Modifica Storia: ${editingHighlight.label || 'Senza titolo'}`}
              </h3>
              <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                {!editingHighlight.isNew && (
                  <>
                    <button
                      type="button"
                      className={styles.mvBtn}
                      onClick={() => moveEditingHighlight(-1)}
                      title="Sposta a sinistra"
                    >
                      <ChevronLeft size={14} />
                    </button>
                    <button
                      type="button"
                      className={styles.mvBtn}
                      onClick={() => moveEditingHighlight(1)}
                      title="Sposta a destra"
                    >
                      <ChevronRight size={14} />
                    </button>
                    <button
                      type="button"
                      className={styles.btn}
                      style={{ minHeight: 30, padding: '4px 10px', fontSize: 12 }}
                      onClick={() => {
                        const previewHl = {
                          ...editingHighlight,
                          coverUrl: editingHighlight.coverPreview || editingHighlight.coverUrl,
                          slides: (editingHighlight.slides || []).map(s => ({ ...s, imageUrl: s.previewUrl || s.imageUrl }))
                        };
                        setStoryViewer({ highlight: previewHl, slideIndex: 0 });
                      }}
                    >
                      <Play size={12} /> Anteprima
                    </button>
                  </>
                )}
                <button type="button" className={styles.mvBtn} onClick={() => setEditingHighlight(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Cover & Title Row */}
            <div style={{ display: 'flex', gap: 16, alignItems: 'center', padding: 12, borderRadius: 10, background: 'var(--ig-hl)', border: '1px solid var(--ig-line)', marginBottom: 16, flexWrap: 'wrap' }}>
              <div style={{ display: 'grid', justifyItems: 'center', gap: 6 }}>
                <span className={styles.hlRing} style={{ width: 74, height: 74 }}>
                  {editingHighlight.coverPreview ? (
                    <img className={styles.hlImg} src={editingHighlight.coverPreview} alt="" />
                  ) : (
                    <i
                      className={styles.hlCov}
                      style={{ background: editingHighlight.bgColor || '#f2e8da', color: editingHighlight.iconColor || '#7a5a42' }}
                    >
                      <svg
                        width="30"
                        height="30"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="1.4"
                        dangerouslySetInnerHTML={{ __html: (HIGHLIGHT_ICONS[editingHighlight.icon] || HIGHLIGHT_ICONS.sparkles).svg }}
                      />
                    </i>
                  )}
                </span>
                <label className={`${styles.btn} ${styles.btnPri}`} style={{ minHeight: 28, padding: '4px 10px', fontSize: 11, cursor: 'pointer' }}>
                  <Upload size={12} />
                  <span>{editingHighlight.coverPreview ? 'Cambia Copertina' : 'Carica Copertina'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handleEditingHlCoverUpload(e.target.files?.[0])}
                  />
                </label>
                {editingHighlight.coverPreview && (
                  <button
                    type="button"
                    className={styles.smallAction}
                    style={{ color: '#ed4956' }}
                    onClick={() => setEditingHighlight(prev => ({ ...prev, coverUrl: null, coverPreview: null }))}
                  >
                    Rimuovi foto
                  </button>
                )}
              </div>

              <div style={{ flex: 1, minWidth: 220 }}>
                <div className={styles.field}>
                  <label>Titolo sotto la bolla (testo)</label>
                  <input
                    className={styles.input}
                    value={editingHighlight.label}
                    maxLength={30}
                    placeholder="es. Menu, Chi Siamo, Offerte, Recensioni…"
                    onChange={(e) => setEditingHighlight(prev => ({ ...prev, label: e.target.value }))}
                  />
                </div>

                {!editingHighlight.coverPreview && (
                  <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}>
                    <div className={styles.field} style={{ flex: 1, marginBottom: 0 }}>
                      <label>Icona (se senza foto)</label>
                      <select
                        className={styles.input}
                        value={editingHighlight.icon || 'sparkles'}
                        onChange={(e) => setEditingHighlight(prev => ({ ...prev, icon: e.target.value }))}
                      >
                        {Object.entries(HIGHLIGHT_ICONS).map(([k, v]) => (
                          <option key={k} value={k}>{v.label}</option>
                        ))}
                      </select>
                    </div>
                    <div className={styles.field} style={{ marginBottom: 0 }}>
                      <label>Sfondo</label>
                      <input
                        type="color"
                        value={editingHighlight.bgColor || '#f2e8da'}
                        onChange={(e) => setEditingHighlight(prev => ({ ...prev, bgColor: e.target.value }))}
                        style={{ width: 42, height: 34, border: '1px solid var(--ig-line)', borderRadius: 6, padding: 2, cursor: 'pointer', background: 'var(--ig-bg)' }}
                      />
                    </div>
                    <div className={styles.field} style={{ marginBottom: 0 }}>
                      <label>Icona</label>
                      <input
                        type="color"
                        value={editingHighlight.iconColor || '#7a5a42'}
                        onChange={(e) => setEditingHighlight(prev => ({ ...prev, iconColor: e.target.value }))}
                        style={{ width: 42, height: 34, border: '1px solid var(--ig-line)', borderRadius: 6, padding: 2, cursor: 'pointer', background: 'var(--ig-bg)' }}
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Slides inside the Highlight */}
            <div style={{ marginBottom: 16 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                <div>
                  <div style={{ fontSize: 13, fontWeight: 700 }}>Slide / Contenuti della Storia ({editingHighlight.slides?.length || 0})</div>
                  <div style={{ fontSize: 11, color: 'var(--ig-mut)' }}>
                    Carica le immagini delle storie e scrivi il testo di ciascuna slide: il cliente potrà sfogliarle cliccando la bolla!
                  </div>
                </div>
                <label className={`${styles.btn} ${styles.btnPri}`} style={{ minHeight: 30, padding: '5px 10px', fontSize: 12, cursor: 'pointer', flexShrink: 0 }}>
                  <Plus size={14} />
                  <span>{uploadingHlMedia ? 'Caricamento…' : 'Aggiungi Slide'}</span>
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={(e) => handleEditingHlSlidesUpload(e.target.files)}
                  />
                </label>
              </div>

              {(!editingHighlight.slides || editingHighlight.slides.length === 0) ? (
                <div style={{ padding: 18, textAlign: 'center', border: '1.5px dashed var(--ig-line)', borderRadius: 8, color: 'var(--ig-mut)', fontSize: 12 }}>
                  Nessuna slide caricata. Puoi lasciare solo la copertina + titolo oppure aggiungere una o più immagini storia con testo.
                </div>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10, maxHeight: 280, overflowY: 'auto', paddingRight: 4 }}>
                  {editingHighlight.slides.map((sl, sIdx) => (
                    <div key={sl.id} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', padding: 8, borderRadius: 8, border: '1px solid var(--ig-line)', background: 'var(--ig-hl)' }}>
                      <div style={{ width: 54, height: 96, borderRadius: 6, overflow: 'hidden', background: '#000', flexShrink: 0 }}>
                        {(sl.previewUrl || sl.imageUrl) && (
                          <img src={sl.previewUrl || sl.imageUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        )}
                      </div>
                      <div style={{ flex: 1 }}>
                        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--ig-mut)', marginBottom: 4 }}>Slide {sIdx + 1} · Testo / Didascalia</div>
                        <textarea
                          className={styles.input}
                          rows={3}
                          value={sl.text || ''}
                          placeholder="Scrivi il testo o le note da mostrare su questa storia…"
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingHighlight(prev => ({
                              ...prev,
                              slides: prev.slides.map((x, i) => (i === sIdx ? { ...x, text: val } : x))
                            }));
                          }}
                        />
                      </div>
                      <button
                        type="button"
                        className={styles.mvBtn}
                        style={{ color: '#ed4956' }}
                        onClick={() =>
                          setEditingHighlight(prev => ({
                            ...prev,
                            slides: prev.slides.filter((_, i) => i !== sIdx)
                          }))
                        }
                        title="Elimina slide"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              {!editingHighlight.isNew ? (
                <button type="button" className={`${styles.btn} ${styles.btnDanger}`} onClick={deleteEditingHighlight} disabled={savingHighlight}>
                  <Trash2 size={14} /> Elimina Storia
                </button>
              ) : <span />}
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className={styles.btn} onClick={() => setEditingHighlight(null)}>Annulla</button>
                <button
                  type="button"
                  className={`${styles.btn} ${styles.btnPri}`}
                  onClick={saveEditingHighlight}
                  disabled={savingHighlight || uploadingHlMedia}
                >
                  {savingHighlight ? 'Salvataggio…' : 'Salva Storia'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* INSTAGRAM STORY VIEWER MODAL (Public Client & Agency Preview) */}
      {storyViewer && storyViewer.highlight && (() => {
        const hl = storyViewer.highlight;
        const slides = hl.slides?.length
          ? hl.slides
          : [{ id: 'cover-only', imageUrl: hl.coverUrl, text: hl.label }];
        const idx = Math.min(Math.max(0, storyViewer.slideIndex || 0), slides.length - 1);
        const currentSlide = slides[idx];

        return (
          <div className={styles.storyBackdrop} onClick={() => setStoryViewer(null)}>
            <button
              type="button"
              className={styles.navArrow}
              disabled={idx <= 0}
              onClick={(e) => { e.stopPropagation(); setStoryViewer(prev => ({ ...prev, slideIndex: Math.max(0, idx - 1) })); }}
              aria-label="Slide precedente"
            >
              <ChevronLeft size={18} />
            </button>

            <div className={styles.storyFrame} onClick={(e) => e.stopPropagation()}>
              {/* Top Progress Bars */}
              <div className={styles.storyBars}>
                {slides.map((s, i) => (
                  <div key={s.id || i} className={styles.storyBar}>
                    <div className={styles.storyBarFill} style={{ width: i <= idx ? '100%' : '0%' }} />
                  </div>
                ))}
              </div>

              {/* Story Header */}
              <div className={styles.storyHeader}>
                <div className={styles.sav} style={{ width: 30, height: 30, border: '1px solid rgba(255,255,255,0.4)' }}>
                  {hl.coverUrl ? (
                    <img src={hl.coverUrl} alt="" />
                  ) : (
                    (hl.label || 'S')[0].toUpperCase()
                  )}
                </div>
                <strong style={{ fontSize: 13, flex: 1 }}>{hl.label}</strong>
                <span style={{ fontSize: 11, opacity: 0.8 }}>{idx + 1}/{slides.length}</span>
                <button
                  type="button"
                  onClick={() => setStoryViewer(null)}
                  style={{ background: 'rgba(0,0,0,0.4)', border: 0, color: '#fff', borderRadius: '50%', width: 28, height: 28, display: 'grid', placeItems: 'center', cursor: 'pointer' }}
                >
                  <X size={16} />
                </button>
              </div>

              {/* Slide Image */}
              {currentSlide?.imageUrl ? (
                <img className={styles.storyImg} src={currentSlide.imageUrl} alt={hl.label} />
              ) : (
                <div style={{ flex: 1, display: 'grid', placeItems: 'center', background: hl.bgColor || '#1f2937', color: hl.iconColor || '#fff', padding: 24, textAlign: 'center' }}>
                  <div>
                    <div style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>{hl.label}</div>
                    <div style={{ fontSize: 13, opacity: 0.8 }}>Nessuna immagine storia caricata</div>
                  </div>
                </div>
              )}

              {/* Tap zones */}
              <div
                className={styles.storyTapLeft}
                onClick={() => { if (idx > 0) setStoryViewer(prev => ({ ...prev, slideIndex: idx - 1 })); }}
              />
              <div
                className={styles.storyTapRight}
                onClick={() => {
                  if (idx < slides.length - 1) setStoryViewer(prev => ({ ...prev, slideIndex: idx + 1 }));
                  else setStoryViewer(null);
                }}
              />

              {/* Slide Text Overlay */}
              {currentSlide?.text?.trim() && (
                <div className={styles.storyCaption}>{currentSlide.text}</div>
              )}
            </div>

            <button
              type="button"
              className={styles.navArrow}
              disabled={idx >= slides.length - 1}
              onClick={(e) => { e.stopPropagation(); setStoryViewer(prev => ({ ...prev, slideIndex: Math.min(slides.length - 1, idx + 1) })); }}
              aria-label="Slide successiva"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        );
      })()}

      {/* Sheet / Excel Editorial Plan Import Modal */}
      {isAgency && showSheetImportModal && feed && (
        <InstagramSheetImportModal
          feed={feed}
          onClose={() => setShowSheetImportModal(false)}
          onImported={(data) => {
            if (data?.feed) {
              setFeed(data.feed);
              refreshSummaries();
              const parts = [];
              if (data.createdCount > 0) parts.push(`${data.createdCount} aggiunti`);
              if (data.updatedCount > 0) parts.push(`${data.updatedCount} aggiornati`);
              showToast(`Piano editoriale importato (${parts.join(', ') || 'fatto'})`);
            }
          }}
        />
      )}

      {/* Toast */}
      {toastMsg && <div className={styles.toast}>{toastMsg}</div>}
    </div>
  );
}
