// The garden eels' meadow without its wall (batch2, 29 Nov): its soft edge of sea grass and eelgrass (sandflat.js meadowEdge), measured in Node
// with no browser (tools/headless.mjs).
//   node tools/meadow_fn.mjs [worlds]        one line of what holds over that many worlds (with and without the nursery), and the worst of each
// What it holds: no stone stands on the meadow's ring any more (the cistern's rim); the edge is thickest just past the outermost holes and thins
// outward (plants per square metre in rings of a metre); no plant stands within its own size of a table, a thing of the stall, the crabs' line,
// a burrow, the puffer's two circles or the way in under the arch; the low tufts among the holes are few and low. (Their distance from each eel's
// hole is held in the page, tools/batch2_checks.mjs, where the holes are made.)
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function meadowAudit({ worlds = 60 } = {}) {
  const now = await load(), SF = await now.mod('sandflat.js'), fail = [], note = (t) => { if (fail.length < 40) fail.push(t); };
  const worst = { stone: Infinity, clear: Infinity }, rings = Array(8).fill(0), area = Array(8).fill(0), count = { worlds: 0, plants: 0, among: 0, eel: 0, inside: 0 };
  for (let seed = 1; seed <= worlds; seed++) for (const nursery of [false, true]) {
    const { world: w } = now.build(seed, 0, { nursery }), S = w.quiet?.sandflat; if (!S) continue; count.worlds++;
    const M = S.meadow, tag = `${seed}${nursery ? 'n' : ''}`;
    // the ring: nothing of stone within 0.9 m of it (the pieces world.js lays: blocks of the rim were 'block'-named pieces)
    const near = w.pieces().filter((p) => Math.abs(Math.hypot(p.x - M.x, p.z - M.z) - M.r) < 0.9 && !/tuft|grass|pebble|shell/i.test(p.name));
    for (const p of near) { const d = Math.abs(Math.hypot(p.x - M.x, p.z - M.z) - M.r); worst.stone = Math.min(worst.stone, d); note(`${tag}: a ${p.name} ${d.toFixed(2)} m off the meadow's ring`); }
    // holes as the dive lays them are made from the eel model; here a ring of them at the outermost reach the dive allows (M.r - 0.35)
    const holes = Array.from({ length: 48 }, (_, i) => [M.x + Math.sin(i * 0.1309) * (M.r - 0.35), M.z + Math.cos(i * 0.1309) * (M.r - 0.35)]);
    const stall = SF.stallPlan(S, SF.stallAvoid(w, S)), line = SF.marketLine(S, stall), E = SF.meadowEdge(S, holes, stall, line);
    const solid = [...S.tables.map((t) => [t.x, t.z, t.size, 'a table']), ...['fan', 'rack', 'sign', 'heap', 'basket'].flatMap((k) => stall[k].parts.map((q) => [...q, `the stall's ${k}`])), ...S.burrows.map((b) => [b.x, b.z, 1.1, 'a burrow']),
      ...SF.circleSites(S).map((c) => [c.x, c.z, S.puffer.r + 0.35, "a puffer's circle"]), [S.gate.x, S.gate.z, 3.5, 'the way in'], ...line.ds.map(({ d, k }) => [line.foot.x + line.tan.x * d, line.foot.z + line.tan.z * d, 0.45 * k + 0.3, 'a crab of the line'])];
    for (const q of E) { count.plants++; if (q.among) count.among++; if (q.kind === 'eelgrass') count.eel++;
      const d = Math.hypot(q.x - M.x, q.z - M.z) - M.r; if (d < 0) count.inside++; if (!q.among && d > -2 && d < 6) rings[Math.floor(d + 2)]++;
      for (const [x, z, r, what] of solid) { const c = Math.hypot(q.x - x, q.z - z) - r - 0.25 * q.s; worst.clear = Math.min(worst.clear, c); if (c < 0) note(`${tag}: a ${q.kind} ${(-c).toFixed(2)} m into ${what}`); } }
    for (let k = 0; k < 8; k++) area[k] += Math.PI * ((M.r + k - 1) ** 2 - (M.r + k - 2) ** 2);
  }
  const dens = rings.map((n, k) => +(n / area[k]).toFixed(2));
  return { count, worst, dens, fail, rings: '-2..-1 -1..0 0..1 1..2 2..3 3..4 4..5 5..6 m from the ring' };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await meadowAudit({ worlds: +(process.argv[2] || 60) });
  console.log(`worlds ${r.count.worlds}; plants ${(r.count.plants / r.count.worlds).toFixed(0)} a world (eelgrass ${(r.count.eel / r.count.plants * 100).toFixed(0)}%, among the holes ${(r.count.among / r.count.worlds).toFixed(1)}, inside the ring ${(r.count.inside / r.count.worlds).toFixed(1)})`);
  console.log(`plants per m2 by ring (${r.rings}): ${r.dens.join(' ')}`);
  console.log(`no stone on the ring: ${r.worst.stone === Infinity ? 'yes' : 'NO'}; the nearest any plant stands to a table, the stall, the line, a burrow, a circle or the way in: ${r.worst.clear.toFixed(2)} m`);
  console.log(r.fail.length ? r.fail.join('\n') : 'nothing wrong');
}
