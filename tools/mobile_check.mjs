// tools/mobile_check.mjs: the dive on phones and tablets (the mobile pass, 2 Dec; game/touch.js). EMULATED touch only (Chrome's device metrics,
// its touch events through CDP Input.dispatchTouchEvent, its safe-area override): this proves reach, overlap, the multi-touch logic and the
// safe areas, not how it feels in the hand, and not Safari.
//   node tools/mobile_check.mjs [--shots dir] [--only checks|shots|demo|turn]   (demo: the phone demo's sections 6 to 8 alone; turn: the upright chip as a visitor meets it, logged and photographed)      (under the lock: flock -w 7200 /tmp/oarfish-heavy.lock …)
//   GAME_ROOT=<another checkout> node tools/mobile_check.mjs --only shots --shots dir   photographs that checkout ("before"), no checks
// Checks, at five sizes in both orientations (iPhone 14 390x844, iPhone 14 Pro Max 430x932, a small Android 360x640, a Pixel 412x915, an iPad
// 768x1024), with the notch and home bar emulated where the device has them: every control inside the safe area and at least 48 px, 8 px between
// the buttons, none over the middle of the screen, the caption or the scale bar; the page cannot scroll. Then: steering + a button + looking at
// once, touches that start on a button, touchcancel, a pinch, the two-at-once pinch, the stick's dead zone and rim and the look's speed, the
// Wrap button, the whole-screen slip shown once (iPhone and Android words), standalone laid out, the manifest and its icons, the teaching chips on touch.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.resolve(import.meta.dirname, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.woff2': 'font/woff2', '.jpg': 'image/jpeg' };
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
const shots = arg('--shots', null), only = arg('--only', null), doChecks = only !== 'shots', before = !!process.env.GAME_ROOT;
if (shots) fs.mkdirSync(shots, { recursive: true });
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const UA = {
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
  ipad: 'Mozilla/5.0 (iPad; CPU OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
};
// the devices: portrait size, the insets an iPhone gives (portrait and landscape), its user agent
const DEVICES = [
  { name: 'iPhone 14', w: 390, h: 844, ua: 'iphone', port: { top: 47, bottom: 34, left: 0, right: 0 }, land: { top: 0, bottom: 21, left: 47, right: 47 } },
  { name: 'iPhone 14 Pro Max', w: 430, h: 932, ua: 'iphone', port: { top: 59, bottom: 34, left: 0, right: 0 }, land: { top: 0, bottom: 21, left: 59, right: 59 } },
  { name: 'small Android', w: 360, h: 640, ua: 'android', port: { top: 24, bottom: 0, left: 0, right: 0 }, land: { top: 0, bottom: 0, left: 24, right: 0 } },
  { name: 'Pixel', w: 412, h: 915, ua: 'android', port: { top: 0, bottom: 0, left: 0, right: 0 }, land: { top: 0, bottom: 0, left: 0, right: 0 } },
  { name: 'iPad', w: 768, h: 1024, ua: 'ipad', port: { top: 24, bottom: 20, left: 0, right: 0 }, land: { top: 24, bottom: 20, left: 0, right: 0 } },
];

async function open(dev, { landscape = true, query = '', init = [], standalone = false, dpr = 1, nursery = false, notDriven = false } = {}) {
  const w = landscape ? dev.h : dev.w, h = landscape ? dev.w : dev.h;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: true, hasTouch: true, deviceScaleFactor: dpr, userAgent: UA[dev.ua] });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  if (!nursery) await page.addInitScript(() => { window.__noNursery = true; });
  if (notDriven) await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { configurable: true, get: () => false }); }); // as a player's browser says: the front page, the note and the slip as a visitor meets them
  for (const f of init) await page.addInitScript(f);
  const cdp = await ctx.newCDPSession(page);
  const insets = landscape ? dev.land : dev.port;
  let emulated = false;
  try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets }); emulated = true; } catch { /* an older Chrome: the insets are put in by hand below */ }
  if (standalone) await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'standalone', { configurable: true, get: () => true }); const mm = window.matchMedia.bind(window); window.matchMedia = (q) => (/display-mode: (standalone|fullscreen)/.test(q) ? { matches: true, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} } : mm(q)); }); // (what an iPhone's home-screen web app says)
  if (standalone) try { await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'display-mode', value: 'standalone' }] }); } catch (e) { console.log('display-mode not emulated:', e.message); }
  await page.goto(url + query, { waitUntil: 'domcontentloaded' });
  if (!emulated) await page.addStyleTag({ content: `:root { --sat: ${insets.top}px !important; --sar: ${insets.right}px !important; --sab: ${insets.bottom}px !important; --sal: ${insets.left}px !important; }` });
  return { page, ctx, cdp, ev: (fn, a) => page.evaluate(fn, a), insets, w, h, emulated };
}
const ready = (page) => page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
// touches through CDP (Chrome makes the pointer events from them, as on a phone)
const touch = (cdp) => {
  const live = new Map();
  const send = async (type, changed) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' || type === 'touchCancel' ? [...live.values()] : [...live.values()] });
  return {
    async down(id, x, y) { live.set(id, { x, y, id, radiusX: 8, radiusY: 8, force: 1 }); await send('touchStart'); },
    async downTwo(a, b) { for (const [id, x, y] of [a, b]) live.set(id, { x, y, id, radiusX: 8, radiusY: 8, force: 1 }); await send('touchStart'); }, // two fingers in one event (together)
    async move(id, x, y, steps = 4) { const p = live.get(id), x0 = p.x, y0 = p.y; for (let i = 1; i <= steps; i++) { p.x = x0 + ((x - x0) * i) / steps; p.y = y0 + ((y - y0) * i) / steps; await send('touchMove'); await sleep(16); } },
    // (measured here: a touchEnd releases the points it lists, whatever the CDP notes say)
    async up(id) { const p = live.get(id); live.delete(id); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [p] }); return p; }, // (this Chrome releases the points a touchEnd lists)
    async cancel() { live.clear(); await cdp.send('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] }); },
  };
};

// ---- the layout at one size: every control in the safe area, big enough, apart, and clear of the middle, the caption and the scale bar
async function layout(o, label) {
  const r = await o.ev((ins) => {
    const g = window.__game; const act = document.getElementById('btn-act'); act.hidden = false; act.textContent = 'Buy';
    const W = innerWidth, H = innerHeight, box = (el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, id: el.id || el.className }; };
    const shown = (el) => el && el.offsetParent !== null && getComputedStyle(el).display !== 'none' && getComputedStyle(el).visibility !== 'hidden';
    const ctrls = ['btn-dash', 'btn-wrap', 'btn-rise', 'btn-dive', 'btn-shed', 'btn-act', 'btn-pause', 'btn-skip', 'btn-fs'].map((id) => document.getElementById(id)).filter(shown).map(box);
    const texts = [document.querySelector('.book'), document.getElementById('scale')].filter(shown).map(box);
    const ink = (el) => { const rg = document.createRange(); rg.selectNodeContents(el); const b = rg.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom, w: b.width, h: b.height, id: el.id || el.tagName }; };
    const lines = [...document.querySelectorAll('.foot .caption b, .foot .caption i, #len, #zone, #zone-depth')].filter(shown).map(ink); // the words themselves, not their boxes (the caption's and the title's are the whole width)
    const safe = { l: ins.left, t: ins.top, r: W - ins.right, b: H - ins.bottom };
    const inside = (b) => b.l >= safe.l - 0.5 && b.t >= safe.t - 0.5 && b.r <= safe.r + 0.5 && b.b <= safe.b + 0.5;
    const gap = (a, b) => Math.max(b.l - a.r, a.l - b.r, b.t - a.b, a.t - b.b);
    const round = (a) => a.id.startsWith('btn-') && ['btn-pause', 'btn-skip', 'btn-fs'].indexOf(a.id) < 0;
    const cgap = (a, b) => (round(a) && round(b) ? Math.hypot((a.l + a.r) / 2 - (b.l + b.r) / 2, (a.t + a.b) / 2 - (b.t + b.b) / 2) - a.w / 2 - b.w / 2 : gap(a, b));
    const middle = { l: W * 0.4, r: W * 0.6, t: H * 0.38, b: H * 0.62 }; // where the fish is: the camera keeps it at the middle
    const out = ctrls.filter((b) => !inside(b)).map((b) => b.id), small = ctrls.filter((b) => Math.min(b.w, b.h) < 47.5).map((b) => `${b.id} ${b.w.toFixed(0)}x${b.h.toFixed(0)}`);
    const close = []; for (let i = 0; i < ctrls.length; i++) for (let j = i + 1; j < ctrls.length; j++) { const d = cgap(ctrls[i], ctrls[j]); if (d < 8) close.push(`${ctrls[i].id}/${ctrls[j].id} ${d.toFixed(0)}`); }
    const overMiddle = ctrls.filter((b) => gap(b, middle) < 0).map((b) => b.id);
    const overWords = []; for (const c of ctrls) for (const t of lines) if (gap(c, t) < 0) overWords.push(`${c.id}/${t.id}`);
    const textOut = [...texts, ...lines].filter((b) => !inside(b)).map((b) => b.id);
    // the page must not scroll
    scrollTo(0, 400); document.body.scrollTop = 400; const scrolled = scrollY || document.scrollingElement.scrollTop || document.body.scrollTop; scrollTo(0, 0);
    const over = { x: document.documentElement.scrollWidth - W, y: document.documentElement.scrollHeight - H };
    const stage = box(document.getElementById('stage'));
    act.hidden = true;
    return { W, H, out, small, close, overMiddle, overWords, textOut, scrolled, over, stage: [stage.w, stage.h], n: ctrls.length, ids: ctrls.map((b) => b.id).join(',') };
  }, o.insets);
  check(`${label}: every control (${r.n}) inside the safe area, at least 48 px, 8 px apart, none over the middle or the caption's words; the words inside the safe area`,
    !r.out.length && !r.small.length && !r.close.length && !r.overMiddle.length && !r.overWords.length && !r.textOut.length, JSON.stringify({ out: r.out, small: r.small, close: r.close, middle: r.overMiddle, words: r.overWords, textOut: r.textOut }));
  check(`${label}: the page fills the screen and cannot scroll`, !r.scrolled && r.over.x <= 0 && r.over.y <= 0 && Math.abs(r.stage[0] - r.W) < 1 && Math.abs(r.stage[1] - r.H) < 1, JSON.stringify({ scrolled: r.scrolled, over: r.over, stage: r.stage, W: r.W, H: r.H }));
  return r;
}

// ---- photographs for the sheet: the reach zones drawn over the dive (the left half for the stick, the right thumb's arc), optional
const zones = (ev, on) => ev((on) => { document.getElementById('zones')?.remove(); if (!on) return;
  const z = document.createElement('div'); z.id = 'zones'; z.style.cssText = 'position:fixed;inset:0;z-index:20;pointer-events:none';
  const W = innerWidth, H = innerHeight, R = Math.min(W, H) * 0.62, lefty = document.documentElement.classList.contains('lefty');
  z.innerHTML = `<div style="position:absolute;left:0;top:0;width:${W / 2}px;height:${H}px;background:rgba(244,164,185,0.10);border-right:1px dashed rgba(244,164,185,.6)"><span style="position:absolute;left:14px;top:46%;font:600 12px sans-serif;color:#f4a4b9">left thumb: the stick lands where it touches</span></div>
    <div style="position:absolute;right:${-R * 0.35}px;bottom:${-R * 0.35}px;width:${R}px;height:${R}px;border-radius:50%;border:2px dashed rgba(243,194,76,.8);background:rgba(243,194,76,.08)"></div>
    <span style="position:absolute;right:14px;top:${H * 0.30}px;font:600 12px sans-serif;color:#f3c24c">right thumb: easy reach (the arc); drag elsewhere looks</span>`;
  document.body.append(z); }, on);
const snap = async (o, name) => { if (shots) await o.page.screenshot({ path: path.join(shots, `${before ? 'before-' : ''}${name}.png`) }); };


// ================= 0. the turn-your-phone chip, as a visitor meets it (Part 2 of the phone demo, 4 Dec). EMULATED: Chrome with an iPhone's size,
// pixel ratio 3, user agent, insets and touch; navigator.webdriver hidden, so the front page, the note and (before) the slip show as they would.
// Upright, on two iPhone sizes, arriving with ?title=0 and from the front page, with the early note (a first visit) and without it (a return).
// Logs the chip's state and what lies over it every ~0.35 s; photographs it. `--only turn` runs this alone (GAME_ROOT: another checkout, "before").
const TURN_DEVS = [DEVICES[0], { name: 'iPhone 15', w: 393, h: 852, ua: 'iphone', port: { top: 59, bottom: 34, left: 0, right: 0 }, land: { top: 0, bottom: 21, left: 59, right: 59 } }];
async function turnVisit(dev, { front, note, secs = 11, tag }) {
  const o = await open(dev, { landscape: false, dpr: 3, nursery: true, notDriven: true, query: front ? '' : '?title=0', init: note ? [] : [() => { localStorage.setItem('oarfish.early', '2026-12-01'); }] });
  const t = touch(o.cdp), ev = o.ev, T0 = Date.now(); const log = [];
  if (front) {
    await o.page.waitForFunction('window.__front?.ready === true', null, { timeout: 180000 }); await sleep(1200);
    await t.down(90, 200, 600); await t.up(90); await sleep(1600);
    const d = await ev(() => { const b = document.querySelector('#front .menu button.dive').getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2]; });
    await t.down(91, d[0], d[1]); await t.up(91);
  } else await ready(o.page);
  if (note) {
    await o.page.waitForFunction('window.__game?.early?.open === true', null, { timeout: 120000 }).catch(() => {}); await sleep(900);
    await snap(o, `turn-${tag}-note`);
    const d = await ev(() => { const b = document.querySelector('.early-note [data-early="dive"]'); if (!b) return null; const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    if (d) { await t.down(92, d[0], d[1]); await t.up(92); }
  }
  const at0 = Date.now(); let shot = 0, dive = 0, seen = false;
  // (sampled for `secs` real seconds, and on until the dive's own clock has run 5 s or 70 s have passed: in this software renderer the dive's
  // clock, which the band's title card runs on, goes about four times slower than the wall's)
  while (Date.now() - at0 < secs * 1000 || (dive < 5 && Date.now() - at0 < 70000)) {
    const s = await ev(() => {
      const el = document.getElementById('turn-line') || document.getElementById('turn-chip'); const g = window.__game;
      const r = el?.getBoundingClientRect(), on = !!el && (el.classList.contains('on')) && getComputedStyle(el).display !== 'none';
      const op = el ? +getComputedStyle(el).opacity : 0;
      const hit = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      const over = [];
      const cands = [['title .where', document.querySelector('.where')], ['zone card', document.querySelector('#card.on #card-name')], ['message card', document.querySelector('#toast.on')], ['chip', document.querySelector('#prompt.on .in')],
        ['slip', document.querySelector('#phone-hint.on')], ['front page', document.querySelector('#front:not([hidden])')], ['note', document.querySelector('#pause.early .early-note')], ['pause', document.querySelector('#stage.paused #pause .leaf')]];
      if (r && r.width) for (const [n, c] of cands) { if (!c) continue; const b = c.getBoundingClientRect(); if (b.width && hit(r, b) && +getComputedStyle(c).opacity > 0.05) over.push(n); }
      return { on, op: +op.toFixed(2), top: r ? Math.round(r.top) : null, bot: r ? Math.round(r.bottom) : null, over, run: g?.run?.time?.toFixed?.(1), state: g?.run?.state, paused: !!g?.paused, front: window.__front?.state || '-', card: document.getElementById('card')?.classList.contains('on'), W: innerWidth, H: innerHeight };
    });
    dive = +s.run || 0;
    log.push(`${((Date.now() - at0) / 1000).toFixed(1)}s ${s.on ? 'ON ' : 'off'} op${s.op} y${s.top}-${s.bot} run ${s.run} ${s.state}${s.paused ? ' paused' : ''} front ${s.front}${s.card ? ' card' : ''}${s.over.length ? ' UNDER ' + s.over.join('+') : ''}`);
    if ((shot === 0 && Date.now() - at0 > 600) || (shot === 1 && Date.now() - at0 > 3200)) { await snap(o, `turn-${tag}-${shot}`); shot++; }
    if (s.on && s.op > 0.9 && !seen) { seen = true; await snap(o, `turn-${tag}-shown`); }
    await sleep(250);
  }
  console.log(`--- ${dev.name} ${o.w}x${o.h} dpr3 ${front ? 'from the front page' : '?title=0'}, ${note ? 'first visit (the note)' : 'returning (no note)'}:\n  ` + log.join('\n  '));
  return { o, t, log };
}
if (only === 'turn') {
  for (const dev of TURN_DEVS) for (const front of [false, true]) for (const note of [true, false]) {
    if (process.env.TURN_ONE && dev !== TURN_DEVS[0]) continue;
    const tag = `${dev.w}-${front ? 'front' : 't0'}-${note ? 'note' : 'back'}`;
    const { o } = await turnVisit(dev, { front, note, tag, secs: dev === TURN_DEVS[0] ? 11 : 8 }); await o.ctx.close();
  }
  await browser.close(); server.close(); process.exit(0);
}

const T0 = Date.now();
if (only !== 'demo') { // (--only demo: sections 6 to 8 alone, the phone demo's)
// ================= 1. the five devices, both ways round, in a dive
for (const dev of DEVICES) {
  for (const landscape of [true, false]) {
    if (!doChecks && !shots) continue;
    if (!doChecks && !['iPhone 14', 'small Android', 'iPad'].includes(dev.name)) continue;
    const o = await open(dev, { landscape }); await ready(o.page);
    await o.ev(() => { window.__game.startRun(4242); }); await sleep(1500);
    const label = `${dev.name} ${landscape ? 'landscape' : 'portrait'} ${o.w}x${o.h}${o.emulated ? '' : ' (insets by hand)'}`;
    if (doChecks && !before) await layout(o, label);
    if (shots) { await zones(o.ev, dev.name === 'iPhone 14' && landscape); await snap(o, `dive-${dev.name.replace(/ /g, '')}-${landscape ? 'land' : 'port'}`); await zones(o.ev, false); }
    await o.ctx.close();
  }
}
console.log(`(layouts: ${((Date.now() - T0) / 1000).toFixed(0)} s)`);

// ================= 2. the thumbs, on an iPhone 14 on its side
{ const dev = DEVICES[0]; const o = await open(dev, { landscape: true }); await ready(o.page);
  const t = touch(o.cdp), ev = o.ev;
  await ev(() => { const g = window.__game; g.startRun(4242); g.run.safe = 1e9; }); await sleep(1200);
  const c = await ev(() => { const r = (id) => { const b = document.getElementById(id)?.getBoundingClientRect(); return b ? [b.left + b.width / 2, b.top + b.height / 2] : null; }; return { dash: r('btn-dash'), rise: r('btn-rise'), wrap: r('btn-wrap'), W: innerWidth, H: innerHeight }; });
  if (!before && doChecks) {
    const st = () => ev(() => { const g = window.__game, s = g.touch.stick, i = g.readInput(0); return { id: s.id, x: +s.x.toFixed(3), y: +s.y.toFixed(3), mag: +s.mag.toFixed(3), yaw: +g.cam.yaw.toFixed(4), zoom: +g.cam.zoom.toFixed(3), dash: g.held.dash, wrap: g.held.wrap, rise: g.held.rise, dashOn: document.getElementById('btn-dash').classList.contains('on'), dir: i.dir ? [+i.dir.x.toFixed(2), +i.dir.z.toFixed(2)] : null, amount: +i.amount.toFixed(2), sprint: i.sprint, coil: i.coil, active: g.touch.active(), pic: document.getElementById('stick').classList.contains('on') }; });
    // the stick: lands where the thumb does; a dead zone; the rim
    await t.down(1, 200, 280); await sleep(60); let a = await st();
    await t.move(1, 205, 280, 2); await sleep(40); const dead = await st();
    await t.move(1, 200 + 58, 280, 3); await sleep(40); const rim = await st();
    await t.move(1, 200 + 29 + 0.07 * 58, 280, 3); await sleep(40); const half = await st();
    check('the left half\'s first finger is a stick where it landed: shown, nothing asked of the fish yet', a.id !== null && a.pic && a.mag === 0 && !a.dir, JSON.stringify(a));
    check('a push inside the dead zone (5 px of 58) asks nothing; to the rim asks the whole swim to the right of the view; half way, about half', dead.mag === 0 && !dead.dir && rim.mag === 1 && rim.x === 1 && rim.dir && rim.amount === 1 && half.mag > 0.4 && half.mag < 0.65, JSON.stringify({ dead, rim, half }));
    await t.move(1, 200 + 160, 280, 4); await sleep(40); const past = await st();
    const ring = await ev(() => document.getElementById('stick').style.transform);
    check('pushed past the rim, the ring follows the thumb (the stick stays full)', past.mag === 1 && /translate\(2[89]\d|translate\(3\d\d/.test(ring), ring);
    // steering + a button + looking, all at once
    const yaw0 = (await st()).yaw;
    await t.down(2, c.dash[0], c.dash[1]); await sleep(60); const both = await st();
    await t.down(3, c.W * 0.62, c.H * 0.3); await t.move(3, c.W * 0.62 + 120, c.H * 0.3, 6); await sleep(400); const all3 = await st();
    check('steering, Dash held and the right thumb looking, at once: the stick holds, Dash is held (and lit), the view turns', all3.mag === 1 && all3.dash && all3.dashOn && all3.sprint && Math.abs(all3.yaw - yaw0) > 0.3 && both.dash, JSON.stringify({ yaw0, all3 }));
    const perPx = Math.abs(all3.yaw - yaw0) / 120;
    check(`the look's speed is sane: ${perPx.toFixed(4)} rad a px (${(perPx * c.W / 2).toFixed(2)} rad for a drag across the right half)`, perPx > 0.003 && perPx < 0.01);
    await t.up(2); await sleep(60); const noDash = await st();
    check('letting go of Dash lets go of it, the stick and the look still held', !noDash.dash && !noDash.dashOn && noDash.mag === 1, JSON.stringify(noDash));
    await t.cancel(); await sleep(80); const cancelled = await st();
    check('a touchcancel lets go of everything: no stick, nothing held, the fish asked for nothing', cancelled.id === null && !cancelled.active && !cancelled.dir && !cancelled.dash && !cancelled.pic, JSON.stringify(cancelled));
    // a touch that starts on a button never steers or looks
    const y1 = (await st()).yaw;
    await t.down(4, c.rise[0], c.rise[1]); await t.move(4, c.W * 0.5, c.H * 0.5, 5); await sleep(200); const slid = await st();
    check('a touch that starts on Rise and slides over the water still holds Rise, and neither steers nor looks', slid.rise && slid.id === null && !slid.dir && Math.abs(slid.yaw - y1) < 1e-3, JSON.stringify(slid));
    await t.up(4); await sleep(60); check('…and let go there, Rise is let go', !(await st()).rise);
    // Wrap: held, a coil
    await t.down(5, c.wrap[0], c.wrap[1]); await sleep(60); const wr = await st(); await t.up(5); await sleep(40);
    check('Wrap held asks for a coil (the side picked for you), as a controller\'s wrap button does', wr.wrap && wr.coil !== 0, JSON.stringify(wr));
    // a pinch on the right half zooms; two fingers down together on the left are a pinch, not a stick
    const z0 = (await st()).zoom;
    await t.downTwo([6, c.W * 0.5, c.H * 0.3], [7, c.W * 0.62, c.H * 0.3]); await t.move(7, c.W * 0.76, c.H * 0.3, 5); await sleep(60); const z1 = (await st()).zoom; await t.up(7); await t.up(6);
    check('two fingers landing together close by on the water, spread, zoom in', z1 < z0 - 0.05, JSON.stringify({ z0, z1 }));
    await t.downTwo([8, 150, 200], [9, 260, 200]); await t.move(9, 150, 200, 4); await sleep(60); const pz = await st(); await t.cancel();
    check('two fingers that land together on the left half pinch (zoom out), and make no stick', pz.id === null && pz.zoom > z1 + 0.05, JSON.stringify(pz));
    // lost: a hidden tab or a lost focus lets go
    await t.down(10, 200, 280); await t.move(10, 270, 280, 3); await ev(() => window.dispatchEvent(new Event('blur'))); await sleep(40); const blurred = await st(); await t.cancel();
    check('the window losing focus lets go of the stick', blurred.id === null && blurred.mag === 0, JSON.stringify(blurred));
    // pause: nothing held through it
    await t.down(11, c.dash[0], c.dash[1]); await sleep(40); await ev(() => window.__game.setPaused(true)); const p = await st(); await ev(() => window.__game.setPaused(false)); await t.cancel();
    check('a pause lets go of a held button and its light', !p.dash && !p.dashOn, JSON.stringify(p));
    // the fish really swims where the stick says, relative to the view
    await ev(() => { const g = window.__game; g.cam.yaw = 0; }); await t.down(12, 200, 280); await t.move(12, 200, 280 - 70, 3);
    const p0 = await ev(() => ({ x: window.__game.rig.pos.x, z: window.__game.rig.pos.z, yaw: window.__game.cam.yaw })); await sleep(1500);
    const p1 = await ev(() => ({ x: window.__game.rig.pos.x, z: window.__game.rig.pos.z })); await t.cancel();
    const fx = -Math.sin(p0.yaw), fz = -Math.cos(p0.yaw), along = (p1.x - p0.x) * fx + (p1.z - p0.z) * fz;
    check('the stick pushed up swims the fish away from the viewer (into the screen), as W does', along > 0.8, JSON.stringify({ along: +along.toFixed(2) }));
    // idle: the buttons fade a little, and come back at a touch
    await sleep(4600); const idle = await ev(() => document.querySelector('.depth').classList.contains('idle'));
    await t.down(13, c.W * 0.6, c.H * 0.4); await sleep(60); const woke = await ev(() => document.querySelector('.depth').classList.contains('idle')); await t.cancel();
    check('the buttons fade a little after 4 s untouched and come back at a touch', idle && !woke, JSON.stringify({ idle, woke }));
    // left-handed: everything mirrored
    const lefty = await ev(() => { const g = window.__game; window.__leaf?.show?.('settings'); const box = document.getElementById('f-lefty'); box.checked = true; box.dispatchEvent(new Event('change')); const d = document.getElementById('btn-dash').getBoundingClientRect(); return { on: document.documentElement.classList.contains('lefty'), dashX: d.left + d.width / 2, W: innerWidth, saved: localStorage.getItem('oarfish.touch') }; });
    await t.down(14, c.W - 200, 280); await t.move(14, c.W - 140, 280, 3); await sleep(40); const ls = await st(); await t.cancel();
    if (shots) { await zones(ev, false); await snap(o, 'lefty'); }
    await ev(() => { const box = document.getElementById('f-lefty'); box.checked = false; box.dispatchEvent(new Event('change')); });
    check('left-handed puts Dash under the left thumb and the stick under the right, and is kept', lefty.on && lefty.dashX < lefty.W / 3 && ls.id !== null && ls.x > 0.9 && /lefty":true/.test(lefty.saved), JSON.stringify({ lefty, ls }));
    // the chips on touch
    const chip = await ev(() => { const g = window.__game; g.setTeach(true, true); g.startRun(4242); return true; });
  }
  if (shots) { // the stick and the look in use, with the zones
    await ev(() => { const g = window.__game; g.startRun(4242); g.run.safe = 1e9; }); await sleep(800);
    await t.down(1, 190, 270); await t.move(1, 235, 245, 3); await t.down(2, c.W * 0.62, c.H * 0.35); await t.move(2, c.W * 0.62 + 40, c.H * 0.35, 3);
    if (!before) await ev(() => { const b = document.getElementById('btn-dash'); b.classList.add('on'); });
    await zones(ev, true); await snap(o, 'thumbs'); await zones(ev, false); await t.cancel();
    await ev(() => window.__game.setPaused(true)); await sleep(500); await snap(o, 'pause');
    await ev(() => window.__game.openNote(true)); await sleep(500); await snap(o, 'feedback'); await ev(() => { window.__game.openNote(false); window.__game.setPaused(false); });
  }
  await o.ctx.close(); }

// ================= 3. the teaching chips on touch (the nursery's first lessons)
if (doChecks && !before) {
  const o = await open(DEVICES[0], { landscape: true, init: [() => { window.__noNursery = false; }] }); await ready(o.page);
  const r = await o.ev(async () => { const g = window.__game, chip = () => (document.getElementById('prompt').classList.contains('on') ? document.getElementById('prompt').textContent : '');
    g.setTeach(true, true); g.startRun(4242); for (let i = 0; i < 40; i++) g.sim(0.1, null); await new Promise((r) => setTimeout(r, 120)); g.sim(1 / 60);
    const swim = chip(); const lk = g.tut.look; g.tut.look = 1; g.sim(1 / 60); const look = chip(); return { swim, look, lk, step: g.tut.step }; });
  check('on a phone the movement lesson has its chip: "Left thumb swim"; the look lesson says the mechanic: "Left thumb swims · Any other finger looks around"', r.swim === 'Left thumbswim' && r.look === 'Left thumbswims·Any other fingerlooks around', JSON.stringify(r));
  const words = await o.ev(() => { const g = window.__game; return { line: document.querySelector('#keys .note')?.textContent || '', btns: [...document.querySelectorAll('.depth button')].map((b) => b.textContent).join(',') }; });
  check('the buttons read Rise, Dive, Wrap, Shed, Dash (and the trade or bribe word when in reach)', /Rise,Dive,Wrap,Shed,Dash/.test(words.btns), words.btns);
  await o.ctx.close();
}

// ================= 4. the whole-screen slip, once; standalone; the early note and the front page on a phone
if (doChecks && !before) {
  for (const dev of [DEVICES[0], DEVICES[3]]) { // the whole-screen slip is gone (the phone demo, 4 Dec): nothing on the page, nothing kept; the Full screen button stays where the API is
    const o = await open(dev, { landscape: true, init: [() => { window.__phoneHint = true; }] }); await ready(o.page); await o.ev(() => window.__game.startRun(4242)); await o.page.waitForFunction('window.__game.run.state === "play"', null, { timeout: 60000 }); await sleep(3500);
    const a = await o.ev(() => ({ slip: !!document.getElementById('phone-hint'), kept: localStorage.getItem('oarfish.touch'), fs: getComputedStyle(document.getElementById('btn-fs')).display }));
    check(`${dev.name}: no whole-screen slip any more (no element, nothing kept)`, !a.slip && !/hinted/.test(a.kept || ''), JSON.stringify(a));
    if (dev.ua === 'android') check('on Android (a browser with full screen) the Full screen button is still in the plain view', a.fs !== 'none', a.fs);
    await o.ctx.close();
  }
  { const o = await open(DEVICES[0], { landscape: false, standalone: true, init: [() => { window.__phoneHint = true; }] }); await ready(o.page); await o.ev(() => window.__game.startRun(4242)); await o.page.waitForFunction('window.__game.run.state === "play"', null, { timeout: 60000 }); await sleep(3500);
    await o.page.waitForFunction('window.__game.touch.turn().on', null, { timeout: 60000 }).catch(() => {});
    const s = await o.ev(() => ({ app: window.__game.touch.layout(), fs: getComputedStyle(document.getElementById('btn-fs')).display, where: document.querySelector('.where').getBoundingClientRect().top, pause: document.getElementById('btn-pause').getBoundingClientRect().top, turn: document.getElementById('turn-line').classList.contains('on') }));
    check('opened from the home screen (standalone, portrait, status bar over the page): no Full screen button, the title and pause under the status bar, the chip asking to turn the phone', s.app.app === 1 && s.fs === 'none' && s.where >= 47 && s.pause >= 47 && s.turn, JSON.stringify(s));
    await layout(o, 'iPhone 14 from the home screen, portrait'); if (shots) await snap(o, 'standalone-port'); await o.ctx.close(); }
  { const o = await open(DEVICES[0], { landscape: true, standalone: true }); await ready(o.page); await o.ev(() => window.__game.startRun(4242)); await sleep(800);
    await layout(o, 'iPhone 14 from the home screen, landscape'); if (shots) await snap(o, 'standalone-land');
    const lay = await o.ev(() => window.__game.touch.layout()); check('the layout the dive records: on its side, from the home screen, a safe area in use', lay.o === 'land' && lay.app === 1 && lay.safe === 1, JSON.stringify(lay));
    await o.ctx.close(); }
}
if (shots) { // the early note and the front page, on a phone on its side
  const o = await open(DEVICES[0], { landscape: true, query: '?early=1' }); await ready(o.page); await sleep(1500); await snap(o, 'early'); await o.ctx.close();
  const f = await open(DEVICES[0], { landscape: true, query: '?title=1' }); await f.page.waitForFunction('window.__front?.ready === true', null, { timeout: 180000 }); await sleep(1500);
  await f.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 600, y: 200 }] }); await f.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(1800); await snap(f, 'front'); await f.ctx.close();
  const p = await open(DEVICES[0], { landscape: false, query: '?title=1' }); await p.page.waitForFunction('window.__front?.ready === true', null, { timeout: 180000 }); await sleep(1500);
  await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: 200, y: 400 }] }); await p.cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); await sleep(1800); await snap(p, 'front-port'); await p.ctx.close();
}


} // (end of sections 1 to 4)

// ================= 6. steering or looking: the roles by exclusion, a table of cases (Part 3 of the phone demo, 4 Dec), on an iPhone 14 on its side
if (doChecks && !before) {
  const o = await open(DEVICES[0], { landscape: true }); await ready(o.page); const t = touch(o.cdp), ev = o.ev;
  await ev(() => { const g = window.__game; g.startRun(4242); g.run.safe = 1e9; }); await sleep(1200);
  const L = await ev(() => { const r = (id) => { const b = document.getElementById(id).getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, r: b.width / 2 }; };
    const ins = window.__game.touch.insets(); return { W: innerWidth, H: innerHeight, sl: ins[3], sr: ins[1], b: Object.fromEntries(['btn-dash', 'btn-wrap', 'btn-dive', 'btn-rise', 'btn-shed'].map((id) => [id, r(id)])) }; });
  const X = (k) => L.sl + k * (L.W - L.sl - L.sr); // a share of the width between the safe edges
  const R = () => ev(() => { const g = window.__game, r = g.touch.roles(); return { ...r, yaw: +g.cam.yaw.toFixed(4), mag: +g.touch.stick.mag.toFixed(2), held: Object.entries(g.held).filter(([, v]) => v).map(([k]) => k).join(','), lit: [...document.querySelectorAll('.depth button.on')].map((b) => b.id).join(',') }; });
  const none = (r) => r.stick === null && !r.look.length && !r.held && !r.lit;
  const settle = async () => { try { await t.cancel(); } catch { /* nothing down */ } await sleep(350); };
  const row = (name, ok, d) => check(`roles: ${name}`, ok, JSON.stringify(d));
  // where the arc starts and where a left thumb lands (said in the report: why the split is where it is)
  const arcLeft = Math.min(...Object.values(L.b).map((b) => b.x - b.r));
  console.log(`(arc of buttons from x ${arcLeft.toFixed(0)} = ${(arcLeft / L.W * 100).toFixed(0)}% of ${L.W}; the stick's side ends at x ${X(0.42).toFixed(0)})`);
  // 1. steer, then look with a finger that lands on the stick's side
  { await t.down(1, X(0.12), L.H * 0.7); await t.move(1, X(0.12) + 40, L.H * 0.7, 2); const a = await R();
    await t.down(2, X(0.3), L.H * 0.3); await t.move(2, X(0.3) + 110, L.H * 0.3, 5); await sleep(350); const b = await R(); await t.up(2); await t.up(1); await sleep(300); const c = await R();
    row('steering, a second finger on the LEFT side looks (it turns the view, the stick holds), and both marks show; let go, nothing is held and both marks go', a.stick !== null && b.stick === a.stick && b.look.length === 1 && b.live[0] && Math.abs(b.yaw - a.yaw) > 0.2 && b.mag > 0 && b.stickMark && b.lookMark && none(c) && !c.stickMark && !c.lookMark, { a, b, c }); await settle(); }
  // 2. look, then steer with a finger that lands on the look side
  { await t.down(3, X(0.7), L.H * 0.25); await t.move(3, X(0.7) - 80, L.H * 0.25, 4); const a = await R();
    await t.down(4, X(0.55), L.H * 0.8); await t.move(4, X(0.55) + 45, L.H * 0.8, 3); await sleep(80); const b = await R(); await t.up(3); await t.up(4); await sleep(300); const c = await R();
    row('looking, a second finger on the RIGHT side steers (a stick where it landed), the look holds', a.look.length === 1 && a.stick === null && b.stick !== null && b.mag > 0.5 && b.look.join() === a.look.join() && none(c), { a, b, c }); await settle(); }
  // 3. a first finger in the middle band: the stick's side is the left 42% of the width between the safe edges; past it, a first finger looks
  { await t.down(5, X(0.38), L.H * 0.5); const a = await R(); await settle(); await t.down(6, X(0.47), L.H * 0.5); const b = await R(); await settle();
    await t.down(7, X(0.47), L.H * 0.5); await t.down(8, X(0.2), L.H * 0.75); const c = await R(); await settle();
    row('a first finger at 38% steers, at 47% looks; with one looking at 47%, the next (on the left) steers', a.stick !== null && !a.look.length && b.stick === null && b.look.length === 1 && c.look.length === 1 && c.stick !== null, { a, b, c }); }
  // 4. a touch that starts on a button, dragged off it over the water: the button's, never a stick or a look; let go, let go
  for (const id of ['btn-dash', 'btn-wrap', 'btn-dive', 'btn-rise', 'btn-shed']) { const B = L.b[id], y0 = (await R()).yaw;
    await t.down(9, B.x, B.y); await t.move(9, X(0.3), L.H * 0.4, 6); await sleep(80); const a = await R(); await t.up(9); await sleep(120); const b = await R();
    row(`a touch that starts on ${id} and is dragged off over the water neither steers nor looks; let go, nothing held`, a.stick === null && !a.look.length && Math.abs(a.yaw - y0) < 1e-3 && (id === 'btn-shed' || a.held) && none(b), { a, b }); await settle(); }
  // 5. a drag that starts just outside a button (4 px off Dash's rim toward the water, and in the gap between Dash and Wrap) looks: no dead zone
  { const D = L.b['btn-dash'], W2 = L.b['btn-wrap'], k = Math.SQRT1_2;
    for (const [name, x, y] of [['4 px outside Dash, up and left', D.x - (D.r + 4) * k, D.y - (D.r + 4) * k], ['in the gap between Dash and Wrap', (D.x - D.r + W2.x + W2.r) / 2, D.y]]) {
      const y0 = (await R()).yaw; await t.down(10, x, y); await t.move(10, x - 90, y - 20, 5); await sleep(350); const a = await R();
      row(`a drag that starts ${name} looks (the view turns, no button held)`, a.look.length === 1 && a.stick === null && !a.held && Math.abs(a.yaw - y0) > 0.15, a); await settle(); } }
  // 6. a tap on the water on the look side does not jerk the view; held still, its mark shows after 0.2 s
  { const y0 = (await R()).yaw; await t.down(11, X(0.65), L.H * 0.4); await t.move(11, X(0.65) + 4, L.H * 0.4 + 2, 2); await sleep(60); const a = await R(); await sleep(300); const b = await R(); await t.up(11); await sleep(200); const c = await R();
    row('a tap that moves 4 px on the look side turns nothing; held 0.3 s, the look\'s mark shows; let go, it goes', Math.abs(b.yaw - y0) < 1e-4 && !b.live[0] && b.lookMark && !c.lookMark && none(c), { a, b, c, y0 }); await settle(); }
  // 7. three fingers: steer, look, and a third: the two that look pinch; one lifted, the other still looks
  { const z0 = await ev(() => window.__game.cam.zoom);
    await t.down(12, X(0.12), L.H * 0.7); await t.move(12, X(0.12) + 40, L.H * 0.7, 2); await t.down(13, X(0.55), L.H * 0.3); await t.move(13, X(0.55) - 20, L.H * 0.3, 2); await t.down(14, X(0.75), L.H * 0.3); await t.move(14, X(0.85), L.H * 0.3, 4); await sleep(100);
    const a = await R(); const z1 = await ev(() => window.__game.cam.zoom); await t.up(14); await t.move(13, X(0.55) - 120, L.H * 0.3, 4); await sleep(300); const b = await R();
    row('three fingers: the stick, and two looking fingers that pinch (zoom); the third lifted, the second still looks', a.stick !== null && a.look.length === 2 && a.pinch && Math.abs(z1 - z0) > 0.03 && b.stick === a.stick && b.look.length === 1 && b.look[0] === a.look[0] && Math.abs(b.yaw - a.yaw) > 0.1, { a, b, z0, z1 }); await settle(); }
  // 8. a touchcancel in the middle of a drag, with a button held too: nothing left
  { await t.down(15, X(0.12), L.H * 0.7); await t.move(15, X(0.12) + 50, L.H * 0.7, 2); await t.down(16, X(0.6), L.H * 0.3); await t.move(16, X(0.6) + 60, L.H * 0.3, 3); await t.down(17, L.b['btn-dash'].x, L.b['btn-dash'].y); await sleep(80); const a = await R();
    await t.cancel(); await sleep(300); const b = await R();
    row('a touchcancel mid-drag (stick, look and Dash held) lets go of all of it, both marks gone', a.stick !== null && a.look.length === 1 && /dash/.test(a.held) && none(b) && !b.stickMark && !b.lookMark && b.mag === 0, { a, b }); }
  // 9. two thumbs landing at once far apart (the old pinch window took them for a pinch): a stick and a look
  { await t.downTwo([18, X(0.15), L.H * 0.7], [19, X(0.7), L.H * 0.3]); await sleep(60); const a = await R(); await settle();
    row('two thumbs landing at the same moment far apart are a stick and a look, not a pinch', a.stick !== null && a.look.length === 1 && !a.pinch, a); }
  // 10. two fingers landing together close by on the look side: a pinch (both look, the view zooms)
  { const z0 = await ev(() => window.__game.cam.zoom); await t.downTwo([22, X(0.5), L.H * 0.3], [23, X(0.62), L.H * 0.3]); await sleep(60); const a = await R(); await t.move(23, X(0.76), L.H * 0.3, 5); await sleep(80); const b = await R(); const z1 = await ev(() => window.__game.cam.zoom); await settle();
    row('two fingers landing together close by on the look side are a pinch: both look, spread they zoom', a.stick === null && a.look.length === 2 && a.pinch && Math.abs(z1 - z0) > 0.05, { a, b, z0, z1 }); }
  if (shots) { // the two marks together
    await t.down(20, X(0.14), L.H * 0.68); await t.move(20, X(0.14) + 38, L.H * 0.68 - 22, 3); await t.down(21, X(0.62), L.H * 0.32); await t.move(21, X(0.62) + 70, L.H * 0.32 + 10, 4); await sleep(450);
    await snap(o, 'marks'); await settle(); }
  await o.ctx.close();
}

// ================= 7. the phone demo (Part 1): the note's third sentence and button, the share action's two outcomes, the end card; none of it on a tablet or a desktop
if (doChecks || shots) {
  const shareStub = () => { window.__shares = []; navigator.share = (d) => { window.__shares.push(d); // a stand-in for the device's share sheet: drawn so it can be photographed, and closed by the check
    const s = document.createElement('div'); s.id = 'stand-in-share'; s.style.cssText = 'position:fixed;z-index:99;left:8px;right:8px;bottom:8px;padding:14px 16px 18px;border-radius:14px;background:#f2f2f7;color:#111;font:14px -apple-system,Helvetica,sans-serif;box-shadow:0 -4px 30px rgba(0,0,0,.4)';
    s.innerHTML = `<b style="display:block;margin-bottom:4px">${d.title}</b><span style="color:#555">${d.url}</span><div style="margin-top:10px;color:#888;font-size:12px">(a stand-in for the phone's share sheet: AirDrop, Messages, Mail…)</div>`; document.body.append(s);
    return new Promise((ok) => { window.__shareDone = () => { s.remove(); ok(); }; }); }; };
  const noShare = () => { delete Navigator.prototype.share; navigator.share = undefined; window.__copied = []; Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (t) => { window.__copied.push(t); } } }); };
  const note = (o) => o.ev(() => { const n = document.querySelector('.early-note'), r = n.getBoundingClientRect(), bs = [...n.querySelectorAll('button')].map((b) => { const q = b.getBoundingClientRect(); return { t: b.textContent, l: Math.round(q.left), tp: Math.round(q.top), r: Math.round(q.right), b: Math.round(q.bottom), h: Math.round(q.height), w: Math.round(q.width), shown: q.width > 0 }; });
    const ph = n.querySelector('.ea-phone'); return { open: window.__game.early.open, focus: document.activeElement?.textContent, phone: ph && getComputedStyle(ph).display !== 'none' ? ph.textContent : '', top: Math.round(r.top), bottom: Math.round(r.bottom), H: innerHeight, W: innerWidth, bs, scroll: document.getElementById('pause').scrollHeight - document.getElementById('pause').clientHeight }; });
  for (const landscape of [true, false]) {
    const o = await open(DEVICES[0], { landscape, query: '?early=1', init: [shareStub] }); await ready(o.page); await o.page.waitForFunction('window.__game.early.open === true', null, { timeout: 60000 }); await sleep(600);
    const n = await note(o); const way = landscape ? 'on its side' : 'upright';
    if (doChecks && !before) {
      const sends = n.bs.filter((b) => b.t === 'Send it to my computer'), fits = n.bs.every((b) => b.shown && b.tp >= 0 && b.b <= n.H && b.l >= 0 && b.r <= n.W && b.h >= 43.5);
      check(`iPhone ${way}: the note has the phone sentence and three buttons, all on screen and at least 44 px tall, Dive in focus`, /a taste on a phone/.test(n.phone) && n.bs.length === 3 && sends.length === 1 && fits && n.focus === 'Dive', JSON.stringify(n));
    }
    await snap(o, `note-${landscape ? 'land' : 'port'}`);
    if (landscape) { // the share sheet's outcome: the plain address, a short title
      const b = await o.ev(() => { const r = document.querySelector('[data-early="send"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
      const t = touch(o.cdp); await t.down(1, b[0], b[1]); await t.up(1); await sleep(500);
      const s = await o.ev(() => ({ shares: window.__shares, open: window.__game.early.open, url: location.href }));
      await snap(o, 'share-sheet'); await o.ev(() => window.__shareDone?.()); await sleep(300); const s2 = await o.ev(() => ({ sent: window.__sent, open: window.__game.early.open }));
      if (doChecks && !before) check('"Send it to my computer" opens the share sheet with the game\'s plain address (no ?early=1) and the title "Oarfish dive"; the note stays', s.shares.length === 1 && s.shares[0].title === 'Oarfish dive' && !/[?#]/.test(s.shares[0].url) && s.shares[0].url === new URL(s.url).origin + '/' && s.open && s2.sent?.how === 'shared' && s2.open, JSON.stringify({ s, s2 }));
    }
    await o.ctx.close();
  }
  { // no share sheet: copied, and the button says so
    const o = await open(DEVICES[0], { landscape: true, query: '?early=1#', init: [noShare] }); await ready(o.page); await o.page.waitForFunction('window.__game.early.open === true', null, { timeout: 60000 }).catch(() => {}); await sleep(500);
    const op = await o.ev(() => window.__game.early.open);
    if (!op) await o.ev(() => window.__game.early.show());
    const b = await o.ev(() => { const r = document.querySelector('[data-early="send"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    const t = touch(o.cdp); await t.down(1, b[0], b[1]); await t.up(1); await sleep(400);
    const s = await o.ev(() => ({ copied: window.__copied, sent: window.__sent, word: document.querySelector('[data-early="send"]').textContent, url: location.href }));
    await snap(o, 'share-copied');
    if (doChecks && !before) check('with no share sheet, the plain address is copied and the button says "Link copied"', s.copied.length === 1 && !/[?#]/.test(s.copied[0]) && s.sent.how === 'copied' && s.word === 'Link copied', JSON.stringify(s));
    // the note's Dive still lets the dive go on; then the end card on a phone
    const d = await o.ev(() => { const r = document.querySelector('[data-early="dive"]').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
    await t.down(2, d[0], d[1]); await t.up(2); await sleep(400);
    await o.ev(() => window.__game.finish()); await o.page.waitForFunction('document.getElementById("end").classList.contains("on")', null, { timeout: 30000 }).catch(() => {}); await sleep(900);
    const e = await o.ev(() => { const q = (id) => { const el = document.getElementById(id); if (!el) return null; const r = el.getBoundingClientRect(); return { t: el.textContent, tp: Math.round(r.top), b: Math.round(r.bottom), l: Math.round(r.left), r: Math.round(r.right) }; };
      return { on: document.getElementById('end').classList.contains('on'), focus: document.activeElement?.id, again: q('btn-again'), send: q('btn-send-end'), note: q('btn-note-end'), front: q('btn-front-end'), row: document.getElementById('btn-send-end')?.parentElement?.className, H: innerHeight, W: innerWidth, order: [...document.querySelectorAll('#end .in button')].map((b) => b.id).join(',') }; });
    await snap(o, 'end');
    if (doChecks && !before) {
      check('the end card on a phone: "Send it to my computer" as a quiet action in a row under the others, Dive again first and in focus, everything on screen', e.on && e.focus === 'btn-again' && e.send && e.row === 'end-more' && e.order.startsWith('btn-again,') && e.send.tp > e.again.b && e.send.b <= e.H && e.again.tp >= 0, JSON.stringify(e));
      await o.page.keyboard.press('Enter'); await sleep(500); const s3 = await o.ev(() => ({ run: window.__game.run.state, end: document.getElementById('end').classList.contains('on') }));
      check('…and Dive again is still one key (Enter) on it', s3.run === 'play' && !s3.end, JSON.stringify(s3));
    }
    await o.ctx.close();
  }
  if (doChecks && !before) for (const [label, mk] of [['an iPad (a tablet)', () => open(DEVICES[4], { landscape: true, query: '?early=1' })],
    ['a desktop (mouse)', async () => { const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } }); const page = await ctx.newPage(); await page.goto(url + '?early=1', { waitUntil: 'domcontentloaded' }); return { page, ctx, ev: (f, a) => page.evaluate(f, a) }; }]]) {
    const o = await mk(); await ready(o.page); await o.page.waitForFunction('window.__game.early.open === true', null, { timeout: 60000 }).catch(() => {});
    const a = await o.ev(() => ({ btns: [...document.querySelectorAll('.early-note button')].map((b) => b.textContent), phone: getComputedStyle(document.querySelector('.early-note .ea-phone')).display, html: document.documentElement.className }));
    await o.ev(() => window.__game.early.dive()); await o.ev(() => window.__game.finish()); await sleep(1500);
    const b = await o.ev(() => ({ send: !!document.getElementById('btn-send-end'), row: !!document.querySelector('#end .end-more'), order: [...document.querySelectorAll('#end .in > button')].map((b) => b.id).join(',') }));
    check(`${label}: the note has its two buttons and no phone sentence; the end card has no send action`, a.btns.join() === 'Leave feedback,Dive' && a.phone === 'none' && !/\bphone\b/.test(a.html) && !b.send && !b.row, JSON.stringify({ a, b }));
    await o.ctx.close();
  }
}

// ================= 8. the turn-your-phone chip (Part 2): waits for the note and the title card, clear of the title and the message card, gone at once on its side, back upright after a minute
if (doChecks || shots) {
  const o = await open(DEVICES[0], { landscape: false, query: '?early=1', nursery: true, dpr: 1 }); await ready(o.page); const ev = o.ev;
  await o.page.waitForFunction('window.__game.early.open === true', null, { timeout: 60000 }); await sleep(800);
  const c0 = await ev(() => window.__game.touch.turn());
  await ev(() => window.__game.early.dive()); await sleep(200); const c1 = await ev(() => ({ ...window.__game.touch.turn(), card: document.getElementById('card').classList.contains('on') }));
  await o.page.waitForFunction('window.__game.touch.turn().on', null, { timeout: 90000 }).catch(() => {}); await sleep(500);
  const geo = await ev(() => { const r = (el) => { if (!el) return null; const b = el.getBoundingClientRect(); return b.width ? { t: Math.round(b.top), b: Math.round(b.bottom), l: Math.round(b.left), r: Math.round(b.right) } : null; };
    const g = window.__game, ts = document.getElementById('toast'), had = ts.classList.contains('on'); document.getElementById('toast-title').textContent ||= 'A message'; ts.classList.add('on'); const toast = r(ts); if (!had) ts.classList.remove('on');
    return { toast, chip: r(document.getElementById('turn-line')), where: r(document.querySelector('.where')), card: document.getElementById('card').classList.contains('on'), turn: g.touch.turn(), bg: getComputedStyle(document.getElementById('turn-line')).backgroundColor, W: innerWidth }; });
  await snap(o, 'turn-upright');
  if (doChecks && !before) {
    check('the upright chip waits while the note is up and while the band\'s title card shows', !c0.on && !c1.on && c1.card, JSON.stringify({ c0, c1 }));
    check('then it shows, on paper, under the title and over the message card (which moves down for it), inside the screen', geo.turn.on && geo.chip && geo.where && geo.chip.t >= geo.where.b && (!geo.toast || geo.toast.t >= geo.chip.b) && geo.chip.l >= 0 && geo.chip.r <= geo.W && /243, 238, 219/.test(geo.bg), JSON.stringify(geo));
  }
  await o.page.setViewportSize({ width: 844, height: 390 }); await sleep(150); const side = await ev(() => ({ ...window.__game.touch.turn(), cls: document.getElementById('turn-line').className }));
  await snap(o, 'turn-side');
  await o.page.setViewportSize({ width: 390, height: 844 }); await sleep(700); const back = await ev(() => window.__game.touch.turn());
  await ev(async () => { const m = await import('/game/touch.js'); m.TOUCH.turn.again = 3; }); await sleep(3500); const later = await ev(() => window.__game.touch.turn());
  await ev(async () => { const m = await import('/game/touch.js'); m.TOUCH.turn.again = 60; });
  if (doChecks && !before) {
    check('turned on its side, it is gone at once', !side.on && !/\bon\b/.test(side.cls), JSON.stringify(side));
    check('upright again within the minute: not back yet, but owed; once the minute (here 3 s) has passed it is back', !back.on && back.owed && later.on, JSON.stringify({ back, later }));
  }
  await o.ctx.close();
}

// ================= 5. the manifest and its icons (no browser needed)
if (doChecks && !before) {
  let m = null; try { m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8')); } catch (e) { console.log(e.message); }
  const pngSize = (f) => { try { const b = fs.readFileSync(path.join(ROOT, f)); return b.toString('ascii', 1, 4) === 'PNG' ? [b.readUInt32BE(16), b.readUInt32BE(20)] : null; } catch { return null; } };
  const icons = (m?.icons || []).map((i) => ({ ...i, real: pngSize(i.src) }));
  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  check('the manifest is valid JSON with a name, a short name, display fullscreen (standalone after it), landscape, the plate\'s colours, and every icon there at its size (192, 512, a maskable 512)',
    m && m.name && m.short_name && m.display === 'fullscreen' && m.orientation === 'landscape' && /^#/.test(m.background_color) && /^#/.test(m.theme_color) && m.start_url && icons.length === 3 && icons.every((i) => i.real && `${i.real[0]}x${i.real[1]}` === i.sizes) && icons.some((i) => i.purpose === 'maskable'), JSON.stringify(icons.map((i) => [i.src, i.sizes, i.real])));
  check('index.html links the manifest, the apple-touch-icon (180 px, there), viewport-fit=cover and the home-screen metas', /rel="manifest" href="manifest.webmanifest"/.test(html) && /viewport-fit=cover/.test(html) && /apple-mobile-web-app-capable/.test(html) && /mobile-web-app-capable/.test(html) && /black-translucent/.test(html) && String(pngSize('icons/apple-touch-icon.png')) === '180,180');
}

await browser.close(); server.close();
console.log(`(${((Date.now() - T0) / 1000).toFixed(0)} s)`);
console.log(failures ? `\n${failures} check(s) failed` : '\nall mobile checks passed');
process.exit(failures ? 1 : 0);
