// Photographs the dive's own fish bent and twisted by set amounts between every two bones, to see what the mesh can take (tools/idle_motion.mjs, LIMIT):
// the same bend at every joint (so the body lies on a circle), across its height (belly in, back in) and across its width (the flank), and a roll
// from bone to bone. Each picture is labelled with the bend's radius over the inside's reach at the neck (idle_motion's measure) and the angle.
//   node tools/shot_bend.mjs [out.jpg]        writes out/shots/bend-*.png and a sheet (default out/shots/bend-sheet.jpg)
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
const SHEET = process.argv[2] || path.resolve(ROOT, 'out/shots/bend-sheet.jpg'), dir = path.resolve(ROOT, 'out/shots'); fs.mkdirSync(dir, { recursive: true });
const page = await (await browser.newContext({ viewport: { width: 640, height: 480 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.__noNursery = true; try { localStorage.removeItem('oarfish.nest'); localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
await page.addStyleTag({ content: '#stage > :not(canvas) { display: none !important; }' });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
await page.evaluate(() => {
  window.__hold = true; const g = window.__game, V = g.rig.pos.constructor, Q = g.rig._h.constructor;
  g.setPaused(false); g.startRun(4242); g.run.segs = 12; g.buildFish(12); g.run.safe = 0; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  const s = g.world.spawn, x = s.x - 30, z = s.z + 30; g.rig.reset(new V(x, g.world.height(x, z) + 7, z), 0); g.sim(0.05, { dir: null, amount: 0, vertical: 0 });
  window.B = {
    // every bone turned `deg` from the one before it, in one plane (up: belly in, down: back in, side: the flank), and rolled `roll` degrees
    pose(kind, deg, roll = 0) {
      const R = g.rig, a = (deg * Math.PI) / 180, v = new V(0, 0, 1);
      if (kind === 'up') v.set(0, Math.sin(a), Math.cos(a)); else if (kind === 'down') v.set(0, -Math.sin(a), Math.cos(a)); else if (kind === 'side') v.set(Math.sin(a), 0, Math.cos(a));
      const q = new Q().setFromUnitVectors(new V(0, 0, 1), v).multiply(new Q().setFromAxisAngle(new V(0, 0, 1), (roll * Math.PI) / 180));
      R.root.quaternion.identity(); R.head.quaternion.identity(); for (const b of R.spine) b.quaternion.copy(q);
      R.root.updateMatrixWorld(true);
      // the camera square to the plane of the bend, on the side the body is seen whole from, framing the first eight bones
      const pts = R.spine.slice(0, 8).map((b) => new V().setFromMatrixPosition(b.matrixWorld)), c = pts.reduce((m, p) => m.add(p), new V()).multiplyScalar(1 / pts.length);
      let r = 0; for (const p of pts) r = Math.max(r, p.distanceTo(c));
      const from = kind === 'side' ? new V(0, 1, 0.0001) : kind === 'twist' ? new V(1, 0.6, 0.3).normalize() : new V(1, 0.15, 0);
      g.camera.position.copy(c).addScaledVector(from, Math.max(2.2, r * 2.6)); g.camera.up.set(0, 1, 0); if (kind === 'side') g.camera.up.set(0, 0, 1); g.camera.lookAt(c); g.camera.updateMatrixWorld(true);
    },
  };
});
const SEG = 0.312, h = 0.2, fin = 0.224, w = 0.096; // the neck's half-height, the fin's height over the back, the half-width (oarfish.js at scale 0.4)
const files = [];
const take = async (name, kind, deg, roll = 0) => {
  await page.evaluate(([k, d, r]) => B.pose(k, d, r), [kind, deg, roll]); await frame(); await frame();
  const inside = kind === 'up' ? h : kind === 'down' ? h + fin : kind === 'side' ? w : 0, ratio = inside ? (SEG / ((deg * Math.PI) / 180) / inside).toFixed(2) : '';
  const f = path.join(dir, `bend-${name}.png`); await page.screenshot({ path: f }); files.push([f, `${name}  ${kind} ${deg} deg${ratio ? `  r/in ${ratio}` : ''}${roll ? `  roll ${roll}` : ''}`]); console.log(f);
};
for (const d of [20, 30, 40, 50, 60]) await take(`belly-${d}`, 'up', d);
for (const d of [15, 20, 30, 40, 50]) await take(`back-${d}`, 'down', d);
for (const d of [40, 60, 80, 100]) await take(`flank-${d}`, 'side', d);
for (const r of [15, 30, 45, 60, 90]) await take(`twist-${r}`, 'twist', 0, r);
await browser.close(); server.close();
fs.writeFileSync(path.join(dir, 'bend-files.json'), JSON.stringify(files));
execFileSync('python3', ['-c', `
import json,sys
from PIL import Image, ImageDraw
files=json.load(open(sys.argv[1])); cols=5; W=420; H=315
rows=(len(files)+cols-1)//cols; S=Image.new('RGB',(cols*W,rows*H),'#000'); d=ImageDraw.Draw(S)
for i,(f,label) in enumerate(files):
  x,y=(i%cols)*W,(i//cols)*H; S.paste(Image.open(f).convert('RGB').resize((W,H)),(x,y)); d.rectangle([x,y,x+7*len(label)+8,y+15],fill='#000'); d.text((x+4,y+2),label,fill='#fff')
S.save(sys.argv[2], quality=88)`, path.join(dir, 'bend-files.json'), SHEET], { stdio: 'inherit' });
console.log(SHEET);
