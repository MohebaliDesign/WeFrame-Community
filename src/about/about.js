import gsap from 'gsap';
import { h, reduced } from '../lib/dom.js';
import { layer, show } from '../lib/layers.js';
import { drawSign } from '../wall/textures.js';
import { fa } from '../copy/fa.js';
import { unframe } from './unframe.js';

const T = `${import.meta.env.BASE_URL}tex/`;
const cut = (name, cls) => h('img', { class: `cut ${cls}`, src: `${T}st-${name}.webp`, alt: '', loading: 'lazy' });

/* What WeFrame is: a letter that was folded up behind the picture in the frame.
   Every section starts with a ruled line and its own sticker, so it is clear where one subject ends. */
function letter(t) {
  const p = x => [x].flat().map(l => h('p', {}, l)), list = (cls, items) => h('ul', { class: cls }, items.map(d => h('li', {}, d)));
  const part = (name, title, ...kids) => h('section', {}, h('div', { class: 'head' }, h('h3', {}, title), name && cut(name, `on-${name}`)), kids);
  return h('article', { class: 'letter' },
    h('header', {},
      h('div', { class: 'sign' }, h('i', { class: 'strip' })),
      h('div', { class: 'name' }, h('h2', {}, t.title), cut('stamp', 'c3')),
      h('p', { class: 'lead' }, t.lead)),
    part('hello', t.whoTitle, p(t.who), h('ul', { class: 'facts' }, t.facts.map(([n, w]) => h('li', {}, h('b', {}, n), h('span', {}, w))))),
    part('tea', t.startTitle, h('blockquote', {}, h('p', {}, `«${t.ask}»`)), p(t.start)),
    part('book', t.doTitle, h('ol', { class: 'does' }, t.does.map(([a, b]) => h('li', {}, h('h4', {}, a), h('p', {}, b))))),
    part('flower', t.vowTitle, h('dl', { class: 'vows' }, t.vows.map(([a, b]) => h('div', {}, h('dt', {}, a), h('dd', {}, b))))),
    part('pencil', t.weeklyTitle, p(t.weekly), t.topics.map(([name, items]) => h('div', { class: 'topics' }, h('h4', {}, name), list('', items)))),
    part(null, t.doneTitle, p(t.doneLead), h('div', { class: 'meets' }, t.done.map(([name, date, did], i) => h('div', {}, cut(['dice', 'guitar'][i % 2], 'at'), h('h4', {}, name), h('small', {}, date), list('done-list', did))))),
    part('tape', t.farTitle, p(t.far), h('a', { class: 'btn', href: t.playlistUrl, target: '_blank', rel: 'noopener noreferrer' }, t.playlist)),
    part('ticket', t.nowTitle, p(t.now)),
    h('p', { class: 'latin', dir: 'ltr', lang: 'en' }, t.sign));
}

export function buildAbout({ sound, wall }) {
  const t = fa.about, L = layer('about', t.title);
  const page = letter(t);
  let photo = null, scene = null;
  L.stage.append(page);
  const sign = () => { const c = drawSign(photo); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'We Frame Design Community'); return c; };
  L.picture = p => { photo = p; const slot = page.querySelector('.sign'); slot.querySelector('canvas')?.remove(); slot.append(sign()); };
  const play = open => unframe({ layer: L.el, page, from: wall.rect('frame'), sign: sign(), text: t, sound, off: () => wall.take('frame', true), open });
  const staged = () => wall.r && !wall.frozen && !reduced();
  L.open = async () => {
    L.el.classList.remove('read');
    await show(L);
    if (staged()) try { scene = play(false); await scene.done; } catch (e) { console.warn('frame', e); scene = null; }
    if (!L.closing) { L.el.classList.add('read'); scene = null; }
  };
  L.hurry = () => scene?.hurry();
  // the same scene the other way round: folded, packed behind the picture, closed, turned and hung on its nail
  L.onclose = async () => {
    if (!staged()) return;
    try {
      if (!scene) {
        if (L.el.scrollTop > 4) await gsap.to(L.el, { scrollTop: 0, duration: Math.min(0.55, 0.25 + L.el.scrollTop / 6000), ease: 'power3.inOut' });
        scene = play(true);
      }
      const clear = await scene.back();
      await wall.put('frame', 0.3);
      clear();
    } catch (e) { console.warn('frame', e); wall.put('frame'); }
    scene = null;
    return 'faded';
  };
  return L;
}
