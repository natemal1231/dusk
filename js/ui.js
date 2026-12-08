// Small rendering helpers. Views build HTML strings from these.
import { store } from './store.js';

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function dur(sec) {
  sec = Math.round(sec || 0);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}` : `${m}:${String(s).padStart(2, '0')}`;
}
export function ago(iso) {
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (!isFinite(s)) return '';
  if (s < 3600) return Math.max(1, Math.floor(s / 60)) + 'm';
  if (s < 86400) return Math.floor(s / 3600) + 'h';
  if (s < 604800) return Math.floor(s / 86400) + 'd';
  if (s < 2629800) return Math.floor(s / 604800) + 'w';
  if (s < 31557600) return Math.floor(s / 2629800) + 'mo';
  return Math.floor(s / 31557600) + 'y';
}
export function num(n) {
  n = Number(n) || 0;
  if (n >= 1e9) return (n / 1e9).toFixed(n < 1e10 ? 1 : 0).replace(/\.0$/, '') + 'B';
  if (n >= 1e6) return (n / 1e6).toFixed(n < 1e7 ? 1 : 0).replace(/\.0$/, '') + 'M';
  if (n >= 1e3) return (n / 1e3).toFixed(n < 1e4 ? 1 : 0).replace(/\.0$/, '') + 'K';
  return String(n);
}

const sv = (d, w = 20, sw = 1.8) => `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
const P = {
  clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  checks: '<path d="M3.5 12.5l4 4 8-9"/><path d="M12.5 16.5l1 1 8-9"/>',
  refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
  moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  back: '<path d="M15 6l-6 6 6 6"/>',
  share: '<path d="M12 15V4"/><path d="M8 7l4-4 4 4"/><path d="M5 12v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6"/>',
  like: '<path d="M7 11v9H4v-9z"/><path d="M7 11l4-7c1.5 0 2.4 1.1 2 2.6L12.6 9H19a1.6 1.6 0 0 1 1.6 2l-1.6 7a2 2 0 0 1-2 1.6H7"/>',
  bell: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2.2 2.2 0 0 0 4 0"/>',
  ext: '<path d="M14 4h6v6"/><path d="M20 4l-9 9"/><path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4"/>',
  settings: '<path d="M4 7h10M18 7h2M4 17h2M10 17h10"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>',
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/>',
  out: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3"/><path d="M10 16l-4-4 4-4"/><path d="M6 12h10"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  pause: '<rect x="6.5" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none"/><rect x="13.7" y="5" width="3.8" height="14" rx="1.2" fill="currentColor" stroke="none"/>',
  sparkle: '<path d="M12 3c.8 4.6 2.4 6.2 7 7-4.6.8-6.2 2.4-7 7-.8-4.6-2.4-6.2-7-7 4.6-.8 6.2-2.4 7-7z"/>',
};
export const ic = (name, w = 20, sw = 1.8) => sv(P[name] || '', w, sw);
export const playGlyph = (w = 20) => `<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24"><path d="M8 5.5v13l11-6.5z"/></svg>`;

// Registry so action buttons can find the full video object by id.
const reg = new Map();
export const remember = v => { if (v?.id) reg.set(v.id, v); return v; };
export const recall = id => reg.get(id) || store.later.find(x => x.id === id) || store.history[id]?.v || null;

export function thumb(v, { hi = false, progress = true } = {}) {
  const src = hi ? (v.thumbHi || v.thumb) : v.thumb;
  const img = src ? `<img src="${esc(src)}" alt="" loading="lazy" decoding="async">`
    : `<span class="scene" style="background:${esc(v.scene || 'linear-gradient(135deg,#3a2240,#120c16)')}"></span>`;
  let badge = '';
  if (v.live === 'live') badge = '<span class="dur live">LIVE</span>';
  else if (v.live === 'upcoming') badge = '<span class="dur">SOON</span>';
  else if (v.duration) badge = `<span class="dur">${dur(v.duration)}</span>`;
  let prog = '';
  const h = progress && store.history[v.id];
  if (h && h.dur) prog = `<span class="prog" style="width:${h.done ? 100 : Math.min(100, Math.max(4, h.pos / h.dur * 100))}%"></span>`;
  return img + badge + prog;
}

const GRADS = ['#ffd1c1,#ff9fb8', '#bfe3ff,#9fb4ff', '#d8f5c8,#9fe0c0', '#ffe9a8,#ffc27a', '#e4d4ff,#c3b2f5', '#d9e6ee,#b9c9d6', '#ffc9a8,#ff9a8b'];
export const initials = t => (t || '?').replace(/[^\p{L}\p{N} ]/gu, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '?';
export function avatar(c, extra = '') {
  if (c?.thumb) return `<span class="av" ${extra}><img src="${esc(c.thumb)}" alt="" loading="lazy"></span>`;
  const g = GRADS[[...(c?.title || '')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % GRADS.length];
  return `<span class="av" ${extra} style="background:linear-gradient(135deg,${g})">${esc(initials(c?.title))}</span>`;
}

export function header({ title, serif = '', actions = '' }) {
  return `<header class="hdr fade-in"><div class="hdr-text"><h1 class="title">${esc(title)}</h1>${serif ? `<span class="serif">${serif}</span>` : ''}</div>${actions ? `<div class="hdr-actions">${actions}</div>` : ''}</header>`;
}
export const gbtn = (act, label, icon, extra = '') => `<button type="button" class="gbtn glass rim sheen" data-act="${act}" aria-label="${esc(label)}" ${extra}>${icon}</button>`;

export function sec(label, count = '', { hot = false, ping = false, href = '' } = {}) {
  const c = count === '' ? '' : href
    ? `<a class="sec-count ${hot ? 'hot' : ''}" href="${href}">${esc(count)}</a>`
    : `<span class="sec-count ${hot ? 'hot' : ''}">${esc(count)}</span>`;
  return `<div class="sec"><h2>${esc(label)}${ping ? '<span class="ping" role="img" aria-label="New"></span>' : ''}</h2>${c}</div>`;
}

export function row(v, { isNew = false, meta = null, actions = null } = {}) {
  remember(v);
  const h = store.history[v.id];
  const m = meta ?? `${esc(v.channelTitle)}${v.publishedAt ? ' · ' + ago(v.publishedAt) : ''}`;
  const acts = actions ?? `<button type="button" class="row-act ${store.inLater(v.id) ? 'on' : ''}" data-act="later" data-id="${esc(v.id)}" aria-label="${store.inLater(v.id) ? 'Remove from Later' : 'Save for later'}" aria-pressed="${store.inLater(v.id)}">${ic('clock', 20)}</button>`;
  return `<div class="row ${h?.done ? 'watched' : ''}"><a class="row-link" href="#/watch/${esc(v.id)}"><span class="th">${thumb(v)}</span><span class="row-text"><span class="row-title">${esc(v.title)}</span><span class="meta">${isNew ? '<i class="new-dot"></i>' : ''}<span>${m}</span></span></span></a>${acts}</div>`;
}

export function card(v, { meta = null, href = null, stack = false, count = '' } = {}) {
  if (!stack) remember(v);
  const m = meta ?? `${esc(v.channelTitle)}${v.publishedAt ? ' · ' + ago(v.publishedAt) : ''}`;
  const t = `<span class="th">${stack ? `<img src="${esc(v.thumb || '')}" alt="" loading="lazy">` : thumb(v)}${count !== '' ? `<span class="count-pill">${esc(count)}</span>` : ''}</span>`;
  return `<a class="card" href="${href || '#/watch/' + esc(v.id)}">${stack ? `<span class="stack">${t}</span>` : t}<span class="card-title">${esc(v.title)}</span>${m ? `<span class="card-meta">${m}</span>` : ''}</a>`;
}

export const skeletonRows = (n = 4) => `<div class="list">${Array.from({ length: n }, () =>
  '<div class="row"><span class="sk" style="width:128px;height:72px;border-radius:16px;flex:none"></span><span class="row-text"><span class="sk" style="height:14px;width:90%"></span><span class="sk" style="height:14px;width:60%"></span><span class="sk" style="height:11px;width:40%"></span></span></div>').join('')}</div>`;
export const skeletonShelf = () => `<div class="shelf">${Array.from({ length: 3 }, () => '<span class="card"><span class="sk" style="height:88px;border-radius:18px"></span><span class="sk" style="height:12px;width:85%"></span></span>').join('')}</div>`;

export function empty(title, body = '', btn = '') {
  return `<div class="empty glass rim sheen fade-in"><div class="serif">${title}</div>${body ? `<p>${body}</p>` : ''}${btn}</div>`;
}

let toastTimer;
export function toast(msg, action = null) {
  const el = document.getElementById('toast');
  el.innerHTML = `<span>${esc(msg)}</span>${action ? `<button type="button" class="btn warm" data-act="${action.act}" ${action.data || ''}>${esc(action.label)}</button>` : ''}`;
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? 4500 : 2600);
}
export const hideToast = () => document.getElementById('toast').classList.remove('show');

// Highlights query words inside already-escaped text.
export function highlight(text, q) {
  const words = q.split(/\s+/).filter(w => w.length > 1).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const t = esc(text);
  return words.length ? t.replace(new RegExp(`(${words.join('|')})`, 'gi'), '<span class="hl">$1</span>') : t;
}

// Chapters from a description: lines starting with a timestamp, first one at 0:00.
export function chapters(desc = '') {
  const out = [];
  for (const line of desc.split('\n')) {
    const m = line.match(/^\s*[-•▶]?\s*\(?((?:\d{1,2}:)?\d{1,2}:\d{2})\)?\s*[-–—:|]?\s*(.+)$/);
    if (!m) continue;
    const t = m[1].split(':').map(Number).reduce((a, b) => a * 60 + b, 0);
    out.push({ t, label: m[2].trim().slice(0, 60) });
  }
  return out.length >= 3 && out[0].t === 0 ? out : [];
}
