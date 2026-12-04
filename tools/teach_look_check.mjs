// The camera lesson (2 Dec; main.js, LOOK and lookLesson): right after the nursery's first hoop, the look control of the input in the player's hands.
// Checks, on the adventure camera (the default) with keys and mouse, a controller, the plate camera, and touch at phone size: it comes after the
// movement lesson, shows that input's chip and switches live, ends on a real look and not on a twitch, never holds up the hoops, gives its line after
// the movement lesson's patience, is not shown again to a returning player, and does not start while the front page holds the dive.
//   node tools/teach_look_check.mjs [--shots dir]     (under the lock: one browser, three pages)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const si = process.argv.indexOf('--shots'), shotDir = si > 0 ? path.resolve(process.argv[si + 1] || 'out/teachcam') : null;
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const NOISE = /fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/;

async function open(ctxOpts, query = '', hold = true) {
  const page = await (await browser.newContext(ctxOpts)).newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !NOISE.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  if (hold) await page.addInitScript(() => { window.__hold = true; });
  await page.goto(url + query, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  if (hold) await page.evaluate(() => { window.__hold = true; });
  await page.evaluate(() => {
    const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false };
    window.N = {
      none,
      to(p, seconds = 20) { const step0 = g.tut.step; for (let t = 0; t < seconds && g.tut.step === step0 && g.tut.on; t += 0.1) { const h = g.rig.snout, dx = p.x - h.x, dz = p.z - h.z, d = Math.hypot(dx, dz) || 1; g.sim(0.1, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, vertical: Math.max(-1, Math.min(1, (p.y - h.y) * 1.5)) }); } return g.tut.step - step0; },
      chip() { const el = document.getElementById('prompt'); return el.classList.contains('on') ? el.textContent : ''; },
      toast() { const el = document.getElementById('toast'); return el.classList.contains('on') ? document.getElementById('hint').textContent : ''; },
      // a fresh first dive in the nursery with the camera lesson not yet learned (the movement lesson's hoop not yet swum)
      fresh() { g.setTeach(true, true); g.teach.done = false; for (const k of Object.keys(g.teach.learned)) delete g.teach.learned[k]; g.startRun(4242); g.sim(3.6, none); return { nursery: !!g.world.nursery, step: g.tut.step, look: g.tut.look, chip: this.chip() }; },
      hoop() { const n = g.world.nursery, moved = this.to(n.hoops[0]); g.sim(1.2, none); return { moved, look: g.tut.look, chip: this.chip() }; },
    };
  });
  return page;
}
const shot = async (page, name) => { if (!shotDir) return; await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.screenshot({ path: path.join(shotDir, `${name}.png`) }); };

// ---------------------------------------------------------------- keys and mouse, the adventure camera (a new player's default), and a controller
let page = await open({ viewport: { width: 1440, height: 820 } });
const ev = (fn, arg) => page.evaluate(fn, arg);
let s = await ev(() => ({ mode: window.__game.feel.mode, ...window.N.fresh() }));
check('a first dive on the adventure camera opens on the movement lesson: the swim keys over the fish, no camera lesson yet', s.mode === 'look' && s.nursery && s.step === 0 && s.look === 0 && /W.*swim/.test(s.chip), JSON.stringify(s));
await shot(page, 'keys-1-move');
s = await ev(() => window.N.hoop());
check('after the first hoop, the camera lesson: with the mouse not yet the game\'s, "click the water, then look around"', s.moved === 1 && s.look === 1 && /^Mouse.*click the water, then look around$/.test(s.chip), JSON.stringify(s));
await shot(page, 'keys-2-look-grab');
await page.mouse.move(700, 420); await page.mouse.click(700, 420);
await page.waitForFunction(() => window.__game.look.locked || window.__game.look.free, null, { timeout: 8000 }).catch(() => {});
s = await ev(() => { const g = window.__game; g.sim(0.1, window.N.none); return { locked: g.look.locked, free: g.look.free, look: g.tut.look, chip: window.N.chip() }; });
check('a click on the water takes the mouse, and the chip switches at once to "Mouse look around"', (s.locked || s.free) && s.look === 1 && s.chip === 'Mouselook around', JSON.stringify(s));
await shot(page, 'keys-3-look');
await page.mouse.move(708, 418, { steps: 2 });
s = await ev(() => { const g = window.__game; g.sim(0.2, window.N.none); return { look: g.tut.look, yaw: +g.tut.yaw.toFixed(3), chip: window.N.chip() }; });
check('a twitch of the mouse is not a look: the lesson stays', s.look === 1 && Math.abs(s.yaw) > 0 && Math.abs(s.yaw) < 0.2 && /look around/.test(s.chip), JSON.stringify(s));
// a controller picked up: the chip switches to the right stick, with the recentre button (R3 on a DualSense, from the bindings)
await ev(() => {
  const pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) };
  window.fakePad = pad; Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true });
});
s = await ev(() => { const g = window.__game, pad = window.fakePad; pad.axes[2] = 0.3; g.sim(1 / 60); pad.axes[2] = 0; g.sim(0.2); return { dev: g.dev, look: g.tut.look, yaw: +g.tut.yaw.toFixed(3), chip: window.N.chip() }; });
check('picking up a controller switches the chip live to "Right stick look around · R3 view behind you", and a nudge of the stick is not a look', s.dev === 'pad' && s.look === 1 && s.chip === 'Right sticklook around·R3view behind you', JSON.stringify(s));
await shot(page, 'pad-2-look');
s = await ev(() => { const g = window.__game, b = g.binds.pad.behind; g.binds.pad.behind = 10; g.sim(0.1); const moved = window.N.chip(); g.binds.pad.behind = null; g.sim(0.1); const none = window.N.chip(); g.binds.pad.behind = b; g.sim(0.1); return { moved, none, back: window.N.chip() }; });
check('the recentre button is the player\'s own binding (L3 when moved there), and left out when it is unset', s.moved === 'Right sticklook around·L3view behind you' && s.none === 'Right sticklook around' && /R3/.test(s.back), JSON.stringify(s));
await page.keyboard.press('KeyR'); // a key: back to the keys and mouse
s = await ev(() => { const g = window.__game; g.sim(0.1, window.N.none); return { dev: g.dev, chip: window.N.chip() }; });
check('a key pressed switches it back to the mouse', s.dev === 'keys' && s.chip === 'Mouselook around', JSON.stringify(s));
await page.mouse.move(1150, 380, { steps: 24 }); // about 440 px: a real look (0.6 rad is about 215 px at the shipped look speed)
s = await ev(() => { const g = window.__game, chip = window.N.chip(); g.sim(0.3, window.N.none); return { look: g.tut.look, learned: !!g.teach.learned.look, saved: !!JSON.parse(localStorage.getItem('oarfish.teach')).learned.look, before: chip, chip: window.N.chip(), said: g.teach.learned['say:look'] || 0 }; });
check('a real turn of the mouse ends it: ticked off, learned and kept, and the second hoop\'s rise key takes the chip (no sentence needed)', s.look === 3 && s.learned && s.saved && /Space.*rise/.test(s.chip) && !s.said, JSON.stringify(s));
await shot(page, 'keys-4-done');
s = await ev(() => { const g = window.__game; g.teach.done = false; g.startRun(4242); g.sim(3.6, window.N.none); const r = window.N.hoop(); return { ...r, nursery: !!g.world.nursery }; });
check('a returning player who has looked around before is not taught it again: after the first hoop, straight to the rise key', s.nursery && s.moved === 1 && s.look === 3 && /Space.*rise/.test(s.chip), JSON.stringify(s));
// patience: no look for 20 s, as the movement lesson's: its line, and the chip gives way to the next hoop's; a look later still ticks it
s = await ev(() => { const f = window.N.fresh(), h = window.N.hoop(), g = window.__game; g.sim(10, window.N.none); const mid = { look: g.tut.look, chip: window.N.chip(), stall: +g.tut.stall.toFixed(1) }; g.sim(10.5, window.N.none); g.sim(0.3, window.N.none); return { h, mid, look: g.tut.look, chip: window.N.chip(), toast: window.N.toast(), learned: !!g.teach.learned['say:look'] }; });
check('with no look for 20 s its line is said ("Move the mouse to look around…"), and the chip gives way to the rise key; the hoop\'s own patience waited meanwhile', s.h.look === 1 && s.mid.look === 1 && s.mid.stall === 0 && s.look === 2 && /Space.*rise/.test(s.chip) && /mouse to look around\. You swim where you look/i.test(s.toast) && s.learned, JSON.stringify(s));
await shot(page, 'keys-5-line');
s = await ev(() => { const g = window.__game, pad = window.fakePad; pad.axes[2] = 1; g.sim(0.6); pad.axes[2] = 0; g.sim(0.1); return { look: g.tut.look, learned: !!g.teach.learned.look }; });
check('a look after the line still ticks it off', s.look === 3 && s.learned, JSON.stringify(s));
// never holds up the dive: the second hoop counts while the camera lesson is up
s = await ev(() => { window.N.fresh(); const h = window.N.hoop(), g = window.__game, moved = window.N.to(g.world.nursery.hoops[1]); g.sim(0.2, window.N.none); return { h, moved, step: g.tut.step, look: g.tut.look, chip: window.N.chip() }; });
check('it never holds up the dive: swimming on through the second hoop counts while the camera lesson is still up', s.h.look === 1 && s.moved === 1 && s.step === 2 && s.look === 1 && /look around/.test(s.chip), JSON.stringify(s));
// a controller from the start: the movement lesson's left stick, then the camera lesson's right stick, done by the stick
s = await ev(() => { const g = window.__game, pad = window.fakePad; window.N.fresh(); pad.axes[0] = 0.2; g.sim(1 / 60); pad.axes[0] = 0; g.sim(0.1); return { dev: g.dev, chip: window.N.chip() }; });
check('with a controller the movement lesson shows the left stick', s.dev === 'pad' && /Left stick.*swim/.test(s.chip), JSON.stringify(s));
await shot(page, 'pad-1-move');
s = await ev(() => { const g = window.__game, pad = window.fakePad, h = window.N.hoop(); pad.axes[2] = 1; g.sim(0.6); pad.axes[2] = 0; g.sim(0.2); return { h, look: g.tut.look, yaw: +g.tut.yaw.toFixed(2), chip: window.N.chip() }; });
check('…then the right stick, and a real turn of it ends the lesson', /Right stick/.test(s.h.chip) && s.h.look === 1 && s.look === 3 && Math.abs(s.yaw) >= 0.6 && /✕.*rise/.test(s.chip), JSON.stringify(s));
// the plate camera: looking is the left button dragged
s = await ev(() => { const g = window.__game; Object.defineProperty(navigator, 'getGamepads', { value: () => [null, null, null, null], configurable: true }); g.setMode('point', true); window.N.fresh(); return window.N.hoop(); });
await page.keyboard.press('KeyR'); s.chip = await ev(() => { window.__game.sim(0.1, window.N.none); return window.N.chip(); });
check('on the plate camera the lesson says "Left mouse drag to look around"', s.look === 1 && s.chip === 'Left mousedrag to look around', JSON.stringify(s));
await shot(page, 'plate-2-look');
await page.mouse.move(720, 300); await page.mouse.down(); await page.mouse.move(727, 303, { steps: 2 }); await page.mouse.up();
const plateTwitch = await ev(() => { window.__game.sim(0.1, window.N.none); return window.__game.tut.look; });
await page.mouse.move(720, 300); await page.mouse.down(); await page.mouse.move(720, 420, { steps: 12 }); await page.mouse.up(); // a tilt, up and down
s = await ev(() => { const g = window.__game; g.sim(0.2, window.N.none); return { look: g.tut.look, pitch: +g.tut.pitch.toFixed(2) }; });
check('on the plate a twitch is not a look, and a real drag (a tilt here) is', plateTwitch === 1 && s.look === 3 && Math.abs(s.pitch) >= 0.3, JSON.stringify({ plateTwitch, ...s }));
s = await ev(() => { window.__game.startRun(4242); window.__game.sim(0.2, window.N.none); return { nursery: !!window.__game.world.nursery, done: window.__game.teach.done }; });
await page.context().close();

// ---------------------------------------------------------------- touch, at a phone's size
page = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
const evt = (fn, arg) => page.evaluate(fn, arg);
s = await evt(() => ({ mode: window.__game.feel.mode, coarse: matchMedia('(pointer: coarse)').matches, ...window.N.fresh() }));
check('on a phone the first dive opens on the movement lesson, with its chip since the mobile pass: "Left thumb swim" (the stick, touch.js)', s.coarse && s.mode === 'point' && s.step === 0 && s.look === 0 && s.chip === 'Left thumbswim', JSON.stringify(s));
await shot(page, 'touch-1-move');
s = await evt(() => window.N.hoop());
check('after the first hoop the camera lesson says the mechanic over the fish: "Left thumb swims · Any other finger looks around" (the phone demo, 4 Dec)', s.look === 1 && s.chip === 'Left thumbswims·Any other fingerlooks around', JSON.stringify(s));
await shot(page, 'touch-2-look');
s = await evt(() => { const c = window.__game.renderer.domElement, g = window.__game;
  const fire = (type, id, x, y) => c.dispatchEvent(new PointerEvent(type, { pointerId: id, pointerType: 'touch', isPrimary: id === 21, clientX: x, clientY: y, button: 0, buttons: type === 'pointerup' ? 0 : 1, bubbles: true }));
  const drag = (dx) => { fire('pointerdown', 21, 150, 500); fire('pointerdown', 22, 250, 500); for (let i = 1; i <= 10; i++) { fire('pointermove', 21, 150 + (dx * i) / 10, 500); fire('pointermove', 22, 250 + (dx * i) / 10, 500); } fire('pointerup', 21, 150 + dx, 500); fire('pointerup', 22, 250 + dx, 500); g.sim(0.2, window.N.none); return g.tut.look; };
  const twitch = drag(12), yaw = +g.tut.yaw.toFixed(3), real = drag(160); return { twitch, yaw, real, learned: !!g.teach.learned.look, chip: window.N.chip() }; });
check('a small two-finger drag is not a look, a real one is, and it is learned (two fingers landing together close by are still a pinch and a look on touch)', s.twitch === 1 && s.yaw !== 0 && s.real === 3 && s.learned, JSON.stringify(s));
await shot(page, 'touch-4-done');
s = await evt(() => { const g = window.__game; for (const k of Object.keys(g.teach.learned)) if (k !== 'look') delete g.teach.learned[k]; g.teach.learned['say:look'] = 0; delete g.teach.learned['say:look']; g.teach.learned.look = 0; delete g.teach.learned.look; g.teach.done = false; g.startRun(4242); g.sim(3.6, window.N.none); window.N.hoop(); g.sim(20.5, window.N.none); g.sim(0.3, window.N.none); return { look: g.tut.look, toast: window.N.toast() }; });
check('on touch its line after 20 s: "Left thumb swims. Any other finger looks around: drag it on the water. Two fingers pinch to zoom."', s.look === 2 && /Left thumb swims\. Any other finger looks around: drag it on the water\. Two fingers pinch to zoom\./.test(s.toast), JSON.stringify(s));
await shot(page, 'touch-5-line');
await page.context().close();

// ---------------------------------------------------------------- the front page holds the dive: the lesson waits for it to be let go
page = await open({ viewport: { width: 1440, height: 820 } }, '?title=1', false);
await page.waitForFunction(() => window.__front && window.__front.ready && window.__game, null, { timeout: 120000 });
s = await page.evaluate(() => { const g = window.__game; g.tut.step = Math.max(g.tut.step, 1); return { holds: window.__front.holds, on: g.tut.on, step: g.tut.step }; }); // as if the first hoop were behind it
await page.waitForTimeout(4000);
const held = await page.evaluate(() => ({ holds: window.__front.holds, look: window.__game.tut.look, chip: document.getElementById('prompt').classList.contains('on') }));
check('while the front page holds the dive the camera lesson does not start, even with the first hoop behind it', s.holds && s.on && held.holds && held.look === 0 && !held.chip, JSON.stringify({ s, held }));
await page.keyboard.press('Enter'); await page.waitForTimeout(400); await page.keyboard.press('Enter');
await page.waitForFunction(() => !window.__front.holds && window.__game.tut.look === 1, null, { timeout: 60000 }).catch(() => {});
s = await page.evaluate(() => ({ holds: window.__front.holds, look: window.__game.tut.look, early: window.__front.state }));
check('once the dive is let go, the camera lesson starts', !s.holds && s.look === 1, JSON.stringify(s));
await page.context().close();

// ---------------------------------------------------------------- the early-access note at the dive's start (early.js) holds it as a pause does: the same
page = await open({ viewport: { width: 1440, height: 820 } }, '?title=0&early=1', false);
await page.waitForFunction(() => window.__game?.early?.open, null, { timeout: 60000 }).catch(() => {});
s = await page.evaluate(() => { const g = window.__game; g.tut.step = Math.max(g.tut.step, 1); return { open: g.early.open, paused: g.paused, on: g.tut.on }; });
await page.waitForTimeout(3000);
const noted = await page.evaluate(() => ({ open: window.__game.early.open, look: window.__game.tut.look, chip: document.getElementById('prompt').classList.contains('on') }));
check('while the early-access note holds the dive the camera lesson does not start, even with the first hoop behind it', s.open && s.paused && s.on && noted.open && noted.look === 0 && !noted.chip, JSON.stringify({ s, noted }));
await page.keyboard.press('Enter');
await page.waitForFunction(() => window.__game.tut.look === 1, null, { timeout: 60000 }).catch(() => {});
s = await page.evaluate(() => ({ open: window.__game.early.open, paused: window.__game.paused, look: window.__game.tut.look }));
check('Dive on the note: the dive goes on and the camera lesson starts', !s.open && !s.paused && s.look === 1, JSON.stringify(s));
await page.context().close();

console.log(failures ? `${failures} check(s) failed` : 'all camera lesson checks passed');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
