// Pictures for the job "solid" (5 Dec): stones of the frozen world 130's first band with what grew through them, the fish resting on and coiled
// round the owner's kind of boulder at 10 and 26 segments, and (with `shapes`) what stops the fish drawn over the boulders: the old ball and the hull.
// GAME_ROOT=<a checkout> photographs that one (the before). A browser: under the lock.
//   node tools/shot_solid.mjs <prefix> [stones] [fish] [shapes]      writes out/shots/<prefix>-<name>.png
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
const prefix = process.argv[2] || 'solid', want = process.argv.slice(3), all = !want.length, does = (k) => all || want.includes(k);
// the stones (world 130, band 1; found in Node with the generator as it was: each had dressing through its top)
const STONES = [['boulder29', 136.25, 191.82, 2.6], ['boulder37', 137.11, 134.27, 2.7], ['rock119', 149.38, 159.49, 1.7], ['column', 112.4, 144.71, 1.2]];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 520, height: 420 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; window.__world = 'frozen'; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/?world=frozen`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
await page.addStyleTag({ content: '#stage > :not(canvas) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game; g.startRun(130); g.run.safe = 1e9;
  window.__none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.__clear = () => { for (const b of g.foes.biters) { b.alive = false; if (b.mesh) b.mesh.visible = false; } for (const a of g.foes.anglers || []) { a.alive = false; if (a.group) a.group.visible = false; } for (const h of g.foes.hooks || []) h.y0 += 500; };
  window.__clear(); });
fs.mkdirSync(path.join(HERE, 'out/shots'), { recursive: true });
const snap = (name) => page.screenshot({ path: path.join(HERE, `out/shots/${prefix}-${name}.png`) });
// the camera: from `from` (a bearing) at `dist`, `up` metres over the stone's foot, looking at its middle
const look = (x, z, dist, up, from, at = 0.6) => page.evaluate(([x, z, dist, up, from, at]) => { const g = window.__game, W = g.world, y = W.height(x, z);
  g.camera.fov = 45; g.camera.updateProjectionMatrix(); g.camera.position.set(x + Math.sin(from) * dist, y + up, z + Math.cos(from) * dist); g.camera.lookAt(x, y + at, z);
  W.update?.(0, g.camera.position, g.camera.position, g.camera, null); W.dress?.(g.camera.position);
  g.scene.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; }); g.renderer.render(g.scene, g.camera); }, [x, z, dist, up, from, at]);
if (does('stones')) for (const [name, x, z, R] of STONES) {
  await page.evaluate(([x, z]) => { const g = window.__game; g.rig.reset(g.rig.pos.clone().set(x - 14, g.world.height(x - 14, z) + 8, z + 14), 0); g.snap?.(); g.sim(0.2, window.__none()); window.__clear(); }, [x, z]);
  await look(x, z, R * 1.9 + 2.2, R * 1.5 + 2.4, 0.9); await snap(`stone-${name}`);
}
if (does('fish')) for (const segs of [10, 26]) for (const how of ['rest', 'coil']) {
  const [, x, z, R] = STONES[0];
  await page.evaluate(([x, z, R, segs, how]) => { const g = window.__game, rig = g.rig, W = g.world; g.run.segs = segs; g.buildFish(segs); window.__clear();
    const top = Math.max(...W.solids.filter((c) => Math.hypot(c.x - x, c.z - z) < 0.05).map((c) => (c.drawn ? c.drawn.y + c.drawn.s.y : c.y + c.r * 0.6)));
    // rest: swum slowly in over its top from the side, low, and let be once the head is past its middle (the body lies across it); coil: coiled on its
    // top, as in the owner's picture (a ring of the body's own size: smaller than the boulder)
    const go = { ...window.__none(), dir: { x: 1, y: 0, z: 0 }, amount: 0, gentle: true, vertical: -1 }, down = { ...window.__none(), vertical: -1 };
    if (how === 'rest') { rig.reset(rig.pos.clone().set(x - R * 0.3, top + 1.2, z), Math.PI / 2); g.snap?.(); g.sim(1.2, go); g.sim(3, down); g.sim(1.5, window.__none()); } // (come down onto its top, held down, then let be)
    else { rig.reset(rig.pos.clone().set(x, top + 1.2, z), Math.PI / 2); g.snap?.(); g.sim(6, { ...down, coil: 1 }); g.sim(1.5, window.__none()); } // (coiled on its top, held down)
    window.__clear(); }, [x, z, R, segs, how]);
  await look(x, z, R * 1.3 + 2, R * 1.9 + 4, Math.PI + 0.35, 1.2); await snap(`fish-${how}-${segs}`); // (from the side the fish passes, looking down on the boulder's top)
}
if (does('shapes')) { // (this checkout only: the old ball, red, and the hull, yellow, over the drawn boulder)
  for (const [name, x, z, R] of STONES.slice(0, 3)) {
    const ok = await page.evaluate(async ([x, z]) => { const g = window.__game, W = g.world, THREE = await import('three'), Wm = await import('/game/world.js');
      const c = W.solids.find((c) => Math.hypot(c.x - x, c.z - z) < 0.05 && c.hull); if (!c || !Wm.rockPlanes) return false;
      for (const o of window.__over || []) g.scene.remove(o); window.__over = [];
      const add = (o) => { o.renderOrder = 999 + window.__over.length; o.material.depthTest = false; o.material.transparent = true; g.scene.add(o); window.__over.push(o); };
      add(new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.SphereGeometry(c.r, 14, 9)), new THREE.LineBasicMaterial({ color: '#ff3030', opacity: 0.45 }))); window.__over[0].position.set(c.x, c.y, c.z);
      const P = Wm.rockPlanes(), it = c.drawn, m = new THREE.Matrix4().compose(new THREE.Vector3(it.x, it.y, it.z), it.q, it.s), pts = [];
      for (const [nx, ny, nz, d] of P) { const on = P.verts.filter(([a, b, e]) => Math.abs(nx * a + ny * b + nz * e - d) < 1e-5).map(([a, b, e]) => new THREE.Vector3(a, b, e));
        const cen = on.reduce((s, v) => s.add(v), new THREE.Vector3()).multiplyScalar(1 / on.length), n = new THREE.Vector3(nx, ny, nz), u = new THREE.Vector3().subVectors(on[0], cen).normalize(), w2 = new THREE.Vector3().crossVectors(n, u);
        on.sort((p, q) => Math.atan2(p.clone().sub(cen).dot(w2), p.clone().sub(cen).dot(u)) - Math.atan2(q.clone().sub(cen).dot(w2), q.clone().sub(cen).dot(u)));
        for (let i = 0; i < on.length; i++) pts.push(on[i].clone().applyMatrix4(m), on[(i + 1) % on.length].clone().applyMatrix4(m)); }
      add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#ffe040', opacity: 1 }))); return true; }, [x, z]);
    if (!ok) { console.log('no hull here (an older checkout?)'); break; }
    await page.evaluate(([x, z]) => { const g = window.__game; g.rig.reset(g.rig.pos.clone().set(x - 14, g.world.height(x - 14, z) + 8, z + 14), 0); g.snap?.(); g.sim(0.2, window.__none()); window.__clear(); }, [x, z]);
    await look(x, z, R * 1.9 + 2.2, R * 1.1 + 1.4, 0.9, 0.8); await snap(`shape-${name}`);
  }
}
await browser.close(); server.close();
