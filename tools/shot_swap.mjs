// Photographs the swap of 29 Nov for its contact sheet: the Mason's den on the first band's rift, his stone; the giant Keeper crab in his basin on the
// 3rd band (and, with GAME_ROOT=<an older copy> and the name `old`, the crab at his old size on the first band, the same view), the basin from above,
// a column broken in four frames and its rubble, the fish leaving the fight and him wandering, the Lamplighter in the library.
//   node tools/shot_swap.mjs [prefix] [name…]      writes out/shots/<prefix>-<name>.png and out/shots/<prefix>.json (labels)
//   then: python3 tools/swap_sheet.py <prefix> /home/claude/swap-sheet.jpg [old prefix]
// Names: b1-look b1-above b1-stone crab-look crab-plate basin-<seed> break1..break4 rubble leave1 leave2 lamp (all by default); old (with GAME_ROOT)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT ? path.resolve(process.env.GAME_ROOT) : path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const prefix = process.argv[2] || 'swap', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 800, height: 560 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: 'html:not(.chips) #stage > :not(canvas):not(#library):not(#toast) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  const keep = () => Math.max(-1, Math.min(1, (g.world.height(g.rig.pos.x, g.rig.pos.z) + 1.6 - g.rig.pos.y) * 1.2));
  window.V = { none,
    clean() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group) && ((b.mesh || b.group).visible = false); } for (const h of g.foes.hooks) h.y0 = (h.y0 || 0) + 500; },
    fresh(band = 0, segs = 16, seed = 4242) { g.startRun(seed); if (band) g.enterFloor(band, false); g.run.hush = 0; g.run.favour = false; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.dropShells(); V.clean(); g.run.safe = 1e9; g.sim(0.05, none); return g.guard; },
    put(x, z, a, lift = 1.6) { g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + lift, z), a); g.snap(); },
    still: () => ({ ...none, vertical: keep() }),
    own(mode, steps = 40) { g.setMode(mode); g.cam.ease = null; g.cam.yaw = g.rig.yaw + Math.PI; for (let i = 0; i < steps; i++) g.sim(1 / 60, V.still()); g.snap(); },
    look(from, at, y = 1) { g.camera.position.set(from.x, from.y, from.z); g.camera.lookAt(at.x, (at.y ?? g.world.height(at.x, at.z)) + y, at.z); g.camera.updateMatrixWorld(); },
    above(x, z, h, face = 0) { g.cam.dist = 90; const bed = g.world.height(x, z); g.camera.position.set(x + 0.01, bed + h, z); g.camera.up.set(Math.sin(face), 0, Math.cos(face)); g.camera.lookAt(x, bed, z); g.camera.updateMatrixWorld(); g.camera.up.set(0, 1, 0); },
  }; });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const want = (n) => (!only.length ? n !== 'old' : only.includes(n));
const labels = {};
const shot = async (name, label, setup, chips = false) => { await page.evaluate((c) => document.documentElement.classList.toggle('chips', c), chips); const extra = await page.evaluate(`(${setup})()`); await frame(); const file = path.join(OUT, `${prefix}-${name}.png`); await page.screenshot({ path: file }); labels[name] = { label, ...(extra || {}) }; console.log(`${file}  ${label}${extra ? '  ' + JSON.stringify(extra) : ''}`); };

if (want('b1-look')) await shot('b1-look', 'Band 1: the Mason in his den where the crab stood, by the rift (adventure camera)', `() => { const g = window.__game, V = window.V; const M = V.fresh(0); document.getElementById('dev-mason-go').click(); g.run.safe = 1e9; V.own('look', 60); return { kind: M.kind }; }`);
if (want('b1-above')) await shot('b1-above', 'Band 1 from above: the rift, the Mason\'s den and refuges, his stone on the bank', `() => { const g = window.__game, V = window.V; const M = V.fresh(0); document.getElementById('dev-mason-go').click(); g.sim(0.3, V.still()); g.bribeStep(0); const st = window.__bribe.debug.at(), P = M.worldPos; V.above((P.x + st.x) / 2, (P.z + st.z) / 2, 40, Math.atan2(g.world.rift.nx, g.world.rift.nz)); return { stone: +Math.hypot(st.x - P.x, st.z - P.z).toFixed(1) }; }`);
if (want('b1-stone')) await shot('b1-stone', 'At his stone: "R bribe the Mason", 40 discs', `() => { const g = window.__game, V = window.V; V.fresh(0); document.getElementById('dev-keeperstone').click(); g.sim(0.2, V.still()); const st = window.__bribe.debug.at(); for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, d = Math.hypot(dx, dz); if (d < 0.6) break; g.sim(1 / 30, { ...V.none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); } g.setMode('look'); g.cam.ease = null; g.sim(0.3, V.still()); g.snap(); g.sim(1 / 60, V.still()); return { verb: g.interactOffer()?.verb }; }`, true);
const crabSetup = (mode) => `() => { const g = window.__game, V = window.V; const G = V.fresh(2); const W = G.home, K = G.scale || 1, a = Math.atan2(g.world.spawn.x - W.x, g.world.spawn.z - W.z); G.pos.set(W.x, 0, W.z); G.pos.y = g.world.height(W.x, W.z) + 0.9; G.debug.set('idle'); g.sim(0.5, V.still());
  const d = 13 * K, x = G.pos.x + Math.sin(a) * d, z = G.pos.z + Math.cos(a) * d; V.put(x, z, a + Math.PI); g.run.safe = 1e9; G.state.cool = 99; for (let i = 0; i < 50; i++) { g.sim(1 / 30, V.still()); G.state.cool = 99; } V.own('${mode}', 30); if ('${mode}' === 'look') { const f = g.rig.pos, ux = Math.sin(a), uz = Math.cos(a); V.look({ x: f.x + ux * 9, y: g.world.height(f.x, f.z) + 7, z: f.z + uz * 9 }, { x: G.pos.x, y: g.world.height(G.pos.x, G.pos.z), z: G.pos.z }, 3); } const r = (v) => [+v.x.toFixed(1), +v.y.toFixed(1), +v.z.toFixed(1)]; return { K, state: G.state.state, crab: r(G.pos), mesh: r(G.mesh.position), vis: G.mesh.visible, root: G.mesh.parent?.visible, fish: r(g.rig.pos), cam: r(g.camera.position) }; }`;
if (want('crab-look')) await shot('crab-look', 'Band 3: the giant Keeper (1.4 times) in his basin, the fish for scale (adventure camera)', crabSetup('look'));
if (want('crab-plate')) await shot('crab-plate', 'The same from the plate camera', crabSetup('point'));
if (want('old')) await shot('old', 'The crab at his old size on the first band, the same view (adventure camera)', `() => { const g = window.__game, V = window.V; const G = V.fresh(0); const r = g.world.rift, W = { x: r.x - r.nx * 24, z: r.z - r.nz * 24 }, a = Math.atan2(g.world.spawn.x - W.x, g.world.spawn.z - W.z); G.pos.set(W.x, 0, W.z); G.pos.y = g.world.height(W.x, W.z) + 0.9; G.debug.set('idle'); g.sim(0.5, V.still());
  const d = 13, x = G.pos.x + Math.sin(a) * d, z = G.pos.z + Math.cos(a) * d; V.put(x, z, a + Math.PI); g.run.safe = 1e9; G.state.cool = 99; for (let i = 0; i < 50; i++) { g.sim(1 / 30, V.still()); G.state.cool = 99; } V.own('look', 30); { const f = g.rig.pos, ux = Math.sin(a), uz = Math.cos(a), k = 1 / 1.4; V.look({ x: f.x + ux * 9 * k, y: g.world.height(f.x, f.z) + 7 * k, z: f.z + uz * 9 * k }, { x: G.pos.x, y: g.world.height(G.pos.x, G.pos.z), z: G.pos.z }, 3 * k); } return { K: 1 }; }`);
for (const seed of [4242, 7, 31]) if (want(`basin-${seed}`) || (!only.length)) await shot(`basin-${seed}`, `The basin from above, world ${seed}: six columns, three fragments, the rift beside it`, `() => { const g = window.__game, V = window.V; const G = V.fresh(2, 16, ${seed}); const W = G.home; V.put(W.x + 40, W.z, 0, 8); g.sim(0.3, V.still()); V.above(W.x, W.z, 32, Math.atan2(g.world.rift.nx, g.world.rift.nz)); return { cols: g.basin.columns.length, frags: g.basin.fragments.length }; }`);
// a column broken: the crab aimed at a fish hidden behind it; four frames through the blow and the fall, then the rubble
const brk = (k) => `() => { const g = window.__game, V = window.V; const G = V.fresh(2); const S = G.state, F = G.fight, B = g.basin, c = B.columns[0], W = G.home, a = Math.atan2(c.x - W.x, c.z - W.z);
  G.debug.set('stalk'); Object.assign(S, { cool: 0, stun: 0, flash: 0, jabT: 9, chargeT: 9, digT: 9, stompT: 9, bellyT: 9, under: 0, met: true, last: 'sweep' }); const cd = F.slam.reach * 0.7; G.pos.set(c.x - Math.sin(a) * cd, 0, c.z - Math.cos(a) * cd); G.pos.y = g.world.height(G.pos.x, G.pos.z) + 0.9;
  const fx = c.x + Math.sin(a) * (c.solid.r + 5.5), fz = c.z + Math.cos(a) * (c.solid.r + 5.5); const hold = () => g.rig.reset(g.rig.pos.clone().set(fx, g.world.height(fx, fz) + 1.6, fz), a + Math.PI / 2); hold(); g.snap(); g.run.safe = 1e9;
  let t = 0, at = -1; const want = [0.5, 1.0, 1.4, 2.0, 3.6][${k}]; while (t < 9) { g.sim(1 / 30, V.none); hold(); t += 1 / 30; if (S.state === 'slam' && at < 0) at = t; if (at >= 0 && t - at >= want) break; }
  const side = a + Math.PI / 2, P = { x: c.x + Math.sin(side) * 21 - Math.sin(a) * 6, z: c.z + Math.cos(side) * 21 - Math.cos(a) * 6 }; V.look({ x: P.x, y: g.world.height(P.x, P.z) + 9, z: P.z }, { x: c.x - Math.sin(a) * 2, z: c.z - Math.cos(a) * 2 }, 2.5);
  return { t: +(t - at).toFixed(2), state: S.state, standing: c.standing }; }`;
for (let k = 0; k < 4; k++) if (want(`break${k + 1}`)) await shot(`break${k + 1}`, ['The fish hidden behind a column: his great claw goes up over it (the wind-up)', 'aimed at the column, its footprint on the bed', 'down on the column: it breaks', 'the drums falling, outward from the blow'][k], brk(k));
if (want('rubble')) await shot('rubble', 'The rubble after: low, it hides nothing', brk(4));
if (want('leave1')) await shot('leave1', 'The fish leaves the fight: nothing holds it in', `() => { const g = window.__game, V = window.V; const G = V.fresh(2); const W = G.home, a = 0.7, x = W.x + Math.sin(a) * 10, z = W.z + Math.cos(a) * 10; V.put(x, z, a); g.run.safe = 1e9; g.sim(3, V.still()); const go = { ...V.none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) }, sprint: true }; for (let t = 0; t < 2.5; t += 1 / 30) g.sim(1 / 30, go); V.own('look', 20); return { state: G.state.state }; }`);
if (want('leave2')) await shot('leave2', 'and he wanders his basin again', `() => { const g = window.__game, V = window.V; const G = V.fresh(2); const W = G.home, a = 0.7; V.put(W.x + Math.sin(a) * 60, W.z + Math.cos(a) * 60, a); g.run.safe = 1e9; g.sim(14, V.still()); V.above(W.x, W.z, 30); return { state: G.state.state, from: +Math.hypot(G.pos.x - W.x, G.pos.z - W.z).toFixed(1) }; }`);
if (want('lamp')) await shot('lamp', 'The Lamplighter in the library: among the Keepers, in no band yet', `() => { const g = window.__game; g.setPaused(true); g.openLibrary('lamplighter'); g.lib.pick('lamplighter'); g.lib.frame(0.3); for (let i = 0; i < 10; i++) g.lib.frame(0.05); return { where: document.getElementById('lib-where').textContent }; }`);
{ const f = path.join(OUT, `${prefix}.json`), was = fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : {}; fs.writeFileSync(f, JSON.stringify({ ...was, ...labels }, null, 1)); } // (a run of some names keeps the others' labels)
await browser.close(); server.close();
