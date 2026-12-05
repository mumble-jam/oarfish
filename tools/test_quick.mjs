// The quick check set: one browser run of about two to three minutes that proves the game still works end to end, for builders to run
// (under the lock) while they build, instead of the seven full suites. It is not a replacement for them: they run once at the end of a queue
// and before anything goes live (CLAUDE.md, "How to work"). Every check here is one the full suites already make, cut down to its plainest
// form, and nothing here leans on real time, the clipboard or the idle show's dice.
//   node tools/test_quick.mjs            (CHROME=/usr/bin/google-chrome in this sandbox; under the lock, as every browser run)
// What it covers: the page boots with no console error; the front page wakes and F goes full screen and back; Dive dives; a dive starts on each of
// the five bands; the pause menu's Settings and Keys chapters open; a bite and a shed; a shell picked up; the gauge draws; the interact chip at the
// crabs' stall, the octopus's den and the Mason's stone (the first band's keeper since the swap of 29 Nov), and a real R at the stall buys; the rift opens and the fish goes down a band; the
// Workbench's "Bring a Humboldt pack" and "Put a black swallower on my tail" do what they say; the end screen shows and gives the mouse back;
// on the 2nd band a current carries the fish and the Workbench switch off stops it; the octopus's label at a dish (one at a time) and every shell's words at once (all at once); the puffer's favour takes one bite.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { batch2Helpers } from './batch2_checks.mjs';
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
const t0 = Date.now();
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const errors = []; // every page error and console error (the suites' own noise filter), checked at boot and at the end
const ctx = await browser.newContext({ viewport: { width: 1440, height: 820 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { errors.push(`[error] ${m.text().slice(0, 300)}`); console.log('[error]', m.text().slice(0, 300)); } });
await page.addInitScript(() => { window.__noNursery = true; });
if (process.env.OARFISH_WORLD) await page.addInitScript((m) => { window.__world = m; }, process.env.OARFISH_WORLD); // (freeze: OARFISH_WORLD=frozen runs the set on the frozen world, world/frozen.js; a driven page is otherwise on the generated world of the seed it asks for)
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // the plate camera, as every suite asks for
const ev = (fn, arg) => page.evaluate(fn, arg);

// ---- 1. boot, with the front page forced on (?title=1, as test_title.mjs): the page and the game behind it, no error
await page.goto(url + '?title=1', { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__front?.ready === true', null, { timeout: 120000 });
await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
await sleep(400);
{ const s = await ev(() => ({ shown: !document.getElementById('front').hidden, state: window.__front.state, holds: window.__front.holds, run: window.__game.run.state }));
  check('the page boots: the front page shows and holds a dive made ready behind it, with no console error', s.shown && s.holds && s.run === 'play' && !errors.length, JSON.stringify({ ...s, errors })); }

// ---- 2. the front page: a key wakes it (Dive chosen); F goes full screen and F again leaves; Dive dives
await page.keyboard.press('KeyQ'); await sleep(1500);
{ const st = () => ev(() => ({ fs: !!document.fullscreenElement, cur: window.__front.cur, state: window.__front.state }));
  const a = await st(); await page.keyboard.press('KeyF'); await sleep(500); const b = await st(); await page.keyboard.press('KeyF'); await sleep(500); const c = await st();
  check('the front page wakes on a key with Dive chosen; F goes full screen and F again leaves it, the menu as it was', a.cur === 'dive' && a.state === 'menu' && !a.fs && b.fs && !c.fs && b.cur === 'dive' && c.cur === 'dive', JSON.stringify({ a, b, c })); }
await page.keyboard.press('Enter');
await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 15000 }).catch(() => {});
await sleep(800);
{ const s = await ev(() => ({ state: window.__front.state, hidden: document.getElementById('front').hidden, play: window.__game.run.state, paused: window.__game.paused }));
  check('Enter on Dive dives: the page is gone and the dive runs', s.state === 'gone' && s.hidden && s.play === 'play' && !s.paused, JSON.stringify(s)); }

// from here the dive is stepped by the checks, not by real time (as in every suite)
await ev(() => { window.__hold = true; const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }, idle(s) { g.sim(s, none()); },
    // a fresh dive with nothing to hunt it: the biters and anglers gone, the hooks lifted out of the way (by y0: a hook's place is worked out from it every step)
    calm(seed = 4242, segs = 14) { g.startRun(seed); g.run.hush = 0; g.run.segs = segs; g.run.longest = segs; g.run.debt.whole = segs; g.buildFish(segs);
      for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
    // the head put at (x, z), facing yaw
    headAt(x, z, yaw) { this.put(x, g.world.height(x, z) + 1.6, z, yaw); g.sim(0.05, none()); const h = g.rig.snout; this.put(g.rig.pos.x + x - h.x, g.rig.pos.y, g.rig.pos.z + z - h.z, yaw); g.sim(0.1, none()); },
    chip() { const el = document.getElementById('prompt'); return el.classList.contains('on') ? el.textContent : ''; },
  }; });

// ---- 3. a dive starts on each of the five bands, and runs a few seconds with everything live
{ const s = await ev(() => { const g = window.__game, T = window.T, out = []; g.startRun(4242); g.run.safe = 1e9;
    for (let f = 0; f < 5; f++) { if (f) g.enterFloor(f, false); T.idle(3); out.push({ f, floor: g.run.floor, state: g.run.state, name: g.world.floor.name, guard: !!g.guard }); } return out; });
  check('a dive starts on each of the five bands and runs there', s.length === 5 && s.every((b) => b.floor === b.f && b.state === 'play' && !!b.name), JSON.stringify(s)); }

// ---- 4. the pause menu: the Settings and the Keys chapters open on the right page
{ await ev(() => { const g = window.__game; g.startRun(4242); g.setPaused(true); }); await sleep(300);
  const look = () => ev(() => { const p = document.getElementById('pause'), shown = [...p.querySelectorAll('.ch')].filter((c) => c.offsetParent).map((c) => c.dataset.ch); return { on: p.classList.contains('on'), ch: p.dataset.ch, shown, keys: document.getElementById('pause-keys')?.textContent.length || 0, grid: document.getElementById('bind-grid')?.textContent.length || 0 }; });
  const a = await look(); await page.click('#ch-settings'); await sleep(250); const b = await look(); await page.click('#btn-binds'); await sleep(250); const c = await look();
  await ev(() => window.__game.setPaused(false));
  check('the pause menu opens, and its Settings and Keys chapters open on the right page', a.on && b.ch === 'settings' && b.shown.includes('settings') && c.ch === 'keys' && c.shown.includes('keys') && c.grid > 40, JSON.stringify({ a, b, c })); }
// (small4) the Settings switch "Keep the oarfish straight": in the Settings chapter, off as shipped
{ const s = await ev(() => { window.__game.setPaused(true); window.__leaf?.show?.('settings'); const sb = document.getElementById('f-straight'), r = { on: sb?.checked, feel: window.__game.feel.straight, inSettings: !!sb?.closest('.ch[data-ch="settings"]'), seen: !!sb?.closest('label')?.offsetParent, name: sb?.closest('label')?.querySelector('.nm')?.textContent }; window.__game.setPaused(false); return r; });
  check('Settings holds "Keep the oarfish straight", off as shipped', s.inSettings && s.seen && s.on === false && s.feel === false && s.name === 'Keep the oarfish straight', JSON.stringify(s)); }

// ---- 5. one bite and one shed
{ const s = await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 14); g.run.safe = 0; T.idle(0.2); const before = g.run.segs;
    g.bite(2, g.rig.spine.length, null, 'biter'); T.idle(0.3); const bitten = g.run.segs; g.run.safe = 0; g.shed(); T.idle(0.3);
    return { before, bitten, n: g.feel.shed, shed: g.run.segs, decoys: g.foes.pieces.filter((p) => p.kind === 'decoy').length, boost: g.rig.boost > 0, state: g.run.state }; });
  check('a bite at the tail takes its segments, and a shed costs what the Settings dial "Shed" says (one as shipped) and leaves a decoy, the fish dashing off', s.n === 1 && s.bitten === s.before - 2 && s.shed === s.bitten - s.n && s.decoys === 1 && s.boost && s.state === 'play', JSON.stringify(s)); }

// ---- 6. a shell picked up, and the gauge drawing it
{ const s = await ev(() => { const g = window.__game, T = window.T; T.calm(21, 10); g.dropShells(); g.run.safe = 1e9; T.idle(0.4); const it = g.field.items.filter((x) => !x.kelp)[0];
    T.put(it.x, it.y + 0.4, it.z, 0); T.idle(0.3); const bar = document.querySelector('#scale-bar svg');
    const ticks = bar ? [...bar.querySelectorAll('path')].filter((p) => /^M[\d.]+ \d+(\.\d+)?V\d+$/.test(p.getAttribute('d')) && !p.classList.contains('next')).length : 0;
    return { taken: it.taken, worn: g.run.shells.map((x) => `${x.type}@${x.seg}`), segs: g.run.segs, ticks, signs: document.querySelectorAll('#scale-shells i.shell').length, sockets: document.querySelectorAll('#scale-shells i.socket').length, text: document.getElementById('scale').textContent.trim() }; });
  check('the head takes a shell lying in the band onto the body', s.taken && s.worn.length === 1, JSON.stringify(s));
  check('the gauge draws: a tick a segment, the shell\'s sign over its cell, sockets over the free ones, the length in metres', s.ticks === s.segs + 1 && s.signs === 1 && s.sockets >= 2 && /\d+\.\d m/.test(s.text), JSON.stringify(s)); }

// ---- 7. the interact chip at the crabs' stall, the octopus's den and the Mason's stone; a real R at the stall buys
{ await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 16); g.run.safe = 1e9; g.discs.give(100); T.idle(0.3); const tb = window.__sand.debug.table, yaw = 0.4;
    T.headAt(tb.x - Math.sin(yaw) * (tb.size + 1), tb.z - Math.cos(yaw) * (tb.size + 1), yaw); });
  const stall = await ev(() => ({ chip: window.T.chip(), discs: window.__game.discs.count }));
  await page.keyboard.press('KeyR'); await ev(() => window.__game.sim(0.05, window.T.none()));
  stall.after = await ev(() => ({ busy: !!window.__sand.state.market.busy, discs: window.__game.discs.count }));
  check('at the hermit crabs\' stall the chip reads "R buy the shell", and a real R buys it', stall.chip === 'Rbuy the shell' && stall.after.busy && stall.after.discs < stall.discs, JSON.stringify(stall)); }
{ const s = await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 22); g.dropShells(); for (const t of ['horn', 'fan']) g.giveShell(t); g.discs.give(30); g.run.safe = 1e9; T.idle(0.2);
    const G = window.__garden, P = G.plan, o = G.debug.off, x = P.x + o.x + Math.sin(P.facing) * 9, z = P.z + o.z + Math.cos(P.facing) * 9; T.put(x, g.world.height(x, z) + 2, z, P.facing + Math.PI); T.idle(0.5);
    const w0 = G.debug.where('den', 0), w = { x: w0.x + o.x, z: w0.z + o.z };
    for (let t = 0; t < 14; t += 1 / 30) { const h = g.rig.snout, dx = w.x - h.x, dz = w.z - h.z, d = Math.hypot(dx, dz); if (d < 0.5) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); }
    return { verb: g.interactOffer()?.verb || null, chip: T.chip() }; });
  check('at the octopus\'s den the chip reads "R ask him to lay out your shells"', s.verb === 'ask him to lay out your shells' && s.chip === 'R' + s.verb, JSON.stringify(s)); }
{ const s = await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 14); g.run.safe = 0; T.idle(0.2);
    const btn = document.getElementById('dev-keeperstone'); btn.click(); T.idle(0.3); const st = window.__bribe.debug.at();
    for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, dd = Math.hypot(dx, dz); if (dd < 0.6) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 0 }); }
    return { verb: g.interactOffer()?.verb || null, chip: T.chip(), discs: g.discs.count, kind: g.guard.kind, met: !!g.guard.state.near || g.guard.state.state !== 'sit' }; });
  check('at the Mason\'s stone on the first band\'s rift (by the Workbench, with his price) the chip reads "R bribe the Mason", and he has not taken up', s.verb === 'bribe the Mason' && s.chip === 'R' + s.verb && s.discs === 40 && s.kind === 'mason' && !s.met, JSON.stringify(s)); }

// ---- 7b. a closed rift's shoal is there (seal.js), in the band's own copy and in the next one (the owner, 1 Dec: none over the 1st band's rift
// come to from the sand flat: the Mason's root and the seal both moved to the fish's copy, so the seal was drawn a band away). Bands 1 and 2,
// after the dives and bands this page has already been through; what the shoal's fish add to the frame, drawn with them and with none
{ const s = await ev(async () => { const g = window.__game, T = window.T, out = [];
    const shot = () => { g.renderer.render(g.scene, g.camera); const c = g.renderer.domElement, x = document.createElement('canvas'); x.width = c.width; x.height = c.height; const k = x.getContext('2d', { willReadFrequently: true }); k.drawImage(c, 0, 0); return k.getImageData(0, 0, c.width, c.height).data; };
    for (const band of [0, 1]) { T.calm(4242, 14); if (band) g.enterFloor(band, false); g.run.safe = 1e9; T.idle(0.3);
      for (const shift of [0, 1]) { const r = g.world.rift, W = g.world.size, yaw = Math.atan2(r.nx, r.nz), k = -12 + r.mid(0);
        T.put(r.x + r.nx * k + shift * W, r.ledgeY + 4, r.z + r.nz * k, yaw); g.cam.ease = null; g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.5; g.snap(); T.idle(0.3); g.cam.yaw = yaw + Math.PI; g.cam.pitch = 0.5; g.snap();
        const seal = g.guard.seal, f = g.rig.joints[0], at = seal.group.getWorldPosition(new g.THREE.Vector3()), want = W * Math.round((f.x - r.x) / W);
        let shown = true; for (let o = seal.mesh; o; o = o.parent) if (!o.visible) shown = false;
        const a = shot(), n0 = seal.mesh.geometry.instanceCount; seal.mesh.geometry.instanceCount = 0; const b = shot(); seal.mesh.geometry.instanceCount = n0;
        let px = 0; for (let i = 0; i < a.length; i += 4) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 24) px++;
        out.push({ band: band + 1, shift, kind: g.guard.kind, look: seal.look, shut: seal.state.shut, shown, at: Math.round(at.x), want, px }); } }
    return out; });
  check('a closed rift is covered by its shoal, its fish drawn, in the band\'s own copy and in the next one (bands 1 and 2)', s.length === 4 && s.every((b) => b.look === 'shoal' && b.shut && b.shown && Math.abs(b.at - b.want) < 1 && b.px > 1500), JSON.stringify(s)); }

// ---- 7c. the 2nd band's bonus spring (currentsfx.js: its ring of stones, beam and glow) is drawn where the spring is in the copy of the band the
// fish is in (qa10, 1 Dec: laid in the band's own copy only, it was a band away from a fish in the next copy, which tools/copy_probe.mjs found)
{ const s = await ev(() => { const g = window.__game, T = window.T, out = []; T.calm(4242, 14); g.enterFloor(1, false); g.run.safe = 1e9; T.idle(0.3);
    const C = window.__currents?.cur, c = C?.fx?.cache; if (!c) return { none: true, on: window.__currents?.switch?.on };
    for (const [sx, sz] of [[0, 0], [1, 0], [0, 1], [-1, -1]]) { const W = g.world.size; T.put(c.x + 9 + sx * W, g.world.drawn(c.x + 9, c.z) + 3, c.z + sz * W, -Math.PI / 2); T.idle(0.3);
      const f = g.rig.joints[0], beam = c.group.children.find((o) => o.isMesh && o.geometry.type === 'PlaneGeometry'), at = beam.getWorldPosition(new g.THREE.Vector3());
      let shown = true; for (let o = beam; o; o = o.parent) if (!o.visible) shown = false;
      const wx = c.x + W * Math.round((f.x - c.x) / W), wz = c.z + W * Math.round((f.z - c.z) / W); // the spring in the fish's copy
      out.push({ sx, sz, shown, off: +Math.hypot(at.x - wx, at.z - wz).toFixed(2), near: +Math.hypot(at.x - f.x, at.z - f.z).toFixed(1) }); }
    return { out }; });
  check('the 2nd band\'s bonus spring (its stones, beam and glow) is drawn at the spring in the copy of the band the fish is in, home and next copies', !s.none && s.out.every((o) => o.shown && o.off < 0.5 && o.near < 15), JSON.stringify(s)); }

// ---- 8. the rift opens when its keeper falls, and the fish goes down a band
{ const s = await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 14); g.run.safe = 1e9; T.idle(0.3); const w = g.world.goal, r = g.world.rift;
    g.guard.debug.fall(); T.put(w.x, r.y + 3, w.z, 0); T.idle(4.5); const open = g.guard.seal.state.gone;
    T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); T.idle(0.1); const s1 = g.run.state; T.idle(3);
    return { open, s1, floor: g.run.floor, state: g.run.state, name: g.world.floor.name }; });
  check('with the keeper fallen the seal opens, and diving into the rift takes the fish down to the second band', s.open && s.s1 === 'descend' && s.floor === 1 && s.state === 'play', JSON.stringify(s)); }

// ---- 8b. the Workbench's two new hunters: "Bring a Humboldt pack" brings three Humboldt squid ahead of the fish (4th band), and
// "Put a black swallower on my tail" fastens one on the tail tip, which takes a segment at 4 s (5th band); no page error from either
{ const e0 = errors.length;
  const s = await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 14); g.enterFloor(3, false); g.run.hush = 0; g.run.safe = 1e9; T.idle(0.2);
    const n0 = g.foes.biters.length, p0 = g.foes.packs.length; window.__leaf?.show?.('work'); document.getElementById('dev-humboldt').click(); g.sim(0.1, T.none());
    const pk = g.foes.packs[g.foes.packs.length - 1], pack = { added: [g.foes.biters.length - n0, g.foes.packs.length - p0], ids: pk ? pk.members.map((b) => b.actor.id).join() : '', d: pk ? +Math.hypot(pk.home.x - g.rig.snout.x, pk.home.z - g.rig.snout.z).toFixed(1) : 0 };
    T.idle(2); pack.alive = pk ? pk.members.filter((b) => b.alive).length : 0;
    g.enterFloor(4, false); g.run.hush = 0; g.run.segs = 14; g.run.longest = 14; g.run.debt.whole = 14; g.buildFish(14); T.idle(0.1);
    for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
    for (const l of g.foes.leeches) if (l.grade?.look === 'swallower') l.pos.y += 500; // the band's own swallowers out of the way (the brought one is the one measured)
    g.run.safe = 0; const l0 = g.foes.leeches.length; window.__leaf?.show?.('work'); document.getElementById('dev-swallower-tail').click(); g.sim(0.05, T.none());
    const l = g.foes.leeches[l0], before = g.run.segs, sw = { look: l?.grade?.look, state: l?.state, tip: l ? l.joint === g.rig.joints.length - 1 : false };
    T.idle(4.6); sw.lost = before - g.run.segs; g.setPaused(false); return { pack, sw }; });
  check('the Workbench brings a Humboldt pack (three squid ahead of the fish) and puts a black swallower on the tail tip, which takes a segment, with no page error',
    s.pack.added[0] === 3 && s.pack.added[1] === 1 && s.pack.ids === 'humboldt,humboldt,humboldt' && s.pack.d > 10 && s.pack.d < 18 && s.pack.alive === 3
    && s.sw.look === 'swallower' && s.sw.state === 'on' && s.sw.tip && s.sw.lost === 1 && errors.length === e0, JSON.stringify({ ...s, errors: errors.slice(e0) })); }

// ---- 8c. a new visitor gets the drifting motes (RINGLOOK.default since 1 Dec) and they are drawn; the Workbench's ring switch (rings.js) steps
// through its three looks (as today, engraver, motes) back to the motes, each drawn a frame, with no page error;
// and one dash plays one cymbal voice (music.js DASH: choked and on the band's grid)
{ const e0 = errors.length;
  const s = await ev(async () => { const g = window.__game, T = window.T, wait = (ms) => new Promise((r) => setTimeout(r, ms)); T.calm(4242, 10); g.run.safe = 1e9; T.idle(0.2);
    window.__leaf?.show?.('work'); window.__bench?.reveal?.('dev-rings'); const b = document.getElementById('dev-rings'), looks = [g.rings.look];
    const stored = localStorage.getItem('oarfish.rings'); document.getElementById('dev-ringpair').click(); T.idle(0.5); g.ringsFrame(1);
    const first = { look: g.rings.look, stored, drawn: g.rings.debug.motes.visible && g.rings.debug.motes.geometry.instanceCount > 0, text: b.textContent };
    for (let i = 0; i < 3; i++) { b.click(); g.setPaused(false); T.idle(0.1); g.ringsFrame(1); looks.push(g.rings.look); }
    g.music.unlock(); await wait(300); const started = g.music.state.started; g.music.state.fx = {}; g.music.state.dash = null; T.idle(0.7); // (past the dash's cooldown)
    g.sim(1 / 30, { ...T.none(), dashNow: true }); const log = (g.music.state.fx.dash || []).slice(), d = g.music.state.dash;
    return { first, looks, text: b.textContent, started, hits: log.length, merged: log.filter((x) => x.merged).length, voice: !!(d && d.voice), wait: log[0]?.wait }; });
  check('a new visitor gets the drifting motes, drawn; the Workbench\'s ring switch steps through its three looks and back to the motes; one dash plays one cymbal voice; no page error',
    s.first.stored === null && s.first.look === 'motes' && s.first.drawn && s.first.text === 'Rings: drifting motes' && s.looks.join() === 'motes,today,engraver,motes' && s.started && s.hits === 1 && s.merged === 0 && s.voice && s.wait >= 0 && s.wait < 0.4 && errors.length === e0, JSON.stringify({ ...s, errors: errors.slice(e0) })); }

// ---- 9. the end screen shows and gives the mouse back (the adventure camera holds it; a click on the water takes it, if this browser grants it).
// Since the descent (5 Dec) a death is no end: the end card is the ending's (the Sum dealt with), offering New descent
{ await ev(() => { const g = window.__game; g.startRun(4242); g.setMode('look'); g.setPaused(false); window.__hold = false; });
  await page.mouse.move(700, 420); await page.mouse.click(700, 420);
  await page.waitForFunction(() => window.__game.look.locked || window.__game.look.free, null, { timeout: 8000 }).catch(() => {});
  const before = await ev(() => ({ locked: window.__game.look.locked, el: !!document.pointerLockElement }));
  await ev(() => window.__game.finish()); await page.waitForFunction(() => document.getElementById('end').classList.contains('on'), null, { timeout: 8000 }).catch(() => {});
  await page.waitForFunction(() => !document.pointerLockElement && !window.__game.look.locked, null, { timeout: 8000 }).catch(() => {}); // (the browser's word that the lock is gone comes as an event, a moment after the end card: wait for it, as test_controls does)
  const after = await ev(() => ({ end: document.getElementById('end').classList.contains('on'), state: window.__game.run.state, locked: window.__game.look.locked, el: !!document.pointerLockElement, focus: document.activeElement?.id }));
  await ev(() => { window.__hold = true; window.__game.setMode('point'); });
  if (!before.locked) console.log('      (this browser did not grant the pointer lock: the release is checked only as "not held")');
  check('the end screen (the ending) shows, with New descent on the keyboard, and the mouse is given back', after.end && after.state === 'won' && after.focus === 'btn-again' && !after.locked && !after.el, JSON.stringify({ before, after })); }

// ---- 9b. the 2nd band's current carries the fish (game/currents.js, the Workbench switch on as shipped), and the switch off stops it
{ const e0 = errors.length;
  const s = await ev(() => { const g = window.__game, T = window.T, C = window.__currents, out = {};
    const band2 = () => { g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false); g.run.safe = 1e9; for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } g.sim(0.05, T.none()); };
    band2(); out.on = !!C.cur; const list = C.cur.plan.list.filter((c) => c.tier === 'weak'), c = list.find((x) => x.id === 'trunk') || list.sort((a, b) => b.len - a.len)[0], [x, z] = c.pts[Math.floor(c.pts.length / 2)], w = C.cur.plan.field.at(x, z), ux = w.x / w.speed, uz = w.z / w.speed;
    const carried = () => { T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ux, -uz)); g.rig.speed = 0; const a0 = g.rig.pos.x * ux + g.rig.pos.z * uz; g.sim(2, T.none()); return +(((g.rig.pos.x * ux + g.rig.pos.z * uz) - a0) / 2).toFixed(2); }; // metres a second downstream, let be
    out.let = carried();
    window.__leaf?.show?.('work'); const btn = document.getElementById('dev-currents'); btn.click(); g.setPaused(false); out.saved = localStorage.getItem('oarfish.currents'); band2(); out.off = !C.cur; out.offLet = carried();
    btn.click(); g.setPaused(false); out.back = localStorage.getItem('oarfish.currents'); return out; });
  check('on the 2nd band a weak current carries a fish let be downstream near its speed; the Workbench switch off, the band has none and the fish is not carried; on again as shipped',
    s.on && s.let > 3.5 && s.saved === '0' && s.off && Math.abs(s.offLet) < 0.6 && s.back === '1' && errors.length === e0, JSON.stringify({ ...s, errors: errors.slice(e0) })); }

// ---- 9c. at the octopus's dishes the shell's printed label shows beside the chip (game/specimen.js), covering nothing
await batch2Helpers(ev);
//      With the Workbench's "Garden labels: one at a time" (gardencards.js): the single label, as it was. With the default, all at once (since cards3d,
//      4 Dec, changed on purpose): every shell in his dishes has its words on screen at once, as cards over the shells or the panel (by its rule)
{ const s = await ev(() => { const g = window.__game, B = window.B2; g.gardenLabels.set('one'); B.fresh(); B.open(); B.over('dish', 6); g.prompt(); const el = document.getElementById('specimen'), S = g.specimen.state;
    const out = { shown: !!el && !el.hidden && el.classList.contains('on'), name: el?.querySelector('.nm')?.firstChild?.textContent.trim() || '', wh: el?.querySelector('.wh')?.textContent || '', cost: S.rect?.cost, chip: document.getElementById('prompt').textContent, cards: !document.getElementById('gcards').hidden };
    g.gardenLabels.set('all'); B.fresh(); B.open(); B.over('dish', 6); g.sim(1, window.T.none()); g.prompt(); const C = g.gardenCards.state, words = C.mode === 'cards' ? [...document.querySelectorAll('#gcards .gcard')].filter((e) => !e.hidden).map((e) => e.textContent).join(' ') : document.querySelector('#gcards .gpanel').textContent;
    out.all = { mode: C.mode, pass: C.pass, minText: C.minText, n: g.gardenCards.input.n, every: ['horn', 'fan', 'spire'].every((t) => words.includes(g.SHELLS[t].worn) && words.includes(g.SHELLS[t].shed)), label: !el.hidden && el.classList.contains('on'), near: document.querySelector('#gcards .gcard.near .nm')?.firstChild?.textContent.trim() };
    return out; });
  check('at the octopus\'s garden, "Garden labels: one at a time": the horn\'s dish in reach shows its printed label (its name, "Seventh from the head") beside the chip, covering nothing, and no cards',
    s.shown && s.name.toLowerCase() === 'horn' && s.wh.startsWith('Seventh from the head') && s.cost === 0 && /pick this shell/.test(s.chip) && !s.cards, JSON.stringify(s));
  check('at the octopus\'s garden, all at once (the default): every shell in his dishes has its name and Worn and Shed words on screen at once (3D cards here, body text at least 12 px), the horn\'s card highlighted, the single label not shown',
    s.all.mode === 'cards' && s.all.pass && s.all.minText >= 11.95 && s.all.n === 3 && s.all.every && !s.all.label && s.all.near === 'Horn', JSON.stringify(s.all)); }

// ---- 9d. the puffer's favour (game/favour.js): it takes one bite, and the next bite costs as ever
{ const s = await ev(() => { const g = window.__game, T = window.T; T.calm(4242, 14); g.run.safe = 0; T.idle(0.2); window.__leaf?.show?.('work'); document.getElementById('dev-favour').click(); g.setPaused(false); T.idle(0.05);
    const out = { given: g.run.favour, mark: (() => { const el = document.querySelector('#scale .favour-mark'); return !!el && !el.hidden; })() }, s0 = g.run.segs;
    g.run.safe = 0; g.bite(2, g.rig.spine.length, null, 'biter'); T.idle(0.3); out.first = s0 - g.run.segs; out.left = g.run.favour;
    g.run.safe = 0; g.bite(2, g.rig.spine.length, null, 'biter'); T.idle(0.3); out.second = s0 - g.run.segs; return out; });
  check('the Workbench gives the puffer\'s favour (its mark on the gauge); it takes the next bite whole and is spent; the bite after costs its segments',
    s.given && s.mark && s.first === 0 && !s.left && s.second === 2, JSON.stringify(s)); }

// ---- 10. and nothing anywhere wrote an error
check('no page error or console error in the whole run', !errors.length, errors.slice(0, 5).join(' | '));

await browser.close(); server.close();
console.log(`\n${failures ? `${failures} check(s) failed` : 'all quick checks passed'} in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
process.exitCode = failures ? 1 : 0;
