// Checks of where the first band's young Tail-biters are laid (foes.js, BITERS.young, layYoung), made in Node with no browser (tools/headless.mjs):
// for the game suite, and on its own:
//   node tools/biters_fn.mjs [worlds]        one line: how many worlds (each with and without the nursery) and the nearest each one came to what it must keep off
//   node tools/biters_fn.mjs --hooks         whether the first band's hooks hang as at 58001aa, the commit before the young ones, in 40 worlds
// A young one's reach: it wanders up to 16 m about its home (foes.js, `roam`) and starts a chase within `sense` of the body, so nothing it hunts
// can be further from its home than 16 + sense. The nursery's things (hoops, pens, the jar, the road from its first hoop) must be 6 m further than that,
// the octopus's garden further than that, the Keeper's stone further than it wanders (16 m, and 3 for the stone); the start is nearer (the first
// pair is about 30 m out; `wake` keeps the band's opening quiet), and how near is reported.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function youngLayout({ worlds = 60 } = {}) {
  const game = await load(), Foes = await game.mod('foes.js'), Bribe = await game.mod('bribe.js'), Garden = await game.mod('garden.js'), Shells = await game.mod('shells.js');
  const G = Foes.BITERS.young, L = G.lay, reach = 16 + G.sense, want = L.pairs.length * 2, { SPEED } = await game.mod('rig.js'), grown = Foes.BITERS.grown;
  const bad = [], near = { start: Infinity, nursery: Infinity, keeper: Infinity, stone: Infinity, garden: Infinity, market: Infinity, rift: Infinity, apart: Infinity, bloom: Infinity }, far = { start: 0 }, count = {};
  const pairs = L.pairs.map(() => ({ near: Infinity, far: 0 })), eased = {}; let easedWorlds = 0;
  for (let seed = 1; seed <= worlds; seed++) for (const nursery of [false, true]) {
    const { scene, world: w, wrap } = game.build(seed, 0, { nursery }), f = Foes.createFoes(scene, w, { seed }, {}), tag = `${seed}${nursery ? 'n' : ''}`;
    const d = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z)), s0 = w.spawn, kg = w.keeperGround;
    count[f.biters.length] = (count[f.biters.length] || 0) + 1;
    if (f.biters.length !== want || f.biters.some((b) => b.actor.id !== 'youngbiter' || b.grade !== G)) bad.push(`${tag}: ${f.biters.map((b) => b.actor.id).join(',') || 'none'}`);
    const laid = Foes.layYoung(w, seed); if (laid.eased.length) easedWorlds++; for (const e of laid.eased) eased[e] = (eased[e] || 0) + 1;
    const things = []; // the nursery's things, where this dive has it; and, either way, the way it would run (from its first hoop to past the jar)
    if (w.nursery) { for (const h of w.nursery.hoops) things.push(h); for (const k of Object.values(w.nursery.keep)) things.push({ x: k[0], z: k[1] }); things.push(w.nursery.jar); }
    const A = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z) + 1.6; for (let t = L.from; t <= 54; t += 3) things.push({ x: s0.x + Math.sin(A) * t, z: s0.z + Math.cos(A) * t });
    const stone = Bribe.layStone(w), garden = Garden.layGarden(w, seed, 0, Shells.shellSpots(w, { seed, floor: 0, count: w.hall ? 2 : 3 })), market = w.quiet?.places.find((p) => p.name === 'sandflat');
    f.biters.forEach((b, i) => { const h = b.home, ds = d(h, s0), pr = pairs[Math.floor(i / 2)];
      near.start = Math.min(near.start, ds); far.start = Math.max(far.start, ds); if (pr) { pr.near = Math.min(pr.near, ds); pr.far = Math.max(pr.far, ds); }
      near.nursery = Math.min(near.nursery, ...things.map((o) => d(h, o)));
      if (kg) near.keeper = Math.min(near.keeper, d(h, kg)); near.rift = Math.min(near.rift, -w.rift.in(h.x, h.z));
      if (stone) near.stone = Math.min(near.stone, d(h, stone)); if (garden) near.garden = Math.min(near.garden, d(h, garden) - garden.R); if (market) near.market = Math.min(near.market, d(h, market) - market.R);
      if (w.bloom) near.bloom = Math.min(near.bloom, d(h, w.bloom) - w.bloom.R);
      for (let j = 0; j < i; j++) near.apart = Math.min(near.apart, d(h, f.biters[j].home));
      const n = Math.min(...things.map((o) => d(h, o))); if (n < reach + 6) bad.push(`${tag}: ${n.toFixed(1)} m from the nursery`);
      if (stone && d(h, stone) < 16 + 3) bad.push(`${tag}: ${d(h, stone).toFixed(1)} m from the Keeper's stone`);
      if (garden && d(h, garden) - garden.R < reach) bad.push(`${tag}: ${(d(h, garden) - garden.R).toFixed(1)} m from the octopus's garden`);
      if (kg && d(h, kg) < L.keeper[1]) bad.push(`${tag}: ${d(h, kg).toFixed(1)} m from the Keeper's ground`); });
    f.dispose(); w.dispose();
  }
  for (const p of pairs) { p.near = +p.near.toFixed(1); p.far = +p.far.toFixed(1); }
  return { bad, near, far, count, reach, want, worlds: worlds * 2, pairs, eased, easedWorlds, grade: { hunt: G.hunt, wake: G.wake, bite: G.bite, chase: G.chase, rest: G.rest, grownHunt: grown.hunt, swim: SPEED.swim, sprint: SPEED.sprint, firstPair: L.pairs[0] } };
}

// (the full check of 5 Dec: the nursery's second pass (f222943, onboard2, 4 Dec) laid the nursery's band anew, and its hooks with it, on purpose: a dive
// that opens in the nursery is compared with that commit (`nurseryRef`), the plain band with `ref` as before)
export async function hooksAsBefore({ ref = '58001aa', nurseryRef = 'f222943', seeds = 20 } = {}) {
  const now = await load({ bed: 'flat' }) /* (the flat bed: the bold bed (bed1, 4 Dec) moves every hook's height on purpose; stale until the full check of 5 Dec) */, was = await load({ ref }), wasN = await load({ ref: nurseryRef }), [Fn, Fw, FwN] = await Promise.all([now.mod('foes.js'), was.mod('foes.js'), wasN.mod('foes.js')]); let same = 0, n = 0;
  for (let seed = 1; seed <= seeds; seed++) for (const nursery of [false, true]) {
    const a = now.build(seed, 0, { nursery }), b = (nursery ? wasN : was).build(seed, 0, { nursery }), fa = Fn.createFoes(a.scene, a.world, { seed }, {}), lm = new Set((fa.moved || []).filter((m) => m.kind === 'landmark:hook').map((m) => m.i)), ha = fa.hooks.filter((_, i) => !lm.has(i)) /* (a hook the grown temple moves (temple2, 4 Dec; foes.js's landmark block, held to its own rule) is left out on both sides) */, hb = (nursery ? FwN : Fw).createFoes(b.scene, b.world, { seed }, {}).hooks.filter((_, i) => !lm.has(i));
    n++; if (JSON.stringify(ha.map((h) => [h.x, h.z, h.y0, h.ph])) === JSON.stringify(hb.map((h) => [h.x, h.z, h.y0, h.ph]))) same++;
    a.world.dispose(); b.world.dispose();
  }
  return same === n ? `hooks same in ${n} worlds` : `hooks moved in ${n - same} of ${n} worlds`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--hooks')) console.log(await hooksAsBefore());
  else { const r = await youngLayout({ worlds: +(process.argv[2] || 60) }); const f = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
    console.log(`${r.worlds} worlds; biters laid ${JSON.stringify(r.count)}; pairs from the start ${r.pairs.map((p) => `${p.near}-${p.far}`).join(', ')}; eased in ${r.easedWorlds} worlds ${JSON.stringify(r.eased)}; nearest: ${f(r.near)}; furthest from the start ${r.far.start.toFixed(1)}; reach ${r.reach}; ${r.bad.length ? `BAD: ${r.bad.slice(0, 8).join('; ')}` : 'all clear'}`); }
}
