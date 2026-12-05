// Freezes a world: runs the band builder headless for each band and writes what stands where, with its beds, to a folder (--out). Since load1 the game
// plays world/edits.js and world/frozen.js is baked from it (tools/bake_world.mjs); this keeps the old whole-world writer for looking at other worlds.
//   node tools/freeze_world.mjs --seed 130                        all five bands from one seed, into world/frozen.js and world/bed-b1.js ... bed-b5.js
//   node tools/freeze_world.mjs --bands 190,261,207,26,258         each band from its own seed (bands are built from their seed and number alone)
//   node tools/freeze_world.mjs --seed 316 --out out/frozen-316    write somewhere else (a folder): to look at, or to install by copying into world/
// The game reads world/frozen.js (main.js imports it); a new file is the whole of swapping the world: run this, then node tools/frozen_check.mjs.
// Only what is in world/ is installed; the edits made by hand (tools/world_edit.mjs) live in that file, so re-freezing over it throws them away:
// the tool refuses to write over a file with hand edits unless given --force (and says which).
import fs from 'node:fs'; import path from 'node:path'; import zlib from 'node:zlib'; import { execFileSync } from 'node:child_process';
import { load } from './headless.mjs';
import { survey } from './plan_survey.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const MAIN = import.meta.url === `file://${process.argv[1]}`;
const seedArg = MAIN ? take('--seed') : null, bandsArg = MAIN ? take('--bands') : null, outArg = MAIN ? take('--out') : null, force = args.includes('--force');
const seeds = bandsArg ? bandsArg.split(',').map(Number) : Array(5).fill(Number(seedArg ?? 130));
if (MAIN && (seeds.length !== 5 || seeds.some((s) => !Number.isFinite(s)))) { console.error('give --seed N or --bands a,b,c,d,e (five seeds, the 1st band first)'); process.exit(2); }
const OUT = path.resolve(ROOT, outArg || 'world');
const r2 = (v) => Math.round(v * 100) / 100, r1 = (v) => Math.round(v * 10) / 10, pt = ([x, z]) => [r2(x), r2(z)];

export async function freezeBand(game, seed, band, { nursery = false, build = {} } = {}) { // (build: more for the band's builder: the bake hands the edits' record, tools/bake_world.mjs)
  const ride = await game.mod('ride.js'), Disc = await game.mod('discs.js'), Bribe = await game.mod('bribe.js').catch(() => null), Barra = band === 0 ? await game.mod('barracuda.js') : null;
  const Basin = await game.mod('basin.js').catch(() => null), GD = await game.mod('garden.js'), Sh = await game.mod('shells.js'), { SANDFLAT } = await game.mod('sandflat.js');
  let grab = null;
  const s = await survey(game, seed, band, { nursery, build, extra: async (w, out) => {
    const sh = Sh.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }), garden = GD.layGarden(w, seed, band, sh);
    const mk = w.quiet?.sandflat?.tables?.[SANDFLAT.market.table];
    const discs = Disc.layBand(w, band, seed, mk ? (x, z) => Math.hypot(x - mk.x, z - mk.z) < mk.size + 0.6 : undefined);
    const stone = band === 0 && Bribe?.layStone ? Bribe.layStone(w) : null, barra = Barra ? Barra.layBarracuda(w, seed) : null;
    const basin = w.keeperGround?.basin && Basin?.layBasin ? Basin.layBasin(w, seed) : null;
    grab = { things: w.layout.things, exact: w.layout.exact, order: w.layout.order, plan: w.bed?.plan ? JSON.parse(JSON.stringify(w.bed.plan)) : null, garden, discs, stone, barra, basin, ancestor: ride.chosenAncestor(seed, band),
      sites: w.sites.map(([x, z, r, tag]) => [r2(x), r2(z), r2(r), ...(tag ? [tag] : [])]), lm: w.landmark, top: w.landmark?.top, ceiling: w.ceiling, kg: w.keeperGround };
  } });
  return { s, ...grab };
}

export function bandRecord(seed, band, f, fn) {
  const { s } = f, idx = new Map(f.order.map((id, i) => [id, i]));
  const things = [...f.things].sort((a, b) => idx.get(a.id) - idx.get(b.id));
  const lm = f.lm && { kind: f.lm.kind, x: r2(f.lm.x), z: r2(f.lm.z), ...(f.lm.yaw !== undefined ? { yaw: Math.round(f.lm.yaw * 1000) / 1000 } : {}), ground: f.lm.ground.map(([x, z, r]) => [r2(x), r2(z), r2(r)]), ...(f.top ? { top: { name: f.top.name, x: r2(f.top.x), y: r2(f.top.y), z: r2(f.top.z) } } : {}), ...(f.lm.dome ? { dome: { x: r2(f.lm.dome.x), z: r2(f.lm.dome.z), peak: r2(f.lm.dome.peak), flat: f.lm.dome.flat, ease: f.lm.dome.ease } } : {}) };
  const mods = {
    keeper: f.kg ? { x: r2(f.kg.x), z: r2(f.kg.z), leash: f.kg.ground.leash, reach: f.kg.ground.reach, ...(f.kg.basin ? { basin: true } : {}) } : null,
    landmark: lm || null,
    garden: f.garden ? { x: r2(f.garden.x), z: r2(f.garden.z), R: r2(f.garden.R), ...(f.garden.den ? { den: pt([f.garden.den.x, f.garden.den.z]) } : {}) } : null,
    stone: f.stone ? { x: r2(f.stone.x), z: r2(f.stone.z), yaw: Math.round((f.stone.yaw || 0) * 1000) / 1000 } : null,
    barracuda: f.barra ? { seats: (f.barra.seats || []).map((q) => pt([q.x, q.z])), slab: f.barra.slab ? { x: r2(f.barra.slab.x), z: r2(f.barra.slab.z), yaw: Math.round((f.barra.slab.yaw || 0) * 1000) / 1000 } : null } : null,
    basin: f.basin ? { x: r2(f.basin.x), z: r2(f.basin.z), R: r2(f.basin.R ?? f.basin.r ?? 0) } : null,
    shells: s.shells.map(pt), discs: f.discs.map((d) => [r2(d.x), r2(d.z), d.k || d.kind || '']),
    hunters: s.hunters.map(pt), young: s.young.map(([x, z]) => pt([x, z])), leeches: s.leeches.map(([x, z, g]) => [r2(x), r2(z), g]),
    bloom: s.bloom ? { x: r2(s.bloom.x), z: r2(s.bloom.z), R: r2(s.bloom.R), home: pt(s.bloom.home) } : null,
    quiet: s.quiet ? { sandflat: { x: r2(s.quiet.sand[0]), z: r2(s.quiet.sand[1]), R: r2(s.quiet.sand.R), gate: s.quiet.sand.gate && pt([s.quiet.sand.gate.x, s.quiet.sand.gate.z]), tables: s.quiet.sand.tables.map(pt), burrows: s.quiet.sand.burrows.map(pt), puffer: s.quiet.sand.puffer.map(r2) },
      reef: { x: r2(s.quiet.reef[0]), z: r2(s.quiet.reef[1]), R: r2(s.quiet.reef.R), station: s.quiet.reef.station.map(r2), heads: s.quiet.reef.heads.map((h) => h.map(r2)) },
      kelpwood: { x: r2(s.quiet.kelp.mid[0]), z: r2(s.quiet.kelp.mid[1]), R: r2(s.quiet.kelp.R), clearing: s.quiet.kelp.clearing.map(r2), nook: s.quiet.kelp.nook.map(r2), lanes: s.quiet.kelp.lanes.map((l) => l.map(pt)) },
      colonnade: s.quiet.columns.map(([x, z, st]) => [r2(x), r2(z), st]) } : null,
    currents: s.currents ? { rides: s.currents.rides.map((q) => ({ id: q.id, x: r2(q.x), z: r2(q.z), ...(q.from !== undefined ? { from: q.from } : {}) })), list: s.currents.list.map((c) => ({ id: c.id, kind: c.kind, tier: c.tier, ...(c.half !== undefined ? { half: c.half } : {}), ...(c.pts ? { pts: c.pts.map(pt) } : {}), ...(c.x !== undefined ? { x: r2(c.x), z: r2(c.z) } : {}), ...(c.r0 !== undefined ? { r0: r2(c.r0), r1: r2(c.r1) } : {}) })) } : null,
  };
  return { band: band + 1, name: s.title.split(' · ')[1], seed, size: s.size, frame: [0, 0], arrival: pt(s.spawn), dressing: seed, ancestor: f.ancestor ?? null, ceiling: f.ceiling,
    goal: pt([s.goal?.[0] ?? 0, s.goal?.[1] ?? 0]), rift: s.lines ? { edge: s.lines.edge.filter((_, i) => i % 4 === 0).map(([x, z]) => [r1(x), r1(z)]) } : null,
    bed: fn, places: f.sites, modules: mods, things };
}

// the file: one band's head on a few lines, then one thing to a line, keys in the order they were written down
export const BAKE_HEAD = ['// The frozen world, baked: what stands where, band by band, the seed with the hand edits laid on it. Written by tools/bake_world.mjs from',
  "// world/edits.js; the game does not load it (it lays each band from its seed and world/edits.js). For plans, pictures and checks (tools/frozen_check.mjs",
  "// proves it is the game's world). What each field is: world/README.md. Positions in metres, x and z, in the band's frame (`frame`); turns in radians;",
  "// every thing stands on the bed (its height is the bed's at its x, z). Do not edit it by hand: edit with tools/world_edit.mjs, which bakes it again."];
export function write(bands, made, out = OUT, beds = {}, { head = BAKE_HEAD, name = 'frozen.js' } = {}) {
  fs.mkdirSync(out, { recursive: true });
  const L = [...head];
  const imps = []; bands.forEach((b) => { for (const k of ['bed', 'bedNursery']) if (b[k]) imps.push(`import ${k}${b.band} from './${b[k]}';`); });
  L.push(...imps, '', 'export default {', `  "version": 1,`, `  "made": ${JSON.stringify(made)},`, '  "bands": [');
  for (const b of bands) {
    const head = { ...b }; delete head.things; delete head.places; delete head.modules; delete head.bed; delete head.bedNursery;
    L.push('    {');
    for (const [k, v] of Object.entries(head)) L.push(`      ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
    if (b.bed) L.push(`      "bed": bed${b.band},`); if (b.bedNursery) L.push(`      "bedNursery": bedNursery${b.band},`);
    L.push('      "places": [', ...b.places.map((p, i) => `        ${JSON.stringify(p)}${i < b.places.length - 1 ? ',' : ''}`), '      ],');
    L.push('      "modules": {'); const me = Object.entries(b.modules);
    me.forEach(([k, v], i) => L.push(`        ${JSON.stringify(k)}: ${JSON.stringify(v)}${i < me.length - 1 ? ',' : ''}`)); L.push('      },');
    L.push('      "things": [', ...b.things.map((t, i) => `        ${JSON.stringify(t)}${i < b.things.length - 1 ? ',' : ''}`), '      ]');
    L.push(`    }${b === bands[bands.length - 1] ? '' : ','}`);
  }
  L.push('  ]', '};', '');
  const file = path.join(out, name); fs.writeFileSync(file, L.join('\n'));
  for (const [name, plan] of Object.entries(beds)) fs.writeFileSync(path.join(out, name), `// The bed of one band, as bed.js planned it when the world was frozen (world.bed.plan): loaded in place of planning it again (BED.load). Generator metres, not the band's frame.\nexport default ${JSON.stringify(plan)};\n`);
  return file;
}

export function sizes(out = OUT) {
  return fs.readdirSync(out).filter((f) => f.endsWith('.js')).map((f) => { const b = fs.readFileSync(path.join(out, f)); return [f, b.length, zlib.gzipSync(b, { level: 9 }).length]; });
}

if (MAIN && !outArg) { console.error('since load1 (5 Dec) the game plays world/edits.js (each band\'s seed and the hand edits) and world/frozen.js is baked from it (tools/bake_world.mjs).\nThis tool still writes a whole world the old way, with its beds, to look at: give --out <folder>. To play another world, put its seeds in world/edits.js and run node tools/bake_world.mjs.'); process.exit(2); }
if (MAIN) {
  const installed = path.join(OUT, 'frozen.js');
  if (fs.existsSync(installed) && !force) { const src = fs.readFileSync(installed, 'utf8'); const hand = (src.match(/"edits": \[[^\]]+\]/) || [])[0];
    if (/"edited": true/.test(src)) { console.error(`${path.relative(ROOT, installed)} has hand edits (see its "edits" lists): give --force to throw them away, or --out another folder`); process.exit(2); } }
  const game = await load(), t0 = Date.now(), bands = [], beds = {};
  for (let b = 0; b < 5; b++) {
    const f = await freezeBand(game, seeds[b], b), fn = `bed-b${b + 1}.js`;
    const rec = bandRecord(seeds[b], b, f, f.plan ? fn : null); if (f.plan) beds[fn] = f.plan;
    if (b === 0) { // the nursery's pieces: laid over the frozen band as the game lays them on a first dive (world.js layNursery), written as an optional group
      const W = await game.mod('world.js'), { bandRecord: inner } = await game.mod('layout.js'), THREE = game.THREE;
      const probe = { ...rec, bed: f.plan, bedNursery: null };
      const w = W.createWorld(new THREE.Scene(), { seed: seeds[0], floor: 0, nest: null, nursery: true, layout: inner(probe) });
      const nurse = w.layout.things.filter((t) => /^b1\.nursery/.test(t.id)), idx = new Map(w.layout.order.map((id, i) => [id, i]));
      nurse.sort((a, b2) => idx.get(a.id) - idx.get(b2.id)); rec.things.push(...nurse); if (w.bed?.plan) { beds['bed-b1-nursery.js'] = JSON.parse(JSON.stringify(w.bed.plan)); rec.bedNursery = 'bed-b1-nursery.js'; }
      w.dispose();
    }
    bands.push(rec); console.log(`band ${b + 1}: seed ${seeds[b]}, ${rec.things.length} things, ${rec.places.length} places`);
  }
  const sha = (() => { try { return execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return '?'; } })();
  const made = `tools/freeze_world.mjs ${bandsArg ? `--bands ${bandsArg}` : `--seed ${seeds[0]}`}, at ${sha}, ${new Date().toISOString().slice(0, 10)}`;
  write(bands, made, OUT, beds);
  for (const [f, raw, gz] of sizes(OUT)) console.log(`  ${path.relative(ROOT, path.join(OUT, f))}: ${(raw / 1024).toFixed(0)} kB, gzipped about ${(gz / 1024).toFixed(0)} kB`);
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
}
