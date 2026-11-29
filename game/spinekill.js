// The Spine's kill (shells.js `spine`: worn, "A biter that bites you dies of it."; shed, "whatever reaches the bait dies."). The owner, 29 Nov: he
// liked the effect but wanted much more feedback, of its own, so that a player knows at once it was the Spine that did it. Before this the hunter
// simply vanished in the frame it bit (worn: two loose tail-shaped bits tumbled from where it was, under the bite's own crunch; at a bait: a food
// mote and the ram's drum hit). Now it dies a death nobody else in the game dies, in the shell's colour (#d83c5f):
//   it stiffens where it struck (its swim stops dead, a fine tremble), quills burst out through it from inside, it flashes the shell's colour with
//   a burst of light and a ring, convulses once (arches and twists, the quills jolting), then rolls belly-up and floats up, and goes.
// The sound (music.js `spine`, numbers in FEEL.spine.sound) is a crack and a choke of its own; the dive holds still for two frames (a bite holds
// three), the hands buzz twice (the crack, the convulsion), and the Spine's sign on the length gauge pulses once (lengthtrack.js `pulse`).
// Every number in FEEL.spine (feel.js). Drawing only: what died and what it is worth is decided where it was before (main.js `game.baited`,
// `game.bite`); foes.js `spineKill` takes the hunter out of the hunt and leaves its body here. Reduced motion: no tremble, no convulsion, no roll;
// the flash, the quills and the fade stay.
import * as THREE from 'three';
import { clamp, glowTexture } from './geo.js';
import { FEEL } from './feel.js';

const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const back = (t, s = 2.2) => { t = clamp(t, 0, 1) - 1; return 1 + t * t * ((s + 1) * t + s); }; // overshoots and settles: the quills punching out

// one quill: a four-sided spike along +y from its foot, dark at the root and pale at the point, flat-shaded as everything in the game
function quillGeometry(tone) {
  const c = new THREE.Color(tone), root = c.clone().multiplyScalar(0.45), tip = c.clone().lerp(new THREE.Color('#fff0f3'), 0.7);
  const r = 0.5, P = [[r, 0, 0], [0, 0, r], [-r, 0, 0], [0, 0, -r]], pos = [], col = [];
  for (let i = 0; i < 4; i++) { const a = P[i], b = P[(i + 1) % 4];
    pos.push(...a, ...b, 0, 1, 0); col.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
    pos.push(...b, ...a, 0, -0.15, 0); col.push(root.r, root.g, root.b, root.r, root.g, root.b, root.r, root.g, root.b); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals();
  return g;
}

// scene: where its bursts and quills are drawn. hooks: { at(kind, death) } told 'convulse' at the convulsion (main.js buzzes the hands then);
// calm(): reduced motion; floor(x, z): the bed's height; camera(): the camera the dive is drawn with
export function createSpineKill(scene, hooks = {}) {
  const S = FEEL.spine, tone = new THREE.Color(S.tone);
  let quillGeo = null, quillMat = null, glowMap = null, ringGeo = null;
  const made = () => { if (quillGeo) return;
    quillGeo = quillGeometry(S.tone); glowMap = glowTexture();
    quillMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: S.tone, emissiveIntensity: 0.55, side: THREE.DoubleSide });
    ringGeo = new THREE.RingGeometry(0.86, 1, 40); };
  const deaths = [];
  const q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'ZXY'), v = new THREE.Vector3();

  // h: the hunter as foes.js keeps it ({ mesh | group, actor, pos, vel }); how: 'worn' (it bit) or 'bait' (it reached the shed tail)
  function start(h, how = 'worn') {
    made();
    const obj = h.mesh || h.group, actor = h.actor;
    if (!obj) return null;
    obj.updateMatrixWorld(true); const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()); // the animal's length (m) as it is drawn (a component's length can be the real animal's, drawn bigger)
    const L = Math.max(S.quill.least, Number.isFinite(size.x) ? Math.min(Math.max(size.x, size.y, size.z), (actor?.spec?.length || 1) * 3) : actor?.spec?.length || 0.8);
    const group = new THREE.Group(); group.name = 'spinekill'; scene.add(group);
    const quills = [];
    for (let i = 0; i < S.quill.n; i++) { // feet spread along the body, pointing out all round it and a little back, each its own length
      const m = new THREE.Mesh(quillGeo, quillMat); m.castShadow = false; group.add(m);
      const along = (i / Math.max(1, S.quill.n - 1) - 0.5) * L * S.quill.spread, round = i * 2.39996 + Math.random() * 0.6, tilt = 0.35 + Math.random() * 0.5;
      const dir = new THREE.Vector3(Math.cos(round) * Math.sin(tilt + 0.9), Math.sin(round) * Math.sin(tilt + 0.9), -Math.cos(tilt + 0.9) * 0.6).normalize();
      const len = L * S.quill.long * (0.7 + 0.6 * Math.random()), wide = Math.max(S.quill.thin, L * S.quill.wide);
      m.userData = { foot: new THREE.Vector3(0, 0, along), dir, len, wide, rot: new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir), delay: Math.random() * S.time.burst * 0.5 };
      m.scale.set(0, 0, 0); quills.push(m); }
    const flash = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: S.tone, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false, transparent: true }));
    flash.renderOrder = 6; scene.add(flash);
    // under the white-hot burst, a bloom of the shell's own red laid over the water (not added: added light on pale water only turns white)
    const stain = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowMap, color: S.tone, depthWrite: false, depthTest: false, fog: false, transparent: true }));
    stain.renderOrder = 5; scene.add(stain);
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: S.tone, transparent: true, depthWrite: false, depthTest: false, fog: false, side: THREE.DoubleSide })); ring.renderOrder = 6; scene.add(ring);
    // its own materials (only those the creature owns, so a pack's others are not tinted): lit in the shell's colour
    const mats = (actor?.owned || []).filter((m) => m && m.emissive).map((m) => ({ m, e: m.emissive.clone(), k: m.emissiveIntensity }));
    if (h.mark) h.mark.visible = false; if (actor?.parts?.glare) actor.parts.glare.visible = false;
    obj.visible = true;
    const d = { h, how, obj, L, group, quills, flash, stain, ring, mats, t: 0, at: obj.position.clone(), q0: obj.quaternion.clone(), s0: obj.scale.clone(), drift: (h.vel ? h.vel.clone() : new THREE.Vector3()).multiplyScalar(0.25),
      side: Math.random() < 0.5 ? -1 : 1, convulsed: false, calm: !!hooks.calm?.() };
    deaths.push(d); return d;
  }

  function step(dt) {
    const T = S.time;
    for (let i = deaths.length - 1; i >= 0; i--) {
      const d = deaths[i]; d.t += dt; const t = d.t, calm = d.calm;
      // where it is: held where it struck, then drifting up belly-up as it rolls over (a dead fish floats; up is also where the adventure camera looks), never into the bed
      const sink = ease((t - T.roll) / (T.end - T.roll));
      d.drift.multiplyScalar(Math.exp(-3 * dt)); d.at.addScaledVector(d.drift, dt);
      v.copy(d.at); v.y -= S.sink * sink; if (hooks.floor) v.y = Math.max(v.y, hooks.floor(v.x, v.z) + 0.15 + d.L * 0.15);
      // how it is turned: the tremble while it is stiff, one convulsion (an arch and a twist), then belly-up
      let roll = 0, arch = 0, yaw = 0;
      if (!calm) {
        if (t < T.convulse) { const k = 1 - ease(t / T.convulse) * 0.4; roll += Math.sin(t * 95) * S.tremble * k; yaw += Math.sin(t * 77 + 1) * S.tremble * k; }
        const c = (t - T.convulse) / T.jerk; if (c > 0 && c < 1) { const s = Math.sin(Math.PI * c) * (c < 0.5 ? 1 : 0.6); arch += S.convulse * s; roll += 0.5 * S.convulse * s * d.side; }
        roll += Math.PI * d.side * ease((t - T.roll) / T.over);
      }
      e.set(arch, yaw, roll); q.setFromEuler(e); d.obj.quaternion.copy(d.q0).multiply(q);
      // stiff: drawn a touch longer and thinner, as if it had gone rigid; the convulsion squeezes it once
      const stiff = calm ? 0 : S.stiff * ease(t / 0.06), squeeze = !calm && t > T.convulse && t < T.convulse + T.jerk ? Math.sin(Math.PI * (t - T.convulse) / T.jerk) * 0.12 : 0;
      const gone = 1 - ease((t - T.fade) / (T.end - T.fade));
      d.obj.scale.set(d.s0.x * (1 - stiff * 0.5 + squeeze) * gone, d.s0.y * (1 - stiff * 0.5 + squeeze) * gone, d.s0.z * (1 + stiff - squeeze) * gone);
      d.obj.position.copy(v); d.obj.updateMatrixWorld(true);
      // the quills ride on it (its place and turn, not its size), punching out through it and jolting at the convulsion
      d.group.position.copy(v); d.group.quaternion.copy(d.obj.quaternion);
      const jolt = !calm && t > T.convulse && t < T.convulse + T.jerk ? 1 + 0.35 * Math.sin(Math.PI * (t - T.convulse) / T.jerk) : 1;
      for (const m of d.quills) { const u = m.userData, k = calm ? ease((t - u.delay) / T.burst) : back((t - u.delay) / T.burst), len = u.len * k * jolt * gone;
        m.position.copy(u.foot).addScaledVector(u.dir, -u.len * 0.25 * (1 - k)); m.quaternion.copy(u.rot); m.scale.set(u.wide * gone, Math.max(1e-4, len), u.wide * gone); }
      // the flash: its own light, the shell's colour, bright at once and gone in T.flash; the creature itself lit and dimming to a dark red
      const f = clamp(1 - t / T.flash, 0, 1), f2 = f * f;
      d.flash.position.copy(v); d.flash.visible = f > 0; d.flash.material.opacity = f2; d.flash.scale.setScalar((S.flash.size + d.L * 1.5) * (0.6 + 0.4 * f) * (t < 0.05 ? t / 0.05 : 1));
      d.stain.position.copy(v); d.stain.visible = f > 0; d.stain.material.opacity = 0.75 * f; d.stain.scale.setScalar((S.flash.size + d.L * 1.5) * 1.3);
      const r = clamp(t / T.ring, 0, 1); d.ring.visible = r < 1; d.ring.position.copy(v); d.ring.scale.setScalar(0.3 + (S.ring + d.L) * ease(r)); d.ring.material.opacity = 0.9 * (1 - r);
      const cam = hooks.camera?.(); if (d.ring.visible && cam) d.ring.quaternion.copy(cam.quaternion); // the ring faces the eye, from either camera
      const lit = Math.max(f2, S.flash.after * gone * (t > T.flash ? 1 : 0));
      for (const x of d.mats) { x.m.emissive.copy(x.e).lerp(tone, Math.min(1, lit * 2 + (t > 0.02 ? 0.4 : 0))); x.m.emissiveIntensity = x.k + (S.flash.glow - x.k) * lit; }
      if (!d.convulsed && t >= T.convulse) { d.convulsed = true; hooks.at?.('convulse', d); }
      if (t >= T.end) { finish(d); deaths.splice(i, 1); }
    }
  }
  function finish(d) {
    d.obj.visible = false; d.obj.scale.copy(d.s0); d.obj.quaternion.copy(d.q0);
    for (const x of d.mats) { x.m.emissive.copy(x.e); x.m.emissiveIntensity = x.k; }
    scene.remove(d.group, d.flash, d.stain, d.ring); d.flash.material.dispose(); d.stain.material.dispose(); d.ring.material.dispose();
  }
  // a new band, a new dive: whatever is still dying goes with the hunters it belonged to
  function clear() { for (const d of deaths) finish(d); deaths.length = 0; }
  return { start, step, clear, deaths };
}
