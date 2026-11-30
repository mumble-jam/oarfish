// The coiled ancestor's place settled AHEAD (game/ride.js settleAhead, steps.js), in Node, no browser.
//   node tools/ride_ahead.mjs [worlds] [--seeds a,b] [--prove] [--time n] [--slice ms] [--json file]
// --prove: for every world, the 2nd band's choice three ways, compared to the letter: (1) at once, in the band itself, as the tools and a band
//   built with nothing under way get it (`settleNow`); (2) ahead, in slices of `--slice` ms (3, as the page), then the band built with the
//   spot chosen and the plan handed over; (3) late: a few slices ahead, then the band entered before it is done (the rest at once). What is
//   compared: his spot, every current of the plan (its points as numbers), the spring, the zones, the rides and crossings, the garden, shells
//   and hooks it was judged with. Also: the longest single piece of the sliced run and the longest slice (Node).
// --time n: entering the 2nd band (the band built, its hunters, and with the currents on the first frame's laying as main.js's curBuild does
//   it) for the first n worlds and the moved ones (11, 61, 88, 141): before the ancestor could move (4e5a757), at 513af8d (judged on entering),
//   and now with the choice made ahead (ready before the descent); currents on and off.
import fs from 'node:fs';
import { load } from './headless.mjs';

const args = process.argv.slice(2), flag = (f, d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, has = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const modeArg = flag('--mode', null), json = flag('--json', null), seedsArg = flag('--seeds', null), timeN = +flag('--time', 0), slice = +flag('--slice', 3), proveIt = has('--prove'), worlds = +(args[0] || 200);
const seeds = seedsArg ? seedsArg.split(',').map(Number) : Array.from({ length: worlds }, (_, i) => i + 1);
const g = await load(), R = await g.mod('ride.js');
const out = { prove: null, time: null };

const sig = (w) => { const r = w.ride || {}, p = r.plan, e = r.extras;
  return JSON.stringify({ pick: r.pick ?? 0, landmark: w.landmark ? [w.landmark.x, w.landmark.z, w.landmark.yaw] : null,
    plan: p ? { list: p.list.map((c) => [c.id, c.kind, c.tier, c.half, c.U, c.wants, c.end, c.pts, c.x, c.z, c.r0, c.r1]), spring: p.spring && [p.spring.x, p.spring.z], wants: p.wants, attempt: p.attempt, form: p.form,
      zones: p.zones && [p.zones.n, p.zones.real, p.zones.areas], rides: p.rides, crossings: p.crossings, proved: p.proved } : null,
    extras: e ? { garden: e.garden && [e.garden.x, e.garden.z, e.garden.R, e.garden.facing], shells: e.shells, hooks: e.hooks } : null }); };

if (proveIt) {
  g.build(999, 0).world.dispose(); // (as the page has: the 1st band built first, which makes the models the 2nd band's choice uses)
  const rows = [], times = []; let worstPiece = 0, worstAt = null, worstStep = 0;
  for (const seed of seeds) {
    R.forget(); let t = performance.now(); const a = g.build(seed, 1).world; const syncMs = performance.now() - t; const sa = sig(a); const pick = a.ride?.pick ?? 0; a.dispose();
    R.forget(); const job = g.W.aheadOf({ seed, floor: 1, nest: null }); let steps = 0; while (!job.step(slice)) steps++;
    const st = job.stats; if (st.longest > worstPiece) { worstPiece = st.longest; worstAt = `world ${seed}: after ${st.at}`; } worstStep = Math.max(worstStep, st.worstStep); for (const d of job.times) times.push(d);
    const b = g.build(seed, 1).world, sb = sig(b), ahead = b.ride?.ahead; b.dispose();
    R.forget(); const job2 = g.W.aheadOf({ seed, floor: 1, nest: null }); for (let i = 0; i < 25 && !job2.done; i++) job2.step(slice);
    const wasDone = job2.done, c = g.build(seed, 1).world, sc = sig(c), late = c.ride?.ahead?.late; c.dispose();
    const row = { seed, pick, same: sa === sb, sameLate: sa === sc, late: !!late || wasDone, syncMs: Math.round(syncMs), spent: ahead?.spent, slices: steps + 1, piece: +st.longest.toFixed(2) };
    rows.push(row); if (!row.same || !row.sameLate || pick !== 0) console.log(JSON.stringify(row));
  }
  const bad = rows.filter((r) => !r.same || !r.sameLate), moved = rows.filter((r) => r.pick !== 0), sp = rows.map((r) => r.spent).sort((a, b) => a - b);
  console.log(`agreement over ${rows.length} worlds: sliced = at once in ${rows.filter((r) => r.same).length}, late = at once in ${rows.filter((r) => r.sameLate).length}${bad.length ? `; DIFFER: ${bad.map((r) => r.seed).join(', ')}` : ''}; moved ${moved.map((r) => `${r.seed} (spot ${r.pick + 1})`).join(', ') || 'none'}`);
  console.log(`the work ahead (ms of slices, Node): median ${sp[sp.length >> 1]}, most ${sp.at(-1)}; the moved ${moved.map((r) => r.spent).join(', ')}; at ${slice} ms a frame and 60 frames a second that is ${(sp[sp.length >> 1] / slice / 60).toFixed(1)} s (median), ${(sp.at(-1) / slice / 60).toFixed(1)} s (most)`);
  times.sort((a, b) => a - b); const tq = (p) => times[Math.floor(p * (times.length - 1))].toFixed(2);
  console.log(`slices (the time each frame would give it, Node): ${times.length}, p50 ${tq(0.5)}, p99 ${tq(0.99)}, p99.9 ${tq(0.999)} ms, over 4 ms ${times.filter((d) => d > 4).length}; longest single piece ${worstPiece.toFixed(2)} ms (${worstAt}); longest slice ${worstStep.toFixed(2)} ms`);
  out.prove = { rows, worstPiece, worstAt, worstStep };
}

if (timeN && !modeArg) { // (each mode in a process of its own: 513af8d keeps its choice for the page's life, and the same world entered twice would be measured once)
  const { execFileSync } = await import('node:child_process'); const rows = {};
  for (const m of ['on', 'off']) { const o = execFileSync(process.execPath, [import.meta.filename, ...(seedsArg ? ['--seeds', seedsArg] : [String(worlds)]), '--time', String(timeN), '--mode', m, '--slice', String(slice)], { maxBuffer: 1 << 26, stdio: ['ignore', 'pipe', 'ignore'] }).toString();
    for (const l of o.split('\n')) if (l.startsWith('{')) { const r = JSON.parse(l); rows[r.seed] = { ...rows[r.seed], ...r }; } }
  const all = Object.values(rows), first = all.filter((r) => seeds.slice(0, timeN).includes(r.seed));
  const med = (k) => { const v = first.map((r) => r[k]).sort((a, b) => a - b); return `${v[v.length >> 1]} / ${v.at(-1)}`; };
  console.log('entering the 2nd band (ms, Node), median / worst of the first', timeN, 'worlds (before 4e5a757 / at 513af8d / now):');
  for (const k of ['on', 'off']) console.log(`  currents ${k}: ${med(`before_${k}`)}  |  ${med(`at_${k}`)}  |  ${med(`now_${k}`)}`);
  for (const s of [11, 61, 88, 141]) { const r = rows[s]; console.log(`  world ${s}: on ${r.before_on} / ${r.at_on} / ${r.now_on}; off ${r.before_off} / ${r.at_off} / ${r.now_off}`); }
  out.time = all;
}
if (timeN && modeArg) {
  const list = [...new Set([...seeds.slice(0, timeN), 11, 61, 88, 141])];
  const before = await load({ ref: '4e5a757' }), at = await load({ ref: '513af8d' });
  const setup = async (G) => Object.fromEntries(await Promise.all(['currents.js', 'garden.js', 'shells.js', 'foes.js', 'ride.js'].map(async (f) => [f, await G.mod(f).catch(() => null)])));
  // entering the band as the page does (enterFloor, then curBuild on its first frame when the switch is on)
  const enter = (G, M, seed, on) => { const t = performance.now(), w = G.build(seed, 1).world, f = M['foes.js'].createFoes(new G.THREE.Scene(), w, { seed }, {});
    if (on) { const shells = M['shells.js'].shellSpots(w, { seed, floor: 1, count: w.hall ? 2 : 3 }), gp = M['garden.js'].layGarden(w, seed, 1, shells), C = M['currents.js'];
      const plan = C.layBand(w, seed, 1, { garden: gp, shells, hooks: f.hooks.map((h) => ({ x: h.x, z: h.z })) });
      C.moveHomes(plan, w, [...f.biters.filter((b) => !b.pack).map((b) => ({ kind: 'biter', home: b.home })), ...f.leeches.map((l) => ({ kind: 'leech', home: l.home }))], seed); }
    const ms = performance.now() - t; f.dispose(); w.dispose(); return ms; };
  const MB = await setup(before), MA = await setup(at), MN = await setup(g);
  enter(g, MN, 999, true); enter(before, MB, 999, true); // (warm)
  const rows = [];
  for (const seed of list) {
    const row = { seed };
    for (const on of [modeArg === 'on']) {
      const k = on ? 'on' : 'off';
      row[`before_${k}`] = Math.round(enter(before, MB, seed, on));
      MA['ride.js']?.forget?.(); row[`at_${k}`] = Math.round(enter(at, MA, seed, on)); // (513af8d keeps its choice in the page: each is measured fresh)
      R.forget(); const job = g.W.aheadOf({ seed, floor: 1, nest: null }); if (job) while (!job.step(slice));
      row[`now_${k}`] = Math.round(enter(g, MN, seed, on));
    }
    rows.push(row); console.log(JSON.stringify(row));
  }
  out.time = rows;
}
if (json) fs.writeFileSync(json, JSON.stringify(out));
