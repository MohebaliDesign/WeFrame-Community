import '@fontsource/lalezar/index.css';
import '@fontsource-variable/estedad/index.css';
import './styles/base.css';
import './styles/layers.css';
import './styles/join.css';
import { $, h, wait } from './lib/dom.js';
import { fa } from './copy/fa.js';
import { api, mine, moves } from './lib/api.js';
import { current, show } from './lib/layers.js';
import { load } from './wall/textures.js';
import { Sound } from './lib/sound.js';
import { Wall } from './wall/wall.js';
import { Profile } from './profile/profile.js';
import { buildAlbum } from './album/album.js';
import { buildAbout } from './about/about.js';
import { buildPeople } from './people/people.js';
import { buildJoin } from './join/join.js';
import { buildMine } from './join/mine.js';
import { draft } from './join/draft.js';

const t = fa.wall;
let guests = [], me = mine.get(), sayTimer;
const torn = new Map(); // string -> its own button

const ui = {
  busy: () => !!current(),
  place(k, b) { Object.assign($(`#${k}-btn`).style, { left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` }); },
  say(k) { const e = $('#say'); $('#hint').classList.remove('on'); e.textContent = t[k] || k; e.classList.add('on'); clearTimeout(sayTimer); sayTimer = setTimeout(() => e.classList.remove('on'), 4600); },
  /** Every torn string gets its own button, right where it broke. */
  torn(rope, at) {
    const [x, y] = wall.toScreen(...at), old = torn.get(rope), b = old || h('button', { class: 'btn tie', onclick: () => tie(rope) }, t.tie);
    Object.assign(b.style, { left: `${Math.min(innerWidth - 80, Math.max(80, x))}px`, top: `${y}px` });
    if (old) return;
    torn.set(rope, b);
    setTimeout(() => { if (torn.get(rope) === b) $('#ties').append(b); }, 700);
    many();
    ui.say(torn.size > 1 ? t.tornMore(torn.size) : 'torn');
  },
  tied(rope) { torn.get(rope)?.remove(); torn.delete(rope); many(); },
  open: p => (p.guest.empty ? openJoin() : profile.open(p)),
  moved: p => moves.save(p.guest.id, p.moves),
};
const wall = new Wall($('#wall'), { ui, sound: Sound });
if (import.meta.env.DEV || import.meta.env.VITE_DEMO) window.wall = wall;

const profile = new Profile({ wall, sound: Sound, onedit: () => openMine() });
const album = buildAlbum({ sound: Sound, wall });
const about = buildAbout({ sound: Sound, wall });
const people = buildPeople(p => { wall.find(p.guest.id); wait(420).then(() => profile.open(p)); }, { sound: Sound });
const join = buildJoin({
  wall, sound: Sound, guests: () => guests.filter(g => g.id !== me?.id),
  async onadded(g) { me = mine.get(); guests.push(g); wall.prints.find(p => p.guest.slot).guest.rev = g.rev; await hang(); },
  onsaved: g => saved(g),
  onleft(done) {
    bar();
    // that prints can be moved is worth knowing only now, and only on the wall itself
    if (done) setTimeout(() => { if (current() || localStorage.getItem('wf-drag')) return; ui.say(t.dragHint); try { localStorage.setItem('wf-drag', '1'); } catch { /* private window */ } }, 900);
  },
  onsee: id => profile.open(wall.find(id)),
  onmore: () => openMine(),
});

const saved = async g => { guests = guests.map(o => (o.id === g.id ? g : o)); await hang(); };
const back = buildMine({
  sound: Sound, guests: () => guests, picture: () => wall.prints.find(p => p.guest.slot).mat.uniforms.uMap.value.image,
  onsaved: saved,
  async onremoved(id) { guests = guests.filter(g => g.id !== id); me = null; wall.prints.find(p => p.guest.slot).tag(); await hang(); ui.say('removed'); },
  onchange: edit => join.open(edit),
});

async function tie(rope) { await rope.tie(); if (!torn.size) ui.say('tied'); }
/* Two or more: they can also be tied in one go, because some of them may be further down the wall. */
function many() { const b = $('#tie-all'); b.hidden = torn.size < 2; document.body.classList.toggle('many', !b.hidden); b.textContent = t.tieAll(torn.size); }
async function tieAll() { for (const r of [...torn.keys()].sort((a, b) => b.a[1] - a.a[1])) { tie(r); await wait(320); } }

async function openMine() {
  try { await back.open(mine.get()); } catch (e) {
    console.warn(e);
    // taken down, by its owner on another phone or by the host
    if (e.code === 'gone') { mine.set(null); guests = guests.filter(g => g.id !== me?.id); me = null; await hang(); ui.say(fa.join.err.gone); } else ui.say('offline');
  }
}
const here = () => !!me && guests.some(g => g.id === me.id);
/* Not async: a phone opens its keyboard only if the field gets the focus inside the tap. */
function openJoin() { me = mine.get(); if (here()) openMine(); else { me = null; join.open(); } }

const FEW = 8; // below this a number says "nearly nobody", so the newest name is shown instead
/* Newest guests hang last. My own print, or the empty one that waits for me, is always the second on the first string. */
async function hang() {
  const moved = moves.all(), left = draft.get();
  const prints = guests.map((g, i) => ({ id: g.id, rev: g.rev || 0, name: `${g.first} ${g.last}`, words: g.words, tone: g.tone, photo: g.photo, seed: g.seed ?? i, moves: moved[g.id] || 0, data: { ...g, mine: g.id === me?.id } }));
  const own = here() ? prints.splice(prints.findIndex(p => p.id === me.id), 1)[0]
    : { id: 'empty', rev: 0, name: left ? `${left.first} ${left.last}`.trim() : t.emptyName, words: left?.words || [], photo: left?.photo, seed: 77, empty: { hint: left ? t.resumeButton : t.emptyAsk } };
  prints.splice(Math.min(1, prints.length), 0, { ...own, slot: 'me' });
  await wall.setGuests(prints);
  people.fill(wall.prints);
  bar();
}
/* The row at the bottom and the line above it. One yellow ticket: hanging one's own print, and afterwards the others. */
function bar() {
  const last = guests[guests.length - 1], some = guests.length >= FEW, mine = here(), left = !mine && draft.get();
  $('#people-btn').textContent = some ? t.peopleCount(fa.digits(guests.length)) : t.people;
  $('#people-btn').classList.toggle('paper', !mine);
  $('#join-btn').textContent = mine ? t.mine : left ? t.resumeButton : t.join;
  $('#join-btn').classList.toggle('paper', mine);
  $('#newest').textContent = left ? t.resume(left.first) : !some && last && last.id !== me?.id ? t.newest(last.first) : '';
}

function controls() {
  $('#meetup b').textContent = t.title; $('#meetup span').textContent = t.when;
  $('#album-btn .tag').textContent = t.album; $('#about-btn .tag').textContent = t.about;
  $('#album-btn').onclick = () => album.open();
  $('#about-btn').onclick = () => about.open();
  $('#people-btn').onclick = () => show(people, matchMedia('(pointer: fine)').matches ? { focus: people.search } : {});
  $('#join-btn').onclick = () => openJoin();
  $('#tie-all').onclick = tieAll;
  const m = $('#mute'), paint = () => { m.setAttribute('aria-pressed', String(Sound.muted)); m.setAttribute('aria-label', Sound.muted ? t.unmute : t.mute); };
  m.onclick = () => { Sound.mute(!Sound.muted); paint(); }; paint();
}
function hint() {
  if (localStorage.getItem('wf-hint') || draft.get()) return;
  const e = $('#hint');
  e.textContent = t.hint;
  setTimeout(() => e.classList.add('on'), 1500);
  const off = () => { e.classList.remove('on'); try { localStorage.setItem('wf-hint', '1'); } catch { /* private window */ } removeEventListener('pointerup', off); };
  setTimeout(() => addEventListener('pointerup', off), 1500);
}
function stop(text, retry) { const f = $('#fallback'); f.hidden = false; f.firstChild.textContent = text; f.lastChild.textContent = t.retry; f.lastChild.hidden = !retry; f.lastChild.onclick = retry; document.body.classList.add('ready'); }

async function start() {
  controls();
  $('#fallback').hidden = true;
  let data;
  try {
    const fonts = ['60px Lalezar', '500 34px "Estedad Variable"', '700 34px "Estedad Variable"'];
    [data] = await Promise.all([api.wall(), Promise.race([Promise.all(fonts.map(f => document.fonts.load(f, 'سلام we 12'))), wait(6000)])]);
  } catch (e) { console.warn(e); stop(t.offline, start); return; }
  guests = data.guests;
  album.set(data.album);
  const sign = data.album.find(a => a.sign) || null;
  if (sign) load(sign.src).then(p => about.picture(p)).catch(() => about.picture(null)); else about.picture(null);
  try { await wall.init(); await hang(); if (sign) wall.setSign(sign.src); } catch (e) {
    console.warn(e);
    document.body.classList.add('flat');
    $('#fallback').after(h('ul', { class: 'flat-wall' }, guests.map(g => h('li', {}, h('img', { src: g.photo, alt: '' }), h('b', {}, `${g.first} ${g.last}`), h('span', {}, g.words.join('، ')), h('p', {}, g.opener)))));
    stop(t.noWebgl);
    return;
  }
  document.body.classList.add('ready');
  wall.warm().catch(() => {});
  import('./album/book.js').catch(() => {});
  hint();
  if (import.meta.env.VITE_DEMO === '1') (await import('./lib/demo-bar.js')).demoBar(wall);
}
start();
