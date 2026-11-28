// The crater, painted far off. The run goes down an enormous crater in terraces, one band a terrace: the first band is the rim, each rift
// the way down to the next. A band wraps round, so the crater's wall and its drop cannot be places: they are a backdrop at infinity, fixed
// by compass direction, which the fish never reaches. The drop is the side the band's rift lies on from the start (the way down is toward
// the middle of the crater); the wall is behind. Overhead, the opening of the crater: wide and pale on the rim, a small dim disc far above
// in the deep. In the last band, which has no rift, the side of the palace stands for the middle.
//
// How it is drawn: one mesh of flat triangles with a colour at each corner, as everything in the game is, built when a band opens, turned
// to the band's drop and moved with the camera's position (never its turn), so it is at infinity: no lap, wrap or swim moves it.
// Its parts, nearest first: the terraces (ridge strips round the compass, the highest and palest farthest back, each with a lip that
// catches the light from the opening), the opening (a faceted disc of the band's water made brighter and a little toward its sky colour,
// with a soft ring of light round it), and the crater's upper walls round it (seen where neither is). Every colour is the band's water
// mixed toward rock or toward light, so the backdrop is the band's own water with shapes in it; near eye level everything dissolves into
// that water (the colour the fog takes the bed to, so the bed's far edge never meets it as a line), except toward the drop, where the
// crater's depth is a little darker than the water at eye level. It is opaque and drawn after everything else that is opaque, each part
// at its own distance, so only what shows is worked out; it fades to the fog's colour inside the rift's cloud. The sun's light (bands 1
// to 3) comes from the opening's side, so shadows fall toward the wall: the one thing of it the plate's camera shows from high up.
// Every number is in CRATER. Angles are in degrees: `a` round the compass from the drop (0) to the wall (180), `e` up from eye level.

import * as THREE from 'three';

export const CRATER = {
  shipped: false, // the "Crater backdrop" switch for a new player (kept in localStorage['oarfish.feel'].crater): off, on the owner's word of 28 Nov ('honestly I don't like it a lot'), kept for later
  radius: 200, // m: the dome round the camera (the camera sees to 260)
  steps: 72, // facets round the compass (one every 5 degrees)
  base: -3, // deg: how far under eye level the backdrop reaches: no further than where it is the water itself (haze), which is what the background is under it
  haze: [-3, 6], // deg: from eye level up: under the first, everything is the water; over the second, everything is its own colour
  wallArc: 1.6, // how the terraces rise from the drop side to the wall side: (1 - cos a) / 2 to this power (over 1: the wall's height holds round the back)
  sun: true, // the sun's light (bands 1 to 3) comes from the opening's side, so shadows fall toward the wall
  rock: { dark: 0.4, bed: 0 }, // rock's colour: the water darkened to this (its own hue), and this much of the way toward the band's bed colour
  lip: { deg: 1.6 }, // the lit edge of a shelf: how tall at the nearest terrace (the farther ones in proportion), shading from the sky-lit top down into the rock
  depth: [-2.5, 0.5], // deg: the drop's darkness (the crater's depth seen past the shelf's edge) comes in from the first to its full at the second, and is gone at the far rim
  light: { steps: 36, lips: false, halo: false }, // "Lighter picture": half the facets, no lips, no ring of light round the opening
  // per band, from the rim (band 1) to the bottom (band 5):
  //   open: the opening: `elev` its middle's height toward the drop, `size` its angular radius; its light is the band's water made brighter,
  //         `lift` times more at its middle, and `pale` of the way to the band's sky colour (both in its own hue, so the water keeps its colour);
  //         `edge` how much of that is left at its rim, `halo` the ring of light outside it (deg) and `glow` how much of the middle's light that ring starts at
  //   wall: the terraces' tops on the wall side, the highest (farthest) first to the lowest (nearest); `far` the same on the drop side
  //   ink: how far each terrace goes from water to rock, farthest first; `up`: the upper walls round the opening
  //   swell: how far a terrace's top rises and falls along the compass (buttresses and bays, deg), jag: how high it steps (deg), `notch`: how often it steps (0 never, 1 at every facet); between steps it runs level
  //   lit: how far a shelf's lip goes from its rock toward the sky colour; `drop`: how dark the depth past the shelf's edge is (0 none: the bottom)
  bands: [
    { open: { elev: 70, size: 150, lift: 0.8, pale: 0.06, edge: 0, halo: 0, glow: 0 }, wall: [13, 9.5, 6.5], far: [9.5, 7, 5], ink: [0.55, 0.72, 0.88], up: 0.3, jag: 1.2, swell: 1.6, notch: 0.2, lit: 0.5, drop: 0.3 },
    { open: { elev: 58, size: 72, lift: 1.0, pale: 0.12, edge: 0.35, halo: 10, glow: 0.3 }, wall: [18, 12, 7], far: [10, 7.5, 5], ink: [0.46, 0.62, 0.78], up: 0.3, jag: 1.5, swell: 2.5, notch: 0.2, lit: 0.36, drop: 0.3 },
    { open: { elev: 46, size: 34, lift: 1.3, pale: 0.18, edge: 0.4, halo: 9, glow: 0.3 }, wall: [24, 15, 8], far: [11, 8, 5.5], ink: [0.38, 0.53, 0.68], up: 0.32, jag: 1.8, swell: 3.5, notch: 0.2, lit: 0.26, drop: 0.28 },
    { open: { elev: 28, size: 13, lift: 1.6, pale: 0.24, edge: 0.45, halo: 7, glow: 0.3 }, wall: [30, 18, 9], far: [12, 8.5, 6], ink: [0.32, 0.46, 0.6], up: 0.34, jag: 2.1, swell: 4.5, notch: 0.2, lit: 0.2, drop: 0.25 },
    { open: { elev: 23, size: 6, lift: 1.7, pale: 0.26, edge: 0.5, halo: 6, glow: 0.3 }, wall: [36, 21, 10], far: [13, 9, 6], ink: [0.28, 0.42, 0.56], up: 0.36, jag: 2.4, swell: 5.5, notch: 0.2, lit: 0.16, drop: 0 },
  ],
};

const D = Math.PI / 180;
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
// a number from -1 to 1 for facet k of layer i, the same however many laps (k is taken round the compass)
const hash = (i, k, n) => { const s = Math.sin(((k % n) + n) % n * 127.1 + i * 311.7 + 17.3) * 43758.5453; return 2 * (s - Math.floor(s)) - 1; };

// Pure: what the backdrop is for band `index`, without three.js. The checks read it.
export function crater(index, light = false) {
  const B = CRATER.bands[Math.max(0, Math.min(CRATER.bands.length - 1, index))];
  return { ...B, steps: light ? CRATER.light.steps : CRATER.steps, lips: !light || CRATER.light.lips, halo: !light || CRATER.light.halo };
}

// the direction for a (round from the drop) and e (up), drop along +z in the mesh's own frame
function dir(a, e, out) { const c = Math.cos(e * D); out[0] = Math.sin(a * D) * c; out[1] = Math.sin(e * D); out[2] = Math.cos(a * D) * c; return out; }

export function createCrater(scene, { on = CRATER.shipped } = {}) {
  // Nothing of it is made until it is first wanted, so with the switch off from the start the scene holds exactly what it held before it
  // Opaque, and drawn after everything else that is opaque (renderOrder): what stands in front of it has already written its depth, so
  // the backdrop is only worked out where it shows. Its own pieces are at different distances (nearest terrace 180 m, the dome 199 m)
  // and write depth, so where they overlap only the nearest is worked out. Its one sum per pixel: the colour, faded toward the fog's
  // colour as the rift's cloud closes round (`uFade`, `uWater`, which is the fog's colour as it is this frame).
  const uniforms = { uWater: { value: new THREE.Color() }, uFade: { value: 1 } };
  let geo = null, mat = null, mesh = null;
  const OFF = { visible: false }; // what `mesh` is before it is made
  function make() { if (mesh) return;
  geo = new THREE.BufferGeometry();
  mat = new THREE.ShaderMaterial({ uniforms, depthWrite: true, depthTest: true, fog: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 tint; varying vec3 vTint; void main() { vTint = tint; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform vec3 uWater; uniform float uFade; varying vec3 vTint; void main() { gl_FragColor = vec4(mix(uWater, vTint, uFade), 1.0);\n#include <colorspace_fragment>\n}' });
  mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = 100; mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = true;
  mesh.name = 'crater';
  scene.add(mesh); }
  const state = { on: !!on, light: false, world: null, key: '', band: -1, yaw: 0, drop: [0, 1], fade: 1, tris: 0 };

  function build(F, index) {
    const B = crater(index, state.light), N = B.steps, step = 360 / N, L = B.wall.length;
    const W = new THREE.Color(F.water), S = new THREE.Color(F.sky), Bed = new THREE.Color(F.bed);
    const R = W.clone().multiplyScalar(CRATER.rock.dark).lerp(Bed.clone().multiplyScalar(CRATER.rock.dark), CRATER.rock.bed);
    const pos = [], col = [], v = [0, 0, 0];
    let r = CRATER.radius;
    const corner = (a, e, c) => { dir(a, e, v); pos.push(v[0] * r, v[1] * r, v[2] * r); col.push(c.r, c.g, c.b); };
    const tri = (p, q, s) => { for (const [a, e, c] of [p, q, s]) corner(a, e, c); };
    const quad = (p, q, s, t) => { tri(p, q, s); tri(p, s, t); }; // p q s t round the quad
    const haze = (e) => smooth(CRATER.haze[0], CRATER.haze[1], e);
    const mix = (k, to) => W.clone().lerp(to, k);
    // the water a thing dissolves into near eye level: the band's water, and toward the drop the crater's depth, darker, at eye level
    const dark = mix(B.drop, R.clone().multiplyScalar(0.6)), [d0, d1] = CRATER.depth, farTop = B.far[L - 1] + 1.5;
    const toward = (a) => Math.pow((1 + Math.cos(a * D)) / 2, 1.5);
    const waterAt = (a, e) => (B.drop > 0 ? W.clone().lerp(dark, toward(a) * smooth(d0, d1, e) * (1 - smooth(d1, farTop, e))) : W.clone());
    const hz = (c, e, a = 180) => waterAt(a, e).lerp(c, haze(e));
    const sky = (k) => W.clone().multiplyScalar(1 + B.open.lift * k).lerp(S, B.open.pale * k); // k: 1 the opening's middle, 0 the water
    // 1. the terraces, nearest first (each a little nearer than the one behind): a strip round the compass from under eye level to a faceted
    //    top, its lit lip under the top (nearer still, so it is drawn over its own terrace)
    //    Each strip starts a little under the top of the terrace in front of it (nothing of it shows lower down), so little is drawn twice.
    const tops = [];
    for (let i = L - 1; i >= 0; i--) {
      const tone = mix(B.ink[i], R), lipC = tone.clone().lerp(sky(1), B.lit), lipH = CRATER.lip.deg * (0.5 + 0.5 * (i + 1) / L);
      // the top's own line: level runs and now and then a step up or down (a walk round the compass, closed so it comes round to where it began)
      const walk = [0]; for (let k = 0; k < N; k++) walk.push(walk[k] + (Math.abs(hash(i + 7, k, N)) < B.notch ? hash(i, k, N) : 0.06 * hash(i + 3, k, N)));
      for (let k = 0; k <= N; k++) walk[k] -= (walk[N] * k) / N;
      const lo = Math.min(...walk), hi = Math.max(...walk), span = Math.max(1e-6, hi - lo);
      const tw = (x) => (2 / Math.PI) * Math.asin(Math.sin(x)); // a triangle wave: straight flanks, sharp tops, as a low-poly ridge
      const top = (k) => { const kk = ((k % N) + N) % N, a = kk * step, w = Math.pow((1 - Math.cos(a * D)) / 2, CRATER.wallArc), e = B.far[i] + (B.wall[i] - B.far[i]) * w;
        const sw = tw(a * D * (2 + i) + 1.7 * i + 0.5) * 0.6 + tw(a * D * (5 + 2 * i) + 4.1 * i) * 0.4; // whole numbers of waves round: it closes
        return Math.max(e * 0.5, e + B.jag * (2 * (walk[kk] - lo) / span - 1) * (0.5 + 0.5 * w) + B.swell * sw * (0.4 + 0.6 * w)); };
      const rows = [CRATER.base, d0, -1.5, d1, 1.5, 3, 4.5, CRATER.haze[1]], front = tops[i + 1];
      tops[i] = Array.from({ length: N + 1 }, (_, k) => top(k));
      for (let k = 0; k < N; k++) { const a0 = k * step, a1 = a0 + step, t0 = tops[i][k], t1 = tops[i][k + 1];
        const from = front ? Math.min(front[k], front[k + 1]) - 1.5 : -90; // hidden under the terrace in front of it below this
        if (front && Math.max(t0, t1) <= from + 1.5) continue;
        if (B.lips) { r = CRATER.radius - 21 - 4 * i; const l0 = t0 - lipH, l1 = t1 - lipH; quad([a0, l0, hz(tone, l0, a0)], [a1, l1, hz(tone, l1, a1)], [a1, t1, hz(lipC, t1, a1)], [a0, t0, hz(lipC, t0, a0)]); }
        r = CRATER.radius - 20 - 4 * i;
        const lim = Math.min(t0, t1), es = rows.filter((e) => e < lim - 0.3 && e > from);
        if (!es.length || es[0] > from) es.unshift(Math.min(Math.max(from, CRATER.base), lim - 0.3));
        for (let j = 0; j + 1 < es.length; j++) quad([a0, es[j], hz(tone, es[j], a0)], [a1, es[j], hz(tone, es[j], a1)], [a1, es[j + 1], hz(tone, es[j + 1], a1)], [a0, es[j + 1], hz(tone, es[j + 1], a0)]);
        const eb = es[es.length - 1]; quad([a0, eb, hz(tone, eb, a0)], [a1, eb, hz(tone, eb, a1)], [a1, t1, hz(tone, t1, a1)], [a0, t0, hz(tone, t0, a0)]); }
    }
    // 2. the opening: a faceted disc round its middle, toward the drop, `elev` up, brightest in the middle; its ring of light outside it
    { const m = sky(1); state.open = { size: B.open.size, elev: B.open.elev, light: +(0.2126 * m.r + 0.7152 * m.g + 0.0722 * m.b).toFixed(5) }; } // for the checks: how big and how bright the opening is
    const up = mix(B.up, R), O = B.open, hidden = Math.min(...tops[0]) - 1.5; // under this, the farthest terrace stands in front of everything
    { r = CRATER.radius - 4;
      const C = new THREE.Vector3(0, Math.sin(O.elev * D), Math.cos(O.elev * D));
      const U = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3().crossVectors(C, U).normalize(), K = O.size < 25 ? 24 : Math.max(24, Math.round(N / 3)); // a small opening is a faceted disc
      const at = (rad, phi) => { const d = C.clone().multiplyScalar(Math.cos(rad * D)).addScaledVector(U, Math.cos(phi) * Math.sin(rad * D)).addScaledVector(V, Math.sin(phi) * Math.sin(rad * D));
        return [Math.atan2(d.x, d.z) / D, Math.asin(Math.max(-1, Math.min(1, d.y))) / D]; };
      const ring = (rad) => Array.from({ length: K + 1 }, (_, i) => at(rad, (i / K) * Math.PI * 2));
      // rings every few degrees, so that near eye level (the rim's wide opening reaches it) the sky too dissolves into the water
      const size = Math.min(O.size, 179), M = Math.max(3, Math.ceil(size / 6)), tone = (f) => sky(1 + (O.edge - 1) * f * f);
      for (let j = 0; j < M; j++) { const f0 = j / M, f1 = (j + 1) / M, r0 = ring(f0 * size), r1 = ring(f1 * size), c0 = tone(f0), c1 = tone(f1);
        const p = (rr, i, c) => [...rr[i], hz(c, rr[i][1], rr[i][0])];
        for (let i = 0; i < K; i++) { if (Math.max(r0[i][1], r0[i + 1][1], r1[i][1], r1[i + 1][1]) < hidden) continue; if (j === 0) tri(p(r0, i, c0), p(r1, i, c1), p(r1, i + 1, c1)); else quad(p(r0, i, c0), p(r0, i + 1, c0), p(r1, i + 1, c1), p(r1, i, c1)); } }
      // the ring of light: three rings fading out (the light falls off as a curve, not a straight line, so its facets do not show)
      if (B.halo && O.halo > 0 && O.size < 170) { r = CRATER.radius - 3; const c0 = sky(O.glow), H = [0, 0.25, 0.55, 1];
        const p = (rr, i, c) => [...rr[i], hz(c, rr[i][1], rr[i][0])], toneAt = (f) => up.clone().lerp(c0, (1 - f) * (1 - f));
        for (let j = 0; j + 1 < H.length; j++) { const r0 = ring(Math.min(179, O.size + O.halo * H[j])), r1 = ring(Math.min(179, O.size + O.halo * H[j + 1])), q0 = toneAt(H[j]), q1 = toneAt(H[j + 1]);
          for (let i = 0; i < K; i++) quad(p(r0, i, q0), p(r0, i + 1, q0), p(r1, i + 1, q1), p(r1, i, q1)); } } }
    // 3. the upper walls: rock all round, farthest, seen only where neither the terraces nor the opening are (none on the rim, where the opening is all the sky)
    if (O.size < 150) { r = CRATER.radius - 1; const rows = [hidden, ...[CRATER.haze[1], 20, 40, 65, 89.5].filter((e) => e > hidden)];
      for (let k = 0; k < N; k++) { const a0 = k * step, a1 = a0 + step;
        for (let j = 0; j + 1 < rows.length; j++) { const e0 = rows[j], e1 = rows[j + 1];
          quad([a0, e0, hz(up, e0, a0)], [a1, e0, hz(up, e0, a1)], [a1, e1, hz(up, e1, a1)], [a0, e1, hz(up, e1, a0)]); } } }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('tint', new THREE.Float32BufferAttribute(col, 3));
    geo.computeBoundingSphere();
    state.tris = pos.length / 9;
  }

  // once a frame, after the camera is placed: `world` is the band (or the surface, index -1, where there is none), `murk` the rift's cloud
  // closing round (the backdrop fades with it), `vista` the last hall's view from far above, `water` the fog's colour this frame
  function update(camera, world, murk = 0, vista = 0, water = null) {
    const band = world && world.index >= 0 && world.floor && world.goal && world.spawn ? world.index : -1;
    if (!state.on || band < 0) { if (mesh) mesh.visible = false; state.world = world; if (band < 0) { state.band = -1; state.key = ''; } return; } // (the surface: nothing, and the sun as it was)
    make();
    const key = `${band}|${state.light}`;
    if (world !== state.world || key !== state.key) {
      state.world = world; state.key = key; state.band = band;
      const s = world.spawn, dx = world.wrap(world.goal.x - s.x), dz = world.wrap(world.goal.z - s.z), l = Math.hypot(dx, dz) || 1;
      state.drop = [dx / l, dz / l]; state.yaw = Math.atan2(dx, dz);
      build(world.floor, band); mesh.rotation.set(0, state.yaw, 0);
    }
    mesh.position.copy(camera.position);
    state.fade = Math.max(0, 1 - murk) * Math.max(0, 1 - vista);
    uniforms.uFade.value = state.fade; uniforms.uWater.value.set(water || world.floor.water);
    mesh.visible = state.fade > 0.003;
  }
  // the sun's place over the fish: from the opening's side (the drop), as high as it was; the game's own when the backdrop is off
  function sunOffset(base, out) {
    out.copy(base);
    if (!state.on || !CRATER.sun || state.band < 0) return out;
    const h = Math.hypot(base.x, base.z); out.x = state.drop[0] * h; out.z = state.drop[1] * h; return out;
  }
  function set(on) { state.on = !!on; if (!on && mesh) mesh.visible = false; state.key = ''; }
  function setLight(on) { state.light = !!on; state.key = ''; }
  function dispose() { if (!mesh) return; scene.remove(mesh); geo.dispose(); mat.dispose(); mesh = geo = mat = null; }
  return { update, sunOffset, set, setLight, dispose, state, get mesh() { return mesh || OFF; }, get on() { return state.on; } };
}
