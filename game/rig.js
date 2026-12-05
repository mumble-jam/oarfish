// Procedural swimming for the oarfish rig.
// The head is steered; every spine bone then follows the trail the head left behind,
// with a travelling wave on top whose size and tempo depend on speed.
// The rig can be re-attached to a rebuilt model with a different number of spine bones.

import * as THREE from 'three';
import { lerp, clamp, damp } from './geo.js';
import { fishRadius, FISH } from './shapes.js';
import { BODY_H } from './oarfish.js';

const UP = new THREE.Vector3(0, 1, 0);
const DS = 0.06; // spacing of trail samples, metres
const TRAIL_POINTS = 170; // enough for the longest body
const wrapPi = (a) => {
  a = (a + Math.PI) % (Math.PI * 2);
  if (a < 0) a += Math.PI * 2;
  return a - Math.PI;
};

export const SPEED = { idle: 0.22, swim: 3.3, sprint: 6.4, coil: 1.45, dash: 13 };
export const DASH_TIME = 0.2; // seconds at dash speed; the lunge covers about three and a half metres in all
export const SNOUT = 0.45; // metres from the neck to the tip of the nose
// How the body takes a bend in ordinary play (George, 28 Nov: 'in ordinary play the long ribbon body takes sharp kinks and goes thin where it turns
// tightly'; measured by tools/bend_check.mjs). None of it moves the head: it turns, goes and is pushed exactly as it always did.
//   most   the most one bone turns from the one before it (radians): a sharper corner in the trail is spread over the joints behind it. The tightest
//          honest shape, a ring the smallest the game allows for the length (a coil, or the tight one), is 42 to 57 degrees a joint, wave and all:
//          under it, so a ring is never touched
//   lean   how far a bone leans into a turn is held so that the turn, tipped by the lean across the body's height, stays under what the tall ribbon
//          takes back in (tools/idle_motion.mjs LIMIT.bend.back, 1.7: the radius over the back and the fin standing on it), `lean` of it. The head
//          leans as it always did: only the bones behind it, where the bend is, lean less; and a bone leaning `roll` (radians) more than its
//          neighbour is eased toward upright, so the lean changes gently along the body (a quick change of lean is a twist: idle_motion LIMIT.twist)
//   rest   slow (under `slow` m/s, all of it under `still`), not coiling and not led, the trail the body follows eases out of its corners: the turn of
//          each piece is spread onto its neighbours (`rate` a second, `passes` a frame) where it is tighter than `calm` metres of radius. A steady
//          curve (a ring) is left as it is; only a corner goes. So a fish that stops after a sharp turn settles into a calm curve. At any speed a
//          corner tighter than `sharp` metres of radius (sharper than the head can swim but at a crawl: a trail sheared by a current, or a head lifted
//          onto a stone) eases out at `sharpRate`: no ring, wrap or swimming turn is ever that tight. Either way nothing of the body is swung by it
//          faster than `swing` m/s (a corner eased near the head turns all the body behind it, and the tail of a long body is far off)
//   squeeze  no piece of the trail is let be squeezed under this of its spacing (water carrying its points on toward the head): the trail behind
//          is let out instead
//   reach  a trail squeezed shorter than the body (the water pushing the tail on toward the head) is reached along, each bone as far as 0.8 of its
//          length from the joint before, but no further than `reach` bones' length along the trail
//   upright, steep  each bone carries its side on from the bone before it and is drawn `upright` of the way back to upright, less as it points
//          more steeply up or down (the sine of its slope from steep[0], not at all from steep[1]): two bones each made upright are twisted about
//          each other where the body climbs and turns (and flip past straight up)
//   shove  a head moved sideways more than this many times as far as it swims forward (shoved by the water or a wall) drags the front of the body
//          with it instead of laying its trail round a corner; moved back past its trail, it pushes the whole body back
//   jump, jerk, slack  (the column step, 5 Dec) no joint moves in a frame further than the head did (or than its speed takes it) and `jump`
//          metres, nor changes its step from the frame before by more than the head's step changed and `jerk` metres; a joint so held is put through
//          the two limits again with `tall` `slack` times as large (0.85 of what the mesh takes times 1.15: 0.98 of it)
//   flat, vert  (the column step, 5 Dec) a bone's turn sideways from the one before counts against `tall` only as far as both lie level: none where
//          either is steeper than flat[0] (the cosine of its slope), all of it from flat[1]; and a bone with less than `vert` of its length level
//          takes its heading from the bone before, more the less it has (near upright, its heading seen from above is noise)
export const BEND = { fromShow: 0.95, flat: [0.2, 0.5], vert: 0.15, most: 1.05, lean: 0.85, jump: 0.03, jerk: 0.11, slack: 1.15, back: 1.7, roll: 0.3, reach: 2, squeeze: 0.6, upright: 0.3, steep: [0.5, 0.85], shove: 1.0, rest: { slow: 0.9, still: 0.3, rate: 60, passes: 3, calm: 0.8, sharp: 0.15, sharpRate: 30, swing: 0.6 } };

const _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _ax = new THREE.Vector3(), _sd = new THREE.Vector3();
const _m = new THREE.Matrix4();
// orientation whose +Z looks along `forward`, kept upright, then rolled around it.
// `side` and `w`: a side carried along the path (the idle figures, figures.js), for where 'upright' means nothing: a loop that stands on end, a fish
// hanging head up. With w 1 the bone's side is that side squared to the bone; between, the two are blended, which is only done where they agree.
function frame(forward, roll, out, side = null, w = 0) {
  _z.copy(forward).normalize();
  _x.crossVectors(UP, _z);
  if (side && w > 0) {
    _sd.copy(side).addScaledVector(_z, -side.dot(_z));
    if (_sd.lengthSq() > 1e-8) {
      _sd.normalize();
      if (w >= 1 || _x.lengthSq() < 1e-6) _x.copy(_sd);
      else { _x.normalize().lerp(_sd, w); if (_x.lengthSq() < 1e-6) _x.copy(_sd); }
    }
  }
  if (_x.lengthSq() < 1e-6) _x.set(1, 0, 0);
  _x.normalize();
  _y.crossVectors(_z, _x);
  if (roll) {
    const c = Math.cos(roll), s = Math.sin(roll);
    _ax.copy(_x);
    _x.multiplyScalar(c).addScaledVector(_y, s);
    _y.multiplyScalar(c).addScaledVector(_ax, -s);
  }
  return out.setFromRotationMatrix(_m.makeBasis(_x, _y, _z));
}

// the cosine of the turn sideways between two bones (its horizontal parts hw, hd long), as far as both lie level (BEND.flat), and never past 1.4 rad
function sideCos(a, b, hw, hd) {
  const lv = clamp((Math.min(hw, hd) - BEND.flat[0]) / (BEND.flat[1] - BEND.flat[0]), 0, 1); if (lv <= 0) return 1;
  const side = Math.acos(clamp((a.x * b.x + a.z * b.z) / hw / hd, -1, 1));
  return Math.cos(Math.min(1.4, side * lv * lv * (3 - 2 * lv)));
}

export class OarfishRig {
  constructor() {
    this.pos = new THREE.Vector3();
    this.forward = new THREE.Vector3(0, 0, 1);
    this.snout = new THREE.Vector3();
    this.joints = [];
    this.trail = [];
    this.filaments = null;
    this.spine = [];
    this.yaw = 0; this.pitch = 0; this.roll = 0; this.yawRate = 0;
    this.speed = SPEED.idle; this.asked = SPEED.idle; this.phase = 0; this.time = 0;
    this.headYaw = 0; this.gape = 0; this.boost = 0; this.coiling = 0; this.dashT = 0;
    this.tempo = 1; // how much faster than its own pace it swims: the harmony its oars have built (main.js, OARS)
    this._h = new THREE.Quaternion(); this._w0 = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._a = { p: new THREE.Vector3(), roll: 0, s: new THREE.Vector3(), w: 0 }; this._b = { p: new THREE.Vector3(), roll: 0, s: new THREE.Vector3(), w: 0 };
    // led: the idle figures (figures.js) put the head on a curve and the body follows it as it follows any path. lean: the side the head carries
    // (w 0 is the ordinary upright fish; see frame), laid into the trail with each point. calm: how much of the swimming wave is shown
    this.lean = { side: new THREE.Vector3(1, 0, 0), w: 0 }; this.calm = 1; this.led = false;
    this._wrap = { angle: 0, sign: 1, start: 0, k: 0, minD: 0 };
    this._tan = Array.from({ length: TRAIL_POINTS + 1 }, () => new THREE.Vector3()); this._len = new Float32Array(TRAIL_POINTS + 1); this._old = Array.from({ length: TRAIL_POINTS + 1 }, () => new THREE.Vector3()); // (the trail's rest: rig._relax)
  }

  // bind to a (re)built model; position, heading and trail carry over
  attach(model) {
    const bone = (n) => {
      const b = model.getObjectByName(n);
      if (!b) throw new Error(`The model is missing the bone "${n}".`);
      return b;
    };
    this.root = bone('root'); this.head = bone('head'); this.jaw = bone('jaw');
    this.spine = [];
    for (let k = 1; ; k++) {
      const b = model.getObjectByName(`spine_${String(k).padStart(2, '0')}`);
      if (!b) break;
      this.spine.push(b);
    }
    const N = this.spine.length;
    this.seg = this.spine.slice(1).map((b) => Math.abs(b.position.z));
    this.seg.push(this.seg[N - 2]);
    this.cum = [0];
    for (let k = 0; k < N; k++) this.cum.push(this.cum[k] + this.seg[k]);
    this.length = this.cum[N];
    const old = this.joints;
    this.joints = Array.from({ length: N + 1 }, (_, i) => old[i] || (old.length ? old[old.length - 1].clone() : new THREE.Vector3()));
    this._targets = Array.from({ length: N + 1 }, () => ({ p: new THREE.Vector3(), roll: 0, s: new THREE.Vector3(), w: 0 }));
    this._dirs = Array.from({ length: N }, () => new THREE.Vector3()); this._bend = new Float32Array(N + 1); this._rise = new Float32Array(N + 1); this._roll = new Float32Array(N);
    // how far each bone may turn across the body's height before its back and fin fold (BEND.back: the radius over the back and the fin on it)
    this._tall = Float32Array.from({ length: N }, (_, k) => { const u = (this.cum[k] + this.cum[k + 1]) / 2 / this.length, H = BODY_H(Math.min(1, u)) * 0.4;
      return Math.min(0.7, (BEND.lean * this.seg[k]) / (BEND.back * H * (0.5 + 0.56 - 0.1 * u))); }); // (near the tip the body is so low that nothing folds)

    this.pectoral = [{ bone: bone('pectoral_L'), side: 1 }, { bone: bone('pectoral_R'), side: -1 }];
    // the two long pelvic filaments: rest joints in the frame of the first spine bone
    const prev = this.filaments;
    this.filaments = ['L', 'R'].map((s, si) => {
      const bones = [1, 2, 3, 4].map((i) => bone(`pelvic_${s}_0${i}`));
      const rest = [bones[0].position.clone()];
      for (let i = 1; i < 4; i++) rest.push(rest[i - 1].clone().add(bones[i].position));
      rest.push(rest[3].clone().add(rest[3]).sub(rest[2])); // tip, extrapolated
      const dirs = [], lens = [];
      for (let i = 0; i < 4; i++) {
        const d = rest[i + 1].clone().sub(rest[i]);
        lens.push(d.length());
        dirs.push(d.normalize());
      }
      return { bones, rest, dirs, lens, joints: prev ? prev[si].joints : rest.map((p) => p.clone()), side: si === 0 ? 1 : -1, kick: prev ? prev[si].kick : 0 };
    });
    if (prev && this.trail.length) this._pose(1e-3, this._world); // never show the new bones un-posed
  }

  reset(pos, yaw, pitch = 0) {
    this.pos.copy(pos);
    this.yaw = yaw; this.pitch = pitch; this.roll = 0; this.yawRate = 0; this.speed = SPEED.idle; this.asked = SPEED.idle; this.boost = 0; this.dashT = 0;
    this.forward.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
    this.snout.copy(this.pos).addScaledVector(this.forward, SNOUT);
    this.trail = []; this.lean.w = 0; this.calm = 1; this.led = false; this.wasLed = false;
    const up = this._natural(new THREE.Vector3(1, 0, 0)); // (the side an upright fish has, as every point of a trail carries when nothing else is asked for)
    for (let i = 1; i <= TRAIL_POINTS; i++) this.trail.push({ p: pos.clone().addScaledVector(this.forward, -i * DS), roll: 0, s: up.clone(), w: 0 });
    this._pose(0);
    for (const f of this.filaments) f.joints.forEach((j, i) => j.copy(f.rest[i]).applyQuaternion(this._w0).add(this.pos));
    this._pose(1e-3, this._world);
  }

  // point on the head's trail, `s` metres behind the neck
  _sample(s, out) {
    const tr = this.trail, d0 = this.pos.distanceTo(tr[0].p);
    if (s <= d0) {
      const t = d0 > 1e-6 ? s / d0 : 0;
      out.p.lerpVectors(this.pos, tr[0].p, t);
      out.roll = lerp(this.roll, tr[0].roll, t);
      if (out.s) { if (tr[0].s) { out.s.lerpVectors(this.lean.side, tr[0].s, t); out.w = lerp(this.lean.w, tr[0].w, t); } else { out.s.copy(this.lean.side); out.w = 0; } }
      return out;
    }
    const j = (s - d0) / DS, i = Math.min(Math.floor(j), tr.length - 2), f = Math.min(j - i, 1);
    out.p.lerpVectors(tr[i].p, tr[i + 1].p, f);
    out.roll = lerp(tr[i].roll, tr[i + 1].roll, f);
    if (out.s) { if (tr[i].s && tr[i + 1].s) { out.s.lerpVectors(tr[i].s, tr[i + 1].s, f); out.w = lerp(tr[i].w, tr[i + 1].w, f); } else { out.s.copy(this.lean.side); out.w = 0; } } // (a trail put back from a copy that kept only p and roll: upright)
    return out;
  }

  // input: { dir: Vector3 | null (unit, horizontal), amount: 0..1, vertical: -1..1, sprint, winded, dash, gentle, coil: -1 | 0 | 1, tight }
  // dash is true on the one frame a dash starts; winded means sprint is asked for but there is nothing left to pay for it
  // coil swims the widest circle the body can close (the nose just reaching the tail); tight winds it into a spiral
  // world: { height(x, z), pushOut(pos, radius), ceiling }
  update(dt, input, world) {
    this._world = world;
    this.time += dt;
    this.boost = Math.max(0, this.boost - dt);
    if (input.lead) return this._led(dt, input.lead, world);
    this.led = false; this.calm = damp(this.calm, 1, 0.8, dt); // the wave comes back slowly: the tail may still lie in the tight bends of a figure
    if (!(this.lean.w > 0)) this._natural(this.lean.side);
    else { // given back from a figure: the side it carried turns back to upright about the way the head points, and only then lets go
      _sd.crossVectors(UP, this.forward);
      if (_sd.lengthSq() > 1e-4) {
        _sd.normalize(); const s = this.lean.side, ang = Math.acos(clamp(s.dot(_sd), -1, 1)), turn = Math.min(ang, 4 * dt);
        if (ang > 1e-4) { _ax.crossVectors(s, _sd); if (_ax.lengthSq() < 1e-8) _ax.copy(this.forward); s.applyAxisAngle(_ax.normalize(), turn).normalize(); }
        if (ang < 0.05) this.lean.w = Math.max(0, damp(this.lean.w, 0, 4, dt) - dt * 0.05);
      }
    }
    const coil = input.coil || 0;
    const moving = !!input.dir && !coil;
    let dYaw = 0;
    if (moving) dYaw = wrapPi(Math.atan2(input.dir.x, input.dir.z) - this.yaw);
    if (input.dash && !coil) { // a lunge the way the head points, bent a little toward where the player steers
      this.dashT = DASH_TIME * (input.dashScale || 1);
      this.yaw = wrapPi(this.yaw + clamp(dYaw, -0.8, 0.8)); dYaw = wrapPi(dYaw - clamp(dYaw, -0.8, 0.8));
    }
    const dashing = this.dashT > 0;
    this.dashT = Math.max(0, this.dashT - dt);

    let target = SPEED.idle;
    const coilR = input.tight ? 0.42 : input.coilR || (this.length + 0.8) / (Math.PI * 2);
    if (coil) target = input.tight ? SPEED.coil : clamp(SPEED.coil + 0.25 * (this.length - 3), SPEED.coil, 2.8);
    else if (moving) target = lerp(input.gentle ? SPEED.idle * 1.6 : SPEED.swim * 0.45, input.sprint && !input.winded ? SPEED.sprint : SPEED.swim, clamp(input.amount ?? 1, 0, 1)) * (input.gentle ? 1 : this.tempo);
    else if (input.vertical) target = SPEED.swim * 0.55;
    target *= 1 - 0.5 * clamp(Math.abs(dYaw) / 2.2, 0, 1); // ease off in hard turns, which is what lets it coil
    if (this.boost > 0) target = Math.max(target, SPEED.sprint * 1.1 * this.tempo);
    // what the player is asking of it now, before the water has its say: SPEED.idle when nothing is pressed (read by sandflat.js's market; nothing here).
    // A key or the stick held is a swim asked for, however hard the fish is turning: at least the slowest swim (the keyboard starts there and ramps
    // up, main.js KEY_RAMP, and easing off in a turn would otherwise read a key just pressed as the fish being let be)
    this.asked = dashing ? SPEED.dash : moving && !coil && !input.gentle ? Math.max(target, SPEED.swim * 0.45 * this.tempo) : target;
    if (dashing) this.speed = Math.max(SPEED.dash, target);
    else this.speed = damp(this.speed, target, target > this.speed ? 2.4 : this.speed > Math.max(SPEED.sprint * 1.15, target * 1.1) ? 7 : 1.4, dt); // the speed of a dash bleeds off fast
    const sn = clamp(this.speed / SPEED.sprint, 0, 1);

    const maxTurn = lerp(3.5, 3.0, clamp(this.speed / SPEED.swim, 0, 1));
    const wantRate = coil ? coil * clamp(Math.max(this.speed, 0.6) / coilR, 0.4, 3.6) : clamp(dYaw * 3.4, -maxTurn, maxTurn) * (dashing ? 0.35 : 1); // a dash is committed
    this.yawRate = damp(this.yawRate, wantRate, 8, dt);
    this.yaw = wrapPi(this.yaw + this.yawRate * dt);
    this.coiling = damp(this.coiling, coil || Math.abs(this.yawRate) > 2 ? 1 : 0, 2.5, dt);

    // climb and dive; stay clear of the seabed and the ceiling
    let wantPitch = (input.vertical || 0) * 0.62;
    const ground = world.height(this.pos.x, this.pos.z);
    const alt = this.pos.y - ground;
    if (alt < 1.5) wantPitch = Math.max(wantPitch, (1.5 - alt) * 0.45);
    // (the ceiling where the fish is, and a little ahead of it: the 2nd band's dome over the coiled ancestor eases down at its edge, landmarks.js)
    const ceil = world.ceilingAt ? Math.min(world.ceilingAt(this.pos.x, this.pos.z), world.ceilingAt(this.pos.x + this.forward.x * 2.5, this.pos.z + this.forward.z * 2.5) + 0.6) : world.ceiling;
    if (this.pos.y > ceil - 1.5) wantPitch = Math.min(wantPitch, (ceil - 1.5 - this.pos.y) * 0.45);
    this.pitch = damp(this.pitch, wantPitch, 3.2, dt);
    const bank = input.bank ?? 0.5; // (the idle show's swims ask for less: figures.js FIG.bank)
    this.roll = damp(this.roll, clamp(-this.yawRate * 0.16, -bank, bank), 5, dt);

    this.forward.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    this.pos.addScaledVector(this.forward, this.speed * dt);
    const x0 = this.pos.x, y0 = this.pos.y, z0 = this.pos.z, lift = Math.max(0.04, this.speed * dt);
    world.pushOut(this.pos, 0.42, false, true); // (fine: a rock as it is drawn, world.js; the job "solid")
    // a flat top (a column's) lifts the head straight onto it at once, up to 0.25 + 0.42 m: spread that over frames, so the body, which follows the head's
    // path, does not lurch. Only that: a push with any sideways part, or a bigger one (the veil over a kept rift), is left as it is
    const up = this.pos.y - y0;
    if (up > lift && up < 0.7 && this.pos.x === x0 && this.pos.z === z0) this.pos.y = y0 + lift;
    const floor = world.height(this.pos.x, this.pos.z) + 0.7;
    if (this.pos.y < floor) this.pos.y = floor;
    const top = world.ceilingAt ? world.ceilingAt(this.pos.x, this.pos.z) : world.ceiling; if (this.pos.y > top) this.pos.y = top;
    this.snout.copy(this.pos).addScaledVector(this.forward, SNOUT);
    if (world.bend) { const one = this._tip || (this._tip = [{ p: new THREE.Vector3() }]); one[0].p.copy(this.snout); world.bend(one, () => FISH.head); // the snout, too: pushed out, it takes the head with it
      if (one[0].p.distanceToSquared(this.snout) > 1e-10) { this.pos.add(one[0].p).sub(this.snout); this.snout.copy(one[0].p); } }

    // a trail squeezed (water pushing its points on toward the head faster than the head goes: main.js carries each point by the water it is in) is
    // let out again behind, never under BEND.squeeze of its spacing: squeezed, the body would have to wind itself up to lie along it
    { const tr = this.trail, most = BEND.squeeze * DS, acc = _y.set(0, 0, 0); let on = false;
      for (let i = 0; i < tr.length - 1; i++) { const a = tr[i].p, b = tr[i + 1].p; if (on) b.add(acc);
        const g = _sd.subVectors(b, a), l = g.length(); if (l >= most) continue;
        if (l > 1e-6) g.multiplyScalar(1 / l); else if (i > 0) g.subVectors(a, tr[i - 1].p).normalize(); else g.copy(this.forward).negate();
        b.addScaledVector(g, most - l); acc.addScaledVector(g, most - l); on = true; } }
    // a head pushed back past the start of its own trail (by the water, a wall) pushes the body back with it, and one shoved sideways far more than
    // it swims forward drags the front of the body along, less and less toward the tail: the trail is moved, not laid over itself or round a corner
    const tr = this.trail, step = _ax;
    // (on the level only: a head lifted or let down, by the bed or a stone, lays its trail as it always did, and the chain takes the step as a slope)
    { const hw = _sd.set(this.forward.x, 0, this.forward.z), hl = hw.length();
      if (hl > 1e-3) { hw.multiplyScalar(1 / hl); step.subVectors(this.pos, tr[0].p); step.y = 0; const fw = step.dot(hw);
        if (fw < 0) { for (const t of tr) t.p.addScaledVector(hw, fw); step.addScaledVector(hw, -fw); }
        const f = Math.max(0, fw), lat = step.addScaledVector(hw, -f), l = lat.length(), most = f * BEND.shove;
        if (l > most + 1e-6) { lat.multiplyScalar(1 - most / l); const n = Math.min(tr.length, Math.ceil(this.length / DS) + 1);
          for (let i = 0; i < n; i++) tr[i].p.addScaledVector(lat, 1 - i / n); } } }
    // lay down trail
    for (let guard = 0; guard < 60; guard++) {
      step.subVectors(this.pos, tr[0].p);
      const d = step.length();
      if (d < DS) break;
      const last = tr.pop();
      last.p.copy(tr[0].p).addScaledVector(step, DS / d);
      last.roll = this.roll; (last.s || (last.s = new THREE.Vector3())).copy(this.lean.side); last.w = this.lean.w;
      tr.unshift(last);
    }

    // something solid in the water (the Keeper) turns the body aside, not only the head: the trail it follows is pushed out of it, each point as far as
    // the body is thick there (a point past the tail says -1, and that is the end). The trail is kept, so the body stays on the side it was pushed to.
    if (world.bend) world.bend(tr, (i) => (i * DS > this.length + 0.3 ? -1 : fishRadius(Math.min(1, (i * DS) / this.length))));
    const R = BEND.rest, ease = clamp((R.slow - this.speed) / (R.slow - R.still), 0, 1) * (1 - this.coiling);
    if (ease > 0.01 && !coil) this._relax(Math.min(0.45, (R.rate * ease * dt) / R.passes), R.passes, R.calm, R.swing * dt);
    else this._relax(Math.min(0.45, R.sharpRate * dt), 1, R.sharp, R.swing * dt);
    this.phase += dt * Math.PI * 2 * lerp(0.38, 1.55, sn);
    this.headYaw = damp(this.headYaw, clamp(dYaw * 0.4, -0.4, 0.4), 6, dt);
    this.gape = damp(this.gape, (input.sprint && !input.winded && moving) || input.bite || dashing ? 0.3 : 0.04, dashing ? 20 : 5, dt);
    this._pose(dt, world);
  }

  // The trail eases out of its corners (BEND.rest): the way each piece of it points, seen from above, is drawn toward its neighbours', by how much
  // tighter than `radius` the turn there is (how steeply it climbs is kept: a turn eased up or down swings the whole tail into the bed or up); then the trail is laid again from its start, each piece as long as it was. A steady curve's neighbours pull it no way at all,
  // so a ring stays a ring. Only as far back as the body and a little more; what lies beyond is carried along unchanged.
  _relax(k, passes, radius, cap) {
    const tr = this.trail, T = this._tan, len = this._len, n = Math.min(tr.length - 1, Math.ceil((this.length + 0.6) / DS));
    if (n < 3) return;
    for (let i = 0; i < n; i++) { T[i].subVectors(tr[i].p, tr[i + 1].p); len[i] = T[i].length(); if (len[i] > 1e-9) T[i].multiplyScalar(1 / len[i]); else T[i].copy(this.forward); }
    const head = _sd.subVectors(this.pos, tr[0].p); if (head.lengthSq() > 1e-10) head.normalize(); else head.copy(this.forward);
    const end = _x.copy(tr[n].p);
    for (let pass = 0; pass < passes; pass++) {
      for (let i = 0; i < n; i++) {
        const a = i === 0 ? head : T[i - 1], b = i === n - 1 ? T[i] : T[i + 1], t = T[i];
        // on the level only: each piece keeps how steeply it climbs (a step up onto a stone is the chain's to take as a slope); eased toward its
        // neighbours as seen from above, by how much tighter than a curve of `radius` it turns there (over the piece as it now is: a squeezed
        // trail is tighter than it looks)
        const c = Math.max(len[i], 0.2 * DS) / radius, ha = Math.hypot(a.x, a.z), ht = Math.hypot(t.x, t.z), hb = Math.hypot(b.x, b.z);
        if (ha < 1e-4 || ht < 1e-4 || hb < 1e-4) continue;
        const ca = Math.min((a.x * t.x + a.z * t.z) / ha / ht, (t.x * b.x + t.z * b.z) / ht / hb);
        if (ca > 1 - (c * c) / 2) continue; // (no tighter than the radius: the usual case, without an arccosine)
        const w = clamp((Math.acos(clamp(ca, -1, 1)) - c) / c, 0, 1);
        if (w <= 0) continue;
        const nx = t.x / ht + k * w * (a.x / ha + b.x / hb - (2 * t.x) / ht), nz = t.z / ht + k * w * (a.z / ha + b.z / hb - (2 * t.z) / ht), nl = Math.hypot(nx, nz);
        if (nl > 1e-6) { t.x = (nx / nl) * ht; t.z = (nz / nl) * ht; }
      }
    }
    const O = this._old; for (let i = 0; i < tr.length; i++) O[i].copy(tr[i].p);
    let most = 0;
    for (let i = 0; i < n; i++) { tr[i + 1].p.copy(tr[i].p).addScaledVector(T[i], -len[i]); most = Math.max(most, tr[i + 1].p.distanceToSquared(O[i + 1])); }
    end.subVectors(tr[n].p, end); for (let i = n + 1; i < tr.length; i++) tr[i].p.add(end);
    // nothing swings faster than `swing` m/s: a corner eased near the head turns all the body behind it, and the tail of a long body is far off
    most = Math.sqrt(most); if (most > cap) { const f = cap / most; for (let i = 1; i < tr.length; i++) tr[i].p.lerpVectors(O[i], tr[i].p, f); }
  }

  // The head led along a curve (the idle figures, figures.js): where it is, the way it points, how fast it goes, and the side it carries.
  // The body follows its trail as it always does. lead: { pos, dir (unit), speed, lean (0..1), side, calm (0..1), yaw (for a head pointing straight up),
  // spin (radians this frame: the whole body turned about the upright through the head, a pirouette) }
  // the side an upright fish has, heading `dir`: what every point of the trail carries when nothing else is asked for, so that a blend between
  // two points always has something to blend
  _natural(out, dir = this.forward) {
    _sd.crossVectors(UP, dir);
    if (_sd.lengthSq() > 1e-6) out.copy(_sd.normalize());
    return out;
  }

  _led(dt, L, world) {
    this.led = true; this.wasLed = true;
    const h = Math.hypot(L.dir.x, L.dir.z), was = this.yaw;
    if (h > 0.05) this.yaw = Math.atan2(L.dir.x, L.dir.z); else if (L.yaw !== undefined) this.yaw = L.yaw;
    const turn = h > 0.3 && dt > 0 ? wrapPi(this.yaw - was) / dt : 0;
    this.yawRate = damp(this.yawRate, clamp(turn, -3.6, 3.6), 8, dt);
    this.pitch = Math.asin(clamp(L.dir.y, -1, 1));
    this.speed = L.speed; this.dashT = 0; this.boost = 0;
    this.lean.w = L.lean || 0;
    if (this.lean.w > 0 && L.side) this.lean.side.copy(L.side); else this._natural(this.lean.side, L.dir);
    this.calm = damp(this.calm, L.calm ?? 1, 2.5, dt);
    const bank = L.bank ?? 0.5; // how far it may lean into a turn: a lean puts the turn partly across the body's height, where it folds sooner (figures.js FIG.bank)
    this.roll = damp(this.roll, clamp(-this.yawRate * 0.16, -bank, bank) * (1 - this.lean.w), 5, dt);
    this.coiling = damp(this.coiling, Math.abs(this.yawRate) > 2 ? 1 : 0, 2.5, dt);
    this.forward.copy(L.dir);
    this.pos.copy(L.pos);
    this.snout.copy(this.pos).addScaledVector(this.forward, SNOUT);
    const tr = this.trail;
    if (L.spin) { // turned whole about the upright through the head: every point of the trail, and the side it carries
      const c = Math.cos(L.spin), s = Math.sin(L.spin);
      for (const t of tr) {
        const dx = t.p.x - this.pos.x, dz = t.p.z - this.pos.z;
        t.p.x = this.pos.x + dx * c + dz * s; t.p.z = this.pos.z - dx * s + dz * c;
        if (t.s) { const sx = t.s.x, sz = t.s.z; t.s.x = sx * c + sz * s; t.s.z = -sx * s + sz * c; }
      }
    }
    const step = _ax;
    for (let guard = 0; guard < 60; guard++) {
      step.subVectors(this.pos, tr[0].p);
      const d = step.length();
      if (d < DS) break;
      const last = tr.pop();
      last.p.copy(tr[0].p).addScaledVector(step, DS / d);
      last.roll = this.roll; (last.s || (last.s = new THREE.Vector3())).copy(this.lean.side); last.w = this.lean.w;
      tr.unshift(last);
    }
    const sn = clamp(this.speed / SPEED.sprint, 0, 1);
    this.phase += dt * Math.PI * 2 * lerp(0.38, 1.55, sn);
    this.headYaw = damp(this.headYaw, 0, 4, dt);
    this.gape = damp(this.gape, 0.04, 5, dt);
    this._pose(dt, world);
  }

  _pose(dt, world) {
    const N = this.spine.length;
    const sn = clamp(this.speed / SPEED.sprint, 0, 1);
    const ampTail = (0.1 + 0.25 * Math.pow(sn, 0.7)) * (1 - 0.6 * this.coiling) * this.calm; // calmer while coiled, so loops close cleanly
    const KAPPA = (Math.PI * 2) / 3.3; // one wave every 3.3 m of body

    const H = this._h;
    frame(this.forward, this.roll, H, this.lean.side, this.lean.w);
    this.root.position.copy(this.pos);
    this.root.quaternion.copy(H);

    // where each joint wants to be
    const a = this._a, b = this._b, targets = this._targets;
    const tan = new THREE.Vector3(), side = new THREE.Vector3();
    for (let k = 0; k <= N; k++) {
      const s = this.cum[k], t = targets[k];
      this._sample(s, t);
      if (k === 0) continue;
      this._sample(Math.max(s - 0.15, 0), a);
      this._sample(s + 0.15, b);
      tan.subVectors(a.p, b.p);
      side.crossVectors(UP, tan);
      const w = t.w; // a side carried along the path (the idle figures): there the wave goes that way, steep or not
      if (side.lengthSq() < 1e-8 && !(w > 0)) continue;
      // where the path stands near upright (pressed up the side of a column) 'sideways' has no steady meaning and flips from frame to frame:
      // there the wave fades out, as it does nowhere a fish can swim of its own accord (it is whole up to 60 degrees off level)
      let level = tan.lengthSq() > 1e-12 ? Math.min(1, side.length() / tan.length() / 0.5) : 0;
      if (w > 0) {
        const own = _sd.copy(t.s).addScaledVector(tan, -t.s.dot(tan) / Math.max(tan.lengthSq(), 1e-12));
        if (own.lengthSq() > 1e-8) { own.normalize(); if (side.lengthSq() > 1e-8 && w < 1) side.normalize().lerp(own, w); else side.copy(own); level = lerp(level, 1, w); }
      }
      if (side.lengthSq() < 1e-8) continue;
      side.normalize();
      const amp = ampTail * Math.pow(Math.min(s / 4.4, 1), 1.25) * level;
      t.p.addScaledVector(side, amp * Math.sin(this.phase - KAPPA * s));
    }

    if (world && world.bend) world.bend(targets, (k) => fishRadius(this.cum[k] / this.length)); // and where each joint wants to be, wave and all
    // aim each bone at the next target from where the chain actually is, turning no more than BEND.most from the bone before it (the neck from the
    // head's own way): a sharper corner in the trail is spread over the joints behind it
    const prev = new THREE.Quaternion().copy(H), w = new THREE.Quaternion(), inv = new THREE.Quaternion();
    const at = new THREE.Vector3().copy(this.pos), d = new THREE.Vector3(), nd = new THREE.Vector3(), lean = new THREE.Vector3(), was = _y.copy(this.forward).negate();
    const cosMost = Math.cos(BEND.most), dirs = this._dirs, bend = this._bend, rise = this._rise;
    this.joints[0].copy(at);
    const bent = world && world.bend, one = this._one || (this._one = [{ p: new THREE.Vector3() }]);
    const ra = this._a, wv = this._wv || (this._wv = new THREE.Vector3()), end = (this.trail.length - 1) * DS; let reach = 0;
    if (this.wasLed && !this.led && this.calm >= BEND.fromShow) this.wasLed = false;
    // (the full check of 5 Dec: a swim of the idle show starting right after a figure, a hang most of all, had the body still lying in the figure's shape
    // put through the play passes at once, which pinched it back-in to 0.65 of what the mesh takes for a tenth of a second, idle_motion's whole show; so the
    // chain is as it was until the wave has come back (`calm`, which the show keeps low through a swim's first seconds) to `fromShow`)
    const play = !this.led && !this.wasLed; // (the idle show's figures, figures.js, were polished against the chain as it was: led, it is as it was, tools/idle_motion.mjs)
    // (the column step, 5 Dec) and no joint moves further in a frame than the head does (or than its speed takes it) and BEND.jump, nor changes its
    // step from the frame before by more than the head's own step changed and BEND.jerk: where the limits above would have it hop from one shape to
    // another (a body taking the step at a column's foot hopped a bone's length a frame), it goes there over several frames. Held so, a bone is
    // put through the limits again, a little looser (`slack`), so a held joint never folds the body. Play only; not the frame a body is rebuilt
    if (!this._vel || this._vel.length !== N + 1) { this._vel = Array.from({ length: N + 1 }, () => new THREE.Vector3()); this._lastHead = null; }
    const calmJ = play && dt > 0.002 && this._poseN === N && this._lastHead ? Math.max(this._lastHead.distanceTo(this.pos), this.speed * dt) + BEND.jump : 0;
    const hsx = this._lastHead ? this.pos.x - this._lastHead.x : 0, hsy = this._lastHead ? this.pos.y - this._lastHead.y : 0, hsz = this._lastHead ? this.pos.z - this._lastHead.z : 0;
    const calmA = calmJ ? Math.hypot(hsx - this._vel[0].x, hsy - this._vel[0].y, hsz - this._vel[0].z) + BEND.jerk : 0;
    this._vel[0].set(hsx, hsy, hsz); (this._lastHead || (this._lastHead = new THREE.Vector3())).copy(this.pos); this._poseN = N;
    for (let k = 0; k < N; k++) {
      d.subVectors(targets[k + 1].p, at);
      // a trail squeezed shorter than the body (water pushing the tail on toward the head) puts the next target nearer than a bone's length: the bone
      // would reach past it and the next turn back, a zigzag. There the bone reaches along the trail as far as its own length instead
      if (play && (reach > this.cum[k + 1] || d.lengthSq() < (0.8 * this.seg[k]) ** 2)) { // (and every bone behind one that did so reaches on from where it got to)
        this._sample(this.cum[k + 1], ra); wv.subVectors(targets[k + 1].p, ra.p);
        // (as far as where it would have begun to reach on, so there is no jump; and no further along than BEND.reach bones' length: a trail curled up
        // tighter than that is not reached across, the bone goes to the farthest point of it it found)
        let sx = Math.max(this.cum[k + 1], reach), best = -1, bestS = sx; const stop = Math.min(end, sx + BEND.reach * this.seg[k]);
        for (; sx < stop; sx += DS / 4) { this._sample(sx, ra); d.subVectors(ra.p, at).add(wv); const l = d.lengthSq(); if (l > best) { best = l; bestS = sx; } if (l >= (0.8 * this.seg[k]) ** 2) break; }
        if (sx >= stop) { this._sample(bestS, ra); d.subVectors(ra.p, at).add(wv); sx = bestS; }
        reach = sx;
      }
      if (d.lengthSq() < 1e-10) d.copy(this.forward).negate();
      d.normalize();
      // up or down from the bone before no more than the tall ribbon takes (BEND.back): a step in the trail (a head lifted onto a stone) becomes a slope.
      // Read as the mesh feels it, in the plane of the body's height: a rise tipped by a turn sideways counts for more (over the cosine of the turn)
      // (the column step, 5 Dec: a body pressed up a column's side lies near upright, where the way a bone points seen from above is noise; its turn
      // sideways, read from that, flipped the limit between the whole of `tall` and a sixth of it from frame to frame, and the joints behind the
      // corner at the column's foot jumped 0.5 m. So the turn sideways counts only as far as both bones lie level (`flat`), and a bone pointing
      // nearly straight up or down is turned in the upright plane of the bone before it)
      const tall = Math.min(this._tall[k], this._tall[Math.max(0, k - 1)]), hw = Math.hypot(was.x, was.z);
      const e0 = Math.asin(clamp(was.y, -1, 1)); let most = tall;
      // the two limits, each a turn toward the bone before, taken in turn until both hold (a step down taken in a tight turn needs both)
      for (let round = 0; round < 2; round++) { // (the limits; then the joint held to what it may move in a frame, `calmJ`, and the limits again)
      for (let pass = 0; play && pass < 3; pass++) {
        const e1 = Math.asin(clamp(d.y, -1, 1)), hd2 = Math.hypot(d.x, d.z);
        most = Math.atan(Math.tan(round ? tall * BEND.slack : tall) * sideCos(was, d, hw, hd2));
        if (Math.abs(e1 - e0) > most + 1e-4) { const e = e0 + clamp(e1 - e0, -most, most); let hx = d.x, hz = d.z; // (its heading, seen from above; one barely there leans on the bone before's)
          if (hw > 1e-6) { const f = BEND.vert * Math.max(0, 1 - hd2 / BEND.vert); hx += (was.x / hw) * f; hz += (was.z / hw) * f; }
          const hl = Math.hypot(hx, hz); if (hl > 1e-9) d.set((hx / hl) * Math.cos(e), Math.sin(e), (hz / hl) * Math.cos(e)); }
        const c = d.dot(was);
        if (c >= cosMost - 1e-4) break;
        // turned too far: brought back onto the cone of BEND.most round the bone before
        _sd.copy(d).addScaledVector(was, -c);
        // (a trail folded straight back says nothing of which side to turn to: there the bone keeps to the side it was on last frame, or it flips)
        const l = _sd.length(); if (l < 0.25) { _x.copy(dirs[k]).addScaledVector(was, -dirs[k].dot(was)); if (_x.lengthSq() > 1e-8) _sd.addScaledVector(_x.normalize(), 0.25 - l); }
        if (_sd.lengthSq() < 1e-10) _sd.crossVectors(UP, was); if (_sd.lengthSq() < 1e-10) _sd.set(1, 0, 0);
        _sd.normalize(); d.copy(was).multiplyScalar(cosMost).addScaledVector(_sd, Math.sin(BEND.most));
      }
      if (round || !calmJ) break;
      const p = this.joints[k + 1], v = this._vel[k + 1]; let qx = at.x + d.x * this.seg[k] - p.x, qy = at.y + d.y * this.seg[k] - p.y, qz = at.z + d.z * this.seg[k] - p.z, held = false;
      { const ax = qx - v.x, ay = qy - v.y, az = qz - v.z, a = Math.hypot(ax, ay, az); if (a > calmA) { const f = calmA / a; qx = v.x + ax * f; qy = v.y + ay * f; qz = v.z + az * f; held = true; } }
      { const m = Math.hypot(qx, qy, qz); if (m > calmJ) { const f = calmJ / m; qx *= f; qy *= f; qz *= f; held = true; } }
      if (!held) break;
      d.set(p.x + qx - at.x, p.y + qy - at.y, p.z + qz - at.z); if (d.lengthSq() < 1e-10) d.copy(dirs[k]); d.normalize();
      }
      if (bent) { const r = fishRadius(this.cum[k + 1] / this.length); one[0].p.copy(at).addScaledVector(d, this.seg[k]); world.bend(one, () => r); d.subVectors(one[0].p, at); if (d.lengthSq() < 1e-10) d.copy(this.forward).negate(); d.normalize(); } // a joint that would land in something solid is turned out of it, and the bone aimed there
      bend[k] = Math.acos(clamp(d.dot(was), -1, 1)); rise[k] = Math.atan(Math.abs(Math.tan(Math.asin(clamp(d.y, -1, 1)) - e0)) / sideCos(was, d, hw, Math.hypot(d.x, d.z)));
      dirs[k].copy(d); was.copy(d);
      at.addScaledVector(d, this.seg[k]);
      this._vel[k + 1].subVectors(at, this.joints[k + 1]); this.joints[k + 1].copy(at);
    }
    bend[N] = 0; rise[N] = 0;
    // then each bone's frame: upright, leaning into the turn as the trail says, but no further than its bend lets the tall ribbon take; and no bone
    // rolled more than BEND.roll against its neighbour by that (only ever eased toward upright), or the waist between them narrows
    const rolls = this._roll;
    for (let k = 0; k < N; k++) {
      const turn = Math.max(bend[k], bend[k + 1]), left = Math.max(0, this._tall[k] - Math.max(rise[k], rise[k + 1])); // (what the rise has not used)
      let roll = (targets[k].roll + targets[k + 1].roll) / 2;
      // (a turn of `turn` leaning `roll` is a bend of atan(tan(turn) sin(roll)) across the height, as the mesh feels it)
      if (play && turn > 1e-3 && Math.atan(Math.tan(Math.min(turn, 1.5)) * Math.abs(Math.sin(roll))) > left) { const most = Math.asin(Math.min(1, Math.tan(left) / Math.tan(Math.min(turn, 1.5)))); roll = clamp(roll, -most, most); }
      rolls[k] = roll;
    }
    if (play) for (let pass = 0; pass < 2; pass++) for (let i = 1; i < N; i++) { // forward, then back
      const k = pass ? N - 1 - i : i, j = pass ? k + 1 : k - 1, r = clamp(rolls[k], rolls[j] - BEND.roll, rolls[j] + BEND.roll);
      if (Math.abs(r) < Math.abs(rolls[k])) rolls[k] = r;
    }
    // Each bone's side is carried on from the bone before it, turned no more than the bone turned (parallel transport: no twist about itself between
    // two bones), and drawn back toward upright by BEND.upright at each bone that is not steep; a level body is upright, as it always was, and a bone
    // pointing steeply up or down, which has no steady 'upright', is not twisted about by it
    const px = this._px || (this._px = new THREE.Vector3()), ux = this._ux || (this._ux = new THREE.Vector3());
    px.crossVectors(UP, this.forward); if (px.lengthSq() < 1e-8) px.set(1, 0, 0); px.normalize();
    for (let k = 0; k < N; k++) {
      const lw = (targets[k].w + targets[k + 1].w) / 2; if (lw > 0) lean.copy(targets[k].s).multiplyScalar(targets[k].w).addScaledVector(targets[k + 1].s, targets[k + 1].w); // (each side by its weight: a point that carries none says nothing, and two opposite sides added evenly came to nothing, and the bone flipped)
      nd.copy(dirs[k]).negate();
      if (!play) frame(nd, rolls[k], w, lw > 0 ? lean : null, lw);
      else if (!(lw > 0)) {
        const steep = clamp((Math.abs(nd.y) - BEND.steep[0]) / (BEND.steep[1] - BEND.steep[0]), 0, 1);
        ux.crossVectors(UP, nd); const up = ux.lengthSq();
        px.addScaledVector(nd, -px.dot(nd)); if (px.lengthSq() > 1e-10) px.normalize(); else px.copy(ux);
        if (up > 1e-8) ux.normalize(); else ux.copy(px);
        const pull = BEND.upright * (1 - steep * steep * (3 - 2 * steep)); // (carried, and drawn back toward upright a little at each bone that is not steep)
        if (up > 1e-8 && pull > 0) { ux.multiplyScalar(pull).addScaledVector(px, 1 - pull); if (ux.lengthSq() < 1e-8) ux.copy(px); ux.normalize(); } else ux.copy(px);
        px.copy(ux);
        frame(nd, rolls[k], w, ux, 1);
      } else { frame(nd, rolls[k], w, lean, lw); px.set(1, 0, 0).applyQuaternion(w); }
      this.spine[k].quaternion.copy(inv.copy(prev).invert()).multiply(w);
      if (k === 0) this._w0.copy(w);
      prev.copy(w);
    }

    // head leads into the turn and nods a little against the tail beat
    const e = this._e;
    this.head.quaternion.setFromEuler(e.set(0, this.headYaw + 0.035 * (0.4 + sn) * Math.sin(this.phase + 0.7), 0));
    this.jaw.quaternion.setFromEuler(e.set(this.gape + 0.025 * Math.sin(this.time * 1.7), 0, 0));
    for (const f of this.pectoral) {
      const open = 0.45 + 0.35 * Math.sin(this.time * 2.3 + (f.side > 0 ? 0 : 1.4)) + clamp(-this.yawRate * f.side * 0.3, -0.3, 0.5);
      f.bone.quaternion.setFromEuler(e.set(0, f.side * (0.12 - 0.5 * clamp(open, 0, 1.2)), 0));
    }

    // pelvic filaments: dragged through the water behind their attachment point
    if (!dt) return;
    const w0 = this._w0, w0inv = inv.copy(w0).invert();
    const tgt = new THREE.Vector3(), dir = new THREE.Vector3(), local = new THREE.Vector3();
    const q = new THREE.Quaternion(), qPrev = new THREE.Quaternion();
    for (const f of this.filaments) {
      f.joints[0].copy(f.rest[0]).applyQuaternion(w0).add(this.pos);
      f.kick = Math.max(0, f.kick - dt / 0.3); const reach = Math.sin(Math.PI * Math.min(1, f.kick * 1.4)); // an oar pulled (see pull): it reaches out and forward, and trails back
      for (let i = 1; i <= 4; i++) {
        const j = f.joints[i];
        tgt.copy(f.rest[i]).applyQuaternion(w0).add(this.pos);
        tgt.y += 0.05 * Math.sin(this.time * 1.3 + i * 0.9 + f.side);
        if (reach > 0) tgt.add(local.set(f.side * 0.6 * reach * (i / 4), -0.12 * reach * (i / 4), 0.45 * reach * (i / 4)).applyQuaternion(w0));
        j.lerp(tgt, 1 - Math.exp(-(1.1 + 0.25 * i) * (1 + 7 * reach) * dt));
        if (world) j.y = Math.max(j.y, world.height(j.x, j.z) + 0.08);
        dir.subVectors(j, f.joints[i - 1]);
        if (dir.lengthSq() < 1e-10) dir.copy(f.dirs[i - 1]).applyQuaternion(w0);
        j.copy(f.joints[i - 1]).addScaledVector(dir.normalize(), f.lens[i - 1]);
      }
      qPrev.identity();
      for (let i = 0; i < 4; i++) {
        local.subVectors(f.joints[i + 1], f.joints[i]).normalize().applyQuaternion(w0inv);
        q.setFromUnitVectors(f.dirs[i], local);
        f.bones[i].quaternion.copy(qPrev).invert().multiply(q);
        qPrev.copy(q);
      }
    }
  }

  // One of the two long fins under the chin, pulled like an oar: side -1 the fish's left, 1 its right, 0 both.
  pull(side) { for (const f of this.filaments) if (side === 0 || f.side === -side) f.kick = 1; }

  // How far round the point (cx, cz) the body goes, measured from the nose back along the body.
  // Fills { angle (radians swept), sign (which way), start (bearing of the nose), k (joints used), minD (closest approach) }.
  wrap(cx, cy, cz, far) {
    const J = this.joints, N = J.length - 1, S = this.snout, out = this._wrap;
    let prev = Math.atan2(S.x - cx, S.z - cz), cum = 0, minD = Math.hypot(S.x - cx, S.z - cz);
    out.angle = 0; out.sign = 1; out.start = prev; out.k = 0; out.minD = minD;
    for (let i = 0; i <= N; i++) {
      const p = J[i], d = Math.hypot(p.x - cx, p.z - cz);
      if (d > far || Math.abs(p.y - cy) > 1.8) break;
      const a = Math.atan2(p.x - cx, p.z - cz);
      cum += wrapPi(a - prev); prev = a;
      if (d < minD) minD = d;
      if (Math.abs(cum) > out.angle) { out.angle = Math.abs(cum); out.sign = cum < 0 ? -1 : 1; out.k = i; out.minD = minD; }
    }
    return out;
  }
}
