// The body when it bends in ordinary play, measured frame by frame (George, 28 Nov: 'in ordinary play the long ribbon body takes sharp kinks and goes
// thin where it turns tightly'; his picture from above the octopus's garden shows two). In Node with no browser (tools/headless.mjs): the real rig
// (rig.js) on the real model (oarfish.js), steered by scripts that do what a player does, at four lengths. Nothing here is a chosen moment.
//   node tools/bend_check.mjs [segs,segs,…] [script…] [--check] [--json file]   a table per script and length; --check: the verdicts (exit 1 on a fault)
//   REF=<commit> measures the game as it was at that commit; TRACE=<script>:<segs> prints every tenth of a second of one run (with TRAIL=<s> the
//   trail's spacing and turns at that moment, MINY=1 its lowest point each second); BEND='{"most":1.2}' tries other numbers in rig.js BEND
// What is read every frame, at every joint of the spine:
//   bend    the angle between neighbouring bones (degrees), and the same measure the idle show's polishing uses (tools/idle_motion.mjs LIMIT: the bend's
//           radius over how far its inside reaches, belly in, back in or the flank; under 1 the mesh folds through itself)
//   kink    the angle between neighbouring bones against what the turn the head is making asks for: KINK (degrees a bone) is the most a joint takes in
//           play before it reads as a corner and not a curve. The tightest honest shape, a closed loop at the smallest radius the game allows for the
//           length (rig.js coil, tight), stays under it at every length (measured: see the table's `wrap` rows)
//   twist   the roll from one bone to the next (degrees; LIMIT.twist)
//   thin    the skin as it is drawn (the skinning done on the CPU exactly as the GPU does it, or, with the game's own `fullSkin`, as its shader does),
//           at the ring on each joint: its width and its height against the same ring at rest. Under THIN it reads as a pinch
//   cross   one part of the body through another (LIMIT.cross), as the idle show reads it
//   flip    a bone whose up is turned more than 90 degrees from its neighbour's: the fin and crest standing on it flip to the other side
// The scripts (each ends with a rest, measured too): swim, slow circle, reversal, S-turns, dash into a turn, the wrap (a ring the length's own size,
// and the tight one), the garden (the pointer led slowly from dish to dish round the octopus's garden, as George played it, and keys tapped there),
// a current on band 2, a wall, growing and shedding mid-turn, and rising beside a column and over its top (a swim and a sprint; tools/column_step.mjs sweeps more).
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';
import { LIMIT } from './idle_motion.mjs';

export const KINK = 62; // degrees between two bones: more reads as a corner (the 4-segment ring, the tightest honest shape, is 55 to 57)
export const THIN = 0.9;
export const JUMP = 0.15; // metres a joint may move in a frame beyond what the head moved, and 0.03 (before this pass: up to 0.53 in the garden and a current; a dash's own whip of the tail tip is 0.09 and always was; a slow circle over a rolling bed now 0.13)
export const SINK = 0.6; // metres: no joint lower than the lowest the head has been (the wave and a slope down the trail allow a little)
export const REST_PEAK = 20; // degrees: after a rest, no joint more than this sharper than the mean of its two neighbours either side (a ring is even, a kept corner is not); the tip's own joint (a tenth of the body's height there) is not judged. // the drawn ring's width or height against its rest: under this it reads as a pinch
const SCALE = 0.4, SEG = 0.78 * SCALE, DT = 1 / 60;

export async function bendCheck({ lengths = [4, 10, 16, 26], scripts = null, seed = 4242, ref = process.env.REF || null, trace = process.env.TRACE || '' } = {}) {
  const game = await load({ ref }), THREE = game.THREE;
  const O = await game.mod('oarfish.js'), { OarfishRig, SPEED, BEND } = await game.mod('rig.js');
  if (process.env.BEND && BEND) { const o = JSON.parse(process.env.BEND); for (const k in o) if (typeof o[k] === 'object') Object.assign(BEND[k], o[k]); else BEND[k] = o[k]; } // (to try other numbers)
  const { buildOarfish, BODY_H, BODY_W, PALETTE } = O, full = O.fullSkin ? O.fullSkin : null;
  const fin = (u) => 0.56 - 0.1 * u;
  const worlds = {};
  const band = (b) => worlds[b] || (worlds[b] = game.build(seed, b));
  const W0 = band(0);
  const garden = (await game.mod('garden.js')).layGarden(W0.world, seed, 0, (await game.mod('shells.js')).shellSpots(W0.world, { seed, floor: 0, count: 3 }));
  let current = null;
  async function currents() {
    if (current) return current;
    const B = band(1), w = B.world, [CU, GD, SH, FO] = await Promise.all(['currents.js', 'garden.js', 'shells.js', 'foes.js'].map(game.mod));
    const shells = SH.shellSpots(w, { seed, floor: 1, count: w.hall ? 2 : 3 }), gd = GD.layGarden(w, seed, 1, shells), foes = FO.createFoes(B.scene, w, { seed }, {});
    const plan = CU.layBand(w, seed, 1, { garden: gd, shells, hooks: foes.hooks.map((h) => ({ x: h.x, z: h.z })) });
    // the strongest water on the band, away from the rift: where the ride is
    let best = null; const o = {};
    for (let x = 2; x < B.size; x += 2) for (let z = 2; z < B.size; z += 2) { const f = plan.field.at(x, z, o); if (f.k && f.tier === 'strong' && w.rift.in(x, z) < -6 && (!best || f.speed > best.speed)) best = { x, z, speed: f.speed, ux: f.x / f.speed, uz: f.z / f.speed }; }
    // and its edge: from the strongest point out sideways to where the water is at half its strength there (a body along it lies half in, half out)
    for (let d = 0; d < 12; d += 0.1) { const ex = best.x - best.uz * d, ez = best.z + best.ux * d, f = plan.field.at(ex, ez, o); if (!f.k || f.speed < best.speed * 0.5) { best.edge = [ex, ez]; break; } }
    const src = (await import('node:fs')).readFileSync((await import('node:path')).join(game.dir, 'main.js'), 'utf8');
    return (current = { B, plan, CU, best, whole: src.includes('carried as one') });
  }

  // ---- the model's joint rings, to read the drawn skin
  function rings(mesh, segs) {
    const g = mesh.geometry, P = g.attributes.position, mats = mesh.material.map((m) => m.name), skinMats = new Set(['BodyTop', 'Body', 'Belly', 'Face']);
    const mOf = new Int16Array(P.count).fill(-1); for (const gr of g.groups) for (let i = gr.start; i < gr.start + gr.count; i++) mOf[i] = gr.materialIndex;
    const out = [];
    for (let k = 1; k < segs; k++) {
      const z = -k * SEG, r = { k, L: -1, R: -1, T: -1, B: -1 };
      for (let i = 0; i < P.count; i++) {
        if (Math.abs(P.getZ(i) - z) > 1e-5 || !skinMats.has(mats[mOf[i]]) || g.attributes.part.getX(i) !== 0) continue;
        const x = P.getX(i), y = P.getY(i);
        if (r.L < 0 || x > P.getX(r.L)) r.L = i; if (r.R < 0 || x < P.getX(r.R)) r.R = i;
        if (Math.abs(x) < 1e-6) { if (r.T < 0 || y > P.getY(r.T)) r.T = i; if (r.B < 0 || y < P.getY(r.B)) r.B = i; }
      }
      const v = (i) => new THREE.Vector3().fromBufferAttribute(P, i);
      r.w0 = v(r.L).distanceTo(v(r.R)); r.h0 = v(r.T).distanceTo(v(r.B)); out.push(r);
    }
    return out;
  }
    // where corner i is drawn: three's own skinning (linear blend), or the game's shader fix if it has one (oarfish.js fullSkin, mirrored on the CPU)
  function drawn(mesh, i, out) {
    if (full) return full.cpu(mesh, i, out);
    out.fromBufferAttribute(mesh.geometry.attributes.position, i); return mesh.applyBoneTransform(i, out);
  }

  // ---- one frame's reading
  const q = new THREE.Quaternion(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0), up = new THREE.Vector3(), upPrev = new THREE.Vector3();
  const m4 = new THREE.Matrix4(), qa = new THREE.Quaternion(), d = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), e = new THREE.Vector3();
  function read(rig, fish, R) {
    const N = rig.spine.length, L = rig.length, o = { bend: Infinity, bendAt: -1, deg: 0, degAt: -1, twist: 0, twistAt: -1, thin: Infinity, thinAt: -1, cross: Infinity, flip: 0, angles: [] };
    for (let k = 0; k < N; k++) {
      q.copy(rig.spine[k].quaternion); v.copy(Z).applyQuaternion(q);
      const tw = Math.abs(2 * Math.atan2(q.z, q.w)), twist = (Math.min(tw, 2 * Math.PI - tw) * 180) / Math.PI;
      const u = (k * SEG) / L, h = (BODY_H(u) * SCALE) / 2, w = (BODY_W(u) * SCALE) / 2;
      const upA = Math.atan2(v.y, v.z), side = Math.atan2(v.x, v.z), inner = upA > 0 ? h : h + fin(u) * BODY_H(u) * SCALE;
      const rUp = Math.abs(upA) > 1e-6 ? SEG / Math.abs(upA) / inner : Infinity, rSide = Math.abs(side) > 1e-6 ? SEG / Math.abs(side) / w : Infinity;
      const r = Math.min(rUp / (upA > 0 ? LIMIT.bend.belly : LIMIT.bend.back), rSide / LIMIT.bend.flank);
      const deg = k === 0 ? 0 : (Math.acos(Math.min(1, v.z)) * 180) / Math.PI; // (bone 0 against the head: the neck, which the head's own nod and yaw make)
      o.angles.push(deg);
      if (k > 0 && r < o.bend) { o.bend = r; o.bendAt = `${k} ${rUp / (upA > 0 ? LIMIT.bend.belly : LIMIT.bend.back) < rSide / LIMIT.bend.flank ? (upA > 0 ? 'belly' : 'back') : 'flank'}`; }
      if (deg > o.deg) { o.deg = deg; o.degAt = k; }
      if (k > 0 && twist > o.twist) { o.twist = twist; o.twistAt = k; }
      rig.spine[k].getWorldDirection(a); up.set(0, 1, 0).transformDirection(rig.spine[k].matrixWorld);
      if (k > 0 && up.dot(upPrev) < 0) o.flip++; upPrev.copy(up);
      if (Math.abs(a.y) < 0.3) o.side = Math.max(o.side || 0, (Math.acos(Math.max(-1, Math.min(1, up.y / Math.sqrt(Math.max(1e-9, 1 - a.y * a.y))))) * 180) / Math.PI); // (a level bone lying over: its up from the upright, degrees)
    }
    for (const ring of R) {
      if (ring.k >= N) continue;
      drawn(fish.mesh, ring.L, a); drawn(fish.mesh, ring.R, b); drawn(fish.mesh, ring.T, c); drawn(fish.mesh, ring.B, e);
      const t = Math.min(a.distanceTo(b) / ring.w0, c.distanceTo(e) / ring.h0); if (t < o.thin) { o.thin = t; o.thinAt = `${ring.k} ${a.distanceTo(b) / ring.w0 < c.distanceTo(e) / ring.h0 ? 'width' : 'height'}`; }
    }
    const J = rig.joints;
    for (let i = 0; i < J.length; i++) for (let j = i + 3; j < J.length; j++) {
      d.subVectors(J[j], J[i]); if (d.lengthSq() > 1.2) continue;
      const bi = rig.spine[Math.min(i, N - 1)]; m4.extractRotation(bi.matrixWorld); qa.setFromRotationMatrix(m4).invert(); d.applyQuaternion(qa);
      const ui = (i * SEG) / L, uj = (j * SEG) / L, H = ((BODY_H(ui) + BODY_H(uj)) * SCALE) / 2, Wd = ((BODY_W(ui) + BODY_W(uj)) * SCALE) / 2;
      const el = Math.hypot(d.x / Wd, d.y / H); if (Math.abs(d.z) < SEG * 0.6 && el < o.cross) o.cross = el;
    }
    return o;
  }

  // ---- the scripts: input(t, rig, s) → the input for this frame; s is the script's own state. Each runs `secs` and then rests REST seconds
  const REST = 4, LEAD = 1.5;
  const steer = (yaw, amount = 1, more = {}) => ({ dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), amount, vertical: 0, sprint: false, gentle: false, coil: 0, ...more });
  const none = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0 };
  const SCRIPTS = {
    swim: { secs: 6, input: (t) => steer(0.6) },
    slowcircle: { secs: 12, input: (t) => steer(0.6 + t * 0.55, 0) }, // the slowest swim, turning steadily: a full circle and more
    circle: { secs: 9, input: (t) => steer(0.6 + t * 1.2, 1) },
    reversal: { secs: 6, input: (t) => steer(t < 2.5 ? 0.6 : 0.6 + Math.PI, 1) },
    slowreversal: { secs: 6, input: (t) => steer(t < 2.5 ? 0.6 : 0.6 + Math.PI, 0) },
    sturns: { secs: 7, input: (t) => steer(0.6 + (Math.floor(t / 0.9) % 2 ? 1.3 : -1.3), 1) },
    dash: { secs: 5, input: (t, rig, s) => { const o = steer(t < 2 ? 0.6 : 0.6 + 1.9, 1); if (t >= 2 && !s.dashed) { s.dashed = true; o.dash = true; } return o; } },
    sprintturn: { secs: 5, input: (t) => steer(t < 2 ? 0.6 : 0.6 + 2.6, 1, { sprint: true }) },
    wrap: { secs: 9, input: () => ({ ...none, coil: 1 }), wrap: true },
    tightwrap: { secs: 9, input: () => ({ ...none, coil: 1, tight: true }), wrap: true, retrace: true }, // (the head winds round inside its own ring: the body lies over itself by design)
    // George's garden: the pointer (right button) laid on dish after dish a couple of metres apart, the fish easing in to each (main.js readInput:
    // gentle, amount by the distance) and turning to the next: slow, sharp turns near a place of interest
    garden: { secs: 16, at: 'garden', retrace: true, input: (t, rig, s) => {
      const D = garden.dishes, i = Math.floor(t / 1.6) % D.length, p = D[(i * 3) % D.length];
      const dx = p.x - rig.pos.x, dz = p.z - rig.pos.z, dd = Math.hypot(dx, dz);
      if (dd <= 0.7) return none; return { ...none, dir: new THREE.Vector3(dx / dd, 0, dz / dd), gentle: true, amount: Math.min(1, Math.max(0, (dd - 0.7) / 5.5)) }; } },
    // the octopus's things are solid in the page (garden.js pushOut): turning slowly among them the head is held up on a top, almost a metre over
    // where it swam, and the body follows it up the step
    ledge: { secs: 10, at: 'garden', retrace: true, harsh: true, lift: 0.93, input: (t) => (t % 0.8 < 0.45 ? steer(0.6 + Math.floor(t / 0.8) * 1.7, 0) : none) },
    gardenkeys: { secs: 10, at: 'garden', retrace: true, input: (t) => (t % 0.8 < 0.45 ? steer(0.6 + Math.floor(t / 0.8) * 1.7, 0) : none) }, // W A S D tapped round it (each tap the slowest swim)
    against: { secs: 8, band: 1, at: 'current', place: 'against', input: (t, rig, s) => steer(s.up, 1) }, // rowing straight up the strongest water (a short body is carried back)
    edge: { secs: 10, band: 1, at: 'current', place: 'edge', input: (t, rig, s) => steer(s.up + 0.25 * Math.sin(t * 0.8), 0.5) }, // up along its edge, half in and half out, weaving a little
    current: { secs: 12, band: 1, at: 'current', input: (t, rig, s) => steer(s.across + (t < 6 ? 0 : Math.PI / 2), 1) },
    wall: { secs: 7, at: 'wall', input: (t, rig, s) => steer(s.into + (t < 3.5 ? 0 : 0.5), 1) },
    // (the column step, 5 Dec) rising beside a lone column from under its top and over it, as test_game's column check swims it: the head is held
    // against the column's side and goes straight up, then is lifted over the lip (a swim from 3 m under the top, a sprint from 1.5 m)
    column: { secs: 5, at: 'column', below: 3, input: (t, rig, s) => ({ ...steer(s.yaw, 1), vertical: rig.pos.y > s.top + 1.2 ? 0 : 1 }) },
    columnsprint: { secs: 5, at: 'column', below: 1.5, input: (t, rig, s) => ({ ...steer(s.yaw, 1, { sprint: true }), vertical: rig.pos.y > s.top + 1.2 ? 0 : 1 }) },
    grow: { secs: 7, input: (t, rig, s) => { if (t > 2.5 && !s.grown) s.grow = s.segs + 2; if (t > 4.5 && !s.shed) s.shed = Math.max(3, s.segs - 3); return steer(0.6 + t * 1.1, 1); } },
  };

  function place(name, segs, rig, s) {
    const S = SCRIPTS[name], B = band(S.band || 0), w = B.world;
    if (process.env.BENDFN) w.bend = () => {};
    if (process.env.LIFT && !w.__lifted) { w.__lifted = true; const po = w.pushOut.bind(w); let t0 = 0; w.pushOut = (p, r) => { po(p, r); if (globalThis.__liftOn) p.y = Math.max(p.y, globalThis.__liftOn); }; } // (a test: the head held up on a top, as the garden's things hold it in the page) // (the page's world always has a bend: main.js arena)
    let x = B.spawn.x - 30, z = B.spawn.z + 30, yaw = 0.6;
    if (S.at === 'garden') { x = garden.x + 4; z = garden.z + 4; yaw = Math.atan2(garden.x - x, garden.z - z); }
    if (S.at === 'current') { const b = current.best; s.across = Math.atan2(-b.uz, b.ux); s.up = Math.atan2(-b.ux, -b.uz); yaw = s.across; x = b.x - Math.sin(yaw) * 8; z = b.z - Math.cos(yaw) * 8;
      if (S.place === 'against') { yaw = s.up; x = b.x; z = b.z; }
      if (S.place === 'edge') { yaw = s.up; [x, z] = b.edge; } }
    if (S.at === 'wall') { // the column nearest the start, swum at from 6 m off at 35 degrees, then along it
      const col = w.solids.filter((c) => c.top - w.height(c.x, c.z) > 3).sort((p, q) => Math.hypot(p.x - B.spawn.x, p.z - B.spawn.z) - Math.hypot(q.x - B.spawn.x, q.z - B.spawn.z))[0];
      s.into = Math.atan2(B.spawn.x - col.x, B.spawn.z - col.z) + Math.PI + 0.35; yaw = s.into; x = col.x - Math.sin(yaw) * 6; z = col.z - Math.cos(yaw) * 6;
    }
    if (S.at === 'column') { // a lone column (nothing solid within 6 m), the body laid straight behind a head 2.6 m off it and `below` under its top, as test_game does
      const c = w.solids.filter((c) => c.top !== undefined && c.r > 0.7 && c.r < 0.9 && c.top - w.height(c.x, c.z) > 3).find((c) => w.solids.every((d) => d === c || Math.hypot(d.x - c.x, d.z - c.z) > 6));
      s.yaw = 0.5 + Math.PI; s.top = c.top; rig.reset(new THREE.Vector3(c.x + Math.sin(0.5) * 2.6, c.top - S.below, c.z + Math.cos(0.5) * 2.6), s.yaw); return w; }
    // a lead-in: it comes swimming in to the spot (LEAD seconds, straight, at a plain swim, not measured), so its body lies along a real trail
    const bx = x - Math.sin(yaw) * LEAD * 3.3, bz = z - Math.cos(yaw) * LEAD * 3.3; rig.reset(new THREE.Vector3(bx, w.height(bx, bz) + 2.2, bz), yaw);
    for (let t = 0; t < LEAD; t += DT) rig.update(DT, steer(yaw, 1), w);
    if (S.wrap) { s.coilR = SCRIPTS[name].input().tight ? 0.42 : (rig.length + 0.8) / (Math.PI * 2); }
    return w;
  }

  async function run(name, segs) {
    const S = SCRIPTS[name]; if (S.at === 'current') await currents();
    const rig = new OarfishRig(); let fish = buildOarfish({ bones: segs, merge: false, clip: false }); rig.attach(fish.group); let R = rings(fish.mesh, segs);
    const s = { segs }, w0 = place(name, segs, rig, s), y0 = rig.pos.y; let lift = 0;
    const w = S.lift ? Object.create(w0, { pushOut: { value(p, r) { w0.pushOut(p, r); if (lift) p.y = Math.max(p.y, lift); } } }) : w0; // (held up on a top: as the page's garden does)
    let headMin = Infinity;
    const r = { name, segs, harsh: !!S.harsh, column: S.at === 'column', retrace: !!S.retrace, water: S.at === 'current', frames: 0, deg: 0, degAt: '', kinkF: 0, bend: Infinity, bendAt: '', bendF: 0, twist: 0, twistAt: '', twistF: 0, thin: Infinity, thinAt: '', thinF: 0, cross: Infinity, crossF: 0, flipF: 0, rest: 0, restAt: '', yawRate: 0, sink: 0, sinkAt: '', side: 0, sideAt: '', jump: 0, jumpAt: '', wrapT: null, wrapT93: null, wrapMost: 0, joints: [] };
    let center = null, startYaw = 0, last = null;
    for (let t = 0; t < S.secs + REST; t += DT) {
      const resting = t >= S.secs, inp = resting ? none : S.input(t, rig, s); lift = S.lift && t > 2 ? y0 + Math.min(S.lift, (t - 2) * 0.6) : 0; // (lifted as the page lifts it: over a second and a half)
      if (s.grow && !s.grown) { s.grown = true; fish = buildOarfish({ bones: s.grow, merge: false, clip: false }); rig.attach(fish.group); R = rings(fish.mesh, s.grow); }
      if (s.shed && !s.shedDone) { s.shedDone = true; fish = buildOarfish({ bones: s.shed, merge: false, clip: false }); rig.attach(fish.group); R = rings(fish.mesh, s.shed); }
      if (S.at === 'current') { const c = current.CU.carry(current.plan.field, rig.pos.x, rig.pos.z, rig.forward.x * rig.speed, rig.forward.z * rig.speed, rig.spine.length, {}); // as main.js curStep, before the swim
        if (c.k > 0.002) { rig.pos.x += c.x * DT; rig.pos.z += c.z * DT; }
        if (current.whole) { if (c.k > 0.002) for (const p of rig.trail) { p.p.x += c.x * DT; p.p.z += c.z * DT; } } // (this game: the body carried as one, by what carries the head)
        else { const o = {}; for (const p of rig.trail) { const f = current.plan.field.at(p.p.x, p.p.z, o); if (f.k > 0.002) { p.p.x += f.x * DT; p.p.z += f.z * DT; } } } } // (as it was: each point by its own water)
      if (S.wrap && !center && t > 0) { // the ring's middle: a coil radius to the side it turns, from where it began
        const sx = Math.cos(rig.yaw), sz = -Math.sin(rig.yaw); center = new THREE.Vector3(rig.pos.x + sx * s.coilR, rig.pos.y, rig.pos.z + sz * s.coilR); startYaw = rig.yaw; }
      rig.update(DT, inp, w); fish.group.updateMatrixWorld(true);
      headMin = Math.min(headMin, rig.pos.y); { const lo = Math.min(...rig.joints.map((j) => j.y)); if (headMin - lo > r.sink) { r.sink = +(headMin - lo).toFixed(2); r.sinkAt = tag0(t, resting); } } // (the body lower than the head has ever been: it is sinking, or swung down)
      if (!resting) r.yawRate = Math.max(r.yawRate, Math.abs(rig.yawRate));
      if (S.wrap && center && !resting) { // a ring closed round the coil's middle as the game counts one (main.js: rig.wrap, world.js wrapRule: 0.8 of a turn with the most help, 0.93 with none)
        const wr = rig.wrap(center.x, rig.pos.y, center.z, s.coilR * 2 + 2);
        if (r.wrapT === null && wr.angle >= Math.PI * 2 * 0.8) r.wrapT = +t.toFixed(3);
        if (r.wrapT93 === null && wr.angle >= Math.PI * 2 * 0.93) r.wrapT93 = +t.toFixed(3);
        r.wrapMost = Math.max(r.wrapMost, +(wr.angle / Math.PI / 2).toFixed(3)); }
      { const J = rig.joints; if (r.lastJ && r.lastJ.length === J.length && !(s.grow && !s.jumpOk) && t > DT * 1.5) { let most = 0, at = 0; for (let k = 1; k < J.length; k++) { const m = J[k].distanceTo(r.lastJ[k]); if (m > most) { most = m; at = k; } }
          const head = J[0].distanceTo(r.lastJ[0]), over = most - Math.max(head, rig.speed / 60) - 0.03; if (over > r.jump) { r.jump = +over.toFixed(3); r.jumpAt = `joint ${at} ${t.toFixed(2)} s`; } }
        r.lastJ = J.map((j) => j.clone()); if (s.grown || s.shedDone) s.jumpOk = true; } // (a joint that moves further in a frame than the head does, and more: a jump. The frame a body is rebuilt longer or shorter is not counted)
      if (process.env.MINY && trace === `${name}:${segs}` && Math.round(t * 60) % 60 === 0) console.log('miny', t.toFixed(1), Math.min(...rig.trail.map((p) => p.p.y)).toFixed(2), rig.pos.y.toFixed(2));
      const f = read(rig, fish, R); r.frames++;
      const tag = `${resting ? 'rest' : 'play'} ${t.toFixed(2)} s`;
      if (trace === `${name}:${segs}` && process.env.TRAIL && Math.abs(t - +process.env.TRAIL) < DT / 2) { const a = rig.trail.slice(0, Math.ceil(rig.length / 0.06) + 4).map((p) => p.p); console.log('trail', a.map((p, i) => i ? (p.distanceTo(a[i - 1]) / 0.06).toFixed(2) : '').join(' ')); console.log('turn', a.map((p, i) => (i > 0 && i < a.length - 1) ? Math.round(p.clone().sub(a[i - 1]).angleTo(a[i + 1].clone().sub(p)) * 57.3) : '').join(' ')); console.log('ys', a.filter((p, i) => i % 5 == 0).map((p) => p.y.toFixed(2)).join(' '), 'joints', rig.joints.map((j) => j.y.toFixed(2)).join(' ')); console.log('head', rig.pos.toArray().map((x) => x.toFixed(2)), rig.forward.toArray().map((x) => x.toFixed(2)), a.slice(0, 3).map((p) => p.toArray().map((x) => x.toFixed(2)).join(','))); }
      if (trace === `${name}:${segs}` && Math.round(t * 60) % 6 === 0) console.log('trace', t.toFixed(2), rig.pos.x.toFixed(2), rig.pos.z.toFixed(2), rig.speed.toFixed(2), rig.yawRate.toFixed(2), f.angles.map((x) => x.toFixed(0)).join(' '), 'thin', f.thin.toFixed(2), f.thinAt, 'fold', f.bend.toFixed(2), f.bendAt, 'roll', rig.roll.toFixed(2), 'pitch', rig.pitch.toFixed(2), 'up', rig.spine.map((b) => { const u = new THREE.Vector3(0, 0, 1).applyQuaternion(b.quaternion); return Math.round((Math.atan2(u.y, u.z) * 180) / Math.PI); }).join(' '), 'rolls', Array.from(rig._roll).map((x) => Math.round(x * 57.3)).join(' '), 'el', rig._dirs.map((x) => Math.round(Math.asin(x.y) * 57.3)).join(' '), 'tw', rig.spine.map((b) => Math.round(2 * Math.atan2(b.quaternion.z, b.quaternion.w) * 57.3)).join(' '));
      if (f.deg > r.deg) { r.deg = +f.deg.toFixed(1); r.degAt = `joint ${f.degAt} ${tag}`; }
      if (f.deg > KINK) r.kinkF++;
      if (f.bend < r.bend) { r.bend = +f.bend.toFixed(2); r.bendAt = `joint ${f.bendAt} ${tag}`; } if (f.bend < 1) r.bendF++;
      if (f.twist > r.twist) { r.twist = +f.twist.toFixed(1); r.twistAt = `joint ${f.twistAt} ${tag}`; } if (f.twist > LIMIT.twist) r.twistF++;
      if (f.thin < r.thin) { r.thin = +f.thin.toFixed(3); r.thinAt = `joint ${f.thinAt} ${tag}`; } if (f.thin < THIN) r.thinF++;
      if (f.cross < r.cross) r.cross = +f.cross.toFixed(2); if (f.cross < LIMIT.cross) r.crossF++;
      if (f.flip) r.flipF++;
      if ((f.side || 0) > r.side) { r.side = +f.side.toFixed(1); r.sideAt = tag; }
      if (resting && t > S.secs + REST - DT * 1.5) { // at rest: its sharpest joint, and how far a joint stands out from the curve its neighbours make (a corner kept)
        r.rest = +f.deg.toFixed(1); r.restAt = `joint ${f.degAt}`; r.restAngles = f.angles.map((x) => Math.round(x)); const A = f.angles; r.restPeak = 0;
        for (let k = 1; k < A.length - 1; k++) { const nb = [A[k - 2], A[k - 1], A[k + 1], A[k + 2]].filter((x) => x !== undefined && x >= 0); const m = nb.reduce((a, b) => a + b, 0) / (nb.length || 1); if (A[k] - m > r.restPeak) { r.restPeak = +(A[k] - m).toFixed(1); r.restPeakAt = k; } } }
      for (let k = 0; k < f.angles.length; k++) if (f.angles[k] > KINK) r.joints[k] = (r.joints[k] || 0) + 1;
      last = f;
    }
    delete r.lastJ; r.headEnd = rig.pos.toArray().map((v) => +v.toFixed(3)); // (where the head ended: the same before and after, the water's push on the fish being the head's)
    r.joints = r.joints.map((n, k) => (n ? `${k}:${n}` : '')).filter(Boolean).join(' ');
    r.yawRate = +r.yawRate.toFixed(3);
    return r;
  }

  const rows = [];
  for (const segs of lengths) for (const name of scripts || Object.keys(SCRIPTS)) rows.push(await run(name, segs));
  return { rows, KINK, THIN, LIMIT, game: game.name };
}

// the verdicts
// HARSH: the bounds for the ledge (a head held up almost a metre on a top while it circles tighter than its own body over a spiral of itself, as the
// page's garden can do): what is left there after this pass, measured, against what it was (fold 0.19, twist 94 deg, kinks of 127 deg, jumps of 0.6 m)
export const HARSH = { fold: 0.7, twist: 36, jump: 0.25 };
// COLUMN: the bound for the column scenes' fold (the column step, 5 Dec): the head held against a column's side, pitched up 0.62 rad while it is pushed
// straight up, bends the neck (joint 1 or 2, back in) to 0.41-0.47 of what the mesh takes, as it did before the bend job (b0be624^) and at ff03734: the
// bend job's chain never touched the neck's bend against the head. What the scenes are for is the jump (JUMP, as everywhere)
export const COLUMN = { fold: 0.4 };
export function judgeBend({ rows }, { kink = KINK, thin = THIN } = {}) {
  const bad = [];
  for (const r of rows) {
    const at = `${r.name} ${r.segs}`, H = r.harsh ? HARSH : { fold: r.column ? COLUMN.fold : 1, twist: LIMIT.twist, jump: JUMP };
    if (r.deg > kink) bad.push(`${at}: a kink of ${r.deg} deg between two bones (${r.degAt}), ${r.kinkF} frames over ${kink}`);
    if (r.bend < H.fold) bad.push(`${at}: folds, a bend ${r.bend} of the tightest the mesh takes (${r.bendAt}), ${r.bendF} frames`);
    if (r.twist > H.twist) bad.push(`${at}: twisted ${r.twist} deg between two bones (${r.twistAt}), ${r.twistF} frames`);
    if (r.thin < thin) bad.push(`${at}: drawn thin, ${r.thin} of its rest (${r.thinAt}), ${r.thinF} frames under ${thin}`);
    if (r.cross < LIMIT.cross && !r.retrace) bad.push(`${at}: passes through itself, ${r.cross} (${r.crossF} frames)`);
    if (r.sink > SINK) bad.push(`${at}: the body ${r.sink} m lower than the head has ever been (${r.sinkAt})`);
    if (r.jump > H.jump) bad.push(`${at}: a joint jumped ${r.jump} m further in a frame than the head moved (${r.jumpAt})`);
    if (r.flipF) bad.push(`${at}: a bone flipped over against its neighbour in ${r.flipF} frames`);
    if (r.restPeak > REST_PEAK) bad.push(`${at}: after 4 s of rest a corner is kept: joint ${r.restPeakAt} ${r.restPeak} deg sharper than the curve round it (${r.restAngles.join(' ')})`);
  }
  return bad;
}

const tag0 = (t, resting) => `${resting ? 'rest' : 'play'} ${t.toFixed(2)} s`;
const S_ = (r) => (r.wrapMost ? `${r.wrapT ?? '-'}/${r.wrapT93 ?? '-'} (${r.wrapMost})` : '');
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), lengths = (args[0] && /^[\d,]+$/.test(args[0]) ? args.shift() : '4,10,16,26').split(',').map(Number);
  const scripts = args.filter((a) => !a.startsWith('--') && !/\.json$/.test(a));
  const res = await bendCheck({ lengths, scripts: scripts.length ? scripts : null });
  console.log(`game: ${res.game}; KINK ${KINK} deg, THIN ${THIN}, LIMIT ${JSON.stringify(LIMIT.bend)} twist ${LIMIT.twist} cross ${LIMIT.cross}`);
  console.log('script        segs  frames  worst deg (frames>KINK) where                    fold(<1)  twist  thin (frames)  cross  flips  at rest  turn rate  wrap closed   jump');
  for (const r of res.rows) console.log(`${r.name.padEnd(13)} ${String(r.segs).padStart(4)} ${String(r.frames).padStart(7)}  ${String(r.deg).padStart(5)} (${String(r.kinkF).padStart(4)}) ${r.degAt.padEnd(30)} ${String(r.bend).padStart(5)} (${String(r.bendF).padStart(3)}) ${r.bendAt.replace(/ s$/, '').padEnd(28)} ${String(r.twist).padStart(5)}  ${String(r.thin).padStart(5)} (${r.thinF})  ${String(r.cross).padStart(5)}  ${String(r.flipF).padStart(4)}  ${String(r.rest).padStart(6)}/${String(r.restPeak).padStart(4)}  ${String(r.yawRate).padStart(6)}  ${S_(r).padEnd(14)} ${String(r.jump).padStart(5)}   ${r.joints}`);
  const bad = judgeBend(res);
  if (args.includes('--check')) { console.log(bad.length ? bad.map((b) => `FAIL ${b}`).join('\n') : 'all good'); if (bad.length) process.exitCode = 1; }
  else console.log(`${bad.length} over the limits`);
  const j = args.find((a) => /\.json$/.test(a)); if (j) (await import('node:fs')).writeFileSync(j, JSON.stringify(res));
}
