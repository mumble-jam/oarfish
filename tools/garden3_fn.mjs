// The octopus's garden on every band (octo3, 29 Nov), measured in Node with no browser (tools/headless.mjs).
//   node tools/garden3_fn.mjs [worlds] [bands]     e.g. 200 0,1,2,3,4 (bands count from 0)
// What it holds, per band over that many worlds: a garden is laid in every one (and how often the rule had to ease, and by how many steps); how far
// from the start it lies; how far it keeps from the rift, the keeper's ground, the way to the rift, the cleaning station and the start; and, with the
// hunters as foes.js lays them, that no hunter's home lies within its kind's keep-clear (OCTOGARDEN.keep, past the garden's ground), and how many
// worlds had a home moved for it (and of which kinds). The first band must have none moved.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function garden3Audit({ worlds = 200, bands = [0, 1, 2, 3, 4] } = {}) {
  const g = await load(); const [GD, SH, FO] = await Promise.all(['garden.js', 'shells.js', 'foes.js'].map(g.mod)), K = GD.OCTOGARDEN.keep;
  const out = [], fail = [];
  for (const band of bands) {
    const row = { band, worlds: 0, laid: 0, eased: [0, 0, 0, 0], dist: [], worst: { rift: Infinity, keeper: Infinity, way: Infinity, station: Infinity, start: Infinity, home: Infinity }, movedWorlds: 0, moved: {} };
    for (let seed = 1; seed <= worlds; seed++) for (const nursery of band === 0 ? [false, true] : [false]) {
      const { world: w, scene } = g.build(seed, band, { nursery }); row.worlds++; // (the first band with and without the nursery)
      const P = GD.layGarden(w, seed, band, SH.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }));
      if (!P) { fail.push(`band ${band + 1} world ${seed}: no garden`); w.dispose(); continue; }
      row.laid++; row.eased[P.eased]++;
      { const C = GD.OCTOGARDEN.plants.clear; row.plants = (row.plants || 0) + P.plants.length; row.minPlants = Math.min(row.minPlants ?? Infinity, P.plants.length);
        for (const q of P.plants) for (const [tx, tz, tr] of P.things) { const dd = Math.hypot(q.x - tx, q.z - tz) - tr; row.worst.plant = Math.min(row.worst.plant ?? Infinity, dd); if (dd < C.thing - 1e-9) fail.push(`band ${band + 1} world ${seed}: a ${q.kind} ${dd.toFixed(2)} m from a thing he uses`); if (dd < C.low && q.tall > C.lowTall + 1e-9) fail.push(`band ${band + 1} world ${seed}: a ${q.kind} ${q.tall.toFixed(2)} m tall ${dd.toFixed(2)} m from a thing he uses`); }
        if (P.plants.length < 30) fail.push(`band ${band + 1} world ${seed}: only ${P.plants.length} plants`); }
      const d = (x, z) => Math.hypot(w.wrap(x - P.x), w.wrap(z - P.z)), s0 = w.spawn; row.dist.push(d(s0.x, s0.z));
      if (w.rift) row.worst.rift = Math.min(row.worst.rift, -w.rift.in(P.x, P.z) - P.R);
      row.worst.keeper = Math.min(row.worst.keeper, d(w.goal.x, w.goal.z) - P.R); row.worst.start = Math.min(row.worst.start, d(s0.x, s0.z));
      { const gl = Math.hypot(w.wrap(w.goal.x - s0.x), w.wrap(w.goal.z - s0.z)), ux = w.wrap(w.goal.x - s0.x) / gl, uz = w.wrap(w.goal.z - s0.z) / gl, dx = w.wrap(P.x - s0.x), dz = w.wrap(P.z - s0.z), t = Math.max(0, Math.min(gl, dx * ux + dz * uz)); row.worst.way = Math.min(row.worst.way, Math.hypot(dx - ux * t, dz - uz * t) - P.R); }
      for (const st of w.react.stations) row.worst.station = Math.min(row.worst.station, d(st.x, st.z) - P.R);
      const f = FO.createFoes(scene, w, { seed }, {});
      const homes = [...f.biters.filter((b) => !b.pack).map((b) => [b.grade.lay ? 'young' : 'grown', b.home]), ...f.packs.map((pk) => ['mega', pk.home]), ...f.leeches.map((l) => [l.grade.where === 'tip' ? 'swallower' : 'leech', l.home]), ...f.anglers.map((a) => ['angler', a.home]), ...f.hooks.map((h) => ['hook', { x: h.x, z: h.z }]), ...f.mines.map((m) => ['drifter', m.home])];
      for (const [kind, h] of homes) { const gap = d(h.x, h.z) - P.R - K[kind]; row.worst.home = Math.min(row.worst.home, gap); if (gap < 0) fail.push(`band ${band + 1} world ${seed}: a ${kind}'s home ${(-gap).toFixed(1)} m inside its keep-clear`); }
      for (const m of f.moved) row.moved[m.kind] = (row.moved[m.kind] || 0) + 1;
      // (the garden's own moves: a move made for the band's landmark ('landmark:<kind>', landmarks of 30 Nov) or the basin ('basin:<kind>') is theirs, not the
      // garden's; since the temple grew (temple2, 4 Dec) the first band's landmark moves a young Tail-biter or a hook in about one world in ten, on purpose,
      // and test_game's young Tail-biters' check holds where they go. Stale until the full check of 5 Dec, which made it count the garden's alone.)
      const mine = f.moved.filter((m) => !/^(landmark|basin):/.test(m.kind));
      if (mine.length) { row.movedWorlds++; if (band === 0) fail.push(`band 1 world ${seed}: a hunter moved (${mine.map((m) => m.kind)})`); }
      f.dispose(); w.dispose();
    }
    row.dist.sort((a, b) => a - b); out.push(row);
  }
  return { out, fail };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = +(process.argv[2] || 60), bands = (process.argv[3] || '0,1,2,3,4').split(',').map(Number), { out, fail } = await garden3Audit({ worlds: n, bands });
  for (const r of out) { const q = (k) => r.dist[Math.min(r.dist.length - 1, Math.floor(k * r.dist.length))]?.toFixed(1);
    console.log(`band ${r.band + 1}: ${r.laid}/${r.worlds} gardens; eased 0/1/2/3 steps: ${r.eased.join('/')}; from the start ${q(0)} / ${q(0.5)} / ${q(0.999)} m (least / median / most); past its ground: rift ${r.worst.rift.toFixed(1)}, keeper's ground ${r.worst.keeper.toFixed(1)}, the way ${r.worst.way.toFixed(1)}, station ${r.worst.station.toFixed(1)} m (least); hunters' homes at least ${r.worst.home.toFixed(1)} m past their keep-clear; worlds with a home moved ${r.movedWorlds} (${JSON.stringify(r.moved)}); plants ${Math.round(r.plants / r.laid)} a garden (least ${r.minPlants}), none nearer what he uses than ${r.worst.plant.toFixed(2)} m`); }
  console.log(fail.length ? fail.slice(0, 40).join('\n') : 'all held');
  process.exit(fail.length ? 1 : 0);
}
