// The job "solid" (5 Dec; the owner's report #4 of 1 Dec, /home/claude/brief/bugs-30nov-1dec): what stands inside what, counted, and how deep the fish
// can sink into a drawn rock. Node, no browser.
//   node tools/solid_check.mjs dressing [--ref <commit>] [--json out.json] [--list]   every piece of dressing whose foot lies in a solid's footprint,
//        by kind and band, over world 130 (frozen, the shipped world), 4242 and 20 more seeds; and what is rooted on top of a rock. With the game as it
//        is, any not in the allowed table (world.js DRESS_ON) fails.
//   node tools/solid_check.mjs sink [--ref <commit>] [--segs 10,26]   a scripted fish swum at every kind of big stone from the sides, from above and
//        laid to rest on top: the deepest the head and any joint sink into the stone as it is drawn (its triangles)
//   node tools/solid_check.mjs layout [--seeds 1,7,130,4242]   digest.mjs --split with the rule on and off: every layout part the same
//   node tools/solid_check.mjs cost               the collision's time a frame, before and after (not in the default run)
//   node tools/solid_check.mjs                    dressing, layout and sink, with their verdicts (exit 1 on a fault); the dash cases are tools/bait_hollow.mjs (a browser)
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

function buildOf(world, band, gm = game) {
  if (world === 130) { const rec = LayoutMod.bandRecord(FROZEN.bands[band]); return { seed: rec.seed, B: gm.build(rec.seed, band, { layout: rec, ...(rec.ancestor !== null && rec.ancestor !== undefined ? { ancestor: rec.ancestor } : {}) }) }; }
  return { seed: world, B: gm.build(world, band) };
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

// ---------------------------------------------------------------- the fish sunk into a drawn stone
// Each stone by what is drawn: a rock by its triangles (the model as each rock turns and scales it; star-shaped about its middle, so a point is inside
// when it is nearer the middle than the surface along the same line), a column by its drum (the collider is its radius and 0.25), a fallen column
// by its shaft's drums (0.525 m about the line its balls lie on, from end to end), a jar by its belly (0.42 of its size). The fish: its snout and
// head (FISH.head, 0.15 m) and every joint by how thick the body is drawn there (fishRadius); a sink is how far that skin is inside the stone.
const DT = 1 / 60, LIMIT_SINK = 0.15;
async function sink(game, quiet = false) {
  const segsList = (segsArg || '10,26').split(',').map(Number);
  const O = await game.mod('oarfish.js'), { OarfishRig } = await game.mod('rig.js'), Sh = await game.mod('shapes.js');
  const rockPos = here.W.rockPlanes && (await import('three')) && null; // (unused)
  const geoPos = (() => { const B = here.build(4242, 0); let a = null; B.scene.traverse((o) => { if (!a && o.isInstancedMesh && o.userData.dress && o.geometry.attributes.position.count > 200 && o.geometry.attributes.position.count < 400) a = o.geometry.attributes.position.array.slice(); }); B.world.dispose(); return a; })();
  if (!quiet) console.log(`\n== the fish sunk into what is drawn (${game.name}), ${segsList.join(' and ')} segments; worlds 130 (frozen) and 4242, band 1 (jars also band 3)`);
  const V = (x, y, z) => new THREE.Vector3(x, y, z), cp = new THREE.Vector3(), tri = new THREE.Triangle();
  // a drawn rock: its triangles in the world, and the signed distance of a point to it (inside: negative)
  function rockShape(p, c) { const q = new THREE.Quaternion(p.turn[0], p.turn[1], p.turn[2], p.turn[3]), m = new THREE.Matrix4().compose(V(p.x, p.y, p.z), q, V(p.sx, p.sy, p.sz)), T = [];
    for (let i = 0; i < geoPos.length; i += 9) T.push([V(geoPos[i], geoPos[i + 1], geoPos[i + 2]).applyMatrix4(m), V(geoPos[i + 3], geoPos[i + 4], geoPos[i + 5]).applyMatrix4(m), V(geoPos[i + 6], geoPos[i + 7], geoPos[i + 8]).applyMatrix4(m)]);
    const C = V(p.x, p.y, p.z), ray = new THREE.Ray(), hit = new THREE.Vector3(); let R = 0; for (const t of T) for (const v of t) R = Math.max(R, v.distanceTo(C));
    return { kind: c.kind, x: p.x, z: p.z, top: Math.max(...T.flatMap((t) => t.map((v) => v.y))), mid: p.y, R, size: (p.sx + p.sz) / 2,
      sd(q) { const d0 = q.distanceTo(C); if (d0 > R + 1) return d0 - R; let best = Infinity; for (const t of T) { tri.set(t[0], t[1], t[2]); tri.closestPointToPoint(q, cp); best = Math.min(best, cp.distanceTo(q)); }
        if (d0 < 1e-6) return -best; ray.set(C, hit.subVectors(q, C).normalize()); let far = Infinity; for (const t of T) { const h = ray.intersectTriangle(t[0], t[1], t[2], false, cp); if (h) far = Math.min(far, h.distanceTo(C)); }
        return d0 < far ? -best : best; } }; }
  const cyl = (kind, x, z, r, y0, y1) => ({ kind, x, z, top: y1, mid: (y0 + y1) / 2, R: Math.max(r, (y1 - y0) / 2), size: r, sd(q) { const d = Math.hypot(q.x - x, q.z - z) - r, h = Math.max(y0 - q.y, q.y - y1); return d > 0 || h > 0 ? Math.hypot(Math.max(d, 0), Math.max(h, 0)) : Math.max(d, h); } });
  const capsule = (kind, a, b, r) => { const ab = new THREE.Vector3().subVectors(b, a), l2 = ab.lengthSq(); return { kind, x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, top: Math.max(a.y, b.y) + r, mid: (a.y + b.y) / 2, R: Math.sqrt(l2) / 2 + r, size: r,
    sd(q) { const t = clamp01(((q.x - a.x) * ab.x + (q.y - a.y) * ab.y + (q.z - a.z) * ab.z) / l2); return Math.hypot(q.x - a.x - ab.x * t, q.y - a.y - ab.y * t, q.z - a.z - ab.z * t) - r; } }; };
  const clamp01 = (v) => Math.max(0, Math.min(1, v));
  // the stones: lone (nothing else solid within 3 m of their reach), a few of each kind
  function stones(B) { const w = B.world, sol = w.solids.filter((c) => !c.off && !c.gone), out = [], pcs = w.pieces(), lone = (x, z, R) => sol.every((d) => { const dd = Math.hypot(d.x - x, d.z - z); return dd < 0.05 || dd > R + d.r + 1.2 || (d.thing && d.thing === sol.find((e) => Math.hypot(e.x - x, e.z - z) < 0.05)?.thing); });
    const rocks = pcs.filter((p) => p.name === 'rock').map((p) => [p, sol.find((c) => c.top === undefined && c.x === p.x && c.z === p.z)]).filter(([, c]) => c);
    const bySize = rocks.map(([p, c]) => ({ p, c: { ...c, kind: (p.sx + p.sz) / 2 > 3 ? 'boulder L' : (p.sx + p.sz) / 2 > 2 ? 'boulder M' : (p.sx + p.sz) / 2 > 1.3 ? 'boulder S' : 'rock' } })).filter(({ p }) => lone(p.x, p.z, (p.sx + p.sz) * 0.6));
    for (const k of ['boulder L', 'boulder M', 'boulder S', 'rock']) { const of = bySize.filter((r) => r.c.kind === k); for (const r of [of[0], of[Math.floor(of.length / 2)], of[of.length - 1]].filter((v, i, a) => v && a.indexOf(v) === i)) out.push(rockShape(r.p, r.c)); }
    const cols = sol.filter((c) => c.top !== undefined && /column-\d+$/.test(c.thing || '') && c.top - w.height(c.x, c.z) > 2.5 && lone(c.x, c.z, c.r)).slice(0, 3);
    for (const c of cols) out.push(cyl('column', c.x, c.z, c.r - 0.25, w.height(c.x, c.z) - 1, c.top - 0.2));
    const fallen = new Map(); for (const c of sol) if (/fallen-\d+$/.test(c.thing || '')) { if (!fallen.has(c.thing)) fallen.set(c.thing, []); fallen.get(c.thing).push(c); }
    for (const list of [...fallen.values()].filter((l) => l.length >= 3 && lone(l[1].x, l[1].z, 2.5)).slice(0, 3)) { const a = list[0], b = list[list.length - 1], len = Math.hypot(b.x - a.x, b.z - a.z) / 0.6, ux = (b.x - a.x) / (0.6 * len), uz = (b.z - a.z) / (0.6 * len);
      out.push(capsule('fallen', V(a.x - ux * 0.15 * len, a.y, a.z - uz * 0.15 * len), V(b.x + ux * 0.25 * len, b.y, b.z + uz * 0.25 * len), 0.525)); }
    const jars = (w.urns || []).filter((u) => !u.broken && lone(u.x, u.z, u.r)).slice(0, 3); for (const u of jars) out.push(cyl('jar', u.x, u.z, u.r, u.y - 0.5, u.col.top));
    return out; }
  const results = {}, worst = {}, note = (k, v, at) => { if (!worst[k] || v > worst[k].v) worst[k] = { v, at }; };
  for (const [wd, band] of [[130, 0], [4242, 0], [4242, 2]]) {
    const { B } = buildOf(wd, band, game), w = B.world, all = stones(B).filter((st) => band === 0 || st.kind === 'jar');
    for (const segs of segsList) for (const st of all) {
      const rig = new OarfishRig(); const fish = O.buildOarfish({ bones: segs, merge: false, clip: false }); rig.attach(fish.group);
      const rad = (k) => (k === 0 ? Sh.FISH.head : Sh.fishRadius(rig.cum[k] / rig.length));
      const measure = (tag) => { let head = Math.max(Sh.FISH.head - st.sd(rig.snout), Sh.FISH.head - st.sd(rig.pos), 0), body = 0, at = -1; for (let k = 1; k < rig.joints.length; k++) { const d = rad(k) - st.sd(rig.joints[k]); if (d > body) { body = d; at = k; } }
        const key = `${st.kind}|${segs}`; const r = results[key] || (results[key] = { head: 0, body: 0, headAt: '', bodyAt: '', jump: 0, jumpAt: '' });
        if (prev && fresh-- <= 0 && tag !== 'lead') { const hm = rig.pos.distanceTo(prev[0]); let jumped = false; for (let k = 1; k < rig.joints.length; k++) { const j = rig.joints[k].distanceTo(prev[k]) - Math.max(hm, rig.speed * DT); if (j > r.jump) { r.jump = j; r.jumpAt = `${tag} joint ${k}`; } if (j > 0.15) jumped = true; } if (jumped) r.over = (r.over || 0) + 1; r.frames = (r.frames || 0) + 1; }
        prev = rig.joints.map((v) => v.clone()); if (head > r.head) { r.head = head; r.headAt = tag; } if (body > r.body) { r.body = body; r.bodyAt = `${tag} joint ${at}`; } };
      let prev = null, fresh = 0; const reset0 = rig.reset.bind(rig); rig.reset = (...a) => { prev = null; fresh = 10; return reset0(...a); };
      const go = (secs, input, tag) => { for (let t = 0; t < secs; t += DT) { rig.update(DT, typeof input === 'function' ? input(t) : input, w); measure(tag); } };
      const toward = (yaw, more = {}) => ({ dir: V(Math.sin(yaw), 0, Math.cos(yaw)), amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, ...more });
      const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0 };
      const bed = w.height(st.x, st.z), H = st.top - bed;
      // from the sides: eight ways, at three heights (low, its middle, just under its top), swum straight at its middle and held there
      for (let i = 0; i < 8; i++) for (const hk of [0.15, 0.5, 0.92]) { const a = (i / 8) * Math.PI * 2, d = st.R + 4, y = Math.max(bed + 0.9, bed + H * hk);
        rig.reset(V(st.x + Math.sin(a) * d, y, st.z + Math.cos(a) * d), a + Math.PI); go(0.4, toward(a + Math.PI), 'lead');
        go(3, (t) => toward(Math.atan2(st.x - rig.pos.x, st.z - rig.pos.z)), `side ${i} at ${hk}`); }
      // from above: down onto it, slowly forward, then let be on it (the body settles by its own relax)
      for (let i = 0; i < 4; i++) { const a = (i / 4) * Math.PI * 2 + 0.3, d = st.R * 0.8 + 1;
        rig.reset(V(st.x + Math.sin(a) * d, st.top + 3, st.z + Math.cos(a) * d), a + Math.PI);
        go(2.5, (t) => ({ ...toward(Math.atan2(st.x - rig.pos.x, st.z - rig.pos.z)), amount: 0, gentle: true, vertical: -1 }), `above ${i}`);
        go(4, none, `rest ${i}`); }
      // laid along it and over it at a slow swim, then coiled round it at its middle height
      for (const dir of [1, -1]) { rig.reset(V(st.x - st.R - 3, st.top + 0.3, st.z), Math.PI / 2); go(4, (t) => ({ ...toward(Math.PI / 2 + dir * 0.3 * Math.sin(t)), amount: 0.2, vertical: -0.3 }), `over ${dir}`);
        rig.reset(V(st.x + st.R + 0.6, Math.max(bed + 0.9, st.mid), st.z), 0); go(6, { ...none, coil: dir }, `coil ${dir}`); go(3, none, `coiled rest ${dir}`); }
    }
    w.dispose(); if (!quiet) console.log(`   world ${wd} band ${band + 1}: ${all.length} stones (${[...new Set(all.map((s) => s.kind))].join(', ')})`);
  }
  return results;
}
async function sinkBoth() {
  const after = await sink(game), base = ref ? null : await sink(await load({ ref: '1e09298' }), true); // (against the commit this job began from)
  console.log(`  (head and body: the deepest sink; jump: the worst one-frame move of a joint beyond the head's, and the frames with one over 0.15 m, of all measured)`);
  for (const [k, r] of Object.entries(after).sort()) { const b = base && base[k];
    console.log(`  ${k.replace('|', ' at ').padEnd(16)} head ${r.head.toFixed(2)}${b ? ` (was ${b.head.toFixed(2)})` : ''} m; body ${r.body.toFixed(2)}${b ? ` (was ${b.body.toFixed(2)})` : ''} m (${r.bodyAt || '-'}); jump ${r.jump.toFixed(2)}${b ? ` (was ${b.jump.toFixed(2)})` : ''} m, ${r.over || 0}${b ? ` (was ${b.over || 0})` : ''} of ${r.frames} frames over 0.15`); }
  if (base) for (const [k, r] of Object.entries(after)) if (/boulder|rock/.test(k)) { const b = base[k], name = k.replace('|', ' at ') + ' segments';
    (Math.max(r.head, r.body) <= LIMIT_SINK ? ok : fail)(`${name}: deepest sink into the drawn rock ${Math.max(r.head, r.body).toFixed(3)} m, under ${LIMIT_SINK} (was ${Math.max(b.head, b.body).toFixed(2)})`);
    ((r.over || 0) <= (b.over || 0) * 1.25 + 5 && r.jump <= Math.max(0.15, b.jump * 1.2) ? ok : fail)(`${name}: no new jitter: ${r.over || 0} frames with a joint jump over 0.15 m (was ${b.over || 0}), worst ${r.jump.toFixed(2)} m (was ${b.jump.toFixed(2)}; the scripts hold the head against the stone)`); }
  if (jsonOut) fs.writeFileSync(jsonOut.replace(/\.json$/, '-sink.json'), JSON.stringify({ after, base }, null, 1));
}

// ---------------------------------------------------------------- what the collision costs a frame
// The rig swum for 40 s at 26 segments on band 1 of world 4242 (world 130 too), weaving through the reef stones (from one to the next, as near as the
// head is let), timing every call the rig makes to the world's pushOut and bend (the page's arena adds the keeper's, the same before and after)
async function cost() {
  const one = async (gm) => { const O = await gm.mod('oarfish.js'), { OarfishRig } = await gm.mod('rig.js'), out = {};
    for (const wd of [4242, 130]) { const { B } = buildOf(wd, 0, gm), w = B.world, rig = new OarfishRig(), fish = O.buildOarfish({ bones: 26, merge: false, clip: false }); rig.attach(fish.group);
      let t = 0n, calls = 0; const po = w.pushOut.bind(w), be = w.bend?.bind(w), wrapT = (f) => (...a) => { const t0 = process.hrtime.bigint(); const r = f(...a); t += process.hrtime.bigint() - t0; calls++; return r; };
      const arena = Object.create(w, { pushOut: { value: wrapT(po) }, bend: { value: be ? wrapT(be) : wrapT(() => {}) } }); // (an older world has no bend: the page's arena called the keeper's, here nothing)
      const reefs = w.solids.filter((c) => c.top === undefined && c.r > 2).slice(0, 40); let k = 0, at = reefs[0];
      rig.reset(new THREE.Vector3(at.x + 8, w.height(at.x + 8, at.z) + 1.5, at.z), 0); let frames = 0;
      for (let s = 0; s < 40; s += DT) { if (Math.hypot(rig.pos.x - at.x, rig.pos.z - at.z) < at.r + 1.5) at = reefs[++k % reefs.length];
        const yaw = Math.atan2(at.x - rig.pos.x, at.z - rig.pos.z); rig.update(DT, { dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), amount: 1, vertical: -0.3, sprint: false, gentle: false, coil: 0 }, arena); frames++; }
      out[wd] = { us: Number(t / 1000n) / frames, calls: calls / frames }; w.dispose(); }
    return out; };
  const after = await one(here), before = await one(await load({ ref: '1e09298' }));
  console.log(`\n== the collision's time a frame (Node, this machine; 40 s of weaving through the reef stones, 26 segments, band 1)`);
  for (const wd of [4242, 130]) console.log(`  world ${wd}: ${after[wd].us.toFixed(1)} us a frame in ${after[wd].calls.toFixed(0)} calls (was ${before[wd].us.toFixed(1)} us in ${before[wd].calls.toFixed(0)})`);
}

// ---------------------------------------------------------------- the layout to the bit
// digest.mjs --split with the rule on and off (OARFISH_DRESS=all: the dressing as before it): every layout part the same, band by band
async function layout() {
  const { execFileSync } = await import('node:child_process'), seeds = take('--seeds') || '1,7,130,4242', LAY = ['frame', 'bed', 'instances', 'pieces', 'solids', 'sites', 'swarms', 'things', 'shells', 'hunters', 'keeper', 'chance'];
  const run = (dress, extra) => execFileSync('node', [path.join(ROOT, 'tools/digest.mjs'), '--split', '--parts', ...extra], { env: { ...process.env, OARFISH_DRESS: dress }, maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString().split('\n').filter((l) => l.startsWith('   ')).map((l) => Object.fromEntries(l.trim().split(/\s+/).reduce((a, v, i, all) => (i % 2 ? a : [...a, [v, all[i + 1]]]), [])));
  console.log(`\n== the layout with the rule on and off (digest.mjs --split; seeds ${seeds} and the frozen world, five bands)`);
  for (const extra of [[seeds, '0,1,2,3,4'], ['--frozen', path.join(ROOT, 'world/frozen.js'), '0', '0,1,2,3,4']]) {
    const on = run('on', extra), off = run('all', extra), diff = []; on.forEach((o, i) => { for (const k of LAY) if (o[k] !== off[i]?.[k]) diff.push(`#${i} ${k}`); });
    (on.length && on.length === off.length && !diff.length ? ok : fail)(`${extra[0] === '--frozen' ? 'world 130 (frozen)' : `seeds ${seeds}`}: ${on.length} bands, every layout part the same (${diff.slice(0, 4).join(', ') || 'none differ'}); the dressing's parts differ in ${on.filter((o, i) => o.dress !== off[i]?.dress).length}`); }
}

if (!what.length || what.includes('dressing')) await dressing();
if (!what.length || what.includes('layout')) await layout();
if (what.includes('cost')) await cost();
if (!what.length || what.includes('sink')) await sinkBoth();
if (bad.length) { console.log(`\n${bad.length} FAIL`); process.exit(1); }
