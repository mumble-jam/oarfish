// The octopus's garden (garden.js): a whole visit played by a scripted fish (ask, take a shell, put it in another dish, done, the fee), and the sheet.
//   node tools/shot_garden.mjs [prefix] [name…]          writes out/shots/<prefix>-<name>-<k>.png and prints one line a frame
// Names: try (a visit with no pictures, printing what happened), strip (a frame every third of a second through a whole visit), sheet (the garden
// from 30 m and 15 m, close up, him at rest, watching, at work, the refusal, the coat styles). CAM=look or point (default look).
// Then `python3 tools/sheet.py <out.png> <cols> <width> <files…>`.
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
const prefix = process.argv[2] || 'garden', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 800, height: 560 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: process.env.CAM || 'look' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.V = { none, log: [],
    fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      g.dropShells(); for (const t of shells) g.giveShell(t); g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, none);
      const G = window.__garden; return G && G.plan; },
    // put the fish outside the garden on the start's side, facing in
    outside(d = 11) { const P = window.__garden.plan, x = P.x + Math.sin(P.facing) * d, z = P.z + Math.cos(P.facing) * d; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2, z), P.facing + Math.PI); g.snap(); },
    // swim the head to (x, z) at the slowest swim, let go within `close`, and let it be `wait` seconds; each step calls `each`
    to(x, z, wait = 2, close = 0.5, each = null, most = 14) { let t = 0; for (; t < most; t += 1 / 30) { const h = g.rig.snout, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < close) break; g.sim(1 / 30, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); each?.(); }
      g.interact(); // the interact key, pressed there
      for (let k = 0; k < wait; k += 1 / 30) { g.sim(1 / 30, none); each?.(); } return +t.toFixed(1); },
    where(kind, i) { const G = window.__garden, w = G.debug.where(kind, i), o = G.debug.off; return { x: w.x + o.x, z: w.z + o.z }; },
    state() { const G = window.__garden, S = G.state; return { mode: S.mode, sel: S.sel, jobs: S.jobs.length, job: G.debug.octo.job && G.debug.octo.job.phase, cur: (S.cur || []).map((t) => t || '-').join(' '), shells: g.run.shells.map((s) => `${s.type}@${s.seg}`).join(' '), discs: g.discs.count, paid: S.paid, refused: S.refused, log: S.log.slice(-6).map((l) => l.kind).join(',') }; },
  };
});
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name, k, label, cam) => { if (cam) await page.evaluate(`(${cam})()`); await frame(); const file = path.join(OUT, `${prefix}-${name}-${k}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}`); };
const want = (n) => !only.length || only.includes(n);
if (want('try')) {
  const s = await page.evaluate(() => { const g = window.__game, V = window.V, out = [], G = () => window.__garden, line = (k) => out.push(`${k}: ${JSON.stringify(V.state())}`);
    const busy = () => G().state.jobs.length || G().debug.octo.job, work = () => { let t = 0; for (; t < 40 && busy(); t += 0.25) g.sim(0.25, V.none); return t; };
    const P = V.fresh(); if (!P) return 'no garden'; V.outside(); g.sim(1, V.none); line('start');
    let w = V.where('den'); out.push(`ask ${V.to(w.x, w.z, 4)}s`); line('asked');
    w = V.where('dish', 6); V.to(w.x, w.z, 1.4); line('took 6'); w = V.where('dish', 0); V.to(w.x, w.z, 1.4); line('to 0'); out.push(`worked ${work()}s`); line('worked');
    w = V.where('dish', 4); V.to(w.x, w.z, 1.4); w = V.where('dish', 5); V.to(w.x, w.z, 1.4); line('swap 4-5'); out.push(`worked ${work()}s`); line('worked');
    w = V.where('den'); V.to(w.x, w.z, 7); line('done');
    // a visit swum out of: nothing changes, nothing paid
    w = V.where('den'); V.outside(4); g.sim(1, V.none); V.to(w.x, w.z, 4); line('asked again'); w = V.where('dish', 0); V.to(w.x, w.z, 1.4); w = V.where('dish', 7); V.to(w.x, w.z, 1.4); line('moved');
    V.outside(16); g.sim(4, V.none); line('swum off');
    // too few discs
    g.discs.debug.coat.length = 2; V.outside(4); g.sim(1, V.none); w = V.where('den'); V.to(w.x, w.z, 4); line('poor');
    // the coat
    g.discs.give(40); w = V.where('hoard'); V.outside(4); g.sim(1, V.none); V.to(w.x, w.z, 3); out.push(`style ${g.discs.style}`); g.sim(2.5, V.none); out.push(`style ${g.discs.style}`);
    return out; });
  console.log(Array.isArray(s) ? s.join('\n') : s);
}

// a visit as a script the page plays a little at a time, so that pictures can be taken between: each step swims the head to one of his things
// and lets it be (`to`), or lets the fish be (`idle`), or waits for his arms (`work`)
await page.evaluate(() => { const g = window.__game, V = window.V;
  V.play = (steps) => { V.steps = steps.map((x) => ({ ...x })); V.k = 0; V.t = 0; };
  V.advance = (secs) => { for (let e = 0; e < secs - 1e-6; e += 1 / 30) { const st = V.steps[V.k]; if (!st) { g.sim(1 / 30, V.none); continue; }
      st.t = (st.t || 0) + 1 / 30; const G = window.__garden;
      if (st.do === 'to') { const w = V.where(st.kind, st.i), h = g.rig.snout, dx = w.x - h.x, dz = w.z - h.z, d = Math.hypot(dx, dz);
        if (!st.let && d > 0.5 && st.t < 14) g.sim(1 / 30, { ...V.none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); else { st.let = (st.let || 0) + 1 / 30; g.sim(1 / 30, V.none); if (st.let >= st.wait) V.k++; } }
      else if (st.do === 'work') { g.sim(1 / 30, V.none); if ((!G.state.jobs.length && !G.debug.octo.job && st.t > 0.5) || st.t > 40) V.k++; }
      else { g.sim(1 / 30, V.none); if (st.t >= st.secs) V.k++; } }
    return V.k >= V.steps.length; };
  // a camera on the garden: from the start's side, raised, `far` metres from a point `ahead` m in from the middle
  V.cam = (far = 7.5, up = 0.62, side = 0.35, at = null) => { const G = window.__garden, P = G.plan, o = G.debug.off, b = P.facing + side, c = at || { x: P.x + o.x, z: P.z + o.z };
    const y = g.world.drawn(c.x, c.z); g.camera.position.set(c.x + Math.sin(b) * far * (1 - up * 0.5), y + 0.4 + far * up, c.z + Math.cos(b) * far * (1 - up * 0.5)); g.camera.lookAt(c.x, y + 0.5, c.z); };
  V.octoAt = () => { const G = window.__garden, O = G.debug.octo, o = G.debug.off; return { x: O.x + o.x, z: O.z + o.z }; };
});
const visit = [{ do: 'to', kind: 'den', wait: 3.4 }, { do: 'to', kind: 'dish', i: 6, wait: 1.4 }, { do: 'to', kind: 'dish', i: 0, wait: 1.4 }, { do: 'work' }, { do: 'to', kind: 'den', wait: 4.5 }];
if (want('strip')) {
  await page.evaluate((visit) => { const V = window.V, g = window.__game; V.fresh(22, ['horn', 'fan', 'spire'], 30); V.outside(9); g.sim(1.5, V.none); V.play(visit); }, visit);
  let k = 0, done = false;
  while (!done && k < 150) { done = await page.evaluate(() => window.V.advance(1 / 3));
    await page.evaluate(() => { const V = window.V; V.cam(8.5, 0.75, 0.25); }); await frame();
    const st = await page.evaluate(() => { const S = window.V.state(); return `${S.mode} ${S.job || ''} sel ${S.sel} | ${S.shells} | discs ${S.discs}`; });
    const file = path.join(OUT, `${prefix}-strip-${String(k).padStart(3, '0')}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${(k / 3).toFixed(1)}s ${st}`); k++; }
  // and close on him, a frame a third of a second, through one move (his arms, and the body above them)
  await page.evaluate((visit) => { const V = window.V, g = window.__game; V.fresh(22, ['horn', 'fan', 'spire'], 30); V.outside(9); g.sim(1.5, V.none); V.play([visit[0], { do: 'to', kind: 'dish', i: 5, wait: 1.4 }, { do: 'to', kind: 'dish', i: 1, wait: 1.4 }, { do: 'work' }]); V.advance(9); }, visit);
  for (let j = 0; j < 45; j++) { const fin = await page.evaluate(() => window.V.advance(1 / 3)); await page.evaluate(() => { const V = window.V, a = V.octoAt(); V.cam(3.2, 0.7, 0.9, a); }); await frame();
    const file = path.join(OUT, `${prefix}-close-${String(j).padStart(3, '0')}.png`); await page.screenshot({ path: file }); console.log(`${file}  close ${(j / 3).toFixed(1)}s`); if (fin) break; }
}
if (want('sheet')) {
  const fish = async (name, label, setup) => { await page.evaluate(`(${setup})()`); await frame(); const file = path.join(OUT, `${prefix}-sheet-${name}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${label}`); };
  // from afar, the fish facing the garden: a camera behind and above the fish as each of the dive's cameras sits (adventure: 3.5 m back, 1.6 m up,
  // looking ahead level; plate: 7 m back, 10 m up, looking down at a point 5 m ahead of the head). Set by hand, not the dive's own camera
  for (const cam of ['look', 'point']) for (const d of [30, 15]) await fish(`far${d}-${cam}`, `the garden from ${d} m, ${cam} camera (set by hand)`, `() => { const g = window.__game, V = window.V; V.fresh(16, [], 0); V.outside(${d}); g.sim(1, V.none);
    const f = g.rig.forward, h = g.rig.snout, fx = f.x, fz = f.z, n = Math.hypot(fx, fz); const ux = fx / n, uz = fz / n;
    if ('${cam}' === 'look') { g.camera.position.set(h.x - ux * 3.5, h.y + 1.6, h.z - uz * 3.5); g.camera.lookAt(h.x + ux * 20, h.y - 0.6, h.z + uz * 20); }
    else { g.camera.position.set(h.x - ux * 7, h.y + 10, h.z - uz * 7); g.camera.lookAt(h.x + ux * 5, h.y - 1.5, h.z + uz * 5); } }`);
  await fish('close', 'the garden close up', '() => { const g = window.__game, V = window.V; V.fresh(16, [], 0); V.outside(40); g.sim(1, V.none); V.cam(10, 0.85, 0.2); }');
  await fish('rest', 'him at rest in his den', '() => { const g = window.__game, V = window.V; V.fresh(16, [], 0); V.outside(40); g.sim(3, V.none); const a = V.octoAt(); V.cam(2.6, 0.55, 0.3, a); }');
  await fish('watch', 'him watching the fish', '() => { const g = window.__game, V = window.V; V.fresh(16, ["horn"], 10); V.outside(7); g.sim(3, V.none); const a = V.octoAt(); V.cam(3.4, 0.5, -0.6, a); }');
  await fish('work', 'him at work, carrying a shell', `() => { const g = window.__game, V = window.V; V.fresh(22, ['horn', 'fan', 'spire'], 30); V.outside(9); g.sim(1.5, V.none); V.play(${JSON.stringify(visit)}); V.advance(17); let n = 0; while (window.__garden.debug.octo.job?.phase !== 'carry' && n++ < 120) V.advance(0.1); V.advance(0.8); const a = V.octoAt(); V.cam(3.2, 0.6, 0.8, a); }`);
  await fish('refuse', 'the refusal: too few discs, the rings blink', `() => { const g = window.__game, V = window.V; V.fresh(22, ['horn', 'fan'], 2); V.outside(9); g.sim(1.5, V.none); V.play([{ do: 'to', kind: 'den', wait: 1.7 }]); let n = 0; while (!window.__garden.state.refused && n++ < 400) V.advance(1 / 30); V.advance(0.2); const G = window.__garden, h = G.plan.hoard, o = G.debug.off; V.cam(2.6, 0.95, 0.1, { x: h.x + o.x, z: h.z + o.z }); }`);
  for (const st of ['scattered', 'stripes', 'collar', 'sorted', 'rows']) await fish(`coat-${st}`, `the coat: ${st}`, `() => { const g = window.__game, V = window.V; V.fresh(20, [], 0); for (const k of ['copper', 'copper', 'copper', 'copper', 'pearl', 'gold', 'coral', 'silver', 'jade']) g.discs.give(18, k); g.discs.restyle('${st}'); V.outside(30); g.sim(1.5, V.none);
    const J = g.rig.joints, j = J[6], f = g.rig.forward, sx = f.z, sz = -f.x; g.camera.position.set(j.x + sx * 3.4 - f.x * 0.2, j.y + 2.2, j.z + sz * 3.4 - f.z * 0.2); g.camera.lookAt(j.x - f.x * 0.6, j.y, j.z - f.z * 0.6); }`);
}
await browser.close(); server.close();
