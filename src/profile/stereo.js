import { h } from '../lib/dom.js';
import { fa } from '../copy/fa.js';
import { load } from '../wall/textures.js';
import { Spotify } from './spotify.js';

/* The radio in a profile: the 3D scene, the buttons under it, and where the sound comes from. */
export class Stereo {
  constructor(sound) {
    this.sound = sound;
    const t = fa.deck;
    this.cv = h('canvas', { class: 'radio', role: 'img', 'aria-label': t.label });
    this.main = h('button', { class: 'btn', onclick: () => this.act(this.main.dataset.do) });
    this.second = h('button', { class: 'btn paper', onclick: () => this.act(this.second.dataset.do) });
    this.keys = h('div', { class: 'keys' }, this.main, this.second);
    this.song = h('p', { class: 'song' });
    this.tip = h('p', { class: 'tip' }, t.tip);
    this.slot = h('div', { class: 'spotify' });
    this.hintEl = h('div', { class: 'whatis', role: 'status' });
    // the two knobs for people who do not use a pointer
    this.vol = h('input', { type: 'range', class: 'sr', min: '0', max: '10', step: '1', 'aria-label': t.volume, oninput: () => { this.player?.setVolume(this.vol.value / 10); this.loud(this.vol.value / 10); }, onfocus: () => this.player?.hint('knob-l'), onblur: () => this.player?.hint(null) });
    this.dial = h('input', { type: 'range', class: 'sr', min: '0', max: '90', step: '1', 'aria-label': t.tune, oninput: () => { this.player?.setTune(this.dial.value / 90); this.tuning(this.dial.value / 90); }, onfocus: () => this.player?.hint('knob-r'), onblur: () => this.player?.hint(null) });
    this.el = h('section', { class: 'stereo', 'aria-label': t.label }, h('div', { class: 'set' }, this.cv, this.vol, this.dial, this.hintEl), this.keys, this.song, this.slot, this.tip);
  }

  async start() {
    this.leaving ||= document.addEventListener('visibilitychange', () => { if (document.hidden) { this.off(); if (this.guest?.song?.demo) this.on(false); } }) || true;
    this.dead = false;
    if (this.player) return;
    const { Player } = await import('../player/player.js');
    if (this.dead) return;
    const p = this.player = new Player(this.cv, { sound: this.sound, on: { want: k => this.want(k), state: () => { this.paint(); this.explain(); }, volume: v => this.loud(v), tune: k => this.tuning(k), tuned: (k, tap) => this.tuned(k, tap),
      hint: w => { this.about = w; this.explain(); }, place: (x, y) => this.label(x, y) } });
    if (import.meta.env.DEV) window.__player = p;
    try { await p.init(); } catch (e) { console.warn('radio', e); this.player = null; this.el.classList.add('no-radio'); return; }
    this.el.classList.add('ready');
  }

  /** guest: { first, last, tape, song: { title, by, cover, url, demo } | null } */
  async set(guest) {
    const { song } = guest, turn = (this.turn = (this.turn || 0) + 1), name = guest.first;
    this.guest = guest;
    this.off();
    this.on(false);
    this.slot.replaceChildren(); this.spotify?.destroy(); this.spotify = null;
    this.song.textContent = song ? song.title : fa.deck.noSong(name);
    this.keys.hidden = this.tip.hidden = !song;
    this.el.classList.toggle('no-song', !song);
    await this.start();
    if (turn !== this.turn || !this.player) { if (song?.url) this.embed(song); return; }
    const p = this.player;
    p.tape.visible = p.shade.visible = !!song;
    if (song) {
      const cover = song.cover ? await load(song.cover).catch(() => null) : null;
      if (turn !== this.turn) return;
      p.put('top'); p.shade.material.opacity = 1;
      p.setSong({ title: song.title, by: song.by || '', cover, from: fa.deck.from(name) }, guest.tape);
      if (song.url && !song.demo) this.embed(song);
    }
    p.resize();
    this.paint();
  }

  embed(song) {
    this.spotify = new Spotify(this.slot, song.url, {
      playing: on => this.on(on),
      progress: k => this.player?.setProgress(k),
      failed: () => { this.on(false); this.slot.replaceChildren(h('p', {}, fa.deck.spotify, ' ', h('a', { href: song.url, target: '_blank', rel: 'noopener noreferrer' }, fa.deck.openSpotify))); },
    });
  }

  loud(v) { this.vol.value = Math.round(v * 10); this.sound.volume(v); this.explain(); }
  /* Turning the tuner makes it a radio: the cassette stops, and there is noise until the needle meets a station. */
  tuning(k) {
    if (this.playing) this.want('stop');
    if (!this.radio) this.player?.setRadio(true);
    this.dial.value = Math.round(k * 90);
    this.station = this.sound.radio(k); this.radio = true;
    this.paint(); this.explain();
  }
  /* Let go beside a station and the needle slips onto it. A tap goes on to the next one. */
  tuned(k, tap) {
    const { sound } = this, p = this.player;
    let to = sound.near(k).at;
    if (tap) to = [1.5, 3.5, 5.5, 7.5].map(n => n / 9).find(a => a > k + 0.02) ?? 1.5 / 9;
    else if (Math.abs(to - k) > 0.05) return;
    const from = k, n = tap ? 14 : 5;
    clearInterval(this.slip);
    let i = 0;
    this.slip = setInterval(() => { i++; const q = i / n, v = from + (to - from) * q * q * (3 - 2 * q); p.setTune(v); this.tuning(v); if (i >= n) clearInterval(this.slip); }, 45);
  }
  off() { clearInterval(this.slip); if (!this.radio) return; this.radio = false; this.station = null; this.sound.radioOff(); this.player?.setRadio(false); }

  /* Above the part, but never past the edge of the screen: the little arrow keeps pointing at the part. */
  label(x, y) {
    const e = this.hintEl, w = e.offsetWidth / 2 + 8, box = this.cv.getBoundingClientRect(), at = Math.min(Math.max(x, w - box.left), document.documentElement.clientWidth - box.left - w);
    e.style.left = `${at}px`; e.style.top = `${y}px`; e.style.setProperty('--to', `${x - at}px`);
  }
  /* The paper label above whatever is under the finger. */
  explain() {
    const w = this.about, p = this.player, t = fa.deck.what, e = this.hintEl;
    if (!w || !p) { e.classList.remove('on'); return; }
    const deck = p.state === 'deck', has = !!this.guest?.song, spot = has && !this.guest.song.demo;
    let text, more = null, gauge = null;
    if (w === 'play') text = !has ? t.playRadio : this.playing ? t.playing : deck ? t.play : t.playTop;
    else if (w === 'stop') text = this.playing || this.radio ? t.stop : t.stopped;
    else if (w === 'eject' || w === 'door') text = deck ? t.eject : t.door;
    else if (w === 'tape') { text = p.state === 'hand' ? t.tapeHand : t.tape; more = p.state === 'hand' ? t.tapeHandMore : t.tapeMore; } else if (w === 'knob-l') {
      const v = Math.round(p.volume * 10);
      text = v ? t.volume(fa.digits(v)) : t.silent; more = spot && !this.radio ? t.volumeSpotify : t.volumeMore;
      gauge = h('i', { class: 'gauge' }, Array.from({ length: 10 }, (_, i) => h('b', { class: i < v ? 'in' : '', style: { height: `${7 + i * 2}px` } })));
    } else { text = this.radio ? (this.station ? t.station[this.station.tune] : t.noise) : t.tune; more = t.tuneMore; gauge = h('i', { class: 'band' }, h('b', { style: { left: `${p.tune * 100}%` } })); }
    const key = [w, text, more, p.volume.toFixed(2), p.tune.toFixed(3)].join();
    if (key !== e.dataset.key) { e.dataset.key = key; e.replaceChildren(...[h('strong', {}, text), gauge, more && h('span', {}, more)].filter(Boolean)); }
    e.classList.add('on');
  }

  want(k) {
    const { song } = this.guest || {};
    this.off();
    if (!song) { if (k === 'play') this.tuned(this.player ? this.player.tune : 0.3, true); return; }
    if (k === 'play') {
      if (song.demo) { this.sound.play(song.demo); this.on(true); this.run(); } else this.spotify?.play();
    } else { this.sound.stop(); this.spotify?.pause(); this.on(false); }
  }
  /* A made-up tune has no length, so its tape runs for three minutes. */
  run() { clearInterval(this.timer); this.timer = setInterval(() => { if (this.playing) this.player?.setProgress((this.player.progress + 1 / 180) % 1); }, 1000); }
  on(v) { this.playing = v; if (this.player && this.player.playing !== v) this.player.setPlaying(v); this.paint(); this.explain(); }

  act(what) {
    const p = this.player;
    if (!p) return this.want(this.playing ? 'stop' : 'play');
    ({ insert: () => p.toDeck(true), look: () => p.toHand(), back: () => p.toTop(), play: () => p.press('play'), stop: () => p.press('stop'), eject: () => p.press('eject') })[what]?.();
  }
  paint() {
    const p = this.player, t = fa.deck, state = p?.state || 'deck';
    const [a, b] = state === 'top' ? ['insert', this.radio ? 'stop' : 'look'] : state === 'hand' ? ['insert', 'back'] : [this.playing || this.radio ? 'stop' : 'play', 'eject'];
    for (const [e, k] of [[this.main, a], [this.second, b]]) { e.dataset.do = k; e.textContent = t[k]; }
    // aria-disabled, not disabled: focus must not jump away while the cassette moves
    this.main.setAttribute('aria-disabled', !!p?.busy); this.second.setAttribute('aria-disabled', !!p?.busy);
  }
  quiet() { this.turn = (this.turn || 0) + 1; this.off(); this.player?.hint(null); this.sound.stop(); clearInterval(this.timer); this.spotify?.destroy(); this.spotify = null; this.slot.replaceChildren(); this.on(false); }
}
