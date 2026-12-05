// The coiled ancestor never costs the 2nd band its ride (the owner's call, 30 Nov: move him).
// The ancestor (landmarks.js) is placed first and the band's currents (currents.js) are laid round him; where he stands can leave the currents
// with no ride (a current that carries a fish from beside a place the dive needs down to the rift: `routes`), as in world 11 of 60. So his spots
// are handed out in ranked order (layLandmark's `pick`: 0 the one the rule takes, then the next by the same score, each `spread` metres from
// those before it) and he takes the first with which the currents, laid round him, keep a ride and every rule (a) to (f).
//
// THE COMMON CASE COSTS NOTHING MORE: the band is built with his first spot, as always, and judged with the very laying the page would make on
// its first frame (the same garden, shells and hooks: the hooks are drawn from a copy of the band's run, `world.ownRun`, so the page's own
// hunters still come out where they always did); that plan is kept on the world (`world.ride.plan`) and `layBand` hands it back to the page
// instead of laying it again. A first spot with a ride is kept whatever else it does: every world that had a ride comes out as it was.
// THE RARE CASE: the band is built again with each next spot, until one passes; each is first put to a cheap test that every spot with a ride
// must pass (`judge`, below: see RIDE.quick), and only then laid in full and proved on the page's grid and again on the 1 m grid of
// tools/currents_fn.mjs (every rule), with no strong water on his ground and no moving water in his gap. At most `RIDE.tries` spots are laid
// in full; if none passes he is LEFT OUT of that band (`ancestor: -1`) rather than break a rule or lose the ride.
// The choice is the world's (one place per world and seed, kept in `CHOSEN`): the Workbench's currents switch does not enter it.
//
// AHEAD OF TIME (30 Nov, branch ridefast): judging a band where his first spot fails took seconds (world 11: 6 to 8 s), and it was paid on the way
// down. So the page settles the 2nd band while the fish is still in the 1st: `settleAhead` (main.js asks for it every frame of the 1st band
// once the dive's first `RIDE.ahead.after` seconds are past, and not while a keeper is fought, a title card shows or the idle show runs) runs
// the very same choice (`chooseSteps`: the band built and judged in throwaway worlds of its own) `RIDE.ahead.slice` milliseconds a frame
// (steps.js: every builder on the way, world.js, landmarks.js, garden.js, currents.js, is a generator that yields between small pieces of
// itself). When it is done his spot is in CHOSEN and the plan the band was judged with is kept (`READY`): entering the band builds it once,
// with that spot, and the first frame is handed that plan, so nothing is laid on the way down, with the switch on or off. If the fish gets
// there first (a quick descent, the Workbench's jump), the rest of the choice is run at once, as it always was (`late`). A band built with
// no choice under way (the tools in Node) is settled at once in place, as before (`settleNow`). tools/ride_ahead.mjs proves the two agree.
import * as THREE from 'three';
import { LANDMARKS, model as landmarkModel } from './landmarks.js';
import { currentsOn, layBandSteps, proveSteps } from './currents.js';
import { layGardenSteps } from './garden.js';
import { shellSpots } from './shells.js';
import { createFoes } from './foes.js';
import { geometry, NPC } from './npc.js';
import { drain, slices } from './steps.js';
import { CONTACT } from './contact.js';

export const RIDE = {
  tries: 12, // spots laid in full at most, after the first (world 11 of 60 takes its 7th: 6 tried)
  ahead: { after: 6, slice: 3 },
  warm: ['biter', 'drifter', 'leech', 'cleaner'], // models the 2nd band makes and the 1st does not: made with the 1st band (as the dive is made), not in a slice // the choice ahead (main.js): not in the dive's first `after` seconds; `slice` ms of a frame at most (one piece may run over)
};

const CHOSEN = new Map(); // `${seed}|${floor}` -> the spot taken (-1: left out): a band built again in the same page goes straight to it
const READY = new Map(); // `${seed}|${floor}` -> { plan, extras, tried, ms, ahead }: the choice made ahead, its plan handed to the band once
const JOBS = new Map(); // `${seed}|${floor}` -> the choice under way (one at a time: a new dive's drops the last's)
const keyOf = (seed, floor) => `${seed}|${floor}`;
export const chosenAncestor = (seed, floor) => CHOSEN.get(keyOf(seed, floor));
export const primeAncestor = (seed, floor, k) => { const key = keyOf(seed, floor); if (!CHOSEN.has(key)) CHOSEN.set(key, k); }; // (freeze: a frozen 2nd band says where he stands; the work ahead then only lays its currents, as for a second dive) // (freeze: which of his spots the 2nd band of a seed took, for the frozen file)
const applies = (opts) => LANDMARKS.of[opts.floor ?? 0] === 'ancestor' && currentsOn(opts.floor ?? 0) && opts.landmarks !== false && opts.ancestor === undefined;

// what the currents laid round the band as it stands come to: { ok, plan, extras, zones, rides, why }
// full: also the 1 m proof and his own ground (asked of a spot after the first, never of the first)
export function judge(world, seed, floor, o = {}) { return drain(judgeSteps(world, seed, floor, o)); }
export function* judgeSteps(world, seed, floor, { full = false } = {}) {
  const shells = shellSpots(world, { seed, floor, count: world.hall ? 2 : 3 }), garden = yield* layGardenSteps(world, seed, floor, shells); yield;
  const hooks = world.ownRun(() => { const f = createFoes(new THREE.Scene(), world, { seed, garden }, {}), h = f.hooks.map((k) => ({ x: k.x, z: k.z })); f.dispose(); return h; }); yield; // (the garden handed over: foes.js lays the same plan)
  const extras = { garden, shells, hooks }, plan = yield* layBandSteps(world, seed, floor, extras);
  const out = { plan, extras, zones: plan.zones?.real ?? plan.zones?.n ?? 0, rides: (plan.rides || []).length, ok: false, why: null };
  if (!plan.proved) { out.why = 'no laying proved'; return out; }
  if (!out.rides) { out.why = 'no ride'; return out; }
  if (full) { // (the cheap ones first: his own ground, then the 1 m proof)
    const lm = world.landmark; if (lm) {
      for (const [gx, gz, r] of lm.ground) { yield; for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) { if (dx * dx + dz * dz > r * r) continue; const v = plan.field.at(gx + dx, gz + dz); if (v.tier === 'strong' && v.k > 0.05) { out.why = 'strong water on his ground'; return out; } } }
      const gp = lm.gap; if (gp) for (let d = -4; d <= 4; d += 0.5) { const v = plan.field.at(gp.x + gp.tx * d, gp.z + gp.tz * d); if (v.speed > 0.05) { out.why = 'moving water in his gap'; return out; } }
    }
    const res = yield* proveSteps(plan, world, { cell: 1, extras }); if (!res.ok) { out.why = res.fail.join('; '); return out; }
  }
  out.ok = true; return out;
}

// createWorld (world.js) is this, with the band's builder (and the same builder as a run of steps): on the 2nd band it settles where the
// ancestor stands
export function settleAncestor(scene, opts, build) {
  const floor = opts.floor ?? 0, seed = opts.seed ?? 1;
  if (floor === 0 && opts.landmarks !== false) { landmarkModel('ancestor'); for (const id of RIDE.warm) if (NPC[id]) geometry(id); } // (made once, with the 1st band, as the dive is made: the slices ahead would otherwise build each in one piece of up to tens of ms)
  if (!applies(opts)) return build(scene, opts);
  const key = keyOf(seed, floor);
  if (!CHOSEN.has(key)) { const job = JOBS.get(key); if (!job) return settleNow(scene, opts, build); job.late = true; job.finish(); } // (the fish got there first: the rest at once)
  else if (JOBS.has(key)) JOBS.delete(key); // (a second dive's plan not yet ready: laid on the band's first frame, as before, not twice)
  const k = CHOSEN.get(key), got = READY.get(key); READY.delete(key);
  const w = build(scene, { ...opts, ancestor: k }); // (k 0 is the band as built with no ancestor asked: his first spot)
  w.ride = got ? { seed, band: floor, pick: k, plan: got.plan, extras: got.extras, tried: got.tried, ms: got.ms, ahead: got.ahead } : { pick: k, known: true };
  return w;
}

// The same, as a run of steps (perf2, 5 Dec: main.js's new descent builds the 1st band a few milliseconds a frame behind the water's fade). Where no
// choice is to be made (every band but the ancestor's) it is the band's own builder run as steps, yielding where it yields; where one is, the choice
// and the build are made as settleAncestor makes them, in one piece. Drained at once it is settleAncestor to the letter
export function* settleAncestorSteps(scene, opts, steps) {
  const floor = opts.floor ?? 0;
  if (!applies(opts)) {
    if (floor === 0 && opts.landmarks !== false) { landmarkModel('ancestor'); for (const id of RIDE.warm) if (NPC[id]) geometry(id); } // (as settleAncestor: made once, with the 1st band)
    return yield* steps(scene, opts);
  }
  return settleAncestor(scene, opts, (sc, o) => drain(steps(sc, o)));
}

// the choice made at once, in the band itself (as it was before the choice could be made ahead: the tools in Node, a band built with none under way)
function settleNow(scene, opts, build) {
  const floor = opts.floor ?? 0, seed = opts.seed ?? 1, key = keyOf(seed, floor);
  const t0 = performance.now(), tried = [];
  opts = { ...opts, bake: false }; const kept = (w) => { w.contact?.set(CONTACT.on); return w; }; // (contact shadows: worked out once, on the band kept, not on those judged and thrown away)
  const w0 = build(scene, opts);
  if (!w0.landmark || !w0.rift || w0.hall) { CHOSEN.set(key, 0); return kept(w0); }
  const j0 = judge(w0, seed, floor); tried.push({ pick: 0, ok: j0.ok, rides: j0.rides, zones: j0.zones, why: j0.why, ms: Math.round(performance.now() - t0) });
  if (j0.ok) { CHOSEN.set(key, 0); w0.ride = { seed, band: floor, pick: 0, plan: j0.plan, extras: j0.extras, tried, ms: tried[0].ms }; return kept(w0); }
  w0.dispose();
  let laid = 0;
  for (let k = 1; laid < RIDE.tries; k++) {
    const t = performance.now(), w = build(scene, { ...opts, ancestor: k });
    if (!w.landmark) { w.dispose(); break; } // (past his last spot)
    laid++; const j = judge(w, seed, floor, { full: true });
    tried.push({ pick: k, ok: j.ok, rides: j.rides, zones: j.zones, why: j.why, ms: Math.round(performance.now() - t) });
    if (j.ok) { CHOSEN.set(key, k); w.ride = { seed, band: floor, pick: k, plan: j.plan, extras: j.extras, tried, ms: Math.round(performance.now() - t0) }; return kept(w); }
    w.dispose();
  }
  const w = build(scene, { ...opts, ancestor: -1 }); CHOSEN.set(key, -1); // no spot keeps the ride and every rule: he is left out of this band
  w.ride = { pick: -1, tried, ms: Math.round(performance.now() - t0) }; return kept(w);
}

// The same choice as settleNow, as a run of steps, in worlds of its own (each built into a scene of its own that is never drawn, and thrown
// away): { pick, plan, extras, tried, ms }. `steps`: the band's builder as a run of steps (world.js buildBandSteps)
export function* chooseSteps(opts, steps) {
  opts = { ...opts, bake: false }; // (never drawn: no contact shadows worked out)
  const floor = opts.floor ?? 0, seed = opts.seed ?? 1, scene = new THREE.Scene(), tried = [];
  let spent = 0, t = performance.now(); const lap = () => { const n = performance.now(), d = n - t; t = n; return d; }; // (time in the steps only, not between frames)
  const timed = function* (it) { let r = { value: undefined }; for (;;) { spent += lap(); yield r.value; lap(); r = it.next(); if (r.done) return r.value; } }; // (counts only the pieces' own time)
  const w0 = yield* timed(steps(scene, opts));
  if (!w0.landmark || !w0.rift || w0.hall) { w0.dispose(); spent += lap(); return { pick: 0, plan: null, extras: null, tried, ms: Math.round(spent) }; }
  let s0 = spent; const j0 = yield* timed(judgeSteps(w0, seed, floor)); w0.dispose(); spent += lap();
  tried.push({ pick: 0, ok: j0.ok, rides: j0.rides, zones: j0.zones, why: j0.why, ms: Math.round(spent) });
  if (j0.ok) return { pick: 0, plan: j0.plan, extras: j0.extras, tried, ms: Math.round(spent) };
  let laid = 0;
  for (let k = 1; laid < RIDE.tries; k++) {
    s0 = spent; const w = yield* timed(steps(scene, { ...opts, ancestor: k }));
    if (!w.landmark) { w.dispose(); break; }
    laid++; const j = yield* timed(judgeSteps(w, seed, floor, { full: true })); w.dispose(); spent += lap();
    tried.push({ pick: k, ok: j.ok, rides: j.rides, zones: j.zones, why: j.why, ms: Math.round(spent - s0) });
    if (j.ok) return { pick: k, plan: j.plan, extras: j.extras, tried, ms: Math.round(spent) };
  }
  return { pick: -1, plan: null, extras: null, tried, ms: Math.round(spent) };
}
// A band already chosen in this page (a second dive in the same world: the same seed) has its spot, but its plan was handed to the first dive and
// is gone: the band as built with that spot is laid again ahead, in a world of its own, as the first dive's was (upkeep, 4 Dec: the second dive
// paid about 1.5 s on its first frame in the 2nd band). The spot is not chosen again: the laying is the one the page would make
export function* planSteps(opts, steps, pick) {
  opts = { ...opts, bake: false }; const floor = opts.floor ?? 0, seed = opts.seed ?? 1, scene = new THREE.Scene();
  let spent = 0, t = performance.now(); const lap = () => { const n = performance.now(), d = n - t; t = n; return d; };
  const timed = function* (it) { let r = { value: undefined }; for (;;) { spent += lap(); yield r.value; lap(); r = it.next(); if (r.done) return r.value; } };
  const w = yield* timed(steps(scene, { ...opts, ancestor: pick }));
  if (!w.landmark || !w.rift || w.hall) { w.dispose(); spent += lap(); return { pick, plan: null, extras: null, tried: [], ms: Math.round(spent) }; }
  const j = yield* timed(judgeSteps(w, seed, floor)); w.dispose(); spent += lap();
  return { pick, plan: j.plan, extras: j.extras, tried: [], ms: Math.round(spent), again: true };
}

// the choice for a band, made ahead (main.js, through world.js aheadOf): the job under way for it (made the first time it is asked for;
// a job for another band or seed is dropped), or null where there is nothing to choose or it is chosen. job.step(ms) runs it on; when it
// is done its spot is in CHOSEN and its plan in READY, for settleAncestor
export function settleAhead(opts, steps) {
  const floor = opts.floor ?? 0, seed = opts.seed ?? 1, key = keyOf(seed, floor);
  if (!applies(opts) || (CHOSEN.has(key) && (READY.has(key) || CHOSEN.get(key) < 0))) return null;
  let job = JOBS.get(key);
  if (!job) {
    for (const k of JOBS.keys()) JOBS.delete(k); for (const k of READY.keys()) if (k !== key) READY.delete(k); // (one at a time: what another dive left is dropped)
    const again = CHOSEN.has(key), run = slices(again ? planSteps(opts, steps, CHOSEN.get(key)) : chooseSteps(opts, steps)), t0 = performance.now();
    job = { key, seed, floor, late: false, started: t0, frames: 0, worst: 0, times: [], stats: run.stats, // (times: what each frame's slice took, ms, for the checks)
      step(ms) { if (run.done) return true; const t = performance.now(); run.step(ms); const d = performance.now() - t; job.frames++; job.worst = Math.max(job.worst, d); if (job.times.length < 20000) job.times.push(d); if (run.done) job.land(); return run.done; },
      finish() { const t = performance.now(); run.finish(); job.lateMs = performance.now() - t; job.land(); },
      land() { if (job.landed) return; job.landed = true; const r = run.value; CHOSEN.set(key, r.pick); JOBS.delete(key);
        job.wall = performance.now() - t0; job.result = r;
        READY.set(key, { plan: r.plan, extras: r.extras, tried: r.tried, ms: r.ms, ahead: { frames: job.frames, worst: +job.worst.toFixed(2), piece: +run.stats.longest.toFixed(2), at: run.stats.at, spent: Math.round(run.stats.spent), wall: Math.round(job.wall), late: job.late, lateMs: job.lateMs && Math.round(job.lateMs) } }); },
      get done() { return run.done; } };
    JOBS.set(key, job);
  }
  return job;
}
// for the checks and tools: what is chosen, ready and under way
export const rideState = (seed, floor = 1) => { const key = keyOf(seed, floor); return { chosen: CHOSEN.has(key) ? CHOSEN.get(key) : null, ready: READY.has(key) ? READY.get(key) : null, job: JOBS.get(key) || null }; };
export const forget = () => { CHOSEN.clear(); READY.clear(); JOBS.clear(); }; // (the tools: choose again, as a fresh page would)
