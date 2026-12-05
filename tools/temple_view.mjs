// How often the domed temple (band 1's landmark, game/landmarks.js) stands between the camera and the fish while the fish is inside it.
//   node tools/temple_view.mjs [--worlds 20] [--check 5] [--json file] [--cams point,look]   (under the lock, as every browser run; GAME_ROOT=<checkout> for another copy)
// For each world (1 .. worlds-1 and 4242), on band 1, a fish of 26 segments with nothing hunting it swims a set of paths in the temple, in each
// camera: in through the breach (from outside, along the break's line, to the middle), round the inside (a circle at 0.72 of the clear radius),
// across the middle (a chord, off the dais), and resting (let be for 4 s at three spots). The plate camera ('point') keeps a yaw of its own a world
// (as a player's plate is left where it was turned: 0.0, 1.6, 3.2, 4.8 rad and so on, by world); the adventure camera ('look') is kept behind the
// fish (its yaw eased to the heading, as a player with the mouse keeps it), at its own tilt. Every 0.1 s of the dive, with the head inside the ring
// of columns (horizontally within the ring's radius of the temple's middle), rays go from the camera to the head and to 10 points along the body;
// a frame is BLOCKED when the temple's structure (as drawn in the band: the dome's shell, the drum, the band, the ring of columns) lies on the ray to
// the head, or on more than a third of the rays to the body. What stands inside (the seats, the dais and its coil, the chunks of dome on the floor)
// is counted apart ('besides'), a frame it alone hides. No picture is needed for the number. --why: where the blocking stone was hit.
// --check n: print PASS / FAIL against n % blocked for each camera.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const WHY = args.includes('--why'), WORLDS = +opt('--worlds', 20), BOUND = opt('--check', null), JSON_OUT = opt('--json', null), CAMS = opt('--cams', 'point,look').split(',');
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
  const r = await page.evaluate(async ({ seed, wi, CAMS, WHY }) => {
    const g = window.__game, THREE = g.THREE, LM = await import('/game/landmarks.js');
    const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const setup = () => { g.startRun(seed); g.run.hush = 0; g.enterFloor(0, false); g.run.safe = 0;
      for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) b.alive = false;
      for (const h of g.foes.hooks || []) h.y0 += 500;
      g.run.segs = 26; g.run.debt.whole = 26; g.run.longest = 26; g.buildFish(26); g.cam.zoom = 1; g.sim(0.05, none()); };
    setup();
    const W = g.world, L = W.landmark, T = W.size; if (!L || L.kind !== 'temple' || !L.made) return { seed, none: true };
    const K = LM.LANDMARKS.temple.K, M = LM.model('temple'), ring = K.ring, rIn = ring - K.colR - 0.6;
    // the temple as drawn, cut into chunks (each with its own bounding sphere) so a ray tests only the chunks it passes near
    const piece = L.made.pieces.find((p) => p.geo.userData.piece === 'domedtemple'), it = piece.items[0];
    const src = piece.geo.index ? piece.geo.toNonIndexed() : piece.geo, P = src.attributes.position, mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    // each triangle is the STRUCTURE (the columns' ring, the band, the drum and the dome's shell: what the count is of) or what stands inside (the seats,
    // the dais and its carved coil, the chunks of the dome fallen on the floor) and the podium: told apart by where it lies in the model's own frame
    const world = new THREE.Matrix4().compose(new THREE.Vector3(it.x, it.y, it.z), it.q, it.s), cells = { s: new Map(), o: new Map() }, v = new THREE.Vector3(), cs = 6, D = K.dome;
    const structure = (x, y, z) => { const rho = Math.hypot(x, z); if (y < M.floorY - 0.05) return false; if (rho >= ring - K.colR * 1.8) return true; return y >= M.baseY - 0.05 && Math.hypot(rho, (y - M.baseY) / D.squash) >= D.r - D.thick - 0.6; };
    for (let t = 0; t < P.count; t += 3) { let cx = 0, cy = 0, cz = 0, lx = 0, ly = 0, lz = 0; const tri = [];
      for (let k = 0; k < 3; k++) { v.fromBufferAttribute(P, t + k); lx += v.x / 3; ly += v.y / 3; lz += v.z / 3; v.applyMatrix4(world); tri.push(v.x, v.y, v.z); cx += v.x; cy += v.y; cz += v.z; }
      const key = `${Math.floor(cx / 3 / cs)},${Math.floor(cy / 3 / cs)},${Math.floor(cz / 3 / cs)}`, C = structure(lx, ly, lz) ? cells.s : cells.o; (C.get(key) || C.set(key, []).get(key)).push(...tri); }
    const meshes = (C) => [...C.values()].map((a) => { const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(a, 3)); gg.computeBoundingSphere(); gg.computeBoundingBox(); const m = new THREE.Mesh(gg, mat); m.updateMatrixWorld(true); return m; });
    const ms = meshes(cells.s), mo = meshes(cells.o), chunks = [...ms, ...mo], group = new THREE.Group(), inner = new THREE.Group(); group.add(...ms); inner.add(...mo); group.updateMatrixWorld(true); inner.updateMatrixWorld(true);
    const ray = new THREE.Raycaster(), dirV = new THREE.Vector3(), from = new THREE.Vector3(), to = new THREE.Vector3();
    // is the stone between the camera and the point p? (the temple brought to the copy of the band the camera is in, as the band draws it there)
    const blockedTo = (cam, p, G = group) => { const ox = T * Math.round((cam.x - L.x) / T), oz = T * Math.round((cam.z - L.z) / T); from.set(cam.x - ox, cam.y, cam.z - oz); to.set(p.x - ox, p.y, p.z - oz);
      dirV.subVectors(to, from); const d = dirV.length(); if (d < 0.05) return false; dirV.multiplyScalar(1 / d); ray.set(from, dirV); ray.near = 0; ray.far = d - 0.35; const hit = ray.intersectObject(G, true); if (hit.length && WHY) { const p = hit[0].point, rho = Math.hypot(p.x - L.x, p.z - L.z); (window.__why ||= []).push([Math.round(rho), Math.round(p.y - L.floorY)]); } return hit.length > 0; };
    const local = (x, z) => ({ dx: W.wrap(x - L.x), dz: W.wrap(z - L.z) });
    const at = (r, a, y) => [L.x + Math.sin(a) * r, y, L.z + Math.cos(a) * r];
    const b = L.breach, bAz = Math.atan2(b.nx, b.nz), tierTop = Math.max(...K.tiers.map((t) => t[2])), top = W.ceiling - 2.2;
    const yIn = Math.min(Math.max(b.y + 1.5, L.floorY + tierTop + 2), top), yLow = Math.min(L.floorY + tierTop + 1.6, top), yMid = Math.min(L.floorY + tierTop + 3, top);
    const paths = {
      breach: { start: at(ring * 2.0, bAz, yIn), pts: [...[1.6, 1.3, 1.1, 0.95, 0.8, 0.6, 0.4].map((k) => at(ring * k, bAz, yIn)), at(ring * 0.15, bAz, yMid)] },
      round: { start: at(rIn * 0.72, bAz + 0.4, yMid), pts: Array.from({ length: 17 }, (_, i) => at(rIn * 0.72, bAz + 0.4 + (i / 16) * Math.PI * 2 * 1.02, yMid)) },
      across: { start: at(rIn * 0.85, bAz + 1.9, yLow), pts: [0.6, 0.3, 0, -0.3, -0.6, -0.85].map((k) => { const a = bAz + 1.9, ox = Math.cos(a) * rIn * 0.25, oz = -Math.sin(a) * rIn * 0.25; return [L.x + Math.sin(a) * rIn * k + ox, yLow, L.z + Math.cos(a) * rIn * k + oz]; }) },
      rest: { rests: [[rIn * 0.3, bAz + 2.6, yLow], [rIn * 0.6, bAz - 1.2, yMid], [rIn * 0.85, bAz + 3.6, yLow]] },
    };
    const out = { seed, x: L.x, z: L.z, y: +L.y.toFixed(2), ring, rIn: +rIn.toFixed(2), floorY: +L.floorY.toFixed(2), baseY: +L.baseY.toFixed(2), cams: {} };
    const V3 = THREE.Vector3, pts = (n) => { const J = g.rig.joints, list = [g.rig.snout ? new V3().copy(g.rig.snout) : J[0].clone()]; for (let i = 1; i <= n; i++) list.push(J[Math.min(J.length - 1, Math.round((i / n) * (J.length - 1)))].clone()); return list; };
    for (const camMode of CAMS) {
      g.setMode(camMode, true); g.cam.ease = null;
      const plateYaw = (wi * 1.6) % (Math.PI * 2), c = { frames: 0, blocked: 0, head: 0, body: 0, by: {}, camIn: 0, dist: [], inner: 0 };
      const keepYaw = (dt) => { if (camMode === 'look') { const f = g.rig.forward, want = Math.atan2(-f.x, -f.z); g.cam.yaw += Math.atan2(Math.sin(want - g.cam.yaw), Math.cos(want - g.cam.yaw)) * (1 - Math.exp(-2.2 * dt)); g.cam.pitch = 0.34; } else { g.cam.yaw = plateYaw; g.cam.pitch = 0.56; } };
      const sample = (name) => { const h = g.rig.snout || g.rig.joints[0], { dx, dz } = local(h.x, h.z); if (Math.hypot(dx, dz) > ring) return;
        const cam = g.camera.position, list = pts(10), head = blockedTo(cam, list[0]); let n = 0; for (let i = 1; i < list.length; i++) if (blockedTo(cam, list[i])) n++;
        const blk = head || n > (list.length - 1) / 3;
        if (!blk) { let k = blockedTo(cam, list[0], inner) ? 99 : 0; for (let i = 1; i < list.length && k < 99; i++) if (blockedTo(cam, list[i], inner)) k++; if (k > (list.length - 1) / 3) c.inner++; } // (and, apart: frames the seats, the dais's coil or a fallen chunk hide it)
        if (WHY && blk && name === 'rest') { const cl0 = local(cam.x, cam.z), hl = local(h.x, h.z), tl = local(list.at(-1).x, list.at(-1).z); (window.__rw ||= []).push([+Math.hypot(hl.dx, hl.dz).toFixed(1), +Math.hypot(tl.dx, tl.dz).toFixed(1), +Math.hypot(cl0.dx, cl0.dz).toFixed(1), +(cam.y - L.floorY).toFixed(1), +(h.y - L.floorY).toFixed(1)]); }
        const s = (c.by[name] ||= { frames: 0, blocked: 0 }); s.frames++; c.frames++; if (blk) { s.blocked++; c.blocked++; } if (head) c.head++; if (n > (list.length - 1) / 3) c.body++;
        const cl = local(cam.x, cam.z); if (Math.hypot(cl.dx, cl.dz) < rIn) c.camIn++; if (c.frames % 10 === 0) c.dist.push(+cam.distanceTo(h).toFixed(1)); };
      const put = (p, yaw) => { g.rig.reset(new V3(...p), yaw); keepYaw(1); g.snap(); g.cam.ease = null; };
      const swim = (name, P, secs = 60) => { let i = 0; for (let t = 0; t < secs && i < P.pts.length; t += 0.1) { g.run.safe = 0; const [x, y, z] = P.pts[i], dx = W.wrap(x - g.rig.pos.x), dy = y - g.rig.pos.y, dz = W.wrap(z - g.rig.pos.z), d = Math.hypot(dx, dz);
          if (Math.hypot(d, dy) < 1.6) { i++; continue; } keepYaw(0.1); g.sim(0.1, { ...none(), dir: { x: dx / (d || 1), y: 0, z: dz / (d || 1) }, vertical: Math.max(-1, Math.min(1, dy * 1.2)) }); sample(name); } return i; };
      for (const name of ['breach', 'round', 'across']) { const P = paths[name], s = P.pts[0]; put(P.start, Math.atan2(W.wrap(s[0] - P.start[0]), W.wrap(s[2] - P.start[2]))); const got = swim(name, P); (c.reached ||= {})[name] = `${got}/${P.pts.length}`; }
      for (const [k, [rr, a, y]] of paths.rest.rests.entries()) { put(at(rr, a, y), a + Math.PI / 2 + Math.PI * (k % 2)); /* (turned along the circle, so the body put down behind the head lies inside the ring) */ for (let t = 0; t < 4; t += 0.1) { g.run.safe = 0; keepYaw(0.1); g.sim(0.1, none()); sample('rest'); } }
      c.dist = c.dist.length ? [Math.min(...c.dist), c.dist.sort((p, q) => p - q)[c.dist.length >> 1], Math.max(...c.dist)] : null;
      out.cams[camMode] = c;
    }
    g.setMode('point', true); chunks.forEach((m) => m.geometry.dispose()); mat.dispose();
  if (WHY) { const h = {}; for (const [r, y] of window.__why || []) { const k = `r${Math.floor(r / 3) * 3} y${Math.floor(y / 2) * 2}`; h[k] = (h[k] || 0) + 1; } out.why = Object.entries(h).sort((a, b) => b[1] - a[1]).slice(0, 14); window.__why = []; out.rw = (window.__rw || []).filter((_, i) => i % 6 === 0); window.__rw = []; }
    return out;
  }, { seed, wi, CAMS, WHY });
  rows.push(r); if (WHY) console.log('why', JSON.stringify(r.why), 'rest blocked [head rho, tail rho, cam rho, cam y, head y]', JSON.stringify(r.rw));
  console.log(JSON.stringify({ seed, ...(r.none ? { none: true } : { ring: r.ring, rIn: r.rIn, floorY: r.floorY, baseY: r.baseY, ...Object.fromEntries(Object.entries(r.cams).map(([k, c]) => [k, `${c.blocked}/${c.frames} head ${c.head} body ${c.body} camIn ${c.camIn} dist ${c.dist} reached ${JSON.stringify(c.reached)}`])) }) }), `${Math.round((Date.now() - t0) / 1000)} s`);
}
let fails = 0;
for (const cam of CAMS) {
  const all = rows.filter((r) => !r.none).map((r) => r.cams[cam]), F = all.reduce((s, c) => s + c.frames, 0), B = all.reduce((s, c) => s + c.blocked, 0), share = F ? (100 * B) / F : 0;
  const by = {}; for (const c of all) for (const [k, s] of Object.entries(c.by)) { by[k] ||= { frames: 0, blocked: 0 }; by[k].frames += s.frames; by[k].blocked += s.blocked; }
  console.log(`${cam}: ${B} of ${F} frames inside blocked = ${share.toFixed(1)}%  (besides: hidden by what stands inside, the seats, the coil, the chunks, ${all.reduce((s, c) => s + c.inner, 0)} = ${(100 * all.reduce((s, c) => s + c.inner, 0) / (F || 1)).toFixed(1)}%; head ${all.reduce((s, c) => s + c.head, 0)}, body ${all.reduce((s, c) => s + c.body, 0)}, camera inside the ring ${all.reduce((s, c) => s + c.camIn, 0)})  by path: ${Object.entries(by).map(([k, s]) => `${k} ${s.blocked}/${s.frames} ${(100 * s.blocked / (s.frames || 1)).toFixed(1)}%`).join(', ')}`);
  if (BOUND !== null) { const ok = share < +BOUND && F > 500; if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${cam} camera: under ${BOUND}% of frames inside the temple blocked by its stone (${share.toFixed(1)}% of ${F})`); }
}
const none = rows.filter((r) => r.none).length; if (none) { fails++; console.log(`FAIL  ${none} worlds with no temple`); }
if (errors) { fails++; console.log(`FAIL  ${errors} page errors`); }
if (JSON_OUT) fs.writeFileSync(JSON_OUT, JSON.stringify(rows, null, 1));
console.log(fails ? `${fails} failed` : 'done', `in ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close(); server.close(); process.exit(fails ? 1 : 0);
