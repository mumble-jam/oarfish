// How often the coiled ancestor (band 2's landmark, game/landmarks.js) stands between the camera and the fish while the fish swims round him under
// his dome (the job "dome", 4 Dec: the fish's ceiling rises over him, world.ceilingAt), and whether the fish gets up to his head and the shell on it.
//   node tools/colossus_view.mjs [--worlds 12] [--check 5] [--json file] [--cams point,look]   (under the lock, as every browser run; GAME_ROOT=<checkout>
//   for another copy: without the dome, the fish stops at the band's ceiling)
// For each world (1 .. worlds-1 and 4242), on band 2, a fish of 26 segments with nothing hunting it swims in each camera: a spiral up round the tower
// (two turns, from 3 m over his plinth to his head's height, 12.5 m out), a circle at his head's height (11 m out), up to the shell on his head
// ('colossus-top') and takes it, and rests 4 s beside the head. Every 0.1 s with the head within the dome's flat top (horizontally), rays go from
// the camera to the head and 10 points along the body; a frame is BLOCKED when the colossus (as drawn) lies on the ray to the head or on more than a
// third of the rays to the body. Also: the highest the fish got, the spiral's and the circle's points reached, the shell taken.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const WORLDS = +opt('--worlds', 12), BOUND = opt('--check', null), JSON_OUT = opt('--json', null), CAMS = opt('--cams', 'point,look').split(',');
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
let errors = 0;
page.on('pageerror', (e) => { errors++; console.log('[pageerror]', e.message); });
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} });
if (process.env.OARFISH_WORLD) await page.addInitScript((m) => { window.__world = m; }, process.env.OARFISH_WORLD); // (freeze: OARFISH_WORLD=frozen runs it on the frozen world, world/frozen.js; otherwise the generated world of the seed it asks for)
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await page.evaluate(() => { window.__hold = true; });


const seeds = [...Array.from({ length: Math.max(0, WORLDS - 1) }, (_, i) => i + 1), 4242];
const t0 = Date.now(), rows = [];
for (const [wi, seed] of seeds.entries()) {
  const r = await page.evaluate(async ({ seed, wi, CAMS }) => {
    const g = window.__game, THREE = g.THREE;
    const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const setup = () => { g.startRun(seed); g.run.hush = 0; g.enterFloor(1, false); g.run.safe = 0;
      for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) b.alive = false;
      for (const h of g.foes.hooks || []) h.y0 += 500;
      g.run.segs = 26; g.run.debt.whole = 26; g.run.longest = 26; g.buildFish(26); g.cam.zoom = 1; g.sim(0.05, none()); };
    setup();
    const W = g.world, L = W.landmark, T = W.size; if (!L || L.kind !== 'ancestor' || !L.made) return { seed, none: true };
    const piece = L.made.pieces.find((p) => p.geo.userData.piece === 'coiledancestor'), it = piece.items[0];
    const src = piece.geo.index ? piece.geo.toNonIndexed() : piece.geo, P = src.attributes.position, mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    const world = new THREE.Matrix4().compose(new THREE.Vector3(it.x, it.y, it.z), it.q, it.s), cells = new Map(), v = new THREE.Vector3(), cs = 5;
    for (let t = 0; t < P.count; t += 3) { let cx = 0, cy = 0, cz = 0; const tri = []; for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, t + k).applyMatrix4(world); tri.push(v.x, v.y, v.z); cx += v.x; cy += v.y; cz += v.z; }
      const key = `${Math.floor(cx / 3 / cs)},${Math.floor(cy / 3 / cs)},${Math.floor(cz / 3 / cs)}`; (cells.get(key) || cells.set(key, []).get(key)).push(...tri); }
    const group = new THREE.Group(); for (const a of cells.values()) { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); gg.computeBoundingSphere(); gg.computeBoundingBox(); group.add(new THREE.Mesh(gg, mat)); } group.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), dirV = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
    const blockedTo = (cam, p) => { const ox = T * Math.round((cam.x - L.x) / T), oz = T * Math.round((cam.z - L.z) / T); from.set(cam.x - ox, cam.y, cam.z - oz); to.set(p.x - ox, p.y, p.z - oz);
      dirV.subVectors(to, from); const d = dirV.length(); if (d < 0.05) return false; dirV.multiplyScalar(1 / d); ray.set(from, dirV); ray.near = 0; ray.far = d - 0.35; return ray.intersectObject(group, true).length > 0; };
    const local = (x, z) => ({ dx: W.wrap(x - L.x), dz: W.wrap(z - L.z) });
    const D = L.dome || { flat: 17, peak: W.ceiling }, top = L.top || { x: L.head.x, y: L.head.y + 1.5, z: L.head.z }, ceil = (x, z) => (W.ceilingAt ? W.ceilingAt(x, z) : W.ceiling);
    const ha = Math.atan2(L.head.x - L.x, L.head.z - L.z), at = (r, a, y) => [L.x + Math.sin(a) * r, y, L.z + Math.cos(a) * r];
    const y0 = L.y + 3, y1 = L.head.y;
    const paths = {
      spiral: { start: at(12.5, ha + 0.5, y0), pts: Array.from({ length: 33 }, (_, i) => at(12.5, ha + 0.5 + (i / 32) * Math.PI * 4, y0 + (y1 - y0) * (i / 32))) },
      circle: { start: at(11, ha + 1, y1), pts: Array.from({ length: 17 }, (_, i) => at(11, ha + 1 + (i / 16) * Math.PI * 2 * 1.02, y1)) },
      shell: { start: at(9, ha + 0.8, y1), pts: [at(6, ha + 0.4, top.y + 0.5), [top.x, top.y + 0.4, top.z]] },
    };
    const out = { seed, x: L.x, z: L.z, y: +L.y.toFixed(2), head: +L.head.y.toFixed(2), top: +top.y.toFixed(2), peak: D.peak, cams: {} };
    const V3 = THREE.Vector3, pts = (n) => { const J = g.rig.joints, list = [g.rig.snout ? new V3().copy(g.rig.snout) : J[0].clone()]; for (let i = 1; i <= n; i++) list.push(J[Math.min(J.length - 1, Math.round((i / n) * (J.length - 1)))].clone()); return list; };
    for (const camMode of CAMS) {
      setup(); g.setMode(camMode, true); g.cam.ease = null;
      const plateYaw = (wi * 1.6) % (Math.PI * 2), c = { frames: 0, blocked: 0, head: 0, body: 0, by: {}, dist: [], high: 0 };
      const keepYaw = (dt) => { if (camMode === 'look') { const f = g.rig.forward, want = Math.atan2(-f.x, -f.z); g.cam.yaw += Math.atan2(Math.sin(want - g.cam.yaw), Math.cos(want - g.cam.yaw)) * (1 - Math.exp(-2.2 * dt)); g.cam.pitch = 0.34; } else { g.cam.yaw = plateYaw; g.cam.pitch = 0.56; } };
      const sample = (name) => { const h = g.rig.snout || g.rig.joints[0], { dx, dz } = local(h.x, h.z); c.high = Math.max(c.high, g.rig.pos.y); if (Math.hypot(dx, dz) > D.flat) return;
        const cam = g.camera.position, list = pts(10), head = blockedTo(cam, list[0]); let n = 0; for (let i = 1; i < list.length; i++) if (blockedTo(cam, list[i])) n++;
        const blk = head || n > (list.length - 1) / 3; const s = (c.by[name] ||= { frames: 0, blocked: 0 }); s.frames++; c.frames++; if (blk) { s.blocked++; c.blocked++; } if (head) c.head++; if (n > (list.length - 1) / 3) c.body++;
        if (c.frames % 10 === 0) c.dist.push(+cam.distanceTo(h).toFixed(1)); };
      const put = (p, yaw) => { g.rig.reset(new V3(p[0], Math.min(p[1], ceil(p[0], p[2])), p[2]), yaw); keepYaw(1); g.snap(); g.cam.ease = null; };
      const swim = (name, P, secs = 70) => { let i = 0, ti = 0; for (let t = 0; t < secs && i < P.pts.length; t += 0.1) { if ((ti += 0.1) > 8 && !(name === 'shell' && i === P.pts.length - 1)) { i++; ti = 0; c.skipped = (c.skipped || 0) + 1; continue; } /* (a point circled for 8 s, the fish turning round it, is passed) */ g.run.safe = 0; const [x, y, z] = P.pts[i], dx = W.wrap(x - g.rig.pos.x), dy = y - g.rig.pos.y, dz = W.wrap(z - g.rig.pos.z), d = Math.hypot(dx, dz);
          const last = name === 'shell' && i === P.pts.length - 1; if (last ? (g.field.items.find((q) => q.spot === 'colossus-top')?.taken || d < 0.5) : (Math.hypot(d, dy) < 2.4 || (d < 2.4 && dy > 0 && g.rig.pos.y >= ceil(g.rig.pos.x, g.rig.pos.z) - 0.05))) { i++; ti = 0; continue; } keepYaw(0.1); g.sim(0.1, { ...none(), dir: { x: dx / (d || 1), y: 0, z: dz / (d || 1) }, vertical: Math.max(-1, Math.min(1, dy * 1.2)), gentle: name === 'shell' && d < 4 }); sample(name); } return i; };
      for (const name of ['spiral', 'circle', 'shell']) { const Pp = paths[name], s0 = Pp.pts[0]; put(Pp.start, Math.atan2(W.wrap(s0[0] - Pp.start[0]), W.wrap(s0[2] - Pp.start[2]))); const got = swim(name, Pp); (c.reached ||= {})[name] = `${got}/${Pp.pts.length}`; }
      const shell = g.field.items.find((i) => i.spot === 'colossus-top'); c.shell = shell ? (shell.taken ? 'taken' : 'there') : 'none';
      for (let t = 0; t < 4; t += 0.1) { g.run.safe = 0; keepYaw(0.1); g.sim(0.1, none()); sample('rest'); }
      c.dist = c.dist.length ? [Math.min(...c.dist), c.dist.sort((p, q) => p - q)[c.dist.length >> 1], Math.max(...c.dist)] : null; c.high = +c.high.toFixed(2);
      out.cams[camMode] = c;
    }
    g.setMode('point', true); group.children.forEach((m) => m.geometry.dispose()); mat.dispose();
    return out;
  }, { seed, wi, CAMS });
  rows.push(r);
  console.log(JSON.stringify({ seed, ...(r.none ? { none: true } : { y: r.y, head: r.head, top: r.top, peak: r.peak, ...Object.fromEntries(Object.entries(r.cams).map(([k, c]) => [k, `${c.blocked}/${c.frames} head ${c.head} body ${c.body} high ${c.high} shell ${c.shell} skipped ${c.skipped || 0} dist ${c.dist} reached ${JSON.stringify(c.reached)}`])) }) }));
}
let fails = 0;
for (const cam of CAMS) {
  const all = rows.filter((r) => !r.none).map((r) => r.cams[cam]), F = all.reduce((s, c) => s + c.frames, 0), B = all.reduce((s, c) => s + c.blocked, 0), share = F ? (100 * B) / F : 0;
  const by = {}; for (const c of all) for (const [k, s] of Object.entries(c.by)) { by[k] ||= { frames: 0, blocked: 0 }; by[k].frames += s.frames; by[k].blocked += s.blocked; }
  const taken = all.filter((c) => c.shell === 'taken').length, highs = rows.filter((r) => !r.none).map((r) => +(r.cams[cam].high - r.head).toFixed(2));
  console.log(`${cam}: ${B} of ${F} frames round him blocked = ${share.toFixed(1)}% (${Object.entries(by).map(([k, s]) => `${k} ${s.blocked}/${s.frames}`).join(', ')}); the shell taken in ${taken} of ${all.length}; the highest the fish got, against his head: ${Math.min(...highs)} to ${Math.max(...highs)} m`);
  if (BOUND !== null) { const ok = share < +BOUND && F > 300; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${cam} camera: under ${BOUND}% of frames round the coiled ancestor blocked by him (${share.toFixed(1)}% of ${F})`);
    const ok2 = taken === all.length && Math.min(...highs) > 0; if (!ok2) fails++; console.log(`${ok2 ? 'PASS' : 'FAIL'}  ${cam} camera: the fish gets above his head and takes the shell on it in every world (${taken} of ${all.length})`); }
}
const none = rows.filter((r) => r.none).length; if (none) { fails++; console.log(`FAIL  ${none} worlds with no coiled ancestor`); }
if (errors) { fails++; console.log(`FAIL  ${errors} page errors`); }
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(rows, null, 1));
console.log(fails ? `${fails} failed` : 'done', `in ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
