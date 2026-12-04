// The bed's shape (game/bed.js): stills of the same spots and cameras on the three beds (bold, gentle, flat: the Workbench's "Bed: bold / gentle /
// flat"), for the sheet.
//   node tools/bed_shots.mjs [--out out/bed] [--styles bold,gentle,flat]   (under the lock, as every browser run; CHROME=/usr/bin/google-chrome here)
//   python3 tools/bed_sheet.py <out.jpg> [dir]     the sheet: each view flat, gentle and bold side by side
// World 4242. The spots are chosen on the bold bed (an open stretch where the dunes stand highest, two low views across open ground with the
// horizon in them, a ruin where its columns stand thickest, a lone column with its scour bowl, a fallen column half buried (the camera's line
// clear of every solid), the fall toward the rift, the nursery's way, one open view on bands 2, 4 and 5) and the same spots and cameras are shot
// again on the gentle and the flat bed; band 1's open stretch in both cameras, and once with the water light on (its caustics over the dunes).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), OUT = (() => { const i = argv.indexOf('--out'); return i < 0 ? 'out/bed' : argv[i + 1]; })();
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
fs.mkdirSync(OUT, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let failures = 0; const errors = [];
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const ctx = await browser.newContext({ viewport: { width: 960, height: 540 }, deviceScaleFactor: 1 });
async function open(bed, nursery = false) {
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { errors.push(`[pageerror] ${e.message}`); console.log('[pageerror]', e.message); });
  page.on('console', (m) => { const t = m.text(); if ((m.type() === 'error' || /Shader Error|WebGLProgram/.test(t)) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(t)) { errors.push(`[${m.type()}] ${t.slice(0, 300)}`); console.log(`[${m.type()}]`, t.slice(0, 300)); } });
  await page.addInitScript(([b, n]) => { if (!n) window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'look' })); localStorage.setItem('oarfish.bed', JSON.stringify(b)); } catch {} }, [bed, nursery]);
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await sleep(300);
  await page.evaluate(() => { window.__hold = true; const g = window.__game; g.teach.on = false;
    const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none,
      put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
      calm() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
      fresh(band, nursery) { if (nursery) { g.setTeach(true, true); } g.startRun(4242); g.run.hush = 0; if (band) g.enterFloor(band, false); this.calm(); g.run.segs = 14; g.run.debt.whole = 14; g.run.longest = 14; g.buildFish(14); g.sim(1, none()); document.getElementById('toast')?.classList.remove('on'); },
      // the fish at (x, y, z) heading yaw; the camera (look: the adventure camera, point: the plate) turned `turn` from behind it, pitched, zoomed
      view(o) { g.setMode(o.mode || 'look'); this.put(o.x, o.y, o.z, o.yaw); g.rig.speed = 0; g.cam.zoom = o.zoom ?? 1; g.cam.ease = null;
        g.sim(o.settle ?? 0.4, { ...none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true }); g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); if (o.pitch !== undefined) g.cam.pitch = o.pitch; g.snap(); },
    };
  });
  return page;
}
const ev = (page, fn, arg) => page.evaluate(fn, arg);
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
async function shoot(page, name, v, style) { await ev(page, (v) => window.T.view(v), v); await ev(page, () => { document.getElementById('card')?.classList.remove('on'); document.getElementById('toast')?.classList.remove('on'); window.__game.sim(0.02, window.T.none()); window.__game.snap(); }); await frame(page); await frame(page); await sleep(150);
  await page.screenshot({ path: path.join(OUT, `${name}-${style}.png`) }); }
// where to look, worked out on the bold bed (the same numbers are used on the others)
const spots = (page, band) => ev(page, (band) => { const g = window.__game, w = g.world, P = w.bed.plan, s = w.spawn, wr = w.wrap, solids = w.solids.filter((c) => !c.off), H = (x, z) => w.height(x, z);
  const clear = (x, z, r) => solids.every((c) => Math.hypot(wr(c.x - x), wr(c.z - z)) > r + (c.r || 0)) && w.sites.every((t) => Math.hypot(wr(t[0] - x), wr(t[1] - z)) > t[2] + 4) && (!w.rift || w.rift.in(x, z) < -20);
  // the camera's line from a point back along a heading clear of every solid (so the camera is never inside a column)
  const lineClear = (x, z, yaw, back = 13) => { for (let d = 1; d <= back; d += 1) { const px = x - Math.sin(yaw) * d, pz = z - Math.cos(yaw) * d; if (solids.some((c) => Math.hypot(wr(c.x - px), wr(c.z - pz)) < (c.r || 0) + 1.2 && (c.top === undefined || c.top > H(px, pz) + 0.8))) return false; } return true; };
  let open = null; for (let x = 3; x < w.size; x += 6) for (let z = 3; z < w.size; z += 6) { if (!clear(x, z, 12)) continue; let lo = 1e9, hi = -1e9; for (let a = -10; a <= 10; a += 2.5) for (let b = -10; b <= 10; b += 2.5) { const h = H(x + a, z + b); lo = Math.min(lo, h); hi = Math.max(hi, h); } if (!open || hi - lo > open.relief) open = { x, z, relief: hi - lo }; }
  const out = {}, [wx, wz] = P.wind;
  if (open) { const yaw = Math.atan2(-wx, -wz) + 0.4, fx = open.x - Math.sin(yaw) * 8, fz = open.z - Math.cos(yaw) * 8; // looking up-current, the steep faces toward us
    out.open = { x: fx, y: H(fx, fz) + 2.4, z: fz, yaw, pitch: 0.08, zoom: 1.5 }; out.plate = { mode: 'point', x: open.x, y: H(open.x, open.z) + 3.2, z: open.z, yaw, zoom: 1.3 }; }
  // two low views over the widest open ground, the camera nearly level so that the horizon shows the crests: one down-current (the backs, then the
  // lee faces dropping away), one across the wind (the dunes side on: a long back and a steep lee in each silhouette)
  let wide = null; for (let x = 3; x < w.size; x += 6) for (let z = 3; z < w.size; z += 6) { if (!clear(x, z, 4)) continue; let n = 0; for (let d = 6; d <= 36; d += 6) for (const a of [0, 1.57, 3.14, 4.71]) { const px = x + Math.sin(a) * d, pz = z + Math.cos(a) * d; if (clear(px, pz, 2)) n++; } if (!wide || n > wide.n) wide = { x, z, n }; }
  if (wide) { const down = Math.atan2(wx, wz), across = down + Math.PI / 2;
    out.horizon1 = { x: wide.x, y: H(wide.x, wide.z) + 2.0, z: wide.z, yaw: down, pitch: -0.02, zoom: 1.25 };
    out.horizon2 = { x: wide.x, y: H(wide.x, wide.z) + 2.0, z: wide.z, yaw: across, pitch: -0.02, zoom: 1.25 }; }
  if (band !== 0) return out;
  // a ruin where its columns stand thickest
  const cols = w.discSpots.filter((q) => q.k === 'column'); let R = null; for (const a of cols) { const n = cols.filter((b) => Math.hypot(wr(a.x - b.x), wr(a.z - b.z)) < 10).length; if (!R || n > R.n) R = { x: a.x, z: a.z, n }; }
  if (R) { const yaw = Math.atan2(wx, wz) + 0.9, fx = R.x - Math.sin(yaw) * 11, fz = R.z - Math.cos(yaw) * 11; out.ruin = { x: fx, y: H(fx, fz) + 3.2, z: fz, yaw, pitch: 0.3, zoom: 1.2 }; }
  // a lone column with its bowl, drift and hollow
  const pits = P.features.filter((f) => f.k === 'pit' && f.r < 1.2 && P.features.filter((o) => o.k === 'pit' && Math.hypot(wr(o.x - f.x), wr(o.z - f.z)) < 9).length === 1 && P.level.every(([x, z, r]) => Math.hypot(wr(x - f.x), wr(z - f.z)) > r + 8));
  const pc = pits[0]; if (pc) { const yaw = Math.atan2(wx, wz) + 1.4, fx = pc.x - Math.sin(yaw) * 7, fz = pc.z - Math.cos(yaw) * 7; out.foot = { x: fx, y: H(fx, fz) + 2.2, z: fz, yaw, pitch: 0.42, zoom: 0.8 }; }
  // a fallen column half buried: the fish 6 m off it, turned so that the camera's line behind it is clear of every column (the first sheet's camera stood inside one)
  const md = P.features.find((f) => f.k === 'mound' && f.r > 0.6 && P.level.every(([x, z, r]) => Math.hypot(wr(x - f.x), wr(z - f.z)) > r + 4)) || P.features.find((f) => f.k === 'mound');
  if (md) { let best = null; for (let k = 0; k < 24; k++) { const yaw = 0.7 + (k * Math.PI * 2) / 24, fx = md.x - Math.sin(yaw) * 6, fz = md.z - Math.cos(yaw) * 6; if (lineClear(fx, fz, yaw, 14)) { best = { yaw, fx, fz }; break; } }
    if (best) out.buried = { x: best.fx, y: H(best.fx, best.fz) + 1.8, z: best.fz, yaw: best.yaw, pitch: 0.35, zoom: 0.8 }; }
  // the fall toward the rift: from 55 m out on the way from the start, looking at the rift, low
  if (w.rift) { const r = w.rift, dx = wr(r.x - s.x), dz = wr(r.z - s.z), L = Math.hypot(dx, dz), ux = dx / L, uz = dz / L, fx = r.x - ux * 55, fz = r.z - uz * 55, yaw = Math.atan2(ux, uz) + 0.25; out.rift = { x: fx, y: H(fx, fz) + 2.0, z: fz, yaw, pitch: 0.03, zoom: 1.7 };
    const fx2 = r.x - ux * 50 + uz * 14, fz2 = r.z - uz * 50 - ux * 14; out.rift2 = { mode: 'point', x: fx2, y: H(fx2, fz2) + 3, z: fz2, yaw: Math.atan2(ux, uz) - 0.3, zoom: 1.6 }; } // (and from the plate, 50 m out)
  return out; }, band);
const STYLES = ['bold', 'gentle', 'flat'];
async function run(style, plans, page) { const want = plans || {};
  for (const band of [0, 1, 2, 3, 4]) { await ev(page, (b) => window.T.fresh(b), band); const sp = plans ? plans[band] : await spots(page, band); want[band] = sp;
    for (const [k, v] of Object.entries(sp)) await shoot(page, `b${band + 1}-${k}`, v, style);
    if (band === 0 && sp.open) { await ev(page, () => window.__game.wlight.set('on', true)); await shoot(page, 'b1-light', { ...sp.open, pitch: 0.35, zoom: 1.2 }, style); if (sp.horizon2) await shoot(page, 'b1-lighth', sp.horizon2, style); await ev(page, () => window.__game.wlight.set('on', false)); } }
  return want; }
const firstPage = await open('bold'); const plans = await run('bold', null, firstPage); await firstPage.close();
const ONLY = (() => { const i = argv.indexOf('--styles'); return i < 0 ? STYLES : argv[i + 1].split(','); })(); // (--styles bold: shoot only those again, the others' stills kept)
for (const style of ['gentle', 'flat'].filter((k) => ONLY.includes(k))) { const page = await open(style); await run(style, plans, page); await page.close(); }
// the nursery's paved way, every bed
for (const style of STYLES.filter((k) => ONLY.includes(k))) { const page = await open(style, true); await ev(page, () => window.T.fresh(0, true));
  const v = await ev(page, () => { const g = window.__game, n = g.world.nursery, h = n.hoops[0], s = g.world.spawn, yaw = Math.atan2(h.x - s.x, h.z - s.z), fx = s.x - Math.sin(yaw) * 3, fz = s.z - Math.cos(yaw) * 3; return { x: fx, y: g.world.height(fx, fz) + 2.6, z: fz, yaw, pitch: 0.2, zoom: 1.4 }; });
  await shoot(page, 'b1-nursery', plans.nursery || (plans.nursery = v), style); await page.close(); }
fs.writeFileSync(path.join(OUT, 'spots.json'), JSON.stringify(plans, null, 1));
console.log(errors.length ? `errors: ${errors.slice(0, 3).join(' | ')}` : 'no console error', '; stills in', OUT);
await browser.close(); server.close(); process.exit(errors.length ? 1 : 0);
