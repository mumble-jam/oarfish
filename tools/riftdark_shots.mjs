// The rift's look (riftlooks.js), glow against darkness: photographs every band's rift from the adventure camera at 25 m and close at the ledge, open,
// in both looks, and band 1 sealed in both; writes where the mouth and the bed round it fall on the screen (for the contrast, tools/riftdark_sheet.py);
// and checks the Workbench switch (both ways, live, kept over a reload), that the glow comes back as it was, and the breath's depth, open and sealed.
//   node tools/riftdark_shots.mjs [prefix]     writes out/shots/<prefix>-*.png and out/shots/<prefix>.json (under the lock, as every browser run)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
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
const prefix = process.argv[2] || 'riftdark', W = 1280, H = 720;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { errors.push(m.text()); console.log('[error]', m.text().slice(0, 300)); } });
await page.addInitScript(() => { window.__noNursery = true; try { if (!sessionStorage.getItem('rd')) { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.removeItem('oarfish.riftlook'); sessionStorage.setItem('rd', '1'); } } catch {} });
const url = `http://localhost:${server.address().port}/`;
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
await page.evaluate(() => { window.__hold = true; window.__game.startRun(4242); });
const outDir = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(outDir, { recursive: true });
const out = (n) => path.join(outDir, `${prefix}-${n}.png`);
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const report = { shots: {}, checks: {} };
const check = (name, ok, info) => { report.checks[name] = { ok, info }; console.log(ok ? 'PASS' : 'FAIL', name, JSON.stringify(info)); };

const go = (band) => page.evaluate((band) => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false };
  g.run.segs = 16; g.buildFish(16); g.enterFloor(band, false); g.run.safe = 1e9; g.sim(3.6, none); }, band);
const open = () => page.evaluate(() => { const g = window.__game; g.guard?.debug?.fall(); g.sim(4, { dir: null, amount: 1, vertical: 0, sprint: false }); return !!(g.guard?.state?.done); });
const setLook = (look) => page.evaluate((look) => { window.__game.riftLook.set(look); }, look);
// the fish put `a` metres across from the rift's middle line (near side), facing across; for 'far' moved so the camera stands 25 m from the rift's middle
const stand = (o) => page.evaluate((o) => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }, r = g.world.rift, goal = g.world.goal;
  const nx = r ? r.nx : 0, nz = r ? r.nz : 1; const put = (a) => { const U = o.u || 0, yaw = Math.atan2(nx, nz), k = a + (r ? r.mid(U) : 0), x = (r ? r.x + r.tx * U : goal.x) + nx * k, z = (r ? r.z + r.tz * U : goal.z) + nz * k;
    g.run.safe = 1e9; g.rig.reset(g.rig.pos.clone().set(x, (r ? r.y : g.world.height(x, z)) + o.up, z), yaw);
    g.cam.ease = null; g.cam.yaw = yaw + Math.PI; g.cam.pitch = o.pitch; g.cam.zoom = 1; g.snap(); g.sim(0.4, none); g.cam.yaw = yaw + Math.PI; g.cam.pitch = o.pitch; g.snap(); g.sim(1 / 60, none);
    const c = g.camera.position, wr = g.world.wrap; return Math.hypot(wr(c.x - goal.x), wr(c.z - goal.z)); };
  let a = o.a, d = put(a);
  if (o.far) for (let i = 0; i < 8 && Math.abs(d - o.far) > 0.4; i++) { a = Math.max(-60, Math.min(-2, a + (d - o.far))); d = put(a); }
  // where the mouth (over the cloud, between the ledges) and the bed round the rift fall on the screen
  g.camera.updateMatrixWorld(); const pts = { mouth: [], bed: [], near: [], far: [] }, v = g.camera.position.clone(), proj = (x, y, z) => { v.set(x, y, z).project(g.camera); return v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98 ? [Math.round((v.x * 0.5 + 0.5) * 1280), Math.round((0.5 - v.y * 0.5) * 720)] : null; };
  if (r) { const ox = g.world.size * Math.round((g.rig.pos.x - r.x) / g.world.size), oz = g.world.size * Math.round((g.rig.pos.z - r.z) / g.world.size);
    for (let u = -18; u <= 18; u += 1.5) {
      const inner = r.w(u) - r.ledge - 0.8; if (inner < 1) continue;
      for (let f = -1; f <= 1.001; f += 0.2) { const k = f * inner + r.mid(u), x = r.x + ox + r.tx * u + r.nx * k, z = r.z + oz + r.tz * u + r.nz * k; const p = proj(x, r.ledgeY - 0.8, z); if (p) pts.mouth.push(p); }
      for (const s of [-1, 1]) for (let e = 2; e <= 7; e += 1) { const k = s * (r.w(u) + e) + r.mid(u), x = r.x + ox + r.tx * u + r.nx * k, z = r.z + oz + r.tz * u + r.nz * k; const p = proj(x, g.world.drawn(x, z) + 0.05, z); if (p) { pts.bed.push(p); pts[s < 0 ? 'near' : 'far'].push(p); } }
    } }
  const L = r && r.look; return { cam: +d.toFixed(1), a: +a.toFixed(1), pts, dark: L ? { ...L } : null }; }, o);
const shoot = async (name, o) => { const at = await stand(o); await frame(); await page.screenshot({ path: out(name), timeout: 180000 }); report.shots[name] = at; console.log(name, 'cam', at.cam, 'pts', at.pts.mouth.length, at.pts.bed.length, JSON.stringify(at.dark)); };
const FAR = { a: -14, u: 9, up: 4, pitch: 0.45, far: 25 }, NEAR = (w) => ({ a: -(w + 0.5), u: 9, up: 2.6, pitch: 0.6 });

// ---- the switch, through the Workbench's own button: both ways, live; the glow as it was
await go(0);
const lampState = () => page.evaluate(() => { const g = window.__game, out = []; g.scene.traverse((o) => { if (o.isMesh && o.material && o.material.map && o.renderOrder <= -2 && o.renderOrder >= -4.5 && o.material.transparent) out.push([o.renderOrder, o.material.color.getHexString(), o.material.blending, o.scale.x, o.scale.y]); }); return JSON.stringify(out.sort()); });
const label = () => page.evaluate(() => document.getElementById('dev-riftlook')?.textContent);
const glow0 = await lampState(), lab0 = await label();
await page.evaluate(() => document.getElementById('dev-riftlook').click()); await page.evaluate(() => window.__game.sim(0.1, { dir: null, amount: 1, vertical: 0, sprint: false }));
const darkS = await lampState(), lab1 = await label(), look1 = await page.evaluate(() => window.__game.riftLook.look);
await page.evaluate(() => document.getElementById('dev-riftlook').click()); await page.evaluate(() => window.__game.sim(0.1, { dir: null, amount: 1, vertical: 0, sprint: false }));
const glow1 = await lampState(), lab2 = await label();
check('switch: label and default', lab0 === 'Rift look: glow' && lab1 === 'Rift look: darkness' && lab2 === 'Rift look: glow' && look1 === 'darkness', { lab0, lab1, lab2 });
check('switch: live (the lamps change the next frame)', darkS !== glow0, { changed: darkS !== glow0 });
check('glow comes back exactly (colour and blending of every lamp)', glow1 === glow0, { same: glow1 === glow0 });
const ratio = await page.evaluate(() => { const r = window.__game.world.rift; return r.light(); });
check('rift.light() (the seal reads it) the same in both looks', await page.evaluate(() => { const g = window.__game, a = g.world.rift.light(); g.riftLook.set('darkness'); g.sim(0, { dir: null, amount: 1, vertical: 0, sprint: false }); const b = g.world.rift.light(); g.riftLook.set('glow'); return Math.abs(a - b) < 1e-9; }), { light: ratio });

// ---- sealed: band 2 (the first band's Mason stands on its near side), both looks; the breath, sealed
await go(1); await setLook('glow'); await shoot('2-sealed-far-glow', FAR);
await setLook('darkness'); await shoot('2-sealed-far-dark', FAR);
const breathe = () => page.evaluate(() => { const g = window.__game, s = []; for (let i = 0; i < 64; i++) { g.sim(0.25, { dir: null, amount: 1, vertical: 0, sprint: false }); s.push(g.world.rift.look.strength); } return [Math.min(...s), Math.max(...s)]; });
const sealedB = await breathe();
check('sealed: flat and still', sealedB[1] - sealedB[0] < 1e-6, { min: sealedB[0], max: sealedB[1] });

// ---- every band, open: far and close, glow and darkness
const wOf = () => page.evaluate(() => { const r = window.__game.world.rift; return r ? r.w(0) - r.ledge : 0; });
for (const band of [0, 1, 2, 3, 4]) {
  await go(band);
  const opened = band < 4 ? await open() : null;
  if (band === 0) { await setLook('darkness'); await page.evaluate(() => window.__game.sim(3, { dir: null, amount: 1, vertical: 0, sprint: false })); const b = await breathe(); check('open: breathes within its few percent (period 7 s)', b[0] >= 0.949 && b[1] <= 1.051 && b[1] - b[0] > 0.05, { min: b[0], max: b[1] }); }
  const w = await wOf();
  for (const look of ['glow', 'darkness']) {
    await setLook(look);
    await shoot(`${band + 1}-open-far-${look === 'glow' ? 'glow' : 'dark'}`, FAR);
    await shoot(`${band + 1}-open-near-${look === 'glow' ? 'glow' : 'dark'}`, band < 4 ? NEAR(w) : { a: -9, up: 2.6, pitch: 0.4 });
  }
  console.log('band', band + 1, 'opened', opened);
}

// ---- remembered over a reload
await page.evaluate(() => window.__game.riftLook.set('darkness'));
await page.reload({ waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
const kept = await page.evaluate(() => [window.__game.riftLook.look, document.getElementById('dev-riftlook')?.textContent]);
check('remembered over a reload', kept[0] === 'darkness' && kept[1] === 'Rift look: darkness', { kept });
check('no page errors', errors.length === 0, { errors: errors.slice(0, 3) });
fs.writeFileSync(path.join(outDir, `${prefix}.json`), JSON.stringify(report));
await browser.close(); server.close();
