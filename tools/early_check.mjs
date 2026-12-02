// Checks of the early-access work (2 Dec): the feedback sheet's Send (game/feedback.js) and the early-access line and note on the front
// page (game/title.js, FRONT.early). Nothing is sent to Web3Forms: fetch is stubbed in the page, and the key is a stand-in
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

// ---- C. the early-access note
const frontReady = async (page) => { await page.waitForFunction('window.__front?.ready === true', null, { timeout: 120000 }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 }); };
{ const { page, ctx, ev } = await open('?title=1');
  await frontReady(page); await page.keyboard.press('KeyQ'); await sleep(1500); await page.keyboard.press('Enter'); await sleep(600);
  const r = await ev(() => ({ state: window.__front.state, note: !document.querySelector('#front .early-note').hidden }));
  check('under automation, with nothing asked, Dive dives with no note (the checks\' dives never see it)', r.state !== 'early' && !r.note, JSON.stringify(r)); await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=1&early=1');
  await frontReady(page);
  await page.keyboard.press('KeyQ'); await sleep(1500);
  const a = await ev(() => ({ awake: document.getElementById('front').classList.contains('awake'), cur: window.__front.cur, note: !document.querySelector('#front .early-note').hidden, stored: localStorage.getItem('oarfish.early') }));
  check('the first key still only inks the menu in (no note yet, nothing remembered)', a.awake && a.cur === 'dive' && !a.note && !a.stored, JSON.stringify(a));
  await page.waitForFunction('window.__front.warmed === true', null, { timeout: 60000 }).catch(() => {});
  await page.keyboard.press('Enter'); await sleep(500);
  const b = await ev(() => ({ state: window.__front.state, holds: window.__front.holds, note: !document.querySelector('#front .early-note').hidden, focus: document.activeElement?.dataset?.early, h: document.querySelector('#front .early-note h2').textContent, p: document.querySelector('#front .early-note p').textContent, btn: [...document.querySelectorAll('#front .early-note button')].map((x) => x.textContent), stored: !!localStorage.getItem('oarfish.early'), warmed: window.__front.warmed, t: window.__game.run.time }));
  await shot(page, 'note-desktop');
  check('Dive (Enter) the first time: the note, its words from FRONT.early, Dive in focus, the dive still held and warmed behind it, and it is remembered', b.state === 'early' && b.note && b.holds && b.focus === 'dive' && b.h === 'An early look' && /^Oarfish is in early access\./.test(b.p) && b.btn.join('|') === 'Leave feedback|Dive' && b.stored && b.warmed, JSON.stringify(b));
  await page.keyboard.press('Enter'); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 15000 }).catch(() => {}); await sleep(500);
  const c = await ev(() => ({ state: window.__front.state, run: window.__game.run.state, note: !document.querySelector('#front .early-note').hidden }));
  check('Enter on the note dives', c.state === 'gone' && c.run === 'play' && !c.note, JSON.stringify(c));
  // the same browser again: never again
  await page.goto(url + '?title=1&early=1', { waitUntil: 'domcontentloaded' }); await frontReady(page);
  await page.keyboard.press('KeyQ'); await sleep(1500); await page.keyboard.press('Enter'); await sleep(500);
  const d = await ev(() => ({ state: window.__front.state, note: !document.querySelector('#front .early-note').hidden }));
  check('opened again in the same browser: Dive dives, no note', d.state !== 'early' && !d.note, JSON.stringify(d));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=1&early=1');
  await frontReady(page); await page.keyboard.press('KeyQ'); await sleep(1500);
  await page.keyboard.press('Enter'); await sleep(400); await page.keyboard.press('ArrowLeft'); const f = await ev(() => document.activeElement?.dataset?.early);
  await page.keyboard.press('Enter'); await sleep(600);
  const s = await ev(() => ({ noting: document.getElementById('pause').classList.contains('noting'), over: window.__front.over, note: !document.querySelector('#front .early-note').hidden, focus: document.activeElement?.id }));
  await page.keyboard.press('Escape'); await sleep(600);
  const b = await ev(() => ({ state: window.__front.state, note: !document.querySelector('#front .early-note').hidden, focus: document.activeElement?.dataset?.early, noting: document.getElementById('pause').classList.contains('noting') }));
  await page.keyboard.press('Enter'); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 15000 }).catch(() => {});
  const c = await ev(() => window.__front.state);
  check('by keyboard: Leave feedback opens the feedback sheet over the page; Esc comes back to the note with Dive in focus; Enter dives', f === 'feedback' && s.noting && s.over === 'feedback' && !s.note && s.focus === 'note-text' && b.state === 'early' && b.note && b.focus === 'dive' && !b.noting && c === 'gone', JSON.stringify({ f, s, b, c }));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=1&early=1');
  await frontReady(page);
  await padTap(ev, 0); await sleep(1400); // the first press inks the menu in
  await padTap(ev, 0); await sleep(300); // Dive: the note
  const a = await ev(() => ({ state: window.__front.state, focus: document.activeElement?.dataset?.early }));
  await padTap(ev, 15); const f = await ev(() => document.activeElement?.dataset?.early);
  await padTap(ev, 0); await sleep(600); // Leave feedback
  const s = await ev(() => ({ noting: document.getElementById('pause').classList.contains('noting'), over: window.__front.over }));
  await sleep(300); await padTap(ev, 1); await sleep(700); // Circle: the game's sheet closes, back to the note
  const b = await ev(() => ({ state: window.__front.state, focus: document.activeElement?.dataset?.early }));
  await padTap(ev, 0); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 15000 }).catch(() => {});
  const c = await ev(() => ({ state: window.__front.state, run: window.__game.run.state }));
  check('with a controller only: Cross inks in, Cross on Dive shows the note, the D-pad reaches Leave feedback, Cross opens the sheet, Circle comes back to the note, Cross dives', a.state === 'early' && a.focus === 'dive' && f === 'feedback' && s.noting && s.over === 'feedback' && b.state === 'early' && b.focus === 'dive' && c.state === 'gone' && c.run === 'play', JSON.stringify({ a, f, s, b, c }));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=1&early=1');
  await frontReady(page); await padTap(ev, 0); await sleep(1400); await padTap(ev, 0); await sleep(300); await padTap(ev, 1); await sleep(300);
  const r = await ev(() => ({ state: window.__front.state, cur: window.__front.cur, note: !document.querySelector('#front .early-note').hidden }));
  await padTap(ev, 0); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 15000 }).catch(() => {});
  const g = await ev(() => window.__front.state);
  check('Circle on the note goes back to the menu, Dive marked; Dive then dives with no note', r.state === 'menu' && r.cur === 'dive' && !r.note && g === 'gone', JSON.stringify({ r, g }));
  await ctx.close(); }
{ const { page, ctx, ev } = await open('?title=1&early=1', { size: [390, 844], touch: true });
  await frontReady(page);
  await page.tap('#front .pic'); await sleep(1500); await page.tap('#front .menu button.dive'); await sleep(500);
  const r = await ev(() => { const n = document.querySelector('#front .early-note .in').getBoundingClientRect(), b = [...document.querySelectorAll('#front .early-note button')].map((x) => x.getBoundingClientRect());
    return { state: window.__front.state, l: n.left, r: n.right, t: n.top, b: n.bottom, btn: b.map((x) => [Math.round(x.width), Math.round(x.height)]) }; });
  await shot(page, 'note-phone');
  await page.tap('#front .early-note button[data-early="dive"]'); await page.waitForFunction('window.__front.state === "gone"', null, { timeout: 15000 }).catch(() => {});
  const g = await ev(() => ({ state: window.__front.state, run: window.__game.run.state }));
  check('on a phone (390x844): a tap on Dive shows the note whole on the screen, its buttons big enough to tap, and a tap on its Dive dives', r.state === 'early' && r.l >= 0 && r.r <= 390 && r.t >= 0 && r.b <= 844 && r.btn.every(([w, h]) => w >= 100 && h >= 36) && g.state === 'gone', JSON.stringify({ r, g }));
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
