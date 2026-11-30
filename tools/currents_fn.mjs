// The currents' solver and measures (game/currents.js; the owner's brief of 29 Nov, BATCH 2, a trial on the 2nd band; Currents 2, the layout's
// second pass, 30 Nov). Pure, in Node, no browser.
//   node tools/currents_fn.mjs [worlds] [--band 1] [--measure n] [--each] [--json file] [--seeds 1,2,3] [--ref <commit>]
// For every world it lays the band's currents as the page does (layBand, with the garden, the shells and the hooks as the page lays them) and PROVES
// the attempt the page took again, on a 1 m grid (game/currents.js `prove`: the page proved it on 2 m), rules (a) to (f):
//   (a) the rift is reached from the start at a plain swim (3.3 m/s: no oars, no sprint) without ever entering strong water;
//   (b) every cell a fish can get INTO at the shortest length (MIN_SEGS, so a strong current's upstream push counts `short`), with the oars and a
//       sprint at their best (13.8 m/s), gets back to the start's zone at a plain swim with no stamina, from wherever it is;
//   (c) none of the ways (a) and (b) need enters strong water (a cell in strong water itself is let out the way the water goes);
//   (d) the bonus spring's eye is reached from the start by a body as long as it wants, with the oars and a sprint, and NOT by the shortest
//       body, nor by a sprint alone, nor by the oars alone; and it is left at a plain swim back to the start's zone;
//   (e) at least two zones;
//   (f) the band's keeper's ground, the rift, the octopus's garden, the cleaning station and at least one swarm's home are reached from the start
//       and left back to the start's zone at a plain swim without strong water (length does not enter: without strong water it changes nothing).
// --measure n: over the first n worlds: zones; the crossings and rides (game/currents.js `routes`, on the 1 m grid); start to the rift with the
// currents off, and on for a fish that reads them (the quickest way through the water, a point fish on the grid) and one that ignores them (it
// swims straight at the nearest point of the rift at a plain swim, re-aimed every 0.05 s, and the water does to it what `carry` says), each at 10
// and 26 segments (length enters only against strong water); and the trial's own measures (back up the longest weak current, and so on).
// --ref <commit>: the same, for the layout as it was at that commit (the trial: 4742219); the measures are this folder's.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';
import * as CUR from '../game/currents.js';

export const SPEED = CUR.SPEED;
export const grid = (plan, world, cell = 1) => CUR.flowGrid(plan, world, cell);
export const reach = (G, from, o) => CUR.reach(G, from, o);
export const backTimes = (G, to, o) => CUR.backTimes(G, to, o);
export const zones = (G, least = 150) => CUR.zonesG(G, least);
export const ZONES_LEAST = 2;
export function solve(plan, world, { extras = {} } = {}) { return CUR.prove(plan, world, { cell: 1, extras }); }

// lays one world the way the page does; returns everything (the attempt the page takes, proved again on 1 m)
export async function layWorld(g, mods, seed, band) {
  const [CU, GD, SH, FO] = mods, { world: w, scene } = g.build(seed, band);
  const shells = SH.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }), garden = GD.layGarden(w, seed, band, shells);
  const foes = FO.createFoes(scene, w, { seed }, {});
  const hooks = foes.hooks.map((h) => ({ x: h.x, z: h.z })), extras = { garden, shells, hooks };
  const t0 = performance.now(), plan = CU.layBand(w, seed, band, extras), layMs = performance.now() - t0, attempt = plan.attempt, res = solve(plan, w, { extras });
  const homes = [...foes.biters.filter((b) => !b.pack).map((b) => ({ kind: 'biter', home: b.home })), ...foes.packs.map((p) => ({ kind: 'pack', home: p.home })), ...foes.leeches.map((l) => ({ kind: 'leech', home: l.home })), ...foes.anglers.map((a) => ({ kind: 'angler', home: a.home })), ...foes.mines.map((m) => ({ kind: 'drifter', home: m.home }))];
  const moved = CU.moveHomes(plan, w, homes, seed);
  // hunters' homes still in or by a current after they were moved (CURRENTS.home), and what else lies in moving water
  const f = plan.field, inWater = (x, z, r) => { for (let a = 0; a < 12; a++) { const t = (a / 12) * Math.PI * 2; if (f.at(x + Math.sin(t) * r, z + Math.cos(t) * r).k > 0.02) return true; } return f.at(x, z).k > 0.02; };
  const stillWet = homes.filter((h) => inWater(h.home.x, h.home.z, 3)).map((h) => h.kind);
  return { w, scene, foes, garden, shells, extras, plan, res, attempt, moved, stillWet, layMs };
}

// a fish that ignores the water: it swims straight at a point at its own speed and is carried (carry, with its length); seconds to get into `goal` cells
export function ignorer(plan, w, G, from, target, goal, segs, s = SPEED.plain, most = 120) {
  const o = {}; let x = from[0], z = from[1]; const dt = 0.05;
  for (let t = 0; t < most; t += dt) {
    if (goal[G.idx(x, z)]) return t;
    const dx = w.wrap(target[0] - x), dz = w.wrap(target[1] - z), d = Math.hypot(dx, dz) || 1, ox = (dx / d) * s, oz = (dz / d) * s;
    const c = CUR.carry(plan.field, x, z, ox, oz, segs, o); x += (ox + c.x) * dt; z += (oz + c.z) * dt;
  }
  return Infinity;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), flag = (f, d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, has = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
  const band = +flag('--band', 1), measure = +flag('--measure', 0), json = flag('--json', null), ref = flag('--ref', null), seedsArg = flag('--seeds', null), each = has('--each'), worlds = +(args[0] || 300);
  const seeds = seedsArg ? seedsArg.split(',').map(Number) : Array.from({ length: worlds }, (_, i) => i + 1);
  const g = await load(ref ? { ref } : {}), mods = await Promise.all(['currents.js', 'garden.js', 'shells.js', 'foes.js'].map(g.mod)), CU = mods[0];
  const relaid = [], failed = [], zoneN = [], zoneNoEye = [], counts = { weak: [], strong: [] }, movedK = {}, forms = {}, lay = [], wet = []; let movedW = 0;
  const M = { up: { ride: [], plain: [], sprint: [], oars5: [], oars: [], len: [] }, to: [], toStill: [], backOars: [], backFive: [], backSprint: [], backRound: [], zoneBack: [], zoneWorst: [], eye: [], eyeOut: [], zoneOdd: [],
    cross20: 0, crossRound20: 0, crossStrong20: 0, crossBest: [], crossN: [], forced: 0, ride: 0, rideGain: [], read10: [], read26: [], ign10: [], ign26: [], still: [], fed: [] };
  const dump = [];
  for (const seed of seeds) {
    const L = await layWorld(g, mods, seed, band), { res, plan, attempt, moved } = L;
    if (attempt) relaid.push(attempt); if (!res.ok) failed.push(`world ${seed}: ${res.fail.join('; ')}`);
    zoneN.push(plan.zones.n); zoneNoEye.push(plan.zones.real ?? (plan.zones.n - (plan.spring && plan.zones.lab[Math.floor(plan.spring.z / plan.zones.cell) * plan.zones.N + Math.floor(plan.spring.x / plan.zones.cell)] >= 0 ? 1 : 0))); counts.weak.push(plan.list.filter((c) => c.tier === 'weak').length); counts.strong.push(plan.list.filter((c) => c.tier === 'strong').length);
    forms[plan.form || 'trial'] = (forms[plan.form || 'trial'] || 0) + 1; lay.push(L.layMs); wet.push(L.stillWet.length); M.fed.push(`${res.fed}/${res.foods}`);
    if (moved.length) { movedW++; for (const m of moved) movedK[m.kind] = (movedK[m.kind] || 0) + 1; }
    const R = CUR.routes(plan, L.w, res.G, L.extras), G = res.G;
    const xs = R.crossings.filter((c) => c.kind !== 'bonus'), bestSave = Math.max(...xs.map((c) => c.save)), bestFinite = Math.max(...xs.filter((c) => isFinite(c.save)).map((c) => c.save), -Infinity), bestStrong = Math.max(...xs.filter((c) => c.tier === 'strong').map((c) => c.strongSave), -Infinity); // (the bonus spring's eye has no way round by design: left out)
    if (bestSave >= 20) M.cross20++; if (bestFinite >= 20) M.crossRound20++; if (bestStrong >= 20) M.crossStrong20++; if (xs.some((c) => !isFinite(c.save))) M.forced++; M.crossBest.push(bestFinite); M.crossN.push(xs.filter((c) => c.save >= 20).length);
    if (R.rides.length) { M.ride++; M.rideGain.push(Math.min(...R.rides.map((r) => r.t / r.still))); }
    if (each) console.log(`world ${seed}: ${plan.form || 'trial'} attempt ${attempt}, ${plan.list.length} currents (${counts.weak.at(-1)} weak, ${counts.strong.at(-1)} strong), ${zoneNoEye.at(-1)} zones (${plan.zones.n} with the eye), best crossing saves ${bestSave === Infinity ? 'all (no way round)' : bestSave.toFixed(0) + ' m'}${bestStrong > -Infinity ? `, across strong water ${bestStrong === Infinity ? 'all' : bestStrong.toFixed(0) + ' m'}` : ''}, rides ${R.rides.map((r) => `${r.id} from ${r.from} ${(r.t / r.still).toFixed(2)}`).join(' ') || 'none'}, swarms fed ${res.fed}/${res.foods}, homes still wet ${L.stillWet.join(',') || 0}, laid in ${L.layMs.toFixed(0)} ms: ${res.ok ? 'proved' : res.fail.join('; ')}${moved.length ? `; moved ${moved.map((m) => m.kind)}` : ''}`);
    if (json) dump.push({ seed, tag: ref ? `the trial (${ref})` : 'Currents 2', form: plan.form || 'trial', size: L.w.size, spawn: [L.w.spawn.x, L.w.spawn.z], goal: [L.w.goal.x, L.w.goal.z], rift: { x: L.w.rift.x, z: L.w.rift.z, tx: L.w.rift.tx, tz: L.w.rift.tz, half: L.w.rift.half },
      list: plan.list.map((c) => ({ kind: c.kind, tier: c.tier, half: c.half, pts: c.pts, x: c.x, z: c.z, r0: c.r0, r1: c.r1, wants: c.wants, id: c.id, end: c.end })), garden: L.garden && [L.garden.x, L.garden.z, L.garden.R],
      needs: CUR.needs(L.w, L.extras).map((p) => [p.x, p.z, p.kind]), zones: Array.from(res.Z.lab).map((l) => res.Z.big.findIndex((z) => z.id === l)), N: G.N, nz: plan.zones.n, ok: res.ok,
      rides: R.rides, crossings: R.crossings.map((c) => ({ ...c, save: isFinite(c.save) ? c.save : null, strongSave: isFinite(c.strongSave) ? c.strongSave : null, round: isFinite(c.round) ? c.round : null })), wants: plan.wants });
    if (M.read10.length < measure && res.ok) {
      const S = [G.idx(L.w.spawn.x, L.w.spawn.z)], Rc = res.riftCells, min = (t, cs) => { let m = Infinity; for (const c of cs) if (t[c] < m) m = t[c]; return m; }, wants = plan.wants || 12;
      const still = min(reach(G, S, { s: SPEED.plain, flow: false }), Rc); M.still.push(still);
      M.read10.push(min(reach(G, S, { s: SPEED.plain, grip: 10 < wants ? CUR.CURRENTS.strong.short : 1 }), Rc)); M.read26.push(min(reach(G, S, { s: SPEED.plain, grip: 26 < wants ? CUR.CURRENTS.strong.short : 1 }), Rc));
      const goal = new Uint8Array(G.N * G.N); for (const c of Rc) goal[c] = 1;
      let tc = null, td = Infinity; for (const c of Rc) { const [x, z] = G.at(c), d = Math.hypot(L.w.wrap(x - L.w.spawn.x), L.w.wrap(z - L.w.spawn.z)); if (d < td) { td = d; tc = [x, z]; } }
      M.ign10.push(ignorer(plan, L.w, G, [L.w.spawn.x, L.w.spawn.z], tc, goal, 10)); M.ign26.push(ignorer(plan, L.w, G, [L.w.spawn.x, L.w.spawn.z], tc, goal, 26));
      // the trial's own measures
      M.to.push(res.ta); M.toStill.push(still);
      const near = []; for (let c = 0; c < G.N * G.N; c++) { const [x, z] = G.at(c); if (Math.hypot(L.w.wrap(x - L.w.spawn.x), L.w.wrap(z - L.w.spawn.z)) < 12) near.push(c); }
      const gx = L.w.goal.x, gz = L.w.goal.z, ux = L.w.wrap(L.w.spawn.x - gx), uz = L.w.wrap(L.w.spawn.z - gz), ul = Math.hypot(ux, uz), from = [G.idx(gx + (ux / ul) * 30, gz + (uz / ul) * 30)];
      const back = (s) => min(reach(G, from, { s, noStrong: true }), near);
      M.backOars.push(back(SPEED.oars)); M.backFive.push(back(SPEED.oarsFive)); M.backSprint.push(back(SPEED.sprint)); M.backRound.push(back(SPEED.plain));
      const bt = backTimes(G, res.home, { s: SPEED.plain, noStrong: true });
      const eyeId = plan.spring ? res.Z.lab[G.idx(plan.spring.x, plan.spring.z)] : -2, into = reach(G, S, { s: SPEED.oarsSprint, grip: CUR.CURRENTS.strong.short }); // (the bonus spring's eye is left out: it is left with the water, through strong water, by design)
      let worst = 0; for (const z of res.Z.big) { if (z.id === res.Z.lab[S[0]] || z.id === eyeId) continue; const c = z.cells.reduce((b, q) => (bt[q] < bt[b] || !isFinite(bt[b]) ? q : b), z.cells[Math.floor(z.cells.length / 2)]); // (the zone's cell nearest the way home, when its middle cell is one the water carries away)
        const mid = z.cells[Math.floor(z.cells.length / 2)], t = isFinite(bt[mid]) ? bt[mid] : bt[c]; if (!isFinite(t)) M.zoneOdd.push(`world ${seed}: a zone (${G.at(mid).map(Math.round)}) ${isFinite(into[mid]) ? 'is reached by the shortest fish but' : 'is not reached by the shortest fish and'} has no plain way home`); /* (a middle cell in the faint edge of strong water is carried out of it, rule (c)'s exception: its zone's nearest cell is measured instead) */ M.zoneBack.push(t); worst = Math.max(worst, t); } M.zoneWorst.push(worst);
      if (res.d) { M.eye.push(res.d.long); M.eyeOut.push(res.d.out); }
      { const c = plan.list.filter((q) => q.tier === 'weak').sort((a, b) => b.len - a.len)[0], at = (d) => { let acc = 0; for (let i = 1; i < c.pts.length; i++) { const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az); if (acc + l >= d) { const k = (d - acc) / l; return G.idx(ax + (bx - ax) * k, az + (bz - az) * k); } acc += l; } return G.idx(...c.pts.at(-1)); };
        const head = at(6), mouth = at(c.len - 6), up = (sp) => reach(G, [mouth], { s: sp, noStrong: true })[head];
        M.up.len.push(c.len - 12); M.up.ride.push(reach(G, [head], { s: SPEED.plain, noStrong: true })[mouth]); M.up.plain.push(up(SPEED.plain)); M.up.sprint.push(up(SPEED.sprint)); M.up.oars5.push(up(SPEED.oarsFive)); M.up.oars.push(up(SPEED.oars)); }
    }
    L.foes.dispose(); L.w.dispose();
  }
  const q = (a) => { const s = [...a].filter(isFinite).sort((x, y) => x - y); return s.length ? `${s[0].toFixed(1)} / ${s[Math.floor(s.length / 2)].toFixed(1)} / ${s.at(-1).toFixed(1)}${s.length < a.length ? ` (${a.length - s.length} never)` : ''}` : 'none'; }, qi = (a) => { const s = [...a].sort((x, y) => x - y); return `${s[0]} / ${s[Math.floor(s.length / 2)]} / ${s.at(-1)}`; };
  const n = seeds.length, pc = (k) => `${k} of ${n} (${Math.round((100 * k) / n)}%)`;
  console.log(`band ${band + 1}, ${n} worlds${ref ? ` (layout as at ${ref})` : ''}: every rule (a) to (f) held on a 1 m grid in ${n - failed.length}; not held: ${failed.length}; forms taken ${JSON.stringify(forms)}; laid again in ${relaid.length} (the attempt taken, least / median / most: ${qi(relaid.length ? relaid : [0])})`);
  console.log(`zones, the bonus spring's eye left out (least / median / most): ${qi(zoneNoEye)}; in 5 to 7: ${pc(zoneNoEye.filter((z) => z >= 5 && z <= 7).length)}; counting the eye where it is a zone (150 m2 or more): ${qi(zoneN)}; weak currents ${qi(counts.weak)}; strong ${qi(counts.strong)}`);
  console.log(`a crossing from the start (to the garden, the station, a swarm or the keeper) that saves 20 m or more against going round: ${pc(M.cross20)}; of them with a way round that exists (no current entered, over the rift allowed): ${pc(M.crossRound20)}; places behind moving water with no way round at all, in ${M.forced} worlds; across strong water (the reach): ${pc(M.crossStrong20)}; best saving with a way round, per world ${q(M.crossBest)} m; places a world saves 20 m or more to ${qi(M.crossN)}`);
  console.log(`a ride (a current from beside a place the dive needs to the rift, in ${CUR.CURRENTS.ride.gain} or less of a plain swim's time): ${pc(M.ride)}; best ride's share of the swim's time ${q(M.rideGain)}`);
  console.log(`hunters' homes moved in ${movedW} worlds: ${JSON.stringify(movedK)}; homes still within 3 m of moving water after moving: ${wet.reduce((a, b) => a + b, 0)}; swarms reached and left without strong water ${[...new Set(M.fed)].join(', ')}`);
  console.log(`laying a band (ms, least / median / most): ${q(lay)}`);
  if (measure) {
    console.log(`measured over ${M.read10.length} worlds (seconds, least / median / most; a point fish at a plain swim on a 1 m grid):`);
    console.log(`  start to the rift, currents off (still water):             ${q(M.still)}`);
    console.log(`  start to the rift, on, a fish that reads them, 10 segments: ${q(M.read10)}`);
    console.log(`  start to the rift, on, a fish that reads them, 26 segments: ${q(M.read26)}`);
    console.log(`  start to the rift, on, a fish that ignores them, 10 segments: ${q(M.ign10)}`);
    console.log(`  start to the rift, on, a fish that ignores them, 26 segments: ${q(M.ign26)}`);
    console.log(`  (the trial's) start to the rift, plain swim, no strong water: ${q(M.to)}`);
    console.log(`  back, rift's side to start's side, oars (5 voices, no drive): ${q(M.backFive)}; oars (5 voices, 8 drive) ${q(M.backOars)}; sprint ${q(M.backSprint)}; plain swim (round) ${q(M.backRound)}`);
    console.log(`  the longest weak current, head to mouth (${q(M.up.len)} m): with the water at a plain swim ${q(M.up.ride)}; back up it, mouth to head: oars (5 voices) ${q(M.up.oars5)}, oars (5 voices, 8 drive) ${q(M.up.oars)}, sprint ${q(M.up.sprint)}, plain swim (round) ${q(M.up.plain)}`);
    console.log(`  shortest fish, no stamina, from the middle of every zone (the bonus spring's eye left out) back to the start's zone: ${q(M.zoneBack)} (worst per world ${q(M.zoneWorst)}); unreachable: ${M.zoneBack.filter((x) => !isFinite(x)).length}`);
    if (M.zoneOdd.length) console.log(`  ${M.zoneOdd.join('; ')}`);
    console.log(`  into the bonus spring's eye, long body, oars and sprint: ${q(M.eye)}; out of it to the start's zone at a plain swim: ${q(M.eyeOut)}`);
  }
  if (json) fs.writeFileSync(json, JSON.stringify(dump));
  console.log(failed.length ? failed.slice(0, 20).join('\n') : 'all held');
  process.exit(failed.length ? 1 : 0);
}
