import { $, h, icon, wait, CROSS } from './dom.js';
import { fa } from '../copy/fa.js';

/* One thing is open at a time. Focus moves in, Escape or the dark around it closes, focus goes back. */
let open = null;
export const current = () => open;

export function layer(id, label) {
  const close = h('button', { class: 'round close', 'aria-label': fa.wall.close }, icon(CROSS));
  const stage = h('div', { class: 'stage' });
  const el = h('div', { id, class: 'layer', role: 'dialog', 'aria-modal': 'true', 'aria-label': label, hidden: true }, stage, close);
  const L = { el, stage, close, onclose: null, onkey: null };
  close.addEventListener('click', () => hide(L));
  el.addEventListener('pointerdown', e => { L.away = e.target === el || e.target === stage; });
  // `held`: a tap beside it must not close it, because something is half done
  el.addEventListener('click', e => { if (L.away && !L.held && (e.target === el || e.target === stage)) hide(L); });
  $('#layers').append(el);
  return L;
}

/** `now` gets the focus before anything is waited for: a phone opens its keyboard only inside the tap itself. */
export async function show(L, { focus, now } = {}) {
  if (open) await hide(open);
  L.from = document.activeElement;
  open = L;
  L.el.hidden = false;
  L.el.scrollTop = 0;
  now?.focus({ preventScroll: true });
  $('#app').inert = true;
  document.documentElement.classList.add('lock');
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  L.el.classList.add('on');
  if (!now) (focus || L.close).focus({ preventScroll: true });
}

export function hide(L = open) {
  if (!L || open !== L) return Promise.resolve();
  // asked again while something is still on its way back to its place: it only goes faster
  if (L.closing) { L.hurry?.(); return L.closing; }
  return (L.closing = away(L).finally(() => { L.closing = null; }));
}
async function away(L) {
  // a layer can refuse to close (false), or finish something first; 'faded' means that its dark is gone already
  const last = await L.onclose?.();
  if (last === false) return;
  L.el.classList.remove('on');
  if (last !== 'faded') await wait(280);
  L.el.hidden = true;
  open = null;
  $('#app').inert = false;
  document.documentElement.classList.remove('lock');
  L.from?.focus?.({ preventScroll: true });
}

addEventListener('keydown', e => {
  if (!open) return;
  if (e.key === 'Escape') { e.preventDefault(); hide(); return; }
  open.onkey?.(e);
  if (e.key !== 'Tab') return;
  const all = [...open.el.querySelectorAll('a[href], button:not(:disabled), input, textarea, select, iframe, [tabindex="0"]')].filter(x => x.offsetParent);
  const first = all[0], last = all[all.length - 1];
  if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
  else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
});
