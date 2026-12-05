// The build the page names (the feedback note, the play record): the page's own `window.__build`, then a `<meta name="oarfish-build">` (the
// private preview has one, set by hand), then this file's stamp, written by `node tools/stamp_build.mjs` before a push: the commit it was
// stamped on and a "+" (the stamp's own commit comes after it: a file cannot name the commit it is in), and the date. 'dev' if never stamped.
export const BUILD = { id: '903b6be+', date: '2026-12-05' };
export function buildName() {
  try { const w = typeof window !== 'undefined' ? window.__build : null; if (w) return String(w); } catch { /* none */ }
  try { const m = typeof document !== 'undefined' ? document.querySelector('meta[name="oarfish-build"]')?.content : null; if (m) return m; } catch { /* none */ }
  return BUILD.id !== 'dev' ? `${BUILD.id} ${BUILD.date}`.trim() : null;
}
