// App shell: routing, the watch overlay, the resume bar, actions and settings.
import { store } from './store.js';
import * as auth from './auth.js';
import { api, AuthError } from './api.js';
import { views, watchBody, commentsSheet, setLiked } from './views.js';
import { player } from './player.js';
import { esc, ic, toast, recall, thumb, empty, header, playGlyph, dur } from './ui.js';

const view = document.getElementById('view');
const watchEl = document.getElementById('watch');
const sheetEl = document.getElementById('sheet');
let baseHash = '#/subs';
let watchFrom = '#/subs';
let currentId = null;
let queueMode = false;
let undo = null;

const ready = () => store.settings.demo || (store.settings.clientId && auth.validToken());
function parse(h = location.hash) {
  const s = h.replace(/^#\/?/, '') || 'subs';
  const i = s.indexOf('/');
  return i < 0 ? { name: s, arg: '' } : { name: s.slice(0, i), arg: s.slice(i + 1) };
}

// ───────── shared helpers handed to views
const ctx = {
  fail(el, e) {
    console.warn(e);
    if (e instanceof AuthError) {
      if (store.settings.clientId && auth.hasSignedIn() && !sessionStorage.getItem('dusk.silentFailed')) { auth.signIn({ silent: true }); return; }
      el.innerHTML = header({ title: 'Signed out', serif: 'Your Google session ended' }) +
        empty('Sign in to keep going', 'Web apps get a fresh Google session about every hour.', '<button type="button" class="btn solid lg" data-act="signin">Sign in with Google</button>');
      return;
    }
    if (e.reason === 'quotaExceeded') {
      el.insertAdjacentHTML('beforeend', empty('Today\'s YouTube allowance is used up', 'It resets at midnight Pacific time. Anything already loaded still works.'));
      return;
    }
    el.insertAdjacentHTML('beforeend', empty('Couldn\'t reach YouTube', esc(e.message || ''), '<button type="button" class="btn warm" data-act="retry">Try again</button>'));
  },
  spin(on) { document.querySelectorAll('[data-act=refresh]').forEach(b => b.classList.toggle('spin', on)); },
  async subscribeButton(host, channelId) {
    if (!host) return;
    let subId = null;
    try { subId = await api.subscription(channelId); } catch { host.innerHTML = ''; return; }
    host.innerHTML = subId
      ? `<button type="button" class="btn glass rim" data-act="unsub" data-id="${esc(channelId)}" data-sub="${esc(subId)}">${ic('bell', 16, 1.9)}Subscribed</button>`
      : `<button type="button" class="btn solid" data-act="sub" data-id="${esc(channelId)}">Subscribe</button>`;
  },
};

// ───────── routing
async function route() {
  const r = parse();
  if (r.name === 'watch' && r.arg) {
    if (!ready()) { location.replace('#/setup'); return; }
    openWatch(decodeURIComponent(r.arg));
    return;
  }
  const wasWatching = !watchEl.hidden;
  if (wasWatching) closeWatch();
  if (r.name !== 'setup' && !ready()) { location.replace('#/setup'); return; }
  setTab(r.name);
  document.body.classList.toggle('not-ready', !ready());
  const back = wasWatching && location.hash === baseHash && view.childElementCount;
  baseHash = location.hash || '#/subs';
  renderResume();
  if (back) return; // returning from the player keeps the page and its scroll position
  window.scrollTo(0, 0);
  if (r.name === 'setup') { setupView(view); return; }
  const fn = views[r.name];
  if (typeof fn !== 'function') { location.replace('#/subs'); return; }
  await fn.call(views, view, r.arg, ctx);
}
const rerender = () => { const r = parse(); if (r.name === 'setup') setupView(view); else views[r.name]?.call(views, view, r.arg, ctx); };

function setTab(name) {
  document.querySelectorAll('#tabs a, #searchFab').forEach(a => {
    if (a.dataset.tab === name) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
}
function badge() {
  const n = store.later.filter(v => !v.snoozed).length;
  const b = document.getElementById('laterBadge');
  b.hidden = !n; b.textContent = n > 9 ? '9+' : String(n);
}

// ───────── watch overlay
function setAmbient(v) {
  const a = watchEl.querySelector('.w-ambient');
  const src = v?.thumbHi || v?.thumb;
  a.style.backgroundImage = src ? `url("${src}")` : (v?.scene || 'none');
}
async function openWatch(id) {
  document.body.classList.add('body-watching');
  if (watchEl.hidden) { watchEl.hidden = false; watchFrom = baseHash; }
  closeSheet();
  document.getElementById('wScroll').scrollTo(0, 0);
  const demo = store.settings.demo;
  if (currentId === id && store.current?.id === id) { if (!demo) player.play(); return; }
  currentId = id;
  const v0 = recall(id);
  setAmbient(v0);
  const demoEl = document.getElementById('wDemo');
  demoEl.hidden = !demo;
  if (demo) {
    demoEl.innerHTML = `<span class="scene" style="background:${esc(v0?.scene || '')}"></span><span class="note glass rim sheen">Demo mode. Connect your Google account in Settings to play real videos.</span>`;
  } else {
    const h = store.history[id];
    const start = h && !h.done && h.pos > 10 ? h.pos - 3 : 0;
    player.load(id, start).catch(e => toast(e.message));
  }
  const v = await watchBody(document.getElementById('wBody'), id, ctx);
  if (v && currentId === id) {
    store.current = v;
    setAmbient(v);
    if (demo) { demoEl.querySelector('.scene').style.background = v.scene || ''; store.saveProgress(v, Math.round(v.duration * .35), v.duration); }
  }
}
function closeWatch() {
  if (!store.settings.demo) player.pause();
  closeSheet();
  watchEl.hidden = true;
  document.body.classList.remove('body-watching');
}
function closeSheet() { sheetEl.hidden = true; sheetEl.innerHTML = ''; }

player.onTick = (pos, d, sec) => {
  const v = store.current;
  if (!v || v.id !== player.id) return;
  store.saveProgress(v, pos, d);
  if (sec) store.logWatch(sec);
};
player.onEnd = () => {
  const v = store.current;
  if (v) store.markDone(v);
  if (!queueMode) return;
  store.later = store.later.filter(x => x.id !== v?.id);
  badge();
  const next = store.later.find(x => !x.snoozed);
  if (next) { toast('Up next from Later'); location.hash = '#/watch/' + next.id; }
  else { queueMode = false; toast('That was everything in Later'); }
};
player.onError = code => {
  const msg = { 2: 'This video link looks broken.', 5: 'This video can\'t play in the browser player.', 100: 'This video was removed or made private.', 101: 'The creator doesn\'t allow this video to play outside YouTube.', 150: 'The creator doesn\'t allow this video to play outside YouTube.', 153: 'YouTube couldn\'t verify this app. Open it from its web address.' }[code];
  toast(msg || 'The player hit a snag', code === 101 || code === 150 ? { act: 'open-yt', label: 'Open YouTube' } : null);
};

function renderResume() {
  const host = document.getElementById('resume');
  const v = store.current;
  if (!v || !watchEl.hidden) { host.innerHTML = ''; return; }
  const h = store.history[v.id];
  const pct = h?.dur ? Math.min(100, h.pos / h.dur * 100) : 0;
  host.innerHTML = `<div class="resume glass rim sheen">
    <a class="link" href="#/watch/${esc(v.id)}"><span class="th">${thumb(v, { progress: false })}</span>
    <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="font-size:13px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(v.title)}</span>
    <span style="font-size:11.5px;color:var(--mist)">Paused · ${h?.dur ? dur(Math.max(0, h.dur - h.pos)) + ' left' : esc(v.channelTitle)}</span></span></a>
    <a class="orb" href="#/watch/${esc(v.id)}" aria-label="Resume ${esc(v.title)}" style="width:44px;height:44px">${playGlyph(18)}</a>
    <button type="button" class="gbtn" data-act="dismiss-resume" aria-label="Close" style="width:40px;height:40px;color:var(--mist)">${ic('x', 16, 2.2)}</button>
    <span class="bar" aria-hidden="true"><i style="width:${pct}%"></i></span></div>`;
}

// ───────── settings / setup
function setupView(el) {
  const s = store.settings;
  const signed = !!auth.validToken();
  const status = s.demo ? 'Demo mode is on' : signed ? 'Connected to YouTube' : 'Connect your YouTube account';
  el.innerHTML = `<div class="setup fade-in">
    ${ready() ? `<button type="button" class="gbtn glass rim sheen" data-act="back" aria-label="Back" style="margin-bottom:16px">${ic('back', 20, 2)}</button>` : ''}
    <h1 class="title">${ready() ? 'Settings' : 'Welcome to Dusk'}</h1><span class="serif" style="display:block">${status}</span>
    ${!signed && s.clientId ? `<div class="panel glass rim sheen"><p class="hint" style="margin:0 0 14px;font-size:13.5px;color:#d8d3da">Sign in with the Google account you use for YouTube. Google will mention the app isn't verified yet. That's expected for a personal app, so choose Continue.</p>
      <button type="button" class="btn solid lg" data-act="signin" style="width:100%;justify-content:center">Sign in with Google</button></div>` : ''}
    <details class="panel glass rim sheen" ${s.clientId ? '' : 'open'} style="padding:12px 16px">
      <summary style="cursor:pointer;font-size:13px;font-weight:600;color:var(--mist);padding:4px 0">Google client ID</summary>
      <form data-form="setup" style="margin-top:10px">
      <div class="field"><label for="cid">Google OAuth client ID</label>
      <input id="cid" name="clientId" value="${esc(s.clientId)}" placeholder="1234…apps.googleusercontent.com" autocomplete="off" autocapitalize="off" spellcheck="false" inputmode="url"></div>
      <p class="hint">In Google Cloud, add <code>${esc(location.origin)}</code> as an authorized JavaScript origin and <code>${esc(auth.redirectUri())}</code> as an authorized redirect URI.</p>
      <button class="btn glass rim lg" type="submit" style="width:100%;justify-content:center;margin-top:14px">${signed ? 'Save' : 'Save and sign in'}</button>
      </form>
    </details>
    <div class="menu glass rim sheen" style="margin:18px 0 0">
      <button type="button" class="toggle" data-act="toggle-shorts" role="switch" aria-checked="${s.hideShorts}">Hide Shorts<span class="switch" aria-hidden="true"></span></button>
      <button type="button" class="toggle" data-act="toggle-demo" role="switch" aria-checked="${s.demo}">Try the demo<span class="switch" aria-hidden="true"></span></button>
      ${signed ? `<button type="button" data-act="refresh-all">Refresh everything<span class="end">${ic('refresh', 16)}</span></button>
      <button type="button" data-act="signout">Sign out<span class="end">${ic('out', 16)}</span></button>` : ''}
    </div>
    <p class="hint" style="padding:0 4px;margin-top:16px">Video quality is chosen by YouTube's player from your connection and screen size. For the sharpest picture, go full screen, or pick 1080p or 1440p from the gear icon in the player.</p>
    <p class="hint" style="padding:0 4px">Everything you save here (Later, history, settings) stays on this device.</p>
  </div>`;
}

// ───────── actions
function laterButtons(id, on) {
  document.querySelectorAll(`[data-act=later][data-id="${CSS.escape(id)}"]`).forEach(b => {
    b.setAttribute('aria-pressed', String(on));
    if (b.classList.contains('row-act')) { b.classList.toggle('on', on); b.setAttribute('aria-label', on ? 'Remove from Later' : 'Save for later'); }
    else { b.classList.toggle('warm', on); b.classList.toggle('glass', !on); b.innerHTML = ic('clock', 18) + (on ? 'In Later' : 'Later'); }
  });
}

document.addEventListener('click', async e => {
  if (e.target === sheetEl) { closeSheet(); return; }
  const b = e.target.closest('[data-act]');
  if (!b) return;
  const act = b.dataset.act, id = b.dataset.id;
  switch (act) {
    case 'later': {
      const v = recall(id) || (store.current?.id === id ? store.current : null);
      if (!v) return;
      const on = store.toggleLater(v);
      laterButtons(id, on); badge();
      undo = () => { store.toggleLater(v); laterButtons(id, !on); badge(); };
      toast(on ? 'Saved to Later' : 'Removed from Later', { act: 'undo', label: 'Undo' });
      break;
    }
    case 'undo': undo?.(); undo = null; document.getElementById('toast').classList.remove('show'); if (parse().name === 'later') rerender(); break;
    case 'snooze': case 'unsnooze': {
      const q = store.later; const it = q.find(x => x.id === id); if (!it) return;
      it.snoozed = act === 'snooze'; store.later = q; badge(); rerender();
      undo = () => { const q2 = store.later; const x = q2.find(y => y.id === id); if (x) { x.snoozed = act !== 'snooze'; store.later = q2; badge(); } };
      toast(act === 'snooze' ? 'Snoozed for later' : 'Moved back to tonight', { act: 'undo', label: 'Undo' });
      break;
    }
    case 'done': {
      const before = store.later; const it = before.find(x => x.id === id); if (!it) return;
      store.later = before.filter(x => x.id !== id); store.markSeen(id); badge(); rerender();
      undo = () => { store.later = before; badge(); };
      toast('Marked done', { act: 'undo', label: 'Undo' });
      break;
    }
    case 'play-all': {
      const first = store.later.find(x => !x.snoozed); if (!first) return;
      queueMode = true; location.hash = '#/watch/' + first.id; break;
    }
    case 'refresh': {
      ctx.spin(true);
      try { await api.feed({ force: true }); rerender(); } catch (err) { if (err instanceof AuthError) ctx.fail(view, err); else toast(err.reason === 'quotaExceeded' ? 'Daily YouTube allowance used up' : 'Couldn\'t refresh'); }
      ctx.spin(false); break;
    }
    case 'seen-all': store.lastSeen = Date.now(); rerender(); toast('All caught up'); break;
    case 'chip': location.hash = b.dataset.chip === 'all' ? '#/discover' : '#/discover/' + b.dataset.chip; break;
    case 'ch-tab': views.channelTab = b.dataset.tab; rerender(); break;
    case 'back': if (history.length > 1) history.back(); else location.hash = '#/subs'; break;
    case 'retry': rerender(); break;
    case 'minimize': queueMode = false; location.hash = watchFrom || '#/subs'; break;
    case 'dismiss-resume': store.current = null; currentId = null; renderResume(); break;
    case 'share': {
      const v = store.current; if (!v) return;
      const url = 'https://youtu.be/' + v.id;
      try { if (navigator.share) await navigator.share({ title: v.title, url }); else { await navigator.clipboard.writeText(url); toast('Link copied'); } } catch { /* share sheet closed */ }
      break;
    }
    case 'open-yt': if (store.current) window.open('https://www.youtube.com/watch?v=' + store.current.id, '_blank', 'noopener'); break;
    case 'like': {
      const on = b.getAttribute('aria-pressed') !== 'true';
      setLiked(b, on);
      try { await api.rate(id, on ? 'like' : 'none'); } catch { setLiked(b, !on); toast('Couldn\'t update your like'); }
      break;
    }
    case 'sub': case 'unsub': {
      const host = b.parentElement; b.disabled = true;
      try {
        if (act === 'sub') { await api.subscribe(id); toast('Subscribed'); }
        else { await api.unsubscribe(b.dataset.sub, id); undo = async () => { await api.subscribe(id); ctx.subscribeButton(host, id); }; toast('Unsubscribed', { act: 'undo', label: 'Undo' }); }
      } catch (err) { toast(err.reason === 'quotaExceeded' ? 'Daily YouTube allowance used up' : 'Couldn\'t update subscription'); }
      ctx.subscribeButton(host, id); break;
    }
    case 'seek': player.seek(Number(b.dataset.t)); document.getElementById('wScroll').scrollTo({ top: 0, behavior: 'smooth' }); break;
    case 'desc': { const open = b.classList.toggle('clamp'); b.setAttribute('aria-expanded', String(!open)); break; }
    case 'comments': commentsSheet(sheetEl, id); break;
    case 'cm-sort': commentsSheet(sheetEl, id, b.dataset.order); break;
    case 'close-sheet': closeSheet(); break;
    case 'signin': sessionStorage.removeItem('dusk.silentFailed'); auth.signIn(); break;
    case 'signout': auth.signOut(); store.wipe(); store.current = null; location.hash = '#/setup'; setupView(view); toast('Signed out'); break;
    case 'refresh-all': store.feed = null; Object.keys(localStorage).filter(k => k.startsWith('dusk.c.')).forEach(k => localStorage.removeItem(k)); toast('Fresh data on the next load'); break;
    case 'toggle-shorts': store.patchSettings({ hideShorts: !store.settings.hideShorts }); setupView(view); break;
    case 'toggle-demo': {
      const demo = !store.settings.demo;
      store.patchSettings({ demo }); store.current = null; currentId = null;
      if (demo) { location.hash = '#/subs'; toast('Demo mode on'); } else setupView(view);
      break;
    }
  }
});

document.addEventListener('submit', e => {
  const f = e.target.closest('[data-form]');
  if (!f) return;
  e.preventDefault();
  if (f.dataset.form === 'search') {
    const q = new FormData(f).get('q')?.toString().trim();
    f.querySelector('input')?.blur();
    if (q) location.hash = '#/search/' + encodeURIComponent(q);
  }
  if (f.dataset.form === 'setup') {
    const clientId = new FormData(f).get('clientId')?.toString().trim() || '';
    if (!/\.apps\.googleusercontent\.com$/.test(clientId)) { toast('That doesn\'t look like a client ID yet'); return; }
    store.patchSettings({ clientId, demo: false });
    sessionStorage.removeItem('dusk.silentFailed');
    if (!auth.validToken()) auth.signIn(); else { toast('Saved'); location.hash = '#/subs'; }
  }
});

document.addEventListener('keydown', e => { if (e.key === 'Escape') { if (!sheetEl.hidden) closeSheet(); else if (!watchEl.hidden) location.hash = watchFrom; } });

// ───────── boot
function boot() {
  const tryKind = sessionStorage.getItem('dusk.authTry');
  sessionStorage.removeItem('dusk.authTry');
  const r = auth.handleRedirect();
  if (r?.ok) sessionStorage.removeItem('dusk.silentFailed');
  if (r?.error) {
    if (tryKind === 'silent') sessionStorage.setItem('dusk.silentFailed', '1');
    else toast('Google sign-in didn\'t finish');
  }
  const s = store.settings;
  if (!s.demo && s.clientId && !auth.validToken() && auth.hasSignedIn() && !r && !sessionStorage.getItem('dusk.silentFailed')) {
    auth.signIn({ silent: true });
    return;
  }
  badge();
  window.addEventListener('hashchange', route);
  if (!location.hash || location.hash === '#') history.replaceState(null, '', '#/subs');
  route();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
}
boot();
