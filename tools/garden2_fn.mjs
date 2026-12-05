// The garden's second pass and the hermit crabs' stall (garden2, 28 Nov), measured in Node with no browser (tools/headless.mjs).
//   node tools/garden2_fn.mjs [worlds]        prints one line per kind of check over that many worlds (each with and without the nursery), and the worst
// What it holds:
//   the stall: every thing of it keeps clear of the other three tables, the jar by the stall, the garden eels' meadow, both of the puffer's circles,
//     the burrows, the way in under the arch and the nursery's way; the line of crabs stands clear of every table and every thing of the stall
//     (marketLine, as the dive lays it); the stall's table is the one the market uses, and the other three are laid as ruins with their roles
//   the garden: it stands where it stood (the same spot and facing as before this pass, `ref`); its dishes run head first along the line (each
//     further along than the last, the head's end where the stone head is); with the head over the middle of any dish, of his den or of his hoard,
//     that thing is the nearest in reach, by at least `margin` m over the next (so the chip, the light and the press land on it); nothing of the
//     hideout stands on a dish, the den, the hoard or where he waits; all of it is inside the ground it was laid on (R + room)
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

// (`ref` re-baselined in the full check of 5 Dec, from a6de0e5 (before garden2) to 460421e: two later jobs moved the garden on purpose, and it was found
// 'not where it was' in a third of the worlds: the nursery's second pass (f222943, onboard2, 4 Dec: its stones and swarms in the first band, worlds with the
// nursery) and the domed temple grown (460421e, temple2, 4 Dec: its wider ground). Bisected: nothing else moved it between a6de0e5 and now.)
export async function garden2Audit({ worlds = 120, ref = '460421e', margin = 0.5 } = {}) {
  const now = await load(), was = ref ? await load({ ref }) : null;
  const [SF, GD, SH, IA] = await Promise.all(['sandflat.js', 'garden.js', 'shells.js', 'interact.js'].map(now.mod)), GW = was ? await was.mod('garden.js') : null, SW = was ? await was.mod('shells.js') : null;
  const fail = [], note = (kind, tag, text) => { if (fail.length < 60) fail.push(`${kind} ${tag}: ${text}`); }, worst = { stall: Infinity, line: Infinity, pick: Infinity, wall: Infinity, nursery: Infinity, edge: -Infinity };
  const count = { worlds: 0, sandflat: 0, gardens: 0, turned: 0, gone: {} };
  for (let seed = 1; seed <= worlds; seed++) for (const nursery of [false, true]) {
    const tag = `${seed}${nursery ? 'n' : ''}`, { world: w } = now.build(seed, 0, { nursery }); count.worlds++;
    const S = w.quiet?.sandflat;
    if (S) { count.sandflat++;
      const stall = SF.stallPlan(S, SF.stallAvoid(w, S)), line = SF.marketLine(S, stall), table = S.tables[S.stall];
      if (line.table !== table || table.role !== 'stall' || S.tables.filter((t) => t.role !== 'stall').map((t) => t.role).sort().join() !== 'bare,fallen,overgrown') note('roles', tag, S.tables.map((t) => t.role).join());
      worst.stall = Math.min(worst.stall, stall.clear); if (stall.clear < 0) note('stall', tag, `a thing of the stall ${(-stall.clear).toFixed(2)} m into something (turn ${stall.turn})`); if (stall.turn || stall.flip < 0) count.turned++;
      for (const k of ['fan', 'rack', 'sign', 'heap', 'basket']) if (stall[k].gone) { count.gone[k] = (count.gone[k] || 0) + 1; if (k === 'fan' || k === 'sign') note('stall', tag, `no room for the ${k}`); }
      { const on = Math.min(...['fan', 'rack', 'sign', 'heap', 'basket'].flatMap((k) => stall[k].parts.map(([x, z, r]) => Math.hypot(x - table.x, z - table.z) - table.size - r))); worst.table = Math.min(worst.table ?? Infinity, on); if (on < -0.05) note('table', tag, `a thing of the stall ${(-on).toFixed(2)} m in over the crabs' table`); }
      worst.line = Math.min(worst.line, line.clear); if (line.clear < 0) note('line', tag, `a crab ${(-line.clear).toFixed(2)} m under a table or a thing of the stall`);
      if (w.nursery) { const N = w.nursery, A = N.dir, sp = w.spawn; for (const k of ['fan', 'rack', 'sign', 'heap', 'basket']) { const p = stall[k]; if (p.gone) continue; let d = Infinity;
        for (let s = -3; s <= 48; s += 1) d = Math.min(d, Math.hypot(p.x - (sp.x + Math.sin(A) * (s + 4.5)), p.z - (sp.z + Math.cos(A) * (s + 4.5)))); worst.nursery = Math.min(worst.nursery, d - p.r); if (d - p.r < 10) note('nursery', tag, `${k} ${(d - p.r).toFixed(1)} m from the nursery's way`); } } }
    const shells = SH.shellSpots(w, { seed, floor: 0, count: 3 }), P = GD.layGarden(w, seed, 0, shells);
    if (P) { count.gardens++;
      if (GW) { const { world: w0 } = was.build(seed, 0, { nursery }), P0 = GW.layGarden(w0, seed, 0, SW.shellSpots(w0, { seed, floor: 0, count: 3 })); if (!P0 || Math.abs(P0.x - P.x) > 1e-9 || Math.abs(P0.z - P.z) > 1e-9 || Math.abs(P0.facing - P.facing) > 1e-12 || P0.R !== P.R) note('moved', tag, 'the garden is not where it was'); w0.dispose(); }
      // head first along the line
      const fx = Math.sin(P.facing), fz = Math.cos(P.facing), ux = Math.cos(P.facing), uz = -Math.sin(P.facing), u = (q) => (q.x - P.x) * ux + (q.z - P.z) * uz;
      if (!P.dishes.every((d, i) => !i || u(d) > u(P.dishes[i - 1]) + 1) || !(u(P.head) < u(P.dishes[0])) || !(u(P.tail) > u(P.dishes[P.dishes.length - 1]))) note('order', tag, 'the dishes do not run head first from the stone head');
      // the nearest in reach, with the head over each thing's middle
      const things = [{ kind: 'den', ...P.den, r: P.den.r }, { kind: 'hoard', ...P.hoard }, ...P.dishes.map((d) => ({ kind: `dish${d.i}`, x: d.x, z: d.z, r: d.r }))];
      for (const q of things) { const ds = things.map((o) => ({ k: o.kind, d: IA.reachOf(q.x, 1.5, q.z, o.x, 0, o.z, o.r) })).sort((a, b) => a.d - b.d); const gap = ds[1].d - ds[0].d;
        worst.pick = Math.min(worst.pick, gap); if (ds[0].k !== q.kind || gap < margin) note('pick', tag, `over ${q.kind} the nearest is ${ds[0].k}, ${ds[1].k} ${gap.toFixed(2)} m further`); }
      // nothing of the hideout on what he uses
      const used = [...things.map((t) => [t.x, t.z, t.r]), [P.work.x, P.work.z, 0.5]], hard = [...P.wall.map((q) => [q.x, q.z, Math.max(q.w, q.d) * 0.5]), [P.column.x, P.column.z, 0.5], [P.stump.x, P.stump.z, 0.5], [P.cave.x, P.cave.z, P.cave.r]];
      for (const [x, z, r] of used) for (const [hx, hz, hr] of hard) { const d = Math.hypot(x - hx, z - hz) - r - hr; worst.wall = Math.min(worst.wall, d); if (d < 0.3) note('wall', tag, `the hideout ${d.toFixed(2)} m from a thing he uses`); }
      // all inside its ground
      const pts = [...P.ring, ...P.wall, P.column, P.stump, P.head, P.tail, ...P.dishes, ...P.discs, P.cave, P.cave.sherd]; const edge = Math.max(...pts.map((q) => Math.hypot(q.x - P.x, q.z - P.z) + 0.35)) - (P.R + GD.OCTOGARDEN.room);
      worst.edge = Math.max(worst.edge, edge); if (edge > 0) note('edge', tag, `${edge.toFixed(2)} m past the ground it was laid on`); }
    w.dispose();
  }
  return { fail, worst, count };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = +(process.argv[2] || 60), { fail, worst, count } = await garden2Audit({ worlds: n });
  console.log(`worlds ${count.worlds}, with a sand flat ${count.sandflat} (the stall turned or mirrored in ${count.turned}; left out for want of room: ${JSON.stringify(count.gone)}), with a garden ${count.gardens}`);
  console.log(`worst: the stall ${worst.stall.toFixed(2)} m clear (of its own table ${worst.table.toFixed(2)}), the crabs' line ${worst.line.toFixed(2)} m clear, the nursery's way ${worst.nursery.toFixed(1)} m, the nearest thing in reach by ${worst.pick.toFixed(2)} m, the hideout ${worst.wall.toFixed(2)} m off what he uses, the garden's furthest thing ${(-worst.edge).toFixed(2)} m inside the ground it was laid on`);
  console.log(fail.length ? fail.join('\n') : 'all held');
  process.exit(fail.length ? 1 : 0);
}
