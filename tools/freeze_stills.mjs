// Stills of the dive at given spots, from the frozen world or a generated one, for comparing them (the job "freeze"). Under the lock, as every browser run.
//   node tools/freeze_stills.mjs --out <dir> [--world-dir <folder>] [--mode frozen|generated] [--seed 130] <name@band:x:z:yaw[:pitch[:zoom]]> ...
// --world-dir: serve that folder as world/ (an edited copy of the frozen world: what the game would read if it were installed). Positions are the
// game's own metres (the generator's square; a slid band's frame is taken back first: give the spot as the plan shows it and add --framed).
// Writes <dir>/<name>.png and <dir>/stills.json (for each: the band, whether the world was frozen, its things, the seed it was laid from).
import fs from 'node:fs'; import path from 'node:path'; import http from 'node:http';
import { chromium } from 'playwright';
const args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const OUT = path.resolve(take('--out') || 'out/stills'), WORLD = take('--world-dir'), MODE = take('--mode') || 'frozen', SEED = +(take('--seed') || 130), framed = args.includes('--framed');
const specs = args.filter((a) => a.includes('@')).map((s) => { const [name, rest] = s.split('@'), [band, x, z, yaw, pitch = 1.0, zoom = 1.6] = rest.split(':').map(Number); return { name, band, x, z, yaw, pitch, zoom }; });
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules'), WDIR = WORLD ? path.resolve(WORLD) : path.join(ROOT, 'world');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : u.startsWith('/world/') ? path.join(WDIR, u.slice(7)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/?world=${MODE}`;
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
let errors = 0; page.on('pageerror', (e) => { errors++; console.log('[pageerror]', e.message); }); page.on('console', (m) => { if (m.type() === 'error') { errors++; console.log('[console]', m.text()); } });
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await page.evaluate(() => { window.__hold = true; const st = document.createElement('style'); st.textContent = '#card, #zone, #toast, #hint, #prompt, #scale, #stamina, #btn-pause, #btn-fs, .where, #len, #keys { visibility: hidden !important; }'; document.head.append(st); }); // (the picture only: no title card, line or gauge over it)
const out = [];
for (const s of specs) {
  const info = await page.evaluate(({ s, SEED, framed }) => {
    const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    g.startRun(SEED); g.run.hush = 0; g.enterFloor(s.band - 1, false); g.run.safe = 1e9;
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group) && ((b.mesh || b.group).visible = false); }
    const L = g.world.layout, fr = framed && L.frozen ? (g.world.frozenFrame || [0, 0]) : [0, 0], T = g.world.size, x = (((s.x - fr[0]) % T) + T) % T, z = (((s.z - fr[1]) % T) + T) % T;
    g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 3, z), s.yaw); g.cam.yaw = s.yaw + Math.PI; g.cam.pitch = s.pitch; g.cam.zoom = s.zoom; g.cam.ease = null;
    for (let i = 0; i < 30; i++) g.sim(1 / 60, none()); g.snap();
    return { name: s.name, band: s.band, frozen: !!L.frozen, things: L.things.length, moved: L.moved.map((m) => m.id), seed: g.run.wseed, at: [x, z] };
  }, { s, SEED, framed });
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  await page.screenshot({ path: path.join(OUT, `${s.name}.png`) });
  out.push(info); console.log(JSON.stringify(info));
}
fs.writeFileSync(path.join(OUT, 'stills.json'), JSON.stringify(out, null, 1));
console.log(`${out.length} stills in ${OUT}; ${errors} page errors`);
await browser.close(); server.close();
