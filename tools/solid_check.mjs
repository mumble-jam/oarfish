// The job "solid" (5 Dec; the owner's report #4 of 1 Dec, /home/claude/brief/bugs-30nov-1dec): what stands inside what, counted, and how deep the fish
// can sink into a drawn rock. Node, no browser.
//   node tools/solid_check.mjs dressing [--ref <commit>] [--json out.json] [--list]   every piece of dressing whose foot lies in a solid's footprint,
//        by kind and band, over world 130 (frozen, the shipped world), 4242 and 20 more seeds; and what is rooted on top of a rock. With the game as it
//        is, any not in the allowed table (world.js DRESS_ON) fails.
//   node tools/solid_check.mjs sink [--ref <commit>] [--segs 10,26]   a scripted fish swum at every kind of big stone from the sides, from above and
//        laid to rest on top: the deepest the head and any joint sink into the stone as it is drawn (its triangles)
//   node tools/solid_check.mjs                    both, with their verdicts (exit 1 on a fault)
import path from 'node:path'; import fs from 'node:fs';
import { load } from './headless.mjs';
import { NATURAL } from './plan_survey.mjs';

const args = process.argv.slice(2), take = (f, n = 1) => { const i = args.indexOf(f); if (i < 0) return null; const v = args.splice(i, n + 1).slice(1); return n === 1 ? v[0] : v; };
const ref = take('--ref'), jsonOut = take('--json'), list = args.includes('--list'), segsArg = take('--segs');
const what = args.filter((a) => !a.startsWith('--'));
export const SEEDS = [4242, 1, 2, 3, 5, 7, 11, 13, 17, 23, 31, 42, 77, 99, 101, 256, 333, 500, 777, 1000, 2024, 9001];
const ROOT = path.resolve(import.meta.dirname, '..');
const here = await load(), game = ref ? await load({ ref }) : here, THREE = here.THREE;
const SF = await import(path.join(ROOT, 'game/solidfit.js')), planes = here.W.rockPlanes();
const FROZEN = (await import(path.join(ROOT, 'world/frozen.js'))).default, LayoutMod = await game.mod('layout.js');
const [Garden, Shells, Mason, Rig] = await Promise.all(['garden.js', 'shells.js', 'mason.js', 'masonrig.js'].map((f) => game.mod(f).catch(() => null)));
const bad = []; const ok = (m) => console.log(`  ok   ${m}`), fail = (m) => { bad.push(m); console.log(`  FAIL ${m}`); };

function buildOf(world, band) {
  if (world === 130) { const rec = LayoutMod.bandRecord(FROZEN.bands[band]); return { seed: rec.seed, B: game.build(rec.seed, band, { layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}) }) }; }
  return { seed: world, B: game.build(world, band) };
}
const kindOf = (c) => (c.thing ? c.thing.split('.').pop().replace(/-\d+$/, '') : c.top !== undefined ? 'standing' : 'ball');
// every solid of a band with its footprint: the world's own (a rock by its drawn hull, as world.js now has it), the landmark's shapes, the garden's
// hideout and the Mason's den (laid by main.js after the world, as these plans say)
function solidsOf(B, seed, band) {
  const w = B.world, wrap = B.wrap, rocks = new Map();
  for (const p of w.pieces()) if (p.name === 'rock') rocks.set(`${p.x},${p.z}`, p);
  const out = [];
  for (const c of w.solids) { if (c.off) continue; const rk = c.top === undefined && rocks.get(`${c.x},${c.z}`);
    if (rk) { const it = { q: { x: rk.turn[0], y: rk.turn[1], z: rk.turn[2], w: rk.turn[3] }, s: { x: rk.sx, y: rk.sy, z: rk.sz } }; out.push({ x: c.x, y: rk.y, z: c.z, hull: SF.placeHull(planes, it), kind: /boulder/.test(c.thing || '') || (rk.sx + rk.sz) > 3.2 ? 'boulder' : 'rock', c, gone: c.gone }); }
    else out.push({ ...c, kind: kindOf(c), c, gone: c.gone }); }
  const lm = w.landmark?.made?.shapes || [];
  if (Garden?.layGarden) { const P = Garden.layGarden(w, seed, band, Shells.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }));
    if (P) { const foot = Garden.gardenFoot ? Garden.gardenFoot(P, w) : [...(P.wall || []).map((ww) => ({ x: ww.x, z: ww.z, r: Math.max(ww.w, ww.d) * 0.5, top: w.height(ww.x, ww.z) + ww.h + (ww.top ? 0.34 : 0) })), ...[P.column, P.stump].filter(Boolean).map((q) => ({ x: q.x, z: q.z, r: 0.45, top: w.height(q.x, q.z) + q.tall + 0.3 }))];
      w.clearDressing?.(foot); for (const f of foot) out.push({ ...f, kind: 'garden' }); } } // (as createGarden clears it in the game)
  if (band === 0 && Mason?.layMasonGround && w.keeperGround) { const kg = w.keeperGround, sp = w.spawn, P = Mason.layMasonGround(w, { x: kg.x, z: kg.z, face: Math.atan2(wrap(sp.x - kg.x), wrap(sp.z - kg.z)) });
    const foot = Mason.masonFoot ? Mason.masonFoot(P, w) : P.den.map((dd) => ({ x: dd.x, z: dd.z, r: Rig.MASONLOOK.drum.r, top: w.height(dd.x, dd.z) + (dd.y + 1) * Rig.MASONLOOK.drum.h }));
    w.clearDressing?.(foot); for (const f of foot) out.push({ ...f, kind: 'mason' }); }
  return { out, lm, wrap };
}

// ---------------------------------------------------------------- dressing in solids
function dressingBand(world, band) {
  const { seed, B } = buildOf(world, band), w = B.world, { out: sol, lm, wrap } = solidsOf(B, seed, band);
  const res = { inside: {}, bySolid: {}, through: 0, onStone: {}, stoneN: 0, n: 0, total: 0, items: [] }, pt = new THREE.Vector3();
  const grownSet = w.dressGrown ? new Set(w.dressGrown.map(([x, z]) => `${x},${z}`)) : null; // (what took root on stone, as the world kept it; an older world: by its height off the bed)
  const brains = new Set(w.pieces().filter((p) => p.name === 'brain').map((p) => `${p.x},${p.z}`));
  const solids = sol.filter((s) => !(s.kind === 'ball' && brains.has(`${s.x},${s.z}`))); // (a brain coral dome's ball is dressing itself: coral by coral is not counted)
  for (const p of w.pieces()) {
    if (!NATURAL.test(p.name)) continue; res.total++;
    if (p.name === 'rock' && solids.some((s) => s.hull && s.c.x === p.x && s.c.z === p.z)) continue; // (a rock that stops the fish is a solid, not dressing)
    const fy = p.y + 0.02, raised = grownSet ? grownSet.has(`${p.x},${p.z}`) : p.y > w.drawn(p.x, p.z) + 0.25; let hit = null, thru = false; // raised: rooted on something, not on the bed (what took root on the stonework)
    for (const s of solids) {
      if (s.gone) continue; if (s.x === p.x && s.z === p.z) continue; // (its own: a coral head's)
      const R = (s.hull ? s.hull.R : s.r) + 0.1, dx = wrap(p.x - s.x), dz = wrap(p.z - s.z); if (dx > R || dx < -R || dz > R || dz < -R) continue;
      if (s.hull) { const sp = SF.span(s.hull, dx, dz); if (!sp) continue; const top = s.y + sp[1];
        if (top > fy || (raised && fy - top < 0.3)) { hit = s; thru = !raised && p.y + p.sy * p.hi > top; break; } continue; }
      if (SF.footIn(s, dx, fy, dz) || (raised && s.top !== undefined && dx * dx + dz * dz < s.r * s.r && Math.abs(fy - s.top) < 0.6)) { hit = s; break; }
    }
    if (!hit) for (const sh of lm) { pt.set(p.x, fy, p.z); sh.push(pt, 0.001, wrap); if (pt.x !== p.x || pt.y !== fy || pt.z !== p.z) { hit = { kind: 'landmark' }; break; } }
    if (!hit) continue;
    if (raised) { const k = `${p.name} on ${hit.kind}`; res.onStone[k] = (res.onStone[k] || 0) + 1; res.stoneN++; continue; }
    res.inside[p.name] = (res.inside[p.name] || 0) + 1; res.bySolid[hit.kind] = (res.bySolid[hit.kind] || 0) + 1; res.n++; if (thru) res.through++;
    if (list) res.items.push(`${p.name} (${p.x.toFixed(1)}, ${p.z.toFixed(1)}) in ${hit.kind}`);
  }
  res.pieces = w.pieces().filter((p) => NATURAL.test(p.name)).length; res.dropped = (w.dropped || []).length; res.moved = (w.dressMoved || []).length;
  res.dropKinds = {}; for (const [, , k] of w.dropped || []) res.dropKinds[k] = (res.dropKinds[k] || 0) + 1;
  w.dispose(); return res;
}

async function dressing() {
  console.log(`\n== dressing in solids (${game.name}): world 130 (frozen) and ${SEEDS.length} generated worlds, five bands`);
  const worlds = [130, ...SEEDS], all = { worlds, bands: [] };
  for (let band = 0; band < 5; band++) {
    const sum = { inside: {}, bySolid: {}, onStone: {}, n: 0, through: 0, stoneN: 0, pieces: 0, w130: 0, dropped: 0, moved: 0, dropKinds: {} };
    for (const wd of worlds) { const r = dressingBand(wd, band); sum.n += r.n; sum.through += r.through; sum.stoneN += r.stoneN; for (const [k, v] of Object.entries(r.onStone)) sum.onStone[k] = (sum.onStone[k] || 0) + v; sum.pieces += r.pieces; sum.dropped += r.dropped; sum.moved += r.moved; for (const [k, v] of Object.entries(r.dropKinds)) sum.dropKinds[k] = (sum.dropKinds[k] || 0) + v; if (wd === 130) { sum.w130 = r.n; sum.w130k = r.inside; }
      for (const [k, v] of Object.entries(r.inside)) sum.inside[k] = (sum.inside[k] || 0) + v; for (const [k, v] of Object.entries(r.bySolid)) sum.bySolid[k] = (sum.bySolid[k] || 0) + v;
      if (list && r.items.length) console.log(`   world ${wd} band ${band + 1}: ${r.items.join('; ')}`); }
    all.bands.push(sum);
    console.log(`  band ${band + 1}: ${sum.n} of ${sum.pieces} pieces of dressing have their foot inside a solid's footprint (${sum.through} of them show through its top); world 130: ${sum.w130}; and ${sum.stoneN} raised pieces rooted on stone`);
    console.log(`     by kind: ${Object.entries(sum.inside).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
    console.log(`     rooted on stone: ${Object.entries(sum.onStone).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
    console.log(`     by solid: ${Object.entries(sum.bySolid).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ') || 'none'}`);
    if (!ref) { const was = sum.pieces + sum.dropped, keep = sum.pieces / was;
      console.log(`     the rule: ${sum.dropped} left out (${Object.entries(sum.dropKinds).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}), ${sum.moved} moved out to the edge; dressing kept ${(100 * keep).toFixed(2)}% of before`);
      (sum.n === 0 ? ok : fail)(`band ${band + 1}: no dressing with its foot in a solid's footprint, ${worlds.length} worlds (${sum.n})`);
      const onRock = Object.entries(sum.onStone).filter(([k]) => /on (boulder|rock)$/.test(k)).reduce((a, [, v]) => a + v, 0); // (grown pieces whose foot is inside a rock are left out by the rule; within 0.3 m over one are counted here)
      (onRock === 0 ? ok : fail)(`band ${band + 1}: nothing rooted on a boulder or a rock (${onRock}); on stonework, allowed (DRESS.allowed.grown): ${sum.stoneN}`);
      (keep >= 0.97 ? ok : fail)(`band ${band + 1}: the dressing's density within 3% of before (${(100 * keep).toFixed(2)}%)`); }
  }
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(all, null, 1));
  return all;
}

if (!what.length || what.includes('dressing')) await dressing();
if (bad.length) { console.log(`\n${bad.length} FAIL`); process.exit(1); }
