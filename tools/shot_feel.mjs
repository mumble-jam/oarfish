// Photographs how a bite and a shed feel (game/feel.js), from the dive's own camera, frame by frame:
//   node tools/shot_feel.mjs [prefix] [seed] [look|point]      writes out/shots/<prefix>-*.png and out/shots/<prefix>.json (what each frame was)
//   bite-00 … bite-12   a young Tail-biter's bite on the tail, every 1/30 s for 0.4 s from the frame it lands (the freeze, the flash, the shake, the pale flinch)
//   shed-00 … shed-15   a shed with a Tail-biter chasing, every 0.1 s for 1.5 s, from a camera that stays put (the piece twitching and glinting, the biter peeling off to it)
//   settings            the pause leaf's Settings chapter, with the Screen shake dial
// Then: python3 tools/feel_sheet.py <prefix> <out.jpg>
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const prefix = process.argv[2] || 'feel', seed = +(process.argv[3] || 4242), mode = process.argv[4] || 'look';
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${prefix}-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript((mode) => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode })); } catch {} }, mode);
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
const hide = await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (n) => { await frame(); await page.screenshot({ path: out(n) }); };
const none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
const log = { bite: [], shed: [], mode };
// what a frame was: the freeze left, the shake's size (as the Screen shake dial lets it through), how far the camera stands off where it would be unshaken, the flash, the safe sheen
const state = () => page.evaluate(() => { const g = window.__game, c = g.camera.position.clone(), q = g.camera.quaternion.clone(), sh = g.cam.shake, shook = g.cam.shook || 0; g.cam.shake = 0; g.snap(); const off = c.distanceTo(g.camera.position); g.camera.position.copy(c); g.camera.quaternion.copy(q); g.cam.shake = sh; g.cam.shook = shook;
  const U = window.__tail.U; return { freeze: +Math.max(0, g.run.freeze).toFixed(3), shook: +shook.toFixed(3), off: +off.toFixed(3), flash: +U.uTailH.value.y.toFixed(2), calm: +U.uTailF.value.x.toFixed(2), segs: g.run.segs, t: +g.run.time.toFixed(3) }; });

// ---- the bite: a young Tail-biter let go at the tail of a fish lying still; the dive stepped as the page steps it (tick, so the freeze holds)
await page.evaluate(([seed, none]) => { window.__hold = true; const g = window.__game; g.startRun(seed); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500;
  const [b, c] = g.foes.biters; c.alive = false; c.mesh.visible = false; b.wake = 0;
  const ux = g.world.spawn.x - b.home.x, uz = g.world.spawn.z - b.home.z, ul = Math.hypot(ux, uz), u = { x: ux / ul, z: uz / ul };
  g.rig.reset(b.home.clone(), Math.atan2(u.x, u.z)); g.cam.ease = null; g.cam.yaw = Math.atan2(u.x, u.z) + Math.PI + 0.9; g.snap(); g.sim(1.2, { ...none, dir: { x: u.x, y: 0, z: u.z }, amount: 0.3 }); g.run.safe = 0;
  const J = g.rig.joints, N = J.length - 1; b.pos.set(J[N].x + u.z * 0.9, J[N].y, J[N].z - u.x * 0.9); b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0;
  g.feelLog.length = 0; const n = 0; for (let i = 0; i < 240 && g.feelLog.length === n; i++) g.sim(1 / 60); window.__bit = g.feelLog.length > n; }, [seed, none]);
console.log('bitten', await page.evaluate(() => window.__bit));
for (let i = 0; i <= 12; i++) { if (i) await page.evaluate(() => { window.__game.sim(1 / 60); window.__game.sim(1 / 60); }); const s = await state(); log.bite.push({ i, ms: Math.round(i * 1000 / 30), ...s }); await shot(`bite-${String(i).padStart(2, '0')}`); }

// ---- the shed: a grown Tail-biter (the second band) chasing the tail of a swimming fish; the tail shed; the camera drawn back to hold both
await page.evaluate(([seed, none]) => { const g = window.__game; g.startRun(seed); g.run.hush = 0; g.run.segs = 16; g.buildFish(16); g.enterFloor(1, false); g.sim(0.1, none); for (const h of g.foes.hooks) h.pos.y += 500;
  const [b, ...rest] = g.foes.biters; for (const o of rest) { o.alive = false; o.mesh.visible = false; }
  const s = g.world.spawn; let at = null; for (let r = 10; r < 60 && !at; r += 5) for (let k = 0; k < 12 && !at; k++) { const x = s.x + Math.sin(k * 0.52) * r, z = s.z + Math.cos(k * 0.52) * r; if (g.world.height(x, z + 12) < g.world.height(x, z) + 1.5 && Math.abs(g.world.height(x, z + 6) - g.world.height(x, z)) < 1) at = { x, z }; }
  at ??= { x: s.x, z: s.z - 30 }; g.rig.reset(g.rig.pos.clone().set(at.x, g.world.height(at.x, at.z) + 3, at.z), 0); g.cam.ease = null; g.cam.yaw = Math.PI + 1.1; g.cam.zoom = 1.5; g.snap();
  const fwd = { ...none, dir: { x: 0, y: 0, z: 1 }, amount: 1 }; g.sim(1.2, fwd); g.run.safe = 0;
  const J = g.rig.joints, N = J.length - 1; b.pos.set(J[N].x + 2.4, J[N].y, J[N].z - 1.6); b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0;
  g.sim(0.5, fwd); window.__b = b; const T = g.rig.joints[g.rig.joints.length - 1].clone(); g.shed();
  // a camera that stays put for this strip (the dive's own follows the fish, which the burst carries out of the picture): off to the side of the way it goes, holding the piece and the next few metres
  const m = T.clone(); m.z += 3.5; window.__fixed = () => { g.camera.fov = 46; g.camera.updateProjectionMatrix(); g.camera.position.set(m.x - 13, m.y + 6.5, m.z - 2); g.camera.lookAt(m.x, m.y - 0.6, m.z); }; window.__fixed(); }, [seed, none]);
for (let i = 0; i <= 15; i++) { if (i) await page.evaluate(() => { for (let k = 0; k < 6; k++) window.__game.sim(1 / 60); window.__fixed(); });
  const s = await state(), extra = await page.evaluate(() => { window.__fixed(); const g = window.__game, b = window.__b, p = g.foes.pieces.find((q) => q.kind === 'decoy'), m = window.__tail.state.pieces.find((q) => q.bait);
    return { biter: b.state, toPiece: p ? +b.pos.distanceTo(p.pos).toFixed(2) : null, speed: +g.rig.speed.toFixed(2), glint: m ? +m.glintK.toFixed(2) : 0, jerk: m ? +m.jerkK.toFixed(2) : 0 }; });
  log.shed.push({ i, ms: i * 100, ...s, ...extra }); await shot(`shed-${String(i).padStart(2, '0')}`); }

// ---- the Settings chapter, with the Screen shake dial in hand
await hide.evaluate((el) => el.remove());
await page.setViewportSize({ width: 1440, height: 820 });
await page.evaluate(() => { const g = window.__game; g.setPaused(true); window.__leaf.show('settings'); document.getElementById('f-shake').focus(); });
await page.waitForTimeout(400); await shot('settings');
fs.writeFileSync(path.resolve(import.meta.dirname, `../out/shots/${prefix}.json`), JSON.stringify(log, null, 1));
console.log(JSON.stringify(log.bite.map((f) => [f.ms, f.freeze, f.shook, f.off, f.flash, f.calm])));
console.log(JSON.stringify(log.shed.map((f) => [f.ms, f.biter, f.toPiece, f.speed, f.glint, f.jerk])));
await browser.close(); server.close();
