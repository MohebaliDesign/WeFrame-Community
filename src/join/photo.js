import { h } from '../lib/dom.js';
import { load } from '../wall/textures.js';
import { Crop } from './crop.js';
import { letterPhoto } from './letter.js';

/* The photo: chosen, taken on the spot, or left for later. It comes up like an instant photo on the print itself. */
export function photoStage(c) {
  const t = c.t.photo, touch = matchMedia('(pointer: coarse)').matches;
  const input = o => h('input', { type: 'file', accept: 'image/*', class: 'sr', tabindex: '-1', 'aria-hidden': 'true', onchange: e => { const f = e.target.files[0]; e.target.value = ''; if (f) take(f); }, ...o });
  const pick = input(), self = input({ capture: 'user' });
  const title = h('h2', { tabindex: '-1' }), help = h('p', { class: 'help' }), err = h('p', { class: 'err', role: 'alert' });
  const gallery = h('button', { class: 'btn', type: 'button', onclick: () => pick.click() }, touch ? t.gallery : t.desktop);
  const selfie = touch && h('button', { class: 'btn paper', type: 'button', onclick: () => self.click() }, t.selfie);
  const none = h('button', { class: 'link', type: 'button', onclick: letter }, t.none);
  const ok = h('button', { class: 'btn', type: 'button', onclick: () => c.next() }, t.ok);
  const again = h('button', { class: 'btn paper', type: 'button', onclick: () => { c.v.photo = null; c.v.none = false; crop.img = art = null; c.save(); c.paint(); paint(); c.layout(); } }, t.again);
  const el = h('section', { class: 'note' }, title, help, err, h('div', { class: 'go' }, gallery, selfie, ok, again), h('p', { class: 'trust' }, t.trust), none, pick, self);
  const pad = h('div', { class: 'pad', role: 'img' }), over = h('div', { class: 'onprint' }, pad);

  let soon = 0, art = null;
  const crop = new Crop(pad, {
    scale: () => c.hand.scale,
    change(end) {
      if (end) { cancelAnimationFrame(soon); soon = 0; c.v.photo = crop.data(); c.save(); c.paint(); return; }
      soon ||= requestAnimationFrame(() => { soon = 0; c.paint(1); });
    },
  });
  async function take(f) {
    err.textContent = '';
    try { await crop.file(f); } catch { err.textContent = t.err; return; }
    c.v.none = false; c.v.photo = crop.data(); c.save();
    c.paint(); c.hand.develop(); c.sound.paper();
    paint(); c.layout();
  }
  function letter() {
    crop.img = null; art = letterPhoto(c.v.first);
    c.v.none = true; c.v.photo = art.toDataURL('image/webp', 0.75); c.save();
    c.paint(); c.hand.develop(); c.sound.paper();
    paint(); c.layout();
  }

  function paint() {
    const has = !!c.v.photo, mine = has && !c.v.none;
    title.textContent = has ? (mine ? t.got : t.letter) : t.title(c.v.first);
    help.textContent = has ? (mine ? (crop.img ? (touch ? t.drag : t.dragMouse) : '') : t.letterHelp) : t.help;
    help.hidden = !help.textContent;
    gallery.hidden = has; if (selfie) selfie.hidden = has;
    ok.hidden = again.hidden = !has; none.hidden = has;
    pad.classList.toggle('on', mine && !!crop.img); pad.tabIndex = mine && crop.img ? 0 : -1; pad.setAttribute('aria-label', help.textContent);
  }
  return {
    el, over, focus: title, go: ok, label: t.ok,
    enter: paint, back: () => false, leave() {}, take,
    /** What is drawn on the print now. While a finger moves it, the live cut-out. */
    picture: size => (crop.img ? crop.square(size) : art),
    async restore(src) { crop.img = null; art = src ? await load(src).catch(() => null) : null; if (!art) c.v.photo = null; },
    /** The name was changed after its letter had been put on the print. */
    rename() { if (c.v.none) { art = letterPhoto(c.v.first); c.v.photo = art.toDataURL('image/webp', 0.75); } },
  };
}
