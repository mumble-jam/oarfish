// The batch of 29 Nov evening (batch2): its checks alone (tools/batch2_checks.mjs in the page, with a touch screen too; tools/meadow_fn.mjs in Node),
// and with --shots the pictures for its contact sheet (out/shots/b2-*.png; python3 tools/sheet.py makes the sheet).
//   node tools/batch2_check.mjs [page] [node] [--shots] [--before <dir>]   (under the lock, as every browser run; --before: a copy of the game as
//   it was, served for the meadow's "before" pictures)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { batch2Checks, batch2Helpers } from './batch2_checks.mjs'; import { meadowAudit } from './meadow_fn.mjs';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const serve = (root) => http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(root, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
const args = process.argv.slice(2), shots = args.includes('--shots'), bi = args.indexOf('--before'), BEFORE = bi >= 0 ? args[bi + 1] : null;
const want = (k) => !args.some((a) => a === 'page' || a === 'node') || args.includes(k);
const server = serve(ROOT); await new Promise((r) => server.listen(0, r)); const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const OUT = path.resolve(ROOT, 'out/shots'); fs.mkdirSync(OUT, { recursive: true }); const OUTP = (n) => path.join(OUT, `b2-${n}.png`);
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function open(u, { touch = false, cam = 'point', vp = { width: 1280, height: 760 }, scale = 1 } = {}) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch, deviceScaleFactor: scale }), page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript((c) => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: c })); } catch {} }, cam);
  await page.goto(u, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.addStyleTag({ content: '#card { display: none !important; }' });
  await page.evaluate(() => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none, idle(s) { g.sim(s, none()); }, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); } }; });
  return page;
}
const frame = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const page = await open(url);
const ev = (fn, arg) => page.evaluate(fn, arg); await batch2Helpers(ev);
if (want('page')) {
  const touchRun = async () => { const tp = await open(url, { touch: true }); await batch2Helpers((fn, arg) => tp.evaluate(fn, arg));
    const r = await tp.evaluate(() => { const g = window.__game, B = window.B2, el = () => document.getElementById('specimen'), btn = () => !document.getElementById('btn-act').hidden; g.gardenLabels?.set('one'); // (the single label: "Garden labels: one at a time", gardencards.js)
      const G = B.fresh(); B.open(); B.over('dish', 4); g.prompt(); const dish = { shown: !el().hidden && el().classList.contains('on'), btn: btn(), cost: g.specimen.state.rect?.cost, chip: document.getElementById('prompt').textContent };
      B.fresh(16, ['horn'], 60); const tb = window.__sand.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2); g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none());
      const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, window.T.none()); g.prompt();
      return { dish, stall: { shown: !el().hidden, btn: btn() } }; });
    if (shots) { await frame(tp); await tp.screenshot({ path: OUTP('touch-stall') }); await tp.evaluate(() => { const g = window.__game, B = window.B2; B.fresh(); B.open(); B.over('dish', 5); g.cam.yaw = g.rig.yaw + Math.PI + 0.5; g.sim(0.3, window.T.none()); g.prompt(); }); await frame(tp); await tp.screenshot({ path: OUTP('touch-dish') }); }
    await tp.context().close(); return r; };
  await batch2Checks(ev, check, { touch: touchRun });
}
if (want('node')) { const r = await meadowAudit({ worlds: 60 }); check(`in 120 worlds (60, with and without the nursery) no stone stands on the garden eels' meadow's ring, the plants of its edge thin outward (per m2 by metre from the ring: ${r.dens.join(' ')}) and keep clear of the tables, the stall, the line, the burrows, the puffer's circles and the way in (nearest ${r.worst.clear.toFixed(2)} m)`,
  r.worst.stone === Infinity && r.worst.clear >= 0 && r.dens[2] > r.dens[4] && r.dens[4] > r.dens[6] && !r.fail.length, r.fail.slice(0, 5).join('; ')); }

if (shots) {
  const shot = async (p, name, fn, arg, clip) => { const r = await p.evaluate(fn, arg); await frame(p); const box = clip ? await p.evaluate(clip) : null; await p.screenshot({ path: OUTP(name), ...(box ? { clip: box } : {}) }); console.log('shot', name, JSON.stringify(r)?.slice(0, 200)); return r; };
  const cardClip = () => { const r = document.getElementById('specimen').getBoundingClientRect(); return { x: Math.max(0, r.x - 14), y: Math.max(0, r.y - 14), width: r.width + 28, height: r.height + 28 }; };
  const gaugeClip = () => { const r = document.getElementById('scale').getBoundingClientRect(); return { x: Math.max(0, r.x + r.width / 2 - 240), y: Math.max(0, r.y - 40), width: 480, height: r.height + 56 }; };
  const atDish = (a) => { const g = window.__game, B = window.B2; if (a.fresh) { B.fresh(); B.open(); } if (a.pick != null) B.press('dish', a.pick); B.over('dish', a.i); g.cam.yaw = g.rig.yaw + Math.PI + (a.turn ?? 0.45); if (a.pitch != null) g.cam.pitch = a.pitch; g.sim(0.3, window.T.none()); g.prompt(); return { chip: document.getElementById('prompt').textContent, side: g.specimen.state.side, cost: g.specimen.state.rect?.cost }; };
  for (const cam of ['point', 'look']) { const p = cam === 'point' ? page : await open(url, { cam: 'look' }); if (p !== page) await batch2Helpers((fn, arg) => p.evaluate(fn, arg));
    await shot(p, `${cam}-keys-spire`, atDish, { fresh: true, i: 4 }); await shot(p, `${cam}-keys-fan`, atDish, { i: 5 }); await shot(p, `${cam}-keys-horn`, atDish, { i: 6 });
    await shot(p, `${cam}-keys-picked`, atDish, { pick: 6, i: 1 }); await p.evaluate(() => window.B2.press('dish', 6));
    await p.evaluate(() => window.__game.setDev('pad')); await shot(p, `${cam}-pad-fan`, atDish, { i: 5, turn: -0.4 }); await p.evaluate(() => window.__game.setDev('keys'));
    if (p !== page) await p.context().close(); }
  { const big = await open(url, { scale: 2 }); await batch2Helpers((fn, arg) => big.evaluate(fn, arg)); await shot(big, 'card-close', atDish, { fresh: true, i: 6 }, cardClip);
    await shot(big, 'card-close-picked', atDish, { pick: 6, i: 2 }, cardClip); await big.context().close(); }
  // the stall's label
  await shot(page, 'stall', () => { const g = window.__game, B = window.B2; B.fresh(16, ['horn'], 60); const tb = window.__sand.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2); g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none()); const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.cam.yaw = a + Math.PI + 0.5; g.sim(0.3, window.T.none()); g.prompt(); });
  // the shells flying back in the order laid out as the fish leaves: the gauge before, four frames, the gauge after
  await shot(page, 'leave-gauge-before', () => { const g = window.__game, B = window.B2; B.fresh(); B.open(); B.press('dish', 6); B.press('dish', 0); B.work(); g.sim(0.05, window.T.none()); }, null, gaugeClip);
  await page.evaluate(() => { const g = window.__game, G = window.__garden, P = G.plan, o = G.debug.off; const x = P.x + o.x + Math.sin(P.facing) * (P.R + 4.6), z = P.z + o.z + Math.cos(P.facing) * (P.R + 4.6); g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2, z), P.facing); g.snap(); g.cam.yaw = P.facing + 0.3; g.cam.pitch = 0.72; g.cam.zoom = 1.6; /* (the camera beyond the fish, looking back past it into the garden) */ g.sim(1 / 30, window.T.none()); });
  for (const [k, t] of [[1, 0.1], [2, 0.25], [3, 0.3], [4, 0.35]]) await shot(page, `leave-${k}`, (dt) => { const g = window.__game; g.sim(dt, window.T.none()); return window.__garden.debug.items.map((it) => `${it.type}>${it.fly?.seg}:${(it.fly?.t ?? 0).toFixed(2)}`).join(' '); }, t);
  await shot(page, 'leave-gauge-after', () => { const g = window.__game; g.sim(3, window.T.none()); g.cam.zoom = 1; return g.run.shells.map((s) => `${s.type}@${s.seg}`).join(' '); }, null, gaugeClip);
  // the chip at the Keeper's stone
  await shot(page, 'keeper', () => { const g = window.__game, B = window.B2; B.fresh(14, [], 0); g.run.safe = 0; document.getElementById('dev-keeperstone').click(); window.T.idle(0.3); const st = window.__bribe.debug.at();
    for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, dd = Math.hypot(dx, dz); if (dd < 0.6) break; g.sim(1 / 30, { ...window.T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 0 }); } g.run.safe = 1e9; g.prompt(); return document.getElementById('prompt').textContent; });
  // the puffer's favour: the mark on the gauge, and a bite it takes, three frames
  await shot(page, 'favour-gauge', () => { const g = window.__game, B = window.B2; B.fresh(18, ['horn', 'fan'], 0); document.getElementById('dev-favour').click(); g.sim(0.1, window.T.none()); }, null, gaugeClip);
  await page.evaluate(() => { const g = window.__game; g.cam.zoom = 0.6; g.cam.pitch = 0.9; g.sim(0.2, window.T.none()); g.run.safe = 0; const j = g.rig.joints[g.rig.joints.length - 2]; window.__from = new g.THREE.Vector3(j.x + 0.8, j.y, j.z); g.bite(3, g.rig.spine.length - 1, window.__from, 'biter'); });
  for (const [k, t] of [[1, 0.06], [2, 0.14], [3, 0.25]]) await shot(page, `favour-bite-${k}`, (dt) => { const g = window.__game; g.sim(dt, window.T.none()); return { segs: g.run.segs, favour: g.run.favour }; }, t);
  await shot(page, 'favour-gauge-after', () => { window.__game.sim(0.5, window.T.none()); window.__game.cam.zoom = 1; }, null, gaugeClip);
  // the meadow, before (the game as it was, if given) and after, from the adventure camera, the plate's and above
  const meadow = (v) => { const g = window.__game; g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, window.T.none()); const q = g.world.quiet.sandflat, M = q.meadow, a = Math.atan2(-q.fx, -q.fz) + 0.4, d = v.up ? 0 : M.r + 5;
    const x = M.x + Math.sin(a) * d, z = M.z + Math.cos(a) * d; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + (v.up ? 3 : 2.4), z), a + Math.PI); g.snap(); g.cam.yaw = a; g.cam.pitch = v.pitch; g.cam.zoom = v.zoom; g.sim(2.5, window.T.none()); };
  const views = [['look', { pitch: 0.28, zoom: 1.3 }], ['point', { pitch: 1.0, zoom: 1.3 }], ['point', { pitch: 1.5, zoom: 2.4, up: true, name: 'above' }]];
  for (const [label, root] of [['after', url], ...(BEFORE ? [['before', null]] : [])]) {
    let u = root, srv = null; if (!u) { srv = serve(path.resolve(BEFORE)); await new Promise((r) => srv.listen(0, r)); u = `http://localhost:${srv.address().port}/`; }
    for (const [cam, v] of views) { const p = await open(u, { cam }); await shot(p, `meadow-${label}-${v.name || cam}`, meadow, v); await p.context().close(); }
    srv?.close(); }
}
await browser.close(); server.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nall batch2 checks passed');
process.exit(failures ? 1 : 0);
