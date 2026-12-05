// Does the game leak GPU objects (or memory) across band entries, dives and the library? One page, under the lock as every browser run.
//   node tools/leak_check.mjs [--entries 15] [--dives 6] [--lib 3] [--out out/leak/<name>.json]
//   GAME_ROOT=<a copy of an older commit> node tools/leak_check.mjs …   the same sequence on that copy (it must have window.__game's startRun, enterFloor, sim)
//   --who: also name what is left on the GPU (what was drawn, is out of the scene and was never disposed; the maker's stack), the heap then not to be read
//   LEAK_LOOKS=1: every look on (water light and its six dials at 1, contact shadows on, rift look darkness), set before the page loads
// The WebGL context's create* / delete* are counted from an init script (programs, shaders, buffers, textures, vertex arrays, framebuffers,
// renderbuffers): live = made - deleted. After each step the page's garbage is collected (CDP) and the JS heap read. renderer.info.memory
// (geometries, textures) and renderer.info.programs.length are three.js's own counts. A line per step; the whole table in the json.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const ENTRIES = +arg('--entries', 15), DIVES = +arg('--dives', 6), LIBS = +arg('--lib', 3);
// --deaths n --descents m (the full check of 5 Dec, the descent): the page on the frozen world with saving on (?world=frozen&save=1); n deaths (discs
// carried, so a heap is left each time; the band's nest, the snapshot's shells waiting, respawns run), alternately on bands 1 and 2, then m new descents
// each taken down two rifts with a death on each band and a save; read after each
const DEATHS = +arg('--deaths', 0), DESCENTS = +arg('--descents', 0);
const SWIMS = (arg('--swim', '') || '').split(',').filter(Boolean).map(Number), SWIM_FIRST = process.argv.includes('--swim-first'), SWIM_S = +arg('--swim-s', 20); // --swim 3,4,5: a swim of SWIM_S s across each of those bands (1 to 5), at the end (or first, --swim-first), as lamps_check's repro swims
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const OUT = path.resolve(arg('--out', 'out/leak/run.json')); fs.mkdirSync(path.dirname(OUT), { recursive: true });
const LOOKS = process.env.LEAK_LOOKS === '1', WHO = process.argv.includes('--who'); // --who: name what is kept (its maps hold what they name, so the heap is not to be read then)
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
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 })).newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram|CONTEXT_LOST/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 300)}`); console.log('[console]', t.slice(0, 300)); } });
await page.addInitScript((LOOKS) => {
  window.__noNursery = true;
  try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' }));
    if (LOOKS) { localStorage.setItem('oarfish.wlight', JSON.stringify({ on: true, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 })); localStorage.setItem('oarfish.contact', 'true'); localStorage.setItem('oarfish.riftlook', JSON.stringify('darkness')); } } catch { /* refused */ }
  const C = window.__gl = {};
  const kinds = [['Program', 'prog'], ['Shader', 'shader'], ['Buffer', 'buf'], ['Texture', 'tex'], ['VertexArray', 'vao'], ['Framebuffer', 'fbo'], ['Renderbuffer', 'rbo']];
  for (const proto of [window.WebGL2RenderingContext?.prototype, window.WebGLRenderingContext?.prototype]) { if (!proto) continue;
    for (const [k, n] of kinds) { const mk = proto['create' + k], del = proto['delete' + k]; if (!mk || !del) continue; C[n] ||= { made: 0, gone: 0 };
      proto['create' + k] = function (...a) { const o = mk.apply(this, a); if (o) C[n].made++; return o; };
      proto['delete' + k] = function (o) { if (o && !o.__gone) { o.__gone = 1; C[n].gone++; } return del.call(this, o); }; } }
  let ctxs = 0; const gc = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (t, ...a) { const c = gc.call(this, t, ...a); if (c && /webgl/.test(t) && !this.__counted) { this.__counted = 1; window.__glctx = ++ctxs; } return c; };
}, LOOKS);
await page.goto(url + (DEATHS || DESCENTS ? '?world=frozen&save=1' : ''), { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 300000 });
const cdp = await page.context().newCDPSession(page);
const ev = (fn, a) => page.evaluate(fn, a);
await ev((WHO) => { window.__hold = true; if (!WHO) return; const g = window.__game, R = g.renderer, T = g.THREE, seen = window.__geos = new Map();
  const chain = (o) => { const n = []; for (let p = o; p && n.length < 5; p = p.parent) n.push(`${p.name || p.type}${p.isInstancedMesh ? '[inst]' : ''}`); return n.join(' < '); };
  const rbd = R.renderBufferDirect.bind(R); R.renderBufferDirect = function (camera, scene, geometry, material, object, group) {
    if (object.isInstancedMesh && !window.__inst.has(object)) window.__inst.set(object, { at: window.__phase || '', who: chain(object), geo: geometry.__made || '?', n: object.count });
    if (!seen.has(geometry)) seen.set(geometry, { at: window.__phase || '', who: chain(object), geo: `${geometry.type}${geometry.name ? ' ' + geometry.name : ''} n${geometry.attributes.position?.count}`, mat: material.type, scene: scene === g.scene ? 'dive' : 'other' });
    return rbd(camera, scene, geometry, material, object, group); };
  // what three.js holds on the GPU: a geometry gets its 'dispose' listener when first uploaded, and loses it when disposed; its maker's stack is kept at its first attribute
  const live = window.__up = new Map(), BG = T.BufferGeometry.prototype, sa = BG.setAttribute; BG.setAttribute = function (n, a) { if (!this.__made) this.__made = (new Error().stack || '').split('\n').slice(2, 6).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' <- '); return sa.call(this, n, a); };
  const ED = T.EventDispatcher.prototype, ae = ED.addEventListener, re = ED.removeEventListener;
  ED.addEventListener = function (type, fn) { if (type === 'dispose' && this.isBufferGeometry && !live.has(this)) live.set(this, { at: window.__phase || '', made: this.__made || '?', type: this.type, n: this.attributes.position?.count }); return ae.call(this, type, fn); };
  ED.removeEventListener = function (type, fn) { if (type === 'dispose' && this.isBufferGeometry) live.delete(this); return re.call(this, type, fn); };
  window.__inst = new Map(); const idp = T.InstancedMesh.prototype.dispose; T.InstancedMesh.prototype.dispose = function () { const r = window.__inst.get(this); if (r) r.gone = 1; return idp.call(this); };
  // an attribute swapped on a geometry already on the GPU: the old one's buffer is never let go by three.js
  window.__swap = new Map(); const sa2 = BG.setAttribute; BG.setAttribute = function (n, a) { const old = this.attributes[n]; if (old && old !== a && live.has(this)) { const k = (new Error().stack || '').split('\n').slice(2, 5).map((l) => l.trim().replace(/^at /, '').replace(/https?:\/\/[^/]+\//, '')).join(' <- ') + ` [${n}]`; window.__swap.set(k, (window.__swap.get(k) || 0) + 1); } return sa2.call(this, n, a); };
  const d = T.BufferGeometry.prototype.dispose; T.BufferGeometry.prototype.dispose = function () { seen.get(this) && (seen.get(this).gone = 1); return d.call(this); }; }, WHO);
const rows = [], result = { root: ROOT, looks: LOOKS, rows };
async function read(label) {
  await cdp.send('HeapProfiler.collectGarbage'); await cdp.send('HeapProfiler.collectGarbage');
  const heap = await cdp.send('Runtime.getHeapUsage');
  const r = await ev(() => { const g = window.__game, R = g.renderer, live = {}; for (const [k, v] of Object.entries(window.__gl)) live[k] = v.made - v.gone;
    let objs = 0; g.scene.traverse(() => objs++);
    return { geo: R.info.memory.geometries, tex: R.info.memory.textures, progs: R.info.programs.length, live, made: { prog: window.__gl.prog.made, buf: window.__gl.buf.made }, objs, kids: g.scene.children.length, lost: R.getContext().isContextLost(), ctx: window.__glctx || 0, looks: `${g.wlight?.on ? 'wl' : '-'}${g.CONTACT?.on ? '+contact' : ''}` }; });
  const row = { label, ...r, heapMB: +(heap.usedSize / 1048576).toFixed(1), errs: errors.length }; rows.push(row);
  console.log(`${label.padEnd(16)} geo ${String(r.geo).padStart(5)} tex ${String(r.tex).padStart(4)} progs ${String(r.progs).padStart(4)} | live prog ${r.live.prog} shader ${r.live.shader} buf ${r.live.buf} tex ${r.live.tex} vao ${r.live.vao ?? '-'} fbo ${r.live.fbo} rbo ${r.live.rbo} | made prog ${r.made.prog} buf ${r.made.buf} | objs ${r.objs} kids ${r.kids} | heap ${row.heapMB} MB ${r.looks} | errors ${errors.length}${r.lost ? ' LOST' : ''}`);
}
// a band played a little: stepped 2 s in eighths, drawn after each (the ahead judging of the 2nd band runs in the 1st band's frames)
const phase = (p) => (WHO ? ev((p) => { window.__phase = p; }, p) : null);
const play = (secs = 2) => ev((secs) => { const g = window.__game, none = { dir: { x: 0.2, y: 0, z: 1 }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  for (let t = 0; t < secs; t += 0.25) { g.sim(0.25, none); g.snap?.(); g.renderer.render(g.scene, g.camera); } }, secs);
// a swim across band b (1 to 5) as lamps_check's repro swims it: a fresh band, its hunters put away, a slow circle at 30 frames a second, each drawn
const swim = async (b) => { await ev(([b, S]) => { const g = window.__game, r = g.renderer, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  g.startRun(4242); if (b > 1) g.enterFloor(b - 1, false); for (const list of [g.foes.biters, g.foes.leeches || [], g.foes.mines || []]) for (const h of list) { h.alive = false; const o = h.mesh || h.group || h.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
  const gl = r.getContext(), ms = []; let lost = null;
  // --slow-draws: every draw timed (a sync after each), the ones over 300 ms named: which object, which material, which pass
  if (window.__slowDraws && !r.__timed) { r.__timed = 1; const rbd = r.renderBufferDirect.bind(r); window.__draws = []; r.renderBufferDirect = function (camera, scene, geometry, material, object, group) { const t = performance.now(); const out = rbd(camera, scene, geometry, material, object, group); gl.getError(); const dt = performance.now() - t;
    if (dt > 300) { const n = []; for (let o = object; o && n.length < 4; o = o.parent) n.push(o.name || o.type); window.__draws.push({ ms: Math.round(dt), who: n.join(' < '), mat: `${material.type} ${material.name}`, pass: camera.isOrthographicCamera || camera.isDirectionalLightShadow ? 'shadow?' : camera.type, side: material.side, blend: material.blending, transparent: material.transparent, depth: material.depthWrite, prog: r.info.programs.length }); } return out; }; }
  for (let i = 0; i < S * 30; i++) { const a = i / 300; g.sim(1 / 30, { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); const p0 = r.info.programs.length, m0 = window.__gl.prog.made, t0 = performance.now(); r.render(g.scene, g.camera); gl.getError(); const dt = Math.round(performance.now() - t0); ms.push(dt);
    if (dt > 400) (window.__slow ||= []).push({ b, i, ms: dt, made: window.__gl.prog.made - m0, progs: r.info.programs.length - p0, at: [g.rig.snout.x, g.rig.snout.z].map((v) => +v.toFixed(1)), new: r.info.programs.slice(-Math.max(1, window.__gl.prog.made - m0)).map((q) => q.name || q.cacheKey?.slice(0, 60)) });
    if (!lost && gl.isContextLost()) { const h = g.rig.snout; lost = { frame: i, at: [h.x, h.y, h.z].map((v) => +v.toFixed(1)), before: ms.slice(-6), calls: r.info.render.calls, tris: r.info.render.triangles }; } }
  const top = [...ms].sort((x, y) => y - x).slice(0, 5); window.__swimLog = (window.__swimLog || []).concat([{ b, lost, top, med: [...ms].sort((x, y) => x - y)[ms.length >> 1] }]); }, [b, SWIM_S]);
  console.log('  swim', b, JSON.stringify((await ev(() => window.__swimLog)).at(-1)));
  for (const q of (await ev(() => { const s = window.__draws || []; window.__draws = []; return s; }))) console.log('   draw', JSON.stringify(q));
  for (const q of (await ev(() => { const s = window.__slow || []; window.__slow = []; return s; }))) console.log('   slow', JSON.stringify(q).slice(0, 600)); await read(`swim b${b}`); };
if (process.argv.includes('--slow-draws')) await ev(() => { window.__slowDraws = true; });
await ev(() => window.__game.startRun(4242)); await play(); await read('start');
if (SWIM_FIRST) for (const b of SWIMS) await swim(b);
for (let i = 1; i <= ENTRIES; i++) { const b = i % 5; await phase(`entry ${i} b${b + 1}`); await ev((b) => window.__game.enterFloor(b, false), b); await play(); await read(`entry ${i} b${b + 1}`); }
for (let d = 1; d <= DIVES; d++) { await phase(`dive ${d}`);
  await ev(() => window.__game.startRun(4242)); await play();
  await ev(() => window.__game.enterFloor(1, true)); await play(1);
  await ev(() => { const g = window.__game; g.die?.(); }); await play(1);
  await read(`dive ${d}`);
}
const descentHelpers = () => ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.D = { none, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    die() { if (!g.discs.count) g.discs.give(6); const n = g.world.nest || g.world.spawn, x = n.x + 18, z = n.z + 11; this.put(x, g.world.height(x, z) + 1.6, z, 1); g.sim(0.5, none); g.die('leak'); g.sim(g.DEATH.fade + g.DEATH.hold + 1.5, none); for (let t = 0; t < 3; t += 0.25) { g.sim(0.25, none); g.renderer.render(g.scene, g.camera); } },
    down() { const w = g.world.goal, r = g.world.rift; if (!r) return false; if (g.guard && !g.guard.done) g.guard.debug.fall(); this.put(w.x, r.y + 3, w.z, 0); g.sim(4.5, none);
      this.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); for (let t = 0; t < 20 && !(g.run.state === 'play' && t > 2); t += 0.25) { g.sim(0.25, none); g.renderer.render(g.scene, g.camera); } return true; } }; });
if (DEATHS || DESCENTS) { await descentHelpers(); await ev(() => { const g = window.__game; g.newDescent ? g.newDescent() : g.startRun(); }); await play(); await read('descent start');
  for (let i = 1; i <= DEATHS; i++) { await phase(`death ${i}`); await ev((i) => { const g = window.__game; if (i === 6) window.D.down(); window.D.die(); g.saveNow?.('leak'); }, i); await read(`death ${i} b${(await ev(() => window.__game.run.floor)) + 1}`); }
  for (let d = 1; d <= DESCENTS; d++) { await phase(`descent ${d}`); await ev(() => { const g = window.__game; g.newDescent ? g.newDescent() : g.startRun(); for (let b = 0; b < 2; b++) { window.D.die(); window.D.down(); } window.D.die(); g.saveNow?.('leak'); }); await play(); await read(`descent ${d} b${(await ev(() => window.__game.run.floor)) + 1}`); }
  const st = await ev(() => { const g = window.__game, s = JSON.parse(localStorage.getItem('oarfish.descent') || 'null'); return { saveBytes: (localStorage.getItem('oarfish.descent') || '').length, deaths: s?.deaths, band: s?.band, waitMeshes: g.waitMeshes?.length, heaps: g.scene.children.filter((o) => /heap/i.test(o.name || '')).length, kids: g.scene.children.length }; });
  console.log('descent state', JSON.stringify(st)); result.descent = st; }
for (let l = 1; l <= LIBS; l++) {
  const ok = await ev(async () => { const g = window.__game; if (!g.openLibrary || !g.lib) return false; g.setPaused(true); g.openLibrary('lanternfish');
    const ids = [...document.querySelectorAll('#lib-list [data-id]')].map((e) => e.dataset.id).slice(0, 60);
    for (const id of ids) { try { g.lib.pick(id); g.lib.frame?.(0.1); } catch { /* a page that is not a creature */ } }
    g.lib.close(); g.setPaused(false); return ids.length; });
  await play(0.5); await read(`library ${l} (${ok})`);
}
if (!SWIM_FIRST) for (const b of SWIMS) await swim(b);
if (WHO) {
// what was drawn, is not in the scene now, and was never disposed: grouped by who drew it and what it was
const kept = await ev(() => { const g = window.__game, now = new Set(); g.scene.traverse((o) => { if (o.geometry) now.add(o.geometry); }); const by = new Map();
  for (const [geo, r] of window.__geos) { if (r.gone || now.has(geo) || r.scene !== 'dive') continue; const k = `${r.who} | ${r.geo.replace(/ n\d+$/, '')} | ${r.mat}`; const e = by.get(k) || { k, n: 0, at: [] }; e.n++; if (e.at.length < 4) e.at.push(r.at); by.set(k, e); }
  return [...by.values()].sort((a, b) => b.n - a.n); });
const up = await ev(() => { const g = window.__game, now = new Set(); g.scene.traverse((o) => { if (o.geometry) now.add(o.geometry); }); const by = new Map();
  for (const [geo, r] of window.__up) { if (now.has(geo)) continue; const k = `${r.type} | ${r.made}`; const e = by.get(k) || { k, n: 0, at: [] }; e.n++; if (e.at.length < 6) e.at.push(r.at); by.set(k, e); }
  return [...by.values()].sort((a, b) => b.n - a.n); });
console.log('on the GPU, not in the scene (three.js still holds them):'); for (const e of up) console.log(`  ${String(e.n).padStart(4)}  ${e.k}   (uploaded: ${e.at.join(', ')})`);
const inst = await ev(() => { const g = window.__game, now = new Set(); g.scene.traverse((o) => now.add(o)); const by = new Map();
  for (const [o, r] of window.__inst) { if (r.gone || now.has(o)) continue; const k = `${r.who} | ${r.geo}`; const e = by.get(k) || { k, n: 0, at: [] }; e.n++; if (e.at.length < 6) e.at.push(r.at); by.set(k, e); }
  return { lost: [...by.values()].sort((a, b) => b.n - a.n), swaps: [...window.__swap.entries()] }; });
console.log('instanced meshes drawn, out of the scene, never disposed:'); for (const e of inst.lost) console.log(`  ${String(e.n).padStart(4)}  ${e.k}   (${e.at.join(', ')})`);
console.log('attributes swapped on a geometry on the GPU:'); for (const [k, n] of inst.swaps) console.log(`  ${String(n).padStart(4)}  ${k}`);
console.log('drawn, out of the scene, never disposed:'); for (const e of kept) console.log(`  ${String(e.n).padStart(4)}  ${e.k}   (first drawn: ${e.at.join(', ')})`);
Object.assign(result, { kept, up, inst }); }
fs.writeFileSync(OUT, JSON.stringify({ ...result, errors }, null, 1));
console.log('errors', errors.length, '->', OUT);
await browser.close(); server.close();
