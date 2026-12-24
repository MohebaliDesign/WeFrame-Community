import { h, reduced } from '../lib/dom.js';
import { sharePicture, share, copyButton, wallAddress } from './share.js';

/* What is there right after hanging: one person to say hello to, and the picture for the group. */
export function doneCard({ t, guest, guests, print, sound, see, more, grown }) {
  const same = guest.weekend.map(k => [k, guests.filter(g => g.weekend?.includes(k))]).filter(([, w]) => w.length).sort((a, b) => a[1].length - b[1].length)[0]; // the rarest thing two people share says the most
  const [thing, who] = same ? [same[0], same[1].at(-1)] : [];
  const file = sharePicture(print).catch(e => { console.warn(e); return null; }); // ready before it is asked for: phones share only inside the tap
  const told = h('div', { role: 'status' });
  // no share sheet here: the picture itself, to be kept and sent by hand
  const byHand = f => {
    if (told.firstChild) return;
    const url = URL.createObjectURL(f);
    told.className = 'by-hand';
    told.append(h('img', { src: url, alt: t.picture, width: 1080, height: 1350 }), h('p', {}, t.byHand),
      h('a', { class: 'link', href: url, download: f.name }, t.keep), copyButton({ label: t.copy, done: t.copied, url: wallAddress(), kind: 'link' }));
    send.remove();
    grown();
    told.scrollIntoView({ block: 'nearest', behavior: reduced() ? 'auto' : 'smooth' });
  };
  const send = h('button', { class: `btn ${who ? 'paper' : ''}`, type: 'button', onclick: async () => { const f = await file; if (f && !(await share(f, t.shareText))) byHand(f); } }, t.share);
  return h('section', { class: 'note card' },
    h('h2', { tabindex: '-1' }, t.title),
    who ? h('div', { class: 'met' }, h('img', { src: who.photo, alt: '', width: 64, height: 64 }), h('p', {}, t.match(who.first, thing))) : h('p', {}, t.noMatch),
    h('div', { class: 'go' }, who && h('button', { class: 'btn', type: 'button', onclick: () => { sound.click(); see(who); } }, t.seeMatch(who.first)), send),
    told, h('button', { class: 'link', type: 'button', onclick: more }, t.more), h('p', { class: 'trust' }, t.remember));
}
