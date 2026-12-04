// Checks of the early-access work (2 Dec): the feedback sheet's Send (game/feedback.js), the early-access line on the front page (game/title.js)
// and the note at the start of a visitor's first dive (game/early.js, EARLY). Nothing is sent to Web3Forms: fetch is stubbed in the page, and the key is a stand-in
// (window.__feedbackKey). Opens a browser: run it under the lock.
//   node tools/early_check.mjs [--shots dir]
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const SHOTS = process.argv.includes('--shots') ? process.argv[process.argv.indexOf('--shots') + 1] : null;
if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
let failures = 0, consoleErrors = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const outside = []; // any request to the real service: there must be none
async function open(query, { size = [1440, 820], touch = false, key = null, stub = key !== null, notDriven = false, ctx: given = null } = {}) {
  const ctx = given || await browser.newContext({ viewport: { width: size[0], height: size[1] }, hasTouch: touch, isMobile: touch, deviceScaleFactor: touch ? 2 : 1 });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: url }).catch(() => {});
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { consoleErrors++; console.log('[console error]', m.text().slice(0, 300)); } });
  page.on('request', (r) => { if (/web3forms/.test(r.url())) outside.push(r.url()); });
  await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
  if (notDriven) await page.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'webdriver', { configurable: true, get: () => false }); }); // as a player's browser would say
  if (stub) await page.addInitScript((key) => {
    if (key !== null) window.__feedbackKey = key;
    // the stand-in for Web3Forms: what was posted is kept, and the answer is whatever the check asks for (window.__fb.mode)
    window.__fb = { mode: 'ok', delay: 300, posts: [] };
    const real = window.fetch.bind(window);
    window.fetch = async (u, o = {}) => {
      if (!/web3forms/.test(String(u))) return real(u, o);
      window.__fb.posts.push({ url: String(u), method: o.method, headers: o.headers, body: JSON.parse(o.body) });
      await new Promise((r) => setTimeout(r, window.__fb.delay));
      if (window.__fb.mode === 'throw') throw new TypeError('Failed to fetch');
      if (window.__fb.mode === 'hang') return new Promise((ok, no) => o.signal?.addEventListener('abort', () => no(new DOMException('aborted', 'AbortError'))));
      const ok = window.__fb.mode === 'ok';
      return new Response(JSON.stringify({ success: ok, message: ok ? 'Email sent successfully!' : 'Invalid access key' }), { status: ok ? 200 : 400, headers: { 'content-type': 'application/json' } });
    };
  }, key);
  await page.addInitScript(() => {
    const pad = { id: 'stand-in pad', index: 0, connected: true, mapping: 'standard', timestamp: 0, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, () => ({ pressed: false, touched: false, value: 0 })) };
    window.__pad = { pad, on: false, press(i, v = true) { pad.buttons[i] = { pressed: v, touched: v, value: v ? 1 : 0 }; pad.timestamp++; } };
    const real = navigator.getGamepads?.bind(navigator);
    navigator.getGamepads = () => (window.__pad.on ? [pad, null, null, null] : real ? real() : []);
  });
  await page.goto(url + query, { waitUntil: 'domcontentloaded' });
  return { page, ctx, ev: (fn, arg) => page.evaluate(fn, arg) };
}
const padTap = async (ev, i) => { await ev((i) => { window.__pad.on = true; window.__pad.press(i, true); }, i); await sleep(450); // held long enough for a frame of the software renderer to read it
  await ev((i) => window.__pad.press(i, false), i); await sleep(220); };
const shot = async (page, name, opts = {}) => { if (SHOTS) await page.screenshot({ path: path.join(SHOTS, name + '.png'), ...opts }); };
// the sheet as a player meets it: every element in it, with its words, as the plain form shows it
const sheetShape = () => { const n = document.querySelector('#pause > .note'); return [...n.querySelectorAll('*')].filter((e) => e.offsetParent !== null || e.id === 'note-facts').map((e) => `${e.tagName}${e.id ? '#' + e.id : ''}${e.className && typeof e.className === 'string' ? '.' + e.className.trim().replace(/\s+/g, '.') : ''}${['P', 'BUTTON', 'H2', 'B'].includes(e.tagName) && e.id !== 'note-msg' ? ':' + e.textContent : ''}`).join('\n'); };

// ---- A. no key (the key set empty, '', as a check can): the sheet exactly as today
let plainShape = null;
{ const { page, ctx, ev } = await open('', { key: '' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  const before = await ev(() => document.querySelector('#pause > .note').innerHTML.replace(/<span id="note-facts-text">[^<]*<\/span>/, ''));
  await ev(() => window.__game.openNote(true)); await sleep(300);
  plainShape = await ev(sheetShape);
  const s = await ev(() => ({ html: document.querySelector('#pause > .note').innerHTML.replace(/<span id="note-facts-text">[^<]*<\/span>/, ''), send: !!document.getElementById('note-send'), email: !!document.getElementById('note-email'), main: document.querySelector('#pause > .note button.main')?.id, on: window.__game.sender.on, noting: document.getElementById('pause').classList.contains('noting') }));
  check('with no key the sheet opens exactly as today: the same markup, Copy the main button, no Send, no email field', s.noting && !s.on && s.html === before && !s.send && !s.email && s.main === 'note-copy', JSON.stringify({ same: s.html === before, send: s.send, email: s.email, main: s.main }));
  await page.fill('#note-text', 'a line'); await page.click('#note-copy'); await sleep(400);
  const m = await ev(() => document.getElementById('note-msg').textContent);
  check('with no key Copy still copies (or hands over the note to copy by hand)', /Copied|copy it from there/.test(m), m);
  await shot(page, 'sheet-nokey');
  await ctx.close(); }

// ---- B. a key: Send, with a stubbed fetch
{ const { page, ctx, ev } = await open('', { key: 'stand-in-key' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await ev(() => window.__game.openNote(true)); await sleep(300);
  const s = await ev(() => { const q = (s) => document.querySelector(s), em = q('#note-email');
    return { send: q('#note-send')?.textContent, main: [...document.querySelectorAll('#pause > .note button.main')].map((b) => b.id), copyIn: q('#note-copy').parentElement.id, copy: q('#note-copy').textContent,
      email: em && { type: em.type, value: em.value, req: em.required, label: em.closest('label').textContent.trim(), auto: em.autocomplete }, trap: q('#note-bot') && getComputedStyle(q('#note-bot')).display, line: q('#note-line')?.textContent, intro: q('#pause > .note p').textContent,
      facts: q('#note-facts-text').textContent }; });
  check('with a key the main button is Send, Copy is a quiet second action, and nothing else is "main"', s.send === 'Send' && s.main.length === 1 && s.main[0] === 'note-send' && s.copyIn === 'note-alt' && s.copy === 'Copy instead', JSON.stringify(s));
  check('an email field, type email, not required, empty, not filled in by the browser, with its label', s.email && s.email.type === 'email' && !s.email.req && s.email.value === '' && s.email.auto === 'off' && s.email.label === 'Your email, if you would like an answer', JSON.stringify(s.email));
  check('the honeypot is in the form and not shown; the plain line says what is sent and to whom; the first line no longer says nothing is sent', s.trap === 'none' && s.line?.startsWith('Sent to the maker by email, through Web3Forms. Only what you see here is sent.') && !/Nothing is sent/.test(s.intro), JSON.stringify({ trap: s.trap, line: s.line, intro: s.intro }));
  await shot(page, 'sheet-key-empty');
  // an empty note
  await page.click('#note-send'); await sleep(200);
  { const r = await ev(() => ({ msg: document.getElementById('note-msg').textContent, posts: window.__fb.posts.length }));
    check('an empty note is refused, kindly, and nothing is sent', r.posts === 0 && /Write a line first/.test(r.msg), JSON.stringify(r)); }
  // a bad email
  await page.fill('#note-text', 'The squid ran from me.'); await page.fill('#note-email', 'not an email'); await page.click('#note-send'); await sleep(200);
  { const r = await ev(() => ({ msg: document.getElementById('note-msg').textContent, posts: window.__fb.posts.length }));
    check('an email that is not one is pointed out and nothing is sent', r.posts === 0 && /does not look complete/.test(r.msg), JSON.stringify(r)); }
  // the note sent
  const note = 'I liked the squid.\nI got stuck at the rift.';
  await page.fill('#note-text', note); await page.fill('#note-email', 'player@example.org');
  await shot(page, 'sheet-key-filled');
  await ev(() => { window.__fb.delay = 4000; }); // long enough for the slow renderer's screenshot to catch "Sending"
  await page.click('#note-send'); await sleep(250);
  await ev(() => document.getElementById('note-send').click()); // a second press while sending: nothing (by script: Playwright would wait for the button to be free)
  const mid = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state, text: document.getElementById('note-send').textContent, dis: document.getElementById('note-send').getAttribute('aria-disabled'), ro: document.getElementById('note-text').readOnly }));
  await shot(page, 'sheet-key-sending');
  await page.waitForFunction('document.querySelector("#pause > .note").dataset.state !== "sending"', null, { timeout: 15000 }).catch(() => {}); await sleep(200);
  const done = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state, msg: document.getElementById('note-msg').textContent, text: document.getElementById('note-text').value, posts: window.__fb.posts, facts: document.getElementById('note-facts-text').textContent, send: document.getElementById('note-send').textContent }));
  await shot(page, 'sheet-key-sent');
  check('Send holds the button while sending ("Sending…", pressed in, the note not editable), with no spinner', mid.state === 'sending' && mid.text === 'Sending…' && mid.dis === 'true' && mid.ro, JSON.stringify(mid));
  const P = done.posts[0], B = P?.body || {};
  check('one post, to Web3Forms\' address, as JSON, while sending; a second press meanwhile sent nothing', done.posts.length === 1 && P.url === 'https://api.web3forms.com/submit' && P.method === 'POST' && P.headers['Content-Type'] === 'application/json', JSON.stringify({ n: done.posts.length, url: P?.url }));
  check('the payload: the key, the subject, the sender\'s name, the note, the email, the facts as the box shows them, the build and the address; no honeypot',
    B.access_key === 'stand-in-key' && B.subject === 'Oarfish dive: feedback' && B.from_name === 'Oarfish dive' && B.message === note && B.email === 'player@example.org' && B['How the dive went'] === done.facts && typeof B.Build === 'string' && B.Build.length > 0 && B.Page === url && !('botcheck' in B),
    JSON.stringify(B));
  check('sent: "Thank you. It has reached the maker.", the box emptied, Send ready again', done.state === 'sent' && done.msg === 'Thank you. It has reached the maker.' && done.text === '' && done.send === 'Send', JSON.stringify({ state: done.state, msg: done.msg, text: done.text }));
  // too soon
  await ev(() => { window.__fb.delay = 200; }); await page.fill('#note-text', 'one more'); await page.click('#note-send'); await sleep(300);
  { const r = await ev(() => ({ msg: document.getElementById('note-msg').textContent, posts: window.__fb.posts.length }));
    check('a second note within 30 s is held back, saying when it can go', r.posts === 1 && /half a minute/.test(r.msg), JSON.stringify(r)); }
  // a refusal from the service: failed, the note kept; the facts box unticked leaves them out
  await ev(() => { window.__game.sender.S.last = -1e9; window.__fb.mode = 'fail'; });
  await page.uncheck('#note-facts'); await page.fill('#note-text', 'kept on failure'); await page.click('#note-send'); await sleep(1100);
  { const r = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state, msg: document.getElementById('note-msg').textContent, text: document.getElementById('note-text').value, ro: document.getElementById('note-text').readOnly, email: document.getElementById('note-email').value, b: window.__fb.posts.at(-1).body }));
    await shot(page, 'sheet-key-failed');
    check('the service refuses: "It did not go through…", the note and the email still there and editable', r.state === 'failed' && r.msg === 'It did not go through. Your note is still here: copy it, or try again.' && r.text === 'kept on failure' && !r.ro && r.email === 'player@example.org', JSON.stringify(r));
    check('with the facts box unticked, no facts are sent', !('How the dive went' in r.b), JSON.stringify(Object.keys(r.b))); }
  // a fetch that throws (a sandbox or a blocker refusing it): failed quietly
  await ev(() => { window.__game.sender.S.last = -1e9; window.__fb.mode = 'throw'; });
  const ce = consoleErrors;
  await page.click('#note-send'); await sleep(1100);
  { const r = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state, text: document.getElementById('note-text').value }));
    check('a request refused outright (fetch throws): the failed state, the note kept, nothing in the console', r.state === 'failed' && r.text === 'kept on failure' && consoleErrors === ce, JSON.stringify(r)); }
  // offline: no request at all
  await ev(() => { window.__game.sender.S.last = -1e9; window.__fb.mode = 'ok'; }); const n0 = await ev(() => window.__fb.posts.length);
  await ctx.setOffline(true); await page.click('#note-send'); await sleep(1000); await ctx.setOffline(false);
  { const r = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state, text: document.getElementById('note-text').value, posts: window.__fb.posts.length }));
    check('offline: the failed state at once, nothing tried, the note kept', r.state === 'failed' && r.posts === n0 && r.text === 'kept on failure', JSON.stringify(r)); }
  // and try again: it goes
  await page.click('#note-send'); await sleep(900);
  { const r = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state, b: window.__fb.posts.at(-1).body.message }));
    check('try again after a failure: it goes, with the same note', r.state === 'sent' && r.b === 'kept on failure', JSON.stringify(r)); }
  // the 4000 characters, and five a visit
  await ev(() => { window.__game.sender.S.last = -1e9; document.getElementById('note-text').value = 'x'.repeat(5000); });
  await page.click('#note-send'); await sleep(900);
  { const r = await ev(() => ({ len: window.__fb.posts.at(-1).body.message.length, max: document.getElementById('note-text').maxLength }));
    check('no more than 4000 characters: the box takes no more, and no more are sent', r.len === 4000 && r.max === 4000, JSON.stringify(r)); }
  await ev(() => { window.__game.sender.S.last = -1e9; window.__game.sender.S.sent = 5; }); await page.fill('#note-text', 'a sixth'); const n1 = await ev(() => window.__fb.posts.length);
  await page.click('#note-send'); await sleep(300);
  { const r = await ev(() => ({ msg: document.getElementById('note-msg').textContent, posts: window.__fb.posts.length }));
    check('a sixth note in one visit is held back, kindly, with Copy offered', r.posts === n1 && /five notes from this visit/.test(r.msg), JSON.stringify(r)); }
  // a send never waits on the dive: a hung request does not hold the game, and is given up as failed
  await ev(() => { window.__game.sender.S.sent = 0; window.__game.sender.S.last = -1e9; window.__fb.mode = 'hang'; window.__fb.delay = 0; window.__game.FEEDBACK.wait = 1.5; });
  await page.click('#note-send'); await sleep(200);
  { const t0 = await ev(() => performance.now()); const fr0 = await ev(() => new Promise((ok) => { let n = 0; const f = () => { n++; if (n < 10) requestAnimationFrame(f); else ok(n); }; requestAnimationFrame(f); })); const t1 = await ev(() => performance.now());
    await sleep(1800);
    const r = await ev(() => ({ state: document.querySelector('#pause > .note').dataset.state }));
    check('a request that hangs does not hold the page (frames go on) and is given up as failed', fr0 === 10 && t1 - t0 < 5000 && r.state === 'failed', JSON.stringify({ ms: Math.round(t1 - t0), ...r })); }
  await ev(() => { window.__fb.mode = 'ok'; window.__game.FEEDBACK.wait = 20; });
  // by controller: the D-pad walks the sheet, Cross presses, Circle closes it
  await page.focus('#note-text');
  await padTap(ev, 13); const f1 = await ev(() => document.activeElement?.id);
  await padTap(ev, 13); const f2 = await ev(() => document.activeElement?.id);
  await padTap(ev, 1); const closed = await ev(() => !document.getElementById('pause').classList.contains('noting'));
  check('by controller: the D-pad walks the sheet (the facts box, then the email), Circle closes it', f1 === 'note-facts' && f2 === 'note-email' && closed, JSON.stringify({ f1, f2, closed }));
  // the key taken away (a check only): the sheet is the plain one again
  await ev(() => { window.__feedbackKey = ''; window.__game.openNote(true); }); await sleep(200);
  { const shape = await ev(sheetShape); check('the key taken away, the sheet is the plain one again, element for element and word for word', shape === plainShape, shape === plainShape ? '' : shape); }
  await ctx.close(); }
// the shipped key: on in a player's browser (fetch stubbed all the same), never in a page a test drives that was not given one
{ const { page, ctx, ev } = await open('?title=0', { stub: true, notDriven: true });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await ev(() => window.__game.openNote(true)); await sleep(300); await page.fill('#note-text', 'the shipped key'); await page.click('#note-send'); await sleep(1200);
  const r = await ev(() => ({ key: window.__game.FEEDBACK.key, send: !!document.getElementById('note-send'), posts: window.__fb.posts.map((p) => p.body.access_key), state: document.querySelector('#pause > .note').dataset.state }));
  check('in a player\'s browser the shipped key turns Send on, and the note carries that key (to the stand-in, not the service)', /^[0-9a-f-]{36}$/.test(r.key) && r.send && r.posts.length === 1 && r.posts[0] === r.key && r.state === 'sent', JSON.stringify({ ...r, key: r.key.slice(0, 8) + '…' }));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await ev(() => window.__game.openNote(true)); await sleep(300);
  const shape = await ev(sheetShape);
  check('a page a test drives, given no key, gets the plain sheet (every older suite sees what it was written for, and cannot post)', shape === plainShape, shape === plainShape ? '' : shape);
  await ctx.close(); }
// a phone, with a key: the sheet fits
{ const { page, ctx, ev } = await open('', { key: 'stand-in-key', size: [390, 844], touch: true });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await ev(() => window.__game.openNote(true)); await sleep(300);
  await page.fill('#note-text', 'On the phone the squid ran from me.');
  const r = await ev(() => { const n = document.querySelector('#pause > .note').getBoundingClientRect(), b = [...document.querySelectorAll('#pause > .note button')].filter((x) => x.offsetParent).map((x) => x.getBoundingClientRect());
    return { w: n.width, left: n.left, right: n.right, minH: Math.min(...b.map((x) => x.height)), over: b.some((x) => x.right > n.right + 0.5 || x.left < n.left - 0.5) }; });
  check('on a phone (390x844) the sheet with a key fits the width, its buttons inside it and big enough to tap', r.left >= 0 && r.right <= 390 && !r.over && r.minH >= 32, JSON.stringify(r));
  await shot(page, 'sheet-key-phone', { fullPage: false });
  await ctx.close(); }

// ---- C. the early-access note, at the start of a visitor's first dive (early.js; the owner, 2 Dec 13:51): after Dive on the front page, as the
// page lifts off the dive; with ?title=0; with a # link (a #library link: when the library is closed into the dive). The dive is held under it as
// a pause holds it. Under automation only with ?early=1.
const frontReady = async (page) => { await page.waitForFunction('window.__front?.ready === true', null, { timeout: 120000 }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); };
const BODY = 'Oarfish is in early access. Things may break, change between visits, or not explain themselves well. If something goes wrong or feels unclear, tell me: Leave feedback is in the pause menu.';
const noteNow = () => { const G = window.__game, n = document.querySelector('#pause .early-note'), cs = n && getComputedStyle(n), r = n?.getBoundingClientRect();
  return { open: !!G.early?.open, shown: !!n && cs.display !== 'none' && r.width > 0, paused: G.paused, t: +G.run.time.toFixed(3), segs: G.run.segs, state: G.run.state, card: document.getElementById('card').classList.contains('on'),
    toast: document.getElementById('toast').classList.contains('on'), leaf: getComputedStyle(document.querySelector('#pause .leaf')).display, focus: document.activeElement?.dataset?.early || document.activeElement?.id || null,
    h: n?.querySelector('h2').textContent, p: n?.querySelector('p').textContent, btn: n ? [...n.querySelectorAll('button')].map((x) => x.textContent).join('|') : '', stored: !!localStorage.getItem('oarfish.early'),
    noting: document.getElementById('pause').classList.contains('noting'), sound: !!G.music.running, front: window.__front?.state ?? null }; };
// the dive is held under the note: two seconds of the game's own frame (tick, the devices read) step nothing, bite nothing, show no line or card
const heldFor = async (ev) => ev(() => { const G = window.__game, a = { t: G.run.time, segs: G.run.segs }; G.sim(2); return { t0: a.t, t1: G.run.time, segs0: a.segs, segs1: G.run.segs, toast: document.getElementById('toast').classList.contains('on'), card: document.getElementById('card').classList.contains('on'), paused: G.paused }; });
const heldOk = (h) => h.t1 === h.t0 && h.segs1 === h.segs0 && !h.toast && !h.card && h.paused;
{ const { page, ctx, ev } = await open('?title=1');
  await frontReady(page); await page.keyboard.press('KeyQ'); await sleep(1500); await page.keyboard.press('Enter');
  await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 30000 }).catch(() => {}); await sleep(300);
  const r = await ev(noteNow);
  check('under automation, with nothing asked, Dive on the front page dives with no note and the dive is not held', r.front === 'gone' && !r.open && !r.shown && !r.paused && r.state === 'play', JSON.stringify(r)); await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=0');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(800);
  const r = await ev(noteNow);
  check('under automation, with nothing asked, ?title=0 opens straight into a running dive: no note, never held', !r.open && !r.shown && !r.paused && r.t > 0, JSON.stringify(r)); await ctx.close(); }
// from the front page, by keyboard
{ const { page, ctx, ev } = await open('?title=1&early=1');
  await frontReady(page);
  await page.keyboard.press('KeyQ'); await sleep(1500);
  const a = await ev(() => ({ awake: document.getElementById('front').classList.contains('awake'), cur: window.__front.cur, stored: localStorage.getItem('oarfish.early'), paused: window.__game.paused }));
  check('the front page: the first key only inks the menu in (nothing held, nothing remembered)', a.awake && a.cur === 'dive' && !a.stored && !a.paused, JSON.stringify(a));
  await page.waitForFunction('window.__front.warmed === true', null, { timeout: 60000 }).catch(() => {});
  await page.keyboard.press('Enter'); await sleep(200);
  const mid = await ev(() => ({ front: window.__front.state, open: window.__game.early.open }));
  check('Dive on the front page: the page gives way to the dive as before (no note over the page)', mid.front === 'diving' && !mid.open, JSON.stringify(mid));
  await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 30000 }).catch(() => {}); await sleep(300);
  const b = await ev(noteNow);
  await shot(page, 'note-front-desktop');
  check('as the page lifts: the note over the dive, its words from EARLY, Dive in focus, the dive paused under it (the leaf not shown), the title card down, remembered',
    b.front === 'gone' && b.open && b.shown && b.paused && b.leaf === 'none' && b.focus === 'dive' && b.h === 'An early look' && b.p === BODY && b.btn === 'Leave feedback|Dive' && !b.card && !b.toast && b.stored, JSON.stringify(b));
  const h = await heldFor(ev); await sleep(1200); const h2 = await ev(noteNow);
  check('held under it: the clock still, nothing bitten, no teaching line, no title card (by the game\'s own frame and in real time)', heldOk(h) && h2.t === b.t && h2.segs === b.segs && !h2.toast && !h2.card, JSON.stringify({ h, t: h2.t }));
  await page.keyboard.press('Enter'); await sleep(250);
  const c = await ev(noteNow); await sleep(900); const c2 = await ev(noteNow);
  await shot(page, 'dive-after-front');
  check('Enter on the note: the dive goes on, the band\'s title card shown from its start, the clock running', !c.open && !c.shown && !c.paused && c.card && c2.t > c.t && c2.state === 'play', JSON.stringify({ c, t: c2.t }));
  await page.goto(url + '?title=1&early=1', { waitUntil: 'domcontentloaded' }); await frontReady(page);
  await page.keyboard.press('KeyQ'); await sleep(1500); await page.keyboard.press('Enter');
  await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 30000 }).catch(() => {}); await sleep(400);
  const d = await ev(noteNow);
  check('a returning visitor (the same browser): Dive dives, no note, not held', d.front === 'gone' && !d.open && !d.paused, JSON.stringify(d));
  await page.goto(url + '?title=0&early=1', { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(600);
  const e = await ev(noteNow);
  check('and a returning visitor coming in with ?title=0: no note, the dive running', !e.open && !e.paused && e.t > 0, JSON.stringify(e));
  await ctx.close(); }
// ?title=0, by keyboard: the note before the dive's first step; the note's Enter is the first touch, and the sound starts with it
{ const { page, ctx, ev } = await open('?title=0&early=1');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(800);
  const a = await ev(noteNow);
  await shot(page, 'note-title0-desktop');
  check('?title=0: the note over the dive at once, before the dive is stepped at all (its clock at 0), Dive in focus, no title card or line under it, no sound yet',
    a.open && a.shown && a.paused && a.t === 0 && a.leaf === 'none' && a.focus === 'dive' && a.p === BODY && !a.card && !a.toast && a.stored && !a.sound, JSON.stringify(a));
  const h = await heldFor(ev);
  check('?title=0: held under it (the game\'s own frame steps nothing)', heldOk(h), JSON.stringify(h));
  await page.keyboard.press('Enter'); await sleep(700);
  const b = await ev(noteNow); await sleep(600); const b2 = await ev(noteNow);
  await shot(page, 'dive-after-title0');
  check('?title=0: Enter dives, the title card comes now, and that press started the band\'s sound', !b.open && !b.paused && b.card && b.sound && b2.t > b.t, JSON.stringify({ b, t: b2.t }));
  await ctx.close(); }
// ?title=0, by mouse: Leave feedback and back, then a click on Dive is the first touch
{ const { page, ctx, ev } = await open('?title=0&early=1');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(600);
  await page.click('#pause .early-note button[data-early="feedback"]'); await sleep(500);
  const s = await ev(noteNow);
  await page.keyboard.press('Escape'); await sleep(500);
  const b = await ev(noteNow);
  check('Leave feedback (a click) opens the feedback sheet over the held dive; Esc closes it and the note is back, Dive in focus, still held', s.noting && !s.shown && s.paused && s.focus === 'note-text' && !b.noting && b.open && b.shown && b.paused && b.focus === 'dive', JSON.stringify({ s, b }));
  const before = await ev(() => window.__game.music.running);
  await page.click('#pause .early-note button[data-early="dive"]'); await sleep(700);
  const c = await ev(noteNow);
  check('a click on Dive dives and counts as the touch that starts the sound', !c.open && !c.paused && c.sound && c.card, JSON.stringify({ before, c }));
  await ctx.close(); }
// ?title=0 by keyboard through Leave feedback; Esc on the note is Dive
{ const { page, ctx, ev } = await open('?title=0&early=1');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(600);
  await page.keyboard.press('ArrowLeft'); const f = await ev(() => document.activeElement?.dataset?.early);
  await page.keyboard.press('Enter'); await sleep(500); const s = await ev(noteNow);
  await page.keyboard.press('Escape'); await sleep(500); const b = await ev(noteNow);
  await page.keyboard.press('Escape'); await sleep(500); const c = await ev(noteNow);
  check('by keyboard: the arrows reach Leave feedback, Enter opens the sheet, Esc comes back to the note (Dive in focus), Esc on the note dives', f === 'feedback' && s.noting && b.open && b.focus === 'dive' && !c.open && !c.paused && c.sound, JSON.stringify({ f, s, b, c }));
  await ctx.close(); }
// a # link, and a #library link (the note when the library is closed into the dive)
{ const { page, ctx, ev } = await open('?early=1#from-the-site');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(600);
  const a = await ev(noteNow);
  check('a # link opens straight into the dive with the note over it, held', a.front === null && a.open && a.shown && a.paused && a.t === 0, JSON.stringify(a));
  await page.keyboard.press(' '); await sleep(500); const b = await ev(noteNow);
  check('Space on the note (Dive) dives', !b.open && !b.paused, JSON.stringify(b));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('?early=1#library/keeper');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(800);
  const a = await ev(() => ({ lib: window.__game.lib.isOpen, open: window.__game.early.open, pending: window.__game.early.pending }));
  await page.keyboard.press('Escape'); await sleep(600);
  const b = await ev(noteNow);
  check('a #library link: the library first, the note waiting; the library closed into the dive, the note over it, held', a.lib && !a.open && a.pending && b.open && b.shown && b.paused && b.leaf === 'none', JSON.stringify({ a, b }));
  await page.keyboard.press('Enter'); await sleep(500); const c = await ev(noteNow);
  check('and Dive from it lets the dive go on (not left in the pause menu)', !c.open && !c.paused, JSON.stringify(c));
  await ctx.close(); }
// a controller only, from the front page
{ const { page, ctx, ev } = await open('?title=1&early=1');
  await frontReady(page);
  await padTap(ev, 0); await sleep(1400); // the first press inks the menu in
  await padTap(ev, 0); // Dive
  await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 30000 }).catch(() => {}); await sleep(600);
  const a = await ev(noteNow);
  await padTap(ev, 15); const f = await ev(() => document.activeElement?.dataset?.early);
  await padTap(ev, 0); await sleep(500); const s = await ev(noteNow); // Leave feedback
  await padTap(ev, 1); await sleep(600); const b = await ev(noteNow); // Circle: the sheet closes, back to the note
  await padTap(ev, 0); await sleep(500); const c = await ev(noteNow);
  check('a controller only: Cross on Dive, the page gives way, the note over the dive with Dive in focus (the press that dived not taken as a press here); the D-pad reaches Leave feedback, Cross opens the sheet, Circle comes back to the note, Cross dives',
    a.open && a.shown && a.paused && a.focus === 'dive' && f === 'feedback' && s.noting && b.open && !b.noting && b.focus === 'dive' && b.paused && !c.open && !c.paused && c.state === 'play', JSON.stringify({ a, f, s, b, c }));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=0&early=1');
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(600);
  await padTap(ev, 1); await sleep(400); const r = await ev(noteNow);
  check('a controller\'s Circle on the note is Dive', !r.open && !r.paused, JSON.stringify(r));
  await ctx.close(); }
// a phone: from the front page and with ?title=0, by touch
for (const q of ['?title=1&early=1', '?title=0&early=1']) {
  const { page, ctx, ev } = await open(q, { size: [390, 844], touch: true });
  if (q.includes('title=1')) { await frontReady(page); await page.tap('#front .pic'); await sleep(1500); await page.tap('#front .menu button.dive'); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 30000 }).catch(() => {}); await sleep(600); }
  else { await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); await sleep(800); }
  const r = await ev(() => { const n = document.querySelector('#pause .early-note').getBoundingClientRect(), b = [...document.querySelectorAll('#pause .early-note button')].map((x) => x.getBoundingClientRect());
    const ph = document.querySelector('#pause .early-note .ea-phone');
    return { open: window.__game.early.open, paused: window.__game.paused, l: n.left, r: n.right, t: n.top, b: n.bottom, btn: b.map((x) => [Math.round(x.width), Math.round(x.height)]), words: [...document.querySelectorAll('#pause .early-note button')].map((x) => x.textContent).join(','), phone: getComputedStyle(ph).display !== 'none' ? ph.textContent : '', focus: document.activeElement?.dataset?.early }; });
  const name = q.includes('title=1') ? 'front' : 'title0';
  await shot(page, `note-${name}-phone`);
  check(`on a phone (390x844, ${name === 'front' ? 'from the front page' : '?title=0'}): the note over the held dive, inside the screen, its buttons full width and big enough to tap`, r.open && r.paused && r.l >= 0 && r.r <= 390 && r.t >= 0 && r.b <= 844 && r.btn.every(([w, h]) => w > 250 && h >= 38), JSON.stringify(r));
  check(`on a phone (${name}): the note says it is a taste on a phone and has a third button, "Send it to my computer"; Dive in focus (the phone demo, 4 Dec)`, /a taste on a phone/.test(r.phone) && r.words === 'Leave feedback,Send it to my computer,Dive' && r.btn.length === 3 && r.focus === 'dive', JSON.stringify(r));
  await page.tap('#pause .early-note button[data-early="dive"]'); await sleep(700);
  const g = await ev(noteNow);
  if (name === 'title0') await shot(page, 'dive-after-title0-phone');
  check(`on a phone (${name}): a tap on Dive dives${name === 'title0' ? ', and is the touch that starts the sound' : ''}`, !g.open && !g.paused && g.state === 'play' && (name !== 'title0' || g.sound), JSON.stringify(g));
  await ctx.close(); }

// ---- D. the front page's line at its sizes
{ const { page, ctx, ev } = await open('?title=1', { size: [1440, 900] });
  await frontReady(page); await page.keyboard.press('KeyQ'); await sleep(1800);
  for (const [w, h, name] of [[1440, 900, 'desktop'], [768, 1024, 'tablet'], [390, 844, 'phone'], [320, 568, 'small phone'], [844, 390, 'phone on its side']]) {
    await page.setViewportSize({ width: w, height: h }); await sleep(700);
    const r = await ev(() => {
      const R = (e) => { const q = e.getBoundingClientRect(); return { l: q.left, t: q.top, r: q.right, b: q.bottom }; }, ink = (e) => { const g = document.createRange(); g.selectNodeContents(e); return R(g); };
      const line = document.querySelector('#front .early'), meet = (a, c) => a.l < c.r + 4 && c.l < a.r + 4 && a.t < c.b + 4 && c.t < a.b + 4;
      const L = ink(line), others = { menu: [...document.querySelectorAll('#front .menu button')].map(R), caption: [ink(document.querySelector('#front .caption'))], credit: [ink(document.querySelector('#front .credit'))], head: [ink(document.querySelector('#front .book')), ink(document.querySelector('#front .class'))] };
      const hits = Object.entries(others).filter(([, l]) => l.some((o) => meet(L, o))).map(([n]) => n);
      return { text: line.textContent, L, hits, inside: L.l >= 0 && L.r <= innerWidth && L.t >= 0 && L.b <= innerHeight, size: parseFloat(getComputedStyle(line).fontSize) };
    });
    check(`the early-access line at ${w}x${h} (${name}): on the page, whole, clear of the menu, the caption, the credit and the running head`, r.text === 'Early access · things may break' && r.inside && !r.hits.length && r.size >= 10, JSON.stringify(r));
    if (['desktop', 'tablet', 'phone'].includes(name)) await shot(page, `front-${name}`);
  }
  await ctx.close(); }

await browser.close(); server.close();
check('nothing was ever sent to the real service', outside.length === 0, JSON.stringify(outside));
check('no console errors in any page', consoleErrors === 0, String(consoleErrors));
console.log(failures ? `\n${failures} check(s) failed` : '\nall early-access checks passed');
process.exit(failures ? 1 : 0);
