// What a plan of a band is drawn from: one band of one world, built in Node (tools/headless.mjs), as plain numbers. Used by tools/shot_map.mjs (the
// drawing) and tools/world_plans.mjs (the scores). `extra(world, out, game)`, if given, is called with the world before it is thrown away.
//   const s = await survey(game, seed, band, { nursery, noCurrents, extra })
export const NATURAL = /^(rock|kelp|stag|finger|table|tuft|pebble|star|brittle|urchin|clam|brain|seaFan|sponge|anemone|lily|glass|worms|lantern|pen|giantKelp|coralHead|seaRod)$/;
// (the job "solid", 5 Dec) the dressing standing in a laid thing's solid, as world_edit's `overlaps` has counted it since the freeze (a standing solid
// 0.5 m or more across, the foot 0.25 m inside its circle and under its top), less what the world allows on purpose (world.js DRESS.allowed: what
// took root on the stonework, `world.dressGrown`; a rock that stops the fish, which is layout; a coral head, which is solid itself)
export function dressingThrough(w, solids, wrap) {
  const grown = new Set((w.dressGrown || []).map(([x, z]) => `${x},${z}`)), rocks = new Set(solids.filter((c) => c.top === undefined).map((c) => `${c.x},${c.z}`));
  const standing = solids.filter((c) => c.thing && c.top !== undefined && c.r >= 0.5), out = [];
  for (const p of w.pieces()) { if (!NATURAL.test(p.name) || p.name === 'coralHead' || grown.has(`${p.x},${p.z}`) || (p.name === 'rock' && rocks.has(`${p.x},${p.z}`))) continue;
    for (const c of standing) if (Math.hypot(wrap(p.x - c.x), wrap(p.z - c.z)) < c.r - 0.25 && p.y < c.top) { out.push(`${p.name} in ${c.thing}`); break; } }
  return out;
}
export const LOW = /^(flag|rubble|shard|coin)$/; // stone that lies and does not stand: paving, rubble, sherds, coin
// the ground a piece covers: the corners of its model, sized, turned and put in its place, seen from above, and the outline round them
export function footprint(THREE, p) {
  const q = new THREE.Quaternion(...p.turn), v = new THREE.Vector3(), pts = [];
  for (const i of [0, 3]) for (const j of [1, 4]) for (const k of [2, 5]) { v.set(p.box[i] * p.sx, p.box[j] * p.sy, p.box[k] * p.sz).applyQuaternion(q); pts.push([p.x + v.x, p.z + v.z]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (list) => { const h = []; for (const pt of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], pt) <= 0) h.pop(); h.push(pt); } h.pop(); return h; };
  return [...half(pts), ...half([...pts].reverse())].flat().map((n) => +n.toFixed(2));
}
// everything the plan needs from one world, as plain numbers
export async function survey(game, seed, band, { nursery = false, noCurrents = false, extra = null, build = {} } = {}) { // (build: more for the band's builder: a frozen band's `layout` and `ancestor`, tools/shot_map.mjs --frozen)
  const from = game.ref || null, { THREE } = game, { scene, world: w, size, spawn, solids, sites } = game.build(seed, band, { nursery: nursery && band === 0, ...build });
  const [Shells, Foes, Guards] = await Promise.all(['shells.js', 'foes.js', 'guards.js'].map(game.mod)), r = w.rift, F = w.floor, P = w.pieces();
  const shells = Shells.createShellField(scene, w, { mesh: () => new THREE.Object3D(), glow: null }, { seed, floor: band, count: w.hall ? 2 : 3, types: Shells.SHELL_TYPES }).items;
  const foes = Foes.createFoes(scene, w, { seed }, {}), seat = (list, pos) => list.map((o) => { const p = pos(o); return [p.x, p.z]; });
  const lines = r && (() => { const at = (u, a) => [r.x + r.tx * u + r.nx * (a + r.mid(u)), r.z + r.tz * u + r.nz * (a + r.mid(u))], ring = (inset) => { const near = [], far = [];
    for (let u = -r.half; u <= r.half + 1e-6; u += 0.5) { const half = r.w(u) - inset; if (half > 0) { near.push(at(u, -half)); far.push(at(u, half)); } } return [...near, ...far.reverse()]; };
    return { edge: ring(0), ledge: ring(r.ledge), drop: ring(r.wall) }; })();
  const kgr = w.keeperGround; // (since the swap of 29 Nov: the first band's the Mason's ground, his den and refuges within 12.5 m of its middle; the 3rd band's the Keeper's basin, his leash)
  const keeper = !r ? null : kgr ? { x: kgr.x, z: kgr.z, r: band === 0 ? 12.5 : kgr.ground.leash, walks: true } : { x: r.x, z: r.z, r: 0, walks: false };
  const wild = P.filter((p) => NATURAL.test(p.name)), built = P.filter((p) => !NATURAL.test(p.name) && !/^(mural|fragment|station)$/.test(p.name));
  const out = { title: `Band ${band + 1} · ${F.name} · seed ${seed}${nursery && band === 0 ? ' · the dive that opens in the nursery' : ''}`, from: from ? `as it was at ${game.name}` : 'as it is in this folder', size, spawn: [spawn.x, spawn.z], goal: [w.goal.x, w.goal.z, w.goal.kind], fog: F.fog[1], home: Math.min(F.home || size, size),
    way: Math.hypot(w.goal.x - spawn.x, w.goal.z - spawn.z), lines, keeper, nurse: w.nursery && { hoops: w.nursery.hoops.map((h) => [h.x, h.z]), jar: [w.nursery.jar.x, w.nursery.jar.z] }, // the nursery's way: start, hoops, jar hall: w.hall && [w.hall.x, w.hall.z, w.hall.R], nest: band === 0 && !nursery ? { yaw: game.W.NEST.yaw } : null,
    sites: sites.map(([x, z, rad, what]) => [x, z, rad, what ? 1 : 0]), solids: solids.filter((c) => !c.off && !c.dome).map((c) => [c.x, c.z, c.r]), // (`dome`: the coiled ancestor's coil over the band's ceiling and his head, solid since the dome of 4 Dec: tools/dome_fn.mjs)
    wild: wild.map((p) => [+p.x.toFixed(2), +p.z.toFixed(2)]), built: built.filter((p) => !LOW.test(p.name)).map((p) => footprint(THREE, p)), low: built.filter((p) => LOW.test(p.name)).map((p) => footprint(THREE, p)),
    swarms: w.schools.filter((s) => !s.of).map((s) => [s.hx, s.hz, s.n, s.kind || '']), puzzles: w.react.puzzles.map((p) => ({ kind: p.kind, x: p.x, z: p.z, cx: p.cache.x, cz: p.cache.z, hoops: (p.hoops || []).map((h) => [h.x, h.z]) })),
    fragments: w.react.fragments.map((f) => [f.x, f.z]), shells: shells.map((it) => [it.x, it.z]), jars: w.urns.map((u) => [u.x, u.z]), mural: w.react.mural && [w.react.mural.x, w.react.mural.z, w.react.mural.yaw], stations: w.react.stations.map((s) => [s.x, s.z]),
    leeches: foes.leeches.map((l) => [l.home.x, l.home.z, l.grade?.look === 'swallower' ? 1 : 0]), // the Leeches' homes, by grade (foes.js, LEECHES)
    landmark: w.landmark && { name: { temple: 'Domed temple', ancestor: 'Coiled ancestor', colonnade: 'Spiral colonnade' }[w.landmark.kind] || w.landmark.kind, x: w.landmark.x, z: w.landmark.z, ground: w.landmark.ground, solids: (w.landmark.made?.solids || []).filter((c) => !c.dome).map((c) => [c.x, c.z, c.r]) }, // the band's landmark (landmarks.js): its ground and what of it is solid
    // the octopus's garden (octo3: one on every band, foes.js keeps the hunters' homes clear of it): its ground, and how far each kind of hunter's home keeps from it
    garden: foes.garden && await (async () => { const { OCTOGARDEN } = await game.mod('garden.js'); const K = OCTOGARDEN.keep || {}, kinds = new Set([...foes.biters.filter((b) => !b.pack).map((b) => (b.grade?.lay ? 'young' : 'grown')), ...(foes.packs || []).map(() => 'mega'), ...foes.leeches.map((l) => (l.grade?.look === 'swallower' ? 'swallower' : 'leech')), ...foes.anglers.map(() => 'angler'), ...foes.hooks.map(() => 'hook'), ...foes.mines.map(() => 'drifter')]);
      const rings = {}; for (const k of kinds) if (K[k] !== undefined) (rings[K[k]] ||= []).push(k); return { x: foes.garden.x, z: foes.garden.z, R: foes.garden.R, rings: Object.entries(rings).map(([d, ks]) => [+d, ks]), moved: (foes.moved || []).map((m) => [...m.from, ...m.to, m.kind]) }; })(),
    young: foes.biters.filter((b) => b.grade?.lay).map((b) => [b.home.x, b.home.z, 16 + b.grade.sense]), // the first band's young Tail-biters, and how far from home they can reach (they wander 16 m; foes.js)
    hunters: [...seat(foes.hooks, (h) => h), ...seat(foes.biters.filter((b) => !b.grade?.lay), (b) => b.home), ...seat(foes.anglers, (a) => a.home), ...seat(foes.mines, (m) => m.home), ...seat(foes.leeches, (l) => l.home)],
    bloom: w.bloom && await (async () => { const { BLOOM } = await game.mod('bloom.js'), b = w.bloom, N = BLOOM.nettle, k = N.train * Math.cos(N.sag); // the bloom water (bloom.js): its bells, its nettles and their trains, the squid's home
      return { x: b.x, z: b.z, R: b.R, bells: b.bells.map((q) => [q.x, q.z]), nettles: b.nettles.map((n) => [n.x, n.z, n.x + b.cur.x * k, n.z + b.cur.z * k]), home: [b.home.x, b.home.z], squid: BLOOM.squid.n }; })(),
    quiet: w.quiet && (() => { const q = w.quiet, P2 = (o) => [o.x, o.z], g = (p) => ({ x: p.gate.x, z: p.gate.z, yaw: p.gate.yaw, span: p.gate.span });
      return { sand: { ...P2(q.sandflat), R: q.sandflat.R, meadow: [q.sandflat.meadow.x, q.sandflat.meadow.z, q.sandflat.meadow.r], tables: q.sandflat.tables.map(P2), burrows: q.sandflat.burrows.map(P2), puffer: [q.sandflat.puffer.x, q.sandflat.puffer.z, q.sandflat.puffer.r], gate: g(q.sandflat) },
        reef: { ...P2(q.reef), R: q.reef.R, station: [q.reef.station.x, q.reef.station.z, q.reef.station.r], heads: q.reef.heads.map((h) => [h.x, h.z, h.r]), rods: q.reef.rods.map(P2), grow: q.reef.grow.map((o) => [o.x, o.z, o.order]), gate: g(q.reef) },
        kelp: { axis: q.kelpwood.axis, lanes: q.kelpwood.lanes.map((l) => l.points), clearing: [q.kelpwood.clearing.x, q.kelpwood.clearing.z, q.kelpwood.clearing.r], nook: [q.kelpwood.nook.x, q.kelpwood.nook.z, q.kelpwood.nook.r], gate: g(q.kelpwood), mid: P2(q.kelpwood), R: q.kelpwood.R },
        columns: q.colonnade.map((c) => [c.x, c.z, c.state, c.toward]) }; })(),
    // the currents (currents.js), laid as the page lays them: with the garden, the shells and the hooks
    currents: noCurrents ? null : await (async () => { let CU; try { CU = await game.mod('currents.js'); } catch { return null; } if (!CU.layBand || !CU.currentsOn(band) || !r) return null;
      const GD = await game.mod('garden.js'), sh = Shells.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }), plan = CU.layBand(w, seed, band, { garden: GD.layGarden(w, seed, band, sh), shells: sh, hooks: foes.hooks.map((h) => ({ x: h.x, z: h.z })) });
      return { list: plan.list.map((c) => ({ id: c.id, kind: c.kind, tier: c.tier, half: c.half, pts: c.pts, x: c.x, z: c.z, r0: c.r0, r1: c.r1 })), rides: (plan.rides || []).map((q) => ({ id: q.id, x: q.x, z: q.z, from: q.from })), wants: plan.wants, vents: plan.vents, cache: plan.cache, attempt: plan.attempt,
        zones: { N: plan.zones.N, cell: plan.zones.cell, n: plan.zones.n, lab: Array.from(plan.zones.lab) } }; })(),
    count: { pieces: P.length, wild: wild.length, solid: solids.filter((c) => !c.dome).length, fish: w.schools.reduce((a, s) => a + s.n, 0), perKm2: Math.round(wild.length / ((size * size) / 1000)) } };
  if (extra) await extra(w, out, game);
  w.dispose(); return out;
}
