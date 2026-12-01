// Water light (game/waterlight.js): the trial's own checks and pictures. One page a run, under the lock as every browser run.
//   node tools/waterlight_check.mjs off   [--out out/wlight]   the switch never on: stills of each band, the first frame's time at each band's start,
//                                                              and every program three.js built read for the patch (there must be none)
//   GAME_ROOT=<another checkout> node tools/waterlight_check.mjs base   the same stills and timings from another copy (the commit before)
//   node tools/waterlight_check.mjs full  [--out out/wlight]   boots with the switch on (remembered): the first frame's time at each band's start;
//        then per band off and on stills (the off ones after it has been on), draw calls; on the 1st band each effect alone, the caustics from
//        above, the fish close up; readability (the fish, a grown Tail-biter, the rift, at 15 and 25 m, off and on); 90 frames of the caustics
//        alone moving (for tools/flash_count.py); the switch and a dial live, kept; the library and the front page with it on: no shader error.
//        Second batch (sky and bed light, rim light): readability is taken three ways, off / on with the rim at 0 ('norim') / on as tuned ('on');
//        each band's wide view on with the Sky and bed light dial at 0 and at 1 ('skybed'); which materials carry the rim ('rimset': every creature's,
//        no stone, plant or bed); close-ups of the fish, a Tail-biter, the Humboldt pack and the Keeper crab with the rim at 0, 1 and 1.5 and the
//        temple without its shaft ('close'); the two new dials live and kept.
//        Lures and lamps: on bands 3 to 5 an angler beside the head, the fish and a hunter at 15 and 25 m, off / on with the dial at 0 / at 1 ('lamps').
//        WL_PARTS=read,skybed,... runs only those parts of `full` (entry bands read lamps skybed rimset close flash live library front);
//        WL_TUNE='{"rim":[..5 bands],"sky":[..],"bed":[..]}' sets WLIGHT.bands' numbers in the page first (for tuning; nothing is kept).
// Writes PNGs and <mode>.json under --out; `python3 tools/waterlight_read.py <out>` compares and measures.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const MODE = process.argv[2] || 'full';
const argOut = process.argv.indexOf('--out'); const OUT = path.resolve(argOut > 0 ? process.argv[argOut + 1] : 'out/wlight');
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const NM = path.resolve(import.meta.dirname, '..', 'node_modules');
fs.mkdirSync(path.join(OUT, MODE), { recursive: true });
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PARTS = process.env.WL_PARTS ? process.env.WL_PARTS.split(',') : null, part = (k) => !PARTS || PARTS.includes(k);
const TUNE = process.env.WL_TUNE ? JSON.parse(process.env.WL_TUNE) : null;
const errors = []; const result = { mode: MODE, root: ROOT, bands: [], errors };
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); (result.checks ||= []).push({ name, ok, detail }); };
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
async function open(on, query = '') {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 400)}`); console.log('[console]', t.slice(0, 400)); } });
  await page.addInitScript(([on]) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.wlight', JSON.stringify({ on, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 })); } catch {} }, [on]);
  await page.goto(url + query, { waitUntil: 'domcontentloaded' });
  return page;
}
const page = await open(MODE === 'full');
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await sleep(500);
const ev = (fn, arg) => page.evaluate(fn, arg);
await ev(() => { window.__hold = true; const g = window.__game, fishOf = () => window.__sight.fish();
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  const r = g.renderer, gl = r.getContext();
  window.W = {
    none, idle(s) { g.sim(s, none()); },
    // a fresh dive with nothing to hunt or move in it
    calm() { for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
    // the adventure camera D metres from what it looks at, tilted pitch, turned yaw (or as it is)
    view(D, pitch, yaw) { const c = g.cam; c.pitch = pitch; if (yaw !== undefined) c.yaw = yaw; c.zoom = D / (c.dist * c.fit * c.k); for (let i = 0; i < 3; i++) { g.snap(); r.render(g.scene, g.camera); } return +g.camera.position.distanceTo(window.__wlFocus || g.rig.joints[0]).toFixed(2); },
    render() { r.render(g.scene, g.camera); },
    shot() { r.render(g.scene, g.camera); const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, 0); return c.toDataURL('image/png'); },
    calls() { r.info.autoReset = true; r.render(g.scene, g.camera); return { calls: r.info.render.calls, tris: r.info.render.triangles, programs: r.info.programs.length }; },
    // the first frame drawn after a band is entered, with everything its world brings compiled then: wall time and programs built
    firstFrame() { const p0 = r.info.programs.length, t0 = performance.now(); r.render(g.scene, g.camera); const px = new Uint8Array(4); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); return { ms: +(performance.now() - t0).toFixed(1), built: r.info.programs.length - p0 }; },
    // every program three.js has: does any carry the patch? and the size of a lit stone's fragment shader with and without
    programs() { const out = { n: 0, patched: 0, lambert: [], hashes: [] }; const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); };
      for (const p of r.info.programs) { out.n++; const fs = gl.getShaderSource(p.fragmentShader) || '', vs = gl.getShaderSource(p.vertexShader) || ''; out.hashes.push(hash(vs + '\n//--\n' + fs)); if (/vWlPos|uWlTime/.test(fs + vs) || /waterlight/.test(p.cacheKey)) out.patched++; if (/MeshLambertMaterial|LAMBERT/.test(p.name + fs.slice(0, 2000))) out.lambert.push({ key: p.cacheKey.length, lines: fs.split('\n').length, chars: fs.length, patched: /vWlPos/.test(fs) }); } out.hashes.sort(); return out; },
    fish: fishOf,
  };
});
// a tuning: { rim: [5 bands], sky: [...], bed: [...], edge, albedo, white, warm } into WLIGHT (bands' lists by band; the rest into WLIGHT.rim)
const tune = (T) => ev((T) => { const W = window.__game.WLIGHT, B = W.bands; for (const [k, v] of Object.entries(T)) { if (Array.isArray(v)) v.forEach((x, i) => { if (B[i] && x !== null) B[i][k] = x; }); else W.rim[k] = v; } window.__game.wlight.mark?.(); }, T);
if (TUNE) await tune(TUNE);
// WL_VARIANTS='[{"name":"a","tune":{...}}, …]': readability is taken once more for each, as the state `v-<name>` (on, rim 1), the tuning put back after
const VARIANTS = process.env.WL_VARIANTS ? JSON.parse(process.env.WL_VARIANTS) : [];
const base = await ev(() => JSON.parse(JSON.stringify({ bands: window.__game.WLIGHT.bands, rim: window.__game.WLIGHT.rim })));
const save = async (name, data) => { const b64 = data.replace(/^data:image\/png;base64,/, ''); fs.writeFileSync(path.join(OUT, MODE, `${name}.png`), Buffer.from(b64, 'base64')); };
const VIEWS = { wide: [18, 0.5], far: [12, 0.1] };

// ---- band starts: the first frame's time and programs built (bands 2 to 5, then the 1st again)
await ev(() => { const g = window.__game; g.startRun(4242); window.W.calm(); window.W.idle(0.5); window.W.render(); });
result.entry = [];
if (MODE !== 'full' || part('entry')) for (const b of [1, 2, 3, 4, 0]) {
  const e = await ev((b) => { const g = window.__game; g.enterFloor(b, false); window.W.calm(); g.sim(0.3, window.W.none()); g.snap(); return window.W.firstFrame(); }, b);
  result.entry.push({ band: b + 1, ...e }); console.log('entry', b + 1, JSON.stringify(e));
}
if (MODE === 'full') { if (part('entry')) result.programsOn = await ev(() => window.W.programs()); }
else result.programsOff = await ev(() => window.W.programs());
if (MODE !== 'full') check('switch off: no program three.js built carries the patch (the shaders are today\'s)', MODE === 'base' || result.programsOff.patched === 0, JSON.stringify({ n: result.programsOff.n, patched: result.programsOff.patched }));

// ---- per band, the same two views: off (and in full, on, the off ones taken after it had been on)
const setWl = (on, dials) => ev(([on, dials]) => { const w = window.__game.wlight; if (!w) return false; if (dials) for (const [k, v] of Object.entries(dials)) w.set(k, v); w.set('on', on); window.W.render(); window.W.render(); return w.on; }, [on, dials]);
for (let b = 0; b < 5 && (MODE !== 'full' || part('bands')); b++) {
  await ev((b) => { const g = window.__game; g.startRun(4242); window.W.calm(); if (b) g.enterFloor(b, false); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5; }, b);
  const row = { band: b + 1 };
  for (const [v, [D, p]] of Object.entries(VIEWS)) {
    await ev(([D, p]) => window.W.view(D, p), [D, p]);
    if (MODE === 'off') { // off, off again at once (is a still repeatable?), on, and off again after it was on: all in one place, nothing moved
      row[`${v}Off`] = await ev(() => window.W.calls()); await save(`b${b + 1}-${v}-off`, await ev(() => window.W.shot())); await save(`b${b + 1}-${v}-off-again`, await ev(() => window.W.shot()));
      await setWl(true); row[`${v}On`] = await ev(() => window.W.calls()); await save(`b${b + 1}-${v}-on`, await ev(() => window.W.shot()));
      await setWl(false); row[`${v}Off2`] = await ev(() => window.W.calls()); await save(`b${b + 1}-${v}-off-after-on`, await ev(() => window.W.shot()));
    } else if (MODE === 'base') { row[`${v}Off`] = await ev(() => window.W.calls()); await save(`b${b + 1}-${v}-off`, await ev(() => window.W.shot())); }
  }
  if (MODE === 'full' && b === 0) { // each effect alone, the caustics from above, the fish close up
    await ev(() => window.W.view(18, 0.5));
    for (const [name, d] of [['caus', { caus: 1, loss: 0, fog: 0 }], ['loss', { caus: 0, loss: 1, fog: 0 }], ['fog', { caus: 0, loss: 0, fog: 1 }]]) { await setWl(true, d); await save(`b1-alone-${name}`, await ev(() => window.W.shot())); }
    await setWl(true, { caus: 1, loss: 1, fog: 1 }); await save('b1-alone-all', await ev(() => window.W.shot())); await setWl(false); await save('b1-alone-none', await ev(() => window.W.shot()));
    await ev(() => window.W.view(11, 1.25)); await setWl(false); await save('b1-above-off', await ev(() => window.W.shot())); await setWl(true); await save('b1-above-on', await ev(() => window.W.shot()));
    await ev(() => window.W.view(4.5, 0.3)); await setWl(false); await save('b1-fish-off', await ev(() => window.W.shot())); await setWl(true); await save('b1-fish-on', await ev(() => window.W.shot()));
  }
  if (MODE !== 'full' || b === 0) { result.bands.push(row); console.log('band', JSON.stringify(row)); }
}
if (MODE === 'off') check('draw calls the same with the switch on as off, every band and view', result.bands.every((r) => r.wideOn.calls === r.wideOff.calls && r.farOn.calls === r.farOff.calls && r.wideOff2.calls === r.wideOff.calls), JSON.stringify(result.bands.map((r) => [r.wideOff.calls, r.wideOn.calls, r.wideOff2.calls, r.farOff.calls, r.farOn.calls])));

if (MODE === 'full') {
  // ---- readability: the fish, a grown Tail-biter and the rift, 15 and 25 m from the camera, off and on (pairs with and without the thing; the rift by points)
  result.read = [];
  const STATES = { off: [false], norim: [true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 0 }], on: [true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 }] }; // off; on with the rim at 0; on as tuned
  for (let b = 0; b < 5 && part('read'); b++) {
    await ev((b) => { const g = window.__game; g.startRun(4242); window.W.calm(); if (b) g.enterFloor(b, false); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5; }, b);
    for (const D of [15, 25]) for (const st of [...Object.keys(STATES), ...VARIANTS.map((v) => `v-${v.name}`)]) {
      if (st === 'off') await ev((D) => { window.W.view(D, 0.34); window.W.view(D, 0.34); }, D); // (the camera settled first: the first view after a band's start framed it differently, and every state is then taken from the same place)
      const on = st, V = VARIANTS.find((v) => `v-${v.name}` === st);
      if (V) { await tune({ ...Object.fromEntries(Object.keys(base.bands[0]).filter((k) => typeof base.bands[0][k] === 'number').map((k) => [k, base.bands.map((x) => x[k])])), edge: base.rim.edge, albedo: base.rim.albedo, hold: base.rim.hold ?? 0, fish: base.rim.fish ?? 1, hunters: base.rim.hunters ?? 1, white: base.rim.white, warm: base.rim.warm, ...V.tune }); await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 }); }
      else { await tune({ ...Object.fromEntries(['rim', 'sky', 'bed'].map((k) => [k, base.bands.map((x) => x[k])])), edge: base.rim.edge, albedo: base.rim.albedo, hold: base.rim.hold ?? 0, fish: base.rim.fish ?? 1, hunters: base.rim.hunters ?? 1, white: base.rim.white, warm: base.rim.warm }); await setWl(...STATES[st]); }
      // the fish: the camera D m from the head, at the adventure camera's tilt
      const dist = await ev((D) => window.W.view(D, 0.34), D);
      await save(`read-b${b + 1}-fish-${D}-${on}-a`, await ev(() => window.W.shot()));
      await save(`read-b${b + 1}-fish-${D}-${on}-b`, await ev(() => { const f = window.W.fish().group, was = f.visible; f.visible = false; const s = window.W.shot(); f.visible = was; return s; }));
      // a grown Tail-biter where the head is, the fish hidden
      const hb = await ev(() => { const g = window.__game, B = g.foes.biters.find((x) => (x.look || x.grade) !== 'young' && x.mesh) || g.foes.biters.find((x) => x.mesh); if (!B) return null;
        const f = window.W.fish().group; f.visible = false; const h = g.rig.joints[0]; B.mesh.visible = true; B.mesh.position.set(h.x, h.y, h.z); B.mesh.updateMatrixWorld(true);
        const a = window.W.shot(); B.mesh.visible = false; const c = window.W.shot(); f.visible = true; return { a, c, grade: B.look || B.grade || '' }; });
      if (hb) { await save(`read-b${b + 1}-biter-${D}-${on}-a`, hb.a); await save(`read-b${b + 1}-biter-${D}-${on}-b`, hb.c); }
      result.read.push({ band: b + 1, D, on, dist, biter: hb ? hb.grade : null });
    }
    // the rift: the fish put on the start's side, the camera behind it, the rift's middle D m off; points in it and on the shelf beside it, projected
    for (const D of [15, 25]) for (const on of [false, true]) {
      if (!part('rift')) break;
      await setWl(on);
      const pts = await ev((D) => { const g = window.__game, R = g.world.rift; if (!R) return null; const back = 7, x = R.x - R.nx * (D - back), z = R.z - R.nz * (D - back);
        g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.8, z), Math.atan2(R.nx, R.nz)); g.sim(0.8, window.W.none()); g.cam.yaw = Math.atan2(-R.nx, -R.nz); window.W.view(back, 0.3, Math.atan2(-R.nx, -R.nz));
        const v = new g.THREE.Vector3(), W = g.renderer.domElement.width, H = g.renderer.domElement.height, proj = (px, py, pz) => { v.set(px, py, pz).project(g.camera); return v.z < 1 && Math.abs(v.x) < 0.98 && Math.abs(v.y) < 0.98 ? [Math.round((v.x + 1) / 2 * W), Math.round((1 - v.y) / 2 * H)] : null; };
        const inside = [], shelf = [];
        for (let u = -12; u <= 12; u += 3) { const cx = R.x + R.tx * u, cz = R.z + R.tz * u; const p = proj(cx, R.y - 4.6, cz); if (p) inside.push(p);
          for (const s of [-1]) { const ox = cx + R.nx * s * (R.wide + 6), oz = cz + R.nz * s * (R.wide + 6); const q = proj(ox, g.world.height(ox, oz), oz); if (q) shelf.push(q); } }
        return { inside, shelf, cam: +g.camera.position.distanceTo(new g.THREE.Vector3(R.x, R.y - 4.6, R.z)).toFixed(1) }; }, D);
      if (!pts) continue;
      await save(`read-b${b + 1}-rift-${D}-${on ? 'on' : 'off'}`, await ev(() => window.W.shot()));
      result.read.push({ band: b + 1, D, on, rift: pts });
    }
  }

  // ---- lures and lamps (the second batch's last item): bands 3 to 5, an angler put 3.5 m beside the head (its lure lit), the fish and a grown hunter at
  // 15 and 25 m, three ways: light off ('loff'), on with the Lures and lamps dial at 0 ('lamp0'), on as tuned ('lamp1'). Nothing stepped but the dive's
  // clock (the lamps fade in on it): the angler does not strike. Written as read-b<band>-<fish|biter>-<D>-<state>-a/-b, read by waterlight_read.py §6
  if (part('lamps')) for (const b of [2, 3, 4]) {
    await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 });
    const placed = await ev((b) => { const g = window.__game; g.startRun(4242); window.W.calm(); if (b) g.enterFloor(b, false); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5;
      const A = (g.foes.anglers || [])[0]; if (!A) return null; const h = g.rig.joints[0], yaw = g.rig.yaw ?? 0, ux = Math.cos(yaw), uz = -Math.sin(yaw);
      A.alive = true; A.state = 'lurk'; A.group.visible = true; A.home.set(h.x + ux * 3.5, h.y + 1.2, h.z + uz * 3.5); A.pos.copy(A.home); A.group.position.copy(A.home); A.group.updateMatrixWorld(true);
      window.__lampTick = (s) => { for (let t = 0; t < s; t += 1 / 60) { g.run.time += 1 / 60; window.W.render(); } }; window.__lampTick(1); return { d: +A.home.distanceTo(h).toFixed(2) }; }, b);
    if (!placed) continue;
    for (const D of [15, 25]) for (const st of ['loff', 'lamp0', 'lamp1']) {
      if (st === 'loff') await ev((D) => { window.W.view(D, 0.34); window.W.view(D, 0.34); }, D);
      await setWl(st !== 'loff', { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: st === 'lamp0' ? 0 : 1 }); await ev(() => window.__lampTick(0.7));
      const dist = await ev((D) => window.W.view(D, 0.34), D);
      await save(`read-b${b + 1}-fish-${D}-${st}-a`, await ev(() => window.W.shot()));
      await save(`read-b${b + 1}-fish-${D}-${st}-b`, await ev(() => { const f = window.W.fish().group, was = f.visible; f.visible = false; const s = window.W.shot(); f.visible = was; return s; }));
      const hb = await ev(() => { const g = window.__game, B = g.foes.biters.find((x) => (x.look || x.grade) !== 'young' && x.mesh) || g.foes.biters.find((x) => x.mesh); if (!B) return null;
        const f = window.W.fish().group; f.visible = false; const h = g.rig.joints[0]; B.mesh.visible = true; B.mesh.position.set(h.x, h.y, h.z); B.mesh.updateMatrixWorld(true);
        const a = window.W.shot(); B.mesh.visible = false; const c = window.W.shot(); f.visible = true; return { a, c, grade: B.grade?.look || B.look || '' }; });
      if (hb) { await save(`read-b${b + 1}-biter-${D}-${st}-a`, hb.a); await save(`read-b${b + 1}-biter-${D}-${st}-b`, hb.c); }
      const lit = await ev(() => window.__game.wlight.lamps.lit.map((l) => `${l.kind}:${l.d}:${l.fade}`));
      result.read.push({ band: b + 1, D, on: st, dist, biter: hb ? hb.grade : null, angler: placed.d, lit }); console.log('lamps', b + 1, D, st, dist, JSON.stringify(lit));
    }
  }
  await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 });

  // ---- second batch: the Sky and bed light dial at 0 and 1, each band's wide view (and the fish close up on the 1st band), the rest as tuned
  if (part('skybed')) for (let b = 0; b < 5; b++) {
    await ev((b) => { const g = window.__game; g.startRun(4242); window.W.calm(); if (b) g.enterFloor(b, false); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5; }, b);
    for (const [v, D, p] of [['wide', 18, 0.5], ...(b === 0 ? [['fish', 4.5, 0.3], ['under', 6, -0.35]] : [])]) {
      await ev(([D, p]) => window.W.view(D, p), [D, p]);
      await setWl(false); await save(`skybed-b${b + 1}-${v}-off`, await ev(() => window.W.shot()));
      for (const k of [0, 1]) { await setWl(true, { caus: 1, loss: 1, fog: 1, sky: k, rim: 1 }); await save(`skybed-b${b + 1}-${v}-sky${k}`, await ev(() => window.W.shot())); }
    }
  }
  // ---- which materials carry the rim: every lit material of the fish, the band's hunters and its keeper does; none of the world's own (terrain, stone,
  // plants: the world's instanced pieces) does, but the garden eels'. Each band, with the switch on
  if (part('rimset')) {
    await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 });
    const rs = [];
    for (let b = 0; b < 5; b++) {
      rs.push(await ev((b) => { const g = window.__game, T = g.THREE, takes = (m) => (m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial) && m.fog && !m.wireframe && m.blending === T.NormalBlending && m.depthFunc !== T.GreaterDepth && m.userData?.waterLight !== false;
        g.startRun(4242); if (b) g.enterFloor(b, false); g.sim(0.4, window.W.none()); window.W.render();
        const out = { band: b + 1, roots: {}, worldMarked: [], creaturesNot: [] }, seen = new Set();
        const tally = (name, o) => { if (!o) return; const r = (out.roots[name] ||= [0, 0]); o.traverse((x) => { const ms = x.material; if (!ms || !x.isMesh) return; for (const m of Array.isArray(ms) ? ms : [ms]) { if (!takes(m) || m.userData.waterLightRim === 0) continue; /* (0: a thing it carries, marked so: the Mason's jar, a hermit's shell, the octopus's stones) */ seen.add(x); r[1]++; if (m.userData.waterLightRim) r[0]++; else out.creaturesNot.push(`${name}:${x.name || x.geometry?.userData?.piece || x.type}`); } }); };
        tally('fish', window.__sight.fish().group);
        for (const [k, list] of Object.entries({ biters: g.foes.biters, anglers: g.foes.anglers, leeches: g.foes.leeches, drifters: g.foes.mines })) for (const h of list || []) tally(k, h.mesh || h.group || h.actor?.object);
        tally(`keeper:${g.guard?.kind}`, g.guard?.mesh || (g.guard?.kind === 'mason' ? g.guard.root?.children[0] : null)); // (the Mason: his actor is the first thing in his root; the rest are his drums and jars)
        let sumBody = null; g.scene.traverse((x) => { if (x.name === 'sum') sumBody = x; }); tally('sum', sumBody);
        // everything else drawn: which of it is marked (must be creatures only: the company, the bloom's, the reef's, the garden's)
        out.others = []; const chain = (x) => { const n = []; for (let o = x; o && o !== g.scene && n.length < 4; o = o.parent) n.push(o.name || o.geometry?.userData?.piece || o.type); return n.join('<'); };
        g.scene.traverse((x) => { if (!x.isMesh || seen.has(x)) return; const ms = Array.isArray(x.material) ? x.material : [x.material]; if (!ms.some((m) => m?.userData?.waterLightRim)) return;
          const tag = `${chain(x)}#${ms[0].color?.getHexString?.()}/${x.geometry?.attributes?.position?.count}`; if (x.isInstancedMesh) out.worldMarked.push(tag); else out.others.push(tag); });
        out.others = [...new Set(out.others)].slice(0, 40);
        out.creaturesNot = out.creaturesNot.slice(0, 12); return out; }, b));
      console.log('rimset', JSON.stringify(rs[b]));
    }
    result.rimset = rs;
    const all = rs.every((r) => Object.values(r.roots).every(([a, n]) => a === n) && r.roots.fish?.[1] > 0);
    check('the rim is on every lit material of the fish, the band\'s hunters (Tail-biters, Anglers, Leeches, drifters) and its keeper (the Mason, the Shearer, the Keeper crab, the Warden, the Sum), every band (a thing a creature carries, marked 0, aside); on none of the world\'s instanced pieces or the bed (but the garden eels and the Sum, creatures)',
      all && rs.every((r) => r.worldMarked.every((n) => /^sum|eel/i.test(n))), JSON.stringify(rs.map((r) => ({ b: r.band, roots: r.roots, not: r.creaturesNot, instanced: r.worldMarked }))));
  }
  // ---- close-ups for the sheet: the fish, a Tail-biter, the Humboldt pack and the Keeper crab with the rim at 0, 1 and 1.5; the temple without its shaft
  if (part('close')) {
    const subj = [['fish', 0], ['biter', 2], ['humboldt', 3], ['crab', 2]];
    for (const [who, b] of subj) {
      const ok = await ev(([who, b]) => { const g = window.__game, f = window.W.fish().group; g.startRun(4242); window.W.calm(); if (b) g.enterFloor(b, false); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5;
        if (who === 'fish') { window.W.view(4.5, 0.3); return true; }
        const h = g.rig.joints[0];
        if (who === 'biter' || who === 'humboldt') { const L = g.foes.biters.filter((x) => x.mesh && (who === 'humboldt' ? (x.grade?.look || x.look) === 'humboldt' : (x.grade?.look || x.look) === 'biter'));
          if (!L.length) return false; const n = who === 'humboldt' ? Math.min(4, L.length) : 1;
          L.slice(0, n).forEach((B, i) => { B.mesh.visible = true; B.mesh.position.set(h.x + (i % 2 ? 1.6 : -1.2) * Math.min(i, 1), h.y + (i - 1.5) * 0.5 * (n > 1), h.z + i * 1.4 - 1.5 * (n > 1)); B.mesh.updateMatrixWorld(true); });
          f.visible = false; window.W.view(who === 'humboldt' ? 9 : 6, 0.3); window.W.view(who === 'humboldt' ? 9 : 6, 0.3); return L.slice(0, n).map((B) => B.grade?.look || B.look); }
        if (who === 'crab') { const G = g.guard; if (!G?.mesh) return false; const c = G.mesh.getWorldPosition(new g.THREE.Vector3()), a = (G.yaw ?? 0) + 0.5, ux = Math.sin(a), uz = Math.cos(a);
          g.rig.reset(new g.THREE.Vector3(c.x + ux * 6, g.world.height(c.x + ux * 6, c.z + uz * 6) + 3.5, c.z + uz * 6), Math.atan2(-ux, -uz)); g.sim(0.3, window.W.none()); g.cam.yaw = Math.atan2(ux, uz); window.W.view(12, 0.25, Math.atan2(ux, uz)); window.W.view(12, 0.25, Math.atan2(ux, uz)); return G.kind; }
        return false; }, [who, b]);
      console.log('close', who, JSON.stringify(ok));
      const shoot = () => ev((hide) => { const f = window.W.fish().group, was = f.visible; if (hide) f.visible = false; const s = window.W.shot(); f.visible = was; return s; }, who !== 'fish'); // (the fish hidden for the others, as the readability stills do)
      for (const k of [0, 1, 1.5]) { await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: k }); await save(`close-${who}-rim${k}`, await shoot()); }
      await setWl(false); await save(`close-${who}-off`, await shoot());
      await ev(() => { window.W.fish().group.visible = true; });
    }
    // the temple, its shaft switched off: outside the break and inside it, light off (as shipped) and on
    const tp = await ev(() => { const g = window.__game; g.startRun(4242); window.W.calm(); g.sim(0.4, window.W.none()); const L = g.world.landmark; if (!L?.breach) return null; const b = L.breach; return { x: L.x, z: L.z, nx: b.nx, nz: b.nz, y: Math.min(b.y + 1.5, g.world.ceiling - 2.2), floorY: L.floorY, shaft: !!L.shaft }; });
    console.log('temple', JSON.stringify(tp));
    if (tp) for (const [v, r, y, D, p] of [['outside', 17, tp.y, 8, 0.12], ['inside', 3, tp.floorY + 4.5, 7, -0.05]]) {
      await ev(([tp, v, r, y, D, p]) => { const g = window.__game, x = tp.x + tp.nx * r, z = tp.z + tp.nz * r, head = v === 'outside' ? Math.atan2(-tp.nx, -tp.nz) : Math.atan2(tp.nx, tp.nz);
        g.rig.reset(new g.THREE.Vector3(x, y, z), head); g.sim(0.3, window.W.none()); g.cam.yaw = head + Math.PI; window.W.view(D, p, head + Math.PI); }, [tp, v, r, y, D, p]);
      await setWl(false); await save(`temple-${v}-off`, await ev(() => window.W.shot())); await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 }); await save(`temple-${v}-on`, await ev(() => window.W.shot()));
    }
    result.temple = tp;
  }

  // ---- the caustics moving alone: the 1st band from above, 90 frames at 30 a second of the dive's clock, nothing else stepped
  if (part('flash')) {
  await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 });
  await ev(() => { const g = window.__game; g.startRun(4242); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5; });
  await setWl(true); await ev(() => window.W.view(11, 1.25));
  fs.mkdirSync(path.join(OUT, 'flash'), { recursive: true });
  for (let i = 0; i < 90; i++) { const d = await ev((i) => { window.__game.run.time = 12.5 + i / 30; return window.W.shot(); }, i); fs.writeFileSync(path.join(OUT, 'flash', `f${String(i).padStart(3, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); }
  // the same view at the 1st band's close-up wide view
  await ev(() => window.W.view(9, 0.5)); fs.mkdirSync(path.join(OUT, 'flash2'), { recursive: true });
  for (let i = 0; i < 90; i++) { const d = await ev((i) => { window.__game.run.time = 12.5 + i / 30; return window.W.shot(); }, i); fs.writeFileSync(path.join(OUT, 'flash2', `f${String(i).padStart(3, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); }
  }

  // ---- the switch and a dial, live through the Workbench button and the range input, and kept
  if (part('live')) {
  await setWl(true, { caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 });
  const live = await ev(() => { const g = window.__game, b = document.getElementById('dev-wlight'), dial = document.getElementById('dev-wlight-caus');
    const px = () => { window.W.render(); const gl = g.renderer.getContext(), a = new Uint8Array(4 * 64); gl.readPixels(400, 200, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, a); return Array.from(a); };
    const a = { text: b?.textContent, on: g.wlight.on, px: px() }; b.click(); const c = { text: b.textContent, on: g.wlight.on, px: px(), kept: localStorage.getItem('oarfish.wlight'), dialsHidden: document.getElementById('dev-wlight-dials')?.hidden };
    b.click(); const d = { text: b.textContent, on: g.wlight.on, kept: localStorage.getItem('oarfish.wlight'), dialsHidden: document.getElementById('dev-wlight-dials')?.hidden };
    dial.value = '0.5'; dial.dispatchEvent(new Event('input', { bubbles: true })); const e = { caus: g.wlight.state.caus, kept: localStorage.getItem('oarfish.wlight'), label: dial.parentElement.textContent };
    dial.value = '1'; dial.dispatchEvent(new Event('input', { bubbles: true }));
    const home = window.__bench?.groupOf('dev-wlight'), dialsAfter = document.getElementById('dev-wlight-dials')?.previousElementSibling?.id;
    return { a, c, d, e, home, dialsAfter, labels: [...document.querySelectorAll('#dev-wlight-dials label')].map((l) => l.textContent) }; });
  const diff = live.a.px.some((v, i) => v !== live.c.px[i]);
  check('the Workbench switch changes live, no reload: "Water light: on" → "off" changes the picture and the state, and is kept', live.a.on && live.a.text === 'Water light: on' && !live.c.on && live.c.text === 'Water light: off' && diff && JSON.parse(live.c.kept).on === false && live.c.dialsHidden === true, JSON.stringify({ a: live.a.text, c: live.c.text, diff, kept: live.c.kept }));
  check('switched on again; the Caustics dial set to 0.5 takes at once and is kept; the dials sit right after the switch, under "Measure and show"', live.d.on && live.d.dialsHidden === false && live.e.caus === 0.5 && JSON.parse(live.e.kept).caus === 0.5 && live.dialsAfter === 'dev-wlight' && live.home === 'show', JSON.stringify({ e: live.e, home: live.home, after: live.dialsAfter, labels: live.labels }));
  result.live = { labels: live.labels, home: live.home };
  // the third dial of the second batch: Lures and lamps, 0 to 1.5, live (on band 4, the four lights' colour halved at 0.5) and kept
  const live3 = await ev(() => { const g = window.__game, U = g.wlight.uniforms, dial = document.getElementById('dev-wlight-lamp'); if (!dial) return null; g.enterFloor(3, false); window.W.calm(); g.sim(0.3, window.W.none()); g.snap(); for (let i = 0; i < 60; i++) { g.run.time += 1 / 60; window.W.render(); } // (the lamps are chosen as the scene is drawn, and fade in on the dive's clock)
    const sum = () => { window.W.render(); let s = 0; for (const c of U.uWlLampC.value) s += c.x + c.y + c.z; return s; };
    const before = sum(); dial.value = '0.5'; dial.dispatchEvent(new Event('input', { bubbles: true })); const half = sum(); const out = { label: dial.parentElement.querySelector('label')?.textContent, min: dial.min, max: dial.max, state: g.wlight.state.lamp, kept: JSON.parse(localStorage.getItem('oarfish.wlight')).lamp, before: +before.toFixed(4), half: +half.toFixed(4) };
    dial.value = '1'; dial.dispatchEvent(new Event('input', { bubbles: true })); window.W.render(); return out; });
  check('the Lures and lamps dial: "Lures and lamps", 0 to 1.5, takes at once (0.5: the lights\' colour halved, band 4) and is kept', live3 && live3.label === 'Lures and lamps' && live3.min === '0' && live3.max === '1.5' && live3.state === 0.5 && live3.kept === 0.5 && live3.before > 0 && Math.abs(live3.half - live3.before / 2) < 1e-3, JSON.stringify(live3));
  // the two new dials: Sky and bed light, Rim light; each takes at once (its uniform, the picture where a creature is) and is kept
  const live2 = await ev(() => { const g = window.__game, U = g.wlight.uniforms, out = {};
    for (const [k, u] of [['sky', 'uWlSky'], ['rim', 'uWlRim']]) { const dial = document.getElementById(`dev-wlight-${k}`); if (!dial) { out[k] = null; continue; }
      window.W.render(); const before = U[u].value.r; dial.value = '0.5'; dial.dispatchEvent(new Event('input', { bubbles: true })); window.W.render(); const half = U[u].value.r;
      out[k] = { label: dial.parentElement.querySelector('label')?.textContent, min: dial.min, max: dial.max, state: g.wlight.state[k], kept: JSON.parse(localStorage.getItem('oarfish.wlight'))[k], before: +before.toFixed(4), half: +half.toFixed(4) };
      dial.value = '1'; dial.dispatchEvent(new Event('input', { bubbles: true })); window.W.render(); }
    return out; });
  check('the dials sit under the switch: "Caustics", "Colour loss", "Fog gradient", "Sky and bed light", "Rim light", "Lures and lamps"; the second batch\'s two, "Sky and bed light" and "Rim light", 0 to 1.5, each takes at once (0.5: its light halved) and is kept',
    JSON.stringify(live.labels) === JSON.stringify(['Caustics', 'Colour loss', 'Fog gradient', 'Sky and bed light', 'Rim light', 'Lures and lamps']) && ['sky', 'rim'].every((k) => live2[k] && live2[k].min === '0' && live2[k].max === '1.5' && live2[k].state === 0.5 && live2[k].kept === 0.5 && live2[k].before > 0 && Math.abs(live2[k].half - live2[k].before / 2) < 1e-3),
    JSON.stringify({ labels: live.labels, live2 }));
  }

  // ---- the library, with it on: no shader error
  if (part('library')) await ev(() => window.__game.openLibrary('keeper')); if (part('library')) { await sleep(4000); await ev(() => window.__game.lib.close()); await sleep(500); }
}
await page.close();
if (MODE === 'full' && part('front')) { // ---- the front page, with it on: wakes, dives, no shader error
  const p2 = await open(true, '?title=1');
  await p2.waitForFunction('window.__front?.ready === true', null, { timeout: 180000 }); await p2.waitForFunction('window.__ready === true', null, { timeout: 240000 }); await sleep(1500);
  await p2.keyboard.press('KeyQ'); await sleep(1200); await p2.keyboard.press('Enter'); await p2.waitForFunction('window.__front.state === "gone"', null, { timeout: 20000 }).catch(() => {}); await sleep(2500);
  const s = await p2.evaluate(() => ({ state: window.__front.state, on: window.__game.wlight.on }));
  check('the front page and a dive from it with the switch on (remembered over a fresh page)', s.state === 'gone' && s.on, JSON.stringify(s));
  await p2.close();
}
const shaderErr = errors.filter((e) => /Shader|WebGLProgram|GLSL|ERROR:/i.test(e));
check(`no shader compile error and no console error (${MODE}: every band${MODE === 'full' ? ', the library, the front page' : ''})`, !errors.length, JSON.stringify({ shader: shaderErr.slice(0, 3), all: errors.slice(0, 5) }));
fs.writeFileSync(path.join(OUT, `${MODE}.json`), JSON.stringify(result, null, 1));
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
