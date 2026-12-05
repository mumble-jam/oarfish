// The rift's chase (game/chase.js): a small scripted check, and the stills for the contact sheet.
//   node tools/chase_check.mjs [--shots dir]        (under the lock, as every browser run; CHROME=/usr/bin/google-chrome in this sandbox)
// For each of the four rifts (bands 1>2 … 4>5), at 20 segments, three fish go down: one that steers at the stragglers ('steer'), one that does
// nothing ('idle'), one that steers away from them, at the walls ('away'). Each: the chase's seconds, the stragglers eaten, the segments grown on
// the way down, the toll, the length it arrives with, that it arrives in the next band at its nest's side and the snapshot is written after the
// toll. Then: with the switch on "as before" the old way is untouched (the cut, the toll at once, no chase); the swarm stays in the ancestors' gate
// until the keeper is down and the fish comes to the gate, then bursts out (the job "gate"); real keys steer it in both cameras and with "Keep the oarfish straight"; a straggler eaten
// grows the body through addFood; no console error. --shots: stills along one chase for rifts 1>2 (both cameras) and 4>5.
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
async function open(mode = 'point', chase = true) {
  const ctx = await browser.newContext({ viewport: { width: 1100, height: 680 } });
  await ctx.addInitScript(([m, c]) => { window.__noNursery = true; if (c) window.__chase = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: m })); } catch {} }, [mode, chase]);
  if (process.env.OARFISH_WORLD) await ctx.addInitScript((m) => { window.__world = m; }, process.env.OARFISH_WORLD);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { errors.push(`[error] ${m.text().slice(0, 300)}`); console.log('[error]', m.text().slice(0, 300)); } });
  await page.goto(url + '?title=0', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const V = g.THREE.Vector3;
    window.T = { none, idle: (s) => g.sim(s, none()), put(x, y, z, yaw = 0) { g.rig.reset(new V(x, y, z), yaw); g.snap(); },
      hush() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
      // a band, the fish at `segs`, its keeper down, the fish over the rift's middle
      ready(band, segs = 20) { g.startRun(4242); if (band) g.enterFloor(band, false); this.hush(); g.run.segs = segs; g.run.longest = segs; g.run.debt.whole = segs; g.run.food = 0; g.buildFish(segs); g.run.safe = 1e9;
        if (g.guard && !g.guard.done) g.guard.debug.fall(); this.idle(3.5); g.gateCall.world = g.world; g.gateCall.called = true; }, // (the job "gate": the ancestors' gate has called, so the rift is open; its own check is tools/gate_check.mjs)
      // in at the rift's middle, as a fish diving between its walls; then stepped with `how` until the next band is in play
      down(how) { const w = g.world.goal, r = g.world.rift, out = { band: g.run.floor, segs0: g.run.segs };
        this.put(w.x, r.ledgeY - 3.6, w.z, Math.atan2(r.nx, r.nz)); g.sim(1 / 60, none());
        let n = 0; while (g.run.state === 'play' && n++ < 300) g.sim(1 / 60, { ...none(), vertical: -1 });
        out.s1 = g.run.state; out.owed = g.run.toll;
        for (let i = 0; i < 60 * 30 && g.run.state === 'chase'; i++) g.sim(1 / 60, this.pilot(how));
        out.chase = { ...g.run.chase }; out.stats = g.riftChase.stats(); out.pattern = g.riftChase.chase.fish.map((f) => f.eaten ? 1 : 0).join(''); out.groups = g.riftChase.chase.groups.map((q) => [q.u.toFixed(1), q.w.toFixed(1)].join(',')).join(' '); out.segsBottom = g.run.segs; out.drawnBottom = g.rig.spine.length;
        n = 0; while (g.run.state === 'descend' && n++ < 120) g.sim(1 / 60, none());
        out.floor = g.run.floor; out.after = g.run.segs; out.grew = g.run.chase?.grew; out.snapBand = g.descent.snap.band;
        g.sim(2, none()); out.state = g.run.state;
        const ns = g.world.nest; out.nestD = ns ? +Math.hypot(g.rig.pos.x - ns.x, g.rig.pos.z - ns.z).toFixed(1) : null;
        return out; },
      // carry on a chase paused for a still
      more(how, until) { const C = g.riftChase.chase; let i = 0; while (g.run.state === 'chase' && C.t < until && i++ < 3000) g.sim(1 / 60, this.pilot(how)); return { t: C.t, state: g.run.state }; },
      pilot(how) { const C = g.riftChase.chase, p = g.rig.pos;
        if (how === 'idle') return none();
        if (how === 'away') { let dx = p.x - C.x, dz = p.z - C.z; const l = Math.hypot(dx, dz); if (l < 0.5) { dx = C.tx; dz = C.tz; } else { dx /= l; dz /= l; } return { ...none(), dir: new V(dx, 0, dz), amount: 1 }; }
        // steer: at the straggler still ahead (below the head, shown) that asks the least sideways speed to reach as the fall brings it level
        let best = null, bd = 1e9; const s = g.rig.snout, fall = g.CHASE.rate;
        for (const f of C.fish) { if (f.eaten || f.shown < 0.2) continue; const dy = s.y - f.p.y; if (dy < -0.4 || dy > 14) continue; const dh = Math.hypot(f.p.x - s.x, f.p.z - s.z), need = dh / (Math.max(dy, 0) / fall + 0.25) + dy * 0.05; if (need < bd) { bd = need; best = f; } }
        if (!best) return none(); const dx = best.p.x - s.x, dz = best.p.z - s.z, dh = Math.hypot(dx, dz); if (dh < 0.25) return none();
        return { ...none(), dir: new V(dx / dh, 0, dz / dh), amount: Math.min(1, dh / 1.5) }; },
    }; });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => { window.__game.snap(); requestAnimationFrame(() => requestAnimationFrame(r)); }));

// ---- 1. the four rifts, three ways each
const page = await open();
const rows = [];
for (let band = 0; band < 4; band++) for (const how of ['steer', 'idle', 'away']) {
  const r = await page.evaluate(([b, h]) => { window.T.ready(b, 20); return window.T.down(h); }, [band, how]);
  rows.push({ how, ...r });
  console.log(`  rift ${band + 1}>${band + 2} ${how.padEnd(5)}  ${r.stats?.secs ?? '?'} s, ate ${r.stats?.fish}/${r.stats?.of} (food ${r.stats?.food}), grew ${r.grew}, toll ${r.owed}, ${r.segs0} -> ${r.after} segments, band ${r.floor + 1}, ${r.state}, nest ${r.nestD} m${how === 'steer' ? '  ' + r.pattern + '  ' + r.groups : ''}`);
}
check('every rift starts a chase where it used to start the cut (state chase, toll owed as before)', rows.every((r) => r.s1 === 'chase' && r.owed === (r.segs0 >= 20 ? 5 : r.owed)), JSON.stringify(rows.map((r) => [r.band, r.how, r.s1, r.owed])));
check('every chase lasts 12 to 20 s', rows.every((r) => r.stats.secs >= 12 && r.stats.secs <= 20.1), rows.map((r) => r.stats.secs).join());
check('every chase arrives in the next band, in play, at its nest\'s side, the snapshot written for that band', rows.every((r) => r.floor === r.band + 1 && r.state === 'play' && r.snapBand === r.band + 1 && r.nestD !== null && r.nestD < 25), JSON.stringify(rows.map((r) => [r.floor, r.state, r.snapBand, r.nestD])));
check('the toll is paid on arrival, after the chase, at its old size: arrive = mouth + grown - toll', rows.every((r) => r.after === r.segs0 + r.grew - r.owed), JSON.stringify(rows.map((r) => [r.segs0, r.grew, r.owed, r.after])));
const by = (h) => rows.filter((r) => r.how === h);
check('a fish that steers at the stragglers grows clearly more than one that lets go (every rift)', [0, 1, 2, 3].every((b) => by('steer')[b].grew >= by('idle')[b].grew + 2), JSON.stringify([0, 1, 2, 3].map((b) => [by('steer')[b].grew, by('idle')[b].grew, by('away')[b].grew])));
check('a fish that does nothing still arrives safely with a little (at least one straggler eaten)', by('idle').every((r) => r.stats.fish >= 1 && r.after > 0), JSON.stringify(by('idle').map((r) => r.stats.fish)));
check('a good chase grows about the toll or a little less (steer: at least 40% of the toll on every rift, 60% on most, never more than it)', by('steer').every((r) => r.grew >= 0.4 * r.owed && r.grew <= r.owed) && by('steer').filter((r) => r.grew >= 0.6 * r.owed).length >= 3, JSON.stringify(by('steer').map((r) => [r.grew, r.owed])));
check('steering away from them eats the fewest', [0, 1, 2, 3].every((b) => by('away')[b].stats.fish <= by('steer')[b].stats.fish), '');

// ---- 2. as before: the switch off; the old way untouched
{ const s = await page.evaluate(() => { const g = window.__game, T = window.T; g.riftWay.mode = 'before'; T.ready(0, 20); const w = g.world.goal, r = g.world.rift;
    T.put(w.x, r.ledgeY - 3.6, w.z, 0); let n = 0; while (g.run.state === 'play' && n++ < 300) g.sim(1 / 60, { ...T.none(), vertical: -1 });
    const s1 = g.run.state, drawn = g.rig.spine.length, toll = g.run.toll, chaseOn = g.riftChase.on; g.sim(3, T.none()); const out = { s1, toll, chaseOn, floor: g.run.floor, segs: g.run.segs, state: g.run.state, shown: g.riftChase.group.visible };
    g.riftWay.mode = 'chase'; return out; });
  check('with the switch on "as before": the cut and the old toll at once, no chase, the next band in 3 s', s.s1 === 'descend' && !s.chaseOn && s.toll === 5 && s.floor === 1 && s.segs === 15 && s.state === 'play' && !s.shown, JSON.stringify(s)); }

// ---- 3. the swarm in the ancestors' gate (the job "gate": it replaced the swarm that waited at the mouth)
{ const s = await page.evaluate(() => { const g = window.__game, T = window.T; g.startRun(4242); T.hush(); g.run.safe = 1e9; const G = g.world.gate, M = g.riftChase.mouth;
    const at = (d) => { const x = G.x - G.fx * d, z = G.z - G.fz * d; T.put(x, g.world.height(x, z) + 2.2, z, G.yaw); };
    at(8); T.idle(1); const sealed = M.state;
    g.guard.debug.fall(); at(40); T.idle(5); const waits = M.state, hidden = !M.shown;
    at(8); T.idle(0.6); const burst = M.state, shown = M.shown; T.idle(2); const called = g.gateCalled();
    return { sealed, waits, hidden, burst, shown, called }; });
  check('the swarm does not come out while the keeper stands, nor once he is down until the fish comes to the gate; then it bursts out and the way opens', s.sealed === 'wait' && s.waits === 'wait' && s.hidden && s.burst === 'burst' && s.shown && s.called, JSON.stringify(s)); }

// ---- 4. real keys steer it: both cameras, and with "Keep the oarfish straight"
for (const [mode, straight] of [['point', false], ['look', false], ['look', true]]) {
  const s = await page.evaluate(([m, st]) => { const g = window.__game, T = window.T; g.setMode?.(m); g.feel.straight = st; T.ready(0, 20); const w = g.world.goal, r = g.world.rift;
    T.put(w.x, r.ledgeY - 3.6, w.z, 0); let n = 0; while (g.run.state === 'play' && n++ < 300) g.sim(1 / 60, { ...T.none(), vertical: -1 });
    g.sim(1); const C = g.riftChase.chase; return { state: g.run.state, x: g.rig.pos.x, z: g.rig.pos.z, cx: C.x, cz: C.z, mode: g.feel.mode }; }, [mode, straight]);
  await page.keyboard.down('KeyD');
  const t = await page.evaluate(() => { const g = window.__game; g.sim(1.5); const C = g.riftChase.chase; return { state: g.run.state, off: +Math.hypot(g.rig.pos.x - C.x, g.rig.pos.z - C.z).toFixed(2) }; });
  await page.keyboard.up('KeyD');
  const e = await page.evaluate(() => { const g = window.__game; let n = 0; while (g.run.state !== 'play' && n++ < 1800) g.sim(1 / 60); g.feel.straight = false; return { state: g.run.state, floor: g.run.floor }; });
  check(`real keys steer the falling fish (${mode} camera${straight ? ', kept straight' : ''}) and it arrives`, s.state === 'chase' && t.state === 'chase' && t.off > 1.2 && e.state === 'play' && e.floor === 1, JSON.stringify({ s: { state: s.state, mode: s.mode }, t, e }));
}
await page.evaluate(() => window.__game.setMode?.('point'));

// ---- 5. a straggler eaten grows the body the normal way, and nothing hurts in the chase
{ const s = await page.evaluate(() => { const g = window.__game, T = window.T; T.ready(1, 12); const caught0 = g.run.caught; const r = T.down('steer'); return { ate: r.stats.fish, caught: g.run.caught - caught0, food: r.stats.food, grew: r.grew, safe: g.game?.safe?.() }; });
  check('what is eaten goes through addFood (the dive\'s caught count rises by the stragglers\' worth)', s.caught >= Math.floor(s.food * s.ate / 60) - 1 && s.ate > 0, JSON.stringify(s)); }

check('no console error through all of it', !errors.length, errors.slice(0, 5).join(' | '));

// ---- the stills
if (shotsAt) { fs.mkdirSync(shotsAt, { recursive: true });
  for (const [band, mode] of [[0, 'point'], [0, 'look'], [3, 'point']]) {
    const p = mode === 'point' ? page : await open(mode);
    const name = (k) => path.join(shotsAt, `rift${band + 1}-${mode}-${k}.png`);
    await p.evaluate(([b, m]) => { const g = window.__game, T = window.T; g.setMode?.(m); T.ready(b, 20); const w = g.world.goal, r = g.world.rift; const yaw = Math.atan2(r.nx, r.nz); T.put(w.x - r.nx * 22, r.y + 4.5, w.z - r.nz * 22, yaw); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.45; g.cam.ease = null; g.sim(0.4, { ...T.none(), dir: new g.THREE.Vector3(r.nx, 0, r.nz), amount: 0.3 }); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.45; }, [band, mode]);
    await frame(p); await p.screenshot({ path: name('0mouth') });
    await p.evaluate(() => { const g = window.__game, T = window.T, w = g.world.goal, r = g.world.rift; T.put(w.x, r.ledgeY - 3.6, w.z, Math.atan2(r.nx, r.nz)); let n = 0; while (g.run.state === 'play' && n++ < 300) g.sim(1 / 60, { ...T.none(), vertical: -1 }); });
    for (const [k, t] of [['1early', 2], ['2middle', 7], ['3late', 12]]) { await p.evaluate((tt) => window.T.more('steer', tt), t); await frame(p); await p.screenshot({ path: name(k) }); }
    await p.evaluate(() => { const g = window.__game; let n = 0; while (g.run.state !== 'arrive' && n++ < 2400) g.sim(1 / 60, window.T.pilot('steer')); g.sim(0.6, window.T.none()); });
    await frame(p); await p.screenshot({ path: name('4arrival') }); console.log('shots', band, mode);
  } }
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
