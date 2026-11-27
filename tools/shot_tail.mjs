// Photographs the tail coming off and growing back (tail.js) from the dive's adventure camera and close up: strips of frames for a bite of one,
// a cut of four, a shed, growth of one and of three, the tip coming back, the stump healing, each kind of hit's mark and the calm sign.
//   node tools/shot_tail.mjs [prefix] [name…]          writes out/shots/<prefix>-<name>-<view>-<k>.png and prints one line a frame
//   GAME_ROOT=<another checkout> node tools/shot_tail.mjs before snap blink     the same moments in another copy of the game (today's snap and blink)
// Names: bite cut shed grow1 grow3 tip heal marks calm stump snap blink. Then `python3 tools/tail_sheet.py <prefix> <out.jpg> [before]`.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT ? path.resolve(process.env.GAME_ROOT) : path.resolve(import.meta.dirname, '..');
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
const prefix = process.argv[2] || 'tail', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.S = {
    none,
    // a fish of `segs` lying still in open water near the start, nothing about to hunt it
    fresh(segs = 16) { g.setMode('look'); g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.debt.food = 0; g.run.longest = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      if (!this.spot) { // open water: the spot near the start whose body's line, and the camera's side of it, are furthest from anything standing or growing
        const P = g.world.pieces().filter((p) => !/pebble|grass|shell/i.test(p.name)), s = g.world.spawn, yaw = 1.9, fx = Math.sin(yaw), fz = Math.cos(yaw); let best = -1;
        for (let dx = -36; dx <= 36; dx += 3) for (let dz = -36; dz <= 36; dz += 3) { const x = s.x + dx, z = s.z + dz; if (Math.hypot(dx, dz) < 8) continue; let near = 99;
          for (let k = -2; k <= 10; k += 2) { const px = x - fx * k + fz * 2, pz = z - fz * k - fx * 2; for (const p of P) near = Math.min(near, Math.hypot(p.x - px, p.z - pz)); }
          if (near > best) { best = near; this.spot = { x, z, yaw }; } } console.log('spot', JSON.stringify(this.spot), best.toFixed(1)); }
      const { x, z, yaw } = this.spot; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2.4, z), yaw); g.run.safe = 0; g.sim(3, none); g.run.safe = 0; },
    t: 0, sim(dt) { g.sim(dt, none); this.t += dt; },
    look() { g.cam.yaw = g.rig.yaw + Math.PI + 1.1; g.cam.pitch = 0.34; g.cam.zoom = 1; g.cam.ease = null; g.snap(); }, // the adventure camera as it is, swung round to the fish's side
    // close up on a joint counted from the tail end (0 the tip), from the fish's right and a little above and behind
    close(fromEnd = 0, far = 2.6) { const J = g.rig.joints, N = J.length - 1, f = g.rig.forward; const sx = f.z, sz = -f.x;
      const pc = window.__tail?.state.pieces.at(-1), j = fromEnd === 'piece' && pc ? pc.holder.position : J[Math.max(0, N - (fromEnd === 'piece' ? 0 : fromEnd))];
      g.camera.position.set(j.x + sx * far * 0.75 - f.x * far * 0.8, j.y + far * 0.45, j.z + sz * far * 0.75 - f.z * far * 0.8); g.camera.lookAt(j.x + f.x * 0.5, j.y, j.z + f.z * 0.5); }, // behind and to the side of it, so a stump's face shows
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name, view, k, label, at = 0, far = 2.6) => {
  await page.evaluate(([view, at, far]) => { if (view === 'look') window.S.look(); else window.S.close(at, far); }, [view, at, far]);
  await frame(); const file = path.join(OUT, `${prefix}-${name}-${view}-${k}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}`);
};
// a strip: `setup` once, then at each time in `times` (seconds after `event`; negative is before it) a frame from each view
async function strip(name, { setup, event, times, at = 0, far = 2.6, views = ['look', 'close'] }) {
  if (only.length && !only.includes(name)) return;
  await page.evaluate(`(${setup})()`); await page.evaluate(() => { window.S.t = 0; });
  let now = Math.min(0, times[0]), fired = false;
  for (let k = 0; k < times.length; k++) {
    const t = times[k];
    if (!fired && t >= 0) { if (now < 0) await page.evaluate((d) => window.S.sim(d), -now); now = 0; await page.evaluate(`(${event})()`); fired = true; }
    if (t > now) { await page.evaluate((d) => window.S.sim(d), t - now); now = t; }
    for (const v of views) await shot(name, v, k, `${name} ${t >= 0 ? '+' : ''}${t.toFixed(2)} s, ${v}`, typeof at === 'function' ? at(t) : at, far);
  }
}
const g = 'window.__game', bite = (n, j, kind) => `() => { ${g}.run.safe = 0; ${g}.bite(${n}, ${j}, null, '${kind}'); }`;
const grow = (k) => `() => { const g = ${g}; g.run.segs += ${k}; g.buildFish(g.run.segs); g.run.longest = Math.max(g.run.longest, g.run.segs); }`;
const fresh = (segs, then = '') => `() => { window.S.fresh(${segs}); ${then} }`;
const healed = (n, kind) => `const g = ${g}; g.run.safe = 0; g.bite(${n}, g.run.segs, null, '${kind}'); window.S.sim(9); g.run.safe = 0;`;

await strip('bite', { setup: fresh(16), event: bite(1, 16, 'biter'), times: [-0.05, 0.05, 0.3, 0.7, 1.4, 2.4], at: (t) => (t < 0 ? 0 : 0) });
await strip('cut', { setup: fresh(16), event: bite(4, 12, 'cut'), times: [-0.05, 0.05, 0.3, 0.7, 1.4, 2.4], at: (t) => (t < 0 ? 4 : 0) });
await strip('shed', { setup: fresh(16), event: `() => { ${g}.run.safe = 0; ${g}.shed(); }`, times: [-0.05, 0.05, 0.4, 1.0, 2.0, 4.0], at: (t) => (t < 0 ? 3 : 'piece') });
await strip('grow1', { setup: fresh(16, healed(2, 'biter')), event: grow(1), times: [-0.05, 0.2, 0.45, 0.75, 1.1, 3.0], at: (t) => (t < 0 ? 0 : 1), far: 2 });
await strip('grow3', { setup: fresh(16, healed(4, 'cut')), event: grow(3), times: [-0.05, 0.25, 0.55, 0.9, 1.4, 3.0], at: (t) => (t < 0 ? 0 : 2), far: 2.4 });
await strip('tip', { setup: fresh(16, healed(2, 'biter')), event: grow(2), times: [-0.05, 0.25, 0.55, 0.9, 1.3, 3.0], at: (t) => (t < 0 ? 0 : 1), far: 2 });
await strip('heal', { setup: fresh(16), event: bite(3, 13, 'biter'), times: [0.1, 1.5, 3, 4.5, 6, 8], far: 1.4 });
await strip('stump', { setup: `async () => { const m = await import('/game/tail.js'); m.TAIL.tip = 'stump'; window.S.fresh(16); }`, event: `() => { const g = ${g}; g.run.safe = 0; g.bite(2, g.run.segs, null, 'biter'); window.S.sim(8); g.run.safe = 0; g.run.segs += 4; g.buildFish(g.run.segs); g.run.longest = Math.max(g.run.longest, g.run.segs); }`, times: [-0.05, 0.05, 0.6, 1.4, 3.0, 9.0] });
if (!process.env.GAME_ROOT) await page.evaluate(() => import('/game/tail.js').then((m) => { m.TAIL.tip = 'regrow'; }));
// the marks, each 0.15 s after it, and the crushed end again at 0.6 s
for (const [mark, kind, j] of [['sting', 'sting', 8], ['torn', 'biter', 16], ['clean', 'cut', 14], ['crush', 'crush', 14]]) {
  await strip(`mark-${mark}`, { setup: fresh(16), event: bite(mark === 'sting' ? 1 : 2, j, kind), times: mark === 'crush' ? [0.15, 0.6] : [0.15, 2.5], at: mark === 'sting' ? 7 : 0, far: mark === 'sting' ? 2.6 : 1.3 });
}
// the calm sign: a hit, then the second and a half it cannot be hurt, and after; the old game blinks through it
await strip('calm', { setup: fresh(16), event: bite(1, 16, 'biter'), times: [0.2, 0.217, 0.233, 0.25, 0.9, 1.6], views: ['look'] });
await strip('blink', { setup: fresh(16), event: bite(1, 16, 'biter'), times: [0.2, 0.217, 0.233, 0.25, 0.9, 1.6], views: ['look'] });
await strip('snap', { setup: fresh(16), event: bite(1, 16, 'biter'), times: [-0.02, 0.02, 0.3], at: 0 });
await browser.close(); server.close();
