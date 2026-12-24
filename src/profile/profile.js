import gsap from 'gsap';
import { h, wait, reduced } from '../lib/dom.js';
import { layer, show, hide } from '../lib/layers.js';
import { fa } from '../copy/fa.js';
import { paginate } from './pages.js';
import { Stereo } from './stereo.js';
import { TAPES, drawSideB } from '../player/labels.js';
import { load } from '../wall/textures.js';

/* A print that was taken off the wall and turned over. Its back is the first sheet; the rest is clipped behind it. */
export class Profile {
  constructor({ wall, sound, onedit }) {
    Object.assign(this, { wall, sound, onedit });
    const t = fa.profile, L = this.L = layer('guest', '');
    this.pile = h('div', { class: 'pile' });
    this.prev = h('button', { class: 'btn paper', onclick: () => this.turn(-1) }, t.prev);
    this.next = h('button', { class: 'btn paper', onclick: () => this.turn(1) }, t.next);
    this.count = h('span', { role: 'status' });
    this.turns = h('div', { class: 'turns' }, this.prev, this.count, this.next);
    this.stereo = new Stereo(sound);
    // their song is one quiet line until somebody wants to hear it
    this.line = h('button', { class: 'tapeline', onclick: () => this.listen() });
    this.desk = h('div', { class: 'desk' }, this.pile, this.turns, this.line);
    L.stage.append(this.desk, this.stereo.el);
    L.onclose = () => this.close();
    L.onkey = e => { if (e.target.closest('input,textarea')) return; if (e.key === 'ArrowLeft') this.turn(1); if (e.key === 'ArrowRight') this.turn(-1); };
    this.swipe();
    let timer;
    addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { if (this.guest) this.write(); }, 180); });
  }

  async open(print) {
    if (this.moving) return;
    this.moving = true;
    const g = this.guest = print.guest.data;
    this.print = print;
    this.photo = print.mat.uniforms.uMap.value.image;
    this.L.el.setAttribute('aria-label', `${g.first} ${g.last}`);
    this.L.el.classList.remove('paper', 'listen');
    this.L.el.hidden = false;
    this.write();
    this.label(g);
    this.sound.paper();
    const rect = this.pile.getBoundingClientRect(), shown = show(this.L);
    await Promise.all([print.show(rect), shown]);
    this.L.el.classList.add('paper');
    this.moving = false;
  }
  async close() {
    if (this.moving) return false;
    this.moving = true;
    this.stereo.quiet();
    this.sound.paper();
    this.L.el.scrollTop = 0;
    // beside the radio the sheet lies somewhere else than where it landed
    if (this.L.el.classList.contains('listen')) Object.assign(this.print.o.position, this.print.spot(this.pile.getBoundingClientRect()));
    this.print.o.visible = true;
    this.wall.wake(0.3);
    await wait(40);
    this.L.el.classList.remove('paper', 'on');
    await this.print.hide();
    this.guest = null;
    this.moving = false;
  }

  write() {
    const g = this.guest, t = fa.profile, part = (title, ...c) => h('section', {}, h('h3', {}, title), ...c);
    const mini = h('canvas', { width: this.photo.width, height: this.photo.height, role: 'img', 'aria-label': t.photoOf(`${g.first} ${g.last}`) });
    mini.getContext('2d').drawImage(this.photo, 0, 0);
    const blocks = [h('header', {}, h('div', { class: 'mini' }, mini, h('i')), h('div', {}, h('h2', {}, `${g.first} ${g.last}`), h('p', { class: 'words' }, g.words.join('، ')), g.city && h('p', { class: 'words' }, t.city(g.city))))];
    blocks.push(h('section', { class: 'opener' }, h('h3', {}, t.opener), h('p', {}, g.opener || t.noOpener)));
    const both = this.both(g);
    if (both.length) blocks.push(h('section', { class: 'both' }, h('h3', {}, t.both), h('p', {}, both.join('، '))));
    if (g.weekend?.length) blocks.push(part(t.weekend, h('p', {}, g.weekend.join('، '))));
    if (g.bio) { const s = part(t.bio, h('div', { class: 'flow' }, g.bio.split(/\n+/).filter(Boolean).map(p => h('p', {}, p)))); s.dataset.flow = 1; blocks.push(s); }
    if (g.likes?.length) blocks.push(part(t.likes, h('p', {}, g.likes.join('، '))));
    if (g.link) blocks.push(h('p', { class: 'work' }, h('a', { href: g.link, target: '_blank', rel: 'noopener noreferrer nofollow' }, t.link)));
    if (g.mine) blocks.push(h('p', { class: 'work' }, h('button', { class: 'link', onclick: async () => { await hide(this.L); this.onedit(); } }, t.edit)));
    this.pile.replaceChildren();
    this.sheets = paginate(blocks, i => h('article', { class: `sheet s${i % 3}` }, h('div', { class: 'write' })), this.pile);
    const n = this.sheets.length;
    this.sheets.forEach((s, i) => { if (n > 1) s.append(h('span', { class: 'no', 'aria-hidden': 'true' }, fa.digits(i + 1))); });
    this.pile.append(...this.sheets.slice().reverse());
    this.at = 0;
    this.turns.hidden = n < 2;
    this.stack(true);
  }

  async label(g) {
    const s = g.song, t = fa.profile;
    this.line.hidden = !s;
    if (!s) return;
    const put = cover => this.line.replaceChildren(drawSideB(g.tape, { title: s.title, by: s.by || '', cover }), h('span', {}, h('b', {}, s.title), h('small', {}, t.listen)));
    this.line.style.setProperty('--shell', TAPES[g.tape]?.shell || '');
    put(null);
    const cover = s.cover && (await load(s.cover).catch(() => null));
    if (cover && this.guest === g) put(cover);
  }
  /** The radio comes out, and the sheet makes room for it. */
  listen() {
    if (this.moving) return;
    const a = this.desk.getBoundingClientRect();
    this.L.el.classList.add('listen');
    this.line.hidden = true;
    const b = this.desk.getBoundingClientRect();
    this.sound.click();
    if (!reduced()) gsap.fromTo(this.desk, { x: a.x - b.x }, { x: 0, duration: 0.5, ease: 'power3.out', clearProps: 'transform' });
    this.stereo.set(this.guest);
    this.stereo.main.focus({ preventScroll: true });
    if (b.bottom > innerHeight * 0.8) this.stereo.el.scrollIntoView({ block: 'end', behavior: reduced() ? 'auto' : 'smooth' });
  }

  /* What the visitor and this guest share, once the visitor has a print of their own here. A ready reason to talk, never a score. */
  both(g) {
    const me = this.wall.prints.find(p => p.guest.data?.mine)?.guest.data;
    if (!me || g.mine) return [];
    const mine = new Set([me.city, me.weekend, me.likes].flat().filter(Boolean).map(s => s.trim()));
    return [...new Set([g.weekend, g.likes, g.city].flat().filter(Boolean).map(s => s.trim()))].filter(s => mine.has(s));
  }

  /* The sheet being read lies on top and straight, the others peek out behind it. */
  stack(now) {
    const n = this.sheets.length, bend = [0, 1.5, -1.3, 0.8];
    this.sheets.forEach((s, i) => {
      const d = (i - this.at + n) % n, top = d === 0;
      s.style.zIndex = n - d;
      s.inert = !top;
      gsap.to(s, { rotation: top ? 0 : bend[Math.min(d, 3)], x: top ? 0 : (d % 2 ? -5 : 5), y: top ? 0 : 3 + d, duration: now || reduced() ? 0 : 0.35, ease: 'power2.out', overwrite: true });
    });
    this.count.textContent = fa.profile.count(this.at + 1, n);
    this.prev.disabled = this.at === 0;
    this.next.disabled = this.at === n - 1;
  }
  async turn(d) {
    const n = this.sheets?.length || 0, to = this.at + d;
    if (to < 0 || to >= n || this.turning) return;
    this.turning = true;
    this.sound.paper();
    const go = this.sheets[d > 0 ? this.at : to], w = go.offsetWidth, T = reduced() ? 0 : 1;
    if (d > 0) {
      // pulled off to the side, then slipped under the pile
      await gsap.to(go, { x: w * 0.62, y: -10, rotation: 6, duration: 0.24 * T, ease: 'power2.out', overwrite: true });
      this.at = to; go.style.zIndex = 0;
    } else {
      await gsap.to(go, { x: w * 0.62, y: -10, rotation: 6, duration: 0.24 * T, ease: 'power2.out', overwrite: true });
      this.at = to; go.style.zIndex = n + 1;
    }
    this.stack();
    this.turning = false;
  }
  swipe() {
    let s = null;
    this.pile.addEventListener('pointerdown', e => { if (!e.target.closest('a,button')) s = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
    this.pile.addEventListener('pointermove', e => {
      if (!s || s.id !== e.pointerId || this.turning || (this.sheets?.length || 0) < 2) return;
      const dx = e.clientX - s.x;
      if (Math.abs(dx) < 8 || Math.abs(dx) < Math.abs(e.clientY - s.y)) return;
      if (e.pointerType === 'mouse' && !getSelection().isCollapsed) { s = null; return; }
      if (Math.abs(dx) > 56) { s = null; this.turn(dx > 0 ? 1 : -1); }
    });
    const end = () => { s = null; };
    this.pile.addEventListener('pointerup', end); this.pile.addEventListener('pointercancel', end);
  }
}
