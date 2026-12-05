// Pictures for the column step (5 Dec): a 16-segment fish rising beside a lone column of world 4242 from 3 m under its top and over it (test_game's
// column check), seen from the side, three frames in a row at the moment the body hopped, in this checkout and in another (GAME_ROOT, the before).
//   node tools/shot_colstep.mjs <prefix> [t0 | scan]   writes out/shots/<prefix>-<n>.png from t0 on; scan: prints the worst hop of the run (a browser: under the lock)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const HERE = path.resolve(import.meta.dirname, '..'), ROOT = process.env.GAME_ROOT || HERE;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(HERE, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const prefix = process.argv[2] || 'colstep', scan = process.argv[3] === 'scan', t0 = +(process.argv[3] || 1.817);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 560, height: 520 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
await page.addStyleTag({ content: '#stage > :not(canvas) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game; g.startRun(4242); g.run.safe = 1e9;
  for (const b of g.foes.biters) { b.alive = false; if (b.mesh) b.mesh.visible = false; } for (const a of g.foes.anglers || []) { a.alive = false; if (a.group) a.group.visible = false; }
  const W = g.world, c = W.solids.filter((c) => c.top !== undefined && c.r > 0.7 && c.r < 0.9 && c.top - W.height(c.x, c.z) > 3).find((c) => W.solids.every((d) => d === c || Math.hypot(d.x - c.x, d.z - c.z) > 6));
  g.run.segs = 16; g.buildFish(16); const yaw = 0.5 + Math.PI, rig = g.rig; rig.reset(rig.pos.clone().set(c.x + Math.sin(0.5) * 2.6, c.top - 3, c.z + Math.cos(0.5) * 2.6), yaw);
  window.__cs = { c, t: 0, prev: rig.joints.map((j) => j.clone()), inp: { dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, amount: 1, vertical: 1, sprint: false, gentle: false, coil: 0, tight: false, bite: false } }; });
const step = (until, draw) => page.evaluate(([until, draw]) => { const g = window.__game, S = window.__cs, rig = g.rig, c = S.c; let most = 0, at = 0, worst = { m: 0 };
  while (S.t < until - 1e-6) { if (rig.pos.y > c.top + 1.2) S.inp.vertical = 0; g.sim(1 / 60, S.inp); S.t += 1 / 60;
    const J = rig.joints, head = J[0].distanceTo(S.prev[0]); most = 0; for (let k = 1; k < J.length; k++) { const m = J[k].distanceTo(S.prev[k]) - head; if (m > most) { most = m; at = k; } } S.prev = J.map((j) => j.clone()); if (most > worst.m) worst = { m: +most.toFixed(3), k: at, t: +S.t.toFixed(3) }; }
  if (draw) { const s = 0.5 + Math.PI / 2; g.camera.fov = 40; g.camera.updateProjectionMatrix(); g.camera.position.set(c.x + Math.sin(s) * 7.5, c.top - 0.8, c.z + Math.cos(s) * 7.5); g.camera.lookAt(c.x, c.top - 1.6, c.z);
    g.scene.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; }); g.renderer.render(g.scene, g.camera); }
  return { t: +S.t.toFixed(3), most: +most.toFixed(3), at, worst }; }, [until, draw]);
fs.mkdirSync(path.join(HERE, 'out/shots'), { recursive: true });
if (scan) { console.log('scan', JSON.stringify((await step(5, false)).worst)); await browser.close(); server.close(); process.exit(0); }
await step(t0 - 1 / 60, false);
for (let i = 0; i < 3; i++) { const r = await step(t0 + i / 60, true); console.log(JSON.stringify(r)); await page.screenshot({ path: path.join(HERE, `out/shots/${prefix}-${i}.png`) }); }
await browser.close(); server.close();
