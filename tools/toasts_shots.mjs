// Stills for the toasts pass's contact sheet: six representative message cards at the same moment of the same dive (world 4242, the book look),
// each as the game says it; the timer hidden against the hairline; and "Said this dive" on the pause leaf at 1440x900 and on a phone on its side.
//   node tools/toasts_shots.mjs <dir> [before|after]     (under the lock; GAME_ROOT=<checkout> photographs another commit, for the "before")
// Each card is the game's own tell(), with the words and kind the game gives that line in this checkout (read off its modules where they live
// there, written out here where they are main.js's own sentences).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = process.env.GAME_ROOT ? path.resolve(process.env.GAME_ROOT) : path.resolve(import.meta.dirname, '..');
const dir = path.resolve(process.argv[2] || 'out/toasts'), which = process.argv[3] || 'after';
fs.mkdirSync(dir, { recursive: true });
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
// the six, as each version says them (keys as a keyboard player sees them)
const CARDS = {
  before: [
    ['grow', 'The big swarm is too big for you yet. Wrap the two small swarms first: each one makes you longer.', { kind: 'teach', title: 'Grow to take the big swarm', kick: '0 of 2' }],
    ['biters', 'Biters go for your tail and fear your head. Coil up, face them, or close a loop round them.', { kind: 'teach' }],
    ['pack', 'Humboldt squid hunt as a pack: one behind you, two ahead at your sides. The one that goes pale strikes next: dash on, or turn on it. A dash or a coil only stuns one, and the others close in while it recovers. Often the best answer is to sprint away: a pack will not follow you far from its water.', { kind: 'teach' }],
    ['shell', 'Dash goes 50% farther.\nShed the segment it rides on, and bait bursts when a hunter reaches it.', { kind: 'shell', kick: 'A shell', title: 'Spire', tone: '#f4e3c1' }],
    ['market', 'Hermit crabs move house in a line, and they take discs. Bring your head to their table and press the key that shows over it: the rings on the table are the price, and the smallest crab’s shell is then yours.', { kind: 'teach' }],
    ['guard', 'The Mason keeps this rift, in his jar. Beat him, or pay him at his stone, and the way down opens.', { kind: 'teach' }],
  ],
  after: [
    ['grow', 'Wrap the 2 small swarms. Each one makes you longer.', { kind: 'teach', title: 'Grow longer first', kick: '0 of 2' }],
    ['biters', 'Biters go for your tail. Face them, coil up, or loop them.', { kind: 'teach' }],
    ['pack', 'A Humboldt pack. The pale one strikes next. Sprint away: they do not follow far.', { kind: 'warn' }],
    ['shell', 'Dash goes 50% farther.\nShed: bait bursts when a hunter reaches it.', { kind: 'shell', kick: 'A shell', title: 'Spire', tone: '#f4e3c1' }],
    ['market', 'Hermit crabs sell shells: 1 disc for each ring on their table.', { kind: 'teach' }],
    ['guard', 'The Mason keeps this rift. Beat him, or bribe him at his stone.', { kind: 'teach' }],
  ],
}[which];
async function open(size, touch) {
  const ctx = await browser.newContext({ viewport: size, ...(touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}) });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript(() => { window.__noNursery = true; window.__hold = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); localStorage.setItem('oarfish.hintlook', JSON.stringify('book')); } catch { /* */ } });
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game; g.setTeach(false, true); g.startRun(4242); g.run.safe = 1e9; g.sim(1); });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const clipOf = async (page, pad = 40) => page.evaluate((p) => { const r = document.getElementById('toast').getBoundingClientRect(); const x = Math.max(0, r.left - p), y = Math.max(0, r.top - p); return { x, y, width: Math.min(innerWidth - x, r.width + 2 * p), height: Math.min(innerHeight - y, r.height + 2 * p) }; }, pad);
// the six cards, one at a time, each 1.2 s after it went up (the old hairline has run down a little)
let page = await open({ width: 1440, height: 900 }, false);
for (const [name, text, o] of CARDS) {
  await page.evaluate(([t, o]) => { const g = window.__game; if (g.dismissCard) while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell(t, 9, o); g.sim(1.2); }, [text, o]);
  await frame(page); await page.screenshot({ path: path.join(dir, `${which}-${name}.png`), clip: { x: 360, y: 560, width: 720, height: 260 } });
}
if (which === 'after') {
  // the timer: hidden (the default) against the hairline, the same card at the same moment
  for (const t of ['hidden', 'hairline']) {
    await page.evaluate((t) => { const g = window.__game; g.cardTimer.set(t); while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell('Your shells are back, in the new order.', 9, { kind: 'note', title: 'The octopus’s garden' }); g.sim(2); }, t);
    await frame(page); await page.screenshot({ path: path.join(dir, `timer-${t}.png`), clip: { x: 420, y: 600, width: 600, height: 200 } });
  }
  await page.evaluate(() => window.__game.cardTimer.set('hidden'));
  // "Said this dive": the six said in a dive, then paused
  const say = async (p) => p.evaluate((cards) => { const g = window.__game; for (const [, t, o] of cards) { g.tell(t, 9, o); g.sim(2); } g.setPaused(true); window.__leaf.show('dive', true); window.__leaf.refresh(true); }, CARDS);
  await say(page); await frame(page); await page.screenshot({ path: path.join(dir, 'said-1440x900.png') });
  await page.context().close();
  page = await open({ width: 844, height: 390 }, true);
  await say(page); await page.evaluate(() => { const l = document.getElementById('lf-said'); l.scrollIntoView({ block: 'start' }); }); await frame(page); await page.screenshot({ path: path.join(dir, 'said-844x390.png') });
  // the phone card, for reference
  await page.evaluate(() => { const g = window.__game; g.setPaused(false); while (g.showing) { g.dismissCard(); g.sim(1 / 60); } g.tell('A Humboldt pack. The pale one strikes next. Sprint away: they do not follow far.', 9, { kind: 'warn' }); g.sim(1); });
  await frame(page); await page.screenshot({ path: path.join(dir, 'phone-card.png') });
}
await page.context().close();
await browser.close(); server.close();
console.log('done', which, dir);
