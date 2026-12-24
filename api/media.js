import { route } from '../server/http.js';
import { getStore } from '../server/store.js';
import { FILE, MIME } from '../server/wall.js';
import { Refused } from '../server/validate.js';

/* Pictures live in a private bucket and are handed out here. Names are random and never reused, so they are cached for good. */
export default route({
  GET: async (req, res) => {
    const f = String(req.query.f || '');
    const bytes = FILE.test(f) ? await getStore().getFile(f) : null;
    if (!bytes) throw new Refused('gone', 404);
    res.setHeader('content-type', MIME[f.split('.').pop()]);
    res.setHeader('cache-control', 'public, max-age=86400, s-maxage=31536000, immutable');
    res.setHeader('content-security-policy', "default-src 'none'");
    res.status(200).end(bytes);
  },
});
