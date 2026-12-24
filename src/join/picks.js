import gsap from 'gsap';
import { h, reduced } from '../lib/dom.js';

const tex = n => `${import.meta.env.BASE_URL}tex/st-${n}.webp`;

/* One to three things out of twelve, or something of one's own. Used for the words and for the weekends.
   `key` is the field it fills, `list` the ready ones, `icons` a sticker for each of them. */
export function pickStage(c, { key, list, icons, max, dice, above }) {
  const t = c.t[key], ready = list.map(r => r[0]);
  const title = h('h2', { tabindex: '-1' }, t.title), help = h('p', { class: 'help' }, t.help), msg = h('p', { class: 'err', role: 'alert' });
  const chips = h('div', { class: `chips ${icons ? 'tiles' : ''}`, role: 'group', 'aria-label': t.title });
  const input = h('input', { type: 'text', maxlength: String(max), placeholder: t.ownExample, 'aria-label': t.own, autocomplete: 'off', enterkeyhint: 'done', onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); write(); } if (e.key === 'Escape') { e.stopPropagation(); open(false); } } });
  const add = h('button', { class: 'chip yes', type: 'button', onclick: () => write() }, c.t.pick.add);
  const field = h('div', { class: 'own', hidden: true }, input, add);
  const own = h('button', { class: 'chip plus', type: 'button', onclick: () => open(true) }, t.own);
  const roll = dice && h('button', { class: 'link dice', type: 'button', onclick: throwDice }, h('img', { src: tex('dice'), alt: '', width: 26, height: 26 }), t.dice);
  const next = h('button', { class: 'btn', type: 'button', onclick: () => { if (c.v[key].length) c.next(); else msg.textContent = t.err; } }, t.next);
  const el = h('section', { class: 'note picks' }, title, h('div', { class: 'line' }, above?.el, help, roll), chips, field, msg, h('div', { class: 'go' }, next));

  const chip = k => h('button', { type: 'button', class: 'chip', 'data-k': k, onclick: e => toggle(k, e.currentTarget) }, icons && h('img', { src: tex(icons[k] || 'star'), alt: '', width: 34, height: 34 }), h('span', {}, k));
  function build() { chips.replaceChildren(...ready.map(chip), ...c.v[key].filter(k => !ready.includes(k)).map(chip), own); paint(); }
  function paint() { [...chips.children].forEach(b => { if (b === own) return; b.setAttribute('aria-pressed', String(c.v[key].includes(b.dataset.k))); }); chips.classList.toggle('full', c.v[key].length >= 3); }
  function toggle(k, from) {
    const v = c.v[key], on = v.includes(k);
    msg.textContent = '';
    if (!on && v.length >= 3) { msg.textContent = t.full; shake(); return; }
    c.v[key] = on ? v.filter(x => x !== k) : [...v, k];
    if (on && !ready.includes(k)) build(); else paint();
    c.save(); c.sound.click();
    above?.set(on ? c.v[key].at(-1) : k);
    if (key !== 'words') return;
    if (on || reduced() || !from) c.paint(); else land(from, k);
  }
  /* The word leaves its chip and is written under the name. */
  function land(from, k) {
    const a = from.getBoundingClientRect(), [x, y] = c.hand.point(256, 592), g = h('span', { class: 'word', 'aria-hidden': 'true' }, k);
    c.el.append(g);
    gsap.fromTo(g, { x: a.x + a.width / 2, y: a.y + a.height / 2, xPercent: -50, yPercent: -50, scale: 1 }, { x, y, scale: 0.8, duration: 0.34, ease: 'power2.inOut', onComplete: () => { g.remove(); c.paint(); } });
  }
  const shake = () => { if (!reduced()) gsap.fromTo(chips.querySelectorAll('[aria-pressed="true"]'), { x: 0 }, { keyframes: { x: [0, -4, 4, -2, 0] }, duration: 0.32, clearProps: 'x' }); };
  function open(on) {
    if (on && c.v[key].length >= 3) { msg.textContent = t.full; shake(); return; }
    msg.textContent = '';
    field.hidden = !on; own.hidden = on; el.classList.toggle('typing', on);
    if (on) { input.value = ''; input.focus(); } else own.focus({ preventScroll: true });
    c.layout();
  }
  function write() {
    const k = input.value.replace(/\s+/g, ' ').trim();
    open(false);
    if (!k || c.v[key].includes(k)) return;
    c.v[key] = [...c.v[key], k];
    build(); c.save(); c.sound.click(); c.paint(); above?.set(k); c.layout();
  }
  async function throwDice() {
    const left = ready.filter(k => !c.v[key].includes(k)), k = left[Math.floor(Math.random() * left.length)], b = q => chips.querySelector(`[data-k="${q}"]`);
    if (c.v[key].length >= 3) { c.v[key] = c.v[key].slice(0, 2); build(); }
    if (!reduced()) for (let i = 0; i < 5; i++) { const o = b(left[(i * 5 + 2) % left.length]); o.classList.add('blink'); c.sound.click(); await new Promise(r => setTimeout(r, 55 + i * 14)); o.classList.remove('blink'); }
    if (c.at() === key) toggle(k, b(k));
  }
  return {
    el, focus: title, go: next, label: t.next,
    enter() { msg.textContent = ''; field.hidden = true; own.hidden = false; el.classList.remove('typing'); build(); above?.set(c.v[key].at(-1)); },
    leave() { c.el.querySelectorAll('.word').forEach(w => { gsap.killTweensOf(w); w.remove(); }); c.paint(); },
    back() { if (field.hidden) return false; open(false); return true; },
  };
}

/* Who else here does the same: up to three small photos and a line, in the place of the help above the choices. */
export function sameLine(c) {
  const el = h('div', { class: 'same', role: 'status' });
  return {
    el,
    set(k) {
      if (!k) { el.replaceChildren(); return; }
      const who = c.guests().filter(g => g.weekend?.includes(k)), t = c.t.weekend;
      el.replaceChildren(...who.slice(0, 3).map(g => h('img', { src: g.photo, alt: '', width: 40, height: 40 })), h('span', {}, who.length ? t.same(who.map(g => g.first)) : t.first));
    },
  };
}
