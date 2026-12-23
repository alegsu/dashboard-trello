import crypto from 'crypto';
import { prisma } from '@/utils/prisma';

export const META_GRAPH_VERSION = 'v22.0';
const GRAPH_BASE = `https://graph.facebook.com/${META_GRAPH_VERSION}`;

export const META_SETTING_KEYS = {
  ACCESS_TOKEN: 'META_BM_ACCESS_TOKEN',
  PAGE_CLIENT_MAP: 'META_BM_PAGE_CLIENT_MAP',
  MANUAL_PAGES: 'META_BM_MANUAL_PAGES'
};

export function maskSecret(token) {
  const s = String(token || '').trim();
  if (!s) return '';
  if (s.length <= 12) return `${s.slice(0, 3)}…${s.slice(-2)}`;
  return `${s.slice(0, 8)}…${s.slice(-5)}`;
}

export async function getMetaConfig() {
  const settings = await prisma.systemSetting.findMany({
    where: {
      key: {
        in: [
          META_SETTING_KEYS.ACCESS_TOKEN,
          META_SETTING_KEYS.PAGE_CLIENT_MAP,
          META_SETTING_KEYS.MANUAL_PAGES
        ]
      }
    }
  });

  const byKey = new Map(settings.map((s) => [s.key, s.value]));

  const accessToken =
    (byKey.get(META_SETTING_KEYS.ACCESS_TOKEN) || '').trim() ||
    (process.env.META_BM_ACCESS_TOKEN || '').trim();

  let pageClientMap = {};
  try {
    const raw = byKey.get(META_SETTING_KEYS.PAGE_CLIENT_MAP);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        pageClientMap = parsed;
      }
    }
  } catch {
    pageClientMap = {};
  }

  let manualPages = [];
  try {
    const raw = byKey.get(META_SETTING_KEYS.MANUAL_PAGES);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        manualPages = parsed.filter((p) => p && p.id && p.accessToken);
      }
    }
  } catch {
    manualPages = [];
  }

  return { accessToken, pageClientMap, manualPages };
}

async function graphFetchJson(url) {
  const res = await fetch(url, {
    method: 'GET',
    headers: { Accept: 'application/json' },
    cache: 'no-store'
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || data?.error) {
    const err = data?.error || {};
    const msg = err.message || `Errore HTTP ${res.status} da Meta Graph API`;
    const code = err.code ? ` (codice ${err.code})` : '';
    const e = new Error(`${msg}${code}`);
    e.metaError = err;
    e.httpStatus = res.status;
    throw e;
  }
  return data;
}

export async function testMetaToken(accessToken) {
  const token = String(accessToken || '').trim();
  if (!token) {
    throw new Error('Token Meta mancante.');
  }

  const meParams = new URLSearchParams({
    fields: 'id,name',
    access_token: token
  });
  const me = await graphFetchJson(`${GRAPH_BASE}/me?${meParams.toString()}`);

  const pages = await fetchPagesFromToken(token);
  return {
    me,
    pagesCount: pages.length,
    pages: pages.map((p) => ({
      id: p.id,
      name: p.name,
      hasInstagram: Boolean(p.instagramUsername),
      instagramUsername: p.instagramUsername || null
    }))
  };
}

async function fetchPagesFromToken(accessToken) {
  const pages = [];
  const params = new URLSearchParams({
    fields:
      'id,name,access_token,picture.type(normal){url},instagram_business_account{id,username,profile_picture_url}',
    limit: '100',
    access_token: accessToken
  });

  let nextUrl = `${GRAPH_BASE}/me/accounts?${params.toString()}`;
  let safety = 0;

  while (nextUrl && safety < 10) {
    safety += 1;
    const data = await graphFetchJson(nextUrl);
    if (Array.isArray(data?.data)) {
      for (const p of data.data) {
        if (!p?.id || !p?.access_token) continue;
        pages.push({
          id: String(p.id),
          name: p.name || `Pagina ${p.id}`,
          accessToken: p.access_token,
          pictureUrl: p.picture?.data?.url || null,
          instagramId: p.instagram_business_account?.id || null,
          instagramUsername: p.instagram_business_account?.username || null,
          source: 'system_token'
        });
      }
    }
    nextUrl = data?.paging?.next || null;
  }

  return pages;
}

export async function fetchAllManagedPages() {
  const { accessToken, pageClientMap, manualPages } = await getMetaConfig();
  const byId = new Map();

  if (accessToken) {
    const discovered = await fetchPagesFromToken(accessToken);
    for (const p of discovered) {
      byId.set(p.id, p);
    }
  }

  for (const mp of manualPages) {
    const id = String(mp.id).trim();
    if (!id || !mp.accessToken) continue;
    if (!byId.has(id)) {
      byId.set(id, {
        id,
        name: mp.name || `Pagina ${id}`,
        accessToken: mp.accessToken,
        pictureUrl: mp.pictureUrl || null,
        instagramId: null,
        instagramUsername: null,
        source: 'manual'
      });
    }
  }

  return Array.from(byId.values())
    .map((p) => ({
      ...p,
      clientId: pageClientMap[p.id] || null
    }))
    .sort((a, b) => a.name.localeCompare(b.name, 'it'));
}

function extractImagesFromPost(rawPost) {
  const seen = new Set();
  const images = [];

  const pushUrl = (url, title = '', description = '') => {
    const clean = typeof url === 'string' ? url.trim() : '';
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    images.push({ url: clean, title: title || '', description: description || '' });
  };

  const attachments = rawPost?.attachments?.data || [];
  let mediaType = 'text';

  for (const att of attachments) {
    if (att?.media_type) {
      mediaType = att.media_type;
    }

    const subs = att?.subattachments?.data || [];
    if (subs.length > 0) {
      mediaType = 'album';
      for (const sub of subs) {
        if (sub?.media?.image?.src) {
          pushUrl(sub.media.image.src, sub.title, sub.description);
        }
      }
    } else if (att?.media?.image?.src) {
      pushUrl(att.media.image.src, att.title, att.description);
    }
  }

  if (images.length === 0 && rawPost?.full_picture) {
    pushUrl(rawPost.full_picture);
    if (mediaType === 'text') mediaType = 'photo';
  }

  return { images, mediaType };
}

export function computePostContentHash({ message, imageUrls, scheduledTime }) {
  // Normalize image URLs by stripping volatile Meta query params (oe, oh, _nc_sid)
  // while keeping the asset pathname so the hash stays stable across Meta signed-URL refreshes.
  const normalizedImages = (imageUrls || []).map((u) => {
    try {
      const parsed = new URL(u);
      return `${parsed.origin}${parsed.pathname}`;
    } catch {
      return String(u || '');
    }
  });

  const payload = JSON.stringify({
    message: String(message || '').trim(),
    images: normalizedImages,
    scheduledTime: scheduledTime ? new Date(scheduledTime).toISOString() : null
  });

  return crypto.createHash('sha256').update(payload).digest('hex');
}

function pickVideoThumbnails(video, maxFrames = 4) {
  const thumbs = Array.isArray(video?.thumbnails?.data) ? video.thumbnails.data : [];
  const images = [];
  const seen = new Set();

  const pushImg = (url, label) => {
    const clean = typeof url === 'string' ? url.trim() : '';
    if (!clean || seen.has(clean)) return;
    seen.add(clean);
    images.push({ url: clean, title: label || '', description: '' });
  };

  if (thumbs.length > 0) {
    // Preferred cover first
    const preferred = thumbs.find((t) => t?.is_preferred && t?.uri);
    if (preferred) {
      pushImg(preferred.uri, 'Copertina Reel/Video');
    }
    // Evenly sample remaining keyframes so Vision can inspect in-video text overlays
    const others = thumbs.filter((t) => t?.uri && t !== preferred);
    const remainingSlots = Math.max(0, maxFrames - images.length);
    if (others.length > 0 && remainingSlots > 0) {
      const step = Math.max(1, Math.floor(others.length / remainingSlots));
      for (let i = 0; i < others.length && images.length < maxFrames; i += step) {
        pushImg(others[i].uri, `Frame video ${images.length + 1}`);
      }
    }
  } else if (video?.picture) {
    pushImg(video.picture, 'Anteprima Video');
  }

  return images;
}

export async function fetchScheduledPostsForPage(page) {
  const postsParams = new URLSearchParams({
    fields:
      'id,message,scheduled_publish_time,created_time,full_picture,permalink_url,attachments{media,media_type,title,description,url,subattachments{media,media_type,title,description,url}}',
    limit: '50',
    access_token: page.accessToken
  });

  const videosParams = new URLSearchParams({
    fields:
      'id,title,description,published,status,picture,thumbnails{uri,is_preferred,width,height},permalink_url,created_time,updated_time,post_id',
    limit: '30',
    access_token: page.accessToken
  });

  const postsUrl = `${GRAPH_BASE}/${encodeURIComponent(page.id)}/scheduled_posts?${postsParams.toString()}`;
  const videosUrl = `${GRAPH_BASE}/${encodeURIComponent(page.id)}/videos?${videosParams.toString()}`;

  const [postsRes, videosRes] = await Promise.allSettled([
    graphFetchJson(postsUrl),
    graphFetchJson(videosUrl)
  ]);

  if (postsRes.status === 'rejected' && videosRes.status === 'rejected') {
    throw postsRes.reason;
  }

  const results = [];
  const seenIds = new Set();

  // 1. Classic Facebook scheduled posts (photos, carousels, text, links)
  const rawPosts =
    postsRes.status === 'fulfilled' && Array.isArray(postsRes.value?.data)
      ? postsRes.value.data
      : [];

  for (const raw of rawPosts) {
    const metaPostId = String(raw.id);
    seenIds.add(metaPostId);

    const scheduledTime = raw.scheduled_publish_time
      ? new Date(Number(raw.scheduled_publish_time) * 1000).toISOString()
      : null;

    const { images, mediaType } = extractImagesFromPost(raw);
    const imageUrls = images.map((i) => i.url);
    const message = String(raw.message || '');
    const contentHash = computePostContentHash({ message, imageUrls, scheduledTime });

    const permalinkUrl =
      raw.permalink_url ||
      `https://business.facebook.com/latest/content_calendar?asset_id=${encodeURIComponent(page.id)}`;

    results.push({
      metaPostId,
      pageId: page.id,
      pageName: page.name,
      pagePictureUrl: page.pictureUrl || null,
      instagramUsername: page.instagramUsername || null,
      clientId: page.clientId || null,
      message,
      scheduledTime,
      createdTime: raw.created_time || null,
      mediaType,
      images,
      imageUrls,
      permalinkUrl,
      contentHash
    });
  }

  // 2. Scheduled / Unpublished Reels & Videos (Business Suite stores scheduled Reels & video carousels here!)
  const rawVideos =
    videosRes.status === 'fulfilled' && Array.isArray(videosRes.value?.data)
      ? videosRes.value.data
      : [];

  // Group unpublished videos that share the same parent post_id (e.g. multi-video carousels)
  const videoGroups = new Map();
  for (const vid of rawVideos) {
    const isUnpublished =
      vid?.published === false || vid?.status?.publishing_phase?.status === 'scheduled';
    if (!isUnpublished) continue;

    const fullPostId = vid.post_id ? `${page.id}_${vid.post_id}` : null;
    if (fullPostId && seenIds.has(fullPostId)) continue;

    const groupKey = fullPostId || `video_${vid.id}`;
    if (!videoGroups.has(groupKey)) {
      videoGroups.set(groupKey, { fullPostId, videos: [] });
    }
    videoGroups.get(groupKey).videos.push(vid);
  }

  for (const [groupKey, group] of videoGroups.entries()) {
    if (seenIds.has(groupKey)) continue;
    seenIds.add(groupKey);

    const { fullPostId, videos } = group;
    const primaryVid = videos[0];

    // If videos have no description or belong to a parent post_id, fetch the parent post for its caption & photo attachments
    let parentPost = null;
    const anyVideoHasDesc = videos.some((v) => String(v.description || v.title || '').trim().length > 0);
    if (fullPostId && (!anyVideoHasDesc || videos.length > 1)) {
      try {
        const pParams = new URLSearchParams({
          fields:
            'id,message,scheduled_publish_time,created_time,permalink_url,full_picture,attachments{media,media_type,title,description,url,subattachments{media,media_type,title,description,url}}',
          access_token: page.accessToken
        });
        parentPost = await graphFetchJson(
          `${GRAPH_BASE}/${encodeURIComponent(fullPostId)}?${pParams.toString()}`
        );
      } catch {
        parentPost = null;
      }
    }

    const isMultiVideo = videos.length > 1;
    const isReel =
      !isMultiVideo &&
      typeof primaryVid.permalink_url === 'string' &&
      primaryVid.permalink_url.includes('/reel/');

    const scheduledTime = parentPost?.scheduled_publish_time
      ? new Date(Number(parentPost.scheduled_publish_time) * 1000).toISOString()
      : primaryVid?.status?.publishing_phase?.publish_time
        ? new Date(Number(primaryVid.status.publishing_phase.publish_time) * 1000).toISOString()
        : null;

    // Collect images: for multi-video carousel take cover of each video (+ parent attachments); for single Reel take cover + keyframes
    const images = [];
    const seenImgUrls = new Set();
    const pushUniqueImg = (img) => {
      if (!img?.url || seenImgUrls.has(img.url)) return;
      seenImgUrls.add(img.url);
      images.push(img);
    };

    if (parentPost) {
      const parentMedia = extractImagesFromPost(parentPost);
      for (const img of parentMedia.images) pushUniqueImg(img);
    }

    if (isMultiVideo) {
      for (let idx = 0; idx < videos.length && images.length < 8; idx++) {
        const cover = pickVideoThumbnails(videos[idx], 1);
        for (const img of cover) {
          pushUniqueImg({ ...img, title: `Slide video #${idx + 1}` });
        }
      }
    } else {
      const frames = pickVideoThumbnails(primaryVid, 4);
      for (const img of frames) pushUniqueImg(img);
    }

    const imageUrls = images.map((i) => i.url);
    const message = String(
      parentPost?.message ||
        videos.map((v) => v.description || v.title || '').find((t) => t.trim()) ||
        ''
    );
    const contentHash = computePostContentHash({ message, imageUrls, scheduledTime });

    const permalinkUrl = parentPost?.permalink_url
      ? parentPost.permalink_url
      : primaryVid.permalink_url
        ? primaryVid.permalink_url.startsWith('http')
          ? primaryVid.permalink_url
          : `https://www.facebook.com${primaryVid.permalink_url}`
        : `https://business.facebook.com/latest/content_calendar?asset_id=${encodeURIComponent(page.id)}`;

    results.push({
      metaPostId: groupKey,
      pageId: page.id,
      pageName: page.name,
      pagePictureUrl: page.pictureUrl || null,
      instagramUsername: page.instagramUsername || null,
      clientId: page.clientId || null,
      message,
      scheduledTime,
      createdTime: parentPost?.created_time || primaryVid.created_time || null,
      mediaType: isMultiVideo ? 'album' : isReel ? 'reel' : 'video',
      images,
      imageUrls,
      permalinkUrl,
      contentHash
    });
  }

  return results;
}

export async function downloadImageAsDataUrl(imageUrl, timeoutMs = 12000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(imageUrl, {
      method: 'GET',
      signal: controller.signal,
      headers: {
        'User-Agent': 'GestionAle-MetaQA/1.0'
      }
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const contentType = res.headers.get('content-type') || 'image/jpeg';
    const arrayBuffer = await res.arrayBuffer();
    // Guard against huge payloads (> 12 MB)
    if (arrayBuffer.byteLength > 12 * 1024 * 1024) {
      throw new Error('Immagine troppo grande (>12MB)');
    }
    const base64 = Buffer.from(arrayBuffer).toString('base64');
    const cleanMime = contentType.split(';')[0].trim() || 'image/jpeg';
    return `data:${cleanMime};base64,${base64}`;
  } finally {
    clearTimeout(timer);
  }
}
