// Water light, lures and lamps (game/waterlight.js, WLIGHT.lamps): the item's own checks and pictures. One page a run, under the lock as every browser run.
//   node tools/lamps_check.mjs check  [--out out/lamps]   band 1 and 2 light nothing; on bands 3 to 5 never more than four, the nearest chosen (a lit one kept
//        against one a little nearer), each fading in and out over about half a second with no step, none whose light reaches a hunter's home;
//        a swim across each deep band (how often the four change, the most per-frame change of any light); the dial at 0 and the switch off: nothing
//        runs; the cost of choosing (µs a frame, in the page); every band, the library: no shader or console error
//   node tools/lamps_check.mjs shots  [--out out/lamps]   the contact sheet's stills (dial 0, 1, 1.5) and the angler's own body in its light at
//        8, 15 and 25 m (dial 0 and 1, with and without the body); `python3 tools/lamps_sheet.py out/lamps /home/claude/light3-sheet.jpg`
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const MODE = process.argv[2] || 'check';
const argOut = process.argv.indexOf('--out'); const OUT = path.resolve(argOut > 0 ? process.argv[argOut + 1] : 'out/lamps');
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const NM = path.resolve(import.meta.dirname, '..', 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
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
const launch = () => chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = []; const result = { mode: MODE, errors };
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); (result.checks ||= []).push({ name, ok, detail }); };
let browser = await launch(), ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
let page = null;
async function openPage() {
  page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 400)}`); console.log('[console]', t.slice(0, 400)); } });
  await page.addInitScript((WL_ON) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.wlight', JSON.stringify({ on: WL_ON, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 })); } catch {} }, process.env.WL_ON !== '0'); // (WL_ON=0: the switch off, for the repro)
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await sleep(500);
}
await openPage();
const ev = (fn, arg) => page.evaluate(fn, arg);
const setup = () => ev(() => { window.__hold = true; const g = window.__game, r = g.renderer, T = g.THREE;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.__bad = []; r.debug.onShaderError = (gl2, prog, vs, fs) => { const gl = gl2, src = gl.getShaderSource(fs) || ''; const rec = { lost: gl.isContextLost(), err: gl.getError(), patched: /uWlLampN/.test(src), chars: src.length, at: window.__stage || '', link: String(gl.getProgramInfoLog(prog)).slice(0, 300), fsLog: String(gl.getShaderInfoLog(fs)).slice(0, 300) }; window.__bad.push(rec); console.error('Shader Error (lamps_check hook) ' + JSON.stringify(rec)); };
  window.L = {
    none,
    // a band, fresh; hunters that bite put away (anglers kept unless `all`), hooks lifted
    band(b, all) { g.startRun(4242); if (b) g.enterFloor(b, false); for (const list of [g.foes.biters, g.foes.leeches || [], g.foes.mines || [], ...(all ? [g.foes.anglers || []] : [])]) for (const h of list) { h.alive = false; const o = h.mesh || h.group || h.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; g.sim(0.3, none()); g.snap(); r.render(g.scene, g.camera); return g.world.index; }, // (drawn once: the chooser reads the band's lamps at its first frame)
    // the dive's clock on by `s` seconds in frames of 1/60, each drawn (the lamps fade on the dive's clock), nothing else stepped
    tick(s, each) { const out = []; for (let t = 0; t < s - 1e-9; t += 1 / 60) { g.run.time += 1 / 60; r.render(g.scene, g.camera); if (each) out.push(each()); } return out; },
    lit: () => g.wlight.lamps.lit, U: g.wlight.uniforms,
    // every light the band has now, by distance from the head: the plants (as the chooser keeps them), live lures, swarms (bands 3 to 5), the Keeper's eyes
    all() { const w = g.world, h = g.rig.snout, wr = w.wrap, out = []; const add = (kind, x, y, z) => { const dx = wr(x - h.x), dz = wr(z - h.z); out.push({ kind, d: Math.hypot(dx, y - h.y, dz) }); };
      for (const [x, y, z] of g.wlight.lamps.world) add('plant', x, y, z);
      for (const a of g.foes.anglers || []) if (a.alive && a.glow) { const e = a.glow.matrixWorld.elements; add('lure', e[12], e[13], e[14]); }
      if (w.index >= 2) for (const sc of w.schools) if (sc.left > 0 && !sc.bloom) add('swarm', sc.x, sc.y || sc.hy, sc.z);
      return out.sort((a, b) => a.d - b.d); },
    put(x, y, z, yaw) { g.rig.reset(new T.Vector3(x, y, z), yaw); g.rig.speed = 0; g.snap(); },
    view(D, pitch, yaw) { const c = g.cam; c.pitch = pitch; if (yaw !== undefined) c.yaw = yaw; c.zoom = D / (c.dist * c.fit * c.k); for (let i = 0; i < 3; i++) { g.snap(); r.render(g.scene, g.camera); } },
    shot() { r.render(g.scene, g.camera); const c = document.createElement('canvas'); c.width = r.domElement.width; c.height = r.domElement.height; c.getContext('2d').drawImage(r.domElement, 0, 0); return c.toDataURL('image/png'); },
  };
});
await setup();
// a fresh page (in this software renderer, a page that has built a dozen bands fails to link programs on a 20 s swim across band 4, at 7f1103c and with
// the water light off too: so the swims and what follows each get a page of their own)
const fresh = async () => { const wl = await ev(() => localStorage.getItem('oarfish.wlight')); await browser.close().catch(() => {}); browser = await launch(); ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }); await openPage(); await setup(); void wl; }; // (a browser of its own: a third page in one browser could not get a WebGL context here)
const save = (name, data) => fs.writeFileSync(path.join(OUT, `${name}.png`), Buffer.from(data.replace(/^data:image\/png;base64,/, ''), 'base64'));

if (MODE === 'check') {
  // ---- bands 1 and 2: nothing lit, the loop skipped (uWlLampN 0); bands 3 to 5: at most four, the nearest
  const per = [];
  for (const b of [0, 1, 2, 3, 4]) {
    const r = await ev((b) => { const g = window.__game; window.L.band(b); window.L.tick(1); const lit = window.L.lit(), all = window.L.all(), D = g.wlight.lamps;
      const near = all.slice(0, 4).map((x) => x.d), dl = lit.map((x) => x.d).sort((a, b) => a - b);
      return { band: b + 1, n: window.L.U.uWlLampN.value, lit, sources: all.length, kinds: [...new Set(all.map((x) => x.kind))], nearest: near.map((x) => +x.toFixed(2)), litD: dl, plants: D.plants, dark: D.dark, cands: D.candidates }; }, b);
    per.push(r); console.log('band', JSON.stringify({ ...r, lit: r.lit.map((l) => `${l.kind}@${l.d}:${l.fade}`) }));
  }
  check('bands 1 and 2 light nothing (none chosen, the loop skipped: uWlLampN 0)', per[0].n === 0 && per[0].lit.length === 0 && per[1].n === 0 && per[1].lit.length === 0, JSON.stringify(per.slice(0, 2).map((p) => [p.n, p.lit.length])));
  check('bands 3 to 5: lights there, never more than four, each lit one among the nearest (no lit one farther than the 4th nearest / keep)', per.slice(2).every((p) => p.n === 1 && p.lit.length >= 1 && p.lit.length <= 4 && p.litD.every((d) => d <= p.nearest[Math.min(3, p.nearest.length - 1)] / 0.8 + 0.01)),
    JSON.stringify(per.slice(2).map((p) => ({ b: p.band, lit: p.litD, nearest: p.nearest, sources: p.sources, kinds: p.kinds }))));
  // ---- hunters' homes: no plant lamp whose light reaches one
  const homes = await ev(() => { const out = []; for (const b of [2, 3, 4]) { const g = window.__game; window.L.band(b); window.L.tick(0.1); const w = g.world, f = g.foes, P = g.wlight.lamps.world, R = g.WLIGHT.lamps.plant.radius + g.WLIGHT.lamps.home; let worst = 1e9, n = 0;
      for (const list of [f.biters, f.anglers, f.leeches, f.packs]) for (const h of list || []) if (h.home) { n++; for (const [x, , z] of P) worst = Math.min(worst, Math.hypot(w.wrap(x - h.home.x), w.wrap(z - h.home.z))); }
      out.push({ band: b + 1, homes: n, plants: P.length, dark: g.wlight.lamps.dark, nearest: +worst.toFixed(2), need: R }); } return out; });
  console.log('homes', JSON.stringify(homes));
  check('no lantern flower or lamp is lit whose light reaches a hunter\'s home (its radius and a metre)', homes.every((h) => h.nearest >= h.need), JSON.stringify(homes));
  // ---- fading: the fish put by a lone plant lamp far from the rest; it comes in over ~0.5 s with no step, then the fish taken far away and it goes out
  const fade = await ev(() => { window.__stage = 'fade'; const g = window.__game, L = window.L; L.band(3, true); const w = g.world, P = g.wlight.lamps.world;
    // a plant lamp with no other light within 14 m of it
    let pick = null; for (const p of P) { let alone = true; for (const q of P) if (q !== p && Math.hypot(w.wrap(q[0] - p[0]), w.wrap(q[2] - p[2])) < 14) { alone = false; break; } if (alone) { pick = p; break; } }
    if (!pick) pick = P[0];
    // first far off (nothing of it), then the head beside it
    const away = (k) => L.put(pick[0] + 60 * k, w.height(pick[0] + 60 * k, pick[2]) + 2, pick[2], 0);
    away(1); L.tick(1.2);
    L.put(pick[0] + 2, w.height(pick[0] + 2, pick[2]) + 1.5, pick[2], 0);
    const rec = (tag) => () => { const l = g.wlight.lamps.lit.find((x) => x.kind === 'plant' && Math.abs(w.wrap(x.x - pick[0])) < 0.01 && Math.abs(w.wrap(x.z - pick[2])) < 0.01); const C = L.U.uWlLampC.value; let mag = 0; for (const c of C) mag = Math.max(mag, c.x + c.y + c.z); return { tag, fade: l ? l.fade : 0, n: g.wlight.lamps.lit.length, mag }; };
    const up = L.tick(1.6, rec('in'));
    away(-1);
    const down = L.tick(1.6, rec('out'));
    return { pick, up, down }; });
  const ups = fade.up.map((x) => x.fade), downs = fade.down.map((x) => x.fade);
  const upFrom = ups.findIndex((f) => f > 0), downFrom = downs.findIndex((f) => f < 1); // (it is found at the next gathering, up to `every` 0.25 s after the fish arrives)
  const firstFull = ups.findIndex((f) => f >= 1) - upFrom + 1, stepsUp = ups.slice(1).map((f, i) => f - ups[i]), stepsDown = downs.slice(1).map((f, i) => downs[i] - f);
  const goneAt = downs.findIndex((f) => f <= 0) - downFrom + 1;
  result.fade = { ups, downs, firstFull, goneAt };
  console.log('fade in', ups.map((f) => f.toFixed(2)).join(' ')); console.log('fade out', downs.map((f) => f.toFixed(2)).join(' '));
  check('a lamp coming into the four fades in over about half a second (from its first frame lit to full 0.4 to 0.6 s), never a step of more than a frame\'s share; leaving, fades out as long and is let go', firstFull >= 24 && firstFull <= 36 && Math.max(...stepsUp) <= 1 / 30 + 1e-3 && goneAt >= 24 && goneAt <= 36 && Math.max(...stepsDown) <= 1 / 30 + 1e-3, JSON.stringify({ firstFull, goneAt, maxUp: Math.max(...stepsUp), maxDown: Math.max(...stepsDown) }));
  // ---- a swim across each deep band: the four never more than four; how often they change; the largest change of any light's colour in one frame
  const swims = [];
  for (const b of [2, 3, 4]) {
    await fresh();
    const s = await ev((b) => { window.__stage = `swim${b + 1}`; const g = window.__game, L = window.L; L.band(b, false); let changes = 0, prev = null, maxStep = 0, maxSum = 0, last = L.U.uWlLampC.value.map((c) => c.clone()), maxN = 0, sum = 0, frames = 0;
      const us0 = g.wlight.lamps.us, f0 = g.wlight.lamps.frames;
      for (let i = 0; i < 20 * 30; i++) { // 20 s at 30 frames a second, swimming on and turning slowly
        const a = i / 300; g.sim(1 / 30, { ...L.none(), dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); g.renderer.render(g.scene, g.camera);
        const lit = g.wlight.lamps.lit, key = lit.map((l) => `${l.kind}${Math.round(l.x)},${Math.round(l.z)}`).sort().join('|'); maxN = Math.max(maxN, lit.length); sum += lit.length; frames++;
        if (prev !== null && key !== prev) changes++; prev = key;
        L.U.uWlLampC.value.forEach((c, j) => { maxSum = Math.max(maxSum, c.x + c.y + c.z); maxStep = Math.max(maxStep, Math.abs(c.x - last[j].x) + Math.abs(c.y - last[j].y) + Math.abs(c.z - last[j].z)); last[j].copy(c); }); }
      return { band: b + 1, maxN, mean: +(sum / frames).toFixed(2), changes, maxStep: +maxStep.toFixed(4), maxSum: +maxSum.toFixed(4), share: +(maxStep / Math.max(maxSum, 1e-6)).toFixed(3), us: +((g.wlight.lamps.us - us0) / (g.wlight.lamps.frames - f0)).toFixed(2), bad: window.__bad.length }; }, b);
    swims.push(s); console.log('swim', JSON.stringify(s));
  }
  result.swims = swims;
  check('a 20 s swim across bands 3, 4 and 5: never more than four lit; no light\'s colour changes in one frame (1/30 s) by more than a fade\'s steepest frame share (0.1) of the brightest any light was', swims.every((s) => s.maxN <= 4 && s.share <= 0.1 + 1e-3 && !s.bad), JSON.stringify(swims));
  // ---- cost of choosing: the chooser alone, in the page, 3000 frames on band 5 (µs a frame), and whether a frame makes anything (heap before and after)
  await fresh();
  const cost = await ev(() => { window.__stage = 'cost'; const g = window.__game, L = window.L; L.band(4); L.tick(0.5); const lamps = g.wlight.lamps, w = g.wlight, cam = g.camera;
    const t0 = performance.now(); for (let i = 0; i < 3000; i++) { g.run.time += 1 / 60; w.frame(cam); } const all = (performance.now() - t0) * 1000 / 3000;
    return { frameUs: +all.toFixed(2), inChooser: +(lamps.us / lamps.frames).toFixed(2) }; });
  result.cost = cost; console.log('cost', JSON.stringify(cost));
  check('choosing costs a few microseconds a frame (the whole water light frame() on band 5, here, under 25 µs)', cost.frameUs < 25, JSON.stringify(cost));
  // ---- the dial at 0, and the switch off: nothing of it runs
  const off = await ev(() => { window.__stage = 'off'; const g = window.__game, L = window.L; L.band(3); L.tick(0.6); const a = { n: L.U.uWlLampN.value, lit: L.lit().length };
    g.wlight.set('lamp', 0); L.tick(0.1); const b = { n: L.U.uWlLampN.value, lit: L.lit().length };
    g.wlight.set('lamp', 1); L.tick(0.6); const f0 = g.wlight.lamps.frames; g.wlight.set('on', false); L.tick(0.5); const c = { frames: g.wlight.lamps.frames - f0 }; g.wlight.set('on', true); L.tick(0.6);
    return { a, b, c, kept: JSON.parse(localStorage.getItem('oarfish.wlight')) }; });
  console.log('off', JSON.stringify(off));
  check('the dial at 0: nothing drawn, the loop skipped (what was chosen held as it was); the switch off: the chooser does not run at all; the dial kept as "lamp"', off.a.n === 1 && off.b.n === 0 && off.c.frames === 0 && off.kept.lamp === 1, JSON.stringify(off));
  // ---- the dial in the Workbench
  const dial = await ev(() => { const el = document.getElementById('dev-wlight-lamp'); if (!el) return null; el.value = '0.5'; el.dispatchEvent(new Event('input', { bubbles: true })); const s = window.__game.wlight.state.lamp, kept = JSON.parse(localStorage.getItem('oarfish.wlight')).lamp;
    el.value = '1'; el.dispatchEvent(new Event('input', { bubbles: true })); return { label: el.parentElement.querySelector('label')?.textContent, min: el.min, max: el.max, s, kept, labels: [...document.querySelectorAll('#dev-wlight-dials label')].map((l) => l.textContent) }; });
  check('the Workbench dial "Lures and lamps", 0 to 1.5, last under the other water light dials, live and kept', dial && dial.label === 'Lures and lamps' && dial.min === '0' && dial.max === '1.5' && dial.s === 0.5 && dial.kept === 0.5 && dial.labels.at(-1) === 'Lures and lamps', JSON.stringify(dial));
  // ---- the library with it on
  await ev(() => { window.__stage = 'library'; });
  await ev(() => window.__game.openLibrary('angler')); await sleep(4000); await ev(() => window.__game.lib.close()); await sleep(500);
}

if (MODE === 'debug') { // the swim across band 4, with the switch as DBG says (off, dial0, on, prev: the commit's own wl as it was): does the GPU process hold?
  const how = process.env.DBG || 'on';
  const d = await ev((how) => { const g = window.__game, r = g.renderer, gl = r.getContext(), L = window.L; let lostAt = null, firstBad = null, i = 0;
    r.domElement.addEventListener('webglcontextlost', () => { lostAt = i; });
    window.__bad.length = 0;
    if (how === 'off') g.wlight.set('on', false); if (how === 'dial0') g.wlight.set('lamp', 0);
    L.band(3, false); const P0 = g.renderer.info.programs.length;
    for (i = 0; i < 20 * 30; i++) { const a = i / 300; g.sim(1 / 30, { ...L.none(), dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); r.render(g.scene, g.camera); if (window.__bad.length && firstBad === null) firstBad = { i, pos: g.rig.snout.toArray().map((v) => +v.toFixed(1)) }; }
    return { how, lostAt, firstBad, bad: window.__bad.length, programs: [P0, g.renderer.info.programs.length], lost: gl.isContextLost(), pos: g.rig.snout.toArray().map((v) => +v.toFixed(1)) }; }, how);
  console.log('debug', JSON.stringify(d));
}
if (MODE === 'repro') { // the check's sequence of bands and swims with nothing of the lamps read (for a copy without them, GAME_ROOT): do programs still link?
  const d = await ev(() => { const g = window.__game, r = g.renderer, L = window.L, out = [];
    const swim = (b) => { L.band(b, false); for (let i = 0; i < 600; i++) { const a = i / 300; g.sim(1 / 30, { ...L.none(), dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); r.render(g.scene, g.camera); } out.push([b + 1, window.__bad.length, r.info.programs.length]); };
    for (const b of [0, 1, 2, 3, 4]) { L.band(b); for (let i = 0; i < 60; i++) { g.run.time += 1 / 60; r.render(g.scene, g.camera); } }
    for (const b of [2, 3, 4]) L.band(b); L.band(3, true); for (let i = 0; i < 200; i++) { g.run.time += 1 / 60; r.render(g.scene, g.camera); }
    for (const b of [2, 3, 4]) swim(b); return { out, bad: window.__bad.length }; });
  console.log('repro', JSON.stringify(d));
}
if (MODE === 'shots') {
  const dials = async (name, ks = [0, 1]) => { for (const k of ks) { await ev((k) => { window.__game.wlight.set('lamp', k); window.L.tick(1 / 60); }, k); save(`${name}-k${k}`, await ev(() => window.L.shot())); } await ev(() => window.__game.wlight.set('lamp', 1)); };
  // the fish D m before a point, looking at it, the adventure camera behind; settle: the lamps faded in
  const frame = (o) => ev((o) => { const g = window.__game, L = window.L, w = g.world, a = o.yaw, x = o.x - Math.sin(a) * o.D, z = o.z - Math.cos(a) * o.D;
    L.put(x, Math.max(w.height(x, z) + (o.up ?? 1.6), o.y ?? -1e9), z, a); g.sim(0.05, L.none()); L.view(o.cam ?? 6, o.pitch ?? 0.22, a + Math.PI); L.tick(0.9); L.view(o.cam ?? 6, o.pitch ?? 0.22, a + Math.PI); return { lit: L.lit().map((l) => `${l.kind}:${l.d}`), all: L.all().filter((s) => s.d < 30).length }; }, o);
  const info = {};
  // 1, 2. an angler's lure near stone, bands 3 and 4: the angler on its plinth or open spot, the fish 7 m off, coming at it
  for (const b of [2, 3]) {
    const a = await ev((b) => { const g = window.__game; window.L.band(b); const f = g.foes.anglers.filter((x) => x.alive); const w = g.world;
      // the angler with the most stone round it (solids within 6 m)
      let best = null, bs = -1; for (const A of f) { let s = 0; for (const c of w.solids) if (Math.hypot(w.wrap(c.x - A.home.x), w.wrap(c.z - A.home.z)) < 6) s++; if (s > bs) { bs = s; best = A; } }
      if (!best) return null; for (const A of f) if (A !== best) { A.alive = false; A.group.visible = false; } return { x: best.home.x, y: best.home.y, z: best.home.z, stone: bs }; }, b);
    if (!a) continue;
    info[`lure-b${b + 1}`] = await frame({ x: a.x, z: a.z, y: a.y - 0.5, yaw: 0.6, D: 7, cam: 6.5, pitch: 0.2 });
    await dials(`lure-b${b + 1}`, b === 2 ? [0, 1, 1.5] : [0, 1]);
  }
  // 3. a lanternfish swarm passing a ruin (band 4): the nearest swarm's home moved beside a column, and let drift there
  { const s = await ev(() => { const g = window.__game; window.L.band(3); const w = g.world; let col = null, bd = 1e9;
      for (const c of w.solids) { const h = (c.top ?? 0) - w.height(c.x, c.z); if (h > 3 && h < 9) { const d = Math.hypot(w.wrap(c.x - w.spawn.x), w.wrap(c.z - w.spawn.z)); if (d > 20 && d < bd) { bd = d; col = c; } } }
      const sc = w.schools.filter((x) => x.left > 6 && !x.bloom).sort((a, b) => b.left - a.left)[0]; if (!col || !sc) return null;
      const x = col.x + 2.4, z = col.z + 1; Object.assign(sc, { hx: x, hz: z, x, z, r: 0.5 }); sc.hy = w.height(x, z) + 2.2;
      window.L.put(x - 9, w.height(x - 9, z) + 2, z, Math.PI / 2); g.sim(4, window.L.none()); return { x: col.x, z: col.z, sx: sc.x, sz: sc.z }; });
    if (s) { info.swarm = await frame({ x: s.x, z: s.z, yaw: Math.PI / 2 + 0.25, D: 9, cam: 6, pitch: 0.2 }); await dials('swarm-b4', [0, 1, 1.5]); } }
  // 4, 5. a lantern flower or grown lamp by a ruin, bands 4 and 5
  for (const b of [3, 4]) {
    const p = await ev((b) => { const g = window.__game; window.L.band(b, true); window.L.tick(0.1); const w = g.world, P = g.wlight.lamps.world; let best = null, bs = 1e9;
      for (const q of P) for (const c of w.solids) { const h = (c.top ?? 0) - w.height(c.x, c.z); if (h < 2.2) continue; const d = Math.hypot(w.wrap(c.x - q[0]), w.wrap(c.z - q[2])); if (d > 1.2 && d < bs) { bs = d; best = { x: q[0], y: q[1], z: q[2], cx: c.x, cz: c.z, d }; } }
      return best; }, b);
    if (p) { info[`plant-b${b + 1}`] = await frame({ x: (p.x + p.cx) / 2, z: (p.z + p.cz) / 2, yaw: Math.atan2(p.cx - p.x, p.cz - p.z) + 1.2, D: 7, cam: 5, pitch: 0.25 }); await dials(`plant-b${b + 1}`); }
  }
  // 6. the spiral colonnade's corridor (band 4)
  { const l = await ev(() => { const g = window.__game; window.L.band(3); const lm = g.world.landmark; if (!lm?.mid) return null; const a = lm.mid(0.16), b2 = lm.mid(0.32); return { x: a.x, z: a.z, yaw: Math.atan2(b2.x - a.x, b2.z - a.z) }; });
    if (l) { info.colonnade = await frame({ x: l.x, z: l.z, yaw: l.yaw, D: 0.01, cam: 4.2, pitch: 0.12, up: 2.2 }); await dials('colonnade-b4'); } }
  // 7. the Keeper's basin (band 3): the fish 15 m from him, looking at him
  { const k = await ev(() => { const g = window.__game; window.L.band(2); const G = g.guard; if (!G?.mesh) return null; const c = G.mesh.getWorldPosition(new g.THREE.Vector3()); return { x: c.x, z: c.z }; });
    if (k) { info.keeper = await frame({ x: k.x, z: k.z, yaw: 0.9, D: 10, cam: 5, pitch: 0.12, up: 2.5 }); await dials('keeper-b3'); } }
  // 8. five or more lights in sight: the rows of lantern flowers on band 3, four of them lit
  { const r = await ev(() => { const g = window.__game; window.L.band(2, true); const rows = g.world.spots.glowRows; if (!rows?.length) return null; let x = 0, z = 0; for (const [a, b] of rows) { x += a; z += b; } return { x: x / rows.length, z: z / rows.length, n: rows.length }; });
    if (r) { info.rows = await frame({ x: r.x, z: r.z, yaw: 2.2, D: 9, cam: 9, pitch: 0.45 }); info.rows.rowsN = r.n; await dials('rows-b3', [0, 1, 1.5]); } }
  // the angler's own body in its light: 8, 15 and 25 m, dial 0 and 1, with and without the body (the lure and its light stay in both)
  const angl = {};
  for (const b of [2, 3, 4]) {
    const a = await ev((b) => { const g = window.__game; window.L.band(b); const f = g.foes.anglers.filter((x) => x.alive); if (!f.length) return null; const A = f[0]; for (const B of f) if (B !== A) { B.alive = false; B.group.visible = false; } return { x: A.home.x, y: A.home.y, z: A.home.z }; }, b);
    if (!a) continue;
    for (const D of [8, 15, 25]) {
      await ev(([a, D]) => { const g = window.__game, L = window.L, w = g.world, yaw = 0.6, x = a.x - Math.sin(yaw) * 4, z = a.z - Math.cos(yaw) * 4; L.put(x, Math.max(w.height(x, z) + 1.5, a.y - 1), z, yaw); g.sim(0.05, L.none()); L.view(D, 0.3, yaw + Math.PI); L.tick(0.9); L.view(D, 0.3, yaw + Math.PI); }, [a, D]);
      for (const k of [0, 1]) {
        const s = await ev((k) => { const g = window.__game, f = window.__sight.fish().group, A = g.foes.anglers.find((x) => x.alive); g.wlight.set('lamp', k); window.L.tick(1 / 60); f.visible = false; const body = A.actor.body; const sa = window.L.shot(); body.visible = false; const sb = window.L.shot(); body.visible = true; f.visible = true;
          return { sa, sb, d: +g.camera.position.distanceTo(A.group.position).toFixed(1) }; }, k);
        save(`angler-b${b + 1}-${D}-k${k}-a`, s.sa); save(`angler-b${b + 1}-${D}-k${k}-b`, s.sb); angl[`b${b + 1}-${D}`] = s.d;
      }
      await ev(() => window.__game.wlight.set('lamp', 1));
    }
  }
  // the flash measure (tools/flash_count.py, as for the caustics): the rows of lantern flowers on band 3, the camera held still and the fish hidden; the head
  // (what the four are chosen by) moved every second between the two ends of the rows, 12 m apart, so the four are changed again and again: far more
  // often than a swim does. 120 frames at 30 a second of the dive's clock, nothing else stepped
  { const ok = await ev(() => { const g = window.__game, L = window.L; L.band(2, true); const rows = g.world.spots.glowRows; if (!rows?.length) return false; const w = g.world;
      let x = 0, z = 0; for (const [a, b] of rows) { x += a; z += b; } x /= rows.length; z /= rows.length; const yaw = 2.2;
      L.put(x - Math.sin(yaw) * 9, w.height(x, z) + 1.6, z - Math.cos(yaw) * 9, yaw); g.sim(0.05, L.none()); L.view(9, 0.45, yaw + Math.PI); L.tick(1);
      window.__rowsEnds = [rows[0], rows[rows.length - 1]]; window.__sight.fish().group.visible = false; return true; });
    if (ok) { fs.mkdirSync(path.join(OUT, 'flash'), { recursive: true });
      for (let i = 0; i < 120; i++) { const d = await ev((i) => { const g = window.__game, w = g.world, e = window.__rowsEnds[Math.floor(i / 30) % 2];
          if (i % 30 === 0) g.rig.reset(new g.THREE.Vector3(e[0], w.height(e[0], e[1]) + 1.5, e[1]), g.rig.yaw); // (no snap: the camera stays where it is)
          window.__sight.fish().group.visible = false; for (let k = 0; k < 2; k++) { g.run.time += 1 / 60; g.renderer.render(g.scene, g.camera); } return window.L.shot(); }, i);
        fs.writeFileSync(path.join(OUT, 'flash', `f${String(i).padStart(3, '0')}.png`), Buffer.from(d.split(',')[1], 'base64')); }
      await ev(() => { window.__sight.fish().group.visible = true; }); } }
  result.info = info; result.angler = angl; console.log('info', JSON.stringify(info)); console.log('angler distances', JSON.stringify(angl));
}

console.log('bad', JSON.stringify(await ev(() => window.__bad.slice(0, 6))));
const shaderErr = errors.filter((e) => /Shader|WebGLProgram|GLSL|ERROR:/i.test(e));
check(`no shader compile error and no console error (${MODE}: every band${MODE === 'check' ? ', the library' : ''})`, !errors.length, JSON.stringify({ shader: shaderErr.slice(0, 3), all: errors.slice(0, 5) }));
fs.writeFileSync(path.join(OUT, `${MODE}.json`), JSON.stringify(result, null, 1));
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
