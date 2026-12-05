// What a player's browser downloads at the first load: every file the page asks for, from opening it on the front page until the dive behind it
// is made ready (`window.__front.warmed`) and the network has been quiet for two seconds. One page, under the lock as every browser run.
//   node tools/load_count.mjs [--json out/load/run.json] [--list] [--runs n]   (GAME_ROOT=<another checkout> counts that one)
// With --runs n it also opens the page n times more (each in a fresh browser) and gives the time to the dive ready behind the front
// page and the longest single task on the way (the page's motion stops for it: the world is built behind the page in one go).
// Prints the number of files and their bytes, raw and gzipped (gzip -9 of the file as it is on disk, which is about what a static host sends), in
// groups: the game's code (game/), the world's data (world/), three.js (the CDN in the import map, served here from node_modules), and the rest
// (pictures, fonts, sound). --list prints every file. A file asked for twice counts once.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib';
import { chromium } from 'playwright';
const args = process.argv.slice(2), arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const NM = path.resolve(import.meta.dirname, '..', 'node_modules'), CDN = '/npm/three@0.170.0/';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml', '.json': 'application/json', '.webmanifest': 'application/manifest+json' };
const seen = new Map(); // path on disk -> { url, raw, gz, group }
const groupOf = (u) => (u.startsWith(CDN) ? 'three.js' : u.startsWith('/game/') ? 'game code' : u.startsWith('/world/') ? 'world data' : 'other');
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  let body = fs.readFileSync(p); if (u === '/index.html') body = Buffer.from(body.toString('utf8').replaceAll('https://cdn.jsdelivr.net', ''));
  if (!seen.has(p)) seen.set(p, { url: u, raw: body.length, gz: zlib.gzipSync(body, { level: 9 }).length, group: groupOf(u) });
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); res.end(body);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/?title=1&world=frozen`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }), page = await ctx.newPage(), errors = [];
page.on('pageerror', (e) => errors.push(String(e))); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
const t0 = Date.now(); let last = Date.now(); page.on('request', () => { last = Date.now(); });
await page.goto(url, { waitUntil: 'load', timeout: 300000 });
await page.waitForFunction('window.__front?.warmed || window.__game?.run?.state === "play"', null, { timeout: 600000, polling: 500 }).catch((e) => errors.push(`not warmed: ${e.message.split('\n')[0]}`));
while (Date.now() - last < 2000) await new Promise((r) => setTimeout(r, 250));
const ready = Date.now() - t0;
const boots = []; for (let r = 0; r < +arg('--runs', 0); r++) { // (the boot alone: the time to the dive made ready, and the longest task)
  const b2 = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] }); // (a fresh browser each time: nothing cached, nothing left running)
  const c2 = await b2.newContext({ viewport: { width: 1280, height: 800 } }), p2 = await c2.newPage();
  await p2.addInitScript(() => { window.__long = []; try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long.push([e.startTime, e.duration]); }).observe({ type: 'longtask', buffered: true }); } catch { /* none */ } });
  await p2.goto(url, { waitUntil: 'load', timeout: 300000 });
  await p2.waitForFunction('window.__front?.warmed', null, { timeout: 600000, polling: 100 });
  const m = await p2.evaluate(() => ({ warmed: performance.now(), long: window.__long.reduce((a, [, d]) => Math.max(a, d), 0), top: window.__long.sort((a, b) => b[1] - a[1]).slice(0, 3).map(([, d]) => Math.round(d)) }));
  boots.push(m); console.log(`  boot ${r + 1}: dive ready behind the front page at ${(m.warmed / 1000).toFixed(2)} s, longest task ${Math.round(m.long)} ms (the three longest ${m.top.join(', ')})`); await b2.close(); }
if (boots.length) { const med = (a) => [...a].sort((x, y) => x - y)[Math.floor(a.length / 2)]; console.log(`  boot median: ready ${(med(boots.map((b) => b.warmed)) / 1000).toFixed(2)} s, longest task ${Math.round(med(boots.map((b) => b.long)))} ms`); }
await browser.close(); server.close();
const rows = [...seen.values()].sort((a, b) => b.raw - a.raw), groups = {};
for (const r of rows) { const g = (groups[r.group] ||= { files: 0, raw: 0, gz: 0 }); g.files++; g.raw += r.raw; g.gz += r.gz; }
const all = rows.reduce((a, r) => ({ files: a.files + 1, raw: a.raw + r.raw, gz: a.gz + r.gz }), { files: 0, raw: 0, gz: 0 });
const kb = (n) => `${(n / 1024).toFixed(0)} kB`;
console.log(`first load of ${ROOT} (the front page, the frozen world, until the dive behind it is ready: ${(ready / 1000).toFixed(1)} s here)`);
for (const [g, v] of Object.entries(groups).sort((a, b) => b[1].raw - a[1].raw)) console.log(`  ${g.padEnd(11)} ${String(v.files).padStart(4)} files  ${kb(v.raw).padStart(8)} raw  ${kb(v.gz).padStart(7)} gzipped`);
console.log(`  ${'all'.padEnd(11)} ${String(all.files).padStart(4)} files  ${kb(all.raw).padStart(8)} raw  ${kb(all.gz).padStart(7)} gzipped`);
for (const r of rows.filter((r) => r.group === 'world data')) console.log(`    ${r.url}  ${kb(r.raw)} raw, ${kb(r.gz)} gzipped`);
if (args.includes('--list')) for (const r of rows) console.log(`    ${r.url.padEnd(48)} ${String(r.raw).padStart(9)} ${String(r.gz).padStart(8)}`);
if (errors.length) console.log(`errors in the page (${errors.length}):\n  ${errors.slice(0, 10).join('\n  ')}`);
const out = arg('--json', null); if (out) { fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true }); fs.writeFileSync(out, JSON.stringify({ root: ROOT, ready, boots, groups, all, files: rows }, null, 1)); }
process.exit(errors.some((e) => /not warmed|Uncaught|SyntaxError|TypeError|ReferenceError/.test(e)) ? 1 : 0);
