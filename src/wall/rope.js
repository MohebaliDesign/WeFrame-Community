import * as THREE from 'three';
import gsap from 'gsap';
import { ropeVert, ropeShadowFrag, flatFrag } from './shaders.js';

export const SEG = 40;
const G = 34;
const HANG = 3.4;            // how heavy one print is, compared with one piece of string
export const R = 0.052;      // radius of the twine in world units
export const Z = 0.30;       // how far the twine stands off the wall
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const mix = (a, b, t) => a + (b - a) * t;

/* Nobody ties the same knot twice: [picture, how it is seen closing]. */
export const KNOTS = ['knot', 'knot-1', 'knot-3', 'knot-2', 'knot-4', 'knot-5'].map(img => ({ img }));

/* A string is a chain of points (verlet). Prints add weight where they hang, so the sag is real. */
export class Rope {
  constructor(wall, o, index) {
    this.wall = wall;
    this.index = index;
    this.cap = o.cap;
    this.p = new Float32Array((SEG + 1) * 2);
    this.q = new Float32Array((SEG + 1) * 2);
    this.m = new Float32Array(SEG + 1).fill(1);
    this.stretch = 1.012;
    this.torn = 0;
    this.over = 0;
    this.a = o.a; this.b = o.b;
    for (let i = 0; i <= SEG; i++) {
      const t = i / SEG;
      this.p[i * 2] = this.q[i * 2] = mix(o.a[0], o.b[0], t);
      this.p[i * 2 + 1] = this.q[i * 2 + 1] = mix(o.a[1], o.b[1], t) - Math.sin(t * Math.PI) * 0.12;
    }
    const M = wall.mats;
    this.line = this.ribbon(M.rope, 1);
    this.shade = this.ribbon(new THREE.ShaderMaterial({ vertexShader: ropeVert, fragmentShader: ropeShadowFrag, transparent: true, depthTest: false, depthWrite: false }), 0.1);
    this.nails = [0, 1].map(k => {
      const n = wall.sprite(M.nail, 2.18, 2.18, 1.4), s = wall.sprite(M.nailShadow, 2.18, 2.18, 0.12);
      n.scale.x = s.scale.x = k ? -1 : 1;
      return { n, s };
    });
    this.move(o);
  }

  ribbon(mat, order) {
    const n = SEG + 1, g = new THREE.BufferGeometry(), ix = [], uv = new Float32Array(n * 4), side = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      side[i * 2] = -1; side[i * 2 + 1] = 1;
      uv[i * 4 + 1] = 0; uv[i * 4 + 3] = 1;
      if (i < SEG) ix.push(i * 2, i * 2 + 2, i * 2 + 1, i * 2 + 1, i * 2 + 2, i * 2 + 3);
    }
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('side', new THREE.BufferAttribute(side, 1));
    g.setIndex(ix);
    const o = new THREE.Mesh(g, mat);
    o.frustumCulled = false;
    o.renderOrder = order;
    o.userData.ix = ix;
    this.wall.scene.add(o);
    return o;
  }

  move(o) {
    this.a = o.a; this.b = o.b;
    this.len = Math.hypot(o.b[0] - o.a[0], o.b[1] - o.a[1]);
    this.nails.forEach(({ n, s }, i) => {
      const [x, y] = i ? o.b : o.a;
      n.position.set(x, y, Z);
      s.position.set(x + 0.17, y - 0.2, 0.01);
    });
  }

  get prints() { return this.wall.prints.filter(p => p.rope === this); }
  get load() { let n = 0; for (const p of this.wall.prints) if (p.rope === this) n++; return n; }

  dispose() {
    if (this.torn) this.wall.ui.tied(this);
    gsap.killTweensOf([this.t, this.tying].filter(Boolean));
    const all = [this.line, this.shade, ...this.nails.flatMap(o => [o.n, o.s]), this.knot, this.knotShade, ...(this.ends || [])].filter(Boolean);
    this.wall.scene.remove(...all);
    this.line.geometry.dispose(); this.shade.geometry.dispose();
  }

  shake(k) {
    for (let i = 1; i < SEG; i++) this.q[i * 2 + 1] -= (Math.random() - 0.3) * 0.02 * k;
    for (const p of this.wall.prints) if (p.rope === this) p.va += (Math.random() - 0.5) * 1.6 * k;
  }

  /** Too many prints: one over makes it groan, two over tears it. */
  strain() {
    const over = this.load - this.cap;
    if (over <= 0 || this.torn) { this.over = 0; return; }
    this.over = over;
    const { sound, ui } = this.wall;
    sound.creak(over > 1 ? 1.6 : 1);
    this.t = this.t || {};
    gsap.killTweensOf(this.t);
    this.t.k = 0;
    gsap.to(this.t, {
      k: 1, duration: 0.85,
      onUpdate: () => { this.shake(over > 1 ? 0.5 : 0.16); this.wall.wake(1); },
      onComplete: () => {
        if (this.load - this.cap > 1) {
          const us = this.prints.map(p => p.u);
          this.tear(clamp(us.reduce((a, b) => a + b, 0) / us.length + 0.06, 0.3, 0.7));
        } else if (over > 0) ui.say('groan');
      },
    });
  }

  tear(u) {
    const i = clamp(Math.round(u * SEG), 5, SEG - 5), { wall } = this;
    wall.sound.snap();
    navigator.vibrate?.([20, 30, 40]);
    this.torn = i;
    if (this.knot) { wall.scene.remove(this.knot, this.knotShade); this.knot = null; }
    for (let k = 1; k < SEG; k++) {
      const s = k < i ? -1 : 1, f = Math.exp(-Math.abs(k - i) / 7);
      this.q[k * 2] -= s * 0.11 * f;
      this.q[k * 2 + 1] -= 0.07 * f;
    }
    this.prints.forEach(p => { p.va += (Math.random() - 0.5) * 5; p.vb += 2; });
    this.ends = [0, 1].map(k => { const o = wall.sprite(wall.mats.fray, 1.78, 1.186, 1.5); o.userData.k = k; return o; });
    wall.ropes.forEach(r => r !== this && r.shake(0.4));
    wall.wake(5);
    wall.ui.torn(this, this.gap());
  }

  /** Where the two ends will meet again; the button to tie this string sits there. */
  gap() { const t = (this.torn || SEG / 2) / SEG; return [mix(this.a[0], this.b[0], t), mix(this.a[1], this.b[1], t)]; }

  /** Both ends are drawn together and tied. The prints that made it too heavy walk to a string with room. */
  async tie() {
    const { wall } = this, i = this.torn;
    if (!i || this.tying) return;
    wall.ui.tied(this);
    const mine = this.prints, extra = mine.filter(p => p.home !== this).slice(-(mine.length - this.cap));
    while (mine.length - extra.length > this.cap) extra.push(mine.filter(p => !extra.includes(p)).pop());
    this.tying = { t: 0 };
    wall.wake(6);
    await gsap.to(this.tying, { t: 1, duration: wall.reduced ? 0.01 : 1.15, ease: 'power2.inOut', onUpdate: () => wall.wake(1) });
    wall.scene.remove(...this.ends);
    this.ends = null;
    this.torn = 0; this.tying = null; this.over = 0;
    this.knotAt = i;
    // the next kind of knot, different from string to string and from one time to the next
    const kind = wall.mats.knots[(wall.tied = (wall.tied ?? this.index * 2 - 1) + 1) % KNOTS.length], flip = wall.tied % 4 > 1 ? -1 : 1;
    this.knot = wall.sprite(kind.mat, 2.58, 1.93, 1.6);
    this.knotShade = wall.sprite(kind.shadow, 2.58, 1.93, 0.14);
    this.knot.scale.x = this.knotShade.scale.x = flip;
    gsap.from(this.knot.scale, { x: 0.45 * flip, y: 0.3, duration: 0.55, ease: 'back.out(2.2)', onUpdate: () => wall.wake(0.2) });
    wall.sound.click(); wall.sound.pluck(3);
    this.shake(1);
    extra.forEach((p, k) => {
      const to = [p.home, ...wall.ropes].find(r => r && r !== this && !r.torn && r.load < r.cap);
      setTimeout(() => (to ? p.travel(to) : p.stick()), 260 + k * 200);
    });
    wall.wake(5);
  }

  step(dt) {
    const { p, q, m } = this, n = SEG, load = this.load;
    let e = 0;
    m.fill(1);
    for (const o of this.wall.prints) if (o.rope === this) {
      const f = o.u * n, i = Math.min(n - 1, Math.floor(f)), t = f - i;
      m[i] += HANG * (1 - t); m[i + 1] += HANG * t;
    }
    // jute gives a little under load, and visibly more when it is overloaded
    this.stretch = mix(this.stretch, 1.0035 + load * 0.0021 + Math.max(0, load - this.cap) * 0.014, 1 - Math.exp(-dt * 7));
    const seg = (this.len * this.stretch) / n, damp = Math.exp(-dt * 1.5), g = -G * dt * dt;
    for (let i = 1; i < n; i++) {
      const a = i * 2, vx = (p[a] - q[a]) * damp, vy = (p[a + 1] - q[a + 1]) * damp;
      q[a] = p[a]; q[a + 1] = p[a + 1];
      p[a] += vx; p[a + 1] += vy + g;
      e = Math.max(e, Math.abs(vx) / dt, Math.abs(vy) / dt);
    }
    const held = this.wall.hold, pull = held && held.rope === this ? held : null, tie = this.tying, cut = this.torn;
    const link = i => {
      const a = i * 2, b = a + 2, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], d = Math.hypot(dx, dy) || 1e-6;
      if (d < seg && !cut) return;
      const wa = i === 0 ? 0 : 1 / m[i], wb = i + 1 === n ? 0 : 1 / m[i + 1], c = (d - seg) / d / (wa + wb || 1);
      p[a] += dx * c * wa; p[a + 1] += dy * c * wa; p[b] -= dx * c * wb; p[b + 1] -= dy * c * wb;
    };
    // no point can be further from its nail than the string between them is long: keeps the sag honest with few passes
    const reach = (i, A, l) => { const a = i * 2, dx = p[a] - A[0], dy = p[a + 1] - A[1], d = Math.hypot(dx, dy); if (d > l) { p[a] = A[0] + (dx / d) * l; p[a + 1] = A[1] + (dy / d) * l; } };
    for (let k = 0; k < 28; k++) {
      p[0] = this.a[0]; p[1] = this.a[1]; p[n * 2] = this.b[0]; p[n * 2 + 1] = this.b[1];
      if (k & 1) { for (let i = 0; i < n; i++) if (!cut || i !== cut) link(i); } else for (let i = n - 1; i >= 0; i--) if (!cut || i !== cut) link(i);
      if (k % 4 === 3) for (let i = 1; i < n; i++) { if (!cut || i <= cut) reach(i, this.a, i * seg); if (!cut || i > cut) reach(i, this.b, (n - i) * seg); }
      if (pull) { const a = clamp(Math.round(pull.u * n), 1, n - 1) * 2; p[a] = mix(p[a], pull.tx, 0.3); p[a + 1] = mix(p[a + 1], pull.ty, 0.3); }
      if (tie) {
        const X = mix(this.a[0], this.b[0], cut / n), Y = mix(this.a[1], this.b[1], cut / n) - 0.5, f = tie.t * tie.t * 0.9;
        for (const i of [cut, cut + 1]) { p[i * 2] = mix(p[i * 2], X, f); p[i * 2 + 1] = mix(p[i * 2 + 1], Y, f); }
      }
    }
    if (cut) for (let i = 1; i < n; i++) p[i * 2 + 1] = Math.max(p[i * 2 + 1], this.a[1] - this.len * 0.7);
    return e;
  }

  at(u) {
    const f = clamp(u, 0, 1) * SEG, i = Math.min(SEG - 1, Math.floor(f)), t = f - i, { p } = this;
    if (this.torn && i === this.torn) return [p[i * 2], p[i * 2 + 1]];
    return [mix(p[i * 2], p[i * 2 + 2], t), mix(p[i * 2 + 1], p[i * 2 + 3], t)];
  }
  slope(u) { const d = 0.9 / this.len, a = this.at(u - d), b = this.at(u + d); return Math.atan2(b[1] - a[1], b[0] - a[0] || 1); }
  nearest(x, y) {
    let b = { d: 9, u: 0.5 };
    if (this.torn) return b;
    for (let i = 0; i <= SEG; i++) { const d = Math.hypot(this.p[i * 2] - x, (this.p[i * 2 + 1] - y) * 1.2); if (d < b.d) b = { d, u: i / SEG }; }
    return b;
  }

  draw() {
    const { p } = this, L = this.line.geometry, S = this.shade.geometry;
    const P = L.attributes.position.array, Q = S.attributes.position.array, U = L.attributes.uv.array;
    const w = R * 1.5, sw = R * 2.3;
    let run = 0;
    for (let i = 0; i <= SEG; i++) {
      let a = Math.max(0, i - 1), b = Math.min(SEG, i + 1);
      if (this.torn) { if (i === this.torn) b = i; if (i === this.torn + 1) a = i; }
      let dx = p[b * 2] - p[a * 2], dy = p[b * 2 + 1] - p[a * 2 + 1];
      const l = Math.hypot(dx, dy) || 1, k = i * 6, x = p[i * 2], y = p[i * 2 + 1];
      dx /= l; dy /= l;
      if (i) run += Math.hypot(x - p[i * 2 - 2], y - p[i * 2 - 1]);
      U[i * 4] = U[i * 4 + 2] = run / (20 * R);
      P[k] = x + dy * w; P[k + 1] = y - dx * w; P[k + 2] = Z; P[k + 3] = x - dy * w; P[k + 4] = y + dx * w; P[k + 5] = Z;
      const sx = x + 0.72 * Z, sy = y - 0.84 * Z;
      Q[k] = sx + dy * sw; Q[k + 1] = sy - dx * sw; Q[k + 2] = 0.006; Q[k + 3] = sx - dy * sw; Q[k + 4] = sy + dx * sw; Q[k + 5] = 0.006;
    }
    L.attributes.position.needsUpdate = L.attributes.uv.needsUpdate = S.attributes.position.needsUpdate = true;
    if (this.cut !== this.torn) {
      this.cut = this.torn;
      const ix = this.line.userData.ix.slice();
      if (this.torn) ix.fill(0, this.torn * 6, this.torn * 6 + 6);
      L.setIndex(ix); S.setIndex(ix.slice());
    }
    if (this.ends) this.ends.forEach(o => {
      // the picture of the torn end is centred 0.45 before its tip
      const i = this.torn + o.userData.k, j = o.userData.k ? i + 1 : i - 1, a = Math.atan2(p[i * 2 + 1] - p[j * 2 + 1], p[i * 2] - p[j * 2]);
      o.position.set(p[i * 2] - Math.cos(a) * 0.12, p[i * 2 + 1] - Math.sin(a) * 0.12, Z + 0.002);
      o.rotation.z = a;
    });
    if (this.knot) {
      const u = (this.knotAt + 0.5) / SEG, c = this.at(u);
      this.knot.position.set(c[0], c[1] - 0.01, Z + 0.004);
      this.knotShade.position.set(c[0] + 0.21, c[1] - 0.25, 0.01);
      this.knot.rotation.z = this.knotShade.rotation.z = this.slope(u);
    }
  }
}

export { flatFrag };
