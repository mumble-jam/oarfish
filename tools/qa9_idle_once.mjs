// qa9: test_game's one check of the idle show in the dive (lines 1076 to 1110 of tools/test_game.mjs), run alone in a page of its own, as test_game opens it.
// Scripted checks of every mechanic in headless Chrome, plus screenshots.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { fpRun } from './swap_fp.mjs';
import { chromium } from 'playwright';
import { audit } from './audit_fn.mjs';
import { mixChecks } from './mix_checks.mjs';
import { feelChecks } from './feel_checks.mjs';
import { shedChecks } from './shed_checks.mjs';
import { spineChecks } from './spine_checks.mjs';
import { magnetChecks } from './magnet_checks.mjs';
import { tradeChecks, gaugeChecks } from './interact_checks.mjs';
import { garden2Checks } from './garden2_checks.mjs';
import { octo3Checks } from './octo3_checks.mjs';
import { batch2Checks } from './batch2_checks.mjs';
import { currentsChecks } from './currents_checks.mjs';
import { swallowerChecks } from './swallower_checks.mjs';
import { ringsChecks } from './rings_checks.mjs';
import { kitefinChecks, stoneLayoutCheck } from './kitefin_checks.mjs';
import { execFileSync } from 'node:child_process';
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
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const out = (n) => path.resolve(import.meta.dirname, `../out/shots/${n}.png`);
fs.mkdirSync(path.resolve(import.meta.dirname, '../out/shots'), { recursive: true });
const shots = process.argv.includes('--shots');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };

async function open(vp, touch = false) {
  const ctx = await browser.newContext({ viewport: vp, hasTouch: touch, isMobile: touch });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) console.log(`[${m.type()}]`, m.text().slice(0, 300)); });
  await page.addInitScript(() => { try { localStorage.setItem('oarfish.currents', '0'); } catch {} }); // the currents (the 2nd band's trial) off: this suite's older band-2 checks were written for a band without them; tools/currents_checks.mjs switches them on for its own
  await page.addInitScript(() => { window.__noNursery = true; });
  await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) f.mode = 'point'; if (!Number.isFinite(f.shed)) f.shed = 3; localStorage.setItem('oarfish.feel', JSON.stringify(f)); } catch {} }); // (and a shed of three, the Settings dial "Shed" at three: the checks here were written when every shed gave up three; shed_checks.mjs tries one and two) // made on the plate camera, the default when this was written: ask for it, unless a camera was chosen in this page
  await page.goto(url, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction('window.__ready === true', null, { timeout: 90000 });
  await page.evaluate(() => { window.__hold = true; });
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const snap = async (page, name) => { if (!shots) return; await page.evaluate(() => { const g = window.__game; g.run.safe = 0; g.sim(0.02, window.T ? window.T.none() : undefined); }); await frame(page); await page.screenshot({ path: out(name) }); };

const page = await open({ width: 1440, height: 820 });
// helpers that live in the page
await page.evaluate(() => {
  const g = window.__game;
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = {
    none,
    put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); },
    // put down `dx`, `dz` metres from the start and `lift` over the bed there. The start is the middle of the band, and a band says how wide it is (world.size), so no check holds a bare 72 or 144
    from(dx, dz, lift, yaw = 0) { const s = g.world.spawn, x = s.x + dx, z = s.z + dz; this.put(x, g.world.height(x, z) + lift, z, yaw); },
    // park the fish so that a coil to the left is centred on (cx, cz)
    aroundPoint(cx, y, cz, yaw = 0) { const r = (g.rig.length + 0.8) / (Math.PI * 2); this.put(cx - Math.cos(yaw) * r, y, cz + Math.sin(yaw) * r, yaw); },
    coil(seconds, tight = false) { g.sim(seconds, { ...none(), coil: 1, tight }); },
    idle(seconds) { g.sim(seconds, none()); },
    swim(seconds, dx, dz, extra = {}) { g.sim(seconds, { ...none(), dir: { x: dx, y: 0, z: dz }, ...extra }); },
    swarm(tier) { g.sim(0.05, none()); return g.world.schools.find((s) => s.tier === tier && s.left > 0 && !s.kind); }, // one of the plain sort
    toward(b, secs, stop = 0) { for (let t = 0; t < secs; t += 0.1) { const dx = b.x - g.rig.pos.x, dz = b.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; if (d < stop) break; g.sim(0.1, { ...none(), dir: { x: dx / d, y: 0, z: dz / d }, vertical: Math.max(-1, Math.min(1, (b.y - g.rig.pos.y) * 1.5)) }); } },
    safeOff() { g.run.safe = 0; },
  };
});
const ev = (fn, arg) => page.evaluate(fn, arg);

// 1. boot
let s;
await ev(() => { const g = window.__game;
  // a spot where the show needs neither to lift nor to move the anchor
  window.IDLE = { spot(segs = 10) { g.startRun(4242); g.run.segs = segs; g.buildFish(segs); g.run.safe = 0; g.run.hush = 0; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      const s = g.world.spawn; for (const [dx, dz] of [[-30, 30], [-40, 10], [30, 40], [-20, -40], [40, -10], [10, 50]]) { const x = s.x + dx, z = s.z + dz; window.T.put(x, g.world.height(x, z) + 3, z, 0.6); g.adrift.start(); const f = g.adrift.found; g.adrift.stop(); if (f && f.lift === 0 && f.moved === 0) return [x, z]; } return null; },
    // run the show `secs`, the largest move of any joint in a frame, and of the camera
    watch(secs) { const J = g.rig.joints, last = J.map((j) => j.clone()), cam = g.camera.position.clone(); let jump = 0, camMoved = 0, headMoved = 0; const h0 = g.rig.pos.clone();
      for (let t = 0; t < secs; t += 1 / 60) { g.sim(1 / 60); J.forEach((j, i) => { jump = Math.max(jump, j.distanceTo(last[i])); last[i].copy(j); }); camMoved = Math.max(camMoved, g.camera.position.distanceTo(cam)); headMoved = Math.max(headMoved, g.rig.pos.distanceTo(h0)); }
      return { jump: +jump.toFixed(3), camMoved: +camMoved.toFixed(2), headMoved: +headMoved.toFixed(2) }; } }; });
// the same, in the dive itself with the world going on round it (swarms moving, the camera, the real step): the show left to itself for minutes beside the
// start, where the swarms are, and at a clear spot; every frame measured as tools/idle_motion.mjs measures it
{ const { LIMIT } = await import('./idle_motion.mjs');
  s = await ev(async (LIMIT) => { const g = window.__game, { BODY_H, BODY_W } = await import('/game/oarfish.js'), SEG = 0.312, Z = g.rig.pos.clone().set(0, 0, 1), v = Z.clone(), P = g.rig.pos.clone(), M = P.clone(), S = P.clone(), out = [];
    for (const [segs, dx, dz, secs] of [[10, -10, 10, 150], [26, null, null, 120], [4, 12, -12, 90]]) {
      let at; if (dx === null) at = IDLE.spot(segs); else { IDLE.spot(segs); const s0 = g.world.spawn; window.T.put(s0.x + dx, g.world.height(s0.x + dx, s0.z + dz) + 3, s0.z + dz, 0.6); at = [dx, dz]; }
      g.run.hush = 0; g.setPaused(false); const away = g.QUIET.away; g.QUIET.away = 0; g.adrift.allow = true;
      const r = { segs, at, bend: Infinity, bendAt: '', twist: 0, twistAt: '', stop: 0, stopAt: '', acts: [] }; let still = 0, from = '', was = null, hang = false;
      P.copy(g.rig.pos); M.copy(g.rig.joints[g.rig.joints.length >> 1]); S.copy(g.rig.lean.side);
      for (let t = 0; t < secs; t += 1 / 60) {
        g.sim(1 / 60); const R = g.rig, N = R.spine.length, L = R.length, a = g.adrift.act(); if (a && a !== was) { r.acts.push(a); was = a; }
        if (!g.adrift.on) { r.off = `${t.toFixed(1)} s`; break; }
        for (let k = 0; k < N; k++) { const q = R.spine[k].quaternion; v.copy(Z).applyQuaternion(q); const tw = Math.abs(2 * Math.atan2(q.z, q.w)), twist = (Math.min(tw, 2 * Math.PI - tw) * 180) / Math.PI;
          const u = (k * SEG) / L, h = (BODY_H(u) * 0.4) / 2, w = (BODY_W(u) * 0.4) / 2, up = Math.atan2(v.y, v.z), side = Math.atan2(v.x, v.z), inner = up > 0 ? h : h + (0.56 - 0.1 * u) * BODY_H(u) * 0.4;
          const nUp = Math.abs(up) > 1e-6 ? SEG / Math.abs(up) / inner / (up > 0 ? LIMIT.bend.belly : LIMIT.bend.back) : Infinity, nSide = Math.abs(side) > 1e-6 ? SEG / Math.abs(side) / w / LIMIT.bend.flank : Infinity, n = Math.min(nUp, nSide);
          if (n < r.bend) { r.bend = +n.toFixed(2); r.bendAt = `${a} ${g.adrift.phase} joint ${k} at ${t.toFixed(1)} s`; } if (twist > r.twist) { r.twist = +twist.toFixed(1); r.twistAt = `${a} ${g.adrift.phase} joint ${k} at ${t.toFixed(1)} s`; } }
        const mid = R.joints[R.joints.length >> 1], speed = Math.max(R.pos.distanceTo(P), mid.distanceTo(M), Math.acos(Math.min(1, Math.max(-1, R.lean.side.dot(S)))) * 0.2) * 60;
        P.copy(R.pos); M.copy(mid); S.copy(R.lean.side);
        if (speed < LIMIT.still) { if (!still) { from = `${g.adrift.phase} ${a || ''} at ${t.toFixed(1)} s`; hang = a === 'hang' && g.adrift.phase === 'fig'; } still += 1 / 60; if (still > (hang ? LIMIT.hold : LIMIT.rest) && still > r.stop) { r.stop = +still.toFixed(2); r.stopAt = from; } }
        else still = 0;
      }
      g.QUIET.away = away; g.adrift.allow = false; g.adrift.stop(); out.push(r);
    }
    return out; }, LIMIT);
  for (const r of s) console.log(`      in the dive, ${r.segs} segments, ${r.acts.length} acts (${r.acts.join(' ')}): worst bend ${r.bend} (${r.bendAt}), worst twist ${r.twist} (${r.twistAt}), unplanned stop ${r.stop} s ${r.stopAt}${r.off ? `, given back at ${r.off}` : ''}`);
  check('in the dive itself, the show left to itself for minutes (beside the start among the swarms, and at a clear spot, at 4, 10 and 26 segments) never pinches, over-twists or stands still longer than planned, and goes on through several acts',
    s.every((r) => r.bend >= 1 && r.twist <= LIMIT.twist && r.stop === 0 && !r.off && r.acts.length >= 4), JSON.stringify(s.map((r) => ({ segs: r.segs, bend: r.bend, bendAt: r.bendAt, twist: r.twist, twistAt: r.twistAt, stop: r.stop, stopAt: r.stopAt, off: r.off, acts: r.acts.length })))); }
console.log(failures ? `${failures} FAILED` : 'all checks passed');
await browser.close(); server.close(); process.exit(failures ? 1 : 0);
