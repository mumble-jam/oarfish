// How hard the Keeper's fight is, as numbers (since the swap of 29 Nov he keeps the 3rd band, a giant: --band 2; the old copy's 1st band with OARFISH_SRC and --band 0): for each blow, how often it lands on a scripted fish that dashes off at a random moment of the wind-up (a fifth of the time it does not move), and how many segments it takes; and how often a dash aimed at a leg while it is open lands. Sixty tries a blow, the same random numbers each run, so a before and an after can be compared (OARFISH_SRC, as in shot_bosses.mjs). About five minutes.
//   node tools/rate_keeper.mjs [--band 2] [--fights] [--seeds 31,4242,7] [--secs 150] [--only reader|rammer|short] [--segs n: the rammer's and reader's length, 16 if not given] [--noblows] [--blows charge,dig] [--tell 1.2: the run's tell, seconds, set in the page]
//     [--open f: every opening (a ram window: slam.stuck, sweep/jab/charge/dig.rest, stomp.stuck, belly.down, leg.stagger/torn/wrapped/stumble, haul.down, bait.feed) set to f times
//      KEEPER_FIGHT's, in the page, for a measure only; the giant ships √1.4 = 1.183 (guards.js TIMES); qa-swap]
// --fights adds whole fights by scripted fish (each a try per seed, up to --secs): `reader` keeps out of his reach, swims clear of every blow that is
// wound up, and rams the nearest leg while he is open; `rammer` only rams the nearest leg, never dodging; `short` is the reader at 10 segments.
// (The blows' trials stand the fish as far off as before times his scale, so a giant is tried from where his blows reach.)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.OARFISH_SRC ? path.resolve(process.env.OARFISH_SRC) : path.resolve(import.meta.dirname, '..');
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
const shots = process.argv.includes('--shots'), argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i >= 0 ? argv[i + 1] : d; };
const OPENF = opt('--open', ''), SEGS = +opt('--segs', 16), TELL = opt('--tell', ''), ONLY = opt('--only', ''), WHICH = opt('--blows', '').split(',').filter(Boolean), BAND = +opt('--band', 2), FIGHTS = argv.includes('--fights'), SEEDS = opt('--seeds', '31,4242,7'), SECS = +opt('--secs', 150), BLOWS = !argv.includes('--noblows');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const page = await (await browser.newContext({ viewport: { width: 1440, height: 820 } })).newPage();
page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 400)); });
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // made on the plate camera, the default when this was written: ask for it, unless a camera was chosen in this page
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
const body = String.raw`
const g = window.__game; const BAND = __BAND__; const clean = () => { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group) && ((b.mesh || b.group).visible = false); } for (const h of g.foes.hooks) { h.pos.y += 500; h.y0 = (h.y0 || 0) + 500; } for (const m of g.foes.mines || []) { m.alive = false; m.mesh.visible = false; } };
g.startRun(31); if (BAND) g.enterFloor(BAND, false); clean();
let G = g.guard, S = G.state; if (__TELL__) G.fight.charge.tell = __TELL__; const OPEN = { slam: ['stuck'], sweep: ['rest'], jab: ['rest'], charge: ['rest'], dig: ['rest'], stomp: ['stuck'], belly: ['down'], leg: ['stagger', 'torn', 'wrapped', 'stumble'], haul: ['down'], bait: ['feed'] };
const openUp = () => { if (!__OPENF__ || !G.fight) return; for (const [k, keys] of Object.entries(OPEN)) for (const q of keys) G.fight[k][q] = g.KEEPER_FIGHT[k][q] * __OPENF__; }; openUp(); const F = G.fight || g.KEEPER_FIGHT, K = G.scale || 1, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
let seed = 12345; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const r = g.world.rift, W = G.home ? { x: G.home.x, z: G.home.z } : { x: r.x - r.nx * 24, z: r.z - r.nz * 24 };
const out = { band: BAND + 1, scale: K, reach: F.slam.reach, leash: F.leash, columns: g.basin ? g.basin.columns.length : 0 };
const home = () => { G.debug.set('stalk'); S.stun = 0; G.pos.set(W.x + Math.sin(2.7) * 5 * K, 0, W.z + Math.cos(2.7) * 5 * K); G.pos.y = g.world.height(G.pos.x, G.pos.z) + 0.9; g.sim(0.05, none); };
const ready = (o = {}) => { G.debug.set('stalk'); Object.assign(S, { cool: 0, stun: 0, flash: 0, jabT: 9, chargeT: 9, digT: 9, last: '' }, o); g.run.segs = 16; g.buildFish(16); g.run.safe = 0; g.run.hush = 0; };
const put = (x, y, z, yaw) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); };
const lie = (far, side, up, turn) => { const toward = G.mesh.rotation.y, yaw = toward + side, fx = Math.sin(yaw), fz = Math.cos(yaw), half = g.rig.length / 2, x = G.pos.x + fx * far + fz * half * turn, z = G.pos.z + fz * far - fx * half * turn; put(x, g.world.height(x, z) + up, z, yaw + Math.PI / 2 * turn); };
const until = (st, secs) => { let t = 0; while (S.state !== st && t < secs) { g.sim(0.02, none); t += 0.02; } return S.state === st; };
// one trial: a blow is set up; at a random moment of its wind-up (or never) the fish swims off a random way
function trial(blow) {
  home();
  const far = K * { slam: 2.5 + rnd() * 2, sweep: 2.2 + rnd() * 1.6, jab: 1.4 + rnd() * 1.2, charge: 6.5 + rnd() * 3, dig: 8 + rnd() * 2.5 }[blow], side = { jab: 0.6 + rnd() * 0.8, charge: (rnd() - 0.5) * 0.6 }[blow] ?? (rnd() - 0.5) * 0.8, up = 1.5 + rnd() * 1.0, turn = rnd() < 0.5 ? 1 : -1;
  ready(blow === 'slam' ? { last: 'sweep' } : blow === 'sweep' ? { last: 'slam' } : blow === 'jab' ? { jabT: 0 } : blow === 'charge' ? { chargeT: 0 } : { digT: 0, chargeT: 0 });
  if (blow === 'dig') { S.lost = F.rage; }
  if (blow === 'charge' || blow === 'dig') { const ang = Math.atan2(W.x - G.pos.x, W.z - G.pos.z); G.debug.set('stalk'); lie(far, 0, up, turn); const yaw = ang, fx = Math.sin(yaw), fz = Math.cos(yaw), x = G.pos.x + fx * far, z = G.pos.z + fz * far; put(x, g.world.height(x, z) + up, z, yaw + Math.PI / 2 * turn); }
  else lie(far, side, up, turn);
  const want = { slam: 'slam', sweep: 'sweep', jab: 'jab', charge: 'charge', dig: 'dig' }[blow];
  if (!until(want, 4)) return { blow, skip: S.state };
  const wind = { slam: F.slam.wind, sweep: F.sweep.wind, jab: F.jab.wind, charge: F.charge.tell, dig: F.dig.down + 1.75 + F.dig.tell }[blow], react = rnd() < 0.2 ? 99 : rnd() * wind;
  const segs = g.run.segs; let t = 0, go = null;
  while (t < wind + 1.6) { if (t >= react && !go) { const away = Math.atan2(g.rig.pos.x - G.pos.x, g.rig.pos.z - G.pos.z), a = rnd() < 0.5 ? g.rig.yaw + (rnd() - 0.5) * 1.6 : away + (rnd() - 0.5) * 2.4; go = { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) }, sprint: true }; g.run.dashCool = 0; g.run.stamina = 1; g.sim(1 / 60, { ...go, dashNow: true }); t += 1 / 60; }
    g.sim(0.02, go || none); t += 0.02; if (segs - g.run.segs > 0) break; }
  return { blow, lost: segs - g.run.segs };
}
if (__BLOWS__) for (const blow of ['slam', 'sweep', 'jab', 'charge', 'dig'].filter((b) => !__WHICH__.length || __WHICH__.includes(b))) { let n = 0, hit = 0, lost = 0, skip = 0; for (let i = 0; i < 60; i++) { const r = trial(blow); if (r.skip) { skip++; continue; } n++; if (r.lost > 0) hit++; lost += r.lost; S.lost = 0; for (let k = 0; k < 8; k++) S.leg[k] = 0; } out[blow] = { n, skip, hitRate: +(hit / Math.max(1, n)).toFixed(2), perBlow: +(lost / Math.max(1, n)).toFixed(2) }; }
// rams at a leg: from 2.9 m out at a random height in the fish's range, aimed at the foot, the crab open; how often does a leg take it
if (__BLOWS__ && !__WHICH__.length) { let n = 0, landed = 0; for (let i = 0; i < 40; i++) { home(); ready(); G.debug.set('stuck', 4); g.sim(0.05, none); const li = Math.floor(rnd() * 8), f = G.debug.leg(li), dx = f.x - G.pos.x, dz = f.z - G.pos.z, d = Math.hypot(dx, dz), at = { ...none, dir: { x: -dx / d, y: 0, z: -dz / d } };
  const y = g.world.height(f.x + dx / d * 2.9, f.z + dz / d * 2.9) + 1.5 + rnd() * 1.2; put(f.x + dx / d * 2.9, y, f.z + dz / d * 2.9, Math.atan2(-dx, -dz)); g.run.safe = 5; g.run.dashCool = 0; g.run.stamina = 1; const h0 = S.hits; g.sim(1 / 60, { ...at, dashNow: true }); g.sim(0.35, at); n++; if (S.hits > h0) landed++; for (let k = 0; k < 8; k++) S.leg[k] = 0; S.hits = 0; }
  out.ram = { n, landed: +(landed / n).toFixed(2) }; }
// whole fights by scripted fish (see the header)
if (__FIGHTS__) { out.fights = [];
  for (const sd of __SEEDS__) for (const [script, segs0] of [['reader', __SEGS__], ['rammer', __SEGS__], ['short', 10]].filter(([sc]) => !__ONLY__ || __ONLY__ === sc)) {
    g.startRun(sd); if (BAND) g.enterFloor(BAND, false); clean(); G = g.guard; S = G.state; openUp(); g.run.hush = 0; g.run.favour = false; g.run.segs = segs0; g.run.debt.whole = segs0; g.run.longest = segs0; g.buildFish(segs0); g.dropShells(); g.run.safe = 0;
    const R = g.rig, bed = (x, z) => g.world.height(x, z), wr = (d) => d - g.world.size * Math.round(d / g.world.size);
    { const a = Math.atan2(wr(g.world.spawn.x - W.x), wr(g.world.spawn.z - W.z)), d = F.near + 6, x = W.x + Math.sin(a) * d, z = W.z + Math.cos(a) * d; R.reset(R.pos.clone().set(x, bed(x, z) + 1.8, z), a + Math.PI); }
    let t = 0, lost0 = segs0, dashes = 0, legHits = 0, h0 = S.hits; const dt = 1 / 30, LEGS = 8;
    const toward = (p, sprint = false) => { const dx = p.x - R.pos.x, dz = p.z - R.pos.z, d = Math.hypot(dx, dz) || 1; return { ...none, dir: { x: dx / d, y: 0, z: dz / d }, sprint, vertical: Math.max(-1, Math.min(1, (bed(R.pos.x, R.pos.z) + 1.7 - R.pos.y) * 1.2)) }; };
    const foot = () => { let best = null, bd = 1e9; for (let i = 0; i < LEGS; i++) { if (S.leg[i] === 2) continue; const f = G.debug.leg(i), d = Math.hypot(f.x - R.snout.x, f.z - R.snout.z); if (d < bd) { bd = d; best = { f, d, i }; } } return best; };
    while (t < __SECS__ && !S.done && g.run.state !== 'dead' && g.run.segs > 3) {
      const cp = G.pos, dC = Math.hypot(R.pos.x - cp.x, R.pos.z - cp.z), st = S.state, winding = ['slam', 'sweep', 'sweeping', 'jab', 'charge', 'run', 'stomp', 'stomped', 'heave', 'drop', 'rise', 'dig', 'under'].includes(st);
      let inp = none;
      if (script !== 'rammer' && winding) { const a = Math.atan2(R.pos.x - cp.x, R.pos.z - cp.z), p = { x: cp.x + Math.sin(a) * (F.slam.reach + 6 * K), z: cp.z + Math.cos(a) * (F.slam.reach + 6 * K) }; inp = toward(p, true); if (dC < F.slam.reach + 2 && g.run.dashCool <= 0) { inp = { ...inp, dashNow: true }; } }
      else if (script === 'rammer' || S.open) { const fl = foot(); if (fl) { const aim = { x: fl.f.x, z: fl.f.z }; inp = toward(aim); if (fl.d < 3.2 && g.run.dashCool <= 0 && g.run.stamina > 0.3) { inp = { ...inp, dashNow: true }; dashes++; } } }
      else { const a = Math.atan2(R.pos.x - cp.x, R.pos.z - cp.z), keep = F.slam.reach + 3 * K, p = { x: cp.x + Math.sin(a + 0.35) * keep, z: cp.z + Math.cos(a + 0.35) * keep }; inp = { ...toward(p), amount: dC < keep - 1 ? 1 : 0.5 }; }
      g.sim(dt, inp); t += dt; }
    out.fights.push({ seed: sd, script, segs0, won: !!S.done, time: +t.toFixed(1), lost: segs0 - g.run.segs, dead: g.run.state === 'dead' || g.run.segs <= 3, legs: S.lost, hits: S.hits - h0, dashes, bites: S.bites, broke: S.broke || 0, standing: g.basin ? g.basin.standing() : null });
  } }
return out;
`;
const res = await page.evaluate(`(async () => { ${body.replaceAll('__BAND__', String(BAND)).replaceAll('__FIGHTS__', String(FIGHTS)).replaceAll('__SEEDS__', `[${SEEDS}]`).replaceAll('__SECS__', String(SECS)).replaceAll('__BLOWS__', String(BLOWS)).replaceAll('__ONLY__', JSON.stringify(ONLY)).replaceAll('__WHICH__', JSON.stringify(WHICH)).replaceAll('__TELL__', TELL || '0').replaceAll('__OPENF__', OPENF || '0').replaceAll('__SEGS__', String(SEGS))} })()`);
const { fights, ...rest } = res; console.log(JSON.stringify(rest));
if (fights) { console.log('| fish | segments | won | time (s) | segments lost | legs off | dashes | columns broken |'); console.log('|---|---|---|---|---|---|---|---|');
  for (const sc of ['reader', 'rammer', 'short']) { const f = fights.filter((x) => x.script === sc); if (!f.length) continue; console.log(`| ${sc} | ${f[0].segs0} | ${f.filter((x) => x.won).length} of ${f.length}${f.some((x) => x.dead) ? ` (dead in ${f.filter((x) => x.dead).length})` : ''} | ${f.map((x) => x.time).join(', ')} | ${f.map((x) => x.lost).join(', ')} | ${f.map((x) => x.legs).join(', ')} | ${f.map((x) => x.dashes).join(', ')} | ${f.map((x) => x.broke).join(', ')} |`); } }
await browser.close(); server.close();
