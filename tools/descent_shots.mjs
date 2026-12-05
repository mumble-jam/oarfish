// Pictures of the descent (5 Dec), for the contact sheet /home/claude/descent-sheet.jpg (tools/descent_sheet.py). Under the lock:
//   node tools/descent_shots.mjs <dir> [dive|title|leaf|card]        GAME_ROOT=<checkout> photographs another copy (part J's before)
// dive: the nest on each band as a fish coming down sees it; the moment of death and the return at the nest; the snapshot's shells waiting in the
// nest and one flying to the body; the discs' heap from the plate's camera at 10 m and 25 m. title: the title page with Continue / New descent, a
// desktop and a phone on its side. leaf: the pause page for a descent. card: the message card on a phone on its side (844x390), a deep band.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(path.join(import.meta.dirname, '..'), 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const dir = process.argv[2] || 'out/descent'; fs.mkdirSync(dir, { recursive: true });
const parts = process.argv.slice(3).length ? process.argv.slice(3) : ['dive', 'title', 'leaf', 'card'];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const SIDE = { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
async function open(opts, q = '?save=1', init = null) {
  const ctx = await browser.newContext(opts); await ctx.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} });
  if (init) await ctx.addInitScript(init);
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url + q, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => { window.__game?.snap?.(); requestAnimationFrame(() => requestAnimationFrame(r)); }));
const shot = async (page, name) => { await frame(page); await page.screenshot({ path: path.join(dir, `${name}.png`) }); console.log('shot', name); };
const T = () => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none, idle: (s) => g.sim(s, none()), put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    hush() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
    grow(n) { g.run.segs = n; g.run.longest = Math.max(g.run.longest, n); g.buildFish(n); },
    down() { const w = g.world.goal, r = g.world.rift; if (g.guard && !g.guard.done) g.guard.debug.fall(); this.put(w.x, r.y + 3, w.z, 0); this.idle(4.5); this.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); this.idle(0.1); } }; };

if (parts.includes('dive')) {
  const page = await open({ viewport: { width: 1280, height: 760 } }); await page.evaluate(T);
  // the nest on each band, as a fish coming down sees it (arrived, 0.9 s on)
  for (let b = 0; b < 5; b++) {
    await page.evaluate((b) => { const g = window.__game, T = window.T; g.startRun(4242); T.hush(); const S = Object.keys(g.SHELLS);
      if (b === 0) { g.placeAtNest(); T.idle(0.5); return; }
      for (let i = 0; i < b; i++) { T.grow(22); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[2], seg: 12 }, { type: S[4], seg: 18 }]; g.buildFish(22); g.guard?.debug?.fall?.(); const w = g.world.goal, r = g.world.rift;
        T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); if (i < b - 1) { T.idle(3); T.hush(); } }
      T.idle(0.8 + 2.6); }, b);
    await shot(page, `nest-b${b + 1}`);
  }
  // death and the return: band 2, carrying discs, the snapshot with shells beyond 10 segments; the water closing in, then the nest
  await page.evaluate(() => { const g = window.__game, T = window.T; g.startRun(4242); T.hush(); const S = Object.keys(g.SHELLS); T.grow(26); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[1], seg: 9 }, { type: S[2], seg: 15 }, { type: S[4], seg: 21 }]; g.buildFish(26); T.down(); T.idle(3); T.hush();
    T.grow(22); g.discs.give(26); const n = g.world.nest; T.put(n.x + 14, g.world.height(n.x + 14, n.z + 10) + 1.6, n.z + 10, 2.4); T.idle(0.5); });
  await shot(page, 'death-before');
  await page.evaluate(() => { const g = window.__game; g.die('picture'); g.sim(0.05, window.T.none()); });
  await page.waitForTimeout(350); await page.screenshot({ path: path.join(dir, 'death-moment.png') }); console.log('shot death-moment');
  await page.evaluate(() => window.T.idle(0.45));
  await page.evaluate(() => { const T = window.T; T.idle(1.2); });
  await shot(page, 'death-return');
  await page.evaluate(() => { window.T.idle(1.5); window.__game.rig.reset(window.__game.rig.pos.clone().setY(window.__game.rig.pos.y + 2), window.__game.rig.yaw + Math.PI * 0.85, -0.3); window.T.idle(0.4); });
  await shot(page, 'nest-waiting');
  await page.evaluate(() => { const g = window.__game, T = window.T; T.grow(16); T.idle(0.55); });
  await shot(page, 'shell-flying');
  // the heap from the plate camera, 10 m and 25 m off
  for (const d of [10, 25]) { await page.evaluate((d) => { const g = window.__game, T = window.T, h = g.descent.heap; const a = 0.7, x = h.x - Math.sin(a) * d, z = h.z - Math.cos(a) * d; T.put(x, g.world.height(x, z) + 1.6, z, a); g.cam.yaw = a + Math.PI; T.idle(0.3); }, d); await shot(page, `heap-${d}m`); }
  await page.context().close();
}
if (parts.includes('title')) {
  for (const [name, opts] of [['desktop', { viewport: { width: 1440, height: 900 } }], ['side', SIDE]]) {
    const page = await open(opts, '?save=1');
    await page.evaluate(() => { const g = window.__game; window.__hold = true; g.saveNow('picture'); });
    await page.goto(url + '?title=1&save=1', { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__front?.ready === true && window.__ready === true', null, { timeout: 240000 });
    await page.keyboard.press('KeyQ'); await page.waitForTimeout(2200); await page.screenshot({ path: path.join(dir, `title-${name}.png`) }); console.log('shot', `title-${name}`);
    await page.context().close();
  }
}
if (parts.includes('leaf')) {
  const page = await open({ viewport: { width: 1440, height: 900 } }); await page.evaluate(T);
  await page.evaluate(() => { const g = window.__game, T = window.T; g.startRun(4242); T.hush(); const S = Object.keys(g.SHELLS); T.grow(20); g.run.shells = [{ type: S[0], seg: 3 }, { type: S[2], seg: 9 }]; g.buildFish(20); T.down(); T.idle(3); g.descent.time = 1534; g.die('picture'); T.idle(2); T.grow(14); T.idle(2); g.setPaused(true); window.__leaf?.show?.('dive'); });
  await page.waitForTimeout(800); await page.screenshot({ path: path.join(dir, 'leaf-descent.png') }); console.log('shot leaf-descent');
  await page.context().close();
}
if (parts.includes('card')) {
  const page = await open(SIDE, '?save=1');
  await page.evaluate(() => { window.__hold = true; const g = window.__game; g.setTeach(false, true); g.startRun(4242); g.enterFloor(3, false); g.sim(3.6); g.tell('The rift took 3 segments and 1 shell: no room was left for it.', 6, { kind: 'warn', title: 'The toll' }); g.sim(0.3); });
  await page.waitForTimeout(500); await page.screenshot({ path: path.join(dir, `card-side${process.env.GAME_ROOT ? '-before' : ''}.png`) }); console.log('shot card-side');
  await page.context().close();
}
await browser.close(); server.close();
