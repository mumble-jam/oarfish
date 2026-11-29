// Pictures for the octopus, phase 3 (octo3, 29 Nov): his garden on each of the five bands from the adventure camera at about 15 m and from above,
// each new plant close, his cave close (him out, going in, hidden with his eyes showing), a hunter chasing the fish through his garden while he hides.
// The same tool photographs another copy of the game (GAME_ROOT) for the "before" pictures (bands 1 only: it had no other gardens).
//   node tools/shot_octo3.mjs <prefix> [bands models cave chase] [--bands 0,1,2,3,4]     writes out/shots/<prefix>-<name>.png and prints one line a picture
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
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
const argv = process.argv.slice(2), bi = argv.indexOf('--bands'), BANDS = bi >= 0 ? argv.splice(bi, 2)[1].split(',').map(Number) : [0, 1, 2, 3, 4], prefix = argv[0] || 'o3', only = argv.slice(1);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
const hud = await page.addStyleTag({ content: '#stage > :not(canvas):not(#library):not(#prompt) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.V = { none,
    fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30, band = 0, keep = false) { g.startRun(4242); g.run.hush = 0; if (band) g.enterFloor(band, false); g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
      if (!keep) for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      g.dropShells(); for (const t of shells) g.giveShell(t); if (discs) g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, none); },
    // the fish `back` metres from (x, z) along the bearing a, facing it
    put(x, z, a, back, lift = 1.8) { const px = x + Math.sin(a) * back, pz = z + Math.cos(a) * back; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + lift, pz), a + Math.PI); g.snap(); },
    // the two cameras, behind the fish as the dive's sit (set by hand)
    cam(kind) { const f = g.rig.forward, h = g.rig.snout, n = Math.hypot(f.x, f.z), ux = f.x / n, uz = f.z / n;
      if (kind === 'look') { g.camera.position.set(h.x - ux * 3.5, h.y + 1.6, h.z - uz * 3.5); g.camera.lookAt(h.x + ux * 20, h.y - 1.2, h.z + uz * 20); }
      else { g.camera.position.set(h.x - ux * 7, h.y + 10, h.z - uz * 7); g.camera.lookAt(h.x + ux * 5, h.y - 1.5, h.z + uz * 5); } },
    look(x, z, a, far, up, y0 = 0.4) { const y = g.world.drawn(x, z); g.camera.position.set(x + Math.sin(a) * far, y + up, z + Math.cos(a) * far); g.camera.lookAt(x, y + y0, z); },
    above(x, z, up = 16, tilt = 0.25, a = 0) { const y = g.world.drawn(x, z); g.camera.position.set(x + Math.sin(a) * up * tilt, y + up, z + Math.cos(a) * up * tilt); g.camera.lookAt(x, y, z); },
    hideFish(on) { g.rig.group ? (g.rig.group.visible = !on) : null; },
    // the garden: where its middle and its things are, in the copy the fish is in
    G() { const G = window.__garden; return G && { P: G.plan, o: G.debug.off, at: (q) => ({ x: q.x + G.debug.off.x, z: q.z + G.debug.off.z }) }; },
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const want = (n) => !only.length || only.includes(n);
const shot = async (name, label, fn) => { const r = await page.evaluate(`(${fn})()`); if (r === 'skip') { console.log(`skip ${name}`); return; } await frame(); const file = path.join(OUT, `${prefix}-${name}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}${r ? '  ' + JSON.stringify(r) : ''}`); };
const NAMES = ['The sunlight zone', 'The edge of light', 'The twilight zone', 'Deep twilight', 'Ryūgū'];
if (want('bands')) for (const f of BANDS) {
  const at = `const g = window.__game, V = window.V; V.fresh(16, [], 0, ${f}); const Q = V.G(); if (!Q) return 'skip'; const c = Q.at(Q.P);`;
  await shot(`band${f + 1}-look15`, `band ${f + 1} (${NAMES[f]}): the garden from the adventure camera, the fish 15 m out on the start's side`, `() => { ${at} V.put(c.x, c.z, Q.P.facing + 1.6, 30); g.sim(1.5, V.none); V.look(c.x, c.z, Q.P.facing, 15, 3.6, 0.6); let pieces = 0, tris = 0; (window.__garden.debug.root || g.scene.getObjectByName('octogarden'))?.traverse((x) => { if (x.isMesh || x.isSprite) { pieces++; const n = x.geometry?.index ? x.geometry.index.count / 3 : (x.geometry?.attributes?.position?.count || 0) / 3; tris += n * (x.isInstancedMesh ? x.count : 1); } }); return { band: g.run.floor, plants: (Q.P.plants || []).length, pieces, tris: Math.round(tris) }; }`);
  await shot(`band${f + 1}-above`, `band ${f + 1}: the garden from above`, `() => { ${at} V.put(c.x, c.z, Q.P.facing, 15); g.sim(1.5, V.none); V.hideFish(true); V.above(c.x, c.z, 22, 0.3, Q.P.facing); }`);
}
if (want('models')) for (const [kind, f, far, up, y0] of [['eelgrass', 0, 2.4, 1.0, 0.45], ['leathercoral', 0, 1.5, 0.9, 0.3], ['featherstar', 1, 1.4, 0.8, 0.25], ['bamboocoral', 3, 2.6, 1.0, 0.75], ['harpsponge', 4, 1.5, 0.8, 0.3]]) {
  // each grown on its own on open bed 8 m ahead of the fish, as the garden grows it (its model and its band's material), in that band's light
  await shot(`model-${kind}`, `close: the ${kind}, in band ${f + 1}'s light`, `() => { const g = window.__game, V = window.V; V.fresh(16, [], 0, ${f}); const Q = V.G(); if (!Q) return 'skip'; const c = Q.at(Q.P); V.put(c.x, c.z, Q.P.facing, 26); g.sim(0.6, V.none); V.hideFish(true);
    const K = window.__garden.debug.plantMeshes.find((m) => m.name === 'garden-${kind}'); if (!K) return 'skip'; const a = Q.P.facing, x = c.x + Math.sin(a) * 20, z = c.z + Math.cos(a) * 20, y = g.world.drawn(x, z), m = new K.constructor(K.geometry, K.material, 3);
    [[0, 0, 1.15], [0.55, -0.35, 0.85], [-0.5, -0.4, 0.95]].forEach(([dx, dz, s0], i) => { const M = new K.matrix.constructor().compose(K.position.clone().set(x + dx, y - 0.03, z + dz), K.quaternion.clone().setFromAxisAngle(K.up, i * 1.7), K.scale.clone().setScalar(s0)); m.setMatrixAt(i, M); });
    const C = K.material.color.clone(); for (let i = 0; i < 3; i++) { K.getColorAt(i % K.count, C); m.setColorAt(i, C); }
    m.frustumCulled = false; g.scene.add(m); window.__tmpPlant && g.scene.remove(window.__tmpPlant); window.__tmpPlant = m; V.look(x, z, a + Math.PI + 0.5, ${far}, ${up}, ${y0}); return { kinds: K.count }; }`);
}
await page.evaluate(() => { if (window.__tmpPlant) { window.__game.scene.remove(window.__tmpPlant); window.__tmpPlant = null; } });
if (want('cave')) for (const f of [0, 3]) {
  const at = `const g = window.__game, V = window.V; V.fresh(16, [], 0, ${f}); const Q = V.G(); if (!Q) return 'skip'; const P = Q.P, c = Q.at(P), L = Q.at(P.cave.lip), G = window.__garden;`;
  const cam = `V.look(L.x, L.z, P.facing + 0.35, 3.6, 1.7, 0.25);`;
  await shot(`cave${f + 1}-out`, `band ${f + 1}: his cave close, him out at his den`, `() => { ${at} V.put(c.x, c.z, P.facing, 11); g.sim(2.5, V.none); ${cam} return G.debug.octo.mood; }`);
  await shot(`cave${f + 1}-going`, `band ${f + 1}: him going in (0.35 s after the fright)`, `() => { ${at} V.put(c.x, c.z, P.facing, 11); g.sim(2.5, V.none); G.debug.frighten(8); g.sim(0.35, V.none); ${cam} return { mood: G.debug.octo.mood, hide: G.state.hide.on }; }`);
  await shot(`cave${f + 1}-hidden`, `band ${f + 1}: him hidden, his eyes in the mouth`, `() => { ${at} V.put(c.x, c.z, P.facing, 11); g.sim(2.5, V.none); G.debug.frighten(8); g.sim(2.5, V.none); ${cam} return { mood: G.debug.octo.mood, hide: G.state.hide.on }; }`);
}
if (want('chase')) {
  await page.evaluate(() => { const s = document.createElement('style'); s.id = 'chipshow'; s.textContent = '#prompt { display: block !important; }'; document.head.append(s); });
  for (const [k, t] of [[0, 1.4], [1, 2.6], [2, 3.8]]) await shot(`chase-${k}`, `band 2: a grown Tail-biter chasing the fish through the garden, ${t} s after the Workbench's "Frighten the octopus"`, `() => { const g = window.__game, V = window.V; V.fresh(16, ['horn'], 10, 1); const Q = V.G(); if (!Q) return 'skip'; const P = Q.P, c = Q.at(P), G = window.__garden;
      g.run.safe = 0; document.getElementById('dev-octofright').click(); g.setPaused(false); let hid = 0; const b = g.foes.biters[g.foes.biters.length - 1];
      const ux = Math.cos(P.facing), uz = -Math.sin(P.facing); for (let t = 0; t < ${t}; t += 1 / 30) { const tx = c.x + ux * 9 + Math.sin(P.facing) * 1.5, tz = c.z + uz * 9 + Math.cos(P.facing) * 1.5, h = g.rig.snout, dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 30, { ...V.none, dir: { x: dx / d, y: 0, z: dz / d } }); if (G.state.hide.on) hid++; }
      V.look(c.x, c.z, P.facing + 0.2, 13, 10, 0); return { hide: G.state.hide.on, biter: b.state, by: G.state.hide.by, segs: g.run.segs }; }`);
}
await browser.close(); server.close();
