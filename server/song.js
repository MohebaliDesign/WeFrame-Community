import { trackId } from '../shared/limits.js';

/* Title and cover of a Spotify track, from their public oEmbed address (no key needed).
   https://developer.spotify.com/documentation/embeds/reference/oembed */
const COVER = /(^|\.)(scdn\.co|spotifycdn\.com)$/;
const soon = ms => ({ signal: AbortSignal.timeout(ms), redirect: 'error' });

export async function lookSong(url) {
  const id = trackId(url);
  if (!id) return null;
  const link = `https://open.spotify.com/track/${id}`;
  const r = await fetch(`https://open.spotify.com/oembed?url=${encodeURIComponent(link)}`, soon(6000));
  if (!r.ok) return null;
  const d = await r.json();
  let cover = null;
  try { const u = new URL(d.thumbnail_url); if (u.protocol === 'https:' && COVER.test(u.hostname)) cover = u.href; } catch { /* a song without a cover */ }
  return { id, url: link, title: String(d.title || '').slice(0, 160), cover };
}

/** The cover is copied once, so opening a profile never waits for Spotify. */
export async function fetchCover(url) {
  const u = new URL(url);
  if (u.protocol !== 'https:' || !COVER.test(u.hostname)) return null;
  const r = await fetch(u, soon(6000));
  if (!r.ok || +r.headers.get('content-length') > 1_500_000) return null;
  const b = Buffer.from(await r.arrayBuffer());
  return b.length > 1_500_000 ? null : b;
}
