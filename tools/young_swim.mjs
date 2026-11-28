// How hard the first band's young Tail-biters make it (foes.js, BITERS.young), measured in the dive itself: a fish of the starting length (10
// segments) let go at the start of the first band and swum by a script, in many worlds, counting the young ones' bites and the segments lost.
//   node tools/young_swim.mjs [worlds] [--first N] [--routes straight,tour,stops] [--reacts plain,dash]      prints one JSON line a world, then the table; GAME_ROOT=<a checkout> measures another one
//                                                      (how the numbers before the six were made: an unpacked copy of 2c76a85)
// Three routes (tools/young_fn.mjs has them too, and says what `stops` is), the first two at the plain swim (3.3 m/s), never coiling, eating or turning to fight:
//   straight   from the start along the line to the rift, to its edge (about 100 m, half a minute)
//   tour       the way a player looks about for food and discs: across the way and back, from the start to the rift's edge, side to side
//              `tour.wide` m either way of the line, a leg `tour.step` m further each time (about three minutes); a leg that would cross the
//              bloom water is taken short of it, and one the fish is stuck on for `stuck` s is given up
// And two ways of meeting the young ones:
//   plain      it does nothing about them
//   dash       whenever a young one is within `dash.near` m of its tail it dashes (when it can: the dash's own cooldown and stamina, as a
//              player's) and holds the sprint for `dash.hold` s, then swims on
// So that only the young ones are counted: the hooks are lifted out of the way and the Keeper does nothing (his update is not run; the rift
// stays sealed and the swim ends at its edge). Bites are counted as a young one taking its mouthful (its state turns to 'chew' as the body
// loses a segment); a fish bitten below its shortest ends the dive, and that is counted too.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const args = process.argv.slice(2), opt = (f) => { const i = args.indexOf(f); return i < 0 ? null : args[i + 1]; }, worlds = +(args.find((a) => /^\d+$/.test(a) && args[args.indexOf(a) - 1] !== '--first') || 20), first = +(opt('--first') || 1);
const ROUTES = (opt('--routes') || 'straight,tour,stops').split(','), REACTS = (opt('--reacts') || 'plain,dash').split(',');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
await page.evaluate(() => { window.__hold = true; });

const S = { tour: { wide: 32, step: 9 }, hold: 4, stuck: 4, dash: { near: 4, hold: 1.0 }, limit: 300, early: 120 }; // as tools/young_fn.mjs's SWIM
const swim = (arg) => page.evaluate(({ seed, route, react, S }) => {
  const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  g.startRun(seed); g.run.hush = 0; g.sim(1 / 60, none);
  for (const h of g.foes.hooks) h.y0 += 500; // (a hook's place is worked out from y0 each step)
  const guard = g.guard; if (guard) guard.update = () => {}; // the Keeper does nothing
  const w = g.world, s0 = w.spawn, wrap = w.wrap, gx = wrap(w.goal.x - s0.x), gz = wrap(w.goal.z - s0.z), gl = Math.hypot(gx, gz), ux = gx / gl, uz = gz / gl, vx = uz, vz = -ux;
  // the route, as points (metres along the line to the rift, metres aside), ending at the rift's edge
  const edge = (() => { let t = 0; while (t < gl && w.rift.in(s0.x + ux * t, s0.z + uz * t) < -1) t += 0.5; return t; })();
  const pts = [];
  if (route === 'straight') pts.push([edge, 0]);
  else { let t = 0, side = 1; while (t < edge - 12) { t = Math.min(edge - 12, t + S.tour.step); pts.push([t, side * S.tour.wide]); side = -side; } pts.push([edge, 0]); }
  const bl = w.bloom, P = pts.map(([t, a]) => { let x = s0.x + ux * t + vx * a, z = s0.z + uz * t + vz * a;
    if (bl) { const dx = wrap(x - bl.x), dz = wrap(z - bl.z), d = Math.hypot(dx, dz), need = bl.R + 6; if (d < need) { x = bl.x + (dx / (d || 1)) * need; z = bl.z + (dz / (d || 1)) * need; } } // short of the bloom water
    return { x, z }; });
  const young = g.foes.biters.filter((b) => b.grade && b.grade.lay), was = new Map(young.map((b) => [b, b.state]));
  let holdT = 0, k = 0, t = 0, bites = 0, early = { bites: 0 }, sprintT = 0, dashes = 0, stuckT = 0, best = Infinity, died = null, firstBite = null, reached = null;
  const segs0 = g.run.segs, dt = 1 / 60, times = [];
  while (t < S.limit && k < P.length) {
    const p = P[k], hx = wrap(p.x - g.rig.pos.x), hz = wrap(p.z - g.rig.pos.z), d = Math.hypot(hx, hz);
    let dir = { x: hx / (d || 1), y: 0, z: hz / (d || 1) };
    if (holdT > 0) { holdT -= dt; dir = null; if (holdT <= 0) { k++; best = Infinity; stuckT = 0; } } // a stop at the end of a leg
    else if (d < 2.5 || (k === P.length - 1 && w.rift.in(g.rig.pos.x, g.rig.pos.z) > -2)) { if (route === 'stops' && k < P.length - 1) { holdT = S.hold; continue; } k++; best = Infinity; stuckT = 0; if (k === P.length) reached = +t.toFixed(1); continue; }
    else if (d < best - 0.5) { best = d; stuckT = 0; } else if ((stuckT += dt) > S.stuck) { k++; best = Infinity; stuckT = 0; continue; } // stuck on something: on to the next
    const J = g.rig.joints, tail = J[J.length - 1];
    let dashNow = false;
    if (react === 'dash' && young.some((b) => b.alive && b.pos.distanceTo(tail) < S.dash.near)) { if (sprintT <= 0) { dashNow = true; dashes++; } sprintT = Math.max(sprintT, S.dash.hold); if (holdT > 0) { holdT = 0; k++; best = Infinity; } }
    if (sprintT > 0 && !dir) { const q = P[Math.min(k, P.length - 1)], qx = wrap(q.x - g.rig.pos.x), qz = wrap(q.z - g.rig.pos.z), ql = Math.hypot(qx, qz) || 1; dir = { x: qx / ql, y: 0, z: qz / ql }; }
    const sprint = sprintT > 0; sprintT -= dt;
    const yAim = w.height(g.rig.pos.x, g.rig.pos.z) + 3.2;
    g.sim(dt, { ...none, dir, vertical: dir ? Math.max(-1, Math.min(1, (yAim - g.rig.pos.y) * 0.8)) : 0, sprint, dashNow });
    t += dt;
    for (const b of young) { const s = b.state; if (s === 'chew' && was.get(b) === 'hunt') { bites++; times.push(+t.toFixed(1)); firstBite ??= +t.toFixed(1); if (t <= S.early) early.bites++; } was.set(b, s); }
    if (t <= S.early) early.segs = g.run.segs;
    if (g.run.state !== 'play') { died = +t.toFixed(1); break; }
  }
  const lostWhole = segs0 - (g.run.state === 'play' ? g.run.segs : 0);
  return { seed, route, react, bites, lost: lostWhole, early: { bites: early.bites, lost: segs0 - (early.segs ?? g.run.segs) }, end: g.run.state === 'play' ? g.run.segs : 0, died, reached, t: +t.toFixed(1), firstBite, times, dashes, young: young.length, edge: +edge.toFixed(0), legs: P.length, skipped: null };
}, arg);

const rows = [];
for (let seed = first; seed < first + worlds; seed++) for (const route of ROUTES) for (const react of REACTS) {
  const t0 = Date.now(), r = await swim({ seed, route, react, S }); r.wall = Math.round((Date.now() - t0) / 1000); rows.push(r); console.log(JSON.stringify(r));
}
const sum = (route, react) => { const R = rows.filter((r) => r.route === route && r.react === react), n = R.length, avg = (f) => +(R.reduce((a, r) => a + f(r), 0) / n).toFixed(2), sorted = (f) => R.map(f).sort((a, b) => a - b);
  const med = (f) => { const v = sorted(f); return v[Math.floor(v.length / 2)]; };
  return { route, react, worlds: n, bites2min: avg((r) => r.early.bites), lost2min: avg((r) => r.early.lost), bites: avg((r) => r.bites), lost: avg((r) => r.lost), medianLost: med((r) => r.lost), maxLost: Math.max(...R.map((r) => r.lost)),
    endAt4: R.filter((r) => r.end === 4).length, died: R.filter((r) => r.died !== null).length, untouched: R.filter((r) => r.bites === 0).length, firstBite: med((r) => r.firstBite ?? 999), time: avg((r) => r.t), dashes: avg((r) => r.dashes) }; };
console.log('TABLE', JSON.stringify(ROUTES.flatMap((route) => REACTS.map((react) => sum(route, react)))));
await browser.close(); server.close();
