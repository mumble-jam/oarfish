// The kelp forest was made lighter (fewer stems of giant kelp, a lighter model, every stem turned to one current: world.js, buildQuiet). This checks
// that nothing else in the first band moved: every piece that is not giant kelp, every solid, every claimed site, every swarm, the quiet side's plan,
// the band's run of chance at the end, against the commit before (26b7785), in Node with no browser (tools/headless.mjs).
//   node tools/kelp_fn.mjs [seeds]        prints one line per world, and what moved if anything did
import { load } from './headless.mjs';
import { polished } from './keeper_ground_fn.mjs'; // (review polish: what it changed on purpose is left out here, and checked there)
import { pathToFileURL } from 'node:url';

export async function kelpLayout({ seeds = [1, 2, 3, 777, 4242], ref = '26b7785' } = {}) {
  const now = await load({ bed: 'flat', dress: 'all' }) /* (dress: the dressing as before the job "solid"'s footprint rule, world.js DRESS) */ /* (the flat bed: the bold bed moves every piece's height on purpose, bed1 4 Dec; stale until the full check of 5 Dec) */, was = await load({ ref }), out = [];
  const v = (o) => JSON.stringify(o, (k, x) => (typeof x === 'number' ? +x.toFixed(6) : x));
  let K = null; const off = (x, z) => !!K && K.reach(x, z, 3.1); // (review polish) the Keeper's ground, as the world now has it
  const ruin = (w) => { const T = w.quiet?.sandflat?.tables || [], M = w.quiet?.sandflat?.meadow; return (p) => T.some((t) => Math.hypot(p.x - t.x, p.z - t.z) < 2.6) || (M && Math.abs(Math.hypot(p.x - M.x, p.z - M.z) - M.r) < 0.9); }; // (and the cistern's rim round the garden eels, taken away on 29 Nov, batch2) // (the sand flat's three ruined market tables, garden2: laid again on purpose, the same numbers drawn)
  const plain = (q) => q && { ...q, stall: undefined, tables: q.tables.map((t) => ({ ...t, role: undefined })) };
  const pick = (w, kelp, done = polished(w), ruined = ruin(w)) => ({ pieces: w.pieces().filter((p) => p.name !== 'giantKelp' && !done(p) && !off(p.x, p.z) && !ruined(p)).map((p) => [p.name, p.x, p.y, p.z, p.sx, p.sy, p.sz]), solids: w.solids.filter((c) => !off(c.x, c.z)).map((c) => [c.x, c.y, c.z, c.r, c.top]), sites: w.sites,
    swarms: w.schools.map((s) => [s.hx, s.hz, s.n]), quiet: { ...w.quiet, places: undefined, sandflat: plain(w.quiet.sandflat), reef: w.quiet.reef, kelpwood: w.quiet.kelpwood }, urns: w.urns.map((u) => [u.x, u.z, u.size]),
    fragments: w.react.fragments.map((f) => [f.x, f.z, f.yaw]), chance: [w.rand(), w.rand(), w.openSpot()], kelp: kelp ? w.pieces().filter((p) => p.name === 'giantKelp').length : 0 });
  // (worlds without the nursery only: the nursery's way was turned away from the rift after this commit, so in a first dive what is laid after it moved with it)
  for (const seed of seeds) for (const nursery of [false]) {
    const a = was.build(seed, 0, { nursery }).world, b = now.build(seed, 0, { nursery, landmarks: false }).world; /* (now without the domed temple of 30 Nov: what it moved is digest.mjs --leave monuments's) */ K = b.keeperGround; const A = pick(a, true), B = pick(b, true);
    const moved = Object.keys(A).filter((k) => k !== 'kelp' && v(A[k]) !== v(B[k]));
    out.push({ seed, nursery, moved, kelp: [A.kelp, B.kelp] }); a.dispose(); b.dispose();
  }
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const seeds = (process.argv[2] || '1,2,3,777,4242').split(',').map(Number);
  for (const r of await kelpLayout({ seeds })) console.log(`seed ${r.seed}${r.nursery ? ' (nursery)' : ''}: giant kelp ${r.kelp[0]} -> ${r.kelp[1]}; ${r.moved.length ? `MOVED: ${r.moved.join(', ')}` : 'nothing else moved'}`);
}
