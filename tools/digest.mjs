// A fingerprint of everything a band is built of, to prove that a change has moved nothing in it: run it before and after, and the lines
// that must not change must come out the same to the letter.
//   node tools/digest.mjs [--ref <commit>] [--parts] [seeds] [bands]
//   node tools/digest.mjs --ahead 1,2,3 1                          the 2nd band built as the page builds it once ride.js has settled its ancestor ahead (ride.js)
//   node tools/digest.mjs --ref main 1,2,3,777,4242 1,2,3,4        the game as it was at a commit (bands count from 0, as in the code)
//   node tools/digest.mjs --without hunters 4242 0                   leaves those parts out of the line (the first band's young Tail-biters, since
//                                                                     58001aa, are in `hunters`; everything else in it must still be the same)
//   node tools/digest.mjs --leave tables 4242 0                      leaves out every piece and instance within 2.6 m of a sand-flat market table (the three
//                                                                     nobody keeps were laid as ruins on 28 Nov, garden2; everything else must still be the same)
//   node tools/digest.mjs --leave dome 4242 1                        leaves out the solids that came with the coiled ancestor's dome (`dome: true`, 2nd band; the job "dome", 4 Dec)
//   node tools/digest.mjs --leave basin 4242 2                       leaves out every piece and instance within 28 m of the Keeper's basin on the 3rd band (the
//                                                                     swap of 29 Nov); with --ref the old copy leaves out the same circle. What is laid after the
//                                                                     basin claims its ground (puzzles, fragments, station, mural, hunters) moved: see --parts
//   node tools/digest.mjs --leave tables,meadow 4242 0               and every piece within 0.9 m of the garden eels' meadow's ring, where the cistern's rim stood
//                                                                     until 29 Nov (batch2); the count of pieces at the end of the line is then of what is left in
//                                                                     (it counted every piece, so the rim's stones gone showed there though the fingerprint matched)
//   node tools/digest.mjs --leave monuments 4242 0,1,3            leaves out the band's landmark (game/landmarks.js, 30 Nov) and what it pushed aside: every
//                                                                     piece, instance, solid and site within a metre of its ground, the shell it holds (the
//                                                                     colonnade's), and the hunters whose homes it moved (by their place in their lists); with
//                                                                     --ref the old copy leaves out the same, found with this copy's world. `things` then counts
//                                                                     what grew, and lists the chimes, outside that ground only
// One line to a world. What goes into it: the world's size, start and way down; the bed (its height, the height as drawn, and the mesh that is
// drawn, from five places); every piece that is scattered, with its turn and its tint; every other instanced thing, cloud and swarm fish included;
// what is solid; the ground that places claim; swarms, puzzles, fragments, cleaning stations, the mural, jars, pilot fish, chimes, hunters' seats;
// the shells lying about; the hunters; where the keeper or the Sum starts; and where the run of chance has got to when all of it is made.
// --parts prints the fingerprint of each of those too, to see which one moved. (Since the job "gate", 5 Dec, a band with an ancestors' gate prints a
// second line, `+ gate`: the gate is a new thing and is not in the first line; the dressing it takes out from under its feet is, in `instances`/`pieces`
// (or `dress`/`dressPieces` with --split).)
import crypto from 'node:crypto';
import { load } from './headless.mjs';
import { NATURAL } from './plan_survey.mjs';
const DRESSK = { has: (n) => NATURAL.test(n) && n !== 'coralHead' && n !== 'finger' }; // (--split: the kinds the dressing's footprint rule holds, world.js DRESS.kinds)
import path from 'node:path';

const args = process.argv.slice(2), take = (flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
const ahead = args.includes('--ahead'); if (ahead) args.splice(args.indexOf('--ahead'), 1); // (the 2nd band as the page builds it when ride.js settled its ancestor ahead, in slices: game/ride.js settleAhead)
const withCurrents = args.includes('--currents'); if (withCurrents) args.splice(args.indexOf('--currents'), 1); // the band as the page lays it with its currents on (currents.js): their plan, and the hunters' homes they move
const BASIN_AT = new Map(); // (--leave basin with --ref: where this copy lays the basin, seed by seed, so the old copy leaves out the same ground)
if (args.includes('--leave') && /basin/.test(args[args.indexOf('--leave') + 1] || '') && args.includes('--ref')) { const here = await load(); const ss = (args.filter((a) => /^\d+(,\d+)*$/.test(a))[0] || '4242').split(',').map(Number); for (const sd of ss) { const b = here.build(sd, 2); if (b.world.keeperGround?.basin) BASIN_AT.set(sd, { x: b.world.keeperGround.x, z: b.world.keeperGround.z }); b.world.dispose(); } }
const LAND_AT = new Map(); // (--leave monuments: this copy's landmark, seed and band: its ground, the shell it holds, the hunters it moved)
if (args.includes('--leave') && /monuments/.test(args[args.indexOf('--leave') + 1] || '')) { const here = await load(), F0 = await here.mod('foes.js'); const ss = (args.filter((a) => /^\d+(,\d+)*$/.test(a))[0] || '4242').split(',').map(Number), bs = (args.filter((a) => /^\d+(,\d+)*$/.test(a))[1] || '0,1,2,3,4').split(',').map(Number);
  for (const sd of ss) for (const bd of bs) { const b = here.build(sd, bd), L = b.world.landmark; if (L) { const f = F0.createFoes(b.scene, b.world, { seed: sd }, {}), gone = { biters: new Set(), leeches: new Set(), anglers: new Set(), hooks: new Set(), mines: new Set() };
      for (const m of f.moved || []) { if (!/^landmark:/.test(m.kind)) continue; const k = m.kind.slice(9); if (k === 'mega') f.biters.forEach((bb, j) => { if (bb.pack === f.packs[m.i]) gone.biters.add(j); }); else (gone[{ young: 'biters', grown: 'biters', leech: 'leeches', swallower: 'leeches', angler: 'anglers', hook: 'hooks', drifter: 'mines' }[k]]).add(m.i); }
      LAND_AT.set(`${sd}/${bd}`, { ground: L.ground, shell: L.shell ? L.shell.i : -1, gone }); } b.world.dispose(); } }
const split = args.includes('--split'); if (split) args.splice(args.indexOf('--split'), 1); // (the job "solid": the layout and the dressing apart: see below)
const ref = take('--ref'), leave = (take('--leave') || '').split(',').filter(Boolean), without = (take('--without') || '').split(',').filter(Boolean), parts = args.includes('--parts'); if (parts) args.splice(args.indexOf('--parts'), 1);
// the hunters' homes the currents move, as main.js moves them (curBuild): the home and the hunter itself
let CUmod = null; const moveFor = (w, f, seed) => { const homes = [...f.biters.filter((b) => !b.pack).map((b) => ({ kind: 'biter', home: b.home, who: [b] })), ...f.packs.map((pk) => ({ kind: 'pack', home: pk.home, who: f.biters.filter((b) => b.pack === pk) })),
  ...f.leeches.map((l) => ({ kind: 'leech', home: l.home, who: [l] })), ...f.anglers.map((a) => ({ kind: 'angler', home: a.home, who: [a] })), ...f.mines.map((m) => ({ kind: 'drifter', home: m.home, who: [m] }))];
  for (const m of CUmod.moveHomes(w.__curPlan, w, homes, seed)) for (const h of m.who || []) if (h.pos) { h.pos.x = m.to[0]; h.pos.z = m.to[1]; } };
// --frozen <file>: each band built as the game builds it from world/edits.js (the seed and the hand edits: what the game plays, load1) or from a baked
// world file (world/frozen.js, every thing listed) (its seed, its things put where the file says: game/layout.js); the seeds
// given are then ignored (write 0). --nursery: the first band with the nursery laid (in a frozen band, over it; in a generated one, as a first dive)
const zonesAsked = take('--zones'); // (worldgen) --zones '{"ruin-2":7}': those zones from seeds of their own, every other zone at its pin (world.js ZONES); '{}' pins every zone and must print the band as without it
const frozenFile = take('--frozen'), nurseryOn = args.includes('--nursery'); if (nurseryOn) args.splice(args.indexOf('--nursery'), 1);
const FROZEN = frozenFile ? (await import(new URL(`file://${path.resolve(frozenFile)}`).href)).default : null;
const seeds = (args[0] || '4242').split(',').map(Number), bands = (args[1] || '0,1,2,3,4').split(',').map(Number);
const game = await load({ ref }), { THREE } = game;
let GDmod = null; if (withCurrents) { CUmod = await game.mod('currents.js'); GDmod = await game.mod('garden.js'); } // (the page lays them with the hunters it has: no second set is made, so the run of chance is where it would be)
const [Foes, Shells, Guards, Boss] = await Promise.all(['foes.js', 'shells.js', 'guards.js', 'boss.js'].map(game.mod));
const Mason = await game.mod('mason.js').catch(() => null); // (the first band's keeper since the swap of 29 Nov: his ground's plan, as main.js lays it)

const sha = (feed) => { const h = crypto.createHash('sha256'); feed(h); return h.digest('hex').slice(0, 16); };
const text = (v) => sha((h) => h.update(JSON.stringify(v, (k, x) => (typeof x === 'number' && !Number.isFinite(x) ? String(x) : x))));
const bytes = (arrays) => sha((h) => { for (const a of arrays) h.update(new Uint8Array(a.buffer, a.byteOffset, a.byteLength)); });
const v3 = (p) => p && [p.x, p.y, p.z];
const plain = (o, skip = []) => Object.fromEntries(Object.entries(o).filter(([k, v]) => !skip.includes(k) && (v === null || ['number', 'string', 'boolean'].includes(typeof v))));
const tried = (fn) => { try { return fn(); } catch (e) { return `could not be made here: ${e.message}`; } };

const LayoutMod = FROZEN ? await game.mod('layout.js') : null;
for (const seed0 of FROZEN ? [0] : seeds) for (const band of bands) {
  const rec = FROZEN && (FROZEN.kind === 'edits' ? LayoutMod.editsRecord(FROZEN.bands[band]) : LayoutMod.bandRecord(FROZEN.bands[band])), seed = rec ? rec.seed : seed0, bopts = { ...(rec ? { layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}) } : {}), ...(nurseryOn && band === 0 ? { nursery: true } : {}), ...(zonesAsked ? { zones: JSON.parse(zonesAsked) } : {}) };
  if (ahead) { const R = await game.mod('ride.js'); R.forget?.(); const job = game.W.aheadOf?.({ seed, floor: band, nest: null }); if (job) while (!job.step(3)); }
  const { scene, world: w, size, spawn, solids, sites } = game.build(seed, band, bopts), r = w.rift, out = {};
  const wrapD = (d) => d - size * Math.round(d / size), skipAt = leave.includes('tables') ? (w.quiet?.sandflat?.tables || []).map((t) => [t.x, t.z]) : [];
  const basin = leave.includes('basin') && band === 2 && w.rift ? (w.keeperGround?.basin ? w.keeperGround : null) : null; // (--leave basin: the Keeper's basin on the 3rd band, the swap of 29 Nov: every piece and instance within 28 m of its middle, his leash and reach and a metre; in the old copy, where there is no basin, the same circle, found with this copy's world)
  const basinAt = leave.includes('basin') && band === 2 ? (basin || BASIN_AT.get(seed)) : null; if (basin) BASIN_AT.set(seed, { x: basin.x, z: basin.z });
  const mead = leave.includes('meadow') && w.quiet?.sandflat?.meadow; // (--leave meadow: the stones of the cistern's rim round the garden eels, taken away on 29 Nov, batch2: every piece within 0.9 m of that ring)
  const LM = leave.includes('monuments') ? LAND_AT.get(`${seed}/${band}`) : null; // (--leave monuments)
  const skip = (x, z) => (LM && LM.ground.some(([gx, gz, r]) => Math.hypot(wrapD(x - gx), wrapD(z - gz)) < r + 1)) || (basinAt && Math.hypot(wrapD(x - basinAt.x), wrapD(z - basinAt.z)) < 28) || skipAt.some(([tx, tz]) => Math.hypot(wrapD(x - tx), wrapD(z - tz)) < 2.6) || (mead && Math.abs(Math.hypot(wrapD(x - mead.x), wrapD(z - mead.z)) - mead.r) < 0.9);
  out.frame = text({ size, spawn: v3(spawn), goal: plain(w.goal), hall: w.hall && plain(w.hall), rift: r && { ...plain(r), ins: [-30, -8, 0, 8, 30].flatMap((u) => [-20, -6, 0, 6, 20].map((a) => r.in(r.x + r.tx * u + r.nx * a, r.z + r.tz * u + r.nz * a))), w: [-30, -8, 0, 8, 30].map(r.w), mid: [-30, -8, 0, 8, 30].map(r.mid) } });
  // the bed: as it is meant, as it is drawn, and the mesh itself with its colours (the green patches are colours)
  { const hs = []; for (let x = 0.7; x < size; x += 3.7) for (let z = 1.1; z < size; z += 3.7) hs.push(w.height(x, z), w.drawn(x, z));
    const cam = new THREE.PerspectiveCamera(), meshes = [], grid = [];
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) grid.push([(i + 0.5) * size / 4, (j + 0.5) * size / 4]);
    const everything = [], dressed = [], rocksAt = solids.filter((c) => c.hull || (c.top === undefined && w.pieces().some((p) => p.name === 'rock' && p.x === c.x && p.z === c.z)));
    const rockAt = (x, z) => rocksAt.some((c) => Math.abs(wrapD(x - c.x)) < 1e-3 && Math.abs(wrapD(z - c.z)) < 1e-3); // every instanced thing, seated for sixteen places across the band so that the small things, which are only drawn near, are all in it
    for (const [x, z] of grid) { const at = new THREE.Vector3(x, w.height(x, z) + 3, z); w.update(0, at, at, cam, null); w.dress(at);
      const bed = scene.children.find((o) => o.isMesh && !o.isInstancedMesh), n = bed.geometry.drawRange.count * 3;
      meshes.push(bed.geometry.attributes.position.array.subarray(0, n), bed.geometry.attributes.color.array.subarray(0, n));
      scene.traverse((o) => { if (!o.isInstancedMesh) return; let m = o.instanceMatrix.array.slice(), c = o.instanceColor ? o.instanceColor.array.slice() : null;
        let count = o.count;
        if (LM) { const keep = []; for (let i = 0; i < Math.min(o.count, m.length / 16); i++) if (!skip(m[i * 16 + 12], m[i * 16 + 14])) keep.push(i); if (o.geometry.userData.piece) return; count = keep.length; // (only the slots in use: a mesh made for fewer pieces has fewer spare ones)
          m = Float32Array.from(keep.flatMap((i) => [...m.subarray(i * 16, i * 16 + 16)])); if (c) c = Float32Array.from(keep.flatMap((i) => [...c.subarray(i * 3, i * 3 + 3)])); } // (a landmark's own meshes, wholly inside its ground, are left out whole)
        else if (skipAt.length || mead) { const keep = []; for (let i = 0; i < m.length / 16; i++) if (!skip(m[i * 16 + 12], m[i * 16 + 14])) keep.push(i); else if (mead && i < o.count) count--; m = Float32Array.from(keep.flatMap((i) => [...m.subarray(i * 16, i * 16 + 16)])); if (c) c = Float32Array.from(keep.flatMap((i) => [...c.subarray(i * 3, i * 3 + 3)])); } // (with the meadow left out, the count is of what is kept: the rim's stones were drawn)
        if (split && o.userData.dress) { const keep = [], rest = []; for (let i = 0; i < count; i++) (rockAt(m[i * 16 + 12], m[i * 16 + 14]) ? keep : rest).push(i); // (--split: a dressing kind's mesh; what of it is a solid rock stays layout)
          const pick = (ix, a, k) => Float32Array.from(ix.flatMap((i) => [...a.subarray(i * k, i * k + k)])); everything.push(new Float32Array([keep.length]), pick(keep, m, 16)); if (c) everything.push(pick(keep, c, 3)); dressed.push(new Float32Array([rest.length]), pick(rest, m, 16)); if (c) dressed.push(pick(rest, c, 3)); return; }
        everything.push(new Float32Array([count]), m); if (c) everything.push(c); }); }
    out.bed = text(hs) + bytes(meshes); out.instances = bytes(everything); if (split) out.dress = bytes(dressed); }
  { const isDress = (p) => split && DRESSK.has(p.name) && !(p.name === 'rock' && solids.some((c) => c.top === undefined && c.x === p.x && c.z === p.z)); // (--split: a dressing kind, not a rock that is solid)
    const all = w.pieces().filter((p) => !skip(p.x, p.z)), row = (p) => [p.name, p.x, p.y, p.z, p.sx, p.sy, p.sz, p.tilt];
    out.pieces = text(all.filter((p) => !isDress(p)).map(row)); if (split) out.dressPieces = text(all.filter(isDress).map(row)); } // (how each is turned, and its tint, are in `instances`)
  const domeOut = (c) => leave.includes('dome') && c.dome; // (--leave dome: the solids that came with the coiled ancestor's dome on the 2nd band, `dome: true` (the job "dome", 4 Dec; tools/dome_fn.mjs proves they are all it added))
  out.solids = text(solids.filter((c) => (!LM || !skip(c.x, c.z)) && !domeOut(c)).map((c) => [c.x, c.y, c.z, c.r, c.top, !!c.off]));
  out.sites = text(LM ? sites.filter((st) => !skip(st[0], st[1])) : sites);
  out.swarms = text(w.schools.map((s) => [s.tier, s.kind, s.n, s.hx, s.hz, s.hy, s.r, s.ph, s.clock, s.tone, s.ball, s.slack, s.tall, s.gap]));
  const R = w.react;
  out.things = text({ puzzles: R.puzzles.map((p) => ({ ...plain(p), cache: plain(p.cache), hoops: p.hoops && p.hoops.map((h) => plain(h)) })), fragments: R.fragments.map((f) => plain(f)), stations: R.stations.map((s) => ({ ...plain(s), fish: s.fish.map((f) => [v3(f.p), f.ph, f.slot, f.side, f.yaw]) })),
    mural: R.mural && plain(R.mural), urns: w.urns.map((u) => plain(u)), pilots: R.pilots.map((p) => plain(p)), chimes: R.chimes.filter((c) => !LM || !skip(c.x, c.z)).map((c) => ({ ...plain(c), bars: c.bars.map((b) => plain(b)) })),
    spots: { ...w.spots, pens: [...(w.spots.pens || [])] }, grown: split ? undefined : Object.fromEntries(Object.entries(R.grown).map(([k, v]) => [k, LM ? v.filter((it) => !skip(it.x, it.z)).length : v.length])), stats: LM ? { ...w.stats, rocks: undefined, coral: undefined, colliders: undefined } : split ? { ...w.stats, rocks: undefined, coral: undefined } : w.stats, greatest: R.greatest, nursery: !!w.nursery });
  if (split) out.dressCounts = text({ grown: Object.fromEntries(Object.entries(R.grown).map(([k, v]) => [k, v.length])), rocks: w.stats.rocks, coral: w.stats.coral });
  const count = w.hall ? 2 : 3, kit = { mesh: () => new THREE.Object3D(), glow: null };
  out.shells = tried(() => text(Shells.createShellField(scene, w, kit, { seed, floor: band, count, types: Shells.SHELL_TYPES }).items.filter((it, i) => !LM || i !== LM.shell).map((it) => [it.type, it.x, it.y, it.z, it.ph])));
  out.hunters = tried(() => { const f = Foes.createFoes(scene, w, { seed }, {}); if (withCurrents && CUmod.currentsOn(band) && w.rift) { const sh = Shells.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 });
      w.__curPlan = CUmod.layBand(w, seed, band, { garden: GDmod.layGarden(w, seed, band, sh), shells: sh, hooks: f.hooks.map((h) => ({ x: h.x, z: h.z })) }); moveFor(w, f, seed);
      out.currents = text(w.__curPlan.list.map((c) => [c.id, c.tier, c.half, c.pts || [c.x, c.z, c.r0, c.r1]])); } const kept = (list, k) => (LM ? list.filter((_, i) => !LM.gone[k].has(i)) : list); return text({ biters: kept(f.biters, 'biters').map((b) => [v3(b.pos), v3(b.home), b.wig]), hooks: kept(f.hooks, 'hooks').map((h) => [h.x, h.z, h.y0, h.ph]), anglers: kept(f.anglers, 'anglers').map((a) => [v3(a.pos), v3(a.home), a.yaw, a.ph]), mines: kept(f.mines, 'mines').map((m) => [v3(m.pos), m.ph]), leeches: kept(f.leeches, 'leeches').map((l) => [v3(l.pos)]) }); });
  out.keeper = tried(() => (w.hall ? (() => { const s = Boss.createSum(scene, w, { seed }, {}); return text({ hp: v3(s.debug.hp), home: s.debug.home, n: s.debug.N }); })()
    : band === 0 && Mason?.layMasonGround && w.keeperGround ? (() => { const kg = w.keeperGround, sp = w.spawn, P = Mason.layMasonGround(w, { x: kg.x, z: kg.z, face: Math.atan2(wrapD(sp.x - kg.x), wrapD(sp.z - kg.z)) }); return text({ kind: 'mason', x: P.x, z: P.z, face: P.face, den: P.den, refuges: P.refuges }); })() // the Mason's ground (main.js bandMason)
    : (() => { const g = Guards.createGuard(scene, w, { seed, floor: band }, {}); return text({ kind: g.kind, pos: v3(g.pos), yaw: g.yaw }); })()));
  out.chance = text([w.rand(), w.rand(), w.rand(), w.openSpot(), w.openSpot(10)]);
  for (const k of without) delete out[k];
  const failed = Object.entries(out).filter(([, v]) => v.startsWith('could not')).map(([k, v]) => `${k} ${v}`);
  console.log(`seed ${seed} band ${band + 1}  ${size} m  ${text(out)}  (${w.pieces().filter((p) => !skip(p.x, p.z)).length} pieces, ${solids.filter((c) => (!LM || !skip(c.x, c.z)) && !domeOut(c)).length} solid, ${w.schools.length} swarms)${failed.length ? `  NOT IN IT: ${failed.join('; ')}` : ''}`);
  if (parts) console.log('   ' + Object.entries(out).map(([k, v]) => `${k} ${v}`).join('  '));
  if (w.gate) console.log(`   + gate ${text({ at: [w.gate.x, w.gate.y, w.gate.z, w.gate.yaw], solids: (w.gateSolids || []).map((c) => [c.x, c.y, c.z, c.r, c.top]) })}  (the ancestors' gate, the job "gate": a new thing, not in the line above; its solids are its own list, world.gateSolids)`);
  w.dispose();
}
