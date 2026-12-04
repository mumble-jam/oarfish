// A second dive in the same world in the same page (the same seed), entering the 2nd band: what its first frame pays, in Node, no browser.
//   node tools/ride_second.mjs [--seeds a,b] [--ref <commit>]   (--ref: measure another commit as well, unpacked by headless.mjs)
// For each world: the first dive (ride.js forgotten, as a fresh page): the choice made ahead to the end, then the band entered as the page does
// it (the band built, its hunters, and the first frame's laying as main.js's curBuild does it); then a second dive in the same world: whatever
// the page would run ahead in the 1st band (aheadOf, to the end), then the band entered again. Prints the entering's ms for both dives, and
// the slices' longest piece for the second dive's work ahead. Upkeep of 4 Dec: the second dive paid about 1.5 s here (its plan was gone).
import { load } from './headless.mjs';
const args = process.argv.slice(2), flag = (f, d) => { const i = args.indexOf(f); return i < 0 ? d : args[i + 1]; };
const seeds = (flag('--seeds', '4242,1,2,3,11')).split(',').map(Number), ref = flag('--ref', null);
async function measure(G, label) {
  const R = await G.mod('ride.js'), M = Object.fromEntries(await Promise.all(['currents.js', 'garden.js', 'shells.js', 'foes.js'].map(async (f) => [f, await G.mod(f)])));
  const enter = (seed) => { const t = performance.now(), w = G.build(seed, 1).world, f = M['foes.js'].createFoes(new G.THREE.Scene(), w, { seed }, {});
    const shells = M['shells.js'].shellSpots(w, { seed, floor: 1, count: w.hall ? 2 : 3 }), gp = M['garden.js'].layGarden(w, seed, 1, shells), C = M['currents.js'];
    const plan = C.layBand(w, seed, 1, { garden: gp, shells, hooks: f.hooks.map((h) => ({ x: h.x, z: h.z })) });
    C.moveHomes(plan, w, [...f.biters.filter((b) => !b.pack).map((b) => ({ kind: 'biter', home: b.home })), ...f.leeches.map((l) => ({ kind: 'leech', home: l.home }))], seed);
    const ms = performance.now() - t; f.dispose(); w.dispose(); return ms; };
  const ahead = (seed) => { const job = G.W.aheadOf({ seed, floor: 1, nest: null }); if (!job) return null; let n = 0; while (!job.step(3)) n++; return { slices: n + 1, piece: +job.stats.longest.toFixed(1) }; };
  G.build(999, 0).world.dispose(); R.forget(); ahead(999); enter(999); ahead(999); enter(999); // (warm: models, JIT)
  const rows = [];
  for (const seed of seeds) {
    R.forget(); const a1 = ahead(seed), e1 = enter(seed); const a2 = ahead(seed), e2 = enter(seed);
    rows.push({ seed, first: Math.round(e1), second: Math.round(e2), aheadFirst: a1, aheadSecond: a2 });
  }
  const med = (k) => { const v = rows.map((r) => r[k]).sort((a, b) => a - b); return v[v.length >> 1]; };
  console.log(`${label}: entering the 2nd band (ms, Node), median of ${rows.length} worlds: first dive ${med('first')}, second dive ${med('second')}`);
  for (const r of rows) console.log('  ' + JSON.stringify(r));
}
if (ref) await measure(await load({ ref }), ref);
await measure(await load(), 'this folder');
