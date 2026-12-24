import * as THREE from 'three';
import { jitter } from './layout.js';

export const load = src => new Promise((ok, no) => {
  const i = new Image();
  i.crossOrigin = 'anonymous';
  i.onload = () => ok(i);
  i.onerror = () => no(new Error('image: ' + src));
  i.src = src;
});
export const canvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };

/* Display colours stay display colours (see shaders.js), so no colour space is set. */
export function tex(source, { repeat = false, aniso = 8 } = {}) {
  const t = new THREE.Texture(source);
  t.colorSpace = THREE.NoColorSpace;
  t.anisotropy = aniso;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.needsUpdate = true;
  return t;
}

let speckle;
export function grain(x, w, h, a) {
  if (!speckle) {
    const [c, g] = canvas(256, 256), d = g.createImageData(256, 256);
    for (let i = 0; i < d.data.length; i += 4) { const v = jitter(i, 0.37) * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    g.putImageData(d, 0, 0);
    speckle = c;
  }
  x.save();
  x.globalAlpha = a;
  x.globalCompositeOperation = 'overlay';
  for (let i = 0; i < w; i += 256) for (let j = 0; j < h; j += 256) x.drawImage(speckle, i, j);
  x.restore();
}

/* The outline every print shares: cut by hand with a paper knife, so almost straight and a touch soft at the corners. */
export function outline(x, w, h, seed, m = 3) {
  const pts = [], r = w * 0.008;
  const run = (x0, y0, x1, y1, k) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = 60, nx = (y1 - y0) / len, ny = -(x1 - x0) / len;
    for (let i = 0; i < n; i++) {
      const t = i / n, off = w * 0.0013 * Math.sin(t * 9 + k * 4 + seed) + w * 0.0009 * (jitter(i, k + seed) - 0.5);
      pts.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
  };
  x.beginPath();
  run(m + r, m, w - m - r, m, 1); run(w - m, m + r, w - m, h - m - r, 2); run(w - m - r, h - m, m + r, h - m, 3); run(m, h - m - r, m, m + r, 4);
  pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
}

/* Real paper under everything that is drawn: a scanned-looking sheet, laid in at its own size. */
let sheet = null;
export const setPaper = img => { sheet = img; };
export function paper(x, w, h, seed = 0, a = 1) {
  x.fillStyle = '#fbf7ee';
  x.fillRect(0, 0, w, h);
  if (!sheet) return;
  x.save();
  x.globalAlpha = a;
  const s = 640, ox = -Math.floor(jitter(seed, 2.7) * s), oy = -Math.floor(jitter(seed, 3.1) * s);
  for (let i = ox; i < w; i += s) for (let j = oy; j < h; j += s) x.drawImage(sheet, i, j, s, s);
  x.restore();
}

export function fitText(x, text, size, max, family, weight = '') {
  let s = size;
  do { x.font = `${weight} ${s}px ${family}`; s -= 1; } while (x.measureText(text).width > max && s > size * 0.42);
  return s + 1;
}

const FILTERS = 'filter' in CanvasRenderingContext2D.prototype; // Safari has none
const TONES = {
  color: 'saturate(.96) contrast(.98) brightness(1.06) sepia(.06)',
  bw: 'grayscale(1) contrast(1.08) brightness(1.02)',
  sepia: 'grayscale(1) sepia(.55) contrast(1.02) brightness(1.02)',
};

export const PW = 512, PH = 640;
/* Two families for the whole site, Persian and Latin alike: one for names and titles, one for everything that is read. */
export const TITLE = 'Lalezar, sans-serif', BODY = '"Estedad Variable", sans-serif';

/** The front of a guest's print. `picture` is an image, or null for the empty place. */
export function drawPrint({ name, words = [], tone = 'color', seed = 0, picture = null, empty = null, scale = 1 }) {
  const [c, x] = canvas(PW * scale, PH * scale);
  x.scale(scale, scale);
  outline(x, PW, PH, seed);
  x.save();
  x.clip();
  paper(x, PW, PH, seed);
  const age = jitter(seed, 11);
  const e = x.createRadialGradient(PW / 2, PH / 2, PH * 0.40, PW / 2, PH / 2, PH * 0.80);
  e.addColorStop(0, 'rgba(196,150,86,0)');
  e.addColorStop(1, `rgba(196,150,86,${0.10 + age * 0.08})`);
  x.fillStyle = e;
  x.fillRect(0, 0, PW, PH);

  const m = 38, s = PW - m * 2, y = 42;
  x.save();
  x.beginPath();
  x.rect(m, y, s, s);
  x.clip();
  if (picture) {
    const k = Math.max(s / picture.width, s / picture.height), iw = picture.width * k, ih = picture.height * k;
    if (FILTERS) x.filter = TONES[tone] || TONES.color;
    x.drawImage(picture, m + (s - iw) / 2, y + (s - ih) / 2, iw, ih);
    if (FILTERS) x.filter = 'none';
    // without filters, grey is made by blending instead
    if (!FILTERS && tone !== 'color') { x.globalCompositeOperation = 'saturation'; x.fillStyle = '#808080'; x.fillRect(m, y, s, s); }
    x.globalCompositeOperation = 'soft-light';
    x.fillStyle = tone === 'color' ? 'rgba(246,190,104,.22)' : 'rgba(206,164,104,.26)';
    x.fillRect(m, y, s, s);
    x.globalCompositeOperation = 'lighten';
    x.fillStyle = 'rgb(38,30,26)';
    x.fillRect(m, y, s, s);
    x.globalCompositeOperation = 'source-over';
  } else {
    const g = x.createLinearGradient(m, y, m + s, y + s);
    g.addColorStop(0, '#4b433a'); g.addColorStop(0.5, '#38312a'); g.addColorStop(1, '#2a241f');
    x.fillStyle = g;
    x.fillRect(m, y, s, s);
    if (empty?.hint) {
      const cx = PW / 2, cy = y + s * 0.42;
      x.strokeStyle = 'rgba(243,232,208,.72)';
      x.lineWidth = 5;
      x.lineCap = 'round';
      x.beginPath(); x.moveTo(cx - 44, cy + 2); x.lineTo(cx + 45, cy - 2); x.moveTo(cx - 1, cy - 45); x.lineTo(cx + 2, cy + 44); x.stroke();
      x.fillStyle = 'rgba(248,238,216,.92)'; x.textAlign = 'center'; x.direction = 'rtl';
      fitText(x, empty.hint, 58, s - 60, TITLE);
      x.fillText(empty.hint, cx, cy + 152);
    }
  }
  const v = x.createRadialGradient(PW / 2, y + s * 0.45, s * 0.34, PW / 2, y + s / 2, s * 0.82);
  v.addColorStop(0, 'rgba(30,17,4,0)');
  v.addColorStop(1, 'rgba(30,17,4,.24)');
  x.fillStyle = v;
  x.fillRect(m, y, s, s);
  grain(x, PW, y + s, 0.16);
  x.restore();
  x.strokeStyle = 'rgba(66,46,24,.34)';
  x.lineWidth = 1.4;
  x.strokeRect(m + 0.5, y + 0.5, s - 1, s - 1);

  x.textAlign = 'center';
  x.direction = 'rtl';
  x.fillStyle = '#2b241d';
  const line = words.filter(Boolean).join('، ');
  fitText(x, name, line ? 56 : 62, PW - 76, TITLE);
  x.fillText(name, PW / 2, y + s + (line ? 68 : 88));
  if (line) {
    x.fillStyle = '#5d4c38';
    fitText(x, line, 31, PW - 70, BODY, 500);
    x.fillText(line, PW / 2, y + s + 117);
  }
  grain(x, PW, PH, 0.05);
  // thumbed corners
  for (const [cx, cy, k] of [[0, PH, 21], [PW, PH, 22], [PW, 0, 23], [0, 0, 24]]) {
    const a = jitter(seed, k) * 0.16;
    const g = x.createRadialGradient(cx, cy, 4, cx, cy, 60 + 70 * jitter(seed, k + 5));
    g.addColorStop(0, `rgba(150,104,54,${a})`);
    g.addColorStop(1, 'rgba(150,104,54,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, PW, PH);
  }
  x.restore();
  return c;
}

/* Greedy line breaks, the same ones a text field makes at this width. */
export function wrap(x, text, max) {
  const out = [];
  let row = '';
  for (const w of text.split(/\s+/)) { const next = row ? `${row} ${w}` : w; if (row && x.measureText(next).width > max) { out.push(row); row = w; } else row = next; }
  if (row) out.push(row);
  return out;
}
/* The back of a print: a small heading, and under it the sentence people may start with. `BACK` is shared with the field that edits it. */
export const BACK = { x: 46, top: 122, line: 1.62, size: n => (n > 95 ? 38 : n > 60 ? 43 : 48) };
export function drawBack({ label, text, scale = 1 }) {
  const [c, x] = canvas(PW * scale, PH * scale), size = BACK.size(text.length), step = size * BACK.line;
  x.scale(scale, scale);
  paper(x, PW, PH, 3);
  x.fillStyle = 'rgba(226,204,164,.20)'; x.fillRect(0, 0, PW, PH);
  x.direction = 'rtl'; x.textAlign = 'right';
  x.fillStyle = '#8a3b22'; x.font = `650 25px ${BODY}`;
  x.fillText(label, PW - BACK.x, 78);
  x.strokeStyle = 'rgba(138,59,34,.4)'; x.lineWidth = 1.5;
  x.beginPath(); x.moveTo(BACK.x, 98.5); x.lineTo(PW - BACK.x, 98.5); x.stroke();
  x.strokeStyle = 'rgba(70,104,138,.22)';
  for (let y = BACK.top + step; y < PH - 24; y += step) { x.beginPath(); x.moveTo(BACK.x, y); x.lineTo(PW - BACK.x, y); x.stroke(); }
  x.fillStyle = '#2b241d'; x.font = `400 ${size}px ${TITLE}`;
  const m = x.measureText('ا'), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
  wrap(x, text, PW - BACK.x * 2).forEach((row, i) => x.fillText(row, PW - BACK.x, BACK.top + i * step + (step - a - d) / 2 + a));
  grain(x, PW, PH, 0.05);
  return c;
}
/* A little label that says who has just come. */
export function drawTag(text) {
  const [, m] = canvas(8, 8);
  m.font = `400 46px ${TITLE}`;
  const w = Math.ceil(m.measureText(text).width) + 62, h = 78;
  const [c, x] = canvas(w + 16, h + 18);
  x.translate(8, 5);
  x.shadowColor = 'rgba(50,28,8,.5)'; x.shadowBlur = 7; x.shadowOffsetY = 4;
  x.fillStyle = '#f7d44c'; x.fillRect(0, 0, w, h);
  x.shadowColor = 'transparent';
  x.strokeStyle = 'rgba(60,32,6,.6)'; x.lineWidth = 2; x.strokeRect(6, 6, w - 12, h - 12);
  x.fillStyle = '#241a10'; x.font = `400 46px ${TITLE}`; x.textAlign = 'center'; x.direction = 'rtl';
  x.fillText(text, w / 2, 55);
  return c;
}

/* What is inside the walnut frame: WeFrame's wordmark on dark glass, over a meetup photo when there is one. */
export function drawSign(photo) {
  const [c, x] = canvas(860, 400);
  x.fillStyle = '#141414';
  x.fillRect(0, 0, 860, 400);
  if (photo) {
    const k = Math.max(860 / photo.width, 400 / photo.height);
    x.globalAlpha = 0.5;
    if (FILTERS) x.filter = 'grayscale(.7) contrast(1.05)';
    x.drawImage(photo, (860 - photo.width * k) / 2, (400 - photo.height * k) * 0.35, photo.width * k, photo.height * k);
    x.filter = 'none';
    x.globalAlpha = 1;
  }
  const g = x.createRadialGradient(330, 130, 40, 430, 200, 520);
  g.addColorStop(0, 'rgba(70,58,38,.42)'); g.addColorStop(1, 'rgba(10,9,8,.72)');
  x.fillStyle = g;
  x.fillRect(0, 0, 860, 400);
  x.direction = 'ltr';
  x.textAlign = 'left';
  x.fillStyle = '#fbf6ea';
  x.font = `132px ${TITLE}`;
  x.textBaseline = 'alphabetic';
  if ('letterSpacing' in x) x.letterSpacing = '-1px';
  x.fillText('we', 262, 178);
  x.fillText('frame', 262, 276);
  const w = x.measureText('frame').width;
  if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.fillStyle = '#F9DE60';
  x.beginPath(); x.arc(262 + w + 16, 264, 13, 0, 7); x.fill();
  x.font = `600 34px ${BODY}`;
  x.fillText('Design Community', 440, 172);
  // reflection of the window on the glass
  x.globalCompositeOperation = 'screen';
  const r = x.createLinearGradient(0, 0, 420, 400);
  r.addColorStop(0, 'rgba(255,244,222,.20)'); r.addColorStop(0.45, 'rgba(255,244,222,.05)'); r.addColorStop(0.46, 'rgba(255,244,222,0)');
  x.fillStyle = r;
  x.beginPath(); x.moveTo(0, 0); x.lineTo(520, 0); x.lineTo(250, 400); x.lineTo(0, 400); x.fill();
  return c;
}
