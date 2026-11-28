// Photographs the Tail-biters' three grades (foes.js BITERS: young, grown, mega) for one contact sheet:
//   node tools/shot_biters3.mjs [prefix] [seed]      writes out/shots/<prefix>-NN-<name>.png and /home/claude/biters3-sheet.jpg (under the lock)
// grades      cookiecutter, kitefin and Humboldt squid side by side, a 1 m bar under them
// young-*, humboldt-*   each new model from the side, above and three-quarter
// young-sand  a young one on the tail of a swimming fish over the first band's sand, from the adventure camera
// band4, band5   a hunting Humboldt in the 4th and 5th bands' light; flash-red, flash-white: its strobe; tell: white and lit
// attack-top-1..4, attack-adv-1..4   a pack round a fish, from above and from the adventure camera, through one round (in place, a tell, the lunge, after)
// bait-top, bait-adv   one squid of a pack gone for a shed tail, the other two still on the fish
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { openGame } from './mega_page.mjs';
const prefix = process.argv[2] || 'b3', seed = +(process.argv[3] || 4242);
const dir = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(dir, { recursive: true });
const { page, ev, close } = await openGame({ mode: 'look', size: { width: 900, height: 600 } });
await page.addStyleTag({ content: '#stage > :not(canvas) { display: none !important; }' });
const files = []; let n = 0;
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name) => { await frame(); const f = path.join(dir, `${prefix}-${String(++n).padStart(2, '0')}-${name}.png`); await page.screenshot({ path: f }); files.push(f); console.log('wrote', f); };
// put a camera: at p (relative to c) looking at c
const cam = (c, off, fov = 35) => ev(([c, off, fov]) => { const g = window.__game; g.camera.fov = fov; g.camera.updateProjectionMatrix(); g.camera.position.set(c.x + off[0], c.y + off[1], c.z + off[2]); g.camera.lookAt(c.x, c.y, c.z); }, [c, off, fov]);

// ---- the three grades on a stand in open water of the first band (its light shows their colours), side on
const C = await ev(async (seed) => { const g = window.__game; g.startRun(seed); g.run.safe = 1e9; g.sim(0.2, window.T.none()); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  const { make } = await import('/game/npc.js'), THREE = g.THREE || (await import('three'));
  const s = g.world.spawn, c = { x: s.x - 14, y: g.world.height(s.x - 14, s.z + 6) + 2.2, z: s.z + 6 };
  const y = make('youngbiter'), k = make('biter'), h = make('humboldt'); for (const a of [y, k, h]) g.scene.add(a.object);
  y.object.position.set(c.x - 2.6, c.y, c.z); y.object.rotation.set(0, Math.PI / 2, 0); k.object.position.set(c.x - 1.0, c.y, c.z); k.object.rotation.set(0, Math.PI / 2, 0);
  for (let i = 0; i < 40; i++) h.drive(1 / 30, { x: c.x + 1.6, y: c.y, z: c.z, yaw: Math.PI / 2, pitch: 0, state: 'roam' });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#ffffff' })); bar.position.set(c.x - 1.8, c.y - 0.45, c.z); g.scene.add(bar);
  const tick = (x) => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.12, 0.03), bar.material); t.position.set(x, c.y - 0.45, c.z); g.scene.add(t); }; tick(c.x - 2.3); tick(c.x - 1.3);
  g.rig.reset(g.rig.pos.clone().set(c.x - 30, c.y, c.z - 30), 0); g.sim(0.05, window.T.none());
  window.__stand = { y, k, h, bar, c }; return c; }, seed);
await cam({ ...C, x: C.x - 0.3 }, [0, 0.3, -5.6], 40); await shot('grades');
// each new model alone: side, above, three-quarter
await ev(() => { const S = window.__stand; S.k.object.visible = false; S.h.object.visible = false; S.bar.visible = false; });
const Y = { x: C.x - 2.6, y: C.y, z: C.z };
await cam(Y, [0, 0.05, -1.3], 30); await shot('young-side'); await cam(Y, [0.01, 1.4, 0], 30); await shot('young-above'); await cam(Y, [0.9, 0.55, -0.9], 30); await shot('young-34');
await ev(() => { const S = window.__stand; S.y.object.visible = false; S.h.object.visible = true; });
const H = { x: C.x + 1.0, y: C.y, z: C.z };
await cam(H, [0, 0.2, -5.4], 34); await shot('humboldt-side'); await cam(H, [0.01, 5.6, 0], 34); await shot('humboldt-above'); await cam(H, [3.4, 2.0, -3.6], 34); await shot('humboldt-34');
// its strobe and its tell, close
for (const [st, name, want] of [['close', 'flash-red', (b) => b < -0.2], ['close', 'flash-white', (b) => b > 0.8], ['tell', 'tell', () => true]]) {
  await ev(([st, want]) => { const S = window.__stand, h = S.h, c = S.c, f = new Function('b', `return (${want})(b)`); for (let i = 0; i < 90; i++) { h.drive(1 / 30, { x: c.x + 1.6, y: c.y, z: c.z, yaw: 2.2, pitch: 0, state: st }); if (i > 30 && f(h.rig.pose.blanch)) break; } }, [st, want.toString()]);
  await cam(H, [2.6, 1.6, -4.4], 38); await shot(name); }
await ev(() => { const S = window.__stand; for (const a of [S.y, S.k, S.h]) a.object.parent.remove(a.object); S.bar.parent.remove(S.bar); });

// ---- the young one over the first band's sand, from the adventure camera
await ev((seed) => { const g = window.__game; g.startRun(seed); g.run.hush = 0; g.run.segs = 12; g.buildFish(12); for (const h of g.foes.hooks) h.pos.y += 500;
  const [b, ...rest] = g.foes.biters; for (const o of rest) { o.alive = false; o.mesh.visible = false; } b.wake = 0;
  const ux = g.world.spawn.x - b.home.x, uz = g.world.spawn.z - b.home.z, ul = Math.hypot(ux, uz), u = { x: ux / ul, z: uz / ul };
  g.rig.reset(b.home.clone(), Math.atan2(u.x, u.z)); g.snap(); window.T.swim(1.2, u.x, u.z, { amount: 0.55 }); g.run.safe = 1e9;
  const H = g.rig.joints[0]; b.pos.set(H.x + u.x * 5 + u.z * 2.5, H.y - 0.3, H.z + u.z * 5 - u.x * 2.5); b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 3; b.wander.copy(b.pos).addScaledVector(new g.THREE.Vector3(-u.z, 0, u.x), 6);
  window.T.swim(0.5, u.x, u.z, { amount: 0.4 }); g.snap(); }, seed);
await shot('young-sand');

// ---- a pack in the 4th and the 5th band's light, hunting
for (const band of [3, 4]) {
  await ev(([seed, band]) => { const g = window.__game; g.startRun(seed); g.enterFloor(band, false); g.run.hush = 0; g.run.segs = 18; g.buildFish(18); g.run.safe = 1e9; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
    const f = g.rig.forward, pk = g.foes.bringPack(g.rig.snout.x + f.x * 9, g.rig.snout.z + f.z * 9); for (const b of pk.members) b.wake = 0; g.run.safe = 0;
    pk.phase = 'close'; window.T.swim(2.4, f.x, f.z); g.run.safe = 1e9; window.__pk = pk; }, [seed, band]);
  const at = await ev(() => { const b = window.__pk.members[0]; return { x: b.pos.x, y: b.pos.y, z: b.pos.z }; });
  await cam(at, [3.5, 2.6, -4.5], 42); await shot(`band${band + 1}`); }

// ---- one attack, from above and from the adventure camera, in the 4th band
await ev((seed) => { const g = window.__game; g.startRun(seed); g.enterFloor(3, false); g.run.hush = 0; g.run.segs = 18; g.buildFish(18); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; }
  const f = g.rig.forward; window.__f = { x: f.x, z: f.z }; const pk = g.foes.bringPack(g.rig.snout.x + f.x * 14, g.rig.snout.z + f.z * 14); window.__pk = pk; g.run.safe = 0; }, seed);
const until = (cond, most = 30) => ev(([cond, most]) => { const g = window.__game, pk = window.__pk, f = window.__f, c = new Function('pk', 'g', `return ${cond}`); for (let t = 0; t < most; t += 1 / 30) { if (c(pk, g)) return +t.toFixed(2); window.T.swim(1 / 30, f.x, f.z); } return null; }, [cond, most]);
const both = async (name) => { const m = await ev(() => { const g = window.__game, J = g.rig.joints, M = J[Math.floor(J.length / 2)]; g.snap(); return { x: M.x, y: M.y, z: M.z }; }); await shot(`attack-adv-${name}`); await cam(m, [0.01, 12.5, 0], 55); await shot(`attack-top-${name}`); };
console.log('in place', await until("pk.phase === 'close' && pk.inPlace > 0.2")); await both('1-in-place');
console.log('tell', await until("pk.members.some((b) => b.state === 'tell' && b.t < 0.4)")); await both('2-tell');
console.log('lunge', await until("pk.members.some((b) => b.state === 'lunge')")); await until('false', 0.2); await both('3-lunge');
console.log('after', await until("pk.members.some((b) => b.state === 'spent')")); await until('false', 0.5); await both('4-after');
// ---- the bait: a shed tail dropped once the pack has closed, one goes for it, the others hunt on
await ev((seed) => { const g = window.__game; g.startRun(seed); g.enterFloor(3, false); g.run.hush = 0; g.run.segs = 18; g.buildFish(18); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; }
  const f = g.rig.forward; window.__f = { x: f.x, z: f.z }; const pk = g.foes.bringPack(g.rig.snout.x + f.x * 14, g.rig.snout.z + f.z * 14); window.__pk = pk; g.run.safe = 0; }, seed);
await until("pk.phase === 'close' && pk.inPlace > 0.1");
await ev(() => { const g = window.__game, J = g.rig.joints; g.foes.spawnPiece(J[J.length - 1].clone(), 'decoy'); });
console.log('bait', await until("pk.members.some((b) => b.state === 'chew' || (b.state === 'decoy' && b.lured && b.pos.distanceTo(b.lured.pos) < 2.5))", 6)); await both('bait').catch(() => {});
await close();
execFileSync('python3', [path.resolve(import.meta.dirname, 'sheet.py'), '/home/claude/biters3-sheet.png', '4', '450', ...files]);
execFileSync('python3', ['-c', "from PIL import Image; Image.open('/home/claude/biters3-sheet.png').convert('RGB').save('/home/claude/biters3-sheet.jpg', quality=86)"]);
console.log('sheet /home/claude/biters3-sheet.jpg');
