// Photographs each band's far backdrop (crater.js): from the band's start, the adventure camera toward the drop (the side the rift lies on),
// toward the wall (behind), and looking up toward the opening; and the plate camera toward the drop.
//   node tools/shot_crater.mjs [prefix] [band…] [--off] [--lap]     writes out/shots/<prefix>-<band>-<drop|wall|up|plate>.png
//   (the "Crater backdrop" is off as shipped; this turns it on, saved so, before the page opens)
//   --off: with the "Crater backdrop" switch turned off in the page, as a player would (the look as it was); --stored: off from the start (saved so); --lap: also from the same heading after a lap round the band and back
//   GAME_ROOT=<another checkout> photographs the game there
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
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const args = process.argv.slice(2), off = args.includes('--off'), stored = args.includes('--stored'), lap = args.includes('--lap');
const rest = args.filter((a) => !a.startsWith('--')), prefix = rest.find((a) => !/^\d$/.test(a)) || 'crater', bands = rest.filter((a) => /^\d$/.test(a)).map(Number);
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${prefix}-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { let x = 12345; Math.random = () => { x = (x * 1103515245 + 12345) % 2147483648; return x / 2147483648; }; }); // the same chance every run, so two runs (or two checkouts, GAME_ROOT) can be compared pixel for pixel
await page.addInitScript((stored) => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: f.mode || 'point', crater: !stored })); } catch {} }, stored); // on unless --stored (it is off as shipped)
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.evaluate(() => { window.__hold = true; window.__game.startRun(4242); });
if (off) console.log('switched off:', await page.evaluate(() => { const box = document.getElementById('f-crater'); if (box.checked) box.click(); return !window.__game.crater.on && !box.checked; }));
if (!process.env.HUD) await page.addStyleTag({ content: '#stage > *:not(canvas) { visibility: hidden !important; }' }); // the picture alone (HUD=1 keeps the plate and the lettering)
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// the fish at the band's start (or `shift` whole bands round, which is the same place), facing `face` ('drop' or 'wall'); the camera behind it
const stand = (band, face, mode, pitch, laps = 0) => page.evaluate(([band, face, mode, pitch, laps]) => {
  const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false };
  if (g.run.floor !== band || !window.__stood) { window.__stood = true; g.run.segs = 12; g.buildFish(g.run.segs); g.enterFloor(band, false); g.run.safe = 1e9; g.sim(1, none); }
  for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  g.run.safe = 1e9; g.setMode(mode);
  const w = g.world, s = w.spawn, dx = w.wrap(w.goal.x - s.x), dz = w.wrap(w.goal.z - s.z), l = Math.hypot(dx, dz) || 1, k = face === 'drop' ? 1 : -1;
  const fx = (k * dx) / l, fz = (k * dz) / l, x = s.x + laps * w.size, z = s.z;
  const put = () => { g.rig.reset(g.rig.pos.clone().set(x, w.height(x, z) + 3, z), Math.atan2(fx, fz)); g.cam.ease = null; g.cam.yaw = Math.atan2(fx, fz) + Math.PI; g.cam.zoom = 1; g.cam.pitch = pitch; g.snap(); };
  put(); g.sim(0.3, none); put(); g.sim(0.02, none); put();
  return { band, face, mode, cam: g.camera.position.toArray().map((v) => +v.toFixed(1)) };
}, [band, face, mode, pitch, laps]);
// drop, wall: the adventure camera tilted a little up from where it settles (0.1); up: as far up as it goes (-0.3); level: where it settles behind the fish (0.34)
const views = [['drop', 'drop', 'look', 0.1], ['wall', 'wall', 'look', 0.1], ['up', 'drop', 'look', -0.3], ['level', 'drop', 'look', 0.34], ['plate', 'drop', 'point', 0.56], ['plate-low', 'drop', 'point', 0.16]];
for (const band of bands.length ? bands : [0, 1, 2, 3, 4]) {
  for (const [name, face, mode, pitch] of views) { const at = await stand(band, face, mode, pitch); await frame(); await page.locator('canvas').first().screenshot({ path: out(`${band}-${name}`) }); console.log(JSON.stringify(at)); }
  if (lap) { const at = await stand(band, 'drop', 'look', 0.1, 1); await frame(); await page.locator('canvas').first().screenshot({ path: out(`${band}-drop-lap`) }); console.log('lap', JSON.stringify(at)); }
}
await browser.close(); server.close();
