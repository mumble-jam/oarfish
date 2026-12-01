// qa10 stills: the drifting motes (the default since 1 Dec) round a swarm on bands 1, 3 and 5, open and closing; and the 2nd band's bonus spring from
// its home copy and the next one. node tools/qa10_stills.mjs <prefix> [motes|spring]   (GAME_ROOT=<another copy> for a before)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const PREFIX = process.argv[2] || 'st', WHAT = process.argv[3] || 'motes', OUT = path.resolve(import.meta.dirname, '../out/qa10'); fs.mkdirSync(OUT, { recursive: true });
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..')), NM = path.resolve(import.meta.dirname, '..', 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => { let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html'; const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u); if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
await new Promise((r) => server.listen(0, r));
const launch = () => chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
async function open() { const browser = await launch(); const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript(() => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); } catch {} });
  await page.goto(`http://localhost:${server.address().port}/`); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' }); return { browser, page }; }
const none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
if (WHAT === 'motes') for (const band of [0, 2, 4]) { const { browser, page } = await open(); // a fresh browser a band
  const info = await page.evaluate(([band, none]) => { const g = window.__game; window.__hold = true; g.startRun(4242); if (band) g.enterFloor(band, false); g.run.segs = 10; g.buildFish(10); g.run.safe = 1e9; g.sim(0.3, none);
    document.getElementById('dev-ringpair').click(); g.sim(1.2, none); const sh = g.world.schools.filter((s) => s.ring.visible), sc = sh.find((s) => s.can) || sh[0]; window.__sc = sc;
    const dir = Math.atan2(sc.x - g.rig.snout.x, sc.z - g.rig.snout.z); g.cam.ease = null; g.cam.yaw = dir + Math.PI + 0.35; g.cam.pitch = 0.36; g.cam.zoom = 0.8; g.snap();
    g.rings.debug.fixed = 0.6; g.ringsFrame(); g.rings.debug.fixed = null; return { look: g.rings.look, shown: sh.length, can: sh.filter((s) => s.can).length }; }, [band, none]);
  await frame(page); await page.screenshot({ path: path.join(OUT, `${PREFIX}-motes-b${band + 1}-open.png`) });
  await page.evaluate(() => { const g = window.__game, sc = window.__sc, R0 = sc.ring.scale.x; sc.progress = 0.6; sc.arc.visible = true; sc.arc.position.copy(sc.ring.position).y += 0.01; sc.arc.scale.set(R0, R0, R0);
    sc.arc.rotation.y = Math.atan2(g.rig.snout.x - sc.x, g.rig.snout.z - sc.z) + 0.4; sc.arc.geometry.setDrawRange(0, 30); g.rings.debug.fixed = 0; g.ringsFrame(); });
  await frame(page); await page.screenshot({ path: path.join(OUT, `${PREFIX}-motes-b${band + 1}-closing.png`) });
  console.log(`band ${band + 1}: ${JSON.stringify(info)}`); await browser.close(); }
if (WHAT === 'spring') { const { browser, page } = await open();
  for (const [sx, tag] of [[0, 'home'], [1, 'next']]) { const r = await page.evaluate(([sx, none]) => { const g = window.__game; if (g.run.floor !== 1) { g.startRun(4242); g.enterFloor(1, false); g.sim(0.5, none); }
      const c = window.__currents?.cur?.fx?.cache; if (!c) return 'no spring'; const W = g.world.size, x = c.x + 14 + sx * W, z = c.z;
      g.run.safe = 1e9; g.rig.reset(g.rig.pos.clone().set(x, g.world.drawn(c.x + 14, z) + 3, z), -Math.PI / 2); g.cam.ease = null; g.cam.yaw = Math.PI / 2; g.cam.pitch = 0.3; g.cam.zoom = 1.1; g.snap(); g.sim(0.5, none); g.cam.yaw = Math.PI / 2; g.cam.pitch = 0.3; g.snap(); return 'ok'; }, [sx, none]);
    await frame(page); await page.screenshot({ path: path.join(OUT, `${PREFIX}-spring-${tag}.png`) }); console.log(`spring ${tag}: ${r}`); }
  await browser.close(); }
server.close();
