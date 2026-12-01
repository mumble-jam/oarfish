// qa9: the first frames after the fish is rebuilt (buildFish, as when it grows): how long each draw of it takes and how big the body is as
// skinned on the CPU (SkinnedMesh.computeBoundingBox, with the bones as they are at that moment). One page, under the lock.
//   node tools/qa9_grow_probe.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); } if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 200)); });
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
// swim: lamps_check's repro swims (band 4, then band 3) frame by frame, and around the slow frames: the fish, the sun's shadow box, each draw of the fish
const SWIM = () => { window.__hold = true; const g = window.__game, r = g.renderer, gl = r.getContext(), T = g.THREE, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  const fish = () => { let m = null; g.scene.traverse((o) => { if (!m && o.isSkinnedMesh && o.name === 'Oarfish') m = o; }); return m; };
  let draws = []; const rbd = r.renderBufferDirect.bind(r); r.renderBufferDirect = function (c, s, geo, mat, obj, grp) { const t = performance.now(); const o = rbd(c, s, geo, mat, obj, grp); gl.getError(); const ms = performance.now() - t; if (ms > 200) draws.push(`${obj.name || obj.type} ${mat.type}${c.isOrthographicCamera ? '(shadow)' : ''} ${Math.round(ms)}ms`); return o; };
  const out = [];
  for (const b of [4, 3]) { g.startRun(4242); g.enterFloor(b - 1, false); for (const list of [g.foes.biters, g.foes.leeches || [], g.foes.mines || []]) for (const h of list) { h.alive = false; const o = h.mesh || h.group || h.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
    for (let i = 0; i < 600; i++) { const a = i / 300, segs0 = g.run.segs; g.sim(1 / 30, { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); draws = []; const t = performance.now(); r.render(g.scene, g.camera); gl.getError(); const ms = performance.now() - t;
      if (ms > 400 || (b === 3 && (i >= 152 && i <= 158 || i >= 218 && i <= 223))) { const m = fish(); m.computeBoundingBox(); const bs = new T.Vector3(); m.boundingBox.getSize(bs); const sc = g.sun.shadow.camera;
        out.push({ b, i, ms: Math.round(ms), segs: [segs0, g.run.segs], state: g.run.state, box: bs.toArray().map((v) => +v.toFixed(1)), tris: m.geometry.index ? m.geometry.index.count / 3 : m.geometry.attributes.position.count / 3, sun: { l: +sc.left.toFixed(1), r: +sc.right.toFixed(1), t: +sc.top.toFixed(1), b: +sc.bottom.toFixed(1), n: +sc.near.toFixed(1), f: +sc.far.toFixed(1), map: g.sun.shadow.mapSize.x }, cam: g.camera.position.toArray().map((v) => +v.toFixed(1)), head: g.rig.snout.toArray().map((v) => +v.toFixed(1)), draws }); } } }
  return out; };
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
const out = process.argv[2] === 'swim' ? await page.evaluate(SWIM) : await page.evaluate(() => { window.__hold = true; const g = window.__game, r = g.renderer, gl = r.getContext(), T = g.THREE, none = { dir: { x: 0, y: 0, z: 1 }, amount: 1, vertical: 0, sprint: false };
  const fish = () => { let m = null; g.scene.traverse((o) => { if (!m && o.isSkinnedMesh && o.name === 'Oarfish') m = o; }); return m; };
  const draws = []; const rbd = r.renderBufferDirect.bind(r); r.renderBufferDirect = function (c, s, geo, mat, obj, grp) { const t = performance.now(); const o = rbd(c, s, geo, mat, obj, grp); gl.getError(); if (obj.name === 'Oarfish') draws.push(`${mat.type}${c.isOrthographicCamera ? '(shadow)' : ''} ${Math.round(performance.now() - t)}ms`); return o; };
  const box = () => { const m = fish(); m.computeBoundingBox(); const b = m.boundingBox, s = new T.Vector3(); b.getSize(s); return s.toArray().map((v) => +v.toFixed(1)); };
  g.startRun(4242); g.enterFloor(2, false); g.sim(1, none); r.render(g.scene, g.camera); const res = [];
  for (const k of [0, 1, 2]) { draws.length = 0; const t = performance.now(); r.render(g.scene, g.camera); res.push({ when: `steady ${k}`, box: box(), ms: Math.round(performance.now() - t), draws: [...draws] }); g.sim(1 / 30, none); }
  for (const how of ['grown', 'grown again']) {
    g.run.segs += 1; g.buildFish(g.run.segs); // as a growth does (main.js grows the body this way)
    for (const k of [0, 1, 2]) { const b = box(); draws.length = 0; const t = performance.now(); r.render(g.scene, g.camera); gl.getError(); res.push({ when: `${how}, frame ${k}`, box: b, ms: Math.round(performance.now() - t), draws: [...draws] }); g.sim(1 / 30, none); }
  }
  return res; });
for (const r of out) console.log(JSON.stringify(r));
await browser.close(); server.close();
