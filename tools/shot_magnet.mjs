// Photographs the disc magnet (discs.js, DISCS.magnet): a fish swimming past seven discs on the bed, a frame every 1/15 s for 1.6 s, with the
// plain magnet and with the Workbench's ×6; then the offering's payout over the rift, every 0.1 s, its discs coming to the fish.
//   node tools/shot_magnet.mjs [prefix]      writes out/shots/<prefix>-{x1,x6,offer}-<k>.png and prints one line a frame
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const prefix = process.argv[2] || 'magnet';
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 560, height: 380 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'look' })); } catch {} });

await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  // seven discs on the bed beside the fish's path, from 0.2 m to 4.5 m off it, 3 to 6.6 m ahead of where it starts
  const SCATTER = [[0.8, 0.25], [1.4, -0.6], [2, 0.9], [2.6, -1.5], [3.2, 2.4], [3.8, -3.4], [4.4, 4.2]];
  window.M = {
    none,
    setup(tries) { g.setMode('look'); g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9;
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      window.__leaf?.show?.('work'); for (let i = 0; i < tries; i++) document.getElementById('dev-magnet').click(); g.setPaused?.(false);
      if (!this.spot) { const P = g.world.pieces().filter((p) => !/pebble|grass|shell/i.test(p.name)), s = g.world.spawn, yaw = 1.9, fx = Math.sin(yaw), fz = Math.cos(yaw); let best = -1; // open ground, nothing standing near the way
        for (let dx = -36; dx <= 36; dx += 3) for (let dz = -36; dz <= 36; dz += 3) { const x = s.x + dx, z = s.z + dz; if (Math.hypot(dx, dz) < 8) continue; let near = 99;
          for (let k = -2; k <= 10; k += 2) { const px = x + fx * k, pz = z + fz * k; for (const p of P) near = Math.min(near, Math.hypot(p.x - px, p.z - pz)); }
          if (near > best) { best = near; this.spot = { x, z, yaw }; } } }
      const { x, z, yaw } = this.spot; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), yaw); g.snap(); g.discs.debug.loose.length = 0; g.sim(0.6, none);
      const h = g.rig.snout, f = g.rig.forward, fx = f.x, fz = f.z, n = Math.hypot(fx, fz), px = fz / n, pz = -fx / n; this.path = { x: h.x, z: h.z, fx: fx / n, fz: fz / n, px, pz };
      for (const [a, b] of SCATTER) { const lx = h.x + this.path.fx * a + px * b, lz = h.z + this.path.fz * a + pz * b, ly = g.world.drawn(lx, lz, 0.1) + 0.02;
        g.discs.debug.loose.push({ kind: ['copper', 'pearl', 'gold'][Math.round(Math.abs(b) * 3) % 3], x: lx, y: ly, z: lz, vx: 0, vy: 0, vz: 0, yaw: a, tip: 0.1, spin: 0, mode: 'lie', t: 0, wait: 0, settle: 'lie', life: Infinity, seed: (a * 0.37 + Math.abs(b) * 0.11) % 1, placed: true }); }
      const P = this.path, cx = P.x + P.fx * 2.2, cz = P.z + P.fz * 2.2, y = g.world.height(cx, cz);
      this.cam = () => { g.camera.position.set(cx - P.px * 4.6 - P.fx * 1.2, y + 4.2, cz - P.pz * 4.6 - P.fz * 1.2); g.camera.lookAt(cx + P.px * 0.6, y + 0.6, cz + P.pz * 0.6); };
      return { magnet: g.magnet, label: document.getElementById('dev-magnet').textContent }; },
    swim(dt) { const P = this.path; g.sim(dt, { ...none, dir: { x: P.fx, y: 0, z: P.fz }, amount: 0.7 }); },
    state() { const D = g.discs; return { coat: D.count, flying: D.debug.flying(), lying: D.debug.lying(), speed: +g.rig.speed.toFixed(2) }; },
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name, k, label) => { await page.evaluate(() => window.M.cam?.()); await frame(); const file = path.join(OUT, `${prefix}-${name}-${String(k).padStart(2, '0')}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}`); };
for (const [name, tries] of [['x1', 0], ['x6', 2]]) {
  console.log(name, JSON.stringify(await page.evaluate((t) => window.M.setup(t), tries)));
  for (let k = 0; k < 24; k++) { const st = await page.evaluate(() => JSON.stringify(window.M.state())); await shot(name, k, st); await page.evaluate(() => window.M.swim(1 / 15)); }
}
// the offering's payout: a fragment carried out over the rift and given; the discs it pays come to the fish (DISCS.magnet.rescue)
{
  const r = await page.evaluate(() => { const g = window.__game; g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; for (const b of g.foes.biters) { b.alive = false; (b.mesh || b.group).visible = false; }
    window.__leaf?.show?.('work'); document.getElementById('dev-mural-haul').click(); g.setPaused?.(false); g.sim(0.3, window.M.none);
    const R = g.world.rift; window.M.cam = () => { const h = g.rig.snout, f = g.rig.forward; g.camera.position.set(h.x - f.x * 7 + f.z * 6, h.y + 6, h.z - f.z * 7 - f.x * 6); g.camera.lookAt(h.x + f.x * 2, h.y - 1, h.z + f.z * 2); };
    window.M.go = (dt) => g.sim(dt, { ...window.M.none, dir: { x: R.nx, y: 0, z: R.nz }, amount: 0.7 });
    window.M.state = () => ({ coat: g.discs.count, flying: g.discs.debug.flying(), thrown: g.discs.debug.loose.filter((l) => l.offer).length, low: +Math.min(0, ...g.discs.debug.loose.filter((l) => l.offer).map((l) => l.y - g.rig.snout.y)).toFixed(1), held: !!g.run.haul, hauled: g.run.hauled });
    let t = 0; for (; t < 12 && g.run.haul; t += 1 / 30) window.M.go(1 / 30);
    { const L = g.discs.debug.loose.filter((l) => l.offer), c = L.reduce((a, l) => ({ x: a.x + l.x / L.length, y: a.y + l.y / L.length, z: a.z + l.z / L.length }), { x: 0, y: 0, z: 0 });
      // from the side, along the rift, a little above where they were thrown: up, hanging and down into the rift are all in the picture
      window.M.cam = () => { g.camera.position.set(c.x - R.tx * 9.5 - R.nx * 2.5, c.y + 2.2, c.z - R.tz * 9.5 - R.nz * 2.5); g.camera.lookAt(c.x, c.y + 1.2, c.z); }; }
    return { t: +t.toFixed(2), ...window.M.state() }; });
  console.log('offering', JSON.stringify(r));
  for (let k = 0; k < 24; k++) { const st = await page.evaluate(() => JSON.stringify(window.M.state())); await shot('offer', k, st); await page.evaluate((dt) => window.__game.sim(dt, window.M.none), k < 10 ? 0.25 : 0.5); }
  console.log('offering after', await page.evaluate(() => { window.M.go(3); return JSON.stringify(window.M.state()); }));
}
await browser.close(); server.close();
