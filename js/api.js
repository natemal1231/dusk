// YouTube Data API v3 layer. Official API only, with caching to stay inside the daily quota.
import { store } from './store.js';
import { validToken } from './auth.js';
import { demo } from './demo.js';

const BASE = 'https://www.googleapis.com/youtube/v3/';
export class AuthError extends Error {}
const isDemo = () => store.settings.demo;

async function yt(path, params = {}, { method = 'GET', body } = {}) {
  const token = validToken();
  if (!token) throw new AuthError('signin');
  const r = await fetch(BASE + path + '?' + new URLSearchParams(params), {
    method,
    headers: { Authorization: 'Bearer ' + token, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (r.status === 401) { store.token = null; throw new AuthError('signin'); }
  if (r.status === 204) return null;
  const j = await r.json().catch(() => null);
  if (!r.ok) {
    const e = new Error(j?.error?.message || r.statusText || 'Request failed');
    e.reason = j?.error?.errors?.[0]?.reason || ''; e.status = r.status;
    throw e;
  }
  return j;
}

async function paginate(path, params, max = 20) {
  const out = []; let pageToken = '';
  for (let i = 0; i < max; i++) {
    const j = await yt(path, { ...params, ...(pageToken ? { pageToken } : {}) });
    out.push(...(j.items || []));
    if (!j.nextPageToken) break;
    pageToken = j.nextPageToken;
  }
  return out;
}

async function pool(items, n, fn) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

const chunk = (a, n) => Array.from({ length: Math.ceil(a.length / n) }, (_, i) => a.slice(i * n, i * n + n));
const pick = (t = {}, order) => { for (const k of order) if (t[k]?.url) return t[k].url; return ''; };
export function parseDur(iso = '') {
  const m = iso.match(/P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  return m ? (+m[1] || 0) * 86400 + (+m[2] || 0) * 3600 + (+m[3] || 0) * 60 + (+m[4] || 0) : 0;
}

function norm(it, keepDesc = false) {
  const s = it.snippet || {}, d = parseDur(it.contentDetails?.duration);
  const title = s.title || '';
  return {
    id: it.id, title, channelId: s.channelId, channelTitle: s.channelTitle, publishedAt: s.publishedAt,
    thumb: pick(s.thumbnails, ['high', 'medium', 'standard', 'default']),
    thumbHi: pick(s.thumbnails, ['maxres', 'standard', 'high', 'medium']),
    duration: d, views: +it.statistics?.viewCount || 0, likes: +it.statistics?.likeCount || 0,
    comments: +it.statistics?.commentCount || 0,
    live: s.liveBroadcastContent && s.liveBroadcastContent !== 'none' ? s.liveBroadcastContent : '',
    short: (d > 0 && d <= 60) || /#shorts?\b/i.test(title),
    description: keepDesc ? s.description || '' : undefined,
  };
}

async function videosById(ids, keepDesc = false) {
  const res = await pool(chunk(ids, 50), 3, b => yt('videos', { part: 'snippet,contentDetails,statistics', id: b.join(','), maxResults: 50 }));
  const byId = new Map(res.flatMap(j => j.items || []).map(it => [it.id, norm(it, keepDesc)]));
  return ids.map(id => byId.get(id)).filter(Boolean);
}

const cached = async (key, ttl, fn) => {
  const hit = store.cacheGet(key, ttl);
  if (hit) return hit;
  const data = await fn(); store.cacheSet(key, data); return data;
};

export const api = {
  // Subscriptions inbox: latest uploads from every channel you follow, merged by date.
  // Cost: about 1 unit per channel, plus a few for paging. Cached for 20 minutes.
  async feed({ force = false } = {}) {
    if (isDemo()) return demo.feed();
    const c = store.feed;
    if (c && !force) return { ...c, stale: Date.now() - c.at > 20 * 60e3 };
    const subs = await paginate('subscriptions', { part: 'snippet', mine: 'true', maxResults: 50, order: 'alphabetical' });
    const channels = subs.map(s => ({
      id: s.snippet.resourceId.channelId, title: s.snippet.title,
      thumb: pick(s.snippet.thumbnails, ['medium', 'default', 'high']), latest: 0,
    }));
    const lists = await pool(channels, 8, async ch => {
      try {
        const j = await yt('playlistItems', { part: 'contentDetails', playlistId: 'UU' + ch.id.slice(2), maxResults: 6 });
        return (j.items || []).map(i => ({ id: i.contentDetails.videoId, at: Date.parse(i.contentDetails.videoPublishedAt || 0), ch: ch.id }));
      } catch (e) { if (e instanceof AuthError) throw e; return []; }
    });
    const recent = lists.flat().filter(x => x.at).sort((a, b) => b.at - a.at).slice(0, 180);
    const videos = (await videosById(recent.map(x => x.id))).sort((a, b) => Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
    for (const ch of channels) ch.latest = Math.max(0, ...videos.filter(v => v.channelId === ch.id).map(v => Date.parse(v.publishedAt)));
    const feed = { at: Date.now(), videos, channels };
    store.feed = feed;
    return { ...feed, stale: false };
  },

  async trending() {
    if (isDemo()) return demo.trending();
    const region = store.settings.region || 'US';
    return cached('trend.' + region, 60 * 60e3, async () => {
      const j = await yt('videos', { part: 'snippet,contentDetails,statistics', chart: 'mostPopular', regionCode: region, maxResults: 24 });
      return (j.items || []).map(it => norm(it)).filter(v => !v.short);
    });
  },

  async video(id) {
    if (isDemo()) return demo.video(id);
    return cached('v.' + id, 30 * 60e3, async () => (await videosById([id], true))[0] || null);
  },

  async channel(id) {
    if (isDemo()) return demo.channel(id);
    return cached('ch.' + id, 6 * 60 * 60e3, async () => {
      const j = await yt('channels', { part: 'snippet,statistics,brandingSettings', id });
      const c = j.items?.[0];
      if (!c) return null;
      return {
        id: c.id, title: c.snippet.title, handle: c.snippet.customUrl || '',
        thumb: pick(c.snippet.thumbnails, ['high', 'medium', 'default']),
        banner: c.brandingSettings?.image?.bannerExternalUrl || '',
        subs: c.statistics.hiddenSubscriberCount ? null : +c.statistics.subscriberCount,
        videos: +c.statistics.videoCount || 0, description: c.snippet.description || '',
      };
    });
  },

  async uploads(id, n = 24) {
    if (isDemo()) return demo.uploads(id);
    return cached('up.' + id, 30 * 60e3, async () => {
      const j = await yt('playlistItems', { part: 'contentDetails', playlistId: 'UU' + id.slice(2), maxResults: n });
      return videosById((j.items || []).map(i => i.contentDetails.videoId));
    });
  },

  async me() {
    if (isDemo()) return demo.me();
    return cached('me', 24 * 60 * 60e3, async () => {
      const j = await yt('channels', { part: 'snippet', mine: 'true' });
      const c = j.items?.[0];
      return c ? { id: c.id, title: c.snippet.title, handle: c.snippet.customUrl || '', thumb: pick(c.snippet.thumbnails, ['high', 'medium', 'default']) }
        : { id: '', title: 'You', handle: '', thumb: '' };
    });
  },

  async playlists(channelId = null) {
    if (isDemo()) return demo.playlists();
    return cached('pl.' + (channelId || 'mine'), 30 * 60e3, async () => {
      const j = await yt('playlists', { part: 'snippet,contentDetails', maxResults: 25, ...(channelId ? { channelId } : { mine: 'true' }) });
      return (j.items || []).map(p => ({ id: p.id, title: p.snippet.title, count: p.contentDetails.itemCount, thumb: pick(p.snippet.thumbnails, ['high', 'medium', 'default']) }));
    });
  },

  async playlist(id) {
    if (isDemo()) return demo.playlist(id);
    return cached('pli.' + id, 15 * 60e3, async () => {
      const j = await yt('playlistItems', { part: 'contentDetails', playlistId: id, maxResults: 50 });
      return videosById((j.items || []).map(i => i.contentDetails.videoId));
    });
  },

  async liked() {
    if (isDemo()) return demo.liked();
    const j = await yt('videos', { part: 'snippet,contentDetails,statistics', myRating: 'like', maxResults: 40 });
    return (j.items || []).map(it => norm(it));
  },

  // Search costs 100 units (about 1% of the default daily quota), so results are cached for a day.
  async search(q) {
    if (isDemo()) return demo.search(q);
    return cached('s.' + q.toLowerCase(), 24 * 60 * 60e3, async () => {
      const j = await yt('search', { part: 'snippet', q, type: 'video,channel', maxResults: 25, safeSearch: 'none' });
      const items = j.items || [];
      const vids = items.filter(i => i.id.kind === 'youtube#video').map(i => i.id.videoId);
      const chIds = items.filter(i => i.id.kind === 'youtube#channel').map(i => i.id.channelId).slice(0, 3);
      const [videos, chs] = await Promise.all([
        vids.length ? videosById(vids) : [],
        chIds.length ? yt('channels', { part: 'snippet,statistics', id: chIds.join(',') }) : { items: [] },
      ]);
      const channels = (chs.items || []).map(c => ({
        id: c.id, title: c.snippet.title, handle: c.snippet.customUrl || '',
        thumb: pick(c.snippet.thumbnails, ['medium', 'default', 'high']),
        subs: c.statistics.hiddenSubscriberCount ? null : +c.statistics.subscriberCount,
      }));
      return { videos, channels };
    });
  },

  async comments(id, order = 'relevance') {
    if (isDemo()) return demo.comments(id);
    try {
      const j = await yt('commentThreads', { part: 'snippet', videoId: id, maxResults: 30, order, textFormat: 'plainText' });
      return {
        items: (j.items || []).map(t => {
          const c = t.snippet.topLevelComment.snippet;
          return { author: c.authorDisplayName, avatar: c.authorProfileImageUrl, text: c.textOriginal || c.textDisplay, likes: c.likeCount, replies: t.snippet.totalReplyCount, at: c.publishedAt };
        }),
      };
    } catch (e) {
      if (e.reason === 'commentsDisabled') return { disabled: true, items: [] };
      throw e;
    }
  },

  async rating(id) {
    if (isDemo()) return 'none';
    const j = await yt('videos/getRating', { id });
    return j.items?.[0]?.rating || 'none';
  },
  async rate(id, rating) { if (!isDemo()) await yt('videos/rate', { id, rating }, { method: 'POST' }); },

  async subscription(channelId) {
    if (isDemo()) return localStorage.getItem('dusk.demoUnsub.' + channelId) ? null : 'demo';
    const j = await yt('subscriptions', { part: 'id', mine: 'true', forChannelId: channelId });
    return j.items?.[0]?.id || null;
  },
  async subscribe(channelId) {
    if (isDemo()) { localStorage.removeItem('dusk.demoUnsub.' + channelId); return 'demo'; }
    const j = await yt('subscriptions', { part: 'snippet' }, { method: 'POST', body: { snippet: { resourceId: { kind: 'youtube#channel', channelId } } } });
    store.feed = null;
    return j.id;
  },
  async unsubscribe(subId, channelId) {
    if (isDemo()) { localStorage.setItem('dusk.demoUnsub.' + channelId, '1'); return; }
    await yt('subscriptions', { id: subId }, { method: 'DELETE' });
    store.feed = null;
  },
};
