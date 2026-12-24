import { load } from '../wall/textures.js';

const T = `${import.meta.env.BASE_URL}tex/`;
/* All numbers are pixels of the 1320 x 1080 pictures of the frame. */
const N = 26, LEFT = [288, 331], RIGHT = [1032, 331], EDGE = 335, NAIL = [660, 147], LENGTH = 836, R = 8.6, G = 5200, STEP = 1 / 120;

/** The twine of the frame while the frame is in the hand: a chain of points between the two brass rings.
    `where(p)` is told what the hand does with its middle: null = it hangs free, or { to: [x, y], behind }. */
export class Cord {
  constructor(width) {
    this.k = (width * Math.min(devicePixelRatio, 2)) / 1320;
    this.front = this.canvas(); this.back = this.canvas();
    this.p = []; this.q = [];
    for (let i = 0; i <= N; i++) { const t = i / N, m = t < 0.5 ? t * 2 : 2 - t * 2, e = t < 0.5 ? LEFT : RIGHT; this.p.push([e[0] + (NAIL[0] - e[0]) * m, e[1] + (NAIL[1] - e[1]) * m]); }
    this.q = this.p.map(p => [...p]);
    this.seg = LENGTH / N; this.debt = 0; this.over = false;
    load(`${T}twine.webp`).then(i => { this.img = i; }).catch(() => {});
  }
  canvas() { const c = document.createElement('canvas'); c.width = Math.round(1320 * this.k); c.height = Math.round(1080 * this.k); c.className = 'cord'; return c; }

  /** Hangs still at once: used when the way back starts. */
  settle() { for (let i = 0; i < 260; i++) this.step(null, 0.94); }

  step(hand, keep = 0.988) {
    const { p, q } = this, mid = N / 2;
    for (let i = 1; i < N; i++) {
      const a = p[i], b = q[i], vx = (a[0] - b[0]) * keep, vy = (a[1] - b[1]) * keep;
      b[0] = a[0]; b[1] = a[1]; a[0] += vx; a[1] += vy + G * STEP * STEP;
    }
    if (hand) { p[mid][0] += (hand.to[0] - p[mid][0]) * 0.22; p[mid][1] += (hand.to[1] - p[mid][1]) * 0.22; }
    for (let k = 0; k < 14; k++) {
      p[0][0] = LEFT[0]; p[0][1] = LEFT[1]; p[N][0] = RIGHT[0]; p[N][1] = RIGHT[1];
      for (let i = 0; i < N; i++) {
        const a = p[i], b = p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1, f = (d - this.seg) / d / 2;
        const held = j => (j === 0 || j === N || (hand && j === mid) ? 0 : 1), wa = held(i), wb = held(i + 1), w = 2 / (wa + wb || 1);
        a[0] += dx * f * wa * w; a[1] += dy * f * wa * w; b[0] -= dx * f * wb * w; b[1] -= dy * f * wb * w;
      }
    }
  }

  /** dt in seconds; back = the frame shows its back now; over = the string lies on the far side of the frame. */
  tick(dt, hand, back, over) {
    this.debt = Math.min(0.05, this.debt + dt);
    while (this.debt >= STEP) { this.debt -= STEP; this.step(hand); }
    this.draw(back ? this.back : this.front, back, over);
  }

  draw(c, back, over) {
    const g = c.getContext('2d'), k = this.k, im = this.img;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    if (!im) return;
    g.setTransform(back ? -k : k, 0, 0, k, back ? c.width : 0, 0);
    // seen from behind and thrown over: only what stands above the wood can be seen
    if (back && over) { g.beginPath(); g.rect(0, 0, 1320, EDGE); g.clip(); }
    const pts = this.smooth();
    if (back && !over) {
      g.save(); g.translate(-5, 15); g.lineJoin = 'round';
      for (const [w, a] of [[26, 0.07], [19, 0.10], [12, 0.13]]) { g.strokeStyle = `rgba(20,8,0,${a})`; g.lineWidth = w; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); }
      g.restore();
    }
    const per = im.width / (20 * R); // picture pixels for one pixel of string
    let s = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], d = Math.hypot(b[0] - a[0], b[1] - a[1]), len = d + 1.2;
      const from = (s * per) % im.width, take = Math.min(len * per, im.width - from);
      g.save(); g.translate(a[0], a[1]); g.rotate(Math.atan2(b[1] - a[1], b[0] - a[0]));
      g.drawImage(im, from, 0, take, im.height, 0, -R * 1.28, take / per, R * 2.56);
      if (take < len * per - 0.5) g.drawImage(im, 0, 0, len * per - take, im.height, take / per - 0.4, -R * 1.28, len - take / per + 0.4, R * 2.56);
      g.restore();
      s += d;
    }
  }

  smooth() {
    const { p } = this, out = [];
    for (let i = 0; i < N; i++) {
      const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(N, i + 2)];
      for (let j = 0; j < 3; j++) {
        const t = j / 3, u = t * t, v = u * t;
        out.push([0, 1].map(m => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - d[m]) * u + (3 * b[m] - a[m] - 3 * c[m] + d[m]) * v)));
      }
    }
    out.push([...p[N]]);
    return out;
  }
}
export const HANG = NAIL;
