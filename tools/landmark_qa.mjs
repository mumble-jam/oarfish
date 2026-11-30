// The landmarks looked at from where no suite looks, and what they cost to draw (the full check of the monuments job, qa-monuments, 30 Nov).
//   node tools/landmark_qa.mjs [seeds…] [--measure-only]      (under the lock, as every browser run; seeds default 1 7 4242)
// For each landmark (temple band 1, ancestor band 2, colonnade band 4) in each world, into out/shots/lq-<kind>-<seed>-<view>.png:
//   near:    the adventure camera, the fish 15 m from its middle on the start's side, facing it (renderer.info's draw calls and triangles taken here)
//   inside:  the temple from its floor toward the break; the ancestor's gap; the colonnade's heart
//   third:   the temple from 25 m on the side away from the break (is the shaft seen through the dome?); the ancestor with the fish swum up to its
//            ceiling by the head (how high it got, and the head's height); the colonnade from the plate camera high over it with the hunters left live
// GAME_ROOT=<another checkout> with SPOTS='[{"seed":4242,"band":0,"x":..,"z":..}, …]': draws the same 'near' spots in a build with no landmarks, to
// compare draw calls and triangles (only the comparison means anything here: a software renderer).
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
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const args = process.argv.slice(2), measureOnly = args.includes('--measure-only') || !!process.env.GAME_ROOT;
const seeds = args.filter((a) => /^\d+$/.test(a)).map(Number); if (!seeds.length) seeds.push(1, 7, 4242);
const SPOTS = process.env.SPOTS ? JSON.parse(process.env.SPOTS) : null;
const ev = (fn, a) => page.evaluate(fn, a);
const frame = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await ev(() => { window.__hold = true; const g = window.__game; if (g.teach) g.teach.on = false;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.Q = { none, put(x, y, z, yaw) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    // the fish at (x, y, z) heading yaw, swimming gently on for a moment (a fish let be hangs head up); the camera behind it
    view(o) { const T = window.Q; g.setMode(o.mode || 'look'); T.put(o.x, o.y, o.z, o.yaw); g.cam.ease = null; g.sim(o.settle ?? 0.5, { ...T.none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true });
      g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); g.cam.pitch = o.pitch ?? 0.15; g.cam.zoom = o.zoom ?? 1; g.snap(); } }; });
const KIND = { 0: 'temple', 1: 'ancestor', 3: 'colonnade' };
const rows = [];
const info = async () => ev(async () => { const g = window.__game; g.renderer.info.autoReset = false; g.sim(0.02, window.Q.none()); g.renderer.info.reset(); await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); const i = g.renderer.info.render; const o = { calls: i.calls, tris: i.triangles }; g.renderer.info.autoReset = true; return o; });
const shot = async (name) => { if (measureOnly) return; await ev(() => window.__game.sim(0.02, window.Q.none())); await frame(); await frame(); await page.screenshot({ path: path.join(OUT, `lq-${name}.png`) }); console.log('shot', name); };
for (const seed of seeds) for (const band of [0, 1, 3]) {
  const kind = KIND[band];
  const L = await ev(([seed, band]) => { const g = window.__game; g.startRun(seed); g.run.hush = 0; g.run.safe = 1e9; if (band) g.enterFloor(band, false); g.sim(0.5, window.Q.none()); g.buildFish(26); g.run.segs = 26; g.run.longest = 26; if (g.run.debt) g.run.debt.whole = 26;
    const w = g.world, l = w.landmark, s = w.spawn; if (!l) return { none: true, sx: s.x, sz: s.z };
    return { x: l.x, y: l.y, z: l.z, yaw: l.yaw, gap: l.gap, head: l.head, breach: l.breach, floorY: l.floorY, baseY: l.baseY, mids: l.mid ? [0.85, 0.93, 1].map((u) => l.mid(u)) : null, sx: s.x, sz: s.z, ceiling: w.ceiling };
  }, [seed, band]);
  let at = L; if (L.none) { const s = SPOTS && SPOTS.find((p) => p.seed === seed && p.band === band); if (!s) continue; at = { ...L, ...s }; }
  const toward = Math.atan2(at.x - at.sx, at.z - at.sz), H = (x, z) => ev(([x, z]) => window.__game.world.height(x, z), [x, z]);
  // near: 15 m out on the start's side
  { const x = at.x - Math.sin(toward) * 15, z = at.z - Math.cos(toward) * 15; await ev((o) => window.Q.view(o), { x, y: (await H(x, z)) + 3, z, yaw: toward, pitch: 0.12 });
    const m = await info(); rows.push({ seed, band: band + 1, kind, view: 'near 15 m', ...m }); console.log(JSON.stringify(rows.at(-1))); await shot(`${kind}-${seed}-near`); }
  if (measureOnly) continue;
  if (kind === 'temple') {
    const b = at.breach; await ev((o) => window.Q.view(o), { x: at.x - b.nx * 3, y: at.floorY + 3, z: at.z - b.nz * 3, yaw: Math.atan2(b.nx, b.nz), turn: 0.35, pitch: -0.05, zoom: 1.3 }); await shot(`${kind}-${seed}-inside`);
    const x = at.x - b.nx * 25, z = at.z - b.nz * 25; await ev((o) => window.Q.view(o), { x, y: (await H(x, z)) + 4, z, yaw: Math.atan2(b.nx, b.nz), pitch: 0.12 }); await shot(`${kind}-${seed}-behind`);
  } else if (kind === 'ancestor') {
    const gp = at.gap; await ev((o) => window.Q.view(o), { x: gp.x - gp.tx * 3, y: gp.y + 0.5, z: gp.z - gp.tz * 3, yaw: Math.atan2(gp.tx, gp.tz), turn: 0.45, pitch: 0.05, zoom: 1.2 }); await shot(`${kind}-${seed}-inside`);
    // up to the ceiling by the head: put the fish 6 m off the head across the bed, then swim at it and up for 5 s
    const hd = at.head, dx = hd.x - at.x, dz = hd.z - at.z, dl = Math.hypot(dx, dz) || 1, px = hd.x + (dx / dl) * 6, pz = hd.z + (dz / dl) * 6;
    const up = await ev(([px, pz, hd]) => { const g = window.__game, Q = window.Q; g.setMode('look'); Q.put(px, 12, pz, Math.atan2(hd.x - px, hd.z - pz)); let top = 0, near = 99;
      for (let t = 0; t < 5; t += 0.1) { const dx = hd.x - g.rig.pos.x, dz = hd.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; g.sim(0.1, { ...Q.none(), dir: { x: dx / d, y: 0, z: dz / d }, vertical: 1 }); top = Math.max(top, g.rig.pos.y); near = Math.min(near, Math.hypot(hd.x - g.rig.pos.x, hd.y - g.rig.pos.y, hd.z - g.rig.pos.z)); }
      g.cam.yaw = g.rig.yaw + Math.PI + 0.6; g.cam.pitch = -0.35; g.cam.ease = null; g.snap(); return { fishTop: +top.toFixed(2), headY: +hd.y.toFixed(2), nearest: +near.toFixed(2), camY: +g.camera.position.y.toFixed(2) }; }, [px, pz, hd]);
    rows.push({ seed, band: 2, kind, view: 'ceiling by the head', ...up }); console.log(JSON.stringify(rows.at(-1))); await shot(`${kind}-${seed}-ceiling`);
  } else {
    const [d, e] = at.mids; await ev((o) => window.Q.view(o), { x: d.x, y: (await H(d.x, d.z)) + 2.4, z: d.z, yaw: Math.atan2(e.x - d.x, e.z - d.z), pitch: 0.3, zoom: 1.2 }); await shot(`${kind}-${seed}-inside`);
    // high over it from the plate's camera, hunters live: where are their homes against it
    const hunters = await ev(([x, z]) => { const g = window.__game, w = g.world, l = w.landmark, f = g.foes, list = [...(f.biters || []), ...(f.leeches || []), ...(f.anglers || []), ...(f.mines || [])];
      return list.map((b) => ({ d: +Math.min(...l.ground.map(([gx, gz, r]) => Math.hypot(w.wrap(b.home.x - gx), w.wrap(b.home.z - gz)) - r)).toFixed(1) })).filter((h) => h.d < 3).length; }, [at.x, at.z]);
    rows.push({ seed, band: 4, kind, view: 'hunters homes within 3 m past its ground', n: hunters }); console.log(JSON.stringify(rows.at(-1)));
    await ev((o) => window.Q.view(o), { x: at.x, y: (await H(at.x, at.z)) + 12, z: at.z, yaw: at.yaw, mode: 'point', pitch: 1.45, zoom: 3.2, settle: 0.3 }); await shot(`${kind}-${seed}-above`);
    await ev(() => { const g = window.__game; g.cam.zoom = 1; g.setMode('point'); });
  }
}
console.log('ROWS', JSON.stringify(rows));
await browser.close(); server.close();
