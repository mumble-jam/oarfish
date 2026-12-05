// The hooks (the job "hooks", 5 Dec): where each place that a hand edit can move without being a layout thing stands in a band, and what a move of one
// did. Node, no browser. Used by tools/world_edit.mjs (list, show, move of `b<band>.nest`, `.garden`, `.landmark`, `.keeper-ground`) and
// tools/frozen_check.mjs (a hook moved by hand is checked here). game/layout.js HOOKS says what each hook is and who lays it.
//   node tools/hooks.mjs [--edits world/edits.js] [bands 1,2,3,4,5]      prints each band's hooks: id, where it stands (the band's frame), its parts
// hooksOf(game, rec, b): the band built from a record (game/layout.js editsRecord or bandRecord, the generator's frame) as the game builds it, and
//   { hooks: { nest, garden, landmark, 'keeper-ground' } (each { id, kind, x, z, r, circles: [[x, z, r]], parts, hand }), others: { name: [[x, z]] } },
//   the other places laid from the band (shells, hunters' homes, the Mason's stone, the barracuda...), for what a move shifts. The nest is worked out
//   as main.js does (nestEnter: clear of the garden, the hunters' homes and the basin), without the 2nd band's currents moving any home.
// moveReport(game, before, after, b): the hooks an edit moved (in `after`, against `before`, two records of the same band): each stands where its edit
//   says, and nothing of it lands in the rift, the palace hall, something solid that was not in its way where it stood before, or another place's
//   ground (`problems`: failures); and what else moved because of it (`notes`).
import path from 'node:path';
import { load } from './headless.mjs';

const r2 = (v) => Math.round(v * 100) / 100;
export const HOOK_ID = /^b(\d)\.(nest|garden|landmark|keeper-ground)$/;

export async function hooksOf(game, rec, b) {
  const [GD, SH, FO, BA, MA, BR, BC, LY] = await Promise.all(['garden.js', 'shells.js', 'foes.js', 'basin.js', 'mason.js', 'bribe.js', 'barracuda.js', 'layout.js'].map(game.mod));
  const opts = { layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}) };
  const B = game.build(rec.seed, b, opts), w = B.world, seed = rec.seed, wrap = w.wrap, hand = (k) => !!w.layout.hand(k);
  const shells = SH.shellSpots(w, { seed, floor: b, count: w.hall ? 2 : 3 }), garden = GD.layGarden(w, seed, b, shells);
  const foes = FO.createFoes(B.scene, w, { seed }, {}), homes = [...foes.biters, ...foes.anglers, ...foes.leeches].filter((h) => h.home).map((h) => h.home);
  const basin = w.keeperGround?.basin ? BA.layBasin(w, seed) : null;
  const hooks = {};
  if (w.bandNest) { // (as main.js nestEnter)
    const avoid = (x, z) => (garden && Math.hypot(wrap(x - garden.x), wrap(z - garden.z)) < (garden.extent || 8) + 5) || homes.some((h) => Math.hypot(wrap(x - h.x), wrap(z - h.z)) < 16) || (basin && Math.hypot(wrap(x - basin.x), wrap(z - basin.z)) < 30);
    const at = w.bandNest.at(avoid); hooks.nest = { kind: 'nest', x: at.x, z: at.z, yaw: at.yaw, r: 3.4, circles: [[at.x, at.z, 3.4]], parts: 'eight dishes, ten standing stones, the pool of light, the bed levelled 3.4 m round it', hand: hand('nest') };
  }
  if (garden) hooks.garden = { kind: 'garden', x: garden.x, z: garden.z, yaw: garden.facing, r: garden.extent || garden.R, circles: [[garden.x, garden.z, garden.extent || garden.R]], parts: `${garden.dishes.length} dishes, the den, ${garden.wall.length} wall stones, the cave, his ring, ${garden.plants?.length || 0} plants (the labels and cards are read from these)`, hand: hand('garden') };
  if (w.landmark) { const L = w.landmark; hooks.landmark = { kind: 'landmark', name: L.kind, x: L.x, z: L.z, yaw: L.yaw, r: Math.max(...L.ground.map(([x, z, r]) => Math.hypot(wrap(x - L.x), wrap(z - L.z)) + r)), circles: L.ground.map((g) => [...g]), parts: `the ${L.kind}${L.dome ? ' and its dome' : ''}, its solids, ${L.left || 0} pieces of stonework under it left out${L.shell ? ', the shell at its heart' : ''}${L.top ? ', the shell on its head' : ''}`, slack: L.slack, hand: hand('landmark') }; }
  if (w.keeperGround) { const K = w.keeperGround, G = K.ground, c = [[K.x, K.z, 4]]; let parts = `the fight's ground: leash ${G.leash} m round it, reach ${G.reach} m`;
    let mason = null, stone = null;
    if (b === 0 && MA.layMasonGround) { mason = MA.layMasonGround(w, { x: K.x, z: K.z, face: Math.atan2(wrap(w.spawn.x - K.x), wrap(w.spawn.z - K.z)) }); stone = BR.layStone?.(w) || null;
      parts = `the Mason's den (${mason.den.length} drums), ${mason.refuges.length} jars and drums round it, his stone${stone ? ` at (${r2(stone.x)}, ${r2(stone.z)})` : ''}, ${parts}`; if (stone) c.push([stone.x, stone.z, 2.6]); }
    if (basin) { parts = `the Keeper's basin (its sand, its stones), ${parts}`; c[0] = [basin.x, basin.z, 4]; }
    hooks['keeper-ground'] = { kind: 'keeper-ground', x: K.x, z: K.z, r: G.leash, circles: c, reach: [...c, [K.x, K.z, G.leash + G.reach]], parts, hand: hand('keeper-ground'), mason, stone, basin, spots: !!K.reach(K.x, K.z, 99) };
  }
  for (const [k, h] of Object.entries(hooks)) h.id = `b${b + 1}.${k}`;
  const barra = b === 0 && BC.layBarracuda ? BC.layBarracuda(w, seed) : null;
  const others = { shells: shells.map(([x, z]) => [x, z]), hunters: homes.map((h) => [h.x, h.z]), hooksOfAnglers: foes.hooks.map((h) => [h.x, h.z]),
    ...(barra ? { 'barracuda seats': (barra.seats || []).map((q) => [q.x, q.z]), 'barracuda slab': barra.slab ? [[barra.slab.x, barra.slab.z]] : [] } : {}),
    ...(w.gate ? { gate: [[w.gate.x, w.gate.z]] } : {}), stations: (w.react?.stations || []).map((s) => [s.x, s.z]), mural: w.react?.mural ? [[w.react.mural.x, w.react.mural.z]] : [],
    puzzles: (w.react?.puzzles || []).map((p) => [p.x, p.z]), fragments: (w.react?.fragments || []).map((f) => [f.x, f.z]), jars: (w.urns || []).map((u) => [u.x, u.z]),
    swarms: w.schools.filter((s) => s.hx !== undefined).map((s) => [s.hx, s.hz]) };
  for (const [k, h] of Object.entries(hooks)) others[k] = [[h.x, h.z]];
  if (hooks['keeper-ground']?.stone) others['the Mason\'s stone'] = [[hooks['keeper-ground'].stone.x, hooks['keeper-ground'].stone.z]];
  if (hooks['keeper-ground']?.mason) others['the Mason\'s jars and drums'] = hooks['keeper-ground'].mason.refuges.map((q) => [q.x, q.z]);
  return { B, w, hooks, others, solids: w.solids.filter((c) => !c.off), sites: w.sites, isHook: LY.isHook };
}

// what a hook's circles land in: the rift, the palace hall, a solid (not one of `own`), another place's ground; `skip(c)` leaves a solid out
function landsIn(S, h, { ownSolid = () => false, ownSite = () => false } = {}) {
  const w = S.w, wrap = w.wrap, out = [];
  for (const [x, z, r] of h.circles) {
    if (!Number.isFinite(w.height(x, z))) out.push(`off the bed at (${r2(x)}, ${r2(z)})`);
    if (w.rift) { let worst = -Infinity; for (let k = 0; k <= 8; k++) { const a = (k / 8) * Math.PI * 2, d = k ? r : 0; worst = Math.max(worst, w.rift.in(x + Math.sin(a) * d, z + Math.cos(a) * d)); } if (worst > 0) out.push(`in the rift (${r2(worst)} m in)`); }
    if (w.hall && Math.hypot(wrap(x - w.hall.x), wrap(z - w.hall.z)) < w.hall.R + r) out.push('in the palace hall');
    for (const c of S.solids) { if (ownSolid(c)) continue; const d = Math.hypot(wrap(c.x - x), wrap(c.z - z)); if (d < c.r + r - 0.05) out.push(`on a solid: ${c.thing || 'a brain coral dome or a piece of dressing'} at (${r2(c.x)}, ${r2(c.z)})`); }
    S.sites.forEach(([sx, sz, sr, tag], i) => { if (ownSite(i, tag)) return; const d = Math.hypot(wrap(sx - x), wrap(sz - z)); if (d < sr * 0.75 + r) out.push(`on claimed ground: ${tag || 'a ruin or a pen'} at (${r2(sx)}, ${r2(sz)}), r ${r2(sr)}`); });
    for (const [k, o] of Object.entries(S.hooks)) { if (k === h.kind) continue; for (const [ox, oz, or] of o.circles) if (Math.hypot(wrap(ox - x), wrap(oz - z)) < or + r) out.push(`on the ${k === 'keeper-ground' ? 'keeper\'s ground' : k} at (${r2(ox)}, ${r2(oz)})`); }
  }
  return [...new Set(out)];
}

export async function moveReport(game, recBefore, recAfter, b) {
  const A = await hooksOf(game, recBefore, b), Z = await hooksOf(game, recAfter, b), wrap = Z.w.wrap, problems = [], notes = [], placed = [];
  const key = (c) => `${c.x.toFixed(3)},${c.z.toFixed(3)},${c.r.toFixed(3)}`, was = new Set(A.solids.map(key)), now = new Set(Z.solids.map(key));
  for (const [k, h] of Object.entries(Z.hooks)) {
    if (!h.hand) continue; const e = (recAfter.things || []).find((t) => t.id === h.id), a = A.hooks[k];
    const off = Math.hypot(wrap(h.x - e.x), wrap(h.z - e.z)); (off > 0.02 ? problems : placed).push(`${h.id} stands ${off > 0.02 ? `${off.toFixed(2)} m from where its edit puts it` : 'where its edit puts it'} (${r2(h.x)}, ${r2(h.z)}${a ? `; it stood at (${r2(a.x)}, ${r2(a.z)})` : ''})`);
    if (k === 'keeper-ground' && !h.spots) problems.push(`${h.id}: no ground out of the rift for the keeper to stand on within his leash`);
    if (k === 'landmark' && h.slack < 0) notes.push(`${h.id}: ${(-h.slack).toFixed(1)} m into what its rule keeps it clear of (swarms, shells, the way in...): the stonework under it is left out, the rest stands`);
    // what it lands in, less what was in its way where it stood (that is the generator's own choice) and what came with it (a solid new with the move, within its ground)
    const inMine = (c) => !was.has(key(c)) && h.circles.some(([x, z, r]) => Math.hypot(wrap(c.x - x), wrap(c.z - z)) < r + c.r);
    const ownSite = (i, tag) => (k === 'landmark' && tag === 'landmark') || (k === 'keeper-ground' && Z.w.keeperGround?.basin && tag === 'basin');
    const before = a ? new Set(landsIn(A, a, { ownSite }).map((s) => s.replace(/ at \(.*$/, ''))) : new Set();
    for (const p of landsIn(Z, h, { ownSolid: inMine, ownSite })) { const k0 = p.replace(/ at \(.*$/, ''); if (!before.has(k0) || /rift|hall|off the bed/.test(p)) problems.push(`${h.id} lands ${p}`); }
    notes.push(`${h.id}: brings ${h.parts}`);
  }
  // what else moved: every other place laid from the band, and the band's solids
  for (const [k, list] of Object.entries(Z.others)) { const old = A.others[k] || [];
    if (Z.hooks[k]?.hand) continue;
    const same = (p, q) => Math.hypot(wrap(p[0] - q[0]), wrap(p[1] - q[1])) <= 0.05, left = old.filter((q) => !list.some((p) => same(p, q))), came = list.filter((p) => !old.some((q) => same(p, q)));
    const pts = (a) => `${a.slice(0, 4).map((p) => `(${r2(p[0])}, ${r2(p[1])})`).join(', ')}${a.length > 4 ? ` and ${a.length - 4} more` : ''}`;
    if (left.length || came.length) notes.push(`moved with it: ${k}${list.length > 1 || old.length > 1 ? ` (${came.length} of ${list.length})` : ''}: ${left.length ? `not at ${pts(left)}` : ''}${left.length && came.length ? '; ' : ''}${came.length ? `now at ${pts(came)}` : ''}`); }
  const gone = A.solids.filter((c) => !now.has(key(c))), back = Z.solids.filter((c) => !was.has(key(c)));
  if (gone.length || back.length) notes.push(`solids: ${gone.length} not there now (${[...new Set(gone.map((c) => (c.thing || 'untagged: dressing or a dome').replace(/^b\d\./, '').replace(/-\d+/g, '')))].slice(0, 5).join(', ')}), ${back.length} new (${[...new Set(back.map((c) => (c.thing || 'untagged: dressing or its own').replace(/^b\d\./, '').replace(/-\d+/g, '')))].slice(0, 5).join(', ')})`);
  const out = { problems, notes, placed, before: A.hooks, after: Z.hooks };
  A.w.dispose(); Z.w.dispose(); return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const args = process.argv.slice(2), i = args.indexOf('--edits'), file = path.resolve(i < 0 ? path.join(import.meta.dirname, '../world/edits.js') : args.splice(i, 2)[1]);
  const E = (await import(`file://${file}?t=${Date.now()}`)).default, game = await load(), { editsRecord } = await game.mod('layout.js');
  for (const b of (args[0] || '1,2,3,4,5').split(',').map((n) => +n - 1)) {
    const e = E.bands[b], [fx, fz] = e.frame || [0, 0], S = e.size, wp = (v) => r2(((v % S) + S) % S), H = await hooksOf(game, editsRecord(e), b);
    console.log(`band ${b + 1}:`); for (const h of Object.values(H.hooks)) console.log(`  ${h.id.padEnd(18)} ${String(wp(h.x + fx)).padStart(7)} ${String(wp(h.z + fz)).padStart(7)}${h.hand ? '  (moved by hand)' : ''}  ${h.name ? `${h.name}: ` : ''}${h.parts}`);
    H.w.dispose();
  }
}
