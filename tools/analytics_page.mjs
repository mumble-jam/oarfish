// The play analytics in the page (game/analytics.js through main.js), with a fake store handed in as window.claude.use("db") by an init script.
// One browser run (under the lock, as every browser run). What it holds: the Workbench switch and its line; the game's own hooks reach the dive
// document (places put the fish in, a swarm taken, a bite, a shed, a shell, a keeper's fight, a Workbench press, the end); the dive written to the
// fake store; and the same page with no window.claude records nothing and says "no store here".
// Since the descent (5 Dec) a death no longer ends a dive document (a play session of a descent): it is a life in `lives`, and the session ends with a
// new descent, the front page, the page going or the ending. The checks below read `desc`, `start`, `deaths`, `lives[]` (and the heap's discs taken back
// or lost), `snaps[]` (a scripted descent down the first rift) on purpose.
//   CHROME=/usr/bin/google-chrome node tools/analytics_page.mjs [--dump <file.jsonl>]   (--dump: the scripted descent's document, one line as the store's
//   dump has it, { data, id }, for the admin's reader: /home/claude/analytics-tab/build.mjs)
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
  await page.waitForFunction('window.__ready === true && !!window.__game', null, { timeout: 300000 }).catch((e) => { console.log('FAIL  the page did not boot:', errors.join(' | ').slice(0, 800)); throw e; });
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
    g.discs.give(8); out.id = A.id; g.die('check'); g.sim(g.DEATH.fade + g.DEATH.hold + 0.3, none()); out.back = g.run.state; // a death: a life, the dive goes on at the nest
    const h = g.descent.heap; if (h) { g.rig.reset(g.rig.pos.clone().set(h.x, g.world.height(h.x, h.z) + 1.4, h.z), 0); g.snap(); g.sim(0.05, none()); const s = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + h.x - s.x, g.rig.pos.y, g.rig.pos.z + h.z - s.z), 0); g.snap(); g.sim(2.5, none()); }
    out.open = A.debug.dive?.how ?? null; g.startRun(4243); await new Promise((r) => setTimeout(r, 300)); // the session ends with a new descent
    out.written = [...window.__fakeDb.docs.keys()]; out.doc = window.__fakeDb.docs.get(`dives/${out.id}`);
    out.seen = window.__fakeDb.docs.get('meta/seen'); out.totals = window.__fakeDb.docs.get('meta/totals');
    // a frame's cost in the page: frame() alone, timed over many calls between real frames
    const t0 = performance.now(); for (let i = 0; i < 20000; i++) A.frame(1 / 60000, true, false); out.perCall = (performance.now() - t0) / 20000;
    document.getElementById('dev-record').click(); out.offLabel = document.getElementById('dev-record').textContent; out.offState = document.getElementById('dev-record-state').textContent; document.getElementById('dev-record').click();
    return out;
  });
  check('the Workbench switch and its line', r.label === 'Record my play: on' && r.state === 'recording' && r.offLabel === 'Record my play: off' && r.offState === 'off', JSON.stringify({ label: r.label, state: r.state, off: [r.offLabel, r.offState] }));
  const d = r.doc, b = d?.bands?.[0], pl = Object.keys(b?.places || {});
  check('the dive written, a death in it on band 1 as a life (the session went on at the nest, then ended quit by a new descent)', !!d && r.back === 'play' && (r.open === null || r.open === 'open') && d.how === 'quit' && d.ended === 'new' && d.band === 0 && d.deaths === 1 && d.lives?.length === 1 && d.lives[0].b === 0 && d.lives[0].by === 'check', JSON.stringify({ written: r.written, how: d?.how, ended: d?.ended, deaths: d?.deaths, lives: d?.lives, back: r.back, open: r.open }));
  check('the descent\'s fields: desc (d-<ISO>), start new, the life\'s discs dropped and taken back', typeof d?.desc === 'string' && /^d-\d{4}-/.test(d.desc) && d.start === 'new' && d.lives?.[0]?.discs === 8 && d.lives[0].back === 8 && d.lives[0].lost === 0, JSON.stringify({ desc: d?.desc, start: d?.start, life: d?.lives?.[0] }));
  check('places put the fish in were visited', ['nest', 'bloom', 'sandflat', 'reef', 'kelpwood'].every((p) => pl.includes(p)), pl.join(', '));
  check('a bite (the Workbench\'s Hurt me) reaches the band\'s losses', !r.lose || Object.keys(b?.lost || {}).length > 0, JSON.stringify(b?.lost));
  check('a shed, the keeper\'s fight, the Workbench press', d?.fights?.length >= 1 && d.wb === 1 && d.bench['dev-grow'] === 1 && r.seen?.feature?.shed, JSON.stringify({ fights: d?.fights, bench: d?.bench, diag: r.diag }));
  check('meta/seen and meta/totals written', !!r.seen?.all && !!r.totals && r.totals.bench === 1, JSON.stringify({ seenKeys: Object.keys(r.seen || {}), totals: r.totals && { dives: r.totals.dives, bench: r.totals.bench } }));
  console.log(`  frame() in the page: ${(r.perCall * 1000).toFixed(2)} us a call (20000 calls of dt 1/60000 s: the quarter-second look about once in them; the look itself is measured by analytics_check.mjs)`);
  console.log(`  the dive document: ${JSON.stringify(d).length} bytes; places ${pl.join(', ')}`);
  await ctx.close();
}
// ---- a scripted descent with the store stubbed: down the first rift (a snapshot), three deaths on the 2nd band (the first heap taken back, the
// second lost to the third death), a new descent; the document is the one the admin's reader (/home/claude/analytics-tab/build.mjs) is proved on (--dump)
{
  const { page, ctx } = await open(true);
  const r = await page.evaluate(async () => {
    window.__hold = true; const g = window.__game, A = g.analytics, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    const headAt = (x, z) => { put(x, g.world.height(x, z) + 1.4, z); g.sim(0.05, none()); const s = g.rig.snout; put(g.rig.pos.x + x - s.x, g.rig.pos.y, g.rig.pos.z + z - s.z); g.sim(0.05, none()); };
    const S = Object.keys(g.SHELLS);
    g.startRun(5150); g.sim(8, none()); g.run.segs = 22; g.run.longest = 22; g.buildFish(22); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[2], seg: 12 }]; g.buildFish(22);
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
    const w = g.world.goal, R = g.world.rift; if (g.guard && !g.guard.done) g.guard.debug.fall(); put(w.x, R.y + 3, w.z); g.sim(4.5, none());
    put(w.x + R.tx * 14 + R.nx * R.mid(14), R.y - 9, w.z + R.tz * 14 + R.nz * R.mid(14)); let t = 0; while (g.run.floor !== 1 && t < 8) { g.sim(0.05, none()); t += 0.05; } g.sim(4, none());
    const out = { floor: g.run.floor, id: A.id };
    const n = g.world.nest; g.discs.give(10); headAt(n.x + 20, n.z + 6); g.sim(1, none()); g.die('biter'); g.sim(g.DEATH.fade + g.DEATH.hold + 0.3, none()); g.sim(2, none());
    const h = { ...g.descent.heap }; headAt(h.x, h.z); g.sim(2.5, none()); out.left = g.discs.heapLeft; // the first heap swum over: taken back
    g.sim(3, none()); g.discs.give(3); headAt(n.x - 15, n.z + 10); g.die('leech'); g.sim(g.DEATH.fade + g.DEATH.hold + 0.3, none()); g.sim(3, none()); // the second heap left lying
    g.discs.give(2); headAt(n.x + 12, n.z - 14); g.die('hook'); g.sim(g.DEATH.fade + g.DEATH.hold + 0.3, none()); g.sim(20, none()); // ...and lost to a third death
    out.dive = JSON.parse(JSON.stringify(A.debug.dive || null)); g.startRun(5151); await wait(300);
    out.doc = window.__fakeDb.docs.get(`dives/${out.id}`); return out; });
  const d = r.doc, L = d?.lives || [];
  check('scripted descent: down the first rift a snapshot is written (snaps: band 1 with two shells), three deaths on the 2nd band: the first heap (10) taken back, the second (13) lost to the third death, ended quit (new)',
    r.floor === 1 && d?.snaps?.length === 1 && d.snaps[0][0] === 1 && d.snaps[0][1].length === 2 && d.deaths === 3 && L[0]?.b === 1 && L[0].by === 'biter' && L[0].discs === 10 && L[0].back === 10 && L[0].lost === 0
      && L[1]?.by === 'leech' && L[1].discs === 13 && L[1].back === 0 && L[1].lost === 13 && L[2]?.by === 'hook' && L[2].discs === 2 && d.how === 'quit' && d.ended === 'new' && typeof d.resp === 'object',
    JSON.stringify({ floor: r.floor, snaps: d?.snaps, lives: L, how: d?.how, resp: d?.resp, left: r.left }));
  const dump = (() => { const i = process.argv.indexOf('--dump'); return i > 0 ? process.argv[i + 1] : null; })();
  if (dump && d) { fs.writeFileSync(dump, JSON.stringify({ data: d, id: d.id, updatedAt: new Date().toISOString(), version: 1 }) + '\n'); console.log(`  the scripted descent's document written to ${dump} (${JSON.stringify(d).length} bytes)`); }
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
// ---- how dives end, as the store receives them (the upkeep of 4 Dec: 11 of 12 real dives read 'open'). The fake store sends every write out to
// Node as it is made (an exposed binding, as the real store's messages leave the page), so what a page sends as it goes away is seen too.
async function openMirrored(q = '', o = {}) {
  const ctx = await browser.newContext({ viewport: o.viewport || { width: 1280, height: 800 }, ...(o.touch ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) }), page = await ctx.newPage();
  const docs = new Map(); await ctx.exposeBinding('__dbRec', (_, p, json) => { docs.set(p, JSON.parse(json)); });
  page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) errors.push(`[error] ${m.text().slice(0, 300)}`); });
  await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {}
    const docs = new Map(); window.__fakeDb = { docs };
    const ref = (p) => ({ get: async () => ({ exists: docs.has(p), data: () => docs.get(p) }), set: async (d) => { const j = JSON.stringify(d); docs.set(p, JSON.parse(j)); window.__dbRec(p, j); }, update: async (d) => { const j = JSON.stringify({ ...(docs.get(p) || {}), ...d }); docs.set(p, JSON.parse(j)); window.__dbRec(p, j); } });
    const db = { doc: ref, collection: (c) => ({ doc: (id) => ref(`${c}/${id}`) }) };
    window.claude = { use: (name) => new Promise((r) => setTimeout(() => r(name === 'db' ? db : null), 300)) }; });
  await page.goto(url + q, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true && !!window.__game', null, { timeout: 300000 }).catch((e) => { console.log('FAIL  the page did not boot:', errors.join(' | ').slice(0, 800)); throw e; });
  await page.waitForTimeout(800);
  return { page, ctx, docs, dive: (seed) => [...docs.entries()].filter(([p, x]) => p.startsWith('dives/') && x.seed === seed).map(([, x]) => x)[0] };
}
{
  const M = await openMirrored('?early=0');
  const r = await M.page.evaluate(async () => {
    window.__hold = true; const g = window.__game, A = g.analytics, out = {}, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    // a death (since the descent a life, not an end: the session goes on, and the next startRun ends it quit, 'new')
    g.startRun(6101); g.sim(6, none()); g.die(); g.sim(g.DEATH.fade + g.DEATH.hold + 0.3, none()); g.sim(1, none()); await wait(200);
    // won, scripted: to the last band, and its ending (the gap closed) played out
    g.startRun(6102); g.sim(6, none()); g.enterFloor(4, false); g.sim(0.5, none()); out.sum = !!g.sum;
    g.run.state = 'closing'; g.run.stateT = 0; g.end.kind = 'close'; let t = 0; while (g.run.state !== 'won' && t < 20) { g.sim(0.25, none()); t += 0.25; } out.won = g.run.state; await wait(200);
    // a bribe: the Workbench's Go to the Mason's stone, then up to the stone and the interact; then 30 s with him stepping aside and taking the discs
    g.startRun(6103); g.sim(6, none()); window.__leaf?.show?.('work'); document.getElementById('dev-keeperstone').click(); g.sim(0.3, none());
    const st = window.__bribe?.debug?.at?.(); out.stone = !!st;
    if (st) for (let k = 0; k < 20; k += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, dd = Math.hypot(dx, dz); if (dd < 0.6) break; g.sim(1 / 30, { ...none(), dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 0 }); }
    g.run.safe = 1e9; out.paid = g.interact(); g.sim(30, none()); out.bribed = !!g.guard?.bribed; out.fights = (A.debug.dive?.fights || []).map((f) => [f.k, f.t, f.out]);
    // the looks: contact shadows, hint look, marked words, card timer switched on the Workbench
    window.__hold = false; await wait(1500); window.__hold = true; // (a few real frames: frame time is kept from the animation loop only)
    const was = A.debug.dive.set; out.setBefore = { c: [...was.contact], h: [...was.hint], m: [...was.marks], t: [...was.timer] };
    for (const id of ['dev-contact', 'dev-hintlook', 'dev-marks', 'dev-cardtimer']) document.getElementById(id)?.click();
    g.sim(1, none()); g.setPaused(false); window.__hold = false; await wait(1500); window.__hold = true; const D = A.debug.dive; out.set = { c: D.set.contact, h: D.set.hint, m: D.set.marks, t: D.set.timer }; out.ct = (D.bands.find((b) => b.b === 0)?.ft || []).map((f) => f.looks?.ct);
    for (const id of ['dev-contact', 'dev-hintlook', 'dev-marks', 'dev-cardtimer']) document.getElementById(id)?.click(); // (as they were)
    // a dive left open while the page goes away (below): a real one, swum 8 s
    g.startRun(6104); g.sim(8, none()); await wait(300);
    // the page going away as a browser does it: the tab hidden, then pagehide, one after the other in one task (the events dispatched by hand:
    // a headless page is never hidden; the real navigation below is reported too)
    const id = A.id; Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' });
    document.dispatchEvent(new Event('visibilitychange')); window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }));
    await wait(50); const at = window.__fakeDb.docs.get(`dives/${id}`); out.gone = { how: at?.how, ended: at?.ended };
    out.totals = window.__fakeDb.docs.get('meta/totals');
    return out; });
  await M.page.goto('about:blank'); await M.page.waitForTimeout(800); // and the page really goes (what the binding hears from a page unloading is Playwright's, not the store's)
  const died = M.dive(6101), won = M.dive(6102), bribe = M.dive(6103), closed = M.dive(6104), T = r.totals;
  console.log(`  the page really navigated away: the store's last copy of the open dive reads ${closed?.how} (${closed?.ended})`);
  check('page: a dive with a death in it goes on (a life in lives, deaths 1) and is written quit (ended new) when a new descent is begun over it', died?.how === 'quit' && died.ended === 'new' && died.deaths === 1 && died.lives?.length === 1 && died.start === 'new' && typeof died.desc === 'string', JSON.stringify([died?.how, died?.ended, died?.deaths, died?.start]));
  check('page: a dive played to its ending (scripted: the last band, the gap closed) is written won (ended win)', r.won === 'won' && won?.how === 'won' && won.ended === 'win', JSON.stringify([r.won, won?.how, won?.ended, r.sum]));
  check('page: a dive left for a new one is written quit (ended new)', bribe?.how === 'quit' && bribe.ended === 'new', JSON.stringify([bribe?.how, bribe?.ended]));
  check('page: a dive open as the page goes away (hidden, then pagehide, in one task) lands as closed (ended pagehide), and in the totals', r.gone.how === 'closed' && r.gone.ended === 'pagehide', JSON.stringify(r.gone));
  check('page: one bribe is one fight (the Mason, bribed)', r.paid && r.bribed && r.fights.length === 1 && r.fights[0][0] === 'mason' && r.fights[0][2] === 'bribed' && bribe?.fights?.length === 1, JSON.stringify({ paid: r.paid, bribed: r.bribed, fights: r.fights, stone: r.stone }));
  check('page: contact shadows (ct), the hint look, marked words and the card timer are recorded', r.set.c.join() === `${r.setBefore.c[0]},${r.setBefore.c[0] === 'on' ? 'off' : 'on'}` && r.set.h.length === 2 && r.set.m.length === 2 && r.set.t.length === 2 && r.ct.includes(0) && r.ct.includes(1), JSON.stringify({ before: r.setBefore, after: r.set, ct: r.ct }));
  check('page: the totals keep up: three real dives (one with a death, quit by a new descent; won; closed as the page went) and the bribe\'s Workbench dive apart; none written died', T && T.dives === 3 && T.bench === 1 && T.died === 0 && T.quit === 1 && T.won === 1 && T.closed === 1, JSON.stringify(T && { dives: T.dives, bench: T.bench, died: T.died, won: T.won, quit: T.quit, closed: T.closed, play: T.play }));
  await M.ctx.close();
}
{ // back to the front page from a dive: the dive ends there (quit, 'title'), not when the fresh one is made behind the page
  const M = await openMirrored('?title=1&early=0');
  await M.page.waitForFunction('window.__front && window.__front.ready !== false', null, { timeout: 60000 }).catch(() => {});
  await M.page.mouse.click(400, 300); await M.page.waitForTimeout(600); // (the first touch the page waits for)
  await M.page.evaluate(() => window.__front.choose('dive'));
  await M.page.waitForFunction('window.__front.state === "gone"', null, { timeout: 60000 }).catch(() => {});
  const r = await M.page.evaluate(async () => { const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }); window.__hold = true;
    g.sim(6, none()); const id = g.analytics.id; window.__front.comeBack(); await new Promise((r) => setTimeout(r, 300)); const at = window.__fakeDb.docs.get(`dives/${id}`); return { state: window.__front.state, id, how: at?.how, ended: at?.ended }; });
  check('page: back to the front page, the dive is written quit (ended title) at once', r.how === 'quit' && r.ended === 'title', JSON.stringify(r));
  await M.ctx.close();
}
{ // a phone on its side: the layout is on the dive (it was null on the owner's touch dive of 4 Dec: read before the game handed it in)
  const M = await openMirrored('?title=0&early=0', { touch: true, viewport: { width: 844, height: 390 } });
  const r = await M.page.evaluate(() => { const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }); window.__hold = true; g.sim(6, none()); return { on: g.touch.on, lay: g.analytics.debug.dive?.lay }; });
  check('page: on a touch screen the dive\'s lay is set (a phone on its side: o land)', r.on && r.lay && r.lay.o === 'land', JSON.stringify(r));
  await M.ctx.close();
}
check('no page error or console error', !errors.length, errors.slice(0, 5).join(' | '));
await browser.close(); server.close();
console.log(failures ? `${failures} FAILED` : 'all pass');
process.exit(failures ? 1 : 0);
