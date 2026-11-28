// Photographs the first band's young Tail-biters (foes.js, BITERS.young; 'youngbiter' in npc.js), from the dive's own picture:
//   node tools/shot_young.mjs [prefix] [seed]      writes out/shots/<prefix>-<name>.png
//   beside-near, beside-far   a young one and a grown one (made here from the grown component, for the picture only) side by side at one distance
//   chase-near, chase-plate   a young one going for the tail of a swimming fish: close, and from the plate's camera as the player sees it
//   bitten-plate              the moment it bites, from the plate's camera
//   pack-plate, pack-near, pack-late   (with `pack` after the seed, these alone) three young ones on the tail of a plainly swimming fish
//   station                   the first band's one cleaning station, the reef's (it has no other: see BITERS.young.station)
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
const prefix = process.argv[2] || 'young', seed = +(process.argv[3] || 4242);
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${prefix}-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (n) => { await frame(); await page.screenshot({ path: out(n) }); console.log('wrote', out(n)); };
const none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };

// ---- `pack` (node tools/shot_young.mjs <prefix> <seed> pack): only these, a plainly swimming fish with three young ones on its tail, after the band's
// wake, from the plate's camera and close; pack-plate, pack-near, and pack-late (a second later)
if (process.argv[4] === 'pack') {
  const r = await page.evaluate(([seed, none]) => { window.__hold = true; const g = window.__game; g.startRun(seed); g.run.hush = 0; g.sim(0.2, none); for (const h of g.foes.hooks) h.pos.y += 500;
    const w = g.world, ys = g.foes.biters, [a, b] = ys, gx = w.goal.x - w.spawn.x, gz = w.goal.z - w.spawn.z, gl = Math.hypot(gx, gz), u = { x: gx / gl, z: gz / gl };
    // open water: the first young one's home (kept 2 m clear of anything solid), swimming toward the start, a spot along the way where nothing stands 6 m round
    const clear = (x, z) => w.solids.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 6); let mx = a.home.x, mz = a.home.z;
    const bx = w.spawn.x - a.home.x, bz = w.spawn.z - a.home.z, bl = Math.hypot(bx, bz); u.x = bx / bl; u.z = bz / bl;
    for (let k = 0; k < 40; k++) { const x = a.home.x + u.x * k, z = a.home.z + u.z * k; if (clear(x, z) && clear(x + u.x * 6, z + u.z * 6)) { mx = x; mz = z; break; } }
    g.rig.reset(g.rig.pos.clone().set(mx, w.height(mx, mz) + 3, mz), Math.atan2(u.x, u.z)); g.snap();
    const fwd = { ...none, dir: { x: u.x, y: 0, z: u.z }, amount: 1 }; g.sim(1.2, fwd); g.run.safe = 0;
    const J = g.rig.joints, T = J[J.length - 1]; [[2.0, 0.9], [3.2, -1.0], [4.6, 0.3]].forEach(([back, side], i) => { const y = ys[i]; y.wake = 0; y.pos.set(T.x - u.x * back + u.z * side, T.y + 0.2 * i, T.z - u.z * back - u.x * side); y.vel.set(0, 0, 0); y.state = 'roam'; y.cool = 0; y.t = 0; });
    for (const y of ys.slice(3)) { y.alive = false; y.mesh.visible = false; } // (only the three: the rest are out of the picture anyway)
    g.sim(1.4, fwd); window.__u = u; window.__fwd = fwd; return { states: ys.slice(0, 3).map((y) => y.state), segs: g.run.segs }; }, [seed, none]);
  console.log('pack', JSON.stringify(r));
  await page.evaluate(() => window.__game.snap()); await shot('pack-plate');
  await page.evaluate(() => { const g = window.__game, u = window.__u, J = g.rig.joints, T = J[J.length - 1], m = T.clone().add(J[Math.floor(J.length / 2)]).multiplyScalar(0.5);
    g.camera.fov = 38; g.camera.updateProjectionMatrix(); g.camera.position.set(m.x + u.z * 3.5 - u.x * 4.5, m.y + 4.2, m.z - u.x * 3.5 - u.z * 4.5); g.camera.lookAt(m.x - u.x * 1.8, m.y - 0.4, m.z - u.z * 1.8); });
  await shot('pack-near');
  await page.evaluate(() => { const g = window.__game; g.sim(1.0, window.__fwd); g.snap(); }); await shot('pack-late');
  await browser.close(); server.close(); process.exit(0);
}

// ---- side by side: the young one where it lives, a grown one made beside it, both side on to the camera
await page.evaluate(async ([seed, none]) => { window.__hold = true; const g = window.__game; g.startRun(seed); g.run.safe = 1e9; g.sim(0.2, none);
  const { make } = await import('/game/npc.js'); const y = g.foes.biters[0], c = g.foes.biters[1]; c.alive = false; c.mesh.visible = false;
  const grown = make('biter'); g.scene.add(grown.object); window.__grown = grown;
  const P = y.home.clone(); P.y = g.world.height(P.x, P.z) + 2.2; y.alive = false; y.mesh.visible = true; y.mesh.position.copy(P); y.mesh.rotation.set(0, Math.PI / 2, 0);
  grown.object.position.copy(P).x += 1.5; grown.object.rotation.set(0, Math.PI / 2, 0);
  g.rig.reset(P.clone().setX(P.x - 40), 0); g.sim(0.1, none); window.__P = P; }, [seed, none]);
const look = (d, h) => page.evaluate(([d, h]) => { const g = window.__game, P = window.__P; g.camera.fov = 30; g.camera.updateProjectionMatrix(); g.camera.position.set(P.x + 0.75, P.y + h, P.z - d); g.camera.lookAt(P.x + 0.75, P.y, P.z); }, [d, h]);
await look(4.2, 0.9); await shot('beside-near');
await look(14, 9); await shot('beside-far');
await page.evaluate(() => { const g = window.__game; g.scene.remove(window.__grown.object); });

// ---- the chase: a fish swimming, a young one let go just behind its tail, awake
await page.evaluate(([seed, none]) => { const g = window.__game; g.startRun(seed); g.run.hush = 0; g.run.segs = 12; g.buildFish(12); for (const h of g.foes.hooks) h.pos.y += 500;
  const [b, c] = g.foes.biters; c.alive = false; c.mesh.visible = false; b.wake = 0;
  const ux = g.world.spawn.x - b.home.x, uz = g.world.spawn.z - b.home.z, ul = Math.hypot(ux, uz), u = { x: ux / ul, z: uz / ul };
  g.rig.reset(b.home.clone(), Math.atan2(u.x, u.z)); g.snap(); g.sim(1.2, { ...none, dir: { x: u.x, y: 0, z: u.z }, amount: 0.55 }); g.run.safe = 0;
  const J = g.rig.joints, N = J.length - 1; b.pos.set(J[N].x - u.x * 2.2 + u.z * 0.8, J[N].y, J[N].z - u.z * 2.2 - u.x * 0.8); b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0;
  g.sim(0.9, { ...none, dir: { x: u.x, y: 0, z: u.z }, amount: 0.55 }); g.run.safe = 1e9; window.__b = b; window.__u = u; const JJ = g.rig.joints; return { state: b.state, gap: +b.pos.distanceTo(JJ[JJ.length - 1]).toFixed(2), segs: g.run.segs }; }, [seed, none]).then((r) => console.log('chase', JSON.stringify(r)));
await page.evaluate(() => { const g = window.__game; g.snap(); }); await shot('chase-plate');
await page.evaluate(() => { const g = window.__game, b = window.__b, u = window.__u, J = g.rig.joints, T = J[J.length - 1], m = T.clone().add(b.pos).multiplyScalar(0.5);
  g.camera.fov = 40; g.camera.updateProjectionMatrix(); g.camera.position.set(m.x + u.z * 5.5, m.y + 3.2, m.z - u.x * 5.5); g.camera.lookAt(m.x, m.y - 0.3, m.z); });
await shot('chase-near');
await page.evaluate((none) => { const g = window.__game, u = window.__u; g.run.safe = 0; let t = 0; const segs = g.run.segs; while (t < 4 && g.run.segs === segs) { g.sim(1 / 60, { ...none, dir: { x: u.x, y: 0, z: u.z }, amount: 0.55 }); t += 1 / 60; } g.run.safe = 1e9; g.snap(); }, none);
await shot('bitten-plate'); // the moment it bites, from the plate's camera

// ---- the first band's one cleaning station: the reef's
await page.evaluate((none) => { const g = window.__game, st = g.world.quiet.reef.station; g.rig.reset(g.rig.pos.clone().set(st.x + 9, g.world.height(st.x + 9, st.z) + 3, st.z), -1.57); g.sim(0.4, none);
  g.camera.fov = 40; g.camera.updateProjectionMatrix(); g.camera.position.set(st.x + 14, g.world.height(st.x, st.z) + 15, st.z + 14); g.camera.lookAt(st.x, g.world.height(st.x, st.z) + 1, st.z); }, none);
await shot('station');
await browser.close(); server.close();
