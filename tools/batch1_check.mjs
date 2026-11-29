// The batch of 29 Nov (branch batch1): its checks alone, part by part, and with --shots the pictures for its contact sheet (out/shots/b1-*.png).
//   node tools/batch1_check.mjs [shed] [spine] [bench] [--shots]   (under the lock, as every browser run). The page is a fresh visitor's (the plate camera asked for, nothing else)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { shedChecks } from "./shed_checks.mjs"; import { spineChecks } from "./spine_checks.mjs"; import { benchChecks } from "./bench_checks.mjs";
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
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const shots = process.argv.includes('--shots');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function open(vp, touch = false) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript(() => { window.__noNursery = true; });
  await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // made on the plate camera, the default when this was written: ask for it, unless a camera was chosen in this page
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  await page.evaluate(() => { window.__hold = true; });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const snap = async (page, name) => { if (!shots) return; await page.evaluate(() => { const g = window.__game; g.run.safe = 0; g.sim(0.02, window.T ? window.T.none() : undefined); }); await frame(page); await page.screenshot({ path: out(name) }); };

const page = await open({ width: 1440, height: 820 });
// helpers that live in the page
await page.evaluate(() => {
  const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = {
    none,
    put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    // put down `dx`, `dz` metres from the start and `lift` over the bed there. The start is the middle of the band, and a band says how wide it is (world.size), so no check holds a bare 72 or 144
    from(dx, dz, lift, yaw = 0) { const s = g.world.spawn, x = s.x + dx, z = s.z + dz; this.put(x, g.world.height(x, z) + lift, z, yaw); },
    // park the fish so that a coil to the left is centred on (cx, cz)
    aroundPoint(cx, y, cz, yaw = 0) { const r = (g.rig.length + 0.8) / (Math.PI * 2); this.put(cx - Math.cos(yaw) * r, y, cz + Math.sin(yaw) * r, yaw); },
    coil(seconds, tight = false) { g.sim(seconds, { ...none(), coil: 1, tight }); },
    idle(seconds) { g.sim(seconds, none()); },
    swim(seconds, dx, dz, extra = {}) { g.sim(seconds, { ...none(), dir: { x: dx, y: 0, z: dz }, ...extra }); },
    swarm(tier) { g.sim(0.05, none()); return g.world.schools.find((s) => s.tier === tier && s.left > 0 && !s.kind); }, // one of the plain sort
    toward(b, secs, stop = 0) { for (let t = 0; t < secs; t += 0.1) { const dx = b.x - g.rig.pos.x, dz = b.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; if (d < stop) break; g.sim(0.1, { ...none(), dir: { x: dx / d, y: 0, z: dz / d }, vertical: Math.max(-1, Math.min(1, (b.y - g.rig.pos.y) * 1.5)) }); } },
    safeOff() { g.run.safe = 0; },
  };
});
const ev = (fn, arg) => page.evaluate(fn, arg);
const parts = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const want = (k) => !parts.length || parts.includes(k);
if (want('shed')) await shedChecks(ev, check);
if (want('spine')) await spineChecks(ev, check);
if (want('bench')) { await ev(() => { const g = window.__game; g.startRun(4242); g.sim(0.3); }); await benchChecks(ev, check); await ev(() => window.__game.setPaused(false)); }
const shotAs = async (name) => { await frame(page); await frame(page); await page.screenshot({ path: out(`b1-${name}`) }); console.log('shot', name); };
// ---- the Spine's kill in frames: each grade from the adventure camera (the fish swimming on, the biter at its tail) and close, and the bait's
if (shots && parts.includes('spineshots')) {
  await ev(() => { const g = window.__game, T = window.T;
    window.__spineSet = (band, look, bait) => { window.__hold = false; g.setMode('look'); g.startRun(4242); g.run.hush = 0; if (band) g.enterFloor(band, false); g.run.segs = bait ? 12 : 14; g.buildFish(g.run.segs); T.idle(0.3);
      for (const h of g.foes.hooks) h.y0 += 500; for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const l of g.foes.leeches) { l.alive = false; l.mesh.visible = false; } for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      g.dropShells(); g.giveShell('spine'); if (!bait) g.run.shells[0].seg = 3; T.from(0, -22, 3, 0.3); g.cam.yaw = g.rig.yaw + Math.PI; const swim = { ...T.none(), dir: { x: Math.sin(0.3), y: 0, z: Math.cos(0.3) }, amount: 0.3 }; window.__swim = swim; g.sim(1.5, swim);
      const N = g.rig.spine.length, tip = g.rig.joints[N]; let b; if (look === 'humboldt') b = g.foes.bringPack(tip.x - 2, tip.z - 3).members[0]; else b = g.foes.bring(tip.x, tip.z, g.BITERS[look === 'youngbiter' ? 'young' : 'grown']);
      b.pos.copy(tip); b.mesh.position.copy(tip); b.mesh.rotation.y = g.rig.yaw; g.run.safe = 1e9; g.sim(1 / 60, swim); window.__b = b; const M = g.rig.spine.length;
      if (bait) { const dial = document.getElementById('f-shed'); dial.value = 1; dial.dispatchEvent(new Event('input')); b.pos.x += 3; b.state = 'roam'; b.cool = 0; b.wake = 0; g.run.safe = 0; g.shed(); g.run.safe = 1e9; for (let i = 0; i < 50 && !g.spineFx.deaths.length; i++) g.sim(0.05, swim); }
      else { g.run.safe = 0; b.pos.copy(g.rig.joints[M]); g.bite(1, M, b.pos, 'biter'); g.run.safe = 1e9; }
      window.__hold = true; return { dying: g.spineFx.deaths.length }; };
    window.__spineGo = (secs, close) => { window.__hold = false; g.sim(secs, window.__swim); window.__hold = true; const d = g.spineFx.deaths[0]; if (d && d.how === 'bait' && !close) { const f = g.rig.pos, p = d.obj.position; g.cam.yaw = Math.atan2(p.x - f.x, p.z - f.z) + Math.PI; g.snap(); } /* (turned to look back at the bait, as a player would) */ if (close && d) { const c = g.camera, p = d.obj.position; c.fov = 40; c.updateProjectionMatrix(); c.position.set(p.x + 1.6, p.y + 1.1, p.z + 1.9).addScaledVector(new g.THREE.Vector3(1, 0.6, 1).normalize(), d.L * 1.5); c.lookAt(p); } return d ? +d.t.toFixed(2) : null; }; });
  const times = [0.02, 0.1, 0.18, 0.15, 0.3, 0.8];
  for (const [band, look] of [[0, 'youngbiter'], [1, 'biter'], [4, 'humboldt']]) {
    for (const close of [false, true]) { console.log(look, close, JSON.stringify(await ev(([b, l]) => window.__spineSet(b, l, false), [band, look]))); let k = 0;
      for (const dt of times) { const t = await ev(([d, c]) => window.__spineGo(d, c), [dt, close]); await shotAs(`spine-${look}-${close ? 'close' : 'adv'}-${k++}-t${t}`); } }
  }
  for (const close of [false, true]) { console.log('bait', JSON.stringify(await ev(() => window.__spineSet(0, 'youngbiter', true)))); let k = 0;
    for (const dt of [0.0, 0.12, 0.2, 0.5]) { const t = await ev(([d, c]) => window.__spineGo(d, c), [dt, close]); await shotAs(`spine-bait-${close ? 'close' : 'adv'}-${k++}-t${t}`); } }
}
// ---- the Workbench as it is: every button (id, words, its row and the caption over it), and pictures of the chapter, scrolled through
if (parts.includes('benchdump')) {
  await ev(() => { const g = window.__game; g.startRun(4242); g.sim(0.5); g.setPaused(true); window.__leaf.show('work'); }); await frame(page); await frame(page);
  const list = await ev(() => { const ch = document.querySelector('#pause .ch[data-ch="work"]'); let cap = ''; const out = [];
    for (const el of ch.querySelectorAll('.cap, button')) { if (el.classList.contains('cap')) { cap = el.textContent; continue; } out.push([el.id || '', el.textContent.trim(), el.parentElement.id || el.parentElement.className, cap, el.getAttribute('aria-pressed') ?? ''].join(' | ')); }
    const box = ch.closest('.recto') || ch; return { n: out.length, rows: out, scroll: [box.scrollHeight, box.clientHeight, ch.scrollHeight, ch.clientHeight] }; });
  console.log(JSON.stringify(list, null, 1));
  if (shots) { const name = process.argv.find((a) => a.startsWith('--name='))?.slice(7) || 'bench-before';
    for (let k = 0; k < 4; k++) { const more = await ev((k) => { const ch = document.querySelector('#pause .ch[data-ch="work"]'); let el = ch; while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement; if (!el) return false; el.scrollTop = k * el.clientHeight * 0.9; return el.scrollTop + el.clientHeight < el.scrollHeight - 2 || k === 0; }, k); await shotAs(`${name}-${k}`); if (!more) break; } }
}
if (shots && parts.includes('shedshots')) {
  for (const n of [1, 2, 3]) {
    await ev((n) => { const g = window.__game, T = window.T; window.__hold = false; g.setMode('point'); const dial = document.getElementById('f-shed'); dial.value = n; dial.dispatchEvent(new Event('input'));
      g.startRun(4242); g.run.hush = 0; for (const h of g.foes.hooks) h.y0 += 500; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      g.run.segs = 12; g.buildFish(12); T.from(0, -22, 2.2, 0.3); T.idle(0.5); g.run.safe = 0; g.shed(); g.run.safe = 1e9; g.sim(0.15, { ...T.none(), dir: { x: Math.sin(0.3), y: 0, z: Math.cos(0.3) } }); window.__hold = true; }, n);
    await shotAs(`shed${n}-gauge`);
    await ev(() => { const g = window.__game, T = window.T; window.__hold = false; g.sim(1.4, { ...T.none(), dir: { x: Math.sin(0.3), y: 0, z: Math.cos(0.3) } }); window.__hold = true; const p = g.foes.pieces.find((q) => q.kind === 'decoy'), c = g.camera; c.fov = 40; c.updateProjectionMatrix(); c.position.set(p.pos.x + 1.4, p.pos.y + 2.6, p.pos.z + 2.2); c.lookAt(p.pos); });
    await shotAs(`shed${n}-bait`);
  }
  await ev(() => { const g = window.__game, T = window.T; window.__hold = false; g.startRun(4242); T.from(0, -22, 3, 0.3); T.idle(0.2); g.run.safe = 1e9; const b = g.foes.bring(g.rig.pos.x + 3, g.rig.pos.z + 3, g.BITERS.young); g.sim(0.4, T.none()); b.state = 'roam'; window.__hold = true;
    const c = g.camera; c.fov = 30; c.updateProjectionMatrix(); c.position.set(b.pos.x + 0.9, b.pos.y + 0.35, b.pos.z + 0.2); c.lookAt(b.pos); });
  await shotAs('collar');
}
if (shots && parts.includes('benchshots')) {
  const pose = (fn, arg) => ev(fn, arg).then(() => frame(page)).then(() => frame(page));
  const scroller = () => ev(() => { const ch = document.querySelector('#pause .ch[data-ch="work"]'); let el = ch; while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement; if (el) el.scrollTop = 0; });
  await pose(() => { localStorage.removeItem('oarfish.bench'); const B = window.__bench; Object.keys(B.saved.open).forEach((k) => delete B.saved.open[k]); B.saved.open.go = true; B.saved.recent.length = 0; const g = window.__game; g.startRun(4242); g.sim(0.3); g.setPaused(true); window.__leaf.show('work'); B.draw(); });
  await scroller(); await shotAs('bench-after-fresh');
  await pose(() => { const B = window.__bench, g = window.__game; for (const id of ['dev-grow', 'dev-shapes', 'dev-kelpwood']) { document.getElementById(id).click(); } g.setPaused(true); window.__leaf.show('work'); B.saved.open.go = false; B.draw(); });
  await scroller(); await shotAs('bench-after-closed-recent');
  await pose(() => { const B = window.__bench; for (const g of ['go', 'bring', 'give', 'try', 'show']) B.saved.open[g] = true; B.draw(); });
  for (let k = 0; k < 4; k++) { const more = await ev((k) => { const ch = document.querySelector('#pause .ch[data-ch="work"]'); let el = ch; while (el && el.scrollHeight <= el.clientHeight + 2) el = el.parentElement; if (!el) return false; el.scrollTop = k * el.clientHeight * 0.85; return el.scrollTop + el.clientHeight < el.scrollHeight - 2; }, k); await shotAs(`bench-after-open-${k}`); if (!more) break; }
  await pose(() => { const B = window.__bench; for (const g of ['bring', 'give', 'try', 'show']) B.saved.open[g] = false; B.find.value = 'go to the'; B.draw(); }); await scroller(); await shotAs('bench-after-search');
  await pose(() => { const B = window.__bench; B.find.value = 'swallow'; B.draw(); }); await scroller(); await shotAs('bench-after-search2');
  await pose(() => { const B = window.__bench; B.find.value = ''; B.draw(); window.__leaf.show('settings'); }); await shotAs('settings-shed');
}
await browser.close(); server.close();
console.log(failures ? `${failures} failed` : 'all passed');
process.exit(failures ? 1 : 0);
