// The Leech's two grades: the checks (tools/swallower_checks.mjs) alone, and with --shots the pictures for the contact sheet (out/shots/leech2-*.png).
//   node tools/leech2_check.mjs [--shots] [--only-shots]   (under the lock, as every browser run)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { swallowerChecks } from "./swallower_checks.mjs";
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
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const shots = process.argv.includes('--shots');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function open(vp, touch = false) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript(() => { window.__noNursery = true; });
  await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // made on the plate camera, the default when this was written: ask for it, unless a camera was chosen in this page
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  await page.evaluate(() => { window.__hold = true; });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const snap = async (page, name) => { if (!shots) return; await page.evaluate(() => { const g = window.__game; g.run.safe = 0; g.sim(0.02, window.T ? window.T.none() : undefined); }); await frame(page); await page.screenshot({ path: out(name) }); };

const page = await open({ width: 1440, height: 820 });
// helpers that live in the page
await page.evaluate(() => {
  const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = {
    none,
    put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    // put down `dx`, `dz` metres from the start and `lift` over the bed there. The start is the middle of the band, and a band says how wide it is (world.size), so no check holds a bare 72 or 144
    from(dx, dz, lift, yaw = 0) { const s = g.world.spawn, x = s.x + dx, z = s.z + dz; this.put(x, g.world.height(x, z) + lift, z, yaw); },
    // park the fish so that a coil to the left is centred on (cx, cz)
    aroundPoint(cx, y, cz, yaw = 0) { const r = (g.rig.length + 0.8) / (Math.PI * 2); this.put(cx - Math.cos(yaw) * r, y, cz + Math.sin(yaw) * r, yaw); },
    coil(seconds, tight = false) { g.sim(seconds, { ...none(), coil: 1, tight }); },
    idle(seconds) { g.sim(seconds, none()); },
    swim(seconds, dx, dz, extra = {}) { g.sim(seconds, { ...none(), dir: { x: dx, y: 0, z: dz }, ...extra }); },
    swarm(tier) { g.sim(0.05, none()); return g.world.schools.find((s) => s.tier === tier && s.left > 0 && !s.kind); }, // one of the plain sort
    toward(b, secs, stop = 0) { for (let t = 0; t < secs; t += 0.1) { const dx = b.x - g.rig.pos.x, dz = b.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; if (d < stop) break; g.sim(0.1, { ...none(), dir: { x: dx / d, y: 0, z: dz / d }, vertical: Math.max(-1, Math.min(1, (b.y - g.rig.pos.y) * 1.5)) }); } },
    safeOff() { g.run.safe = 0; },
  };
});
const ev = (fn, arg) => page.evaluate(fn, arg);
// ---- the checks
if (!process.argv.includes('--only-shots')) await swallowerChecks(ev, check);
const only = process.argv.find((a) => a.startsWith('--part='))?.slice(7) || 'abcde';

// ---- the pictures for the contact sheet (out/shots/leech2-*.png)
if (shots) {
  const shotAs = async (name) => { await frame(page); await frame(page); await page.screenshot({ path: out(`leech2-${name}`) }); console.log('shot', name); };
  const holdCam = (from, at, fov = 30) => ev(([f, a, v]) => { const g = window.__game; window.__hold = true; g.camera.fov = v; g.camera.updateProjectionMatrix(); g.camera.position.set(...f); g.camera.lookAt(...a); }, [from, at, fov]);
  if (only.includes('a')) {
  // 1. the stand: a 1 m bar, a plain Leech, a young Tail-biter and a black swallower in a row; then four swallowers, empty and with one, two and three segments
  const base = await ev(async () => { const g = window.__game, T = window.T, npc = await import('/game/npc.js'); window.__hold = false; g.startRun(4242); g.run.safe = 1e9; g.enterFloor(1, false); g.sim(0.2);
    const s = g.world.spawn, x0 = s.x + 30, z0 = s.z + 30, y0 = Math.min(g.world.height(x0, z0) + 13, g.world.ceiling - 1.5); document.querySelectorAll('#stage > *:not(canvas)').forEach((e) => { e.dataset.was = e.style.visibility; e.style.visibility = 'hidden'; }); T.put(s.x - 30, g.world.height(s.x - 30, s.z) + 3, s.z); g.sim(0.1);
    for (const l of g.foes.leeches) { l.alive = false; l.mesh.visible = false; } for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
    const made = [], put = (id, x, z, fill) => { const a = npc.make(id); a.object.position.set(x, y0, z); a.object.rotation.y = Math.PI / 2; g.scene.add(a.object); a.depth?.(1); if (a.fill) { a.fill(fill, 50); a.mood(1, { state: fill ? 'on' : 'roam' }); } a.tick(0.4, 0); made.push(a); return a; };
    const bar = new g.THREE.Mesh(new g.THREE.BoxGeometry(1, 0.03, 0.03), new g.THREE.MeshBasicMaterial({ color: '#ffffff' })); bar.position.set(x0 - 0.7, y0 - 0.25, z0); g.scene.add(bar);
    for (const k of [0, 0.5, 1]) { const t = new g.THREE.Mesh(new g.THREE.BoxGeometry(0.02, k === 0.5 ? 0.06 : 0.12, 0.03), bar.material); t.position.set(x0 - 1.2 + k, y0 - 0.25, z0); g.scene.add(t); }
    put('leech', x0 + 0.6, z0, 0); put('youngbiter', x0 + 1.9, z0, 0); put('swallower', x0 + 2.9, z0, 0);
    [0, 1, 2, 3].forEach((n, i) => put('swallower', x0 + 0.2 + i * 0.95, z0 - 8, n)); // (a second row, well behind the first)
    window.__stand = { x0, y0, z0 }; return [x0, y0, z0]; });
  const [X, Y, Z] = base;
  await holdCam([X + 1.5, Y + 0.1, Z + 4.4], [X + 1.5, Y - 0.05, Z], 40); await shotAs('a-row-side');
  await holdCam([X + 1.5, Y + 4.6, Z + 0.01], [X + 1.5, Y, Z], 40); await shotAs('a-row-above');
  await holdCam([X + 4.2, Y + 1.8, Z + 3.4], [X + 1.5, Y, Z], 40); await shotAs('a-row-34');
  await holdCam([X + 1.6, Y - 0.1, Z - 8 + 3.6], [X + 1.6, Y - 0.1, Z - 8], 36); await shotAs('b-belly-side');
  await holdCam([X + 1.6, Y + 3.8, Z - 8 + 0.01], [X + 1.6, Y, Z - 8], 36); await shotAs('b-belly-above');
  await holdCam([X + 3.6, Y + 1.4, Z - 8 + 2.8], [X + 1.6, Y - 0.1, Z - 8], 36); await shotAs('b-belly-34');
  await ev(() => document.querySelectorAll('#stage > *:not(canvas)').forEach((e) => { e.style.visibility = e.dataset.was || ''; }));
  }
  if (only.includes('c'))
  // 2. on a fish's tail tip, from the adventure camera, in the 4th and 5th bands' light; with one segment swallowed, then two
  for (const band of [3, 4]) {
    await ev((band) => { const g = window.__game, T = window.T; window.__hold = false; g.setMode?.('look'); g.startRun(4242); g.run.hush = 0; g.enterFloor(band, false); g.run.segs = 18; g.buildFish(18); g.sim(0.3);
      for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
      T.from(6, -26, 3, 0.4); g.sim(0.5, T.none()); const J = g.rig.joints, tip = J[J.length - 1], l = g.foes.bringSwallower(tip.x, tip.z, true, tip.y); g.run.safe = 0; l.eat = 0.5; window.__sw = l;
      g.sim(2.5, { ...T.none(), dir: { x: Math.sin(0.4), y: 0, z: Math.cos(0.4) }, amount: 0.5 }); l.eat = 0.2; g.sim(1.6, { ...T.none(), dir: { x: Math.sin(1.4), y: 0, z: Math.cos(1.4) }, amount: 0.5 }); window.__hold = true; }, band);
    await shotAs(`c-tail-band${band + 1}`);
    await ev(() => { const g = window.__game, T = window.T; window.__hold = false; g.camera.fov = 50; g.sim(1.2, { ...T.none(), dir: { x: 1, y: 0, z: 0 }, amount: 0.4 }); window.__hold = true; const l = window.__sw, c = g.camera;
      const back = l.pos.clone().sub(g.rig.joints[g.rig.joints.length - 2]).setLength(2.2); c.position.copy(l.pos).add(back).add(new g.THREE.Vector3(0, 1.1, 0)).add(new g.THREE.Vector3(-back.z, 0, back.x).setLength(1.2)); c.lookAt(l.pos); });
    await shotAs(`c-tail-band${band + 1}-near`);
  }
  if (only.includes('d')) {
  // 3. a scrape along a beam in four frames, from the plate's camera, close; then the shed tail carrying one off
  await ev(() => { const g = window.__game; g.setMode?.('point'); window.__hold = true; });
  const wall = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.hush = 0; g.enterFloor(3, false); g.run.segs = 18; g.buildFish(18); g.sim(1.0, window.T.none());
    for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; for (const l of g.foes.leeches) { l.alive = false; l.mesh.visible = false; }
    const w = g.world, wrap = w.wrap; // (the world of the band just entered: read after enterFloor)
    const left = w.solids.filter((c) => c.top === undefined && c.r === 0.75), rows = [];
    while (left.length) { const gr = [left.pop()]; for (let k = 0; k < gr.length; k++) for (let i = left.length - 1; i >= 0; i--) { const o = left[i]; if (Math.abs(o.y - gr[k].y) < 0.3 && Math.hypot(wrap(o.x - gr[k].x), wrap(o.z - gr[k].z)) < 2.6) gr.push(...left.splice(i, 1)); } if (gr.length >= 4) rows.push(gr); }
    const far = (p, q) => Math.hypot(wrap(p.x - q.x), wrap(p.z - q.z)), row = rows.sort((p, q) => far(p[0], w.spawn) - far(q[0], w.spawn))[0];
    const a = row.reduce((m, o) => (far(o, row[0]) > far(m, row[0]) ? o : m)), b = row.reduce((m, o) => (far(o, a) > far(m, a) ? o : m)), L = far(a, b), tx = wrap(b.x - a.x) / L, tz = wrap(b.z - a.z) / L, nx = -tz, nz = tx, R = 0.75, y = a.y + 0.25;
    const back = g.rig.length + 3; T.put(a.x - tx * back + nx * (R + 0.45), y, a.z - tz * back + nz * (R + 0.45), Math.atan2(tx, tz)); g.sim(0.05, { ...T.none(), dir: { x: tx, y: 0, z: tz } });
    const J = g.rig.joints, tip = J[J.length - 1], l = g.foes.bringSwallower(tip.x, tip.z, true, tip.y); l.eat = 99; l.swallowed = 1; g.run.safe = 0; window.__sw = l;
    window.__drag = (secs) => { for (let t = 0; t < secs; t += 0.05) { const p = g.rig.pos, side = wrap(p.x - a.x) * nx + wrap(p.z - a.z) * nz, k = Math.max(-0.5, Math.min(0.5, (R + 0.1 - side) * 0.8)), d = Math.hypot(tx + k * nx, tz + k * nz);
      g.sim(0.05, { ...T.none(), dir: { x: (tx + k * nx) / d, y: 0, z: (tz + k * nz) / d }, vertical: Math.max(-1, Math.min(1, (y - p.y) * 2)) }); if (l.state !== 'on') break; } return { k: +(l.scrape / l.grade.scrape.need).toFixed(2), state: l.state }; };
    return { need: l.grade.scrape.need }; });
  const frames = [];
  for (let i = 0; i < 80 && frames.length < 4; i++) {
    const r = await ev(() => { window.__hold = true; return window.__drag(0.1); });
    const want = [0.25, 0.55, 0.85][frames.length];
    if (r.state !== 'on' || r.k >= want) {
      await ev(() => { const g = window.__game, l = window.__sw, c = g.camera; window.__hold = true; c.fov = 45; c.updateProjectionMatrix(); c.position.set(l.pos.x + 0.3, l.pos.y + 2.4, l.pos.z + 1.2); c.lookAt(l.pos); });
      await shotAs(`d-scrape-${frames.length + 1}`); frames.push(r);
      if (r.state !== 'on') break;
    }
  }
  console.log('scrape frames', JSON.stringify(frames));
  }
  if (only.includes('e')) {
  await ev(() => { const g = window.__game, T = window.T; window.__hold = false; g.startRun(4242); g.run.hush = 0; g.enterFloor(4, false); g.run.segs = 18; g.buildFish(18); g.sim(0.3);
    for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
    T.from(6, -26, 3, 0.4); g.sim(0.5, T.none()); const J = g.rig.joints, tip = J[J.length - 1], l = g.foes.bringSwallower(tip.x, tip.z, true, tip.y); l.swallowed = 2; l.eat = 99; g.sim(1, T.none()); g.run.safe = 0; g.shed(); window.__sw = l;
    g.sim(1.4, { ...T.none(), dir: { x: Math.sin(0.4), y: 0, z: Math.cos(0.4) } }); window.__hold = true; const c = g.camera, p = l.pos; c.fov = 45; c.updateProjectionMatrix(); c.position.set(p.x + 2.2, p.y + 2.6, p.z - 1.6); c.lookAt(p); window.__shedAt = { meal: l.state, piece: !!l.meal }; });
  await shotAs('e-shed'); console.log('shed', JSON.stringify(await ev(() => window.__shedAt)));
  }
}
console.log(failures ? `\n${failures} failed` : '\nall leech2 checks passed');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
