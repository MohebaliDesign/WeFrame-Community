import { size } from './demo-size.js';
import { demoGuests, demoAlbum } from './demo.js';

/* The preview keeps everything in this browser. ?n=1, 15 or 40 shows a small, normal and full wall. */
const n = size;
const read = () => { try { return JSON.parse(localStorage.getItem('wf-demo')) || []; } catch { return []; } };
const write = v => { try { localStorage.setItem('wf-demo', JSON.stringify(v)); } catch { /* too big or private: lives until reload */ } mem = v; };
let mem = null;
const own = () => mem || (mem = read());
const seedOf = id => [...id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 997, 7);
const shape = (g, id) => ({ ...g, id, seed: seedOf(id), rev: Date.now(), song: g.song ? { url: g.song, ...(g.songInfo || { title: 'آهنگ تو', cover: null }), demo: 'fire' } : null });

export const demoApi = {
  wall: async () => ({ guests: [...demoGuests(n), ...own().map(({ newcomer, ...g }) => g)], album: demoAlbum }),
  add: async g => { const id = 'me' + Date.now().toString(36), guest = shape(g, id); write([...own(), guest]); return { id, token: 'demo', guest }; },
  mine: async id => { const g = own().find(o => o.id === id); return { guest: { ...g, song: g?.song?.url || '' }, song: g?.song }; },
  edit: async (id, t, g) => { const old = own().find(o => o.id === id), guest = shape({ ...g, photo: g.photo || old.photo }, id); write(own().map(o => (o.id === id ? guest : o))); return { id, guest }; },
  remove: async id => { write(own().filter(o => o.id !== id)); return {}; },
  song: async () => ({ title: 'آهنگ تو', cover: import.meta.env.BASE_URL + 'demo/cover-fire.webp' }),
};
