// Currents: one-way roads of moving water (the owner's brief of 29 Nov, BATCH 2; a TRIAL on the 2nd band only, "The edge of light").
// The goal, in his words: make the band FEEL bigger, not make it bigger: more zones and transitions, not more area.
//
// What a current is: a long band of water with a direction and a strength, from the bed up to the ceiling (it cannot be swum over or under).
// The water carries whatever is in it: the fish (its whole body, joint by joint), a weak current's hunters, a shed tail, loose discs.
// Two tiers:
//   WEAK (CURRENTS.weak.U, 5 m/s at its core): a plain swim (3.3) is carried back slowly, a sprint (6.4) gains a little, the oars gain ground
//     (five voices 5.8, with drive 7.1; with a sprint up to 13.8). Allowed on the way to the rift.
//   STRONG (CURRENTS.strong.U, 10 m/s): only the oars WITH a sprint beat it, and only a body at least as long as the current wants
//     (`wants`, segments). Body length changes ONLY this: the fish's own headway against a strong current (`grip`); a shorter body's
//     upstream push counts `short` of itself. Nothing else about the swim depends on length. Strong water gates only the bonus spring.
// The rule a player can learn across dives: THE WATER DRAINS TOWARD THE RIFT (the rift pulls the water down). It wells up at springs and
// runs down to the rift's lip. So the way to the rift is with the water, and the way back is against it, or round it.
//
// How a band's currents are laid (`layCurrents`, pure: reads the world and the pieces laid on it, changes nothing, a run of numbers of its own):
//   the bonus spring first (strong: a ring of water welling up and out, its calm eye holding a cache, and a strong tail running from it
//   toward the rift), then the trunk (a weak stream that rises beside the start and runs toward the rift: the main way's road), then two or
//   three springs each sending two weak arms down to the rift's lip (a V: the wedge between the arms is a zone), then lone streams.
//   Every current keeps clear of the start, the Shearer's ground, the rift, every claimed site (ruins, puzzles, pens, the mural), the
//   cleaning station, the octopus's garden, the shells' spots, the sealed jars, the swarms' homes and the hooks; the hunters' homes that end
//   up in or by a current are moved (`moveHomes`, a run of its own). `solve` (tools/currents_fn.mjs) proves each world; one that fails is laid again.
import * as THREE from 'three';
import { rng, clamp, lerp } from './geo.js';

export const CURRENTS = {
  bands: [1], // which bands have currents (the trial: the 2nd band only, index 1)
  weak: { U: 5, half: [2.8, 3.5] }, // metres a second at the core; half its width, metres
  strong: { U: 10, half: 3.4, wants: [12, 15], short: 0.55 }, // wants: the body it needs (segments); short: what a shorter body's upstream push counts for
  edge: 1.2, // metres the water takes to come to full speed across its edge (the shear line)
  core: 0.25, // the edge of a current runs this much slower than its core
  head: 5, mouth: 9, // metres it takes to come up to speed at its head, and to die away at its mouth
  spring: { r0: 4.5, r1: 12, clear: 2 }, // the bonus spring: its calm eye, the outer edge of its ring of strong water; clear: room kept round it
  tail: [16, 34], // the bonus spring's strong tail, metres
  ridges: [3, 4], // springs on the watershed, each sending an arm down each face (the cuts that make zones)
  ends: 1, // how often each end of the rift has its end spring
  arms: [1, 2], // weak springs, each two arms
  lone: [1, 3], // lone weak streams
  step: 1.5, turn: 0.07, // tracing a stream: metres a step, and how fast its heading comes round to the way down to the rift
  most: 86, least: 26, // a stream's length, metres
  tip: 3, // nor within this of the rift's ends, where its two faces meet (a stream that pours in must pour in on one face)
  over: 4, // and runs on this far over the lip: its banks meet the rift's edge (what it carries stops at the edge: see `edgeStop`)
  lip: 1.5, // a stream's line ends this far short of the rift's edge (its mouth's last metres die away over the lip)
  gap: 7, // metres of still water kept between two currents (other than two arms of one spring, near it)
  keep: { start: 13, ground: 21, rift: 3, site: 0, ruin: 0.55, station: 16, garden: 7, shell: 4, urn: 3, swarm: 2, hook: 4 }, // metres kept clear past each thing's own radius
  giveUp: 4, // seconds a hunter held at a strong current's edge rests before it hunts again (main.js curFoes)
  home: 7, // a hunter's home within this of a current is moved
  tries: 30, // attempts at laying a band before the best is taken (tools/currents_fn.mjs says how often it is laid again)
  zones: 2, // an attempt is taken when it has its bonus spring and cuts the band into at least this many zones
  bed: [0.15, 0.9], // near the bed the water is slower (what lies on the sand stays): no flow under the first, full over the second (metres)
};

export const currentsOn = (band) => CURRENTS.bands.includes(band);
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ------------------------------------------------------------------ the field: where the water goes, at any point of the band
// Each current is { id, kind: 'stream' | 'spring', tier: 'weak' | 'strong', U, half, wants, pts: [[x, z], ...] (a line in the band's own metres,
// unbroken across the wrap), len } or, for a spring, { kind: 'spring', x, z, r0, r1 }.
export function makeField(list, size) {
  const wrap = (d) => d - size * Math.round(d / size);
  for (const c of list) {
    if (c.kind === 'stream') {
      c.cum = [0]; for (let i = 1; i < c.pts.length; i++) c.cum.push(c.cum[i - 1] + Math.hypot(c.pts[i][0] - c.pts[i - 1][0], c.pts[i][1] - c.pts[i - 1][1]));
      c.len = c.cum[c.cum.length - 1];
      const m = c.pts[Math.floor(c.pts.length / 2)]; c.cx = m[0]; c.cz = m[1];
      c.reach = Math.max(...c.pts.map((p) => Math.hypot(p[0] - c.cx, p[1] - c.cz))) + c.half + CURRENTS.edge + 1;
    } else { c.cx = c.x; c.cz = c.z; c.reach = c.r1 + CURRENTS.edge + 1; }
  }
  for (const c of list) if (c.kind === 'stream') { c.headIn = c.from ? 0.8 : CURRENTS.head; c.mouthIn = c.end === 'lip' || c.end === 'join' ? 3 : CURRENTS.mouth; } // an arm leaves its spring already running; a stream that pours over the lip, or into another, runs to the end
  const out = { x: 0, z: 0, k: 0, tier: null, c: null, speed: 0, along: 0, side: 0, inside: null };
  // the water at (x, z): out.x, out.z (metres a second), out.k (0 still to 1 inside), out.tier, out.c (the current), out.speed;
  // for a stream also out.along (metres from its head) and out.side (metres off its line, signed)
  function at(x, z, o = out) {
    o.x = 0; o.z = 0; o.k = 0; o.tier = null; o.c = null; o.speed = 0; o.along = 0; o.side = 0; o.inside = null;
    let best = 0;
    for (const c of list) {
      const ox = c.cx + wrap(x - c.cx), oz = c.cz + wrap(z - c.cz); // the point on the copy of the band nearest this current
      if (Math.abs(ox - c.cx) > c.reach || Math.abs(oz - c.cz) > c.reach) continue;
      if (c.kind === 'spring') {
        const dx = ox - c.x, dz = oz - c.z, r = Math.hypot(dx, dz); if (r > c.r1 + CURRENTS.edge || r < 1e-3) continue;
        const k = smooth(c.r0 - 1, c.r0 + 0.6, r) * (1 - smooth(c.r1 - CURRENTS.edge, c.r1 + CURRENTS.edge * 0.5, r)), s = c.U * k;
        if (r > c.r0 && r < c.r1) o.inside = c;
        if (s > best) { best = s; o.k = k; o.x = (dx / r) * s; o.z = (dz / r) * s; o.tier = c.tier; o.c = c; o.speed = s; o.along = r; o.side = 0; }
        continue;
      }
      let bd = Infinity, bi = 0, bt = 0;
      for (let i = 0; i < c.pts.length - 1; i++) {
        const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez || 1;
        const t = clamp(((ox - ax) * ex + (oz - az) * ez) / L2, 0, 1), px = ax + ex * t - ox, pz = az + ez * t - oz, d = px * px + pz * pz;
        if (d < bd) { bd = d; bi = i; bt = t; }
      }
      const d = Math.sqrt(bd), H = c.half; if (d > H + CURRENTS.edge * 0.5) continue;
      const s0 = c.cum[bi] + bt * (c.cum[bi + 1] - c.cum[bi]);
      const k = (1 - smooth(H - CURRENTS.edge * 0.5, H + CURRENTS.edge * 0.5, d)) * smooth(0, c.headIn ?? CURRENTS.head, s0) * (1 - smooth(c.len - (c.mouthIn ?? CURRENTS.mouth), c.len, s0));
      if (d < H && s0 > 0.1 && s0 < c.len - 0.1) o.inside = c; // inside its banks, however slow at its head or mouth (the zones are cut by this)
      const s = c.U * k * (1 - CURRENTS.core * Math.min(1, (d / H) ** 2));
      if (s > best) {
        const [ax, az] = c.pts[bi], [bx, bz] = c.pts[bi + 1], l = Math.hypot(bx - ax, bz - az) || 1, ux = (bx - ax) / l, uz = (bz - az) / l;
        best = s; o.k = k; o.x = ux * s; o.z = uz * s; o.tier = c.tier; o.c = c; o.speed = s; o.along = s0; o.side = (ox - ax) * uz - (oz - az) * ux;
      }
    }
    return o;
  }
  // how much of the water's pull there is at a height over the bed (what lies on the sand is not swept)
  const bedK = (over) => smooth(CURRENTS.bed[0], CURRENTS.bed[1], over);
  return { list, at, bedK, size, wrap };
}

// ------------------------------------------------------------------ laying them out
// inputs: the world, and what is laid on it outside world.js: { garden (layGarden's plan), shells ([x, z] spots), hooks ([{ x, z }]) }
export function layCurrents(world, seed, band, { garden = null, shells = [], hooks = [] } = {}, attempt = 0) {
  const C = CURRENTS, K = C.keep, size = world.size, wrap = world.wrap, rift = world.rift, goal = world.goal, S0 = world.spawn;
  const rand = rng(seed * 977 + 70001 + band * 7919 + attempt * 104729), rr = (a, b) => a + (b - a) * rand();
  // the rift as a segment, and the way down to it from anywhere (toward the nearest point of its line)
  const down = (x, z) => { const dx = wrap(x - rift.x), dz = wrap(z - rift.z), u = clamp(dx * rift.tx + dz * rift.tz, -rift.half, rift.half), px = rift.tx * u - dx, pz = rift.tz * u - dz, d = Math.hypot(px, pz) || 1;
    return { d, ux: px / d, uz: pz / d }; };
  // what must be kept clear: discs [x, z, r]
  const keep = [[S0.x, S0.z, K.start], [goal.x, goal.z, K.ground]];
  for (const s of world.sites) if (s !== world.sites[0]) keep.push([s[0], s[1], s[3] ? s[2] + K.site : s[2] * K.ruin]); // a puzzle's ground whole; a ruin's claimed ground is wider than its stones: the water may run past its edge, between its stones, not through its middle (sites[0] is the rift's middle: `ground`)
  for (const st of world.react?.stations || []) keep.push([st.x, st.z, K.station]);
  if (garden) keep.push([garden.x, garden.z, garden.R + K.garden]);
  for (const [x, z] of shells) keep.push([x, z, K.shell]);
  for (const u of world.urns || []) keep.push([u.x, u.z, (u.col?.r || 1) + K.urn]);
  for (const sc of world.schools || []) if (sc.hx !== undefined) keep.push([sc.hx, sc.hz, (sc.r || 4) + (sc.ball || 1) + K.swarm]);
  for (const h of hooks) keep.push([h.x, h.z, K.hook]);
  const blocked = (x, z, r, lip = false) => { for (const [kx, kz, kr] of keep) { const dx = wrap(x - kx), dz = wrap(z - kz); if (dx * dx + dz * dz < (kr + r) * (kr + r)) return true; }
    return !lip && rift.in(x, z) > -(r + K.rift); }; // (lip: a stream's own line may run on to the rift's edge, and pours over it)
  // what has been laid, and a grid (2 m) of how far each cell is from the nearest of it, past its bank (springs: past its ring), to 18 m out:
  // each current stamps its cells once as it is laid (and the grid is made again from the stamps when one is taken back)
  const GN = Math.round(size / 2), cellXZ = (c) => [((c % GN) + 0.5) * 2, (Math.floor(c / GN) + 0.5) * 2], cellOf = (x, z) => ((((Math.floor(z / 2)) % GN) + GN) % GN) * GN + ((((Math.floor(x / 2)) % GN) + GN) % GN);
  const DIST = new Float32Array(GN * GN).fill(99), REACH = 18;
  function stamp(c) { // its own grid of distances (a fresh copy of the band's cells), written once
    const m = new Float32Array(GN * GN).fill(99), R = Math.ceil(REACH / 2) + 1;
    const put = (x, z, off) => { const ci = Math.floor(x / 2), cj = Math.floor(z / 2);
      for (let dj = -R; dj <= R; dj++) { const j = ((cj + dj) % GN + GN) % GN, cz = (cj + dj + 0.5) * 2 - z;
        for (let di = -R; di <= R; di++) { const d = Math.sqrt(((ci + di + 0.5) * 2 - x) ** 2 + cz * cz) - off; if (d > REACH) continue; const k = j * GN + (((ci + di) % GN + GN) % GN); if (d < m[k]) m[k] = d; } } };
    if (c.kind === 'spring') put(c.x, c.z, c.r1);
    else for (let i = 0; i < c.pts.length - 1; i++) { const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], l = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(l / 2.5)); for (let k = (i ? 1 : 0); k <= n; k++) put(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, c.half); }
    return m;
  }
  const apply = (m) => { for (let k = 0; k < m.length; k++) if (m[k] < DIST[k]) DIST[k] = m[k]; };
  const laid = []; laid.push = function (...cs) { for (const c of cs) { Object.defineProperty(c, 'stamp', { value: stamp(c), enumerable: false, configurable: true }); apply(c.stamp); Array.prototype.push.call(this, c); } return this.length; };
  laid.splice = function (...a) { const out = Array.prototype.splice.apply(this, a); DIST.fill(99); for (const c of this) apply(c.stamp); return out; };
  // the nearest a point comes to a current already laid, past its edge (springs: its ring)
  const clearOf = (x, z, r) => DIST[cellOf(x, z)] - r;
  // a stream traced from (x, z), heading (hx, hz), drawn round toward the rift as it goes; stops at the rift's lip, the Shearer's ground,
  // anything kept clear, another current, or `most` metres. Points are kept unbroken across the wrap.
  function trace(x, z, hx, hz, half, { most = C.most, from = null } = {}) {
    const pts = [[x, z]]; let px = x, pz = z, L = 0, end = 'most';
    for (let n = 0; n < 200 && L < most; n++) {
      const g = down(px, pz), turn = C.turn * (1 + 2 * smooth(30, 10, g.d - rift.w(0)));
      hx = lerp(hx, g.ux, turn); hz = lerp(hz, g.uz, turn); const l = Math.hypot(hx, hz) || 1; hx /= l; hz /= l;
      const nx = px + hx * C.step, nz = pz + hz * C.step;
      if (rift.in(nx, nz) > -C.lip) { px = nx; pz = nz; L += C.step; pts.push([px, pz]); end = 'lip'; break; } // at the lip: it pours over into the cloud
      if (blocked(nx, nz, half + 0.5, true)) { end = 'kept'; break; }
      if (!(L < 12 && from) && clearOf(nx, nz, half) < C.gap) { end = 'current'; break; }
      px = nx; pz = nz; L += C.step; pts.push([px, pz]);
    }
    return { pts, L, end };
  }
  const thin = (pts) => pts.filter((p, i) => i % 3 === 0 || i === pts.length - 1); // a point every 4.5 m is line enough
  const phi = (x, z) => down(x, z).d;
  const spot = (lo, hi, r, n = 400) => { for (let i = 0; i < n; i++) { const x = rr(0, size), z = rr(0, size), f = phi(x, z);
    if (f < lo || f > hi || blocked(x, z, r) || clearOf(x, z, r) < C.gap) continue; return [x, z]; } return null; };

  // A stream is routed from its head to the rift's lip through the free water on a 2 m grid: every step goes DOWN toward the rift (its distance
  // to the rift's line falls), so the rule holds everywhere along it; it weaves between what is kept clear, keeps `gap` from other currents,
  // and ends on the lip within [u0, u1] metres along the rift (on the side it comes from), or, if it cannot get there, wherever it got
  // nearest the rift. Then it is smoothed (Chaikin, twice) and thinned.
  // the band's own grids, the same for every attempt at it (kept on the world): the distance down to the rift, how far along it, how far in it, room from what is kept clear
  const G0 = (world.__currentGrids ??= new Map()), gk = `${band}|${keep.length}`;
  if (!G0.has(gk)) { const PHI = new Float32Array(GN * GN), UU = new Float32Array(GN * GN), IN = new Float32Array(GN * GN), KEPT = new Float32Array(GN * GN).fill(Infinity);
    for (let c = 0; c < GN * GN; c++) { const [x, z] = cellXZ(c); PHI[c] = down(x, z).d; UU[c] = wrap(x - rift.x) * rift.tx + wrap(z - rift.z) * rift.tz; IN[c] = rift.in(x, z);
      for (const [kx, kz, kr] of keep) KEPT[c] = Math.min(KEPT[c], Math.hypot(wrap(x - kx), wrap(z - kz)) - kr); }
    G0.set(gk, { PHI, UU, IN, KEPT }); }
  const { PHI, UU, IN, KEPT } = G0.get(gk);
  // a heap of cells by time, in typed arrays (a route is searched many times an attempt)
  const HV = new Float64Array(GN * GN * 8), HC = new Int32Array(GN * GN * 8); let HN = 0;
  const hpush = (c, v) => { let i = HN++; HV[i] = v; HC[i] = c; while (i > 0) { const p = (i - 1) >> 1; if (HV[p] <= HV[i]) break; const tv = HV[p], tc = HC[p]; HV[p] = HV[i]; HC[p] = HC[i]; HV[i] = tv; HC[i] = tc; i = p; } };
  const hpop = () => { const c = HC[0], v = HV[0]; HN--; if (HN > 0) { HV[0] = HV[HN]; HC[0] = HC[HN]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < HN && HV[l] < HV[m]) m = l; if (r < HN && HV[r] < HV[m]) m = r; if (m === i) break; const tv = HV[m], tc = HC[m]; HV[m] = HV[i]; HC[m] = HC[i]; HV[i] = tv; HC[i] = tc; i = m; } } hpop.v = v; return c; };
  const sideOf = (x, z) => { const dx = wrap(x - rift.x), dz = wrap(z - rift.z), u = clamp(dx * rift.tx + dz * rift.tz, -rift.half, rift.half); return Math.sign(dx * rift.nx + dz * rift.nz - rift.mid(u)) || 1; }; // (the rift wanders: its middle line is mid(u) off its frame)
  function route(x, z, half, u0, u1, from = null, toSide = null) {
    const side = toSide ?? sideOf(x, z), t = new Float64Array(GN * GN).fill(Infinity), prev = new Int32Array(GN * GN).fill(-1); HN = 0;
    const push = hpush;
    const ix = ((Math.floor(x / 2) % GN) + GN) % GN, iz = ((Math.floor(z / 2) % GN) + GN) % GN, c0 = iz * GN + ix;
    t[c0] = 0; push(c0, 0); let goal = -1, bestC = c0, joined = false;
    while (HN > 0) {
      const c = hpop(), v = hpop.v; if (v > t[c]) continue;
      if (IN[c] > -C.lip - 1.5 && IN[c] <= -C.lip + 0.5 && UU[c] >= u0 && UU[c] <= u1 && Math.abs(UU[c]) <= rift.half - C.tip && sideOf(...cellXZ(c)) === side) { goal = c; break; }
      if (v > 16 && DIST[c] < half + 1.6 && PHI[c] < PHI[c0] - 12) { goal = c; joined = true; break; } // it runs into another current, and joins it (a confluence: it closes the ground between)
      if (PHI[c] < PHI[bestC]) bestC = c;
      if (v > 400) continue;
      const i = c % GN, j = (c - i) / GN;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const n = (((j + b) % GN + GN) % GN) * GN + (((i + a) % GN + GN) % GN), l = Math.hypot(a, b) * 2;
        if (PHI[n] > PHI[c] - 0.35 * l * smooth(4, 12, -IN[c])) continue; // always down toward the rift (within a few metres of its lip it may run along it, never up)
        if (IN[n] > -C.lip + 0.5) continue;
        const startOK = v < 12 && from; // an arm may leave its own spring through the ground the spring has claimed
        if (KEPT[n] < half + 0.5 && !(startOK && KEPT[n] > -2)) continue;
        const nr = startOK ? 99 : DIST[n]; // (leaving its own spring, the spring's other arm does not count)
        if (nr < half + 1.4) continue; // (it may come up to another current, and join it; `gap` is kept where it is laid alongside, below)
        const room = Math.min(KEPT[n] - half, nr - half - C.gap), cost = l * (1 + 1.5 / (1 + Math.max(0, room)) + (nr < half + C.gap && !startOK ? 2 : 0)); // running alongside another current, closer than `gap`, is dear: it joins it or keeps off // a little dearer close to things: the middle of the way between them
        if (v + cost < t[n]) { t[n] = v + cost; prev[n] = c; push(n, v + cost); }
      }
    }
    const endC = goal >= 0 ? goal : bestC, path = [];
    for (let c = endC; c >= 0; c = prev[c]) path.push(cellXZ(c));
    path.reverse(); if (path.length) path[0] = [x, z];
    // the grid's cells are put back on one copy of the band, unbroken, from the head
    for (let i = 1; i < path.length; i++) { path[i][0] = path[i - 1][0] + wrap(path[i][0] - path[i - 1][0]); path[i][1] = path[i - 1][1] + wrap(path[i][1] - path[i - 1][1]); }
    let pts = path; for (let k = 0; k < 2; k++) { const q = [pts[0]]; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1]; q.push([0.75 * ax + 0.25 * bx, 0.75 * az + 0.25 * bz], [0.25 * ax + 0.75 * bx, 0.25 * az + 0.75 * bz]); } q.push(pts.at(-1)); pts = q; }
    let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    const out = [pts[0]]; let acc = 0; for (let i = 1; i < pts.length; i++) { acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); if (acc >= 4 || i === pts.length - 1) { out.push(pts[i]); acc = 0; } }
    if (goal >= 0 && out.length > 1) { // over the lip (or into the current it joins): the line runs on a few metres, so its banks meet the rift's edge, or the other's
      const [ax, az] = out.at(-2), [bx, bz] = out.at(-1), l = Math.hypot(bx - ax, bz - az) || 1, on = joined ? 2 : C.over; out.push([bx + ((bx - ax) / l) * on, bz + ((bz - az) / l) * on]); L += on; }
    return { pts: out, L, end: joined ? 'join' : goal >= 0 ? 'lip' : 'open' };
  }
  const toLip = (x, z, u, half, from = null) => route(x, z, half, u - 5, u + 5, from);
  const H = rift.half + 1, U0 = K.ground + 3; // the lip it may pour over: clear of the Shearer's ground, short of the rift's ends // the lip it may pour over: clear of the Shearer's ground, short of the rift's ends
  const uOf = (x, z) => wrap(x - rift.x) * rift.tx + wrap(z - rift.z) * rift.tz;
  const allowed = (u) => Math.sign(u || 1) * clamp(Math.abs(u), U0, H);
  // (1) ridge springs: water rising on the watershed, the line farthest from the rift, one arm running down each face of it to the lip. Each
  // is a cut from the rift round the band and back to the rift: with two or three of them the band falls into zones that are left only by
  // crossing a current (with the water, so drifted toward the rift) or over the rift itself.
  const top = Math.max(...PHI), ridges = C.ridges[0] + Math.floor(rand() * (C.ridges[1] - C.ridges[0] + 1)), tops = [];
  for (let a = 0; a < 60 && tops.length < ridges; a++) {
    const at = spot(top - 18, top + 1, 2, 300); if (!at) break;
    if (tops.some((q) => Math.hypot(wrap(q[0] - at[0]), wrap(q[1] - at[1])) < 26)) continue;
    const uv = uOf(at[0], at[1]), lo = uv < 0, src = { id: `ridge${tops.length}`, kind: 'vent', x: at[0], z: at[1] }, got = [];
    for (const sd of [1, -1]) { const half = rr(...C.weak.half), t = route(at[0], at[1], half, lo ? -H : -H, lo ? H : H, src, sd);
      if (t.L >= C.least && t.end === 'lip') { const a = { id: `${src.id}${sd > 0 ? 'a' : 'b'}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), from: src, end: t.end }; got.push(a); laid.push(a); } }
    if (got.length === 2) tops.push(at); else for (const a of got) laid.splice(laid.indexOf(a), 1); // (each arm is laid as it is routed, so the next keeps off it)
  }
  // (1b) end springs: water rising past each end of the rift, an arm down to each of its faces near that end. The ground they close round
  // the rift's end is a zone of its own (left by crossing an arm, with the water, or over the rift)
  for (const e of [-1, 1]) {
    if (rand() > C.ends) continue;
    for (let a = 0; a < 14; a++) {
      const d = rift.half + rr(12, 24), j = rr(-8, 8), x = rift.x + rift.tx * d * e + rift.nx * j, z = rift.z + rift.tz * d * e + rift.nz * j;
      if (blocked(x, z, 2) || clearOf(x, z, 2) < C.gap) continue;
      const src = { id: `end${e > 0 ? 'R' : 'L'}`, kind: 'vent', x, z }, got = [], lo = Math.max(U0, rift.half - 18), hi = rift.half - C.tip;
      for (const sd of [1, -1]) { const half = rr(...C.weak.half), t = route(x, z, half, e > 0 ? lo : -hi, e > 0 ? hi : -lo, src, sd);
        if (t.L >= 14 && t.end === 'lip') { const a = { id: `${src.id}${sd > 0 ? 'a' : 'b'}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), from: src, end: t.end }; got.push(a); laid.push(a); } }
      if (got.length === 2) break; for (const a of got) laid.splice(laid.indexOf(a), 1);
    }
  }
  // (2) the bonus spring: strong, its ring of water welling up out of the bed, a strong tail from it toward the rift
  const SP = C.spring, wants = C.strong.wants[0] + Math.floor(rand() * (C.strong.wants[1] - C.strong.wants[0] + 1));
  { const at = spot(30, 76, SP.r1 + SP.clear, 1500);
    if (at) {
      const s = { id: 'spring', kind: 'spring', tier: 'strong', U: C.strong.U, x: at[0], z: at[1], r0: SP.r0, r1: SP.r1, wants, bonus: true };
      laid.push(s);
      const g = down(s.x, s.z), H = C.strong.half, t = trace(s.x + g.ux * (SP.r1 - 2), s.z + g.uz * (SP.r1 - 2), g.ux, g.uz, H, { most: rr(...C.tail), from: s });
      if (t.L >= C.tail[0] - 2) laid.push({ id: 'tail', kind: 'stream', tier: 'strong', U: C.strong.U, half: H, wants, pts: thin(t.pts), from: s });
    }
  }
  // (2b) the trunk: a weak stream rising beside the start, running toward the rift
  { const g = down(S0.x, S0.z), side = rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < 30; i++) {
      const off = rr(19, 25), back = rr(-8, 6), x = S0.x - g.uz * side * off + g.ux * back, z = S0.z + g.ux * side * off + g.uz * back, half = rr(...C.weak.half);
      if (blocked(x, z, half) || clearOf(x, z, half) < C.gap) continue;
      const t = route(x, z, half, -H, H); if (t.L < 30) continue;
      laid.push({ id: 'trunk', kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), end: t.end }); break;
    }
  }
  // (3) springs with two weak arms each, one to each side of where it rises
  const arms = C.arms[0] + Math.floor(rand() * (C.arms[1] - C.arms[0] + 1));
  for (let a = 0, made = 0; a < 60 && made < arms; a++) {
    const at = spot(40, 72, 5); if (!at) break;
    const uv = clamp(uOf(at[0], at[1]), -H, H), uc = clamp(uv, -H + 12, H - 12), src = { id: `vent${made}`, kind: 'vent', x: at[0], z: at[1] }, got = [];
    let ua = uc - rr(16, 34), ub = uc + rr(16, 34); if (ua > -U0 && ua < U0) ua = -rr(U0, H); if (ub > -U0 && ub < U0) ub = rr(U0, H); ua = clamp(ua, -H, H); ub = clamp(ub, -H, H);
    if (Math.abs(ua - ub) < 14) continue;
    for (const [u, sd] of [[ua, 'a'], [ub, 'b']]) { const half = rr(...C.weak.half), t = sd === 'a' ? route(at[0], at[1], half, -H, uc - 8, src) : route(at[0], at[1], half, uc + 8, H, src);
      if (t.L >= C.least) { const a = { id: `arm${made}${sd}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), from: src, end: t.end }; got.push(a); laid.push(a); } }
    if (got.length === 2) made++; else for (const a of got) laid.splice(laid.indexOf(a), 1);
  }
  // (4) lone weak streams
  const lone = C.lone[0] + Math.floor(rand() * (C.lone[1] - C.lone[0] + 1));
  for (let a = 0, made = 0; a < 40 && made < lone; a++) {
    const at = spot(32, 72, 5); if (!at) break;
    const half = rr(...C.weak.half), t = route(at[0], at[1], half, -H, H); if (t.L < C.least) continue;
    laid.push({ id: `lone${made}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), end: t.end }); made++;
  }
  const list = laid.filter((c) => c.kind === 'stream' || c.kind === 'spring');
  const field = makeField(list, size);
  const spring = list.find((c) => c.bonus) || null;
  const vents = laid.filter((c) => c.from && c.from.kind === 'vent').map((c) => c.from).filter((v, i, a) => a.indexOf(v) === i).map((v) => ({ x: v.x, z: v.z }));
  return { band, seed, attempt, list, field, spring, wants: spring ? wants : null, vents, cache: spring ? { x: spring.x, z: spring.z } : null, keep };
}

// ------------------------------------------------------------------ hunters' homes in or by a current are moved (a run of its own)
// homes: [{ kind, home: { x, z } }]; returns the moved, each { kind, from: [x, z], to: [x, z] }. The home objects are changed in place.
export function moveHomes(plan, world, homes, seed) {
  const rand = rng(seed * 977 + 70003 + plan.band * 7919), f = plan.field, out = [], S0 = world.spawn, wrap = world.wrap;
  const near = (x, z, r) => { for (let a = 0; a < 12; a++) { const t = (a / 12) * TAU; if (f.at(x + Math.sin(t) * r, z + Math.cos(t) * r).k > 0.02) return true; } return f.at(x, z).k > 0.02; };
  for (const h of homes) {
    const p = h.home; if (!near(p.x, p.z, CURRENTS.home)) continue;
    const from = [p.x, p.z];
    for (let i = 0; i < 400; i++) {
      const x = rand() * world.size, z = rand() * world.size;
      if (Math.hypot(wrap(x - S0.x), wrap(z - S0.z)) < 24 || Math.hypot(wrap(x - world.goal.x), wrap(z - world.goal.z)) < 30 || world.rift.in(x, z) > -6) continue;
      if (near(x, z, CURRENTS.home + 3)) continue;
      if (plan.keep.some(([kx, kz, kr]) => Math.hypot(wrap(x - kx), wrap(z - kz)) < kr)) continue;
      p.x = x; p.z = z; break;
    }
    out.push({ kind: h.kind, from, to: [p.x, p.z], who: h.who });
  }
  return out;
}

// ------------------------------------------------------------------ what the water does to a body's own swim (rig.js knows nothing of it)
// own: the fish's own velocity (x, z); segs: its length; returns the drift to add this frame, in metres a second, into `o`
export function carry(field, x, z, ownX, ownZ, segs, o = { x: 0, z: 0, k: 0, tier: null, grip: 1 }) {
  const w = field.at(x, z); o.x = w.x; o.z = w.z; o.k = w.k; o.tier = w.tier; o.grip = 1; o.c = w.c;
  if (w.tier === 'strong' && w.speed > 0.05) {
    const ux = w.x / w.speed, uz = w.z / w.speed, up = -(ownX * ux + ownZ * uz); // how much of its own swim goes against the water
    if (up > 0 && segs < (w.c.wants || 0)) { const lose = (1 - CURRENTS.strong.short) * up * w.k; o.x += ux * lose; o.z += uz * lose; o.grip = CURRENTS.strong.short; }
  }
  return o;
}

// ------------------------------------------------------------------ zones, and choosing among attempts (the page does this at a band's first frame)
// The free water cut by every current (inside its banks, or moving), by the rift (to 4 m out from its edge) and the Shearer's ground (20 m
// round the rift's middle), on a 2 m grid; pieces of `least` m2 or more. Returns { n, lab (cell -> zone index or -1), N, cell }.
export function zonesOf(plan, world, { cell = 2, least = 150 } = {}) {
  const N = Math.round(world.size / cell), wall = new Uint8Array(N * N), f = plan.field, lab = new Int32Array(N * N).fill(-1), o = {};
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = (i + 0.5) * cell, z = (j + 0.5) * cell, w = f.at(x, z, o);
    wall[j * N + i] = w.inside || w.k > 0.08 || world.rift.in(x, z) > -4 || Math.hypot(world.wrap(x - world.goal.x), world.wrap(z - world.goal.z)) < 20 ? 1 : 0; }
  const sizes = [];
  for (let c0 = 0; c0 < N * N; c0++) { if (wall[c0] || lab[c0] >= 0) continue; const id = sizes.length, q = [c0]; lab[c0] = id; let n = 0;
    while (q.length) { const c = q.pop(); n++; const i = c % N, j = (c - i) / N;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const m = (((j + b) % N + N) % N) * N + (((i + a) % N + N) % N); if (!wall[m] && lab[m] < 0) { lab[m] = id; q.push(m); } } }
    sizes.push(n * cell * cell); }
  const keep = sizes.map((s, i) => (s >= least ? i : -1)).filter((i) => i >= 0), map = new Map(keep.map((id, k) => [id, k]));
  for (let c = 0; c < N * N; c++) lab[c] = lab[c] >= 0 && map.has(lab[c]) ? map.get(lab[c]) : -1;
  return { n: keep.length, lab, N, cell, areas: keep.map((i) => sizes[i]) };
}
// lay the band's currents: attempts in turn until one has its bonus spring and is cut into at least `zones` zones (else the attempt with the
// most zones that has a spring, else the first). tools/currents_fn.mjs proves the choice against the brief's rules (a) to (d), world by world.
export function layBand(world, seed, band, extras = {}) {
  let best = null;
  for (let attempt = 0; attempt < CURRENTS.tries; attempt++) {
    const plan = layCurrents(world, seed, band, extras, attempt), z = zonesOf(plan, world); plan.zones = z;
    const score = (plan.spring ? 100 : 0) + z.n;
    if (!best || score > best.score) best = { plan, score };
    if (plan.spring && z.n >= CURRENTS.zones) return plan;
  }
  return best.plan;
}
