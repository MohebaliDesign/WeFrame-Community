import * as THREE from 'three';
import gsap from 'gsap';
import { printVert, printFrag, shadowVert, shadowFrag } from './shaders.js';
import { PRINT, jitter } from './layout.js';
import { Z } from './rope.js';

const { w: W, h: H } = PRINT;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const front = new THREE.PlaneGeometry(W, H, 16, 20).translate(0, -H / 2, 0);
const under = new THREE.PlaneGeometry(W, H, 10, 12).translate(0, -H / 2, 0);

/* One hanging print: paper, pegs and shadow, plus a small pendulum. */
export class Print {
  constructor(wall, guest, image, i) {
    this.wall = wall; this.guest = guest; this.i = i;
    Object.assign(this, { x: 0, y: 0, a: 0, va: 0, b: 0, vb: 0, u: 0.5, up: 0, vx: 0, vy: 0, tx: 0, ty: 0, jx: 0, jy: 0, busy: false, rope: null, stuck: false, fly: false, wear: 0 });
    const s = this.seed = guest.seed ?? i, r = k => jitter(s, k);
    this.pegs = r(2.3) > 0.66 ? 2 : 1;
    this.rest = (r(4.1) - 0.5) * 0.075;
    this.z = Z + 0.012 + (i % 7) * 0.006;
    const M = wall.mats, big = r(6.7) > 0.7 ? 1.9 : 1;
    this.fold = {
      uSwing: { value: 0 }, uTwist: { value: 0 }, uPegs: { value: this.pegs }, uFlat: { value: 0 },
      uRoll: { value: (r(3.3) - 0.35) * 0.13 }, uCurl: { value: new THREE.Vector3(0.05 + r(1.1) * 0.17 * big, 0.04 + r(1.9) * 0.15 * big, r(5.2) - 0.5) },
    };
    const turn = r(8.8) * 6.283;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: printVert, fragmentShader: printFrag, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { ...this.fold, uMap: { value: image }, uBack: M.back, uCrumple: M.crumple, uEye: M.eye, uWear: { value: 0.2 }, uGloss: { value: 0.8 + r(9.1) * 0.7 }, uBright: { value: 1 }, uSeed: { value: new THREE.Vector4(r(1.3), r(1.7), Math.cos(turn), Math.sin(turn)) } },
    });
    this.o = new THREE.Group();
    this.k = new THREE.Group();
    this.k.position.y = -H / 2;
    this.sheet = new THREE.Mesh(front, this.mat);
    this.sheet.position.y = H / 2;
    this.sheet.frustumCulled = false;
    this.k.add(this.sheet);
    this.o.add(this.k);
    this.shade = new THREE.Mesh(under, new THREE.ShaderMaterial({
      vertexShader: shadowVert, fragmentShader: shadowFrag, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { ...this.fold, uGrow: { value: 0.42 }, uOff: { value: 0 }, uOpacity: { value: 1 } },
    }));
    this.shade.frustumCulled = false;
    this.o.add(this.shade);
    this.pins = (this.pegs === 2 ? [-0.62, 0.62] : [0]).map((x, k) => {
      const v = Math.floor(r(k + 12.4) * 3), g = new THREE.Group();
      const peg = wall.sprite(M.pegs[v], 0.345, 0.988, 3, g), sh = wall.sprite(M.pegShadows[v], 0.345, 0.988, 0.2, g);
      peg.position.set(0, 0.262, 0.07);
      sh.position.set(0.19, 0.05, -0.2);
      g.position.x = x;
      g.rotation.z = (r(k + 14.2) - 0.5) * 0.16;
      this.o.add(g);
      return { g, peg, sh };
    });
    this.tape = wall.sprite(M.tape, 0.92, 0.29, 3, this.o);
    this.tape.position.set(0, -0.03, 0.05);
    this.tape.rotation.z = (r(5) - 0.5) * 0.2;
    this.tape.visible = false;
    wall.scene.add(this.o);
    this.age(guest.moves || 0, true);
    this.order(i);
  }

  dispose() { this.wall.scene.remove(this.o); this.mat.uniforms.uMap.value.dispose(); this.mat.dispose(); this.shade.material.dispose(); }

  /** Every move leaves the paper a little more creased. */
  age(moves, now) {
    this.moves = moves;
    const v = Math.min(1, 0.16 + jitter(this.seed, 13.7) * 0.24 + moves * 0.075);
    if (now) this.mat.uniforms.uWear.value = v;
    else gsap.to(this.mat.uniforms.uWear, { value: v, duration: 0.6, ease: 'power2.out', onUpdate: () => this.wall.wake(0.1) });
  }

  order(rank) {
    if (rank !== undefined) this.rank = rank;
    const o = 2 + this.rank * 0.001, lifted = this.up > 0.02;
    this.sheet.renderOrder = o;
    this.shade.renderOrder = lifted ? o - 0.0002 : 0.3;
    this.tape.renderOrder = o + 0.0004;
    this.pins.forEach(p => { p.peg.renderOrder = o + 0.0004; p.sh.renderOrder = lifted ? o - 0.0003 : 0.2; });
  }

  hang(rope, u) {
    this.rope = rope; this.u = u; this.stuck = false;
    this.pins.forEach(p => { p.g.visible = true; });
    this.tape.visible = false;
    const c = rope.at(u);
    if (!this.placed) { this.x = c[0]; this.y = c[1]; this.placed = true; }
    this.jx = this.x - c[0]; this.jy = this.y - c[1];
  }
  stick() {
    this.rope = null; this.stuck = true;
    this.pins.forEach(p => { p.g.visible = false; });
    this.tape.visible = true;
    this.sa = clamp(this.a, -0.25, 0.25) || this.rest * 2;
    this.vb += 2;
  }
  lift(on) {
    gsap.to(this, { up: on ? 1 : 0, duration: on ? 0.28 : 0.42, ease: on ? 'power2.out' : 'bounce.out', onComplete: () => this.order() });
    if (on) { this.up = 0.03; this.order(); }
  }

  /** Walks by itself to a free place on another string. */
  travel(rope) {
    const { wall } = this, u = this.gap(rope), c = rope.at(u), s = [this.x, this.y], m = { t: 0 }, top = Math.max(s[1], c[1]) + 0.6;
    this.rope = null; this.busy = true;
    this.order(++wall.top);
    this.lift(true);
    wall.wake(2);
    return gsap.to(m, {
      t: 1, duration: wall.reduced ? 0.01 : 0.95, ease: 'power2.inOut',
      onUpdate: () => { const t = m.t, i = 1 - t; this.tx = i * i * s[0] + i * t * (s[0] + c[0]) + t * t * c[0]; this.ty = i * i * s[1] + 2 * i * t * top + t * t * c[1]; },
      onComplete: () => { this.busy = false; this.lift(false); this.hang(rope, u); wall.sound.click(); wall.sound.pluck(2); wall.wake(3); },
    });
  }
  gap(rope) {
    const us = [0, ...rope.prints.map(p => p.u).sort((a, b) => a - b), 1];
    let best = 0, u = 0.5;
    for (let i = 0; i < us.length - 1; i++) { const g = us[i + 1] - us[i] + (i && i < us.length - 2 ? 0 : 0.06); if (g > best) { best = g; u = (us[i] + us[i + 1]) / 2; } }
    return u;
  }

  step(dt) {
    if (this.fly) return 0;
    const { wall } = this, held = wall.hold === this || (this.busy && !this.rope);
    let ax = 0, rest = this.rest, e = 0, stiff = 58, drag = 3.1;
    if (held && this.rope) {
      // still clipped: the string is pulled along until the peg lets go
      const c = this.rope.at(this.u);
      this.x = c[0]; this.y = c[1];
      this.va += (this.tx - c[0]) * dt * 14;
      if (Math.hypot(this.tx - c[0], this.ty - c[1]) > 0.36) {
        const r = this.rope;
        this.rope = null; this.vx = this.vy = 0;
        r.shake(0.9);
        if (r.load <= r.cap) r.over = 0;
        wall.sound.click(); wall.sound.paper();
      }
    } else if (held) {
      const px = (this.tx - this.x) * 380 - this.vx * 30;
      this.vx += px * dt; this.vy += ((this.ty - this.y) * 380 - this.vy * 30) * dt;
      this.x += this.vx * dt; this.y += this.vy * dt;
      ax = clamp(px, -90, 90);
      this.vb += Math.abs(this.vy) * dt * 1.4;
      e = 1;
    } else if (this.rope) {
      const r = this.rope, n = r.load, space = Math.min(W * 1.07, (r.len - 0.5) / (n + 0.1)) / (r.len * r.stretch);
      let push = 0;
      if (r.torn) {
        const lo = (r.torn - 1) / 40, hi = (r.torn + 2) / 40;
        if (this.u * 40 <= r.torn && this.u > lo) this.u = lo;
        if (this.u * 40 > r.torn && this.u < hi) this.u = hi;
      } else {
        for (const o of wall.prints) if (o !== this && o.rope === r) {
          const d = this.u - o.u, k = space - Math.abs(d);
          if (k > 0) push += (d === 0 ? (this.i > o.i ? 1 : -1) : Math.sign(d)) * k;
        }
        const edge = (W * 0.56) / r.len;
        if (this.u < edge) push += edge - this.u;
        if (this.u > 1 - edge) push -= this.u - 1 + edge;
        this.u = clamp(this.u + push * (1 - Math.exp(-dt * 7)), 0.02, 0.98);
        if (this.pegs === 2) { rest = clamp(r.slope(this.u), -0.2, 0.2); stiff = 150; drag = 9; }
      }
      const c = r.at(this.u), k = Math.exp(-dt * 13), x0 = this.x;
      this.jx *= k; this.jy *= k;
      this.x = c[0] + this.jx; this.y = c[1] + this.jy;
      const v = (this.x - x0) / dt;
      ax = clamp((v - (this.pv || 0)) / dt, -60, 60);
      this.pv = v;
      if (Math.abs(push) > 4e-4) e = 1;
    } else if (this.stuck) { rest = this.sa; drag = 14; }
    this.va += (-stiff * (this.a - rest) - drag * this.va + (held ? 0.42 : -0.35) * ax) * dt;
    this.a = clamp(this.a + this.va * dt, -1.15, 1.15);
    this.vb += (-90 * this.b - 5.2 * this.vb + Math.abs(this.va) * 3) * dt;
    this.b = clamp(this.b + this.vb * dt, -0.25, 0.9);
    return Math.max(e, Math.abs(this.va) * 0.5, Math.abs(this.vb) * 0.4);
  }

  draw() {
    if (this.fly) return;
    this.fold.uSwing.value = this.b;
    this.fold.uTwist.value = clamp(this.va * 0.035, -0.2, 0.2);
    this.o.position.set(this.x, this.y + 0.05 * this.up, this.z + this.up * 0.85);
    this.o.rotation.z = this.a;
    this.o.scale.setScalar(1 + this.up * 0.02);
    this.shade.material.uniforms.uOpacity.value = 1 - 0.28 * this.up;
  }

  /** Off the string, turned over, and laid exactly on the page's paper sheet. */
  async show(rect) {
    const { wall, o } = this, k = rect.height / wall.unit / H, z = wall.D * (1 - 1 / k), s = 1 / k;
    const cx = (rect.x + rect.width / 2) / innerWidth - 0.5, cy = 0.5 - (rect.y + rect.height / 2) / innerHeight;
    const T = wall.reduced ? 0.01 : 0.95, y0 = wall.eyeY;
    this.fly = true; this.busy = true;
    this.back = { p: o.position.clone(), r: o.rotation.z };
    this.order(9000);
    wall.camHome();
    const tl = gsap.timeline({ onUpdate: () => wall.wake(0.3) });
    this.pins.forEach(p => { tl.to(p.g.position, { y: 0.9, duration: T * 0.3, ease: 'power2.in' }, 0).set(p.g, { visible: false }, T * 0.3); });
    tl.to(this.tape.position, { y: 0.9, duration: T * 0.3, ease: 'power2.in' }, 0).set(this.tape, { visible: false }, T * 0.3)
      .to(this.shade.material.uniforms.uOpacity, { value: 0, duration: T * 0.5 }, 0)
      .to(this.fold.uFlat, { value: 1, duration: T * 0.7, ease: 'power1.inOut' }, T * 0.3)
      .to(this.fold.uSwing, { keyframes: [{ value: 0.5, duration: T * 0.35, ease: 'power2.out' }, { value: 0, duration: T * 0.6, ease: 'power2.inOut' }] }, 0)
      .to(o.position, { x: cx * wall.vw * s, y: y0 + cy * wall.vh * s + H / 2, z, duration: T, ease: 'power3.inOut' }, 0)
      .to(o.rotation, { z: 0, duration: T * 0.8, ease: 'power2.inOut' }, 0)
      .to(this.k.rotation, { y: Math.PI, duration: T * 0.82, ease: 'power2.inOut' }, T * 0.16)
      .to(this.k.scale, { x: (rect.width / rect.height) * (H / W), duration: T * 0.4, ease: 'power1.inOut' }, T * 0.56);
    this.rope?.shake(0.8);
    await tl;
    o.visible = false;
    wall.wake(0.2);
  }
  async hide() {
    const { wall, o } = this, T = wall.reduced ? 0.01 : 0.8;
    o.visible = true;
    const c = this.rope ? this.rope.at(this.u) : [this.x, this.y], tl = gsap.timeline({ onUpdate: () => wall.wake(0.3) });
    tl.to(this.k.scale, { x: 1, duration: T * 0.3 }, 0)
      .to(this.k.rotation, { y: 0, duration: T * 0.8, ease: 'power2.inOut' }, 0)
      .to(this.fold.uFlat, { value: 0, duration: T * 0.6 }, T * 0.3)
      .to(this.fold.uSwing, { keyframes: [{ value: 0.4, duration: T * 0.4 }, { value: 0.1, duration: T * 0.6 }] }, 0)
      .to(o.position, { x: c[0], y: c[1], z: this.z, duration: T, ease: 'power3.inOut' }, 0)
      .to(o.rotation, { z: this.back.r, duration: T, ease: 'power2.inOut' }, 0)
      .to(this.shade.material.uniforms.uOpacity, { value: 1, duration: T * 0.4 }, T * 0.6);
    const on = this.stuck ? [this.tape] : this.pins.map(p => p.g);
    on.forEach(p => { tl.set(p, { visible: true }, T * 0.7).to(p.position, { y: this.stuck ? -0.03 : 0, duration: T * 0.3, ease: 'power2.out' }, T * 0.7); });
    await tl;
    this.fly = false; this.busy = false;
    this.order(this.i);
    this.va += 0.9; this.vb += 1.4;
    wall.sound.click();
    if (this.rope) { this.rope.shake(0.5); wall.sound.pluck(this.i % 3); }
    wall.wake(2);
  }
}
