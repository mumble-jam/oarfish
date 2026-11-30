// Water light: the first frame after each band is entered, off against on. One page a run, under the lock as every browser run.
//   node tools/wl_hitch.mjs off|on|title-off|title-on [--rounds 2]   (title-…: the front page's warm compile, below)   (GAME_ROOT=<another checkout> for the same in another copy)
// Per band (2, 3, 4, 5, then 1 again; world 4242): the first frame's wall time, the programs three.js asked for in it (gl.createProgram calls,
// by cache key), how many of those keys had been built before in this page (a recompile of something already compiled), and how many patched;
// then the next 10 frames likewise. --rounds n goes round the five bands n times (a second round shows what a band costs once everything is warm).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const MODE = process.argv[2] || 'on';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ROUNDS = +arg('--rounds', 1);
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(t.slice(0, 300)); console.log('[console]', t.slice(0, 300)); } });
await page.addInitScript(([on]) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.wlight', JSON.stringify({ on, caus: 1, loss: 1, fog: 1 })); } catch {} }, [MODE === 'on' || MODE === 'title-on']);
if (MODE.startsWith('title')) { // the front page's warm compile (title.js warmDive): programs created against programs kept, and the long tasks while it warms
  await page.addInitScript(() => { window.__made = 0; const P = WebGL2RenderingContext.prototype, cp = P.createProgram; P.createProgram = function () { window.__made++; return cp.call(this); };
    window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([Math.round(e.startTime), Math.round(e.duration)]); }).observe({ type: 'longtask', buffered: true }); } catch {} });
  await page.goto(url + '?title=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__front?.warmed === true', null, { timeout: 240000 });
  const t = await page.evaluate(() => { const r = window.__game.renderer; return { made: window.__made, live: r.info.programs.length, patched: r.info.programs.filter((p) => /waterlight/.test(p.cacheKey)).length, wl: window.__game.wlight.on, longest: Math.max(...window.__long.map((x) => x[1])), over300: window.__long.filter((x) => x[1] > 300) }; });
  console.log(JSON.stringify(t)); await browser.close(); server.close(); process.exit(0);
}
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await new Promise((r) => setTimeout(r, 500));
const out = await page.evaluate((ROUNDS) => {
  window.__hold = true; const g = window.__game, r = g.renderer, gl = r.getContext();
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  const calm = () => { for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; };
  let made = 0; const cp = gl.createProgram.bind(gl); gl.createProgram = () => { made++; return cp(); };
  const seen = new Set(); const live = () => new Set(r.info.programs.map((p) => p));
  function frame() {
    const before = live(), m0 = made, t0 = performance.now(); r.render(g.scene, g.camera); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
    const ms = performance.now() - t0; const fresh = r.info.programs.filter((p) => !before.has(p));
    let again = 0, patched = 0; for (const p of fresh) { if (seen.has(p.cacheKey)) again++; seen.add(p.cacheKey); if (/waterlight/.test(p.cacheKey)) patched++; }
    return { ms: +ms.toFixed(1), made: made - m0, fresh: fresh.length, again, patched };
  }
  g.startRun(4242); calm(); g.sim(0.5, none()); const f0 = frame(); for (let i = 0; i < 10; i++) frame();
  const rows = [{ band: 1, round: 0, first: f0 }];
  for (let k = 0; k < ROUNDS; k++) for (const b of [1, 2, 3, 4, 0]) {
    g.enterFloor(b, false); calm(); g.sim(0.3, none()); g.snap();
    const first = frame(); const rest = { ms: 0, made: 0, again: 0 }; for (let i = 0; i < 10; i++) { const f = frame(); rest.ms += f.ms; rest.made += f.made; rest.again += f.again; }
    rest.ms = +rest.ms.toFixed(1); rows.push({ band: b + 1, round: k + 1, first, next10: rest, live: r.info.programs.length });
  }
  return { rows, distinct: seen.size, made, wl: g.wlight ? { on: g.wlight.on, patched: g.wlight.state.patched } : null };
}, ROUNDS);
for (const row of out.rows) console.log(JSON.stringify(row));
console.log('distinct keys', out.distinct, 'createProgram', out.made, 'wl', JSON.stringify(out.wl), 'errors', errors.length);
await browser.close(); server.close(); process.exit(0);
