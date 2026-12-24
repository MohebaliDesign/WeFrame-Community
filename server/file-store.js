import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { join, basename } from 'node:path';

/* The same store in a folder, for working on the site without any account. Never used in production. */
export function fileStore(dir) {
  const path = join(dir, 'db.json'), files = join(dir, 'files');
  const read = async () => { try { return JSON.parse(await readFile(path, 'utf8')); } catch { return { guests: [], album: [] }; } };
  let queue = Promise.resolve();
  const change = fn => (queue = queue.catch(() => {}).then(async () => { const d = await read(), r = fn(d); await mkdir(files, { recursive: true }); await writeFile(path, JSON.stringify(d, null, 1)); return r; }));
  const add = k => row => change(d => { const r = { id: randomUUID(), created_at: new Date().toISOString(), ...row }; d[k].push(r); return r; });
  const edit = k => (id, row) => change(d => Object.assign(d[k].find(r => r.id === id), row));
  const drop = k => id => change(d => { d[k] = d[k].filter(r => r.id !== id); });
  return {
    guests: async () => (await read()).guests, guest: async id => (await read()).guests.find(g => g.id === id) || null,
    addGuest: add('guests'), editGuest: edit('guests'), dropGuest: drop('guests'),
    album: async () => (await read()).album.sort((a, b) => a.place - b.place), addShot: add('album'), editShot: edit('album'), dropShot: drop('album'),
    clearSign: () => change(d => { d.album.forEach(a => { a.sign = false; }); }),
    putFile: async (name, bytes) => { await mkdir(files, { recursive: true }); await writeFile(join(files, basename(name)), bytes); },
    getFile: async name => readFile(join(files, basename(name))).catch(() => null),
    dropFiles: async names => { for (const n of names.filter(Boolean)) await rm(join(files, basename(n)), { force: true }); },
    ping: async () => {},
  };
}
