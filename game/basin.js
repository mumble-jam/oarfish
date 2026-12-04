// The Keeper's basin on the 3rd band (the swap of 29 Nov; the owner's brief, batch 3 item 3). The Keeper crab came down to the twilight zone as a giant
// (KEEPER_BASIN in world.js: his ground, `scale` 1.4, near the rift; guards.js: his fight, the same blow by blow, scaled). The band keeps its ground
// open (no standing column of its own, no rock, kelp or coral there, and what is laid after the ruins keeps off it); this file lays what lies in it:
// a few ruin fragments (fallen lintel blocks), from a run of numbers of its own, so nothing else in the band moves.
//   NO COLUMNS (since 4 Dec, the job "dome"; the owner's brief of 4 Dec, item 8: 'The crab has no ranged attack, so there is nothing to hide from behind
//   columns, and against its melee you want to flee, not hide. It works fine without them'). Until then six columns stood here: a fish behind one could
//   not be aimed at, and his great claw broke it with a slam. They are gone with their breaking, the line that taught it ('Get clear of the column: it
//   breaks it to reach you.') and the slam aimed at a column; his fight is the same blow by blow otherwise. Their places are still drawn from the basin's
//   run (and dropped), so the fragments lie where they lay. The fragments hide nothing: they are solids he walks round (world.steer), and the fish too.
//   NO LOCKING: nothing here shuts the fish in. He wanders his basin, and the fish can swim out of it whenever it likes (guards.js).
// Every number is in BASIN. The solids are the world's (pushed into world.solids, so the fish, the crab's feet and his steering all know them; all are
// taken out again with the basin).
import * as THREE from 'three';
import { rng } from './geo.js';
import { mesher, dim, tint, alive } from './kit.js';
import { stoneOf, paintOf } from './npc.js';

export const BASIN = {
  seed: 7717, // the basin's own run of numbers (seed * 977 + this)
  columns: { n: 6, from: 5.5, to: 14.5, sep: 6, r: 0.62, h: [3.4, 4.6], tries: 400 }, // where the columns stood until 4 Dec: drawn and dropped (so the fragments lie where they lay)
  fragments: { n: 3, from: 6.5, to: 15.5, sep: 5, len: [2.6, 3.4], tall: [1.6, 2.1], thick: 1.05, tries: 300 },
  clear: { rift: 2, solid: 2.2, edge: 1.2 }, // metres kept from the rift's line (past his `edge`), from the world's own solids, and inside his leash
};

// Where everything stands (pure). world: the band (keeperGround, rift, solids, wrap); seed: the dive's.
export function layBasin(world, seed = 1) {
  const kg = world.keeperGround, G = kg?.ground, rift = world.rift; if (!kg || !G || !rift) return null;
  const B = BASIN, r = rng((((seed | 0) * 977) + B.seed) >>> 0), rr = (a, b) => a + (b - a) * r(), wrap = world.wrap || ((d) => d), T = world.size;
  const solids = (world.solids || []).filter((c) => !c.off);
  const ok = (x, z, pad, list, sep) => rift.in(x, z) < -(G.edge + B.clear.rift + pad) && Math.hypot(x - kg.x, z - kg.z) < G.leash - B.clear.edge
    && solids.every((c) => Math.hypot(wrap(x - c.x), wrap(z - c.z)) > c.r + B.clear.solid + pad) && list.every((o) => Math.hypot(x - o.x, z - o.z) > sep);
  const columns = [], fragments = [], C = B.columns, Fr = B.fragments;
  for (let t = 0; t < C.tries && columns.length < C.n; t++) { const a = r() * Math.PI * 2, d = rr(C.from, C.to), x = kg.x + Math.sin(a) * d, z = kg.z + Math.cos(a) * d, h = rr(C.h[0], C.h[1]), yaw = r() * 6.28;
    if (ok(x, z, C.r, columns, C.sep)) columns.push({ id: columns.length, x, z, h, yaw }); }
  for (let t = 0; t < Fr.tries && fragments.length < Fr.n; t++) { const a = r() * Math.PI * 2, d = rr(Fr.from, Fr.to), x = kg.x + Math.sin(a) * d, z = kg.z + Math.cos(a) * d, len = rr(Fr.len[0], Fr.len[1]), tall = rr(Fr.tall[0], Fr.tall[1]), yaw = r() * 6.28;
    if (ok(x, z, len / 2, [...columns, ...fragments], Fr.sep)) fragments.push({ id: fragments.length, x, z, len, tall, yaw }); }
  return { x: kg.x, z: kg.z, leash: G.leash, columns: [], fragments, size: T, dropped: columns.length }; // (the columns' places are drawn, and dropped)
}

// The basin in the dive: its fragments. hooks: none are called any more (the 'smash' of a column is gone).
export function createBasin(scene, world, plan, hooks = {}, { look = true, band = 2 } = {}) {
  const B = BASIN, T = world.size, root = new THREE.Group(); root.name = 'basin'; scene.add(root);
  const owned = [], own = (o) => { owned.push(o); return o; }, bed = (x, z) => (world.drawn ? world.drawn(x, z) : world.height(x, z));
  const tones = stoneOf(band), paint = paintOf(band), mat = look ? own(alive(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }))) : null;
  const solids = world.solids || [];
  // ---- the fragments: a fallen lintel block on its side, its painted course showing
  const fragments = plan.fragments.map((p) => {
    const y = bed(p.x, p.z) - 0.1, solid = [];
    if (look) { const g = own(block(tones[1] || tones[0], paint, p.len, p.tall, B.fragments.thick)), m = new THREE.Mesh(g, mat); m.position.set(p.x, y, p.z); m.rotation.y = p.yaw; m.castShadow = m.receiveShadow = true; root.add(m); }
    for (const k of [-0.33, 0, 0.33]) { const c = { x: p.x + Math.sin(p.yaw) * p.len * k, z: p.z + Math.cos(p.yaw) * p.len * k, r: B.fragments.thick * 0.62, top: y + p.tall, basin: true }; solids.push(c); solid.push(c); }
    const skirt = world.contact?.add(solid);
    return { ...p, y, top: y + p.tall, solid, skirt };
  });
  const off = { x: 0, z: 0 };
  function update(dt, focus) { // (the copy of the band the fish is in)
    if (focus) { off.x = T * Math.round((focus.x - plan.x) / T); off.z = T * Math.round((focus.z - plan.z) / T); root.position.set(off.x, 0, off.z); }
  }
  function dispose() { for (const o of fragments) o.skirt?.remove(); for (const c of fragments.flatMap((f) => f.solid)) { const i = solids.indexOf(c); if (i >= 0) solids.splice(i, 1); } scene.remove(root); for (const o of owned) o.dispose?.(); }
  const standing = () => 0; // (no columns: kept for the tools that counted them)
  return { plan, columns: [], fragments, update, dispose, root, standing, world };
}

// ---------------------------------------------------------------- the pieces (flat-shaded, a colour at each corner)
function block(stone, paint, len, tall, thick) { const m = mesher(), hl = len / 2, ht = thick / 2, P = (x, y, z) => [x, y, z];
  const box = (y0, y1, cs, sh) => { const c = [P(-ht, y0, -hl), P(ht, y0, -hl), P(ht, y0, hl), P(-ht, y0, hl)], u = c.map((v) => P(v[0] * (y1 > tall * 0.8 ? 0.94 : 1), y1, v[2] * 0.97));
    for (let i = 0; i < 4; i++) m.quad(c[i], c[(i + 1) % 4], u[(i + 1) % 4], u[i], i % 2 ? cs : sh); m.quad(u[3], u[2], u[1], u[0], tint(cs, '#ffffff', 0.08)); };
  box(0, tall * 0.82, stone, dim(stone, 0.82)); box(tall * 0.82, tall, paint, dim(paint, 0.8)); return m.geometry(); }
