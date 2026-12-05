// Bakes the world: the seed with the hand edits laid on it, written out whole as world/frozen.js (the job "load1", 5 Dec; world/README.md).
//   node tools/bake_world.mjs [--edits world/edits.js] [--out world] [--check]
// The game does not load the bake: it lays each band from its seed and lays the hand edits of world/edits.js on top (game/layout.js editsRecord).
// The bake is an export, for plans, pictures and checks: every thing of every band where the game puts it, the bands' places and what the other
// modules lay (for reference), as world/frozen.js always held. It also writes, into world/edits.js, the world's revision (`rev`: the number of hand
// edits and a hash of where everything stands, which a save names: main.js worldId) and what the seed gives that the game reads from the edits file
// (each band's `size` and `ancestor`, the 1st band's `keep`), so the two files always agree. tools/world_edit.mjs bakes after every edit;
// tools/frozen_check.mjs proves the bake is the game's world and that it is up to date. --check writes nothing and exits 1 if either file would change.
// No bed files: the bed is planned from the band (in the game too); the plans it would be are the same to the byte.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { load } from './headless.mjs';
import { freezeBand, bandRecord as recordOf, write } from './freeze_world.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
const r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
const wrapP = (v, S) => ((v % S) + S) % S, wrapD = (d, S) => d - S * Math.round(d / S);

// the world's revision, as main.js counted it from world/frozen.js (so a save made before the edits file names the same world): the number of hand
// edits and an FNV hash of each band's seed, size, frame, arrival, goal, rift, places, modules and things (but the ancestors' gate)
export function revOf(bands) {
  let h = 2166136261 >>> 0, edits = 0;
  for (const b of bands) { edits += (b.edits || []).length; const t = JSON.stringify([b.seed, b.size, b.frame, b.arrival, b.goal, b.rift, b.places, b.modules, (b.things || []).filter((x) => x.kind !== 'gate'), ...(b.recipe ? [b.recipe] : [])]); // (hooks: a band's recipe counts too, only where it has one) // (the ancestors' gate, the job "gate", is a new thing laid after the band and moves nothing: a save made before it names the same world; a hand edit of it counts as an edit)
    for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } }
  return `e${edits}-${h.toString(36)}`;
}

// slide a whole band record by (dx, dz) round its square: what shift-band does (a relabelling; the band as played is the same)
export function slide(rec, dx, dz) {
  const S = rec.size;
  const sh = (v) => { if (Array.isArray(v)) { if (v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number') return [r2(wrapP(v[0] + dx, S)), r2(wrapP(v[1] + dz, S)), ...v.slice(2)]; if (v.length && Array.isArray(v[0]) && typeof v[0][0] === 'number') return v.map(([x, z, ...more]) => [r2(x + dx), r2(z + dz), ...more]); return v.map(sh); } // (a line of points is slid whole, not wrapped point by point)
    if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = k === 'size' ? x : sh(x); if (typeof v.x === 'number' && typeof v.z === 'number') { o.x = r2(wrapP(v.x + dx, S)); o.z = r2(wrapP(v.z + dz, S)); } return o; } return v; };
  rec.things = rec.things.map((t) => ({ ...t, x: r2(wrapP(t.x + dx, S)), z: r2(wrapP(t.z + dz, S)) }));
  rec.arrival = sh(rec.arrival); rec.goal = sh(rec.goal); if (rec.rift) rec.rift = { edge: rec.rift.edge.map(([x, z]) => [r2(x + dx), r2(z + dz)]) }; rec.places = rec.places.map(sh); rec.modules = sh(rec.modules);
  return rec;
}

// where each thing of a band stands once the hand edits are laid on the band as generated (in the generator's frame): a thing an edit names stands where
// it says; a thing inside it is carried with it (turned round it and moved, as game/layout.js does)
function place(things, edits, S, exact) { // (exact: each thing's place as laid, unrounded: game/layout.js `exact`)
  const byId = new Map(edits.map((t) => [t.id, t])), map = new Map(); // id -> [gx, gz, nx, nz, dyaw] of the edited thing that carries it
  const parentOf = (id) => id.slice(0, id.lastIndexOf('.'));
  const out = [];
  for (const t0 of things) {
    const ex = exact?.get(t0.id), t = ex ? { ...t0, x: ex[0], z: ex[1], ...(t0.yaw !== undefined || ex[2] ? { yaw: ex[2] } : {}) } : t0;
    let carry = null; for (let p = parentOf(t.id); p.includes('.'); p = parentOf(p)) if (map.has(p)) { carry = map.get(p); break; }
    const e = byId.get(t.id);
    if (e && !e.removed && !e.added && !t.fixed && !t.optional) {
      const yaw = e.yaw ?? (carry ? (t.yaw ?? 0) + carry[4] : t.yaw ?? 0);
      map.set(t.id, [t.x, t.z, e.x, e.z, yaw - (t.yaw ?? 0)]);
      const o = { ...t0, x: r2(wrapP(e.x, S)), z: r2(wrapP(e.z, S)) }; const y = r3(yaw); if (y) o.yaw = y; else delete o.yaw; out.push(o); continue; }
    if (carry) { const [px, pz, nx, nz, dyaw] = carry, c = Math.cos(dyaw), s = Math.sin(dyaw), ox = wrapD(t.x - px, S), oz = wrapD(t.z - pz, S);
      map.set(t.id, [t.x, t.z, nx + ox * c + oz * s, nz - ox * s + oz * c, dyaw]);
      const o = { ...t0, x: r2(wrapP(nx + ox * c + oz * s, S)), z: r2(wrapP(nz - ox * s + oz * c, S)) }; if (dyaw) { const y = r3((t.yaw ?? 0) + dyaw); if (y) o.yaw = y; else delete o.yaw; } out.push(o); continue; }
    out.push(t0);
  }
  return out;
}

// (hooks) whether a band's recipe sets any lever off its default (world.js RECIPE)
export const leverOn = (W, recipe) => !!recipe && Object.entries(recipe).some(([z, o]) => Object.entries(o || {}).some(([k, v]) => W.RECIPE[z]?.[k] && v !== W.RECIPE[z][k].def));
// the bake of one band: the band built from its seed with its edits (as the game builds it), written down whole
export async function bakeBand(game, E, b) {
  const { editsRecord, isHook } = await game.mod('layout.js'), W = await game.mod('world.js'), THREE = game.THREE, ride = await game.mod('ride.js');
  // (a band whose layout is edited is laid zone by zone from the pins of the band as generated: world.js ZONES; layout.js editsRecord)
  // (hooks) and so is a band with a recipe setting (world.js RECIPE): its lever's zone laid anew, every other zone from its pin
  const e0 = E.bands[b], seed = e0.seed, pins = (e0.things || []).length || leverOn(W, e0.recipe) ? (() => { const g = game.build(seed, b, e0.ancestor !== null && e0.ancestor !== undefined ? { ancestor: e0.ancestor } : {}), p = g.world.zones.map((z) => [z.name, z.r, z.d, z.x, z.cap]); g.world.dispose(); return p; })() : undefined;
  const e = { ...e0, pins }, rec = editsRecord(e);
  // (the modules are written as the generator lays them, for reference, as world/frozen.js always had them: a Leech's home set by hand is marked in
  // `modules.leeches` alone, so the build for them leaves the hand-set homes out; the layout is the same either way)
  const f = await freezeBand(game, seed, b, { build: { layout: { ...rec, modules: {} } } }), full = recordOf(seed, b, f, null);
  const S = full.size, [fx, fz] = e.frame || [0, 0];
  const handIds = new Set((e.things || []).map((t) => t.id)), edits = (rec.things || []).filter((t) => handIds.has(t.id)); // (the record's edits, in the generator's frame; the kept jars are not edits)
  const gone = new Set(edits.filter((t) => t.removed).map((t) => t.id)), isGone = (id) => [...gone].some((g) => id === g || id.startsWith(`${g}.`));
  const addedIds = edits.filter((t) => t.added).map((t) => t.id), inAdded = (id) => addedIds.some((a) => id.startsWith(`${a}.`)); // (what an added thing's builder makes inside it is written after it, as part of it: a full record leaves out what it does not list)
  const inner = full.things.filter((t) => inAdded(t.id));
  let things = place(full.things.filter((t) => !isGone(t.id) && !t.added && !inAdded(t.id)), edits, S, f.exact);
  things = [...things, ...edits.filter((t) => t.added).flatMap((t) => [{ ...t }, ...inner.filter((o) => o.id.startsWith(`${t.id}.`))])];
  things.push(...edits.filter((t) => isHook(t.kind) && !t.removed).map((t) => ({ ...t }))); // (hooks: a hook moved by hand, as its edit says: the build lays it there; its parts are in `modules`)
  if (b === 0) { // the nursery's pieces, laid over the band as the game lays them on a first dive (world.js lateNursery), written as an optional group
    const w = W.createWorld(new THREE.Scene(), { seed, floor: 0, nest: null, nursery: true, layout: rec });
    const nurse = w.layout.things.filter((t) => /^b1\.nursery/.test(t.id)), idx = new Map(w.layout.order.map((id, i) => [id, i]));
    nurse.sort((a, c) => idx.get(a.id) - idx.get(c.id)); things.push(...nurse); w.dispose();
  }
  full.things = things;
  if (e.arrival) full.arrival = [r2(e.arrival[0] - fx), r2(e.arrival[1] - fz)].map((v) => r2(wrapP(v, S))); // (the edits are in the band's frame; slid below with everything)
  const hand = new Map((e.leeches || []).map(([i, x, z]) => [i - 1, [x, z]]));
  full.modules.leeches = full.modules.leeches.map((h, i) => (hand.has(i) ? [r2(wrapP(hand.get(i)[0] - fx, S)), r2(wrapP(hand.get(i)[1] - fz, S)), h[2], 'hand'] : h));
  if (fx || fz) slide(full, fx, fz);
  if (e.frame && (fx || fz)) full.frame = [r2(fx), r2(fz)];
  const order = ['band', 'name', 'seed', 'size', 'frame', 'arrival', 'dressing', 'ancestor', 'ceiling', 'goal', 'rift', 'edited', 'edits', 'recipe', 'pins', 'bed', 'bedNursery', 'places', 'modules', 'things'];
  if ((e.edits || []).length) { full.edited = true; full.edits = e.edits; }
  full.bed = null; full.ancestor = ride.chosenAncestor(seed, b) ?? null; if (pins) full.pins = pins; if (leverOn(W, e0.recipe)) full.recipe = e0.recipe; // (hooks: the band's recipe, so a build from the bake is the game's) // (an edited band is laid from its zones' pins: the bake says so, so a build from it is the game's)
  // what the seed gives that the game reads from the edits file: the band's size, the 2nd band's ancestor, and (the 1st band) the five great jars as
  // the band lays them without the nursery, which a first dive keeps (a build with the nursery lays them elsewhere: world.js urnAt)
  const keep = b === 0 ? f.things.filter((t) => t.kind === 'great-jar' && !t.id.includes('nursery')).map((t) => ({ id: t.id, kind: t.kind, x: r2(t.x), z: r2(t.z), size: t.size, ...(t.prize !== undefined ? { prize: t.prize } : {}) })) : null;
  return { rec: Object.fromEntries(order.filter((k) => k in full).map((k) => [k, full[k]])), seedFacts: { size: S, ancestor: full.ancestor, ...(keep ? { keep } : {}), pins } };
}

export async function bake(game, E) {
  const bands = [], facts = [];
  for (let b = 0; b < E.bands.length; b++) { const { rec, seedFacts } = await bakeBand(game, E, b); bands.push(rec); facts.push(seedFacts); }
  return { bands, facts, rev: revOf(bands) };
}

// world/edits.js written back: one band's head on a few lines, an edit to a line
export const EDITS_HEAD = ["// The world the game plays: each band laid from its seed (game/world.js, zone by zone), with these hand edits on top (game/layout.js editsRecord).",
  '// Small on purpose: the game downloads it. Write it with tools/world_edit.mjs (it checks each edit, bakes world/frozen.js again and sets `rev`);',
  '// world/README.md says what every field is. Positions in metres in the band\'s frame (`frame`), turns in radians.'];
export function editsText(E) {
  const L = [...EDITS_HEAD, '', 'export default {', `  "kind": "edits",`, `  "version": ${JSON.stringify(E.version ?? 2)},`, `  "name": ${JSON.stringify(E.name)},`, `  "rev": ${JSON.stringify(E.rev)},`, `  "made": ${JSON.stringify(E.made)},`, '  "bands": ['];
  E.bands.forEach((b, i) => {
    L.push('    {'); const keys = ['band', 'seed', 'size', 'ancestor', 'frame', 'arrival', 'recipe', 'edits', 'leeches', 'things', 'keep', 'pins'].filter((k) => b[k] !== undefined);
    keys.forEach((k, j) => { const comma = j < keys.length - 1 ? ',' : '';
      if (Array.isArray(b[k]) && b[k].length && typeof b[k][0] === 'object' && !Array.isArray(b[k][0])) L.push(`      ${JSON.stringify(k)}: [`, ...b[k].map((t, n) => `        ${JSON.stringify(t)}${n < b[k].length - 1 ? ',' : ''}`), `      ]${comma}`);
      else if (k === 'edits' && b[k].length) L.push(`      "edits": [`, ...b[k].map((t, n) => `        ${JSON.stringify(t)}${n < b[k].length - 1 ? ',' : ''}`), `      ]${comma}`);
      else L.push(`      ${JSON.stringify(k)}: ${JSON.stringify(b[k])}${comma}`); });
    L.push(`    }${i < E.bands.length - 1 ? ',' : ''}`); });
  L.push('  ]', '};', ''); return L.join('\n');
}

// bake and write both files; returns what changed
export async function bakeAndWrite(game, E, editsFile, { check = false, quiet = false } = {}) {
  const out = path.dirname(editsFile); let baked = null;
  // (the kept jars are where the band, with its edits, lays them without the nursery; an edit can move them (they are picked from the claimed ground),
  // and they are pinned while the band is laid, so the bake is made again with the new ones until they stand still: once, or twice after an edit)
  for (let n = 0; n < 4; n++) { baked = await bake(game, E); const was = JSON.stringify(E.bands.map((b) => b.keep || null));
    E.bands.forEach((b, i) => { b.size = baked.facts[i].size; b.ancestor = baked.facts[i].ancestor; if (baked.facts[i].keep) b.keep = baked.facts[i].keep; if (baked.facts[i].pins) b.pins = baked.facts[i].pins; else delete b.pins; });
    if (JSON.stringify(E.bands.map((b) => b.keep || null)) === was) break; }
  const { bands, rev } = baked; E.rev = rev;
  const sha = (() => { try { return execFileSync('git', ['-C', ROOT, 'rev-parse', '--short', 'HEAD']).toString().trim(); } catch { return '?'; } })();
  const made = `tools/bake_world.mjs from ${path.relative(ROOT, editsFile)} (seed ${E.name}, ${bands.reduce((n, b) => n + (b.edits || []).length, 0)} hand edits), at ${sha}`;
  const bakeFile = path.join(out, 'frozen.js'), was = fs.existsSync(bakeFile) ? fs.readFileSync(bakeFile, 'utf8') : '', wasE = fs.readFileSync(editsFile, 'utf8');
  const strip = (t) => t.replace(/^ {2}"made": .*$/m, '');
  const tmp = fs.mkdtempSync(path.join(path.resolve(ROOT, 'out'), 'bake-')); write(bands, made, tmp, {}); const now = fs.readFileSync(path.join(tmp, 'frozen.js'), 'utf8'); fs.rmSync(tmp, { recursive: true });
  const nowE = editsText({ ...E, made: E.made });
  const changed = { bake: strip(was) !== strip(now), edits: strip(wasE) !== strip(nowE) };
  if (!check) { if (changed.bake) fs.writeFileSync(bakeFile, now); if (changed.edits) fs.writeFileSync(editsFile, nowE); }
  if (!quiet) console.log(`bake ${path.relative(ROOT, bakeFile)}: ${changed.bake ? (check ? 'OUT OF DATE' : 'written') : 'up to date'}; ${path.relative(ROOT, editsFile)}: ${changed.edits ? (check ? 'OUT OF DATE (rev or seed facts)' : 'rev and seed facts written') : 'up to date'} (rev ${rev})`);
  return { changed, rev, bands };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
  const file = path.resolve(take('--edits') || path.join(ROOT, 'world/edits.js')), check = args.includes('--check');
  fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
  const E = (await import(`file://${file}?t=${Date.now()}`)).default, game = await load(), t0 = Date.now();
  const { changed } = await bakeAndWrite(game, E, file, { check });
  console.log(`done in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  process.exit(check && (changed.bake || changed.edits) ? 1 : 0);
}
