// Photographs young fry (game/fry.js) from the game's own camera, with the help put away: a small swarm of the band's own beside young fry come back
// to an emptied home (for the picture only, the emptied home's swarm is drawn up three metres from the other, so both are in one frame); the young
// fry at their own home; and a fish under eight segments snapping one of them, the fish streaking to its mouth. Then tiles them into one sheet.
//   node tools/shot_fry.mjs [out.jpg] [seed]       writes out/shots/fry-<n>.png and the sheet (default out/shots/fry-sheet.jpg)
//   node tools/shot_fry.mjs <out.jpg> <seed> --feedback [--wav out.wav]
//       George's three fixes instead: a fish of six at a fry home (no ring), the same home at eight (the pale ring), and the crest's pink count at
//       0, 2 and 4 fry and on the flash as the segment comes back, each cropped round the head; with --wav, the five-note phrase over the band (music.js
//       `fry`, rendered on a silent clock as tools/hear_strike.mjs renders) written to a WAV
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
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
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const sheet = process.argv[2] || path.resolve(import.meta.dirname, '../out/shots/fry-sheet.jpg'), seed = +(process.argv[3] || 4242);
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/fry-${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 1200, height: 750 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} }); // the plate camera, as the other shot tools
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas):not(#library) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const files = [];
const FEEDBACK = process.argv.includes('--feedback'), WAV = process.argv.includes('--wav') ? process.argv[process.argv.indexOf('--wav') + 1] : null;
const shot = async (n, what) => { await frame(); await page.screenshot({ path: out(n) }); files.push(out(n)); console.log(`${out(n)}  ${what}`); };
await page.evaluate((seed) => { window.__hold = true; const g = window.__game;
  window.S = { none: { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false },
    smalls: () => g.world.schools.filter((sc) => sc.tier === 's' && !sc.bloom && !sc.of && sc.kind !== 'half' && sc !== g.world.schools[0]),
    // a fresh dive, the fish bitten so that something is owed, one small swarm eaten and eight young fish come back to its home
    fresh() { localStorage.removeItem('oarfish.nest'); g.startRun(seed); g.run.safe = 1e9; g.sim(0.2, this.none); const [a, b] = this.smalls(); g.world.take(a); g.run.debt.whole = 14;
      for (let i = 0; i < 8; i++) g.world.revive(a); g.sim(0.3, this.none); return { young: a, whole: b }; },
    // the fish `d` metres off a point, facing it, the camera behind and drawn in
    face(px, py, pz, yaw, d, zoom = 0.45) { g.rig.reset(g.rig.pos.clone().set(px - Math.sin(yaw) * d, py, pz - Math.cos(yaw) * d), yaw); g.cam.yaw = yaw + Math.PI; g.cam.zoom = zoom; g.snap(); } };
}, seed);
if (FEEDBACK) {
  // a crop round a point of the world as the camera sees it
  const crop = async (n, what, at, w = 520, h = 340) => { await frame(); const c = await page.evaluate(([x, y, z]) => { const g = window.__game, v = g.rig.pos.clone().set(x, y, z).project(g.camera); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }, at);
    const clip = { x: Math.max(0, Math.min(1200 - w, c.x - w / 2)), y: Math.max(0, Math.min(750 - h, c.y - h / 2)), width: w, height: h }; await page.screenshot({ path: out(n), clip }); files.push(out(n)); console.log(`${out(n)}  ${what}`); };
  // 0, 1. a fry home, the fish beside it (nothing snapped: the ring alone), at six and at eight segments
  for (const [n, segs] of [['fb-ring6', 6], ['fb-ring8', 8]]) {
    const at = await page.evaluate((segs) => { const g = window.__game, { young } = S.fresh(); const reach0 = g.FRY.snap.reach; g.FRY.snap.reach = 0.001; g.run.segs = segs; g.buildFish(segs); g.run.debt.whole = segs + 2;
      S.face(young.x, young.y, young.z, 1.2, 2.6, 0.42); g.sim(1.2, S.none); g.run.safe = 0; g.run.hush = 1e9; g.sim(0.02, S.none); g.FRY.snap.reach = reach0; window.__ringShown = young.ring.visible ? '#' + young.ring.material.color.getHexString() : 'none'; return [young.x, young.y, young.z]; }, segs);
    await crop(n, `a fish of ${segs} beside a fry home (ring: ${await page.evaluate(() => window.__ringShown)})`, at, 600, 400);
  }
  // 2 to 5. the crest's count: 0, 2 and 4 fry toward the next segment, and the flash as the fifth brings it back
  for (const [n, f] of [['fb-crest0', 0], ['fb-crest2', 2], ['fb-crest4', 4], ['fb-flash', 5]]) {
    const at = await page.evaluate((f) => { const g = window.__game; S.fresh(); const reach0 = g.FRY.snap.reach; g.FRY.snap.reach = 0.001; g.run.charge = 0; g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 8;
      const p = g.rig.pos.clone(); g.rig.reset(p, 0.6); g.cam.yaw = 0.6 + Math.PI * 0.75; g.cam.zoom = 0.55; g.snap(); g.run.debt.fry = Math.min(f, 4); g.sim(1.5, S.none);
      if (f >= 5) { g.run.debt.fry = 4; g.eat(1, 0, 1, true); g.sim(f === 5 ? 0.08 : 0.8, S.none); } // (6: the same, 0.8 s after the flash)
      g.run.safe = 0; g.run.hush = 1e9; g.sim(0.02, S.none); /* (run.safe makes the fish blink: hushed, it is drawn) */ g.FRY.snap.reach = reach0; const j = g.rig.joints[0]; let meshes = 0; g.scene.traverse((o) => { if (o.isSkinnedMesh && o.visible) meshes++; }); window.__crestInfo = { meshes, cam: g.camera.position.distanceTo(j), fry: g.run.debt.fry, segs: g.run.segs, opacity: +g.crest.material.opacity.toFixed(2), colour: g.crest.material.color.getHexString() }; return [j.x, j.y + 0.3, j.z]; }, f);
    await crop(n, `the crest at ${f === 5 ? 'the flash' : f + ' fry'} ${JSON.stringify(await page.evaluate(() => window.__crestInfo))}`, at, 450, 300);
  }
  if (WAV) { // the phrase over the band: notes at 2.0, 2.5, 3.0, 3.5 s and the resolving fifth at 4.0 s; then a phrase left hanging after three
    const r = await page.evaluate(async () => { const M = await import('/game/music.js'), SR = 44100, secs = 9, ctx = new OfflineAudioContext(2, SR * secs, SR), m = M.createMusic({ context: ctx }), notes = [];
      const at = { 40: 0, 50: 1, 60: 2, 70: 3, 80: 4, 120: 0, 130: 1, 140: 2 };
      const buf = await m.render(secs - 0.5, (t) => { const k = at[Math.round(t / 0.05)]; if (k !== undefined && Math.abs(t / 0.05 - Math.round(t / 0.05)) < 1e-6) { notes.push({ t: +t.toFixed(2), k, m: m.fry(k, k === 4 && t < 5) }); } });
      const ch = [buf.getChannelData(0), buf.getChannelData(1)], i16 = new Int16Array(buf.length * 2); let peak = 0; for (let i = 0; i < buf.length; i++) for (let c = 0; c < 2; c++) peak = Math.max(peak, Math.abs(ch[c][i]));
      const g = peak > 0.95 ? 0.95 / peak : 1; for (let i = 0; i < buf.length; i++) for (let c = 0; c < 2; c++) i16[i * 2 + c] = Math.round(Math.max(-1, Math.min(1, ch[c][i] * g)) * 32767);
      let s = ''; const u8 = new Uint8Array(i16.buffer); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return { data: btoa(s), notes, peak }; });
    const pcm = Buffer.from(r.data, 'base64'), head = Buffer.alloc(44); head.write('RIFF', 0); head.writeUInt32LE(36 + pcm.length, 4); head.write('WAVE', 8); head.write('fmt ', 12); head.writeUInt32LE(16, 16); head.writeUInt16LE(1, 20); head.writeUInt16LE(2, 22); head.writeUInt32LE(44100, 24); head.writeUInt32LE(44100 * 4, 28); head.writeUInt16LE(4, 32); head.writeUInt16LE(16, 34); head.write('data', 36); head.writeUInt32LE(pcm.length, 40);
    fs.writeFileSync(WAV, Buffer.concat([head, pcm])); console.log(WAV, JSON.stringify(r.notes), 'peak', r.peak.toFixed(2));
  }
  await browser.close(); server.close();
  execFileSync('python3', [path.join(import.meta.dirname, 'sheet.py'), sheet, '3', '600', ...files], { stdio: 'inherit' });
  console.log(sheet); process.exit(0);
}
// 0. side by side: a small swarm of the band's own (left) and young fry (right), the fish looking on from far enough not to corner them
await page.evaluate(() => { const g = window.__game, { young, whole } = S.fresh();
  young.hx = whole.hx + 3; young.hz = whole.hz; young.hy = whole.hy; young.ph = whole.ph; young.r = whole.r; young.clock = whole.clock; young.px = young.pz = 0; // (drawn up beside it, for the picture)
  g.sim(0.5, S.none); S.face(whole.x + 1.5, whole.y + 0.4, whole.z, 0, 9.5, 0.4); g.sim(1.2, S.none); g.run.safe = 1e9; });
await shot(0, 'a small swarm of the band\'s own beside young fry come back');
// 1. the young fry at their own emptied home, as met in a dive
await page.evaluate(() => { const g = window.__game, { young } = S.fresh(); S.face(young.x, young.y + 0.3, young.z, 0.8, 9, 0.55); g.sim(1.2, S.none); });
await shot(1, 'young fry at an emptied home');
// 2. a fish of six snapping one: head first into them, caught the moment a fish leaves the swarm for its mouth
await page.evaluate(() => { const g = window.__game, { young } = S.fresh(); g.run.segs = 6; g.buildFish(6); g.run.debt.whole = 10;
  S.face(young.x, young.y, young.z, 2.2, 3.2, 0.42); const n0 = g.run.snapped || 0;
  for (let t = 0; t < 4 && (g.run.snapped || 0) === n0; t += 1 / 30) { const dx = young.x - g.rig.snout.x, dz = young.z - g.rig.snout.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 30, { ...S.none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.35, vertical: Math.max(-1, Math.min(1, young.y - g.rig.snout.y)) }); }
  g.sim(0.2, S.none); window.__snapLeft = young.left; });
await shot(2, 'a fish of six snapping a young fish');
// 3. the same a moment later, a second one on its way
await page.evaluate(() => { const g = window.__game; const n0 = g.run.snapped; for (let t = 0; t < 2 && g.run.snapped === n0; t += 1 / 30) g.sim(1 / 30, S.none); g.sim(0.15, S.none); });
await shot(3, 'and another');
const info = await page.evaluate(() => ({ snapped: window.__game.run.snapped, segs: window.__game.run.segs, owed: window.__game.owed() }));
console.log('snapped', JSON.stringify(info));
await browser.close(); server.close();
execFileSync('python3', [path.join(import.meta.dirname, 'sheet.py'), sheet, '2', '900', ...files], { stdio: 'inherit' });
console.log(sheet);
