// Hand edits on the world, by small verbs: the tool George's prompts go through ("move this column left"). Node, no browser (but --plan draws,
// under the lock). Bands count from 1 here, as the files do; positions are metres in the band's frame (what the plans show).
// (load1, 5 Dec) It writes world/edits.js, the small file the game loads (each band's seed and the hand edits on it), and then bakes world/frozen.js
// again (tools/bake_world.mjs: every thing of every band, for plans, pictures and checks) and the world's revision. What it lists and shows is read
// from the bake made afresh from the edits.
//   node tools/world_edit.mjs [--file world/edits.js] [--plan out.jpg] [--force] <verb> ...
//   list <band> [kind | near x z r]           what stands there: id, kind, x, z, and whether the game reads its place from the file
//   show <id>                                 one thing, all it is made of in the file, and what holds it
//   move <id> --dx a --dz b | --to x z         a thing and everything in it (a ruin's columns go with the ruin)
//   rotate <id> --by a                         turned round its own middle, a radians (a yaw: +z toward +x)
//   remove <id>                                taken out, with everything in it
//   add <band> <kind> --at x z [--yaw a] [--h m] [--len m] [--size x,y,z] [--capital false]   a column, a fallen column, a rock or a boulder
//   shift-band <band> --dx a --dz b            the whole band slid round its square (it wraps): only where its edge falls changes; play does not
//   set-arrival <band> --at x z                where a fish coming down from the band above arrives (bands 2 to 5; band 1 starts at its nest)
//   overlaps [band]                            every two things whose solids overlap, and dressing standing in a solid
//   move-home <band> leech <i> --to x z        a Leech's (or black swallower's) home, the i-th of the band's `modules.leeches` (counted from 1): the game reads
//                                              it from the file once moved (foes.js; marked 'hand'). Checked: in the band, out of the rift and of anything solid, clear of
//                                              claimed ground as the Leeches' own rule keeps (r x 0.75 + 2 m), 20 m from the start (bed24)
//   (hooks, 5 Dec) the places laid by a rule of their own, moved with the same verb by their one id a band (game/layout.js HOOKS):
//   move b<band>.nest | b<band>.garden | b<band>.landmark | b<band>.keeper-ground --dx a --dz b | --to x z
//                                              the nest (bands 2-5), the octopus's garden, the landmark (bands 1, 2, 4), the keeper's ground (the Mason's on band 1,
//                                              the Keeper's basin on band 3), with everything that belongs to it; checked by tools/hooks.mjs (not into the rift, the
//                                              palace hall, a solid or another place's ground), and what else moved with it is printed. `list <band>` lists them too
//   levers <band>                              the band's zones, in the order they are laid, and each zone's levers (world.js RECIPE) with its value now
//   set <band> <zone> <lever> <value>          a lever of one zone of one band: the zone is laid anew, every other zone keeps its runs of chance (the band's
//                                              recipe, in world/edits.js); the lever's own number (`default`) takes the setting out
// Every edit checks itself (in the band, out of the rift, no solid of it in another's unless --force), writes one entry and one log line into
// world/edits.js (the game plans the bed round the band as it now stands), bakes, and with --plan draws the band before and after.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { load } from './headless.mjs';
import { bake, bakeAndWrite } from './bake_world.mjs';
import { NATURAL, dressingThrough } from './plan_survey.mjs';
import { hooksOf, moveReport, HOOK_ID } from './hooks.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2);
const take = (f, n = 1) => { const i = args.indexOf(f); if (i < 0) return null; const v = args.slice(i + 1, i + 1 + n); args.splice(i, n + 1); return n === 1 ? v[0] : v; };
const flag = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const FILE = path.resolve(take('--file') || path.join(ROOT, 'world/edits.js')), BAKE = path.join(path.dirname(FILE), 'frozen.js'), PLAN = take('--plan'), force = flag('--force'), showAll = flag('--all');
const [verb, ...rest] = args;
const game = await load(), { bandRecord, editsRecord, can, PREC } = await game.mod('layout.js'), { RECIPE } = await game.mod('world.js');
const readFile = async (f) => (await import(`file://${f}?t=${Date.now()}${Math.random()}`)).default;
const E = await readFile(FILE); if (E.kind !== 'edits') die(`${path.relative(ROOT, FILE)} is not an edits file (world/edits.js): since load1 the hand edits live there, and world/frozen.js is baked from it`);
fs.mkdirSync(path.join(ROOT, 'out'), { recursive: true });
const F = { bands: (await bake(game, E)).bands }; // the whole world as the game lays it, from the edits (the bake, made afresh)
const r2 = (v) => Math.round(v * PREC.at) / PREC.at, r3 = (v) => Math.round(v * PREC.turn) / PREC.turn;
const bandOfId = (id) => { const m = /^b(\d)\./.exec(id); if (!m) die(`not an id: ${id}`); return +m[1] - 1; };
function die(msg) { console.error(msg); process.exit(1); }
const optsOf = (rec, more = {}) => ({ layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}), ...more });
const build = (raw, more) => { const rec = bandRecord(raw); return game.build(rec.seed, raw.band - 1, optsOf(rec, more)); };
const T = (b) => F.bands[b].size, wrapP = (v, S) => ((v % S) + S) % S, wrapD = (d, S) => d - S * Math.round(d / S);
const holder = (b, id) => F.bands[b].things.filter((t) => id.startsWith(`${t.id}.`)); // what a thing is part of
const inside = (b, id) => F.bands[b].things.filter((t) => t.id.startsWith(`${id}.`)); // what is part of it
const editable = (b, t, what) => can(t.kind, what) && !t.fixed && !holder(b, t.id).some((h) => h.fixed) && !t.optional;
const why = (b, t) => (t.fixed || holder(b, t.id).some((h) => h.fixed) ? `part of ${holder(b, t.id).find((h) => h.fixed)?.id || t.id}, which the game builds as it always has (the rift's stones, the quiet side, the nursery)` : `the game does not read a ${t.kind}'s place from the file yet`);
const find = (id) => { const b = bandOfId(id), t = F.bands[b].things.find((x) => x.id === id); if (!t) die(`no ${id} in ${path.relative(ROOT, FILE)}`); return [b, t]; };

// the solids of the band built from a (possibly edited) record: each with the thing it belongs to
const solidsOf = (raw) => { const B = build(raw), [fx, fz] = raw.frame || [0, 0], S = raw.size; const out = B.solids.map((c) => ({ ...c, x: wrapP(c.x + fx, S), z: wrapP(c.z + fz, S) })); return { B, solids: out }; };
const vertical = (c) => (c.top !== undefined ? [-1e9, c.top] : [c.y - c.r, c.y + c.r]);
const touch = (a, b, S, pad = 0.05) => Math.hypot(wrapD(a.x - b.x, S), wrapD(a.z - b.z, S)) < a.r + b.r - pad && vertical(a)[0] < vertical(b)[1] && vertical(b)[0] < vertical(a)[1];
function clashes(raw, id) { // the solids of thing `id` (and what is in it) against every other thing's
  const { B, solids } = solidsOf(raw), S = raw.size, mine = solids.filter((c) => c.thing && (c.thing === id || c.thing.startsWith(`${id}.`))), up = (tid) => id.startsWith(`${tid}.`);
  const out = []; for (const a of mine) for (const c of solids) { if (!c.thing || c.thing === id || c.thing.startsWith(`${id}.`) || up(c.thing)) continue; if (touch(a, c, S)) out.push(`${a.thing} touches ${c.thing} at (${r2(c.x)}, ${r2(c.z)})`); }
  const rift = B.world.rift, [fx, fz] = raw.frame || [0, 0], inRift = rift ? mine.filter((c) => rift.in(c.x - fx, c.z - fz) > -c.r) : [];
  for (const c of inRift) out.push(`${c.thing} stands in the rift at (${r2(c.x)}, ${r2(c.z)})`);
  B.world.dispose(); return { out: [...new Set(out)], n: mine.length };
}
// the edits file: an edit of a thing (where it stands now, in the band's frame) by its id
const eb = (b) => E.bands[b], eThings = (b) => (eb(b).things ||= []), eGet = (b, id) => eThings(b).find((t) => t.id === id);
function eSet(b, o) { // a thing of the bake as it now stands, written as its edit (kept with its other fields if it was added by hand)
  const was = eGet(b, o.id), rec = was?.added ? { ...was, x: o.x, z: o.z } : { id: o.id, kind: o.kind, x: o.x, z: o.z };
  if (o.yaw !== undefined) rec.yaw = o.yaw; else delete rec.yaw;
  if (was) eThings(b)[eThings(b).indexOf(was)] = rec; else eThings(b).push(rec); }
// written: the log line, world/edits.js, then the bake (world/frozen.js) and the revision
async function save(edited, note) {
  if (edited !== null) eb(edited).edits = [...(eb(edited).edits || []), `${new Date().toISOString().slice(0, 16).replace('T', ' ')} ${note}`];
  for (const b of E.bands) { if (b.things && !b.things.length) delete b.things; if (b.leeches && !b.leeches.length) delete b.leeches; }
  await bakeAndWrite(game, E, FILE);
}
function plan(b, before, marks, label) {
  if (!PLAN) return; const env = { ...process.env, CHROME: process.env.CHROME || '/usr/bin/google-chrome' };
  const a = ['tools/shot_map.mjs', '0', String(b), PLAN, '--frozen', BAKE, ...(before ? ['--beside-frozen', before] : []), ...(marks.length ? ['--mark', marks.map((m) => m.join(',')).join(';')] : []), ...(label ? ['--label', label] : []), ...(b === 1 ? [] : ['--nocurrents'].slice(0, 0))];
  execFileSync('flock', ['-w', '7200', '/tmp/oarfish-heavy.lock', 'timeout', '-k', '30', '900', 'node', ...a], { cwd: ROOT, env, stdio: 'inherit' }); console.log(`plan: ${PLAN}`);
}
const snapshot = () => { const dir = path.join(ROOT, 'out', 'edit-before', String(Date.now())); fs.mkdirSync(dir, { recursive: true }); for (const f of fs.readdirSync(path.dirname(FILE))) if (f.endsWith('.js')) fs.copyFileSync(path.join(path.dirname(FILE), f), path.join(dir, f)); return path.join(dir, 'frozen.js'); };
const fmt = (t) => `${t.id.padEnd(34)} ${t.kind.padEnd(16)} ${String(t.x).padStart(7)} ${String(t.z).padStart(7)}${t.yaw !== undefined ? `  yaw ${t.yaw}` : ''}`;

function moveThing(b, t, dx, dz, dyaw = 0) { // t and everything in it, round t's middle
  const S = T(b), px = t.x, pz = t.z, c = Math.cos(dyaw), s = Math.sin(dyaw);
  for (const o of [t, ...inside(b, t.id)]) { const ox = wrapD(o.x - px, S), oz = wrapD(o.z - pz, S); o.x = r2(wrapP(px + dx + ox * c + oz * s, S)); o.z = r2(wrapP(pz + dz - ox * s + oz * c, S));
    if (dyaw) { const y = r3((o.yaw ?? 0) + dyaw); if (y) o.yaw = y; else delete o.yaw; } }
}
async function edit(b, label, change, marks, record) {
  const before = snapshot(); change(); const raw = F.bands[b];
  const ids = marks.ids || []; const problems = ids.flatMap((id) => clashes(raw, id).out);
  if (problems.length && !force) { console.log(`not written: ${problems.length} clash${problems.length === 1 ? '' : 'es'} (--force to write it anyway):\n  ${problems.join('\n  ')}`); process.exit(3); }
  if (problems.length) console.log(`written over ${problems.length} clash${problems.length === 1 ? '' : 'es'} (--force):\n  ${problems.join('\n  ')}`);
  record(); await save(b, label);
  console.log(`${label}: written to ${path.relative(ROOT, FILE)} (and baked to ${path.relative(ROOT, BAKE)})`);
  plan(b, before, marks.at || [], label);
}

// (hooks) a band's hooks where they stand now, in the band's frame
async function hooksNow(b) { const e = eb(b), [fx, fz] = e.frame || [0, 0], S = T(b), H = await hooksOf(game, editsRecord(structuredClone(e)), b); H.w.dispose();
  return Object.values(H.hooks).map((h) => ({ ...h, x: r2(wrapP(h.x + fx, S)), z: r2(wrapP(h.z + fz, S)) })); }
const restore = (dir) => { for (const f of fs.readdirSync(dir)) fs.copyFileSync(path.join(dir, f), path.join(path.dirname(FILE), f)); };
if (HOOK_ID.test(rest[0] || '') && ['move', 'rotate', 'remove', 'show'].includes(verb)) {
  const [, bn, kind] = HOOK_ID.exec(rest[0]), b = +bn - 1, h = (await hooksNow(b)).find((o) => o.kind === kind);
  if (!h) die(`band ${b + 1} has no ${kind} to move (${kind === 'nest' ? 'the 1st band\'s nest is its start' : kind === 'landmark' ? 'landmarks stand on bands 1, 2 and 4' : kind === 'keeper-ground' ? 'the keepers with a ground of their own are the Mason (band 1) and the Keeper in his basin (band 3)' : 'none laid'})`);
  if (verb === 'show') { console.log(JSON.stringify({ id: h.id, kind, x: h.x, z: h.z, ...(h.name ? { name: h.name } : {}) })); console.log(`  brings: ${h.parts}`); console.log(`  ${h.hand ? 'moved by hand (world/edits.js)' : 'where its rule lays it'}; move it with: move ${h.id} --to x z`); process.exit(0); }
  if (verb !== 'move') die(`cannot ${verb} ${h.id}: a ${kind} is laid by its own rule, which turns it (toward the start, or as it always faces) wherever it stands; it can be moved (move ${h.id} --to x z)`);
  const to = take('--to', 2), dx = to ? wrapD(+to[0] - h.x, T(b)) : +(take('--dx') || 0), dz = to ? wrapD(+to[1] - h.z, T(b)) : +(take('--dz') || 0);
  const x = r2(wrapP(h.x + dx, T(b))), z = r2(wrapP(h.z + dz, T(b))), before = snapshot(), was = structuredClone(eb(b));
  eSet(b, { id: h.id, kind, x, z }); const label = `move ${h.id} by (${r2(dx)}, ${r2(dz)}) to (${x}, ${z})`;
  const R = await moveReport(game, editsRecord(was), editsRecord(structuredClone(eb(b))), b);
  for (const l of R.placed) console.log(`  ok   ${l}`); for (const l of R.notes) console.log(`  note ${l}`); for (const l of R.problems) console.log(`  FAIL ${l}`);
  if (R.problems.length && !force) { restore(path.dirname(before)); console.log(`not written: ${R.problems.length} problem${R.problems.length === 1 ? '' : 's'} (--force to write it anyway)`); process.exit(3); }
  await save(b, label); console.log(`${label}: written to ${path.relative(ROOT, FILE)} (and baked to ${path.relative(ROOT, BAKE)})`);
  plan(b, before, [[h.x, h.z, Math.min(h.r, 12)], [x, z, Math.min(h.r, 12)]], label); process.exit(0);
}
if (verb === 'levers') {
  const b = +rest[0] - 1, e = eb(b); if (!e) die('levers <band>: 1 to 5'); const B = build(F.bands[b]), zs = B.world.zones.map((zn) => zn.name); B.world.dispose();
  console.log(`band ${b + 1}: its zones, in the order they are laid; a zone with levers lists them (name = value now, [default], what it does)`);
  for (const zn of zs) { const L = RECIPE[zn]; console.log(`  ${zn}${L ? '' : ''}`); if (L) for (const [k, d] of Object.entries(L)) { const v = e.recipe?.[zn]?.[k] ?? d.def; console.log(`      ${k} = ${v}${d.unit ? ` ${d.unit}` : ''}  [default ${d.def}${v !== d.def ? ', SET' : ''}; ${d.min} to ${d.max}]  ${d.what}`); } }
  process.exit(0);
}
if (verb === 'set') {
  const b = +rest[0] - 1, [zn, k, raw] = rest.slice(1), e = eb(b); if (!e) die('set <band> <zone> <lever> <value>');
  const d = RECIPE[zn]?.[k]; if (!d) die(`no lever ${zn}.${k}: the levers are ${Object.entries(RECIPE).flatMap(([z0, o]) => Object.keys(o).map((k0) => `${z0}.${k0}`)).join(', ')} (levers <band> lists them)`);
  const v = raw === 'default' ? d.def : Number(raw); if (!Number.isFinite(v) || v < d.min || v > d.max) die(`${zn}.${k} takes a number from ${d.min} to ${d.max} (or 'default'), not ${raw}`);
  const B0 = build(F.bands[b]), has = B0.world.zones.some((zz) => zz.name === zn); B0.world.dispose(); if (!has) die(`band ${b + 1} has no zone ${zn}`);
  const old = e.recipe?.[zn]?.[k] ?? d.def; if (old === v) die(`${zn}.${k} of band ${b + 1} is ${v} already`);
  const before = snapshot(), thingsBefore = new Map(F.bands[b].things.map((t) => [t.id, t])), was = structuredClone(e);
  e.recipe ||= {}; e.recipe[zn] ||= {}; if (v === d.def) delete e.recipe[zn][k]; else e.recipe[zn][k] = v; if (!Object.keys(e.recipe[zn]).length) delete e.recipe[zn]; if (!Object.keys(e.recipe).length) delete e.recipe;
  const label = `set ${b + 1} ${zn} ${k} ${v} (was ${old})`; await save(b, label);
  const Fn = (await import(`file://${BAKE}?t=${Date.now()}`)).default.bands[b], now = new Map(Fn.things.map((t) => [t.id, t]));
  const gone = [...thingsBefore.keys()].filter((id) => !now.has(id)), added = [...now.keys()].filter((id) => !thingsBefore.has(id)), moved = [...now.values()].filter((t) => thingsBefore.has(t.id) && Math.hypot(t.x - thingsBefore.get(t.id).x, t.z - thingsBefore.get(t.id).z) > 0.011).map((t) => t.id);
  console.log(`${label}: written to ${path.relative(ROOT, FILE)} (and baked to ${path.relative(ROOT, BAKE)})`);
  console.log(`  the band's things: ${gone.length} not laid now${gone.length ? ` (${gone.slice(0, 8).join(', ')}${gone.length > 8 ? ', ...' : ''})` : ''}, ${added.length} laid now that were not${added.length ? ` (${added.slice(0, 8).join(', ')}${added.length > 8 ? ', ...' : ''})` : ''}, ${moved.length} moved${moved.length ? ` (${moved.slice(0, 8).join(', ')})` : ''}`);
  { const R = await moveReport(game, editsRecord({ ...was, pins: eb(b).pins }), editsRecord(structuredClone(eb(b))), b); for (const l of R.notes) console.log(`  note ${l}`); } // (what else laid from the band moved with it: the garden, the nest, hunters' homes...)
  plan(b, before, [], label); process.exit(0);
}
if (verb === 'list') {
  const b = +rest[0] - 1, list = F.bands[b].things; let sel = list;
  if (rest[1] === 'near') { const [x, z, r] = rest.slice(2).map(Number), S = T(b); sel = list.filter((t) => Math.hypot(wrapD(t.x - x, S), wrapD(t.z - z, S)) <= r); }
  else if (rest[1]) sel = list.filter((t) => t.kind === rest[1] || t.id.includes(rest[1]));
  for (const t of sel) console.log(`${fmt(t)}${editable(b, t, 'm') ? '' : '   (place not read from the file)'}`);
  console.log(`${sel.length} of ${list.length} things in band ${b + 1}`);
  if (!rest[1] || rest[1] === 'hooks' || rest[1] === 'near') { const hs = (await hooksNow(b)).filter((h) => rest[1] !== 'near' || Math.hypot(wrapD(h.x - +rest[2], T(b)), wrapD(h.z - +rest[3], T(b))) <= +rest[4]);
    for (const h of hs) console.log(`${fmt({ id: h.id, kind: h.kind, x: h.x, z: h.z })}   (hook${h.hand ? ', moved by hand' : ''}: ${h.parts})`); console.log(`and ${hs.length} hook${hs.length === 1 ? '' : 's'} (laid by a rule of its own; move by id)`); }
} else if (verb === 'show') {
  const [b, t] = find(rest[0]); console.log(JSON.stringify(t)); for (const h of holder(b, t.id)) console.log(`  part of ${h.id} (${h.kind})`); for (const o of inside(b, t.id)) console.log(`  holds ${fmt(o)}`);
  console.log(`  the game reads its place from the file: ${editable(b, t, 'm') ? 'yes (move, rotate' + (editable(b, t, 'r') ? ', remove' : '') + ')' : `no: ${why(b, t)}`}`);
} else if (verb === 'move' || verb === 'rotate') {
  const [b, t] = find(rest[0]); if (!editable(b, t, 'm')) die(`cannot ${verb} ${t.id}: ${why(b, t)}`);
  const to = take('--to', 2), dx = to ? wrapD(+to[0] - t.x, T(b)) : +(take('--dx') || 0), dz = to ? wrapD(+to[1] - t.z, T(b)) : +(take('--dz') || 0), by = +(take('--by') || 0);
  const was = [t.x, t.z];
  await edit(b, verb === 'move' ? `move ${t.id} by (${r2(dx)}, ${r2(dz)}) to (${r2(wrapP(t.x + dx, T(b)))}, ${r2(wrapP(t.z + dz, T(b)))})` : `rotate ${t.id} by ${by} rad`, () => moveThing(b, t, dx, dz, verb === 'rotate' ? by : 0), { ids: [t.id], at: [[...was, 2.5], [t.x + dx, t.z + dz, 2.5]] },
    () => { for (const o of [t, ...inside(b, t.id)]) if (o === t || eGet(b, o.id)) eSet(b, o); }); // (what is in it goes with it; an edit of its own is carried too)
} else if (verb === 'remove') {
  const [b, t] = find(rest[0]); if (!editable(b, t, 'r')) die(`cannot remove ${t.id}: ${can(t.kind, 'm') ? `a ${t.kind} is not taken out (the game counts on it)` : why(b, t)}`);
  const gone = new Set([t.id, ...inside(b, t.id).map((o) => o.id)]);
  await edit(b, `remove ${t.id}`, () => { F.bands[b].things = F.bands[b].things.filter((o) => !gone.has(o.id)); }, { ids: [], at: [[t.x, t.z, 3]] },
    () => { const hand = eGet(b, t.id)?.added; eb(b).things = eThings(b).filter((o) => !gone.has(o.id)); if (!hand) eThings(b).push({ id: t.id, kind: t.kind, removed: true }); });
} else if (verb === 'add') {
  const b = +rest[0] - 1, kind = rest[1], at = take('--at', 2); if (!can(kind, 'a')) die(`cannot add a ${kind}: column, fallen, rock or boulder`); if (!at) die('add needs --at x z');
  const n = F.bands[b].things.filter((t) => t.id.startsWith(`b${b + 1}.${kind}-hand-`)).length + 1, id = `b${b + 1}.${kind}-hand-${n}`;
  const t = { id, kind, x: r2(wrapP(+at[0], T(b))), z: r2(wrapP(+at[1], T(b))) }; const yaw = take('--yaw'); if (yaw) t.yaw = r3(+yaw);
  const h = take('--h'), len = take('--len'), size = take('--size'), cap = take('--capital'); if (h) t.h = +h; if (len) t.len = +len; if (size) t.size = size.split(',').map(Number); if (cap === 'false') t.capital = false;
  if (kind === 'column' && !t.h) t.h = 4.4; if (kind === 'fallen' && !t.len) t.len = 4; if (/rock|boulder/.test(kind) && !t.size) t.size = kind === 'boulder' ? [3, 2, 3] : [1.3, 0.9, 1.3];
  t.added = true; await edit(b, `add ${id} at (${t.x}, ${t.z})`, () => F.bands[b].things.push(t), { ids: [id], at: [[t.x, t.z, 3]] }, () => eThings(b).push({ ...t }));
} else if (verb === 'shift-band') {
  const b = +rest[0] - 1, dx = +(take('--dx') || 0), dz = +(take('--dz') || 0), S = T(b), raw = F.bands[b];
  const sh = (v) => { if (Array.isArray(v)) { if (v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number') return [r2(wrapP(v[0] + dx, S)), r2(wrapP(v[1] + dz, S)), ...v.slice(2)]; if (v.length && Array.isArray(v[0]) && typeof v[0][0] === 'number') return v.map(([x, z, ...more]) => [r2(x + dx), r2(z + dz), ...more]); return v.map(sh); } // (a line of points is slid whole, not wrapped point by point)
    if (v && typeof v === 'object') { const o = {}; for (const [k, x] of Object.entries(v)) o[k] = k === 'size' || k === 'tables' && false ? x : sh(x); if (typeof v.x === 'number' && typeof v.z === 'number') { o.x = r2(wrapP(v.x + dx, S)); o.z = r2(wrapP(v.z + dz, S)); } return o; } return v; };
  const before = snapshot();
  raw.frame = [r2((raw.frame?.[0] || 0) + dx), r2((raw.frame?.[1] || 0) + dz)];
  for (const t of raw.things) { t.x = r2(wrapP(t.x + dx, S)); t.z = r2(wrapP(t.z + dz, S)); }
  raw.arrival = sh(raw.arrival); raw.goal = sh(raw.goal); if (raw.rift) raw.rift = { edge: raw.rift.edge.map(([x, z]) => [r2(x + dx), r2(z + dz)]) }; raw.places = raw.places.map(sh); raw.modules = sh(raw.modules);
  { const e = eb(b), mv = (x, z) => [r2(wrapP(x + dx, S)), r2(wrapP(z + dz, S))]; e.frame = raw.frame; // (the edits are in the band's frame: slid with it)
    for (const t of e.things || []) if (typeof t.x === 'number') [t.x, t.z] = mv(t.x, t.z);
    if (e.arrival) e.arrival = mv(...e.arrival); if (e.leeches) e.leeches = e.leeches.map(([i, x, z]) => [i, ...mv(x, z)]); }
  await save(b, `shift-band ${b + 1} by (${dx}, ${dz}): frame now [${raw.frame}]`); console.log(`band ${b + 1} slid by (${dx}, ${dz}): its frame is now [${raw.frame}] (the band as played is the same: tools/frozen_check.mjs proves it)`);
  plan(b, before, [], `shift-band ${b + 1} by (${dx}, ${dz})`);
} else if (verb === 'set-arrival') {
  const b = +rest[0] - 1, at = take('--at', 2); if (b < 1) die('the 1st band starts at its nest: set-arrival is for bands 2 to 5'); if (!at) die('set-arrival needs --at x z');
  const raw = F.bands[b], S = T(b), before = snapshot(), was = raw.arrival; raw.arrival = [r2(wrapP(+at[0], S)), r2(wrapP(+at[1], S))];
  const { B, solids } = solidsOf(raw), hit = solids.filter((c) => c.top !== undefined && Math.hypot(wrapD(c.x - raw.arrival[0], S), wrapD(c.z - raw.arrival[1], S)) < c.r + 1); const [fx, fz] = raw.frame || [0, 0];
  if (B.world.rift && B.world.rift.in(raw.arrival[0] - fx, raw.arrival[1] - fz) > -2 && !force) die('that is in the rift (--force to write it anyway)');
  if (hit.length && !force) die(`that is in ${hit.map((c) => c.thing || 'a solid').join(', ')} (--force to write it anyway)`); B.world.dispose();
  eb(b).arrival = raw.arrival; await save(b, `set-arrival ${b + 1} to (${raw.arrival})`); console.log(`band ${b + 1}: a fish coming down now arrives at (${raw.arrival}), 9.5 m over the bed (it was (${was}))`);
  plan(b, before, [[...raw.arrival, 4]], `set-arrival ${b + 1}`);
} else if (verb === 'overlaps') {
  const bands = rest[0] ? [+rest[0] - 1] : [0, 1, 2, 3, 4]; let total = 0;
  for (const b of bands) {
    const raw = F.bands[b], S = raw.size, { B, solids } = solidsOf(raw), [fx, fz] = raw.frame || [0, 0], top = (id) => id.split('.').slice(0, 2).join('.');
    const laid = solids.filter((c) => c.thing), pairs = new Map();
    for (let i = 0; i < laid.length; i++) for (let j = i + 1; j < laid.length; j++) { const a = laid[i], c = laid[j]; if (top(a.thing) === top(c.thing)) continue; // (a place's own parts lean on each other by design: a lintel on its columns)
      if (!touch(a, c, S, 0.1)) continue; const k = [top(a.thing), top(c.thing)].sort().join(' + '); const d = Math.hypot(wrapD(a.x - c.x, S), wrapD(a.z - c.z, S)), deep = a.r + c.r - d;
      if (!pairs.has(k) || pairs.get(k).deep < deep) pairs.set(k, { k, deep, x: (a.x + c.x) / 2, z: (a.z + c.z) / 2, a: a.thing, c: c.thing }); }
    const wild = B.world.pieces().filter((p) => NATURAL.test(p.name) && !/^(pen|lantern)$/.test(p.name)).map((p) => ({ name: p.name, x: wrapP(p.x + fx, S), z: wrapP(p.z + fz, S), y: p.y }));
    const standing = laid.filter((c) => c.top !== undefined && c.r >= 0.5), through = [];
    const cell = new Map(), key = (x, z) => `${Math.floor(x / 6)},${Math.floor(z / 6)}`; for (const c of standing) { const k = key(c.x, c.z); if (!cell.has(k)) cell.set(k, []); cell.get(k).push(c); }
    through.push(...dressingThrough(B.world, B.world.solids, (d) => wrapD(d, S))); // (the job "solid": less what the world allows on purpose, plan_survey.mjs; the world's own frame)
    const pile = (p) => /^b\d\.(rock|boulder)-\d+ \+ b\d\.(rock|boulder)-\d+$/.test(p.k), all = [...pairs.values()].sort((a, c) => c.deep - a.deep), built = all.filter((p) => !pile(p)), piles = all.length - built.length;
    console.log(`\nband ${b + 1}: ${built.length} pairs of things whose solids overlap, stonework or places with anything${built.length ? ' (the deepest overlap of each pair, metres):' : ''}`);
    for (const p of built) console.log(`  ${p.k.padEnd(56)} ${p.deep.toFixed(2)} m  at (${r2(p.x)}, ${r2(p.z)})  ${p.a} / ${p.c}`);
    console.log(`  and ${piles} pairs of rocks in one another (the generator heaps rocks round its reef stones: piles, by design)${showAll ? ':' : ' (--all lists them)'}`);
    if (showAll) for (const p of all.filter(pile)) console.log(`    ${p.k.padEnd(54)} ${p.deep.toFixed(2)} m  at (${r2(p.x)}, ${r2(p.z)})`);
    const byKind = {}; for (const t of through) { const k = t.replace(/ in b\d\.([a-z-]+).*/, ' in $1'); byKind[k] = (byKind[k] || 0) + 1; }
    console.log(`  dressing standing in a solid: ${through.length}${through.length ? ` (${Object.entries(byKind).map(([k, n]) => `${n} ${k}`).join(', ')})` : ''}`);
    total += built.length; B.world.dispose();
  }
  console.log(`\n${total} overlapping pairs of stonework or places in all (rock piles apart)`);
} else if (verb === 'move-home') {
  const b = +rest[0] - 1, kind = rest[1], i = +rest[2] - 1, at = take('--to', 2), raw = F.bands[b], S = T(b);
  if (kind !== 'leech') die('move-home: only a leech (a Leech or a black swallower) yet'); const list = raw.modules?.leeches || []; if (!list[i]) die(`band ${b + 1} has ${list.length} Leeches (move-home ${b + 1} leech 1..${list.length})`); if (!at) die('move-home needs --to x z');
  const was = list[i], x = r2(wrapP(+at[0], S)), z = r2(wrapP(+at[1], S)), grade = was[2] ? 'black swallower' : 'Leech';
  const { B, solids } = solidsOf(raw), [fx, fz] = raw.frame || [0, 0], w = B.world, far = (cx, cz, r) => Math.hypot(wrapD(x - cx, S), wrapD(z - cz, S)) > r, problems = [];
  if (w.rift && w.rift.in(x - fx, z - fz) > -3) problems.push('in the rift, or within 3 m of it');
  for (const c of solids) if (!far(c.x, c.z, c.r + 1)) { problems.push(`within a metre of ${c.thing || 'a solid'} at (${r2(c.x)}, ${r2(c.z)})`); break; }
  for (const [sx, sz, r, what] of w.sites) if (what !== 'landmark' && !far(sx + fx, sz + fz, r * 0.75 + 2)) { problems.push(`on claimed ground (${r2(sx + fx)}, ${r2(sz + fz)}, r ${r2(r)}${what ? ` ${what}` : ''})`); break; }
  if (!far(w.spawn.x + fx, w.spawn.z + fz, 20)) problems.push('within 20 m of the start'); B.world.dispose();
  if (problems.length && !force) die(`not written (--force to write it anyway): ${problems.join('; ')}`);
  const before = snapshot(); raw.modules.leeches = list.map((h, k) => (k === i ? [x, z, was[2], 'hand'] : h));
  const label = `move-home ${b + 1} leech ${i + 1} (a ${grade}) from (${was[0]}, ${was[1]}) to (${x}, ${z})`;
  eb(b).leeches = [...(eb(b).leeches || []).filter(([k]) => k !== i + 1), [i + 1, x, z]].sort((p, q) => p[0] - q[0]); await save(b, label); console.log(`${label}: written to ${path.relative(ROOT, FILE)}`);
  plan(b, before, [[was[0], was[1], 3], [x, z, 3]], label);
} else die('verbs: list, show, move, rotate, remove, add, shift-band, set-arrival, overlaps, move-home, levers, set (see the head of tools/world_edit.mjs)');
