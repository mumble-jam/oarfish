// What is solid of a rock, as it is drawn (the job "solid", 5 Dec; the owner's report of 1 Dec: 'the fish's body sinking into a rock', and
// 'sprigs and twigs through a boulder's top'). A rock is the world's lumpy icosahedron (world.js `rock`), scaled and turned per rock; until
// this job it stopped the fish as one ball of (sx + sz) * 0.47, which left the long ends of a long rock and the top of a tall one open to the
// fish, and stood well over the top of a flat one. Here it is the convex hull of the model as drawn: a set of planes (the support planes of
// its faces), turned and scaled with the rock. Cheap: about forty planes a rock, tested only near it; no triangle is ever asked.
//   hullOf(positions)      the hull of a model, once: planes [nx, ny, nz, d] in the model's own space (inside: n . u <= d)
//   placeHull(planes, it)  for one rock { x, y, z, q, s }: its planes in the world (about its middle), its reach, its corners
//   gap(h, dx, dy, dz)     how far a point (offset from the rock's middle) is outside it, roughly in metres (exact over a face; < 0 inside)
//   push(h, p, r, at)      a point with radius r turned out of it (p a Vector3, at the rock's middle as the wrap puts it). True if it moved
//   span(h, dx, dz)        the rock over a point on the bed: [lowest, highest] y of it (offsets from its middle), or null if it is not over it
//   footIn(...)            whether a thing standing on the bed at x, z (its foot at y) stands inside a solid's footprint (the dressing's rule, world.js)
import * as THREE from 'three';

export function hullOf(pos) {
  const V = [], seen = new Set();
  for (let i = 0; i < pos.length; i += 3) { const k = `${pos[i].toFixed(5)},${pos[i + 1].toFixed(5)},${pos[i + 2].toFixed(5)}`; if (seen.has(k)) continue; seen.add(k); V.push([pos[i], pos[i + 1], pos[i + 2]]); }
  const out = [], n = V.length;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) {
    const a = V[i], b = V[j], c = V[k], ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx; const l = Math.hypot(nx, ny, nz); if (l < 1e-9) continue;
    nx /= l; ny /= l; nz /= l; let d = nx * a[0] + ny * a[1] + nz * a[2], above = 0, below = 0;
    for (const v of V) { const s = nx * v[0] + ny * v[1] + nz * v[2] - d; if (s > 1e-6) above++; else if (s < -1e-6) below++; if (above && below) break; }
    if (above && below) continue;
    if (above) { nx = -nx; ny = -ny; nz = -nz; d = -d; }
    if (out.some((p) => p[0] * nx + p[1] * ny + p[2] * nz > 1 - 1e-7)) continue;
    out.push([nx, ny, nz, d]);
  }
  out.verts = V;
  return out;
}

const _q = new THREE.Quaternion(), _v = new THREE.Vector3();
export function placeHull(planes, it) {
  const q = _q.set(it.q.x, it.q.y, it.q.z, it.q.w), s = it.s, P = new Float64Array(planes.length * 4);
  planes.forEach(([nx, ny, nz, d], i) => { _v.set(nx / s.x, ny / s.y, nz / s.z).applyQuaternion(q); const l = _v.length(); P[i * 4] = _v.x / l; P[i * 4 + 1] = _v.y / l; P[i * 4 + 2] = _v.z / l; P[i * 4 + 3] = d / l; });
  let R = 0, lo = Infinity, hi = -Infinity;
  for (const [x, y, z] of planes.verts) { _v.set(x * s.x, y * s.y, z * s.z).applyQuaternion(q); R = Math.max(R, _v.length()); lo = Math.min(lo, _v.y); hi = Math.max(hi, _v.y); }
  return { P, n: planes.length, R, lo, hi };
}

export function gap(h, dx, dy, dz) {
  const P = h.P; let g = -Infinity;
  for (let i = 0; i < P.length; i += 4) { const v = P[i] * dx + P[i + 1] * dy + P[i + 2] * dz - P[i + 3]; if (v > g) g = v; }
  return g;
}

// turned out along the face it is least deep behind, a few times over (a corner: the next face): the hull grown by r with sharp edges, which over
// faces this many and this nearly flat to each other is within a centimetre or two of the rounded one, and never snags (it is continuous)
export function push(h, p, r, ax, ay, az, wrap = (d) => d) {
  let moved = false;
  for (let it = 0; it < 4; it++) {
    const dx = wrap(p.x - ax), dy = p.y - ay, dz = wrap(p.z - az);
    if (dx * dx + dy * dy + dz * dz > (h.R + r) * (h.R + r)) return moved;
    const P = h.P; let g = -Infinity, best = 0;
    for (let i = 0; i < P.length; i += 4) { const v = P[i] * dx + P[i + 1] * dy + P[i + 2] * dz - P[i + 3]; if (v > g) { g = v; best = i; } }
    if (g >= r - 1e-6) return moved;
    const k = r - g; p.x += P[best] * k; p.y += P[best + 1] * k; p.z += P[best + 2] * k; moved = true;
  }
  return moved;
}

export function span(h, dx, dz) {
  const P = h.P; let lo = -Infinity, hi = Infinity;
  for (let i = 0; i < P.length; i += 4) { const ny = P[i + 1], c = P[i + 3] - P[i] * dx - P[i + 2] * dz; // ny * y <= c
    if (ny > 1e-9) hi = Math.min(hi, c / ny); else if (ny < -1e-9) lo = Math.max(lo, c / ny); else if (c < 0) return null; }
  return lo <= hi ? [lo, hi] : null;
}

// The dressing's rule (world.js `scatter`): a thing whose foot (x, footY, z) lies inside the footprint of something solid is not laid. Each solid
// by its own shape, as the fish's collision uses it: a rock by its drawn hull (the foot is under the rock: some of the rock stands over that spot,
// higher than the foot); a standing thing { top } by its circle, up to its top; a ball { y, r } by its section at the foot's height; a landmark's
// own shapes (`shapes`, each with `push`) by whether they would move the foot. `margin`: how far inside before it counts (metres).
export function footIn(c, dx, footY, dz, margin = 0) {
  if (c.off) return false;
  if (c.hull) { const h = c.hull, cy = c.drawn ? c.drawn.y : c.y; /* (c.drawn: the rock as drawn, world.js) */ if (dx * dx + dz * dz > h.R * h.R) return false; const sp = span(h, dx, dz); if (!sp) return false;
    if (margin > 0) { // as far inside its outline as `margin`: the four points round the foot are all under it
      for (const [ox, oz] of [[margin, 0], [-margin, 0], [0, margin], [0, -margin]]) { const s2 = span(h, dx + ox, dz + oz); if (!s2 || cy + s2[1] <= footY) return false; } }
    return cy + sp[1] > footY; }
  if (c.top !== undefined) return dx * dx + dz * dz < (c.r - margin) ** 2 && footY < c.top;
  const dy = footY - c.y, rr = c.r * c.r - dy * dy; return rr > 0 && dx * dx + dz * dz < (Math.sqrt(rr) - margin) ** 2 && Math.sqrt(rr) > margin;
}
