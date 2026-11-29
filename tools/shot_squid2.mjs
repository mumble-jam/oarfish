// The Humboldt squid's second pass (squid2): pictures, and frames to measure for flashing (tools/flash_count.py reads them).
//   node tools/shot_squid2.mjs [out dir] [flash] [sheet]     (under the lock, as every browser run)
// flash: frames of the game as drawn, 30 a second of the dive, 640 by 400, into <dir>/flash-<scene>/: `packs` the 5th band's two packs closing
//        round the fish and striking it, from the adventure camera behind it (bites, and the bite's own flash, included); `near` a pack from 4 m
//        away, filling the picture, through a round of strikes; `spine` the same with the Spine worn, from the bite that kills one; `bloom` the
//        first band's squid shoal alarmed, for comparison (not changed by this job)
// sheet: the contact sheet /home/claude/squid2-sheet.jpg: the colour wave along one squid (six frames over two seconds), a whole pack close to
//        the camera (six over two seconds), the tell, a stunned squid falling back with the others covering it from above (four), the drawer's dials
import path from 'node:path'; import fs from 'node:fs'; import { execFileSync } from 'node:child_process';
import { openGame } from './mega_page.mjs';
const args = process.argv.slice(2), dir = path.resolve(args.find((a) => !['flash', 'sheet'].includes(a) && !a.startsWith('only=')) || 'out/squid2'), want = (k) => !args.some((a) => a === 'flash' || a === 'sheet') || args.includes(k);
fs.mkdirSync(dir, { recursive: true });
const { page, ev, close } = await openGame({ mode: 'look', size: { width: 640, height: 400 } });
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const grab = async (file) => { await frame(); await page.screenshot({ path: file }); return file; };
const camAt = (c, off, fov = 50) => ev(([c, off, fov]) => { const g = window.__game; g.camera.fov = fov; g.camera.updateProjectionMatrix(); g.camera.position.set(c.x + off[0], c.y + off[1], c.z + off[2]); g.camera.lookAt(c.x, c.y, c.z); window.__fixed = { c, off }; }, [c, off, fov]);
// one 30th of a second of the dive, the fish swimming gently on (or still), the camera kept where a scene put it
const step = (opts = {}) => ev((o) => { const g = window.__game, T = window.T, f = window.__dir || g.rig.forward; g.sim(1 / 30, o.still ? T.none() : { ...T.none(), dir: { x: f.x, y: 0, z: f.z }, amount: o.amount ?? 0.25 });
  if (o.hide) { let f = g.rig.root; while (f.parent && f.parent !== g.scene) f = f.parent; f.visible = false; } // the oarfish out of the picture: only the squid (and the water) are measured
  if (window.__fixed) { const { c, off } = window.__fixed; let C = c;
    if (o.pack && window.__pks) { const ms = window.__pks.flatMap((p) => p.members).filter((b) => b.alive && b.mesh.visible); if (ms.length) { const m = ms.reduce((s, b) => ({ x: s.x + b.pos.x / ms.length, y: s.y + b.pos.y / ms.length, z: s.z + b.pos.z / ms.length }), { x: 0, y: 0, z: 0 });
      const k = window.__cc || m; C = window.__cc = { x: k.x + (m.x - k.x) * 0.08, y: k.y + (m.y - k.y) * 0.08, z: k.z + (m.z - k.z) * 0.08 }; } } // the camera eases after the pack's middle, 4 m off it
    if (o.pack) { const J = g.rig.joints, M = J[Math.floor(J.length / 2)], dx = C.x - M.x, dz = C.z - M.z, l = Math.hypot(dx, dz) || 1, k = window.__ck = window.__ck ? { x: window.__ck.x + (dx / l - window.__ck.x) * 0.05, z: window.__ck.z + (dz / l - window.__ck.z) * 0.05 } : { x: dx / l, z: dz / l };
      const D = window.__camDist || [4.2, 1.3]; g.camera.position.set(C.x + k.x * D[0], C.y + D[1], C.z + k.z * D[0]); } // on the far side of the pack from the fish, 4 m off it, so the pack fills the picture and the fish is beyond it
    else g.camera.position.set(C.x + off[0], C.y + off[1], C.z + off[2]);
    g.camera.lookAt(C.x, C.y, C.z); }
  const out = { bites: g.run.segs, states: g.foes.biters.filter((b) => b.alive && b.pack).map((b) => b.state[0]).join('') }; return out; }, opts);
async function record(name, secs, opts = {}) {
  const d = path.join(dir, `flash-${name}`); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true }); const log = [];
  for (let i = 0; i < secs * 30; i++) { log.push(await step(opts)); await grab(path.join(d, `${String(i).padStart(4, '0')}.png`)); }
  fs.writeFileSync(path.join(d, 'log.json'), JSON.stringify(log)); console.log('recorded', name, secs * 30, 'frames', log.map((x) => x.states).filter((x, i, a) => x !== a[i - 1]).slice(0, 12).join(' '));
}
// a dive in the 5th band with nothing else in it, the fish long enough to live through it
const dive = (band = 4, packs = 2, at = [9, 12], hush = false) => ev(([band, packs, at, hush]) => { const g = window.__game; g.startRun(4242); g.enterFloor(band, false); g.run.hush = 0; g.run.segs = 26; g.buildFish(26);
  for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const l of g.foes.leeches) { l.alive = false; l.mesh.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
  g.sim(0.2, window.T.none()); g.snap(); const f = g.rig.forward; window.__dir = { x: f.x, z: f.z }; window.__fixed = null;
  const pks = []; for (let k = 0; k < packs; k++) { const side = k ? -4 : 4; pks.push(g.foes.bringPack(g.rig.snout.x + f.x * at[k] + f.z * side, g.rig.snout.z + f.z * at[k] - f.x * side)); }
  window.__pks = pks; g.run.safe = hush ? 1e9 : 0; return pks.length; }, [band, packs, at, hush]);
const centre = () => ev(() => { const ms = window.__pks.flatMap((p) => p.members).filter((b) => b.alive); const c = ms.reduce((s, b) => ({ x: s.x + b.pos.x / ms.length, y: s.y + b.pos.y / ms.length, z: s.z + b.pos.z / ms.length }), { x: 0, y: 0, z: 0 }); return c; });

const scene = (k) => !args.some((a) => a.startsWith('only=')) || args.some((a) => a === `only=${k}`);
if (want('flash')) {
  // the 5th band's two packs round the fish, from the adventure camera
  if (scene('packs')) { await dive(4, 2, [8, 11]); for (let i = 0; i < 45; i++) await step(); await record('packs', 6); }
  // one pack from 4 m, filling the picture, through a round
  if (scene('near')) { await dive(4, 1, [10]); for (let i = 0; i < 60; i++) await step({ amount: 0.15 }); { const c = await centre(); await camAt(c, [2.6, 1.4, -3.0], 60); }
  await ev(() => { window.__cc = null; window.__ck = null; }); await record('near', 6, { amount: 0.15, pack: true }); }
  // the same with the oarfish hidden: what changes in the picture is the squid (moving, and their skin) and the water
  if (scene('squidonly')) { await dive(4, 1, [10]); for (let i = 0; i < 60; i++) await step({ amount: 0.15, hide: true }); { const c = await centre(); await ev(() => { window.__cc = null; window.__ck = null; }); await camAt(c, [2.6, 1.4, -3.0], 60); }
    await record('squidonly', 6, { amount: 0.15, pack: true, hide: true }); }
  // and the 5th band's two packs, both close, the oarfish hidden
  if (scene('twoonly')) { await dive(4, 2, [8, 11]); for (let i = 0; i < 60; i++) await step({ amount: 0.15, hide: true }); { const c = await centre(); await ev(() => { window.__cc = null; window.__ck = null; }); await camAt(c, [2.6, 1.4, -3.0], 60); }
    await record('twoonly', 6, { amount: 0.15, pack: true, hide: true }); }
  // the Spine worn: from the bite that kills one
  if (scene('spine')) { await dive(4, 1, [10]); await ev(() => { const g = window.__game; g.dropShells(); g.giveShell('spine'); g.run.shells[0].seg = 3; });
  for (let i = 0; i < 30 * 20; i++) { const s = await step({ amount: 0.15 }); const dead = await ev(() => window.__game.spineFx.deaths.length); if (dead) break; }
  { const c = await centre(); await ev(() => { window.__cc = null; window.__ck = null; }); await camAt(c, [2.6, 1.6, -3.4], 60); } await record('spine', 3, { amount: 0.15, pack: true }); }
  // the same from the adventure camera behind the fish (the game's own camera): the kill, and the bite before it
  if (scene('spinelook')) { await dive(4, 1, [10]); await ev(() => { const g = window.__game; g.dropShells(); g.giveShell('spine'); g.run.shells[0].seg = 3; });
    for (let i = 0; i < 30 * 20; i++) { await step({ amount: 0.15 }); const dead = await ev(() => window.__game.spineFx.deaths.length); if (dead) break; }
    await record('spinelook', 3, { amount: 0.15 }); }
  // the skin alone (the worst case for colour, with no motion of the camera or of where they are): the 5th band's two packs, six squid, held in
  // place 3 to 6 m from the camera so they fill the picture, each going through a round as the game has it (closing 1 s, holding 1 s, its tell,
  // the lunge, spent, closing again), each a turn of 0.65 s after the one before, as a round's strikes come
  if (scene('stand')) { await ev(async () => { const g = window.__game; g.startRun(4242); g.enterFloor(4, false); g.run.safe = 1e9; g.sim(0.2, window.T.none()); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      let f = g.rig.root; while (f.parent && f.parent !== g.scene) f = f.parent; f.visible = false;
      const { make } = await import('/game/npc.js'); const s = g.world.spawn, c = { x: s.x + 8, y: g.world.height(s.x + 8, s.z + 8) + 2.6, z: s.z + 8 };
      const at = [[-2.2, 0.6, 1], [0, 0.9, 1.6], [2.3, 0.4, 1.2], [-1.3, -0.5, -0.6], [1.2, -0.6, -0.4], [0.1, 0.1, 3]]; const hs = at.map(([x, y, z], i) => { const h = make('humboldt'); g.scene.add(h.object); return { h, p: { x: c.x + x, y: c.y + y, z: c.z + z }, off: i * 0.65 }; });
      window.__stand = { hs, c, t: 0 }; g.camera.fov = 60; g.camera.updateProjectionMatrix(); g.camera.position.set(c.x, c.y + 0.9, c.z - 4.6); g.camera.lookAt(c.x, c.y - 0.9, c.z + 0.6); window.__fixed = null;
      for (const id of ['zone', 'card', 'hint', 'toast', 'prompt']) { const e = document.getElementById(id); if (e) e.style.visibility = 'hidden'; } }); // (the lettering over the picture hidden: only the water and the squid)
    const d = path.join(dir, 'flash-stand'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
    const seq = (t) => { t = ((t % 6) + 6) % 6; return t < 1 ? 'close' : t < 2 ? 'hold' : t < 2.8 ? 'tell' : t < 3.1 ? 'lunge' : t < 4.9 ? 'spent' : 'close'; };
    for (let i = 0; i < 180; i++) { await ev((src) => { const S = window.__stand, seq = new Function('t', src); S.t += 1 / 30; for (const o of S.hs) o.h.drive(1 / 30, { x: o.p.x, y: o.p.y, z: o.p.z, yaw: Math.PI * 0.9 + o.off, pitch: 0, state: seq(S.t - o.off) }); }, `t = ((t % 6) + 6) % 6; return t < 1 ? 'close' : t < 2 ? 'hold' : t < 2.8 ? 'tell' : t < 3.1 ? 'lunge' : t < 4.9 ? 'spent' : 'close';`);
      await grab(path.join(d, `${String(i).padStart(4, '0')}.png`)); }
    void seq; console.log('recorded stand 180 frames'); }
  // the bloom's shoal alarmed (bloom.js; not changed here), for comparison
  if (scene('bloom')) { await ev(() => { const g = window.__game; g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, window.T.none()); const q = g.bloom.squid[0]; window.__fixed = null; const c = { x: q.pos.x, y: q.pos.y, z: q.pos.z }; for (const s of g.bloom.squid) s.a.rig.pose.mood = 'alarm'; window.__bq = c; });
  { const c = await ev(() => window.__bq); await camAt(c, [2.2, 1.2, -2.6], 60); }
  const d = path.join(dir, 'flash-bloom'); fs.rmSync(d, { recursive: true, force: true }); fs.mkdirSync(d, { recursive: true });
  for (let i = 0; i < 90; i++) { await ev(() => { const g = window.__game; for (const s of g.bloom.squid) s.a.rig.update(1 / 30, { x: s.pos.x, y: s.pos.y, z: s.pos.z, yaw: s.yaw || 0, mood: 'alarm' }); }); await grab(path.join(d, `${String(i).padStart(4, '0')}.png`)); } }
}

const bare = (on = true) => ev((on) => { for (const id of ['zone', 'card', 'hint', 'toast', 'prompt', 'scale']) { const e = document.getElementById(id); if (e) e.style.visibility = on ? 'hidden' : ''; } }, on); // the lettering over the picture out of the way of the squid
if (want('sheet')) {
  await bare();
  const files = [], sh = (name) => path.join(dir, `sheet-${String(files.length + 1).padStart(2, '0')}-${name}.png`);
  // a stand in open water of the 5th band
  const C = await ev(async () => { const g = window.__game; g.startRun(4242); g.enterFloor(4, false); g.run.safe = 1e9; g.sim(0.2, window.T.none()); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
    const { make } = await import('/game/npc.js'); const s = g.world.spawn, c = { x: s.x + 8, y: g.world.height(s.x + 8, s.z + 8) + 2.4, z: s.z + 8 };
    const h = make('humboldt'); g.scene.add(h.object); window.__h = { h, c }; g.rig.reset(g.rig.pos.clone().set(c.x - 30, c.y, c.z - 30), 0); g.sim(0.05, window.T.none()); return c; });
  const drive = (state, n) => ev(([state, n]) => { const { h, c } = window.__h; for (let i = 0; i < n; i++) h.drive(1 / 30, { x: c.x, y: c.y, z: c.z, yaw: Math.PI / 2, pitch: 0, state }); }, [state, n]);
  await camAt(C, [0.0, 0.5, -3.6], 50);
  await drive('hold', 30); await drive('close', 30);
  for (let k = 0; k < 6; k++) { files.push(await grab(sh(`wave-${(k * 0.4).toFixed(1)}s`))); await drive('close', 12); await camAt(C, [0.0, 0.5, -3.6], 50); }
  await drive('close', 40); for (const [n, t] of [[4, '0.13'], [3, '0.23'], [4, '0.37']]) { await drive('tell', n); await camAt(C, [0.0, 0.5, -3.6], 50); files.push(await grab(sh(`tell-${t}s`))); }
  await ev(() => { const { h } = window.__h; h.object.parent.remove(h.object); });
  // a whole pack close to the camera, six frames over two seconds
  await dive(4, 1, [10]); for (let i = 0; i < 70; i++) await step({ amount: 0.15, hide: true }); { const c = await centre(); await camAt(c, [2.6, 1.4, -3.0], 60); }
  await ev(() => { window.__cc = null; window.__ck = null; window.__camDist = [6.5, 2.4]; }); for (let i = 0; i < 20; i++) await step({ amount: 0.15, pack: true, hide: true });
  for (let k = 0; k < 6; k++) { files.push(await grab(sh(`pack-${(k * 0.4).toFixed(1)}s-fish-hidden`))); for (let i = 0; i < 12; i++) await step({ amount: 0.15, pack: true, hide: true }); }
  await ev(() => { window.__camDist = null; });
  // a stunned squid falling back, the others covering, from above (the 4th band's light)
  await dive(3, 1, [12]); let ok = false; for (let i = 0; i < 30 * 14 && !ok; i++) { await step({ amount: 0.3 }); ok = await ev(() => { const pk = window.__pks[0]; return pk.phase === 'close' && pk.members.every((b) => b.state === 'hold'); }); }
  await ev(() => { const g = window.__game, pk = window.__pks[0], b = pk.members.find((m) => pk.roles.get(m) === 'a') || pk.members[0]; b.pos.copy(g.rig.snout).addScaledVector(g.rig.forward, 0.9); g.foes.ram(g.rig.snout, g.rig.forward); window.__hit = b; g.run.safe = 1e9; });
  for (const [k, t] of [[0, 9], [1, 30], [2, 45], [3, 45]]) { for (let i = 0; i < t; i++) await step({ amount: 0.3 });
    const m = await ev(() => { const g = window.__game, J = g.rig.joints, M = J[Math.floor(J.length / 2)], b = window.__hit; return { x: (M.x + b.pos.x) / 2, y: M.y, z: (M.z + b.pos.z) / 2, s: b.state, cover: window.__pks[0].members.map((x) => window.__pks[0].roles.get(x) || '-').join() }; });
    await camAt(m, [0.01, 12, 0], 55); console.log('cover frame', k, m.s, m.cover); files.push(await grab(sh(`stunned-${k}-${m.s}`))); }
  // the band's drawer with the dash cymbal's dials
  await bare(false); await ev(() => { const st = document.getElementById('stage'); st.classList.add('full'); const d = document.getElementById('drawer'); d.classList.add('open'); const el = document.getElementById('m-dashchoke'); el.closest('.dial').previousElementSibling.scrollIntoView(); d.scrollTop -= 60; });
  await page.setViewportSize({ width: 640, height: 900 }); await ev(() => { const el = document.getElementById('m-dashchoke'); el.closest('.dial').previousElementSibling.scrollIntoView({ block: 'start' }); document.getElementById('drawer').scrollTop += 10; });
  await frame(); const box = await page.locator('#drawer').boundingBox(); box.height = Math.min(box.height, 860); const df = sh('drawer'); await page.screenshot({ path: df, clip: box }); files.push(df);
  fs.writeFileSync(path.join(dir, 'sheet-files.json'), JSON.stringify(files));
  execFileSync('python3', [path.resolve(import.meta.dirname, 'sheet.py'), '/home/claude/squid2-sheet.png', '4', '420', ...files]);
  execFileSync('python3', ['-c', "from PIL import Image; Image.open('/home/claude/squid2-sheet.png').convert('RGB').save('/home/claude/squid2-sheet.jpg', quality=85)"]);
  console.log('wrote /home/claude/squid2-sheet.jpg');
}
await close();
