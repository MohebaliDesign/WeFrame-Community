import { drawPrint, PW } from '../wall/textures.js';

/* The guest's own print, live: the photo is moved and scaled right where it will be seen. */
const M = 38, SIDE = PW - M * 2, OUT = 900;

export class Crop {
  constructor(cv, onchange) {
    this.cv = cv; this.onchange = onchange;
    this.img = null; this.x = 0; this.y = 0; this.k = 1;
    this.text = { name: '', words: [], tone: 'color' };
    this.drag();
  }
  async file(f) {
    let img;
    try { img = await createImageBitmap(f, { imageOrientation: 'from-image' }); } catch {
      const url = URL.createObjectURL(f);
      try { img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 4000); }
    }
    if (!img.width) throw new Error('empty');
    this.use(img); this.fresh = true;
  }
  use(img) { this.img = img; this.x = this.y = 0; this.k = 1; this.fresh = false; this.draw(); }

  /** Square cut-out of the photo at the current place and size. */
  square(size) {
    const c = document.createElement('canvas'), { img } = this, side = Math.min(img.width, img.height) / this.k;
    c.width = c.height = size;
    const rx = (img.width - side) / 2, ry = (img.height - side) / 2;
    this.x = Math.max(-rx, Math.min(rx, this.x)); this.y = Math.max(-ry, Math.min(ry, this.y));
    const x = c.getContext('2d');
    x.fillStyle = '#efe6d3'; x.fillRect(0, 0, size, size); x.imageSmoothingQuality = 'high';
    x.drawImage(img, rx - this.x, ry - this.y, side, side, 0, 0, size, size);
    return c;
  }
  draw() {
    const c = drawPrint({ ...this.text, seed: 5, picture: this.img ? this.square(560) : null, empty: this.img ? null : { hint: this.hint } });
    this.cv.width = c.width; this.cv.height = c.height;
    this.cv.getContext('2d').drawImage(c, 0, 0);
  }
  set(t) { Object.assign(this.text, t); this.soon(); }
  soon() { if (!this.raf) this.raf = requestAnimationFrame(() => { this.raf = 0; this.draw(); }); }
  zoom(k) { this.k = k; this.fresh = true; this.soon(); this.onchange?.(); }

  /** A small file with nothing but pixels: place, camera and date are left behind on the phone. */
  data() {
    const c = this.square(Math.min(OUT, Math.max(400, Math.round(Math.min(this.img.width, this.img.height) / this.k))));
    const webp = c.toDataURL('image/webp', 0.86);
    return webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/jpeg', 0.88);
  }

  drag() {
    let from = null;
    this.cv.addEventListener('pointerdown', e => { if (!this.img) return; from = [e.clientX, e.clientY]; this.cv.setPointerCapture(e.pointerId); });
    this.cv.addEventListener('pointermove', e => {
      if (!from) return;
      const px = (Math.min(this.img.width, this.img.height) / this.k) / (this.cv.clientWidth * (SIDE / PW));
      this.x += (e.clientX - from[0]) * px; this.y += (e.clientY - from[1]) * px;
      from = [e.clientX, e.clientY];
      this.fresh = true; this.soon();
    });
    const end = () => { from = null; };
    this.cv.addEventListener('pointerup', end); this.cv.addEventListener('pointercancel', end);
  }
}

