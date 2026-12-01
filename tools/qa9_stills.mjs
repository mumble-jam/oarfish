// The full check of the light's second batch (qa9), part D: stills of what no suite covers, with every look on (water light and its six dials at 1,
// contact shadows on, rift look darkness, set before the page loads), and the same view with the water light and contact shadows switched off live
// where a reading is to be compared. One page at a time, under the lock as every browser run.
//   node tools/qa9_stills.mjs [--out out/qa9] [part…]    parts: wide basin heart keeper library front (all by default)
// (The keeper shots are from the dive's own camera: the free camera `aim` is overwritten by the dive's frame before the picture is read.)
// Writes <out>/<name>-on.png (and -off.png), and <out>/stills.json (a line on each: what state the fight was in, what drew the patch).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), oi = argv.indexOf('--out'), OUT = path.resolve(oi >= 0 ? argv.splice(oi, 2)[1] : 'out/qa9');
const PARTS = argv.length ? argv : ['wide', 'basin', 'heart', 'keeper', 'library', 'front'];
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.svg': 'image/svg+xml' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = [], notes = {};
const LOOKS = { 'oarfish.wlight': { on: true, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 }, 'oarfish.contact': true, 'oarfish.riftlook': 'darkness' };
async function open(q = '', looks = true) {
  const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 }), page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 300)}`); console.log(`[${m.type()}]`, t.slice(0, 300)); } });
  await page.addInitScript(([ls, looks]) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); if (looks) for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, JSON.stringify(v)); } catch {}
    // every shader source handed to a context, counted by whether the water light's patch is in it (the front page and the library must have none of it)
    window.__src = { patched: 0, plain: 0 }; const ss = WebGL2RenderingContext.prototype.shaderSource; WebGL2RenderingContext.prototype.shaderSource = function (s, src) { if (/uWlLampN|uWlFog/.test(src)) window.__src.patched++; else window.__src.plain++; return ss.call(this, s, src); };
  }, [LOOKS, looks]);
  await page.goto(url + q, { waitUntil: 'domcontentloaded' });
  if (!/title=1/.test(q)) {
    await page.waitForFunction('window.__ready === true', null, { timeout: 240000 }); await sleep(300);
    await page.evaluate(() => { window.__hold = true; const g = window.__game; g.teach.on = false;
      const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
      window.T = { none,
        put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
        calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
        fresh(band, calm = true) { g.startRun(4242); g.run.hush = 1e9; if (band) g.enterFloor(band, false); if (calm) this.calm(); g.run.segs = 16; g.run.debt.whole = 16; g.run.longest = 16; g.buildFish(16); g.sim(1, none()); this.clean(); },
        clean() { for (const id of ['toast', 'card']) document.getElementById(id)?.classList.remove('on'); },
        view(o) { g.setMode('look'); this.put(o.x, o.y, o.z, o.yaw); g.rig.speed = 0; g.cam.zoom = o.zoom ?? 1; g.cam.ease = null;
          g.sim(o.settle ?? 0.4, { ...none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true }); g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); g.cam.pitch = o.pitch ?? 0.18; g.snap(); },
        // a free camera d metres off, h up, a radians round from the keeper's front, looking at a point mix of the way to the fish's middle
        aim({ d = 20, h = 12, a = 0.55, mix = 0.2, lift = 1.5, fov = 30, at = null } = {}) { const G = g.guard, p = G.pos, J = g.rig.joints, f = J[J.length >> 1], w = g.world;
          const x = at ? at[0] : p.x + (f.x - p.x) * mix, z = at ? at[2] : p.z + (f.z - p.z) * mix, y = w.height(x, z) + lift, ang = (G.mesh || G.root || G.rig.object).rotation.y + a;
          g.camera.fov = fov; g.camera.position.set(x + Math.sin(ang) * d, y + h, z + Math.cos(ang) * d); g.camera.up.set(0, 1, 0); g.camera.lookAt(x, y, z); g.camera.updateProjectionMatrix(); },
        looks(on) { g.wlight.set('on', on); g.world.contact?.set(on); },
        // the dive's clock stepped and drawn (the lamps fade in on it), nothing else moved
        tick(s) { for (let t = 0; t < s; t += 1 / 30) { g.run.time += 1 / 30; g.renderer.render(g.scene, g.camera); } },
      };
    });
  }
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
// the same view with every look on, and (pair) with the water light and contact shadows off; the free camera kept (aim) if given
async function shot(page, name, pair = false, aim = null) {
  for (const on of pair ? [true, false] : [true]) {
    await page.evaluate(([on, aim]) => { const T = window.T; T.looks(on); T.clean(); if (aim) T.aim(aim); else window.__game.snap(); T.tick(0.6); if (aim) T.aim(aim); }, [on, aim]);
    if (!aim) await frame(page); await page.screenshot({ path: path.join(OUT, `${name}-${on ? 'on' : 'off'}.png`) });
  }
  await page.evaluate(() => window.T.looks(true));
}
const H = (page, x, z) => page.evaluate(({ x, z }) => window.__game.world.height(x, z), { x, z });

if (PARTS.includes('wide')) { // one wide view a band: from the start, looking toward the rift, the camera pulled back and up
  const page = await open();
  for (const b of [0, 1, 2, 3, 4]) {
    await page.evaluate((b) => window.T.fresh(b), b);
    const v = await page.evaluate(() => { const w = window.__game.world, s = w.spawn, g = w.goal || w.rift || s; return { x: s.x, z: s.z, yaw: Math.atan2(w.wrap(g.x - s.x), w.wrap(g.z - s.z)) }; });
    await page.evaluate((v) => window.T.view({ ...v, y: window.__game.world.height(v.x, v.z) + 4, pitch: 0.32, zoom: 2.6 }), v);
    await shot(page, `wide-b${b + 1}`, true);
  }
  notes.wide = await page.evaluate(() => window.__src); await page.close();
}
if (PARTS.includes('basin')) { // the Keeper's basin, a column broken
  const page = await open();
  await page.evaluate(() => window.T.fresh(2));
  const b = await page.evaluate(() => { const g = window.__game, B = g.basin, c = B.columns[0]; return { x: B.plan.x, z: B.plan.z, cx: c.x, cz: c.z }; });
  const a = Math.atan2(b.cx - b.x, b.cz - b.z) + 0.5, fx = b.cx + Math.sin(a) * 9, fz = b.cz + Math.cos(a) * 9, yaw = Math.atan2(b.cx - fx, b.cz - fz);
  const v = { x: fx, y: (await H(page, fx, fz)) + 4, z: fz, yaw, turn: 0.35, pitch: 0.42, zoom: 1.4 };
  await page.evaluate((b) => { const g = window.__game, B = g.basin; B.smash(B.columns[0], { x: b.x, z: b.z }); g.sim(2.5, window.T.none()); }, b);
  await page.evaluate((v) => window.T.view(v), v); await shot(page, 'basin-broken', true);
  notes.basin = await page.evaluate(() => ({ standing: window.__game.basin.columns.filter((c) => c.standing).length, all: window.__game.basin.columns.length }));
  await page.close();
}
if (PARTS.includes('heart')) { // the colonnade's heart (band 4), from the corridor's end, and from above
  const page = await open();
  await page.evaluate(() => window.T.fresh(3));
  const l = await page.evaluate(() => { const l = window.__game.world.landmark, h = l.heart, e = l.mid(0.85); return { hx: h.x, hz: h.z, ex: e.x, ez: e.z, x: l.x, z: l.z }; });
  const yaw = Math.atan2(l.hx - l.ex, l.hz - l.ez);
  await page.evaluate((o) => window.T.view(o), { x: l.ex, y: (await H(page, l.ex, l.ez)) + 2.2, z: l.ez, yaw, pitch: 0.18, zoom: 1.1 }); await shot(page, 'heart-near', true);
  await page.evaluate((o) => window.T.view(o), { x: l.ex, y: (await H(page, l.ex, l.ez)) + 2.2, z: l.ez, yaw, pitch: 0.75, zoom: 2.2 }); await shot(page, 'heart-above', true);
  await page.close();
}
if (PARTS.includes('keeper')) { // the Keeper's fight on band 3 (the great claw's wind-up, the stomp's tell, an open numb leg)
  const page = await open();
  const fresh = () => page.evaluate(() => { const g = window.__game, T = window.T; T.fresh(2); const G = g.guard, S = G.state;
    G.debug.set('stalk'); Object.assign(S, { cool: 99, stun: 0, chargeT: 99, digT: 99, jabT: 99, stompT: 99, bellyT: 99, met: true }); g.sim(0.6, T.none()); });
  const until = (state, k, secs) => page.evaluate(([state, k, secs]) => { const g = window.__game, S = g.guard.state; let t = 0; while (t < secs && !(S.state === state && (S.T > 0 ? 1 - S.t / S.T : 1) >= k)) { g.sim(1 / 60, window.T.none()); t += 1 / 60; } g.run.hush = 1e9; return `${S.state} ${(S.T > 0 ? 1 - S.t / S.T : 1).toFixed(2)}`; }, [state, k, secs]);
  // the slam: the fish 9 m before it, its front; let the fight run until the claw is 0.7 into its wind-up
  await fresh();
  await page.evaluate(() => { const g = window.__game, G = g.guard, S = G.state, yaw = G.mesh.rotation.y, x = G.pos.x + Math.sin(yaw) * 9, z = G.pos.z + Math.cos(yaw) * 9; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), yaw + Math.PI / 2); g.run.hush = 0; g.run.safe = 1e9; Object.assign(S, { cool: 0, chargeT: 99, digT: 99, jabT: 99, stompT: 99, bellyT: 99 }); });
  notes.slam = await until('slam', 0.7, 6); await shot(page, 'keeper-slam', true, { d: 22, h: 13, a: 0.6, mix: 0.3 });
  // the stomp's tell: a body under it
  await fresh();
  await page.evaluate(() => { const g = window.__game, G = g.guard, S = G.state, yaw = G.mesh.rotation.y, x = G.pos.x, z = G.pos.z; g.rig.reset(g.rig.pos.clone().set(x - Math.cos(yaw) * 2.6, g.world.height(x, z) + 1.6, z + Math.sin(yaw) * 2.6), yaw + Math.PI / 2); g.run.hush = 0; g.run.safe = 1e9; Object.assign(S, { cool: 0, stompT: 0 }); });
  notes.stomp = await until('stomp', 0.8, 3); await shot(page, 'keeper-stomp', true, { d: 21, h: 14, a: -0.7, mix: 0 });
  // legs: cracked, numb (open), off, the Keeper resting
  await fresh();
  await page.evaluate(() => { const G = window.__game.guard, S = G.state; G.debug.crack(1); G.debug.crack(2); G.debug.numb(2); G.debug.crack(3); G.debug.numb(3); G.debug.tear(3, false); S.stun = 0; G.debug.set('rest', 30); for (const b of G.debug.limbs()) b.bait.life = 0; window.__game.sim(0.5, window.T.none()); });
  notes.legs = await page.evaluate(() => window.__game.guard.state.leg.join('')); await shot(page, 'keeper-legs', true, { d: 14, h: 9, a: 1.5, mix: 0, lift: 1.5 });
  await page.close();
}
if (PARTS.includes('library')) { // the specimen library: on and off must be the same picture
  for (const looks of [true, false]) {
    const page = await open('', looks);
    for (const id of ['keeper', 'humboldt', 'mason']) {
      await page.evaluate((id) => { const g = window.__game; g.setPaused(true); g.openLibrary(id); g.lib.pick(id); g.lib.state.turn = false; for (let k = 0; k < 30; k++) g.lib.frame(1 / 60); }, id);
      await frame(page); await page.screenshot({ path: path.join(OUT, `lib-${id}-${looks ? 'on' : 'off'}.png`) });
    }
    notes[`library-${looks}`] = await page.evaluate(() => window.__src); await page.close();
  }
}
if (PARTS.includes('front')) { // the front page, on and off (its own renderer: none of the looks should reach it)
  for (const looks of [true, false]) {
    const page = await open('?title=1', looks); await sleep(9000);
    await page.screenshot({ path: path.join(OUT, `front-${looks ? 'on' : 'off'}.png`) });
    notes[`front-${looks}`] = await page.evaluate(() => ({ src: window.__src, frames: window.__front?.frames })); await page.close();
  }
}
// how far apart two stills are: the mean of |a - b| over every channel (0 to 255), from the PNGs decoded in a page
const pngs = fs.readdirSync(OUT).filter((f) => /-(on|off)\.png$/.test(f));
const pairs = [...new Set(pngs.map((f) => f.replace(/-(on|off)\.png$/, '')))].filter((n) => pngs.includes(`${n}-on.png`) && pngs.includes(`${n}-off.png`));
{ const ctx = await browser.newContext(), page = await ctx.newPage(); await page.setContent('<html><body></body></html>');
  for (const n of pairs) { const [a, b] = [`${n}-on.png`, `${n}-off.png`].map((f) => 'data:image/png;base64,' + fs.readFileSync(path.join(OUT, f)).toString('base64'));
    notes[`diff ${n}`] = await page.evaluate(async ([a, b]) => { const load = (s) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = s; }); const [A, B] = await Promise.all([load(a), load(b)]);
      const c = document.createElement('canvas'); c.width = A.width; c.height = A.height; const x = c.getContext('2d'); x.drawImage(A, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data; x.drawImage(B, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
      let s = 0, same = 0; for (let i = 0; i < da.length; i += 4) { const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); s += d; if (!d) same++; } return { mean: +(s / (da.length / 4 * 3)).toFixed(2), same: +(same / (da.length / 4)).toFixed(3) }; }, [a, b]); }
  await page.close(); }
notes.errors = errors;
fs.writeFileSync(path.join(OUT, 'stills.json'), JSON.stringify(notes, null, 1)); console.log(JSON.stringify(notes, null, 1));
await browser.close(); server.close();
