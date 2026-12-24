import * as THREE from 'three';
import gsap from 'gsap';
import { PRINT } from '../wall/layout.js';
import { drawPrint, drawBack, canvas, PW, PH } from '../wall/textures.js';

const { w: W, h: H } = PRINT, at = new THREE.Vector3(), SCALE = 1.5;

/* My own print while it is being filled in. It is the real one from the wall all the way through: first the eye goes
   to it, then it is taken down and held next to the questions, and in the end it goes back on the same string. */
export class Hand {
  constructor(wall, sound) {
    this.wall = wall; this.sound = sound;
    this.over = []; // page elements that lie on the paper and move with it, measured in units of the print (512 x 640)
    this.back = false;
  }
  take() {
    this.p = this.wall.prints.find(p => p.guest.slot);
    this.p.still = true;
    this.from = null; this.back = false;
    this.wall.ondraw = () => this.glue();
    // from here on the wall stands at its top; the eye stays where it was
    const y = this.wall.eyeY;
    scrollTo(0, 0);
    this.wall.focus.y += y - this.wall.eyeY;
    this.wall.camHome();
  }
  drop() { this.p.still = false; this.wall.ondraw = null; }

  look(to, T) { return gsap.to(this.wall.focus, { ...to, duration: this.wall.reduced ? 0.01 : T, ease: 'power3.inOut', overwrite: true, onUpdate: () => this.wall.wake(0.3) }); }

  /** Goes so close to the print on its string that it fills this rectangle of the screen. */
  near(rect, T = 0.8) {
    const { wall, p } = this, k = rect.width / (W * wall.unit), s = wall.unit * k;
    p.order(9000); // out of the dark that falls on the others
    return this.look({ x: p.x - (rect.x + rect.width / 2 - innerWidth / 2) / s, y: p.y - H / 2 + (rect.y + rect.height / 2 - innerHeight / 2) / s - wall.eyeY, k, dim: 1 }, T);
  }

  /** Takes it down, if it still hangs, and holds it over this rectangle. Asked again meanwhile, it goes on from where it is. */
  hold(rect, { back = this.back, T = 0.62 } = {}) {
    const { wall, p } = this, { o, k, fold } = p, t = wall.reduced ? 0.01 : T, turn = back !== this.back;
    this.back = back;
    if (!p.fly) {
      p.draw();
      p.fly = true;
      p.order(9000);
      p.letGo();
      this.from = { rope: p.rope, u: p.u };
      p.rope?.shake(0.8); p.rope = null;
      this.sound.paper();
    } else if (turn) this.sound.page('turn');
    p.pins.forEach(q => { q.g.visible = false; });
    this.look({ x: 0, y: 0, k: 1, dim: 1 }, T);
    this.tl?.kill();
    this.tl = gsap.timeline({ onUpdate: () => wall.wake(0.3) })
      .to(o.position, { ...p.spot(rect), duration: t, ease: 'power3.inOut' }, 0)
      .to(o.rotation, { z: 0, duration: t, ease: 'power2.out' }, 0)
      .to(o.scale, { x: 1, y: 1, z: 1, duration: t }, 0)
      .to(fold.uFlat, { value: 0.86, duration: t }, 0)
      .to(fold.uTwist, { value: 0, duration: t }, 0)
      .to(p.shade.material.uniforms.uOpacity, { value: 0, duration: t * 0.5 }, 0)
      .to(k.rotation, { y: back ? Math.PI : 0, duration: t, ease: 'power2.inOut' }, 0);
    if (turn) this.tl.to(fold.uSwing, { keyframes: [{ value: 0.3, duration: t * 0.4, ease: 'power2.out' }, { value: 0, duration: t * 0.6, ease: 'power2.inOut' }] }, 0);
    else this.tl.to(fold.uSwing, { value: 0, duration: t }, 0);
    return this.tl;
  }

  /** The strings were laid out anew under our hands (the window changed): mine has another place now. */
  moved() {
    const { p } = this;
    if (!p.fly || !p.rope) return;
    this.from = { rope: p.rope, u: p.u };
    p.rope = null;
    p.pins.forEach(q => { q.g.visible = false; });
  }

  /** Back to its string, where it is hung up again. */
  async home(T = 0.7) {
    const { wall, p } = this;
    if (!p.fly) { await this.look({ x: 0, y: 0, k: 1, dim: 0 }, T); p.order(p.i); return; }
    const { rope, u } = this.from, { o, k, fold } = p, c = rope ? rope.at(u) : [p.x, p.y], t = wall.reduced ? 0.01 : T;
    this.look({ x: 0, y: 0, k: 1, dim: 0 }, T);
    this.tl?.kill();
    this.tl = gsap.timeline({ onUpdate: () => wall.wake(0.3) })
      .to(o.position, { x: c[0], duration: t, ease: 'power2.inOut' }, 0)
      .to(o.position, { y: c[1], duration: t, ease: 'back.out(1.1)' }, 0)
      .to(o.position, { z: p.z, duration: t, ease: 'power3.inOut' }, 0)
      .to(o.rotation, { keyframes: [{ z: -0.09, duration: t * 0.45, ease: 'power2.out' }, { z: p.rest, duration: t * 0.55, ease: 'power2.inOut' }] }, 0)
      .to(k.rotation, { y: 0, duration: t * 0.8, ease: 'power2.inOut' }, 0)
      .to(fold.uFlat, { value: 0, duration: t * 0.6 }, t * 0.4)
      .to(fold.uSwing, { keyframes: [{ value: 0.34, duration: t * 0.45, ease: 'power2.out' }, { value: 0.12, duration: t * 0.55 }] }, 0)
      .to(p.shade.material.uniforms.uOpacity, { value: 1, duration: t * 0.4 }, t * 0.6);
    this.back = false;
    await this.tl;
    this.tl = null;
    p.fly = false;
    p.x = c[0]; p.y = c[1]; p.a = p.rest; p.va = 0.9; p.b = 0.12; p.vb = 1.6;
    p.order(p.i);
    if (rope) { p.hang(rope, u); rope.shake(0.6); this.sound.pluck(1); } else p.stick();
    wall.wake(2.5);
  }
  /** Slides the wall so far that the print is seen above whatever covers the screen from `top` on. */
  above(top) {
    const { wall, p } = this, bottom = wall.toScreen(p.x, p.y - H - 0.12)[1] - top;
    if (bottom > 0) this.look({ y: this.wall.focus.y - bottom / wall.unit }, 0.6);
  }
  /** The others on the string notice. */
  stir() {
    const { p, wall } = this;
    wall.prints.forEach(q => { if (q !== p && !q.fly) { const d = q.x - p.x, k = 2.2 / (1 + Math.hypot(d, q.y - p.y) * 0.45); q.va += Math.sign(d) * k; q.vb += k; } });
    wall.wake(2.5);
  }
  hurry() { this.tl?.progress(1); }

  /* One canvas for each side, painted again and again. */
  front(o, scale = SCALE) { this.a = this.side(this.a, drawPrint({ seed: this.p.guest.seed, tone: 'color', ...o, scale })); this.p.paint(this.a); }
  behind(o) {
    this.b = this.side(this.b, drawBack({ ...o, scale: SCALE }));
    const u = this.p.mat.uniforms.uBack;
    if (u.value.image === this.b) u.value.needsUpdate = true;
    else { u.value = new THREE.Texture(this.b); u.value.colorSpace = THREE.NoColorSpace; u.value.anisotropy = 8; u.value.needsUpdate = true; }
    this.wall.wake(0.1);
  }
  side(keep, c) {
    const [k, x] = keep ? [keep, keep.getContext('2d')] : canvas(PW * SCALE, PH * SCALE);
    x.clearRect(0, 0, k.width, k.height);
    x.drawImage(c, 0, 0, k.width, k.height);
    return k;
  }
  /** What is on the front now, and putting it back when nothing is changed after all. */
  copy() { const src = this.p.mat.uniforms.uMap.value.image, [c, x] = canvas(src.width, src.height); x.drawImage(src, 0, 0); return c; }
  restore(c) { this.a = this.side(this.a, c); this.p.paint(this.a); }
  develop() {
    const u = this.p.mat.uniforms.uDev;
    gsap.killTweensOf(u);
    if (this.wall.reduced) { u.value = 1; return; }
    u.value = 0;
    gsap.to(u, { value: 1, duration: 1.4, ease: 'sine.inOut', onUpdate: () => this.wall.wake(0.1) });
  }

  /** A point of the print in css pixels. */
  point(x, y) {
    const { p, wall } = this;
    at.set(((x / PW) * 2 - 1) * (W / 2) * (this.back ? -1 : 1), H / 2 - (y / PH) * H, 0).applyMatrix4(p.k.matrixWorld).project(wall.cam);
    return [((at.x + 1) / 2) * innerWidth, ((1 - at.y) / 2) * innerHeight];
  }
  get scale() { const a = this.point(0, 0), b = this.point(PW, 0); return Math.hypot(b[0] - a[0], b[1] - a[1]) / PW; }
  glue() {
    if (!this.over.length) return;
    this.p.o.updateWorldMatrix(true, true); this.wall.cam.updateMatrixWorld();
    const [x, y] = this.point(0, 0), [a, b] = this.point(PW, 0), [c, d] = this.point(0, PH);
    const m = `matrix(${[(a - x) / PW, (b - y) / PW, (c - x) / PH, (d - y) / PH, x, y].map(v => v.toFixed(4)).join()})`;
    if (m !== this.last) { this.last = m; this.over.forEach(e => { e.style.transform = m; }); }
  }
}
