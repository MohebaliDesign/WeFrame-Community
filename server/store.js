import { createClient } from '@supabase/supabase-js';

/* Where guests, album and pictures are kept. Two tables and one private bucket in Supabase (see supabase/schema.sql).
   Rows go in and out as they are; everything a visitor may see is chosen in wall.js. */
const BUCKET = 'photos';

export function supabaseStore(url, key) {
  const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const ok = ({ data, error }) => { if (error) throw new Error(`supabase: ${error.message}`); return data; };
  return {
    guests: async () => ok(await db.from('guests').select('*').order('created_at', { ascending: true }).limit(200)),
    guest: async id => ok(await db.from('guests').select('*').eq('id', id).maybeSingle()),
    addGuest: async row => ok(await db.from('guests').insert(row).select().single()),
    editGuest: async (id, row) => ok(await db.from('guests').update(row).eq('id', id).select().single()),
    dropGuest: async id => ok(await db.from('guests').delete().eq('id', id)),
    album: async () => ok(await db.from('album').select('*').order('place', { ascending: true }).order('created_at', { ascending: true }).limit(200)),
    addShot: async row => ok(await db.from('album').insert(row).select().single()),
    editShot: async (id, row) => ok(await db.from('album').update(row).eq('id', id).select().single()),
    clearSign: async () => ok(await db.from('album').update({ sign: false }).eq('sign', true)),
    dropShot: async id => ok(await db.from('album').delete().eq('id', id)),
    putFile: async (name, bytes, type) => { ok(await db.storage.from(BUCKET).upload(name, bytes, { contentType: type, cacheControl: '31536000', upsert: false })); },
    getFile: async name => { const { data, error } = await db.storage.from(BUCKET).download(name); return error ? null : Buffer.from(await data.arrayBuffer()); },
    dropFiles: async names => { const n = names.filter(Boolean); if (n.length) await db.storage.from(BUCKET).remove(n); },
    ping: async () => { ok(await db.from('guests').select('id').limit(1)); },
  };
}

let store;
export function getStore() {
  if (store) return store;
  const { SUPABASE_URL: url, SUPABASE_SERVICE_ROLE_KEY: key } = process.env;
  if (!url || !key) throw new Error('SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are not set');
  return (store = supabaseStore(url, key));
}
export const useStore = s => { store = s; };
