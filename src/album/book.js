import * as THREE from 'three';
import gsap from 'gsap';
import { load, canvas } from '../wall/textures.js';
import { PAGE, CW, CH, share, drawPage } from './pages.js';
import { fa } from '../copy/fa.js';

const B = import.meta.env.BASE_URL, { w: W, h: H } = PAGE;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SEG = 28;

/* A leather album on a table, seen from above. The spine is on the right when it is shut, as in any Persian book:
   leaves wait on the left (x < 0) and are turned over to the right (x > 0). */
export class Book {
  constructor(cv, { sound, on }) {
    this.cv = cv; this.sound = sound; this.on = on;
    this.leaves = []; this.at = 0; this.awake = 0; this.zoomed = null; this.focus = 0;
    this.view = { x: -W / 2, y: 0, z: 1 };
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  async init(photos) {
    const [wood, woodN, leather, leatherN, kraft, ...pics] = await Promise.all([...['walnut', 'walnut-n', 'leather', 'leather-n', 'kraft'].map(n => load(`${B}tex/${n}.webp`)), ...photos.map(p => load(p.src).catch(() => null))]);
    this.photos = photos.map((p, i) => ({ ...p, img: pics[i] })).filter(p => p.img);
    this.img = { leather, leatherN, kraft };
    const r = this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    const s = this.scene = new THREE.Scene();
    s.background = new THREE.Color('#170d07');
    this.cam = new THREE.PerspectiveCamera(17, 1, 2, 260);
    const key = this.key = new THREE.SpotLight('#ffd6a0', 3900, 0, 0.62, 0.85, 2);
    key.position.set(-17, 15, 27); key.target.position.set(0, 0, 0); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 12; key.shadow.camera.far = 60; key.shadow.radius = 5; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
    s.add(key, key.target, new THREE.HemisphereLight('#ffe9cf', '#3a2110', 1.15));

    const table = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshStandardMaterial({ map: this.tex(wood, [3.2, 2.1]), normalMap: this.tex(woodN, [3.2, 2.1], false), color: '#8f7768', roughness: 0.55 }));
    table.rotation.z = 0.05; table.position.z = -0.75; table.receiveShadow = true;
    s.add(table);
    this.build();
    this.input();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.cv);
    this.resize();
    this.look(true);
  }
  dispose() { this.ro?.disconnect(); cancelAnimationFrame(this.raf); this.raf = 1; this.r?.dispose(); this.r?.forceContextLoss(); }

  tex(img, repeat, srgb = true) {
    const t = new THREE.Texture(img);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    t.needsUpdate = true;
    return t;
  }

  build() {
    const { leather, leatherN, kraft } = this.img, t = fa.album, C = 0.32; // the cover is a little larger than the pages
    const skin = new THREE.MeshPhysicalMaterial({ map: this.tex(leather, [2.0, 1.7]), normalMap: this.tex(leatherN, [2.0, 1.7], false), normalScale: new THREE.Vector2(0.9, 0.9), color: '#e2ab92', roughness: 0.52, clearcoat: 0.22, clearcoatRoughness: 0.45 });
    // back cover and spine stay on the table
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + C, H + C * 2, 0.16), skin);
    back.position.set(-(W + C) / 2, 0, -0.62); back.castShadow = back.receiveShadow = true;
    const spine = this.spine = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, H + C * 2, 20, 1), skin);
    spine.scale.x = 0.8; spine.position.set(0.02, 0, -0.42); spine.castShadow = true;
    this.scene.add(back, spine);

    const inner = this.lining(kraft), sets = share(this.photos), faces = [];
    // faces in reading order: right of the first spread, left, right, left…
    sets.forEach((items, i) => faces.push(drawPage(i % 2 ? 'left' : 'right', items, { kraft, seed: i })));
    if (!sets.length) faces.push(drawPage('right', [], { kraft, seed: 1 }), drawPage('left', [], { kraft, seed: 2, note: [t.empty] }));
    else faces.push(drawPage(faces.length % 2 ? 'left' : 'right', [], { kraft, seed: 91, note: [t.nextShot, t.nextShotSub] }));
    if (faces.length % 2) faces.push(drawPage('left', [], { kraft, seed: 92 }));

    // leaf 0 is the front cover. A face turned to the right lies on the back of the leaf before it.
    const face = f => new THREE.MeshStandardMaterial({ map: this.tex(f.canvas), roughness: 0.86, side: THREE.FrontSide });
    const plain = drawPage('left', [], { kraft, seed: 51 }), first = drawPage('left', [], { kraft, seed: 50 });
    this.title(first.canvas);
    const list = [first, ...faces, plain];
    this.addLeaf(skin, inner, true, null, null);
    for (let i = 0; i < list.length - 1; i += 2) this.addLeaf(face(list[i]), face(list[i + 1]), false, list[i], list[i + 1]);
    this.end = this.leaves.length;
    // inside of the back cover
    const last = new THREE.Mesh(new THREE.PlaneGeometry(W, H), inner); last.position.set(-W / 2, 0, -0.52); last.receiveShadow = true;
    this.scene.add(last);
    this.leaves.forEach((l, i) => this.bend(l, 0, i));
    this.stamp();
  }
  lining(kraft) {
    const [c, x] = canvas(CW, CH);
    x.fillStyle = '#5b3420'; x.fillRect(0, 0, CW, CH);
    x.globalAlpha = 0.45; for (let i = 0; i < CW; i += kraft.width) for (let j = 0; j < CH; j += kraft.height) x.drawImage(kraft, i, j);
    x.globalAlpha = 1;
    // a bookplate, slightly crooked, as every borrowed book has
    x.save(); x.translate(CW * 0.5, CH * 0.44); x.rotate(-0.025);
    x.shadowColor = 'rgba(15,6,1,.5)'; x.shadowBlur = 8; x.shadowOffsetX = 3; x.shadowOffsetY = 4;
    x.fillStyle = '#efe3c8'; x.fillRect(-250, -165, 500, 330); x.shadowColor = 'transparent';
    x.strokeStyle = '#7b2618'; x.lineWidth = 3; x.strokeRect(-234, -149, 468, 298); x.lineWidth = 1; x.strokeRect(-226, -141, 452, 282);
    x.fillStyle = '#20130a'; x.textAlign = 'center'; x.direction = 'rtl';
    x.font = '58px Lalezar, sans-serif'; x.fillText(fa.album.plate[0], 0, -26);
    x.font = '34px Lalezar, sans-serif'; x.fillText(fa.album.plate[1], 0, 62);
    x.restore();
    return new THREE.MeshStandardMaterial({ map: this.tex(c), roughness: 0.9 });
  }
  title(c) {
    const x = c.getContext('2d'), t = fa.album;
    x.textAlign = 'center'; x.direction = 'rtl'; x.fillStyle = '#20130a';
    x.font = '92px Lalezar, sans-serif'; x.fillText(t.name, CW / 2 - 40, CH * 0.44);
    x.font = '42px Lalezar, sans-serif'; x.fillText(t.sub, CW / 2 - 40, CH * 0.58);
    x.font = '58px Lalezar, sans-serif'; x.direction = 'ltr'; x.fillStyle = '#5b2a12'; x.fillText('we frame therefore we are', CW / 2 - 40, CH * 0.74);
  }
  /* Gold lettering pressed into the leather. */
  stamp() {
    const [c, x] = canvas(1024, 512);
    const g = x.createLinearGradient(0, 0, 1024, 512); g.addColorStop(0, '#f3d58a'); g.addColorStop(0.45, '#c79a4a'); g.addColorStop(0.6, '#f7e0a0'); g.addColorStop(1, '#a87a34');
    x.fillStyle = g; x.strokeStyle = g; x.textAlign = 'center'; x.direction = 'rtl';
    x.font = '128px Lalezar, sans-serif'; x.fillText(fa.album.name, 512, 250);
    x.font = '54px Lalezar, sans-serif'; x.direction = 'ltr'; x.fillText('we frame.', 512, 400);
    x.lineWidth = 3; x.strokeRect(28, 28, 968, 456); x.lineWidth = 1.4; x.strokeRect(42, 42, 940, 428);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.1), new THREE.MeshStandardMaterial({ map: this.tex(c), transparent: true, metalness: 0.55, roughness: 0.38, emissive: '#5a3a10', emissiveIntensity: 0.35 }));
    m.position.set(-W / 2 - 0.1, 0.4, 0.16);
    this.leaves[0].group.add(m); this.gold = m;
  }

  addLeaf(front, back, cover, f, b) {
    const w = cover ? W + 0.32 : W, h = cover ? H + 0.64 : H, i = this.leaves.length, n = cover ? 1 : SEG;
    const group = new THREE.Group(), leaf = { group, cover, w, h, t: 0, faces: [f, b] };
    if (cover) {
      // stiff board: a box that turns as one piece
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), front), lin = new THREE.Mesh(new THREE.PlaneGeometry(W, H), back);
      box.position.set(-w / 2, 0, 0.06); lin.position.set(-W / 2, 0, -0.025); lin.rotation.y = Math.PI;
      box.castShadow = box.receiveShadow = lin.receiveShadow = true;
      group.add(box, lin);
    } else {
      const make = flip => {
        const g = new THREE.PlaneGeometry(w, h, n, 1), u = g.attributes.uv;
        // column 0 is the spine. The front shows on the left, the back on the right after turning.
        for (let k = 0; k < u.count; k++) u.setX(k, flip ? u.getX(k) : 1 - u.getX(k));
        if (!flip) { const ix = g.index.array; for (let k = 0; k < ix.length; k += 3) [ix[k], ix[k + 1]] = [ix[k + 1], ix[k]]; }
        const m = new THREE.Mesh(g, flip ? back : front);
        m.castShadow = m.receiveShadow = true;
        // both faces of a sheet throw the same shadow, so either side may cast it
        m.material.shadowSide = THREE.DoubleSide;
        group.add(m);
        return m;
      };
      leaf.sides = [make(false), make(true)];
    }
    this.leaves.push(leaf); this.scene.add(group);
    leaf.i = i;
  }

  /* t: 0 lies on the left, 1 lies on the right. In between the sheet bows as paper does. */
  bend(l, t) {
    l.t = t;
    const n = this.leaves.length, i = this.leaves.indexOf(l), zl = -0.02 - i * 0.035 * (12 / Math.max(12, n)), zr = -0.50 + i * 0.035;
    const lie = l.cover ? [0, -0.62] : [zl, zr], z0 = lie[0] + (lie[1] - lie[0]) * t;
    if (l.cover) { l.group.rotation.y = t * Math.PI; l.group.position.set(0, 0, z0 + Math.sin(t * Math.PI) * 0.1); this.spine.position.z = -0.42 - 0.62 * t; return; }
    const a = Math.PI * (1 - t), lift = Math.sin(t * Math.PI), bow = lift * 1.15 * (l.dir || 1), rest = 0.16;
    let x = 0, z = 0;
    const X = [0], Z = [0], ds = l.w / SEG;
    for (let k = 1; k <= SEG; k++) {
      const s = (k - 0.5) / SEG;
      // near the spine the page climbs out of the fold, then lies flat
      const hump = (1 - lift) * rest * Math.exp(-s * 7) * Math.cos(s * 9) * (t < 0.5 ? -1 : 1);
      const q = a + bow * (s - 0.42) + hump;
      x += Math.cos(q) * ds; z += Math.sin(q) * ds;
      X.push(x); Z.push(Math.max(z, 0) + Math.min(z, 0) * 0.2);
    }
    for (let f = 0; f < 2; f++) {
      const m = l.sides[f], P = m.geometry.attributes.position, e = f ? 1 : -1;
      for (let k = 0; k <= SEG; k++) {
        const kx = X[k], nx = X[Math.min(SEG, k + 1)] - X[Math.max(0, k - 1)], nz = Z[Math.min(SEG, k + 1)] - Z[Math.max(0, k - 1)], len = Math.hypot(nx, nz) || 1;
        // the two faces are kept a hair apart along the normal
        const ox = (-nz / len) * 0.006 * e, oz = (nx / len) * 0.006 * e;
        for (let row = 0; row < 2; row++) P.setXYZ(row * (SEG + 1) + k, kx + ox, (row ? -1 : 1) * l.h / 2, z0 + Z[k] + oz);
      }
      P.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  }

  get spread() { return this.at > 0; }
  /* One page at a time on a phone: `focus` says which half of the spread is being read. */
  get single() { return this.cam.aspect < 0.95; }

  async go(d) {
    if (this.turning) return;
    if (this.zoomed) { await this.zoom(null); }
    if (this.single && this.spread) {
      // right page first, then left, then turn
      if (d > 0 && this.focus === 0 && this.at < this.end) { this.focus = 1; this.look(); this.tell(); return; }
      if (d < 0 && this.focus === 1) { this.focus = 0; this.look(); this.tell(); return; }
    }
    const to = this.at + d;
    if (to < 0 || to >= this.end) return;
    const l = this.leaves[d > 0 ? this.at : to];
    this.turning = true;
    l.dir = d > 0 ? -1 : 1;
    this.at = to; this.focus = d > 0 ? 0 : 1;
    this.sound.paper(); if (l.cover) this.sound.clunk();
    this.look(); this.tell();
    const o = { t: l.t };
    await gsap.to(o, { t: d > 0 ? 1 : 0, duration: this.reduced ? 0.01 : l.cover ? 1.0 : 0.85, ease: 'power2.inOut', onUpdate: () => { this.bend(l, o.t); this.wake(0.2); } });
    this.bend(l, d > 0 ? 1 : 0);
    if (l.cover && d < 0) this.sound.clunk();
    this.turning = false;
    this.wake(0.2);
  }
  /* What is on view, in reading order. */
  visible() {
    const out = [], R = this.leaves[this.at - 1]?.faces[1], L = this.leaves[this.at]?.faces[0];
    if (R && (!this.single || this.focus === 0)) R.spots.forEach(s => out.push({ ...s, side: 1 }));
    if (L && (!this.single || this.focus === 1)) L.spots.forEach(s => out.push({ ...s, side: -1 }));
    return out;
  }
  tell() { this.on.change?.({ at: this.at, end: this.end, first: this.at === 0, last: this.at >= this.end - 1 && (!this.single || this.focus === 1), captions: this.visible().map(s => s.caption).filter(Boolean) }); }

  async zoom(s) {
    this.zoomed = s;
    this.on.zoom?.(s);
    if (s) this.sound.paper();
    this.look();
  }
  look(now) {
    const v = this.view, half = W / 2;
    let x = this.at === 0 ? -half - 0.1 : this.single ? (this.focus ? -half : half) : 0, y = -0.45, w = this.at === 0 || this.single ? W + 1.2 : W * 2 + 1.6, h = H + (this.at === 0 ? 3.4 : 2.6);
    if (this.zoomed) { const s = this.zoomed; x = s.side < 0 ? -W + s.x : s.x; y = H / 2 - s.y - 0.35; w = s.w + 1.3; h = s.h + 2.1; }
    const t = Math.tan((this.cam.fov * Math.PI) / 360), z = Math.max(w / 2 / t / this.cam.aspect, h / 2 / t);
    if (now) { Object.assign(v, { x, y, z }); this.wake(0.2); return; }
    gsap.to(v, { x, y, z, duration: this.reduced ? 0.01 : 0.9, ease: 'power2.inOut', overwrite: true, onUpdate: () => this.wake(0.2) });
  }
  resize() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h) return;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
    this.look(true); this.tell();
  }

  wake(t = 1) { this.awake = Math.max(this.awake, t); if (!this.raf && !this.frozen) { this.last = performance.now(); this.raf = requestAnimationFrame(n => this.tick(n)); } }
  tick(now) { const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now; this.raf = 0; this.draw(); this.awake -= dt; if (this.awake > 0 || this.drag) this.raf = requestAnimationFrame(n => this.tick(n)); }
  draw() {
    const v = this.view;
    if (this.gold) this.gold.visible = this.leaves[0].t < 0.5;
    // seen a little from below, like sitting at the table
    this.cam.position.set(v.x, v.y - v.z * 0.16, v.z); this.cam.lookAt(v.x, v.y, 0);
    this.r.render(this.scene, this.cam);
  }

  input() {
    const { cv } = this, ray = new THREE.Raycaster(), p = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), at = new THREE.Vector3();
    const aim = e => { const b = cv.getBoundingClientRect(); p.set(((e.clientX - b.x) / b.width) * 2 - 1, 1 - ((e.clientY - b.y) / b.height) * 2); ray.setFromCamera(p, this.cam); ray.ray.intersectPlane(plane, at); return at; };
    const inside = q => Math.abs(q.y) < H / 2 + 0.5 && q.x > -W - 0.7 && q.x < (this.at ? W + 0.7 : 0.6);
    const spot = q => this.visible().find(s => Math.abs(q.x - (s.side < 0 ? -W + s.x : s.x)) < s.w / 2 + 0.15 && Math.abs(q.y - (H / 2 - s.y)) < s.h / 2 + 0.15);
    cv.addEventListener('pointerdown', e => {
      if (e.button || this.turning || this.drag) return;
      const q = aim(e);
      this.drag = { id: e.pointerId, x0: q.x, sx: e.clientX, far: 0, in: inside(q) };
      if (this.drag.in) cv.setPointerCapture(e.pointerId);
    });
    cv.addEventListener('pointermove', e => {
      const d = this.drag;
      if (!d) { if (e.pointerType === 'mouse') { const q = aim(e); cv.style.cursor = this.zoomed ? 'zoom-out' : spot(q) ? 'zoom-in' : inside(q) ? 'grab' : ''; } return; }
      if (d.id !== e.pointerId || this.zoomed || !d.in) return;
      d.far = Math.max(d.far, Math.abs(e.clientX - d.sx));
      if (d.far < 8) return;
      const q = aim(e);
      if (!d.leaf) {
        const next = e.clientX > d.sx; // pulled to the right: on to the next page
        if (this.single && this.spread && ((next && this.focus === 0) || (!next && this.focus === 1))) { this.drag = null; this.go(next ? 1 : -1); return; }
        const i = next ? this.at : this.at - 1;
        if (i < 0 || i > this.end - 2) return;
        d.leaf = this.leaves[i]; d.next = next; d.leaf.dir = next ? -1 : 1; d.x0 = q.x;
        gsap.killTweensOf(this.view);
        this.sound.paper();
        cv.style.cursor = 'grabbing';
      }
      const k = clamp(Math.abs(q.x - d.x0) / (W * 1.7), 0, 1);
      d.k = (d.next ? q.x > d.x0 : q.x < d.x0) ? k : 0;
      this.bend(d.leaf, d.next ? d.k : 1 - d.k);
      this.wake(0.3);
    });
    const end = async e => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null; cv.style.cursor = '';
      if (d.leaf) {
        const done = d.k > 0.22 && e.type === 'pointerup', l = d.leaf, to = done === d.next ? 1 : 0;
        this.turning = true;
        if (done) { this.at += d.next ? 1 : -1; this.focus = d.next ? 0 : 1; this.look(); this.tell(); }
        const o = { t: l.t };
        await gsap.to(o, { t: to, duration: this.reduced ? 0.01 : 0.2 + 0.5 * Math.abs(to - l.t), ease: 'power2.out', onUpdate: () => { this.bend(l, o.t); this.wake(0.2); } });
        if (l.cover) this.sound.clunk();
        this.turning = false;
        return;
      }
      if (d.far > 8 || e.type !== 'pointerup') return;
      const q = aim(e);
      if (this.zoomed) { this.zoom(null); return; }
      const s = spot(q);
      if (s) { this.zoom(s); return; }
      if (!inside(q)) { this.on.away?.(); return; }
      this.go(this.single ? 1 : q.x < 0 ? 1 : -1);
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }
}
