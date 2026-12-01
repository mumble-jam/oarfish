// Contact shadows (game/contact.js): the trial's checks in the page, and the stills for its contact sheet. One page a run (two for the switch's
// memory), under the lock as every browser run.
//   node tools/contact_check.mjs [switch bands feet stain shots] [--out out/contact]
//   switch: off as shipped, its label and its place under the water light; turned on it is kept, and a fresh page lays its first band with it on
//   bands:  with it on, each of the five bands entered and drawn: no shader or console error, the same programs and draw calls as with it off
//   feet:   the bed drawn darker by a column's foot (and only modestly), the stone's own models darker at the foot and underneath, the temple darker
//           inside and under its dome, nothing darker than the floors
//   stain:  the Keeper's basin: a column's skirt there while it stands, gone to the last bit when it is broken; the Mason's den has its own, his jars none
//   shots:  each view of the sheet, off and then on, the same view (the switch is live): out/contact/<name>-off.png and -on.png
// `python3 tools/contact_sheet.py <out.jpg> [dir]` lays the sheet out.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), oi = argv.indexOf('--out'), OUT = path.resolve(oi >= 0 ? argv.splice(oi, 2)[1] : 'out/contact');
const PARTS = argv.length ? argv : ['switch', 'bands', 'feet', 'stain', 'shots'];
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0; const errors = [];
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
async function open(contact) { // contact: true / false sets the switch before the page loads; undefined leaves what is stored
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 300)}`); console.log(`[${m.type()}]`, t.slice(0, 300)); } });
  await page.addInitScript(([c]) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); if (c !== null) localStorage.setItem('oarfish.contact', JSON.stringify(c)); } catch {} }, [contact === undefined ? null : contact]);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await sleep(300);
  await page.evaluate(() => { window.__hold = true; const g = window.__game; g.teach.on = false;
    const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none,
      put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
      calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
      fresh(band) { g.startRun(4242); g.run.hush = 0; if (band) g.enterFloor(band, false); this.calm(); g.run.segs = 14; g.run.debt.whole = 14; g.run.longest = 14; g.buildFish(14); g.sim(1, none()); document.getElementById('toast')?.classList.remove('on'); },
      // the fish at (x, y, z) heading yaw; the adventure camera turned `turn` from behind it, pitched, zoomed
      view(o) { g.setMode('look'); this.put(o.x, o.y, o.z, o.yaw); g.rig.speed = 0; g.cam.zoom = o.zoom ?? 1; g.cam.ease = null;
        g.sim(o.settle ?? 0.4, { ...none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true }); g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); g.cam.pitch = o.pitch ?? 0.18; g.snap(); },
      bed() { return g.world.contact.terrain; },
      // the bed's drawn colour (r + g + b) at the corner nearest (x, z), in the copy the fish is in
      bedAt(x, z) { const b = this.bed(), p = b.geometry.attributes.position.array, c = b.geometry.attributes.color.array, n = b.geometry.drawRange.count, T = g.world.size, fx = g.rig.pos.x, fz = g.rig.pos.z;
        x += T * Math.round((fx - x) / T); z += T * Math.round((fz - z) / T); let best = 1e9, v = NaN;
        for (let i = 0; i < n; i++) { const d = (p[i * 3] - x) ** 2 + (p[i * 3 + 2] - z) ** 2; if (d < best - 1e-9) { best = d; v = c[i * 3] + c[i * 3 + 1] + c[i * 3 + 2]; } } return { v, d: Math.sqrt(best) }; },
    };
  });
  return page;
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);

// ------------------------------------------------------------------------------------------------ the switch, and its memory
if (PARTS.includes('switch')) {
  const page = await open(undefined);
  const s0 = await ev(page, () => { const b = document.getElementById('dev-contact'), w = document.getElementById('dev-wlight'); return { label: b?.textContent, pressed: b?.getAttribute('aria-pressed'), on: window.__game.world.contact.on, baked: window.__game.world.contact.baked, stored: localStorage.getItem('oarfish.contact'),
    sameGroup: !!(b && w && b.closest('details, section, .group, div') === w.closest('details, section, .group, div')), groupText: b?.parentElement?.previousElementSibling?.textContent || b?.closest('[data-sub]')?.dataset?.sub || '' }; });
  check('off as shipped: "Contact shadows: off", nothing worked out', s0.label === 'Contact shadows: off' && s0.pressed === 'false' && s0.on === false && s0.baked === false && s0.stored === null, JSON.stringify(s0));
  check('it sits with the water light (Measure and show, Water light (a trial))', s0.sameGroup, s0.groupText);
  await ev(page, () => { window.__game.setPaused(true); window.__leaf.show('work'); window.__bench.reveal('dev-contact'); }); await page.click('#dev-contact'); await ev(page, () => window.__game.setPaused(false));
  const s1 = await ev(page, () => { const b = document.getElementById('dev-contact'), c = window.__game.world.contact; return { label: b.textContent, on: c.on, baked: c.baked, ms: +c.ms.toFixed(1), stored: localStorage.getItem('oarfish.contact'), kits: c.kits.length, swapped: c.kits.filter((k) => k.sc.mesh.geometry === k.kit).length, msg: document.getElementById('dev-msg')?.textContent }; });
  check('pressed: "Contact shadows: on", live in this band, kept', s1.label === 'Contact shadows: on' && s1.on && s1.baked && s1.stored === 'true' && s1.kits > 0 && s1.swapped === s1.kits, JSON.stringify(s1));
  await page.close();
  const p2 = await open(undefined); // the same visitor, a fresh page
  const s2 = await ev(p2, () => { const c = window.__game.world.contact; return { label: document.getElementById('dev-contact').textContent, on: c.on, baked: c.baked, ms: +c.ms.toFixed(1), CONTACT: window.__game.CONTACT.on }; });
  check('remembered: a fresh page lays its first band with it on', s2.label === 'Contact shadows: on' && s2.on && s2.baked && s2.CONTACT, JSON.stringify(s2));
  await ev(p2, () => { window.__game.setPaused(true); window.__leaf.show('work'); window.__bench.reveal('dev-contact'); }); await p2.click('#dev-contact'); await ev(p2, () => window.__game.setPaused(false));
  const s3 = await ev(p2, () => { const c = window.__game.world.contact; return { label: document.getElementById('dev-contact').textContent, on: c.on, stored: localStorage.getItem('oarfish.contact'), swapped: c.kits.filter((k) => k.sc.mesh.geometry !== k.sc.geo0).length }; });
  check('pressed again: off, its own models back, kept', s3.label === 'Contact shadows: off' && !s3.on && s3.stored === 'false' && s3.swapped === 0, JSON.stringify(s3));
  await p2.close();
}

// ------------------------------------------------------------------------------------------------ five bands with it on
if (PARTS.includes('bands')) {
  const page = await open(true);
  for (const band of [0, 1, 2, 3, 4]) {
    const r = await ev(page, (band) => { const g = window.__game, T = window.T, r = g.renderer; T.fresh(band); g.snap();
      const c = g.world.contact, draw = () => { r.info.autoReset = true; r.render(g.scene, g.camera); return { calls: r.info.render.calls, tris: r.info.render.triangles, programs: r.info.programs.length }; };
      const on = draw(), was = { on: c.on, ms: +c.ms.toFixed(1), kits: c.kits.length, ones: c.ones.length }; c.set(false); g.sim(0.02, T.none()); const off = draw(); c.set(true); g.sim(0.02, T.none()); const on2 = draw();
      return { band: band + 1, ...was, on, off, on2 }; }, band);
    check(`band ${r.band}: laid with it on (${r.ms} ms; ${r.kits} darkened models, ${r.ones} one of a kind), the same programs and draw calls off and on`, r.on && r.on2.programs === r.off.programs && r.on2.calls === r.off.calls && r.on2.tris === r.off.tris, JSON.stringify(r));
  }
  check('no shader or console error in five bands', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

// ------------------------------------------------------------------------------------------------ feet and undersides
if (PARTS.includes('feet')) {
  const page = await open(true);
  const r = await ev(page, () => { const g = window.__game, T = window.T; T.fresh(0); const w = g.world, c = w.contact;
    // the columns of the band that stand on the bed (their discs' spots), each read 1 m from its middle: drawn off and on
    const cols = w.discSpots.filter((s) => s.k === 'column'), out = [];
    for (const s of cols.slice(0, 12)) { T.put(s.x + 3, w.height(s.x + 3, s.z) + 2, s.z, 0); g.sim(0.02, T.none()); const x = s.x + 1, z = s.z;
      c.set(false); g.sim(0.02, T.none()); const off = T.bedAt(x, z); c.set(true); g.sim(0.02, T.none()); const on = T.bedAt(x, z); out.push(+(on.v / off.v).toFixed(3)); }
    // and 8 m away from any stone (the open bed): untouched
    const stone = w.pieces().filter((p) => ['block', 'base', 'shaft', 'shaftEnd', 'stump', 'echinus', 'drum', 'coil', 'jar', 'rubble', 'flag'].includes(p.name)), open = []; for (let i = 0; i < 400 && open.length < 6; i++) { const x = (i * 37.3) % w.size, z = (i * 53.1) % w.size; if (w.contact.at(x, z) === 1 && stone.every((p) => Math.hypot(w.wrap(p.x - x), w.wrap(p.z - z)) > 8)) { T.put(x, w.height(x, z) + 2, z, 0); c.set(false); g.sim(0.02, T.none()); const a = T.bedAt(x, z).v; c.set(true); g.sim(0.02, T.none()); open.push(+(T.bedAt(x, z).v / a).toFixed(4)); } }
    // the stone's own models: a block's underside, a drum's foot and middle
    const kit = (name) => c.kits.find((k) => k.sc.geo0 === g.world.plantGeo(name) || k.kit.userData.contact === name);
    const ratio = (k, pick) => { const a = k.sc.geo0.attributes, b = k.kit.attributes, n = a.position.count, s = a.color.itemSize; let A = 0, B = 0; for (let i = 0; i < n; i++) if (pick(a.position.getY(i), a.normal.getY(i))) { A += a.color.array[i * s]; B += b.color.array[i * s]; } return A ? +(B / A).toFixed(3) : null; };
    const bk = kit('block');
    const block = bk && { under: ratio(bk, (y, ny) => ny < -0.5), top: ratio(bk, (y, ny) => ny > 0.5), foot: ratio(bk, (y, ny) => Math.abs(ny) < 0.3 && y < 0.05) };
    // a column's drums, whole: the lowest darker, from 1.7 m up as they were
    const tn = c.tones.find((t) => t.sc.geo0 === g.world.plantGeo('shaft')), shaft = tn && (() => { let low = [], high = []; tn.sc.items.forEach((it, i) => { const up = it.y - w.height(it.x, it.z), k = tn.on[i * 3] / tn.off[i * 3]; (up < 0.9 ? low : up > 1.8 ? high : []).push(k); }); return { low: low.length && +(low.reduce((a, b) => a + b, 0) / low.length).toFixed(3), high: high.length && Math.min(...high), lows: low.length, highs: high.length }; })();
    // the temple: corner by corner, inside the ring of columns under the dome against outside it, and the least
    const one = c.ones[0], lm = w.landmark; let temple = null;
    if (one) { const p = one.geo.attributes.position, s = one.geo.attributes.color.itemSize, K = lm; let inn = [0, 0], out2 = [0, 0], least = 9;
      const cy = Math.cos(K.yaw), sy = Math.sin(K.yaw);
      for (let i = 0; i < p.count; i++) { const k = one.on[i * s] / Math.max(1e-6, one.off[i * s]); least = Math.min(least, k); const r = Math.hypot(p.getX(i), p.getZ(i)), y = p.getY(i) + K.y; if (y > K.floorY && y < K.floorY + 3 && r < 6) { inn[0] += k; inn[1]++; } else if (y > K.baseY + 2 && p.getY(i) > 0) { out2[0] += k; out2[1]++; } }
      temple = { inside: +(inn[0] / inn[1]).toFixed(3), outside: +(out2[0] / out2[1]).toFixed(3), least: +least.toFixed(3), n: inn[1] }; void cy; void sy; }
    return { cols: out, open, block, shaft, temple, floor: g.CONTACT.bed.floor, aoFloor: g.CONTACT.ao.floor };
  });
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  check('the bed by a column\'s foot is drawn darker, and no darker than the floor', r.cols.length >= 6 && r.cols.every((k) => k <= 1 + 1e-6 && k >= r.floor - 0.02) && mean(r.cols) < 0.985, `1 m from each column's middle, on / off: ${r.cols.join(' ')} (mean ${mean(r.cols).toFixed(3)})`);
  check('the open bed, 8 m from any stone, is untouched', r.open.length >= 3 && r.open.every((k) => k === 1), r.open.join(' '));
  check('a block darker underneath and at its foot, its top as it was', r.block && r.block.under < 0.85 && r.block.foot < 0.9 && r.block.top === 1, JSON.stringify(r.block));
  check('a column\'s lowest drums darker whole, those 1.8 m up as they were', r.shaft && r.shaft.low < 0.95 && r.shaft.low > 0.85 && r.shaft.high === 1, JSON.stringify(r.shaft));
  check('the temple darker inside under its dome than on its dome, none past its floor', r.temple && r.temple.inside < r.temple.outside - 0.04 && r.temple.least >= r.aoFloor - 1e-6, JSON.stringify(r.temple));
  check('no console error', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

// ------------------------------------------------------------------------------------------------ no stain where a column is broken
if (PARTS.includes('stain')) {
  const page = await open(true);
  const m = await ev(page, () => { const g = window.__game, T = window.T; T.fresh(0); const w = g.world, mason = g.guard, plan = mason?.debug?.plan;
    const den = plan.den.filter((d) => d.y === 0).map((d) => w.contact.at(d.x + 0.6, d.z)), jars = plan.refuges.map((r) => ({ kind: r.kind, k: w.contact.at(r.x, r.z) }));
    return { kind: mason?.kind, extra: w.contact.extra, den, jars }; });
  check('the Mason\'s den has its skirt (the drums on the bed, 7), his jars and drum stacks none of their own', m.extra === 7 && Math.min(...m.den) < 1, JSON.stringify(m));
  const r = await ev(page, () => { const g = window.__game, T = window.T; T.fresh(2); const w = g.world, B = g.basin; if (!B) return null;
    const c = B.columns.find((q) => q.standing), x = c.x + 0.9, z = c.z;
    T.put(c.x + 6, w.height(c.x + 6, c.z) + 2, c.z, -Math.PI / 2); g.sim(0.05, T.none());
    const k0 = w.contact.at(x, z), d0 = T.bedAt(x, z).v, n0 = w.contact.extra;
    w.contact.set(false); g.sim(0.05, T.none()); const offV = T.bedAt(x, z).v; w.contact.set(true); g.sim(0.05, T.none());
    B.smash(c, { x: c.x - 3, z: c.z }); g.sim(2, T.none()); T.put(c.x + 6, w.height(c.x + 6, c.z) + 2, c.z, -Math.PI / 2); g.sim(0.05, T.none());
    const k1 = w.contact.at(x, z), d1 = T.bedAt(x, z).v, n1 = w.contact.extra;
    // the same corner as if that column had never stood: the band's own skirt there times what still stands
    return { k0, k1, d0, d1, offV, n0, n1, broken: c.broken }; });
  check('the Keeper\'s basin: a standing column darkens the bed at its foot', r && r.k0 < 1 && r.d0 < r.offV, JSON.stringify(r));
  check('broken, its skirt is gone with it: no stain where it stood (and the fallen drums have none)', r && r.broken && r.n1 === r.n0 - 1 && r.k1 > r.k0 && r.d1 > r.d0, JSON.stringify(r));
  await page.close();
}

// ------------------------------------------------------------------------------------------------ the sheet's stills: off, then on, the same view
if (PARTS.includes('shots')) {
  const page = await open(true);
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const pair = async (name) => { for (const on of [false, true]) { await ev(page, (on) => { const g = window.__game; document.getElementById('card')?.classList.remove('on'); document.getElementById('toast')?.classList.remove('on'); g.world.contact.set(on); g.sim(0.02, window.T.none()); g.snap(); }, on); await frame(); await frame(); await page.screenshot({ path: path.join(OUT, `${name}-${on ? 'on' : 'off'}.png`) }); } console.log('shot', name); };
  const H = (x, z) => ev(page, ({ x, z }) => window.__game.world.height(x, z), { x, z });
  const view = (o) => ev(page, (o) => window.T.view(o), o);
  const fresh = (band) => ev(page, (band) => window.T.fresh(band), band);
  // where columns stand thickest (their discs' spots): the middle of the most within 10 m
  const ruin = () => ev(page, () => { const w = window.__game.world, s = w.spawn, cols = w.discSpots.filter((q) => q.k === 'column'); let best = null;
    for (const a of cols) { const n = cols.filter((b) => Math.hypot(w.wrap(a.x - b.x), w.wrap(a.z - b.z)) < 10).length; if (!best || n > best.n) best = { x: a.x, z: a.z, n }; } best.from = Math.atan2(w.wrap(best.x - s.x), w.wrap(best.z - s.z)); return best; });
  // band 1: a ruin with columns and lintels (the sand flat's gate arch: two columns and a lintel), the temple outside and in, the Mason's ground
  await fresh(0);
  { const g = await ev(page, () => window.__game.world.quiet.places[0].gate); const d = 11, x = g.x + Math.sin(g.yaw) * 0 + Math.sin(g.yaw + Math.PI / 2) * 0, yawIn = g.yaw + Math.PI;
    const fx = g.x - Math.sin(yawIn) * d, fz = g.z - Math.cos(yawIn) * d; void x; await view({ x: fx, y: (await H(fx, fz)) + 2.2, z: fz, yaw: yawIn, pitch: 0.12, zoom: 1.15, turn: 0.35 }); await pair('b1-arch'); }
  { const R = await ruin(); const fx = R.x - Math.sin(R.from) * 9, fz = R.z - Math.cos(R.from) * 9; await view({ x: fx, y: (await H(fx, fz)) + 2.5, z: fz, yaw: R.from, pitch: 0.2, zoom: 1.1 }); await pair('b1-ruin'); }
  const L = await ev(page, () => { const l = window.__game.world.landmark, w = window.__game.world, s = w.spawn; return { x: l.x, y: l.y, z: l.z, breach: l.breach, floorY: l.floorY, from: Math.atan2(w.wrap(l.x - s.x), w.wrap(l.z - s.z)) }; });
  { const d = 26, fx = L.x - Math.sin(L.from) * d, fz = L.z - Math.cos(L.from) * d; await view({ x: fx, y: (await H(fx, fz)) + 3, z: fz, yaw: L.from, pitch: 0.14, zoom: 1.25 }); await pair('b1-temple'); }
  { const b = L.breach; await view({ x: L.x - b.nx * 4, y: L.floorY + 4.5, z: L.z - b.nz * 4, yaw: Math.atan2(b.nx, b.nz), turn: 0.3, pitch: -0.1, zoom: 1.4 }); await pair('b1-temple-inside'); }
  { const m = await ev(page, () => { const p = window.__game.guard.debug.plan; return { x: p.x, z: p.z, face: p.face }; }); const d = 13, fx = m.x + Math.sin(m.face) * d, fz = m.z + Math.cos(m.face) * d;
    await view({ x: fx, y: (await H(fx, fz)) + 3, z: fz, yaw: m.face + Math.PI, pitch: 0.3, zoom: 1.2 }); await pair('b1-mason'); }
  // a column's foot close, with a disc and a shell lying by it (a disc that lies there, and a shell put down beside it)
  { const c = await ev(page, () => { const g = window.__game, w = g.world, D = g.discs.debug; for (const s of w.discSpots.filter((q) => q.k === 'column')) { const near = D.near(s.x, s.z, 1.6).filter((l) => l.mode === 'lie'); if (near.length) { const l = near[0], a = Math.atan2(l.x - s.x, l.z - s.z); g.field.drop(s.x + Math.sin(a + 0.9) * 1.25, s.z + Math.cos(a + 0.9) * 1.25, 'coil', 0.6); g.sim(2, window.T.none()); return { x: s.x, z: s.z, a }; } } return null; });
    if (c) { const fx = c.x + Math.sin(c.a + 2.2) * 3.2, fz = c.z + Math.cos(c.a + 2.2) * 3.2; await view({ x: fx, y: (await H(fx, fz)) + 1.6, z: fz, yaw: Math.atan2(c.x - fx, c.z - fz) + 1.2, pitch: 0.95, zoom: 0.5, turn: -1.2 }); await pair('b1-foot'); } else console.log('no disc lies by a column in this world'); }
  // band 2: the coiled ancestor's plinth
  await fresh(1);
  { const l = await ev(page, () => { const l = window.__game.world.landmark, w = window.__game.world, s = w.spawn; return { x: l.x, z: l.z, from: Math.atan2(w.wrap(l.x - s.x), w.wrap(l.z - s.z)) }; }); const d = 13, fx = l.x - Math.sin(l.from) * d, fz = l.z - Math.cos(l.from) * d; await view({ x: fx, y: (await H(fx, fz)) + 2, z: fz, yaw: l.from, pitch: 0.05, zoom: 1.1, turn: 0.25 }); await pair('b2-plinth'); }
  // band 3: the Keeper's basin, before and after a column is broken
  await fresh(2);
  { const b = await ev(page, () => { const g = window.__game, B = g.basin, c = B.columns[0]; return { x: B.plan.x, z: B.plan.z, cx: c.x, cz: c.z }; });
    const a = Math.atan2(b.cx - b.x, b.cz - b.z) + 0.5, fx = b.cx + Math.sin(a) * 6, fz = b.cz + Math.cos(a) * 6, yaw = Math.atan2(b.cx - fx, b.cz - fz);
    const v = { x: fx, y: (await H(fx, fz)) + 4, z: fz, yaw, turn: 0.35, pitch: 0.42, zoom: 1.0 }; await view(v); await pair('b3-basin');
    await ev(page, (b) => { const g = window.__game, B = g.basin; B.smash(B.columns[0], { x: b.x, z: b.z }); g.sim(2.5, window.T.none()); }, b); await view(v); await pair('b3-basin-broken'); }
  // band 4: the spiral colonnade's corridor
  await fresh(3);
  { const m = await ev(page, () => { const l = window.__game.world.landmark; return [0.3, 0.6].map((u) => l.mid(u)); }); const [a, b] = m; await view({ x: a.x, y: (await H(a.x, a.z)) + 2.2, z: a.z, yaw: Math.atan2(b.x - a.x, b.z - a.z), pitch: 0.12, zoom: 1.1 }); await pair('b4-corridor'); }
  // band 5: a ruin
  await fresh(4);
  { const R = await ruin(); const fx = R.x - Math.sin(R.from) * 9, fz = R.z - Math.cos(R.from) * 9; await view({ x: fx, y: (await H(fx, fz)) + 2.5, z: fz, yaw: R.from, pitch: 0.2, zoom: 1.1 }); await pair('b5-ruin'); }
  check('no console error while shooting', errors.length === 0, errors.slice(0, 3).join(' | '));
  await page.close();
}

console.log(failures ? `${failures} FAILED` : 'ALL PASS');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
