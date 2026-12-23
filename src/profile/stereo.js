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
    this.el = h('section', { class: 'stereo', 'aria-label': t.label }, this.cv, this.keys, this.song, this.slot, this.tip);
  }

  async start() {
    this.dead = false;
    if (this.player) return;
    const { Player } = await import('../player/player.js');
    if (this.dead) return;
    const p = this.player = new Player(this.cv, { sound: this.sound, on: { want: k => this.want(k), state: () => this.paint(), volume: v => this.sound.volume?.(v) } });
    try { await p.init(); } catch (e) { console.warn('radio', e); this.player = null; this.el.classList.add('no-radio'); return; }
    this.el.classList.add('ready');
  }

  /** guest: { first, last, tape, song: { title, by, cover, url, demo } | null } */
  async set(guest) {
    const { song } = guest, turn = (this.turn = (this.turn || 0) + 1), name = guest.first;
    this.guest = guest;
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

  want(k) {
    const { song } = this.guest || {};
    if (!song) { this.sound.fuzz?.(); return; }
    if (k === 'play') {
      if (song.demo) { this.sound.play(song.demo); this.on(true); this.run(); } else this.spotify?.play();
    } else { this.sound.stop(); this.spotify?.pause(); this.on(false); }
  }
  /* A made-up tune has no length, so its tape runs for three minutes. */
  run() { clearInterval(this.timer); this.timer = setInterval(() => { if (this.playing) this.player?.setProgress((this.player.progress + 1 / 180) % 1); }, 1000); }
  on(v) { this.playing = v; if (this.player && this.player.playing !== v) this.player.setPlaying(v); this.paint(); }

  act(what) {
    const p = this.player;
    if (!p) return this.want(this.playing ? 'stop' : 'play');
    ({ insert: () => p.toDeck(true), look: () => p.toHand(), back: () => p.toTop(), play: () => p.press('play'), stop: () => p.press('stop'), eject: () => p.press('eject') })[what]?.();
  }
  paint() {
    const p = this.player, t = fa.deck, state = p?.state || 'deck';
    const [a, b] = state === 'top' ? ['insert', 'look'] : state === 'hand' ? ['insert', 'back'] : [this.playing ? 'stop' : 'play', 'eject'];
    for (const [e, k] of [[this.main, a], [this.second, b]]) { e.dataset.do = k; e.textContent = t[k]; }
    // aria-disabled, not disabled: focus must not jump away while the cassette moves
    this.main.setAttribute('aria-disabled', !!p?.busy); this.second.setAttribute('aria-disabled', !!p?.busy);
  }
  quiet() { this.turn = (this.turn || 0) + 1; this.sound.stop(); clearInterval(this.timer); this.spotify?.destroy(); this.spotify = null; this.slot.replaceChildren(); this.on(false); }
}
