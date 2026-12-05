// Stills for the job "dome" (4 Dec): the coiled ancestor under the band's ceiling and under its dome, and the Keeper's basin with and without columns.
//   node tools/dome_shots.mjs <label> [--out out/dome]      (under the lock, as every browser run; GAME_ROOT=<checkout> photographs another copy:
//                                                             the 'before' pictures are b6a2d0d's, with its columns and its flat ceiling)
//   python3 tools/dome_sheet.py <out.jpg>                    the sheet (with tools/bed_shots.mjs's stills)
// World 4242. The colossus (band 2): the fish low by the tower's foot, half-way up the coil, and as high as it can get by the head, each from both
// cameras; and the shell on top of his head ('colossus-top'), close. The basin (band 3): from outside its rim, the Keeper at home, both cameras.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), LABEL = argv.find((a) => !a.startsWith('--')) || 'after', OUT = (() => { const i = argv.indexOf('--out'); return i < 0 ? 'out/dome' : argv[i + 1]; })();
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms)); const errors = [];
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })).newPage();
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(t.slice(0, 300)); console.log('[error]', t.slice(0, 300)); } });
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await page.evaluate(() => { window.__hold = true; const g = window.__game; g.teach.on = false;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none,
    calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
    fresh(band) { g.startRun(4242); g.run.hush = 0; if (band) g.enterFloor(band, false); this.calm(); g.run.segs = 20; g.run.debt.whole = 20; g.run.longest = 20; g.buildFish(20); g.sim(1, none()); },
    // the fish at (x, y, z) heading yaw, held there (it climbs toward y for a while, as far as its ceiling lets it); the camera behind it, pitched
    view(o) { g.setMode(o.mode || 'look'); g.rig.reset(g.rig.pos.clone().set(o.x, Math.min(o.y, 40), o.z), o.yaw); g.snap(); g.rig.speed = 0; g.cam.zoom = o.zoom ?? 1; g.cam.ease = null;
      for (let t = 0; t < (o.settle ?? 1.2); t += 0.05) { const dy = o.y - g.rig.pos.y; g.sim(0.05, { ...none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true, vertical: Math.max(-1, Math.min(1, dy)) }); }
      g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); if (o.pitch !== undefined) g.cam.pitch = o.pitch; g.snap(); return { y: +g.rig.pos.y.toFixed(2) }; },
  }; });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shots = {};
async function shoot(name, v) { const r = await page.evaluate((v) => window.T.view(v), v); await page.evaluate(() => { document.getElementById('card')?.classList.remove('on'); document.getElementById('toast')?.classList.remove('on'); window.__game.sim(0.02, window.T.none()); window.__game.snap(); }); await frame(); await frame(); await sleep(150);
  await page.screenshot({ path: path.join(OUT, `${LABEL}-${name}.png`) }); shots[name] = r; }
// ---- the coiled ancestor, band 2
await page.evaluate(() => window.T.fresh(1));
const anc = await page.evaluate(() => { const g = window.__game, L = g.world.landmark; if (!L || L.kind !== 'ancestor') return null; return { x: L.x, z: L.z, y: L.y, head: L.head, top: L.top || null, dome: L.dome || null, gap: L.gap, ceiling: g.world.ceiling, at: g.world.ceilingAt ? g.world.ceilingAt(L.x, L.z) : g.world.ceiling }; });
if (anc) { const hx = anc.head.x - anc.x, hz = anc.head.z - anc.z, ha = Math.atan2(hx, hz), R = 13; // the fish on a circle round the tower, on the head's side, a little round from it
  const on = (a, y, k = 1) => ({ x: anc.x + Math.sin(a) * R * k, y, z: anc.z + Math.cos(a) * R * k });
  const lo = on(ha + 0.9, anc.y + 3), mid = on(ha + 0.6, anc.y + 13), hi = { x: anc.head.x + Math.sin(ha) * 4.5, y: anc.head.y + 1.5, z: anc.head.z + Math.cos(ha) * 4.5 };
  const face = (p) => Math.atan2(anc.x - p.x, anc.z - p.z) + 0.35; // facing past the tower
  for (const [cam, extra] of [['look', { pitch: 0.12 }], ['point', { mode: 'point', zoom: 1.2 }]]) {
    await shoot(`col-below-${cam}`, { ...lo, yaw: face(lo), ...extra, ...(cam === 'look' ? { pitch: -0.25, zoom: 1.3 } : {}) });
    await shoot(`col-mid-${cam}`, { ...mid, yaw: face(mid), ...extra });
    await shoot(`col-top-${cam}`, { ...hi, yaw: Math.atan2(anc.head.x - hi.x, anc.head.z - hi.z), turn: 1.0, ...extra, ...(cam === 'look' ? { pitch: 0.22, zoom: 1.5 } : { zoom: 1.3 }) }); } // (the camera turned off the fish's line, so its body does not hide the head)
  if (anc.top) await shoot('col-shell', { x: anc.top.x + Math.sin(ha) * 4, y: anc.top.y + 0.5, z: anc.top.z + Math.cos(ha) * 4, yaw: ha + Math.PI, turn: 1.15, pitch: 0.3, zoom: 0.85 }); }
// ---- the Keeper's basin, band 3
await page.evaluate(() => window.T.fresh(2));
const bas = await page.evaluate(() => { const g = window.__game, B = g.basin, G = g.guard; if (!B) return null; G.debug?.set?.('idle'); return { x: B.plan.x, z: B.plan.z, cols: B.columns.length, frags: B.fragments.length, leash: B.plan.leash, keeper: G && { x: G.pos.x, z: G.pos.z } }; });
if (bas) { const s = await page.evaluate(() => ({ x: window.__game.world.spawn.x, z: window.__game.world.spawn.z })), a = Math.atan2(s.x - bas.x, s.z - bas.z), d = bas.leash * 0.75, fx = bas.x + Math.sin(a) * d, fz = bas.z + Math.cos(a) * d, yaw = a + Math.PI;
  const y = await page.evaluate(({ x, z }) => window.__game.world.height(x, z), { x: fx, z: fz });
  await shoot('basin-look', { x: fx, y: y + 4, z: fz, yaw, pitch: 0.38, zoom: 1.35, settle: 0.3 });
  await shoot('basin-point', { mode: 'point', x: fx, y: y + 4, z: fz, yaw, zoom: 1.5, settle: 0.3 }); }
fs.writeFileSync(path.join(OUT, `${LABEL}-info.json`), JSON.stringify({ anc, bas, shots }, null, 1));
console.log(JSON.stringify({ anc: anc && { ...anc, gap: undefined }, bas, shots }));
console.log(errors.length ? `errors: ${errors.slice(0, 3).join(' | ')}` : 'no console error', '; stills in', OUT);
await browser.close(); server.close(); process.exit(errors.length ? 1 : 0);
