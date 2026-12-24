import { canvas } from '../wall/textures.js';

/* The photo on the print: which square of it is seen. One finger moves it, two fingers or the wheel bring it closer. */
const SIDE = 436, OUT = 900;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export class Crop {
  /** `el` lies over the photo, `scale()` tells how many css pixels one unit of the print is. */
  constructor(el, { scale, change }) {
    Object.assign(this, { el, scale, change, img: null, x: 0, y: 0, k: 1 });
    this.touch();
  }
  async file(f) {
    let img;
    try { img = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch {
      const url = URL.createObjectURL(f);
      try { img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
    }
    if (!img.width) throw new Error('empty');
    this.use(img);
  }
  use(img) { this.img = img; this.x = this.y = 0; this.k = 1; this.cut = null; }
  get side() { return Math.min(this.img.width, this.img.height) / this.k; }

  /** Square cut-out of the photo at the current place and size. */
  square(size) {
    const [c, x] = canvas(size, size), { img, side } = this, rx = (img.width - side) / 2, ry = (img.height - side) / 2;
    this.x = clamp(this.x, -rx, rx); this.y = clamp(this.y, -ry, ry);
    x.fillStyle = '#efe6d3'; x.fillRect(0, 0, size, size); x.imageSmoothingQuality = 'high';
    x.drawImage(img, rx - this.x, ry - this.y, side, side, 0, 0, size, size);
    return c;
  }
  /** A small file with nothing but pixels: place, camera and date are left behind on the phone. */
  data() {
    if (this.cut) return this.cut;
    const c = this.square(Math.round(clamp(this.side, 400, OUT))), webp = c.toDataURL('image/webp', 0.86);
    return (this.cut = webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.88));
  }

  touch() {
    const { el } = this, on = new Map();
    const spread = () => { const [a, b] = [...on.values()]; return Math.hypot(a[0] - b[0], a[1] - b[1]) || 1; };
    const moved = end => { this.cut = null; this.change(end); };
    el.addEventListener('pointerdown', e => { if (!this.img || on.size > 1) return; on.set(e.pointerId, [e.clientX, e.clientY]); el.setPointerCapture(e.pointerId); });
    el.addEventListener('pointermove', e => {
      const was = on.get(e.pointerId);
      if (!was) return;
      const before = on.size > 1 ? spread() : 0, px = this.side / (SIDE * this.scale()) / on.size;
      on.set(e.pointerId, [e.clientX, e.clientY]);
      this.x += (e.clientX - was[0]) * px; this.y += (e.clientY - was[1]) * px;
      if (before) this.k = clamp((this.k * spread()) / before, 1, 4);
      moved(false);
    });
    const end = e => { if (on.delete(e.pointerId) && !on.size) moved(true); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    el.addEventListener('wheel', e => { if (!this.img) return; e.preventDefault(); this.k = clamp(this.k * Math.exp(-e.deltaY * 0.0016), 1, 4); moved(false); clearTimeout(this.rest); this.rest = setTimeout(() => moved(true), 200); }, { passive: false });
    // the same with the keyboard
    el.addEventListener('keydown', e => {
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key], z = { '+': 1.08, '=': 1.08, '-': 1 / 1.08 }[e.key];
      if (!this.img || (!d && !z)) return;
      e.preventDefault();
      if (d) { this.x += d[0] * this.side * 0.02; this.y += d[1] * this.side * 0.02; } else this.k = clamp(this.k * z, 1, 4);
      moved(true);
    });
  }
}
