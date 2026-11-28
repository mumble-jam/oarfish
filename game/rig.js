// Procedural swimming for the oarfish rig.
// The head is steered; every spine bone then follows the trail the head left behind,
// with a travelling wave on top whose size and tempo depend on speed.
// The rig can be re-attached to a rebuilt model with a different number of spine bones.

import * as THREE from 'three';
import { lerp, clamp, damp } from './geo.js';
import { fishRadius, FISH } from './shapes.js';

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
    this.trail = []; this.lean.w = 0; this.calm = 1; this.led = false;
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
    if (this.pos.y > world.ceiling - 1.5) wantPitch = Math.min(wantPitch, (world.ceiling - 1.5 - this.pos.y) * 0.45);
    this.pitch = damp(this.pitch, wantPitch, 3.2, dt);
    const bank = input.bank ?? 0.5; // (the idle show's swims ask for less: figures.js FIG.bank)
    this.roll = damp(this.roll, clamp(-this.yawRate * 0.16, -bank, bank), 5, dt);

    this.forward.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch));
    this.pos.addScaledVector(this.forward, this.speed * dt);
    const x0 = this.pos.x, y0 = this.pos.y, z0 = this.pos.z, lift = Math.max(0.04, this.speed * dt);
    world.pushOut(this.pos, 0.42);
    // a flat top (a column's) lifts the head straight onto it at once, up to 0.25 + 0.42 m: spread that over frames, so the body, which follows the head's
    // path, does not lurch. Only that: a push with any sideways part, or a bigger one (the veil over a kept rift), is left as it is
    const up = this.pos.y - y0;
    if (up > lift && up < 0.7 && this.pos.x === x0 && this.pos.z === z0) this.pos.y = y0 + lift;
    const floor = world.height(this.pos.x, this.pos.z) + 0.7;
    if (this.pos.y < floor) this.pos.y = floor;
    if (this.pos.y > world.ceiling) this.pos.y = world.ceiling;
    this.snout.copy(this.pos).addScaledVector(this.forward, SNOUT);
    if (world.bend) { const one = this._tip || (this._tip = [{ p: new THREE.Vector3() }]); one[0].p.copy(this.snout); world.bend(one, () => FISH.head); // the snout, too: pushed out, it takes the head with it
      if (one[0].p.distanceToSquared(this.snout) > 1e-10) { this.pos.add(one[0].p).sub(this.snout); this.snout.copy(one[0].p); } }

    // lay down trail
    const tr = this.trail, step = _ax;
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
    this.phase += dt * Math.PI * 2 * lerp(0.38, 1.55, sn);
    this.headYaw = damp(this.headYaw, clamp(dYaw * 0.4, -0.4, 0.4), 6, dt);
    this.gape = damp(this.gape, (input.sprint && !input.winded && moving) || input.bite || dashing ? 0.3 : 0.04, dashing ? 20 : 5, dt);
    this._pose(dt, world);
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
    this.led = true;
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
    // aim each bone at the next target from where the chain actually is
    const prev = new THREE.Quaternion().copy(H), w = new THREE.Quaternion(), inv = new THREE.Quaternion();
    const at = new THREE.Vector3().copy(this.pos), d = new THREE.Vector3(), nd = new THREE.Vector3(), lean = new THREE.Vector3();
    this.joints[0].copy(at);
    const bent = world && world.bend, one = this._one || (this._one = [{ p: new THREE.Vector3() }]);
    for (let k = 0; k < N; k++) {
      d.subVectors(targets[k + 1].p, at);
      if (d.lengthSq() < 1e-10) d.copy(this.forward).negate();
      d.normalize();
      if (bent) { const r = fishRadius(this.cum[k + 1] / this.length); one[0].p.copy(at).addScaledVector(d, this.seg[k]); world.bend(one, () => r); d.subVectors(one[0].p, at); if (d.lengthSq() < 1e-10) d.copy(this.forward).negate(); d.normalize(); } // a joint that would land in something solid is turned out of it, and the bone aimed there
      const lw = (targets[k].w + targets[k + 1].w) / 2; if (lw > 0) lean.copy(targets[k].s).multiplyScalar(targets[k].w).addScaledVector(targets[k + 1].s, targets[k + 1].w); // (each side by its weight: a point that carries none says nothing, and two opposite sides added evenly came to nothing, and the bone flipped)
      frame(nd.copy(d).negate(), (targets[k].roll + targets[k + 1].roll) / 2, w, lw > 0 ? lean : null, lw);
      this.spine[k].quaternion.copy(inv.copy(prev).invert()).multiply(w);
      if (k === 0) this._w0.copy(w);
      at.addScaledVector(d, this.seg[k]);
      this.joints[k + 1].copy(at);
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
