// The discs on the Mason's stone (slablook.js; bribe.js): the Workbench's `Slab discs: mosaic / ghost / engraved / as before`.
//   node tools/slab_check.mjs [checks] [sheet] [verify]     (under the lock, CHROME=/usr/bin/google-chrome)
// checks: each look draws (and only its own meshes), nothing of mosaic or engraved stands above the slate, the ghost hovers and never goes under
//   its least opacity and is steady under reduced motion, filled and empty places told apart by measured colour in each look (and as before), the
//   stone's offer, refusal (the empty rings blink) and payment still work in every look with a scripted fish, the paid discs are real coins until the
//   Mason takes them, the switch is live and kept over a reload, the analytics' set.slab.
// verify: the board's coins against a loose disc on the bed (model, size, material, glint) printed. sheet: /home/claude/slab-sheet.jpg (labelled).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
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
const modes = process.argv.slice(2); const want = (m) => (!modes.length && m === 'checks') || modes.includes(m);
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const ctx = await browser.newContext({ viewport: { width: 960, height: 648 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/toNonIndexed|GPU stall|GL Driver|AudioContext|Failed to load/.test(m.text())) { errors.push(m.text()); console.log('[error]', m.text().slice(0, 300)); } });
await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
const boot = async () => {
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await page.addStyleTag({ content: '#stage > :not(canvas):not(#toast) { display: none !important; }' + (modes.includes('sheet') ? ' #toast { display: none !important; }' : '') });
  await page.evaluate(async () => { window.__hold = true; const g = window.__game, { slabLook } = await import('/game/slablook.js'), THREE = g.THREE;
    const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
    window.V = { none, slabLook, THREE,
      fresh(discs = 12, segs = 16, seed = 4242) { g.startRun(seed); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
        for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        for (const h of g.foes.hooks || []) h.y0 += 500;
        g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, none); return window.__bribe; },
      b: () => window.__bribe, stone() { return window.__bribe.debug.at(); },
      outside(d = 12, side = 0) { const b = window.__bribe, P = b.plan, a = P.yaw + Math.PI + side, s = V.stone(), x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2.2, z), P.yaw - side); g.snap(); },
      to(x, z, close = 0.6, most = 20) { for (let t = 0; t < most; t += 1 / 30) { const h = g.rig.snout, dx = x - h.x, dz = z - h.z, d = Math.hypot(dx, dz); if (d < close) break; g.sim(1 / 30, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); } const verb = g.interactOffer()?.verb || null; g.interact(); return verb; },
      // the owner's view: the plate camera over the stone, from inland (the side a fish comes from), about as high as his screenshot
      plate(back = 7.5, up = 10.5, side = 0.25, at = null) { const P = window.__bribe.plan, s = at || V.stone(), a = P.yaw + Math.PI + side, y = window.__bribe.debug.top();
        g.camera.position.set(s.x + Math.sin(a) * back, y + up, s.z + Math.cos(a) * back); g.camera.lookAt(s.x, y, s.z); g.camera.updateMatrixWorld(true); },
      // the adventure camera, close: behind and over a fish 4 m from the stone, looking at it
      close() { const P = window.__bribe.plan, s = V.stone(), a = P.yaw + Math.PI, y = window.__bribe.debug.top(); g.camera.position.set(s.x + Math.sin(a) * 6.2, y + 2.0, s.z + Math.cos(a) * 6.2); g.camera.lookAt(s.x, y + 0.2, s.z); g.camera.updateMatrixWorld(true); },
      // real discs lying on the bed beside the stone, toward the camera's side, for comparison
      lay(kinds = ['copper', 'copper', 'pearl', 'copper', 'coral', 'copper']) { const P = window.__bribe.plan, s = V.stone(), R = window.__bribe.debug.R, a = P.yaw + Math.PI + 0.25, lo = g.discs.debug.loose;
        for (let i = lo.length - 1; i >= 0; i--) if (lo[i].slabTest) lo.splice(i, 1);
        kinds.forEach((kind, i) => { const t = a - 0.35 + (i - 2.5) * 0.09, d = R + 0.55 + (i % 2) * 0.3, x = s.x + Math.sin(t) * d, z = s.z + Math.cos(t) * d;
          lo.push({ kind, x, y: g.world.drawn(x, z) + 0.012, z, vx: 0, vy: 0, vz: 0, yaw: i * 0.7, tip: 0, spin: 0, mode: 'lie', t: 0, wait: 0, settle: 'lie', life: Infinity, seed: 0.1 + i * 0.13, placed: true, slabTest: true }); }); },
      // each place on the screen: its middle in px and its radius in px; filled or not
      places() { const b = window.__bribe, bd = b.debug.board, st = bd.state, stand = b.debug.stand, cam = g.camera, W = innerWidth, H = innerHeight, out = []; b.root.updateWorldMatrix(true, true);
        const lift = V.slabLook.look === 'ghost' ? 0.1 : 0; // (the ghost is measured where it hovers)
        const topY = b.debug.top(); for (let i = 0; i < st.price; i++) { const [x, z] = bd.slotAt(i), p = stand.localToWorld(new THREE.Vector3(x, 0, z)); p.y = topY + lift; const e = p.clone(); e.x += bd.size * 2;
          const q = p.clone().project(cam), r = e.project(cam); out.push({ i, x: (q.x + 1) / 2 * W, y: (1 - q.y) / 2 * H, r: Math.hypot((r.x - q.x) / 2 * W, (r.y - q.y) / 2 * H), filled: i < st.have }); } return out; },
      // the highest corner of each drawn place-mesh over the slate's face (m), and the lowest (for the ghost)
      heights() { const b = window.__bribe, pat = b.debug.pattern, top = b.debug.top(), out = {}; const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
        const meshes = { ...pat.meshes, coins: b.debug.board.discs }; b.root.updateWorldMatrix(true, true);
        for (const [k, m] of Object.entries(meshes)) { if (!m.visible || !m.count) continue; m.updateMatrixWorld(true); const pos = m.geometry.attributes.position; let hi = -1e9, lo = 1e9;
          for (let i = 0; i < m.count; i++) { m.getMatrixAt(i, m4); m4.premultiply(m.matrixWorld); for (let j = 0; j < pos.count; j++) { v.fromBufferAttribute(pos, j).applyMatrix4(m4); hi = Math.max(hi, v.y - top); lo = Math.min(lo, v.y - top); } }
          out[k] = { hi: +hi.toFixed(4), lo: +lo.toFixed(4), n: m.count }; } return out; },
      look(l) { V.slabLook.set(l); g.sim(1 / 30, none); },
    }; });
};
await boot();
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const ev = (fn, a) => page.evaluate(fn, a);
// mean colours of each place's disc on the screen, from a screenshot decoded in the page
async function placeColours() {
  await frame(); const places = await ev(() => window.V.places()); const shot = (await page.screenshot()).toString('base64');
  return ev(async ({ shot, places }) => { const img = new Image(); img.src = 'data:image/png;base64,' + shot; await img.decode(); const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x2 = c.getContext('2d'); x2.drawImage(img, 0, 0);
    const k = img.width / innerWidth, d = x2.getImageData(0, 0, c.width, c.height).data;
    return places.map((p) => { let r = 0, g = 0, b = 0, n = 0; const R = p.r * 0.95 * k; for (let y = Math.floor(p.y * k - R); y <= p.y * k + R; y++) for (let x = Math.floor(p.x * k - R); x <= p.x * k + R; x++) { if ((x - p.x * k) ** 2 + (y - p.y * k) ** 2 > R * R) continue; const o = (y * c.width + x) * 4; r += d[o]; g += d[o + 1]; b += d[o + 2]; n++; }
      return { filled: p.filled, c: [r / n, g / n, b / n], r: +p.r.toFixed(1) }; }); }, { shot, places });
}
const sep = (cols) => { const mean = (l) => [0, 1, 2].map((j) => l.reduce((a, c) => a + c.c[j], 0) / l.length), F = cols.filter((c) => c.filled), E = cols.filter((c) => !c.filled), mf = mean(F), me = mean(E), dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  const right = cols.filter((c) => (dist(c.c, mf) < dist(c.c, me)) === c.filled).length; const lum = (c) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return { dist: +dist(mf, me).toFixed(1), dLum: +(lum(mf) - lum(me)).toFixed(1), right: `${right}/${cols.length}`, all: right === cols.length, px: cols[0]?.r }; };

const def0 = await ev(() => ({ stored: localStorage.getItem('oarfish.slablook'), look: window.V.slabLook.look }));
if (want('verify')) {
  const s = await ev(() => { const g = window.__game, V = window.V; V.fresh(12); V.look('before'); const b = V.b(), bd = b.debug.board, D = g.DISCS || null, coin = bd.discs, loose = g.discs.debug.looseMesh;
    const m4 = new V.THREE.Matrix4(), p = new V.THREE.Vector3(), q = new V.THREE.Quaternion(), sc = new V.THREE.Vector3(); coin.getMatrixAt(0, m4); m4.decompose(p, q, sc); const standScale = b.debug.stand.scale.x;
    return { sameMaterial: coin.material === loose.material, sameModel: coin.geometry.attributes.position.count === loose.geometry.attributes.position.count, boardRadius: +(sc.x * standScale).toFixed(3), looseRadius: 0.095, glint: Array.from(coin.geometry.attributes.aLook.array.slice(0, 4)), castShadow: coin.castShadow, raised: V.heights().coins }; });
  console.log('VERIFY', JSON.stringify(s));
}

if (want('checks')) {
  // 1. each look draws its own meshes, the number of filled places, and nothing else; mosaic is what a new visitor gets
  const def = def0;
  check('a new visitor gets the mosaic look', def.stored === null && def.look === 'mosaic', JSON.stringify(def));
  const draws = {};
  for (const look of ['mosaic', 'ghost', 'engraved', 'before']) draws[look] = await ev((look) => { const V = window.V; V.fresh(12); V.look(look); V.outside(12); window.__game.sim(0.5, V.none); const b = V.b(), M = b.debug.pattern.meshes;
    return { shown: Object.entries(M).filter(([, m]) => m.visible && m.count).map(([k, m]) => `${k}:${m.count}`).join(' '), coins: b.debug.board.discs.visible ? b.debug.board.discs.count : 0, rings: b.debug.board.rings.visible ? b.debug.board.rings.count : 0, heights: V.heights() }; }, look);
  check('each look draws the filled places in its own way (12 of 40 filled) and the 28 empty places as the same pale rings as before',
    draws.mosaic.shown === 'fill:12 rim:12' && draws.mosaic.coins === 0 && draws.ghost.shown === 'ghost:12' && draws.ghost.coins === 0 && /^line:12 lip:12 pips:\d+$/.test(draws.engraved.shown) && draws.engraved.coins === 0 && draws.before.shown === '' && draws.before.coins === 12
    && Object.values(draws).every((d) => d.rings === 28), JSON.stringify(Object.fromEntries(Object.entries(draws).map(([k, d]) => [k, { shown: d.shown, coins: d.coins, rings: d.rings }]))));
  // 2. flush: nothing of mosaic or engraved more than 6 mm over the slate's face (the coins stood 3 to 4 cm); the ghost a hand's width up
  const H = Object.fromEntries(Object.entries(draws).map(([k, d]) => [k, d.heights]));
  const flat = (h) => Object.values(h).every((x) => x.hi <= 0.006 && x.lo >= -0.001);
  check('mosaic and engraved lie flush with the slate (no corner over 6 mm above its face, none below it); the coins as before stood higher; the ghost hovers 8 to 12 cm up',
    flat(H.mosaic) && flat(H.engraved) && H.before.coins.hi > 0.02 && H.ghost.ghost.lo >= 0.08 && H.ghost.ghost.hi <= 0.12, JSON.stringify(H));
  // 3. the ghost's fade: never under its least, out of step, no flicker; steady under reduced motion
  const fade = await ev(() => { const V = window.V; V.fresh(12); V.look('ghost'); const P = V.b().debug.pattern, S = []; let lo = 1, hi = 0, jump = 0; for (let i = 0; i < 12; i++) { let last = P.fade(i, 0); for (let t = 0; t <= 12; t += 1 / 30) { const f = P.fade(i, t); lo = Math.min(lo, f); hi = Math.max(hi, f); jump = Math.max(jump, Math.abs(f - last)); last = f; } S.push(+P.fade(i, 5).toFixed(2)); }
    return { lo: +lo.toFixed(3), hi: +hi.toFixed(3), jump: +jump.toFixed(4), at5: S, spread: +(Math.max(...S) - Math.min(...S)).toFixed(2), calm: P.calm }; });
  check('ghost: each place fades between 0.32 and 0.72 (never gone), no faster than a smooth 3 to 5 s cycle (no step over 0.03 a frame), its neighbours out of step', fade.lo >= 0.32 && fade.hi <= 0.72 && fade.jump < 0.03 && fade.spread > 0.2 && !fade.calm, JSON.stringify(fade));
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const calm = await ev(() => { const V = window.V, g = window.__game; V.look('ghost'); g.sim(0.2, V.none); const P = V.b().debug.pattern; const s = new Set(); for (let i = 0; i < 12; i++) for (let t = 0; t < 8; t += 0.5) s.add(P.fade(i, t).toFixed(3)); return { calm: P.calm, values: [...s] }; });
  await page.emulateMedia({ reducedMotion: 'no-preference' });
  check('ghost under reduced motion: steady and pale (one opacity for every place at every moment)', calm.calm && calm.values.length === 1 && +calm.values[0] >= 0.32, JSON.stringify(calm));
  // 4. filled told from empty by the colour measured on the screen, in each look, from the plate camera at the owner's height and from close by
  const tell = {};
  for (const look of ['mosaic', 'ghost', 'engraved', 'before']) for (const view of ['plate', 'close']) {
    await ev(({ look, view }) => { const V = window.V, g = window.__game; V.fresh(14); V.look(look); V.outside(18, 1.2); g.sim(0.4, V.none); V.look(look); if (view === 'plate') V.plate(); else V.close(); }, { look, view });
    tell[`${look}/${view}`] = sep(await placeColours()); if (process.env.SAVE) await page.screenshot({ path: `/tmp/slab-measure-${look}-${view}.png` }); }
  check('filled and empty places are told apart by colour on the screen in every look and both views (at least 38 of 40 places nearer their own group\'s mean colour, the odd one hidden by a post or the fish; the means at least 15 apart in RGB)',
    Object.values(tell).every((t) => +t.right.split('/')[0] >= 38 && t.dist >= 15), JSON.stringify(tell));
  // 5. the stone still works in every look: the offer, a refusal (the empty rings blink), a payment; paid, the discs are real coins until he takes them up
  const play = {};
  for (const look of ['mosaic', 'ghost', 'engraved', 'before']) play[look] = await ev((look) => { const V = window.V, g = window.__game; V.slabLook.set(look); const b = V.fresh(12); V.outside(14); g.sim(0.5, V.none); const s = V.stone();
    const verb = V.to(s.x, s.z); let n = 0, blink = 0; while (!b.state.refused && n++ < 200) g.sim(1 / 30, V.none); g.sim(0.1, V.none); blink = b.debug.board.state.blink;
    const refused = b.state.refused, discs0 = g.discs.count; g.discs.give(34); g.sim(3, V.none); // past the refusal's wait
    const can = b.debug.board.state.can, glow = { rim: b.debug.pattern.meshes.rim.material.emissiveIntensity, lip: b.debug.pattern.meshes.lip.material.emissiveIntensity };
    const verb2 = V.to(s.x, s.z); n = 0; while (!b.state.paid && n++ < 300) g.sim(1 / 30, V.none); g.sim(1.6, V.none);
    const paidShow = { coins: b.debug.board.discs.visible ? b.debug.board.discs.count : 0, mine: Object.values(b.debug.pattern.meshes).some((m) => m.visible), real: b.debug.pattern.state.real };
    let took = null, t = 0; for (; t < 40 && !b.state.taken; t += 0.1) { g.sim(0.1, V.none); if (took === null && g.guard.state.state === 'take') took = +t.toFixed(1); }
    const after = { shown: b.debug.board.state.shown, coins: b.debug.board.discs.visible, mine: Object.values(b.debug.pattern.meshes).some((m) => m.visible) };
    return { verb, refused, blink: +blink.toFixed(2), discs0, can, glow, verb2, paid: b.state.paid, left: g.discs.count, bribed: g.guard.bribed, paidShow, takeAt: took, takenAt: +t.toFixed(1), after }; }, look);
  check('in every look the stone still offers “bribe the Mason”, refuses 12 discs with the empty rings blinking, takes exactly 40 of 46, and the rift opens',
    Object.values(play).every((p) => p.verb === 'bribe the Mason' && p.refused === 1 && p.blink > 0 && p.discs0 === 12 && p.verb2 === 'bribe the Mason' && p.paid === 40 && p.left === 6 && p.bribed), JSON.stringify(play));
  check('carrying the price, the places breathe in each look (the inlay\'s rim and the engraving\'s lip light up as the coins did)', play.mosaic.can && play.mosaic.glow.rim > 0 && play.engraved.glow.lip > 0, JSON.stringify({ m: play.mosaic.glow, e: play.engraved.glow }));
  check('paid, the 40 discs on the stone are real coins in every look until the Mason takes them up; then nothing is left on it',
    Object.values(play).every((p) => p.paidShow.coins === 40 && !p.paidShow.mine && p.paidShow.real && !p.after.shown && !p.after.coins && !p.after.mine), JSON.stringify(Object.fromEntries(Object.entries(play).map(([k, p]) => [k, { paid: p.paidShow, takeAt: p.takeAt, takenAt: p.takenAt, after: p.after }]))));
  // 6. the Workbench's switch: live (the next frame draws the new look), its words, kept over a reload; analytics' set.slab
  const sw = await ev(() => { const V = window.V, g = window.__game; V.slabLook.set('mosaic'); V.fresh(12); const btn = document.getElementById('dev-slab'), out = [btn.textContent];
    for (let i = 0; i < 4; i++) { btn.click(); g.sim(1 / 30, V.none); out.push(`${btn.textContent}|${V.b().debug.pattern.state.look}|${JSON.parse(localStorage.getItem('oarfish.slablook'))}`); }
    btn.click(); btn.click(); g.sim(1 / 30, V.none); const dive = g.analytics?.debug?.dive; return { out, group: btn.closest('[data-group]')?.dataset?.group || btn.parentElement?.id || null, now: V.slabLook.look, set: dive?.set?.slab ?? null }; });
  await boot();
  const kept = await ev(() => ({ look: window.V.slabLook.look, text: document.getElementById('dev-slab').textContent }));
  check('the Workbench\'s “Slab discs” goes mosaic, ghost, engraved, as before and round, live (the stone draws the new look the next frame), and is kept over a reload',
    sw.out.join() === 'Slab discs: mosaic,Slab discs: ghost|ghost|ghost,Slab discs: engraved|engraved|engraved,Slab discs: as before|before|before,Slab discs: mosaic|mosaic|mosaic' && kept.look === 'engraved' && kept.text === 'Slab discs: engraved', JSON.stringify({ sw, kept }));
  console.log('analytics set.slab (the dive being recorded, if any):', JSON.stringify(sw.set));
  check('no page error', !errors.length, errors.slice(0, 3).join(' | '));
}

if (want('sheet')) {
  const OUT = path.resolve(ROOT, 'out/shots'); fs.mkdirSync(OUT, { recursive: true }); const files = [];
  const shoot = async (name, setup, arg) => { const r = await ev(setup, arg); if (r !== undefined) console.log(name, 'returned', r); await frame(); await frame(); const f = path.join(OUT, `${name}.png`); await page.screenshot({ path: f }); files.push(f); console.log(f); };
  const looks = ['mosaic', 'ghost', 'engraved', 'before'];
  // row 1: the owner's view (the plate camera at his screenshot's height), real discs lying on the bed beside the stone
  for (const look of looks) await shoot(`1 owner view, plate camera - ${look}, real discs on the bed at lower left`, (look) => { const V = window.V, g = window.__game; V.slabLook.set(look); V.fresh(22); V.outside(9, 0.9); g.sim(0.6, V.none); V.lay(); g.sim(0.05, V.none); V.plate(); return g.discs.debug.loose.filter((l) => l.slabTest).length; }, look);
  // row 2: the adventure camera close
  for (const look of looks) await shoot(`2 adventure camera close - ${look}`, (look) => { const V = window.V, g = window.__game; V.slabLook.set(look); V.fresh(22); V.outside(14, 1.3); g.sim(0.6, V.none); V.lay(); g.sim(0.05, V.none); V.close(); }, look);
  // row 3: the price carried (breathing), and the water light on
  await ev(() => document.getElementById('dev-wlight').click());
  for (const look of looks) await shoot(`3 water light on, 40 carried - ${look}`, (look) => { const V = window.V, g = window.__game; V.slabLook.set(look); V.fresh(44); V.outside(9, 0.9); g.sim(0.6, V.none); V.lay(); g.sim(0.05, V.none); V.plate(6, 8); }, look);
  await ev(() => document.getElementById('dev-wlight').click());
  // row 4: a dark band (the 4th): the Workbench's spare Mason and his stone there
  for (const look of looks) await shoot(`4 dark band (4th), spare Mason's stone - ${look}`, async (look) => { const V = window.V, g = window.__game; V.slabLook.set(look); if (g.run.floor !== 3) { g.startRun(4242); g.enterFloor(3, false); g.sim(0.2, V.none); g.discs.give(26); }
    if (!g.scene.getObjectByName('masonstone')) document.getElementById('dev-mason-stone').click(); g.run.safe = 1e9; g.sim(0.4, V.none);
    const root = g.scene.getObjectByName('masonstone'), stand = root.children[0], p = new V.THREE.Vector3(); stand.getWorldPosition(p); const y = p.y + 1.28; g.camera.position.set(p.x + 5, y + 8.5, p.z + 4); g.camera.lookAt(p.x, y, p.z); g.camera.updateMatrixWorld(true); }, look);
  const sheet = '/home/claude/slab-sheet.jpg';
  execFileSync('python3', [path.join(ROOT, 'tools/sheet.py'), sheet, '4', '640', ...files]); console.log('sheet', sheet);
}
console.log(failures ? `\n${failures} FAIL` : '\nall passed');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
