/* How the page talks to the server. In the design preview (VITE_DEMO=1) the same calls stay in the browser. */
const BASE = import.meta.env.BASE_URL;

export class ApiError extends Error { constructor(code, status) { super(code); this.code = code; this.status = status; } }

async function call(path, { method = 'GET', body, token } = {}) {
  let r;
  try {
    r = await fetch(`${BASE}api/${path}`, { method, headers: { ...(body && { 'content-type': 'application/json' }), ...(token && { 'x-edit-token': token }) }, body: body && JSON.stringify(body) });
  } catch { throw new ApiError('offline', 0); }
  const d = await r.json().catch(() => ({}));
  if (!r.ok) throw new ApiError(d.error || 'server', r.status);
  return d;
}

const live = {
  wall: () => call('wall'),
  add: guest => call('guests', { method: 'POST', body: guest }),
  mine: (id, token) => call(`guests?id=${encodeURIComponent(id)}`, { token }),
  edit: (id, token, guest) => call(`guests?id=${encodeURIComponent(id)}`, { method: 'PATCH', token, body: guest }),
  remove: (id, token) => call(`guests?id=${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  song: url => call(`song?url=${encodeURIComponent(url)}`),
};

export const DEMO = import.meta.env.VITE_DEMO === '1';
export const api = DEMO ? (await import('./demo-api.js')).demoApi : live;

/* Which print is mine: kept in this browser, and in the personal link. */
const KEY = 'wf-mine';
export const mine = {
  get() {
    const m = /^#me=([\w-]+)\.([\w-]+)$/.exec(location.hash);
    if (m) { this.set({ id: m[1], token: m[2] }); history.replaceState(null, '', location.pathname + location.search); }
    try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
  },
  set(v) { try { v ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* private window */ } },
  link: m => `${location.origin}${location.pathname}#me=${m.id}.${m.token}`,
};

/* How often each print was moved, on this screen only. */
export const moves = {
  all() { try { return JSON.parse(localStorage.getItem('wf-moves')) || {}; } catch { return {}; } },
  save(id, n) { try { localStorage.setItem('wf-moves', JSON.stringify({ ...this.all(), [id]: Math.min(n, 12) })); } catch { /* private window */ } },
};
