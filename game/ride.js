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
// The choice is the world's (one place per world and seed, kept in `CHOSEN`): the Workbench's currents switch does not enter it, so with
// the switch off the band is still judged on entering it (the laying is then made and not used).
import * as THREE from 'three';
import { LANDMARKS } from './landmarks.js';
import { currentsOn, layBand, prove } from './currents.js';
import { layGarden } from './garden.js';
import { shellSpots } from './shells.js';
import { createFoes } from './foes.js';

export const RIDE = {
  tries: 12, // spots laid in full at most, after the first (world 11 of 60 takes its 7th: 6 tried)
};

const CHOSEN = new Map(); // `${seed}|${floor}` -> the spot taken (-1: left out): a band built again in the same page goes straight to it

// what the currents laid round the band as it stands come to: { ok, plan, extras, zones, rides, why }
// full: also the 1 m proof and his own ground (asked of a spot after the first, never of the first)
export function judge(world, seed, floor, { full = false } = {}) {
  const shells = shellSpots(world, { seed, floor, count: world.hall ? 2 : 3 }), garden = layGarden(world, seed, floor, shells);
  const hooks = world.ownRun(() => { const f = createFoes(new THREE.Scene(), world, { seed }, {}), h = f.hooks.map((k) => ({ x: k.x, z: k.z })); f.dispose(); return h; });
  const extras = { garden, shells, hooks }, plan = layBand(world, seed, floor, extras);
  const out = { plan, extras, zones: plan.zones?.real ?? plan.zones?.n ?? 0, rides: (plan.rides || []).length, ok: false, why: null };
  if (!plan.proved) { out.why = 'no laying proved'; return out; }
  if (!out.rides) { out.why = 'no ride'; return out; }
  if (full) { // (the cheap ones first: his own ground, then the 1 m proof)
    const lm = world.landmark; if (lm) {
      for (const [gx, gz, r] of lm.ground) for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) { if (dx * dx + dz * dz > r * r) continue; const v = plan.field.at(gx + dx, gz + dz); if (v.tier === 'strong' && v.k > 0.05) { out.why = 'strong water on his ground'; return out; } }
      const gp = lm.gap; if (gp) for (let d = -4; d <= 4; d += 0.5) { const v = plan.field.at(gp.x + gp.tx * d, gp.z + gp.tz * d); if (v.speed > 0.05) { out.why = 'moving water in his gap'; return out; } }
    }
    const res = prove(plan, world, { cell: 1, extras }); if (!res.ok) { out.why = res.fail.join('; '); return out; }
  }
  out.ok = true; return out;
}

// createWorld (world.js) is this, with the band's builder: on the 2nd band it settles where the ancestor stands
export function settleAncestor(scene, opts, build) {
  const floor = opts.floor ?? 0, seed = opts.seed ?? 1;
  if (LANDMARKS.of[floor] !== 'ancestor' || !currentsOn(floor) || opts.landmarks === false || opts.ancestor !== undefined) return build(scene, opts);
  const key = `${seed}|${floor}`;
  if (CHOSEN.has(key)) { const k = CHOSEN.get(key); const w = build(scene, { ...opts, ancestor: k }); w.ride = { pick: k, known: true }; return w; }
  const t0 = performance.now(), tried = [];
  const w0 = build(scene, opts);
  if (!w0.landmark || !w0.rift || w0.hall) { CHOSEN.set(key, 0); return w0; }
  const j0 = judge(w0, seed, floor); tried.push({ pick: 0, ok: j0.ok, rides: j0.rides, zones: j0.zones, why: j0.why, ms: Math.round(performance.now() - t0) });
  if (j0.ok) { CHOSEN.set(key, 0); w0.ride = { seed, band: floor, pick: 0, plan: j0.plan, extras: j0.extras, tried, ms: tried[0].ms }; return w0; }
  w0.dispose();
  let laid = 0;
  for (let k = 1; laid < RIDE.tries; k++) {
    const t = performance.now(), w = build(scene, { ...opts, ancestor: k });
    if (!w.landmark) { w.dispose(); break; } // (past his last spot)
    laid++; const j = judge(w, seed, floor, { full: true });
    tried.push({ pick: k, ok: j.ok, rides: j.rides, zones: j.zones, why: j.why, ms: Math.round(performance.now() - t) });
    if (j.ok) { CHOSEN.set(key, k); w.ride = { seed, band: floor, pick: k, plan: j.plan, extras: j.extras, tried, ms: Math.round(performance.now() - t0) }; return w; }
    w.dispose();
  }
  const w = build(scene, { ...opts, ancestor: -1 }); CHOSEN.set(key, -1); // no spot keeps the ride and every rule: he is left out of this band
  w.ride = { pick: -1, tried, ms: Math.round(performance.now() - t0) }; return w;
}
