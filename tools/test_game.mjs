// Scripted checks of every mechanic in headless Chrome, plus screenshots.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { audit } from './audit_fn.mjs';
import { mixChecks } from './mix_checks.mjs';
import { feelChecks } from './feel_checks.mjs';
import { magnetChecks } from './magnet_checks.mjs';
import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const shots = process.argv.includes('--shots');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function open(vp, touch = false) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript(() => { window.__noNursery = true; });
  await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // made on the plate camera, the default when this was written: ask for it, unless a camera was chosen in this page
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  await page.evaluate(() => { window.__hold = true; });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const snap = async (page, name) => { if (!shots) return; await page.evaluate(() => { const g = window.__game; g.run.safe = 0; g.sim(0.02, window.T ? window.T.none() : undefined); }); await frame(page); await page.screenshot({ path: out(name) }); };

const page = await open({ width: 1440, height: 820 });
// helpers that live in the page
await page.evaluate(() => {
  const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = {
    none,
    put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    // put down `dx`, `dz` metres from the start and `lift` over the bed there. The start is the middle of the band, and a band says how wide it is (world.size), so no check holds a bare 72 or 144
    from(dx, dz, lift, yaw = 0) { const s = g.world.spawn, x = s.x + dx, z = s.z + dz; this.put(x, g.world.height(x, z) + lift, z, yaw); },
    // park the fish so that a coil to the left is centred on (cx, cz)
    aroundPoint(cx, y, cz, yaw = 0) { const r = (g.rig.length + 0.8) / (Math.PI * 2); this.put(cx - Math.cos(yaw) * r, y, cz + Math.sin(yaw) * r, yaw); },
    coil(seconds, tight = false) { g.sim(seconds, { ...none(), coil: 1, tight }); },
    idle(seconds) { g.sim(seconds, none()); },
    swim(seconds, dx, dz, extra = {}) { g.sim(seconds, { ...none(), dir: { x: dx, y: 0, z: dz }, ...extra }); },
    swarm(tier) { g.sim(0.05, none()); return g.world.schools.find((s) => s.tier === tier && s.left > 0 && !s.kind); }, // one of the plain sort
    toward(b, secs, stop = 0) { for (let t = 0; t < secs; t += 0.1) { const dx = b.x - g.rig.pos.x, dz = b.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; if (d < stop) break; g.sim(0.1, { ...none(), dir: { x: dx / d, y: 0, z: dz / d }, vertical: Math.max(-1, Math.min(1, (b.y - g.rig.pos.y) * 1.5)) }); } },
    safeOff() { g.run.safe = 0; },
  };
});
const ev = (fn, arg) => page.evaluate(fn, arg);

// 1. boot
let s = await ev(() => { const g = window.__game; return { segs: g.run.segs, len: +g.rig.length.toFixed(2), floor: g.world.floor.name, stats: g.world.stats, state: g.run.state, bones: g.rig.spine.length }; });
check('boots into the first band', s.state === 'play' && s.segs === 10 && s.bones === 10, JSON.stringify(s));
await ev(() => window.T.idle(1)); await snap(page, 'g-start');

// 2. holding a coil key anywhere near a small swarm wraps it, with no careful placement
s = await ev(() => { const g = window.__game, T = window.T; const sw = T.swarm('s'); const out = [];
  for (const [ox, oz, yaw] of [[2.6, 0.9, 1.1]]) { T.put(sw.x + ox, sw.hy, sw.z + oz, yaw); T.idle(0.8); const before = { segs: g.run.segs, caught: g.run.caught }; let t = 0, prog = 0; while (sw.left > 0 && t < 9) { T.coil(0.1); t += 0.1; prog = Math.max(prog, sw.progress); } T.idle(1.2); out.push({ before, t: +t.toFixed(1), left: sw.left, n: sw.n, prog: +prog.toFixed(2), segs: g.run.segs, caught: g.run.caught, can: sw.can, orbit: +sw.orbit.toFixed(2), fit: +sw.fit.toFixed(2) }); }
  return out[0]; });
check('holding coil near a small swarm wraps and takes it whole', s.left === 0 && s.caught === s.before.caught + s.n, JSON.stringify(s));
check('eating grows the body', s.segs > s.before.segs, `${s.before.segs} → ${s.segs} segments`);
// ...and so does circling it loosely by steering, from an off-centre start
s = await ev(() => { const g = window.__game, T = window.T; const sw = T.swarm('s'); T.put(sw.x - 1.9, sw.hy, sw.z + 1.3, 2.4); T.idle(0.8); let t = 0, ang = 0; while (sw.left > 0 && t < 12) { // steer at a point that circles the swarm a quarter-turn ahead of the fish, sloppily
    const a = Math.atan2(g.rig.snout.x - sw.x, g.rig.snout.z - sw.z) + 1.25, R = 1.25 + 0.35 * Math.sin(t * 3); const tx = sw.x + Math.sin(a) * R, tz = sw.z + Math.cos(a) * R; const dx = tx - g.rig.pos.x, dz = tz - g.rig.pos.z, d = Math.hypot(dx, dz);
    g.sim(0.05, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.5 }); t += 0.05; } T.idle(1.2); return { t: +t.toFixed(1), left: sw.left }; });
check('a loose, wobbly circle steered by hand also takes it', s.left === 0, JSON.stringify(s));
// with the assist off, the same sloppy circle is not enough but a careful one is
s = await ev(() => { const g = window.__game, T = window.T; g.feel.assist = 0; const sw = T.swarm('s'); T.aroundPoint(sw.x, sw.hy, sw.z, 0); T.idle(0.6); let t = 0; while (sw.left > 0 && t < 10) { T.aroundPoint; T.coil(0.1); t += 0.1; } const careful = sw.left; g.feel.assist = 0.6; return { careful, t: +t.toFixed(1) }; });
console.log('      (assist off, plain widest coil centred by hand: swarm left =', s.careful, 'after', s.t, 's)');
await snap(page, 'g-after-catch');

// 4. the great swarm cannot be taken yet
s = await ev(() => { const g = window.__game, T = window.T; const sw = T.swarm('h'); const caught = g.run.caught; T.put(sw.x + 2.6, sw.hy, sw.z + 0.9, 1.1); T.idle(0.8); let burst = 0; for (let i = 0; i < 80; i++) { T.coil(0.1); burst = Math.max(burst, sw.burst); }
  return { left: sw.left, n: sw.n, gained: g.run.caught - caught, can: sw.can, ring: sw.ring.material.color.getHexString(), burst: +burst.toFixed(2) }; });
check('great swarm is too big for a short body', s.left === s.n && s.can === false && s.ring === 'ff7f96', JSON.stringify(s));
await ev(() => { const g = window.__game, T = window.T; const sw = T.swarm('m'); T.put(sw.x + 2.2, sw.hy, sw.z + 0.9, 1.1); T.idle(0.8); T.coil(1.4); }); await snap(page, 'g-toobig');
// ...and can once the body is long
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 26; g.buildFish(26); const sw = T.swarm('h'); T.put(sw.x + 3.4, sw.hy, sw.z + 1.2, 1.1); T.idle(0.8); let t = 0; while (sw.left > 0 && t < 14) { T.coil(0.1); t += 0.1; } T.idle(1.5); return { left: sw.left, t: +t.toFixed(1), len: +g.rig.length.toFixed(2) }; });
check('great swarm taken by a long body', s.left === 0, JSON.stringify(s));
// gates: which swarm each length can take
s = await ev(() => { const g = window.__game, T = window.T; const out = {}; for (const n of [10, 13, 14, 18, 19, 23, 24, 26]) { g.run.segs = n; g.buildFish(n); T.idle(0.1); out[n] = ['s', 'm', 'l', 'h'].filter((tier) => { const sw = g.world.schools.find((x) => x.tier === tier); return sw && sw.can; }).join(''); } return out; });
console.log('      swarm sizes each body length can take:', JSON.stringify(s));
await snap(page, 'g-long');

// 5. band two: biters
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 12; g.buildFish(12); g.enterFloor(1, false); T.idle(2); g.run.safe = 0;
  const b = g.foes.biters[0], J = g.rig.joints, N = J.length - 1; b.pos.copy(J[N]).x += 0.8; b.cool = 0; const before = g.run.segs; T.idle(1.2);
  return { before, after: g.run.segs, state: b.state, pieces: g.foes.pieces.length, safe: +g.run.safe.toFixed(2), floor: g.world.floor.name, counts: [g.foes.biters.length, g.foes.hooks.length] }; });
check('a biter at the tail takes two segments', s.after === s.before - 2 && s.state === 'chew', JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.run.safe = 0; const b = g.foes.biters[1]; b.state = 'roam'; b.cool = 0; b.pos.copy(g.rig.snout); b.pos.x += 1.0; T.idle(0.2); const st1 = b.state; const d0 = b.pos.distanceTo(g.rig.snout); T.idle(0.8); return { st1, d0: +d0.toFixed(2), d1: +b.pos.distanceTo(g.rig.snout).toFixed(2) }; });
check('a biter near the head flees', s.st1 === 'flee' && s.d1 > s.d0 + 1, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.run.safe = 0; const before = g.run.segs; g.shed(); const b = g.foes.biters[1]; b.state = 'roam'; b.cool = 0; b.t = 0; T.idle(0.4);
  return { before, after: g.run.segs, decoys: g.foes.pieces.filter((p) => p.kind === 'decoy').length, biter: b.state, boost: g.rig.boost > 0 }; });
check('shedding costs three segments and draws the biters', s.after === s.before - 3 && s.decoys === 1 && (s.biter === 'decoy' || s.biter === 'chew'), JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; T.idle(9); g.run.safe = 0; g.run.segs = 14; g.buildFish(14); const b = g.foes.biters[2];
  // somewhere with nothing standing within a coil's reach, and well away from the rift
  const free = (x, z) => { const y = g.world.height(x, z) + 3.5; for (let k = 0; k < 8; k++) { const p = g.rig.pos.clone().set(x + Math.sin(k * 0.785) * 4.5, y, z + Math.cos(k * 0.785) * 4.5), q = p.clone(); g.world.pushOut(q, 1.4); if (q.distanceTo(p) > 1e-6) return false; }
    const R = g.world.react, off = (o, d) => Math.hypot((o.cx ?? o.x) - x, (o.cz ?? o.z) - z) > d; // and nothing the wrap keys would rather go round, or that would start something
    return g.world.rift.in(x, z) < -12 && g.world.schools.every((sc) => sc.left <= 0 || off(sc, 9)) && R.stations.every((o) => off(o, 8)) && R.fragments.every((o) => off(o, 7)) && R.puzzles.every((o) => off(o, 9)) && (!R.mural || off(R.mural, 6)); };
  let sx = 30, sz = 30, found = false; find: for (let d = 0; d < 70; d += 3) for (let k = 0; k < 12; k++) { const x = 30 + Math.sin(k * 0.5236) * d, z = 30 + Math.cos(k * 0.5236) * d; if (free(x, z)) { sx = x; sz = z; found = true; break find; } }
  const y = g.world.height(sx, sz) + 3.5; T.put(sx, y, sz, 0); T.idle(0.3);
  const r = (g.rig.length + 0.8) / (Math.PI * 2); const cx = sx + r, cz = sz; b.pos.set(cx, y, cz); b.vel.set(0, 0, 0); b.cool = 99; b.state = 'chew'; b.t = 99; b.wander.copy(b.pos); const caught = g.run.caught; T.coil(5); T.idle(2.5);
  return { alive: b.alive, gained: g.run.caught - caught, at: [Math.round(sx), Math.round(sz)], found, floor: g.run.floor }; });
check('a biter inside a closed loop is caught', s.found && s.alive === false && s.gained >= 3, JSON.stringify(s));

// 6. hooks
s = await ev(() => { const g = window.__game, T = window.T; g.run.safe = 0; const h = g.foes.hooks[0]; T.from(28, -32, 3.2); T.idle(0.5); g.run.safe = 0;
  const J = g.rig.joints[5]; const t = g.world.time.value; h.x = J.x - Math.sin(t * 0.23 + h.ph * 2) * 1.4; h.z = J.z - Math.cos(t * 0.19 + h.ph) * 1.4; h.y0 = J.y - Math.sin(t * 0.55 + h.ph) * 1.3; h.state = 'idle'; h.lift = 0; const before = g.run.segs; T.idle(0.3);
  return { before, after: g.run.segs, hook: h.state }; });
check('a hook that touches the body takes two segments and reels in', s.after === s.before - 2 && s.hook === 'reel', JSON.stringify(s));
await ev(() => window.T.swim(2, 0.6, -0.8)); await snap(page, 'g-band2');

// 7. band three: anglers in the dark
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 14; g.buildFish(14); g.enterFloor(2, false); T.idle(2); g.run.safe = 0;
  const a = g.foes.anglers[0], J = g.rig.joints[6]; a.home.set(J.x + 1.9, J.y, J.z); a.pos.copy(a.home); a.state = 'lurk'; const before = g.run.segs; let states = new Set(); for (let i = 0; i < 30; i++) { T.idle(0.05); states.add(a.state); }
  return { before, after: g.run.segs, states: [...states], lamp: g.world.floor.lamp, floor: g.world.floor.name }; });
check('an angler winds up, lunges and takes three segments', s.after === s.before - 3 && s.states.includes('windup') && s.states.includes('lunge'), JSON.stringify(s));
await ev(() => { const g = window.__game, T = window.T; const a = g.foes.anglers[1]; const y = a.home.y + 0.6; T.put(a.home.x - 5, y, a.home.z + 1.5, Math.PI / 2); T.idle(0.4); }); await snap(page, 'g-band3');

// 8. the rift leads down
s = await ev(() => { const g = window.__game, T = window.T; const w = g.world.goal, r = g.world.rift; const bottom = g.world.height(w.x, w.z), deep = r.y - 9;
  T.put(w.x, r.ledgeY + 1.2, w.z, 0); T.idle(0.2); const over = g.rig.pos.y; T.put(w.x - 1, deep, w.z, 0); T.idle(0.3); // on to the ledges it may go; between the walls it may not
  window.__sealed = { state: g.run.state, held: g.rig.pos.y > r.ledgeY, belowShelf: over < r.y, guard: g.guard.kind, depth: +(r.y - bottom).toFixed(1), ledge: +(r.y - g.world.height(w.x + r.nx * (r.w(0) - 3), w.z + r.nz * (r.w(0) - 3))).toFixed(1), shelf: +(r.y - g.world.height(w.x + r.nx * (r.w(0) + 2), w.z + r.nz * (r.w(0) + 2))).toFixed(1) };
  g.guard.debug.fall(); T.put(w.x, r.y + 1, w.z, 0); T.idle(0.2); const s0 = g.run.state; T.put(w.x + r.tx * 14 + r.nx * r.mid(14), deep, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); const s1 = g.run.state; T.idle(1.0); const s2 = g.run.state, f2 = g.run.floor; T.idle(2); return { s0, s1, s2, f2, s3: g.run.state, name: g.world.floor.name, y: +g.rig.pos.y.toFixed(1) }; });
const sealed = await ev(() => window.__sealed);
check('the rift is a step down to a ledge and then a sheer drop, cut into a level shelf', Math.abs(sealed.shelf) < 0.4 && Math.abs(sealed.ledge - 2.4) < 0.4 && sealed.depth > 13, JSON.stringify(sealed));
check('while its keeper lives, the rift is shut: the fish may swim over the ledges but cannot go down between the walls', sealed.state === 'play' && sealed.held === true && sealed.belowShelf === true && !!sealed.guard, JSON.stringify(sealed));
const lit = await ev(() => { const g = window.__game, T = window.T, r = g.world.rift; let lo = 9, hi = 0; for (let i = 0; i < 45; i++) { T.idle(0.1); const v = r.light(); lo = Math.min(lo, v); hi = Math.max(hi, v); } return { lo: +lo.toFixed(2), hi: +hi.toFixed(2) }; });
check('a light under the rift\'s cloud swells and sinks, and never goes out', lit.lo > 0.25 && lit.lo < 0.4 && lit.hi > 0.95, JSON.stringify(lit));
check('with the keeper gone, diving into the rift anywhere along it leads to the next band', s.s0 === 'play' && s.s1 === 'descend' && s.f2 === 3 && s.s3 === 'play', JSON.stringify(s));
// no marker points the way (George: 'the player should explore everything on their own'), in any band; the testing switch brings it back
s = await ev(() => { const g = window.__game, T = window.T, shown = () => { const el = document.getElementById('goal'); return !el.hidden && getComputedStyle(el).display !== 'none' && el.getClientRects().length > 0; }, out = { bands: [], label: '', after: null };
  g.startRun(4242); for (let f = 0; f < 5; f++) { if (f) g.enterFloor(f, false); T.idle(4); out.bands.push(shown()); }
  g.enterFloor(1, false); T.idle(1); document.getElementById('dev-marker').click(); T.idle(0.3); out.on = shown(); out.label = document.getElementById('goal-label').textContent; out.pressed = document.getElementById('dev-marker').getAttribute('aria-pressed');
  document.getElementById('dev-marker').click(); T.idle(0.3); out.after = shown(); return out; });
check('no marker is on screen in a dive, in any of the five bands; the testing switch shows the old one (the rift and how far), and hides it again', s.bands.every((b) => b === false) && s.bands.length === 5 && s.on && /^the rift · \d+ m$/.test(s.label) && s.pressed === 'true' && s.after === false, JSON.stringify(s));
// the closed rift is sealed in either look (seal.js), the seal is gone once its keeper falls, and the rule is the rule it was: over the ledges, never between the walls
s = await ev(() => { const g = window.__game, T = window.T, out = { looks: [], old: [], cycle: [] };
  for (const look of ['glass', 'shoal']) for (let f = 0; f < 4; f++) {
    g.startRun(4242); if (f) g.enterFloor(f, false); g.run.segs = 14; g.buildFish(14); g.run.safe = 1e9; g.devSee.seal = look; g.guard.reseal(look); T.idle(0.5);
    const r = g.world.rift, w = g.world.goal, G = g.guard, seal = G.seal, inScene = () => { let o = seal.mesh; while (o.parent) o = o.parent; return o === g.scene; };
    const shut = { look: seal.look, shown: seal.group.visible && inScene(), drawn: g.renderer.info.render.calls >= 0 };
    T.put(w.x, r.ledgeY + 1.2, w.z, 0); T.idle(0.2); const over = +(g.rig.pos.y - r.ledgeY).toFixed(2); T.put(w.x - 1, r.y - 9, w.z, 0); T.idle(0.3); const held = +(g.rig.pos.y - r.ledgeY).toFixed(2), state = g.run.state;
    const touched = seal.state.touched;
    G.debug.fall(); T.put(w.x, r.y + 3, w.z, 0); T.idle(1.0); const opening = seal.group.visible && seal.state.open > 0; T.idle(3.5); const gone = !seal.group.visible && seal.state.gone;
    let s1 = 'skip'; if (f === 0) { T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); s1 = g.run.state; }
    out.looks.push({ look, f, ...shut, over, held, state, touched, opening, gone, s1 });
    out.old.push(g.world.rift.veil === undefined && !!G.seal); // the web's builder is gone from the world, and the keeper holds a seal in its place
  }
  g.devSee.seal = 'glass'; g.startRun(4242); T.idle(0.3); for (let i = 0; i < 3; i++) { document.getElementById('dev-seal').click(); out.cycle.push(`${g.guard.seal.look}|${document.getElementById('dev-seal').textContent}`); }
  g.devSee.seal = 'shoal'; g.guard.reseal('shoal'); return out; }); // back to the shipped look, the shoal
check('a closed rift is sealed in both looks, glass and shoal, in all four bands that have one; the fish rests on it over the mouth and is held over it between the walls, and touching it is felt; when the keeper falls it opens, is gone in a few seconds, and the rift leads down; the old web is nowhere; the testing switch goes glass, shoal, glass',
  s.looks.length === 8 && s.looks.every((x) => x.shown && x.over > 0.5 && x.held > 0.5 && x.state === 'play' && x.touched > 0 && x.opening && x.gone) && s.looks.filter((x) => x.f === 0).every((x) => x.s1 === 'descend') && s.looks.map((x) => x.look).join() === 'glass,glass,glass,glass,shoal,shoal,shoal,shoal' && s.old.every(Boolean)
  && s.cycle.join() === 'shoal|Closed rift: shoal,glass|Closed rift: glass,shoal|Closed rift: shoal', JSON.stringify(s));
await ev(() => window.T.swim(1.5, 0.6, -0.8)); await snap(page, 'g-band4');

// 8b. stamina, dash and ram
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(11); T.idle(0.5);
  g.sim(6, { ...T.none(), dir: { x: 1, y: 0, z: 0 }, sprint: true }); return { stamina: g.run.stamina, speed: +g.rig.speed.toFixed(2), hunted: g.run.hunted, ring: document.getElementById('stamina').classList.contains('on') }; });
check('with nothing hunting, sprinting costs nothing and no ring shows', s.stamina === 1 && s.speed > 6 && s.hunted === 0 && !s.ring, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 14; g.buildFish(14); g.enterFloor(1, false); for (const it of g.field.items) g.field.take(it); g.dropShells(); T.idle(1.6); g.run.safe = 0; g.guard.debug.fall();
  const b = g.foes.biters[0]; for (const o of g.foes.biters) if (o !== b) { o.alive = false; o.mesh.visible = false; } for (const a of g.foes.anglers) a.alive = false; for (const h of g.foes.hooks) h.pos.y += 500;
  const chase = () => { const J = g.rig.joints; b.pos.copy(J[J.length - 1]); b.pos.x -= 3.5; b.cool = 0; g.run.safe = 0; }; // one biter kept on the tail, never near enough to bite
  const sprint = { ...T.none(), dir: { x: 1, y: 0, z: 0 }, sprint: true }, swim = { ...T.none(), dir: { x: 1, y: 0, z: 0 } };
  const t0 = g.run.time; let fast = 0, n = 0; while (n++ < 90 && !g.run.winded) { chase(); g.sim(0.1, sprint); if (g.run.stamina > 0.5) fast = Math.max(fast, g.rig.speed); }
  const emptyAt = +(g.run.time - t0).toFixed(2), t1 = g.run.time, hunted = g.run.hunted > 0; for (let i = 0; i < 10; i++) { chase(); g.sim(0.1, sprint); } // still holding sprint
  const held = { speed: +g.rig.speed.toFixed(2), winded: g.run.winded, ring: document.getElementById('stamina').className.baseVal };
  n = 0; while (n++ < 60 && g.run.winded) { chase(); g.sim(0.1, swim); }
  return { emptyAt, fast: +fast.toFixed(2), hunted, held, back: +(g.run.time - t1).toFixed(2), stamina: +g.run.stamina.toFixed(2), biter: b.state }; });
check('hunted, a sprint empties the bar in about five seconds, and the fish swims at the ordinary pace until some of it is back', s.hunted && s.emptyAt > 4.6 && s.emptyAt < 5.6 && s.fast > 6 && s.held.winded && s.held.speed < 4.3 && /on/.test(s.held.ring) && /low/.test(s.held.ring) && s.back > 1.3 && s.back < 2.1 && s.stamina >= 0.3, JSON.stringify(s));
await ev(() => { const g = window.__game; g.cam.zoom = 0.7; g.snap(); }); await snap(page, 'g-stamina'); await ev(() => { window.__game.cam.zoom = 1; });
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(11); T.idle(0.5); T.from(0, -22, 3); T.idle(0.3);
  const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }, tap = { ...fwd, dashNow: true }; g.sim(1.5, fwd);
  const p0 = g.rig.pos.z; g.sim(1 / 60, tap); const v0 = g.rig.speed; g.sim(0.5, fwd); const dashed = g.rig.pos.z - p0;
  g.sim(1.5, fwd); const p1 = g.rig.pos.z; g.sim(0.5 + 1 / 60, fwd); const swum = g.rig.pos.z - p1;
  g.sim(1 / 60, tap); g.sim(0.25, fwd); g.sim(1 / 60, tap); const early = g.rig.dashT; g.sim(0.5, fwd); g.sim(1 / 60, tap); const late = g.rig.dashT;
  return { v0, extra: +(dashed - swum).toFixed(2), early, late: +late.toFixed(2), stamina: g.run.stamina }; });
check('a dash is an instant lunge a few metres long, with a short cooldown, and free when nothing hunts', s.v0 >= 12.9 && s.extra > 2 && s.extra < 5 && s.early === 0 && s.late > 0 && s.stamina === 1, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 14; g.buildFish(14); g.enterFloor(1, false); T.idle(1.6); g.run.safe = 0; for (const h of g.foes.hooks) h.pos.y += 500;
  T.from(0, -22, 3); T.idle(0.3); const b = g.foes.biters[0]; b.pos.copy(g.rig.snout); b.pos.z += 2.2; b.state = 'roam'; b.cool = 9; b.t = 9;
  const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; const caught = g.run.caught; g.run.hunted = 5; g.run.stamina = 0.5; g.run.dashCool = 0;
  g.sim(1 / 60, { ...fwd, dashNow: true }); const paid = +g.run.stamina.toFixed(2); g.sim(0.25, fwd); const after = { stamina: +g.run.stamina.toFixed(2), cool: g.run.dashCool, alive: b.alive }; g.sim(0.8, fwd);
  // the front of the body cannot be bitten mid-dash; the tail can
  g.run.safe = 0; g.rig.dashT = 0.1; const segs = g.run.segs; const front = g.bite(2, 1, null, 'biter'); const tail = g.bite(2, g.rig.spine.length, null, 'biter');
  return { paid, after, gained: g.run.caught - caught, front, tail, lost: segs - g.run.segs }; });
check('a dash into a biter breaks it and pays for itself; mid-dash the front of the body cannot be bitten', s.paid === 0.2 && s.after.alive === false && s.after.stamina >= 0.5 && s.after.cool === 0 && s.gained === 1 && s.front === false && s.tail === true && s.lost === 2, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 14; g.buildFish(14); g.enterFloor(2, false); T.idle(1.6); for (const b of g.foes.biters) b.alive = false;
  const a = g.foes.anglers[0]; T.put(a.pos.x, a.pos.y, a.pos.z - 3.3, 0); g.run.safe = 0; const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; const before = g.run.segs;
  g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.3, fwd); const st = a.state; T.idle(3.4); return { st, alive: a.alive, later: a.state, segs: g.run.segs - before }; });
check('a dash into an angler stuns it for a few seconds and costs nothing', s.st === 'stun' && s.alive && s.later !== 'stun' && s.segs === 0, JSON.stringify(s));

// 8c. the bait: it shows what it pulls, anglers take it, and hunters at it are worth breaking
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 16; g.buildFish(16); g.enterFloor(2, false); T.idle(1.6); for (const h of g.foes.hooks) h.pos.y += 500;
  const bs = g.foes.biters.slice(0, 3); for (const o of g.foes.biters) if (!bs.includes(o)) { o.alive = false; o.mesh.visible = false; } for (const o of g.foes.anglers) { o.alive = false; o.group.visible = false; }
  T.from(0, -22, 3); T.idle(0.3); g.run.safe = 0; const J = g.rig.joints, tail = J[J.length - 1].clone();
  bs.forEach((b, i) => { b.pos.copy(tail); b.pos.x += 7 + i; b.cool = 9; b.state = 'roam'; b.t = 9; });
  const before = g.run.segs, caught = g.run.caught; g.shed(); const cost = before - g.run.segs; const swim = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; let threads = 0; for (let i = 0; i < 26; i++) { g.sim(0.1, swim); threads = Math.max(threads, g.foes.state.lured); }
  const bait = g.foes.pieces.find((p) => p.kind === 'decoy'), lured = bs.filter((b) => b.lured === bait).length, marks = bs.filter((b) => b.mark.visible).length, life = +bait.life.toFixed(1);
  T.put(bait.pos.x, bait.pos.y, bait.pos.z - 3.2, 0); g.run.safe = 0; g.sim(1 / 60, { ...swim, dashNow: true }); g.sim(0.3, swim); T.idle(0.9);
  return { cost, lured, marks, threads, life, dead: bs.filter((b) => !b.alive).length, gained: g.run.caught - caught }; });
check('a shed tail calls the biters to it, shows a thread to each, and a dash through them breaks them for double', s.cost === 3 && s.lured === 3 && s.marks === 3 && s.threads === 3 && s.life > 3 && s.dead >= 2 && s.gained === s.dead * 2, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.run.segs = 16; g.buildFish(16); g.enterFloor(2, false); T.idle(1.6); for (const h of g.foes.hooks) h.pos.y += 500; for (const o of g.foes.biters) { o.alive = false; o.mesh.visible = false; }
  const a = g.foes.anglers[0]; for (const o of g.foes.anglers) if (o !== a) o.alive = false; T.from(0, -22, 3); T.idle(0.3); g.run.safe = 0; const J = g.rig.joints, tail = J[J.length - 1];
  a.home.copy(tail); a.home.x += 4.5; a.pos.copy(a.home); a.state = 'lurk'; const before = g.run.segs; g.shed(); const swim = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; const seen = []; let fed = 0;
  for (let i = 0; i < 40; i++) { g.sim(0.05, swim); if (seen[seen.length - 1] !== a.state) seen.push(a.state); const b = g.foes.pieces.find((p) => p.kind === 'decoy'); if (b) fed = Math.max(fed, b.fed); }
  return { seen, fed, lost: before - g.run.segs, danger: g.foes.state.flared }; });
check('an angler takes a bait within its reach and leaves the fish alone', s.seen.includes('windup') && s.seen.includes('lunge') && s.seen.includes('recover') && s.fed === 1 && s.lost === 3, JSON.stringify(s));

// 8d. shells: they lie about each band, ride on a segment, change what the fish can do, and go with a bitten or shed tail
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(21); T.idle(0.4); const f = g.field.items.filter((x) => !x.kelp), it = f[0]; // (the kelp forest's own shell is not one of the band's three)
  const lay = { n: f.length, kinds: new Set(f.map((x) => x.type)).size, firstNear: +Math.hypot(it.x - g.world.spawn.x, it.z - g.world.spawn.z).toFixed(1) };
  T.put(it.x, it.y + 0.4, it.z, 0); T.idle(0.2);
  const took = { worn: g.run.shells.map((x) => `${x.type}@${x.seg}`), taken: it.taken, dots: document.querySelectorAll('#scale-shells i').length, onBone: g.rig.spine[8].children.some((c) => c.isMesh), hint: document.getElementById('hint').textContent.slice(0, 40), list: document.getElementById('shell-list').textContent.length };
  const more = [g.giveShell('fan'), g.giveShell('pearl'), g.giveShell('ring')], segsOf = g.run.shells.map((x) => x.seg).sort((a, b) => a - b).join();
  const m = { stamina: g.mods.stamina, food: g.mods.food }; const before = g.run.segs; g.addFood(4); const grew = g.run.segs - before;
  g.run.safe = 0; const n0 = g.run.shells.length; g.bite(3, g.rig.spine.length, null, 'angler'); // three tail segments go, and whatever rode on them
  return { lay, took, more, segsOf, m, grew, segs: g.run.segs, lost: n0 - g.run.shells.length, left: g.run.shells.map((x) => x.seg).sort((a, b) => a - b).join() }; });
check('three shells lie about a band; the head takes one onto the rearmost free third segment, and it shows on the body and the scale bar', s.lay.n === 3 && s.lay.kinds === 3 && s.lay.firstNear < 19 && s.took.worn.length === 1 && /@9$/.test(s.took.worn[0]) && s.took.taken && s.took.dots === 1 && s.took.onBone && s.took.list > 30, JSON.stringify({ lay: s.lay, took: s.took }));
await ev(() => { const g = window.__game, T = window.T; g.startRun(21); T.idle(0.3); g.giveShell('spire'); g.giveShell('fan'); g.giveShell('spine'); const it = g.field.items[1]; T.put(it.x - 2.2, it.y + 0.5, it.z - 1.2, 1.1); g.cam.zoom = 0.55; g.cam.pitch = 0.4; g.snap(); T.idle(0.2); }); await snap(page, 'g-shells'); await ev(() => { window.__game.cam.zoom = 1; window.__game.cam.pitch = 0.56; });
check('every third segment carries one shell, worn shells change the rules, and a bite takes the shell with the segment', JSON.stringify(s.more) === '[true,true,false]' && s.segsOf === '3,6,9' && s.m.stamina === 1.5 && s.m.food === 0.8 && s.grew === 1 && s.segs === 8 && s.lost === 1 && s.left === '3,6', JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(21); g.run.segs = 12; g.buildFish(12); g.enterFloor(1, false); T.idle(1.6); for (const h of g.foes.hooks) h.pos.y += 500;
  const bs = g.foes.biters.slice(0, 3); for (const o of g.foes.biters) if (!bs.includes(o)) { o.alive = false; o.mesh.visible = false; }
  T.from(0, -22, 3); T.idle(0.3); g.run.safe = 0; g.giveShell('spire'); const at = g.run.shells[0].seg;
  const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; g.sim(1 / 60, { ...fwd, dashNow: true }); const dashT = +g.rig.dashT.toFixed(2); g.sim(1, fwd);
  const tail = g.rig.joints[g.rig.joints.length - 1].clone(); bs.forEach((b, i) => { b.pos.copy(tail); b.pos.x += 6 + i * 0.6; b.cool = 9; b.state = 'roam'; b.t = 9; });
  const caught = g.run.caught; g.shed(); const bait = g.foes.pieces.find((p) => p.kind === 'decoy'), fx = bait.fx, worn = g.run.shells.length; for (let i = 0; i < 30; i++) g.sim(0.1, fwd);
  return { at, dashT, fx, worn, dead: bs.filter((b) => !b.alive).length, baitGone: bait.dead === true, gained: g.run.caught - caught }; });
check('a Spire lengthens the dash; shed with its segment, the bait bursts on the first hunter and breaks those around it', s.at === 12 && s.dashT > 0.27 && s.fx === 'spire' && s.worn === 0 && s.dead >= 2 && s.baitGone && s.gained === s.dead, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(21); g.run.segs = 12; g.buildFish(12); g.enterFloor(1, false); T.idle(1.6); g.run.safe = 0; g.giveShell('cap'); g.giveShell('spine');
  const b = g.foes.biters[0], segs = g.run.segs; const first = g.bite(2, g.rig.spine.length, b.pos, 'biter'); const afterCap = { segs: g.run.segs, worn: g.run.shells.map((x) => x.type).join(), biter: b.alive };
  g.run.safe = 0; const b2 = g.foes.biters[1]; g.bite(2, g.rig.spine.length, b2.pos, 'biter'); return { first, afterCap, segs, after: g.run.segs, biter2: b2.alive }; });
check('a Cap takes one bite and breaks; a Spine kills the biter that bites', s.first === true && s.afterCap.segs === s.segs && s.afterCap.worn === 'spine' && s.afterCap.biter === false && s.after === s.segs - 2 && s.biter2 === false, JSON.stringify(s));

// 8e. the guards of the two lowest rifts: each attacks in its own way, and each can be beaten by rams alone (the Keeper and the Shearer, whose fights are their own, come after)
for (const f of [2, 3]) {
  s = await ev((f) => { const g = window.__game, T = window.T; g.startRun(31); g.run.segs = 14; g.buildFish(14); g.enterFloor(f, false); T.idle(0.6);
    for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
    const G = g.guard, S = G.state, w = g.world.goal, kind = G.kind, shells0 = g.field.items.length;
    // its attack: leave the fish where the guard can get at it
    if (kind === 'warden') T.put(w.x, G.pos.y, w.z, 0); else { T.put(w.x + 14, w.y + 2.5, w.z, Math.PI / 2); T.idle(0.3); if (kind !== 'shearer') { const J = g.rig.joints; G.pos.copy(J[J.length - 1]); G.pos.x -= kind === 'keeper' ? 1.6 : 3.2; } }
    g.run.safe = 0; S.cool = 0; const segs = g.run.segs; let t = 0; while (S.bites === 0 && t < 14) { g.sim(0.1, T.none()); t += 0.1; }
    const attack = { bites: S.bites, lost: segs - g.run.segs, t: +t.toFixed(1) };
    // rams: make it open to one, dash into it, repeat
    let rams = 0; const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } };
    while (!G.done && rams < 9) { S.stun = 0; S.flash = 0; if (kind === 'shearer') G.debug.set('tired', 3); if (kind === 'lamplighter') G.debug.set('dim', 4);
      T.put(G.pos.x, G.pos.y, G.pos.z - 2.9, 0); g.run.safe = 5; g.run.dashCool = 0; g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.35, fwd); rams++; }
    const hp = { lamplighter: 3, warden: 4 }[kind];
    g.sim(0.5, T.none()); const y = g.world.height(w.x, w.z) + 1; T.put(w.x - 1, y, w.z, 0); g.run.safe = 0; T.idle(0.2);
    return { kind, attack, rams, hp, done: G.done, dropped: g.field.items.length - shells0, state: g.run.state }; }, f);
  check(`band ${f + 1}: the ${s.kind} bites a fish left in its reach, falls to ${s.hp} rams, leaves a shell, and the rift opens`, s.attack.bites >= 1 && s.attack.lost >= 2 && s.done && s.rams === s.hp && s.dropped === 1 && s.state === 'descend', JSON.stringify(s));
}
// 8f. the Keeper's fight (KEEPER_FIGHT in guards.js). First the blows: each is told, lands where it was aimed, and takes what it says
const keeperKit = () => { const g = window.__game, T = window.T, G = g.guard, S = G.state, none = T.none();
  for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  return { g, T, G, S, F: g.KEEPER_FIGHT,
    ready(o = {}) { for (const l of G.rig.walker.legs) l.ctrl = null; Object.assign(S, { stomp: null, held: null, knocked: null }); G.debug.set('stalk'); Object.assign(S, { cool: 0, stun: 0, flash: 0, jabT: 9, chargeT: 9, digT: 9, stompT: 9, bellyT: 9, under: 0, met: true, last: '' }, o); g.run.segs = 16; g.buildFish(16); g.run.safe = 0; },
    // the fish laid across the crab's front, `far` metres off and `up` over the bed; side 1 turns that toward the crab's left
    lie(far, side = 0, up = 1.6, toward = G.mesh.rotation.y) { const yaw = toward + side * 1.1, fx = Math.sin(yaw), fz = Math.cos(yaw), half = g.rig.length / 2, x = G.pos.x + fx * far + fz * half, z = G.pos.z + fz * far - fx * half; T.put(x, g.world.height(x, z) + up, z, yaw + Math.PI / 2); }, // its head to the crab's left, heading on that way, its body trailing back across the front
    until(state, secs = 8) { let t = 0; while (S.state !== state && t < secs) { g.sim(0.02, none); t += 0.02; } return +t.toFixed(2); },
    // a dash at leg i from outside it, at the leg as it is drawn, at the height a fish swims (its shin, now that it stands tall)
    ramLeg(i) { G.mesh.updateMatrixWorld(true); g.sim(1 / 60, none); for (let w = 0; w < 60 && G.rig.walker.legs[i].t >= 0; w++) g.sim(1 / 60, none); let k = null, least = 1e9; for (const x of G.debug.solids()) if (x.leg === i) for (let q = 0; q <= 20; q++) { const p = x.a.clone().lerp(x.b, q / 20), d = Math.abs(p.y - g.world.height(p.x, p.z) - 1.7); if (d < least) { least = d; k = p; } } // (it waits for the leg to be planted: a leg in mid-step is another matter, in test_boss.mjs)
      const dx = k.x - G.pos.x, dz = k.z - G.pos.z, d = Math.hypot(dx, dz), at = { ...none, dir: { x: -dx / d, y: 0, z: -dz / d } }, x0 = k.x + dx / d * 2.4, z0 = k.z + dz / d * 2.4;
      T.put(x0, k.y, z0, Math.atan2(-dx, -dz)); g.run.safe = 5; g.run.dashCool = 0; g.run.stamina = 1; g.sim(1 / 60, { ...at, dashNow: true }); g.sim(0.35, at); } }; };
await page.evaluate(`window.keeperKit = ${keeperKit.toString()}`);
s = await ev(() => { window.__game.startRun(31); const { g, T, G, S, F, ready, lie, until } = window.keeperKit(); T.idle(0.5);
  const out = {};
  ready({ last: 'sweep' }); lie(3.6); out.told = until('slam') < 8; const t0 = g.run.time; until('stuck', 3); out.wind = +(g.run.time - t0).toFixed(2); out.slam = 16 - g.run.segs; // stood under: it takes three
  ready({ last: 'sweep' }); lie(3.6); until('slam'); g.sim(F.slam.wind * F.slam.aim + 0.06, T.none()); { const r = g.world.rift; T.put(G.pos.x - r.nx * 11, G.pos.y + 1, G.pos.z - r.nz * 11, 0); } // once it is aimed, gone
  until('stuck', 3); out.dodged = 16 - g.run.segs; out.open = (g.sim(0.05, T.none()), S.open); { const t1 = g.run.time; until('stalk', 6); out.stuck = +(g.run.time - t1).toFixed(2); }
  ready({ last: 'slam' }); lie(4.3); until('sweep'); until('rest', 3); out.sweep = 16 - g.run.segs; // lying low across its front
  ready({ last: 'slam' }); lie(4.3); until('sweep'); lie(4.3, 0, 4.0); until('rest', 3); out.over = 16 - g.run.segs; // and the same body risen over it
  ready({ jabT: 0 }); lie(3.6, 1); until('jab'); until('rest', 2); out.jab = 16 - g.run.segs;
  { const r = g.world.rift; ready({ chargeT: 0 }); lie(9, 0, 1.6, Math.atan2(r.x - r.nx * 24 - G.pos.x, r.z - r.nz * 24 - G.pos.z)); } out.side = until('charge') < 8; until('rest', 4); out.charge = 16 - g.run.segs; // (toward the middle of its ground: it does not run past the end of it)
  ready({ last: 'sweep' }); lie(3.6); until('slam'); g.run.safe = 0; g.shed(); g.sim(0.05, T.none()); out.parry = S.state; until('feed', 7); out.fed = S.state; g.sim(0.05, T.none()); out.feeding = S.open; out.bait = 16 - g.run.segs; // a shed tail: it leaves the blow and goes to eat
  return out; });
check('the Keeper’s blows are told and land where they were aimed: the great claw takes three from a body under it and none from one that has gone, and then sticks for two seconds and more, open; its sweep takes two from a body lying low and passes under one that has risen; a jab takes one, a sideways run two; and a shed tail calls it off the blow to eat, open',
  s.told && s.wind > 0.7 && s.slam === 3 && s.dodged === 0 && s.open === true && s.stuck >= 2 && s.sweep === 2 && s.over === 0 && s.jab === 1 && s.side && s.charge === 2 && s.parry === 'fetch' && s.fed === 'feed' && s.feeding === true && s.bait === 3, JSON.stringify(s));
// then its legs: the shell turns a ram; open, a ram numbs a leg and a second takes it off; a body drawn round a numb leg takes it off; two gone and it digs; four and it is done
s = await ev(() => { window.__game.startRun(31); const { g, T, G, S, F, ready, lie, until, ramLeg } = window.keeperKit(); T.idle(0.5); const out = {}, shells0 = g.field.items.length;
  ready({ cool: 99 }); ramLeg(1); out.turned = { hits: S.hits, leg: S.leg[1], hp: S.hp }; // not open: nothing
  ready(); G.debug.set('stuck', 4); T.idle(0.05); ramLeg(1); out.cracked = { hits: S.hits, leg: S.leg[1], hp: S.hp, open: S.open }; // whole, cracked, numb, off: a ram each
  S.stun = 0; S.flash = 0; G.debug.set('stuck', 4); T.idle(0.05); ramLeg(1); out.numbed = { hits: S.hits, leg: S.leg[1], hp: S.hp, open: S.open };
  S.stun = 0; S.flash = 0; G.debug.set('stuck', 4); T.idle(0.05); ramLeg(1); out.torn = { hits: S.hits, leg: S.leg[1], hp: S.hp, lost: S.lost, walking: G.rig.walker.legs[1].gone };
  // a second leg, by going round it while it is numb
  S.stun = 0; S.flash = 0; G.debug.set('rest', 60); T.idle(0.05); G.debug.numb(6); S.stun = 60; const f = G.debug.solids().filter((x) => x.leg === 6)[2].a; T.aroundPoint(f.x, Math.max(f.y, g.world.height(f.x, f.z) + 1.6), f.z, 0.4); // round its ankle, at a fish's height g.run.safe = 1e9;
  let t = 0, prog = 0; while (S.lost < 2 && t < 12) { g.sim(0.1, { ...T.none(), coil: 1 }); t += 0.1; prog = Math.max(prog, G.ring ? G.ring.progress : 0); }
  out.wrapped = { lost: S.lost, t: +t.toFixed(1), prog: +prog.toFixed(2), rage: S.lost >= F.rage };
  // raging, it digs: down, under, and up under the body
  ready({ digT: 0, chargeT: 0, stun: 0 }); lie(8.5); out.dug = until('dig') < 8; until('under', 3); g.sim(0.3, T.none()); out.under = { sink: S.sink, ram: G.ram(G.pos.clone(), 1) }; until('rest', 6); out.up = 16 - g.run.segs; g.sim(0.6, T.none()); out.sink = +S.sink.toFixed(2);
  // the last two
  for (const i of [3, 4]) { S.stun = 0; S.flash = 0; G.debug.set('stuck', 4); T.idle(0.05); G.debug.tear(i, false); }
  g.sim(0.5, T.none()); const w = g.world.goal, y = g.world.height(w.x, w.z) + 1; T.put(w.x - 1, y, w.z, 0); g.run.safe = 0; T.idle(0.2);
  return { ...out, done: G.done, hp: S.hp, dropped: g.field.items.length - shells0, state: g.run.state }; });
check('the Keeper’s shell turns a ram and so does a leg it stands on; open, a ram cracks a leg, a second numbs it and a third takes it off; a body drawn round a numb leg takes that one off; with two gone it digs, cannot be reached under the sand, and comes up under the body; with four gone it is done, leaves a shell, and the rift opens',
  s.turned.hits === 0 && s.turned.leg === 0 && s.turned.hp === 4 && s.cracked.leg === 3 && s.cracked.hits === 1 && s.numbed.leg === 1 && s.numbed.hits === 2 && s.numbed.hp === 4 && s.torn.leg === 2 && s.torn.hp === 3 && s.torn.walking === true && s.wrapped.lost === 2 && s.wrapped.rage && s.dug && s.under.sink === 1 && s.under.ram === null && s.up === 3 && s.sink === 0 && s.done && s.hp === 0 && s.dropped === 1 && s.state === 'descend', JSON.stringify(s));
// 8g. the Shearer's fight (SHEARER_FIGHT in guards.js): lines, and holding still
const shearerKit = () => { const g = window.__game, T = window.T; g.startRun(31); g.run.segs = 16; g.buildFish(16); g.enterFloor(1, false); T.idle(0.6);
  for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
  const G = g.guard, S = G.state, w = g.world.goal, none = T.none();
  return { g, T, G, S, w, none, Z: g.SHEARER_FIGHT, spent: () => S.state === 'tired',
    fresh(o = {}) { G.debug.set('idle'); Object.assign(S, { cool: 0, stun: 0, flash: 0, swipeT: 9, chain: 0, baited: false }, o); g.run.segs = 16; g.buildFish(16); T.put(w.x + 14, w.y + 2.5, w.z, Math.PI / 2); g.run.safe = 0; },
    go(secs, input, stop) { let t = 0; while (t < secs && !(stop && stop())) { g.sim(1 / 60, input); t += 1 / 60; } return +t.toFixed(2); },
    // a dash at it from `ang` round from dead ahead of it
    ramFrom(ang) { const a = G.yaw + ang, dx = Math.sin(a), dz = Math.cos(a), far = ang === 0 ? 5.8 : 3.2, at = { ...none, dir: { x: -dx, y: 0, z: -dz } };
      T.put(G.pos.x + dx * far, G.pos.y, G.pos.z + dz * far, a + Math.PI); g.run.safe = 5; g.run.dashCool = 0; g.run.stamina = 1; g.sim(1 / 60, { ...at, dashNow: true }); g.sim(0.35, at); } }; };
await page.evaluate(`window.shearerKit = ${shearerKit.toString()}`);
s = await ev(() => { const { g, T, G, S, w, none, Z, spent, fresh, go } = window.shearerKit(), out = {};
  fresh(); go(9, none, spent); out.still = { lost: 16 - g.run.segs, slid: +S.slid.toFixed(1) }; // it never feels where the tail is: its line slides off, and the saw goes by
  fresh(); go(9, { ...none, dir: { x: 0, y: 0, z: 1 } }, spent); out.swum = { lost: 16 - g.run.segs, cut: S.cut }; // swimming steadily on: it aims ahead, and takes the tip
  // the cut: the body lying still along x, the saw sent across it through its middle, and through its tip
  for (const [name, j] of [['middle', 8], ['tip', 15]]) { fresh({ cool: 99 }); const at = g.rig.joints[j]; G.pos.set(at.x, at.y, at.z - 7); G.debug.charge(at.x, at.y, at.z + 2); go(1.2, none, spent); out[name] = { lost: 16 - g.run.segs, stone: S.stuck === 'stone' }; }
  // by its head: two swipes, and one of them lands (the other finds a fish just bitten, which nothing can bite)
  fresh({ swipeT: 0 }); T.put(G.pos.x + Math.sin(G.yaw) * 2.6, G.pos.y, G.pos.z + Math.cos(G.yaw) * 2.6, G.yaw); g.run.safe = 0; let swiped = false; go(4, none, () => { swiped = swiped || S.state === 'swipe'; return spent(); }); out.swipe = { swiped, lost: 16 - g.run.segs };
  // a shed tail: it stoops on that, and its saw is in the bed
  fresh(); T.put(G.pos.x + 7, G.pos.y, G.pos.z, 0); g.run.safe = 0; g.shed(); go(9, none, () => spent() && S.stuck === true); out.bait = { stuck: S.stuck, lost: 16 - g.run.segs, left: +S.t.toFixed(1) };
  return out; });
check('the Shearer’s line slides off a fish that holds still and the saw goes by; a fish swimming steadily on is met and loses its tip; the saw cuts where it crosses the body, five from the middle of one lying across its line and no more than three from its tip; by its head it swipes, for one; and a shed tail has it stoop and stick its saw in the bed',
  s.still.lost === 0 && s.still.slid > 1 && s.swum.lost >= 1 && s.swum.lost === s.swum.cut && !s.middle.stone && s.middle.lost === 5 && !s.tip.stone && s.tip.lost >= 1 && s.tip.lost <= 3 && s.swipe.swiped && s.swipe.lost === 1 && s.bait.stuck === true && s.bait.lost === 3 && s.bait.left > 2, JSON.stringify(s));
s = await ev(() => { const { g, T, G, S, w, none, Z, spent, fresh, go, ramFrom } = window.shearerKit(), out = {}, shells0 = g.field.items.length, open = () => { S.stun = 0; S.flash = 0; G.debug.set('tired', 30); T.idle(0.05); };
  fresh(); open(); ramFrom(0); out.front = { hp: S.hp, lost: S.lost }; // the saw turns it
  open(); ramFrom(Math.PI / 2); out.flank = { hp: S.hp, lost: S.lost, saw: G.rig.worn };
  S.stun = 0; S.flash = 0; G.debug.set('idle'); S.cool = 99; T.idle(0.05); ramFrom(Math.PI / 2); out.wary = { hp: S.hp }; // not spent: its flank turns it too
  open(); T.aroundPoint(G.pos.x, G.pos.y, G.pos.z, 0.4); g.run.safe = 1e9; let t = 0; while (!S.snapped && t < 12) { S.t = 30; g.sim(0.1, { ...none, coil: 1 }); t += 0.1; } out.snap = { snapped: S.snapped, hp: S.hp, saw: G.rig.worn, t: +t.toFixed(1) };
  // raging: down its line, and round, and down it again
  fresh({ stun: 0 }); let wheeled = false; go(14, { ...none, dir: { x: 0, y: 0, z: 1 } }, () => { wheeled = wheeled || S.state === 'wheel'; return wheeled && spent(); }); out.rage = { wheeled, chain: S.chain };
  open(); ramFrom(Math.PI / 2); g.sim(0.5, none); const y = g.world.height(w.x, w.z) + 1; T.put(w.x - 1, y, w.z, 0); g.run.safe = 0; T.idle(0.2);
  return { ...out, done: G.done, hp: S.hp, dropped: g.field.items.length - shells0, state: g.run.state }; });
check('the Shearer’s saw turns a ram from ahead, and its flank turns one while it has its wits about it; spent, a ram in the flank takes a row of teeth, which shows on the saw; a body drawn round it snaps the saw, two rows more; then it rages, and comes back down its line; the last row gone, it is done, leaves a shell, and the rift opens',
  s.front.hp === 4 && s.flank.hp === 3 && s.flank.saw === '1|false' && s.wary.hp === 3 && s.snap.snapped && s.snap.hp === 1 && s.snap.saw === '3|true' && s.rage.wheeled && s.done && s.hp === 0 && s.dropped === 1 && s.state === 'descend', JSON.stringify(s));
await ev(() => { const g = window.__game, T = window.T; g.startRun(31); g.enterFloor(3, false); T.idle(0.5); const w = g.world.goal; T.put(w.x + 13, w.y + 3.2, w.z + 3, -1.4); g.cam.pitch = 0.42; g.cam.zoom = 0.9; g.snap(); T.idle(0.4); }); await snap(page, 'g-well');

// 8f. two more kinds of trouble: spined drifters and leeches
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(41); g.run.segs = 14; g.buildFish(14); g.enterFloor(2, false); for (const it of g.field.items) g.field.take(it); T.idle(1.6);
  for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500; g.guard.debug.fall();
  const counts = { mines: g.foes.mines.length, leeches: g.foes.leeches.length }; for (const l of g.foes.leeches) l.cool = 99;
  T.from(0, -22, 3); T.idle(0.3); g.run.safe = 0; const m = g.foes.mines[0], m2 = g.foes.mines[1], J = g.rig.joints;
  const segs = g.run.segs; g.run.safe = 1; m.home.copy(J[6]); T.idle(0.02); m.home.add(J[6]).sub(m.pos); g.run.safe = 0; T.idle(0.2); const brushed = { lost: segs - g.run.segs, alive: m.alive }; // a drifter wanders a metre and more round its home: put the drifter itself on the body, not its home
  T.idle(1.6); g.run.safe = 0; const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; m2.home.copy(g.rig.snout); m2.home.z += 2.4; m2.ph = 0; T.idle(0.05); m2.home.z += g.rig.snout.z + 2.4 - m2.pos.z; m2.home.x += g.rig.snout.x - m2.pos.x; m2.home.y += g.rig.snout.y - m2.pos.y;
  const segs2 = g.run.segs, caught = g.run.caught; g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.3, fwd); T.idle(0.9);
  return { counts, brushed, rammed: { alive: m2.alive, lost: segs2 - g.run.segs, gained: g.run.caught - caught } }; });
check('a spined drifter costs a segment when the body brushes it, and breaks harmlessly on a dash', s.counts.mines === 6 && s.brushed.lost === 1 && s.brushed.alive === false && s.rammed.alive === false && s.rammed.lost === 0 && s.rammed.gained === 1, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; T.idle(1.6); g.run.safe = 0; for (const m of g.foes.mines) m.alive = false; const l = g.foes.leeches[0], J = g.rig.joints; for (const o of g.foes.leeches) if (o !== l) o.alive = false;
  l.pos.copy(J[7]); l.pos.x += 3; l.cool = 0; g.run.food = 3; let t = 0; while (l.state !== 'on' && t < 5) { g.sim(0.1, T.none()); t += 0.1; }
  const on = { state: l.state, t: +t.toFixed(1), hunted: g.foes.state.danger > 0 }; T.idle(5.5); const ate = 3 - g.run.food, hint = document.getElementById('hint').textContent.slice(0, 20);
  const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.2, fwd); const thrown = l.state;
  l.cool = 0; l.state = 'roam'; l.pos.copy(g.rig.joints[7]); l.pos.x += 1; t = 0; while (l.state !== 'on' && t < 5) { g.sim(0.1, T.none()); t += 0.1; } const again = l.state, caught = g.run.caught;
  g.sim(2.2, { ...T.none(), coil: 1, tight: true }); T.idle(0.8); return { on, ate, hint, thrown, again, crushed: !l.alive, gained: g.run.caught - caught }; });
check('a leech fastens on, eats what the fish has eaten, is thrown off by a dash and crushed by a tight coil', s.on.state === 'on' && s.ate >= 2 && s.thrown === 'stun' && s.again === 'on' && s.crushed && s.gained === 1, JSON.stringify(s));

// 8g. a soak: every band left running with the fish by its rift, to shake out anything that only breaks with time
s = await ev(() => { const g = window.__game, T = window.T; const out = [];
  for (let f = 0; f < 5; f++) { g.startRun(50 + f); g.run.segs = 20; g.buildFish(20); g.enterFloor(f, false); const w = g.world.goal; T.put(w.x + 9, w.y + 2.5, w.z + 2, 1); g.giveShell('horn'); g.giveShell('spine');
    let t = 0; while (t < 24 && g.run.state === 'play') { g.sim(0.5, { ...T.none(), dir: { x: Math.sin(t), y: 0, z: Math.cos(t) }, sprint: t % 6 < 2, dashNow: Math.floor(t) % 4 === 0 }); if (Math.floor(t) % 9 === 3) g.shed(); t += 0.5; }
    out.push(`${f}:${g.run.state}:${g.run.segs}`); }
  return out; });
check('every band runs for a while with hunters, guard, shells and bait all live, without an error', s.length === 5, s.join(' '));

// 9. the palace
s = await ev(() => { const g = window.__game, T = window.T; g.enterFloor(4, false); T.idle(1); const w = g.world.goal, s0 = g.world.spawn; const d = Math.hypot(w.x - s0.x, w.z - s0.z), ux = (w.x - s0.x) / d, uz = (w.z - s0.z) / d; T.put(w.x - ux * 17, g.world.height(w.x - ux * 17, w.z - uz * 17) + 3, w.z - uz * 17, Math.atan2(ux, uz)); g.cam.pitch = 0.3; T.idle(0.5); return { kind: w.kind, state: g.run.state, anglers: g.foes.anglers.length }; });
await snap(page, 'g-palace');
s = await ev(() => { const g = window.__game, T = window.T; const w = g.world.goal; T.put(w.x, w.y, w.z, 0); T.idle(0.4); return { state: g.run.state, sum: !!g.sum, hall: !!g.world.hall }; });
check('the palace gate no longer ends the dive: it leads into the hall of the Sum (see test_boss.mjs)', s.state === 'play' && s.sum && s.hall, JSON.stringify(s));

// 10. dying, and diving again
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(7); T.idle(0.5); g.run.segs = 5; g.buildFish(5); g.enterFloor(1, false); T.idle(1.6); g.run.safe = 0; const b = g.foes.biters[0], J = g.rig.joints; b.pos.copy(J[J.length - 1]).x += 0.6; b.cool = 0; T.idle(1.2); return { state: g.run.state, segs: g.run.segs }; });
await page.waitForTimeout(3500);
const deadShown = await ev(() => document.getElementById('end').classList.contains('on') && document.getElementById('end-text').textContent);
check('a bite at minimum length ends the run', s.state === 'dead' && !!deadShown, JSON.stringify({ ...s, deadShown }));
await page.keyboard.press('Enter');
s = await ev(() => { const g = window.__game; return { state: g.run.state, segs: g.run.segs, floor: g.run.floor, end: document.getElementById('end').classList.contains('on') }; });
check('Enter starts a fresh dive', s.state === 'play' && s.segs === 10 && s.floor === 0 && !s.end, JSON.stringify(s));

// 10b. what the ruins say: every band has its pieces, and the hunters sit where their old jobs were
s = await ev(() => { const g = window.__game, T = window.T; const out = {};
  for (let f = 0; f < 5; f++) { g.enterFloor(f, false); T.idle(0.3); const w = g.world, count = (geo) => { let n = 0; g.scene.traverse((o) => { if (o.isInstancedMesh && o.geometry === geo) n += o.count; }); return n; };
    const meshes = []; g.scene.traverse((o) => { if (o.isInstancedMesh) meshes.push(o.count); });
    const bit = g.foes.biters[0], ang = g.foes.anglers[0], hk = g.foes.hooks[0];
    out[f] = { instanced: meshes.reduce((a, b) => a + b, 0), spots: [w.spots.biters.length, w.spots.anglers.length, w.spots.hooks.length], penned: w.schools.filter((x) => x.r < 1).length,
      biterAtStall: bit ? w.spots.biters.some(([x, z]) => Math.hypot(bit.home.x - x, bit.home.z - z) < 0.5) : null, anglerOnPlinth: ang ? w.spots.anglers.some(([x, z]) => Math.hypot(ang.home.x - x, ang.home.z - z) < 0.5) : null, hookOverFloor: hk ? w.spots.hooks.some(([x, z]) => Math.hypot(hk.x - x, hk.z - z) < 0.5) : null }; }
  return out; });
console.log('      story census:', JSON.stringify(s));
check('each band is dressed and the hunters are seated', s[0].penned >= 4 && s[1].biterAtStall === true && s[1].hookOverFloor === true && s[2].anglerOnPlinth === true && s[3].biterAtStall === true, '');
if (shots) {
  const look = async (name, floor, fn) => { await ev(([f, body]) => { const g = window.__game, T = window.T; g.startRun(3); g.enterFloor(f, false); T.idle(0.3); new Function('g', 'T', body)(g, T); T.idle(0.4); g.snap(); }, [floor, fn]); await snap(page, name); };
  await look('s-gardens', 0, "const w = g.world, s0 = w.spawn; const a = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z) + 0.5; const x = s0.x + Math.sin(a) * 26, z = s0.z + Math.cos(a) * 26; T.put(x - 17, w.height(x - 17, z) + 5, z + 4, 1.4); g.cam.pitch = 0.5; g.cam.zoom = 1.9;");
  await look('s-market', 1, "const w = g.world, s0 = w.spawn; const a = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z); const x = s0.x + Math.sin(a) * 24, z = s0.z + Math.cos(a) * 24; T.put(x, w.height(x, z) + 3.4, z, a); g.cam.pitch = 0.5; g.cam.zoom = 1.7; g.cam.yaw = a + 2.5;");
  await look('s-temple', 2, "const w = g.world, s0 = w.spawn; const a = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z) + 1.25; const x = s0.x + Math.sin(a) * 30, z = s0.z + Math.cos(a) * 30; T.put(x - 13, w.height(x - 13, z) + 4, z, 1.57); g.cam.pitch = 0.45; g.cam.zoom = 1.7;");
  await look('s-narrowing', 3, "const w = g.world, s0 = w.spawn; const a = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z); const x = s0.x + Math.sin(a) * 24, z = s0.z + Math.cos(a) * 24; T.put(x, w.height(x, z) + 3.4, z, a); g.cam.pitch = 0.5; g.cam.zoom = 1.8; g.cam.yaw = a + 2.6;");
  await ev(() => { const g = window.__game; g.cam.pitch = 0.56; g.cam.zoom = 1; g.cam.yaw = 0.62; g.startRun(7); });
}

// 11. the real-time loop, real keys, the drawer
await ev(() => { window.__hold = false; });
await page.keyboard.down('KeyQ'); await page.waitForTimeout(1500); await page.keyboard.up('KeyQ');
await ev(() => window.__game.setFull(true, true)); // the tuning drawer belongs to the full view
await page.click('#music-tab'); await page.waitForTimeout(700);
s = await ev(() => { const g = window.__game; const el = document.getElementById('m-menace'); el.value = 90; el.dispatchEvent(new Event('input')); document.getElementById('preset-copy').click(); return { open: document.getElementById('drawer').classList.contains('open'), menace: g.music.params.menace, audio: g.music.running, now: document.getElementById('music-now').textContent, yawRate: +g.rig.yawRate.toFixed(2) }; });
const live = await ev(() => { const g = window.__game, m = g.music, rest = m.params.energy; const feed = (a, sec) => { for (let t = 0; t < sec; t += 0.1) m.update(0.1, { speed: 0, coil: 0, danger: 0, low: false, alive: true, activity: a }); return m.energy; };
  const quiet = feed(0, 40), busy = feed(1, 8), after = feed(0, 40);
  const sc = g.world.schools.find((x) => x.left > 0), here = g.rig.pos.clone(); g.rig.pos.set(sc.x, g.rig.pos.y, sc.z); const bySwarm = g.activity(); g.rig.pos.copy(here);
  return { rest, quiet, busy, after, bySwarm }; });
check('the band\'s energy rests where its slider is, climbs with what is going on round the fish and settles again; a swarm close by counts', Math.abs(live.quiet - live.rest) < 0.03 && live.busy > 0.95 && Math.abs(live.after - live.rest) < 0.03 && live.bySwarm > 0.1 && live.bySwarm <= 1, JSON.stringify(live));
// length is the dive's money: growing costs more the longer the fish is, a rift takes a toll, and a full-grown fish eats into its crest
const len = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); for (const h of g.foes.hooks) h.pos.y += 500;
  const costs = Array.from({ length: 16 }, (_, i) => g.growCost(10 + i)), fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } };
  const grow = { first: costs[0], last: costs[15], total: costs.reduce((a, b) => a + b, 0), rising: costs.every((c, i) => !i || c >= costs[i - 1]), bitten: g.growCost(6), pearl: g.growCost(10, 0.8) };
  const b0 = g.run.segs; g.addFood(5); grow.five = g.run.segs - b0; g.run.segs = 25; g.buildFish(25); g.run.food = 0; g.addFood(16); grow.sixteen = g.run.segs; g.addFood(1); grow.seventeen = g.run.segs;
  // full grown: thirty more fish fill the crest; charged, a dash carries further and the ram that lands counts double and spends it
  g.addFood(15); const half = g.run.charge; g.addFood(15); const G = g.guard, hits0 = G.state.hits;
  { G.debug.set('stuck', 5); T.idle(0.05); const f = G.debug.leg(1), dx = f.x - G.pos.x, dz = f.z - G.pos.z, d = Math.hypot(dx, dz); // the Keeper open, and the dash at one of its legs, from outside
    T.put(f.x + dx / d * 2.9, G.pos.y + 0.3, f.z + dz / d * 2.9, Math.atan2(-dx, -dz)); g.run.safe = 5; g.run.dashCool = 0; var at = { ...T.none(), dir: { x: -dx / d, y: 0, z: -dz / d } }; }
  g.sim(1 / 60, { ...at, dashNow: true }); const reach = g.rig.dashT; g.sim(0.35, at);
  const crest = { half, full: 1, reach: +reach.toFixed(2), blows: G.state.hits - hits0, after: g.run.charge, segs: g.run.segs };
  // the toll: a body of twenty goes down the rift and comes out fifteen, and the shells that rode on what was taken move up it
  const dive = () => { const r = g.world.rift, w = g.world.goal; T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - r.step - 5.2, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); const at = g.run.state; T.idle(2.6); return at; };
  G.debug.fall(); T.idle(0.3); g.run.segs = 20; g.buildFish(20); g.run.shells = []; g.giveShell('fan'); g.giveShell('ring'); g.run.safe = 1e9;
  const shells0 = g.run.shells.map((x) => x.seg).sort((a, b) => a - b).join(), owed = g.tollOf(20), st = dive();
  const toll = { owed, state: st, floor: g.run.floor, segs: g.run.segs, shells0, shells: g.run.shells.map((x) => x.seg).sort((a, b) => a - b).join(), kinds: g.run.shells.length };
  // too short to spare it: turned back while there is a swarm here it could take, let through for nothing when there is not
  g.guard.debug.fall(); T.idle(0.3); g.run.segs = 9; g.buildFish(9); g.run.safe = 1e9; const r1 = dive(), stay = { state: r1, floor: g.run.floor, segs: g.run.segs, back: g.run.state, owed: g.tollOf(9) };
  for (const sc of g.world.schools) g.world.take(sc); const r2 = dive(), free = { state: r2, floor: g.run.floor, segs: g.run.segs };
  return { grow, crest, toll, stay, free }; });
check('growing costs more the longer the fish is: five fish for a segment at the start, seventeen at the top, and a bitten fish grows back at the first price', len.grow.first === 5 && len.grow.last === 17 && len.grow.rising && len.grow.total > 165 && len.grow.total < 185 && len.grow.bitten === 5 && len.grow.pearl === 4 && len.grow.five === 1 && len.grow.sixteen === 25 && len.grow.seventeen === 26, JSON.stringify(len.grow));
check('a full-grown fish eats into its crest: charged, its dash carries half as far again and the ram that lands counts double and spends it', len.crest.half === 0.5 && len.crest.reach > 0.26 && len.crest.blows === 2 && len.crest.after === 0 && len.crest.segs === 26, JSON.stringify(len.crest));
check('a rift takes its toll: a body of twenty comes out fifteen, and the shells that rode on the tail move up the body', len.toll.owed === 5 && len.toll.state === 'descend' && len.toll.floor === 1 && len.toll.segs === 15 && len.toll.shells0 === '15,18' && len.toll.shells === '12,15' && len.toll.kinds === 2, JSON.stringify(len.toll));
check('a fish too short to spare the toll is turned back while there is a swarm here it could take, and let through for nothing when there is not', len.stay.owed === 0 && len.stay.state === 'refused' && len.stay.floor === 1 && len.stay.segs === 9 && len.stay.back === 'play' && len.free.state === 'descend' && len.free.floor === 2 && len.free.segs === 9, JSON.stringify({ stay: len.stay, free: len.free }));
// the Keeper walks on its own legs: feet planted, body riding on them over the ground as it lies
const crab = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  const G = g.guard, S = G.state, w = g.world, r = w.rift, R = G.rig, W = R.walker, home = { x: r.x - r.nx * 24, z: r.z - r.nz * 24 };
  T.put(home.x - r.nx * 36, w.height(home.x - r.nx * 36, home.z - r.nz * 36) + 2, home.z - r.nz * 36, 0); g.run.safe = 1e9; // the fish well away: it has its ground to itself
  S.ang = 2.75; G.pos.set(home.x + Math.sin(S.ang) * 8.6, 0, home.z + Math.cos(S.ang) * 8.6); G.pos.y = w.height(G.pos.x, G.pos.z) + 0.9; T.idle(0.6); // where the ground falls away
  const steps0 = W.body.steps; let air = 0, off = 0, lean = 0, want = 0, ride = 0, n = 0, p = new G.pos.constructor();
  for (let i = 0; i < 50; i++) { T.idle(0.06); air = Math.max(air, W.stepping);
    for (const l of W.legs) if (l.t < 0) off = Math.max(off, Math.abs(l.foot.y - w.footing(p.copy(l.foot)).y)); // every foot that is down is on the ground, or on a stone
    const m = G.mesh, c = Math.cos(m.rotation.y), sn = Math.sin(m.rotation.y), h = (x, z) => w.height(G.pos.x + x * c + z * sn, G.pos.z - x * sn + z * c); // the ground under it, across the body and along it
    const across = Math.atan((h(2.6, 0) - h(-2.6, 0)) / 5.2), along = -Math.atan((h(0, 1.9) - h(0, -1.9)) / 3.8);
    want = Math.max(want, Math.hypot(across, along)); lean += (m.rotation.z * across + m.rotation.x * along) / (Math.hypot(across, along) + 1e-6); ride += m.position.y - W.body.ground; n++; }
  const walked = { steps: W.body.steps - steps0, air, off: +off.toFixed(3), slope: +want.toFixed(2), lean: +(lean / n).toFixed(2), ride: +(ride / n).toFixed(2), y: +(G.pos.y - w.height(G.pos.x, G.pos.z)).toFixed(2) };
  T.put(G.pos.x - r.nx * 6, w.height(G.pos.x - r.nx * 6, G.pos.z - r.nz * 6) + 1.2, G.pos.z - r.nz * 6, Math.atan2(r.nx, r.nz)); g.run.safe = 1e9; S.cool = 99; T.idle(1.6); // a fish comes near, nose first
  const to = Math.atan2(g.rig.pos.x - G.pos.x, g.rig.pos.z - G.pos.z), turn = Math.abs(Math.atan2(Math.sin(G.mesh.rotation.y - to), Math.cos(G.mesh.rotation.y - to)));
  const big = R.claws.find((k) => k.big), small = R.claws.find((k) => !k.big);
  const wary = { pose: +R.pose.wary.toFixed(2), claws: +big.wrist.y.toFixed(2), turn: +turn.toFixed(2) };
  // its tail left in reach: the strike is the big claw's, the one on its right
  T.put(G.pos.x - r.nx * 5.4, w.height(G.pos.x - r.nx * 5.4, G.pos.z - r.nz * 5.4) + 1.1, G.pos.z - r.nz * 5.4, Math.atan2(r.nx, r.nz) + Math.PI); g.run.safe = 1e9; T.idle(0.3); G.debug.set('slam', 0.5);
  const tip = (k) => k.hand.localToWorld(p.set(0, -0.2 * k.stout, k.l2 + k.span * 0.8)).clone(), reach = { big: 9, small: 9 };
  for (let i = 0; i < 16; i++) { T.idle(0.05); G.mesh.updateMatrixWorld(true); const J = g.rig.joints; let tail = J[J.length - 1], near = 1e9; for (let j = Math.ceil((J.length - 1) * 0.4); j < J.length; j++) { const d = J[j].distanceTo(G.pos); if (d < near) { near = d; tail = J[j]; } }
    reach.big = Math.min(reach.big, tip(big).distanceTo(tail)); reach.small = Math.min(reach.small, tip(small).distanceTo(tail)); }
  const claws = { right: big.shoulder.x < 0, longer: +((big.l1 + big.l2 + big.span) / (small.l1 + small.l2 + small.span)).toFixed(2), big: +reach.big.toFixed(2), small: +reach.small.toFixed(2) };
  S.cool = 99; T.idle(0.5); G.debug.hurt(1.6); T.idle(0.3); const stun = +R.pose.crouch.toFixed(2); G.debug.fall(); T.idle(2.5);
  return { walked, wary, claws, stun, down: { roll: +G.mesh.rotation.z.toFixed(2), curled: +Math.max(...W.legs.map((l) => l.tip.distanceTo(l.curl))).toFixed(2) } }; });
check('the Keeper walks on its legs: its feet stay planted and step in turn, on the ground or on a stone, and its shell rides on them and leans with the slope', crab.walked.steps >= 12 && crab.walked.air >= 1 && crab.walked.air <= 9 && crab.walked.off < 0.05 && crab.walked.slope > 0.1 && crab.walked.lean > 0.015 /* (review polish: 0.05 at 2ff5016, 0.02 with the Keeper's ground cleared of columns and rubble, which it no longer stands on) */ && Math.abs(crab.walked.ride - 3.64) < 0.3 && Math.abs(crab.walked.y - 3.6) < 0.4, JSON.stringify(crab.walked));
check('it turns to a fish that comes near and puts its big claw up; rammed, it sags; beaten, it goes over on its back and its legs curl', crab.wary.pose > 0.55 /* (0.65 before the ground was cleared, 0.59 after) */ && crab.wary.claws > 0.7 && crab.wary.turn < 0.5 && crab.stun > 0.3 && crab.down.roll > 1.8 && crab.down.curled < 0.25, JSON.stringify(crab));
check('its claws are not a pair: the right one is much the bigger, and that is the one that comes down on a tail', crab.claws.right && crab.claws.longer > 1.25 && crab.claws.big < 2.1 && crab.claws.big < crab.claws.small - 0.8 /* (review polish: 0.81 before the ground was cleared, 1.65 after in a page of its own and 1.89 in this suite; the big claw still lands far nearer the tail than the small one) */ && crab.claws.small > 0.9, JSON.stringify(crab.claws));
// what the Keeper's pieces say (crab.js): its eyes go where the blow will, a numb leg lies low, each leg torn off cracks the shell, and from two it rages
const crabParts = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  const G = g.guard, S = G.state, w = g.world, r = w.rift, R = G.rig, W = R.walker, F = g.KEEPER_FIGHT, v = G.pos.clone(), u = G.pos.clone(), out = {}, big = R.claws.find((k) => k.big);
  const home = { x: r.x - r.nx * 24, z: r.z - r.nz * 24 }; G.pos.set(home.x, w.height(home.x, home.z) + 0.9, home.z);
  // how far off a point each eye is looking (radians, as seen from above), and how upright its stalk stands (1: straight up; below 0: hanging)
  const off = (p) => Math.max(...R.eyes.map((e) => { G.mesh.updateMatrixWorld(true); e.ball.getWorldDirection(v); e.ball.getWorldPosition(u); const a = Math.atan2(p.x - u.x, p.z - u.z) - Math.atan2(v.x, v.z); return Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); }));
  const upright = () => Math.min(...R.eyes.map((e) => { G.mesh.updateMatrixWorld(true); return v.set(0, 1, 0).transformDirection(e.mesh.matrixWorld).y; }));
  const gaze = () => R.pose.gaze.clone().applyMatrix4(G.mesh.matrix), tip = () => big.hand.localToWorld(v.set(0, -0.2 * big.stout, big.l2 + big.span * 0.8)).clone();
  const lie = (far) => { const yaw = G.mesh.rotation.y, fx = Math.sin(yaw), fz = Math.cos(yaw), half = g.rig.length / 2, x = G.pos.x + fx * far + fz * half, z = G.pos.z + fz * far - fx * half; T.put(x, w.height(x, z) + 1.6, z, yaw + Math.PI / 2); };
  const until = (state, secs = 8) => { let t = 0; while (S.state !== state && t < secs) { g.sim(0.02, T.none()); t += 0.02; } };
  // a fish near, and nothing doing: its eyes are on the fish
  g.run.segs = 16; g.buildFish(16); T.put(G.pos.x - r.nx * 6, w.height(G.pos.x - r.nx * 6, G.pos.z - r.nz * 6) + 1.2, G.pos.z - r.nz * 6, Math.atan2(r.nx, r.nz)); g.run.safe = 1e9; S.cool = 99; T.idle(1.8);
  out.wary = { off: +off(g.rig.pos).toFixed(2), up: +upright().toFixed(2), glow: +R.pose.glow.toFixed(2), cracks: R.cracks.filter((c) => c.visible).length, rage: +R.pose.rage.toFixed(2) };
  // the great claw: once it is aimed the fish goes, and the eyes stay on the place the claw will come down, which is where it does come down
  G.debug.set('stalk'); Object.assign(S, { cool: 0, stun: 0, flash: 0, jabT: 9, chargeT: 9, digT: 9, last: 'sweep' }); lie(3.6); until('slam'); g.sim(F.slam.wind * F.slam.aim + 0.08, T.none());
  T.put(G.pos.x - r.nx * 12, G.pos.y + 1, G.pos.z - r.nz * 12, 0); g.sim(F.slam.wind * (1 - F.slam.aim) - 0.14, T.none()); const at = gaze();
  out.aimed = { state: S.state, off: +off(at).toFixed(2), fish: +Math.hypot(at.x - g.rig.pos.x, at.z - g.rig.pos.z).toFixed(1), glow: +R.pose.glow.toFixed(2), lean: +upright().toFixed(2) };
  until('stuck', 2); g.sim(0.25, T.none()); G.mesh.updateMatrixWorld(true); const claw = tip(); out.landed = { state: S.state, from: +Math.hypot(claw.x - at.x, claw.z - at.z).toFixed(2) };
  // drawn in before it runs; lolling when it is hurt
  G.debug.set('charge', 0.7); T.idle(0.5); out.tucked = +upright().toFixed(2); G.debug.set('stalk'); S.cool = 99; T.idle(0.8); out.again = +upright().toFixed(2);
  // a numb leg lies low, where the others arch; torn off, it leaves a crack; two, and it rages
  G.debug.set('rest', 9); T.idle(0.2); const thigh = (i) => W.legs[i].upper.getWorldDirection(v).y; G.mesh.updateMatrixWorld(true); const sound = thigh(2);
  G.debug.numb(2); let low = 9; for (let i = 0; i < 12; i++) { T.idle(0.05); G.mesh.updateMatrixWorld(true); low = Math.min(low, thigh(2)); } out.numb = { lame: W.legs[2].lame, sound: +sound.toFixed(2), low: +low.toFixed(2), others: +Math.min(thigh(1), thigh(3)).toFixed(2) };
  G.debug.tear(2, false); T.idle(0.3); out.one = { cracks: R.cracks.filter((c) => c.visible).length, its: R.cracks[2].visible, rage: +R.pose.rage.toFixed(2) };
  S.stun = 0; G.debug.set('rest', 9); G.debug.tear(5, true); S.stun = 0; G.debug.set('stalk'); S.cool = 99; for (const b of G.debug.limbs()) b.bait.life = 0; T.put(G.pos.x - r.nx * 40, G.pos.y + 2, G.pos.z - r.nz * 40, 0); T.idle(2.5); // the fish gone (and the legs it lost out of the way: they are bait now): it rages all the same
  let lo = 9, hi = -9, highest = -9; for (let i = 0; i < 30; i++) { T.idle(0.05); lo = Math.min(lo, R.pose.glow); hi = Math.max(hi, R.pose.glow); highest = Math.max(highest, big.wrist.y); } // (the claw waves, slowly: its highest)
  out.two = { cracks: R.cracks.filter((c) => c.visible).length, rage: +R.pose.rage.toFixed(2), claw: +highest.toFixed(2), glow: [+lo.toFixed(2), +hi.toFixed(2)], state: S.state };
  S.cool = 99; G.debug.hurt(1.6); T.idle(0.4); out.hurt = +upright().toFixed(2); G.debug.fall(); T.idle(3); out.down = { up: +upright().toFixed(2), glow: +R.pose.glow.toFixed(2), tris: R.triangles };
  return out; });
check('the Keeper’s eyes are on a fish that is near; through the great claw’s wind-up they turn to the place it is aimed at and stay there when the fish has gone, and that is where the claw comes down', crabParts.wary.off < 0.4 && crabParts.wary.up > 0.8 && crabParts.aimed.state === 'slam' && crabParts.aimed.off < 0.35 && crabParts.aimed.fish > 6 && crabParts.aimed.glow > crabParts.wary.glow + 0.3 && crabParts.landed.state === 'stuck' && crabParts.landed.from < 1.3, JSON.stringify({ wary: crabParts.wary, aimed: crabParts.aimed, landed: crabParts.landed }));
check('its eyes are laid flat when it draws itself in to run and stand again after; they loll when it is hurt, and hang when it is beaten, their light out', crabParts.tucked < 0.45 && crabParts.again > 0.8 && crabParts.hurt < 0.92 && crabParts.down.up < 0.2 && crabParts.down.glow < 0.2 && crabParts.down.tris < 3200, JSON.stringify({ tucked: crabParts.tucked, again: crabParts.again, hurt: crabParts.hurt, down: crabParts.down }));
check('a numb leg lies low where the others arch; a leg torn off leaves a crack in the shell over its own socket, and with two gone it rages: claw up with no fish near, its light pulsing', crabParts.numb.lame && crabParts.numb.sound > 0.15 && crabParts.numb.low < crabParts.numb.sound - 0.3 && crabParts.numb.others > crabParts.numb.low + 0.3 && crabParts.wary.cracks === 0 && crabParts.wary.rage < 0.1 && crabParts.one.cracks === 1 && crabParts.one.its && crabParts.one.rage < 0.2 && crabParts.two.cracks === 2 && crabParts.two.rage > 0.8 && crabParts.two.claw > 0.9 && crabParts.two.glow[1] - crabParts.two.glow[0] > 0.4, JSON.stringify({ numb: crabParts.numb, one: crabParts.one, two: crabParts.two }));
// the Shearer: a sawfish that feels for a fish with its saw, and has two blows
const saw = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(1, false); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
  const G = g.guard, S = G.state, w = g.world, r = w.rift, R = G.rig, along = Math.atan2(r.tx, r.tz), start = { x: r.x - r.nx * 11, z: r.z - r.nz * 11 };
  // Where the fish lies for the blows: outside the row of columns behind the kerb, at a place along the rift from which the Shearer's way to its tail is clear
  // of anything tall, since a blow that meets a column stops on it.
  const lane = (U) => { const p = { x: r.x + r.tx * U - r.nx * (r.w(0) + 7.5), z: r.z + r.tz * U - r.nz * (r.w(0) + 7.5) }, q = G.pos.clone(); for (let k = 0; k <= 1.0001; k += 0.04) for (const back of [0, 1.5, 3, 4.5]) for (const y of [0.8, 2.2]) { q.set(start.x + (p.x - r.tx * back - start.x) * k, r.y + y, start.z + (p.z - r.tz * back - start.z) * k); if (w.inStone(q, 1.0, 1.6)) return null; } return p; }; // (under a lintel is clear: the blows come in low)
  const near = Array.from({ length: 37 }, (_, i) => (i % 2 ? 1 : -1) * Math.ceil(i / 2)).map(lane).find(Boolean), bed = w.height(near.x, near.z); // the nearest clear one to the middle: 0, 1, -1, 2, -2 ...
  const bring = () => { S.ang = Math.atan2(-r.nx, -r.nz); G.pos.set(start.x, r.y + 2.6, start.z); G.debug.set('idle'); S.cool = 0; S.stun = 0; }; // the Shearer to the near side of its round
  // nobody near: it sweeps the saw from side to side, tilted down, and leans into its round
  T.put(near.x - r.nx * 40, bed + 3, near.z - r.nz * 40, 0); g.run.safe = 1e9; S.cool = 99; T.idle(1.5);
  let lo = 9, hi = -9, nod = 0, lean = 0, n = 0; for (let i = 0; i < 70; i++) { T.idle(0.1); lo = Math.min(lo, R.head.x); hi = Math.max(hi, R.head.x); nod += R.head.y; lean += R.pose.roll; n++; }
  const search = { sweep: +(hi - lo).toFixed(2), sides: lo < -0.1 && hi > 0.1, nod: +(nod / n).toFixed(2), lean: +(lean / n).toFixed(2), glow: +R.glow.toFixed(2), state: S.state };
  // a blow: leave the fish at a height over the bed, bring the Shearer round, and watch it through
  const blow = (up) => { T.put(near.x, bed + up, near.z, along); g.run.safe = 1e9; T.idle(0.2); bring(); const segs = g.run.segs, seen = [], o = { felt: 0, swing: 0, swipes: 0, rose: 0, nose: 0 }; let was = 0, t = 0;
    const swung = () => { const h = R.head.x; o.swing = Math.max(o.swing, Math.abs(h)); if (Math.abs(h) > 0.3 && Math.sign(h) !== was) { if (was) o.swipes++; was = Math.sign(h); } };
    g.run.safe = 0; while (t < 12 && !(S.state === 'tired' && seen.includes('charge'))) { T.idle(0.04); t += 0.04; if (seen[seen.length - 1] !== S.state) seen.push(S.state);
      if (S.state === 'sense') o.felt = Math.max(o.felt, R.glow);
      if (S.state === 'aim') { o.rose = Math.max(o.rose, G.pos.y - (bed + up)); o.nose = Math.max(o.nose, R.pose.pitch); }
      if (S.state === 'charge') swung(); }
    for (let i = 0; i < 12; i++) { T.idle(0.04); swung(); } g.run.safe = 1e9; // the saw swings on a moment after the blow
    return { seen: seen.join('>'), mode: S.mode, stuck: S.stuck, lost: segs - g.run.segs, felt: +o.felt.toFixed(2), swing: +o.swing.toFixed(2), swipes: o.swipes, rose: +o.rose.toFixed(1), nose: +o.nose.toFixed(2), tail: +R.pose.pitch.toFixed(2), off: +(G.pos.y - Math.max(w.height(G.pos.x, G.pos.z), r.ledgeY)).toFixed(2), dark: +R.glow.toFixed(2), t: +t.toFixed(1) }; };
  const A = g.SHEARER_FIGHT.aim, slide = A.slide; A.slide = 0; // (these two are about how its blows look: the fish lies still, so for them its line is kept from sliding off a still fish)
  const slash = blow(3.2); g.run.segs = 14; g.buildFish(14); const pin = blow(0.5); A.slide = slide;
  G.debug.fall(); T.idle(2.5);
  return { search, slash, pin, down: +R.pose.roll.toFixed(2) }; });
check('the Shearer sweeps its saw as it searches, tilted down, and lights its teeth when it feels a fish', saw.search.state === 'idle' && saw.search.sides && saw.search.sweep > 0.5 && saw.search.nod < -0.15 && Math.abs(saw.search.lean) > 0.03 && saw.search.glow < 0.6 && saw.slash.felt > 1.2 && /sense>aim>charge>tired/.test(saw.slash.seen), JSON.stringify(saw.search) + ' ' + saw.slash.seen);
check('a tail up in the water gets the slash: the saw whipped from side to side on the way through, and the Shearer spent after it', saw.slash.mode === 'slash' && !saw.slash.stuck && saw.slash.swing > 0.6 && saw.slash.swipes >= 1 && saw.slash.lost >= 1 && saw.slash.dark < 0.4, JSON.stringify(saw.slash));
check('a tail along the bed gets the stoop: it climbs over it, comes down nose first, and its saw sticks in the bed', saw.pin.mode === 'pin' && saw.pin.stuck && saw.pin.rose > 2.2 && saw.pin.nose > 0.6 && saw.pin.lost >= 1 && saw.pin.off > 1 && saw.pin.off < 2.4 && saw.pin.tail > 0.5 && saw.down > 2, JSON.stringify(saw.pin) + ' down ' + saw.down);
// its pieces (sawfish.js): the tail is a strand of its own, the gills heave when it is spent, and what is knocked off the saw leaves it and lies on the bed
const sawParts = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(1, false); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
  const G = g.guard, S = G.state, w = g.world, r = w.rift, R = G.rig, tail = R.tail, n = tail.n, out = {};
  T.put(r.x - r.nx * 60, w.height(r.x - r.nx * 60, r.z - r.nz * 60) + 3, r.z - r.nz * 60, 0); g.run.safe = 1e9; S.cool = 99; // the fish well away, and the dive held still: the rig is moved by hand
  // the tail. Swimming straight, it sweeps to both sides; turned hard, it is left behind, and comes back when the turning stops
  const st = { x: G.pos.x, y: G.pos.y + 4, z: G.pos.z, yaw: 0, speed: 3, climb: 0, mood: 'search', mode: 'slash', side: 1, k: 0, look: null, time: 0 }, late = () => tail.local[n].distanceTo(tail.shape[n]);
  const run = (secs, turn = 0) => { let most = 0, lo = 9, hi = -9; for (let t = 0; t < secs; t += 1 / 60) { st.time += 1 / 60; st.yaw += turn / 60; st.x += Math.sin(st.yaw) * st.speed / 60; st.z += Math.cos(st.yaw) * st.speed / 60; R.update(1 / 60, st); most = Math.max(most, late()); lo = Math.min(lo, tail.local[n].x); hi = Math.max(hi, tail.local[n].x); } return { late: +most.toFixed(2), lo: +lo.toFixed(2), hi: +hi.toFixed(2) }; };
  run(3); out.straight = run(6); out.turned = run(0.6, 2.2); run(1.6); out.settled = +late().toFixed(2);
  // its breath. Searching, it is shallow and slow; spent, it pants, the breathing holes lit, the lids half down
  const breathe = (secs) => { let lo = 9, hi = -9, lit = 0, ups = 0, was = R.pose.heave, rising = false; for (let t = 0; t < secs; t += 1 / 60) { st.time += 1 / 60; R.update(1 / 60, st); const h = R.pose.heave; lo = Math.min(lo, h); hi = Math.max(hi, h); lit = Math.max(lit, R.pose.pant); if (h > was + 1e-4 && !rising) { rising = true; ups++; } else if (h < was - 1e-4) rising = false; was = h; } return { lo: +lo.toFixed(2), hi: +hi.toFixed(2), lit: +lit.toFixed(2), breaths: ups, lid: +R.pose.lid.toFixed(2) }; };
  st.speed = 2; run(2); out.calm = breathe(4); st.mood = 'tired'; st.speed = 0.3; run(1.5); out.spent = breathe(4); out.hang = +tail.local[n].y.toFixed(2);
  // its teeth. Over the shelf, spent: a row goes, and then the saw is snapped
  const bed = (m) => +(m.getWorldPosition(G.pos.clone()).y - w.height(m.getWorldPosition(G.pos.clone()).x, m.getWorldPosition(G.pos.clone()).z)).toFixed(2), on = () => R.teeth.filter((t) => !t.off && (t.mesh.parent === R.saw || t.mesh.parent.parent === R.saw)).length;
  G.pos.set(r.x - r.nx * 17, w.height(r.x - r.nx * 17, r.z - r.nz * 17) + 2.6, r.z - r.nz * 17); G.debug.set('tired', 40); T.idle(0.3); out.whole = { teeth: on(), loose: R.loose.length, saw: R.worn };
  G.debug.tooth(1, 1.5); T.idle(0.2); out.knocked = { teeth: on(), loose: R.loose.length, saw: R.worn, up: Math.max(...R.loose.map((o) => bed(o.mesh))) }; S.stun = 0; G.debug.set('tired', 40); T.idle(7);
  out.lying = { rest: R.loose.filter((o) => o.rest).length, high: Math.max(...R.loose.map((o) => bed(o.mesh))), far: +Math.max(...R.loose.map((o) => o.mesh.position.distanceTo(G.pos))).toFixed(1), stumps: on() };
  G.wrapped(); T.idle(0.1); S.stun = 0; G.debug.set('tired', 40); T.idle(7); const end = R.loose.find((o) => o.mesh.children.length > 0);
  out.snapped = { saw: R.worn, onSaw: on(), end: !!end && end.rest, endHigh: end ? bed(end.mesh) : 9, rest: R.loose.filter((o) => o.rest).length, loose: R.loose.length, tris: R.triangles };
  return out; });
check('the Shearer’s tail is a piece of its own: swimming straight it sweeps to both sides, turned hard it is left well behind, and it comes back when the turning stops', sawParts.straight.lo < -0.25 && sawParts.straight.hi > 0.25 && sawParts.straight.late < 0.3 && sawParts.turned.late > 0.45 && sawParts.settled < 0.25, JSON.stringify({ straight: sawParts.straight, turned: sawParts.turned, settled: sawParts.settled }));
check('searching, it breathes slow and shallow; spent, it pants: the gills fill and empty more than once a second, the breathing holes light, its lids come half down and its tail hangs', sawParts.calm.hi < 0.4 && sawParts.calm.lit < 0.3 && sawParts.calm.breaths <= 3 && sawParts.spent.lo < 0.15 && sawParts.spent.hi > 0.85 && sawParts.spent.lit > 1.2 && sawParts.spent.breaths >= 5 && sawParts.spent.lid > 0.4 && sawParts.hang < -0.25, JSON.stringify({ calm: sawParts.calm, spent: sawParts.spent, hang: sawParts.hang }));
check('a row of teeth knocked out leaves the saw as eight pieces, which sink and lie on the bed; snapped, the end of the saw comes away with the teeth still on it and lies there too',
  sawParts.whole.teeth === 32 && sawParts.whole.loose === 0 && sawParts.knocked.teeth === 24 && sawParts.knocked.loose === 8 && sawParts.knocked.saw === '1|false' && sawParts.knocked.up > 0.5 && sawParts.lying.rest === 8 && sawParts.lying.high < 0.2 && sawParts.lying.far < 14
  && sawParts.snapped.saw === '3|true' && sawParts.snapped.end && sawParts.snapped.endHigh < 0.3 && sawParts.snapped.onSaw < 12 && sawParts.snapped.rest === sawParts.snapped.loose && sawParts.snapped.tris < 2500, JSON.stringify(sawParts));
const cast = await ev(() => { const g = window.__game, m = g.music, quiet = { speed: 0, coil: 0, danger: 0, low: false, alive: true };
  const feed = (c, sec) => { for (let t = 0; t < sec; t += 0.1) m.update(0.1, { ...quiet, cast: c }); return m.state.sitting.join(); };
  const none = feed({}, 12), one = feed({ biter: 0.9 }, 4), many = feed({ biter: 0.9, angler: 0.8, hook: 0.7, drifter: 0.6, warden: 0.3 }, 6), names = (m.describe() || { sitting: [] }).sitting.join();
  const heard = Object.keys(g.castNear()).length >= 0 && ['biter', 'angler', 'hook', 'drifter', 'leech', 'keeper', 'shearer', 'lamplighter', 'warden', 'sum'].every((id) => m.audition(id) === true);
  const gone = feed({}, 14); const G = g.guard, here = g.rig.pos.clone(); let byKeeper = 1; if (G && !G.done) { g.rig.pos.copy(G.pos); byKeeper = g.castNear()[G.kind]; g.rig.pos.copy(here); } // a keeper, where this band still has one
  return { none, one, many, names, heard, gone, kind: G ? G.kind : null, byKeeper }; });
check('every hunter and keeper has an instrument: it sits in while the creature is near, three at most with the keeper first, and each can be heard alone', cast.none === '' && cast.one === 'biter' && cast.many === 'warden,biter,angler' && /bowed cello/.test(cast.names) && cast.heard && cast.gone === '' && cast.byKeeper > 0.9, JSON.stringify(cast));
const floor = await ev(() => { const g = window.__game, m = g.music, quiet = { speed: 0, coil: 0, danger: 0, low: false, alive: true }, play = (secs) => { for (let t = 0; t < secs; t += 0.1) m.update(0.1, { ...quiet, cast: { keeper: 1 } }); };
  m.audition('keeper'); m.state.shownAt = -99; m.state.show = null; const l0 = m.state.licks, first = m.flourish('keeper', 'fill'), again = m.flourish('keeper', 'fill'), kind = m.state.show && m.state.show.kind; // a fill; and a second one straight after is turned away
  const solo = m.flourish('keeper', 'solo'), now = m.state.show && m.state.show.kind, nobody = m.flourish('biter', 'fill');
  return { first, again, kind, solo, now, nobody, licks: m.state.licks - l0 }; });
check('a keeper’s instrument can take the floor: a fill, which is turned away if another was played a moment ago so that they stay rare, and a solo, which is not; a hunter has neither', floor.first === true && floor.again === false && floor.kind === 'fill' && floor.solo === true && floor.now === 'solo' && floor.nobody === false, JSON.stringify(floor));
// ---- the turnaround (TURN in music.js): the Keeper's line on its own, read note by note from st.log, with no sound card (an OfflineAudioContext)
const turn = await ev(async () => {
  const M = await import('/game/music.js'), fresh = () => M.createMusic({ context: new OfflineAudioContext(2, 44100, 44100) });
  const line = (set, bars = 9, extra = null) => { const m = fresh(); for (const [k, v] of Object.entries(set)) m.set(k, v); if (extra) extra(m); m.state.log = []; m.line('keeper', bars, { bpm: 120 }); return m.state.log.map((e) => [e.at[0], e.at[1], e.m, +(e.dur / 0.5).toFixed(3), +e.v.toFixed(3)]); };
  const byBar = (L) => { const o = {}; for (const x of L) (o[x[0]] ||= []).push(x); return o; };
  const off = line({ turn: 0 }), def = line({}), pass = line({ turnsize: 0 }), big = line({ turnsize: 1 }), lo = line({ turnheight: 0 }), hi = line({ turnheight: 1 });
  const same = (A, b) => JSON.stringify(byBar(A)[b] || []) === JSON.stringify(byBar(off)[b] || []);
  const differs = (L) => [...Array(9).keys()].filter((b) => !same(L, b)).map((b) => b + 1).join();
  const figure = (L, b) => (byBar(L)[b] || []).map((x) => x[1]).join(), at = (L, b, tick) => (byBar(L)[b] || []).find((x) => x[1] === tick);
  const lands = (L, b) => { const f = byBar(L)[b], next = at(off, b + 1, 0)[2], last = f[f.length - 1][2]; return next - last; };
  const today = off.every((x) => (x[1] === 0 || x[1] === 6) && x[3] === 1.25 && x[4] === 1) && off.length === 18;
  const p4 = at(pass, 3, 5)[2], root4 = at(off, 3, 0)[2], fifth4 = at(off, 3, 6)[2];
  const flourished = differs(line({}, 9, (m) => { m.state.showEnd = 1e9; })); // a show still ringing: nothing turns round
  // the band as it plays, with the Keeper sitting in: a solo in the fourth bar takes it over, and the eighth still turns round
  const band = async (solo, cast = { keeper: 1 }, set = {}) => { const m = fresh(); for (const [k, v] of Object.entries(set)) m.set(k, v); m.state.log = []; let fired = false; const turns = {};
    await m.render(24, () => { if (solo && !fired && m.state.bar === 3) fired = m.flourish('keeper', 'solo'); turns[m.state.bar] = m.state.turnBy; return { cast }; });
    const tub = (b) => m.state.log.filter((e) => e.voice === 'tuba' && !e.show && e.at[0] === b && (e.at[1] === 5 || e.at[1] === 9)).length;
    return { bar4: tub(3), bar8: tub(7), shown: m.state.log.filter((e) => e.show).length, fired, turns: Object.entries(turns).filter(([b]) => b > 0 && b < 12).map(([b, id]) => `${+b + 1}:${id || '-'}`).join(' ') }; };
  const plain = await band(false), soloed = await band(true), crowd = await band(false, { keeper: 1, biter: 0.9, angler: 0.8 }, { turnall: 1 }), keepersOnly = await band(false, { keeper: 1, biter: 0.9, angler: 0.8 });
  const g = window.__game; g.music.unlock(); g.music.state.show = null; g.music.state.log = []; const heard = g.music.audition('keeper'), aud = g.music.state.log.map((e) => e.at.join('.')); g.music.state.log = null;
  return { today, def: differs(def), pass: differs(pass), every2: differs(line({ turn: 1 })), every8: differs(line({ turn: 0.33 })), never: differs(line({ turn: 0 })), figDef: figure(def, 3), figPass: figure(pass, 3), figBig: figure(big, 3), figLo: figure(lo, 3), figHi: figure(hi, 3),
    passBetween: (p4 - root4) * (p4 - fifth4) < 0, passKeeps: at(pass, 3, 6)[2] === fifth4 && at(pass, 3, 6)[3] === 1.25, accent: at(def, 3, 6)[4], loudest: Math.max(...[def, pass, big, lo, hi].flat().map((x) => x[4])),
    lands: [lands(def, 3), lands(def, 7), lands(big, 3), lands(lo, 3), lands(hi, 3)], rootKept: [def, pass, big, lo, hi].every((L) => at(L, 3, 0)[2] === root4 && at(L, 3, 0)[3] === 1.25),
    starts: [at(lo, 3, 5)[2], at(hi, 3, 5)[2]], nextKept: [def, pass, big, lo, hi].every((L) => same(L, 4) && same(L, 8)), flourished, plain, soloed, crowd: crowd.turns, keepersOnly: keepersOnly.turns, heard, aud: aud.length, audTurn: aud.filter((x) => /\.(5|9)$/.test(x)).length };
});
check('the Keeper’s line turns round every fourth bar, pam-pa-PAM-pam: bars 1 to 3 and the next bar’s first note are as they were, the walk-up ends a step under it, beat three a touch louder; off, it is note for note today’s',
  turn.today && turn.def === '4,8' && turn.never === '' && turn.figDef === '0,5,6,9' && turn.lands.every((d) => d >= 1 && d <= 2) && turn.rootKept && turn.nextKept && turn.accent === 1.12 && turn.loudest <= 1.12, JSON.stringify(turn));
check('the turnaround’s sliders: one passing note between root and fifth up to a run of four; a higher walk-up starts lower; every 2, 4 or 8 bars, or never',
  turn.pass === '4,8' && turn.figPass === '0,5,6' && turn.passBetween && turn.passKeeps && turn.figBig === '0,5,6,9,11' && turn.starts[1] < turn.starts[0] && turn.every2 === '2,4,6,8' && turn.every8 === '8', JSON.stringify(turn));
check('a keeper’s show wins over a turnaround: a solo in the fourth bar leaves no turnaround there, and the eighth still has one; one line turns round in a bar, the creatures only with the switch and not on the Keeper’s bars; Hear it plays the turnaround',
  turn.flourished === '' && turn.plain.bar4 === 2 && turn.plain.bar8 === 2 && turn.soloed.fired && turn.soloed.shown > 0 && turn.soloed.bar4 === 0 && turn.soloed.bar8 === 2
  && /4:keeper/.test(turn.crowd) && /2:biter/.test(turn.crowd) && !/(^| )(4|8):(biter|angler)/.test(turn.crowd) && !/biter|angler/.test(turn.keepersOnly) && turn.heard && turn.audTurn >= 2, JSON.stringify(turn));
check('the Music drawer opens and its sliders reach the band', s.open && Math.abs(s.menace - 0.9) < 0.01, JSON.stringify(s));
s = await ev(() => { const g = window.__game; const code = g.presetCode(); const r1 = g.applyCode('hey try this one oarfish-music:1:dream=90,energy=20,menace=10,react=40,swing=75,band=80 :)'); const p1 = { ...g.music.params };
  const r2 = g.applyCode('oarfish-music:1:dream=30,menace=95,zone=3'); const here = { ...g.music.params }; g.enterFloor(2, false); const there = { ...g.music.params }; const code3 = g.presetCode(); const r3 = g.applyCode('nonsense'); g.enterFloor(0, false);
  return { code, r1, dream1: p1.dream, r2, dreamHere: here.dream, dreamThere: there.dream, menaceThere: there.menace, code3, r3 }; });
check('preset codes copy, paste for all depths, and paste for one depth', /^oarfish-music:1:dream=\d+/.test(s.code) && s.dream1 === 0.9 && s.dreamHere === 0.9 && s.dreamThere === 0.3 && s.menaceThere === 0.95 && /zone=3$/.test(s.code3) && /not a preset/.test(s.r3), JSON.stringify(s));
s = await ev(() => { const g = window.__game, P = () => ({ ...g.music.params }), saved = () => JSON.parse(localStorage.getItem('oarfish.music') || '{}').all || {};
  const el = document.getElementById('m-turnsize'); el.value = 0; el.dispatchEvent(new Event('input')); const slid = { size: g.music.params.turnsize, saved: saved().turnsize, code: g.presetCode() };
  const r1 = g.applyCode('oarfish-music:1:dream=60,turn=99,turnsize=33,turnheight=80,turnall=100'); const p1 = P(), code1 = g.presetCode(), s1 = saved(), ui1 = ['turn', 'turnsize', 'turnheight', 'turnall'].map((k) => document.getElementById(`m-${k}`).value).join();
  const r2 = g.applyCode('oarfish-music:1:dream=60,energy=50,menace=50,react=70,swing=60,band=50'); const p2 = P(), ui2 = ['turn', 'turnsize', 'turnheight', 'turnall'].map((k) => document.getElementById(`m-${k}`).value).join();
  return { slid, r1, p1: [p1.turn, p1.turnsize, p1.turnheight, p1.turnall], code1, s1: [s1.turn, s1.turnsize, s1.turnheight, s1.turnall], ui1, r2, p2: [p2.turn, p2.turnsize, p2.turnheight, p2.turnall], ui2 }; });
check('the turnaround’s sliders are saved, go into a preset code and come back out of one; a code from before them gives the shipped turnaround',
  s.slid.size === 0 && s.slid.saved === 0 && /turnsize=0/.test(s.slid.code) && s.p1.join() === '0.99,0.33,0.8,1' && /turn=99,turnsize=33,turnheight=80,turnall=100/.test(s.code1) && s.s1.join() === '99,33,80,100' && s.ui1 === '99,33,80,100'
  && s.p2.join() === '0.66,0.66,0.2,0' && s.ui2 === '66,66,20,0', JSON.stringify(s));
// ---- the Keeper's strike (comeBack in music.js): the fill's phrase is as it always was (the run, and the long note on the tick after it), the claw
// has the drums' burst and nothing more, and the oom-pah stays out while the long note rings and comes back on one or three after it, led in by a
// pickup, with a kick under it. Driven as the game drives it (flourish at the wind-up, the burst 0.95 s later on the claw), offline, read from st.log
const strike = await ev(async () => {
  const M = await import('/game/music.js'), SR = 22050, STEP = 0.005, out = {}, CASTV = { keeper: 'tuba', lamplighter: 'celesta', warden: 'cello', shearer: 'sax' };
  const seed = (k) => { let a = k >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const run = async ({ id = 'keeper', pos = 0, solo = false, secs = 15 } = {}) => {
    seed(11); const m = M.createMusic({ context: new OfflineAudioContext(2, secs * SR, SR) }); m.set('farcarry', 0); m.state.log = []; const beats = new Map(); let plan = null, wound = null, clawAt = null;
    await m.render(secs - 1, (t) => {
      for (const b of m.state.beats) beats.set(b.index, b);
      if (!plan && t >= 7) { const G = m.state.beats[m.state.beats.length - 1]; let k = Math.ceil((t + 2.2 - G.at) / G.dur) + G.index; k += (4 - (k % 4)) % 4; const target = G.at + (k - G.index) * G.dur + pos * G.dur; plan = { blowAt: Math.floor((target - 0.012) / STEP) * STEP }; plan.windAt = plan.blowAt - 0.95; }
      if (plan && !wound && t >= plan.windAt - 1e-9) wound = solo ? m.flourish(id, 'solo') : m.flourish(id, 'fill');
      const s = { cast: { [id]: 1 }, speed: 0.35, danger: 0.6, activity: 0.6 };
      if (plan && !solo && clawAt === null && t >= plan.blowAt - 1e-9) { clawAt = t + 0.012; s.hits = [['burst']]; }
      return s;
    }, STEP);
    const log = m.state.log, B = m.state.lastBack, beatOf = (time) => { let best = null; for (const [k, b] of beats) if (b.at <= time + 1e-6 && (best === null || k > best)) best = k; return best; };
    const shows = log.filter((e) => e.show), long = shows[shows.length - 1], beat = beats.get(beatOf(B.T)).dur;
    const back = log.filter((e) => e.tag === 'back' && !e.voice.startsWith('drum')), atR = back.filter((e) => e.at[0] === B.R[0] && e.at[1] === B.R[1]), Rat = atR.length ? atR[0].t : B.at;
    const tickNo = (e) => e.at[0] * 12 + e.at[1];
    return { wound, T: B.T, R: B.R, gap: +((Rat - B.T) / beat).toFixed(2), size: B.size, longAt: long && +(long.t - B.T).toFixed(4), long: long && { m: long.m, v: long.v, beats: +(long.dur / beat).toFixed(2) },
      run: solo ? null : shows.slice(-5).map(tickNo).every((g, i, a) => i === 0 || g === a[i - 1] + 1), // the run and the long note on five ticks in a row
      fromClaw: clawAt === null ? null : +(B.T - clawAt).toFixed(3),
      quiet: log.filter((e) => e.voice === CASTV[id] && !e.show && !e.tag && e.t > B.T + 1e-4 && e.t < Rat - 1e-4).length,
      pick: back.filter((e) => e.t < Rat - 1e-4).map((e) => [e.at[0], e.at[1], e.m]), entry: atR.map((e) => [e.at[0], e.at[1], e.m, +(e.dur / beat).toFixed(2)]),
      firstPickAfter: back.length ? +((back[0].t - B.T) / beat).toFixed(2) : null,
      kicks: log.filter((e) => e.voice === 'drum:kick' && e.tag).map((e) => [e.tag, +((e.t - B.T) / beat).toFixed(2)]), others: log.filter((e) => e.voice.startsWith('drum') && e.tag && e.tag !== 'back').length,
      lineAfter: log.filter((e) => e.voice === CASTV[id] && !e.show && !e.tag && e.t > Rat + 1e-4 && e.t < Rat + 4 * beat).map((e) => e.at[1]) };
  };
  for (const [name, pos] of [['on1', -0.03], ['after2', 1.12], ['off3', 2.64], ['late4', 3.8]]) out[name] = await run({ pos });
  out.solo = await run({ solo: true, secs: 20 });
  out.lamp = await run({ id: 'lamplighter' });
  out.warden = await run({ id: 'warden', pos: 1 });
  return out;
}).catch((e) => ({ error: String(e) }));
const okBack = (r, len) => r && r.wound && r.quiet === 0 && r.R && (r.R[1] === 0 || r.R[1] === 6) && r.gap >= 4 / 3 - 0.01 && r.gap <= 4.6 && r.firstPickAfter >= Math.min(len, 1.7) - 0.03 && r.pick.length === r.size && r.entry.length === 1 && r.kicks.length === 1 && r.kicks[0][0] === 'back' && Math.abs(r.kicks[0][1] - r.gap) < 0.01 && r.others === 0;
check('the Keeper’s strike: its fill is one phrase as it always was (the run, and the long note on the tick after it, before the claw), the claw adds nothing but the drums’ burst, and the oom-pah stays out while the long note rings, never more than about a bar, and comes back on one or three, led in by a pickup with a kick under it, wherever in the bar the claw lands',
  ['on1', 'after2', 'off3', 'late4'].every((k) => { const r = strike[k]; return okBack(r, 1.62) && r.run && r.longAt === 0 && r.long.v === 1.2 && Math.abs(r.long.beats - 1.62) < 0.03 && r.fromClaw < 0; }), JSON.stringify(strike));
check('the oom-pah comes back on its own note: the root on one, the fifth on three, as long as ever, the pickup a step at a time up to it; and then goes on as before',
  ['on1', 'after2', 'off3', 'late4'].every((k) => { const r = strike[k], [bar, tick, m, len] = r.entry[0], last = r.pick[r.pick.length - 1][2]; return len === 1.25 && m - last > 0 && m - last <= 2 && r.lineAfter.some((x) => x === 0 || x === 6); }), JSON.stringify(strike));
check('a solo ends on one or three and its line comes back so; so do the Lamplighter’s and the Warden’s fills, in their own voices',
  okBack(strike.solo, 2.16) && okBack(strike.lamp, 2.16) && okBack(strike.warden, 2.88), JSON.stringify(strike));
// ---- the keeper heard from afar (FAR in music.js): how loud and to which side, the far line outside the three that sit in, and the switch
const far = await ev(async () => {
  const M = await import('/game/music.js'), F = M.FAR, m = M.createMusic({ context: new OfflineAudioContext(2, 22050, 22050) }), h = (d, side, ahead) => m.hearing({ id: 'keeper', d, side, ahead });
  const rows = {}; for (const d of [150, 100, 60, 30, 10]) rows[d] = { ahead: h(d, 0, 1), left: h(d, -1, 0), right: h(d, 1, 0), behind: h(d, 0, -1) };
  const R = (d, w, k) => +rows[d][w][k].toFixed(2);
  const lone = async (set, s, secs = 6) => { const mm = M.createMusic({ context: new OfflineAudioContext(2, secs * 22050, 22050) }); for (const [k, v] of Object.entries(set)) mm.set(k, v); mm.state.log = []; const sat = new Set(); await mm.render(secs - 1, () => { mm.state.sitting.forEach((x) => sat.add(x)); return s; }); return { tuba: mm.state.log.filter((e) => e.voice === 'tuba').length, others: mm.state.log.filter((e) => e.voice !== 'tuba' && !e.voice.startsWith('drum')).length, sat: [...sat].join(), lead: !!mm.state.far && mm.state.ear && +mm.state.ear.gain.toFixed(3) }; };
  const away = { id: 'keeper', d: 80, side: -40, ahead: 0 }, crowd = { biter: 0.9, angler: 0.8, leech: 0.7 };
  return { F, db: [150, 100, 60, 30, 10].map((d) => R(d, 'ahead', 'db')), pan: [150, 100, 60, 30, 10].map((d) => [R(d, 'left', 'pan'), R(d, 'right', 'pan'), R(d, 'ahead', 'pan'), R(d, 'behind', 'pan')]), behind: [R(60, 'behind', 'db') - R(60, 'ahead', 'db'), R(60, 'behind', 'hz') < R(60, 'ahead', 'hz') / 10],
    join: h(F.join, 0, 1).db, past: h(F.reach + 1, 0, 1).gain, steady: [140, 120, 100, 80, 60, 40, 27].map((d) => h(d, 0, 1).db).every((x, i, a) => i === 0 || x > a[i - 1]),
    farPlays: await lone({}, { cast: crowd, far: away }), off: await lone({ farcarry: 0 }, { cast: crowd, far: away }), fallen: await lone({}, { cast: crowd, far: null }), near: await lone({}, { cast: { keeper: 0.8 }, far: { id: 'keeper', d: 6, side: 0, ahead: 6 } }) };
}).catch((e) => ({ error: String(e) }));
check('the keeper carries far: as loud as today from 26 m in, fainter steadily out to 150 m (-27 dB), nothing past it; to the side it is on, wider far off, and quieter and darker behind',
  far.join === 0 && far.db[4] === 0 && Math.abs(far.db[0] + 27) < 0.01 && far.past === 0 && far.steady && far.pan.every(([l, r, a, b]) => l < 0 && r === -l && Math.abs(a) < 1e-9 && Math.abs(b) < 1e-9) && far.pan[0][1] >= 0.6 && far.pan[4][1] <= 0.5 && Math.abs(far.behind[0] + 4) < 0.01 && far.behind[1], JSON.stringify(far));
check('far off, its line plays outside the three that sit in (the three hunters still sit in), it stops with the switch off and when it has fallen; near, it sits in as before',
  far.farPlays.tuba > 4 && far.farPlays.sat === 'biter,angler,leech' && far.farPlays.lead > 0 && far.off.tuba === 0 && far.off.sat === far.farPlays.sat && far.fallen.tuba === 0 && far.near.tuba > 4 && /keeper/.test(far.near.sat), JSON.stringify(far));
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(0, false); T.idle(0.3); const G = g.guard, W = g.world, size = W.size, out = {};
  const at = (x, z, yaw) => { T.put(x, W.height(x, z) + 3, z, yaw); g.snap(); return g.keeperAt(); };
  const a = at(G.pos.x + 40, G.pos.z, -Math.PI / 2); out.toward = g.keeperAt(); // 40 m east of it
  out.edge = at(G.pos.x + size - 12, G.pos.z, Math.PI / 2); // nearly a whole band east of it, so 12 m west round the edge
  const k = g.keeperAt(); out.ahead = k && { d: +k.d.toFixed(1), ahead: Math.sign(Math.round(k.ahead)), side: Math.abs(k.side / k.d) };
  g.guard.debug.fall(); T.idle(0.2); out.fallen = g.keeperAt(); g.startRun(4242); return { a: a && +a.d.toFixed(1), edge: out.edge && +out.edge.d.toFixed(1), toward: out.toward && { ahead: +(out.toward.ahead / out.toward.d).toFixed(2), side: +(out.toward.side / out.toward.d).toFixed(2) }, fallen: out.fallen }; });
check('the game tells the band where its keeper is: the nearest copy round the band’s edge, against the way the camera looks; nothing once it has fallen',
  Math.abs(s.a - 40) < 0.5 && Math.abs(s.edge - 12) < 0.5 && s.fallen === null && s.toward && Math.abs(s.toward.side) <= 1, JSON.stringify(s));
s = await ev(() => { const g = window.__game, saved = () => JSON.parse(localStorage.getItem('oarfish.music') || '{}').all || {};
  const el = document.getElementById('m-farcarry'), was = el.value; el.value = 0; el.dispatchEvent(new Event('input')); const slid = { p: g.music.params.farcarry, saved: saved().farcarry, code: g.presetCode() };
  const r1 = g.applyCode('oarfish-music:1:dream=60,turn=66,farcarry=100'); const p1 = g.music.params.farcarry, ui1 = document.getElementById('m-farcarry').value;
  el.value = 0; el.dispatchEvent(new Event('input')); const r2 = g.applyCode('oarfish-music:1:dream=60,energy=50,menace=50,react=70,swing=60,band=50'); return { was, slid, p1, ui1, p2: g.music.params.farcarry, ui2: document.getElementById('m-farcarry').value }; });
check('the switch for hearing the keeper from afar is in the drawer, on as shipped, saved, in a preset code, and a code from before it turns it on',
  s.was === '100' && s.slid.p === 0 && s.slid.saved === 0 && /farcarry=0/.test(s.slid.code) && s.p1 === 1 && s.ui1 === '100' && s.p2 === 1 && s.ui2 === '100', JSON.stringify(s));
// ---- the oars: pulled in turn on the beat they build a chord and speed; out of time they lose it. Rowed here against a plain count
// kept from the dive's own clock (oars.metronome), since the band's clock is the sound card's and does not stop for a scripted dive.
s = await ev(() => { const g = window.__game, T = window.T, O = g.OARS, dur = O.tempo, east = { ...T.none(), dir: { x: 1, y: 0, z: 0 } }; g.startRun(4242); g.run.safe = 1e9; g.oars.metronome = true;
  const to = (when) => { while (g.run.time < when - 1e-6) g.sim(1 / 60, east); }, beat = () => Math.ceil((g.run.time + 0.06) / dur) * dur;
  T.put(g.rig.pos.x, g.rig.pos.y + 3, g.rig.pos.z, Math.PI / 2); to(g.run.time + 3); const plain = g.rig.speed; to(Math.ceil((g.run.time + 0.06) / dur) * dur + dur * 0.3); const mash = [g.stroke(-1), g.stroke(1), g.stroke(-1), g.run.harmony];
  const built = []; let side = -1; const pull = () => { const r = g.stroke(side); side = -side; return r; };
  for (let i = 0; i < 5; i++) { to(beat()); built.push(pull()); } const top = g.run.harmony;
  for (let i = 0; i < 6; i++) { to(beat()); pull(); } const fast = g.rig.speed, tempo = g.rig.tempo;
  to(beat() + dur * 0.3); const out = [pull(), g.run.harmony];
  to(beat()); pull(); to(beat()); const wait = g.stroke(-side); to(g.run.time + O.both + 0.05); const twice = [wait, g.oars.last, g.run.harmony];
  for (let i = 0; i < 4; i++) { to(beat()); pull(); } const again = g.run.harmony;
  const t0 = beat(); to(t0); pull(); to(t0 + dur * 0.66); const swung = [pull(), g.run.drive]; to(t0 + dur); pull(); to(t0 + dur * 1.66); const swung2 = [pull(), g.run.drive, +g.rig.tempo.toFixed(2)];
  let b = beat(); while (Math.round(b / dur) % 4 !== 0) b += dur; to(b - dur); pull(); to(b); const surge = [g.stroke(-side), g.stroke(side), +g.rig.boost.toFixed(2), g.run.harmony];
  to(g.run.time + dur * 9); const faded = [g.run.harmony, g.run.drive, +g.rig.tempo.toFixed(2)];
  g.oars.metronome = false; g.run.safe = 0;
  return { plain: +plain.toFixed(2), mash, built, top, fast: +fast.toFixed(2), tempo: +tempo.toFixed(2), out, twice, again, swung, swung2, surge, faded }; });
check('the oars: five pulls in turn on the beat build the whole chord and three quarters more speed; a pull out of time or the same oar twice costs a voice; a pull on the swing adds drive; both on the first beat is a surge; and it all fades when the rowing stops',
  s.plain > 3.1 && s.plain < 3.4 && s.mash.join() === ',,,0' && s.built.every((r) => r === 'good' || r === 'perfect') && s.top === 5 && s.fast > s.plain * 1.6 && Math.abs(s.tempo - 1.75) < 0.05 && s.out.join() === 'miss,4' && s.twice.join() === 'wait,miss,4' && s.again === 5 && s.swung.join() === 'drive,1' && s.swung2[0] === 'drive' && s.swung2[1] === 2 && s.surge[0] === 'wait' && s.surge[1] === 'surge' && s.surge[2] > 0.5 && s.surge[3] === 5 && s.faded[0] === 0 && s.faded[1] === 0 && s.faded[2] < 1.03, JSON.stringify(s));
s = await ev(async () => { const g = window.__game; g.music.unlock(); await new Promise((r) => setTimeout(r, 900)); const a = g.music.pulse(); await new Promise((r) => setTimeout(r, 300)); const b = g.music.pulse(), now = g.beatNow();
  return { a: a && { d: +a.d.toFixed(3), i: a.index, dur: +a.dur.toFixed(3) }, b: b && { i: b.index }, band: !!a && now.index === g.music.pulse().index, oar: g.music.oar('good', 3), miss: g.music.oar('miss') }; });
check('the band gives the oars its own beat: which beat is nearest, how far off, and how long a beat is', !!s.a && Math.abs(s.a.d) <= s.a.dur / 2 + 0.02 && Number.isInteger(s.a.i) && s.a.dur > 0.3 && s.a.dur < 0.6 && s.b.i >= s.a.i && s.band && s.oar > 40 && s.miss === null, JSON.stringify(s));
// ---- a catch that lands, catches in a row, and length that shows. (The hold is checked with frames run as the game runs them,
// g.sim with no input given: a step forced from here goes round it.)
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.music.unlock(); const sw = T.swarm('s');
  const hits = [], notes = [], hit0 = g.music.hit, gulp0 = g.music.gulp; g.music.hit = (k, v) => { hits.push([k, v === undefined ? null : +v.toFixed(2)]); return hit0(k, v); }; g.music.gulp = (k, of, v) => { const m = gulp0(k, of, v); notes.push([k, of, m]); return m; };
  T.put(sw.x + 2.6, sw.hy, sw.z + 0.9, 1.1); T.idle(0.8); const before = { segs: g.run.segs, caught: g.run.caught }; let t = 0; while (sw.left > 0 && t < 9) { g.sim(1 / 60, { ...T.none(), coil: 1 }); t += 1 / 60; }
  const frozen = g.run.freeze, at = g.rig.pos.clone(); g.sim(2 / 60); const held = g.rig.pos.distanceTo(at); const mid = { segs: g.run.segs, caught: g.run.caught };
  let grewAt = -1, swell = [], t2 = 0; while (t2 < 2.4) { g.sim(1 / 60, T.none()); t2 += 1 / 60; if (grewAt < 0 && g.run.segs > before.segs) grewAt = t2; if (grewAt >= 0 && g.fishPulse.value.y > 0.05) swell.push(g.fishPulse.value.x); }
  g.music.hit = hit0; g.music.gulp = gulp0;
  return { left: sw.left, frozen: +frozen.toFixed(3), held: +held.toFixed(4), before, mid, after: { segs: g.run.segs, caught: g.run.caught }, grewAt: +grewAt.toFixed(2), catchHit: hits.find((h) => h[0] === 'catch'), grew: hits.some((h) => h[0] === 'grow'),
    notes: notes.length, of: notes[0]?.[1], rising: notes.every((n, i) => !i || (n[0] > notes[i - 1][0] && n[2] > notes[i - 1][2])), swell: [swell.length, +Math.min(...swell).toFixed(2), +Math.max(...swell).toFixed(2)], pulseDone: g.fishPulse.value.y }; });
check('a catch lands: the world holds for an instant, the swarm goes down on a rising run of notes, and only then does the fish grow, with a swell down its body',
  s.left === 0 && s.frozen > 0.03 && s.held < 0.001 && s.mid.segs === s.before.segs && s.mid.caught === s.before.caught && s.after.caught === s.before.caught + 8 && s.after.segs === s.before.segs + 1 && s.grewAt > 0.3 && s.grewAt < 1.4 && s.catchHit && s.catchHit[1] > 0.25 && s.catchHit[1] < 0.45 && s.grew && s.notes >= 4 && s.notes === s.of && s.rising && s.swell[0] > 20 && s.swell[1] < 0.15 && s.swell[2] > 0.9 && s.pulseDone === 0, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.music.unlock(); g.run.segs = 26; g.buildFish(26); const sw = T.swarm('h');
  const hits = [], notes = [], hit0 = g.music.hit, gulp0 = g.music.gulp; g.music.hit = (k, v) => { hits.push([k, v === undefined ? null : +v.toFixed(2)]); return hit0(k, v); }; g.music.gulp = (k, of, v) => { const m = gulp0(k, of, v); notes.push([k, of, m]); return m; };
  T.put(sw.x + 3.4, sw.hy, sw.z + 1.2, 1.1); T.idle(0.8); let t = 0; while (sw.left > 0 && t < 14) { g.sim(1 / 60, { ...T.none(), coil: 1 }); t += 1 / 60; } const frozen = g.run.freeze, caught = g.run.caught; let fed = -1, t2 = 0; while (t2 < 3 && fed < 0) { g.sim(1 / 60, T.none()); t2 += 1 / 60; if (g.run.caught > caught) fed = t2; }
  g.music.hit = hit0; g.music.gulp = gulp0;
  return { left: sw.left, frozen: +frozen.toFixed(3), fed: +fed.toFixed(2), gained: g.run.caught - caught, catchHit: hits.find((h) => h[0] === 'catch'), notes: notes.length, top: notes.length ? notes[notes.length - 1][2] - notes[0][2] : 0, charge: +g.run.charge.toFixed(2) }; });
check('a great swarm is a bigger hit: a longer hold, a longer run of notes that climbs further, and the whole band', s.left === 0 && s.frozen > 0.08 && s.fed > 1.2 && s.gained === 70 && s.catchHit && s.catchHit[1] === 1 && s.notes >= 12 && s.top >= 19 && s.charge === 1, JSON.stringify(s));
s = await ev(async () => { const g = window.__game, T = window.T; g.startRun(4242); g.music.unlock(); const small = g.world.schools.filter((x) => x.tier === 's'), chain = [], band = [], hits = [], hit0 = g.music.hit; g.music.hit = (k, v) => { hits.push(k); return hit0(k, v); };
  for (const sw of small.slice(0, 4)) { g.sim(0.05, T.none()); T.put(sw.x + 2.6, sw.hy, sw.z + 0.9, 1.1); T.idle(0.5); let t = 0; while (sw.left > 0 && t < 6) { T.coil(0.1); t += 0.1; } T.idle(0.2); chain.push(g.run.chain); band.push(g.music.state.chain); }
  g.music.hit = hit0; const top = g.run.chain, heat = +g.music.state.heat.toFixed(2); T.idle(g.CHAIN.window + 0.5); const lapsed = g.run.chain, bandAfter = g.music.state.chain;
  const sw = small[4]; T.put(sw.x + 2.6, sw.hy, sw.z + 0.9, 1.1); T.idle(0.5); let t = 0; while (sw.left > 0 && t < 6) { T.coil(0.1); t += 0.1; } const fresh = g.run.chain;
  // what the layers sound like, without a speaker: six seconds of the band with no chain and with all of one
  const M = await import('/game/music.js'), loud = async (level) => { const off = new OfflineAudioContext(2, 44100 * 6, 44100), m = M.createMusic({ context: off }), buf = await m.render(6, () => ({ speed: 0.4, chain: level })), d = buf.getChannelData(0); let e = 0; for (let i = 0; i < d.length; i++) e += d[i] * d[i]; return Math.sqrt(e / d.length); };
  const quiet = await loud(0), full = await loud(3);
  return { chain, band, top, heat, lapsed, bandAfter, fresh, entrances: hits.filter((k) => k === 'chain').length, quiet: +quiet.toFixed(4), full: +full.toFixed(4) }; });
check('catches in a row add to the band, one layer a catch up to the solo; with nothing caught in time it goes back, and the next catch starts again', s.chain.join() === '0,1,2,3' && s.band.join() === '0,1,2,3' && s.top === 3 && s.heat > 0.5 && s.lapsed === 0 && s.bandAfter === 0 && s.fresh === 0 && s.entrances === 3 && s.full > s.quiet * 1.15, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.music.unlock(); const tall = (n) => { g.run.segs = n; g.buildFish(n); const m = g.scene.getObjectByName('Oarfish'); m.geometry.computeBoundingBox(); return +m.geometry.boundingBox.max.y.toFixed(3); }, glow = () => +g.scene.getObjectByName('Oarfish').material.find((m) => m.name === 'FinRed').emissiveIntensity.toFixed(2);
  const h = [10, 13, 14, 19, 26].map(tall), day = [10, 14, 26].map((n) => { tall(n); return glow(); }); g.enterFloor(3, false); const dark = [10, 26].map((n) => { tall(n); return glow(); }); g.enterFloor(0, false);
  const hits = [], hit0 = g.music.hit; g.music.hit = (k, v) => { hits.push(k); return hit0(k, v); }; g.run.segs = 13; g.buildFish(13); g.run.food = 0; g.addFood(g.growCost(13)); g.music.hit = hit0; T.idle(0.2);
  return { rank: [13, 14, 18, 19, 23, 24, 26].map(g.stature).join(''), h, day, dark, hits: hits.join(), segs: g.run.segs, slow: g.fishPulse.value.y > 1 }; });
check('length shows: at 14, 19 and 24 segments the crest stands taller and the fins glow deeper, and reaching one is marked', s.rank === '0112233' && Math.abs(s.h[1] - s.h[0]) < 0.01 && s.h[2] > s.h[1] * 1.1 && s.h[3] > s.h[2] * 1.1 && s.h[4] > s.h[3] * 1.1 && s.day[0] === 0 && s.day[1] > 0.05 && s.day[2] > s.day[1] + 0.2 && s.dark[1] > s.dark[0] * 2 && s.hits === 'crest' && s.segs === 14 && s.slow, JSON.stringify(s));
// ---- body puzzles in the ruins: three kinds in every band but the last (two there), each opening a cache
s = await ev(() => { const g = window.__game, T = window.T, out = { bands: [] };
  for (let f = 0; f < 5; f++) { g.startRun(4242); if (f) g.enterFloor(f, false); const P = g.world.react.puzzles, r = g.world.rift, sp = g.rig.pos; out.bands.push(P.map((p) => p.kind[0]).join('') + (P.every((p) => (!r || Math.hypot(p.x - r.x, p.z - r.z) > 14) && Math.hypot(p.x - sp.x, p.z - sp.z) > 12) ? '' : '!')); }
  g.startRun(4242); g.run.safe = 1e9; const P = g.world.react.puzzles, h = (x, z) => g.world.height(x, z), fed = () => g.run.caught, east = (dx, dz, v = 0) => ({ ...T.none(), dir: { x: dx, y: 0, z: dz }, vertical: v });
  // the capstan: a pass beside it turns it a little and it unwinds; a body coiled round it turns it all the way
  { const p = P.find((x) => x.kind === 'capstan'), c = p.cache, lid0 = Math.hypot(c.lid.x - c.x, c.lid.z - c.z); T.put(p.x - 6, p.y + 0.3, p.z + 1.6, Math.PI / 2); g.sim(3.4, east(1, 0)); const passed = +p.k.toFixed(2), slid = Math.hypot(c.lid.x - c.x, c.lid.z - c.z); T.put(p.x + 30, p.y, p.z); T.idle(6); const unwound = +p.k.toFixed(2);
    const before = fed(); T.put(p.x + 2.6, p.y + 0.2, p.z + 0.9, 1.1); T.idle(0.3); let t = 0; while (!p.done && t < 30) { T.coil(0.1); t += 0.1; } T.idle(2.5); out.capstan = { lid0, passed, slid: +slid.toFixed(2), unwound, done: p.done, t: +t.toFixed(1), turned: +Math.abs(p.turn / (Math.PI * 2)).toFixed(2), fed: fed() - before, open: c.open, off: +Math.hypot(c.lid.x - c.x, c.lid.z - c.z).toFixed(2) }; }
  // the windows: two and then a stall puts them out; all four in one pass opens the cache
  { const p = P.find((x) => x.kind === 'windows'), H = p.hoops, thread = (list, slow = 0) => { T.put(H[list[0]].x - p.ux * 4 * p0, H[list[0]].y, H[list[0]].z - p.uz * 4 * p0, Math.atan2(p.ux * p0, p.uz * p0)); for (const k of list) { const hp = H[k]; let n = 0; while (n++ < 400) { const dx = hp.x + p.ux * 1.5 * p0 - g.rig.pos.x, dz = hp.z + p.uz * 1.5 * p0 - g.rig.pos.z, d = Math.hypot(dx, dz); if (d < 0.5) break; g.sim(1 / 60, east(dx / d, dz / d, Math.max(-1, Math.min(1, (hp.y - g.rig.pos.y) * 2)))); } if (slow) T.idle(slow); } };
    let p0 = 1; thread([0, 1]); const two = p.got; T.idle(7); const dark = p.got || 0; const before = fed(); p0 = -1; thread([3, 2, 1, 0]); T.idle(2.5);
    out.windows = { two, dark, done: p.done, got: p.got, lit: H.filter((x) => x.lit).length, fed: fed() - before, open: p.cache.open }; }
  // the vent: a quick pass over it is not enough; a body lying over it blows the cap off the other, and a shell is left there
  { const p = P.find((x) => x.kind === 'vent'), shells = g.field.items.length; const c = p.cache, ax = -(c.z - p.z) / Math.hypot(c.x - p.x, c.z - p.z), az = (c.x - p.x) / Math.hypot(c.x - p.x, c.z - p.z); T.put(p.x - ax * 9, p.y + 0.5, p.z - az * 9, Math.atan2(ax, az)); let press = 0;
    for (let i = 0; i < 240; i++) { const tx = p.x + ax * 9 - g.rig.pos.x, tz = p.z + az * 9 - g.rig.pos.z, d = Math.hypot(tx, tz) || 1; g.sim(1 / 60, { ...east(tx / d, tz / d, Math.max(-1, Math.min(1, (p.y + 0.5 - g.rig.pos.y) * 2))), sprint: true }); press = Math.max(press, p.press); } const quick = p.done; press = +press.toFixed(2); T.put(p.x + 30, p.y + 2, p.z); T.idle(3);
    const before = fed(); T.put(p.x + 2.2, p.y + 0.45, p.z, Math.PI / 2); let t = 0, most = 0; while (!p.done && t < 6) { T.idle(0.1); t += 0.1; most = Math.max(most, p.press); } T.idle(2.5);
    out.vent = { quick, press, done: p.done, t: +t.toFixed(1), fed: fed() - before, open: p.cache.open, shells: g.field.items.length - shells, lidUp: +(p.cache.lid.y - p.cache.y).toFixed(2) }; }
  out.caches = g.run.caches.join(); out.food = g.world.react.puzzles.length; g.run.safe = 0; return out; });
check('body puzzles: a capstan turned by coiling round it, four windows threaded in one pass, a vent plugged by lying over it; each opens its cache, and half-doing one undoes itself',
  s.bands.join() === 'cwv,cwv,cwv,cwv,cv' && s.capstan.lid0 === 0 && s.capstan.passed > 0.1 && s.capstan.passed < 0.8 && s.capstan.slid > 0.1 && s.capstan.unwound === 0 && s.capstan.done && s.capstan.turned >= 1.25 && s.capstan.fed === 12 && s.capstan.open === 1 && s.capstan.off > 1.5
  && s.windows.two === 2 && s.windows.dark === 0 && s.windows.done && s.windows.lit === 4 && s.windows.fed === 12 && s.windows.open === 1
  && !s.vent.quick && s.vent.press > 0.1 && s.vent.press < 0.9 && s.vent.done && s.vent.t < 3 && s.vent.fed === 12 && s.vent.open === 1 && s.vent.shells === 1 && s.caches === '3', JSON.stringify(s));
// ---- the mural pays: each carving won in the band lightens the rift's toll (LENGTH.toll.mural), whole segments, rounded in the fish's favour
s = await ev(() => { const g = window.__game, T = window.T, out = {}, M = g.LENGTH.toll;
  out.table = [10, 12, 16, 20, 26].map((n) => [0, 1, 2, 3].map((k) => g.riftToll(n, k)).join(' ')).join(' | ');
  out.share = M.mural; out.lowest = M.lowest;
  for (const k of ['say:offer', 'say:lighter']) delete g.teach.learned[k];
  g.startRun(4242); for (const h of g.foes.hooks) h.pos.y += 500; g.run.safe = 1e9; const R = g.world.react, m = R.mural, r = g.world.rift, w = g.world.goal;
  const over = () => { T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y + 2, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); return +document.getElementById('scale').style.getPropertyValue('--toll'); };
  const dive = () => { T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - r.step - 5.2, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); const at = g.run.state; T.idle(2.6); return at; };
  g.run.segs = 20; g.buildFish(20); g.run.shells = [];
  // the Keeper beaten: the rift opens, and the mural has nothing for it
  g.guard.debug.fall(); T.idle(0.3); out.keeper = { carvings: g.carvings(), signs: m.signs.map((x) => x.kind).join(), toll: g.tollOf(20), ruler: over() };
  R.earn('swarm'); out.one = { toll: g.tollOf(20), ruler: over() };
  R.earn('cache'); out.two = { toll: g.tollOf(20), ruler: over() };
  // the offering: a fragment hauled out over the open rift and let go down earns the third
  document.getElementById('dev-mural-haul').click(); const f = g.run.haul; T.put(r.x, r.y + 1.5, r.z, 0); T.idle(0.5);
  out.offer = { held: !!f, given: !!f && f.gone, earned: m.signs[2].earned, kind: m.signs[2].kind, said: !!g.teach.learned['say:offer'] };
  out.three = { toll: g.tollOf(20), ruler: over(), taught: !!g.teach.learned['say:lighter'], dark: !document.getElementById('scale').classList.contains('tolled') ? 'not shown' : 'shown' };
  // the ruler's dark end is what is paid
  const st = dive(); out.paid = { state: st, floor: g.run.floor, segs: g.run.segs, said: document.getElementById('hint').textContent };
  // earned is what counts, lit at the stele or not, and only in this band: the band below starts with none
  out.below = { carvings: g.carvings(), toll: g.tollOf(20) };
  g.startRun(4242); g.run.safe = 0; return out; });
check('each carving won on the band’s mural lightens the rift’s toll by 16.5%, in whole segments rounded in the fish’s favour, each at least one more than the last down to one: 10, 12, 16, 20 and 26 segments with none to three',
  s.table === '2 1 1 1 | 2 1 1 1 | 3 2 1 1 | 5 4 3 2 | 7 5 4 3' && s.share === 0.165 && s.lowest === 1, JSON.stringify(s));
check('beating the Keeper opens the rift and wins nothing on the mural; the greatest swarm, a cache and an offering each lower the toll and the dark end of the ruler with it, and the descent takes what the ruler showed',
  s.keeper.carvings === 0 && s.keeper.signs === 'swarm,cache,offer' && s.keeper.toll === 5 && s.keeper.ruler === 5 && s.one.toll === 4 && s.one.ruler === 4 && s.two.toll === 3 && s.two.ruler === 3
  && s.three.toll === 2 && s.three.ruler === 2 && s.three.dark === 'shown' && s.three.taught && s.paid.state === 'descend' && s.paid.floor === 1 && s.paid.segs === 18 && /spared you 3/.test(s.paid.said) && s.below.carvings === 0 && s.below.toll === 5, JSON.stringify(s));
check('a fragment hauled out over the open rift and given to it earns the mural’s third carving, the same sign in every band, and says so once',
  s.offer.held && s.offer.given && s.offer.earned && s.offer.kind === 'offer' && s.offer.said, JSON.stringify(s.offer));
// a short body is never left stuck: a carving lets one that cannot spare the full toll pay the lighter one, and never costs one that would have gone free
s = await ev(() => { const g = window.__game, T = window.T, out = {};
  const dive = () => { const r = g.world.rift, w = g.world.goal; T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - r.step - 5.2, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); const at = g.run.state; T.idle(2.6); return { at, floor: g.run.floor, segs: g.run.segs, now: g.run.state }; };
  const fresh = (segs, marks, food) => { g.startRun(4242); for (const h of g.foes.hooks) h.pos.y += 500; g.run.safe = 1e9; g.guard.debug.fall(); T.idle(0.3); g.run.segs = segs; g.buildFish(segs);
    ['swarm', 'cache', 'offer'].slice(0, marks).forEach((k) => g.world.react.earn(k)); if (!food) for (const sc of g.world.schools) g.world.take(sc); return g.tollOf(segs); };
  for (const [segs, marks, food] of [[9, 0, 1], [9, 1, 1], [9, 3, 1], [9, 1, 0], [8, 3, 1], [8, 3, 0], [10, 3, 1]]) out[`${segs}/${marks}/${food ? 'food' : 'none'}`] = { owed: fresh(segs, marks, food), ...dive() };
  g.startRun(4242); g.run.safe = 0; return out; });
check('a short body is never left stuck: too short for the full toll, a carving lets it pay the lighter one where it would have been turned back, it is let through for nothing as before when there is nothing left to eat, and one that cannot spare even the lighter one is turned back to feed and comes back up',
  s['9/0/food'].at === 'refused' && s['9/0/food'].now === 'play' && s['9/1/food'].owed === 1 && s['9/1/food'].floor === 1 && s['9/1/food'].segs === 8 && s['9/3/food'].segs === 8
  && s['9/1/none'].owed === 0 && s['9/1/none'].floor === 1 && s['9/1/none'].segs === 9 && s['8/3/food'].owed === 0 && s['8/3/food'].at === 'refused' && s['8/3/food'].now === 'play' && s['8/3/none'].floor === 1 && s['8/3/none'].segs === 8
  && s['10/3/food'].owed === 1 && s['10/3/food'].segs === 9, JSON.stringify(s));
// ---- hauling: a fragment of the ruins, wrapped, carried with the body tied up, and given to the rift
s = await ev(() => { const g = window.__game, T = window.T, out = { bands: [] };
  for (let f = 0; f < 5; f++) { g.startRun(4242); if (f) g.enterFloor(f, false); const F = g.world.react.fragments.filter((x) => !x.kelp), G = g.world.goal; out.bands.push(F.length + (F.every((x) => Math.hypot(x.x - G.x, x.z - G.z) >= 24) ? '' : '!')); }
  try { localStorage.removeItem('oarfish.nest'); } catch {} g.nest.fragments = 0;
  g.startRun(4242); g.run.safe = 1e9; const F = g.world.react.fragments, f = F[0], r = g.world.rift, bed = (x, z) => g.world.height(x, z), lay = { x: f.x, z: f.z };
  const take = () => { T.put(f.x + 2.6, bed(f.x, f.z) + 1.6, f.z + 0.9, 1.1); T.idle(0.3); let t = 0; while (!g.run.haul && t < 14) { T.coil(0.1); t += 0.1; } return +t.toFixed(1); };
  const t1 = take(), held = g.run.haul === f && f.held; g.sim(2.5, { ...T.none(), dir: { x: 1, y: 0, z: 0 } }); const tempo = +g.rig.tempo.toFixed(2), under = +g.rig.joints.reduce((m, j) => Math.min(m, Math.hypot(j.x - f.x, j.z - f.z)), 9).toFixed(2), off = +(f.y - bed(f.x, f.z)).toFixed(1);
  const sw = T.swarm('s'), n0 = sw.left; T.put(sw.x + 2.6, sw.hy, sw.z + 0.9, 1.1); T.idle(0.6); T.coil(5); const tied = sw.left === n0 && g.run.haul === f; // it cannot wrap with a load
  T.put(lay.x + 1, bed(lay.x, lay.z) + 2, lay.z, 1.1); T.idle(0.6); // back to the open ground it lay on, so that what follows is not done up against a pen
  const segs = g.run.segs; g.shed(); T.idle(0.3); const dropped = !g.run.haul && !f.held && g.run.segs === segs, rest = +(f.y - bed(f.x, f.z)).toFixed(2);
  take(); const had = g.run.haul === f, pre = g.run.segs; g.run.safe = 0; const bit = g.bite(1, 5, g.rig.pos); g.run.safe = 1e9; T.coil(0.8); const shaken = had && bit && !g.run.haul && !f.held, lost = pre - g.run.segs;
  const t3 = take(), again = g.run.haul === f; T.put(r.x, r.y + 1.5, r.z, 0); T.idle(0.5); const given = { t3, again, haul: !g.run.haul, gone: f.gone, hauled: g.run.hauled, kept: g.nest.fragments, stored: JSON.parse(localStorage.getItem('oarfish.nest') || '{}').fragments };
  T.idle(7); const sunk = !f.mesh.visible; g.die(); g.sim(4); const card = document.getElementById('end-text').textContent; g.startRun(4242); g.run.safe = 0;
  return { bands: out.bands.join(), t1, held, tempo, under, off, tied, dropped, rest, shaken, lost, given, sunk, card: /1 fragment of the ruins given to the rift \(1 in all\)/.test(card) }; });
check('a fragment of the ruins is taken up by going round it, rides under the body, and ties it up: no wrapping, a slower swim; the shed key or a bite lets it go; carried over the rift it is given, counted on the end card and kept for the nest',
  s.bands === '2,2,2,2,2' && s.t1 < 8 && s.held && Math.abs(s.tempo - 0.85) < 0.03 && s.under < 0.6 && s.off > 0.5 && s.tied && s.dropped && s.rest < 0.6 && s.shaken && s.lost >= 1 && s.given.haul && s.given.gone && s.given.hauled === 1 && s.given.kept === 1 && s.given.stored === 1 && s.sunk && s.card, JSON.stringify(s));

// ---- swarms with tempers: one bolts upward, one parts in two, one only bunches near light
s = await ev(() => { const g = window.__game, T = window.T, out = {}, quiet = () => { g.run.safe = 1e9; for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) b.alive = false; g.sim(0.1, T.none()); };
  out.kinds = []; for (let f = 0; f < 5; f++) { g.startRun(4242); if (f) g.enterFloor(f, false); out.kinds.push(g.world.schools.filter((x) => !x.of && !x.bloom).map((x) => (x.kind || '.')[0]).join('')); }
  // the one that bolts: come at level, it climbs; left alone it sinks back; come down on it and it holds, and is taken
  g.startRun(4242); quiet(); const b = g.world.schools.find((x) => x.kind === 'bolt'), rest = b.y;
  T.put(b.x + 7, b.y, b.z, -1.57); for (let i = 0; i < 36; i++) { const dx = b.x - g.rig.pos.x, dz = b.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d } }); }
  out.bolt = { rose: +(b.y - rest).toFixed(1), capped: b.capped, left: b.left, told: g.world.react.swarms.some((n) => n.what === 'bolt') || b.bolted };
  T.put(b.x + 40, b.y, b.z + 40, 0); g.sim(14, T.none()); out.bolt.sunk = +(b.y - rest).toFixed(1);
  for (let i = 0; i < 6; i++) g.addFood(8); g.sim(3, T.none()); T.put(b.x + 2.6, b.y + 3, b.z + 0.9, 1.1); g.sim(0.6, T.none()); out.bolt.held = b.capped && Math.abs(b.y - rest) < 0.3;
  let t = 0; while (b.left > 0 && t < 12) { g.sim(0.1, { ...T.none(), coil: 1, vertical: g.rig.pos.y > b.y + 1.3 ? -1 : 0 }); t += 0.1; } out.bolt.taken = b.left === 0;
  // the one that parts: two swarms a size down, which a body too short for the whole can take; a fresh one, left alone, mends
  const take = (q) => { T.put(q.x + 2.6, q.y, q.z + 0.9, 1.1); g.sim(0.4, T.none()); let t = 0; while (q.left > 0 && t < 10) { g.sim(0.1, { ...T.none(), coil: 1 }); t += 0.1; } return q.left === 0; };
  const fresh = () => { g.startRun(4242); g.enterFloor(1, false); quiet(); return g.world.schools.find((x) => x.kind === 'twin'); };
  let w = fresh(), tw = w.twin; const whole = { n: w.n, tier: w.tier, can: w.can, least: +w.least.toFixed(2), halfLeft: tw.left }; T.put(w.x + 14, w.y, w.z, -1.57); T.toward(w, 6, 3);
  out.twin = { whole, split: w.split, n: [w.n, tw.n].join(), tier: w.tier + tw.tier, apart: +Math.hypot(w.x - tw.x, w.z - tw.z).toFixed(1), can: w.can && tw.can, segs: g.run.segs };
  const c0 = g.run.caught; out.twin.one = take(w) && tw.left > 0; out.twin.two = take(tw); g.sim(2.5, T.none()); out.twin.fed = g.run.caught - c0;
  w = fresh(); tw = w.twin; T.put(w.x + 14, w.y, w.z, -1.57); T.toward(w, 6, 3); const parted = w.split; T.put(w.x + 50, w.y, w.z + 50, 0); g.sim(12, T.none()); out.twin.mend = parted && !w.split && w.n === whole.n && w.left === whole.n && w.tier === whole.tier && tw.left === 0;
  // the ones that seek the light: in the dark they do not bunch but run, to a lantern flower, and there they bunch and are taken
  g.startRun(4242); g.enterFloor(2, false); quiet(); out.glow = [];
  for (const q of g.world.schools.filter((x) => x.kind === 'glow')) { const o = { dark: !q.lit }; T.put(q.x + 12, q.y, q.z, -1.57); g.sim(0.3, T.none()); const x0 = q.x, z0 = q.z; let t = 0, loose = 0; while (!q.lit && t < 20) { T.toward(q, 0.1, 2.5); t += 0.1; loose = Math.max(loose, q.threat); }
    o.loose = +loose.toFixed(2); o.ran = +Math.hypot(q.x - x0, q.z - z0).toFixed(1); o.lit = q.lit; g.sim(1, T.none()); o.bunched = q.threat > 0.6; for (let i = 0; i < 6; i++) g.addFood(8); g.sim(2, T.none()); o.taken = take(q); out.glow.push(o); }
  g.startRun(4242); g.run.safe = 0; return out; });
check('swarms have tempers, the same in every dive: one bolts straight up when come at level, sinks back, and holds for a body that comes down on it; one parts into two a size down, which a short body can take one after the other, and mends if left; some will not bunch in the dark but run to a lantern flower and bunch there',
  s.kinds.join() === '......b..,...b.t..,.gbtg.t.,.gbtg..,.btg..' && s.bolt.rose > 5 && !s.bolt.capped && s.bolt.left > 0 && s.bolt.told && Math.abs(s.bolt.sunk) < 0.3 && s.bolt.held && s.bolt.taken
  && s.twin.whole.tier === 'm' && s.twin.whole.halfLeft === 0 && s.twin.split && s.twin.n === '9,9' && s.twin.tier === 'ss' && s.twin.apart > 3 && s.twin.can && s.twin.one && s.twin.two && s.twin.fed === 18 && s.twin.mend
  && s.glow.length === 2 && s.glow.every((o) => o.dark && o.loose < 0.3 && o.ran > 1 && o.lit && o.bunched && o.taken), JSON.stringify(s));

// ---- a cleaning station: hold still over it while the hunters go round, and a segment grows back
s = await ev(() => { const g = window.__game, T = window.T, C = g.CLEAN, out = {}, still = { ...T.none(), amount: 0 };
  out.bands = []; for (let f = 0; f < 5; f++) { g.startRun(4242); if (f) g.enterFloor(f, false); const S = g.world.react.stations; out.bands.push(S.length + (S.every((x) => g.foes.biters.filter((b) => Math.hypot(b.pos.x - x.x, b.pos.z - x.z) < C.call).length >= 2) ? '' : '!')); }
  g.startRun(4242); g.enterFloor(1, false); g.run.safe = 0; g.sim(0.1, T.none());
  const st = g.world.react.stations[0], segs = g.run.segs, over = () => { const was = g.run.safe; g.run.safe = 1e9; T.aroundPoint(st.x, st.top + 1.2, st.z, 0); T.coil((g.rig.length + 0.8) / 1.6); g.run.safe = was; for (const b of g.foes.biters) { b.pos.copy(b.home); b.vel.set(0, 0, 0); b.state = 'roam'; } }, /* the whole body curled inside the ring: a coil round its middle */ round = () => g.foes.biters.filter((b) => b.state === 'circle'), far = () => round().map((b) => Math.hypot(b.pos.x - st.cx, b.pos.z - st.cz));
  // broken off: a start, the hunters come, then the head leaves and nothing is given
  over(); g.sim(3, still); const k1 = +st.k.toFixed(2), came = round().length; T.put(st.x + 30, st.top + 1.2, st.z, 0); g.sim(2, still); out.broke = { k1, came, k: st.k, segs: g.run.segs - segs, uses: st.uses, truce: round().length };
  // held to the end
  over(); g.foes.biters.forEach((b) => { b.cool = 0; }); let t = 0, most = 0, ring0 = 0; const news = [];
  while (st.uses === C.uses && t < 12) { g.sim(0.1, still); t += 0.1; most = Math.max(most, round().length); if (Math.abs(t - 1.5) < 0.05) ring0 = Math.min(...far()); }
  out.held = { t: +t.toFixed(1), most, ring0: +ring0.toFixed(1), ring1: +Math.min(...g.foes.biters.map((b) => Math.hypot(b.pos.x - st.cx, b.pos.z - st.cz))).toFixed(1), segs: g.run.segs - segs, cleaned: g.run.cleaned, uses: st.uses, resting: st.rest > 20 };
  // the truce is over: for a moment they wait, then they hunt; a head that goes at once gets away with what it was given
  g.sim(0.3, still); const back = g.foes.biters.filter((b) => b.state === 'flee').length; g.sim(0.3, still); const waiting = g.foes.biters.every((b) => b.state !== 'hunt'); let hunted = 0; for (let i = 0; i < 12; i++) { g.sim(0.25, { ...T.none(), dir: { x: 0, y: 0, z: 1 }, sprint: true }); hunted = Math.max(hunted, g.foes.biters.filter((b) => b.state === 'hunt').length); }
  out.after = { back, waiting, hunted, kept: g.run.segs - segs };
  // resting, it gives nothing; after its second time it is spent, and its cleaners have gone in
  g.foes.biters.forEach((b) => { b.alive = false; }); over(); g.sim(3, still); const rested = st.k; st.rest = 0; g.sim(0.2, still); t = 0; while (st.uses > 0 && t < 12) { g.sim(0.1, still); t += 0.1; } g.sim(2, still);
  out.spent = { rested, uses: st.uses, segs: g.run.segs - segs, away: +st.away.toFixed(2), ring: st.ring.visible };
  g.startRun(4242); g.run.safe = 0; return out; });
check('a cleaning station in every band that has tail-biters, with two of them living near it: a head held still over it is worked on while the hunters come and go round, closing in, and nothing bites; at the end a segment has grown back, the hunters start back and wait a moment and then hunt, and a head that leaves at once keeps it; broken off it gives nothing; it rests between its two times and then is spent',
  s.bands.join() === '0,1,1,1,1' && s.broke.k1 > 0.3 && s.broke.came >= 2 && s.broke.k === 0 && s.broke.segs === 0 && s.broke.uses === 2 && s.broke.truce === 0
  && s.held.t > 5.6 && s.held.t < 7.6 && s.held.most >= 2 && s.held.ring1 < s.held.ring0 - 1 && s.held.ring1 < 4.2 && s.held.segs === 1 && s.held.cleaned === 1 && s.held.uses === 1 && s.held.resting
  && s.after.back >= 2 && s.after.waiting && s.after.hunted >= 1 && s.after.kept === 1 && s.spent.rested === 0 && s.spent.uses === 0 && s.spent.segs === 2 && s.spent.away > 0.9 && !s.spent.ring, JSON.stringify(s));

// ---- the mural at each rift: three carvings, lit for what was done in the band
s = await ev(() => { const g = window.__game, T = window.T, out = {}, still = { ...T.none(), amount: 0 }, lit = (m) => m.signs.map((x) => +(x.earned) + '' + Math.round(x.lit)).join(' ');
  out.bands = []; for (let f = 0; f < 5; f++) { g.startRun(4242); if (f) g.enterFloor(f, false); const m = g.world.react.mural, G = g.world.goal; out.bands.push(m ? Math.round(Math.hypot(m.x - G.x, m.z - G.z)) : 0); out['great' + f] = g.world.react.greatest; }
  g.startRun(4242); g.enterFloor(1, false); g.run.safe = 1e9; for (const b of g.foes.biters) b.alive = false; g.sim(0.2, still);
  const R = g.world.react, m = R.mural; out.start = lit(m);
  // a small swarm is not the band's greatest; its greatest is. A cache opened, and the keeper beaten.
  const take = (q) => { T.put(q.x + 2.6, q.y, q.z + 0.9, 1.1); g.sim(0.4, T.none()); let t = 0; while (q.left > 0 && t < 12) { g.sim(0.1, { ...T.none(), coil: 1 }); t += 0.1; } return q.left === 0; };
  take(T.swarm('s')); out.small = lit(m);
  for (let i = 0; i < 9; i++) g.addFood(12); g.sim(3, still); out.segs = g.run.segs; out.took = take(T.swarm(R.greatest)); out.swarm = lit(m);
  R.opened.push({ kind: 'vent', x: g.rig.pos.x + 2, y: g.rig.pos.y, z: g.rig.pos.z, food: 6, shell: false }); g.sim(0.3, still); out.cache = lit(m);
  g.guard.debug.fall(); g.sim(0.5, still); out.guard = lit(m); // the Keeper beaten: nothing on the mural for it now
  document.getElementById('dev-mural-haul').click(); { const r = g.world.rift; T.put(r.x, r.y + 1.5, r.z, 0); } g.sim(0.5, still); out.offer = lit(m); // an offering to the rift
  // far from it, nothing is lit yet; come up to it and they light one after another, and then its painted top
  const news = []; T.put(m.x + Math.sin(m.yaw) * 6, m.y + 2, m.z + Math.cos(m.yaw) * 6, m.yaw + Math.PI); const grab = () => { for (const c of R.carved) news.push(c.what + (c.i ?? '')); };
  g.sim(0.3, still); const first = lit(m); g.sim(4, still); out.near = { first, then: lit(m), whole: m.whole, top: +m.top.material.emissiveIntensity.toFixed(2), sign: +m.signs[0].mesh.material.emissiveIntensity.toFixed(2) };
  g.startRun(4242); g.run.safe = 0; return out; });
check('every rift has a mural with three carvings, dark at first: the band\u2019s greatest swarm taken (not a lesser one), a cache opened and an offering given to the rift each win one (the keeper beaten does not), and they light one after another only when the fish comes up to it, and then its painted top lights too; the palace has none',
  s.bands.slice(0, 4).every((d) => d >= 16 && d <= 36) && s.bands[4] === 0 && s.great0 === 'h' && s.great1 === 'l' && s.start === '00 00 00' && s.small === '00 00 00' && s.took && s.swarm === '10 00 00' && s.cache === '10 10 00' && s.guard === '10 10 00' && s.offer === '10 10 10'
  && s.near.first !== '11 11 11' && s.near.then === '11 11 11' && s.near.whole && s.near.top > 0.4 && s.near.sign > 0.6, JSON.stringify(s));

// ---- the nest remembers: a line of stones as long as the record body, and a place for every kind of shell
s = await ev(() => { const g = window.__game, T = window.T, out = {}, kept = JSON.stringify(g.nest), shown = (N) => N.group.children.filter((c) => !c.isInstancedMesh && !c.userData.sign && !c.userData.bloom && !c.userData.sandflat && !c.userData.kelp).length; // (the squid's stones, bloom.js, are checked with the bloom; the sand flat’s mark with the sand flat; the box jelly’s glass, kelpwood.js, with the kelp forest)
  Object.assign(g.nest, { record: 0, shells: [], fragments: 0 }); g.startRun(4242); let N = g.world.react.nest;
  out.bare = { line: N.line, stones: N.stones, places: N.places.length, found: N.places.filter((p) => p.found).length, stood: N.stood, shown: shown(N) };
  Object.assign(g.nest, { record: 19, shells: ['spire', 'fan', 'ring', 'cap', 'lamp'], fragments: 3 }); g.startRun(4242); N = g.world.react.nest; g.sim(0.2, T.none());
  const J = g.rig.joints, tail = J[J.length - 1], head = g.rig.snout, yaw = N.yaw, side = (p) => (p.x - N.x) * Math.cos(yaw) - (p.z - N.z) * Math.sin(yaw); // how far to the right of the start line a point is
  const low = Math.min(...N.places.filter((p) => !p.raised).map((p) => p.top)), high = N.places.filter((p) => p.raised).map((p) => p.top);
  out.full = { line: +N.line.toFixed(2), body: +(g.rig.length + 0.5).toFixed(2), stones: N.stones, found: N.places.filter((p) => p.found).map((p) => p.type).join(), stood: N.stood, shown: shown(N), lifted: high.length === 3 && high.every((y) => y > low + 0.3),
    right: N.places.every((p) => p.x * Math.cos(yaw) - p.z * Math.sin(yaw) > 1.5), fish: +side(head).toFixed(1) };
  g.enterFloor(1, false); out.below = !!g.world.react.nest;
  // it is kept as it happens: a longer body than any before, a kind of shell not found before
  Object.assign(g.nest, { record: 12, shells: [], fragments: 0 }); g.startRun(4242); for (let i = 0; i < 6; i++) g.addFood(12); g.sim(2, T.none()); g.giveShell('horn'); const saved = JSON.parse(localStorage.getItem('oarfish.nest'));
  out.kept = { segs: g.run.segs, record: g.nest.record, saved: saved.record, shells: saved.shells.join() };
  g.startRun(4242); N = g.world.react.nest; out.next = { line: +N.line.toFixed(2), found: N.places.filter((p) => p.found).map((p) => p.type).join(), shown: shown(N) };
  Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); g.startRun(4242); g.run.safe = 0; return out; });
check('the nest is where a dive starts: nothing in it at first but ten empty places; then a line of stones as long as the longest body there has been, a shell over the place of each kind found, and the first of them raised on the column tops hauled to the rifts; it is kept as it happens and shown in the next dive, and only the first band has it',
  s.bare.line === 0 && s.bare.stones === 0 && s.bare.places === 10 && s.bare.found === 0 && s.bare.stood === 0 && s.bare.shown === 0
  && Math.abs(s.full.line - 6.43) < 0.02 && s.full.line > s.full.body + 2 && s.full.stones >= 13 && s.full.stones <= 17 && s.full.found === 'spire,fan,ring,cap,lamp' && s.full.stood === 3 && s.full.shown === 5 && s.full.lifted && s.full.right && Math.abs(s.full.fish) < 0.6 && !s.below
  && s.kept.segs > 12 && s.kept.record === s.kept.segs && s.kept.saved === s.kept.segs && s.kept.shells === 'horn' && Math.abs(s.next.line - (s.kept.segs * 0.312 + 0.5)) < 0.02 && s.next.found === 'horn' && s.next.shown === 1, JSON.stringify(s));

// ---- unlocks: four kinds of shell are won by feats, and are in the pool from the next dive on
s = await ev(() => { const g = window.__game, T = window.T, out = {}, kept = JSON.stringify(g.nest), still = { ...T.none(), amount: 0 }, locked = ['spine', 'tusk', 'horn', 'pearl'];
  const lying = () => { const seen = new Set(); for (const seed of [4242, 7, 99]) for (let f = 0; f < 5; f++) { g.startRun(seed); if (f) g.enterFloor(f, false); for (const it of g.field.items) seen.add(it.type); } return [...seen].sort().join(); };
  Object.assign(g.nest, { record: 0, shells: [], fragments: 0, feats: {} }); out.pool0 = (g.startRun(4242), g.run.pool.join()); out.lying0 = lying();
  // a cache opened, for the first time ever: said once, kept, and not in this dive's pool but in the next one's; its place in the nest is lit
  g.startRun(4242); g.run.safe = 1e9; const sign = (t) => g.world.react.nest.places.find((p) => p.type === t); const before = { open: sign('tusk').open, sign: sign('tusk').sign };
  g.world.react.opened.push({ kind: 'vent', x: g.rig.pos.x + 2, y: g.rig.pos.y, z: g.rig.pos.z, food: 6, shell: false }); g.sim(0.5, still);
  out.won = { before, feats: Object.keys(g.nest.feats).join(), saved: Object.keys(JSON.parse(localStorage.getItem('oarfish.nest')).feats).join(), title: document.getElementById('toast-title').textContent, now: g.run.pool.includes('tusk'), again: g.feat('cache') };
  g.startRun(4242); out.next = { pool: g.run.pool.join(), open: sign('tusk').open, others: locked.filter((t) => t !== 'tusk').every((t) => !sign(t).open), base: sign('fan').sign };
  // the other three: the band's greatest swarm, the keeper, a whole mural
  g.enterFloor(1, false); g.run.safe = 1e9; for (const b of g.foes.biters) b.alive = false; g.sim(0.2, still); const R = g.world.react, m = R.mural;
  for (let i = 0; i < 9; i++) g.addFood(12); g.sim(3, still); const q = T.swarm(R.greatest); T.put(q.x + 2.6, q.y, q.z + 0.9, 1.1); g.sim(0.4, T.none()); for (let t = 0; q.left > 0 && t < 12; t += 0.1) g.sim(0.1, { ...T.none(), coil: 1 });
  const afterSwarm = Object.keys(g.nest.feats).sort().join(); g.guard.debug.fall(); g.sim(0.5, still); const afterGuard = Object.keys(g.nest.feats).sort().join();
  R.opened.push({ kind: 'vent', x: g.rig.pos.x + 2, y: g.rig.pos.y, z: g.rig.pos.z, food: 6, shell: false }); g.sim(0.3, still);
  document.getElementById('dev-mural-haul').click(); { const r = g.world.rift; T.put(r.x, r.y + 1.5, r.z, 0); } g.sim(0.5, still); T.put(m.x + Math.sin(m.yaw) * 6, m.y + 2, m.z + Math.cos(m.yaw) * 6, m.yaw + Math.PI); g.sim(4.5, still);
  out.all = { afterSwarm, afterGuard, feats: Object.keys(g.nest.feats).sort().join(), pool: (g.startRun(4242), g.run.pool.length) }; out.lying1 = lying();
  // the testing tools
  document.getElementById('dev-forget').click(); const emptied = JSON.stringify(g.nest); document.getElementById('dev-unlock').click(); out.tools = { emptied, unlocked: Object.keys(g.nest.feats).sort().join() };
  Object.assign(g.nest, JSON.parse(kept)); g.nest.feats = JSON.parse(kept).feats || {}; localStorage.setItem('oarfish.nest', kept); g.startRun(4242); g.run.safe = 0; return out; });
check('four kinds of shell have to be won: until then none of them lies about in any band; a cache opened, a band\u2019s greatest swarm taken, a keeper beaten and a whole mural lit each win one, said once and kept; what is won is in the pool from the next dive, not this one, and its place in the nest is lit',
  s.pool0 === 'spire,fan,coil,ring,cap,lamp' && s.lying0 === 'cap,coil,fan,lamp,ring,spire' && !s.won.before.open && s.won.before.sign === 'cache' && s.won.feats === 'cache' && s.won.saved === 'cache' && s.won.title === 'Tusk' && !s.won.now && s.won.again === false
  && s.next.pool === 'spire,fan,coil,ring,cap,lamp,tusk' && s.next.open && s.next.others && s.next.base === null && s.all.afterSwarm === 'cache,swarm' && s.all.afterGuard === 'cache,guard,swarm' && s.all.feats === 'cache,guard,mural,swarm' && s.all.pool === 10
  && s.lying1 === 'cap,coil,fan,horn,lamp,pearl,ring,spine,spire,tusk' && /"record":0/.test(s.tools.emptied) && /"feats":\{\}/.test(s.tools.emptied) && s.tools.unlocked === 'cache,guard,mural,swarm', JSON.stringify(s));

// ---- nothing hangs at a rift's edge: every piece within nine metres of the line stands on the bed as it is drawn, or on another piece
{ const rows = []; for (const seed of [4242, 7]) for (let band = 0; band < 4; band++) { const a = await audit(page, seed, band); rows.push({ seed, band, looked: a.looked, hang: a.hanging.slice(0, 3), sunk: a.sunk.slice(0, 3), n: a.hanging.length + a.sunk.length }); }
  const lip = await ev(() => { const g = window.__game; g.startRun(4242); const w = g.world, r = w.rift, at = (u, q) => { const k = -(r.w(u) - q) + r.mid(u); return [r.x + r.tx * u + r.nx * k, r.z + r.tz * u + r.nz * k]; }; // q metres in from the near edge
    let shelf = 0, drawn = 0, n = 0; for (let u = -30; u <= 30; u += 1.7) for (const q of [-2, -1.2, -0.6, -0.2, 0]) { const [x, z] = at(u, q); shelf = Math.max(shelf, Math.abs(w.height(x, z) - r.y)); drawn = Math.max(drawn, Math.abs(w.drawn(x, z) - r.y)); n++; }
    let off = 0; for (let u = -30; u <= 30; u += 1.7) for (const q of [1.5, 2.2, 3, 3.8, 5, 6, 7]) { const [x, z] = at(u, q); off = Math.max(off, Math.abs(w.drawn(x, z) - w.height(x, z))); }
    g.run.safe = 0; return { n, shelf: +shelf.toFixed(3), drawn: +drawn.toFixed(2), off: +off.toFixed(2) }; });
  check('by a rift nothing hangs in the water and nothing is buried: every piece near the line stands on the bed as it is drawn; the shelf is level right up to the line, and the drawn lip, ledge and wall keep to the ones the fish swims over',
    rows.every((r) => r.looked > 300 && r.n === 0) && lip.shelf < 0.001 && lip.drawn < 0.3 && lip.off < 2, JSON.stringify({ rows: rows.filter((r) => r.n).slice(0, 3), lip })); }

// ---- the keepers do not get stuck in the stonework: dropped into every column near their ground, and between every two that stand close, they come home
s = await ev(() => { const g = window.__game, T = window.T, out = {}, none = { ...T.none(), amount: 0 }, W = (d) => g.world.wrap(d), far = (a, b) => Math.hypot(W(a.x - b.x), W(a.z - b.z)); // the shortest way round, in whichever band the check is standing
  for (const [band, back, round, lift, wait] of [[0, 24, 8.6, 0.9, 60], [1, 0, 11, 1.5, 30]]) { g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9; for (const b of g.foes.biters) b.alive = false;
    const w = g.world, r = w.rift, G = g.guard, P = G.pos, home = { x: r.x - r.nx * back, z: r.z - r.nz * back }, o = { kind: G.kind };
    const inStone = () => { const q = P.clone(); if (band) w.pushOut(q, 0.5); else { q.y = w.height(q.x, q.z) + 0.6; w.steer(q, 0.3); } return Math.hypot(q.x - P.x, q.z - P.z) > 1e-4; }; // the crab walks: only what it cannot step over counts
    T.put(home.x - r.nx * 31, r.y + 9, home.z - r.nz * 31, 0); g.sim(0.5, none); // near enough that the world does not come round between them, too far to wake it
    const cols = []; for (const p of w.pieces()) if (/shaft|stump|jar|block|drum/.test(p.name) && (band ? far(p, home) < round + 16 : Math.abs(far(p, home) - round) < 4)) { const at = cols.find((c) => far(c, p) < 0.5); if (at) at.shaft ||= /shaft/.test(p.name); else cols.push({ x: p.x, z: p.z, shaft: /shaft/.test(p.name) }); } // the Shearer's charges take it a long way; the Keeper never leaves its round
    const spots = cols.map((c) => [c.x, c.z]); for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) if (far(cols[i], cols[j]) < 5) spots.push([(cols[i].x + cols[j].x) / 2, (cols[i].z + cols[j].z) / 2]);
    o.spots = spots.length; o.home = 0; o.inside = 0; o.worst = 0;
    const every = Math.max(1, Math.ceil(spots.length / 36)), tried = spots.filter((_, i) => i % every === 0);
    for (const [x, z] of tried) { G.debug.set('idle'); P.set(x, w.height(x, z) + lift, z); let t = 0, back = false;
      while (t < wait && !back) { g.sim(0.25, none); t += 0.25; if (t > 1 && inStone()) o.inside++; back = t > 1 && Math.abs(far(P, home) - round) < 1.8; }
      if (back) o.home++; o.worst = Math.max(o.worst, t); }
    o.tried = tried.length;
    if (band) { // and a charge at a column stops on it: outside it, and spent
      const open = (c) => [7, 5.5, 4, 2.5].every((d) => { const q = P.clone().set(c.x + d, w.height(c.x, c.z) + 1.6, c.z), q0 = q.clone(); w.pushOut(q, 0.9); return q.distanceTo(q0) < 1e-4; }); // a column with a clear run up to it
      const c = cols.filter((q) => q.shaft && open(q)).sort((a, b) => far(a, home) - far(b, home))[0], y = w.height(c.x, c.z) + 1.6; G.debug.set('idle'); P.set(c.x + 7, y, c.z); g.sim(0.05, none); P.set(c.x + 7, y, c.z); G.debug.charge(c.x - 7, y, c.z);
      let passed = false, stone = 0; for (let i = 0; i < 40; i++) { g.sim(0.05, none); if (W(P.x - c.x) < -1.5) passed = true; if (inStone()) stone++; } o.charge = { state: G.state.state, passed, stone, short: +W(P.x - c.x).toFixed(2) }; }
    out[G.kind] = o; }
  g.startRun(4242); g.run.safe = 0; return out; });
check('the Keeper and the Shearer, put down in every column near their ground and between every two that stand close, come home from all of them and are never left in the stone; and a charge at a column stops short of it, spent',
  s.keeper.tried >= 3 && s.keeper.home === s.keeper.tried /* (review polish: the Keeper's ground has no standing columns now, so fewer places to try: 4 in world 4242) */ && s.keeper.inside === 0 && s.shearer.tried > 8 && s.shearer.home === s.shearer.tried && s.shearer.inside === 0 && s.shearer.worst < 20
  && s.shearer.charge.state === 'tired' && !s.shearer.charge.passed && s.shearer.charge.stone === 0 && s.shearer.charge.short > 1 && s.shearer.charge.short < 3, JSON.stringify(s));
// ---- the world answers the fish. None of it is a rule: it must only happen, and cost nothing
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; const R = g.world.react, open = (a) => Math.min(...g.world.solids.map((c) => Math.hypot(c.x - a.x, c.z - a.z) - c.r)),
    A = R.grown.anemone.reduce((a, b) => (open(b) > open(a) ? b : a)); // the anemone with the most room round it: they grow by the reefs, and one against a big rock has the fish turned aside before it is over it
  // how far a thing standing at (x, y, z) is pulled in, as the plants' material works it out from the wake
  const pull = (x, y, z, tall = 0.6) => Math.max(...R.wake.value.map((w) => { const dy = w.y - Math.min(Math.max(w.y, y), y + tall), d = Math.hypot(w.x - x, dy, w.z - z), k = Math.min(1, Math.max(0, (d - 0.7) / 1.9)); return w.w * (1 - k * k * (3 - 2 * k)); }));
  T.put(A.x + 30, A.y + 3, A.z); T.idle(0.3); const far = pull(A.x, A.y, A.z);
  T.put(A.x - 4, A.y + 1.5, A.z, Math.PI / 2); let over = 0, under = 1, tail = -1; const J = () => g.rig.joints;
  for (let i = 0; i < 80 && tail < 0; i++) { T.swim(0.1, 1, 0); const p = pull(A.x, A.y, A.z); over = Math.max(over, p); if (J()[0].x > A.x + 1 && J()[J().length - 1].x < A.x - 1) under = Math.min(under, p); if (J()[J().length - 1].x > A.x + 4.5) tail = p; }
  T.swim(4, 1, 0); const gone = pull(A.x, A.y, A.z);
  return { far, over, under, tail, gone, kinds: Object.keys(R.grown).filter((k) => R.grown[k].length).join(), points: R.wake.value.length }; });
check('an anemone shuts as the fish goes over, stays shut for its whole length and a moment more, and opens again', s.far === 0 && s.over > 0.7 && s.under > 0.5 && s.tail > 0.1 && s.gone === 0 && /anemone/.test(s.kinds) && /kelp/.test(s.kinds) && /seagrass/.test(s.kinds) && /clam/.test(s.kinds), JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T, R = g.world.react, f = R.pilots[0], h = (x, z) => g.world.height(x, z);
  const yaw = Math.atan2(g.world.goal.x - f.hx, g.world.goal.z - f.hz), dx = Math.sin(yaw), dz = Math.cos(yaw), x0 = f.hx - dx * 14 + dz * 9, z0 = f.hz - dz * 14 - dx * 9;
  const vents = R.puzzles.filter((p) => p.kind === 'vent'); for (const p of vents) p.puff = 1e9; T.idle(2.2); // a vent within 45 m breathes silt of its own, which is not what is counted here: it holds its breath meanwhile
  T.put(x0, h(x0, z0) + 5, z0, yaw); T.idle(0.2); const p0 = R.puffed; g.sim(2.5, { ...T.none(), dir: { x: dx, y: 0, z: dz } }); const high = R.puffed - p0, clearHigh = g.rig.pos.y - h(g.rig.pos.x, g.rig.pos.z);
  T.put(x0, h(x0, z0) + 1.5, z0, yaw); T.idle(0.1); const p1 = R.puffed; g.sim(2.5, { ...T.none(), dir: { x: dx, y: 0, z: dz }, vertical: -1 }); const low = R.puffed - p1, live = R.puffs, clearLow = g.rig.pos.y - h(g.rig.pos.x, g.rig.pos.z);
  T.idle(4); const after = R.puffs; for (const p of vents) p.puff = 0; return { high, low, live, after, clearHigh: +clearHigh.toFixed(2), clearLow: +clearLow.toFixed(2) }; });
check('a fish held down against the bed raises silt behind it, one swimming free raises none, and the silt settles', s.high === 0 && s.low >= 8 && s.live >= 4 && s.after === 0 && s.clearHigh > 3 && s.clearLow < 1.8, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T, R = g.world.react, f = R.pilots[0], h = (x, z) => g.world.height(x, z), near = () => Math.min(...g.rig.joints.map((j) => j.distanceTo(f.p)));
  const yaw = Math.atan2(g.world.goal.x - f.hx, g.world.goal.z - f.hz), dx = Math.sin(yaw), dz = Math.cos(yaw), food = g.world.schools.reduce((a, sc) => a + sc.left, 0), segs = g.run.segs;
  T.put(f.hx - dx * 16, f.hy, f.hz - dz * 16, yaw); T.idle(0.5); const waiting = !f.riding && Math.hypot(f.p.x - f.hx, f.p.z - f.hz) < 2.5;
  g.sim(8, { ...T.none(), dir: { x: dx, y: 0, z: dz } }); const riding = f.riding, beside = near(), moved = Math.hypot(f.p.x - f.hx, f.p.z - f.hz);
  T.idle(3); const resting = f.riding && near() < 2.2; // the fish stops: it stays by
  f.p.x -= dx * 30; f.p.z -= dz * 30; g.sim(4, { ...T.none(), dir: { x: dx, y: 0, z: dz } }); const left = !f.riding; const at = f.p.clone(); T.idle(2); const stays = f.p.distanceTo(at) < 3.5;
  return { n: R.pilots.length, waiting, riding, beside: +beside.toFixed(2), moved: +moved.toFixed(1), resting, left, stays, food: g.world.schools.reduce((a, sc) => a + sc.left, 0) === food, segs: g.run.segs === segs }; });
check('a pilot fish waits on the way, falls in beside the body as it passes and stays by it; left far behind, it waits where it is', s.n === 5 && s.waiting && s.riding && s.beside < 1.6 && s.moved > 4 && s.resting && s.left && s.stays && s.food && s.segs, JSON.stringify(s));
s = await ev(() => { const g = window.__game, T = window.T, R = g.world.react, h = (x, z) => g.world.height(x, z), r = g.world.rift;
  const apart = (c) => Math.hypot(c.bars[1].x - c.bars[0].x, c.bars[1].z - c.bars[0].z), cs = R.chimes.reduce((a, c) => (apart(c) > apart(a) + 1e-6 ? c : a)), long = cs.bars.reduce((a, b) => (b.len > a.len ? b : a)); // the set whose bars hang widest apart (under a lintel): between two columns of a small ring they hang so close that a body through one brushes all of them
  const yaw = 2 * Math.atan2(cs.q.y, cs.q.w) + Math.PI / 2, dx = Math.sin(yaw), dz = Math.cos(yaw), y = long.y - long.len * 0.8;
  T.put(long.x - dx * 7, y, long.z - dz * 7, yaw); T.idle(0.3); const before = R.rings, x0 = g.rig.pos.x, z0 = g.rig.pos.z;
  let swung = 0; for (let i = 0; i < 40; i++) { g.sim(0.1, { ...T.none(), dir: { x: dx, y: 0, z: dz } }); swung = Math.max(swung, Math.hypot(long.ox, long.oz)); }
  const rang = R.rings - before, went = Math.hypot(g.rig.pos.x - x0, g.rig.pos.z - z0); T.put(long.x + 40, y, long.z + 40); T.idle(9);
  const rest = Math.max(...cs.bars.map((b) => Math.hypot(b.ox, b.oz)));
  g.music.unlock(); const here = g.music.chimeNotes(), a = g.music.chime(0, 1), b = g.music.chime(1, 1); g.enterFloor(2, false); const below = g.music.chimeNotes(); g.enterFloor(0, false);
  return { sets: R.chimes.length, bars: R.chimes.reduce((n, c) => n + c.bars.length, 0), atRift: R.chimes.filter((c) => Math.hypot(c.x - r.x, c.z - r.z) < 16).length, rang, swung: +swung.toFixed(2), went: +went.toFixed(1), rest: +rest.toFixed(3), queue: R.rang.length,
    started: !!g.music.describe(), a, b, inChord: here.includes(a) && here.includes(b), moves: here.join() !== below.join(), notes: here.length }; });
check('a chime brushed swings aside and rings once, stops nobody, and hangs still again; its note is from the chord the band is on, and changes with the key',
  s.sets >= 4 && s.bars >= 12 && s.atRift === 0 && s.rang >= 1 && s.rang <= 3 && s.swung > 0.15 && s.went > 9 && s.rest < 0.02 && s.queue === 0 && s.started && s.a !== s.b && s.inChord && s.moves, JSON.stringify(s));
await page.evaluate(() => { try { localStorage.clear(); } catch {} });
await snap(page, 'g-drawer');
// the shadow pass draws only what stands in the sun's box: nothing that casts a shadow anyone could see may be left out of it
s = await ev(async () => { const g = window.__game, gl = g.renderer.getContext(), out = { apart: 0, restless: 0, views: 0, shaded: 0, cast: 0, where: [] };
  window.__hold = true; const sun = g.scene.children.find((o) => o.isDirectionalLight), pitch = g.cam.pitch, zoom = g.cam.zoom; // it is aimed at the point the picture is centred on
  const shot = () => { g.renderer.render(g.scene, g.camera); const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
  const apart = (a, b) => { const w = gl.drawingBufferWidth; let n = 0, x0 = 1e9, x1 = -1, y0 = 1e9, y1 = -1; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - b[i]), Math.abs(a[i + 1] - b[i + 1]), Math.abs(a[i + 2] - b[i + 2])) > 2) { n++; const x = (i / 4) % w, y = Math.floor(i / 4 / w); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } return { n, box: `x ${x0}..${x1}, y ${y0}..${y1}` }; };
  for (const band of [0, 1, 2]) { g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9;
    for (const [secs, yaw, tilt, far] of [[0.6, 0, 0.56, 1], [3, 2.2, 0.3, 0.9], [3, -1.3, 0.9, 2]]) { g.cam.yaw += yaw; g.cam.pitch = tilt; g.cam.zoom = far; g.sim(secs, { dir: { x: Math.sin(band + yaw), y: 0, z: Math.cos(band + yaw) }, amount: 1, vertical: 0, sprint: false }); g.snap();
      g.world.sorting(true); g.world.dress(sun.target.position); const t = g.world.tally(), a0 = shot(), a = shot();
      g.world.sorting(false); g.world.dress(sun.target.position); const u = g.world.tally(), b = shot();
      g.world.sorting(true); g.world.dress(sun.target.position);
      out.restless += apart(a0, a).n; // the same picture drawn twice: anything that differs moves by itself
      const d = apart(a, b); out.apart += d.n; if (d.n) out.where.push(`band ${band}: ${d.n} px in ${d.box}, pitch ${tilt}, zoom ${far}`);
      out.views++; out.shaded += t.shaded; out.cast += u.shaded; } }
  g.cam.pitch = pitch; g.cam.zoom = zoom;
  return out; });
check('what stands outside the sun’s box is left out of the shadow pass, and the picture is the same to the pixel: three bands, three views each, steep and flat, near and far', s.views === 9 && s.apart === 0 && s.restless === 0 && s.shaded < s.cast * 0.7, JSON.stringify(s));

// going quiet: a paused dive is drawn once and left, and drawn again when something is pressed; an end card left alone goes the same way
s = await ev(async () => { const g = window.__game, wait = (ms) => new Promise((r) => setTimeout(r, ms)), frames = () => g.renderer.info.render.frame, key = (type) => window.dispatchEvent(new KeyboardEvent(type, { key: 'F13', code: 'F13' }));
  g.startRun(4242); g.sim(0.5); g.run.safe = 1e9; window.__hold = false;
  g.setPaused(true); await wait(1500); // what pausing itself stirred up has been drawn
  let ticks = 0, on = true; const count = () => { ticks++; if (on) requestAnimationFrame(count); }; requestAnimationFrame(count);
  const a = frames(); await wait(3200); on = false; const idle = frames() - a;
  key('keydown'); key('keyup'); await wait(900); const woke = frames() - a - idle;
  const b = frames(); g.setPaused(false); await wait(2500); const live = frames() - b;
  const away = g.QUIET.away; g.QUIET.away = 0.6; g.die(); for (let i = 0; i < 120 && g.run.stateT < 0.8; i++) await wait(250); await wait(1200); // an end card nobody has touched for a while (drawn here, the dive's clock runs slow)
  const c = frames(); await wait(3200); const left = frames() - c;
  window.dispatchEvent(new PointerEvent('pointerdown')); const d = frames(); await wait(2500); const back = frames() - d;
  g.QUIET.away = away; window.__hold = true;
  return { idle, ticks, woke, live, left, back, state: g.run.state }; });
check('a paused dive is not drawn again and again (about one frame a second, while the page goes on running), a key pressed has it drawn, and resumed it runs; an end card left alone goes quiet too, until it is touched', s.idle <= 5 && s.ticks >= 2 && s.woke >= 1 && s.live >= 3 && s.state === 'dead' && s.left <= 5 && s.back >= 2, JSON.stringify(s));

// a lighter picture is there to be asked for, and is not given unasked
s = await ev(async () => { const g = window.__game, box = document.getElementById('f-light'), kept = () => JSON.parse(localStorage.getItem('oarfish.feel') || '{}').light;
  const first = { box: box.checked, on: g.light.on, map: g.sun.shadow.mapSize.x };
  box.click(); const on = { on: g.light.on, map: g.sun.shadow.mapSize.x, ratio: g.renderer.getPixelRatio(), kept: kept() };
  box.click(); const off = { on: g.light.on, map: g.sun.shadow.mapSize.x, kept: kept() };
  return { first, on, off }; });
check('the lighter picture is off until it is asked for, and is kept when it is (one pixel to a point, a shadow map of half the size)',
  s.first.box === false && s.first.on === false && s.first.map === 2048 && s.on.on === true && s.on.map === 1024 && s.on.ratio === 1 && s.on.kept === true && s.off.on === false && s.off.map === 2048 && s.off.kept === false, JSON.stringify(s));

// The idle show (figures.js). Its shapes are checked in Node, with the real rig at three lengths (tools/idle_fn.mjs); here, how it lives in the dive.
{ const { idleFigures, judge } = await import('./idle_fn.mjs'); const r = await idleFigures(), bad = judge(r);
  const line = (n) => r.rows.filter((x) => x.name === n).map((x) => `${x.segs}: ${x.secs.toFixed(1)} s, covers ${x.name === 'hang' ? `${x.upright} upright` : x.cover}`).join('; ');
  for (const n of ['eight', 'upright', 'coil', 'corkscrew', 'hang', 'ring', 'knot']) console.log(`      ${n}: ${line(n)}`);
    for (const m of r.mixed) console.log(`      the whole show from ${m.from}: ${m.acts.join(' ')} (swims went at most ${m.leash} m from where it was left)`);
  check('each of the seven idle dances starts and ends at the anchor, strays no further than its own size, keeps the head on its curve, moves no joint further in a frame than the head goes, and has the body lying along most of it at 10, 18 and 26 segments (the hang: hanging upright); the order never repeats a figure twice running; the whole show mixes dances and swims one at a time, never the same act twice running, every swim inside its leash and clear of every hazard, no joint jumping at a join; beside a swarm it only dances',
    bad.length === 0, bad.join(' | ') + ` order ${JSON.stringify(r.order.first)}`); }
// How it moves, frame by frame over the whole of every act (tools/idle_motion.mjs; George, 27 Nov: the body pinched and twisted where a tight loop
// closes, and the fish froze in some poses, and six stills had not caught either): every dance and swim at 4, 10, 16 and 26 segments, at its own size and
// at the smallest it may be made for room; with nowhere to dance; and the whole show from places all over two bands, joins and arrivals included
{ const { idleMotion, judgeMotion, LIMIT } = await import('./idle_motion.mjs');
  const a = await idleMotion(), b = await idleMotion({ tight: true, acts: ['eight', 'upright', 'coil', 'corkscrew', 'hang', 'ring', 'knot'] }), bad = [...judgeMotion(a), ...judgeMotion(b).map((x) => `made small: ${x}`)];
  for (const band of [0, 2]) { process.env.BAND = String(band); const w = await idleMotion({ lengths: [4, 10, 26], acts: ['eight'], seconds: 150, spread: 6 }); bad.push(...judgeMotion({ rows: [], whole: w.whole }).map((x) => `band ${band + 1}: ${x}`)); }
  delete process.env.BAND;
  const worst = (k, f) => a.rows.reduce((m, r) => (f(r[k], m[0]) ? [r[k], `${r.name} ${r.segs}`] : m), [a.rows[0][k], '']);
  console.log(`      worst bend ${worst('bend', (x, y) => x < y).join(' ')} of the limit, worst twist ${worst('twist', (x, y) => x > y).join(' ')} deg, longest stop ${worst('stop', (x, y) => x > y).join(' ')} s; nowhere to dance: ${a.nowhere.map((n) => `${n.segs}: ${n.stop} s`).join(', ')}`);
  check(`the idle show never bends the body past what it can take (belly in ${LIMIT.bend.belly}, back in ${LIMIT.bend.back}, flank ${LIMIT.bend.flank} radii of its inside), never twists it more than ${LIMIT.twist} deg from bone to bone, never puts it through itself, and never stands still longer than a planned rest (${LIMIT.rest} s) or the hang's held moment (${LIMIT.hold} s): every act start to finish at 4, 10, 16 and 26 segments, made small, with nowhere to dance, and the whole show from places all over two bands`,
    bad.length === 0, bad.slice(0, 12).join(' | ')); }
await ev(() => { const g = window.__game;
  // a spot where the show needs neither to lift nor to move the anchor
  window.IDLE = { spot(segs = 10) { g.startRun(4242); g.run.segs = segs; g.buildFish(segs); g.run.safe = 0; g.run.hush = 0; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      const s = g.world.spawn; for (const [dx, dz] of [[-30, 30], [-40, 10], [30, 40], [-20, -40], [40, -10], [10, 50]]) { const x = s.x + dx, z = s.z + dz; window.T.put(x, g.world.height(x, z) + 3, z, 0.6); g.adrift.start(); const f = g.adrift.found; g.adrift.stop(); if (f && f.lift === 0 && f.moved === 0) return [x, z]; } return null; },
    // run the show `secs`, the largest move of any joint in a frame, and of the camera
    watch(secs) { const J = g.rig.joints, last = J.map((j) => j.clone()), cam = g.camera.position.clone(); let jump = 0, camMoved = 0, headMoved = 0; const h0 = g.rig.pos.clone();
      for (let t = 0; t < secs; t += 1 / 60) { g.sim(1 / 60); J.forEach((j, i) => { jump = Math.max(jump, j.distanceTo(last[i])); last[i].copy(j); }); camMoved = Math.max(camMoved, g.camera.position.distanceTo(cam)); headMoved = Math.max(headMoved, g.rig.pos.distanceTo(h0)); }
      return { jump: +jump.toFixed(3), camMoved: +camMoved.toFixed(2), headMoved: +headMoved.toFixed(2) }; } }; });
// the same, in the dive itself with the world going on round it (swarms moving, the camera, the real step): the show left to itself for minutes beside the
// start, where the swarms are, and at a clear spot; every frame measured as tools/idle_motion.mjs measures it
{ const { LIMIT } = await import('./idle_motion.mjs');
  s = await ev(async (LIMIT) => { const g = window.__game, { BODY_H, BODY_W } = await import('/game/oarfish.js'), SEG = 0.312, Z = g.rig.pos.clone().set(0, 0, 1), v = Z.clone(), P = g.rig.pos.clone(), M = P.clone(), S = P.clone(), out = [];
    for (const [segs, dx, dz, secs] of [[10, -10, 10, 150], [26, null, null, 120], [4, 12, -12, 90]]) {
      let at; if (dx === null) at = IDLE.spot(segs); else { IDLE.spot(segs); const s0 = g.world.spawn; window.T.put(s0.x + dx, g.world.height(s0.x + dx, s0.z + dz) + 3, s0.z + dz, 0.6); at = [dx, dz]; }
      g.run.hush = 0; g.setPaused(false); const away = g.QUIET.away; g.QUIET.away = 0; g.adrift.allow = true;
      const r = { segs, at, bend: Infinity, bendAt: '', twist: 0, twistAt: '', stop: 0, stopAt: '', acts: [] }; let still = 0, from = '', was = null, hang = false;
      P.copy(g.rig.pos); M.copy(g.rig.joints[g.rig.joints.length >> 1]); S.copy(g.rig.lean.side);
      for (let t = 0; t < secs; t += 1 / 60) {
        g.sim(1 / 60); const R = g.rig, N = R.spine.length, L = R.length, a = g.adrift.act(); if (a && a !== was) { r.acts.push(a); was = a; }
        if (!g.adrift.on) { r.off = `${t.toFixed(1)} s`; break; }
        for (let k = 0; k < N; k++) { const q = R.spine[k].quaternion; v.copy(Z).applyQuaternion(q); const tw = Math.abs(2 * Math.atan2(q.z, q.w)), twist = (Math.min(tw, 2 * Math.PI - tw) * 180) / Math.PI;
          const u = (k * SEG) / L, h = (BODY_H(u) * 0.4) / 2, w = (BODY_W(u) * 0.4) / 2, up = Math.atan2(v.y, v.z), side = Math.atan2(v.x, v.z), inner = up > 0 ? h : h + (0.56 - 0.1 * u) * BODY_H(u) * 0.4;
          const nUp = Math.abs(up) > 1e-6 ? SEG / Math.abs(up) / inner / (up > 0 ? LIMIT.bend.belly : LIMIT.bend.back) : Infinity, nSide = Math.abs(side) > 1e-6 ? SEG / Math.abs(side) / w / LIMIT.bend.flank : Infinity, n = Math.min(nUp, nSide);
          if (n < r.bend) { r.bend = +n.toFixed(2); r.bendAt = `${a} ${g.adrift.phase} joint ${k} at ${t.toFixed(1)} s`; } if (twist > r.twist) { r.twist = +twist.toFixed(1); r.twistAt = `${a} ${g.adrift.phase} joint ${k} at ${t.toFixed(1)} s`; } }
        const mid = R.joints[R.joints.length >> 1], speed = Math.max(R.pos.distanceTo(P), mid.distanceTo(M), Math.acos(Math.min(1, Math.max(-1, R.lean.side.dot(S)))) * 0.2) * 60;
        P.copy(R.pos); M.copy(mid); S.copy(R.lean.side);
        if (speed < LIMIT.still) { if (!still) { from = `${g.adrift.phase} ${a || ''} at ${t.toFixed(1)} s`; hang = a === 'hang' && g.adrift.phase === 'fig'; } still += 1 / 60; if (still > (hang ? LIMIT.hold : LIMIT.rest) && still > r.stop) { r.stop = +still.toFixed(2); r.stopAt = from; } }
        else still = 0;
      }
      g.QUIET.away = away; g.adrift.allow = false; g.adrift.stop(); out.push(r);
    }
    return out; }, LIMIT);
  for (const r of s) console.log(`      in the dive, ${r.segs} segments, ${r.acts.length} acts (${r.acts.join(' ')}): worst bend ${r.bend} (${r.bendAt}), worst twist ${r.twist} (${r.twistAt}), unplanned stop ${r.stop} s ${r.stopAt}${r.off ? `, given back at ${r.off}` : ''}`);
  check('in the dive itself, the show left to itself for minutes (beside the start among the swarms, and at a clear spot, at 4, 10 and 26 segments) never pinches, over-twists or stands still longer than planned, and goes on through several acts',
    s.every((r) => r.bend >= 1 && r.twist <= LIMIT.twist && r.stop === 0 && !r.off && r.acts.length >= 4), JSON.stringify(s.map((r) => ({ segs: r.segs, bend: r.bend, bendAt: r.bendAt, twist: r.twist, twistAt: r.twistAt, stop: r.stop, stopAt: r.stopAt, off: r.off, acts: r.acts.length })))); }
// left alone, it performs in place: started by the quiet, not blinking, not protected, taking nothing; the view rests on the figure; a key gives it back at once
s = await ev(async () => { const g = window.__game, wait = (ms) => new Promise((r) => setTimeout(r, ms)), F = g.adrift.FIG, order = F.order;
  const at = IDLE.spot(10); g.setPaused(false); F.order = ['eight'];
  window.__hold = false; const away = g.QUIET.away; g.QUIET.away = 0.5; g.adrift.allow = true; // (a page a test is driving is never left to itself, unless the test asks)
  for (let i = 0; i < 40 && !g.adrift.on; i++) await wait(100);
  window.__hold = true; const began = g.adrift.on, p0 = g.rig.pos.clone(), segs = g.run.segs, caught = g.run.caught, found = g.adrift.found && { lift: g.adrift.found.lift, moved: g.adrift.found.moved };
  for (let i = 0; i < 600 && g.adrift.phase !== 'fig'; i++) g.sim(1 / 60); // arrived, and rested
  const inFig = IDLE.watch(4), far = +g.rig.pos.distanceTo(g.adrift.anchor).toFixed(2), anchorFrom = +g.adrift.anchor.distanceTo(p0).toFixed(2);
  const blinking = g.run.safe > 0 || g.run.hush > 0;
  // a key: given back that very frame, smoothly
  const J = g.rig.joints, last = J.map((j) => j.clone()); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' })); window.dispatchEvent(new KeyboardEvent('keyup', { key: 'F13', code: 'F13' }));
  g.sim(1 / 60); const back = !g.adrift.on; let jump = 0; for (let i = 0; i < 90; i++) { g.sim(1 / 60, window.T.none()); J.forEach((j, k) => { jump = Math.max(jump, j.distanceTo(last[k])); last[k].copy(j); }); }
  g.QUIET.away = away; g.adrift.allow = false; F.order = order;
  return { at, began, found, inFig, far, anchorFrom, blinking, lost: segs - g.run.segs, ate: g.run.caught - caught, back, handJump: +jump.toFixed(3), state: g.run.state }; });
// (the view's resting point: the figure's middle. The eight now rises and falls over a lap, FIG.eight.over, so its middle is a little higher than the anchor the view rested on as it arrived, and the view settles a few more centimetres: 0.29 m measured, 0.25 allowed before)
check('a dive nobody touches has the fish perform figures in place where it was left (the view resting on the figure, not following the head), not blinking, taking nothing, and a key gives it back that frame with no joint jumping',
  s.began && s.found && s.found.lift === 0 && s.found.moved === 0 && s.anchorFrom < 1 && s.far < 3 && s.inFig.headMoved > 0.6 && s.inFig.camMoved < 0.35 && s.inFig.jump < 0.06 && !s.blinking && s.lost === 0 && s.ate === 0 && s.back && s.handJump < 0.08 && s.state === 'play', JSON.stringify(s));
// hurt while it performs, it is hurt as in play, and the show ends there (George: 'If you're hurt during dancing, you're hurt'); it does not begin again until touched
s = await ev(async () => { const g = window.__game, wait = (ms) => new Promise((r) => setTimeout(r, ms));
  IDLE.spot(12); g.setPaused(false); window.__hold = false; const away = g.QUIET.away; g.QUIET.away = 0.5; g.adrift.allow = true;
  for (let i = 0; i < 40 && !g.adrift.on; i++) await wait(100); window.__hold = true; const began = g.adrift.on;
  for (let i = 0; i < 400 && g.adrift.phase !== 'fig'; i++) g.sim(1 / 60);
  const was = g.run.segs, N = g.rig.spine.length, bitten = g.bite(2, N, g.rig.joints[N], 'biter'), cost = was - g.run.segs; g.sim(1 / 60); const ended = !g.adrift.on;
  window.__hold = false; await wait(1200); window.__hold = true; g.sim(1 / 60); const again = g.adrift.on;
  g.QUIET.away = away; g.adrift.allow = false;
  return { began, bitten, cost, ended, again, blinking: g.run.safe > 0 && false }; });
check('a fish performing figures has no protection: a bite costs what it costs in play, the show ends at once, and it does not begin again until something is touched',
  s.began && s.bitten !== false && s.cost === 2 && s.ended && !s.again, JSON.stringify(s));
// it does not itself take anything: left beside a small swarm it goes clear of it before it draws a ring, and the swarm is still there after
s = await ev(() => { const g = window.__game, F = g.adrift.FIG, order = F.order; IDLE.spot(14); g.setPaused(false);
  const sw = window.T.swarm('s'), n = sw.left, caught = g.run.caught; window.T.put(sw.x + 1.2, sw.y ?? sw.hy, sw.z, 0); g.sim(0.1, window.T.none());
  F.order = ['ring']; g.adrift.next(); const found = g.adrift.found && { lift: g.adrift.found.lift, moved: g.adrift.found.moved }, A = g.adrift.anchor, d = Math.hypot(A.x - sw.x, A.y - (sw.y ?? sw.hy), A.z - sw.z);
  let t = 0; for (; t < 30 && !(g.adrift.played.includes('ring') && g.adrift.phase === 'rest'); t += 1 / 60) g.sim(1 / 60);
  const seen = g.adrift.played.slice(); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' })); g.sim(1 / 60); F.order = order;
  return { found, d: +d.toFixed(1), reach: +(sw.ball * 2.6 + 2).toFixed(1), t: +t.toFixed(1), seen, left: sw.left, n, ate: g.run.caught - caught, off: !g.adrift.on }; });
check('left beside a swarm, the show moves up or out of the swarm\'s reach and draws its ring there: the swarm is not taken',
  s.found && (s.found.lift > 0 || s.found.moved > 0) && s.d > s.reach && s.seen.includes('ring') && s.left === s.n && s.ate === 0 && s.off, JSON.stringify(s));
// where it would disturb something it performs higher up, or elsewhere: in the sand flat's meadow above the eels; never over the rift or by the Keeper; not in a fight
s = await ev(() => { const g = window.__game, C = g.adrift.FIG.clear, out = {}; IDLE.spot(14); g.setPaused(false); const W = g.world, q = W.quiet.sandflat, M = q.meadow;
  const startAt = (x, z, lift = 1.6) => { window.T.put(x, W.height(x, z) + lift, z, 0.4); g.sim(0.05, window.T.none()); g.adrift.next(); const f = g.adrift.found, A = g.adrift.anchor; const r = f ? { lift: +f.lift.toFixed(1), moved: f.moved, over: +(A.y - W.height(A.x, A.z)).toFixed(1), rift: +W.rift.in(A.x, A.z).toFixed(1), keeper: +Math.hypot(A.x - g.guard.pos.x, A.z - g.guard.pos.z).toFixed(1) } : null; g.adrift.stop(); return r; };
  out.meadow = startAt(M.x, M.z);
  const R = W.rift, edge = { x: R.x - R.nx * 4, z: R.z - R.nz * 4 }; out.rift = startAt(edge.x, edge.z, 3);
  out.keeper = startAt(g.guard.pos.x + 6, g.guard.pos.z, 3);
  // the Keeper hunting: the quiet does not start it
  const at = IDLE.spot(10); const d = g.guard.state.danger; g.guard.state.danger = 0.6; g.adrift.allow = true; g.adrift.watch({ free: true, long: true }); out.fight = g.adrift.on; g.guard.state.danger = d; g.adrift.watch({ free: true, long: true }); out.calm = g.adrift.on; g.adrift.stop(); g.adrift.allow = false;
  out.high = C.high; out.reach = { rift: C.rift, keeper: C.keeper }; return out; });
check('in the sand flat\'s meadow it performs high over the eels; it never performs over a rift or on the Keeper\'s ground; it does not start in a fight',
  s.meadow && s.meadow.over >= s.high && (!s.rift || s.rift.rift < -s.reach.rift) && (!s.keeper || s.keeper.keeper > s.reach.keeper) && s.fight === false && s.calm === true, JSON.stringify(s));
// the testing tool: Show the idle figures starts the show at once and each press goes on to the next act, a dance or a swim, and says which
s = await ev(() => { const g = window.__game, btn = document.getElementById('dev-figures'), said = () => (document.getElementById('stage').textContent.match(/(Dance|Swim): [^\n.]*/) || [''])[0].trim();
  IDLE.spot(10); g.setPaused(true); btn.click(); g.sim(1 / 60); const on = g.adrift.on;
  for (let i = 0; i < 900 && g.adrift.phase !== 'fig'; i++) g.sim(1 / 60); const acts = [g.adrift.act()], says = []; for (let i = 0; i < 60; i++) g.sim(1 / 60);
  let jump = 0, asked = 0; const J = g.rig.joints, last = J.map((j) => j.clone());
  for (let k = 0; k < 5 && !acts.some((a) => a.startsWith('swim')); k++) {
    btn.click(); const stage = document.getElementById('stage'), heard = new Set(), hear = () => { for (const v of Object.values(g.adrift.names)) if (stage.textContent.includes(v)) heard.add(v); };
    let t = 0; for (; t < 25 && g.adrift.act() === acts[acts.length - 1]; t += 1 / 60) { g.sim(1 / 60); hear(); asked = Math.max(asked, g.rig.asked); J.forEach((j, i) => { jump = Math.max(jump, j.distanceTo(last[i])); last[i].copy(j); }); }
    const now = g.adrift.act(), name = g.adrift.names[now]; says.push(heard.has(name) ? name : `not said: ${name}`); // the name of the act it went on to was on the screen // (the message comes up a moment after the press)
    acts.push(now); for (let i = 0; i < 90; i++) { g.sim(1 / 60); asked = Math.max(asked, g.rig.asked); J.forEach((j, i) => { jump = Math.max(jump, j.distanceTo(last[i])); last[i].copy(j); }); } }
  const swimming = g.adrift.phase === 'swim', home = g.adrift.home, leash = Math.hypot(g.rig.pos.x - home.x, g.rig.pos.z - home.z);
  window.dispatchEvent(new KeyboardEvent('keydown', { key: 'F13', code: 'F13' })); g.sim(1 / 60);
  return { on, acts, says, swimming, leash: +leash.toFixed(1), jump: +jump.toFixed(3), asked: +asked.toFixed(2), idle: g.SPEED?.idle ?? 0.22, off: !g.adrift.on }; });
check('"Show the idle figures" in the testing tools starts the show at once, and each press goes on to another act, a dance or a swim, and says which; a swim comes within a few presses and stays on its leash; no joint jumps at the joins; nothing is asked of the fish all the while (rig.asked stays at the idle speed, so the hermit crabs\' market reads it as let be); a key ends it',
  s.on && s.acts.length >= 2 && s.acts.every((a, i) => a && (!i || a !== s.acts[i - 1])) && s.acts.some((a) => a.startsWith('swim')) && s.says.length && s.says.every((x) => /^(Dance|Swim): /.test(x)) && s.leash <= 18 && s.jump < 0.09 && s.asked <= s.idle + 0.005 && s.off, JSON.stringify(s));

// The size of a band is its world's own (world.size, world.spawn, world.wrap), and the first band is wider than the others.
s = await ev(() => { const g = window.__game, T = window.T, out = { sizes: [], mids: [], laps: [] }; g.startRun(4242);
  for (let f = 0; f < 5; f++) { if (f) g.enterFloor(f, false); const w = g.world, c = w.spawn; out.sizes.push(w.size);
    out.mids.push(c.x === w.size / 2 && c.z === w.size / 2 && Math.hypot(g.rig.pos.x - c.x, g.rig.pos.z - c.z) < 0.5 && w.wrap(w.size * 0.75) === -w.size * 0.25 && w.wrap(-w.size) === 0);
    out.laps.push(Math.max(...[[3, 7], [50, 91], [120, 33]].map(([x, z]) => Math.abs(w.height(x + w.size, z - w.size) - w.height(x, z)))) < 1e-6 && Math.abs(w.height(3, 7) - w.height(3 + 144, 7)) > 1e-6 === (w.size !== 144)); }
  // the first band, a whole lap away from where it was built: everything that is moved to the copy of the world nearest the fish has to come too, each by this world's size
  g.startRun(4242); g.run.safe = 1e9; const w = g.world, c = w.spawn, r = w.rift, L = w.size, here = () => ({ sw: Math.hypot(w.schools[0].x - g.rig.pos.x, w.schools[0].z - g.rig.pos.z), shell: Math.hypot(g.field.items[0].group.position.x - g.rig.pos.x, g.field.items[0].group.position.z - g.rig.pos.z),
    hook: Math.max(...g.foes.hooks.map((h) => Math.max(Math.abs(h.pos.x - g.rig.pos.x), Math.abs(h.pos.z - g.rig.pos.z)))), keeper: Math.hypot(g.guard.pos.x - g.rig.pos.x, g.guard.pos.z - g.rig.pos.z), shown: w.tally().shown, veil: g.guard.seal.group.position.x });
  T.from(0, 0, 3); T.idle(0.4); const near = here(); T.from(L, -L, 3); T.idle(0.4); const far = here();
  Object.assign(out, { goal: +Math.hypot(w.goal.x - c.x, w.goal.z - c.z).toFixed(1), keeperHome: +Math.hypot(r.x - r.nx * 24 - c.x, r.z - r.nz * 24 - c.z).toFixed(1), near: Object.fromEntries(Object.entries(near).map(([k, v]) => [k, +v.toFixed(1)])), far: Object.fromEntries(Object.entries(far).map(([k, v]) => [k, +v.toFixed(1)])) });
  return out; });
check('bands 2 to 5 are 144 m across and the first band 204, each world saying so itself; the first band\'s rift lies 100 m from the start; and a whole lap from where it was built, its swarms, shells, hooks, keeper, the seal over its rift and stonework have all come round with it',
  s.sizes.join() === '204,144,144,144,144' && s.mids.every(Boolean) && s.laps.every(Boolean) && s.goal === 100 && s.keeperHome === 76
  && Math.abs(s.near.sw - s.far.sw) < 1.5 && s.near.sw < 22 && Math.abs(s.near.shell - s.far.shell) < 0.5 && s.far.shell < 19 && s.far.hook <= 102.1 && Math.abs(s.near.keeper - s.far.keeper) < 3 && s.far.keeper < 95 && s.near.shown > 2000 && Math.abs(s.near.shown - s.far.shown) < 6 && s.near.veil === 0 && s.far.veil === 204, JSON.stringify(s));

// The first band at its new size: nothing stands outside the square or in the rift, it is as thickly grown as it was, and its food is no further from the nest.
s = await ev(() => { const g = window.__game, out = [], NATURAL = /^(rock|kelp|table|tuft|pebble|star|urchin|clam|brain|seaFan|sponge|anemone)$/;
  for (const seed of [4242, 3, 11]) { g.startRun(seed); g.sim(0.1); const w = g.world, c = w.spawn, r = w.rift, L = w.size, P = w.pieces(), wild = P.filter((p) => NATURAL.test(p.name));
    const past = (x, z) => Math.max(-x, x - L, -z, z - L, 0), aside = (o) => Math.max(Math.abs(o.x - c.x), Math.abs(o.z - c.z));
    const set = [...w.schools.map((sc) => ({ x: sc.hx, z: sc.hz })), ...w.react.puzzles, ...w.react.puzzles.map((p) => p.cache), ...w.react.fragments.filter((x) => !x.kelp), w.react.mural, ...w.urns, ...g.field.items.filter((x) => !x.kelp), ...g.foes.hooks].filter(Boolean); // what is set down one at a time
    const q4 = [0, 0, 0, 0]; for (const p of wild) q4[(w.wrap(p.x - c.x) < 0 ? 0 : 1) + (w.wrap(p.z - c.z) < 0 ? 0 : 2)]++;
    out.push({ seed, size: L, pieces: P.length, outside: [...P, ...w.solids, ...set].filter((o) => past(o.x, o.z) > 10).length, worst: +Math.max(...[...P, ...w.solids, ...set].map((o) => past(o.x, o.z))).toFixed(1), // a clump may lie across the seam, no further than a reef reaches
      inRift: wild.filter((p) => r.in(p.x, p.z) > 1).length + set.filter((o) => r.in(o.x, o.z) > 0).length, // (pebbles may lie on the flat lip, which begins a metre inside the rift's line)
      perKm2: Math.round(wild.length / (L * L / 1000)), least: +(Math.min(...q4) / wild.length).toFixed(2), swarms: w.schools.filter((sc) => !sc.bloom).length, fish: w.schools.filter((sc) => !sc.bloom).reduce((a, sc) => a + sc.n, 0), // (the fry under the bells are the bloom water's, below)
      foodOut: +Math.max(...w.schools.filter((sc) => !sc.bloom).map((sc) => aside({ x: sc.hx, z: sc.hz }))).toFixed(1), hooksOut: +Math.max(...g.foes.hooks.map(aside)).toFixed(1), mural: !!w.react.mural, puzzles: w.react.puzzles.length, fragments: w.react.fragments.filter((x) => !x.kelp).length, shells: g.field.items.filter((x) => !x.kelp).length }); } // (the kelp forest's own shell and fragment are not the band's count)
  return out; });
check('in the first band nothing stands outside the square or in the rift; it is as thickly grown as it was at 144 m (about 150 pieces of natural dressing to a thousand square metres, in every quarter); and its nine swarms and its hooks live no further from the start than they did',
  s.every((o) => o.size === 204 && o.outside === 0 && o.inRift === 0 && o.perKm2 > 135 && o.perKm2 < 165 && o.least > 0.1 && o.swarms === 9 && o.fish === 182 && o.foodOut <= 72 && o.hooksOut <= 72 && o.mural && o.puzzles === 3 && o.fragments === 2 && o.shells === 3), JSON.stringify(s));

// Every rift has its mural. These are worlds, in each band that has a rift, where the ground it is first looked for on is all taken and the search has to go wider; until it did, they had none.
s = await ev(() => { const g = window.__game, out = [];
  for (const [seed, band] of [[2, 0], [130, 0], [245, 0], [777, 1], [86, 1], [66, 2], [162, 2], [19, 3], [20, 3]]) { g.startRun(seed); if (band) g.enterFloor(band, false); const w = g.world, m = w.react.mural, r = w.rift;
    out.push({ seed, band, mural: !!m, clear: !!m && r.in(m.x, m.z) < -2.6 && (band > 0 || Math.hypot(m.x - (r.x - r.nx * 24), m.z - (r.z - r.nz * 24)) > 14), back: m ? +(-((m.x - r.x) * r.nx + (m.z - r.z) * r.nz)).toFixed(1) : null }); }
  g.startRun(4242); return out; });
check('every rift has its mural, on the near side of it, out of the rift and off the Keeper\'s ground, in worlds where its usual ground is all taken', s.every((o) => o.mural && o.clear && o.back > 19 && o.back < 46), JSON.stringify(s));


// ---- the bloom water (bloom.js): the first new place, and its three rules
// where it is: in the first band only, beside the way to the rift and not on it, clear of everything placed before it, with nothing natural left standing in it
s = await ev(() => { const g = window.__game, out = [];
  for (const seed of [4242, 3, 11, 777, 2]) { g.startRun(seed); g.sim(0.1); const w = g.world, b = w.bloom, c = w.spawn, r = w.rift, way = Math.atan2(w.goal.x - c.x, w.goal.z - c.z), at = Math.atan2(b.x - c.x, b.z - c.z);
    const NATURAL = /^(rock|kelp|finger|table|tuft|pebble|star|urchin|clam|brain|seaFan|sponge|anemone|lily)$/, keeper = { x: r.x - r.nx * 24, z: r.z - r.nz * 24 };
    out.push({ seed, dist: +Math.hypot(b.x - c.x, b.z - c.z).toFixed(1), off: +Math.abs(Math.atan2(Math.sin(at - way), Math.cos(at - way))).toFixed(2), bells: b.bells.length, nettles: b.nettles.length, squid: g.bloom.squid.length,
      inRift: b.bells.filter((q) => r.in(q.x, q.z) > -2).length, keeper: +Math.hypot(b.x - keeper.x, b.z - keeper.z).toFixed(1), mural: +Math.hypot(b.x - w.react.mural.x, b.z - w.react.mural.z).toFixed(1),
      others: w.sites.filter(([x, z, rad, what]) => what !== 'bloom' && Math.hypot(w.wrap(x - b.x), w.wrap(z - b.z)) < rad + b.R * 0.6).length,
      wild: w.pieces().filter((p) => NATURAL.test(p.name) && Math.hypot(w.wrap(p.x - b.x), w.wrap(p.z - b.z)) < b.R * 0.8).length, fry: w.schools.filter((sc) => sc.bloom).length }); }
  const deeper = []; for (let f = 1; f < 5; f++) { g.enterFloor(f, false); deeper.push(!!g.world.bloom || !!g.bloom); }
  g.startRun(4242); return { out, deeper }; });
check('the bloom water lies in the first band only, 60 to 80 m from the start and off to one side of the way to the rift, clear of the rift, the Keeper\'s ground, the mural and every place before it; seventy moon jellies, three nettles, five squid and one swarm of fry; nothing natural stands in it',
  s.out.every((o) => o.dist >= 60 && o.dist <= 80 && o.off >= 0.45 && o.bells === 70 && o.nettles === 3 && o.squid === 5 && o.fry === 1 && o.inRift === 0 && o.keeper > 30 && o.mural > 16 && o.others === 0 && o.wild === 0) && s.deeper.every((x) => !x), JSON.stringify(s));

// the fry cannot be taken from outside the bloom: a body coiling at its edge does not corner them; in among the bells it does, and takes them whole
s = await ev(() => { const g = window.__game, T = window.T, out = {}; g.startRun(4242); g.run.safe = 1e9; const b = g.bloom, P = b.plan, fry = g.world.schools.find((sc) => sc.bloom); g.sim(0.3, T.none());
  const o = b.debug.off, u = { x: g.world.spawn.x - P.x, z: g.world.spawn.z - P.z }, d = Math.hypot(u.x, u.z); u.x /= d; u.z /= d;
  const ex = P.x + u.x * (P.R + 1.5) + o.x, ez = P.z + u.z * (P.R + 1.5) + o.z; T.aroundPoint(ex, fry.hy, ez, 0); let threat = 0, prog = 0, ring = false; const left = fry.left;
  for (let i = 0; i < 60; i++) { T.coil(0.1); threat = Math.max(threat, fry.threat); prog = Math.max(prog, fry.progress); ring = ring || fry.ring.visible; }
  out.outside = { threat, prog, ring, left: fry.left, was: left, inside: Math.hypot(g.rig.snout.x - o.x - P.x, g.rig.snout.z - o.z - P.z) / P.R };
  out.away = +Math.hypot(fry.x - ex, fry.z - ez).toFixed(1); // (from outside they draw in deeper, away from the head)
  // in among the bells: round them, as round any swarm
  g.sim(0.1, T.none()); T.aroundPoint(fry.x, fry.y, fry.z, 0.5); T.idle(0.5); let t = 0, prog2 = 0; while (fry.left > 0 && t < 10) { T.coil(0.1); t += 0.1; prog2 = Math.max(prog2, fry.progress); } T.idle(1.5);
  out.inside = { left: fry.left, t: +t.toFixed(1), prog: prog2, caught: g.run.caught };
  // the bells give way round the body and come back behind it
  const near = P.bells.filter((q) => q.touched).length, pushed = Math.max(...P.bells.map((q) => Math.hypot(q.ox, q.oz))); T.from(0, 0, 3); T.idle(6); const back = Math.max(...P.bells.map((q) => Math.hypot(q.ox, q.oy, q.oz)));
  out.bells = { touched: near, pushed: +pushed.toFixed(2), back: +back.toFixed(3), segs: g.run.segs };
  return out; });
check('the fry under the bells cannot be taken from outside the bloom: a body coiling just outside it never corners them; in among the bells they are taken whole like any swarm; the bells it went through gave way and came back, and touching them cost nothing',
  s.outside.threat < 0.3 && !s.outside.ring && s.outside.prog === 0 && s.outside.left === s.outside.was && s.outside.inside > 1 && s.inside.left === 0 && s.inside.caught >= 8 && s.bells.touched > 0 && s.bells.pushed > 0.2 && s.bells.back < 0.05, JSON.stringify(s));

// a nettle: the bell is the safe end, the train stings; a body across the train pays one segment, one lying along it two, and a body already short pays nothing
s = await ev(() => { const g = window.__game, T = window.T, out = {}, B = g.BLOOM.nettle;
  const pass = (how, segs = 12) => { g.startRun(4242); g.run.segs = segs; g.buildFish(segs); g.run.safe = 1e9; const b = g.bloom, P = b.plan; g.sim(0.3, T.none()); const n = b.nettles[1], o = b.debug.off, side = { x: P.cur.z, z: -P.cur.x }, cur = P.cur;
    if (how === 'along') { const yaw = Math.atan2(-cur.x, -cur.z), k = (B.bell + 0.4); T.put(n.A.x + (n.B.x - n.A.x) * 0.25 + o.x + (n.B.x - n.A.x) * 0 , (n.A.y + n.B.y) / 2, n.A.z + (n.B.z - n.A.z) * 0.25 + o.z, yaw); void k; }
    else { const k = how === 'train' ? 0.55 : 0, back = how === 'bell' ? 1.2 : 0, px = n.A.x + (n.B.x - n.A.x) * k - cur.x * back, py = n.A.y + (n.B.y - n.A.y) * k, pz = n.A.z + (n.B.z - n.A.z) * k - cur.z * back; T.put(px - side.x * 6 + o.x, py, pz - side.z * 6 + o.z, Math.atan2(side.x, side.z)); }
    g.sim(0.05, T.none()); g.run.safe = 0; g.run.hush = 0; const was = g.run.segs, stings = P.stings || 0;
    if (how === 'along') { const yaw = Math.atan2(-cur.x, -cur.z); g.sim(1, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, gentle: true }); } else g.sim(4, { ...T.none(), dir: { x: side.x, y: 0, z: side.z }, amount: 1 });
    return { lost: was - g.run.segs, stings: (P.stings || 0) - stings, across: P.lastSting ? P.lastSting.count : 0 }; };
  out.bell = pass('bell'); out.train = pass('train'); out.along = pass('along'); out.short = pass('train', B.keep);
  // the train is where the nettle's tentacles are: their tips lie in it, as the world sees them
  g.startRun(4242); g.run.safe = 1e9; const b = g.bloom, n = b.nettles[0], o = b.debug.off; T.put(n.pos.x + o.x + 6, n.pos.y, n.pos.z + o.z + 6, 0); g.sim(4, T.none());
  const seg = (p) => { const a = n.A, c = n.B, ab = { x: c.x - a.x, y: c.y - a.y, z: c.z - a.z }, L = ab.x ** 2 + ab.y ** 2 + ab.z ** 2, t = Math.max(0, Math.min(1, ((p.x - a.x) * ab.x + (p.y - a.y) * ab.y + (p.z - a.z) * ab.z) / L)); return Math.hypot(p.x - a.x - ab.x * t, p.y - a.y - ab.y * t, p.z - a.z - ab.z * t); };
  const tips = n.a.rig.strands.filter((x) => x.def.kind === 't').map((x) => { const p = x.st.joints[x.st.n]; return { x: p.x - o.x, y: p.y, z: p.z - o.z }; });
  out.tips = { inside: tips.filter((p) => seg(p) < B.reach + 0.5).length, of: tips.length };
  // it never comes after the fish: left beside one for ten seconds, it is where it was, give or take its drift
  const at = n.pos.clone(); T.put(n.pos.x + o.x + 2.5, n.pos.y, n.pos.z + o.z, 0); g.run.safe = 1e9; g.sim(10, T.none()); out.chased = +Math.hypot(n.pos.x - at.x, n.pos.z - at.z).toFixed(2);
  return out; });
check('a sea nettle\'s bell is the safe end and its train stings: going by up-current of the bell costs nothing; across the train, one segment; lying along it, two; a body already down to six segments is stung and loses nothing; the train is drawn where it stings, and the nettle never comes after the fish',
  s.bell.lost === 0 && s.bell.stings === 0 && s.train.lost === 1 && s.train.stings === 1 && s.along.lost === 2 && s.short.lost === 0 && s.short.stings === 1 && s.tips.inside >= s.tips.of * 0.7 && s.chased < 4.2, JSON.stringify(s));

// the squid hunt: the shoal goes to a swarm (the fry, here) and takes its fish one at a time, while the fish watches from out of their sight
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; const b = g.bloom, P = b.plan, fry = g.world.schools.find((sc) => sc.bloom); g.sim(0.3, T.none());
  const o = b.debug.off; T.put(P.x + o.x + P.cur.z * 20, fry.hy + 2, P.z + o.z - P.cur.x * 20, 0); /* to one side: out of the squid's sight, and off the nettles' side */ b.debug.shoal.t = 0; const left = fry.left, took = P.squidTook || 0; let strike = 0, raid = 0;
  for (let i = 0; i < 300; i++) { g.sim(0.1, T.none()); if (b.squid.some((q) => q.mood === 'strike')) strike++; if (b.debug.shoal.mode === 'raid') raid++; }
  const quiet = { took: P.squidTook || 0 }; // and with the fish far away, they do not go raiding at all
  g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); g.bloom.debug.shoal.t = 0; T.from(0, 0, 3); g.sim(20, T.none());
  return { left, after: fry.left, took: (P.squidTook || 0) - took, strike, raid, away: g.bloom.debug.shoal.mode, awayTook: g.bloom.plan.squidTook || 0, quiet }; });
check('the squid are rivals for the fish\'s food: the shoal goes to a swarm, takes aim and strikes, one fish at a time, and leaves it the thinner (six to a raid); with the fish far away they stay at home',
  s.took >= 4 && s.took <= 7 && s.after === s.left - s.took && s.strike > 0 && s.raid > 30 && s.away === 'rest' && s.awayTook === 0, JSON.stringify(s));

// pressure in steps: come on gently and they bluff and give ground; come on hard (a dash) and one leaves an ink copy of itself and the whole shoal scatters, to gather again later
s = await ev(() => { const g = window.__game, T = window.T, out = {};
  const meet = () => { g.startRun(4242); g.run.safe = 1e9; const b = g.bloom, P = b.plan; g.sim(0.3, T.none()); const L = b.squid[0], o = b.debug.off, dx = L.pos.x - P.x, dz = L.pos.z - P.z, d = Math.hypot(dx, dz);
    T.put(L.pos.x + dx / d * 13 + o.x, L.pos.y, L.pos.z + dz / d * 13 + o.z, Math.atan2(-dx, -dz)); g.sim(0.2, T.none()); g.run.safe = 0; g.run.hush = 0; return { b, L, o }; };
  { const { b, L, o } = meet(); let bluffs = 0, gave = 0; const was = b.squid.map((q) => q.pos.clone());
    for (let t = 0; t < 7; t += 0.1) { const tx = L.pos.x + o.x - g.rig.pos.x, tz = L.pos.z + o.z - g.rig.pos.z, td = Math.hypot(tx, tz); g.sim(0.1, td > 5 ? { ...T.none(), dir: { x: tx / td, y: 0, z: tz / td }, amount: 0.25 } : T.none()); bluffs = Math.max(bluffs, b.squid.filter((q) => q.step === 'bluff').length);
      gave = Math.max(gave, ...b.squid.map((q, i) => (q.step === 'bluff' ? Math.hypot(q.pos.x - was[i].x, q.pos.z - was[i].z) : 0))); } /* gave: how far a bluffing one has backed off */
    out.gentle = { bluffs, mood: L.mood, inks: b.debug.inks.length, shoal: b.debug.shoal.mode, gave: +gave.toFixed(2), segs: g.run.segs }; }
  { const { b, L, o } = meet(); const home = b.squid.map((q) => q.pos.clone()); let t = 0;
    for (; t < 6 && !b.debug.inks.length; t += 0.05) { const tx = L.pos.x + o.x - g.rig.pos.x, tz = L.pos.z + o.z - g.rig.pos.z, td = Math.hypot(tx, tz); g.sim(0.05, { ...T.none(), dir: { x: tx / td, y: 0, z: tz / td }, amount: 1, dashNow: td < 5.5 && !out.dashed }); if (td < 5.5) out.dashed = true; }
    const inked = b.debug.inks.length, copy = b.debug.inks[0] && b.debug.inks[0].c.from === L; g.sim(1.5, T.none());
    const spread = b.squid.map((q, i) => Math.hypot(q.pos.x - home[i].x, q.pos.z - home[i].z)), apart = Math.min(...b.squid.flatMap((q, i) => b.squid.slice(i + 1).map((r) => Math.hypot(q.pos.x - r.pos.x, q.pos.z - r.pos.z))));
    out.hard = { inked, copy, shoal: b.debug.shoal.mode, steps: b.squid.map((q) => q.step).join(), moved: +Math.min(...spread).toFixed(1), apart: +apart.toFixed(1), pale: +Math.max(...b.squid.map((q) => q.a.rig.pose.blanch)).toFixed(2) };
    T.from(0, 0, 3); g.sim(g.BLOOM.squid.scatter.regroup + 2, T.none()); g.sim(10, T.none()); out.later = { shoal: b.debug.shoal.mode, inks: b.debug.inks.length, home: +Math.max(...b.squid.map((q) => Math.hypot(q.pos.x - b.plan.home.x, q.pos.z - b.plan.home.z))).toFixed(1) }; }
  return out; });
check('the squid answer pressure in steps: come on gently and they make themselves big and dark and give ground, and nothing more; dash at them and one leaves a copy of itself in ink while every one of them jets off pale, each its own way; the ink fades, and later the shoal is together at home again',
  s.gentle.bluffs >= 1 && s.gentle.inks === 0 && s.gentle.shoal !== 'scatter' && s.gentle.gave > 0.5
  && s.hard.inked === 1 && s.hard.copy && s.hard.shoal === 'scatter' && /^(scatter,){4}scatter$/.test(s.hard.steps) && s.hard.moved > 3 && s.hard.apart > 2 && s.hard.pale > 0.5 && s.later.shoal === 'rest' && s.later.inks === 0 && s.later.home < 8, JSON.stringify(s));

// the ink is ink in water, not a dark solid (George: 'the current model looks like a dark solid object, not as a liquid in liquid'). It is drawn see-through,
// writes no depth and casts no shadow, and every puff of it thins to nothing at its rim; it is laid along the squid that left it and dense at first, and over
// its life it spreads, rounds out and thins; the fish swimming through stirs and tears it; it costs at most two draw calls a cloud; and it is gone, with
// nothing left in the scene, before the shoal gathers again. (Taken from the adventure camera, as the game will open on it; the plate's is the same ink.)
s = await ev(() => { const g = window.__game, T = window.T, out = {}, mode = g.feel.mode; g.setMode('look'); g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); const b = g.bloom, L = b.squid[0], o = b.debug.off, ink = b.debug.ink, Lk = g.BLOOM.ink;
  T.put(L.pos.x + o.x + 6, L.pos.y, L.pos.z + o.z, -Math.PI / 2); g.sim(0.1, T.none()); b.debug.scatter(L); g.sim(0.05, T.none());
  const fades = () => Array.from(ink.mesh.geometry.attributes.fade.array.slice(0, ink.mesh.count));
  const mine = []; g.scene.traverse((x) => { if (x.name === 'ink' || x.name === 'ink-stain') mine.push(x); });
  const c = ink.clouds[0], first = ink.shape(c), f0 = fades(), S = L.a.object.scale.x * 2.4; // the squid's length, arms and all
  out.drawn = { clouds: ink.clouds.length, objects: mine.length, visible: mine.filter((x) => x.visible).length, see: mine.every((x) => x.material.transparent && !x.material.depthWrite && !x.castShadow), edge: ink.material.userData.edge,
    most: +Math.max(...f0).toFixed(2), puffs: ink.mesh.count, from: c.from === L, long: +first.long.toFixed(2), squid: +S.toFixed(2), near: +Math.hypot(first.mid.x - L.pos.x, first.mid.z - L.pos.z).toFixed(2), instanced: !!ink.mesh.isInstancedMesh };
  g.sim(6, T.none()); const later = ink.shape(c), f6 = fades();
  out.later = { long: +later.long.toFixed(2), short: +later.short.toFixed(2), short0: +first.short.toFixed(2), most: +Math.max(...f6).toFixed(2), mean0: +(f0.reduce((a, x) => a + x, 0) / f0.length).toFixed(3), mean: +(f6.reduce((a, x) => a + x, 0) / f6.length).toFixed(3), spread0: +first.spread.toFixed(2), spread: +later.spread.toFixed(2) };
  T.from(0, 0, 3); g.sim(g.BLOOM.squid.scatter.regroup - 6.4, T.none()); const left = []; g.scene.traverse((x) => { if (x.name === 'ink-stain' || (x.name === 'ink' && x.visible && x.count > 0)) left.push(x.name); });
  out.end = { clouds: ink.clouds.length, inks: b.debug.inks.length, left, shoal: b.debug.shoal.mode, life: Lk.life, regroup: g.BLOOM.squid.scatter.regroup };
  // stirred: the fish swims through a fresh cloud at a swim, and what it went through is torn and pushed along
  g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); const b2 = g.bloom, L2 = b2.squid[0], o2 = b2.debug.off; b2.debug.scatter(L2); g.sim(1, T.none()); const c2 = b2.debug.ink.clouds[0], m = c2.mid.clone();
  T.put(m.x + o2.x + 6, m.y, m.z + o2.z, -Math.PI / 2); g.sim(0.05, T.none()); const was = c2.body.map((p) => p.p.clone());
  g.sim(2.2, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, amount: 1 });
  out.stir = { torn: c2.body.filter((p) => p.torn > 0.05).length, moved: Math.max(...c2.body.map((p, i) => Math.hypot(p.p.x - was[i].x, p.p.z - was[i].z))).toFixed(2) * 1, streamers: c2.crumbs.filter((p) => p.age < p.life && p.r.z < 0.5 && p.kind === 'crumb').length };
  g.setMode(mode); return out; });
check('a squid\'s ink is ink in water: drawn see-through, writing no depth and casting no shadow, every puff thinning to nothing at its rim; left as a dense copy along the squid, it spreads, rounds out and thins over its life; a fish swimming through tears it and drags it along; two draw calls at most; gone, with nothing left, before the shoal gathers again',
  s.drawn.clouds === 1 && s.drawn.instanced && s.drawn.objects === 2 && s.drawn.see && s.drawn.edge >= 1.5 && s.drawn.most <= 0.8 && s.drawn.most >= 0.5 && s.drawn.from && s.drawn.long > s.drawn.squid * 0.6 && s.drawn.long < s.drawn.squid * 1.6 && s.drawn.near < 1.5
  && s.later.long > s.drawn.long * 1.25 && s.later.short > s.later.short0 * 1.5 && s.later.most < s.drawn.most * 0.6 && s.later.mean < s.later.mean0 * 0.5 && s.later.spread > s.later.spread0 * 1.3
  && s.end.clouds === 0 && s.end.inks === 0 && s.end.left.length === 0 && s.end.life < s.end.regroup && s.stir.torn >= 3 && s.stir.moved > 0.5, JSON.stringify(s));

// the mini-game: settle the shoal by coming close slowly enough. Its best is kept in the nest, shown there as lit stones, and the shoal raids no more in that dive
s = await ev(() => { const g = window.__game, T = window.T, out = {}, kept = JSON.stringify(g.nest);
  Object.assign(g.nest, { squid: null }); g.startRun(4242); g.run.safe = 1e9; let b = g.bloom, N = g.world.react.nest; g.sim(0.3, T.none());
  out.before = { grade: b.debug.mark.userData.grade, lit: b.debug.mark.children.filter((c) => c.userData.lit).length, stones: b.debug.mark.children.length };
  const P = b.plan, L = b.squid[0], o = b.debug.off, dx = L.pos.x - P.x, dz = L.pos.z - P.z, d = Math.hypot(dx, dz);
  T.put(L.pos.x + dx / d * 14 + o.x, L.pos.y, L.pos.z + dz / d * 14 + o.z, Math.atan2(-dx, -dz)); g.sim(0.2, T.none()); g.run.safe = 0; g.run.hush = 0; let t = 0, turned = 0;
  for (; t < 70 && !b.state.settled; t += 0.1) { const tx = L.pos.x + o.x - g.rig.pos.x, tz = L.pos.z + o.z - g.rig.pos.z, td = Math.hypot(tx, tz), wary = b.squid.some((q) => q.fright > 0.12);
    g.sim(0.1, !wary && td > 2.6 ? { ...T.none(), dir: { x: tx / td, y: 0, z: tz / td }, gentle: true, amount: 0, vertical: Math.max(-1, Math.min(1, L.pos.y - g.rig.pos.y)) } : T.none()); turned = Math.max(turned, b.debug.tryNow.turned || 0); }
  out.won = { settled: b.state.settled, run: g.run.settled, saved: JSON.parse(localStorage.getItem('oarfish.nest')).squid, mark: b.debug.mark.userData.grade, lit: b.debug.mark.children.filter((c) => c.userData.lit).length, turned };
  b.debug.shoal.t = 0; g.sim(15, T.none()); out.tame = { shoal: b.debug.shoal.mode, segs: g.run.segs };
  // a worse try, in a later dive, does not take the best away; the nest shows it from the start of every dive
  g.startRun(4242); b = g.bloom; out.next = { grade: b.debug.mark.userData.grade, lit: b.debug.mark.children.filter((c) => c.userData.lit).length, inNest: g.world.react.nest.group.children.includes(b.debug.mark) };
  // rushed: a dash at them is ink, and the try is lost, and nothing is kept for it
  const before = JSON.stringify(g.nest.squid); g.run.safe = 1e9; g.sim(0.3, T.none()); const L2 = b.squid[0], o2 = b.debug.off; T.put(L2.pos.x + o2.x + 4, L2.pos.y, L2.pos.z + o2.z, -Math.PI / 2); g.run.safe = 0; g.run.hush = 0; g.sim(0.3, T.none());
  g.sim(0.5, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, amount: 1, dashNow: true }); out.rushed = { settled: b.state.settled, failed: b.plan.failed || 0, kept: JSON.stringify(g.nest.squid) === before };
  // emptied, the nest forgets it
  document.getElementById('dev-forget').click(); out.forgot = JSON.parse(localStorage.getItem('oarfish.nest')).squid ?? null;
  Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); g.startRun(4242); g.run.safe = 0; return out; });
check('the squid\'s mini-game: a fish that comes close slowly, and waits when they bluff, is let stay beside them (they turn to it one by one); the time and a grade are kept in the nest as a best and shown there as lit stones in every dive after; a settled shoal raids no more that dive; a rushed try is lost and changes nothing; Empty the nest forgets it',
  s.before.grade === 0 && s.before.lit === 0 && s.before.stones === 5 && s.won.settled && s.won.run.grade >= 1 && s.won.saved && s.won.saved.grade === s.won.run.grade && s.won.saved.time === s.won.run.time && s.won.mark === s.won.run.grade && s.won.lit === s.won.run.grade && s.won.turned >= 3
  && s.tame.shoal === 'rest' && s.next.grade === s.won.run.grade && s.next.lit === s.won.run.grade && s.next.inNest && !s.rushed.settled && s.rushed.kept && s.forgot === null, JSON.stringify(s));

// the moon jellies are one drawing (bloom.js, jellyCrowd in jelly.js): George saw them change from a flat far version to the whole animal as the fish came
// near. Now every bell is the whole animal at every distance, all of them in one InstancedMesh with one geometry and one material; nothing about a bell is
// chosen by how near it is. (Its shadow is a disc drawn only into the sun's shadow map, never to the screen.)
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); const b = g.bloom, m = b.debug.jellies, P = b.plan, drawn = [], rigged = [];
  g.scene.traverse((o) => { if (o.isMesh && o.visible && (o.count ?? 1) > 0 && /^crowd-moon/.test(o.name)) drawn.push(o.name); if (o.name === 'jelly-moon') rigged.push(o); });
  return { drawn, rigged: rigged.length, instanced: !!m.isInstancedMesh, count: m.count, bells: P.bells.length, oneMaterial: !Array.isArray(m.material) && !!m.material.isMaterial, groups: m.geometry.groups.length,
    whole: ['flex', 'veil', 'drift', 'iBeat'].every((k) => !!m.geometry.attributes[k]), faces: m.geometry.attributes.position.count / 3, shadow: { count: b.debug.crowd.shade.count, only: !!b.debug.crowd.shade.userData.shadowOnly, casts: b.debug.crowd.shade.castShadow, main: m.castShadow } }; });
check('the bloom\'s moon jellies are drawn by one mesh: every bell an instance of one geometry (the whole animal: bell, rings, arms, fringe) in one material; no single rigged moon jelly is in the water; their shadow disc is never drawn to the screen',
  s.drawn.length === 1 && s.drawn[0] === 'crowd-moon' && s.rigged === 0 && s.instanced && s.count === 70 && s.bells === 70 && s.oneMaterial && s.groups === 0 && s.whole && s.faces > 300 && s.shadow.count === 0 && s.shadow.only && s.shadow.casts && !s.shadow.main, JSON.stringify(s));

// swimming in from 20 m outside the bloom to its middle changes nothing about how any bell is drawn: the same mesh, geometry and material every frame,
// every bell an instance of it at its own size, nothing shown or hidden, no rigged moon jelly put in the water
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); const b = g.bloom, P = b.plan, m = b.debug.jellies, s = g.world.spawn;
  const u = { x: s.x - P.x, z: s.z - P.z }, L = Math.hypot(u.x, u.z); u.x /= L; u.z /= L; const o = b.debug.off;
  T.put(P.x + u.x * (P.R + 20) + o.x, g.world.height(P.x, P.z) + 3.4, P.z + u.z * (P.R + 20) + o.z, Math.atan2(-u.x, -u.z));
  const first = { geo: m.geometry.uuid, mat: m.material.uuid, parent: m.parent }, bad = { swap: 0, hidden: 0, count: 0, rigged: 0, size: 0 }; let frames = 0, nearest = 99, far = 0; const M4 = m.matrixWorld.clone(), sc = [0, 0, 0];
  for (let t = 0; t < 30; t += 0.1) { const o2 = b.debug.off, dx = P.x + o2.x - g.rig.pos.x, dz = P.z + o2.z - g.rig.pos.z, d = Math.hypot(dx, dz); if (d < 1) break;
    g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 1 }); frames++; far = Math.max(far, d);
    if (m.geometry.uuid !== first.geo || m.material.uuid !== first.mat || m.parent !== first.parent) bad.swap++;
    if (!m.visible) bad.hidden++; if (m.count !== P.bells.length) bad.count++;
    let rig = 0; g.scene.traverse((x) => { if (x.name === 'jelly-moon' && x.visible) rig++; }); bad.rigged += rig;
    for (const q of P.bells) { m.getMatrixAt(q.slot, M4); const e = M4.elements; sc[0] = Math.hypot(e[0], e[1], e[2]); if (Math.abs(sc[0] - q.s) > 1e-3) bad.size++; nearest = Math.min(nearest, Math.hypot(q.at.x - g.rig.snout.x, q.at.y - g.rig.snout.y, q.at.z - g.rig.snout.z)); } }
  return { frames, from: +far.toFixed(1), nearest: +nearest.toFixed(2), bad }; });
check('swimming from 20 m outside the bloom to its middle changes nothing about how a moon jelly is drawn: the same one mesh, geometry and material every frame, every bell in it at its own size, nothing hidden or shown, nothing put in or taken out',
  s.frames > 40 && s.from > 30 && s.nearest < 1.5 && Object.values(s.bad).every((v) => v === 0), JSON.stringify(s));

// a picture: one jelly photographed from the same place beside it with the fish 14 m away and with the fish 3 m away is the same drawing
s = await ev(async () => { const g = window.__game, T = window.T, THREE = await import('three'); const W = 240, H = 240, rt = new THREE.WebGLRenderTarget(W, H), eye = new THREE.PerspectiveCamera(40, 1, 0.05, 200);
  const photo = (dist, hide = false) => { g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); const b = g.bloom, P = b.plan;
    // the jelly: at the edge, off to the side of the current (away from the squid and the nettles), with no other bell close by
    const pick = P.bells.map((q, i) => [i, Math.abs((q.x - P.x) * P.cur.z - (q.z - P.z) * P.cur.x) - 3 * P.bells.filter((r) => r !== q && Math.hypot(r.x - q.x, r.z - q.z) < 2.5).length]).sort((a, c) => c[1] - a[1])[0][0], B = P.bells[pick];
    const out = { x: B.x - P.x, z: B.z - P.z }, L = Math.hypot(out.x, out.z); out.x /= L; out.z /= L; const side = { x: out.z, z: -out.x };
    T.put(B.x + side.x * dist, B.y, B.z + side.z * dist, 0); g.sim(0.5, T.none()); // the fish off to one side of it, out of the photograph
    for (const q of P.bells) { q.ox = q.oy = q.oz = 0; q.q = 0.3; q.sway = 2; q.touched = 0; } b.state.t = 40; // the same moment of every stroke
    const at = B.at.clone(); b.update(0, eye); at.copy(B.at); eye.position.set(at.x + out.x * 2.3, at.y - 0.7, at.z + out.z * 2.3); eye.lookAt(at); eye.updateMatrixWorld(); b.update(0, eye); // from just outside, a little below: the water behind it
    // the jellies alone, out of the fog (whatever else swims by, and how far the fog reaches after the checks before this one, are not the question)
    const shown = []; g.scene.traverse((o) => { if (o.visible && !o.isLight && o !== g.scene && o !== b.debug.jellies && !o.isBone) { let p = b.debug.jellies.parent === o; if (!p) { o.visible = false; shown.push(o); } } }); const fog = g.scene.fog; g.scene.fog = null;
    b.debug.jellies.visible = !hide; g.renderer.setRenderTarget(rt); g.renderer.render(g.scene, eye); const px = new Uint8Array(W * H * 4); g.renderer.readRenderTargetPixels(rt, 0, 0, W, H, px); g.renderer.setRenderTarget(null); b.debug.jellies.visible = true;
    for (const o of shown) o.visible = true; g.scene.fog = fog;
    return { px, d: +Math.hypot(B.at.x - g.rig.snout.x, B.at.z - g.rig.snout.z).toFixed(1), pick }; };
  const far = photo(14), near = photo(3), none = photo(3, true), diff = (a, c) => { let n = 0; for (let i = 0; i < a.length; i += 4) if (Math.max(Math.abs(a[i] - c[i]), Math.abs(a[i + 1] - c[i + 1]), Math.abs(a[i + 2] - c[i + 2])) > 20) n++; return n / (a.length / 4); };
  rt.dispose(); g.startRun(4242); return { far: far.d, near: near.d, same: far.pick === near.pick, changed: +diff(far.px, near.px).toFixed(4), jelly: +diff(near.px, none.px).toFixed(3) }; });
check('one moon jelly photographed from the same place beside it, with the fish 14 m off and 3 m off, is the same drawing (and there is a jelly in the photograph; the jellies are photographed alone, out of the fog)',
  s.same && s.far > 12 && s.near < 4.5 && s.changed < 0.01 && s.jelly > 0.05, JSON.stringify(s));

// ---- the quiet side (quiet.js, world.quiet): three places and a colonnade, built for the creatures to come; nothing lives there yet
// the Go to buttons put the fish outside each place's arch, facing in, from any band; and from there it swims in through the arch (for the kelp forest,
// on down the main lane to the clearing at the far end) with nothing stopping it
s = await ev(() => { const g = window.__game, out = [], Q = (n) => g.world.quiet[n];
  for (const [name, from] of [['sandflat', 0], ['reef', 2], ['kelpwood', 0]]) { g.startRun(4242); if (from) g.enterFloor(from, false); g.setPaused(true); document.getElementById(`dev-${name}`).click();
    const q = Q(name), gt = q.gate, h = g.rig.joints[0], d = Math.hypot(h.x - gt.x, h.z - gt.z), facing = Math.cos(g.rig.yaw - (gt.yaw + Math.PI));
    const route = name === 'kelpwood' ? [[gt.x, gt.z], ...q.lanes[0].points.slice(1), [q.clearing.x, q.clearing.z]] : [[gt.x, gt.z], [q.x, q.z]];
    let leg = 0, threaded = 9, t = 0; g.run.safe = 1e9;
    for (; t < 40 && leg < route.length; t += 0.1) { const p = g.rig.joints[0], [tx, tz] = route[leg], dx = tx - p.x, dz = tz - p.z, dd = Math.hypot(dx, dz);
      threaded = Math.min(threaded, Math.hypot(p.x - gt.x, p.z - gt.z)); if (dd < (leg === route.length - 1 ? (name === 'kelpwood' ? q.clearing.r * 0.6 : q.R * 0.35) : 2.2)) { leg++; continue; }
      g.sim(0.1, { dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }); }
    out.push({ name, floor: g.run.floor, paused: g.paused, d: +d.toFixed(1), facing: +facing.toFixed(2), arrived: leg >= route.length, t: +t.toFixed(1), threaded: +threaded.toFixed(2) }); }
  g.startRun(4242); return out; });
check('the three Go to buttons (sand flat, reef head, kelp forest) put the fish in the first band, outside the place\'s arch, facing in through it, and from there it swims through the arch into the place (and down the kelp forest\'s main lane to its clearing) without being stopped',
  s.every((o) => o.floor === 0 && !o.paused && o.d < 9 && o.facing > 0.95 && o.arrived && o.threaded < 1.6 && o.t < 35), JSON.stringify(s));
// the layout, in Node over many worlds: each place and anchor inside the square, out of the rift, off the Keeper's ground, out of the bloom, off every swarm's home;
// no overlaps; the arches threadable; the lanes clear; twelve or more spots for coral; the colonnade spaced; and everything the band had before where it was
{ const { quietAudit } = await import('./quiet_fn.mjs'); const { fail, why, stats } = await quietAudit({ worlds: 40 });
  const bad = Object.entries(fail).filter(([, v]) => v.length);
  check('the quiet side, in 80 worlds (40 seeds, with and without the nursery): every place and named spot is inside the square, out of the rift, off the Keeper\'s ground, out of the bloom and off every swarm\'s home; no place overlaps another or anything claimed before it; each arch can be threaded and each kelp lane swum end to end; the reef has at least twelve spots for coral, in order; the colonnade is at most forty columns, 10 to 32 m apart; and, in the worlds without the nursery, the swarms, puzzles, fragments, mural, jars, pilot fish, chimes, bloom, shells and every earlier claim are where they were (5428c39; the nursery\'s way has turned since)',
    !bad.length && Math.max(...stats.columns) <= 40, bad.length ? why.join(' | ') : `columns ${Math.min(...stats.columns)} to ${Math.max(...stats.columns)}`); }

// a fish rising beside a column and over its flat top: the body follows the head's path, so the head lifted onto the top at once (up to 0.67 m) lurched
// the whole body, and the wave, sideways to a path going straight up the column's side, flipped from frame to frame. No joint may jump (tools/probe_tail.mjs)
s = await page.evaluate(() => { const g = window.__game, W = g.world, out = []; g.startRun(4242); g.run.safe = 1e9;
  const tall = W.solids.filter((c) => c.top !== undefined && c.r > 0.7 && c.r < 0.9 && c.top - W.height(c.x, c.z) > 3), c = tall.find((c) => W.solids.every((d) => d === c || Math.hypot(d.x - c.x, d.z - c.z) > 6));
  for (const [speed, below] of [['swim', 1.5], ['swim', 3], ['sprint', 1.5], ['sprint', 3]]) {
    g.run.segs = 18; g.buildFish(18); const yaw = 0.5 + Math.PI, rig = g.rig; rig.reset(rig.pos.clone().set(c.x + Math.sin(0.5) * 2.6, c.top - below, c.z + Math.cos(0.5) * 2.6), yaw);
    const inp = { dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, amount: 1, vertical: 1, sprint: speed === 'sprint', gentle: false, coil: 0, tight: false, bite: false };
    let a = null, b = null, worst = 0, over = false;
    for (let t = 0; t < 5; t += 1 / 60) { if (rig.pos.y > c.top + 1.2) inp.vertical = 0; g.sim(1 / 60, inp); const J = rig.joints.map((j) => j.clone());
      if (a) for (let k = 1; k < J.length; k++) worst = Math.max(worst, J[k].clone().sub(b[k]).sub(b[k]).add(a[k]).length()); a = b || J; b = J; if (J[J.length - 1].y > c.top) over = true; }
    out.push({ speed, below, over, worst: +worst.toFixed(3) }); }
  g.startRun(4242); return out; });
check('a fish rising beside a column and over its top: the tail goes over with it, and no joint jumps (most a joint\'s step changes in a frame under 0.3 m; it was 0.66)', s.every((o) => o.over && o.worst < 0.3), JSON.stringify(s));
// ---- the reef head's life (reef.js): its station mends and does not feed, its trumpetfish ride and take, its coral is a record of mural goals
s = await ev(() => { const g = window.__game, T = window.T, R = g.REEF, out = {}, still = { ...T.none(), amount: 0 };
  const fresh = () => { g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); return g.reef; };
  const over = (r) => { const o = r.debug.off, st = r.debug.st, L = g.rig.length, v = Math.min(2.8, Math.max(1.45, 1.45 + 0.25 * (L - 3))); T.aroundPoint(st.x + o.x, st.top + 1.2, st.z + o.z, 0); T.coil((L + 0.8) / v); }; // the whole body curled inside the ring
  const hold = (r, secs) => { for (let t = 0; t < secs; t += 0.1) g.sim(0.1, still); };
  // whole: nothing to mend, no ring, nothing given
  let r = fresh(); over(r); hold(r, 9); out.whole = { segs: g.run.segs, ring: r.debug.ring.visible, k: r.debug.st.k, uses: r.debug.st.uses };
  // two lost: held still it mends one in its time, the ring filling; then it rests; then the second; then it is spent and gives no more
  r = fresh(); g.run.longest = 12; g.run.segs = 10; g.buildFish(10); over(r); let t = 0, ring = false, half = 0;
  while (r.debug.st.uses === R.station.uses && t < 12) { g.sim(0.1, still); t += 0.1; ring ||= r.debug.ring.visible; if (Math.abs(t - 3.5) < 0.05) half = r.debug.st.k; }
  out.first = { t: +t.toFixed(1), segs: g.run.segs, ring, half: +half.toFixed(2), uses: r.debug.st.uses };
  hold(r, 6); out.resting = { segs: g.run.segs, k: r.debug.st.k };
  r.debug.st.rest = 0; over(r); hold(r, 8); out.second = { segs: g.run.segs, uses: r.debug.st.uses };
  g.run.segs = 9; g.buildFish(9); r.debug.st.rest = 0; over(r); hold(r, 9); out.spent = { segs: g.run.segs, ring: r.debug.ring.visible, cleaned: g.run.cleaned };
  // a station that is left gives nothing
  r = fresh(); g.run.longest = 12; g.run.segs = 10; g.buildFish(10); over(r); hold(r, 3); const k1 = r.debug.st.k; T.put(r.debug.st.x + r.debug.off.x + 25, 3, r.debug.st.z + r.debug.off.z, 0); hold(r, 2); out.left = { k1: +k1.toFixed(2), k: r.debug.st.k, segs: g.run.segs };
  out.deep = []; for (let f = 1; f < 5; f++) { g.enterFloor(f, false); out.deep.push(!!g.reef?.debug.st); }
  g.startRun(4242); g.run.safe = 0; return out; });
check('the reef head has a cleaning station that mends and does not feed: a whole fish held still over it is given nothing and sees no ring; a fish two short of its longest is mended one segment in the station’s time, the ring filling, then it rests, then mends the second, and then it is spent; left half done it gives nothing; no deeper band has it',
  s.whole.segs === 10 && !s.whole.ring && s.whole.k === 0 && s.whole.uses === 2 && s.first.segs === 11 && s.first.ring && s.first.half > 0.3 && s.first.half < 0.7 && s.first.t > 6 && s.first.t < 8 && s.first.uses === 1
  && s.resting.segs === 11 && s.resting.k === 0 && s.second.segs === 12 && s.second.uses === 0 && s.spent.segs === 9 && !s.spent.ring && s.spent.cleaned === 2 && s.left.k1 > 0.2 && s.left.k === 0 && s.left.segs === 10 && s.deep.every((x) => !x), JSON.stringify(s));

// every station, the reef's and the deeper bands': the whole body has to be inside the ring. The head alone does nothing; half in does nothing, and the ring is drawn
// only as far round as the share of the body in it, with the parts outside marked; curled up inside, a starting body is mended, and so is the longest body there can be
s = await ev(() => { const g = window.__game, T = window.T, C = g.CLEAN, out = {}, still = { ...T.none(), amount: 0 };
  const at = (band) => { g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9; for (const b of g.foes.biters) b.alive = false; g.sim(0.2, T.none());
    if (band) { const st = g.world.react.stations[0]; return { st, x: st.x, z: st.z, top: st.top, k: () => st.k, share: () => st.whole.share, R: () => st.whole.reach, ring: () => st.inside, marks: () => st.marks.points, uses: () => st.uses }; }
    const r = g.reef, st = r.debug.st, o = r.debug.off; return { st, x: st.x + o.x, z: st.z + o.z, top: st.top, k: () => st.k, share: () => st.share, R: () => st.reach, ring: () => r.debug.inside, marks: () => r.debug.marks.points, uses: () => st.uses }; };
  const size = (segs) => { g.run.longest = Math.max(segs + 2, g.run.longest); g.run.segs = segs; g.buildFish(segs); g.sim(0.1, T.none()); };
  const curl = (S) => { const L = g.rig.length, v = Math.min(2.8, Math.max(1.45, 1.45 + 0.25 * (L - 3))); T.aroundPoint(S.x, S.top + 1.2, S.z, 0); T.coil((L + 0.8) / v); };
  for (const [name, band] of [['reef', 0], ['deep', 2]]) { const o = out[name] = {};
    // the head alone in the middle, the body trailing out
    let S = at(band); size(10); T.put(S.x, S.top + 1.2, S.z - S.R() + 0.4, 0); g.sim(0.3, still); const share0 = +S.share().toFixed(2); g.sim(4, still); o.head = { k: S.k(), share: share0, uses: S.uses() };
    // half in: drawn half round, the rest marked
    S = at(band); size(10); T.put(S.x, S.top + 1.2, S.z - S.R() + 0.5 * g.rig.length + 0.2, 0); g.sim(0.3, still);
    const ring = S.ring(), drawn = ring.geometry.drawRange.count; o.half = { share: +S.share().toFixed(2), drawn, visible: ring.visible }; g.sim(3, still); o.half.k = S.k();
    const mk = S.marks(); o.half.marks = mk.visible ? mk.geometry.drawRange.count : 0;
    // curled up inside, at the starting length and the longest: mended, within the station's time and a little more
    for (const segs of [10, 26]) { S = at(band); size(segs); const before = g.run.segs, L = +g.rig.length.toFixed(1); curl(S); let t = 0, all = 1;
      while (S.uses() === C.uses && t < 12) { g.sim(0.1, still); t += 0.1; all = Math.min(all, S.k() > 0.05 ? S.share() : 1); }
      o['curl' + segs] = { L, R: +S.R().toFixed(2), t: +t.toFixed(1), done: S.uses() < C.uses, gained: g.run.segs - before, kept: all }; } } // (the longest is full grown: its mending goes to the crest, or nowhere at the reef)
  g.startRun(4242); g.run.safe = 0; return out; });
check('at every cleaning station, the reef head’s and the deeper bands’, the whole body has to be inside the ring: the head alone does nothing; half in does nothing, the ring drawn only about half round and the parts outside marked; curled up inside and resting, a starting body is mended in the station’s time, and the longest body there can be has the work done too (its ring a little wider, far less than the body is longer)',
  ['reef', 'deep'].every((n) => { const o = s[n]; return o.head.k === 0 && o.head.share < 0.5 && o.head.uses === 2 && o.half.visible && o.half.share > 0.3 && o.half.share < 0.8 && o.half.drawn > 12 && o.half.drawn < 42 && o.half.k === 0
    && o.half.marks >= 3 && o.curl10.gained === 1 && o.curl10.done && o.curl10.t < 9 && o.curl26.done && o.curl26.t < 9.5 && o.curl26.R - o.curl10.R < (o.curl26.L - o.curl10.L) * 0.4; }), JSON.stringify(s));

s = await ev(() => { const g = window.__game, T = window.T, R = g.REEF.trumpet, out = {};
  const fresh = () => { g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); return g.reef; };
  // swim by one of them, a little to one side of it, at the ordinary pace
  const pass = (r, f, aside = 1.6, extra = {}) => { const o = r.debug.off, a = f.homeYaw, sx = Math.sin(a), sz = Math.cos(a); T.put(f.home.x + o.x - sx * 5 + sz * aside, f.home.y, f.home.z + o.z - sz * 5 - sx * aside, a);
    for (let t = 0; t < 3; t += 0.1) g.sim(0.1, { ...T.none(), dir: { x: sx, y: 0, z: sz }, ...extra }); };
  const ride = (r) => { for (let t = 0; t < 6 && r.rider && r.rider.do !== 'ride'; t += 0.1) g.sim(0.1, { ...T.none(), dir: { x: Math.sin(g.rig.yaw), y: 0, z: Math.cos(g.rig.yaw) } }); };
  let r = fresh(); out.n = r.fish.length; out.hanging = r.fish.every((f) => f.do === 'hang' && f.pitch > 0.8);
  // held still beside one: nothing comes
  { const f = r.fish[0], o = r.debug.off; T.put(f.home.x + o.x + 1.2, f.home.y, f.home.z + o.z, 0); g.sim(4, { ...T.none(), amount: 0 }); out.still = r.rider ? r.rider.do : null; }
  // swum by: one peels off, comes after the body and lies along its flank, yellow; only one at a time
  r = fresh(); pass(r, r.fish[0]); out.joined = r.rider ? r.rider.do : null; ride(r); const f = r.rider;
  g.sim(1, { ...T.none(), dir: { x: Math.sin(g.rig.yaw), y: 0, z: Math.cos(g.rig.yaw) } });
  out.ride = f ? { do: f.do, phase: +f.a.rig.pose.phase.toFixed(2), gap: +Math.min(...g.rig.joints.map((j) => Math.hypot(j.x - f.pos.x - r.debug.off.x, j.z - f.pos.z - r.debug.off.z))).toFixed(2), riders: r.fish.filter((x) => x.do === 'ride' || x.do === 'join').length } : null;
  // carried to a small swarm and a loop closed on it: it strikes once, a flash, and the catch is one fish short
  const sc = g.world.schools.find((x) => x.tier === 's' && !x.kind && !x.bloom && x.left > 0), n = sc.left, caught0 = g.run.caught, cl = (g.rig.length + 0.8) / (Math.PI * 2);
  g.sim(0.05, T.none()); g.rig.reset(g.rig.pos.clone().set(sc.x - cl, sc.y, sc.z), 0); g.snap(); const o = r.debug.off; f.pos.set(g.rig.joints[4].x - o.x, g.rig.joints[4].y, g.rig.joints[4].z - o.z);
  let t = 0, flash = false, struckAt = -1; while (sc.left > 0 && t < 10) { g.sim(0.05, { ...T.none(), coil: 1 }); t += 0.05; flash ||= r.debug.flash.visible; if (struckAt < 0 && r.state.strikes) struckAt = +sc.progress.toFixed(2); }
  g.sim(2.5, T.none()); out.strike = { n, took: r.state.took, strikes: r.state.strikes, flash, left: sc.left, ate: g.run.caught - caught0, still: f.do, struckAt };
  // a dash shakes it off: flung aside, it goes home to its rod in its own colours, and none rides again for a while
  ride(r); g.sim(1 / 60, { ...T.none(), dir: { x: Math.sin(g.rig.yaw), y: 0, z: Math.cos(g.rig.yaw) }, dash: true, dashNow: true }); g.sim(0.5, T.none());
  out.dash = { rider: r.rider ? r.rider.do : null, it: f.do, shaken: r.state.shaken }; g.sim(3, T.none()); out.dash.phase = +f.a.rig.pose.phase.toFixed(2);
  pass(r, r.fish[1]); out.again = r.rider ? r.rider.do : null;
  // a coil round nothing shakes it off too; a fish that sprints straight on past is not caught up
  r = fresh(); pass(r, r.fish[0]); ride(r); g.sim(2.5, { ...T.none(), coil: 1 }); out.coil = { rider: r.rider ? r.rider.do : null, shaken: r.state.shaken };
  r = fresh(); pass(r, r.fish[0], 1.6, { sprint: true }); for (let i = 0; i < 60 && r.rider; i++) g.sim(0.1, { ...T.none(), dir: { x: Math.sin(g.rig.yaw), y: 0, z: Math.cos(g.rig.yaw) }, sprint: true }); out.outswum = { joined: r.state.joined, rider: r.rider ? r.rider.do : null, home: r.fish[0].do };
  g.startRun(4242); g.run.safe = 0; return out; });
check('trumpetfish hang head down by the reef’s sea rods; one swum by close peels off and lies yellow along the flank, one at a time; a fish held still draws none; a loop closed on a swarm with it aboard has it strike once, with a flash, and the catch is one fish short; a dash shakes it off and it goes home in its own colours, and none rides again for a while; a coil round nothing shakes it too, and a sprint outswims it',
  s.n >= 2 && s.n <= 3 && s.hanging && s.still === null && !!s.joined && s.ride && s.ride.do === 'ride' && s.ride.phase > 0.8 && s.ride.gap < 1 && s.ride.riders === 1
  && s.strike.took === 1 && s.strike.strikes === 1 && s.strike.flash && s.strike.left === 0 && s.strike.ate === s.strike.n - 1 && s.strike.struckAt >= 0.5 && s.strike.still === 'ride'
  && s.dash.rider === null && (s.dash.it === 'flung' || s.dash.it === 'home') && s.dash.shaken === 1 && s.dash.phase < 0.2 && s.again === null && s.coil.rider === null && s.coil.shaken === 1 && s.outswum.rider === null, JSON.stringify(s));

s = await ev(() => { const g = window.__game, T = window.T, out = {}, K = g.REEF.coral;
  const fresh = () => { g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); return g.reef; };
  const visit = (r, secs = 6) => { const o = r.debug.off; T.put(r.plan.x + o.x, g.world.height(r.plan.x + o.x, r.plan.z + o.z) + 2, r.plan.z + o.z, 0); for (let t = 0; t < secs; t += 0.1) g.sim(0.1, { ...T.none(), amount: 0 }); };
  const shown = (r) => r.debug.pieces.filter((p) => r.debug.grownBy(p) > 0.99).length;
  Object.assign(g.nest, { reef: null }); let r = fresh(); out.none = r.debug.pieces.length;
  // a goal of the mural won: one coral is owed; it is not there in this dive, the same goal again owes nothing more
  out.won = g.world.react.earn('cache'); out.twice = g.world.react.earn('cache'); out.kept = JSON.parse(localStorage.getItem('oarfish.nest')).reef; out.thisDive = r.debug.pieces.length;
  // the next dive: it is there, and grows in when the fish comes to the reef; the dive after, it stands from the first
  r = fresh(); out.next = { pieces: r.debug.pieces.length, before: shown(r) }; visit(r, 1.5); out.next.growing = +r.debug.grownBy(r.debug.pieces[0]).toFixed(2); visit(r, 5); out.next.after = shown(r); out.next.seen = g.nest.reef.seen;
  r = fresh(); out.later = shown(r);
  // a goal won in another band counts too, and the spots fill in order and stop when they are full
  g.enterFloor(2, false); g.world.react.earn('offer'); r = fresh(); out.two = { coral: new Set(r.debug.pieces.map((p) => p.spot)).size, spots: [...new Set(r.debug.pieces.map((p) => p.spot))].join() };
  Object.assign(g.nest, { reef: { grown: 40, seen: 40 } }); r = fresh(); out.full = { coral: new Set(r.debug.pieces.map((p) => p.spot)).size, spots: r.plan.grow.length, draws: Object.keys(r.debug.meshes).length };
  // Empty the nest forgets it
  document.getElementById('dev-forget').click(); r = fresh(); out.emptied = { pieces: r.debug.pieces.length, kept: JSON.parse(localStorage.getItem('oarfish.nest')).reef ?? null };
  g.startRun(4242); g.run.safe = 0; return out; });
check('the reef grows from dive to dive: a goal of a mural won (in any band) owes one coral, kept with the nest; it is not there in the dive it was won in, grows in when the fish comes to the reef in the next, and stands from the first in the one after; the spots fill in order and stop when they are full, drawn as one instanced piece a kind; Empty the nest takes them away',
  s.none === 0 && s.won === true && s.twice === false && s.kept && s.kept.grown === 1 && s.thisDive === 0 && s.next.pieces >= 1 && s.next.before === 0 && s.next.growing > 0.05 && s.next.growing < 0.95 && s.next.after === s.next.pieces && s.next.seen === 1
  && s.later === s.next.pieces && s.two.coral === 2 && s.two.spots === '0,1' && s.full.coral === s.full.spots && s.full.draws === 5 && s.emptied.pieces === 0 && s.emptied.kept === null, JSON.stringify(s));
// ---- the sand flat's life (sandflat.js): four creatures, each with one rule from the real animal, each paying in something other than fish. A scripted fish
// plays each. window.__sand is what lives there; it is made when the band's world has a sand flat and the fish is in it
await ev(() => { window.SF = {
  fresh: () => window.__game.startRun(4242),
  // a straight swim from `from` metres out on one side of (x, z) to as far out on the other, at `amount` (0: the slowest swim, 1.5 m/s; 1: a plain swim, 3.3)
  across: (x, z, a, from, amount, more = {}) => { const g = window.__game, T = window.T, px = x + Math.sin(a) * from, pz = z + Math.cos(a) * from; T.put(px, g.world.height(px, pz) + 1.6, pz, a + Math.PI); g.sim(0.3, T.none());
    let t = 0; for (; t < 40; t += 0.1) { g.sim(0.1, { ...T.none(), dir: { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, amount, ...more }); const h = g.rig.snout; if ((h.x - x) * Math.sin(a) + (h.z - z) * Math.cos(a) < -from) break; } return t; },
}; });
s = await ev(() => { const g = window.__game, T = window.T, out = {}, kept = JSON.stringify(g.nest); g.nest.sandflat = null;
  SF.fresh(); g.run.safe = 1e9; g.sim(0.2, T.none()); let sd = window.__sand; const q = g.world.quiet.sandflat, M = q.meadow, a = Math.atan2(-q.fx, -q.fz) + 0.3;
  out.made = { flat: !!sd, eels: sd.debug.allEels.length, patches: sd.debug.patches.length, inRim: sd.debug.allEels.every((e) => Math.hypot(e.x - M.x, e.z - M.z) < M.r - 0.3) };
  // careless: a plain swim straight across
  g.run.safe = 0; g.run.hush = 0; SF.across(M.x, M.z, a, M.r + 4, 1); out.careless = { ...sd.state.eels.last, near: +sd.state.eels.near.toFixed(2) };
  // careful: the slowest swim along the same line; the eels nearest sink part way (the field shows the body) and none goes all the way down
  let least = 1; const watch = () => { for (const e of sd.debug.allEels) least = Math.min(least, e.want); };
  { const px = M.x + Math.sin(a) * (M.r + 4), pz = M.z + Math.cos(a) * (M.r + 4); T.put(px, g.world.height(px, pz) + 1.6, pz, a + Math.PI); g.sim(0.3, T.none());
    for (let t = 0; t < 40; t += 0.1) { g.sim(0.1, { ...T.none(), dir: { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, amount: 0 }); watch(); const h = g.rig.snout; if ((h.x - M.x) * Math.sin(a) + (h.z - M.z) * Math.cos(a) < -(M.r + 4)) break; } }
  out.careful = { ...sd.state.eels.last, least: +least.toFixed(2), near: +sd.state.eels.near.toFixed(2), saved: JSON.parse(localStorage.getItem('oarfish.nest')).sandflat?.eels, mark: sd.debug.mark?.userData.sandflat };
  // a worse crossing after it does not take the best away; a dash makes the eels' distance huge
  SF.across(M.x, M.z, a + 1.2, M.r + 4, 1); out.after = { grade: sd.state.eels.last.grade, best: sd.state.eels.best };
  T.put(M.x, g.world.height(M.x, M.z) + 1.6, M.z, a); g.sim(0.05, { ...T.none(), dir: { x: 1, y: 0, z: 0 }, dashNow: true }); out.dash = +sd.state.eels.near.toFixed(1);
  SF.fresh(); g.sim(0.2, T.none()); out.next = window.__sand.debug.mark?.userData.sandflat;
  Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); SF.fresh(); return out; });
check('the garden eels fill the cistern rim (thirteen colonies, some holes empty); a crossing at a plain swim sends the eels by the body down (graded low), one at the slowest swim leaves every eel it passed up (graded three) though the nearest sink part way; the best is kept in the nest and shown there as three eels standing, in the dive after too; a worse crossing does not take it away; a dash makes them go down from far off',
  s.made.flat && s.made.eels > 150 && s.made.eels < 240 && s.made.patches === 13 && s.made.inRim && s.careless.across && s.careless.passed >= 12 && s.careless.down >= 10 && s.careless.grade <= 1 && s.careless.near > 1.8
  && s.careful.across && s.careful.passed >= 12 && s.careful.down === 0 && s.careful.grade === 3 && s.careful.least < 0.6 && s.careful.near < 1.0 && s.careful.saved?.grade === 3 && s.careful.mark?.grade === 3
  && s.after.grade < 3 && s.after.best.grade === 3 && s.dash > 6 && s.next?.grade === 3, JSON.stringify(s));

// the hermit crabs' market, paid in discs (discs.js): the body over the table, the fish let be, and the price in discs flies off it; the crabs' own
// stock shell goes down the line and the smallest's old shell is the player's to take. The player's own shells and length are not touched. With too
// few discs nothing is taken and the empty rings on the table blink; with enough, the next shell can be bought, and the next. A fast body sends the
// waiting crabs in; a slow one near by brings them out
s = await ev(() => { const g = window.__game, T = window.T, out = {};
  SF.fresh(); g.discs.debug.loose.length = 0; g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.giveShell('fan'); g.sim(0.2, T.none()); const sd = window.__sand, C = sd.debug.crabs, tb = sd.debug.table, f = sd.debug.foot, m = sd.state.market;
  const kinds = () => C.map((c) => c.a.rig.worn.kind), before = kinds(); out.before = { kinds: before, sizes: C.map((c) => +c.k.toFixed(2)), game: before.every((k) => !!g.SHELLS[k]) };
  { const yaw = Math.atan2(f.x - tb.x, f.z - tb.z) + Math.PI / 2, px = f.x - Math.sin(yaw) * 3.5 + Math.sin(yaw - Math.PI / 2) * 2.5, pz = f.z - Math.cos(yaw) * 3.5 + Math.cos(yaw - Math.PI / 2) * 2.5; T.put(px, g.world.height(px, pz) + 1.6, pz, yaw); g.sim(3, T.none());
    let prize = null; g.scene.traverse((o) => { if (o.isSprite && o.parent?.name === 'sandflat' && o.material.opacity > 0.2 && o.material.color.getHexString() === g.SHELLS[before[3]].colour.slice(1).toLowerCase()) prize = o; }); out.prize = !!prize;
    out.calm = C.map((c) => +c.a.rig.pose.in.toFixed(2)); }
  { const px = f.x + 6, pz = f.z; T.put(px, g.world.height(px, pz) + 1.6, pz, -Math.PI / 2); g.run.safe = 0; g.run.hush = 0; let most = 0; for (let t = 0; t < 3; t += 0.1) { g.sim(0.1, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, amount: 1 }); most = Math.max(most, ...C.map((c) => c.a.rig.pose.in)); } out.rushed = +most.toFixed(2); g.sim(2, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, amount: 1 }); out.rushedKept = g.run.shells.length === 2 && m.trades === 0 && !m.busy; g.run.safe = 1e9; g.sim(4, T.none()); }
  const away = () => { T.put(tb.x + 30, g.world.height(tb.x + 30, tb.z) + 1.6, tb.z, 0); g.sim(0.1, T.none()); };
  const lie = () => { const yaw = Math.atan2(f.x - tb.x, f.z - tb.z) + Math.PI / 2; T.put(tb.x + Math.sin(yaw) * 6, g.world.height(tb.x, tb.z) + 1.6, tb.z + Math.cos(yaw) * 6, yaw); g.sim(0.05, T.none());
    const j = g.rig.joints[8]; T.put(g.rig.pos.x + tb.x - j.x, g.rig.pos.y, g.rig.pos.z + tb.z - j.z, yaw); }; // the middle of the body over the table
  const setTo = (n) => { g.discs.debug.coat.length = 0; g.discs.give(n, 'copper'); };
  // too few: nothing taken, the board shows the price and what is carried, the empty rings blink
  setTo(5); away(); g.sim(0.3, T.none()); const B = sd.debug.board; out.board = { price: B.state.price, have: B.state.have, can: B.state.can, slots: B.slots };
  lie(); let t = 0; for (; t < 3 && !m.refused; t += 0.1) g.sim(0.1, T.none()); out.poor = { refused: m.refused, at: +t.toFixed(1), trades: m.trades, busy: !!m.busy, discs: g.discs.count, blink: B.state.blink > 0, shells: g.run.shells.length };
  away(); g.sim(2.6, T.none());
  setTo(200); g.sim(0.2, T.none()); out.rich = { can: B.state.can, have: B.state.have };
  const buy = () => { const had = { shells: JSON.stringify(g.run.shells), discs: g.discs.count, segs: g.run.segs }, stock = sd.debug.stock?.kind; lie(); let t = 0; for (; t < 3 && m.busy == null; t += 0.1) g.sim(0.1, T.none()); const set = t, paid = had.discs - g.discs.count, mid = { shells: JSON.stringify(g.run.shells) === had.shells };
    for (t = 0; t < 25 && m.busy; t += 0.1) g.sim(0.1, T.none()); return { set: +set.toFixed(1), paid, stock, kept: mid.shells && JSON.stringify(g.run.shells) === had.shells, segs: g.run.segs === had.segs, done: +t.toFixed(1), kinds: kinds(), last: m.last }; };
  const takeUp = (L) => { T.put(L.x, g.world.height(L.x, L.z) + 1.4, L.z, 0); g.sim(0.05, T.none()); T.put(2 * L.x - g.rig.snout.x, g.rig.pos.y, 2 * L.z - g.rig.snout.z, 0); g.sim(0.6, T.none()); };
  out.one = buy(); { const got = out.one.last?.got; takeUp(out.one.last); out.one.took = g.run.shells.some((x) => x.type === got); out.one.shells = g.run.shells.length; }
  away(); out.two = buy(); takeUp(out.two.last); out.two.shells = g.run.shells.length;
  away(); out.three = buy(); out.left = g.discs.count;
  SF.fresh(); return out; });
{ const o = s.one, b = s.before.kinds, P = await ev(() => window.__game.DISCS.price);
  check('the hermit crabs\' market sells for discs: four crabs of rising size wait at a table, each in one of the game\'s shells, the smallest\'s glowing faintly; a fast body sends them in, a slow one brings them out; the price is laid on the table as rings filled with the discs carried; with too few nothing is taken, the shells stay and the empty rings blink',
    s.before.game && new Set(b).size === 4 && s.before.sizes.every((k, i, A) => !i || k < A[i - 1]) && s.prize && s.calm.every((v) => v < 0.3) && s.rushed > 0.8 && s.rushedKept
    && s.board.price === P[0] && s.board.have === 5 && !s.board.can && s.board.slots >= P[2] && s.poor.refused === 1 && s.poor.trades === 0 && !s.poor.busy && s.poor.discs === 5 && s.poor.blink && s.poor.shells === 2 && s.rich.can, JSON.stringify(s));
  check('a purchase takes the price in discs and gives a shell: the crabs\' stock shell goes down the line, each crab moves up, the smallest\'s old shell lies for the head to take; the player\'s own shells and length are untouched; while discs last the next shell can be bought, and the next, each at its own price',
    o.paid === P[0] && o.kept && o.segs && o.set < 2 && o.done < 20 && o.kinds.join() === [o.stock, ...b.slice(0, 3)].join() && o.last.got === b[3] && o.took && o.shells === 3
    && s.two.paid === P[1] && s.two.kept && s.two.segs && s.two.last.got === b[2] && s.two.shells === 4 && s.three.paid === P[2] && s.three.kept && s.three.segs && s.left === 200 - P[0] - P[1] - P[2], JSON.stringify(s)); }

// the market as it is played: the fish never stops dead (let go, it glides on about 3.7 m from a plain swim and creeps at 0.22 m/s after), so the trade
// is judged by the body over the table while the player has stopped swimming, not by the fish's speed. Swum in at a plain swim or a sprint and let go
// with the middle of the body over the table's middle, or just past it, it buys, though the glide carries it off the table; held over it with the
// pointer, it buys; swum across without letting go, at the slowest swim, a plain swim or a sprint, through the middle or to one side, it does not
s = await ev(() => { const g = window.__game, T = window.T, out = { go: [], cross: [] };
  const setup = () => { SF.fresh(); g.discs.debug.loose.length = 0; g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.giveShell('fan'); g.giveShell('spire'); g.discs.give(100); g.sim(0.2, T.none()); return window.__sand; };
  const traded = (sd) => sd.state.market.trades + (sd.state.market.busy ? 1 : 0), seg = 8;
  for (const [amount, sprint, x] of [[1, false, 0], [1, false, -0.8], [1, true, 0], [0, false, 0]]) { const sd = setup(), tb = sd.debug.table, yaw = 0.4, d = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    const along = () => { const j = g.rig.joints[seg]; return (tb.x - j.x) * d.x + (tb.z - j.z) * d.z; }; T.put(tb.x - d.x * 24, g.world.height(tb.x, tb.z) + 1.6, tb.z - d.z * 24, yaw); const inp = { ...T.none(), dir: d, amount, sprint };
    for (let t = 0; t < 20 && along() > x; t += 1 / 60) g.sim(1 / 60, inp);
    const j0 = g.rig.joints[seg], at = +Math.hypot(j0.x - tb.x, j0.z - tb.z).toFixed(2); let t = 0; for (; t < 6 && !traded(sd); t += 0.1) g.sim(0.1, T.none()); const j = g.rig.joints[seg];
    out.go.push({ amount, sprint, x, at, traded: traded(sd), t: +t.toFixed(1), kept: g.run.shells.length === 3, paid: 100 - g.discs.count, off: +(Math.hypot(j.x - tb.x, j.z - tb.z) - tb.size).toFixed(2) }); }
  { const sd = setup(), tb = sd.debug.table, d = { x: Math.sin(2.4), y: 0, z: Math.cos(2.4) }; T.put(tb.x - d.x * 10, g.world.height(tb.x, tb.z) + 1.6, tb.z - d.z * 10, 2.4); let t = 0;
    for (; t < 16 && !traded(sd); t += 1 / 30) { const dx = tb.x - g.rig.pos.x, dz = tb.z - g.rig.pos.z, dd = Math.hypot(dx, dz); g.sim(1 / 30, dd > 0.7 ? { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, gentle: true, amount: Math.max(0, Math.min(1, (dd - 0.7) / 5.5)) } : T.none()); }
    out.pointer = { traded: traded(sd), t: +t.toFixed(1) }; }
  for (const [amount, sprint] of [[0, false], [1, false], [1, true]]) for (const off of [0, 0.8]) { const sd = setup(), tb = sd.debug.table, yaw = 0.4, d = { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) };
    const sx = tb.x - d.x * 14 + d.z * off, sz = tb.z - d.z * 14 - d.x * off; T.put(sx, g.world.height(sx, sz) + 1.6, sz, yaw); let near = 99;
    for (let t = 0; t < 12; t += 0.1) { g.sim(0.1, { ...T.none(), dir: d, amount, sprint }); for (const j of g.rig.joints) near = Math.min(near, Math.hypot(j.x - tb.x, j.z - tb.z)); }
    out.cross.push({ amount, sprint, off, near: +near.toFixed(2), traded: traded(sd), discs: g.discs.count }); }
  SF.fresh(); return out; });
check('the hermit crabs\' market reads a fish that stops swimming over the table, though it glides on: let go with the body over the table\'s middle or just past it, from a plain swim, a sprint or the slowest swim, it buys within two seconds while the glide takes the body off the table; eased in and held there with the pointer, it buys; swum across without stopping, at any speed, through the middle or to one side, it keeps its discs; no purchase takes a shell',
  s.go.every((r) => r.at < 1.2 && r.traded === 1 && r.kept && r.paid > 0 && r.t <= 2) && s.go.some((r) => r.off > 0.3) && s.pointer.traded === 1 && s.cross.every((r) => r.near < 1.3 && r.traded === 0 && r.discs === 100), JSON.stringify(s));

// the goby and the pistol shrimp: a fast approach sends both down for a while; a slow one near by brings the goby's flick; a fish holding still near by
// lets the shrimp dig, and after a while it pushes up a shell fragment, which the head takes up; two a burrow in a dive
s = await ev(() => { const g = window.__game, T = window.T, out = {};
  SF.fresh(); g.run.safe = 1e9; g.sim(0.2, T.none()); const sd = window.__sand, q = g.world.quiet.sandflat, B = sd.debug.burrows[0], b = q.burrows[0], a = Math.atan2(q.x - b.x, q.z - b.z), live = () => { g.run.safe = 0; g.run.hush = 0; };
  const hold = (secs, back = 3.5) => { let t = 0; while (t < secs) { const px = b.x + Math.sin(a) * back, pz = b.z + Math.cos(a) * back; T.put(px, g.world.height(px, pz) + 1.6, pz, a + Math.PI / 2); live(); g.sim(Math.min(4, secs - t), T.none()); t += 4; } };
  // slow, near: a flick, and they stay up
  { const px = b.x + Math.sin(a) * 9, pz = b.z + Math.cos(a) * 9; T.put(px, g.world.height(px, pz) + 1.6, pz, a + Math.PI); live(); const moods = new Set(); for (let t = 0; t < 8; t += 0.1) { const d = Math.hypot(g.rig.snout.x - b.x, g.rig.snout.z - b.z); g.sim(0.1, d > 3.6 ? { ...T.none(), dir: { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, amount: 0 } : T.none()); moods.add(B.mood); } out.slow = { moods: [...moods].join(), gone: B.gone, flicks: B.flicks }; }
  // hold still near by: the work goes on, and up comes a fragment
  { const dug = B.dig; let t = 0; for (; t < 30 && !B.frag; t += 4) hold(4); out.still = { t, frag: !!B.frag, mood: B.mood, given: B.given }; }
  // the head over it takes it up
  { const f = B.frag; if (f) { T.put(f.position.x, g.world.height(f.position.x, f.position.z) + 1.5, f.position.z, 0); g.sim(0.3, T.none()); } out.take = { carry: !!sd.state.carry, left: !!B.frag, carried: sd.state.carried }; }
  // fast: a plain swim straight at it from 12 m; both go down, and stay down while the fish waits near by, then come up again
  { g.sim(0.1); B.mood = 'work'; const px = b.x + Math.sin(a) * 12, pz = b.z + Math.cos(a) * 12; T.put(px, g.world.height(px, pz) + 1.6, pz, a + Math.PI); live(); const gone0 = B.gone;
    for (let t = 0; t < 4 && B.gone === gone0; t += 0.1) g.sim(0.1, { ...T.none(), dir: { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, amount: 1 });
    out.fast = { went: B.gone > gone0, at: +Math.hypot(g.rig.snout.x - b.x, g.rig.snout.z - b.z).toFixed(1) }; let down = 0; for (let t = 0; t < 40 && B.mood === 'gone'; t += 1) { hold(1, 5); down = t + 1; } out.fast.down = down; out.fast.back = B.mood; }
  // a second find, and then no more from this burrow in this dive
  { sd.state.carry = null; for (let t = 0; t < 40 && B.given < 2; t += 4) hold(4); if (B.frag) { const f = B.frag; T.put(f.position.x, g.world.height(f.position.x, f.position.z) + 1.5, f.position.z, 0); g.sim(0.3, T.none()); } sd.state.carry = null; hold(30); out.more = { given: B.given, frag: !!B.frag, dig: +B.dig.toFixed(1) }; }
  SF.fresh(); return out; });
check('the goby and the pistol shrimp: coming near slowly brings the goby\'s flick and nothing more; a fish holding still near by lets the shrimp dig, and within half a minute it pushes up a shell fragment, which the head takes up; a plain swim straight at them sends both down, and they stay down ten seconds and more while the fish waits near by, then come up; two fragments a burrow in a dive',
  s.slow.flicks >= 1 && s.slow.gone === 0 && /work/.test(s.slow.moods) && s.still.frag && s.still.t <= 24 && s.take.carry && !s.take.left && s.take.carried === 1
  && s.fast.went && s.fast.at > 2.5 && s.fast.down >= 10 && s.fast.back !== 'gone' && s.more.given === 2 && !s.more.frag && s.more.dig === 0, JSON.stringify(s));

// the puffer's circle: a stage further at the start of each dive (kept in the nest); a fragment carried in over it is set on a ridge and moves it on; a body
// swept fast over it flattens it back; finished, its calm middle gives the breath back, the nest keeps a ring for it, and the dive after a new one is begun
// beside it, the old one left flattening. Empty the nest forgets all of it
s = await ev(() => { const g = window.__game, T = window.T, out = {}, kept = JSON.stringify(g.nest), sand = () => (g.sim(0.1, T.none()), window.__sand), saved = () => JSON.parse(localStorage.getItem('oarfish.nest')).sandflat?.circle;
  g.nest.sandflat = null; localStorage.setItem('oarfish.nest', JSON.stringify(g.nest)); out.dives = [];
  for (let i = 0; i < 3; i++) { SF.fresh(); g.run.safe = 1e9; const sd = sand(); out.dives.push({ p: sd.debug.C0.p, stage: +sd.debug.stageOf(sd.debug.C0.p).toFixed(2), saved: saved()?.p, drawn: +sd.debug.circle.rig.pose.stage.toFixed(2) }); }
  let sd = window.__sand; const c = sd.debug.circle.object.position, RC = sd.debug.RC, q = sd.plan, a = Math.atan2(q.x - c.x, q.z - c.z), live = () => { g.run.safe = 0; g.run.hush = 0; };
  // a fragment, carried in slowly over it
  { sd.debug.fragment(); const p0 = sd.debug.C0.p; SF.across(c.x, c.z, a, RC + 5, 0); g.sim(1.2, T.none()); out.frag = { from: p0, to: +sd.debug.C0.p.toFixed(2), frags: sd.debug.C0.frags, placed: sd.debug.placed.length, saved: saved()?.frags, onRidge: sd.debug.placed.every((f) => Math.hypot(f.position.x - c.x, f.position.z - c.z) < RC) }; }
  // swept over at a sprint: flattened back
  { const p0 = sd.debug.C0.p; live(); SF.across(c.x, c.z, a + 1, RC + 6, 1, { sprint: true }); out.swept = { from: +p0.toFixed(2), to: +sd.debug.C0.p.toFixed(2) }; }
  // finished: the gift, the calm middle, the nest's ring
  { sd.debug.C0.p = 2.9; sd.debug.fragment(); g.run.safe = 1e9; SF.across(c.x, c.z, a, RC + 5, 0); g.sim(1.2, T.none()); out.done = { p: +sd.debug.C0.p.toFixed(2), paid: sd.debug.C0.paid, done: sd.debug.C0.done, ring: sd.debug.mark?.userData.sandflat.rings, saved: saved()?.done };
    g.run.stamina = 0.1; g.run.winded = true; T.put(c.x, g.world.height(c.x, c.z) + 1.6, c.z, 0); g.sim(0.05, T.none()); T.put(c.x - (g.rig.snout.x - c.x), g.rig.pos.y, c.z - (g.rig.snout.z - c.z), 0); live(); g.sim(2, T.none()); out.done.stamina = +g.run.stamina.toFixed(2); out.done.winded = g.run.winded; }
  // the dive after: a new circle on fresh sand beside the old, which lies flattening
  { SF.fresh(); g.run.safe = 1e9; sd = sand(); const C0 = sd.debug.C0, n = sd.debug.circle.object.position, o = sd.debug.old?.object.position; out.after = { p: C0.p, site: C0.site, left: C0.left, apart: o ? +Math.hypot(n.x - o.x, n.z - o.z).toFixed(1) : 0, old: o ? +sd.debug.old.rig.pose.stage.toFixed(2) : null, ring: sd.debug.mark?.userData.sandflat.rings };
    const S = g.world.quiet.sandflat, clear = (p) => Math.min(...S.tables.map((t) => Math.hypot(t.x - p.x, t.z - p.z) - t.size), ...S.burrows.map((b) => Math.hypot(b.x - p.x, b.z - p.z)), Math.hypot(S.meadow.x - p.x, S.meadow.z - p.z) - S.meadow.r, S.R - Math.hypot(S.x - p.x, S.z - p.z));
    out.after.clear = +Math.min(...sd.debug.sites.map(clear)).toFixed(2); }
  // the nest emptied: it forgets the sand flat
  document.getElementById('dev-forget').click(); out.forgot = JSON.parse(localStorage.getItem('oarfish.nest')).sandflat ?? null;
  // and only the first band has any of it
  g.enterFloor(1, false); g.sim(0.2, T.none()); out.band2 = { sand: !!window.__sand, root: g.scene.children.some((x) => x.name === 'sandflat') };
  Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); SF.fresh(); return out; });
check('the puffer\'s circle is a step further at the start of each dive (the first ring, the valleys, the ridges), kept in the nest; a fragment carried in over it slowly is set on a ridge and moves it on; a body swept over it at a sprint flattens it back; finished, the nest keeps a ring for it and its calm middle gives the breath back; the dive after, a new one is begun on clear sand beside the old, which lies flattening; Empty the nest forgets the sand flat; no other band has any of it',
  s.dives.map((d) => d.p).join() === '0,1,2' && s.dives.map((d) => d.stage).join() === '0.15,0.4,0.7' && s.dives.every((d) => d.saved === d.p && Math.abs(d.drawn - d.stage) < 0.01)
  && s.frag.to === +(s.frag.from + 0.35).toFixed(2) && s.frag.frags === 1 && s.frag.placed === 1 && s.frag.saved === 1 && s.frag.onRidge && s.swept.to < s.swept.from - 0.1
  && s.done.p >= 3 && s.done.paid && s.done.done === 1 && s.done.ring === 1 && s.done.saved === 1 && s.done.stamina === 1 && !s.done.winded
  && s.after.p === 0 && s.after.site === 1 && s.after.left === 0 && s.after.apart > 4 && s.after.old === 1.3 && s.after.ring === 1 && s.after.clear > 1 && s.forgot === null && !s.band2.sand && !s.band2.root, JSON.stringify(s));
// ---- the kelp forest's life (kelpwood.js): one box jelly in the clearing that sees the body, a shell under its patrol, and a fragment in the nook
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; T.idle(0.2); const k = g.kelp, C = k.plan.clearing, N = k.plan.nook, o = k.debug.off, it = k.shell, f = k.find;
  const have = new Set(g.field.items.filter((x) => x !== it).map((x) => x.type)); let near = 99, far = 0; for (let t = 0; t < 40; t += 0.5) { T.idle(0.5); const d = Math.hypot(k.box.pos.x - C.x, k.box.pos.z - C.z); near = Math.min(near, d); far = Math.max(far, d); }
  return { kelp: !!k, at: +Math.hypot(it.x - C.x, it.z - C.z).toFixed(2), type: it.type, pool: g.run.pool.includes(it.type), twice: have.has(it.type), inField: g.field.items.includes(it), own: g.field.items.filter((x) => !x.kelp).length,
    find: g.world.react.fragments.includes(f) && f.kelp && Math.hypot(f.x - N.x, f.z - N.z) < 0.01, frags: g.world.react.fragments.filter((x) => !x.kelp).length, near: +near.toFixed(2), far: +far.toFixed(2), roam: g.KELPWOOD.jelly.roam }; });
check('the kelp forest has its life: a shell in the middle of the clearing, a kind from this dive\'s pool and not one already lying about; a fragment of the ruins in the nook, among the band\'s fragments to be hauled; the band\'s own three shells and two fragments as before; the box jelly patrols across the middle of the clearing and keeps to it',
  s.kelp && s.at < 0.01 && s.pool && !s.twice && s.inField && s.own === 3 && s.find && s.frags === 2 && s.near < 1 && s.far < s.roam, JSON.stringify(s));
// it sees: a body that comes up on one side of it turns it away, and held at a few metres it is herded out of the middle, never touched
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.segs = 12; g.buildFish(12); g.run.safe = 1e9; T.idle(0.2); const k = g.kelp, C = k.plan.clearing, o = k.debug.off, a = k.plan.axis;
  k.debug.put(C.x, C.z, Math.atan2(a.uz, -a.ux)); T.idle(0.3); const yaw0 = k.box.yaw;
  T.put(C.x - a.ux * 7 + o.x, k.box.pos.y, C.z - a.uz * 7 + o.z, Math.atan2(a.ux, a.uz)); g.run.safe = 0; g.run.hush = 0; const segs = g.run.segs, modes = new Set(); let away = 0;
  for (let t = 0; t < 14; t += 0.5) { const dx = k.box.pos.x + o.x - g.rig.snout.x, dz = k.box.pos.z + o.z - g.rig.snout.z, d = Math.hypot(dx, dz);
    g.sim(0.5, d < 3.4 ? T.none() : { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, gentle: true, vertical: Math.max(-1, Math.min(1, (k.box.pos.y - g.rig.pos.y) * 1.5)) }); modes.add(k.box.mode);
    if (k.box.mode === 'shy') away = Math.max(away, Math.cos(k.box.yaw - Math.atan2(a.ux, a.uz))); }
  g.run.safe = 1e9; return { out: +Math.hypot(k.box.pos.x - C.x, k.box.pos.z - C.z).toFixed(1), shy: modes.has('shy'), away: +away.toFixed(2), stings: k.state.stings, lost: segs - g.run.segs, turned: +Math.abs(Math.atan2(Math.sin(k.box.yaw - yaw0), Math.cos(k.box.yaw - yaw0))).toFixed(2) }; });
check('the box jelly sees: a body coming up on one side of it turns it away from the body (it heads the way the body pushes), and a fish that keeps a few metres off herds it out of the middle of the clearing without once being stung',
  s.shy && s.away > 0.7 && s.out > 3.5 && s.stings === 0 && s.lost === 0, JSON.stringify(s));
// the sting: counted by how much of the body touches the tentacles as they are drawn, as the table says and no more; never below `keep`; never the end
s = await ev(() => { const g = window.__game, T = window.T, J = g.KELPWOOD.jelly, ST = J.sting, table = (n) => (n >= ST.more[1] ? ST.cost[2] : n >= ST.more[0] ? ST.cost[1] : ST.cost[0]);
  const pass = (how, segs = 14) => { g.startRun(4242); g.run.segs = segs; g.buildFish(segs); g.run.safe = 1e9; T.idle(0.2); const k = g.kelp, C = k.plan.clearing, o = k.debug.off, a = k.plan.axis;
    k.debug.put(C.x, C.z, Math.atan2(a.ux, a.uz), 'patrol'); T.idle(2.5); k.box.held = { speed: J.patrol.speed, mood: 'drift', rate: J.patrol.beat }; // (held where it is going, so that the fish meets it as placed)
    const tips = k.box.strands.map((st) => st.st.joints[st.st.joints.length - 1]), tip = tips.reduce((m, p) => ({ x: m.x + p.x / tips.length, y: m.y + p.y / tips.length, z: m.z + p.z / tips.length }), { x: 0, y: 0, z: 0 });
    const bell = { x: k.box.pos.x + o.x, y: k.box.pos.y, z: k.box.pos.z + o.z }, mid = { x: (bell.x + tip.x) / 2, y: (bell.y + tip.y) / 2, z: (bell.z + tip.z) / 2 }, side = { x: Math.cos(k.box.yaw), z: -Math.sin(k.box.yaw) };
    if (how === 'along') T.put(bell.x * 0.85 + tip.x * 0.15, Math.max(bell.y * 0.6 + tip.y * 0.4, g.world.height(bell.x, bell.z) + 1.5), bell.z * 0.85 + tip.z * 0.15, Math.atan2(bell.x - tip.x, bell.z - tip.z));
    else T.put(mid.x - side.x * 5, mid.y, mid.z - side.z * 5, Math.atan2(side.x, side.z));
    T.idle(0.02); g.run.safe = 0; g.run.hush = 0; const was = g.run.segs, st0 = k.state.stings;
    if (how === 'along') g.sim(1.2, { ...T.none(), amount: 0 }); else g.sim(3, { ...T.none(), dir: side, amount: 1 });
    const L = k.state.last || { count: 0 }; g.run.safe = 1e9;
    return { how, segs, lost: was - g.run.segs, stings: k.state.stings - st0, count: L.count, table: table(L.count), state: g.run.state, rest: k.box.rest > 0, flee: k.box.mode }; };
  return [pass('across'), pass('along'), pass('across', ST.keep), pass('along', ST.keep + 1)]; });
{ const [x, al, xs, as] = s, ST = await ev(() => window.__game.KELPWOOD.jelly.sting);
  check('a box jelly\'s sting is counted by how much of the body touches its tentacles as they are drawn, as the table says and no more: crossing them costs less than lying along them, the most is more than a sea nettle\'s; a body at six segments loses nothing and one at seven loses one; the dive goes on, it stings nothing more for a while, and it jets away',
    x.stings === 1 && x.lost === x.table && al.stings === 1 && al.lost === al.table && al.lost > x.lost && Math.max(...ST.cost) > 2 && xs.stings === 1 && xs.lost === 0 && as.lost === Math.min(as.table, 1) && s.every((p) => p.state === 'play' && p.rest && p.flee === 'stung'), JSON.stringify(s)); }
// the shell taken with the jelly herded away: a clean take, kept in the nest and shown there; Empty the nest forgets it
s = await ev(() => { const g = window.__game, T = window.T; try { localStorage.removeItem('oarfish.nest'); } catch {} g.nest.kelp = null;
  g.startRun(4242); g.run.safe = 1e9; T.idle(0.2); const k = g.kelp, C = k.plan.clearing, o = k.debug.off, a = k.plan.axis, it = k.shell, worn = () => g.run.shells.map((x) => x.type);
  k.debug.put(C.x + a.uz * 6.5, C.z - a.ux * 6.5, 0); k.box.held = { speed: 0, mood: 'drift', rate: 0.6 }; T.idle(0.5);
  T.put(C.x - a.ux * 5 + o.x, it.y + 0.3, C.z - a.uz * 5 + o.z, Math.atan2(a.ux, a.uz)); g.run.safe = 0; g.run.hush = 0; T.toward({ x: it.x + o.x, y: it.y + 0.3, z: it.z + o.z }, 6);
  T.idle(0.3); const r = g.run.kelp, stored = JSON.parse(localStorage.getItem('oarfish.nest') || '{}').kelp, mark = k.debug.mark?.userData;
  g.startRun(4242); T.idle(0.2); const again = g.kelp.debug.mark?.userData;
  document.getElementById('dev-forget').click(); const forgot = { nest: g.nest.kelp, stored: JSON.parse(localStorage.getItem('oarfish.nest') || '{}').kelp ?? null };
  g.startRun(4242); T.idle(0.2); const after = g.kelp.debug.mark?.userData; g.run.safe = 1e9;
  return { taken: it.taken, worn: worn().length >= 0 && r && r.stings === 0, r, stored, mark, again, forgot, after }; });
check('the shell under the box jelly\'s patrol is taken like any shell; taken with no sting it is a clean take, kept in the nest as a best and shown there (a lit glass box) in the next dive; Empty the nest forgets it',
  s.taken && s.r && s.r.stings === 0 && s.r.best && s.stored && s.stored.stings === 0 && s.mark?.clean && s.again?.clean && s.forgot.nest === null && s.forgot.stored === null && s.after && !s.after.lit, JSON.stringify(s));
// the nook's fragment is hauled as the band's own are
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; T.idle(0.2); const k = g.kelp, f = k.find, o = k.debug.off, bed = (x, z) => g.world.height(x, z);
  T.put(f.x + o.x + 2.6, bed(f.x, f.z) + 1.6, f.z + o.z + 0.9, 1.1); T.idle(0.3); let t = 0; while (!g.run.haul && t < 14) { T.coil(0.1); t += 0.1; }
  return { held: g.run.haul === f && f.held, t: +t.toFixed(1) }; });
check('the fragment in the kelp forest\'s nook is taken up by going round it, as the band\'s own are', s.held, JSON.stringify(s));
// the lighter forest moved nothing else: every piece of band 1 that is not giant kelp, every solid, site, swarm, jar and fragment, the quiet side's plan and the run of chance, as at 26b7785
{ const { kelpLayout } = await import('./kelp_fn.mjs'); const r = await kelpLayout();
  check('the kelp forest made lighter moved nothing else in the first band: in five worlds (without the nursery, whose way has turned since) every piece that is not giant kelp, every solid, claimed site, swarm, jar and fragment, the quiet side\'s whole plan and the band\'s run of chance are as they were at 26b7785; and there is less giant kelp',
    r.every((o) => !o.moved.length && o.kelp[1] < o.kelp[0]), JSON.stringify(r)); }

// ---- review polish (items 1 to 10): the window round the fish, the Keeper's ground, the title and the beads, a moment's line, the dressing, the rings
{ const { seenShare, skeletonShown } = await import('./sight_fn.mjs');
  // skeleton-look: the window round the fish (sight.js) is off, and the fish shows through whatever stands in front of it as its dark wireframe
  // (main.js, `boneMat`). On each walk the review swam, every step where a tenth or more of the fish is covered must draw the wireframe.
  const pass = async (setup, steps, steer, arg) => { await ev(setup, arg); let worst = 1, hid = 0, bare = 0; for (let i = 0; i < steps; i++) { await ev(steer); const s = await page.evaluate(seenShare); const sh = s ? s.share : 1; worst = Math.min(worst, sh);
    if (sh < 0.9) { hid++; const k = await page.evaluate(skeletonShown); if (!k || k.px < 5) bare++; } } return { worst: +worst.toFixed(2), hid, bare }; };
  const out = {};
  for (const name of ['sandflat', 'reef', 'kelpwood']) out[name] = await pass((name) => { const g = window.__game; g.setMode('look'); g.startRun(4242); const w = g.world; g.run.safe = 1e9;
      const q = w.quiet[name], fx = Math.sin(q.gate.yaw), fz = Math.cos(q.gate.yaw), x = q.gate.x + fx * 12, z = q.gate.z + fz * 12, yaw = Math.atan2(-fx, -fz);
      window.__to = [q.gate.x - fx * 6, q.gate.z - fz * 6]; g.rig.reset(g.rig.pos.clone().set(x, w.height(x, z) + 3, z), yaw); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.34; g.cam.zoom = 1; g.snap(); }, 28,
    () => { const g = window.__game, p = g.rig.joints[0], [tx, tz] = window.__to, dx = tx - p.x, dz = tz - p.z, L = Math.hypot(dx, dz) || 1; for (let f = 0; f < 15; f++) { g.sim(1 / 60, { ...window.T.none(), dir: { x: dx / L, y: 0, z: dz / L }, amount: L < 0.6 ? 0 : 0.55 }); g.cam.yaw += (((g.rig.yaw + Math.PI - g.cam.yaw + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI) * 0.06; } }, name);
  out.lane = await pass(() => { const g = window.__game; g.startRun(4242); const w = g.world; g.run.safe = 1e9; const L = w.quiet.kelpwood.lanes.find((l) => l.name === 'main').points; window.__lane = L; window.__li = 1;
      g.rig.reset(g.rig.pos.clone().set(L[0][0], w.height(L[0][0], L[0][1]) + 1.6, L[0][1]), Math.atan2(L[1][0] - L[0][0], L[1][1] - L[0][1])); g.cam.yaw = g.rig.yaw + Math.PI + 0.9; g.cam.pitch = 0.3; g.snap(); }, 40,
    () => { const g = window.__game, L = window.__lane; for (let f = 0; f < 15; f++) { const p = g.rig.joints[0]; while (window.__li < L.length - 1 && Math.hypot(L[window.__li][0] - p.x, L[window.__li][1] - p.z) < 2.5) window.__li++; const t = L[window.__li], dx = t[0] - p.x, dz = t[1] - p.z, d = Math.hypot(dx, dz) || 1;
      g.sim(1 / 60, { ...window.T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.5 }); } }); // the camera held off to one side, looking across the stems
  out.keeper = await pass(() => { const g = window.__game; g.startRun(4242); g.run.segs = 16; g.buildFish(16); g.run.hush = 1e9; const G = g.guard, yaw = G.mesh.rotation.y, x = G.pos.x + Math.sin(yaw) * 9, z = G.pos.z + Math.cos(yaw) * 9;
      g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), Math.atan2(G.pos.x - x, G.pos.z - z)); g.cam.yaw = g.rig.yaw + Math.PI; g.cam.pitch = 0.34; g.snap(); }, 24,
    () => { const g = window.__game, G = g.guard; for (let f = 0; f < 15; f++) { const p = g.rig.joints[0], dx = G.pos.x - p.x, dz = G.pos.z - p.z, L = Math.hypot(dx, dz); g.sim(1 / 60, L > 0.8 ? { ...window.T.none(), dir: { x: dx / L, y: 0, z: dz / L }, amount: 0.3 } : window.T.none()); } });
  check('through each gate arch, down the kelp forest\'s main lane and in under the Keeper, wherever a tenth or more of the fish is covered its dark wireframe shows through (skeleton-look)', Object.values(out).every((v) => v.bare === 0), JSON.stringify(out));
  // a fish 3 m behind a standing column of the colonnade, the adventure camera on the line through it: the column is drawn whole, and the fish's wireframe through it
  const col = await ev(() => { const g = window.__game; g.setMode('look'); g.startRun(4242); const w = g.world; g.run.safe = 0; g.run.hush = 1e9;
    const c = w.quiet.colonnade.find((c) => c.state === 'standing' && c.h > 7), dir = Math.atan2(c.x - w.spawn.x, c.z - w.spawn.z); let x = c.x + Math.sin(dir) * 3, z = c.z + Math.cos(dir) * 3;
    for (let i = 0; i < 3; i++) { g.rig.reset(g.rig.pos.clone().set(x, w.height(x, z) + 1.8, z), dir - 0.6); g.cam.yaw = dir + Math.PI; g.cam.pitch = 0.2; g.cam.zoom = 1; g.snap();
      const h = g.rig.joints[0], p = g.camera.position, ox = h.x - x, oz = h.z - z, dx = c.x - p.x, dz = c.z - p.z, L = Math.hypot(dx, dz); x = c.x + dx / L * 3 - ox * 0.5; z = c.z + dz / L * 3 - oz * 0.5; }
    let cut = 0; g.scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.userData?.see) cut++; });
    return { cut, on: window.__sight.SEE.on }; });
  const colSeen = await page.evaluate(seenShare), colBones = await page.evaluate(skeletonShown);
  // the same fish in open water: nothing in front, and the wireframe is not drawn over its own skin
  await ev(() => { const g = window.__game; g.startRun(4242); const w = g.world, p = g.rig.pos.clone(); p.y = w.height(p.x, p.z) + 6; g.rig.reset(p, 0); g.cam.yaw = Math.PI; g.cam.pitch = 0.6; g.snap(); });
  const openSeen = await page.evaluate(seenShare), openBones = await page.evaluate(skeletonShown);
  check('the window is off (no material is cut), a fish behind a column is covered by it and shows through as its dark wireframe, and in open water the wireframe draws nothing',
    !col.on && col.cut === 0 && colSeen && colSeen.share < 0.8 && colBones && colBones.px >= 100 && openSeen && openSeen.share > 0.97 && openBones && openBones.px === 0,
    JSON.stringify({ col, colSeen, colBones, openSeen, openBones })); }
{ // the Keeper's ground: no standing column its legs can reach (the tall pillars on the ledge at the rift's mouth aside), and its numbers are the fight's
  const s = await ev(() => { const g = window.__game, F = g.KEEPER_FIGHT; g.startRun(4242); const w = g.world, K = w.keeperGround;
    const cols = g.world.solids.filter((c) => c.top !== undefined && Math.abs(c.r - 0.78) < 1e-6 && K.reach(c.x, c.z, 0.8) && g.world.rift.in(c.x, c.z) < 0);
    return { cols: cols.length, near: g.world.solids.filter((c) => Math.abs(c.r - 0.78) < 1e-6 && Math.hypot(c.x - K.x, c.z - K.z) < 30).length, leash: F.leash, edge: F.edge }; });
  const { KEEPER_GROUND } = (await (await import('./headless.mjs')).load()).W;
  check('no standing column stands on the Keeper\'s ground where its legs can reach, and the ground is measured with the fight\'s own leash and edge', s.cols === 0 && KEEPER_GROUND.leash === s.leash && KEEPER_GROUND.edge === s.edge, JSON.stringify(s));
  const { keeperGround } = await import('./keeper_ground_fn.mjs'); const r = await keeperGround();
  check('clearing the Keeper\'s ground moved nothing else in the first band: in five worlds (without the nursery, whose way has turned since) every other piece, solid, site, swarm, jar, fragment, puzzle, the mural, the quiet side\'s plan and the run of chance are as at 2ff5016', r.every((o) => !o.moved.length), JSON.stringify(r.filter((o) => o.moved.length))); }
{ // the beads and the title never sit on each other while a keeper is fought (every keeper: the title steps aside)
  const s = await ev(async () => { const g = window.__game, out = []; g.setMode('look');
    for (const f of [0, 1, 2, 3]) { g.startRun(4242); if (f) g.enterFloor(f, false); g.run.safe = 1e9; g.run.hush = 1e9; const G = g.guard; if (!G) continue; const yaw = G.mesh.rotation.y, x = G.pos.x + Math.sin(yaw) * 9, z = G.pos.z + Math.cos(yaw) * 9;
      g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), Math.atan2(G.pos.x - x, G.pos.z - z)); g.cam.yaw = g.rig.yaw + Math.PI; g.cam.pitch = 0.34; g.snap();
      let worst = 0; for (let i = 0; i < 12; i++) { g.sim(0.25, window.T.none()); await new Promise((r) => setTimeout(r, 80));
        const el = document.querySelector('.lettering.where'), shown = +getComputedStyle(el).opacity > 0.05 && !el.classList.contains('aside'), R = el.getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
        const hit = [0, 1, 2, 3].some((k) => { const p = G.pos.clone(); p.x += (k - 1.5) * 0.5; p.y += G.kind === 'keeper' ? 3 : 2.1; p.project(g.camera); const sx = st.left + (p.x * 0.5 + 0.5) * st.width, sy = st.top + (-p.y * 0.5 + 0.5) * st.height; return p.z < 1 && sx > R.left - 6 && sx < R.right + 6 && sy > R.top - 6 && sy < R.bottom + 6; });
        if (shown && hit) worst++; }
      out.push({ band: f + 1, kind: G.kind, over: worst, aside: document.querySelector('.lettering.where').classList.contains('aside') }); }
    g.setMode('point'); return out; });
  check('while a keeper is fought its beads never sit on the band\'s title, in every band (the title steps aside)', s.length >= 3 && s.every((o) => o.over === 0 && o.aside), JSON.stringify(s)); }
{ // a line about a moment goes when the moment does; the rift's line comes as the Keeper's ground is met, before it takes up
  const s = await ev(() => { const g = window.__game, S = window.__sight; g.setTeach(true, true); g.startRun(4242); for (const k of ['say:keeper-stomp', 'say:guard']) delete g.teach.learned[k]; /* (the earlier checks have met the Keeper: these two are made unsaid) */ g.run.safe = 1e9; g.run.hush = 1e9; const G = g.guard; const hint = () => document.getElementById('toast').classList.contains('on') ? document.getElementById('hint').textContent : '';
    G.state.stomp = { leg: 0, at: G.pos.clone(), stuck: 0.6 }; S.guardEvent('stomp', G.pos.clone()); g.sim(0.1, window.T.none()); const first = hint();
    let t = 0; while (G.state.stomp && G.state.stomp.stuck > 0 && t < 4) { g.sim(0.05, window.T.none()); t += 0.05; } g.sim(0.1, window.T.none()); const after = hint();
    g.startRun(4242); g.run.safe = 1e9; g.run.hush = 1e9; const K2 = g.guard, W = K2.pos, dir = { x: g.world.spawn.x - W.x, z: g.world.spawn.z - W.z }, L = Math.hypot(dir.x, dir.z), x = W.x + dir.x / L * 40, z = W.z + dir.z / L * 40;
    g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), Math.atan2(-dir.x, -dir.z)); g.snap(); let saidAt = null, upAt = null;
    for (let k = 0; k < 160 && upAt === null; k++) { g.sim(0.1, { ...window.T.none(), dir: { x: -dir.x / L, y: 0, z: -dir.z / L }, amount: 0.6 }); const d = Math.hypot(g.rig.pos.x - K2.pos.x, g.rig.pos.z - K2.pos.z);
      if (saidAt === null && /Something keeps this rift/.test(hint())) saidAt = +d.toFixed(1); if (K2.state.state !== 'idle') upAt = +d.toFixed(1); }
    return { first, after, stuckFor: +t.toFixed(2), saidAt, upAt, state: g.guard.state.state }; });
  check('"Its spike is stuck in the bed" is shown while the spike is stuck and taken down when it comes free', /spike is stuck/.test(s.first) && !/spike is stuck/.test(s.after) && s.stuckFor < 3, JSON.stringify(s));
  check('"Something keeps this rift" is shown as the Keeper\'s ground is met, before it takes up', s.saidAt !== null && (s.upAt === null || s.saidAt >= s.upAt), JSON.stringify(s)); }
{ // small dressing: everything the adventure camera can see before the fog is whole is drawn, turning about, zoomed all the way out
  const s = await ev(async () => { const THREE = await import('three'); const g = window.__game; g.setMode('look'); g.startRun(4242); const w = g.world; g.run.safe = 1e9; const sp = w.spawn, T = w.size; let missing = 0, looked = 0, worst = null;
    const small = new Set(['tuft', 'pebble', 'star', 'urchin', 'clam', 'shard', 'brittle']); const pieces = w.pieces().filter((p) => small.has(p.name));
    for (let k = 0; k < 8; k++) { const x = sp.x + 20, z = sp.z - 30; g.rig.reset(g.rig.pos.clone().set(x, w.height(x, z) + 1.6, z), k * 0.785); g.cam.yaw = k * 0.785 + Math.PI; g.cam.pitch = 0.3; g.cam.zoom = 2.6; g.snap(); g.sim(0.3, window.T.none());
      const cam = g.camera; cam.updateMatrixWorld(); const fr = new THREE.Frustum().setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)), far = g.scene.fog.far * 0.97, drawn = new Set();
      g.scene.traverse((o) => { if (!o.isInstancedMesh || !o.visible) return; const a = o.instanceMatrix.array; for (let i = 0; i < o.count; i++) drawn.add(`${Math.round((((a[i * 16 + 12] % T) + T) % T) * 20)},${Math.round((((a[i * 16 + 14] % T) + T) % T) * 20)}`); }); const has = (x, z) => { const X = Math.round((((x % T) + T) % T) * 20), Z = Math.round((((z % T) + T) % T) * 20); for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) if (drawn.has(`${X + dx},${Z + dz}`)) return true; return false; }; // (matched within a few centimetres: the drawn places are single floats)
      for (const p of pieces) { const px = p.x + T * Math.round((cam.position.x - p.x) / T), pz = p.z + T * Math.round((cam.position.z - p.z) / T), v = new THREE.Vector3(px, p.y, pz); if (v.distanceTo(cam.position) > far || !fr.containsPoint(v)) continue; looked++;
        if (!has(p.x, p.z)) { missing++; worst ||= [p.name, +v.distanceTo(cam.position).toFixed(1), +far.toFixed(1)]; } } }
    g.cam.zoom = 1; g.setMode('point'); return { looked, missing, worst }; });
  check('small dressing is drawn by what the camera can show: zoomed out and turned all round, nothing in view short of the fog\'s far edge is left undrawn', s.looked > 500 && s.missing === 0, JSON.stringify(s)); }
{ // rings fade in, and are drawn two pixels wide
  const s = await ev(() => { const g = window.__game, S = window.__sight; g.startRun(4242); g.run.safe = 1e9; const sc = g.world.schools.find((q) => q.tier === 's' && q.left > 0 && !q.kind);
    g.rig.reset(g.rig.pos.clone().set(sc.hx + 14, sc.hy, sc.hz), -Math.PI / 2); g.snap(); let k0 = null, t = 0;
    for (; t < 6; t += 1 / 60) { g.sim(1 / 60, { ...window.T.none(), dir: { x: sc.hx - g.rig.pos.x, y: 0, z: sc.hz - g.rig.pos.z }, amount: 0.5 }); if (sc.ring.visible) { S.rings.size || g.sim(0.6, window.T.none()); k0 = S.rings.get(sc.ring)?.k ?? null; break; } }
    const first = S.rings.get(sc.ring)?.k; g.sim(0.7, window.T.none()); const later = S.rings.get(sc.ring)?.k, showing = sc.ring.visible; return { first, later, showing, fade: S.RINGS.fade }; });
  check('a ring comes in from nothing over a little more than half a second when it is shown, instead of popping on', s.first !== undefined && s.first < 0.5 && (!s.showing || s.later === 1), JSON.stringify(s)); }
// the frame gauge (game/gauge.js): off, it adds nothing and draws nothing differently; on, the readout says what the renderer counted; the tour visits every spot from both cameras and puts the player back
s = await ev(async () => { const g = window.__game, T = window.T, G = window.__gauge, R = g.renderer;
  const wait = (ms) => new Promise((r) => setTimeout(r, ms)), frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const ours = () => ['gauge', 'gauge-tour', 'gauge-table'].filter((id) => document.getElementById(id));
  g.startRun(4242); g.run.safe = 0; T.idle(0.3); await frame(); await frame();
  const off = { ours: ours(), own: window.__gauge.armed, nodes: document.body.querySelectorAll('*').length, calls: R.info.render.calls, tris: R.info.render.triangles };
  document.getElementById('dev-frametime').click(); await wait(1600); await frame();
  const ro = G.readout, on = { ours: ours(), pressed: document.getElementById('dev-frametime').getAttribute('aria-pressed'), text: ro?.textContent, shown: { calls: +ro?.dataset.calls, tris: +ro?.dataset.tris }, calls: R.info.render.calls, tris: R.info.render.triangles, stats: G.stats() };
  document.getElementById('dev-frametime').click(); await frame(); await frame();
  const after = { ours: ours(), own: window.__gauge.armed, nodes: document.body.querySelectorAll('*').length, calls: R.info.render.calls, tris: R.info.render.triangles };
  return { off, on, after }; });
check('with "Show frame time" off the gauge adds nothing to the page and leaves the renderer alone; on, its readout shows the frame\'s draw calls and triangles as the renderer counted them (the same as with it off), a frame time and frames a second; off again, all of it is gone',
  !s.off.ours.length && !s.off.own && s.on.ours.join() === 'gauge' && s.on.pressed === 'true' && /^frame\s+[\d.]+ ms\s+worst [\d.]+ ms\nfps\s+\d+\ndraws\s+[\d,]+\s+tris [\d,]+\nstep\s+[\d.]+ ms$/.test(s.on.text)
  && s.on.shown.calls === s.on.calls && s.on.shown.tris === s.on.tris && s.on.calls === s.off.calls && s.on.tris === s.off.tris && s.on.text.includes(s.on.calls.toLocaleString('en-US')) && s.on.stats.avg > 0 && s.on.stats.fps > 0
  && !s.after.ours.length && !s.after.own && s.after.nodes === s.off.nodes && s.after.calls === s.off.calls, JSON.stringify(s));
s = await ev(async () => { const g = window.__game, T = window.T, G = window.__gauge;
  g.startRun(4242); g.setMode('point', true); g.run.safe = 0; T.from(9, -6, 3, 0.7); T.idle(0.4); g.cam.yaw = 1.1; g.cam.zoom = 0.8; g.setPaused(true);
  const before = { pos: g.rig.pos.toArray(), yaw: g.rig.yaw, mode: g.feel.mode, paused: g.paused, cam: [g.cam.yaw, g.cam.pitch, g.cam.zoom], hold: window.__hold, floor: g.run.floor };
  const r = await G.tour({ settle: 0.25, measure: 0.6 });
  const after = { pos: g.rig.pos.toArray(), yaw: g.rig.yaw, mode: g.feel.mode, paused: g.paused, cam: [g.cam.yaw, g.cam.pitch, g.cam.zoom], hold: window.__hold, floor: g.run.floor };
  const box = document.getElementById('gauge-table'), shown = box?.querySelector('textarea')?.value === r.text; box?.remove();
  // and a key stops it early, and puts the player back all the same
  const p2 = G.tour({ settle: 0.2, measure: 5 }); await new Promise((res) => setTimeout(res, 1500)); window.dispatchEvent(new KeyboardEvent('keydown', { key: 'x', bubbles: true })); const r2 = await p2;
  const after2 = { pos: g.rig.pos.toArray(), paused: g.paused, mode: g.feel.mode }; document.getElementById('gauge-table')?.remove(); g.setPaused(false);
  return { before, after, after2, shown, touring: G.touring, own: G.armed, rows: r.rows, lines: r.text.split('\n'), stopped: r2.stopped, rows2: r2.rows.length }; });
{ const want = ['adventure', 'plate'].flatMap((c) => ['start', 'bloom', 'sandflat', 'reef', 'kelp', 'keeper'].map((p) => `${c}:${p}`)), got = s.rows.map((o) => `${o.cam}:${o.spot}`), same = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 1e-6);
  check('"Measure the first band" visits the start, the bloom water, the sand flat, the reef head, a kelp lane and the Keeper\'s ground from the adventure camera and then the plate camera, measures frames at each, writes a table with a row for each under what it was measured on, and puts the player back where and how they were (place, heading, camera, paused); a key stops it early and puts them back too',
    got.join() === want.join() && s.rows.every((o) => o.frames > 0 && o.avg > 0 && o.calls > 0 && o.tris > 0) && s.shown && ['Graphics: ', 'Browser: ', 'Picture: ', 'Lighter picture: ', 'Game version: '].every((h) => s.lines.some((l) => l.startsWith(h))) && s.lines.filter((l) => /^(adventure|plate)\s/.test(l)).length === 12
    && same(s.before.pos, s.after.pos) && Math.abs(s.before.yaw - s.after.yaw) < 1e-9 && s.after.mode === s.before.mode && s.after.paused === true && same(s.before.cam, s.after.cam) && s.after.hold === s.before.hold && s.after.floor === 0 && !s.touring && !s.own
    && s.stopped && s.rows2 < 12 && same(s.before.pos, s.after2.pos) && s.after2.paused && s.after2.mode === 'point', JSON.stringify({ ...s, lines: s.lines.slice(0, 12) })); }

// ---- young fry and the debt (fry.js): food that comes back wins back length lost to being hurt, and never adds new length
// (every dive here clears run.hush: the checks above leave it at 1e9, startRun does not reset it, and a hushed fish cannot be bitten)
s = await ev(() => { const g = window.__game, T = window.T, F = g.FRY, out = {}, back0 = F.back; F.back = 2; // (quicker for the check; the rule is the same)
  const smalls = () => g.world.schools.filter((sc) => sc.tier === 's' && !sc.bloom && !sc.of && sc.kind !== 'half');
  const young = () => g.world.schools.reduce((a, sc) => a + (sc.young || 0), 0);
  const far = () => { const w = g.world, c = w.spawn; let best = null; for (let x = -60; x <= 60; x += 6) for (let z = -60; z <= 60; z += 6) { const px = c.x + x, pz = c.z + z, d = Math.min(...smalls().map((sc) => Math.hypot(w.wrap(sc.x - px), w.wrap(sc.z - pz)))); if (!best || d > best.d) best = { x: px, z: pz, d }; } T.put(best.x, w.height(best.x, best.z) + 3, best.z, 0); return +best.d.toFixed(1); };
  // nothing owed: the small swarms eaten, the fish away from them, and no fry come back
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; for (const sc of smalls()) g.world.take(sc); out.away = far(); T.idle(12);
  out.none = { owed: g.owed(), young: young() };
  // bitten: now they come back, at the emptied homes, while it is away
  g.run.safe = 0; g.bite(3, null, null, 'test'); g.run.safe = 1e9; out.bitten = { owed: g.owed(), segs: g.run.segs }; T.idle(7);
  out.owed = { young: young(), homes: smalls().filter((sc) => sc.young > 0).length,  };
  // paid back: nothing owed any more, and those waiting drift off while it is away
  g.eat(400, 0, 400); out.paid = { owed: g.owed(), segs: g.run.segs }; const was = young(); T.idle(F.fade * 2 + 1); out.paid.before = was; out.paid.after = young();
  F.back = back0; return out; });
check('young fry come back to the homes of eaten small swarms only while segments are owed: none with nothing owed, at every emptied home once the fish is bitten and away, and once it is paid back those waiting drift off',
  s.none.owed === 0 && s.none.young === 0 && s.away > 20 && s.bitten.owed === 3 && s.owed.young >= 5 && s.owed.homes === 5 && s.paid.owed === 0 && s.paid.before > 0 && s.paid.after < s.paid.before, JSON.stringify(s));

s = await ev(() => { const g = window.__game, T = window.T, out = {};
  // bitten from 14 to 11: fry pay back the three owed and no more, through a real catch of young fish and then as many as it likes; nothing to the crest
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.addFood(24); out.grown = g.run.segs; g.run.safe = 0; g.bite(3, null, null, 'test'); g.run.safe = 1e9; out.owed = g.owed();
  const sc = g.world.schools.find((x) => x.tier === 's' && !x.bloom && !x.kind); g.world.take(sc); for (let i = 0; i < 8; i++) g.world.revive(sc); T.idle(0.2);
  const food0 = g.run.food, segs0 = g.run.segs; T.aroundPoint(sc.x, sc.y, sc.z, 0.5); T.idle(0.4); let t = 0; while (sc.left > 0 && t < 10) { T.coil(0.1); t += 0.1; } T.idle(1.6);
  out.catch = { left: sc.left, segs0, segs: g.run.segs, food0, food: g.run.food, owed: g.owed(), young: sc.young, t: +t.toFixed(1) };
  g.eat(500, 0, 500); out.flood = { segs: g.run.segs, owed: g.owed(), charge: g.run.charge, fry: g.run.debt.fry };
  // full grown: young fish are worth nothing to it, and never fill the crest
  g.run.segs = 26; g.buildFish(26); g.fryStep(0); g.eat(60, 0, 60); out.full = { charge: g.run.charge, segs: g.run.segs };
  return out; });
check('young fry never take the fish past what it was owed: a catch of young fish grows back what is owed at the normal price and leaves the ordinary food alone; any number more stops at the length it had before the bite; full grown they fill no crest',
  s.owed === 3 && s.catch.left === 0 && s.catch.segs === s.catch.segs0 + 1 && s.catch.food === s.catch.food0 && s.catch.young === 0 && s.flood.segs === s.grown && s.flood.owed === 0 && s.flood.charge === 0 && s.flood.fry === 0 && s.full.charge === 0 && s.full.segs === 26, JSON.stringify(s));

s = await ev(() => { const g = window.__game, T = window.T, out = {};
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.addFood(24); out.start = g.run.segs; g.run.state = 'play';
  g.shed(); out.shed = { segs: g.run.segs, owed: g.owed() }; T.idle(0.2);
  g.payToll(2); out.toll = { segs: g.run.segs, owed: g.owed() };
  g.run.safe = 0; g.bite(2, null, null, 'test'); g.run.safe = 1e9; g.shed(); out.both = { segs: g.run.segs, owed: g.owed() };
  // down a rift the debt goes with it, and nothing comes back in the new band until the fish has eaten there
  const F = g.FRY, back0 = F.back; F.back = 1; g.enterFloor(1, false); g.run.safe = 1e9; T.idle(6); out.below = { owed: g.owed(), young: g.world.schools.reduce((a, sc) => a + (sc.young || 0), 0) }; F.back = back0;
  return out; });
check('length spent on purpose is not owed back: a shed tail and a rift\'s toll leave nothing owed, a bite before a shed is still owed after it; the debt carries down a rift, where nothing comes back until the fish has eaten there',
  s.shed.segs === s.start - 3 && s.shed.owed === 0 && s.toll.owed === 0 && s.toll.segs === s.start - 5 && s.both.owed === 2 && s.below.owed === 2 && s.below.young === 0, JSON.stringify(s));

s = await ev(() => { const g = window.__game, T = window.T, out = {};
  const inside = (sc) => T.put(sc.x, sc.y, sc.z, 0); // the head in among its fish
  // under eight, the head alone picks single fish off a whole small swarm (finite: counted off its own number, grows the fish as food does)
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 6; T.idle(0.2);
  let sc = g.world.schools.find((x) => x.tier === 's' && !x.bloom && !x.kind && x !== g.world.schools[0]); inside(sc); const c0 = g.run.caught; T.idle(5);
  out.whole = { left: sc.left, n: sc.n, caught: g.run.caught - c0, segs: g.run.segs, owed: g.owed() };
  // a young fish is snapped the same way, and pays the debt
  g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 10; g.world.take(sc); for (let i = 0; i < 6; i++) g.world.revive(sc); T.idle(0.1); inside(sc); T.idle(5);
  out.young = { left: sc.left, young: sc.young, segs: g.run.segs, owed: g.owed(), food: g.run.food };
  // the bloom's fry too
  const fry = g.world.schools.find((x) => x.bloom); g.run.segs = 6; g.buildFish(6); inside(fry); const f0 = fry.left; T.idle(2); out.bloom = { was: f0, left: fry.left };
  // from eight up nothing is snapped: a fish of eight held in a small swarm without wrapping takes nothing
  g.run.segs = 8; g.buildFish(8); const sc2 = g.world.schools.find((x) => x.tier === 's' && !x.bloom && !x.kind && x.left === x.n); inside(sc2); T.idle(2); out.eight = { left: sc2.left, n: sc2.n };
  return out; });
check('a fish under eight segments can eat: its head snaps single fish off a whole small swarm (counted off that swarm), young fry (which pay the debt) and the bloom\'s fry; from eight up nothing is snapped',
  s.whole.left < s.whole.n && s.whole.caught > 0 && s.whole.caught <= s.whole.n - s.whole.left && s.whole.segs > 6 && s.whole.owed === 0 && s.young.left < 6 && s.young.segs > 6 && s.bloom.left < s.bloom.was && s.eight.left === s.eight.n, JSON.stringify(s));

s = await ev(() => { const g = window.__game, T = window.T, out = {};
  // finite food with a debt owed: a small swarm wrapped is ordinary food, its fish are not young, and it changes the debt only by the price of being short
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.addFood(17); out.at = g.run.segs; g.run.safe = 0; g.bite(4, null, null, 'test'); g.run.safe = 1e9; out.owed0 = g.owed(); const segs0 = g.run.segs, food0 = g.run.food;
  const sc = g.world.schools.find((x) => x.tier === 's' && !x.bloom && !x.kind); T.aroundPoint(sc.x, sc.y, sc.z, 0.5); T.idle(0.4); let t = 0; while (sc.left > 0 && t < 10) { T.coil(0.1); t += 0.1; } T.idle(1.6);
  out.after = { left: sc.left, segs: g.run.segs, owed: g.owed(), grew: g.run.segs - segs0, food: g.run.food, food0, n: sc.n, young: sc.young || 0 };
  // and the testing tool: every small swarm here eaten, the fish at six, what is owed shown in the panel
  g.startRun(4242); g.run.hush = 0; document.getElementById('dev-fry').click(); out.dev = { segs: g.run.segs, owed: g.owed(), left: g.world.schools.filter((x) => x.tier === 's' && !x.bloom && !x.of).reduce((a, x) => a + x.left, 0), shown: document.getElementById('dev-owed').textContent };
  return out; });
check('finite swarms are as before with a debt owed: wrapped whole, eaten as ordinary food (eight fish, a segment and three over at nine), none of them young; the testing tool eats the small swarms and bites the fish to six, and the panel shows what is owed',
  s.after.left === 0 && s.after.grew === 1 && s.after.young === 0 && s.after.owed === s.owed0 && s.dev.segs === 6 && s.dev.owed === 4 && s.dev.left === 0 && s.dev.shown === 'Owed: 4', JSON.stringify(s));

// ---- George's feedback on the fry: no red ring on a fry home for a fish that snaps; a five-note phrase counts the fry toward the next segment; the crest counts in pink
s = await ev(() => { const g = window.__game, T = window.T, F = g.FRY, out = {}, reach0 = F.snap.reach; F.snap.reach = 0.001; // (nothing snapped: the ring alone is looked at)
  const colour = (sc) => sc.ring.visible ? '#' + sc.ring.material.color.getHexString() : 'none';
  const look = (sc, segs) => { g.run.segs = segs; g.buildFish(segs); g.run.debt.whole = Math.max(g.run.debt.whole, segs + 2); T.put(sc.x + 2.5, sc.y, sc.z, -Math.PI / 2); let seen = 'none', most = 0; for (let i = 0; i < 12; i++) { T.idle(0.1); most = Math.max(most, sc.threat); if (sc.ring.visible) seen = colour(sc); } return { seen, threat: +most.toFixed(2), left: sc.left }; };
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; T.idle(0.2);
  const [home, plain] = g.world.schools.filter((x) => x.tier === 's' && !x.bloom && !x.of && x.kind !== 'half' && x !== g.world.schools[0]);
  g.world.take(home); T.idle(0.2); for (let i = 0; i < 8; i++) g.world.revive(home); T.idle(0.2); // an emptied home, its young come back
  out.home6 = look(home, 6); out.home7 = look(home, 7); out.home8 = look(home, 8); out.plain6 = look(plain, 6); out.plain8 = look(plain, 8); out.emptied = !!home.emptied;
  F.snap.reach = reach0; return out; });
check('a fry home shows no ring to a fish short enough to snap its fry (6 and 7 segments), and the normal pale ring from 8; an ordinary small swarm still shows red under 8 and pale from 8',
  s.emptied && s.home6.threat > 0.3 && s.home6.seen === 'none' && s.home7.seen === 'none' && s.home8.seen === '#f2faf7' && s.plain6.seen === '#ff7f96' && s.plain8.seen === '#f2faf7', JSON.stringify(s));

s = await ev(async () => { const g = window.__game, T = window.T, out = {};
  // the count in play: a fish of six owed two, eight young at a home; each one snapped is the next step, the fifth brings the segment back and resolves
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 8; g.run.debt.fry = 0; T.idle(0.2);
  const sc = g.world.schools.find((x) => x.tier === 's' && !x.bloom && !x.kind && x !== g.world.schools[0]); g.world.take(sc); T.idle(0.2); for (let i = 0; i < 8; i++) g.world.revive(sc); T.idle(0.1);
  const steps = []; let last = g.run.caught; g.run.phrase = null; T.put(sc.x, sc.y, sc.z, 0);
  for (let t = 0; t < 8 && steps.length < 7; t += 0.05) { g.sim(0.05, T.none()); if (g.run.caught !== last) { last = g.run.caught; const C = g.fryCrest; steps.push({ k: g.run.phrase?.k, grew: g.run.phrase?.grew, step: g.phraseStep(), fry: g.run.debt.fry, segs: g.run.segs, owner: C.owner, flash: +C.flash.toFixed(2) }); } }
  out.steps = steps;
  // the phrase follows the count, not a clock: left half played for a long while, the next young fish goes on from where it was
  const reach0 = g.FRY.snap.reach; g.FRY.snap.reach = 0.001; /* (nothing snapped meanwhile) */ T.idle(1.5); /* (and what was on its way to the mouth is in) */ g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 9; g.run.debt.fry = 2; T.idle(30); g.FRY.snap.reach = reach0; out.held = g.phraseStep(); g.eat(1, 0, 1, true); out.after = { k: g.run.phrase.k, fry: g.run.debt.fry };
  // past eleven a segment costs more than five: still five notes, the count goes round, and the segment comes back on the resolving top note
  g.run.segs = 16; g.buildFish(16); g.run.debt.whole = 18; g.run.debt.fry = 0; const cost = g.growCost(16); const long = []; for (let i = 0; i < cost; i++) { g.eat(1, 0, 1, true); long.push(g.run.phrase.k + (g.run.phrase.grew ? '!' : '')); } out.long = { cost, ks: long.join(' '), segs: g.run.segs };
  // the notes themselves, in the band's own music on a silent clock: five rising up the scale of the chord it is on, the last the octave over the first
  const M = await import('/game/music.js'), ctx = new OfflineAudioContext(2, 44100 * 4, 44100), m = M.createMusic({ context: ctx }); m.state.log = []; const got = [];
  await m.render(3, (t) => { const i = Math.round(t / 0.05); if (i >= 20 && i <= 28 && i % 2 === 0) { const k = (i - 20) / 2, n = m.fry(k, k === 4), ch = m.chordOf(m.state.bar); got.push({ k, n, bar: m.state.bar, rel: ((n - ch.root) % 12 + 12) % 12, ok: k === 0 ? ((n - ch.root) % 12 + 12) % 12 === 0 : k === 4 ? ch.tones.slice(0, 3).includes(((n - ch.root) % 12 + 12) % 12) : ch.scale.includes(((n - ch.root) % 12 + 12) % 12) }); } });
  out.notes = got.map((x) => x.n); out.inScale = got.every((x) => x.ok); out.oneChord = new Set(got.map((x) => x.bar)).size === 1; out.vibes = m.state.log.filter((e) => e.voice === 'vibes').length;
  return out; });
{ const st = s.steps || [], up = s.notes.every((n, i) => i === 0 || n > s.notes[i - 1]);
  check('each young fry snapped toward the debt plays the next note of a five-note phrase: steps 0 to 4 and the segment back on the fifth, then it starts again; the count is the debt\'s own and waits however long (30 s) a phrase is left; past eleven segments it takes more than one phrase and the segment lands on the resolving note; the notes rise up the band\'s chord, root to octave, and keep rising, in the new chord\'s scale, if the band changes chord under them',
    st.length >= 6 && st.slice(0, 5).map((x) => x.k).join() === '0,1,2,3,4' && st[4].grew === true && st[4].segs === 7 && st.slice(0, 4).every((x) => x.step === x.k + 1 && !x.grew) && st[5].k === 0 && s.held === 2 && s.after.k === 2 && s.after.fry === 3
    && s.long.segs === 17 && s.long.ks.endsWith('4!') && s.long.ks.startsWith('0 1 2 3 4 0') && up && s.notes.length === 5 && s.inScale && up && (!s.oneChord || s.notes[4] - s.notes[0] === 12) && s.vibes >= 7, JSON.stringify(s)); }

s = await ev(() => { const g = window.__game, T = window.T, out = {}, C = g.fryCrest, sp = g.crest, hex = () => sp.material.color.getHexString();
  // the crest in pink, one step a fish toward the next segment, and a flash on the fifth
  const reach0 = g.FRY.snap.reach; g.FRY.snap.reach = 0.001; // (nothing snapped by chance: the count is set by hand)
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.run.charge = 0; g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 8;
  out.steps = []; for (const f of [0, 1, 2, 3, 4]) { g.run.debt.fry = f; T.idle(1.2); out.steps.push({ f, colour: hex(), owner: C.owner, opacity: +sp.material.opacity.toFixed(3), scale: +sp.scale.x.toFixed(3) }); }
  g.eat(1, 0, 1, true); T.idle(0.05); out.flash = { colour: hex(), opacity: +sp.material.opacity.toFixed(3), scale: +sp.scale.x.toFixed(3), segs: g.run.segs };
  T.idle(0.3); out.next = { step: g.phraseStep(), owed: g.owed() }; g.run.debt.whole = g.run.segs; T.idle(2); out.dark = { opacity: +sp.material.opacity.toFixed(3), owner: C.owner, colour: hex() };
  // the gold charge of a full-grown fish, exactly as it was: the same colour, size and light for the same charge, the beat when it is full
  g.run.segs = 26; g.buildFish(26); g.run.debt.whole = 26; out.gold = [];
  for (const c of [0.34, 0.68, 1]) { g.run.charge = c; T.idle(2); const k = g.run.charge, full = k >= 1, beat = full ? 0.5 + 0.5 * Math.sin(g.world.time.value * 7) : 0; out.gold.push({ c, colour: hex(), owner: C.owner, scale: +sp.scale.x.toFixed(3), want: +(0.5 + 0.9 * k + 0.3 * beat).toFixed(3), opacity: +sp.material.opacity.toFixed(2), wantO: +(0.2 + 0.4 * k + 0.2 * beat).toFixed(2) }); }
  // and while charged, nothing of the count takes the sprite (they cannot fight over it)
  g.run.debt.whole = 27; g.run.debt.fry = 3; g.run.charge = 0.5; T.idle(1); out.both = { colour: hex(), owner: C.owner, scale: +sp.scale.x.toFixed(3) };
  g.FRY.snap.reach = reach0; return out; });
{ const st = s.steps; const rising = st.every((x, i) => i === 0 || (x.opacity > st[i - 1].opacity && x.scale > st[i - 1].scale));
  check('the crest counts the fry in pale pink (not the charge\'s gold): dark with none, one step brighter and bigger a fish, a flash brighter than any step when the segment comes back, then dark again; the gold charge of a full-grown fish is exactly as before and keeps the sprite while charged',
    st[0].opacity < 0.01 && st.slice(1).every((x) => x.colour === 'ff9dbd' && x.owner === 'fry') && rising && s.flash.colour === 'ff9dbd' && s.flash.opacity > st[4].opacity && s.flash.scale > st[4].scale && s.flash.segs === 7
    && s.dark.opacity < 0.01 && s.dark.owner === 'charge' && s.dark.colour === 'ffd27a' && s.gold.every((x) => x.colour === 'ffd27a' && x.owner === 'charge' && Math.abs(x.scale - x.want) < 0.02 && (x.c >= 1 || Math.abs(x.opacity - x.wantO) < 0.03)) && s.both.colour === 'ffd27a' && s.both.owner === 'charge' && Math.abs(s.both.scale - 0.95) < 0.01, JSON.stringify(s)); }

// beaten short: the first band's small swarms eaten, then beaten down to the shortest a fish can be, so that nothing left can be wrapped. With the game's own numbers
s = await ev(() => { const g = window.__game, T = window.T, F = g.FRY, out = {};
  const smalls = () => g.world.schools.filter((sc) => sc.tier === 's' && !sc.bloom && !sc.of && sc.kind !== 'half');
  const young = () => smalls().reduce((a, sc) => a + (sc.young || 0), 0);
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; for (const sc of smalls()) g.addFood(g.world.take(sc).length); T.idle(0.2); out.before = g.run.segs;
  g.run.safe = 0; g.bite(g.run.segs - 4, null, null, 'test'); g.run.safe = 1e9; out.short = { segs: g.run.segs, owed: g.owed(), state: g.run.state };
  // away from every emptied home, as long as one young fish takes to come back, and a little more
  const w = g.world, c = w.spawn; let best = null; for (let x = -60; x <= 60; x += 6) for (let z = -60; z <= 60; z += 6) { const px = c.x + x, pz = c.z + z, d = Math.min(...smalls().map((sc) => Math.hypot(w.wrap(sc.x - px), w.wrap(sc.z - pz)))); if (!best || d > best.d) best = { x: px, z: pz, d }; }
  T.put(best.x, w.height(best.x, best.z) + 3, best.z, 0); T.idle(F.back + 1.5);
  out.catchable = w.schools.filter((sc) => sc.left > 0 && !sc.young && sc.can).length; // (sc.can: the body as it is now goes round it: canWrap in world.js)
  out.came = { young: young(), homes: smalls().filter((sc) => sc.young > 0).length };
  // snapped one at a time at a home: each pays the debt
  T.idle(F.back * 2); out.waiting = young(); const c0 = g.run.caught;
  for (let i = 0; i < 60 && g.owed() === 12; i++) { const home = smalls().find((sc) => sc.young > 0); if (!home) break; T.put(home.x, home.y, home.z, 0); T.idle(0.5); } // (the head kept in among them as each ball drifts off; five young fish make a segment at this length)
  out.snapped = { segs: g.run.segs, owed: g.owed(), ate: g.run.caught - c0, left: young() };
  // and however many more, never past the length it had before it was beaten
  g.eat(5000, 0, 5000); out.flood = { segs: g.run.segs, owed: g.owed(), charge: g.run.charge };
  return out; });
check('a fish beaten down to the shortest it can be in the first band, with the small swarms eaten and nothing it can wrap, gets young fry back at every emptied home within one return time, eats them one at a time toward what it lost, and no number of them makes it longer than it was before it was beaten',
  s.before === 16 && s.short.segs === 4 && s.short.owed === 12 && s.short.state === 'play' && s.catchable === 0 && s.came.homes === 5 && s.came.young >= 5 && s.snapped.segs > 4 && s.snapped.owed < 12 && s.flood.segs === s.before && s.flood.owed === 0 && s.flood.charge === 0, JSON.stringify(s));

// the same in the first band built in Node (tools/fry_fn.mjs: world.js, fry.js and the debt as the game runs them, a stand-in fish going round the emptied homes at a plain swim): how long winning it all back takes
{ const { fryRecovery } = await import('./fry_fn.mjs'); const r = []; for (const seed of [4242, 1, 77]) r.push(await fryRecovery({ seed }));
  check('beaten short and going round the emptied homes at a plain swim, a fish wins back all twelve segments it lost in under six minutes (about five), the first young fish back within one return time, and never ends longer than before it was beaten, in three worlds',
    r.every((o) => o.before === 16 && o.owed === 12 && o.catchable === 0 && o.homes === 5 && o.marks.first <= o.FRY.back + 1 && o.minutes !== null && o.minutes < 6 && o.top === o.before && o.segs === o.before && o.waiting === 0),
    JSON.stringify(r.map((o) => ({ seed: o.seed, minutes: o.minutes, marks: o.marks, top: o.top, before: o.before, eaten: o.eatenYoung, came: o.came })))); }

// a different mix each dive, and the reviewer's items at the sand flat and the reef (tools/mix_checks.mjs); on the main page, before it is closed
await mixChecks(ev, check, ROOT);

// ---- the tail that comes off and grows back (tail.js): none of it a rule. What is lost leaves as one piece of the body, the body ends in a stump, growth
// buds from it, the tip comes back once nothing is owed (fry.js's debt; or never, with the stump kept), a hit flinches and marks, and nothing blinks.
// (On the main page, before it is closed. Every run here sets `hush` back to 0: an earlier check leaves it set, and a hushed fish cannot be bitten)
const tailKit = `(() => { const g = window.__game, T = window.T, t = window.__tail;
  const fresh = (segs = 16) => { g.startRun(4242); g.run.hush = 0; for (const h of g.foes.hooks) h.pos.y += 500; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; }
    g.run.segs = segs; g.run.longest = segs; g.run.debt.whole = segs; g.run.debt.food = 0; g.buildFish(segs); T.from(-14, 10, 2.4, 1.9); g.run.safe = 0; T.idle(2); g.run.safe = 0; };
  const parts = () => { const a = g.rig.root.parent.children.find((o) => o.isSkinnedMesh).geometry.attributes.part.array, n = {}; for (const v of a) n[v] = (n[v] || 0) + 1; return n; };
  const bones = () => { g.rig.root.parent.updateMatrixWorld(true); return g.rig.spine.map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld)); };
  return { g, T, t, fresh, parts, bones }; })()`;
s = await ev(async (kit) => { const THREE = await import('three'); window.THREE = THREE; const { g, T, t, fresh, parts, bones } = eval(kit), out = {};
  // a bite of one: one piece of one segment, cut from the body where it was, the body a stump; the count and the time it cannot be hurt as they were
  fresh(16); const before = bones(), dp0 = g.foes.pieces.length;
  g.bite(1, 16, null, 'biter'); const p1 = t.state.pieces.at(-1), at1 = p1.bones.slice(p1.M, p1.N).map((b) => new THREE.Vector3().setFromMatrixPosition(b.matrixWorld));
  out.bite = { segs: g.run.segs, safe: g.run.safe, pieces: t.state.pieces.length, size: p1.N - p1.M, loose: g.foes.pieces.length - dp0, kind: p1.entry.kind, stump: !!parts()[2], tip: !!parts()[3], front: p1.made.mesh.geometry.attributes.part.array.includes(5),
    where: +Math.max(...at1.map((v, i) => v.distanceTo(before[p1.M + i]))).toFixed(4), // the piece's bones start exactly on the tail's
    still: +Math.max(...bones().map((v, i) => v.distanceTo(before[i]))).toFixed(4), wound: t.state.wound }; // and the body left has not moved
  // a cut of four (a saw): one piece of four, clean
  fresh(16); g.bite(4, 12, null, 'cut'); const p2 = t.state.pieces.at(-1); out.cut = { segs: g.run.segs, safe: g.run.safe, size: p2.N - p2.M, n: t.state.pieces.length, wound: t.state.wound };
  // a shed: the piece is the bait, with all the bait's powers; its shell rides on it
  fresh(16); g.run.shells = []; g.giveShell('ring'); const ring = g.run.shells[0].seg; g.run.safe = 0; g.shed(); const p3 = t.state.pieces.at(-1), bait = g.foes.pieces.find((p) => p.kind === 'decoy');
  let shell = false; p3.bones[ring - 1].traverse((o) => { if (o !== p3.bones[ring - 1] && o.isMesh) shell = true; });
  out.shed = { segs: g.run.segs, safe: g.run.safe, boost: g.rig.boost, size: p3.N - p3.M, isBait: bait && bait.model === p3 && p3.entry === bait, life: bait.life, pull: bait.pull, fx: bait.fx, ringSeg: ring, shell, hidden: bait.mesh.material.visible === false, glow: !!bait.glow };
  T.idle(1.5); { const q = bait.pos.clone().add(p3.off); out.shed.follows = +Math.hypot(p3.holder.position.x - q.x, p3.holder.position.z - q.z).toFixed(3); } // (it may be lifted off the bed, never moved along it)
  // the rift's toll: one piece of what it takes, left as the descent begins; the count goes when the band does, as before
  fresh(20); g.guard.debug.fall(); T.idle(0.3); g.run.safe = 1e9; const owed = g.tollOf(20), r = g.world.rift, w = g.world.goal;
  T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - r.step - 5.2, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1);
  const p4 = t.state.pieces.at(-1); out.toll = { owed, state: g.run.state, size: p4 ? p4.N - p4.M : 0, drawn: g.rig.spine.length, segs: g.run.segs }; T.idle(2.6); out.toll.after = g.run.segs; out.toll.floor = g.run.floor; out.toll.owedAfter = g.owed(); out.toll.tipBack = !t.state.stumped; // (a price, not owed: the tip buds back)
  return out; }, tailKit);
check('a bite of one leaves as one piece of one segment cut from the body where it was (the body left unmoved), in place of the bits of debris; the body ends in a stump with a wound; the count and the second and a half it cannot be hurt are as they were',
  s.bite.segs === 15 && s.bite.safe === 1.5 && s.bite.pieces === 1 && s.bite.size === 1 && s.bite.loose === 1 && s.bite.kind === 'debris' && s.bite.stump && !s.bite.tip && s.bite.front && s.bite.where < 0.002 && s.bite.still < 0.002 && s.bite.wound === 'torn', JSON.stringify(s.bite));
check('a cut of four leaves as one piece of four, clean; a shed tail is one piece of three and is the bait itself, every power of the bait kept (the Ring\'s shell riding on its segment of it), and it goes where the bait goes',
  s.cut.segs === 12 && s.cut.safe === 1.5 && s.cut.size === 4 && s.cut.n === 1 && s.cut.wound === 'clean' && s.shed.segs === 13 && s.shed.safe === 0.9 && s.shed.boost > 1.5 && s.shed.size === 3 && s.shed.isBait && s.shed.life === 14 && s.shed.pull === 44 && s.shed.fx === 'ring' && s.shed.shell && s.shed.hidden && s.shed.glow && s.shed.follows <= 0.002, JSON.stringify([s.cut, s.shed]));
check('the rift\'s toll leaves as one piece of what it takes as the descent begins, and the count goes when the next band opens, as before',
  s.toll.state === 'descend' && s.toll.size === s.toll.owed && s.toll.owed === 5 && s.toll.drawn === 15 && s.toll.segs === 20 && s.toll.after === 15 && s.toll.floor === 1 && s.toll.owedAfter === 0 && s.toll.tipBack, JSON.stringify(s.toll));
s = await ev(async (kit) => { const { g, T, t, fresh, parts, bones } = eval(kit), out = {};
  const grow = (k) => { g.run.segs += k; g.buildFish(g.run.segs); g.run.longest = Math.max(g.run.longest, g.run.segs); };
  // growth of one and of three from a stump: counted at once, buds drawn, whole within 1.4 s, pale for a while after; no joint jumps as a bud starts
  fresh(16); g.bite(2, 16, null, 'biter'); T.idle(8); g.run.safe = 0; const b0 = bones(); grow(1);
  out.one = { segs: g.run.segs, joints: g.rig.joints.length - 1, buds: t.state.buds.length, still: +Math.max(...bones().slice(0, 14).map((v, i) => v.distanceTo(b0[i]))).toFixed(4) };
  T.idle(0.5); out.one.half = +t.U.uTailG.value[0].toFixed(2); T.idle(0.55); out.one.done = t.state.buds.length; out.one.pale = +t.U.uFresh.value.reduce((m, v) => Math.max(m, v.y), 0).toFixed(2); T.idle(4); out.one.coloured = +t.U.uFresh.value.reduce((m, v) => Math.max(m, v.y), 0).toFixed(2);
  fresh(16); g.bite(4, 12, null, 'cut'); T.idle(8); grow(3); out.three = { segs: g.run.segs, buds: t.state.buds.length }; T.idle(0.3); out.three.under = t.state.buds.length; out.three.g = t.U.uTailG.value.slice(0, 3).map((x) => +x.toFixed(2)); T.idle(1.15); out.three.done = t.state.buds.length;
  // the tip: back only once nothing is owed (here grown back by hand to the length it had: the never-hurt fish is that long), budding last; with the stump kept, never
  fresh(16); g.bite(2, 16, null, 'biter'); T.idle(3); grow(1); out.tip = { at15: !!parts()[3], stumped15: t.state.stumped }; grow(1); out.tip.at16 = !!parts()[3]; out.tip.stumped16 = t.state.stumped; out.tip.lastBud = t.state.buds.at(-1)?.i;
  const M = await import('/game/tail.js'); M.TAIL.tip = 'stump';
  fresh(16); g.bite(2, 16, null, 'biter'); T.idle(3); let ever = false; for (let i = 0; i < 6; i++) { grow(1); T.idle(0.3); ever ||= !!parts()[3]; } out.kept = { segs: g.run.segs, ever, stumped: t.state.stumped, end: !!parts()[2] };
  M.TAIL.tip = 'regrow';
  return out; }, tailKit);
check('growth of one is counted at once and buds from the stump, whole within a second and a half and pale for a few seconds after; no joint moves as it starts; three bud one after another and are all whole within 1.4 s',
  s.one.segs === 15 && s.one.joints === 15 && s.one.buds === 1 && s.one.still < 0.002 && s.one.half > 0.2 && s.one.half < 0.9 && s.one.done === 0 && s.one.pale > 0.5 && s.one.coloured === 0
  && s.three.segs === 15 && s.three.buds === 3 && s.three.under === 3 && s.three.g[0] > s.three.g[1] && s.three.g[1] > s.three.g[2] && s.three.done === 0, JSON.stringify(s));
check('the tip grows back, budding last, only when nothing is owed any more; with the stump kept, it never does',
  !s.tip.at15 && s.tip.stumped15 && s.tip.at16 && !s.tip.stumped16 && s.tip.lastBud === 16 && s.kept.segs === 20 && !s.kept.ever && s.kept.stumped && s.kept.end, JSON.stringify(s));
s = await ev(async (kit) => { const { g, T, t, fresh, parts, bones } = eval(kit), out = {};
  // nothing blinks: every frame of the time it cannot be hurt, the fish and its materials are drawn, and the calm sign is on, steady, then goes
  fresh(16); g.bite(1, 16, null, 'biter'); const mesh = g.rig.root.parent.children.find((o) => o.isSkinnedMesh), mats = [...new Set(mesh.material)];
  const seen = [], sign = []; for (let i = 0; i < 100; i++) { g.sim(1 / 60, T.none()); seen.push(mesh.visible && mats.every((m) => m.visible && m.opacity === 1)); sign.push(+t.U.uTailF.value.x.toFixed(3)); }
  out.calm = { drawn: seen.every(Boolean), first: sign.slice(10, 60).every((x) => x === 1), steps: Math.max(...sign.slice(1).map((x, i) => Math.abs(x - sign[i]))), after: sign.at(-1), safe: +g.run.safe.toFixed(2) };
  // the marks: a sting a pale band where it touched; a bite torn; a saw clean; a crushing blow the end bent for a moment
  fresh(16); g.bite(1, 8, null, 'sting'); T.idle(0.2); out.sting = { band: t.U.uBand.value.map((b) => [b.x, +b.z.toFixed(2)]).filter((b) => b[1] > 0), wound: t.state.wound }; T.idle(4.5); out.sting.faded = t.U.uBand.value.every((b) => b.z === 0);
  fresh(16); g.bite(2, 14, null, 'biter'); out.torn = t.state.wound;
  fresh(16); g.bite(2, 14, null, 'cut'); out.clean = t.state.wound;
  fresh(16); g.bite(2, 14, null, 'crush'); T.idle(0.25); const bent = () => { const B = bones(), J = g.rig.joints; return +B.at(-1).distanceTo(J[J.length - 2]).toFixed(3); }; out.crush = { wound: t.state.wound, bent: bent() }; T.idle(1.5); out.crush.after = bent();
  out.keepers = ['keeper', 'shearer', 'lamplighter', 'warden', 'mine', 'hook', 'sum'].map((k) => t.markOf(k)).join();
  // the Cap still takes a bite whole: nothing lost, no piece, a flinch
  fresh(16); g.giveShell('cap'); const n0 = t.state.pieces.length; g.bite(2, 16, null, 'biter'); out.cap = { segs: g.run.segs, pieces: t.state.pieces.length - n0, flinch: t.state.flinch.length };
  return out; }, tailKit);
check('nothing blinks while the fish cannot be hurt: it is drawn every frame, the calm sign is on and steady and goes out with the last of that time, which is as long as it was',
  s.calm.drawn && s.calm.first && s.calm.steps < 0.15 && s.calm.after === 0 && s.calm.safe === 0, JSON.stringify(s.calm));
check('each kind of hit leaves its own mark: a sting a pale band on the joints it touched, which fades; a bite a torn end; a saw a clean one; a crushing blow the end bent for a moment',
  s.sting.band.length === 1 && s.sting.band[0][0] === 8 && s.torn === 'torn' && s.clean === 'clean' && s.crush.wound === 'crush' && s.crush.bent > 0.15 && s.crush.after < 0.05 && s.sting.faded
  && s.keepers === 'crush,clean,torn,crush,sting,torn,torn' && s.cap.segs === 16 && s.cap.pieces === 0 && s.cap.flinch === 1, JSON.stringify(s));
s = await ev(async (kit) => { const THREE = await import('three'); const { g, T, t, fresh, parts } = eval(kit), out = {};
  const worn = () => { const on = []; g.rig.spine.forEach((b, k) => { for (const o of b.children) if (o.isMesh) on.push(k + 1); }); return on; }; // segments that carry a shell's model, as drawn
  // George, 27 Nov: shells sit on segments, a bitten segment takes its shell, nothing slides down; the stump is the look of length owed
  fresh(16); g.run.shells = []; g.giveShell('ring'); g.giveShell('fan'); out.before = { shells: g.run.shells.map((x) => x.seg).sort((a, b) => a - b), drawn: worn() };
  g.bite(2, 16, null, 'biter'); out.bitten = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped, shells: g.run.shells.map((x) => x.seg), drawn: worn(), onPiece: t.state.pieces.at(-1).bones.some((b) => b.children.some((o) => o.isMesh)) };
  T.idle(2); g.run.safe = 0; g.eat(2, 0, 2); out.part = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped }; // young fry: a part of a segment, still owed
  g.eat(5000, 0, 5000); out.paid = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped, lastBud: t.state.buds.at(-1)?.i, shells: g.run.shells.map((x) => x.seg), drawn: worn() };
  T.idle(1.5); out.paid.tip = !!parts()[3]; out.paid.stump = !!parts()[2];
  // a cleaning station's segment counts as one won back: bitten by two, the station's one leaves one owed and the stump; a second makes it whole
  fresh(16); g.bite(2, 16, null, 'biter'); T.idle(2); g.run.safe = 0; const mend = () => { g.run.segs += 1; g.buildFish(g.run.segs); T.idle(0.1); }; // (what world.js's station hands main.js: one segment, no food)
  mend(); out.station = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped }; mend(); out.station.after = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped };
  // food while owed: the never-hurt fish eats it too, so what is owed mostly stays (a short fish pays a little less a segment), and the stump with it
  fresh(12); g.bite(2, 12, null, 'biter'); T.idle(2); g.run.safe = 0; g.eat(60, 0.5); T.idle(1.5); out.food = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped, tip: !!parts()[3] };
  // a shed with nothing owed: not owed back, so the tip buds back from the stump at once; its shell went with the bait and is not handed back
  fresh(16); g.run.shells = []; g.giveShell('ring'); const ring = g.run.shells[0].seg; g.run.safe = 0; g.shed();
  out.shed = { ring, segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped, bud: t.state.buds.at(-1)?.i, shells: g.run.shells.length, drawn: worn() }; T.idle(1.5); out.shed.tip = !!parts()[3]; out.shed.shells2 = g.run.shells.length;
  // a shed while owed: the stump stays
  fresh(16); g.bite(2, 16, null, 'biter'); T.idle(2); g.run.safe = 0; g.shed(); out.shedOwed = { segs: g.run.segs, owed: g.owed(), stumped: t.state.stumped };
  // the twins drawn with the fish (the pink ghost behind things, the skeleton, the wire) carry the tail's shape
  { const m = g.rig.root.parent.children.filter((o) => o.isSkinnedMesh); out.twins = m.length >= 4 && m.every((o) => o.geometry === m[0].geometry) && m.slice(1).every((o) => typeof o.material.onBeforeCompile === 'function' && String(o.material.onBeforeCompile).includes('form')); }
  return out; }, tailKit);
check('the stump agrees with the debt: a bite leaves it while anything is owed, young fry that win the length back bring the tip back (budding last), and after food (which the never-hurt fish eats too) it is there exactly while something is still owed; a cleaning station\'s segment is a real one won back',
  s.bitten.segs === 14 && s.bitten.owed === 2 && s.bitten.stumped && s.part.owed === 2 && s.part.stumped && s.paid.segs === 16 && s.paid.owed === 0 && !s.paid.stumped && s.paid.lastBud === 16 && s.paid.tip && !s.paid.stump
  && s.station.segs === 15 && s.station.owed === 1 && s.station.stumped && s.station.after.owed === 0 && !s.station.after.stumped && s.food.stumped === s.food.owed > 0 && s.food.tip === !s.food.stumped
  && s.shedOwed.segs === 11 && s.shedOwed.owed === 2 && s.shedOwed.stumped && s.twins, JSON.stringify(s));
check('shells stay where they sit: a bitten segment takes its shell with it on the piece, the gap stays, and the tip growing back hands no shell back and moves none; a shell shed with the tail stays with the bait',
  JSON.stringify(s.before.shells) === '[12,15]' && JSON.stringify(s.before.drawn) === '[12,15]' && JSON.stringify(s.bitten.shells) === '[12]' && JSON.stringify(s.bitten.drawn) === '[12]' && s.bitten.onPiece
  && JSON.stringify(s.paid.shells) === '[12]' && JSON.stringify(s.paid.drawn) === '[12]'
  && s.shed.ring === 15 && s.shed.segs === 13 && s.shed.owed === 0 && !s.shed.stumped && s.shed.bud === 13 && s.shed.tip && s.shed.shells === 0 && s.shed.shells2 === 0 && s.shed.drawn.length === 0, JSON.stringify(s));

// ---- discs (discs.js): found in the ruins, stuck to the body, drawn as a coat, knocked off by a bite and grabbed back, gone if left; nothing about
// them costs or pays length; a keeper's fall pays them out; the Workbench gives them
s = await ev(() => { const g = window.__game, T = window.T, D = g.discs, out = {};
  g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; T.idle(0.3);
  const lying = () => D.debug.loose.filter((l) => l.mode === 'lie' && l.placed);
  out.band0 = { lying: lying().length, kinds: [...new Set(lying().map((l) => l.kind))].sort(), count: D.count };
  // swim the body over one: it sticks, the coat shows it
  { const l = lying().find((x) => x.from === 'column') || lying()[0], segs = g.run.segs; T.put(l.x, l.y + 0.6, l.z, 0); g.sim(0.05, T.none()); const j = g.rig.joints[4]; T.put(g.rig.pos.x + l.x - j.x, l.y + 0.5, g.rig.pos.z + l.z - j.z, 0); g.sim(0.6, T.none()); // (it flies to the body first: the magnet)
    out.took = { count: D.count, drawn: D.drawn, gone: !D.debug.loose.includes(l), kind: D.debug.coat.some((d) => d.kind === l.kind), segs: g.run.segs === segs, said: g.said?.has?.('disc') ?? null }; }
  // the count and the coat agree, up to the cap; every disc drawn lies on the body
  { const segs = g.run.segs; D.give(49); g.sim(0.1, T.none()); out.fifty = { count: D.count, drawn: D.drawn };
    const m = new g.THREE.Matrix4(), p = new g.THREE.Vector3(); let far = 0; for (let i = 0; i < D.drawn; i++) { D.debug.coatMesh.getMatrixAt(i, m); p.setFromMatrixPosition(m); let best = 9; for (const j of g.rig.joints) best = Math.min(best, p.distanceTo(j)); far = Math.max(far, best); } out.fifty.far = +far.toFixed(3);
    D.give(400); g.sim(0.1, T.none()); out.cap = { count: D.count, drawn: D.drawn, cap: g.DISCS.coat.cap, segs: g.run.segs === segs }; D.debug.coat.length = 0; D.give(60); g.sim(0.1, T.none()); }
  // a bite: the discs near it and on what is lost burst off and drift down; the body is one shorter by the bite alone
  { const segs = g.run.segs, had = D.count; g.run.safe = 0; g.run.hush = 0; g.bite(1, 8, null, 'biter'); g.sim(0.3, T.none());
    out.bite = { had, count: D.count, drifting: D.debug.drifting(), segs: g.run.segs, was: segs };
    // swoop back through them: the head and body over where they are
    g.run.safe = 1e9; g.sim(0.6, T.none()); let back = 0; for (let k = 0; k < 6 && D.debug.drifting(); k++) { const l = D.debug.loose.find((x) => x.settle === 'drift'); if (!l) break; T.put(l.x, l.y, l.z, k); g.sim(0.4, T.none()); } g.sim(0.6, T.none());
    out.grab = { count: D.count, regained: D.debug.stats.regained, drifting: D.debug.drifting() }; }
  // left alone, they are gone after a few seconds
  { g.run.safe = 0; g.run.hush = 0; g.bite(1, 6, null, 'biter'); g.sim(0.2, T.none()); const left = D.count, n = D.debug.drifting(); g.run.safe = 1e9; T.from(30, 30, 3); g.sim(g.DISCS.bite.life + 1, T.none()); out.gone = { left, drifting: n, after: D.debug.drifting(), count: D.count }; }
  // a tail shed on purpose is not a bite: its discs move up onto the body, none lost
  { D.debug.coat.length = 0; D.give(80); g.run.segs = 16; g.buildFish(16); g.sim(0.1, T.none()); const had = D.count; g.run.safe = 0; g.shed(); g.sim(0.2, T.none()); out.shed = { had, count: D.count, drifting: D.debug.drifting(), onBody: D.debug.coat.every((d) => d.seg < g.run.segs), segs: g.run.segs }; }
  // the disc kinds go by depth: the third band has jade and silver, no copper-only rim
  { g.enterFloor(2, false); T.idle(0.5); out.band2 = { kinds: [...new Set(lying().map((l) => l.kind))].sort(), lying: lying().length }; g.enterFloor(0, false); T.idle(0.5); }
  // the Keeper's fall pays out discs that settle and lie to be taken
  { const before = D.debug.loose.filter((l) => !l.placed && l.settle === 'lie').length; g.guard.debug.fall(); g.sim(5, T.none()); out.keeper = { paid: D.debug.loose.filter((l) => !l.placed && l.settle === 'lie' && l.mode === 'lie').length - before, done: g.guard.done }; }
  // the Workbench
  { D.debug.coat.length = 0; window.__leaf?.show?.('work'); document.getElementById('dev-discs20').click(); const a = D.count; document.getElementById('dev-discscatter').click(); g.sim(0.2, T.none()); out.tools = { give: a, after: D.count, drifting: D.debug.drifting() > 0, segs: g.run.segs }; g.setPaused?.(false); }
  g.startRun(4242); out.fresh = D.count; return out; });
check('discs lie in the ruins of the first band, copper with some mother-of-pearl (and coral or gold now and then), as many as DISCS.lying says; swimming the body over one takes it: it is drawn on the coat, the count and the coat agree, and nothing changes length',
  s.band0.lying === 64 && s.band0.kinds.includes('copper') && s.band0.kinds.every((k) => ['copper', 'pearl', 'coral', 'gold'].includes(k)) && s.band0.count === 0 && s.took.count >= 1 && s.took.count <= 4 && s.took.drawn === s.took.count && s.took.gone && s.took.kind && s.took.segs, JSON.stringify(s));
check('the coat: every disc carried is drawn on the body, lying on its skin, up to the cap (more are counted but not drawn); the third band holds jade and silver', s.fifty.count === s.took.count + 49 && s.fifty.drawn === s.fifty.count && s.fifty.far < 0.45 && s.cap.drawn === s.cap.cap && s.cap.count === s.fifty.count + 400 && s.cap.segs
  && s.band2.kinds.includes('jade') && s.band2.kinds.includes('silver') && s.band2.lying === 80, JSON.stringify(s));
check('a bite knocks the discs off the bitten part (a quarter of the coat at least) and they drift down; swooping back through them takes them again; left alone they are gone after a few seconds; the bite costs its one segment and the discs none',
  s.bite.count <= s.bite.had * 0.75 && s.bite.drifting === s.bite.had - s.bite.count && s.bite.segs === s.bite.was - 1 && s.grab.regained > 0 && s.grab.count > s.bite.count && s.gone.drifting > 0 && s.gone.after === 0 && s.gone.count === s.gone.left, JSON.stringify(s));
check('a tail shed on purpose keeps its discs (they move up onto the body); the Keeper\'s fall pays discs out to lie on the bed; the Workbench gives twenty and scatters them; a new dive starts with none',
  s.shed.count === s.shed.had && s.shed.drifting === 0 && s.shed.onBody && s.shed.segs === 13 && s.keeper.done && s.keeper.paid === (await ev(() => window.__game.DISCS.pay.keeper)) && s.tools.give === 20 && s.tools.after < 20 && s.tools.drifting && s.fresh === 0, JSON.stringify(s));

// ---- the disc magnet (discs.js, DISCS.magnet), the offering's thrown discs (DISCS.offering), and nothing paid lost to the rift (tools/magnet_checks.mjs)
await magnetChecks(ev, check);

// ---- the Keeper's bribe (bribe.js): the Workbench takes the fish to his stone with his price, and a stop there pays exactly it and opens the rift;
// his fight's own bribe checks are in test_boss.mjs. The stone is not part of the world: every band's fingerprint is checked elsewhere in this suite
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } g.run.safe = 0; g.run.hush = 0; T.idle(0.2);
  const btn = document.getElementById('dev-keeperstone'), label = btn && btn.textContent; btn.click(); T.idle(0.3); const b = window.__bribe, st = b.debug.at(), d = Math.hypot(g.rig.snout.x - st.x, g.rig.snout.z - st.z), had = g.discs.count, met = g.guard.state.met;
  for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, dd = Math.hypot(dx, dz); if (dd < 0.6) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 0 }); } T.idle(2);
  const out = { label, d: +d.toFixed(1), had, met, left: g.discs.count, bribed: g.guard.bribed, open: g.guard.seal.state.open >= 0, metAfter: g.guard.state.met, again: (btn.click(), document.getElementById('dev-msg').textContent) }; g.startRun(4242); return out; });
check('the Workbench’s “Go to the Keeper’s stone, with 40 discs” puts the fish by his stone with his price; stopping over it pays exactly that, opens the rift and starts no fight',
  /Keeper.s stone, with 40 discs/.test(s.label) && s.d < 14 && s.had === 40 && !s.met && s.left === 0 && s.bribed && s.open && !s.metAfter && /paid already/.test(s.again), JSON.stringify(s));

// ---- the octopus's garden (garden.js): placed in the first band; he is there and harmless; a rearrangement moves exactly the shells asked and
// nothing else, takes the fee, is refused without enough discs and undone for nothing by swimming off; a bite still leaves its gap; the idle show waits
await ev(() => { const g = window.__game, T = window.T;
  window.GD = {
    fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      g.dropShells(); for (const t of shells) g.giveShell(t); g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, T.none()); return window.__garden; },
    outside(d = 9) { const P = window.__garden.plan, o = window.__garden.debug.off, x = P.x + o.x + Math.sin(P.facing) * d, z = P.z + o.z + Math.cos(P.facing) * d; T.put(x, g.world.height(x, z) + 2, z, P.facing + Math.PI); g.sim(0.5, T.none()); },
    where(kind, i) { const G = window.__garden, w = G.debug.where(kind, i), o = G.debug.off; return { x: w.x + o.x, z: w.z + o.z }; },
    // swim the head there at the slowest swim, let go within half a metre, let it be
    to(kind, i, wait = 1.5) { const w = this.where(kind, i); for (let t = 0; t < 14; t += 1 / 30) { const h = g.rig.snout, dx = w.x - h.x, dz = w.z - h.z, d = Math.hypot(dx, dz); if (d < 0.5) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); } g.sim(wait, T.none()); },
    work() { const G = window.__garden; for (let t = 0; t < 40 && (G.state.jobs.length || G.debug.octo.job); t += 0.25) g.sim(0.25, T.none()); },
    shells: () => g.run.shells.map((s) => `${s.type}@${s.seg}`).sort().join(' '),
  }; });
s = await ev(() => { const g = window.__game, T = window.T, GD = window.GD, out = {}; const G = new Proxy({}, { get: (_, k) => window.__garden[k] }); // (a new dive makes a new garden: always the one there now)
  const G0 = GD.fresh(); out.has = !!G0; if (!G0) return out; const P = G0.plan, s0 = g.world.spawn;
  out.plan = { R: P.R, outer: Math.max(Math.abs(P.x - s0.x), Math.abs(P.z - s0.z)) > 72 + P.R, rift: +g.world.rift.in(P.x, P.z).toFixed(1), keeper: +Math.hypot(P.x - g.world.keeperGround.x, P.z - g.world.keeperGround.z).toFixed(1),
    quiet: Math.min(...g.world.quiet.places.map((q) => Math.hypot(P.x - q.x, P.z - q.z) - q.R)), dishes: P.dishes.length, octo: 0 };
  g.scene.traverse((x) => { if (x.name === 'octopus') out.plan.octo++; });
  // harmless: the fish swims back and forth through his garden at a sprint and lies over him; nothing is lost, he stays in his garden
  { g.run.safe = 0; const segs = g.run.segs, O = G.debug.octo; let far = 0; GD.outside(12);
    for (let k = 0; k < 4; k++) { const w = GD.where('den'); for (let t = 0; t < 4; t += 1 / 30) { const h = g.rig.snout, dx = w.x - h.x + (k % 2 ? 6 : -6) * Math.cos(P.facing), dz = w.z - h.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: true }); far = Math.max(far, Math.hypot(O.x - P.x, O.z - P.z)); } }
    out.harmless = { segs: g.run.segs === segs, far: +far.toFixed(2), mode: G.state.mode }; g.run.safe = 1e9; GD.outside(12); g.sim(3, T.none()); }
  // a whole visit: ask, take the shell at the tail end (dish 6, segment 21) and put it at the head (dish 0); swap two; done
  { GD.fresh(); GD.outside(); const before = GD.shells(), purse = g.discs.count; GD.to('den', 0, 3.5); out.asked = { mode: G.state.mode, hidden: [...G.state.hidden].length };
    GD.to('dish', 6); GD.to('dish', 0); GD.work(); GD.to('dish', 4); GD.to('dish', 5); GD.work(); out.plan2 = G.state.cur.map((t) => t || '-').join(' '); out.during = GD.shells() === before;
    GD.to('den', 0, 6); out.visit = { before, after: GD.shells(), paid: purse - g.discs.count, mode: G.state.mode, fee: g.OCTOGARDEN?.fee ?? 5, hidden: [...G.state.hidden].length, drawn: g.rig.spine.map((b) => b.children.filter((c) => c.isMesh && c.visible).length).reduce((a, b) => a + b, 0) }; }
  // swum off in the middle: as they were, nothing paid
  { GD.fresh(); GD.outside(); const before = GD.shells(), purse = g.discs.count; GD.to('den', 0, 3.5); GD.to('dish', 6); GD.to('dish', 0); GD.work(); GD.outside(18); g.sim(4, T.none());
    out.cancel = { before, after: GD.shells(), paid: purse - g.discs.count, mode: G.state.mode, hidden: [...G.state.hidden].length }; }
  // nothing moved: done for nothing
  { GD.fresh(); GD.outside(); const purse = g.discs.count; GD.to('den', 0, 3.5); GD.outside(1.2); GD.to('den', 0, 5); out.nothing = { paid: purse - g.discs.count, mode: G.state.mode }; }
  // too few discs: refused, nothing moves
  { GD.fresh(22, ['horn', 'fan'], 3); GD.outside(); const before = GD.shells(); GD.to('den', 0, 3.5); out.poor = { mode: G.state.mode, refused: G.state.refused, after: GD.shells() === before, discs: g.discs.count, blink: G.state.blinked }; }
  // a shell taken up and let go of over the same dish is left; a stop over a dish past the body's end does nothing; passing over dishes without stopping does nothing
  { GD.fresh(16, ['horn', 'fan'], 30); GD.outside(); GD.to('den', 0, 3.5); const cur = G.state.cur.join(); GD.to('dish', 4); const took = G.state.sel; GD.outside(1.2); GD.to('dish', 4); const left = G.state.sel;
    GD.to('dish', 7); const beyond = G.state.cur.join() === cur && G.state.sel === null;
    const w = GD.where('dish', 2), v = GD.where('dish', 5); let t = 0; for (; t < 6; t += 1 / 30) { const h = g.rig.snout, dx = v.x - h.x, dz = v.z - h.z, d = Math.hypot(dx, dz); if (d < 0.3) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.6 }); }
    out.careful = { took, left, beyond, passed: G.state.cur.join() === cur && G.state.sel === null && !G.state.jobs.length, w: !!w }; GD.outside(18); g.sim(4, T.none()); }
  // the coat: a stop over his hoard lays it another way, for nothing
  { GD.fresh(16, [], 40); GD.outside(); const purse = g.discs.count, was = g.discs.style; GD.to('hoard', 0, 2); out.coat = { was, now: g.discs.style, purse: g.discs.count === purse, restyles: G.state.restyles }; }
  // the idle show waits while the fish is with him
  return out; });
check('the octopus\'s garden is in the first band: in the outer ring, clear of the rift, the Keeper\'s ground and the quiet places, with a dish for each place a shell can ride, and one octopus in it',
  s.has && s.plan.outer && s.plan.rift < -10 && s.plan.keeper > 30 && s.plan.quiet > 5 && s.plan.dishes === 8 && s.plan.octo === 1, JSON.stringify(s.plan));
check('he is harmless: a fish sprinting back and forth through his garden loses nothing, and he never leaves it', s.harmless.segs && s.harmless.far < 5 && s.harmless.mode === 'idle', JSON.stringify(s.harmless));
check('a visit: a stop over his den lays the shells out in his dishes (the body\'s own hidden); the tail\'s shell moved to the head and two swapped are what is put back, nothing else moves, the fee is taken once, and every shell is drawn on the body again',
  s.asked.mode === 'open' && s.asked.hidden === 3 && s.during && s.plan2 === 'horn - - - fan spire - -' && s.visit.before === 'fan@18 horn@21 spire@15' && s.visit.after === 'fan@15 horn@3 spire@18' && s.visit.paid === 5 && s.visit.mode === 'idle' && s.visit.hidden === 0 && s.visit.drawn === 3, JSON.stringify({ asked: s.asked, plan2: s.plan2, visit: s.visit }));
check('swimming off in the middle puts them back as they were, for nothing; a visit that moved nothing costs nothing; with too few discs he refuses: nothing moves, nothing is taken, the rings blink',
  s.cancel.after === s.cancel.before && s.cancel.paid === 0 && s.cancel.mode === 'idle' && s.cancel.hidden === 0 && s.nothing.paid === 0 && s.nothing.mode === 'idle' && s.poor.mode === 'idle' && s.poor.refused === 1 && s.poor.after && s.poor.discs === 3 && s.poor.blink, JSON.stringify({ cancel: s.cancel, nothing: s.nothing, poor: s.poor }));
check('no shell moves that was not meant to: a shell taken up and stopped over again is left where it was, a dish past the body\'s end takes nothing, and swimming over dishes without stopping does nothing; a stop over his hoard restyles the coat for nothing',
  s.careful.took === 4 && s.careful.left === null && s.careful.beyond && s.careful.passed && s.coat.was === 'scattered' && s.coat.now === 'stripes' && s.coat.purse && s.coat.restyles === 1, JSON.stringify({ careful: s.careful, coat: s.coat }));
s = await ev(async () => { const g = window.__game, T = window.T, GD = window.GD, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
  GD.fresh(16, ['horn'], 10); GD.outside(); GD.to('den', 0, 0.2); g.setPaused(false); window.__hold = false; const away = g.QUIET.away; g.QUIET.away = 0.5; g.adrift.allow = true;
  await wait(2500); out.inGarden = g.adrift.on; window.__hold = true; g.adrift.stop?.(); GD.outside(40); g.sim(3, T.none()); window.__hold = false; await wait(2500); out.away = g.adrift.on; window.__hold = true; g.adrift.stop?.();
  g.QUIET.away = away; g.adrift.allow = false;
  // a bite still leaves its gap: shells at 6, 9 and 12; the tail bitten; 12's shell goes and the others stay where they were; grown back, 12 is empty
  GD.fresh(12, ['horn', 'fan', 'spire'], 0); const before = GD.shells(); g.run.safe = 0; g.run.hush = 0; g.bite(1, 12, null, 'biter'); g.sim(0.3, T.none()); const bitten = GD.shells(); g.run.segs = 13; g.buildFish(13); g.sim(0.2, T.none());
  out.gap = { before, bitten, grown: GD.shells() }; g.run.safe = 1e9; return out; });
check('the idle show waits while the fish is in his garden, and starts again away from it; a bite still leaves its gap (the shells do not slide, growing back hands nothing back)',
  s.inGarden === false && s.away === true && s.gap.bitten === s.gap.before.split(' ').filter((x) => !x.endsWith('@12')).join(' ') && s.gap.grown === s.gap.bitten, JSON.stringify(s));

// ---- the first band's young Tail-biters (foes.js, BITERS.young; the component 'youngbiter' in npc.js)
{ const { youngLayout } = await import('./biters_fn.mjs'); const r = await youngLayout({ worlds: 60 }), G = r.grade;
  check('the first band has six young Tail-biters in every world (sixty, each with and without the nursery), in three pairs along the way to the rift, the first pair about 30 m out; none within its reach and 6 m of the nursery (its lessons and its way from the first hoop), the octopus\'s garden out of its reach, the Keeper\'s stone out of where it roams, 30 m or more from the middle of the Keeper\'s ground; the nearest to the start is reported',
    r.count[6] === 120 && r.want === 6 && !r.bad.length && r.near.start >= 20 && r.pairs[0].near >= 20 && r.pairs.every((p, i) => i === 0 || p.far > r.pairs[i - 1].far) && r.near.nursery > r.reach + 6 && r.near.garden > r.reach && r.near.stone > 19 && r.near.keeper >= 30 && r.near.apart >= 16 && r.near.rift >= 18,
    JSON.stringify({ ...r, bad: r.bad.slice(0, 5) }));
  check('a young Tail-biter hunts a little faster than the fish\'s plain swim and slower than a grown one, from 20 s into the band, takes one segment a bite, and still gives up after 4 s and rests 5',
    G.hunt > G.swim && G.hunt < G.grownHunt && G.hunt < G.sprint && G.wake === 20 && G.bite === 1 && G.chase === 4 && G.rest === 5, JSON.stringify(G)); }
s = await ev(() => { const g = window.__game; const look = (b) => { const geo = b.actor.body.geometry; geo.computeBoundingBox(); const bb = geo.boundingBox, c = geo.attributes.color; let l = 0; for (let i = 0; i < c.count; i++) l += 0.2126 * c.getX(i) + 0.7152 * c.getY(i) + 0.0722 * c.getZ(i);
    return { id: b.actor.id, len: +(bb.max.z - bb.min.z).toFixed(3), tall: +(bb.max.y - bb.min.y).toFixed(3), light: +(l / c.count).toFixed(3), grade: Object.keys(g.BITERS).find((k) => g.BITERS[k] === b.grade) }; };
  g.startRun(4242); g.sim(0.2); const young = g.foes.biters.map(look), stations = g.world.react.stations.length, reef = !!g.world.quiet?.reef;
  const deep = []; for (const band of [1, 2, 3, 4]) { g.enterFloor(band, false); g.sim(0.1); deep.push({ band, n: g.foes.biters.length, ids: [...new Set(g.foes.biters.map((b) => b.actor.id))].join(), grades: [...new Set(g.foes.biters.map((b) => Object.keys(g.BITERS).find((k) => g.BITERS[k] === b.grade)))].join(), stations: g.world.react.stations.length }); }
  g.enterFloor(1, false); g.sim(0.1); const grown = look(g.foes.biters[0]); return { young, grown, stations, reef, deep }; });
check('a young Tail-biter is the grown one\'s model at about 60% of its size and paler; the first band keeps its one station, the reef\'s; bands 2 to 5 have their grown ones as before, each with its station',
  s.young.length === 6 && s.young.every((y) => y.id === 'youngbiter' && y.grade === 'young' && Math.abs(y.len / s.grown.len - 0.6) < 0.01 && Math.abs(y.tall / s.grown.tall - 0.6) < 0.01 && y.light > s.grown.light * 1.2) && s.grown.id === 'biter'
  && s.stations === 0 && s.reef && s.deep.map((d) => `${d.n}${d.ids}${d.grades}${d.stations}`).join(' ') === '3bitergrown1 5bitergrown1 6bitergrown1 6bitergrown1', JSON.stringify(s));
// not hunted in the band's first 20 s: a fish that swims straight from the start to the nearest one's home and waits by it is not hunted until the band is `wake` old, and then is
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.hush = 0; g.run.safe = 0; for (const h of g.foes.hooks) h.pos.y += 500;
  const y = g.foes.biters.reduce((a, b) => (b.home.distanceTo(g.rig.pos) < a.home.distanceTo(g.rig.pos) ? b : a)), segs = g.run.segs; let firstHunt = null, near = Infinity, arrived = null;
  for (let i = 0; i < 400; i++) { const d = Math.hypot(y.home.x - g.rig.pos.x, y.home.z - g.rig.pos.z); if (d > 6) T.swim(0.1, (y.home.x - g.rig.pos.x) / d, (y.home.z - g.rig.pos.z) / d); else { arrived ??= +g.world.time.value.toFixed(1); T.idle(0.1); }
    if (g.world.time.value < y.grade.wake - 0.1) near = Math.min(near, y.pos.distanceTo(g.rig.snout)); if (!firstHunt && g.foes.biters.some((b) => b.state === 'hunt')) firstHunt = +g.world.time.value.toFixed(1); }
  return { arrived, near: +near.toFixed(1), firstHunt, home: +Math.hypot(y.home.x - g.world.spawn.x, y.home.z - g.world.spawn.z).toFixed(1), wake: y.grade.wake, segs: [segs, g.run.segs] }; });
check('in an ordinary dive no young Tail-biter hunts in the band\'s first 20 s: the nearest swum straight to (reached well inside that), it roams and does not hunt until then, and then does', s.arrived !== null && s.arrived < s.wake - 4 && s.near < 12 && s.firstHunt >= s.wake && s.firstHunt < s.wake + 6, JSON.stringify(s));
// its bite takes one segment (a grown one's takes two); the head scares it off
s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.hush = 0; g.run.segs = 12; g.buildFish(12); for (const h of g.foes.hooks) h.pos.y += 500; const [b, c] = g.foes.biters; for (const o of [b, c]) o.wake = 0;
  T.put(b.home.x, b.home.y, b.home.z, 0); T.idle(0.3); g.run.safe = 0; const J = g.rig.joints, N = J.length - 1; b.pos.copy(J[N]).x += 0.8; b.vel.set(0, 0, 0); b.state = 'roam'; b.t = 0; b.cool = 0; const before = g.run.segs; T.idle(1.2); const bit = { before, after: g.run.segs, state: b.state };
  g.run.safe = 0; c.state = 'roam'; c.cool = 0; c.pos.copy(g.rig.snout); c.pos.x += 1.0; T.idle(0.2); const st1 = c.state, d0 = c.pos.distanceTo(g.rig.snout); T.idle(0.8); return { ...bit, st1, d0: +d0.toFixed(2), d1: +c.pos.distanceTo(g.rig.snout).toFixed(2), takes: b.grade.bite, grown: g.BITERS.grown.bite }; });
check('a young Tail-biter at the tail takes one segment (a grown one two), and one near the head flees from it', s.after === s.before - 1 && s.state === 'chew' && s.takes === 1 && s.grown === 2 && s.st1 === 'flee' && s.d1 > s.d0 + 1, JSON.stringify(s));
// measured against a grown one: the same biter, at the same place behind the same fish, with one grade and then the other
s = await ev(() => { const g = window.__game, T = window.T, out = {};
  for (const mode of ['swim', 'sprint']) for (const grade of ['young', 'grown']) { g.startRun(4242); g.run.hush = 0; g.run.segs = 12; g.buildFish(12); for (const h of g.foes.hooks) h.pos.y += 500;
    const [b] = g.foes.biters; for (const o of g.foes.biters) if (o !== b) { o.alive = false; o.mesh.visible = false; } b.grade = g.BITERS[grade]; b.wake = 0;
    const ux = g.world.spawn.x - b.home.x, uz = g.world.spawn.z - b.home.z, ul = Math.hypot(ux, uz), u = { x: ux / ul, z: uz / ul }; // toward the start: open water
    T.put(b.home.x, b.home.y, b.home.z, Math.atan2(u.x, u.z)); T.swim(1.2, u.x, u.z); g.run.safe = 0; const J = g.rig.joints, N = J.length - 1;
    b.pos.set(J[N].x - u.x * 1.5, J[N].y, J[N].z - u.z * 1.5); b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0; const segs = g.run.segs;
    let hunt = 0, top = 0, gap = null, bitAt = null, gave = null;
    for (let t = 0; t < 7; t += 1 / 60) { g.run.stamina = 1; g.sim(1 / 60, { ...T.none(), dir: { x: u.x, y: 0, z: u.z }, sprint: mode === 'sprint' });
      const JJ = g.rig.joints, M = JJ.length - 1; let bd = Infinity; for (let j = Math.ceil(M * 0.5); j <= M; j++) bd = Math.min(bd, b.pos.distanceTo(JJ[j]));
      if (b.state === 'hunt') { hunt += 1 / 60; top = Math.max(top, b.vel.length()); } else if (hunt > 0 && gave === null && bitAt === null) { gave = +t.toFixed(2); gap = +bd.toFixed(1); }
      if (bitAt === null && g.run.segs < segs) bitAt = +t.toFixed(2); }
    out[`${mode} ${grade}`] = { chase: +hunt.toFixed(2), top: +top.toFixed(2), gaveUpAt: gave, gap, bitAt, lost: segs - g.run.segs, gaveUps: b.gaveUp || 0 }; }
  return out; });
{ const Y = s['swim young'], G = s['swim grown'], YS = s['sprint young'], GS = s['sprint grown'];
  check('measured, a young Tail-biter chases a little faster than a swimming fish and slower than a grown one, and gives up sooner: behind a swimming fish it tops out over the plain swim and under a grown one, takes one segment at most and gives up after its few seconds, where a grown one catches it for two; behind a sprint it drops off nearer and sooner',
    Y.top > 3.3 && Y.top < G.top - 0.15 && Y.lost <= 1 && Y.gaveUpAt !== null && Y.gaveUpAt < 6 && G.lost === 2 && YS.gaveUpAt !== null && GS.gaveUpAt !== null && YS.gaveUpAt < GS.gaveUpAt && YS.gap < GS.gap && YS.lost === 0, JSON.stringify(s)); }
// everything else the fish can do to a biter works on a young one the same way: a dash head-first breaks it, a loop closed round it takes it, a shed tail draws it off
s = await ev(() => { const g = window.__game, T = window.T, out = {};
  g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; let [b, c] = g.foes.biters; for (const o of [b, c]) o.wake = 0;
  { const ux = g.world.spawn.x - b.home.x, uz = g.world.spawn.z - b.home.z, ul = Math.hypot(ux, uz), a = Math.atan2(ux, uz); T.put(b.home.x, b.home.y, b.home.z, a); T.idle(0.3); g.run.safe = 0;
    b.pos.copy(g.rig.snout); b.pos.x += Math.sin(a) * 2.2; b.pos.z += Math.cos(a) * 2.2; b.state = 'roam'; b.cool = 9; b.t = 9; const fwd = { ...T.none(), dir: { x: ux / ul, y: 0, z: uz / ul } }; const caught = g.run.caught; g.run.dashCool = 0;
    g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(1.2, fwd); out.ram = { alive: b.alive, gained: g.run.caught - caught }; }
  { g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; [b, c] = g.foes.biters; for (const o of g.foes.biters) if (o !== b) { o.alive = false; o.mesh.visible = false; }
    const free = (x, z) => { const y = g.world.height(x, z) + 3.5; for (let k = 0; k < 8; k++) { const p = g.rig.pos.clone().set(x + Math.sin(k * 0.785) * 4.5, y, z + Math.cos(k * 0.785) * 4.5), q = p.clone(); g.world.pushOut(q, 1.4); if (q.distanceTo(p) > 1e-6) return false; }
      const R = g.world.react, off = (o, d) => Math.hypot((o.cx ?? o.x) - x, (o.cz ?? o.z) - z) > d; return g.world.rift.in(x, z) < -12 && g.world.schools.every((sc) => sc.left <= 0 || off(sc, 9)) && R.fragments.every((o) => off(o, 7)) && R.puzzles.every((o) => off(o, 9)) && (!R.mural || off(R.mural, 6)); };
    let sx = b.home.x, sz = b.home.z, found = false; find: for (let d = 0; d < 40; d += 3) for (let k = 0; k < 12; k++) { const x = b.home.x + Math.sin(k * 0.5236) * d, z = b.home.z + Math.cos(k * 0.5236) * d; if (free(x, z)) { sx = x; sz = z; found = true; break find; } }
    const y = g.world.height(sx, sz) + 3.5; T.put(sx, y, sz, 0); T.idle(0.3); g.run.safe = 0;
    const r = (g.rig.length + 0.8) / (Math.PI * 2); b.pos.set(sx + r, y, sz); b.vel.set(0, 0, 0); b.cool = 99; b.state = 'chew'; b.t = 99; b.wander.copy(b.pos); const caught = g.run.caught; T.coil(5); T.idle(2.5);
    out.loop = { found, alive: b.alive, gained: g.run.caught - caught }; }
  { g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; [b, c] = g.foes.biters; for (const o of [b, c]) o.wake = 0;
    T.put(b.home.x, b.home.y, b.home.z, 0); T.idle(0.3); g.run.safe = 0; const J = g.rig.joints; b.pos.copy(J[J.length - 1]); b.pos.x += 4; b.vel.set(0, 0, 0); const before = g.run.segs; g.shed(); b.state = 'roam'; b.cool = 0; b.t = 0; T.idle(0.5);
    out.bait = { cost: before - g.run.segs, state: b.state, lured: !!b.lured || b.state === 'chew', danger: +g.foes.state.danger.toFixed(2) };
    b.state = 'roam'; b.cool = 0; b.lured = null; for (const p of g.foes.pieces) p.life = 0; T.idle(0.1); g.run.safe = 0; const J2 = g.rig.joints; b.pos.copy(J2[J2.length - 1]); b.pos.x += 5; T.idle(0.3); out.hunted = { state: b.state, danger: +g.foes.state.danger.toFixed(2), cast: +(g.castNear().biter || 0).toFixed(2) }; }
  return out; });
check('a dash head-first breaks a young Tail-biter, a loop closed round it takes it, a shed tail draws it off, and one hunting near the fish raises the danger and its trumpet sits in',
  s.ram.alive === false && s.ram.gained >= 1 && s.loop.found && s.loop.alive === false && s.loop.gained >= 3 && s.bait.cost === 3 && s.bait.lured && s.hunted.state === 'hunt' && s.hunted.danger > 0 && s.hunted.cast > 0.5, JSON.stringify(s));

// ---- how a bite and a shed feel (game/feel.js; tools/feel_checks.mjs)
await feelChecks(ev, check);

// ---- the crater painted far off (game/crater.js): every band has it, the opening shrinks and dims band by band, it is fixed by compass
// direction (a lap round the band and across its wrap changes nothing of it), "Lighter picture" draws it simpler, and the switch turns it off whole
s = await ev(async () => { const g = window.__game, C = g.crater, none = window.T.none();
  const backdrop = (q) => { // the backdrop drawn alone, the camera turned as `q`, a strip of pixels across its upper part
    g.camera.quaternion.copy(q); g.camera.updateMatrixWorld(); C.mesh.position.copy(g.camera.position); const hid = []; g.scene.traverse((o) => { if (o !== C.mesh && o.visible && (o.isMesh || o.isPoints || o.isSprite || o.isLine)) { hid.push(o); o.visible = false; } });
    g.renderer.render(g.scene, g.camera); const gl = g.renderer.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, px = new Uint8Array(w * 4 * 3);
    gl.readPixels(0, Math.floor(h * 0.62), w, 3, gl.RGBA, gl.UNSIGNED_BYTE, px); for (const o of hid) o.visible = true;
    let sum = 0; for (let i = 0; i < px.length; i += 4) sum += px[i] * 3 + px[i + 1] * 7 + px[i + 2] * 11 + (i % 97); return sum; };
  const face = (pitch) => { const w = g.world, s = w.spawn, dx = w.wrap(w.goal.x - s.x), dz = w.wrap(w.goal.z - s.z); g.cam.ease = null; g.cam.yaw = Math.atan2(dx, dz) + Math.PI; g.cam.pitch = pitch; g.snap(); };
  const out = { bands: [] };
  g.setMode('look'); g.startRun(4242); g.snap();
  // off as shipped (the owner, 28 Nov): a first visit has none of it, not even built, and the sun where it always was; then it is turned on for the rest
  const box0 = document.getElementById('f-crater'), sun0 = g.sun.position.clone().sub(g.sun.target.position).toArray().map((v) => +v.toFixed(3));
  out.fresh = { box: box0.checked, on: C.on, built: g.scene.children.filter((o) => o.name === 'crater').length, drawn: C.mesh.visible, sun: sun0.join(), saved: JSON.parse(localStorage.getItem('oarfish.feel') || '{}').crater ?? null };
  box0.click();
  for (let f = 0; f < 5; f++) { if (g.run.floor !== f || f === 0) g.enterFloor(f, false); g.run.safe = 1e9; g.sim(0.1, none); face(0.1);
    const w = g.world, s = w.spawn, dx = w.wrap(w.goal.x - s.x), dz = w.wrap(w.goal.z - s.z), sunH = g.sun.position.clone().sub(g.sun.target.position);
    out.bands.push({ f, vis: C.mesh.visible, band: C.state.band, tris: C.state.tris, yaw: +(C.mesh.rotation.y - Math.atan2(dx, dz)).toFixed(4), open: C.state.open,
      sun: +((sunH.x * dx + sunH.z * dz) / Math.hypot(sunH.x, sunH.z) / Math.hypot(dx, dz)).toFixed(3), calls: 0 }); }
  // a lap: band 1, facing the drop, the backdrop drawn alone; then the fish swims straight on, past the band's edge and on round, for one
  // whole band and a little, checked every second; then it is put back on the same heading and the backdrop drawn again
  g.enterFloor(0, false); g.run.safe = 1e9; window.T.from(0, 0, 4, 0); g.sim(0.1, none); face(0.1);
  const look = g.camera.quaternion.clone(), q0 = C.mesh.quaternion.toArray().map((v) => +v.toFixed(6)).join(), px0 = backdrop(look), size = g.world.size;
  const w0 = g.world, sd = [w0.wrap(w0.goal.x - w0.spawn.x), w0.wrap(w0.goal.z - w0.spawn.z)], sl = Math.hypot(...sd), way = { x: -sd[1] / sl, y: 0, z: sd[0] / sl }; // across the way to the rift, high, clear of it
  const p0 = g.rig.pos.clone(); let turned = 0, far = 0;
  for (let t = 0; t < 150 && far < size + 10; t++) { g.sim(1, { ...none, dir: way, sprint: true, vertical: t < 3 ? 1 : 0 }); g.run.safe = 1e9; far = Math.max(far, (g.rig.pos.x - p0.x) * way.x + (g.rig.pos.z - p0.z) * way.z);
    if (C.mesh.quaternion.toArray().map((v) => +v.toFixed(6)).join() !== q0) turned++; }
  face(0.1); const px1 = backdrop(look);
  out.lap = { swum: +far.toFixed(1), size, turned, same: px0 === px1, q: C.mesh.quaternion.toArray().map((v) => +v.toFixed(6)).join() === q0, at: [+g.camera.position.x.toFixed(1), +(C.mesh.position.x - g.camera.position.x).toFixed(3)] };
  // Lighter picture: the same backdrop, simpler (fewer facets, no lit lips, no ring of light)
  const full = C.state.tris; g.light.on || document.getElementById('f-light').click(); g.snap(); const light = { on: g.light.on, tris: C.state.tris, vis: C.mesh.visible }; document.getElementById('f-light').click(); g.snap();
  out.light = { full, ...light, back: C.state.tris };
  // the switch: off, nothing of it is drawn and the sun is where it always was; kept; on again, it is back
  const box = document.getElementById('f-crater'), kept = () => JSON.parse(localStorage.getItem('oarfish.feel') || '{}').crater;
  const first = { box: box.checked, on: C.on };
  box.click(); g.snap();
  const sunOff = g.sun.position.clone().sub(g.sun.target.position).toArray().map((v) => +v.toFixed(3));
  const off = { box: box.checked, on: C.on, vis: C.mesh.visible, kept: kept(), sun: sunOff, drawn: g.scene.children.filter((o) => o.name === 'crater' && o.visible).length };
  box.click(); g.snap(); const again = { on: C.on, vis: C.mesh.visible, kept: kept() };
  // the rift's cloud closing round fades it to the fog's colour
  const R = g.world.rift; window.T.put(R.x, R.ledgeY - 3, R.z); g.cam.murk = 1; g.snap(); const murk = { fade: C.state.fade };
  return { ...out, first, off, again, murk }; });
await ev(() => { const box = document.getElementById('f-crater'); if (box.checked) box.click(); }); // back to as shipped
{ const b = s.bands, size = b.map((x) => x.open.size), lit = b.map((x) => x.open.light);
  check('the crater backdrop is off for a first visit (the owner, 28 Nov): the switch unticked, nothing of it built or drawn, the sun where it always was (9, 34, 7 over the fish)',
    !s.fresh.box && !s.fresh.on && s.fresh.built === 0 && !s.fresh.drawn && s.fresh.sun === '9,34,7' && s.fresh.saved === null, JSON.stringify(s.fresh));
  check('every band has its far backdrop, turned to the side its rift (the palace, in the last) lies on from the start, and the sun comes from that side',
    b.length === 5 && b.every((x, i) => x.vis && x.band === i && x.tris > 500 && Math.abs(Math.sin(x.yaw)) < 1e-3 && Math.cos(x.yaw) > 0) && b.slice(0, 3).every((x) => x.sun > 0.99), JSON.stringify(b));
  check('the opening overhead is smaller and dimmer in every band than in the one above it (the rim wide and bright, the fifth a small dim disc)',
    size.every((v, i) => i === 0 || v < size[i - 1]) && lit.every((v, i) => i === 0 || v < lit[i - 1]) && size[4] <= 8, `sizes ${size.join(' ')}, light ${lit.join(' ')}`);
  check('the backdrop does not move with the fish: after swimming a whole band and more, across its wrap, at the same heading it is drawn pixel for pixel the same, and it never turned on the way',
    s.lap.swum > s.lap.size && s.lap.turned === 0 && s.lap.q && s.lap.same && s.lap.at[1] === 0, JSON.stringify(s.lap));
  check('"Lighter picture" draws the backdrop simpler (fewer facets, no lit lips, no ring of light), and back as it was when it is off again',
    s.light.on && s.light.vis && s.light.tris < s.light.full * 0.7 && s.light.back === s.light.full, JSON.stringify(s.light));
  check('the "Crater backdrop" switch: on, it is drawn; off, nothing of it is drawn and the sun is where it was before it (9, 34, 7 over the fish), and it is kept; on again, it is back',
    s.first.box && s.first.on && !s.off.box && !s.off.on && !s.off.vis && s.off.kept === false && s.off.sun.join() === '9,34,7' && s.off.drawn === 0 && s.again.on && s.again.vis && s.again.kept === true, JSON.stringify({ first: s.first, off: s.off, again: s.again }));
  check('sinking into the rift\'s cloud the backdrop fades into the fog\'s colour', s.murk.fade < 0.01, JSON.stringify(s.murk)); }
// nothing laid in any band changed: all five bands of three worlds fingerprint as at the commit before the backdrop (fc9fc84)
{ const run = (...a) => execFileSync('node', [path.join(import.meta.dirname, 'digest.mjs'), ...a, '4242,7,99', '0,1,2,3,4'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
  let before = '', now = ''; try { before = run('--ref', 'fc9fc84', '--without', 'hunters'); now = run('--without', 'hunters'); } catch (e) { before = `could not be read: ${e.message}`; } // (the hunters: the first band's young Tail-biters were laid again since; see their check)
  check('the crater backdrop lays nothing: all five bands of three worlds fingerprint the same as before it (commit fc9fc84), the hunters left out', before === now && now.split('\n').length === 15, before === now ? '' : `${before}\n----\n${now}`); }

await page.close();

if (shots) { const m = await open({ width: 390, height: 780 }, true); await m.evaluate(() => window.__game.sim(1.5, { dir: { x: 0.6, y: 0, z: -0.8 }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false })); await snap(m, 'g-mobile'); console.log('mobile overflow', await m.evaluate(() => document.documentElement.scrollWidth > innerWidth)); await m.close(); }
// the bloom moved nothing in bands 2 to 5: their fingerprints are the same to the letter as at the commit the bloom was built on (tools/digest.mjs)
{ const run = (...a) => execFileSync('node', [path.join(import.meta.dirname, 'digest.mjs'), ...a, '1,2,3,777,4242', '1,2,3,4'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
  let before = '', now = ''; try { before = run('--ref', '2c586ca'); now = run(); } catch (e) { before = `could not be read: ${e.message}`; }
  check('the bloom water moved nothing in bands 2 to 5: twenty worlds fingerprint the same as before it was built (commit 2c586ca)', before === now && now.split('\n').length === 20, before === now ? '' : `before:\n${before}\nnow:\n${now}`); }
{ const run = (...a) => execFileSync('node', [path.join(import.meta.dirname, 'digest.mjs'), ...a, '1,2,3,777,4242', '1,2,3,4'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
  let before = '', now = ''; try { before = run('--ref', '5428c39'); now = run(); } catch (e) { before = `could not be read: ${e.message}`; }
  check('the quiet side moved nothing in bands 2 to 5: twenty worlds fingerprint the same as before it was built (commit 5428c39)', before === now && now.split('\n').length === 20, before === now ? '' : `before:\n${before}\nnow:\n${now}`); }
// the octopus's garden changed nothing the world is built of: every band of three worlds fingerprints the same as before it (09401c4)
{ const run = (...a) => execFileSync('node', [path.join(import.meta.dirname, 'digest.mjs'), ...a, '4242,7,99', '0,1,2,3,4'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
  let before = '', now = ''; try { before = run('--ref', '09401c4', '--without', 'hunters'); now = run('--without', 'hunters'); } catch (e) { before = `could not be read: ${e.message}`; } // (the hunters: see the young Tail-biters' check, next)
  check('the octopus\'s garden moved nothing: all five bands of three worlds fingerprint the same as before it (commit 09401c4)', before === now && now.split('\n').length === 15, before === now ? '' : `before:\n${before}\nnow:\n${now}`); }
// the first band's young Tail-biters moved nothing: against the commit before them (58001aa), bands 2 to 5 fingerprint the same to the letter, hunters and all,
// and the first band the same with its hunters left out; and in it the two hooks hang where they hung (the young ones draw from a run of their own)
{ const run = (bands, ...a) => execFileSync('node', [path.join(import.meta.dirname, 'digest.mjs'), ...a, '1,2,3,777,4242', bands], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
  let deep = ['', ''], first = ['', ''], hooks = null; try { deep = [run('1,2,3,4', '--ref', '58001aa'), run('1,2,3,4')]; first = [run('0', '--ref', '58001aa', '--without', 'hunters'), run('0', '--without', 'hunters')];
    hooks = execFileSync('node', [path.join(import.meta.dirname, 'biters_fn.mjs'), '--hooks'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().trim(); } catch (e) { deep[0] = `could not be read: ${e.message}`; }
  check('the young Tail-biters moved nothing else: bands 2 to 5 of five worlds fingerprint as at 58001aa (hunters and all), the first band as there but for its hunters, and its hooks hang where they hung',
    deep[0] === deep[1] && deep[1].split('\n').length === 20 && first[0] === first[1] && first[1].split('\n').length === 5 && hooks === 'hooks same in 40 worlds', `${deep[0] === deep[1] ? '' : `deep before:\n${deep[0]}\nnow:\n${deep[1]}`} ${first[0] === first[1] ? '' : `first before:\n${first[0]}\nnow:\n${first[1]}`} ${hooks}`); }
await browser.close(); server.close();

console.log(failures ? `\n${failures} check(s) failed` : '\nall checks passed');
