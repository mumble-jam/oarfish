// The great ancestor: one body of stone that runs down through all five bands. In each band a stretch of it comes
// out of the mist overhead, lies down across the bed, and dives into that band's rift; the next band's stretch comes
// out of its mist right under where the last one went in. It grows thicker the deeper it goes, tail at the top.
// Under the fifth band is a sixth place, the final keeper's room (George's sketch, 29 Nov): the body comes down out
// of the mist at the room's edge and lies round it in a spiral, a little under two turns, closing inward; the turns
// are the room's walls, the way between them a corridor in, and its head lies at the heart. Where its far end goes
// cannot be seen from in there: only the coil round you.
// Built like the game's stonework: flat-shaded triangles, white with their shading baked in, a band's stone tints it.
// Metres, in a band's own frame: the bed at y 0, the start at the middle, the rift 50 m across the way (FLOORS' size).
//   ancestorBand(k): band k's stretch (0 to 4), in band k's frame.
//   ancestorArena(): the sixth place: the coil and the head, in the room's own frame (its floor at y 0, its middle at 0).
//   ancestorStack(): all of it, five schematic shelves and the room's floor, stood one under the next, to look at.

import * as THREE from 'three';
import { mesher, dim } from './kit.js';

export const ANCESTOR = {
  size: 144, gap: 48,                       // a band's square, and how far apart the stack shows them
  rift: { dist: 50, half: 38, wide: 9 },    // the rift: how far from the start, half its length, half its width
  girth: [3.6, 4.8, 6.0, 7.4, 9.0],         // the body's half height in each band; its half width is a third of that
  sweep: [-26, 18, -14, 22, -8],            // where across the band each stretch lies down
  mist: 30,                                 // how high over the bed a stretch comes out of the mist
  arena: { girth: [8.4, 9.2], outer: 52, inner: 22, turns: 1.6, floor: 68 }, // the coil round the final room
  sides: 12, steps: 34, seed: 2718,
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const arr = (v) => [v.x, v.y, v.z];
const lerp = (a, b, t) => a + (b - a) * t;
const grey = (k) => dim('#ffffff', k);
const side = (k) => (k % 2 ? 1 : -1); // the rift lies to +z in odd bands and -z in even ones, so the body zigzags down

// the line of the whole body, in the stack's frame (band k's bed at y = -k * gap), from the tail down to the snout
function line(K = ANCESTOR) {
  const pts = [], girth = [];
  const add = (p, g) => { pts.push(p); girth.push(g); };
  for (let k = 0; k < 5; k++) {
    const y = -k * K.gap, s = side(k), g = K.girth[k], x = K.sweep[k], from = k ? K.sweep[k - 1] : x - 20;
    const enter = k ? -s * K.rift.dist : -s * 64; // under the last band's rift (the first band: out of the far mist)
    add(V(from, y + K.mist, enter), g * 0.96);
    add(V(lerp(from, x, 0.3), y + K.mist * 0.55, enter * 0.7), g * 0.98);
    add(V(x, y + g * 0.95, -s * 6), g);                          // lying on the bed
    add(V(lerp(x, x * 0.4, 0.5), y + g + 3, s * (K.rift.dist - 16)), g * 1.02);
    add(V(x * 0.3, y - 6, s * K.rift.dist), g * 1.03);              // in through the rift
  }
  // the final room: down out of the mist at its edge, then round it, closing inward, lying on the floor
  { const A = K.arena, y = -5 * K.gap, ex = K.sweep[4] * 0.3, ez = side(4) * K.rift.dist, th0 = Math.atan2(ex, ez), n = Math.round(A.turns * 12);
    add(V(ex, y + K.mist, ez), A.girth[0] * 0.95);
    for (let i = 0; i <= n; i++) {
      const u = i / n, th = th0 + 0.35 + u * A.turns * Math.PI * 2, r = A.outer * Math.pow(A.inner / A.outer, u), g = lerp(A.girth[0], A.girth[1], u);
      const lift = i === 0 ? K.mist * 0.45 : i === 1 ? g * 1.6 : g * 0.95;
      add(V(Math.sin(th) * r, y + lift, Math.cos(th) * r), g);
    }
    // the neck turns in off the last turn, so the head lies toward the middle, facing whoever has come in
    const thE = th0 + 0.35 + A.turns * Math.PI * 2 + 0.55, rE = A.inner * 0.42;
    add(V(Math.sin(thE) * rE, y + A.girth[1] * 0.95, Math.cos(thE) * rE), A.girth[1]);
  }
  return { pts, girth };
}

// sample a Catmull-Rom curve through the line, with girth, and parallel-transported frames so nothing flips
function sample(K = ANCESTOR) {
  const { pts, girth } = line(K), curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
  // as many rings along each stretch as it needs: about one every 2.4 m, never fewer than 6 or more than K.steps
  const out = [], N = pts.length - 1;
  for (let a = 0; a < N; a++) {
    const cnt = Math.max(6, Math.min(K.steps, Math.round(pts[a].distanceTo(pts[a + 1]) / 2.4)));
    for (let i = 0; i < cnt + (a === N - 1 ? 1 : 0); i++) {
      const f = a + i / cnt, t = f / N;
      out.push({ c: curve.getPoint(t), tan: curve.getTangent(t), g: lerp(girth[a], girth[Math.min(a + 1, N)], f - a), t });
    }
  }
  let up = V(0, 1, 0);
  out.forEach((p, i) => {
    if (i) up.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(out[i - 1].tan, p.tan));
    up.addScaledVector(p.tan, -up.dot(p.tan)).normalize();
    // lean back toward the world's up where the body is near level, so its back stays to the surface
    const lvl = 1 - Math.abs(p.tan.y); const want = V(0, 1, 0).addScaledVector(p.tan, -p.tan.y).normalize();
    if (want.lengthSq() > 0.5) up.lerp(want, 0.08 * lvl).addScaledVector(p.tan, -up.dot(p.tan)).normalize();
    p.up = up.clone(); p.across = V().crossVectors(p.up, p.tan).normalize();
  });
  return out;
}

function body(m, S, from, to, K, rand) {
  const ring = (p, sh = 1) => Array.from({ length: K.sides }, (_, k) => { const a = (k / K.sides) * Math.PI * 2; return arr(p.c.clone().addScaledVector(p.up, Math.cos(a) * p.g * sh).addScaledVector(p.across, Math.sin(a) * p.g * 0.36 * sh)); });
  const R = []; for (let i = from; i <= to; i++) R.push(ring(S[i]));
  m.skin(R, (i, k, n) => { const j = from + i, belly = k > n * 0.3 && k < n * 0.7, line = j % 10 === 0; return grey(line ? 0.6 : (((j >> 1) + k) % 2 ? 0.86 : 0.97) * (belly ? 0.82 : 1)); });
  // the dorsal fin, a blade along the back with its rays cut in
  for (let i = from; i < to; i++) {
    const p = S[i], q = S[i + 1], ra = p.c.clone().addScaledVector(p.up, p.g * 0.95), rb = q.c.clone().addScaledVector(q.up, q.g * 0.95);
    const ua = ra.clone().addScaledVector(p.up, p.g * 0.45), ub = rb.clone().addScaledVector(q.up, q.g * 0.45);
    const th = p.g * 0.06, sa = p.across.clone().multiplyScalar(th), sb = q.across.clone().multiplyScalar(th), tone = grey(i % 3 === 0 ? 0.7 : 0.92);
    for (const sg of [1, -1]) m.out(arr(ra.clone().addScaledVector(sa, sg)), arr(rb.clone().addScaledVector(sb, sg)), arr(ub), arr(p.c), tone).out(arr(ra.clone().addScaledVector(sa, sg)), arr(ub), arr(ua), arr(p.c), tone);
  }
  return R;
}

function head(m, S, K) {
  // the last stretch tapers to a blunt snout with a sloping brow, big sunken eyes, and the crest swept back
  const n = 14, last = S[S.length - 1], tan = last.tan.clone(), up = last.up.clone(), across = last.across.clone(), g = last.g;
  const H = []; for (let i = 0; i <= n; i++) { const t = i / n, f = Math.max(0.24, 1 - Math.pow(t, 1.5) * 0.8), h = g * 1.05 * f; H.push({ c: last.c.clone().addScaledVector(tan, t * g * 2.6).addScaledVector(up, -(g * 1.05 - h) * 0.8), g: h, w: g * 0.36 * (1 - t * 0.55), up, across }); }
  const ring = (p) => Array.from({ length: K.sides }, (_, k) => { const a = (k / K.sides) * Math.PI * 2; return arr(p.c.clone().addScaledVector(p.up, Math.cos(a) * p.g).addScaledVector(p.across, Math.sin(a) * p.w)); });
  m.skin(H.map(ring), (i, k) => grey(k > K.sides * 0.3 && k < K.sides * 0.7 ? 0.8 : 0.95));
  m.cap(ring(H[n]), arr(tan), grey(0.86), 0.2);
  const e = H[Math.round(n * 0.38)];
  for (const sg of [1, -1]) {
    const at = e.c.clone().addScaledVector(across, e.w * sg).addScaledVector(up, e.g * 0.2), q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), across.clone().multiplyScalar(sg));
    m.add(new THREE.CircleGeometry(g * 0.3, 10), new THREE.Matrix4().compose(at, q, V(1, 1, 1)), grey(0.6));
    m.add(new THREE.CircleGeometry(g * 0.19, 10), new THREE.Matrix4().compose(at.clone().addScaledVector(across, sg * 0.05), q, V(1, 1, 1)), grey(0.18));
  }
  const rays = 9, roots = [];
  for (let r = 0; r < rays; r++) {
    const t = r / (rays - 1), p = H[Math.max(0, Math.round(lerp(n * 0.5, 0, t)))], len = Math.min(g, 4.6) * lerp(3.2, 1.1, t); // the crest does not grow past a point
    const root = p.c.clone().addScaledVector(up, p.g * 0.96).addScaledVector(tan, -t * g * 1.2);
    const d1 = up.clone().multiplyScalar(0.85).addScaledVector(tan, -lerp(0.35, 0.9, t)).normalize(), d2 = up.clone().multiplyScalar(0.3).addScaledVector(tan, -1).normalize();
    const knee = root.clone().addScaledVector(d1, len * 0.6), tip = knee.clone().addScaledVector(d2, len * 0.4);
    m.limb(arr(root), arr(knee), g * 0.07, g * 0.05, 5, grey(0.96)).limb(arr(knee), arr(tip), g * 0.05, g * 0.02, 5, grey(0.9));
    roots.push([root, root.clone().lerp(knee, 0.5)]);
  }
  for (let r = 0; r + 1 < rays; r++) { const [a1, a2] = roots[r], [b1, b2] = roots[r + 1], t = grey(0.78); m.tri(arr(a1), arr(b1), arr(b2), t).tri(arr(a1), arr(b2), arr(b1), t).tri(arr(a1), arr(b2), arr(a2), t).tri(arr(a1), arr(a2), arr(b2), t); }
}

const grounded = (geo, lo, span) => { const c = geo.attributes.color, p = geo.attributes.position; for (let i = 0; i < c.count; i++) { const k = lerp(0.76, 1.04, Math.min(1, Math.max(0, (p.getY(i) - lo) / span))); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); } return geo; };

// which samples belong to band k: from where it comes out of that band's mist to where it is under that band's bed
function rangeOf(S, k, K) {
  const top = -k * K.gap + K.mist + 10, bottom = -k * K.gap - 24;
  let a = S.findIndex((p) => p.c.y < top), b = S.length - 1;
  for (let i = a; i < S.length; i++) if (S[i].c.y < bottom) { b = i; break; }
  if (k < 5) { const next = S.findIndex((p, i) => i > a + 5 && p.c.y < -(k + 1) * K.gap + K.mist + 10); if (next > 0) b = Math.min(b, next); }
  return [Math.max(0, a - 1), b];
}

export function ancestorBand(k, K = ANCESTOR) {
  const S = sample(K), [a, b] = rangeOf(S, k, K), m = mesher(), rand = Math.random;
  const off = V(0, k * K.gap, 0), T = S.map((p) => ({ ...p, c: p.c.clone().add(off) }));
  const R = body(m, T, a, b, K, rand);
  m.cap(R[R.length - 1], arr(T[b].tan), grey(0.5), 0);
  m.cap(R[0], arr(T[a].tan.clone().negate()), grey(0.5), 0);
  const geo = grounded(m.geometry(), -10, 30); geo.userData.triangles = m.triangles; return geo;
}

export function ancestorArena(K = ANCESTOR) {
  const S = sample(K), y = -5 * K.gap, a = S.findIndex((p, i) => i > 0 && p.c.y < y + K.mist + 10 && S.slice(0, i).some((q) => q.c.y < y + K.gap - 20)), m = mesher();
  const T = S.map((p) => ({ ...p, c: p.c.clone().add(V(0, -y, 0)) }));
  const R = body(m, T, a, T.length - 1, K, Math.random);
  m.cap(R[0], arr(T[a].tan.clone().negate()), grey(0.5), 0);
  head(m, T, K);
  const geo = grounded(m.geometry(), 0, 24); geo.userData.triangles = m.triangles; return geo;
}

// the final room's floor: a round of paving in rings, the middle a raised dais, worn where the coil lies
function arenaFloor(m, K) {
  const y = -5 * K.gap, A = K.arena, rings = [0, 6, 14, 24, 36, 50, A.floor], n = 48;
  m.add(new THREE.CylinderGeometry(6, 6.6, 0.8, 16), new THREE.Matrix4().makeTranslation(0, y + 0.4, 0), grey(0.9));
  for (let r = 1; r + 1 < rings.length; r++) for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2, P = (a, rr) => [Math.sin(a) * rr, y, Math.cos(a) * rr];
    const t = grey((k + r) % 2 ? 0.86 : 0.95);
    m.quad(P(a0, rings[r]), P(a0, rings[r + 1]), P(a1, rings[r + 1]), P(a1, rings[r]), t);
  }
  for (const [ax, az, bx, bz] of [[0, 0, 0, 0]]) void ax, void az, void bx, void bz;
  const g = new THREE.CylinderGeometry(A.floor, A.floor, 6, n, 1, true); m.add(g, new THREE.Matrix4().makeTranslation(0, y - 3, 0), grey(0.55));
}

// a schematic shelf: a square of bed with the rift cut out of it ragged, a lip of rock under it
function shelf(m, k, K, rand) {
  const y = -k * K.gap, N = 36, c = K.size / N, h = K.size / 2, s = side(k), jag = [];
  for (let i = 0; i <= N; i++) jag.push(K.rift.wide * (0.75 + rand() * 0.5));
  const cut = (x, z) => k < 5 && Math.abs(x) < K.rift.half * (1 - Math.pow(Math.abs(z - s * K.rift.dist) / 40, 2) * 0) && Math.abs(z - s * K.rift.dist) < jag[Math.round((x + h) / c)];
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x0 = -h + i * c, z0 = -h + j * c, xm = x0 + c / 2, zm = z0 + c / 2;
    if (cut(xm, zm)) continue;
    const t = grey(((i + j) % 2 ? 0.92 : 0.98) * (0.94 + rand() * 0.08));
    m.quad([x0, y, z0], [x0, y, z0 + c], [x0 + c, y, z0 + c], [x0 + c, y, z0], t);
    // where the rift was cut, the rock's edge going down
    for (const [dx, dz, ax, az, bx, bz] of [[c, 0, x0 + c, z0, x0 + c, z0 + c], [-c, 0, x0, z0 + c, x0, z0], [0, c, x0 + c, z0 + c, x0, z0 + c], [0, -c, x0, z0, x0 + c, z0]])
      if (cut(xm + dx, zm + dz)) m.out([ax, y, az], [bx, y, bz], [bx, y - 8, bz], [xm, y - 4, zm], grey(0.6)).out([ax, y, az], [bx, y - 8, bz], [ax, y - 8, az], [xm, y - 4, zm], grey(0.6));
  }
  // the shelf's sides, so it reads as a slab
  for (const [ax, az, bx, bz] of [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]]) m.out([ax, y, az], [bx, y, bz], [bx, y - 6, bz], [0, y - 3, 0], grey(0.55)).out([ax, y, az], [bx, y - 6, bz], [ax, y - 6, az], [0, y - 3, 0], grey(0.55));
}

export function ancestorStack(K = ANCESTOR) {
  let s0 = K.seed; const rand = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
  const S = sample(K), m = mesher(), shelves = mesher();
  const R = body(m, S, 0, S.length - 1, K, rand);
  m.cap(R[0], arr(S[0].tan.clone().negate()), grey(0.8), 0.6);
  head(m, S, K);
  for (let k = 0; k < 5; k++) shelf(shelves, k, K, rand);
  arenaFloor(shelves, K);
  const geo = m.geometry(); geo.userData.triangles = m.triangles;
  const bed = shelves.geometry(); bed.userData.triangles = shelves.triangles;
  // where each band's stretch comes out of its mist, for drawing the mist
  const mists = [0, 1, 2, 3, 4, 5].map((k) => { const [a] = rangeOf(S, k, K); return arr(S[Math.min(S.length - 1, a + 3)].c); });
  const riftAt = [0, 1, 2, 3, 4].map((k) => [0, -k * K.gap, side(k) * K.rift.dist]);
  return { body: geo, shelves: bed, mists, riftAt, arena: { y: -5 * K.gap, r: K.arena.floor }, bands: [0, 1, 2, 3, 4, 5].map((k) => -k * K.gap) };
}

// the room's floor on its own, in the room's frame, for looking at the room by itself
export function arenaFloorGeometry(K = ANCESTOR) { const m = mesher(); arenaFloor(m, K); const g = m.geometry(); g.translate(0, 5 * K.gap, 0); return g; }
