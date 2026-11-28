// Photographs the discs (discs.js): lying in the ruins, the coat at about 10, 40 and the cap, each of the seven kinds close up, the scatter after a
// bite, the hermit crabs' table with a price the fish cannot pay and one it can, and the moment after a purchase.
//   node tools/shot_discs.mjs [prefix] [name…]          writes out/shots/<prefix>-<name>-<k>.png and prints one line a frame
// Names: smoke ruins coat kinds scatter poor rich bought. Then `python3 tools/sheet.py <out.png> <cols> <width> <files…>`.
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
const prefix = process.argv[2] || 'discs', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 800, height: 560 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.S = {
    none,
    fresh(segs = 16) { g.setMode('look'); g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      if (!this.spot) { const P = g.world.pieces().filter((p) => !/pebble|grass|shell/i.test(p.name)), s = g.world.spawn, yaw = 1.9, fx = Math.sin(yaw), fz = Math.cos(yaw); let best = -1;
        for (let dx = -36; dx <= 36; dx += 3) for (let dz = -36; dz <= 36; dz += 3) { const x = s.x + dx, z = s.z + dz; if (Math.hypot(dx, dz) < 8) continue; let near = 99;
          for (let k = -2; k <= 10; k += 2) { const px = x - fx * k + fz * 2, pz = z - fz * k - fx * 2; for (const p of P) near = Math.min(near, Math.hypot(p.x - px, p.z - pz)); }
          if (near > best) { best = near; this.spot = { x, z, yaw }; } } }
      const { x, z, yaw } = this.spot; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2.4, z), yaw); g.run.safe = 1e9; g.discs.debug.loose.length = 0; g.sim(3, none); },
    sim(dt) { g.sim(dt, none); },
    // a camera on the fish's flank, `far` metres off, looking at joint k
    side(k = 7, far = 3, up = 0.5, back = 0.3) { const J = g.rig.joints, j = J[Math.min(k, J.length - 1)], f = g.rig.forward, sx = f.z, sz = -f.x;
      g.camera.position.set(j.x + sx * far - f.x * back * far, j.y + up * far, j.z + sz * far - f.z * back * far); g.camera.lookAt(j.x, j.y, j.z); },
    at(x, y, z, fx, fy, fz) { g.camera.position.set(x, y, z); g.camera.lookAt(fx, fy, fz); },
    lay(kind, x, y, z, yaw = 0.4, tip = 0.5) { g.discs.debug.loose.push({ kind, x, y, z, vx: 0, vy: 0, vz: 0, yaw, tip, spin: 0, mode: 'lie', t: 0, wait: 99, settle: 'lie', life: Infinity, seed: Math.random(), placed: true }); },
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name, k, label, cam) => { if (cam) await page.evaluate(`(${cam})()`); await frame(); const file = path.join(OUT, `${prefix}-${name}-${k}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}`); };
const want = (n) => !only.length || only.includes(n);

if (want('smoke')) {
  const s = await page.evaluate(() => { const g = window.__game, D = g.discs; window.S.fresh(16); D.give(30); window.S.sim(0.5); g.run.safe = 0; g.bite(1, 8, null, 'biter'); window.S.sim(0.3);
    return { count: D.count, drawn: D.drawn, drifting: D.debug.drifting(), lying: D.debug.lying(), segs: g.run.segs }; });
  console.log('smoke', JSON.stringify(s)); await shot('smoke', 0, 'smoke', '() => window.S.side(7, 3.2)');
}
if (want('ruins')) { // discs lying where the ruins put them: on a column's foot, on a capital, on a ledge, on a table
  for (const [k, from] of [[0, 'column'], [1, 'top'], [2, 'ledge'], [3, 'table']]) {
    const ok = await page.evaluate((from) => { const g = window.__game, D = g.discs; window.S.fresh(12); g.startRun(4242); g.run.safe = 1e9; for (const b of g.foes.biters) { b.alive = false; (b.mesh || b.group).visible = false; }
      const L = D.debug.loose.filter((l) => l.from === from); if (!L.length) return null; const l = L[0], s = g.world.spawn;
      g.rig.reset(g.rig.pos.clone().set(l.x + 9, g.world.height(l.x + 9, l.z) + 6, l.z + 9), 0); window.S.sim(0.2);
      window.S.at(l.x + 2.4, l.y + 2.1, l.z + 2.4, l.x, l.y, l.z); return { n: L.length, x: l.x.toFixed(1), z: l.z.toFixed(1) }; }, from);
    if (ok) await shot('ruins', k, `ruins ${from} ${JSON.stringify(ok)}`); else console.log('no', from);
  }
}
if (want('coat')) { // the coat at about 10, 40 and the cap, from the adventure camera's side and close up
  const steps = [[0, 10, 'copper pearl coral'], [1, 40, 'copper pearl silver coral jade gold'], [2, 'cap', 'copper pearl silver jade glass gold coral']];
  for (const [k, n, kinds] of steps) {
    await page.evaluate(([n, kinds]) => { const g = window.__game, D = g.discs; window.S.fresh(16); const K = kinds.split(' '), N = n === 'cap' ? g.DISCS.coat.cap : n; for (let i = 0; i < N; i++) D.give(1, K[(i * 7 + (i >> 2)) % K.length]); window.S.sim(0.6); }, [n, kinds]);
    await shot('coat', `${k}a`, `coat ${n} side`, '() => window.S.side(7, 4.2, 0.55, 0.15)');
    await shot('coat', `${k}b`, `coat ${n} close`, '() => window.S.side(5, 1.6, 0.6, 0.1)');
  }
}
if (want('kinds')) { // each of the seven close up, lying on open sand, tipped to the light
  const kinds = await page.evaluate(() => Object.keys(window.__game.MATERIALS));
  for (let k = 0; k < kinds.length; k++) {
    await page.evaluate((kind) => { const g = window.__game, D = g.discs; window.S.fresh(10); D.debug.loose.length = 0; const s = window.S.spot, x = s.x + 6, z = s.z + 6, y = g.world.drawn(x, z) + 0.15;
      window.S.lay(kind, x, y, z, 0.3, 0.55); window.S.lay(kind, x + 0.32, y - 0.05, z + 0.12, 1.4, 0.15); window.S.lay(kind, x - 0.3, y - 0.04, z + 0.18, 2.2, -0.25); window.S.sim(0.4);
      window.S.at(x + 0.55, y + 0.5, z + 0.75, x, y, z + 0.05); }, kinds[k]);
    await shot('kinds', k, `kind ${kinds[k]}`);
  }
}
if (want('scatter')) { // a bite in the middle of a coat of 80: just after, and a second later
  await page.evaluate(() => { const g = window.__game, D = g.discs; window.S.fresh(16); D.give(80); window.S.sim(0.5); g.run.safe = 0; g.run.hush = 0; g.bite(1, 7, null, 'biter'); window.S.sim(0.3); });
  await shot('scatter', 0, 'scatter +0.3 s', '() => window.S.side(7, 4.6, 0.45, 0.1)');
  await page.evaluate(() => window.S.sim(1.2)); await shot('scatter', 1, 'scatter +1.5 s', '() => window.S.side(7, 4.6, 0.45, 0.1)');
}
const toTable = `() => { const g = window.__game; g.startRun(4242); g.discs.debug.loose.length = 0; g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.sim(0.2, window.S.none);
  const sd = window.__sand, tb = sd.debug.table, f = sd.debug.foot, yaw = Math.atan2(f.x - tb.x, f.z - tb.z) + Math.PI / 2; g.rig.reset(g.rig.pos.clone().set(tb.x + Math.sin(yaw) * 4.5 + (f.x - tb.x) * 1.2, g.world.height(tb.x, tb.z) + 1.7, tb.z + Math.cos(yaw) * 4.5 + (f.z - tb.z) * 1.2), yaw + Math.PI); g.sim(1.5, window.S.none); }`;
const tableCam = `() => { const g = window.__game, sd = window.__sand, tb = sd.debug.table, f = sd.debug.foot, y = sd.debug.tableTop, dx = f.x - tb.x, dz = f.z - tb.z, d = Math.hypot(dx, dz);
  window.S.at(tb.x - (dx / d) * 2.2 + (dz / d) * 2.6, y + 3.3, tb.z - (dz / d) * 2.2 - (dx / d) * 2.6, (tb.x + f.x) / 2, y - 0.2, (tb.z + f.z) / 2); }`;
if (want('probe')) { await page.evaluate(`(${toTable})()`); console.log('probe', JSON.stringify(await page.evaluate(() => { const g = window.__game, sd = window.__sand; g.discs.give(5, 'copper'); g.sim(0.5, window.S.none); const B = sd.debug.board;
  return { st: B?.state, slots: B?.slots, rest: sd.state.rest, stock: !!sd.debug.stock, stockVis: sd.debug.stock?.mesh.visible, stockPos: sd.debug.stock?.mesh.position, root: sd.debug.off, top: sd.debug.tableTop, tb: sd.debug.table, rig: g.rig.pos, floor: g.run.floor, state: g.run.state }; }))); }
if (want('poor')) { await page.evaluate(`(${toTable})()`); await page.evaluate(() => { const g = window.__game; g.discs.give(5, 'copper'); g.sim(0.5, window.S.none); }); await shot('poor', 0, 'table: 5 discs of 12', tableCam);
  await page.evaluate(() => { window.__sand.debug.board.refuse(); window.__game.sim(0.1, window.S.none); }); await shot('poor', 1, 'table: refused, rings blink', tableCam); }
if (want('rich')) { await page.evaluate(`(${toTable})()`); await page.evaluate(() => { const g = window.__game; g.discs.give(16, 'copper'); g.discs.give(6, 'pearl'); g.sim(0.5, window.S.none); }); await shot('rich', 0, 'table: enough, glowing', tableCam); }
if (want('bought')) {
  await page.evaluate(`(${toTable})()`); await page.evaluate(() => { const g = window.__game; g.discs.give(40); g.sim(0.3, window.S.none); const sd = window.__sand, tb = sd.debug.table, j = g.rig.joints[1]; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + tb.x - j.x, g.rig.pos.y, g.rig.pos.z + tb.z - j.z), g.rig.yaw); g.sim(0.05, window.S.none); g.interact(); // the head over the table, and the interact key
    for (let t = 0; t < 3 && !sd.state.market.busy; t += 0.05) g.sim(0.05, window.S.none); g.sim(0.35, window.S.none); });
  await shot('bought', 0, 'paying: discs fly to the table', tableCam);
  await page.evaluate(() => { const g = window.__game; g.rig.reset(g.rig.pos.clone().add(new g.THREE.Vector3(6, 0, 6)), g.rig.yaw); g.sim(2.2, window.S.none); }); await shot('bought', 1, 'the stock shell down the line', tableCam);
  await page.evaluate(() => { const g = window.__game; for (let t = 0; t < 12 && window.__sand.state.market.busy; t += 0.1) g.sim(0.1, window.S.none); g.sim(0.6, window.S.none); }); await shot('bought', 2, 'after: the smallest\'s old shell lies to be taken, the next price on the table', tableCam);
}
await browser.close(); server.close();
