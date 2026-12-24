/* The song itself is played by Spotify's own small player, which their rules ask for.
   https://developer.spotify.com/documentation/embeds/references/iframe-api */
let api;
function boot() {
  api ||= new Promise((ok, no) => {
    window.onSpotifyIframeApiReady = ok;
    const s = document.createElement('script');
    s.src = 'https://open.spotify.com/embed/iframe-api/v1';
    s.async = true;
    s.onerror = () => { api = null; s.remove(); no(new Error('spotify')); };
    document.head.append(s);
    setTimeout(() => no(new Error('spotify timeout')), 12000);
  });
  return api;
}

import { trackId } from '../../shared/limits.js';

export class Spotify {
  constructor(slot, url, on) {
    this.on = on; this.wanted = false; this.began = false;
    const id = trackId(url), box = document.createElement('div');
    if (!id) { on.failed(); return; }
    slot.replaceChildren(box);
    boot().then(A => {
      if (this.dead) return;
      A.createController(box, { uri: `spotify:track:${id}`, width: '100%', height: 80, theme: '0' }, c => {
        this.c = c;
        if (this.dead) { c.destroy(); return; }
        c.addListener('ready', () => { this.ready = true; if (this.wanted) this.play(); });
        c.addListener('playback_update', ({ data }) => {
          if (this.dead) return;
          if (!data.isPaused) this.began = true;
          on.playing(!data.isPaused && !data.isBuffering);
          if (data.duration) on.progress(data.position / data.duration);
        });
      });
    }).catch(() => { if (!this.dead) on.failed(); });
  }
  play() { this.wanted = true; if (!this.ready) return; this.began ? this.c.resume() : this.c.play(); }
  pause() { this.wanted = false; if (this.ready) this.c.pause(); }
  destroy() { this.dead = true; try { this.c?.destroy(); } catch { /* already gone */ } }
}
