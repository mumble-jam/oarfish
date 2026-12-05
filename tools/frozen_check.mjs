// Proves the world the game plays is the world it says it is (Node, no browser; about a minute).
//   node tools/frozen_check.mjs [--edits world/edits.js] [--file world/frozen.js] [--bands 1,2,3,4,5]
// The game lays each band from its seed with the hand edits of world/edits.js on top; world/frozen.js is the bake of that (tools/bake_world.mjs),
// every thing listed, for plans, pictures and checks. First (load1, 5 Dec):
//   0. the bake is up to date: baked again from world/edits.js now, it is world/frozen.js to the letter, and the edits file's `rev` (the revision a
//      save names), sizes, ancestor and kept jars are the bake's; every hand edit names something the build makes (an orphan fails); the kept jars
//      are where the band lays them without the nursery; and each band built from world/edits.js (as the game builds it) fingerprints as the band
//      built from the bake, every part (tools/digest.mjs), the 1st band with the nursery too.
// Then for each band of the bake:
//   1. the fingerprint (tools/digest.mjs, every part: frame, bed as meant and as drawn and its mesh, every instance, piece, solid and claimed ground,
//      swarms, puzzles, fragments, stations, mural, jars, chimes, shells, hunters, keeper, the run of chance; the 2nd band with its currents laid) of
//      the band built from the file (as the game builds it) against the band the generator builds from the file's seed: every part that differs;
//   2. the file's things against the things a fresh build of that seed lays: what the file has moved, turned, taken out or added by hand, and anything
//      the builder no longer makes (the builder changed under the file: re-freeze, or carry the hand edits over);
//   3. the things the file moved: each is where the file says in the band built from it; its solids moved with it; nothing else moved;
//   4. the dressing (what is scattered: grass, rocks too small to stop the fish, coral, kelp, pebbles...): count by kind, and by quarter of the band;
//   5. the ceiling (the 2nd band's dome) on a 4 m grid, and the band's keeper's ground.
// The 1st band again with the nursery laid over it (a first dive): everything of the band outside the nursery's own ground where it was, the nursery's
// three hoops, pens with their swarms and jar where the generator puts them for the seed, the nursery's bed.
// (hooks, 5 Dec) A band's recipe (a lever set, world.js RECIPE): every setting is in the band's log; what its zone no longer lays is a note. A hook moved by
// hand (b<band>.nest, .garden, .landmark, .keeper-ground: game/layout.js HOOKS): it stands where its edit says, and lands in nothing it was not in where it
// stood (the rift, the palace hall, a solid, another place's ground: tools/hooks.mjs moveReport) or it fails; what else moved with it is a note.
// Prints every difference; the last line is the count of failures (0: the frozen world is the generated one, as far as the file has not been edited).
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { load } from './headless.mjs';
import { NATURAL, dressingThrough } from './plan_survey.mjs';
import { moveReport } from './hooks.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const FILE = path.resolve(take('--file') || path.join(ROOT, 'world/frozen.js')), EFILE = path.resolve(take('--edits') || path.join(path.dirname(FILE), 'edits.js')), only = (take('--bands') || '1,2,3,4,5').split(',').map((b) => Number(b) - 1);
const FROZEN = (await import(`file://${FILE}`)).default, EDITS = fs.existsSync(EFILE) ? (await import(`file://${EFILE}`)).default : null;
const game = await load(), { THREE } = game, { bandRecord, editsRecord, can, isHook } = await game.mod('layout.js'); const Foes = await game.mod('foes.js'), { RECIPE } = await game.mod('world.js');
const HOOKED = []; // (hooks) per band, the circles of the hooks moved by hand, where they stood and where they stand: what changes inside them is theirs
let fails = 0; const bad = (msg) => { fails++; console.log(`  FAIL ${msg}`); }, ok = (msg) => console.log(`  ok   ${msg}`);
const digest = (extra) => execFileSync('node', [path.join(ROOT, 'tools/digest.mjs'), '--parts', ...extra], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString().trim().split('\n');
const parts = (lines) => Object.fromEntries(lines[1].trim().split(/\s{2,}/).map((p) => p.split(' ')));
const optsOf = (rec, more = {}) => ({ layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}), ...more });
console.log(`${path.relative(ROOT, FILE)}: ${FROZEN.made}`);

// 0. (load1) the game's world (world/edits.js) and its bake (world/frozen.js)
if (!EDITS) bad(`no edits file at ${path.relative(ROOT, EFILE)}: the game lays its world from it`);
else {
  console.log(`\n${path.relative(ROOT, EFILE)} (what the game loads) against the bake ${path.relative(ROOT, FILE)}`);
  const { bake } = await import('./bake_world.mjs'), fresh = await bake(game, EDITS);
  const strip = (b) => { const o = JSON.parse(JSON.stringify(b)); delete o.bed; delete o.bedNursery; return JSON.stringify(o); };
  const stale = fresh.bands.map((b, i) => (strip(b) === strip(FROZEN.bands[i] || {}) ? null : i + 1)).filter(Boolean);
  (stale.length ? bad : ok)(`the bake is up to date: baked again now from the edits, it is the file to the letter${stale.length ? ` (bands ${stale.join(', ')} differ: run node tools/bake_world.mjs)` : ''}`);
  (EDITS.rev === fresh.rev ? ok : bad)(`the edits file's revision (what a save names): ${EDITS.rev}${EDITS.rev === fresh.rev ? '' : `, the bake counts ${fresh.rev} (run node tools/bake_world.mjs)`}`);
  const facts = EDITS.bands.map((e, i) => { const f = fresh.facts[i], d = []; if (e.size !== f.size) d.push(`size ${e.size} not ${f.size}`); if ((e.ancestor ?? null) !== (f.ancestor ?? null)) d.push(`ancestor ${e.ancestor} not ${f.ancestor}`);
    if (JSON.stringify(e.keep || null) !== JSON.stringify(f.keep || null)) d.push('kept jars differ'); if (JSON.stringify(e.pins || null) !== JSON.stringify(f.pins || null)) d.push('zone pins differ'); return d.length ? `band ${i + 1}: ${d.join(', ')}` : null; }).filter(Boolean);
  (facts.length ? bad : ok)(`what the seed gives, written in the edits file (sizes, the 2nd band's ancestor, the 1st band's kept jars, an edited band's zone pins) is what the bake finds${facts.length ? `: ${facts.join('; ')}` : ''}`);
  for (const b of only) { const e = EDITS.bands[b], rec = editsRecord(e), B = game.build(rec.seed, b, optsOf(rec)), made = new Map(B.world.layout.things.map((t) => [t.id, t]));
    const orph = B.world.orphans || [], wrongKind = (e.things || []).filter((t) => !t.added && made.has(t.id) && made.get(t.id).kind !== t.kind).map((t) => `${t.id} is a ${made.get(t.id).kind}, the edit says ${t.kind}`);
    const L = Foes.createFoes(B.scene, B.world, { seed: rec.seed }, {}).leeches, lo = (e.leeches || []).filter(([i]) => !L[i - 1]).map(([i]) => `Leech ${i}`);
    const unlogged = [...(e.things || []).filter((t) => !(e.edits || []).some((l) => l.includes(` ${t.id} `) || l.endsWith(` ${t.id}`))).map((t) => t.id), ...(e.leeches || []).filter(([i]) => !(e.edits || []).some((l) => l.includes(`move-home ${b + 1} leech ${i} `))).map(([i]) => `Leech ${i}`)];
    ([...orph, ...wrongKind, ...lo].length ? bad : ok)(`band ${b + 1}: ${(e.things || []).length + (e.leeches || []).length} hand edit${(e.things || []).length + (e.leeches || []).length === 1 ? '' : 's'}, none an orphan${orph.length || lo.length ? ` (orphans: ${[...orph, ...lo].join(', ')})` : ''}${wrongKind.length ? `; ${wrongKind.join('; ')}` : ''}`);
    if (unlogged.length) bad(`band ${b + 1}: hand edits no line of the band's log names: ${unlogged.join(', ')}`);
    { const set = Object.entries(e.recipe || {}).flatMap(([z, o]) => Object.entries(o || {}).map(([k, v]) => [z, k, v])), log0 = e.edits || [];
      const odd = set.filter(([z, k]) => !RECIPE[z]?.[k]).map(([z, k]) => `${z}.${k} (no such lever)`), nolog = set.filter(([z, k, v]) => !log0.some((l) => l.includes(` set ${b + 1} ${z} ${k} ${v} `))).map(([z, k]) => `${z}.${k}`);
      if (set.length) ((odd.length || nolog.length) ? bad : ok)(`band ${b + 1}: its recipe ${set.map(([z, k, v]) => `${z}.${k} = ${v}`).join(', ')}${odd.length ? `; ${odd.join(', ')}` : ''}${nolog.length ? `; no line of the log sets ${nolog.join(', ')}` : ', each set by a line of the log'}`); }
    if ((e.things || []).some((t) => isHook(t.kind))) { // (hooks) each hook moved by hand: where its edit says, landing in nothing new; what moved with it
      const R = await moveReport(game, editsRecord({ ...e, things: (e.things || []).filter((t) => !isHook(t.kind)) }), editsRecord(e), b);
      for (const l of R.placed) ok(l); for (const l of R.problems) bad(l); for (const l of R.notes) console.log(`  note ${l}`);
      HOOKED[b] = [...Object.values(R.before), ...Object.values(R.after)].filter((h) => R.after[h.kind]?.hand).flatMap((h) => h.reach || h.circles); }
    if (e.keep) { const nk = editsRecord({ ...e, keep: undefined }), g = game.build(rec.seed, b, optsOf(nk)), gm = new Map(g.world.layout.things.map((t) => [t.id, t])), off = e.keep.filter((k) => { const t = gm.get(k.id); return !t || Math.hypot(t.x - k.x, t.z - k.z) > 0.011 || t.size !== k.size; });
      (off.length ? bad : ok)(`band ${b + 1}: the ${e.keep.length} kept great jars are where the band lays them without the nursery with its edits (as a first dive keeps them)${off.length ? `: ${off.map((k) => k.id).join(', ')}` : ''}`); g.world.dispose(); }
    B.world.dispose();
    for (const more of b === 0 ? [[], ['--nursery']] : b === 1 ? [[], ['--currents']] : [[]]) {
      const ge = parts(digest([...more, '--frozen', EFILE, '0', String(b)])), gb = parts(digest([...more, '--frozen', FILE, '0', String(b)])), dif = Object.keys(gb).filter((k) => ge[k] !== gb[k]);
      (dif.length ? bad : ok)(`band ${b + 1}${more.length ? ` ${more[0].slice(2)}` : ''}: built from the edits as the game builds it, it fingerprints as the bake, every part${dif.length ? ` (differ: ${dif.join(', ')})` : ` (${Object.keys(gb).length} parts)`}`); }
  }
}

for (const b of only) {
  const raw = FROZEN.bands[b], rec = bandRecord(raw), T = rec.size, wrap = (d) => d - T * Math.round(d / T);
  console.log(`\nband ${b + 1} (${raw.name}): seed ${rec.seed}, ${T} m, frame [${raw.frame}], ${raw.things.length} things${raw.edits?.length ? `, ${raw.edits.length} hand edits` : ''}`);
  // 1. fingerprints
  const cur = b === 1 ? ['--currents'] : [], g = parts(digest([...cur, String(rec.seed), String(b)])), f = parts(digest([...cur, '--frozen', FILE, '0', String(b)]));
  const differ = Object.keys(g).filter((k) => g[k] !== f[k]);
  // (bed24) which parts an edit may change: a thing's edit (move, rotate, remove, add) any part but the keeper's; a Leech's home (move-home) the hunters' alone
  const log = raw.edits || [], thingEdits = log.filter((e) => / (move|rotate|remove|add) b\d\./.test(e)), homeEdits = log.filter((e) => / move-home /.test(e));
  const recipeEdits = log.filter((e) => / set \d /.test(e)), keeperHook = log.some((e) => / move b\d\.keeper-ground /.test(e));
  const may = (k) => ((thingEdits.length || recipeEdits.length) && (k !== 'keeper' || keeperHook)) || (homeEdits.length && k === 'hunters'); // (hooks: a recipe setting, as a thing's edit; the keeper's ground moved by hand, the keeper's part too)
  if (!differ.length) ok(`fingerprint: every part the same (${Object.keys(g).join(', ')})`);
  else { const ex = differ.filter(may), un = differ.filter((k) => !may(k));
    if (ex.length) console.log(`  note fingerprint parts that differ, as the logged edits change them: ${ex.join(', ')}`);
    if (un.length) bad(`fingerprint parts that differ and no logged edit explains: ${un.join(', ')}`); }
  // 2. the file's things against a fresh build
  const gen = game.build(rec.seed, b, rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}), gw = gen.world, fresh = new Map(gw.layout.things.map((t) => [t.id, t]));
  const opt = rec.things.filter((t) => t.optional).map((t) => `${t.id}`), optional = (id) => opt.some((o) => id === o || id.startsWith(`${o}.`));
  const edits = [];
  const addedIn = (id) => rec.things.some((a) => a.added && id.startsWith(`${a.id}.`)); // (load1: what an added thing's builder makes inside it is part of the addition)
  for (const t of rec.things) { if (optional(t.id) || addedIn(t.id) || isHook(t.kind)) continue; const s = fresh.get(t.id); // (a hook is not a thing the build makes: checked above)
    if (!s && !t.added && HOOKED[b]) { edits.push(`laid now, not in the band as generated: ${t.id} (${t.kind})`); continue; } // (hooks: what a hook moved by hand gave room for, the generator laid there)
    if (!s) { (t.added ? edits : (bad(`${t.id} is in the file but the builder no longer makes it`), [])).push?.(`added ${t.id} (${t.kind})`); continue; }
    if (s.kind !== t.kind) { bad(`${t.id}: the file says ${t.kind}, the builder makes ${s.kind}`); continue; }
    const d = Math.hypot(wrap(t.x - s.x), wrap(t.z - s.z)), dy = Math.abs((t.yaw ?? 0) - (s.yaw ?? 0));
    if (d > 0.011 || dy > 0.0011) edits.push(`${can(t.kind, 'm') && !t.fixed ? 'moved' : 'MOVED (a kind the game does not move: ignored)'} ${t.id} by ${d.toFixed(2)} m${dy > 0.0011 ? `, turned ${dy.toFixed(3)} rad` : ''}`); }
  const inFile = new Set(rec.things.map((t) => t.id));
  for (const s of gw.layout.things) if (!inFile.has(s.id)) edits.push(`${can(s.kind, 'r') ? 'taken out' : 'NOT IN THE FILE (a kind that cannot be taken out: built as laid)'} ${s.id} (${s.kind})`);
  // (hooks) what a lever's zone lays differently: the zone's own things, by the fresh build's zones (world.zones: where each zone's things begin)
  const levZones = Object.entries(rec.recipe || {}).filter(([z, o]) => Object.entries(o || {}).some(([k, v]) => RECIPE[z]?.[k] && v !== RECIPE[z][k].def)).map(([z]) => z), zoneOfId = new Map();
  { const zs = gw.zones || []; gw.layout.things.forEach((t, i) => { let z = null; for (const q of zs) if (q.thing <= i) z = q.name; zoneOfId.set(t.id, z); }); }
  const byLever = edits.filter((e) => { const id = (/ (b\d\.[^ ]+)/.exec(e) || [])[1]; return id && levZones.includes(zoneOfId.get(id.split('.').slice(0, 2).join('.'))); });
  if (byLever.length) console.log(`  note laid otherwise by the recipe (${levZones.map((z) => `${z}: ${Object.entries(rec.recipe[z]).map(([k, v]) => `${k} = ${v}`).join(', ')}`).join('; ')}): ${byLever.length} things (${byLever.slice(0, 6).map((e) => e.replace(/^(taken out|moved) /, '')).join('; ')}${byLever.length > 6 ? '; ...' : ''})`);
  for (const e of byLever) edits.splice(edits.indexOf(e), 1);
  if (!edits.length) ok(`things: all ${rec.things.length} where the builder lays them (to the file's rounding: 1 cm, 0.001 rad)${byLever.length ? ', but those the recipe lays otherwise' : ''}`); else for (const e of edits) console.log(`  edit ${e}`);
  // (bed24) every edit is in the band's log: a thing moved, turned, added or taken out that no line of `edits` names is drift (a builder changed under
  // the file, or the file changed by hand outside world_edit.mjs), and fails
  // (load1) or a thing it is part of (a ruin moved carries its columns); in a band with hand edits, a thing no edit names that stands elsewhere than in
  // the unedited band was moved by the generator round the edits (the jars are picked from the claimed ground, the rocks keep off moved ground): a note
  const named = (id) => { for (let p = id; p.includes('.'); p = p.slice(0, p.lastIndexOf('.'))) if (log.some((l) => l.includes(` ${p} `) || l.endsWith(` ${p}`))) return true; return false; };
  const followers = [];
  for (const e of edits) { const id = (/ (b\d\.[^ ]+)/.exec(e) || [])[1]; if (!id || named(id)) continue; if (log.length) { followers.push(id); console.log(`  note moved by the generator round the hand edits (no edit names it): ${e}`); } else bad(`an edit no line of the band's log names: ${e}`); }
  // (bed24) the Leeches' homes: one marked 'hand' is read by the game (foes.js) and must be logged and stand where the file says; the rest are
  // written for reference and must be where the generator lays them
  { const own = raw.modules?.leeches || [], fresh0 = Foes.createFoes(gen.scene, gw, { seed: rec.seed }, {}).leeches, frz = game.build(rec.seed, b, optsOf(rec)), lf = Foes.createFoes(frz.scene, frz.world, { seed: rec.seed }, {}).leeches; let n = 0;
    own.forEach((h, i) => { const [fx0, fz0] = raw.frame || [0, 0], hx = h[0] - fx0, hz = h[1] - fz0, at = (l) => (l ? Math.hypot(wrap(l.home.x - hx), wrap(l.home.z - hz)) : Infinity);
      if (h[3] === 'hand') { n++; if (!log.some((l) => l.includes(`move-home ${b + 1} leech ${i + 1} `))) bad(`Leech ${i + 1}'s home is set by hand but no line of the log says so`); if (at(lf[i]) > 0.011) bad(`Leech ${i + 1} lives ${at(lf[i]).toFixed(2)} m from where the file sets it`); }
      else if (at(fresh0[i]) > 0.011) (HOOKED[b] ? (m) => console.log(`  note ${m} (laid again round the hook moved by hand)`) : bad)(`Leech ${i + 1}'s home in the file is ${at(fresh0[i]).toFixed(2)} m from where the generator lays it, and not marked as set by hand`); });
    if (own.length !== fresh0.length) bad(`the file lists ${own.length} Leeches, the generator lays ${fresh0.length}`);
    ok(`the Leeches' homes: ${own.length}, ${n} set by hand (logged, and the game lays them there), the rest where the generator lays them`); frz.world.dispose(); }
  // 3. the band built from the file: what it moved is where the file says
  const fz = game.build(rec.seed, b, optsOf(rec)), fw = fz.world, L = fw.layout;
  if (L.missing().length) bad(`the file's things not made by the build: ${L.missing().join(', ')}`);
  const want = new Map(rec.things.map((t) => [t.id, t]));
  for (const m of L.moved) { const t = want.get(m.id), d = Math.hypot(wrap(m.after[0] - t.x), wrap(m.after[1] - t.z)); // (an inner thing is brought back through what holds it: its own record is the place to compare)
    if (d > 0.02 && !m.id.includes('.', m.id.indexOf('.') + 1)) bad(`${m.id} stands ${d.toFixed(2)} m from where the file puts it`); }
  if (L.moved.length) ok(`${L.moved.length} things moved by the file, each where it says, its solids with it (${L.moved.map((m) => m.id).join(', ')})`);
  if (edits.length || byLever.length || HOOKED[b]) { // nothing else moved: every other thing's solids where the generator has them, and the bed the same away from the edits
    const ed = new Set([...L.moved.map((m) => m.id), ...rec.things.filter((t) => t.added).map((t) => t.id), ...gw.layout.things.filter((t) => !inFile.has(t.id)).map((t) => t.id)]);
    const mine = (c) => c.thing && [...ed].some((id) => c.thing === id || c.thing.startsWith(`${id}.`)), key = (c) => `${c.x.toFixed(5)},${c.z.toFixed(5)},${c.r.toFixed(5)}`;
    const fk = new Set(fz.solids.filter((c) => !mine(c)).map(key)), gk = gen.solids.filter((c) => !mine(c)), lost0 = gk.filter((c) => !fk.has(key(c)));
    // (load1) what the generator laid round the edits (a thing no edit names that moved, above, and the dressing, which gives way) is a note; any other
    // solid of the layout that moved fails
    const inHook = (c) => (HOOKED[b] || []).some(([x, z, r]) => Math.hypot(wrap(c.x - x), wrap(c.z - z)) < r + c.r + 3); // (hooks: what a moved hook leaves out or gives back within its ground)
    const follow = (c) => !c.thing || followers.some((id) => c.thing === id || c.thing.startsWith(`${id}.`)) || inHook(c) || levZones.includes(zoneOfId.get(c.thing.split('.').slice(0, 2).join('.'))), lost = lost0.filter((c) => !follow(c)), led = lost0.length - lost.length;
    (lost.length ? bad : ok)(`every other solid where the generator has it (${gk.length - lost0.length} of ${gk.length}${led ? `; ${led} more moved by the generator round the edits (dressing, or things listed above)` : ''}${lost.length ? `; moved: ${lost.slice(0, 4).map((c) => c.thing || 'dressing').join(', ')}` : ''})`);
    const at = [...L.moved.flatMap((m) => [m.before, m.after]), ...rec.things.filter((t) => t.added).map((t) => [t.x, t.z])]; let far = 0, near = 0;
    for (let x = 0.5; x < T; x += 2) for (let z = 0.5; z < T; z += 2) { const d = Math.abs(gw.height(x, z) - fw.height(x, z)); if (at.some(([ax, az]) => Math.hypot(wrap(x - ax), wrap(z - az)) < 15)) near = Math.max(near, d); else far = Math.max(far, d); }
    console.log(`  note the bed, planned again round the edits: within 15 m of them it moved by up to ${near.toFixed(2)} m; elsewhere by up to ${far.toFixed(3)} m`); }
  // 4. the dressing
  const kinds = (w) => { const out = {}, q = [0, 0, 0, 0]; for (const p of w.pieces()) if (NATURAL.test(p.name)) { out[p.name] = (out[p.name] || 0) + 1; q[(p.x > T / 2) * 2 + (p.z > T / 2)]++; } return { out, q }; };
  const dg = kinds(gw), df = kinds(fw), names = [...new Set([...Object.keys(dg.out), ...Object.keys(df.out)])];
  const dd = names.filter((n) => dg.out[n] !== df.out[n]);
  const line = `dressing by kind ${names.map((n) => `${n} ${dg.out[n] || 0}${dg.out[n] !== df.out[n] ? `/${df.out[n] || 0}` : ''}`).join(', ')}; by quarter generated [${dg.q}] frozen [${df.q}]`;
  if (!dd.length) ok(line); else (edits.length || byLever.length || HOOKED[b] ? (m) => console.log(`  note ${m}`) : bad)(line);
  { const th = dressingThrough(fw, fw.solids, wrap); (th.length ? bad : ok)(`dressing standing inside solids: ${th.length} (the job "solid"'s footprint rule; the freeze counted 30 / 15 / 4 / 6 / 0 per band)${th.length ? `: ${th.slice(0, 4).join(', ')}` : ''}`); }
  // 5. ceiling and keeper
  { let worst = 0; for (let x = 1; x < T; x += 4) for (let z = 1; z < T; z += 4) worst = Math.max(worst, Math.abs(gw.ceilingAt(x, z) - fw.ceilingAt(x, z)));
    (worst < 1e-9 ? ok : log.some((l) => / move b\d\.landmark /.test(l)) ? (m) => console.log(`  note ${m} (the landmark moved by hand: its dome with it)`) : bad)(`ceiling on a 4 m grid: largest difference ${worst.toExponential(1)} m`);
    const kg = (w) => w.keeperGround && [w.keeperGround.x, w.keeperGround.z, w.keeperGround.ground.leash].map((v) => v.toFixed(6)).join(',');
    (kg(gw) === kg(fw) ? ok : keeperHook ? (m) => console.log(`  note ${m} (moved by hand from ${kg(gw)})`) : bad)(`keeper's ground ${kg(fw) || 'none'}`); }
  gw.dispose(); fw.dispose();

  if (b === 0) { // the nursery over the frozen band
    console.log('\nband 1 with the nursery (a first dive)');
    const base = game.build(rec.seed, 0, optsOf(rec)), nz = game.build(rec.seed, 0, optsOf(rec, { nursery: true })), N = nz.world.nursery;
    if (!N) { bad('no nursery laid'); continue; }
    const rooms = N.rooms, inRoom = (x, z, pad) => rooms.some((o) => Math.hypot(wrap(x - o.x), wrap(z - o.z)) < o.r + pad);
    const key = (c) => `${c.x.toFixed(4)},${c.z.toFixed(4)},${c.r.toFixed(4)}`, claimed = nz.sites.filter((st) => st[3] === 'nursery');
    const grid = new Map(), cellOf = (x, z) => `${Math.floor(x / 4)},${Math.floor(z / 4)}`; for (const c of nz.solids) { const k = cellOf(c.x, c.z); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(c); }
    const found = (c) => { const [i, j] = cellOf(c.x, c.z).split(',').map(Number); for (let a = -1; a <= 1; a++) for (let b2 = -1; b2 <= 1; b2++) for (const o of grid.get(`${i + a},${j + b2}`) || []) if (Math.hypot(o.x - c.x, o.z - c.z) < 0.02 && Math.abs(o.r - c.r) < 0.02) return true; return false; };
    const laid = base.solids.filter((c) => c.thing), dressing = base.solids.length - laid.length; // (untagged: the dressing's solids, brain coral domes: drawn from the dressing's run of numbers, which the nursery's own claims move)
    const kept = laid.filter((c) => !inRoom(c.x, c.z, c.r) && !claimed.some(([x, z, r]) => Math.hypot(wrap(c.x - x), wrap(c.z - z)) < r * 0.75)); // (the generator's rule: the lessons' water and the paved way are kept clear)
    const lost = kept.filter((c) => !found(c));
    (lost.length ? bad : ok)(`every solid of the frozen band's layout outside the nursery's ground is there with the nursery, to 2 cm (${kept.length} of ${laid.length}; ${laid.length - kept.length} in its ground, left out by its rule; ${lost.length} missing${lost.length ? ': ' + lost.slice(0, 5).map((c) => `${c.thing} ${key(c)}`).join(' ') : ''})`);
    console.log(`  note the band's ${dressing} dressing solids (brain coral domes) are drawn again round the nursery's ground: ${base.solids.filter((c) => !c.thing && found(c)).length} stand where they did`);
    const gN = game.build(rec.seed, 0, { nursery: true }).world.nursery;
    const near = (a, c) => Math.hypot(wrap(a.x - c.x), wrap(a.z - c.z));
    const dh = Math.max(...N.hoops.map((h, i) => near(h, gN.hoops[i]))), dj = near(N.jar, gN.jar);
    (dh < 1e-6 && dj < 1e-6 ? ok : bad)(`the nursery's hoops and jar where the generator puts them for seed ${rec.seed} (largest difference ${Math.max(dh, dj).toExponential(1)} m); hoop heights ${N.hoops.map((h) => h.y.toFixed(2)).join(', ')} (generator ${gN.hoops.map((h) => h.y.toFixed(2)).join(', ')})`);
    const pens = Object.entries(N.keep).map(([i, [x, z]]) => { const sc = nz.world.schools[+i]; return Math.hypot(wrap(sc.hx - x), wrap(sc.hz - z)); });
    (Math.max(...pens) < 1e-6 ? ok : bad)(`the lessons' three swarms in their pens (${Object.keys(N.keep).join(', ')}), ${nz.world.schools.filter((s, i) => N.keep[i]).map((s) => `${s.tier} of ${s.n}`).join(', ')}`);
    const blocking = nz.solids.filter((c) => !c.thing?.startsWith('b1.nursery') && N.hoops.some((h) => { const d = Math.hypot(wrap(c.x - h.x), wrap(c.z - h.z)); return d < c.r + h.r; }));
    (blocking.length ? bad : ok)(`nothing of the band stands in a hoop (${blocking.length})`);
    { const A = N.dir, ux = Math.sin(A), uz = Math.cos(A), S0 = T / 2, way = []; for (let d = -3; d <= 47; d += 1) way.push([S0 + ux * (d + 4.5), S0 + uz * (d + 4.5)]); // (world.js layNursery: the paved way's middle line)
      const onWay = nz.solids.filter((c) => !c.thing?.startsWith('b1.nursery') && way.some(([x, z]) => Math.hypot(wrap(c.x - x), wrap(c.z - z)) < c.r + 1.2));
      console.log(`  note ${onWay.length} solids of the band within 1.2 m of the nursery's paved way: ${onWay.map((c) => `${c.thing || 'unnamed'} (${c.x.toFixed(1)}, ${c.z.toFixed(1)})`).join('; ') || 'none'}`); }
    const gsol = game.build(rec.seed, 0, { nursery: true }).solids, gkeys = new Set(gsol.map(key));
    console.log(`  note the generator's own nursery dive of seed ${rec.seed} is another band: ${base.solids.filter((c) => !gkeys.has(key(c))).length} of the frozen band's ${base.solids.length} solids are not in it (the nursery's stones draw from the layout's run of numbers, which moved every ruin after them); the frozen nursery keeps the band and lays the nursery over it`);
    console.log(`  note bed: ${nz.world.bed?.loaded ? 'a filed or kept plan' : 'planned from the band (as the game plans it since load1)'}; nursery things ${raw.things.filter((t) => t.id.startsWith('b1.nursery')).map((t) => t.id).join(', ')}`);
    base.world.dispose(); nz.world.dispose();
  }
}
console.log(`\n${fails} failure${fails === 1 ? '' : 's'}`);
process.exit(fails ? 1 : 0);
