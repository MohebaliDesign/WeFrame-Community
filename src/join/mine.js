import { h, $ } from '../lib/dom.js';
import { layer, show, hide } from '../lib/layers.js';
import { api, mine } from '../lib/api.js';
import { fa } from '../copy/fa.js';
import { HALVES, readHalves, writeHalves } from '../copy/openers.js';
import { LIMITS, TAPES as KEYS, trackId, webLink } from '../../shared/limits.js';
import { TAPES, drawSideB } from '../player/labels.js';
import { load } from '../wall/textures.js';

/* The back of my own print, later: empty places with a dashed edge. Each opens on its own and is saved on its own, none has to be filled. */
export function buildMine({ sound, guests, picture, onsaved, onremoved, onchange }) {
  const t = fa.join.mine, L = layer('mine', t.title);
  let me, g, song = null, openSlot = null;
  const face = h('canvas', { role: 'img' }), list = h('div', { class: 'slots' }), foot = h('footer', {}), front = h('div', { class: 'chips' }), said = h('p', { class: 'sr', role: 'status' });
  const head = h('h2', { tabindex: '-1' }, t.title);
  L.stage.append(h('article', { class: 'back' }, h('header', {}, h('div', { class: 'mini' }, face, h('i')), h('div', {}, head, h('p', { class: 'help' }, t.lead))), list, h('section', { class: 'front' }, h('h3', {}, t.front), front), foot, said));

  async function save(change, btn, err) {
    btn.setAttribute('aria-disabled', 'true'); err.textContent = '';
    try {
      const { guest } = await api.edit(me.id, me.token, { ...g, ...change, photo: undefined });
      g = { ...g, ...change }; song = guest.song;
      sound.click(); said.textContent = t.saved;
      openSlot = null; paint();
      onsaved(guest);
    } catch (e) { console.warn(e); err.textContent = fa.join.err[{ busy: 'busy', gone: 'gone' }[e.code] || 'server']; btn.removeAttribute('aria-disabled'); }
  }

  /* One place on the paper. `value` is what it shows when it is filled, `body` builds the inside when it is opened. */
  function slot(key, title, value, body) {
    const on = openSlot === key, id = `m-${key}`;
    const b = h('button', { type: 'button', class: 'slot-head', 'aria-expanded': String(on), 'aria-controls': id, onclick: () => { openSlot = on ? null : key; sound.paper(); paint(); if (!on) list.querySelector(`#${id} [data-first]`)?.focus({ preventScroll: true }); else $(`[aria-controls="${id}"]`, list).focus({ preventScroll: true }); } },
      h('strong', {}, title), value && h('span', { class: 'has' }, value), h('i', { 'aria-hidden': 'true' }, on ? '–' : value ? t.change : '+'));
    return h('section', { class: `slot ${value ? 'full' : ''} ${on ? 'open' : ''}` }, b, on && h('div', { id, class: 'inside' }, body()));
  }
  const tools = (get, { clear, wrong } = {}) => {
    const err = h('p', { class: 'err', role: 'alert' });
    const go = h('button', { class: 'btn', type: 'submit' }, fa.join.save);
    const send = () => { const c = get(); if (c) save(c, go, err); else err.textContent = wrong; };
    return { err, send, row: h('div', { class: 'go' }, go, clear && h('button', { class: 'link', type: 'button', onclick: e => save(clear, e.currentTarget, err) }, t.clear)) };
  };
  const form = (tool, ...c) => h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); tool.send(); } }, c, tool.err, tool.row);

  /* ---- The places ---- */
  function halves() {
    const { done, rest } = readHalves(g.bio), at = new Map(done.map(d => [d[0], d[1]])), box = h('div', { class: 'halves' });
    const fields = new Map();
    const draw = focus => box.replaceChildren(...HALVES.map(([a, b, ex], i) => {
      if (!at.has(a)) return at.size >= 3 ? '' : h('button', { type: 'button', class: 'chip', 'data-first': i ? undefined : '', onclick: () => { at.set(a, ''); sound.click(); draw(a); } }, `${a} …`);
      const f = h('textarea', { rows: '1', maxlength: String(LIMITS.half), 'aria-label': `${a} … ${b}`, 'aria-describedby': `ex-${i}`, enterkeyhint: 'done', oninput: () => { f.value = f.value.replace(/\n/g, ' '); at.set(a, f.value); grow(f); }, onkeydown: e => { if (e.key === 'Enter') { e.preventDefault(); tool.send(); } } });
      f.value = at.get(a); fields.set(a, f);
      queueMicrotask(() => { grow(f); if (focus === a) f.focus({ preventScroll: true }); });
      return h('div', { class: 'half' }, h('b', {}, a), f, b && h('b', {}, b), h('p', { class: 'help', id: `ex-${i}` }, t.example(ex)));
    }));
    const tool = tools(() => ({ bio: writeHalves([...at].map(([a, x]) => [a, x, HALVES.find(z => z[0] === a)[1]]), rest) }));
    draw();
    return form(tool, h('p', { class: 'help' }, t.halvesHelp), box);
  }
  const grow = f => { f.style.height = 'auto'; f.style.height = `${f.scrollHeight + 2}px`; };

  function city() {
    const n = new Map(); guests().forEach(o => o.city && n.set(o.city, (n.get(o.city) || 0) + 1));
    const top = [...n].sort((a, b) => b[1] - a[1]).slice(0, 7).map(c => c[0]), own = g.city && !top.includes(g.city);
    const i = h('input', { type: 'text', maxlength: String(LIMITS.city), value: own ? g.city : '', placeholder: t.cityExample, 'aria-label': t.cityOwn, enterkeyhint: 'done', autocomplete: 'address-level2' });
    const tool = tools(() => (i.value.trim() ? { city: i.value.trim() } : null), { clear: g.city && { city: '' }, wrong: t.cityHelp });
    return form(tool, top.length > 0 && h('p', { class: 'help' }, t.cityHelp),
      h('div', { class: 'chips' }, top.map((c, k) => h('button', { type: 'button', class: 'chip', 'data-first': k ? undefined : '', 'aria-pressed': String(c === g.city), onclick: e => save({ city: c }, e.currentTarget, tool.err) }, c))), i);
  }
  const web = s => { const v = s.trim(); return v && webLink(/^[a-z]+:/i.test(v) ? v : `https://${v}`); }; // nobody types https:// on a phone
  function link() {
    const i = h('input', { type: 'text', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false', dir: 'ltr', maxlength: String(LIMITS.link), value: g.link || '', placeholder: 'linkedin.com/in/…', 'aria-label': t.link, enterkeyhint: 'done', 'data-first': '' });
    const tool = tools(() => { const l = web(i.value); return l && { link: l }; }, { clear: g.link && { link: '' }, wrong: t.err.link });
    return form(tool, h('p', { class: 'help' }, t.linkHelp), i);
  }
  /* The cassettes show the song as soon as it is known. */
  function music() {
    let tape = g.tape || 'cream', info = song, look = 0, timer;
    const found = h('p', { class: 'help', role: 'status' }), box = h('div', { hidden: true }), tapes = h('div', { class: 'tapes', role: 'group', 'aria-label': t.tape });
    const i = h('input', { type: 'text', inputmode: 'url', autocapitalize: 'none', spellcheck: 'false', dir: 'ltr', maxlength: String(LIMITS.song), value: g.song || '', placeholder: 'https://open.spotify.com/track/…', 'aria-label': t.song, 'data-first': '', oninput: () => find() });
    const tool = tools(() => (trackId(i.value) ? { song: i.value.trim(), tape } : null), { clear: g.song && { song: '' }, wrong: `${t.err.song} ${t.songHow}` });
    async function draw() {
      box.hidden = !trackId(i.value);
      if (box.hidden) return;
      const cover = info?.cover ? await load(info.cover).catch(() => null) : null;
      tapes.replaceChildren(...KEYS.map(k => { const b = h('button', { type: 'button', 'aria-label': TAPES[k].name, 'aria-pressed': String(k === tape), onclick: () => { tape = k; sound.click(); [...tapes.children].forEach(o => o.setAttribute('aria-pressed', String(o === b))); } }, drawSideB(k, { title: info?.title || TAPES[k].name, by: info?.by || '', cover })); b.style.setProperty('--shell', TAPES[k].shell); return b; }));
    }
    function find() {
      clearTimeout(timer); const n = ++look; info = null; tool.err.textContent = '';
      const ok = trackId(i.value);
      found.textContent = ok ? t.songLooking : t.songHow;
      draw();
      if (ok) timer = setTimeout(async () => { const r = await api.song(i.value.trim()).catch(() => null); if (n !== look) return; info = r; found.textContent = r ? t.songFound(r.title) : t.err.songDown; draw(); }, 350);
    }
    found.textContent = info ? t.songFound(info.title) : t.songHow;
    box.append(h('p', { class: 'help' }, t.tape), tapes);
    draw();
    return form(tool, h('p', { class: 'help' }, t.songHelp), i, found, box);
  }
  function newcomer() {
    const err = h('p', { class: 'err', role: 'alert' }), one = (v, label) => h('button', { type: 'button', class: 'chip', 'data-first': v ? '' : undefined, 'aria-pressed': String(g.newcomer === v), onclick: e => save({ newcomer: v }, e.currentTarget, err) }, label);
    return [h('p', { class: 'help' }, t.newcomerHelp), h('div', { class: 'chips' }, one(true, t.yes), one(false, t.no)), err];
  }

  function paint() {
    const { done, rest } = readHalves(g.bio), lines = writeHalves(done, rest).split('\n').filter(Boolean);
    list.replaceChildren(...[
      me.none && h('section', { class: 'slot' }, h('button', { type: 'button', class: 'slot-head', onclick: () => change('photo') }, h('strong', {}, t.photo), h('span', { class: 'has' }, t.photoHelp), h('i', { 'aria-hidden': 'true' }, '+'))),
      slot('halves', t.halves, lines.length > 0 && lines.map(l => h('span', {}, l)), halves),
      slot('city', t.city, g.city, city),
      slot('link', t.link, g.link && h('bdi', { dir: 'ltr' }, g.link.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '')), link),
      slot('song', t.song, song?.title, music),
      slot('newcomer', t.newcomer, typeof g.newcomer === 'boolean' && (g.newcomer ? t.yes : t.no), newcomer),
    ].filter(Boolean));
    front.replaceChildren(...Object.entries(t.parts).map(([k, label]) => h('button', { type: 'button', class: 'chip', onclick: () => change(k) }, label)));
    const src = picture(); face.width = src.width; face.height = src.height; face.getContext('2d').drawImage(src, 0, 0); face.setAttribute('aria-label', fa.profile.photoOf(`${g.first} ${g.last}`));
  }
  async function change(stage) { await hide(L); onchange({ me, guest: g, stage }); }

  function end(sure) {
    const err = h('p', { class: 'err', role: 'alert' });
    const copy = h('button', { type: 'button', class: 'btn paper', onclick: async () => { const url = mine.link(me); try { await navigator.clipboard.writeText(url); copy.textContent = t.copied; } catch { copy.replaceWith(h('input', { type: 'text', readonly: true, dir: 'ltr', value: url, 'aria-label': t.editLink, onfocus: e => e.target.select() })); } } }, t.editLink);
    const gone = sure
      ? [h('p', {}, t.removeSure), h('div', { class: 'go' }, h('button', { type: 'button', class: 'btn paper', onclick: () => end(false) }, t.removeNo), h('button', { type: 'button', class: 'link', onclick: async () => { try { await api.remove(me.id, me.token); mine.set(null); const id = me.id; await hide(L); onremoved(id); } catch { err.textContent = fa.join.err.server; } } }, t.removeYes))]
      : h('button', { type: 'button', class: 'link', onclick: () => { end(true); $('.btn', foot.lastChild).focus({ preventScroll: true }); } }, t.remove);
    foot.replaceChildren(h('div', {}, copy, h('p', { class: 'help' }, t.editLinkHelp)), h('p', { class: 'help' }, t.wipe), h('div', { class: 'gone' }, gone, err));
  }

  /** The personal key opens everything that is mine, also what nobody else is shown. */
  L.open = async m => {
    const r = await api.mine(m.id, m.token);
    me = m; g = r.guest; song = r.song; openSlot = null;
    paint(); end(false);
    await show(L, { focus: head });
  };
  return L;
}
