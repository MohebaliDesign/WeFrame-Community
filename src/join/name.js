import { h, clamp } from '../lib/dom.js';
import { LIMITS } from '../../shared/limits.js';
import { canvas, fitText, TITLE } from '../wall/textures.js';

/* First the name, then the surname, written straight onto the margin of the print that hangs on the wall.
   The fields lie exactly over the place where the name will be printed. */
export function nameStage(c) {
  const t = c.t.name, [, x] = canvas(8, 8);
  let part = 'first';
  const field = (k, auto) => h('input', { type: 'text', form: 'j-name', 'aria-label': t[k], 'aria-describedby': 'j-name-help j-name-err', maxlength: String(LIMITS[k]), autocomplete: auto, autocapitalize: 'words', enterkeyhint: 'next', spellcheck: 'false', oninput: () => { c.v[k] = i[k].value; say(''); fit(); c.save(); }, onfocus: () => { if (part !== k) { part = k; ask(); } } });
  const i = { first: field('first', 'given-name'), last: field('last', 'family-name') };
  const title = h('strong'), help = h('p', { id: 'j-name-help' }), row = h('div', { class: 'pen' }, i.first, i.last);
  const over = h('div', { class: 'onprint' }, h('div', { class: 'ask' }, title, help), row);
  const err = h('p', { class: 'err', id: 'j-name-err', role: 'alert' });
  const go = h('button', { class: 'btn', type: 'submit' }, t.next);
  const el = h('form', { id: 'j-name', class: 'under', novalidate: true, onsubmit: e => { e.preventDefault(); next(); } }, err, go);

  const say = text => { err.textContent = text; i[part].toggleAttribute('aria-invalid', !!text); };
  function ask() { title.textContent = t[part]; help.textContent = t[part + 'Help']; i.last.hidden = part === 'first' && !c.v.last; row.dataset.part = part; fit(); }
  /* The same size and the same place as in drawPrint. */
  function fit() {
    const line = c.v.words.length > 0, both = `${i.first.value} ${i.last.value}`.trim(), size = fitText(x, both || t.first, line ? 56 : 62, 436, TITLE);
    x.font = ` ${size}px ${TITLE}`;
    const m = x.measureText('ا'), a = m.fontBoundingBoxAscent, d = m.fontBoundingBoxDescent;
    row.style.top = `${478 + (line ? 68 : 88) - a - (100 - a - d) / 2}px`;
    row.style.fontSize = `${size}px`; row.style.gap = `${x.measureText(' ').width}px`;
    for (const k of ['first', 'last']) i[k].style.width = `${clamp(x.measureText(i[k].value).width + 4, i[k].value ? 20 : 150, 440)}px`;
  }
  function next() {
    const v = i[part].value.replace(/\s+/g, ' ').trim();
    if (!v) { say(t.err[part]); i[part].focus(); return; }
    c.v[part] = i[part].value = v;
    if (part === 'first') { c.sound.click(); part = 'last'; ask(); i.last.focus(); return; } // the keyboard stays open
    if (!c.v.first.trim()) { i.first.focus(); say(t.err.first); return; }
    c.next();
  }
  return {
    el, over, near: true, go, label: t.next,
    get input() { return i[part]; },
    /** The name on the print is left out while it is a field. Runs before anything is awaited: a phone opens its keyboard only inside the tap itself. */
    enter() { i.first.value = c.v.first; i.last.value = c.v.last; if (!c.v.first) part = 'first'; else if (!c.v.last) part = 'last'; say(''); ask(); c.bare = true; c.paint(); },
    leave() { i.first.blur(); i.last.blur(); c.bare = false; c.paint(); },
    back() { if (part === 'last') { part = 'first'; ask(); i.first.focus(); return true; } return false; },
  };
}
