// The rift's dark look (riftlooks.js) through a whole dive: bands 1 to 4, each sealed (is the seal's gold still swelling? is the dark flat and still?),
// its keeper felled, the rift open (does the dark breathe?), the fish dived in (the toll, the descent, the next band's start), and the next band's
// rift dressed dark from its first frame. One page, under the lock as every browser run.
//   node tools/riftdark_dive.mjs [--wl]   (--wl: the water light on too; then every material in the dive's scene is also read for the patch:
//                                          one that should carry it and does not, or that carries a hook other than the patch's own wrapper)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const WL = process.argv.includes('--wl');
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const OUT = path.resolve('out/riftdive'); fs.mkdirSync(OUT, { recursive: true });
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
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(t.slice(0, 300)); console.log('[console]', t.slice(0, 300)); } });
await page.addInitScript(([wl]) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.riftlook', JSON.stringify('darkness')); localStorage.setItem('oarfish.wlight', JSON.stringify({ on: wl, caus: 1, loss: 1, fog: 1 })); } catch {} }, [WL]);
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const ev = (fn, arg) => page.evaluate(fn, arg);
await ev(async () => { window.__hold = true; const g = window.__game;
  const { RIFTLOOK } = await import('/game/riftlooks.js'); const { takes } = await import('/game/waterlight.js');
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none, RIFTLOOK, takes, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }, idle(s) { g.sim(s, none()); },
    calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group || b.actor?.object || {}).visible = false; } for (const h of g.foes.hooks || []) h.y0 += 500; },
    draw() { g.snap(); g.renderer.render(g.scene, g.camera); },
    // the rift's lamps and beam as drawn: how many visible meshes wear this band's dark tone (dressed dark), and how many are additive (the glow)
    dressed() { const i = g.world.index, tone = RIFTLOOK.tones[Math.min(i, RIFTLOOK.tones.length - 1)]; const hex = tone.dark.slice(1); let dark = 0;
      g.scene.traverse((o) => { if (o.isMesh && o.visible && o.material && !Array.isArray(o.material) && o.material.color && o.material.transparent && o.material.color.getHexString() === hex) dark++; }); return dark; },
    sealGlow() { let u = null; g.scene.traverse((o) => { const m = o.material; if (!u && m && m.uniforms && m.uniforms.uGlow && m.uniforms.uGold) u = m.uniforms.uGlow; }); return u ? u.value : null; },
    // water light: materials in the dive's scene that should carry the patch and do not, or carry it with a hook that is not its own wrapper
    patchScan() { const w = g.wlight; if (!w) return null; const out = { seen: 0, want: 0, has: 0, missed: [], lost: [] }; const done = new Set();
      g.scene.traverse((o) => { if (!o.material) return; for (const m of Array.isArray(o.material) ? o.material : [o.material]) { if (done.has(m)) continue; done.add(m); out.seen++;
        if (m.__wlGen !== w.state.gen) continue; // (not drawn since the switch: nothing to say)
        const want = w.on && takes(m); if (want) out.want++; if (m.__wlSaved) out.has++;
        if (want && !m.__wlSaved) out.missed.push(`${o.name || o.type}:${m.type}:${m.name}`);
        if (m.__wlSaved && m.onBeforeCompile !== m.__wlSaved.obc) out.lost.push(`${o.name || o.type}:${m.type}:${m.name}`); } });
      out.missed = out.missed.slice(0, 12); out.lost = out.lost.slice(0, 12); return out; },
  }; });

const shot = async (name) => { await ev(() => window.T.draw()); await page.screenshot({ path: path.join(OUT, `${WL ? 'wl-' : ''}${name}.png`) }); };
await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.hush = 0; g.run.segs = 40; g.run.longest = 40; g.run.debt.whole = 40; g.buildFish(40); T.calm(); g.run.safe = 1e9; T.idle(0.5); T.draw(); });
for (let b = 0; b < 4; b++) {
  const s = await ev(() => { const g = window.__game, T = window.T, r = g.world.rift, w = g.world.goal, out = { band: g.run.floor + 1, look: g.riftLook.look };
    T.calm(); g.run.safe = 1e9;
    // sealed: the fish over the rift's middle, looking at it
    T.put(w.x - r.nx * 12, r.y + 4, w.z - r.nz * 12, Math.atan2(r.nx, r.nz)); T.idle(0.2); T.draw();
    out.dressedSealed = T.dressed(); const st = [], gl = [], sg = [];
    for (let i = 0; i < 12; i++) { T.idle(0.25); T.draw(); st.push(+r.look.strength.toFixed(4)); gl.push(+g.world.rift.light().toFixed(3)); sg.push(T.sealGlow()); }
    // the glass seal (the other closed-rift look; the shoal, the default, has no gold): its gold is rift.light(), the glow's swell, in both rift looks
    const was = g.guard.seal?.state?.look; g.guard.reseal('glass'); for (let i = 0; i < 12; i++) { T.idle(0.25); T.draw(); sg.push(T.sealGlow()); }
    window.__sealWas = was;
    out.sealed = { seal: was, open: r.look.open, strength: [Math.min(...st), Math.max(...st)], light: [Math.min(...gl), Math.max(...gl)], sealGlow: ((q) => q.length ? [+Math.min(...q).toFixed(3), +Math.max(...q).toFixed(3)] : null)(sg.filter((v) => v !== null)), rim: r.look.rim };
    return out; });
  await shot(`b${b + 1}-sealed-glass`); await ev(() => { const g = window.__game; g.guard.reseal(window.__sealWas || 'shoal'); window.T.idle(0.3); }); await shot(`b${b + 1}-sealed`);
  const t = await ev(() => { const g = window.__game, T = window.T, r = g.world.rift, w = g.world.goal, out = {};
    try { g.guard.debug.fall(); } catch (e) { out.fallErr = String(e); }
    T.put(w.x - r.nx * 12, r.y + 4, w.z - r.nz * 12, Math.atan2(r.nx, r.nz)); T.idle(4.5); T.draw();
    const st = []; for (let i = 0; i < 32; i++) { T.idle(0.25); T.draw(); st.push(r.look.strength); }
    out.open = { look: r.look.open, breath: +r.look.breath.toFixed(3), strength: [+Math.min(...st).toFixed(4), +Math.max(...st).toFixed(4)], dressed: T.dressed(), sealGone: g.guard?.seal?.state?.gone ?? null };
    out.scan = T.patchScan();
    return out; });
  await shot(`b${b + 1}-open`);
  const d = await ev(() => { const g = window.__game, T = window.T, r = g.world.rift, w = g.world.goal, out = { segs0: g.run.segs, floor0: g.run.floor };
    T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); out.s1 = g.run.state; out.toll = g.run.toll;
    T.draw(); T.idle(0.5); T.draw(); T.idle(2.5); T.draw();
    out.floor = g.run.floor; out.state = g.run.state; out.segs = g.run.segs; out.name = g.world.floor.name; out.lookNext = g.world.rift ? { dressed: T.dressed(), open: g.world.rift.look.open, rim: g.world.rift.look.rim } : 'no rift';
    out.scan = T.patchScan(); return out; });
  console.log(JSON.stringify({ ...s, ...t, dive: d }));
  check(`band ${b + 1}, darkness: sealed the dark lies flat and still, the seal's gold still swells; open it breathes; diving in pays the toll and starts band ${b + 2}, whose rift is dressed dark`,
    s.look === 'darkness' && s.dressedSealed > 0 && !s.sealed.open && s.sealed.strength[1] - s.sealed.strength[0] < 1e-3 && s.sealed.light[1] - s.sealed.light[0] > 0.2 && s.sealed.sealGlow && s.sealed.sealGlow[1] - s.sealed.sealGlow[0] > 0.2
    && !t.fallErr && t.open.look && t.open.strength[1] - t.open.strength[0] > 0.03 && t.open.strength[1] <= 1.0501 && t.open.strength[0] >= 0.9499
    && d.s1 === 'descend' && d.floor === b + 1 && d.state === 'play' && d.segs < d.segs0 && (b === 3 ? d.lookNext === 'no rift' : d.lookNext.dressed > 0) && !errors.length,
    JSON.stringify({ errors: errors.length }));
  if (WL) check(`band ${b + 1} and ${b + 2}, water light on: every material drawn that should carry the patch does, and none has lost it`,
    t.scan && !t.scan.missed.length && !t.scan.lost.length && d.scan && !d.scan.missed.length && !d.scan.lost.length, JSON.stringify({ open: t.scan, next: d.scan }));
}
await shot('b5-start');
const fin = await ev(() => { const g = window.__game, T = window.T; T.idle(3); T.draw(); return { floor: g.run.floor, state: g.run.state, scan: T.patchScan() }; });
check('band 5 reached and runs, nothing thrown', fin.floor === 4 && fin.state === 'play' && !errors.length, JSON.stringify(fin));
console.log('errors', errors.length, 'failures', failures);
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
