// The interact button and the length gauge as shell slots, photographed for one contact sheet (interact.js, lengthtrack.js).
//   node tools/shot_interact.mjs [prefix]      writes out/shots/<prefix>-*.png; then python3 tools/interact_sheet.py <prefix> <out.jpg>
// The gauge at several lengths with none to four shells, the food, the rift's dark end, a bite (the piece falling, the shells tumbling) and after it;
// the chip at the crabs' table, the octopus's den, a dish and his hoard, and the Keeper's stone, on keys; the same on a controller; on a touch screen.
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const prefix = process.argv[2] || 'interact';
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 960, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript((cam) => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: cam })); } catch {} }, process.env.CAM || 'point');
const url = `http://localhost:${server.address().port}/`;
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#card { display: none !important; }' }); // the band's title card, which a fresh dive puts up
const helpers = () => { window.__hold = true; const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.V = { none,
    fresh(segs = 16, shells = [], discs = 60) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.dropShells(); for (const t of shells) g.giveShell(t);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, none); for (const k of Object.keys(g.teach.learned)) if (k.startsWith('say:')) g.teach.learned[k] = true; },
    // the head `back` metres from (x, z), facing it from bearing `a`
    at(x, z, a, back) { const px = x + Math.sin(a) * back, pz = z + Math.cos(a) * back; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, none);
      const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, none); g.cam.yaw = a + Math.PI + 0.5; g.snap(); g.sim(0.05, none); },
  }; };
await page.evaluate(helpers);
const frame = (p = page) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const OUTP = (n) => path.join(OUT, `${prefix}-${n}.png`);
// the gauge, cut out of the frame
async function gauge(name, fn, wait = 0) { await page.evaluate(fn); await frame(); if (wait) await new Promise((r) => setTimeout(r, wait));
  const box = await page.evaluate(() => { const r = document.getElementById('scale').getBoundingClientRect(); return { x: Math.max(0, r.x + r.width / 2 - 230), y: Math.max(0, r.y - 44), width: 460, height: r.height + 64 }; });
  await page.screenshot({ path: OUTP(`gauge-${name}`), clip: box }); console.log('gauge', name); }
await gauge('10-none', () => window.V.fresh(10, []));
await gauge('13-one', () => window.V.fresh(13, ['fan']));
await gauge('16-two-food', () => { const g = window.__game; window.V.fresh(16, ['horn', 'fan']); g.run.food = g.growCost(16, g.mods.food) * 0.6; g.sim(0.05, window.V.none); });
await gauge('19-three', () => window.V.fresh(19, ['horn', 'fan', 'spire']));
await gauge('24-four', () => window.V.fresh(24, ['horn', 'fan', 'spire', 'pearl']));
await gauge('26-full-low', () => { const g = window.__game; window.V.fresh(26, ['horn', 'fan', 'spire', 'pearl', 'lamp', 'tusk', 'cap', 'coil']); });
await gauge('6-low', () => window.V.fresh(6, ['fan']));
await gauge('20-toll', () => { const g = window.__game; window.V.fresh(20, ['horn', 'fan', 'spire']); g.guard.debug.fall(); g.sim(0.2, window.V.none); const r = g.world.rift, w = g.world.goal; g.rig.reset(g.rig.pos.clone().set(w.x + r.tx * 14 + r.nx * r.mid(14), r.y + 2, w.z + r.tz * 14 + r.nz * r.mid(14)), 0); g.snap(); g.sim(0.6, window.V.none); });
// the bite's own animations are stopped at a moment of their own clock for each picture (the software renderer is slower than they are)
await gauge('19-bite-a', () => { const g = window.__game; window.V.fresh(19, ['horn', 'fan', 'spire']); g.sim(0.4, window.V.none); g.run.safe = 0; g.bite(4, g.rig.spine.length, null, 'biter'); g.sim(1 / 60, window.V.none); for (const a of document.getAnimations()) if (/track-/.test(a.animationName)) { a.pause(); a.currentTime = 220; } });
await gauge('19-bite-b', () => { for (const a of document.getAnimations()) if (/track-/.test(a.animationName)) { a.pause(); a.currentTime = 650; } });
await page.evaluate(() => { for (const a of document.getAnimations()) if (/track-/.test(a.animationName)) a.finish(); });
await gauge('19-bite-settled', () => { window.__game.sim(1.6, window.V.none); }, 1500);
// the chip at each thing, on keys and on a controller
async function chips(dev) {
  await page.evaluate((d) => window.__game.setDev(d), dev);
  const at = async (name, fn) => { const r = await page.evaluate(fn); await frame(); await page.screenshot({ path: OUTP(`${dev}-${name}`) }); console.log(dev, name, JSON.stringify(r)); };
  const chip = () => ({ chip: document.getElementById('prompt').textContent, on: document.getElementById('prompt').classList.contains('on') });
  await at('crabs', () => { const g = window.__game, V = window.V; V.fresh(16, ['horn'], 60); const sd = window.__sand, tb = sd.debug.table; V.at(tb.x, tb.z, 0.4, tb.size + 1.2); return { chip: document.getElementById('prompt').textContent }; });
  await at('den', () => { const g = window.__game, V = window.V; V.fresh(16, ['horn', 'fan'], 30); const G = window.__garden, w = G.debug.where('den'), o = G.debug.off; V.at(w.x + o.x, w.z + o.z, G.plan.facing, 0.4); return { chip: document.getElementById('prompt').textContent }; });
  await at('dish-pick', () => { const g = window.__game, V = window.V, G = window.__garden; g.interact(); g.sim(3.5, V.none); const w = G.debug.where('dish', 4), o = G.debug.off; V.at(w.x + o.x, w.z + o.z, G.plan.facing + 0.6, 0.2); return { chip: document.getElementById('prompt').textContent, mode: G.state.mode }; });
  await at('dish-place', () => { const g = window.__game, V = window.V, G = window.__garden; g.interact(); g.sim(0.3, V.none); const w = G.debug.where('dish', 0), o = G.debug.off; V.at(w.x + o.x, w.z + o.z, G.plan.facing - 0.4, 0.2); return { chip: document.getElementById('prompt').textContent, sel: G.state.sel }; });
  await at('hoard', () => { const g = window.__game, V = window.V, G = window.__garden; G.debug.where; const w = G.debug.where('hoard'), o = G.debug.off; V.at(w.x + o.x, w.z + o.z, G.plan.facing + Math.PI, 0.3); return { chip: document.getElementById('prompt').textContent }; });
  await at('keeper', () => { const g = window.__game, V = window.V; V.fresh(16, [], 46); const b = window.__bribe, s = b.debug.at(), a = b.plan.yaw + Math.PI; V.at(s.x, s.z, a, b.debug.R + 1); return { chip: document.getElementById('prompt').textContent }; });
}
await chips('keys');
await chips('pad');
// a touch screen: the chip without a key, and the button on the right
{ const tp = await (await browser.newContext({ viewport: { width: 960, height: 600 }, hasTouch: true, isMobile: true })).newPage();
  await tp.addInitScript(() => { window.__noNursery = true; }); await tp.goto(url, { waitUntil: 'domcontentloaded' }); await tp.waitForFunction('window.__ready === true', null, { timeout: 90000 }); await tp.addStyleTag({ content: '#card { display: none !important; }' }); await tp.evaluate(helpers);
  for (const [name, fn] of [['crabs', () => { const V = window.V; V.fresh(16, ['horn'], 60); const tb = window.__sand.debug.table; V.at(tb.x, tb.z, 0.4, tb.size + 1.2); }],
    ['keeper', () => { const V = window.V; V.fresh(16, [], 46); const b = window.__bribe, s = b.debug.at(); V.at(s.x, s.z, b.plan.yaw + Math.PI, b.debug.R + 1); }]]) {
    await tp.evaluate(fn); await frame(tp); await tp.screenshot({ path: OUTP(`touch-${name}`) }); console.log('touch', name, await tp.evaluate(() => ({ chip: document.getElementById('prompt').textContent, btn: document.getElementById('btn-act').textContent, hidden: document.getElementById('btn-act').hidden }))); } }
await browser.close(); server.close();
