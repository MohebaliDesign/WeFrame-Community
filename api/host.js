import { route, brake, same } from '../server/http.js';
import { host, readWall } from '../server/wall.js';
import { Refused } from '../server/validate.js';

/* The host's page. The key is ADMIN_KEY from the project settings, at least 12 characters. */
const only = fn => async req => {
  brake(req, 'host', 60);
  const key = process.env.ADMIN_KEY || '', sent = req.headers['x-host-key'] || '';
  if (key.length < 12) throw new Refused('no-key', 503);
  if (!same(key, sent)) { brake(req, 'host-wrong', 8, 600_000); throw new Refused('key', 403); }
  return fn(req);
};
const id = req => { const v = String(req.query.id || ''); if (!/^[0-9a-f-]{36}$/.test(v)) throw new Refused('gone', 404); return v; };

export default route({
  GET: only(() => readWall()),
  POST: only(req => host.addShot(req.body || {})),
  PATCH: only(req => host.editShot(id(req), req.body || {})),
  DELETE: only(req => (req.query.what === 'guest' ? host.removeGuest(id(req)) : host.removeShot(id(req)))),
});
