// The sand answers (game/sand.js, bed24): ripples, puffs, trails, checked in the frozen world (world 130), and their pictures for the sheet.
//   flock -w 7200 /tmp/oarfish-heavy.lock node tools/sand_check.mjs [check] [shots] [phone] [cost] [--out out/sand]   (CHROME=/usr/bin/google-chrome here)
// check: the mask (open sand rippled, built ground and the rift not), ripples drawn on open sand and not on built ground (stills with them on and off),
//   no bed height changed by them, steady under a moving camera (frame-to-frame difference with them on against off, plate and adventure cameras),
//   puffs on each event (a dash low over the sand, the belly touching down, a bite near the bed, a jar broken, a dash into low stone, the Keeper's
//   steps) under the cap and none over paving or stone, trails where the belly drags, fading, wrapping at the tile's edge, cleared on a new band, the
//   three Workbench switches live and kept, all three on the three bed styles and the five bands with the contact shadows on, no page error.
// shots: ripples off / on at the plate and a grazing angle on bands 1, 2, 4 with the water light off and on; a dash puff, a touchdown puff, a jar,
//   the Keeper stepping; a trail fresh and half faded; all three on a phone on its side. phone: the touch device's frame-time rule. cost: frame time.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const parts = ['check', 'shots', 'phone', 'cost'].filter((p) => argv.includes(p)); if (!parts.length) parts.push('check', 'phone');
const OUT = opt('--out', 'out/sand'), ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json', '.webmanifest': 'application/json' };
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
let failures = 0; const errors = [];
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
// mean absolute difference of two stills (0..255), over the whole picture or a box [x0, y0, x1, y1] as parts of it
const diff = (a, b, box = [0, 0, 1, 1]) => +execFileSync('python3', ['-c', `import sys; from PIL import Image; import numpy as n
a=n.asarray(Image.open(sys.argv[1]).convert('RGB')).astype(float); b=n.asarray(Image.open(sys.argv[2]).convert('RGB')).astype(float)
h,w,_=a.shape; x0,y0,x1,y1=[float(v) for v in sys.argv[3:7]]; s=(slice(int(y0*h),int(y1*h)),slice(int(x0*w),int(x1*w)))
print(round(abs(a[s]-b[s]).mean(),3))`, a, b, ...box.map(String)]).toString().trim();

async function open({ bed = 'bold', size = { width: 960, height: 540 }, mobile = false, ls = {} } = {}) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, ...(mobile ? { isMobile: true, hasTouch: true } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 400)}`); console.log(`[${m.type()}]`, t.slice(0, 400)); } });
  await page.addInitScript(([b, ls]) => { window.__noNursery = true; window.__world = 'frozen'; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.bed', JSON.stringify(b)); for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, JSON.stringify(v)); } catch {} }, [bed, ls]);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game; g.teach.on = false;
    const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none,
      put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
      calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; if (g.barra) for (const f of g.barra.fish) { f.state = 'cool'; f.cool = 1e9; } },
      fresh(band = 0, segs = 14) { g.startRun(4242); g.run.hush = 0; if (band || g.run.floor !== 0) g.enterFloor(band, false); this.calm(); g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.run.safe = 1e9; g.sim(0.5, none()); },
      view(o) { g.setMode(o.mode || 'look'); this.put(o.x, o.y, o.z, o.yaw); g.rig.speed = 0; g.cam.zoom = o.zoom ?? 1; g.cam.ease = null;
        g.sim(o.settle ?? 0.3, { ...none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true }); g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); if (o.pitch !== undefined) g.cam.pitch = o.pitch; g.snap(); },
      // an open stretch of sand near the start (mask over 0.95 for 8 m round, nothing solid within 10 m), and a built place (a ruin's middle)
      spots() { const w = g.world, wr = w.wrap, s = w.spawn, sol = w.solids.filter((c) => !c.off); let open = null, built = null;
        const away = w.sites.filter((t) => t[3] === 'bloom' || t[3] === 'quiet'); // (not in the bloom water or the quiet side's places: their creatures move between two stills)
        for (const [R, Q] of [[8, 10], [5, 6], [4, 4]]) for (let r = 14; r < w.size / 2 && !open; r += 3) for (let a = 0; a < 6.28 && !open; a += 0.2) { const x = s.x + Math.sin(a) * r, z = s.z + Math.cos(a) * r;
          if (w.rift && w.rift.in(x, z) > -25) continue; if (away.some((t) => Math.hypot(wr(t[0] - x), wr(t[1] - z)) < t[2] * 0.75 + 10)) continue; let ok = true; for (let dx = -R; dx <= R && ok; dx += 4) for (let dz = -R; dz <= R && ok; dz += 4) if (w.sandAt(x + dx, z + dz) < 0.95) ok = false;
          if (ok && sol.every((c) => Math.hypot(wr(c.x - x), wr(c.z - z)) > c.r + Q)) open = { x, z }; }
        const ruins = w.sites.filter((t) => !t[3] && t[2] >= 6 && (!w.rift || w.rift.in(t[0], t[1]) < -20) && Math.hypot(wr(t[0] - s.x), wr(t[1] - s.z)) > 12);
        if (ruins.length) built = { x: ruins[0][0], z: ruins[0][1] };
        return { open, built, wind: [w.ripples.uRipB.value.z, w.ripples.uRipB.value.w] }; },
    };
  });
  const ev = (fn, arg) => page.evaluate(fn, arg);
  const shot = async (name) => { await ev(() => { for (const id of ['card', 'toast']) document.getElementById(id)?.classList.remove('on'); window.__game.snap(); }); await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); const f = path.join(OUT, `${name}.png`); await page.screenshot({ path: f }); return f; };
  return { page, ctx, ev, shot };
}
const setSand = (ev, k, on) => ev(([k, on]) => { const g = window.__game, S = g.sand.SAND; if (S.on[k] !== on) { window.__leaf?.show?.('work'); document.getElementById(`dev-${k}`).click(); } }, [k, on]);

if (parts.includes('check') || parts.includes('shots')) {
  const { page, ev, shot } = await open();
  await ev(() => window.T.fresh(0));
  const sp = await ev(() => window.T.spots());
  console.log('spots (band 1)', JSON.stringify(sp));
  // ---- the mask
  const mask = await ev(({ open, built }) => { const w = window.__game.world; return { open: w.sandAt(open.x, open.z), built: built ? w.sandAt(built.x, built.z) : null, rift: w.rift ? w.sandAt(w.goal.x, w.goal.z) : null }; }, sp);
  check('the mask: open sand is sand (1), a ruin\'s middle and the rift\'s middle are not (0)', mask.open > 0.95 && mask.built !== null && mask.built < 0.05 && mask.rift < 0.05, JSON.stringify(mask));
  // ---- ripples on open sand, not on built ground: stills with them on and off, the plate and a grazing look
  const yawUp = Math.atan2(-sp.wind[0], -sp.wind[1]) + 0.5;
  const V = { plate: { mode: 'point', x: sp.open.x, y: 0, z: sp.open.z, yaw: yawUp, zoom: 0.9 }, graze: { mode: 'look', x: sp.open.x, y: 0, z: sp.open.z, yaw: yawUp, pitch: 0.12, zoom: 1.2 } };
  const lift = async (v, up) => ({ ...v, y: await ev(([x, z]) => window.__game.world.height(x, z), [v.x, v.z]) + up });
  const stills = {};
  for (const [name, v0] of Object.entries(V)) { const v = await lift(v0, name === 'plate' ? 2.6 : 1.6); for (const on of [false, true]) { await setSand(ev, 'ripples', on); await ev((v) => window.T.view(v), v); stills[`${name}-${on ? 'on' : 'off'}`] = await shot(`b1-${name}-rip-${on ? 'on' : 'off'}`); } }
  // the same frame drawn twice, ripples off and on, nothing stepped between (the page's own loop is held): the mean difference over a box of the picture
  const pairDiff = (box) => ev((box) => { const g = window.__game, R = g.renderer, gl = R.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, U = g.sand.SAND_U.uRipOn, was = U.value;
    const grab = (on) => { U.value = on; R.render(g.scene, g.camera); const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px; };
    const a = grab(0), b = grab(1), c = grab(0); U.value = was; let d = 0, n = 0, f = 0; const x0 = Math.floor(box[0] * W), x1 = Math.floor(box[2] * W), y0 = Math.floor((1 - box[3]) * H), y1 = Math.floor((1 - box[1]) * H);
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { const k = (y * W + x) * 4; for (let q = 0; q < 3; q++) { d += Math.abs(a[k + q] - b[k + q]); f += Math.abs(a[k + q] - c[k + q]); } n += 3; } return { d: +(d / n).toFixed(3), floor: +(f / n).toFixed(3) }; }, box);
  const dOpen = {}; for (const [name, v0] of Object.entries(V)) { const v = await lift(v0, name === 'plate' ? 2.6 : 1.6); await setSand(ev, 'ripples', true); await ev((v) => window.T.view(v), v); dOpen[name] = await pairDiff(name === 'plate' ? [0.1, 0.55, 0.9, 0.95] : [0.1, 0.6, 0.9, 0.98]); }
  let dBuilt = null; if (sp.built) { const v = await lift({ mode: 'point', x: sp.built.x, z: sp.built.z, yaw: yawUp, zoom: 0.7 }, 3); await ev((v) => window.T.view(v), v); await shot('b1-built-rip-on'); dBuilt = await pairDiff([0.3, 0.3, 0.7, 0.7]); }
  check('ripples show on open sand (one frame drawn with them off and on, nothing stepped between: plate and grazing) and not on a ruin\'s ground', dOpen.plate.d > 1 && dOpen.graze.d > 0.6 && dOpen.plate.floor < 0.05 && dBuilt !== null && dBuilt.d < 0.2, JSON.stringify({ dOpen, dBuilt }));
  // ---- no bed height changed: the bed's drawn positions with them on and off, and world.height
  const heights = await ev(() => { const g = window.__game, w = g.world, bed = g.scene.children.find((o) => o.isMesh && o.geometry?.attributes?.aSand); const a = bed.geometry.attributes.position.array; let h = 0; for (let i = 0; i < a.length; i += 97) h = (h * 31 + Math.round(a[i] * 1000)) | 0; let s = 0; for (let x = 1; x < w.size; x += 7) for (let z = 1; z < w.size; z += 7) s += w.height(x, z) + w.drawn(x, z); return { h, s: +s.toFixed(4) }; });
  await setSand(ev, 'ripples', false); await ev(() => window.__game.sim(0.05, window.T.none()));
  const heights2 = await ev(() => { const g = window.__game, w = g.world, bed = g.scene.children.find((o) => o.isMesh && o.geometry?.attributes?.aSand); const a = bed.geometry.attributes.position.array; let h = 0; for (let i = 0; i < a.length; i += 97) h = (h * 31 + Math.round(a[i] * 1000)) | 0; let s = 0; for (let x = 1; x < w.size; x += 7) for (let z = 1; z < w.size; z += 7) s += w.height(x, z) + w.drawn(x, z); return { h, s: +s.toFixed(4) }; });
  check('no height of the bed changes with the ripples (they are shading only)', heights.h === heights2.h && heights.s === heights2.s, JSON.stringify([heights, heights2]));
  await setSand(ev, 'ripples', true);
  // ---- steady under a moving camera: the camera turned 0.01 rad a frame over six frames; the mean frame-to-frame difference over the bed with
  // ripples on, against off (a shimmer would raise it far above the bed's own)
  const steady = {};
  for (const [name, v0] of Object.entries(V)) { const v = await lift(v0, name === 'plate' ? 2.6 : 1.6); for (const on of [false, true]) { await setSand(ev, 'ripples', on); await ev((v) => window.T.view(v), v); const fs2 = [];
    for (let i = 0; i < 6; i++) { await ev(() => { const g = window.__game; g.cam.yaw += 0.01; g.snap(); }); fs2.push(await shot(`mv-${name}-${on ? 'on' : 'off'}-${i}`)); }
    let d = 0; for (let i = 1; i < fs2.length; i++) d += diff(fs2[i - 1], fs2[i], [0.05, 0.5, 0.95, 0.98]); steady[`${name}-${on ? 'on' : 'off'}`] = +(d / (fs2.length - 1)).toFixed(3); for (const f of fs2) fs.unlinkSync(f); } }
  check('steady under a moving camera: frame-to-frame difference over the bed with ripples on within 1.35 times (and 1.5 levels) of off, in both cameras', ['plate', 'graze'].every((n) => steady[`${n}-on`] <= Math.max(steady[`${n}-off`] * 1.35, steady[`${n}-off`] + 1.5)), JSON.stringify(steady));

  // ---- puffs on each event
  const P0 = await ev(() => window.__game.sand.puffs.stats.bursts);
  const ev1 = await ev(({ open }) => { const g = window.__game, T = window.T, w = g.world, S = g.sand.puffs.stats, out = {};
    const low = (yaw) => { T.put(open.x, w.height(open.x, open.z) + 0.75, open.z, yaw); g.run.dashCool = 0; g.run.stamina = 1; g.sim(0.1, T.none()); };
    let b = S.bursts; low(0.3); g.sim(1 / 60, { ...T.none(), dir: { x: Math.sin(0.3), y: 0, z: Math.cos(0.3) }, dashNow: true }); g.sim(0.3, { ...T.none(), dir: { x: Math.sin(0.3), y: 0, z: Math.cos(0.3) } }); out.dash = S.bursts - b;
    b = S.bursts; T.put(open.x + 4, w.height(open.x + 4, open.z) + 3.4, open.z, 1); g.sim(0.05, T.none()); for (let t = 0; t < 2.5 && S.bursts === b; t += 0.05) g.sim(0.05, { ...T.none(), dir: { x: 1, y: 0, z: 0 }, vertical: -1, sprint: true }); out.touch = S.bursts - b;
    b = S.bursts; T.put(open.x, w.height(open.x, open.z) + 0.75, open.z, 0); g.sim(0.6, T.none()); g.run.safe = 0; g.run.hush = 0; out.bit = g.sand.hurt(Math.min(4, g.rig.joints.length - 1)); g.run.safe = 1e9; g.sim(0.05, T.none()); out.bite = S.bursts - b;
    // a jar
    const sandy = (q) => w.sandAt(q.x, q.z) >= 0.35 || Array.from({ length: 8 }, (_, i) => i * 0.785).some((a) => w.sandAt(q.x + Math.sin(a) * 1.6, q.z + Math.cos(a) * 1.6) >= 0.35); const u = w.urns.find((q) => !q.broken && sandy(q)) || w.urns.find((q) => !q.broken); out.jars = w.urns.length; out.sandyJars = w.urns.filter(sandy).length; out.jarSand = u ? +w.sandAt(u.x, u.z).toFixed(2) : null;
    if (u) { b = S.bursts; const yaw = 0.9; T.put(u.x - Math.sin(yaw) * 2.2, u.y + u.size * 0.5, u.z - Math.cos(yaw) * 2.2, yaw); g.run.dashCool = 0; g.run.stamina = 1; g.sim(1 / 60, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, dashNow: true }); for (let t = 0; t < 0.5 && !u.broken; t += 1 / 60) g.sim(1 / 60, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } }); out.jar = { broken: !!u.broken, puffs: S.bursts - b, refused: S.refused }; }
    // a dash into low stone (a boulder, a rock, a fallen block) standing on sand
    const c = w.solids.find((q) => !q.off && (q.top !== undefined ? q.top - w.height(q.x, q.z) < 2.5 && q.top - w.height(q.x, q.z) > 0.5 : q.y - q.r < w.height(q.x, q.z) + 1) && q.r > 0.6 && w.sandAt(q.x + q.r + 0.6, q.z) > 0.4);
    if (c) { b = S.bursts; const x = c.x + c.r + 2.6, z = c.z; T.put(x, w.height(x, z) + 0.9, z, -Math.PI / 2); g.run.dashCool = 0; g.run.stamina = 1; g.sim(1 / 60, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, dashNow: true }); g.sim(0.4, { ...T.none(), dir: { x: -1, y: 0, z: 0 } }); out.ram = S.bursts - b; } else out.ram = 'no low stone';
    // none over paving or stone, and the cap
    out.stone = g.sand.puff(open.x + 1e-3, open.z, 1) > 0; const rb = w.sites.find((t) => !t[3] && t[2] >= 6); out.overStone = rb ? g.sand.puff(rb[0], rb[1], 1) : null;
    for (let i = 0; i < 60; i++) g.sand.puff(open.x + (i % 6), open.z + Math.floor(i / 6), 1); g.sim(0.02, T.none()); out.alive = g.sand.puffs.alive; out.most = g.sand.puffs.most; out.max = S.most;
    return out; }, sp);
  check('puffs: a dash low over the sand, the belly touching down, a bite near the bed, a jar broken (where it stands on sand, or with sand within 1.6 m: on world 130\'s 1st band none does, all five stand on paving, and the puff is refused by the rule), a dash into low stone each raise one', ev1.dash >= 1 && ev1.touch >= 1 && ev1.bite >= 1 && ev1.jar?.broken && (ev1.jar.puffs >= 1 || (ev1.sandyJars === 0 && ev1.jar.refused >= 1)) && ev1.ram >= 1, JSON.stringify(ev1));
  check('puffs stay under the cap (60 bursts at once), and none rises over a ruin\'s paving', ev1.alive <= ev1.most && ev1.max <= ev1.most && ev1.overStone === 0, JSON.stringify({ alive: ev1.alive, most: ev1.most, max: ev1.max, overStone: ev1.overStone }));
  if (parts.includes('shots')) { // a dash puff and a touchdown puff, from the adventure camera
    for (const [name, k] of [['puff-dash', 0.85], ['puff-touch', 0.6]]) { await ev(({ open, k }) => { const g = window.__game, w = g.world; g.sand.puffs.clear(); window.T.view({ mode: 'look', x: open.x - 3, y: w.height(open.x - 3, open.z) + 1.4, z: open.z, yaw: Math.PI / 2, pitch: 0.2, zoom: 0.75 }); g.sand.puff(open.x, open.z, k); g.sim(0.3, window.T.none()); }, { open: sp.open, k }); await shot(`b1-${name}`); } }
  // ---- the Keeper's steps (band 3)
  await ev(() => window.T.fresh(2));
  const kp = await ev(() => { const g = window.__game, T = window.T, G = g.guard, S = g.sand.puffs.stats, w = g.world, b = S.bursts, st = g.sand.trails.stats.stamps;
    const K = G.pos, a = 1.2; T.put(K.x + Math.sin(a) * 16, w.height(K.x, K.z) + 3, K.z + Math.cos(a) * 16, a + Math.PI); g.run.safe = 1e9;
    for (let t = 0; t < 6; t += 0.1) g.sim(0.1, T.none()); return { puffs: S.bursts - b, steps: G.rig.walker.body.steps, foot: g.sand.trails.stats.stamps - st, kind: G.kind }; });
  check('the Keeper\'s feet raise sand where they come down, and leave footprints', kp.kind === 'keeper' && kp.puffs >= 1 && kp.foot >= 1, JSON.stringify(kp));
  if (parts.includes('shots')) { await ev(() => { const g = window.__game, G = g.guard, w = g.world, a = 1.2; window.T.view({ mode: 'look', x: G.pos.x + Math.sin(a) * 13, y: w.height(G.pos.x, G.pos.z) + 2.4, z: G.pos.z + Math.cos(a) * 13, yaw: a + Math.PI, pitch: 0.25, zoom: 1.1 }); for (let t = 0; t < 1.5; t += 0.1) g.sim(0.1, window.T.none()); }); await shot('b3-keeper-steps'); }

  if (parts.includes('shots')) { // a jar breaking: the first band with a jar that stands on sand, or has sand beside it
    for (const bi of [0, 1, 2, 3, 4]) { await ev((bi) => window.T.fresh(bi), bi);
      const got = await ev(() => { const g = window.__game, w = g.world, T = window.T, sandy = (q) => Array.from({ length: 9 }, (_, i) => i).some((i) => w.sandAt(q.x + (i ? Math.sin(i * 0.785) * 1.6 : 0), q.z + (i ? Math.cos(i * 0.785) * 1.6 : 0)) >= 0.35);
        const u = w.urns.find((q) => !q.broken && sandy(q)); if (!u) return null; const yaw = 0.9; window.T.view({ mode: 'look', x: u.x - Math.sin(yaw) * 2.4, y: u.y + u.size * 0.5, z: u.z - Math.cos(yaw) * 2.4, yaw, pitch: 0.3, zoom: 0.8, settle: 0.05 });
        g.run.dashCool = 0; g.run.stamina = 1; g.sim(1 / 60, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, dashNow: true }); for (let t = 0; t < 0.6 && !u.broken; t += 1 / 60) g.sim(1 / 60, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } }); g.sim(0.15, T.none()); g.cam.yaw = g.rig.yaw + Math.PI + 0.6; g.snap(); return { band: w.index + 1, broken: u.broken, puffs: g.sand.puffs.alive }; });
      if (got) { console.log('jar shot', JSON.stringify(got)); await shot('jar-break'); break; } } }
  // ---- trails (band 1): a belly dragged over open sand, written, faded, wrapped, cleared on a new band
  await ev(() => window.T.fresh(0, 18));
  const tr = await ev(({ open, wind }) => { const g = window.__game, T = window.T, w = g.world, R = g.sand.trails, out = {};
    const yaw = Math.atan2(wind[1], -wind[0]); T.put(open.x - Math.sin(yaw) * 6, w.height(open.x, open.z) + 0.7, open.z - Math.cos(yaw) * 6, yaw); const s0 = R.stats.stamps;
    for (let t = 0; t < 4; t += 1 / 30) g.sim(1 / 30, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, vertical: -1, gentle: true });
    out.stamps = R.stats.stamps - s0; const buf = R.read(), N = R.texels; let most = 0, lit = 0; for (let i = 0; i < N * N; i++) { most = Math.max(most, buf[i * 4]); if (buf[i * 4] > 20) lit++; } out.most = most; out.lit = lit; out.on = g.sand.SAND_U.uTrailOn.value;
    out.tile = +R.tile.toFixed(2); out.texels = N; out.ok = (w.size / R.tile) % 1 < 1e-9;
    return out; }, sp);
  check('trails: a belly dragged along open sand writes into the texture (8-bit, one tile repeating a whole number of times across the band)', tr.stamps > 5 && tr.most > 100 && tr.lit > 50 && tr.on === 1 && tr.ok, JSON.stringify(tr));
  if (parts.includes('shots')) { await ev(({ open, wind }) => { const g = window.__game, w = g.world, yaw = Math.atan2(wind[1], -wind[0]); const fx = open.x + Math.sin(yaw) * 9, fz = open.z + Math.cos(yaw) * 9; g.rig.reset(new g.THREE.Vector3(fx, w.height(fx, fz) + 3.5, fz), yaw); g.setMode('point'); g.cam.zoom = 0.8; g.cam.ease = null; g.cam.yaw = yaw; g.cam.pitch = 0.75; g.sim(0.02, window.T.none()); g.snap(); }, sp); await shot('b1-trail-fresh'); }
  const fade = await ev(() => { const g = window.__game, R = g.sand.trails, T = window.T, mx = () => { const b = R.read(); let m = 0; for (let i = 0; i < b.length; i += 4) m = Math.max(m, b[i]); return m; };
    const p0 = g.rig.pos.clone(), y0 = g.world.height(p0.x, p0.z) + 4; const a = mx(); const hold = () => { g.rig.reset(new g.THREE.Vector3(p0.x, y0, p0.z), g.rig.yaw); }; hold();
    for (let t = 0; t < 22; t += 0.25) { g.sim(0.25, T.none()); hold(); } const b = mx(); for (let t = 0; t < 30; t += 0.25) { g.sim(0.25, T.none()); hold(); } const c = mx(); return { a, half: b, gone: c, fades: R.stats.fades, young: +R.young.toFixed(1) }; });
  check('trails fade: about half gone in 22 s, gone by 52 s (SAND.trail.fade 45 s)', fade.half < fade.a * 0.75 && fade.half > fade.a * 0.25 && fade.gone < 12, JSON.stringify(fade));
  if (parts.includes('shots')) { // half faded: a fresh one, 22 s on
    await ev(({ open, wind }) => { const g = window.__game, T = window.T, w = g.world, yaw = Math.atan2(wind[1], -wind[0]); T.put(open.x - Math.sin(yaw) * 6, w.height(open.x, open.z) + 0.7, open.z - Math.cos(yaw) * 6, yaw);
      for (let t = 0; t < 4; t += 1 / 30) g.sim(1 / 30, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, vertical: -1, gentle: true });
      const p = g.rig.pos.clone(); for (let t = 0; t < 22; t += 0.25) { g.sim(0.25, T.none()); g.rig.reset(new g.THREE.Vector3(p.x, w.height(p.x, p.z) + 3, p.z), yaw); }
      const fx = open.x + Math.sin(yaw) * 9, fz = open.z + Math.cos(yaw) * 9; g.rig.reset(new g.THREE.Vector3(fx, w.height(fx, fz) + 3.5, fz), yaw); g.setMode('point'); g.cam.zoom = 0.8; g.cam.ease = null; g.cam.yaw = yaw; g.cam.pitch = 0.75; g.sim(0.02, T.none()); g.snap(); }, sp); await shot('b1-trail-half'); }
  const wrap = await ev(() => { const g = window.__game, R = g.sand.trails, S = R.tile, N = R.texels; R.clear(); const x = Math.round(g.rig.pos.x / S) * S + 0.02, z = g.rig.pos.z; R.stamp(x, z, 0.3, 1); R.update(0, g.rig.pos);
    const b = R.read(), v = (((z / S) % 1) + 1) % 1, row = Math.floor(v * N), at = (c) => b[(row * N + c) * 4]; return { left: Math.max(at(0), at(1), at(2)), right: Math.max(at(N - 1), at(N - 2), at(N - 3)) }; });
  check('a mark at the tile\'s edge is drawn across it too (the trails wrap as the band does)', wrap.left > 60 && wrap.right > 60, JSON.stringify(wrap));
  const moved = await ev(() => { const g = window.__game, R = g.sand.trails, S = R.tile, N = R.texels, w = g.world; R.clear(); const p = g.rig.pos.clone(); R.stamp(p.x, p.z, 0.4, 1); R.update(0, p); const before = R.read().reduce((a, v, i) => (i % 4 === 0 && v > 20 ? a + 1 : a), 0);
    // the fish goes 0.7 of a tile on: the mark is now behind the window's far edge, and the strip it lies in is cleared before it can show ahead
    const q = p.clone(); q.x += S * 0.7; R.update(0, q); const after = R.read().reduce((a, v, i) => (i % 4 === 0 && v > 20 ? a + 1 : a), 0); return { before, after, cleared: R.stats.cleared }; });
  check('moving on by most of a tile clears the strip that comes into the window (what was behind does not show ahead: no smear)', moved.before > 3 && moved.after === 0, JSON.stringify(moved));
  const band = await ev(({ open }) => { const g = window.__game, R = g.sand.trails; R.stamp(g.rig.pos.x, g.rig.pos.z, 0.4, 1); R.update(0, g.rig.pos); g.enterFloor(1, false); window.T.calm(); g.sim(0.05, window.T.none()); const b = R.read(); let m = 0; for (let i = 0; i < b.length; i += 4) m = Math.max(m, b[i]); return { most: m, tile: +R.tile.toFixed(2) }; }, sp);
  check('a new band clears the trails (and takes its own tile: 144 m in 4 of 36 m)', band.most === 0 && Math.abs(band.tile - 36) < 1e-6, JSON.stringify(band));

  // ---- the switches: live and kept
  const sw = await ev(() => { const g = window.__game, S = g.sand.SAND, U = g.sand.SAND_U, out = {}; window.__leaf?.show?.('work');
    for (const k of ['ripples', 'puffs', 'trails']) { const b = document.getElementById(`dev-${k}`); const was = S.on[k]; b.click(); g.sim(0.05, window.T.none()); out[k] = { label: b.textContent, kept: localStorage.getItem(`oarfish.${k}`), now: S.on[k], was };
      if (k === 'ripples') out[k].uniform = U.uRipOn.value; if (k === 'trails') out[k].uniform = U.uTrailOn.value; b.click(); g.sim(0.05, window.T.none()); out[k].back = S.on[k]; out[k].kept2 = localStorage.getItem(`oarfish.${k}`); }
    const L = g.analytics?.looks?.() || null; return { out, group: !!document.querySelector('#bench') }; });
  check('the three Workbench switches ("Sand ripples / puffs / trails: on / off") are live and kept in localStorage', ['ripples', 'puffs', 'trails'].every((k) => sw.out[k].was === true && sw.out[k].now === false && sw.out[k].kept === 'false' && sw.out[k].back === true && sw.out[k].kept2 === 'true' && /: off$/.test(sw.out[k].label)) && sw.out.ripples.uniform === 0 && sw.out.trails.uniform === 0, JSON.stringify(sw.out));

  // ---- every band, every bed style, contact shadows on: stills of open sand with all three working, and no error
  if (parts.includes('shots')) {
    for (const [bi, name] of [[0, 'b1'], [1, 'b2'], [3, 'b4']]) {
      await ev((bi) => window.T.fresh(bi), bi); const s2 = await ev(() => window.T.spots()); if (!s2.open) { console.log(`no open sand found on band ${bi + 1}`); continue; }
      const yu = Math.atan2(-s2.wind[0], -s2.wind[1]) + 0.5;
      for (const wl of [false, true]) { await ev((on) => { const g = window.__game; if (!!g.wlight.on !== on) g.wlight.set('on', on); }, wl);
        for (const [vn, v0] of [['plate', { mode: 'point', zoom: 0.9 }], ['graze', { mode: 'look', pitch: 0.12, zoom: 1.2 }]]) { const v = { ...v0, x: s2.open.x, z: s2.open.z, yaw: yu }; v.y = (await ev(([x, z]) => window.__game.world.height(x, z), [v.x, v.z])) + (vn === 'plate' ? 2.6 : 1.6);
          for (const on of [false, true]) { await setSand(ev, 'ripples', on); await ev((v) => window.T.view(v), v); await shot(`${name}-${vn}-wl${wl ? 1 : 0}-rip${on ? 1 : 0}`); } } }
      await ev(() => { const g = window.__game; if (g.wlight.on) g.wlight.set('on', false); });
    }
  }
  if (parts.includes('check')) {
    const all = [];
    for (const bed of ['bold', 'gentle', 'flat']) { const P = await open({ bed, ls: { 'oarfish.contact': true } }); const r = await P.ev(async () => { const g = window.__game, out = [];
        for (let b = 0; b < 5; b++) { window.T.fresh(b); const sp = window.T.spots(); const w = g.world; let n = 0, s = 0; for (let x = 0; x < w.size; x += 4) for (let z = 0; z < w.size; z += 4) { n++; s += w.sandAt(x, z); }
          let puff = 0, mark = 0; if (sp.open) { puff = g.sand.puff(sp.open.x, sp.open.z, 0.5); g.sand.trails.stamp(sp.open.x, sp.open.z, 0.3, 1); g.sand.trails.update(0, g.rig.pos); mark = g.sand.trails.stats.stamps; }
          g.sim(0.1, window.T.none()); out.push({ b: b + 1, sand: +(s / n).toFixed(2), open: !!sp.open, puff, mark, style: w.bed?.plan?.style || 'flat', contact: g.CONTACT.on }); }
        return out; }); all.push(...r.map((x) => ({ bed, ...x }))); await P.ctx.close(); }
    check('all three on the three bed styles and the five bands, contact shadows on: open sand found, a puff raised and a mark made on each (no page error)', all.length === 15 && all.every((r) => r.open && r.puff > 0 && r.mark > 0 && r.contact) && !errors.length, JSON.stringify(all.map((r) => `${r.bed}/${r.b}:${r.sand}${r.open ? '' : ' NO OPEN'}${r.puff ? '' : ' no puff'}`)));
  }
}

if (parts.includes('phone')) {
  // a phone on its side (a touch screen, 844 x 390): puffs at half the count; the trails turn themselves off after SAND.trail.phone.after s of play when the
  // frame time is over SAND.trail.phone.ms (this software renderer is far slower than that, so here they always do), the ripples and puffs stay on
  const { page, ev, shot } = await open({ size: { width: 844, height: 390 }, mobile: true });
  await ev(() => window.T.fresh(0, 18)); const sp = await ev(() => window.T.spots());
  const before = await ev(() => { const g = window.__game; return { most: g.sand.puffs.most, trails: g.sand.auto.trails, phone: !!g.touch?.phone }; });
  await ev(() => { window.__hold = false; }); // real frames
  await sleep(1000 * (await ev(() => window.__game.sand.SAND.trail.phone.after)) + 9000);
  await ev(() => { window.__hold = true; });
  const after = await ev(() => { const g = window.__game, A = g.sand.auto; return { trails: A.trails, ft: A.n ? +(A.ft / A.n).toFixed(1) : null, n: A.n, ripples: g.sand.SAND_U.uRipOn.value, puffs: g.sand.SAND.on.puffs, uTrail: g.sand.SAND_U.uTrailOn.value }; });
  check('a phone: half the puffs; its trails turn off once its frame time is over the rule\'s (here, in software, always), ripples and puffs still on', before.most === 48 && before.trails === true && after.trails === false && after.ripples === 1 && after.puffs === true && after.uTrail === 0, JSON.stringify({ before, after }));
  if (sp.open) { await setSand(ev, 'trails', false); await setSand(ev, 'trails', true); // (by hand: on again, for the picture of all three)
    await ev(({ open, wind }) => { const g = window.__game, T = window.T, w = g.world, yaw = Math.atan2(wind[1], -wind[0]); T.put(open.x - Math.sin(yaw) * 6, w.height(open.x, open.z) + 0.7, open.z - Math.cos(yaw) * 6, yaw);
      for (let t = 0; t < 3; t += 1 / 30) g.sim(1 / 30, { ...T.none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, vertical: -1, gentle: true }); g.sand.puff(g.rig.pos.x, g.rig.pos.z, 0.8); g.sim(0.25, T.none()); g.setMode('point'); g.cam.yaw = yaw + Math.PI + 0.3; g.snap(); }, sp);
    await shot('phone-all-three'); }
}

if (parts.includes('cost')) {
  // frame time: the same view drawn 12 times (each read back, so the draw is done), sand on against off, bands 1 and 4
  const { ev } = await open();
  for (const b of [0, 3]) { await ev((b) => window.T.fresh(b), b); const sp = await ev(() => window.T.spots()); if (!sp.open) continue;
    const r = await ev(async ({ open }) => { const g = window.__game, w = g.world, gl = g.renderer.getContext(), px = new Uint8Array(4), set = (on) => { for (const k of ['ripples', 'puffs', 'trails']) g.sand.SAND.on[k] = on; g.sand.step(0); };
      window.T.view({ mode: 'look', x: open.x, y: w.height(open.x, open.z) + 1.6, z: open.z, yaw: 0.5, pitch: 0.15, zoom: 1.2 }); g.sand.puff(open.x + 2, open.z + 2, 1); g.sand.trails.stamp(open.x, open.z, 0.3, 1);
      const time = (on) => { set(on); g.renderer.render(g.scene, g.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); const ts = []; for (let i = 0; i < 12; i++) { const t0 = performance.now(); g.renderer.render(g.scene, g.camera); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); ts.push(performance.now() - t0); } ts.sort((a, c) => a - c); return { med: +ts[6].toFixed(1), calls: g.renderer.info.render.calls }; };
      const off1 = time(false), on1 = time(true), off2 = time(false), on2 = time(true); set(true); return { off: [off1.med, off2.med], on: [on1.med, on2.med], calls: [off1.calls, on1.calls] }; }, sp);
    console.log(`cost band ${b + 1}: a drawn frame off ${r.off.join(' / ')} ms, on ${r.on.join(' / ')} ms; draw calls off ${r.calls[0]}, on ${r.calls[1]} (software renderer: only the comparison means anything)`); }
}
check('no page error', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nall sand checks passed');
process.exit(failures ? 1 : 0);
