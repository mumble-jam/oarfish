// Photographs young fry (game/fry.js) from the game's own camera, with the help put away: a small swarm of the band's own beside young fry come back
// to an emptied home (for the picture only, the emptied home's swarm is drawn up three metres from the other, so both are in one frame); the young
// fry at their own home; and a fish under eight segments snapping one of them, the fish streaking to its mouth. Then tiles them into one sheet.
//   node tools/shot_fry.mjs [out.jpg] [seed]       writes out/shots/fry-<n>.png and the sheet (default out/shots/fry-sheet.jpg)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const sheet = process.argv[2] || path.resolve(import.meta.dirname, '../out/shots/fry-sheet.jpg'), seed = +(process.argv[3] || 4242);
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/fry-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 750 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // the plate camera, as the other shot tools
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const files = [];
const shot = async (n, what) => { await frame(); await page.screenshot({ path: out(n) }); files.push(out(n)); console.log(`${out(n)}  ${what}`); };
await page.evaluate((seed) => { window.__hold = true; const g = window.__game;
  window.S = { none: { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false },
    smalls: () => g.world.schools.filter((sc) => sc.tier === 's' && !sc.bloom && !sc.of && sc.kind !== 'half' && sc !== g.world.schools[0]),
    // a fresh dive, the fish bitten so that something is owed, one small swarm eaten and eight young fish come back to its home
    fresh() { localStorage.removeItem('oarfish.nest'); g.startRun(seed); g.run.safe = 1e9; g.sim(0.2, this.none); const [a, b] = this.smalls(); g.world.take(a); g.run.debt.whole = 14;
      for (let i = 0; i < 8; i++) g.world.revive(a); g.sim(0.3, this.none); return { young: a, whole: b }; },
    // the fish `d` metres off a point, facing it, the camera behind and drawn in
    face(px, py, pz, yaw, d, zoom = 0.45) { g.rig.reset(g.rig.pos.clone().set(px - Math.sin(yaw) * d, py, pz - Math.cos(yaw) * d), yaw); g.cam.yaw = yaw + Math.PI; g.cam.zoom = zoom; g.snap(); } };
}, seed);
// 0. side by side: a small swarm of the band's own (left) and young fry (right), the fish looking on from far enough not to corner them
await page.evaluate(() => { const g = window.__game, { young, whole } = S.fresh();
  young.hx = whole.hx + 3; young.hz = whole.hz; young.hy = whole.hy; young.ph = whole.ph; young.r = whole.r; young.clock = whole.clock; young.px = young.pz = 0; // (drawn up beside it, for the picture)
  g.sim(0.5, S.none); S.face(whole.x + 1.5, whole.y + 0.4, whole.z, 0, 9.5, 0.4); g.sim(1.2, S.none); g.run.safe = 1e9; });
await shot(0, 'a small swarm of the band\'s own beside young fry come back');
// 1. the young fry at their own emptied home, as met in a dive
await page.evaluate(() => { const g = window.__game, { young } = S.fresh(); S.face(young.x, young.y + 0.3, young.z, 0.8, 9, 0.55); g.sim(1.2, S.none); });
await shot(1, 'young fry at an emptied home');
// 2. a fish of six snapping one: head first into them, caught the moment a fish leaves the swarm for its mouth
await page.evaluate(() => { const g = window.__game, { young } = S.fresh(); g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 10;
  S.face(young.x, young.y, young.z, 2.2, 3.2, 0.42); const n0 = g.run.snapped || 0;
  for (let t = 0; t < 4 && (g.run.snapped || 0) === n0; t += 1 / 30) { const dx = young.x - g.rig.snout.x, dz = young.z - g.rig.snout.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 30, { ...S.none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.35, vertical: Math.max(-1, Math.min(1, young.y - g.rig.snout.y)) }); }
  g.sim(0.2, S.none); window.__snapLeft = young.left; });
await shot(2, 'a fish of six snapping a young fish');
// 3. the same a moment later, a second one on its way
await page.evaluate(() => { const g = window.__game; const n0 = g.run.snapped; for (let t = 0; t < 2 && g.run.snapped === n0; t += 1 / 30) g.sim(1 / 30, S.none); g.sim(0.15, S.none); });
await shot(3, 'and another');
const info = await page.evaluate(() => ({ snapped: window.__game.run.snapped, segs: window.__game.run.segs, owed: window.__game.owed() }));
console.log('snapped', JSON.stringify(info));
await browser.close(); server.close();
execFileSync('python3', [path.join(import.meta.dirname, 'sheet.py'), sheet, '2', '900', ...files], { stdio: 'inherit' });
console.log(sheet);
