/* One album page while it moves: two strips of soft card, one along each edge, from the spine (s = 0) to the free edge (s = 1).
   Each strip is a row of angles: PI lies on the left, 0 lies on the right. Bending stiffness, weight, air and the hand
   all push on the angles, and there is no spring in it, so the page can only move softly. */
const STEP = 1 / 480, BEND = 0.075, WEIGHT = 6.5;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), soft = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export class Sheet {
  /** side: 0 = it starts on the left, 1 = on the right. grab: where the hand holds it, 1 = top edge, -1 = bottom edge. */
  constructor(n, side, grab) {
    this.n = n; this.grab = grab; this.time = 0; this.speed = 0;
    this.th = [0, 1].map(() => new Float32Array(n + 1).fill(side ? 0 : Math.PI));
    this.tmp = new Float32Array(n + 1);
    this.hand = null; this.to = null;
  }
  /** k: 0 = left, 1 = right. */
  hold(k) { this.hand = k; this.to = null; }
  drop(to) { this.hand = null; this.to = to; this.fell = 0; }

  tick(dt) {
    const before = this.turned;
    for (let t = dt; t > 1e-6; t -= STEP) this.step(Math.min(STEP, t));
    this.time += dt;
    if (this.to !== null) this.fell += dt;
    this.speed += ((this.turned - before) / Math.max(dt, 0.001) - this.speed) * 0.25;
  }
  step(dt) {
    const { n, th, tmp } = this, ds2 = 1 / (n * n);
    for (let r = 0; r < 2; r++) {
      const a = th[r], b = th[1 - r], near = r ? (1 - this.grab) / 2 : (1 + this.grab) / 2; // strip 0 is the top edge
      for (let i = 0; i <= n; i++) {
        const s = i / n, q = a[i], bend = ((i ? a[i - 1] : a[i + 1]) - 2 * q + (i < n ? a[i + 1] : a[i - 1])) / ds2;
        let v = BEND * bend + 5 * (b[i] - q);
        const heavy = -WEIGHT * (1 - s) * Math.cos(q);
        if (this.hand !== null) v += heavy * 0.8 + 30 * soft((s - 0.3) / 0.6) * (0.35 + 0.65 * near) * (Math.PI * (1 - this.hand) - q);
        else {
          // let go: it falls over, the loose edge is held back by the air and comes down last
          const aim = this.to ? 0 : Math.PI, left = Math.abs(aim - q), late = 0.55 + 0.45 * near;
          v += heavy * soft(left / 0.7) + Math.sign(aim - q) * (7.2 - 3.4 * s) * soft(left / 0.55 + 0.12) + (aim - q) * (1.6 + 2.5 * this.fell * this.fell);
          v *= (1 / (0.55 + 1.5 * s * s)) * (s > 0.5 ? 1 - (1 - late) * (s - 0.5) : 1);
          v += Math.sin(s * 8 - this.time * 17 + r) * s * s * 1.3 * Math.sin(q); // a breath of air under it
        }
        tmp[i] = clamp(q + v * dt, 0, Math.PI);
      }
      a.set(tmp);
    }
  }
  /** Angle at column i for a height v (1 = top, -1 = bottom). */
  at(i, v) { const k = (1 - v) / 2; return this.th[0][i] * (1 - k) + this.th[1][i] * k; }
  /** 0 = lies on the left, 1 = lies on the right. */
  get turned() { let m = 0; for (const a of this.th) for (let i = 0; i <= this.n; i++) m += a[i]; return 1 - m / (2 * (this.n + 1)) / Math.PI; }
  get rest() { if (this.to === null) return false; if (this.fell > 2.4) return true; const aim = this.to ? 0 : Math.PI; return this.th.every(a => a.every(q => Math.abs(q - aim) < 0.006)); }
}
