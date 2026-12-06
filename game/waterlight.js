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
//   LURES AND LAMPS  (the second batch's last item) what glows on the deep bands lights what is near it: an angler's lure (warm), a lanternfish or
//              ghost fish swarm (one soft cold light at its middle, not one a fish), the lantern flowers and the lamps grown on the old plinths (cold,
//              weak, small), the Keeper crab's eyes (weak). Not three.js lights (each would rebuild every program and cost every pixel): four
//              point lights as uniforms inside the same patch, filled each frame with the nearest of what is in sight, each fading in and out over
//              half a second as it enters or leaves the four (so nothing pops). Smooth to nothing at its radius, by the facet's own normal (the
//              flat facets show which way the light comes from), no shadows. A lamp whose light would reach a hunter's home is left dark. The
//              oarfish casts none (its own glow is the band's lamp, as before); the rift keeps its own look. Bands with none (1 and 2) skip the
//              loop on a uniform: the same programs on every band.
// On for a new visitor since 6 Dec (look.js; the dials at 1, as tuned); off "as before 6 Dec" and for a page driven by a script (unless ?look=1).
// Off, no material is touched: every shader is the one three.js makes today, byte for byte. On, a material gets the
// patch the first time it is drawn in the dive's scene (Material.onBeforeRender, below), and switching recompiles what is drawn (once).
// Every number per band is in WLIGHT.bands (the lures and lamps' in WLIGHT.lamps); the six Workbench dials scale the six effects (0 to 1.5, 1 as tuned).
// Kept in localStorage['oarfish.wlight']: { on, caus, loss, fog, sky, rim, lamp }.
import * as THREE from 'three';
import { look as gameLook } from './look.js';

export const WLIGHT = {
  key: 'oarfish.wlight',
  shipped: { on: false, caus: 1, loss: 1, fog: 1, sky: 1, rim: 1, lamp: 1 }, // the old look's (as before 6 Dec); the new look is the same with `on` (look.js)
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
  rim: { edge: 0.4, white: 0.35, albedo: 1, hold: 1, fish: 0.5, hunters: 2,
    // dark: a hunter near black, on the bands named (band index), drawn that much darker while the water light is on (its lit colour times the
    // number, before the fog; nothing changes with the light off). The kitefin on the 3rd band read 3.2% worse with the light on than off
    // (waterlight_read.py, the upkeep of 4 Dec): it is darker than the water behind it, and the light's fog gradient darkens that water more than
    // it; its rim is its own near-black colour times the light, so more rim gave it nothing. So it is kept apart by value: a little darker
    dark: { look: 'biter', bands: { 2: 0.7 } }, warm: '#ffdcae', groups: ['The oarfish', 'Company', 'Rivals', 'Hunters', 'Keepers of the rifts', 'The Sum', 'Not yet in the dive'], skip: ['hook', 'sandcircle'], bodyNot: ['burrow'] },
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
  // LURES AND LAMPS. by band (FLOORS order): how strong all of it is (0: none, and the loop is skipped). Each kind: its colour (linear, as the fog's),
  // how strong at its middle (times the surface's own colour), its radius in metres (smooth to nothing there). `wrap`: how much of it a facet turned away
  // still takes (the rest by the facet's normal toward the light). Four lights at most (`slots`), the nearest to the fish's head among `candidates`
  // gathered every `every` seconds within sight (the fog's far edge from the camera, plus the radius); one already lit counts `keep` times as near
  // (so two at about the same distance do not swap); each fades in and out over `fade` seconds; its own level is eased over `ease` seconds (a lure's
  // swell in a wind-up is a front, never its flicker). `home`: metres more than the radius that a lamp must be from a hunter's home, or it is left dark
  lamps: {
    bands: [0, 0, 1, 1, 1], slots: 4, candidates: 8, every: 0.25, keep: 0.8, fade: 0.5, ease: 0.3, wrap: 0.15, home: 1,
    lure: { colour: '#ffad55', strength: 2.0, radius: 7 }, // warm: 'a single warm light is a lure'
    swarm: { colour: '#7fd4ff', ghost: '#b8dcff', strength: 1.1, radius: 6, bands: [2, 3, 4] }, // cold: 'a cloud of small cold lights is food' (ghost fish: band 5)
    plant: { cold: '#8cc8ff', toward: 0.5, strength: 0.45, radius: 3.4, up: 0.85 }, // a lantern flower's own tint taken halfway toward cold; the light hangs at `up` of its height
    eyes: { colour: '#d8f0a8', strength: 0.3, radius: 4 }, // the Keeper crab's eyes, weak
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
  uWlLampN: { value: 0 }, // lures and lamps: 1 while any of the four is lit (0: the loop is skipped)
  uWlLampP: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, // each light's place x, y, z and 1 / radius²
  uWlLampC: { value: [0, 1, 2, 3].map(() => new THREE.Vector3()) }, // each light's colour times its strength, its level, its fade, the band's and the dial's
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
uniform float uWlLampN;
uniform vec4 uWlLampP[ 4 ];
uniform vec3 uWlLampC[ 4 ];
vec3 wlRimL = vec3( 0.0 ); // (the part of the rim that holds through the fog: added after it)
uniform vec4 uWlRiftA;
uniform vec4 uWlRiftB;
uniform vec4 uWlOwn;
uniform float uWlValue; // (a material's own value under the light: 1 as it is; WLIGHT.rim.dark)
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
const LAMPS = `
  if ( uWlLampN > 0.0 ) { // water light: lures and lamps, four point lights by the facet's own normal, smooth to nothing at their radius, no shadows
    vec3 wlNw = inverseTransformDirection( normal, viewMatrix ), wlLs = vec3( 0.0 );
    for ( int i = 0; i < 4; i ++ ) {
      vec3 wlD = uWlLampP[ i ].xyz - vWlPos;
      float wlQ = dot( wlD, wlD ), wlK = max( 1.0 - wlQ * uWlLampP[ i ].w, 0.0 );
      wlLs += uWlLampC[ i ] * ( wlK * wlK * clamp( dot( wlNw, wlD ) * inversesqrt( max( wlQ, 1e-4 ) ) * ${(1 - WLIGHT.lamps.wrap).toFixed(2)} + ${WLIGHT.lamps.wrap.toFixed(2)}, 0.0, 1.0 ) );
    }
    outgoingLight += diffuseColor.rgb * wlLs;
  }
`;
const RIM = `
  outgoingLight *= uWlValue;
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
  Object.assign(sh.uniforms, U); sh.uniforms.uWlOwn = own; sh.uniforms.uWlValue = m.__wlSaved?.value || { value: 1 };
  let v = sh.vertexShader, f = sh.fragmentShader;
  if (!v.includes('#include <fog_vertex>') || !f.includes('#include <fog_fragment>')) return; // (a shader built otherwise: left as it is)
  v = VERT_PARS + v.replace('#include <fog_vertex>', `#include <fog_vertex>${VERT}`);
  f = FRAG_PARS + f.replace('#include <fog_fragment>', FOG);
  if (lit(m) && f.includes('#include <lights_fragment_begin>') && f.includes('#include <opaque_fragment>')) {
    f = f.replace('#include <lights_fragment_begin>', `float wlShade = 1.0;\n${lightsWithShade()}`).replace('#include <opaque_fragment>', `${CAUS}${SKYBED}${LAMPS}${RIM}#include <opaque_fragment>`);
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
  m.__wlSaved = { before, ownKey, obc, own, value: { value: m.userData?.waterLightValue ?? 1 } };
  m.onBeforeCompile = obc; m.customProgramCacheKey = () => `${baseKey()}|waterlight1${lit(m) ? 'L' : 'B'}`;
}
function unwrap(m) {
  const s = m.__wlSaved; if (!s) return;
  m.onBeforeCompile = s.before; if (s.ownKey) m.customProgramCacheKey = s.ownKey; else delete m.customProgramCacheKey;
  m.__wlSaved = null;
}

// The switch and the per-band uniforms. scene: the dive's scene (only what is drawn there takes the patch); store: { get, set } as main.js's;
// game: { renderer (its compile is looked through), world(), time(), hunters(), fish(), lamps: { foes, guard, head } (getters; lures and lamps) }
export function createWaterLight(scene, store, game = {}) {
  const saved = Object.assign({}, WLIGHT.shipped, { on: gameLook.fresh() }, store?.get(WLIGHT.key, {}) || {});
  const state = { on: !!saved.on, caus: num(saved.caus), loss: num(saved.loss), fog: num(saved.fog), sky: num(saved.sky), rim: num(saved.rim), lamp: num(saved.lamp), gen: 1, patched: 0, compiled: 0 };
  function num(x) { const v = +x; return Number.isFinite(v) ? Math.min(WLIGHT.dial.max, Math.max(WLIGHT.dial.min, v)) : 1; }
  const keep = () => store?.set(WLIGHT.key, { on: state.on, caus: state.caus, loss: state.loss, fog: state.fog, sky: state.sky, rim: state.rim, lamp: state.lamp });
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
    const band = game.world?.()?.index;
    for (const list of lists) for (const h of list || []) { const o = h.mesh || h.group || h.actor?.object; darken(h, band);
      o?.traverse?.((x) => { const ms = x.material; if (!ms) return; for (const m of Array.isArray(ms) ? ms : [ms]) { if (m.userData.waterLightNear !== WLIGHT.near.hunters) near([m], WLIGHT.near.hunters); if (m.userData.waterLightRim) share(m, WLIGHT.rim.hunters); } }); }
    for (const m of game.fish?.() || []) if (m.userData.waterLightRim) share(m, WLIGHT.rim.fish);
  }
  // the dark grade's value under the light (WLIGHT.rim.dark): its materials' own uWlValue, 1 everywhere else (and on every other band)
  function darken(h, band) { const D = WLIGHT.rim.dark, a = h.actor; if (!D || (h.grade?.look ?? a?.spec?.id) !== D.look) return; const v = D.bands[band] ?? 1;
    a?.object?.traverse?.((x) => { const ms = x.material; if (ms) for (const m of Array.isArray(ms) ? ms : [ms]) { m.userData.waterLightValue = v; if (m.__wlSaved) m.__wlSaved.value.value = v; } }); }
  const share = (m, k) => { m.userData.waterLightRim = k; if (m.__wlSaved) m.__wlSaved.own.value.z = k; }; // (a rim share: the fish's and the hunters')
  const lamps = createLamps(game);
  function frame(camera) {
    const world = game.world?.();
    if (!state.on || !world) return;
    try { lamps.frame(world, camera, scene.fog, state.lamp); } catch { U.uWlLampN.value = 0; /* never in the way of a frame */ }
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
    if (k === 'on') { v = !!v; if (v === state.on) return; state.on = v; state.gen++; if (v) markIn = 0; }
    else if (k in state) state[k] = num(v);
    keep();
  }
  // the Workbench's Look switch (main.js): the switch and every dial back to that look's, nothing stored
  function reset() { try { localStorage.removeItem(WLIGHT.key); } catch { /* a convenience only */ } for (const k of ['caus', 'loss', 'fog', 'sky', 'rim', 'lamp']) state[k] = num(WLIGHT.shipped[k]);
    const on = gameLook.fresh(); if (on !== state.on) { state.on = on; state.gen++; if (on) markIn = 0; } }
  return { state, set, reset, frame, near, mark: () => markHunters(), uniforms: U, lamps: lamps.debug, get on() { return state.on; }, dispose() { proto.onBeforeRender = was; if (compileWas) RP.compile = compileWas; scene.onBeforeRender = sceneWas; } };
}

// The Workbench: "Water light: off / on" and six dials under it (Caustics, Colour loss, Fog gradient, Sky and bed light, Rim light, Lures and lamps). main.js makes the button with the
// other switches; `dials` puts the dials right after it, wherever bench.js has put it. onChange: main.js's stir() (a paused dive redrawn)
export function waterLightButton(doc, wl, onChange, say) {
  const b = doc.createElement('button'); b.type = 'button'; b.id = 'dev-wlight';
  const text = () => { b.textContent = `Water light: ${wl.on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(wl.on)); };
  text();
  b.addEventListener('click', () => { wl.set('on', !wl.on); text(); onChange?.(); drawDials();
    say?.(wl.on ? 'Water light on: light from the waves on what faces up, colour lost with distance (red first), the fog lighter up and darker down, light from above and the bed’s bounce from below, a thin lit edge on creatures, lures and lamps that light what is near them.' : 'Water light off: the light as it was.'); });
  let box = null;
  const DIALS = [['caus', 'Caustics'], ['loss', 'Colour loss'], ['fog', 'Fog gradient'], ['sky', 'Sky and bed light'], ['rim', 'Rim light'], ['lamp', 'Lures and lamps']];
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

// LURES AND LAMPS: which four of what glows light the water this frame. Every `every` seconds a short list of candidates (the `candidates` nearest
// the fish's head within sight) is gathered from what the band has; every frame only those few are looked at again: where each is now (a lure and a
// swarm move), its own level (eased), and the four nearest the head (one already lit counting `keep` times as near); a light leaving the four fades
// out over `fade` seconds and only then gives its place to the next, which fades in. Nothing is made per frame; no long list is sorted.
// game.lamps: { foes, guard, head }, getters (main.js). The uniforms are U's; band 1 and 2 (WLIGHT.lamps.bands 0), the dial at 0 or the switch off: none.
const NONE = {}, SAME = (d) => d;
function createLamps(game) {
  const L = WLIGHT.lamps, N = L.slots, cands = new Array(L.candidates).fill(null), cd = new Float64Array(L.candidates);
  const slots = Array.from({ length: N }, () => ({ lamp: null, fade: 0 }));
  const colour = (hex) => { const c = lin(hex); return new THREE.Vector3(c.r, c.g, c.b); };
  const LURE = colour(L.lure.colour), SWARM = colour(L.swarm.colour), GHOST = colour(L.swarm.ghost), EYES = colour(L.eyes.colour), COLD = lin(L.plant.cold), tint = new THREE.Color();
  let world = null, foes = null, plants = [], every = 0, nc = 0, last = 0, stamp = 0, cx = 0, cy = 0, cz = 0, hx = 0, hy = 0, hz = 0, wrap = (d) => d;
  const debug = { candidates: 0, plants: 0, dark: 0, us: 0, frames: 0, // (for the checks: what is lit now, read on asking, nothing made per frame)
    get lit() { return slots.filter((s) => s.lamp).map((s) => ({ kind: s.lamp.kind, x: +s.lamp.x.toFixed(2), y: +s.lamp.y.toFixed(2), z: +s.lamp.z.toFixed(2), fade: +s.fade.toFixed(3), level: +s.lamp.level.toFixed(3), d: +Math.sqrt(dist2(s.lamp)).toFixed(2), r: s.lamp.r })); },
    get cands() { return cands.slice(0, nc).map((l) => ({ kind: l.kind, d: +Math.sqrt(dist2(l)).toFixed(2) })); },
    get world() { return plants.map((p) => [p.x, p.y, p.z]); } };
  // a light: { kind, src, x, y, z, col (its colour times its strength), r2i (1 / radius²), r, level (eased 0..1.5), want }
  const lampOf = (src, kind) => src.__wlLamp || (src.__wlLamp = { kind, src, x: 0, y: 0, z: 0, col: null, r: 0, r2i: 0, level: 0, want: 0, seen: false, stamp: 0 }); // (made once a source)
  function plantsOf(w, f) { // the band's lantern flowers and grown lamps, once a band: cold, weak; none whose light reaches a hunter's home
    const homes = []; for (const list of [f?.biters, f?.anglers, f?.leeches, f?.packs]) for (const h of list || []) { const p = h.home; if (p) homes.push(p.x, p.z); }
    const out = []; let dark = 0; const reach = L.plant.radius + L.home, T = w.size || 0, wr = w.wrap || ((d) => d);
    for (const g of w.glows || []) {
      let near = false; for (let i = 0; i < homes.length && !near; i += 2) { const dx = T ? wr(homes[i] - g.x) : homes[i] - g.x, dz = T ? wr(homes[i + 1] - g.z) : homes[i + 1] - g.z; near = dx * dx + dz * dz < reach * reach; }
      if (near) { dark++; continue; }
      tint.set(g.color || '#7ff3ff').lerp(COLD, L.plant.toward); // (THREE.Color takes the hex in sRGB and keeps it linear)
      const lamp = { kind: 'plant', src: g, x: g.x, y: g.y + (g.s?.y ?? 1.2) * L.plant.up, z: g.z, col: new THREE.Vector3(tint.r, tint.g, tint.b).multiplyScalar(L.plant.strength), r: L.plant.radius, r2i: 1 / (L.plant.radius * L.plant.radius), level: 1, want: 0, seen: false, stamp: 0 };
      lamp.y0 = lamp.y; out.push(lamp);
    }
    debug.plants = out.length; debug.dark = dark; return out;
  }
  // where a light is now, in the copy of the band nearest the camera; its level eased toward what its source says (false: it is gone)
  function place(lamp, dt) {
    const s = lamp.src; let want = 1, x, y, z;
    if (lamp.kind === 'plant') { x = s.x; y = lamp.y0; z = s.z; }
    else if (lamp.kind === 'lure') {
      if (!s.alive || !(s.group?.visible ?? true)) want = 0; else { const st = s.state; want = st === 'stun' ? 0.3 : st === 'windup' || st === 'lunge' ? 1.5 : Math.min(1.5, Math.max(0, (s.glow?.scale.x ?? 1.7) / 1.7)); }
      const e = s.glow?.matrixWorld.elements; if (e) { x = e[12]; y = e[13]; z = e[14]; } else { x = s.pos.x; y = s.pos.y; z = s.pos.z; }
    } else if (lamp.kind === 'swarm') { want = s.left > 0 ? 0.6 + 0.4 * Math.min(1, s.left / 18) : 0; x = s.x; y = s.y || s.hy; z = s.z; }
    else { // the Keeper crab's eyes: between the two, as bright as they are (eased: a dazed crab's flicker is never passed on)
      const g = s.guard, eyes = g?.rig?.eyes; if (!eyes || g.done) want = 0; else want = Math.min(1.2, g.rig.pose?.glow ?? 1);
      x = 0; y = 0; z = 0; let n = 0; for (const e of eyes || []) { const m = (e.ball || e.mesh)?.matrixWorld.elements; if (m) { x += m[12]; y += m[13]; z += m[14]; n++; } }
      if (!n) return false; x /= n; y /= n; z /= n;
    }
    lamp.x = cx + wrap(x - cx); lamp.y = y; lamp.z = cz + wrap(z - cz);
    lamp.level += (want - lamp.level) * (dt > 0 ? 1 - Math.exp(-dt / L.ease) : 0);
    return want > 0 || lamp.level > 0.01;
  }
  const keeperLamp = { kind: 'eyes', src: { guard: null }, x: 0, y: 0, z: 0, col: EYES.clone().multiplyScalar(L.eyes.strength), r: L.eyes.radius, r2i: 1 / (L.eyes.radius ** 2), level: 0, want: 0, seen: false, stamp: 0 };
  const dist2 = (lamp) => { const dx = lamp.x - hx, dy = lamp.y - hy, dz = lamp.z - hz; return dx * dx + dy * dy + dz * dz; };
  function offer(lamp, sight) { // into the short list, kept in order of distance (insertion into at most `candidates`)
    const dx = wrap(lamp.x - cx), dz = wrap(lamp.z - cz), far = sight + lamp.r; if (dx * dx + dz * dz > far * far) return;
    const ex = cx + dx - hx, ey = lamp.y - hy, ez = cz + dz - hz, d = ex * ex + ey * ey + ez * ez; if (nc === cands.length && d >= cd[nc - 1]) return;
    let i = Math.min(nc, cands.length - 1); while (i > 0 && cd[i - 1] > d) { cands[i] = cands[i - 1]; cd[i] = cd[i - 1]; i--; }
    cands[i] = lamp; cd[i] = d; if (nc < cands.length) nc++;
  }
  function gather(sight, idx) {
    nc = 0; const f = foes;
    for (const p of plants) offer(p, sight);
    for (const a of f?.anglers || []) if (a.alive && a.glow) { const l = lampOf(a, 'lure'); if (!l.col) { l.col = LURE.clone().multiplyScalar(L.lure.strength); l.r = L.lure.radius; l.r2i = 1 / (l.r * l.r); } place(l, 0); offer(l, sight); }
    if (L.swarm.bands.includes(idx)) for (const sc of world.schools || []) if (sc.left > 0 && !sc.bloom) { const l = lampOf(sc, 'swarm'); if (!l.col) { l.col = (idx >= 4 ? GHOST : SWARM).clone().multiplyScalar(L.swarm.strength); l.r = L.swarm.radius; l.r2i = 1 / (l.r * l.r); } place(l, 0); offer(l, sight); }
    const g = game.lamps?.guard; keeperLamp.src.guard = g?.kind === 'keeper' ? g : null; if (keeperLamp.src.guard && place(keeperLamp, 0)) offer(keeperLamp, sight);
    debug.candidates = nc;
  }
  const inSlots = (lamp) => { for (const s of slots) if (s.lamp === lamp) return true; return false; };
  function clear() { for (const s of slots) { if (s.lamp) s.lamp.seen = false; s.lamp = null; s.fade = 0; } nc = 0; U.uWlLampN.value = 0; for (const c of U.uWlLampC.value) c.set(0, 0, 0); }
  function frame(w, camera, fog, dial) {
    const t0 = performance.now(), idx = Math.min(WLIGHT.bands.length - 1, w.index ?? 0), k = (L.bands[idx] || 0) * dial;
    if (!(L.bands[idx] > 0) || !camera) { if (U.uWlLampN.value || slots[0].lamp || slots[1].lamp || slots[2].lamp || slots[3].lamp) clear(); return; } // (a band with none: let go)
    if (!(dial > 0)) { U.uWlLampN.value = 0; return; } // the dial at 0: nothing chosen, nothing drawn (what was lit is held as it was, and goes on from there when the dial comes back)
    const g = game.lamps || NONE, now = game.time?.() ?? t0 / 1000; let dt = now - last; last = now; if (!(dt >= 0 && dt < 0.5)) dt = 0;
    if (w !== world || g.foes !== foes) { world = w; foes = g.foes; clear(); plants = plantsOf(w, foes); every = 0; }
    const T = w.size || 0, wr = w.wrap; wrap = T && wr ? wr : SAME;
    cx = camera.position.x; cy = camera.position.y; cz = camera.position.z; const h = g.head || camera.position; hx = h.x; hy = h.y; hz = h.z;
    hx = cx + wrap(hx - cx); hz = cz + wrap(hz - cz);
    if ((every -= dt) <= 0 || !nc) { every = L.every; gather(fog?.far ?? 40, idx); }
    // where each candidate and each lit one is now (each once a frame, its level eased), and the nearest `slots` of them (a lit one counts `keep` times as near)
    const st = ++stamp;
    for (let i = 0; i < nc; i++) { const l = cands[i]; l.stamp = st; l.want = 0; const lit = inSlots(l); if (!place(l, dt)) { cd[i] = Infinity; continue; } cd[i] = dist2(l) * (lit ? L.keep * L.keep : 1); }
    for (const s of slots) if (s.lamp && s.lamp.stamp !== st) { s.lamp.stamp = st; s.lamp.want = 0; place(s.lamp, dt); } // (lit, but no longer a candidate: it fades out where it is)
    for (let n = 0; n < N; n++) { let bi = -1, bd = Infinity; for (let i = 0; i < nc; i++) if (!cands[i].want && cd[i] < bd) { bd = cd[i]; bi = i; } if (bi < 0) break; cands[bi].want = 1; }
    // the four places: one leaving fades out, then frees its place; one coming takes a free place and fades in
    const step = dt / L.fade;
    for (const s of slots) if (s.lamp) { const keepIt = s.lamp.want === 1; s.fade = Math.min(1, Math.max(0, s.fade + (keepIt ? step : -step))); if (!keepIt && s.fade <= 0) { s.lamp.seen = false; s.lamp = null; } }
    for (let i = 0; i < nc; i++) { const l = cands[i]; if (!l.want || inSlots(l)) continue; let free = null; for (const s of slots) if (!s.lamp) { free = s; break; } if (!free) break; free.lamp = l; free.fade = 0; l.seen = true; }
    let any = 0;
    for (let i = 0; i < N; i++) { const s = slots[i], P = U.uWlLampP.value[i], C = U.uWlLampC.value[i];
      if (!s.lamp || s.fade <= 0) { C.set(0, 0, 0); P.set(0, -1e4, 0, 0); continue; }
      const l = s.lamp, f = s.fade * s.fade * (3 - 2 * s.fade); P.set(l.x, l.y, l.z, l.r2i); C.copy(l.col).multiplyScalar(f * l.level * k); any = 1;
    }
    U.uWlLampN.value = any;
    debug.frames++; debug.us += (performance.now() - t0) * 1000;
  }
  return { frame, clear, debug };
}
