// The Keeper's bribe (bribe.js; guards.js `bribe`): his stone, the price on it, a refusal, a payment, and him stepping aside, played by a scripted fish.
//   node tools/shot_bribe.mjs [prefix] [name…]          writes out/shots/<prefix>-<name>.png and prints what happened
// Names: try (no pictures: a refusal and a payment, printing what happened), sheet (the stone from 40, 28 and 15 m from both cameras, the price close,
// the refusal, the discs flying, him taking them, him settled and the rift open). CAM=look or point for the page's own camera (default look).
// Then `python3 tools/sheet.py <out.png> <cols> <width> <files…>`.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const prefix = process.argv[2] || 'bribe', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 800, height: 560 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript((cam) => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: cam })); } catch {} }, process.env.CAM || 'look');
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library):not(#toast) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.V = { none,
    fresh(discs = 40, segs = 16) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, none); return window.__bribe && window.__bribe.plan; },
    stone() { const b = window.__bribe; return b.debug.at(); },
    // the fish `d` metres out from the stone on the side away from his ground, facing it
    outside(d = 12) { const b = window.__bribe, P = b.plan, a = P.yaw + Math.PI, s = V.stone(), x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2.2, z), P.yaw); g.snap(); },
    to(x, z, close = 0.6, most = 20) { let t = 0; for (; t < most; t += 1 / 30) { const h = g.rig.snout, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < close) break; g.sim(1 / 30, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); } g.interact(); return +t.toFixed(1); }, // swum there, and the interact key pressed
    state() { const b = window.__bribe, G = g.guard, S = G.state; return { keeper: S.state, bribed: !!S.bribed, done: G.done, beaten: G.beaten, discs: g.discs.count, paid: b.state.paid, refused: b.state.refused, open: g.guard.seal.state.open >= 0, segs: g.run.segs, dKeeper: +Math.hypot(G.pos.x - V.stone().x, G.pos.z - V.stone().z).toFixed(1), log: b.state.log.map((l) => l.kind).join(',') }; },
    look(d, cam) { const f = g.rig.forward, h = g.rig.snout, n = Math.hypot(f.x, f.z), ux = f.x / n, uz = f.z / n;
      if (cam === 'look') { g.camera.position.set(h.x - ux * 3.5, h.y + 1.6, h.z - uz * 3.5); g.camera.lookAt(h.x + ux * 20, h.y - 0.6, h.z + uz * 20); }
      else { g.camera.position.set(h.x - ux * 7, h.y + 10, h.z - uz * 7); g.camera.lookAt(h.x + ux * 5, h.y - 1.5, h.z + uz * 5); } },
    // a camera from behind the fish's side of the stone, `back` metres past it and `up` high, looking at a point (him); turned by `side`
    toward(p, back = 10, up = 6, side = 0) { const s = V.stone(), a = Math.atan2(s.x - p.x, s.z - p.z) + side, x = s.x + Math.sin(a) * back, z = s.z + Math.cos(a) * back; g.camera.position.set(x, g.world.height(x, z) + up, z); g.camera.lookAt(p.x, g.world.height(p.x, p.z) + 2, p.z); },
    // a camera on a point: from the stone's far side (the side the fish comes from), raised
    cam(at, far = 9, up = 0.7, side = 0.5) { const P = window.__bribe.plan, b = P.yaw + Math.PI + side, y = g.world.drawn(at.x, at.z);
      g.camera.position.set(at.x + Math.sin(b) * far * (1 - up * 0.5), y + 0.6 + far * up, at.z + Math.cos(b) * far * (1 - up * 0.5)); g.camera.lookAt(at.x, y + 1, at.z); },
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const want = (n) => !only.length || only.includes(n);
if (want('try')) {
  const s = await page.evaluate(() => { const g = window.__game, V = window.V, out = [], line = (k) => out.push(`${k}: ${JSON.stringify(V.state())}`);
    V.fresh(12); V.outside(14); g.sim(1, V.none); line('start (12 discs)'); const s0 = V.stone(); out.push(`to the stone ${V.to(s0.x, s0.z)}s`); g.sim(2.5, V.none); line('pressed at it'); g.sim(3, V.none); line('later');
    g.discs.give(40); g.sim(1, V.none); line('now 52'); g.interact(); g.sim(3, V.none); line('paid?'); for (let t = 0; t < 30 && g.guard.state.state !== 'settled'; t += 0.5) g.sim(0.5, V.none); line('settled'); return out; });
  console.log(s.join('\n'));
}
if (want('sheet')) {
  const fish = async (name, label, setup) => { await page.evaluate(`(${setup})()`); await frame(); const file = path.join(OUT, `${prefix}-${name}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}`); };
  for (const cam of ['look', 'point']) for (const d of [40, 28, 15]) await fish(`far${d}-${cam}`, `the stone from ${d} m, ${cam} camera, 40 discs`, `() => { const g = window.__game, V = window.V; V.fresh(40); V.outside(${d}); g.sim(1.2, V.none); V.look(${d}, '${cam}'); }`);
  await fish('far15-poor-look', 'the stone from 15 m, 12 discs', `() => { const g = window.__game, V = window.V; V.fresh(12); V.outside(15); g.sim(1.2, V.none); V.look(15, 'look'); }`);
  await fish('price', 'the price close: 12 of 40 rings filled', `() => { const g = window.__game, V = window.V; V.fresh(12); V.outside(14); g.sim(1, V.none); V.cam(V.stone(), 6, 1.1, 0.3); }`);
  await fish('beckon', 'a fish by the stone: he comes to the edge of his ground and holds his claw up', `() => { const g = window.__game, V = window.V; V.fresh(40); V.outside(9); g.sim(6, V.none); V.toward(g.guard.pos, 10, 6); }`);
  await fish('refuse', 'too few: the empty rings blink', `() => { const g = window.__game, V = window.V; V.fresh(12); V.outside(12); g.sim(1, V.none); const s = V.stone(); V.to(s.x, s.z); let n = 0; while (!window.__bribe.state.refused && n++ < 300) g.sim(1 / 30, V.none); g.sim(0.15, V.none); V.cam(s, 7, 1.0, 0.25); }`);
  await fish('fly', 'paid: the discs fly off the body onto the stone', `() => { const g = window.__game, V = window.V; V.fresh(46); V.outside(12); g.sim(1, V.none); const s = V.stone(); V.to(s.x, s.z); let n = 0; while (!window.__bribe.state.paid && n++ < 300) g.sim(1 / 30, V.none); g.sim(0.55, V.none); V.cam(s, 8, 0.8, 0.6); }`);
  await fish('take', 'he takes them up into his mouth', `() => { const g = window.__game, V = window.V; V.fresh(46); V.outside(12); g.sim(1, V.none); const s = V.stone(); V.to(s.x, s.z); let n = 0; while (!window.__bribe.state.paid && n++ < 300) g.sim(1 / 30, V.none); V.outside(16); n = 0; while (g.guard.state.state !== 'take' && n++ < 900) g.sim(1 / 30, V.none); g.sim(1.2, V.none); V.cam(s, 14, 0.65, 1.2); }`);
  await fish('settled', 'stepped aside and settled; the rift open behind', `() => { const g = window.__game, V = window.V; V.fresh(46); V.outside(12); g.sim(1, V.none); const s = V.stone(); V.to(s.x, s.z); let n = 0; while (!window.__bribe.state.paid && n++ < 300) g.sim(1 / 30, V.none); V.outside(16); n = 0; while (g.guard.state.state !== 'settled' && n++ < 1500) g.sim(1 / 30, V.none); g.sim(1.5, V.none); V.toward(g.guard.pos, 12, 7, 0.5); }`);
  await fish('open', 'the rift open, from over its near edge', `() => { const g = window.__game, V = window.V; const w = g.world.goal, r = g.world.rift, x = w.x - r.nx * 16 + r.tx * 22, z = w.z - r.nz * 16 + r.tz * 22; g.camera.position.set(x, g.world.height(x, z) + 12, z); g.camera.lookAt(w.x + r.nx * 2, r.y - 2, w.z + r.nz * 2); }`);
}
await browser.close(); server.close();
