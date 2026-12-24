import gsap from 'gsap';
import { h, reduced, clamp } from '../lib/dom.js';
import { layer, hide } from '../lib/layers.js';
import { fa } from '../copy/fa.js';
import { Chance } from './chance.js';

const plain = s => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\s]+/g, ' ').toLowerCase();
const SIZE = 168, ROW = 106, tex = n => `${import.meta.env.BASE_URL}tex/${n}.webp`;
/* The sticker on each index tab. A pastime without one of its own gets the star. */
const STICKER = {
  'دوچرخه‌سواری': 'bike', کوه: 'mountain', 'کافه‌گردی': 'coffee', 'بازی رومیزی': 'dice', آشپزی: 'pot', کتاب: 'book',
  'فیلم و سریال': 'tv', 'ساز زدن': 'guitar', عکاسی: 'camera', گیم: 'gamepad', 'پیاده‌روی': 'shoe', 'خواب عمیق': 'moon',
};
const wide = matchMedia('(min-width: 861px)');

/* Everyone in an old phone book, lying open: index tabs stick out at the top, two pages at a time.
   On a phone it is a single long page. Also the way in for a keyboard or a screen reader. */
export function buildPeople(open, { sound }) {
  const t = fa.people, L = layer('people', t.title);
  const q = h('input', { type: 'search', placeholder: t.search, 'aria-label': t.search, autocomplete: 'off', oninput: () => { chance.away(true); at = 0; paint(); } });
  const count = h('small', { role: 'status' }), tabs = h('div', { class: 'index', role: 'group', 'aria-label': t.filter }), none = h('p', { class: 'none' });
  const order = h('div', { class: 'order', role: 'group', 'aria-label': t.order }, Object.entries(t.orders).map(([k, label]) => h('button', { 'data-k': k, onclick: () => { by = k; sort(); at = 0; paint(1); } }, label)));
  const head = h('header'), right = h('ul'), left = h('ul');
  const prev = h('button', { class: 'corner back', onclick: () => go(-1) }, t.prev), next = h('button', { class: 'corner on', onclick: () => go(1) }, t.next);
  const noR = h('span', { class: 'folio' }), noL = h('span', { class: 'folio' });
  const R = h('section', { class: 'leaf r' }, head, none, right, h('footer', {}, prev, noR)), F = h('section', { class: 'leaf l' }, order, left, h('footer', {}, noL, next));
  const pages = h('div', { class: 'pages' }, R, F), book = h('div', { class: 'book' }, h('div', { class: 'cover' }, tabs, pages));
  let all = [], found = [], pick = null, by = 'fresh', at = 0, turning = null;
  const chance = new Chance({ sound, pages, turn: d => flip(d, 0.2), people: () => found });
  L.stage.append(h('div', { class: 'cards' }, h('div', { class: 'top' }, h('h2', {}, t.title, count), h('div', { class: 'holder' }, q), chance.button), book));

  const per = () => (wide.matches ? clamp(Math.floor((innerHeight - 352) / ROW), 3, 6) : Infinity);
  const spreads = () => Math.max(1, Math.ceil(found.length / (per() * 2)));

  /* What is on the pages now. `d` turns a page first: 1 forward, -1 back. */
  function paint(d) {
    const words = plain(q.value).split(' ').filter(Boolean);
    found = all.filter(o => (!pick || o.g.weekend?.includes(pick)) && words.every(w => o.text.includes(w)));
    if (d) flip(d); else fill();
  }
  function fill() {
    const n = per(), total = spreads();
    at = clamp(at, 0, total - 1);
    const from = wide.matches ? at * n * 2 : 0;
    right.replaceChildren(...found.slice(from, from + n).map(o => o.li));
    left.replaceChildren(...(wide.matches ? found.slice(from + n, from + n * 2).map(o => o.li) : []));
    // the rest of a page is empty lines, waiting for a name
    if (wide.matches && found.length) for (const ul of [right, left]) while (ul.children.length < n) ul.append(h('li', { class: 'blank', 'aria-hidden': 'true' }));
    pages.style.minHeight = wide.matches ? `${n * ROW + 176}px` : '';
    none.textContent = found.length ? '' : t.none;
    count.textContent = found.length === all.length ? t.count(fa.digits(all.length)) : t.some(fa.digits(found.length), fa.digits(all.length));
    order.classList.toggle('off', found.length < 2);
    head.replaceChildren(h('img', { src: tex(`st-${sticker(pick)}`), alt: '', width: 74, height: 74 }), h('div', {}, h('h3', {}, pick || t.everyone), h('p', {}, pick ? t.share(fa.digits(found.length)) : t.lead)));
    [...tabs.children].forEach(c => c.setAttribute('aria-pressed', String((c.dataset.k || null) === pick)));
    noR.textContent = fa.digits(at * 2 + 1); noL.textContent = fa.digits(at * 2 + 2);
    prev.hidden = at === 0; next.hidden = at === total - 1;
  }

  /* One page goes over the spine. Asked again meanwhile, the first one is simply down already. */
  function flip(d, time = 0.55) {
    turning?.progress(1);
    if (reduced() || L.el.hidden) { fill(); return Promise.resolve(); }
    sound.page('turn');
    const copy = el => { const c = el.cloneNode(true); c.inert = true; c.setAttribute('aria-hidden', 'true'); [...el.querySelectorAll('canvas')].forEach((v, i) => c.querySelectorAll('canvas')[i].getContext('2d').drawImage(v, 0, 0)); return c; };
    const oldR = copy(R), oldL = copy(F), H = pages.offsetHeight;
    fill();
    if (!wide.matches) {
      // a single page: the old one is lifted away over the binding
      const over = h('div', { class: 'over one' }, oldR); over.style.height = `${Math.min(H, innerHeight)}px`;
      pages.append(over);
      return new Promise(done => { turning = gsap.fromTo(over, { rotationY: 0 }, { rotationY: d > 0 ? 86 : 70, x: 0, opacity: d > 0 ? 1 : 0, duration: 0.34, ease: 'power2.in', onComplete: () => { over.remove(); turning = null; done(); } }); });
    }
    // forward in Persian: the left page goes over to the right
    const stay = d > 0 ? oldR : oldL, front = d > 0 ? oldL : oldR, back = copy(d > 0 ? R : F), dark = h('i');
    const over = h('div', { class: `over ${d > 0 ? 'fwd' : 'bwd'}` }, h('div', { class: 'side a' }, front), h('div', { class: 'side b' }, back));
    stay.classList.add('stay'); pages.append(stay, dark, over); dark.className = `dark ${d > 0 ? 'fwd' : 'bwd'}`;
    const s = d > 0 ? 1 : -1;
    return new Promise(done => {
      turning = gsap.timeline({ onComplete: () => { stay.remove(); over.remove(); dark.remove(); turning = null; done(); } })
        .fromTo(over, { rotationY: 0 }, { rotationY: 180 * s, duration: time, ease: 'power2.inOut' }, 0)
        .fromTo(over, { skewY: 0 }, { skewY: 2.2 * s, duration: time / 2, yoyo: true, repeat: 1, ease: 'sine.inOut' }, 0)
        .fromTo(dark, { opacity: 0.5 }, { opacity: 0, duration: time, ease: 'power1.in' }, 0);
    });
  }
  function go(d) { const to = clamp(at + d, 0, spreads() - 1); if (to !== at) { at = to; flip(d); } }
  function sort() {
    const name = o => `${o.g.first} ${o.g.last}`;
    if (by === 'name') all.sort((a, b) => name(a).localeCompare(name(b), 'fa'));
    else if (by === 'city') all.sort((a, b) => !a.g.city - !b.g.city || (a.g.city || '').localeCompare(b.g.city || '', 'fa'));
    else all.sort((a, b) => b.i - a.i);
    [...order.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === by)));
  }
  const sticker = k => (k ? STICKER[k] || 'star' : 'hello');

  L.fill = prints => {
    all = prints.filter(p => !p.guest.empty).map((p, i) => {
      const g = p.guest.data, img = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' }), src = p.mat.uniforms.uMap.value.image, k = src.width / 512;
      img.getContext('2d').drawImage(src, 38 * k, 42 * k, 436 * k, 436 * k, 0, 0, SIZE, SIZE);
      // a reason to say hello, already in the book
      const more = [g.city, g.weekend?.[0]].filter(Boolean).join('، ');
      const go = async () => { L.from = null; await hide(L); open(p); };
      const li = h('li', {}, h('button', { onclick: go }, h('i', {}, img), h('span', {}, h('b', {}, `${g.first} ${g.last}`), h('small', {}, g.words.join('، ')), more && h('em', {}, more))));
      return { g, li, i, go, img, text: plain([g.first, g.last, g.words, g.weekend, g.likes, g.city].flat().filter(Boolean).join(' ')) };
    });
    // only things at least two people share make a useful tab
    const shared = {};
    all.forEach(o => o.g.weekend?.forEach(w => { shared[w] = (shared[w] || 0) + 1; }));
    const top = Object.entries(shared).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([w]) => w);
    pick = null; q.value = ''; at = 0;
    const list = [null, ...top], rows = list.length > 4 ? 2 : 1; // two rows only on a phone
    const tab = (k, i) => h('button', { 'data-k': k || undefined, class: rows > 1 && i >= Math.ceil(list.length / 2) ? 'front' : '', onclick: () => {
      if (k === pick) return;
      const d = i > list.indexOf(pick) ? 1 : -1;
      chance.away(); pick = k; at = 0; paint(d);
    } }, h('img', { src: tex(`st-${sticker(k)}`), alt: '', width: 30, height: 30 }), h('span', {}, k || t.all));
    tabs.replaceChildren(...list.map(tab));
    tabs.style.setProperty('--n', rows > 1 ? Math.ceil(list.length / 2) : 4);
    book.classList.toggle('single', rows < 2);
    chance.button.hidden = all.length < 2;
    sort(); paint();
  };
  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(() => { turning?.progress(1); fill(); }, 150); });
  L.onclose = () => { chance.away(true); };
  L.onkey = e => { if (e.target === q || !wide.matches) return; if (e.key === 'ArrowLeft') go(1); if (e.key === 'ArrowRight') go(-1); };
  L.search = q;
  return L;
}
