// The ancestors' gate in Node (the job "gate", 5 Dec): where each band's gate stands, how clear it is of everything round it, and proof that nothing
// laid after the band (the bribe stone, the nest, the octopus's garden, the basin, the Mason's ground, the shells, the hunters' homes) moved for it.
//   node tools/gate_fn.mjs [seeds] [--frozen] [--ref <commit>] [--each]
// seeds: a list (1,130,4242) or a count (60: seeds 1..60). --frozen adds the frozen world (world/edits.js). --ref: the same placements built by that
// commit (headless.mjs) must hash the same. Exits 1 on a fault: a gate missing on bands 1 to 4, forced, in the rift, on or too near something, or a
// placement that differs from --ref. A roaming Tail-biter's home may lie by the gate (it swims round its posts, as round any column).
import crypto from 'node:crypto'; import path from 'node:path';
import { load } from './headless.mjs';
const args = process.argv.slice(2), take = (f) => { const i = args.indexOf(f); return i < 0 ? null : args.splice(i, 2)[1]; };
const ref = take('--ref'), frozen = args.includes('--frozen'), each = args.includes('--each');
const sArg = args.find((a) => /^\d+(,\d+)*$/.test(a)) || '1,130,4242';
const seeds = sArg.includes(',') || +sArg < 10 || [130, 4242].includes(+sArg) ? sArg.split(',').map(Number) : Array.from({ length: +sArg }, (_, i) => i + 1);
const hash = (v) => crypto.createHash('sha256').update(JSON.stringify(v)).digest('hex').slice(0, 12);
const r3 = (v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);

async function placements(game, seed, band, rec) {
  const [Bribe, Garden, Basin, Shells, Foes, Mason, Guards] = await Promise.all(['bribe.js', 'garden.js', 'basin.js', 'shells.js', 'foes.js', 'mason.js', 'guards.js'].map(game.mod));
  const b = game.build(seed, band, rec ? { layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}) } : {}), w = b.world, wrap = w.wrap;
  const out = { gate: w.gate ? { x: w.gate.x, z: w.gate.z, yaw: w.gate.yaw, posts: w.gate.posts, forced: w.gate.forced, cleared: w.gate.cleared, u: w.gate.u, side: w.gate.side } : null, things: {} };
  const T = out.things; const tryIt = (k, f) => { try { T[k] = f(); } catch (e) { T[k] = `fail: ${e.message}`; } };
  const shells = Shells.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 });
  tryIt('shells', () => shells.map((s) => [r3(s.x ?? s[0]), r3(s.z ?? s[1])]));
  tryIt('garden', () => { const g = Garden.layGarden(w, seed, band, shells); return g && { x: r3(g.x), z: r3(g.z), R: r3(g.extent || g.R) }; });
  tryIt('stone', () => { const s = band === 0 ? Bribe.layStone(w) : null; return s && { x: r3(s.x), z: r3(s.z), R: r3(Bribe.BRIBE.top * Bribe.BRIBE.scale) }; });
  tryIt('basin', () => { const p = w.keeperGround?.basin ? Basin.layBasin(w, seed) : null; return p && { x: r3(p.x), z: r3(p.z), R: r3(p.leash) }; });
  tryIt('mason', () => { if (band !== 0 || !w.keeperGround) return null; const kg = w.keeperGround, sp = w.spawn, P = Mason.layMasonGround(w, { x: kg.x, z: kg.z, face: Math.atan2(wrap(sp.x - kg.x), wrap(sp.z - kg.z)) }); return { x: r3(P.x), z: r3(P.z), den: P.den.map((d) => [r3(d.x), r3(d.z)]) }; });
  tryIt('keeper', () => (band === 1 || band === 3 ? (() => { const g = Guards.createGuard(b.scene, w, { seed, floor: band }, {}); const p = { x: r3(g.pos.x), z: r3(g.pos.z) }; g.dispose(); return p; })() : null));
  tryIt('nest', () => { const n = w.bandNest?.at(); return n && { x: r3(n.x), z: r3(n.z) }; });
  tryIt('homes', () => { const f = Foes.createFoes(b.scene, w, { seed }, {}); return [...f.biters.map((h) => ['biter', h]), ...f.anglers.map((h) => ['still', h]), ...f.leeches.map((h) => ['still', h])].filter(([, h]) => h.home).map(([k, h]) => [r3(h.home.x), r3(h.home.z), k]); });
  // clearances (only for this copy, which has a gate)
  const G = w.gate; let faults = [];
  if (band < 4 && !G) faults.push('no gate');
  if (G) {
    if (G.forced) faults.push('forced (no clear spot found)');
    const pts = [...G.posts, [G.x, G.z]], d = (x, z, a, b) => Math.hypot(wrap(x - a), wrap(z - b));
    const near = (name, x, z, r) => { const m = Math.min(...pts.map(([px, pz]) => d(px, pz, x, z) - r)); return { name, m }; };
    const list = [];
    for (const c of w.solids) if (!c.off) list.push(near('solid', c.x, c.z, c.hull ? c.hull.R : c.r));
    for (const [sx, sz, r] of w.sites) list.push(near('site', sx, sz, r * 0.75));
    if (T.stone?.x) list.push(near('bribe stone', T.stone.x, T.stone.z, T.stone.R));
    if (T.garden?.x) list.push(near('garden', T.garden.x, T.garden.z, T.garden.R));
    if (T.basin?.x) list.push(near('basin', T.basin.x, T.basin.z, T.basin.R));
    if (T.mason?.den) for (const [x, z] of T.mason.den) list.push(near('mason den', x, z, 1));
    if (T.keeper?.x) list.push(near('keeper', T.keeper.x, T.keeper.z, 6));
    if (T.nest?.x) list.push(near('nest', T.nest.x, T.nest.z, 4));
    for (const s of Array.isArray(T.shells) ? T.shells : []) list.push(near('shell', s[0], s[1], 0.5));
    for (const h of Array.isArray(T.homes) ? T.homes : []) list.push(near(h[2] === 'biter' ? 'biter home' : 'still hunter home', h[0], h[1], 1));
    for (const u of w.urns) list.push(near('jar', u.x, u.z, u.r));
    const mu = w.react.mural; if (mu) list.push(near('mural', mu.x, mu.z, 2.4));
    const inRift = Math.max(...pts.map(([x, z]) => w.rift.in(x, z)));
    if (inRift > -1) faults.push(`in the rift (${inRift.toFixed(2)})`);
    const worst = {}; for (const e of list) if (!worst[e.name] || e.m < worst[e.name]) worst[e.name] = e.m;
    const need = { solid: 0.6, site: 0.5, 'bribe stone': 2, garden: 2, basin: 2, 'mason den': 2, keeper: 2, nest: 4, shell: 1, 'biter home': -9, 'still hunter home': 0, jar: 1, mural: 4 };
    for (const [k, m] of Object.entries(worst)) if (m < need[k]) faults.push(`${k} ${m.toFixed(2)} m`);
    out.clear = Object.fromEntries(Object.entries(worst).map(([k, m]) => [k, +m.toFixed(1)]));
    out.inRift = +inRift.toFixed(2);
    const lip = w.rift.in(G.out.x, G.out.z); if (lip < 2) faults.push(`its dive point is not over the rift (${lip.toFixed(2)})`);
  }
  out.faults = faults; out.solids = w.gateSolids?.length || 0; w.dispose();
  return out;
}

const here = await load(), there = ref ? await load({ ref }) : null;
let bad = 0;
const worlds = seeds.map((s) => ({ name: `seed ${s}`, seed: s, recs: null }));
if (frozen) { const E = (await import(path.resolve(import.meta.dirname, '../world/edits.js'))).default, Lm = await here.mod('layout.js'); worlds.push({ name: 'frozen', recs: E.bands.map((b) => Lm.editsRecord(b)) }); }
for (const W of worlds) for (const band of [0, 1, 2, 3, 4]) {
  const rec = W.recs ? W.recs[band] : null, seed = rec ? rec.seed : W.seed;
  const a = await placements(here, seed, band, rec), h = hash(a.things);
  let same = '';
  if (there) { const b = await placements(there, seed, band, rec), hb = hash(b.things); same = h === hb ? '  placements as at ref' : '  PLACEMENTS DIFFER from ref'; if (h !== hb) { bad++; for (const k of Object.keys(a.things)) if (JSON.stringify(a.things[k]) !== JSON.stringify(b.things[k])) console.log(`     ${k}: ${JSON.stringify(b.things[k]).slice(0, 160)} -> ${JSON.stringify(a.things[k]).slice(0, 160)}`); } }
  if (a.faults.length) bad++;
  const g = a.gate;
  if (each || a.faults.length || same.includes('DIFFER')) console.log(`${W.name} band ${band + 1}: ${g ? `gate u ${g.u.toFixed(1)} ${g.side < 0 ? 'near' : 'far'} side, at ${g.x.toFixed(1)}, ${g.z.toFixed(1)}, dressing taken out ${g.cleared}, ${a.solids} solids, nearest: ${JSON.stringify(a.clear)}` : 'no gate'}${same}${a.faults.length ? `  FAULT: ${a.faults.join('; ')}` : ''}`);
}
console.log(bad ? `${bad} fault(s)` : `all good: ${worlds.length} worlds, bands 1 to 5`);
process.exit(bad ? 1 : 0);
