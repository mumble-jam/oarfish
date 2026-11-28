// How hard the first band's young Tail-biters make it, measured in Node with no browser (tools/headless.mjs), so it can be run in many worlds
// and against an older commit: the band built as the game builds it, its hunters made and moved by foes.js's own createFoes / update, and the fish
// moved by rig.js's own OarfishRig on a model from oarfish.js's buildOarfish, rebuilt one segment shorter after each bite, as main.js does.
// What main.js does around them is copied here in a few lines (main.js builds the page and cannot be loaded in Node): `game.safe` (1.5 s after a
// bite), a bite taking its segments off the tail (and ending the dive under MIN_SEGS 4), a dashing head that cannot be bitten, the stamina of a
// sprint and a dash while something hunts (STAMINA), `ctx.fear` from the body's length. Nothing else in the band can hurt it here: the hooks are
// lifted out of the way, and the bloom's nettles, the box jelly and the Keeper are not run (the Keeper's ground is swum through as open water).
// tools/young_swim.mjs does the same swims in the dive itself, in the browser (slow: about a minute and a half a swim); the two agree on what
// both have run.
//   node tools/young_fn.mjs [worlds] [--ref <commit>] [--first N] [--routes straight,tour,stops] [--json]
// Routes, all at the plain swim (3.3 m/s), never coiling, eating or fighting:
//   straight   from the start along the line to the rift, to its edge (about 90 m, under half a minute)
//   tour       the way a player looks about: across the way and back, side to side `wide` m either way of the line, a leg `step` m further each
//              time, to the rift's edge (about three minutes); a leg that would cross the bloom water is taken short of it
//   stops      the tour, holding still `hold` s at the end of each leg (as long as wrapping a swarm or a stop at the market takes)
// Reactions: plain (does nothing about them) and dash (whenever a young one is within `near` m of its tail it dashes, when the dash's own
// cooldown and the stamina allow, and holds the sprint `sprint` s).
import { pathToFileURL } from 'node:url';
import { load } from './headless.mjs';

export const SWIM = { tour: { wide: 32, step: 9 }, hold: 4, stuck: 4, dash: { near: 4, sprint: 1.0 }, limit: 300, early: 120, dt: 1 / 60 };
const STAMINA = { sprint: 5, regen: 3, pause: 0.7, dash: 0.3, cool: 0.55, linger: 1.5 }, START = 10, MIN = 4; // main.js's

export async function youngSwims({ worlds = 20, first = 1, ref = null, routes = ['straight', 'tour', 'stops'], reacts = ['plain', 'dash'] } = {}) {
  const game = await load({ ref }), THREE = game.THREE, [Foes, Rig, Fish] = await Promise.all(['foes.js', 'rig.js', 'oarfish.js'].map(game.mod)), { SPEED } = Rig;
  const rows = [];
  for (let seed = first; seed < first + worlds; seed++) for (const route of routes) for (const react of reacts) rows.push(swim(seed, route, react));
  function swim(seed, route, react) {
    const { scene, world: w, wrap } = game.build(seed, 0, {}), S = SWIM, dt = S.dt;
    const run = { segs: START, safe: 0, stamina: 1, hunted: 0, rest: 9, dashCool: 0, winded: false, state: 'play' };
    const rig = new Rig.OarfishRig(); let model = null;
    const build = (n) => { if (model) scene.remove(model.group); model = Fish.buildOarfish({ bones: n, merge: false, clip: false }); scene.add(model.group); rig.attach(model.group); };
    build(run.segs);
    const s0 = w.spawn, gx = wrap(w.goal.x - s0.x), gz = wrap(w.goal.z - s0.z), gl = Math.hypot(gx, gz), ux = gx / gl, uz = gz / gl, vx = uz, vz = -ux;
    rig.reset(new THREE.Vector3(s0.x, w.height(s0.x, s0.z) + 3, s0.z), Math.atan2(ux, uz), 0);
    const others = []; let bites = 0, early = { bites: 0, segs: START }, died = null, firstBite = null; const times = [];
    const game2 = {
      safe: () => run.safe > 0 || run.state !== 'play',
      bite(n, joint, from, kind) {
        if (game2.safe()) return false;
        if (kind !== 'biter') others.push(`${kind}:${n}@${t.toFixed(1)}`);
        if (rig.dashT > 0 && Number.isInteger(joint) && joint <= Math.ceil(rig.spine.length / 3)) return false;
        if (kind !== 'biter') return true;
        bites++; times.push(+t.toFixed(1)); firstBite ??= +t.toFixed(1); if (t <= S.early) early.bites++;
        if (run.segs - n < MIN) { run.state = 'dead'; died = +t.toFixed(1); return true; }
        run.segs -= n; run.safe = 1.5; build(run.segs); return true;
      },
      baited() {}, fed() {}, leech() {},
    };
    const foes = Foes.createFoes(scene, w, { seed }, game2);
    for (const h of foes.hooks) h.y0 += 500; // (its place is worked out from y0 each step)
    const young = foes.biters.filter((b) => b.grade && b.grade.lay);
    const edge = (() => { let k = 0; while (k < gl && w.rift.in(s0.x + ux * k, s0.z + uz * k) < -1) k += 0.5; return k; })();
    const pts = [];
    if (route === 'straight') pts.push([edge, 0]);
    else { let k = 0, side = 1; while (k < edge - 12) { k = Math.min(edge - 12, k + S.tour.step); pts.push([k, side * S.tour.wide]); side = -side; } pts.push([edge, 0]); }
    const bl = w.bloom, P = pts.map(([k, a]) => { let x = s0.x + ux * k + vx * a, z = s0.z + uz * k + vz * a;
      if (bl) { const dx = wrap(x - bl.x), dz = wrap(z - bl.z), d = Math.hypot(dx, dz), need = bl.R + 6; if (d < need) { x = bl.x + (dx / (d || 1)) * need; z = bl.z + (dz / (d || 1)) * need; } }
      return { x, z }; });
    const ctx = { joints: rig.joints, snout: rig.snout, focus: new THREE.Vector3(), time: 0, fear: 1.75, truce: null };
    let t = 0, k = 0, best = Infinity, stuckT = 0, holdT = 0, sprintT = 0, dashes = 0, reached = null;
    while (t < S.limit && k < P.length && run.state === 'play') {
      const p = P[k], hx = wrap(p.x - rig.pos.x), hz = wrap(p.z - rig.pos.z), d = Math.hypot(hx, hz);
      let dir = { x: hx / (d || 1), y: 0, z: hz / (d || 1) };
      if (holdT > 0) { holdT -= dt; dir = null; if (holdT <= 0) { k++; best = Infinity; stuckT = 0; } }
      else if (d < 2.5 || (k === P.length - 1 && w.rift.in(rig.pos.x, rig.pos.z) > -2)) { if (route === 'stops' && k < P.length - 1) { holdT = S.hold; continue; } k++; best = Infinity; stuckT = 0; if (k === P.length) reached = +t.toFixed(1); continue; }
      else if (d < best - 0.5) { best = d; stuckT = 0; } else if ((stuckT += dt) > S.stuck) { k++; best = Infinity; stuckT = 0; continue; }
      const J = rig.joints, tail = J[J.length - 1];
      let dashNow = false;
      if (react === 'dash' && young.some((b) => b.alive && b.pos.distanceTo(tail) < S.dash.near)) { if (sprintT <= 0) dashNow = true; sprintT = Math.max(sprintT, S.dash.sprint); if (holdT > 0) { holdT = 0; k++; best = Infinity; } }
      if (sprintT > 0 && !dir) { const q = P[Math.min(k, P.length - 1)], qx = wrap(q.x - rig.pos.x), qz = wrap(q.z - rig.pos.z), ql = Math.hypot(qx, qz) || 1; dir = { x: qx / ql, y: 0, z: qz / ql }; }
      const inp = { dir, amount: 1, vertical: dir ? Math.max(-1, Math.min(1, (w.height(rig.pos.x, rig.pos.z) + 3.2 - rig.pos.y) * 0.8)) : 0, sprint: sprintT > 0, gentle: false, coil: 0, tight: false, bite: false, dashNow, dash: false, winded: false };
      sprintT -= dt;
      // main.js's effort(): stamina while something hunts
      const taxed = (run.hunted = foes.state.danger > 0 ? STAMINA.linger : Math.max(0, run.hunted - dt)) > 0;
      run.dashCool = Math.max(0, run.dashCool - dt); run.rest += dt;
      if (inp.dashNow && run.dashCool <= 0 && (!taxed || run.stamina >= STAMINA.dash - 1e-6)) { inp.dash = true; inp.dashScale = 1; run.dashCool = STAMINA.cool; dashes++; if (taxed) { run.stamina = Math.max(0, run.stamina - STAMINA.dash); run.rest = 0; } }
      if (inp.sprint && inp.dir) { if (run.winded) inp.winded = true; else if (taxed) { run.stamina -= dt / STAMINA.sprint; run.rest = 0; if (run.stamina <= 0) { run.stamina = 0; run.winded = true; inp.winded = true; } } }
      if (!taxed) run.stamina = Math.min(1, run.stamina + dt / 1.2); else if (run.rest > STAMINA.pause) run.stamina = Math.min(1, run.stamina + dt / STAMINA.regen);
      if (run.winded && run.stamina >= STAMINA.dash) run.winded = false;
      run.safe = Math.max(0, run.safe - dt);
      rig.update(dt, inp, w);
      t += dt;
      ctx.joints = rig.joints; ctx.focus.copy(rig.joints[0]); ctx.time = t; ctx.dash = rig.dashT > 0; ctx.coil = rig.coiling; ctx.fear = Math.max(0.6, Math.min(1.75, 0.45 * rig.length));
      foes.update(dt, ctx);
      if (t <= S.early) early.segs = run.state === 'play' ? run.segs : 0;
    }
    const out = { seed, route, react, bites, lost: START - (run.state === 'play' ? run.segs : 0), early: { bites: early.bites, lost: START - early.segs }, end: run.state === 'play' ? run.segs : 0, died, reached, t: +t.toFixed(1), firstBite, times, dashes, young: young.length, others };
    foes.dispose(); w.dispose();
    return out;
  }
  return { rows, table: table(rows, routes, reacts), name: game.name, grade: (({ hunt, wake, bite, chase, rest }) => ({ hunt, wake, bite, chase, rest }))(Foes.BITERS.young), swim: SPEED.swim };
}

export function table(rows, routes, reacts) {
  return routes.flatMap((route) => reacts.map((react) => { const R = rows.filter((r) => r.route === route && r.react === react), n = R.length, avg = (f) => +(R.reduce((a, r) => a + f(r), 0) / n).toFixed(2);
    const med = (f) => { const v = R.map(f).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; };
    return { route, react, worlds: n, bites2min: avg((r) => r.early.bites), lost2min: avg((r) => r.early.lost), bites: avg((r) => r.bites), lost: avg((r) => r.lost), medianLost: med((r) => r.lost), maxLost: Math.max(...R.map((r) => r.lost)),
      atMin: R.filter((r) => r.end === MIN).length, died: R.filter((r) => r.died !== null).length, untouched: R.filter((r) => r.bites === 0).length, time: avg((r) => r.t), dashes: avg((r) => r.dashes) }; }));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (f) => { const i = a.indexOf(f); return i < 0 ? null : a[i + 1]; };
  const r = await youngSwims({ worlds: +(a.find((x) => /^\d+$/.test(x)) || 20), first: +(opt('--first') || 1), ref: opt('--ref'), routes: (opt('--routes') || 'straight,tour,stops').split(',') });
  if (a.includes('--json')) console.log(JSON.stringify(r));
  else { console.log(`${r.name}: young ${JSON.stringify(r.grade)}, swim ${r.swim}`); for (const row of r.table) console.log(JSON.stringify(row)); }
}
