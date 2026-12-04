// The bold bed's steepest faces, swum (the job "dome", 4 Dec): do the fish and both cameras cope where the shaped bed is steepest?
//   node tools/bed_steep.mjs [--seeds 4242,7,1] [--n 6]      (under the lock, as every browser run)
// For each world, band 1 and band 3 (the rough one): the n steepest drawn triangles in open ground (outside the rift's shelf and every levelled place),
// and at each a fish of 20 segments swims across the face both ways, up it and down it, as low as it will go (dive held), from 12 m before it for 6 s each way (the body counted from 2.5 s, once it lies along its own path), in each
// camera. Measured every frame: the lowest any joint of the body comes to the bed under it (the rig holds the head 0.7 m off it, rig.js), the
// camera's height over the bed under it (main.js keeps it 1.2 m off), and whether the bed stands between the camera and the head (a ray, 20 steps).
// The walkers (the Keeper, the Mason, the hermit crabs, the octopus) live on levelled ground (bed_check `level`): none of them stands on a dune.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const SEEDS = opt('--seeds', '4242,7,1').split(',').map(Number), N = +opt('--n', 6);
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); } res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage(); let errors = 0;
page.on('pageerror', (e) => { errors++; console.log('[pageerror]', e.message); });
await page.addInitScript(() => { window.__noNursery = true; localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); localStorage.setItem('oarfish.bed', JSON.stringify('bold')); });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 }); await page.evaluate(() => { window.__hold = true; });
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`); };
const rows = [];
for (const seed of SEEDS) for (const band of [0, 2]) {
  const r = await page.evaluate(({ seed, band, N }) => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
    g.startRun(seed); if (band) g.enterFloor(band, false); for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) b.alive = false; for (const h of g.foes.hooks || []) h.y0 += 500; g.run.safe = 1e9; g.run.segs = 20; g.buildFish(20);
    const w = g.world, lv = w.bed.plan.level, open = (x, z) => (!w.rift || w.rift.in(x, z) < -14) && lv.every(([a, b, rr]) => Math.hypot(w.wrap(x - a), w.wrap(z - b)) > rr + 2);
    const steep = []; for (let x = 0.7; x < w.size; x += 1.5) for (let z = 0.7; z < w.size; z += 1.5) { if (!open(x, z)) continue; const gx = (w.drawn(x + 0.05, z) - w.drawn(x - 0.05, z)) / 0.1, gz = (w.drawn(x, z + 0.05) - w.drawn(x, z - 0.05)) / 0.1; steep.push([Math.hypot(gx, gz), x, z, Math.atan2(gx, gz)]); }
    steep.sort((a, b) => b[0] - a[0]); const picks = []; for (const s of steep) { if (picks.every((p) => Math.hypot(w.wrap(p[1] - s[1]), w.wrap(p[2] - s[2])) > 12)) picks.push(s); if (picks.length >= N) break; }
    const out = { seed, band: band + 1, faces: picks.map((p) => +p[0].toFixed(2)), body: Infinity, head: Infinity, cam: Infinity, hid: 0, frames: 0 };
    for (const mode of ['point', 'look']) { g.setMode(mode, true);
      for (const [, x, z, up] of picks) for (const yaw of [up, up + Math.PI, up + Math.PI / 2, up - Math.PI / 2]) { const sx = x - Math.sin(yaw) * 12, sz = z - Math.cos(yaw) * 12;
        g.rig.reset(g.rig.pos.clone().set(sx, w.height(sx, sz) + 1, sz), yaw); g.snap(); if (mode === 'look') { g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.3; }
        for (let t = 0; t < 6; t += 1 / 30) { const settled = t > 2.5; /* (the body is laid straight behind the head when it is put down, through whatever rises behind it: counted once it lies along its own path) */ g.sim(1 / 30, { ...none, dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, vertical: -1 }); out.frames++;
          if (settled) for (const j of g.rig.joints) out.body = Math.min(out.body, j.y - w.height(j.x, j.z)); out.head = Math.min(out.head, g.rig.pos.y - w.height(g.rig.pos.x, g.rig.pos.z));
          const c = g.camera.position, h = g.rig.pos; out.cam = Math.min(out.cam, c.y - w.height(c.x, c.z));
          let hid = false; for (let i = 1; i < 20; i++) { const k = i / 20, px = c.x + (h.x - c.x) * k, py = c.y + (h.y - c.y) * k, pz = c.z + (h.z - c.z) * k; if (py < w.height(px, pz) - 0.05) { hid = true; break; } } if (hid) out.hid++; } } }
    for (const k of ['body', 'head', 'cam']) out[k] = +out[k].toFixed(2); g.setMode('point', true); return out; }, { seed, band, N });
  rows.push(r); console.log(JSON.stringify(r)); }
const all = (k) => Math.min(...rows.map((r) => r[k])), hid = rows.reduce((s, r) => s + r.hid, 0), fr = rows.reduce((s, r) => s + r.frames, 0);
check(`on the steepest faces of the bold bed (${rows.map((r) => r.faces[0]).join(', ')} rise over run at the steepest of each), swum across, up and down as low as it goes in both cameras: the head never under 0.65 m off the bed (lowest ${all('head')}), no joint of the body in it (lowest ${all('body')} m over it), the camera never under 1.1 m off it (lowest ${all('cam')}), and the bed between the camera and the head in under 1% of frames (${hid} of ${fr})`,
  all('head') >= 0.65 && all('body') > 0 && all('cam') >= 1.1 && hid / fr < 0.01);
if (errors) { fails++; console.log(`FAIL  ${errors} page errors`); }
console.log(fails ? `${fails} failed` : 'all passed'); await browser.close(); server.close(); process.exit(fails ? 1 : 0);
