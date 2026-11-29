// The water's looks (game/waterlooks.js, drawn by game/currentsfx.js; the currents trial on the 2nd band): checks, pictures and the readability numbers.
//   node tools/waterlooks_check.mjs [--shots] [--worlds 4242,1,2] [--more 7,31]     (under the lock, as every browser run; CHROME=/usr/bin/google-chrome here)
// Checks: each look builds, as one draw, within its triangle budget (1.5 times the streaks' at most), counted by the renderer itself; the Workbench
// switch changes it live, fading (no step bigger than a frame's share of the fade, the old one gone and the new one whole after the fade);
// the choice is kept over a reload. With --shots it also photographs, into out/shots/wl-*.png: every look and none at all, from the adventure
// camera 15 m from a weak and a strong current, in each world (for tools/waterlooks_read.py), and in world 4242 close up in each, and from above
// with the fish; then `python3 tools/waterlooks_read.py` measures and `python3 tools/waterlooks_sheet.py` lays the contact sheet out.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const OUT = (n) => path.resolve(ROOT, `out/shots/wl-${n}.png`);
fs.mkdirSync(path.resolve(ROOT, 'out/shots'), { recursive: true });
const shots = process.argv.includes('--shots');
const wi = process.argv.indexOf('--worlds'), worlds = wi > 0 ? process.argv[wi + 1].split(',').map(Number) : [4242, 1, 2];
const mi = process.argv.indexOf('--more'), more = mi > 0 ? process.argv[mi + 1].split(',').map(Number) : []; // more worlds, photographed only from 15 m (to find a darker one for the sheet)
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const t0 = Date.now();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 820 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 400)); });
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.currents', '1'); } catch {} });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
const boot = async () => { await page.goto(url, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await page.evaluate(async () => { window.__hold = true; const g = window.__game; g.teach.on = false; window.WL = await import('/game/waterlooks.js');
    window.T = { none: () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }), put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); } }; }); };
const ev = (fn, arg) => page.evaluate(fn, arg);
const frame = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await boot();

// a fresh dive on the 2nd band of a world, hunters away, a body of 14; returns the places: a weak current's bank and middle, the bonus spring's ring
const band2 = (seed) => ev((seed) => { const g = window.__game, C = window.__currents, w0 = null; void w0; g.startRun(seed); g.run.hush = 0; g.enterFloor(1, false);
  for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
  g.run.segs = 14; g.run.debt.whole = 14; g.run.longest = 14; g.buildFish(14); g.run.safe = 1e9; g.sim(6, window.T.none()); // (six seconds: the band's name has faded)
  const cur = C.cur, w = g.world, list = cur.plan.list.filter((c) => c.tier === 'weak'), c = list.find((x) => x.id === 'trunk') || list.sort((a, b) => b.len - a.len)[0], i = Math.floor(c.pts.length / 2), [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az);
  const nx = (bz - az) / l, nz = -(bx - ax) / l, s = cur.plan.spring; let sx = w.wrap(s.x - w.goal.x), sz = w.wrap(s.z - w.goal.z); const sl = Math.hypot(sx, sz); sx /= sl; sz /= sl;
  return { weak: { bank: [bx + nx * c.half, bz + nz * c.half], mid: [bx, bz], out: [nx, nz] }, strong: { bank: [s.x + sx * s.r1, s.z + sz * s.r1], mid: [s.x + sx * (s.r0 + s.r1) / 2, s.z + sz * (s.r0 + s.r1) / 2], out: [sx, sz] } }; }, seed);
// the fish `d` metres out from the bank facing across (the camera behind it), as tools/currents_shots.mjs; d < 0: in the middle; 'above': the plate camera steep over the fish in the middle
const view = (p, d, mode) => ev(({ p, d, mode }) => { const g = window.__game, T = window.T, above = mode === 'above'; g.setMode(above ? 'point' : mode); const back = mode === 'look' ? 4.5 : 0, [bx, bz] = d < 0 ? p.mid : p.bank, [nx, nz] = p.out, x = bx + nx * Math.max(0, d - back), z = bz + nz * Math.max(0, d - back), yaw = Math.atan2(-nx, -nz);
  T.put(x, g.world.height(x, z) + 3, z, d < 0 ? yaw + Math.PI / 2 : yaw); g.cam.yaw = (d < 0 ? yaw + Math.PI / 2 : yaw) + Math.PI; g.cam.pitch = above ? 1.2 : mode === 'look' ? 0.3 : 0.56; g.cam.zoom = above ? 1.5 : 1; g.cam.ease = null; g.rig.speed = 0; g.sim(d < 0 ? 0.6 : 1.2, T.none()); g.snap(); }, { p, d, mode });
// show one look at once (or none: 'none'), with nothing else stepped
const show = (look) => ev((look) => { const g = window.__game, fx = window.__currents.cur.fx; if (look !== 'none') window.WL.waterLook.set(look);
  for (const k of Object.keys(fx.fade)) fx.fade[k] = k === look ? 1 : 0; fx.update(0, { camera: g.camera, head: g.rig.joints[0], on: true }); }, look);
const shot = async (name) => { await frame(); await frame(); await page.screenshot({ path: OUT(name) }); };
const LOOKS = ['streaks', 'silk', 'bubbles', 'lines'];

// ---- 1. each look builds, one draw, within budget (the renderer's own count: the scene drawn with it and with no look at all)
{ const place = await band2(4242); await view(place.strong, 15, 'look');
  const s = await ev(async () => { const g = window.__game, fx = window.__currents.cur.fx, out = {}; const R = g.renderer;
    const count = (look) => { for (const k of Object.keys(fx.fade)) fx.fade[k] = k === look ? 1 : 0; if (look !== 'none') window.WL.waterLook.set(look); fx.update(0, { camera: g.camera, head: g.rig.joints[0], on: true }); R.render(g.scene, g.camera); return { calls: R.info.render.calls, tris: R.info.render.triangles }; };
    const none = count('none');
    for (const look of ['streaks', 'silk', 'bubbles', 'lines']) { const c = count(look), L = fx.looks[look]; out[look] = { calls: c.calls - none.calls, tris: c.tris - none.tris, count: L.count, per: L.per, meshes: fx.group.children.filter((m) => m.name.startsWith('currents-') || m === fx.streaks).filter((m) => m.visible).length }; }
    return out; });
  for (const look of LOOKS) console.log('      cost', look, JSON.stringify(s[look]));
  check('each look builds and is drawn as one draw call', LOOKS.every((l) => s[l].calls === 1 && s[l].meshes === 1), JSON.stringify(LOOKS.map((l) => s[l].calls)));
  check('each look\'s triangles are within 1.5 times the streaks\' (and as many as it says it draws)', LOOKS.every((l) => s[l].tris <= 1.5 * s.streaks.tris && s[l].tris === s[l].count * s[l].per), JSON.stringify(LOOKS.map((l) => s[l].tris))); }

// ---- 2. the Workbench switch: through the four looks, live, fading; the label says the look
{ const s = await ev(() => { const g = window.__game, fx = window.__currents.cur.fx, out = { steps: [] }; window.WL.waterLook.set('streaks'); for (const k of Object.keys(fx.fade)) fx.fade[k] = k === 'streaks' ? 1 : 0; fx.update(0, { camera: g.camera, head: g.rig.joints[0], on: true });
    window.__leaf?.show?.('work'); window.__bench?.reveal?.('dev-water'); const b = document.getElementById('dev-water'); out.labels = [b.textContent];
    for (let i = 0; i < 4; i++) { const was = fx.look; b.click(); g.setPaused(false); const now = window.WL.waterLook.look; out.labels.push(b.textContent);
      let worst = 0, prev = { ...fx.fade }, both = false;
      for (let t = 0; t < 1.2; t += 1 / 30) { g.sim(1 / 30, window.T.none()); for (const k of Object.keys(fx.fade)) worst = Math.max(worst, Math.abs(fx.fade[k] - prev[k])); if (fx.looks[was]?.mesh.visible && fx.looks[now]?.mesh.visible) both = true; prev = { ...fx.fade }; }
      out.steps.push({ was, now, worst: +worst.toFixed(3), both, after: Object.fromEntries(Object.entries(fx.fade).map(([k, v]) => [k, +v.toFixed(2)])), visible: Object.entries(fx.looks).filter(([, L]) => L.mesh.visible).map(([k]) => k) }); }
    out.stored = localStorage.getItem('oarfish.water'); return out; });
  console.log('      labels', JSON.stringify(s.labels));
  const ok = s.steps.every((st) => st.both && st.worst <= (1 / 30) / 0.8 + 1e-3 && st.after[st.now] === 1 && st.visible.length === 1 && st.visible[0] === st.now);
  check('the Workbench\'s "Water look" goes through silk threads, bubble chains, flow lines and back to streaks, live: each fades in as the last fades out, never more than a frame\'s share at a time, and only the new one is left',
    ok && s.labels.join('|') === 'Water look: streaks|Water look: silk threads|Water look: bubble chains|Water look: flow lines|Water look: streaks', JSON.stringify(s.steps)); }

// ---- 3. remembered over a reload (as the rings' look)
{ await ev(() => { window.__leaf?.show?.('work'); document.getElementById('dev-water').click(); document.getElementById('dev-water').click(); window.__game.setPaused(false); }); // streaks -> silk -> bubbles
  const before = await ev(() => window.WL.waterLook.look);
  await boot(); await band2(4242);
  const s = await ev(() => ({ look: window.WL.waterLook.look, fx: window.__currents.cur.fx.look, label: document.getElementById('dev-water').textContent, shown: Object.entries(window.__currents.cur.fx.looks).filter(([, L]) => L.mesh.visible).map(([k]) => k) }));
  check('the choice is kept over a reload, and a new band shows it at once, not fading in', before === 'bubbles' && s.look === 'bubbles' && s.fx === 'bubbles' && s.label === 'Water look: bubble chains' && s.shown.join() === 'bubbles', JSON.stringify({ before, ...s })); }

// ---- 4. the pictures and the stills to measure
if (shots) {
  for (const seed of [...worlds, ...more]) {
    const place = await band2(seed);
    for (const tier of ['weak', 'strong']) { await view(place[tier], 15, 'look'); for (const look of ['none', ...LOOKS]) { await show(look); await shot(`${seed}-${tier}-15-${look}`); } }
    if (seed === worlds[0]) for (const tier of ['weak', 'strong']) for (const [d, mode, tag] of [[-1, 'look', 'in'], [-1, 'above', 'above']]) { await view(place[tier], d, mode); for (const look of ['none', ...LOOKS]) { await show(look); await shot(`${seed}-${tier}-${tag}-${look}`); } }
    console.log('shots', seed);
  }
  await ev(() => { const g = window.__game; g.cam.zoom = 1; g.setMode('point'); });
}
await ev(() => window.WL.waterLook.set('streaks'));
console.log(failures ? `${failures} failed` : 'all passed', `in ${Math.round((Date.now() - t0) / 1000)} s`);
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
