import { h } from '../lib/dom.js';
import { load, canvas, paper, TITLE, BODY } from '../wall/textures.js';
import { fa } from '../copy/fa.js';

/* A picture of the print on its string, made for a group chat. It never carries the personal link. */
const tex = n => load(`${import.meta.env.BASE_URL}tex/${n}.webp`);
export const wallAddress = () => location.origin + location.pathname;

export async function sharePicture(print) {
  const [c, x] = canvas(1080, 1350), [wall, twine, peg] = await Promise.all(['wall', 'twine', 'peg-1'].map(tex));
  for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) x.drawImage(wall, i * 1024, j * 1024, 1024, 1024);
  const v = x.createRadialGradient(540, 640, 380, 540, 675, 1000);
  v.addColorStop(0, 'rgba(60,34,12,0)'); v.addColorStop(1, 'rgba(60,34,12,.34)');
  x.fillStyle = v; x.fillRect(0, 0, 1080, 1350);
  // the string, sagging under one print
  const y = t => 214 + Math.sin(t * Math.PI) * 74, step = 6;
  x.beginPath();
  for (let i = -step; i <= 1080 + step; i += step) x.lineTo(i + 14, y(i / 1080) + 20);
  x.save(); x.strokeStyle = 'rgba(50,28,8,.24)'; x.lineWidth = 13; x.filter = 'blur(5px)'; x.stroke(); x.restore();
  for (let i = -step; i < 1080 + step; i += step) {
    x.save();
    x.translate(i, y(i / 1080)); x.rotate(Math.atan2(y((i + 6) / 1080) - y(i / 1080), 6));
    x.drawImage(twine, ((i + 20) * 2) % (twine.width - 20), 0, step * 2 + 2, twine.height, 0, -11, step + 1, 22);
    x.restore();
  }
  const sheet = print.mat.uniforms.uMap.value.image, w = 660, h = 825;
  x.save();
  x.translate(540, y(0.5) + 6); x.rotate(-0.028);
  x.shadowColor = 'rgba(50,28,8,.42)'; x.shadowBlur = 44; x.shadowOffsetX = 20; x.shadowOffsetY = 30;
  x.drawImage(sheet, -w / 2, 0, w, h);
  x.shadowBlur = 8; x.shadowOffsetX = 9; x.shadowOffsetY = 8;
  const ph = 230, pw = (peg.width / peg.height) * ph;
  x.drawImage(peg, -pw / 2, -ph * 0.54, pw, ph);
  x.restore();
  // whose wall it is, on a strip of paper
  const [s, q] = canvas(620, 128);
  paper(q, 620, 128, 4);
  q.direction = 'rtl'; q.textAlign = 'center'; q.fillStyle = '#2b241d';
  q.font = `400 46px ${TITLE}`; q.fillText(fa.wall.title, 310, 60);
  q.fillStyle = '#8a3b22'; q.font = `650 27px ${BODY}`; q.fillText(fa.wall.share, 310, 103);
  x.save(); x.translate(540, 1236); x.rotate(0.012);
  x.shadowColor = 'rgba(50,28,8,.42)'; x.shadowBlur = 16; x.shadowOffsetY = 8;
  x.drawImage(s, -310, -64); x.restore();
  const blob = await new Promise(r => c.toBlob(r, 'image/jpeg', 0.9));
  return new File([blob], 'weframe.jpg', { type: 'image/jpeg' });
}

/** Opens the phone's own share sheet. False where there is none: many browsers inside chat apps, and most computers. */
export async function share(file, text) {
  const data = { files: [file], text: `${text} ${wallAddress()}` };
  if (!navigator.canShare?.(data)) return false;
  try { await navigator.share(data); return true; } catch (e) { return e.name === 'AbortError'; }
}

/** Copies an address, or shows it to be copied by hand where the browser refuses. */
export function copyButton({ label, done, url, kind = 'btn paper' }) {
  const b = h('button', { type: 'button', class: kind, onclick: async () => {
    try { await navigator.clipboard.writeText(url); b.textContent = done; } catch {
      const i = h('input', { type: 'text', readonly: true, dir: 'ltr', value: url, 'aria-label': label, onfocus: e => e.target.select() });
      b.replaceWith(i); i.focus({ preventScroll: true });
    }
  } }, label);
  return b;
}
