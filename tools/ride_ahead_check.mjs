// The coiled ancestor settled ahead (game/ride.js settleAhead), in the page: under the lock, as every browser run.
//   node tools/ride_ahead_check.mjs [checks|cost|old] [--secs 40] [--seeds 11,61,88,2,4242] [--lab]   (--lab: the long pieces named by file and line)
// checks (the small check, a page with the currents switch on and one with it off):
//   - a scripted dive in an ordinary world: the fish idles in the 1st band, real frames; the choice is ready before the descent; entering the
//     2nd band then takes the spot Node takes (tools/headless: the band settled at once), the first frame is handed the plan (nothing laid);
//   - not ready (the Workbench's jump straight to the band, nothing sliced yet): the rest is run at once, the same spot (`late`);
//   - the switch off: the choice is still made ahead, and entering lays nothing (the plan is left unused).
// cost: for each world, the slices' time in each frame of the 1st band over `--secs` real seconds (the time they add to a frame), and the
//   frames' own times; then the rest is finished in bigger slices and the 2nd band entered: the time it takes (enterFloor and the first frame).
// old: world 11 entered in the page as it was at 4e5a757 and at 513af8d, the switch on and off (their game/ from out/headless/).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { load } from './headless.mjs';
const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2), flag = (f, d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; };
const secs = +flag('--secs', 40), seeds = flag('--seeds', '11,61,88,2,4242').split(',').map(Number), parts = args.length ? args : ['checks', 'cost', 'old'];
const lab = args.includes('--lab'); if (lab) args.splice(args.indexOf('--lab'), 1);
let gameDir = process.env.GAME_DIR || path.join(ROOT, 'game'); // (GAME_DIR: another copy of game/)
if (lab) { // --lab: a copy of game/ (out/lab/game) whose every bare `yield;` carries its file and line, so the long pieces are named
  const D = path.join(ROOT, 'out/lab/game'); fs.rmSync(D, { recursive: true, force: true }); fs.mkdirSync(D, { recursive: true });
  for (const f of fs.readdirSync(path.join(ROOT, 'game'))) { const p = path.join(ROOT, 'game', f);
    if (fs.statSync(p).isDirectory()) fs.cpSync(p, path.join(D, f), { recursive: true });
    else if (!f.endsWith('.js')) fs.copyFileSync(p, path.join(D, f));
    else fs.writeFileSync(path.join(D, f), fs.readFileSync(p, 'utf8').split('\n').map((l, i) => l.replace(/\byield;/g, `yield '${f}:${i + 1}';`)).join('\n')); }
  gameDir = D; }
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : u.startsWith('/game/') ? path.join(gameDir, u.slice(6)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
async function open(currents) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript((c) => { window.__noNursery = true; try { localStorage.setItem('oarfish.currents', c ? '1' : '0'); const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }, currents);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
  await page.evaluate(() => { window.__hold = true; });
  return page;
}
// where Node puts him (the band settled at once, as the tools do)
const G = await load(), RN = await G.mod('ride.js');
const nodeSpot = (seed) => { RN.forget(); const w = G.build(seed, 1).world, r = { pick: w.ride?.pick ?? 0, at: w.landmark ? [w.landmark.x, w.landmark.z] : null }; w.dispose(); return r; };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const q = (l, p) => { const v = [...l].sort((a, b) => a - b); return v.length ? v[Math.min(v.length - 1, Math.floor(p * v.length))] : NaN; };
// a fresh dive in world `seed`, played in real frames (the fish left alone) until `done()` or `limit` seconds
async function play(page, seed, limit, until = 'ready') {
  await page.evaluate((s) => { const g = window.__game; window.__hold = true; g.startRun(s); g.run.hush = 0; window.__frames = []; let last = performance.now();
    const f = (t) => { window.__frames.push(t - last); last = t; if (window.__framesOn) requestAnimationFrame(f); }; window.__framesOn = true; requestAnimationFrame(f); window.__hold = false; }, seed);
  const t0 = Date.now();
  for (;;) { await sleep(1000);
    const s = await page.evaluate(async (s) => { const R = await import('/game/ride.js'); const st = R.rideState(s, 1); return { chosen: st.chosen, t: window.__game.run.time, floor: window.__game.run.floor }; }, seed);
    if ((until === 'ready' && s.chosen !== null) || (Date.now() - t0) / 1000 > limit) return s; }
}
async function stats(page, seed) {
  return page.evaluate(async (s) => { const R = await import('/game/ride.js'); const st = R.rideState(s, 1), job = st.job, rd = st.ready?.ahead;
    window.__framesOn = false; const fr = window.__frames.slice(5); return { job: job ? { times: job.times, frames: job.frames, worst: job.worst, piece: job.stats.longest, spent: job.stats.spent, pieces: job.stats.pieces, long: job.stats.long.sort((a, b) => b[0] - a[0]).slice(0, 6) } : null, ready: rd || null, chosen: st.chosen, frames: fr }; }, seed);
}
async function enter(page) { // the 2nd band entered from above as the rift does it, and its first frame (curBuild when the switch is on)
  return page.evaluate(() => { const g = window.__game; window.__hold = true; const t = performance.now(); g.enterFloor(1, true); g.sim(1 / 60); const ms = performance.now() - t;
    const w = g.world, lm = w.landmark; return { ms, pick: w.ride?.pick ?? 0, at: lm ? [lm.x, lm.z] : null, ahead: w.ride?.ahead || null, planLeft: !!w.ride?.plan, handed: !!w.ride && 'plan' in w.ride }; });
}
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

if (parts.includes('checks')) {
  for (const on of [true, false]) {
    const page = await open(on), tag = on ? 'currents on' : 'currents off', seed = on ? 2 : 3, want = nodeSpot(seed);
    const s = await play(page, seed, 900);
    check(`${tag}: world ${seed}, the choice is ready in the 1st band`, s.chosen !== null && s.floor === 0, `after ${s.t.toFixed(1)} s of the dive (none in its first ${6} s)`);
    const e = await enter(page);
    check(`${tag}: entering the 2nd band takes Node's spot`, e.pick === want.pick && same(e.at, want.at), `spot ${e.pick + 1} at ${e.at?.map((v) => v.toFixed(2))}, Node ${want.pick + 1} at ${want.at?.map((v) => v.toFixed(2))}`);
    check(`${tag}: it was settled ahead, not on the way down`, e.ahead && !e.ahead.late, JSON.stringify(e.ahead));
    if (on) check(`${tag}: the first frame was handed the plan (nothing laid on entering)`, e.handed && !e.planLeft, `${e.ms.toFixed(0)} ms`);
    else check(`${tag}: entering lays nothing (the plan is left unused)`, e.handed && e.planLeft, `${e.ms.toFixed(0)} ms`);
    // not ready: straight to the band
    const s2 = 11, want2 = nodeSpot(s2);
    const e2 = await page.evaluate(async (s) => { const g = window.__game, R = await import('/game/ride.js'); window.__hold = true; g.startRun(s); // (one frame's slice under way, as if the descent came at once)
      const job = (await import('/game/world.js')).aheadOf({ seed: s, floor: 1, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, nest: null }); job?.step(3);
      const t = performance.now(); g.enterFloor(1, true); g.sim(1 / 60); const ms = performance.now() - t, w = g.world; return { ms, pick: w.ride?.pick ?? 0, at: w.landmark ? [w.landmark.x, w.landmark.z] : null, ahead: w.ride?.ahead || null }; }, s2);
    check(`${tag}: not ready (world ${s2} entered at once): the rest is run on the way down, the same spot`, e2.ahead?.late && e2.pick === want2.pick && same(e2.at, want2.at), `spot ${e2.pick + 1}, ${(e2.ms / 1000).toFixed(1)} s`);
    await page.context().close();
  }
}

if (parts.includes('cost')) {
  for (const on of [true, false]) {
    const page = await open(on), tag = on ? 'on' : 'off';
    for (const seed of on ? seeds : [11, 2]) {
      await play(page, seed, secs, 'none');
      const st = await stats(page, seed), t = st.job?.times || [];
      // finish it in bigger slices (the test only), then go down
      const rest = await page.evaluate(async (s) => { const R = await import('/game/ride.js'); const old = R.RIDE.ahead.slice; R.RIDE.ahead.slice = 60; window.__hold = false;
        for (let i = 0; i < 2000 && R.rideState(s, 1).chosen === null; i++) await new Promise((r) => setTimeout(r, 200)); R.RIDE.ahead.slice = old; window.__hold = true; return R.rideState(s, 1).chosen; }, seed);
      const e = await enter(page);
      const fr = st.frames;
      console.log(JSON.stringify({ currents: tag, seed, sliced: t.length, sliceMs: { p50: +q(t, 0.5).toFixed(2), p99: +q(t, 0.99).toFixed(2), max: +Math.max(0, ...t).toFixed(2), over4: t.filter((x) => x > 4).length }, frameMs: { p50: +q(fr, 0.5).toFixed(1), p99: +q(fr, 0.99).toFixed(1) }, spent: st.job && Math.round(st.job.spent), long: st.job?.long, chosen: rest, enter: Math.round(e.ms), pick: e.pick, late: e.ahead?.late }));
    }
    await page.context().close();
  }
}

if (parts.includes('old')) {
  for (const ref of ['4e5a757', '513af8d']) {
    const L = await load({ ref }); gameDir = L.dir;
    for (const on of [true, false]) {
      const page = await open(on);
      const e = await page.evaluate(() => { const g = window.__game; window.__hold = true; g.startRun(11); g.sim(0.1); const t = performance.now(); g.enterFloor(1, true); g.sim(1 / 60); return { ms: performance.now() - t, at: g.world.landmark ? [g.world.landmark.x, g.world.landmark.z] : null }; });
      console.log(JSON.stringify({ ref, currents: on ? 'on' : 'off', seed: 11, enter: Math.round(e.ms), at: e.at }));
      await page.context().close();
    }
  }
  gameDir = process.env.GAME_DIR || path.join(ROOT, 'game');
}
console.log(failures ? `${failures} FAILED` : 'all passed');
await browser.close(); server.close();
process.exit(failures ? 1 : 0);
