/* A half-finished print waits on this phone only, at the question where it was left. */
const KEY = 'wf-join';
export const blank = () => ({ step: 'name', first: '', last: '', photo: null, none: false, words: [], weekend: [], opener: '' });
export const draft = {
  get() { try { const d = JSON.parse(localStorage.getItem(KEY)); return d && d.first ? { ...blank(), ...d } : null; } catch { return null; } },
  save(v) { try { v.first ? localStorage.setItem(KEY, JSON.stringify(v)) : localStorage.removeItem(KEY); } catch { /* private window, or no room: it lives until the page is closed */ } },
  drop() { try { localStorage.removeItem(KEY); } catch { /* private window */ } },
};
