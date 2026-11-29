// Photographs the Mason's fight in the dive (the Workbench's Fight the Mason), beat by beat, for his contact sheet:
//   node tools/shot_mason.mjs [prefix] [name…]     writes out/shots/<prefix>-<name>.png and out/shots/<prefix>.json (labels, and the top view's scale)
//   then: python3 tools/mason_sheet.py <prefix> /home/claude/mason-sheet.jpg
// Names: jar-look jar-plate bounce coil arm break naked ram two throw bait bribe top (all by default). Seen in stills only: none of this has been watched moving.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT ? path.resolve(process.env.GAME_ROOT) : path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const prefix = process.argv[2] || 'mason', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 800, height: 560 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library):not(#toast) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  const keep = () => Math.max(-1, Math.min(1, (g.world.height(g.rig.pos.x, g.rig.pos.z) + 1.6 - g.rig.pos.y) * 1.2));
  window.V = { none,
    fresh(segs = 16, press = 'dev-mason') { g.startRun(4242); g.run.hush = 0; g.run.favour = false; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.dropShells();
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
      g.sim(0.05, none); document.getElementById(press).click(); g.run.safe = 0; g.sim(0.05, none); return window.__mason.mason; },
    M: () => window.__mason.mason,
    put(x, z, a, lift = 1.6) { g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + lift, z), a); g.snap(); },
    toward(p, amount = 1, extra = {}) { const r = g.rig, dx = p.x - r.pos.x, dz = p.z - r.pos.z, d = Math.hypot(dx, dz) || 1; return { ...none, dir: { x: dx / d, y: 0, z: dz / d }, amount, vertical: keep(), ...extra }; },
    still: () => ({ ...none, vertical: keep() }),
    coil: () => ({ ...none, coil: 1, vertical: keep() }),
    // the dive's own camera, as it would be (the adventure camera behind the fish, or the plate's from high up)
    own(mode) { g.setMode(mode); g.cam.ease = null; for (let i = 0; i < 40; i++) g.sim(1 / 60, V.still()); g.snap(); },
    // a camera on a point, from a bearing `b` (0: from his den's open side), `far` off and `up` high, looking at `y` over the bed there
    cam(at, b = 0, far = 9, up = 4, y = 1) { const M = V.M(), a = M.plan.face + b, bed = g.world.height(at.x, at.z); g.camera.position.set(at.x + Math.sin(a) * far, bed + up, at.z + Math.cos(a) * far); g.camera.lookAt(at.x, bed + y, at.z); },
    him: () => V.M().worldPos,
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const want = (n) => !only.length || only.includes(n);
const labels = {};
const shot = async (name, label, setup) => { const extra = await page.evaluate(`(${setup})()`); await frame(); const file = path.join(OUT, `${prefix}-${name}.png`); await page.screenshot({ path: file }); labels[name] = { label, ...(extra || {}) }; console.log(`${file}  ${label}${extra ? '  ' + JSON.stringify(extra) : ''}`); };

if (want('jar-look')) await shot('jar-look', 'In his jar in his den, from the adventure camera, 10 m off', `() => { const g = window.__game, V = window.V; V.fresh(); window.__mason.put(10); V.own('look'); }`);
if (want('jar-plate')) await shot('jar-plate', 'The same from the plate camera', `() => { const g = window.__game, V = window.V; V.fresh(); window.__mason.put(10); V.own('point'); }`);
if (want('bounce')) for (const [i, at] of [[1, 0.12], [2, 0.3], [3, 0.75]]) await shot(`bounce${i}`, ['A ram at the jar: it rings', 'the fish turned away, dazed; his eyes narrow', 'he bites from the mouth; the jar unharmed'][i - 1], `() => { const g = window.__game, V = window.V; const M = V.fresh(), S = M.state, J = M.debug.jar(), c = J.a.clone().lerp(J.b, 0.5), a = M.plan.face + Math.PI;
  V.put(c.x - Math.sin(a) * 3.2, c.z - Math.cos(a) * 3.2, a); let t = 0, hit = -1; for (; t < 2; t += 1 / 60) { g.sim(1 / 60, V.toward(c, 1, { dashNow: t < 0.02 })); if (S.bounces && hit < 0) hit = t; if (hit >= 0 && t - hit >= ${at}) break; }
  V.cam(V.him(), 1.35, 7, 3.2, 1.1); return { bounces: S.bounces, narrow: +S.narrow.toFixed(2), segs: g.run.segs }; }`);
if (want('coil')) for (const st of [1, 2, 3]) await shot(`coil${st}`, `Coiled round the jar: crack stage ${st} of 3`, `() => { const g = window.__game, V = window.V; const M = V.fresh(), S = M.state, r0 = M.ring; V.put(r0.x + Math.sin(M.plan.face) * 3, r0.z + Math.cos(M.plan.face) * 3, M.plan.face + Math.PI + 1.2);
  for (let t = 0; t < 40 && S.stage < ${st}; t += 1 / 30) { const r = M.ring, d = Math.hypot(g.rig.snout.x - r.x, g.rig.snout.z - r.z); S.cool = ${st} === 2 ? S.cool : Math.max(S.cool, 0.5); g.sim(1 / 30, d > 2.5 ? V.toward(r, 0.7) : V.coil()); }
  g.sim(0.2, V.coil()); V.cam(V.him(), 0.6, 6.5, 4.2, 1.2); return { stage: S.stage, squeeze: +S.squeeze.toFixed(2), segs: g.run.segs }; }`);
if (want('arm')) await shot('arm', 'An arm told: raised high, its tip toward a segment, the spot lit softly', `() => { const g = window.__game, V = window.V; const M = V.fresh(), S = M.state, c = M.debug.crown(), a = M.plan.face; V.put(c.x + Math.sin(a + 0.4) * 2.6, c.z + Math.cos(a + 0.4) * 2.6, a + 2.2); S.cool = 0.1;
  for (let t = 0; t < 4 && !(S.arm && S.arm.phase === 'tell' && S.arm.k > 0.8); t += 1 / 60) g.sim(1 / 60, V.still()); V.cam(V.him(), -0.9, 7, 3.5, 1.3); return { arm: S.arm && S.arm.i, phase: S.arm && S.arm.phase }; }`);
if (want('break')) await shot('break', 'The jar breaks: he is bare', `() => { const g = window.__game, V = window.V; const M = V.fresh(), S = M.state, c = M.debug.crown(), a = M.plan.face; V.put(c.x + Math.sin(a) * 6, c.z + Math.cos(a) * 6, a + Math.PI); M.debug.squeezeTo(0.999); S.squeeze = 1.01; g.sim(0.25, V.still()); V.cam(V.him(), 0.5, 7, 3.6, 1); return { state: S.state, armour: S.armour }; }`);
if (want('naked')) await shot('naked', 'Bare, pale, running for a spare jar', `() => { const g = window.__game, V = window.V; const M = V.fresh(16, 'dev-mason-naked'), S = M.state; window.__mason.put(16); g.sim(1.3, V.still()); const r = S.refuge, at = { x: (V.him().x + r.x + M.root.position.x) / 2, z: (V.him().z + r.z + M.root.position.z) / 2 }; V.cam(at, 0.9, 10, 7, 0.5); return { state: S.state, to: r && r.kind }; }`);
if (want('ram')) await shot('ram', 'Intercepted: a ram on him bare hurts him (a bead goes)', `() => { const g = window.__game, V = window.V; const M = V.fresh(16, 'dev-mason-naked'), S = M.state; g.sim(0.6, V.still()); const c = M.debug.crown(), a = Math.atan2(c.x - g.rig.pos.x, c.z - g.rig.pos.z); V.put(c.x - Math.sin(a) * 2.6, c.z - Math.cos(a) * 2.6, a);
  for (let k = 0; k < 40 && S.hp === 3; k++) g.sim(1 / 30, V.toward(M.debug.crown(), 1, { dashNow: k === 0 || k === 20 })); g.sim(0.1, V.still()); V.cam(V.him(), 1.8, 6.5, 3.2, 1); return { hp: S.hp, state: S.state }; }`);
if (want('two')) await shot('two', 'Phase two: two drums held up as shields', `() => { const g = window.__game, V = window.V; const M = V.fresh(16, 'dev-mason-two'), S = M.state; window.__mason.put(11); S.throwT = 99; g.sim(1.5, V.still()); V.cam(V.him(), 0.35, 7.5, 2.6, 1.1); return { armour: S.armour, shields: S.shields }; }`);
if (want('throw')) for (const [n, k] of [['wind', 0.8], ['shot', -1]]) await shot(`throw-${n}`, n === 'wind' ? 'The wind-up: he goes dark, the shard up and back over his head' : 'The shard thrown at where the fish was', `() => { const g = window.__game, V = window.V; const M = V.fresh(16, 'dev-mason-two'), S = M.state; window.__mason.put(9); S.throwT = 0.05; S.cool = 99;
  for (let t = 0; t < 3; t += 1 / 60) { g.sim(1 / 60, V.still()); S.cool = 99; if (${k} > 0 ? S.wind && S.wind.k > ${k} : S.shot && S.shot.p.distanceTo(S.shot.to) < 4) break; } V.cam(V.him(), 1.3, 9, 3.4, 1.4); return { wind: !!S.wind, shot: !!S.shot }; }`);
if (want('bait')) await shot('bait', 'A shed tail draws him half out of the jar (a fish of 7 segments)', `() => { const g = window.__game, V = window.V; const M = V.fresh(7), S = M.state, c = M.debug.crown(), a = M.plan.face; V.put(c.x + Math.sin(a) * 4.3, c.z + Math.cos(a) * 4.3, a); S.cool = 99; g.shed();
  for (let t = 0; t < 6 && !(S.state === 'half' && S.outK > 0.9); t += 1 / 30) { S.cool = 99; g.sim(1 / 30, V.still()); } V.cam(V.him(), -1.2, 6.5, 3.4, 0.6); return { state: S.state, out: +S.outK.toFixed(2) }; }`);
if (want('bribe')) await shot('bribe', 'Bribed: 40 discs on his stone, and he takes them up', `() => { const g = window.__game, V = window.V; g.startRun(4242); g.run.hush = 0; g.sim(0.05, V.none); document.getElementById('dev-mason-stone').click(); g.sim(0.1, V.none); const M = V.M(), st = window.__mason.stone, P = st.plan; let o = null;
  for (let t = 0; t < 6 && !(o = g.interactOffer()); t += 1 / 30) g.sim(1 / 30, { ...V.none, dir: { x: Math.sin(P.yaw), y: 0, z: Math.cos(P.yaw) }, amount: 0.5 }); g.interact(); for (let t = 0; t < 20 && M.state.state !== 'take'; t += 1 / 30) g.sim(1 / 30, V.none); g.sim(1.2, V.none);
  const s = st.debug.at(), h = V.him(), at = { x: (s.x + h.x) / 2, z: (s.z + h.z) / 2 }; V.cam(at, 2.2, 9, 5, 0.6); return { state: M.state.state, paid: st.state.paid }; }`);
if (want('top')) await shot('top', 'His den and ground from above', `() => { const g = window.__game, V = window.V; const M = V.fresh(); window.__mason.put(30); g.sim(0.5, V.still()); const W = M.plan, o = M.root.position, bed = g.world.height(W.x, W.z);
  g.camera.position.set(W.x + o.x + 0.01, bed + 34, W.z + o.z); g.camera.up.set(Math.sin(W.face), 0, Math.cos(W.face)); g.camera.lookAt(W.x + o.x, bed, W.z + o.z); g.camera.updateMatrixWorld(); g.camera.up.set(0, 1, 0);
  const px = (x, z) => { const v = new g.THREE.Vector3(x + o.x, g.world.height(x, z), z + o.z).project(g.camera); return [Math.round((v.x + 1) / 2 * innerWidth), Math.round((1 - v.y) / 2 * innerHeight)]; };
  return { mid: px(W.x, W.z), leash: px(W.x + 11, W.z), den: px(W.x + 2.6, W.z), m10: [px(W.x, W.z), px(W.x + 10, W.z)], refuges: W.refuges.map((r) => [r.kind, ...px(r.x, r.z), +Math.hypot(r.x - W.x, r.z - W.z).toFixed(1)]) }; }`);
fs.writeFileSync(path.join(OUT, `${prefix}.json`), JSON.stringify(labels, null, 1));
await browser.close(); server.close();
