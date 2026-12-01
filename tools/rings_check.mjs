// The rings' three looks (rings.js): the checks, and with --shots the pictures for the contact sheet (out/rings/*.png).
//   node tools/rings_check.mjs [--shots] [--base <dir>]   (under the lock, as every browser run)
// --base <dir>: a copy of the game before the looks (git archive of the commit before), to hold that "as today" draws the very same picture.
// The checks: each new look draws every state (long enough, too short, half closed, just closed, hidden without a catch: nothing), too short has
// its own shape and not only a colour (the engraver's line broken into dashes, the motes scattered outward), the switch changes every ring at once
// and is remembered across a reload, the Workbench's pair button shows one ring of each kind, reduced motion holds the motes still, and with
// "as today" the owners' lines, their colours and the picture are what they were. Since 1 Dec a new visitor gets the motes (RINGLOOK.default; the
// switch's order is unchanged): checked here, and the motes under reduced motion, as a new visitor with that setting gets them, in a page of their own. Also: what each look costs (draw calls, triangles, ms a frame).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { ringsChecks } from './rings_checks.mjs';
const here = path.resolve(import.meta.dirname, '..');
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const shots = process.argv.includes('--shots'), BASE = arg('--base');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
function serve(ROOT) {
  const server = http.createServer((req, res) => {
    let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
    const CDN = '/npm/three@0.170.0/';
    const p = u.startsWith(CDN) ? path.resolve(here, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
    if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
    if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
    res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
  });
  return new Promise((r) => server.listen(0, () => r(`http://localhost:${server.address().port}/`)));
}
const url = await serve(here), baseUrl = BASE ? await serve(path.resolve(BASE)) : null;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const OUT = path.resolve(here, 'out/rings'); fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function open(u, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: opts.calm ? 'reduce' : 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  if (opts.hold) await page.addInitScript(() => { window.__hold = true; }); // (nothing runs on the clock: two pages that take the same steps draw the same picture)
  await page.addInitScript((keep) => { window.__noNursery = true; if (!keep) { try { localStorage.removeItem('oarfish.rings'); } catch {} } try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }, !!opts.keep);
  await page.goto(u, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
  await page.evaluate(helpers);
  return page;
}
// helpers that live in the page (the same in the copy before the looks: nothing here asks for rings.js unless it is there)
function helpers() {
  window.__hold = true; const g = window.__game;
  const none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  const plain = (sc) => sc.left > 0 && !sc.bloom && !sc.of && !sc.split && sc.kind !== 'glow' && !sc.emptied && !(sc.young > 0) && sc.ring;
  window.R = {
    none, cam: 'look',
    setup(band, cam, segs = 8) { this.cam = cam; g.setMode(cam); g.startRun(4242); if (band) g.enterFloor(band, false); g.run.segs = segs; g.buildFish(segs); g.run.safe = 1e9; g.sim(0.3, none); },
    pick() { const s = g.world.schools.filter(plain); const small = s.filter((sc) => sc.can).sort((a, b) => a.ball - b.ball)[0], big = s.filter((sc) => !sc.can).sort((a, b) => b.ball - a.ball)[0]; return { small, big }; },
    // the head `dist` metres from the swarm, looking at it, the camera behind as the dive has it; let the swarm feel it
    face(sc, dist = 4.5, side = 0.6) { const x = sc.x - Math.sin(side) * dist, z = sc.z - Math.cos(side) * dist, yaw = Math.atan2(sc.x - x, sc.z - z);
      g.rig.reset(g.rig.pos.clone().set(x, sc.y, z), yaw); g.cam.yaw = yaw + Math.PI + (this.cam === 'look' ? 0.55 : 0); g.cam.pitch = this.cam === 'look' ? 0.34 : 0.56; g.cam.zoom = this.zoom || 0.75; g.cam.ease = null; g.snap();
      g.sim(0.9, none); g.snap(); },
    // the arc as an owner draws it, `f` of the way round from behind the swarm (as world.js would after that much of a loop)
    arc(sc, f) { const R0 = sc.ring.scale.x; sc.progress = f; sc.arc.visible = f > 0.02; sc.arc.position.copy(sc.ring.position).y += 0.01; sc.arc.scale.set(R0, R0, R0); sc.arc.rotation.y = Math.atan2(g.rig.snout.x - sc.x, g.rig.snout.z - sc.z) + 0.4; sc.arc.material = sc.ring.material === undefined ? sc.arc.material : sc.arc.material; sc.arc.geometry.setDrawRange(0, Math.max(2, Math.round(f * 48) + 1)); },
    step(dt) { const r = g.rings; if (!r) return; r.debug.fixed = dt; g.ringsFrame(); r.debug.fixed = 0; },
    // ink: how many pixels the chosen look draws (the picture with its mesh against without), and where they lie against the ring's centre on the screen
    ink(sc) { const r = g.rings; const mesh = r.look === 'engraver' ? r.debug.engraver : r.debug.motes; const W = 640, H = 400;
      const rt = this.rt || (this.rt = new g.THREE.WebGLRenderTarget(W, H)); const a = new Uint8Array(W * H * 4), b = new Uint8Array(W * H * 4);
      const draw = (buf) => { g.renderer.setRenderTarget(rt); g.renderer.render(g.scene, g.camera); g.renderer.readRenderTargetPixels(rt, 0, 0, W, H, buf); g.renderer.setRenderTarget(null); };
      g.camera.aspect = W / H; g.camera.updateProjectionMatrix(); const was = mesh.visible; draw(a); mesh.visible = false; draw(b); mesh.visible = was; g.camera.aspect = innerWidth / innerHeight; g.camera.updateProjectionMatrix();
      const c = new g.THREE.Vector3(sc.x, sc.y, sc.z).project(g.camera), e = new g.THREE.Vector3(sc.x + sc.ring.scale.x, sc.y, sc.z).project(g.camera), e2 = new g.THREE.Vector3(sc.x, sc.y, sc.z + sc.ring.scale.x).project(g.camera);
      const cx = (c.x + 1) / 2 * W, cy = (c.y + 1) / 2 * H, rx = Math.abs(e.x - c.x) / 2 * W || 1, ry = Math.abs(e2.y - c.y) / 2 * H || 1;
      let n = 0, sum = 0, far = 0, amt = 0; const hit = new Uint8Array(W * H), mag = new Float32Array(W * H);
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, dd = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); mag[y * W + x] = dd; if (dd > 24) { n++; amt += dd; hit[y * W + x] = 1; const d = Math.hypot((x - cx) / rx, (y - cy) / Math.max(ry, rx * 0.25)); sum += d; if (d > 1.2) far++; } }
      // how much of the way round the ring is drawn: 96 points on it, each with ink within 3 px
      // and how strongly along the arc swum against the rest (the mean ink in 7x7 pixels round each of those points, in the arc and out of it)
      let cover = 0, inA = 0, inN = 0, outA = 0, outN = 0; const v = new g.THREE.Vector3(), R0 = sc.ring.scale.x, st = r.debug.seen.get(sc.ring) || { f: 0, start: 0, sign: 1 };
      for (let k = 0; k < 96; k++) { const t = (k / 96) * Math.PI * 2; v.set(sc.x + Math.sin(t) * R0, sc.y, sc.z + Math.cos(t) * R0).project(g.camera); const px = Math.round((v.x + 1) / 2 * W), py = Math.round((v.y + 1) / 2 * H); let on = 0, m = 0;
        for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) { const X = px + dx, Y = py + dy; if (X >= 0 && Y >= 0 && X < W && Y < H) { if (hit[Y * W + X]) on = 1; m += mag[Y * W + X]; } } cover += on;
        let u = (st.sign * (t - st.start)) / (Math.PI * 2); u -= Math.floor(u); if (st.f > 0 && u < st.f) { inA += m; inN++; } else { outA += m; outN++; } }
      return { n, mean: n ? +(sum / n).toFixed(3) : 0, far, amt: Math.round(amt / 1000), cover: +(cover / 96).toFixed(2), along: inN && outN ? +((inA / inN) / Math.max(1, outA / outN)).toFixed(2) : 0 };
    },
  };
}
const ev = (page, fn, a) => page.evaluate(fn, a);
const shot = async (page, name) => { if (!shots) return; await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.screenshot({ path: path.join(OUT, `${name}.png`) }); };

const page = await open(url);
check('a new visitor gets the drifting motes (the default since 1 Dec), the switch\'s order as it was', await ev(page, () => window.__game.rings.look === 'motes' && window.__game.RINGLOOK.default === 'motes' && window.__game.RINGLOOK.looks.join() === 'today,engraver,motes' && localStorage.getItem('oarfish.rings') === null && document.getElementById('dev-rings')?.textContent === 'Rings: drifting motes'));
check('the switch sits in the Workbench under Measure and show, the pair button under Go to a place', await ev(page, () => { const b = document.getElementById('dev-rings'), p = document.getElementById('dev-ringpair'); const grp = (el) => el?.closest('.b-grp')?.dataset.g; return grp(b) === 'show' && grp(p) === 'go'; }));

// ---- every state of every look, measured (band 1, the adventure camera)
const STATES = ['long', 'short', 'shortsame', 'half', 'closed', 'gone'];
async function stage(look, state, band = 0, cam = 'look', zoom = 0.55) {
  return ev(stage.page || page, ([look, state, band, cam, zoom]) => { const g = window.__game; R.zoom = zoom; R.setup(band, cam); const { small, big } = R.pick(); if (!small || !big) return { err: `no pair: small ${!!small} big ${!!big}` };
    g.rings.set(look); document.getElementById('dev-ringpair').click(); g.sim(1.2, R.none); // on open ground beside the other kind (the Workbench's pair), the other's ring put out of the picture
    const shownNow = g.world.schools.filter((x) => x.ring.visible), sc = shownNow.find((x) => (state === 'short' ? !x.can : x.can)) || (state === 'short' ? big : small);
    for (const o of shownNow) if (o !== sc) o.ring.visible = o.arc.visible = false;
    { const dir = Math.atan2(sc.x - g.rig.snout.x, sc.z - g.rig.snout.z), near = zoom < 0.4 ? 2.2 : 3.2; // the head brought `near` metres short of it, looking at it (no step: the swarm stays as it is)
      g.rig.reset(g.rig.pos.clone().set(sc.x - Math.sin(dir) * (near + sc.ring.scale.x), sc.y, sc.z - Math.cos(dir) * (near + sc.ring.scale.x)), dir);
      g.cam.yaw = dir + Math.PI + (cam === 'look' ? 0.4 : 0); g.cam.zoom = zoom; g.cam.pitch = cam === 'look' ? 0.34 : 0.56; g.cam.ease = null; g.snap(); }
    R.step(1); // in from nothing
    if (state === 'shortsame') { const no = g.world.schools.find((x) => x.ring.material.userData?.short)?.ring.material; if (no) sc.ring.material = no; R.step(0); } // the long enough ring, drawn as too short (for a like-for-like measure)
    if (state === 'half') { R.arc(sc, 0.5); R.step(0); }
    if (state === 'closed' || state === 'gone') { R.arc(sc, state === 'closed' ? 0.92 : 0.2); R.step(0);
      window.__left = sc.left; if (state === 'closed') sc.left = 0; sc.ring.visible = sc.arc.visible = false; R.step(state === 'closed' ? (look === 'motes' ? 0.5 * 0.8 : 0.3 * 1.2) : 0.6); }
    const st = g.rings.debug.seen.get(sc.ring); window.__sc = sc;
    const out = { can: sc.can, col: sc.ring.material.color.getHexString(), ring: sc.ring.visible, mask: sc.ring.layers.mask, st: st && { k: +st.k.toFixed(2), f: +st.f.toFixed(2), short: st.short, closed: +st.closed.toFixed(2) }, live: g.rings.debug.live };
    if (look !== 'today') out.ink = R.ink(sc);
    return out; }, [look, state, band, cam, zoom]);
}
const restore = () => ev(page, () => { if (window.__sc && window.__left != null) { window.__sc.left = window.__left; window.__left = null; } });
const M = {};
for (const look of ['engraver', 'motes']) {
  M[look] = {};
  for (const s of STATES) { const r = await stage(look, s); M[look][s] = r; console.log(`  ${look} ${s}: ${JSON.stringify(r)}`); await shot(page, `${look}-${s}-b1`); await restore(); }
  const m = M[look];
  check(`${look}: long enough draws a whole ring`, m.long.st && !m.long.st.short && m.long.ink.n > 150, `${m.long.ink.n} px`);
  check(`${look}: too short draws, and says it is too short`, m.short.st?.short && m.short.ink.n > 40, `${m.short.ink.n} px`);
  check(`${look}: long enough goes all the way round`, m.long.ink.cover >= 0.85, `${m.long.ink.cover} of the way round`);
  if (look === 'engraver') check('engraver: too short is broken (gaps round the ring)', m.short.ink.cover <= 0.65, `${m.short.ink.cover} of the way round, against ${m.long.ink.cover}`);
  else { check('motes: too short is ragged (gaps round the ring)', m.short.ink.cover <= 0.65, `${m.short.ink.cover} of the way round, against ${m.long.ink.cover}`);
    check('motes: too short scatters outward (the same ring, drawn as too short, lies farther out)', m.shortsame.ink.mean > m.long.ink.mean * 1.08, `mean ${m.shortsame.ink.mean} against ${m.long.ink.mean} of the ring's radius`); }
  check(`${look}: half closed is drawn heavier along the arc swum`, m.half.st?.f >= 0.45 && m.half.st.f <= 0.55 && m.half.ink.along > 1.15, `f ${m.half.st?.f}, ink along the arc swum ${m.half.ink.along} times the rest`);
  check(`${look}: just closed plays its flourish after the owner hides the ring`, m.closed.st?.closed > 0 && m.closed.ink.n > 40 && !m.closed.ring, `phase ${m.closed.st?.closed}, ${m.closed.ink.n} px`);
  if (look === 'motes') check('motes: just closed they have rushed inward', m.closed.ink.mean < m.long.ink.mean * 0.9, `mean ${m.closed.ink.mean} against ${m.long.ink.mean}`);
  check(`${look}: a ring hidden without a catch fades and is gone`, m.gone.ink.n === 0 && m.gone.st?.closed < 0, `${m.gone.ink.n} px`);
  check(`${look}: the owner's lines are kept out of the picture by their layers only`, m.long.mask === 0 && m.long.ring === true);
}
// ---- "as today": the owners' lines as they were
const T = {};
for (const s of ['long', 'short', 'half']) { T[s] = await stage('today', s); await shot(page, `today-${s}-b1`); }
for (const s of ['closed']) { T[s] = await stage('today', s); await shot(page, `today-${s}-b1`); await restore(); }
check('as today: the lines are drawn by their owners (layer 0) and nothing of the new looks', T.long.mask === 1 && T.long.live === 0 && await ev(page, () => !window.__game.rings.debug.engraver.visible && !window.__game.rings.debug.motes.visible));
check('as today: the colours read by the older checks are as they were', T.long.col === 'f2faf7' && T.short.col === 'ff7f96' && M.engraver.long.col === 'f2faf7' && M.motes.short.col === 'ff7f96', `${T.long.col} ${T.short.col}`);

// ---- the other bands, the plate's camera, close-ups: pictures, and the pair button
async function pair(look, band, cam, zoom = 0.75) {
  return ev(page, ([look, band, cam, zoom]) => { const g = window.__game; R.zoom = zoom; R.setup(band, cam); g.rings.set(look); document.getElementById('dev-ringpair').click();
    g.sim(1.2, R.none); const sh = g.world.schools.filter((s) => s.ring.visible), mx = sh.reduce((a, s) => a + s.x, 0) / (sh.length || 1), mz = sh.reduce((a, s) => a + s.z, 0) / (sh.length || 1);
    g.cam.yaw = Math.atan2(mx - g.rig.snout.x, mz - g.rig.snout.z) + Math.PI + (cam === 'look' ? 0.3 : 0); g.cam.zoom = zoom; g.cam.pitch = cam === 'look' ? 0.34 : 0.56; g.cam.ease = null; g.snap(); R.step(1);
    const shown = g.world.schools.filter((s) => s.ring.visible); return { shown: shown.length, can: shown.filter((s) => s.can).length, short: shown.filter((s) => !s.can).length, msg: document.getElementById('dev-msg')?.textContent.slice(0, 90) }; }, [look, band, cam, zoom]);
}
for (const look of ['today', 'engraver', 'motes']) {
  for (const [band, cam, tag] of [[2, 'look', 'b3'], [4, 'look', 'b5'], [0, 'point', 'plate']]) { const r = await pair(look, band, cam); console.log(`  pair ${look} ${tag}: ${JSON.stringify(r)}`); if (look === 'today' && tag === 'b3') check('the pair button shows a swarm too big and one that can be looped, at once', r.short >= 1 && r.can >= 1, JSON.stringify(r)); await shot(page, `${look}-pair-${tag}`); }
}
for (const look of ['engraver', 'motes']) { await stage(look, 'half', 0, 'look', 0.3); await shot(page, `${look}-close`); }

// ---- the switch: every ring at once, remembered
const sw = await ev(page, () => { const g = window.__game; R.zoom = 1; R.setup(0, 'look'); g.rings.set('today'); localStorage.removeItem('oarfish.rings'); const b = document.getElementById('dev-rings'); b.click(); R.step(0.1);
  const masks = g.world.schools.map((s) => s.ring.layers.mask + s.arc.layers.mask); return { look: g.rings.look, text: b.textContent, all: masks.every((m) => m === 0), n: masks.length, kept: localStorage.getItem('oarfish.rings') }; });
check('the switch changes every ring at once, without a new dive', sw.look === 'engraver' && sw.all && sw.n >= 8, JSON.stringify(sw));
check('the switch is remembered in the browser', sw.kept === '"engraver"' && sw.text === 'Rings: engraver’s line', sw.kept);
await ev(page, () => document.getElementById('dev-rings').click()); // to the motes, kept for the reload
const page2 = await open(url, { keep: true, calm: true });
await page2.evaluate(() => { localStorage.setItem('oarfish.rings', '"engraver"'); }); // (a stored choice that is not the default: it must win over it)
await page2.reload({ waitUntil: 'domcontentloaded' }); await page2.waitForFunction('window.__ready === true', null, { timeout: 120000 }); await page2.evaluate(helpers);
const re = await ev(page2, () => { const g = window.__game; const t0 = g.rings.debug.shared.uTime.value; R.setup(0, 'look'); const { small } = R.pick(); R.face(small); g.rings.debug.fixed = null; g.ringsFrame(0.5); g.ringsFrame(0.5);
  return { look: g.rings.look, text: document.getElementById('dev-rings').textContent, calm: g.rings.debug.shared.uCalm.value, still: g.rings.debug.shared.uTime.value === t0 }; });
check('a reload keeps the look chosen (over the default)', re.look === 'engraver' && re.text === 'Rings: engraver’s line', JSON.stringify(re));
check('under reduced motion nothing orbits or drifts', re.calm === 1 && re.still, JSON.stringify(re));
await page2.context().close();
// a new visitor with reduced motion: the motes as the default, in their calm variant (nothing orbits or drifts, too short still scattered and
// ragged but held, a closed loop only fades at the calm pace and does not rush in)
{ const page3 = await open(url, { calm: true }); stage.page = page3;
  const d = await ev(page3, () => ({ look: window.__game.rings.look, calm: window.__game.rings.debug.shared.uCalm.value }));
  const C = {}; for (const s of ['long', 'short', 'shortsame', 'closed']) { C[s] = await stage('motes', s); console.log(`  calm motes ${s}: ${JSON.stringify(C[s])}`); await shot(page3, `motes-calm-${s}-b1`); await ev(page3, () => { if (window.__sc && window.__left != null) { window.__sc.left = window.__left; window.__left = null; } }); }
  const held = await ev(page3, () => { const g = window.__game; R.setup(0, 'look'); const { small } = R.pick(); R.face(small); const t0 = g.rings.debug.shared.uTime.value; R.step(1); const a = R.ink(small); R.step(3); const b = R.ink(small); return { a: a.n, b: b.n, mean: [a.mean, b.mean], t: g.rings.debug.shared.uTime.value === t0 }; });
  stage.page = null; await page3.context().close();
  check('reduced motion, a new visitor: the motes are the default there too, in their calm variant', d.look === 'motes' && d.calm === 1, JSON.stringify(d));
  check('reduced motion: the motes draw a whole ring and hold it still (the same picture three seconds later)', C.long.ink?.n > 150 && C.long.ink.cover >= 0.85 && held.t && held.a === held.b && held.mean[0] === held.mean[1], JSON.stringify({ long: C.long.ink, held }));
  check('reduced motion: too short is still ragged and lies farther out, held in place', C.short.st?.short && C.short.ink.cover <= 0.65 && C.shortsame.ink.mean > C.long.ink.mean * 1.08, `cover ${C.short.ink?.cover}, mean ${C.shortsame.ink?.mean} against ${C.long.ink?.mean}`);
  check('reduced motion: a closed loop only fades, at the calm pace, and does not rush inward', Math.abs(C.closed.st?.closed - 0.4 / 0.5) < 0.02 && (C.closed.ink.n === 0 || C.closed.ink.mean >= C.long.ink.mean * 0.9), `phase ${C.closed.st?.closed}, ${C.closed.ink?.n} px, mean ${C.closed.ink?.mean} against ${C.long.ink?.mean}`); }
// back to as today, by the switch (three looks round)
const back = await ev(page, () => { const b = document.getElementById('dev-rings'); b.click(); return { look: window.__game.rings.look, kept: localStorage.getItem('oarfish.rings') }; });
check('the switch goes round the three looks back to as today', back.look === 'today' && back.kept === '"today"', JSON.stringify(back));

// ---- the cost: ten swarms ringed at once in the first band, each look (draw calls and triangles of the whole frame; ms of this file's own work)
const cost = {};
for (const look of ['today', 'engraver', 'motes']) {
  cost[look] = await ev(page, (look) => { const g = window.__game; R.setup(0, 'look', 8); g.rings.set(look); const s = g.world.schools.filter((sc) => sc.ring);
    const n = Math.min(10, s.length); for (let i = 0; i < n; i++) { const o = s[i]; o.ring.visible = true; o.ring.position.set(g.rig.snout.x + (i % 5 - 2) * 4, g.rig.snout.y, g.rig.snout.z + 6 + Math.floor(i / 5) * 5); o.ring.scale.setScalar(1.2); o.arc.visible = true; o.arc.position.copy(o.ring.position); o.arc.scale.setScalar(1.2); o.arc.geometry.setDrawRange(0, 24); }
    R.step(1); const t0 = performance.now(); for (let k = 0; k < 200; k++) R.step(0.016); return { n, ms: +((performance.now() - t0) / 200).toFixed(3) }; }, look);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r)))));
  Object.assign(cost[look], await ev(page, () => { const i = window.__game.renderer.info.render; return { calls: i.calls, triangles: i.triangles, lines: i.lines }; }));
}
console.log('COST ' + JSON.stringify(cost));
check('each new look is one draw call for every ring there is (no more calls than as today)', cost.engraver.calls <= cost.today.calls && cost.motes.calls <= cost.today.calls, `calls today ${cost.today.calls}, engraver ${cost.engraver.calls}, motes ${cost.motes.calls}`);

// ---- the set test_game runs (tools/rings_checks.mjs), here too
await ev(page, () => { window.__game.rings.set('today'); });
await ringsChecks((fn, a) => page.evaluate(fn, a), check);

// ---- with --base: "as today" draws the very picture the game drew before the looks (two fresh pages, the same steps, the pixels compared)
if (baseUrl) {
  const px = {};
  for (const [u, tag] of [[url, 'now'], [baseUrl, 'before']]) {
    const p = await open(u, { hold: true });
    px[tag] = await ev(p, () => { const g = window.__game; g.rings?.set('today'); R.setup(0, 'look'); // ("as today" asked for: the default is the motes since 1 Dec) const { small } = R.pick(); R.face(small); R.arc(small, 0.4); g.renderer.setPixelRatio(1);
      const W = 640, H = 400, rt = new g.THREE.WebGLRenderTarget(W, H), a = new Uint8Array(W * H * 4); g.camera.aspect = W / H; g.camera.updateProjectionMatrix();
      g.renderer.setRenderTarget(rt); g.renderer.render(g.scene, g.camera); g.renderer.readRenderTargetPixels(rt, 0, 0, W, H, a); g.renderer.setRenderTarget(null); return Array.from(a); });
    await p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await p.screenshot({ path: path.join(OUT, `same-${tag}.png`) }); await p.context().close();
  }
  let diff = 0; for (let i = 0; i < px.now.length; i += 4) if (Math.abs(px.now[i] - px.before[i]) + Math.abs(px.now[i + 1] - px.before[i + 1]) + Math.abs(px.now[i + 2] - px.before[i + 2]) > 3) diff++;
  check('as today: the picture (the rings and their arc in it) is the one the game drew before the looks', diff === 0, `${diff} of ${px.now.length / 4} pixels differ`);
}
await browser.close();
console.log(failures ? `${failures} FAILED` : 'ALL PASS');
process.exit(failures ? 1 : 0);
