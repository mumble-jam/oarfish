// The marked words, full against quiet (keywords.js; the owner, 4 Dec, of the pause page's Shells worn list: 'i think it's overloaded and i don't
// like the symbols (i'd prefer something closer to the shells icons)'). Photographs, from the game itself: three message cards (a lesson, a
// notice, a warning) in both marks looks, book and glass, at true size and at 2x; the Shells worn list with Tusk, Coil and Fan; the seven
// engravings enlarged beside three shell signs; "Said this dive" on a phone on its side (844x390); and QUIET's two open choices (small caps
// for the marked word, the hunters' word in the warning red). `python3 tools/marks_sheet.py <out.jpg> <dir>` lays them out.
//   node tools/marks_shots.mjs <dir>        (under the lock: one browser, three pages, about 3 min)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT ? path.resolve(process.env.GAME_ROOT) : path.resolve(import.meta.dirname, '..');
const OUT = path.resolve(process.argv[2] || 'out/marks'); fs.mkdirSync(OUT, { recursive: true });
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const NOISE = /fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/;
async function open(opts) {
  const ctx = await browser.newContext(opts); const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !NOISE.test(m.text())) console.log('[error]', m.text().slice(0, 300)); });
  await page.addInitScript(() => { window.__noNursery = true; window.__hold = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch { /* */ } });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await page.evaluate(async () => { const g = window.__game; g.setTeach(false, true); g.startRun(4242); g.run.safe = 1e9; g.sim(0.5); window.__kw = await import('/game/keywords.js'); });
  await page.evaluate(() => document.fonts.ready);
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shotEl = async (page, sel, file, pad = 14) => { const b = await page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; }, sel);
  await page.screenshot({ path: path.join(OUT, file), clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.w + pad * 2, height: b.h + pad * 2 } }); };
const setMarks = (page, mode, tryo = { face: 'bold', red: false }) => page.evaluate(({ mode, tryo }) => { window.__kw.marks.set(mode); window.__kw.setMarksTry(tryo); }, { mode, tryo });

// the three cards: real lines of the game, each with more than one term so the quiet pick shows
const CARDS = {
  lesson: ['Biters go for your tail. Face them, coil up, or loop them.', { kind: 'teach', title: 'Biters' }],
  notice: ['Eating charges your crest. Dash farther, next ram 2× harder.', { kind: 'note', title: 'Full length' }],
  warning: ['A leech is on you. Tap Dash to throw it off, or wrap it tight to crush it.', { kind: 'warn', title: 'A leech' }],
};
const DECIDED = await (async () => { const src = fs.readFileSync(path.join(ROOT, 'game/keywords.js'), 'utf8'); const m = src.match(/export const MARKS = \{ face: '(\w+)', red: (\w+) \}/); return { face: m[1], red: m[2] === 'true' }; })();
for (const dsf of [1, 2]) {
  const page = await open({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: dsf });
  for (const look of ['book', 'glass']) for (const mode of ['full', 'quiet']) for (const [k, [text, o]] of Object.entries(CARDS)) {
    await setMarks(page, mode, DECIDED);
    await page.evaluate(({ look, text, o }) => { const g = window.__game; g.hintLook.set(look); while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell(text, 0, o); g.sim(0.5); }, { look, text, o });
    await frame(page); await shotEl(page, '#toast', `card-${k}-${look}-${mode}-${dsf}x.png`);
  }
  if (dsf === 2) {
    // QUIET's open choices on the book card and the list: small caps, and the hunters' word red
    for (const [name, tryo] of [['caps', { face: 'caps', red: false }], ['red', { face: 'bold', red: true }]]) {
      await setMarks(page, 'quiet', tryo);
      for (const [k, [text, o]] of Object.entries(CARDS)) { await page.evaluate(({ text, o }) => { const g = window.__game; g.hintLook.set('book'); while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell(text, 0, o); g.sim(0.5); }, { text, o }); await frame(page); await shotEl(page, '#toast', `try-${name}-${k}.png`); }
    }
    // the Shells worn list with Tusk, Coil and Fan, as in the owner's picture
    await page.evaluate(() => { const g = window.__game; while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.run.segs = 16; g.buildFish(16); g.dropShells(); for (const t of ['tusk', 'coil', 'fan']) g.giveShell(t); g.sim(0.2); g.setPaused(true); window.__leaf.show('dive', true); });
    for (const [mode, tryo, file] of [['full', DECIDED, 'shells-full.png'], ['quiet', DECIDED, 'shells-quiet.png'], ['quiet', { face: 'caps', red: false }, 'try-caps-shells.png'], ['quiet', { face: 'bold', red: true }, 'try-red-shells.png']]) {
      await setMarks(page, mode, tryo); await page.evaluate(() => window.__leaf.refresh(true)); await frame(page); await shotEl(page, '#lf-shells', file, 10);
    }
    // the seven engravings enlarged, beside three shell signs, and at true size in a line
    await setMarks(page, 'quiet', DECIDED);
    await page.evaluate(async () => {
      const { ENGRAVING, mark } = window.__kw, { shellSign } = await import('/game/leaf.js'), { SHELLS } = await import('/game/shells.js');
      const d = document.createElement('div'); d.id = 'kw-board'; d.className = 'kw-paper';
      d.style.cssText = 'position:fixed;left:0;top:0;z-index:99;width:1180px;background:#f3eedb url(menu/paper.jpg) 18% 40% / 220% auto;color:#3b3026;padding:20px 24px;font:400 15px/1.4 "Old Standard TT",Georgia,serif';
      const big = (svg) => `<div style="width:96px;height:96px">${svg.replace('<svg ', '<svg style="width:96px;height:96px;display:block;color:#3b3026" ')}</div>`;
      const cell = (svg, name) => `<div style="display:flex;flex-direction:column;align-items:center;gap:6px;width:122px">${big(svg)}<div style="font:italic 400 13px/1 'Old Standard TT',serif;color:#665848">${name}</div></div>`;
      const words = { dash: 'dash', stamina: 'stamina', loop: 'loop', bait: 'bait', light: 'lure', segment: 'segment', hunter: 'hunters' };
      const eng = (t) => mark(words[t]).replace(/<svg class="kw-i" [\s\S]*?<\/svg>/, '').match(/<svg class="kw-i kw-e"[\s\S]*?<\/svg>/)[0].replace(' class="kw-i kw-e"', '');
      const truth = Object.keys(ENGRAVING).map((t) => `<span style="margin-right:22px">${mark(`${words[t]}`)}</span>`).join('');
      d.innerHTML = `<div style="display:flex;gap:4px;align-items:flex-end">${Object.keys(ENGRAVING).map((t) => cell(eng(t), t)).join('')}<div style="width:18px"></div>${['tusk', 'coil', 'fan'].map((t) => cell(shellSign(t, SHELLS[t].colour), `${SHELLS[t].name} (shell sign)`)).join('')}</div>
        <div style="margin-top:18px;font-size:15px">At true size, 15 px: ${truth}</div>
        <div style="margin-top:8px;font-size:13.5px">On a card, 13.5 px: ${truth}</div>
        <div style="margin-top:8px;font-size:15px;display:flex;gap:10px;align-items:center">The shell signs at their size, 22 px: ${['tusk', 'coil', 'fan'].map((t) => shellSign(t, SHELLS[t].colour).replace('<svg ', '<svg style="width:22px;height:22px" ')).join('')}</div>`;
      document.body.appendChild(d);
    });
    await frame(page); await shotEl(page, '#kw-board', 'icons.png', 0);
    await page.evaluate(() => document.getElementById('kw-board').remove());
  }
  await page.context().close();
}
// "Said this dive" on a phone on its side, full against quiet
{
  const page = await open({ viewport: { width: 844, height: 390 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  await page.evaluate(() => {
    const g = window.__game; while (g.showing) { g.dismissCard(); g.sim(1 / 60); }
    const said = [['Dash into the jar to break it: tap Dash.', { kind: 'teach', title: 'The jar' }], ['Grow longer first. Each shell needs 3 segments to ride on.', { kind: 'warn', title: 'No room yet' }],
      ['Biters go for your tail. Face them, coil up, or loop them.', { kind: 'teach', title: 'Biters' }], ['Many small cold lights are food. One warm light is a lure.', { kind: 'note' }],
      ['Eating charges your crest. Dash farther, next ram 2× harder.', { kind: 'note', title: 'Full length' }], ['A bite knocks discs loose. Swim back through them before they fade.', { kind: 'warn' }]];
    for (const [t, o] of said) { g.tell(t, 0, o); g.sim(2); }
    g.setPaused(true); window.__leaf.show('dive', true);
  });
  for (const mode of ['full', 'quiet']) {
    await setMarks(page, mode, DECIDED);
    await page.evaluate(() => { window.__leaf.refresh(true); const cap = document.querySelector('.lf-said-cap'); cap.scrollIntoView({ block: 'start' }); });
    await frame(page); await page.screenshot({ path: path.join(OUT, `said-${mode}.png`) });
  }
  await page.context().close();
}
await browser.close(); server.close();
console.log('marks shots written to', OUT);
