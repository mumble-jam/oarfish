// The look as shipped since 6 Dec (game/look.js): George's picture grade, his belly and body on the oarfish, the water light and contact shadows
// on; the Workbench's `Look: new / as before 6 Dec` bringing back the old look, live and kept; a stored older choice kept; a script that does not
// ask (?look=1) seeing the old picture and lights. Then the frame cost, old look against new, on bands 1 and 4, and stills for the contact sheet
// (out/look/<look>-<view>.png: band 1's start, band 4's start, the library's oarfish).
//   node tools/look_check.mjs [--no-shots] [--no-cost]      (under the lock, as every browser run; CHROME=/usr/bin/google-chrome here)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT || path.resolve(import.meta.dirname, '..');
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(import.meta.dirname, '../node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const BASE = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const OUT = path.resolve(ROOT, 'out/look'); fs.mkdirSync(OUT, { recursive: true });
const argv = process.argv.slice(2);
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const DEF_CODE = 'sat 1.00 · vib 0.25 · con 1.15 · bri 0.96 · gam 0.96 · warm +0.08', NEUTRAL = 'sat 1.00 · vib 0.00 · con 1.00 · bri 1.00 · gam 1.00 · warm +0.00';
const NEW = { belly: '#cdc9de', body: '#d5a967' }, OLD = { belly: '#b3b1bb', body: '#c9a877' };

// a page of its own; ls: localStorage set once before the first load (kept over reloads)
async function open(query = '?title=0&look=1', hash = '', ls = {}) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 720 } }), page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log('[error]', m.text().slice(0, 300)); });
  await page.addInitScript((ls) => { window.__noNursery = true; try { if (!sessionStorage.getItem('lk')) { sessionStorage.setItem('lk', '1'); localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } } catch {} }, ls);
  await page.goto(BASE + query + hash, { waitUntil: 'domcontentloaded' });
  const ready = async () => { await page.waitForFunction('window.__ready === true && !!window.__grade', null, { timeout: 240000 }); await page.evaluate(() => { window.__game.teach.on = false; window.__game.run.safe = 1e9; }); };
  await ready();
  return { page, ctx, ready, ev: (fn, a) => page.evaluate(fn, a) };
}
// everything the look decides, as the page has it now
const state = (P) => P.ev(async () => {
  const g = window.__game, npc = await import('/game/npc.js'), pal = npc.resolve('oarfish').palette, mats = {};
  g.scene.traverse((o) => { for (const m of [].concat(o.material || [])) if (m.isMeshStandardMaterial && (m.name === 'Belly' || m.name === 'Body')) (mats[m.name] ||= new Set()).add(`#${m.color.getHexString()}`); });
  return { code: window.__grade.code(), filter: getComputedStyle(g.renderer.domElement).filter, wl: g.wlight.on, dials: ['caus', 'loss', 'fog', 'sky', 'rim', 'lamp'].map((k) => g.wlight.state[k]).join(','), contact: !!g.world.contact?.on,
    belly: pal.belly, body: pal.body, matBelly: [...(mats.Belly || [])].join(','), matBody: [...(mats.Body || [])].join(','), label: document.getElementById('dev-look')?.textContent, row: document.querySelector('#f-colours .vl')?.textContent,
    stored: { look: localStorage.getItem('oarfish.look'), grade: localStorage.getItem('oarfish.grade'), wl: localStorage.getItem('oarfish.wlight'), contact: localStorage.getItem('oarfish.contact'), npc: localStorage.getItem('oarfish.npc') } };
});
const isNew = (s) => s.code === DEF_CODE && /oarfish-grade/.test(s.filter) && s.wl && s.dials === '1,1,1,1,1,1' && s.contact && s.belly === NEW.belly && s.body === NEW.body && s.matBelly === NEW.belly && s.matBody === NEW.body;
const isOld = (s) => s.code === NEUTRAL && s.filter === 'none' && !s.wl && !s.contact && s.belly === OLD.belly && s.body === OLD.body && s.matBelly === OLD.belly && s.matBody === OLD.body;
const clickLook = (P) => P.ev(() => document.getElementById('dev-look').click());

// ---- 1. a new visitor (the page asks for the look, as a visitor's browser has it)
{ const P = await open();
  const s0 = await state(P);
  check('a new visitor: George\'s grade, his belly and body on the fish (its materials too), water light on with every dial at 1, contact shadows on, nothing stored, the Workbench reads "Look: new"',
    isNew(s0) && s0.label === 'Look: new' && s0.row === 'as shipped' && Object.values(s0.stored).every((v) => v === null), JSON.stringify(s0));
  const inBench = await P.ev(() => { const b = document.getElementById('dev-look'), r = document.getElementById('dev-riftway'); return !!(b && r && b.parentElement === r.parentElement); });
  check('the switch sits with the other Switches (Measure and show)', inBench);
  await clickLook(P); await sleep(400);
  const s1 = await state(P);
  check('"Look: as before 6 Dec": no picture filter, the old belly and body, water light and contact shadows off, kept in the browser', isOld(s1) && s1.label === 'Look: as before 6 Dec' && s1.row === 'as before 6 Dec' && s1.stored.look === 'before' && s1.stored.grade === null && s1.stored.wl === null && s1.stored.contact === null, JSON.stringify(s1));
  await P.page.reload({ waitUntil: 'domcontentloaded' }); await P.ready(); await sleep(300);
  const s2 = await state(P);
  check('…and it survives a reload', isOld(s2) && s2.label === 'Look: as before 6 Dec', JSON.stringify(s2));
  // a slider moved on top of it: graded and kept, the switch unchanged
  await P.ev(() => { const i = document.getElementById('g-sat'); i.value = 1.2; i.dispatchEvent(new Event('input', { bubbles: true })); });
  const s3 = await state(P);
  check('on "as before", a Colours slider still grades on top (stored), the fish and the lights stay old', /saturate\(1\.2/.test(s3.filter) && s3.stored.grade !== null && s3.belly === OLD.belly && !s3.wl && s3.stored.look === 'before', JSON.stringify({ f: s3.filter, g: s3.stored.grade }));
  // a light switch on top of it
  await P.ev(() => document.getElementById('dev-wlight').click());
  const s4 = await state(P);
  check('on "as before", the water light\'s own switch still works on top and is kept', s4.wl && JSON.parse(s4.stored.wl || '{}').on === true, s4.stored.wl);
  await clickLook(P); await sleep(400);
  const s5 = await state(P);
  check('back to "Look: new": the default again, what was moved on top forgotten', isNew(s5) && s5.label === 'Look: new' && Object.values(s5.stored).every((v) => v === null), JSON.stringify(s5));
  await P.ctx.close(); }

// ---- 2. a browser that stored its own choices before today keeps them (an explicit off included); his old library override is no change any more
{ const P = await open('?title=0&look=1', '', { 'oarfish.grade': { sat: 1.2, vib: 0.4, con: 1.05, bri: 1, gam: 1.05, warm: 0.1 }, 'oarfish.wlight': { on: false, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 }, 'oarfish.contact': false,
  'oarfish.npc': { oarfish: { palette: { belly: '#cdc9de', body: '#d5a967' } }, sprat: { palette: { tone1: '#123456' } } } });
  const s = await state(P);
  check('stored before today: the grade kept, the water light and contact shadows kept off', s.code === 'sat 1.20 · vib 0.40 · con 1.05 · bri 1.00 · gam 1.05 · warm +0.10' && !s.wl && !s.contact, JSON.stringify(s));
  const npc = JSON.parse(s.stored.npc || '{}');
  check('his stored belly and body (equal to the new shipped ones) are dropped as no change; other stored changes stay', !npc.oarfish && npc.sprat?.palette?.tone1 === '#123456' && s.belly === NEW.belly, s.stored.npc);
  await clickLook(P); await sleep(300);
  const s1 = await state(P);
  check('…so "as before 6 Dec" shows the old belly and body in his browser too', s1.belly === OLD.belly && s1.matBelly === OLD.belly, JSON.stringify(s1));
  await P.ctx.close(); }

// ---- 3. a page driven by a script that does not ask: the old picture and lights, the new fish
{ const P = await open('?title=0');
  const s = await state(P);
  check('a script that does not ask (no ?look=1): no picture filter, water light and contact shadows off; the fish\'s new colours', s.code === NEUTRAL && s.filter === 'none' && !s.wl && !s.contact && s.belly === NEW.belly && s.row === 'as shipped', JSON.stringify(s));
  await P.ctx.close(); }

// ---- 4. stills and cost, old look against new, in one page each
const HIDE = '#stage > :not(canvas):not(#library) { display: none !important; }';
const ft = (P, ms) => P.ev((ms) => new Promise((r) => { const t = []; let last = performance.now(); const end = last + ms; const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); r({ n: t.length, mean: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), median: +t[t.length >> 1].toFixed(1) }); } }; requestAnimationFrame(f); }), ms);
const cost = [];
for (const name of ['before', 'new']) {
  const ls = name === 'before' ? { 'oarfish.look': 'before' } : {};
  const P = await open('?title=0&look=1', '', ls);
  await P.page.addStyleTag({ content: HIDE });
  for (const [band, view] of [[0, 'band1'], [3, 'band4']]) {
    await P.ev((band) => { const g = window.__game; g.startRun(4242); if (band) g.enterFloor(band, false); g.run.safe = 1e9; g.teach.on = false; g.snap(); }, band);
    await sleep(2500);
    if (!argv.includes('--no-shots')) { await P.ev(() => { window.__hold = true; }); await sleep(400); await P.page.screenshot({ path: path.join(OUT, `${name}-${view}.png`) }); await P.ev(() => { window.__hold = false; }); }
    if (!argv.includes('--no-cost')) for (let i = 0; i < 2; i++) { await sleep(800); cost.push({ look: name, band: band + 1, ...(await ft(P, 6000)) }); }
  }
  await P.ctx.close();
  if (!argv.includes('--no-shots')) { const L = await open('?title=0&look=1', '#library/oarfish', ls); await sleep(3000); await L.page.screenshot({ path: path.join(OUT, `${name}-library.png`) }); await L.ctx.close(); }
}
for (const c of cost) console.log(`COST  ${c.look === 'new' ? 'new look      ' : 'as before 6 Dec'}  band ${c.band}  frames ${c.n}  mean ${c.mean} ms  median ${c.median} ms`);
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
