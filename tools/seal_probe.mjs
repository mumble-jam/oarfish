// Is the shoal over a closed rift there? (seal.js; the owner, 1 Dec: 'where did our fishes from the closed rift went?') One page, under the lock.
// For each band asked, sealed (its keeper alive), the fish 12 m off the rift's middle looking across it, it reads: the seal's look, whether its
// group is shown, where it is drawn against the copy of the band the fish is in, and how many pixels the shoal's fish make (the frame drawn with
// them and with none, the dark under them kept). Stills in out/shots/<name>-<round>-b<band>[-wrap].png, one JSON line a band.
//   node tools/seal_probe.mjs <name> [--bands 0,1,2,3] [--rounds 2] [--wrap] [--dark] [--wl] [--contact] [--title] [--look glass|shoal]
//   --rounds: the 2nd round is a new dive in the same page (startRun again); --wrap: each band also from the next copy of the band (x + size)
//   --title: the dive begun from the front page, as a player begins it (?title=1, Enter on 'dive')
//   Also: the head dived at the rift's middle for 2 s must stay over the ledges (held, metres over them).
//   GAME_ROOT=<another checkout> reads the game there. Exit 1 if a sealed shoal is missing anywhere it was looked for.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const A = process.argv.slice(2), name = A[0] || 'probe', has = (k) => A.includes(k), val = (k, d) => (A.includes(k) ? A[A.indexOf(k) + 1] : d);
const BANDS = val('--bands', '0,1,2,3').split(',').map(Number), ROUNDS = +val('--rounds', 1), WRAP = has('--wrap'), LOOK = val('--look', null);
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const page = await (await browser.newContext({ viewport: { width: 960, height: 540 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) console.log('[console]', t.slice(0, 300)); });
await page.addInitScript((o) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' }));
  if (o.dark) localStorage.setItem('oarfish.riftlook', JSON.stringify('darkness'));
  if (o.wl) localStorage.setItem('oarfish.wlight', JSON.stringify({ on: true, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 }));
  if (o.contact) localStorage.setItem('oarfish.contact', 'true'); } catch { /* refused */ } }, { dark: has('--dark'), wl: has('--wl'), contact: has('--contact') });
await page.goto(`http://localhost:${server.address().port}/${has('--title') ? '?title=1' : ''}`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
const ev = (fn, arg) => page.evaluate(fn, arg);
if (has('--title')) { // as a player: the front page, warmed, a first key, then Enter on Dive
  await page.waitForFunction('window.__front?.ready === true && window.__front.warmed === true', null, { timeout: 120000 });
  await page.keyboard.press('KeyQ'); await page.waitForTimeout(2600); await page.keyboard.press('Enter'); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1500);
}
await ev(() => { window.__hold = true; const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.P = { none,
    calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group || b.actor?.object || {}).visible = false; } for (const h of g.foes.hooks || []) h.y0 += 500; },
    // the fish 12 m off the rift's middle on its near side, 4 m over the ledges, looking across; `shift` copies of the band along x
    stand(shift) { const r = g.world.rift, T = g.world.size, yaw = Math.atan2(r.nx, r.nz), k = -12 + r.mid(0);
      g.run.safe = 1e9; g.rig.reset(g.rig.pos.clone().set(r.x + r.nx * k + shift * T, r.ledgeY + 4, r.z + r.nz * k), yaw);
      g.cam.ease = null; g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.5; g.cam.zoom = 1.2; g.snap(); g.sim(0.4, none()); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.5; g.snap(); g.sim(1 / 60, none()); g.snap(); },
    async pixels(a, b) { const load = (u) => new Promise((r) => { const i = new Image(); i.onload = () => r(i); i.src = u; }); const [ia, ib] = await Promise.all([load(a), load(b)]);
      const c = document.createElement('canvas'); c.width = ia.width; c.height = ia.height; const x = c.getContext('2d', { willReadFrequently: true });
      x.drawImage(ia, 0, 0); const da = x.getImageData(0, 0, c.width, c.height).data; x.drawImage(ib, 0, 0); const db = x.getImageData(0, 0, c.width, c.height).data;
      let n = 0, lum = 0; for (let i = 0; i < da.length; i += 4) { const d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]); if (d > 24) { n++; lum += (da[i] + da[i + 1] + da[i + 2]) / 3 - (db[i] + db[i + 1] + db[i + 2]) / 3; } }
      return { px: n, share: +(n / (c.width * c.height)).toFixed(4), lift: n ? +(lum / n).toFixed(1) : 0 }; },
    // with the shoal's fish and with none (instanceCount 0; the dark under them stays): what the fish themselves add to the frame
    async measure(shift, look) { const keeper = g.guard; if (!keeper) return { none: 'no keeper' };
      if (look && keeper.seal?.look !== look) { g.devSee.seal = look; keeper.reseal(look); }
      P.calm(); P.stand(shift); const s = keeper.seal; if (!s || !s.mesh) return { none: 'no seal', kind: keeper.kind };
      const r = g.world.rift, T = g.world.size, f = g.rig.joints[0], want = { x: r.x * 0 + T * Math.round((f.x - r.x) / T), z: T * Math.round((f.z - r.z) / T) };
      const wp = s.group.getWorldPosition(s.group.position.clone()), geo = s.mesh.geometry;
      const prog = g.renderer.properties.get(s.mesh.material)?.currentProgram;
      let shown = true; for (let o = s.mesh; o; o = o.parent) if (!o.visible) shown = false; let inScene = false; for (let o = s.mesh; o; o = o.parent) if (o === g.scene) inScene = true;
      const draw = () => { g.renderer.render(g.scene, g.camera); return g.renderer.domElement.toDataURL('image/png'); };
      const isShoal = s.look === 'shoal', n0 = geo.instanceCount;
      const a = draw(); let px = null;
      if (isShoal) { geo.instanceCount = 0; const b = draw(); geo.instanceCount = n0; px = await P.pixels(a, b); }
      else { s.mesh.visible = false; const b = draw(); s.mesh.visible = true; px = await P.pixels(a, b); }
      draw();
      return { kind: keeper.kind, look: s.look, shut: s.state.shut, gone: s.state.gone, shown, inScene, fish: isShoal ? n0 : null, prog: !!prog,
        drawnAt: [Math.round(wp.x), Math.round(wp.z)], copy: [want.x, want.z], placed: Math.abs(wp.x - want.x) < 1 && Math.abs(wp.z - want.z) < 1, ...px,
        wl: g.wlight?.on ? 1 : 0, rift: g.riftLook?.look || g.riftLook?.name?.() || '-', contact: g.CONTACT?.on ? 1 : 0 }; },
  }; });

let bad = 0;
for (let round = 1; round <= ROUNDS; round++) {
  if (round > 1 || !has('--title')) await ev(() => { const g = window.__game; g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.sim(0.5, window.P.none()); });
  for (const band of BANDS) {
    for (const shift of WRAP ? [0, 1] : [0]) {
      const m = await ev(async ([band, shift, look]) => { const g = window.__game; if (g.run.floor !== band || !g.guard) { g.enterFloor(band, false); g.run.safe = 1e9; g.sim(1.5, window.P.none()); }
        return window.P.measure(shift, look); }, [band, shift, LOOK]);
      const tag = `${name}-r${round}-b${band + 1}${shift ? '-wrap' : ''}`;
      await page.screenshot({ path: path.join(OUT, `${tag}.png`) });
      // and the rift is closed in that copy whatever is drawn: the head put 0.6 m over the ledges at the rift's middle and dived for 2 s
      m.held = await ev((shift) => { const g = window.__game, r = g.world.rift, T = g.world.size; if (!g.guard?.seal) return null;
        g.rig.reset(g.rig.pos.clone().set(r.x + r.nx * r.mid(0) + shift * T, r.ledgeY + 0.6, r.z + r.nz * r.mid(0)), Math.atan2(r.tx, r.tz));
        g.sim(2, { ...window.P.none(), vertical: -1 }); return +(g.rig.joints[0].y - r.ledgeY).toFixed(2); }, shift);
      const miss = (m.look === 'shoal' ? !(m.shown && m.inScene && m.placed && m.px > 1500) : !(m.shown && m.inScene && m.placed)) || (m.held !== null && m.held < 0.2);
      if (miss) bad++;
      console.log(`${miss ? 'MISSING' : 'ok     '} ${tag} ${JSON.stringify(m)}`);
    }
  }
}
console.log(bad ? `seal_probe: ${bad} sealed rift(s) without their lid` : 'seal_probe: every sealed rift looked at has its lid');
await browser.close(); server.close(); process.exit(bad ? 1 : 0);
