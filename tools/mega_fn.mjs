// The Humboldt squid, the Tail-biters' mega grade (foes.js BITERS.mega: a pack with roles), measured in Node with no browser (tools/headless.mjs).
//   node tools/mega_fn.mjs layout [worlds]              where the bands' hunters are, against 708b114 (the commit before): the 4th band's three
//                                                         kitefin on the seats they had, the packs on the others; every other hunter where it was
//   node tools/mega_fn.mjs swims [worlds] [--ref <c>]    how hard the 4th and 5th bands are, by a scripted fish (as tools/young_fn.mjs does for the first)
// The swims: the band built as the game builds it, its hunters made and moved by foes.js's own createFoes / update, the fish by rig.js's OarfishRig on
// a model from oarfish.js, rebuilt one segment shorter after each bite as main.js does (MIN 4 ends the dive). What main.js does around them is copied
// in a few lines (game.safe 1.5 s after a bite; a dashing head cannot be bitten; the stamina of a sprint and a dash while something hunts; ctx.fear).
// Only Tail-biters' bites count here (kitefin and squid; `kind` 'biter'): the hooks are lifted away, and the anglers, drifters and leeches are taken out,
// so the table is the grades' and nothing else's. The fish starts at START segments, a length a fish has by the 4th band.
// Routes, at the plain swim (3.3 m/s), never coiling, eating or fighting, all visiting the same places before and after (the hunters' seats, which
// are the same seats: a pack sits at its first):
//   straight  from the start straight across the band (to the rift's edge, or in the 5th, 90 m on toward the palace), about half a minute
//   look      looking about: to each seat in turn, nearest first, and on to the next, until `limit`
//   stops     the same, holding still `hold` s at each seat
//   dash      the same as look, dashing on along its way whenever a squid goes into its tell, or any Tail-biter is within `near` m of the back two thirds, and the dash and the
//             stamina allow, holding the sprint `sprint` s
//   ram       the same as look, answering as the game teaches: a squid gone white (its tell) is turned on and dashed at head first, if it is not
//             behind; one behind, or a kitefin near the back, is dashed away from, as `dash`
import { pathToFileURL } from 'node:url';
import { load } from './headless.mjs';
const TRACE = !!process.env.TRACE;

export const SWIM = { hold: 4, stuck: 4, dash: { near: 3.5, sprint: 1.0 }, limit: 120, early: 60, dt: 1 / 30, start: 18 };
const STAMINA = { sprint: 5, regen: 3, pause: 0.7, dash: 0.3, cool: 0.55, linger: 1.5 }, MIN = 4;

export async function layout({ worlds = 40, ref = '708b114' } = {}) {
  const now = await load(), was = await load({ ref }), [Fn, Fw] = await Promise.all([now.mod('foes.js'), was.mod('foes.js')]); const bad = [], count = {};
  for (let seed = 1; seed <= worlds; seed++) for (const band of [0, 1, 2, 3, 4]) {
    const a = now.build(seed, band), b = was.build(seed, band), fa = Fn.createFoes(a.scene, a.world, { seed }, {}), fb = Fw.createFoes(b.scene, b.world, { seed }, {});
    // (the leeches the commit compared with had, in its order; the Leeches' job, leech2, added more after them from runs of their own: two on the 2nd band, swallowers on the 4th and 5th)
    const rest = (f) => JSON.stringify([f.hooks.map((h) => [h.x, h.z, h.y0, h.ph]), f.anglers.map((x) => [x.home.x, x.home.z, x.home.y, x.yaw, x.ph]), f.mines.map((m) => [m.home.x, m.home.y, m.home.z, m.ph]), f.leeches.slice(0, fb.leeches.length).map((l) => [l.home.x, l.home.y, l.home.z])]);
    if (rest(fa) !== rest(fb)) bad.push(`${seed}/${band + 1}: other hunters moved`);
    const seat = (x) => [+(x.seat ? x.seat[0] : x.home.x).toFixed(4), +(x.seat ? x.seat[1] : x.home.z).toFixed(4)].join();
    const kite = fa.biters.filter((x) => !x.pack), sq = fa.biters.filter((x) => x.pack), key = `${band + 1}:${kite.length}k${sq.length}s${fa.packs.length}p`; count[key] = (count[key] || 0) + 1;
    if (band < 3 && JSON.stringify(fa.biters.map((x) => [x.home.x, x.home.z, x.wig, x.actor.id])) !== JSON.stringify(fb.biters.map((x) => [x.home.x, x.home.z, x.wig, x.actor.id]))) bad.push(`${seed}/${band + 1}: biters moved`);
    if (band >= 3) { const old = fb.biters.map(seat), mine = fa.biters.map(seat); // every seat as it was, in the same order (squid first in the mix)
      const order = [...sq, ...kite].map(seat); if (JSON.stringify(order) !== JSON.stringify(old)) bad.push(`${seed}/${band + 1}: seats ${order.length} vs ${old.length}`); void mine; }
    fa.dispose(); fb.dispose(); a.world.dispose(); b.world.dispose();
  }
  return { worlds, count, bad };
}

export async function swims({ worlds = 40, first = 1, ref = null, bands = [3, 4], routes = ['straight', 'look', 'stops', 'dash', 'ram'] } = {}) {
  const game = await load({ ref }), THREE = game.THREE, [Foes, Rig, Fish] = await Promise.all(['foes.js', 'rig.js', 'oarfish.js'].map(game.mod));
  const rows = [];
  for (const band of bands) for (let seed = first; seed < first + worlds; seed++) for (const route of routes) rows.push(swim(seed, band, route));
  function swim(seed, band, route) {
    const { scene, world: w, wrap } = game.build(seed, band, {}), S = SWIM, dt = S.dt;
    const run = { segs: S.start, safe: 0, stamina: 1, hunted: 0, rest: 9, dashCool: 0, winded: false, state: 'play' };
    const rig = new Rig.OarfishRig(); let model = null;
    const build = (n) => { if (model) scene.remove(model.group); model = Fish.buildOarfish({ bones: n, merge: false, clip: false }); scene.add(model.group); rig.attach(model.group); };
    build(run.segs);
    const s0 = w.spawn, goal = w.goal || { x: s0.x, z: s0.z + 90 }, gx = wrap(goal.x - s0.x), gz = wrap(goal.z - s0.z), gl = Math.hypot(gx, gz) || 1, ux = gx / gl, uz = gz / gl;
    rig.reset(new THREE.Vector3(s0.x, w.height(s0.x, s0.z) + 3, s0.z), Math.atan2(ux, uz), 0);
    let bites = 0, lost = { squid: 0, kite: 0 }, died = null, t = 0, early = 0, firstBite = null; const log = [];
    const game2 = {
      safe: () => run.safe > 0 || run.state !== 'play',
      bite(n, joint, from, kind) {
        if (game2.safe()) return false;
        if (rig.dashT > 0 && Number.isInteger(joint) && joint <= Math.ceil(rig.spine.length / 3)) return false;
        if (kind !== 'biter') return true;
        const who = foes.biters.find((b) => b.pos === from); bites++; if (t <= S.early) early += Math.min(n, run.segs); firstBite ??= +t.toFixed(1); if (TRACE) log.push(`${t.toFixed(1)} BITE ${who?.pack ? 'squid' : 'kite'} ${n} joint ${joint}/${rig.joints.length - 1} state ${who?.state}`); lost[who && who.pack ? 'squid' : 'kite'] += Math.min(n, run.segs);
        if (run.segs - n < MIN) { run.state = 'dead'; died = +t.toFixed(1); run.segs = 0; return true; }
        run.segs -= n; run.safe = 1.5; build(run.segs); return true;
      },
      baited() {}, fed() {}, leech() {},
    };
    const foes = Foes.createFoes(scene, w, { seed }, game2);
    for (const h of foes.hooks) h.y0 += 500;
    for (const a of foes.anglers) a.alive = false; for (const m of foes.mines) m.alive = false; for (const l of foes.leeches) l.alive = false;
    const seats = foes.biters.map((b) => (b.seat ? { x: b.seat[0], z: b.seat[1] } : { x: b.home.x, z: b.home.z })).filter((p, i, a) => a.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < 4) === i);
    const pts = [];
    if (route === 'straight') { let k = 0; const far = w.rift ? gl : 90; while (k < far && !(w.rift && w.rift.in(s0.x + ux * k, s0.z + uz * k) > -1)) k += 0.5; pts.push({ x: s0.x + ux * k, z: s0.z + uz * k }); }
    else { let at = { x: s0.x, z: s0.z }; const left = [...seats]; while (left.length) { let bi = 0; left.forEach((p, i) => { if (Math.hypot(wrap(p.x - at.x), wrap(p.z - at.z)) < Math.hypot(wrap(left[bi].x - at.x), wrap(left[bi].z - at.z))) bi = i; }); at = left.splice(bi, 1)[0]; pts.push(at); }
      const loop = [...pts]; for (let r = 0; r < 4; r++) pts.push(...loop); } // round them again until the time is up
    const ctx = { joints: rig.joints, snout: rig.snout, focus: new THREE.Vector3(), time: 0, fear: 1.75, truce: null };
    let k = 0, best = Infinity, stuckT = 0, holdT = 0, sprintT = 0, dashes = 0, ramAt = null;
    while (t < S.limit && k < pts.length && run.state === 'play') {
      const p = pts[k], hx = wrap(p.x - rig.pos.x), hz = wrap(p.z - rig.pos.z), d = Math.hypot(hx, hz);
      let dir = { x: hx / (d || 1), y: 0, z: hz / (d || 1) };
      if (holdT > 0) { holdT -= dt; dir = null; if (holdT <= 0) { k++; best = Infinity; stuckT = 0; } }
      else if (d < 3) { if (route === 'stops') { holdT = S.hold; continue; } k++; best = Infinity; stuckT = 0; continue; }
      else if (d < best - 0.5) { best = d; stuckT = 0; } else if ((stuckT += dt) > S.stuck) { k++; best = Infinity; stuckT = 0; continue; }
      const J = rig.joints, N = J.length - 1; let dashNow = false;
      if (route === 'dash' && foes.biters.some((b) => b.alive && (b.state === 'tell' || J.slice(Math.ceil(N / 3)).some((q) => q.distanceTo(b.pos) < S.dash.near)))) { if (sprintT <= 0) dashNow = true; sprintT = Math.max(sprintT, S.dash.sprint); if (holdT > 0) { holdT = 0; k++; } }
      if (route === 'ram') { // the game's own answer: a squid gone white is turned on and dashed at, head first; else as `dash`
        const w8 = foes.biters.find((b) => b.alive && b.state === 'tell'), fw = rig.forward;
        if (w8) { const dx = wrap(w8.pos.x - rig.snout.x), dz = wrap(w8.pos.z - rig.snout.z), dl = Math.hypot(dx, dz) || 1; ramAt = w8; if ((dx * fw.x + dz * fw.z) / dl > -0.2) { dir = { x: dx / dl, y: 0, z: dz / dl }; if (sprintT <= 0) dashNow = true; sprintT = Math.max(sprintT, 0.6); } else { if (sprintT <= 0) dashNow = true; sprintT = Math.max(sprintT, S.dash.sprint); } }
        else if (ramAt && ramAt.alive && (ramAt.state === 'lunge' || ramAt.state === 'spent') && sprintT > 0) { const dx = wrap(ramAt.pos.x - rig.snout.x), dz = wrap(ramAt.pos.z - rig.snout.z), dl = Math.hypot(dx, dz) || 1; dir = { x: dx / dl, y: 0, z: dz / dl }; }
        else if (!w8 && foes.biters.some((b) => b.alive && !b.pack && J.slice(Math.ceil(N / 3)).some((q) => q.distanceTo(b.pos) < S.dash.near))) { if (sprintT <= 0) dashNow = true; sprintT = Math.max(sprintT, S.dash.sprint); }
      }
      const inp = { dir, amount: 1, vertical: dir ? Math.max(-1, Math.min(1, (w.height(rig.pos.x, rig.pos.z) + 3.2 - rig.pos.y) * 0.8)) : 0, sprint: sprintT > 0 && !!dir, gentle: false, coil: 0, tight: false, bite: false, dashNow, dash: false, winded: false };
      sprintT -= dt;
      const taxed = (run.hunted = foes.state.danger > 0 ? STAMINA.linger : Math.max(0, run.hunted - dt)) > 0;
      run.dashCool = Math.max(0, run.dashCool - dt); run.rest += dt;
      if (inp.dashNow && run.dashCool <= 0 && (!taxed || run.stamina >= STAMINA.dash - 1e-6)) { inp.dash = true; inp.dashScale = 1; run.dashCool = STAMINA.cool; dashes++; if (taxed) { run.stamina = Math.max(0, run.stamina - STAMINA.dash); run.rest = 0; } }
      if (inp.sprint) { if (run.winded) inp.winded = true; else if (taxed) { run.stamina -= dt / STAMINA.sprint; run.rest = 0; if (run.stamina <= 0) { run.stamina = 0; run.winded = true; inp.winded = true; } } }
      if (!taxed) run.stamina = Math.min(1, run.stamina + dt / 1.2); else if (run.rest > STAMINA.pause) run.stamina = Math.min(1, run.stamina + dt / STAMINA.regen);
      if (run.winded && run.stamina >= STAMINA.dash) run.winded = false;
      run.safe = Math.max(0, run.safe - dt);
      rig.update(dt, inp, w);
      t += dt;
      ctx.joints = rig.joints; ctx.focus.copy(rig.joints[0]); ctx.time = t; ctx.dash = rig.dashT > 0; ctx.coil = rig.coiling; ctx.fear = Math.max(0.6, Math.min(1.75, 0.45 * rig.length));
      if (rig.dashT > 0) for (const r of foes.ram(rig.snout, rig.forward || new THREE.Vector3())) r.rammed = true; // main.js rams with a dashing head
      if (TRACE) { for (const b of foes.biters) { if (b.state !== b._was) { if (b.pack && ['tell', 'lunge', 'flee', 'decoy', 'hold'].includes(b.state)) log.push(`${t.toFixed(1)} ${foes.biters.indexOf(b)} ${b._was}->${b.state} role ${b.pack.roles.get(b)} d ${b.pos.distanceTo(rig.snout).toFixed(1)}`); b._was = b.state; } } }
      foes.update(dt, ctx);
    }
    if (TRACE) console.log(log.join('\n'));
    const broke = foes.biters.filter((b) => !b.alive).length;
    const out = { seed, band, route, bites, early, firstBite, lost: S.start - run.segs, squid: lost.squid, kite: lost.kite, died, t: +t.toFixed(1), dashes, broke, hunters: foes.biters.length, rounds: foes.packs ? foes.packs.reduce((s, p) => s + p.rounds, 0) : 0 };
    foes.dispose(); w.dispose();
    return out;
  }
  return { rows, table: table(rows), name: game.name };
}

export function table(rows) {
  const keys = [...new Set(rows.map((r) => `${r.band}|${r.route}`))];
  return keys.map((k) => { const [band, route] = k.split('|'), R = rows.filter((r) => `${r.band}|${r.route}` === k), n = R.length, avg = (f) => +(R.reduce((a, r) => a + f(r), 0) / n).toFixed(2);
    return { band: +band + 1, route, worlds: n, bites: avg((r) => r.bites), lost: avg((r) => r.lost), bySquid: avg((r) => r.squid), byKitefin: avg((r) => r.kite), maxLost: Math.max(...R.map((r) => r.lost)), lost60: avg((r) => r.early), firstBite: (() => { const v = R.map((r) => r.firstBite ?? 999).sort((a, b) => a - b); return v[Math.floor(v.length / 2)]; })(), died: R.filter((r) => r.died !== null).length, untouched: R.filter((r) => r.bites === 0).length, broke: avg((r) => r.broke), rounds: avg((r) => r.rounds), dashes: avg((r) => r.dashes) }; });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2), opt = (f) => { const i = a.indexOf(f); return i < 0 ? null : a[i + 1]; }, n = +(a.find((x) => /^\d+$/.test(x)) || 40);
  if (a[0] === 'layout') console.log(JSON.stringify(await layout({ worlds: n })));
  else { const r = await swims({ worlds: n, ref: opt('--ref'), routes: (opt('--routes') || 'straight,look,stops,dash,ram').split(','), bands: (opt('--bands') || '3,4').split(',').map(Number) });
    if (a.includes('--json')) console.log(JSON.stringify(r)); else { console.log(r.name); for (const row of r.table) console.log(JSON.stringify(row)); } }
}
