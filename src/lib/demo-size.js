/* How many made-up guests the preview shows: ?n=40 in the address, or the last button pressed in this tab. */
const KEY = 'wf-demo-size';
const saved = () => { try { return +sessionStorage.getItem(KEY); } catch { return 0; } };
export const size = Math.min(40, Math.max(1, saved() || +new URLSearchParams(location.search).get('n') || 15));
export function resize(n) {
  try { sessionStorage.setItem(KEY, n); location.reload(); } catch { location.search = `?n=${n}`; }
}
