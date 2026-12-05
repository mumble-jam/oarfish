// Discs: the coins of the lost civilisation (George, 27 Nov: "Body length is HEALTH ONLY. The currency is discs").
// Small stamped discs lie about the ruins of every band; the fish does not know what they are, it likes shiny things, and the hermit crabs know
// their worth. Swim near one and it flies to the body and sticks (the magnet, DISCS.magnet): the only way to carry them is on the body, where they pile up freely into a coat (purely for looks:
// no rule reads where a disc sits). A bite knocks the discs off the bitten part; they drift down and can be grabbed back for a few seconds.
// Discs are for this dive only, as shells are.
//
// Every number is in DISCS (the economy: what a band holds, what a cache, a feat and a keeper pay, what the crabs charge, how a bite scatters)
// and MATERIALS (the seven kinds, their colour and shine). What is drawn: the coat (one instanced draw, at most DISCS.coat.cap discs drawn
// however many are carried), the loose discs (one more: lying in the ruins, flying from a burst, drifting down after a bite, flying to the
// crabs' table), and on the crabs' table the price (createBoard, two small draws, the market's own).
//
// Hooks left for later jobs, nothing built for them: `layOn` is the one rule that places a disc on the body (a later job that restyles the
// coat replaces it and calls `relay()`); `take(n, to)` pays from the coat (the crabs; a keeper's bribe would call the same); `give(n, kind)`
// pays into it (selling a shell would).
import * as THREE from 'three';
import { BODY_H, BODY_W, BODY_YC } from './oarfish.js';
import { rng, clamp, lerp } from './geo.js';

export const DISCS = {
  // ---- what the ruins hold. lying: discs laid about each band's ruins as it is made (bands count from 0). Each is put on a spot the world
  // marked (world.discSpots: the stone tables, round the foot of a column, on a column's capital, on the rift's ledges, by a heap of old coins), a
  // handful at a time, the kind of spot chosen by `weight`. The market's own table is left for the price.
  lying: [64, 72, 80, 88, 80],
  handful: { table: [3, 5], column: [1, 2], top: [1, 3], ledge: [2, 3], heap: [3, 6] },
  weight: { table: 3, column: 1, top: 0.35, ledge: 1.3, heap: 2 },
  // ---- what is paid in discs (they burst out where it happened and settle, to be swum over): a cache a puzzle opened; a keeper's fall (the
  // Keeper, the Shearer and the rest); the band's greatest swarm caught whole; the mural lit whole; a fallen column top hauled to the rift
  pay: { cache: 8, keeper: 24, swarm: 5, mural: 8, haul: 6 },
  // ---- the descent: the coat dropped where the fish died, as a small heap on the bed (spread: metres from its middle to its edge; layer: discs to a layer,
  // the second and later lying `high` m over the first at its middle); glint: the light of its own each disc of it gives, a soft one, steady (nothing flashes)
  heap: { spread: 0.45, layer: 10, high: 0.16, glint: 0.32 },
  // ---- the crabs' price: the first shell bought in a dive, the second, ... (the last is repeated past the end). Measured against what the first
  // band holds: see PROGRESS.md
  price: [12, 18, 24, 30, 36, 40],
  // ---- which material a disc is, by band: relative weights (MATERIALS has the seven). The rim is copper with the odd mother-of-pearl; silver
  // and coral-grown come in the second band, jade (a temple offering) in the third and fourth, black glass in the deep; gold is very rare everywhere
  mix: [
    { copper: 86, pearl: 11, coral: 2.6, gold: 0.4 },
    { copper: 46, pearl: 18, silver: 26, coral: 9, gold: 1 },
    { copper: 18, pearl: 14, silver: 38, jade: 24, coral: 5, gold: 1 },
    { silver: 26, jade: 34, glass: 30, pearl: 8, gold: 2 },
    { glass: 52, jade: 20, silver: 16, pearl: 9, gold: 3 },
  ],
  // ---- the coat. cap: most discs drawn on the body (carried past it they are still counted). size: a disc's radius on the body (m); lift: how
  // far it stands off the skin, plus up to `pile` more for one laid over others; tilt: how far one may lean off the skin (rad); fin: no disc
  // within this angle of the top of the body, where the dorsal fin stands; pop: seconds a new disc takes to settle from bigger
  coat: { cap: 320, size: 0.06, lift: 0.006, pile: 0.014, tilt: 0.32, fin: 0.42, pop: 0.28 },
  // ---- discs in the world. size: a loose disc's radius (bigger than on the body, to be found); wait: a disc burst out cannot be taken for this
  // long; view: drawn within this of the camera's focus; most: loose discs at once
  loose: { size: 0.095, wait: 0.7, view: 70, most: 640 },
  // ---- the magnet: a loose disc this near the body leaves its place and flies to it, to land on the coat where it will sit (George, 28 Nov:
  // 'magnet those to the oarfish's body, not teleporting them'). range: across, m, from any joint, and `high` up or down, an ellipsoid round each
  // joint (rig.js keeps the body about 1.5 m over the bed, so a disc on the bed is still taken: within 0.98 m across 1.5 m under a joint,
  // 0.91 m 1.7 m under it; level with a joint, 1.2 m. It was a box, 0.8 m across and 1.8 m up or down, so it is a little more generous up
  // to about 1.95 m under the body, and less past that). The flight: `time` seconds, the first number plus the second
  // a metre it has to go, divided by the pull, at least `fewest`, at most `most` (then it is snapped on: it always arrives); it speeds up all the
  // way (eased in), chasing its place on the body as the body moves, on a slight arc (`arc` of the way up, `side` of it aside) and spinning
  // (`spin` rad/s); pulled together, they land one after another, `gap` seconds apart at least (a patter). rescue: a disc PAID out (a cache, the
  // offering, a keeper, a feat) that is in the rift is pulled to the fish from this far (m, across), whatever the magnet: nothing paid is lost
  // to the chasm (its flight may take up to `far` seconds). The magnet's strength is read through one hook, `hooks.magnet()` (see `magnetNow`): a shell perk returns bigger numbers
  magnet: { range: 1.2, high: 2.6, time: [0.16, 0.17], fewest: 0.12, most: 1.1, arc: 0.22, side: 0.12, spin: 16, gap: 0.055, rescue: 30, far: 2 },
  // ---- a bite. Off go the discs on the segments lost and on those within `near` segments of where it landed, and at least `least` of the coat
  // (the nearest to the bite first). They burst out at `speed` m/s, slow in the water (`drag`), sink at `sink` m/s, and are gone after `life`
  // seconds, fading over the last `fade`. A tail shed on purpose and the rift's toll are not bites: their discs move up onto the body left
  bite: { near: 2, least: 0.25, speed: [1.6, 3.4], up: 1.4, drag: 1.6, sink: 0.45, life: 6, fade: 1.6 },
  // ---- a burst of discs paid out (a cache, a keeper, a feat): how fast they fly and how high, before they settle where they land, to lie there
  burst: { speed: [1.2, 3], up: [2, 4.2], drag: 0.9, fall: 4 },
  // ---- the offering's discs (a fallen column top given to the rift, `pay.haul`; George, 28 Nov: 'throw the money in the air... let the player
  // still lose some of them, but also give a chance to gather all of them before they're gone into the rift'). Thrown up over the rift from
  // under the body at `up` m/s, `out` m/s outward (a way of their own each), slowed by the water (`drag`), out of the magnet's reach over the
  // body at first (they cannot be taken for `wait` s), then they hang and sink at `sink` m/s back down through the body's height for `hang`
  // seconds from the throw; then they go down into the rift's cloud at `down` m/s and are gone at `life` s, fading over the last `fade`. Not
  // PAID discs: the rift may keep what is missed (only these, and a bite's)
  offering: { up: [6.4, 7.2], out: [0.5, 1.4], drag: 1.4, sink: 0.8, hang: 7, down: 1.8, life: 10, fade: 1.5, wait: 0.8 },
  // ---- paying: discs fly off the body to the crabs' table, this long, in a spread of `spread` seconds from first to last
  pay2: { time: 0.9, spread: 0.6 },
  // ---- the glint: a soft light that runs down the coat with the body's ripple (pace, how many waves along a body of a metre, how sharp)
  glint: { pace: 2.3, waves: 2.2, sharp: 9 },
};

// The seven kinds. face: the coin's colour; deep: the colour in its stamp (the patina, the coral grown over it); rough: how sharp its highlight
// is; glint: how bright its glint; pearl: how much it shifts colour with the angle; glow: its own faint light (gold is a "wow")
export const MATERIALS = {
  copper: { name: 'Copper', face: '#c27a45', deep: '#5aa588', rough: 0.42, glint: 0.55, pearl: 0, glow: 0 },
  pearl: { name: 'Mother-of-pearl', face: '#efe8ee', deep: '#a9bccf', rough: 0.28, glint: 0.7, pearl: 1, glow: 0.04 },
  silver: { name: 'Tarnished silver', face: '#8e9394', deep: '#34383e', rough: 0.22, glint: 1.15, pearl: 0, glow: 0 },
  jade: { name: 'Jade', face: '#5aae86', deep: '#2b664f', rough: 0.5, glint: 0.4, pearl: 0.12, glow: 0.03 },
  glass: { name: 'Black volcanic glass', face: '#1d1b25', deep: '#463d55', rough: 0.12, glint: 1.35, pearl: 0.15, glow: 0 },
  gold: { name: 'Gold', face: '#f0b22a', deep: '#94600f', rough: 0.2, glint: 1.5, pearl: 0, glow: 0.22 },
  coral: { name: 'Coral-grown', face: '#a8805e', deep: '#f0745f', rough: 0.8, glint: 0.2, pearl: 0, glow: 0 },
};
export const KINDS = Object.keys(MATERIALS);
// The octopus's ways of laying the coat (garden.js cycles through them; 'scattered' is the coat as the fish gathers it, laid by chance). from: where
// the pattern begins, in segments behind the head; row: how far apart its rings are (segments); per: at least this many discs a side in a ring
// (more when the body is too short for the coat); spread: the rings are stretched to cover the whole body, however few the discs. stripes: rings of one kind at a time, by turns; collar: packed close behind the head; sorted: the
// rarest at the head, down to copper at the tail; rows: neat rings in the order they were found.
export const STYLES = { stripes: { from: 0.4, row: 0.45, per: 5, spread: true }, collar: { from: 0.15, row: 0.34, per: 7 }, sorted: { from: 0.4, row: 0.42, per: 5, spread: true }, rows: { from: 0.4, row: 0.48, per: 4, spread: true }, dazzle: { from: 0.3 } };
// dazzle (the barracuda job, 4 Dec; barracuda.js): the coat in blocks that change flank down the body, each block two slanting rows across the flank,
// bare skin between, every disc tilted hard one way or the other so no two catch the light together. The one style with a rule on it: worn, it does
// not read as a glint (BARRACUDA.shine.dazzle). Shown, without words, on a carved slab in the first band's ruins; the octopus lays it only for a fish
// that has seen the slab (garden.js). block: segments a block runs along the body; per: at least this many discs to a block; tilt: how hard each leans (rad)
export const DAZZLE = { from: 0.3, block: 1.6, per: 6, tilt: 0.8 };
// the i-th of n discs of the dazzle coat on a body of `segs` segments: { u (segments behind the head), side (+1 the left flank, -1 the right), k (0 up
// by the fin to 1 down at the belly), lean (+1 or -1), layer }. The slab carves the same (barracuda.js), so what is seen there is what is worn
export function dazzleAt(i, n, segs, out = {}) {
  const D = DAZZLE, top = Math.max(D.from + 0.5, segs - 0.6), blocks = Math.max(2, Math.floor((top - D.from) / D.block)), span = (top - D.from) / blocks;
  const per = Math.max(D.per, Math.ceil(n / blocks)), b = Math.floor(i / per) % blocks, j = i % per, half = Math.ceil(per / 2), q = Math.floor(j / 2) / Math.max(1, half - 1 || 1), row = j % 2;
  out.u = D.from + b * span + span * (0.12 + 0.62 * q + 0.14 * row); out.side = b % 2 ? -1 : 1; out.k = Math.min(1, 0.08 + 0.7 * q + 0.22 * row); out.lean = (i % 2) ? 1 : -1; out.layer = Math.floor(i / (per * blocks));
  return out;
}
const RANK = ['gold', 'pearl', 'coral', 'jade', 'silver', 'glass', 'copper']; // rarest first, for 'sorted' and the order of the stripes

const SEG = 0.78 * 0.4; // a spine bone's length as the fish is drawn (oarfish.js: SEG times its scale)
const SCALE = 0.4;
const TAU = Math.PI * 2;

// the material a disc found in this band is, from a number in [0, 1)
export function kindFor(band, x) {
  const mix = DISCS.mix[clamp(band | 0, 0, DISCS.mix.length - 1)], all = Object.entries(mix), sum = all.reduce((a, [, w]) => a + w, 0);
  let t = x * sum; for (const [k, w] of all) { if ((t -= w) < 0) return k; } return all[all.length - 1][0];
}

// Where the lying discs of a band go: a list of { x, y, z, kind, yaw, tip }. Pure, so a tool can count it in Node (tools/discs_fn.mjs).
// `world` is the band's world (discSpots, drawn); `avoid(x, z)` true leaves a spot out (the crabs' table).
export function layBand(world, band, seed, avoid = () => false) {
  const r = rng(((seed | 0) * 7919 + band * 104729 + 31337) >>> 0), out = [];
  const spots = (world.discSpots || []).flatMap((s) => (s.k === 'column' && s.top ? [s, { ...s, k: 'top' }] : [s])).filter((s) => !avoid(s.x, s.z));
  if (!spots.length) return out;
  const W = DISCS.weight, total = spots.reduce((a, s) => a + (W[s.k] || 1), 0), want = DISCS.lying[clamp(band, 0, DISCS.lying.length - 1)];
  const used = new Set();
  for (let guard = 0; out.length < want && guard < 400; guard++) {
    let t = r() * total, s = spots[0]; for (const x of spots) { if ((t -= W[x.k] || 1) < 0) { s = x; break; } }
    const key = `${s.k}${s.x.toFixed(2)},${s.z.toFixed(2)}`; if (used.has(key) && r() < 0.8) continue; used.add(key);
    const [lo, hi] = DISCS.handful[s.k] || [1, 2], n = Math.min(want - out.length, lo + Math.floor(r() * (hi - lo + 1)));
    const kind = kindFor(band, r()); // a handful is mostly of one kind, as a purse would be
    for (let i = 0; i < n; i++) {
      const k = r() < 0.75 ? kind : kindFor(band, r()), a = r() * TAU;
      let x = s.x, z = s.z, y;
      if (s.k === 'table') { const d = Math.sqrt(r()) * (s.r || 1) * 0.7; x += Math.sin(a) * d; z += Math.cos(a) * d; y = s.y + 0.012 + (i % 3) * 0.006; }
      else if (s.k === 'top') { const d = r() * 0.45; x += Math.sin(a) * d; z += Math.cos(a) * d; y = s.top + 0.012 + i * 0.004; }
      else if (s.k === 'column') { const d = 1.25 + r() * 0.45; x += Math.sin(a) * d; z += Math.cos(a) * d; y = null; }
      else if (s.k === 'heap') { const d = (s.r || 2) * (0.4 + 0.6 * Math.sqrt(r())); x += Math.sin(a) * d; z += Math.cos(a) * d; y = null; }
      else { const d = r() * 1.1; x += Math.sin(a) * d; z += Math.cos(a) * d; y = null; }
      if (y == null) y = (world.drawn ? world.drawn(x, z, 0.1) : world.height(x, z)) + 0.02;
      out.push({ x, y, z, kind: k, yaw: r() * TAU, tip: (r() - 0.5) * 0.3, from: s.k });
    }
  }
  return out;
}

// ---------------------------------------------------------------- the coin's model: an eight-sided disc, a raised boss in a sunk ring, a raised rim
// Radius 1, face up (+y). `aPart` is 1 in the stamp (where the patina or the coral sits), 0 on the face and the rim and the edge
function coinGeometry() {
  const N = 8, P = [], part = [], ring = (r, y) => Array.from({ length: N }, (_, i) => { const a = (i / N) * TAU + Math.PI / N; return [Math.sin(a) * r, y, Math.cos(a) * r]; });
  const C = [0, 0.24, 0], A = ring(0.36, 0.17), B = ring(0.54, 0.03), R = ring(0.74, 0.17), E = ring(1, 0.09), D = ring(1, -0.07), F = [0, -0.07, 0];
  const tri = (a, b, c, k) => { P.push(...a, ...b, ...c); part.push(k, k, k); };
  for (let i = 0; i < N; i++) { const j = (i + 1) % N;
    tri(C, A[i], A[j], 0); // the boss
    tri(A[i], B[i], B[j], 1); tri(A[i], B[j], A[j], 1); // the sunk ring
    tri(B[i], R[i], R[j], 0.25); tri(B[i], R[j], B[j], 0.25); // up to the rim
    tri(R[i], E[i], E[j], 0); tri(R[i], E[j], R[j], 0); // the rim
    tri(E[i], D[i], D[j], 0.15); tri(E[i], D[j], E[j], 0.15); // the edge
    tri(F, D[j], D[i], 0.35); } // the back
  const g = new THREE.BufferGeometry();
  // the triangles above wind clockwise seen from outside: turn them so the outside faces out
  for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('aPart', new THREE.Float32BufferAttribute(part, 1));
  g.computeVertexNormals();
  return g;
}

// One material for every disc: the colour and shine come with each instance (aFace, aDeep, aLook: rough, glint, pearl, glow; aBody: where along
// the body it is, a number of its own; aFade: 1 shown, 0 gone). The glint runs along the body with the ripple; mother-of-pearl shifts its hue
// with the angle; gold has a faint light of its own.
const sharedTime = { value: 0 };
function discMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.4, metalness: 0.18, flatShading: true, transparent: false });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = sharedTime; sh.uniforms.uGlint = { value: new THREE.Vector3(DISCS.glint.pace, DISCS.glint.waves, DISCS.glint.sharp) };
    sh.vertexShader = `attribute float aPart; attribute vec3 aFace; attribute vec3 aDeep; attribute vec4 aLook; attribute vec2 aBody;
varying vec3 vCol; varying vec4 vLook; varying vec2 vBody;
${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vCol = mix(aFace, aDeep, aPart); vLook = aLook; vBody = aBody;')}`;
    sh.fragmentShader = `uniform float uTime; uniform vec3 uGlint; varying vec3 vCol; varying vec4 vLook; varying vec2 vBody;
${sh.fragmentShader
  .replace('vec4 diffuseColor = vec4( diffuse, opacity );', 'vec4 diffuseColor = vec4( diffuse * vCol, opacity );')
  .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = vLook.x;')
  .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  { vec3 V = normalize(vViewPosition); float facing = abs(dot(normal, V)), fres = pow(1.0 - facing, 2.5);
    float wave = pow(max(0.0, sin(uTime * uGlint.x - vBody.x * uGlint.y * 6.2832 + vBody.y * 6.2832)), uGlint.z); // the soft glint running down the body
    vec3 lit = mix(vCol, vec3(1.0, 0.97, 0.9), 0.55), upV = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
    float spec = pow(max(0.0, dot(reflect(-V, normal), upV)), mix(40.0, 4.0, vLook.x)); // the light from above, caught on each facet
    totalEmissiveRadiance += lit * vLook.y * (0.55 * wave + 0.25 * fres + 0.9 * spec) + vCol * 0.22;
    vec3 irid = 0.5 + 0.5 * cos(6.2832 * (fres * 1.3 + facing * 0.4 + vec3(0.0, 0.33, 0.67)));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * (0.65 + 0.7 * irid), vLook.z * 0.7);
    totalEmissiveRadiance += irid * vLook.z * 0.12 + vCol * vLook.w; }`)}`;
  };
  return m;
}

// an instanced mesh of discs with the attributes above, `n` long, every instance hidden
export function discMesh(n, mat) {
  const g = coinGeometry(), mk = (k) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * k), k); a.setUsage(THREE.DynamicDrawUsage); return a; };
  for (const [name, k] of [['aFace', 3], ['aDeep', 3], ['aLook', 4], ['aBody', 2]]) g.setAttribute(name, mk(k));
  const mesh = new THREE.InstancedMesh(g, mat, n); mesh.count = 0; mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = true;
  return mesh;
}
const colourCache = {};
const rgb = (hex) => (colourCache[hex] ||= new THREE.Color(hex).toArray());
// write a disc's kind into instance i of `mesh`
export function paint(mesh, i, kind, u, seed, glowAdd = 0) {
  const M = MATERIALS[kind] || MATERIALS.copper, g = mesh.geometry.attributes;
  g.aFace.array.set(rgb(M.face), i * 3); g.aDeep.array.set(rgb(M.deep), i * 3);
  g.aLook.array.set([M.rough, M.glint, M.pearl, M.glow + glowAdd], i * 4); g.aBody.array.set([u, seed], i * 2);
}
export const dirty = (mesh) => { for (const k of ['aFace', 'aDeep', 'aLook', 'aBody']) mesh.geometry.attributes[k].needsUpdate = true; mesh.instanceMatrix.needsUpdate = true; };

// ================================================================ the discs of a dive
// hooks: rig (the OarfishRig: joints, spine), whole() (the length the body's taper is laid over, tail.js), segs() (segments the body has),
// wrap(d) (the band's shortest way round), chime(k) (a disc taken: the k-th in a quick run), said(what) (first disc, first scatter)
export function createDiscs(scene, hooks) {
  const mat = discMaterial();
  const coatMesh = discMesh(DISCS.coat.cap, mat), looseMesh = discMesh(DISCS.loose.most, mat);
  coatMesh.renderOrder = 2.1; scene.add(coatMesh, looseMesh);
  const coat = []; // the discs carried: { kind, seg, t, ang, roll, tilt, lift, seed, pop }
  const loose = []; // the discs in the water or lying: { kind, x, y, z, vx, vy, vz, yaw, tip, spin, mode: 'lie'|'fly'|'drift'|'pay'|'pull', t, life, wait, settle, to, seed, paid, fly }
  let lay = rng(90210), band = -1, world = null, streak = 0, streakT = 0;
  let clock = 0, lastLand = -1; // the discs' own clock, and when the last disc pulled to the body is to land (the patter)
  const stats = { found: 0, lost: 0, regained: 0, paid: 0 };

  // ---- the one rule that places a disc on the body. `style` (STYLES, below) is how the coat is laid: 'scattered' is the coat as it is found; the
  // others are the octopus's (garden.js), laid by `restyle` over the whole coat at once. A disc taken after a restyle goes onto the next place of the
  // pattern (the end of it), so nothing already laid moves; he tidies it again next time.
  let style = 'scattered';
  function layOn(d, segs, r = lay) {
    if (style !== 'scattered') return laidAt(d, coat.includes(d) ? coat.indexOf(d) : coat.length, coat.length + (coat.includes(d) ? 0 : 1), segs);
    return scatterOn(d, segs, r);
  }
  // segs: the body's segments; r: a source of chance. Freely, all over the flanks and the belly, the front and middle more than the thin tail,
  // never under the dorsal fin; one laid where others are stands a little off them
  function scatterOn(d, segs, r = lay) {
    const C = DISCS.coat, whole = Math.max(segs, hooks.whole?.() || segs);
    let k = 0, t = 0; for (let tries = 0; tries < 6; tries++) { k = Math.floor(r() * Math.max(1, segs - 0.35)); t = r(); if (r() < BODY_H((k + t) / whole) * 1.05) break; }
    if (k >= segs - 1) t = Math.min(t, 0.75);
    const side = r() < 0.5 ? -1 : 1, up = Math.pow(r(), 1.25); // the upper flank more, where it is seen from above
    Object.assign(d, { seg: k, t, ang: side * lerp(C.fin, Math.PI - 0.32, up), roll: r() * TAU, tilt: (r() - 0.5) * 2 * C.tilt, lift: C.lift + r() * C.pile, seed: d.seed ?? r() });
    return d;
  }
  function relay() { if (style === 'scattered') { for (const d of coat) scatterOn(d, hooks.segs()); return; } order(); coat.forEach((d, i) => laidAt(d, i, coat.length, hooks.segs())); }
  // the i-th of n discs in a neat pattern: rows round the body, `per` a side, from `from` segments behind the head on; each style says where its
  // rows begin and how tight they are (STYLES)
  const DZ = {};
  function laidAt(d, i, n, segs) {
    if (style === 'dazzle') { const C = DISCS.coat, z = dazzleAt(i, n, segs, DZ), seg = Math.min(segs - 1, Math.floor(z.u)), t = Math.min(z.u - Math.floor(z.u), seg >= segs - 1 ? 0.75 : 0.999);
      Object.assign(d, { seg, t, ang: z.side * lerp(C.fin + 0.12, Math.PI - 0.4, z.k), roll: (i * 0.37) % TAU, tilt: z.lean * DAZZLE.tilt, lift: C.lift + z.layer * C.pile * 1.5, seed: d.seed ?? lay() }); return d; }
    const C = DISCS.coat, S = STYLES[style] || STYLES.rows, top = Math.max(S.from + 0.5, segs - 0.6), most = Math.max(1, Math.floor((top - S.from) / S.row));
    const per = Math.max(S.per, Math.ceil(n / (2 * most))), row = Math.floor(i / (2 * per)), k = i % (2 * per), side = k < per ? 1 : -1, j = k % per;
    const rows = Math.max(1, Math.ceil(n / (2 * per))), step = S.spread ? Math.max(S.row, (top - S.from) / rows) : S.row; // spread: the rings stretched over the whole body
    const wrapRow = row % most, layer = Math.floor(row / most), u = S.from + (wrapRow + 0.5) * Math.min(step, (top - S.from) / Math.min(rows, most));
    const a = lerp(C.fin + 0.12, Math.PI - 0.4, per > 1 ? (j + (wrapRow % 2) * 0.5) / (per - 0.5) : 0.5);
    const seg = Math.min(segs - 1, Math.floor(u)), t = Math.min(u - Math.floor(u), seg >= segs - 1 ? 0.75 : 0.999);
    Object.assign(d, { seg, t, ang: side * a, roll: (i * 0.37) % TAU, tilt: 0, lift: C.lift + layer * C.pile * 1.5, seed: d.seed ?? lay() });
    return d;
  }
  // the coat put in the order a style wants it (before laying it): sorted is the rarest at the head; stripes are rings of one kind at a time, by turns
  function order() {
    const rank = (k) => RANK.indexOf(k) < 0 ? RANK.length : RANK.indexOf(k);
    if (style === 'sorted') coat.sort((a, b) => rank(a.kind) - rank(b.kind));
    else if (style === 'stripes') { const S = STYLES.stripes, segs = hooks.segs(), top = Math.max(S.from + 0.5, segs - 0.6), most = Math.max(1, Math.floor((top - S.from) / S.row)), ring = 2 * Math.max(S.per, Math.ceil(coat.length / (2 * most)));
      const by = {}; for (const d of coat) (by[d.kind] ||= []).push(d); const kinds = Object.keys(by).sort((a, b) => rank(a) - rank(b)), out = [];
      while (out.length < coat.length) for (const k of kinds) { const take = by[k].splice(0, ring); out.push(...take); }
      coat.splice(0, coat.length, ...out); }
  }
  // the octopus lays the coat another way (garden.js): every disc is laid again by the new style and settles from bigger, a ripple from head to tail
  function restyle(name) {
    if (!STYLES[name] && name !== 'scattered') return false;
    style = name; relay();
    const segs = Math.max(1, hooks.segs()); for (const d of coat) d.pop = DISCS.coat.pop * (0.4 + 1.6 * (d.seg + d.t) / segs);
    repaint(); return true;
  }
  function fit(segs) { for (const d of coat) if (d.seg >= segs) layOn(d, segs); } // the body is shorter (a shed, the toll, a rebuild): discs past its end move up onto it

  // the bones' world matrices as the body is posed now (the step poses it after the last frame was drawn)
  function refresh() { let o = hooks.rig.spine[0]; if (!o) return; while (o.parent && !o.parent.isScene) o = o.parent; o.updateMatrixWorld(true); }
  // ---- where a disc on the body is, in the world: its bone's frame times its place on the skin
  const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _p = new THREE.Vector3(), _n = new THREE.Vector3(), _s = new THREE.Vector3(), _e = new THREE.Euler(), Y = new THREE.Vector3(0, 1, 0);
  function onBody(d, out, size = DISCS.coat.size) {
    const spine = hooks.rig.spine, segs = spine.length, whole = Math.max(segs, hooks.whole?.() || segs);
    const kk = Math.min(d.seg, segs - 1), u = (kk + d.t) / whole, next = d.t > 0.5 && kk + 1 < segs, bone = spine[next ? kk + 1 : kk];
    if (!bone) return false;
    const hh = (BODY_H(u) / 2) * SCALE, hw = (BODY_W(u) / 2) * SCALE * 1.04, yc = BODY_YC(u) * SCALE, yb = BODY_YC((next ? kk + 1 : kk) / whole) * SCALE;
    const sa = Math.sin(d.ang), ca = Math.cos(d.ang);
    _n.set(sa / hw, ca / hh, 0).normalize();
    _p.set(hw * sa, yc - yb + hh * ca, next ? (1 - d.t) * SEG : -d.t * SEG).addScaledVector(_n, d.lift);
    _q.setFromUnitVectors(Y, _n); _q2.setFromAxisAngle(Y, d.roll); _q.multiply(_q2); _e.set(d.tilt, 0, d.tilt * 0.5); _q2.setFromEuler(_e); _q.multiply(_q2);
    const pop = d.pop > 0 ? 1 + 0.9 * (d.pop / DISCS.coat.pop) : 1;
    _s.set(size * pop, size * pop, size * pop);
    _m.compose(_p, _q, _s); out.multiplyMatrices(bone.matrixWorld, _m);
    return true;
  }

  // ---- the coat, drawn: called every frame the dive is stepped, after the body is posed
  const _w = new THREE.Matrix4(), _wp = new THREE.Vector3();
  function drawCoat(dt, visible = true) {
    const n = Math.min(coat.length, DISCS.coat.cap);
    if (n) refresh();
    let drawn = 0;
    for (let i = 0; i < n; i++) { const d = coat[i]; if (d.pop > 0) d.pop = Math.max(0, d.pop - dt);
      if (!onBody(d, _w)) continue; coatMesh.setMatrixAt(drawn, _w);
      if (d.painted !== drawn) { paint(coatMesh, drawn, d.kind, (d.seg + d.t) * SEG, d.seed); d.painted = drawn; coatMesh.userData.dirty = true; }
      drawn++; }
    for (let i = n; i < coat.length; i++) coat[i].painted = -1;
    coatMesh.count = drawn; coatMesh.visible = visible && drawn > 0; coatMesh.instanceMatrix.needsUpdate = true;
    if (coatMesh.userData.dirty) { dirty(coatMesh); coatMesh.userData.dirty = false; }
  }
  const repaint = () => { for (const d of coat) d.painted = -1; };

  // ---- taking one
  // (d: a place on the coat already chosen, for a disc that flew to it; it is laid again if the body or the coat's style changed under it)
  function stick(kind, seed, d = null) {
    if (d) { d.pop = DISCS.coat.pop; if (d.seg >= hooks.segs() || d.style !== style) layOn(d, hooks.segs()); delete d.style; } else d = layOn({ kind, pop: DISCS.coat.pop, seed }, hooks.segs());
    coat.push(d); stats.found++;
    streak = streakT > 0 ? streak + 1 : 0; streakT = 1.3; hooks.chime?.(streak);
    if (coat.length === 1 || stats.found === 1) hooks.said?.('first');
    return d;
  }
  // a disc into the water: from where, which way, and how it ends (settle: 'lie' to lie where it lands, 'drift' to be gone after `life`)
  function spawn(kind, x, y, z, vx, vy, vz, settle, o = {}) {
    if (loose.length >= DISCS.loose.most) { const i = loose.findIndex((l) => l.mode === 'drift') ; if (i < 0) return null; loose.splice(i, 1); }
    const l = { kind, x, y, z, vx, vy, vz, yaw: lay() * TAU, tip: (lay() - 0.5) * 0.5, spin: (lay() - 0.5) * 14, mode: settle === 'drift' ? 'drift' : 'fly', t: 0, wait: DISCS.loose.wait, settle, life: settle === 'drift' ? DISCS.bite.life : Infinity, seed: lay(), ...o };
    loose.push(l); return l;
  }

  // ---- a band: the discs lying in its ruins (what was there before goes with the band before)
  function enter(w, index, seed, avoid) {
    landAll(); // a disc on its way to the body lands before the band changes
    // a disc paid out that is in the rift goes down with the fish (it was the fish's): nothing paid is lost to the chasm
    if (world?.rift) for (let i = loose.length - 1; i >= 0; i--) { const l = loose[i]; if (l.paid && l.mode !== 'pay' && world.rift.in(l.x, l.z) > 0) { loose.splice(i, 1); stick(l.kind, l.seed); } }
    world = w; band = index;
    for (let i = loose.length - 1; i >= 0; i--) if (loose[i].mode !== 'pay') loose.splice(i, 1);
    placedAt.length = 0; placedGone.length = 0;
    for (const p of layBand(w, index, seed, avoid)) { const l = { ...p, vx: 0, vy: 0, vz: 0, spin: 0, mode: 'lie', t: 0, wait: 0, settle: 'lie', life: Infinity, seed: lay(), placed: true, idx: placedAt.length }; placedAt.push({ ...l }); placedGone.push(-1); loose.push(l); }
  }
  // ---- the descent (main.js). The band's own discs, lying in its ruins, come back where they lay a while after they were taken (`respawn`: those taken
  // more than `after` seconds ago, where ok(x, z) allows: out of the fish's sight); the coat dropped as a heap where the fish died (`drop`, `heap`), which
  // is taken back by swimming over it as any disc is; and the heap forgotten (`clearHeap`: a second death, or the band left)
  const placedAt = [], placedGone = [];
  // (the caller keeps the time: `due(i)` says whether the i-th, taken, may come back now; the band's own clock is main.js's, which runs while the band is played)
  function respawn(due, ok = () => true) {
    let n = 0;
    for (let i = 0; i < placedAt.length; i++) { if (placedGone[i] < 0 || !due(i) || !ok(placedAt[i].x, placedAt[i].z)) continue;
      placedGone[i] = -1; loose.push({ ...placedAt[i], t: 0, painted: -1, paintedMesh: null }); n++; }
    return n;
  }
  const isGone = (i) => placedGone[i] >= 0;
  function drop() { landAll(); const kinds = coat.map((d) => d.kind); coat.length = 0; repaint(); coatMesh.count = 0; return kinds; }
  function heap(x, z, kinds) {
    clearHeap(); const H = DISCS.heap, y0 = world ? world.drawn(x, z) + 0.03 : 0;
    kinds.forEach((kind, i) => { const a = i * 2.39996, r = H.spread * Math.sqrt((i + 0.5) / Math.max(1, kinds.length)), layer = Math.floor(i / H.layer);
      const hx = x + Math.sin(a) * r, hz = z + Math.cos(a) * r, y = (world ? world.drawn(hx, hz) + 0.03 : y0) + Math.max(0, H.high - r * H.high / H.spread) * (layer > 0 ? 1 : 0.4);
      loose.push({ kind, x: hx, y, z: hz, vx: 0, vy: 0, vz: 0, yaw: a * 1.7, tip: ((i * 37) % 10 - 5) * 0.06, spin: 0, mode: 'lie', t: 0, wait: 0, settle: 'lie', life: Infinity, seed: ((i * 0.6180339) % 1), heap: true }); });
    return kinds.length;
  }
  function clearHeap() { for (let i = loose.length - 1; i >= 0; i--) if (loose[i].heap && loose[i].mode !== 'pull') loose.splice(i, 1); }
  const heapLeft = () => { let n = 0; for (const l of loose) if (l.heap && l.mode !== 'pull') n++; return n; };

  // ---- paid out where something happened: n discs of this band's kinds burst up from (x, y, z), to settle and lie where they land
  function burst(x, y, z, n, kinds = null) {
    const B = DISCS.burst;
    for (let i = 0; i < n; i++) { const a = lay() * TAU, sp = lerp(B.speed[0], B.speed[1], lay());
      spawn(kinds ? kinds[i % kinds.length] : kindFor(band, lay()), x, y, z, Math.sin(a) * sp, lerp(B.up[0], B.up[1], lay()), Math.cos(a) * sp, 'lie', { paid: true }); }
  }

  // ---- the offering's discs, thrown up over the rift from (x, y, z): DISCS.offering
  function offering(x, y, z, n) {
    const O = DISCS.offering;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU + lay() * 0.9, sp = lerp(O.out[0], O.out[1], lay());
      spawn(kindFor(band, lay()), x, y, z, Math.sin(a) * sp, lerp(O.up[0], O.up[1], lay()), Math.cos(a) * sp, 'drift', { offer: true, wait: O.wait, life: O.life }); }
  }

  // ---- off the body, into the water: a bite (joint: where it landed, as rig.joints counts, 1 the first spine bone; keep: segments the body
  // keeps). Returns how many went
  const _o = new THREE.Vector3();
  function knock(list, why) {
    const B = DISCS.bite; refresh();
    for (const d of list) { const i = coat.indexOf(d); if (i < 0) continue; coat.splice(i, 1);
      let x, y, z; if (onBody({ ...d, pop: 0 }, _w)) { _wp.setFromMatrixPosition(_w); x = _wp.x; y = _wp.y; z = _wp.z; _o.set(0, 1, 0).applyMatrix4(_m.extractRotation(_w)).normalize(); }
      else { const j = hooks.rig.joints[Math.min(d.seg + 1, hooks.rig.joints.length - 1)]; x = j.x; y = j.y; z = j.z; _o.set(lay() - 0.5, 1, lay() - 0.5).normalize(); }
      const sp = lerp(B.speed[0], B.speed[1], lay());
      spawn(d.kind, x, y, z, _o.x * sp + (lay() - 0.5), _o.y * sp * 0.5 + B.up * lay(), _o.z * sp + (lay() - 0.5), 'drift', { why }); }
    repaint(); stats.lost += list.length;
    return list.length;
  }
  function bite(joint, keep) {
    landAll(); // a disc on its way to the body lands first, and is then a disc on the coat like any other
    if (!coat.length) return 0;
    const B = DISCS.bite, at = Number.isFinite(joint) ? clamp(joint - 1, 0, hooks.segs() - 1) : hooks.segs() - 1;
    const by = coat.map((d) => ({ d, far: Math.abs(d.seg + d.t - at - 0.5) })).sort((a, b) => a.far - b.far);
    const least = Math.ceil(coat.length * B.least);
    const off = by.filter((x, i) => x.d.seg >= keep || x.far <= B.near || i < least).map((x) => x.d);
    const n = knock(off, 'bite');
    if (n) hooks.said?.('scatter');
    return n;
  }
  function scatterAll() { landAll(); return knock([...coat], 'end'); }

  // ---- paying: n discs fly off the body to `to(i)` (a place in the world for the i-th), and are gone there. Returns false if there are not n
  function take(n, to) {
    if (coat.length < n) return false;
    refresh();
    const P = DISCS.pay2, list = coat.splice(coat.length - n, n); // the last taken go first
    list.forEach((d, i) => { const ok = onBody({ ...d, pop: 0 }, _w); if (ok) _wp.setFromMatrixPosition(_w); else _wp.copy(hooks.rig.joints[1] || hooks.rig.pos);
      const dest = to ? to(i) : _wp.clone().add(new THREE.Vector3(0, 2, 0));
      loose.push({ kind: d.kind, x: _wp.x, y: _wp.y, z: _wp.z, vx: 0, vy: 0, vz: 0, yaw: lay() * TAU, tip: 0, spin: 9, mode: 'pay', t: -(i / Math.max(1, n - 1)) * P.spread, from: _wp.clone(), to: dest, wait: 9, settle: 'gone', life: Infinity, seed: lay() }); });
    repaint(); stats.paid += n;
    return true;
  }
  // into the coat at once (testing tools; a later sale): n discs, of one kind or of this band's
  function give(n, kind = null) { for (let i = 0; i < n; i++) { const d = layOn({ kind: kind || kindFor(Math.max(0, band), lay()), pop: 0 }, hooks.segs()); coat.push(d); } }

  // ---- the magnet (DISCS.magnet). Its strength, read through one hook: hooks.magnet() returns multipliers { range, pull } (1 and 1 if it
  // says nothing). A shell perk that pulls discs harder only has to make that hook return bigger numbers (main.js, discMagnet)
  function magnetNow() { const m = hooks.magnet?.() || {}; return { range: Math.max(0.05, +m.range || 1), pull: Math.max(0.05, +m.pull || 1) }; }
  // a loose disc leaves its place and flies to the body (caught by joint `at`, rig.joints' count): its place on the coat is chosen now (in the
  // scattered coat the nearest of three to the joint that caught it, so it flies to the part of the body that drew it), and it lands no sooner
  // than `gap` after the one before it
  function launch(l, at, pullK, most = DISCS.magnet.most) {
    const M = DISCS.magnet, segs = hooks.segs();
    let d = null;
    if (style === 'scattered') { let far = 1e9; for (let k = 0; k < 3; k++) { const c = scatterOn({ kind: l.kind, seed: l.seed }, segs), f = Math.abs(c.seg + c.t - (at - 1)); if (f < far) { far = f; d = c; } } }
    else { let n = 0; for (const o of loose) if (o.mode === 'pull') n++; d = laidAt({ kind: l.kind, seed: l.seed }, coat.length + n, coat.length + n + 1, segs); }
    d.style = style;
    refresh(); const wrap = hooks.wrap || ((v) => v);
    let tx = l.x, ty = l.y, tz = l.z; if (onBody({ ...d, pop: 0 }, _w)) { _wp.setFromMatrixPosition(_w); tx = l.x + wrap(_wp.x - l.x); ty = _wp.y; tz = l.z + wrap(_wp.z - l.z); }
    const dist = Math.hypot(tx - l.x, ty - l.y, tz - l.z);
    let arrive = clock + clamp((M.time[0] + M.time[1] * dist) / pullK, M.fewest, most);
    if (arrive < lastLand + M.gap) arrive = Math.min(lastLand + M.gap, clock + most);
    lastLand = Math.max(lastLand, arrive);
    const sign = l.seed < 0.5 ? -1 : 1;
    l.fly = { d, t0: clock, T: Math.max(1e-3, arrive - clock), x0: l.x, y0: l.y, z0: l.z, tx, ty, tz, sign, regain: l.settle === 'drift' && !l.offer };
    if (l.placed && Number.isInteger(l.idx) && placedGone[l.idx] < 0) placedGone[l.idx] = clock; // (the descent: it comes back where it lay, `respawn`)
    if (l.heap) stats.heaped = (stats.heaped || 0) + 1;
    l.mode = 'pull'; l.vx = l.vy = l.vz = 0; l.spin = M.spin * sign; l.landed = false; l.painted = -1;
  }
  // a disc that has flown to the body is on the coat (it counts from now: for the crabs' table, the octopus's fee, the Keeper's stone)
  function land(i) { const l = loose[i]; loose.splice(i, 1); stick(l.kind, l.seed, l.fly.d); if (l.fly.regain) stats.regained++; }
  // every disc on its way to the body lands at once (a bite, a death, the band changing: none is lost or counted twice)
  function landAll() { for (let i = loose.length - 1; i >= 0; i--) if (loose[i].mode === 'pull') land(i); }

  // ---- every frame the dive is stepped
  const _v = new THREE.Vector3();
  function update(dt, { take: canTake = true, focus = null, time = 0, visible = true } = {}) {
    sharedTime.value = time;
    if (streakT > 0) streakT -= dt;
    clock += dt;
    const L = DISCS.loose, B = DISCS.bite, U = DISCS.burst, joints = hooks.rig.joints, wrap = hooks.wrap || ((d) => d), rift = world?.rift;
    // the magnet as it is now (range and pull multiply DISCS.magnet), and the body's box (round its first joint, the band's wrap allowed for)
    const mag = magnetNow(), R = DISCS.magnet.range * mag.range, H = DISCS.magnet.high * mag.range, iR2 = 1 / (R * R), iH2 = 1 / (H * H), c = joints[1] || joints[0];
    let bx0 = 0, bx1 = 0, bz0 = 0, bz1 = 0, by0 = 0, by1 = 0;
    for (let j = 1; j < joints.length; j++) { const p = joints[j], x = wrap(p.x - c.x), z = wrap(p.z - c.z), y = p.y - c.y;
      if (x < bx0) bx0 = x; else if (x > bx1) bx1 = x; if (z < bz0) bz0 = z; else if (z > bz1) bz1 = z; if (y < by0) by0 = y; else if (y > by1) by1 = y; }
    const rescue = (l) => { let near = 1e9, at = 1; for (let j = 1; j < joints.length; j++) { const p = joints[j], d = Math.hypot(wrap(l.x - p.x), wrap(l.z - p.z)); if (d < near) { near = d; at = j; } }
      if (near < DISCS.magnet.rescue) launch(l, at, Math.max(1, mag.pull), DISCS.magnet.far); };
    let refreshed = false;
    for (let i = loose.length - 1; i >= 0; i--) { const l = loose[i]; l.t += dt; if (l.wait > 0) l.wait -= dt;
      if (l.mode === 'pull') { // flying to the body: speeding up all the way, chasing its place on the body, on a slight arc; it lands when its time is up
        const F = l.fly, k = (clock - F.t0) / F.T;
        if (k >= 1) { land(i); continue; }
        if (!refreshed) { refresh(); refreshed = true; }
        if (onBody({ ...F.d, pop: 0 }, _w)) { _wp.setFromMatrixPosition(_w); F.tx = F.x0 + wrap(_wp.x - F.x0); F.ty = _wp.y; F.tz = F.z0 + wrap(_wp.z - F.z0); }
        const e = k * k, dx = F.tx - F.x0, dy = F.ty - F.y0, dz = F.tz - F.z0, far = Math.hypot(dx, dy, dz), bow = Math.sin(Math.PI * k) * far, h = Math.hypot(dx, dz) || 1;
        l.x = F.x0 + dx * e + (dz / h) * bow * DISCS.magnet.side * F.sign; l.z = F.z0 + dz * e - (dx / h) * bow * DISCS.magnet.side * F.sign; l.y = F.y0 + dy * e + bow * DISCS.magnet.arc;
        l.yaw += l.spin * dt; l.tip += l.spin * dt * 0.45;
        continue; }
      if (l.mode === 'fly' || l.mode === 'drift') {
        const O = l.offer ? DISCS.offering : null, drag = Math.exp(-(O ? O.drag : l.mode === 'drift' ? B.drag : U.drag) * dt), sink = O ? (l.t < O.hang ? O.sink : O.down) : B.sink;
        l.vx *= drag; l.vz *= drag; l.vy = l.mode === 'drift' ? -sink + (l.vy + sink) * drag : l.vy - U.fall * dt; // after a bite it slows to a sinking drift (the offering's hang, then go down); a burst falls
        l.x += l.vx * dt; l.y += l.vy * dt; l.z += l.vz * dt; l.yaw += l.spin * dt * 0.3; l.tip += l.spin * dt * 0.21; l.spin *= Math.exp(-dt * 0.8);
        const floor = world ? world.drawn(l.x, l.z) + 0.03 : -1e9;
        if (l.y < floor) { l.y = floor; l.vx = l.vy = l.vz = 0; l.tip = (l.seed - 0.5) * 0.3; l.spin = 0; if (l.settle === 'lie') l.mode = 'lie'; else { l.mode = 'drift'; l.landed = true; } }
        if (l.settle === 'drift' && l.t > l.life) { loose.splice(i, 1); continue; }
      } else if (l.mode === 'pay') { if (l.t >= DISCS.pay2.time) { loose.splice(i, 1); continue; } }
      if (!canTake || l.wait > 0 || l.mode === 'pay') continue;
      // the magnet: only a disc inside the body's box, widened by the reach, is measured against each joint (an ellipsoid round each)
      const ox = wrap(l.x - c.x), oz = wrap(l.z - c.z), oy = l.y - c.y;
      if (ox > bx1 + R || ox < bx0 - R || oz > bz1 + R || oz < bz0 - R || oy > by1 + H || oy < by0 - H) {
        if (l.paid && rift && rift.in(l.x, l.z) > 0) rescue(l); // paid out and fallen into the rift: it comes to the fish from farther
        continue; }
      let best = 1, at = -1;
      for (let j = 1; j < joints.length; j++) { const p = joints[j], dx = wrap(l.x - p.x), dz = wrap(l.z - p.z), dy = l.y - p.y, q = (dx * dx + dz * dz) * iR2 + dy * dy * iH2; if (q < best) { best = q; at = j; } }
      if (at > 0) launch(l, at, mag.pull);
      else if (l.paid && rift && rift.in(l.x, l.z) > 0) rescue(l);
    }
    // the loose discs, drawn
    let n = 0; const fx = focus?.x ?? 0, fz = focus?.z ?? 0, view2 = L.view * L.view;
    for (const l of loose) { if (n >= L.most) break;
      let x = l.x, y = l.y, z = l.z, s = L.size;
      if (l.mode === 'pay') { const k = clamp(l.t / DISCS.pay2.time, 0, 1), e = k * k * (3 - 2 * k); if (k <= 0) continue; x = lerp(l.from.x, l.to.x, e); y = lerp(l.from.y, l.to.y, e) + Math.sin(Math.PI * e) * 1.2; z = lerp(l.from.z, l.to.z, e); s = lerp(DISCS.coat.size, L.size * 0.8, e) * (k > 0.85 ? (1 - k) / 0.15 : 1); l.yaw += dt * 9; }
      if (l.mode === 'pull') { const k = clamp((clock - l.fly.t0) / l.fly.T, 0, 1); s = lerp(L.size, DISCS.coat.size, k * k); }
      x = fx + wrap(x - fx); z = fz + wrap(z - fz); if ((x - fx) ** 2 + (z - fz) ** 2 > view2) continue;
      if (l.settle === 'drift') { const fade = l.offer ? DISCS.offering.fade : B.fade, left = l.life - l.t; if (left < fade) s *= Math.max(0.05, left / fade); if (!l.offer && left < B.fade && Math.floor(l.t * 8) % 2 === 0) s *= 0.75; } // (the offering's sink away unflickering: they are seen going down)
      _e.set(l.tip, l.yaw, l.tip * 0.6); _q.setFromEuler(_e); _p.set(x, y + (l.mode === 'lie' || l.landed ? 0.006 * s / L.size : 0), z); _s.setScalar(s);
      _w.compose(_p, _q, _s); looseMesh.setMatrixAt(n, _w);
      if (l.painted !== n || l.paintedMesh !== looseMesh) { paint(looseMesh, n, l.kind, l.seed * 3, l.seed, l.heap ? DISCS.heap.glint : l.mode === 'lie' ? 0.06 : 0); l.painted = n; l.paintedMesh = looseMesh; looseMesh.userData.dirty = true; }
      n++; }
    // a disc that was not drawn this frame must be painted again when it is
    for (const l of loose) if (l.painted >= n) l.painted = -1;
    looseMesh.count = n; looseMesh.instanceMatrix.needsUpdate = true; if (looseMesh.userData.dirty) { dirty(looseMesh); looseMesh.userData.dirty = false; }
    drawCoat(dt, visible);
  }
  function reset() { placedAt.length = 0; placedGone.length = 0; style = 'scattered'; coat.length = 0; loose.length = 0; clock = 0; lastLand = -1; band = -1; Object.assign(stats, { found: 0, lost: 0, regained: 0, paid: 0 }); lay = rng(90210); streak = 0; streakT = 0; coatMesh.count = 0; looseMesh.count = 0; }
  // for the checks and the testing tools: what is where
  const debug = {
    coat, loose, stats, coatMesh, looseMesh,
    lying: () => loose.filter((l) => l.mode === 'lie').length,
    flying: () => loose.filter((l) => l.mode === 'pull').length, landAll, magnet: () => magnetNow(),
    drifting: () => loose.filter((l) => l.mode === 'drift' || (l.mode === 'fly' && l.settle === 'drift')).length,
    near(x, z, r) { const wrap = hooks.wrap || ((d) => d); return loose.filter((l) => l.mode !== 'pay' && Math.hypot(wrap(l.x - x), wrap(l.z - z)) < r); },
  };
  return { get count() { return coat.length; }, get drawn() { return coatMesh.count; }, get style() { return style; }, restyle, layOn, relay, fit, enter, burst, offering, bite, scatterAll, take, give, update, reset, debug, stick, respawn, isGone, drop, heap, clearHeap, get heapLeft() { return heapLeft(); }, get clock() { return clock; }, placedLeft: () => placedGone.filter((t) => t < 0).length, placedCount: () => placedAt.length,
    material: mat, dispose() { scene.remove(coatMesh, looseMesh); coatMesh.geometry.dispose(); looseMesh.geometry.dispose(); mat.dispose(); } };
}

// ================================================================ the price on the crabs' table, without words
// A ring of disc outlines laid on the table, one for each disc the next shell costs, filled with a disc for each one the fish carries; when it
// carries enough, every disc on the table glows and breathes. `refuse()` makes the empty outlines blink: the fish asked with too few.
// parent: the group to add to; at: the table top's middle { x, y, z }; r: the table's radius; mat: the discs' material (createDiscs().material)
export const BOARD = { most: 64, step: 0.115, inner: 7, size: 0.075, ring: '#f4ead2', ringOpacity: 0.55, blink: 1.1, breathe: 2.4, glow: 0.35 };
export function createBoard(parent, at, r, mat, keep = null) {
  const B = BOARD, slots = [];
  for (let i = 0; slots.length < B.most && i < 400; i++) { const a = i * 2.39996, d = B.step * Math.sqrt(i + B.inner), x = at.x + Math.sin(a) * d, z = at.z + Math.cos(a) * d; if (d > r - B.size) break;
    if (keep && Math.hypot(x - keep.x, z - keep.z) < keep.r) continue; slots.push([x, z, a]); } // a sunflower's spiral, from round the middle out, clear of what stands on the table
  const ringGeo = new THREE.RingGeometry(0.78, 1, 8, 1, Math.PI / 8); ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({ color: B.ring, transparent: true, opacity: B.ringOpacity, depthWrite: false, side: THREE.DoubleSide });
  const rings = new THREE.InstancedMesh(ringGeo, ringMat, slots.length); rings.frustumCulled = false; rings.renderOrder = 3;
  const discs = discMesh(slots.length, mat);
  parent.add(rings, discs);
  const st = { price: 0, have: 0, blink: 0, can: false, shown: true };
  const _mm = new THREE.Matrix4(), _pp = new THREE.Vector3(), _qq = new THREE.Quaternion(), _ss = new THREE.Vector3();
  function set(price, have, kinds = null) {
    price = Math.min(price, slots.length); st.price = price; st.have = have; st.kinds = kinds; st.can = have >= price && price > 0;
    let nr = 0, nd = 0;
    for (let i = 0; i < price; i++) { const [x, z, a] = slots[i];
      if (i < have) { _qq.setFromAxisAngle(new THREE.Vector3(0, 1, 0), a); _pp.set(x, at.y + 0.012, z); _ss.setScalar(B.size); _mm.compose(_pp, _qq, _ss); discs.setMatrixAt(nd, _mm); paint(discs, nd, kinds ? kinds[i % kinds.length] : 'copper', i * 0.13, i * 0.37, 0); nd++; }
      else { _qq.identity(); _pp.set(x, at.y + 0.006, z); _ss.setScalar(B.size * 1.05); _mm.compose(_pp, _qq, _ss); rings.setMatrixAt(nr++, _mm); } }
    rings.count = nr; discs.count = nd; rings.instanceMatrix.needsUpdate = true; dirty(discs);
  }
  return {
    get state() { return st; }, slots: slots.length, size: B.size, rings, discs, // (rings, discs: the two draws, for the Mason's stone's own looks, slablook.js)
    slotAt: (i) => slots[i % slots.length], set,
    refuse() { st.blink = B.blink; },
    show(on) { st.shown = on; rings.visible = discs.visible = on; },
    update(dt, t) {
      if (st.blink > 0) st.blink = Math.max(0, st.blink - dt);
      ringMat.opacity = B.ringOpacity * (st.blink > 0 ? (Math.floor(st.blink * 8) % 2 ? 1.6 : 0.25) : 1);
      ringMat.color.set(st.blink > 0 ? '#ffb3a0' : B.ring);
      const g = discs.geometry.attributes.aLook, k = st.can ? B.glow * (0.55 + 0.45 * Math.sin(t * B.breathe)) : 0;
      for (let i = 0; i < discs.count; i++) g.array[i * 4 + 3] = k; g.needsUpdate = true;
    },
    dispose() { parent.remove(rings, discs); ringGeo.dispose(); ringMat.dispose(); discs.geometry.dispose(); rings.dispose(); discs.dispose(); }, // (the instanced meshes' own buffers too: they were left on the GPU, qa9)
  };
}
