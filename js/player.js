// Wrapper around YouTube's official IFrame player. Quality is chosen by YouTube
// automatically from player size and connection; the API cannot force it.
let apiReady = null;
function loadApi() {
  if (apiReady) return apiReady;
  apiReady = new Promise((resolve, reject) => {
    if (window.YT?.Player) return resolve(window.YT);
    window.onYouTubeIframeAPIReady = () => resolve(window.YT);
    const s = document.createElement('script');
    s.src = 'https://www.youtube.com/iframe_api';
    s.onerror = () => { apiReady = null; reject(new Error('Could not load the YouTube player')); };
    document.head.appendChild(s);
  });
  return apiReady;
}

export const player = {
  yt: null, id: null, timer: null, ready: false, pending: null,
  onTick: null, onEnd: null, onError: null,

  async load(id, start = 0) {
    const YT = await loadApi();
    if (this.yt) {
      if (!this.ready) { this.pending = { id, start }; return; }
      if (this.id === id) { this.play(); return; }
      this.id = id;
      this.yt.loadVideoById({ videoId: id, startSeconds: Math.floor(start) });
      return;
    }
    this.id = id;
    this.yt = new YT.Player('ytHost', {
      videoId: id, width: '100%', height: '100%',
      playerVars: { playsinline: 1, rel: 0, autoplay: 1, start: Math.floor(start), origin: location.origin },
      events: {
        onReady: () => {
          this.ready = true;
          if (this.pending) { const p = this.pending; this.pending = null; this.load(p.id, p.start); }
        },
        onStateChange: e => this.state(e.data),
        onError: e => this.onError?.(e.data),
      },
    });
  },
  state(s) {
    // 1 playing, 2 paused, 0 ended
    clearInterval(this.timer);
    if (s === 1) this.timer = setInterval(() => this.tick(5), 5000);
    if (s === 2) this.tick(0);
    if (s === 0) { this.tick(0); this.onEnd?.(); }
  },
  tick(sec) { try { this.onTick?.(this.yt.getCurrentTime(), this.yt.getDuration(), sec); } catch { /* player not ready */ } },
  time() { try { return this.yt?.getCurrentTime() || 0; } catch { return 0; } },
  pause() { try { this.yt?.pauseVideo(); } catch { /* not ready */ } },
  play() { try { this.yt?.playVideo(); } catch { /* not ready */ } },
  seek(t) { try { this.yt?.seekTo(t, true); this.yt?.playVideo(); } catch { /* not ready */ } },
};
