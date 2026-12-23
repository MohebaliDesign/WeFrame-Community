import { h } from '../lib/dom.js';
import { layer, hide } from '../lib/layers.js';
import { fa } from '../copy/fa.js';

const plain = s => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\s]+/g, ' ').toLowerCase();
const SIZE = 168;

/* Everyone as a drawer of index cards: the quick way through forty prints, and the way in for a keyboard or a screen reader. */
export function buildPeople(open) {
  const t = fa.people, L = layer('people', t.title);
  const q = h('input', { type: 'search', placeholder: t.search, 'aria-label': t.search, autocomplete: 'off', oninput: () => paint() });
  const count = h('small'), tabs = h('div', { class: 'dividers', role: 'group', 'aria-label': t.filter }), list = h('ul'), none = h('p', { class: 'none', role: 'status' });
  const order = h('div', { class: 'order', role: 'group', 'aria-label': t.order }, Object.entries(t.orders).map(([k, label]) => h('button', { 'data-k': k, onclick: () => { by = k; sort(); } }, label)));
  let all = [], pick = null, by = 'fresh';
  L.stage.append(h('div', { class: 'cards' },
    h('header', {}, h('h2', {}, t.title, count), h('div', { class: 'holder' }, q)),
    tabs, h('div', { class: 'drawer' }, order, list, none, h('img', { class: 'cut', src: `${import.meta.env.BASE_URL}tex/st-hello.webp`, alt: '' }))));
  function paint() {
    const words = plain(q.value).split(' ').filter(Boolean);
    let n = 0;
    all.forEach(o => { const on = (!pick || o.g.weekend?.includes(pick)) && words.every(w => o.text.includes(w)); o.li.hidden = !on; n += on; });
    none.textContent = n ? '' : t.none;
    count.textContent = n === all.length ? t.count(fa.digits(n)) : t.some(fa.digits(n), fa.digits(all.length));
    order.hidden = n < 2;
    [...tabs.children].forEach(c => c.setAttribute('aria-pressed', String((c.dataset.k || null) === pick)));
  }
  function sort() {
    const name = o => `${o.g.first} ${o.g.last}`, list2 = all.slice();
    if (by === 'name') list2.sort((a, b) => name(a).localeCompare(name(b), 'fa'));
    else if (by === 'city') list2.sort((a, b) => !a.g.city - !b.g.city || (a.g.city || '').localeCompare(b.g.city || '', 'fa'));
    else list2.reverse();
    list.replaceChildren(...list2.map(o => o.li));
    [...order.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === by)));
  }
  L.fill = prints => {
    all = prints.filter(p => !p.guest.empty).map(p => {
      const g = p.guest.data, img = h('canvas', { width: SIZE, height: SIZE, 'aria-hidden': 'true' }), src = p.mat.uniforms.uMap.value.image, k = src.width / 512;
      img.getContext('2d').drawImage(src, 38 * k, 42 * k, 436 * k, 436 * k, 0, 0, SIZE, SIZE);
      // a reason to say hello, already on the card
      const more = [g.city, g.weekend?.[0]].filter(Boolean).join('، ');
      const li = h('li', {}, h('button', { onclick: async () => { L.from = null; await hide(L); open(p); } }, h('i', {}, img), h('span', {}, h('b', {}, `${g.first} ${g.last}`), h('small', {}, g.words.join('، ')), more && h('em', {}, more))));
      return { g, li, text: plain([g.first, g.last, g.words, g.weekend, g.likes, g.city].flat().filter(Boolean).join(' ')) };
    });
    // only things at least two people share make a useful divider
    const shared = {};
    all.forEach(o => o.g.weekend?.forEach(w => { shared[w] = (shared[w] || 0) + 1; }));
    const top = Object.entries(shared).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([w]) => w);
    pick = null; q.value = '';
    const tab = (k, label) => h('button', { 'data-k': k || undefined, onclick: e => { pick = k; paint(); e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' }); } }, label);
    tabs.replaceChildren(tab(null, t.all), ...top.map(w => tab(w, w)));
    sort(); paint();
  };
  L.search = q;
  return L;
}
