import { h, wait } from '../lib/dom.js';
import { layer, show } from '../lib/layers.js';
import { drawSign } from '../wall/textures.js';
import { fa } from '../copy/fa.js';
import { unframe } from './unframe.js';

const T = `${import.meta.env.BASE_URL}tex/`;
const cut = (name, cls) => h('img', { class: `cut ${cls}`, src: `${T}st-${name}.webp`, alt: '', loading: 'lazy' });

/* What WeFrame is: a letter that was folded up behind the picture in the frame. */
function letter(t) {
  const part = (title, ...kids) => h('section', {}, h('h3', {}, title), kids);
  return h('article', { class: 'letter' },
    h('header', {},
      h('div', { class: 'sign' }, h('i', { class: 'strip' })),
      cut('stamp', 'c3'),
      h('h2', {}, t.title),
      h('p', { class: 'lead' }, t.lead)),
    part(t.startTitle, t.start.map(p => h('p', {}, p))),
    h('ul', { class: 'facts' }, t.facts.map(([n, w]) => h('li', {}, h('b', {}, n), h('span', {}, w)))),
    part(t.doTitle, h('ol', { class: 'does' }, t.does.map(([a, b]) => h('li', {}, h('h4', {}, a), h('p', {}, b))))),
    h('section', { class: 'vows' }, h('h3', {}, t.vowTitle), h('dl', {}, t.vows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b)))), cut('flower', 'c1')),
    part(t.weeklyTitle, h('p', {}, t.weekly), h('ul', { class: 'topics' }, t.topics.map(d => h('li', {}, d)))),
    part(t.doneTitle, h('div', { class: 'meets' }, t.done.map(([name, date, did]) => h('div', {}, h('h4', {}, name), h('small', {}, date), h('ul', { class: 'done-list' }, did.map(d => h('li', {}, d))))))),
    h('section', { class: 'far' }, h('h3', {}, t.farTitle), h('p', {}, t.far), h('a', { class: 'link', href: t.playlistUrl, target: '_blank', rel: 'noopener noreferrer' }, t.playlist), cut('tape', 'c2')),
    h('blockquote', { class: 'note' }, h('i', { class: 'strip' }), h('h3', {}, t.noteTitle), h('p', {}, t.note), h('footer', {}, t.noteBy)),
    part(t.nowTitle, h('p', {}, t.now)),
    h('p', { class: 'latin', dir: 'ltr', lang: 'en' }, t.sign));
}

export function buildAbout({ sound, wall }) {
  const t = fa.about, L = layer('about', t.title);
  let page = letter(t), photo = null, stop = null, turn = 0;
  L.stage.append(page);
  const sign = () => { const c = drawSign(photo); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'We Frame Design Community'); return c; };
  L.picture = p => { photo = p; const slot = page.querySelector('.sign'); slot.querySelector('canvas')?.remove(); slot.append(sign()); };
  L.open = async () => {
    const mine = ++turn;
    L.el.classList.remove('read');
    const from = wall.frozen || !wall.r ? null : wall.rect('frame');
    await show(L);
    if (from) {
      try {
        const play = unframe({ layer: L.el, page, from, sign: sign(), text: t, sound, off: () => wall.take('frame', true) });
        stop = play.stop;
        await play.done;
      } catch (e) { console.warn('frame', e); }
      stop = null;
    }
    if (mine === turn) L.el.classList.add('read');
  };
  L.onclose = async () => {
    turn++; stop?.(); stop = null;
    if (wall.r) wait(260).then(() => wall.put('frame'));
  };
  return L;
}
