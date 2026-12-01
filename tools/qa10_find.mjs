// qa10: what is drawn near a point of a band (default the world's origin), named by its parents: for finding a thing the copy probe flags.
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
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
const out = await page.evaluate(([band, px, pz, R]) => { const g = window.__game, T3 = g.THREE, v = new T3.Vector3(); g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9; g.sim(1);
  const rows = []; g.scene.updateMatrixWorld(true); const process_filter = (o) => /Oarfish/.test((o.parent?.name || "") + (o.name || "")) || o.material?.color?.getHexString?.() === "ff9db8";
  g.scene.traverse((o) => { if (!(o.isMesh || o.isPoints || o.isLine || o.isSprite)) return; let vis = true; for (let p = o; p; p = p.parent) if (!p.visible) vis = false; o.getWorldPosition(v);
    if (Math.hypot(v.x - px, v.z - pz) > R) return; const chain = []; for (let p = o; p && p !== g.scene; p = p.parent) chain.push(`${p.name || p.type}${p.userData && Object.keys(p.userData).length ? '{' + Object.keys(p.userData).slice(0, 4).join(',') + '}' : ''}`);
    if (process_filter(o)) rows.push({ vis, at: v.toArray().map((x) => +x.toFixed(2)), chain: chain.join(' < '), mat: o.material?.type, col: o.material?.color?.getHexString?.(), verts: o.geometry?.attributes?.position?.count, layers: o.layers.mask }); });
  return { fish: g.rig.joints[0].toArray?.() || [g.rig.joints[0].x, g.rig.joints[0].z], rows }; }, [band, px, pz, R]);
console.log(JSON.stringify(out.fish)); for (const r of out.rows) console.log(JSON.stringify(r)); await browser.close(); server.close();
