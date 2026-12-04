// Two more monuments, built like the game's stonework: flat-shaded triangles, white with their own shading baked
// in, so a band's stone tints them. Metres; the origin is the middle, on the bed.
//   spiralColonnade(): two rows of columns winding inward like the inside of a shell, rising as they close,
//     lintels on top, a carved coil at the heart. The fish swims the corridor between the rows.
//   domedTemple(): a round temple on a stepped podium, its dome broken open on one side; inside, tiers of seats
//     round a dais, chunks of the dome fallen among them. The light comes in through the break.
// (Ported from the owner's artifact "Sunken Monuments", 29 Nov. What the game adds, none of which changes a model as the artifact built it:
//   spiralPlan(): the colonnade as a list of what stands where (columns, fallen drums, beams, rubble), drawn from the same numbers in the same order as
//     spiralColonnade() draws them, so that the game can draw it instanced (one geometry for whole columns, one for broken ones, ...: landmarks.js);
//   TEMPLE.footing, as COLOSSUS.footing: metres the podium's lowest step reaches below the bed (0 as built).
// The game places them as the 4th and 1st bands' landmarks with numbers of its own where the fish's world asks for them: game/landmarks.js.)

import * as THREE from 'three';
import { mesher, ringY, dim } from './kit.js';

export const SPIRAL = { outer: 22, inner: 3.2, turns: 1.55, spacing: 3.3, half: [3.3, 1.7], height: [3.4, 11.5], radius: [0.42, 0.62], broken: 0.14, cross: 3, seed: 311 };
export const TEMPLE = {
  podium: [[15.2, 0.5], [14.4, 0.5], [13.6, 0.5]], ring: 12.6, columns: 18, colH: 9, colR: 0.62, missing: [4, 11],
  band: 1.4, drum: 2.2, dome: { r: 12.9, squash: 0.78, seg: 36, rows: 11, thick: 0.55 },
  hole: { az: 0.35, el: 0.82, size: 0.6 }, oculus: 1.8,
  tiers: [[5.4, 6.8, 0.5], [6.8, 8.2, 1.0], [8.2, 9.6, 1.5], [9.6, 11.0, 2.0]], aisles: 4, dais: [3.1, 0.6], seed: 907,
  footing: 0, // metres the podium's lowest step reaches below the bed (the game's: landmarks.js)
  // (the game's, none of which the artifact had: k, how much bigger the small things are drawn (the fallen drums' spacing, the chunks of dome and the
  // rubble under the break, the carved coil); bandW, half the band's thickness; bay, where the break comes down through the drum and the band to the
  // floor, radians either side of the break's middle (0: no bay, as built); and seats, how many segments a ring of seats has)
  k: 1, bandW: 0.75, bay: 0,
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const arr = (v) => [v.x, v.y, v.z];
const lerp = (a, b, t) => a + (b - a) * t;
const grey = (k) => dim('#ffffff', k);
const rng = (seed) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };

// a fluted column standing at (x, z) from y0: a moulded base, a shaft that narrows a little as it climbs, a cushion
// and a square slab on top. broken: the shaft snaps off ragged at that fraction and there is no top.
function column(m, x, z, y0, h, r, { broken = 0, yaw = 0, rand = Math.random } = {}) {
  m.add(new THREE.CylinderGeometry(r * 1.35, r * 1.5, 0.35, 8), new THREE.Matrix4().makeTranslation(x, y0 + 0.175, z), grey(0.85));
  m.add(new THREE.CylinderGeometry(r * 1.15, r * 1.3, 0.22, 8), new THREE.Matrix4().makeTranslation(x, y0 + 0.46, z), grey(0.9));
  const sh = broken ? h * broken : h - 0.9, ys = [0.57, sh * 0.5, sh].map((y) => y0 + y);
  const rings = ys.map((y, i) => ringY(y, r * [1, 0.95, 0.88][i], 12, { star: 0.9, x, z, turn: yaw }));
  if (broken) rings[2] = rings[2].map((p, k) => [p[0], p[1] + (k % 3 ? -0.15 : 0.35) * (0.6 + rand()), p[2]]);
  m.skin(rings, (i, k) => [grey(k % 2 ? 0.8 : 0.96), grey(k % 2 ? 0.84 : 1)]);
  if (broken) { m.cap(rings[2], [0, 1, 0], grey(0.66), -0.2); return; }
  m.cap(rings[2], [0, 1, 0], grey(0.9));
  m.add(new THREE.CylinderGeometry(r * 1.35, r * 0.9, 0.4, 8), new THREE.Matrix4().makeTranslation(x, y0 + sh + 0.2, z), grey(0.95));
  m.add(new THREE.BoxGeometry(r * 2.9, 0.42, r * 2.9), new THREE.Matrix4().compose(V(x, y0 + sh + 0.61, z), new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), yaw), V(1, 1, 1)), grey(1));
}
// a squared beam from a to b (a lintel), w wide and t deep
function beam(m, a, b, w, t, tone = grey(0.97)) {
  const d = b.clone().sub(a), len = d.length(), mid = a.clone().add(b).multiplyScalar(0.5);
  const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d.normalize());
  m.add(new THREE.BoxGeometry(len, t, w), new THREE.Matrix4().compose(mid, q, V(1, 1, 1)), tone);
}
const fallenDrum = (m, x, z, r, len, yaw, rand) => {
  const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, yaw, (rand() - 0.5) * 0.3, 'YXZ'));
  m.add(new THREE.CylinderGeometry(r, r * 1.02, len, 10), new THREE.Matrix4().compose(V(x, r * 0.92, z), q, V(1, 1, 1)), grey(0.86));
};
const rubble = (m, x, z, s, rand) => m.add(new THREE.IcosahedronGeometry(s, 0), new THREE.Matrix4().compose(V(x, s * 0.3, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, rand() * 6, rand() * 3)), V(1.2, 0.6, 1)), grey(0.8));
// darker toward the foot, where silt gathers and less light reaches
function grounded(geo, span) {
  const c = geo.attributes.color, p = geo.attributes.position;
  for (let i = 0; i < c.count; i++) { const k = lerp(0.74, 1.04, Math.min(1, Math.max(0, p.getY(i) / span))); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return geo;
}

export function spiralColonnade(K = SPIRAL) {
  const rand = rng(K.seed), m = mesher();
  const b = Math.log(K.inner / K.outer) / (K.turns * Math.PI * 2);
  const at = (u) => { const th = u * K.turns * Math.PI * 2, r = K.outer * Math.exp(b * th * 1); return { th, r }; };
  // walk the spiral by arc length, a column pair every `spacing` metres of the corridor's middle
  const stations = []; let u = 0;
  while (u < 1) { stations.push(u); const { r } = at(u); u += K.spacing / (r * K.turns * Math.PI * 2 * Math.sqrt(1 + b * b)); }
  const rows = [[], []], floor = [];
  stations.forEach((u, i) => {
    const { th, r } = at(u), w = lerp(K.half[0], K.half[1], u), h = lerp(K.height[0], K.height[1], Math.pow(u, 1.2)), cr = lerp(K.radius[0], K.radius[1], u);
    [r - w, r + w].forEach((rr, side) => {
      const x = Math.sin(th) * rr, z = Math.cos(th) * rr, broken = rand() < K.broken && i > 1 && i < stations.length - 2 ? 0.25 + rand() * 0.45 : 0;
      column(m, x, z, 0, h * (side ? 1 : 0.94), cr, { broken, yaw: th, rand });
      rows[side].push({ top: V(x, h * (side ? 1 : 0.94) + 0.82, z), broken, x, z, h, th, cr });
      if (broken) { const d = 1.5 + rand() * 2, a = th + (side ? 0.4 : -0.4); fallenDrum(m, x + Math.sin(a) * d, z + Math.cos(a) * d, cr * 0.95, 1.2 + rand(), rand() * 6, rand); }
    });
    floor.push({ th, a: r - w * 1.1, b: r + w * 1.1 });
  });
  // lintels along each row, and every few pairs a beam across the corridor, so it closes over like a throat
  for (const row of rows) for (let i = 0; i + 1 < row.length; i++) {
    const A = row[i], B = row[i + 1]; if (A.broken || B.broken) continue;
    if (rand() < 0.1) { rubble(m, (A.x + B.x) / 2 + (rand() - 0.5) * 2, (A.z + B.z) / 2 + (rand() - 0.5) * 2, 0.5, rand); continue; }
    beam(m, A.top, B.top, A.cr * 2.2, 0.6);
  }
  for (let i = 0; i < stations.length; i += K.cross) { const A = rows[0][i], B = rows[1][i]; if (!A.broken && !B.broken) beam(m, A.top.clone().add(V(0, 0.55, 0)), B.top.clone().add(V(0, 0.55, 0)), 0.7, 0.5, grey(0.92)); }
  // the corridor's paving: a strip of flags along the spiral, every other one a shade apart
  for (let i = 0; i + 1 < floor.length; i++) {
    const F = floor[i], G = floor[i + 1], y = 0.08, t = grey(i % 2 ? 0.8 : 0.88);
    const p = (th, r) => [Math.sin(th) * r, y, Math.cos(th) * r];
    m.quad(p(F.th, F.a), p(G.th, G.a), p(G.th, G.b), p(F.th, F.b), t).quad(p(F.th, F.a), p(F.th, F.b), p(G.th, G.b), p(G.th, G.a), t);
  }
  // the heart: a round step and the carved coil, a body almost closed on itself, its crest raised
  m.add(new THREE.CylinderGeometry(2.4, 2.6, 0.5, 14), new THREE.Matrix4().makeTranslation(0, 0.25, 0), grey(0.86));
  m.add(new THREE.TorusGeometry(1.3, 0.34, 6, 18, Math.PI * 1.75), new THREE.Matrix4().compose(V(0, 2.0, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, 0.2)), V(1, 1, 1)), grey(0.97));
  for (let r = 0; r < 5; r++) m.limb([1.3, 2.3, -0.05], [1.3 + 0.2 * r, 3.3 + 0.25 * (4 - r), -0.6 - r * 0.25], 0.08, 0.03, 4, grey(0.95));
  const geo = grounded(m.geometry(), 12);
  geo.userData.triangles = m.triangles;
  geo.userData.mouth = arr(V(Math.sin(0) * K.outer, 1.5, Math.cos(0) * K.outer)); // where the corridor opens
  return geo;
}

// The colonnade as a plan, for the game to draw instanced (landmarks.js): what spiralColonnade() builds, as a list, from the same numbers drawn in the
// same order (so the same columns break, the same drums fall where they fell, the same lintels are missing). Metres, the middle at 0, the bed at y 0.
//   columns: { x, z, h (to the top of its slab, as built: the shaft is h - 0.9 and the slab's top h + 0.82), r, yaw, broken (0, or the fraction of h
//     where it snapped), side (0 the inner row, 1 the outer), i (its pair along the corridor), u (0 the mouth to 1 the heart) }
//   drums: { x, z, r, len, yaw, tilt } fallen drums lying on the bed (their middle r * 0.92 over it); beams: { a, b, w, t, tone } squared beams from
//   a to b ([x, y, z]); rubble: { x, z, s, q } (q: the turn, [x, y, z] in radians); floor: the paving's strips; mid(u): the corridor's middle
export function spiralPlan(K = SPIRAL) {
  const rand = rng(K.seed);
  const b = Math.log(K.inner / K.outer) / (K.turns * Math.PI * 2);
  const at = (u) => { const th = u * K.turns * Math.PI * 2, r = K.outer * Math.exp(b * th * 1); return { th, r }; };
  const stations = []; let u = 0;
  while (u < 1) { stations.push(u); const { r } = at(u); u += K.spacing / (r * K.turns * Math.PI * 2 * Math.sqrt(1 + b * b)); }
  const rows = [[], []], floor = [], columns = [], drums = [], beams = [], rubble = [];
  stations.forEach((u, i) => {
    const { th, r } = at(u), w = lerp(K.half[0], K.half[1], u), h = lerp(K.height[0], K.height[1], Math.pow(u, 1.2)), cr = lerp(K.radius[0], K.radius[1], u);
    [r - w, r + w].forEach((rr, side) => {
      const x = Math.sin(th) * rr, z = Math.cos(th) * rr, broken = rand() < K.broken && i > 1 && i < stations.length - 2 ? 0.25 + rand() * 0.45 : 0;
      const hh = h * (side ? 1 : 0.94);
      if (broken) for (let k = 0; k < 12; k++) rand(); // (the ragged top's corners, as column() draws them: the game's broken column is one shape)
      columns.push({ x, z, h: hh, r: cr, yaw: th, broken, side, i, u });
      rows[side].push({ top: V(x, hh + 0.82, z), broken, x, z, h, th, cr });
      if (broken) { const d = 1.5 + rand() * 2, a = th + (side ? 0.4 : -0.4), len = 1.2 + rand(), yaw = rand() * 6, tilt = (rand() - 0.5) * 0.3; drums.push({ x: x + Math.sin(a) * d, z: z + Math.cos(a) * d, r: cr * 0.95, len, yaw, tilt }); }
    });
    floor.push({ th, a: r - w * 1.1, b: r + w * 1.1 });
  });
  for (const row of rows) for (let i = 0; i + 1 < row.length; i++) {
    const A = row[i], B = row[i + 1]; if (A.broken || B.broken) continue;
    if (rand() < 0.1) { const x = (A.x + B.x) / 2 + (rand() - 0.5) * 2, z = (A.z + B.z) / 2 + (rand() - 0.5) * 2; rubble.push({ x, z, s: 0.5, q: [rand() * 3, rand() * 6, rand() * 3] }); continue; }
    beams.push({ a: arr(A.top), b: arr(B.top), w: A.cr * 2.2, t: 0.6, tone: 0.97, cross: false });
  }
  for (let i = 0; i < stations.length; i += K.cross) { const A = rows[0][i], B = rows[1][i]; if (!A.broken && !B.broken) beams.push({ a: arr(A.top.clone().add(V(0, 0.55, 0))), b: arr(B.top.clone().add(V(0, 0.55, 0))), w: 0.7, t: 0.5, tone: 0.92, cross: true }); }
  const mid = (u) => { const { th, r } = at(u); return { x: Math.sin(th) * r, z: Math.cos(th) * r, th, r, half: lerp(K.half[0], K.half[1], u) }; };
  return { columns, drums, beams, rubble, floor, stations, mid, mouth: arr(V(0, 1.5, K.outer)) };
}

export function domedTemple(K = TEMPLE) {
  const rand = rng(K.seed), m = mesher();
  // the podium: three steps
  let y = 0;
  K.podium.forEach(([r, h], i) => { const f = i === 0 ? K.footing || 0 : 0; m.add(new THREE.CylinderGeometry(r, r * 1.01, h + f, 28), new THREE.Matrix4().makeTranslation(0, y + (h - f) / 2, 0), grey(0.84)); y += h; });
  const floorY = y;
  // the colonnade round it, two columns gone (their drums lie outside), and the band they carry
  const dr = K.drums || [3, 1.6]; // (where a fallen column's drums lie past the ring: the first, and the step between them; the game's)
  for (let i = 0; i < K.columns; i++) {
    const a = (i / K.columns) * Math.PI * 2, x = Math.sin(a) * K.ring, z = Math.cos(a) * K.ring;
    if (K.missing.includes(i)) { column(m, x, z, floorY, K.colH, K.colR, { broken: 0.18, yaw: a, rand }); for (let d = 0; d < 3; d++) fallenDrum(m, Math.sin(a) * (K.ring + dr[0] + d * dr[1]), Math.cos(a) * (K.ring + dr[0] + d * dr[1]) + (rand() - 0.5), K.colR, 1.5 * Math.sqrt(K.k || 1), a + Math.PI / 2 + (rand() - 0.5) * 0.6, rand); continue; }
    column(m, x, z, floorY, K.colH, K.colR, { yaw: a, rand });
  }
  const bandY = floorY + K.colH + 0.2;
  // the band and the drum the dome sits on: open rings with an inside and an outside
  const shell = (y0, y1, rOut, rIn, n, toneOut, toneIn) => {
    const o0 = ringY(y0, rOut, n), o1 = ringY(y1, rOut, n), i0 = ringY(y0, rIn, n), i1 = ringY(y1, rIn, n);
    m.skin([o0, o1], toneOut); m.skin([o0, i0], grey(0.7)); m.skin([o1, i1], grey(0.92));
    for (let k = 0; k < n; k++) { const a = i0[k], b = i0[(k + 1) % n], c = i1[(k + 1) % n], d = i1[k]; m.tri(a, b, c, toneIn).tri(a, c, d, toneIn); }
  };
  // ...or, where the break comes down to the floor (K.bay), the same rings in segments with the bay left out and its two ends closed: the drum is
  // broken back further than the band, so the edge steps
  const bayOff = (az, w) => Math.abs(Math.atan2(Math.sin(az - K.hole.az), Math.cos(az - K.hole.az))) < w;
  const broken = (y0, y1, rOut, rIn, n, toneOut, toneIn, w) => {
    const P = (a, r, yy) => [Math.sin(a) * r, yy, Math.cos(a) * r], axis = [0, (y0 + y1) / 2, 0];
    for (let k = 0; k < n; k++) {
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2; if (bayOff((a0 + a1) / 2, w)) continue;
      const t = typeof toneOut === 'function' ? toneOut(0, k) : toneOut;
      m.out(P(a0, rOut, y0), P(a1, rOut, y0), P(a1, rOut, y1), axis, t).out(P(a0, rOut, y0), P(a1, rOut, y1), P(a0, rOut, y1), axis, t); // outside
      const far = (a) => [Math.sin(a) * rOut * 3, (y0 + y1) / 2, Math.cos(a) * rOut * 3], fm = far((a0 + a1) / 2);
      m.out(P(a0, rIn, y0), P(a1, rIn, y0), P(a1, rIn, y1), fm, toneIn).out(P(a0, rIn, y0), P(a1, rIn, y1), P(a0, rIn, y1), fm, toneIn); // inside
      const below = [Math.sin((a0 + a1) / 2) * (rIn + rOut) / 2, y0 + 99, Math.cos((a0 + a1) / 2) * (rIn + rOut) / 2], above = [below[0], y0 - 99, below[2]];
      m.out(P(a0, rIn, y0), P(a1, rIn, y0), P(a1, rOut, y0), below, grey(0.7)).out(P(a0, rIn, y0), P(a1, rOut, y0), P(a0, rOut, y0), below, grey(0.7)); // under
      m.out(P(a0, rIn, y1), P(a1, rIn, y1), P(a1, rOut, y1), above, grey(0.92)).out(P(a0, rIn, y1), P(a1, rOut, y1), P(a0, rOut, y1), above, grey(0.92)); // top
      for (const [a, nb] of [[a0, (a0 * 2 - a1)], [a1, (a1 * 2 - a0)]]) { if (!bayOff(nb, w)) continue; // a broken end, facing the bay
        const inward = P((a0 + a1) / 2, (rIn + rOut) / 2, (y0 + y1) / 2); m.out(P(a, rIn, y0), P(a, rOut, y0), P(a, rOut, y1), inward, grey(0.62)).out(P(a, rIn, y0), P(a, rOut, y1), P(a, rIn, y1), inward, grey(0.62)); }
    }
  };
  if (K.bay) {
    broken(bandY, bandY + K.band, K.ring + K.bandW, K.ring - K.bandW, 72, (i, k) => grey(k % 2 ? 0.92 : 1), grey(0.72), K.bay);
    broken(bandY + K.band, bandY + K.band + K.drum, K.dome.r, K.dome.r - K.dome.thick, 72, (i, k) => grey(k % 4 === 0 ? 0.82 : 0.95), grey(0.7), K.bay * 1.3);
  } else {
    shell(bandY, bandY + K.band, K.ring + (K.bandW ?? 0.75), K.ring - (K.bandW ?? 0.75), 28, (i, k) => grey(k % 2 ? 0.92 : 1), grey(0.72));
    shell(bandY + K.band, bandY + K.band + K.drum, K.dome.r, K.dome.r - K.dome.thick, 28, (i, k) => grey(k % 4 === 0 ? 0.82 : 0.95), grey(0.7));
  }
  // the dome: a grid of faces over a squashed half sphere, with a broken hole on one side and the oculus at the top;
  // the rim of every break is given its thickness
  const D = K.dome, baseY = bandY + K.band + K.drum, S = D.seg, R = D.rows;
  const pt = (i, j, r) => { const az = (i / S) * Math.PI * 2, el = (j / R) * (Math.PI / 2); return [Math.sin(az) * Math.cos(el) * r, baseY + Math.sin(el) * r * D.squash, Math.cos(az) * Math.cos(el) * r]; };
  const jag = new Map(); const jagOf = (i, j) => { const k = `${i},${j}`; if (!jag.has(k)) jag.set(k, rand()); return jag.get(k); };
  const gone = (i, j) => {
    if (j >= R - 1) return true; // the oculus
    const az = ((i + 0.5) / S) * Math.PI * 2, el = ((j + 0.5) / R) * (Math.PI / 2);
    if (K.bay && el < 0.45 && bayOff(az, K.bay * (1.3 + jagOf(i, j) * 0.3))) return true; // the foot of the dome over the bay, gone with the drum under it
    const d = Math.acos(Math.min(1, Math.cos(el) * Math.cos(K.hole.el) * Math.cos(az - K.hole.az) + Math.sin(el) * Math.sin(K.hole.el)));
    return d < K.hole.size * (0.62 + jagOf(i, j) * 0.7);
  };
  const ctr = [0, baseY, 0];
  for (let j = 0; j < R; j++) for (let i = 0; i < S; i++) {
    if (gone(i, j)) continue;
    const t = grey((i + j) % 2 ? 0.88 : 0.97), ti = grey(0.66);
    const o = [pt(i, j, D.r), pt(i + 1, j, D.r), pt(i + 1, j + 1, D.r), pt(i, j + 1, D.r)], n = [pt(i, j, D.r - D.thick), pt(i + 1, j, D.r - D.thick), pt(i + 1, j + 1, D.r - D.thick), pt(i, j + 1, D.r - D.thick)];
    m.out(o[0], o[1], o[2], ctr, t).out(o[0], o[2], o[3], ctr, t);
    // the inside faces inward
    const toward = (a, b, c) => { const N = V().crossVectors(V(...b).sub(V(...a)), V(...c).sub(V(...a))), P = V(...a).sub(V(...ctr)); return N.dot(P) < 0 ? m.tri(a, b, c, ti) : m.tri(a, c, b, ti); };
    toward(n[0], n[1], n[2]); toward(n[0], n[2], n[3]);
    // where a neighbour is gone, close the edge between the two shells
    const edges = [[i, j - 1, 0, 1], [i + 1, j, 1, 2], [i, j + 1, 2, 3], [i - 1, j, 3, 0]];
    for (const [ni, nj, a, b] of edges) {
      if (nj < 0) continue; if (!gone((ni + S) % S, nj)) continue;
      const mid = pt(i + 0.5, j + 0.5, D.r - D.thick / 2); m.out(o[a], o[b], n[b], mid, grey(0.6)).out(o[a], n[b], n[a], mid, grey(0.6));
      // a broken tooth of shell left standing into the hole, so the edge is ragged and not the grid's
      const r = jagOf(ni * 7 + i, nj * 13 + j); if (r < 0.25) continue;
      const k = 0.25 + r * 0.6, f = rand() * 0.6 + 0.2, there = (rr) => pt(lerp(i + 0.5, ni + 0.5, k * 2), lerp(j + 0.5, nj + 0.5, k * 2), rr);
      const along = (P, Q) => P.map((v, q) => lerp(v, Q[q], f));
      const ao = there(D.r), ai = there(D.r - D.thick), eo = along(o[a], o[b]), ei = along(n[a], n[b]);
      const c2 = pt(lerp(i + 0.5, ni + 0.5, k), lerp(j + 0.5, nj + 0.5, k), D.r - D.thick / 2);
      m.out(o[a], o[b], ao, ctr, grey(0.9));
      toward(n[a], n[b], ai);
      m.out(o[a], ao, ai, c2, grey(0.6)).out(o[a], ai, n[a], c2, grey(0.6)).out(o[b], ao, ai, c2, grey(0.6)).out(o[b], ai, n[b], c2, grey(0.6));
      void eo; void ei;
    }
  }
  // inside: tiers of seats in rings, broken by aisles, round a dais with the carved coil
  for (const [r0, r1, h] of K.tiers) {
    const n = 40;
    for (let k = 0; k < n; k++) {
      if (k % (n / K.aisles) === 0) continue; // an aisle
      const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, Y = floorY + h, P = (a, r, yy) => [Math.sin(a) * r, yy, Math.cos(a) * r];
      const t = grey(k % 2 ? 0.86 : 0.93);
      m.quad(P(a0, r0, Y), P(a1, r0, Y), P(a1, r1, Y), P(a0, r1, Y), t).quad(P(a0, r0, Y), P(a0, r1, Y), P(a1, r1, Y), P(a1, r0, Y), t); // seat
      m.quad(P(a0, r0, floorY), P(a1, r0, floorY), P(a1, r0, Y), P(a0, r0, Y), grey(0.74)).quad(P(a0, r0, floorY), P(a0, r0, Y), P(a1, r0, Y), P(a1, r0, floorY), grey(0.74)); // riser
    }
  }
  m.add(new THREE.CylinderGeometry(K.dais[0], K.dais[0] + 0.2, K.dais[1], 16), new THREE.Matrix4().makeTranslation(0, floorY + K.dais[1] / 2, 0), grey(0.9));
  const top = floorY + K.dais[1];
  const kk = K.k || 1, ks = Math.sqrt(kk); m.add(new THREE.TorusGeometry(1.4 * ks, 0.36 * ks, 6, 18, Math.PI * 1.75), new THREE.Matrix4().compose(V(0, top + 1.6 * ks, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0.6, 0.15)), V(1, 1, 1)), grey(0.97));
  // what fell from the break: curved chunks of the dome and rubble, under the hole
  const hx = Math.sin(K.hole.az) * Math.cos(K.hole.el) * D.r * 0.8, hz = Math.cos(K.hole.az) * Math.cos(K.hole.el) * D.r * 0.8;
  for (let i = 0; i < 6; i++) {
    const x = hx * (0.3 + rand() * 0.8) + (rand() - 0.5) * 5 * kk, z = hz * (0.3 + rand() * 0.8) + (rand() - 0.5) * 5 * kk, s = 1 + rand() * 1.4; // (the chunks of dome: spread as far as the temple is grown, but no bigger: grown, they hung over the seats like sails)
    const g = new THREE.SphereGeometry(s * 2.2, 4, 2, 0, 0.9, 0, 0.6);
    m.add(g, new THREE.Matrix4().compose(V(x, floorY + 1.2 + rand() * 1.5, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, rand() * 6, rand() * 3)), V(1, 1, 1)), grey(0.82));
  }
  for (let i = 0; i < 12; i++) rubble(m, hx * rand() + (rand() - 0.5) * 7 * kk, hz * rand() + (rand() - 0.5) * 7 * kk, (0.3 + rand() * 0.5) * Math.sqrt(kk), rand);
  const geo = grounded(m.geometry(), 20 * kk);
  geo.userData.triangles = m.triangles; geo.userData.double = true;
  // where the light comes in, and where it lands
  const hp = pt(((K.hole.az / (Math.PI * 2)) * S), (K.hole.el / (Math.PI / 2)) * R, D.r);
  geo.userData.light = { from: hp, to: [hx * 0.5, floorY, hz * 0.5], top: [0, baseY + D.r * D.squash, 0] };
  return geo;
}

// The light through the break, as a model of its own: an open cone from the hole to the floor, every face self-lit
// (alpha 0 in its colour), brighter at the top. Draw it additive, without writing depth, as the bloom's shafts are.
export function templeShaft(temple, { top = 2.6, foot = 5.5, sides = 18 } = {}) {
  const L = temple.userData.light, a = V(...L.from), z = V(...L.to), d = z.clone().sub(a), len = d.length();
  const g = new THREE.CylinderGeometry(top, foot, len, sides, 1, true); g.translate(0, -len / 2, 0);
  g.applyMatrix4(new THREE.Matrix4().compose(a, new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d.normalize()), V(1, 1, 1)));
  const m = mesher(); m.add(g, null, '#fff3cf', true);
  const geo = m.geometry(), c = geo.attributes.color, p = geo.attributes.position;
  for (let i = 0; i < c.count; i++) { const k = lerp(1, 0.25, Math.min(1, Math.max(0, (a.y - p.getY(i)) / (a.y - z.y)))); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
  return geo;
}
export { column as monumentColumn }; // (the game draws the colonnade's columns instanced from this one shape: landmarks.js)
