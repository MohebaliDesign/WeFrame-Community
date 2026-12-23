import { h } from '../lib/dom.js';
import { layer, show, hide } from '../lib/layers.js';
import { fa } from '../copy/fa.js';

/* The layer around the 3D album. The scene is made the first time it is opened and dropped when it is closed. */
export function buildAlbum({ sound }) {
  const t = fa.album, L = layer('album', t.name);
  let cv = h('canvas', { role: 'img' });
  const say = h('p', { class: 'sr', role: 'status' });
  const prev = h('button', { class: 'btn paper', onclick: () => book?.go(-1) }), next = h('button', { class: 'btn', onclick: () => (book?.zoomed ? book.zoom(null) : book?.go(1)) });
  L.stage.append(cv, say, h('div', { class: 'turns' }, prev, next));
  let book = null, photos = [], state = null, turn = 0;
  const paint = () => {
    if (!state) return;
    const z = book?.zoomed;
    next.textContent = z ? t.zoomOut : state.first ? t.open : t.next; prev.textContent = t.prev;
    prev.hidden = state.first || !!z; next.hidden = state.last && !z;
    say.textContent = z ? z.caption : '';
    cv.setAttribute('aria-label', state.captions.join('. '));
  };
  L.set = p => { photos = p; };
  L.open = async () => {
    const mine = ++turn, fresh = h('canvas', { role: 'img' }); // a canvas can hold only one WebGL life
    cv.replaceWith(fresh); cv = fresh;
    sound.paper();
    state = null; prev.hidden = next.hidden = true;
    const shown = show(L, { focus: L.close });
    const { Book } = await import('./book.js');
    if (mine !== turn) return;
    book = new Book(cv, { sound, on: { change: s => { state = s; paint(); }, zoom: paint, away: () => hide(L) } });
    window.__book = import.meta.env.DEV ? book : undefined;
    try { await book.init(photos); } catch (e) { console.warn('album', e); L.el.classList.add('flat'); L.stage.append(flat(photos)); }
    await shown;
    L.el.classList.add('ready');
  };
  L.onclose = async () => {
    if (book?.zoomed) { book.zoom(null); return false; }
    turn++;
    setTimeout(() => { book?.dispose(); book = null; L.el.classList.remove('ready'); }, 300);
  };
  L.onkey = e => { if (e.key === 'ArrowLeft') book?.go(1); if (e.key === 'ArrowRight') book?.go(-1); };
  return L;
}
/* Without WebGL the photos are still there, one under the other. */
const flat = photos => h('div', { class: 'flat-album' }, photos.length ? photos.map(p => h('figure', {}, h('img', { src: p.src, alt: '' }), h('figcaption', {}, p.caption))) : h('p', {}, fa.album.empty));
