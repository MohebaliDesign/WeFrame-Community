import gsap from 'gsap';
import { h } from '../lib/dom.js';
import { Cord, HANG } from './cord.js';

const T = `${import.meta.env.BASE_URL}tex/`;
/* Where things are in the 1320 x 1080 pictures of the frame, in percent. */
const pct = (x0, y0, x1, y1) => ({ left: `${x0 / 13.2}%`, top: `${y0 / 10.8}%`, width: `${(x1 - x0) / 13.2}%`, height: `${(y1 - y0) / 10.8}%` });
const PICTURE = pct(280, 486, 1040, 884), BOARD = pct(222, 428, 1098, 942);
const PIVOT = [0.5, 0.634]; // the middle of the wooden part, without the string
const CLIPS = [[430, 428, 90], [890, 428, 90], [430, 942, -90], [890, 942, -90]]; // on the wood, pointing over the board

/* What the hand does with the middle of the string at one moment of the scene. The same moments serve both ways,
   so on the way back the string is thrown over the frame again and lifted onto its nail. */
const mix = (a, b, k) => a + (b - a) * Math.min(1, Math.max(0, k));
function hand(t, home) {
  if (t < 0.2) return HANG;
  if (home && t < 1.3) return [HANG[0], mix(HANG[1], 500, (t - 0.22) / 1.0)];
  if (t > 2.24 && t <= 2.6) return [660 + 60 * Math.sin((t - 2.24) * 8), mix(510, 168, (t - 2.24) / 0.34)];
  if (home && t > 2.6 && t < 2.9) return [660, mix(168, 470, (t - 2.6) / 0.3)];
  return null;
}

/** The frame leaves its nail, is turned over, opened from behind, and the letter that was folded up inside is opened.
    Everything is ordinary elements in 3D, so the letter that unfolds is the same text that is read afterwards.
    With `open` the scene starts at its end. back() plays it the other way round, from wherever it is. */
export function unframe({ layer, page, from, sign, text, sound, off, open = false }) {
  const vw = layer.clientWidth, vh = layer.clientHeight;
  const W = Math.min(vw * 1.08, vh * 1.18, 1040), H = (W * 1080) / 1320;

  const face = (cls, ...kids) => h('div', { class: `face ${cls}` }, kids);
  const at = (e, box) => { Object.assign(e.style, box); return e; };
  const board = at(h('div', { class: 'board' }, h('span', {}, text.label)), BOARD);
  const clips = CLIPS.map(([x, y, r]) => at(h('img', { class: 'turn', src: `${T}turnbutton.webp`, alt: '' }), { left: `${x / 13.2}%`, top: `${y / 10.8}%`, transform: `rotate(${r}deg)` }));
  const cord = new Cord(W);
  const front = face('front', cord.front, at(sign, PICTURE), h('img', { src: `${T}frame-front.webp`, alt: '' }));
  const packed = h('div', { class: 'packed' }, h('span', {}, text.back)), inside = at(h('div', { class: 'inside' }, packed), BOARD);
  const back = face('back', inside, h('img', { src: `${T}frame-back.webp`, alt: '' }), board, clips, cord.back);
  const body = h('div', { class: 'body' }, front, back), rig = h('div', { class: 'rig' }, body);
  Object.assign(body.style, { width: `${W}px`, height: `${H}px`, left: `${vw / 2 - W * PIVOT[0]}px`, top: `${vh / 2 - H * PIVOT[1]}px`, transformOrigin: `${PIVOT[0] * 100}% ${PIVOT[1] * 100}%` });

  // the letter in three parts, each a window on the same page
  const top = page.offsetTop, P = Math.ceil(Math.min(page.offsetHeight, vh - top + 6) / 3);
  const slice = i => {
    const copy = page.cloneNode(true), from = page.querySelectorAll('canvas');
    copy.querySelectorAll('canvas').forEach((c, k) => { const g = c.getContext('2d'); g.drawImage(from[k], 0, 0); });
    copy.style.marginTop = `${-i * P}px`;
    copy.setAttribute('aria-hidden', 'true');
    return h('div', { class: 'part', style: { height: `${P}px`, top: `${i * P}px` } }, h('div', { class: 'show' }, copy, h('i', { class: 'shade' })), h('div', { class: 'blank' }, i === 0 ? h('span', {}, text.back) : null));
  };
  const parts = [slice(0), slice(1), slice(2)], fold = h('div', { class: 'fold' }, parts);
  Object.assign(fold.style, { width: `${page.offsetWidth}px`, height: `${P * 3}px`, left: `${page.offsetLeft}px`, top: `${top}px` });
  rig.append(fold);
  layer.append(rig);

  const px = from.x + from.width / 2 - vw / 2, py = from.y + from.height / 2 - vh / 2, s0 = from.width / (W * 0.803);
  const seat = Math.min((W * 0.60) / page.offsetWidth, (H * 0.40) / P);
  // as long as the board is in front of it, the folded letter is a plain slip of paper inside the frame
  Object.assign(packed.style, { width: `${page.offsetWidth}px`, height: `${P}px`, transform: `translate(-50%, -50%) scale(${seat}) rotate(-.6deg)` });
  gsap.set(body, { x: px, y: py, scale: s0 });
  gsap.set(fold, { x: vw / 2 - (page.offsetLeft + page.offsetWidth / 2), y: vh / 2 - (top + P * 1.5), scale: seat, z: 0, autoAlpha: 0, rotation: -0.6 });
  gsap.set(parts[0], { transformOrigin: '50% 100%', rotationX: -179.9, z: 1.5 }); gsap.set(parts[2], { transformOrigin: '50% 0%', rotationX: 179.9, z: 0.8 });
  const shade = parts.map(p => p.querySelector('.shade'));
  gsap.set([shade[0], shade[2]], { opacity: 0.75 });

  const tl = gsap.timeline({ paused: true });
  tl.call(() => { if (!tl.reversed()) off(); sound.click(); }, null, 0.02)
    // off the nail: up first, then towards the reader
    .to(body, { y: py - 16, rotation: -1.6, duration: 0.24, ease: 'power2.out' }, 0.02)
    .to(body, { x: 0, y: 0, scale: 1, duration: 0.85, ease: 'power3.inOut' }, 0.2)
    .to(body, { rotation: 0, duration: 0.9, ease: 'back.out(2)' }, 0.5)
    .to(body, { rotationY: 180, duration: 0.95, ease: 'power2.inOut' }, 1.35)
    .call(() => sound.paper(), null, 1.5);
  clips.forEach((c, i) => {
    const t = 2.32 + i * 0.13;
    tl.to(c, { rotation: `+=${i % 2 ? 98 : -98}`, duration: 0.26, ease: 'back.out(1.6)' }, t).call(() => sound.click(), null, t + 0.08);
  });
  tl.call(() => sound.clunk(), null, 3.02)
    .to(board, { z: 90, rotationX: 16, y: -10, duration: 0.34, ease: 'power2.out' }, 2.98)
    .to(board, { y: vh * 0.95, x: -W * 0.16, rotation: -13, rotationX: 38, duration: 0.62, ease: 'power2.in' }, 3.28)
    // the folded letter is taken out and the frame is laid aside
    .set(fold, { autoAlpha: 1 }, 3.84).set(packed, { autoAlpha: 0 }, 3.86)
    .call(() => sound.paper(), null, 3.86)
    .to(fold, { z: 60, scale: seat * 1.08, rotation: 1.2, duration: 0.36, ease: 'power2.out' }, 3.86)
    .to(body, { y: vh * 1.15, rotation: 5, duration: 0.7, ease: 'power2.in' }, 4.12)
    .to(fold, { x: 0, y: 0, z: 0, scale: 1, rotation: -0.3, duration: 0.8, ease: 'power3.inOut' }, 4.14)
    .call(() => sound.paper(), null, 4.74)
    .to(parts[0], { rotationX: 0, z: 0, duration: 0.72, ease: 'power2.inOut' }, 4.68)
    .to(shade[0], { opacity: 0, duration: 0.72, ease: 'power1.in' }, 4.68)
    .call(() => sound.paper(), null, 5.2)
    .to(parts[2], { rotationX: 0, z: 0, duration: 0.72, ease: 'power2.inOut' }, 5.12)
    .to(shade[2], { opacity: 0, duration: 0.72, ease: 'power1.in' }, 5.12)
    // paper that has been folded for two years does not lie flat at once
    .to(parts[0], { keyframes: [{ rotationX: -7, duration: 0.16 }, { rotationX: 0, duration: 0.26 }], ease: 'sine.inOut' }, 5.42)
    .to(parts[2], { keyframes: [{ rotationX: 8, duration: 0.16 }, { rotationX: 0, duration: 0.26 }], ease: 'sine.inOut' }, 5.86);

  page.style.setProperty('--fold', `${P}px`);
  let opened, home, last = 0, rushed = false;
  const done = new Promise(res => { opened = res; }), closed = new Promise(res => { home = res; });
  const string = (time, delta) => {
    const t = tl.time();
    if (t < 4.9) cord.tick(Math.min(0.05, delta / 1000), hand(t, tl.reversed()) && { to: hand(t, tl.reversed()) }, t > 1.825, t > 2.6);
    // the room gets light again while the frame travels back to the wall
    if (tl.reversed() && t < 1.15 && last >= 1.15) {
      layer.classList.remove('on');
      if (!rushed) gsap.to(tl, { timeScale: -1.35, duration: 0.35, overwrite: true }); // hanging it up takes care
    }
    last = t;
  };
  const clear = () => { gsap.ticker.remove(string); rig.remove(); };
  gsap.ticker.add(string);
  tl.eventCallback('onComplete', () => { layer.classList.add('read'); opened(); gsap.delayedCall(0.12, () => { if (!tl.reversed()) clear(); }); });
  tl.eventCallback('onReverseComplete', () => home(clear));
  // a negative speed is the way back
  const hurry = () => { rushed = true; gsap.to(tl, { timeScale: tl.reversed() ? -4.5 : 4.5, duration: 0.2, overwrite: true }); };
  rig.addEventListener('pointerdown', hurry);
  if (open) { tl.progress(1, true); cord.settle(); last = tl.time(); } else tl.play();
  return {
    done, hurry,
    /** Everything back to where it was. Resolves with a function that takes the last picture away. */
    back() {
      layer.classList.remove('read');
      last = Math.max(last, 1.16);
      rushed = false;
      gsap.killTweensOf(tl);
      tl.play().timeScale(-1.5);
      gsap.to(tl, { timeScale: -2.3, duration: 0.7, ease: 'power1.in' });
      opened();
      return closed;
    },
  };
}
