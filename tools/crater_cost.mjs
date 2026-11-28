// The crater backdrop's cost: a frame drawn with it on and off, alternated in one page (the best of three each), in bands 1 and 5, the adventure
// camera where it settles (0.34), a little up (0.1) and at its highest (-0.3), and the same with "Lighter picture" on. Seed 4242, the band's start.
//   node tools/crater_cost.mjs     (the backdrop is off as shipped; this switches it on and off itself)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const server = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.join(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': p.endsWith('.js') ? 'text/javascript' : 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
await page.addInitScript(() => { window.__noNursery = true; localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); });
await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
for (const band of [0, 4]) for (const tilt of [0.34, 0.1, -0.3]) {
  const r = await page.evaluate(async ([band, tilt]) => { const g = window.__game; window.__hold = true; if (g.run.floor !== band || !window.__in) { window.__in = true; g.startRun(4242); g.enterFloor(band, false); g.run.safe = 1e9; g.sim(0.5, { dir: null, amount: 1, vertical: 0, sprint: false }); }
    g.cam.ease = null; g.cam.pitch = tilt; g.snap();
    const gl = g.renderer.getContext(), px = new Uint8Array(4);
    const time = () => { g.snap(); let best = 1e9; for (let k = 0; k < 5; k++) { const t = performance.now(); for (let j = 0; j < 4; j++) { g.renderer.render(g.scene, g.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } best = Math.min(best, (performance.now() - t) / 4); } return +best.toFixed(1); };
    const box = document.getElementById('f-crater'), lt = document.getElementById('f-light'), out = { band: band + 1, tilt };
    // alternate on and off three times each, the best of each, so the machine's mood falls on both alike
    let on = 1e9, off = 1e9; for (let i = 0; i < 3; i++) { if (!box.checked) box.click(); on = Math.min(on, time()); box.click(); off = Math.min(off, time()); } if (!box.checked) box.click();
    out.onMs = on; out.offMs = off; out.extra = `${(((on - off) / off) * 100).toFixed(0)}%`;
    lt.click(); let lon = 1e9, loff = 1e9; for (let i = 0; i < 3; i++) { if (!box.checked) box.click(); lon = Math.min(lon, time()); box.click(); loff = Math.min(loff, time()); } if (!box.checked) box.click(); lt.click();
    out.lighterOnMs = lon; out.lighterOffMs = loff; out.lighterExtra = `${(((lon - loff) / loff) * 100).toFixed(0)}%`;
    return out; }, [band, tilt]);
  console.log(JSON.stringify(r)); }
 await browser.close(); server.close();
