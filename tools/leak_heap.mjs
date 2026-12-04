// What the JS heap keeps from dive to dive (tools/leak_check.mjs measures that it grows; this names what). One page, under the lock.
//   node tools/leak_heap.mjs [--from 3] [--to 9]   (GAME_ROOT=<another checkout> for the same in that copy)
// The leak check's dive (startRun(4242), 2 s played, the 2nd band entered, 1 s, died, 1 s) over and over; a heap snapshot after dive `from` and
// after dive `to` (garbage collected first); then the objects by constructor (and arrays and strings by the object that holds them, one step up),
// counted and sized in both, the largest growth first.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const FROM = +arg('--from', 3), TO = +arg('--to', 9);
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })).newPage();
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 300000 });
const cdp = await page.context().newCDPSession(page);
const ev = (fn, a) => page.evaluate(fn, a);
await ev(() => { window.__hold = true; });
const play = (secs) => ev((secs) => { const g = window.__game, none = { dir: { x: 0.2, y: 0, z: 1 }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  for (let t = 0; t < secs; t += 0.25) { g.sim(0.25, none); g.snap?.(); g.renderer.render(g.scene, g.camera); } }, secs);
async function snapshot() {
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
  const parts = []; const on = (m) => parts.push(m.chunk); cdp.on('HeapProfiler.addHeapSnapshotChunk', on);
  await cdp.send('HeapProfiler.takeHeapSnapshot', { reportProgress: false }); cdp.off('HeapProfiler.addHeapSnapshotChunk', on);
  const S = JSON.parse(parts.join('')), M = S.snapshot.meta, NF = M.node_fields.length, EF = M.edge_fields.length, types = M.node_types[0], etypes = M.edge_types[0];
  const iT = M.node_fields.indexOf('type'), iN = M.node_fields.indexOf('name'), iS = M.node_fields.indexOf('self_size'), iE = M.node_fields.indexOf('edge_count');
  const eT = M.edge_fields.indexOf('type'), eTo = M.edge_fields.indexOf('to_node'), eN = M.edge_fields.indexOf('name_or_index');
  const N = S.nodes, E = S.edges, str = S.strings, count = N.length / NF, by = new Map(), holder = new Int32Array(count).fill(-1);
  // one step up: the first object (by edge order) that holds an array, a string or a closure's context, for naming them
  for (let i = 0, e = 0; i < count; i++) { const n = N[i * NF + iE]; for (let k = 0; k < n; k++, e += EF) { const to = E[e + eTo] / NF, t = etypes[E[e + eT]]; if (t === 'weak') continue; if (holder[to] < 0) holder[to] = i; } }
  const label = (i) => { const t = types[N[i * NF + iT]], nm = str[N[i * NF + iN]]; return t === 'object' || t === 'closure' ? `${t}:${nm}` : t; };
  for (let i = 0; i < count; i++) { const t = types[N[i * NF + iT]]; let k = label(i);
    if (t === 'array' || t === 'string' || t === 'concatenated string' || t === 'sliced string' || t === 'number' || t === 'hidden' || t === 'code') { const h = holder[i]; k = `${t} in ${h >= 0 ? label(h) + (types[N[h * NF + iT]] === 'object' ? '' : '') : '?'}`; }
    const r = by.get(k) || { n: 0, size: 0 }; r.n++; r.size += N[i * NF + iS]; by.set(k, r); }
  return by;
}
const dive = async () => { await ev(() => window.__game.startRun(4242)); await play(2); await ev(() => window.__game.enterFloor(1, true)); await play(1); await ev(() => window.__game.die?.()); await play(1); };
for (let d = 1; d <= FROM; d++) await dive();
const A = await snapshot();
for (let d = FROM + 1; d <= TO; d++) await dive();
const B = await snapshot();
const rows = []; for (const k of new Set([...A.keys(), ...B.keys()])) { const a = A.get(k) || { n: 0, size: 0 }, b = B.get(k) || { n: 0, size: 0 }; rows.push({ k, dn: b.n - a.n, ds: b.size - a.size, n: b.n }); }
const tot = (m) => [...m.values()].reduce((s, r) => s + r.size, 0);
console.log(`heap (snapshot self sizes): after dive ${FROM} ${(tot(A) / 1048576).toFixed(2)} MB, after dive ${TO} ${(tot(B) / 1048576).toFixed(2)} MB: ${((tot(B) - tot(A)) / 1024 / (TO - FROM)).toFixed(1)} KB a dive`);
rows.sort((x, y) => y.ds - x.ds); for (const r of rows.slice(0, 30)) console.log(`  ${String(r.ds).padStart(9)} B  ${String(r.dn).padStart(7)} objs (${String(r.n).padStart(7)} now)  ${r.k}`);
await browser.close(); server.close();
