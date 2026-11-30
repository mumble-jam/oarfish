// Water light (game/waterlight.js): the trial's own checks and pictures. One page a run, under the lock as every browser run.
//   node tools/waterlight_check.mjs off   [--out out/wlight]   the switch never on: stills of each band, the first frame's time at each band's start,
//                                                              and every program three.js built read for the patch (there must be none)
//   GAME_ROOT=<another checkout> node tools/waterlight_check.mjs base   the same stills and timings from another copy (the commit before)
//   node tools/waterlight_check.mjs full  [--out out/wlight]   boots with the switch on (remembered): the first frame's time at each band's start;
//        then per band off and on stills (the off ones after it has been on), draw calls; on the 1st band each effect alone, the caustics from
//        above, the fish close up; readability (the fish, a grown Tail-biter, the rift, at 15 and 25 m, off and on); 90 frames of the caustics
//        alone moving (for tools/flash_count.py); the switch and a dial live, kept; the library and the front page with it on: no shader error.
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
const errors = []; const result = { mode: MODE, root: ROOT, bands: [], errors };
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); (result.checks ||= []).push({ name, ok, detail }); };
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
async function open(on, query = '') {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 400)}`); console.log('[console]', t.slice(0, 400)); } });
  await page.addInitScript(([on]) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.wlight', JSON.stringify({ on, caus: 1, loss: 1, fog: 1 })); } catch {} }, [on]);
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
const save = async (name, data) => { const b64 = data.replace(/^data:image\/png;base64,/, ''); fs.writeFileSync(path.join(OUT, MODE, `${name}.png`), Buffer.from(b64, 'base64')); };
const VIEWS = { wide: [18, 0.5], far: [12, 0.1] };

// ---- band starts: the first frame's time and programs built (bands 2 to 5, then the 1st again)
await ev(() => { const g = window.__game; g.startRun(4242); window.W.calm(); window.W.idle(0.5); window.W.render(); });
result.entry = [];
for (const b of [1, 2, 3, 4, 0]) {
  const e = await ev((b) => { const g = window.__game; g.enterFloor(b, false); window.W.calm(); g.sim(0.3, window.W.none()); g.snap(); return window.W.firstFrame(); }, b);
  result.entry.push({ band: b + 1, ...e }); console.log('entry', b + 1, JSON.stringify(e));
}
if (MODE === 'full') result.programsOn = await ev(() => window.W.programs());
else result.programsOff = await ev(() => window.W.programs());
if (MODE !== 'full') check('switch off: no program three.js built carries the patch (the shaders are today\'s)', MODE === 'base' || result.programsOff.patched === 0, JSON.stringify({ n: result.programsOff.n, patched: result.programsOff.patched }));

// ---- per band, the same two views: off (and in full, on, the off ones taken after it had been on)
const setWl = (on, dials) => ev(([on, dials]) => { const w = window.__game.wlight; if (!w) return false; if (dials) for (const [k, v] of Object.entries(dials)) w.set(k, v); w.set('on', on); window.W.render(); window.W.render(); return w.on; }, [on, dials]);
for (let b = 0; b < 5; b++) {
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
  for (let b = 0; b < 5; b++) {
    await ev((b) => { const g = window.__game; g.startRun(4242); window.W.calm(); if (b) g.enterFloor(b, false); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5; }, b);
    for (const D of [15, 25]) for (const on of [false, true]) {
      await setWl(on);
      // the fish: the camera D m from the head, at the adventure camera's tilt
      const dist = await ev((D) => window.W.view(D, 0.34), D);
      await save(`read-b${b + 1}-fish-${D}-${on ? 'on' : 'off'}-a`, await ev(() => window.W.shot()));
      await save(`read-b${b + 1}-fish-${D}-${on ? 'on' : 'off'}-b`, await ev(() => { const f = window.W.fish().group, was = f.visible; f.visible = false; const s = window.W.shot(); f.visible = was; return s; }));
      // a grown Tail-biter where the head is, the fish hidden
      const hb = await ev(() => { const g = window.__game, B = g.foes.biters.find((x) => (x.look || x.grade) !== 'young' && x.mesh) || g.foes.biters.find((x) => x.mesh); if (!B) return null;
        const f = window.W.fish().group; f.visible = false; const h = g.rig.joints[0]; B.mesh.visible = true; B.mesh.position.set(h.x, h.y, h.z); B.mesh.updateMatrixWorld(true);
        const a = window.W.shot(); B.mesh.visible = false; const c = window.W.shot(); f.visible = true; return { a, c, grade: B.look || B.grade || '' }; });
      if (hb) { await save(`read-b${b + 1}-biter-${D}-${on ? 'on' : 'off'}-a`, hb.a); await save(`read-b${b + 1}-biter-${D}-${on ? 'on' : 'off'}-b`, hb.c); }
      result.read.push({ band: b + 1, D, on, dist, biter: hb ? hb.grade : null });
    }
    // the rift: the fish put on the start's side, the camera behind it, the rift's middle D m off; points in it and on the shelf beside it, projected
    for (const D of [15, 25]) for (const on of [false, true]) {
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

  // ---- the caustics moving alone: the 1st band from above, 90 frames at 30 a second of the dive's clock, nothing else stepped
  await ev(() => { const g = window.__game; g.startRun(4242); window.W.calm(); g.sim(0.6, window.W.none()); g.run.time = 12.5; });
  await setWl(true); await ev(() => window.W.view(11, 1.25));
  fs.mkdirSync(path.join(OUT, 'flash'), { recursive: true });
  for (let i = 0; i < 90; i++) { const d = await ev((i) => { window.__game.run.time = 12.5 + i / 30; return window.W.shot(); }, i); fs.writeFileSync(path.join(OUT, 'flash', `f${String(i).padStart(3, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); }
  // the same view at the 1st band's close-up wide view
  await ev(() => window.W.view(9, 0.5)); fs.mkdirSync(path.join(OUT, 'flash2'), { recursive: true });
  for (let i = 0; i < 90; i++) { const d = await ev((i) => { window.__game.run.time = 12.5 + i / 30; return window.W.shot(); }, i); fs.writeFileSync(path.join(OUT, 'flash2', `f${String(i).padStart(3, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); }

  // ---- the switch and a dial, live through the Workbench button and the range input, and kept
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

  // ---- the library, with it on: no shader error
  await ev(() => window.__game.openLibrary('keeper')); await sleep(4000); await ev(() => window.__game.lib.close()); await sleep(500);
}
await page.close();
if (MODE === 'full') { // ---- the front page, with it on: wakes, dives, no shader error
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
