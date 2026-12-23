import { route } from '../server/http.js';
import { getStore } from '../server/store.js';

/* Called once a day (vercel.json), because a free Supabase project goes to sleep after a quiet week. */
export default route({ GET: async () => { await getStore().ping(); return { ok: true }; } });
