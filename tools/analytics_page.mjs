// The play analytics in the page (game/analytics.js through main.js), with a fake store handed in as window.claude.use("db") by an init script.
// One browser run (under the lock, as every browser run). What it holds: the Workbench switch and its line; the game's own hooks reach the dive
// document (places put the fish in, a swarm taken, a bite, a shed, a shell, a keeper's fight, a Workbench press, the end); the dive written to the
// fake store; and the same page with no window.claude records nothing and says "no store here".
//   CHROME=/usr/bin/google-chrome node tools/analytics_page.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const errors = [];
async function open(withStore) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) errors.push(`[error] ${m.text().slice(0, 300)}`); });
  await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} });
  if (withStore) await page.addInitScript(() => { // a fake store in the page: documents in a Map, every write logged
    const docs = new Map(), log = []; window.__fakeDb = { docs, log };
    const ref = (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), set: async (d) => { log.push({ t: performance.now(), p, op: 'set' }); docs.set(p, JSON.parse(JSON.stringify(d))); }, update: async (d) => { log.push({ t: performance.now(), p, op: 'update' }); docs.set(p, { ...(docs.get(p) || {}), ...JSON.parse(JSON.stringify(d)) }); } });
    const db = { doc: ref, collection: (c) => ({ doc: (id) => ref(`${c}/${id}`) }) };
    window.claude = { use: (name) => new Promise((r) => setTimeout(() => r(name === 'db' ? db : null), 300)) }; });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true && !!window.__game', null, { timeout: 180000 });
  await page.waitForTimeout(800);
  return { page, ctx };
}
// ---- with a store
{
  const { page, ctx } = await open(true);
  const r = await page.evaluate(async () => {
    window.__hold = true; const g = window.__game, A = g.analytics, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const out = { label: document.getElementById('dev-record')?.textContent, state: document.getElementById('dev-record-state')?.textContent, status: A.status() };
    g.startRun(4242); g.run.segs = 20; g.run.longest = 20; g.buildFish(20); g.sim(6, none()); // a dive with 6 s of play (over minPlay)
    const put = (x, z) => { g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), 0); g.snap(); g.sim(0.5, none()); };
    const W = g.world, q = W.quiet; put(W.bloom.x, W.bloom.z); if (q) for (const p of q.places) put(p.x, p.z);
    if (W.landmark) put(W.landmark.x, W.landmark.z);
    if (g.bribe?.plan) put(g.bribe.plan.x + 3, g.bribe.plan.z);
    window.__sight?.guardEvent('windup'); window.__sight?.guardEvent('clang'); // the band's keeper's fight events (the Mason's go through masonGame; guardGame's here count for guard.kind)
    g.shed(); g.sim(0.3, none());
    const sc = W.schools[0]; out.school = !!sc;
    window.__leaf?.show?.('work'); document.getElementById('dev-grow').click(); g.sim(0.3, none());
    g.run.safe = 0; g.run.hush = 0; document.getElementById('dev-lose')?.click(); g.sim(0.3, none()); out.lose = !!document.getElementById('dev-lose');
    out.dive = A.debug.dive; out.wbBefore = out.dive?.wb; { const b = document.getElementById('dev-grow'), w = document.querySelector('#pause [data-ch="work"]'); out.diag = { disabled: b?.disabled, inWork: !!w?.contains(b), path: (() => { const a = []; for (let e = b; e; e = e.parentElement) a.push(e.id || e.className || e.tagName); return a.slice(0, 8).join(' < '); })() }; }
    g.die(); await new Promise((r) => setTimeout(r, 300));
    out.written = [...window.__fakeDb.docs.keys()]; out.doc = window.__fakeDb.docs.get(out.written.find((k) => k.startsWith('dives/')));
    out.seen = window.__fakeDb.docs.get('meta/seen'); out.totals = window.__fakeDb.docs.get('meta/totals');
    // a frame's cost in the page: frame() alone, timed over many calls between real frames
    const t0 = performance.now(); for (let i = 0; i < 20000; i++) A.frame(1 / 60000, true, false); out.perCall = (performance.now() - t0) / 20000;
    document.getElementById('dev-record').click(); out.offLabel = document.getElementById('dev-record').textContent; out.offState = document.getElementById('dev-record-state').textContent; document.getElementById('dev-record').click();
    return out;
  });
  check('the Workbench switch and its line', r.label === 'Record my play: on' && r.state === 'recording' && r.offLabel === 'Record my play: off' && r.offState === 'off', JSON.stringify({ label: r.label, state: r.state, off: [r.offLabel, r.offState] }));
  const d = r.doc, b = d?.bands?.[0], pl = Object.keys(b?.places || {});
  check('the dive written, died, in band 1', !!d && d.how === 'died' && d.band === 0, JSON.stringify({ written: r.written, how: d?.how }));
  check('places put the fish in were visited', ['nest', 'bloom', 'sandflat', 'reef', 'kelpwood'].every((p) => pl.includes(p)), pl.join(', '));
  check('a bite (the Workbench\'s Hurt me) reaches the band\'s losses', !r.lose || Object.keys(b?.lost || {}).length > 0, JSON.stringify(b?.lost));
  check('a shed, the keeper\'s fight, the Workbench press', d?.fights?.length >= 1 && d.wb === 1 && d.bench['dev-grow'] === 1 && r.seen?.feature?.shed, JSON.stringify({ fights: d?.fights, bench: d?.bench, diag: r.diag }));
  check('meta/seen and meta/totals written', !!r.seen?.all && !!r.totals && r.totals.bench === 1, JSON.stringify({ seenKeys: Object.keys(r.seen || {}), totals: r.totals && { dives: r.totals.dives, bench: r.totals.bench } }));
  console.log(`  frame() in the page: ${(r.perCall * 1000).toFixed(2)} us a call (20000 calls of dt 1/60000 s: the quarter-second look about once in them; the look itself is measured by analytics_check.mjs)`);
  console.log(`  the dive document: ${JSON.stringify(d).length} bytes; places ${pl.join(', ')}`);
  await ctx.close();
}
// ---- with no store (no window.claude)
{
  const { page, ctx } = await open(false);
  await page.waitForTimeout(500);
  const r = await page.evaluate(() => { const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }); window.__hold = true; g.sim(8, none()); g.die();
    return { state: document.getElementById('dev-record-state')?.textContent, dead: g.analytics.debug.dead, dive: g.analytics.debug.dive }; });
  check('no store: "no store here", nothing kept', r.state === 'no store here' && r.dead && r.dive === null, JSON.stringify(r));
  await ctx.close();
}
check('no page error or console error', !errors.length, errors.slice(0, 5).join(' | '));
await browser.close(); server.close();
console.log(failures ? `${failures} FAILED` : 'all pass');
process.exit(failures ? 1 : 0);
