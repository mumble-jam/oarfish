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
// Currents 2 (the layout's second pass, 30 Nov; the trial's form is kept as 'simple', the fallback): the 'full' form lays the bonus spring first
//   (its calm eye wider: r0 8.5), then the strong reach (a strong stream across a way from the start to a swarm, the garden or the station, its
//   head well uphill of that way so that round it is the long way), ridge springs whose arms may close on another current, end springs, the trunk
//   (which must close: it is a ride), V springs whose two arms must both close and keep apart, forks (a branch leaving one current for another:
//   each cuts a zone in two), a lone stream. Nothing joins the bonus spring's ring. `layBand` proves each attempt on the page's own 2 m grid
//   (`prove`: rules (a) to (f), the bonus spring's ring left to the 1 m proof) and takes the first that is proved, cut into 5 to 7 zones (the eye
//   left out) and has a ride (`routes`); the first three attempts also want a crossing of strong water that saves 20 m. tools/currents_fn.mjs proves
//   the attempt taken again on 1 m and measures it.
import * as THREE from 'three';
import { rng, clamp, lerp } from './geo.js';
import { drain } from './steps.js';

export const CURRENTS = {
  bands: [1], // which bands have currents (the trial: the 2nd band only, index 1)
  weak: { U: 5, half: [2.8, 3.5] }, // metres a second at the core; half its width, metres
  strong: { U: 10, half: 3.4, wants: [12, 15], short: 0.55 }, // wants: the body it needs (segments); short: what a shorter body's upstream push counts for
  edge: 1.2, // metres the water takes to come to full speed across its edge (the shear line)
  core: 0.25, // the edge of a current runs this much slower than its core
  head: 5, mouth: 9, // metres it takes to come up to speed at its head, and to die away at its mouth
  spring: { r0: 8.5, r1: 15.5, clear: 2 }, // the bonus spring: its calm eye (calm to r0 - 1), the outer edge of its ring of strong water; clear: room kept round it. Currents 2:
  //   the eye was 4.5 (r1 12) and a long fish's tail hung out of it into the ring; now a body of 24 segments lies in the calm with its head at the cache
  tail: [16, 34], // the bonus spring's strong tail, metres (the trial's form; the full form routes it on to the rift's lip, `form.full.tailTo`)
  ridges: [3, 4], // springs on the watershed, each sending an arm down each face (the cuts that make zones)
  ends: 1, // how often each end of the rift has its end spring
  arms: [1, 2], // weak springs, each two arms
  lone: [1, 3], // lone weak streams
  // Currents 2 (the 2nd band's layout, second pass): two forms. `full` is laid first: more V springs whose arms must both close (on the lip, or
  // joining another current), so each cuts a zone off; the trunk must close too (it is the ride from beside the start to the rift); the strong tail
  // is routed on to the lip (spring and tail are one strong wall from the spring to the rift: crossing it straight wants the oars, a sprint and the
  // length; round the spring is the long, safe way). An attempt is taken when the page's own proof (`prove`, a 2 m grid) holds every safety rule,
  // it has a ride, and it cuts `zones` zones. When no attempt of `full` can be proved, the trial's own form (`simple`) is laid instead, proved the same way.
  form: {
    full: { ridges: [3, 5], apart: 22, arms: [4, 6], lone: [0, 1], closed: true, tailTo: true, trunkClosed: true, tries: 12, zones: [5, 7], joinOver: 4, slope: 0.15, joinAt: 3.4, least: 16, spread: 3, apartSib: 16, forks: [2, 4], top: 26, springFirst: true, reach: [26, 84], picky: 3 },
    simple: { ridges: [3, 4], apart: 26, arms: [1, 2], lone: [1, 3], closed: false, tailTo: false, trunkClosed: false, tries: 8, zones: [2, 99], joinOver: 2, slope: 0.35, joinAt: 1.6, least: 26, spread: 0, apartSib: 16, top: 18, springFirst: false, reach: null, picky: 0 },
    // (slope: metres a stream must fall toward the rift for each metre it runs, away from the lip: the full form lets it run more across the band;
    // picky: (full) the first attempts are taken only with a crossing of strong water (the reach) that saves 20 m against going round;
    // reach: (full) the strong reach is laid across a way from the start this long (metres, least and most);
    // top: how far below the watershed's highest a ridge spring may rise (metres of distance to the rift);
    // forks: how many branches leave one current for another (full only);
    // spread: how dear each metre run within apartSib metres of its spring's other arm is (full: the two arms of a V open wide);
    // least: the shortest a V spring's arm may be (a short arm that joins another still closes ground off);
    // joinAt: how near another current's bank, metres, a stream joins it (on a 2 m grid 1.6 was often stepped over, and the stream stopped short);
    // joinOver: metres a stream that joins another runs on into it; 4 in the full form, so the banks meet and the ground between is closed)
  },
  ride: { near: 22, gain: 0.8 }, // a ride: a current whose head is within `near` of a place the dive needs and that carries it to the rift in `gain` of the time a plain swim takes
  step: 1.5, turn: 0.07, // tracing a stream: metres a step, and how fast its heading comes round to the way down to the rift
  most: 86, least: 26, // a stream's length, metres
  tip: 3, // nor within this of the rift's ends, where its two faces meet (a stream that pours in must pour in on one face)
  over: 4, // and runs on this far over the lip: its banks meet the rift's edge (what it carries stops at the edge: see `edgeStop`)
  lip: 1.5, // a stream's line ends this far short of the rift's edge (its mouth's last metres die away over the lip)
  gap: 7, // metres of still water kept between two currents (other than two arms of one spring, near it)
  keep: { start: 13, ground: 21, rift: 3, site: 0, ruin: 0.55, station: 16, garden: 7, shell: 4, urn: 3, swarm: 2, hook: 4 }, // metres kept clear past each thing's own radius
  giveUp: 4, // seconds a hunter held at a strong current's edge rests before it hunts again (main.js curFoes)
  home: 7, // a hunter's home within this of a current is moved
  bed: [0.15, 0.9], // near the bed the water is slower (what lies on the sand stays): no flow under the first, full over the second (metres)
};

export const currentsOn = (band) => CURRENTS.bands.includes(band);
const TAU = Math.PI * 2;
const DIR8 = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => [a, b, Math.hypot(a, b) * 2]); // a route's eight ways on its 2 m grid, and their lengths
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
export function layCurrents(world, seed, band, extras = {}, attempt = 0, form = 'simple') { return drain(layCurrentsSteps(world, seed, band, extras, attempt, form)); }
export function* layCurrentsSteps(world, seed, band, { garden = null, shells = [], hooks = [] } = {}, attempt = 0, form = 'simple') {
  const C = CURRENTS, K = C.keep, size = world.size, wrap = world.wrap, rift = world.rift, goal = world.goal, S0 = world.spawn, F = C.form[form];
  const rand = rng(seed * 977 + 70001 + band * 7919 + attempt * 104729 + (form === 'full' ? 5003 : 0)), rr = (a, b) => a + (b - a) * rand(); // (the full form: a run of its own)
  const closed = (t) => t.end === 'lip' || t.end === 'join';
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
  yield;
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
  const spot = function* (lo, hi, r, n = 400) { for (let i = 0; i < n; i++) { if ((i & 63) === 63) yield; const x = rr(0, size), z = rr(0, size), f = phi(x, z);
    if (f < lo || f > hi || blocked(x, z, r) || clearOf(x, z, r) < C.gap) continue; return [x, z]; } return null; };

  // A stream is routed from its head to the rift's lip through the free water on a 2 m grid: every step goes DOWN toward the rift (its distance
  // to the rift's line falls), so the rule holds everywhere along it; it weaves between what is kept clear, keeps `gap` from other currents,
  // and ends on the lip within [u0, u1] metres along the rift (on the side it comes from), or, if it cannot get there, wherever it got
  // nearest the rift. Then it is smoothed (Chaikin, twice) and thinned.
  // the band's own grids, the same for every attempt at it (kept on the world): the distance down to the rift, how far along it, how far in it, room from what is kept clear
  const G0 = (world.__currentGrids ??= new Map()), gk = `${band}|${keep.length}`;
  if (!G0.has(gk)) { const PHI = new Float32Array(GN * GN), UU = new Float32Array(GN * GN), IN = new Float32Array(GN * GN), KEPT = new Float32Array(GN * GN).fill(Infinity);
    for (let c = 0; c < GN * GN; c++) { if ((c & 31) === 0) yield; const [x, z] = cellXZ(c); PHI[c] = down(x, z).d; UU[c] = wrap(x - rift.x) * rift.tx + wrap(z - rift.z) * rift.tz; IN[c] = rift.in(x, z);
      for (const [kx, kz, kr] of keep) KEPT[c] = Math.min(KEPT[c], Math.hypot(wrap(x - kx), wrap(z - kz)) - kr); }
    G0.set(gk, { PHI, UU, IN, KEPT }); }
  const { PHI, UU, IN, KEPT } = G0.get(gk); yield;
  // a heap of cells by time, in typed arrays (a route is searched many times an attempt)
  const HV = new Float64Array(GN * GN * 8), HC = new Int32Array(GN * GN * 8); let HN = 0; yield;
  const hpush = (c, v) => { let i = HN++; HV[i] = v; HC[i] = c; while (i > 0) { const p = (i - 1) >> 1; if (HV[p] <= HV[i]) break; const tv = HV[p], tc = HC[p]; HV[p] = HV[i]; HC[p] = HC[i]; HV[i] = tv; HC[i] = tc; i = p; } };
  const hpop = () => { const c = HC[0], v = HV[0]; HN--; if (HN > 0) { HV[0] = HV[HN]; HC[0] = HC[HN]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < HN && HV[l] < HV[m]) m = l; if (r < HN && HV[r] < HV[m]) m = r; if (m === i) break; const tv = HV[m], tc = HC[m]; HV[m] = HV[i]; HC[m] = HC[i]; HV[i] = tv; HC[i] = tc; i = m; } } hpop.v = v; return c; };
  const sideOf = (x, z) => { const dx = wrap(x - rift.x), dz = wrap(z - rift.z), u = clamp(dx * rift.tx + dz * rift.tz, -rift.half, rift.half); return Math.sign(dx * rift.nx + dz * rift.nz - rift.mid(u)) || 1; }; // (the rift wanders: its middle line is mid(u) off its frame)
  function* route(x, z, half, u0, u1, from = null, toSide = null, sib = null) { // sib: an arm of the same spring, which this one may not join (it would close no ground)
    yield; let DJ = DIST; if (sib || (F.closed && laid.some((c) => c.kind === 'spring'))) { DJ = new Float32Array(GN * GN).fill(99); for (const c of laid) { yield; if (c !== sib && c.kind !== 'spring' && c.stamp) for (let k = 0; k < DJ.length; k++) if (c.stamp[k] < DJ[k]) DJ[k] = c.stamp[k]; } } // (full: nothing joins the bonus spring's ring: it would run weak water in across it)
    yield; const side = toSide ?? sideOf(x, z), t = new Float64Array(GN * GN).fill(Infinity), prev = new Int32Array(GN * GN).fill(-1); HN = 0;
    const push = hpush;
    const ix = ((Math.floor(x / 2) % GN) + GN) % GN, iz = ((Math.floor(z / 2) % GN) + GN) % GN, c0 = iz * GN + ix;
    t[c0] = 0; push(c0, 0); let goal = -1, bestC = c0, joined = false, tick = 0;
    while (HN > 0) {
      if (++tick === 150) { tick = 0; yield; }
      const c = hpop(), v = hpop.v; if (v > t[c]) continue;
      if (IN[c] > -C.lip - 1.5 && IN[c] <= -C.lip + 0.5 && UU[c] >= u0 && UU[c] <= u1 && Math.abs(UU[c]) <= rift.half - C.tip && sideOf(...cellXZ(c)) === side) { goal = c; break; }
      if (v > 16 && DJ[c] < half + F.joinAt && PHI[c] < PHI[c0] - 12) { goal = c; joined = true; break; } // it runs into another current, and joins it (a confluence: it closes the ground between)
      if (PHI[c] < PHI[bestC]) bestC = c;
      if (v > 400) continue;
      const i = c % GN, j = (c - i) / GN;
      for (let q = 0; q < 8; q++) {
        const a = DIR8[q][0], b = DIR8[q][1], n = (((j + b) % GN + GN) % GN) * GN + (((i + a) % GN + GN) % GN), l = DIR8[q][2];
        if (PHI[n] > PHI[c] - F.slope * l * smooth(4, 12, -IN[c])) continue; // always down toward the rift (within a few metres of its lip it may run along it, never up)
        if (IN[n] > -C.lip + 0.5) continue;
        const startOK = v < 12 && from; // an arm may leave its own spring through the ground the spring has claimed
        if (KEPT[n] < half + 0.5 && !(startOK && KEPT[n] > -2)) continue;
        const nr = startOK ? 99 : DIST[n]; // (leaving its own spring, the spring's other arm does not count)
        if (nr < half + 1.4) continue; // (it may come up to another current, and join it; `gap` is kept where it is laid alongside, below)
        const room = Math.min(KEPT[n] - half, nr - half - C.gap), cost = l * (1 + 1.5 / (1 + Math.max(0, room)) + (nr < half + C.gap && !startOK ? 2 : 0)); // running alongside another current, closer than `gap`, is dear: it joins it or keeps off // a little dearer close to things: the middle of the way between them
        const away = sib && !startOK ? l * F.spread * smooth(F.apartSib, 2, sib.stamp[n]) : 0; // (full: an arm keeps away from its spring's other arm, so the ground between them is wide)
        if (v + cost + away < t[n]) { t[n] = v + cost + away; prev[n] = c; push(n, v + cost + away); }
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
      const [ax, az] = out.at(-2), [bx, bz] = out.at(-1), l = Math.hypot(bx - ax, bz - az) || 1, on = joined ? F.joinOver + (F.joinAt - 1.6) : C.over; out.push([bx + ((bx - ax) / l) * on, bz + ((bz - az) / l) * on]); L += on; }
    return { pts: out, L, end: joined ? 'join' : goal >= 0 ? 'lip' : 'open' };
  }
  const toLip = (x, z, u, half, from = null) => route(x, z, half, u - 5, u + 5, from);
  const H = rift.half + 1, U0 = K.ground + 3; // the lip it may pour over: clear of the Shearer's ground, short of the rift's ends // the lip it may pour over: clear of the Shearer's ground, short of the rift's ends
  const uOf = (x, z) => wrap(x - rift.x) * rift.tx + wrap(z - rift.z) * rift.tz;
  const allowed = (u) => Math.sign(u || 1) * clamp(Math.abs(u), U0, H);
  // (2) the bonus spring: strong, its ring of water welling up out of the bed, a strong tail from it toward the rift (the full form lays it first:
  // it wants the most room, and with five ridge springs down first there was often none left for it)
  const SP = C.spring; let wants = 0;
  function* laySpring() { wants = C.strong.wants[0] + Math.floor(rand() * (C.strong.wants[1] - C.strong.wants[0] + 1));
  { const at = yield* spot(30, 76, SP.r1 + SP.clear, 1500);
    if (at) {
      const s = { id: 'spring', kind: 'spring', tier: 'strong', U: C.strong.U, x: at[0], z: at[1], r0: SP.r0, r1: SP.r1, wants, bonus: true };
      laid.push(s);
      const g = down(s.x, s.z), H = C.strong.half, x0 = s.x + g.ux * (SP.r1 - 2), z0 = s.z + g.uz * (SP.r1 - 2);
      if (F.tailTo) { // (full) routed on down to the rift's lip, or into another current: spring and tail are one strong wall from the spring to the rift
        const t = yield* route(x0, z0, H, -(rift.half + 1), rift.half + 1, s);
        if (closed(t) && t.L >= C.tail[0]) laid.push({ id: 'tail', kind: 'stream', tier: 'strong', U: C.strong.U, half: H, wants, pts: thin(t.pts), from: s, end: t.end });
      } else {
        const t = trace(x0, z0, g.ux, g.uz, H, { most: rr(...C.tail), from: s });
        if (t.L >= C.tail[0] - 2) laid.push({ id: 'tail', kind: 'stream', tier: 'strong', U: C.strong.U, half: H, wants, pts: thin(t.pts), from: s });
      }
    }
  }
  }
  // (2c) (full) the strong reach: a strong stream laid across the way from the start to a place the dive goes to (a swarm's home, the garden, the
  // station), rising a little uphill of that way's middle and running down across it to the lip or into another current. Straight across it is the
  // short way, and it wants the oars, a sprint and the length the bonus spring wants; a shorter fish is swept down it; round its head is the long,
  // safe way (the proof holds that a way round is there). It also holds hunters out at its edge, as all strong water does: an escape from a pack.
  // Laid straight after the bonus spring, before the ridge springs take the room.
  function* layReach() {
    if (!F.reach || !wants) return;
    const goals = [...(world.schools || []).filter((sc) => sc.hx !== undefined && !sc.bloom).map((sc) => [sc.hx, sc.hz]), ...(garden ? [[garden.x, garden.z]] : []), ...(world.react?.stations || []).map((st) => [st.x, st.z])];
    for (let a = 0; a < 40 && goals.length; a++) {
      yield;
      const half = C.strong.half, at = yield* spot(34, 74, half + 1, 60); if (!at) continue; // a head anywhere on the upper slopes; then which way from the start it crosses
      const t = yield* route(at[0], at[1], half, -(rift.half + 1), rift.half + 1); if (!closed(t) || t.L < 30) continue;
      let pick = null;
      for (const [px, pz] of goals) { const dx = wrap(px - S0.x), dz = wrap(pz - S0.z), L = Math.hypot(dx, dz); if (L < F.reach[0] || L > F.reach[1]) continue;
        let near = Infinity, along = 0, run = 0; for (let i = 0; i < t.pts.length; i++) { const [qx, qz] = t.pts[i]; if (i) run += Math.hypot(qx - t.pts[i - 1][0], qz - t.pts[i - 1][1]);
          const ox = wrap(qx - S0.x), oz = wrap(qz - S0.z), u = clamp((ox * dx + oz * dz) / (L * L), 0.1, 0.9), d = Math.hypot(ox - dx * u, oz - dz * u); if (d < near) { near = d; along = run; } }
        if (near <= 2.5 && along >= 24 && (!pick || along > pick.along)) pick = { px, pz, along }; } // (it crosses that way between its ends, and far enough down from its head that round is the long way)
      if (!pick) continue;
      const [px, pz] = [pick.px, pick.pz];
      laid.push({ id: 'reach', kind: 'stream', tier: 'strong', U: C.strong.U, half, wants, pts: thin(t.pts), end: t.end, across: [px, pz] }); break;
    }
  }
  if (F.springFirst) { yield* laySpring(); yield* layReach(); }
  // (1) ridge springs: water rising on the watershed, the line farthest from the rift, one arm running down each face of it to the lip. Each
  // is a cut from the rift round the band and back to the rift: with two or three of them the band falls into zones that are left only by
  // crossing a current (with the water, so drifted toward the rift) or over the rift itself.
  const top = Math.max(...PHI), ridges = F.ridges[0] + Math.floor(rand() * (F.ridges[1] - F.ridges[0] + 1)), tops = [];
  for (let a = 0; a < 60 && tops.length < ridges; a++) {
    yield;
    const at = yield* spot(top - F.top, top + 1, 2, 300); if (!at) break;
    if (tops.some((q) => Math.hypot(wrap(q[0] - at[0]), wrap(q[1] - at[1])) < F.apart)) continue;
    const uv = uOf(at[0], at[1]), lo = uv < 0, src = { id: `ridge${tops.length}`, kind: 'vent', x: at[0], z: at[1] }, got = [];
    for (const sd of [1, -1]) { if (F.closed && sd < 0 && !got.length) break; const half = rr(...C.weak.half), t = yield* route(at[0], at[1], half, lo ? -H : -H, lo ? H : H, src, sd, F.closed ? got[0] || null : null);
      if (t.L >= C.least && (t.end === 'lip' || (F.closed && t.end === 'join'))) { const a = { id: `${src.id}${sd > 0 ? 'a' : 'b'}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), from: src, end: t.end }; got.push(a); laid.push(a); } } // (full: an arm may close on another current, as a V spring's do)
    if (got.length === 2) tops.push(at); else for (const a of got) laid.splice(laid.indexOf(a), 1); // (each arm is laid as it is routed, so the next keeps off it)
  }
  // (1b) end springs: water rising past each end of the rift, an arm down to each of its faces near that end. The ground they close round
  // the rift's end is a zone of its own (left by crossing an arm, with the water, or over the rift)
  for (const e of [-1, 1]) {
    if (rand() > C.ends) continue;
    for (let a = 0; a < 14; a++) {
      yield;
      const d = rift.half + rr(12, 24), j = rr(-8, 8), x = rift.x + rift.tx * d * e + rift.nx * j, z = rift.z + rift.tz * d * e + rift.nz * j;
      if (blocked(x, z, 2) || clearOf(x, z, 2) < C.gap) continue;
      const src = { id: `end${e > 0 ? 'R' : 'L'}`, kind: 'vent', x, z }, got = [], lo = Math.max(U0, rift.half - 18), hi = rift.half - C.tip;
      for (const sd of [1, -1]) { const half = rr(...C.weak.half), t = yield* route(x, z, half, e > 0 ? lo : -hi, e > 0 ? hi : -lo, src, sd);
        if (t.L >= 14 && t.end === 'lip') { const a = { id: `${src.id}${sd > 0 ? 'a' : 'b'}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), from: src, end: t.end }; got.push(a); laid.push(a); } }
      if (got.length === 2) break; for (const a of got) laid.splice(laid.indexOf(a), 1);
    }
  }
  if (!F.springFirst) yield* laySpring();
  // (2b) the trunk: a weak stream rising beside the start, running toward the rift
  { const g = down(S0.x, S0.z), side = rand() < 0.5 ? -1 : 1;
    for (let i = 0; i < 30; i++) {
      yield;
      const off = rr(19, 25), back = rr(-8, 6), x = S0.x - g.uz * side * off + g.ux * back, z = S0.z + g.ux * side * off + g.uz * back, half = rr(...C.weak.half);
      if (blocked(x, z, half) || clearOf(x, z, half) < C.gap) continue;
      const t = yield* route(x, z, half, -H, H); if (t.L < 30 || (F.trunkClosed && !closed(t))) continue; // (full: it must reach the lip or another current: it is the ride)
      laid.push({ id: 'trunk', kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), end: t.end }); break;
    }
  }
  // (3) springs with two weak arms each, one to each side of where it rises
  const arms = F.arms[0] + Math.floor(rand() * (F.arms[1] - F.arms[0] + 1));
  for (let a = 0, made = 0; a < (F.closed ? 120 : 60) && made < arms; a++) {
    yield;
    const at = F.closed ? yield* spot(28, 76, 5) : yield* spot(40, 72, 5); if (!at) break;
    const uv = clamp(uOf(at[0], at[1]), -H, H), uc = clamp(uv, -H + 12, H - 12), src = { id: `vent${made}`, kind: 'vent', x: at[0], z: at[1] }, got = [];
    let ua = uc - rr(16, 34), ub = uc + rr(16, 34); if (ua > -U0 && ua < U0) ua = -rr(U0, H); if (ub > -U0 && ub < U0) ub = rr(U0, H); ua = clamp(ua, -H, H); ub = clamp(ub, -H, H);
    if (Math.abs(ua - ub) < 14) continue;
    for (const [u, sd] of [[ua, 'a'], [ub, 'b']]) { if (F.closed && sd === 'b' && !got.length) break; // (full: the first arm did not close: the spring is given up)
      const half = rr(...C.weak.half), sib = F.closed ? got[0] || null : null, t = sd === 'a' ? yield* route(at[0], at[1], half, -H, uc - 8, src, null, sib) : yield* route(at[0], at[1], half, uc + 8, H, src, null, sib);
      if (t.L >= F.least && (!F.closed || closed(t))) { const a = { id: `arm${made}${sd}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), from: src, end: t.end }; got.push(a); laid.push(a); } }
    if (got.length === 2) made++; else for (const a of got) laid.splice(laid.indexOf(a), 1);
  }
  // (3b) (full) forks: a weak current splits, a branch leaving one bank of it and running on across the band until it joins another current or pours
  // over the lip. Parent, branch and what it joins close the ground between them: each fork cuts a zone in two (the arms of a V close only a wedge)
  const forks = F.forks ? F.forks[0] + Math.floor(rand() * (F.forks[1] - F.forks[0] + 1)) : 0;
  for (let a = 0, made = 0; a < 40 && made < forks; a++) {
    yield;
    const ps = laid.filter((c) => c.kind === 'stream' && c.tier === 'weak' && c.pts.length > 4); if (!ps.length) break;
    const par = ps[Math.floor(rand() * ps.length)], L = par.pts.length, i = Math.max(1, Math.min(L - 3, Math.floor(rr(0.2, 0.65) * L))), [ax, az] = par.pts[i], [bx, bz] = par.pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1;
    const sd = rand() < 0.5 ? -1 : 1, half = rr(...C.weak.half), off = par.half + half * 0.5, x = ax + ((bz - az) / l) * sd * off, z = az - ((bx - ax) / l) * sd * off;
    if (blocked(x, z, half, true) || rift.in(x, z) > -(half + 6)) continue;
    const t = yield* route(x, z, half, -H, H, par, null, par);
    if (t.L < F.least || !closed(t)) continue;
    laid.push({ id: `fork${made}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin([[ax, az], ...t.pts]), from: par, end: t.end }); made++;
  }
  // (4) lone weak streams
  const lone = F.lone[0] + Math.floor(rand() * (F.lone[1] - F.lone[0] + 1));
  for (let a = 0, made = 0; a < 40 && made < lone; a++) {
    yield;
    const at = yield* spot(32, 72, 5); if (!at) break;
    const half = rr(...C.weak.half), t = yield* route(at[0], at[1], half, -H, H); if (t.L < C.least) continue;
    laid.push({ id: `lone${made}`, kind: 'stream', tier: 'weak', U: C.weak.U, half, pts: thin(t.pts), end: t.end }); made++;
  }
  const list = laid.filter((c) => c.kind === 'stream' || c.kind === 'spring');
  const field = makeField(list, size);
  const spring = list.find((c) => c.bonus) || null;
  const vents = laid.filter((c) => c.from && c.from.kind === 'vent').map((c) => c.from).filter((v, i, a) => a.indexOf(v) === i).map((v) => ({ x: v.x, z: v.z }));
  return { band, seed, attempt, form, list, field, spring, wants: spring ? wants : null, vents, cache: spring ? { x: spring.x, z: spring.z } : null, keep };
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
  const sp = plan.spring, eye = sp ? lab[(Math.floor(sp.z / cell) % N) * N + (Math.floor(sp.x / cell) % N)] >= 0 : false; // (the bonus spring's calm eye is a zone of its own once it is wider than `least`)
  return { n: keep.length, real: keep.length - (eye ? 1 : 0), eye, lab, N, cell, areas: keep.map((i) => sizes[i]) };
}
// ------------------------------------------------------------------ the proof (Currents 2): the safety rules, on a grid of the band
// The same rules tools/currents_fn.mjs proves on a 1 m grid for every world, here on a 2 m grid for the page (each attempt of `layBand`):
//   (a) the rift is reached from the start at a plain swim without ever entering strong water;
//   (b) every cell the shortest fish (MIN_SEGS: its upstream push in strong water counts `short`) can get INTO, with the oars and a sprint at their
//       best, gets back to the start's zone at a plain swim with no stamina; (c) none of those ways needs strong water;
//   (d) the bonus spring's eye is reached by a body as long as it wants with the oars and a sprint, and NOT by the shortest body, a sprint alone or
//       the oars alone; it is left with the water; (e) the band is cut into at least two zones;
//   (f) (Currents 2) nothing the dive needs is behind strong water: the band's keeper's ground, the rift, the octopus's garden, the cleaning station
//       and at least one swarm's home are each reached from the start AND left back to the start's zone at a plain swim without strong water.
// A fish moves from a cell to any of its neighbours (16 ways on a 2 m grid, 32 on 1 m) if it can make way that way through the water there,
// steering against the drift across it. Length does not enter (f): without strong water, length changes nothing.
export const SPEED = { plain: 3.3, sprint: 6.4, oars: 3.3 * 2.15, oarsSprint: 6.4 * 2.15, oarsFive: 3.3 * 1.75 }; // rig.js SPEED, main.js OARS: five voices and eight drive
export const MIN_SEGS = 4;
export function flowGrid(plan, world, cell = 1) { return drain(flowGridSteps(plan, world, cell)); }
function* flowGridSteps(plan, world, cell = 1) {
  const N = Math.round(world.size / cell), f = plan.field, U = new Float32Array(N * N * 2), K = new Float32Array(N * N), T = new Uint8Array(N * N), wall = new Uint8Array(N * N), rift = new Uint8Array(N * N), o = {};
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { if ((i & 15) === 0) yield;
    const x = (i + 0.5) * cell, z = (j + 0.5) * cell, w = f.at(x, z, o), c = j * N + i;
    U[c * 2] = w.x; U[c * 2 + 1] = w.z; K[c] = w.k; T[c] = w.tier === 'strong' ? 2 : w.tier ? 1 : 0;
    const R = world.rift.in(x, z) > -4 || Math.hypot(world.wrap(x - world.goal.x), world.wrap(z - world.goal.z)) < 20; rift[c] = R ? 1 : 0;
    wall[c] = (w.inside || w.k > 0.08 ? 1 : 0) | (R ? 2 : 0);
  } }
  const NB = [[1, 0], [1, 1], [2, 1], ...(cell <= 1 ? [[3, 1], [3, 2]] : [])].flatMap(([a, b]) => { const q = []; for (const [p, r] of [[a, b], [b, a]]) for (const sx of [1, -1]) for (const sz of [1, -1]) q.push([p * sx, r * sz]); return q; })
    .filter((v, i, A) => A.findIndex((w) => w[0] === v[0] && w[1] === v[1]) === i).map(([a, b]) => { const l = Math.hypot(a, b); return [a, b, a / l, b / l, l]; });
  const NK = NB.length, NX = new Int32Array(N * N * NK), MX = new Int32Array(N * N * NK), BX = new Int32Array(N * N * NK), BM = new Int32Array(N * N * NK); // each cell's neighbours, and the cell halfway, forward and back
  for (let c = 0; c < N * N; c++) { if ((c & 15) === 0) yield; const i = c % N, j = (c - i) / N; for (let k = 0; k < NK; k++) { const [a, b] = NB[k], at = (p, q) => (((j + q) % N + N) % N) * N + (((i + p) % N + N) % N);
    NX[c * NK + k] = at(a, b); MX[c * NK + k] = at(Math.trunc(a / 2), Math.trunc(b / 2)); BX[c * NK + k] = at(-a, -b); BM[c * NK + k] = at(-Math.trunc(a / 2), -Math.trunc(b / 2)); } }
  return { N, cell, U, K, T, wall, rift, NB, NK, NX, MX, BX, BM, idx: (x, z) => { const i = ((Math.floor(x / cell) % N) + N) % N, j = ((Math.floor(z / cell) % N) + N) % N; return j * N + i; }, at: (c) => [((c % N) + 0.5) * cell, (Math.floor(c / N) + 0.5) * cell] };
}
// how fast a fish of own speed s makes way along (dx, dz) in water (ux, uz); 0 if it cannot. grip: its upstream push in strong water counts that much
function way(s, ux, uz, dx, dz, strong, grip) {
  const ua = ux * dx + uz * dz, upx = ux - ua * dx, upz = uz - ua * dz, across = Math.sqrt(upx * upx + upz * upz);
  let se = s; if (strong && grip < 1) { const sp = Math.sqrt(ux * ux + uz * uz) || 1; if ((dx * ux + dz * uz) / sp < 0) se = s * grip; }
  if (across > se) return 0; const v = Math.sqrt(se * se - across * across) + ua; return v > 0.25 ? v : 0;
}
function heap() { let V = new Float64Array(1024), C = new Int32Array(1024), n = 0;
  return { get n() { return n; }, push(c, v) { if (n === V.length) { const V2 = new Float64Array(n * 2), C2 = new Int32Array(n * 2); V2.set(V); C2.set(C); V = V2; C = C2; }
      let i = n++; V[i] = v; C[i] = c; while (i > 0) { const p = (i - 1) >> 1; if (V[p] <= V[i]) break; const tv = V[p], tc = C[p]; V[p] = V[i]; C[p] = C[i]; V[i] = tv; C[i] = tc; i = p; } },
    pop() { const c = C[0], v = V[0]; n--; if (n > 0) { V[0] = V[n]; C[0] = C[n]; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < n && V[l] < V[m]) m = l; if (r < n && V[r] < V[m]) m = r; if (m === i) break; const tv = V[m], tc = C[m]; V[m] = V[i]; C[m] = C[i]; V[i] = tv; C[i] = tc; i = m; } } this.v = v; return c; } }; }
// quickest times from a set of cells (Dijkstra, forward) or, with back, to a set of cells from every cell (the moves run backwards).
// o: { s (own speed), grip, noStrong (never into strong water; back: nor out of it), flow (false: still water), block (cells not to be entered) }
export function reach(G, from, o, back = false) { return drain(reachSteps(G, from, o, back)); }
export function* reachSteps(G, from, o, back = false) {
  const { N, U, T, NB, NK } = G, t = new Float64Array(N * N).fill(Infinity), H = heap(), still = o.flow === false, bl = o.block, TO = back ? G.BX : G.NX, MID = back ? G.BM : G.MX, grip = o.grip ?? 1, s = o.s;
  for (const c of from) { t[c] = 0; H.push(c, 0); }
  let tick = 0;
  while (H.n) {
    if (++tick === 100) { tick = 0; yield; }
    const c0 = H.pop(), v = H.v; if (v > t[c0]) continue;
    for (let k = 0; k < NK; k++) {
      const nb = NB[k], dx = nb[2], dz = nb[3], l = nb[4], o2 = TO[c0 * NK + k], m = MID[c0 * NK + k];
      const c = back ? o2 : c0, n = back ? c0 : o2; // the move is c -> n
      if (bl && (bl[n] || bl[m] || bl[c])) continue;
      if (o.noStrong && (T[n] === 2 || T[m] === 2) && T[c] !== 2) continue; // into strong water: not on a way that must not need it
      if (back && o.noStrong && T[c] === 2) continue; // (c): a way that starts outside strong water does not pass through it
      // the water on the move: its two ends, and on a long move (two or three cells) the cell between as well (Currents 2: with its two ends alone a
      // long move could pass the bonus spring's ring of strong water in two strides, from its slow edge to its slow edge)
      const mm = m !== c && m !== n, ux = still ? 0 : mm ? (U[c * 2] + U[m * 2] + U[n * 2]) / 3 : (U[c * 2] + U[n * 2]) / 2, uz = still ? 0 : mm ? (U[c * 2 + 1] + U[m * 2 + 1] + U[n * 2 + 1]) / 3 : (U[c * 2 + 1] + U[n * 2 + 1]) / 2;
      const sp = way(s, ux, uz, dx, dz, T[c] === 2 || T[n] === 2 || (mm && T[m] === 2), grip); if (!sp) continue;
      const nv = v + (l * G.cell) / sp; if (nv < t[o2]) { t[o2] = nv; H.push(o2, nv); }
    }
  }
  return t;
}
export const backTimes = (G, to, o) => reach(G, to, o, true);
const backSteps = (G, to, o) => reachSteps(G, to, o, true);
export function zonesG(G, least = 150) { return drain(zonesGSteps(G, least)); }
function* zonesGSteps(G, least = 150) {
  const { N, wall } = G, lab = new Int32Array(N * N).fill(-1), list = [];
  for (let c0 = 0; c0 < N * N; c0++) {
    if ((c0 & 4095) === 0) yield;
    if (wall[c0] || lab[c0] >= 0) continue;
    const q = [c0], cells = []; lab[c0] = list.length;
    while (q.length) { if ((cells.length & 511) === 511) yield; const c = q.pop(); cells.push(c); const i = c % N, j = (c - i) / N;
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const n = (((j + b) % N + N) % N) * N + (((i + a) % N + N) % N); if (!wall[n] && lab[n] < 0) { lab[n] = list.length; q.push(n); } } }
    list.push(cells);
  }
  return { lab, big: list.map((cells, id) => ({ id, cells, area: cells.length * G.cell * G.cell })).filter((z) => z.area >= least) };
}
// what the dive needs, as places on the band: [{ name, x, z, r, kind }] (kind: 'keeper', 'garden', 'station', 'food'); the rift is its own
export function needs(world, { garden = null } = {}) {
  const out = [{ name: 'the band’s keeper', kind: 'keeper', x: world.goal.x, z: world.goal.z, r: 20 }];
  if (garden) out.push({ name: 'the octopus’s garden', kind: 'garden', x: garden.x, z: garden.z, r: Math.min(3, garden.R) });
  for (const st of world.react?.stations || []) out.push({ name: 'the cleaning station', kind: 'station', x: st.x, z: st.z, r: 2 });
  (world.schools || []).forEach((sc, i) => { if (sc.hx !== undefined && !sc.bloom) out.push({ name: `swarm ${i}`, kind: 'food', x: sc.hx, z: sc.hz, r: 2 }); });
  return out;
}
const cellsNear = (G, world, x, z, r) => { const out = [], R = Math.ceil(r / G.cell) + 1, ci = Math.floor(x / G.cell), cj = Math.floor(z / G.cell);
  for (let dj = -R; dj <= R; dj++) for (let di = -R; di <= R; di++) { const c = G.idx((ci + di + 0.5) * G.cell, (cj + dj + 0.5) * G.cell), [cx, cz] = G.at(c); if (Math.hypot(world.wrap(cx - x), world.wrap(cz - z)) <= r) out.push(c); }
  if (!out.length) out.push(G.idx(x, z)); return out; };
export function prove(plan, world, opts = {}) { return drain(proveSteps(plan, world, opts)); }
export function* proveSteps(plan, world, { cell = 1, extras = {}, G = null, spring = cell <= 1 } = {}) { // spring: prove (d) (on a 2 m grid the ring's 7 m of strong water is
  // too few cells to hold a fish out, so the page leaves the bonus spring's ring and eye to the 1 m proof, which holds them in every world: they are
  // one shape, the same in every world; the page proves everything outside the ring)
  G ??= yield* flowGridSteps(plan, world, cell); const S0 = world.spawn, start = [G.idx(S0.x, S0.z)], fail = [], NN = G.N * G.N;
  const riftCells = []; for (let c = 0; c < NN; c++) if (G.rift[c]) riftCells.push(c);
  const Z = yield* zonesGSteps(G), startZone = Z.lab[start[0]], home = []; for (let c = 0; c < NN; c++) if (Z.lab[c] === startZone) home.push(c);
  if (startZone < 0) fail.push('the start lies in a current');
  const best = (t, cs) => { let m = Infinity; for (const c of cs) if (t[c] < m) m = t[c]; return m; };
  // (a) the rift at a plain swim, no strong water
  const a = yield* reachSteps(G, start, { s: SPEED.plain, noStrong: true }), ta = best(a, riftCells);
  if (!isFinite(ta)) fail.push('(a) the rift cannot be reached at a plain swim without strong water');
  // (b)+(c): everything the shortest fish can get into, at its best; then back to the start's zone at a plain swim (searched backwards from home)
  const into = yield* reachSteps(G, start, { s: SPEED.oarsSprint, grip: CURRENTS.strong.short });
  const back = yield* backSteps(G, home, { s: SPEED.plain, noStrong: true }), backAny = yield* backSteps(G, home, { s: SPEED.plain });
  let trapped = 0, needStrong = 0, firstTrap = null;
  const sp0 = plan.spring, inRing = (c) => { if (spring || !sp0) return false; const [x, z] = G.at(c); return Math.hypot(world.wrap(x - sp0.x), world.wrap(z - sp0.z)) < sp0.r1 + 1; };
  for (let c = 0; c < NN; c++) { if (!isFinite(into[c]) || inRing(c)) continue;
    if (G.T[c] === 2) { if (!isFinite(backAny[c])) { trapped++; firstTrap ??= c; } continue; } // in strong water itself: let out the way it goes
    if (!isFinite(back[c])) { if (isFinite(backAny[c])) needStrong++; else { trapped++; firstTrap ??= c; } } }
  if (trapped) fail.push(`(b) ${trapped} cells the shortest fish can get into have no way back at a plain swim (first at ${G.at(firstTrap).map((v) => v.toFixed(0))})`);
  if (needStrong) fail.push(`(c) from ${needStrong} cells the way back needs strong water`);
  // (d) the bonus spring's eye
  let d = null;
  if (!plan.spring) fail.push('(d) no bonus spring was laid');
  else if (spring) {
    const sp = plan.spring, eye = cellsNear(G, world, sp.x, sp.z, sp.r0 - 1.2);
    const long = best(yield* reachSteps(G, start, { s: SPEED.oarsSprint, grip: 1 }), eye), short = best(into, eye), sprint = best(yield* reachSteps(G, start, { s: SPEED.sprint, grip: 1 }), eye), oars = best(yield* reachSteps(G, start, { s: SPEED.oars, grip: 1 }), eye);
    const out = best(backAny, eye); // (out of the eye is through the ring: with the water)
    d = { long, short, sprint, oars, out };
    if (!isFinite(long)) fail.push('(d) the eye cannot be reached even by a long fish with the oars and a sprint');
    if (isFinite(short)) fail.push('(d) the shortest fish gets into the eye');
    if (isFinite(sprint)) fail.push('(d) a sprint alone gets into the eye');
    if (isFinite(oars)) fail.push('(d) the oars without a sprint get into the eye');
    if (!isFinite(out)) fail.push('(d) the eye is not left with the water');
  }
  if (plan.zones && plan.zones.n < 2) fail.push(`(e) only ${plan.zones.n} zones`);
  // (f) what the dive needs: there and back at a plain swim, no strong water
  const ess = needs(world, extras).map((p) => { const cs = cellsNear(G, world, p.x, p.z, p.r); return { ...p, to: best(a, cs), fro: best(back, cs) }; });
  ess.push({ name: 'the rift', kind: 'rift', x: world.goal.x, z: world.goal.z, to: ta, fro: best(back, riftCells) });
  for (const e of ess) if (e.kind !== 'food' && !(isFinite(e.to) && isFinite(e.fro))) fail.push(`(f) ${e.name} is not reached and left at a plain swim without strong water`);
  const food = ess.filter((e) => e.kind === 'food'), fed = food.filter((e) => isFinite(e.to) && isFinite(e.fro)).length;
  if (food.length && !fed) fail.push('(f) no swarm is reached and left at a plain swim without strong water');
  return { ok: !fail.length, fail, G, Z, ta, startZone, d, home, riftCells, ess, fed, foods: food.length };
}
// Rides and crossings (Currents 2; the page marks them, the Workbench goes to them, tools/currents_fn.mjs measures them).
//   a ride: a current whose head lies within `ride.near` of a place the dive needs (the start, the garden, the station, a swarm's home) and which
//     carries a fish from there to the rift in `ride.gain` of the time a plain swim in still water takes (swim to its head, then go with the water);
//   a crossing: from the start to each place the dive goes to (those above, the bonus spring, the band's keeper), the straight way (currents
//     crossed) against the way round (no current entered: over the rift is allowed); `save` metres, Infinity where no way round exists.
export function routes(plan, world, G, extras = {}) { return drain(routesSteps(plan, world, G, extras)); }
function* routesSteps(plan, world, G, extras = {}) {
  const S0 = world.spawn, places = [{ name: 'the start', kind: 'start', x: S0.x, z: S0.z }, ...needs(world, extras).filter((p) => p.kind !== 'keeper')], R = CURRENTS.ride;
  const riftCells = []; for (let c = 0; c < G.N * G.N; c++) if (G.rift[c]) riftCells.push(c);
  const tf = yield* backSteps(G, riftCells, { s: SPEED.plain }), ts = yield* backSteps(G, riftCells, { s: SPEED.plain, flow: false }), rides = [];
  for (const c of plan.list) {
    if (c.kind !== 'stream' || !(c.end === 'lip' || c.end === 'join' || c.id === 'tail')) continue;
    const [hx, hz] = c.pts[Math.min(1, c.pts.length - 1)];
    let pick = null;
    for (const p of places) { const dh = Math.hypot(world.wrap(hx - p.x), world.wrap(hz - p.z)); if (dh > R.near) continue;
      const t = dh / SPEED.plain + tf[G.idx(hx, hz)], still = ts[G.idx(p.x, p.z)]; if (isFinite(t) && t <= R.gain * still && (!pick || t / still < pick.t / pick.still)) pick = { id: c.id, tier: c.tier, from: p.name, x: hx, z: hz, t, still }; }
    if (pick) rides.push(pick);
  }
  const start = [G.idx(S0.x, S0.z)], cur = new Uint8Array(G.N * G.N), strong = new Uint8Array(G.N * G.N);
  for (let c = 0; c < cur.length; c++) { cur[c] = G.wall[c] & 1; strong[c] = G.T[c] === 2 && G.K[c] > 0.08 ? 1 : 0; }
  const free = yield* reachSteps(G, start, { s: 1, flow: false }), round = yield* reachSteps(G, start, { s: 1, flow: false, block: cur }), roundS = yield* reachSteps(G, start, { s: 1, flow: false, block: strong });
  const to = [...places.filter((p) => p.kind !== 'start'), ...(plan.spring ? [{ name: 'the bonus spring', kind: 'bonus', x: plan.spring.x, z: plan.spring.z }] : []), { name: 'the band’s keeper', kind: 'keeper', x: world.goal.x, z: world.goal.z }];
  yield; const crossings = to.map((p) => { const c = G.idx(p.x, p.z), cross = free[c], r = round[c], rs = roundS[c];
    // where the straight way meets moving water: walked from the start in half-metre steps
    const dx = world.wrap(p.x - S0.x), dz = world.wrap(p.z - S0.z), L = Math.hypot(dx, dz) || 1; let at = null, tier = null, id = null;
    for (let s = 0; s < L; s += 0.5) { const x = S0.x + (dx / L) * s, z = S0.z + (dz / L) * s, w = plan.field.at(x, z); if (w.inside || w.k > 0.08) { if (!at) { at = [x, z]; tier = w.tier; id = w.c?.id ?? w.inside?.id; } if (w.tier === 'strong') { tier = 'strong'; id = w.c?.id; } } }
    return { to: p.name, kind: p.kind, x: p.x, z: p.z, cross, round: r, save: r - cross, strongSave: rs - cross, at, tier, id }; });
  return { rides, crossings };
}
// lay the band's currents (Currents 2): the full form's attempts in turn until one is proved on the page's own grid (every safety rule above),
// has a ride and cuts the band into `zones` zones (the bonus spring's eye is one of them, as it was in the trial's count); else the proved attempt
// of the full form nearest that; else the trial's form ('simple'), proved the same way; else the trial's first attempt (tools/currents_fn.mjs
// would name such a world: none in the worlds measured). tools/currents_fn.mjs proves the choice again on a 1 m grid, world by world.
export function layBand(world, seed, band, extras = {}) { return drain(layBandSteps(world, seed, band, extras)); }
export function* layBandSteps(world, seed, band, extras = {}) {
  { const R = world.ride; if (R?.plan && R.band === band && R.seed === seed && sameExtras(R.extras, extras)) { const plan = R.plan; R.plan = null; return plan; } } // (the 2nd band's laying, made once already when the band was built to judge where the coiled ancestor stands: ride.js; handed over once)
  for (const form of ['full', 'simple']) {
    const F = CURRENTS.form[form]; let best = null;
    for (let attempt = 0; attempt < F.tries; attempt++) {
      const plan = yield* layCurrentsSteps(world, seed, band, extras, attempt, form); if (!plan.spring) continue;
      const G = yield* flowGridSteps(plan, world, 2), z = yield* zonesFromSteps(G, plan); plan.zones = z; // (the page's grid gives the zones too: the same cut as zonesOf)
      const inZ = z.real >= F.zones[0] && z.real <= F.zones[1]; if (!inZ && best?.inZ) continue;
      const proof = yield* proveSteps(plan, world, { cell: 2, extras, G }); if (!proof.ok) continue;
      const r = yield* routesSteps(plan, world, G, extras); plan.rides = r.rides; plan.crossings = r.crossings; plan.proved = { cell: 2, form };
      const across = r.crossings.some((c) => c.tier === 'strong' && c.kind !== 'bonus' && c.strongSave >= 20);
      const score = (inZ ? 100 : 0) + (r.rides.length ? 50 : 0) + (across ? 20 : 0) - Math.abs(z.real - F.zones[0]);
      if (inZ && (form === 'simple' || (r.rides.length && (across || attempt >= F.picky)))) return plan; // (the first `picky` attempts also want a crossing of strong water that saves 20 m)
      if (!best || score > best.score) best = { plan, score, inZ };
    }
    if (best) return best.plan;
  }
  const plan = yield* layCurrentsSteps(world, seed, band, extras, 0, 'simple'); yield; plan.zones = zonesOf(plan, world); plan.proved = null; plan.rides = []; plan.crossings = []; return plan;
}
const sameExtras = (a, b) => { const g = (x) => x ? [x.x, x.z, x.R] : null, h = (l) => (l || []).map((p) => [p.x, p.z]);
  return JSON.stringify([g(a.garden), a.shells || [], h(a.hooks)]) === JSON.stringify([g(b.garden), b.shells || [], h(b.hooks)]); };
// zonesOf's answer from a grid the page has made already (cell 2)
function* zonesFromSteps(G, plan) {
  const Z = yield* zonesGSteps(G), lab = new Int32Array(G.N * G.N).fill(-1), map = new Map(Z.big.map((z, k) => [z.id, k]));
  for (let c = 0; c < lab.length; c++) { const k = map.get(Z.lab[c]); if (k !== undefined) lab[c] = k; }
  const sp = plan.spring, eye = sp ? lab[G.idx(sp.x, sp.z)] >= 0 : false;
  return { n: Z.big.length, real: Z.big.length - (eye ? 1 : 0), eye, lab, N: G.N, cell: G.cell, areas: Z.big.map((z) => z.area) };
}
