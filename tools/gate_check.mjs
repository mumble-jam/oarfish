// The ancestors' gate (the job "gate", 5 Dec; world.js ANCESTOR_GATE, chase.js mouthStep, main.js gateStep / sealHeld): a small scripted check, and stills.
//   node tools/gate_check.mjs [--shots dir]        (under the lock, as every browser run; CHROME=/usr/bin/google-chrome in this sandbox)
// On each band with a rift (world 4242, the chase on): the gate stands clear and outside the rift, its posts stop the fish, its carvings are dark
// while the keeper stands and lit once he is beaten; the rift stays shut after the fall until the fish comes to the gate; the swarm bursts out of the
// gate and dives into the rift; the way down then opens and the chase runs and arrives as chase_check expects. On band 1 also: bribed, it lights;
// "Rift: as before" still lights it and goes down the old way at once. A save made with the keeper beaten loads with the gate lit (the save's shape
// is unchanged by the gate). No console error. --shots: the gate on bands 1 and 4 in both cameras, dark and lit, from afar and near; the burst.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2' };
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
const args = process.argv.slice(2), shotsAt = args.includes('--shots') ? args[args.indexOf('--shots') + 1] : null;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const errors = [];
async function open(mode = 'point', { save = false, ctx = null } = {}) {
  ctx ||= await browser.newContext({ viewport: { width: 1100, height: 680 } });
  await ctx.addInitScript(([m, sv]) => { window.__noNursery = true; window.__chase = true; if (sv) window.__save = true; try { if (!localStorage.getItem('oarfish.feel')) localStorage.setItem('oarfish.feel', JSON.stringify({ mode: m })); } catch {} }, [mode, save]);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { errors.push(`[error] ${m.text().slice(0, 300)}`); console.log('[error]', m.text().slice(0, 300)); } });
  await page.goto(url + '?title=0' + (save ? '&save=1' : ''), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const V = g.THREE.Vector3;
    window.T = { none, V, idle: (s) => g.sim(s, none()), put(x, y, z, yaw = 0) { g.rig.reset(new V(x, y, z), yaw); g.snap(); },
      hush() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
      band(b, segs = 20) { g.startRun(4242); if (b) g.enterFloor(b, false); this.hush(); g.run.segs = segs; g.run.longest = segs; g.run.debt.whole = segs; g.run.food = 0; g.buildFish(segs); g.run.safe = 1e9; this.idle(0.5); },
      gate() { const G = g.world.gate; return G && { lit: +G.lit.toFixed(3), glow: +G.material.emissiveIntensity.toFixed(3), x: G.x, z: G.z, yaw: G.yaw }; },
      // inland of the gate, `d` metres, facing it
      before(d, up = 2.2) { const G = g.world.gate, x = G.x - G.fx * d, z = G.z - G.fz * d; this.put(x, g.world.height(x, z) + up, z, G.yaw); },
      // swim straight on (toward the gate) for s seconds
      swim(s, amount = 0.6) { const G = g.world.gate; g.sim(s, { ...none(), dir: new V(G.fx, 0, G.fz), amount }); },
      // the swarm's fish: how many are drawn, their mean place, how far that is from the gate and how far under the ledges
      swarm() { const M = g.riftChase.mouth, K = M.K; if (!K || !K.mesh.visible) return { shown: 0 }; const m = new g.THREE.Matrix4(), p = new V(), q = new g.THREE.Quaternion(), s = new V(); let n = 0, sx = 0, sy = 0, sz = 0;
        for (let i = 0; i < g.CHASE.swarm; i++) { K.mesh.getMatrixAt(i, m); m.decompose(p, q, s); if (s.x < 1e-3) continue; n++; sx += p.x; sy += p.y; sz += p.z; }
        if (!n) return { shown: 0 }; const G = g.world.gate, x = sx / n, y = sy / n, z = sz / n, w = g.world.wrap; return { shown: n, gateD: +Math.hypot(w(x - G.x), w(z - G.z)).toFixed(1), under: +(g.world.rift.ledgeY - y).toFixed(1), inRift: +g.world.rift.in(x, z).toFixed(1), state: M.state, t: +M.t.toFixed(2) }; },
      // the fish in at the rift's middle as a fish diving between its walls; stepped until it leaves play or 4 s pass
      dive() { const w = g.world.goal, r = g.world.rift; this.put(w.x, r.ledgeY - 3.6, w.z, Math.atan2(r.nx, r.nz)); let n = 0; while (g.run.state === 'play' && n++ < 240) g.sim(1 / 60, { ...none(), vertical: -1 }); return { state: g.run.state, y: +(g.rig.pos.y - r.ledgeY).toFixed(2) }; },
    }; });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => { window.__game.snap(); requestAnimationFrame(() => requestAnimationFrame(r)); }));

const page = await open();
// ---- 1. each band: dark, solid, held after the fall, lit, the burst, the way down
for (let band = 0; band < 4; band++) {
  const r = await page.evaluate((b) => { const g = window.__game, T = window.T; T.band(b); const out = { band: b + 1 };
    out.dark = T.gate(); out.sealedHeld0 = g.sealHeld();
    // solid: swim the head at a post from 6 m, at a fish's height; the head never gets inside it
    const G = g.world.gate, [px, pz] = G.posts[0], y = g.world.height(px, pz) + 1.8; T.put(px - G.fx * 6, y, pz - G.fz * 6, G.yaw); let least = 1e9;
    for (let i = 0; i < 180; i++) { g.sim(1 / 60, { ...T.none(), dir: new T.V(G.fx, 0, G.fz), amount: 1 }); least = Math.min(least, Math.hypot(g.world.wrap(g.rig.pos.x - px), g.world.wrap(g.rig.pos.z - pz))); }
    out.postGap = +least.toFixed(2);
    out.clear = { inRift: +Math.max(...G.posts.map(([x, z]) => g.world.rift.in(x, z))).toFixed(2), forced: G.forced };
    // the keeper falls: lit, the swarm not out, the rift still shut
    g.guard.debug.fall(); T.before(40); T.idle(3); out.lit = T.gate(); out.heldAfterFall = g.sealHeld(); out.swarmBefore = T.swarm().shown; out.diveShut = T.dive();
    // to the gate: the burst, then the call
    T.before(20); let fired = null, frames = []; for (let i = 0; i < 90 && !fired; i++) { T.swim(1 / 20); if (g.riftChase.mouth.state === 'burst') fired = +i; }
    for (const t of [0.25, 1.0, 1.8, 2.6]) { while (g.riftChase.mouth.t < t && g.riftChase.mouth.state === 'burst') g.sim(1 / 60, T.none()); frames.push(T.swarm()); }
    out.fired = fired; out.frames = frames; T.idle(1.5); out.called = g.gateCalled(); out.held = g.sealHeld();
    // down: the chase as chase_check expects (a chase, 12 to 20 s, the next band in play, toll paid on arrival)
    const segs0 = g.run.segs; const d = T.dive(); out.downState = d.state; out.toll = g.run.toll;
    let n = 0; while (g.run.state === 'chase' && n++ < 60 * 30) g.sim(1 / 60, T.none()); out.secs = g.riftChase.stats().secs; out.grew = g.run.chase?.grew;
    n = 0; while (g.run.state !== 'play' && n++ < 600) g.sim(1 / 60, T.none()); g.sim(1, T.none());
    out.after = { floor: g.run.floor + 1, state: g.run.state, segs: g.run.segs, expect: segs0 + (g.run.chase?.grew || 0) - out.toll };
    return out; }, band);
  console.log(`  band ${r.band}: ${JSON.stringify(r)}`);
  check(`band ${r.band}: the gate stands outside the rift, not forced, its carvings dark while the keeper stands, the rift shut`, r.dark && r.dark.lit === 0 && r.dark.glow === 0 && r.clear.inRift < -1 && !r.clear.forced, JSON.stringify([r.dark, r.clear]));
  check(`band ${r.band}: its post stops the fish (head never nearer its axis than 0.9 m)`, r.postGap >= 0.9, String(r.postGap));
  check(`band ${r.band}: lit once the keeper falls; the swarm not out yet; the rift stays shut (a dive at its middle is held over the ledges)`, r.lit.lit === 1 && r.lit.glow > 0.5 && r.heldAfterFall && r.swarmBefore === 0 && r.diveShut.state === 'play' && r.diveShut.y > 0, JSON.stringify([r.lit, r.heldAfterFall, r.swarmBefore, r.diveShut]));
  const [f0, f1, f2, f3] = r.frames;
  check(`band ${r.band}: the swarm bursts out of the gate as the fish comes near, and dives into the rift`, r.fired !== null && f0.shown >= 3 && f0.gateD < 4 && f1.shown > 20 && f2.shown > 20 && f3.shown > 5 && f3.inRift > 2 && f3.under > 2, JSON.stringify(r.frames));
  check(`band ${r.band}: then the way down is open, and the chase runs and arrives (12 to 20 s, the next band in play, the toll paid on arrival)`, r.called && !r.held && r.downState === 'chase' && r.secs >= 12 && r.secs <= 20.1 && r.after.floor === r.band + 1 && r.after.state === 'play' && r.after.segs === r.after.expect, JSON.stringify({ called: r.called, held: r.held, down: r.downState, secs: r.secs, after: r.after }));
}
// ---- 2. bribed: lit; the burst still asked for
{ const r = await page.evaluate(() => { const g = window.__game, T = window.T; T.band(0); g.guard.bribe(); T.before(40); T.idle(4); const lit = T.gate(), held = g.sealHeld(); T.before(20); for (let i = 0; i < 90 && g.riftChase.mouth.state !== 'burst'; i++) T.swim(1 / 20); const st = g.riftChase.mouth.state; T.idle(2.5); return { lit, held, st, called: g.gateCalled(), bribed: g.guard.bribed }; });
  check('band 1 bribed: the gate lights, the rift waits for it, the swarm bursts and the way opens', r.bribed && r.lit.lit === 1 && r.held && r.st === 'burst' && r.called, JSON.stringify(r)); }
// ---- 3. as before: the gate stands and lights; the old way down at once
{ const r = await page.evaluate(() => { const g = window.__game, T = window.T; g.riftWay.mode = 'before'; T.band(0); const dark = T.gate(); g.guard.debug.fall(); T.before(40); T.idle(3); const lit = T.gate(), held = g.sealHeld();
    T.before(10); T.swim(2); const swarm = T.swarm().shown; const d = T.dive(); g.sim(3, T.none()); const out = { dark, lit, held, swarm, state: d.state, floor: g.run.floor, chase: g.riftChase.on }; g.riftWay.mode = 'chase'; return out; });
  check('"Rift: as before": the gate stands and lights, no swarm, nothing held, the old cut and the next band', r.dark.lit === 0 && r.lit.lit === 1 && !r.held && r.swarm === 0 && r.state === 'descend' && r.floor === 1 && !r.chase, JSON.stringify(r)); }

// ---- 4. a save with the keeper beaten: the gate lit on loading; the shape of the save is the one from before the gate
{ const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 } }); const p = await open('point', { save: true, ctx });
  const a = await p.evaluate(() => { const g = window.__game; g.newDescent?.(); g.guard.debug.fall(); g.sim(1.5, window.T.none()); const why = g.saveNow('check'); const s = JSON.parse(localStorage.getItem('oarfish.descent') || 'null'); return { why, keepers: s?.keepers, keys: s ? Object.keys(s).sort().join() : null, version: s?.version }; });
  await p.reload({ waitUntil: 'domcontentloaded' }); await p.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  const b = await p.evaluate(() => { const g = window.__game; g.sim(0.2); const G = g.world.gate; return { band: g.run.floor, done: !!g.guard?.done, lit: +G.lit.toFixed(2), held: g.sealHeld(), moved: g.descent.moved ?? null, state: g.mouthState ?? g.riftChase.mouth.state }; });
  console.log('  save', JSON.stringify(a), '->', JSON.stringify(b));
  check('a save with the band\'s keeper beaten loads with the gate lit and the rift waiting for it (the save holds nothing new)', a.keepers && a.keepers[0] === 'beaten' && b.done && b.lit === 1 && b.held && b.state === 'wait' && !/gate/.test(a.keys), JSON.stringify({ a, b }));
  await ctx.close(); }

check('no console error through all of it', !errors.length, errors.slice(0, 5).join(' | '));

// ---- the stills
if (shotsAt) { fs.mkdirSync(shotsAt, { recursive: true });
  for (const mode of ['point', 'look']) {
    const p = mode === 'point' ? page : await open(mode);
    if (mode === 'look') await p.evaluate(() => window.__game.setMode('look', true));
    for (const band of [0, 3]) {
      const name = (k) => path.join(shotsAt, `gate-b${band + 1}-${mode}-${k}.png`);
      const view = async (d, k) => { await p.evaluate(([dd, m]) => { const g = window.__game, T = window.T, G = g.world.gate; T.before(dd, m === 'look' ? 2.8 : 2.2); g.cam.yaw = G.yaw + Math.PI; g.cam.pitch = m === 'look' ? 0.12 : g.cam.pitch; g.cam.ease = null; g.sim(0.3, T.none()); }, [d, mode]); await frame(p); await p.screenshot({ path: name(k) }); };
      await p.evaluate((b) => window.T.band(b), band);
      const far = mode === 'look' ? 32 : 24, near = mode === 'look' ? 13 : 6;
      await view(far, 'dark-far'); await view(near, 'dark-near');
      await p.evaluate(() => { const g = window.__game; g.guard.debug.fall(); window.T.before(60); window.T.idle(3); });
      await view(far, 'lit-far'); await view(near, 'lit-near');
      if (band === 0) { // the burst
        await p.evaluate((m) => { const g = window.__game, T = window.T, G = g.world.gate; T.before(m === 'look' ? 16 : 5); g.cam.yaw = G.yaw + Math.PI; g.cam.ease = null; for (let i = 0; i < 120 && g.riftChase.mouth.state !== 'burst'; i++) T.swim(1 / 30, 0.4); }, mode);
        for (const t of [0.5, 1.2, 2.0]) { await p.evaluate((tt) => { const g = window.__game; while (g.riftChase.mouth.t < tt && g.riftChase.mouth.state === 'burst') g.sim(1 / 60, window.T.none()); }, t); await frame(p); await p.screenshot({ path: name(`burst-${t}`) }); }
      }
      console.log('shots', band + 1, mode);
    } } }
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
