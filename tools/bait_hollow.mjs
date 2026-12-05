// Measure only (the full check of 5 Dec's note): a dash at biters chewing a shed tail that has sunk into a hollow of the bed can pass right over
// them, because the head is kept off the sand (rig.js: 0.7 m over the bed at least, and pitched up under 1.5 m) while the tail sinks to 0.25 m.
// Scripted as test_game's bait check does it (3 biters, a shed of a 16-segment fish, 2.6 s of swimming on, then a dash from 3.2 m off at the bait's
// height), on the 3rd band of the bold bed at `n` spots chosen by a fixed rule, in the generated world 11 and in the frozen world (130).
//   node tools/bait_hollow.mjs [n per world] [--band 2]    (a browser: under the lock)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const args = process.argv.slice(2), bi = args.indexOf('--band'), band = bi >= 0 ? +args[bi + 1] : 2, ai = args.indexOf('--aside'), aside = ai >= 0 ? +args[ai + 1] : 0; // --aside d: the control, the dash d metres to one side of the bait, parallel (the job "solid")
const n = +(args.filter((a, i) => /^\d+$/.test(a) && args[i - 1] !== '--band' && args[i - 1] !== '--aside')[0] || 50);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const all = [];
for (const world of ['11', 'frozen']) {
  const page = await (await browser.newContext({ viewport: { width: 640, height: 420 } })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript((w) => { window.__noNursery = true; if (w === 'frozen') window.__world = 'frozen'; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }, world);
  await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  const rows = await page.evaluate(({ n, world, band, aside }) => {
    window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    g.startRun(world === 'frozen' ? 130 : +world); g.sim(0.3, none()); g.run.segs = 16; g.buildFish(16); g.enterFloor(band, false); g.sim(1.6, none());
    const W = g.world, out = []; let seed = 1;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    let tries = 0;
    while (out.length < n && tries < n * 6) { tries++;
      const x = W.spawn.x + (rnd() - 0.5) * 80, z = W.spawn.z + (rnd() - 0.5) * 80, yaw = rnd() * Math.PI * 2;
      if (W.rift && W.rift.in(x, z) > -6) continue;
      if (W.solids.some((s) => !s.off && Math.hypot(W.wrap(s.x - x), W.wrap(s.z - z)) < s.r + 7)) continue;
      // a fresh dive's foes each time (the hooks and anglers out of the way, three biters kept)
      g.run.segs = 16; g.buildFish(16); g.enterFloor(band, false); g.sim(0.2, none()); for (const h of g.foes.hooks) h.y0 += 500;
      const bs = g.foes.biters.filter((b) => !b.grade.stunOnly).slice(0, 3); for (const o of g.foes.biters) if (!bs.includes(o)) { o.alive = false; o.mesh.visible = false; } for (const o of g.foes.anglers) { o.alive = false; o.group.visible = false; }
      if (bs.length < 3) { out.push({ skip: 'biters' }); continue; }
      put(x, W.height(x, z) + 3, z, yaw); g.sim(0.3, none()); g.run.safe = 0; const J = g.rig.joints, tail = J[J.length - 1].clone();
      bs.forEach((b, i) => { b.alive = true; b.mesh.visible = true; b.pos.copy(tail); b.pos.x += 7 + i; b.cool = 9; b.state = 'roam'; b.t = 9; });
      const caught = g.run.caught; g.shed(); const swim = { ...none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } };
      for (let i = 0; i < 26; i++) g.sim(0.1, swim);
      const bait = g.foes.pieces.find((p) => p.kind === 'decoy' && !p.dead); if (!bait) { out.push({ skip: 'bait' }); continue; }
      const chewing = bs.filter((b) => b.alive && (b.state === 'chew' || b.state === 'decoy') && b.pos.distanceTo(bait.pos) < 1.6);
      const bed = W.height(bait.pos.x, bait.pos.z); let ring = 0; for (let a = 0; a < 8; a++) ring += W.height(bait.pos.x + Math.sin(a * 0.785) * 4, bait.pos.z + Math.cos(a * 0.785) * 4) / 8;
      // the dash, as test_game: from 3.2 m off at the bait's height, straight at it (here from the side the fish swam from)
      const ay = yaw + Math.PI, sx = bait.pos.x + Math.sin(ay) * 3.2 + Math.cos(ay) * aside, sz = bait.pos.z + Math.cos(ay) * 3.2 - Math.sin(ay) * aside; put(sx, bait.pos.y, sz, yaw); g.run.safe = 0;
      const startY = g.rig.pos.y; let over = Infinity, near = Infinity; const tgt = chewing.map((b) => b.pos.clone()), each = tgt.map(() => Infinity); // each: how near the snout came to each across
      const step = (dt, inp) => { g.sim(dt, inp); const s = g.rig.snout; tgt.forEach((p, i) => { const h = Math.hypot(s.x - p.x, s.z - p.z); each[i] = Math.min(each[i], h); if (h < near) { near = h; over = s.y - p.y; } }); };
      step(1 / 60, { ...swim, dashNow: true }); for (let t = 0; t < 0.3; t += 1 / 60) step(1 / 60, swim); g.sim(0.9, none());
      const dead = chewing.filter((b) => !b.alive).length, wide = chewing.filter((b, i) => each[i] > 0.85).length, wideDead = chewing.filter((b, i) => each[i] > 0.85 && !b.alive).length; // (the control: biters the dash passed more than 0.85 m off across)
      out.push({ x: +x.toFixed(1), z: +z.toFixed(1), chewing: chewing.length, dead, gained: g.run.caught - caught, baitOver: +(bait.pos.y - bed).toFixed(2), hollow: +(ring - bed).toFixed(2), lift: +(startY - bait.pos.y).toFixed(2), near: +near.toFixed(2), over: +over.toFixed(2), wide, wideDead, states: chewing.map((b) => b.state === 'dead' ? 'x' : b.state).join('') });
    }
    return out;
  }, { n, world, band, aside });
  for (const r of rows) all.push({ world, ...r });
  const ok = rows.filter((r) => !r.skip && r.chewing > 0), miss = ok.filter((r) => r.dead === 0), part = ok.filter((r) => r.dead > 0 && r.dead < r.chewing);
  console.log(`world ${world}, band ${band + 1}: ${rows.length} cases, ${ok.length} with biters chewing at the dash; all of them broken in ${ok.length - miss.length - part.length}, some in ${part.length}, none (passed over or by) in ${miss.length}`);
  console.log(`  control: ${ok.reduce((a, r) => a + r.wide, 0)} chewing biters passed more than 0.85 m off across, ${ok.reduce((a, r) => a + r.wideDead, 0)} of them broken`);
  for (const r of miss) console.log('  miss', JSON.stringify(r));
  for (const r of part) console.log('  part', JSON.stringify(r));
  const sk = rows.filter((r) => r.skip); if (sk.length) console.log('  skipped', sk.length, JSON.stringify(sk.slice(0, 3)));
  await page.context().close();
}
fs.writeFileSync('/tmp/colstep-bait.json', JSON.stringify(all));
await browser.close(); server.close();
