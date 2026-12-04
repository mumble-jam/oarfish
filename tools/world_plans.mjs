// Scores many generated worlds, band by band, for picking the one to freeze (the owner's brief of 4 Dec, "the frozen world"): plain measures a
// level designer would want before hand-editing a descent. Node only, no browser: every band is built as the game builds it (tools/headless.mjs),
// without the nursery, and surveyed as tools/shot_map.mjs draws it (tools/plan_survey.mjs).
//   node tools/world_plans.mjs score <first> <last> <out.jsonl>     build and measure worlds first..last (one JSON line a world, appended, so a
//                                                                   stopped run goes on where it was with a higher <first>)
//   node tools/world_plans.mjs pick <in.jsonl> [<out.json>]          choose six candidate worlds and the best band of each kind, print the table
// What each measure means is written beside it in `measure` below, and in /home/claude/world-plans/README.md.
import fs from 'node:fs';
import { load } from './headless.mjs';
import { survey } from './plan_survey.mjs';

const CEIL = 15.5 - 1.5; // the highest a fish swims (world.ceiling, less what rig.js keeps under it)
const TALL = 2.6; // a solid standing less than this over the bed is swum over at the fish's usual height (3.3 m up, START_LIFT); taller turns it,
// or is risen over: the way below counts a metre over such a thing as `CLIMB` metres, and only what reaches the ceiling cannot be passed at all
const CLIMB = 4;
const EMPTY = 30; // a spot farther than this from anything that matters counts as empty water
const NAMES = ['The sunlight zone', 'The edge of light', 'The 3rd band', 'Deep twilight', 'The palace'];

// ---- a grid over the band: what blocks a swimming fish, and paths and clearance on it (1 m cells, wrapping as the band does)
function gridOf(w, s, S) {
  const N = S, blocked = new Uint8Array(N * N), wall = new Uint8Array(N * N), rift = new Uint8Array(N * N);
  const idx = (i, j) => ((j + N) % N) * N + ((i + N) % N);
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (w.rift && w.rift.in(i + 0.5, j + 0.5) > 0) rift[j * N + i] = 1;
  // 0 swum over; 1 stands in the way at the usual height (risen over at a cost); 2 reaches the ceiling (never passed)
  const stand = (c) => { const h = w.height(c.x, c.z); if (c.y !== undefined) return c.y - c.r < h + 3.5 ? (c.y + c.r > CEIL ? 2 : 1) : 0; if (c.top === undefined) return 2; return c.top - h > TALL ? (c.top > CEIL ? 2 : 1) : 0; };
  for (const c of w.solids) { const k = c.off ? 0 : stand(c); if (!k) continue; const r = c.r; for (let dj = -Math.ceil(r); dj <= Math.ceil(r); dj++) for (let di = -Math.ceil(r); di <= Math.ceil(r); di++) {
    const x = Math.floor(c.x) + di, z = Math.floor(c.z) + dj; if (Math.hypot(x + 0.5 - c.x, z + 0.5 - c.z) <= r + 0.35) { blocked[idx(x, z)] = 1; if (k === 2) wall[idx(x, z)] = 1; } } }
  return { N, blocked, wall, rift, idx };
}
// a heap for the two searches below
function heap() { const k = [], v = []; return { push(key, val) { k.push(key); v.push(val); let i = k.length - 1; while (i) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; } },
  pop() { const top = v[0], tk = k[0], lk = k.pop(), lv = v.pop(); if (k.length) { k[0] = lk; v[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; } } return [tk, top]; }, get size() { return k.length; } }; }
const STEPS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
// clearance: metres from each free cell to the nearest blocked one (chamfer distance; the rift counts as blocked)
function clearance(g) {
  const { N } = g, d = new Float64Array(N * N).fill(Infinity), h = heap();
  for (let c = 0; c < N * N; c++) if (g.blocked[c] || g.rift[c]) { d[c] = 0; h.push(0, c); }
  while (h.size) { const [k, c] = h.pop(); if (k > d[c]) continue; const i = c % N, j = (c - i) / N; for (const [di, dj, w] of STEPS) { const n = g.idx(i + di, j + dj); if (k + w < d[n]) { d[n] = k + w; h.push(k + w, n); } } }
  return d;
}
// the shortest swim from the start to the goal (a rift's edge, or near the palace gate), keeping `keep` metres off anything solid
function wayOf(g, clr, from, goal, keep = 0.9) {
  const { N } = g, d = new Float64Array(N * N).fill(Infinity), prev = new Int32Array(N * N).fill(-1), h = heap(), s0 = g.idx(Math.floor(from[0]), Math.floor(from[1]));
  const near0 = (c) => { const i = c % N, j = (c - i) / N, si = s0 % N, sj = (s0 - si) / N, di = Math.abs(i - si), dj = Math.abs(j - sj); return Math.min(di, N - di) < 4 && Math.min(dj, N - dj) < 4; }; // the start's own ground (the nest) is left by any way
  d[s0] = 0; h.push(0, s0); let end = -1;
  while (h.size) { const [k, c] = h.pop(); if (k > d[c]) continue; if (goal(c)) { end = c; break; } const i = c % N, j = (c - i) / N;
    for (const [di, dj, w] of STEPS) { const n = g.idx(i + di, j + dj), free = near0(n) || goal(n); if (g.wall[n] && !free) continue; const cost = w * (g.blocked[n] && !free ? CLIMB : clr[n] < keep && !free ? 2 : 1);
      if (k + cost < d[n]) { d[n] = k + cost; prev[n] = c; h.push(k + cost, n); } } }
  if (end < 0) return null; const path = []; let flat = 0, over = 0; for (let c = end; c >= 0; c = prev[c]) { path.push([(c % N) + 0.5, Math.floor(c / N) + 0.5]); if (prev[c] >= 0) { const a = c % N, b = prev[c] % N, st = a !== b && Math.floor(c / N) !== Math.floor(prev[c] / N) ? Math.SQRT2 : 1; flat += st; if (g.blocked[c] && !near0(c)) over += st; } } path.reverse();
  return { len: d[end], flat, over, path };
}
// narrow passes: free cells squeezed between solid things on two opposite sides (along one of four axes, both within `reach`), in groups
function passesOf(g, clr, reach = 3) {
  const { N } = g, pass = new Uint8Array(N * N), DIRS = [[1, 0], [0, 1], [1, 1], [1, -1]];
  const solidAt = (c) => g.blocked[c]; // only stonework and rock make a corridor; the rift's edge is open water on one side
  for (let c = 0; c < N * N; c++) { if (g.blocked[c] || g.rift[c] || clr[c] > reach) continue; const i = c % N, j = (c - i) / N;
    for (const [a, b] of DIRS) { let p = 0, q = 0; for (let t = 1; t <= reach * 2 && !(p && q); t++) { if (!p && solidAt(g.idx(i + a * t, j + b * t))) p = t; if (!q && solidAt(g.idx(i - a * t, j - b * t))) q = t; }
      if (p && q && p + q - 1 <= reach * 2 * (a && b ? 0.75 : 1)) { pass[c] = 1; break; } } }
  // groups of at least 4 cells: a pass; its width is the narrowest gap across it (twice the clearance at its middle)
  const seen = new Uint8Array(N * N), out = [];
  for (let c = 0; c < N * N; c++) { if (!pass[c] || seen[c]) continue; const stack = [c], cells = []; seen[c] = 1;
    while (stack.length) { const k = stack.pop(); cells.push(k); const i = k % N, j = (k - i) / N; for (const [di, dj] of STEPS) { const n = g.idx(i + di, j + dj); if (pass[n] && !seen[n]) { seen[n] = 1; stack.push(n); } } }
    if (cells.length < 4) continue; let wmax = 0, at = cells[0]; for (const k of cells) if (clr[k] > wmax) { wmax = clr[k]; at = k; }
    out.push({ x: (at % N) + 0.5, z: Math.floor(at / N) + 0.5, width: +(2 * wmax).toFixed(1), cells: cells.length }); }
  return out;
}

function measure(s, w, seed, band) {
  const S = s.size, wrap = (d) => d - S * Math.round(d / S), dist = (a, b) => Math.hypot(wrap(a[0] - b[0]), wrap(a[1] - b[1]));
  const g = gridOf(w, s, S), clr = clearance(g), start = s.spawn, last = band === 4, m = { seed, band };
  // ---- must-haves: what the band is meant to hold (counted against what most worlds hold: see `pick`)
  m.has = { goal: !!s.goal, keeper: band === 4 ? 1 : (s.keeper ? 1 : 0), puzzles: s.puzzles.length, fragments: s.fragments.length, shells: s.shells.length, mural: s.mural ? 1 : 0,
    jars: s.jars.length, swarms: s.swarms.length, garden: s.garden ? 1 : 0, stations: s.stations.length, landmark: s.landmark ? 1 : 0, landmarkEased: w.landmark?.eased || 0,
    bloom: s.bloom ? 1 : 0, quiet: s.quiet ? 3 : 0, rides: s.currents?.rides?.length || 0, spring: s.currents?.cache ? 1 : 0, hall: s.hall ? 1 : 0 };
  // ---- the way down: the shortest swim from the start (where every band is entered, from above too) to the rift's edge / the palace gate
  const goalCell = last ? ((c) => dist([(c % S) + 0.5, Math.floor(c / S) + 0.5], s.goal) < 4) : ((c) => g.rift[c] === 1);
  const way = wayOf(g, clr, start, goalCell);
  let straight = Infinity; if (way) { const e = way.path[way.path.length - 1]; straight = dist(start, e); }
  m.way = way ? { len: +way.flat.toFixed(1), cost: +way.len.toFixed(1), over: +way.over.toFixed(1), straight: +straight.toFixed(1), direct: +(straight / way.len).toFixed(3) } : null; // len: metres swum; over: of them, over stone that stands in the way at the usual height (risen over); direct: the straight line over the cost
  // what the way passes by: places, hunters and swarms within 8 m of it (a busy way is not a bad way: it is what the player meets)
  if (way) { const near = (p, r = 8) => way.path.some((q, i) => i % 2 === 0 && dist(q, p) < r);
    m.way.meets = { hunters: s.hunters.filter((h) => near(h)).length, swarms: s.swarms.filter((h) => near(h)).length, puzzles: s.puzzles.filter((q) => near([q.x, q.z])).length, landmark: s.landmark ? +Math.min(...way.path.map((q) => dist(q, [s.landmark.x, s.landmark.z]) - Math.max(...s.landmark.ground.map((c) => dist([c[0], c[1]], [s.landmark.x, s.landmark.z]) + c[2])))).toFixed(1) : null };
    // how open the straight line from the start to the rift is: the share of its metres with 3 m or more of free water to either side
    const e = way.path[way.path.length - 1], L = dist(start, e); let open = 0, n = 0; for (let t = 4; t < L - 2; t += 1) { const x = start[0] + wrap(e[0] - start[0]) * t / L, z = start[1] + wrap(e[1] - start[1]) * t / L; n++; if (clr[g.idx(Math.floor(x), Math.floor(z))] >= 3) open++; }
    m.way.open = n ? +(open / n).toFixed(3) : 1; } // the narrowest gap the shortest way goes through (half width)
  // ---- the keeper's ground against the rift: how far its middle is from the rift's, and where it sits on the line from the start
  if (s.keeper && !last) { const k = [s.keeper.x, s.keeper.z], gx = wrap(s.goal[0] - start[0]), gz = wrap(s.goal[1] - start[1]), L = Math.hypot(gx, gz), kx = wrap(k[0] - start[0]), kz = wrap(k[1] - start[1]);
    m.keeper = { r: s.keeper.r, fromRift: +dist(k, s.goal).toFixed(1), fromStart: +dist(k, start).toFixed(1), along: +((kx * gx + kz * gz) / L / L).toFixed(2), aside: +Math.abs((kx * gz - kz * gx) / L).toFixed(1), walks: s.keeper.walks }; }
  // ---- how spread the places of interest are
  const poi = [];
  const put = (kind, x, z) => poi.push({ kind, p: [x, z] });
  s.puzzles.forEach((q) => put('puzzle', q.x, q.z)); s.fragments.forEach((f) => put('fragment', ...f)); s.shells.forEach((f) => put('shell', ...f)); s.jars.forEach((f) => put('jar', ...f));
  s.stations.forEach((f) => put('station', ...f)); s.swarms.forEach((f) => put('swarm', f[0], f[1])); if (s.mural) put('mural', s.mural[0], s.mural[1]);
  if (s.landmark) put('landmark', s.landmark.x, s.landmark.z); if (s.garden) put('garden', s.garden.x, s.garden.z); if (s.bloom) put('bloom', s.bloom.x, s.bloom.z);
  if (s.quiet) { put('sand flat', s.quiet.sand[0], s.quiet.sand[1]); put('reef head', s.quiet.reef[0], s.quiet.reef[1]); put('kelp forest', ...s.quiet.kelp.mid); }
  if (s.keeper?.walks) put('keeper', s.keeper.x, s.keeper.z); put('goal', s.goal[0], s.goal[1]); put('start', ...start);
  const nn = poi.map((a, i) => Math.min(...poi.filter((b, j) => j !== i && !(a.kind === 'swarm' && b.kind === 'swarm')).map((b) => dist(a.p, b.p)))).sort((a, b) => a - b); // (two swarms may share a pen)
  let empty = 0, cells = 0, hole = 0, holeAt = null;
  for (let j = 1; j < S; j += 2) for (let i = 1; i < S; i += 2) { if (g.rift[g.idx(i, j)]) continue; cells++; const d = Math.min(...poi.map((q) => dist([i, j], q.p)));
    if (d > EMPTY) empty++; if (d > hole) { hole = d; holeAt = [i, j]; } }
  // the emptiest quarter: the four quarters of the square round the start, the share of each that is empty, the worst
  const quarter = [0, 0, 0, 0], qn = [0, 0, 0, 0];
  for (let j = 1; j < S; j += 3) for (let i = 1; i < S; i += 3) { if (g.rift[g.idx(i, j)]) continue; const q = (i < S / 2 ? 0 : 1) + (j < S / 2 ? 0 : 2); qn[q]++; if (Math.min(...poi.map((p) => dist([i, j], p.p))) > EMPTY) quarter[q]++; }
  const near6 = []; for (let i = 0; i < poi.length; i++) for (let j = i + 1; j < poi.length; j++) if (dist(poi[i].p, poi[j].p) < 6 && !(poi[i].kind === 'swarm' && poi[j].kind === 'swarm')) near6.push(`${poi[i].kind}+${poi[j].kind}`);
  m.spread = { n: poi.length, nnMin: +nn[0].toFixed(1), nnMedian: +nn[nn.length >> 1].toFixed(1), emptyShare: +(empty / cells).toFixed(3), worstQuarter: +Math.max(...quarter.map((v, k) => v / qn[k])).toFixed(3), hole: +hole.toFixed(1), holeAt, pileups: near6 };
  // ---- overlaps of claimed ground: two different places whose claimed circles overlap by more than half a metre
  const groups = []; { const byTag = new Map(); s.sites.forEach(([x, z, r], k) => { const tag = w.sites[k][3]; const key = tag && tag !== 'puzzle' ? tag : `site${k}`; if (!byTag.has(key)) byTag.set(key, []); byTag.get(key).push([x, z, r]); });
    // a puzzle's circles go together by the puzzle they stand round
    for (const [key, list] of byTag) groups.push({ key, list });
    if (s.garden) groups.push({ key: 'garden', list: [[s.garden.x, s.garden.z, s.garden.R]] }); if (s.keeper?.walks && !groups.some((G) => G.key === 'keeper')) groups.push({ key: 'keeper', list: [[s.keeper.x, s.keeper.z, s.keeper.r]] }); }
  let overlaps = 0; const overlapList = [];
  for (let a = 0; a < groups.length; a++) for (let b = a + 1; b < groups.length; b++) { if (/^site/.test(groups[a].key) && /^site/.test(groups[b].key)) continue; // two of the band's own ruins or pens may touch: they were laid together
    let worst = 0; for (const p of groups[a].list) for (const q of groups[b].list) worst = Math.max(worst, p[2] + q[2] - dist(p, q)); if (worst > 0.5) { overlaps++; overlapList.push(`${groups[a].key.replace(/\d+$/, '')}/${groups[b].key.replace(/\d+$/, '')} ${worst.toFixed(1)} m`); } }
  m.overlaps = { n: overlaps, list: overlapList.slice(0, 8) };
  // ---- the landmark: where it stands, how clear its surroundings are (free water in a ring 15 m wide round its ground), and on the 2nd band how much of the coiled ancestor a fish can reach
  if (s.landmark) { const L = s.landmark, c = [L.x, L.z], R = Math.max(...L.ground.map((q) => dist([q[0], q[1]], c) + q[2])), inSite = (p) => groups.some((G) => G.key !== 'landmark' && G.list.some((q) => dist(p, q) < q[2]));
    let free = 0, all = 0; for (let j = -R - 15; j <= R + 15; j += 1.5) for (let i = -R - 15; i <= R + 15; i += 1.5) { const d = Math.hypot(i, j); if (d < R || d > R + 15) continue; all++; const x = c[0] + i, z = c[1] + j, k = g.idx(Math.floor(x), Math.floor(z)); if (!g.blocked[k] && !g.rift[k] && !inSite([x, z])) free++; }
    m.landmark = { kind: L.name, fromStart: +dist(c, start).toFixed(1), fromRift: +dist(c, s.goal).toFixed(1), R: +R.toFixed(1), clear: +(free / all).toFixed(3), eased: w.landmark.eased || 0, y: +w.landmark.y.toFixed(2),
      seam: L.ground.some(([x, z, r]) => x - r < 0 || x + r > S || z - r < 0 || z + r > S) };
    if (band === 1) { m.landmark.reach = +(CEIL - w.landmark.y).toFixed(1); m.landmark.over = +(w.landmark.y + 21 - CEIL).toFixed(1); } } // the tower is 21 m: how much of it is under the fish's ceiling, how much above
  // ---- the 2nd band's currents
  if (s.currents) { const C = s.currents, len = (pts) => pts.slice(1).reduce((a, p, i) => a + dist(p, pts[i]), 0), streams = C.list.filter((c) => c.pts);
    const seg = (c) => c.pts.slice(1).map((p, i) => [c.pts[i], p]), crosses = (a, b) => { const o = (p, q, r) => Math.sign((q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])); return o(a[0], a[1], b[0]) !== o(a[0], a[1], b[1]) && o(b[0], b[1], a[0]) !== o(b[0], b[1], a[1]); };
    let crossings = 0; for (let a = 0; a < streams.length; a++) for (let b = a + 1; b < streams.length; b++) { let hit = false; for (const p of seg(streams[a])) { for (const q of seg(streams[b])) if (crosses(p, q, streams[a], streams[b])) { hit = true; break; } if (hit) break; } if (hit) crossings++; }
    const rides = C.rides.map((r) => { const c = C.list.find((k) => k.id === r.id); return { head: +dist([r.x, r.z], start).toFixed(1), len: c?.pts ? +len(c.pts).toFixed(0) : 0, end: c?.pts ? +dist(c.pts[c.pts.length - 1], s.goal).toFixed(0) : null }; });
    const spring = C.list.find((c) => c.kind === 'spring');
    m.currents = { streams: streams.length, weak: +streams.filter((c) => c.tier === 'weak').reduce((a, c) => a + len(c.pts), 0).toFixed(0), strong: +streams.filter((c) => c.tier === 'strong').reduce((a, c) => a + len(c.pts), 0).toFixed(0), crossings, zones: C.zones.n, rides,
      nearestRide: rides.length ? Math.min(...rides.map((r) => r.head)) : null, spring: spring ? { fromStart: +dist([spring.x, spring.z], start).toFixed(1), fromRift: +dist([spring.x, spring.z], s.goal).toFixed(1) } : null, wants: C.wants, attempt: C.attempt }; }
  // ---- corridors and narrow passes (between solid things; widths in metres)
  const P = passesOf(g, clr); m.passes = { n: P.length, under3: P.filter((p) => p.width < 3).length, narrowest: P.length ? Math.min(...P.map((p) => p.width)) : null, list: P.sort((a, b) => b.cells - a.cells).slice(0, 12) };
  // ---- the seam: places whose ground runs over the square's edge, and stonework cut by it (both make a plan harder to read and edit)
  const crossesEdge = ([x, z, r]) => x - r < 0 || x + r > S || z - r < 0 || z + r > S, straddle = [];
  if (s.landmark && m.landmark.seam) straddle.push('landmark'); if (s.garden && crossesEdge([s.garden.x, s.garden.z, s.garden.R])) straddle.push('garden'); if (s.bloom && crossesEdge([s.bloom.x, s.bloom.z, s.bloom.R])) straddle.push('bloom');
  if (s.quiet) { if (crossesEdge([s.quiet.sand[0], s.quiet.sand[1], s.quiet.sand.R])) straddle.push('sand flat'); if (crossesEdge([s.quiet.reef[0], s.quiet.reef[1], s.quiet.reef.R])) straddle.push('reef head'); if (crossesEdge([...s.quiet.kelp.mid, s.quiet.kelp.R])) straddle.push('kelp forest'); }
  if (s.keeper?.walks && crossesEdge([s.keeper.x, s.keeper.z, s.keeper.r])) straddle.push('keeper'); if (s.lines && s.lines.edge.some(([x, z]) => x < 0 || x > S || z < 0 || z > S)) straddle.push('rift');
  if (s.hall && crossesEdge(s.hall)) straddle.push('palace hall'); groups.filter((G) => /^site/.test(G.key) || G.key === 'puzzle').forEach((G) => { if (G.list.some(crossesEdge)) straddle.push('a ruin or puzzle'); });
  const cut = [...s.built, ...s.low].filter((f) => { let lo = Infinity, hi = -Infinity, lz = Infinity, hz = -Infinity; for (let i = 0; i < f.length; i += 2) { lo = Math.min(lo, f[i]); hi = Math.max(hi, f[i]); lz = Math.min(lz, f[i + 1]); hz = Math.max(hz, f[i + 1]); } return lo < 0 || hi > S || lz < 0 || hz > S; }).length;
  { const u = [...new Set(straddle)]; m.seam = { straddle: u, places: u.length, cut }; }
  // ---- the rift against the next band's arrival: the game puts a fish coming down at the next band's start (its middle), wherever the rift above was
  if (!last) m.riftOff = { fromMiddle: +dist(s.goal, start).toFixed(1), bearing: +Math.atan2(wrap(s.goal[0] - start[0]), wrap(s.goal[1] - start[1])).toFixed(2) };
  m.counts = { pieces: s.count.pieces, solids: s.count.solid, fish: s.count.fish };
  return m;
}

// ---- one number a band (0 to 100, higher better). Each part is a world's rank among all the worlds scored for that band (0 the worst of them,
// 1 the best), so the parts weigh alike whatever their units; the weights say what matters most. A must-have missing costs 30 on top.
const PARTS = {
  way: [20, (m) => (m.way ? m.way.open + 3 * m.way.direct : -9)], // a direct swim down, and the straight line to the rift open water (3 m clear either side)
  even: [25, (m) => -(m.spread.emptyShare + 0.5 * m.spread.worstQuarter + 0.02 * m.spread.pileups.length)], // little empty water, no empty quarter, no pile-ups
  overlap: [10, (m) => -m.overlaps.n], // no two places' claimed grounds overlapping
  seam: [10, (m) => -(m.seam.places + 0.02 * m.seam.cut)], // few places and little stonework over the square's edge
  passes: [10, (m) => -m.passes.under3], // few passes narrower than 3 m between standing stone
  landmark: [15, (m) => (m.landmark ? m.landmark.clear - (m.landmark.seam ? 0.2 : 0) + (m.landmark.reach !== undefined ? 0.02 * m.landmark.reach : 0) : null)], // free water round it, off the seam; the ancestor: more of it under the ceiling
  currents: [15, (m) => (m.currents ? (m.currents.nearestRide !== null && m.currents.nearestRide < 30 ? 0.5 : 0) + (m.currents.spring ? 0.3 : 0) - 0.05 * m.currents.crossings + 0.05 * Math.min(m.currents.zones, 7) + 0.1 * Math.min(m.currents.rides.length, 3) : null)], // a ride from beside the start, the spring, few crossings, zones
};
function scoreAll(rows) {
  const MUST = ['goal', 'keeper', 'puzzles', 'fragments', 'shells', 'mural', 'garden', 'stations', 'landmark', 'bloom', 'quiet', 'spring', 'hall']; // (counted against what most worlds of the band hold; swarms and jars are counted by the spread)
  const expect = [0, 1, 2, 3, 4].map((band) => { const out = {}; for (const k of MUST) { const v = rows.map((r) => +r.bands[band].has[k]).sort((x, y) => x - y); out[k] = v[v.length >> 1]; } if (band === 1) out.rides = 1; return out; });
  for (let band = 0; band < 5; band++) { const rank = {};
    for (const [k, [, f]] of Object.entries(PARTS)) { const vals = rows.map((r) => f(r.bands[band])); if (vals[0] === null) continue; const sorted = [...vals].sort((a, b) => a - b);
      rank[k] = vals.map((v) => { let lo = sorted.indexOf(v), hi = sorted.lastIndexOf(v); return rows.length > 1 ? (lo + hi) / 2 / (rows.length - 1) : 1; }); }
    rows.forEach((r, i) => { const m = r.bands[band], parts = {}; let sw = 0, sum = 0; for (const [k, v] of Object.entries(rank)) { parts[k] = +v[i].toFixed(2); sum += PARTS[k][0] * v[i]; sw += PARTS[k][0]; }
      const missing = Object.entries(expect[band]).filter(([k, v]) => +(k === 'rides' ? m.has.rides : m.has[k]) < v).map(([k]) => k);
      (r.score ||= [])[band] = { total: +((100 * sum) / sw - 30 * missing.length).toFixed(1), parts, missing }; }); }
  for (const r of rows) { r.total = +(r.score.reduce((a, s) => a + s.total, 0) / 5).toFixed(1); r.worst = Math.min(...r.score.map((s) => s.total)); }
  return expect;
}

const [mode, ...rest] = process.argv.slice(2);
if (mode === 'score') {
  const [a, b, file] = [+rest[0], +rest[1], rest[2]], game = await load();
  for (let seed = a; seed <= b; seed++) { const t0 = Date.now(), bands = [];
    for (let band = 0; band < 5; band++) { let m; const t1 = Date.now(); await survey(game, seed, band, { extra: (w, s) => { m = measure(s, w, seed, band); } }); bands.push(m); if (process.env.PLANS_TIME) console.log(`  band ${band + 1}: ${Date.now() - t1} ms`); }
    fs.appendFileSync(file, JSON.stringify({ seed, bands }) + '\n'); console.log(`world ${seed}: ${((Date.now() - t0) / 1000).toFixed(1)} s`); }
} else if (mode === 'pick') {
  const rows = fs.readFileSync(rest[0], 'utf8').trim().split('\n').map((l) => JSON.parse(l)), expect = scoreAll(rows);
  const md = (v) => { const s = [...v].sort((a, b) => a - b); return s[s.length >> 1]; }, median = md(rows.map((r) => r.total));
  // a candidate is good: its mean above the median of all worlds, and no band among the worst fifth of that band's worlds, and nothing missing
  const floor = [0, 1, 2, 3, 4].map((b) => { const v = rows.map((r) => r.score[b].total).sort((x, y) => x - y); return v[Math.floor(v.length * 0.2)]; });
  const good = rows.filter((r) => r.total >= median && r.score.every((s, b) => s.total >= floor[b] && !s.missing.length));
  const mean = (r, k) => { const v = r.score.map((s) => s.parts[k]).filter((x) => x !== undefined); return v.reduce((a, b) => a + b, 0) / v.length; };
  const by = (f, list = good) => [...list].sort((a, b) => f(b) - f(a)), chosen = [], take = (why, short, list) => { const r = list.find((x) => !chosen.some((c) => c.seed === x.seed)); if (r) chosen.push({ ...r, why, short }); };
  take('best all round: the highest mean score, and its weakest band the strongest of the good ones', 'best all round', by((r) => r.total + 0.5 * r.worst));
  take('clearest way down: the straightest, most open swims from the start to every rift', 'clearest way down', by((r) => mean(r, 'way') + 0.002 * r.total));
  take('most even: the least empty water, no empty quarter, fewest pile-ups, band by band', 'most even', by((r) => mean(r, 'even') + 0.002 * r.total));
  take('best colossus: the coiled ancestor in the most open water, most of it under the ceiling', 'best colossus', by((r) => r.score[1].parts.landmark + 0.25 * r.score[3].parts.landmark + 0.002 * r.total));
  take('clearest currents: a ride from beside the start, the bonus spring, few crossings', 'clearest currents', by((r) => r.score[1].parts.currents + 0.002 * r.total));
  take('easiest to edit: fewest places and stones over the seam, fewest overlaps and tight passes', 'easiest to edit', by((r) => mean(r, 'seam') + mean(r, 'overlap') + 0.5 * mean(r, 'passes') + 0.002 * r.total));
  const best = [0, 1, 2, 3, 4].map((band) => { const r = by((x) => x.score[band].total, rows)[0]; return { band, seed: r.seed, score: r.score[band], m: r.bands[band] }; });
  const rankOf = (seed) => 1 + [...rows].sort((a, b) => b.total - a.total).findIndex((r) => r.seed === seed);
  const out = { worlds: rows.length, median, floor, good: good.length, expect, weights: Object.fromEntries(Object.entries(PARTS).map(([k, [w]]) => [k, w])),
    chosen: chosen.map((c) => ({ seed: c.seed, why: c.why, short: c.short, total: c.total, worst: c.worst, rank: rankOf(c.seed), score: c.score, bands: c.bands })), best,
    spreadOfTotals: { min: Math.min(...rows.map((r) => r.total)), median, max: Math.max(...rows.map((r) => r.total)) },
    perBand: [0, 1, 2, 3, 4].map((b) => { const v = rows.map((r) => r.score[b].total).sort((x, y) => x - y); return { min: v[0], median: v[v.length >> 1], max: v[v.length - 1], missing: rows.filter((r) => r.score[b].missing.length).length }; }) };
  const bandRank = (seed, band) => 1 + [...rows].sort((a, b) => b.score[band].total - a.score[band].total).findIndex((r) => r.seed === seed);
  for (const c of out.chosen) c.bandRank = c.score.map((_, b) => bandRank(c.seed, b)); for (const b of out.best) b.rank = 1;
  if (rest[1]) fs.writeFileSync(rest[1], JSON.stringify(out, null, 1));
  // the words printed on the plans (tools/shot_map.mjs --notes): a row's head, and a few lines over each plan
  if (rest[2]) { const pct = (v) => `${Math.round(v * 100)}%`, list = (a) => (a.length ? a.join(', ') : 'nothing');
    const lines = (m, s, rank) => { const nth = (n) => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ['th', 'st', 'nd', 'rd'][n % 10] || 'th'}`, L = [`score ${Math.round(s.total)} · ${rank === 1 ? 'the best' : nth(rank)} of ${rows.length} for this band`];
      L.push(`way down ${Math.round(m.way.len)} m, ${pct(m.way.open)} open · empty water ${pct(m.spread.emptyShare)}`);
      if (m.band === 0) L.push(`temple ${Math.round(m.landmark.fromStart)} m out, ${pct(m.landmark.clear)} clear round it${m.landmark.seam ? ', on the seam' : ''}`);
      if (m.band === 1) { L.push(`ancestor ${pct(m.landmark.clear)} clear, ${m.landmark.reach} of 21 m reachable`); const C = m.currents; L.push(`${C.rides.length} ride${C.rides.length === 1 ? '' : 's'} (nearest ${Math.round(C.nearestRide)} m out) · ${C.crossings} crossings`); }
      if (m.band === 2) L.push(`Keeper’s basin ${Math.round(m.keeper.fromRift)} m from rift, ${Math.round(m.keeper.aside)} m off the way`);
      if (m.band === 3) L.push(`colonnade ${Math.round(m.landmark.fromStart)} m out, ${pct(m.landmark.clear)} clear${m.landmark.seam ? ', on the seam' : ''}`);
      if (m.band === 4) L.push(`palace gate ${Math.round(m.way.straight)} m from the start`);
      L.push(`overlaps ${m.overlaps.n} · tight passes ${m.passes.under3} · seam: ${list(m.seam.straddle.map((x) => x.replace('a ruin or puzzle', 'ruin')))}`);
      if (s.missing.length) L.push(`MISSING: ${s.missing.join(', ')}`); return L; };
    const over = {}, world = {}, bestN = {};
    for (const c of out.chosen) { over[c.seed] = `World ${c.seed} · ${c.short} · mean ${c.total}, ${c.rank === 1 ? 'first' : `rank ${c.rank}`} of ${rows.length} · ${c.why.replace(/^[^:]*: /, '')}`; world[c.seed] = over[c.seed];
      c.bands.forEach((m, b) => { over[`${c.seed}:${b}`] = lines(m, c.score[b], c.bandRank[b]).slice(0, 5); world[`${c.seed}:${b}`] = lines(m, c.score[b], c.bandRank[b]); }); }
    for (const b of out.best) bestN[`${b.seed}:${b.band}`] = [`the best band ${b.band + 1} of ${rows.length} worlds: world ${b.seed}`, ...lines(b.m, b.score, 1).slice(1)];
    fs.mkdirSync(rest[2], { recursive: true }); for (const [k, v] of Object.entries({ over, world, best: bestN })) fs.writeFileSync(`${rest[2]}/notes-${k}.json`, JSON.stringify(v, null, 1)); }
  console.log(`${rows.length} worlds; mean band score min ${out.spreadOfTotals.min}, median ${median}, max ${out.spreadOfTotals.max}; ${good.length} good; floors ${floor.join(' ')}`);
  for (const c of out.chosen) console.log(`seed ${c.seed} (rank ${c.rank}): ${c.total} (bands ${c.score.map((s) => s.total).join(' / ')}): ${c.why}`);
  for (const b of best) console.log(`best band ${b.band + 1}: seed ${b.seed}, ${b.score.total} ${JSON.stringify(b.score.parts)}`);
} else { console.log('node tools/world_plans.mjs score <first> <last> <out.jsonl> | pick <in.jsonl> [out.json]'); }
