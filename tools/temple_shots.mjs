// Stills of the domed temple (band 1's landmark, game/landmarks.js) from the dive's own cameras, for a before-and-after sheet.
//   node tools/temple_shots.mjs <prefix> [seed]     (under the lock, as every browser run; GAME_ROOT=<checkout> for another copy)
// Into out/shots/<prefix>-<name>.png, world 4242 (or seed), a fish of 26 segments, nothing hunting:
//   out-look, out-plate:   the fish 48 m from the temple's middle, off the break's side, facing it (the same distance for any size; the adventure camera tilted nearly level, to see the dome)
//   in-*-look, in-*-plate: the fish inside at the same spots relative to the ring of columns (breach: half the ring in from it along the break's line,
//                          heading in; middle: 0.3 of the ring from the middle, across; wall: 0.75 of the ring, along the wall), the camera settled
//   breach-look:           the fish 0.4 of the ring outside the ring on the break's line, heading in
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const PREFIX = process.argv[2] || 'temple', SEED = +(process.argv[3] || 4242);
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); localStorage.setItem('oarfish.ui', JSON.stringify({ full: false })); } catch {} });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await page.evaluate((seed) => { window.__hold = true; const g = window.__game; g.startRun(seed); g.run.hush = 1e9; g.enterFloor(0, false); g.run.safe = 0;
  for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; }
  for (const h of g.foes.hooks || []) h.y0 += 500;
  g.run.segs = 26; g.run.debt.whole = 26; g.run.longest = 26; g.buildFish(26); g.cam.zoom = 1; for (const id of ['card', 'msg', 'hint']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } }, SEED);
const shot = async (name, spec) => {
  const info = await page.evaluate((spec) => { const g = window.__game, L = g.world.landmark, V = g.THREE.Vector3, ring = L.ring || 12.6, b = L.breach, bAz = Math.atan2(b.nx, b.nz), tierTop = 2 * (ring / 12.6 > 1.2 ? 1.5 : 1);
    const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
    const [r, da, head, yk] = spec.at, a = bAz + da, x = L.x + Math.sin(a) * r * (spec.abs ? 1 : ring), z = L.z + Math.cos(a) * r * (spec.abs ? 1 : ring);
    const y = Math.min(spec.y === 'out' ? g.world.height(x, z) + 4 : L.floorY + tierTop + yk, g.world.ceiling - 2.2), yaw = head === 'in' ? Math.atan2(L.x - x, L.z - z) : a + head;
    g.setMode(spec.cam, true); g.rig.reset(new V(x, y, z), yaw); g.cam.yaw = spec.cam === 'look' ? yaw + Math.PI : bAz + (spec.plateYaw ?? 0.9); g.cam.pitch = spec.pitch ?? (spec.cam === 'look' ? 0.34 : 0.56); g.cam.ease = null; g.snap();
    for (let i = 0; i < 20; i++) { g.run.safe = 0; g.sim(0.05, none); if (spec.pitch !== undefined) g.cam.pitch = spec.pitch; g.cam.yaw = spec.cam === 'look' ? g.rig.yaw + Math.PI : bAz + (spec.plateYaw ?? 0.9); }
    return { ring, cam: g.camera.position.toArray().map((v) => +v.toFixed(1)), fish: g.rig.pos.toArray().map((v) => +v.toFixed(1)), at: [+L.x.toFixed(1), +L.y.toFixed(1), +L.z.toFixed(1)], room: g.cam.room }; }, spec);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(OUT, `${PREFIX}-${name}.png`) });
  console.log(name, JSON.stringify(info));
};
// [r (of the ring, or metres with abs), angle off the break's line, heading ('in' to the middle, or radians off the angle), height over the seats' top]
await shot('out-look', { cam: 'look', at: [48, 0.6, 'in', 0], abs: true, y: 'out', pitch: 0.05 });
await shot('out-plate', { cam: 'point', at: [48, 0.6, 'in', 0], abs: true, y: 'out', plateYaw: 0.6 });
await shot('breach-look', { cam: 'look', at: [1.4, 0, 'in', 3], y: 'in' });
for (const [k, at] of [['breach', [0.5, 0, 'in', 3]], ['middle', [0.3, 1.9, Math.PI / 2, 2.5]], ['wall', [0.75, -1.2, Math.PI / 2, 3]]]) {
  await shot(`in-${k}-look`, { cam: 'look', at });
  await shot(`in-${k}-plate`, { cam: 'point', at });
}
await browser.close(); server.close(); process.exit(0);
