import * as THREE from 'three';
import gsap from 'gsap';
import { plan, decorate, PRINT } from './layout.js';
import { load, tex, setPaper, drawPrint, drawSign, PW, PH } from './textures.js';
import { flatVert, flatFrag, blobFrag, wallVert, wallFrag, ropeVert, dimFrag } from './shaders.js';
import { Rope, KNOTS } from './rope.js';
import { Print } from './print.js';
import { Falling } from './clips.js';

const FOV = 24;
const T = import.meta.env.BASE_URL + 'tex/';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/* The wall draws only while something moves. `ui` is how it talks to the page. */
const PEGS = [0, 1, 2, 3, 4, 5].map(i => `peg-${i}`), CLIPS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(i => `clip-${i}`);

export class Wall {
  constructor(canvasEl, { ui, sound }) {
    this.cv = canvasEl; this.ui = ui; this.sound = sound;
    this.ropes = []; this.prints = [];
    this.top = 100; this.awake = 0; this.hold = null; this.slow = 0;
    this.look = { x: 0, y: 0, tx: 0, ty: 0 };
    this.focus = { x: 0, y: 0, k: 1, dim: 0 }; // a step closer to one print, and how dark the rest is
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.calm = this.reduced;
  }

  async init() {
    const names = ['wall', 'crumple', 'letter', 'twine', 'nail', 'fray', 'album', 'frame', 'paper', ...KNOTS.map(k => k.img), ...PEGS, ...CLIPS, 'tape-0', 'tape-1'];
    const got = await Promise.all(names.map(n => load(`${T}${n}.webp`))), img = Object.fromEntries(names.map((n, i) => [n, got[i]]));
    setPaper(img.paper);
    const r = this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.outputColorSpace = THREE.LinearSRGBColorSpace; // colours pass through untouched
    r.setClearColor('#dccdb2');
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(FOV, 1, 0.5, 120);

    const flat = (t, o = {}) => new THREE.ShaderMaterial({ vertexShader: flatVert, fragmentShader: flatFrag, transparent: true, depthTest: false, depthWrite: false, uniforms: { uMap: { value: t }, uAlpha: { value: 1 }, uBright: { value: 1 } }, ...o });
    const blob = (t, a, lod) => new THREE.ShaderMaterial({ vertexShader: flatVert, fragmentShader: blobFrag, transparent: true, depthTest: false, depthWrite: false, uniforms: { uMap: { value: t }, uAlpha: { value: a }, uLod: { value: lod } } });
    const twine = tex(img.twine); twine.wrapS = THREE.RepeatWrapping;
    const crumple = tex(img.crumple, { repeat: true }), back = tex(img.letter), nail = tex(img.nail), held = n => { const t = tex(img[n]); return { mat: flat(t), shadow: blob(t, 0.44, 4.3) }; };
    this.mats = {
      crumple: { value: crumple }, back: { value: back }, eye: { value: new THREE.Vector3() },
      rope: new THREE.ShaderMaterial({ vertexShader: ropeVert, fragmentShader: flatFrag, transparent: true, depthTest: false, depthWrite: false, side: THREE.DoubleSide, uniforms: { uMap: { value: twine }, uAlpha: { value: 1 }, uBright: { value: 0.97 } } }),
      nail: flat(nail), nailShadow: blob(nail, 0.48, 3.8), knots: KNOTS.map(k => { const t = tex(img[k.img]); return { mat: flat(t), shadow: blob(t, 0.46, 3.8) }; }), fray: flat(tex(img.fray), { side: THREE.DoubleSide }),
      pegs: PEGS.map(held), clips: CLIPS.map(held), tapes: [0, 1].map(i => tex(img[`tape-${i}`])),
    };
    const wallTex = tex(img.wall, { repeat: true, aniso: 4 });
    this.ground = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ vertexShader: wallVert, fragmentShader: wallFrag, depthTest: false, depthWrite: false, uniforms: { uMap: { value: wallTex }, uCentre: { value: new THREE.Vector2() }, uHalf: { value: new THREE.Vector2(1, 1) }, uTile: { value: 12 }, uTime: { value: 0 } } }));
    this.ground.renderOrder = -10;
    this.scene.add(this.ground);
    this.flat = flat; this.blob = blob;
    this.dark = this.sprite(flat(null, { fragmentShader: dimFrag, uniforms: { uAlpha: { value: 0 } } }), 1, 1, 10.9);
    this.falling = new Falling(this);
    this.stickers = new Map();
    this.album = this.sprite(flat(tex(img.album)), 1, 1, 0.5);
    this.frame = this.sprite(flat(tex(img.frame)), 1, 1, 0.52);
    this.picture = this.sprite(flat(tex(drawSign(null))), 7.56 / 13.2, 3.92 / 10.8, 0.51, this.frame);
    this.picture.position.y = -1.45 / 10.8;
    // what stays behind when the album or the frame is in someone's hands; fetched after the wall is up
    this.bare = { album: 'shelf', frame: 'frame-nail' };
    this.input();
    addEventListener('resize', () => this.resize());
    addEventListener('scroll', () => this.wake(0.1), { passive: true });
    if (!this.reduced) setInterval(() => { if (!document.hidden && !this.ui.busy()) this.gust(); }, 11000);
  }

  sprite(mat, w, h, order, parent = this.scene) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.renderOrder = order;
    parent.add(m);
    return m;
  }

  /** Takes the album off its shelf or the frame off its nail, and puts it back. */
  async take(what, away) {
    const o = this[what], u = o.material.uniforms.uMap;
    if (away) {
      this.home ||= {};
      this.home[what] ||= u.value;
      if (typeof this.bare[what] === 'string') this.bare[what] = tex(await load(`${T}${this.bare[what]}.webp`));
      u.value = this.bare[what];
    } else if (this.home?.[what]) u.value = this.home[what];
    if (what === 'frame') this.picture.visible = !away;
    this.draw();
  }
  /** Back in its place, with the small knock of something being put down. */
  async put(what, force = 1) {
    await this.take(what, false);
    const o = this[what], y = o.position.y;
    if (this.reduced) return;
    this.sound.clunk();
    gsap.fromTo(o.position, { y: y + 0.16 * force }, { y, duration: 0.42, ease: 'bounce.out', onUpdate: () => this.wake(0.2) });
    if (what === 'frame') gsap.fromTo(o.rotation, { z: 0.05 * force }, { z: 0, duration: 1.5, ease: 'elastic.out(1.1, 0.35)', onUpdate: () => this.wake(0.2) });
  }
  /** Where the album or the frame itself is on the screen, without the shelf, the nail and the shadows. */
  rect(what) {
    const o = this[what], [fx, fy, fw, fh] = what === 'album' ? [0.4875, 0.5775, 0.517, 0.512] : [0.5, 0.634, 0.803, 0.648];
    const w = o.scale.x * this.unit, h = o.scale.y * this.unit, x = (o.position.x + this.vw / 2) * this.unit - w / 2, y = -o.position.y * this.unit - h / 2 - scrollY;
    return { x: x + w * (fx - fw / 2), y: y + h * (fy - fh / 2), width: w * fw, height: h * fh };
  }
  /** Fetched early so that nothing blinks at the first tap. */
  async warm() { for (const k of ['album', 'frame']) if (typeof this.bare[k] === 'string') { const t = tex(await load(`${T}${this.bare[k]}.webp`)); this.r.initTexture(t); this.bare[k] = t; } }

  /** Paper cut-outs on the bare parts of the wall. They are decoration: nothing waits for them. */
  async paste() {
    const list = decorate(this.L), key = list.map(s => s.name).join();
    this.stickers.forEach((o, n) => { o.visible = false; if (!list.some(s => s.name === n)) o.userData.at = null; });
    await Promise.all(list.map(async s => {
      let o = this.stickers.get(s.name);
      if (!o) {
        const img = await load(`${T}st-${s.name}.webp`).catch(() => null);
        if (!img || this.stickers.has(s.name)) return;
        const t = tex(img), k = Math.max(img.width, img.height), w = img.width / k, h = img.height / k;
        o = new THREE.Group();
        const sh = this.sprite(this.blob(t, 0.42, 3), w, h, 0.03, o), m = this.sprite(this.flat(t), w, h, 0.04, o);
        sh.position.set(0.025, -0.03, 0);
        m.material.uniforms.uBright.value = 0.97;
        this.scene.add(o);
        this.stickers.set(s.name, o);
      }
      o.position.set(s.x, s.y, 0.01); o.rotation.z = s.turn; o.scale.setScalar(s.size); o.visible = true;
    }));
    if (key !== decorate(this.L).map(s => s.name).join()) return this.paste();
    this.wake(0.2);
  }

  async setSign(url) {
    const p = url ? await load(url).catch(() => null) : null;
    this.picture.material.uniforms.uMap.value = tex(drawSign(p));
    this.wake(0.2);
  }

  /** guests: [{ id, slot?, name, words, tone, photo, seed, moves, empty? }]. A print that is there already stays where it
      is and is only painted anew. `slot` is a place that keeps its print while the person in it changes. */
  async setGuests(guests) {
    const key = g => g.slot || g.id, keep = new Map(this.prints.map(p => [key(p.guest), p])), scale = innerWidth < 720 ? 0.75 : 1;
    const pics = await Promise.all(guests.map(g => keep.get(key(g))?.guest.rev === g.rev || !g.photo ? null : load(g.photo).catch(() => null)));
    const next = guests.map((g, i) => {
      const old = keep.get(key(g)), draw = () => drawPrint({ name: g.name, words: g.words, tone: g.tone, seed: g.seed, picture: pics[i], empty: g.empty, scale: g.slot ? 1 : scale });
      if (old) { if (old.guest.rev !== g.rev) old.paint(draw()); keep.delete(key(g)); old.i = i; old.guest = g; return old; }
      const q = new Print(this, g, tex(draw()), i);
      q.fresh = this.prints.length > 0 && !g.empty; // someone who joins while we look is clipped on before our eyes
      return q;
    });
    keep.forEach(p => { p.rope = null; p.dispose(); });
    if (next.length !== this.prints.length || next.some((p, i) => p !== this.prints[i])) this.planKey = null;
    this.prints = next;
    this.resize();
  }

  resize() {
    const w = innerWidth, h = innerHeight, n = this.prints.length;
    if (!n) return;
    const L = this.L = plan(n, w, h);
    Object.assign(this, { unit: L.unit, vw: L.vw, vh: L.vh, full: L.full, phone: L.phone });
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.D = L.vh / 2 / Math.tan((FOV * Math.PI) / 360);
    this.cam.far = this.D + 6;
    this.cam.updateProjectionMatrix();
    document.getElementById('height').style.height = `${L.full * L.unit}px`;
    this.ground.scale.set(L.vw * 1.16, L.full + 4, 1);
    this.ground.position.set(0, -L.full / 2, 0);
    // the plaster keeps one physical size: about 900 css pixels to a tile
    this.ground.material.uniforms.uTile.value = (L.phone ? 640 : 960) / L.unit;
    const a = L.corner, m = L.phone ? 0.05 : 0.22;
    this.album.scale.set(a, a * (864 / 960), 1);
    this.album.position.set(-L.vw / 2 + a / 2 + m, -a * 0.45 + (L.phone ? 0.12 : 0.42), 0.02);
    this.frame.scale.set(a * 1.04, a * 1.04 * (785 / 960), 1);
    this.frame.position.set(L.vw / 2 - a * 0.52 - m, -a * 0.425 + (L.phone ? 0.02 : 0.10), 0.02);
    this.ui.place('album', this.box(this.album, 0.17, 0.16)); this.ui.place('about', this.box(this.frame, 0.12, 0.10));

    const key = L.ropes.map(r => r.count).join() + L.ropes.map(r => r.cap).join() + L.phone + this.prints.map(p => p.guest.slot || p.guest.id).join();
    if (key !== this.planKey) {
      this.planKey = key;
      this.ropes.forEach(r => r.dispose());
      let q = 0;
      this.ropes = L.ropes.map((o, i) => {
        const rope = new Rope(this, o, i);
        for (let j = 0; j < o.count; j++) {
          const p = this.prints[q++];
          p.home = rope; p.placed = false; p.stuck = false; p.rope = null;
          if (p.tape) { p.o.remove(p.tape); p.tape.userData.drop(); p.tape = null; }
          p.u = o.count === 1 ? 0.5 : 0.5 + ((j + 0.5) / o.count - 0.5) * Math.min(1, (o.count * 2.7) / rope.len);
          p.hang(rope, p.u, !p.fresh);
          p.fresh = false;
          p.a = (Math.random() - 0.5) * 0.4;
          p.order(q);
        }
        return rope;
      });
      // let the strings sag before anyone looks
      for (let i = 0; i < 50; i++) this.ropes.forEach(r => r.step(1 / 60));
      this.prints.forEach(p => { p.jx = p.jy = 0; });
    } else this.ropes.forEach((r, i) => { if (!L.ropes[i]) return; r.move(L.ropes[i]); if (r.torn) this.ui.torn(r, r.gap()); });
    this.paste();
    this.wake(3);
  }

  box(m, sx, sy) {
    const w = m.scale.x, h = m.scale.y;
    return { x: (m.position.x - w / 2 + this.vw / 2) * this.unit + w * sx * 0.5 * this.unit, y: -(m.position.y + h / 2) * this.unit + h * sy * this.unit, w: w * (1 - sx) * this.unit, h: h * (1 - sy * 1.4) * this.unit };
  }
  toWorld(px, py) { return [(px / innerWidth - 0.5) * this.vw, -(py + scrollY) / this.unit]; }
  toScreen(x, y) { return [(x / this.vw + 0.5) * innerWidth, -y * this.unit]; }
  get eyeY() { return -scrollY / this.unit - this.vh / 2; }

  wake(t = 1.2) {
    this.awake = Math.max(this.awake, t);
    if (!this.raf && this.r && !this.frozen) { this.last = performance.now(); this.raf = requestAnimationFrame(n => this.tick(n)); }
  }
  tick(now) {
    const dt = Math.min(0.034, (now - this.last) / 1000 || 0.016);
    this.last = now; this.raf = 0;
    // a slow machine gets fewer pixels, never fewer frames
    if (dt > 0.026 && this.awake > 0.3) {
      if (++this.slow > 45 && this.r.getPixelRatio() > 1) { this.slow = 0; this.r.setPixelRatio(Math.max(1, this.r.getPixelRatio() * 0.75)); this.r.setSize(innerWidth, innerHeight, false); }
    } else this.slow = Math.max(0, this.slow - 1);
    this.step(dt); this.draw(dt);
    this.awake -= dt;
    if (!this.raf && (this.awake > 0 || this.hold || this.prints.some(p => p.busy))) this.raf = requestAnimationFrame(n => this.tick(n));
  }
  step(dt) {
    const d = dt / 2;
    let e = 0;
    for (let k = 0; k < 2; k++) {
      for (const r of this.ropes) e = Math.max(e, r.step(d));
      for (const p of this.prints) e = Math.max(e, p.step(d));
    }
    e = Math.max(e, this.falling.step(dt));
    const l = this.look, f = 1 - Math.exp(-dt * 5);
    l.x += (l.tx - l.x) * f; l.y += (l.ty - l.y) * f;
    if (Math.abs(l.tx - l.x) + Math.abs(l.ty - l.y) > 0.004) e = 1;
    if (e > 0.035) this.awake = Math.max(this.awake, 0.25);
  }
  draw(dt = 0) {
    const f = this.focus, y = this.eyeY + f.y, { x: lx, y: ly } = this.look, u = this.ground.material.uniforms, s = this.unit * f.k;
    // stepping a little to the side shows that things hang in front of the wall
    this.cam.position.set(f.x + lx, y + ly, this.D);
    this.cam.zoom = f.k;
    this.cam.setViewOffset(innerWidth, innerHeight, lx * s, -ly * s, innerWidth, innerHeight);
    this.dark.visible = f.dim > 0.002;
    this.dark.material.uniforms.uAlpha.value = f.dim;
    this.dark.position.set(f.x + lx, y + ly, 0); this.dark.scale.set(this.vw * 1.3, this.vh * 1.3, 1);
    this.mats.eye.value.set(0, y, this.D);
    u.uCentre.value.set(0, y); u.uHalf.value.set(this.vw / 2, this.vh / 2);
    u.uTime.value += dt;
    const lo = y - this.vh / 2 - 1.2, hi = y + this.vh / 2 + 3.6;
    this.ropes.forEach(r => r.draw());
    this.prints.forEach(p => { p.draw(); if (!p.fly) p.o.visible = p.y > lo && p.y < hi; });
    this.r.render(this.scene, this.cam);
    this.ondraw?.();
  }
  camHome() { this.look.tx = this.look.ty = 0; }
  gust() {
    const v = (Math.random() < 0.5 ? -1 : 1) * (0.3 + Math.random() * 0.35);
    this.prints.forEach(p => gsap.delayedCall((v > 0 ? p.x + this.vw / 2 : this.vw / 2 - p.x) * 0.05, () => { if (!p.busy) { p.va += v * (0.7 + Math.random() * 0.5); p.vb += 0.9; this.wake(2); } }));
  }

  hit(x, y) {
    let best = null;
    for (const p of this.prints) {
      if (p.fly) continue;
      const c = Math.cos(-p.a), s = Math.sin(-p.a), dx = x - p.x, dy = y - p.y, u = dx * c - dy * s, v = dx * s + dy * c;
      if (Math.abs(u) < PRINT.w / 2 && v < 0.5 && v > -PRINT.h && (v < 0 || Math.abs(u) < 0.5) && (!best || p.rank > best.rank)) best = p;
    }
    return best;
  }

  input() {
    const { cv } = this;
    let id = null, from, t0, p, timer, off;
    const grab = () => {
      off = [p.x - from.w[0], p.y - from.w[1]];
      this.hold = p; p.busy = true; p.tx = p.x; p.ty = p.y;
      if (p.stuck) { p.letGo(); p.stuck = false; p.vx = p.vy = 0; }
      p.order(++this.top); p.lift(true);
      navigator.vibrate?.(8);
      cv.style.cursor = 'grabbing';
      this.wake();
    };
    cv.addEventListener('pointerdown', e => {
      if (id !== null || e.button) return;
      const w = this.toWorld(e.clientX, e.clientY);
      p = this.hit(...w);
      if (!p || p.busy) { p = null; return; }
      id = e.pointerId; from = { x: e.clientX, y: e.clientY, w }; t0 = performance.now();
      if (e.pointerType === 'mouse') cv.setPointerCapture(id);
      else timer = setTimeout(() => { if (p) { cv.setPointerCapture(id); grab(); } }, 260); // touch: a swipe scrolls, a short hold picks up
    });
    cv.addEventListener('pointermove', e => {
      if (e.pointerType === 'mouse' && !this.reduced) { this.look.tx = (e.clientX / innerWidth - 0.5) * 0.9; this.look.ty = -(e.clientY / innerHeight - 0.5) * 0.5; this.wake(0.1); }
      if (id === null) {
        if (e.pointerType !== 'mouse') return;
        const q = this.hit(...this.toWorld(e.clientX, e.clientY));
        if (q !== this.hover) {
          this.hover = q;
          cv.style.cursor = q ? (q.guest.empty ? 'pointer' : 'grab') : '';
          if (q && !q.busy && !this.reduced) { q.va += clamp(e.movementX, -12, 12) * 0.1; q.vb += 1.6; this.wake(1.6); }
        }
        return;
      }
      if (e.pointerId !== id || !p) return;
      const far = Math.hypot(e.clientX - from.x, e.clientY - from.y);
      if (!this.hold) {
        if (far > 7) { if (e.pointerType === 'mouse') grab(); else { clearTimeout(timer); id = null; p = null; } }
        if (!this.hold) return;
      }
      const w = this.toWorld(e.clientX, e.clientY);
      p.tx = w[0] + off[0]; p.ty = Math.min(w[1] + off[1], 0.1);
    });
    const end = e => {
      if (e.pointerId !== id) return;
      clearTimeout(timer); id = null; cv.style.cursor = '';
      const q = p; p = null;
      if (this.hold) { this.hold = null; this.drop(q); }
      else if (e.type === 'pointerup' && q && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 10 && performance.now() - t0 < 600) this.ui.open(q);
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('touchmove', e => { if (this.hold) e.preventDefault(); }, { passive: false });
    cv.addEventListener('contextmenu', e => { if (e.pointerType !== 'mouse') e.preventDefault(); });
    cv.addEventListener('pointerleave', () => this.camHome());
  }

  drop(p) {
    p.lift(false); p.busy = false;
    if (p.rope) { this.sound.pluck(0); this.wake(2); return; }
    let best = null;
    for (const r of this.ropes) { const c = r.nearest(p.tx, p.ty); if (!best || c.d < best.d) best = { ...c, r }; }
    const worn = () => { if (!p.guest.empty) { p.age(p.moves + 1); this.ui.moved(p); } };
    if (best && best.d < 1.2) { p.rope = best.r; p.hang(best.r, best.u, true); p.pins.forEach(q => { q.g.visible = false; }); p.clipOn(worn); this.sound.pluck(best.r.load); best.r.strain(); }
    else p.stick(worn);
    this.wake(3);
  }

  /** Scrolls to a guest and gives the print a little swing. */
  find(id) {
    const p = this.prints.find(q => q.guest.id === id);
    if (!p) return null;
    scrollTo({ top: Math.max(0, -p.y * this.unit - innerHeight * 0.32), behavior: this.reduced ? 'auto' : 'smooth' });
    p.va += 3; p.vb += 3;
    this.wake(3);
    return p;
  }
}
export { PW, PH };
