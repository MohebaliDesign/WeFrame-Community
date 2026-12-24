/* One list of limits for the form and the server, so they can never disagree. */
export const LIMITS = { first: 24, last: 28, word: 16, opener: 140, bio: 900, city: 30, like: 28, likes: 8, weekend: 24, weekends: 3, half: 120, link: 300, song: 300, photo: 1_600_000 };
export const TONES = ['color', 'bw', 'sepia'];
export const TAPES = ['cream', 'red', 'yellow', 'teal', 'smoke', 'black'];

export const trackId = url => /^https:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(?:embed\/)?track\/([A-Za-z0-9]{22})(?:[/?#]|$)/.exec(String(url || '').trim())?.[1] || null;
export const webLink = url => { try { const u = new URL(String(url).trim()); return (u.protocol === 'https:' || u.protocol === 'http:') && u.hostname.includes('.') && !u.username ? u.href : null; } catch { return null; } };
export const splitLikes = s => (Array.isArray(s) ? s : String(s || '').split(/[،,\n]/)).map(x => String(x).trim()).filter(Boolean);
