// The rings round what the fish can loop, in three looks (the owner, 29 Nov: 'overall i would want to address this circles. i think they could be
// much more artistic things than just white/red stroke'; he asked to try two looks, with a switch in the Workbench, and to pick after playing).
// Every ring of the family is still made, shown, hidden, coloured and sized by its owner exactly as before (world.js: every swarm, the fry's homes,
// the bloom's fry, the nursery's pens, a twin's halves; boss.js: the Sum's head while it can be ringed). This file only READS those lines each
// frame and, when another look is chosen, draws that look in their place and keeps the owner's lines out of the picture by their layers (never by
// `.visible` or `.material`, which the checks read). With `today` it does nothing at all: the picture is the one there was.
//   today     the plain stroked circle: pale when the body is long enough to go round, coral when it is too short; a bright arc fills as it goes round.
//   engraver  THE ENGRAVER'S LINE. The game is framed as a 19th-century natural-history plate, so the ring is drawn as an annotation on that plate: a
//             fine stippled line of uneven weight with small ticks (a longer one every quarter), lying on the water at the ring's height, in the
//             plate's ink with a paper-toned edge (dark ink in the two bright bands, pale ink in the three dark ones). Long enough: a whole, calm,
//             ticked circle. Too short: the line breaks into a few short red dashes with gaps and no ticks, as if it would not reach round. Closing:
//             the arc swum is inked in solid and heavier behind the fish, with a lozenge at its head (hollow and red for a body too short). Closed:
//             the ticks close up into hatching, a second fine rule is printed outside it and a small printed star at the place the loop began, then
//             it fades.
//   motes     A RING OF DRIFTING MOTES. Part of the water, not a drawing on it: plankton or tiny bubbles circling the swarm slowly at the ring's
//             radius, a soft band. Long enough: an even band going round. Too short: they will not hold the circle: they gather into loose clumps,
//             drift outward and turn coral, so the ring is ragged and gappy. Closing: the motes behind the fish gather onto the line and brighten,
//             brightest just behind the head, as if swept into its wake. Closed: they rush inward onto the swarm and are gone.
// Each look is ONE draw call for every ring there is (an instanced strip, or instanced motes; where each ring is goes in as uniforms), against
// today's three for each ring and three more for its arc (the line, and the two copies main.js's RINGS draws beside it). Reduced motion: nothing
// orbits or drifts, the closing flourish does not grow or rush, it only fades.
// The choice is kept in localStorage['oarfish.rings'] and changes every ring at once; with nothing stored, RINGLOOK.default (the motes since 1 Dec).
export const RINGLOOK = {
  looks: ['today', 'engraver', 'motes'], // the Workbench switch's order
  default: 'motes', // what a player gets with no choice stored (the owner, 1 Dec 22:45: 'set up rings: drifting motes as default'; it was 'today')
  names: { today: 'as today', engraver: 'engraver’s line', motes: 'drifting motes' },
  max: 24, // rings drawn at once (a band has up to ten swarms and their twins; the rest wait)
  fade: 0.6, out: 0.3, // seconds to come in from nothing when shown (as RINGS.fade), and to go when the owner hides it without a catch
  closed: { engraver: 1.2, motes: 0.8, calm: 0.5 }, // how long the flourish of a closed loop lasts (calm: under reduced motion, a plain fade)
  closes: 0.5, // a ring hidden after its arc had reached this far, with its swarm taken (or the Sum's head let go), was closed
  engraver: {
    seg: 128, half: 11, // the strip: segments round, and half its width in pixels (room for the ticks and the outer rule)
    line: 0.8, wobble: 0.5, // the line's half-weight in pixels, and how much it swells and thins round the circle (ink)
    ticks: 24, tick: 3.4, major: 6, // ticks round the circle, their length in pixels, the quarter ticks' length
    dashes: 7, dash: 0.4, // too short: so many dashes round, each this share of its place
    stipple: 0.09, // metres from one dot of the stippled line to the next (it closes up to a solid line when that is under four pixels)
    lozenge: [7, 4.2], // the head's lozenge: half its length and half its width, pixels
    // per band (0 the sunlight zone .. 4 the palace): the ink, its paper edge, the red ink and its edge
    tones: [
      { ink: '#2a1c12', edge: '#f3e9d2', red: '#b3261e', redEdge: '#f6dfd0', a: 0.92, e: 0.42 },
      { ink: '#26190f', edge: '#efe4cb', red: '#b02a20', redEdge: '#f3dccd', a: 0.92, e: 0.45 },
      { ink: '#f1e6cc', edge: '#120c08', red: '#ff7a64', redEdge: '#1a0a06', a: 0.9, e: 0.28, w: 1.3 },
      { ink: '#efe3c6', edge: '#0b0705', red: '#ff7d68', redEdge: '#140805', a: 0.92, e: 0.25, w: 1.35 },
      { ink: '#f2e4c2', edge: '#090604', red: '#ff836c', redEdge: '#120604', a: 0.95, e: 0.25, w: 1.4 },
    ],
  },
  motes: {
    n: 72, // motes to a ring
    px: [2.6, 4.6], world: 0.06, cap: 9, // a mote's size in pixels (smallest, largest) and in metres near the camera, and the most pixels
    band: [0.16, 0.07], // the band's half-width: metres, and so much of the radius more
    turn: 0.1, // radians a second they go round (a big ring slower)
    clumps: 5, gather: 0.7, scatter: [0.12, 0.45], drift: 0.14, // too short: clumps round, how far a mote is drawn into its clump, how far out it drifts (of R) and how fast
    tones: [
      { mote: '#effff6', coral: '#ff8f74', glow: '#ffffff', a: 0.85 },
      { mote: '#e6fbff', coral: '#ff8a72', glow: '#ffffff', a: 0.85 },
      { mote: '#cdf3ff', coral: '#ff8a70', glow: '#f4fdff', a: 0.9 },
      { mote: '#bfefff', coral: '#ff8c72', glow: '#eefcff', a: 0.95 },
      { mote: '#c9e9ff', coral: '#ff9076', glow: '#f2f8ff', a: 0.95 },
    ],
  },
};

const KEY = 'oarfish.rings';
const DEFAULT = () => (RINGLOOK.looks.includes(RINGLOOK.default) ? RINGLOOK.default : RINGLOOK.looks[0]);
const readLook = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return RINGLOOK.looks.includes(v) ? v : DEFAULT(); } catch { return DEFAULT(); } };
const keepLook = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is a convenience only */ } };

const COMMON = /* glsl */ `
uniform vec4 uA[${RINGLOOK.max}]; // x, y, z, R
uniform vec4 uB[${RINGLOOK.max}]; // arc start (rad), arc sign, arc reach (share of the circle), short (1 too short)
uniform vec4 uC[${RINGLOOK.max}]; // k (how far in), closed (0..1 of the flourish, -1 none), seed, burst
uniform float uTime, uViewH, uCalm;
uniform vec2 uView;
`;

const ENGRAVER_VS = /* glsl */ `${COMMON}
attribute float aT; attribute float aS; attribute float aSlot;
varying float vT, vAcross, vR; varying vec4 vB, vC;
vec4 clipAt(vec3 c, float R, float t) { float a = t * 6.2831853; return projectionMatrix * viewMatrix * vec4(c + vec3(sin(a), 0.0, cos(a)) * R, 1.0); }
void main() {
  int i = int(aSlot + 0.5); vec4 A = uA[i]; vB = uB[i]; vC = uC[i]; vR = A.w;
  vec4 p = clipAt(A.xyz, A.w, aT), q = clipAt(A.xyz, A.w, aT + 0.004), o = projectionMatrix * viewMatrix * vec4(A.xyz, 1.0);
  vT = aT; vAcross = aS * ${RINGLOOK.engraver.half.toFixed(1)};
  if (p.w < 0.05 || q.w < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; } // behind the lens: off the picture
  vec2 sp = p.xy / p.w * uView * 0.5, sq = q.xy / q.w * uView * 0.5, so = o.xy / max(o.w, 0.05) * uView * 0.5;
  vec2 tng = sq - sp; float l = length(tng); vec2 nrm = l > 1e-5 ? vec2(-tng.y, tng.x) / l : vec2(0.0, 1.0);
  if (o.w > 0.05 && dot(nrm, sp - so) < 0.0) nrm = -nrm; // outward on the screen
  p.xy += nrm * vAcross * 2.0 / uView * p.w;
  gl_Position = p;
}`;

const ENGRAVER_FS = /* glsl */ `
uniform vec3 uInk, uEdge, uRed, uRedEdge; uniform float uInkA, uEdgeA, uWeight, uTime, uCalm;
varying float vT, vAcross, vR; varying vec4 vB, vC;
float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
float vnoise(float x) { float i = floor(x), f = fract(x); return mix(h1(i), h1(i + 1.0), f * f * (3.0 - 2.0 * f)); }
void main() {
  float k = vC.x, closed = vC.y, seed = vC.z, burst = vC.w, shortR = vB.w, reach = vB.z;
  float dt = max(fwidth(vT), 1e-6); // the share of the circle one pixel is, along the line
  float a = vAcross, aa = abs(a);
  float u = fract(vB.y * (vT - vB.x / 6.2831853)); // along the arc swum, from where it began
  bool swum = reach > 0.0 && u < reach;
  float w = uWeight * (shortR > 0.5 ? 1.35 : 1.0) * ${RINGLOOK.engraver.line.toFixed(2)} * (1.0 + ${RINGLOOK.engraver.wobble.toFixed(2)} * (vnoise(vT * 41.0 + seed * 7.0) * 2.0 - 1.0)); // the ink's weight wanders round the circle
  float c = closed >= 0.0 ? closed : 0.0, grow = uCalm > 0.5 ? 1.0 : smoothstep(0.0, 0.35, c);
  if (swum || closed >= 0.0) w += 0.75;
  float core = 1.0 - smoothstep(w - 0.5, w + 0.5, aa);
  float ink = 0.0, along = 1.0; // along: whether the line itself is inked here (the paper edge goes only where it is)
  if (shortR > 0.5) { // too short: a few short dashes with gaps, no ticks
    float d = fract(vT * ${RINGLOOK.engraver.dashes.toFixed(1)} + 0.18 * sin(vT * 19.0 + seed * 3.0) + seed);
    float on = smoothstep(0.0, 0.02, d) * (1.0 - smoothstep(${RINGLOOK.engraver.dash.toFixed(2)} - 0.02, ${RINGLOOK.engraver.dash.toFixed(2)}, d));
    if (swum) on = max(on, step(fract(vT * 34.0 + seed), 0.55)); // the arc swum: shorter dashes, closer, still broken
    along = on; ink = core * on * (1.0 - 0.35 * burst * step(0.5, h1(floor(vT * 60.0) + floor(uTime * 12.0))));
  } else {
    float per = ${RINGLOOK.engraver.stipple.toFixed(3)} / (6.2831853 * max(vR, 0.2)); // the stipple's period, as a share of the circle
    float px = per / dt, s = fract(vT / per + seed);
    float dots = mix(step(s, 0.62), 1.0, 1.0 - smoothstep(3.0, 5.0, px)); // too fine to see as dots: a plain line
    float body = (swum || closed >= 0.0) ? 1.0 : 0.75 * dots; along = body > 0.0 ? 1.0 : 0.0;
    // ticks, outward from the line (the quarter ones both ways and longer); closing up into hatching as the loop is closed
    float nT = ${RINGLOOK.engraver.ticks.toFixed(1)} * (closed >= 0.0 ? mix(1.0, 3.0, grow) : 1.0);
    float tq = abs(fract(vT * nT + 0.5) - 0.5) / nT / dt; // pixels from the nearest tick
    float tm = abs(fract(vT * 4.0 + 0.5) - 0.5) / 4.0 / dt;
    float len = ${RINGLOOK.engraver.tick.toFixed(1)} * (closed >= 0.0 ? mix(1.0, 1.8, grow) : 1.0);
    float tick = (1.0 - smoothstep(0.35, 0.95, tq)) * step(0.0, a) * (1.0 - smoothstep(w + len - 0.5, w + len + 0.5, a));
    float major = (1.0 - smoothstep(0.45, 1.05, tm)) * (1.0 - smoothstep(w + ${RINGLOOK.engraver.major.toFixed(1)} - 0.5, w + ${RINGLOOK.engraver.major.toFixed(1)} + 0.5, aa));
    float rule = closed >= 0.0 ? (1.0 - smoothstep(0.35, 0.9, abs(a - (w + 7.5)))) * grow : 0.0; // the second rule printed outside it
    ink = max(core * body, max(tick * 0.85, max(major, rule)));
  }
  // the lozenge at the head of the arc swum (filled in ink; for a body too short, hollow and red)
  if (reach > 0.0 && reach < 0.999 && closed < 0.0) {
    float du = (u - reach); du -= floor(du + 0.5); float along = abs(du) / dt;
    float lz = along / ${RINGLOOK.engraver.lozenge[0].toFixed(1)} + aa / ${RINGLOOK.engraver.lozenge[1].toFixed(1)};
    float fillL = 1.0 - smoothstep(0.85, 1.0, lz);
    if (shortR > 0.5) fillL *= smoothstep(0.55, 0.7, lz); // hollow
    ink = max(ink, fillL);
  }
  // the printed star where the loop closed (its start), as the flourish
  if (closed >= 0.0) {
    float du = u; du -= floor(du + 0.5); float along = du / dt; vec2 q = vec2(along, a);
    float r = length(q), ang = atan(q.y, q.x), star = 5.5 * (0.55 + 0.45 * abs(cos(ang * 3.0))) * grow;
    ink = max(ink, 1.0 - smoothstep(star - 0.6, star + 0.6, r));
  }
  float edge = (1.0 - smoothstep(w + 1.0, w + 2.4, aa)) * along; // the paper under the line, so it reads on any water
  float fade = k * (closed >= 0.0 ? 1.0 - smoothstep(uCalm > 0.5 ? 0.0 : 0.45, 1.0, c) : 1.0);
  vec3 col = shortR > 0.5 ? uRed : uInk, under = shortR > 0.5 ? uRedEdge : uEdge;
  float al = ink * uInkA, ue = max(edge * uEdgeA * (shortR > 0.5 ? 0.8 : 0.6), ink * uEdgeA) * (1.0 - al);
  float outA = (al + ue) * fade;
  if (outA < 0.004) discard;
  gl_FragColor = vec4((col * al + under * ue) / max(al + ue, 1e-4), outA);
}`;

const MOTES_VS = /* glsl */ `${COMMON}
uniform float uMax;
attribute vec2 aCorner; attribute vec2 aMote; // aMote: the ring's slot, the mote's number in it
varying vec2 vUV; varying float vShort, vGlow, vA;
float h1(float x) { return fract(sin(x * 127.1) * 43758.5453); }
void main() {
  int i = int(aMote.x + 0.5); vec4 A = uA[i], B = uB[i], C = uC[i];
  float m = aMote.y, seed = C.z, n = ${RINGLOOK.motes.n.toFixed(1)}, R = A.w, k = C.x, closed = C.y, shortR = B.w;
  float r1 = h1(m + seed * 31.0), r2 = h1(m * 1.7 + seed * 13.0 + 3.1), r3 = h1(m * 2.3 + seed * 7.0 + 5.7), r4 = h1(m * 3.1 + seed * 5.0 + 9.3);
  float calm = uCalm, t = uTime * (1.0 - calm);
  float phi0 = (m + (r1 - 0.5) * 0.7) / n * 6.2831853;
  float phi = phi0 + t * ${RINGLOOK.motes.turn.toFixed(3)} * (0.8 + 0.4 * r2) / sqrt(max(R, 0.5));
  float band = ${RINGLOOK.motes.band[0].toFixed(3)} + ${RINGLOOK.motes.band[1].toFixed(3)} * R;
  float rr = R + (r3 - 0.5) * 2.0 * band, y = A.y + (r4 - 0.5) * 0.3 + sin(t * 0.7 + phi0 * 3.0) * 0.05;
  float a = 1.0, glow = 0.0, size = mix(${RINGLOOK.motes.px[0].toFixed(2)}, ${RINGLOOK.motes.px[1].toFixed(2)}, r2);
  if (shortR > 0.5) { // they will not hold the circle: loose clumps that drift outward
    float cl = ${RINGLOOK.motes.clumps.toFixed(1)}, j = floor(fract(phi / 6.2831853 + seed) * cl), mid = ((j + 0.5 + (h1(j + seed * 11.0) - 0.5) * 0.4) / cl - seed) * 6.2831853;
    float dphi = phi - mid; dphi -= 6.2831853 * floor(dphi / 6.2831853 + 0.5);
    phi = mid + dphi * (1.0 - ${RINGLOOK.motes.gather.toFixed(2)} * (0.6 + 0.4 * r3));
    float out1 = fract(t * ${RINGLOOK.motes.drift.toFixed(3)} * (0.7 + 0.6 * r1) * (1.0 + 2.0 * C.w) + r4);
    rr = R * (1.0 + mix(${RINGLOOK.motes.scatter[0].toFixed(2)}, ${RINGLOOK.motes.scatter[1].toFixed(2)}, calm > 0.5 ? r4 : out1)) + (r3 - 0.5) * band;
    a = calm > 0.5 ? 0.85 : smoothstep(0.0, 0.15, out1) * (1.0 - smoothstep(0.7, 1.0, out1));
  }
  float reach = B.z;
  if (reach > 0.0 && closed < 0.0) { // the arc swum: gathered onto the line and brightened, most just behind the head
    float u = fract(B.y * (phi / 6.2831853 - B.x / 6.2831853));
    if (u < reach) { float behind = reach - u; glow = 0.55 + 0.45 * exp(-behind * 18.0);
      rr = mix(rr, R, 0.8); y = mix(y, A.y, 0.7); size *= 1.0 + 0.9 * glow; a = max(a, 1.0); }
  }
  if (closed >= 0.0) { // they rush in onto the swarm and are gone
    float c = closed, go = calm > 0.5 ? 0.0 : c * c * (0.7 + 0.3 * r1);
    rr *= 1.0 - clamp(go * 1.15, 0.0, 1.0); y = mix(y, A.y, go); glow = max(glow, 1.0 - c);
    a *= 1.0 - smoothstep(calm > 0.5 ? 0.0 : 0.55, 1.0, c); size *= 1.0 - 0.4 * go;
  }
  vec3 p = A.xyz + vec3(sin(phi) * rr, 0.0, cos(phi) * rr); p.y = y;
  vec4 mv = viewMatrix * vec4(p, 1.0);
  float pxW = -mv.z * 2.0 / (projectionMatrix[1][1] * uViewH); // metres one pixel is, here
  float s = clamp(max(size, ${RINGLOOK.motes.world.toFixed(3)} / max(pxW, 1e-5)), 1.5, ${RINGLOOK.motes.cap.toFixed(1)}) * pxW;
  mv.xy += aCorner * s;
  vUV = aCorner; vShort = shortR; vGlow = glow; vA = a * k;
  gl_Position = projectionMatrix * mv;
  if (mv.z > -0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}`;

const MOTES_FS = /* glsl */ `
uniform vec3 uMote, uCoral, uGlow; uniform float uMoteA;
varying vec2 vUV; varying float vShort, vGlow, vA;
void main() {
  float r = length(vUV); if (r > 1.0) discard;
  float soft = 1.0 - smoothstep(0.35, 1.0, r);
  vec3 col = mix(vShort > 0.5 ? uCoral : uMote, uGlow, vGlow * 0.7);
  float al = soft * vA * uMoteA * (0.5 + 0.5 * max(vGlow, vShort > 0.5 ? 0.6 : 0.3));
  if (al < 0.004) discard;
  gl_FragColor = vec4(col, al);
}`;

// THREE: the module; scene: where the looks are drawn; opts: { calm (reduced motion), floor() (the band, 0..4) }
export function createRingLooks(THREE, scene, opts = {}) {
  const N = RINGLOOK.max, E = RINGLOOK.engraver, M = RINGLOOK.motes;
  let look = readLook();
  const calm = !!opts.calm;
  const vec4s = () => Array.from({ length: N }, () => new THREE.Vector4());
  const shared = { uA: { value: vec4s() }, uB: { value: vec4s() }, uC: { value: vec4s() }, uTime: { value: 0 }, uViewH: { value: 800 }, uView: { value: new THREE.Vector2(1280, 800) }, uCalm: { value: calm ? 1 : 0 } };
  const color = (c) => ({ value: new THREE.Color(c) });

  // ---- the engraver's strip: SEG segments round, two corners across; one instance a ring
  const eGeo = new THREE.InstancedBufferGeometry();
  { const S = E.seg, T = new Float32Array((S + 1) * 2), A = new Float32Array((S + 1) * 2), P = new Float32Array((S + 1) * 2 * 3), idx = [];
    for (let s = 0; s <= S; s++) { T[s * 2] = T[s * 2 + 1] = s / S; A[s * 2] = -1; A[s * 2 + 1] = 1; if (s < S) { const q = s * 2; idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    eGeo.setAttribute('position', new THREE.BufferAttribute(P, 3)); eGeo.setAttribute('aT', new THREE.BufferAttribute(T, 1)); eGeo.setAttribute('aS', new THREE.BufferAttribute(A, 1)); eGeo.setIndex(idx);
    eGeo.setAttribute('aSlot', new THREE.InstancedBufferAttribute(Float32Array.from({ length: N }, (_, i) => i), 1)); eGeo.instanceCount = 0; }
  const eMat = new THREE.ShaderMaterial({ vertexShader: ENGRAVER_VS, fragmentShader: ENGRAVER_FS, transparent: true, depthWrite: false, fog: false, side: THREE.DoubleSide,
    uniforms: { ...shared, uInk: color('#000'), uEdge: color('#fff'), uRed: color('#f00'), uRedEdge: color('#fff'), uInkA: { value: 1 }, uEdgeA: { value: 0.4 }, uWeight: { value: 1 } } });
  const engraver = new THREE.Mesh(eGeo, eMat); engraver.frustumCulled = false; engraver.visible = false; engraver.renderOrder = 3; engraver.name = 'rings-engraver';

  // ---- the motes: a quad each, M to a ring
  const mGeo = new THREE.InstancedBufferGeometry();
  { mGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(12), 3)); mGeo.setAttribute('aCorner', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); mGeo.setIndex([0, 1, 2, 0, 2, 3]);
    const at = new Float32Array(N * M.n * 2); for (let i = 0; i < N; i++) for (let m = 0; m < M.n; m++) { at[(i * M.n + m) * 2] = i; at[(i * M.n + m) * 2 + 1] = m; }
    mGeo.setAttribute('aMote', new THREE.InstancedBufferAttribute(at, 2)); mGeo.instanceCount = 0; }
  const mMat = new THREE.ShaderMaterial({ vertexShader: MOTES_VS, fragmentShader: MOTES_FS, transparent: true, depthWrite: false, fog: false,
    uniforms: { ...shared, uMax: { value: N }, uMote: color('#fff'), uCoral: color('#f80'), uGlow: color('#fff'), uMoteA: { value: 0.9 } } });
  const motes = new THREE.Mesh(mGeo, mMat); motes.frustumCulled = false; motes.visible = false; motes.renderOrder = 3; motes.name = 'rings-motes';
  scene.add(engraver, motes);

  // ---- each ring of the family as this file has seen it (by the owner's line)
  const seen = new Map(); let serial = 0, toneFor = -1;
  const shownOf = (o) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return !!o.parent; };
  const mw = new THREE.Vector3();
  function tones(floor) {
    if (floor === toneFor) return; toneFor = floor; const b = Math.max(0, Math.min(4, floor | 0)), e = E.tones[b], m = M.tones[b], U = eMat.uniforms, V = mMat.uniforms;
    U.uInk.value.set(e.ink); U.uEdge.value.set(e.edge); U.uRed.value.set(e.red); U.uRedEdge.value.set(e.redEdge); U.uInkA.value = e.a; U.uEdgeA.value = e.e; U.uWeight.value = e.w || 1;
    V.uMote.value.set(m.mote); V.uCoral.value.set(m.coral); V.uGlow.value.set(m.glow); V.uMoteA.value = m.a; }

  // visit(fn): calls fn(ring, arc, src) for every ring of the family in the scene now (main.js knows where they are)
  let last = 0, live = 0;
  let fixed = null; // (for the checks and pictures: a fixed step in place of the real one, 0 to hold everything still)
  function frame(dt, visit, camera, renderer) {
    if (fixed != null) dt = fixed;
    shared.uTime.value += calm ? 0 : dt;
    const other = look !== 'today';
    const marks = new Set();
    visit((ring, arc, src) => {
      if (!ring) return; marks.add(ring);
      for (const o of [ring, arc]) if (o) { if (other) o.layers.disableAll(); else o.layers.set(0); } // the owner's line, out of the picture or back in it
      let st = seen.get(ring); if (!st) seen.set(ring, (st = { k: 0, was: false, f: 0, start: 0, sign: 1, x: 0, y: 0, z: 0, R: 1, short: false, closed: -1, seed: ((serial++ * 0.6180339) % 1), src, gone: false }));
      const on = shownOf(ring);
      if (on) {
        if (!st.was || st.closed >= 0) { st.k = st.closed >= 0 ? st.k : 0; st.closed = -1; }
        ring.updateWorldMatrix(true, false); const e = ring.matrixWorld.elements; mw.set(e[0], e[1], e[2]);
        st.x = e[12]; st.y = e[13]; st.z = e[14]; st.R = mw.length() || 1;
        st.short = !!ring.material?.userData?.short;
        const arcOn = arc && shownOf(arc), cnt = arcOn ? Math.min(arc.geometry.drawRange.count, 49) : 0;
        st.f = arcOn && Number.isFinite(cnt) ? Math.max(0, (cnt - 1) / 48) : 0; st.start = arc ? arc.rotation.y : 0; st.sign = arc && arc.scale.x < 0 ? -1 : 1;
        st.burst = src && src.burst > 0 ? Math.min(1, src.burst) : 0;
        st.k = Math.min(1, st.k + dt / RINGLOOK.fade); st.gone = false;
      } else if (st.was) { // hidden by its owner this frame: closed (the swarm taken, the Sum let go) or simply no longer needed
        const taken = src && 'left' in src && src.left <= 0;
        const looped = !st.short && st.f >= RINGLOOK.closes && (taken || (src && !('n' in src)));
        if (looped) { st.closed = 0; st.f = 1; } else st.gone = true;
      }
      if (!on) { if (st.closed >= 0) { st.closed += dt / (calm ? RINGLOOK.closed.calm : RINGLOOK.closed[look] || 1); if (st.closed >= 1) { st.closed = -1; st.k = 0; } }
        else if (st.gone) { st.k = Math.max(0, st.k - dt / RINGLOOK.out); } else st.k = 0; }
      st.was = on;
    });
    for (const r of seen.keys()) if (!marks.has(r)) seen.delete(r); // a world thrown away
    if (!other) { engraver.visible = motes.visible = false; live = 0; return; }
    tones(opts.floor ? opts.floor() : 0);
    if (renderer) { renderer.getDrawingBufferSize(shared.uView.value); shared.uViewH.value = shared.uView.value.y; }
    let n = 0;
    for (const st of seen.values()) { if (n >= N) break; if (st.k <= 0.001) continue;
      shared.uA.value[n].set(st.x, st.y, st.z, st.R); shared.uB.value[n].set(st.start, st.sign, st.closed >= 0 ? 1 : st.f, st.short ? 1 : 0); shared.uC.value[n].set(st.k, st.closed, st.seed, st.burst || 0); n++; }
    live = n; last = performance.now();
    engraver.visible = look === 'engraver' && n > 0; motes.visible = look === 'motes' && n > 0;
    eGeo.instanceCount = n; mGeo.instanceCount = n * M.n;
  }
  function set(v) { if (!RINGLOOK.looks.includes(v)) return look; look = v; keepLook(v); return look; }
  function next() { return set(RINGLOOK.looks[(RINGLOOK.looks.indexOf(look) + 1) % RINGLOOK.looks.length]); }
  function dispose() { scene.remove(engraver, motes); eGeo.dispose(); mGeo.dispose(); eMat.dispose(); mMat.dispose(); }
  return { frame, set, next, dispose, get look() { return look; }, name: () => RINGLOOK.names[look],
    debug: { seen, engraver, motes, get live() { return live; }, get last() { return last; }, shared, get fixed() { return fixed; }, set fixed(v) { fixed = v; } } };
}
