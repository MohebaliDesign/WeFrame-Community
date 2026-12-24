import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'node:http';
import { handle } from '../server/dev.js';
import { useStore } from '../server/store.js';
import { fileStore } from '../server/file-store.js';

/* The real API files, over real HTTP, with a folder in place of Supabase. */
const root = new URL('..', import.meta.url).pathname, KEY = 'a-long-host-key';
const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
let dir, server, base, ip = 1;
const guest = o => ({ first: 'نیلوفر', last: 'آذری', words: ['رکاب‌زن', 'گم‌شو', 'شکمو'], weekend: ['کوه'], opener: 'ازم بپرس کدوم قله رو نصفه ول کردم.', photo: PNG, ...o });
const call = async (path, { method = 'GET', body, headers = {}, raw } = {}) => {
  const r = await fetch(`${base}/${path}`, { method, headers: { 'x-real-ip': String(ip), 'content-type': 'application/json', ...headers }, body: raw ?? (body && JSON.stringify(body)) });
  return { status: r.status, headers: r.headers, body: r.headers.get('content-type')?.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
};
const add = o => { ip++; return call('guests', { method: 'POST', body: guest(o) }); };

const realFetch = globalThis.fetch;
before(async () => {
  dir = await mkdtemp(join(tmpdir(), 'wall-'));
  useStore(fileStore(dir));
  process.env.ADMIN_KEY = KEY;
  server = createServer((q, s) => { q.url = q.url.replace(/^\/api/, ''); handle(q, s, () => { s.statusCode = 404; s.end(); }, root, Promise.resolve()); });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  base = `http://127.0.0.1:${server.address().port}/api`;
  // Spotify is played by a stand-in
  globalThis.fetch = async (u, o) => {
    const url = String(u);
    if (url.startsWith('https://open.spotify.com/oembed')) return url.includes('1111111111111111111111') ? new Response('no', { status: 404 }) : Response.json({ title: 'Shomal', thumbnail_url: 'https://image-cdn-ak.spotifycdn.com/image/abc' });
    if (url.startsWith('https://image-cdn-ak.spotifycdn.com')) return new Response(Buffer.from(PNG.split(',')[1], 'base64'));
    if (!url.startsWith(base)) throw new Error('unexpected call to ' + url);
    return realFetch(u, o);
  };
});
after(async () => { globalThis.fetch = realFetch; server.close(); await rm(dir, { recursive: true, force: true }); });

test('a guest hangs a print and everyone sees it, without its secrets', async () => {
  const r = await add({ bio: 'خط اول\n\n\n\nخط دوم', likes: 'چای، نقشه, گربه', song: 'https://open.spotify.com/intl-de/track/4uLU6hMCjMI75M1A2tKUQC?si=1', link: 'https://example.com/me', tape: 'teal' });
  assert.equal(r.status, 200);
  assert.ok(r.body.token.length > 20);
  const wall = await call('wall'), g = wall.body.guests.find(x => x.id === r.body.id);
  assert.deepEqual([g.first, g.tape, g.likes, g.bio], ['نیلوفر', 'teal', ['چای', 'نقشه', 'گربه'], 'خط اول\n\nخط دوم']);
  assert.equal(g.song.title, 'Shomal');
  assert.equal(g.song.url, 'https://open.spotify.com/track/4uLU6hMCjMI75M1A2tKUQC');
  assert.ok(!JSON.stringify(wall.body).includes('token'));
  for (const src of [g.photo, g.song.cover]) { const p = await call(src.replace('/api/', '')); assert.equal(p.status, 200); assert.equal(p.headers.get('content-type'), 'image/png'); }
});
test('what is missing or wrong is refused', async () => {
  const bad = { name: { first: ' ' }, words: { words: [' '] }, weekend: { weekend: [] }, opener: { opener: '  ' }, photo: { photo: 'data:image/png;base64,AAAAAAAAAAAAAAAAAAAAAAAAAAAA' }, link: { link: 'javascript:alert(1)' }, song: { song: 'https://open.spotify.com/album/4uLU6hMCjMI75M1A2tKUQC' }, body: { website: 'spam' } };
  for (const [code, o] of Object.entries(bad)) { const r = await add(o); assert.equal(r.status, 400, code); assert.equal(r.body.error, code); }
  assert.equal((await add({ photo: 'data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=' })).status, 400);
  ip++; assert.equal((await call('guests', { method: 'POST', raw: '{oops' })).status, 400);
});
test('one word and one pastime are enough, and more than three are cut', async () => {
  const one = await add({ words: ['شکمو'], weekend: ['کتاب'] }), many = await add({ words: ['یک', 'دو', 'سه', 'چهار'] });
  assert.deepEqual([one.status, one.body.guest.words, many.body.guest.words], [200, ['شکمو'], ['یک', 'دو', 'سه']]);
});
test('a song Spotify does not know is kept, only without its cover', async () => {
  const r = await add({ song: 'https://open.spotify.com/track/1111111111111111111111' });
  assert.equal(r.status, 200);
  assert.equal(r.body.guest.song.cover, null);
});
test('only the personal link can change or remove a print, and its files go with it', async () => {
  const { body: { id, token } } = await add(), files = () => readdir(join(dir, 'files')), n = (await files()).length;
  const h = { 'x-edit-token': token };
  assert.equal((await call(`guests?id=${id}`)).status, 403);
  assert.equal((await call(`guests?id=${id}`, { method: 'DELETE', headers: { 'x-edit-token': 'guess' } })).status, 403);
  assert.equal((await call(`guests?id=${id}`, { headers: h })).body.guest.first, 'نیلوفر');
  const e = await call(`guests?id=${id}`, { method: 'PATCH', headers: h, body: guest({ first: 'ترانه', photo: undefined }) });
  assert.equal(e.body.guest.first, 'ترانه');
  assert.equal((await files()).length, n);
  assert.equal((await call(`guests?id=${id}`, { method: 'DELETE', headers: h })).status, 200);
  assert.equal((await files()).length, n - 1);
  assert.equal((await call(`guests?id=${id}`, { headers: h })).status, 404);
});
test('who comes for the first time is told to the host and the guest, never to the wall', async () => {
  const { body: { id, token, guest: shown } } = await add({ newcomer: true }), h = { 'x-edit-token': token };
  assert.ok(!('newcomer' in shown));
  const e = await call(`guests?id=${id}`, { method: 'PATCH', headers: h, body: guest({ newcomer: true, photo: undefined }) });
  assert.ok(!('newcomer' in e.body.guest));
  assert.ok(!JSON.stringify((await call('wall')).body).includes('newcomer'));
  assert.equal((await call(`guests?id=${id}`, { headers: h })).body.guest.newcomer, true);
  ip++; assert.equal((await call('host', { headers: { 'x-host-key': KEY } })).body.guests.find(g => g.id === id).newcomer, true);
});
test('the host fills the album and takes prints down, nobody else can', async () => {
  const h = { 'x-host-key': KEY }; ip++;
  assert.equal((await call('host', { headers: { 'x-host-key': 'nope' } })).status, 403);
  const a = await call('host', { method: 'POST', headers: h, body: { photo: PNG, caption: 'اولین دورهمی' } });
  await call(`host?id=${a.body.id}`, { method: 'PATCH', headers: h, body: { sign: true } });
  const w = (await call('wall')).body;
  assert.deepEqual([w.album.length, w.album[0].caption, w.album[0].sign], [1, 'اولین دورهمی', true]);
  const { body: { id } } = await add(); ip++;
  await call(`host?what=guest&id=${id}`, { method: 'DELETE', headers: h });
  assert.ok(!(await call('wall')).body.guests.some(g => g.id === id));
});
test('pictures are served by name only, and scripts are slowed down', async () => {
  assert.equal((await call('media?f=../db.json')).status, 404);
  ip++; const codes = [];
  for (let i = 0; i < 8; i++) codes.push((await call('guests', { method: 'POST', body: guest() })).status);
  assert.deepEqual(codes, [200, 200, 200, 200, 200, 200, 429, 429]);
});
