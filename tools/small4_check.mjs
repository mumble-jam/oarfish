// The checks of small4 (the owner's call of 4 Dec, five small changes), and the pictures for its contact sheet:
//   node tools/small4_check.mjs [toggle reach streaks dots shells] [--shots] [--perf]      (under the lock, as every browser run; CHROME=/usr/bin/google-chrome here)
//   1 toggle   Settings "Keep the oarfish straight": off as shipped, kept; off, a view tilted down takes the swimming fish down; on, it holds its depth,
//              on keys and a controller (adventure camera), both mouse buttons (the plate) and a touch stick, and it still turns in every one; Rise still rises
//   2 reach    the Workbench's "Render distance (a test)": the fog's far edge, the camera's far plane, the dressing's circle, the currents' far edge and the
//              places that hide by the fog all go with it, live; kept over a reload. --perf: a drawn frame and the dive's step at 0.5, 1, 2 and 3 on bands 1 and 4
//   3 streaks  the streaks at half strength as shipped; the Workbench's "Current streaks" at 0, 50 and 100 sets them (the other looks untouched), live, kept
//   4 dots     white dots fly from the snout to the gauge's growing end and land there, the gauge ticking, at 1440x900, 844x390 and 390x844 (touch), in
//              both hint looks; none while paused or in an ending; under reduced motion none fly and the gauge pulses
//   5 shells   no shell's words outside the octopus's label (the pick-up card, the new-kind card, Shells worn, the hidden list, the library, the stall);
//              at his dishes the label is the name and one Worn and one Shed line; the stall still sells (the chip, the price rings, a real R)
// --shots: out/small4/*.png for tools/small4_sheet.py (and the streak stills it measures)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { batch2Helpers } from './batch2_checks.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), GAME = process.env.GAME_ROOT || ROOT; // GAME_ROOT: serve another checkout's game (the 'before' part's stills), this one's node_modules
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(GAME, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const t0 = Date.now();
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const args = process.argv.slice(2), parts = args.filter((a) => !a.startsWith('--')), want = (p) => (!parts.length && p !== 'before') || parts.includes(p);
const shots = args.includes('--shots'), perf = args.includes('--perf');
const OUT = path.resolve(ROOT, 'out/small4'); fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function open({ w = 1440, h = 900, touch = false, calm = false, mode = 'point', fresh = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: touch, isMobile: touch, reducedMotion: calm ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log('[error]', m.text().slice(0, 300)); });
  await page.addInitScript(() => { window.__noNursery = true; });
  if (fresh) await page.addInitScript((mode) => { try { if (!sessionStorage.getItem('s4')) { sessionStorage.setItem('s4', '1'); for (const k of ['oarfish.reach', 'oarfish.streaks']) localStorage.removeItem(k); const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); delete f.straight; localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode })); } } catch {} }, mode);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  const ev = (fn, a) => page.evaluate(fn, a);
  await prep(ev);
  return { page, ctx, ev };
}
// the page's helpers (again after a reload)
async function prep(ev) {
  await ev(() => { window.__hold = true; const g = window.__game; g.teach.on = false; const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }, idle(s) { g.sim(s, none()); }, chip: () => document.getElementById('prompt').textContent,
      calm(seed = 4242, segs = 14) { g.startRun(seed); g.run.hush = 0; for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.run.safe = 1e9; g.sim(0.1, none()); } }; });
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (page, name) => { if (!shots) return; await frame(page); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };

// ================================================================ 1. Keep the oarfish straight
if (want('toggle')) {
  const { page, ctx, ev } = await open({ mode: 'look' });
  // a swim of 1.5 s from open water, the view held tilted (`pitch`), the input by `how`; returns how far it went down and how far it turned
  const defS4 = () => ev(() => { const g = window.__game;
    window.S4 = { start() { window.T.calm(4242, 14); const w = g.world, s = w.spawn, x = s.x + 6, z = s.z + 6, y = Math.min(w.height(x, z) + 7, w.ceiling - 3); window.T.put(x, y, z, 0); g.cam.yaw = Math.PI; g.cam.ease = null; g.sim(0.05, window.T.none()); return y; },
      swim(pitch, secs = 1.5, turn = 0) { const y0 = g.rig.pos.y, yaw0 = g.rig.yaw; for (let t = 0; t < secs; t += 1 / 60) { g.cam.pitch = pitch; g.cam.ease = null; if (turn) g.cam.yaw += turn / 60; g.sim(1 / 60); }
        return { dy: +(g.rig.pos.y - y0).toFixed(2), turned: +Math.abs(Math.atan2(Math.sin(g.rig.yaw - yaw0), Math.cos(g.rig.yaw - yaw0))).toFixed(2), speed: +g.rig.speed.toFixed(2) }; } }; });
  await defS4();
  const setStraight = (on) => ev((on) => { const b = document.getElementById('f-straight'); window.__game.setPaused(true); window.__leaf?.show?.('settings'); if (b.checked !== on) b.click(); window.__game.setPaused(false); return { box: b.checked, feel: window.__game.feel.straight, kept: JSON.parse(localStorage.getItem('oarfish.feel')).straight }; }, on);
  const s0 = await ev(() => ({ box: document.getElementById('f-straight').checked, feel: window.__game.feel.straight, row: document.getElementById('f-straight-row')?.closest('.ch')?.dataset.ch, name: document.querySelector('#f-straight-row .nm')?.textContent, after: document.getElementById('f-straight-row')?.previousElementSibling?.classList.contains('mouse') }));
  check('Settings has "Keep the oarfish straight" under Controls, after the Camera row, off as shipped', s0.box === false && s0.feel === false && s0.row === 'settings' && s0.name === 'Keep the oarfish straight' && s0.after, JSON.stringify(s0));
  const out = {};
  // keys, adventure camera: W held (the ramp: real keys), the view tilted down (LOOK_LEVEL 0.34; 1.0 is well past the dead zone), then turned
  for (const on of [false, true]) { await setStraight(on); await ev(() => { window.__game.setMode('look'); window.S4.start(); });
    await page.keyboard.down('KeyW'); out[`keys${on ? 'On' : 'Off'}`] = await ev(() => window.S4.swim(1.0)); out[`keysTurn${on ? 'On' : 'Off'}`] = await ev(() => window.S4.swim(0.34, 1.5, 1.6)); await page.keyboard.up('KeyW'); }
  // Rise still rises with the switch on
  { await setStraight(true); await ev(() => window.S4.start()); const rise = await ev(() => window.__game.binds.keys.rise[0]); await page.keyboard.down('KeyW'); await page.keyboard.down(rise); out.rise = await ev(() => window.S4.swim(1.0)); await page.keyboard.up(rise); await page.keyboard.up('KeyW'); }
  // a controller (a stub of the Gamepad API), adventure camera
  await ev(() => { const pad = { id: 'Xbox Wireless Controller (STANDARD GAMEPAD)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) }; window.fakePad = pad; Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true }); });
  for (const on of [false, true]) { await setStraight(on); out[`pad${on ? 'On' : 'Off'}`] = await ev(() => { window.S4.start(); window.fakePad.axes[1] = -1; const a = window.S4.swim(1.0); const b = window.S4.swim(0.34, 1.5, 1.6); window.fakePad.axes[1] = 0; return { ...a, turn: b.turned, dev: window.__game.dev }; }); }
  await ev(() => Object.defineProperty(navigator, 'getGamepads', { value: () => [null, null, null, null], configurable: true }));
  // the mouse on the plate, both buttons held (forward where the view points), the view tilted down from PLATE_LEVEL 0.56
  for (const on of [false, true]) { await setStraight(on); await ev(() => { window.__game.setMode('point'); window.S4.start(); });
    await page.mouse.move(720, 450); await page.mouse.down({ button: 'left' }); await page.mouse.down({ button: 'right' });
    out[`mouse${on ? 'On' : 'Off'}`] = await ev(() => window.S4.swim(1.25)); out[`mouseTurn${on ? 'On' : 'Off'}`] = await ev(() => window.S4.swim(0.56, 1.5, 1.6));
    await page.mouse.up({ button: 'right' }); await page.mouse.up({ button: 'left' }); }
  console.log('      ', JSON.stringify(out));
  const down = (r) => r.dy < -0.8, level = (r) => Math.abs(r.dy) < 0.35;
  check('off (as shipped), a view tilted down takes the fish down: keys, controller, both mouse buttons', down(out.keysOff) && down(out.padOff) && down(out.mouseOff), JSON.stringify({ k: out.keysOff, p: out.padOff, m: out.mouseOff }));
  check('on, the same swim holds its depth: keys, controller, both mouse buttons', level(out.keysOn) && level(out.padOn) && level(out.mouseOn) && out.keysOn.speed > 1 && out.padOn.speed > 1 && out.mouseOn.speed > 1, JSON.stringify({ k: out.keysOn, p: out.padOn, m: out.mouseOn }));
  check('on, the fish still turns with the view (keys, controller, both mouse buttons), as much as off', out.keysTurnOn.turned > 1 && out.padOn.turn > 1 && out.mouseTurnOn.turned > 1 && Math.abs(out.keysTurnOn.turned - out.keysTurnOff.turned) < 0.5, JSON.stringify({ k: [out.keysTurnOff.turned, out.keysTurnOn.turned], p: [out.padOff.turn, out.padOn.turn], m: [out.mouseTurnOff.turned, out.mouseTurnOn.turned] }));
  check('on, Rise still rises', out.rise.dy > 0.8, JSON.stringify(out.rise));
  // kept over a reload
  { await setStraight(true); await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
    const s = await ev(() => ({ box: document.getElementById('f-straight').checked, feel: window.__game.feel.straight })); check('the switch is kept over a reload', s.box && s.feel, JSON.stringify(s)); await prep(ev); await defS4();
    await ev(() => { window.__hold = true; const b = document.getElementById('f-straight'); window.__game.setPaused(true); window.__leaf.show('settings'); b.click(); window.__game.setPaused(false); }); }
  // the pictures: the adventure camera looking down and up, the switch off and on, the same pitch, mid-swim
  if (shots) for (const [pitch, tag] of [[1.0, 'down'], [-0.15, 'up']]) for (const on of [false, true]) {
    await setStraight(on); await ev(() => { window.__hold = true; window.__game.setMode('look'); window.S4.start(); }); await page.keyboard.down('KeyW'); await ev((p) => window.S4.swim(p, 1.2), pitch); await page.keyboard.up('KeyW'); await shot(page, `straight-${tag}-${on ? 'on' : 'off'}`); }
  await ctx.close();
  // touch: twin thumbs on the plate; the stick swims and turns the same either way (a touch screen never aimed the fish with the view's tilt)
  { const { page, ctx, ev } = await open({ w: 844, h: 390, touch: true }); const cdp = await ctx.newCDPSession(page);
    const T = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts });
    const res = {};
    for (const on of [false, true]) {
      await ev((on) => { const g = window.__game; g.feel.straight = on; window.T.calm(4242, 14); const w = g.world, s = w.spawn, x = s.x + 6, z = s.z + 6; window.T.put(x, Math.min(w.height(x, z) + 7, w.ceiling - 3), z, 0); g.cam.yaw = Math.PI; g.cam.ease = null; }, on);
      await T('touchStart', [{ x: 150, y: 260, id: 1, radiusX: 8, radiusY: 8, force: 1 }]); for (let i = 1; i <= 4; i++) { await T('touchMove', [{ x: 150, y: 260 - 15 * i, id: 1, radiusX: 8, radiusY: 8, force: 1 }]); await sleep(16); }
      const a = await ev(() => { const g = window.__game, y0 = g.rig.pos.y, yaw0 = g.rig.yaw; g.cam.pitch = 1.0; g.sim(1.2); return { dy: +(g.rig.pos.y - y0).toFixed(2), speed: +g.rig.speed.toFixed(2), yaw0 }; });
      for (let i = 1; i <= 4; i++) { await T('touchMove', [{ x: 150 + 15 * i, y: 200, id: 1, radiusX: 8, radiusY: 8, force: 1 }]); await sleep(16); }
      const b = await ev((yaw0) => { const g = window.__game; g.sim(1.2); return +Math.abs(Math.atan2(Math.sin(g.rig.yaw - yaw0), Math.cos(g.rig.yaw - yaw0))).toFixed(2); }, a.yaw0);
      await T('touchEnd', [{ x: 210, y: 200, id: 1 }]); res[on ? 'on' : 'off'] = { ...a, turned: b };
    }
    check('a touch stick swims and turns the same with the switch off and on (no tilt aims the fish on touch)', res.off.speed > 0.8 && res.on.speed > 0.8 && res.off.turned > 0.6 && res.on.turned > 0.6 && Math.abs(res.on.dy - res.off.dy) < 0.3, JSON.stringify(res));
    await ctx.close(); }
}

// ================================================================ 2. Render distance (a test)
if (want('reach')) {
  const { page, ctx, ev } = await open({ mode: 'point' });
  const at = (k, band = 0) => ev(({ k, band }) => { const g = window.__game; g.setReach(k); if (g.run.floor !== band) g.enterFloor(band, false); g.sim(0.3, window.T.none());
    return { k: g.REACH.k, fog: +g.scene.fog.far.toFixed(1), near: +g.scene.fog.near.toFixed(1), camFar: +g.camera.far.toFixed(1), d: +g.camera.position.distanceTo(g.rig.joints[0]).toFixed(1), own: g.world.floor.fog[1] }; }, { k, band });
  await ev(() => window.T.calm(4242, 14));
  const s = [], s4 = [];
  for (const k of [1, 0.5, 2, 3]) s.push(await at(k, 0));
  for (const k of [1, 0.5, 2, 3]) s4.push(await at(k, 3));
  console.log('      band 1', JSON.stringify(s)); console.log('      band 4', JSON.stringify(s4));
  const fogOk = (L) => { const b = L[0]; return L.every((r) => Math.abs((r.fog - b.fog) - (r.k - 1) * b.own) < 1.5 && r.camFar >= r.fog + 10 && Math.abs(r.camFar - Math.max(260 * r.k, r.fog + 12)) < 2); };
  check('the fog\'s far edge goes out by the band\'s own distance times the setting (0.5 to 3), and the camera\'s far plane goes with it and stays past the fog, on bands 1 and 4', fogOk(s) && fogOk(s4) && s[0].camFar === 260, '');
  // the dressing's circle and the places that hide by the fog (the sand flat), and the currents' far edge (band 2)
  const c = await ev(() => { const g = window.__game, out = {}; g.enterFloor(0, false); const sf = g.world.quiet?.sandflat; if (!sf) return { none: true };
    for (const k of [1, 3]) { g.setReach(k); const a = Math.atan2(sf.x - g.world.spawn.x, sf.z - g.world.spawn.z), dist = 75, x = sf.x - Math.sin(a) * dist, z = sf.z - Math.cos(a) * dist; window.T.put(x, g.world.height(x, z) + 3, z, a); g.cam.yaw = a + Math.PI; g.cam.ease = null; g.sim(0.6, window.T.none());
      const root = g.scene.getObjectByName('sandflat'); out[k] = { fog: +g.scene.fog.far.toFixed(1), seen: root ? root.visible : null, camToFlat: +Math.hypot(g.camera.position.x - sf.x, g.camera.position.z - sf.z).toFixed(1), R: sf.R }; }
    g.enterFloor(1, false); g.sim(0.3, window.T.none()); const fx = window.__currents?.cur?.fx; for (const k of [1, 2]) { g.setReach(k); g.sim(0.05, window.T.none()); out[`cur${k}`] = fx ? fx.streaks.material.uniforms.uFar.value : null; }
    g.setReach(1); return out; });
  console.log('      places', JSON.stringify(c));
  check('the places that hide by the fog follow it (the sand flat, 75 m off, hidden at 1 where it is past the fog, drawn at 3 where it is inside), and the currents\' far edge goes with it', c.none || (c[1].seen === (c[1].camToFlat < c[1].fog + c[1].R) && c[3].seen === true && c.cur2 === 2 * c.cur1), JSON.stringify(c));
  // live, through the dial itself, and kept
  { const s = await ev(() => { const g = window.__game, out = {}; g.setPaused(true); window.__leaf.show('work'); window.__bench?.reveal?.('dev-measure'); const r = document.getElementById('dev-reach'); out.found = !!r; out.where = r?.closest('.b-set')?.querySelector('.b-sub')?.textContent; out.label = document.querySelector('label[for="dev-reach"]')?.textContent;
      out.min = r.min; out.max = r.max; out.value = r.value; r.value = '2'; r.dispatchEvent(new Event('input', { bubbles: true })); g.setPaused(false); g.sim(1 / 60, window.T.none()); out.fog = g.scene.fog.far; out.k = g.REACH.k; out.kept = localStorage.getItem('oarfish.reach'); out.hi = r.parentElement.querySelector('.hi').textContent; return out; });
    check('the Workbench dial "Render distance (a test)" sits under Frame time, 0.5 to 3, 1 as shipped, and changes the fog at the next frame, kept', s.found && s.where === 'Frame time' && s.label === 'Render distance (a test)' && s.min === '0.5' && s.max === '3' && s.value === '1' && s.k === 2 && s.kept === '2' && /2\.00/.test(s.hi), JSON.stringify(s));
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
    const r = await ev(() => ({ k: window.__game.REACH.k, dial: document.getElementById('dev-reach').value })); check('kept over a reload', r.k === 2 && r.dial === '2', JSON.stringify(r)); await prep(ev);
    await ev(() => { window.__hold = true; window.__game.setReach(1); window.__game.teach.on = false; }); }
  // frame time (a drawn frame, made to finish by reading a pixel; best of five rounds of five) and the dive's step, from the same spot, bands 1 and 4
  if (perf || shots) {
    await ev(() => { const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
      window.T = window.T || {}; window.T.none = none; });
    const rows = [];
    for (const band of [0, 3]) for (const k of [0.5, 1, 2, 3]) {
      const r = await ev(({ band, k }) => { const g = window.__game; if (g.run.floor !== band || !window.S4spot) { g.startRun(4242); g.run.hush = 0; for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } g.run.safe = 1e9; if (band) g.enterFloor(band, false); g.run.segs = 14; g.buildFish(14); const s = g.world.spawn; window.S4spot = { band, x: s.x + 4, z: s.z - 9 }; }
        const p = window.S4spot; window.T.put(p.x, g.world.height(p.x, p.z) + 3, p.z, Math.PI * 0.25); g.setMode('look'); g.cam.yaw = Math.PI * 1.25; g.cam.pitch = 0.3; g.cam.ease = null; g.setReach(k); g.sim(0.5, window.T.none());
        const gl = g.renderer.getContext(), px = new Uint8Array(4); let draw = 1e9; g.renderer.info.autoReset = false;
        for (let round = 0; round < 5; round++) { const t1 = performance.now(); for (let i = 0; i < 5; i++) { g.renderer.render(g.scene, g.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } draw = Math.min(draw, (performance.now() - t1) / 5); }
        g.renderer.info.reset(); g.renderer.render(g.scene, g.camera); const tris = g.renderer.info.render.triangles, calls = g.renderer.info.render.calls; g.renderer.info.autoReset = true;
        let stepMs = 1e9; for (let round = 0; round < 3; round++) { const t1 = performance.now(); g.sim(10 / 60, window.T.none()); stepMs = Math.min(stepMs, (performance.now() - t1) / 10); }
        return { band: band + 1, k, draw: +draw.toFixed(1), step: +stepMs.toFixed(2), tris, calls, fog: +g.scene.fog.far.toFixed(0) }; }, { band, k });
      rows.push(r); console.log('      frame', JSON.stringify(r));
      if (shots) { await ev(() => { window.__hold = true; }); await shot(page, `reach-b${band + 1}-${k}`); }
      if (band === 0 && k === 3) await ev(() => { window.S4spot = null; });
    }
    await ev(() => { window.S4spot = null; window.__game.setReach(1); window.__game.setMode('point'); });
    fs.writeFileSync(path.join(OUT, 'frames.json'), JSON.stringify(rows, null, 1));
  }
  await ctx.close();
}

// ================================================================ 3. The current's streaks
if (want('streaks')) {
  const { page, ctx, ev } = await open({ mode: 'point' });
  await page.addInitScript(() => { try { localStorage.setItem('oarfish.currents', '1'); } catch {} });
  await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await prep(ev); await ev(async () => { window.WL = await import('/game/waterlooks.js'); });
  const s = await ev(() => { const g = window.__game, out = {}; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false); g.run.safe = 1e9; g.sim(1, window.T.none()); const fx = window.__currents.cur.fx, U = () => +fx.looks.streaks.mat.uniforms.uOn.value.toFixed(3);
    out.shipped = window.WL.waterLook.streaks; out.on = U();
    g.setPaused(true); window.__leaf.show('work'); window.__bench?.reveal?.('dev-water'); const r = document.getElementById('dev-streaks'); out.where = r?.closest('.b-set')?.querySelector('.b-sub')?.textContent; out.next = r?.closest('.dial')?.previousElementSibling?.id; out.label = document.querySelector('label[for="dev-streaks"]')?.textContent; out.range = [r.min, r.max, r.value];
    for (const v of [0, 100, 50]) { r.value = String(v); r.dispatchEvent(new Event('input', { bubbles: true })); g.setPaused(false); g.sim(1 / 60, window.T.none()); g.setPaused(true); out[`at${v}`] = { uOn: U(), visible: fx.looks.streaks.mesh.visible }; }
    g.setPaused(false); window.WL.waterLook.set('silk'); g.sim(1.2, window.T.none()); out.silk = +fx.looks.silk.mat.uniforms.uOn.value.toFixed(3); window.WL.waterLook.set('streaks'); g.sim(1.2, window.T.none()); out.kept = localStorage.getItem('oarfish.streaks'); return out; });
  check('the streaks are drawn at half strength as shipped', s.shipped === 0.5 && s.on === 0.5, JSON.stringify({ shipped: s.shipped, on: s.on }));
  check('the Workbench\'s "Current streaks" dial sits beside the Water look switch, 0 to 100, 50 as shipped; at 0 they are gone, at 100 full, at 50 half, live and kept; silk threads keep their own strength', s.where === 'The 2nd band’s currents (a trial)' && s.next === 'dev-water' && s.label === 'Current streaks' && s.range.join() === '0,100,50' && s.at0.uOn === 0 && !s.at0.visible && s.at100.uOn === 1 && s.at50.uOn === 0.5 && s.silk === 1 && s.kept === '0.5', JSON.stringify(s));
  // stills in a strong current (the bonus spring) from 15 m, the adventure camera, as waterlooks_check does: none, 100, 50, 25 (measured by small4_sheet.py)
  if (shots) {
    const place = await ev(() => { const g = window.__game, C = window.__currents, w = g.world, s = C.cur.plan.spring; let sx = w.wrap(s.x - w.goal.x), sz = w.wrap(s.z - w.goal.z); const sl = Math.hypot(sx, sz); sx /= sl; sz /= sl; return { bank: [s.x + sx * s.r1, s.z + sz * s.r1], out: [sx, sz] }; });
    await ev((p) => { const g = window.__game; g.setMode('look'); const [bx, bz] = p.bank, [nx, nz] = p.out, d = 15 - 4.5, x = bx + nx * d, z = bz + nz * d, yaw = Math.atan2(-nx, -nz); window.T.put(x, g.world.height(x, z) + 3, z, yaw); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.3; g.cam.zoom = 1; g.cam.ease = null; g.rig.speed = 0; g.sim(1.2, window.T.none()); g.snap(); }, place);
    for (const v of ['none', 100, 50, 25]) { await ev((v) => { const g = window.__game, fx = window.__currents.cur.fx; if (v !== 'none') window.WL.waterLook.setStreaks(v / 100); for (const k of Object.keys(fx.fade)) fx.fade[k] = k === 'streaks' && v !== 'none' ? 1 : 0; fx.update(0, { camera: g.camera, head: g.rig.joints[0], on: true }); }, v); await frame(page); await frame(page); await page.screenshot({ path: path.join(OUT, `streaks-${v}.png`) }); }
    await ev(() => { window.WL.waterLook.setStreaks(0.5); window.__game.setMode('point'); });
  }
  await ctx.close();
}

// ================================================================ 4. White dots to the gauge
if (want('dots')) {
  for (const [w, h, touch, tag] of [[1440, 900, false, 'desk'], [844, 390, true, 'side'], [390, 844, true, 'up']]) {
    const { page, ctx, ev } = await open({ w, h, touch });
    for (const look of ['book', 'glass']) {
      const s = await ev((look) => { const g = window.__game, D = g.growDots; g.hintLook.set(look); window.T.calm(4242, 10); g.sim(0.6, window.T.none()); const sc = document.getElementById('scale').getBoundingClientRect(), st = document.getElementById('stage').getBoundingClientRect();
        const sent0 = D.state.sent, landed0 = D.state.landed, ticks0 = D.state.ticks; g.addFood(12); const last = D.state.last, n = last?.n || 0;
        const mid = []; g.sim(0.3, window.T.none()); for (const d of D.pool) if (d.on && d.t > 0) mid.push(d.el.style.transform);
        let t = 0; while (D.state.flying && t < 2) { g.sim(0.05, window.T.none()); t += 0.05; }
        const to = last?.to || [0, 0], gx = to[0] + st.left, gy = to[1] + st.top;
        return { n, mid: mid.length, flying: D.state.flying, landed: D.state.landed - landed0, ticks: D.state.ticks - ticks0, took: +t.toFixed(2), onGauge: gx >= sc.left - 3 && gx <= sc.right + 3 && gy >= sc.top - 3 && gy <= sc.bottom + 3, to, scale: [Math.round(sc.left - st.left), Math.round(sc.top - st.top), Math.round(sc.right - st.left), Math.round(sc.bottom - st.top)], from: last?.from, sent: D.state.sent - sent0 }; }, look);
      check(`${tag} ${w}x${h} (${look}): a meal of 12 sends 6 dots from the snout; mid-flight they are drawn, then all land on the gauge's growing end within a second, the gauge ticking`, s.n === 6 && s.mid >= 3 && s.flying === 0 && s.landed === 6 && s.ticks >= 1 && s.onGauge && s.took <= 1.0, JSON.stringify(s));
    }
    if (shots) { await ev(() => { const g = window.__game; g.hintLook.set('book'); window.T.calm(4242, 10); g.sim(0.4, window.T.none()); g.addFood(24); g.sim(0.32, window.T.none()); }); await shot(page, `dots-${tag}-mid`);
      await ev(() => { window.__game.sim(0.33, window.T.none()); }); await shot(page, `dots-${tag}-land`); }
    // a big meal is capped; none while paused or in an ending; nothing flies while idle
    const c = await ev(() => { const g = window.__game, D = g.growDots, out = {}; window.T.calm(4242, 10); g.sim(0.6, window.T.none()); D.clear(); out.big = g.addFood(200) ?? null; out.bigN = D.state.last.n; D.clear(); g.run.segs = 10; g.buildFish(10);
      g.setPaused(true); const s0 = D.state.sent; g.addFood(12); out.paused = D.state.sent - s0; g.setPaused(false);
      document.getElementById('stage').classList.add('cine'); const s1 = D.state.sent; D.fed({ food: 12 }); out.cine = D.state.sent - s1; document.getElementById('stage').classList.remove('cine');
      D.clear(); out.idleShown = D.pool.filter((d) => d.el.style.display !== 'none').length; out.events = !getComputedStyle(D.box).pointerEvents.includes('none') ? 'takes input' : 'none'; return out; });
    check(`${tag}: a big meal sends at most 12; none while paused or in an ending; idle, no dot shown and none takes input`, c.bigN === 12 && c.paused === 0 && c.cine === 0 && c.idleShown === 0 && c.events === 'none', JSON.stringify(c));
    await ctx.close();
  }
  { const { page, ctx, ev } = await open({ calm: true });
    const s = await ev(() => { const g = window.__game, D = g.growDots; window.T.calm(4242, 10); g.sim(0.6, window.T.none()); const p0 = D.state.pulses, t0 = D.state.ticks, s0 = D.state.sent; g.addFood(12); g.sim(0.2, window.T.none()); return { sent: D.state.sent - s0, pulses: D.state.pulses - p0, ticks: D.state.ticks - t0, calm: matchMedia('(prefers-reduced-motion: reduce)').matches }; });
    check('under reduced motion no dot flies and the gauge pulses once', s.calm && s.sent === 0 && s.pulses === 1 && s.ticks === 1, JSON.stringify(s));
    await ctx.close(); }
}

// ================================================================ 5. Shell words and tooltips
// The owner undid change 5 on 4 Dec ('must be some misinterpretation'): shell words and labels are back as they were. This section only runs when asked for by name.
// (the full check of 5 Dec: asked for by name it failed six of six, as it must: it holds the words and labels REMOVED, and they are back on the owner's
// word (05fc163). It is kept for the record and no longer runs: asked for, it says so and passes nothing. garden_cards_check holds the shells' words
// word for word against 857c9bb, and test_library / test_quick hold the labels.)
if (process.argv.includes('shells')) console.log('SKIP  shells: small4 change 5 (a shell\'s words only at the octopus) was undone on the owner\'s word on 4 Dec (05fc163); this section held them removed and is retired');
if (false) {
  const { page, ctx, ev } = await open({ mode: 'point' });
  await batch2Helpers(ev);
  const s = await ev(async () => { const g = window.__game, SH = g.SHELLS, out = {}, words = Object.values(SH).flatMap((d) => [d.worn, d.shed]).filter(Boolean).map((w) => w.toLowerCase().slice(0, 18));
    const has = (text) => words.filter((w) => String(text || '').toLowerCase().includes(w));
    // the pick-up card
    g.startRun(4242); g.sim(0.2, window.T.none()); const it = g.field.drop(g.rig.pos.x, g.rig.pos.z + 2, 'fan', 0.6); g.rig.reset(g.rig.pos.clone().set(it.x, it.y, it.z - 1.5), 0); g.sim(0.8, { ...window.T.none(), dir: { x: 0, y: 0, z: 1 } });
    out.card = { title: document.getElementById('toast-title').textContent, kick: document.getElementById('toast-kick').textContent, text: document.getElementById('hint').textContent, words: has(document.getElementById('toast').textContent) };
    // Shells worn on the pause page, and the hidden list
    g.giveShell('spire'); g.sim(0.05, window.T.none()); g.setPaused(true); window.__leaf.show('dive'); await new Promise((r) => setTimeout(r, 50));
    out.worn = { items: document.getElementById('lf-shells').children.length, names: [...document.querySelectorAll('#lf-shells .hd b')].map((b) => b.textContent), signs: document.querySelectorAll('#lf-shells .hd svg').length, words: has(document.getElementById('lf-shells').textContent), lines: document.querySelectorAll('#lf-shells p').length };
    out.hidden = has(document.getElementById('shell-list').textContent); g.setPaused(false);
    // the library
    g.openLibrary('shell-fan'); await new Promise((r) => setTimeout(r, 100)); out.lib = { role: document.getElementById('lib-role').textContent, about: document.getElementById('lib-about').textContent }; out.lib.words = has(out.lib.role + out.lib.about); g.lib.close(); g.setPaused(false);
    // the new-kind card
    out.feat = g.tell ? null : null;
    // the favour mark: no hover title
    out.titles = [...document.querySelectorAll('#stage [title]')].filter((e) => e.closest('.foot, #prompt, #specimen, #toast, .depth')).map((e) => e.className || e.id);
    return out; });
  console.log('      ', JSON.stringify(s));
  check('picking up a shell: its card has its name and sign, and no words of what it does', s.card.title === 'Fan' && s.card.kick === 'A shell' && s.card.text.trim() === '' && !s.card.words.length, JSON.stringify(s.card));
  check('Shells worn on the pause page keeps the names and signs, without the Worn and Shed lines; the hidden list has no shell\'s words', s.worn.items === 2 && s.worn.signs === 2 && s.worn.names.includes('Fan') && s.worn.names.includes('Spire') && !s.worn.words.length && s.worn.lines === 0 && !s.hidden.length, JSON.stringify(s.worn));
  check('the library\'s shell entries say none of what a shell does', !s.lib.words.length && /octopus/.test(s.lib.role), JSON.stringify(s.lib));
  check('no hover title on the plate\'s lettering, the chip, the label, the card or the touch buttons (the favour mark\'s was made a label)', !s.titles.length, JSON.stringify(s.titles));
  // the octopus's label: its name, one Worn and one Shed line
  const o = await ev(() => { const g = window.__game, B = window.B2; B.fresh(); B.open(); B.over('dish', 4); g.prompt(); const el = document.getElementById('specimen');
    return { shown: !el.hidden && el.classList.contains('on'), name: el.querySelector('.nm')?.textContent, lines: [...el.querySelectorAll('p')].map((p) => p.textContent), extra: !!el.querySelector('.wh, .pl, .pr, small'), worn: g.SHELLS.spire.worn, shed: g.SHELLS.spire.shed }; });
  check('at the octopus\'s dishes the label is the shell\'s name and two lines, Worn and Shed, in the shells\' own words, nothing else', o.shown && o.name === 'Spire' && o.lines.length === 2 && o.lines[0] === `Worn: ${o.worn}` && o.lines[1].toLowerCase() === `shed: ${o.shed}`.toLowerCase() && !o.extra, JSON.stringify(o));
  if (shots) { await ev(() => { window.__game.sim(0.3, window.T.none()); window.__game.prompt(); }); await shot(page, 'octopus-label'); }
  // the stall: no label; the chip and the price rings; a real R buys
  const st = await ev(() => { const g = window.__game, B = window.B2; B.fresh(16, ['horn'], 60); const sd = window.__sand, tb = sd.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2);
    g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none()); const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, window.T.none()); g.prompt();
    const el = document.getElementById('specimen'), o = g.interactOffer(); return { verb: o?.verb, label: !el.hidden && el.classList.contains('on'), chip: window.T.chip(), price: o?.price, rings: sd.debug.board?.state?.price, discs: g.discs.count }; });
  if (shots) await shot(page, 'stall-after');
  await page.keyboard.press('KeyR'); const bought = await ev(() => { window.__game.sim(0.05, window.T.none()); return { busy: !!window.__sand.state.market.busy, discs: window.__game.discs.count }; });
  check('at the hermit crabs\' stall: no label; the chip ("R buy the shell") and the price rings on the table stay, and a real R buys', st.verb === 'buy the shell' && !st.label && st.chip === 'Rbuy the shell' && st.price > 0 && st.rings === st.price && bought.busy && bought.discs < st.discs, JSON.stringify({ ...st, bought }));
  if (shots) { await ev(() => { const g = window.__game; g.startRun(4242); g.giveShell('fan'); g.giveShell('spire'); g.sim(0.1, window.T.none()); g.setPaused(true); window.__leaf.show('dive'); }); await sleep(300); await page.screenshot({ path: path.join(OUT, 'worn-after.png') });
    await ev(() => window.__game.setPaused(false));
    await ev(() => { const g = window.__game; g.startRun(4242); g.sim(0.2, window.T.none()); const it = g.field.drop(g.rig.pos.x, g.rig.pos.z + 2, 'fan', 0.6); g.rig.reset(g.rig.pos.clone().set(it.x, it.y, it.z - 1.5), 0); g.sim(0.8, { ...window.T.none(), dir: { x: 0, y: 0, z: 1 } }); }); await shot(page, 'pickup-after'); }
  await ctx.close();
}

// ================================================================ the 'before' stills (GAME_ROOT=<a checkout before small4>): the stall, the pick-up card, Shells worn
if (want('before')) {
  const B = path.join(OUT, 'before'); fs.mkdirSync(B, { recursive: true });
  const { page, ctx, ev } = await open({ mode: 'point' }); await batch2Helpers(ev);
  await ev(() => { const g = window.__game, B = window.B2; B.fresh(16, ['horn'], 60); const sd = window.__sand, tb = sd.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2);
    g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none()); const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, window.T.none()); g.prompt(); });
  await frame(page); await page.screenshot({ path: path.join(B, 'stall-before.png') });
  await ev(() => { const g = window.__game; g.startRun(4242); g.sim(0.2, window.T.none()); const it = g.field.drop(g.rig.pos.x, g.rig.pos.z + 2, 'fan', 0.6); g.rig.reset(g.rig.pos.clone().set(it.x, it.y, it.z - 1.5), 0); g.sim(0.8, { ...window.T.none(), dir: { x: 0, y: 0, z: 1 } }); });
  await frame(page); await page.screenshot({ path: path.join(B, 'pickup-before.png') });
  await ev(() => { const g = window.__game; g.startRun(4242); g.giveShell('fan'); g.giveShell('spire'); g.sim(0.1, window.T.none()); g.setPaused(true); window.__leaf.show('dive'); }); await sleep(300); await page.screenshot({ path: path.join(B, 'worn-before.png') });
  await ctx.close();
}

console.log(`${failures ? `${failures} check(s) failed` : 'all small4 checks passed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await browser.close(); server.close(); process.exitCode = failures ? 1 : 0;
