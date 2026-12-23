/* Where the strings go. Pure numbers in, pure numbers out, so it can be tested without a browser.
   World units: a print is 2 wide and 2.5 tall. */

export const PRINT = { w: 2, h: 2.5 };
const PITCH = 3.55;
const SLOT = 2.42;

/* Small steady "randomness", so the wall looks hand-made but never jumps between visits. */
export const jitter = (i, k = 1) => { const v = Math.sin((i + 1) * 12.9898 * k) * 43758.5453; return v - Math.floor(v); };

/**
 * @param n how many prints
 * @param w,h viewport in css pixels
 * @returns { unit, vw, full, corners, ropes: [{ count, cap, a: [x, y], b: [x, y] }] } with y going down as negative
 */
export function plan(n, w, h) {
  const phone = w < 720;
  const tablet = !phone && w < 1100;
  let best = null;
  const caps = phone ? (n <= 12 ? [2] : [3]) : tablet ? [3, 4, 5, 6] : [4, 5, 6, 7, 8];
  for (const cap of caps) {
    const o = arrange(n, w, h, cap, phone);
    if (!best || o.score < best.score) best = o;
  }
  return best;
}

function arrange(n, w, h, cap, phone) {
  const side = phone ? 0.42 : 1.25;
  // few guests: do not blow the prints up beyond a comfortable size
  const widest = phone ? 190 : 200;
  let unit = w / (cap * SLOT + side * 2 - (phone ? 0.25 : 0));
  unit = Math.min(unit, widest / PRINT.w);
  const vw = w / unit;

  const corner = phone ? Math.min(vw * 0.46, 3.6) : Math.min(vw * 0.235, 330 / unit);
  const cornerH = corner * 0.86;
  const ropes = [];
  let left = n;
  let y = 0;

  // the first string hangs between the two corner objects when there is room for at least two prints
  const between = phone ? 0 : Math.floor((vw - corner * 2 - 0.9) / SLOT);
  if (!phone && between >= 2 && n > Math.max(3, between - 1)) {
    const k = Math.min(between, left);
    const x = vw / 2 - corner - 0.35;
    ropes.push({ count: k, cap: between, a: [-x, -0.92], b: [x, -0.70] });
    left -= k;
    y = 0.92 + PITCH * (cornerH > 3.4 ? 1.0 : 0.96);
    y = Math.max(y, cornerH + 1.0);
  } else y = cornerH + (phone ? 1.25 : 1.05);

  const rows = Math.ceil(left / cap);
  for (let i = 0; i < rows; i++) {
    // spread evenly: 11 on two strings is 6 + 5, never 8 + 3
    const k = Math.ceil(left / (rows - i));
    left -= k;
    const t = i + ropes.length + 1;
    const slack = Math.max(0, vw - side * 2 - (k * SLOT + 1.4));
    const inset = Math.min(slack * 0.5, phone ? 0.4 : 2.2);
    const lean = (jitter(t, 2) - 0.5) * (phone ? 0.34 : 0.72);
    const xa = -vw / 2 + (phone ? 0.22 : 0.95) + inset * jitter(t, 3);
    const xb = vw / 2 - (phone ? 0.22 : 0.95) - inset * jitter(t, 5);
    ropes.push({ count: k, cap, a: [xa, -(y - lean / 2)], b: [xb, -(y + lean / 2)] });
    y += PITCH;
  }
  const full = Math.max(y - PITCH + 3.75 + (phone ? 1.5 : 1.35), h / unit);
  const screens = (full * unit) / h;
  const print = unit * PRINT.w;
  // a readable print matters most, then few screens to scroll, then well-filled strings
  const score = (print < 118 && !phone ? (118 - print) * 0.2 : 0) + Math.max(0, screens - 1.22) * 2.2 + Math.max(0, 1 - screens) * 1.5 - Math.min(print, 176) * 0.008;
  return { unit, vw, vh: h / unit, full, phone, cap, corner, ropes, score };
}
