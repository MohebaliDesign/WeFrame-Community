import { h, reduced } from '../lib/dom.js';
import { suggest } from '../copy/openers.js';
import { LIMITS } from '../../shared/limits.js';
import { BACK } from '../wall/textures.js';

/* On the back of the print: the sentence somebody can walk up with. Three ready ones, made from the answers so far. */
export function openerStage(c) {
  const t = c.t.opener;
  let rows = [], from = 0, editing = false, own = false, run = 0;
  const title = h('h2', { tabindex: '-1' }, t.title), help = h('p', { class: 'help' }), msg = h('p', { class: 'err', role: 'alert' });
  const list = h('div', { class: 'says', role: 'group', 'aria-label': t.title });
  const other = h('button', { class: 'link', type: 'button', onclick: () => { from = (from + 3) % rows.length; c.sound.paper(); offer(); } }, t.other);
  const mine = h('button', { class: 'link', type: 'button', onclick: () => { own = true; edit(c.v.opener || t.ownStart); } }, t.own);
  const go = h('button', { class: 'btn', type: 'button', onclick: () => { if (c.v.opener.trim().length > 3) c.next(); else msg.textContent = t.err; } }, t.hang);
  const el = h('section', { class: 'note says-note' }, title, help, list, h('div', { class: 'line' }, other, mine), msg, h('p', { class: 'trust' }, t.trust.join(' ')), h('div', { class: 'go' }, go));

  /* Written on the paper itself. The field has the size and the lines of what is printed there. */
  const field = h('textarea', { maxlength: String(LIMITS.opener), 'aria-label': t.field, spellcheck: 'false', enterkeyhint: 'done', oninput: () => { field.value = field.value.replace(/\n/g, ' '); size(); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); done(); } if (e.key === 'Escape') { e.stopPropagation(); done(); } }, onblur: () => setTimeout(() => { if (editing && document.activeElement !== field) done(); }, 120) });
  const tap = h('button', { class: 'reedit', type: 'button', onclick: () => edit(c.v.opener) }, h('span', {}, t.edit));
  const over = h('div', { class: 'onprint' }, field, tap);
  const ready = h('button', { class: 'btn', type: 'button', onclick: () => done() }, t.written), hint = h('p', { class: 'help' }, t.example);
  const under = h('div', { class: 'under ink', hidden: true }, hint, ready);

  const size = () => { const n = BACK.size(field.value.length); field.style.fontSize = `${n}px`; field.style.lineHeight = String(BACK.line); };
  const write = text => c.hand.behind({ label: c.fa.profile.opener, text });
  function offer() {
    const three = [0, 1, 2].map(i => rows[(from + i) % rows.length]).filter((s, i, a) => s && a.indexOf(s) === i);
    list.replaceChildren(...three.map(s => h('button', { type: 'button', class: 'chip', onclick: () => choose(s) }, s)));
    mark();
  }
  const mark = () => { [...list.children].forEach(b => b.setAttribute('aria-pressed', String(b.textContent === c.v.opener))); tap.hidden = editing || !c.v.opener; help.textContent = t.help; };
  function choose(s) { c.v.opener = s; own = false; msg.textContent = ''; c.save(); c.sound.click(); mark(); ink(s); }
  /* The words come up one after the other, as if somebody were writing them. */
  async function ink(s) {
    const mark = ++run, words = s.split(' '), n = reduced() ? 1 : Math.min(7, words.length);
    for (let i = 1; i <= n; i++) { if (mark !== run) return; write(words.slice(0, Math.ceil((words.length * i) / n)).join(' ')); if (i < n) await new Promise(r => setTimeout(r, 42)); }
  }
  function edit(text) {
    run++; editing = true; msg.textContent = '';
    field.value = text; size(); write('');
    c.L.el.classList.add('writing'); under.hidden = false; hint.hidden = !own;
    mark(); c.layout();
    field.focus({ preventScroll: true }); field.setSelectionRange(text.length, text.length);
  }
  function done() {
    if (!editing) return;
    editing = false;
    const v = field.value.replace(/\s+/g, ' ').trim();
    c.v.opener = v === t.ownStart.trim() ? '' : v;
    c.L.el.classList.remove('writing'); under.hidden = true;
    field.blur(); c.save(); write(c.v.opener); mark(); c.layout();
    if (c.v.opener) go.focus({ preventScroll: true });
  }
  return {
    el, over, under, back: () => { if (!editing) return false; done(); return true; }, turned: true, focus: title, go, label: t.hang,
    get writing() { return editing; },
    enter() {
      const taken = c.guests().map(g => g.opener);
      rows = suggest(c.v.weekend, c.v.words, taken); from = Math.max(0, rows.indexOf(c.v.opener)); from -= from % 3;
      own = false; msg.textContent = ''; offer(); write(c.v.opener);
    },
    leave() { if (editing) done(); run++; },
    fail(text) { msg.textContent = text; },
  };
}
