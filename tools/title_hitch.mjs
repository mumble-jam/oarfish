// tools/title_hitch.mjs: see below
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.HITCH_ROOT || path.resolve(import.meta.dirname, '..')); // HITCH_ROOT: another checkout (a before), with this tool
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
// no autoplay flag here: the browser's own rule, that sound waits for a gesture, is part of what is checked
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });

// Frame times through the front page's dive-in (game/title.js `dive`, FRONT.dive), for the hitch near its end (the owner, 29 Nov: 'there's a short
// freeze closer to the end of the animation of the starting menu - to - game transition'). Opens the page forced on, touches it, waits, presses Dive,
// and logs every animation frame for `--secs` (3.5) s: its time from the press, how long since the last, what the dive's renderer did in it (draws and how
// long they took, programs compiled so far, geometries and textures on the card), the page's state, and the long tasks the browser saw.
// No graphics card here (a software renderer): only a frame against its neighbours means anything.
//   node tools/title_hitch.mjs [--runs 2] [--wait 3] [--secs 3.5] [--json out.json] [--phone] [--throttle 4] [--early] [--quiet]
// --phone: a landscape phone (844 by 390, touch, one pixel to a point: the software renderer's cost is not a phone's GPU); --throttle n: the page's
// CPU slowed n times (CDP Emulation.setCPUThrottlingRate: a throttled desktop, not a phone); --early: a first visit, the early-access note over
// the dive; --quiet: only the summary (the longest frame in the dive-in, after the release, and when the dive was warmed)
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const runs = +arg('--runs', 2), waitS = +arg('--wait', 3), secs = +arg('--secs', 3.5), all = [], phone = process.argv.includes('--phone'), throttle = +arg('--throttle', 1), quiet = process.argv.includes('--quiet');
for (let r = 0; r < runs; r++) {
  const ctx = await browser.newContext(phone ? { viewport: { width: 844, height: 390 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 } : { viewport: { width: 1440, height: 820 } }); const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.addInitScript(() => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
  const cdp0 = await ctx.newCDPSession(page); if (throttle > 1) await cdp0.send('Emulation.setCPUThrottlingRate', { rate: throttle });
  await page.goto(url + '?title=1' + (process.argv.includes('--early') ? '&early=1' : ''), { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__front?.ready === true', null, { timeout: 300000 });
  // --hasty: the player who wakes the page and presses Dive at once, before the dive is built behind it (Dive waits for it, then dives at once)
  const hasty = process.argv.includes('--hasty');
  if (hasty) { if (phone) await page.touchscreen.tap(422, 150); else await page.mouse.click(700, 300); await new Promise((ok) => setTimeout(ok, 400)); await page.keyboard.press('Enter');
    await page.waitForFunction('window.__game && window.__front.state === "diving"', null, { timeout: 600000, polling: 5 }); }
  else { await page.waitForFunction('window.__ready === true', null, { timeout: 600000 });
    if (phone) await page.touchscreen.tap(422, 150); else await page.mouse.click(700, 300); await new Promise((ok) => setTimeout(ok, waitS * 1000)); }
  const warmedAtPress = await page.evaluate(() => window.__front.warmed === true);
  await page.evaluate(() => { const F = window.__front; const t = performance.now(); (function w() { if (F.warmed) { window.__warmedAt = performance.now(); return; } setTimeout(w, 10); })(); });
  await page.evaluate(() => { const g = window.__game, R = g.renderer, log = window.__hitch = { frames: [], long: [], t0: 0 }; let cur = null;
    const real = R.render.bind(R); let seen = R.info.programs?.length || 0; R.render = (s, c) => { const a = performance.now(); if (cur && !cur.draws) cur.before = +(a - cur.now).toFixed(0); real(s, c); const d = performance.now() - a; if (cur) { cur.draws++; cur.drawMs += d; const P = R.info.programs || []; if (P.length > seen) { cur.newPrograms = P.slice(seen).map((p) => `${p.name || '?'}:${(p.cacheKey || '').slice(0, 160)}`); seen = P.length; } } };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) log.long.push({ at: +(e.startTime - log.t0).toFixed(0), ms: +e.duration.toFixed(0) }); }).observe({ type: 'longtask', buffered: false });
    let last = performance.now();
    const f = (now) => { if (cur) log.frames.push(cur); const F = window.__front;
      cur = { now, at: +(now - log.t0).toFixed(0), dt: +(now - last).toFixed(0), draws: 0, drawMs: 0, programs: R.info.programs?.length || 0, geo: R.info.memory.geometries, tex: R.info.memory.textures, state: F.state, holds: F.holds, played: +g.session.played.toFixed(2) };
      last = now; if (now - log.t0 < 1e9) requestAnimationFrame(f); };
    requestAnimationFrame(f); });
  const cdp = await ctx.newCDPSession(page); const prof = process.argv.includes('--profile');
  if (prof) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 500 }); await cdp.send('Profiler.start'); }
  const origin = await page.evaluate(() => { window.__hitch.t0 = performance.now(); return performance.timeOrigin + window.__hitch.t0; }); if (!hasty) await page.keyboard.press('Enter');
  await new Promise((ok) => setTimeout(ok, secs * 1000));
  const log = await page.evaluate(() => { const l = window.__hitch; return { frames: l.frames.filter((x) => x.at >= -50).map((x) => ({ ...x, now: undefined, drawMs: +x.drawMs.toFixed(0) })), long: l.long }; });
  if (prof) { // where the main thread's time went in each long task after the press: self time by function, the top ten
    const { profile } = await cdp.send('Profiler.stop'); const byId = new Map(profile.nodes.map((n) => [n.id, n])); let t = profile.startTime;
    const t0 = (origin - performance.timeOrigin) * 0; // (the profile's clock is the page's monotonic one in µs: matched through the long tasks' own times)
    const pageNow = await page.evaluate(() => performance.now()), endUs = profile.endTime, offset = endUs / 1000 - pageNow; // page ms = profile ms - offset
    const samples = profile.samples.map((id, i) => { t += profile.timeDeltas[i]; return { id, ms: t / 1000 - offset }; });
    const t0p = await page.evaluate(() => window.__hitch.t0);
    for (const L of log.long.filter((x) => x.at > 0)) { const a = t0p + L.at, b = a + L.ms, self = new Map();
      samples.forEach((sm, i) => { if (sm.ms < a || sm.ms > b) return; const n = byId.get(sm.id), cf = n.callFrame, k = `${cf.functionName || '(anon)'} ${cf.url.split('/').pop()}:${cf.lineNumber + 1}`; self.set(k, (self.get(k) || 0) + (profile.timeDeltas[i + 1] || 0) / 1000); });
      const top = [...self].sort((p, q) => q[1] - p[1]).slice(0, 10).map(([k, v]) => `${v.toFixed(0)}ms ${k}`); L.top = top; }
  }
  const warmAt = await page.evaluate(() => (window.__warmedAt ? +(window.__warmedAt - window.__hitch.t0).toFixed(0) : null));
  const dive = log.frames.filter((x) => x.at >= 0 && x.at < 2600), rel = log.frames.find((x) => !x.holds && x.at >= 0), after = rel ? log.frames.filter((x) => x.at >= rel.at && x.at < rel.at + 1500) : [];
  const worst = (L) => L.reduce((m, x) => (x.dt > m.dt ? x : m), { dt: 0, at: null });
  console.log(`\nrun ${r + 1} summary${phone ? ' (phone 844x390)' : ''}${throttle > 1 ? ` (CPU ${throttle}x slower)` : ''}: warmed at the press: ${warmedAtPress}${warmedAtPress ? '' : `, warmed ${warmAt} ms after it`}; the release at ${rel?.at} ms; longest frame in the dive-in (0 to 2.6 s) ${worst(dive).dt} ms at ${worst(dive).at}; in the 1.5 s from the release ${worst(after).dt} ms at ${worst(after).at}; frames in the dive-in ${dive.length}`);
  if (quiet) { all.push(log); await ctx.close(); continue; }
  console.log(`\nrun ${r + 1}: at(ms from Dive)  dt  draws drawMs programs geo tex state`);
  for (const x of log.frames) console.log([x.at, x.dt, x.draws, x.drawMs, x.before ?? '', x.programs, x.geo, x.tex, x.state, x.holds ? 'held' : '', x.newPrograms ? x.newPrograms.join(',') : ''].join('\t'));
  console.log('long tasks'); for (const L of log.long) console.log(`  at ${L.at} ms, ${L.ms} ms${L.top ? '\n    ' + L.top.join('\n    ') : ''}`);
  all.push(log); await ctx.close();
}
if (arg('--json')) fs.writeFileSync(arg('--json'), JSON.stringify(all));
await browser.close(); server.close();
