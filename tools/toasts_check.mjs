// The message cards after the toasts pass (4 Dec; main.js CARD, card3, cannotRead, urgent, dismissCard, saidLog; hintlook.js cardTimer; leaf.js
// "Said this dive"). The owner: 'please, review the ux copy so it's readable and scannable' and 'it feels like a ticking bomb with this timer
// progress bar pattern'. Checks, in Node: every card text in game/*.js is within its word limit or listed below with its reason, and every id in
// analytics' LINES still has a line. In the browser, at 1440x900 (mouse), 844x390 and 390x844 (touch), in both hint looks: holds follow the rule;
// a notice's clock stops while paused, while the tab is hidden and while something hunts the fish, and runs again after; a lesson stays until
// done and leaves when it is; a warning stays while true; a new card waits until one has been up 1.5 s, a warning does not; a click (mouse) or a
// tap (touch) on the card puts it away and neither steers nor looks; "Said this dive" on the pause leaf lists what was shown, newest first; no
// countdown shows by default, and the Workbench's switch brings the hairline back on timed cards only.
//   node tools/toasts_check.mjs [--shots dir]     (under the lock: one browser, six pages)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..'), GAME = path.join(ROOT, 'game');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

// ---------------------------------------------------------------- Node: the words
// A card's text is a string literal in a say(…) / tell(…) / note(…) call, or in one of the word tables those calls read. Template parts (${…}: a
// key, a number, a name) count as one word each. Over LIMIT words, a literal must be listed here, with why.
const LIMIT = 12, TITLE = 4;
const EXCEPT = [
  [/Hold the left mouse button \(or/, 'the adventure camera names three ways to wrap'],
  [/or the left mouse button, and swim round/, 'the adventure camera names three ways to wrap'],
  [/Pull between the beats/, 'two facts about the oars on one card'],
  [/^Strong water: row and sprint/, 'what it needs, and where the number is shown'],
  [/^Hold K or K and swim round a small swarm/, 'two keys named'],
  [/^Curl your whole body in the ring and hold still/, 'the reef\'s station: how, and that it mends only what was lost'],
  [/^Coil a shield off him/, 'two threats at once: the shields and the throw'],
  [/^Going down costs K segments, not K/, 'the toll and why it is lighter, on the first rift it is met'],
  [/^Cross the meadow slowly/, 'the eels: how to cross and that height does not help'],
  [/^The rift took K and K: no room/, 'a toll that took shells: how many, and why'],
  [/^Drive this swarm to a lantern flower/, 'the action and the reason it is needed'],
  [/Pass a sea nettle on the side/, 'the way to pass and what stings'],
  [/^Long enough to go down/, 'what to do and where the rift is'],
  [/^Shell fragments speed the puffer/, 'what to bring and what it gives'],
  [/^Cleaning station: curl your whole body/, 'the place, the act and what it gives'],
  [/^Circle finished: your next bite/, 'the reward and where its mark is'],
  [/^Watch the silt: it is quicker now/, 'the Shearer raging: what it does now'],
  [/^Hold the coil: the jar cracks/, 'how the jar breaks, and when to let go'],
  [/^A black swallower is eating your tail/, 'the danger and its two ways out'],
  [/^A leech is on you/, 'the danger and its two ways out'],
  [/^Press F for full screen/, 'the key and why a key is needed'],
  [/^A Humboldt pack\. The pale one/, 'was 60 words'],
  [/^Point and swim: drag to look/, 'the camera\'s two mouse moves'],
  [/^Click the water, then move the mouse/, 'two steps of the adventure camera'],
  [/^The right stick looks around\. You swim/, 'the look and the swim it steers'],
  [/^Grow longer first\. Each shell needs/, 'what to do and why'],
  [/^Adventure camera: click the water/, 'two steps'],
  [/^Wrap the big swarm\. Its ring is pale/, 'the nursery task and its sign'],
  [/The Mason is beaten\. \(This one was the Workbench/, 'the Workbench\'s Mason: a builder\'s line'],
  [/The Lamplighter is beaten/, 'the Workbench\'s Lamplighter: a builder\'s line'],
];
function literals(src) { // every string and template literal at the top level of the source, with ${…} as K, and the line it starts on
  const out = []; let i = 0, line = 1;
  const tpl = () => { let s = ''; i++; while (i < src.length && src[i] !== '`') { if (src[i] === '\\') { s += src[i + 1]; i += 2; continue; } if (src[i] === '$' && src[i + 1] === '{') { let d = 1; i += 2; while (i < src.length && d) { if (src[i] === '`') { tpl(); continue; } if (src[i] === "'" || src[i] === '"') { str(src[i]); continue; } if (src[i] === '{') d++; if (src[i] === '}') d--; i++; } s += 'K'; continue; } if (src[i] === '\n') line++; s += src[i++]; } i++; return s; };
  const str = (q) => { let s = ''; i++; while (i < src.length && src[i] !== q) { if (src[i] === '\\') { s += src[i + 1] === 'n' ? '\n' : src[i + 1]; i += 2; continue; } s += src[i++]; } i++; return s; };
  while (i < src.length) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (c === '/' && src[i + 1] === '/') { while (i < src.length && src[i] !== '\n') i++; continue; }
    if (c === '/' && src[i + 1] === '*') { i = src.indexOf('*/', i + 2) + 2; continue; }
    if (c === '`') { const at = line, s0 = i; const s = tpl(); out.push({ s, at, raw: src.slice(s0, i) }); continue; }
    if (c === "'" || c === '"') { const at = line, s0 = i; const s = str(c); out.push({ s, at, raw: src.slice(s0, i) }); continue; }
    i++;
  }
  return out;
}
const words = (s) => (s.match(/[\p{L}\p{N}’'×%+]+/gu) || []).length;
const cardish = (srcLine) => /\b(say|tell|note)\(|^\s*(seen|poor|paid|bench|bounce|coil|naked|short|shields|work|kept|coat|hide|eels|market|full|bought|burrow|circle|favour|lookLine)\s*:|lookLine\(|const line = \{|wrapLine|grow: |jar: |text = tut\.got|title: '|kick: '/.test(srcLine);
const WORKBENCH = /rumble|pad\.direct|\$\('rumble-msg'\)|adrift\.onSay|showDev/;
let over = [], titles = [], counted = 0;
for (const f of fs.readdirSync(GAME).filter((f) => f.endsWith('.js') && f !== 'world.js')) { // (world.js's `tell` is the swarms' news, not a card)
  const src = fs.readFileSync(path.join(GAME, f), 'utf8'), L = src.split('\n');
  if (!/\b(say|tell)\(/.test(src)) continue;
  for (const lit of literals(src)) {
    const at = L[lit.at - 1] || '';
    if (!cardish(at) || WORKBENCH.test(at)) continue;
    if (f === 'main.js' && lit.at >= 2280 && lit.at <= 2360 && /Connect|controller|motor|Vibration|browser/.test(lit.s)) continue; // the Workbench's controller messages
    if (lit.s.includes('<') || !/[a-z]{3}/.test(lit.s) || /^[a-z-]+$/.test(lit.s) || /^K?[-a-z]*K?$/.test(lit.s)) continue; // ids, kinds and keys, not words
    if (['teach', 'warn', 'note', 'shell', 'touch', 'look', 'point', 'grab', 'pad', 'Right thumb', 'Left thumb'].includes(lit.s)) continue;
    const isTitle = new RegExp(`title: ${lit.raw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(at) && !/text|hint/.test(lit.raw);
    counted++;
    if (isTitle) { if (words(lit.s) > TITLE) titles.push(`${f}:${lit.at} "${lit.s}" (${words(lit.s)})`); continue; }
    if (/^K$|^K\.$|^K /.test(lit.s) && words(lit.s) <= 2) continue;
    if (words(lit.s) > LIMIT && !EXCEPT.some(([re]) => re.test(lit.s))) over.push(`${f}:${lit.at} (${words(lit.s)}) "${lit.s.slice(0, 90)}"`);
  }
}
check(`every card text is ${LIMIT} words or fewer, or a listed exception (${EXCEPT.length} listed; ${counted} texts read)`, counted > 90 && !over.length, over.join(' | '));
check(`every card title is ${TITLE} words or fewer`, !titles.length, titles.join(' | '));
{ // every id in analytics' LINES still has a line (as tools/analytics_catalogue.mjs finds them)
  const TEMPLATED = { 'swarm-${sc.tier}': ['swarm-m', 'swarm-l', 'swarm-h'], '${id}-paid': ['mason-paid'], '${id}-poor': ['mason-poor'], '${id}-stone': ['mason-stone'] };
  const ids = new Set();
  for (const f of fs.readdirSync(GAME).filter((f) => f.endsWith('.js') && f !== 'analytics.js')) {
    const src = fs.readFileSync(path.join(GAME, f), 'utf8');
    for (const m of src.matchAll(/\bsay\(\s*'([A-Za-z0-9_:.-]+)'\s*,/g)) ids.add(m[1]);
    for (const m of src.matchAll(/\bsay\(\s*`([^`]*)`\s*,/g)) for (const id of TEMPLATED[m[1]] || []) ids.add(id);
  }
  const A = await import(pathToFileURL(path.join(GAME, 'analytics.js')).href), miss = A.LINES.filter((id) => !ids.has(id)), extra = [...ids].filter((id) => !A.LINES.includes(id));
  check(`every id in analytics' LINES still has its line (${A.LINES.length})`, !miss.length && !extra.length, `missing: ${miss.join(', ') || 'none'}; not listed: ${extra.join(', ') || 'none'}`);
}

if (process.argv.includes('--words')) { console.log(failures ? `${failures} FAILED` : 'all passed'); process.exit(failures ? 1 : 0); }
// ---------------------------------------------------------------- the browser
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.png': 'image/png', '.jpg': 'image/jpeg', '.svg': 'image/svg+xml', '.webmanifest': 'application/json' };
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
const si = process.argv.indexOf('--shots'), shotDir = si > 0 ? path.resolve(process.argv[si + 1] || 'out/toasts') : null;
if (shotDir) fs.mkdirSync(shotDir, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const NOISE = /fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/;

async function open(size, look, touch) {
  const ctx = await browser.newContext({ viewport: size, ...(touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !NOISE.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript((l) => { window.__noNursery = true; window.__hold = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); localStorage.setItem('oarfish.hintlook', JSON.stringify(l)); } catch { /* */ } }, look);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game; g.setTeach(false, true); g.startRun(4242); g.run.safe = 1e9; g.sim(0.5); });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const SIZES = [['1440x900', { width: 1440, height: 900 }, false], ['844x390', { width: 844, height: 390 }, true], ['390x844', { width: 390, height: 844 }, true]];
for (const [name, size, touch] of SIZES) for (const look of ['book', 'glass']) {
  const page = await open(size, look, touch), ev = (fn, a) => page.evaluate(fn, a), at = `${name} ${look}`;
  // holds, and the clock that stops
  let s = await ev(() => {
    const g = window.__game, C = g.CARD, rule = (w, r = C) => Math.min(r.max, Math.max(r.min, r.base + r.per * w));
    const clear = () => { while (g.showing) { g.dismissCard(); g.sim(1 / 60); } };
    clear();
    g.tell('One two three four five six seven eight nine ten.', 99, { kind: 'note', title: 'A title' }); g.sim(1 / 60);
    const note = g.showing?.hold, noteWant = rule(12);
    clear(); g.tell('Short.', 2, { kind: 'warn' }); g.sim(1 / 60); const warn = g.showing?.hold, warnWant = rule(1); // (a warning with no \`while\` is a notice: timed by its words, the hand hold ignored)
    clear(); g.tell('A teaching line the code cannot see done, of some ten words here.', 3, { kind: 'teach' }); g.sim(1 / 60); const teach = g.showing?.hold, teachWant = rule(13, C.teach);
    clear(); g.tell('A notice long on purpose.', 3, { kind: 'note', keep: 20 }); g.sim(1 / 60); const kept = g.showing?.hold;
    // the clock: runs, stops paused, hidden, hunted; runs again
    clear(); g.tell('The clock runs on this one.', 0, { kind: 'note' }); g.sim(1 / 60);
    const t0 = g.hintT; g.sim(1); const t1 = g.hintT;
    g.setPaused(true); g.sim(2); const paused = g.hintT, pausedRead = g.cannotRead(); g.setPaused(false);
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); g.sim(1); const hidden = g.hintT; delete document.hidden;
    let hunted = 0; for (let i = 0; i < 60; i++) { g.run.hunted = 5; g.sim(1 / 60); } hunted = g.hintT;
    g.run.hunted = 0; g.sim(0.5); const after = g.hintT;
    return { C: { base: C.base, per: C.per, min: C.min, max: C.max }, note, noteWant, warn, warnWant, teach, teachWant, kept, t0: +t0.toFixed(2), t1: +t1.toFixed(2), paused: +paused.toFixed(2), pausedRead, hidden: +hidden.toFixed(2), hunted: +hunted.toFixed(2), after: +after.toFixed(2) };
  });
  check(`${at}: holds follow the rule (a notice clamp(${s.C.base} + ${s.C.per} a word, ${s.C.min}, ${s.C.max}), g.CARD's numbers; a teaching line the code cannot see done more generous; a hand hold only as keep)`, Math.abs(s.note - s.noteWant) < 1e-6 && Math.abs(s.warn - s.warnWant) < 1e-6 && Math.abs(s.teach - s.teachWant) < 1e-6 && s.teach > s.note && s.kept === 20, JSON.stringify(s));
  check(`${at}: a notice's clock runs, stops while paused, while the tab is hidden and while something hunts the fish, then runs again`, s.t0 - s.t1 > 0.9 && s.paused === s.t1 && s.pausedRead && s.hidden === s.paused && s.hunted === s.hidden && s.hunted - s.after > 0.4, JSON.stringify(s));
  // a lesson, a warning, and waiting 1.5 s
  s = await ev(() => {
    const g = window.__game, clear = () => { while (g.showing) { g.dismissCard(); g.sim(1 / 60); } }; clear();
    window.__done = false; g.tell('Do the thing.', 9, { kind: 'teach', while: () => !window.__done }); g.sim(1 / 60);
    const how = g.showing?.how; g.sim(30); const stays = g.showing?.text === 'Do the thing.'; window.__done = true; g.sim(2 / 60); const gone = !g.showing && !document.getElementById('toast').classList.contains('on');
    window.__danger = true; g.tell('A danger still true.', 3, { kind: 'warn', while: () => window.__danger }); g.sim(1 / 60); const whow = g.showing?.how; g.sim(15); const wstays = g.showing?.text === 'A danger still true.'; window.__danger = false; g.sim(2 / 60); const wgone = !g.showing;
    const least = g.CARD.least; // (its numbers from g.CARD: the holds were doubled on the owner's word, 4 Dec)
    g.tell('First card.', 0, { kind: 'teach' }); g.sim(least / 3); g.tell('Second card.', 0, { kind: 'note' }); g.sim(1 / 60); const waits = g.showing?.text; g.sim(least * 2 / 3 + 0.1); const then = g.showing?.text;
    clear(); g.tell('First card again.', 0, { kind: 'teach' }); g.sim(0.2); g.tell('A warning.', 0, { kind: 'warn' }); g.sim(1 / 60); const warnNow = g.showing?.text, warnHold = g.showing?.hold; g.sim(warnHold + 0.3); const backAfter = g.showing?.text;
    return { least, warnHold, how, stays, gone, whow, wstays, wgone, waits, then, warnNow, backAfter };
  });
  check(`${at}: a lesson (a \`while\`) stays with no clock until it is done, and leaves when it is; a warning stays while it is true`, s.how === 'lesson' && s.stays && s.gone && s.whow === 'warning' && s.wstays && s.wgone, JSON.stringify(s));
  check(`${at}: a new card waits until the one showing has been up ${s.least} s (g.CARD.least); a warning cuts at once, and what it cut comes back after it`, s.waits === 'First card.' && s.then === 'Second card.' && s.warnNow === 'A warning.' && s.backAfter === 'First card again.', JSON.stringify(s));
  // no countdown by default; the switch brings it back, on timed cards only
  s = await ev(() => {
    const g = window.__game, d = (sel) => getComputedStyle(document.querySelector(sel)).display; while (g.showing) { g.dismissCard(); g.sim(1 / 60); }
    g.tell('A timed notice.', 0, { kind: 'note' }); g.sim(0.3); const def = d('#toast .time'), name = g.cardTimer.name();
    g.cardTimer.set('hairline'); const on = d('#toast .time');
    g.tell('A held lesson.', 0, { kind: 'teach', while: () => true }); g.sim(1.8); const held = d('#toast .time'), heldText = g.showing?.text;
    g.dismissCard(); g.cardTimer.set('hidden'); g.sim(0.1);
    return { def, name, on, held, heldText, off: d('#toast .time') };
  });
  check(`${at}: no countdown shows by default; "Card timer: hairline" shows it on a timed card, never on a held one`, s.def === 'none' && s.name === 'hidden' && s.on !== 'none' && s.held === 'none' && s.heldText === 'A held lesson.', JSON.stringify(s));
  // dismissed by hand: a click (pointer free) or a tap; it neither steers nor looks
  await ev(() => { const g = window.__game; while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell('Tap or click me away.', 0, { kind: 'note', title: 'A card' }); g.sim(0.4); });
  await frame(page);
  const box = await ev(() => { const r = document.getElementById('toast').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, h: r.height, l: r.left, r: r.right, t: r.top, b: r.bottom, vw: innerWidth, vh: innerHeight }; });
  if (shotDir) await page.screenshot({ path: path.join(shotDir, `card-${name}-${look}.png`) });
  const before = await ev(() => { const g = window.__game; return { yaw: g.cam.yaw, pitch: g.cam.pitch, x: g.rig.pos.x, z: g.rig.pos.z }; });
  if (touch) await page.touchscreen.tap(box.x, box.y); else await page.mouse.click(box.x, box.y);
  s = await ev((b) => { const g = window.__game; g.sim(0.3); return { on: document.getElementById('toast').classList.contains('on'), showing: g.showing?.text || null, dyaw: Math.abs(g.cam.yaw - b.yaw), dpitch: Math.abs(g.cam.pitch - b.pitch), moved: Math.hypot(g.rig.pos.x - b.x, g.rig.pos.z - b.z), roles: g.touch.roles?.() || null, locked: g.look.locked }; }, before);
  check(`${at}: the card sits inside the window, and a ${touch ? 'tap' : 'click'} on it puts it away without steering, looking or taking the mouse`, box.w > 0 && box.l >= 0 && box.r <= box.vw && box.t >= 0 && box.b <= box.vh && !s.on && !s.showing && s.dyaw < 1e-3 && s.dpitch < 1e-3 && s.moved < 0.6 && !s.locked && !(s.roles && (s.roles.stick || s.roles.look?.length || s.roles.live?.length || s.roles.pinch)), JSON.stringify({ box, ...s }));
  // "Said this dive" on the pause leaf
  s = await ev(() => {
    const g = window.__game; while (g.showing) { g.dismissCard(); g.sim(1 / 60); }
    const said = ['Grow longer first. Each shell needs 3 segments to ride on.', 'Dash into the jar to break it: tap Shift.', 'A bite knocks discs loose. Swim back through them before they fade.'];
    g.tell(said[0], 0, { kind: 'note' }); g.sim(2); g.tell(said[1], 0, { kind: 'teach', title: 'The jar' }); g.sim(2); g.tell(said[2], 0, { kind: 'warn' }); g.sim(2);
    g.tell(said[2], 0, { kind: 'warn' }); g.sim(2); // a warning said again is listed once
    g.setPaused(true); window.__leaf.show('dive', true); window.__leaf.refresh(true);
    const items = [...document.querySelectorAll('#lf-said li')].map((li) => li.textContent);
    const list = document.getElementById('lf-said'), cap = document.querySelector('.lf-said-cap'); list.scrollIntoView?.({ block: 'nearest' });
    const r = list.getBoundingClientRect(), marked = list.querySelectorAll('.kw').length;
    // marked words, quiet (the default): at most one mark an entry, a term once in the list, never the entry's title's word, the words as said
    const lis = [...list.querySelectorAll('li')], q = lis.map((li) => [...li.querySelectorAll('.kw-q')].map((e) => [...e.classList].find((c) => /^kw-(?!q$)/.test(c)).slice(3)));
    const plain = lis.map((li) => li.querySelector('p')?.textContent.replace(/^[^.]*\.\s/, (m) => (li.querySelector('p b') ? '' : m)));
    const quiet = { on: document.documentElement.classList.contains('kw-quiet'), q, once: q.every((x) => x.length <= 1), unique: new Set(q.flat()).size === q.flat().length, words: said.every((t) => plain.some((p) => p === t)) };
    return { items, n: g.saidLog.length, first: g.saidLog[0]?.text, band: g.saidLog[0]?.band, shown: r.width > 0 && r.height > 0 && getComputedStyle(cap).display !== 'none', marked, quiet, want: said };
  });
  check(`${at}: marked words in "Said this dive" are quiet by default: one mark an entry at most, a term marked once in the list, the words as they were said`, s.quiet.on && s.quiet.once && s.quiet.unique && s.quiet.words && s.quiet.q.flat().length >= 1, JSON.stringify(s.quiet));
  check(`${at}: "Said this dive" on the pause leaf lists what was shown, newest first, with its band and its terms marked; a warning once`, s.n >= 3 && s.first === s.want[2] && s.items[0].includes(s.want[2]) && s.items.some((t) => t.includes(s.want[0])) && s.items.filter((t) => t.includes('discs loose')).length === 1 && !!s.band && s.items[0].includes(s.band) && s.marked >= 2 && s.shown, JSON.stringify(s));
  if (shotDir) { await frame(page); await page.screenshot({ path: path.join(shotDir, `said-${name}-${look}.png`) }); }
  await page.context().close();
}
await browser.close(); server.close();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exitCode = failures ? 1 : 0;
