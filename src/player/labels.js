import { canvas, grain, fitText } from '../wall/textures.js';

/* The six cassettes a guest can pick from. `shell` is the plastic, the rest is the paper label. */
export const TAPES = {
  cream: { name: 'کرم', shell: '#d9cdb4', paper: '#f1e7d0', ink: '#2b2622', bars: ['#b4472e', '#d98b3a', '#e3bd5a'] },
  red: { name: 'قرمز', shell: '#2b2a29', paper: '#eee3cf', ink: '#2a211d', bars: ['#a62c22', '#c4462f'] },
  yellow: { name: 'زرد', shell: '#1d1c1b', paper: '#f2d24f', ink: '#1a1816', bars: ['#1a1816'] },
  teal: { name: 'آبی', shell: '#e2d9c6', paper: '#e9e2cf', ink: '#1f2f33', bars: ['#1f5a63', '#3f8488', '#93b5a8'] },
  smoke: { name: 'دودی', shell: '#4b4541', paper: '#ddd3c0', ink: '#2c2825', bars: ['#6e5a49'] },
  black: { name: 'مشکی', shell: '#191817', paper: '#232120', ink: '#efe6d3', bars: ['#f0cf55', '#efe6d3'] },
};
export const TAPE_KEYS = Object.keys(TAPES);

const HAND = 'Gulzar, serif';
const W = 1024;

/* Side A: ruled lines for the title, stripes, and a hole where the reels show (cut in the model). */
export function drawSideA(style, { title = '', by = '' } = {}) {
  const t = TAPES[style] || TAPES.cream, H = 517, [c, x] = canvas(W, H);
  x.fillStyle = t.paper; x.fillRect(0, 0, W, H);
  t.bars.forEach((b, i) => { x.fillStyle = b; const h = t.bars.length === 1 ? 74 : 30; x.fillRect(0, H - 128 + i * (h + 6), W, h); });
  x.globalAlpha = 0.35; x.strokeStyle = t.ink; x.lineWidth = 2;
  for (const y of [98, 150]) { x.beginPath(); x.moveTo(140, y); x.lineTo(W - 40, y); x.stroke(); }
  x.globalAlpha = 1; x.fillStyle = t.ink;
  x.font = '900 92px "Vazirmatn Variable", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('A', 78, 100);
  x.direction = 'rtl'; x.textAlign = 'right'; x.textBaseline = 'alphabetic';
  fitText(x, title, 60, W - 210, HAND); x.fillText(title, W - 52, 88);
  if (by) { x.globalAlpha = 0.75; fitText(x, by, 40, W - 260, HAND); x.fillText(by, W - 52, 143); x.globalAlpha = 1; }
  age(x, W, H);
  return c;
}

/* Side B is one sticker: the cover of the song on the left, what it is on the right. */
export function drawSideB(style, { title = '', by = '', cover = null, from = '' } = {}) {
  const t = TAPES[style] || TAPES.cream, H = 517, [c, x] = canvas(W, H);
  x.fillStyle = t.paper; x.fillRect(0, 0, W, H);
  const s = H - 52;
  if (cover) {
    const k = Math.min(cover.width, cover.height);
    x.filter = 'saturate(.9) contrast(.97) sepia(.08)';
    x.drawImage(cover, (cover.width - k) / 2, (cover.height - k) / 2, k, k, 26, 26, s, s);
    x.filter = 'none';
  } else {
    t.bars.forEach((b, i) => { x.fillStyle = b; x.beginPath(); x.arc(26 + s / 2, 26 + s / 2, s * (0.46 - i * 0.13), 0, 7); x.fill(); });
    x.fillStyle = t.paper; x.beginPath(); x.arc(26 + s / 2, 26 + s / 2, s * 0.07, 0, 7); x.fill();
  }
  x.strokeStyle = 'rgba(0,0,0,.25)'; x.lineWidth = 2; x.strokeRect(26, 26, s, s);
  x.fillStyle = t.ink; x.direction = 'rtl'; x.textAlign = 'right';
  const left = 26 + s + 34, w = W - left - 40;
  let y = 134;
  for (const line of wrap(x, title, 74, w, 3)) { x.fillText(line, W - 40, y); y += 100; }
  if (by) { x.globalAlpha = 0.78; fitText(x, by, 46, w, HAND); x.fillText(by, W - 40, y + 4); x.globalAlpha = 1; }
  t.bars.slice(0, 2).forEach((b, i) => { x.fillStyle = b; x.fillRect(left, H - 74 + i * 20, w, 13); });
  if (from) { x.globalAlpha = 0.7; x.fillStyle = t.ink; x.font = `30px ${HAND}`; x.fillText(from, W - 40, H - 96); x.globalAlpha = 1; }
  age(x, W, H);
  return c;
}

function wrap(x, text, size, w, max) {
  for (let s = size; s > 26; s -= 4) {
    x.font = `${s}px ${HAND}`;
    const out = [''];
    for (const word of text.split(/\s+/)) {
      const next = out[out.length - 1] ? `${out[out.length - 1]} ${word}` : word;
      if (x.measureText(next).width <= w) out[out.length - 1] = next; else out.push(word);
    }
    if (out.length <= max && out.every(l => x.measureText(l).width <= w)) return out;
  }
  let cut = text;
  while (cut.length > 4 && x.measureText(cut + '…').width > w) cut = cut.slice(0, -1);
  return [cut + '…'];
}

function age(x, w, h) {
  grain(x, w, h, 0.16);
  const g = x.createRadialGradient(w / 2, h / 2, h * 0.4, w / 2, h / 2, w * 0.62);
  g.addColorStop(0, 'rgba(90,55,20,0)'); g.addColorStop(1, 'rgba(90,55,20,.20)');
  x.fillStyle = g; x.fillRect(0, 0, w, h);
  x.strokeStyle = 'rgba(255,248,230,.35)';
  for (let i = 0; i < 9; i++) { x.lineWidth = 0.6 + (i % 3) * 0.5; const a = (i * 137) % w, b = (i * 89) % h; x.beginPath(); x.moveTo(a, b); x.lineTo(a + 30 + ((i * 53) % 60), b + ((i * 31) % 22) - 11); x.stroke(); }
}

/* Station names on the glass, like the radio in grandma's living room. */
export function drawDial() {
  const H = 306, w = 2048, [c, x] = canvas(w, H);
  const g = x.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#f6e3b0'); g.addColorStop(0.5, '#fbeec9'); g.addColorStop(1, '#ecd091');
  x.fillStyle = g; x.fillRect(0, 0, w, H);
  x.fillStyle = '#3a2616'; x.strokeStyle = '#3a2616';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.direction = 'rtl';
  const a = 170, b = w - 90, n = 80;
  for (const [y, s] of [[112, 1], [206, -1]]) {
    x.lineWidth = 3; x.beginPath(); x.moveTo(a, y); x.lineTo(b, y); x.stroke();
    for (let i = 0; i <= n; i++) { const px = a + ((b - a) * i) / n, l = i % 10 ? (i % 5 ? 11 : 18) : 28; x.lineWidth = i % 10 ? 2 : 3.5; x.beginPath(); x.moveTo(px, y); x.lineTo(px, y + s * l); x.stroke(); }
  }
  x.font = '700 38px "Vazirmatn Variable", sans-serif';
  ['88', '91', '94', '97', '100', '103', '106', '108'].forEach((t, i) => x.fillText(t, a + ((b - a) * (i + 0.5)) / 8, 78));
  x.font = '600 34px "Vazirmatn Variable", sans-serif'; x.fillStyle = '#7b2618';
  ['رشت', 'شیراز', 'برلین', 'آبادان', 'وین', 'تبریز', 'کلن', 'بوشهر', 'پاریس'].forEach((t, i) => x.fillText(t, a + ((b - a) * (i + 0.5)) / 9, 252 - (i % 2 ? 0 : 6)));
  x.font = '800 40px "Vazirmatn Variable", sans-serif'; x.fillStyle = '#3a2616'; x.direction = 'ltr';
  x.fillText('FM', 90, 100); x.fillText('MW', 90, 214);
  grain(x, w, H, 0.12);
  return c;
}
