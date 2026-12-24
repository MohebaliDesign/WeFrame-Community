/* Where the strings go. Pure numbers in, pure numbers out, so it can be tested without a browser.
   World units: a print is 2 wide and 2.5 tall. */

export const PRINT = { w: 2, h: 2.5 };
const PITCH = 3.62;  // from one row of strings to the next
const SLOT = 2.2;    // room one print needs on a string
const ENDS = 0.75;   // bare string at both nails together
const SAG = 0.95;    // how far a full string hangs down
const HEAD = 58;     // css pixels above the first string for the name of the meetup

/* Small steady "randomness", so the wall looks hand-made but never jumps between visits. */
export const jitter = (i, k = 1) => { const v = Math.sin((i + 1) * 12.9898 * k) * 43758.5453; return v - Math.floor(v); };

/**
 * @param n how many prints
 * @param w,h viewport in css pixels
 * @returns { unit, vw, full, corner, ropes: [{ count, cap, a: [x, y], b: [x, y] }] } with y going down as negative
 */
export function plan(n, w, h) {
  const phone = w < 720;
  const tablet = !phone && w < 1100;
  let best = null;
  const wide = phone ? (n <= 8 ? [2] : [3]) : tablet ? [3, 4, 5] : [5, 6, 7, 8];
  for (const c of wide) {
    const o = arrange(n, w, h, c, phone);
    if (!best || o.score < best.score) best = o;
  }
  return best;
}

/* How one row is divided, as shares of its width. A row is one string or two; no two rows in turn look alike.
   `at` says where a single string sits: 0 = left, 1 = right. `drop` = how much lower the second string hangs. */
const ROWS = {
  wide: [
    { two: 0.68, drop: 0.62 },
    { one: 0.86, at: 1 },
    { two: 0.34, drop: -0.58 },
    { one: 1, at: 0.5 },
    { two: 0.56, drop: 0.7 },
    { one: 0.80, at: 0 },
  ],
  narrow: [{ one: 1, at: 0.5 }, { one: 0.72, at: 1 }, { one: 1, at: 0.5 }, { one: 0.72, at: 0 }],
};
const long = cap => cap * SLOT + ENDS;

function arrange(n, w, h, across, phone) {
  const side = phone ? 0.22 : 0.95;
  // few guests: do not blow the prints up beyond a comfortable size
  const widest = phone ? 190 : 200;
  const unit = Math.min(w / (long(across) + side * 2 + (phone ? 0 : 0.6)), widest / PRINT.w);
  const vw = w / unit, room = vw - side * 2;

  // on a phone the album and the frame stay small: the name of the meetup stands between them
  const corner = phone ? Math.min(vw * 0.31, 2.5) : Math.min(vw * 0.235, 330 / unit);
  const cornerH = corner * 0.86;
  const ropes = [];
  let cap = 0, y;
  const add = (x0, x1, top, c, i) => {
    const lean = (jitter(i, 2) - 0.5) * (phone ? 0.34 : 0.66);
    ropes.push({ count: 0, cap: c, a: [x0, -(top - lean / 2)], b: [x1, -(top + lean / 2)] });
    cap += c;
  };

  // the first string hangs between the two corner objects when there is room for at least two prints
  const between = phone ? 0 : Math.floor((vw - corner * 2 - 0.7 - ENDS) / SLOT);
  if (between >= 2 && n > Math.max(3, between)) {
    const x = vw / 2 - corner - 0.35, top = 0.82 + HEAD / unit;
    add(-x, x, top, between, 0);
    y = Math.max(top + 0.1 + PITCH, cornerH + 1.0);
  } else y = cornerH + (phone ? 1.25 : 1.05);

  const most = Math.max(1, Math.floor((room - ENDS) / SLOT + 0.001)), rows = phone || most < 5 ? ROWS.narrow : ROWS.wide;
  if (!ropes.length && n <= Math.min(4, most)) {
    // the first evening: one string, long enough to say that more are welcome
    const c = Math.min(most, Math.max(n + 1, 4)), l = Math.min(room, long(c) * 1.04), x = -l / 2 + (room - l) * 0.12;
    add(x, x + l, y, c, 1);
    y += PITCH;
  }
  for (let r = 0; cap < n; r++) {
    const o = rows[r % rows.length], i = ropes.length + 1;
    if (o.two) {
      const gap = 0.7, all = Math.floor((room - gap - ENDS * 2) / SLOT + 0.001), first = Math.max(2, Math.min(all - 2, Math.round(all * o.two))), second = all - first;
      const spare = (room - gap - ENDS * 2) / all, la = first * spare + ENDS, x = -vw / 2 + side;
      const up = Math.max(0, -o.drop), down = Math.max(0, o.drop), big = first >= second;
      // when what is left fits on the longer one, the shorter one waits for more people
      const alone = n - cap <= Math.max(first, second);
      if (!alone || big) add(x, x + la, y + up, first, i);
      if (!alone || !big) add(x + la + gap, vw / 2 - side, y + down, second, i + 1);
      y += Math.abs(o.drop);
    } else {
      const c = Math.max(phone && across === 2 ? 2 : 1, Math.round(most * o.one)), l = c === most ? room : Math.min(room, long(c) * 1.05), x = -vw / 2 + side + (room - l) * o.at;
      add(x, x + l, y, c, i);
    }
    y += PITCH;
  }

  // hand the prints out: full strings first, then take one here and there until the numbers fit
  ropes.forEach(o => { o.count = o.cap; });
  for (let over = cap - n, i = ropes.length - 1, floor = 2; over > 0; i--) {
    if (i < 0) { i = ropes.length - 1; if (!ropes.some(o => o.count > floor)) floor--; }
    if (ropes[i].count > floor) { ropes[i].count--; over--; }
  }

  const full = Math.max(y - PITCH + 3.75 + (phone ? 1.5 : 1.35), h / unit);
  const screens = (full * unit) / h, print = unit * PRINT.w;
  // a readable print matters most, then few screens to scroll, then well-filled strings
  const score = (print < 124 && !phone ? (124 - print) * 0.2 : 0) + Math.max(0, screens - 1.22) * 2.2 + Math.max(0, 1 - screens) * 1.5 - Math.min(print, 176) * 0.008;
  return { unit, vw, vh: h / unit, full, phone, across, corner, cornerH, ropes, score };
}

/** The part of the wall a string and its prints cover: [left, right, top, bottom]. */
export const covered = r => [r.a[0] - 0.35, r.b[0] + 0.35, Math.max(r.a[1], r.b[1]) + 0.45, Math.min(r.a[1], r.b[1]) - SAG - PRINT.h - 0.12];

/* Cut-outs go only where the wall is bare, a few to a screen, and never two of a kind. Sizes are the longer side. */
export const STICKERS = [['tv', 1.75], ['star', 1.6], ['camera', 1.7], ['flower', 1.95], ['stamp', 1.35], ['tape', 1.6], ['tea', 1.5], ['ticket', 1.7], ['hello', 1.3], ['crayon', 1.45]];
export function decorate(L) {
  const { vw, full, corner, cornerH, ropes, phone } = L, out = [], half = vw / 2;
  if (phone) return out; // no room to spare: the people are what should be seen there
  const taken = ropes.map(covered);
  taken.push([-half, -half + corner + 0.3, 1, -cornerH - 0.75], [half - corner - 0.3, half, 1, -cornerH - 0.75], [-2.4, 2.4, 1, -1.1]);
  const free = (x, y, r) => x - r > -half + 0.1 && x + r < half - 0.1 && y + r < -0.15 && y - r > -full + 1.3
    && taken.every(([l, rr, t, b]) => x + r < l || x - r > rr || y - r > t || y + r < b);
  const most = Math.min(STICKERS.length, Math.max(2, Math.round((full * vw) / 46)));
  // full size first; where people have taken the space, smaller ones still fit between the strings
  for (const scale of [1, 0.74]) for (let i = 0; i < STICKERS.length && out.length < most; i++) {
    const [name, base] = STICKERS[i], size = base * scale, r = size * 0.52;
    if (out.some(o => o.name === name)) continue;
    for (let k = 0; k < 90; k++) {
      const x = (jitter(i * 97 + k, 3.1) - 0.5) * vw, y = -jitter(i * 53 + k, 5.7) * full;
      // keep them apart, so one is seen at a time
      if (!free(x, y, r) || out.some(o => Math.hypot(o.x - x, o.y - y) < 5.2)) continue;
      out.push({ name, x, y, size, turn: (jitter(i, 9.3) - 0.5) * 0.5 });
      break;
    }
  }
  return out;
}
