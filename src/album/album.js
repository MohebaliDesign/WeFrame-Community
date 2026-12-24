import { h } from '../lib/dom.js';
import { layer, show, hide } from '../lib/layers.js';
import { fa } from '../copy/fa.js';

/* The layer around the 3D album. The scene is made the first time it is opened and dropped when it is closed. */
export function buildAlbum({ sound, wall }) {
  const t = fa.album, L = layer('album', t.name);
  let cv = h('canvas', { role: 'img' });
  const say = h('p', { class: 'sr', role: 'status' });
  const prev = h('button', { class: 'btn paper', onclick: () => book?.go(-1) }), next = h('button', { class: 'btn', onclick: () => (book?.zoomed ? book.zoom(null) : book?.go(1)) });
  L.stage.append(cv, say, h('div', { class: 'turns' }, prev, next));
  let book = null, photos = [], state = null, turn = 0, landed = false;
  const paint = () => {
    if (!state || !landed) return;
    const z = book?.zoomed;
    next.textContent = z ? t.zoomOut : state.first ? t.open : t.next; prev.textContent = t.prev;
    prev.hidden = state.first || !!z; next.hidden = state.last && !z;
    say.textContent = z ? z.caption : '';
    cv.setAttribute('aria-label', state.captions.join('. '));
  };
  L.set = p => { photos = p; };
  /* The one on the shelf is taken off it, comes to the middle, is untied and put on the table. */
  L.open = async () => {
    const mine = ++turn, fresh = h('canvas', { role: 'img' }); // a canvas can hold only one WebGL life
    cv.replaceWith(fresh); cv = fresh;
    state = null; landed = false; prev.hidden = next.hidden = true;
    L.el.classList.remove('table', 'ready', 'flat');
    L.stage.querySelector('.flat-album')?.remove();
    const shown = show(L, { focus: L.close }), code = import('./book.js');
    try {
      const { Book } = await code;
      if (mine !== turn) return;
      const b = book = new Book(cv, { sound, on: { change: s => { state = s; paint(); }, zoom: paint, away: () => hide(L), table: on => { L.el.classList.toggle('table', on); }, light: () => L.el.classList.remove('on') } });
      if (import.meta.env.DEV) window.__book = b;
      await b.init();
      if (mine !== turn) return;
      const pages = b.fill(photos);
      await shown;
      await b.arrive(wall.rect('album'), async () => { L.el.classList.add('ready'); await wall.take('album', true); });
      if (mine !== turn) return;
      L.el.classList.add('table');
      await pages;
    } catch (e) { console.warn('album', e); L.el.classList.add('flat', 'table', 'ready'); L.stage.append(flat(photos)); }
    if (mine !== turn) return;
    landed = true;
    paint();
    if (document.activeElement === L.close && !next.hidden) next.focus({ preventScroll: true });
  };
  L.hurry = () => book?.hurry();
  // shut, tied up and back on its shelf
  L.onclose = async () => {
    if (book?.zoomed) { book.zoom(null); return false; }
    turn++; landed = false; prev.hidden = next.hidden = true;
    const b = book, ready = L.el.classList.contains('ready');
    if (b && ready && wall.r) {
      try { await b.leave(wall.frozen ? null : wall.rect('album')); } catch (e) { console.warn('album', e); }
      await wall.put('album', b.reduced ? 1 : 0.3);
    }
    b?.dispose(); if (book === b) book = null;
    L.el.classList.remove('ready', 'table');
    return b?.reduced ? undefined : 'faded';
  };
  L.onkey = e => { if (e.key === 'ArrowLeft') book?.go(1); if (e.key === 'ArrowRight') book?.go(-1); };
  return L;
}
/* Without WebGL the photos are still there, one under the other. */
const flat = photos => h('div', { class: 'flat-album' }, photos.length ? photos.map(p => h('figure', {}, h('img', { src: p.src, alt: '' }), h('figcaption', {}, p.caption))) : h('p', {}, fa.album.empty));
