// A contact sheet of the idle show in motion (figures.js): every act from its start to the rest after it, one frame every half second of the dive's
// own time, from the adventure camera as the show leaves it, each frame cropped close round the body, at each body length; each row labelled with the act, the length and the second.
//   node tools/strip_idle.mjs <out.jpg> [act:segs,…]      (default: the seven dances at 4, 10, 16 and 26 segments and the four swims at 10)
// Sheets taller or wider than LIMIT px are split: out-1.jpg, out-2.jpg … GAME_ROOT=<folder> photographs another copy of the game (the show as it was).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT || path.resolve(import.meta.dirname, '..');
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
const OUT = process.argv[2] || path.resolve(import.meta.dirname, '../out/shots/idle-strip.jpg');
const dir = path.resolve(import.meta.dirname, '../out/strip', path.basename(OUT, '.jpg')); fs.mkdirSync(dir, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.removeItem('oarfish.nest'); localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await page.evaluate(() => {
  window.__hold = true; const g = window.__game, F = g.adrift.FIG, ORDER = F.order.slice();
  window.I = {
    ORDER, SWIMS: Object.keys(F.swim.acts),
    begin(name, segs) { // as tools/shot_idle.mjs: a fresh dive, the fish put where the show needs no lift and no move, the camera behind it
      let seed = 7; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
      g.setPaused(false); g.setMode('look', true); g.startRun(4242); g.run.segs = segs; g.buildFish(segs); g.run.safe = 0; g.run.hush = 0; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      const s = g.world.spawn; let spot = null;
      const seen = () => { const c = g.camera.position, f = g.rig.pos, p = f.clone(); for (let i = 0; i <= 12; i++) { p.lerpVectors(f, c, i / 12); const q = p.clone(); g.world.pushOut(q, 0.6); if (q.distanceTo(p) > 1e-6) return false; } return true; };
      for (const [dx, dz] of [[-30, 30], [-40, 10], [30, 40], [-20, -40], [40, -10], [10, 50], [-50, -20], [-60, 40], [50, 20], [0, -55]]) {
        const x = s.x + dx, z = s.z + dz; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 3, z), 0.6); g.adrift.start(); const f = g.adrift.found; g.adrift.stop();
        if (!f || f.lift > 0 || f.moved > 0) continue;
        g.cam.yaw = 0.6 + Math.PI; g.cam.pitch = 0.34; g.cam.zoom = 1; g.cam.ease = null; g.snap(); if (seen()) { spot = [x, z]; break; } }
      if (!spot) spot = [s.x - 30, s.z + 30];
      g.rig.reset(g.rig.pos.clone().set(spot[0], g.world.height(spot[0], spot[1]) + 3, spot[1]), 0.6);
      g.cam.yaw = 0.6 + Math.PI; g.cam.pitch = 0.34; g.cam.zoom = 1; g.cam.ease = null; g.snap();
      const swim = !!F.swim.acts[name]; F.order = swim ? ORDER.slice() : [name]; g.adrift.played.length = 0; g.adrift.next(); if (swim) g.adrift.debug.queue(name);
      this.name = name; this.t = 0; this.after = null; this.went = false;
    },
    // half a second of the dive; false once the act is over and a second and a half of what follows has been seen
    step(dt) {
      const A = g.adrift; for (let i = 0; i < Math.round(dt * 60); i++) g.sim(1 / 60); this.t += dt;
      if (A.phase === 'fig' || A.phase === 'swim') this.went = true;
      const mine = A.act() === this.name && !(this.went && A.phase !== 'fig' && A.phase !== 'swim'), done = A.played.includes(this.name) && !mine; // (over at the first rest after it: the act alone is dealt, so it comes round again)
      if (done && this.after === null) this.after = this.t;
      // where the body is on the screen (its joints and a little round them), to crop each frame close on it
      g.camera.updateMatrixWorld(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; const W = innerWidth, H = innerHeight;
      for (const j of g.rig.joints) { const v = j.clone().project(g.camera); if (v.z > 1) continue; const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      return { dbg: [g.rig.pos.x.toFixed(2), g.rig.pos.y.toFixed(2), g.rig.pos.z.toFixed(2), g.rig.speed.toFixed(2), A.fig ? A.fig.done.toFixed(2) : '-', A.fig ? A.fig.total.toFixed(1) : '-', A.on, A.forced, g.run.state, g.run.freeze, A.t.toFixed(2)].join(' '), t: +this.t.toFixed(1), act: A.act() || A.phase, phase: A.phase, more: this.t < 90 && (this.after === null || this.t - this.after < 1.5), box: [x0, y0, x1, y1], W, H };
    },
    done() { F.order = ORDER.slice(); g.adrift.stop(); },
  };
});
const list = process.argv[3] ? process.argv[3].split(',').map((x) => { const [a, s] = x.split(':'); return [a, +s]; })
  : await page.evaluate(() => [...I.ORDER.flatMap((n) => [4, 10, 16, 26].map((s) => [n, s])), ...I.SWIMS.map((n) => [n, 10])]);
const rows = [];
for (const [name, segs] of list) {
  await page.evaluate(([n, s]) => I.begin(n, s), [name, segs]);
  const row = { name, segs, frames: [] }; let k = 0;
  for (;;) {
    const st = await page.evaluate(() => I.step(0.5)); await frame();
    const f = path.join(dir, `${name}-${segs}-${String(k++).padStart(3, '0')}.jpg`); const [x0, y0, x1, y1] = st.box, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2; // a box round the body, 1.6 wide to 1 high, the body filling about two thirds of it
    let w = Math.max((x1 - x0) * 1.5, (y1 - y0) * 1.5 * 1.6, 320); w = Math.min(w, st.W, st.H * 1.6); const h = w / 1.6;
    const clip = { x: Math.max(0, Math.min(st.W - w, cx - w / 2)), y: Math.max(0, Math.min(st.H - h, cy - h / 2)), width: w, height: h };
    await page.screenshot({ path: f, type: 'jpeg', quality: 85, clip: isFinite(cx) ? clip : undefined });
    if (process.env.DBG) console.log('dbg', st.t, st.phase, st.dbg);
    row.frames.push([f, `${st.t}s ${st.phase === 'fig' || st.phase === 'swim' ? '' : st.phase}`]);
    if (!st.more) break;
  }
  await page.evaluate(() => I.done()); rows.push(row); console.log(name, segs, row.frames.length, 'frames');
}
await browser.close(); server.close();
fs.writeFileSync(path.join(dir, 'rows.json'), JSON.stringify({ rows, title: process.env.TITLE || '' }));
execFileSync('python3', [path.resolve(import.meta.dirname, 'strip_sheet.py'), path.join(dir, 'rows.json'), OUT], { stdio: 'inherit' });
