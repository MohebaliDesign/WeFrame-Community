import { h, clamp, wait } from '../lib/dom.js';
import { layer, show, hide } from '../lib/layers.js';
import { api, mine } from '../lib/api.js';
import { fa } from '../copy/fa.js';
import { WORDS, WEEKENDS } from '../copy/openers.js';
import { STICKER } from '../people/stickers.js';
import { LIMITS } from '../../shared/limits.js';
import { Hand } from './hand.js';
import { blank, draft } from './draft.js';
import { nameStage } from './name.js';
import { photoStage } from './photo.js';
import { pickStage, sameLine } from './picks.js';
import { openerStage } from './opener.js';
import { doneCard } from './done.js';

const ORDER = ['name', 'photo', 'words', 'weekend', 'opener'];

/* Adding oneself to the wall: one question at a time, answered on the print itself, which hangs up in the end.
   Each stage is a small object: `el` its paper, `over` what lies on the print, enter(), leave(), and back() for a step inside it. */
export function buildJoin({ wall, sound, guests, onadded, onsaved, onleft, onsee, onmore }) {
  const t = fa.join, L = layer('join', t.title), hand = new Hand(wall, sound);
  let v = blank(), step = 'name', only = null, busy = false, before = null;
  const c = {
    L, t, fa, hand, sound, guests, el: L.stage, bare: false, get v() { return v; }, at: () => step,
    save() { if (!only) draft.save(v); }, next: () => next(), layout: () => layout(),
    picture: size => stages.photo.picture(size || 640),
    paint(scale) { hand.front({ name: c.bare ? '' : name(), words: v.words, picture: c.picture(scale ? 436 : 640), empty: {} }, scale); },
  };
  const name = () => `${v.first} ${v.last}`.trim();
  const stages = {
    photo: photoStage(c), name: nameStage(c),
    words: pickStage(c, { key: 'words', list: WORDS, max: LIMITS.word, dice: true }),
    weekend: pickStage(c, { key: 'weekend', list: WEEKENDS, max: LIMITS.weekend, icons: STICKER, above: sameLine(c) }),
    opener: openerStage(c),
  };
  const trap = h('input', { type: 'text', name: 'website', class: 'trap', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
  const parts = [];
  ORDER.forEach((k, i) => {
    const s = stages[k];
    if (i) s.el.prepend(h('div', { class: 'where' }, h('button', { type: 'button', class: 'link', onclick: () => { if (!back()) hide(L); } }, t.back), h('span', {}, t.step(i + 1, ORDER.length))));
    parts.push(s.el, s.over, s.under);
  });
  hand.over = ORDER.map(k => stages[k].over).filter(Boolean);
  L.stage.append(...parts.filter(Boolean), trap);

  /* ---- Where everything is ---- */
  const typing = () => L.el.contains(document.activeElement) && document.activeElement.matches('input:not([type="file"]), textarea');
  let tall = innerHeight;
  function layout(T) {
    if (L.el.hidden || step === 'done') return;
    const s = stages[step], vv = window.visualViewport, w = innerWidth, H = innerHeight, side = w >= 700 && w > H;
    // the keyboard covers the lower part; before it is up its size is guessed, so that nothing moves twice
    const real = vv ? Math.max(0, H - vv.height - vv.offsetTop) : 0;
    if (!typing()) tall = H;
    const kb = typing() && matchMedia('(pointer: coarse)').matches && H > tall * 0.8 ? Math.max(real, H * 0.42) : real; // some phones make the page itself shorter
    L.el.style.setProperty('--kb', `${kb}px`);
    L.el.classList.toggle('side', side);
    let r;
    if (s.near || s.writing) {
      const under = s.writing ? s.under : s.el, room = H - kb - under.offsetHeight - 30, pegs = s.near ? 0.27 : 0.03; // clothes pegs stand out above the paper
      const pw = Math.min(room / (1.25 + pegs), w - 100, side ? 380 : 330), all = pw * (1.25 + pegs), top = Math.max(8, (room - all) / 2);
      r = { x: (w - pw) / 2, y: top + pw * pegs, width: pw, height: pw * 1.25 };
      under.style.top = `${r.y + r.height + 14}px`;
    } else if (side) {
      const pw = clamp(Math.min((H - 110) * 0.8, w - s.el.offsetWidth - 130), 180, 430), gap = clamp(w * 0.05, 30, 90), all = pw + gap + s.el.offsetWidth;
      r = { x: (w - all) / 2, y: (H - pw * 1.25) / 2, width: pw, height: pw * 1.25 };
      s.el.style.right = `${(w - all) / 2}px`;
    } else {
      const room = H - kb - s.el.offsetHeight - 22, pw = clamp(room * 0.8, 96, Math.min(w - 130, 330));
      r = { x: (w - pw) / 2, y: Math.max(10, 12 + (room - pw * 1.25) / 2), width: pw, height: pw * 1.25 };
      s.el.style.right = '';
    }
    s.near && !hand.p.fly ? hand.near(r, T) : hand.hold(r, { back: !!s.turned, T });
  }
  let timer;
  const again = () => { if (L.el.hidden || L.closing) return; hand.moved(); clearTimeout(timer); timer = setTimeout(() => layout(0.3), 60); };
  addEventListener('resize', again);
  window.visualViewport?.addEventListener('resize', again);

  /* ---- From one question to the next ---- */
  function enter(k) {
    step = v.step = k;
    const s = stages[k];
    L.el.dataset.step = k;
    s.enter();
    s.go.textContent = only ? t.save : s.label;
    for (const o of ORDER) for (const e of [stages[o].el, stages[o].over]) if (e) { e.classList.toggle('on', o === k); e.inert = o !== k; }
    c.save();
  }
  function go(k) {
    stages[step].leave();
    enter(k);
    sound.paper();
    layout();
    const s = stages[k];
    (s.input || s.focus).focus({ preventScroll: true });
  }
  function next() {
    if (busy) return;
    if (step === 'name') stages.photo.rename();
    if (only) { save(); return; }
    const i = ORDER.indexOf(step);
    if (i < ORDER.length - 1) go(ORDER[i + 1]); else save();
  }
  function back() {
    if (busy || step === 'done' || stages[step].back()) return true;
    const i = ORDER.indexOf(step);
    if (only || i < 1) return false;
    go(ORDER[i - 1]);
    return true;
  }
  /* The back button of the phone goes one question back, and only from the first one out of here. */
  const past = {
    on: false,
    push() { try { history.pushState({ join: 1 }, ''); this.on = true; } catch { /* inside a frame that forbids it */ } },
    drop() { if (this.on) { this.on = false; history.back(); } },
  };
  addEventListener('popstate', () => {
    if (!past.on) return;
    past.on = false;
    if (step !== 'done' && back()) past.push(); else hide(L);
  });

  /* ---- Saving ---- */
  const wire = () => ({ first: v.first, last: v.last, words: v.words, weekend: v.weekend, opener: v.opener });
  async function save() {
    const s = stages[step];
    busy = true; s.go.setAttribute('aria-disabled', 'true'); s.go.textContent = only ? t.saving : t.opener.hanging; tell('');
    try {
      if (only) {
        const { guest } = await api.edit(only.me.id, only.me.token, { ...only.guest, ...wire(), photo: step === 'photo' || (step === 'name' && v.none) ? v.photo : undefined });
        if (step === 'photo') mine.set({ ...only.me, none: v.none });
        before = null;
        await onsaved(guest);
        busy = false;
        await hide(L);
      } else {
        const r = await api.add({ ...wire(), photo: v.photo, tone: 'color', tape: 'cream', website: trap.value });
        mine.set({ id: r.id, token: r.token, none: v.none });
        draft.drop();
        await onadded(r.guest);
        busy = false;
        await celebrate(r.guest);
      }
    } catch (e) { console.warn(e); tell(t.err[{ full: 'full', busy: 'busy', gone: 'gone' }[e.code] || 'server']); }
    busy = false; s.go.removeAttribute('aria-disabled'); s.go.textContent = only ? t.save : s.label;
  }
  const tell = text => { const e = stages[step]?.el.querySelector('.err'); if (e) e.textContent = text; };

  /* It flies back to its string, the peg closes, the string gives, the others notice. A tap takes it to the end. */
  let card = null;
  async function celebrate(guest) {
    stages[step].leave(); step = 'done';
    L.el.dataset.step = 'done';
    for (const o of ORDER) for (const e of [stages[o].el, stages[o].over]) if (e) { e.classList.remove('on'); e.inert = true; }
    c.paint();
    const skip = () => hand.hurry();
    L.el.addEventListener('pointerdown', skip);
    await hand.home(1.05);
    hand.stir();
    hand.p.tag(t.done.label);
    sound.pluck(2);
    await wait(700);
    L.el.removeEventListener('pointerdown', skip);
    if (L.closing || L.el.hidden) return;
    card = doneCard({ t: t.done, guest, guests: guests(), print: hand.p, sound, see: g => leave(() => onsee(g.id)), more: () => leave(onmore), grown: () => hand.above(card.offsetTop) });
    L.stage.append(card);
    hand.above(card.offsetTop);
    requestAnimationFrame(() => card?.classList.add('on'));
    L.held = false;
    card.querySelector('h2').focus({ preventScroll: true });
  }
  async function leave(then) { await hide(L); then(); }

  L.onclose = async () => {
    if (busy) return false;
    document.body.classList.remove('joining');
    L.el.classList.add('leaving');
    if (step !== 'done') {
      const k = step;
      stages[k].leave();
      for (const e of [stages[k].el, stages[k].over]) e?.classList.remove('on');
      if (before) hand.restore(before);
      else if (!only) hand.front({ name: name() || fa.wall.emptyName, words: v.words, picture: c.picture(), empty: { hint: name() ? fa.wall.resumeButton : fa.wall.emptyAsk } });
      hand.p.mat.uniforms.uDev.value = 1;
      await hand.home();
    } else hand.look({ x: 0, y: 0, k: 1, dim: 0 }, 0.5);
    hand.drop();
    card?.remove(); card = null;
    L.el.classList.remove('leaving');
    past.drop();
    const was = step;
    setTimeout(() => onleft(was === 'done'));
    return 'faded';
  };
  L.hurry = () => hand.hurry();

  /** Nothing given: my own new print, from where it was left. `edit`: { me, guest, stage } changes one thing on it. */
  L.open = async edit => {
    if (!L.el.hidden) return;
    document.body.classList.add('joining');
    only = edit || null; busy = false; L.held = true;
    v = only ? { ...blank(), ...only.guest, photo: null, none: !!only.me.none, words: [...only.guest.words], weekend: [...(only.guest.weekend || [])] } : draft.get() || blank();
    const first = only ? only.stage : ORDER.includes(v.step) ? v.step : 'name', photo = only ? only.guest.photo : v.photo;
    if (photo || only) await stages.photo.restore(photo);
    hand.take();
    before = only ? hand.copy() : null;
    L.el.classList.toggle('one', !!only);
    const k = only ? first : !v.photo && ORDER.indexOf(first) > 1 ? 'photo' : first, s = stages[k];
    enter(k);
    if (k !== 'name') c.paint();
    const shown = show(L, s.input ? { now: s.input } : { focus: s.focus });
    past.push();
    layout();
    await shown;
  };
  return L;
}
