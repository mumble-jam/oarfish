// Is a band drawn the same in its next copy as in its home copy? (qa10, 1 Dec; the shoal over the 1st band's closed rift hid there: the band is a
// torus, and every still and check came from the start's own copy.) For each band, a fresh browser: the fish put at a spot P (a grid over the band
// and the named places), then at P + one band along x, then back at P, then at P + one band along z, then back at P; each time stepped 0.5 s and
// everything drawn within 30 m of the head listed RELATIVE TO THE HEAD (every visible mesh, line, point set; every instance of an instanced mesh;
// the rings' looks' uniforms; the water light's lamps; the rift's uniforms). The two home lists give what moves by itself (its tolerance); a thing
// drawn at home and not in the next copy at the same place (or drawn elsewhere, or only there) is a fault of wrapping. One JSON line a spot that
// differs; a summary by thing. Under the lock, as every browser run.
// It exits 1 only for a FAULT: a thing drawn steadily at the same place (in all three home lists, or in both next copies) that the other copy
// has nowhere near or a band's size away. What moves, comes or goes between the lists is printed and not counted (since 5 Dec, job an2: it
// counted those too and so always exited 1); things parked at a copy's origin corner (unused instances, a sprite at its group's origin, the player's own fish's root) and the rings'
// looks (they fade, one frame a spot) are left out of the count.
//   node tools/copy_probe.mjs [--bands 0,1,2,3,4] [--grid 34] [--only anchors] [--shots name] [--wl] [--contact] [--dark]
//   GAME_ROOT=<another checkout> reads the game there.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const A = process.argv.slice(2), has = (k) => A.includes(k), val = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const BANDS = val('--bands', '0,1,2,3,4').split(',').map(Number), GRID = +val('--grid', 34), ONLY = val('--only', null), SHOTS = val('--shots', null);
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const OUT = path.resolve(import.meta.dirname, '../out/copy'); fs.mkdirSync(OUT, { recursive: true });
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
const LAUNCH = { executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] };

function inPage() {
  const g = window.__game, THREE = g.THREE; window.__hold = true;
  const none = () => ({ dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  const R = 30, v = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const label = (o) => { const n = []; for (let p = o; p && p !== g.scene && n.length < 6; p = p.parent) n.push(p.name || (p === o ? (o.isInstancedMesh ? 'inst' : o.type) : '·'));
    const m = Array.isArray(o.material) ? o.material[0] : o.material, c = m?.color ? m.color.getHexString() : (m?.uniforms ? 'shader' : '-');
    return `${n.join('<')} [${m?.type || '?'} ${c} v${o.geometry?.attributes?.position?.count ?? 0}${m?.name ? ' ' + m.name : ''}]`; };
  const shown = (o) => { for (let p = o; p; p = p.parent) { if (!p.visible) return false; if (p === g.scene) return true; } return false; };
  window.CP = {
    none,
    // what is drawn within R of the head, relative to it: { key: { what, at: [[dx, dy, dz], …] } }
    list() {
      const h = g.rig.joints[0], out = {}; g.scene.updateMatrixWorld(true);
      const put = (key, what, x, y, z, rad = 0, far = R + 3) => { { const T = g.world.size, cx = x - T * Math.round(x / T), cz = z - T * Math.round(z / T); if (Math.abs(cx) < 0.3 && Math.abs(cz) < 0.3) return; } /* parked at a copy's origin corner (an unused instance, a sprite or prompt at its group's origin, the player's own skinned fish's root): not placed in the band */ const dx = x - h.x, dy = y - h.y, dz = z - h.z; if (Math.hypot(dx, dz) - rad > far) return; (out[key] ||= { what, at: [] }).at.push([+dx.toFixed(2), +dy.toFixed(2), +dz.toFixed(2), +(Math.hypot(dx, dz) - rad).toFixed(2)]); };
      g.scene.traverse((o) => {
        if (!(o.isMesh || o.isLine || o.isPoints || o.isSprite) || !shown(o)) return;
        if (o.name === 'rings-motes' || o.name === 'rings-engraver') return; // (drawn from uniforms: below)
        if (!o.isInstancedMesh && o.geometry?.isInstancedBufferGeometry) return; // (placed in its shader from instance attributes, e.g. the currents' streaks round the camera, the shoal: the probe cannot read where; seal_probe covers the shoal)
        const geo = o.geometry; if (geo && !geo.boundingSphere) geo.computeBoundingSphere?.();
        const bs = geo?.boundingSphere, what = label(o);
        if (o.isInstancedMesh) { const a = o.instanceMatrix.array, n = Math.min(o.count, a.length / 16); for (let i = 0; i < n; i++) { m4.fromArray(a, i * 16).premultiply(o.matrixWorld); v.copy(bs?.center || v.set(0, 0, 0)).applyMatrix4(m4); const sc = Math.cbrt(Math.abs(m4.determinant())) || 1; put(what, what, v.x, v.y, v.z, (bs?.radius || 0) * sc); } return; }
        // (a geometry rewritten in place keeps the bounds it was first given: measure what is there now; and say when three.js would cull by stale bounds)
        if (!o.isSkinnedMesh && geo?.attributes?.position && !o.isSprite) { const pa = geo.attributes.position, n = Math.min(pa.count, geo.drawRange.count === Infinity ? pa.count : geo.drawRange.start + geo.drawRange.count);
          const box = new THREE.Box3(); for (let i = geo.drawRange.start; i < n; i++) box.expandByPoint(v.fromBufferAttribute(pa, i)); if (box.isEmpty()) return;
          const c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
          if (o.frustumCulled && bs && c.distanceTo(bs.center) > bs.radius * 0.5 + 1) put(`stale:${what}`, `STALE BOUNDS (culled by them): ${what}`, ...c.clone().applyMatrix4(o.matrixWorld).toArray(), 0, 700);
          c.applyMatrix4(o.matrixWorld); put(what, what, c.x, c.y, c.z, Math.min(r * o.matrixWorld.getMaxScaleOnAxis(), 400), 700); return; }
        if (o.isSkinnedMesh || !bs || !Number.isFinite(bs.radius)) { o.getWorldPosition(v); put(what, what, v.x, v.y, v.z, 0, 700); return; }
        v.copy(bs.center).applyMatrix4(o.matrixWorld); const sc = o.matrixWorld.getMaxScaleOnAxis(); put(what, what, v.x, v.y, v.z, Math.min(bs.radius * sc, 400), 700); }); // (single things kept as far as 700 m: one drawn a band away is found)
      // the rings' looks: the uniforms they draw from (one a ring), if a look other than 'today' is on
      const rl = g.rings; if (rl && rl.look !== 'today') { g.ringsFrame(0); const U = rl.debug.shared.uA.value; for (let i = 0; i < rl.debug.live; i++) put(`ringlook`, `ringlook:${rl.look}`, U[i].x, U[i].y, U[i].z, U[i].w); }
      // the water light's lamps (only when it is on) and the rift's uniforms
      const wl = g.wlight; if (wl?.on) { for (const l of wl.lamps.lit) put('lamps', `lamp:${l.kind}`, l.x, l.y, l.z, 0); const ra = wl.uniforms.uWlRiftA?.value, rb = wl.uniforms.uWlRiftB?.value; if (ra && rb?.w) put('wl-rift', 'wl-rift', ra.x, rb.z, ra.y, 0); }
      return out;
    },
    // the fish at (x, z), 4 m over the bed, facing +z, the camera behind; stepped `secs`; then the frame drawn (the rings' looks are fed by the draw)
    at(x, z, secs = 0.5) { const w = g.world, y = (w.drawn ? w.drawn(x, z) : w.height(x, z)) + 4; g.run.safe = 1e9; g.rig.reset(g.rig.pos.clone().set(x, y, z), 0);
      g.cam.ease = null; g.cam.yaw = Math.PI; g.cam.pitch = 0.45; g.cam.zoom = 1.1; g.snap(); g.sim(secs, none()); g.cam.yaw = Math.PI; g.cam.pitch = 0.45; g.snap(); g.sim(1 / 60, none()); g.snap(); g.ringsFrame(1 / 60); },
    shot() { g.renderer.render(g.scene, g.camera); return g.renderer.domElement.toDataURL('image/jpeg', 0.8); },
    // the spots to look at: a grid over the band, and the named places
    spots(grid, only) {
      const w = g.world, T = w.size, out = [], add = (name, x, z) => { if (Number.isFinite(x) && Number.isFinite(z)) out.push({ name, x: +x.toFixed(1), z: +z.toFixed(1) }); };
      if (only !== 'anchors') for (let i = 0; i * grid < T; i++) for (let j = 0; j * grid < T; j++) add(`grid ${i},${j}`, w.spawn.x - T / 2 + (i + 0.5) * grid, w.spawn.z - T / 2 + (j + 0.5) * grid);
      add('spawn', w.spawn.x, w.spawn.z);
      if (w.rift) add('rift', w.rift.x + w.rift.nx * -8, w.rift.z + w.rift.nz * -8);
      if (w.keeperGround) add('keeper ground', w.keeperGround.x, w.keeperGround.z);
      const gd = g.guard; if (gd) { const p = gd.debug?.root?.getWorldPosition?.(new THREE.Vector3()) || gd.pos; if (p && (p.x || p.z)) add(`guard ${gd.kind}`, p.x, p.z); }
      if (w.landmark) add(`landmark ${w.landmark.kind || ''}`, w.landmark.x, w.landmark.z);
      if (w.bloom) add('bloom', w.bloom.x ?? w.bloom.cx, w.bloom.z ?? w.bloom.cz);
      for (const p of w.quiet?.places || []) add(`quiet ${p.kind || p.name || ''}`, p.x, p.z);
      try { for (const p of w.pieces().filter((q) => q.name === 'mural' || q.name === 'station' || q.name === 'fragment')) add(p.name, p.x, p.z); } catch { /* */ }
      for (const sc of (w.schools || []).slice(0, 4)) add('swarm', sc.x, sc.z);
      for (const a of (g.foes?.anglers || []).slice(0, 2)) if (a.pos) add('angler', a.pos.x, a.pos.z);
      for (const l of (w.glows || []).slice(0, 2)) add('lamp plant', l.x, l.z);
      const bs = g.basin; if (bs?.x != null) add('basin', bs.x, bs.z);
      const bb = g.bribe; const st = bb?.stone || bb?.at; if (st?.x != null) add('stone', st.x, st.z);
      return out; },
  };
}

// a's things against b's (lists relative to the head): what of a is not drawn at the same place in b, within tol (by key: its own tolerance)
function unmatched(a, b, tolOf) {
  const out = [];
  for (const [k, A] of Object.entries(a)) { const B = b[k]?.at || [], used = new Uint8Array(B.length), tol = tolOf(k);
    for (const p of A.at) { if (p[3] > 30) continue; let bi = -1, bd = Infinity; for (let i = 0; i < B.length; i++) { if (used[i]) continue; const d = Math.hypot(p[0] - B[i][0], p[1] - B[i][1], p[2] - B[i][2]); if (d < bd) { bd = d; bi = i; } }
      if (bi >= 0 && bd <= tol) used[bi] = 1; else { let nb = null; for (const q of B) { const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]]; if (!nb || Math.hypot(...d) < Math.hypot(...nb)) nb = d; } out.push({ key: k, what: A.what, at: p, nearest: bi >= 0 ? +bd.toFixed(2) : null, off: nb && nb.map((x) => +x.toFixed(1)) }); } } }
  return out;
}
// how far each thing moves by itself between two home lists (the largest nearest-neighbour distance), for its tolerance
function restless(a, b) { const t = {}; for (const [k, A] of Object.entries(a)) { const B = b[k]?.at || []; let worst = 0; for (const p of A.at) { if (p[3] > 30) continue; let bd = Infinity; for (const q of B) bd = Math.min(bd, Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2])); worst = Math.max(worst, bd); } t[k] = worst; } return t; }

const summary = {};
let faults = 0, moved = 0;
for (const band of BANDS) {
  const browser = await chromium.launch(LAUNCH); // (a fresh browser a band: long pages lose their context here)
  const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript((o) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' }));
    if (o.dark) localStorage.setItem('oarfish.riftlook', JSON.stringify('darkness'));
    if (o.wl) localStorage.setItem('oarfish.wlight', JSON.stringify({ on: true, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 }));
    if (o.contact) localStorage.setItem('oarfish.contact', 'true'); } catch { /* refused */ } }, { dark: has('--dark'), wl: has('--wl'), contact: has('--contact') });
  await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await page.evaluate(inPage);
  const info = await page.evaluate(([band, grid, only]) => { const g = window.__game; g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9; g.sim(1, window.CP.none()); g.prepare?.();
    return { T: g.world.size, spots: window.CP.spots(grid, only), look: g.rings.look }; }, [band, GRID, ONLY]);
  console.log(`band ${band + 1}: size ${info.T}, ${info.spots.length} spots, rings ${info.look}`);
  for (const s of info.spots) {
    const r = await page.evaluate(([s, T, shots]) => { const C = window.CP, o = {};
      C.at(s.x, s.z); o.a = C.list(); if (shots) o.sa = C.shot();
      C.at(s.x + T, s.z); o.bx = C.list(); if (shots) o.sbx = C.shot();
      C.at(s.x, s.z); o.a2 = C.list();
      C.at(s.x, s.z + T); o.bz = C.list(); if (shots) o.sbz = C.shot();
      C.at(s.x, s.z); o.a3 = C.list(); return o; }, [s, info.T, !!SHOTS]);
    const t1 = restless(r.a, r.a2), t2 = restless(r.a2, r.a3), tol = (k) => Math.min(6, 0.6 + 2 * Math.max(t1[k] || 0, t2[k] || 0));
    const diffs = [], AMBIENT = /\[MeshBasicMaterial ebfff0 v4\]|\[PointsMaterial f1fbf8/; // (the sun's shafts and the specks roll round the camera on 70 m and a box of their own, by design: not the band's)
    const big = (d) => !AMBIENT.test(d.what) && (!d.off || Math.hypot(...d.off) > 3);
    // a fault of wrapping is steady (drawn at the same place in every home list, or in both next copies) and is missing from the other copy
    // or drawn a band's size away there; what moves, comes and goes (creatures, glints, puffs, the rings' fading looks) is printed, not counted
    const has = (L, d) => (L[d.key]?.at || []).some((q) => Math.hypot(q[0] - d.at[0], q[1] - d.at[1], q[2] - d.at[2]) <= tol(d.key));
    const away = (d) => !d.key.startsWith('ringlook') /* the rings' looks fade in and out: one frame a spot (CLAUDE.md) */ && (!d.off || [0, 2].some((i) => Math.abs(Math.abs(d.off[i]) - info.T) < 3));
    for (const [tag, b, home, other] of [['x', r.bx, r.a2, r.bz], ['z', r.bz, r.a3, r.bx]]) {
      for (const d of unmatched(home, b, tol)) if (big(d)) diffs.push({ copy: tag, side: 'home only', ...d, fault: away(d) && has(r.a, d) && has(r.a2, d) && has(r.a3, d) });
      for (const d of unmatched(b, home, tol)) if (big(d)) diffs.push({ copy: tag, side: `next (${tag}) only`, ...d, fault: away(d) && has(other, d) }); }
    for (const L of [r.a, r.bx, r.bz]) for (const k of Object.keys(L)) if (k.startsWith('stale:')) { const S = (summary[`b${band + 1} ${L[k].what}`] ||= { n: 0, spots: new Set(), sides: new Set() }); S.n++; S.spots.add(s.name); S.sides.add('seen'); }
    if (diffs.length) {
      faults += diffs.filter((d) => d.fault).length; moved += diffs.filter((d) => !d.fault).length;
      const by = {}; for (const d of diffs) { const k = `${d.what} | ${d.side}${d.fault ? ' | FAULT' : ' | moves (not counted)'}`; (by[k] ||= { n: 0, ex: d }).n++; const S = (summary[`b${band + 1} ${d.what}`] ||= { n: 0, spots: new Set(), sides: new Set() }); S.n++; S.spots.add(s.name); S.sides.add(d.side + (d.fault ? ' FAULT' : '')); }
      console.log(`DIFF b${band + 1} ${s.name} (${s.x}, ${s.z}): ${JSON.stringify(Object.entries(by).map(([k, v]) => `${k} x${v.n} e.g. at ${v.ex.at.slice(0, 3)} (edge ${v.ex.at[3]}) other copy's nearest off ${v.ex.off}`))}`);
      if (SHOTS) { const tag = `${SHOTS}-b${band + 1}-${s.name.replace(/[^a-z0-9]+/gi, '_')}`; for (const [k, u] of [['home', r.sa], ['nextx', r.sbx], ['nextz', r.sbz]]) fs.writeFileSync(path.join(OUT, `${tag}-${k}.jpg`), Buffer.from(u.split(',')[1], 'base64')); }
    } else console.log(`same b${band + 1} ${s.name} (${s.x}, ${s.z})`);
  }
  await browser.close();
}
console.log('SUMMARY');
for (const [k, S] of Object.entries(summary)) console.log(`  ${k}: ${S.n} things at ${S.spots.size} spots (${[...S.spots].slice(0, 6).join('; ')}) ${[...S.sides].join(', ')}`);
console.log(`copy_probe: ${moved} things moved, came or went between the lists (not counted)`);
console.log(faults ? `copy_probe: ${faults} things drawn steadily at home and not in the next copy, or a band away (FAULT)` : 'copy_probe: nothing steady is drawn differently in its next copy');
server.close(); process.exit(faults ? 1 : 0);
