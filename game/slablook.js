// The look of the discs on the Mason's stone (the owner's play of 30 Nov - 1 Dec: 'Discs on the pattern slab look like real money. The discs laid
// out on the stone pattern slab look like coins you can pick up (breaks the rule "anything that looks interactive must be interactive")').
// The stone (bribe.js) shows its price as places on its dark slate top (createBoard in discs.js): one place a disc of the price, an empty place a
// pale outline, a filled place one for each disc the fish carries. The filled places were drawn as real coins: the game's coin model, its material,
// its glint, raised off the slate, and half as big again as a disc lying on the bed. They cannot be taken. Three other ways to draw a filled place,
// behind the Workbench's `Slab discs: mosaic / ghost / engraved / as before` (kept in localStorage['oarfish.slablook'], live):
//   MOSAIC   (the owner's direction, the default) an inlay flush with the slate: no height, no side, no shadow, no glint, shaded flat as the slate is;
//            stone-toned (the slate's colour moved `toward` the disc's metal), with a thin rim in the disc's own colour so the material still reads.
//   GHOST    pale flat discs hovering a hand's width over the slate, see-through, each fading slowly in and out out of step with its neighbours
//            (`period` 3 to 5 s, never under `low`); worked out in the shader from the time, nothing written a frame. Reduced motion: steady at `calm`.
//   ENGRAVED outlines cut into the slate: a dark line with a lighter lip, the disc's kind told by a few small cut pips in the middle (`pips`).
//   BEFORE   the real coins, as before.
// What does not change in any look: the empty places (the pale outlines, which blink on a refusal), how many places and which are filled, the
// breathing when the fish carries the price (the inlay's rim, the ghost's and the lip's light breathe instead of the coins'), and the stone's offer.
// The discs PAID onto the stone are real coins (they fly off the body and lie there until the Mason takes them up into his mouth): bribe.js asks
// for the real look while it is paid, in every look. Only the Mason's stone uses this: the crabs' table and the octopus's hoard draw their price
// with createBoard as before.
import * as THREE from 'three';
import { MATERIALS } from './discs.js';

export const SLABLOOK = {
  looks: ['mosaic', 'ghost', 'engraved', 'before'], key: 'oarfish.slablook',
  names: { mosaic: 'mosaic', ghost: 'ghost', engraved: 'engraved', before: 'as before' },
  slate: '#5f5a53', // the slate's own colour (bribe.js draws its top this colour)
  // mosaic: the inlay's fill is the slate moved `toward` the disc's face colour; its rim (inner radius `rim` of the place's) in the face colour
  // moved `rimTone` back toward the slate; `lift`: over the slate (model units: the stone is drawn twice its size), with a polygon offset
  mosaic: { toward: 0.3, rim: 0.8, rimTone: 0.1, fill: 0.92, lift: 0.0015, glow: '#fff1cf', breathe: 0.55 },
  // ghost: `hover` over the slate (model units: 0.05 is 0.1 m, a hand's width); `pale`: how far toward white the disc's colour goes; opacity
  // between `low` and `high`, a cycle of `period` seconds (each place its own within it, and its own phase); `calm` under reduced motion
  ghost: { hover: 0.05, pale: 0.7, low: 0.32, high: 0.72, period: [3, 5], calm: 0.55, glow: 0.35 },
  // engraved: the cut line (radii of the place's), its colour; the lip just outside it, lighter; the pips (radius, how far out from the middle) by kind
  engraved: { line: [0.74, 0.92], lip: [0.92, 1.04], dark: '#2a2723', light: '#8f887c', pip: 0.13, out: 0.4, lift: 0.0015, glow: '#fff1cf', breathe: 0.6,
    pips: { copper: 1, pearl: 2, coral: 3, silver: 4, jade: 5, glass: 6, gold: 7 } },
};

const read = () => { try { const v = JSON.parse(localStorage.getItem(SLABLOOK.key)); return SLABLOOK.looks.includes(v) ? v : SLABLOOK.looks[0]; } catch { return SLABLOOK.looks[0]; } };
export const slabLook = {
  look: read(),
  set(v) { if (!SLABLOOK.looks.includes(v)) return this.look; this.look = v; try { localStorage.setItem(SLABLOOK.key, JSON.stringify(v)); } catch { /* a convenience only */ } return v; },
  next() { return this.set(SLABLOOK.looks[(SLABLOOK.looks.indexOf(this.look) + 1) % SLABLOOK.looks.length]); },
  name() { return SLABLOOK.names[this.look]; },
};

const flatRing = (a, b) => { const g = new THREE.RingGeometry(a, b, 8, 1, Math.PI / 8); g.rotateX(-Math.PI / 2); return g; }; // (the empty places' own octagon, turned as theirs)
const flatDisc = (r, n = 8) => { const g = new THREE.CircleGeometry(r, n, Math.PI / 8); g.rotateX(-Math.PI / 2); return g; };

// The filled places in the three looks, for one board (createBoard) in `parent` (the board's own group), its slate at `at` (model units).
// sync(board, real, t, dt): called each frame after board.update; draws the filled places in the chosen look (or leaves the board's real coins shown
// when `real` or the look is 'before'). Nothing is made a frame: the instances are written only when what is filled changes, or the look.
export function createSlabPattern(parent, board, at) {
  const S = SLABLOOK, M = S.mosaic, G = S.ghost, E = S.engraved, size = board.size, most = board.slots, owned = [];
  const own = (o) => { owned.push(o); return o; };
  const inst = (geo, mat, n, order = 0) => { const m = new THREE.InstancedMesh(own(geo), own(mat), n); m.count = 0; m.frustumCulled = false; m.castShadow = false; m.receiveShadow = true; m.renderOrder = order; m.visible = false; parent.add(m); owned.push({ dispose: () => { parent.remove(m); m.dispose(); } }); return m; };
  const offset = { polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4 };
  // mosaic: the fill and the rim (lit as the slate is, flat; colour per place)
  const fill = inst(flatDisc(M.fill), new THREE.MeshLambertMaterial({ flatShading: true, ...offset }), most, 1);
  const rimMat = new THREE.MeshLambertMaterial({ flatShading: true, emissive: M.glow, emissiveIntensity: 0, ...offset });
  const rim = inst(flatRing(M.rim, 1), rimMat, most, 1);
  // engraved: the cut line, its lip, the pips
  const lipMat = new THREE.MeshLambertMaterial({ color: E.light, flatShading: true, emissive: E.glow, emissiveIntensity: 0, ...offset });
  const line = inst(flatRing(E.line[0], E.line[1]), new THREE.MeshLambertMaterial({ color: E.dark, flatShading: true, ...offset }), most, 1);
  const lip = inst(flatRing(E.lip[0], E.lip[1]), lipMat, most, 1);
  const pips = inst(flatDisc(E.pip, 6), new THREE.MeshLambertMaterial({ color: E.dark, flatShading: true, ...offset }), most * 7, 1);
  // ghost: pale see-through discs; each place's opacity from the time in the shader (aWave: phase, rate)
  const uTime = { value: 0 }, uMotion = { value: 1 }, uGlow = { value: 0 };
  const ghostMat = new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, depthWrite: false, side: THREE.DoubleSide });
  ghostMat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, { uTime, uMotion, uGlow, uLow: { value: G.low }, uHigh: { value: G.high }, uCalm: { value: G.calm } });
    sh.vertexShader = `attribute vec2 aWave; varying float vFade;\nuniform float uTime; uniform float uMotion; uniform float uLow; uniform float uHigh; uniform float uCalm;\n${sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n  vFade = mix(uCalm, mix(uLow, uHigh, 0.5 + 0.5 * sin(uTime * aWave.y + aWave.x)), uMotion);')}`;
    sh.fragmentShader = `varying float vFade; uniform float uGlow;\n${sh.fragmentShader.replace('vec4 diffuseColor = vec4( diffuse, opacity );',
      'vec4 diffuseColor = vec4( min(vec3(1.0), diffuse + uGlow), opacity * min(1.0, vFade + uGlow * 0.5) );')}`;
  };
  ghostMat.customProgramCacheKey = () => 'slabghost1';
  const ghostGeo = flatDisc(0.92), wave = new THREE.InstancedBufferAttribute(new Float32Array(most * 2), 2); ghostGeo.setAttribute('aWave', wave);
  const ghost = inst(ghostGeo, ghostMat, most, 4);
  for (let i = 0; i < most; i++) { const p = G.period[0] + (G.period[1] - G.period[0]) * ((i * 0.618034) % 1); wave.array[i * 2] = (i * 2.39996 * 1.7) % (Math.PI * 2); wave.array[i * 2 + 1] = (Math.PI * 2) / p; } // each place its own phase and its own period (the golden angle: neighbours on the spiral are out of step)
  wave.needsUpdate = true;
  const looks = { mosaic: [fill, rim], ghost: [ghost], engraved: [line, lip, pips] }, all = [fill, rim, line, lip, pips, ghost];
  const calm = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const slate = new THREE.Color(S.slate), c = new THREE.Color(), face = new THREE.Color(), white = new THREE.Color('#ffffff'), _b = new THREE.Color();
  const _m = new THREE.Matrix4(), _p = new THREE.Vector3(), _q = new THREE.Quaternion(), _s = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const mix = (a, b, t) => c.copy(a).convertLinearToSRGB().lerp(_b.copy(b).convertLinearToSRGB(), t).convertSRGBToLinear(); // (mixed as the colours are seen, not in light: in light the bright metal would win)
  const put = (mesh, n, x, y, z, r, a = 0) => { _q.setFromAxisAngle(Y, a); _m.compose(_p.set(x, y, z), _q, _s.setScalar(r)); mesh.setMatrixAt(n, _m); };
  const was = { look: null, price: -1, have: -1, kinds: null, real: null };
  const state = { look: null, drawn: 0, real: false, shown: false };
  function build(look, price, have, kinds) {
    let nf = 0, np = 0;
    for (let i = 0; i < Math.min(price, have); i++) { const [x, z] = board.slotAt(i), kind = (kinds && kinds.length ? kinds[i % kinds.length] : 'copper'), K = MATERIALS[kind] || MATERIALS.copper; face.set(K.face);
      if (look === 'mosaic') { put(fill, nf, x, at.y + M.lift, z, size); fill.setColorAt(nf, mix(slate, face, M.toward)); put(rim, nf, x, at.y + M.lift * 1.3, z, size); rim.setColorAt(nf, mix(face, slate, M.rimTone)); }
      else if (look === 'ghost') { put(ghost, nf, x, at.y + G.hover, z, size); ghost.setColorAt(nf, mix(face, white, G.pale)); }
      else if (look === 'engraved') { put(line, nf, x, at.y + E.lift, z, size); put(lip, nf, x, at.y + E.lift * 0.8, z, size);
        const n = E.pips[kind] || 1; for (let k = 0; k < n; k++) { const a = n === 1 ? 0 : (k / (n === 7 ? 6 : n)) * Math.PI * 2, d = n === 1 || (n === 7 && k === 6) ? 0 : E.out * size; put(pips, np++, x + Math.sin(a) * d, at.y + E.lift * 1.3, z + Math.cos(a) * d, size); } }
      nf++; }
    for (const m of all) { m.count = 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    for (const m of looks[look] || []) m.count = m === pips ? np : nf;
    state.drawn = nf;
  }
  function sync(t, real = false) {
    const st = board.state, look = slabLook.look, mine = st.shown && !real && look !== 'before';
    board.discs.visible = st.shown && !mine; // the real coins: as before, or paid
    for (const m of all) m.visible = mine && (looks[look] || []).includes(m);
    state.look = look; state.real = real; state.shown = st.shown;
    if (mine && (was.look !== look || was.price !== st.price || was.have !== st.have || was.kinds !== st.kinds)) { build(look, st.price, st.have, st.kinds); Object.assign(was, { look, price: st.price, have: st.have, kinds: st.kinds }); }
    if (!mine) was.look = null;
    // the breathing when the price is carried (the coins' own glow, as before, in each look's own way); the ghost's fade
    const k = st.can ? 0.55 + 0.45 * Math.sin(t * 2.4) : 0; // (BOARD.breathe)
    rimMat.emissiveIntensity = k * M.breathe; lipMat.emissiveIntensity = k * E.breathe; uGlow.value = k * G.glow;
    uTime.value = t % 3600; uMotion.value = calm.matches ? 0 : 1;
  }
  // for the checks: the opacity of place i at time t, as the shader works it out
  const fade = (i, t) => calm.matches ? G.calm : G.low + (G.high - G.low) * (0.5 + 0.5 * Math.sin((t % 3600) * wave.array[i * 2 + 1] + wave.array[i * 2]));
  function dispose() { for (const o of owned) o.dispose?.(); }
  return { sync, dispose, state, meshes: { fill, rim, line, lip, pips, ghost }, fade, get calm() { return calm.matches; } };
}
