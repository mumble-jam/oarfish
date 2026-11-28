// Photographs the mural paying at the rift (world.js MURAL; main.js LENGTH.toll): the stele dark and with its three carvings lit, the offering's
// sign close up, an offering given to the rift (before, during, after), and the body's ruler over the open rift with no carvings and with three.
//   node tools/shot_toll.mjs [prefix] [band]     writes out/shots/<prefix>-*.png and prints what the ruler showed
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const prefix = process.argv[2] || 'toll', band = +(process.argv[3] || 0);
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${prefix}-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 760 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message)); page.on('console', (m) => { if (m.type() === 'error') console.log('[error]', m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 }).catch(async (e) => { console.log('not ready', await page.evaluate(() => JSON.stringify({ ready: window.__ready, game: !!window.__game, front: !!window.__front, title: document.title }))); throw e; });
const hide = await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { visibility: hidden !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
const setup = (b) => page.evaluate(([b, none]) => { window.__hold = true; const g = window.__game; g.startRun(4242); if (b) g.enterFloor(b, false); g.run.safe = 1e9; g.run.hush = 0;
  for (const k of ['say:offer', 'say:lighter', 'say:toll']) delete g.teach.learned[k]; g.nest.feats = { ...g.nest.feats, guard: true }; // (no toast for the Horn over the stills)
  for (const list of [g.foes.biters, g.foes.anglers || []]) for (const x of list) { x.alive = false; if (x.mesh) x.mesh.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
  const m = g.world.react.mural; g.rig.reset(g.rig.pos.clone().set(m.x + Math.sin(m.yaw + 0.5) * 5, m.y + 2.2, m.z + Math.cos(m.yaw + 0.5) * 5), m.yaw + Math.PI); g.sim(0.5, none); }, [b, none]);
// look at the mural's face from `d` metres in front of it, `h` up, `a` radians off square; or at its third carving, close
const stele = async (n, d = 8, h = 2.4, a = 0, close = false) => { await page.evaluate(([d, h, a, close]) => { const g = window.__game, m = g.world.react.mural;
    g.sim(1 / 60, { dir: null, amount: 0, vertical: 0, sprint: false }); g.camera.fov = 38; g.camera.updateProjectionMatrix();
    if (close) { const p = m.signs[2].mesh.getWorldPosition(new g.THREE.Vector3()); g.camera.position.set(p.x + Math.sin(m.yaw) * d, p.y + 0.3, p.z + Math.cos(m.yaw) * d); g.camera.lookAt(p); }
    else { g.camera.position.set(m.cx + Math.sin(m.yaw + a) * d, m.y + h, m.cz + Math.cos(m.yaw + a) * d); g.camera.lookAt(m.cx, m.y + 1.6, m.cz); } }, [d, h, a, close]);
  await frame(); await page.screenshot({ path: out(n) }); };
const game = async (n, secs = 0, input = none) => { await page.evaluate(([secs, input]) => { const g = window.__game; g.camera.fov = 50; g.camera.updateProjectionMatrix(); if (secs) g.sim(secs, input); else g.snap(); }, [secs, input]); await frame(); await page.screenshot({ path: out(n) }); };
// the offering seen from the side, along the rift, so the load under the body and its going down both show
const side = async (n, secs = 0, input = none) => { await page.evaluate(([secs, input]) => { const g = window.__game, r = g.world.rift, p = g.rig.joints[Math.round((g.rig.joints.length - 1) * 0.55)]; if (secs) g.sim(secs, input);
    g.camera.fov = 45; g.camera.updateProjectionMatrix(); g.camera.position.set(p.x - r.tx * 11 - r.nx * 2, p.y + 3.2, p.z - r.tz * 11 - r.nz * 2); g.camera.lookAt(p.x + r.nx * 1.5, p.y - 1.4, p.z + r.nz * 1.5); }, [secs, input]);
  await frame(); await page.screenshot({ path: out(n) }); };
const ruler = async (n) => { const box = await page.evaluate(() => { const r = document.getElementById('scale-toll').parentElement.getBoundingClientRect(); return { x: Math.max(0, r.x - 40), y: Math.max(0, r.y - 30), width: r.width + 80, height: r.height + 60 }; }); await page.screenshot({ path: out(n), clip: box }); };

// the stele: dark, then with all three won and the fish come up to it
await setup(band);
await stele('mural-0');
await stele('sign-0', 2.6, 0, 0, true);
await page.evaluate((none) => { const R = window.__game.world.react; for (const k of ['swarm', 'cache', 'offer']) R.earn(k); window.__game.sim(4, none); }, none);
await stele('mural-3');
await stele('sign-3', 2.6, 0, 0, true);
// the same sign in another band
{ const other = band === 1 ? 2 : 1; await setup(other); await page.evaluate((none) => { const R = window.__game.world.react; for (const k of ['swarm', 'cache', 'offer']) R.earn(k); window.__game.sim(4, none); }, none); await stele(`mural-3-band${other + 1}`, 9, 2.8, 0); }

// the offering: a fragment in hand by the open rift, carried out over it, let go down, and the band answering
await hide.evaluate((el) => el.remove()); await page.addStyleTag({ content: '#card { display: none !important; }' }); // (the band's name card, which a fresh dive opens on)
await setup(band);
await page.evaluate(() => { const g = window.__game; g.guard.debug.fall(); g.sim(0.4, { dir: null, amount: 0, vertical: 0 }); document.getElementById('dev-mural-haul').click(); window.__hold = true; });
await side('offer-before', 1.2, { ...none, amount: 0.4, dir: null });
const fwd = await page.evaluate(() => { const r = window.__game.world.rift; return { dir: { x: r.nx, y: 0, z: r.nz }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }; });
let given = await page.evaluate((fwd) => { const g = window.__game, r = g.world.rift; let t = 0; for (; t < 8 && g.run.haul; t += 0.05) g.sim(0.05, fwd); return { given: !g.run.haul, t: +t.toFixed(2), in: +r.in(g.rig.pos.x, g.rig.pos.z).toFixed(1), state: g.run.state }; }, fwd);
await side('offer-during', 0.35, { ...none, amount: 0.3 });
await side('offer-after', 3.5, { ...none, amount: 0.3 });
await game('offer-after-plate');
const said = await page.evaluate(() => ({ text: document.getElementById('hint').textContent, earned: window.__game.world.react.mural.signs.map((s) => s.earned) }));
console.log('offering given:', JSON.stringify(given), JSON.stringify(said));

// the ruler over the open rift: twenty segments, no carvings, and then all three
const over = (k) => page.evaluate(([k, none]) => { const g = window.__game, r = g.world.rift, w = g.world.goal; g.startRun(4242); g.run.safe = 1e9; g.run.hush = 0; for (const x of g.foes.biters) { x.alive = false; if (x.mesh) x.mesh.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
  for (const key of ['say:lighter', 'say:toll']) delete g.teach.learned[key]; g.nest.feats = { ...g.nest.feats, guard: true };
  g.guard.debug.fall(); g.sim(0.3, none); g.run.segs = 20; g.buildFish(20); ['swarm', 'cache', 'offer'].slice(0, k).forEach((s) => g.world.react.earn(s));
  g.rig.reset(g.rig.pos.clone().set(w.x + r.tx * 10 + r.nx * r.mid(10), r.y + 2.2, w.z + r.tz * 10 + r.nz * r.mid(10)), Math.atan2(r.tx, r.tz)); g.sim(1.2, none);
  return { toll: g.tollOf(20), full: g.riftToll(20), ruler: document.getElementById('scale').style.getPropertyValue('--toll'), hint: document.getElementById('hint').textContent }; }, [k, none]);
for (const k of [0, 3]) { const r = await over(k); console.log(`ruler, ${k} carvings:`, JSON.stringify(r)); await game(`rift-${k}`); await ruler(`ruler-${k}`); }
await browser.close(); server.close();
