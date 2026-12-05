// The nursery's second pass (onboard2, 4 Dec): George's five reports, checked over many worlds, and the hint look and marked words.
//   node tools/onboard2_check.mjs [--worlds 200] [--shots dir]      (under the lock, as every browser run; CHROME=/usr/bin/google-chrome here)
// 1. the hoops: a fish that only steers (no rise, no dive) goes through the first hoop in every world; it cannot go through the second (higher)
//    or the third (lower) without rising or diving, and does with them.
// 2. the lessons' water: nothing solid or breakable (a collider, a jar, a hook) in the water the two small swarms and the bigger one are looped
//    in: each pen and the room a 10-segment fish needs to coil round it (its coil's width), and the swarm's drift.
// 3. the growth task: told first, with its count; the bigger swarm's ring up and too big (and a wrap round it bursts it); each small swarm wrapped
//    by a scripted coil counts; after two the bigger one is long enough and is wrapped; then the jar.
// 4. the lines, walked as each kind of player (keys and mouse, a controller, touch): every card and chip in order, when it shows and what takes it
//    down, with rules: one card at a time, none naming a control before its lesson, none outliving its lesson.
// 5. the hint look and the marked words: the card and the chip inside the picture, clear of the fish and the touch buttons, at 1440x900, a 390 px
//    phone, a phone on its side (844x390), in the nursery and in a deep band; every shell line marked with its text unchanged; no markup let in;
//    the colours' contrast printed.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png' };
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
const WORLDS = +arg('--worlds', 200), shotDir = arg('--shots', null), ONLY = arg('--only', null), THROTTLE = +arg('--throttle', 0); // --throttle n: the CPU n times slower from before the page loads (CDP), as on this machine under load // --only side: part 5 on a phone on its side alone (the walk on touch and its four lines); --only sizes: part 5 at all three sizes
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const NOISE = /fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/;

async function open(ctxOpts, { hold = true, init = null } = {}) {
  const page = await (await browser.newContext(ctxOpts)).newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error'].includes(m.type()) && !NOISE.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  if (THROTTLE > 1) await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: THROTTLE });
  if (hold) await page.addInitScript(() => { window.__hold = true; });
  if (init) await page.addInitScript(init);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await page.evaluate(() => { window.__hold = true; });
  await page.evaluate(() => {
    const g = window.__game, none = { dir: null, amount: 1, vertical: 0, sprint: false };
    window.O = {
      none, log: [], t: 0,
      fresh(seed = 4242) { g.setTeach(true, true); g.teach.done = false; for (const k of Object.keys(g.teach.learned)) delete g.teach.learned[k]; g.startRun(seed); return !!g.world.nursery; },
      put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
      // one step of the dive, with what the player holds, and what the card and the chip say afterwards written down when it changes
      step(dt, input = none) { g.sim(dt, input); this.t += dt; this.watch(); },
      card() { const el = document.getElementById('toast'); if (!el.classList.contains('on')) return ''; const k = (el.className.match(/\b(teach|warn|note|shell)\b/) || [])[1]; return [k, document.getElementById('toast-kick').textContent, document.getElementById('toast-title').textContent, document.getElementById('hint').textContent].join('|'); },
      chip() { const el = document.getElementById('prompt'); return el.classList.contains('on') && el.style.opacity !== '0' ? el.textContent : ''; },
      watch() { const c = this.card(), p = this.chip(), L = g.tut.on ? `${g.LESSONS[g.tut.step]}${g.tut.step < 3 ? g.tut.step : ''}` : 'free';
        if (c !== this.lastCard) { this.log.push({ t: +this.t.toFixed(1), at: L, what: 'card', text: c || '(card down)' }); this.lastCard = c; }
        if (p !== this.lastChip) { this.log.push({ t: +this.t.toFixed(1), at: L, what: 'chip', text: p || '(chip down)' }); this.lastChip = p; } },
      idle(s) { for (let t = 0; t < s; t += 0.1) this.step(0.1); },
      // swim at a point: steering only, or rising and diving toward its height too
      to(p, { seconds = 25, vertical = true, through = null } = {}) { const step0 = g.tut.step; this.lined = null;
        for (let t = 0; t < seconds && g.tut.step === step0 && g.tut.on; t += 0.1) { const h = g.rig.snout; let tx = p.x, tz = p.z;
          if (through) { const dx = h.x - p.x, dz = h.z - p.z, along = dx * through.ux + dz * through.uz, side = Math.hypot(dx - along * through.ux, dz - along * through.uz);
            if (this.lined !== p) { if (along < -2 && along > -7 && side < 1.2) this.lined = p; else { tx = p.x - through.ux * 5; tz = p.z - through.uz * 5; } } // come round to a point 5 m before it, then line up and go through
            if (this.lined === p) { tx = p.x + through.ux * 4; tz = p.z + through.uz * 4; if (along > 3.5) { this.lined = null; break; } } }
          const dx = tx - h.x, dz = tz - h.z, d = Math.hypot(dx, dz) || 1;
          this.step(0.1, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, vertical: vertical ? Math.max(-1, Math.min(1, (p.y - h.y) * 1.5)) : 0 }); }
        return g.tut.step - step0; },
      hoop(i, vertical) { const h = g.world.nursery.hoops[i]; return this.to(h, { vertical, through: h }); },
      look() { g.tut.yaw = 1; this.step(0.1); }, // the view turned by the player's own look (as the look lesson counts it)
      // a coil round a swarm until it is taken (or `secs` pass): parked so that a left coil is centred on it, as test_game does
      wrap(sc, secs = 14) { const r = (g.rig.length + 0.8) / (Math.PI * 2); this.put(sc.x - r, Math.max(sc.y, g.world.height(sc.x, sc.z) + 1.6), sc.z, 0); this.step(0.3);
        let burst = 0; for (let t = 0; t < secs && sc.left > 0; t += 0.1) { this.step(0.1, { ...none, coil: 1 }); burst = Math.max(burst, sc.burst); } return { left: sc.left, burst: burst > 0 }; },
      dashJar() { const n = g.world.nursery, j = n.jar, a = n.dir, f = { ...none, dir: { x: Math.sin(a), y: 0, z: Math.cos(a) } }; this.put(j.x - Math.sin(a) * 4, j.y + 1.2, j.z - Math.cos(a) * 4, a); this.step(0.2, f); this.step(1 / 60, { ...f, dashNow: true }); for (let i = 0; i < 8; i++) this.step(0.1, f); return j.broken; },
      ring(sc) { return { shown: !!sc.ring?.visible, short: !!sc.ring?.material?.userData?.short, can: !!sc.can }; },
    };
  });
  return page;
}
let page;
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

// ============================================================ 4. the lines, walked: keys and mouse (the adventure camera, as a new player has it), then a controller
async function walk(page, how) {
  return page.evaluate(async (how) => {
    const g = window.__game, O = window.O; O.log = []; O.t = 0; O.lastCard = O.lastChip = undefined;
    O.fresh(4242);
    if (how === 'pad') { const pad = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', index: 0, connected: true, mapping: 'standard', axes: [0, 0, 0, 0], buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })) };
      Object.defineProperty(navigator, 'getGamepads', { value: () => [pad, null, null, null], configurable: true }); pad.axes[0] = 0.6; g.sim(1 / 60); pad.axes[0] = 0; g.sim(1 / 60); }
    const slow = 23; // a player who waits at each lesson before doing it: every fallback line is seen
    O.idle(3.6 + slow); O.hoop(0, false); O.idle(slow); O.look(); O.idle(1);
    O.idle(slow); O.hoop(1, true); O.idle(slow); O.hoop(2, true); O.idle(2);
    const w = g.world; O.to({ x: w.schools[0].x, y: w.schools[0].y, z: w.schools[0].z - 4 }, { seconds: 6 }); O.idle(slow); O.wrap(w.schools[0]); O.idle(3); O.wrap(w.schools[1]); O.idle(4); O.wrap(w.schools[5]); O.idle(4);
    const j = w.nursery.jar; O.to({ x: j.x - Math.sin(w.nursery.dir) * 8, y: j.y + 1.2, z: j.z - Math.cos(w.nursery.dir) * 8 }, { seconds: 8 }); O.idle(slow); O.dashJar(); O.idle(24);
    return { log: O.log, dev: g.dev, done: g.teach.done };
  }, how);
}
const rules = (log, how) => { // one card at a time is how the card works (one element); what is checked: what each says, and when
  const bad = [], cards = log.filter((e) => e.what === 'card' && e.text !== '(card down)');
  const order = ['hoop0', 'hoop1', 'hoop2', 'grow', 'big', 'jar', 'free'], at = (e) => order.indexOf(e.at);
  const words = { rise: /\brise|rises\b/i, dive: /\bdive|dives\b/i, wrap: /\bwrap/i, dash: /\bdash/i };
  const from = { rise: 1, dive: 2, wrap: 3, dash: 5 };
  for (const e of [...cards, ...log.filter((x) => x.what === 'chip' && x.text !== '(chip down)')]) for (const [k, re] of Object.entries(words)) if (re.test(e.text) && at(e) < from[k] && !/found\.$/.test(e.text)) bad.push(`names ${k} before its lesson: ${e.t}s ${e.at} "${e.text}"`);
  // a lesson's line is down once its lesson is done: within 0.5 s of the lesson moving on, no card from the lesson before is up
  for (let i = 1; i < log.length; i++) if (log[i].at !== log[i - 1].at) { const prev = log[i - 1].at, up = log.slice(0, i).reverse().find((e) => e.what === 'card'); const later = log.slice(i).find((e) => e.what === 'card'); if (up && up.at === prev && up.text !== '(card down)' && /^teach\|/.test(up.text) && !/That was the nursery/.test(up.text) && (!later || later.t - log[i].t > 0.5)) bad.push(`"${up.text}" stays after ${prev} is done (${log[i].t}s)`); }
  return bad;
};
const printLog = (log, how) => { console.log(`      ---- the lines, ${how}:`); for (const e of log) console.log(`      ${String(e.t).padStart(6)} s  ${e.at.padEnd(6)} ${e.what.padEnd(4)} ${e.text}`); };
if (!ONLY) { // (--only side: part 5's hint look on a phone on its side alone, for the card's place: see the night's part J)
// ============================================================ 1 and 2, over many worlds, on keys (the plate camera: no mouse in it)
page = await open({ viewport: { width: 1000, height: 640 } }, { init: () => { try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} } });
const ev = (fn, a) => page.evaluate(fn, a);
const t0 = Date.now();
let W = { worlds: 0, steer: [0, 0, 0], made: [0, 0, 0], clear: 0, bad: [] };
const worldsRun = async (from, to, frozen = false) => ev(({ from, to, frozen }) => {
    const g = window.__game, O = window.O, out = []; if (frozen) window.__world = 'frozen'; // (freeze: the frozen world's 1st band, its nursery laid over it, as a player's first dive gets it)
    for (let seed = from; seed <= to; seed++) {
      if (!O.fresh(seed)) { out.push({ seed, none: true }); continue; }
      O.step(0.2); const n = g.world.nursery, w = g.world, wr = w.wrap, row = { seed, steer: [], made: [] };
      // hoop by hoop: steering only first; where that does not go through, back to where the fish came in and again with rise or dive
      for (let i = 0; i < 3; i++) { const h = n.hoops[i], p0 = g.rig.pos.clone(), y0 = g.rig.yaw;
        const s = O.hoop(i, false); row.steer.push(s);
        if (!s) { O.put(p0.x, p0.y, p0.z, y0); O.step(0.1); row.made.push(O.hoop(i, true)); if (g.tut.step === i) g.tut.step = i + 1; } else row.made.push(1); }
      // the lessons' water: each pen, a 10-segment fish's coil across round it, and the swarm's drift (0.6 m)
      const coil = (3.57 + 0.8) / Math.PI, things = [];
      for (const i of [0, 1, 5]) { const sc = w.schools[i], R = sc.ball * 2.6 + 1.1 + coil + 0.6, D = (o) => Math.hypot(wr(o.x - sc.hx), wr(o.z - sc.hz));
        for (const c of w.solids) if (c !== n.jar.col && D(c) - (c.r || 0) < R) things.push(`solid r${(c.r || 0).toFixed(1)} at ${(D(c)).toFixed(1)} m of swarm ${i}`);
        for (const u of w.urns) if (u !== n.jar && D(u) - u.r < R) things.push(`jar at ${D(u).toFixed(1)} m of swarm ${i}`);
        for (const hk of g.foes.hooks || []) { const p = hk.pos || hk; if (D(p) < R + 1) things.push(`hook at ${D(p).toFixed(1)} m of swarm ${i}`); } }
      row.things = things; row.frozen = !!w.layout?.frozen; out.push(row);
    }
    if (frozen) delete window.__world;
    return out;
  }, { from, to, frozen });
for (let from = 1; from <= WORLDS; from += 20) {
  const r = await worldsRun(from, Math.min(WORLDS, from + 19));
  for (const row of r) { if (row.none) { W.bad.push(`${row.seed}: no nursery`); continue; } W.worlds++; row.steer.forEach((s, i) => { W.steer[i] += s; W.made[i] += row.made[i]; }); if (!row.things.length) W.clear++; else W.bad.push(`${row.seed}: ${row.things.join('; ')}`); }
}
console.log(`      (${W.worlds} worlds in ${((Date.now() - t0) / 1000).toFixed(0)} s: steering alone went through hoops 1, 2, 3 in ${W.steer.join(', ')}; with rise and dive ${W.made.join(', ')})`);
check(`1. a fish that only steers goes through the first hoop in every world (${W.steer[0]} of ${W.worlds})`, W.steer[0] === W.worlds && W.worlds >= Math.min(WORLDS, 200) * 0.99);
check(`1. the second hoop needs the rise and the third the dive, on purpose: steering alone goes through neither (${W.steer[1]}, ${W.steer[2]} of ${W.worlds}), with them both are gone through (${W.made[1]}, ${W.made[2]})`, W.steer[1] === 0 && W.steer[2] === 0 && W.made[1] === W.worlds && W.made[2] === W.worlds);
check(`2. nothing solid or breakable in the water the lessons' swarms are looped in (${W.clear} of ${W.worlds} clear)`, W.clear === W.worlds, W.bad.slice(0, 6).join(' | '));
{ const [fr] = await worldsRun(1, 1, true); // (freeze) the frozen world: the one every player gets
  check(`1f. the frozen world (world/frozen.js, its nursery over it): a fish that only steers goes through the first hoop; the second and third need the rise and the dive (steering ${fr.steer?.join(', ')}, with them ${fr.made?.join(', ')}; frozen ${fr.frozen})`, !fr.none && fr.frozen && fr.steer[0] === 1 && fr.steer[1] === 0 && fr.steer[2] === 0 && fr.made.every((v) => v === 1));
  check(`2f. the frozen world: nothing solid or breakable in the lessons' water`, !fr.none && fr.things.length === 0, (fr.things || []).join('; ')); }

// ============================================================ 3. the growth task, with a scripted fish, in six worlds
const G = await ev(() => {
  const g = window.__game, O = window.O, out = [];
  for (const seed of [4242, 1, 7, 31, 77, 150]) {
    O.fresh(seed); O.step(3.6); for (let i = 0; i < 3; i++) { O.hoop(i, true); if (i === 0) O.look(); }
    const w = g.world, [a, b, big] = [w.schools[0], w.schools[1], w.schools[5]], r = {};
    O.step(0.3); r.start = { step: g.LESSONS[g.tut.step], card: O.card(), ring: O.ring(big), segs: g.run.segs, n: [a.n, b.n, big.n] };
    r.early = O.wrap(big, 6); r.early.taken = big.left === 0;
    r.one = O.wrap(a); O.step(2.5); r.one = { ...r.one, card: O.card(), segs: g.run.segs, ring: O.ring(big) };
    r.two = O.wrap(b); O.step(2.5); r.two = { ...r.two, card: O.card(), segs: g.run.segs, ring: O.ring(big), step: g.LESSONS[g.tut.step] };
    r.big = O.wrap(big); O.step(2.5); r.big = { ...r.big, step: g.LESSONS[g.tut.step], segs: g.run.segs, card: O.card() };
    out.push({ seed, ...r });
  }
  return out;
});
for (const r of G) console.log(`      (world ${r.seed}: ${JSON.stringify(r)})`);
check('3. the growth task is said first, with its count: "0 of 2", the bigger swarm too big for you yet, its ring up and too short, in every world tried',
  G.every((r) => r.start.step === 'grow' && /^teach\|0 of 2\|Grow longer first\|Wrap the 2 small swarms/.test(r.start.card) && r.start.ring.shown && r.start.ring.short && !r.start.ring.can && r.start.segs === 10 && r.start.n.join() === '12,12,18'));
check('3. a wrap round the bigger swarm before growing bursts it and takes nothing', G.every((r) => !r.early.taken && r.early.burst));
check('3. the first small swarm wrapped: "1 of 2", 12 segments, the bigger one still too big', G.every((r) => r.one.left === 0 && /^teach\|1 of 2\|/.test(r.one.card) && r.one.segs === 12 && r.one.ring.short && !r.one.ring.can));
check('3. the second: 14 segments, the bigger swarm\'s ring pale ("Long enough"), and it is wrapped; then the jar', G.every((r) => r.two.left === 0 && r.two.segs === 14 && r.two.ring.can && !r.two.ring.short && r.two.step === 'big' && /Long enough/.test(r.two.card) && r.big.left === 0 && r.big.step === 'jar' && r.big.segs >= 14));

for (const how of ['keys', 'pad']) {
  if (how === 'keys') await page.evaluate(() => { const f = window.__game.feel; f.mode = 'look'; });
  const r = await walk(page, how); printLog(r.log, how); const bad = rules(r.log, how);
  check(`4. the nursery walked through on ${how} (${r.dev}, done ${r.done}): ends done; no line names a control before its lesson or stays after it`, r.done && !bad.length && (how !== 'pad' || r.dev === 'pad'), bad.join(' | '));
}

// ============================================================ 5. the marked words
const K = await ev(async () => {
  const { mark, unmark, KEYWORDS, marks, MARKS } = await import('/game/keywords.js'), { SHELLS } = await import('/game/shells.js');
  const lines = Object.values(SHELLS).flatMap((s) => [s.worn, s.shed]), rows = lines.map((t) => { const h = mark(t); return { t, ok: unmark(h) === t, n: (h.match(/class="kw /g) || []).length, terms: [...h.matchAll(/kw-(\w+)"/g)].map((m) => m[1]) }; });
  // QUIET (the default): one mark a line, the label's own word never, in a list a term once; a card one mark in all
  const qOf = (h) => [...h.matchAll(/class="kw kw-(\w+) kw-q"/g)].map((m) => m[1]);
  const seen = new Set(), list = Object.values(SHELLS).flatMap((s) => [s.worn, s.shed].map((t) => { const h = mark(t, { seen, label: s.name }); return { t, ok: unmark(h) === t, q: qOf(h) }; }));
  const listTerms = list.flatMap((r) => r.q), card = mark('Dash goes 50% farther.\nShed: bait bursts when a hunter reaches it.', { once: true, label: 'Spire A shell' }), cardQ = qOf(card);
  const labelled = qOf(mark('Biters go for your tail. Face them, coil up, or loop them.', { once: true, label: 'Biters' }));
  const evil = mark('<img src=x onerror=alert(1)> & dash <b>'), d = document.createElement('div'); d.innerHTML = evil;
  const evilQ = mark('<img src=x onerror=alert(1)> & dash <b>', { once: true, label: '<b>' }), dq = document.createElement('div'); dq.innerHTML = evilQ;
  const tagsOf = (n) => [...new Set([...n.querySelectorAll('*')].map((e) => e.tagName.toLowerCase()))].sort().join();
  const L = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const C = (a, b) => { const x = L(a), y = L(b); return +((Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05)).toFixed(2); };
  const contrast = Object.fromEntries(Object.entries(KEYWORDS).map(([k, v]) => [k, { paper: C(v.ink, '#f3eedb'), darkPaper: C(v.ink, '#e2d8bb'), glassBright: C(v.pale, '#516770'), glassDark: C(v.pale, '#06222e') }]));
  // the quiet mark's ink as drawn: on the book card, the leaf's paper, and the glass card over the brightest water (its colour blended over it)
  const hex = (rgb, over) => { const f = /^color\(srgb/.test(rgb), m = rgb.match(/[\d.]+/g).map(Number).map((v, i) => (f && i < 3 ? v * 255 : v)), a = m.length > 3 ? m[3] : 1, o = [1, 3, 5].map((i) => parseInt(over.slice(i, i + 2), 16)); return '#' + [0, 1, 2].map((i) => Math.round(m[i] * a + o[i] * (1 - a)).toString(16).padStart(2, '0')).join(''); };
  const g = window.__game, inkOf = (look) => { g.hintLook.set(look); while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell('Dash into a biter to break it.', 0, { kind: 'warn', title: 'A test' }); g.sim(0.3); const e = document.querySelector('#hint .kw-q'); return e ? getComputedStyle(e).color : null; };
  const was = marks.mode; marks.set('quiet'); const bookInk = inkOf('book'), glassInk = inkOf('glass'); g.hintLook.set('book'); while (g.showing) { g.dismissCard(); g.sim(1 / 60); }
  const quietInk = { book: bookInk, glass: glassInk, paper: bookInk && C(hex(bookInk, '#f3eedb'), '#f3eedb'), darkPaper: bookInk && C(hex(bookInk, '#e2d8bb'), '#e2d8bb'), glassBright: glassInk && C(hex(glassInk, '#516770'), '#516770'), glassDark: glassInk && C(hex(glassInk, '#06222e'), '#06222e') };
  marks.set(was);
  return { rows, list, listTerms, cardQ, labelled, mode: was, defaultMode: JSON.parse(localStorage.getItem('oarfish.marks') ?? '"quiet"'), MARKS, quietInk,
    evil: { text: d.textContent, tags: tagsOf(d) }, evilQ: { text: dq.textContent, tags: tagsOf(dq) }, contrast, hues: new Set(Object.values(KEYWORDS).map((v) => v.ink)).size };
});
for (const r of K.rows) console.log(`      (${r.ok ? 'same text' : 'TEXT CHANGED'}; ${r.n} marked: ${r.terms.join(' ')}) ${r.t}`);
console.log('      quiet, as one list (the shells in turn):'); for (const r of K.list) console.log(`      (${r.ok ? 'same text' : 'TEXT CHANGED'}; quiet: ${r.q.join(' ') || '-'}) ${r.t}`);
console.log('      full look, contrast (term: on paper, darkest paper, old glass over the brightest water, over dark water):'); for (const [k, v] of Object.entries(K.contrast)) console.log(`        ${k.padEnd(8)} ${v.paper}  ${v.darkPaper}  ${v.glassBright}  ${v.glassDark}`);
console.log(`      quiet look, the marked word's ink: ${JSON.stringify(K.quietInk)}; ${JSON.stringify(K.MARKS)}`);
check('5. every shell line is marked, and reads the same with the marks stripped', K.rows.every((r) => r.ok) && K.rows.filter((r) => r.n > 0).length >= 14);
check('5. quiet is the default look of the marked words', K.mode === 'quiet', K.mode);
check('5. quiet: at most one mark a line, a term once in a list, the text unchanged', K.list.every((r) => r.ok && r.q.length <= 1) && new Set(K.listTerms).size === K.listTerms.length && K.listTerms.length >= 3, JSON.stringify(K.listTerms));
check('5. quiet: one mark on a card of two lines, and never a word its title says (Biters: the loop is marked, not the biters)', K.cardQ.length === 1 && K.labelled.join() === 'loop', JSON.stringify({ card: K.cardQ, labelled: K.labelled }));
const SAFE = (t) => t.split(',').every((x) => ['circle', 'g', 'path', 'span', 'svg'].includes(x));
check('5. no markup is let in: a sentence holding <img …> & stays text, full and quiet (only the marks\' own span, svg, path, g, circle)', K.evil.text === '<img src=x onerror=alert(1)> & dash <b>' && SAFE(K.evil.tags) && K.evilQ.text === K.evil.text && SAFE(K.evilQ.tags), JSON.stringify([K.evil, K.evilQ]));
check('5. full: seven hues at most, each at least 4.5:1 on what it sits on in the worst case', K.hues <= 7 && Object.values(K.contrast).every((v) => Math.min(v.paper, v.darkPaper, v.glassBright, v.glassDark) >= 4.5));
check('5. quiet: the marked word\'s ink at least 4.5:1 on paper (and its darkest patch) and on the glass card over bright and dark water', ['paper', 'darkPaper', 'glassBright', 'glassDark'].every((k) => K.quietInk[k] >= 4.5), JSON.stringify(K.quietInk));
await page.context().close();
}

// ============================================================ 5. the hint look at four sizes, the nursery and a deep band
const SIZES = [['desktop', { viewport: { width: 1440, height: 900 } }], ['phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }], ['side', { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 }]];
for (const [name, opts] of SIZES.filter(([n]) => !ONLY || ONLY === 'sizes' || n === ONLY)) {
  page = await open(opts, { init: () => { try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} } });
  if (name === 'side') { const r = await walk(page, 'touch'); printLog(r.log, 'touch (a phone on its side)'); const bad = rules(r.log, 'touch'); check('4. the nursery walked through on touch: ends done; no line names a control before its lesson or stays after it', r.done && !bad.length, bad.join(' | ')); }
  for (const where of ['nursery', 'deep']) for (const look of ['book', 'glass']) {
    const m = await page.evaluate(async ({ where, look }) => {
      const g = window.__game, O = window.O; g.hintLook.set(look);
      if (where === 'nursery') { O.fresh(4242); O.step(3.6); for (let i = 0; i < 3; i++) { O.hoop(i, true); if (i === 0) O.look(); } const s = g.world.schools[0]; O.to({ x: s.x, y: s.y, z: s.z - 5 }, { seconds: 6 }); O.step(0.4); }
      else { g.setTeach(false, true); g.startRun(4242); g.enterFloor(3, false); g.sim(3.6); g.tell('The rift took 3 segments and 1 shell: no room was left for it.', 6, { kind: 'warn', title: 'The toll' }); g.sim(0.3); }
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
      const st = document.getElementById('stage').getBoundingClientRect(), box = (el) => { if (!el) return null; const r = el.getBoundingClientRect(); return r.width ? { l: r.left, t: r.top, r: r.right, b: r.bottom } : null; };
      const toast = box(document.getElementById('toast')), chip = document.getElementById('prompt').classList.contains('on') ? box(document.querySelector('#prompt .in')) : null;
      const btns = ['btn-dash', 'btn-wrap', 'btn-rise', 'btn-dive', 'btn-shed', 'btn-act'].map((id) => document.getElementById(id)).filter((e) => e && e.offsetParent !== null && getComputedStyle(e).display !== 'none').map(box).filter(Boolean);
      const v = new g.THREE.Vector3(), fish = [g.rig.snout, ...g.rig.joints].map((p) => { v.copy(p).project(g.camera); return { x: (v.x * 0.5 + 0.5) * st.width + st.left, y: (-v.y * 0.5 + 0.5) * st.height + st.top }; });
      const hit = (a, b) => a && b && a.l < b.r && b.l < a.r && a.t < b.b && b.t < a.b, inside = (a) => !a || (a.l >= 0 && a.t >= 0 && a.r <= innerWidth && a.b <= innerHeight);
      const onFish = (a) => a && fish.some((p) => p.x > a.l - 6 && p.x < a.r + 6 && p.y > a.t - 6 && p.y < a.b + 6);
      return { toast, chip, under: hit(toast, chip), inside: inside(toast) && inside(chip), buttons: btns.some((b) => hit(b, toast) || hit(b, chip)), fishToast: onFish(toast), fishChip: onFish(chip), card: O.card(), chipText: O.chip(), bg: getComputedStyle(document.getElementById('toast')).backgroundColor, tf: getComputedStyle(document.getElementById('toast')).transform, anims: document.getElementById('toast').getAnimations().map((a) => `${a.transitionProperty || a.animationName}:${a.playState}`).join(' ') };
    }, { where, look });
    console.log(`      (${name} ${where} ${look}: ${JSON.stringify(m)})`);
    check(`5. ${name}, ${where}, ${look}: the card${m.chip ? ' and the chip' : ''} inside the picture, off the touch buttons and the fish${look === 'book' ? ', and the chip off the card' : ''}`, m.toast && m.inside && (look === 'glass' || !m.under) && !m.buttons && !m.fishToast && !m.fishChip, JSON.stringify(m));
    if (shotDir) await page.screenshot({ path: path.join(shotDir, `${name}-${where}-${look}.png`) });
  }
  if (shotDir && name !== 'phone') { // for the contact sheet: the growth task with its count, the first hoop from the start, the pens with the big swarm, a shell label's words
    await page.evaluate(() => window.__game.hintLook.set('book'));
    await page.evaluate(() => { const g = window.__game, O = window.O; g.setTeach(true, true); O.fresh(4242); O.step(3.6); });
    await frame(page); await page.screenshot({ path: path.join(shotDir, `${name}-hoop.png`) });
    await page.evaluate(() => { const g = window.__game, O = window.O; for (let i = 0; i < 3; i++) { O.hoop(i, true); if (i === 0) O.look(); } O.wrap(g.world.schools[0]); const n = g.world.nursery, a = g.world.schools[0], b = g.world.schools[5]; O.put((a.x + b.x) / 2 - Math.sin(n.dir) * 3, a.y + 2, (a.z + b.z) / 2 - Math.cos(n.dir) * 3, n.dir); O.step(0.5); });
    for (const look of ['book', 'glass']) { await page.evaluate((l) => window.__game.hintLook.set(l), look); await frame(page); await page.screenshot({ path: path.join(shotDir, `${name}-grow-${look}.png`) }); }
    for (const look of ['book', 'glass']) { await page.evaluate((l) => { window.__game.hintLook.set(l); window.__game.tell('Dash goes 50% farther.\nShed: bait bursts when a hunter reaches it.', 9, { kind: 'shell', kick: 'A shell', title: 'Spire', tone: '#f4e3c1' }); window.__game.sim(0.2); }, look);
      await frame(page); await page.screenshot({ path: path.join(shotDir, `${name}-shell-toast-${look}.png`) }); }
  }
  await page.context().close();
}
if (shotDir) { // all ten shell labels' words, marked, on the label's paper (one panel)
  page = await open({ viewport: { width: 1100, height: 760 } });
  await page.evaluate(async () => { const { SHELLS } = await import('/game/shells.js'), { mark } = await import('/game/keywords.js');
    const d = document.createElement('div'); d.style.cssText = 'position:fixed;inset:0;z-index:99;background:#f3eedb url(menu/paper.jpg) 18% 40% / 220% auto;color:#3b3026;padding:22px 30px;columns:2;column-gap:40px;font:400 15px/1.42 "Old Standard TT",Georgia,serif';
    d.innerHTML = Object.values(SHELLS).map((s) => `<div style="break-inside:avoid;margin:0 0 12px"><div style="font:400 19px/1 'IM Fell English SC',Georgia,serif;letter-spacing:.12em">${s.name}</div><hr style="border:0;border-top:.75px solid #3b3026;margin:5px 0"><p style="margin:0"><i style="color:#665848">Worn.</i> ${mark(s.worn)}</p><p style="margin:2px 0 0"><i style="color:#665848">Shed</i> with the segment it rides on, ${mark(s.shed)}</p></div>`).join('');
    document.body.appendChild(d); });
  await frame(page); await page.screenshot({ path: path.join(shotDir, 'shell-words.png') });
  await page.context().close();
}
console.log(failures ? `${failures} check(s) failed` : 'all onboard2 checks passed');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
