// How hard the Mason's fight is, as numbers, with scripted fish in Node (no browser): the game's own oarfish rig (rig.js) and the Mason's own fight
// (mason.js) in a first band built by tools/headless.mjs, joined here as main.js joins them (a dash rams, the wrap keys go round his ring with the
// coil's assist, a bite takes a segment off the tail, a shed tail is bait). Each try is a fish on its own script:
//   ram     only rams: it comes at him and dashes at the jar, again and again
//   coil    coils round the jar and holds it (taking the bites), and when he is bare chases and rams him; behind shields, coils round him
//   careful as coil, but lets go and backs off while an arm is told, and comes back
//   bait    a fish too short to coil (7 segments, a shed of one): sheds by him, waits until he is half out for it, rams him; dodges shards
//   bribe   40 discs: swims to his stone and bribes him (the stone is bribe.js's; here the call it makes)
//   node tools/rate_mason.mjs [seeds] [--secs 300] [--each] [--inplace]     prints the table (seeds: 4242,31,7 by default; --inplace: the band's own Mason by the rift)
import { load } from './headless.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const seeds = (args.find((a) => /^\d+(,\d+)*$/.test(a)) || '4242,31,7').split(',').map(Number), SECS = +opt('--secs', 300), each = args.includes('--each');
const INPLACE = args.includes('--inplace'); // the first band's own Mason (his den on the band's keeper's ground, his stone on the rift's bank), not the Workbench's spare
const game = await load(), THREE = game.THREE;
const { createMason, layMasonGround, benchSpot, MASON } = await import('../game/mason.js');
const { layStone } = await import('../game/bribe.js');
const { OarfishRig, SPEED } = await import('../game/rig.js');
const { buildOarfish } = await import('../game/oarfish.js');
const { wrapRule } = await import('../game/world.js');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

function trial(seed, script, segs0) {
  const b = game.build(seed, 0), world = b.world, scene = b.scene;
  const sp = world.spawn, kg = world.keeperGround, wrap = world.wrap || ((d) => d);
  const at = INPLACE && kg ? { x: kg.x, z: kg.z, face: Math.atan2(wrap(sp.x - kg.x), wrap(sp.z - kg.z)) } : benchSpot(world, { x: sp.x, z: sp.z, yaw: 0.9 }); const plan = layMasonGround(world, at); // --inplace: the first band's own, where main.js lays him (bandMason)
  const stone = INPLACE ? layStone(world) : null; // (in place, his stone is the rift's bank's, bribe.js layStone)
  let segs = segs0, dead = false, daze = 0, shed = 0, time = 0; const pieces = [], rule = wrapRule(0.6), log = { bites: 0, sheds: 0 };
  const rig = new OarfishRig(); const fit = () => rig.attach(buildOarfish({ bones: segs, merge: false, clip: false }).group); fit();
  const hooks = { bite(n, j) { if (dead) return false; segs -= n; log.bites += n; if (segs < 4) { dead = true; return true; } fit(); return true; }, daze(t, d, push) { daze = t; rig.yaw = Math.atan2(d.x, d.z); rig.speed = SPEED.swim * 0.6; rig.dashT = 0; }, event() {} };
  const m = createMason(scene, world, { plan, look: false }, hooks), S = m.state;
  const arena = { height: world.height, ceiling: world.ceiling, pushOut(p, r) { world.pushOut(p, r); if (!process.env.NOPUSH) m.pushOut(p, r); } };
  // start 14 m out on his den's open side, facing him
  const sx = plan.x + Math.sin(plan.face) * 14, sz = plan.z + Math.cos(plan.face) * 14; rig.reset(new THREE.Vector3(sx, world.height(sx, sz) + 1.6, sz), plan.face + Math.PI);
  for (let i = 0; i < 40; i++) rig.update(1 / 30, { dir: null, amount: 0, vertical: 0 }, arena);
  const inp = { dir: new THREE.Vector3(), amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, dash: false, tight: false };
  let dashCool = 0, mode = 'in', wait = 0, coilSense = 1;
  const dt = 1 / 30, steer = (x, z, amount = 1, sprint = false) => { inp.dir.set(x - rig.pos.x, 0, z - rig.pos.z); const l = inp.dir.length() || 1; inp.dir.multiplyScalar(1 / l); inp.amount = amount; inp.sprint = sprint; inp.gentle = false; inp.coil = 0; return l; };
  const coilRound = (g) => { // the coil key held, with the game's assist (main.js assist): round the ring at its orbit
    const t = g, rx = (rig.snout.x - t.x), rz = (rig.snout.z - t.z), td = Math.hypot(rx, rz) || 1e-3, ux = rx / td, uz = rz / td, orbit = clamp((0.9 * (rig.length + 0.45)) / rule.sweep, t.room * rule.squeeze + 0.1, t.room * 0.95 + 0.3);
    if (td > orbit + 2.5) return steer(t.x, t.z, 0.7);
    const pull = clamp((orbit - td) * (+process.env.PULL || 1.6), -0.95, 0.95), dx = coilSense * uz + ux * pull, dz = -coilSense * ux + uz * pull, dl = Math.hypot(dx, dz) || 1;
    inp.dir.set(dx / dl, 0, dz / dl); inp.amount = clamp((Math.min(SPEED.swim, 2.5 * orbit) - SPEED.idle * 1.6) / (SPEED.swim - SPEED.idle * 1.6), 0.1, 1); inp.gentle = true; inp.sprint = false; return td; };
  const crown = () => m.debug.crown();
  let won = false, firstHurt = null;
  for (; time < SECS && !dead && !S.done; time += dt) {
    inp.dash = false; inp.vertical = 0; dashCool -= dt; wait -= dt;
    const c = crown(), d = Math.hypot(c.x - rig.snout.x, c.z - rig.snout.z), bare = S.armour === 'none' && !S.done;
    if (script === 'ram') { steer(c.x, c.z, 1); if (d < 3.2 && dashCool <= 0) { inp.dash = true; dashCool = 1.1; } if (d < 1.4) { steer(c.x + (rig.snout.x - c.x) * 4, c.z + (rig.snout.z - c.z) * 4, 1); } }
    else if (script === 'coil' || script === 'careful') {
      if (bare) { const tgt = S.state === 'run' && S.refuge ? { x: c.x + (S.refuge.x - c.x) * 0.25, z: c.z + (S.refuge.z - c.z) * 0.25 } : c; steer(tgt.x, tgt.z, 1, true); if (d < 3.4 && dashCool <= 0 && !S.runHurt) { inp.dash = true; dashCool = 0.8; } }
      else if (script === 'careful' && (mode === 'off' || (S.arm && S.arm.phase === 'tell' && S.arm.k > 0.4))) { if (mode !== 'off') { mode = 'off'; wait = 1.6; } steer(rig.snout.x + (rig.snout.x - c.x), rig.snout.z + (rig.snout.z - c.z), 1, true); if (wait <= 0) mode = 'in'; }
      else if (m.ring) coilRound(m.ring);
      if (S.wind && S.wind.k > 0.5 && !bare) { /* takes the shard */ }
    }
    else if (script === 'bait') {
      const half = S.state === 'half' || (S.state === 'bait' && S.outK > 0.5), dodge = S.wind && S.wind.k > 0.35 || S.shot;
      if (half) { const h = m.debug.head(), hx = h.x - rig.snout.x, hz = h.z - rig.snout.z, hd = Math.hypot(hx, hz); if (hd < 2.2) steer(h.x + (rig.snout.x - h.x) * 2.5, h.z + (rig.snout.z - h.z) * 2.5, 0.6); else steer(h.x, h.z, 0.9); if (hd < 3.4 && hd > 1.4 && (rig.forward.x * hx + rig.forward.z * hz) / hd > 0.93 && dashCool <= 0) { inp.dash = true; dashCool = 0.8; } } // (it lines up on his head, backing off if too close, and lunges)
      else if (dodge) { const sx2 = -(rig.snout.z - c.z), sz2 = rig.snout.x - c.x; steer(rig.snout.x + sx2, rig.snout.z + sz2, 1, true); }
      else if (bare || S.state === 'don' || S.state === 'reel') { steer(rig.snout.x + (rig.snout.x - c.x), rig.snout.z + (rig.snout.z - c.z), d < 6 ? 1 : 0.2); } // keep clear while he runs
      else if (S.state === 'bait' || wait > 0) { const h = m.debug.head(); if (d > 4.2) steer(h.x, h.z, 0.8); else steer(rig.snout.x - (rig.snout.z - c.z), rig.snout.z + (rig.snout.x - c.x), 0.4); } // hang about 4 m off him, waiting for him to come half out
      else { // in reach of nothing, close enough to shed where he will come for it
        if (d > 4.6) steer(c.x, c.z, 0.8); else if (d < 3.8) steer(rig.snout.x + (rig.snout.x - c.x), rig.snout.z + (rig.snout.z - c.z), 0.6);
        else { inp.dir.set(0, 0, 0); inp.amount = 0; }
        if (d < 5 && d > 3.4 && wait <= 0 && !pieces.some((p) => !p.dead && p.life > 0.8) && segs - 1 >= 4) { const tip = rig.joints[rig.joints.length - 1]; pieces.push({ kind: 'decoy', pos: tip.clone(), life: 7, dead: false }); segs -= 1; log.sheds++; fit(); rig.boost = 1.6; wait = 3; } }
    }
    else if (script === 'bribe') { const st = stone ? { x: stone.x + Math.sin(stone.yaw + Math.PI) * 2.8, z: stone.z + Math.cos(stone.yaw + Math.PI) * 2.8, at: stone } : { x: plan.x + Math.sin(plan.face + 0.9) * 19, z: plan.z + Math.cos(plan.face + 0.9) * 19 }; if (steer(st.x, st.z, 1) < 2) { if (!S.bribed) m.bribe(st.at || st); inp.dir.set(0, 0, 0); inp.amount = 0; } }
    inp.vertical = clamp((world.height(rig.pos.x, rig.pos.z) + 1.6 - rig.pos.y) * 1.2, -1, 1); // (a player holds the fish down at the jar's height: the bed falls away toward some dens)
    const dazed = daze > 0; if (dazed) { daze -= dt; inp.dash = false; } // dazed: nothing the player asks is done (main.js)
    rig.update(dt, dazed ? { dir: null, amount: 0, vertical: inp.vertical } : inp.dir && inp.dir.lengthSq() > 1e-6 ? inp : { ...inp, dir: null }, arena);
    if (rig.dashT > 0) { const blow = m.ram(rig.snout, 1); if (blow) rig.dashT = 0; if (blow && !blow.bounced && firstHurt === null) firstHurt = time; }
    const g = m.ring; if (g) { const w = rig.wrap(g.x, g.y, g.z, g.room * 2 + 3.5); g.progress = clamp(w.angle / rule.sweep, 0, 1); if (w.angle >= rule.sweep && w.minD >= g.room * rule.squeeze * 0.88 && g.can) m.wrapped(); }
    for (const p of pieces) { p.life -= dt; if (p.life <= 0) p.dead = true; p.pos.y = Math.max(world.height(p.pos.x, p.pos.z) + 0.3, p.pos.y - 0.3 * dt); }
    m.update(dt, { pos: rig.pos, joints: rig.joints, pieces, total: rig.length + 0.45, playing: true, time });
    if (script === 'bribe' && S.state === 'settled') { won = true; break; }
    if (process.env.TRACE === script && Math.abs(time % (+process.env.EVERY || 1)) < dt * 1.01) { const ja = m.debug.jar(); const sd = (() => { const ab = ja.b.clone().sub(ja.a), t = clamp(rig.snout.clone().sub(ja.a).dot(ab) / ab.lengthSq(), 0, 1); return rig.snout.distanceTo(ja.a.clone().addScaledVector(ab, t)); })();
      console.log(time.toFixed(1), S.state, S.outK.toFixed(2), (() => { const h = m.debug.head(), hx = h.x - rig.snout.x, hz = h.z - rig.snout.z, hd = Math.hypot(hx, hz); return `head ${hd.toFixed(2)} face ${((rig.forward.x * hx + rig.forward.z * hz) / hd).toFixed(2)} hy ${(h.y - rig.snout.y).toFixed(2)}`; })(), m.debug.bait ? 'bait' : '-', pieces.filter((p) => !p.dead).map((p) => p.life.toFixed(1) + '@' + Math.hypot(p.pos.x - m.debug.crown().x, p.pos.z - m.debug.crown().z).toFixed(1)).join(';'), S.armour, 'sq', S.squeeze.toFixed(2), 'prog', (g ? g.progress : -1).toFixed(2), 'can', g && g.can, 'snout-axis', sd.toFixed(2), 'segs', segs, 'y', (rig.pos.y - world.height(rig.pos.x, rig.pos.z)).toFixed(2), 'dash', rig.dashT.toFixed(2), g ? (() => { const w = rig.wrap(g.x, g.y, g.z, g.room * 2 + 3.5); return `ang ${w.angle.toFixed(2)} k ${w.k}/${rig.joints.length - 1} minD ${w.minD.toFixed(2)} r ${rig.joints.map((J) => Math.hypot(J.x - g.x, J.z - g.z).toFixed(1)).join(',')} dy ${rig.joints.map((J) => (J.y - g.y).toFixed(1)).join(',')}`; })() : ''); }
  }
  if (S.done) won = true;
  if (process.env.LOG) for (const e of S.log) console.log(JSON.stringify(e));
  m.dispose();
  return { seed, script, segs0, won, dead, time: +time.toFixed(1), lost: segs0 - segs, bites: log.bites, sheds: log.sheds, hurts: S.hurts, bounces: S.bounces, by: { ...S.byKind }, firstHurt: firstHurt === null ? null : +firstHurt.toFixed(1), state: S.state, used: plan.refuges.filter((r) => r.used).length, refuges: plan.refuges.length };
}

const rows = process.env.LOG ? [] : [['ram', 10], ['ram', 16], ['coil', 10], ['coil', 13], ['coil', 16], ['bait', 7], ['bribe', 10]];
const out = [];
for (const [script, segs] of rows) { const r = seeds.map((s) => trial(s, script, segs)); out.push(r); if (each) for (const x of r) console.log(JSON.stringify(x)); }
console.log(`\n| fish | segments | won | time (s) | segments lost (bites; sheds) | hurts | rams that bounced | shells he used |\n|---|---|---|---|---|---|---|---|`);
const f = (a) => (a.length ? a.join(', ') : '');
for (const r of out) { const x = r[0]; console.log(`| ${x.script} | ${x.segs0} | ${r.filter((y) => y.won).length} of ${r.length}${r.some((y) => y.dead) ? ` (dead in ${r.filter((y) => y.dead).length})` : ''} | ${f(r.map((y) => y.time))} | ${f(r.map((y) => `${y.lost} (${y.bites}; ${y.sheds})`))} | ${f(r.map((y) => y.hurts))} | ${f(r.map((y) => y.bounces))} | ${f(r.map((y) => `${y.used}/${y.refuges}`))} |`); }
console.log(`\nworlds ${seeds.join(', ')}; ${SECS} s a try at most; MASON.hp ${MASON.hp}`);
if (process.env.LOG) { const r = trial(+process.env.LOG.split(':')[1] || 4242, process.env.LOG.split(':')[0], +process.env.LOG.split(':')[2] || 13); }
