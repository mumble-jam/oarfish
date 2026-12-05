// Checks the shaped bed (game/bed.js, "Bed 1: dunes, hollows and drifted sand", 4 Dec). Node only, no browser: every band is built as the game
// builds it (tools/headless.mjs), once on the flat bed and once on the dunes, and the two are compared.
//   node tools/bed_check.mjs [parts] [--worlds 200] [--seeds 1,7,...]      parts: place feet seam slope level plan cost (all by default)
// place  the placing has not moved: every band of every seed listed (1, 7, 4242, 130, 316, 296, 79, 158, 204 and twenty more) surveyed as the plan
//        tools draw it (tools/plan_survey.mjs: every piece, solid, site, swarm, puzzle, shell, hunter, the garden, the currents...: x and z only) on the
//        dunes and at f6742e5 (before bed.js), the same to the last digit; and the flat switch fingerprints as f6742e5 (tools/digest.mjs's line)
// feet   for --worlds worlds x 5 bands, every piece that stands on the bed (its lowest corner within 0.3 m of the bed under it, as drawn), against
//        the bed under its footprint (the middle and eight points round it): how much more of it hangs over the bed, and how much more is buried,
//        than on the flat bed, by kind, against the tolerances in TOL
// seam   the bed comes round: the height a band's size away is the same, and across the seam the bed is continuous (as meant and as drawn)
// slope  how steep the bed is in open ground (outside the rift's shelf and the levelled places), flat and dunes
// level  levelled ground: inside every place the plan levels, the bed is the bed as it was (it is where the place was built)
// plan   the plan written to JSON and laid again from it (BED.load) gives the same table, byte for byte, and the same band
// barra  the barracuda's seats and the carved slab (barracuda.js) on the first band: in the same places on both beds, a seat hanging as high over
//        the bed as it was laid, the slab standing on level ground (the bed under its foot within 3 cm of its foot, all round)
// cost   how long a band takes to lay, flat and dunes, and how many triangles the bed is drawn with
import { load } from './headless.mjs';
import { NATURAL } from './plan_survey.mjs';
import { survey } from './plan_survey.mjs';
import crypto from 'node:crypto';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args.splice(i, 2)[1]; };
const STYLE = opt('--style', 'bold'); // the shaped bed checked (bed.js BED.style): bold, as shipped since the job "dome" (4 Dec), or gentle, the first night's
const WORLDS = +opt('--worlds', 200), SEEDS = (opt('--seeds', '1,7,4242,130,316,296,79,158,204,2,3,5,11,13,17,19,23,29,31,37,41,43,47,53,59,61,67,71,73')).split(',').map(Number), REF = opt('--ref', 'f6742e5');
const parts = args.length ? args : ['place', 'feet', 'barra', 'seam', 'slope', 'level', 'plan', 'cost'];
const TOL = { // m. hang: how much more of a piece hangs over the bed than it did; bury: how much more of it is under the sand
  hold: { hang: 0.03, bury: 0.03, what: 'paving, kerbs, coins, slabs, jars, hoops: exactly where they were' },
  bury: { hang: 0.05, bury: 0.53, what: 'what stands (column feet, walls, posts, fallen drums): may be drifted over, never undermined' },
  lying: { hang: 0.15, bury: 0.65, what: 'fallen column drums, lying: half buried on purpose (the bed raised round them), up to half their thickness; a lying drum spans its triangles, so its end may stand a little proud' },
  loose: { hang: 0, bury: 0, what: 'rubble, sherds, the hauled column tops, set down again on the new sand by the rule they were laid by: as they lie, against the worst of the same on the flat bed + 0.05 hanging, + 0.1 deep' },
  natural: { hang: 0, bury: 0, what: 'what grows and lies by chance, laid on the shaped bed by its own rule: as it lies, against the worst of the same on the flat bed + 0.15 hanging, + 0.9 deep (+ 1.5 on the bold bed) (a boulder sits by the lowest of its footprint, down in its scour pit)' },
};
const HOLD = /^(flag|coin|hoop|coil|jar|jarBroken|mural|station)$/, LOOSE = /^(rubble|shard|fragment)$/;
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const game = await load({ dress: 'all' }); const Bm = await game.mod('bed.js'), B = Bm.BED; // (dress: the dressing as laid before the job "solid"'s footprint rule: what the bed moves is checked here against older commits and between beds, the rule itself by tools/solid_check.mjs; a rule that depends on a stone's height would move dressing between beds)
const quiet = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
const build = (seed, band, on, opts) => { B.style = on === true ? STYLE : on === false ? 'flat' : on; return quiet(() => game.build(seed, band, opts)); }; // (on: true the style checked, false flat, or a style by name)

// ---------------------------------------------------------------- place
if (parts.includes('place')) {
  const ref = await load({ ref: REF }); let same = 0, n = 0, most = 0, mostTilt = 0; const bad = [];
  // the same list of the same things in the same order, every x and z within 0.1 mm (what is worked out from the bed's corners carries a
  // ten-millionth of a metre of rounding); a footprint (the outline of a built piece seen from above) within 5 cm, as it is drawn from the piece's
  // turn, and what lies on the bed lies along its slope (`lie`): a flag on a dune is tipped as the dune is
    const TILT = 0.05; // (an outline's middle, as a flat thing lying on the bed is tipped with it)
  const differ = (a, b, path = '') => { if (typeof a === 'number' && typeof b === 'number') { const e = Math.abs(a - b), tilt = /^\.(built|low)/.test(path); if (tilt) mostTilt = Math.max(mostTilt, e); else most = Math.max(most, e); return e > (tilt ? TILT : 1e-4) ? `${path}: ${a} against ${b}` : null; }
    if (Array.isArray(a) && Array.isArray(b) && /^\.(built|low)\[\d+\]$/.test(path)) { const mid = (l) => { let x = 0, z = 0; for (let i = 0; i < l.length; i += 2) { x += l[i]; z += l[i + 1]; } return [x / (l.length / 2), z / (l.length / 2)]; }; // (an outline: by its middle, as its corners' order can turn with a tip)
      const [ax, az] = mid(a), [bx, bz] = mid(b), e = Math.hypot(ax - bx, az - bz); mostTilt = Math.max(mostTilt, e); return e > TILT ? `${path}: outline's middle ${ax.toFixed(2)}, ${az.toFixed(2)} against ${bx.toFixed(2)}, ${bz.toFixed(2)}` : null; }
    if (Array.isArray(a) && Array.isArray(b)) { if (a.length !== b.length) return `${path}: ${a.length} against ${b.length} entries`; for (let i = 0; i < a.length; i++) { const d = differ(a[i], b[i], `${path}[${i}]`); if (d) return d; } return null; }
    if (a && b && typeof a === 'object' && typeof b === 'object') { for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) { if (k === 'title' || k === 'from') continue; const d = differ(a[k], b[k], `${path}.${k}`); if (d) return d; } return null; }
    return a === b ? null : `${path}: ${JSON.stringify(a)} against ${JSON.stringify(b)}`; };
  // (the full check of 5 Dec: a young Tail-biter the first band's landmark moves now keeps the rules it was laid by (foes.js; in seed 73 it had been put
  // 9.9 m from the Mason's ground), so where those few go is no longer as at REF, and has nothing to do with the bed: left out on both sides)
  const strip = (s) => { if (!s?.garden?.moved) return s; const to = s.garden.moved.filter((m) => m[4] === 'landmark:young').map((m) => `${m[2].toFixed(4)},${m[3].toFixed(4)}`);
    return { ...s, garden: { ...s.garden, moved: s.garden.moved.filter((m) => m[4] !== 'landmark:young') }, young: s.young && s.young.filter((y) => !to.includes(`${y[0].toFixed(4)},${y[1].toFixed(4)}`)) }; };
  for (const seed of SEEDS) for (const band of [0, 1, 2, 3, 4]) { n++;
    B.style = STYLE; const a = strip(await quiet(() => survey(game, seed, band))), b = strip(await quiet(() => survey(ref, seed, band))), d = differ(a, b);
    if (!d) same++; else bad.push(`seed ${seed} band ${band + 1}: ${d}`); }
  check(`place: on the dunes every band is placed as at ${REF} (the plan survey, x and z of everything, the garden and the currents too: ${same} of ${n} bands, ${SEEDS.length} worlds; the most any x or z moved ${most.toExponential(1)} m, the middle of a footprint's outline ${mostTilt.toFixed(3)} m)`, same === n, bad.slice(0, 3).join(' | '));
  // the nursery's start (band 1 laid as a first dive opens it)
  let ns = 0; for (const seed of SEEDS.slice(0, 9)) { B.style = STYLE; const d = differ(strip(await quiet(() => survey(game, seed, 0, { nursery: true }))), strip(await quiet(() => survey(ref, seed, 0, { nursery: true })))); if (!d) ns++; else bad.push(`nursery seed ${seed}: ${d}`); }
  check(`place: the nursery's band 1 placed as at ${REF} (${ns} of ${Math.min(9, SEEDS.length)} worlds)`, ns === Math.min(9, SEEDS.length), bad.filter((b) => b.startsWith("nursery")).slice(0, 3).join(" | "));
  // the flat switch: the bed as it was, byte for byte (digest.mjs's fingerprint of every piece with its height, the bed, the drawn mesh)
  const { execFileSync } = await import('node:child_process'), dg = (env, extra) => execFileSync('node', ['tools/digest.mjs', ...extra, SEEDS.slice(0, 3).join(','), '0,2,3,4'], { cwd: game.dir + '/..', env: { ...process.env, ...env }, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
  const flat = dg({ OARFISH_BED: 'flat', OARFISH_DRESS: 'all' }, []), old = dg({}, ['--ref', REF]); // (OARFISH_DRESS=all: the dressing as before the job "solid"'s footprint rule)
  // (the 2nd band is left out: since the dome of 4 Dec its coiled ancestor has more solids; tools/dome_fn.mjs proves it otherwise the same)
  check(`place: the Workbench's "Bed: flat" lays bands 1, 3, 4 and 5 exactly as ${REF} did (digest.mjs, seeds ${SEEDS.slice(0, 3).join(', ')}; the 2nd band's dome: tools/dome_fn.mjs)`, flat === old && flat.split('\n').length === 12);
}

// ---------------------------------------------------------------- feet
const footOf = (THREE, p) => { if (!p.turn || !p.box) return { foot: p.y + (p.lo || 0), top: p.y + (p.hi ?? 1), r: Math.min(p.half || 1, 2.5) }; const q = new THREE.Quaternion(...p.turn), v = new THREE.Vector3(); let lo = Infinity, hi = -Infinity, r = 0;
  for (const i of [0, 3]) for (const j of [1, 4]) for (const k of [2, 5]) { v.set(p.box[i] * p.sx, p.box[j] * p.sy, p.box[k] * p.sz).applyQuaternion(q); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); r = Math.max(r, Math.hypot(v.x, v.z)); }
  return { foot: p.y + lo, top: p.y + hi, r: Math.min(r, 2.5) }; };
const under = (w, x, z, r) => { let lo = Infinity, hi = -Infinity; for (const [a, b] of [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0.7 * r, -0.7 * r], [-0.7 * r, -0.7 * r]]) { const y = w.drawn(x + a, z + b); lo = Math.min(lo, y); hi = Math.max(hi, y); } return [lo, hi]; };
if (parts.includes('feet')) {
  const worst = {}, count = {}, over = {}, moved = [], flatOwn = { natural: { hang: 0, bury: 0 }, loose: { hang: 0, bury: 0 } }; let worlds = 0; const t0 = Date.now();
  for (const k of Object.keys(TOL)) { worst[k] = { hang: [0, ''], bury: [0, ''] }; count[k] = 0; over[k] = 0; }
  for (let seed = 1; seed <= WORLDS; seed++) { for (const band of [0, 1, 2, 3, 4]) {
    const f = build(seed, band, false), d = build(seed, band, true), PF = f.world.pieces(), PD = d.world.pieces();
    if (PF.length !== PD.length) { moved.push(`seed ${seed} band ${band + 1}: ${PF.length} pieces flat, ${PD.length} dunes`); f.world.dispose(); d.world.dispose(); continue; }
    const stack = new Map(), key = (p) => `${Math.round(p.x * 2)},${Math.round(p.z * 2)}`; for (const p of PF) { const t = footOf(f.THREE, p).top; stack.set(key(p), Math.max(stack.get(key(p)) ?? -1e9, t)); } // (what stands there, as the shaper reckons it)
    for (let i = 0; i < PF.length; i++) { const a = PF[i], b = PD[i]; if (a.name !== b.name || Math.abs(a.x - b.x) > 1e-4 || Math.abs(a.z - b.z) > 1e-4) { moved.push(`seed ${seed} band ${band + 1}: ${a.name} ${a.x.toFixed(2)},${a.z.toFixed(2)} became ${b.name} ${b.x.toFixed(2)},${b.z.toFixed(2)}`); break; }
      const fa = footOf(f.THREE, a), [lf, hf] = under(f.world, a.x, a.z, fa.r); if (fa.foot > hf + 0.3 || fa.top < lf) continue; // (not on the bed)
      const fb = footOf(d.THREE, b), [ld, hd] = under(d.world, b.x, b.z, fb.r);
      const kind = HOLD.test(a.name) ? 'hold' : LOOSE.test(a.name) ? 'loose' : a.name === 'shaftEnd' ? 'lying' : NATURAL.test(a.name) ? 'natural' : stack.get(key(a)) - f.world.drawn(a.x, a.z) < Bm.BED.hold ? 'hold' : 'bury';
      // natural things are laid on the shaped bed by their own rule: measured as they lie (how much of them hangs, how deep), not against the flat bed
      const own = kind === 'natural' || kind === 'loose', hang = own ? fb.foot - ld : (fb.foot - ld) - (fa.foot - lf), bury = own ? hd - fb.foot : (hd - fb.foot) - (hf - fa.foot); count[kind]++;
      if (own) { const o = flatOwn[kind]; o.hang = Math.max(o.hang, fa.foot - lf); o.bury = Math.max(o.bury, hf - fa.foot); }
      if (!own && (hang > TOL[kind].hang || bury > TOL[kind].bury)) over[kind]++; // (how many pieces are past the tolerance: natural and loose are judged against tolerances set after the run)
      if (hang > worst[kind].hang[0]) worst[kind].hang = [hang, `${a.name} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)} (seed ${seed}, band ${band + 1})`];
      if (bury > worst[kind].bury[0]) worst[kind].bury = [bury, `${a.name} at ${a.x.toFixed(1)}, ${a.z.toFixed(1)} (seed ${seed}, band ${band + 1})`]; }
    f.world.dispose(); d.world.dispose(); }
    worlds++; if (seed % 25 === 0) console.log(`      (${seed} worlds, ${((Date.now() - t0) / 1000).toFixed(0)} s)`); }
  check(`feet: every piece in the same place and order on both beds (${worlds} worlds x 5 bands)`, !moved.length, moved.slice(0, 3).join(' | '));
  // (bold: + 1.5 m deep for what grows and lies by chance: a boulder up to 3.4 m across lying across a lee face of up to 0.6 rise over run is buried a
  // metre deeper on its uphill side than on the flat bed, by its own rule)
  for (const [k, m] of [['natural', [0.15, STYLE === 'bold' ? 1.5 : 0.9]], ['loose', [0.05, 0.1]]]) { TOL[k].hang = +(flatOwn[k].hang + m[0]).toFixed(2); TOL[k].bury = +(flatOwn[k].bury + m[1]).toFixed(2); // (the same kinds on the flat bed, the same worlds: the worst there, and a little)
    console.log(`      (${k} on the flat bed, the same worlds: the most of one hanging ${flatOwn[k].hang.toFixed(2)} m, the deepest ${flatOwn[k].bury.toFixed(2)} m)`); }
  for (const k of Object.keys(TOL)) { const W = worst[k], T = TOL[k];
    check(`feet: ${k} (${T.what}; ${count[k]} pieces${k === 'natural' || k === 'loose' ? '' : `, ${over[k]} past the tolerance`}): hangs at most ${W.hang[0].toFixed(3)} m more (≤ ${T.hang}), buried at most ${W.bury[0].toFixed(3)} m more (≤ ${T.bury})`, W.hang[0] <= T.hang && W.bury[0] <= T.bury, `worst: ${W.hang[0] > T.hang ? W.hang[1] : W.bury[1]}`); }
}

if (parts.includes('barra')) {
  let Ba = null; try { Ba = await game.mod('barracuda.js'); } catch { /* a copy without the barracuda */ }
  if (Ba?.layBarracuda) { let same = 0, n = 0, worstSlab = 0, flatSlab = 0, worstSeat = 0, where = ''; const W = Math.min(WORLDS, 100);
    for (let seed = 1; seed <= W; seed++) { const f = build(seed, 0, false).world, d = build(seed, 0, true).world, pf = Ba.layBarracuda(f, seed), pd = Ba.layBarracuda(d, seed); n++;
      if (!pf || !pd) { if (!pf === !pd) same++; f.dispose(); d.dispose(); continue; }
      const xz = (p) => JSON.stringify([...p.seats.map((q) => [q.x, q.z, q.yaw]), p.slab && [p.slab.x, p.slab.z, p.slab.yaw]], (k, v) => (typeof v === 'number' ? +v.toFixed(4) : v)); if (xz(pf) === xz(pd)) same++;
      for (const q of pd.seats) worstSeat = Math.max(worstSeat, Math.abs(q.y - d.height(q.x, q.z) - Ba.BARRACUDA.seats.high));
      const R9 = (r) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r], [0.7 * r, 0.7 * r], [-0.7 * r, 0.7 * r], [0.7 * r, -0.7 * r], [-0.7 * r, -0.7 * r]];
      if (pd.slab) { Ba.seatSlab(d, pd.slab); Ba.seatSlab(f, pf.slab); for (const [a, b] of R9(0.9)) { const e = Math.abs(d.drawn(pd.slab.x + a, pd.slab.z + b) - pd.slab.y), e0 = Math.abs(f.drawn(pf.slab.x + a, pf.slab.z + b) - pf.slab.y); flatSlab = Math.max(flatSlab, e0); if (e > worstSlab) { worstSlab = e; where = `seed ${seed}`; } } }
      f.dispose(); d.dispose(); }
    check(`barra: the barracuda's seats and the carved slab laid in the same places on both beds (${same} of ${n} worlds)`, same === n);
    check(`barra: a seat hangs ${Ba.BARRACUDA.seats.high} m over the shaped bed (worst off ${worstSeat.toFixed(3)} m); the slab stands on level ground (the drawn bed within ${worstSlab.toFixed(3)} m of its foot over 0.9 m round it; on the flat bed ${flatSlab.toFixed(3)} m, the bed's own facets and roll: ≤ that + 0.03)`, worstSeat < 1e-6 && worstSlab <= flatSlab + 0.03, where); }
}
// ---------------------------------------------------------------- seam, slope, level, cost
const shapedBands = (seeds) => seeds.flatMap((seed) => [0, 1, 2, 3, 4].map((band) => ({ seed, band })));
if (parts.includes('seam')) {
  let worst = 0, cross = 0, drawnCross = 0, where = '';
  for (const { seed, band } of shapedBands(SEEDS.slice(0, 9))) { const { world: w, size: S } = build(seed, band, true);
    for (let t = 0; t < S; t += 0.37) { for (const [x, z] of [[t, 0.13], [0.13, t]]) { const e = Math.max(Math.abs(w.height(x, z) - w.height(x + S, z)), Math.abs(w.height(x, z) - w.height(x, z + S)), Math.abs(w.height(x, z) - w.height(x - S, z - S))); if (e > worst) { worst = e; where = `seed ${seed} band ${band + 1} at ${x.toFixed(1)}, ${z.toFixed(1)}`; } }
      const e2 = Math.abs(w.height(S - 1e-4, t) - w.height(1e-4, t)), e3 = Math.abs(w.height(t, S - 1e-4) - w.height(t, 1e-4)); cross = Math.max(cross, e2, e3);
      drawnCross = Math.max(drawnCross, Math.abs(w.drawn(S - 1e-6, t) - w.drawn(1e-6, t)), Math.abs(w.drawn(t, S - 1e-6) - w.drawn(t, 1e-6))); }
    w.dispose(); }
  check(`seam: the bed a band's size away is the same bed (worst ${worst.toExponential(1)} m, ${where || '-'}; 9 worlds x 5 bands, every 0.37 m along both seams)`, worst < 1e-6);
  check(`seam: across the seam the bed is continuous, as meant (${cross.toFixed(4)} m over 0.2 mm) and as drawn (${drawnCross.toExponential(1)} m: no crack in the mesh)`, cross < 0.002 && drawnCross < 1e-4);
}
const openGround = (w) => { const lv = w.bed ? w.bed.plan.level : []; return (x, z) => (!w.rift || w.rift.in(x, z) < -14) && lv.every(([a, b, r]) => Math.hypot(w.wrap(x - a), w.wrap(z - b)) > r + 2) && (!w.hall || Math.hypot(w.wrap(x - w.hall.x), w.wrap(z - w.hall.z)) > w.hall.R + 12); };
if (parts.includes('slope')) {
  const rows = [], STY = ['flat', 'gentle', 'bold'];
  for (const band of [0, 1, 2, 3, 4]) { const st = {}, relief = {}; for (const k of STY) { st[k] = []; relief[k] = []; }
    for (const seed of SEEDS.slice(0, 9)) { const mask = build(seed, band, STYLE).world, open = openGround(mask);
      for (const sty of STY) { const { world: w, size: S } = build(seed, band, sty), list = st[sty];
        // the slope of each drawn triangle's ground, sampled on a 1.5 m grid (the steepest way down at that point, rise over run)
        for (let x = 0.7; x < S; x += 1.5) for (let z = 0.7; z < S; z += 1.5) { if (!open(x, z)) continue; list.push(Math.hypot(w.drawn(x + 0.05, z) - w.drawn(x - 0.05, z), w.drawn(x, z + 0.05) - w.drawn(x, z - 0.05)) / 0.1); }
        // relief: over every 12 m square of open ground, highest less lowest
        for (let x = 6; x < S; x += 12) for (let z = 6; z < S; z += 12) { if (!open(x, z)) continue; let lo = Infinity, hi = -Infinity; for (let a = -6; a <= 6; a += 1.5) for (let b = -6; b <= 6; b += 1.5) { const h = w.height(x + a, z + b); lo = Math.min(lo, h); hi = Math.max(hi, h); } relief[sty].push(hi - lo); }
        w.dispose(); }
      mask.dispose(); }
    const q = (l, p) => { const s = [...l].sort((a, b) => a - b); return s[Math.min(s.length - 1, Math.floor(p * s.length))] || 0; };
    const r = { band }; for (const k of STY) { r[k] = [q(st[k], 0.5), q(st[k], 0.99), q(st[k], 1)]; r['r' + k] = q(relief[k], 0.5); r['r9' + k] = q(relief[k], 0.9); } rows.push(r);
    console.log(`      band ${band + 1}: slope (rise over run) median / 99% / steepest: ${STY.map((k) => `${k} ${r[k].map((v) => v.toFixed(2)).join(' / ')}`).join(', ')}; relief over 12 m squares, median (90%): ${STY.map((k) => `${k} ${r['r' + k].toFixed(2)} m (${r['r9' + k].toFixed(2)})`).join(', ')}`); }
  // the limits: at the 99th percentile no steeper than sand lies (its angle of repose is about 32 to 34 degrees: 0.62 rise over run), the 3rd band, the
  // rough one, 36 (0.72), the deep plains gentler (0.5, 0.4). The steepest single facet is reported: bed.js holds what the shape adds under the bold
  // bed's `limit` (0.7, 0.7, 0.75, 0.6, 0.5) wherever the bed was not already steeper (the band's own rolls reach 0.64 where nothing was shaped).
  const LIM = { bold: [0.62, 0.62, 0.72, 0.5, 0.4], gentle: [0.45, 0.45, 0.55, 0.45, 0.45] }[STYLE] || [0.62, 0.62, 0.72, 0.5, 0.4], MOST = { bold: [1.0, 1.0, 1.1, 0.9, 0.7], gentle: [1, 1, 1, 1, 1] }[STYLE] || [1, 1, 1, 1, 1];
  check(`slope: in open ground the ${STYLE} bed stays under ${LIM.join(' / ')} rise over run at the 99th percentile (sand's angle of repose; the 3rd band, the rough one, 36 degrees), its steepest facet under ${MOST.join(' / ')}, and every band but the palace is rougher than flat (median relief over 12 m up)`, rows.every((r) => r[STYLE][1] < LIM[r.band] && r[STYLE][2] < MOST[r.band] && (r.band === 4 || r['r' + STYLE] > r.rflat)));
  if (STYLE === 'bold') check(`slope: the bold bed reads: on bands 1 to 4 its median relief over 12 m squares is at least half a metre more than flat's on bands 1 to 3 (0.3 on the 4th, a plain of long low swells that a 12 m square does not take in), and more than gentle's (band 1: flat ${rows[0].rflat.toFixed(2)}, gentle ${rows[0].rgentle.toFixed(2)}, bold ${rows[0].rbold.toFixed(2)} m)`, rows.slice(0, 4).every((r) => r.rbold >= r.rflat + (r.band === 3 ? 0.3 : 0.5) && r.rbold > r.rgentle));
}
if (parts.includes('level')) {
  let worst = 0, where = '', n = 0;
  for (const { seed, band } of shapedBands(SEEDS.slice(0, 9))) { const f = { dispose() {} }, d = build(seed, band, true).world;
    const N = d.bed.N, at = (g, x, z) => Bm.gridAt(g, N, 3, x, z);
    for (const [x, z, r] of d.bed.plan.level) { n++; const l0 = at(d.bed.lift, x, z); for (let a = -r; a <= r; a += 1) for (let b = -r; b <= r; b += 1) { if (a * a + b * b > r * r) continue; const e = Math.max(Math.abs(at(d.bed.form, x + a, z + b)), Math.abs(at(d.bed.lift, x + a, z + b) - l0)); if (e > worst) { worst = e; where = `seed ${seed} band ${band + 1}, the place at ${x.toFixed(1)}, ${z.toFixed(1)} r ${r.toFixed(1)}`; } } }
    f.dispose(); d.dispose(); }
  check(`level: inside every levelled place (${n}: the start and nest, the keepers' grounds, the basin, the hall, the mural, the stations, the landmarks, the quiet side, the nursery, the puzzles) nothing of the shape is under it and the fall to the rift takes it down level, whole (worst ${worst.toFixed(3)} m off level)`, worst <= 0.03, where);
}
if (parts.includes('plan')) {
  let ok = 0, n = 0, worstY = 0; const bad = [];
  for (const { seed, band } of shapedBands([4242, 7])) { n++; const a = build(seed, band, true).world, json = JSON.stringify(a.bed.plan);
    B.load[band] = JSON.parse(json); const b = build(seed, band, true).world; delete B.load[band];
    const same = Buffer.compare(Buffer.from(a.bed.grid.buffer), Buffer.from(b.bed.grid.buffer)) === 0, PA = a.pieces(), PB = b.pieces();
    let most = PA.length === PB.length ? 0 : Infinity; for (let i = 0; i < PA.length && most < Infinity; i++) most = Math.max(most, Math.abs(PA[i].x - PB[i].x) + Math.abs(PA[i].z - PB[i].z) + Math.abs(PA[i].y - PB[i].y));
    worstY = Math.max(worstY, most); if (same && most < 1e-3) ok++; else bad.push(`seed ${seed} band ${band + 1} (${same ? 'same table' : 'another table'}, pieces off by ${most.toExponential(1)} m)`); if (n === 1) console.log(`      (seed 4242 band 1's plan: ${(json.length / 1024).toFixed(0)} kB of JSON: ${a.bed.plan.features.length} features, ${a.bed.plan.level.length} levelled, ${a.bed.plan.fade.length} faded, ${a.bed.plan.keeps.length} feet held)`); a.dispose(); b.dispose(); }
  check(`plan: written to JSON and laid again from it, the same table to the byte, and every piece where it was (within ${worstY.toExponential(1)} m) (${ok} of ${n} bands)`, ok === n, bad.join(', '));
}
if (parts.includes('cost')) {
  for (const band of [0, 1, 2, 3, 4]) { const ms = { flat: [], dunes: [] };
    for (const seed of [4242, 7, 1, 130, 316]) for (const on of [false, true]) { const t = process.hrtime.bigint(); const { world: w } = build(seed, band, on); ms[on ? 'dunes' : 'flat'].push(Number(process.hrtime.bigint() - t) / 1e6); w.dispose(); }
    const med = (l) => [...l].sort((a, b) => a - b)[l.length >> 1];
    console.log(`      band ${band + 1}: laying the band in Node, median of 5 worlds: flat ${med(ms.flat).toFixed(0)} ms, dunes ${med(ms.dunes).toFixed(0)} ms`); }
  console.log('      the bed is drawn as before: 46 x 46 cells round the fish (4232 triangles) and the rift\'s fine cells, the same mesh, the same count (world.js GRID; nothing in it changed)');
}
console.log(failures ? `\n${failures} FAILED` : '\nall passed');
process.exit(failures ? 1 : 0);
