// Opens the game in a browser for the Tail-biters' checks and pictures (tools/mega_check.mjs, tools/shot_biters3.mjs): a small server for this
// folder, the page with no nursery, the camera asked for (`mode`: 'point', the plate, as every check; 'look', the adventure camera), held.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const HERE = path.resolve(import.meta.dirname, '..'), ROOT = process.env.GAME_ROOT ? path.resolve(process.env.GAME_ROOT) : HERE; // GAME_ROOT: another copy of the game (its three.js still from here)
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.json': 'application/json' };
export async function openGame({ mode = 'point', size = { width: 1200, height: 760 } } = {}) {
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
    const CDN = '/npm/three@0.170.0/';
    const p = u.startsWith(CDN) ? path.resolve(HERE, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
  });
  await new Promise((r) => server.listen(0, r));
  const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
  const page = await (await browser.newContext({ viewport: size })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (['error'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript(() => { window.__noNursery = true; });
  if (process.env.OARFISH_WORLD) await page.addInitScript((m) => { window.__world = m; }, process.env.OARFISH_WORLD); // (freeze: OARFISH_WORLD=frozen runs it on the frozen world, world/frozen.js; otherwise the generated world of the seed it asks for)
  await page.addInitScript((mode) => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode })); } catch {} }, mode);
  await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game; const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none, swim(seconds, dx, dz, extra = {}) { g.sim(seconds, { ...none(), dir: { x: dx, y: 0, z: dz }, ...extra }); }, idle(s) { g.sim(s, none()); } }; });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  return { page, ev, close: async () => { await browser.close(); server.close(); } };
}
