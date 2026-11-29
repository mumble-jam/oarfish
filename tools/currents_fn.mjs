// The currents' solver (game/currents.js; the owner's brief of 29 Nov, BATCH 2, a trial on the 2nd band). Pure, in Node, no browser.
//   node tools/currents_fn.mjs [worlds] [--band 1] [--measure n] [--each] [--json file]
// For every world it lays the band's currents as the game does (layCurrents, with the garden, the shells and the hooks as the game lays them)
// and PROVES, on a 1 m grid of the band (a fish moves from a cell to any of its eight neighbours if it can make way that way through the water
// there, steering against any drift across: |the water across| <= its own speed, and its speed along plus the water's along > 0.25 m/s):
//   (a) the rift is reached from the start at a plain swim (3.3 m/s: no oars, no sprint) without ever entering strong water;
//   (b) every cell a fish can get INTO at the shortest length (MIN_SEGS, so a strong current's upstream push counts `short`), with the oars and a
//       sprint at their best (13.8 m/s), gets back to the start's zone at a plain swim with no stamina, from wherever it is;
//   (c) none of the ways (a) and (b) need enters strong water (a cell in strong water itself is let out the way the water goes);
//   (d) the bonus spring's eye is reached from the start by a body as long as it wants, with the oars and a sprint, and NOT by the shortest
//       body, nor by a sprint alone, nor by the oars alone; and it is left at a plain swim back to the start's zone.
// A world that fails is laid again (CURRENTS.tries, a new attempt number for the same run); it says how often.
// Zones: the band's free water cut by every current (and by the rift and the Shearer's ground), pieces of 150 m2 or more.
// --measure n: over n worlds, quickest times on the grid (a point fish steered along the quickest way, Dijkstra over the cells: an ideal
// steersman, not the rig) for: start to rift with and without currents; back from the rift's side to the start's side by the oars, by a sprint,
// and at a plain swim (round); and the shortest fish with no stamina from the middle of every zone back to the start's zone.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';
import fs from 'node:fs';

export const SPEED = { plain: 3.3, sprint: 6.4, oars: 3.3 * 2.15, oarsSprint: 6.4 * 2.15, oarsFive: 3.3 * 1.75 }; // rig.js SPEED, main.js OARS: five voices and eight drive

export function grid(plan, world, cell = 1) {
  const N = Math.round(world.size / cell), f = plan.field, U = new Float32Array(N * N * 2), K = new Float32Array(N * N), T = new Uint8Array(N * N), wall = new Uint8Array(N * N), rift = new Uint8Array(N * N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const x = (i + 0.5) * cell, z = (j + 0.5) * cell, w = f.at(x, z), c = j * N + i;
    U[c * 2] = w.x; U[c * 2 + 1] = w.z; K[c] = w.k; T[c] = w.tier === 'strong' ? 2 : w.tier ? 1 : 0;
    const R = world.rift.in(x, z) > -4 || Math.hypot(world.wrap(x - world.goal.x), world.wrap(z - world.goal.z)) < 20; rift[c] = R ? 1 : 0;
    wall[c] = (w.inside || w.k > 0.08 ? 1 : 0) | (R ? 2 : 0);
  }
  return { N, cell, U, K, T, wall, rift, idx: (x, z) => { const i = ((Math.floor(x / cell) % N) + N) % N, j = ((Math.floor(z / cell) % N) + N) % N; return j * N + i; } };
}
// 32 ways out of a cell (to 3 cells off), so that a fish carried in fast water can follow it within a few degrees of any heading
const NB = [[1, 0], [1, 1], [2, 1], [3, 1], [3, 2]].flatMap(([a, b]) => { const o = []; for (const [p, q] of [[a, b], [b, a]]) for (const sx of [1, -1]) for (const sz of [1, -1]) o.push([p * sx, q * sz]); return o; }).filter((v, i, A) => A.findIndex((w) => w[0] === v[0] && w[1] === v[1]) === i).map(([a, b]) => { const l = Math.hypot(a, b); return [a, b, a / l, b / l, l]; });
// how fast a fish of own speed s makes way along (dx, dz) in water (ux, uz); 0 if it cannot. strongShort: its upstream push counts that much
function way(s, ux, uz, dx, dz, strong, grip) {
  const ua = ux * dx + uz * dz, upx = ux - ua * dx, upz = uz - ua * dz, across = Math.hypot(upx, upz);
  let se = s; if (strong && grip < 1) { const sp = Math.hypot(ux, uz) || 1; if ((dx * ux + dz * uz) / sp < 0) se = s * grip; }
  if (across > se) return 0; const v = Math.sqrt(se * se - across * across) + ua; return v > 0.25 ? v : 0;
}
// quickest times from a set of cells (Dijkstra). o: { s, grip, noStrong, flow (false: still water) }
export function reach(G, from, o) {
  const { N, U, T } = G, t = new Float64Array(N * N).fill(Infinity), heap = [];
  const push = (c, v) => { heap.push([v, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (const c of from) { t[c] = 0; push(c, 0); }
  while (heap.length) {
    const [v, c] = pop(); if (v > t[c]) continue;
    const i = c % N, j = (c - i) / N;
    for (const [a, b, dx, dz, l] of NB) {
      const n = (((j + b) % N + N) % N) * N + (((i + a) % N + N) % N);
      const m = (((j + Math.trunc(b / 2)) % N + N) % N) * N + (((i + Math.trunc(a / 2)) % N + N) % N);
      if (o.noStrong && (T[n] === 2 || T[m] === 2) && T[c] !== 2) continue; // into strong water: not on a way that must not need it
      const ux = o.flow === false ? 0 : (U[c * 2] + U[n * 2]) / 2, uz = o.flow === false ? 0 : (U[c * 2 + 1] + U[n * 2 + 1]) / 2;
      const sp = way(o.s, ux, uz, dx, dz, T[c] === 2 || T[n] === 2, o.grip ?? 1); if (!sp) continue;
      const nv = v + (l * G.cell) / sp; if (nv < t[n]) { t[n] = nv; push(n, nv); }
    }
  }
  return t;
}
export function zones(G, least = 150) {
  const { N, wall } = G, lab = new Int32Array(N * N).fill(-1), list = [];
  for (let c0 = 0; c0 < N * N; c0++) {
    if (wall[c0] || lab[c0] >= 0) continue;
    const q = [c0], cells = []; lab[c0] = list.length;
    while (q.length) { const c = q.pop(); cells.push(c); const i = c % N, j = (c - i) / N;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (((j + b) % N + N) % N) * N + (((i + a) % N + N) % N); if (!wall[n] && lab[n] < 0) { lab[n] = list.length; q.push(n); } } }
    list.push(cells);
  }
  const big = list.map((cells, id) => ({ id, cells, area: cells.length * G.cell * G.cell })).filter((z) => z.area >= least);
  return { lab, big };
}

export const ZONES_LEAST = 2; // a world that is not cut into at least this many zones is laid again
export function solve(plan, world, { segsShort = 4 } = {}) {
  const G = grid(plan, world), S0 = world.spawn, start = [G.idx(S0.x, S0.z)], fail = [];
  const riftCells = []; for (let c = 0; c < G.N * G.N; c++) if (G.rift[c]) riftCells.push(c);
  const Z = zones(G), startZone = Z.lab[start[0]], home = []; for (let c = 0; c < G.N * G.N; c++) if (Z.lab[c] === startZone) home.push(c);
  // (a) the rift at a plain swim, no strong water
  const a = reach(G, start, { s: SPEED.plain, noStrong: true }); const ta = Math.min(...riftCells.map((c) => a[c]));
  if (!isFinite(ta)) fail.push('(a) the rift cannot be reached at a plain swim without strong water');
  // (b)+(c): everything the shortest fish can get into, at its best; then back to the start's zone at a plain swim. Backward search: the cells
  // from which home can be reached = reach on the reversed moves; done directly as one search per... too many: instead, search from home on the
  // REVERSED field (a move c->n in the reversed field is n->c in the real one)
  const into = reach(G, start, { s: SPEED.oarsSprint, grip: 0.55 });
  const back = backTimes(G, home, { s: SPEED.plain, noStrong: true }), backAny = backTimes(G, home, { s: SPEED.plain });
  let trapped = 0, needStrong = 0, firstTrap = null;
  for (let c = 0; c < G.N * G.N; c++) { if (!isFinite(into[c])) continue;
    if (G.T[c] === 2) { if (!isFinite(backAny[c])) { trapped++; firstTrap ??= c; } continue; } // in strong water itself: let out the way it goes
    if (!isFinite(back[c])) { if (isFinite(backAny[c])) needStrong++; else { trapped++; firstTrap ??= c; } } }
  if (trapped) fail.push(`(b) ${trapped} cells the shortest fish can get into have no way back at a plain swim (first at ${firstTrap % G.N}, ${Math.floor(firstTrap / G.N)})`);
  if (needStrong) fail.push(`(c) from ${needStrong} cells the way back needs strong water`);
  // (d) the bonus spring's eye
  let d = null;
  if (!plan.spring) fail.push('(d) no bonus spring was laid');
  else {
    const eye = []; const sp = plan.spring; for (let c = 0; c < G.N * G.N; c++) { const i = c % G.N, j = (c - i) / G.N; if (Math.hypot(G.cell * (i + 0.5) - sp.x, G.cell * (j + 0.5) - sp.z) < sp.r0 - 1.2) eye.push(c); }
    const best = (t) => Math.min(...eye.map((c) => t[c]));
    const long = best(reach(G, start, { s: SPEED.oarsSprint, grip: 1 })), short = best(into), sprint = best(reach(G, start, { s: SPEED.sprint, grip: 1 })), oars = best(reach(G, start, { s: SPEED.oars, grip: 1 }));
    const out = Math.min(...eye.map((c) => backAny[c])); // (out of the eye is through the ring: with the water)
    d = { long, short, sprint, oars, out };
    if (!isFinite(long)) fail.push('(d) the eye cannot be reached even by a long fish with the oars and a sprint');
    if (isFinite(short)) fail.push('(d) the shortest fish gets into the eye');
    if (isFinite(sprint)) fail.push('(d) a sprint alone gets into the eye');
    if (isFinite(oars)) fail.push('(d) the oars without a sprint get into the eye');
    if (!isFinite(out)) fail.push('(d) the eye is not left with the water');
  }
  if (plan.zones && plan.zones.n < ZONES_LEAST) fail.push(`(e) only ${plan.zones.n} zones`);
  return { ok: !fail.length, fail, G, Z, ta, startZone, d, home, riftCells };
}
// times to reach `to` from every cell (the moves run backwards): a move c->n counts if the fish can make way from c to n
export function backTimes(G, to, o) {
  const { N, U, T } = G, t = new Float64Array(N * N).fill(Infinity), heap = [];
  const push = (c, v) => { heap.push([v, c]); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  for (const c of to) { t[c] = 0; push(c, 0); }
  while (heap.length) {
    const [v, n] = pop(); if (v > t[n]) continue;
    const i = n % N, j = (n - i) / N;
    for (const [a, b, dx, dz, l] of NB) { // the cell c that steps INTO n by (a, b): c = n - (a, b)
      const c = (((j - b) % N + N) % N) * N + (((i - a) % N + N) % N);
      const m = (((j - Math.trunc(b / 2)) % N + N) % N) * N + (((i - Math.trunc(a / 2)) % N + N) % N);
      if (o.noStrong && (T[n] === 2 || T[m] === 2) && T[c] !== 2) continue;
      if (o.noStrong && T[c] === 2) continue; // (c): a way that starts outside strong water does not pass through it
      const ux = (U[c * 2] + U[n * 2]) / 2, uz = (U[c * 2 + 1] + U[n * 2 + 1]) / 2;
      const sp = way(o.s, ux, uz, dx, dz, T[c] === 2 || T[n] === 2, o.grip ?? 1); if (!sp) continue;
      const nv = v + (l * G.cell) / sp; if (nv < t[c]) { t[c] = nv; push(c, nv); }
    }
  }
  return t;
}

// lays one world the way the game does, again until it solves; returns everything
export async function layWorld(g, mods, seed, band) {
  const [CU, GD, SH, FO] = mods, { world: w, scene } = g.build(seed, band);
  const shells = SH.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }), garden = GD.layGarden(w, seed, band, shells);
  const foes = FO.createFoes(scene, w, { seed }, {});
  const hooks = foes.hooks.map((h) => ({ x: h.x, z: h.z }));
  const plan = CU.layBand(w, seed, band, { garden, shells, hooks }), attempt = plan.attempt, res = solve(plan, w); // the attempt the page takes, proved
  const homes = [...foes.biters.filter((b) => !b.pack).map((b) => ({ kind: 'biter', home: b.home })), ...foes.packs.map((p) => ({ kind: 'pack', home: p.home })), ...foes.leeches.map((l) => ({ kind: 'leech', home: l.home })), ...foes.anglers.map((a) => ({ kind: 'angler', home: a.home })), ...foes.mines.map((m) => ({ kind: 'drifter', home: m.home }))];
  const moved = CU.moveHomes(plan, w, homes, seed);
  return { w, scene, foes, garden, shells, plan, res, attempt, moved };
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), flag = (f, d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, has = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
  const band = +flag('--band', 1), measure = +flag('--measure', 0), json = flag('--json', null), each = has('--each'), worlds = +(args[0] || 300);
  const g = await load(), mods = await Promise.all(['currents.js', 'garden.js', 'shells.js', 'foes.js'].map(g.mod)), CU = mods[0];
  const rows = [], relaid = [], failed = [], zoneN = [], counts = { weak: [], strong: [] }, movedK = {}; let movedW = 0;
  const M = { up: { ride: [], plain: [], sprint: [], oars5: [], oars: [], len: [] }, to: [], toStill: [], backOars: [], backFive: [], backSprint: [], backRound: [], zoneBack: [], zoneWorst: [], eye: [], eyeOut: [], kitefin: null };
  const dump = [];
  for (let seed = 1; seed <= worlds; seed++) {
    const L = await layWorld(g, mods, seed, band), { res, plan, attempt, moved } = L;
    if (attempt) relaid.push(attempt); if (!res.ok) failed.push(`world ${seed}: ${res.fail.join('; ')}`);
    zoneN.push(plan.zones.n); counts.weak.push(plan.list.filter((c) => c.tier === 'weak').length); counts.strong.push(plan.list.filter((c) => c.tier === 'strong').length);
    if (moved.length) { movedW++; for (const m of moved) movedK[m.kind] = (movedK[m.kind] || 0) + 1; }
    if (each) console.log(`world ${seed}: attempt ${attempt}, ${plan.list.length} currents (${counts.weak.at(-1)} weak, ${counts.strong.at(-1)} strong), ${plan.zones.n} zones, ${res.ok ? 'ok' : res.fail.join('; ')}${moved.length ? `, moved ${moved.map((m) => m.kind)}` : ''}`);
    if (json && seed <= 6) dump.push({ seed, size: L.w.size, spawn: [L.w.spawn.x, L.w.spawn.z], goal: [L.w.goal.x, L.w.goal.z], rift: { x: L.w.rift.x, z: L.w.rift.z, tx: L.w.rift.tx, tz: L.w.rift.tz, half: L.w.rift.half },
      list: plan.list.map((c) => ({ kind: c.kind, tier: c.tier, half: c.half, pts: c.pts, x: c.x, z: c.z, r0: c.r0, r1: c.r1, wants: c.wants, id: c.id })), vents: plan.vents, garden: L.garden && [L.garden.x, L.garden.z, L.garden.R],
      zones: Array.from(res.Z.lab).map((l) => { const k = res.Z.big.findIndex((z) => z.id === l); return k; }), N: res.G.N, moved });
    if (seed <= measure && res.ok) {
      const G = res.G, S = [G.idx(L.w.spawn.x, L.w.spawn.z)], R = res.riftCells, min = (t, cs) => Math.min(...cs.map((c) => t[c]));
      M.to.push(res.ta); M.toStill.push(min(reach(G, S, { s: SPEED.plain, flow: false }), R));
      // back: from the rift's side (cells 6 m out from the Shearer's ground toward the start) to the start's side (within 12 m of the start)
      const near = []; for (let c = 0; c < G.N * G.N; c++) { const i = c % G.N, j = (c - i) / G.N; if (Math.hypot(L.w.wrap(i + 0.5 - L.w.spawn.x), L.w.wrap(j + 0.5 - L.w.spawn.z)) < 12) near.push(c); }
      const gx = L.w.goal.x, gz = L.w.goal.z, ux = L.w.wrap(L.w.spawn.x - gx), uz = L.w.wrap(L.w.spawn.z - gz), ul = Math.hypot(ux, uz), from = [G.idx(gx + (ux / ul) * 30, gz + (uz / ul) * 30)];
      const back = (s) => min(reach(G, from, { s, noStrong: true }), near);
      M.backOars.push(back(SPEED.oars)); M.backFive.push(back(SPEED.oarsFive)); M.backSprint.push(back(SPEED.sprint)); M.backRound.push(back(SPEED.plain));
      const bt = backTimes(G, res.home, { s: SPEED.plain, noStrong: true });
      let worst = 0; for (const z of res.Z.big) { if (z.id === res.startZone) continue; const c = z.cells[Math.floor(z.cells.length / 2)]; M.zoneBack.push(bt[c]); worst = Math.max(worst, bt[c]); } M.zoneWorst.push(worst);
      if (res.d) { M.eye.push(res.d.long); M.eyeOut.push(res.d.out); }
      // up the longest weak current, mouth to head (6 m in from each end), and down it with the water: the way back against it by the oars, by a
      // sprint, and at a plain swim (which cannot go up it, so goes round)
      { const c = plan.list.filter((q) => q.tier === 'weak').sort((a, b) => b.len - a.len)[0], at = (d) => { let acc = 0; for (let i = 1; i < c.pts.length; i++) { const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az); if (acc + l >= d) { const k = (d - acc) / l; return G.idx(ax + (bx - ax) * k, az + (bz - az) * k); } acc += l; } return G.idx(...c.pts.at(-1)); };
        const head = at(6), mouth = at(c.len - 6), up = (sp) => reach(G, [mouth], { s: sp, noStrong: true })[head];
        M.up.len.push(c.len - 12); M.up.ride.push(reach(G, [head], { s: SPEED.plain, noStrong: true })[mouth]); M.up.plain.push(up(SPEED.plain)); M.up.sprint.push(up(SPEED.sprint)); M.up.oars5.push(up(SPEED.oarsFive)); M.up.oars.push(up(SPEED.oars)); }
    }
    L.foes.dispose(); L.w.dispose();
  }
  const q = (a) => { const s = [...a].filter(isFinite).sort((x, y) => x - y); return s.length ? `${s[0].toFixed(1)} / ${s[Math.floor(s.length / 2)].toFixed(1)} / ${s.at(-1).toFixed(1)}` : 'none'; }, qi = (a) => { const s = [...a].sort((x, y) => x - y); return `${s[0]} / ${s[Math.floor(s.length / 2)]} / ${s.at(-1)}`; };
  console.log(`band ${band + 1}, ${worlds} worlds: all rules held in ${worlds - failed.length}; laid again in ${relaid.length} (the attempt taken, least / median / most: ${qi(relaid.length ? relaid : [0])}); not held: ${failed.length}`);
  console.log(`zones (least / median / most): ${qi(zoneN)}; weak currents ${qi(counts.weak)}; strong ${qi(counts.strong)} (the spring and its tail)`);
  console.log(`hunters' homes moved in ${movedW} worlds: ${JSON.stringify(movedK)}`);
  if (measure) {
    const n = M.to.length;
    console.log(`measured over ${n} worlds (seconds, least / median / most; a point fish on the quickest way over a 1 m grid):`);
    console.log(`  start to the rift, plain swim, with currents:   ${q(M.to)}`);
    console.log(`  start to the rift, plain swim, still water:     ${q(M.toStill)}`);
    console.log(`  back, rift's side to start's side, oars (5 voices, no drive): ${q(M.backFive)}`);
    console.log(`  back, oars (5 voices and 8 drive):              ${q(M.backOars)}`);
    console.log(`  back, sprint:                                   ${q(M.backSprint)}`);
    console.log(`  back, plain swim (round the currents):          ${q(M.backRound)}`);
    console.log(`  the longest weak current, head to mouth (${q(M.up.len)} m): with the water at a plain swim ${q(M.up.ride)}; back up it, mouth to head: oars (5 voices) ${q(M.up.oars5)}, oars (5 voices, 8 drive) ${q(M.up.oars)}, sprint ${q(M.up.sprint)}, plain swim (round) ${q(M.up.plain)}`);
    console.log(`  shortest fish, no stamina, from the middle of every zone back to the start's zone: ${q(M.zoneBack)} (worst per world ${q(M.zoneWorst)}); unreachable: ${M.zoneBack.filter((x) => !isFinite(x)).length}`);
    console.log(`  into the bonus spring's eye, long body, oars and sprint: ${q(M.eye)}; out of it to the start's zone at a plain swim: ${q(M.eyeOut)}`);
  }
  if (json) fs.writeFileSync(json, JSON.stringify(dump));
  console.log(failed.length ? failed.slice(0, 20).join('\n') : 'all held');
  process.exit(failed.length ? 1 : 0);
}
