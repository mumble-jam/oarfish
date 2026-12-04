// Photographs the body bending in ordinary play, the game as it was against the game as it is, at the same frame of the same script (the scripts of
// tools/bend_check.mjs, played in the page through the dive's own step: George, 28 Nov, 'sharp kinks and goes thin where it turns tightly').
//   node tools/shot_bend_play.mjs [out.jpg] [--ref <commit>]     default out /home/claude/bend-sheet.jpg, ref ca32ae2 (unpacked under out/bend-ref/)
// Each scene at 10 and 26 segments, close on the front of the body (or the part named), from above or a little to the side; the before on the left.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2), refAt = args.indexOf('--ref'), REF = refAt >= 0 ? args[refAt + 1] : 'ca32ae2';
const SHEET = args.find((a) => /\.jpe?g$/.test(a)) || '/home/claude/bend-sheet.jpg';
const OLD = path.join(ROOT, 'out', 'bend-ref', REF);
if (!fs.existsSync(path.join(OLD, 'index.html'))) { fs.mkdirSync(OLD, { recursive: true }); execFileSync('tar', ['-x', '-C', OLD], { input: execFileSync('git', ['-C', ROOT, 'archive', '--format=tar', REF], { maxBuffer: 1 << 29 }) }); }
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml' };
const serve = (root) => http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(root, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
// scene: script (bend_check's), the moment (seconds into it, after the lead-in), per length; view: 'top' or 'side'; frame: which joints to frame
const SCENES = [
  { name: 'garden (from above)', script: 'garden', at: { 10: 19.85, 26: 14.5 }, view: 'top' },
  { name: 'hard reversal, slow', script: 'slowreversal', at: { 10: 5.2, 26: 6.4 }, view: 'top' },
  { name: 'tight wrap', script: 'tightwrap', at: { 10: 4.0, 26: 4.0 }, view: 'top', all: true },
  { name: 'dash into a turn', script: 'dash', at: { 10: 2.22, 26: 2.35 }, view: 'side' },
  { name: 'rest after turns (keys)', script: 'gardenkeys', at: { 10: 13.95, 26: 13.95 }, view: 'top' },
  { name: 'S-turns, then rest', script: 'sturns', at: { 10: 9.4, 26: 8.85 }, view: 'side' },
  { name: 'rowing against strong water (band 2)', script: 'against', at: { 10: 3.0, 26: 3.0 }, view: 'side', band: 1 },
  { name: 'up a strong current\'s edge (band 2)', script: 'edge', at: { 10: 6.3, 26: 6.3 }, view: 'side', band: 1 },
];
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox'] });
const dir = path.resolve(ROOT, 'out/shots'); fs.mkdirSync(dir, { recursive: true });
const files = [];
for (const [tag, root] of [['before', OLD], ['after', ROOT]]) {
  if (process.env.SKIP === tag) continue;
  const server = serve(root); await new Promise((r) => server.listen(0, r));
  const page = await (await browser.newContext({ viewport: { width: 560, height: 420 } })).newPage();
  page.on('pageerror', (e) => console.log(`[pageerror ${tag}]`, e.message));
  await page.addInitScript((d) => { window.__dump = d; window.__noNursery = true; try { localStorage.removeItem('oarfish.nest'); localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} }, !!process.env.DUMP);
  await page.goto(`http://localhost:${server.address().port}/?title=0`, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await page.addStyleTag({ content: '#stage > :not(canvas) { display: none !important; }' });
  if (process.env.BEND && tag === 'after') await page.evaluate(async (o) => { const m = await import('/game/rig.js'); for (const k in o) if (typeof o[k] === 'object') Object.assign(m.BEND[k], o[k]); else m.BEND[k] = o[k]; }, JSON.parse(process.env.BEND)); // (to try other numbers)
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  for (const sc of SCENES) for (const segs of [10, 26]) {
    if (process.env.ONLY && process.env.ONLY !== `${sc.script}:${segs}`) continue;
    const info = await page.evaluate(([sc, segs]) => {
      window.__hold = true; const g = window.__game, V = g.rig.pos.constructor;
      g.setPaused(false); g.startRun(4242); if (sc.band) g.enterFloor(sc.band, false); g.run.segs = segs; g.buildFish(segs); g.run.safe = 0; g.prepare?.();
      if (sc.band) g.sim(1 / 60, { dir: null, amount: 1, vertical: 0, coil: 0 }); // (a band's first frame lays its currents)
      const kill = () => { for (const b of g.foes.biters) { b.alive = false; if (b.mesh) b.mesh.visible = false; } };
      kill();
      const w = g.world, R = g.rig, P = window.__garden?.plan, DT = 1 / 60;
      const steer = (yaw, amount = 1, more = {}) => ({ dir: new V(Math.sin(yaw), 0, Math.cos(yaw)), amount, vertical: 0, sprint: false, gentle: false, coil: 0, ...more });
      const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0 };
      const s = {};
      const S = {
        slowreversal: { secs: 6, input: (t) => steer(t < 2.5 ? 0.6 : 0.6 + Math.PI, 0) },
        sturns: { secs: 7, input: (t) => steer(0.6 + (Math.floor(t / 0.9) % 2 ? 1.3 : -1.3), 1) },
        dash: { secs: 5, input: (t) => { const o = steer(t < 2 ? 0.6 : 0.6 + 1.9, 1); if (t >= 2 && !s.dashed) { s.dashed = true; o.dash = true; } return o; } },
        tightwrap: { secs: 9, input: () => ({ ...none, coil: 1, tight: true }) },
        garden: { secs: 16, at: 'garden', input: (t) => { const D = P.dishes, i = Math.floor(t / 1.6) % D.length, p = D[(i * 3) % D.length];
          const dx = p.x - R.pos.x, dz = p.z - R.pos.z, dd = Math.hypot(dx, dz); if (dd <= 0.7) return none;
          return { ...none, dir: new V(dx / dd, 0, dz / dd), gentle: true, amount: Math.min(1, Math.max(0, (dd - 0.7) / 5.5)) }; } },
        against: { secs: 8, at: 'current', place: 'against', input: () => steer(s.up, 1) },
        edge: { secs: 10, at: 'current', place: 'edge', input: (t) => steer(s.up + 0.25 * Math.sin(t * 0.8), 0.5) },
        gardenkeys: { secs: 10, at: 'garden', input: (t) => (t % 0.8 < 0.45 ? steer(0.6 + Math.floor(t / 0.8) * 1.7, 0) : none) },
      }[sc.script];
      let x = w.spawn.x - 30, z = w.spawn.z + 30, yaw = 0.6;
      if (S.at === 'garden') { x = P.x + 4; z = P.z + 4; yaw = Math.atan2(P.x - x, P.z - z); }
      if (S.at === 'current') { // the strongest water on the band away from the rift (as tools/bend_check.mjs finds it), and its edge
        const f = window.__currents.cur.plan.field, o = {}; let b = null;
        for (let gx = 2; gx < w.size; gx += 2) for (let gz = 2; gz < w.size; gz += 2) { const q = f.at(gx, gz, o); if (q.k && q.tier === 'strong' && w.rift.in(gx, gz) < -6 && (!b || q.speed > b.speed)) b = { x: gx, z: gz, speed: q.speed, ux: q.x / q.speed, uz: q.z / q.speed }; }
        s.up = Math.atan2(-b.ux, -b.uz); yaw = s.up; x = b.x; z = b.z;
        if (S.place === 'edge') for (let d = 0; d < 12; d += 0.1) { const ex = b.x - b.uz * d, ez = b.z + b.ux * d, q = f.at(ex, ez, o); if (!q.k || q.speed < b.speed * 0.5) { x = ex; z = ez; break; } } }
      const bx = x - Math.sin(yaw) * 1.5 * 3.3, bz = z - Math.cos(yaw) * 1.5 * 3.3; R.reset(new V(bx, w.height(bx, bz) + 2.2, bz), yaw);
      for (let t = 0; t < 1.5; t += DT) g.sim(DT, steer(yaw, 1));
      const until = sc.at[segs];
      const hy = []; for (let t = 0; t < until - 1e-6; t += DT) { kill(); g.sim(DT, t < S.secs ? S.input(t) : none); if (window.__dump && !window.__sank) { let m = 9, mi = -1; R.trail.forEach((p, i) => { if (p.p.y < m) { m = p.p.y; mi = i; } }); if (m < 0.5) window.__sank = { t: t.toFixed(3), mi, m: m.toFixed(2), speed: R.speed.toFixed(2), coil: R.coiling.toFixed(2), ys: R.trail.slice(Math.max(0, mi - 4), mi + 4).map((p) => p.p.toArray().map((v) => v.toFixed(2)).join(',')).join(' ') }; }
      if (Math.round(t / DT) % 30 === 0) hy.push(`${R.pos.y.toFixed(2)}/${R.pitch.toFixed(2)}/${w.height(R.pos.x, R.pos.z).toFixed(2)}`); }
      // frame it: the joints asked for (all, or the front twelve), from straight above or a little to the side and above
      const J = R.joints, use = sc.all ? J : J.slice(0, Math.min(J.length, 13)), c = use.reduce((m, p) => m.add(p), new V()).multiplyScalar(1 / use.length);
      let r = 0; for (const p of use) r = Math.max(r, Math.hypot(p.x - c.x, p.z - c.z));
      const far = Math.max(1.6, r * 2.3), cam = g.camera;
      if ((sc.forceView || sc.view) === 'top') { cam.position.set(c.x, c.y + far, c.z + 0.001); cam.up.set(0, 0, -1); }
      else { cam.position.set(c.x + far * 0.45, c.y + far * 0.8, c.z + far * 0.45); cam.up.set(0, 1, 0); }
      cam.lookAt(c); cam.updateMatrixWorld(true);
      return { segs: g.run.segs, speed: R.speed.toFixed(2), ...(window.__dump ? { sank: JSON.stringify(window.__sank || null), hy: hy.join(' '), trail: R.trail.filter((p, i) => i % 8 === 0).map((p) => p.p.y.toFixed(2)).join(" "), miny: Math.min(...J.map((j) => j.y)).toFixed(2), bed: w.height(J[0].x, J[0].z).toFixed(2), joints: J.map((j) => [j.x, j.y, j.z].map((v) => +v.toFixed(2))), ups: R.spine.map((b) => { b.updateWorldMatrix(true, false); const e = b.matrixWorld.elements; return [e[4], e[5], e[6]].map((v) => +v.toFixed(2)); }) } : {}) };
    }, [{ ...sc, forceView: process.env.VIEW || null }, segs]);
    await frame(); await frame();
    const f = path.join(dir, `bendplay-${tag}-${sc.script}-${segs}.png`); await page.screenshot({ path: f });
    files.push({ f, scene: sc.name, segs, tag, info }); console.log(tag, sc.name, segs, JSON.stringify(info));
  }
  await page.close(); server.close();
}
await browser.close();
fs.writeFileSync(path.join(dir, 'bendplay-files.json'), JSON.stringify(files));
execFileSync('python3', ['-c', `
import json,sys
from PIL import Image, ImageDraw
files=json.load(open(sys.argv[1])); W=420; H=315
keys=[]
for f in files:
  k=(f['scene'],f['segs'])
  if k not in keys: keys.append(k)
by={(f['scene'],f['segs'],f['tag']):f for f in files}
cols=4; rows=(len(keys)+1)//2
S=Image.new('RGB',(cols*W,rows*H),'#000'); d=ImageDraw.Draw(S)
for i,k in enumerate(keys):
  for j,tag in enumerate(['before','after']):
    f=by.get((k[0],k[1],tag))
    if not f: continue
    x=((i%2)*2+j)*W; y=(i//2)*H
    S.paste(Image.open(f['f']).convert('RGB').resize((W,H)),(x,y))
    label='%s, %d segments: %s' % (k[0], k[1], 'BEFORE (as it was)' if tag=='before' else 'AFTER')
    d.rectangle([x,y,x+6*len(label)+10,y+15],fill='#000'); d.text((x+4,y+2),label,fill='#fff' if tag=='before' else '#ffd27a')
  d.line([((i%2)*2*W,(i//2)*H),((i%2)*2*W,(i//2+1)*H)],fill='#fff',width=2)
S.save(sys.argv[2], quality=88)`, path.join(dir, 'bendplay-files.json'), SHEET], { stdio: 'inherit' });
console.log(SHEET);
