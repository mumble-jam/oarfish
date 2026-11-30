// The coiled ancestor: a colossal stone oarfish wound round a ruined temple tower, its crested head raised over the
// broken top, one stretch of the coil fallen away so the living fish can swim through the gap. Built the way the
// game's stonework is: flat-shaded triangles, white with its own shading baked in, so the band's stone tints it.
// Metres; the origin is the foot of the tower, at its middle, on the bed. Every number is in COLOSSUS.
// (Ported from the owner's artifact "Sunken Monuments", 29 Nov, as built there. The game adds one thing, `footing`: metres the plinth's lowest step
// reaches down below the bed, so that where it stands on a slope it is seated in the bed and not hung over it (0, as built, in the artifact).
// The game places it as the 2nd band's landmark: game/landmarks.js.)

import * as THREE from 'three';
import { mesher, ringY, dim } from './kit.js';

export const COLOSSUS = {
  tower: { height: 21, foot: 3.3, top: 2.7, sides: 16, flute: 0.93, courses: [4.2, 9.4, 14.6], ruin: 2.6 },
  plinth: [{ r: 4.9, h: 0.7 }, { r: 4.2, h: 0.55 }],
  coil: { turns: 2.25, from: 1.3, rise: 18.2, start: 0.6, steps: 190, sides: 10, clear: 0.2 },
  body: { tail: [0.4, 0.55], neck: [0.95, 1.6] },  // [half width across, half height] at the tail and behind the head
  fin: { tail: 0.3, neck: 0.8 },                   // the dorsal fin's height
  gap: [0.29, 0.44],                                  // the stretch of the coil (0 tail to 1 head) that has fallen
  head: { length: 2.9, rise: 2.0, out: 2.4, steps: 16, brow: 0.55 },
  crest: { rays: 9, long: 5.8, short: 1.8 },
  seed: 1729,
  footing: 0, // metres the first step of the plinth reaches below the bed (the game's: landmarks.js)
};

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const arr = (v) => [v.x, v.y, v.z];
const lerp = (a, b, t) => a + (b - a) * t;

export function colossusGeometry(K = COLOSSUS) {
  let s0 = K.seed; const rand = () => ((s0 = (s0 * 16807) % 2147483647) / 2147483647);
  const grey = (k) => dim('#ffffff', k);
  const m = mesher();
  const T = K.tower;
  const towerR = (y) => lerp(T.foot, T.top, Math.min(1, Math.max(0, y / T.height)));

  // --- the plinth: two stepped drums
  let y = 0;
  K.plinth.forEach((p, i) => {
    const f = i === 0 ? K.footing || 0 : 0, g = new THREE.CylinderGeometry(p.r, p.r * 1.03, p.h + f, 12);
    m.add(g, new THREE.Matrix4().makeTranslation(0, y + (p.h - f) / 2, 0), grey(0.86)); y += p.h;
  });
  // --- the tower: a fluted shaft with three string courses, its top broken off ragged and hollowed
  const rings = [], tones = [];
  const at = (yy, bump = 0) => ringY(yy, towerR(yy) + bump, T.sides, { star: T.flute });
  const heights = [y];
  for (const c of T.courses) heights.push(c - 0.25, c - 0.1, c + 0.1, c + 0.25);
  heights.push(T.height - 3, T.height - 1.2);
  for (const h of heights) { const course = T.courses.some((c) => Math.abs(h - c) < 0.15); rings.push(at(h, course ? 0.22 : 0)); tones.push(course); }
  // the broken top: every corner at its own height
  const rag = at(T.height).map((p, k) => { const lift = (Math.sin(k * 1.7) * 0.5 + 0.5) * T.ruin * (k % 3 === 0 ? 1 : 0.55) - T.ruin * 0.5; return [p[0], p[1] + lift, p[2]]; });
  rings.push(rag);
  m.skin(rings, (i, k) => (tones[i] && tones[i + 1] ? grey(0.98) : [grey(k % 2 ? 0.78 : 0.94), grey(k % 2 ? 0.82 : 0.99)]));
  m.cap(rag.map((p) => [p[0] * 0.8, p[1] - 0.4, p[2] * 0.8]), [0, 1, 0], grey(0.45), -0.6); // the hollow where the core came away
  m.skin([rag, rag.map((p) => [p[0] * 0.8, p[1] - 0.4, p[2] * 0.8])], grey(0.7));
  // slit windows, dark, a hand's breadth proud of the wall
  for (let i = 0; i < 7; i++) {
    const wy = 3 + i * 2.5, a = i * 2.3 + 0.4, r = towerR(wy) + 0.04, w = 0.28, h = 1.1;
    const c = V(Math.sin(a) * r, wy, Math.cos(a) * r), side = V(Math.cos(a), 0, -Math.sin(a)).multiplyScalar(w), up = V(0, h, 0);
    m.out(arr(c.clone().sub(side)), arr(c.clone().add(side)), arr(c.clone().add(side).add(up)), [0, wy, 0], grey(0.3))
     .out(arr(c.clone().sub(side)), arr(c.clone().add(side).add(up)), arr(c.clone().sub(side).add(up)), [0, wy, 0], grey(0.3));
  }

  // --- the body's line: a helix round the tower, tail low, then a neck that leaves it and the head raised
  const C = K.coil, pts = [];
  for (let i = 0; i <= C.steps; i++) {
    const s = i / C.steps, th = C.start + s * C.turns * Math.PI * 2, yy = C.from + s * C.rise;
    const w = lerp(K.body.tail[0], K.body.neck[0], Math.pow(s, 0.7)), h = lerp(K.body.tail[1], K.body.neck[1], Math.pow(s, 0.7));
    const r = towerR(yy) + w + C.clear;
    pts.push({ c: V(Math.sin(th) * r, yy, Math.cos(th) * r), w, h, s, fin: lerp(K.fin.tail, K.fin.neck, s) });
  }
  // the neck and head: a curve out of the coil, rising, then the head tapering to a blunt snout
  const end = pts[pts.length - 1], prev = pts[pts.length - 2];
  const t1 = end.c.clone().sub(prev.c).normalize(), outw = V(end.c.x, 0, end.c.z).normalize();
  const H = K.head, ctrl = end.c.clone().addScaledVector(t1, 2.2);
  const tip = ctrl.clone().addScaledVector(t1, 1.2).add(V(0, H.rise, 0)).addScaledVector(outw, H.out);
  const look = tip.clone().sub(ctrl); look.y *= 0.3; const snout = tip.clone().addScaledVector(look.normalize(), H.length); // the head looks out, not up
  const neckN = 10;
  for (let i = 1; i <= neckN; i++) { const t = i / neckN, a = end.c.clone().lerp(ctrl, t), b = ctrl.clone().lerp(tip, t); pts.push({ c: a.lerp(b, t), w: end.w * (1 + 0.08 * t), h: end.h * (1 + 0.06 * t), s: 1, fin: K.fin.neck, neck: true }); }
  const headFrom = pts.length - 1;
  for (let i = 1; i <= H.steps; i++) { const t = i / H.steps, f = 1 - Math.pow(t, 1.6) * H.brow * 1.45, h = end.h * 1.12 * Math.max(0.22, f); pts.push({ c: tip.clone().lerp(snout, t), off: -(end.h * 1.12 - h) * 0.8, w: end.w * 1.1 * (1 - t * 0.6), h, s: 1, fin: 0, head: true, t }); }

  // a frame at each point: across (out from the tower, the fish's flank) and up (its back)
  // the coil's flank faces out from the tower; past the coil, the neck and head keep their back to the surface,
  // the flank turning with them without a flip
  const frames = []; let was = null;
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)].c, b = pts[Math.min(pts.length - 1, i + 1)].c, tan = b.clone().sub(a).normalize();
    let across = p.neck || p.head ? V().crossVectors(V(0, 1, 0), tan) : V(p.c.x, 0, p.c.z);
    across.addScaledVector(tan, -across.dot(tan)).normalize();
    if (was && across.dot(was) < 0) across.negate();
    const up = V().crossVectors(tan, across).normalize(); if (up.y < 0) up.negate();
    across = V().crossVectors(up, tan).normalize(); if (was && across.dot(was) < 0) across.negate();
    was = across; frames.push({ tan, across, up });
  });
  const ringAt = (i, n = C.sides) => { const p = pts[i], f = frames[i], c = p.c.clone().addScaledVector(f.up, p.off || 0); return Array.from({ length: n }, (_, k) => { const a = (k / n) * Math.PI * 2; return arr(c.clone().addScaledVector(f.up, Math.cos(a) * p.h).addScaledVector(f.across, Math.sin(a) * p.w)); }); };

  // carved scales and the segment lines: a checker of two tones, the belly darker, a dark line every eighth ring
  const scale = (base) => (i, k, n) => { const belly = k > n * 0.3 && k < n * 0.7, line = (base + i) % 8 === 0, chk = ((base + i) >> 1) + k; const t = line ? 0.62 : (chk % 2 ? 0.86 : 0.97) * (belly ? 0.82 : 1); return grey(t); };
  const broken = (ring, toward, inward) => { m.cap(ring.map((p, k) => { const j = (k % 2 ? 0.18 : -0.12) * (1 + rand()); return [p[0] + toward[0] * j, p[1] + toward[1] * j, p[2] + toward[2] * j]; }), toward, grey(0.68), inward); };

  const gapA = Math.round(K.gap[0] * C.steps), gapB = Math.round(K.gap[1] * C.steps);
  const runs = [[0, gapA], [gapB, pts.length - 1]];
  for (const [a, b] of runs) {
    const R = []; for (let i = a; i <= b; i++) R.push(ringAt(i));
    m.skin(R, scale(a));
    const ta = arr(frames[a].tan.clone().negate()), tb = arr(frames[b].tan);
    if (a === 0) m.cap(R[0], ta, grey(0.8), 0.5); else broken(R[0], ta, -0.25);
    if (b === gapA) broken(R[R.length - 1], tb, -0.25); else m.cap(R[R.length - 1], tb, grey(0.86), 0.25); // the snout
    // the dorsal fin: a thin blade along the back, its rays cut as grooves
    for (let i = a; i < b; i++) {
      const p = pts[i], q = pts[i + 1]; if (!p.fin || !q.fin) continue;
      const ra = p.c.clone().addScaledVector(frames[i].up, p.h * 0.92), rb = q.c.clone().addScaledVector(frames[i + 1].up, q.h * 0.92);
      const ua = ra.clone().addScaledVector(frames[i].up, p.fin), ub = rb.clone().addScaledVector(frames[i + 1].up, q.fin);
      const th = 0.06, sa = frames[i].across.clone().multiplyScalar(th), sb = frames[i + 1].across.clone().multiplyScalar(th);
      const tone = grey(i % 3 === 0 ? 0.7 : 0.92);
      for (const sg of [1, -1]) m.out(arr(ra.clone().addScaledVector(sa, sg)), arr(rb.clone().addScaledVector(sb, sg)), arr(ub.clone().addScaledVector(sb, sg * 0.5)), arr(p.c), tone)
        .out(arr(ra.clone().addScaledVector(sa, sg)), arr(ub.clone().addScaledVector(sb, sg * 0.5)), arr(ua.clone().addScaledVector(sa, sg * 0.5)), arr(p.c), tone);
      m.quad(arr(ua.clone().add(sa.clone().multiplyScalar(0.5))), arr(ub.clone().add(sb.clone().multiplyScalar(0.5))), arr(ub.clone().sub(sb.clone().multiplyScalar(0.5))), arr(ua.clone().sub(sa.clone().multiplyScalar(0.5))), grey(0.95));
    }
  }

  // --- the head: a gill line, big sunken eyes, a small upturned mouth, the crest
  {
    const mid = (i) => pts[i].c.clone().addScaledVector(frames[i].up, pts[i].off || 0);
    const top = (i) => mid(i).addScaledVector(frames[i].up, pts[i].h * 0.97);
    // the gill cover's edge: a dark band round the head where it meets the neck
    { const g = headFrom + 2, R0 = ringAt(g), c = mid(g), R1 = R0.map((q) => { const v = V(...q).sub(c).multiplyScalar(1.05).add(c).addScaledVector(frames[g].tan, -0.12); return arr(v); });
      m.skin([R0, R1], grey(0.34)); }
    const i = headFrom + Math.round(H.steps * 0.38), p = pts[i], f = frames[i];
    for (const sg of [1, -1]) {
      const eye = mid(i).addScaledVector(f.across, p.w * sg * 0.98).addScaledVector(f.up, p.h * 0.22);
      const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), f.across.clone().multiplyScalar(sg));
      m.add(new THREE.CircleGeometry(0.56, 10), new THREE.Matrix4().compose(eye, q, V(1, 1, 1)), grey(0.62));
      m.add(new THREE.CircleGeometry(0.36, 10), new THREE.Matrix4().compose(eye.clone().addScaledVector(f.across, sg * 0.04), q, V(1, 1, 1)), grey(0.18));
    }
    // the mouth: a short dark slit angled up toward the snout's tip
    const j = headFrom + H.steps - 4, k2 = headFrom + H.steps;
    for (const sg of [1, -1]) {
      const A = mid(j).addScaledVector(frames[j].across, pts[j].w * sg * 1.04).addScaledVector(frames[j].up, -pts[j].h * 0.45);
      const B = mid(k2).addScaledVector(frames[k2].across, pts[k2].w * sg * 1.06).addScaledVector(frames[k2].up, pts[k2].h * 0.1);
      const u = frames[j].up.clone().multiplyScalar(0.09), out = frames[j].across.clone().multiplyScalar(sg * 0.02);
      m.quad(arr(A.clone().add(out)), arr(B.clone().add(out)), arr(B.clone().add(u).add(out)), arr(A.clone().add(u).add(out)), grey(0.25));
      m.quad(arr(A.clone().add(out)), arr(A.clone().add(u).add(out)), arr(B.clone().add(u).add(out)), arr(B.clone().add(out)), grey(0.25));
    }
    // the crest: rays rising from the brow and the back of the head, swept up and back over the neck, the front ones longest,
    // a thin web between them so it reads as one fan
    const n = K.crest.rays, rays = [];
    for (let r = 0; r < n; r++) {
      const t = r / (n - 1), at = headFrom + Math.round(lerp(H.steps * 0.5, -4, t)), fr = frames[at], len = lerp(K.crest.long, K.crest.short, Math.pow(t, 0.8));
      const root = top(at), d1 = fr.up.clone().multiplyScalar(0.85).addScaledVector(fr.tan, -lerp(0.35, 0.9, t)).normalize();
      const d2 = fr.up.clone().multiplyScalar(0.35).addScaledVector(fr.tan, -1).normalize();
      const knee = root.clone().addScaledVector(d1, len * 0.6), tipR = knee.clone().addScaledVector(d2, len * 0.4);
      m.limb(arr(root), arr(knee), 0.15, 0.1, 5, grey(0.96)).limb(arr(knee), arr(tipR), 0.1, 0.04, 5, grey(0.9));
      m.cap(m.last, arr(d2), grey(0.9), 0.3);
      rays.push([root, root.clone().lerp(knee, 0.5), knee]);
    }
    for (let r = 0; r + 1 < n; r++) for (let q = 0; q < 2; q++) {
      const a1 = rays[r][q], a2 = rays[r][q + 1], b1 = rays[r + 1][q], b2 = rays[r + 1][q + 1], tone = grey(q ? 0.74 : 0.82);
      m.tri(arr(a1), arr(b1), arr(b2), tone).tri(arr(a1), arr(b2), arr(b1), tone).tri(arr(a1), arr(b2), arr(a2), tone).tri(arr(a1), arr(a2), arr(b2), tone);
    }
  }

  // --- what fell: the gap's stretch lies on the bed in three pieces, on their flanks, with rubble
  const fallen = []; // (for the game's solids: each piece's middle, its way and length, how thick)
  {
    const mid = pts[Math.round((gapA + gapB) / 2)].c, out = V(mid.x, 0, mid.z).normalize(), along = V(-out.z, 0, out.x);
    const pieces = [[6.8, -1.6, 3.6, 0.5], [9.2, 1.8, 2.8, -0.7], [5.4, 3.4, 2.2, 1.9]];
    for (const [d, sideOff, len, yaw] of pieces) {
      const c0 = V().addScaledVector(out, d).addScaledVector(along, sideOff), dir = along.clone().applyAxisAngle(V(0, 1, 0), yaw);
      const s = lerp(K.gap[0], K.gap[1], rand()), w = lerp(K.body.tail[0], K.body.neck[0], Math.pow(s, 0.7)), h = lerp(K.body.tail[1], K.body.neck[1], Math.pow(s, 0.7));
      const up = V().crossVectors(dir, V(0, 1, 0)).normalize(); // lying on its flank: its back points sideways
      const across = V(0, 1, 0), R = []; fallen.push({ x: c0.x, y: w * 0.85, z: c0.z, dx: dir.x, dz: dir.z, len, w, h });
      for (let k = 0; k <= 6; k++) {
        const t = k / 6 - 0.5, bend = Math.sin(t * 2.2) * 0.9, cc = c0.clone().addScaledVector(dir, t * len).addScaledVector(up, bend).add(V(0, w * 0.85, 0));
        R.push(Array.from({ length: C.sides }, (_, q) => { const a = (q / C.sides) * Math.PI * 2; return arr(cc.clone().addScaledVector(up, Math.cos(a) * h).addScaledVector(across, Math.sin(a) * w)); }));
      }
      m.skin(R, scale(3));
      broken(R[0], arr(dir.clone().negate()), -0.2); broken(R[R.length - 1], arr(dir), -0.2);
    }
    for (let i = 0; i < 9; i++) {
      const g = new THREE.IcosahedronGeometry(0.35 + rand() * 0.45, 0), a = rand() * 6.28, d = 4.6 + rand() * 6;
      const p = V().addScaledVector(out, d).addScaledVector(along, (rand() - 0.5) * 9);
      m.add(g, new THREE.Matrix4().compose(V(p.x, 0.15, p.z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rand() * 3, a, rand() * 3)), V(1, 0.6, 1.2)), grey(0.8));
    }
  }

  const geo = m.geometry();
  // darker toward the foot, where silt gathers and less light reaches
  geo.computeBoundingBox(); const { min, max } = geo.boundingBox, col = geo.attributes.color, pos = geo.attributes.position, foot = K.footing ? 0 : min.y; void max;
  for (let i = 0; i < col.count; i++) { const k = lerp(0.74, 1.04, Math.min(1, (pos.getY(i) - foot) / 14)); col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k); }
  geo.userData.triangles = m.triangles; geo.userData.head = arr(tip);
  // (for the game's solids, landmarks.js) the body's line as built: each ring's middle, its half width across and half height, which way its back is,
  // and whether it is in the stretch that fell; and the fallen pieces. Nothing here changes the model.
  geo.userData.body = pts.map((p, i) => ({ x: p.c.x, y: p.c.y + (p.off || 0) * frames[i].up.y, z: p.c.z, w: p.w, h: p.h, ux: frames[i].up.x, uy: frames[i].up.y, uz: frames[i].up.z, gone: i > gapA && i < gapB, head: !!p.head, neck: !!p.neck }));
  geo.userData.fallen = fallen;
  // where the gap is, for whoever lays out a band: its middle, and the way through it (out from the tower)
  const gm = pts[Math.round((gapA + gapB) / 2)].c;
  const gt = pts[Math.round((gapA + gapB) / 2) + 1].c.clone().sub(gm).setY(0).normalize();
  geo.userData.gap = { x: gm.x, y: gm.y, z: gm.z, nx: gm.x / Math.hypot(gm.x, gm.z), nz: gm.z / Math.hypot(gm.x, gm.z), tx: gt.x, tz: gt.z };
  return geo;
}
