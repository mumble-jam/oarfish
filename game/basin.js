// The Keeper's basin on the 3rd band (the swap of 29 Nov; the owner's brief, batch 3 item 3). The Keeper crab came down to the twilight zone as a giant
// (KEEPER_BASIN in world.js: his ground, `scale` 1.4, near the rift; guards.js: his fight, the same blow by blow, scaled). The band keeps its ground
// open (no standing column of its own, no rock, kelp or coral there, and what is laid after the ruins keeps off it); this file lays what stands in it:
// a few columns and ruin fragments to hide behind and to coil round, from a run of numbers of its own, so nothing else in the band moves.
//   NO LOCKING: nothing here shuts the fish in. He wanders his basin, and the fish can swim out of it whenever it likes (guards.js).
//   COVER: a fish behind a standing column (the line from his body to the part of the fish he goes for passes the column) cannot be aimed at: he turns
//     his great claw on the column instead. That blow is his slam, told as every slam is (the claw raised, his eyes on the spot, its footprint lit on the
//     bed), and where it lands it breaks the column; a fish behind it takes the blow's cost only if the claw, as it comes down, reaches it (the slam's own
//     shapes, guards.js). Any slam of his that comes down on a column breaks it too. A broken column is rubble: low, a fish swims over it, and it hides
//     nothing. So cover shrinks as the fight goes on, and every fight looks a bit different. The fragments are lower and do not break: they hide a fish
//     only while it keeps low behind them.
//   What breaks is shown, never flashed (CLAUDE.md, Nothing flashes): the drums tilt and fall over `fall` seconds, outward from the blow, and lie.
// Every number is in BASIN. The solids are the world's (pushed into world.solids, so the fish, the crab's feet and his steering all know them; a
// broken one is lowered to rubble; all are taken out again with the basin).
import * as THREE from 'three';
import { rng, clamp, lerp } from './geo.js';
import { mesher, ringY, dim, tint, alive } from './kit.js';
import { stoneOf, paintOf } from './npc.js';

export const BASIN = {
  seed: 7717, // the basin's own run of numbers (seed * 977 + this)
  columns: { n: 6, from: 5.5, to: 14.5, sep: 6, r: 0.62, h: [3.4, 4.6], drum: 0.82, sides: 10, tries: 400 }, // r: the shaft's radius; drum: each drum's height
  fragments: { n: 3, from: 6.5, to: 15.5, sep: 5, len: [2.6, 3.4], tall: [1.6, 2.1], thick: 1.05, tries: 300 },
  clear: { rift: 2, solid: 2.2, edge: 1.2 }, // metres kept from the rift's line (past his `edge`), from the world's own solids, and inside his leash
  rubble: { top: 0.75, r: 1.25 }, // what a broken column leaves: as high over the bed, as wide (the fish's head keeps 1.5 m off the bed: it swims over)
  hide: 0.35, // a line passing this near a standing column's skin (between him and the fish) is hidden by it
  low: 0.4, // a fragment hides only what is lower than its top less this
  fall: 1.1, // seconds the drums take to come down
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
  return { x: kg.x, z: kg.z, leash: G.leash, columns, fragments, size: T };
}

// The basin in the dive. hooks (main.js): event(kind, at) for 'smash' (a column broken: at its foot).
export function createBasin(scene, world, plan, hooks = {}, { look = true, band = 2 } = {}) {
  const B = BASIN, T = world.size, root = new THREE.Group(); root.name = 'basin'; scene.add(root);
  const owned = [], own = (o) => { owned.push(o); return o; }, bed = (x, z) => (world.drawn ? world.drawn(x, z) : world.height(x, z));
  const tones = stoneOf(band), paint = paintOf(band), mat = look ? own(alive(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }))) : null;
  const C = B.columns, drumGeo = look ? own(drum(tones[0], tones[1], C.r, C.drum)) : null, capGeo = look ? own(capital(tones[2] || tones[0], paint, C.r)) : null;
  const solids = world.solids || [];
  // ---- the columns: a stack of drums under a capital, each drum its own mesh so that it can fall
  const columns = plan.columns.map((p) => {
    const y0 = bed(p.x, p.z) - 0.12, n = Math.max(3, Math.round(p.h / C.drum)), parts = [];
    if (look) { for (let i = 0; i < n; i++) { const m = new THREE.Mesh(drumGeo, mat); m.position.set(p.x, y0 + i * C.drum, p.z); m.rotation.y = p.yaw + i * 0.7; m.castShadow = m.receiveShadow = true; root.add(m); parts.push({ m, i, home: m.position.clone(), q: m.quaternion.clone() }); }
      const cap = new THREE.Mesh(capGeo, mat); cap.position.set(p.x, y0 + n * C.drum, p.z); cap.rotation.y = p.yaw; cap.castShadow = true; root.add(cap); parts.push({ m: cap, i: n, home: cap.position.clone(), q: cap.quaternion.clone(), cap: true }); }
    const solid = { x: p.x, z: p.z, r: C.r + 0.12, top: y0 + n * C.drum + 0.35, basin: true }; solids.push(solid);
    const skirt = world.contact?.add([{ x: p.x, z: p.z, r: C.r, top: y0 + n * C.drum }]); // its soft shadow on the bed (contact.js): it goes when the column is broken
    return { ...p, n, y0, top: solid.top, solid, parts, skirt, standing: true, broken: false, t: 0, away: { x: 0, z: 1 }, lie: [] };
  });
  // ---- the fragments: a fallen lintel block on its side, its painted course showing; they do not break
  const fragments = plan.fragments.map((p) => {
    const y = bed(p.x, p.z) - 0.1, solid = [];
    if (look) { const g = own(block(tones[1] || tones[0], paint, p.len, p.tall, B.fragments.thick)), m = new THREE.Mesh(g, mat); m.position.set(p.x, y, p.z); m.rotation.y = p.yaw; m.castShadow = m.receiveShadow = true; root.add(m); }
    for (const k of [-0.33, 0, 0.33]) { const c = { x: p.x + Math.sin(p.yaw) * p.len * k, z: p.z + Math.cos(p.yaw) * p.len * k, r: B.fragments.thick * 0.62, top: y + p.tall, basin: true }; solids.push(c); solid.push(c); }
    const skirt = world.contact?.add(solid); // (they never break: theirs stays while the basin does)
    return { ...p, y, top: y + p.tall, solid, skirt };
  });
  const off = { x: 0, z: 0 }, wrap = (d) => d - T * Math.round(d / T);
  // what hides `to` from `from` (both in the fish's copy of the band): the nearest standing column (or fragment, for a part low behind it) that the line
  // from one to the other passes within `hide` of its skin, between them; or null
  function hidden(from, to) {
    let best = null, bd = 1e9; const fx = from.x, fz = from.z, dx = to.x - fx, dz = to.z - fz, L2 = dx * dx + dz * dz || 1;
    const test = (cx, cz, r, o) => { const ux = cx - fx, uz = cz - fz, t = (ux * dx + uz * dz) / L2; if (t <= 0.04 || t >= 0.97) return; const px = ux - dx * t, pz = uz - dz * t; if (Math.hypot(px, pz) > r + B.hide) return; const d = t * Math.sqrt(L2); if (d < bd) { bd = d; best = o; } };
    for (const c of columns) if (c.standing) { const cx = fx + wrap(c.x - fx), cz = fz + wrap(c.z - fz); test(cx, cz, c.solid.r, c); }
    for (const f of fragments) if (to.y < f.top - B.low) for (const s of f.solid) { const cx = fx + wrap(s.x - fx), cz = fz + wrap(s.z - fz); test(cx, cz, s.r, f); }
    return best;
  }
  // where a column stands, in the copy of the band nearest `near`
  const at = (c, near) => ({ x: near.x + wrap(c.x - near.x), z: near.z + wrap(c.z - near.z) });
  // a column broken: its solid lowered to rubble now, its drums brought down over `fall` seconds, outward from `from`
  function smash(c, from) {
    if (!c || !c.standing) return false; c.standing = false; c.broken = true; c.t = 0; c.skirt?.remove(); // (no shadow left behind where it stood; the fallen drums have none)
    const p = from ? at(c, from) : c, ax = from ? p.x - from.x : 0, az = from ? p.z - from.z : 1, l = Math.hypot(ax, az) || 1; c.away = { x: ax / l, z: az / l };
    c.solid.top = c.y0 + B.rubble.top; c.solid.r = B.rubble.r;
    c.lie = c.parts.map((q, k) => { const d = 0.6 + k * 0.78 + (k % 2 ? 0.25 : -0.2), side = (k % 3 - 1) * 0.55; const x = c.x + c.away.x * d + c.away.z * side, z = c.z + c.away.z * d - c.away.x * side;
      return { x, z, y: bed(x, z) + (q.cap ? 0.2 : C.r * 0.9), roll: 1.25 + 0.3 * Math.sin(k * 2.3), spin: k * 1.7 + c.id }; });
    hooks.event?.('smash', new THREE.Vector3(p.x + off.x * 0, c.y0, p.z));
    return true;
  }
  const Q = new THREE.Quaternion(), E = new THREE.Euler();
  function update(dt, focus) {
    if (focus) { off.x = T * Math.round((focus.x - plan.x) / T); off.z = T * Math.round((focus.z - plan.z) / T); root.position.set(off.x, 0, off.z); }
    for (const c of columns) { if (!c.broken || c.t >= B.fall + 0.6) continue; c.t += dt; if (!look) continue;
      c.parts.forEach((q, k) => { const L = c.lie[k], start = (k / c.parts.length) * 0.35 * B.fall, e = clamp((c.t - start) / (B.fall * 0.65), 0, 1), s = e * e; // the top first, then the rest, falling faster as they go
        const tilt = Math.sin(s * Math.PI / 2) * L.roll, hx = q.home.x, hz = q.home.z;
        q.m.position.set(lerp(hx, L.x, s), lerp(q.home.y, L.y, s) + Math.sin(e * Math.PI) * 0.25 * (k / c.parts.length), lerp(hz, L.z, s));
        E.set(c.away.z * tilt, q.m.rotation.y, -c.away.x * tilt, 'YXZ'); Q.setFromEuler(E); q.m.quaternion.copy(q.q).premultiply(Q.setFromEuler(E.set(c.away.z * tilt, 0, -c.away.x * tilt))); }); }
  }
  function dispose() { for (const o of [...columns, ...fragments]) o.skirt?.remove(); for (const c of [...columns.map((x) => x.solid), ...fragments.flatMap((f) => f.solid)]) { const i = solids.indexOf(c); if (i >= 0) solids.splice(i, 1); } scene.remove(root); for (const o of owned) o.dispose?.(); }
  const standing = () => columns.filter((c) => c.standing).length;
  return { plan, columns, fragments, hidden, smash, at, update, dispose, root, standing, world };
}

// ---------------------------------------------------------------- the pieces (flat-shaded, a colour at each corner)
function drum(stone, shade, r, h) { const m = mesher(), lo = ringY(0, r, BASIN.columns.sides, { star: 0.9 }), hi = ringY(h * 0.985, r * 0.98, BASIN.columns.sides, { star: 0.9 });
  m.skin([lo, hi], (i, k) => (k % 2 ? stone : dim(shade, 0.9))).cap(hi, [0, 1, 0], tint(stone, '#ffffff', 0.1)).cap(lo, [0, -1, 0], dim(stone, 0.7)); return m.geometry(); }
function capital(stone, paint, r) { const m = mesher(), n = 8, a = ringY(0, r * 1.02, n), b = ringY(0.22, r * 1.45, n), c = ringY(0.3, r * 1.62, 4), d = ringY(0.5, r * 1.62, 4);
  m.skin([a, b], (i, k) => (k % 2 ? stone : dim(stone, 0.85))).cap(b, [0, 1, 0], stone).skin([c, d], (i, k) => (k % 2 ? paint : dim(paint, 0.8))).cap(d, [0, 1, 0], dim(paint, 0.9)).cap(c, [0, -1, 0], dim(stone, 0.7)); return m.geometry(); }
function block(stone, paint, len, tall, thick) { const m = mesher(), hl = len / 2, ht = thick / 2, P = (x, y, z) => [x, y, z];
  const box = (y0, y1, cs, sh) => { const c = [P(-ht, y0, -hl), P(ht, y0, -hl), P(ht, y0, hl), P(-ht, y0, hl)], u = c.map((v) => P(v[0] * (y1 > tall * 0.8 ? 0.94 : 1), y1, v[2] * 0.97));
    for (let i = 0; i < 4; i++) m.quad(c[i], c[(i + 1) % 4], u[(i + 1) % 4], u[i], i % 2 ? cs : sh); m.quad(u[3], u[2], u[1], u[0], tint(cs, '#ffffff', 0.08)); };
  box(0, tall * 0.82, stone, dim(stone, 0.82)); box(tall * 0.82, tall, paint, dim(paint, 0.8)); return m.geometry(); }
