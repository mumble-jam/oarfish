// Soft contact shadows, baked: darkening where things meet (the owner's second batch of light, 1 Dec; a trial behind the Workbench's
// `Contact shadows: off / on`, beside the water light). Where columns and walls meet the bed, under lintels and overhangs, in the inside corners
// of the landmarks, under the temple's dome and seats, round the plinths. All of it is worked out ONCE, when a band is laid (or when the switch is
// turned on in a band already laid), into colours the game already draws: no new material, no new program, no extra draw, nothing a frame.
//   STONEWORK THAT IS INSTANCED (every column drum, base, block, cushion, stump of the bands' ruins; the colonnade's columns, beams and drums) shares
//     one model between all its pieces, so it cannot be darkened place by place: its model is given a generic darkening that is right for every
//     piece (`KIT`: darker toward the foot; what faces down, a lintel's or a slab's underside, darker), as a copy of the model (the band's own model is never changed: the library and a band laid with the switch off keep it). A column's drums have
//     corners only at their foot and head, so they are darkened whole instead, the lowest most (`drum`, their instance colours: still no new draw).
//   WHAT IS ONE OF A KIND (the coiled ancestor, the domed temple, the colonnade's paving and heart) is darkened corner by corner (`AO`): a few short
//     probes from each corner into a coarse grid of what is solid there (its own stone, and the bed under it), and one long probe straight up for
//     a roof (the dome, a seat, the coil over the tower).
//   THE BED gets the place: a soft dark skirt round the foot of every standing piece (`BED`), a darkening of the bed's own corners by how near they
//     are to the piece's box, falling off over about two metres; where pieces crowd (a ruin's corner, a column's plinth and base and drums) they
//     add up, never past `floor`. The bed is drawn in cells of 3 m (0.75 m by a rift), so the skirt is as soft as those cells: a smudge, not a ring.
//   WHAT MOVES OR BREAKS has no skirt that could stay behind: the jars (the Mason hides in his and they vanish), the fragments that are hauled, the
//     basin's fallen drums. The basin's standing columns and the Mason's den have theirs added by their own files (`world.contact.add`), and a
//     basin column's goes with it when the Keeper breaks it.
// Every number is here. Darkening multiplies the colour that is there (the facets keep their contrast).
import * as THREE from 'three';
import { look as gameLook } from './look.js';

export const CONTACT = {
  on: false, // the switch (main.js sets it from localStorage before the first band is laid; the Workbench's button turns it on and off, live)
  key: 'oarfish.contact', // localStorage (main.js's store, JSON): true on, anything else stored off; nothing stored: on for a new visitor since 6 Dec, off as before 6 Dec or for a script (look.js)
  // the bed's skirt: each piece that comes down within `low` of the bed darkens the bed's corners by `strength` where they touch it, falling off as
  // (1 - d / reach)^2 with d their distance from its box; a short piece (a kerb) counts `short` of that; no corner darker than `floor`
  bed: { strength: 0.08, reach: 2.3, low: 0.45, short: [0.4, 1.4], floor: 0.9 }, // (0.9: a darker skirt took more than a tenth off a tarnished silver disc against the bed at a column's foot: tools/contact_fn.mjs read)
  // a column's drums (and the fallen ones): their model has corners only at its foot and head, so a crease there would shade the whole drum; instead
  // each drum is darkened whole by how high its foot is over the bed: `dark` at the bed, nothing from `over` metres up (its instance colour)
  drum: { dark: 0.12, over: 1.7 },
  // the one-of-a-kind stone: grid cell (m), probes (directions within `cone` of the corner's facing), how far, how much, the roof probe
  ao: { cell: 0.4, dirs: 26, cone: 0.4, lift: 1.15, reach: 1.7, strength: 0.42, up: 9, roof: 0.22, floor: 0.62 },
};

// ------------------------------------------------------------------------------------------------ the instanced stone: one copy of each model
// foot: [darkest, over how much of its height from the bottom]; head: the same from the top; under: what faces down (a normal under -0.5)
export const KIT = {
  base: { foot: [0.8, 0.55] },
  block: { foot: [0.84, 0.3], under: 0.8 }, // plinths, walls, kerbs on the bed; slabs and lintels: their undersides
  stump: { foot: [0.85, 0.16] },
  echinus: { foot: [0.9, 0.35], under: 0.85 },
  drum: { foot: [0.84, 0.25], under: 0.85 },
  'colonnade-whole': { foot: [0.8, 0.12], under: 0.85 },
  'colonnade-broken': { foot: [0.8, 0.2] },
  'colonnade-beam': { under: 0.78 },
};
const KITS = new Map(); // model -> its darkened copy (made once a page, never changed after: a cache that is only filled)
const smooth = (t) => t * t * (3 - 2 * t), cl = (v) => Math.min(1, Math.max(0, v));
export function kitOf(geo, kind) {
  const spec = KIT[kind]; if (!spec) return geo;
  let g = KITS.get(geo); if (g) return g;
  g = geo.clone(); g.userData = { ...geo.userData, contact: kind };
  const p = g.attributes.position, c = g.attributes.color, n = g.attributes.normal, s = c.itemSize;
  if (!g.boundingBox) g.computeBoundingBox(); const lo = g.boundingBox.min.y, span = Math.max(1e-6, g.boundingBox.max.y - lo);
  for (let i = 0; i < p.count; i++) {
    const t = (p.getY(i) - lo) / span; let k = 1;
    if (spec.foot) { const [d, w] = spec.foot, u = 1 - smooth(cl(t / w)); k *= 1 - (1 - d) * u * u; }
    if (spec.head) { const [d, w] = spec.head, u = 1 - smooth(cl((1 - t) / w)); k *= 1 - (1 - d) * u * u; }
    if (spec.under && n && n.getY(i) < -0.5) k *= spec.under;
    if (k < 1) for (let j = 0; j < 3; j++) c.array[i * s + j] *= k;
  }
  c.needsUpdate = true; KITS.set(geo, g); return g;
}

// ------------------------------------------------------------------------------------------------ one of a kind: probes into a coarse grid
const DIRS = (() => { const n = CONTACT.ao.dirs, out = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), a = i * 2.39996323; out[i * 3] = Math.cos(a) * r; out[i * 3 + 1] = y; out[i * 3 + 2] = Math.sin(a) * r; } return out; })(); // (a spiral of directions over the sphere)
// geo: non-indexed, colours of 3 or 4; place: its matrix into the band; bed(x, z): the bed's height. A generator (it yields between pieces).
// Returns the colours before and after: { off, on } (Float32Array copies of the colour array), and changes nothing itself.
export function* aoSteps(geo, place, bed) {
  const A = CONTACT.ao, p = geo.attributes.position, nrm = geo.attributes.normal, col = geo.attributes.color, s = col.itemSize, N = p.count;
  const P = new Float32Array(N * 3), Nn = new Float32Array(N * 3), v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(place);
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < N; i++) { v.fromBufferAttribute(p, i).applyMatrix4(place); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
    x0 = Math.min(x0, v.x); y0 = Math.min(y0, v.y); z0 = Math.min(z0, v.z); x1 = Math.max(x1, v.x); y1 = Math.max(y1, v.y); z1 = Math.max(z1, v.z);
    v.fromBufferAttribute(nrm, i).applyMatrix3(nm).normalize(); Nn[i * 3] = v.x; Nn[i * 3 + 1] = v.y; Nn[i * 3 + 2] = v.z; }
  yield 'contact-ao';
  const c = A.cell, pad = A.reach + 1, ox = x0 - pad, oy = y0 - pad, oz = z0 - pad, nx = Math.ceil((x1 - x0 + 2 * pad) / c), ny = Math.ceil((y1 - y0 + 2 * pad + A.up) / c), nz = Math.ceil((z1 - z0 + 2 * pad) / c);
  const solid = new Uint8Array(nx * ny * nz), ground = new Float32Array(nx * nz);
  for (let k = 0; k < nz; k++) { if ((k & 15) === 15) yield 'contact-ao'; for (let i = 0; i < nx; i++) ground[k * nx + i] = bed(ox + (i + 0.5) * c, oz + (k + 0.5) * c); }
  const mark = (x, y, z) => { const i = Math.floor((x - ox) / c), j = Math.floor((y - oy) / c), k = Math.floor((z - oz) / c); if (i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz) solid[(k * ny + j) * nx + i] = 1; };
  for (let t = 0; t < N; t += 3) { // every face, sampled finer than the grid
    if ((t & 4095) === 4095) yield 'contact-ao';
    const a = t * 3, b = a + 3, d = a + 6, e1 = Math.hypot(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]), e2 = Math.hypot(P[d] - P[a], P[d + 1] - P[a + 1], P[d + 2] - P[a + 2]), e3 = Math.hypot(P[d] - P[b], P[d + 1] - P[b + 1], P[d + 2] - P[b + 2]);
    const m = Math.max(1, Math.ceil(Math.max(e1, e2, e3) / (c * 0.75)));
    for (let u = 0; u <= m; u++) for (let w = 0; u + w <= m; w++) { const fu = u / m, fw = w / m, f0 = 1 - fu - fw; mark(P[a] * f0 + P[b] * fu + P[d] * fw, P[a + 1] * f0 + P[b + 1] * fu + P[d + 1] * fw, P[a + 2] * f0 + P[b + 2] * fu + P[d + 2] * fw); }
  }
  const hit = (x, y, z) => { const i = Math.floor((x - ox) / c), k = Math.floor((z - oz) / c); if (i < 0 || k < 0 || i >= nx || k >= nz) return false; if (y < ground[k * nx + i] - 0.05) return true; const j = Math.floor((y - oy) / c); return j >= 0 && j < ny && solid[(k * ny + j) * nx + i] === 1; };
  // worked out once for each place a corner stands (the faces round it share it: their normals averaged), and given to every corner there
  const at = new Map(), of = new Int32Array(N), U = []; // U: x, y, z, nx, ny, nz of each place
  for (let i = 0; i < N; i++) { const key = Math.round((P[i * 3] - x0) * 100) * 4294967296 + Math.round((P[i * 3 + 1] - y0) * 100) * 65536 + Math.round((P[i * 3 + 2] - z0) * 100); let u = at.get(key); // (a centimetre's grid: each under 655 m)
    if (u === undefined) { u = U.length / 6; at.set(key, u); U.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], 0, 0, 0); }
    of[i] = u; U[u * 6 + 3] += Nn[i * 3]; U[u * 6 + 4] += Nn[i * 3 + 1]; U[u * 6 + 5] += Nn[i * 3 + 2]; }
  yield 'contact-ao';
  const nU = U.length / 6, K = new Float32Array(nU), step = c * 0.9, lift = c * A.lift;
  for (let u = 0; u < nU; u++) {
    if ((u & 1023) === 1023) yield 'contact-ao';
    let nx_ = U[u * 6 + 3], ny_ = U[u * 6 + 4], nz_ = U[u * 6 + 5]; const nl = Math.hypot(nx_, ny_, nz_) || 1; nx_ /= nl; ny_ /= nl; nz_ /= nl;
    const sx = U[u * 6] + nx_ * lift, sy = U[u * 6 + 1] + ny_ * lift, sz = U[u * 6 + 2] + nz_ * lift;
    let occ = 0, all = 0;
    for (let q = 0; q < DIRS.length; q += 3) { const dx = DIRS[q], dy = DIRS[q + 1], dz = DIRS[q + 2], w = dx * nx_ + dy * ny_ + dz * nz_; if (w < A.cone) continue; all += w;
      for (let r = step; r <= A.reach; r += step) if (hit(sx + dx * r, sy + dy * r, sz + dz * r)) { occ += w * (1 - (r - step) / A.reach); break; } }
    let k = 1 - A.strength * (all > 0 ? occ / all : 0);
    if (ny_ > -0.3) for (let r = step; r <= A.up; r += c) if (hit(sx, sy + r, sz)) { k *= 1 - A.roof * (1 - 0.5 * r / A.up); break; } // a roof over it
    K[u] = Math.max(A.floor, k);
  }
  const off = col.array.slice(), on = col.array.slice();
  for (let i = 0; i < N; i++) { const k = K[of[i]]; for (let j = 0; j < 3; j++) on[i * s + j] *= k; }
  return { off, on };
}

// ------------------------------------------------------------------------------------------------ the bed's skirt
// A source is a box (an instanced piece: its model's box, its matrix) or a solid ({ x, z, r, top } upright, or { x, y, z, r } a ball). shade(px, py,
// pz) gives the darkening it puts on a corner of the bed at that point, 0 to strength (multiply by 1 - that)
const L = new THREE.Vector3(), Q = new THREE.Vector3();
export function boxSource(box, matrix) {
  const inv = matrix.clone().invert(), corners = [];
  for (const x of [box.min.x, box.max.x]) for (const y of [box.min.y, box.max.y]) for (const z of [box.min.z, box.max.z]) corners.push(new THREE.Vector3(x, y, z).applyMatrix4(matrix));
  const lo = new THREE.Vector3(Infinity, Infinity, Infinity), hi = new THREE.Vector3(-Infinity, -Infinity, -Infinity); for (const v of corners) { lo.min(v); hi.max(v); }
  return { x: (lo.x + hi.x) / 2, z: (lo.z + hi.z) / 2, lo: lo.y, hi: hi.y, half: Math.max(hi.x - lo.x, hi.z - lo.z) / 2 + 0.01,
    dist(px, py, pz) { L.set(px, py, pz).applyMatrix4(inv); Q.copy(L).clamp(box.min, box.max).applyMatrix4(matrix); return Math.hypot(Q.x - px, Q.y - py, Q.z - pz); } };
}
export function solidSource(o) {
  if (o.top !== undefined && o.y === undefined) return { x: o.x, z: o.z, lo: -Infinity, hi: o.top, half: o.r, dist(px, py, pz) { return Math.max(0, Math.hypot(px - o.x, pz - o.z) - o.r, py - o.top); } };
  return { x: o.x, z: o.z, lo: o.y - o.r, hi: o.y + o.r, half: o.r, dist(px, py, pz) { return Math.max(0, Math.hypot(px - o.x, py - o.y, pz - o.z) - o.r); } };
}
// how much a source darkens a corner of the bed at (px, py, pz); bedAt: the bed under its middle
export function skirt(src, px, py, pz, bedAt) {
  const B = CONTACT.bed; if (src.lo > bedAt + B.low) return 0; // it does not come down to the bed
  const d = src.dist(px, py, pz); if (d >= B.reach) return 0;
  const tall = Math.min(src.hi, bedAt + 3) - bedAt, k = B.short[0] + (1 - B.short[0]) * cl(tall / B.short[1]), f = 1 - d / B.reach;
  return B.strength * k * f * f;
}

// ------------------------------------------------------------------------------------------------ the Workbench's switch
// store: main.js's (get(key, fallback), set(key, value), JSON): `true` on; anything else off
export const readContact = (store) => { const v = store.get(CONTACT.key, null); return v === null ? gameLook.fresh() : v === true; };
export function contactButton(doc, world, store, onChange, say) {
  const b = doc.createElement('button'); b.type = 'button'; b.id = 'dev-contact';
  const text = () => { b.textContent = `Contact shadows: ${CONTACT.on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(CONTACT.on)); };
  text();
  b.addEventListener('click', () => { CONTACT.on = !CONTACT.on; store.set(CONTACT.key, CONTACT.on);
    world()?.contact?.set(CONTACT.on); text(); onChange?.();
    say?.(CONTACT.on ? 'Contact shadows on: the stone darker where it meets the bed and other stone, and a soft shadow on the bed round what stands.' : 'Contact shadows off: the stone as it was.'); });
  return { button: b, draw: text };
}
