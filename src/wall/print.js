import * as THREE from 'three';
import gsap from 'gsap';
import { printVert, printFrag, shadowVert, shadowFrag } from './shaders.js';
import { PRINT, jitter } from './layout.js';
import { Z } from './rope.js';
import { tape, clipOn, holder } from './clips.js';
import { tex, drawTag } from './textures.js';

const { w: W, h: H } = PRINT;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const WEAR = [0, 0.05, 0.13, 0.27, 0.46, 0.60, 0.70, 0.76];
const front = new THREE.PlaneGeometry(W, H, 28, 34).translate(0, -H / 2, 0);
const under = new THREE.PlaneGeometry(W, H, 10, 12).translate(0, -H / 2, 0);

/* One hanging print: paper, pegs and shadow, plus a small pendulum. */
export class Print {
  constructor(wall, guest, image, i) {
    this.wall = wall; this.guest = guest; this.i = i;
    Object.assign(this, { x: 0, y: 0, a: 0, va: 0, b: 0, vb: 0, u: 0.5, up: 0, vx: 0, vy: 0, tx: 0, ty: 0, jx: 0, jy: 0, busy: false, rope: null, stuck: false, fly: false, still: false });
    const s = this.seed = guest.seed ?? i, r = k => jitter(s, k);
    this.rest = (r(4.1) - 0.5) * 0.075;
    this.z = Z + 0.012 + (i % 7) * 0.006;
    const M = wall.mats, big = r(6.7) > 0.7 ? 1.9 : 1;
    this.fold = {
      uTop: { value: 0.1 }, uCrum: { value: new THREE.Vector3(r(31.1), r(32.3), r(33.7)) },
      uSwing: { value: 0 }, uTwist: { value: 0 }, uPegs: { value: 1 }, uFlat: { value: 0 },
      uRoll: { value: (r(3.3) - 0.35) * 0.13 }, uCurl: { value: new THREE.Vector3(0.05 + r(1.1) * 0.17 * big, 0.04 + r(1.9) * 0.15 * big, r(5.2) - 0.5) },
    };
    const turn = r(8.8) * 6.283;
    this.mat = new THREE.ShaderMaterial({
      vertexShader: printVert, fragmentShader: printFrag, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { ...this.fold, uMap: { value: image }, uBack: { value: M.back.value }, uDev: { value: 1 }, uCrumple: M.crumple, uEye: M.eye, uGloss: { value: 0.8 + r(9.1) * 0.7 }, uBright: { value: 1 }, uSeed: { value: new THREE.Vector4(r(1.3), r(1.7), Math.cos(turn), Math.sin(turn)) } },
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
    this.pins = [];
    this.fit(this.times = guest.moves || 0);
    this.tape = null;
    wall.scene.add(this.o);
    this.age(guest.moves || 0, true);
    this.order(i);
  }

  /** Finds something to hang it with. Every time it is hung again it is something else. */
  fit(n) {
    const { wall, seed } = this, M = wall.mats, { kind, set } = holder(this.i, seed, n), r = k => jitter(seed + n * 11, k);
    this.pins.forEach(p => this.o.remove(p.g));
    this.pegs = this.fold.uPegs.value = set.length;
    this.pins = (this.pegs === 2 ? [-0.62, 0.62] : [0]).map((x, k) => {
      const look = (kind === 'peg' ? M.pegs : M.clips)[set[k]], g = new THREE.Group();
      const peg = wall.sprite(look.mat, 0.345, 0.988, 3, g), sh = wall.sprite(look.shadow, 0.345, 0.988, 0.2, g);
      const low = { peg: 0, pin: 0.25, wire: 0.22, jaw: 0.21 }[kind]; // small things have to reach down over the string to the paper
      peg.position.set(0, 0.262 - low, 0.07);
      sh.position.set(0.17, 0.07 - low, -0.2);
      const lean = (r(k + 14.2) - 0.5) * (kind === 'peg' ? 0.16 : 0.34);
      g.position.x = x + (kind === 'peg' ? 0 : (r(k + 3.4) - 0.5) * 0.12);
      g.rotation.z = lean;
      g.visible = false;
      this.o.add(g);
      return { g, peg, sh, set: look, kind, lean, side: k ? 1 : -1 };
    });
  }

  dispose() { this.tag(null); this.wall.scene.remove(this.o); this.mat.uniforms.uMap.value.dispose(); this.mat.dispose(); this.shade.material.dispose(); this.tape?.userData.drop(); }

  /** Every move crumples the paper a little more, but only at the top, where it was held: hardly at the second one,
      plainly from the fourth, and never further than that. The picture stays clean. */
  age(moves, now) {
    this.moves = moves;
    const top = this.fold.uTop, v = 0.02 + jitter(this.seed, 13.7) * 0.05 + WEAR[Math.min(moves, WEAR.length - 1)];
    gsap.killTweensOf(top);
    if (now) top.value = v;
    else gsap.to(top, { value: v, duration: 0.34, ease: 'back.out(2.4)', onUpdate: () => this.wall.wake(0.1) });
  }

  order(rank) {
    if (rank !== undefined) this.rank = rank;
    const o = 2 + this.rank * 0.001, lifted = this.up > 0.02;
    this.sheet.renderOrder = o;
    this.shade.renderOrder = lifted ? o - 0.0002 : 0.3;
    if (this.label) this.label.renderOrder = o + 0.0006;
    if (this.tape) { this.tape.userData.m.renderOrder = o + 0.0004; this.tape.userData.s.renderOrder = o + 0.0002; }
    this.pins.forEach(p => { p.peg.renderOrder = o + 0.0004; p.sh.renderOrder = lifted ? o - 0.0003 : 0.2; });
  }

  /** `now` puts it there without the clips having to be seen closing. */
  hang(rope, u, now) {
    this.rope = rope; this.u = u; this.stuck = false;
    const c = rope.at(u);
    if (!this.placed) { this.x = c[0]; this.y = c[1]; this.placed = true; }
    this.jx = this.x - c[0]; this.jy = this.y - c[1];
    if (now) this.pins.forEach(p => { gsap.killTweensOf([p.g.position, p.g.rotation, p.peg.scale]); p.g.visible = true; p.g.position.y = p.g.position.z = 0; p.g.rotation.z = p.lean; p.peg.scale.set(1, 1, 1); });
    else { if (!this.rehung) this.times--; this.rehung = true; this.clipOn(); }
  }
  clipOn(worn) {
    const { wall } = this;
    this.fit(++this.times);
    this.order();
    this.pins.forEach((p, k) => clipOn(wall, p, 0.04 + k * 0.13, () => {
      wall.sound.click(); wall.sound.paper();
      this.vb += 1.5; this.va += p.side * 0.5;
      this.rope?.shake(0.35);
      if (k === this.pins.length - 1) worn?.();
    }));
  }
  stick(worn) {
    const { wall } = this, t = this.tape = tape(wall, this.seed + this.moves), T = wall.reduced ? 0.001 : 1, m = t.userData.mat.uniforms.uPeel;
    this.rope = null; this.stuck = true;
    this.pins.forEach(p => { p.g.visible = false; });
    this.sa = clamp(this.a, -0.25, 0.25) || this.rest * 2;
    this.o.add(t);
    t.rotation.z = (jitter(this.seed + this.moves, 5) - 0.5) * 0.3;
    this.order();
    // its left end touches first, then a thumb runs along it
    m.value = 0.86;
    gsap.timeline({ onUpdate: () => wall.wake(0.4) })
      .fromTo(t.position, { x: 0, y: 0.5, z: 0.9 }, { y: -0.02, z: 0.03, duration: 0.24 * T, ease: 'power2.in' })
      .add(() => { wall.sound.tape(); this.vb += 1.4; })
      .to(m, { value: 0, duration: 0.3 * T, ease: 'power1.inOut' })
      .add(() => worn?.());
  }

  /** Lets go of whatever holds it: clips spring open and drop, tape peels off and flutters down. */
  letGo() {
    const { wall } = this;
    if (this.tape) {
      const t = this.tape, m = t.userData.mat.uniforms.uPeel;
      this.tape = null;
      gsap.killTweensOf([t.position, m]);
      t.userData.s.visible = false;
      wall.sound.tape(true);
      gsap.to(m, { value: 0.62, duration: wall.reduced ? 0 : 0.2, ease: 'power2.in' });
      wall.falling.add(t, { vx: -0.7 - Math.random(), vy: 1.6, spin: 2.5 + Math.random() * 3, wait: 0.17 });
    }
    this.pins.forEach(p => {
      gsap.killTweensOf([p.g.position, p.g.rotation, p.peg.scale]);
      if (!p.g.visible) return;
      const g = new THREE.Group(), sh = wall.sprite(p.set.shadow, 0.345, 0.988, 0.2, g), peg = wall.sprite(p.set.mat, 0.345, 0.988, 4, g);
      peg.position.copy(p.peg.position); sh.position.copy(p.sh.position);
      g.position.copy(p.g.position); g.rotation.copy(p.g.rotation);
      this.o.add(g);
      p.g.visible = false;
      if (p.kind === 'peg' || p.kind === 'jaw') gsap.fromTo(peg.scale, { x: 1.35 }, { x: 1, duration: 0.18, ease: 'power2.in' });
      wall.falling.add(g, { vx: p.side * (0.4 + Math.random() * 1.3), vy: 2.4 + Math.random(), spin: p.side * -(2 + Math.random() * 5) });
    });
  }
  lift(on) {
    gsap.to(this, { up: on ? 1 : 0, duration: on ? 0.28 : 0.42, ease: on ? 'power2.out' : 'bounce.out', onComplete: () => this.order() });
    if (on) { this.up = 0.03; this.order(); }
  }

  /** Walks by itself to a free place on another string. */
  travel(rope) {
    const { wall } = this, u = this.gap(rope), c = rope.at(u), s = [this.x, this.y], m = { t: 0 }, top = Math.max(s[1], c[1]) + 0.6;
    this.letGo();
    this.rope = null; this.busy = true; this.stuck = false;
    this.order(++wall.top);
    this.lift(true);
    wall.wake(2);
    return gsap.to(m, {
      t: 1, duration: wall.reduced ? 0.01 : 0.95, ease: 'power2.inOut',
      onUpdate: () => { const t = m.t, i = 1 - t; this.tx = i * i * s[0] + i * t * (s[0] + c[0]) + t * t * c[0]; this.ty = i * i * s[1] + 2 * i * t * top + t * t * c[1]; },
      onComplete: () => { this.busy = false; this.lift(false); this.hang(rope, u); wall.sound.pluck(2); wall.wake(3); },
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
        this.letGo();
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
    if (this.still) { rest = 0; stiff = 130; drag = 13; ax = 0; } // someone is writing on it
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

  /** Where it has to be in the room to cover this rectangle of the screen. */
  spot(rect) {
    const { wall } = this, s = (H * wall.unit) / rect.height;
    const cx = (rect.x + rect.width / 2) / innerWidth - 0.5, cy = 0.5 - (rect.y + rect.height / 2) / innerHeight;
    return { x: cx * wall.vw * s, y: wall.eyeY + cy * wall.vh * s + H / 2, z: wall.D * (1 - s) };
  }
  /** Other words or another photo on the same sheet. */
  paint(canvas) {
    const u = this.mat.uniforms.uMap, old = u.value;
    if (old.image === canvas) old.needsUpdate = true;
    else { u.value = tex(canvas); old.dispose(); }
    this.wall.wake(0.1);
  }
  /** A paper label at its lower edge, or none. */
  tag(text) {
    if (this.label) { this.o.remove(this.label); this.label.material.uniforms.uMap.value.dispose(); this.label.material.dispose(); this.label = null; }
    if (!text) return;
    const { wall } = this, c = drawTag(text), k = 0.0042;
    this.label = wall.sprite(wall.flat(tex(c)), c.width * k, c.height * k, 3, this.o);
    this.label.position.set(-0.62, -H - 0.02, 0.14);
    this.label.rotation.z = 0.09;
    this.order();
  }

  /** Off the string, turned over, and laid exactly on the page's paper sheet. */
  async show(rect) {
    const { wall, o } = this, at = this.spot(rect), T = wall.reduced ? 0.01 : 0.95;
    this.fly = true; this.busy = true;
    this.back = { p: o.position.clone(), r: o.rotation.z };
    this.order(9000);
    wall.camHome();
    const tl = gsap.timeline({ onUpdate: () => wall.wake(0.3) });
    this.letGo();
    tl.to(this.shade.material.uniforms.uOpacity, { value: 0, duration: T * 0.5 }, 0)
      .to(this.fold.uFlat, { value: 1, duration: T * 0.7, ease: 'power1.inOut' }, T * 0.3)
      .to(this.fold.uSwing, { keyframes: [{ value: 0.5, duration: T * 0.35, ease: 'power2.out' }, { value: 0, duration: T * 0.6, ease: 'power2.inOut' }] }, 0)
      .to(o.position, { ...at, duration: T, ease: 'power3.inOut' }, 0)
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
    await tl;
    this.fly = false; this.busy = false;
    this.order(this.i);
    this.va += 0.9; this.vb += 1.4;
    if (this.rope) { this.clipOn(); this.rope.shake(0.5); wall.sound.pluck(this.i % 3); } else this.stick();
    wall.wake(2);
  }
}
