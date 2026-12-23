import * as THREE from 'three';
import gsap from 'gsap';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { load, canvas } from '../wall/textures.js';
import { TAPES, drawSideA, drawSideB, drawDial } from './labels.js';

const B = import.meta.env.BASE_URL;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const BAY = { x: 7.55, y: 2.43, z: 5.62 };
const TOP = 8.7 + 3.19;

let parts; // models and light maps are fetched once and kept
async function fetchParts() {
  const gltf = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const [radio, tape, light, ao, wood] = await Promise.all([
    gltf.loadAsync(`${B}models/radio.glb`), gltf.loadAsync(`${B}models/cassette.glb`),
    load(`${B}tex/radio-light.webp`), load(`${B}tex/cassette-ao.webp`), load(`${B}tex/walnut.webp`),
  ]);
  return { radio: radio.scene, tape: tape.scene, light, ao, wood };
}

function picture(source, { flip = false, srgb = true } = {}) {
  const t = new THREE.Texture(source);
  t.flipY = flip;
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/* A radio you can use: the cassette stands on top, goes into the hand, and into the deck.
   This class only knows about objects. What is heard is decided by whoever listens to `on`. */
export class Player {
  constructor(cv, { sound, on }) {
    this.cv = cv; this.sound = sound; this.on = on;
    this.state = 'top'; this.busy = false; this.playing = false; this.awake = 0;
    this.lean = { x: 0, y: 0, tx: 0, ty: 0 };
    this.spin = { yaw: 0, pitch: 0, vy: 0 };
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.progress = 0; this.tune = 0.36; this.volume = 0.7;
  }

  async init() {
    parts ||= fetchParts().catch(e => { parts = null; throw e; });
    const p = await parts;
    const r = this.r = new THREE.WebGLRenderer({ canvas: this.cv, antialias: true, alpha: true });
    r.setPixelRatio(Math.min(devicePixelRatio, 2));
    const s = this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(24, 1, 5, 200);
    s.environment = this.room(r);
    s.environmentIntensity = 0.75;
    const key = new THREE.DirectionalLight('#ffe2bd', 2.1); key.position.set(-22, 30, 40);
    const fill = new THREE.DirectionalLight('#cfd9ff', 0.45); fill.position.set(30, 4, 30);
    s.add(key, fill, new THREE.HemisphereLight('#fff1dc', '#3a2618', 0.75));

    const radio = this.radio = p.radio.clone(), tape = p.tape.clone(), $ = n => radio.getObjectByName(n);
    const lit = new THREE.MeshStandardMaterial({ color: '#000', emissive: '#fff', emissiveMap: picture(p.light), roughness: 0.42, envMapIntensity: 0.55 });
    const metal = (color, roughness) => new THREE.MeshStandardMaterial({ color, metalness: 1, roughness });
    const brass = metal('#c79a55', 0.32), chrome = metal('#d9d6d0', 0.2);
    const glass = new THREE.MeshPhysicalMaterial({ color: '#fff', roughness: 0.06, transparent: true, opacity: 0.13, envMapIntensity: 1.5, depthWrite: false });
    this.dial = new THREE.MeshStandardMaterial({ color: '#8d7a58', emissive: '#ffd58a', emissiveIntensity: 0.12, roughness: 0.7 });
    this.dial.map = this.dial.emissiveMap = picture(drawDial());
    const by = { baked: lit, brass, chrome, glass, dial: this.dial, needle: new THREE.MeshStandardMaterial({ color: '#b3231a', roughness: 0.5, emissive: '#5a0d08' }) };
    radio.traverse(o => { if (o.isMesh) o.material = by[o.material.name] || lit; });

    // the door turns on its lower edge, with its glass and its brass line
    this.door = new THREE.Group(); this.door.position.set(7.55, -1.14, 7.4);
    radio.add(this.door); s.add(radio); s.updateMatrixWorld(true);
    this.door.attach($('door')); this.door.attach($('door-glass')); this.door.attach(split($('trim'), v => v.x > 1.9 && v.y > -2));
    this.keys = Object.fromEntries(['eject', 'stop', 'play'].map(k => [k, $('key-' + k)]));
    Object.values(this.keys).forEach(k => { k.userData.z = k.position.z; });
    this.icons(radio);
    this.needle = $('needle'); this.knobs = { l: $('knob-l'), r: $('knob-r') }; this.spins = [$('spin-l'), $('spin-r')];
    this.glow = new THREE.PointLight('#ffb765', 0, 22, 1.6); this.glow.position.set(0, -4, 12); s.add(this.glow);

    this.shelf(p.wood);
    this.tape = new THREE.Group(); this.tape.add(tape); s.add(this.tape);
    this.shell = new THREE.MeshPhysicalMaterial({ roughness: 0.42, aoMap: picture(p.ao, { srgb: false }), clearcoat: 0.25, clearcoatRoughness: 0.4 });
    this.sideA = new THREE.MeshStandardMaterial({ roughness: 0.82 }); this.sideB = new THREE.MeshPhysicalMaterial({ roughness: 0.5, clearcoat: 0.35, clearcoatRoughness: 0.3 });
    const kit = { plastic: this.shell, 'label-a': this.sideA, 'label-b': this.sideB, reel: new THREE.MeshStandardMaterial({ color: '#efe9dc', roughness: 0.5 }), tape: new THREE.MeshStandardMaterial({ color: '#33211a', roughness: 0.28 }), window: glass, steel: chrome };
    tape.traverse(o => { if (o.isMesh) o.material = kit[o.material.name] || kit.tape; });
    this.reels = ['reel-l', 'reel-r'].map(n => tape.getObjectByName(n)); this.wound = ['reel-l-tape', 'reel-r-tape'].map(n => tape.getObjectByName(n));
    this.wound.forEach(w => { w.userData.s = w.scale.clone(); });
    this.shade = this.blob(12, 3.4, 0.5); this.shade.position.set(-4.2, 8.74, 4); s.add(this.shade);
    this.put('top');
    this.input();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.cv);
    this.resize();
  }

  dispose() { this.ro?.disconnect(); cancelAnimationFrame(this.raf); this.raf = 1; this.r?.dispose(); this.r?.forceContextLoss(); }

  /* What the metal and glass see: a warm dark room with one window. */
  room(r) {
    const s = new THREE.Scene(), card = (c, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...c), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color(0.10, 0.075, 0.055);
    card([7, 5.6, 4], 5, 7, -9, 8, 9); card([1.1, 1.05, 1.1], 3, 9, 11, 2, 7); card([0.9, 0.6, 0.35], 26, 12, 0, -10, 3); card([0.5, 0.42, 0.34], 24, 14, 0, 6, 18);
    const g = new THREE.PMREMGenerator(r), t = g.fromScene(s, 0.03).texture;
    g.dispose();
    return t;
  }
  blob(w, h, a) {
    const [c, x] = canvas(128, 128), g = x.createRadialGradient(64, 64, 8, 64, 64, 64);
    g.addColorStop(0, `rgba(12,6,2,${a})`); g.addColorStop(0.5, `rgba(12,6,2,${a * 0.45})`); g.addColorStop(1, 'rgba(12,6,2,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: picture(c), transparent: true, depthWrite: false }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }
  shelf(img) {
    const map = picture(img); map.wrapS = map.wrapT = THREE.RepeatWrapping; map.repeat.set(1.6, 0.5);
    const g = new THREE.BoxGeometry(41, 1.5, 13), m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map, color: '#c9b4a0', roughness: 0.5, envMapIntensity: 0.5 }));
    m.position.set(0, -9.32 - 0.75, 4.5);
    const under = this.blob(44, 17, 0.95); under.position.set(1.4, -9.28, 5);
    this.scene.add(m, under);
  }
  icons(radio) {
    const draw = { eject: x => { x.moveTo(64, 34); x.lineTo(94, 72); x.lineTo(34, 72); x.closePath(); x.rect(34, 82, 60, 11); }, stop: x => x.rect(38, 38, 52, 52), play: x => { x.moveTo(44, 32); x.lineTo(98, 64); x.lineTo(44, 96); x.closePath(); } };
    for (const [k, f] of Object.entries(draw)) {
      const [c, x] = canvas(128, 128); x.fillStyle = k === 'play' ? '#7b2618' : '#4a3626'; x.beginPath(); f(x); x.fill();
      const m = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), new THREE.MeshBasicMaterial({ map: picture(c, { flip: true }), transparent: true, depthWrite: false }));
      m.position.set(this.keys[k].getWorldPosition(new THREE.Vector3()).x, -7.05, 8.47);
      radio.add(m); m.updateMatrixWorld(true); this.keys[k].attach(m);
    }
  }

  /** song: { title, by, cover (image or null) } */
  setSong(song, style) {
    const t = TAPES[style] || TAPES.cream, old = [this.sideA.map, this.sideB.map];
    this.shell.color.set(t.shell);
    this.sideA.map = picture(drawSideA(style, song)); this.sideB.map = picture(drawSideB(style, song));
    [this.sideA, this.sideB].forEach(m => { m.needsUpdate = true; });
    old.forEach(o => o?.dispose());
    this.setProgress(0);
    this.wake(0.2);
  }
  setProgress(k) {
    this.progress = clamp(k, 0, 1);
    const R0 = 1.05, R1 = 1.75, area = q => Math.sqrt(R0 * R0 + (R1 * R1 - R0 * R0) * q), a = area(1 - this.progress) / R1, b = area(this.progress) / R0;
    this.wound?.forEach((w, i) => w.scale.set(w.userData.s.x * (i ? b : a), w.userData.s.y * (i ? b : a), w.userData.s.z));
  }

  resize() {
    const w = this.cv.clientWidth, h = this.cv.clientHeight;
    if (!w || !h || !this.r) return;
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    const t = Math.tan((this.cam.fov * Math.PI) / 360), D = this.D = Math.max(35 / 2 / t / this.cam.aspect, 33 / 2 / t) + 8;
    this.eye = new THREE.Vector3(-D * 0.06, 7 + D * 0.09, D); this.cam.far = D * 2;
    this.cam.updateProjectionMatrix();
    if (this.state === 'hand' && !this.busy) this.put('hand');
    this.wake(0.2);
  }
  pose(state) {
    if (state === 'hand') { const z = this.D * 0.6; return { p: [-this.D * 0.035, 5.2 + this.D * 0.05, z], r: [-0.12, Math.PI + 0.16, 0.03] }; }
    return { p: [-4.2, TOP, 4], r: [-0.05, Math.PI + 0.2, 0] };
  }
  put(state) {
    this.state = state;
    if (state === 'deck') { this.door.attach(this.tape); const q = this.rest(); this.tape.position.copy(q); this.tape.rotation.set(0, 0, 0); return; }
    this.scene.attach(this.tape);
    const { p, r } = this.pose(state);
    this.tape.position.set(...p); this.tape.rotation.set(...r); this.tape.scale.setScalar(1);
  }
  rest() { return new THREE.Vector3(BAY.x - this.door.position.x, BAY.y - this.door.position.y, BAY.z - this.door.position.z); }

  T(s) { return this.reduced ? 0.01 : s; }
  async run(fn) {
    if (this.busy) return;
    this.busy = true;
    this.on.state?.(this.state, true);
    try { await fn(); } finally { this.busy = false; this.on.state?.(this.state, false); this.wake(1); }
  }
  tl() { return gsap.timeline({ onUpdate: () => this.wake(0.3) }); }

  toHand() {
    return this.run(async () => {
      if (this.state === 'deck') await this.out();
      this.state = 'hand'; this.spin.yaw = this.spin.pitch = this.spin.vy = 0;
      const { p, r } = this.pose('hand');
      this.sound.paper();
      await this.tl().to(this.tape.position, { x: p[0], y: p[1], z: p[2], duration: this.T(0.7), ease: 'power3.out' }, 0)
        .to(this.tape.rotation, { x: r[0], y: r[1], z: r[2], duration: this.T(0.7), ease: 'power2.out' }, 0)
        .to(this.shade.material, { opacity: 0, duration: this.T(0.3) }, 0);
    });
  }
  toTop() {
    return this.run(async () => {
      if (this.state === 'deck') await this.out();
      this.state = 'top';
      const { p, r } = this.pose('top'), y = this.tape.rotation.y;
      r[1] += Math.round((y - r[1]) / (Math.PI * 2)) * Math.PI * 2;
      await this.tl().to(this.tape.position, { x: p[0], z: p[2], duration: this.T(0.6), ease: 'power2.inOut' }, 0)
        .to(this.tape.position, { y: p[1] + 1, duration: this.T(0.45), ease: 'power2.out' }, 0).to(this.tape.position, { y: p[1], duration: this.T(0.2), ease: 'power2.in' }, this.T(0.45))
        .to(this.tape.rotation, { x: r[0], y: r[1], z: r[2], duration: this.T(0.6), ease: 'power2.inOut' }, 0)
        .to(this.shade.material, { opacity: 1, duration: this.T(0.25) }, this.T(0.4));
      this.sound.clunk();
    });
  }
  toDeck(thenPlay = false) {
    return this.run(async () => {
      if (this.state === 'deck') return;
      this.push('eject');
      gsap.to(this.shade.material, { opacity: 0, duration: 0.3 });
      this.sound.click();
      const turn = Math.round(this.tape.rotation.y / (Math.PI * 2)) * Math.PI * 2;
      await this.tl().to(this.door.rotation, { x: 0.5, duration: this.T(0.4), ease: 'back.out(1.6)' }, 0)
        .to(this.tape.position, { x: BAY.x, y: 12.6, z: 12.6, duration: this.T(0.6), ease: 'power2.inOut' }, 0)
        .to(this.tape.rotation, { x: 0.5, y: turn, z: 0, duration: this.T(0.6), ease: 'power2.inOut' }, 0);
      this.tape.rotation.y = 0;
      this.door.attach(this.tape);
      const q = this.rest();
      this.sound.paper();
      await this.tl().to(this.tape.position, { x: q.x, z: q.z, duration: this.T(0.16) }, 0).to(this.tape.rotation, { x: 0, y: 0, z: 0, duration: this.T(0.16) }, 0)
        .to(this.tape.position, { y: q.y, duration: this.T(0.34), ease: 'power2.in' }, this.T(0.1));
      this.sound.click();
      await this.tl().to(this.door.rotation, { x: 0, duration: this.T(0.28), ease: 'power2.in' }, this.T(0.12));
      this.sound.clunk();
      this.knock();
      this.state = 'deck';
      if (thenPlay) setTimeout(() => this.press('play'), this.T(0.2) * 1000);
    });
  }
  async out() {
    if (this.playing) this.on.want('stop');
    this.push('eject'); this.sound.clunk();
    await this.tl().to(this.door.rotation, { x: 0.5, duration: this.T(0.38), ease: 'back.out(2.2)' }, 0);
    const y = this.tape.position.y;
    await this.tl().to(this.tape.position, { y: y + 7.6, duration: this.T(0.36), ease: 'power2.out' }, 0);
    this.scene.attach(this.tape);
    this.tl().to(this.door.rotation, { x: 0, duration: this.T(0.4), ease: 'power2.in', onComplete: () => this.sound.click() }, this.T(0.15));
  }

  /** A key on the radio, pressed by a finger or by the button under it. */
  press(k) {
    if (this.busy) return;
    if (k === 'eject') { if (this.state === 'deck') this.toTop(); else { this.push(k); this.sound.click(); this.tl().to(this.door.rotation, { x: 0.5, duration: this.T(0.4), ease: 'back.out(2)' }).to(this.door.rotation, { x: 0, duration: this.T(0.35), ease: 'power2.in' }, '+=0.5'); } return; }
    if (k === 'play' && this.state !== 'deck' && this.tape.visible) { this.toDeck(true); return; }
    this.push(k); this.sound.click();
    this.on.want(k);
  }
  push(k) {
    const o = this.keys[k], z = o.userData.z, down = k === 'play';
    gsap.killTweensOf(o.position);
    this.tl().to(o.position, { z: z - 0.42, duration: this.T(0.07), ease: 'power2.out' }).to(o.position, { z: z - (down && this.playing ? 0.3 : 0), duration: this.T(0.25), ease: 'back.out(2)' }, '+=0.06');
  }
  setPlaying(on) {
    this.playing = on;
    const p = this.keys.play;
    this.tl().to(p.position, { z: p.userData.z - (on ? 0.3 : 0), duration: this.T(0.18) }, 0)
      .to(this.dial, { emissiveIntensity: on ? 0.6 : 0.12, duration: this.T(on ? 0.9 : 0.4) }, 0).to(this.glow, { intensity: on ? 60 : 0, duration: this.T(on ? 0.9 : 0.4) }, 0);
    this.wake(1.5);
  }
  /** Without a cassette it is still a radio: the dial lights up, the reels stay still. */
  setRadio(on) {
    this.tl().to(this.dial, { emissiveIntensity: on ? 0.75 : this.playing ? 0.6 : 0.12, duration: this.T(0.4) }, 0).to(this.glow, { intensity: on || this.playing ? 60 : 0, duration: this.T(0.4) }, 0);
    this.wake(1);
  }
  setTune(k) { this.tune = clamp(k, 0, 1); this.wake(0.5); }
  setVolume(v) { this.volume = clamp(v, 0, 1); this.wake(0.5); }

  middle(o) { return new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3()); }
  part(name) { return { tape: this.tape, door: this.door, 'knob-l': this.knobs.l, 'knob-r': this.knobs.r }[name] || this.keys[name]; }
  /** The part under the pointer comes forward a little and says what it is for. */
  hint(name, keep) {
    clearTimeout(this.hinting);
    if (keep) this.hinting = setTimeout(() => this.hint(null), keep);
    if (this.hot === name) return;
    const grow = (o, k) => { const b = o.userData.scale ||= o.scale.clone(); this.tl().to(o.scale, { x: b.x * k, y: b.y * k, z: b.z * k, duration: this.T(0.18), ease: 'power2.out' }); }, big = n => n && n !== 'tape' && n !== 'door';
    if (big(this.hot)) grow(this.part(this.hot), 1);
    this.hot = name;
    if (big(name)) grow(this.part(name), 1.07);
    this.on.hint?.(name);
    this.wake(0.3);
  }
  /* Where the top of the hinted part is on the canvas, so that its label can sit above it. */
  place() {
    if (!this.hot) return;
    const b = new THREE.Box3().setFromObject(this.part(this.hot)), v = new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, b.max.z).project(this.cam);
    this.on.place?.(((v.x + 1) / 2) * this.cv.clientWidth, ((1 - v.y) / 2) * this.cv.clientHeight);
  }
  knock() { this.tl().fromTo(this.radio.rotation, { x: 0 }, { x: -0.006, duration: this.T(0.05), yoyo: true, repeat: 1 }); }

  wake(t = 1) { this.awake = Math.max(this.awake, t); if (!this.raf && !this.frozen) { this.last = performance.now(); this.raf = requestAnimationFrame(n => this.tick(n)); } }
  tick(now) {
    const dt = Math.min(0.05, (now - this.last) / 1000 || 0.016);
    this.last = now; this.raf = 0;
    this.step(dt); this.draw();
    this.awake -= dt;
    if (!this.raf && (this.awake > 0 || this.playing || this.busy || this.drag)) this.raf = requestAnimationFrame(n => this.tick(n));
  }
  step(dt) {
    const l = this.lean, f = 1 - Math.exp(-dt * 5), s = this.spin;
    l.x += (l.tx - l.x) * f; l.y += (l.ty - l.y) * f;
    if (Math.abs(l.tx - l.x) + Math.abs(l.ty - l.y) > 0.002) this.awake = Math.max(this.awake, 0.2);
    if (this.playing) { this.reels.forEach(r => { r.rotation.z -= dt * 2.6; }); this.spins.forEach(r => { r.rotation.z -= dt * 2.6; }); }
    if (this.state === 'hand' && !this.busy) {
      if (!this.drag) {
        s.yaw += s.vy * dt; s.vy *= Math.exp(-dt * 3.2);
        // comes to rest with one of its two faces towards you
        const near = Math.round(s.yaw / Math.PI) * Math.PI;
        if (Math.abs(s.vy) < 2.2) { s.vy += ((near - s.yaw) * 26 - s.vy * 5) * dt; }
        s.pitch += (0 - s.pitch) * (1 - Math.exp(-dt * 5));
        if (Math.abs(near - s.yaw) + Math.abs(s.vy) + Math.abs(s.pitch) > 0.004) this.awake = Math.max(this.awake, 0.2);
      }
      const { r } = this.pose('hand');
      this.tape.rotation.set(r[0] + s.pitch, r[1] + s.yaw, r[2]);
    }
    this.needle.position.x += (-8.2 + this.tune * 17.2 - this.needle.position.x) * (1 - Math.exp(-dt * 9));
    this.knobs.r.rotation.z = -this.tune * 5.2; this.knobs.l.rotation.z = 2.3 - this.volume * 4.6;
  }
  draw() {
    const { x, y } = this.lean, e = this.eye;
    this.cam.position.set(e.x + x * this.D * 0.16, e.y + y * this.D * 0.08, e.z);
    this.cam.lookAt(0, 5.2, 4);
    this.r.render(this.scene, this.cam);
    this.place();
  }

  input() {
    const { cv } = this, ray = new THREE.Raycaster(), v = new THREE.Vector2(), plane = new THREE.Plane(), at = new THREE.Vector3();
    const aim = e => { const b = cv.getBoundingClientRect(); v.set(((e.clientX - b.x) / b.width) * 2 - 1, 1 - ((e.clientY - b.y) / b.height) * 2); ray.setFromCamera(v, this.cam); };
    const within = (o, g) => { for (let p = o; p; p = p.parent) if (p === g) return true; return false; };
    const what = e => {
      aim(e);
      const h = ray.intersectObjects([this.tape, this.radio], true)[0];
      if (!h) return null;
      for (const k in this.keys) if (within(h.object, this.keys[k])) return k;
      if (within(h.object, this.knobs.l)) return 'knob-l';
      if (within(h.object, this.knobs.r)) return 'knob-r';
      if (within(h.object, this.door)) return 'door';
      if (within(h.object, this.tape)) return 'tape';
      return null;
    };
    cv.addEventListener('pointerdown', e => {
      if (e.button || this.busy || this.drag) return;
      const w = what(e);
      if (!w) { this.hint(null); return; }
      this.hint(w);
      this.drag = { w, id: e.pointerId, x: e.clientX, y: e.clientY, px: e.clientX, py: e.clientY, far: 0, state: this.state };
      cv.setPointerCapture(e.pointerId);
      if (w === 'tape' && this.state === 'top') { plane.setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 0, 1), this.tape.position); ray.ray.intersectPlane(plane, at); this.drag.off = this.tape.position.clone().sub(at); }
      this.wake();
    });
    cv.addEventListener('pointermove', e => {
      const b = cv.getBoundingClientRect(), d = this.drag;
      if (e.pointerType === 'mouse' && !this.reduced) { this.lean.tx = (e.clientX - b.x) / b.width - 0.5; this.lean.ty = 0.5 - (e.clientY - b.y) / b.height; this.wake(0.1); }
      if (!d) { if (e.pointerType === 'mouse') { const w = this.busy ? null : what(e); this.hint(w); cv.style.cursor = { tape: 'grab', 'knob-l': 'ew-resize', 'knob-r': 'ew-resize' }[w] || (w ? 'pointer' : ''); } return; }
      if (d.id !== e.pointerId) return;
      const dx = e.clientX - d.px, dy = e.clientY - d.py;
      d.px = e.clientX; d.py = e.clientY; d.far = Math.max(d.far, Math.hypot(e.clientX - d.x, e.clientY - d.y));
      if (d.w === 'knob-r') { this.tune = clamp(this.tune + (dx - dy) / 420, 0, 1); this.on.tune?.(this.tune); }
      else if (d.w === 'knob-l') { this.volume = clamp(this.volume + (dx - dy) / 220, 0, 1); this.on.volume?.(this.volume); }
      else if (d.w === 'tape' && d.state === 'hand') { this.spin.yaw += dx * 0.012; this.spin.pitch = clamp(this.spin.pitch + dy * 0.008, -0.7, 0.7); this.spin.vy = dx * 0.012 * 60; }
      else if (d.w === 'tape' && d.state === 'top' && d.far > 6) {
        aim(e); ray.ray.intersectPlane(plane, at);
        const q = at.add(d.off);
        this.tape.position.set(q.x, Math.max(q.y, 4), 4 + Math.min(8, (TOP - q.y) * 1.2 + 4)); this.shade.material.opacity = 0;
        this.tape.rotation.z = clamp(-dx * 0.02, -0.3, 0.3);
        cv.style.cursor = 'grabbing';
      }
      this.wake(0.4);
    });
    const end = e => {
      const d = this.drag;
      if (!d || d.id !== e.pointerId) return;
      this.drag = null; cv.style.cursor = '';
      const tap = d.far < 8;
      // a finger leaves nothing hovering, so the label stays long enough to be read
      if (e.pointerType !== 'mouse') this.hint(d.w, 1900);
      if (d.w === 'tape' && !tap) this.hint(null);
      if (d.w === 'knob-r') { this.on.tuned?.(this.tune, tap); return; }
      if (e.type === 'pointercancel') { if (d.w === 'tape' && d.state === 'top') this.put('top'); return; }
      if (this.keys[d.w]) { if (tap) this.press(d.w); return; }
      if (d.w === 'door') { if (tap) this.state === 'deck' ? this.toTop() : this.press('eject'); return; }
      if (d.w !== 'tape') return;
      if (d.state === 'hand') { if (tap) this.flip(); return; }
      if (tap) { this.toHand(); return; }
      // let go near the deck and it goes in, anywhere else it goes back to its place
      const p = this.tape.position;
      if (Math.hypot(p.x - BAY.x, (p.y - BAY.y) * 0.8) < 8.5) this.toDeck(true); else this.toTop();
    };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
    cv.addEventListener('pointerleave', e => { this.lean.tx = this.lean.ty = 0; if (e.pointerType === 'mouse' && !this.drag) this.hint(null); this.wake(0.1); });
    cv.addEventListener('wheel', e => {
      const w = this.hot;
      if (w !== 'knob-l' && w !== 'knob-r') return;
      e.preventDefault();
      const by = -Math.sign(e.deltaY) * (w === 'knob-l' ? 0.05 : 0.012);
      if (w === 'knob-l') { this.setVolume(this.volume + by); this.on.volume?.(this.volume); } else { this.setTune(this.tune + by); this.on.tune?.(this.tune); }
    }, { passive: false });
  }
  flip() {
    if (this.busy || this.state !== 'hand') return;
    this.sound.click();
    const s = this.spin, to = (Math.round(s.yaw / Math.PI) + 1) * Math.PI;
    s.vy = 0;
    this.tl().to(s, { yaw: to, duration: this.T(0.6), ease: 'power2.inOut' });
  }
}

/* Cuts the triangles that pass `test` out of a mesh and returns them as their own mesh. */
function split(mesh, test) {
  const g = mesh.geometry.index ? mesh.geometry : mesh.geometry.clone(), P = g.attributes.position, ix = g.index.array, a = [], b = [], v = new THREE.Vector3();
  for (let i = 0; i < ix.length; i += 3) { v.fromBufferAttribute(P, ix[i]).applyMatrix4(mesh.matrixWorld); (test(v) ? a : b).push(ix[i], ix[i + 1], ix[i + 2]); }
  const cut = mesh.clone(); cut.geometry = g.clone(); cut.geometry.setIndex(a);
  mesh.geometry = g.clone(); mesh.geometry.setIndex(b);
  mesh.parent.add(cut); cut.updateMatrixWorld(true);
  return cut;
}
