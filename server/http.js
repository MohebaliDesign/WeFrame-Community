import { createHash, timingSafeEqual } from 'node:crypto';
import { Refused } from './validate.js';

export const hash = s => createHash('sha256').update(String(s)).digest('hex');
export const same = (a, b) => { const x = Buffer.from(hash(a)), y = Buffer.from(hash(b)); return timingSafeEqual(x, y); };

/** Wraps a handler: one place for methods, errors and headers. */
export const route = methods => async (req, res) => {
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  const fn = methods[req.method];
  if (!fn) { res.setHeader('allow', Object.keys(methods).join(', ')); return res.status(405).json({ error: 'method' }); }
  try {
    const out = await fn(req, res);
    if (!res.writableEnded) res.status(200).json(out ?? {});
  } catch (e) {
    if (e instanceof Refused) return res.status(e.status).json({ error: e.code });
    console.error(e);
    res.status(500).json({ error: 'server' });
  }
};

/* A gentle brake against scripts. Each server instance counts for itself, which is enough for a party of forty. */
const seen = new Map();
export function brake(req, name, max, ms = 60_000) {
  const ip = String(req.headers['x-real-ip'] || req.headers['x-forwarded-for'] || 'local').split(',')[0].trim(), key = `${name}:${ip}`, now = Date.now();
  const list = (seen.get(key) || []).filter(t => now - t < ms);
  if (list.length >= max) throw new Refused('busy', 429);
  list.push(now); seen.set(key, list);
  if (seen.size > 2000) for (const [k, v] of seen) if (now - v[v.length - 1] > ms) seen.delete(k);
}
