import { canvas, grain, fitText, BODY, TITLE } from '../wall/textures.js';
import { jitter } from '../wall/layout.js';

/* Album pages are drawn once each: kraft card, a creased hinge by the spine, prints in photo corners, ink underneath. */
export const PAGE = { w: 9.6, h: 8.2 };
const S = 118; // canvas pixels per unit
export const CW = Math.round(PAGE.w * S), CH = Math.round(PAGE.h * S);
const HAND = BODY;
const HINGE = 1.0 * S;

/* Where prints can sit on a page, in units from the outer top corner: [centre x, centre y, room w, room h]. */
const PLANS = {
  1: [[[4.35, 3.1, 6.3, 4.25]], [[4.35, 3.75, 6.3, 4.25]]],
  2: [[[2.5, 2.35, 3.4, 3.0], [6.45, 4.7, 3.4, 3.0]], [[4.2, 1.8, 4.6, 2.2], [4.7, 5.5, 4.6, 2.2]]],
  3: [[[2.4, 1.85, 3.25, 2.1], [6.45, 2.05, 3.2, 2.1], [4.4, 5.6, 4.2, 2.15]], [[4.3, 1.8, 4.4, 2.1], [2.4, 5.45, 3.25, 2.0], [6.45, 5.55, 3.2, 2.0]]],
};
const GAP = 0.40; // clear card between a print and the words under it

/** The tooth of thick card: soft hills, short fibres pressed into it, fine grain. Light and dark are high and low; it tiles. */
export function fibres() {
  const n = 512, [c, x] = canvas(n, n);
  x.fillStyle = '#808080'; x.fillRect(0, 0, n, n);
  const round = (px, py, r, f) => { for (const i of [-n, 0, n]) for (const j of [-n, 0, n]) if (px + i > -r && px + i < n + r && py + j > -r && py + j < n + r) f(px + i, py + j); };
  for (let i = 0; i < 260; i++) {
    const r = 14 + jitter(i, 1.7) * 46, up = jitter(i, 2.3) > 0.5;
    round(jitter(i, 3.1) * n, jitter(i, 4.7) * n, r, (a, b) => { const g = x.createRadialGradient(a, b, 0, a, b, r); g.addColorStop(0, up ? 'rgba(255,255,255,.10)' : 'rgba(0,0,0,.10)'); g.addColorStop(1, up ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(a - r, b - r, r * 2, r * 2); });
  }
  x.lineCap = 'round';
  for (let i = 0; i < 1500; i++) {
    const a = jitter(i, 5.9) * 6.28, l = 5 + jitter(i, 6.3) * 20, q = a + (jitter(i, 7.7) - 0.5) * 1.6;
    x.strokeStyle = jitter(i, 8.1) > 0.45 ? `rgba(255,255,255,${0.08 + jitter(i, 9.3) * 0.16})` : `rgba(0,0,0,${0.06 + jitter(i, 9.3) * 0.14})`; x.lineWidth = 0.7 + jitter(i, 10.1) * 0.9;
    round(jitter(i, 11.3) * n, jitter(i, 12.7) * n, 30, (px, py) => { x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + Math.cos(a) * l * 0.5, py + Math.sin(a) * l * 0.5, px + Math.cos(a) * l * 0.5 + Math.cos(q) * l * 0.5, py + Math.sin(a) * l * 0.5 + Math.sin(q) * l * 0.5); x.stroke(); });
  }
  return c;
}

/** Shares the photos out over pages: a wide one alone, the others in twos and threes, so no two pages look alike. */
export function share(photos) {
  const pages = [], left = photos.slice(), rhythm = [2, 1, 3, 2, 3, 1];
  // a short album still gets a page for each photo or two
  for (let i = 0; left.length; i++) pages.push(left.splice(0, photos.length <= 4 ? 1 : Math.min(rhythm[i % rhythm.length], left.length)));
  return pages;
}

/** side: 'left' pages have the hinge on their right edge, 'right' pages on their left (this is a Persian book). */
export function drawPage(side, items, { kraft, seed = 0, note = null, stick = [] } = {}) {
  const [c, x] = canvas(CW, CH), spots = [], taken = [];
  const right = side === 'right';
  for (let i = 0; i < CW; i += kraft.width) for (let j = 0; j < CH; j += kraft.height) x.drawImage(kraft, i - (right ? 0 : 200), j);
  // kraft that has been kept out of the light: paler and less orange than new wrapping paper
  x.globalCompositeOperation = 'saturation'; x.fillStyle = 'rgba(128,128,128,.34)'; x.fillRect(0, 0, CW, CH);
  x.globalCompositeOperation = 'source-over'; x.fillStyle = 'rgba(255,247,232,.30)'; x.fillRect(0, 0, CW, CH);
  hinge(x, right);

  const plans = PLANS[items.length] || PLANS[3], spotsFor = plans[seed % plans.length];
  items.slice(0, 3).forEach((it, i) => {
    const [ux, uy, rw, rh] = spotsFor[i], cx = (right ? PAGE.w - ux : ux) * S, cy = uy * S;
    const k = Math.min((rw * S) / it.img.width, (rh * S) / it.img.height), w = it.img.width * k, h = it.img.height * k;
    const turn = (jitter(seed * 7 + i, 3) - 0.5) * 0.055;
    print(x, it.img, cx, cy, w, h, turn, jitter(seed + i, 5) > 0.45);
    const low = caption(x, it.caption || '', cx, cy + h / 2 + (0.13 + GAP) * S, Math.max(rw * S, 300), items.length === 1);
    taken.push([cx - Math.max(w, rw * S) / 2 - 24, cy - h / 2 - 30, cx + Math.max(w, rw * S) / 2 + 24, (low || cy + h / 2) + 26]);
    spots.push({ x: cx / S, y: cy / S, w: w / S, h: h / S, caption: it.caption || '' });
  });
  if (note) {
    corners(x, CW / 2 + (right ? 40 : -40), CH * 0.42, 4.6 * S, 3.3 * S, 0.012);
    taken.push([CW * 0.18, CH * 0.12, CW * 0.82, CH * 0.8]);
    x.fillStyle = '#2a1a0d'; x.textAlign = 'center'; x.direction = 'rtl';
    const [head, sub] = note;
    head.split('\n').forEach((l, i) => { fitText(x, l, 52, 4.2 * S, TITLE); x.fillText(l, CW / 2 + (right ? 40 : -40), CH * 0.42 + i * 72 - (head.includes('\n') ? 24 : 0)); });
    if (sub) caption(x, sub, CW / 2 + (right ? 40 : -40), CH * 0.42 + 1.95 * S, 5 * S, true);
  }
  if (items.length || note) decorate(x, stick, seed, taken, right);
  worn(x, seed);
  return { canvas: c, spots };
}

/* One or two cut-outs where a page is empty, on some pages none at all. They never touch a print or its words. */
function decorate(x, stick, seed, taken, right) {
  const want = stick.length ? [1, 2, 0, 1, 1, 2, 0][seed % 7] : 0, edge = HINGE * 1.15;
  for (let n = 0; n < want; n++) {
    const img = stick[(seed * 3 + n * 4) % stick.length];
    for (const size of [1.75, 1.4, 1.1]) {
      const k = (size * S) / Math.max(img.width, img.height), w = img.width * k, h = img.height * k;
      let best = null;
      for (let i = 0; i < 500 && !best; i++) {
        const cx = jitter(seed * 31 + i + n * 200, 4.7) * CW, cy = jitter(seed * 17 + i + n * 200, 6.1) * CH, l = cx - w / 2 - 10, t = cy - h / 2 - 10, r = cx + w / 2 + 10, b = cy + h / 2 + 10;
        if (l < (right ? edge : 26) || r > CW - (right ? 26 : edge) || t < 26 || b > CH - 26) continue;
        if (taken.some(([a, c, d, e]) => l < d && r > a && t < e && b > c)) continue;
        best = [cx, cy];
      }
      if (!best) continue;
      x.save();
      x.translate(...best); x.rotate((jitter(seed + n, 8.1) - 0.5) * 0.5);
      x.shadowColor = 'rgba(30,14,3,.42)'; x.shadowBlur = 7; x.shadowOffsetX = 2; x.shadowOffsetY = 3;
      x.drawImage(img, -w / 2, -h / 2, w, h);
      x.restore();
      taken.push([best[0] - w / 2, best[1] - h / 2, best[0] + w / 2, best[1] + h / 2]);
      break;
    }
  }
}

function hinge(x, right) {
  const at = d => (right ? d : CW - d);
  // the strip that is glued to the spine is a second layer of card, pressed into folds
  x.fillStyle = 'rgba(40,22,8,.16)'; right ? x.fillRect(0, 0, HINGE, CH) : x.fillRect(CW - HINGE, 0, HINGE, CH);
  for (const [d, a] of [[HINGE, 0.5], [HINGE * 0.80, 0.34], [HINGE * 0.60, 0.42], [HINGE * 0.36, 0.30]]) {
    const px = at(d), g = x.createLinearGradient(px - 9, 0, px + 9, 0);
    g.addColorStop(0, 'rgba(255,232,190,0)'); g.addColorStop(0.36, `rgba(255,232,190,${a * 0.6})`); g.addColorStop(0.5, `rgba(30,15,4,${a})`); g.addColorStop(0.72, `rgba(30,15,4,${a * 0.35})`); g.addColorStop(1, 'rgba(30,15,4,0)');
    x.fillStyle = g; x.fillRect(px - 9, 0, 18, CH);
  }
  const g = x.createLinearGradient(at(0), 0, at(HINGE * 1.7), 0);
  g.addColorStop(0, 'rgba(20,9,2,.66)'); g.addColorStop(0.35, 'rgba(20,9,2,.22)'); g.addColorStop(1, 'rgba(20,9,2,0)');
  x.fillStyle = g; x.fillRect(0, 0, CW, CH);
}

function print(x, img, cx, cy, w, h, turn, kraftCorners) {
  const b = 0.13 * S;
  x.save();
  x.translate(cx, cy); x.rotate(turn);
  x.shadowColor = 'rgba(20,9,2,.55)'; x.shadowBlur = 14; x.shadowOffsetX = 5; x.shadowOffsetY = 7;
  x.fillStyle = '#fbf7ee'; x.fillRect(-w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2);
  x.shadowColor = 'transparent';
  if ('filter' in CanvasRenderingContext2D.prototype) x.filter = 'saturate(.94) contrast(.98) sepia(.08) brightness(1.05)';
  x.drawImage(img, -w / 2, -h / 2, w, h);
  if ('filter' in CanvasRenderingContext2D.prototype) x.filter = 'none';
  const g = x.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
  g.addColorStop(0, 'rgba(255,238,205,.20)'); g.addColorStop(0.4, 'rgba(255,238,205,0)'); g.addColorStop(1, 'rgba(48,24,6,.12)');
  x.fillStyle = g; x.fillRect(-w / 2 - b, -h / 2 - b, w + b * 2, h + b * 2);
  x.strokeStyle = 'rgba(60,40,20,.35)'; x.lineWidth = 1.2; x.strokeRect(-w / 2, -h / 2, w, h);
  x.restore();
  corners(x, cx, cy, w + b * 2, h + b * 2, turn, kraftCorners);
}

/* Little folded paper triangles that hold a print by its corners. */
function corners(x, cx, cy, w, h, turn, brown) {
  const r = 0.44 * S;
  x.save();
  x.translate(cx, cy); x.rotate(turn);
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    x.save();
    x.translate((sx * w) / 2, (sy * h) / 2); x.scale(sx, sy);
    x.shadowColor = 'rgba(15,6,1,.5)'; x.shadowBlur = 5; x.shadowOffsetX = 2; x.shadowOffsetY = 2;
    x.fillStyle = brown ? '#8d6a42' : '#1d1916';
    x.beginPath(); x.moveTo(5, 5); x.lineTo(-r, 5); x.lineTo(5, -r); x.closePath(); x.fill();
    x.shadowColor = 'transparent';
    x.strokeStyle = brown ? 'rgba(255,230,190,.32)' : 'rgba(255,240,220,.20)'; x.lineWidth = 1.6;
    x.beginPath(); x.moveTo(-r + 3, 3); x.lineTo(3, -r + 3); x.moveTo(-r * 0.46, 3); x.lineTo(3, 3); x.lineTo(3, -r * 0.46); x.stroke();
    x.restore();
  }
  x.restore();
}

function caption(x, text, cx, y, w, big) {
  if (!text) return;
  x.fillStyle = '#20130a'; x.textAlign = 'center'; x.direction = 'rtl';
  for (let s = big ? 38 : 33; s >= 22; s -= 2) {
    x.font = `600 ${s}px ${HAND}`;
    const out = [''];
    for (const word of text.split(/\s+/)) { const n = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word; if (x.measureText(n).width <= w) out[out.length - 1] = n; else out.push(word); }
    if (out.length > 2 && s > 22) continue;
    // two lines of about the same length, never one word left alone
    if (out.length === 2) {
      const words = text.split(/\s+/), wide = l => x.measureText(l.join(' ')).width;
      let best = Infinity;
      for (let i = 1; i < words.length; i++) { const a = words.slice(0, i), b = words.slice(i), m = Math.max(wide(a), wide(b)); if (m < best) { best = m; out[0] = a.join(' '); out[1] = b.join(' '); } }
    }
    out.slice(0, 2).forEach((l, i) => { x.save(); x.translate(cx, y + s * 1.05 + i * s * 1.5); x.rotate(-0.006); x.fillText(l, 0, 0); x.restore(); });
    return y + s * 1.05 + (Math.min(out.length, 2) - 1) * s * 1.5 + s * 0.4;
  }
}

function worn(x, seed) {
  grain(x, CW, CH, 0.12);
  const g = x.createRadialGradient(CW / 2, CH / 2, CH * 0.35, CW / 2, CH / 2, CW * 0.66);
  g.addColorStop(0, 'rgba(255,220,160,.05)'); g.addColorStop(1, 'rgba(60,30,8,.12)');
  x.fillStyle = g; x.fillRect(0, 0, CW, CH);
  for (let i = 0; i < 5; i++) {
    const a = jitter(seed + i, 21) * CW, b = jitter(seed + i, 22) * CH, r = 30 + jitter(seed + i, 23) * 90, q = x.createRadialGradient(a, b, 0, a, b, r);
    q.addColorStop(0, 'rgba(34,17,5,.045)'); q.addColorStop(0.5, 'rgba(34,17,5,.02)'); q.addColorStop(1, 'rgba(34,17,5,0)');
    x.fillStyle = q; x.fillRect(a - r, b - r, r * 2, r * 2);
  }
}
