// Local persistence. Everything lives on this device only.
const P = 'dusk.';
const read = (k, d) => {
  try { const v = localStorage.getItem(P + k); return v == null ? d : JSON.parse(v); } catch { return d; }
};
const write = (k, v) => {
  try { if (v == null) localStorage.removeItem(P + k); else localStorage.setItem(P + k, JSON.stringify(v)); }
  catch { /* storage full or blocked: run without saving */ }
};

// Keep only the fields the UI needs when storing a video.
export const lite = v => v && ({
  id: v.id, title: v.title, channelId: v.channelId, channelTitle: v.channelTitle,
  publishedAt: v.publishedAt, thumb: v.thumb, thumbHi: v.thumbHi, duration: v.duration,
  views: v.views, live: v.live || '', short: !!v.short, scene: v.scene,
});

// This app's own Google OAuth client ID (public by design; it only works from natemal1231.github.io).
const DEFAULT_CLIENT_ID = '646454842691-bvi2clj1jkth07nncoovarsmqj57643r.apps.googleusercontent.com';

const dayKey = (d = new Date()) => d.toISOString().slice(0, 10);

export const store = {
  get settings() { return { clientId: DEFAULT_CLIENT_ID, hideShorts: true, region: 'US', demo: false, ...read('settings', {}) }; },
  patchSettings(p) { write('settings', { ...this.settings, ...p }); },

  get token() { return read('token', null); },
  set token(v) { write('token', v); },

  get feed() { return read('feed', null); },
  set feed(v) { write('feed', v); },

  get lastSeen() { return read('lastSeen', 0); },
  set lastSeen(v) { write('lastSeen', v); },
  get seenIds() { return new Set(read('seenIds', [])); },
  markSeen(id) { const a = read('seenIds', []).filter(x => x !== id); a.push(id); write('seenIds', a.slice(-3000)); },

  // Later queue: [{...video, snoozed, addedAt}]
  get later() { return read('later', []); },
  set later(v) { write('later', v); },
  inLater(id) { return this.later.some(x => x.id === id); },
  toggleLater(v) {
    const q = this.later;
    if (q.some(x => x.id === v.id)) { this.later = q.filter(x => x.id !== v.id); return false; }
    q.unshift({ ...lite(v), snoozed: false, addedAt: Date.now() }); this.later = q; return true;
  },

  // Watch history kept by this app: {id: {v, pos, dur, at, done}}
  get history() { return read('history', {}); },
  historyList() { return Object.values(this.history).sort((a, b) => b.at - a.at); },
  saveProgress(v, pos, dur) {
    const h = this.history; const prev = h[v.id] || {};
    const done = prev.done || (dur > 0 && pos >= dur - 20);
    h[v.id] = { v: lite(v), pos, dur: dur || v.duration || 0, at: Date.now(), done };
    const keep = Object.values(h).sort((a, b) => b.at - a.at).slice(0, 400);
    write('history', Object.fromEntries(keep.map(e => [e.v.id, e])));
  },
  markDone(v) { const h = this.history; if (h[v.id]) { h[v.id].done = true; write('history', h); } },

  // Seconds watched per day, for the "This week" card
  get watchLog() { return read('watchLog', {}); },
  logWatch(sec) { const w = this.watchLog; const k = dayKey(); w[k] = (w[k] || 0) + sec; write('watchLog', w); },
  dayKey,

  get recents() { return read('recents', []); },
  addRecent(q) { write('recents', [q, ...this.recents.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 8)); },

  // Small TTL cache for API responses, to save quota
  cacheGet(k, maxAge) { const c = read('c.' + k, null); return c && Date.now() - c.at < maxAge ? c.data : null; },
  cacheSet(k, data) { write('c.' + k, { at: Date.now(), data }); },

  current: null, // the video in the player this session

  wipe() {
    Object.keys(localStorage).filter(k => k.startsWith(P) && !k.startsWith(P + 'settings')).forEach(k => localStorage.removeItem(k));
  },
};
