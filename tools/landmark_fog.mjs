// How far each landmark reads against the fog (measure only; the upkeep of 4 Dec). One page, under the lock as every browser run.
//   node tools/landmark_fog.mjs [--seed 4242] [--at 15,25,40,55,70] [--cams look,point] [--json out/landmark_fog.json]
// For the temple (band 1), the coiled ancestor (band 2) and the colonnade (band 4): the fish is put at each distance from the landmark's middle,
// on the start's side, facing it, and the dive's own camera placed as in play. Four pictures each, nothing stepped between them: the landmark
// shown and hidden, with the band's fog as the camera sets it and with the fog pushed out of the way. Its footprint is where it changes the
// picture by 2 L* or more with no fog; its contrast is the mean colour difference (CIELAB 1976 dE, and the lightness part dL*) between shown
// and hidden, with the fog, over that footprint. About 2 dE is the least anyone notices; under 5 it is a ghost; 10 or more reads.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const SEED = +arg('--seed', 4242), AT = arg('--at', '15,25,40,55,70').split(',').map(Number), CAMS = arg('--cams', 'look,point').split(','), JSON_OUT = arg('--json', 'out/landmark_fog.json');
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })).newPage();
const errors = []; page.on('pageerror', (e) => errors.push(e.message));
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/?title=0&early=0`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 300000 });
const rows = await page.evaluate(async ([SEED, AT, CAMS]) => {
  window.__hold = true; const g = window.__game, T = g.THREE, R = g.renderer, cv = R.domElement, out = [];
  const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
  const f = (t) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const lab = (d) => { const n = d.length / 4, L = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const r = lin(d[i * 4]), gg = lin(d[i * 4 + 1]), b = lin(d[i * 4 + 2]);
    const X = (0.4124 * r + 0.3576 * gg + 0.1805 * b) / 0.95047, Y = 0.2126 * r + 0.7152 * gg + 0.0722 * b, Z = (0.0193 * r + 0.1192 * gg + 0.9505 * b) / 1.08883, fy = f(Y);
    L[i * 3] = 116 * fy - 16; L[i * 3 + 1] = 500 * (f(X) - fy); L[i * 3 + 2] = 200 * (fy - f(Z)); } return L; };
  const c2 = document.createElement('canvas'); c2.width = cv.width; c2.height = cv.height; const x2 = c2.getContext('2d', { willReadFrequently: true });
  const shot = () => { R.render(g.scene, g.camera); x2.drawImage(cv, 0, 0); return lab(x2.getImageData(0, 0, c2.width, c2.height).data); };
  for (const [kind, band] of [['temple', 0], ['ancestor', 1], ['colonnade', 3]]) {
    g.startRun(SEED); if (band) g.enterFloor(band, false); g.sim(0.2);
    const W = g.world, L = W.landmark; if (!L || !L.made) { out.push({ kind, none: true }); continue; }
    const geos = new Set(L.made.pieces.map((pc) => pc.geo)), objs = []; g.scene.traverse((o) => { if (o.geometry && geos.has(o.geometry)) objs.push(o); });
    const show = (v) => { for (const o of objs) o.visible = v; };
    const sx = W.spawn.x, sz = W.spawn.z, dx0 = W.wrap(sx - L.x), dz0 = W.wrap(sz - L.z), l0 = Math.hypot(dx0, dz0) || 1, ux = dx0 / l0, uz = dz0 / l0; // toward the start
    for (const cam of CAMS) { g.setMode(cam, true);
      for (const D of AT) {
        const x = L.x + ux * D, z = L.z + uz * D, yaw = Math.atan2(-ux, -uz);
        g.rig.reset(new T.Vector3(x, W.height(x, z) + 1.6, z), yaw); g.cam.yaw = yaw + Math.PI; g.cam.ease = null; g.sim(0.05); g.snap();
        const fog = { near: g.scene.fog.near, far: g.scene.fog.far }, camD = +Math.hypot(g.camera.position.x - L.x, g.camera.position.z - L.z).toFixed(1);
        show(true); const A = shot(); show(false); const B = shot();
        g.scene.fog.near = 1e5; g.scene.fog.far = 1e5 + 1; show(true); const C = shot(); show(false); const Dn = shot(); g.scene.fog.near = fog.near; g.scene.fog.far = fog.far; show(true);
        let n = 0, dE = 0, dL = 0, dE0 = 0; for (let i = 0; i < A.length / 3; i++) { const k = i * 3; if (Math.abs(C[k] - Dn[k]) < 2) continue; n++;
          dE += Math.hypot(A[k] - B[k], A[k + 1] - B[k + 1], A[k + 2] - B[k + 2]); dL += Math.abs(A[k] - B[k]); dE0 += Math.hypot(C[k] - Dn[k], C[k + 1] - Dn[k + 1], C[k + 2] - Dn[k + 2]); }
        out.push({ kind, band: band + 1, cam, D, camD, fog: [+fog.near.toFixed(1), +fog.far.toFixed(1)], px: n, share: +(n / (A.length / 3)).toFixed(4), dE: n ? +(dE / n).toFixed(1) : null, dL: n ? +(dL / n).toFixed(1) : null, dEnoFog: n ? +(dE0 / n).toFixed(1) : null });
      } }
  }
  return out; }, [SEED, AT, CAMS]);
for (const r of rows) console.log(JSON.stringify(r));
const sum = {}; for (const r of rows) { if (r.none) continue; const k = `${r.kind} ${r.cam}`; const reads = r.dE != null && r.dE >= 10, ghost = r.dE != null && r.dE >= 2;
  const s = (sum[k] ||= { reads: 0, ghost: 0 }); if (reads) s.reads = Math.max(s.reads, r.D); if (ghost) s.ghost = Math.max(s.ghost, r.D); }
console.log('farthest distance (m from its middle, of those tried) at which it still reads (dE >= 10) / is seen at all (dE >= 2):'); for (const [k, s] of Object.entries(sum)) console.log(`  ${k}: ${s.reads || '-'} / ${s.ghost || '-'}`);
fs.mkdirSync(path.dirname(path.resolve(JSON_OUT)), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(rows, null, 1));
console.log('errors', errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
