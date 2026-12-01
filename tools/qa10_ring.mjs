// qa10: the rings and the rings' look round a spot, in the home copy and the next ones.
//   node tools/qa10_find.mjs <band> [x,z] [r]   (under the lock)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const band = +(process.argv[2] || 0), [px, pz] = (process.argv[3] || '0,0').split(',').map(Number), R = +(process.argv[4] || 4);
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
await page.addInitScript((pre) => { window.__pre = pre; window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} }, (process.argv[4] || '').split(';').filter(Boolean).map((p) => p.split(',').map(Number)));
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
const out = await page.evaluate(([band, px, pz]) => { const g = window.__game, none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9; g.sim(1, none); const T = g.world.size, res = [];
  const at = (x, z, tag) => { const y = g.world.drawn(x, z) + 4; g.rig.reset(g.rig.pos.clone().set(x, y, z), 0); g.cam.ease = null; g.cam.yaw = Math.PI; g.snap(); g.sim(0.5, none); g.snap(); g.ringsFrame(1 / 60);
    const h = g.rig.joints[0], L = g.rings.debug;
    const rings = g.world.schools.filter((s) => s.ring && s.ring.visible).map((s) => { const e = s.ring.matrixWorld.elements, st = L.seen.get(s.ring); return { kind: s.kind || s.tier, d: +Math.hypot(s.x - h.x, s.z - h.z).toFixed(1), ring: [+(e[12] - h.x).toFixed(1), +(e[14] - h.z).toFixed(1)], threat: +s.threat.toFixed(2), ball: s.ball, k: st && +st.k.toFixed(3), was: st?.was }; });
    const U = L.shared.uA.value; res.push({ tag, live: L.live, rings, uA: Array.from({ length: L.live }, (_, i) => [+(U[i].x - h.x).toFixed(1), +(U[i].z - h.z).toFixed(1)]) }); };
  for (const [qx, qz] of (window.__pre || [])) { at(qx, qz, 'pre'); at(qx + T, qz, 'pre'); at(qx, qz, 'pre'); at(qx, qz + T, 'pre'); at(qx, qz, 'pre'); } res.length = 0;
  at(px, pz, 'home'); at(px + T, pz, 'next x'); at(px, pz, 'home2'); at(px, pz + T, 'next z'); at(px, pz, 'home3'); return res; }, [band, px, pz]);
for (const r of out) console.log(JSON.stringify(r)); await browser.close(); server.close();
