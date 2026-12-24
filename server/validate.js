import { LIMITS, TONES, TAPES, trackId, webLink, splitLikes } from '../shared/limits.js';

/* One line: no control characters, no invisible direction tricks (the half-space of Persian stays). */
const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f\u2028-\u202e\u2066-\u2069\ufeff]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const block = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u2028-\u202e\u2066-\u2069\ufeff]/g, ' ').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
export class Refused extends Error { constructor(code, status = 400) { super(code); this.code = code; this.status = status; } }

export function cleanGuest(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b)) throw new Refused('body');
  const g = {
    first: line(b.first, LIMITS.first), last: line(b.last, LIMITS.last),
    words: (Array.isArray(b.words) ? b.words : []).slice(0, 3).map(w => line(w, LIMITS.word)).filter(Boolean),
    opener: line(b.opener, LIMITS.opener), bio: block(b.bio, LIMITS.bio), city: line(b.city, LIMITS.city),
    weekend: (Array.isArray(b.weekend) ? b.weekend : []).slice(0, LIMITS.weekends).map(w => line(w, LIMITS.weekend)).filter(Boolean),
    likes: splitLikes(b.likes).slice(0, LIMITS.likes).map(w => line(w, LIMITS.like)),
    link: b.link ? webLink(b.link) : '', song: '',
    tone: TONES.includes(b.tone) ? b.tone : 'color', tape: TAPES.includes(b.tape) ? b.tape : 'cream',
    newcomer: typeof b.newcomer === 'boolean' ? b.newcomer : null,
  };
  if (!g.first || !g.last) throw new Refused('name');
  // one answer to each question is enough, three at most
  if (!g.words.length) throw new Refused('words');
  if (!g.weekend.length) throw new Refused('weekend');
  if (!g.opener) throw new Refused('opener');
  if (g.link === null || g.link.length > LIMITS.link) throw new Refused('link');
  if (b.song) { const id = trackId(b.song); if (!id) throw new Refused('song'); g.song = `https://open.spotify.com/track/${id}`; }
  return g;
}

/** data URL → bytes. What the file really is counts, not what it says it is. */
export function cleanPhoto(data, max = LIMITS.photo) {
  const m = /^data:image\/(?:webp|jpeg|png);base64,([A-Za-z0-9+/]+=*)$/.exec(typeof data === 'string' ? data : '');
  if (!m) throw new Refused('photo');
  if (m[1].length > max * 1.37) throw new Refused('photo-size', 413);
  const bytes = Buffer.from(m[1], 'base64'), type = sniff(bytes);
  if (!type) throw new Refused('photo');
  return { bytes, type };
}
export function sniff(b) {
  if (b.length < 16) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'jpg';
  if (b.readUInt32BE(0) === 0x89504e47) return 'png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'webp';
  return null;
}
export { line };
