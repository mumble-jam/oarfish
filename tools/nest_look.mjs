// The nest as a fish coming down a rift meets it (descent2, 5 Dec): how well it reads against its band, from where the fish arrives, in both cameras,
// and whether the band's title card is over it in the first seconds. Under the lock, as every browser run:
//   flock -w 7200 /tmp/oarfish-heavy.lock env CHROME=/usr/bin/google-chrome timeout -k 30 1800 node tools/nest_look.mjs <dir> [--label after] [--cams point,look] [--no-shots]
//   GAME_ROOT=<checkout> measures another copy (the 'before').
// On the frozen world as shipped (?world=frozen). One chain a camera: band 1 from the start, then down every rift; on each band:
// - where the nest is on the screen against the title card (#card's lettering) and the message card (#toast), every quarter second for 3.5 s from the
//   arrival: `cardOver` the share of the nest's screen box under the title's lettering while it shows, `inView` whether its middle is on the screen;
// - the contrast at 3.4 s (the sheet's moment): the picture drawn with the nest and without it (the nest's group hidden), read back; the pixels the nest
//   changes (`px`, more than 2/255 in a channel: its own faces, its shadow, its glow), their luminance against what is there without it (`weber`, mean
//   |L_on - L_off| / mean L_off over those pixels) and the pixels that stand out by 15% or more (`strong`);
// - stills at 1.5 s and 3.4 s (with --no-shots, none).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(process.env.GAME_ROOT || path.join(import.meta.dirname, '..'));
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.jpg': 'image/jpeg', '.woff2': 'font/woff2', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(path.join(import.meta.dirname, '..'), 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const dir = process.argv[2] && !process.argv[2].startsWith('--') ? process.argv[2] : 'out/nest'; fs.mkdirSync(dir, { recursive: true });
const label = arg('--label', process.env.GAME_ROOT ? 'before' : 'after'), cams = arg('--cams', 'point,look').split(','), shots = !process.argv.includes('--no-shots');
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const out = {};
for (const cam of cams) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 760 } });
  await ctx.addInitScript((cam) => { window.__noNursery = true; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: cam })); } catch {} }, cam);
  const page = await ctx.newPage(); page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  await page.goto(url + '?world=frozen', { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
  await page.evaluate(() => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none, idle: (s) => g.sim(s, none()), put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
      hush() { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500; },
      grow(n) { g.run.segs = n; g.run.longest = Math.max(g.run.longest, n); g.buildFish(n); },
      nestGroup() { return g.run.floor === 0 ? g.world.react?.nest?.group : g.world.bandNest?.built?.group; },
      // where the nest is on the screen, and how much of its box lies under the title's lettering
      where() { const n = g.world.nest, grp = this.nestGroup(), V = new g.THREE.Vector3(), r = g.renderer.domElement.getBoundingClientRect(); g.snap();
        const box = new g.THREE.Box3(); if (grp) { grp.updateMatrixWorld(true); box.setFromObject(grp); }
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, behind = false;
        if (!box.isEmpty()) for (const cx of [box.min.x, box.max.x]) for (const cy of [box.min.y, box.max.y]) for (const cz of [box.min.z, box.max.z]) { V.set(cx, cy, cz).project(g.camera); if (V.z > 1) behind = true; const sx = r.left + (V.x * 0.5 + 0.5) * r.width, sy = r.top + (-V.y * 0.5 + 0.5) * r.height; x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy); }
        V.set(n.x, n.y + 0.3, n.z); const c = grp && !box.isEmpty() ? box.getCenter(new g.THREE.Vector3()) : V; c.project(g.camera);
        const mid = [r.left + (c.x * 0.5 + 0.5) * r.width, r.top + (-c.y * 0.5 + 0.5) * r.height];
        const card = document.getElementById('card'), on = card.classList.contains('on'), op = +getComputedStyle(card).opacity;
        const rects = [...card.children].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0);
        const area = Math.max(1, (x1 - x0) * (y1 - y0)); let over = 0;
        for (const q of rects) over += Math.max(0, Math.min(x1, q.right) - Math.max(x0, q.left)) * Math.max(0, Math.min(y1, q.bottom) - Math.max(y0, q.top));
        const toast = document.getElementById('toast'), tr = toast.getBoundingClientRect(), tOn = toast.classList.contains('on') || +getComputedStyle(toast).opacity > 0.1;
        const tOver = tOn ? Math.max(0, Math.min(x1, tr.right) - Math.max(x0, tr.left)) * Math.max(0, Math.min(y1, tr.bottom) - Math.max(y0, tr.top)) / area : 0;
        return { mid: mid.map((v) => Math.round(v)), box: [x0, y0, x1, y1].map((v) => Math.round(v)), inView: !behind && c.z < 1 && mid[0] > r.left && mid[0] < r.right && mid[1] > r.top && mid[1] < r.bottom,
          card: on, cardOver: on ? +(over / area).toFixed(2) : 0, cardBox: rects.length ? [Math.round(Math.min(...rects.map((q) => q.left))), Math.round(Math.min(...rects.map((q) => q.top))), Math.round(Math.max(...rects.map((q) => q.right))), Math.round(Math.max(...rects.map((q) => q.bottom)))] : null, toastOver: +tOver.toFixed(2),
          d: +Math.hypot(g.world.wrap(g.rig.pos.x - n.x), g.world.wrap(g.rig.pos.z - n.z)).toFixed(1) }; },
      // the nest's contrast against what is there without it, as drawn
      contrast() { const grp = this.nestGroup(); if (!grp) return null; g.snap(); const R = g.renderer, gl = R.getContext(), w = gl.drawingBufferWidth, h = gl.drawingBufferHeight;
        const read = () => { R.setRenderTarget(null); R.render(g.scene, g.camera); const a = new Uint8Array(w * h * 4); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, a); return a; };
        const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }, LUT = Float32Array.from({ length: 256 }, (_, i) => lin(i));
        const L = (a, i) => 0.2126 * LUT[a[i]] + 0.7152 * LUT[a[i + 1]] + 0.0722 * LUT[a[i + 2]];
        const on = read(); grp.visible = false; const off = read(); grp.visible = true;
        let px = 0, strong = 0, sOn = 0, sOff = 0, dSum = 0;
        for (let i = 0; i < on.length; i += 4) { if (Math.abs(on[i] - off[i]) <= 2 && Math.abs(on[i + 1] - off[i + 1]) <= 2 && Math.abs(on[i + 2] - off[i + 2]) <= 2) continue;
          const a = L(on, i), b = L(off, i); px++; sOn += a; sOff += b; dSum += Math.abs(a - b); if (Math.abs(a - b) / Math.max(b, 1e-4) >= 0.15) strong++; }
        return { px, strong, weber: px ? +(dSum / Math.max(sOff, 1e-6)).toFixed(3) : 0, lOn: px ? +(sOn / px).toFixed(4) : 0, lOff: px ? +(sOff / px).toFixed(4) : 0, of: w * h }; },
    }; });
  const res = [];
  for (let b = 0; b < 5; b++) {
    const t0 = await page.evaluate((b) => { const g = window.__game, T = window.T;
      if (b === 0) { g.startRun(4242); T.hush(); g.placeAtNest(); return 0; }
      T.hush(); T.grow(22); g.guard?.debug?.fall?.(); g.sum?.debug?.fall?.(); const w = g.world.goal, r = g.world.rift; T.put(w.x, r.y + 3, w.z, 0); T.idle(4.5);
      T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0);
      let t = 0; while (g.run.floor !== b && t < 8) { g.sim(0.05, T.none()); t += 0.05; } T.hush(); return g.run.floor === b ? 0 : -1; }, b);
    if (t0 < 0) { console.log(`FAIL  ${cam} band ${b + 1}: not reached`); break; }
    const track = []; let tNow = 0;
    for (const t of [0.25, 0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3, 3.25, 3.4]) {
      await page.evaluate((dt) => { if (dt > 0) window.T.idle(dt); }, +(t - tNow).toFixed(3)); tNow = t;
      const w = await page.evaluate(() => window.T.where()); track.push({ t, ...w });
      if (shots && (t === 1.5 || t === 3.4)) { await page.evaluate(() => new Promise((r) => { window.__game.snap(); requestAnimationFrame(() => requestAnimationFrame(r)); })); await page.waitForTimeout(1000); await page.screenshot({ path: path.join(dir, `${label}-${cam}-b${b + 1}-${t}.png`) }); }
    }
    // the contrast as played (with the beat on the nest, where the game has one) and with the camera on the fish as before it (`fish`: the same view
    // the 'before' copy has), so the nest's own look is compared apart from the camera's
    const c = await page.evaluate(() => window.T.contrast());
    const cf = await page.evaluate(() => { const g = window.__game; if (!g.NEST_LOOK) return null; const p = g.NEST_LOOK.pull; g.NEST_LOOK.pull = 0; for (let i = 0; i < 40; i++) g.snap(); const r = window.T.contrast(); g.NEST_LOOK.pull = p; g.snap(); return r; });
    const first3 = track.filter((x) => x.t <= 3), visibleT = first3.filter((x) => x.inView && x.cardOver < 0.25 && x.toastOver < 0.25 && x.mid[1] < 0.78 * 760 && x.mid[1] > 0.06 * 760).map((x) => x.t);

    const row = { band: b + 1, contrast: c, contrastFish: cf, cardOverMax: Math.max(...first3.map((x) => x.cardOver)), firstClear: visibleT.length ? visibleT[0] : null, clearShare: +(visibleT.length / first3.length).toFixed(2), track };
    res.push(row);
    console.log(`${label} ${cam} band ${b + 1}: px ${c?.px} strong ${c?.strong} weber ${c?.weber} (L ${c?.lOn} on ${c?.lOff})${cf ? ` [camera on the fish: px ${cf.px} strong ${cf.strong} weber ${cf.weber}]` : ''} | title over the nest at most ${row.cardOverMax}, nest clear from ${row.firstClear} s, clear ${Math.round(row.clearShare * 100)}% of 0-3 s | mid ${JSON.stringify(track.map((x) => x.mid[1]))} card ${JSON.stringify(track[0].cardBox)} d ${track.at(-1).d}`);
  }
  out[cam] = res; await ctx.close();
}
fs.writeFileSync(path.join(dir, `nest-${label}.json`), JSON.stringify(out, null, 1));
await browser.close(); server.close();
