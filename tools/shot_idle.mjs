// Photographs the idle show (figures.js): every dance and every swim, from the adventure camera and from the plate's, with the help put away, and draws
// the path the head took (over the curve it was meant to take; for a swim, inside its leash), from straight above and from the side. Then lays it all
// out on one sheet (tools/idle_sheet.py).
//   node tools/shot_idle.mjs [out.jpg] [figure…]     writes out/shots/idle-*.png, out/shots/idle-paths.json and the sheet (default out/shots/idle-sheet.jpg)
//   SEGS=18 the body for the rows (the middle length); the figure of eight is also taken at the shortest (4) and the longest (26)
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
const SHEET = process.argv[2] || path.resolve(import.meta.dirname, '../out/shots/idle-sheet.jpg'), only = process.argv.slice(3), SEGS = +(process.env.SEGS || 18);
const dir = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(dir, { recursive: true });
const out = (n) => path.join(dir, `idle-${n}.png`);
const page = await (await browser.newContext({ viewport: { width: 1200, height: 750 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.removeItem('oarfish.nest'); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await page.evaluate(() => {
  window.__hold = true; const g = window.__game, F = g.adrift.FIG, ORDER = F.order.slice();
  window.I = {
    ORDER,
    // a fresh dive, the fish `segs` long, put where the show needs no lift and no move (looked for), facing `yaw`, the camera behind it as the dive leaves it
    begin(name, segs, mode) {
      let seed = 7; Math.random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); // the same hand and the same round every time
      g.setPaused(false); g.setMode(mode, true); g.startRun(4242); g.run.segs = segs; g.buildFish(segs); g.run.safe = 0; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } // (a fish kept safe blinks) g.sim(0.1, { dir: null, amount: 0, vertical: 0 });
      const s = g.world.spawn; let spot = null;
      const seen = () => { // nothing standing between the camera and the fish
        const c = g.camera.position, f = g.rig.pos, p = f.clone(); for (let i = 0; i <= 12; i++) { p.lerpVectors(f, c, i / 12); const q = p.clone(); g.world.pushOut(q, 0.6); if (q.distanceTo(p) > 1e-6) return false; } return true; };
      for (const [dx, dz] of [[-30, 30], [-40, 10], [30, 40], [-20, -40], [40, -10], [10, 50], [-50, -20], [-60, 40], [50, 20], [0, -55]]) {
        const x = s.x + dx, z = s.z + dz; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 3, z), 0.6); g.adrift.start(); const f = g.adrift.found; g.adrift.stop();
        if (!f || f.lift > 0 || f.moved > 0) continue;
        g.cam.yaw = 0.6 + Math.PI; g.cam.pitch = 0.34; g.cam.zoom = 1; g.cam.ease = null; g.snap(); if (seen()) { spot = [x, z]; break; } }
      if (!spot) spot = [s.x - 30, s.z + 30];
      g.rig.reset(g.rig.pos.clone().set(spot[0], g.world.height(spot[0], spot[1]) + 3, spot[1]), 0.6);
      g.cam.yaw = 0.6 + Math.PI; g.cam.pitch = mode === 'look' ? 0.34 : 0.56; g.cam.zoom = 1; g.cam.ease = null; g.snap();
      const swim = !!F.swim.acts[name]; F.order = swim ? ORDER.slice() : [name]; g.run.hush = 0; g.adrift.played.length = 0; g.adrift.next(); if (swim) g.adrift.debug.queue(name);
      this.path = []; this.name = name;
      return { spot, found: g.adrift.found && { lift: g.adrift.found.lift, moved: g.adrift.found.moved } };
    },
    // run on until the figure is `k` of the way through (it is begun after arriving and a rest)
    until(k) {
      const A = g.adrift; let n = 0;
      const swim = !!F.swim.acts[this.name], prog = () => (swim ? (A.swim && A.swim.name === this.name ? A.swim.t / A.swim.T : A.played.includes(this.name) ? 1 : 0) : A.progress());
      while (n++ < 60 * 90) {
        g.sim(1 / 60);
        if (A.act() === this.name) this.path.push([g.rig.pos.x, g.rig.pos.y, g.rig.pos.z]);
        if (A.played.includes(this.name) && (prog() >= k || (A.act() !== this.name && k >= 1))) break;
      }
      return { t: +(swim ? A.swim?.t || 0 : A.fig?.done || 0).toFixed(2), act: A.act(), phase: A.phase };
    },
    // the same moment from the other camera: the view switched for the picture only, at the angle it is left at
    view(mode) { g.setMode(mode, true); g.cam.pitch = mode === 'look' ? 0.34 : 0.56; g.cam.ease = null; g.snap(); },
    moments(name) { const f = g.adrift.fig, H = F.hang; if (name !== 'hang') return null; const ta = f.moves[0].p.T, T = f.total; return [(ta + 0.3) / T, (ta + H.still + H.spin * 0.35) / T, (ta + H.still + H.spin * 0.7) / T, (ta + H.still * 2 + H.spin + 2.2) / T]; },
    // the head's path and the curve, in the figure's own frame: a ahead, b to the side, y up, from the anchor
    paths() {
      const A = g.adrift, f0 = A.f0, swim = !!F.swim.acts[this.name], o = swim ? A.home : A.anchor, sd = { x: f0.z, z: -f0.x };
      const local = (p) => { const dx = p[0] - o.x, dz = p[2] - o.z; return [dx * f0.x + dz * f0.z, dx * sd.x + dz * sd.z, p[1] - o.y]; };
      if (swim) return { name: this.name, swim: true, curve: [], head: this.path.map(local), leash: F.swim.leash, total: F.swim.acts[this.name], L: g.rig.length };
      return { name: this.name, curve: A.fig.pts.map((p) => local([p.x, p.y, p.z])), head: this.path.map(local), len: A.fig.len, laps: A.fig.laps, total: A.fig.total, L: g.rig.length };
    },
    done() { F.order = ORDER.slice(); g.adrift.stop(); },
  };
});
const shot = async (name) => { await frame(); await page.screenshot({ path: out(name) }); console.log(out(name)); return out(name); };
const figures = (only.length ? only : await page.evaluate(() => [...window.I.ORDER, ...Object.keys(window.__game.adrift.FIG.swim.acts)]));
const rows = [], paths = {};
for (const name of figures) {
  const row = { name, files: [], extra: [] };
  // the adventure camera at four moments, and the plate's at the second and the fourth
  console.log(name, await page.evaluate(([n, s]) => I.begin(n, s, 'look'), [name, SEGS]));
  await page.evaluate(() => I.until(0.02));
  const ms = (await page.evaluate((n) => I.moments(n), name)) || (name.startsWith('swim') ? [0.2, 0.45, 0.7, 0.92] : [0.3, 0.5, 0.75, 0.97]), plate = [];
  for (let i = 0; i < 4; i++) {
    console.log(' ', await page.evaluate((k) => I.until(k), ms[i])); row.files.push(await shot(`${name}-look${i + 1}`));
    if (i % 2) { await page.evaluate(() => I.view('point')); plate.push(await shot(`${name}-plate${(i + 1) / 2}`)); await page.evaluate(() => I.view('look')); }
  }
  row.files.push(...plate);
  await page.evaluate(() => I.until(1)); paths[name] = await page.evaluate(() => I.paths()); await page.evaluate(() => I.done());
  if (name === 'eight') for (const segs of [4, 26]) { // the shortest and the longest body
    await page.evaluate(([n, s]) => I.begin(n, s, 'look'), [name, segs]); await page.evaluate(() => I.until(0.02));
    await page.evaluate(() => I.until(0.97)); row.extra.push(await shot(`${name}-segs${segs}`)); await page.evaluate(() => I.done());
  }
  rows.push(row);
}
fs.writeFileSync(path.join(dir, 'idle-paths.json'), JSON.stringify({ rows, paths, segs: SEGS }));
await browser.close(); server.close();
execFileSync('python3', [path.resolve(import.meta.dirname, 'idle_sheet.py'), path.join(dir, 'idle-paths.json'), SHEET], { stdio: 'inherit' });
console.log(SHEET);
