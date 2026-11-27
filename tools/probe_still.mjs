// Measures what a fish with its hands off the controls does over the places that ask it to hold still: the hermit crabs' market table, the
// goby burrows, the cleaning stations (a deeper band's and the reef head's) and the puffer's calm middle. For each it prints the speeds the
// rule reads (rig.speed, the speed the fish's swim is set to; and the head's real speed, world.react.speed) and whether the rule was met.
//   node tools/probe_still.mjs [market|burrow|clean|circle …]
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 500 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.evaluate(() => { window.__hold = true; const g = window.__game; window.f2 = (v) => +(+v).toFixed(2);
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); } };
  // a swim along `yaw` that lets go (or goes on) when `at(g)` first says so; then hands off for `after` seconds. log(g) is read every 0.25 s
  window.P = { run(start, yaw, amount, at, after, log, hold = null, sprint = false) { const T = window.T, d = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }; T.put(start.x, g.world.height(start.x, start.z) + 1.6, start.z, yaw); g.sim(0.3, { ...T.none(), dir: d, amount, sprint });
    let t = 0; for (; t < 20 && !at(g); t += 1 / 60) g.sim(1 / 60, { ...T.none(), dir: d, amount, sprint }); const rows = [];
    for (let s = 0; s < after; s += 0.25) { rows.push(log(g, s)); g.sim(0.25, hold ? hold(g) : T.none()); } return { swum: +t.toFixed(2), rows }; } };
});
const ev = (fn, arg) => page.evaluate(fn, arg);
const want = process.argv.slice(2), on = (k) => !want.length || want.includes(k);
const f2 = (v) => +(+v).toFixed(2);

if (on('market')) {
  // a body of 16 with a shell on segment 15 (the rearmost slot) swims across the table along the line of crabs, its head straight over the table's
  // middle; it lets go when that segment is `x` metres short of the middle (negative: already past), at a plain swim and at the slowest
  const r = await ev(() => { const g = window.__game, T = window.T, out = [];
    for (const [amount, sprint] of [[1, false], [0, false], [1, true]]) for (const x of [6, 4, 3, 2, 1, 0, -1]) {
      g.startRun(4242); g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.sim(0.2, T.none());
      const sd = window.__sand, tb = sd.debug.table, f = sd.debug.foot, sh = () => g.run.shells.find((s) => s.type === 'horn'), yaw = Math.atan2(f.x - tb.x, f.z - tb.z) + Math.PI / 2;
      const seg = sh().seg, along = (j) => (tb.x - j.x) * Math.sin(yaw) + (tb.z - j.z) * Math.cos(yaw); // metres the point still has to go to be level with the table's middle
      const start = { x: tb.x - Math.sin(yaw) * 26, z: tb.z - Math.cos(yaw) * 26 };
      let speeds = [], dists = [], reach = tb.size + 0.45, inside = 0, most = 0;
      const res = window.P.run(start, yaw, amount, (g) => along(g.rig.joints[seg]) <= x, 8, (g, s) => {
        const j = g.rig.joints[Math.min(seg, g.rig.joints.length - 1)], d = Math.hypot(j.x - tb.x, j.z - tb.z); speeds.push([f2(g.rig.speed), f2(g.world.react.speed)]); dists.push(f2(d));
        if (d < reach && g.rig.speed < 1.4) inside += 0.25; return { s, d: f2(d), rig: f2(g.rig.speed), head: f2(g.world.react.speed), hold: f2(sd.state.market.hold), busy: !!sd.state.market.busy || sd.state.market.trades > 0 }; }, null, sprint);
      const traded = res.rows.find((r) => r.busy);
      out.push({ amount, sprint, x, seg, reach: f2(reach), traded: traded ? traded.s : null, swum: res.swum, maxHold: Math.max(...res.rows.map((r) => r.hold)), speeds: speeds.slice(0, 12).map((s) => s.join('/')).join(' '), dists: dists.slice(0, 16).join(' ') });
    } return out; });
  console.log('MARKET (table reach is size + 0.45; trade needs rig.speed < 1.4 with the shell segment inside it for 1.2 s)');
  for (const o of r) console.log(JSON.stringify(o));
  // a fish that steers onto the table and stops there: swims slowly up, its shell segment just short of the middle, and then is left; and the
  // same, with the player nudging it gently back toward the table (the pointer's gentle approach)
  const r2 = await ev(() => { const g = window.__game, T = window.T, out = [];
    g.startRun(4242); g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.sim(0.2, T.none());
    const sd = window.__sand, tb = sd.debug.table, seg = g.run.shells[0].seg; out.push({ table: { size: f2(tb.size) }, joints: g.rig.joints.length, seg });
    // head held at idle over the table for 10 s: how far does the creep take each point?
    const yaw = 0.7; T.put(tb.x, g.world.height(tb.x, tb.z) + 1.6, tb.z, yaw); const j0 = g.rig.joints[seg].clone(), h0 = g.rig.snout.clone(); const rows = [];
    for (let s = 0; s <= 10; s += 1) { rows.push({ s, head: f2(Math.hypot(g.rig.snout.x - h0.x, g.rig.snout.z - h0.z)), seg: f2(Math.hypot(g.rig.joints[seg].x - j0.x, g.rig.joints[seg].z - j0.z)), rig: f2(g.rig.speed), real: f2(g.world.react.speed) }); g.sim(1, T.none()); }
    out.push({ creep: rows }); return out; });
  for (const o of r2) console.log(JSON.stringify(o));
  // swum across without letting go, through the middle and to one side, at the slowest swim, a plain swim and a sprint; and held there with the
  // pointer (the right button on the table's middle) for 16 s
  const r3 = await ev(() => { const g = window.__game, T = window.T, out = [];
    const setup = () => { g.startRun(4242); g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.giveShell('fan'); g.giveShell('spire'); g.sim(0.2, T.none()); return window.__sand; };
    for (const [amount, sprint] of [[0, false], [0.5, false], [1, false], [1, true]]) for (const off of [0, 0.8]) { const sd = setup(), tb = sd.debug.table, yaw = 0.4, d = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
      const sx = tb.x - d.x * 14 + d.z * off, sz = tb.z - d.z * 14 - d.x * off; T.put(sx, g.world.height(sx, sz) + 1.6, sz, yaw); g.sim(12, { ...T.none(), dir: d, amount, sprint });
      out.push({ cross: { amount, sprint, off }, trades: sd.state.market.trades + (sd.state.market.busy ? 1 : 0), shells: g.run.shells.length }); }
    for (const yaw0 of [0.4, 2.4]) { const sd = setup(), tb = sd.debug.table, d = { x: Math.sin(yaw0), y: 0, z: Math.cos(yaw0) }; T.put(tb.x - d.x * 10, g.world.height(tb.x, tb.z) + 1.6, tb.z - d.z * 10, yaw0); let when = null;
      for (let s = 0; s < 16 && when == null; s += 1 / 30) { const dx = tb.x - g.rig.pos.x, dz = tb.z - g.rig.pos.z, dd = Math.hypot(dx, dz);
        g.sim(1 / 30, dd > 0.7 ? { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, gentle: true, amount: Math.max(0, Math.min(1, (dd - 0.7) / 5.5)), sprint: dd > 9.5 } : T.none()); if (sd.state.market.busy || sd.state.market.trades) when = +s.toFixed(1); }
      out.push({ pointer: yaw0, traded: when }); }
    return out; });
  for (const o of r3) console.log(JSON.stringify(o));
}
if (on('burrow')) {
  const r = await ev(() => { const g = window.__game, T = window.T, out = [];
    g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); const sd = window.__sand, q = g.world.quiet.sandflat, B = sd.debug.burrows[0], b = q.burrows[0], a = Math.atan2(q.x - b.x, q.z - b.z);
    // swim in at a plain swim and at the slowest, straight toward the burrow, and let go 7 m out; then hands off 25 s
    for (const amount of [1, 0]) { g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); const sd = window.__sand, B = sd.debug.burrows[0];
      const start = { x: b.x + Math.sin(a) * 22, z: b.z + Math.cos(a) * 22 }; const dig0 = B.dig;
      const res = window.P.run(start, a + Math.PI, amount, (g) => Math.hypot(g.rig.snout.x - b.x, g.rig.snout.z - b.z) < 8, 24, (g, s) => { g.run.safe = 0; g.run.hush = 0; return { s, d: f2(Math.hypot(g.rig.snout.x - b.x, g.rig.snout.z - b.z)), rig: f2(g.rig.speed), real: f2(g.world.react.speed), mood: B.mood, dig: f2(B.dig), given: B.given }; });
      out.push({ amount, swum: res.swum, rows: res.rows.filter((r, i) => i % 4 === 0) }); }
    return out; });
  console.log('BURROW (the work counts while the head is within 9 m and rig.speed < 0.9; a fright: within 1.6 m, or within 6 m faster than 2.6)');
  for (const o of r) console.log(JSON.stringify(o));
}
if (on('clean')) {
  // a deeper band's station: coil round it, let go, and watch how still the head is (CLEAN.still 0.9 on the head's real speed)
  const r = await ev(() => { const g = window.__game, T = window.T, out = [];
    g.startRun(4242); g.enterFloor(1, false); g.run.safe = 1e9; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } g.sim(0.2, T.none());
    const st = g.world.react.stations[0]; out.push({ station: !!st });
    if (!st) return out;
    const r = (g.rig.length + 0.8) / (Math.PI * 2), yaw = 0.3; T.put(st.x - Math.cos(yaw) * r, st.top + 1.2, st.z + Math.sin(yaw) * r, yaw);
    g.sim(2.5, { ...T.none(), coil: 1 }); const rows = [];
    for (let s = 0; s < 9; s += 0.5) { rows.push({ s, rig: f2(g.rig.speed), real: f2(g.world.react.speed), share: f2(st.whole.share), on: st.on, k: f2(st.k) }); g.sim(0.5, T.none()); }
    out.push({ rows }); return out; });
  console.log('CLEANING STATION (band 2): coiled round it, then hands off');
  for (const o of r) console.log(JSON.stringify(o));
}
if (on('circle')) {
  const r = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); const sd = window.__sand, c = sd.debug.circle.object.position, rows = [];
    T.put(c.x, g.world.height(c.x, c.z) + 1.6, c.z, 0.5); for (let s = 0; s < 4; s += 0.5) { rows.push({ s, rig: f2(g.rig.speed), real: f2(g.world.react.speed), d: f2(Math.hypot(g.rig.snout.x - c.x, g.rig.snout.z - c.z)) }); g.sim(0.5, T.none()); } return rows; });
  console.log('CIRCLE (calm middle: head within 1.5x the circle, rig.speed < 1.0, 1.2 s)');
  console.log(JSON.stringify(r));
}

if (want.includes('tracks')) {
  // every joint's place against the table's middle, 30 times a second, for runs of every kind: released at a plain swim and at the slowest at
  // `x` metres before the shell's segment reaches the middle; swum across without letting go at the slowest, a plain swim and a sprint, through
  // the middle and off to the side; and held there by the pointer (right button on the table's middle). Written to /tmp/hermit-tracks.json
  const runs = await ev(() => { const g = window.__game, T = window.T, out = [];
    const setup = () => { g.startRun(4242); g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.giveShell('fan'); g.giveShell('spire'); g.sim(0.2, T.none()); return window.__sand.debug.table; };
    const tb0 = setup(), segs = g.run.shells.map((s) => s.seg);
    const rec = (tb) => ({ v: f2(g.rig.speed), j: g.rig.joints.map((j) => [f2(j.x - tb.x), f2(j.z - tb.z)]) });
    for (const [kind, amount, sprint] of [['release', 1, false], ['release', 0, false], ['release', 1, true]]) for (const turn of [0, 1.1]) for (const x of [-2, -1, 0, 1, 2, 3, 4, 5, 6, 7]) {
      const tb = setup(), yaw = 0.4 + turn, seg = 15, along = (j) => (tb.x - j.x) * Math.sin(yaw) + (tb.z - j.z) * Math.cos(yaw), d = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
      T.put(tb.x - d.x * 24, g.world.height(tb.x, tb.z) + 1.6, tb.z - d.z * 24, yaw); const inp = { ...T.none(), dir: d, amount, sprint }; g.sim(0.5, inp);
      for (let t = 0; t < 20 && along(g.rig.joints[seg]) > x; t += 1 / 60) g.sim(1 / 60, inp);
      const fr = []; for (let s = 0; s < 7; s += 1 / 30) { fr.push(rec(tb)); g.sim(1 / 30, T.none()); } out.push({ kind, amount, sprint, turn, x, size: tb.size, segs, fr }); }
    for (const amount of [0, 0.5, 1]) for (const sprint of [false, true]) for (const off of [0, 0.7, 1.3]) { if (sprint && amount < 1) continue;
      const tb = setup(), yaw = 0.4, d = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, sx = tb.x - d.x * 14 + d.z * off, sz = tb.z - d.z * 14 - d.x * off;
      T.put(sx, g.world.height(sx, sz) + 1.6, sz, yaw); const inp = { ...T.none(), dir: d, amount, sprint }, fr = [];
      for (let s = 0; s < 16; s += 1 / 30) { fr.push(rec(tb)); g.sim(1 / 30, inp); } out.push({ kind: 'cross', amount, sprint, off, size: tb.size, segs, fr }); }
    for (const yaw0 of [0.4, 2.4]) { const tb = setup(), d = { x: Math.sin(yaw0), y: 0, z: Math.cos(yaw0) }; T.put(tb.x - d.x * 10, g.world.height(tb.x, tb.z) + 1.6, tb.z - d.z * 10, yaw0); const fr = [];
      for (let s = 0; s < 16; s += 1 / 30) { fr.push(rec(tb)); const dx = tb.x - g.rig.pos.x, dz = tb.z - g.rig.pos.z, dd = Math.hypot(dx, dz);
        g.sim(1 / 30, dd > 0.7 ? { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, gentle: true, amount: Math.max(0, Math.min(1, (dd - 0.7) / 5.5)), sprint: dd > 9.5 } : T.none()); }
      out.push({ kind: 'pointer', yaw0, size: tb.size, segs, fr }); }
    return { len: g.rig.length, n: g.rig.joints.length, runs: out }; });
  fs.writeFileSync('/tmp/hermit-tracks.json', JSON.stringify(runs)); console.log('tracks', runs.runs.length, 'body', runs.len, 'joints', runs.n);
}
await browser.close(); server.close();
console.log('done');
