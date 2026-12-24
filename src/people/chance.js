import gsap from 'gsap';
import { h, reduced } from '../lib/dom.js';
import { fa } from '../copy/fa.js';

/* Opening a book at a random page, the way a fal is taken: a few pages run past and one person is on the slip.
   Self-contained. To drop it, delete this file and the lines with `chance` in people.js. */
export class Chance {
  constructor({ pages, turn, people }) {
    Object.assign(this, { pages, turn, people });
    this.button = h('button', { class: 'btn paper fal', onclick: () => this.take() }, fa.people.chance.take);
    this.slip = null; this.last = null; this.run = 0;
  }
  async take() {
    const list = this.people();
    if (!list.length) return;
    const run = ++this.run, fresh = list.filter(o => o !== this.last);
    this.away(true);
    this.run = run;
    this.last = (fresh.length ? fresh : list)[Math.floor(Math.random() * (fresh.length || list.length))];
    for (let i = 0; i < (reduced() ? 0 : 3); i++) { await this.turn(1); if (run !== this.run) return; }
    this.show(this.last);
  }
  show(o) {
    const t = fa.people.chance, g = o.g, img = h('canvas', { width: o.img.width, height: o.img.height, 'aria-hidden': 'true' });
    img.getContext('2d').drawImage(o.img, 0, 0);
    const see = h('button', { class: 'btn', onclick: () => o.go() }, t.see);
    this.slip = h('div', { class: 'slip', role: 'status' },
      h('p', { class: 'lab' }, t.title), h('i', {}, img), h('h3', {}, `${g.first} ${g.last}`),
      h('p', { class: 'say' }, g.opener || t.hello(g.first)),
      h('div', {}, see, h('button', { class: 'link', onclick: () => this.take() }, t.again), h('button', { class: 'link', onclick: () => { this.away(); this.button.focus(); } }, t.close)));
    this.pages.append(this.slip);
    gsap.fromTo(this.slip, { y: 26, rotation: -4, opacity: 0 }, { y: 0, rotation: -1.2, opacity: 1, duration: reduced() ? 0 : 0.42, ease: 'back.out(1.4)' });
    this.slip.scrollIntoView({ block: 'nearest' });
    see.focus({ preventScroll: true });
  }
  away(now) {
    this.run++;
    const s = this.slip;
    this.slip = null;
    if (!s) return;
    if (now || reduced()) s.remove(); else gsap.to(s, { y: 18, opacity: 0, duration: 0.16, ease: 'power2.in', onComplete: () => s.remove() });
  }
}
