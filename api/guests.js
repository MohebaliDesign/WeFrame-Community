import { route, brake } from '../server/http.js';
import { addGuest, readMine, editGuest, removeGuest } from '../server/wall.js';

const key = req => [String(req.query.id || ''), String(req.headers['x-edit-token'] || '')];

export default route({
  POST: req => { brake(req, 'add', 6); return addGuest(req.body); },
  GET: req => { brake(req, 'mine', 40); return readMine(...key(req)); },
  PATCH: req => { brake(req, 'edit', 12); return editGuest(...key(req), req.body); },
  DELETE: req => { brake(req, 'edit', 12); return removeGuest(...key(req)); },
});
