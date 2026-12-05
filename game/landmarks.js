// The monuments as landmarks: one in each of three bands, placed by a rule that draws no number, solid, and drawn with the band's stone.
// The models are the owner's, from the artifact "Sunken Monuments" (29 Nov): colossus.js (the coiled ancestor) and monuments.js (the spiral
// colonnade, the domed temple and its shaft of light). This file says where each stands, what of it is solid and how it is drawn in the game.
//
//   the 1st band (The sunlight zone): the domed temple, its break turned to the sun, its shaft of light through it switched off (LANDMARKS.shaft.on)
//   the 2nd band (The edge of light): the coiled ancestor, the gap in its coil turned to the start
//   the 4th band (Deep twilight):     the spiral colonnade, its mouth turned to the start, a shell of the band's at its heart
//
// WHERE (`layLandmark`, pure: no number drawn, so nothing else in the band moves to make room). world.js calls it once the band's ruins, puzzles,
// fragments, cleaning station, mural, swarms, the bloom and the quiet side are laid, and before the natural dressing is scattered (which is then kept
// off its ground, as off the bloom's). Every spot of a grid over the band is tried, the landmark turned by its own rule (above) at each; its ground is
// a few circles (`ground`, in its own frame) and each must keep clear of: the start, the straight way from the start to the rift, the rift, the
// keeper's ground (the Mason's on the 1st band; the Shearer's and the Warden's round the rift's middle), what the band's places claim (puzzles,
// fragments, the station, the mural, swarm pens and the ruins), the swarms' homes, the shells, the cleaning station's water, and on the 1st band the
// bloom, the quiet side's places (the sand flat and its market, the reef head, the kelp forest, the line of columns), the nursery's way and the home
// water's edge (past it lies the octopus's garden: its rule there is fixed; the temple, grown in Dec, reaches 16 m into the home water, and further,
// and over the garden's spots, only by its own steps of `ease`: see `temple`). Of the spots that keep clear, the nearest to the start (a little more for a sloping bed) wins.
// Where none keeps clear, the ruins give way first, a step at a time (`ease`): their claimed ground counts for less, and what of them stands under the
// landmark is left out (made, then dropped, as on the Keeper's ground); then the swarms' and shells' margins, then the start's and the way's. Laid
// after the world, the octopus's garden and the currents keep clear of its ground (it is claimed in `sites`, tagged 'landmark'), and the hunters'
// homes are moved off it from a run of numbers of their own (foes.js), as off the garden and the basin. `layLandmark` returns where it stands and
// which step of `ease` it took (world.landmark).
//
// SOLID: the game's solids (world.solids, upright cylinders and balls, as every column and lintel) for what stands and lies; and for the temple, whose
// ring wall, dome and seats are not columns, a few shapes of its own that world.pushOut also holds the fish out of (`shapes`).

import * as THREE from 'three';
import { mesher, dim } from './kit.js';
import { register } from './npc.js';
import { colossusGeometry, COLOSSUS } from './colossus.js';
import { spiralPlan, spiralColonnade, domedTemple, templeShaft, SPIRAL, TEMPLE, monumentColumn } from './monuments.js';
import { drain } from './steps.js';

const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const grey = (k) => dim('#ffffff', k);

// the temple's numbers at `s` times the plan and `t` times the height the game first built it at (columns 5.5 m, the drum 1.0, the break low on the
// dome; see `temple` below). Grown: the plan (the podium, the ring of columns, the dome's span, the seats, the dais) and the height (the columns, the
// dome's rise, by its squash). Not grown with it, as they would look clumsy: the steps (0.6 m each), the columns' thickness (1.0 m), the band and the
// drum (2.4 and 1.8 m), the dome's shell (0.9 m) and the seats' heights (1.5 times); the things on the floor are spread `k` times as far and grown by
// its root (monuments.js). The column under the break has fallen (`missing` 0) and the break comes down through the drum and the band to the floor
// (`bay`): the dome's foot now stands 15 to 17 m up, over the fish's ceiling (14.4 m), so the bay is the way in through the break, at any height.
function templeK(s, t = s) {
  const T = TEMPLE, h = (v) => +(v * s).toFixed(2), up = (v) => +(v * t).toFixed(2);
  return { ...T, podium: T.podium.map(([r]) => [h(r), 0.6]), ring: h(T.ring), colH: up(5.5), colR: 1.0, missing: [0, 4, 11], band: 2.4, drum: 1.8,
    dome: { ...T.dome, r: h(T.dome.r), squash: +(T.dome.squash * t / s).toFixed(3), thick: 0.9, seg: 44, rows: 13 }, hole: { az: 0, el: 0.3, size: 0.62 }, oculus: h(T.oculus),
    tiers: T.tiers.map(([a, b, y]) => [h(a), h(b), +(y * 1.5).toFixed(2)]), dais: [h(T.dais[0]), 0.9], footing: 5.5, k: s, bandW: 1.2, bay: 0.3, size: [s, t], drums: [2.4, 2.2] };
}
export const LANDMARKS = {
  of: ['temple', 'ancestor', null, 'colonnade', null], // which band has which (FLOORS' order)
  // the models with the game's numbers: footing, how far the lowest step reaches into the bed (so a slope never shows under it); the temple was first
  // built lower than the artifact's (columns 9 -> 5.5 m, drum 2.2 -> 1.0 m) and its break lower on the dome (0.82 -> 0.3 rad up), because the fish swims
  // no higher than 14 m (world.ceiling 15.5, rig.js keeps 1.5 under it): as built, the break stood 21 m up and no fish could have used it (now grown:
  // `temple`, below)
  ancestor: { K: { ...COLOSSUS, footing: 2 }, relief: 1.6, sink: 0.35, start: 20, behind: true, spread: 6,
    // The dome (the owner, 4 Dec: 'The ceiling stops the fish from reaching the coiled colossus with its columns, which George wants to see up close.
    // Raise the ceiling only around it, as a local dome up to its top. The general ceiling stays. Maybe hide something at the top, such as a shell.'):
    // over him the fish's ceiling (world.ceilingAt) rises to `over` m above the top of the model (the tips of the crest's rays), flat out to `flat` m
    // from the tower's middle (the coil reaches 10.5 m above 12 m up, the model 11.9 m at its widest: room for a long fish to swim round it), and
    // eases back down to the band's ceiling over `ease` m. Every creature keeps its own ceiling (world.ceiling): only the fish goes up there.
    // top: the shell hidden on top of his head (a named spot, 'colossus-top'), `lift` m over the top of his head.
    dome: { over: 1.5, flat: 17, ease: 20 }, top: { name: 'colossus-top', lift: 0.6 } }, // start: its ground keeps this far from the start; behind: it stands no nearer the rift than the start does (the 2nd band's currents run from the start's side down to the rift, and its rides and zones want that water: currents.js)
  colonnade: { K: SPIRAL, relief: 9, sink: 0.25 },
  // The temple grown (the owner, 4 Dec: 'make the temple on the 1st lvl like twice as big: currently it's blocking camera most time you're in it'):
  // twice as tall and 1.8 times as wide (ring of columns 22.7 m, the clear water inside them 21 m across from the middle, under the band 11 m, the
  // dome's inside about 35 m over the floor at its middle), so the cameras fit inside (the plate camera stands about 18 m back from the fish and 11 up,
  // the adventure camera 14 back and 5 up), and main.js keeps the camera inside with the fish (`roomPull`). Twice as wide did not fit the 1st band: its
  // outer ring is 60 m across, its corner holds the rift, and in 8 of 200 worlds nothing would stand clear (stonework of 3 worlds left out, the quiet
  // side's or the bloom's ground under it in 4); 1.8 fits all 200. dome (the rule that kept the dome's foot under the fish's ceiling): gone with the
  // bay. relief and sink: it is wider, so the bed under it rolls more. ease: its own steps, as it is too big for every world's outer ring: first clear of
  // every spot the octopus's garden could take (`garden`), then a little into the home water (`home`, from its edge at 72 m: 56, then 50), then not
  // minding the garden's spots (the garden, laid after, keeps clear of its ground by its own rule: it moved in 28 of 201 worlds, always found), then
  // deeper into the home water and closer to the quiet side, and the band's own steps last. Measured (tools/landmarks_fn.mjs 200 --bands 0): every world
  // at step 5 or less, no stonework left out, the same with and without the nursery.
  temple: { K: templeK(1.8, 2), relief: 4, sink: 2,
    ease: [{ garden: true }, { garden: true, home: 50 }, { garden: false }, { garden: false, home: 50 }, { garden: false, home: 46, quiet: 2.5 }, { garden: false, home: 42, quiet: 2 }, { garden: false, home: 40, quiet: 2, ruin: 0.55 },
      { garden: false, home: 40, quiet: 2, ruin: 0.3, swarm: 2.5, shell: 2.5 }, { garden: false, home: 36, quiet: 2, ruin: 0, swarm: 2.5, shell: 2.5, way: 7, start: 11, station: 17 }] },
  garden: { rel: [[0.45, 1.1], [2.1, 3.14], [-3.14, -0.45]], dist: [72, 100], R: 5.4, room: 2, pad: 3 }, // the first band's garden's rule (garden.js OCTOGARDEN: rel, dist, R, room), kept clear of
  sun: [9, 7], // where the sun stands over the fish, across the bed (main.js SUN_OFFSET's x and z): the temple's break is turned to it
  grid: 3, cell: 2, // spots tried every `grid` metres; the ground's clearance read off a field of `cell` metres
  slope: 6, // metres of nearness to the start a metre of the bed's rise and fall under the landmark is worth
  keep: { start: 14, way: 9, rift: 8, keeper: [30, 26], tagged: 2, ruin: 1, ruinPad: 1, swarm: 4, shell: 4, station: 20, bloom: 8, quiet: 4, nurse: 10, edge: 67, home: 56 }, // (home: 72, the home water's edge, until the temple grew)
  ease: [{}, { ruin: 0.55 }, { ruin: 0.3, swarm: 2.5, shell: 2.5 }, { ruin: 0, swarm: 2.5, shell: 2.5, way: 7, start: 11, station: 17 }],
  // the light through the temple's break (templeShaft): drawn additively without writing depth, as the bloom's shafts; its glow fades in from `far`
  // to `near` metres (the camera from the temple's middle) and out as the camera comes within `inside` metres of the shaft itself
  // on: SWITCHED OFF (the owner, 1 Dec: he does not like it). Nothing of it is made or drawn; the break in the dome is as it was (the hole, the way in).
  // Everything below is kept so that it can come back, softer: set `on` true
  shaft: { on: false, glow: 0.18, far: 56, near: 34, inside: [1.5, 7], colour: '#fff3cf' },
  // hunters' homes keep this far past its ground (foes.js), and the shell moved to the colonnade's heart lies this far from its middle
  homes: { young: 8, grown: 8, mega: 14, leech: 6, swallower: 6, angler: 6, hook: 4, drifter: 6 },
  heartShell: 1.9,
  seed: 91331, // the run of numbers the hunters' homes are moved from (foes.js): seed * 977 + this + band * 7919
};

// ---------------------------------------------------------------- the models, built once and kept
const MODELS = {};
export function model(kind) {
  if (MODELS[kind]) return MODELS[kind];
  const L = LANDMARKS[kind], K = L.K;
  let out;
  if (kind === 'ancestor') {
    const geo = colossusGeometry(K), g = geo.userData.gap, f = geo.userData.fallen;
    // its ground: the plinth and tower; the pieces that fell, each a circle round its length; and the way through the gap, out to 10 m either side
    const ground = [[0, 0, K.plinth[0].r + 0.5]];
    for (const p of f) ground.push([p.x, p.z, p.len / 2 + p.h + 0.8]);
    for (const d of [-5, 0, 5]) ground.push([g.x + g.tx * d, g.z + g.tz * d, 2.4]); // (the gap and the way through it either side: no current runs there)
    for (const k of [0.3, 0.55, 0.8]) ground.push([g.nx * 7 * k + g.nx * 3, g.nz * 7 * k + g.nz * 3, 3]); // (the rubble out under the gap)
    out = { geo, ground, face: Math.atan2(g.nx, g.nz), gap: g, height: 21 };
  } else if (kind === 'colonnade') {
    const plan = spiralPlan(K), ground = [];
    for (const st of plan.stations) { const m = plan.mid(st); const c = lerp(K.radius[0], K.radius[1], st); ground.push([m.x, m.z, m.half + c + 0.9]); }
    for (const d of plan.drums) ground.push([d.x, d.z, d.len / 2 + d.r + 0.6]);
    ground.push([0, 0, 3.4]);
    const m0 = plan.mid(0), m1 = plan.mid(0.01), ex = m1.x - m0.x, ez = m1.z - m0.z, el = Math.hypot(ex, ez);
    const entry = { x: m0.x, z: m0.z, dx: ex / el, dz: ez / el }; // the mouth, and the way into it
    ground.push([entry.x - entry.dx * 5, entry.z - entry.dz * 5, 3]); // (the water before the mouth)
    out = { plan, ground, entry, height: K.height[1] + 1.4 };
  } else {
    const geo = domedTemple(K), ground = [[0, 0, K.podium[0][0] + 0.5]];
    const dr = K.drums || [3, 1.6], dEnd = K.ring + dr[0] + dr[1] * 2 + 1; // (the fallen drums lie from dr[0] to dr[0] + 2 dr[1] past the ring)
    for (const i of K.missing) { const a = (i / K.columns) * TAU; if (dEnd + 1 <= ground[0][2]) continue; ground.push([Math.sin(a) * (dEnd - 2.6), Math.cos(a) * (dEnd - 2.6), 3.6]); }
    const floorY = K.podium.reduce((s, [, h]) => s + h, 0), bandY = floorY + K.colH + 0.2, baseY = bandY + K.band + K.drum;
    out = { geo, ground, floorY, bandY, baseY, light: geo.userData.light, height: baseY + K.dome.r * K.dome.squash };
  }
  return (MODELS[kind] = out);
}

// ---------------------------------------------------------------- where it stands (pure: reads the band as laid so far, draws no number)
// ctx: { floor, T, spawn, wrap, goal, riftIn, keeper ({x, z} or null), sites, nurseSites (how many of `sites`, from the start, are the nursery's), schools,
//        shells ([[x, z]]), stations, bloom, quiet, nurse ({ dir, len }), height (the bed as meant), pick }
// pick (0 unless asked): which of the clear spots to take, in ranked order: 0 the one the rule takes, 1 the next by the same score (and so on), each
// at least `spread` metres from every spot ranked before it. Asked only on the 2nd band, where the coiled ancestor must not cost the currents their ride
// (ride.js); past the last spot it answers { none: true, spots }.
export function layLandmark(ctx) { return drain(layLandmarkSteps(ctx)); }
// (perf2, 5 Dec) Where it stands is kept for the page: the rule is pure (it reads the band as laid so far and draws no number), so a band laid again over
// the very same ground (a new descent's 1st band, a band entered again) is given a copy of the answer instead of the rule's field again (about 0.1 to 0.35
// s of a new descent's long frame). The ground is everything the rule reads, written down (`groundOf`: the plain inputs and the rift and the bed sampled on
// a grid); a key that differs in anything is a new answer. A few kept, the oldest let go
const KEPT_LAY = new Map();
const groundOf = (ctx) => { const T = ctx.T, smp = []; for (let i = 0.5; i < 12; i++) for (let j = 0.5; j < 12; j++) { const x = (i * T) / 12, z = (j * T) / 12; smp.push(+ctx.riftIn(x, z).toFixed(5), +ctx.height(x, z).toFixed(5)); }
  const sc = ctx.schools.map((q) => [q.hx, q.hz, q.ball || 1, q.n]), qu = ctx.quiet ? { places: (ctx.quiet.places || []).map((p) => [p.x, p.z, p.R]), claimed: ctx.quiet.claimed, colonnade: (ctx.quiet.colonnade || []).map((c) => [c.x, c.z, c.state, c.yaw, c.h]) } : null;
  return JSON.stringify([...(ctx.hand ? [['hand', ctx.hand.x, ctx.hand.z]] : []), ctx.floor, ctx.pick || 0, T, [ctx.spawn.x, ctx.spawn.z], [ctx.goal.x, ctx.goal.z], ctx.keeper && [ctx.keeper.x, ctx.keeper.z, ctx.keeper.r], ctx.sites, ctx.nurseSites || 0, sc, ctx.shells, (ctx.stations || []).map((st) => [st.x, st.z]), ctx.bloom && [ctx.bloom.x, ctx.bloom.z, ctx.bloom.R], qu, ctx.nurse, smp]); };
export function* layLandmarkSteps(ctx) {
  if (!LANDMARKS.of[ctx.floor] || !ctx.riftIn) return null;
  const key = groundOf(ctx), had = KEPT_LAY.get(key);
  if (had !== undefined) return had === null ? null : structuredClone(had);
  const out = yield* layLandmarkFresh(ctx);
  KEPT_LAY.set(key, out === null ? null : structuredClone(out)); if (KEPT_LAY.size > 8) KEPT_LAY.delete(KEPT_LAY.keys().next().value);
  return out;
}
function* layLandmarkFresh(ctx) {
  const kind = LANDMARKS.of[ctx.floor]; if (!kind || !ctx.riftIn) return null;
  const L = LANDMARKS, M = model(kind), T = ctx.T, wrap = ctx.wrap, S = ctx.spawn, g = ctx.goal, cell = L.cell, N = Math.round(T / cell);
  const d2 = (x, z, a, b) => Math.hypot(wrap(x - a), wrap(z - b));
  const wl = d2(g.x, g.z, S.x, S.z), wx = wrap(g.x - S.x) / wl, wz = wrap(g.z - S.z) / wl;
  const toWay = (x, z) => { const dx = wrap(x - S.x), dz = wrap(z - S.z), t = clamp(dx * wx + dz * wz, 0, wl); return Math.hypot(dx - wx * t, dz - wz * t); };
  const nd = ctx.nurse ? [Math.sin(ctx.nurse.dir), Math.cos(ctx.nurse.dir)] : null;
  const toNurse = (x, z) => { const dx = wrap(x - S.x), dz = wrap(z - S.z), t = clamp(dx * nd[0] + dz * nd[1], 0, ctx.nurse.len); return Math.hypot(dx - nd[0] * t, dz - nd[1] * t); };
  const sites = ctx.sites.slice(1 + (ctx.nurseSites || 0)).filter((s) => s[3] !== 'landmark'); // (the first is the start's own; the nursery's way is kept by its own line, so that a dive with the nursery has the landmark where one without has it)
  const field = function* (E) {
    const F = new Float32Array(N * N), K = E;
    for (let i = 0; i < N; i++) { for (let j = 0; j < N; j++) { if ((j & 7) === 0) yield;
      const x = (i + 0.5) * cell, z = (j + 0.5) * cell;
      let s = Math.min(d2(x, z, S.x, S.z) - K.start, toWay(x, z) - K.way, -ctx.riftIn(x, z) - K.rift);
      if (ctx.keeper) s = Math.min(s, d2(x, z, ctx.keeper.x, ctx.keeper.z) - ctx.keeper.keep);
      for (const [sx, sz, r, tag] of sites) { if (!tag && K.ruin <= 0) continue; s = Math.min(s, d2(x, z, sx, sz) - (tag ? r + K.tagged : r * K.ruin + K.ruinPad)); }
      for (const sc of ctx.schools) s = Math.min(s, d2(x, z, sc.hx, sc.hz) - ((sc.ball || 1) * 2.6 + K.swarm));
      for (const [a, b] of ctx.shells) s = Math.min(s, d2(x, z, a, b) - K.shell);
      for (const st of ctx.stations) s = Math.min(s, d2(x, z, st.x, st.z) - K.station);
      if (ctx.bloom) s = Math.min(s, d2(x, z, ctx.bloom.x, ctx.bloom.z) - ctx.bloom.R - K.bloom);
      if (ctx.quiet) { for (const p of ctx.quiet.places || []) s = Math.min(s, d2(x, z, p.x, p.z) - p.R - K.quiet); for (const [a, b, r] of ctx.quiet.claimed || []) s = Math.min(s, d2(x, z, a, b) - r - K.quiet);
        for (const c of ctx.quiet.colonnade || []) { s = Math.min(s, d2(x, z, c.x, c.z) - 1.2 - K.quiet); if (c.state === 'fallen') s = Math.min(s, d2(x, z, c.x + Math.sin(c.yaw) * 1.4, c.z + Math.cos(c.yaw) * 1.4) - c.h / 2 - 0.8 - K.quiet); } } // (and its line of columns, a fallen one where it lies: the temple grown in Dec reached one)
      if (nd) s = Math.min(s, toNurse(x, z) - K.nurse);
      if (ctx.floor === 0) s = Math.min(s, K.garden === false ? Infinity : gardenFree(x, z), Math.max(Math.abs(wrap(x - S.x)), Math.abs(wrap(z - S.z))) - K.home); // clear of anywhere the octopus's garden may stand (its first-band rule is fixed: garden.js), and out in the outer ring, past the home water (so that it stands where it stands whether or not the dive opens in the nursery, which lays the home water's ruins otherwise)
      F[i * N + j] = s;
    } }
    return F;
  };
  const at = (F, x, z) => { const i = ((Math.floor(x / cell) % N) + N) % N, j = ((Math.floor(z / cell) % N) + N) % N; return F[i * N + j] - cell * 0.71; }; // (less the most a point can lie from its cell's middle)
  const turn = (yaw, [x, z, r]) => [x * Math.cos(yaw) + z * Math.sin(yaw), -x * Math.sin(yaw) + z * Math.cos(yaw), r];
  const yawAt = (cx, cz) => {
    const toS = Math.atan2(wrap(S.x - cx), wrap(S.z - cz));
    if (kind === 'ancestor') return toS - M.face; // the gap's middle turned to the start
    if (kind === 'temple') return Math.atan2(L.sun[0], L.sun[1]) - L.temple.K.hole.az; // the break turned to the sun
    // the colonnade: turned so that its mouth looks back along the way in at the start
    let best = 0, err = 9; const e = M.entry;
    for (let k = 0; k < 72; k++) { const y = (k / 72) * TAU, [mx, mz] = turn(y, [e.x, e.z, 0]), [ex, ez] = turn(y, [e.dx, e.dz, 0]);
      const a = Math.atan2(wrap(S.x - cx - mx), wrap(S.z - cz - mz)), want = Math.atan2(-ex, -ez), d = Math.abs(((a - want + Math.PI * 3) % TAU) - Math.PI); if (d < err) { err = d; best = y; } }
    return best;
  };
  // On the first band the octopus's garden is laid after, by a rule that must give what it always gave (garden.js: in the outer ring, `rel` radians round
  // from the way to the rift, `dist` metres out, `R` + `room` clear): a spot is clear of it inside the home water short of `edge`, or out of reach of every
  // place that rule could choose (its sectors widened by `room` and `pad`)
  const GR = L.garden, ga = Math.atan2(wrap(g.x - S.x), wrap(g.z - S.z));
  const gardenFree = (x, z) => {
    const dx = wrap(x - S.x), dz = wrap(z - S.z), d = Math.hypot(dx, dz), rel = Math.atan2(dx, dz) - ga, ang = (a) => Math.abs(((a % TAU) + TAU * 1.5) % TAU - Math.PI);
    let out = -Infinity; for (const [a, b] of GR.rel) { const mid = (a + b) / 2, half = (b - a) / 2; out = Math.max(out, -(ang(rel - mid) - half)); } // > 0 inside a sector by that many radians
    const reach = GR.R + GR.room + GR.pad;
    return Math.max(L.keep.edge - Math.max(Math.abs(dx), Math.abs(dz)), GR.dist[0] - reach - d, d - GR.dist[1] - reach, -out * d - reach);
  };
  const keep = L.keep, kk = ctx.keeper ? { ...ctx.keeper, keep: keep.keeper[ctx.floor === 0 ? 0 : 1] } : null; ctx = { ...ctx, keeper: kk };
  const relief = (cx, cz, yaw) => { let lo = 99, hi = -99; const R = M.ground[0][2] - 0.5;
    for (const k of [0, 0.5, 1]) for (let a = 0; a < (k ? 12 : 1); a++) { const t = (a / 12) * TAU, y = ctx.height(cx + Math.sin(t) * R * k, cz + Math.cos(t) * R * k); lo = Math.min(lo, y); hi = Math.max(hi, y); }
    void yaw; return { lo, hi }; };
  let pickd = null, spots = null; const pick = ctx.pick || 0;
  const EASE = LANDMARKS[kind].ease || L.ease; // (the temple has steps of its own: see `temple`)
  if (ctx.hand) { // (hooks, 5 Dec) moved by hand (world/edits.js `b<band>.landmark`): laid at that spot, turned by its rule as anywhere, set on the bed there
    const own = LANDMARKS[kind], E = { ...keep, ...(own.start ? { start: own.start } : {}), ...(own.swarm ? { swarm: own.swarm } : {}), ...EASE[0] }, F = yield* field(E), x = ctx.hand.x, z = ctx.hand.z, yaw = yawAt(x, z);
    let slack = Infinity; for (const c of M.ground) { const [gx, gz, r] = turn(yaw, c); slack = Math.min(slack, at(F, x + gx, z + gz) - r); } // (how clear it stands of what the rule keeps it from: below 0, it is on something)
    pickd = { x, z, yaw, slack, ...relief(x, z, yaw), eased: 0, E, hand: true };
  }
  for (let step = 0; step < EASE.length && !pickd; step++) {
    const own = LANDMARKS[kind], E = { ...keep, ...(own.start ? { start: own.start } : {}), ...(own.swarm ? { swarm: own.swarm } : {}), ...EASE[step] }, F = yield* field(E);
    let best = null, most = null; const rank = pick > 0 ? [] : null; // (rank: every clear spot, for a later pick: see `pick` above)
    for (let cx = L.grid / 2; cx < T; cx += L.grid) { yield; for (let cz = L.grid / 2; cz < T; cz += L.grid) {
      if (LANDMARKS[kind].behind && wrap(cx - S.x) * wx + wrap(cz - S.z) * wz > 0) continue;
      if (at(F, cx, cz) < 0) continue; // (the middle itself is never clear of what it must be: skip it before turning)
      const yaw = yawAt(cx, cz); let slack = Infinity;
      for (const c of M.ground) { const [x, z, r] = turn(yaw, c); slack = Math.min(slack, at(F, cx + x, cz + z) - r); if (slack < -6) break; }
      if (step === EASE.length - 1 && (!most || slack > most.slack)) most = { x: cx, z: cz, yaw, slack };
      if (slack < 0) continue;
      const { lo, hi } = relief(cx, cz, yaw);
      if (hi - lo > LANDMARKS[kind].relief) continue;
      if (kind === 'temple' && LANDMARKS.temple.dome && hi - LANDMARKS.temple.sink + M.baseY > LANDMARKS.temple.dome) continue; // (none now: the break comes down to the floor, `bay`)
      const score = (LANDMARKS[kind].far ? -1 : 1) * d2(cx, cz, S.x, S.z) + L.slope * (hi - lo);
      if (!best || score < best.score - 1e-9) best = { x: cx, z: cz, yaw, slack, score, lo, hi };
      rank?.push({ x: cx, z: cz, yaw, slack, score, lo, hi });
    } }
    if (best && pick > 0) { // the spots in ranked order: the one the rule takes first, then the others by the same score, each kept only `spread` metres from every spot before it (a spot 3 m along is the same place)
      const sep = LANDMARKS[kind].spread || L.grid, kept = [best];
      for (const c of rank.sort((a, b) => a.score - b.score)) if (kept.every((o) => d2(o.x, o.z, c.x, c.z) >= sep)) kept.push(c);
      spots = kept.length; best = kept[pick] || null; if (!best) return { kind, none: true, pick, spots };
    }
    if (best) pickd = { ...best, eased: step, E };
    else if (step === EASE.length - 1 && most) { const { lo, hi } = relief(most.x, most.z, most.yaw); pickd = { ...most, lo, hi, eased: EASE.length, E }; } // (none clear at all: the clearest)
  }
  if (!pickd) return null;
  if (pick > 0 && spots === null && !pickd.hand) return { kind, none: true, pick, spots: 1 }; // (no spot clear at all: there is only the clearest)
  const { x, z, yaw } = pickd, y = pickd.hi - LANDMARKS[kind].sink;
  const ground = M.ground.map((c) => { const [gx, gz, r] = turn(yaw, c); return [x + gx, z + gz, r]; });
  return { kind, x, z, y, yaw, eased: pickd.eased, slack: +pickd.slack.toFixed(2), relief: +(pickd.hi - pickd.lo).toFixed(2), ground, ruin: pickd.E.ruin, pick, spots, ...(pickd.hand ? { hand: true } : {}) };
}

// ---------------------------------------------------------------- what it is made of, in the band: instanced pieces, solids, shapes, its places
// at: layLandmark's; tones: the band's stone (npc.js stoneOf); drawnY: the bed as drawn
export function buildLandmark(at, o) { return drain(buildLandmarkSteps(at, o)); }
export function* buildLandmarkSteps(at, { tones, drawnY, shafts = 0 }) {
  const kind = at.kind, M = model(kind), K = LANDMARKS[kind].K, cy = Math.cos(at.yaw), sy = Math.sin(at.yaw);
  const W = (x, z) => [at.x + x * cy + z * sy, at.z - x * sy + z * cy]; // its frame to the band's
  const qYaw = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), at.yaw);
  const tone = (k, f = 1) => new THREE.Color(tones[k % tones.length]).multiplyScalar(f);
  const pieces = [], solids = [], shapes = [], owned = [];
  const one = (geo, name) => { geo.userData.piece = name; owned.push(geo); pieces.push({ geo, name, items: [{ x: at.x, y: at.y, z: at.z, q: qYaw, s: new THREE.Vector3(1, 1, 1), color: tone(0) }] }); };
  // what lies on the bed outside the plinth or podium follows the bed as it is drawn (each corner by the bed under it)
  const conform = function* (geo, from, under = 4) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) { if ((i & 1023) === 1023) yield; const x = p.getX(i), y = p.getY(i), z = p.getZ(i); if (Math.hypot(x, z) < from || y > under) continue; const [wx, wz] = W(x, z); p.setY(i, y + drawnY(wx, wz) - at.y); } p.needsUpdate = true; geo.computeBoundingSphere(); return geo; };
  const info = { kind, x: at.x, y: at.y, z: at.z, yaw: at.yaw, ground: at.ground };
  if (kind === 'ancestor') {
    one(yield* conform(M.geo.clone(), K.plinth[0].r + 0.15), 'coiledancestor');
    solids.push({ x: at.x, z: at.z, r: K.plinth[0].r, top: at.y + K.plinth.reduce((s, p) => s + p.h, 0) }); // the plinth
    solids.push({ x: at.x, z: at.z, r: K.tower.foot * 0.95, top: at.y + K.tower.height - K.tower.ruin * 0.5 }); // the tower (fluted: its flutes' hollows are 0.93 of its face)
    // the coil: a ball every 0.9 m or so along it, two where it stands taller than it is thick, all the way up and the head too (since the dome of
    // 4 Dec the fish can swim up to them; before it, only up to the band's ceiling, 15.5 m, and not the head)
    const B = M.geo.userData.body; let last = null, lastHigh = null, headTop = -Infinity;
    // (those over the band's ceiling, and the head's, carry `dome: true`: they came with the dome, and tools/dome_fn.mjs leaves them out to prove the
    // band is otherwise as it was; `last` is kept as it was kept before, from the balls under the ceiling, so those are laid exactly as they were)
    for (const b of B) { if (b.gone) continue; const [x, z] = W(b.x, b.z), y = at.y + b.y, high = b.head || y - b.h > 15.5; if (b.head) headTop = Math.max(headTop, y + b.h);
      const prev = high ? lastHigh : last;
      if (prev && Math.hypot(x - prev[0], y - prev[1], z - prev[2]) < Math.max(0.9, b.w * 1.1)) continue; if (high) lastHigh = [x, y, z]; else last = [x, y, z];
      const lean = Math.max(0, b.h - b.w), [ux, uz] = [b.ux * cy + b.uz * sy, -b.ux * sy + b.uz * cy], tag = high ? { dome: true } : {};
      if (lean < 0.2) solids.push({ x, y, z, r: Math.max(b.w, b.h), ...tag });
      else for (const sg of [1, -1]) solids.push({ x: x + ux * lean * sg, y: y + b.uy * lean * sg, z: z + uz * lean * sg, r: b.w + 0.05, ...tag }); }
    for (const f of M.geo.userData.fallen) { const [dx, dz] = [f.dx * cy + f.dz * sy, -f.dx * sy + f.dz * cy]; for (const t of [-0.3, 0, 0.3]) { const [x, z] = W(f.x, f.z), px = x + dx * f.len * t, pz = z + dz * f.len * t; solids.push({ x: px, y: drawnY(px, pz) + f.w * 0.85, z: pz, r: Math.max(f.w, f.h) * 0.85 }); } }
    const g = M.gap, [gx, gz] = W(g.x, g.z); info.gap = { x: gx, y: at.y + g.y, z: gz, nx: g.nx * cy + g.nz * sy, nz: -g.nx * sy + g.nz * cy, tx: g.tx * cy + g.tz * sy, tz: -g.tx * sy + g.tz * cy };
    const hd = M.geo.userData.head, [hx, hz] = W(hd[0], hd[2]); info.head = { x: hx, y: at.y + hd[1], z: hz };
    // the dome over him (world.ceilingAt) and the spot on top of his head
    if (!M.geo.boundingBox) M.geo.computeBoundingBox(); const D = LANDMARKS.ancestor.dome, TP = LANDMARKS.ancestor.top;
    info.dome = { x: at.x, z: at.z, top: +(at.y + M.geo.boundingBox.max.y).toFixed(3), peak: +(at.y + M.geo.boundingBox.max.y + D.over).toFixed(3), flat: D.flat, ease: D.ease };
    info.top = { name: TP.name, x: hx, y: +((Number.isFinite(headTop) ? headTop : info.head.y + 1) + TP.lift).toFixed(3), z: hz };
  } else if (kind === 'colonnade') {
    const P = M.plan, R0 = 0.52, H0 = 7.5, BR = 0.5;
    const kitOf = colonnadeKit();
    const whole = [], broken = [], drums = [], beams = [];
    P.columns.forEach((c, n) => { const [x, z] = W(c.x, c.z), y = drawnY(x, z) - LANDMARKS.colonnade.sink, q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), c.yaw + at.yaw), k = c.r / R0;
      c.wy = y; c.wx = x; c.wz = z; // (where it stands in the band, for the beams below)
      if (c.broken) { broken.push({ x, y, z, q, s: new THREE.Vector3(k, (c.h * c.broken) / (H0 * BR), k), color: tone(n * 3 + c.side) }); solids.push({ x, z, r: c.r * 1.05, top: y + c.h * c.broken + 0.2 }); }
      else { whole.push({ x, y, z, q, s: new THREE.Vector3(k, c.h / H0, k), color: tone(n * 3 + c.side) }); solids.push({ x, z, r: c.r * 1.05, top: y + c.h - 0.08 }); } });
    for (const d of P.drums) { const [x, z] = W(d.x, d.z), y = drawnY(x, z) + d.r * 0.92, q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, d.yaw + at.yaw, d.tilt, 'YXZ'));
      drums.push({ x, y, z, q, s: new THREE.Vector3(d.r, d.len, d.r), color: tone(1, 0.95) }); solids.push({ x, y, z, r: Math.max(d.r, d.len * 0.5) }); }
    // the beams, as the model has them but lowered onto what they rest on: the artifact's lintels hung 0.6 m over the capitals' slabs
    // (it took the top of a slab as h + 0.82 where its column() lays it at h - 0.08); a lintel lies on the slabs, a cross beam on the lintels
    const colAt = new Map(P.columns.map((c) => [`${c.x.toFixed(3)},${c.z.toFixed(3)}`, c]));
    for (const b of P.beams) {
      const ca = colAt.get(`${b.a[0].toFixed(3)},${b.a[2].toFixed(3)}`), cb = colAt.get(`${b.b[0].toFixed(3)},${b.b[2].toFixed(3)}`), lift = b.cross ? 0.6 + b.t / 2 : b.t / 2;
      const A = new THREE.Vector3(ca.wx, ca.wy + ca.h - 0.08 + lift, ca.wz), Bv = new THREE.Vector3(cb.wx, cb.wy + cb.h - 0.08 + lift, cb.wz), d = Bv.clone().sub(A), len = d.length(), mid = A.clone().add(Bv).multiplyScalar(0.5);
      beams.push({ x: mid.x, y: mid.y, z: mid.z, q: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(1, 0, 0), d.clone().normalize()), s: new THREE.Vector3(len, b.t, b.w), color: tone(2, b.tone) });
      const n = b.cross ? 5 : 3; for (let k = 1; k <= n; k++) { const p = A.clone().lerp(Bv, k / (n + 1)); solids.push({ x: p.x, y: p.y, z: p.z, r: b.cross ? 0.45 : 0.62 }); } }
    pieces.push({ geo: kitOf.whole, name: 'colonnade-column', items: whole }, { geo: kitOf.broken, name: 'colonnade-broken', items: broken }, { geo: kitOf.drum, name: 'colonnade-drum', items: drums }, { geo: kitOf.beam, name: 'colonnade-beam', items: beams });
    // the paving, the heart and the rubble: one piece, laid on the bed as drawn
    const rest = colonnadeRest(P, (x, z) => { const [wx, wz] = W(x, z); return drawnY(wx, wz) - at.y; }); one(rest, 'colonnade-rest');
    solids.push({ x: at.x, z: at.z, r: 2.5, top: at.y + 0.5 }, { x: at.x, y: at.y + 2.0, z: at.z, r: 1.55 }); // the round step at the heart, and the carved coil on it
    const e = M.entry, [mx, mz] = W(e.x, e.z); info.mouth = { x: mx, z: mz, dx: e.dx * cy + e.dz * sy, dz: -e.dx * sy + e.dz * cy };
    info.mid = (u) => { const m = P.mid(u), [x, z] = W(m.x, m.z); return { x, z, half: m.half }; };
    info.heart = heartOf(at);
  } else {
    const geo = yield* conform(M.geo.clone(), K.podium[0][0] + 0.1, 6); one(geo, 'domedtemple');
    let top = at.y; K.podium.forEach(([r, h]) => { top += h; solids.push({ x: at.x, z: at.z, r, top }); }); // the three steps
    const floorY = at.y + M.floorY;
    for (let i = 0; i < K.columns; i++) { const a = (i / K.columns) * TAU, [x, z] = W(Math.sin(a) * K.ring, Math.cos(a) * K.ring); solids.push({ x, z, r: K.colR * 1.1, top: K.missing.includes(i) ? floorY + K.colH * 0.18 + 0.2 : floorY + K.colH + 0.2 }); }
    solids.push({ x: at.x, z: at.z, r: K.dais[0] + 0.1, top: floorY + K.dais[1] }, { x: at.x, y: floorY + K.dais[1] + 1.6 * Math.sqrt(K.k || 1), z: at.z, r: 1.7 * Math.sqrt(K.k || 1) }); // the dais and the carved coil on it
    // what lies outside: each missing column's drums, as the model lays them (a ball round each)
    const dr = K.drums || [3, 1.6]; for (const i of K.missing) { const a = (i / K.columns) * TAU; for (let d = 0; d < 3; d++) { const [x, z] = W(Math.sin(a) * (K.ring + dr[0] + d * dr[1]), Math.cos(a) * (K.ring + dr[0] + d * dr[1])); solids.push({ x, y: drawnY(x, z) + K.colR * 0.92, z, r: K.colR + 0.15 }); } }
    // the ring the dome stands on (the band and the drum), the dome with its break and the tiers of seats: shapes of their own (see templeShapes)
    shapes.push(templeShapes(at, M, K));
    const L = M.light, [fx, fz] = W(L.from[0], L.from[2]), [tx, tz] = W(L.to[0], L.to[2]);
    info.light = { from: [fx, at.y + L.from[1], fz], to: [tx, at.y + L.to[1], tz] };
    const hb = K.hole.az, [bx, bz] = W(Math.sin(hb) * K.dome.r, Math.cos(hb) * K.dome.r); info.breach = { x: bx, z: bz, y: at.y + M.baseY, top: at.y + M.baseY + Math.sin(K.hole.el + K.hole.size * 0.6) * K.dome.r * K.dome.squash, nx: (bx - at.x) / K.dome.r, nz: (bz - at.z) / K.dome.r };
    info.floorY = floorY; info.baseY = at.y + M.baseY; info.bandY = at.y + M.bandY; info.ring = K.ring; info.bay = K.bay; // (bandY, ring, bay: for the camera's room, `templeRoom`)
    if (shafts > 0 && LANDMARKS.shaft.on) info.shaft = { geo: shaftGeometry(M), glow: LANDMARKS.shaft.glow };
  }
  return { pieces, solids, shapes, owned, info };
}

// The camera's room in the temple (main.js placeCamera; the owner, 4 Dec: the temple 'is blocking camera most time you're in it'). With the fish
// inside, the camera is kept inside too: of the way from the fish (`focus`) out to where the camera would stand (`cam`), the part that stays in the
// temple's clear water (inside the columns under the band, inside the band and the drum up to the dome's foot, inside the dome's shell over it, or out
// through the bay) is kept, and the rest given up. Answers how much of the way to keep, 1 the whole of it, eased by how far inside the fish is
// (`ROOM.in` metres inside the ring all of it, `ROOM.out` past it none), so nothing pops as the fish goes in or out. main.js eases it again over time.
// The coiled ancestor's tower, under his dome (the job "dome", 4 Dec): where the line from the fish out to the camera passes through his tower and coil
// (an upright cylinder of `core` m round his middle, up to the top of the model), the camera comes in along that line to `margin` m short of it, never
// under `least` of the way (main.js, as the temple's room is used). Only within his dome, so the rest of the band is as it was.
export const TOWER = { core: 5.6, margin: 1.2, least: 0.3 };
export function towerPull(info, focus, cam, wrap) {
  const D = info?.dome; if (!D) return 1;
  const fx = wrap(focus.x - D.x), fz = wrap(focus.z - D.z); if (Math.hypot(fx, fz) > D.flat + D.ease) return 1;
  const dx = wrap(cam.x - focus.x), dz = wrap(cam.z - focus.z), dy = cam.y - focus.y, a = dx * dx + dz * dz; if (a < 1e-6) return 1;
  const b = 2 * (fx * dx + fz * dz), c = fx * fx + fz * fz - TOWER.core * TOWER.core, disc = b * b - 4 * a * c; if (disc <= 0 || c < 0) return 1; // (the fish inside the core: nothing to pull to)
  const t = (-b - Math.sqrt(disc)) / (2 * a); if (t <= 0 || t >= 1 || focus.y + dy * t > D.top) return 1;
  return Math.max(TOWER.least, t - TOWER.margin / Math.sqrt(a + dy * dy)); }
export const ROOM = { margin: 1.4, least: 0.3, in: -2, out: 4, steps: 24 };
export function roomPull(info, focus, cam, wrap) {
  if (!info || info.kind !== 'temple' || !info.ring) return 1;
  const K = LANDMARKS.temple.K, D = K.dome, R = ROOM, fx = wrap(focus.x - info.x), fz = wrap(focus.z - info.z), fr = Math.hypot(fx, fz);
  const w = 1 - smooth(info.ring + R.in, info.ring + R.out, fr) * 1; if (w <= 0 || focus.y > info.baseY + D.r * D.squash) return 1;
  const bayAz = K.hole.az + info.yaw, top = info.breach ? info.breach.top : info.baseY;
  const clear = (dx, y, dz) => {
    const rho = Math.hypot(dx, dz);
    if (K.bay && y < top && Math.abs(Math.atan2(Math.sin(Math.atan2(dx, dz) - bayAz), Math.cos(Math.atan2(dx, dz) - bayAz))) < K.bay * 0.85) return true; // out through the bay
    if (y < info.bandY) return rho < info.ring - K.colR - R.margin;
    if (y < info.baseY) return rho < info.ring - K.bandW - R.margin;
    return Math.hypot(rho, (y - info.baseY) / D.squash) < D.r - D.thick - R.margin;
  };
  const cx = wrap(cam.x - focus.x), cy = cam.y - focus.y, cz = wrap(cam.z - focus.z);
  let keep = 1;
  for (let i = 1; i <= R.steps; i++) { const t = i / R.steps; if (!clear(fx + cx * t, focus.y + cy * t, fz + cz * t)) { keep = Math.max(R.least, (i - 1) / R.steps); break; } }
  return lerp(1, keep, w);
}

// where the shell at the colonnade's heart lies: on the round step, toward where the corridor ends
export function heartOf(at) {
  const P = model('colonnade').plan, end = P.mid(1), cy = Math.cos(at.yaw), sy = Math.sin(at.yaw), hx = end.x * cy + end.z * sy, hz = -end.x * sy + end.z * cy, hl = Math.hypot(hx, hz) || 1;
  return { x: at.x + (hx / hl) * LANDMARKS.heartShell, z: at.z + (hz / hl) * LANDMARKS.heartShell };
}
// the colonnade drawn instanced: one shape for whole columns, one for broken ones, one for a fallen drum, one for a beam (all four turned, sized and
// tinted piece by piece), built once. A column's mouldings and slab stretch with its height (it is one shape scaled): the short ones at the mouth have
// thinner mouldings than the tall ones at the heart, which is all the instancing costs the look.
let KIT = null;
function colonnadeKit() {
  if (KIT) return KIT;
  const R0 = 0.52, H0 = 7.5, one = (fn) => { const m = mesher(); fn(m); const g = m.geometry(); g.userData.triangles = m.triangles; return g; };
  let s = 5; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  KIT = {
    whole: one((m) => monumentColumn(m, 0, 0, 0, H0, R0, { yaw: 0, rand: r })),
    broken: one((m) => monumentColumn(m, 0, 0, 0, H0, R0, { broken: 0.5, yaw: 0, rand: r })),
    drum: one((m) => m.add(new THREE.CylinderGeometry(1, 1.02, 1, 10), null, grey(0.86))),
    beam: one((m) => m.add(new THREE.BoxGeometry(1, 1, 1), null, '#ffffff')),
  };
  for (const [k, g] of Object.entries(KIT)) g.userData.piece = `colonnade-${k}`;
  return KIT;
}
// the paving, the round step and the carved coil at the heart, and the rubble where a lintel fell: as spiralColonnade() builds them, each corner
// raised by the bed under it (lift(x, z): the bed as drawn there, less where the colonnade's middle stands)
function colonnadeRest(P, lift) {
  const m = mesher(), V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  for (let i = 0; i + 1 < P.floor.length; i++) {
    const F = P.floor[i], G = P.floor[i + 1], t = grey(i % 2 ? 0.8 : 0.88);
    const p = (th, r) => { const x = Math.sin(th) * r, z = Math.cos(th) * r; return [x, 0.2 + lift(x, z), z]; };
    m.quad(p(F.th, F.a), p(G.th, G.a), p(G.th, G.b), p(F.th, F.b), t).quad(p(F.th, F.a), p(F.th, F.b), p(G.th, G.b), p(G.th, G.a), t);
  }
  const h0 = lift(0, 0);
  m.add(new THREE.CylinderGeometry(2.4, 2.6, 0.5, 14), new THREE.Matrix4().makeTranslation(0, h0 + 0.25, 0), grey(0.86));
  m.add(new THREE.TorusGeometry(1.3, 0.34, 6, 18, Math.PI * 1.75), new THREE.Matrix4().compose(V(0, h0 + 2.0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.2)), V(1, 1, 1)), grey(0.97));
  for (let r = 0; r < 5; r++) m.limb([1.3, h0 + 2.3, -0.05], [1.3 + 0.2 * r, h0 + 3.3 + 0.25 * (4 - r), -0.6 - r * 0.25], 0.08, 0.03, 4, grey(0.95));
  for (const rb of P.rubble) m.add(new THREE.IcosahedronGeometry(rb.s, 0), new THREE.Matrix4().compose(V(rb.x, rb.s * 0.3 + lift(rb.x, rb.z), rb.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rb.q)), V(1.2, 0.6, 1)), grey(0.8));
  const geo = m.geometry(), c = geo.attributes.color, p = geo.attributes.position; // darker toward the foot, as the model (12 m)
  for (let i = 0; i < c.count; i++) { const k = lerp(0.74, 1.04, clamp(p.getY(i) / 12, 0, 1)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  geo.userData.triangles = m.triangles; return geo;
}

// The temple's solid shapes that are not columns: the ring the dome stands on, the dome itself (but where it is broken: the break is a way in, and
// the oculus is out of reach), and the four tiers of seats (but their aisles). Each holds a point out by the shortest way; wrap: the band's.
function templeShapes(at, M, K) {
  const D = K.dome, floorY = at.y + M.floorY, bandY = at.y + M.bandY, baseY = at.y + M.baseY, rIn = K.ring - (K.bandW ?? 0.75), rOut = K.ring + (K.bandW ?? 0.75);
  const bayOff = (az, w) => K.bay > 0 && Math.abs(Math.atan2(Math.sin(az - K.hole.az - at.yaw), Math.cos(az - K.hole.az - at.yaw))) < w; // (in the bay, where the break comes down to the floor)
  const holeAz = K.hole.az + at.yaw, cosE = Math.cos(K.hole.el), sinE = Math.sin(K.hole.el);
  const inHole = (az, el) => (el < 0.4 && bayOff(az, K.bay * 1.25)) || Math.acos(clamp(Math.cos(el) * cosE * Math.cos(az - holeAz) + Math.sin(el) * sinE, -1, 1)) < K.hole.size * 0.95; // (the break's middle part: its teeth are left out of it)
  const aisle = (az) => { const n = 40, k = Math.floor((((az - at.yaw) % TAU + TAU) % TAU) / TAU * n); return k % (n / K.aisles) === 0; };
  const reach = Math.max(rOut, D.r) + 1.5;
  // push p out of an annulus r0..r1 from y0 to y1 (in the band's frame, dx dz from the middle); returns true if it moved it
  const ring = (p, dx, dz, d, r0, r1, y0, y1, rad) => {
    if (p.y < y0 - rad || p.y > y1 + rad || d < r0 - rad || d > r1 + rad) return;
    const moves = [[r0 - rad - d, 'r'], [r1 + rad - d, 'r'], [y1 + rad - p.y, 'y'], [y0 - rad - p.y, 'y']].sort((a, b) => Math.abs(a[0]) - Math.abs(b[0]));
    const [m, how] = moves[0]; if (how === 'y') p.y += m; else { const k = (d + m) / (d || 1e-4); p.x += dx * (k - 1); p.z += dz * (k - 1); }
  };
  return {
    x: at.x, z: at.z, r: reach,
    push(p, rad, wrap) {
      const dx = wrap(p.x - at.x), dz = wrap(p.z - at.z), d = Math.hypot(dx, dz); if (d > reach + rad) return;
      const az = Math.atan2(dx, dz);
      if (!K.bay) ring(p, dx, dz, d, rIn, rOut, bandY, baseY, rad); // the band and the drum
      else { if (!bayOff(az, K.bay)) ring(p, dx, dz, d, rIn, rOut, bandY, bandY + K.band, rad); if (!bayOff(az, K.bay * 1.3)) ring(p, dx, dz, d, D.r - D.thick, D.r, bandY + K.band, baseY, rad); } // (with a bay: the band, and the drum broken back further)
      if (p.y > baseY - rad) { // the dome: a squashed shell
        const ey = (p.y - baseY) / D.squash, rho = Math.hypot(d, ey), el = Math.atan2(Math.max(ey, 0), d);
        if (!inHole(az, el) && rho > D.r - D.thick - rad && rho < D.r + rad) {
          const toIn = rho - (D.r - D.thick - rad), toOut = D.r + rad - rho, k = toIn < toOut ? (D.r - D.thick - rad) / rho : (D.r + rad) / rho;
          p.x = at.x + dx * k + (p.x - at.x - dx); p.z = at.z + dz * k + (p.z - at.z - dz); p.y = baseY + Math.max(ey, 0) * k * D.squash + Math.min(p.y - baseY, 0);
        }
      }
      if (!aisle(az)) for (const [r0, r1, h] of K.tiers) { const ddx = wrap(p.x - at.x), ddz = wrap(p.z - at.z); ring(p, ddx, ddz, Math.hypot(ddx, ddz), r0, r1, floorY, floorY + h, rad); }
    },
  };
}

// the light through the break, as templeShaft() makes it, its colour's alpha set to 1 (kit's alpha 0 means self-lit, which an additive material
// would read as nothing at all)
function shaftGeometry(M) {
  const g = templeShaft(M.geo), c = g.attributes.color, rgb = new Float32Array(c.count * 3);
  for (let i = 0; i < c.count; i++) { rgb[i * 3] = c.getX(i); rgb[i * 3 + 1] = c.getY(i); rgb[i * 3 + 2] = c.getZ(i); }
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3)); return g;
}
// how strongly the shaft shows from a camera at (x, y, z): fading in with nearness to the temple's middle (wx, wz: the nearest copy), and out as the
// camera comes into the shaft itself. Slow by distance, never a cut: nothing flashes.
export function shaftGlow(info, cam, wrap) {
  const S = LANDMARKS.shaft, L = info.light, dx = wrap(cam.x - info.x), dz = wrap(cam.z - info.z), far = 1 - smooth(S.near, S.far, Math.hypot(dx, dz));
  if (far <= 0) return 0;
  // the camera's distance from the shaft's axis (from its top to its foot), less the shaft's radius there
  const ax = L.to[0] - L.from[0], ay = L.to[1] - L.from[1], az = L.to[2] - L.from[2], len2 = ax * ax + ay * ay + az * az;
  const px = info.x + dx - L.from[0], py = cam.y - L.from[1], pz = info.z + dz - L.from[2], t = clamp((px * ax + py * ay + pz * az) / len2, 0, 1);
  const off = Math.hypot(px - ax * t, py - ay * t, pz - az * t) - lerp(2.6, 5.5, t);
  return S.glow * far * smooth(S.inside[0], S.inside[1], off);
}

// ---------------------------------------------------------------- the specimen library: each as built in the game, on its own
const ABOUT = {
  coiledancestor: ['The coiled ancestor', 24, [1], 'A colossal stone oarfish wound round a ruined temple tower, its crested head raised over the broken top. One stretch of the coil has fallen and lies on the bed in three pieces: the gap it left is a way through. The 2nd band’s landmark. From the owner’s “Sunken Monuments”.'],
  spiralcolonnade: ['The spiral colonnade', 46, [3], 'Two rows of columns winding inward like the inside of a shell, rising as they close, lintels on top and a beam across every third pair, a carved coil at the heart. The corridor between the rows is the way in; something of the band’s waits at the heart. The 4th band’s landmark (in the dive it is drawn instanced). From the owner’s “Sunken Monuments”.'],
  domedtemple: ['The domed temple', 64, [0], 'A round temple on a stepped podium, its dome broken open on one side; inside, tiers of seats round a dais with the carved coil, chunks of the dome among them. The 1st band’s landmark, lower than as first built so that a fish can use the break. From the owner’s “Sunken Monuments”.'],
};
for (const [id, [name, length, bands, about]] of Object.entries(ABOUT)) {
  register({ id, group: 'Stonework', name, length, bands, about, tintWith: 'stone', role: 'Has no colour of its own: it takes its band’s stone (see Colours of the world). A landmark: one stands in its band.',
    build: () => (id === 'coiledancestor' ? model('ancestor').geo : id === 'domedtemple' ? model('temple').geo : (MODELS.colonnadeWhole ||= spiralColonnade(LANDMARKS.colonnade.K))), material: { stone: true, double: id === 'domedtemple' }, show: { scale: 1, n: 1 } });
}
