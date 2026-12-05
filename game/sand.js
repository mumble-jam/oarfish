// The sand answers (the job "bed 2 to 4", bed24, 5 Dec; the owner, 4 Dec 22:56: 'ripples that catch the light, puffs of sand, trails in the sand').
// Three things, each behind its own Workbench switch (Measure and show, The sand), all on as shipped on a desktop:
//  - RIPPLES: shading only (no geometry): fine ridges combed across the band's current, bending round the dunes, in a few crisp tones (a lit crest, a
//    shaded lee, the sand between), in the bed's own material (world.js `tMat`), so they are there with the water light on or off. Masked per corner of
//    the bed (world.js `sandMask`): none on built ground, paving, the meadow's grass, near the rift. Band-limited: a ripple narrower than a few pixels
//    (fwidth) fades out before it can shimmer, and all of it fades with distance. Fragment only: no draw, no texture, no geometry.
//  - PUFFS: a few flat-shaded flakes of the bed's sand that bloom, drift and settle in 1 to 2 s, from one pool (one InstancedMesh, one draw, nothing made
//    a frame, a hard cap; half the count on a touch device; fewer and no drift under reduced motion), where something meets the sand hard: the fish dashing
//    or turning hard low over it, its belly touching down, a bite near the bed, the Keeper's feet, a jar broken, a dash into a boulder or fallen block.
//    Never over paving or stone (world.sandAt).
//  - TRAILS: where the belly or the tail drags along the sand, and where the Keeper's feet come down, a faint groove that fades over `fade` s, drawn into
//    ONE small off-screen texture (8-bit, `size` x `size`) laid over the bed as a tile that repeats `n` times across the band (so it wraps at the band's
//    edge as the band does), of which only the square round the fish is read; as the fish moves, the strip coming into that square is cleared first, so
//    nothing drawn behind it shows up ahead (no smear). Drawn into only when something touches the sand, faded in a pass every `every` s while any trail is
//    young, cleared on entering a band. The bed's material reads it as a slight darkening with a lighter rim, like the ripples' tones.
import * as THREE from 'three';

export const SAND = {
  keys: { ripples: 'oarfish.ripples', puffs: 'oarfish.puffs', trails: 'oarfish.trails' }, // localStorage (main.js's store, JSON true / false)
  on: { ripples: true, puffs: true, trails: true }, // as shipped (main.js reads the store over these; a touch device may lose the trails: `trail.phone`)
  ripple: {
    // per band (0 the sunlight zone .. 4 the palace): len, the ripple's wavelength (m); amp, how strong its tones are (0 none). Bright clean sand on the
    // 1st, combed sand on the 2nd (the currents' own ripples take over in their water), duller on the 3rd, a faint trace in the 4th's silt, almost none
    // in the 5th: the palace's ground is old silt over stone, and its hall is levelled, where they are masked out anyway
    bands: [{ len: 0.62, amp: 1 }, { len: 0.7, amp: 0.85 }, { len: 0.78, amp: 0.55 }, { len: 0.9, amp: 0.28 }, { len: 0.9, amp: 0.15 }],
    tones: [0.1, 0.085], // the lit crest's lift and the lee's shade, of the sand's own colour, at amp 1 (three tones: crest, lee and the sand between)
    crest: [0.56, 0.68, 0.95], // where in one ripple (0..1, up-current to down-current) the crest band starts, the lee starts, the lee ends
    bend: 1.6, // radians of phase per metre of the bed's height: the crests swing round the dunes along their contours
    blur: [0.16, 0.34], // fwidth of the phase (in ripples a pixel) over which they fade: gone where a ripple is under three pixels wide
    far: [16, 34], // m from the camera over which they fade out
    up: [0.8, 0.93], // only on the bed's faces turned up (a triangle's normal y): none on a steep lee or the rift's walls
    caustics: 0.35, // with the water light on, the ripples give up this much of their strength per unit of its caustics, so the two do not fight
    mask: { site: 0.85, skirt: 3, rift: [-14, -6], paving: 1.4, grass: [0.35, 0.55] }, // world.js sandMask: claimed ground (r times `site`, a skirt of `skirt` m), the rift, paving, grass
  },
  puff: {
    most: 96, // flakes alive at once (the pool's size); a touch device uses half
    per: [6, 14], // flakes in the smallest and the biggest puff
    size: [0.16, 0.42], // a flake's size (m) in the smallest and biggest
    life: [1.0, 1.9], // seconds a flake lives
    rise: [0.5, 1.3], // m/s up at the start
    out: [0.5, 1.6], // m/s outward at the start
    drag: 2.2, // how fast the water slows them
    sink: 0.35, // m/s down they settle at
    drift: 0.55, // how much of the band's current carries them (the 2nd band)
    calm: 0.5, // under reduced motion: this many of the flakes, no rise and no drift, in place
    sand: 0.35, // world.sandAt over which a puff may be raised (never over paving or stone)
    dash: { near: 1.25, turn: 2.6, gap: 0.35 }, // the fish dashing (or turning faster than `turn` rad/s) with its head within `near` m over the floor it keeps (bed + 0.7), at most every `gap` s
    touch: { alt: 0.78, fall: 0.9, gap: 0.6 }, // its head coming down to `alt` over the bed at more than `fall` m/s
    tones: ['#c8c9a6', '#d3d2ad', '#b9bd9b'], // the bed's own sand (world.js sandA, sandHi, sandB)
  },
  trail: {
    size: 256, // pixels a side of the off-screen texture (RGBA, 8 bits a channel: 256 kB)
    tile: 34, // m: the texture covers a square near this size; it repeats across the band a whole number of times (204 m: 6 tiles of 34; 144 m: 4 of 36)
    window: 0.42, // the square read round the fish: this part of a tile each side of it (the rest is where the strip ahead is cleared)
    touch: 0.92, // a joint lower than this over the bed is dragging (the head is kept at 0.7)
    gap: 0.18, // m a joint moves between two of its marks
    width: [0.22, 0.42], // m: the groove's half width for a short and a long fish
    deep: 0.9, // how dark a full mark is (0..1 of the groove's tone)
    tones: [0.3, 0.1], // the groove's shade and its rim's lift, at a full mark
    fade: 45, // s from a full mark to nothing
    every: 0.5, // s between two fade passes (only while something is fading)
    foot: 0.55, // m: the Keeper's footprint (times his scale)
    phone: { after: 6, ms: 24 }, // a touch device: after `after` s of play in a band, a frame time over `ms` turns the trails off for this page (not saved)
  },
};

// ------------------------------------------------------------------------------------------------ shared uniforms (every band's bed reads these)
export const SAND_U = {
  uRipOn: { value: 1 }, uRipCaus: { value: 0 },
  uTrailOn: { value: 0 }, uTrail: { value: null }, uTrailTile: { value: 34 }, uTrailC: { value: new THREE.Vector2() }, uTrailWin: { value: 10 },
};

// the bed's material, patched (world.js tMat.onBeforeCompile calls these): `band` is the band's own { uRipB, uRipW } uniforms
export const BED_VERTEX = { head: 'attribute float aSand;\nvarying float vSand;\nvarying float vSeaY;\nvarying float vSeaN;\n', body: '\n  vSand = aSand; vSeaY = transformed.y; vSeaN = normal.y;' };
export const BED_HEAD = `uniform float uRipOn;
uniform float uRipCaus;
uniform vec4 uRipB;
uniform vec4 uRipW;
uniform vec4 uRipT;
uniform float uTrailOn;
uniform sampler2D uTrail;
uniform float uTrailTile;
uniform vec2 uTrailC;
uniform float uTrailWin;
varying float vSand;
varying float vSeaY;
varying float vSeaN;
`;
// the ripples (in place of the old faint sine ripple while on) and the trails. uRipB: len, amp, wind x, wind z; uRipW: bend, blur0, blur1, far0;
// uRipT: crest lift, lee shade, far1, (unused)
export const BED_RIPPLES = `
    float rk = vSand * uRipB.y * smoothstep(${SAND.ripple.up[0].toFixed(3)}, ${SAND.ripple.up[1].toFixed(3)}, vSeaN) * (1.0 - ${SAND.ripple.caustics.toFixed(3)} * uRipCaus);
    if (uFlowOn > 0.5) rk *= 1.0 - smoothstep(0.15, 0.7, texture2D(uFlow, vSea / uFlowSize).b); // (in a current's water its own ripples are drawn)
    if (rk > 0.004) {
      vec2 wd = uRipB.zw, pr = vec2(-wd.y, wd.x);
      float ru = dot(vSea, wd), rv = dot(vSea, pr);
      float ph = (ru + 0.5 * sin(rv * 0.21 + ru * 0.043) + 0.28 * sin(rv * 0.57 + 1.7) + uRipW.x * vSeaY) / uRipB.x;
      float fw = fwidth(ph);
      float keep = (1.0 - smoothstep(uRipW.y, uRipW.z, fw)) * (1.0 - smoothstep(uRipW.w, uRipT.z, length(vViewPosition)));
      if (keep > 0.003) {
        float s = fract(ph), a = clamp(fw * 1.2, 0.004, 0.2);
        float crest = smoothstep(${SAND.ripple.crest[0].toFixed(3)} - a, ${SAND.ripple.crest[0].toFixed(3)} + a, s) - smoothstep(${SAND.ripple.crest[1].toFixed(3)} - a, ${SAND.ripple.crest[1].toFixed(3)} + a, s);
        float lee = smoothstep(${SAND.ripple.crest[1].toFixed(3)} - a, ${SAND.ripple.crest[1].toFixed(3)} + a, s) - smoothstep(${SAND.ripple.crest[2].toFixed(3)} - a, ${SAND.ripple.crest[2].toFixed(3)} + a, s);
        diffuseColor.rgb *= 1.0 + rk * keep * (uRipT.x * crest - uRipT.y * lee);
      }
    }`;
export const BED_TRAILS = `
    if (uTrailOn > 0.5) { vec2 td = vSea - uTrailC; float tm = max(abs(td.x), abs(td.y));
      if (tm < uTrailWin) { vec4 tr = texture2D(uTrail, vSea / uTrailTile); float te = 1.0 - smoothstep(uTrailWin * 0.8, uTrailWin, tm);
        diffuseColor.rgb *= 1.0 + te * (${SAND.trail.tones[1].toFixed(3)} * tr.g - ${SAND.trail.tones[0].toFixed(3)} * tr.r); } }`;
// a band's own ripple uniforms: its wavelength and strength, and the way its water runs (wx, wz: a unit vector, down-current)
export function bandRipples(index, wx, wz) {
  const R = SAND.ripple, b = R.bands[Math.min(index, R.bands.length - 1)];
  return { uRipB: { value: new THREE.Vector4(b.len, b.amp, wx, wz) }, uRipW: { value: new THREE.Vector4(R.bend, R.blur[0], R.blur[1], R.far[0]) }, uRipT: { value: new THREE.Vector4(R.tones[0], R.tones[1], R.far[1], 0) } };
}

// ------------------------------------------------------------------------------------------------ puffs
// scene: the dive's scene. Each flake: a flattened octahedron, flat-shaded, in one of the bed's tones. burst(x, y, z, k): a puff of size k (0..1)
// at a point on the bed. update(dt, { world, current(x, z) -> {x, z} | null }) every frame.
export function createPuffs(scene, { phone = false, calm = false } = {}) {
  const P = SAND.puff, most = Math.round(P.most * (phone ? 0.5 : 1));
  const geo = new THREE.OctahedronGeometry(1, 0); geo.scale(1, 0.45, 1); // eight faces: a flake, flat on the bed
  const mat = new THREE.MeshLambertMaterial({ flatShading: true, emissive: new THREE.Color('#8f8a6c') }); mat.userData.waterLightRim = 0; // (lit a little from within: sand stirred up catches the light all round, so a flake's shaded faces do not go dark)
  const mesh = new THREE.InstancedMesh(geo, mat, most); mesh.count = 0; mesh.frustumCulled = false; mesh.name = 'sand-puffs'; mesh.castShadow = false; mesh.receiveShadow = false;
  const tones = P.tones.map((c) => new THREE.Color(c)); for (let i = 0; i < most; i++) mesh.setColorAt(i, tones[i % tones.length]);
  scene.add(mesh);
  // the flakes: plain arrays, made once
  const px = new Float32Array(most), py = new Float32Array(most), pz = new Float32Array(most), vx = new Float32Array(most), vy = new Float32Array(most), vz = new Float32Array(most);
  const age = new Float32Array(most), life = new Float32Array(most), size = new Float32Array(most), spin = new Float32Array(most), floor = new Float32Array(most); let alive = 0, next = 0, seed = 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S = new THREE.Vector3(), T = new THREE.Vector3();
  const stats = { bursts: 0, flakes: 0, refused: 0, most: 0, last: null };
  function burst(x, y, z, k = 0.5, { world = null } = {}) {
    if (world?.sandAt && world.sandAt(x, z) < P.sand) { stats.refused++; return 0; } // none over paving or stone
    k = Math.min(1, Math.max(0, k)); let n = Math.round(P.per[0] + (P.per[1] - P.per[0]) * k); if (calm) n = Math.max(1, Math.round(n * P.calm)); if (phone) n = Math.max(2, Math.round(n * 0.5));
    const sz = P.size[0] + (P.size[1] - P.size[0]) * k;
    for (let m = 0; m < n; m++) { const i = next; next = (next + 1) % most; if (life[i] <= 0 || age[i] >= life[i]) alive++; // (a pool: the oldest is taken over when it is full)
      const a = rnd() * Math.PI * 2, out = calm ? 0 : (P.out[0] + (P.out[1] - P.out[0]) * k) * (0.5 + 0.5 * rnd()), r0 = 0.15 + 0.35 * k * rnd();
      px[i] = x + Math.cos(a) * r0; pz[i] = z + Math.sin(a) * r0; py[i] = y + 0.05; floor[i] = y;
      vx[i] = Math.cos(a) * out; vz[i] = Math.sin(a) * out; vy[i] = calm ? 0 : (P.rise[0] + (P.rise[1] - P.rise[0]) * k) * (0.6 + 0.4 * rnd());
      age[i] = 0; life[i] = P.life[0] + (P.life[1] - P.life[0]) * (0.4 * k + 0.6 * rnd()); size[i] = sz * (0.6 + 0.6 * rnd()); spin[i] = rnd() * 6.28; }
    alive = Math.min(alive, most); stats.bursts++; stats.flakes += n; stats.last = { x, y, z, k, n }; return n;
  }
  const C = { x: 0, z: 0 };
  function update(dt, { current = null } = {}) {
    let top = 0, n = 0;
    for (let i = 0; i < most; i++) {
      if (life[i] <= 0 || age[i] >= life[i]) continue;
      age[i] += dt; if (age[i] >= life[i]) { life[i] = 0; continue; }
      const f = Math.exp(-SAND.puff.drag * dt); vx[i] *= f; vz[i] *= f; vy[i] = vy[i] * f - SAND.puff.sink * (1 - f);
      let cx = 0, cz = 0; if (current && !calm) { const c = current(px[i], pz[i], C); if (c) { cx = c.x * SAND.puff.drift; cz = c.z * SAND.puff.drift; } }
      px[i] += (vx[i] + cx) * dt; pz[i] += (vz[i] + cz) * dt; py[i] = Math.max(floor[i] + 0.02, py[i] + vy[i] * dt);
      const t = age[i] / life[i], grow = Math.min(1, t / 0.18), s = size[i] * grow * (1 - t * t); // blooms quickly, then shrinks away as it settles
      E.set(0.3 * Math.sin(spin[i] + age[i]), spin[i] + age[i] * 0.8, 0.25); Q.setFromEuler(E); S.set(s, s, s); T.set(px[i], py[i], pz[i]); M.compose(T, Q, S);
      mesh.setMatrixAt(n, M); if (n !== i) mesh.setColorAt(n, tones[i % tones.length]); n++; top = Math.max(top, i + 1);
    }
    mesh.count = n; if (n) { mesh.instanceMatrix.needsUpdate = true; if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true; }
    alive = n; stats.most = Math.max(stats.most, n);
  }
  function clear() { life.fill(0); mesh.count = 0; alive = 0; }
  function dispose() { scene.remove(mesh); mesh.dispose(); geo.dispose(); mat.dispose(); }
  return { burst, update, clear, dispose, mesh, stats, get alive() { return alive; }, most, setCalm(v) { calm = !!v; } };
}

// ------------------------------------------------------------------------------------------------ trails
// renderer: the dive's. One render target; stamp(x, z, r, k) a groove of half width r and strength k (0..1) at a point of the bed; update(dt, focus)
// keeps the square round the fish (clearing the strip that comes into it) and fades; setBand(size) on entering a band (clears it).
export function createTrails(renderer) {
  const R = SAND.trail, N = R.size;
  let rt = null, S = R.tile, n = 6, T = 204, ox = null, oz = null, young = 0, fadeT = 0, pending = 0;
  const stats = { stamps: 0, draws: 0, fades: 0, clears: 0, cleared: 0 };
  const cam = new THREE.OrthographicCamera(0, 1, 1, 0, -1, 1), scene = new THREE.Scene();
  const most = 64, quad = new THREE.PlaneGeometry(1, 1);
  // a mark: the groove's depth in red (dark in the middle, soft to its edge), a rim in green just past it; drawn with max, so marks over marks do not add up
  const stampMat = new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'attribute float aK; varying vec2 vU; varying float vK; void main() { vU = uv * 2.0 - 1.0; vK = aK; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vU; varying float vK; void main() { float d = length(vU); float g = (1.0 - smoothstep(0.0, 0.62, d)) * vK; float rim = smoothstep(0.5, 0.72, d) * (1.0 - smoothstep(0.78, 1.0, d)) * vK; gl_FragColor = vec4(g, rim, 0.0, 1.0); }' });
  const kAttr = new THREE.InstancedBufferAttribute(new Float32Array(most), 1); quad.setAttribute('aK', kAttr);
  const marks = new THREE.InstancedMesh(quad, stampMat, most); marks.count = 0; marks.frustumCulled = false; scene.add(marks);
  // the fade: a whole-tile quad taken away from what is there (dst - src), a step at a time
  const fadeMat = new THREE.ShaderMaterial({ uniforms: { uStep: { value: 0 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendEquation: THREE.ReverseSubtractEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'uniform float uStep; void main() { gl_FragColor = vec4(uStep, uStep, 0.0, 0.0); }' }); // (a raw shader: no colour-space step in the way of so small a number)
  const fadeScene = new THREE.Scene(), fq = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), fadeMat); fq.position.set(0.5, 0.5, 0); fadeScene.add(fq);
  const M = new THREE.Matrix4(), save = { color: new THREE.Color(), alpha: 1 };
  function ensure() { if (rt) return rt; rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: false, stencilBuffer: false, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping });
    rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.name = 'sand-trails'; SAND_U.uTrail.value = rt.texture; wipe(); return rt; }
  function into(fn) { const was = renderer.getRenderTarget(), auto = renderer.autoClear; renderer.getClearColor(save.color); save.alpha = renderer.getClearAlpha();
    renderer.autoClear = false; renderer.setRenderTarget(rt); try { fn(); } finally { renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.setClearColor(save.color, save.alpha); } }
  function wipe() { if (!rt) return; into(() => { rt.scissorTest = false; renderer.setClearColor(0x000000, 0); renderer.clear(true, false, false); }); young = 0; marks.count = 0; pending = 0; stats.clears++; }
  // clear texel columns [a, b) (and rows, by `rows`) of the tile, wrapping
  function clearStrip(a, b, rows) { const len = b - a; if (len <= 0) return; if (len >= N) { wipe(); return; }
    const s = ((a % N) + N) % N, parts = s + len <= N ? [[s, len]] : [[s, N - s], [0, s + len - N]];
    into(() => { renderer.setClearColor(0x000000, 0); rt.scissorTest = true; for (const [p, l] of parts) { if (rows) rt.scissor.set(0, p, N, l); else rt.scissor.set(p, 0, l, N); renderer.setRenderTarget(rt); renderer.clear(true, false, false); stats.cleared += l; } rt.scissorTest = false; }); }
  function setBand(size) { T = size; n = Math.max(1, Math.round(T / R.tile)); S = T / n; SAND_U.uTrailTile.value = S; SAND_U.uTrailWin.value = S * R.window; ox = oz = null; if (rt) wipe(); }
  function stamp(x, z, r, k) {
    if (!rt) ensure(); if (marks.count >= most - 4) flush();
    const u = (((x / S) % 1) + 1) % 1, v = (((z / S) % 1) + 1) % 1, w = (2 * r) / S;
    for (const du of u < w ? [0, 1] : u > 1 - w ? [0, -1] : [0]) for (const dv of v < w ? [0, 1] : v > 1 - w ? [0, -1] : [0]) { // (near the tile's edge: drawn again across it, so a mark wraps)
      if (marks.count >= most) break; M.makeScale(w, w, 1).setPosition(u + du, v + dv, 0); marks.setMatrixAt(marks.count, M); kAttr.array[marks.count] = k; marks.count++; }
    young = R.fade; pending++; stats.stamps++;
  }
  function flush() { if (!marks.count || !rt) return; marks.instanceMatrix.needsUpdate = true; kAttr.needsUpdate = true; into(() => renderer.render(scene, cam)); marks.count = 0; pending = 0; stats.draws++; }
  // focus: where the fish is. Keeps the window's origin in texels; the strip it moves into is cleared before anything is read from it
  function update(dt, focus) {
    if (!rt) return; const px = N / S, wx = Math.floor((focus.x - S * 0.5) * px), wz = Math.floor((focus.z - S * 0.5) * px);
    if (ox === null || Math.abs(wx - ox) >= N || Math.abs(wz - oz) >= N) { if (ox !== null) wipe(); }
    else { if (wx > ox) clearStrip(ox + N, wx + N, false); else if (wx < ox) clearStrip(wx, ox, false); // (the columns now ahead were the far side's: cleared)
      if (wz > oz) clearStrip(oz + N, wz + N, true); else if (wz < oz) clearStrip(wz, oz, true); }
    ox = wx; oz = wz; SAND_U.uTrailC.value.set(focus.x, focus.z);
    flush();
    if (young > 0) { young -= dt; fadeT += dt; if (fadeT >= R.every) { const step = fadeT / R.fade; fadeT = 0; fadeMat.uniforms.uStep.value = step; into(() => renderer.render(fadeScene, cam)); stats.fades++; } }
  }
  function read() { // the texture's red and green, for the checks (a readback: slow, never in play)
    if (!rt) return null; const buf = new Uint8Array(N * N * 4); renderer.readRenderTargetPixels(rt, 0, 0, N, N, buf); return buf; }
  function dispose() { rt?.dispose(); rt = null; SAND_U.uTrail.value = null; quad.dispose(); marks.dispose(); stampMat.dispose(); fadeMat.dispose(); fq.geometry.dispose(); }
  return { stamp, update, setBand, clear: wipe, dispose, read, stats, get on() { return !!rt; }, get tile() { return S; }, get texels() { return N; }, get young() { return young; }, get origin() { return [ox, oz]; } };
}

// ------------------------------------------------------------------------------------------------ the Workbench's three switches
// store: main.js's (get(key, fallback), set(key, value), JSON). onChange(which, on)
export const readSand = (store) => { for (const k of ['ripples', 'puffs', 'trails']) { const v = store.get(SAND.keys[k], null); if (v === true || v === false) SAND.on[k] = v; } return SAND.on; };
export function sandButtons(doc, store, onChange, say) {
  const words = { ripples: 'Sand ripples', puffs: 'Sand puffs', trails: 'Sand trails' }, out = {};
  for (const k of ['ripples', 'puffs', 'trails']) {
    const b = doc.createElement('button'); b.type = 'button'; b.id = `dev-${k}`;
    const text = () => { b.textContent = `${words[k]}: ${SAND.on[k] ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(SAND.on[k])); };
    text(); b.addEventListener('click', () => { SAND.on[k] = !SAND.on[k]; store.set(SAND.keys[k], SAND.on[k]); text(); onChange?.(k, SAND.on[k]); say?.(`${words[k]} ${SAND.on[k] ? 'on' : 'off'}.`); });
    out[k] = { button: b, draw: text };
  }
  return out;
}
