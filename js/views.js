// Every screen of the app. Each view renders into the main element.
import { api } from './api.js';
import { store } from './store.js';
import {
  esc, dur, ago, num, ic, playGlyph, thumb, avatar, header, gbtn, sec, row, card,
  skeletonRows, skeletonShelf, empty, remember, highlight, chapters,
} from './ui.js';

let renderId = 0;
const guard = () => { const id = ++renderId; return () => id === renderId; };
const shortName = t => (t || '').split(/[\s&]+/)[0].slice(0, 10);
const visible = vids => vids.filter(v => !(store.settings.hideShorts && v.short));
const isDone = id => !!store.history[id]?.done;

function continueItem() {
  const h = store.historyList().find(e => !e.done && e.pos > 20 && (!e.dur || e.pos < e.dur - 20));
  if (!h) return '';
  const pct = h.dur ? Math.round(h.pos / h.dur * 100) : 0;
  remember(h.v);
  return `<a class="cont glass rim sheen fade-in" href="#/watch/${esc(h.v.id)}">
    <span class="th">${thumb(h.v, { progress: false })}</span>
    <span class="cont-text"><span class="cont-label">CONTINUE · ${dur(Math.max(0, h.dur - h.pos))} LEFT</span>
    <span class="cont-title">${esc(h.v.title)}</span><span class="bar"><i style="width:${pct}%"></i></span></span>
    <span class="orb" aria-hidden="true">${playGlyph(20)}</span></a>`;
}

function dayGroup(iso) {
  const d = new Date(iso), now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const t = d.getTime();
  if (t >= start) return 'Today';
  if (t >= start - 86400e3) return 'Yesterday';
  if (t >= start - 6 * 86400e3) return 'This week';
  return 'Earlier';
}

export const views = {
  // ───────────────────────── Subs (inbox)
  async subs(el, _a, ctx) {
    const live = guard();
    const actions = gbtn('refresh', 'Refresh', ic('refresh', 19)) + gbtn('seen-all', 'Mark all seen', ic('checks', 20, 2));
    el.innerHTML = header({ title: 'Subscriptions', serif: 'Checking your channels…', actions }) + skeletonRows(5);
    let feed;
    try { feed = await api.feed(); } catch (e) { if (live()) ctx.fail(el, e); return; }
    if (!live()) return;
    if (!store.lastSeen) store.lastSeen = Date.now() - 86400e3;
    draw(feed);
    if (feed.stale) {
      ctx.spin(true);
      api.feed({ force: true }).then(f => live() && draw(f)).catch(() => {}).finally(() => ctx.spin(false));
    }

    function draw(feed) {
      const lastSeen = store.lastSeen, seen = store.seenIds;
      const vids = visible(feed.videos);
      const isNew = v => Date.parse(v.publishedAt) > lastSeen && !seen.has(v.id) && !store.history[v.id];
      const nNew = vids.filter(isNew).length;
      const sub = nNew ? `${nNew} new since you last looked` : 'All caught up';
      if (!vids.length) {
        el.innerHTML = header({ title: 'Subscriptions', serif: sub, actions }) +
          empty('Nothing here yet', 'Subscribe to a few channels on YouTube or from search, then pull fresh uploads with refresh.');
        return;
      }
      const chans = [...feed.channels].filter(c => c.latest).sort((a, b) => b.latest - a.latest).slice(0, 24);
      const rail = `<div class="rail fade-in">${chans.map(c =>
        `<a class="ch press" href="#/channel/${esc(c.id)}"><span class="ring ${c.latest > lastSeen ? 'new' : ''}"><span>${avatar(c)}</span></span><span class="ch-name">${esc(shortName(c.title))}</span></a>`).join('')}</div>`;
      const groups = {};
      for (const v of vids.slice(0, 120)) (groups[dayGroup(v.publishedAt)] ||= []).push(v);
      const body = Object.entries(groups).map(([g, list]) =>
        sec(g, `${list.filter(isNew).length ? list.filter(isNew).length + ' new' : list.length}`, { hot: list.some(isNew) }) +
        `<div class="list">${list.map(v => row(v, { isNew: isNew(v) })).join('')}</div>`).join('');
      const community = store.settings.demo ? sec('Community', 'Open', { ping: true, href: '#/community' }) : '';
      el.innerHTML = header({ title: 'Subscriptions', serif: sub, actions }) + continueItem() + rail + community + body;
    }
  },

  // ───────────────────────── Discover (built from your own channels + trending)
  discoverChip: 'all',
  async discover(el, _a, ctx) {
    const live = guard();
    this.discoverChip = ['long', 'quick', 'unwatched', 'trending'].includes(_a) ? _a : 'all';
    const chipDefs = [['all', 'For you'], ['long', 'Long watches'], ['quick', 'Quick ones'], ['unwatched', 'Unwatched'], ['trending', 'Trending']];
    const chips = () => `<div class="chips">${chipDefs.map(([k, l]) =>
      `<button type="button" class="chip" data-act="chip" data-chip="${k}" aria-pressed="${this.discoverChip === k}">${l}</button>`).join('')}</div>`;
    const head = () => header({ title: 'Discover', serif: 'From your channels, picked for tonight' }) + chips();
    el.innerHTML = head() + skeletonShelf() + skeletonShelf();
    let feed;
    try { feed = await api.feed(); } catch (e) { if (live()) ctx.fail(el, e); return; }
    if (!live()) return;
    const pool = visible(feed.videos).filter(v => !isDone(v.id) && !v.live);
    const long = pool.filter(v => v.duration >= 1200);
    const quick = pool.filter(v => v.duration > 60 && v.duration <= 480);
    const hero = pool.find(v => v.duration >= 900) || pool[0];
    const chip = this.discoverChip;

    if (chip === 'trending' || chip === 'all') {
      var trending = await api.trending().catch(() => []);
      if (!live()) return;
    }
    const shelf = (title, list, more) => list.length ? sec(title, more ? 'See all' : '', { href: more ? '#/discover/' + more : '' }) + `<div class="shelf">${list.slice(0, 12).map(v => card(v)).join('')}</div>` : '';
    let html = head();
    if (chip === 'all') {
      if (hero) {
        remember(hero);
        html += `<a class="hero fade-in" href="#/watch/${esc(hero.id)}"><span class="th">${thumb(hero, { hi: true })}</span>
          <span class="hero-cap glass rim sheen"><span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:4px">
          <span class="hero-kicker">TONIGHT'S PICK · ${dur(hero.duration)}</span><span class="hero-title">${esc(hero.title)}</span>
          <span class="card-meta">${esc(hero.channelTitle)}</span></span><span class="orb lg" aria-hidden="true">${playGlyph(22)}</span></span></a>`;
      }
      html += shelf('Long watches', long.filter(v => v !== hero), 'long') + shelf('Quick ones', quick, 'quick') + shelf('Trending', trending || []);
    } else {
      const list = chip === 'long' ? long : chip === 'quick' ? quick : chip === 'trending' ? (trending || []) : pool;
      html += list.length ? `<div class="list">${list.slice(0, 60).map(v => row(v)).join('')}</div>`
        : empty('Nothing in this mix yet', 'Try another filter, or refresh your subscriptions.');
    }
    el.innerHTML = html;
  },

  // ───────────────────────── Later queue
  async later(el) {
    guard();
    const q = store.later;
    const tonight = q.filter(v => !v.snoozed), snoozed = q.filter(v => v.snoozed);
    const mins = Math.round(tonight.reduce((a, v) => a + (v.duration || 0), 0) / 60);
    let html = header({ title: 'Later', serif: q.length ? 'Saved for a quiet moment' : 'Nothing saved yet' });
    if (!q.length) {
      el.innerHTML = html + empty('Your queue is empty', 'Tap the clock on any video to keep it here. Snooze what can wait, mark done what you watched.');
      return;
    }
    if (tonight.length) {
      html += `<div class="panel glass rim sheen fade-in" style="display:flex;align-items:center;gap:14px;padding:12px 10px 12px 20px;border-radius:32px">
        <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="font-size:15px;font-weight:600">${mins} min lined up</span>
        <span style="font-size:12.5px;color:var(--mist)">${tonight.length} video${tonight.length > 1 ? 's' : ''} · plays in order</span></span>
        <button type="button" class="btn warm" data-act="play-all" style="height:42px;border-radius:21px;padding:0 18px 0 14px">${playGlyph(16).replace('<svg', '<svg fill="currentColor"')}Play all</button></div>`;
    }
    const actions = (v, isSnoozed) => `<span class="row-acts">
      ${isSnoozed ? `<button type="button" class="gbtn glass rim" data-act="unsnooze" data-id="${esc(v.id)}" aria-label="Move back to tonight" style="color:#ffd9a8">${ic('sparkle', 18)}</button>`
        : `<button type="button" class="gbtn glass rim" data-act="snooze" data-id="${esc(v.id)}" aria-label="Snooze until the weekend" style="color:#ffd9a8">${ic('moon', 18, 1.9)}</button>`}
      <button type="button" class="gbtn glass rim" data-act="done" data-id="${esc(v.id)}" aria-label="Mark done" style="color:#cfeedd">${ic('check', 18, 2.2)}</button></span>`;
    if (tonight.length) html += sec('Tonight', String(tonight.length)) + `<div class="list">${tonight.map(v => row(v, { meta: `${esc(v.channelTitle)} · ${dur(v.duration)}`, actions: actions(v, false) })).join('')}</div>`;
    if (snoozed.length) html += sec('Snoozed', String(snoozed.length)) + `<div class="list">${snoozed.map(v => row(v, { meta: `${esc(v.channelTitle)} · ${dur(v.duration)}`, actions: actions(v, true) })).join('')}</div>`;
    el.innerHTML = html;
  },

  // ───────────────────────── You
  async you(el, _a, ctx) {
    const live = guard();
    const week = [];
    const log = store.watchLog;
    for (let i = 6; i >= 0; i--) { const d = new Date(Date.now() - i * 86400e3); week.push({ d, sec: log[store.dayKey(d)] || 0 }); }
    const total = week.reduce((a, w) => a + w.sec, 0);
    const max = Math.max(1, ...week.map(w => w.sec));
    const h = Math.floor(total / 3600), m = Math.round((total % 3600) / 60);
    const hist = store.historyList().slice(0, 15);
    const shell = me => `
      <header class="hdr fade-in" style="align-items:center">
        <span class="ring new" style="width:68px;height:68px;flex:none"><span>${avatar(me)}</span></span>
        <div class="hdr-text" style="flex:1"><h1 class="title" style="font-size:26px;margin:0">${esc(me.title)}</h1><span class="serif">${esc(me.handle || 'Signed in with Google')}</span></div>
        <div class="hdr-actions"><a class="gbtn glass rim sheen" href="#/setup" aria-label="Settings">${ic('settings', 20)}</a></div>
      </header>
      <div class="panel glass rim sheen fade-in">
        <div style="display:flex;align-items:baseline;justify-content:space-between;gap:12px">
          <span style="font-size:12px;font-weight:600;letter-spacing:.1em;color:var(--mist)">THIS WEEK</span>
          <span class="big-num">${h ? h + 'h ' : ''}${m}m</span></div>
        <div class="week" aria-hidden="true">${week.map(w => `<i class="${w.sec ? '' : 'zero'}" style="height:${Math.max(6, w.sec / max * 100)}%"></i>`).join('')}</div>
        <div class="week-days" aria-hidden="true">${week.map(w => `<span>${'SMTWTFS'[w.d.getDay()]}</span>`).join('')}</div>
        <p class="hint" style="margin-top:10px">Watched in this app. Your full YouTube history isn't shared with outside apps.</p>
      </div>
      ${hist.length ? sec('History', String(hist.length)) + `<div class="shelf">${hist.map(e => card(e.v, { meta: e.done ? 'Watched' : `${dur(Math.max(0, e.dur - e.pos))} left` })).join('')}</div>` : ''}
      <div id="pls">${sec('Playlists')}${skeletonShelf()}</div>
      <div class="menu glass rim sheen">
        <a href="#/liked"><span class="ico" style="background:rgba(255,110,125,.18);color:#ff9aa8">${ic('heart', 18, 1.9)}</span>Liked videos<span class="end">${ic('chev', 16, 2)}</span></a>
        <a href="https://www.youtube.com/feed/history" target="_blank" rel="noopener"><span class="ico" style="background:rgba(130,185,255,.16);color:#a9cdff">${ic('clock', 18, 1.9)}</span>Full history on YouTube<span class="end">${ic('ext', 16, 1.9)}</span></a>
        <a href="#/setup"><span class="ico" style="background:rgba(255,190,140,.16);color:#ffcfa6">${ic('settings', 18, 1.9)}</span>Settings<span class="end">${ic('chev', 16, 2)}</span></a>
      </div>`;
    el.innerHTML = shell({ title: 'You', handle: '', thumb: '' });
    let me;
    try { me = await api.me(); } catch (e) { if (live()) ctx.fail(el, e); return; }
    if (!live()) return;
    el.innerHTML = shell(me);
    try {
      const pls = await api.playlists();
      if (!live()) return;
      el.querySelector('#pls').innerHTML = pls.length ? sec('Playlists', String(pls.length)) + `<div class="shelf">${pls.map(p => card({ id: p.id, title: p.title, thumb: p.thumb }, { stack: true, href: '#/playlist/' + encodeURIComponent(p.id) + '/' + encodeURIComponent(p.title), meta: `${p.count} videos`, count: p.count })).join('')}</div>` : '';
      if (store.settings.demo) el.querySelectorAll('#pls .stack .th').forEach((t, i) => { t.style.background = pls[i]?.scene || ''; t.querySelector('img')?.remove(); });
    } catch { el.querySelector('#pls').innerHTML = ''; }
  },

  // ───────────────────────── Simple lists
  async liked(el, _a, ctx) { return listView(el, ctx, 'Liked videos', 'Most recent first', () => api.liked()); },
  async playlist(el, arg, ctx) {
    const [id, title = 'Playlist'] = arg.split('/').map(decodeURIComponent);
    return listView(el, ctx, title, 'Playlist', () => api.playlist(id));
  },

  // ───────────────────────── Community (demo only: not available in the YouTube API)
  async community(el) {
    guard();
    el.innerHTML = `<div style="padding:calc(var(--st) + 10px) 16px 0"><a class="gbtn glass rim sheen" href="#/subs" aria-label="Back">${ic('back', 20, 2)}</a></div>` +
      header({ title: 'Community', serif: 'Demo only' }) +
      empty('Community posts stay on YouTube', 'YouTube doesn\'t share community posts with outside apps, so in the real app each channel page links to its Community tab instead.');
  },

  // ───────────────────────── Search
  async search(el, arg, ctx) {
    const live = guard();
    const q = arg ? decodeURIComponent(arg) : '';
    const bar = `<form class="search-bar fade-in" data-form="search" role="search">
      <label class="search-field glass rim sheen">${ic('search', 20, 1.9)}<span class="sr">Search YouTube</span>
      <input name="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="Search videos and channels" value="${esc(q)}"></label>
      <a href="#/subs" style="font-size:14px;font-weight:500;padding:8px 0">Cancel</a></form>`;
    if (!q) {
      const rec = store.recents;
      el.innerHTML = bar + (rec.length ? sec('Recent') + `<div class="chips" style="flex-wrap:wrap">${rec.map(r => `<a class="chip" href="#/search/${encodeURIComponent(r)}" style="display:inline-flex;align-items:center">${esc(r)}</a>`).join('')}</div>` : '') +
        `<p class="hint" style="padding:0 24px;margin-top:22px">Each new search uses about 1% of your daily YouTube allowance. Repeat searches are free for a day.</p>`;
      if (!rec.length) setTimeout(() => el.querySelector('input')?.focus(), 250);
      return;
    }
    el.innerHTML = bar + skeletonRows(6);
    let res;
    try { res = await api.search(q); } catch (e) { if (live()) ctx.fail(el, e); return; }
    if (!live()) return;
    store.addRecent(q);
    const chs = res.channels.map(c => `<a class="ch-result glass rim sheen fade-in" href="#/channel/${esc(c.id)}">${avatar(c)}
      <span style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span style="font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(c.title)}</span>
      <span style="font-size:12px;color:var(--mist)">${c.subs != null ? num(c.subs) + ' subscribers' : esc(c.handle || 'Channel')}</span></span>${ic('chev', 18, 2)}</a>`).join('');
    const vids = visible(res.videos);
    el.innerHTML = bar + chs + (vids.length
      ? sec('Videos', String(vids.length)) + `<div class="list">${vids.map(v => row(v, { meta: `${esc(v.channelTitle)} · ${num(v.views)} views` }).replace(`<span class="row-title">${esc(v.title)}</span>`, `<span class="row-title">${highlight(v.title, q)}</span>`)).join('')}</div>`
      : empty('No videos found', 'Try fewer or different words.'));
  },

  // ───────────────────────── Channel
  channelTab: 'videos',
  async channel(el, arg, ctx) {
    const live = guard();
    const id = arg.split('/')[0];
    el.innerHTML = `<div class="banner"></div>` + skeletonRows(4);
    let c, vids;
    try { [c, vids] = await Promise.all([api.channel(id), api.uploads(id)]); } catch (e) { if (live()) ctx.fail(el, e); return; }
    if (!live()) return;
    if (!c) { el.innerHTML = empty('Channel not found'); return; }
    const tab = this.channelTab;
    const seg = `<div class="seg glass rim sheen">${[['videos', 'Videos'], ['playlists', 'Playlists'], ['about', 'About']].map(([k, l]) =>
      `<button type="button" data-act="ch-tab" data-tab="${k}" data-id="${esc(id)}" aria-pressed="${tab === k}">${l}</button>`).join('')}
      <a href="https://www.youtube.com/channel/${esc(id)}/community" target="_blank" rel="noopener">Posts ${ic('ext', 13, 2)}</a></div>`;
    let body = '';
    if (tab === 'videos') body = `<div class="grid">${visible(vids).map(v => card(v, { meta: `${num(v.views)} views · ${ago(v.publishedAt)}` })).join('')}</div>`;
    if (tab === 'about') body = `<div class="desc glass rim sheen" style="margin:18px 24px 0;width:auto">${esc(c.description || 'No description.')}</div>`;
    if (tab === 'playlists') body = `<div id="chpl">${skeletonShelf()}</div>`;
    el.innerHTML = `
      <div class="banner">${c.banner ? `<img src="${esc(c.banner)}=w1280" alt="" onerror="this.remove()">` : ''}
        <div class="banner-top"><button type="button" class="gbtn glass rim sheen" data-act="back" aria-label="Back">${ic('back', 20, 2)}</button>
        <a class="gbtn glass rim sheen" href="https://www.youtube.com/channel/${esc(id)}" target="_blank" rel="noopener" aria-label="Open on YouTube">${ic('ext', 18, 1.9)}</a></div></div>
      <div class="ch-head fade-in"><span class="ring new"><span>${avatar(c)}</span></span>
        <h1>${esc(c.title)}</h1>
        <span class="ch-sub">${esc([c.handle, c.subs != null ? num(c.subs) + ' subscribers' : '', c.videos ? num(c.videos) + ' videos' : ''].filter(Boolean).join(' · '))}</span>
        ${c.description ? `<span class="ch-bio">${esc(c.description.split('\n')[0])}</span>` : ''}
        <div class="ch-btns" id="subBtn"></div></div>${seg}${body}`;
    ctx.subscribeButton(el.querySelector('#subBtn'), id);
    if (tab === 'playlists') {
      const pls = await api.playlists(id).catch(() => []);
      if (!live()) return;
      el.querySelector('#chpl').innerHTML = pls.length ? `<div class="grid">${pls.map(p => card({ id: p.id, title: p.title, thumb: p.thumb }, { stack: true, href: '#/playlist/' + encodeURIComponent(p.id) + '/' + encodeURIComponent(p.title), meta: `${p.count} videos`, count: p.count })).join('')}</div>` : empty('No public playlists');
    }
  },
};

async function listView(el, ctx, title, sub, load) {
  const live = guard();
  const top = `<div style="padding:calc(var(--st) + 10px) 16px 0"><button type="button" class="gbtn glass rim sheen" data-act="back" aria-label="Back">${ic('back', 20, 2)}</button></div>`;
  el.innerHTML = top + header({ title, serif: sub }) + skeletonRows(6);
  let list;
  try { list = await load(); } catch (e) { if (live()) ctx.fail(el, e); return; }
  if (!live()) return;
  el.innerHTML = top + header({ title, serif: `${list.length} videos` }) +
    (list.length ? `<div class="list">${visible(list).map(v => row(v)).join('')}</div>` : empty('Nothing here yet'));
}

// ───────────────────────── Watch page body (the player itself lives in app.js)
let watchId = 0;
export async function watchBody(el, id, ctx) {
  const my = ++watchId; const live = () => my === watchId;
  el.innerHTML = `<div class="w-body"><span class="sk" style="display:block;height:22px;width:85%"></span><span class="sk" style="display:block;height:22px;width:55%;margin-top:8px"></span>${skeletonRows(3)}</div>`;
  let v;
  try { v = await api.video(id); } catch (e) { if (live()) ctx.fail(el, e); return null; }
  if (!live() || !v) return v;
  remember(v);
  const [ch, more] = await Promise.all([api.channel(v.channelId).catch(() => null), api.uploads(v.channelId).catch(() => [])]);
  if (!live()) return v;
  const chaps = chapters(v.description);
  const queue = store.later.filter(x => x.id !== id && !x.snoozed).slice(0, 4);
  const fromCh = visible(more).filter(x => x.id !== id && !queue.some(q => q.id === x.id)).slice(0, 8);
  const inLater = store.inLater(id);
  el.innerHTML = `<div class="w-body fade-in">
    <h1 class="w-title">${esc(v.title)}</h1>
    <div class="w-meta">${num(v.views)} views · ${ago(v.publishedAt)} ago${v.live === 'live' ? ' · <b style="color:#ff6b80">LIVE</b>' : ''}</div>
    <div class="w-ch"><a href="#/channel/${esc(v.channelId)}" style="display:flex;align-items:center;gap:10px;flex:1;min-width:0">${avatar(ch || { title: v.channelTitle })}
      <span class="w-ch-text"><span class="w-ch-name">${esc(v.channelTitle)}</span><span style="font-size:12px;color:var(--mist)">${ch?.subs != null ? num(ch.subs) + ' subscribers' : ''}</span></span></a>
      <span id="wSub"></span></div>
    <div class="actions">
      <button type="button" class="btn glass rim" data-act="like" data-id="${esc(id)}" aria-pressed="false" id="likeBtn">${ic('like', 18)}<span>${v.likes ? num(v.likes) : 'Like'}</span></button>
      <button type="button" class="btn ${inLater ? 'warm' : 'glass rim'}" data-act="later" data-id="${esc(id)}" aria-pressed="${inLater}">${ic('clock', 18)}${inLater ? 'In Later' : 'Later'}</button>
      <button type="button" class="btn glass rim" data-act="share">${ic('share', 18)}Share</button>
      <a class="btn glass rim" href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener">${ic('ext', 17)}YouTube</a>
    </div>
    ${chaps.length ? sec('Chapters', String(chaps.length)) + `<div class="chapters">${chaps.map(c => `<button type="button" class="chap glass rim" data-act="seek" data-t="${c.t}"><b>${dur(c.t)}</b><span>${esc(c.label)}</span></button>`).join('')}</div>` : ''}
    ${v.description ? `<button type="button" class="desc clamp glass rim" data-act="desc" aria-expanded="false">${esc(v.description)}</button>` : ''}
    <button type="button" class="cm-card glass rim sheen" data-act="comments" data-id="${esc(id)}"><span class="cm-head">Comments<span>${v.comments ? num(v.comments) : ''}</span><span style="margin-left:auto;color:var(--mist)">${ic('chev', 16, 2)}</span></span><span id="cmPeek"></span></button>
    ${queue.length ? sec('Next in Later', String(queue.length)) + `<div class="list">${queue.map(x => row(x)).join('')}</div>` : ''}
    ${fromCh.length ? sec('More from ' + v.channelTitle) + `<div class="list">${fromCh.map(x => row(x, { meta: `${num(x.views)} views · ${ago(x.publishedAt)}` })).join('')}</div>` : ''}
  </div>`;
  ctx.subscribeButton(el.querySelector('#wSub'), v.channelId, true);
  api.rating(id).then(r => { const b = el.querySelector('#likeBtn'); if (b && live()) setLiked(b, r === 'like'); }).catch(() => {});
  api.comments(id).then(c => {
    const p = el.querySelector('#cmPeek'); if (!p || !live()) return;
    const top = c.items?.[0];
    p.innerHTML = c.disabled ? '<span class="cm-peek">Comments are turned off.</span>'
      : top ? `<span class="cm-peek">${top.avatar ? avatar({ thumb: top.avatar }) : avatar({ title: top.author })}<p>${esc(top.text)}</p></span>` : '';
  }).catch(() => {});
  return v;
}

export function setLiked(btn, on) {
  btn.setAttribute('aria-pressed', String(on));
  btn.classList.toggle('warm', on);
  btn.classList.toggle('glass', !on);
}

export async function commentsSheet(host, id, order = 'relevance') {
  host.hidden = false;
  const shell = inner => `<div class="sheet" role="dialog" aria-modal="true" aria-label="Comments"><span class="grab" aria-hidden="true"></span>
    <div class="sheet-head"><h2>Comments</h2><button type="button" class="gbtn glass rim" data-act="close-sheet" aria-label="Close comments">${ic('x', 18, 2.2)}</button></div>
    <div class="chips"><button type="button" class="chip" data-act="cm-sort" data-id="${esc(id)}" data-order="relevance" aria-pressed="${order === 'relevance'}">Top</button>
    <button type="button" class="chip" data-act="cm-sort" data-id="${esc(id)}" data-order="time" aria-pressed="${order === 'time'}">Newest</button></div>
    <div class="cm-list">${inner}</div></div>`;
  host.innerHTML = shell(skeletonRows(4));
  try {
    const c = await api.comments(id, order);
    host.innerHTML = shell(c.disabled ? empty('Comments are turned off') : c.items.length ? c.items.map(x => `<div class="cm">${x.avatar ? avatar({ thumb: x.avatar }) : avatar({ title: x.author })}
      <div class="cm-body"><div class="cm-who">${esc(x.author)}<span>${ago(x.at)}</span></div><p class="cm-text">${esc(x.text)}</p>
      <div class="cm-foot"><span>${ic('like', 14)} ${num(x.likes)}</span>${x.replies ? `<a class="rep" href="https://www.youtube.com/watch?v=${esc(id)}" target="_blank" rel="noopener">${x.replies} ${x.replies > 1 ? 'replies' : 'reply'}</a>` : ''}</div></div></div>`).join('')
      : empty('No comments yet'));
  } catch (e) {
    host.innerHTML = shell(empty('Couldn\'t load comments', esc(e.message)));
  }
}
