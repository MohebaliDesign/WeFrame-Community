import * as THREE from 'three';
import gsap from 'gsap';
import { load, canvas } from '../wall/textures.js';
import { PAGE, CW, CH, share, drawPage, fibres } from './pages.js';
import { Twine } from './twine.js';
import { Sheet } from './sheet.js';
import { fa } from '../copy/fa.js';

const B = import.meta.env.BASE_URL, { w: W, h: H } = PAGE;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const SEG = 36, ROWS = 14;
const COVER = { w: W + 0.32, h: H + 0.64 };
const STICKERS = ['star', 'camera', 'flower', 'tape', 'tea', 'stamp', 'crayon', 'hello', 'ticket', 'tv'];

/* A leather album on a table, seen from above. The spine is on the right when it is shut, as in any Persian book:
   leaves wait on the left (x < 0) and are turned over to the right (x > 0). */
export class Book {
  constructor(cv, { sound, on }) {
    this.cv = cv; this.sound = sound; this.on = on;
    this.leaves = []; this.at = 0; this.awake = 0; this.zoomed = null; this.focus = 0;
    this.view = { x: -W / 2, y: 0, z: 1 };
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  }

  /** Only what the shut album needs, so it can be lifted at once. The pages follow in fill(). */
  async init() {
    const [wood, woodN, leather, leatherN, kraft, twine] = await Promise.all(['walnut', 'walnut-n', 'leather', 'leather-n', 'kraft', 'twine'].map(n => load(`${B}tex/${n}.webp`)));
    this.img = { leather, leatherN, kraft };
    const r = this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    r.setClearColor('#2a190d', 1);
    const s = this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(17, 1, 2, 260);
    this.tilt = 0.16;
    const key = this.key = new THREE.SpotLight('#fff0dc', 4000, 0, 0.62, 0.85, 2);
    key.position.set(-17, 15, 27); key.target.position.set(0, 0, 0); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.camera.near = 12; key.shadow.camera.far = 60; key.shadow.radius = 5; key.shadow.bias = -0.0009; key.shadow.normalBias = 0.07;
    s.add(key, key.target, new THREE.HemisphereLight('#fff6ea', '#6a4a34', 1.6));

    const table = this.table = new THREE.Mesh(new THREE.PlaneGeometry(90, 60), new THREE.MeshStandardMaterial({ map: this.tex(wood, [3.2, 2.1]), normalMap: this.tex(woodN, [3.2, 2.1], false), color: '#b0927e', roughness: 0.55, transparent: true }));
    table.rotation.z = 0.05; table.position.z = -0.75; table.receiveShadow = true; table.renderOrder = -1;
    s.add(table);
    this.body = new THREE.Group();
    s.add(this.body);
    this.binding();
    const line = this.tex(twine); line.wrapS = THREE.RepeatWrapping;
    this.twine = new Twine(line, COVER.w, COVER.h);
    this.twine.group.position.set(-COVER.w / 2, 0, 0.15);
    this.body.add(this.twine.group);
    this.input();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.cv);
    this.resize();
    this.look(true);
  }

  /** The way from its place on the shelf (`rect`, in page pixels) to the middle of the screen, untied, and down onto the table.
      Built with the album in either place: played forwards it arrives, played backwards it goes home. */
  way(rect) {
    const { body, twine, sound } = this, o = { pull: 0, off: 0, table: 0 }, back = () => tl.timeScale() < 0;
    const lay = () => {
      twine.set(o.pull, o.off); this.table.material.opacity = o.table; this.r.setClearAlpha(o.table); this.tilt = 0.16 * o.table;
      if (back() && tl.time() < 1.15) this.on.light?.();
      this.wake(0.2);
    };
    const b = this.cv.getBoundingClientRect(), v = this.view, per = (2 * v.z * Math.tan((this.cam.fov * Math.PI) / 360)) / b.height;
    const k = (rect.width * per) / COVER.w, cx = v.x + (rect.x + rect.width / 2 - b.x - b.width / 2) * per, cy = v.y - (rect.y + rect.height / 2 - b.y - b.height / 2) * per;
    body.scale.setScalar(k); body.position.set(cx + (COVER.w / 2) * k, cy, 0); body.rotation.set(0, 0, 0);
    this.gold.material.opacity = 0;
    const x1 = v.x + COVER.w / 2, y1 = v.y + 0.35, tl = gsap.timeline({ paused: true, onUpdate: lay });
    // up from the shelf: first a small lift, then towards us with a lean
    tl.to(body.position, { y: cy + 0.9, duration: 0.26, ease: 'power2.out' }, 0)
      .to(body.position, { x: x1, duration: 0.95, ease: 'power3.inOut' }, 0.12)
      .to(body.position, { y: y1, z: 3.2, duration: 0.85, ease: 'power3.inOut' }, 0.24)
      .to(body.scale, { x: 0.94, y: 0.94, z: 0.94, duration: 0.95, ease: 'power3.inOut' }, 0.12)
      .to(body.rotation, { keyframes: [{ x: -0.20, y: 0.34, z: 0.05, duration: 0.5, ease: 'sine.inOut' }, { x: 0, y: 0, z: 0, duration: 0.6, ease: 'power2.out' }] }, 0.06)
      .to(this.gold.material, { opacity: 1, duration: 0.6 }, 0.3)
      // both ends of the bow are drawn apart
      .add(() => sound.creak(0.7), 1.22)
      .to(o, { pull: 1, duration: 1.05, ease: 'power1.inOut' }, 1.2)
      .to(body.rotation, { keyframes: [{ z: 0.012, duration: 0.2 }, { z: -0.014, duration: 0.3 }, { z: 0, duration: 0.4 }] }, 1.3)
      .add(() => { sound.click(); sound.paper(); }, 2.2)
      .to(o, { off: 1, duration: 0.75, ease: 'power1.in' }, 2.22)
      // the room changes to a table and the album is put down on it
      .to(o, { table: 1, duration: 0.75, ease: 'power1.inOut' }, 2.45)
      .add(() => this.on.table?.(!back()), 2.5)
      .to(body.scale, { x: 1, y: 1, z: 1, duration: 0.62, ease: 'power2.in' }, 2.62)
      .to(body.position, { x: 0, y: 0, z: 0, duration: 0.62, ease: 'power2.in' }, 2.62)
      .add(() => { if (back()) sound.paper(); else { sound.clunk(); navigator.vibrate?.(12); } })
      .to(body.rotation, { keyframes: [{ x: 0.012, duration: 0.07 }, { x: 0, duration: 0.16 }] });
    this.lay = lay;
    return tl;
  }
  async arrive(rect, started) {
    if (this.reduced || !rect) { this.twine.set(1, 1); this.table.material.opacity = 1; this.r.setClearAlpha(1); this.wake(0.2); started?.(); return; }
    this.turning = true;
    const tl = this.intro = this.way(rect);
    this.lay();
    this.draw();
    await started?.();
    if (this.leaving) return;
    this.sound.paper();
    await new Promise(done => { this.landed = done; tl.eventCallback('onComplete', done); tl.play(); });
    if (this.leaving) return;
    this.intro = null;
    // the cover breathes once: this is where it opens
    const c = this.leaves[0], q = { t: 0 };
    await gsap.to(this.breath = q, { keyframes: [{ t: 0.055, duration: 0.3, ease: 'power2.out' }, { t: 0, duration: 0.3, ease: 'bounce.out' }], onUpdate: () => { this.bend(c, q.t); this.wake(0.2); } });
    if (!this.leaving) this.turning = false;
  }
  /** Shut, tied up again and put back on the shelf. It starts from whatever is happening now. */
  async leave(rect) {
    if (this.reduced || !rect) return;
    this.leaving = this.turning = true; this.drag = null; this.rushed = false;
    let tl = this.intro;
    if (!tl) {
      gsap.killTweensOf([this.breath, this.cover].filter(Boolean));
      const open = this.leaves.filter(l => l.t > 0.001 || l.sheet), pages = open.filter(l => !l.cover).reverse(), cover = open.find(l => l.cover);
      this.at = 0; this.focus = 0; this.zoomed = null;
      this.look();
      const shut = this.intro = gsap.timeline();
      if (pages.length) shut.add(() => this.sound.page('turn'), 0);
      // all the leaves together, one just behind the other
      pages.forEach((l, i) => {
        const q = { t: l.sheet ? l.sheet.turned : l.t };
        l.sheet = null; l.bow = 0;
        shut.to(q, { t: 0, duration: 0.62, ease: 'power2.inOut', onUpdate: () => { l.bow = 1.1 * Math.sin(Math.PI * q.t); this.bend(l, q.t); this.wake(0.2); } }, Math.min(0.24, i * 0.05));
      });
      if (cover) {
        const q = { t: cover.t };
        shut.to(q, { t: 0, duration: 0.6, ease: 'power2.in', onUpdate: () => { this.bend(cover, q.t); this.wake(0.2); } }, pages.length ? 0.42 : 0).add(() => this.sound.clunk());
      }
      if (!open.length) shut.to({}, { duration: 0.35 });
      await Promise.all([shut, new Promise(r => setTimeout(r, open.length ? 0 : 350))]);
      this.look(true);
      tl = this.way(rect);
      tl.timeScale(-1);
      tl.progress(1, true);
      this.lay();
    }
    this.landed?.();
    await new Promise(done => {
      this.intro = tl;
      gsap.killTweensOf(tl);
      tl.eventCallback('onComplete', null).eventCallback('onReverseComplete', done);
      tl.play().timeScale(this.rushed ? -4.5 : -1.5);
      if (!this.rushed) gsap.to(tl, { timeScale: -2.1, duration: 0.6, ease: 'power1.in' });
    });
    this.intro = null;
  }
  /** Somebody in a hurry taps once more. */
  hurry() { this.rushed = true; const tl = this.intro; if (tl) gsap.to(tl, { timeScale: tl.timeScale() < 0 ? -4.5 : 4, duration: 0.2, overwrite: true }); }

  dispose() { this.ro?.disconnect(); cancelAnimationFrame(this.raf); this.raf = 1; this.r?.dispose(); this.r?.forceContextLoss(); }

  tex(img, repeat, srgb = true) {
    const t = new THREE.Texture(img);
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8;
    if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
    t.needsUpdate = true;
    return t;
  }

  binding() {
    const { leather, leatherN, kraft } = this.img, C = 0.32; // the cover is a little larger than the pages
    const skin = new THREE.MeshPhysicalMaterial({ map: this.tex(leather, [2.0, 1.7]), normalMap: this.tex(leatherN, [2.0, 1.7], false), normalScale: new THREE.Vector2(0.9, 0.9), color: '#dd9c86', roughness: 0.6, clearcoat: 0.16, clearcoatRoughness: 0.45 });
    // back cover and spine stay on the table
    const back = new THREE.Mesh(new THREE.BoxGeometry(W + C, H + C * 2, 0.16), skin);
    back.position.set(-(W + C) / 2, 0, -0.62); back.castShadow = back.receiveShadow = true;
    const spine = this.spine = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, H + C * 2, 20, 1), skin);
    spine.scale.x = 0.8; spine.position.set(0.02, 0, -0.42); spine.castShadow = true;
    const inner = this.inner = this.lining(kraft);
    // inside of the back cover
    const last = new THREE.Mesh(new THREE.PlaneGeometry(W, H), inner); last.position.set(-W / 2, 0, -0.52); last.receiveShadow = true;
    // the edges of the pages, for as long as it is shut
    const block = new THREE.Mesh(new THREE.BoxGeometry(W - 0.1, H - 0.12, 0.44), new THREE.MeshStandardMaterial({ color: '#b08a5c', roughness: 0.95 }));
    block.position.set(-W / 2 + 0.03, 0, -0.29); this.block = block;
    this.body.add(back, spine, last, block);
    this.addLeaf(skin, inner, true, null, null);
    this.end = 1;
    this.brass();
    this.stamp();
    this.bend(this.leaves[0], 0);
  }
  brass() {
    const g = new THREE.ExtrudeGeometry(new THREE.Shape([[0, 0], [1.5, 0], [0, 1.5]].map(p => new THREE.Vector2(...p))), { depth: 0.05, bevelEnabled: true, bevelSize: 0.03, bevelThickness: 0.03, bevelSegments: 2 });
    const m = new THREE.MeshStandardMaterial({ color: '#8f6a30', metalness: 0.25, roughness: 0.62, side: THREE.DoubleSide });
    for (const k of [1, -1]) {
      const c = new THREE.Mesh(g, m);
      c.scale.y = k; c.position.set(-COVER.w - 0.02, (-k * COVER.h) / 2 - k * 0.02, 0.10); c.castShadow = c.receiveShadow = true;
      this.leaves[0].group.add(c);
    }
  }

  async fill(photos) {
    const { kraft } = this.img, t = fa.album, get = src => load(src).catch(() => null);
    const [pics, cuts] = await Promise.all([Promise.all(photos.map(p => get(p.src))), Promise.all(STICKERS.map(n => get(`${B}tex/st-${n}.webp`)))]);
    this.photos = photos.map((p, i) => ({ ...p, img: pics[i] })).filter(p => p.img);
    const stick = cuts.filter(Boolean), sets = share(this.photos), faces = [], inner = this.inner;
    // faces in reading order: right of the first spread, left, right, left…
    sets.forEach((items, i) => faces.push(drawPage(i % 2 ? 'left' : 'right', items, { kraft, seed: i, stick })));
    if (!sets.length) faces.push(drawPage('right', [], { kraft, seed: 1 }), drawPage('left', [], { kraft, seed: 2, note: [t.empty] }));
    else faces.push(drawPage(faces.length % 2 ? 'left' : 'right', [], { kraft, stick, seed: 94, note: [t.nextShot, t.nextShotSub] }));
    if (faces.length % 2) faces.push(drawPage('left', [], { kraft, seed: 92 }));

    // leaf 0 is the front cover. A face turned to the right lies on the back of the leaf before it.
    const tooth = this.tex(fibres(), [2.6, 2.2], false), face = f => new THREE.MeshStandardMaterial({ map: this.tex(f.canvas), bumpMap: tooth, bumpScale: 0.9, roughness: 0.92, side: THREE.FrontSide });
    const plain = drawPage('left', [], { kraft, seed: 51 }), first = drawPage('left', [], { kraft, seed: 50 });
    this.title(first.canvas);
    const list = [first, ...faces, plain];
    for (let i = 0; i < list.length - 1; i += 2) this.addLeaf(face(list[i]), face(list[i + 1]), false, list[i], list[i + 1]);
    this.end = this.leaves.length;
    this.leaves.forEach((l, i) => { if (!l.cover) this.bend(l, 0, i); });
    this.block.visible = false;
    this.leaves.forEach(l => l.sides?.forEach(m => this.r.initTexture(m.material.map)));
    this.tell(); this.wake(0.2);
  }
  lining(kraft) {
    const [c, x] = canvas(CW, CH);
    x.fillStyle = '#5b3420'; x.fillRect(0, 0, CW, CH);
    x.globalAlpha = 0.45; for (let i = 0; i < CW; i += kraft.width) for (let j = 0; j < CH; j += kraft.height) x.drawImage(kraft, i, j);
    x.globalAlpha = 1;
    // a bookplate, slightly crooked, as every borrowed book has
    x.save(); x.translate(CW * 0.5, CH * 0.44); x.rotate(-0.025);
    x.shadowColor = 'rgba(15,6,1,.5)'; x.shadowBlur = 8; x.shadowOffsetX = 3; x.shadowOffsetY = 4;
    x.fillStyle = '#fbf5e8'; x.fillRect(-250, -165, 500, 330); x.shadowColor = 'transparent';
    x.strokeStyle = '#7b2618'; x.lineWidth = 3; x.strokeRect(-234, -149, 468, 298); x.lineWidth = 1; x.strokeRect(-226, -141, 452, 282);
    x.fillStyle = '#20130a'; x.textAlign = 'center'; x.direction = 'rtl';
    x.font = '58px Lalezar, sans-serif'; x.fillText(fa.album.plate[0], 0, -26);
    x.font = '500 28px "Estedad Variable", sans-serif'; x.fillText(fa.album.plate[1], 0, 62);
    x.restore();
    return new THREE.MeshStandardMaterial({ map: this.tex(c), roughness: 0.9 });
  }
  title(c) {
    const x = c.getContext('2d'), t = fa.album;
    x.textAlign = 'center'; x.direction = 'rtl'; x.fillStyle = '#20130a';
    x.font = '92px Lalezar, sans-serif'; x.fillText(t.name, CW / 2 - 40, CH * 0.44);
    x.font = '500 38px "Estedad Variable", sans-serif'; x.fillText(t.sub, CW / 2 - 40, CH * 0.58);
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
    const m = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 3.1), new THREE.MeshStandardMaterial({ map: this.tex(c), transparent: true, metalness: 0.5, roughness: 0.38, emissive: '#5a3a10', emissiveIntensity: 0.35 }));
    m.position.set(-W / 2 - 0.1, 0.4, 0.16);
    this.leaves[0].group.add(m); this.gold = m;
  }

  addLeaf(front, back, cover, f, b) {
    const w = cover ? W + 0.32 : W, h = cover ? H + 0.64 : H, i = this.leaves.length, n = cover ? 1 : SEG;
    const group = new THREE.Group(), leaf = { group, cover, w, h, t: 0, faces: [f, b], bow: 0, flap: 0, sheet: null };
    if (cover) {
      // stiff board: a box that turns as one piece
      const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.16), front), lin = new THREE.Mesh(new THREE.PlaneGeometry(W, H), back);
      box.position.set(-w / 2, 0, 0.06); lin.position.set(-W / 2, 0, -0.025); lin.rotation.y = Math.PI;
      box.castShadow = box.receiveShadow = lin.receiveShadow = true;
      group.add(box, lin);
    } else {
      const make = flip => {
        const g = new THREE.PlaneGeometry(w, h, n, ROWS), u = g.attributes.uv;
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
    this.leaves.push(leaf); this.body.add(group);
    leaf.i = i;
  }

  /* t: 0 lies on the left, 1 lies on the right. A page that is being turned takes its shape from its `sheet`;
     otherwise it lies flat, or is bowed by `bow` on its way back when the whole album is shut. */
  bend(l, t) {
    l.t = t;
    const n = this.leaves.length, i = l.i, zl = -0.02 - i * 0.035 * (12 / Math.max(12, n)), zr = -0.50 + i * 0.035;
    const lie = l.cover ? [0, -0.62] : [zl, zr], z0 = lie[0] + (lie[1] - lie[0]) * t;
    if (l.cover) { l.group.rotation.y = t * Math.PI; l.group.position.set(0, 0, z0 + Math.sin(t * Math.PI) * 0.1); this.spine.position.z = -0.42 - 0.62 * t; return; }
    const ds = l.w / SEG, C = SEG + 1, X = l.X ||= new Float32Array(C * (ROWS + 1)), Z = l.Z ||= new Float32Array(C * (ROWS + 1)), { sheet, flap } = l;
    const a = Math.PI * (1 - t), bow = Math.sin(t * Math.PI) * l.bow;
    for (let r = 0; r <= ROWS; r++) {
      const v = 1 - (r / ROWS) * 2;
      let x = 0, z = 0;
      for (let k = 0; k <= SEG; k++) {
        const o = r * C + k;
        if (k) {
          const s = (k - 0.5) / SEG, q = sheet ? (sheet.at(k - 1, v) + sheet.at(k, v)) / 2 : a + bow * (s - 0.42), left = q > Math.PI / 2, down = Math.cos(q) ** 4;
          // near the spine a page that lies down climbs out of the fold first, and its loose edge never lies quite flat
          const e = q + (left ? -1 : 1) * down * (0.16 * Math.exp(-s * 7) * Math.cos(s * 9) + (0.055 + flap) * (s - 0.62) * s * s);
          x += Math.cos(e) * ds; z += Math.sin(e) * ds;
        }
        X[o] = x; Z[o] = Math.max(z, 0) + Math.min(z, 0) * 0.2;
      }
    }
    for (let f = 0; f < 2; f++) {
      const m = l.sides[f], P = m.geometry.attributes.position, e = f ? 0.006 : -0.006;
      for (let r = 0; r <= ROWS; r++) for (let k = 0; k <= SEG; k++) {
        const o = r * C + k, a = r * C + Math.max(0, k - 1), b = r * C + Math.min(SEG, k + 1), nx = X[b] - X[a], nz = Z[b] - Z[a], len = Math.hypot(nx, nz) || 1;
        // the two faces are kept a hair apart along the normal
        P.setXYZ(o, X[o] - (nz / len) * e, ((1 - (r / ROWS) * 2) * l.h) / 2, Math.max(z0 + Z[o], X[o] < 0 ? zl : zr) + (nx / len) * e);
      }
      m.geometry.computeVertexNormals();
      P.needsUpdate = true;
    }
  }
  /** A page in the hand. It can be caught again while it is still coming down. */
  pick(l, grab) {
    if (l.sheet) { l.sheet.grab = grab; l.landed?.(); } else l.sheet = new Sheet(SEG, l.t > 0.5 ? 1 : 0, grab);
    l.landed = null; l.slapped = false;
    return l.sheet;
  }
  /** Let go: it falls to one side by itself. Resolves when the next page may be taken. */
  fall(l, to) {
    l.sheet.drop(to);
    this.wake(0.3);
    return new Promise(done => { l.landed = done; });
  }
  /** Every page that is in the air, one step further. */
  drift(dt) {
    for (const l of this.leaves) {
      const s = l.sheet;
      if (!s) continue;
      s.tick(dt);
      const t = s.turned, gone = s.to === null ? 0 : s.to ? t : 1 - t;
      if (gone > 0.80) { l.landed?.(); l.landed = null; }
      if (gone > 0.95 && !l.slapped) { l.slapped = true; this.sound.page('lay'); }
      if (s.rest) { l.sheet = null; this.bend(l, s.to); } else { this.bend(l, t); this.wake(0.2); }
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
    const l = this.leaves[d > 0 ? this.at : to], side = d > 0 ? 1 : 0;
    this.turning = true;
    this.at = to; this.focus = d > 0 ? 0 : 1;
    this.look(); this.tell();
    if (this.reduced) this.bend(l, side);
    else if (l.cover) {
      const o = this.cover = { t: l.t };
      this.sound.creak(0.5);
      await gsap.to(o, { t: side, duration: 1.0, ease: 'power2.inOut', onUpdate: () => { this.bend(l, o.t); this.wake(0.2); } });
      this.sound.clunk();
    } else {
      // the same as by hand: the lower corner is lifted, brought past the middle and let go
      const s = this.pick(l, -0.85), o = { k: 1 - side };
      this.sound.page('turn');
      await gsap.to(o, { k: side ? 0.66 : 0.34, duration: 0.5, ease: 'sine.inOut', onUpdate: () => { s.hold(o.k); this.wake(0.2); } });
      if (this.leaving) return;
      await this.fall(l, side);
    }
    if (this.leaving) return;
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
  tick(now) { const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016); this.last = now; this.raf = 0; this.drift(dt); this.draw(); this.awake -= dt; if (!this.raf && (this.awake > 0 || this.drag)) this.raf = requestAnimationFrame(n => this.tick(n)); }
  draw() {
    const v = this.view;
    this.gold.visible = this.leaves[0].t < 0.5;
    // seen a little from below, like sitting at the table
    this.cam.position.set(v.x, v.y - v.z * this.tilt, v.z); this.cam.lookAt(v.x, v.y, 0);
    this.r.render(this.scene, this.cam);
  }

  input() {
    const { cv } = this, ray = new THREE.Raycaster(), p = new THREE.Vector2(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), at = new THREE.Vector3();
    const aim = e => { const b = cv.getBoundingClientRect(); p.set(((e.clientX - b.x) / b.width) * 2 - 1, 1 - ((e.clientY - b.y) / b.height) * 2); ray.setFromCamera(p, this.cam); ray.ray.intersectPlane(plane, at); return at; };
    const inside = q => Math.abs(q.y) < H / 2 + 0.5 && q.x > -W - 0.7 && q.x < (this.at ? W + 0.7 : 0.6);
    const spot = q => this.visible().find(s => Math.abs(q.x - (s.side < 0 ? -W + s.x : s.x)) < s.w / 2 + 0.15 && Math.abs(q.y - (H / 2 - s.y)) < s.h / 2 + 0.15);
    cv.addEventListener('pointerdown', e => {
      if (this.intro) { this.hurry(); return; }
      if (e.button || this.turning || this.drag || this.leaving) return;
      const q = aim(e);
      this.drag = { id: e.pointerId, x0: q.x, y0: q.y, sx: e.clientX, far: 0, in: inside(q) };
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
        d.leaf = this.leaves[i]; d.next = next; d.x0 = q.x;
        if (!d.leaf.cover) this.pick(d.leaf, clamp(d.y0 / (H / 2), -1, 1));
        gsap.killTweensOf(this.view);
        this.sound.page('lift');
        cv.style.cursor = 'grabbing';
      }
      const k = clamp(Math.abs(q.x - d.x0) / (W * 1.7), 0, 1);
      d.k = (d.next ? q.x > d.x0 : q.x < d.x0) ? k : 0;
      const to = d.next ? d.k : 1 - d.k;
      if (d.leaf.cover) this.bend(d.leaf, to); else d.leaf.sheet?.hold(to);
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
        if (l.cover) {
          const o = this.cover = { t: l.t };
          await gsap.to(o, { t: to, duration: this.reduced ? 0.01 : 0.28 + 0.55 * Math.abs(to - l.t), ease: 'power1.inOut', onUpdate: () => { this.bend(l, o.t); this.wake(0.2); } });
          this.sound.clunk();
        } else {
          if (done) this.sound.page('turn');
          await this.fall(l, to);
        }
        if (this.leaving) return;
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
