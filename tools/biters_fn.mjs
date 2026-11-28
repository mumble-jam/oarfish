// Checks of where the first band's young Tail-biters are laid (foes.js, BITERS.young, layYoung), made in Node with no browser (tools/headless.mjs):
// for the game suite, and on its own:
//   node tools/biters_fn.mjs [worlds]        one line: how many worlds (each with and without the nursery) and the nearest each one came to what it must keep off
//   node tools/biters_fn.mjs --hooks         whether the first band's hooks hang as at 58001aa, the commit before the young ones, in 40 worlds
// A young one's reach: it wanders up to 16 m about its home (foes.js, `roam`) and starts a chase within `sense` of the body, so nothing it hunts
// can be nearer its home than 16 + sense. The nursery's things (hoops, pens, the jar, the road) and the start must be further than that.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function youngLayout({ worlds = 60 } = {}) {
  const game = await load(), Foes = await game.mod('foes.js'), G = Foes.BITERS.young, reach = 16 + G.sense;
  const bad = [], near = { start: Infinity, nursery: Infinity, keeper: Infinity, rift: Infinity, apart: Infinity, bloom: Infinity }, far = { start: 0 }, count = {};
  for (let seed = 1; seed <= worlds; seed++) for (const nursery of [false, true]) {
    const { scene, world: w, wrap } = game.build(seed, 0, { nursery }), f = Foes.createFoes(scene, w, { seed }, {}), tag = `${seed}${nursery ? 'n' : ''}`;
    const d = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z)), s0 = w.spawn, kg = w.keeperGround;
    count[f.biters.length] = (count[f.biters.length] || 0) + 1;
    if (f.biters.length !== 2 || f.biters.some((b) => b.actor.id !== 'youngbiter' || b.grade !== G)) bad.push(`${tag}: ${f.biters.map((b) => b.actor.id).join(',') || 'none'}`);
    const things = []; // the nursery's things, where this dive has it; and, either way, the way it would run (from the start to past the jar)
    if (w.nursery) { for (const h of w.nursery.hoops) things.push(h); for (const k of Object.values(w.nursery.keep)) things.push({ x: k[0], z: k[1] }); things.push(w.nursery.jar); }
    const A = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z) + 1.6; for (let t = 0; t <= 54; t += 3) things.push({ x: s0.x + Math.sin(A) * t, z: s0.z + Math.cos(A) * t });
    f.biters.forEach((b, i) => { const h = b.home;
      near.start = Math.min(near.start, d(h, s0)); far.start = Math.max(far.start, d(h, s0)); near.nursery = Math.min(near.nursery, ...things.map((o) => d(h, o)));
      if (kg) near.keeper = Math.min(near.keeper, d(h, kg)); near.rift = Math.min(near.rift, -w.rift.in(h.x, h.z));
      if (w.bloom) near.bloom = Math.min(near.bloom, d(h, w.bloom) - w.bloom.R);
      if (i) near.apart = Math.min(near.apart, d(h, f.biters[0].home));
      if (d(h, s0) < reach + 8) bad.push(`${tag}: ${d(h, s0).toFixed(1)} m from the start`);
      const n = Math.min(...things.map((o) => d(h, o))); if (n < reach + 8) bad.push(`${tag}: ${n.toFixed(1)} m from the nursery`); });
    f.dispose(); w.dispose();
  }
  return { bad, near, far, count, reach, worlds: worlds * 2 };
}

export async function hooksAsBefore({ ref = '58001aa', seeds = 20 } = {}) {
  const now = await load(), was = await load({ ref }), [Fn, Fw] = await Promise.all([now.mod('foes.js'), was.mod('foes.js')]); let same = 0, n = 0;
  for (let seed = 1; seed <= seeds; seed++) for (const nursery of [false, true]) {
    const a = now.build(seed, 0, { nursery }), b = was.build(seed, 0, { nursery }), ha = Fn.createFoes(a.scene, a.world, { seed }, {}).hooks, hb = Fw.createFoes(b.scene, b.world, { seed }, {}).hooks;
    n++; if (JSON.stringify(ha.map((h) => [h.x, h.z, h.y0, h.ph])) === JSON.stringify(hb.map((h) => [h.x, h.z, h.y0, h.ph]))) same++;
    a.world.dispose(); b.world.dispose();
  }
  return same === n ? `hooks same in ${n} worlds` : `hooks moved in ${n - same} of ${n} worlds`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  if (process.argv.includes('--hooks')) console.log(await hooksAsBefore());
  else { const r = await youngLayout({ worlds: +(process.argv[2] || 60) }); const f = (o) => Object.entries(o).map(([k, v]) => `${k} ${v.toFixed(1)}`).join(', ');
    console.log(`${r.worlds} worlds; biters laid ${JSON.stringify(r.count)}; nearest: ${f(r.near)}; furthest from the start ${r.far.start.toFixed(1)}; reach ${r.reach}; ${r.bad.length ? `BAD: ${r.bad.slice(0, 8).join('; ')}` : 'all clear'}`); }
}
