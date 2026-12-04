// The landmarks (game/landmarks.js) over many worlds, in Node: where each stands, what it keeps clear of, what it costs to lay and to draw.
//   node tools/landmarks_fn.mjs [worlds] [--each] [--time n] [--json file] [--bands 0,1,3]
// For each world (1 .. worlds, and 4242) and each band with a landmark (bands 1, 2 and 4: 0, 1 and 3 here), it checks:
//   there is one, its ground taken at the first step of `ease` or noted which step (and how much of the band's stonework was left out under it);
//   clear of: the start, the straight way from the start to the rift (so it never cuts them apart), the rift, the keeper's ground, the octopus's garden
//   (as garden.js lays it, after it), the cleaning station, every puzzle, fragment and the mural, the swarms' homes, the shells (but the one it holds),
//   every hunter's home and hook (as foes.js lays them, after it), and on the 2nd band the currents (as currents.js lays them: no strong water on its
//   ground, no water at all in the gap: the 4 m either side of its middle along the way through, where the coil would have been); on the 1st band the bloom, the quiet side's places and the nursery's way;
//   the garden stands where it stood without the landmark (or how far it moved).
// --time n: lays each band n times with and without its landmark and gives the median and the worst (the first frame's cost of laying a band).
import fs from 'node:fs';
import { load } from './headless.mjs';
const args = process.argv.slice(2), opt = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const each = args.includes('--each'), timeN = +(opt('--time') || 0), jsonOut = opt('--json'), BANDS = (opt('--bands') || '0,1,3').split(',').map(Number); // --bands 0: the temple's alone
const N = +(args.find((a) => /^\d+$/.test(a)) || 10), seeds = [...Array.from({ length: N }, (_, i) => i + 1), 4242].filter((v, i, a) => a.indexOf(v) === i);
const game = await load(), [GD, Sh, Fo, CU, LMm] = await Promise.all(['garden.js', 'shells.js', 'foes.js', 'currents.js', 'landmarks.js'].map(game.mod));
const fails = [], rows = [];
const near = (ground, x, z, wrap) => Math.min(...ground.map(([gx, gz, r]) => Math.hypot(wrap(x - gx), wrap(z - gz)) - r)); // metres past its ground (negative: on it)
for (const band of BANDS) for (const seed of seeds) {
  const b = game.build(seed, band), w = b.world, L = w.landmark, wrap = b.wrap, S = b.spawn, out = { band: band + 1, seed };
  const fail = (what) => { fails.push(`band ${band + 1} world ${seed}: ${what}`); (out.fail ||= []).push(what); };
  if (!L || !L.made) { fail('no landmark'); rows.push(out); w.dispose(); continue; }
  const G = L.ground, at = (x, z) => near(G, x, z, wrap);
  Object.assign(out, { kind: L.kind, x: +L.x.toFixed(1), z: +L.z.toFixed(1), fromStart: +Math.hypot(wrap(L.x - S.x), wrap(L.z - S.z)).toFixed(1), eased: L.eased, left: L.left, relief: L.relief });
  const g = w.goal, wl = Math.hypot(wrap(g.x - S.x), wrap(g.z - S.z));
  let way = Infinity; for (let t = 0; t <= wl; t += 1) { const x = S.x + (wrap(g.x - S.x) * t) / wl, z = S.z + (wrap(g.z - S.z) * t) / wl; if (w.rift.in(x, z) > 0) break; way = Math.min(way, at(x, z)); }
  // its solids against the way: the nearest any of them comes to the straight line from the start to the rift's edge
  let waySolid = Infinity; for (const c of L.made.solids) { for (let t = 0; t <= wl; t += 1) { const x = S.x + (wrap(g.x - S.x) * t) / wl, z = S.z + (wrap(g.z - S.z) * t) / wl; if (w.rift.in(x, z) > 0) break; waySolid = Math.min(waySolid, Math.hypot(wrap(x - c.x), wrap(z - c.z)) - c.r); } }
  let rift = Infinity; for (const [gx, gz, r] of G) for (let a = 0; a < 24; a++) rift = Math.min(rift, -w.rift.in(gx + Math.sin(a / 24 * 6.283) * r, gz + Math.cos(a / 24 * 6.283) * r));
  const kg = band === 0 ? w.keeperGround : { x: g.x, z: g.z }, keeper = at(kg.x, kg.z);
  const shells = Sh.shellSpots(w, { seed, floor: band, count: 3 }), garden = GD.layGarden(w, seed, band, shells);
  const b0 = game.build(seed, band, { landmarks: false }), g0 = GD.layGarden(b0.world, seed, band, Sh.shellSpots(b0.world, { seed, floor: band, count: 3 })); b0.world.dispose();
  const gardenMoved = garden && g0 ? +Math.hypot(wrap(garden.x - g0.x), wrap(garden.z - g0.z)).toFixed(2) : null;
  const tagged = w.sites.filter((s) => s[3] && s[3] !== 'landmark' && s[3] !== 'quiet' && s[3] !== 'bloom'), stations = w.react.stations || [];
  const f = Fo.createFoes(b.scene, w, { seed }, {}), homes = [...f.biters.map((x) => x.home), ...f.leeches.map((x) => x.home), ...f.anglers.map((x) => x.home), ...f.mines.map((x) => x.home), ...f.hooks];
  Object.assign(out, { start: +at(S.x, S.z).toFixed(1), way: +way.toFixed(1), waySolid: +waySolid.toFixed(1), rift: +rift.toFixed(1), keeper: +keeper.toFixed(1),
    garden: garden ? +(at(garden.x, garden.z) - garden.R).toFixed(1) : null, gardenMoved, station: stations.length ? +Math.min(...stations.map((s) => at(s.x, s.z))).toFixed(1) : null,
    puzzles: tagged.length ? +Math.min(...tagged.map(([x, z, r]) => at(x, z) - r)).toFixed(1) : null, swarms: +Math.min(...w.schools.filter((s) => s.hx !== undefined).map((s) => at(s.hx, s.hz) - (s.ball || 1) * 2.6)).toFixed(1),
    shells: +Math.min(...shells.filter((_, i) => !L.shell || i !== L.shell.i).map(([x, z]) => at(x, z))).toFixed(1), homes: +Math.min(...homes.map((h) => at(h.x, h.z))).toFixed(1), moved: (f.moved || []).filter((m) => /^landmark/.test(m.kind)).length });
  if (L.shell) out.heart = +Math.hypot(wrap(shells[L.shell.i][0] - L.x), wrap(shells[L.shell.i][1] - L.z)).toFixed(2);
  if (band === 0) { const q = w.quiet, bl = w.bloom; out.quiet = +Math.min(...q.places.map((p) => at(p.x, p.z) - p.R)).toFixed(1); out.bloom = bl ? +(at(bl.x, bl.z) - bl.R).toFixed(1) : null;
    const nd = (w.goal && Math.atan2(wrap(g.x - S.x), wrap(g.z - S.z))) + 1.6; let nm = Infinity; for (let d = 0; d <= 53.5; d += 1) nm = Math.min(nm, at(S.x + Math.sin(nd) * d, S.z + Math.cos(nd) * d)); out.nursery = +nm.toFixed(1); }
  if (band === 1 && CU.currentsOn?.(1) !== false) { const plan = CU.layBand(w, seed, band, { garden, shells, hooks: f.hooks.map((h) => ({ x: h.x, z: h.z })) }); let strong = 0, gapWater = 0;
    for (const [gx, gz, r] of G) for (let dx = -r; dx <= r; dx += 1) for (let dz = -r; dz <= r; dz += 1) { if (dx * dx + dz * dz > r * r) continue; const v = plan.field.at(gx + dx, gz + dz); if (v.tier === 'strong' && v.k > 0.05) strong++; }
    const gp = L.gap; for (let d = -4; d <= 4; d += 0.5) { const v = plan.field.at(gp.x + gp.tx * d, gp.z + gp.tz * d); if (v.speed > 0.05) gapWater++; }
    Object.assign(out, { strongOn: strong, gapWater, zones: plan.zones?.real ?? plan.zones?.n }); }
  // the cost to draw: its pieces' meshes (each also a shadow-only mesh while it is in the sun's box) and triangles
  out.meshes = L.made.pieces.filter((p) => p.items.length).length + (L.shaft ? 1 : 0); out.triangles = L.made.pieces.reduce((s, p) => s + (p.geo.attributes.position.count / 3) * p.items.length, 0) + (L.shaft ? L.shaft.geo.attributes.position.count / 3 : 0);
  out.solids = L.made.solids.length; out.shapes = L.made.shapes.length;
  // what must hold
  const K = { start: 0, way: 0, rift: 0, keeper: 0, garden: 0, station: 0, puzzles: 0, swarms: 0, shells: 0, homes: 0 };
  for (const k of Object.keys(K)) if (out[k] != null && out[k] < K[k]) fail(`${k} ${out[k]} m`);
  if (out.waySolid < 3) fail(`a solid ${out.waySolid} m from the way`);
  if (out.strongOn) fail(`strong water on its ground (${out.strongOn} cells)`); if (out.gapWater) fail(`water through the gap (${out.gapWater} samples)`);
  if (band === 0 && (out.quiet < 0 || out.nursery < 0 || (out.bloom != null && out.bloom < 0))) fail('the quiet side, the bloom or the nursery');
  if (out.heart != null && out.heart > 2.5) fail(`the heart's shell ${out.heart} m off the middle`);
  rows.push(out); w.dispose();
  if (each) console.log(JSON.stringify(out));
}
const by = (k) => rows.filter((r) => r.kind === k);
for (const k of ['temple', 'ancestor', 'colonnade']) { const R = by(k); if (!R.length) continue; const lo = (f) => Math.min(...R.map((r) => r[f]).filter((v) => v != null)), md = (f) => { const v = R.map((r) => r[f]).filter((x) => x != null).sort((a, b) => a - b); return v[v.length >> 1]; };
  console.log(`${k}: ${R.length} worlds; eased ${R.filter((r) => r.eased).length}; stonework left out ${md('left')} median; from the start ${lo('fromStart')} to ${Math.max(...R.map((r) => r.fromStart))} m; clear of (least, m): start ${lo('start')}, way ${lo('way')} (solids ${lo('waySolid')}), rift ${lo('rift')}, keeper ${lo('keeper')}, garden ${lo('garden')} (moved in ${R.filter((r) => r.gardenMoved > 0.01).length}), station ${lo('station')}, puzzles ${lo('puzzles')}, swarms ${lo('swarms')}, shells ${lo('shells')}, homes ${lo('homes')} (moved ${R.reduce((s, r) => s + r.moved, 0)})${k === 'temple' ? `, quiet ${lo('quiet')}, bloom ${lo('bloom')}, nursery ${lo('nursery')}` : ''}${k === 'ancestor' ? `; currents: strong on it ${Math.max(...R.map((r) => r.strongOn || 0))}, through the gap ${Math.max(...R.map((r) => r.gapWater || 0))}` : ''}${k === 'colonnade' ? `; heart shell ${Math.max(...R.map((r) => r.heart))} m off` : ''}; meshes ${R[0].meshes}, triangles ${md('triangles')}, solids ${md('solids')}`); }
if (timeN) {
  for (const band of [0, 1, 3]) { const t = { on: [], off: [] };
    for (const seed of seeds.slice(0, Math.max(3, Math.min(seeds.length, 6)))) for (let k = 0; k < timeN; k++) for (const on of [false, true]) { const t0 = performance.now(), bb = game.build(seed, band, { landmarks: on }); (on ? t.on : t.off).push(performance.now() - t0); bb.world.dispose(); }
    const md = (v) => [...v].sort((a, b) => a - b)[v.length >> 1], mx = (v) => Math.max(...v);
    console.log(`laying band ${band + 1} (ms, median / worst): without ${md(t.off).toFixed(0)} / ${mx(t.off).toFixed(0)}, with ${md(t.on).toFixed(0)} / ${mx(t.on).toFixed(0)}: ${(md(t.on) - md(t.off)).toFixed(0)} more`); }
}
if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(rows));
console.log(fails.length ? `${fails.length} failed:\n  ${fails.join('\n  ')}` : 'all hold');
process.exit(fails.length ? 1 : 0);
