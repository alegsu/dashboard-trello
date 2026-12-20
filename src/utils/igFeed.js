import OpenAI from 'openai';

export function makeDefaultHandle(name = '') {
  return String(name)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9._]+/g, '')
    .slice(0, 30) || 'profilo_instagram';
}

export function isVideoMimeOrUrl(mime, url) {
  if (mime && mime.toLowerCase().startsWith('video/')) return true;
  if (url && /^data:video\//i.test(url)) return true;
  if (url && /\.(mp4|mov|webm|m4v)(\?|$)/i.test(url)) return true;
  return false;
}

export function needsProxy(url) {
  if (!url) return false;
  return url.includes('blob.vercel-storage.com') || url.startsWith('data:');
}

export function buildMediaProxyUrl(id, kind, { shareToken = null, v = null } = {}) {
  const params = new URLSearchParams();
  params.set('kind', kind);
  if (shareToken) params.set('share', shareToken);
  if (v) params.set('v', String(v));
  return `/api/ig-feed/media/${encodeURIComponent(id)}?${params.toString()}`;
}

export function safeParseApprovalLog(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function formatItalianDateTime(isoOrDate) {
  if (!isoOrDate) return '';
  try {
    const d = new Date(isoOrDate);
    if (isNaN(d.getTime())) return '';
    const datePart = d.toLocaleDateString('it-IT', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      timeZone: 'Europe/Rome'
    });
    const timePart = d.toLocaleTimeString('it-IT', {
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Europe/Rome'
    });
    return `${datePart} alle ${timePart}`;
  } catch {
    return '';
  }
}

export function safeParseHighlights(raw) {
  if (!raw) return [];
  try {
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch {
    return [];
  }
}

export function serializeFeed(feed, { isPublic = false, shareToken = null } = {}) {
  const tokenParam = isPublic ? shareToken : null;
  const feedVer = feed.updatedAt ? new Date(feed.updatedAt).getTime() : 1;

  const avatarSrc = feed.avatarUrl
    ? (needsProxy(feed.avatarUrl) ? buildMediaProxyUrl(feed.id, 'avatar', { shareToken: tokenParam, v: feedVer }) : feed.avatarUrl)
    : null;

  const rawHighlights = safeParseHighlights(feed.highlights);
  const highlights = rawHighlights.map((h, idx) => ({
    id: h.id || `hl_${idx}`,
    label: h.label || '',
    icon: h.icon || 'sparkles',
    bgColor: h.bgColor || '#f2e8da',
    iconColor: h.iconColor || '#7a5a42',
    coverUrl: h.coverUrl
      ? (needsProxy(h.coverUrl) ? buildMediaProxyUrl(feed.id, `hl_${idx}`, { shareToken: tokenParam, v: feedVer }) : h.coverUrl)
      : null,
    slides: Array.isArray(h.slides)
      ? h.slides.map((s, sIdx) => ({
          id: s.id || `sl_${idx}_${sIdx}`,
          text: s.text || '',
          imageUrl: s.imageUrl
            ? (needsProxy(s.imageUrl) ? buildMediaProxyUrl(feed.id, `hl_${idx}_s_${sIdx}`, { shareToken: tokenParam, v: feedVer }) : s.imageUrl)
            : null,
        }))
      : [],
  }));

  const posts = (feed.posts || []).map((p) => {
    const v = p.updatedAt ? new Date(p.updatedAt).getTime() : 1;
    const isVideo = isVideoMimeOrUrl(p.mediaMime, p.mediaUrl);
    const mediaSrc = p.mediaUrl
      ? (needsProxy(p.mediaUrl) ? buildMediaProxyUrl(p.id, 'media', { shareToken: tokenParam, v }) : p.mediaUrl)
      : '';
    const thumbSrc = p.thumbUrl
      ? (needsProxy(p.thumbUrl) ? buildMediaProxyUrl(p.id, 'thumb', { shareToken: tokenParam, v }) : p.thumbUrl)
      : (p.posterUrl
          ? (needsProxy(p.posterUrl) ? buildMediaProxyUrl(p.id, 'poster', { shareToken: tokenParam, v }) : p.posterUrl)
          : (!isVideo ? mediaSrc : ''));
    const posterSrc = p.posterUrl
      ? (needsProxy(p.posterUrl) ? buildMediaProxyUrl(p.id, 'poster', { shareToken: tokenParam, v }) : p.posterUrl)
      : thumbSrc;

    return {
      id: p.id,
      feedId: p.feedId,
      type: p.type || (isVideo ? 'reel' : 'post'),
      formatLabel: p.formatLabel || '',
      channels: p.channels || 'IG',
      topic: p.topic || '',
      objective: p.objective || '',
      storiesNote: p.storiesNote || '',
      driveUrl: p.driveUrl || '',
      ...(isPublic ? {} : { internalNote: p.internalNote || '' }),
      isAdv: Boolean(p.isAdv),
      publishStatus: p.publishStatus || 'DRAFT',
      showInGrid: p.showInGrid !== false,
      isVideo,
      mediaSrc,
      thumbSrc,
      posterSrc,
      mediaMime: p.mediaMime || null,
      caption: p.caption || '',
      captionEn: p.captionEn || '',
      location: p.location || '',
      scheduledDate: p.scheduledDate ? new Date(p.scheduledDate).toISOString().slice(0, 10) : '',
      approvalStatus: p.approvalStatus || 'DRAFT',
      approvalLocked: Boolean(p.approvalLocked),
      approvedAt: p.approvedAt ? new Date(p.approvedAt).toISOString() : null,
      approvedBy: p.approvedBy || '',
      approvalLog: safeParseApprovalLog(p.approvalLog),
      clientNote: p.clientNote || '',
      clientNoteUnread: Boolean(p.clientNoteUnread),
      clientNoteUpdatedAt: p.clientNoteUpdatedAt ? new Date(p.clientNoteUpdatedAt).toISOString() : null,
      ...(isPublic ? {} : {
        noteAssigneeId: p.noteAssigneeId || null,
        noteAssignee: p.noteAssignee ? { id: p.noteAssignee.id, name: p.noteAssignee.name, email: p.noteAssignee.email } : null
      }),
      order: p.order ?? 0,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt,
    };
  });

  const base = {
    id: feed.id,
    clientId: feed.clientId,
    clientName: feed.client?.name || feed.displayName || '',
    agencyBrand: feed.client?.agencyBrand || 'ShinyUp',
    handle: feed.handle || '',
    displayName: feed.displayName || feed.client?.name || '',
    category: feed.category || '',
    bio: feed.bio || '',
    website: feed.website || '',
    avatarSrc,
    followersCount: feed.followersCount || '0',
    followingCount: feed.followingCount || '0',
    highlights,
    bilingual: Boolean(feed.bilingual),
    shareMode: feed.shareMode || 'APPROVE',
    posts,
    updatedAt: feed.updatedAt,
  };

  if (!isPublic) {
    base.aiTonePrompt = feed.aiTonePrompt || '';
    base.sourceSheetUrl = feed.sourceSheetUrl || '';
    base.shareToken = feed.shareToken;
    base.shareEnabled = feed.shareEnabled !== false;
  }

  return base;
}

export async function translateIgCaption({ text, from = 'it', brandName = '', aiTonePrompt = '' }) {
  if (!text || !text.trim()) return '';
  if (!process.env.OPENAI_API_KEY) {
    throw new Error('Chiave OPENAI_API_KEY non configurata sul server');
  }
  const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
  const targetLang = from === 'en' ? 'Italian' : 'English';
  const sourceLang = from === 'en' ? 'English' : 'Italian';
  const toneLine = aiTonePrompt && aiTonePrompt.trim()
    ? `Brand tone of voice: ${aiTonePrompt.trim()}`
    : 'Keep the tone natural, engaging, refined and faithful to the original Instagram brand voice.';

  const systemPrompt = `You translate Instagram captions${brandName ? ` for "${brandName}"` : ''}. Translate the caption below from ${sourceLang} into ${targetLang}. ${toneLine} Keep the exact same paragraphs and line breaks. Copy every hashtag exactly as written without translating it, and preserve all emojis and @mentions. Reply with ONLY the translated caption: no quotes, no titles, no explanations.`;

  const completion = await openai.chat.completions.create({
    model: 'gpt-4o-mini',
    temperature: 0.35,
    messages: [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: text }
    ]
  });

  const out = completion.choices?.[0]?.message?.content?.trim() || '';
  return out.replace(/^["“]|["”]$/g, '');
}
