// tools/make_icons.mjs: the home-screen icons, from the front page's own plate (the mobile pass, 2 Dec). Opens the front page forced on at a few
// sizes, lets the fish settle, and saves the plate (the paper and the printed fish, the lettering hidden) to out/icons/plate-<w>x<h>.png; the crop
// into icons/ is done by tools/icons_crop.py from those. Under the lock like every browser run.
//   node tools/make_icons.mjs
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
fs.mkdirSync(path.join(ROOT, 'out/icons'), { recursive: true });
for (const [w, h] of [[1600, 1000], [1000, 1000]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2 }); const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url + '?title=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__front?.ready === true', null, { timeout: 180000 });
  await new Promise((ok) => setTimeout(ok, 2500));
  await page.addStyleTag({ content: '#front .sheet { visibility: hidden !important; } #phone-hint { display: none !important; }' });
  await new Promise((ok) => setTimeout(ok, 800));
  await page.screenshot({ path: path.join(ROOT, `out/icons/plate-${w}x${h}.png`) });
  console.log('saved', w, h); await ctx.close();
}
await browser.close(); server.close();
