// A first-time player's walk on the frozen world, in stills, for a person to look at (the full check of 5 Dec, item 4): nothing here is judged
// but the page's errors; the stills are the point. At 1440x900 (mouse) and on a phone on its side (844x390, touch):
// the front page with no save, the early note, the nursery (its first lesson, a swarm lesson, the end), the Mason's stone, a death, the return,
// the octopus's garden (every label at once), bright sand under a card, two frames in a row over ripples, down the first rift, the nest on
// band 2, a death there, the return, a reload: the title's Continue, and the dive continued.
//   flock -w 7200 /tmp/oarfish-heavy.lock env CHROME=/usr/bin/google-chrome timeout -k 30 1800 node tools/fresh_walk.mjs [--out dir] [--only desk|side]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import FROZEN from '../world/frozen.js';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.webmanifest': 'application/manifest+json' };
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
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = arg('--out', '/home/claude/fullcheck-walk'), ONLY = arg('--only', null); fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0;
const SIZES = [['desk', { viewport: { width: 1440, height: 900 } }], ['side', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }]];
for (const [tag, opts] of SIZES) {
  if (ONLY && ONLY !== tag) continue;
  const ctx = await browser.newContext(opts), page = await ctx.newPage(), errs = [], notes = [];
  page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) errs.push(m.text().slice(0, 200)); });
  const ev = (f, a) => page.evaluate(f, a);
  let n = 0; const still = async (name, wait = 700) => { await ev(() => new Promise((r) => { window.__game?.snap?.(); requestAnimationFrame(() => requestAnimationFrame(r)); })); await sleep(wait); const f = `${tag}-${String(++n).padStart(2, '0')}-${name}.png`; await page.screenshot({ path: path.join(OUT, f) }); return f; };
  const look = async (label) => { const s = await ev(() => { const g = window.__game; const vis = (sel) => [...document.querySelectorAll(sel)].filter((e) => e.offsetParent !== null && getComputedStyle(e).visibility !== 'hidden' && +getComputedStyle(e).opacity > 0.05).map((e) => { const r = e.getBoundingClientRect(); return `${e.id || e.className}`.slice(0, 30) + `[${Math.round(r.x)},${Math.round(r.y)} ${Math.round(r.width)}x${Math.round(r.height)}]`; });
    return { state: g?.run?.state, band: g?.run?.floor, segs: g?.run?.segs, card: (document.querySelector('#message, .message, #msg')?.textContent || '').trim().slice(0, 120), saidLast: (g?.saidLog || []).slice(-2).map((x) => (x.text || x).toString().slice(0, 80)), boxes: vis('#message, .card, #scale, #touch button, .touch button, #title-card, .where') }; }); notes.push([label, s]); };
  // 1. the front page, a clean profile, the shipped world, saving and the early note on (as a real visitor's page)
  await page.goto(url + '?title=1&save=1&early=1&world=frozen', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__front?.ready === true && window.__ready === true', null, { timeout: 300000 });
  await sleep(800); if (tag === 'side') await page.touchscreen.tap(422, 200).catch(() => {}); else await page.keyboard.press('KeyQ'); await sleep(1500); await still('title-nosave'); await look('title'); // (the first touch inks the menu in)
  await ev(() => window.__front.choose('dive')); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 60000 }).catch(() => {});
  await sleep(900); if ((await ev(() => window.__front.state)) !== 'gone') { failures++; console.log(`FAIL  ${tag}: Dive did not take the front page away`); } await still('early-note');
  if (tag === 'side') { const b = await page.evaluateHandle(() => [...document.querySelectorAll('#pause button')].find((x) => x.offsetParent && /^\s*Dive\s*$/.test(x.textContent)) || null); const box = b ? await b.boundingBox?.() : null; if (box) await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2); else await page.keyboard.press('Enter'); } else await page.keyboard.press('Enter');
  await sleep(700); if (await ev(() => !!window.__game.early?.open)) { failures++; console.log(`FAIL  ${tag}: the early note did not go away`); }
  await ev(() => { window.__hold = true; }); await ev(() => window.__game.sim(1.5, { dir: null, amount: 1, vertical: 0, sprint: false }));
  await still('nursery-first-lesson'); await look('nursery start');
  // 2. the nursery, by script (as descent_check's first visit), with a still at the swarm lesson
  const N = await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }, step = (dt, i = none) => g.sim(dt, i);
    const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    const to = (p, { seconds = 25, vertical = true, through = null } = {}) => { const s0 = g.tut.step; let lined = null;
      for (let t = 0; t < seconds && g.tut.step === s0 && g.tut.on; t += 0.1) { const h = g.rig.snout; let tx = p.x, tz = p.z;
        if (through) { const dx = h.x - p.x, dz = h.z - p.z, along = dx * through.ux + dz * through.uz, side = Math.hypot(dx - along * through.ux, dz - along * through.uz);
          if (lined !== p) { if (along < -2 && along > -7 && side < 1.2) lined = p; else { tx = p.x - through.ux * 5; tz = p.z - through.uz * 5; } }
          if (lined === p) { tx = p.x + through.ux * 4; tz = p.z + through.uz * 4; if (along > 3.5) { lined = null; break; } } }
        const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz) || 1; step(0.1, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, vertical: vertical ? Math.max(-1, Math.min(1, (p.y - h.y) * 1.5)) : 0 }); } };
    const hoop = (i, v) => { const h = g.world.nursery.hoops[i]; to(h, { vertical: v, through: h }); if (g.tut.step === i) g.tut.step = i + 1; };
    hoop(0, false); g.tut.yaw = 1; step(0.2); hoop(1, true); hoop(2, true); step(1.5); return { step: g.tut.step }; });
  await still('nursery-swarm-lesson'); await look('nursery swarm lesson');
  const N2 = await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }, step = (dt, i = none) => g.sim(dt, i);
    const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    const wrap = (sc, secs = 14) => { const r = (g.rig.length + 0.8) / (Math.PI * 2); put(sc.x - r, Math.max(sc.y, g.world.height(sc.x, sc.z) + 1.6), sc.z, 0); step(0.3); for (let t = 0; t < secs && sc.left > 0; t += 0.1) step(0.1, { ...none, coil: 1 }); };
    const w = g.world; for (const i of [0, 1]) { wrap(w.schools[i]); step(2); } return { segs: g.run.segs, step: g.tut.step }; });
  await still('nursery-after-small-swarms'); await look('after small swarms');
  const N3 = await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }, step = (dt, i = none) => g.sim(dt, i);
    const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    const wrap = (sc, secs = 14) => { const r = (g.rig.length + 0.8) / (Math.PI * 2); put(sc.x - r, Math.max(sc.y, g.world.height(sc.x, sc.z) + 1.6), sc.z, 0); step(0.3); for (let t = 0; t < secs && sc.left > 0; t += 0.1) step(0.1, { ...none, coil: 1 }); };
    const w = g.world; wrap(w.schools[5]); step(2);
    const nn = w.nursery, j = nn.jar, a = nn.dir, f = { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }; put(j.x - Math.sin(a) * 4, j.y + 1.2, j.z - Math.cos(a) * 4, a); step(0.2, f); step(1 / 60, { ...f, dashNow: true }); for (let i = 0; i < 8; i++) step(0.1, f);
    step(2); return { tut: g.tut.on, segs: g.run.segs, shells: g.run.shells.map((x) => x.type) }; });
  await still('nursery-jar'); await look('jar');
  await ev(() => { const g = window.__game; for (let t = 0; t < 20 && g.tut.on; t += 0.5) g.sim(0.5, { dir: null, amount: 1, vertical: 0, sprint: false }); g.sim(3, { dir: null, amount: 1, vertical: 0, sprint: false }); });
  await still('nursery-done'); await look('nursery done');
  // 3. the Mason's stone (band 1), as a fish swimming up to it would see it
  const mods = FROZEN.bands[0].modules;
  const M = await ev(({ st }) => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; const G = g.guard, p = st || G?.plan || G?.worldPos; if (!p) return null;
    const a = Math.atan2(p.x - g.world.spawn.x, p.z - g.world.spawn.z), x = p.x - Math.sin(a) * 9, z = p.z - Math.cos(a) * 9; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2, z), a); g.cam.yaw = a + Math.PI; g.snap();
    for (let i = 0; i < 20; i++) g.sim(0.1, { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); g.sim(1.5, none); return { at: [p.x, p.z], guard: G?.kind }; }, { st: mods.stone || null });
  await still('mason-stone'); await look('mason');
  // 4. a death on band 1 carrying discs, and the return
  await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; if (!g.discs.count) g.discs.give(6); const sp = g.world.spawn, x = sp.x + 22, z = sp.z + 9; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), 1.2); g.snap(); g.sim(0.5, none); g.die('walk'); g.sim(0.5, none); });
  await still('death-band1', 200); await look('death');
  await ev(() => { const g = window.__game; g.sim(g.DEATH.fade + g.DEATH.hold + 1.2, { dir: null, amount: 1, vertical: 0, sprint: false }); });
  await still('back-at-start-nest'); await look('back');
  // 5. the octopus's garden, every label at once (shells on the body to label)
  const Gd = await ev(({ gd }) => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; if (!gd) return null; g.run.segs = 22; g.buildFish(22);
    const a = Math.atan2(gd.x - g.world.spawn.x, gd.z - g.world.spawn.z), x = gd.x - Math.sin(a) * 6, z = gd.z - Math.cos(a) * 6; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2, z), a); g.cam.yaw = a + Math.PI; g.snap();
    for (let i = 0; i < 25; i++) g.sim(0.1, { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }); g.sim(2, none); return { segs: g.run.segs, shells: g.run.shells.length }; }, { gd: mods.garden || null });
  await still('garden-labels'); await look('garden');
  // 6. bright open sand on band 1 with a message card up (the book look over sand), and two frames in a row over ripples
  await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; const sp = g.world.spawn; let best = null;
    for (let k = 0; k < 60; k++) { const a = k * 0.7, r = 15 + (k % 6) * 6, x = sp.x + Math.sin(a) * r, z = sp.z + Math.cos(a) * r; const s = g.world.sandAt?.(x, z) ?? 0; if (!best || s > best.s) best = { x, z, s, a }; }
    g.rig.reset(g.rig.pos.clone().set(best.x, g.world.height(best.x, best.z) + 1.2, best.z), best.a); g.cam.yaw = best.a + Math.PI; g.cam.pitch = -0.5; g.snap(); g.sim(0.6, none);
    g.say?.('walktest', 'Hold Space to rise and C to dive: the sand catches the light here.', 8, 'notice'); g.sim(0.4, none); });
  await still('sand-under-card'); await look('sand card');
  await ev(() => window.__game.sim(1 / 60, { dir: null, amount: 1, vertical: 0, sprint: false })); await still('sand-frame-a', 50);
  await ev(() => window.__game.sim(1 / 60, { dir: null, amount: 1, vertical: 0, sprint: false })); await still('sand-frame-b', 50);
  // 7. down the first rift (the keeper put down the Workbench's way), the arrival and the nest on band 2
  const D = await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; const put = (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); };
    const w = g.world.goal, r = g.world.rift; if (g.guard && !g.guard.done) g.guard.debug.fall(); put(w.x, r.y + 3, w.z, 0); g.sim(4.5, none);
    put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); g.sim(0.1, none); const s1 = g.run.state; g.sim(1.2, none); return { s1, s2: g.run.state }; });
  await still('descending'); await look('descending');
  await ev(() => { const g = window.__game; for (let t = 0; t < 20 && g.run.state !== 'play'; t += 0.2) g.sim(0.2, { dir: null, amount: 1, vertical: 0, sprint: false }); g.sim(1.5, { dir: null, amount: 1, vertical: 0, sprint: false }); });
  await still('band2-arrival'); await look('band2 arrival');
  await ev(() => window.__game.sim(2.5, { dir: null, amount: 1, vertical: 0, sprint: false })); await still('band2-nest'); await look('band2 nest');
  // 8. a death on band 2 and the return to its nest
  await ev(() => { const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false }; if (!g.discs.count) g.discs.give(5); const sp = g.world.nest || g.world.spawn, x = sp.x + 20, z = sp.z - 12; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), 2); g.snap(); g.sim(0.5, none); g.die('walk'); g.sim(0.5, none); });
  await still('death-band2', 200);
  await ev(() => { const g = window.__game; g.sim(g.DEATH.fade + g.DEATH.hold + 1.2, { dir: null, amount: 1, vertical: 0, sprint: false }); });
  await still('band2-back-at-nest'); await look('band2 back');
  await ev(() => window.__game.saveNow?.('walk'));
  // 9. a reload: the title page with Continue, then Continue
  await page.goto(url + '?title=1&save=1&world=frozen', { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__front?.ready === true && window.__ready === true', null, { timeout: 300000 }); await sleep(800); if (tag === 'side') await page.touchscreen.tap(422, 200).catch(() => {}); else await page.keyboard.press('KeyQ'); await sleep(1500);
  await still('title-continue'); await look('title with save');
  const menu = await ev(() => [...document.querySelectorAll('#front .menu button')].filter((b) => !b.hidden).map((b) => b.textContent));
  await ev(() => window.__front.choose('dive')); // (with a save, the first item reads Continue and is still 'dive') await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 60000 }).catch(() => {});
  await sleep(2500); await still('continued'); await look('continued');
  const after = await ev(() => ({ band: window.__game.run.floor, state: window.__game.run.state, segs: window.__game.run.segs }));
  console.log(`== ${tag}: nursery ${JSON.stringify({ N, N2, N3 })} mason ${JSON.stringify(M)} garden ${JSON.stringify(Gd)} rift ${JSON.stringify(D)} menu ${JSON.stringify(menu)} after ${JSON.stringify(after)}`);
  for (const [k, v] of notes) console.log(`   ${k}: ${JSON.stringify(v)}`);
  if (errs.length) { failures++; console.log(`FAIL  ${tag}: page errors: ${errs.slice(0, 4).join(' | ')}`); } else console.log(`PASS  ${tag}: no page error`);
  if (after.band !== 1) { failures++; console.log(`FAIL  ${tag}: Continue opened band ${after.band + 1}, not 2`); }
  await ctx.close();
}
await browser.close(); server.close();
console.log(failures ? `${failures} failed` : 'all passed'); process.exit(failures ? 1 : 0);
