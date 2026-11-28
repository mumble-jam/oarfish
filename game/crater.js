// The crater, painted far off. The run goes down an enormous crater in terraces, one band a terrace: the first band is the rim, each rift
// the way down to the next. A band wraps round, so the crater's wall and its drop cannot be places: they are a backdrop at infinity, fixed
// by compass direction, which the fish never reaches. The drop is the side the band's rift lies on from the start (the way down is toward
// the middle of the crater); the wall is behind. Overhead, the opening of the crater: wide and pale on the rim, a small dim disc far above
// in the deep. In the last band, which has no rift, the side of the palace stands for the middle.
//
// How it is drawn: one mesh of flat triangles with a colour and an alpha at each corner, as everything in the game is, built when a band
// opens and drawn behind everything (200 m out, inside the camera's reach, following the camera's position and never its turn).
// Back to front: the crater's upper walls (a dome of rock, seen only where the opening is not), the opening (a faceted disc of the band's
// sky colour, brightest in its middle, with a soft ring of light round it), and the terraces (ridge strips round the compass, highest and
// palest at the back, each with a pale lip where its shelf catches the light). Every colour is the band's water colour mixed a little
// toward the band's sky or toward rock, so the backdrop is the band's own water with shapes in it; near eye level everything dissolves
// into that water, which is the colour the fog takes the bed to, so the bed's far edge never meets it as a line.
// Every number is in CRATER. Angles are in degrees: `a` round the compass from the drop (0) to the wall (180), `e` up from eye level.

import * as THREE from 'three';

export const CRATER = {
  shipped: true, // the "Crater backdrop" switch for a new player (kept in localStorage['oarfish.feel'].crater)
  radius: 200, // m: the dome round the camera (the camera sees to 260)
  steps: 72, // facets round the compass (one every 5 degrees)
  base: -14, // deg: how far under eye level the backdrop reaches (the bed covers it there)
  haze: [-3, 6], // deg: rock dissolves into the water from the first to nothing at the second... read the other way: fully there above the second
  wallArc: 1.6, // how the terraces rise from the drop side to the wall side: (1 - cos a) / 2 to this power (over 1: the wall's height holds round the back)
  sun: true, // the sun's light (bands 1 to 3) comes from the opening's side, so shadows fall toward the wall
  rock: { dark: 0.4, bed: 0 }, // rock's colour: the water darkened to this (its own hue), and this much of the way toward the band's bed colour
  lip: { deg: 1.6 }, // the lit edge of a shelf: how tall at the nearest terrace (the farther ones in proportion), shading from the sky-lit top down into the rock
  depth: [-4.5, 0], // deg: the drop's darkness (the crater's depth seen past the shelf's edge) comes in from the first to its full at the second, and is gone at the far rim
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
    { open: { elev: 58, size: 72, lift: 1.0, pale: 0.12, edge: 0.35, halo: 10, glow: 0.3 }, wall: [18, 12, 7], far: [10, 7.5, 5], ink: [0.26, 0.4, 0.55], up: 0.3, jag: 1.5, swell: 2.5, notch: 0.2, lit: 0.26, drop: 0.3 },
    { open: { elev: 46, size: 34, lift: 1.3, pale: 0.18, edge: 0.4, halo: 9, glow: 0.3 }, wall: [24, 15, 8], far: [11, 8, 5.5], ink: [0.26, 0.42, 0.58], up: 0.32, jag: 1.8, swell: 3.5, notch: 0.2, lit: 0.2, drop: 0.28 },
    { open: { elev: 28, size: 13, lift: 1.6, pale: 0.24, edge: 0.45, halo: 7, glow: 0.3 }, wall: [30, 18, 9], far: [12, 8.5, 6], ink: [0.28, 0.44, 0.6], up: 0.34, jag: 2.1, swell: 4.5, notch: 0.2, lit: 0.15, drop: 0.25 },
    { open: { elev: 23, size: 6, lift: 1.7, pale: 0.26, edge: 0.5, halo: 6, glow: 0.3 }, wall: [36, 21, 10], far: [13, 9, 6], ink: [0.3, 0.46, 0.62], up: 0.36, jag: 2.4, swell: 5.5, notch: 0.2, lit: 0.1, drop: 0 },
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

export function createCrater(scene) {
  const geo = new THREE.BufferGeometry();
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 1, depthWrite: false, depthTest: true, fog: false, side: THREE.DoubleSide, forceSinglePass: true }); // one pass, in the order built (a part-clear two-sided material is otherwise drawn back faces first)
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -100; mesh.frustumCulled = false; mesh.visible = false; mesh.matrixAutoUpdate = true;
  mesh.name = 'crater';
  scene.add(mesh);
  const state = { on: CRATER.shipped, light: false, world: null, key: '', band: -1, yaw: 0, drop: [0, 1], fade: 1, tris: 0 };

  function build(F, index) {
    const B = crater(index, state.light), N = B.steps, step = 360 / N;
    const W = new THREE.Color(F.water), S = new THREE.Color(F.sky), Bed = new THREE.Color(F.bed);
    const R = W.clone().multiplyScalar(CRATER.rock.dark).lerp(Bed.clone().multiplyScalar(CRATER.rock.dark), CRATER.rock.bed);
    const pos = [], col = [], v = [0, 0, 0], r = CRATER.radius;
    const corner = (a, e, c, alpha) => { dir(a, e, v); pos.push(v[0] * r, v[1] * r, v[2] * r); col.push(c.r, c.g, c.b, alpha); };
    const tri = (p, q, s) => { for (const [a, e, c, al] of [p, q, s]) corner(a, e, c, al); };
    const quad = (p, q, s, t) => { tri(p, q, s); tri(p, s, t); }; // p q s t round the quad
    const haze = (e) => smooth(CRATER.haze[0], CRATER.haze[1], e), hz = (c, e) => W.clone().lerp(c, haze(e)); // near eye level, everything is the water
    const mix = (k, to) => W.clone().lerp(to, k);
    // 1. the upper walls: rock all round, above the terraces, under the opening
    { const up = mix(B.up, R), rows = [CRATER.base, 0, 8, 20, 40, 65, 89.5];
      for (let k = 0; k < N; k++) { const a0 = k * step, a1 = a0 + step;
        for (let j = 0; j + 1 < rows.length; j++) { const e0 = rows[j], e1 = rows[j + 1];
          quad([a0, e0, hz(up, e0), 1], [a1, e0, hz(up, e0), 1], [a1, e1, hz(up, e1), 1], [a0, e1, hz(up, e1), 1]); } } }
    // 2. the opening: a faceted disc round its middle, toward the drop, `elev` up; its ring of light outside it, then the disc over that
    { const O = B.open, C = new THREE.Vector3(0, Math.sin(O.elev * D), Math.cos(O.elev * D));
      const U = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3().crossVectors(C, U).normalize(), K = O.size < 25 ? 18 : Math.max(18, Math.round(N / 3)); // a small opening is a faceted disc
      const at = (rad, phi) => { const d = C.clone().multiplyScalar(Math.cos(rad * D)).addScaledVector(U, Math.cos(phi) * Math.sin(rad * D)).addScaledVector(V, Math.sin(phi) * Math.sin(rad * D));
        return [Math.atan2(d.x, d.z) / D, Math.asin(Math.max(-1, Math.min(1, d.y))) / D]; };
      const ring = (rad) => Array.from({ length: K + 1 }, (_, i) => at(rad, (i / K) * Math.PI * 2));
      const skyAt = (k) => W.clone().multiplyScalar(1 + O.lift * k).lerp(S, O.pale * k); // k: 1 the middle's light, 0 the water
      if (B.halo && O.halo > 0 && O.size < 170) { const inner = ring(O.size), outer = ring(Math.min(179, O.size + O.halo)), c0 = skyAt(O.glow);
        for (let i = 0; i < K; i++) quad([...inner[i], hz(c0, inner[i][1]), 1], [...inner[i + 1], hz(c0, inner[i + 1][1]), 1], [...outer[i + 1], W, 0], [...outer[i], W, 0]); }
      // rings every few degrees, so that near eye level (the rim's wide opening reaches it) the sky too dissolves into the water
      const size = Math.min(O.size, 179), M = Math.max(3, Math.ceil(size / 6)), tone = (f) => skyAt(1 + (O.edge - 1) * f * f);
      for (let j = 0; j < M; j++) { const f0 = j / M, f1 = (j + 1) / M, r0 = ring(f0 * size), r1 = ring(f1 * size), c0 = tone(f0), c1 = tone(f1);
        const p = (rr, i, c) => [...rr[i], hz(c, rr[i][1]), 1];
        for (let i = 0; i < K; i++) { if (j === 0) tri(p(r0, i, c0), p(r1, i, c1), p(r1, i + 1, c1)); else quad(p(r0, i, c0), p(r0, i + 1, c0), p(r1, i + 1, c1), p(r1, i, c1)); } } }
    // 3. the terraces, farthest first: a strip round the compass from under eye level to a faceted top, and a lit lip under the top
    const L = B.wall.length;
    for (let i = 0; i < L; i++) {
      const tone = mix(B.ink[i], R), lipC = tone.clone().lerp(W.clone().multiplyScalar(1 + B.open.lift).lerp(S, B.open.pale), B.lit), lipH = CRATER.lip.deg * (0.5 + 0.5 * (i + 1) / L);
      // the top's own line: level runs and now and then a step up or down (a walk round the compass, closed so it comes round to where it began)
      const walk = [0]; for (let k = 0; k < N; k++) walk.push(walk[k] + (Math.abs(hash(i + 7, k, N)) < B.notch ? hash(i, k, N) : 0.06 * hash(i + 3, k, N)));
      for (let k = 0; k <= N; k++) walk[k] -= (walk[N] * k) / N;
      const lo = Math.min(...walk), hi = Math.max(...walk), span = Math.max(1e-6, hi - lo);
      const top = (k) => { const kk = ((k % N) + N) % N, a = kk * step, w = Math.pow((1 - Math.cos(a * D)) / 2, CRATER.wallArc), e = B.far[i] + (B.wall[i] - B.far[i]) * w;
        const tw = (x) => (2 / Math.PI) * Math.asin(Math.sin(x)); // a triangle wave: straight flanks, sharp tops, as a low-poly ridge
        const sw = tw(a * D * (2 + i) + 1.7 * i + 0.5) * 0.6 + tw(a * D * (5 + 2 * i) + 4.1 * i) * 0.4; // whole numbers of waves round: it closes
        return Math.max(e * 0.5, e + B.jag * (2 * (walk[kk] - lo) / span - 1) * (0.5 + 0.5 * w) + B.swell * sw * (0.4 + 0.6 * w)); };
      for (let k = 0; k < N; k++) { const a0 = k * step, a1 = a0 + step, t0 = top(k), t1 = top(k + 1), m0 = Math.min(t0, CRATER.haze[1]) - 2, m1 = Math.min(t1, CRATER.haze[1]) - 2;
        quad([a0, CRATER.base, W, 1], [a1, CRATER.base, W, 1], [a1, m1, hz(tone, m1), 1], [a0, m0, hz(tone, m0), 1]);
        quad([a0, m0, hz(tone, m0), 1], [a1, m1, hz(tone, m1), 1], [a1, t1, hz(tone, t1), 1], [a0, t0, hz(tone, t0), 1]);
        if (B.lips) { const l0 = t0 - lipH, l1 = t1 - lipH; quad([a0, l0, hz(tone, l0), 1], [a1, l1, hz(tone, l1), 1], [a1, t1, hz(lipC, t1), 1], [a0, t0, hz(lipC, t0), 1]); } }
    }
    // 4. the drop: past the shelf's edge, toward the rift's side, the crater's depth is darker than the water, in a band at eye level
    //    under the far rim; none on the wall side, none in the last band (the bottom)
    if (B.drop > 0) { const dark = mix(B.drop, R.clone().multiplyScalar(0.6)), [d0, d1] = CRATER.depth;
      for (let k = 0; k < N; k++) { const a0 = k * step, a1 = a0 + step, f = (a) => Math.pow((1 + Math.cos(a * D)) / 2, 1.5), top0 = B.far[L - 1] + 1.5, top1 = top0;
        quad([a0, d0, dark, 0], [a1, d0, dark, 0], [a1, d1, dark, f(a1)], [a0, d1, dark, f(a0)]);
        quad([a0, d1, dark, f(a0)], [a1, d1, dark, f(a1)], [a1, top1, dark, 0], [a0, top0, dark, 0]); } }
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    geo.computeBoundingSphere();
    state.tris = pos.length / 9;
  }

  // once a frame, after the camera is placed: `world` is the band (or the surface, index -1, where there is none), `murk` the rift's cloud
  // closing round (the backdrop fades with it), `vista` the last hall's view from far above
  function update(camera, world, murk = 0, vista = 0) {
    const band = world && world.index >= 0 && world.floor && world.goal && world.spawn ? world.index : -1;
    if (!state.on || band < 0) { mesh.visible = false; state.world = world; return; }
    const key = `${band}|${state.light}`;
    if (world !== state.world || key !== state.key) {
      state.world = world; state.key = key; state.band = band;
      const s = world.spawn, dx = world.wrap(world.goal.x - s.x), dz = world.wrap(world.goal.z - s.z), l = Math.hypot(dx, dz) || 1;
      state.drop = [dx / l, dz / l]; state.yaw = Math.atan2(dx, dz);
      build(world.floor, band); mesh.rotation.set(0, state.yaw, 0);
    }
    mesh.position.copy(camera.position);
    state.fade = Math.max(0, 1 - murk) * Math.max(0, 1 - vista);
    mat.opacity = state.fade; mesh.visible = state.fade > 0.003;
  }
  // the sun's place over the fish: from the opening's side (the drop), as high as it was; the game's own when the backdrop is off
  function sunOffset(base, out) {
    out.copy(base);
    if (!state.on || !CRATER.sun || state.band < 0) return out;
    const h = Math.hypot(base.x, base.z); out.x = state.drop[0] * h; out.z = state.drop[1] * h; return out;
  }
  function set(on) { state.on = !!on; if (!on) mesh.visible = false; state.key = ''; }
  function setLight(on) { state.light = !!on; state.key = ''; }
  function dispose() { scene.remove(mesh); geo.dispose(); mat.dispose(); }
  return { update, sunOffset, set, setLight, dispose, mesh, state, get on() { return state.on; } };
}
