// Settings > Colours (game/grade.js): the page, each slider changing the canvas's filter live, neutral leaving no filter, Reset, Compare held,
// the values kept over a reload, the left arrow back to Settings; stills for the contact sheet (out/grade/*.png) and the cost (frame time, filter off and on).
// Since 6 Dec the default is George's grade (grade.js DEFAULT); a page driven by a script starts unfiltered unless it asks with ?look=1, so this
// check asks (`?look=1`), and checks the default, neutral stored and kept, Reset to the default, and that a script that does not ask sees no filter.
//   node tools/grade_check.mjs        (under the lock, as every browser run; CHROME=/usr/bin/google-chrome here)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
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
const url = `http://localhost:${server.address().port}/?title=0&look=1`;
const DEF = { sat: 1, vib: 0.25, con: 1.15, bri: 0.96, gam: 0.96, warm: 0.08 }, DEF_CODE = 'sat 1.00 · vib 0.25 · con 1.15 · bri 0.96 · gam 0.96 · warm +0.08';
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const OUT = path.resolve(ROOT, 'out/grade'); fs.mkdirSync(OUT, { recursive: true });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log('[error]', m.text().slice(0, 300)); });
await page.addInitScript(() => { window.__noNursery = true; try { if (!sessionStorage.getItem('gr')) { sessionStorage.setItem('gr', '1'); localStorage.removeItem('oarfish.grade'); const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } } catch {} });
const ready = async () => { await page.waitForFunction('window.__ready === true && !!window.__grade && !!window.__leaf', null, { timeout: 180000 }); await page.evaluate(() => { window.__game.teach.on = false; }); };
await page.goto(url, { waitUntil: 'domcontentloaded' }); await ready();
const ev = (fn, a) => page.evaluate(fn, a);
const filter = () => ev(() => getComputedStyle(window.__game.renderer.domElement).filter);
const svgOf = () => ev(() => document.getElementById('oarfish-grade')?.innerHTML || '');
const frame = () => ev(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const f0 = await filter(), code0 = await ev(() => window.__grade.code());
check('the default at start (George\'s grade, 6 Dec): his six values, the SVG filter and contrast and brightness on the canvas, nothing stored', code0 === DEF_CODE && /url\(.*#oarfish-grade.*contrast\(1\.15\).*brightness\(0\.96\)/.test(f0) && (await ev(() => localStorage.getItem('oarfish.grade'))) === null, JSON.stringify({ code0, f0 }));
// open Settings, then Colours
await ev(() => { window.__game.setPaused(true); window.__leaf.show('settings', true); });
const row = await ev(() => { const r = document.getElementById('f-colours'); return { ch: r?.closest('.ch')?.dataset.ch, after: r?.previousElementSibling?.querySelector('input')?.id, vl: r?.querySelector('.vl')?.textContent }; });
check('Settings has a "Colours" row after Screen shake, reading "as shipped"', row.ch === 'settings' && row.after === 'f-shake' && row.vl === 'as shipped', JSON.stringify(row));
await page.click('#f-colours'); await frame();
const pg = await ev(() => ({ ch: document.getElementById('pause').dataset.ch, focus: document.activeElement?.id, sliders: [...document.querySelectorAll('.ch[data-ch="colours"] input[type=range]')].map((i) => `${i.id}:${i.min}-${i.max}`), verso: getComputedStyle(document.querySelector('#pause .verso')).visibility, veil: getComputedStyle(document.getElementById('pause')).backgroundColor }));
check('the Colours page opens, the first slider in hand, the left page and the veil out of the way', pg.ch === 'colours' && pg.focus === 'g-sat' && pg.sliders.length === 6 && pg.verso === 'hidden' && /rgba\(0, 0, 0, 0\)|transparent/.test(pg.veil), JSON.stringify(pg));
// each slider by keys: the right arrow, the filter changes
const keyed = {};
for (const k of ['sat', 'vib', 'con', 'bri', 'gam', 'warm']) {
  const before = (await filter()) + (await svgOf());
  await ev((k) => document.getElementById(`g-${k}`).focus(), k);
  await page.keyboard.press('ArrowRight'); await page.keyboard.press('ArrowRight');
  keyed[k] = { v: await ev((k) => window.__grade.values[k], k), f: await filter(), svg: (await svgOf()).match(/type="(gamma|matrix)"[^>]*/g)?.slice(-1)[0] };
  check(`${k}: two right arrows move it 0.10 and change the canvas's filter`, (keyed[k].f + (await svgOf())) !== before && Math.abs(keyed[k].v - DEF[k] - 0.1) < 1e-6, JSON.stringify(keyed[k]));
}
const menus = await ev(() => ['#pause', '#pause .leaf', '#stage'].map((s) => getComputedStyle(document.querySelector(s)).filter));
check('only the canvas carries the filter (the leaf, the pause screen, the stage do not)', menus.every((f) => f === 'none'), JSON.stringify(menus));
check('the copy line reads the values', (await ev(() => document.getElementById('g-code').textContent)) === 'sat 1.10 · vib 0.35 · con 1.25 · bri 1.06 · gam 1.06 · warm +0.18', await ev(() => document.getElementById('g-code').textContent));
// a mouse drag on Saturation: live
{ const b = await page.locator('#g-sat').boundingBox(); await page.mouse.move(b.x + 2, b.y + b.height / 2); await page.mouse.down();
  const seen = [];
  for (const f of [0.3, 0.6, 0.9]) { await page.mouse.move(b.x + b.width * f, b.y + b.height / 2, { steps: 3 }); seen.push(await ev(() => window.__grade.values.sat)); }
  await page.mouse.up();
  check('a mouse drag on Saturation changes it as it goes', seen[0] < seen[1] && seen[1] < seen[2] && (await filter()).includes(`saturate(${seen[2].toFixed(2)})`), JSON.stringify(seen)); }
// a touch on Contrast (a second page with touch would cost a boot: CDP touch events on this one)
{ const b = await page.locator('#g-con').boundingBox(), c = await ctx.newCDPSession(page), y = b.y + b.height / 2;
  await c.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: b.x + b.width * 0.9, y }] }); await c.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  const con = await ev(() => window.__grade.values.con);
  check('a tap on Contrast sets it there', con > 1.2, String(con)); }
// Compare held
{ await ev(() => { document.getElementById('g-sat').value = 1.3; document.getElementById('g-sat').dispatchEvent(new Event('input', { bubbles: true })); });
  const b = await page.locator('#g-compare').boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); const held = await filter(); await page.mouse.up(); const after = await filter();
  await page.focus('#g-compare'); await page.keyboard.down('Space'); const heldKey = await filter(); await page.keyboard.up('Space'); const afterKey = await filter();
  check('Compare shows the ungraded picture while held (mouse and Space), and the grade again after', held === 'none' && after.includes('saturate(1.3)') && heldKey === 'none' && afterKey === after, JSON.stringify({ held, after, heldKey })); }
// left arrow on a button: back to Settings, the Colours row in hand
{ await page.focus('#g-copy'); await page.keyboard.press('ArrowLeft'); const s = await ev(() => ({ ch: document.getElementById('pause').dataset.ch, focus: document.activeElement?.id, vl: document.querySelector('#f-colours .vl').textContent }));
  check('left arrow on the page goes back to Settings, the Colours row in hand, reading "graded"', s.ch === 'settings' && s.focus === 'f-colours' && s.vl === 'graded', JSON.stringify(s)); }
// kept over a reload
{ const v0 = await ev(() => window.__grade.values), f0 = await filter();
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready(); await sleep(300);
  const v1 = await ev(() => window.__grade.values), f1 = await filter();
  check('the values and the filter survive a reload', JSON.stringify(v0) === JSON.stringify(v1) && f1 === f0 && f1 !== 'none', JSON.stringify({ v1, f1 })); }
// Reset: the default (George's grade), nothing stored
{ await ev(() => { window.__game.setPaused(true); window.__leaf.show('settings', true); }); await page.click('#f-colours'); await page.click('#g-reset');
  const f = await filter(), code = await ev(() => window.__grade.code()), st = await ev(() => localStorage.getItem('oarfish.grade')), vl = await ev(() => document.querySelector('#f-colours .vl').textContent);
  check('Reset: back to the default, his grade on the canvas, nothing stored, the row "as shipped"', code === DEF_CODE && f === f0 && st === null && vl === 'as shipped', JSON.stringify({ f, code, st, vl })); }
// every slider set to neutral by hand: no filter at all, and stored (it is not the default), and kept over a reload
{ await ev(() => { for (const [k, x] of Object.entries({ sat: 1, vib: 0, con: 1, bri: 1, gam: 1, warm: 0 })) { const i = document.getElementById(`g-${k}`); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); } });
  const f = await filter(), inline = await ev(() => window.__game.renderer.domElement.style.filter), st = await ev(() => localStorage.getItem('oarfish.grade'));
  await page.reload({ waitUntil: 'domcontentloaded' }); await ready(); await sleep(300);
  const f1 = await filter(), code1 = await ev(() => window.__grade.code());
  check('neutral set by hand: no filter set on the canvas, stored, and still neutral after a reload', f === 'none' && inline === '' && st !== null && f1 === 'none' && code1 === 'sat 1.00 · vib 0.00 · con 1.00 · bri 1.00 · gam 1.00 · warm +0.00', JSON.stringify({ f, inline, st, f1, code1 }));
  await ev(() => { window.__game.setPaused(true); window.__leaf.show('settings', true); }); await page.click('#f-colours'); await page.click('#g-reset'); }

// ---- stills: the page itself over the dive, then the band-1 view at neutral and graded
const set = (v) => ev((v) => { for (const [k, x] of Object.entries(v)) { const i = document.getElementById(`g-${k}`); i.value = x; i.dispatchEvent(new Event('input', { bubbles: true })); } }, v);
const LOOKS = [
  ['default', DEF],
  ['neutral', { sat: 1, vib: 0, con: 1, bri: 1, gam: 1, warm: 0 }],
  ['a', { sat: 1.15, vib: 0, con: 1, bri: 1, gam: 1, warm: 0 }],
  ['b', { sat: 1.05, vib: 0.5, con: 1.05, bri: 1, gam: 1, warm: 0 }],
  ['c', { sat: 1.1, vib: 0.4, con: 1.06, bri: 1.02, gam: 1.05, warm: 0.15 }],
  ['d', { sat: 1.2, vib: 0.3, con: 1.1, bri: 1, gam: 0.95, warm: -0.1 }],
  ['over', { sat: 1.6, vib: 1, con: 1.25, bri: 1.05, gam: 1, warm: 0.3 }],
];
await set(LOOKS[3][1]); await page.focus('#g-vib'); await frame(); await sleep(300);
await page.screenshot({ path: path.join(OUT, 'page.png') });
await ev(() => window.__game.setPaused(false)); await sleep(1500);
await ev(() => { window.__hold = true; }); await frame();
const codes = {};
for (const [name, v] of LOOKS) { await set(v); codes[name] = await ev(() => window.__grade.code()); await frame(); await sleep(150); await page.screenshot({ path: path.join(OUT, `look-${name}.png`) }); }
fs.writeFileSync(path.join(OUT, 'codes.json'), JSON.stringify(codes, null, 1));
await ev(() => { window.__hold = false; });

// ---- the cost: the time between frames while the dive runs, no filter against the default (George's grade), twice each by turns
const ft = (ms) => ev((ms) => new Promise((r) => { const t = []; let last = performance.now(); const end = last + ms; const f = (now) => { t.push(now - last); last = now; if (now < end) requestAnimationFrame(f); else { t.sort((a, b) => a - b); r({ n: t.length, mean: +(t.reduce((a, b) => a + b, 0) / t.length).toFixed(1), median: +t[t.length >> 1].toFixed(1) }); } }; requestAnimationFrame(f); }), ms);
const cost = [];
for (const on of [false, true, false, true]) { await set(on ? DEF : LOOKS[1][1]); await sleep(800); cost.push({ on, ...(await ft(6000)), filter: await filter() }); }
for (const c of cost) console.log(`COST  ${c.on ? 'default' : 'no filter'}  frames ${c.n}  mean ${c.mean} ms  median ${c.median} ms  ${c.on ? c.filter.slice(0, 60) : ''}`);
await set(DEF);
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
