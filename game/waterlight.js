// Water light: a trial behind a Workbench switch (the owner asked whether the game can afford better light, 'how the light is spreading').
// Three cheap effects that hold each other up, all inside the materials the game already draws: no pass over the whole screen, no render
// target, no extra draw. One patch, laid on every material of the dive's scene that takes the band's fog, through its onBeforeCompile:
//   CAUSTICS   the moving net of light that the waves throw on whatever faces up: the bed, stone, the tops of creatures. Two drifting layers
//              of a warped grid of ridges, in world x and z, averaged and sharpened (bright where they cross); the light is gathered into the
//              lines from the cells between them, so on the whole nothing is brighter. Strongest on the 1st band, about
//              half on the 2nd, a trace on the 3rd, none below. It weakens with depth below the band's shelf (the rift's bottom, a basin), it is
//              cut by the sun's shadow where a surface has one (an overhang), and it fades out with distance before it could shimmer. It drifts
//              (a second or more for a line to pass a point): nothing flashes.
//   COLOUR LOST  water takes red first: with distance from the camera past the first few metres (and a little more on a deeper band) a
//              surface's colour goes toward the band's water colour, red soonest, then green, so far things go blue-green before the fog has
//              them. Only the hue: the colour it goes to is the water's at the surface's own brightness, so nothing is darkened by it and how
//              well a thing stands out in light and dark is left to the fog, as today. The fish keeps most of
//              its pink (its materials take a fifth of it), and so do the hunters (a red pack stays red); what is drawn for reading (rings, the gauge, the chips) is not touched at all.
//   FOG THAT KNOWS UP FROM DOWN  the fog's colour is lighter toward the surface, darker toward the bed and darkest over the rift, by the
//              direction looked in. The fog's distances are not touched (so how far is seen is the same), and the colour comes back to the
//              band's own fog colour as the fog closes: a thing wholly in the fog is exactly the colour it is today, the colour of the water
//              behind it, so nothing hidden today shows, and the bed's far edge still melts into the water as before.
//   SKY AND BED LIGHT  (the second batch) light from above, blue-ish, the band's water toward its sky, on what faces up, and a soft warm bounce
//              from the bed (its sand) onto what faces down: undersides, bellies, the ceiling of an overhang. A hemisphere by the surface's own
//              (flat-shaded) normal, nothing on what faces sideways: so the facets keep their steps (each facet takes its own share by how far it
//              faces up or down, and the vertex colours' baked shading is multiplied, not replaced). Strongest where the band has light (1 and 2),
//              fading with the bands. Lit materials only.
//   RIM LIGHT  (the second batch) a thin lit edge on creatures only (the oarfish, every hunter, the keepers, the company): a Fresnel-like term by
//              the angle the surface is seen at, only on the facets seen almost edge on, tinted by the band's light, warmer on the fish. It is
//              there so a body stands out against dark water; it is light (the surface's own colour in it, under the fog like everything else),
//              not an outline. A material takes it by `userData.waterLightRim` (npc.js make() marks what every creature is built of; main.js
//              the fish's own, with `waterLightWarm`); stone, plants and the bed never have it.
// Off (as shipped for the trial), no material is touched: every shader is the one three.js makes today, byte for byte. On, a material gets the
// patch the first time it is drawn in the dive's scene (Material.onBeforeRender, below), and switching recompiles what is drawn (once).
// Every number per band is in WLIGHT.bands; the five Workbench dials scale the five effects (0 to 1.5, 1 as tuned).
// Kept in localStorage['oarfish.wlight']: { on, caus, loss, fog, sky, rim }.
import * as THREE from 'three';

export const WLIGHT = {
  key: 'oarfish.wlight',
  shipped: { on: false, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1 },
  dial: { min: 0, max: 1.5, step: 0.05 },
  // by band (FLOORS order). caus: how much of the sun's light the net gathers into its lines (times `gain`); loss: per metre, how fast red, green and blue go;
  // base: metres of water counted on top of the distance, for the band's depth (past `clear`); up: how far the fog goes toward the band's sky colour looking up;
  // down: how much darker it is looking down; rift: how much darker it is over the rift;
  // sky: the light from above on what faces straight up (times the surface's colour); bed: the bounce from the bed on what faces straight down;
  // rim: how bright the creatures' lit edge is (times the band's light colour, `rimLight`)
  bands: [
    { caus: 0.55, loss: [0.020, 0.0060, 0.0020], base: 0, up: 0.40, down: 0.40, rift: 0.50, sky: 0.16, bed: 0.20, rim: 1.0 },
    { caus: 0.28, loss: [0.024, 0.0075, 0.0025], base: 2, up: 0.36, down: 0.30, rift: 0.55, sky: 0.12, bed: 0.14, rim: 1.0 },
    { caus: 0.08, loss: [0.022, 0.0075, 0.0025], base: 4, up: 0.32, down: 0.24, rift: 0.60, sky: 0.06, bed: 0.06, rim: 1.1 },
    { caus: 0, loss: [0.016, 0.0060, 0.0020], base: 5, up: 0.28, down: 0.12, rift: 0.60, sky: 0.03, bed: 0.025, rim: 1.2 },
    { caus: 0, loss: [0.016, 0.0060, 0.0020], base: 6, up: 0.24, down: 0.12, rift: 0.60, sky: 0.02, bed: 0.015, rim: 1.3 },
  ],
  // the sky and bed light's two tones: from above, the band's water taken `toward` its sky colour; from below, the bed's sand (world.js `sandA`), warmed
  sky: { toward: 0.55 },
  bed: { colour: '#d6c49a' },
  // the rim: lit only on facets seen within `edge` of edge on (1 - cos of the angle to the eye, from `edge` to 1), squared; its colour the band's sky
  // colour taken `white` toward white; times the surface's own colour by `albedo` (1: wholly, light on a surface and not paint over it: a red pack stays
  // red, where a pale rim greyed it and read worse); `hold`: the share of it added after the fog, thinning more slowly in it (gone where the fog is whole,
  // so nothing hidden today shows); the fish's is `warm`; fish, hunters: their materials' own share of it (set with `near`, every half second)
  // groups: the library's groups (npc.js) whose components are creatures and take it; skip: components of those groups that are not a creature (the
  // fisherman's hook, the puffer's sand circle); bodyNot: components whose body is the bed (the burrow's sand: its goby and shrimp take it)
  rim: { edge: 0.4, white: 0.35, albedo: 1, hold: 1, fish: 0.5, hunters: 2, warm: '#ffdcae', groups: ['The oarfish', 'Company', 'Rivals', 'Hunters', 'Keepers of the rifts', 'The Sum', 'Not yet in the dive'], skip: ['hook', 'sandcircle'], bodyNot: ['burrow'] },
  caustics: {
    scale: 1.5, // the net's ridges per metre (1.5: a cell about two metres across)
    speed: 0.25, // how fast the warp drifts (radians a second)
    gain: 2.2, mean: 0.09, // the light it gives is taken from between its lines (mean: the net's average), so the bed is no brighter on the whole: the
    // sun's light gathered into lines, the cells between them a little darker (where the bed is already as bright as it can be drawn, that is what shows)
    colour: '#f2fff0', // the light's colour (a pale sun through green water)
    above: 2, // metres above the shelf (the band's spawn) where the light is whole; below that it weakens...
    fall: 0.045, // ...by this much a metre (the rift's bottom, 14 m down, keeps about half)
    far: 0.5, // fades out as the net's ridges get finer than this many pixels' worth (no shimmer far off)
  },
  hue: 0.6, // how much of the water's own colour a lost colour takes (the rest goes grey): all of it turned the sand a bright teal
  clear: 7, // metres of water that take nothing (a thing close by keeps its colours); the loss is counted from there
  fog: { from: 0.65 }, // the fog's colour goes back to the band's own as the fog thickens past this (its factor, 0 clear to 1 hidden)
  near: { fish: 0.2, hunters: 0.2 }, // how much of the colour loss the fish's own materials take, and the hunters' (a Humboldt squid's red is its
  // warning: measured, with all of it a red pack in Deep twilight was half as easy to tell from the bed at 25 m)
};

const lin = (hex) => new THREE.Color(hex); // (THREE.Color takes a hex in sRGB and keeps it linear, as the fog's colour is kept)
const BED = lin(WLIGHT.bed.colour);

// the uniforms every patched material shares (one set: the values are the band's, set each frame)
const U = {
  uWlTime: { value: 0 },
  uWlCaus: { value: new THREE.Vector4() }, // strength, the height where it is whole, fall a metre, the net's scale
  uWlCausCol: { value: lin(WLIGHT.caustics.colour) },
  uWlLoss: { value: new THREE.Vector4() }, // per metre r, g, b; metres for the band's depth
  uWlDeep: { value: new THREE.Color() }, // the colour lost toward (the fog's colour)
  uWlFog: { value: new THREE.Vector4() }, // up, down, rift, the fog factor from which it comes back to the band's own
  uWlUp: { value: new THREE.Color() }, // the colour toward the surface
  uWlRiftA: { value: new THREE.Vector4() }, // the rift's middle (the copy nearest the camera) x, z; across it nx, nz
  uWlRiftB: { value: new THREE.Vector4() }, // half its length, half its width, the shelf's height, 1 if there is a rift
  uWlSky: { value: new THREE.Color() }, // the light from above (its tone times the band's strength and the dial)
  uWlBed: { value: new THREE.Color() }, // the bounce from the bed
  uWlRim: { value: new THREE.Color() }, // the creatures' rim: its colour times the band's strength and the dial
  uWlRimWarm: { value: lin(WLIGHT.rim.warm) }, // what the fish's rim is multiplied by (warmer)
  uWlRimK: { value: new THREE.Vector3() }, // where the rim starts (rim.edge), how much of the surface's own colour is in it (rim.albedo), how much of it holds through the fog (rim.hold)
};

const VERT_PARS = 'varying vec3 vWlPos;\n';
const VERT = `
  vWlPos = transpose( mat3( viewMatrix ) ) * ( mvPosition.xyz - viewMatrix[ 3 ].xyz ); // (water light: where this is in the world)
`;
const FRAG_PARS = `uniform float uWlTime;
uniform vec4 uWlCaus;
uniform vec3 uWlCausCol;
uniform vec4 uWlLoss;
uniform vec3 uWlDeep;
uniform vec4 uWlFog;
uniform vec3 uWlUp;
uniform vec3 uWlSky;
uniform vec3 uWlBed;
uniform vec3 uWlRim;
uniform vec3 uWlRimWarm;
uniform vec3 uWlRimK;
vec3 wlRimL = vec3( 0.0 ); // (the part of the rim that holds through the fog: added after it)
uniform vec4 uWlRiftA;
uniform vec4 uWlRiftB;
uniform vec4 uWlOwn;
varying vec3 vWlPos;
float wlRidge( vec2 p, float t, float a, float s ) { // a warped grid of ridges: 1 on its lines, falling off between them
  vec2 q = mat2( cos( a ), sin( a ), -sin( a ), cos( a ) ) * p;
  q += 1.1 * sin( q.yx * 0.7 + vec2( t, -0.9 * t ) * s );
  vec2 k = abs( sin( q ) );
  return 1.0 - min( k.x, k.y );
}
`;
const CAUS = `
  { // water light: the caustics, on what faces up, cut by the sun's shadow
    vec3 wlN = inverseTransformDirection( normal, viewMatrix );
    vec2 wlP = vWlPos.xz * uWlCaus.w;
    float wlKeep = clamp( 1.0 - length( fwidth( wlP ) ) * ${WLIGHT.caustics.far.toFixed(3)} * 2.0, 0.0, 1.0 );
    float wlUpF = smoothstep( 0.25, 0.9, wlN.y ) * wlKeep;
    if ( wlUpF * uWlCaus.x > 0.0 ) { // (none on the deep bands, on what does not face up, or far off: skipped)
      float wlT = uWlTime * ${WLIGHT.caustics.speed.toFixed(3)};
      float wlC = 0.5 * ( wlRidge( wlP, wlT, 0.3, 1.0 ) + wlRidge( wlP * 1.27 + vec2( 3.1, -1.7 ), wlT, -0.9, -0.8 ) );
      wlC = wlC * wlC; wlC = wlC * wlC * wlC; // sharpened: bright where the two nets cross
      float wlDepth = exp( - max( uWlCaus.y - vWlPos.y, 0.0 ) * uWlCaus.z );
      outgoingLight *= 1.0 + uWlCausCol * ( ( wlC - ${WLIGHT.caustics.mean.toFixed(3)} ) * ${WLIGHT.caustics.gain.toFixed(2)} * uWlCaus.x * uWlOwn.y * wlUpF * wlDepth * wlShade );
    }
  }
`;
const SKYBED = `
  { // water light: the sky and the bed, by the facet's own normal: what faces up takes the sky, what faces down the bed's bounce, what faces
    // sideways nothing (so each facet takes its own share and the steps between them stay; times the surface's colour, so its baked shading stays)
    float wlNy = inverseTransformDirection( normal, viewMatrix ).y;
    outgoingLight += diffuseColor.rgb * ( uWlSky * max( wlNy, 0.0 ) + uWlBed * max( - wlNy, 0.0 ) );
  }
`;
const RIM = `
  if ( uWlOwn.z > 0.0 ) { // water light: the rim, on creatures only (their materials' own share), on the facets seen almost edge on
    float wlE = 1.0 - clamp( dot( normal, normalize( vViewPosition ) ), 0.0, 1.0 );
    float wlF = smoothstep( uWlRimK.x, 1.0, wlE ); wlF *= wlF;
    vec3 wlRl = uWlRim * mix( vec3( 1.0 ), uWlRimWarm, uWlOwn.w ) * ( uWlOwn.z * wlF ) * mix( vec3( 1.0 ), diffuseColor.rgb, uWlRimK.y );
    outgoingLight += wlRl * ( 1.0 - uWlRimK.z ); wlRimL = wlRl * uWlRimK.z;
  }
`;
const FOG = `
  { // water light: colour lost with distance (red first), then the fog, lighter up, darker down and over the rift
    vec3 wlRay = vWlPos - cameraPosition;
    float wlD = length( wlRay );
    vec3 wlTr = exp( - uWlLoss.xyz * ( max( wlD + uWlLoss.w, 0.0 ) * uWlOwn.x ) );
    float wlLum = dot( gl_FragColor.rgb, vec3( 0.2126, 0.7152, 0.0722 ) );
    vec3 wlTo = mix( vec3( wlLum ), uWlDeep * ( wlLum / max( dot( uWlDeep, vec3( 0.2126, 0.7152, 0.0722 ) ), 1e-3 ) ), ${WLIGHT.hue.toFixed(2)} ); // the water's colour (part of it) at this surface's own brightness:
    gl_FragColor.rgb = mix( wlTo, gl_FragColor.rgb, wlTr ); // the hue goes, red first; how light or dark it is stays (the fog does the rest, as today)
#ifdef USE_FOG
  #ifdef FOG_EXP2
    float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );
  #else
    float fogFactor = smoothstep( fogNear, fogFar, vFogDepth );
  #endif
    float wlY = wlRay.y / max( wlD, 1e-4 );
    vec3 wlFc = mix( fogColor, uWlUp, smoothstep( -0.05, 0.6, wlY ) * uWlFog.x ) * ( 1.0 - smoothstep( 0.05, -0.7, wlY ) * uWlFog.y );
    vec2 wlR = vWlPos.xz - uWlRiftA.xy;
    float wlAcross = abs( dot( wlR, uWlRiftA.zw ) ), wlAlong = abs( dot( wlR, vec2( -uWlRiftA.w, uWlRiftA.z ) ) );
    float wlOver = uWlRiftB.w * ( 1.0 - smoothstep( uWlRiftB.y, uWlRiftB.y + 14.0, wlAcross ) ) * ( 1.0 - smoothstep( uWlRiftB.x, uWlRiftB.x + 10.0, wlAlong ) ) * smoothstep( uWlRiftB.z + 1.0, uWlRiftB.z - 5.0, vWlPos.y );
    wlFc *= 1.0 - wlOver * uWlFog.z;
    wlFc = mix( wlFc, fogColor, smoothstep( uWlFog.w, 1.0, fogFactor ) ); // wholly in the fog: exactly the band's fog colour, as today
    gl_FragColor.rgb = mix( gl_FragColor.rgb, wlFc, fogFactor );
    gl_FragColor.rgb += wlRimL * ( 1.0 - smoothstep( 0.2, 1.0, fogFactor ) ); // the rim's held part: thins more slowly in the fog, and is gone wholly in it
#endif
  }
`;
const SHADOW_LINE = 'getShadow( directionalShadowMap[ i ]';
let litChunk = null; // lights_fragment_begin with the sun's shadow kept aside (wlShade) for the caustics
function lightsWithShade() {
  if (litChunk) return litChunk;
  const src = THREE.ShaderChunk.lights_fragment_begin, at = src.indexOf(SHADOW_LINE);
  if (at < 0) return (litChunk = src); // (another three.js: the caustics then ignore shadows)
  const end = src.indexOf('\n', at);
  litChunk = src.slice(0, end) + '\n\t\twlShade = min( wlShade, dot( directLight.color, vec3( 1.0 ) ) / max( dot( directionalLight.color, vec3( 1.0 ) ), 1e-5 ) );' + src.slice(end);
  return litChunk;
}

// mark what a creature is built of as taking the rim (npc.js make(): the component's own materials and every material under its object; `not`: one
// to leave out, the burrow's sand). Only userData: off, nothing is touched
export function rimOn(id, group, a, body) {
  const R = WLIGHT.rim; if (!R.groups.includes(group) || R.skip.includes(id)) return;
  const not = R.bodyNot.includes(id) ? body : null, mark = (m) => { if (m?.isMaterial && m !== not && m.userData.waterLightRim === undefined) m.userData.waterLightRim = 1; }; // (a rig's prop, marked 0, stays without)
  for (const m of a.owned || []) mark(m);
  a.object?.traverse?.((o) => { const ms = o.material; if (ms) for (const m of Array.isArray(ms) ? ms : [ms]) mark(m); });
}

const lit = (m) => m.isMeshLambertMaterial || m.isMeshStandardMaterial || m.isMeshPhongMaterial;
// the materials that take it: the mesh materials three.js builds, in the fog, drawn over (not added), seen; not the ghost and bones drawn through
// stone, not an unlit see-through sheet that writes no depth (an overlay), and not one marked `userData.waterLight = false`
export function takes(m) {
  if (!m || m.isShaderMaterial || m.isRawShaderMaterial) return false;
  if (!(lit(m) || m.isMeshBasicMaterial)) return false;
  if (!m.fog || m.wireframe || m.colorWrite === false || m.blending !== THREE.NormalBlending || m.depthFunc === THREE.GreaterDepth) return false;
  if (m.isMeshBasicMaterial && m.transparent && !m.depthWrite) return false; // (a sheet laid over: a shadow's disc, a mark, a dark veil; not a surface)
  return m.userData?.waterLight !== false;
}

function patch(sh, m, own) {
  Object.assign(sh.uniforms, U); sh.uniforms.uWlOwn = own;
  let v = sh.vertexShader, f = sh.fragmentShader;
  if (!v.includes('#include <fog_vertex>') || !f.includes('#include <fog_fragment>')) return; // (a shader built otherwise: left as it is)
  v = VERT_PARS + v.replace('#include <fog_vertex>', `#include <fog_vertex>${VERT}`);
  f = FRAG_PARS + f.replace('#include <fog_fragment>', FOG);
  if (lit(m) && f.includes('#include <lights_fragment_begin>') && f.includes('#include <opaque_fragment>')) {
    f = f.replace('#include <lights_fragment_begin>', `float wlShade = 1.0;\n${lightsWithShade()}`).replace('#include <opaque_fragment>', `${CAUS}${SKYBED}${RIM}#include <opaque_fragment>`);
  }
  sh.vertexShader = v; sh.fragmentShader = f;
}

// wrap / unwrap one material (its own onBeforeCompile and program key kept and called first)
const BASE_KEY = THREE.Material.prototype.customProgramCacheKey;
function wrap(m) {
  const before = m.onBeforeCompile, ownKey = Object.prototype.hasOwnProperty.call(m, 'customProgramCacheKey') ? m.customProgramCacheKey : null;
  const baseKey = ownKey ? () => ownKey.call(m) : (() => { const s = before.toString(); return () => s; })();
  const own = { value: new THREE.Vector4(m.userData?.waterLightNear ?? 1, 1, m.userData?.waterLightRim ?? 0, m.userData?.waterLightWarm ?? 0) }; // its own share: colour loss, caustics, rim, warmth
  const obc = function (sh, r) { before.call(this, sh, r); patch(sh, m, own); };
  m.__wlSaved = { before, ownKey, obc, own };
  m.onBeforeCompile = obc; m.customProgramCacheKey = () => `${baseKey()}|waterlight1${lit(m) ? 'L' : 'B'}`;
}
function unwrap(m) {
  const s = m.__wlSaved; if (!s) return;
  m.onBeforeCompile = s.before; if (s.ownKey) m.customProgramCacheKey = s.ownKey; else delete m.customProgramCacheKey;
  m.__wlSaved = null;
}

// The switch and the per-band uniforms. scene: the dive's scene (only what is drawn there takes the patch); store: { get, set } as main.js's;
// game: { renderer (its compile is looked through), world(), time(), hunters() }
export function createWaterLight(scene, store, game = {}) {
  const saved = Object.assign({}, WLIGHT.shipped, store?.get(WLIGHT.key, {}) || {});
  const state = { on: !!saved.on, caus: num(saved.caus), loss: num(saved.loss), fog: num(saved.fog), sky: num(saved.sky), rim: num(saved.rim), gen: 1, patched: 0, compiled: 0 };
  function num(x) { const v = +x; return Number.isFinite(v) ? Math.min(WLIGHT.dial.max, Math.max(WLIGHT.dial.min, v)) : 1; }
  const keep = () => store?.set(WLIGHT.key, { on: state.on, caus: state.caus, loss: state.loss, fog: state.fog, sky: state.sky, rim: state.rim });
  // every material drawn in the dive's scene is looked at once a switch: patched (on) or given back (off). Off and never on, nothing is done to it
  const proto = THREE.Material.prototype, was = proto.onBeforeRender;
  function look(m) {
    if (m.__wlGen === state.gen) return;
    m.__wlGen = state.gen;
    const want = state.on && takes(m), has = !!m.__wlSaved;
    if (want === has) return;
    if (want) { wrap(m); state.patched++; } else unwrap(m);
    m.dispose(); // (its program is let go: this draw builds it again, with or without the patch and with its uniforms; nothing else of it is touched, and nothing listens for it)
  }
  proto.onBeforeRender = function (renderer, sc) { if (sc === scene) look(this); };
  // renderer.compile / compileAsync (the front page compiles the dive behind it, title.js `warmDive`) never calls onBeforeRender: the same look first,
  // so what it builds in the background is what the draw uses (without it, with the switch on, every program it built was thrown away and built
  // again at the warm draw, in one long task). Off and never on, this only marks materials, as the hook does
  // (three.js makes `compile` on each renderer, not on its prototype, so it is the dive's own renderer, game.renderer, that is wrapped)
  const RP = game.renderer, compileWas = RP?.compile;
  if (compileWas) RP.compile = function (sc, camera, target) {
    if (sc === scene) { try { sc.traverseVisible((o) => { const ms = o.material; if (ms) for (const m of Array.isArray(ms) ? ms : [ms]) look(m); }); } catch { /* the draw looks as before */ } }
    return compileWas.call(this, sc, camera, target);
  };
  const sceneWas = scene.onBeforeRender;
  scene.onBeforeRender = function (renderer, sc, camera, target) { sceneWas.call(this, renderer, sc, camera, target); try { frame(camera); } catch { /* never in the way of a frame */ } };
  const near = (mats, k) => { for (const m of mats) if (m) { m.userData.waterLightNear = k; if (m.__wlSaved) m.__wlSaved.own.value.x = k; } };

  const sky = new THREE.Color();
  // before every drawing of the dive's scene (scene.onBeforeRender): the band's numbers, the dive's own clock (so a paused dive's light stands still)
  let markIn = 0, markedWorld = null;
  function markHunters() { // the hunters' materials (the band's Tail-biters, Anglers, Leeches, packs and brought ones too), every half second or so
    const lists = game.hunters?.(); if (!lists) return;
    for (const list of lists) for (const h of list || []) { const o = h.mesh || h.group || h.actor?.object; o?.traverse?.((x) => { const ms = x.material; if (!ms) return; for (const m of Array.isArray(ms) ? ms : [ms]) { if (m.userData.waterLightNear !== WLIGHT.near.hunters) near([m], WLIGHT.near.hunters); if (m.userData.waterLightRim) share(m, WLIGHT.rim.hunters); } }); }
    for (const m of game.fish?.() || []) if (m.userData.waterLightRim) share(m, WLIGHT.rim.fish);
  }
  const share = (m, k) => { m.userData.waterLightRim = k; if (m.__wlSaved) m.__wlSaved.own.value.z = k; }; // (a rim share: the fish's and the hunters')
  function frame(camera) {
    const world = game.world?.();
    if (!state.on || !world) return;
    if (world !== markedWorld) { markedWorld = world; markIn = 0; } // (a new band: its hunters marked on its first frame, not up to half a second later)
    if (--markIn <= 0) { markIn = 30; try { markHunters(); } catch { /* never in the way of a frame */ } }
    U.uWlTime.value = (game.time?.() || 0) % 3600;
    const i = Math.min(WLIGHT.bands.length - 1, world.index ?? 0), B = WLIGHT.bands[i], C = WLIGHT.caustics, F = world.floor || {};
    const shelf = (world.rift?.y ?? world.spawn?.y ?? 0);
    U.uWlCaus.value.set(B.caus * state.caus, shelf + C.above, C.fall, C.scale);
    U.uWlLoss.value.set(B.loss[0] * state.loss, B.loss[1] * state.loss, B.loss[2] * state.loss, B.base - WLIGHT.clear);
    const fc = scene.fog?.color; if (fc) { U.uWlDeep.value.copy(fc); U.uWlUp.value.copy(fc).lerp(sky.set(F.sky || '#ffffff'), 0.5); }
    U.uWlSky.value.set(F.water || '#2b93a3').lerp(sky.set(F.sky || '#ffffff'), WLIGHT.sky.toward).multiplyScalar(B.sky * state.sky); // from above: the band's water toward its sky
    U.uWlBed.value.copy(BED).multiplyScalar(B.bed * state.sky); // from below: the sand's warm bounce
    U.uWlRim.value.set(F.sky || '#ffffff').lerp(sky.set('#ffffff'), WLIGHT.rim.white).multiplyScalar(B.rim * state.rim); // the rim: the band's light
    U.uWlRimK.value.set(WLIGHT.rim.edge, WLIGHT.rim.albedo, WLIGHT.rim.hold); U.uWlRimWarm.value.set(WLIGHT.rim.warm);
    U.uWlFog.value.set(B.up * state.fog, B.down * state.fog, B.rift * state.fog, WLIGHT.fog.from);
    const R = world.rift, T = world.size || 0;
    if (R && camera) { const wrapTo = (a, c) => (T ? a + Math.round((c - a) / T) * T : a);
      U.uWlRiftA.value.set(wrapTo(R.x, camera.position.x), wrapTo(R.z, camera.position.z), R.nx, R.nz); U.uWlRiftB.value.set(R.half, R.wide, R.y, 1); }
    else U.uWlRiftB.value.w = 0;
  }
  function set(k, v) {
    if (k === 'on') { v = !!v; if (v === state.on) return; state.on = v; state.gen++; }
    else if (k in state) state[k] = num(v);
    keep();
  }
  return { state, set, frame, near, mark: () => markHunters(), uniforms: U, get on() { return state.on; }, dispose() { proto.onBeforeRender = was; if (compileWas) RP.compile = compileWas; scene.onBeforeRender = sceneWas; } };
}

// The Workbench: "Water light: off / on" and five dials under it (Caustics, Colour loss, Fog gradient, Sky and bed light, Rim light). main.js makes the button with the
// other switches; `dials` puts the dials right after it, wherever bench.js has put it. onChange: main.js's stir() (a paused dive redrawn)
export function waterLightButton(doc, wl, onChange, say) {
  const b = doc.createElement('button'); b.type = 'button'; b.id = 'dev-wlight';
  const text = () => { b.textContent = `Water light: ${wl.on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(wl.on)); };
  text();
  b.addEventListener('click', () => { wl.set('on', !wl.on); text(); onChange?.(); drawDials();
    say?.(wl.on ? 'Water light on: light from the waves on what faces up, colour lost with distance (red first), the fog lighter up and darker down, light from above and the bed’s bounce from below, a thin lit edge on creatures.' : 'Water light off: the light as it was.'); });
  let box = null;
  const DIALS = [['caus', 'Caustics'], ['loss', 'Colour loss'], ['fog', 'Fog gradient'], ['sky', 'Sky and bed light'], ['rim', 'Rim light']];
  function drawDials() { if (box) box.hidden = !wl.on; }
  function dials() {
    if (box) { b.after(box); return box; }
    box = doc.createElement('div'); box.id = 'dev-wlight-dials'; box.className = 'wl-dials';
    for (const [k, name] of DIALS) {
      const d = doc.createElement('div'); d.className = 'dial';
      const id = `dev-wlight-${k}`, lab = doc.createElement('label'); lab.htmlFor = id; lab.textContent = name;
      const r = doc.createElement('input'); r.type = 'range'; r.id = id; r.min = String(WLIGHT.dial.min); r.max = String(WLIGHT.dial.max); r.step = String(WLIGHT.dial.step); r.value = String(wl.state[k]); r.style.setProperty('--n', '3');
      const lo = doc.createElement('span'); lo.className = 'lo'; lo.textContent = 'none';
      const hi = doc.createElement('span'); hi.className = 'hi'; const hiText = () => { hi.textContent = `× ${(+r.value).toFixed(2)}`; }; hiText();
      r.addEventListener('input', () => { wl.set(k, r.value); hiText(); onChange?.(); });
      d.append(lab, r, lo, hi); box.append(d);
    }
    drawDials(); b.after(box); return box;
  }
  return { button: b, dials, draw: () => { text(); drawDials(); } };
}
