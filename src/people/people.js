import { h } from '../lib/dom.js';
import { layer, hide } from '../lib/layers.js';
import { fa } from '../copy/fa.js';

const plain = s => s.replace(/[يى]/g, 'ی').replace(/ك/g, 'ک').replace(/[\u200c\s]+/g, ' ').toLowerCase();

/* Everyone as a list: the quick way through forty prints, and the way in for a keyboard or a screen reader. */
export function buildPeople(open) {
  const t = fa.people, L = layer('people', t.title);
  const q = h('input', { type: 'search', placeholder: t.search, 'aria-label': t.search, autocomplete: 'off', oninput: () => paint() });
  const chips = h('div', { class: 'chips' }), list = h('ul'), none = h('p', { class: 'none', role: 'status' });
  let all = [], pick = null;
  L.stage.append(h('div', { class: 'cards' }, h('h2', {}, t.title), q, chips, list, none));
  function paint() {
    const words = plain(q.value).split(' ').filter(Boolean);
    let n = 0;
    all.forEach(o => { const on = (!pick || o.g.weekend?.includes(pick)) && words.every(w => o.text.includes(w)); o.li.hidden = !on; n += on; });
    none.textContent = n ? '' : t.none;
    [...chips.children].forEach(c => c.setAttribute('aria-pressed', String((c.dataset.k || null) === pick)));
  }
  L.fill = prints => {
    all = prints.filter(p => !p.guest.empty).map(p => {
      const g = p.guest.data, img = h('canvas', { width: 96, height: 96, 'aria-hidden': 'true' }), src = p.mat.uniforms.uMap.value.image, k = src.width / 512;
      img.getContext('2d').drawImage(src, 38 * k, 42 * k, 436 * k, 436 * k, 0, 0, 96, 96);
      const li = h('li', {}, h('button', { onclick: async () => { L.from = null; await hide(L); open(p); } }, img, h('span', {}, h('b', {}, `${g.first} ${g.last}`), h('small', {}, g.words.join('، ')))));
      return { g, li, text: plain([g.first, g.last, g.words, g.weekend, g.likes, g.city].flat().filter(Boolean).join(' ')) };
    });
    // only things at least two people share make a useful filter
    const count = {};
    all.forEach(o => o.g.weekend?.forEach(w => { count[w] = (count[w] || 0) + 1; }));
    const top = Object.entries(count).filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 7).map(([w]) => w);
    pick = null; q.value = '';
    const chip = (k, label) => h('button', { class: 'chip', 'data-k': k || undefined, onclick: () => { pick = k; paint(); } }, label);
    chips.replaceChildren(...(top.length ? [chip(null, t.all), ...top.map(w => chip(w, w))] : []));
    list.replaceChildren(...all.map(o => o.li));
    paint();
  };
  L.search = q;
  return L;
}

