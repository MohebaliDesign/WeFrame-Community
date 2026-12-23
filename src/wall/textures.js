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

/* The outline of an old print: knife-cut, or the wavy deckle edge of the fifties. */
export function outline(x, w, h, kind, seed, m = 3) {
  const step = w / 34, amp = w * 0.0052;
  x.beginPath();
  const pts = [];
  const run = (x0, y0, x1, y1, k) => {
    const len = Math.hypot(x1 - x0, y1 - y0), n = Math.round(len / step) * 6, nx = (y1 - y0) / len, ny = -(x1 - x0) / len;
    for (let i = 0; i < n; i++) {
      const t = i / n, soft = Math.min(1, Math.min(t, 1 - t) * 30);
      const off = kind === 'deckle' ? amp * Math.cos((i / 6) * Math.PI * 2) * soft + amp * 0.5 * (jitter(i >> 3, k + seed) - 0.5) : amp * 0.25 * Math.sin(t * 9 + k * 4 + seed);
      pts.push([x0 + (x1 - x0) * t + nx * off, y0 + (y1 - y0) * t + ny * off]);
    }
  };
  const r = kind === 'deckle' ? 0 : w * 0.009;
  run(m + r, m + 1, w - m - r, m + 1, 1); run(w - m - 1, m + r, w - m - 1, h - m - r, 2); run(w - m - r, h - m - 1, m + r, h - m - 1, 3); run(m + 1, h - m - r, m + 1, m + r, 4);
  pts.forEach((p, i) => (i ? x.lineTo(...p) : x.moveTo(...p)));
  x.closePath();
}

export function fitText(x, text, size, max, family, weight = '') {
  let s = size;
  do { x.font = `${weight} ${s}px ${family}`; s -= 1; } while (x.measureText(text).width > max && s > size * 0.42);
  return s + 1;
}

const FILTERS = 'filter' in CanvasRenderingContext2D.prototype; // Safari has none
const TONES = {
  color: 'saturate(.80) contrast(.95) brightness(1.03) sepia(.10)',
  bw: 'grayscale(1) contrast(1.08) brightness(1.02)',
  sepia: 'grayscale(1) sepia(.55) contrast(1.02) brightness(1.02)',
};

export const PW = 512, PH = 640;
const HAND = 'Gulzar, serif';

/** The front of a guest's print. `picture` is an image, or null for the empty place. */
export function drawPrint({ name, words = [], tone = 'color', seed = 0, picture = null, empty = null, scale = 1 }) {
  const [c, x] = canvas(PW * scale, PH * scale);
  x.scale(scale, scale);
  const deckle = jitter(seed, 7) > 0.42;
  outline(x, PW, PH, deckle ? 'deckle' : 'cut', seed);
  x.save();
  x.clip();
  const age = jitter(seed, 11);
  x.fillStyle = `rgb(${244 - age * 8},${236 - age * 12},${218 - age * 20})`;
  x.fillRect(0, 0, PW, PH);
  const e = x.createRadialGradient(PW / 2, PH / 2, PH * 0.32, PW / 2, PH / 2, PH * 0.76);
  e.addColorStop(0, 'rgba(158,112,52,0)');
  e.addColorStop(1, `rgba(158,112,52,${0.16 + age * 0.16})`);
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
    x.fillStyle = tone === 'color' ? 'rgba(236,178,92,.26)' : 'rgba(206,164,104,.26)';
    x.fillRect(m, y, s, s);
    x.globalCompositeOperation = 'lighten';
    x.fillStyle = 'rgb(44,34,27)';
    x.fillRect(m, y, s, s);
    x.globalCompositeOperation = 'source-over';
  } else {
    const g = x.createLinearGradient(m, y, m + s, y + s);
    g.addColorStop(0, '#4b433a'); g.addColorStop(0.5, '#38312a'); g.addColorStop(1, '#2a241f');
    x.fillStyle = g;
    x.fillRect(m, y, s, s);
    x.strokeStyle = 'rgba(243,232,208,.72)';
    x.lineWidth = 5;
    x.lineCap = 'round';
    const cx = PW / 2, cy = y + s * 0.47;
    x.beginPath(); x.moveTo(cx - 44, cy + 2); x.lineTo(cx + 45, cy - 2); x.moveTo(cx - 1, cy - 45); x.lineTo(cx + 2, cy + 44); x.stroke();
    if (empty?.hint) {
      x.fillStyle = 'rgba(243,232,208,.80)'; x.textAlign = 'center'; x.direction = 'rtl';
      fitText(x, empty.hint, 40, s - 60, HAND);
      x.fillText(empty.hint, cx, cy + 136);
    }
  }
  const v = x.createRadialGradient(PW / 2, y + s * 0.45, s * 0.34, PW / 2, y + s / 2, s * 0.82);
  v.addColorStop(0, 'rgba(30,17,4,0)');
  v.addColorStop(1, 'rgba(30,17,4,.36)');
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
  fitText(x, name, line ? 54 : 60, PW - 70, HAND);
  x.fillText(name, PW / 2, y + s + (line ? 72 : 86));
  if (line) {
    x.fillStyle = '#5d4c38';
    fitText(x, line, 36, PW - 62, HAND);
    x.fillText(line, PW / 2, y + s + 125);
  }
  grain(x, PW, PH, 0.09);
  // thumbed corners
  for (const [cx, cy, k] of [[0, PH, 21], [PW, PH, 22], [PW, 0, 23], [0, 0, 24]]) {
    const a = jitter(seed, k) * 0.32;
    const g = x.createRadialGradient(cx, cy, 4, cx, cy, 60 + 70 * jitter(seed, k + 5));
    g.addColorStop(0, `rgba(120,78,34,${a})`);
    g.addColorStop(1, 'rgba(120,78,34,0)');
    x.fillStyle = g;
    x.fillRect(0, 0, PW, PH);
  }
  x.restore();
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
  x.font = '800 128px "Vazirmatn Variable", sans-serif';
  x.textBaseline = 'alphabetic';
  if ('letterSpacing' in x) x.letterSpacing = '-5px';
  x.fillText('we', 262, 178);
  x.fillText('frame', 262, 276);
  const w = x.measureText('frame').width;
  if ('letterSpacing' in x) x.letterSpacing = '0px';
  x.fillStyle = '#F9DE60';
  x.beginPath(); x.arc(262 + w + 16, 264, 13, 0, 7); x.fill();
  x.font = '62px "Reenie Beanie", cursive';
  x.fillText('Design Community', 452, 176);
  // reflection of the window on the glass
  x.globalCompositeOperation = 'screen';
  const r = x.createLinearGradient(0, 0, 420, 400);
  r.addColorStop(0, 'rgba(255,244,222,.20)'); r.addColorStop(0.45, 'rgba(255,244,222,.05)'); r.addColorStop(0.46, 'rgba(255,244,222,0)');
  x.fillStyle = r;
  x.beginPath(); x.moveTo(0, 0); x.lineTo(520, 0); x.lineTo(250, 400); x.lineTo(0, 400); x.fill();
  return c;
}
