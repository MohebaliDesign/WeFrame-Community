import { randomBytes, randomUUID } from 'node:crypto';
import { getStore } from './store.js';
import { cleanGuest, cleanPhoto, sniff, line, Refused } from './validate.js';
import { lookSong, fetchCover } from './song.js';
import { hash, same } from './http.js';

const MAX = +process.env.MAX_GUESTS || 80;
const MIME = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
const file = n => (n ? `/api/media?f=${n}` : null);
const seed = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
export const FILE = /^[a-z]+-[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** What visitors see. The key of a print never leaves the server, and who comes for the first time is for the host only. */
const open = r => ({
  id: r.id, rev: Date.parse(r.updated_at || r.created_at), seed: seed(r.id), first: r.first, last: r.last, words: r.words, opener: r.opener, bio: r.bio, city: r.city, weekend: r.weekend, likes: r.likes, link: r.link,
  tone: r.tone, tape: r.tape, photo: file(r.photo), song: r.song ? { url: r.song, title: r.song_title || 'یه آهنگ از اسپاتیفای', cover: file(r.song_cover) } : null,
});
const shot = r => ({ id: r.id, src: file(r.photo), caption: r.caption, sign: !!r.sign });

async function keep(kind, data) {
  const { bytes, type } = cleanPhoto(data), name = `${kind}-${randomUUID()}.${type}`;
  await getStore().putFile(name, bytes, MIME[type]);
  return name;
}
/* A song that cannot be looked up is still kept: the link works without its cover. */
async function songOf(url) {
  if (!url) return { song: '', song_title: '', song_cover: null };
  const out = { song: url, song_title: '', song_cover: null };
  try {
    const s = await lookSong(url);
    if (s) {
      out.song_title = s.title;
      const b = s.cover && (await fetchCover(s.cover)), type = b && sniff(b);
      if (type) { const name = `cover-${randomUUID()}.${type}`; await getStore().putFile(name, b, MIME[type]); out.song_cover = name; }
    }
  } catch (e) { console.warn('song', e.message); }
  return out;
}

export async function readWall() {
  const s = getStore(), [g, a] = await Promise.all([s.guests(), s.album()]);
  return { guests: g.map(open), album: a.map(shot) };
}
export async function addGuest(body) {
  // a field people never see: only scripts fill it
  if (body?.website) throw new Refused('body');
  const s = getStore(), g = cleanGuest(body);
  if ((await s.guests()).length >= MAX) throw new Refused('full', 409);
  const photo = await keep('guest', body.photo), token = randomBytes(24).toString('base64url');
  const row = await s.addGuest({ ...g, ...(await songOf(g.song)), photo, token_hash: hash(token) });
  return { id: row.id, token, guest: open(row) };
}
async function own(id, token) {
  if (!/^[0-9a-f-]{36}$/.test(id || '')) throw new Refused('gone', 404);
  const r = await getStore().guest(id);
  if (!r) throw new Refused('gone', 404);
  if (!token || !same(hash(token), r.token_hash)) throw new Refused('key', 403);
  return r;
}
export async function readMine(id, token) {
  const r = await own(id, token), o = open(r);
  return { guest: { ...o, song: r.song, newcomer: r.newcomer ?? null }, song: o.song };
}
export async function editGuest(id, token, body) {
  const s = getStore(), old = await own(id, token), g = cleanGuest(body), row = { ...g, updated_at: new Date().toISOString() }, drop = [];
  if (body.photo) { row.photo = await keep('guest', body.photo); drop.push(old.photo); }
  if (g.song !== old.song || (g.song && !old.song_cover)) { Object.assign(row, await songOf(g.song)); drop.push(old.song_cover); }
  const r = await s.editGuest(id, row);
  await s.dropFiles(drop);
  return { id, guest: open(r) };
}
async function takeDown(r) { const s = getStore(); await s.dropGuest(r.id); await s.dropFiles([r.photo, r.song_cover]); return {}; }
export const removeGuest = async (id, token) => takeDown(await own(id, token));

/* ---- For the host only ---- */
export const host = {
  async read() { const [w, all] = await Promise.all([readWall(), getStore().guests()]), first = new Set(all.filter(r => r.newcomer).map(r => r.id)); return { ...w, guests: w.guests.map(g => ({ ...g, newcomer: first.has(g.id) })) }; },
  async removeGuest(id) { const r = await getStore().guest(id); return r ? takeDown(r) : {}; },
  async addShot(b) {
    const s = getStore(), all = await s.album(), row = await s.addShot({ photo: await keep('album', b.photo), caption: line(b.caption, 120), place: all.length ? all[all.length - 1].place + 1 : 1, sign: false });
    return shot(row);
  },
  async editShot(id, b) {
    const s = getStore();
    if (b.sign) await s.clearSign();
    return shot(await s.editShot(id, { ...(b.caption !== undefined && { caption: line(b.caption, 120) }), ...(b.sign !== undefined && { sign: !!b.sign }) }));
  },
  async removeShot(id) { const s = getStore(), r = (await s.album()).find(a => a.id === id); if (r) { await s.dropShot(id); await s.dropFiles([r.photo]); } return {}; },
};
export { MIME };
