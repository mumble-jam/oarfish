// tools/front_probe.mjs: the front page's side-by-side layout at a few sizes, touch and not: where Dive sits against the fish's head (as
// test_title's grid check measures it), the menu's items' heights, and a still of each. GAME_ROOT=<checkout> measures another commit.
//   node tools/front_probe.mjs <out dir> [label]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.resolve(import.meta.dirname, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png' };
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
const out = process.argv[2] || 'out/front', label = process.argv[3] || 'now'; fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
for (const touch of [true, false]) {
  const ctx = await browser.newContext({ viewport: { width: 844, height: 390 }, hasTouch: touch, isMobile: touch, deviceScaleFactor: 1 }); const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript(() => { window.__noNursery = true; });
  const cdp = await ctx.newCDPSession(page);
  await page.goto(url + '?title=1', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__front?.ready === true', null, { timeout: 180000 });
  await page.evaluate(() => window.__front.touch()); await new Promise((r) => setTimeout(r, 1800));
  await page.addStyleTag({ content: '#front .menu button, #front .menu button::before, #front .menu button::after { transition: none !important; } #phone-hint { display: none !important; }' });
  for (const [w, h, ins] of [[844, 390, 47], [932, 430, 59], [1274, 476, 0], [1440, 900, 0]]) {
    if (touch && ins) { try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 21, left: ins, right: ins } }); } catch {} } else { try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 0, bottom: 0, left: 0, right: 0 } }); } catch {} }
    await page.setViewportSize({ width: w, height: h }); await new Promise((r) => setTimeout(r, 700));
    const G = await page.evaluate(() => { const F = window.__front, B = F.box, s = F.view.s, pic = document.querySelector('#front .pic').getBoundingClientRect(), pcy = pic.top + pic.height / 2, cy = (B.y0 + B.y1) / 2;
      const head = [pcy - (B.hy1 - cy) * s, pcy - (B.hy0 - cy) * s], items = [...document.querySelectorAll('#front .menu button')].map((b) => b.getBoundingClientRect()), d = items[0];
      const book = document.querySelector('#front .book').getBoundingClientRect();
      return { dive: +((d.top + d.bottom) / 2).toFixed(1), head: head.map((v) => +v.toFixed(1)), hs: items.map((b) => +b.height.toFixed(0)), tops: items.map((b) => +b.top.toFixed(0)), left: +items[0].left.toFixed(0), book: +book.left.toFixed(0), last: +items.at(-1).bottom.toFixed(0) }; });
    console.log(`${label} ${touch ? 'touch' : 'mouse'} ${w}x${h}: Dive at ${G.dive}, head ${G.head.join('-')} ${G.dive >= G.head[0] && G.dive <= G.head[1] ? 'OK' : 'OFF'}; items ${G.hs.join('/')} px high at ${G.tops.join(',')}, last ends ${G.last}; menu left ${G.left}, book ${G.book}`);
    await page.screenshot({ path: path.join(out, `${label}-${touch ? 'touch' : 'mouse'}-${w}x${h}.png`) });
  }
  await ctx.close();
}
await browser.close(); server.close();
