// Photographs the first band's barracuda and the dazzle coat (game/barracuda.js) for one contact sheet:
//   node tools/shot_barracuda.mjs [prefix] [seed]      writes out/shots/<prefix>-NN-<name>.png and /home/claude/barracuda-sheet.jpg (under the lock)
// model-side, model-above, model-front   the barracuda beside a young Tail-biter (the first band's) and a grown one, and the oarfish, a 1 m bar under them
// watch       hanging, turned on a fish wearing 20 discs, from behind the fish (the adventure camera's place)
// windup      the wind-up: stiff, the glint half way down it
// strike      the moment after the snatch: the discs knocked loose drifting
// dazzle-*    the fish in the dazzle coat close from above, and the barracuda turned away from it
// slab-*      the carved slab in the ruins, close and from 12 m; library   its page in the specimen library
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { openGame } from './mega_page.mjs';
const prefix = process.argv[2] || 'barra', seed = +(process.argv[3] || 4242);
const dir = path.resolve(import.meta.dirname, '../out/shots'); fs.mkdirSync(dir, { recursive: true });
const { page, ev, close } = await openGame({ mode: 'look', size: { width: 900, height: 600 } });
const hide = await page.addStyleTag({ content: '#stage > :not(canvas) { display: none !important; }' });
const files = []; let n = 0;
const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (name) => { await frame(); const f = path.join(dir, `${prefix}-${String(++n).padStart(2, '0')}-${name}.png`); await page.screenshot({ path: f }); files.push(f); console.log('wrote', f); };
const cam = (c, off, fov = 35) => ev(([c, off, fov]) => { const g = window.__game; g.camera.fov = fov; g.camera.updateProjectionMatrix(); g.camera.position.set(c.x + off[0], c.y + off[1], c.z + off[2]); g.camera.lookAt(c.x, c.y, c.z); }, [c, off, fov]);

// ---- the model beside a young and a grown Tail-biter and the oarfish, side on, in open water of the first band
const C = await ev(async (seed) => { const g = window.__game; g.startRun(seed); g.run.safe = 1e9; g.sim(0.2, window.T.none()); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
  for (const f of g.barra.fish) f.actor.object.visible = false;
  const { make } = await import('/game/npc.js'), THREE = g.THREE;
  const seat = g.barra.plan.seats[0], c = { x: seat.x, y: seat.y, z: seat.z }; // (its own seat: open water, nothing solid within 6 m)
  const br = make('barracuda'), y = make('youngbiter'), k = make('biter'); br.object.scale.multiplyScalar(g.BARRACUDA.size); for (const a of [br, y, k]) g.scene.add(a.object);
  br.object.position.set(c.x + 0.4, c.y, c.z); y.object.position.set(c.x - 1.6, c.y, c.z); k.object.position.set(c.x - 0.7 - 1.6, c.y, c.z); // (all heading +x)
  for (const a of [br, y, k]) a.object.rotation.set(0, Math.PI / 2, 0); y.object.position.x = c.x - 1.4; k.object.position.x = c.x - 2.7;
  br.mood(0.1, { state: 'hang' });
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: '#ffffff' })); bar.position.set(c.x - 2, c.y - 0.5, c.z); g.scene.add(bar);
  g.rig.reset(new THREE.Vector3(c.x - 2, c.y - 0.9, c.z - 1.6), Math.PI / 2); g.sim(0.05, window.T.none()); g.rig.reset(new THREE.Vector3(c.x + 3.2, c.y - 0.9, c.z - 1.4), Math.PI / 2); g.sim(0.6, window.T.none());
  window.__stand = { br, y, k, bar, c }; return c; }, seed);
await cam({ ...C, x: C.x - 0.6, y: C.y - 0.4 }, [0, 0.4, -7.2], 40); await shot('model-side');
await cam({ ...C, x: C.x + 0.4 }, [0.01, 3.4, 0], 40); await shot('model-above');
await cam({ ...C, x: C.x + 0.4 }, [2.6, 0.15, 0.02], 34); await shot('model-front');
await cam({ ...C, x: C.x + 0.4 }, [0.01, 0.1, -2.4], 34); await shot('model-close');
await ev(() => { const S = window.__stand; for (const a of [S.br, S.y, S.k]) a.object.parent.remove(a.object); S.bar.parent.remove(S.bar); const g = window.__game; for (const f of g.barra.fish) f.actor.object.visible = true; });

// ---- in the dive: a fish of 14 segments 11 m in front of the first barracuda, lying across its view, n copper discs
const setup = (n, style = 'scattered', dist = 11) => ev(([seed, n, style, dist]) => { const g = window.__game, T = window.T; g.startRun(seed); g.run.hush = 0; g.run.segs = 14; g.buildFish(14);
  for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
  const B = g.barra; B.state.t = 999; const f = B.fish[0]; for (const o of B.fish) if (o !== f) { o.state = 'cool'; o.cool = 1e9; }
  f.state = 'hang'; f.interest = 0; f.lookT = 0; f.pos.copy(f.home);
  const a = f.yaw, x = f.pos.x + Math.sin(a) * dist, z = f.pos.z + Math.cos(a) * dist, y = Math.max(g.world.height(x, z) + 1.6, f.pos.y - 1.2);
  g.rig.reset(new g.THREE.Vector3(x - Math.cos(a) * 1.2, y, z + Math.sin(a) * 1.2), a + Math.PI / 2); g.sim(0.05, T.none());
  g.discs.give(n, 'copper'); if (style !== 'scattered') g.discs.restyle(style); g.run.safe = 0; window.__bf = f; return { a }; }, [seed, n, style, dist]);
const step = (secs, until) => ev(([secs, until]) => { const g = window.__game, f = window.__bf, u = until ? new Function('f', `return ${until}`) : null; for (let t = 0; t < secs; t += 1 / 30) { g.run.safe = Math.min(g.run.safe, 1.5); g.sim(1 / 30, window.T.none()); if (u && u(f)) return +t.toFixed(2); } return null; }, [secs, until]);
// the camera behind and above the fish's middle, looking at the barracuda
const behind = async (back = 5, up = 2.2, fov = 46) => { const p = await ev(() => { const g = window.__game, f = window.__bf, m = g.rig.joints[Math.floor(g.rig.joints.length / 2)]; return { f: { x: f.pos.x, y: f.pos.y, z: f.pos.z }, m: { x: m.x, y: m.y, z: m.z } }; });
  const dx = p.m.x - p.f.x, dz = p.m.z - p.f.z, l = Math.hypot(dx, dz) || 1, c = { x: (p.f.x + p.m.x) / 2, y: (p.f.y + p.m.y) / 2, z: (p.f.z + p.m.z) / 2 };
  await ev(([p, dx, dz, l, back, up, fov]) => { const g = window.__game; g.camera.fov = fov; g.camera.updateProjectionMatrix(); g.camera.position.set(p.m.x + (dx / l) * back, p.m.y + up, p.m.z + (dz / l) * back); g.camera.lookAt(p.f.x, p.f.y, p.f.z); }, [p, dx, dz, l, back, up, fov]); };
const side = async (k = 9, up = 2.5, fov = 50) => { await ev(([k, up, fov]) => { const g = window.__game, f = window.__bf, m = g.rig.joints[Math.floor(g.rig.joints.length / 2)], cx = (f.pos.x + m.x) / 2, cy = (f.pos.y + m.y) / 2, cz = (f.pos.z + m.z) / 2, dx = m.x - f.pos.x, dz = m.z - f.pos.z, l = Math.hypot(dx, dz) || 1;
  g.camera.fov = fov; g.camera.updateProjectionMatrix(); g.camera.position.set(cx - (dz / l) * k, cy + up, cz + (dx / l) * k); g.camera.lookAt(cx, cy, cz); }, [k, up, fov]); };
await setup(40, 'scattered', 11); await step(2.5); await side(); await shot('watch'); await behind(); await shot('watch-play');
await setup(40, 'scattered', 7); await step(12, "f.state === 'windup' && f.t > 0.4"); await side(6, 1.5, 46); await shot('windup');
await ev(() => { const g = window.__game, f = window.__bf; for (let t = 0; t < 3 && f.state !== 'glide'; t += 1 / 30) g.sim(1 / 30, window.T.none()); g.sim(0.25, window.T.none()); });
await side(7, 3, 50); await shot('strike');
const above = () => ev(() => { const g = window.__game, J = g.rig.joints, m = J[Math.floor(J.length / 2)]; g.camera.fov = 50; g.camera.updateProjectionMatrix(); g.camera.position.set(m.x + 0.2, m.y + 3.6, m.z + 0.2); g.camera.lookAt(m.x, m.y, m.z); });
await setup(40, 'scattered', 30); await step(0.5); await above(); await shot('coat-scattered');
await setup(40, 'dazzle', 9); await step(3); await above(); await shot('dazzle-coat');
await step(3); await side(9, 2.5); await shot('dazzle-ignored');
// ---- the slab
await ev(() => { const g = window.__game; document.getElementById('dev-dazzleslab').click(); g.sim(0.3, window.T.none()); });
const SL = await ev(() => { const s = window.__game.barra.slab, p = s.mesh.position; return { x: p.x, y: p.y + 0.6, z: p.z, yaw: s.plan.yaw }; });
await cam(SL, [Math.sin(SL.yaw) * 2.6, 0.5, Math.cos(SL.yaw) * 2.6], 40); await shot('slab-close');
await cam(SL, [Math.sin(SL.yaw + 0.5) * 11, 4, Math.cos(SL.yaw + 0.5) * 11], 50); await shot('slab-ruins');
// ---- the library
await hide.evaluate((el) => el.remove());
await ev(() => { window.__hold = false; window.__game.openLibrary('barracuda'); }); await page.waitForTimeout(6000); await shot('library');
await close();
const out = '/home/claude/barracuda-sheet.jpg';
execFileSync('python3', [path.resolve(import.meta.dirname, 'sheet.py'), '/tmp/barracuda-sheet.png', '3', '600', ...files]);
execFileSync('python3', ['-c', `from PIL import Image; Image.open('/tmp/barracuda-sheet.png').convert('RGB').save('${out}', quality=88)`]);
console.log('wrote', out);
