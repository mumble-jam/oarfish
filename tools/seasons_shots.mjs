// Before / after pictures for the seasons job (5 Dec): the screens whose words changed. Under the lock:
//   node tools/seasons_shots.mjs <dir> <before root> [after root]
// Each root is a checkout served on its own port (three.js from this checkout's node_modules). For each: the pause page's This descent
// (Caught, Said this visit), the ending's card, the specimen library on the puffer, the sand circle, the hermit crabs and the squid, and the
// Workbench's Unlock every shell. python3 tools/seasons_sheet.py <dir> <out.jpg> makes the sheet.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const HERE = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
function serve(ROOT) {
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
    const CDN = '/npm/three@0.170.0/';
    const p = u.startsWith(CDN) ? path.resolve(HERE, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
  });
  return new Promise((r) => server.listen(0, () => r(`http://localhost:${server.address().port}/`)));
}
const dir = process.argv[2] || 'out/seasons'; fs.mkdirSync(dir, { recursive: true });
const roots = { before: path.resolve(process.argv[3]), after: path.resolve(process.argv[4] || HERE) };
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const view = { viewport: { width: 1280, height: 760 } };
for (const [tag, root] of Object.entries(roots)) {
  const url = await serve(root);
  const open = async (q = '?title=0', hash = '') => {
    const ctx = await browser.newContext(view); await ctx.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); localStorage.setItem('oarfish.nest', JSON.stringify({ fragments: 2 })); } catch {} });
    const page = await ctx.newPage(); page.on('pageerror', (e) => console.log(`[${tag} pageerror]`, e.message));
    await page.goto(url + q + hash, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 300000 });
    return page;
  };
  const frame = (page) => page.evaluate(() => new Promise((r) => { window.__game?.snap?.(); requestAnimationFrame(() => requestAnimationFrame(r)); }));
  const shot = async (page, name) => { await frame(page); await page.screenshot({ path: path.join(dir, `${tag}-${name}.png`) }); console.log('shot', tag, name); };
  // the pause page, This descent: a descent continued from a save with 40 caught before, 12 this visit, one death
  {
    const page = await open('?title=0');
    await page.evaluate(() => { window.__hold = true; const g = window.__game; g.startRun(4242); if (g.descent) { g.descent.caughtBase = 40; g.descent.deaths = 1; g.descent.time = 1500; } g.run.caught = 12; g.sim(8); });
    await page.evaluate(() => { const g = window.__game; g.setPaused(true); window.__leaf?.show?.('dive'); window.__leaf?.refresh?.(true); });
    await shot(page, 'pause');
    // the Workbench: Unlock every shell, and its message
    await page.evaluate(() => { window.__leaf?.show?.('work'); document.getElementById('dev-unlock').click(); window.__game.setPaused(true); window.__leaf?.show?.('work'); const m = document.getElementById('dev-msg'); m.scrollIntoView({ block: 'center' }); });
    await shot(page, 'bench');
    await page.evaluate(() => { const g = window.__game; g.setPaused(false); if (g.descent) { g.descent.caughtBase = 40; g.descent.deaths = 3; g.descent.time = 4321; } g.run.caught = 12; g.finish(); g.sim(2); });
    await new Promise((r) => setTimeout(r, 1500));
    await shot(page, 'end');
    await page.context().close();
  }
  for (const id of ['puffer', 'sandcircle', 'hermit', 'squid', 'cleaner']) {
    const page = await open('?title=0', `#library/${id}`); await new Promise((r) => setTimeout(r, 1500));
    await shot(page, `lib-${id}`); await page.context().close();
  }
}
await browser.close(); process.exit(0);
