import { loadEnv } from 'vite';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/* `npm run dev` serves /api by itself. Without Supabase keys everything is kept in the .data folder. */
export function devApi() {
  return {
    name: 'dev-api',
    configureServer(server) {
      const { root, mode } = server.config;
      for (const [k, v] of Object.entries(loadEnv(mode, root, ''))) process.env[k] ??= v;
      const ready = (async () => {
        if (process.env.SUPABASE_URL) return;
        process.env.ADMIN_KEY ||= 'local-host-key';
        // By full path: Vite bundles its config, and a relative import would give this plugin its own copy of the store.
        const load = f => import(pathToFileURL(join(root, 'server', f)).href);
        const [{ useStore }, { fileStore }] = await Promise.all([load('store.js'), load('file-store.js')]);
        useStore(fileStore(join(root, '.data')));
        server.config.logger.info(`  wall data: ${join(root, '.data')}   host key: ${process.env.ADMIN_KEY}`);
      })();
      server.middlewares.use('/api', (req, res, next) => handle(req, res, next, root, ready));
    },
  };
}

export async function handle(req, res, next, root, ready) {
  const url = new URL(req.url, 'http://local'), name = url.pathname.slice(1).split('/')[0], file = join(root, 'api', `${name}.js`);
  if (!/^[a-z]+$/.test(name) || !existsSync(file)) return next();
  await ready;
  const parts = [];
  for await (const c of req) parts.push(c);
  req.query = Object.fromEntries(url.searchParams);
  try { req.body = parts.length ? JSON.parse(Buffer.concat(parts).toString('utf8')) : undefined; } catch { res.statusCode = 400; return res.end('{"error":"body"}'); }
  res.status = c => { res.statusCode = c; return res; };
  res.json = o => { res.setHeader('content-type', 'application/json; charset=utf-8'); res.end(JSON.stringify(o)); return res; };
  await (await import(pathToFileURL(file).href)).default(req, res);
}
