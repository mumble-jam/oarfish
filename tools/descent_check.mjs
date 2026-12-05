// The descent (5 Dec): one descent from the first band to the last, a checkpoint (the band's nest) on every band, the snapshot written by the rift,
// death back at the nest, respawns on long cooldowns, the save. A scripted fish, under the lock as every browser run:
//   flock -w 7200 /tmp/oarfish-heavy.lock env CHROME=/usr/bin/google-chrome timeout -k 30 1800 node tools/descent_check.mjs [--only a,b] [--shots dir]
// Parts: nests (a nest on every band, where and clear of what), snap (only the rift writes it, after its toll), death (at the nest, short, the snapshot's
// shells, bought ones gone, the heap where it died, taken back, lost on a second death), worse (five deaths: never worse off than the band's start),
// keepers (beaten stays beaten, a fight in hand starts again), respawn (a 20-minute stay: never more hunters than laid, food never runs out, nothing
// back in sight), save (every field round a reload; a reload mid-fight; the Workbench's testing keeps the real save; Wipe), title (Continue / New
// descent, ?title=0 with and without a save), bad (a broken, an old and a future save: no crash, a new descent), world (descent2: a save from another
// world, or another revision of the frozen one, continued: the heap's discs given back or the heap moved off anything solid), storage (descent2: the
// browser's storage throwing or refusing: the game runs, starts a new descent each time and says nothing), first (descent2: a brand-new visitor from a
// clean profile: the title page with no Continue, the nursery, a death on band 1 after it; stills of each step with --shots).
// Saving is off under automation unless the page asks (?save=1): every page here asks.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml' };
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
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const WQ = process.env.OARFISH_WORLD === 'frozen' ? '&world=frozen' : ''; // OARFISH_WORLD=frozen: every page on the frozen world (world/frozen.js), as the game ships
const ONLY = arg('--only', null)?.split(','), want = (k) => !ONLY || ONLY.includes(k), shotDir = arg('--shots', null);
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const t0 = Date.now();
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
await ctx.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
const page = await ctx.newPage();
page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { errors.push(`[error] ${m.text().slice(0, 300)}`); console.log('[error]', m.text().slice(0, 300)); } });
const ev = (fn, a) => page.evaluate(fn, a);
const helpers = () => { window.__hold = true; const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }, idle(s) { g.sim(s, none()); },
    headAt(x, z, yaw = 0) { this.put(x, g.world.height(x, z) + 1.4, z, yaw); g.sim(0.05, none()); const h = g.rig.snout; this.put(g.rig.pos.x + x - h.x, g.rig.pos.y, g.rig.pos.z + z - h.z, yaw); g.sim(0.05, none()); },
    d: (a, b) => Math.hypot(g.world.wrap(a.x - b.x), g.world.wrap(a.z - b.z)),
    shells: () => [...g.run.shells].sort((a, b) => a.seg - b.seg).map((x) => `${x.type}@${x.seg}`).join(','),
    hush() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
    grow(n) { g.run.segs = n; g.run.longest = Math.max(g.run.longest, n); g.run.debt = { ...g.run.debt, whole: n }; g.buildFish(n); },
    // down the rift of the band the fish is in: its keeper put down (the Workbench's way), the fish dropped into the open rift
    down() { const w = g.world.goal, r = g.world.rift; if (g.guard && !g.guard.done) g.guard.debug.fall(); this.put(w.x, r.y + 3, w.z, 0); this.idle(4.5);
      this.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); this.idle(0.1); const s1 = g.run.state; this.idle(3); return s1; },
  }; };
async function boot(q = '?save=1', clear = false) {
  if (clear) { await page.goto(url + 'favicon.svg'); await ev(() => localStorage.removeItem('oarfish.descent')); }
  await page.goto(url + q + WQ, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await ev(helpers);
}
const shot = async (name) => { if (!shotDir) return; await ev(() => new Promise((r) => { window.__game.snap?.(); requestAnimationFrame(() => requestAnimationFrame(r)); })); await page.screenshot({ path: path.join(shotDir, `${name}.png`) }); };
const drawn = () => ev(() => { const g = window.__game; g.snap(); g.renderer.render(g.scene, g.camera); });

await boot('?save=1', true);

// ================================================================ nests: one on every band, clear of what must not be near it, seen on arriving
if (want('nests')) for (const seed of [4242, 130, 7]) {
  const r = await ev((seed) => { const g = window.__game, T = window.T, out = []; g.startRun(seed); T.hush();
    for (let b = 0; b < 5; b++) { if (b) g.enterFloor(b, false); T.idle(0.2);
      const n = g.world.nest, nm = g.nestMade, sp = g.world.spawn, homes = [...g.foes.biters, ...g.foes.anglers, ...g.foes.leeches].filter((h) => h.home).map((h) => T.d(h.home, n));
      const gp = window.__garden?.plan, kg = g.world.keeperGround, lm = g.world.landmark;
      out.push({ b, has: !!n && Number.isFinite(n.x), places: nm?.places?.length || 0, start: !!nm?.start, fromSpawn: +T.d(n, sp).toFixed(1), rift: g.world.rift ? +g.world.rift.in(n.x, n.z).toFixed(1) : null,
        hunters: homes.length ? +Math.min(...homes).toFixed(1) : null, garden: gp ? +(T.d(n, gp) - (gp.extent || 8)).toFixed(1) : null, keeper: kg ? +T.d(n, kg).toFixed(1) : null, landmark: lm?.x != null ? +T.d(n, lm).toFixed(1) : null,
        hall: g.world.hall ? +(T.d(n, g.world.hall) - g.world.hall.R).toFixed(1) : null, under: +(g.world.ceiling - n.y).toFixed(1) }); }
    return out; }, seed);
  console.log(`      (seed ${seed}: ${JSON.stringify(r)})`);
  check(`nests, world ${seed}: the first band's is its start; bands 2 to 5 each have one with eight dishes, 7 to 17 m from where a fish arrives, off the rift (3 m+), 14 m+ from every hunter's home, off the garden and the keeper's ground (25 m+), off the palace hall`,
    r[0].has && r[0].start && r.slice(1).every((x) => x.has && x.places === 8 && x.fromSpawn >= 6.5 && x.fromSpawn <= 17.5 && (x.rift === null || x.rift < -3) && (x.hunters === null || x.hunters >= 14) && (x.garden === null || x.garden >= 3) && (x.keeper === null || x.keeper >= 25) && (x.hall === null || x.hall >= 4)), JSON.stringify(r));
}
if (want('nests')) { // arriving from above: the fish faces its nest, and the nest is in the picture
  const r = await ev(() => { const g = window.__game, T = window.T, out = []; g.startRun(4242); T.hush(); T.grow(20);
    for (let b = 0; b < 4; b++) { const s1 = T.down(); const n = g.world.nest; g.snap(); const v = new g.THREE.Vector3(n.x, n.y + 0.4, n.z).project(g.camera);
      out.push({ to: g.run.floor, s1, inView: Math.abs(v.x) < 1 && Math.abs(v.y) < 1 && v.z < 1, d: +T.d(g.rig.pos, n).toFixed(1) }); T.hush(); T.grow(20); }
    return out; });
  check('coming down each rift the fish arrives facing its nest, and the nest is in the picture', r.length === 4 && r.every((x, i) => x.to === i + 1 && x.s1 === 'descend' && x.inView), JSON.stringify(r));
  if (shotDir) for (let b = 0; b < 5; b++) { await ev((b) => { const g = window.__game, T = window.T; g.startRun(4242); T.hush(); if (b) { for (let i = 0; i < b; i++) { T.grow(20); T.down(); T.hush(); } } else g.placeAtNest(); g.rig.reset(g.rig.pos.clone().setY(g.rig.pos.y + 3), g.rig.yaw, -0.4); T.idle(0.6); }, b); await shot(`nest-b${b + 1}`); }
}

// ================================================================ snap: only the rift writes the snapshot, after its toll
if (want('snap')) {
  const r = await ev(() => { const g = window.__game, T = window.T, D = g.descent; g.startRun(4242); T.hush(); T.grow(20);
    const S = Object.keys(g.SHELLS); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[1], seg: 9 }, { type: S[2], seg: 18 }]; g.buildFish(20);
    const before = JSON.stringify(D.snap); g.placeAtNest(); T.idle(0.5); const afterNest = JSON.stringify(D.snap);
    const segs0 = g.run.segs; const s1 = T.down(); const shells = T.shells(), snap = D.snap.shells.map((x) => `${x.type}@${x.seg}`).join(',');
    // a shell taken on the band, the nest and the octopus's garden visited: the snapshot stays
    g.run.shells.push({ type: S[3], seg: 12 }); g.placeAtNest(); T.idle(0.5); if (window.__garden?.plan) { const p = window.__garden.plan; T.headAt(p.x, p.z); T.idle(0.5); }
    return { before, afterNest, s1, floor: g.run.floor, segs0, segs: g.run.segs, toll: segs0 - g.run.segs, shells, snap, band: D.snap.band, later: D.snap.shells.map((x) => `${x.type}@${x.seg}`).join(','), after: g.SNAP_AFTER_TOLL }; });
  check('the first band\'s snapshot is empty (the fish starts with no shells); visiting the nest writes nothing', r.before === '{"band":0,"shells":[]}' && r.afterNest === r.before, JSON.stringify(r));
  check('going down the rift writes the snapshot for the next band: the shells it arrived with, in their order, after the toll', r.s1 === 'descend' && r.floor === 1 && r.band === 1 && r.after === true && r.toll > 0 && r.snap === r.shells && r.snap.length > 0, JSON.stringify(r));
  check('a shell taken on the band, the nest and the octopus visited: the snapshot is unchanged (only the rift writes it)', r.later === r.snap, JSON.stringify(r));
}

// ================================================================ death: at the nest, short, the snapshot's shells, the heap
if (want('death') || want('worse')) {
  const r = await ev(() => { const g = window.__game, T = window.T, D = g.descent, out = {}; g.startRun(4242); T.hush(); T.grow(26);
    const S = Object.keys(g.SHELLS); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[1], seg: 9 }, { type: S[2], seg: 15 }, { type: S[4], seg: 24 }]; g.buildFish(26);
    T.down(); T.hush(); const snap = D.snap.shells.map((x) => `${x.type}@${x.seg}`).join(','); out.snap = snap; out.segsIn = g.run.segs;
    // live on the band: grow, buy a shell (one not in the snapshot), carry discs; then die away from the nest
    T.grow(22); g.run.shells.push({ type: S[5], seg: 21 }); g.buildFish(22); g.discs.give(12); const n = g.world.nest;
    const a = 1.3, at = { x: n.x + Math.sin(a) * 30, z: n.z + Math.cos(a) * 30 }; T.headAt(at.x, at.z); T.idle(0.3); const died = { x: g.rig.pos.x, z: g.rig.pos.z };
    g.die('check'); out.dead = g.run.state; T.idle(0.5); out.mid = g.run.state; T.idle(g.DEATH.fade + g.DEATH.hold); out.state = g.run.state;
    out.segs = g.run.segs; out.atNest = +T.d(g.rig.pos, n).toFixed(1); out.shells = T.shells(); out.waiting = D.waiting.map((x) => `${x.type}@${x.seg}`).join(','); out.meshes = g.waitMeshes.length;
    out.discs = g.discs.count; out.heap = g.discs.heapLeft; out.heapAt = D.heap ? +T.d(D.heap, died).toFixed(1) : null; out.heapOK = D.heap ? g.world.rift.in(D.heap.x, D.heap.z) < -1 : false; out.deaths = D.deaths;
    // the waiting shells sit in the nest (their meshes within the nest's few metres)
    out.inNest = g.waitMeshes.every((w) => T.d(w.m.position, n) < 4);
    // growing: each settles as its slot comes into being, flying from the nest
    T.grow(16); T.idle(0.3); out.flying = g.waitMeshes.filter((w) => w.fly).length; T.idle(3); out.at16 = T.shells(); out.wait16 = D.waiting.map((x) => `${x.type}@${x.seg}`).join(',');
    T.grow(26); T.idle(4); out.at26 = T.shells(); out.wait26 = D.waiting.length;
    // the heap: swum over, taken back
    const h = D.heap; T.headAt(h.x, h.z); T.idle(2.5); out.back = g.discs.count; out.heapAfter = g.discs.heapLeft; out.heapGone = !D.heap;
    // a second heap lost to a death before it is taken back
    g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); const h1 = { ...D.heap }; out.heap1 = g.discs.heapLeft; g.discs.give(5); T.headAt(n.x + 20, n.z - 12); T.idle(0.2);
    g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); out.heap2 = g.discs.heapLeft; out.heap2far = D.heap ? +T.d(D.heap, h1).toFixed(1) : null;
    return out; });
  console.log(`      (${JSON.stringify(r)})`);
  check('a death is no end card: a short calm moment (dead, then play again at once after the water closes and opens)', r.dead === 'dead' && r.mid === 'dead' && r.state === 'play', JSON.stringify(r));
  check('back at this band\'s nest, at the starting length (10)', r.segs === 10 && r.atNest < 6, JSON.stringify(r));
  const snap = r.snap.split(',').filter(Boolean), low = snap.filter((x) => +x.split('@')[1] <= 10), high = snap.filter((x) => +x.split('@')[1] > 10);
  check('the snapshot\'s shells: those whose slots a 10-segment body has are worn at once, the rest wait in the nest (seen there), the shell bought on the band is gone', r.shells === low.join(',') && r.waiting === high.join(',') && r.meshes === high.length && r.inNest, JSON.stringify({ snap, r }));
  check('as it grows each waiting shell flies from the nest to its slot (one on its way when the slot came), and all are on at full length', r.flying >= 1 && r.at16 === snap.filter((x) => +x.split('@')[1] <= 16).join(',') && r.at26 === snap.join(',') && r.wait26 === 0, JSON.stringify(r));
  check('the discs carried drop where it died as a heap (12 on the bed by the place, out of the rift), none carried', r.discs === 0 && r.heap === 12 && r.heapAt !== null && r.heapAt < 3 && r.heapOK, JSON.stringify(r));
  check('swum over, the heap is taken back as discs are (12 on the coat again, the heap gone)', r.back === 12 && r.heapAfter === 0 && r.heapGone, JSON.stringify(r));
  check('a second death before the heap is taken back: it is gone, and a new heap lies where the fish died the second time', r.heap1 === 12 && r.heap2 === 5 && r.heap2far > 10, JSON.stringify(r));
}
if (want('worse')) {
  const r = await ev(() => { const g = window.__game, T = window.T, D = g.descent, rows = []; g.startRun(4242); T.hush(); T.grow(26);
    const S = Object.keys(g.SHELLS); g.run.shells = [{ type: S[0], seg: 6 }, { type: S[1], seg: 12 }, { type: S[2], seg: 18 }]; g.buildFish(26); T.down(); T.hush();
    const snap = D.snap.shells.map((x) => `${x.type}@${x.seg}`).sort().join(','), discs0 = g.discs.count;
    for (let i = 0; i < 5; i++) { // live a little differently each time: grow, lose shells to bites, buy one, carry some discs; then die
      T.grow(12 + i * 3); T.idle(4); g.run.safe = 0; g.run.hush = 0; for (let k = 0; k < i; k++) { g.run.safe = 0; g.bite(2, g.rig.joints.length - 1, null, 'bite'); T.idle(0.2); }
      if (i % 2) { g.run.shells.push({ type: S[6], seg: 3 * Math.floor(g.run.segs / 3) }); }
      g.discs.give(3 + i); g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2);
      const have = [...g.run.shells.map((x) => `${x.type}@${x.seg}`), ...D.waiting.map((x) => `${x.type}@${x.seg}`)].sort().join(',');
      rows.push({ i, segs: g.run.segs, have, same: have === snap, discs: g.discs.count, heap: g.discs.heapLeft }); }
    return { snap, discs0, rows }; });
  console.log(`      (${JSON.stringify(r)})`);
  check('five deaths, each after a different life: every time the fish is back at 10 segments with exactly the snapshot (worn or waiting), the discs only ever at risk in the heap', r.rows.length === 5 && r.rows.every((x) => x.segs === 10 && x.same && x.discs === 0 && x.heap === 3 + x.i), JSON.stringify(r));
}

// ================================================================ keepers: beaten stays beaten; a fight in hand starts again
if (want('keepers')) {
  const r = await ev(() => { const g = window.__game, T = window.T, D = g.descent, out = {}; g.startRun(4242); T.hush(); T.grow(20); T.down(); T.hush(); // the 2nd band: the Shearer
    const k0 = g.guard, hp0 = k0.state.hp; k0.state.hp = hp0 - 2; k0.state.danger = 0.8; k0.pos.x += 9; const home = { x: k0.pos.x, z: k0.pos.z }; // (dragged 9 m off where it was)
    g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); const k1 = g.guard;
    out.fresh = k1 !== k0; out.hp = [hp0, k1.state.hp]; out.calm = +(k1.state.danger || 0).toFixed(2); out.oldGone = !g.scene.getObjectById(k0.mesh?.id ?? -1); out.home = +Math.hypot(k1.pos.x - home.x, k1.pos.z - home.z).toFixed(2);  out.done1 = k1.done;
    k1.debug.fall(); T.idle(0.2); out.kept = D.keepers[1]; const k2 = g.guard; g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); out.same = g.guard === k2; out.done2 = g.guard.done;
    // the first band's Mason, bribed (his stone): bribed stays bribed after a death
    g.startRun(4242); T.hush(); g.guard.bribe(); T.idle(0.2); out.bribed = D.keepers[0]; g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); out.bribed2 = g.guard.done && g.guard.bribed;
    return out; });
  check('a keeper\'s fight in hand starts again on a death: a new keeper, whole (its full count) and calm at its start; the old one taken away', r.fresh && r.hp[1] === r.hp[0] && r.calm < 0.3 && !r.done1, JSON.stringify(r));
  check('a keeper beaten stays beaten after a death (the same keeper, down), and a Mason bribed stays bribed', r.kept === 'beaten' && r.same && r.done2 && r.bribed === 'bribed' && r.bribed2, JSON.stringify(r));
}

// ================================================================ respawn: a 20-minute stay on one band
if (want('respawn')) for (const band of [0, 1]) {
  const r = await ev((band) => { const g = window.__game, T = window.T, R = g.RESPAWN; g.startRun(4242); if (band) g.enterFloor(band, false); T.idle(0.2); g.run.safe = 1e9;
    const H = () => [...g.foes.biters, ...g.foes.anglers, ...g.foes.leeches, ...(g.foes.mines || [])].filter((h) => !h.brought && h.home);
    const laid = H().length, alive0 = H().filter((h) => h.alive).length, sw = g.world.schools.filter((sc) => sc.n > 0 && !sc.bloom && sc.kind !== 'half');
    let most = alive0, leastFood = sw.length, inSight = 0, back = { hunter: 0, swarm: 0, discs: 0 }; const s = g.world.size;
    let rnd = 12345; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
    const discs0 = g.discs.placedCount(); let discsLeast = discs0;
    for (let t = 0; t < 1200; t++) {
      if (t % 20 === 0) { const live = H().filter((h) => h.alive); for (let k = 0; k < 2 && live.length; k++) { const h = live.splice(Math.floor(rand() * live.length), 1)[0]; g.foes.kill(h); } } // two hunters killed every 20 s
      if (t % 25 === 0) { const full = sw.filter((sc) => sc.left > 0); if (full.length > 1) g.world.take(full[Math.floor(rand() * full.length)]); } // a swarm eaten every 25 s (never the last: the fish has to find it)
      if (t % 40 === 0) { const l = g.discs.debug.loose.find((x) => x.placed && x.mode === 'lie'); if (l) { T.headAt(l.x, l.z); T.idle(2); g.discs.debug.landAll(); } } // discs taken, swum over
      if (t % 15 === 0) { const x = rand() * s, z = rand() * s; T.put(x, g.world.height(x, z) + 4, z, rand() * 6); } // the fish somewhere else
      const was = new Set(H().filter((h) => h.alive));
      const n = g.respawnStep(1, true);
      for (const h of H()) if (h.alive && !was.has(h) && Math.hypot(g.world.wrap(h.home.x - g.rig.pos.x), g.world.wrap(h.home.z - g.rig.pos.z)) <= R.sight) inSight++;
      most = Math.max(most, H().filter((h) => h.alive).length); leastFood = Math.min(leastFood, sw.filter((sc) => sc.left > 0).length); discsLeast = Math.min(discsLeast, g.discs.placedLeft());
    }
    const rs = g.descent.respawned; return { band, laid, alive0, most, leastFood, swarms: sw.length, inSight, resp: rs, discs0, discsLeast, discsEnd: g.discs.placedLeft() };
  }, band);
  console.log(`      (band ${band + 1}: ${JSON.stringify(r)})`);
  check(`respawn, band ${band + 1}, a 20-minute stay (two hunters killed every 20 s, a swarm eaten every 25 s, discs taken every 40 s): never more hunters alive than the band laid, food never runs out, nothing comes back within sight, hunters, swarms and discs come back`,
    r.most <= r.laid && r.alive0 === r.laid && r.leastFood >= 1 && r.inSight === 0 && (r.resp.hunter || 0) > 0 && (r.resp.swarm || 0) > 0 && (r.resp.discs || 0) > 0, JSON.stringify(r));
}
if (want('respawn')) { // in a hot keeper fight nothing comes back; a minute of real steps runs it with no error
  const r = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(1, false); T.idle(0.2); const H = [...g.foes.biters]; H.forEach((h) => g.foes.kill(h));
    g.guard.state.danger = 0.9; let n = 0; const keep = () => { g.guard.state.danger = 0.9; }; for (let t = 0; t < 900; t++) { keep(); n += g.respawnStep(1, true); } g.guard.state.danger = 0; T.hush(); g.run.safe = 1e9; T.idle(60); return { n, state: g.run.state }; });
  check('while a keeper\'s fight is hot nothing comes back (15 minutes held hot); a minute of the dive stepped with it all on runs', r.n === 0 && r.state === 'play', JSON.stringify(r));
}

// ================================================================ save: every field round a reload; mid-fight; testing; wipe
if (want('save')) {
  const a = await ev(() => { const g = window.__game, T = window.T, D = g.descent; g.startRun(4242); T.hush(); T.grow(24);
    const S = Object.keys(g.SHELLS); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[2], seg: 21 }]; g.buildFish(24); T.down(); T.hush(); // band 2, snapshot written
    g.discs.give(7); T.grow(18); g.run.shells.push({ type: S[7], seg: 6 }); g.buildFish(18); D.time = 777; g.guard.debug.fall(); T.idle(0.3);
    // a heap lying, a waiting shell: die once, then grow a little and carry 4 discs
    g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); g.discs.give(4); T.idle(0.3); g.run.caught += 33; // (the catch: kept across a reload since version 2)
    const ok = g.saveNow('check'), st = JSON.parse(localStorage.getItem('oarfish.descent')); return { ok, st, live: g.descentState() }; });
  const s = a.st;
  check('Save now writes one plain JSON state with every field: version, id, world, seed, band, snapshot, fish (length, longest, shells, discs), waiting shells, heap, keepers, finds, time, deaths, longest, caught',
    a.ok && s && s.v === 2 && Number.isFinite(s.caught) && /^d-/.test(s.id) && /^(gen|frozen):/.test(s.world) && s.band === 1 && s.snap.band === 1 && s.snap.shells.length > 0 && s.fish.segs === 10 && s.fish.discs.length === 4 && s.waiting.length >= 1 && s.heap?.kinds.length === 7 && s.keepers['1'] === 'beaten' && s.deaths === 1 && s.time >= 777 && s.longest >= 24 && s.caught >= 33 && typeof s.saved === 'string', JSON.stringify(s));
  await shot('save-before-reload');
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 }); await ev(helpers);
  const b = await ev(() => { const g = window.__game, T = window.T; T.idle(0.1); return { st: g.descentState(), nest: +T.d(g.rig.pos, g.world.nest).toFixed(1), guardDone: !!g.guard?.done, heapLeft: g.discs.heapLeft, waitMeshes: g.waitMeshes.length, state: g.run.state }; });
  const same = (k) => JSON.stringify(b.st[k]) === JSON.stringify(s[k]);
  const fields = ['id', 'world', 'seed', 'band', 'snap', 'fish', 'waiting', 'heap', 'keepers', 'finds', 'deaths', 'longest', 'caught'];
  check('a reload continues it: every field read back the same, the fish at its band\'s nest, the beaten keeper down, the heap lying, the waiting shells in the nest',
    fields.every(same) && b.st.time >= s.time && b.nest < 6 && b.guardDone && b.heapLeft === 7 && b.waitMeshes === s.waiting.length && b.state === 'play', JSON.stringify({ differ: fields.filter((k) => !same(k)), b }));
  // (seasons job, 5 Dec) a save made before version 2 (the same state as version 1: no catch count) still loads: the same descent, at its band, its catch from 0
  await ev((t) => { window.__game.descent.testing = true; /* (so the page going does not write its own save over this one) */ const o = JSON.parse(t); delete o.caught; o.v = 1; localStorage.setItem('oarfish.descent', JSON.stringify(o)); }, JSON.stringify(s));
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 }); await ev(helpers);
  const v1 = await ev(() => { const g = window.__game; return { id: g.descent.id, band: g.run.floor, segs: g.run.segs, deaths: g.descent.deaths, caught: g.descentState().caught, leaf: (g.descent.caughtBase || 0) + g.run.caught, state: g.run.state }; });
  check('a version-1 save (made before the catch count) is brought forward and continued: the same descent at its band, its catch counted from 0', v1.id === s.id && v1.band === s.band && v1.segs === s.fish.segs && v1.deaths === s.deaths && v1.caught === 0 && v1.state === 'play', JSON.stringify(v1));
  // a reload in the middle of a keeper's fight: the fight is undone, the fish at the nest with its live build
  const c = await ev(() => { const g = window.__game, T = window.T; g.newDescent(); T.hush(); T.grow(20); T.down(); T.hush(); T.grow(17); const k = g.guard; k.state.hp -= 2; k.state.danger = 0.9; T.headAt(k.pos.x + 6, k.pos.z); T.idle(0.5); g.saveNow('fight'); return { hp: k.state.hp, segs: g.run.segs, band: g.run.floor }; });
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 }); await ev(helpers);
  const d = await ev(() => { const g = window.__game, T = window.T; return { hp: g.guard.state.hp, done: g.guard.done, danger: g.guard.state.danger, segs: g.run.segs, band: g.run.floor, nest: +T.d(g.rig.pos, g.world.nest).toFixed(1) }; });
  check('closing the page mid-fight and opening it again: the fish at the nest with the build as saved, the keeper whole again (no skip, no cheese)', d.band === c.band && d.segs === c.segs && d.hp > c.hp && !d.done && d.nest < 6, JSON.stringify({ c, d }));
  // the Workbench's band jump marks the visit as testing: nothing is written over the real save
  const e = await ev(async () => { const g = window.__game, before = localStorage.getItem('oarfish.descent'); window.__leaf?.show?.('work'); document.querySelector('#dev-bands button[data-band="3"]').click(); g.setPaused(false); window.T.idle(0.5);
    const wrote = g.saveNow('after-jump'); document.getElementById('dev-savenow').click(); const msg = document.getElementById('dev-msg').textContent; dispatchEvent(new Event('pagehide'));
    return { testing: g.descent.testing, wrote, same: localStorage.getItem('oarfish.descent') === before, msg, band: g.run.floor }; });
  check('a Workbench band jump marks the visit as testing: the real save is not written (Save now says why, page hide writes nothing)', e.testing && !e.wrote && e.same && /Not saved/.test(e.msg) && e.band === 3, JSON.stringify(e));
  const w = await ev(() => { window.__leaf?.show?.('work'); document.getElementById('dev-wipe').click(); return { gone: localStorage.getItem('oarfish.descent') === null, has: window.__game.hasSave() }; });
  check('Wipe the save forgets it', w.gone && !w.has, JSON.stringify(w));
}

// ================================================================ title: Continue / New descent; ?title=0
if (want('title')) {
  await boot('?save=1', true);
  const id0 = await ev(() => { const g = window.__game, T = window.T; T.hush(); T.grow(20); T.down(); g.saveNow('t'); return g.descent.id; });
  await page.goto(url + '?title=1&save=1' + WQ, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__front?.ready === true && window.__ready === true', null, { timeout: 240000 });
  await page.keyboard.press('KeyQ'); await new Promise((r) => setTimeout(r, 1500));
  const t1 = await ev(() => { const F = window.__front, items = [...document.querySelectorAll('#front .menu button')].filter((b) => !b.hidden).map((b) => b.textContent); return { items, cur: F.cur, id: window.__game.descent.id, band: window.__game.run.floor }; });
  check('with a save the title page offers Continue (chosen) then New descent; the dive behind it is that descent, at its band', t1.items[0] === 'Continue' && t1.items[1] === 'New descent' && t1.cur === 'dive' && t1.id === id0 && t1.band === 1, JSON.stringify(t1));
  await shot('title-continue');
  const t2 = await ev(async () => { const F = window.__front; F.choose('new'); const asked = [...document.querySelectorAll('#front .menu button')].find((b) => b.dataset.go === 'new').textContent, kept = !!localStorage.getItem('oarfish.descent');
    F.choose('new'); await new Promise((r) => setTimeout(r, 300)); return { asked, kept, id: window.__game.descent.id, band: window.__game.run.floor, state: F.state, saved: localStorage.getItem('oarfish.descent') }; });
  check('New descent asks once (its words change, nothing wiped), then wipes the save and dives into a new descent at the first band', /Again/.test(t2.asked) && t2.kept && t2.id !== id0 && t2.band === 0 && t2.state === 'diving' && t2.saved === null, JSON.stringify(t2));
  await boot('?title=1&save=1', true); await page.keyboard.press('KeyQ'); await new Promise((r) => setTimeout(r, 1500));
  const t3 = await ev(() => [...document.querySelectorAll('#front .menu button')].filter((b) => !b.hidden).map((b) => b.textContent));
  check('with no save the title page reads Dive, as before (no New descent)', t3[0] === 'Dive' && !t3.includes('New descent') && t3.length === 5, JSON.stringify(t3));
  await boot('?save=1', true); const id1 = await ev(() => { const g = window.__game, T = window.T; T.hush(); T.grow(20); T.down(); g.saveNow('t'); return g.descent.id; });
  await boot('?title=0&save=1'); const t4 = await ev(() => ({ id: window.__game.descent.id, band: window.__game.run.floor, front: !!window.__front }));
  await boot('?title=0&save=1', true); const t5 = await ev(() => ({ id: window.__game.descent.id, band: window.__game.run.floor }));
  check('?title=0 continues the saved descent; with none it starts a new one', t4.id === id1 && t4.band === 1 && t5.id !== id1 && t5.band === 0, JSON.stringify({ t4, t5 }));
}

// ================================================================ bad saves: broken, old, future, partial
if (want('bad')) {
  const rows = [];
  for (const [name, text, band] of [['broken', '{"v":1,"band":', 0], ['old version', JSON.stringify({ v: 0, band: 3, seed: 5 }), 0], ['a future version', JSON.stringify({ v: 99, band: 3, seed: 5 }), 0], ['not an object', '"hello"', 0], ['partial', JSON.stringify({ v: 1, band: 2, seed: 4242 }), 2]]) {
    await page.goto(url + 'favicon.svg'); await ev((t) => localStorage.setItem('oarfish.descent', t), text);
    const e0 = errors.length; await boot('?save=1');
    const r = await ev(() => ({ band: window.__game.run.floor, state: window.__game.run.state, segs: window.__game.run.segs })); rows.push({ name, ...r, errors: errors.length - e0, want: band }); }
  check('a broken, old, future or wrong save is passed over without an error (a new descent); a partial one is filled in and continued', rows.every((x) => x.errors === 0 && x.state === 'play' && x.band === x.want), JSON.stringify(rows));
}
// ================================================================ world: a save from another world, or another revision of the frozen one
if (want('world')) {
  // a descent on band 2 with a heap lying, a waiting shell, a one-time find and a beaten keeper, saved
  const mk = async () => { await boot('?save=1', true); return ev(() => { const g = window.__game, T = window.T, D = g.descent; g.startRun(4242); T.hush(); T.grow(24);
    const S = Object.keys(g.SHELLS); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[2], seg: 21 }]; g.buildFish(24); T.down(); T.hush();
    g.discs.give(7); T.grow(18); g.guard.debug.fall(); T.idle(0.3); D.finds[1] = { shells: [0], spots: [], caches: [] };
    g.die('check'); T.idle(g.DEATH.fade + g.DEATH.hold + 0.2); g.discs.give(4); T.idle(0.3); g.saveNow('check');
    return { st: JSON.parse(localStorage.getItem('oarfish.descent')), id: g.worldId(), rev: g.frozenRev() }; }); };
  const reload = async (edit, arg) => { await page.goto(url + 'favicon.svg'); await ev(edit, arg); await boot('?save=1'); // (away first: the page going saves itself, over the edit)
    return ev(() => { const g = window.__game, T = window.T, D = g.descent; T.idle(1.2); const st = JSON.parse(localStorage.getItem('oarfish.descent'));
      return { moved: D.moved, given: D.heapGiven, heapMoved: D.heapMoved, band: g.run.floor, snap: D.snap, keepers: D.keepers, finds: D.finds, time: D.time, deaths: D.deaths, coat: g.discs.count, heapLeft: g.discs.heapLeft, heap: D.heap && { x: D.heap.x, z: D.heap.z },
        waiting: D.waiting.length, waitMeshes: g.waitMeshes.length, nest: +T.d(g.rig.pos, g.world.nest).toFixed(1), state: g.run.state, savedWorld: st?.world, worldNow: g.worldId(), free: D.heap ? (() => { const p = g.heapFree(D.heap.x, D.heap.z); return Math.hypot(p.x - D.heap.x, p.z - D.heap.z) < 0.01; })() : null }; }); };
  const a = await mk(); const s = a.st;
  console.log(`      (the world's id here: ${a.id}; the frozen file's revision: ${a.rev})`);
  check('the save names the world with the frozen file\'s revision (frozen:<name>@e<edits>-<hash>) or the generated seed', WQ ? /^frozen:130@e\d+-[0-9a-z]+$/.test(s.world) : s.world === 'gen:4242', s.world);
  // 1. another world: generated against frozen (or the reverse)
  const other = s.world.startsWith('gen:') ? 'frozen:130@e0-zzzz' : 'gen:4242';
  const b = await reload((w) => { const t = JSON.parse(localStorage.getItem('oarfish.descent')); t.world = w; localStorage.setItem('oarfish.descent', JSON.stringify(t)); }, other);
  check(`a save from another world (${other}) continued here: band, snapshot, keepers, time and deaths kept; the heap's 7 discs given back to the fish (4 + 7 on the coat, no heap); the waiting shell still waiting; one-time finds forgotten; at the nest; saved again with this world's id`,
    b.moved === 'other' && b.given === 7 && b.band === 1 && JSON.stringify(b.snap) === JSON.stringify(s.snap) && b.keepers['1'] === 'beaten' && b.time >= s.time && b.deaths === s.deaths && b.coat === 11 && b.heapLeft === 0 && !b.heap
      && b.waiting === s.waiting.length && b.waitMeshes === s.waiting.length && Object.keys(b.finds).length === 0 && b.nest < 6 && b.state === 'play' && b.savedWorld === b.worldNow, JSON.stringify({ other, b }));
  // 2. another revision of the same world, the heap where it was free: kept where it was
  await mk();
  const c = await reload(() => { const t = JSON.parse(localStorage.getItem('oarfish.descent')); t.world = t.world.split('@')[0] + '@e0-old'; localStorage.setItem('oarfish.descent', JSON.stringify(t)); });
  check('a save from another revision (a hand edit) with its heap on free bed: the heap stays where it lay (moved 0 m), its 7 discs lying; everything else as saved',
    c.moved === 'edited' && c.heapMoved === 0 && c.heapLeft === 7 && c.coat === 4 && c.keepers['1'] === 'beaten' && JSON.stringify(c.finds) === JSON.stringify(s.finds) && c.savedWorld === c.worldNow, JSON.stringify(c));
  // 3. another revision, the heap now inside something solid (the nearest standing thing of the band) and then in the rift: moved to the nearest free bed
  for (const where of ['solid', 'rift']) {
    await mk();
    const pos = await ev((where) => { const g = window.__game, w = g.world, h = g.descent.heap;
      if (where === 'rift') { const R = w.rift; return { x: w.goal.x, z: w.goal.z, inRift: R.in(w.goal.x, w.goal.z) }; }
      const c = w.solids.filter((c) => !c.off && c.top !== undefined && (c.r || 0) > 0.5).sort((a, b) => Math.hypot(a.x - h.x, a.z - h.z) - Math.hypot(b.x - h.x, b.z - h.z))[0]; return c ? { x: c.x, z: c.z, r: c.r } : null; }, where);
    const d = await reload((p) => { const t = JSON.parse(localStorage.getItem('oarfish.descent')); t.world = t.world.split('@')[0] + '@e1-moved'; t.heap.x = p.x; t.heap.z = p.z; localStorage.setItem('oarfish.descent', JSON.stringify(t)); }, pos);
    check(`a save from another revision with its heap now ${where === 'solid' ? 'inside a standing thing' : 'in the rift'}: moved to the nearest free bed (${d.heapMoved} m), its 7 discs lying there`,
      !!pos && d.moved === 'edited' && d.heapMoved > 0.4 && d.free === true && d.heapLeft === 7 && d.coat === 4, JSON.stringify({ pos, d }));
  }
}

// ================================================================ storage: the browser's storage throwing or refusing (the private preview's hosted page)
if (want('storage')) {
  const rows = [];
  for (const [name, init] of [
    ['localStorage itself throws', () => { Object.defineProperty(window, 'localStorage', { configurable: true, get() { throw new DOMException('The operation is insecure.', 'SecurityError'); } }); }],
    ['every read and write throws', () => { for (const m of ['getItem', 'setItem', 'removeItem', 'key', 'clear']) Storage.prototype[m] = function () { throw new DOMException('denied', 'SecurityError'); }; }],
    ['writes refused (full), reads empty', () => { Storage.prototype.setItem = function () { throw new DOMException('quota', 'QuotaExceededError'); }; Storage.prototype.getItem = function () { return null; }; }],
  ]) {
    const c2 = await browser.newContext({ viewport: { width: 1280, height: 760 } }); const errs = [];
    await c2.addInitScript(() => { window.__noNursery = true; }); await c2.addInitScript(init);
    const p2 = await c2.newPage(); p2.on('pageerror', (e) => errs.push(e.message)); p2.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) errs.push(m.text().slice(0, 200)); });
    const ids = [];
    for (let visit = 0; visit < 2; visit++) {
      await p2.goto(url + (visit ? '?title=1&save=1' : '?save=1') + WQ, { waitUntil: 'domcontentloaded' }); await p2.waitForFunction('window.__ready === true', null, { timeout: 240000 });
      if (visit) { await p2.waitForFunction('window.__front?.ready === true', null, { timeout: 60000 }).catch(() => {}); await p2.keyboard.press('KeyQ'); await new Promise((r) => setTimeout(r, 1200)); }
      const r = await p2.evaluate((visit) => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
        const menu = visit ? [...document.querySelectorAll('#front .menu button')].filter((b) => !b.hidden).map((b) => b.textContent) : null;
        if (visit && window.__front?.choose) { window.__front.choose('dive'); }
        g.sim(2, none()); const saved = g.saveNow('check'); g.discs.give(3); g.die('check'); g.sim(g.DEATH.fade + g.DEATH.hold + 0.5, none());
        const said = (g.saidLog || []).map((x) => x.text || x).join(' | '), toast = document.getElementById('hint')?.textContent || '';
        return { id: g.descent.id, band: g.run.floor, state: g.run.state, saved, has: g.hasSave(), menu, heap: g.discs.heapLeft, said: /sav(e|ing)|storage/i.test(said + toast) ? said + toast : '' }; }, visit);
      ids.push(r.id); rows.push({ name, visit, ...r });
    }
    rows.push({ name, errors: errs.length, err: errs.slice(0, 2).join(' | '), newEach: ids[0] !== ids[1] });
    await c2.close();
  }
  console.log(`      (${JSON.stringify(rows)})`);
  const plays = rows.filter((x) => x.visit !== undefined), ends = rows.filter((x) => x.visit === undefined);
  check('storage that throws or refuses: the page boots with no error, a dive runs, a death comes back at the nest with the heap, nothing is saved (and nothing said about it), the title page offers Dive (no Continue), and each visit is a new descent',
    plays.every((x) => x.state === 'play' && x.band === 0 && x.saved === false && x.has === false && x.heap === 3 && !x.said && (x.visit === 0 || (x.menu && x.menu[0] === 'Dive' && !x.menu.includes('Continue')))) && ends.every((x) => x.errors === 0 && x.newEach), JSON.stringify(rows));
}

// ================================================================ first: a brand-new visitor from a clean profile (teaching on, the nursery, no save)
if (want('first')) {
  const c3 = await browser.newContext({ viewport: { width: 1280, height: 760 } }); const errs = [], steps = [];
  const p3 = await c3.newPage(); p3.on('pageerror', (e) => errs.push(e.message)); p3.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  const still = async (name) => { if (!shotDir) return; await p3.evaluate(() => new Promise((r) => { window.__game?.snap?.(); requestAnimationFrame(() => requestAnimationFrame(r)); })); await new Promise((r) => setTimeout(r, 900)); await p3.screenshot({ path: path.join(shotDir, `first-${name}.png`) }); };
  // the shipped world, the front page, the early note, saving on (a real visitor's page; the checks' webdriver turns each of them off unless asked)
  await p3.goto(url + '?title=1&save=1&early=1&world=frozen', { waitUntil: 'domcontentloaded' }); await p3.waitForFunction('window.__front?.ready === true && window.__ready === true', null, { timeout: 240000 });
  await p3.keyboard.press('KeyQ'); await new Promise((r) => setTimeout(r, 1500));
  const s1 = await p3.evaluate(() => ({ menu: [...document.querySelectorAll('#front .menu button')].filter((b) => !b.hidden).map((b) => b.textContent), save: localStorage.getItem('oarfish.descent'), teach: window.__game.teach?.on }));
  steps.push(['1. the front page, a clean profile', s1]); await still('1-title');
  await p3.evaluate(() => window.__front.choose('dive')); await p3.waitForFunction('window.__front.state === "gone"', null, { timeout: 60000 }).catch(() => {});
  await new Promise((r) => setTimeout(r, 800));
  const s2 = await p3.evaluate(() => ({ note: !!window.__game.early?.open, paused: window.__game.paused }));
  steps.push(['2. Dive: the early-access note, the dive paused under it', s2]); await still('2-note');
  await p3.keyboard.press('Enter'); await new Promise((r) => setTimeout(r, 600));
  await p3.evaluate(() => { window.__hold = true; });
  const s3 = await p3.evaluate(() => { const g = window.__game; g.sim(1, { dir: null, amount: 1, vertical: 0, sprint: false }); return { note: !!g.early?.open, nursery: !!g.world.nursery, tut: g.tut.on, step: g.tut.step, band: g.run.floor, snap: g.descent.snap, id: g.descent.id, segs: g.run.segs }; });
  steps.push(['3. the dive begins in the nursery, on band 1, the snapshot empty', s3]); await still('3-nursery');
  // the nursery, played through quickly by script (as onboard2_check walks it, with no waits)
  const s4 = await p3.evaluate(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }, step = (dt, i = none) => g.sim(dt, i);
    const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    const to = (p, { seconds = 25, vertical = true, through = null } = {}) => { const s0 = g.tut.step; let lined = null;
      for (let t = 0; t < seconds && g.tut.step === s0 && g.tut.on; t += 0.1) { const h = g.rig.snout; let tx = p.x, tz = p.z;
        if (through) { const dx = h.x - p.x, dz = h.z - p.z, along = dx * through.ux + dz * through.uz, side = Math.hypot(dx - along * through.ux, dz - along * through.uz);
          if (lined !== p) { if (along < -2 && along > -7 && side < 1.2) lined = p; else { tx = p.x - through.ux * 5; tz = p.z - through.uz * 5; } }
          if (lined === p) { tx = p.x + through.ux * 4; tz = p.z + through.uz * 4; if (along > 3.5) { lined = null; break; } } }
        const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz) || 1; step(0.1, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, vertical: vertical ? Math.max(-1, Math.min(1, (p.y - h.y) * 1.5)) : 0 }); } };
    const hoop = (i, v) => { const h = g.world.nursery.hoops[i]; to(h, { vertical: v, through: h }); if (g.tut.step === i) g.tut.step = i + 1; };
    const wrap = (sc, secs = 14) => { const r = (g.rig.length + 0.8) / (Math.PI * 2); put(sc.x - r, Math.max(sc.y, g.world.height(sc.x, sc.z) + 1.6), sc.z, 0); step(0.3); for (let t = 0; t < secs && sc.left > 0; t += 0.1) step(0.1, { ...none, coil: 1 }); };
    hoop(0, false); g.tut.yaw = 1; step(0.2); hoop(1, true); hoop(2, true); step(1);
    const w = g.world; for (const i of [0, 1, 5]) { wrap(w.schools[i]); step(2); }
    const n = w.nursery, j = n.jar, a = n.dir, f = { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }; put(j.x - Math.sin(a) * 4, j.y + 1.2, j.z - Math.cos(a) * 4, a); step(0.2, f); step(1 / 60, { ...f, dashNow: true }); for (let i = 0; i < 8; i++) step(0.1, f);
    for (let t = 0; t < 20 && g.tut.on; t += 0.5) step(0.5); step(6);
    return { tutOn: g.tut.on, done: g.teach.done, jar: j.broken, segs: g.run.segs, shells: g.run.shells.map((x) => `${x.type}@${x.seg}`), discs: g.discs.count, snap: g.descent.snap, band: g.run.floor, saved: !!localStorage.getItem('oarfish.descent') }; });
  steps.push(['4. the nursery played through (hoops, the look, three swarms, the jar)', s4]); await still('4-after-nursery');
  // a few discs on the body if the nursery gave none (the death's heap is what is checked), then a death on band 1, away from the start
  const s5 = await p3.evaluate(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; const given = g.discs.count ? 0 : 6; if (given) g.discs.give(given);
    const sp = g.world.spawn, x = sp.x + 22, z = sp.z + 9; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), 1.2); g.snap(); g.sim(0.5, none);
    const carried = g.discs.count, at = { x: g.rig.pos.x, z: g.rig.pos.z }; g.die('first'); g.sim(0.4, none); return { given, carried, at, state: g.run.state, shells: g.run.shells.length }; });
  steps.push(['5. a death on band 1, 24 m from the start, carrying discs', s5]); await still('5-death');
  const s6 = await p3.evaluate(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; g.sim(g.DEATH.fade + g.DEATH.hold + 1.2, none);
    const sp = g.world.spawn, D = g.descent; return { state: g.run.state, segs: g.run.segs, shells: g.run.shells.length, waiting: D.waiting.length, waitMeshes: g.waitMeshes.length, fromStart: +Math.hypot(g.rig.pos.x - sp.x, g.rig.pos.z - sp.z).toFixed(1), nestStart: !!g.nestMade?.start,
      heap: g.discs.heapLeft, coat: g.discs.count, said: (g.saidLog || []).slice(-3).map((x) => x.text || x), deaths: D.deaths, saved: JSON.parse(localStorage.getItem('oarfish.descent') || 'null')?.deaths }; });
  steps.push(['6. back at the start nest: short, no shells (the snapshot is empty on band 1), the discs in a heap where it died', s6]); await still('6-back');
  const s7 = await p3.evaluate(() => { const g = window.__game, h = g.descent.heap, none = { dir: null, amount: 1, vertical: 0, sprint: false }; const a = 0.7; g.rig.reset(g.rig.pos.clone().set(h.x - Math.sin(a) * 8, g.world.height(h.x, h.z) + 1.6, h.z - Math.cos(a) * 8), a); g.cam.yaw = a + Math.PI; g.sim(0.3, none); return { heap: g.discs.heapLeft }; });
  steps.push(['7. the heap where the fish died', s7]); await still('7-heap');
  for (const [k, v] of steps) console.log(`      ${k}: ${JSON.stringify(v)}`);
  check('first visit: the front page offers Dive and no Continue (no save), teaching on', s1.menu[0] === 'Dive' && !s1.menu.includes('Continue') && !s1.menu.includes('New descent') && s1.save === null, JSON.stringify(s1));
  check('first visit: Dive opens the nursery on band 1 (the early note first), with an empty snapshot', s2.note && s3.nursery && s3.tut && s3.band === 0 && s3.snap.band === 0 && s3.snap.shells.length === 0, JSON.stringify({ s2, s3 }));
  check('first visit: the nursery played through ends the teaching, on band 1, the snapshot still empty', !s4.tutOn && s4.band === 0 && s4.snap.shells.length === 0, JSON.stringify(s4));
  check('first visit: a death on band 1 after it comes back at the start nest, at the starting length, with no shells and none waiting, the discs carried lying in a heap where it died, the death saved',
    s6.state === 'play' && s6.nestStart && s6.fromStart < 3 && s6.shells === 0 && s6.waiting === 0 && s6.waitMeshes === 0 && s6.heap === s5.carried && s6.coat === 0 && s6.deaths === 1 && s6.saved === 1, JSON.stringify({ s5, s6 }));
  check('first visit: no page error', !errs.length, errs.slice(0, 3).join(' | '));
  await c3.close();
}
check('no page error or console error in the whole run', !errors.length, errors.slice(0, 5).join(' | '));
console.log(`${failures ? `${failures} check(s) failed` : 'all passed'} in ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
