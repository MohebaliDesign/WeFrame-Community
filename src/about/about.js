import { h } from '../lib/dom.js';
import { layer } from '../lib/layers.js';
import { drawSign } from '../wall/textures.js';
import { fa } from '../copy/fa.js';

export function buildAbout() {
  const t = fa.about, L = layer('about', t.title), slot = h('div', { class: 'sign' });
  L.stage.append(h('article', { class: 'letter' },
    slot,
    h('h2', {}, t.title),
    h('p', { class: 'lead' }, t.lead),
    t.body.map(p => h('p', {}, p)),
    h('h3', {}, t.doneTitle),
    h('ul', {}, t.done.map(d => h('li', {}, d))),
    h('h3', {}, t.nowTitle),
    h('p', {}, t.now),
    h('p', { class: 'latin', dir: 'ltr', lang: 'en' }, t.sign)));
  L.picture = photo => { const c = drawSign(photo); c.setAttribute('role', 'img'); c.setAttribute('aria-label', 'We Frame Design Community'); slot.replaceChildren(c); };
  return L;
}
