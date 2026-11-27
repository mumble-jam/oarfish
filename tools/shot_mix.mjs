// Photographs a different mix each dive (bloom.js, MIX): each place of the quiet side awake and resting, each place in still water and in a current, the
// garden eels' meadow, the trumpetfish hanging in the sea rods, and a fragment carried in the mouth; from the adventure camera first, then the plate's.
//   node tools/shot_mix.mjs [prefix] [seed] [name…]     writes out/shots/<prefix>-<camera>-<name>.png, and their list in out/shots/<prefix>-list.txt
//   GAME_ROOT=<another checkout> photographs that one (what it has no mix for, it shows as it is: for a before and an after of the meadow and the
//   trumpetfish, `meadow` and `trumpet`); CAMS=look or CAMS=plate for one camera
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT || path.resolve(import.meta.dirname, '..');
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const prefix = process.argv[2] || 'mix', seed = +(process.argv[3] || 4242), only = process.argv.slice(4);
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${prefix}-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 750 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await page.evaluate((seed) => { window.__hold = true; const g = window.__game;
  window.S = { seed, none: { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false },
    // a new dive with the nest holding `circle` for the sand flat (or nothing); shells: kinds put on the body
    mode: 'point', fresh({ circle = null, shells = [], segs = 16 } = {}) { const n = g.nest; n.sandflat = circle ? { eels: null, circle } : null; localStorage.setItem('oarfish.nest', JSON.stringify(n)); g.setMode(this.mode); g.startRun(seed);
      g.run.segs = segs; g.buildFish(segs); g.dropShells(); for (const t of shells) g.giveShell(t); g.run.safe = 1e9; g.sim(0.2, this.none); return g.world.quiet.sandflat; },
    // the head `back` metres from (x, z), facing it from the bearing `from`, `lift` over the bed
    at(x, z, from, back, lift = 2) { const px = x + Math.sin(from) * back, pz = z + Math.cos(from) * back; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + lift, pz), from + Math.PI); g.cam.yaw = from; g.cam.ease = null; this.tilt(); g.snap(); },
    // the head `back` metres off (x, z) on the bearing `from`, side on to it (heading along the circle round it), the camera behind: it is beside the fish
    beside(x, z, from, back, lift = 2) { const px = x + Math.sin(from) * back, pz = z + Math.cos(from) * back, yaw = from + Math.PI / 2; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + lift, pz), yaw); g.cam.yaw = yaw + Math.PI; g.cam.ease = null; this.tilt(); g.snap(); },
    tilt() { g.cam.pitch = this.mode === 'look' ? 0.34 : 0.56; }, // each camera at its own resting tilt (LOOK_LEVEL, PLATE_LEVEL in main.js)
    swim(yaw, s, amount = 1, extra = {}) { g.sim(s, { ...this.none, dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, amount, ...extra }); },
    idle(s) { g.sim(s, this.none); }, table() { const sd = this.sand, f = sd.debug.foot, t = sd.debug.table; return { f, t, a: Math.atan2(f.x - t.x, f.z - t.z) }; }, get sand() { return window.__sand; } }; }, seed);
const shots = [];
let cam = 'look';
const shot = async (base, what, setup, arg) => { if (only.length && !only.includes(base)) return; const name = `${cam}-${base}`; await page.evaluate((m) => { S.mode = m; }, cam === 'plate' ? 'point' : 'look'); const info = await page.evaluate(setup, arg); await page.evaluate(() => { const g = window.__game; g.run.safe = 0; g.sim(1 / 60, S.none); g.run.safe = 1e9; }); await frame(); await page.screenshot({ path: out(name) }); shots.push(out(name)); console.log(`${out(name)}  ${what}${info ? '  ' + JSON.stringify(info) : ''}`); };
// a dive with the place `rest` resting (or none) and the water `water` ('still' or 'running'), drawn as the testing switches have it
await page.evaluate(() => { S.near = (p, from, back) => { const g = window.__game, px = p.x + Math.sin(from) * back + Math.cos(from) * 2.5, pz = p.z + Math.cos(from) * back - Math.sin(from) * 2.5; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 2, pz), from + Math.PI); g.cam.yaw = from; g.cam.ease = null; S.tilt(); g.snap(); }; }); // a little to one side of the line to p, looking along it, so the fish does not hide p
await page.evaluate(() => { S.dive = (rest = 'none', water = 'still') => { const g = window.__game, M = window.__mix; if (M) { M.rest = rest; M.current = water; } g.setMode(S.mode); g.startRun(S.seed); g.cam.zoom = 1; g.run.segs = 16; g.buildFish(16); g.run.safe = 1e9; g.sim(0.2, S.none); return g.world.quiet; }; });
const sandView = (arg) => { const q = S.dive(...arg), m = q.sandflat.meadow, a = Math.atan2(-q.sandflat.fx, -q.sandflat.fz); S.beside(m.x, m.z, a, m.r + 1, 2.2); S.idle(5); const sd = S.sand; return sd ? { rest: sd.state.rest, flow: +sd.state.flow.toFixed(2), up: sd.debug.allEels.filter((e) => e.want > 0.3).length } : null; };
const reefView = (arg) => { const q = S.dive(...arg).reef, g = window.__game, f = g.reef.fish[0], a = Math.atan2(f.home.x - q.x, f.home.z - q.z) + 0.5; S.near(f.home, a, 9); S.idle(5); return { resting: g.reef.state.resting, fish: g.reef.fish.map((x) => x.do) }; };
const kelpView = (arg) => { const q = S.dive(...arg).kelpwood, g = window.__game, C = q.clearing, a = Math.atan2(q.axis.ax - C.x, q.axis.az - C.z); S.at(C.x, C.z, a, C.r + 3, 2.6); S.idle(4); return { sleep: g.kelp.box.sleep, water: +(g.world.water?.current.value ?? 0).toFixed(2) }; };
const bloomView = (arg) => { S.dive(...arg); const g = window.__game, P = g.bloom.plan, a = Math.atan2(P.cur.z, -P.cur.x); S.at(P.x, P.z, a, P.R + 3, 3.5); g.cam.zoom = 2.2; S.idle(6); return { flow: +g.bloom.state.flow?.toFixed(2) }; };
for (cam of (process.env.CAMS || 'look,plate').split(',')) {
  // awake and resting, side by side
  await shot('sand-awake', 'the sand flat awake', sandView, ['none', 'still']);
  await shot('sand-rest', 'the sand flat resting: the eels down, a head here and there; the crabs in their shells', sandView, ['sandflat', 'still']);
  await shot('reef-awake', 'the reef head awake: a trumpetfish hanging by the rods', reefView, ['none', 'still']);
  await shot('reef-rest', 'the reef head resting: the trumpetfish gone off, the cleaners in', reefView, ['reef', 'still']);
  await shot('kelp-awake', 'the kelp forest\'s clearing awake: the box jelly on patrol', kelpView, ['none', 'still']);
  await shot('kelp-rest', 'the kelp forest resting: the box jelly lying still on the sand at the clearing\'s edge', kelpView, ['kelpwood', 'still']);
  // still and a current
  await shot('bloom-still', 'the bloom in still water', bloomView, ['none', 'still']);
  await shot('bloom-current', 'the bloom in a current: the bells crowded down-current, the nettles\' trains streaming', bloomView, ['none', 'running']);
  await shot('sand-current', 'the meadow in a current: the eels low and bent into it', sandView, ['none', 'running']);
  await shot('reef-current', 'the reef head in a current (its sea rods do not stream until the plants read world.water)', reefView, ['none', 'running']);
  await shot('kelp-current', 'the kelp forest in a current (the kelp does not stream until the plants read world.water)', kelpView, ['none', 'running']);
  // the meadow close, the trumpetfish at play distance, the fragment in the mouth (these three also from another checkout, for a before)
  await shot('meadow', 'the garden eels\' meadow from its rim', () => { const q = S.dive().sandflat, m = q.meadow, a = Math.atan2(-q.fx, -q.fz) + 0.4; S.at(m.x, m.z, a, m.r + 3, 2.4); S.idle(4); return null; });
  await shot('trumpet', 'a trumpetfish hanging in the rods, the fish 8 m off', () => { const q = S.dive().reef, g = window.__game, f = g.reef.fish[0], a = Math.atan2(f.home.x - q.x, f.home.z - q.z) + 0.9; S.near(f.home, a, 8); S.idle(3.4); g.sim(1 / 60, S.none); const v = f.a.object.position.clone().project(g.camera); return { sx: Math.round((v.x + 1) / 2 * innerWidth), sy: Math.round((1 - v.y) / 2 * innerHeight), glint: !!f.g?.visible }; });
  await shot('burrow', 'a goby and shrimp at their hole, the fish holding still 4 m off: the heap, the puffs and the goby', () => { const q = S.dive().sandflat, b = q.burrows[0]; S.beside(b.x, b.z, Math.atan2(q.x - b.x, q.z - b.z), 4, 2); S.idle(8); return { mood: S.sand.debug.burrows[0].mood }; });
  await shot('carry', 'a shell fragment carried in the mouth', () => { const q = S.dive().sandflat, g = window.__game; S.beside(q.x, q.z, 0.4, 4, 2.2); S.idle(0.3); S.sand.debug.fragment(); S.swim(g.rig.yaw, 0.6, 0.2); g.cam.ease = null; g.cam.yaw = g.rig.yaw + Math.PI + 0.35; S.tilt(); return null; });
}
await browser.close(); server.close();
fs.writeFileSync(path.resolve(import.meta.dirname, `../out/shots/${prefix}-list.txt`), shots.join('\n'));
