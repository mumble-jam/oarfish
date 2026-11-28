// Pictures for the garden's second pass and the hermit crabs' stall (garden2): the octopus's garden from both of the dive's cameras at 30 m and
// 15 m, close, from above with shells in his dishes, the chip on a dish, a throw; the sand flat's market from the angle of George's screenshot, from
// above and from 25 m; close stills of each new model. The same tool photographs another copy of the game (GAME_ROOT) for the "before" pictures:
// whatever the old copy has no such thing for is skipped.
//   node tools/shot_garden2.mjs <prefix> [garden market models strip]        writes out/shots/<prefix>-<name>.png and prints one line a picture
//   GAME_ROOT=/tmp/old node tools/shot_garden2.mjs before garden market
// Cameras are set by hand, as tools/shot_garden.mjs sets them: the adventure camera 3.5 m behind the head and 1.6 m up, looking ahead and a little
// down; the plate's 7 m behind and 10 m up, looking down at a point 5 m ahead of the head.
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
const prefix = process.argv[2] || 'g2', only = process.argv.slice(3);
const OUT = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(OUT, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 900, height: 600 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
const hud = await page.addStyleTag({ content: '#stage > :not(canvas):not(#library):not(#prompt) { display: none !important; }' });
await page.evaluate(() => { window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  window.V = { none,
    fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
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

if (want('garden')) {
  for (const cam of ['look', 'point']) for (const d of [30, 15]) await shot(`garden-${cam}-${d}`, `the garden from ${d} m, ${cam === 'look' ? 'adventure' : 'plate'} camera`, `() => { const g = window.__game, V = window.V; V.fresh(16, [], 0); const Q = V.G(); if (!Q) return 'skip'; const c = Q.at(Q.P); V.put(c.x, c.z, Q.P.facing, ${d}); g.sim(1, V.none); V.cam('${cam}'); }`);
  await shot('garden-close', 'the garden close, from the start\'s side', `() => { const g = window.__game, V = window.V; V.fresh(16, [], 0); const Q = V.G(); if (!Q) return 'skip'; const c = Q.at(Q.P); V.put(c.x, c.z, Q.P.facing, 40); g.sim(1, V.none); V.look(c.x, c.z, Q.P.facing + 0.25, 10, 6.5, 0); }`);
  // with shells in his dishes: the fish asks at his den and backs off a little
  const laid = `const g = window.__game, V = window.V; V.fresh(22, ['horn', 'fan', 'spire'], 30); const Q = V.G(); if (!Q) return 'skip'; const P = Q.P, den = Q.at(P.den || P);
    V.put(den.x, den.z, P.facing, 0.3); g.sim(0.1, V.none); g.interact(); g.sim(3.5, V.none); const c = Q.at(P);`;
  await shot('garden-above-laid', 'from above, his dishes holding the shells (asked at his den)', `() => { ${laid} V.put(c.x, c.z, P.facing, 7.5); g.sim(0.6, V.none); V.above(c.x, c.z, 15, 0.35, P.facing); return window.__garden.state.mode; }`);
  await shot('garden-look-laid', 'the adventure camera over the line, shells in the dishes', `() => { ${laid} const d0 = Q.at(window.__garden.debug.dishes[3]); V.put(c.x, c.z, P.facing, 7.5); g.sim(0.6, V.none); V.look(c.x, c.z, P.facing + 0.15, 7.5, 4.2, 0.2); return window.__garden.state.mode; }`);
  await shot('garden-head', 'the head end of the line close (the hint of where the head is)', `() => { ${laid} const D = window.__garden.debug.dishes, h = P.head ? Q.at(P.head) : Q.at(D[0]); V.put(c.x, c.z, P.facing, 7.5); g.sim(0.4, V.none); V.look(h.x, h.z, P.facing - 0.9, 2.6, 2.2, 0.1); }`);
  // the chip on a dish: the HUD's chip shown, a shell picked and the head over another dish
  await page.evaluate(() => { const s = document.createElement('style'); s.id = 'chipshow'; s.textContent = '#prompt { display: block !important; }'; document.head.append(s); });
  await shot('garden-chip', 'the chip on a dish: a shell picked, the head over the dish at the head end', `() => { ${laid} const G = window.__garden, D = G.debug.dishes; let a = Q.at(D[6]); V.put(a.x, a.z, P.facing, 0.2, 1.5); g.sim(0.2, V.none); g.interact(); g.sim(0.4, V.none); a = Q.at(D[1]); const along = D[1].bearing ?? P.facing; V.put(a.x, a.z, along + Math.PI, 0.1, 1.5); g.sim(0.6, V.none); return { chip: document.getElementById('prompt').textContent, offer: g.interactOffer()?.verb, i: g.interactOffer()?.i ?? null }; }`);
  await page.evaluate(() => document.getElementById('chipshow')?.remove());
  // his work: the move of the tail's shell to the head's dish (a throw, where it is far)
  await shot('garden-throw', 'his work: a shell moved from the tail end to the head end (a throw)', `() => { ${laid} const G = window.__garden, D = G.debug.dishes; let a = Q.at(D[6]); V.put(a.x, a.z, P.facing, 0.2, 1.5); g.sim(0.2, V.none); g.interact(); g.sim(0.3, V.none); a = Q.at(D[0]); V.put(a.x, a.z, P.facing, 0.2, 1.5); g.sim(0.2, V.none); g.interact(); V.put(c.x, c.z, P.facing, 7.5); let t = 0; while (t < 12 && !(G.debug.items.some((it) => it.toss && it.toss.t > 0.35))) { g.sim(1 / 30, V.none); t += 1 / 30; } const o = Q.at(G.debug.octo); V.look((o.x + Q.at(D[0]).x) / 2, (o.z + Q.at(D[0]).z) / 2, P.facing + 0.2, 8, 7, 0.3); return { t: +t.toFixed(1), phase: G.debug.octo.job?.phase || null }; }`);
}
if (want('strip')) { // a visit, a frame every half second from above and a little to the front: ask, tail's shell to the head, a swap of two, done
  await page.evaluate(() => { const g = window.__game, V = window.V; V.fresh(22, ['horn', 'fan', 'spire'], 30); const Q = V.G(), P = Q.P, G = window.__garden, D = G.debug.dishes, den = Q.at(P.den || P), at = (q) => Q.at(q);
    V.steps = [['den', den], ['dish', at(D[6])], ['dish', at(D[0])], ['wait', 7], ['dish', at(D[4])], ['dish', at(D[5])], ['wait', 9], ['den', den], ['wait', 4]]; V.k = 0; V.t = 0; V.c = Q.at(P); V.P = P; V.put(V.c.x, V.c.z, P.facing, 8); g.sim(0.5, V.none); });
  for (let k = 0; k < 110; k++) { const r = await page.evaluate(() => { const g = window.__game, V = window.V, G = window.__garden;
      for (let e = 0; e < 0.5; e += 1 / 30) { const st = V.steps[V.k]; if (!st) { g.sim(1 / 30, V.none); continue; } if (st[0] === 'wait') { st.t = (st.t || 0) + 1 / 30; g.sim(1 / 30, V.none); if (st.t >= st[1]) V.k++; continue; }
        const w = st[1], h = g.rig.snout, dx = w.x - h.x, dz = w.z - h.z, d = Math.hypot(dx, dz); if (d > 0.4) g.sim(1 / 30, { ...V.none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); else { g.interact(); g.sim(1 / 30, V.none); V.k++; } }
      V.look(V.c.x, V.c.z, V.P.facing + 0.1, 8, 10.5, -0.5); return { k: V.k, mode: G.state.mode, job: G.debug.octo.job?.phase || '', cur: (G.state.cur || []).map((t) => t || '-').join(' ') }; });
    await frame(); const file = path.join(OUT, `${prefix}-strip-${String(k).padStart(2, '0')}.png`); await page.screenshot({ path: file }); console.log(`${file}  ${(k / 2).toFixed(1)}s ${JSON.stringify(r)}`); if (r.k >= 9) break; }
}
if (want('market')) {
  const at = `const g = window.__game, V = window.V; V.fresh(16, ['horn'], 60); const sd = window.__sand; if (!sd) return 'skip'; const q = g.world.quiet.sandflat, tb = sd.debug.table, o = sd.debug.off, a = Math.atan2(q.x - tb.x, q.z - tb.z), T = { x: tb.x + o.x, z: tb.z + o.z };`;
  for (const cam of ['point', 'look']) {
    await shot(`market-${cam}-6`, `the market from the player's approach (6 m out toward the flat's middle, as the Workbench puts the fish), ${cam === 'look' ? 'adventure' : 'plate'} camera`, `() => { ${at} V.put(T.x, T.z, a, tb.size + 6); g.sim(1.2, V.none); V.cam('${cam}'); }`);
    await shot(`market-${cam}-25`, `the market from 25 m, ${cam === 'look' ? 'adventure' : 'plate'} camera`, `() => { ${at} V.put(T.x, T.z, a, tb.size + 25); g.sim(1.2, V.none); V.cam('${cam}'); }`);
  }
  await shot('market-shot', 'the market from the angle of George\'s screenshot (high, the four tables across)', `() => { ${at} V.put(T.x, T.z, a, tb.size + 5); g.sim(1.2, V.none); const s = q.tables[0], e = q.tables[q.tables.length - 1], mx = (s.x + e.x) / 2 + o.x, mz = (s.z + e.z) / 2 + o.z; V.look(mx, mz, a, 15, 12, 0); }`);
  await shot('market-above', 'the market from above (the stall\'s table top and its price rings)', `() => { ${at} V.put(T.x, T.z, a, tb.size + 4); g.sim(1.2, V.none); V.above(T.x, T.z, 9, 0.3, a); }`);
}
if (want('models')) {
  const at = `const g = window.__game, V = window.V; V.fresh(16, [], 60); const sd = window.__sand; if (!sd || !sd.debug.stall) return 'skip'; const q = g.world.quiet.sandflat, st = sd.debug.stall, o = sd.debug.off, tb = sd.debug.table, a = Math.atan2(q.x - tb.x, q.z - tb.z); V.put(tb.x + o.x, tb.z + o.z, a, tb.size + 30); g.sim(0.5, V.none);`;
  for (const [k, far, up, y0, turn] of [['fan', 4.6, 2.2, 1.1, 0.3], ['rack', 2.6, 1.6, 0.4, -0.5], ['sign', 4.4, 1.6, 1.3, 0.5], ['heap', 2.6, 2.4, 0.2, 2.6], ['basket', 1.7, 1.4, 0.3, 0.4]])
    await shot(`model-${k}`, `close: the stall's ${k}`, `() => { ${at} const p = st['${k}']; if (p.gone) return 'skip'; V.look(p.x + o.x, p.z + o.z, a + ${turn}, ${far}, ${up}, ${y0}); return { turn: st.turn, flip: st.flip }; }`);
  for (const role of ['fallen', 'overgrown', 'bare']) await shot(`model-${role}`, `close: the ${role} table`, `() => { ${at} const t = q.tables.find((x) => x.role === '${role}'); if (!t) return 'skip'; V.look(t.x + o.x, t.z + o.z, a + 0.4, 3.6, 2.6, 0.6); }`);
}
await browser.close(); server.close();
