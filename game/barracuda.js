// The barracuda: a hunter of the first band that goes for what glints (George's brief of 27-28 Nov, "Barracuda: the model, and a snatch bite where the
// coat sparkles"; and "Hidden coat patterns that make barracuda lose interest"). The model is `barracuda` in critters.js (its sources there), the component
// `barracuda` in npc.js; this file is what it does, where it hangs, and the carved slab that shows the coat it cannot see.
//
// The real great barracuda hangs almost still in open water, watching, and takes its prey in one very fast straight rush; it goes for a flash that looks like
// a fish's flank, which is why divers are told not to wear shiny things near one. So: one or two hang in open water of the first band, away from the start
// and the nursery's way (`layBarracuda`, below: ordinary placed things, `barracuda-seat-1`, `barracuda-seat-2` and `dazzle-slab`, from a run of numbers of
// their own, reading the world and changing nothing in it). Each turns to keep the fish in view, and grows interested by how much the fish's coat of discs
// shines (`shine`: each disc counted by its material's glint, as discs.js draws it, in copper discs' worth); a fish wearing few is left alone. When it is
// fully interested and the fish is in range and in its line it winds up where it can be seen (it stiffens, a glint runs down its flank, its piccolo runs up),
// then snatches straight at the part of the body where the discs are thickest: one segment, and the bite knocks discs loose as any bite does (discs.js
// DISCS.bite), to be grabbed back. It does not chase: after a strike it glides on and loses interest for a while (`cool`). Broken sight (anything solid
// between it and the fish), a fish that leaves its lane in the wind-up, or a fish wearing fewer discs, all get away; a ram in the wind-up stuns it. It
// cannot be eaten (a loop round it does nothing): it is the size of a Tail-biter's grown cousin and a hunter, not food, as the trumpetfish is not.
// The dazzle coat (discs.js `dazzle`, DAZZLE): worn, the coat does not read as a glint, so its interest falls away and it turns its back.
// Every number is in BARRACUDA; main.js makes it in enterFloor for the first band (`createBarracuda`) and steps it beside the hunters.
import * as THREE from 'three';
import { rng, clamp } from './geo.js';
import { make } from './npc.js';
import { BARRA, barraAt, dazzleSlab } from './critters.js';
import { MATERIALS, dazzleAt } from './discs.js';
import { layYoung } from './foes.js';
import { layStone, stoneBefore } from './bribe.js';
import { layGarden } from './garden.js';
import { shellSpots } from './shells.js';
import { mesher } from './kit.js';

export const BARRACUDA = {
  // ---- where they hang (layBarracuda): `seed` its own run of numbers (seed * 977 + this); one, or two in `two` of the worlds; `from`..`to` metres from
  // the start, inside the home water (`home` m of it either way: where the swarms are); clear by `nursery` m of the nursery's way and its lessons, by
  // `open` m of anything solid (open water), `young` m of the young Tail-biters' homes, `apart` m of each other; out of the rift (`rift` m), the keeper's
  // ground (`keeper`), the Mason's stone (`stone`), the garden (past its ground), the bloom and the quiet places (`room` past their ground); `high`
  // metres over the bed
  seats: { seed: 50021, two: 0.55, from: 34, to: 66, home: 66, nursery: 26, from0: 10, open: 6, young: 16, apart: 34, rift: 12, keeper: 34, stone: 18, garden: 14, room: 6, high: 3.4, tries: 1600 },
  // ---- the slab: on a column's foot in the ruins (world.discSpots, kind 'column'), `from`..`to` m from the start, clear of the nursery by `nursery`, out of
  // the rift by `rift`, `near` m or less from a seat if one is that near (else the nearest), at least `off` from it; it stands `out` m off the column, on
  // the side toward the start, facing it. seen: the head within this of it, with it in front (dot of the way it faces > `face`)
  // level: the ground levelled round its foot, m (bed.js: the dunes and drifts faded out there; seatSlab)
  slab: { level: 1.2, seed: 50023, from: 24, to: 70, nursery: 24, rift: 10, near: 40, off: 12, out: 1.55, clear: 0.9, seen: 7.5, face: -0.2, scale: 1 },
  // ---- how it reads the coat: `unit` the glint of a copper disc (discs.js MATERIALS); none under `none` copper discs' worth of shine, interest at full
  // speed from `sure` up, between them in proportion; `dazzle`: the shine of a coat worn in the dazzle style (none)
  shine: { unit: MATERIALS.copper.glint, none: 12, sure: 30, dazzle: 0 },
  // ---- watching: it sees the fish within `sight` m (its middle joint, from its eye; looked at every `look` s, and anything solid between breaks it);
  // its interest (0 to 1) grows at full shine in `build` s, and falls by `fade` a second when it cannot see or the shine is under `none` (`drop` a second
  // while the coat is dazzle); `notice`: the interest from which it is said to be watching (the card); it turns toward the fish at `turn` rad/s
  // eye: watching, it holds the fish this far off its nose (rad: one eye on it, side on, as a fish watches), and turns to face it only once its interest is
  // full and the fish within `range` + 2 m: side on is watching, nose on is about to strike
  sight: 26, look: 0.2, build: 3, fade: 0.25, drop: 0.7, notice: 0.35, turn: 1.1, eye: 0.75, wake: 20,
  // ---- the strike: with interest full, the fish's thickest part (the joint where most discs sit) within `range` m and within `line` rad of where it
  // faces: the wind-up, `windup` s (it stiffens, the glint runs down it once, its piccolo runs up), its lane locked at the start toward where that part will
  // be if the fish holds its course; then the rush at `speed` m/s along the lane, at most `long` m past the aim; it takes the aimed joint, or one either side,
  // within `reach` m of its jaw, and nothing else: `cost` segments (and the discs the bite knocks off, discs.js DISCS.bite), never below `keep` segments.
  // After it, it glides `glide` s slowing, and is not interested for `cool` s (and goes home at `back` m/s)
  range: 9, line: 0.35, windup: 0.9, speed: 15, long: 2.5, reach: 0.85, cost: 1, keep: 6, glide: 1.6, cool: 25, back: 1.6,
  // ---- a ram (a dashing head within `reach` m of its body) in the wind-up stuns it `stun` s, its interest gone, and cool `cool` s after
  ram: { reach: 1.35, stun: 3.5, cool: 15 },
  // ---- its look: drawn `size` times the model (critters.js BARRA); hovering, it sways `sway` m and fins in place
  size: BARRA.size, sway: 0.12,
};

// ================================================================ where (pure, as layYoung and layGarden: a tool can call it in Node, nothing moves)
// Returns { seats: [{ name, x, y, z, yaw }], slab: { name, x, y, z, yaw } | null, eased }, or null in a band that has none (all but the first).
export function layBarracuda(w, seed) {
  if (!w || w.index !== 0 || !w.rift || !w.spawn) return null;
  const S = BARRACUDA.seats, r = rng((((seed | 0) * 977) + S.seed) >>> 0), rr = (a, b) => a + (b - a) * r();
  const s0 = w.spawn, wrap = w.wrap, goalA = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z), d2 = (x, z, cx, cz) => Math.hypot(wrap(x - cx), wrap(z - cz));
  // the nursery's way and lessons, as foes.js layYoung measures them (world.js NURSE_TURN 1.6 off the line to the rift)
  const nA = goalA + 1.6, nux = Math.sin(nA), nuz = Math.cos(nA);
  const toWay = (x, z, from) => { const dx = wrap(x - s0.x), dz = wrap(z - s0.z), t = Math.max(from, Math.min(56, dx * nux + dz * nuz)); return Math.hypot(dx - nux * t, dz - nuz * t); };
  const lessons = [[12.5, 0], [18.5, 1.8], [24.5, -1.8], [31, 0], [31, 3.6], [38, 5.2], [38, -5.2], [46, 0], [53.5, 0]].map(([t, side]) => [s0.x + nux * t + nuz * side, s0.z + nuz * t - nux * side]);
  const young = layYoung(w, seed), kg = w.keeperGround, stone = layStone(w), before = stoneBefore(w), bloom = w.bloom, quiet = w.quiet;
  const garden = layGarden(w, seed, w.index, shellSpots(w, { seed, floor: w.index, count: w.hall ? 2 : 3 }));
  const clearOf = (x, z, way, rift) => toWay(x, z, S.from0) > way && lessons.every(([lx, lz]) => d2(x, z, lx, lz) > way) && w.rift.in(x, z) < -rift
    && (!kg || d2(x, z, kg.x, kg.z) > S.keeper) && (!stone || d2(x, z, stone.x, stone.z) > S.stone) && (!before || d2(x, z, before.x, before.z) > S.stone)
    && (!garden || d2(x, z, garden.x, garden.z) > garden.R + S.garden) && (!bloom || d2(x, z, bloom.x, bloom.z) > bloom.R + S.room)
    && (!quiet || quiet.places.every((p) => d2(x, z, p.x, p.z) > p.R + S.room));
  const seats = [], want = r() < S.two ? 2 : 1;
  for (let t = 0; t < S.tries && seats.length < want; t++) {
    const a = r() * Math.PI * 2, d = rr(S.from, S.to), x = s0.x + Math.sin(a) * d, z = s0.z + Math.cos(a) * d;
    if (Math.abs(wrap(x - s0.x)) > S.home || Math.abs(wrap(z - s0.z)) > S.home) continue;
    if (!clearOf(x, z, S.nursery, S.rift)) continue;
    if (!(w.solids || []).every((c) => d2(x, z, c.x, c.z) > c.r + S.open)) continue;
    if (!young.every(([yx, yz]) => d2(x, z, yx, yz) > S.young) || !seats.every((s) => d2(x, z, s.x, s.z) > S.apart)) continue;
    seats.push({ name: `barracuda-seat-${seats.length + 1}`, x, z, y: w.height(x, z) + S.high, yaw: Math.atan2(s0.x - x, s0.z - z) });
  }
  // the slab: a column's foot in the ruins, near a seat
  const L = BARRACUDA.slab, rs = rng((((seed | 0) * 977) + L.seed) >>> 0); let slab = null, best = Infinity;
  for (const sp of w.discSpots || []) {
    if (sp.k !== 'column') continue;
    const ds = d2(sp.x, sp.z, s0.x, s0.z); if (ds < L.from || ds > L.to) continue;
    const ax = wrap(s0.x - sp.x), az = wrap(s0.z - sp.z), al = Math.hypot(ax, az) || 1, x = sp.x + (ax / al) * L.out, z = sp.z + (az / al) * L.out; // off the column, toward the start
    if (!clearOf(x, z, L.nursery, L.rift)) continue;
    if (!(w.solids || []).every((c) => (Math.abs(wrap(c.x - sp.x)) < 0.05 && Math.abs(wrap(c.z - sp.z)) < 0.05) || d2(x, z, c.x, c.z) > c.r + L.clear)) continue;
    const near = seats.length ? Math.min(...seats.map((s) => d2(x, z, s.x, s.z))) : 0; if (seats.length && near < L.off) continue;
    const score = (near > L.near ? 1000 + near : near) + rs() * 4; // the nearest to a seat within `near`, a little shuffled by the slab's own numbers
    if (score < best) { best = score; slab = { name: 'dazzle-slab', x, z, y: w.height(x, z), yaw: Math.atan2(ax, az), column: [sp.x, sp.z] }; }
  }
  return { seats, slab };
}

// the arrangement the slab shows: n discs of the dazzle coat on a body of `segs`, as [t along the body 0..1, side (+1 the upper flank as carved), k]
export function slabPlan(n = 30, segs = 14) { const out = [], z = {}; for (let i = 0; i < n; i++) { dazzleAt(i, n, segs, z); out.push([z.u / segs, z.side, z.k]); } return out; }

// ================================================================ what it does
// hooks: { rig, playing(), safe(), quiet() (the nursery is on: it only watches), segs(), coat() (discs.js's coat array), style(), bite(n, joint, from),
//   say(id, text, while), windup(at) (its instrument's run), event(kind) (analytics: 'notice', 'windup', 'strike', 'miss', 'ram', 'ignore', 'slab'),
//   knows(), learn() (the slab seen: kept between dives), stone: [tones] }
// (bed.js) the slab stands on level ground: the dunes and drifts are faded out round its foot (world.level, once a band) and it is seated on the bed
// as it then lies. Nothing with the bed flat. The checks call it too (tools/bed_check.mjs).
export function seatSlab(world, slab) { if (!slab) return slab; if (world.level?.(slab.x, slab.z, BARRACUDA.slab.level) !== undefined) slab.y = world.height(slab.x, slab.z); return slab; }
export function createBarracuda(scene, world, hooks, { seed = 1, plan = null } = {}) {
  const P = plan || layBarracuda(world, seed), B = BARRACUDA, T = world.size, wrap = world.wrap, owned = [];
  if (!P) return null;
  seatSlab(world, P.slab);
  const V = new THREE.Vector3(), A = new THREE.Vector3(), Q = new THREE.Vector3(), H = new THREE.Vector3();
  const near = (p, f) => { p.x += T * Math.round((f.x - p.x) / T); p.z += T * Math.round((f.z - p.z) / T); };
  const fish = [];
  const add = (seat) => {
    const actor = make('barracuda'); actor.object.scale.multiplyScalar(B.size); scene.add(actor.object); owned.push(actor);
    const f = { seat, actor, pos: new THREE.Vector3(seat.x, seat.y, seat.z), home: new THREE.Vector3(seat.x, seat.y, seat.z), vel: new THREE.Vector3(), yaw: seat.yaw, pitch: 0,
      state: 'hang', t: 0, interest: 0, seen: false, lookT: Math.random() * B.look, cool: 0, lane: new THREE.Vector3(), aim: new THREE.Vector3(), target: -1, ran: 0, ph: Math.random() * 6,
      strikes: 0, misses: 0, rams: 0, windups: 0, ignored: 0, dazzled: false, shine: 0 };
    fish.push(f); return f; };
  for (const s of P.seats) add(s);
  // the slab
  let slab = null;
  if (P.slab) { const st = hooks.stone || ['#c3cfae', '#a5bd9a'], g = dazzleSlab({ stone: st[0], dark: st[st.length - 1], disc: MATERIALS.copper.face, ink: '#5f6b58', fish: '#e8ecd8' }, slabPlan(30, 14));
    const mat = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true }), mesh = new THREE.Mesh(g, mat);
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.position.set(P.slab.x, P.slab.y, P.slab.z); mesh.rotation.y = P.slab.yaw; mesh.scale.setScalar(B.slab.scale); mesh.name = 'dazzle-slab';
    scene.add(mesh); slab = { mesh, home: mesh.position.clone(), seen: false, plan: P.slab }; owned.push({ dispose() { scene.remove(mesh); g.dispose(); mat.dispose(); } }); }
  const state = { shine: 0, raw: 0, dazzle: false, thick: -1, watching: 0, noticed: false, t: 0 };
  // the coat read every few frames: its shine in copper discs' worth, and the joint where the discs are thickest
  const per = new Float32Array(64); let readT = 0;
  function readCoat(segs) {
    const coat = hooks.coat() || [], dz = hooks.style() === 'dazzle'; let s = 0; per.fill(0);
    for (let i = 0; i < coat.length; i++) { const d = coat[i], M = MATERIALS[d.kind]; s += (M ? M.glint : B.shine.unit) / B.shine.unit; if (d.seg < 64) per[d.seg]++; }
    let k = -1, most = 0; for (let i = 0; i < Math.min(64, segs); i++) { const n = per[i] + 0.5 * ((per[i - 1] || 0) + (per[i + 1] || 0)); if (n > most) { most = n; k = i; } }
    state.raw = s; state.dazzle = dz; state.shine = dz ? B.shine.dazzle : s; state.thick = k < 0 ? -1 : clamp(k + 1, 1, segs); // (segment k lies between joints k and k + 1)
  }
  // is anything solid between a and b? (the world's solids: columns, walls, rocks, coral heads; a standing thing counts up to its top)
  function blocked(a, b) {
    const dx = b.x - a.x, dz = b.z - a.z, L2 = dx * dx + dz * dz || 1e-6;
    for (const c of world.solids || []) {
      if (c.off) continue;
      let cx = c.x, cz = c.z; cx += T * Math.round((a.x - cx) / T); cz += T * Math.round((a.z - cz) / T);
      const t = clamp(((cx - a.x) * dx + (cz - a.z) * dz) / L2, 0, 1), px = a.x + dx * t - cx, pz = a.z + dz * t - cz, y = a.y + (b.y - a.y) * t;
      if (px * px + pz * pz > c.r * c.r) continue;
      if (c.top !== undefined) { if (y < c.top) return true; } else if (Math.abs(y - c.y) < c.r) return true;
    }
    return false;
  }
  const say = (f) => { if (state.noticed) return; state.noticed = true; hooks.event?.('notice');
    hooks.say('barracuda', 'A barracuda is watching your discs. Break its sight, or carry fewer.', () => fish.some((x) => x.interest >= B.notice && x.state !== 'cool' && !state.dazzle)); };
  function turnTo(f, tx, tz, ty, rate, dt) {
    const want = Math.atan2(tx - f.pos.x, tz - f.pos.z); let d = want - f.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); f.yaw += clamp(d, -rate * dt, rate * dt);
    const pw = Math.atan2(ty - f.pos.y, Math.hypot(tx - f.pos.x, tz - f.pos.z)); f.pitch += clamp(pw * 0.6 - f.pitch, -rate * dt, rate * dt); return Math.abs(d);
  }
  function update(dt) {
    if (!dt) return; state.t += dt;
    const rig = hooks.rig, J = rig.joints, N = J.length - 1, play = hooks.playing(), segs = hooks.segs();
    if ((readT -= dt) <= 0) { readT = 0.25; readCoat(segs); }
    const k = clamp((state.shine - B.shine.none) / (B.shine.sure - B.shine.none), 0, 1), awake = play && !hooks.quiet() && state.t >= B.wake;
    const mid = J[Math.floor(N / 2)];
    if (slab) { near(slab.mesh.position, J[0]); slab.mesh.position.y = slab.home.y;
      if (!slab.seen && play) { const dx = J[0].x - slab.mesh.position.x, dz = J[0].z - slab.mesh.position.z, d = Math.hypot(dx, dz);
        if (d < B.slab.seen && (dx * Math.sin(slab.plan.yaw) + dz * Math.cos(slab.plan.yaw)) / (d || 1) > B.slab.face) { slab.seen = true; hooks.learn?.(); hooks.event?.('slab'); } } }
    state.watching = 0;
    for (const f of fish) {
      near(f.home, J[0]); if (Math.abs(f.pos.x - f.home.x) > T / 2 || Math.abs(f.pos.z - f.home.z) > T / 2) { const ox = f.pos.x, oz = f.pos.z; near(f.pos, f.home); f.lane.x += f.pos.x - ox; f.aim.x += f.pos.x - ox; f.lane.z += f.pos.z - oz; f.aim.z += f.pos.z - oz; }
      f.t += dt; f.ph += dt;
      // what it sees: the fish's middle, within sight, nothing solid between (looked at every B.look s)
      const dMid = f.pos.distanceTo(mid);
      if ((f.lookT -= dt) <= 0) { f.lookT = B.look; f.seen = dMid < B.sight && !blocked(f.pos, mid); }
      const sees = f.seen && dMid < B.sight;
      if (f.state === 'hang' || f.state === 'watch') {
        // its interest: up by the shine while it sees the fish; down when it does not, or the coat does not shine (fast for the dazzle coat)
        const was = f.interest;
        if (awake && sees && k > 0 && !state.dazzle) f.interest = Math.min(1, f.interest + (k / B.build) * dt);
        else f.interest = Math.max(0, f.interest - (state.dazzle ? B.drop : B.fade) * dt);
        if (state.dazzle && was >= B.notice && f.interest < B.notice && f.state === 'watch') { f.ignored++; hooks.event?.('ignore'); f.dazzled = true; }
        if (!state.dazzle) f.dazzled = false;
        f.state = f.interest >= B.notice || (sees && dMid < B.sight * 0.7) ? 'watch' : 'hang';
        if (f.interest >= B.notice) { state.watching++; say(f); }
        // it hangs where it is, and turns to keep the fish in view (away from it while dazzled: it has lost interest)
        V.subVectors(f.home, f.pos); f.vel.multiplyScalar(Math.exp(-2 * dt)).addScaledVector(V, 0.6 * dt); if (f.vel.length() > B.back) f.vel.setLength(B.back);
        f.pos.addScaledVector(f.vel, dt);
        if (f.dazzled && sees) turnTo(f, 2 * f.pos.x - mid.x, 2 * f.pos.z - mid.z, f.pos.y, B.turn * 0.6, dt);
        else if (f.state === 'watch') { // one eye on the fish (side on: it is watching), until its interest is full and the fish in range: then it faces it
          const facing = f.interest >= 1 && dMid < B.range + 2, to = facing && state.thick > 0 ? J[Math.min(state.thick, N)] : mid, a = Math.atan2(to.x - f.pos.x, to.z - f.pos.z); let off = f.yaw - a; off = Math.atan2(Math.sin(off), Math.cos(off));
          const want = facing ? 0 : (off >= 0 ? 1 : -1) * B.eye, d = Math.hypot(to.x - f.pos.x, to.z - f.pos.z);
          turnTo(f, f.pos.x + Math.sin(a + want) * d, f.pos.z + Math.cos(a + want) * d, to.y, facing ? B.turn * 1.6 : B.turn, dt); }
        // the strike's moment: full interest, the thickest part in range and in its line
        if (awake && f.interest >= 1 && state.thick > 0 && !state.dazzle && segs - B.cost >= B.keep && !hooks.safe()) {
          const tj = J[Math.min(state.thick, N)], d = f.pos.distanceTo(tj), a = Math.atan2(tj.x - f.pos.x, tj.z - f.pos.z);
          let off = a - f.yaw; off = Math.abs(Math.atan2(Math.sin(off), Math.cos(off)));
          if (d < B.range && off < B.line && !blocked(f.pos, tj)) {
            // the lane: toward where that joint will be at the end of the wind-up and the rush, if the fish holds its course
            const lead = B.windup + d / B.speed; f.target = Math.min(state.thick, N);
            H.copy(rig.forward).multiplyScalar(rig.speed || 0); A.copy(tj).addScaledVector(H, lead); f.aim.copy(A); f.lane.subVectors(A, f.pos).normalize();
            f.state = 'windup'; f.t = 0; f.windups++; hooks.windup?.(f.pos); hooks.event?.('windup');
          }
        }
      } else if (f.state === 'windup') {
        // still and stiff, its lane locked; a ram stuns it
        turnTo(f, f.pos.x + f.lane.x, f.pos.z + f.lane.z, f.pos.y + f.lane.y, B.turn * 3, dt); f.vel.multiplyScalar(Math.exp(-6 * dt)); f.pos.addScaledVector(f.vel, dt);
        if (hooks.dashing?.() && rammed(f, rig.snout)) { f.state = 'stun'; f.t = 0; f.rams++; f.interest = 0; f.cool = B.ram.cool; hooks.event?.('ram'); hooks.rammed?.(f.pos); }
        else if (state.dazzle) { f.state = 'hang'; f.interest = Math.max(0, B.notice - 0.01); f.ignored++; f.dazzled = true; hooks.event?.('ignore'); }
        else if (f.t >= B.windup) { f.state = 'rush'; f.t = 0; f.ran = 0; f.runTo = f.pos.distanceTo(f.aim) + B.long; f.vel.copy(f.lane).multiplyScalar(B.speed); f.hit = false; }
      } else if (f.state === 'rush') {
        const step = B.speed * dt; f.pos.addScaledVector(f.lane, step); f.ran += step;
        // its jaw: the front of the model, along the lane
        Q.copy(f.pos).addScaledVector(f.lane, BARRA.body[0][0] * B.size);
        if (!f.hit) for (let j = Math.max(1, f.target - 1); j <= Math.min(N, f.target + 1); j++) if (Q.distanceTo(J[j]) < B.reach) { f.hit = true; if (hooks.bite(B.cost, j, f.pos)) { f.strikes++; hooks.event?.('strike'); } break; }
        if (f.hit || f.ran >= f.runTo) { if (!f.hit) { f.misses++; hooks.event?.('miss'); } f.state = 'glide'; f.t = 0; f.interest = 0; f.cool = B.cool; }
      } else if (f.state === 'glide') {
        f.vel.multiplyScalar(Math.exp(-2.2 * dt)); f.pos.addScaledVector(f.vel, dt); if (f.t > B.glide) f.state = 'cool';
      } else if (f.state === 'stun') {
        f.vel.multiplyScalar(Math.exp(-3 * dt)); f.pos.addScaledVector(f.vel, dt); f.pos.y -= 0.25 * dt; if (f.t > B.ram.stun) f.state = 'cool';
      } else if (f.state === 'cool') {
        // it goes home slowly and takes no interest until its cool is over
        f.cool -= dt; V.subVectors(f.home, f.pos); const d = V.length();
        if (d > 0.3) { V.multiplyScalar(Math.min(B.back, d) / d); f.vel.lerp(V, 1 - Math.exp(-1.5 * dt)); f.pos.addScaledVector(f.vel, dt); turnTo(f, f.home.x, f.home.z, f.home.y, B.turn, dt); }
        if (f.cool <= 0) { f.state = 'hang'; f.interest = 0; }
      }
      // keep off the bed
      const bed = world.height(f.pos.x, f.pos.z) + 0.8; if (f.pos.y < bed) f.pos.y = bed;
      draw(f, dt);
    }
  }
  const ALONG = [0.8, 0, -0.8];
  function rammed(f, snout) { // the snout within reach of its body: its head, middle or tail
    const fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), L = BARRA.length * B.size * 0.5;
    for (const s of ALONG) { A.set(f.pos.x + fx * L * s, f.pos.y, f.pos.z + fz * L * s); if (A.distanceTo(snout) < B.ram.reach) return true; }
    return false;
  }
  // how it is drawn: where it is, which way it faces, and its mood (the component: npc.js 'barracuda')
  const MOOD = { state: 'hang', k: 0, speed: 0 };
  function draw(f, dt) {
    const a = f.actor, o = a.object, sway = f.state === 'hang' || f.state === 'watch' ? B.sway * Math.sin(f.ph * 0.7) : 0;
    o.position.set(f.pos.x, f.pos.y + sway * 0.3, f.pos.z); o.rotation.set(-f.pitch, f.yaw, f.state === 'stun' ? 0.5 * Math.sin(f.ph * 9) : 0, 'YXZ');
    const speed = f.state === 'rush' ? B.speed : f.vel.length();
    MOOD.state = f.state; MOOD.k = f.state === 'windup' ? f.t / B.windup : f.state === 'watch' ? f.interest : 0; MOOD.speed = speed; a.mood?.(dt, MOOD); // (one object, kept: nothing made a frame)
  }
  // for the music (main.js castNear): its piccolo, louder the nearer, full while it watches or winds up
  function cast(most, nearBy) { for (const f of fish) { const v = nearBy(f.pos, 24); if (v > 0) most('barracuda', v * (f.state === 'windup' || f.state === 'rush' ? 1 : f.state === 'watch' ? 0.6 + 0.4 * f.interest : 0.55), f.pos); } }
  function dispose() { for (const o of owned) { if (o.object) scene.remove(o.object); o.dispose(); } fish.length = 0; }
  return { update, cast, dispose, fish, slab, plan: P, state, world, readCoat };
}
