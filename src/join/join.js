import { h, $ } from '../lib/dom.js';
import { layer, show, hide } from '../lib/layers.js';
import { api, mine } from '../lib/api.js';
import { fa } from '../copy/fa.js';
import { LIMITS, TONES, TAPES as KEYS, trackId, webLink, splitLikes } from '../../shared/limits.js';
import { TAPES, drawSideB } from '../player/labels.js';
import { load } from '../wall/textures.js';
import { Crop } from './crop.js';

const t = fa.join, DRAFT = 'wf-draft';
const blank = () => ({ first: '', last: '', words: ['', '', ''], opener: '', bio: '', city: '', weekend: [], likes: '', link: '', song: '', tape: 'cream', tone: 'color' });

/* Filling in the print: its front, its back, and the cassette. Only the front has to be filled. */
export function buildJoin({ sound, onadded, onedited, onremoved }) {
  const L = layer('join', t.title);
  let v = blank(), step = 0, edit = null, info = null, busy = false, look = 0;
  const err = {};

  const cv = h('canvas', { role: 'img', 'aria-label': t.photo }), crop = new Crop(cv);
  crop.hint = t.pick;
  const file = h('input', { type: 'file', accept: 'image/*', class: 'sr', 'aria-label': t.pick, id: 'j-photo', tabindex: -1, onchange: async () => { const f = file.files[0]; file.value = ''; if (f) await take(f); } });
  const zoom = h('input', { type: 'range', min: '1', max: '3', step: '0.01', value: '1', 'aria-label': t.zoom, oninput: () => crop.zoom(+zoom.value) });
  const pick = h('button', { class: 'btn', type: 'button', id: 'j-pick', onclick: () => file.click() }, t.pick);
  const zoomRow = h('label', { class: 'zoom', hidden: true }, h('span', {}, t.zoom), zoom);
  const side = h('div', { class: 'proof' }, h('div', { class: 'print' }, cv), zoomRow, pick, file, error('photo'), h('p', { class: 'help' }, t.photoHelp));
  cv.addEventListener('click', () => { if (!crop.img) file.click(); });
  side.addEventListener('dragover', e => e.preventDefault());
  side.addEventListener('drop', e => { e.preventDefault(); const f = e.dataTransfer.files[0]; if (f) take(f); });
  async function take(f) {
    try { await crop.file(f); fail('photo'); zoom.value = 1; has(); sound.paper(); } catch { fail('photo', t.err.photoType); }
  }
  const has = () => { zoomRow.hidden = !crop.img || !crop.fresh; pick.textContent = crop.img ? t.change : t.pick; pick.classList.toggle('paper', !!crop.img); $('.help', side).textContent = crop.img && crop.fresh ? t.drag : t.photoHelp; };

  function error(k) { return (err[k] = h('p', { class: 'err', id: `e-${k}`, role: 'alert' })); }
  function fail(k, text = '') { err[k].textContent = text; const i = $(`[data-f="${k}"]`, L.el); if (i) { text ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); } return !!text; }
  const save = () => { if (!edit) try { localStorage.setItem(DRAFT, JSON.stringify(v)); } catch { /* private window */ } };
  const onfront = () => crop.set({ name: `${v.first} ${v.last}`.trim(), words: v.words, tone: v.tone });

  function text(k, label, { max, help, ex, area, dir, type, optional, mode, auto } = {}) {
    const id = 'j-' + k, left = area ? h('span', { class: 'left', 'aria-hidden': 'true' }) : null;
    const i = h(area ? 'textarea' : 'input', { id, 'data-f': k, maxlength: String(max), placeholder: ex, dir, type: area ? undefined : type || 'text', inputmode: mode, autocomplete: auto || 'off', rows: area ? String(area) : undefined, 'aria-describedby': `${help ? 'h-' + k : ''} e-${k}`.trim(), oninput: () => { v[k] = i.value; count(); fail(k); save(); if (k === 'first' || k === 'last') onfront(); if (k === 'song') lookup(); } });
    const count = () => { if (left) left.textContent = max - i.value.length < max * 0.35 ? t.left(max - i.value.length) : ''; };
    const box = h('div', { class: 'field' }, h('label', { for: id }, label, optional && h('small', {}, t.optional)), help && h('p', { class: 'help', id: 'h-' + k }, help), i, left, error(k));
    box.fill = () => { i.value = v[k]; count(); };
    box.input = i;
    return box;
  }
  const chips = (name, all, get, set, labels) => h('div', { class: 'chips', role: 'group', 'aria-label': name }, all.map(k => h('button', { type: 'button', class: 'chip', 'data-k': k, onclick: () => { set(k); paintChips(); save(); } }, labels ? labels[k] : k)));
  const paintChips = () => { toneRow.querySelectorAll('.chip').forEach(c => c.setAttribute('aria-pressed', String(v.tone === c.dataset.k))); weekRow.querySelectorAll('.chip').forEach(c => { const on = v.weekend.includes(c.dataset.k); c.setAttribute('aria-pressed', String(on)); c.setAttribute('aria-disabled', String(!on && v.weekend.length >= LIMITS.weekends)); }); tapes.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(v.tape === b.dataset.k))); };

  const F = {
    first: text('first', t.first, { max: LIMITS.first, auto: 'given-name' }), last: text('last', t.last, { max: LIMITS.last, auto: 'family-name' }),
    opener: text('opener', t.opener, { max: LIMITS.opener, help: t.openerHelp, area: 3, optional: true }),
    likes: text('likes', t.likes, { max: 220, help: t.likesHelp, ex: t.likesEx, optional: true }),
    bio: text('bio', t.bio, { max: LIMITS.bio, help: t.bioHelp, area: 5, optional: true }),
    city: text('city', t.city, { max: LIMITS.city, optional: true }), link: text('link', t.link, { max: LIMITS.link, ex: t.linkEx, dir: 'ltr', type: 'url', mode: 'url', optional: true }),
    song: text('song', t.song, { max: LIMITS.song, help: t.songHelp, ex: t.songEx, dir: 'ltr', type: 'url', mode: 'url', optional: true }),
  };
  const words = [0, 1, 2].map(i => h('input', { type: 'text', maxlength: String(LIMITS.word), placeholder: t.wordsEx[i], 'aria-label': `${t.words} ${fa.digits(i + 1)}`, 'aria-describedby': 'h-words e-words', 'data-f': i ? undefined : 'words', autocomplete: 'off', oninput: () => { v.words[i] = words[i].value; fail('words'); save(); onfront(); } }));
  const wordBox = h('fieldset', { class: 'field' }, h('legend', {}, t.words), h('p', { class: 'help', id: 'h-words' }, t.wordsHelp), h('div', { class: 'three' }, words), error('words'));
  const toneRow = h('div', { class: 'field' }, h('span', { class: 'lab' }, t.tone), chips(t.tone, TONES, null, k => { v.tone = k; onfront(); }, t.tones));
  const starts = h('div', { class: 'chips starts' }, t.openers.map(o => h('button', { type: 'button', class: 'chip', onclick: () => { v.opener = o; F.opener.fill(); const i = F.opener.input; i.focus(); i.setSelectionRange(o.length, o.length); save(); } }, o.trim() + ' …')));
  F.opener.insertBefore(starts, F.opener.input);
  const weekRow = h('div', { class: 'field' }, h('span', { class: 'lab' }, t.weekend, h('small', {}, t.weekendHelp)), chips(t.weekend, t.weekends, null, k => { v.weekend = v.weekend.includes(k) ? v.weekend.filter(x => x !== k) : v.weekend.length < LIMITS.weekends ? [...v.weekend, k] : v.weekend; }));
  const found = h('p', { class: 'found', role: 'status' });
  const tapes = h('div', { class: 'tapes', role: 'group', 'aria-label': t.tape }, KEYS.map(k => h('button', { type: 'button', 'data-k': k, 'aria-label': TAPES[k].name, onclick: () => { v.tape = k; paintChips(); save(); sound.click(); } })));
  F.song.append(found);

  const steps = [
    h('div', { class: 'step' }, h('div', { class: 'two' }, F.first, F.last), wordBox, toneRow),
    h('div', { class: 'step' }, F.opener, weekRow, F.likes, F.bio, h('div', { class: 'two' }, F.city, F.link)),
    h('div', { class: 'step' }, F.song, h('div', { class: 'field' }, h('span', { class: 'lab' }, t.tape), tapes)),
  ];
  const tabs = h('ol', { class: 'tabs' }, t.steps.map((s, i) => h('li', {}, h('button', { type: 'button', onclick: () => { if (i <= step || check(step)) to(i); } }, h('i', {}, fa.digits(i + 1)), s))));
  const head = h('h2', { tabindex: '-1' }), back = h('button', { type: 'button', class: 'btn paper', onclick: () => to(step - 1) }, t.prev), next = h('button', { type: 'submit', class: 'btn' });
  const trap = h('input', { type: 'text', name: 'website', class: 'trap', tabindex: '-1', autocomplete: 'off', 'aria-hidden': 'true' });
  const gone = h('div', { class: 'gone' });
  const form = h('form', { novalidate: true, onsubmit: e => { e.preventDefault(); if (!busy && check(step)) step < 2 ? to(step + 1) : send(); } }, head, tabs, steps, trap, error('all'), h('div', { class: 'go' }, back, next), gone);
  const done = h('div', { class: 'done', hidden: true });
  L.stage.append(h('div', { class: 'form' }, side, form, done));

  function check(i) {
    let bad = false;
    const need = (k, wrong) => { if (fail(k, wrong) && !bad) { bad = true; (k === 'photo' ? pick : $(`[data-f="${k}"]`, form)).focus(); } };
    if (i === 0) {
      need('photo', crop.img ? '' : t.err.photo); need('first', v.first.trim() ? '' : t.err.first); need('last', v.last.trim() ? '' : t.err.last);
      need('words', v.words.every(w => w.trim()) ? '' : t.err.words);
    } else if (i === 1) need('link', !v.link.trim() || webLink(v.link) ? '' : t.err.link);
    else need('song', !v.song.trim() || trackId(v.song) ? '' : t.err.song);
    return !bad;
  }
  function to(i) {
    if (i !== step) sound.paper();
    step = i;
    steps.forEach((s, k) => { s.hidden = k !== i; });
    [...tabs.children].forEach((l, k) => { const b = l.firstChild; k === i ? b.setAttribute('aria-current', 'step') : b.removeAttribute('aria-current'); l.classList.toggle('ok', k < i); });
    L.el.dataset.step = i;
    back.hidden = i === 0; next.textContent = i < 2 ? t.next : edit ? t.save : t.send;
    L.el.scrollTop = 0; form.scrollTop = 0;
    if (i === 2) paintTapes();
  }
  /* The six cassettes show the song as soon as it is known. */
  async function paintTapes() {
    const cover = info?.cover ? await load(info.cover).catch(() => null) : null;
    [...tapes.children].forEach(b => { const c = drawSideB(b.dataset.k, { title: info?.title || TAPES[b.dataset.k].name, by: info?.by || '', cover }); b.style.setProperty('--shell', TAPES[b.dataset.k].shell); b.replaceChildren(c); });
  }
  let timer;
  function lookup() {
    clearTimeout(timer); const n = ++look; info = null; found.textContent = '';
    if (!trackId(v.song)) { if (v.song.trim().length > 30) fail('song', t.err.song); paintTapes(); return; }
    found.textContent = t.songLooking;
    timer = setTimeout(async () => {
      let r = null;
      try { r = await api.song(v.song.trim()); } catch { /* told below */ }
      if (n !== look) return;
      info = r; found.textContent = r ? `${t.songFound} ${r.title}` : t.err.songDown;
      paintTapes();
    }, 350);
  }

  async function send() {
    busy = true; next.disabled = true; next.textContent = t.sending; fail('all');
    const g = { ...v, words: v.words.map(w => w.trim()), likes: splitLikes(v.likes), website: trap.value };
    // an untouched photo stays as it is on the server; what came from there is only its address
    if (crop.fresh || !edit) g.photo = crop.data(); else delete g.photo;
    try {
      if (edit) { const r = await api.edit(edit.id, edit.token, g); await hide(L); onedited(r.guest); }
      else {
        const r = await api.add(g), me = { id: r.id, token: r.token };
        mine.set(me);
        try { localStorage.removeItem(DRAFT); } catch { /* private window */ }
        finish(me, r.guest);
      }
    } catch (e) {
      const code = { full: 'full', busy: 'busy', gone: 'gone', offline: 'server' }[e.code] || 'server';
      fail('all', t.err[code]);
    }
    busy = false; next.disabled = false; next.textContent = edit ? t.save : t.send;
  }
  function finish(me, guest) {
    const url = mine.link(me), field = h('input', { type: 'text', readonly: true, dir: 'ltr', value: url, 'aria-label': t.copy, onfocus: e => e.target.select() });
    const copy = h('button', { type: 'button', class: 'btn paper', onclick: async () => { try { await navigator.clipboard.writeText(url); } catch { field.select(); document.execCommand('copy'); } copy.textContent = t.copied; } }, t.copy);
    const see = h('button', { type: 'button', class: 'btn', onclick: async () => { L.from = null; await hide(L); onadded(guest); } }, t.see);
    form.hidden = true; done.hidden = false; L.el.dataset.step = 'done'; zoomRow.hidden = pick.hidden = true; $('.help', side).textContent = '';
    done.replaceChildren(h('h2', { tabindex: '-1' }, t.doneTitle), h('p', {}, t.done), h('div', { class: 'mylink' }, field, copy), see);
    sound.click(); sound.pluck(2);
    done.firstChild.focus();
    // closing with the cross also hangs it up
    L.onclose = () => { L.onclose = null; setTimeout(() => onadded(guest), 320); };
    see.addEventListener('click', () => { L.onclose = null; }, { capture: true });
  }
  function remover() {
    if (!edit) { gone.replaceChildren(); return; }
    const ask = h('button', { type: 'button', class: 'link', onclick: () => gone.replaceChildren(h('p', {}, t.removeSure), h('button', { type: 'button', class: 'btn paper', onclick: remover }, t.removeNo), yes) }, t.remove);
    const yes = h('button', { type: 'button', class: 'link', onclick: async () => { try { await api.remove(edit.id, edit.token); mine.set(null); const id = edit.id; await hide(L); onremoved(id); } catch { fail('all', t.err.server); } } }, t.removeYes);
    gone.replaceChildren(ask);
  }

  function fill() {
    Object.values(F).forEach(f => f.fill()); words.forEach((w, i) => { w.value = v.words[i] || ''; });
    Object.keys(err).forEach(k => fail(k));
    found.textContent = info ? `${t.songFound} ${info.title}` : '';
    onfront(); crop.draw(); has(); paintChips(); remover();
    head.textContent = edit ? t.titleEdit : t.title;
    form.hidden = false; done.hidden = true; pick.hidden = false;
  }
  L.open = async (me = null) => {
    edit = me; info = null; L.onclose = null;
    crop.img = null; crop.fresh = false; zoom.value = 1;
    if (me) {
      const { guest, song } = await api.mine(me.id, me.token);
      v = { ...blank(), ...guest, words: [...guest.words], likes: (guest.likes || []).join('، '), song: guest.song || '' };
      info = song || null;
      const img = await load(guest.photo).catch(() => null);
      if (img) crop.use(img);
    } else { try { v = { ...blank(), ...JSON.parse(localStorage.getItem(DRAFT)) }; } catch { v = blank(); } if (v.song) setTimeout(lookup); }
    fill(); step = 0; to(0);
    await show(L, { focus: crop.img ? F.first.input : pick });
  };
  return L;
}
