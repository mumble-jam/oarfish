// The first band's barracuda (game/barracuda.js), measured in Node with no browser (tools/headless.mjs).
//   node tools/barracuda_fn.mjs layout [worlds]                 where the seats and the slab are, and how far from what they keep clear of
//   node tools/barracuda_fn.mjs rates [worlds] [--secs 300]     scripted runs: how often a fish wearing 0, 10, 25 and 40 discs is struck in five minutes
//                                                                of ordinary play, and what it costs; and the same fish in the dazzle coat, and dodging
// The runs: the first band built as the game builds it (nursery off), the barracuda made and moved by barracuda.js's own createBarracuda / update, the fish by
// rig.js's OarfishRig on a model from oarfish.js (14 segments, rebuilt one shorter after each strike, as main.js does). What main.js does around it is copied
// in a few lines: game.safe 1.5 s after a bite; a dashing head cannot be bitten. The coat is a list of discs of the first band's mix (discs.js DISCS.mix[0]),
// laid on the segments as the scattered coat lays them (front and middle more); a strike knocks off what DISCS.bite knocks off (those within `near` segments
// of where it landed, then the nearest, at least `least` of the coat), and they are NOT taken back (the worst case: in the game they can be, for 6 s).
// Ordinary play: the fish swims at a plain swim from waypoint to waypoint, each 25 to 60 m from the start inside the home water, drawn from the world's seed
// (the same waypoints for every coat), never coiling or eating. `roam` does nothing about the barracuda; `dodge` dashes on when one within 14 m starts its
// wind-up, across its lane (it leaves the lane), for 0.7 s, and goes on; `dazzle` is roam in the dazzle coat. Only the barracuda's bites count (nothing else lives in this run).
import { pathToFileURL } from 'node:url';
import { load } from './headless.mjs';

export const RUN = { secs: 300, dt: 1 / 30, start: 14, coats: [0, 10, 25, 40], routes: ['roam', 'dodge'], wp: [25, 60] };

export async function layout({ worlds = 200 } = {}) {
  const game = await load(), Bm = await game.mod('barracuda.js'), Fo = await game.mod('foes.js'); const out = { worlds: 0, seats: 0, two: 0, slab: 0, nearSeat: [], start: [], solid: [], young: [], bad: [] };
  for (let seed = 1; seed <= worlds; seed++) {
    const { world: w, wrap, spawn: s0 } = game.build(seed, 0); const P = Bm.layBarracuda(w, seed), d2 = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z));
    out.worlds++; if (!P || !P.seats.length) { out.bad.push(`${seed}: no seat`); continue; }
    out.seats += P.seats.length; if (P.seats.length === 2) out.two++;
    const young = Fo.layYoung(w, seed);
    for (const s of P.seats) { out.start.push(d2(s, s0)); out.solid.push(Math.min(...(w.solids || []).map((c) => d2(s, c) - c.r)));
      out.young.push(Math.min(99, ...young.map(([x, z]) => d2(s, { x, z })))); }
    if (P.slab) { out.slab++; out.nearSeat.push(Math.min(...P.seats.map((s) => d2(s, P.slab)))); } else out.bad.push(`${seed}: no slab`);
  }
  const r = (a) => a.length ? `${Math.min(...a).toFixed(1)} to ${Math.max(...a).toFixed(1)} (median ${a.slice().sort((x, y) => x - y)[a.length >> 1].toFixed(1)})` : '-';
  console.log(`layout over ${out.worlds} worlds: seats ${out.seats} (two in ${out.two}); a slab in ${out.slab}`);
  console.log(`  a seat from the start ${r(out.start)} m; from anything solid ${r(out.solid)} m; from a young Tail-biter's home ${r(out.young)} m; the slab from its nearest seat ${r(out.nearSeat)} m`);
  if (out.bad.length) console.log(`  FAIL: ${out.bad.join('; ')}`);
  return out;
}

export async function rates({ worlds = 12, secs = RUN.secs, coats = RUN.coats, routes = RUN.routes, first = 1, dazzle = true } = {}) {
  const game = await load(), THREE = game.THREE, [Bm, Rig, Fish, Dm] = await Promise.all(['barracuda.js', 'rig.js', 'oarfish.js', 'discs.js'].map(game.mod));
  const D = Dm.DISCS, mix = Object.entries(D.mix[0]), tot = mix.reduce((a, [, w]) => a + w, 0);
  const jobs = []; for (const n of coats) for (const route of routes) jobs.push([n, route, 'scattered']); if (dazzle) jobs.push([40, 'roam', 'dazzle'], [25, 'roam', 'dazzle']);
  const table = [];
  for (const [n, route, style] of jobs) {
    const agg = { coat: n, route, style, runs: 0, strikes: 0, windups: 0, misses: 0, rams: 0, watch: 0, lost: 0, knocked: 0, struckRuns: 0, first: [] };
    for (let seed = first; seed < first + worlds; seed++) { const r = run(seed, n, route, style); agg.runs++; for (const k of ['strikes', 'windups', 'misses', 'rams', 'watch', 'lost', 'knocked']) agg[k] += r[k]; if (r.strikes) { agg.struckRuns++; agg.first.push(r.first); } }
    table.push(agg);
  }
  function run(seed, n, route, style) {
    const { scene, world: w, wrap } = game.build(seed, 0, {}), dt = RUN.dt, s0 = w.spawn;
    const st = { segs: RUN.start, safe: 0 }, rig = new Rig.OarfishRig(); let model = null;
    const build = (k) => { if (model) scene.remove(model.group); model = Fish.buildOarfish({ bones: k, merge: false, clip: false }); scene.add(model.group); rig.attach(model.group); };
    build(st.segs);
    // the coat: n discs of the first band's mix, on the segments by the scattered coat's rule (front and middle more, a little)
    let rs = (seed * 7919 + n * 31) >>> 0; const rnd = () => { rs = (rs * 1664525 + 1013904223) >>> 0; return rs / 4294967296; };
    const kindOf = () => { let x = rnd() * tot; for (const [k, wt] of mix) { if ((x -= wt) <= 0) return k; } return 'copper'; };
    const coat = []; for (let i = 0; i < n; i++) coat.push({ kind: kindOf(), seg: Math.min(st.segs - 1, Math.floor(Math.pow(rnd(), 1.15) * st.segs)) });
    if (style === 'dazzle') { const z = {}; coat.forEach((d, i) => { Dm.dazzleAt(i, coat.length, st.segs, z); d.seg = Math.min(st.segs - 1, Math.floor(z.u)); }); }
    // waypoints: the world's seed's own, the same for every coat
    let ws = (seed * 104729 + 17) >>> 0; const wr = () => { ws = (ws * 1664525 + 1013904223) >>> 0; return ws / 4294967296; };
    const next = () => { const a = wr() * Math.PI * 2, d = RUN.wp[0] + wr() * (RUN.wp[1] - RUN.wp[0]); return { x: s0.x + Math.sin(a) * d, z: s0.z + Math.cos(a) * d }; };
    let wp = next();
    rig.reset(new THREE.Vector3(s0.x, w.height(s0.x, s0.z) + 3, s0.z), 0, 0);
    const out = { strikes: 0, windups: 0, misses: 0, rams: 0, watch: 0, lost: 0, knocked: 0, first: null }; let t = 0, dashT = 0, side = null;
    const hooks = { rig, playing: () => true, safe: () => st.safe > 0, quiet: () => false, segs: () => st.segs, coat: () => coat, style: () => style, dashing: () => rig.dashT > 0,
      bite(k, joint) { if (st.safe > 0) return false; if (rig.dashT > 0 && joint <= Math.ceil(rig.spine.length / 3)) return false;
        // what DISCS.bite knocks off: within `near` of where it landed, then the nearest, at least `least` of the coat
        const at = joint - 1, before = coat.length, want = Math.ceil(D.bite.least * before); coat.sort((a, b) => Math.abs(a.seg - at) - Math.abs(b.seg - at));
        let off = coat.filter((d) => Math.abs(d.seg - at) <= D.bite.near).length; off = Math.max(off, Math.min(before, want)); coat.splice(0, off); out.knocked += off;
        st.segs -= k; out.lost += k; st.safe = 1.5; for (const d of coat) if (d.seg >= st.segs) d.seg = st.segs - 1; build(st.segs); out.first ??= +t.toFixed(1); return true; },
      say() {}, event(kind) { if (process.env.TRACE) console.log(t.toFixed(2), route, n, kind, B.fish.map((f) => `${f.state} ${f.pos.distanceTo(rig.snout).toFixed(1)}`).join(' | '), 'dash', rig.dashT.toFixed(2)); if (kind === 'windup') { out.windups++; if (route === 'dodge') { const f = B.fish.find((x) => x.state === 'windup'); if (f && f.pos.distanceTo(rig.snout) < 14) { dashT = 0.2; const px = -f.lane.z, pz = f.lane.x, sd = px * rig.forward.x + pz * rig.forward.z >= 0 ? 1 : -1; side = { x: px * sd, z: pz * sd, t: 0.7 }; } } } if (kind === 'strike') out.strikes++; if (kind === 'miss') out.misses++; if (kind === 'ram') out.rams++; },
      learn() {}, knows: () => false };
    const B = Bm.createBarracuda(scene, w, hooks, { seed });
    for (; t < secs; t += dt) {
      let dx = wrap(wp.x - rig.pos.x), dz = wrap(wp.z - rig.pos.z); if (Math.hypot(dx, dz) < 4) { wp = next(); dx = wrap(wp.x - rig.pos.x); dz = wrap(wp.z - rig.pos.z); }
      if (side && (side.t -= dt) > 0) { dx = side.x; dz = side.z; } else side = null; // dodging: across its lane, the way the fish was already turned
      const l = Math.hypot(dx, dz) || 1, dashNow = dashT > 0; dashT = 0;
      const inp = { dir: { x: dx / l, y: 0, z: dz / l }, amount: 1, vertical: Math.max(-1, Math.min(1, (w.height(rig.pos.x, rig.pos.z) + 3.2 - rig.pos.y) * 0.8)), sprint: false, gentle: false, coil: 0, tight: false, bite: false, dashNow, dash: dashNow, dashScale: 1, winded: false };
      rig.update(dt, inp, w); st.safe = Math.max(0, st.safe - dt);
      B.update(dt); if (B.fish.some((f) => f.interest >= Bm.BARRACUDA.notice)) out.watch += dt;
    }
    B.dispose();
    return out;
  }
  const f1 = (x) => (+x).toFixed(2);
  console.log(`strike rates: ${worlds} worlds, ${secs} s of ordinary play each, a fish of ${RUN.start} segments; discs knocked off are not taken back`);
  console.log('coat | route | style     | strikes a run | runs struck | wind-ups | missed | segments lost a run | discs knocked a run | s watched a run | first strike (s, median)');
  for (const a of table) console.log(`${String(a.coat).padStart(4)} | ${a.route.padEnd(5)} | ${a.style.padEnd(9)} | ${f1(a.strikes / a.runs).padStart(13)} | ${`${a.struckRuns}/${a.runs}`.padStart(11)} | ${f1(a.windups / a.runs).padStart(8)} | ${f1(a.misses / a.runs).padStart(6)} | ${f1(a.lost / a.runs).padStart(19)} | ${f1(a.knocked / a.runs).padStart(19)} | ${f1(a.watch / a.runs).padStart(15)} | ${a.first.length ? a.first.sort((x, y) => x - y)[a.first.length >> 1] : '-'}`);
  return table;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what = 'rates', n] = process.argv.slice(2), arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };
  if (what === 'layout') await layout({ worlds: +n || 200 });
  else await rates({ worlds: +n || 12, secs: arg('--secs', RUN.secs) });
}
