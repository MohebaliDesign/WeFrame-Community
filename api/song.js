import { route, brake } from '../server/http.js';
import { lookSong } from '../server/song.js';
import { Refused } from '../server/validate.js';

export default route({
  GET: async req => {
    brake(req, 'song', 30);
    const s = await lookSong(String(req.query.url || '')).catch(() => null);
    if (!s) throw new Refused('song', 404);
    return { title: s.title, cover: s.cover };
  },
});
