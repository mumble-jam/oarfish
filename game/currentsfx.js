// What a current looks and sounds like, and what it does in the dive besides carrying the fish (main.js carries the fish: `curStep`).
// The layout and the water are currents.js's; this draws them and makes them heard (the trial on the 2nd band: see currents.js).
// Read without colour alone (the owner's test for the whole trial is whether a current, its way and its tier read from 20 to 30 m):
//   the water's look: today's streaks, or silk threads, bubble chains or engraver's flow lines (waterlooks.js; the Workbench's "Water look")
//   streaks: short pale streaks streaming along the flow, packed at the banks (the shear line), longer, faster and denser in strong water;
//            one InstancedBufferGeometry, everything in its vertex shader (no work a frame but four uniforms)
//   the bed:  ripples combed across the flow and scour lines along it, and a pale line at each bank (world.js's terrain shader, from FLOW)
//   plants:   bent along the flow and fluttering in it (kit.js's growing shader, from FLOW)
//   the body: carried joint by joint, so it streams out downstream of a head holding against the water (main.js)
//   sound:    a rush that swells as the fish nears a current, panned the way the water runs across the view; strong water deeper and louder
// Every number in CURFX.
import * as THREE from 'three';
import { FLOW } from './kit.js';
import { beamTexture, glowTexture } from './geo.js';
import { CURRENTS } from './currents.js';
import { WATERLOOK, waterLook, paletteFor, makeLook } from './waterlooks.js';
import { REACH } from './reach.js';

export const CURFX = {
  streaks: { weak: 1.0, strong: 1.4, edge: 0.24, most: 9000 }, // streaks per square metre of the current's plan (weak, strong); the share laid at the banks; the most in all
  length: [1.3, 2.1], width: [0.05, 0.06], alpha: [0.72, 0.85], // weak, strong
  colour: '#e4f6ff',
  height: { low: 0.35, span: 9, top: 0.15 }, // streaks from `low` over the bed up through `span` metres (thicker low, where the fish swims), and `top` of them up to the ceiling
  far: 46, // metres from the camera past which a streak is not drawn (the 2nd band's fog closes at about 36 m past the camera's distance)
  sound: { reach: 24, weak: { hz: 900, q: 0.7, gain: 0.16 }, strong: { hz: 340, q: 0.9, gain: 0.3 }, rumble: 0.22, pan: 0.75 },
  cache: { beam: [2.2, 24], beamAlpha: 0.32, glow: 3.2, discs: 14 },
};

// a leg: a straight run of water, { x0, z0, dx, dz, len, half, U, tier, bed }
function legsOf(plan, world) {
  const legs = [];
  const bedAlong = (x0, z0, dx, dz, len, half) => { let top = -1e9; for (let s = 0; s <= len; s += Math.max(1, len / 6)) for (const l of [-1, 0, 1]) top = Math.max(top, world.height(x0 + dx * s - dz * l * half, z0 + dz * s + dx * l * half)); return top; };
  for (const c of plan.list) {
    if (c.kind === 'spring') {
      const n = 30, len = c.r1 - c.r0 + 0.6;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, dx = Math.sin(a), dz = Math.cos(a), x0 = c.x + dx * (c.r0 - 0.3), z0 = c.z + dz * (c.r0 - 0.3), half = (Math.PI * (c.r0 + c.r1)) / n * 0.55;
        legs.push({ x0, z0, dx, dz, len, half, U: c.U, tier: 1, bed: bedAlong(x0, z0, dx, dz, len, half), area: len * half * 2 }); }
      continue;
    }
    for (let i = 0; i < c.pts.length - 1; i++) {
      const [ax, az] = c.pts[i], [bx, bz] = c.pts[i + 1], len = Math.hypot(bx - ax, bz - az); if (len < 0.3) continue;
      const dx = (bx - ax) / len, dz = (bz - az) / len, mid = c.cum[i] + len / 2, k = Math.min(1, mid / (c.headIn || 5)) * Math.min(1, (c.len - mid) / (c.mouthIn || 9) + 0.15);
      legs.push({ x0: ax, z0: az, dx, dz, len: len + 0.8, half: c.half, U: c.U * Math.max(0.25, k), tier: c.tier === 'strong' ? 1 : 0, bed: bedAlong(ax, az, dx, dz, len, c.half), area: len * c.half * 2 });
    }
  }
  return legs;
}

function streakMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide,
    uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, { uTime: { value: 0 }, uCam: { value: new THREE.Vector2() }, uSize: { value: 144 }, uFar: { value: CURFX.far }, uColor: { value: new THREE.Color(CURFX.colour) },
      uLen: { value: new THREE.Vector2(...CURFX.length) }, uWid: { value: new THREE.Vector2(...CURFX.width) }, uAlpha: { value: new THREE.Vector2(...CURFX.alpha) }, uOn: { value: 1 } }]),
    vertexShader: `
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
uniform float uTime, uSize, uFar, uOn; uniform vec2 uCam, uLen, uWid, uAlpha;
varying float vA;
#include <fog_pars_vertex>
void main() {
  vec2 o = aA.xy, d = aA.zw; float len = aB.x, hw = aB.y, spd = aB.z, tier = aB.w, lat = aC.y, seed = aC.w;
  float core = 1.0 - 0.25 * lat * lat;                       // the banks run slower than the middle
  float s = fract(aC.x + uTime * spd * core * (0.85 + 0.3 * seed) / len);
  vec2 n = vec2(-d.y, d.x);
  vec2 p = o + d * (s * len) + n * lat * hw;
  vec2 rel = p - uCam; rel -= uSize * floor(rel / uSize + 0.5); p = uCam + rel;   // the copy of the band nearest the camera
  float edge = step(0.86, abs(lat));
  float L = mix(uLen.x, uLen.y, tier) * (0.7 + 0.6 * seed) * (0.6 + 0.4 * clamp(spd / 5.0, 0.0, 1.6));
  vec3 c = vec3(p.x, aC.z, p.y), dir3 = vec3(d.x, 0.0, d.y);
  vec3 side = normalize(cross(dir3, normalize(cameraPosition - c)) + vec3(0.0, 1e-4, 0.0)) * mix(uWid.x, uWid.y, tier) * (1.0 + 0.6 * edge);
  vec3 wp = c - dir3 * position.x * L + side * position.y;
  float far = length(cameraPosition.xz - p), close = smoothstep(1.2, 4.5, length(cameraPosition - c)); // (thinned out right in front of the camera, where a streak would fill the view)
  vA = uOn * close * sin(3.14159 * s) * (1.0 - 0.85 * position.x) * mix(uAlpha.x, uAlpha.y, tier) * (1.0 + 0.45 * edge) * (1.0 - smoothstep(uFar - 8.0, uFar, far));
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = far > uFar || uOn < 0.001 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition; // (uOn: 1 shown, fading between looks under it)
  #include <fog_vertex>
}`,
    fragmentShader: `
uniform vec3 uColor; varying float vA;
#include <common>
#include <fog_pars_fragment>
void main() { gl_FragColor = vec4(uColor, vA);
  #include <fog_fragment>
}`,
  });
}

// hooks: { music (music.js), dropShell(x, z, type) | null, burst(x, y, z, n) | null, shellType() | null, palette (waterlooks.js tones, to retune a band) | null }
export function createCurrentsFx(scene, world, plan, hooks = {}) {
  const trash = [], keep = (o) => { trash.push(o); return o; }, group = new THREE.Group(); group.name = 'currents'; scene.add(group);
  const f = plan.field, size = world.size;
  // ---- the flow map: 1 m a texel, the water's way (r, g), how far in (b), its tier (a); read by the bed and the plants
  const N = Math.round(size), data = new Uint8Array(N * N * 4), o = {};
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const w = f.at(i + 0.5, j + 0.5, o), k = (j * N + i) * 4, s = w.speed || 1;
    data[k] = Math.round(((w.x / s) * 0.5 + 0.5) * 255); data[k + 1] = Math.round(((w.z / s) * 0.5 + 0.5) * 255); data[k + 2] = Math.round(Math.min(1, w.k) * 255); data[k + 3] = w.tier === 'strong' ? 255 : w.tier ? 128 : 0; }
  const tex = keep(new THREE.DataTexture(data, N, N, THREE.RGBAFormat)); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.magFilter = tex.minFilter = THREE.LinearFilter; tex.needsUpdate = true;
  FLOW.map.value = tex; FLOW.size.value = size; FLOW.on.value = 1;
  // ---- the streaks
  const legs = legsOf(plan, world), S = CURFX.streaks, H = CURFX.height;
  let want = legs.reduce((n, l) => n + l.area * (l.tier ? S.strong : S.weak), 0); const scale = Math.min(1, S.most / Math.max(1, want));
  const A = [], B = [], Cc = []; let seed = 1; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  for (const l of legs) {
    const n = Math.round(l.area * (l.tier ? S.strong : S.weak) * scale);
    for (let i = 0; i < n; i++) {
      const lat = rnd() < S.edge ? (rnd() < 0.5 ? -1 : 1) * (0.88 + 0.12 * rnd()) : rnd() * 2 - 1;
      const y = rnd() < H.top ? l.bed + H.low + rnd() * (world.ceiling - 0.6 - l.bed - H.low) : l.bed + H.low + Math.pow(rnd(), 1.4) * H.span;
      A.push(l.x0, l.z0, l.dx, l.dz); B.push(l.len, l.half, l.U, l.tier); Cc.push(rnd(), lat, Math.min(world.ceiling - 0.4, y), rnd());
    }
  }
  const geo = keep(new THREE.InstancedBufferGeometry());
  geo.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
  geo.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); geo.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(B), 4)); geo.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(Cc), 4));
  geo.instanceCount = A.length / 4;
  const pal = paletteFor(plan.band ?? 1, hooks.palette);
  const mat = keep(streakMaterial()); mat.uniforms.uSize.value = size; mat.uniforms.uColor.value.set(pal.streak); mat.uniforms.uAlpha.value.multiplyScalar(pal.a.streak);
  const streaks = new THREE.Mesh(geo, mat); streaks.frustumCulled = false; streaks.renderOrder = 3; group.add(streaks);
  // ---- the other looks (waterlooks.js), each made the first time it is chosen; `on`: how far each is faded in (0..1)
  const looks = { streaks: { mesh: streaks, mat, tris: geo.instanceCount * 2, per: 2, count: geo.instanceCount } }, fadeOf = { streaks: 0, silk: 0, bubbles: 0, lines: 0 };
  const lookCtx = { legs, world, H, far: CURFX.far, size, tex, streaks: geo.instanceCount, palette: pal };
  const lookOf = (name) => { if (!looks[name]) { const L = makeLook(name, lookCtx); trash.push(L); group.add(L.mesh); looks[name] = L; } return looks[name]; };
  let shownLook = waterLook.look; fadeOf[shownLook] = 1; lookOf(shownLook); // (the first frame shows the chosen look at once: a band is not faded in)
  // ---- the cache in the bonus spring's eye: a ring of pale stones, a beam of warm light over it that is seen from afar, a soft glow
  const cache = plan.spring ? { x: plan.spring.x, z: plan.spring.z, opened: false } : null;
  // (its stones, beam and glow hang on a group of their own that update() moves to the copy of the band the fish is in, as the world's single
  // things are moved: laid in the band's own copy, they were drawn a band away whenever the fish was in the next copy. qa10, 1 Dec)
  const springG = cache ? new THREE.Group() : null; if (springG) { springG.name = 'spring'; group.add(springG); if (cache) cache.group = springG; }
  if (cache) {
    const y = world.drawn(cache.x, cache.z), C = CURFX.cache, stone = keep(new THREE.MeshLambertMaterial({ color: '#d9d2bd', flatShading: true }));
    const rock = keep(new THREE.DodecahedronGeometry(0.5, 0));
    for (let i = 0; i < 9; i++) { const a = (i / 9) * Math.PI * 2, m = new THREE.Mesh(rock, stone); m.position.set(cache.x + Math.sin(a) * 1.9, y + 0.15, cache.z + Math.cos(a) * 1.9); m.scale.set(1, 0.55 + 0.35 * ((i * 7) % 3) / 2, 1); m.rotation.y = a * 3; springG.add(m); }
    const bm = keep(new THREE.MeshBasicMaterial({ map: keep(beamTexture()), color: '#ffe2a6', transparent: true, opacity: C.beamAlpha, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    const plane = keep(new THREE.PlaneGeometry(C.beam[0], C.beam[1]));
    for (const r of [0, Math.PI / 2]) { const b = new THREE.Mesh(plane, bm); b.position.set(cache.x, y + C.beam[1] / 2, cache.z); b.rotation.y = r; b.renderOrder = 4; springG.add(b); }
    const glow = new THREE.Sprite(keep(new THREE.SpriteMaterial({ map: keep(glowTexture()), color: '#ffd98a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })));
    glow.scale.setScalar(C.glow); glow.position.set(cache.x, y + 1.2, cache.z); springG.add(glow); cache.glow = glow; cache.y = y;
    if (hooks.dropShell && hooks.shellType) { cache.shell = hooks.shellType(); if (cache.shell) hooks.dropShell(cache.x, cache.z, cache.shell); }
    if (hooks.burst) hooks.burst(cache.x, y + 1.4, cache.z, C.discs);
  }
  // ---- the sound: a rush of filtered noise, panned with the water across the view; strong water adds a low rumble
  let snd = null;
  function sound() {
    const ctx = hooks.music?.context, out = hooks.music?.fxBus; if (!ctx || !out || snd) return snd;
    const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0); let b = 0;
    for (let i = 0; i < len; i++) { b = 0.97 * b + 0.03 * (Math.random() * 2 - 1); d[i] = b * 6 + (Math.random() * 2 - 1) * 0.25; } // brownish: a rush, not a hiss
    const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
    const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = CURFX.sound.weak.hz; bp.Q.value = CURFX.sound.weak.q;
    const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; const rum = ctx.createGain(); rum.gain.value = 0;
    const gain = ctx.createGain(); gain.gain.value = 0; const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : ctx.createGain();
    src.connect(bp); bp.connect(gain); src.connect(lp); lp.connect(rum); rum.connect(gain); gain.connect(pan); pan.connect(out); src.start();
    return (snd = { ctx, src, bp, gain, rum, pan, level: 0 });
  }
  const probe = { x: 0, z: 0, k: 0, tier: null, c: null };
  // what is near: the loudest water within reach of the head, and which way it runs (sampled on two rings round the head)
  function near(hx, hz) {
    let best = 0, tier = null, wx = 0, wz = 0, R = CURFX.sound.reach;
    for (const r of [0, 6, 12, 18]) for (let a = 0; a < (r ? 8 : 1); a++) { const t = (a / 8) * Math.PI * 2, w = f.at(hx + Math.sin(t) * r, hz + Math.cos(t) * r, probe);
      if (!w.k) continue; const v = w.k * (1 - r / R) * (w.tier === 'strong' ? 1 : 0.75); if (v > best) { best = v; tier = w.tier; wx = w.x; wz = w.z; } }
    return { level: best, tier, wx, wz };
  }
  const right = new THREE.Vector3();
  let time = 0, lastNear = { level: 0, tier: null, wx: 0, wz: 0 };
  function update(dt, { camera, head, on = true, muted = false }) {
    time += dt; shownLook = waterLook.look; lookOf(shownLook);
    for (let i = 0; i < WATERLOOK.looks.length; i++) { const name = WATERLOOK.looks[i]; // the chosen look fades in, the others out (nothing pops: "nothing flashes")
      const L = looks[name]; if (!L) continue; fadeOf[name] = Math.max(0, Math.min(1, fadeOf[name] + (name === shownLook ? 1 : -1) * dt / WATERLOOK.fade));
      const k = on ? fadeOf[name] * (name === 'streaks' ? waterLook.streaks : 1) : 0, U = L.mat.uniforms; /* (the streaks at the Workbench's "Current streaks", half as shipped) */ U.uOn.value = k; U.uFar.value = CURFX.far * REACH.k; U.uTime.value = time; U.uCam.value.set(camera.position.x, camera.position.z); L.mesh.visible = k > 0.001; }
    lastNear = near(head.x, head.z);
    const s = on && !muted ? sound() : snd;
    if (s) { const T = s.ctx.currentTime, strong = lastNear.tier === 'strong', P = strong ? CURFX.sound.strong : CURFX.sound.weak, v = on ? lastNear.level * P.gain : 0;
      s.gain.gain.setTargetAtTime(v, T, 0.25); s.bp.frequency.setTargetAtTime(P.hz, T, 0.4); s.bp.Q.setTargetAtTime(P.q, T, 0.4); s.rum.gain.setTargetAtTime(strong ? CURFX.sound.rumble : 0.04, T, 0.4);
      if (s.pan.pan) { const sp = Math.hypot(lastNear.wx, lastNear.wz) || 1; right.set(1, 0, 0).applyQuaternion(camera.quaternion); right.y = 0; right.normalize(); // the way the water runs across the view: right or left
        s.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, ((lastNear.wx * right.x + lastNear.wz * right.z) / sp) * CURFX.sound.pan)), T, 0.3); } }
    if (springG) { const size = world.size; springG.position.set(size * Math.round((head.x - cache.x) / size), 0, size * Math.round((head.z - cache.z) / size)); } // the copy the fish is in
    if (cache?.glow) { cache.glow.material.opacity = 0.45 + 0.2 * Math.sin(time * 2.1); }
  }
  function dispose() {
    if (FLOW.map.value === tex) { FLOW.on.value = 0; FLOW.map.value = null; }
    if (snd) { try { snd.gain.gain.setTargetAtTime(0, snd.ctx.currentTime, 0.1); snd.src.stop(snd.ctx.currentTime + 0.5); } catch {} snd = null; }
    scene.remove(group); for (const t of trash) t.dispose?.();
  }
  return { update, dispose, group, streaks, tex, cache, looks, fade: fadeOf, get look() { return shownLook; }, get near() { return lastNear; }, get sound() { return snd; }, count: geo.instanceCount, legs: legs.length };
}
