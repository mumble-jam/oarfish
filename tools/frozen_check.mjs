// Proves the frozen world is the world it says it is (Node, no browser; about a minute).
//   node tools/frozen_check.mjs [--file world/frozen.js] [--bands 1,2,3,4,5]
// For each band of the file:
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
// Prints every difference; the last line is the count of failures (0: the frozen world is the generated one, as far as the file has not been edited).
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
import { load } from './headless.mjs';
import { NATURAL, dressingThrough } from './plan_survey.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const FILE = path.resolve(take('--file') || path.join(ROOT, 'world/frozen.js')), only = (take('--bands') || '1,2,3,4,5').split(',').map((b) => Number(b) - 1);
const FROZEN = (await import(`file://${FILE}`)).default;
const game = await load(), { THREE } = game, { bandRecord, can } = await game.mod('layout.js'); const Foes = await game.mod('foes.js');
let fails = 0; const bad = (msg) => { fails++; console.log(`  FAIL ${msg}`); }, ok = (msg) => console.log(`  ok   ${msg}`);
const digest = (extra) => execFileSync('node', [path.join(ROOT, 'tools/digest.mjs'), '--parts', ...extra], { cwd: ROOT, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString().trim().split('\n');
const parts = (lines) => Object.fromEntries(lines[1].trim().split(/\s{2,}/).map((p) => p.split(' ')));
const optsOf = (rec, more = {}) => ({ layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}), ...more });
console.log(`${path.relative(ROOT, FILE)}: ${FROZEN.made}`);

for (const b of only) {
  const raw = FROZEN.bands[b], rec = bandRecord(raw), T = rec.size, wrap = (d) => d - T * Math.round(d / T);
  console.log(`\nband ${b + 1} (${raw.name}): seed ${rec.seed}, ${T} m, frame [${raw.frame}], ${raw.things.length} things${raw.edits?.length ? `, ${raw.edits.length} hand edits` : ''}`);
  // 1. fingerprints
  const cur = b === 1 ? ['--currents'] : [], g = parts(digest([...cur, String(rec.seed), String(b)])), f = parts(digest([...cur, '--frozen', FILE, '0', String(b)]));
  const differ = Object.keys(g).filter((k) => g[k] !== f[k]);
  // (bed24) which parts an edit may change: a thing's edit (move, rotate, remove, add) any part but the keeper's; a Leech's home (move-home) the hunters' alone
  const log = raw.edits || [], thingEdits = log.filter((e) => / (move|rotate|remove|add) b\d\./.test(e)), homeEdits = log.filter((e) => / move-home /.test(e));
  const may = (k) => (thingEdits.length && k !== 'keeper') || (homeEdits.length && k === 'hunters');
  if (!differ.length) ok(`fingerprint: every part the same (${Object.keys(g).join(', ')})`);
  else { const ex = differ.filter(may), un = differ.filter((k) => !may(k));
    if (ex.length) console.log(`  note fingerprint parts that differ, as the logged edits change them: ${ex.join(', ')}`);
    if (un.length) bad(`fingerprint parts that differ and no logged edit explains: ${un.join(', ')}`); }
  // 2. the file's things against a fresh build
  const gen = game.build(rec.seed, b, rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}), gw = gen.world, fresh = new Map(gw.layout.things.map((t) => [t.id, t]));
  const opt = rec.things.filter((t) => t.optional).map((t) => `${t.id}`), optional = (id) => opt.some((o) => id === o || id.startsWith(`${o}.`));
  const edits = [];
  for (const t of rec.things) { if (optional(t.id)) continue; const s = fresh.get(t.id);
    if (!s) { (t.added ? edits : (bad(`${t.id} is in the file but the builder no longer makes it`), [])).push?.(`added ${t.id} (${t.kind})`); continue; }
    if (s.kind !== t.kind) { bad(`${t.id}: the file says ${t.kind}, the builder makes ${s.kind}`); continue; }
    const d = Math.hypot(wrap(t.x - s.x), wrap(t.z - s.z)), dy = Math.abs((t.yaw ?? 0) - (s.yaw ?? 0));
    if (d > 0.011 || dy > 0.0011) edits.push(`${can(t.kind, 'm') && !t.fixed ? 'moved' : 'MOVED (a kind the game does not move: ignored)'} ${t.id} by ${d.toFixed(2)} m${dy > 0.0011 ? `, turned ${dy.toFixed(3)} rad` : ''}`); }
  const inFile = new Set(rec.things.map((t) => t.id));
  for (const s of gw.layout.things) if (!inFile.has(s.id)) edits.push(`${can(s.kind, 'r') ? 'taken out' : 'NOT IN THE FILE (a kind that cannot be taken out: built as laid)'} ${s.id} (${s.kind})`);
  if (!edits.length) ok(`things: all ${rec.things.length} where the builder lays them (to the file's rounding: 1 cm, 0.001 rad)`); else for (const e of edits) console.log(`  edit ${e}`);
  // (bed24) every edit is in the band's log: a thing moved, turned, added or taken out that no line of `edits` names is drift (a builder changed under
  // the file, or the file changed by hand outside world_edit.mjs), and fails
  for (const e of edits) { const id = (/ (b\d\.[^ ]+)/.exec(e) || [])[1]; if (id && !log.some((l) => l.includes(` ${id} `) || l.endsWith(` ${id}`))) bad(`an edit no line of the band's log names: ${e}`); }
  // (bed24) the Leeches' homes: one marked 'hand' is read by the game (foes.js) and must be logged and stand where the file says; the rest are
  // written for reference and must be where the generator lays them
  { const own = raw.modules?.leeches || [], fresh0 = Foes.createFoes(gen.scene, gw, { seed: rec.seed }, {}).leeches, frz = game.build(rec.seed, b, optsOf(rec)), lf = Foes.createFoes(frz.scene, frz.world, { seed: rec.seed }, {}).leeches; let n = 0;
    own.forEach((h, i) => { const [fx0, fz0] = raw.frame || [0, 0], hx = h[0] - fx0, hz = h[1] - fz0, at = (l) => (l ? Math.hypot(wrap(l.home.x - hx), wrap(l.home.z - hz)) : Infinity);
      if (h[3] === 'hand') { n++; if (!log.some((l) => l.includes(`move-home ${b + 1} leech ${i + 1} `))) bad(`Leech ${i + 1}'s home is set by hand but no line of the log says so`); if (at(lf[i]) > 0.011) bad(`Leech ${i + 1} lives ${at(lf[i]).toFixed(2)} m from where the file sets it`); }
      else if (at(fresh0[i]) > 0.011) bad(`Leech ${i + 1}'s home in the file is ${at(fresh0[i]).toFixed(2)} m from where the generator lays it, and not marked as set by hand`); });
    if (own.length !== fresh0.length) bad(`the file lists ${own.length} Leeches, the generator lays ${fresh0.length}`);
    ok(`the Leeches' homes: ${own.length}, ${n} set by hand (logged, and the game lays them there), the rest where the generator lays them`); frz.world.dispose(); }
  // 3. the band built from the file: what it moved is where the file says
  const fz = game.build(rec.seed, b, optsOf(rec)), fw = fz.world, L = fw.layout;
  if (L.missing().length) bad(`the file's things not made by the build: ${L.missing().join(', ')}`);
  const want = new Map(rec.things.map((t) => [t.id, t]));
  for (const m of L.moved) { const t = want.get(m.id), d = Math.hypot(wrap(m.after[0] - t.x), wrap(m.after[1] - t.z)); // (an inner thing is brought back through what holds it: its own record is the place to compare)
    if (d > 0.02 && !m.id.includes('.', m.id.indexOf('.') + 1)) bad(`${m.id} stands ${d.toFixed(2)} m from where the file puts it`); }
  if (L.moved.length) ok(`${L.moved.length} things moved by the file, each where it says, its solids with it (${L.moved.map((m) => m.id).join(', ')})`);
  if (edits.length) { // nothing else moved: every other thing's solids where the generator has them, and the bed the same away from the edits
    const ed = new Set([...L.moved.map((m) => m.id), ...rec.things.filter((t) => t.added).map((t) => t.id), ...gw.layout.things.filter((t) => !inFile.has(t.id)).map((t) => t.id)]);
    const mine = (c) => c.thing && [...ed].some((id) => c.thing === id || c.thing.startsWith(`${id}.`)), key = (c) => `${c.x.toFixed(5)},${c.z.toFixed(5)},${c.r.toFixed(5)}`;
    const fk = new Set(fz.solids.filter((c) => !mine(c)).map(key)), gk = gen.solids.filter((c) => !mine(c)), lost = gk.filter((c) => !fk.has(key(c)));
    (lost.length ? bad : ok)(`every other solid where the generator has it (${gk.length - lost.length} of ${gk.length}${lost.length ? `; moved: ${lost.slice(0, 4).map((c) => c.thing || 'dressing').join(', ')}` : ''})`);
    const at = [...L.moved.flatMap((m) => [m.before, m.after]), ...rec.things.filter((t) => t.added).map((t) => [t.x, t.z])]; let far = 0, near = 0;
    for (let x = 0.5; x < T; x += 2) for (let z = 0.5; z < T; z += 2) { const d = Math.abs(gw.height(x, z) - fw.height(x, z)); if (at.some(([ax, az]) => Math.hypot(wrap(x - ax), wrap(z - az)) < 15)) near = Math.max(near, d); else far = Math.max(far, d); }
    console.log(`  note the bed, planned again round the edits: within 15 m of them it moved by up to ${near.toFixed(2)} m; elsewhere by up to ${far.toFixed(3)} m`); }
  // 4. the dressing
  const kinds = (w) => { const out = {}, q = [0, 0, 0, 0]; for (const p of w.pieces()) if (NATURAL.test(p.name)) { out[p.name] = (out[p.name] || 0) + 1; q[(p.x > T / 2) * 2 + (p.z > T / 2)]++; } return { out, q }; };
  const dg = kinds(gw), df = kinds(fw), names = [...new Set([...Object.keys(dg.out), ...Object.keys(df.out)])];
  const dd = names.filter((n) => dg.out[n] !== df.out[n]);
  const line = `dressing by kind ${names.map((n) => `${n} ${dg.out[n] || 0}${dg.out[n] !== df.out[n] ? `/${df.out[n] || 0}` : ''}`).join(', ')}; by quarter generated [${dg.q}] frozen [${df.q}]`;
  if (!dd.length) ok(line); else (edits.length ? (m) => console.log(`  note ${m}`) : bad)(line);
  { const th = dressingThrough(fw, fw.solids, wrap); (th.length ? bad : ok)(`dressing standing inside solids: ${th.length} (the job "solid"'s footprint rule; the freeze counted 30 / 15 / 4 / 6 / 0 per band)${th.length ? `: ${th.slice(0, 4).join(', ')}` : ''}`); }
  // 5. ceiling and keeper
  { let worst = 0; for (let x = 1; x < T; x += 4) for (let z = 1; z < T; z += 4) worst = Math.max(worst, Math.abs(gw.ceilingAt(x, z) - fw.ceilingAt(x, z)));
    (worst < 1e-9 ? ok : bad)(`ceiling on a 4 m grid: largest difference ${worst.toExponential(1)} m`);
    const kg = (w) => w.keeperGround && [w.keeperGround.x, w.keeperGround.z, w.keeperGround.ground.leash].map((v) => v.toFixed(6)).join(',');
    (kg(gw) === kg(fw) ? ok : bad)(`keeper's ground ${kg(fw) || 'none'}`); }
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
    console.log(`  note bed: ${nz.world.bed?.loaded ? 'the nursery\'s own frozen bed (bed-b1-nursery.js)' : 'planned afresh'}; nursery things ${raw.things.filter((t) => t.id.startsWith('b1.nursery')).map((t) => t.id).join(', ')}`);
    base.world.dispose(); nz.world.dispose();
  }
}
console.log(`\n${fails} failure${fails === 1 ? '' : 's'}`);
process.exit(fails ? 1 : 0);
