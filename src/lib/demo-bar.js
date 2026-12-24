import { h, $, wait } from './dom.js';
import { size, resize } from './demo-size.js';

/* Only in the design preview: switches between a small, a normal and a full wall, and overloads a string on request. */
export function demoBar(wall) {
  const snap = async () => {
    const r = wall.ropes[Math.min(1, wall.ropes.length - 1)];
    if (r.torn) return;
    scrollTo({ top: Math.max(0, -r.a[1] * wall.unit - innerHeight * 0.3), behavior: 'smooth' });
    const from = wall.prints.filter(p => p.rope && p.rope !== r && !p.busy);
    for (let i = 0; r.load < r.cap + 2 && i < from.length; i++) { from[i].travel(r); await wait(1150); }
    r.strain();
  };
  $('#app').append(h('div', { id: 'demo' }, h('span', {}, 'نمونه با'), [1, 15, 40].map(n => h('button', { 'aria-pressed': String(n === size), onclick: () => resize(n) }, `${String(n).replace(/\d/g, d => '۰۱۲۳۴۵۶۷۸۹'[d])} نفر`)), h('button', { onclick: snap }, 'نخ رو پاره کن'),
    h('small', { dir: 'ltr' }, 'Demo faces are AI-made: NVIDIA StyleGAN, CC BY-NC 4.0')));
}
