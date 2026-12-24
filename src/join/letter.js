import { canvas, grain, paper, TITLE } from '../wall/textures.js';
import { jitter } from '../wall/layout.js';

/* No photo for now: the first letter of the name on coloured paper. It is sent like any photo, so nothing else has to know. */
const COLOURS = [['#e3b94a', '#4a3208'], ['#a9bb95', '#2c3a20'], ['#d98f73', '#4b1d0e'], ['#93b5b7', '#17383c'], ['#c9a878', '#43290e']];
export function letterPhoto(name) {
  const [c, x] = canvas(900, 900), sum = [...name].reduce((a, k) => a + k.charCodeAt(0), 0), [back, ink] = COLOURS[sum % COLOURS.length];
  paper(x, 900, 900, sum % 7);
  x.globalCompositeOperation = 'multiply';
  x.fillStyle = back; x.fillRect(0, 0, 900, 900);
  x.globalCompositeOperation = 'source-over';
  x.save();
  x.translate(450, 450); x.rotate((jitter(sum, 3.3) - 0.5) * 0.14);
  x.fillStyle = ink; x.textAlign = 'center'; x.direction = 'rtl';
  x.font = `400 620px ${TITLE}`;
  const letter = [...name.trim()][0] || '؟', m = x.measureText(letter);
  // centred by what is seen of it: Persian letters sit at very different heights
  x.fillText(letter, (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  x.restore();
  grain(x, 900, 900, 0.2);
  return c;
}
