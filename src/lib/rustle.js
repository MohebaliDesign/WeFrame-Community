/* The sound of a thick album page, made sample by sample: a hand on the edge, the sheet moving through the air, the soft landing.
   What makes it paper is that the noise is never even: it comes in small scrapes, with tiny dry ticks where fibres let go. */
const TAU = Math.PI * 2;
const bump = (t, at, up, down) => (t < at ? Math.exp(-(((t - at) / up) ** 2)) : Math.exp(-(((t - at) / down) ** 2)));
const KINDS = {
  // [seconds, loudness over time, brightness over time in Hz, share of dry ticks per second, share of low air]
  lift: { len: 0.30, env: t => 0.55 * bump(t, 0.05, 0.03, 0.07) + 0.35 * bump(t, 0.17, 0.05, 0.06), tone: t => 2400 + 2600 * t, ticks: 70, air: 0.10 },
  turn: { len: 0.78, env: t => 0.30 * bump(t, 0.07, 0.04, 0.08) + 0.62 * bump(t, 0.33, 0.16, 0.17), tone: t => 1700 + 2300 * Math.sin(Math.min(1, t / 0.62) * Math.PI), ticks: 55, air: 0.42 },
  lay: { len: 0.34, env: t => 0.62 * bump(t, 0.03, 0.012, 0.055) + 0.20 * bump(t, 0.12, 0.05, 0.09), tone: t => 1500 - 1600 * t, ticks: 26, air: 0.95 },
};
export const PAGES = Object.keys(KINDS);

export function rustle(kind, rate, seed = 1) {
  const { len, env, tone, ticks, air } = KINDS[kind], n = Math.floor(len * rate), out = new Float32Array(n);
  let s = (seed * 7919 + 13) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  let low = 0, band = 0, soft = 0, rough = 0, slow = 0, lp = 0, lq = 0, body = 0, tick = 0, t1 = 0, t2 = 0, c1 = 0, c2 = 0;
  const drag = 1 - Math.exp((-TAU * 38) / rate), sway = 1 - Math.exp((-TAU * 9) / rate), deep = 1 - Math.exp((-TAU * 260) / rate), top = 1 - Math.exp((-TAU * 4600) / rate);
  let peak = 0;
  for (let i = 0; i < n; i++) {
    const t = i / rate, w = rnd() * 2 - 1, e = env(t);
    // uneven friction: two slow random curves make the scrapes
    rough += ((rnd() * 2 - 1) * 9 - rough) * drag; slow += ((rnd() * 2 - 1) * 14 - slow) * sway;
    const grip = Math.exp(Math.max(-2.2, Math.min(1.1, rough * 0.9 + slow * 0.6)));
    // a wide band that wanders with the page
    const f = 2 * Math.sin(Math.PI * Math.min(0.2, tone(t) / rate)), high = w - low - 1.25 * band;
    band += f * high; low += f * band;
    lp += (band - lp) * top; lq += (lp - lq) * top;
    body += (w - body) * deep; soft += (body - soft) * deep;
    if (rnd() < (ticks * e) / rate * 1.6) { const q = 2300 + rnd() * 3400, d = Math.exp(-1 / (rate * (0.0012 + rnd() * 0.0028))); c1 = 2 * d * Math.cos((TAU * q) / rate); c2 = -d * d; tick = (0.25 + rnd() * 0.75) * 0.5; }
    const r = c1 * t1 + c2 * t2 + tick; t2 = t1; t1 = r; tick = 0;
    const v = e * (lq * 1.3 * grip * 0.55 + soft * air * 5.5) + r * 0.16;
    const edge = Math.min(1, i / (rate * 0.004), (n - i) / (rate * 0.03));
    out[i] = v * edge;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < n; i++) out[i] /= peak || 1;
  return out;
}
