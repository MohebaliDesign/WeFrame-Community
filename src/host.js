import '@fontsource/lalezar/index.css';
import '@fontsource-variable/estedad/index.css';
import './styles/base.css';
import './styles/layers.css';
import './styles/host.css';
import { $, h } from './lib/dom.js';
import { fa } from './copy/fa.js';

/* Behind the scenes, for the host only: takes prints down and fills the album. */
const root = $('#host'), KEY = 'wf-host';
let key = sessionStorage.getItem(KEY) || '';

async function call(method, query = '', body) {
  const r = await fetch(`${import.meta.env.BASE_URL}api/host${query}`, { method, headers: { 'x-host-key': key, ...(body && { 'content-type': 'application/json' }) }, body: body && JSON.stringify(body) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(d.error || 'server'), { status: r.status });
  return d;
}
const says = { key: 'این کلید درست نیست.', 'no-key': 'هنوز ADMIN_KEY رو توی تنظیمات Vercel نذاشتی، یا کمتر از ۱۲ حرفه.', busy: 'چند بار پشت سر هم اشتباه شد. ده دقیقه دیگه امتحان کن.', 'photo-size': 'حجم این عکس زیاده.', photo: 'این فایل عکس نیست.' };
const oops = e => says[e.message] || 'ذخیره نشد. یه بار دیگه امتحان کن.';

function login(text = '') {
  const i = h('input', { type: 'password', autocomplete: 'current-password', id: 'k', 'aria-describedby': 'ke' });
  root.replaceChildren(h('form', { class: 'panel', onsubmit: async e => { e.preventDefault(); key = i.value.trim(); await open(); } },
    h('h1', {}, 'پشت صحنه‌ی دیوار'), h('div', { class: 'field' }, h('label', { for: 'k' }, 'کلید میزبان'), i, h('p', { class: 'err', id: 'ke', role: 'alert' }, text)), h('button', { class: 'btn' }, 'بیا تو')));
  i.focus();
}

/* 1600 px is plenty for an album page, and drawing it again drops the place and date hidden in the file. */
async function shrink(f) {
  const img = await createImageBitmap(f, { imageOrientation: 'from-image' }), k = Math.min(1, 1600 / Math.max(img.width, img.height)), c = h('canvas', { width: Math.round(img.width * k), height: Math.round(img.height * k) });
  c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
  const w = c.toDataURL('image/webp', 0.82);
  return w.startsWith('data:image/webp') ? w : c.toDataURL('image/jpeg', 0.84);
}

async function open(note = '') {
  let d;
  try { d = await call('GET'); } catch (e) { sessionStorage.removeItem(KEY); login(key ? oops(e) : ''); return; }
  sessionStorage.setItem(KEY, key);
  const say = h('p', { role: 'status', class: 'note' }, note);
  const act = fn => async e => { const b = e.currentTarget; b.disabled = true; try { await fn(); } catch (x) { say.textContent = oops(x); b.disabled = false; } };
  // two presses instead of a browser dialog
  const sure = (label, fn) => { const b = h('button', { class: 'link' }, label); b.addEventListener('click', e => { if (b.dataset.sure) return act(fn)(e); b.dataset.sure = 1; b.textContent = 'مطمئنی؟ دوباره بزن'; setTimeout(() => { delete b.dataset.sure; b.textContent = label; }, 4000); }); return b; };
  const file = h('input', { type: 'file', accept: 'image/*', multiple: true, class: 'sr', id: 'f', onchange: async () => {
    let n = 0;
    try { for (const f of file.files) { say.textContent = `داریم می‌چسبونیم… ${fa.digits(++n)}`; await call('POST', '', { photo: await shrink(f), caption: '' }); } await open('چسبوندیم. حالا زیر هر کدوم یه جمله بنویس.'); } catch (e) { say.textContent = oops(e); }
  } });
  root.replaceChildren(h('div', { class: 'panel' },
    h('h1', {}, 'پشت صحنه‌ی دیوار'), say,
    h('section', {}, h('h2', {}, 'آلبوم دورهمی‌ها'), h('p', { class: 'help' }, 'عکس‌ها به همین ترتیب توی آلبوم می‌رن. زیر هر کدوم یه جمله‌ی کوتاه بنویس.'),
      h('ul', { class: 'shots' }, d.album.map(a => {
        const i = h('input', { type: 'text', value: a.caption, maxlength: '120', placeholder: 'کی بود، کجا بود، چی شد؟', 'aria-label': 'نوشته‌ی زیر عکس' });
        return h('li', {}, h('img', { src: a.src, alt: '' }), h('div', {}, i, h('div', { class: 'row' },
          h('button', { class: 'btn paper', onclick: act(async () => { await call('PATCH', `?id=${a.id}`, { caption: i.value }); await open('ذخیره شد.'); }) }, 'ذخیره کن'),
          h('button', { class: 'chip', 'aria-pressed': String(a.sign), onclick: act(async () => { await call('PATCH', `?id=${a.id}`, { sign: !a.sign }); await open(); }) }, 'پشت قاب وی‌فریم'),
          sure('بردارش', async () => { await call('DELETE', `?what=shot&id=${a.id}`); await open('برش داشتیم.'); }))));
      })), file, h('label', { for: 'f', class: 'btn', tabindex: '0', onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); file.click(); } } }, 'عکس اضافه کن')),
    h('section', {}, h('h2', {}, `آدم‌های روی دیوار (${fa.digits(d.guests.length)})`),
      h('ul', { class: 'folk' }, d.guests.map(g => h('li', {}, h('img', { src: g.photo, alt: '' }), h('div', {}, h('b', {}, `${g.first} ${g.last}`), h('small', {}, g.newcomer ? 'اولین بارشه. حواست بهش باشه.' : g.words.join('، '))), sure('از دیوار بردار', async () => { await call('DELETE', `?what=guest&id=${g.id}`); await open('برش داشتیم.'); })))))));
}
key ? open() : login();
