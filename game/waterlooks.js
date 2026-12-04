// Other looks for the moving water, behind one Workbench switch (the owner, 29 Nov, of the currents trial on the 2nd band: he likes how the current
// feels and finds the streaks fine, 'maybe there will be more aesthetic options'). currentsfx.js lays the water out and draws today's streaks; this
// file draws the same water three other ways, and keeps which one is chosen. Nothing here touches the field, the forces or the layout (currents.js):
// only how the water is drawn. The pattern is the rings' (rings.js): several looks, one switch, remembered, changed live.
//   streaks   today's: short pale streaks streaming along the flow (currentsfx.js).
//   silk      SILK THREADS: long, thin, slightly waving threads of plankton carried by the water, each bent along the flow (traced back through the
//             flow map from its head, so a thread curves where the water curves), pale and soft. Strong water: longer, taut, more of them.
//             Weak water: shorter, waving more, slower. The way: each thread is heavier at its head and thins to nothing behind.
//   bubbles   BUBBLE CHAINS: strings of bubbles riding the flow: three faceted beads, the biggest at the head and each behind it smaller, on a string
//             of tiny bubbles that runs through them and on behind the last, thinning out (far off, a fine dotted line). Weak water: beads a
//             metre apart and fewer chains; strong water: beads half that apart, more chains, quicker (they ride the water). Each bead is a flat
//             octagon drawn in facets (a lit rim, a darker rim, a glint, a clear middle), so it is a low-poly bead and not a soft glow.
//   lines     ENGRAVER'S FLOW LINES: fine hatching in the band's ink, as the water is drawn on an old natural-history plate (the plate the game is
//             framed as, and the rings' engraver's line). Long strokes in pairs, side by side and one set back, following the field, drifting
//             slowly along it (a quarter of the water's speed); each stroke swells toward its head and comes to a point there, so a still says
//             which way. Strong water: longer, heavier, closer hatching. Ink on the plate, so it takes less of the fog than the others.
// Every look is one draw (one InstancedBufferGeometry, everything in its vertex shader: no work a frame but a few uniforms, nothing made a frame),
// with 1.45 times the streaks' triangles at most (`budget`; the instances are counted from it). Each thread, bead or stroke keeps a least width in
// pixels far off (`px`, `weight`; near the camera only a part of it, `near`, so close up a line is as fine as its own width), and they take a
// little less of the band's fog than the world does (`fog`): together that is what lets a weak current be read from 15 m. Switching fades one look out and the next in over `fade` seconds; every thread,
// bead and stroke fades in at the head of its run and out at its end, so nothing pops (the rule "nothing flashes").
// Colour and brightness come from a small palette (`WATERLOOK.tones`, by band; or `hooks.palette` to createCurrentsFx), so another band can retune
// them when it has currents. The choice is kept in localStorage['oarfish.water'].
import * as THREE from 'three';

export const WATERLOOK = {
  looks: ['streaks', 'silk', 'bubbles', 'lines'], // the first is the one a player gets until the owner picks
  names: { streaks: 'streaks', silk: 'silk threads', bubbles: 'bubble chains', lines: 'flow lines' },
  fade: 0.8, // seconds one look takes to fade out and the next in
  budget: 1.45, // a look's triangles at most this many times the streaks' (instances are counted from it)
  height: { low: 0.35, span: 8, top: 0.12 }, // where they are laid: from `low` over the bed up through `span` metres (thicker low), and `top` of them up to the ceiling
  fog: 0.65, // how much of the band's fog they take (the world's things take all of it): less, so a weak current reads from 15 m (the flow lines, ink on the plate as
            // the rings' engraver's line is, take less still: their own `fog`)
  silk: { seg: 3, share: [1, 1.1], edge: 0.2, rate: 0.9, length: [2.4, 3.8], width: [0.028, 0.034], px: [4.4, 5.0], wave: [0.22, 0.07], waveK: 7, waveW: [2.2, 3.4] },
  bubbles: { beads: 3, trail: 3, share: [0.9, 1.4], edge: 0.15, rate: 1, gap: [1.0, 0.5], r: [0.085, 0.115], px: [6.6, 7.4], rise: 0.35, wobble: 0.05, fine: { px: 5.6, world: 0.024, every: 0.11, a: 0.9 }, fog: 0.55 }, // trail: lengths of tiny bubbles running on behind the last bead; fine: the string of tiny bubbles through and behind the beads
  lines: { seg: 3, strokes: 2, share: [1, 1.1], fog: 0.4, near: 0.25, edge: 0.3, rate: 0.25, length: [3.4, 5.2], gap: [0.3, 0.2], weight: [3.6, 4.4], world: [0.007, 0.01] },
  // per band (0 the sunlight zone .. 4 the palace): only the 2nd band has currents; the others are the 2nd's until they are tuned
  // streak: today's streaks (currentsfx.js CURFX.colour for the 2nd band); silk; bubble, its dark rim, its glint; ink; a: how strongly each is drawn
  tones: {
    1: { streak: '#e4f6ff', silk: '#f4f8e6', bubble: '#e8fbff', rim: '#1f4a5a', glint: '#ffffff', ink: '#1c130b', a: { streak: 1, silk: 0.95, bubbles: 1, lines: 0.75 } },
  },
};
export const paletteFor = (band, over) => ({ ...(WATERLOOK.tones[band] || WATERLOOK.tones[1]), ...(over || {}), a: { ...(WATERLOOK.tones[band] || WATERLOOK.tones[1]).a, ...(over?.a || {}) } });

const KEY = 'oarfish.water';
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return WATERLOOK.looks.includes(v) ? v : WATERLOOK.looks[0]; } catch { return WATERLOOK.looks[0]; } };
// the choice, for the whole page (the Workbench switch sets it; every band's water reads it each frame)
// (small4) how strong the streaks are drawn, 0 to 1 (the owner, 4 Dec: 'streaks at about 50% opacity, with a handle'): `STREAKS.shipped` for a new
// visitor, the Workbench's dial "Current streaks" beside the Water look switch; kept in localStorage['oarfish.streaks']. The streaks only: the other
// three looks keep their own strength (each was tuned to read on its own, waterlooks_read.py)
export const STREAKS = { shipped: 0.5, key: 'oarfish.streaks' };
const readStreaks = () => { try { const v = JSON.parse(localStorage.getItem(STREAKS.key)); return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : STREAKS.shipped; } catch { return STREAKS.shipped; } };
export const waterLook = {
  look: read(),
  streaks: readStreaks(),
  setStreaks(v) { this.streaks = Math.min(1, Math.max(0, Number.isFinite(+v) ? +v : STREAKS.shipped)); try { localStorage.setItem(STREAKS.key, JSON.stringify(this.streaks)); } catch { /* storage is a convenience only */ } return this.streaks; },
  set(v) { if (!WATERLOOK.looks.includes(v)) return this.look; this.look = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is a convenience only */ } return v; },
  next() { return this.set(WATERLOOK.looks[(WATERLOOK.looks.indexOf(this.look) + 1) % WATERLOOK.looks.length]); },
  name() { return WATERLOOK.names[this.look]; },
};

// where each thread, chain or stroke runs: on the same legs as the streaks (a leg: a straight run of water), `n` of them in all, the weak and strong
// shares weighted, `edge` of them at the banks; per instance aA (start x, z, way x, z), aB (len, half, U, tier), aC (phase, across, height, seed)
function scatter(legs, n, share, edge, H, world, seedNo) {
  let seed = seedNo; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const weight = legs.map((l) => l.area * share[l.tier]), total = weight.reduce((a, b) => a + b, 0) || 1, A = [], B = [], C = [];
  legs.forEach((l, i) => {
    const k = Math.round((weight[i] / total) * n);
    for (let j = 0; j < k; j++) {
      const lat = rnd() < edge ? (rnd() < 0.5 ? -1 : 1) * (0.85 + 0.15 * rnd()) : rnd() * 2 - 1;
      const y = rnd() < H.top ? l.bed + H.low + rnd() * (world.ceiling - 0.6 - l.bed - H.low) : l.bed + H.low + Math.pow(rnd(), 1.4) * H.span;
      A.push(l.x0, l.z0, l.dx, l.dz); B.push(l.len, l.half, l.U, l.tier); C.push(rnd(), lat, Math.min(world.ceiling - 0.4, y), rnd());
    }
  });
  return { A, B, C, n: A.length / 4 };
}

const COMMON = /* glsl */ `
attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
uniform float uTime, uSize, uFar, uOn, uViewH, uRate, uNearK; uniform vec2 uCam; uniform sampler2D uFlow;
float S; // how far along its leg the head is (0..1)
vec3 flowAt(vec2 p) { vec4 f = texture2D(uFlow, p / uSize); return vec3(f.rg * 2.0 - 1.0, f.b); } // the flow map: the way (x, z) and how far in
vec2 wayAt(vec2 p, vec2 d) { vec3 f = flowAt(p); float l = length(f.xy); return l > 0.25 ? f.xy / l : d; }
vec2 headAt() {
  vec2 o = aA.xy, d = aA.zw; float len = aB.x, hw = aB.y, spd = aB.z, lat = aC.y, seed = aC.w;
  float core = 1.0 - 0.25 * lat * lat; // the banks run slower than the middle
  S = fract(aC.x + uTime * uRate * spd * core * (0.85 + 0.3 * seed) / len);
  vec2 p = o + d * (S * len) + vec2(-d.y, d.x) * lat * hw;
  vec2 rel = p - uCam; rel -= uSize * floor(rel / uSize + 0.5); return uCam + rel; // the copy of the band nearest the camera
}
float floorAt(vec4 mv) { return mix(uNearK, 1.0, smoothstep(6.0, 22.0, -mv.z)); } // the least width in pixels counts in full only far off: near, a line is as fine as its own width
float pxAt(vec4 mv) { return max(-mv.z, 0.05) * 2.0 / (projectionMatrix[1][1] * uViewH); } // metres one pixel is, here
float life() { return smoothstep(0.0, 0.3, S) * (1.0 - smoothstep(0.7, 1.0, S)); } // in at the head of its run and out at its end, never popping
float nearFar(vec3 c, vec2 p) { return smoothstep(1.2, 4.5, length(cameraPosition - c)) * (1.0 - smoothstep(uFar - 8.0, uFar, length(cameraPosition.xz - p))); }
`;

// ---- silk threads: a strip of SEG lengths, its corners at aK = (along 0 head .. 1 tail, side -1 | 1)
const SILK_VS = (W) => /* glsl */ `${COMMON}
attribute vec2 aK;
uniform vec2 uLen, uWid, uPx, uWave, uWaveW; uniform float uWaveK;
varying float vA, vAcross, vHalf;
#include <fog_pars_vertex>
void main() {
  vec2 p = headAt(), d = aA.zw; float tier = aB.w, seed = aC.w, u = aK.x;
  float L = mix(uLen.x, uLen.y, tier) * (0.75 + 0.5 * seed), h = L / ${W.seg.toFixed(1)};
  int k = int(u * ${W.seg.toFixed(1)} + 0.5);
  vec2 q = p, t = wayAt(p, d);
  for (int j = 0; j < ${W.seg}; j++) { if (j >= k) break; t = wayAt(q, t); q -= t * h; } // back up the water from the head: the thread bends where the water does
  vec3 f = flowAt(q); vec2 tq = wayAt(q, t), n = vec2(-tq.y, tq.x);
  float amp = mix(uWave.x, uWave.y, tier), ww = mix(uWaveW.x, uWaveW.y, tier);
  q += n * sin(seed * 40.0 + u * uWaveK - uTime * ww) * amp * u; // waving, more toward its loose end
  vec3 c = vec3(q.x, aC.z + 0.12 * sin(seed * 17.0 + u * 3.0 - uTime * 1.3) * u, q.y);
  vec4 mv = viewMatrix * vec4(c, 1.0); float px = pxAt(mv);
  float prof = mix(1.0, 0.35, u) * smoothstep(0.0, 0.06, u + 0.02);
  vHalf = max(mix(uWid.x, uWid.y, tier) * prof / px, mix(uPx.x, uPx.y, tier) * prof * floorAt(mv));
  vec3 side = normalize(cross(vec3(tq.x, 0.0, tq.y), normalize(cameraPosition - c)) + vec3(0.0, 1e-4, 0.0));
  vAcross = aK.y * (vHalf + 0.75);
  vec3 wp = c + side * vAcross * px;
  vA = uOn * nearFar(c, p) * life() * (1.0 - 0.75 * u) * smoothstep(0.03, 0.35, f.z);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = uOn < 0.001 || length(cameraPosition.xz - p) > uFar ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const STRIP_FS = /* glsl */ `
uniform vec3 uColor; uniform float uAlpha, uFogK; varying float vA, vAcross, vHalf;
#include <common>
#include <fog_pars_fragment>
void main() { float a = vA * uAlpha * clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0) * min(1.0, vHalf * 1.2); if (a < 0.004) discard; gl_FragColor = vec4(uColor, a);
  #ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, uFogK * smoothstep(fogNear, fogFar, vFogDepth)); // (the band's linear fog, taken at uFogK)
  #endif
}`;

// ---- bubble chains: BEADS quads, corners aK = (bead 0 head.., corner x, corner y), and a strip through them of tiny bubbles, aK = (-1 - bead, side, 0)
const BUBBLE_VS = (W) => /* glsl */ `${COMMON}
attribute vec3 aK;
uniform vec2 uGap, uR, uPx; uniform float uRise, uWobble, uFinePx, uFineW;
varying vec2 vUV; varying float vA, vKind, vAlong, vAcross, vHalf;
#include <fog_pars_vertex>
void main() {
  vec2 p = headAt(), d = aA.zw; float tier = aB.w, seed = aC.w, fine = aK.x < -0.5 ? 1.0 : 0.0, b = fine > 0.5 ? -aK.x - 1.0 : aK.x;
  float gap = mix(uGap.x, uGap.y, tier) * (0.85 + 0.3 * seed);
  vec2 q = p, t = wayAt(p, d);
  for (int j = 0; j < ${W.beads + W.trail - 1}; j++) { if (float(j) >= b) break; t = wayAt(q, t); q -= t * gap; }
  vec3 f = flowAt(q); vec2 n = vec2(-t.y, t.x);
  q += n * sin(uTime * 7.0 + seed * 31.0 + b * 1.7) * uWobble; // a bubble rides with a little zigzag
  vec3 c = vec3(q.x, aC.z + uRise * S + 0.04 * sin(uTime * 5.0 + b + seed * 9.0), q.y);
  vec4 mv = viewMatrix * vec4(c, 1.0); float px = pxAt(mv);
  vA = uOn * nearFar(c, p) * life() * smoothstep(0.03, 0.35, f.z) * (1.0 - fine * smoothstep(${(W.beads - 1).toFixed(1)}, ${(W.beads + W.trail - 0.5).toFixed(1)}, b)); vKind = fine; vAlong = b * gap; vUV = aK.yz; vAcross = 0.0; vHalf = 1.0; // (the trail thins out behind the last bead)
  vec4 mvPosition;
  if (fine > 0.5) { // the string of tiny bubbles from bead to bead
    vHalf = max(uFineW / px, uFinePx * 0.5 * floorAt(mv)); vAcross = aK.y * (vHalf + 0.75);
    vec3 side = normalize(cross(vec3(t.x, 0.0, t.y), normalize(cameraPosition - c)) + vec3(0.0, 1e-4, 0.0));
    mvPosition = viewMatrix * vec4(c + side * vAcross * px, 1.0);
  } else {
    float r = max(mix(uR.x, uR.y, tier) * (1.0 - 0.17 * b) * (0.8 + 0.4 * seed), mix(uPx.x, uPx.y, tier) * (1.0 - 0.12 * b) * px * floorAt(mv)); // the biggest at the head
    mv.xy += aK.yz * r; mvPosition = mv;
  }
  gl_Position = uOn < 0.001 || length(cameraPosition.xz - p) > uFar ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;
const BUBBLE_FS = (W) => /* glsl */ `
uniform vec3 uColor, uRim, uGlint; uniform float uAlpha, uFogK; varying vec2 vUV; varying float vA, vKind, vAlong, vAcross, vHalf;
#include <common>
#include <fog_pars_fragment>
void main() {
  vec3 col; float a;
  if (vKind > 0.5) { // tiny bubbles in a row, a dot every ${W.fine.every} m (too fine to see as dots: a faint even line, as the rings' stipple)
    float per = fwidth(vAlong) / ${W.fine.every.toFixed(3)}, s = abs(fract(vAlong / ${W.fine.every.toFixed(3)}) - 0.5);
    float dots = mix(1.0 - smoothstep(0.22, 0.3, s), 0.8, smoothstep(0.12, 0.3, per));
    col = uColor; a = ${W.fine.a.toFixed(2)} * dots * clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0);
  } else {
    vec2 q = vUV; // a flat octagon in facets: a lit rim on the side toward the light (up and left), a darker one away from it, a glint, the middle all but clear
    float r = max(max(abs(q.x), abs(q.y)), (abs(q.x) + abs(q.y)) * 0.7071) / 0.97;
    if (r > 1.0) discard;
    float sec = floor(atan(q.y, q.x) / 0.7854 + 0.5) * 0.7854; vec2 fn = vec2(cos(sec), sin(sec));
    float lit = dot(fn, normalize(vec2(-0.6, 0.8)));
    if (r > 0.7) { col = lit > 0.0 ? uColor : mix(uRim, uColor, 0.45 + 0.25 * (lit + 1.0)); a = 1.0; } // the rim, facet by facet
    else if (r > 0.26 && r < 0.5 && lit > 0.75) { col = uGlint; a = 1.0; } // the glint, one facet
    else { col = mix(uColor, uRim, 0.2); a = 0.42; } // the clear middle
  }
  a *= vA * uAlpha; if (a < 0.004) discard; gl_FragColor = vec4(col, a);
  #ifdef USE_FOG
  gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, uFogK * smoothstep(fogNear, fogFar, vFogDepth)); // (the band's linear fog, taken at uFogK)
  #endif
}`;

// ---- flow lines: STROKES parallel strokes of SEG lengths, corners aK = (along 0 head .. 1 tail, side -1 | 1, stroke 0..)
const LINES_VS = (W) => /* glsl */ `${COMMON}
attribute vec3 aK;
uniform vec2 uLen, uGap, uWeight, uWorld;
varying float vA, vAcross, vHalf;
#include <fog_pars_vertex>
void main() {
  vec2 p = headAt(), d = aA.zw; float tier = aB.w, seed = aC.w, u = aK.x, j = aK.z;
  float L = mix(uLen.x, uLen.y, tier) * (0.8 + 0.4 * seed) * (j == 0.0 ? 1.0 : 0.72); // the first stroke longest
  float lag = L * (j == 0.0 ? 0.0 : 0.3) * (0.6 + 0.8 * fract(seed * 7.13)); // and its fellow set back from it: hatching, not a ladder
  float off = (j - 0.5) * mix(uGap.x, uGap.y, tier), h = L / ${W.seg.toFixed(1)};
  int k = int(u * ${W.seg.toFixed(1)} + 0.5);
  vec2 t = wayAt(p, d), q = p - t * lag;
  for (int i = 0; i < ${W.seg}; i++) { if (i >= k) break; t = wayAt(q, t); q -= t * h; }
  vec3 f = flowAt(q); vec2 tq = wayAt(q, t);
  q += vec2(-tq.y, tq.x) * off; // parallel to its neighbours along the water
  vec3 c = vec3(q.x, aC.z, q.y);
  vec4 mv = viewMatrix * vec4(c, 1.0); float px = pxAt(mv);
  float prof = mix(0.4, 1.0, smoothstep(1.0, 0.35, u)) * mix(0.35, 1.0, smoothstep(0.0, 0.1, u)); // a burin's stroke: a hairline behind, swelling toward the head and pointed there
  vHalf = max(mix(uWorld.x, uWorld.y, tier) * prof / px, 0.5 * mix(uWeight.x, uWeight.y, tier) * prof * floorAt(mv));
  vec3 side = normalize(cross(vec3(tq.x, 0.0, tq.y), normalize(cameraPosition - c)) + vec3(0.0, 1e-4, 0.0));
  vAcross = aK.y * (vHalf + 0.75);
  vec3 wp = c + side * vAcross * px;
  vA = uOn * nearFar(c, p) * life() * smoothstep(0.03, 0.35, f.z);
  vec4 mvPosition = viewMatrix * vec4(wp, 1.0);
  gl_Position = uOn < 0.001 || length(cameraPosition.xz - p) > uFar ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * mvPosition;
  #include <fog_vertex>
}`;

function stripGeo(seg, strokes = 0) { // corners for strips (one, or `strokes` side by side in one instance)
  const K = [], idx = [], n = Math.max(1, strokes);
  for (let j = 0; j < n; j++) { const base = j * (seg + 1) * 2;
    for (let s = 0; s <= seg; s++) { for (const side of [-1, 1]) K.push(...(strokes ? [s / seg, side, j] : [s / seg, side])); if (s < seg) { const q = base + s * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } }
  const g = new THREE.InstancedBufferGeometry(), dim = strokes ? 3 : 2;
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((K.length / dim) * 3), 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, dim)); g.setIndex(idx);
  return { g, tris: idx.length / 3 };
}
function beadGeo(beads, trail) {
  const K = [], idx = [];
  const n = beads + trail;
  for (let b = 0; b < n; b++) { K.push(-1 - b, -1, 0, -1 - b, 1, 0); if (b < n - 1) { const q = b * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } } // the string first (drawn under the beads)
  for (let b = 0; b < beads; b++) { K.push(b, -1, -1, b, 1, -1, b, 1, 1, b, -1, 1); const q = n * 2 + b * 4; idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array((K.length / 3) * 3), 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 3)); g.setIndex(idx);
  return { g, tris: idx.length / 3 };
}

// one look, made the first time it is wanted. ctx: { legs, world, H (CURFX.height), far, size, tex (the flow map), streaks (how many), palette }
export function makeLook(name, ctx) {
  const W = WATERLOOK[name], P = ctx.palette;
  const { g, tris } = name === 'bubbles' ? beadGeo(W.beads, W.trail) : stripGeo(W.seg, name === 'lines' ? W.strokes : 0);
  const want = Math.floor((ctx.streaks * 2 * WATERLOOK.budget) / tris), s = scatter(ctx.legs, want, W.share, W.edge, WATERLOOK.height, ctx.world, { silk: 7919, bubbles: 104729, lines: 1299709 }[name]);
  const n = Math.min(want, s.n); // (rounding per leg can come out a few over: never past the budget)
  g.setAttribute('aA', new THREE.InstancedBufferAttribute(new Float32Array(s.A.slice(0, n * 4)), 4)); g.setAttribute('aB', new THREE.InstancedBufferAttribute(new Float32Array(s.B.slice(0, n * 4)), 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(new Float32Array(s.C.slice(0, n * 4)), 4));
  g.instanceCount = n;
  const v2 = (a) => ({ value: new THREE.Vector2(a[0], a[1]) }), col = (c) => ({ value: new THREE.Color(c) });
  const base = { uTime: { value: 0 }, uCam: { value: new THREE.Vector2() }, uSize: { value: ctx.size }, uFar: { value: ctx.far }, uOn: { value: 0 }, uViewH: { value: 800 }, uRate: { value: W.rate }, uFlow: { value: ctx.tex }, uFogK: { value: W.fog ?? WATERLOOK.fog }, uNearK: { value: W.near ?? 0.5 } };
  let own, vs, fs = STRIP_FS;
  if (name === 'silk') { own = { uLen: v2(W.length), uWid: v2(W.width), uPx: v2(W.px), uWave: v2(W.wave), uWaveW: v2(W.waveW), uWaveK: { value: W.waveK }, uColor: col(P.silk), uAlpha: { value: P.a.silk } }; vs = SILK_VS(W); }
  else if (name === 'bubbles') { own = { uGap: v2(W.gap), uR: v2(W.r), uPx: v2(W.px), uRise: { value: W.rise }, uWobble: { value: W.wobble }, uFinePx: { value: W.fine.px }, uFineW: { value: W.fine.world }, uColor: col(P.bubble), uRim: col(P.rim), uGlint: col(P.glint), uAlpha: { value: P.a.bubbles } }; vs = BUBBLE_VS(W); fs = BUBBLE_FS(W); }
  else { own = { uLen: v2(W.length), uGap: v2(W.gap), uWeight: v2(W.weight), uWorld: v2(W.world), uColor: col(P.ink), uAlpha: { value: P.a.lines } }; vs = LINES_VS(W); }
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, fog: true, side: THREE.DoubleSide, uniforms: THREE.UniformsUtils.merge([THREE.UniformsLib.fog, base, own]), vertexShader: vs, fragmentShader: fs });
  mat.uniforms.uFlow.value = ctx.tex; // (merge clones uniforms; the flow map is shared, not copied)
  const mesh = new THREE.Mesh(g, mat); mesh.frustumCulled = false; mesh.renderOrder = 3; mesh.name = `currents-${name}`; mesh.visible = false;
  const vh = new THREE.Vector2();
  mesh.onBeforeRender = (renderer) => { renderer.getDrawingBufferSize(vh); mat.uniforms.uViewH.value = vh.y; }; // (pixels for the lines' least width; nothing made a frame)
  return { mesh, mat, geo: g, tris: tris * n, per: tris, count: n, dispose() { g.dispose(); mat.dispose(); } };
}
