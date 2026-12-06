// The cast, as components. Everything about how a creature LOOKS is here and nowhere else: its palette, the model
// that palette is poured into (critters.js), how its body moves, what hangs off it (a lure, a line, a glow), and the
// states it can be shown in. The game asks for a creature with make(id) and moves it about; the specimen library
// (library.js) asks with the same call and puts it on a turntable. Change a component and both change.
//
// A palette can also be changed from the library without touching this file: those changes are kept in the browser
// and laid over the defaults below, in the library and in the game alike, until they are reset or written in here.

import { rimOn } from './waterlight.js';
import { look as gameLook } from './look.js';
import * as THREE from 'three';
import { alive } from './kit.js';
import { glowTexture, lerp } from './geo.js';
import * as model from './critters.js';
import { crabRig } from './crab.js';
import { sawfishRig } from './sawfish.js';
import { squidRig, SKIN } from './squid.js';
import { jellyRig } from './jelly.js';
import { hermitRig } from './hermit.js';
import { trumpetRig } from './trumpet.js';
import { burrowRig } from './burrow.js';
import { gardenEelRig } from './gardeneel.js';
import { pufferRig, circleRig } from './puffer.js';
import { octopusRig } from './octopus.js';
import { masonRig, MASON_STATES } from './masonrig.js';
import { PALETTE as FISH } from './oarfish.js';

export const DISTRICT = ['#f9cdd6', '#f4a4b9', '#ec7090', '#d83c5f', '#c9a877']; // each band's colour, shallowest first
export const BANDS = ['The sunlight zone', 'The edge of light', 'The twilight zone', 'Deep twilight', 'Ryūgū'];

let GLOW = null;
const glowMap = () => (GLOW ||= glowTexture());
const sprite = (a, color, size) => { const m = new THREE.SpriteMaterial({ map: glowMap(), color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }); a.owned.push(m); const s = new THREE.Sprite(m); s.scale.setScalar(size); return s; };
const BULB = new THREE.IcosahedronGeometry(0.1, 0), LINE = new THREE.CylinderGeometry(0.014, 0.014, 1, 4).translate(0, 0.5, 0), BAIT = new THREE.OctahedronGeometry(0.07, 0);
const GUARD = { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.1 }; // the keepers of the rifts carry a little light of their own, so they read in the dark
const SCHOOL = { tone1: '#f3f7fa', tone2: '#ffd96b', tone3: '#9fe0ea', tone4: '#ffb38a' }; // the tints a swarm may take, one to a swarm
// where one fish of a swarm is at time t. f: its own numbers (ph, rho, h, sp, half); sc: its swarm (x, y, z, ball, pack, threat, burst).
// A swarm with a temper (world.js, TEMPER) may also say how it lies when loose: `slack` wider or closer, `tall` stretched up or pressed flat,
// `gap` and its line (ax, az) for two lobes; and `swell`, a size it is easing out of.
function place(out, f, sc, t) {
  const loose = 1 - sc.threat, R = sc.ball * lerp(2.6 * (sc.slack ?? 1), sc.pack, sc.threat) * (1 + 2.2 * sc.burst) * (sc.swell ?? 1) * f.rho, a = f.ph + t * 0.55 * f.sp * (1 + 1.4 * sc.threat);
  out.set(sc.x + Math.sin(a) * R, sc.y + f.h * R * 0.6 * (1 + (sc.tall || 0) * loose) + Math.sin(a * 1.7 + f.ph) * 0.12, sc.z + Math.cos(a) * R * 0.9);
  if (sc.gap) { const g = f.half ? sc.gap : -sc.gap; out.x += sc.ax * g; out.z += sc.az * g; }
  return out;
}
// The tempers a swarm may have (world.js gives them out, a letter to a swarm in each band's `kinds`, and runs them). The numbers that shape the loose
// swarm are here because the library shows them too: `slack` wider or closer than the plain sort, `tall` stretched up or pressed flat, `lobes` two of them.
export const TEMPER = {
  bolt: { rise: 2.6, top: 6.5, over: 1.2, sink: 0.7, hang: 1.4, tall: 2.6, slack: 0.45 },
  twin: { at: 0.5, part: 2.2, mend: 5, lobes: 1.7, slack: 0.42 },
  glow: { fear: 9, run: 4.4, pool: 3.4, hold: 4.6, seek: 16, pull: 0.9, home: 0.05, far: 40, slack: 1.45, flat: -0.6 },
};
const swarmStates = [{ id: 'calm', name: 'Loose', threat: 0, pack: 1 }, { id: 'ball', name: 'Balled up', threat: 1, pack: 1 }, { id: 'pressed', name: 'Pressed', threat: 1, pack: 0.84 }, { id: 'burst', name: 'Scattering', threat: 0.4, pack: 1, burst: 0.8 },
  { id: 'column', name: 'One that bolts', threat: 0, pack: 1, slack: TEMPER.bolt.slack, tall: TEMPER.bolt.tall }, { id: 'lobes', name: 'One that parts', threat: 0, pack: 1, slack: TEMPER.twin.slack, lobes: TEMPER.twin.lobes },
  { id: 'sheet', name: 'In the dark', threat: 0, pack: 1, slack: TEMPER.glow.slack, tall: TEMPER.glow.flat }];
const swarmOf = (kind) => ({ group: 'Swarms', role: 'Food. A swarm is taken whole, by a body long enough to go round it.', swarm: true, length: 0.43, swim: { amp: 0.022, waves: 2.6, nose: 0.16, length: 0.43 }, beat: [11, 0], build: (pal) => model.swarmFish(kind, pal), states: swarmStates, place });

// What the young Tail-biter of the first band (`youngbiter`) was until 28 Nov (biters3): the old Tail-biter model at this size, its colours this far toward a pale
// lilac. It is now a young cookiecutter shark (`cookiecutter` in critters.js) at its own size; this is kept for the tools that photograph the old look.
export const YOUNG = { size: 0.6, pale: 0.45 };
let GULP = null; const gulpGeo = () => (GULP ||= model.gulpedSegment(FISH)); // one oarfish segment folded up, for the black swallower's belly (shared, never disposed)
export const NPCS = [
  { id: 'sprat', name: 'Sprat', bands: [0, 1], about: 'The small silver fish of the two bands that have light. A yellow line down the flank; the back takes a cool shadow so a swarm reads from above.', ...swarmOf(0),
    palette: { back: '#a2bcd4', stripe: '#fff0b4', ...SCHOOL } },
  { id: 'lanternfish', name: 'Lanternfish', bands: [2, 3], about: 'Blunt-headed, big-eyed, with a row of lights along the belly. In the dark the swarm is found by those lights.', ...swarmOf(1),
    palette: { back: '#a2bcd4', lights: '#c9f6ff', ...SCHOOL } },
  { id: 'ghostfish', name: 'Ghost fish', bands: [4], about: 'What swims in the palace: pale, with one lit line down each side.', ...swarmOf(2),
    palette: { back: '#a2bcd4', line: '#fff3d0', ...SCHOOL } },

  { id: 'pilot', group: 'Company', name: 'Pilot fish', bands: [0, 1, 2, 3, 4], length: 0.5, role: 'Not food, and no danger. A few wait along the way in every band; they fall in beside the body as it passes and ride there, keeping up with a swim but not with a sprint.',
    about: 'Blue, with dark bars and white tips to the tail, as the real ones are that go about beside sharks. The tips are lit, so in the dark it is two small lights at your side.',
    palette: { back: '#274a7a', flank: '#a9cbe6', bar: '#1f3050', belly: '#f2f8fc', fin: '#35598a', tip: '#ffffff' },
    build: (pal) => model.pilot(pal), swim: { amp: 0.022, waves: 2.4, nose: 0.2, length: 0.5 }, beat: [5, 2.4],
    states: [{ id: 'wait', name: 'Waiting', speed: 0.7 }, { id: 'ride', name: 'Riding the wake', speed: 3.3 }] },
  { id: 'cleaner', group: 'Company', name: 'Cleaner wrasse', bands: [1, 2, 3, 4], length: 0.24, role: 'Not food, and no danger. Half a dozen keep each cleaning station, a coral head with a pale ring over it. Curl your whole body inside the ring and hold still, and they go along it; when they are done a segment has grown back. Nothing bites at a station while they work, but the hunters gather round to wait.',
    about: 'A finger long, pale blue going to yellow at the head, with one black stripe from the eye to the tail that widens as it goes, as the real ones have. The pale back is lit a little, so in the dark a station is a small knot of lights over a coral head.',
    palette: { front: '#ffe27a', rear: '#bfe6ff', stripe: '#1b1b2a', belly: '#f6fbff', fin: '#8fc4ee', tip: '#ffffff' },
    build: (pal) => model.cleaner(pal), swim: { amp: 0.014, waves: 2.6, nose: 0.2, length: 0.24 }, beat: [8, 3],
    states: [{ id: 'wait', name: 'Over the station', speed: 0.5 }, { id: 'work', name: 'Cleaning', speed: 1.6 }] },

  { id: 'biter', group: 'Hunters', name: 'Tail-biter', bands: [1, 2, 3, 4], length: 0.9, role: 'Goes for the back half of the body. A dash head-first breaks it.',
    about: 'A kitefin shark: a stocky dark-brown cigar of a body, a short blunt snout, big eyes and thick lips, two small fins far back on its back and a tail with a long upper lobe. Its lower jaw is a row of big blade teeth set edge to edge, and it drops it as it closes on a tail, to take a piece out. In the deep its belly and flanks give off a faint blue-green light. It lives in the shearing stalls, and on the Sum as cleaner fish live on a whale.',
    palette: { back: '#2e211c', flank: '#3a2a23', belly: '#33261f', fins: '#2a1e19', edge: '#cdbfae', mouth: '#170e0d', lum: '#2c4a43', eye: '#b6ec74' },
    build: (pal) => model.kitefin(pal), swim: { amp: 0.06, waves: 2.0, nose: 0.44, length: 0.9 }, beat: [4, 3],
    // its own light, by band (0 to 4), as the material's glow (which also lights its eyes): a dark shape in the light, faintly lit in the deep
    deep: [1, 1, 1.7, 2.5, 3], gape: { near: 2.2, close: 0.7, wide: 0.62, rest: 0.04, chew: [0.18, 13], slack: 0.3, rate: 10 },
    assemble(a, pal) { const spec = a.spec; // the lower jaw on its hinge; mood(dt, { state, near }) is how foes.js says what it is doing (never a pose); depth(band) its light
      const G = spec.gape, pivot = new THREE.Group(), jawGeo = model.kitefinJaw(pal), jaw = new THREE.Mesh(jawGeo, a.body.material), H = model.KITEFIN.hinge;
      jaw.castShadow = true; pivot.position.set(...H); jaw.position.set(-H[0], -H[1], -H[2]); pivot.add(jaw); a.body.add(pivot); a.owned.push(jawGeo); a.parts = { jaw: pivot };
      let gape = G.rest, t = Math.random() * 9;
      a.mood = (dt, { state = 'roam', near = Infinity } = {}) => { t += dt;
        const want = state === 'chew' ? G.chew[0] * (1 + Math.sin(t * G.chew[1])) : state === 'stun' ? G.slack : state === 'hunt' && near < G.near ? G.wide * Math.min(1, (G.near - near) / (G.near - G.close)) : G.rest * (1 + Math.sin(t * 1.3));
        gape += (want - gape) * (1 - Math.exp(-G.rate * dt)); pivot.rotation.x = gape; return gape; };
      a.depth = (band) => { a.body.material.userData.glow.value = spec.deep[band] ?? 1; };
      a.rig = { triangles: (a.body.geometry.attributes.position.count + jawGeo.attributes.position.count) / 3, // the library: it swims on the stand, its jaw as the state says
        show(dt, state, speed) { a.tick(dt * (state.rate || 1), speed); a.object.rotation.z = state.wobble ? 0.35 * Math.sin(t * 14) : 0; // Hunting shows the tell: it closes in and drops back every few seconds
          a.mood(dt, { state: state.id, near: state.id === 'hunt' ? G.close + (G.near + 0.6 - G.close) * (0.5 + 0.5 * Math.cos(t * 1.6)) : Infinity }); } };
    },
    states: [{ id: 'roam', name: 'Roaming', speed: 1.2 }, { id: 'hunt', name: 'Hunting', speed: 3.8 }, { id: 'stun', name: 'Stunned', speed: 0, wobble: true }] },
  // The lighter grade of the first band (BITERS.young in foes.js says how it hunts): a young cookiecutter shark (`cookiecutter` in critters.js, with its
  // sources), the kitefin's small cousin of the same family: pale, stubby, a big head and big eyes, the dark collar round its throat and a faint green
  // light under its belly that stops at the collar. Until 28 Nov (biters3) it wore the Tail-biter's old invented model, smaller and paler; that model
  // (`biter` in critters.js) is kept, worn by nothing.
  { id: 'youngbiter', group: 'Hunters', name: 'Young Tail-biter', bands: [0], length: model.COOKIE.length, role: 'Goes for the back half of the body, as the grown ones do, but takes one segment where they take two, chases a little faster than a swimming body (slower than a grown one, and nothing like a sprint) and soon gives up. A dash head-first breaks it.',
    about: 'A young cookiecutter shark, the kitefin\u2019s small cousin: a stubby brown cigar, yellowish underneath, a big round head with big eyes, a dark collar round its throat and a faint green light under its belly that stops at the collar. Its mouth is a round sucking lip: it fastens on and twists a plug out of the tail. A little over half a metre long. Six keep in pairs along the way to the rift, the first pair not far from where the dive begins.',
    palette: { back: '#6e5239', flank: '#9a7a4e', belly: '#dcc98f', fins: '#6d5138', edge: '#c9b48a', collar: '#46332a', lum: '#9fe8c8', mouth: '#1d120e', lip: '#b89b76', eye: '#8fe39a' }, // the collar #46332a (the owner, 29 Nov; it was #241711). Brown above, yellowish below, green eyes, as the animal is (the owner, 29 Nov: it was lilac with pink fins)
    build: (pal) => model.cookiecutter(pal), swim: { amp: 0.035, waves: 2.2, nose: 0.27, length: 0.55 }, beat: [5, 3.5],
    states: [{ id: 'roam', name: 'Roaming', speed: 1 }, { id: 'hunt', name: 'Hunting', speed: 3 }, { id: 'stun', name: 'Stunned', speed: 0, wobble: true }] },
  // The first band's barracuda (barracuda.js says what it does and where it hangs; critters.js `barracuda` has the model and its sources): the great barracuda.
  // Its pieces: the body (the swim stiffens in the wind-up: its shader's amplitude, caught as the material compiles) and the glint, a thin band of light that
  // runs once down its flank from the jaw to the tail in the wind-up (one front, never a flash: CLAUDE.md, Nothing flashes). mood(dt, { state, k, speed })
  // is how barracuda.js says what it is doing: hang, watch, windup (k 0 to 1 through it), rush, glide, stun, cool
  { id: 'barracuda', group: 'Hunters', name: 'Barracuda', bands: [0], length: model.BARRA.length,
    role: 'Hangs still in open water and watches. The more discs you wear, the more it wants them: wear a good coat in its sight and it stiffens, a glint runs down it, and it snatches straight at where your discs are thickest. One segment, and discs knocked loose. It does not chase. Break its sight, leave its line as it stiffens, or wear fewer discs; a ram as it stiffens stuns it.',
    about: 'The great barracuda: a long silver dart of a fish, grey-green above with dark bars, a few black blotches low toward the tail, a big forked tail with white tips. Its lower jaw juts past the upper, and both are set with fangs of uneven size. It hangs almost motionless, then takes its prey in one very fast rush; it goes for a flash, which is why divers do not wear shiny things near one. Drawn about 2 m long in the dive, a big one.',
    palette: { back: '#55707a', flank: '#c9d5d8', belly: '#f1f5f3', bar: '#2f4049', blotch: '#1d252b', fin: '#4f626b', tip: '#f4f6f2', mouth: '#2a1c20', tooth: '#fbf8ec', gill: '#61727a', eye: '#efe3a2', glint: '#f6fbff' },
    build: (pal) => model.barracuda(pal), swim: { amp: 0.045, waves: 1.3, nose: 0.5, length: model.BARRA.length }, beat: [1.6, 3.2], material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.04 },
    assemble(a, pal) {
      const mat = a.body.material, before = mat.onBeforeCompile; let shape = null; const amp0 = a.spec.swim.amp; // the swim's shape, caught as it compiles: its x is the amplitude
      mat.onBeforeCompile = (sh, r) => { before(sh, r); shape = sh.uniforms.uSwimShape; };
      // the glint: a band round the body, its size read from the model's sections where it is
      const pos = [], n = 10; for (let k = 0; k < n; k++) { const a0 = (k / n) * Math.PI * 2, a1 = ((k + 1) / n) * Math.PI * 2; for (const [aa, zz] of [[a0, -0.035], [a1, -0.035], [a1, 0.035], [a0, -0.035], [a1, 0.035], [a0, 0.035]]) pos.push(Math.sin(aa), Math.cos(aa), zz); }
      const gg = new THREE.BufferGeometry(); gg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      const gm = new THREE.MeshBasicMaterial({ color: pal.glint, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), glint = new THREE.Mesh(gg, gm);
      glint.visible = false; a.body.add(glint); a.owned.push(gg, gm); a.parts = { glint };
      let stiff = 0, t = Math.random() * 9;
      const sec = [0, 0, 0, 0], run = (k) => { const z = 0.62 - k * 1.22, [w, up, dn] = model.barraAt(z, sec); glint.position.set(0, (up - dn) / 2, z); glint.scale.set(w * 1.18 + 0.006, (up + dn) / 2 * 1.14 + 0.006, 2.2); gm.opacity = 0.85 * Math.sin(Math.PI * Math.min(1, k)); glint.visible = gm.opacity > 0.01; };
      a.mood = (dt, { state = 'hang', k = 0, speed = 0 } = {}) => { t += dt;
        const want = state === 'windup' ? 1 : state === 'rush' ? 0.6 : 0; stiff += (want - stiff) * (1 - Math.exp(-(want > stiff ? 14 : 3) * dt));
        if (shape) shape.value.x = amp0 * (1 - 0.85 * stiff);
        a.tick(dt * (state === 'windup' ? 0.15 : state === 'stun' ? 0.3 : 1), state === 'rush' ? 4 : state === 'glide' ? 1.2 : state === 'watch' ? 0.25 + 0.4 * k : 0.15 + speed * 0.3);
        if (state === 'windup') run(k); else if (glint.visible) { gm.opacity = Math.max(0, gm.opacity - dt * 3); glint.visible = gm.opacity > 0.01; } };
      a.rig = { triangles: a.body.geometry.attributes.position.count / 3,
        show(dt, state) { const cyc = (t % 3) / 3; // the library: the wind-up shown on a loop (stiff, the glint running down), the rush as a swim
          a.mood(dt, { state: state.id === 'windup' ? (cyc < 0.45 ? 'windup' : 'watch') : state.id, k: state.id === 'windup' ? cyc / 0.45 : state.id === 'watch' ? 1 : 0, speed: state.speed || 0 });
          a.object.rotation.z = state.wobble ? 0.4 * Math.sin(t * 9) : 0; } };
    },
    states: [{ id: 'hang', name: 'Hanging still', speed: 0 }, { id: 'watch', name: 'Watching a glint', speed: 0 }, { id: 'windup', name: 'The wind-up: stiff, a glint runs down it', speed: 0 }, { id: 'rush', name: 'The snatch', speed: 4 }, { id: 'stun', name: 'Stunned by a ram', speed: 0, wobble: true }] },
  { id: 'angler', group: 'Hunters', name: 'Angler', bands: [2, 3, 4], length: 1.6, role: 'Hangs behind one warm light and lunges at what comes to it. It swallows a bait whole.',
    about: 'A globe of a fish, all mouth, with a rod over its head. It sits on the old lamp plinths, where the lamps used to be.',
    palette: { back: '#221d36', skin: '#322d4b', wart: '#2a2540', belly: '#4d4770', gum: '#2a0f20', fins: '#474066', finTip: '#6a6190', eye: '#c8ecff', lure: '#ffd27a', glow: '#ffc56a' },
    build: (pal) => model.angler(pal), swim: { amp: 0.07, waves: 1.5, nose: 0.6, length: 1.6 }, beat: [1.6, 4.4],
    assemble(a, pal) { const g = new THREE.Group(), m = new THREE.MeshBasicMaterial({ color: pal.lure }), bulb = new THREE.Mesh(BULB, m), glow = sprite(a, pal.glow, 1.7); a.owned.push(m); bulb.position.set(...model.ANGLER_ROD); glow.position.copy(bulb.position); g.add(a.body, bulb, glow); a.object = g; a.parts = { bulb, glow }; },
    states: [{ id: 'lurk', name: 'Lurking', speed: 0, lure: 1.7 }, { id: 'lunge', name: 'Lunging', speed: 1, lure: 2.6 }, { id: 'stun', name: 'Dazzled', speed: 0, lure: 0.3, wobble: true }] },
  { id: 'drifter', group: 'Hunters', name: 'Spined drifter', bands: [1, 2, 3, 4], length: 1.3, role: 'Hunts nothing. Costs a segment to brush against; head first, a dash breaks it.',
    about: 'An urchin adrift: plates in five bands, and spines lit at the tip so it can be seen coming.',
    palette: { test: '#4a2f63', band: '#6a4585', spine: '#c2577e', tip: '#ff9db8' },
    build: (pal) => model.drifter(pal), swim: null, beat: [0, 0], spin: [0.25, 0.4, 0],
    states: [{ id: 'drift', name: 'Drifting', speed: 0 }] },
  { id: 'leech', group: 'Hunters', name: 'Leech', bands: [1, 2, 3, 4], length: 1.0, role: 'Fastens on the body and eats what you have eaten. A dash throws it off; a tight coil crushes it.',
    about: 'A lamprey: an eel of a body with a ring of teeth at one end and a row of gill pores behind the eye.',
    palette: { back: '#2b2038', flank: '#4a3560', belly: '#8d7aa0', fin: '#ff9db8', eye: '#eaff7c' },
    build: (pal) => model.leech(pal), swim: { amp: 0.06, waves: 4.6, nose: 0.5, length: 1.0 }, beat: [5, 3],
    states: [{ id: 'roam', name: 'Searching', speed: 1 }, { id: 'fed', name: 'Fastened on', speed: 0, rate: 0.6 }] },
  // The Leech's second grade (foes.js, LEECHES.swallower, says what it does): the black swallower. Its pieces are the body, the lower jaw on its hinge, the belly sac
  // drawn see-through and, inside it, one folded oarfish segment for each it has swallowed (a.fill(n)); mood(dt, { state, near, gulp }) is how foes.js says what it is doing
  { id: 'swallower', group: 'Hunters', name: 'Black swallower', bands: [3, 4], length: model.SWALLOWER.length,
    role: 'The Leech’s second grade. It fastens on the tip of your tail and swallows you a segment at a time, and a dash will not shake it. Shed your tail and it goes with it; or drag your tail along a wall, a column or coral and it is scraped off, stunned. Before it fastens on, a ram, a loop or a blast takes it, as a Leech.',
    about: 'A small black fish of the deep, about a quarter of a metre (drawn larger here), with a long head and a mouth that opens past its eyes onto long folding fangs. Its belly stretches into a thin pale bag, so what it has swallowed shows through: here, your own segments. It has a faint light in its eyes and along its flanks; the real one has none.',
    palette: { back: '#141017', flank: '#211a24', belly: '#352b34', fin: '#2b222d', mouth: '#0b0608', lum: '#4a6fa8', eye: '#8ff0ff', sac: '#e6d3cf', sacTop: '#b9a3a8' },
    build: (pal) => model.swallower(pal), swim: { amp: 0.035, waves: 1.6, nose: 0.3, length: 0.6 }, beat: [6, 4], material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.05 },
    deep: [1.2, 1.2, 1.8, 2.6, 3.2], gape: { near: 2.4, close: 0.6, wide: 1.05, on: 0.55, gulp: 1.2, rest: 0.06, slack: 0.4, rate: 9 },
    assemble(a, pal) { const spec = a.spec, S = model.SWALLOWER, G = spec.gape, H = S.hinge;
      const pivot = new THREE.Group(), jawGeo = model.swallowerJaw(pal), jaw = new THREE.Mesh(jawGeo, a.body.material);
      jaw.castShadow = true; pivot.position.set(...H); jaw.position.set(-H[0], -H[1], -H[2]); pivot.add(jaw); a.body.add(pivot);
      const sacGeo = model.swallowerBelly(pal), sacMat = new THREE.MeshLambertMaterial({ vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, side: THREE.DoubleSide, flatShading: true, emissive: '#ffd7c8', emissiveIntensity: 0 });
      const sac = new THREE.Mesh(sacGeo, sacMat); sac.position.set(...S.belly.at); sac.renderOrder = 3; a.body.add(sac);
      const segMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.12 }), segGeo = gulpGeo(), inside = [];
      for (let i = 0; i < 5; i++) { const g = new THREE.Mesh(segGeo, segMat); g.visible = false; g.renderOrder = 2; a.body.add(g); inside.push(g); }
      const eyes = [1, -1].map((x) => { const e = sprite(a, pal.eye, 0.09); e.position.set(x * 0.045, 0.03, 0.235); e.material.opacity = 0.7; a.body.add(e); return e; }); // a faint light round each eye, so it can be found in the dark
      a.owned.push(jawGeo, sacGeo, sacMat, segMat); a.parts = { jaw: pivot, sac, inside, eyes };
      const dark = new THREE.Color('#5a4852'), white = new THREE.Color('#ffffff');
      let gape = G.rest, t = Math.random() * 9, shown = 0, want = 0;
      // how full it is: the sac swells down and out and thins until it is see-through, and the segments show in it (up to five drawn; the count itself is foes.js's)
      a.fill = (n, dt = 1) => { want = n; shown += (Math.min(n, 5) - shown) * (1 - Math.exp(-4 * dt)); const f = shown, k = Math.min(1, f);
        sac.scale.set(1 + 0.8 * f, 1 + 1.15 * f, 1 + 0.3 * f); sacMat.opacity = 0.95 - 0.55 * k; sacMat.color.copy(dark).lerp(white, k); sacMat.emissiveIntensity = 0.18 * k;
        const ry = S.belly.ry * sac.scale.y, rz = S.belly.rz * sac.scale.z, m = Math.min(n, 5);
        inside.forEach((g, i) => { g.visible = i < m; if (!g.visible) return; const u = m > 1 ? i / (m - 1) - 0.5 : 0;
          g.position.set(S.belly.at[0] + (i % 2 ? 0.012 : -0.012) * f, S.belly.at[1] - ry * (1 + 0.25 * Math.cos(i * 2.1)), S.belly.at[2] + u * rz * 1.1);
          g.rotation.set(0.3 * Math.sin(i * 1.7), i * 1.9, 0.4 * Math.cos(i * 1.3)); g.scale.setScalar(Math.min(1.25, 0.75 + 0.18 * f)); });
        return shown; };
      a.mood = (dt, { state = 'roam', near = Infinity, gulp = Infinity } = {}) => { t += dt;
        const aim = gulp < 0.6 ? G.gulp * Math.sin(Math.PI * Math.min(1, gulp / 0.6)) + G.on * (gulp / 0.6) : state === 'on' ? G.on + 0.05 * Math.sin(t * 7) : state === 'stun' ? G.slack
          : (state === 'dart' || state === 'hunt') && near < G.near ? G.wide * Math.min(1, (G.near - near) / (G.near - G.close)) : G.rest * (1 + Math.sin(t * 1.1));
        gape += (aim - gape) * (1 - Math.exp(-G.rate * dt)); pivot.rotation.x = gape; return gape; };
      a.depth = (band) => { a.body.material.userData.glow.value = spec.deep[band] ?? 1; };
      a.fill(0);
      a.rig = { triangles: (a.body.geometry.attributes.position.count + jawGeo.attributes.position.count + sacGeo.attributes.position.count + 5 * segGeo.attributes.position.count) / 3,
        show(dt, state, speed) { a.tick(dt * (state.rate || 1), speed); a.object.rotation.z = state.wobble ? 0.35 * Math.sin(t * 14) : 0; a.fill(state.fill || 0, dt);
          a.mood(dt, { state: state.mood || state.id, near: state.id === 'hunt' ? G.close + (G.near + 0.6 - G.close) * (0.5 + 0.5 * Math.cos(t * 1.6)) : Infinity, gulp: state.fill ? (t % 3) : Infinity }); } };
    },
    states: [{ id: 'roam', name: 'Searching', speed: 1 }, { id: 'hunt', name: 'Closing on a tail, its jaw wide', speed: 3 }, { id: 'on', name: 'Fastened on a tail tip', speed: 0, rate: 0.6 },
      { id: 'one', name: 'One of your segments swallowed', mood: 'on', speed: 0, rate: 0.6, fill: 1 }, { id: 'two', name: 'Two swallowed', mood: 'on', speed: 0, rate: 0.6, fill: 2 },
      { id: 'three', name: 'Three swallowed', mood: 'on', speed: 0, rate: 0.6, fill: 3 }, { id: 'stun', name: 'Scraped off, stunned', speed: 0, wobble: true, fill: 1 }] },
  { id: 'hook', group: 'Hunters', name: 'Hook', bands: [0, 1, 2, 3], length: 0.8, role: 'Hangs on a line from above and strikes at a body under it.',
    about: 'Steel, a lead, and the tally tag of whoever set it. The lines come down from the raft, far overhead.',
    palette: { steel: '#d5dee2', shade: '#93a4ad', lead: '#9aa6ad', tag: '#e2566b', bait: '#ffe89a', glow: '#fff1b8', line: '#e8f6f6' },
    build: (pal) => model.hook(pal), swim: null, beat: [0, 0],
    // the line is tied to the eye at the top of the shank, which is 0.2 to one side of the bend: the lead is threaded on the line and the tag hangs off it
    assemble(a, pal) { const g = new THREE.Group(), lm = new THREE.MeshBasicMaterial({ color: pal.line, transparent: true, opacity: 0.5 }), bm = new THREE.MeshBasicMaterial({ color: pal.bait }), line = new THREE.Mesh(LINE, lm), bait = new THREE.Mesh(BAIT, bm); a.owned.push(lm, bm);
      line.position.set(0.2, 0.8, 0); line.scale.y = 70; bait.position.set(-0.05, 0.02, 0); g.add(a.body, line, bait, sprite(a, pal.glow, 0.8)); a.object = g; a.parts = { line, bait }; },
    states: [{ id: 'idle', name: 'Hanging', speed: 0, sway: true }] },

  { id: 'keeper', group: 'Keepers of the rifts', name: 'The Keeper', bands: [2], length: 6, role: 'Its shell turns a ram, and every blow it means to land is shown first: its eyes go to the spot before its claw does. When it has struck and missed it is open: ram a leg then, and ram it again or go round it, and the leg comes off. Four legs, and it is done. With two gone it is quicker, and digs.',
    about: 'A great crab under a dome of plates, its right claw far bigger than its left. Its eyes are on stalks and turn together to what it means to hit; its mouth has two doors that are never still, and four feelers. A numb leg lies low and out to one side, pale, and jerks. Each leg torn off leaves a stump and a crack up the shell, and from two it rages. A giant of the deep, after the Japanese spider crab: it keeps the third rift, in an open basin of columns that its great claw breaks.',
    paintOf: 2, palette: { tone: DISTRICT[2], pale: '#e9dfc0', dark: '#3b2a4d', deep: '#2a1d38', eye: '#eaff7c' }, // (the 3rd band's colour since the swap of 29 Nov)
    build: (pal) => model.keeper(pal), swim: null, beat: [0, 0], material: GUARD,
    assemble(a, pal) { crabRig(a, pal); }, // the shell is the model; its legs, claws, eyes, mouth and feelers are hung on it, and the legs walk (crab.js)
    states: [{ id: 'idle', name: 'Waiting', speed: 0 }, { id: 'walk', name: 'Walking', speed: 1.5 }, { id: 'wary', name: 'Claws up, eyes on you', speed: 0 }, { id: 'snap', name: 'The great claw comes down where its eyes went, and sticks', speed: 0 }, { id: 'sweep', name: 'The great claw goes across', speed: 0 }, { id: 'jab', name: 'A jab of the small claw', speed: 0 }, { id: 'tuck', name: 'Drawn in, about to run', speed: 0 }, { id: 'charge', name: 'Running, sideways', speed: 6 }, { id: 'dig', name: 'Digging in', speed: 0 }, { id: 'feed', name: 'Feeding on a shed tail', speed: 0 }, { id: 'stun', name: 'Hurt', speed: 0 }, { id: 'numb', name: 'A leg numbed: the one to go for', speed: 0 }, { id: 'lame', name: 'Two legs gone, raging', speed: 0 }, { id: 'down', name: 'Beaten', speed: 0 }] },
  { id: 'shearer', group: 'Keepers of the rifts', name: 'The Shearer', bands: [1], length: 7, role: 'It feels the water you move: its line follows a moving tail and slides off a still one. Where its saw crosses your body, what is behind the cut is gone. The saw turns a ram from ahead; from the side, when it is spent or stuck, a ram takes a row of its teeth, and a body drawn round it snaps the saw. Four rows, and it is done.',
    about: 'A sawfish, the saw toothed in the district’s colour: a ray in front and a shark behind. The saw is how it finds you and what it hits you with; each of its teeth is a piece of its own, and one knocked out stays out. Spent, it pants: the gills swell, and the two breathing holes behind its eyes gape and show lit. It keeps the second rift.',
    paintOf: 1, palette: { tone: DISTRICT[1], back: '#3b2a4d', flank: '#55406b', belly: '#d9cfe0', saw: '#e9dfc0', eye: '#eaff7c', gill: '#ff8fb0' },
    build: (pal) => model.shearer(pal), swim: model.SHEARER.swim, beat: [2.2, 0.7], material: GUARD,
    assemble(a, pal) { sawfishRig(a, pal, { halos: [sprite(a, pal.gill, 1), sprite(a, pal.gill, 1)] }); }, // the head, wings and trunk are the model, which bends; the saw, its teeth and the tail are hung on it (sawfish.js)
    states: [{ id: 'idle', name: 'Searching', speed: 1.5 }, { id: 'sense', name: 'Feeling for you', speed: 0.5 }, { id: 'aim', name: 'Winding up', speed: 0 }, { id: 'charge', name: 'Slashing', speed: 6 },
      { id: 'pin', name: 'Pinning', speed: 0 }, { id: 'tired', name: 'Spent, gills heaving', speed: 0.3 }, { id: 'stuck', name: 'Saw stuck in the bed', speed: 0 }, { id: 'jammed', name: 'Saw stuck in a column', speed: 0 }, { id: 'swipe', name: 'Swiping, at what is by its head', speed: 0 }, { id: 'stun', name: 'Hurt', speed: 0 }, { id: 'tooth', name: 'A row of teeth knocked out', speed: 0.3 }, { id: 'gapped', name: 'Two rows of teeth gone', speed: 0.3 }, { id: 'snapped', name: 'The saw snapped, its end on the bed', speed: 0.3 }, { id: 'down', name: 'Beaten', speed: 0 }] },
  { id: 'lamplighter', group: 'Keepers of the rifts', name: 'The Lamplighter', bands: [], length: 3.5, role: 'On the bench for now: in no band (the Workbench brings him, Bring the Lamplighter). Hangs over a rift and lunges. It takes a bait first. Ram or wrap it while its lamp is out.',
    about: 'The angler grown huge, its fins in the district’s colour. He kept the third rift until the Keeper crab came down to it; where he goes next is not decided.',
    paintOf: 2, palette: { tone: DISTRICT[2], back: '#221d36', skin: '#322d4b', wart: '#2a2540', belly: '#4d4770', gum: '#2a0f20', eye: '#c8ecff', lure: '#ffd27a' },
    build: (pal) => model.lamplighter(pal), swim: { amp: 0.16, waves: 1.5, nose: 1.3, length: 3.5 }, beat: [2.2, 0.7], material: GUARD,
    assemble(a, pal) { const g = new THREE.Group(), lure = sprite(a, pal.lure, 3); lure.position.set(0, model.ANGLER_ROD[1] * model.LAMP_SCALE, model.ANGLER_ROD[2] * model.LAMP_SCALE); lure.visible = false; g.add(a.body, lure); a.object = g; a.parts = { glow: lure }; },
    states: [{ id: 'hang', name: 'Hanging', speed: 0, lure: 3 }, { id: 'windup', name: 'Winding up', speed: 0.5, lure: 5 }, { id: 'dim', name: 'Lamp out', speed: 0, lure: 0.4 }] },
  { id: 'warden', group: 'Keepers of the rifts', name: 'The Warden', bands: [3], length: 11, role: 'An eel circling the mouth of the rift, which tightens on a fish inside its ring. Ram its head, or bait the head out and wrap it.',
    about: 'A moray’s head on eleven lengths of body, banded in the district’s colour. It keeps the fourth rift.',
    paintOf: 3, palette: { tone: DISTRICT[3], pale: '#e9dfc0', gum: '#3a1626', eye: '#eaff7c' },
    build: (pal) => model.wardenHead(pal), swim: null, beat: [0, 0], material: GUARD,
    // the body is the game's to lay out: one mesh to a length, widest behind the head
    assemble(a, pal) { a.segments = (n = 11) => Array.from({ length: n }, (_, i) => { const m = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, color: i % 3 ? pal.tone : pal.pale, ...GUARD }); a.owned.push(m); const s = new THREE.Mesh(shared('warden:length', () => model.eelSegment()), m); s.scale.set(0.75 - i * 0.03, 1.3 - i * 0.06, 0.95); return s; }); },
    states: [{ id: 'circle', name: 'Circling', speed: 0 }] },

  { id: 'sum', group: 'The Sum', name: 'The Sum', bands: [4], length: 0.72, role: 'Everything the Long Ones ever paid, joined into one body. It is the wall of the palace hall, and it hunts by closing a loop.',
    about: 'One length of it: a paid tail, pinched and dark where it was joined to the next, still carrying its piece of the dorsal fin. Each takes the colour of the district it was paid in.',
    palette: { own: '#e3c28a' }, build: () => model.sumSegment(), swim: null, beat: [0, 0], run: true,
    // the material its lengths share: each glows a little in its own colour
    flank() { const m = new THREE.MeshStandardMaterial({ color: '#ffffff', vertexColors: true, roughness: 0.86, metalness: 0, flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.16 }); m.userData.waterLightRim = 1; // (water light: the Sum's body takes the rim)
      m.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n#ifdef USE_COLOR\n  totalEmissiveRadiance *= vColor.rgb;\n#endif'); }; return m; },
    states: [{ id: 'wall', name: 'As the wall', speed: 0 }] },
];
// the player's own animal is a component like the rest: its palette is the one oarfish.js is built from, with the belly and body George
// recoloured in the library on 6 Dec written over it (oarfish.js PALETTE still holds the old two: it is only the materials' first colour).
// "As before 6 Dec" (the Workbench's `Look: new / as before 6 Dec`, look.js) puts the old two back.
export const OARFISH_6DEC = { belly: '#cdc9de', body: '#d5a967' };
export const OARFISH_BEFORE_6DEC = { belly: '#b3b1bb', body: '#c9a877' };
NPCS.unshift({ id: 'oarfish', group: 'The oarfish', kind: 'fish', name: 'The oarfish', bands: [0, 1, 2, 3, 4], length: 4.9, role: 'You. Length is health: every segment is a bite you can take, and a longer body goes round a bigger swarm. At each length that opens a bigger kind of swarm the crest stands taller and the fins glow deeper.',
  about: 'Le Gymnètre épée, as the plate has it: a ribbon of a fish with a red crest and a fin the length of its back. It is rebuilt at every change of length, so the same model serves a short body and a long one.',
  palette: { ...Object.fromEntries(Object.entries(FISH).map(([k, v]) => [k[0].toLowerCase() + k.slice(1), v])), ...OARFISH_6DEC }, fishKey: (k) => k[0].toUpperCase() + k.slice(1), swim: null, beat: [0, 0], fixed: true,
  states: [{ id: 'short', name: 'At its shortest', segs: 4 }, { id: 'start', name: 'At the start, and after a death', segs: 10 }, { id: 'second', name: 'Long enough for a middling swarm', segs: 14 }, { id: 'third', name: 'Long enough for a big one', segs: 19 }, { id: 'long', name: 'At its longest', segs: 26 }] });
NPCS.push({ id: 'tailpiece', group: 'Loose things', kind: 'thing', name: 'A shed tail', bands: [0, 1, 2, 3, 4], length: 0.65, fixed: true, paletteFrom: 'oarfish', role: 'The end of the tail, dropped as bait (one segment, or up to three: Settings, Shed) or bitten off. Hunters go to it; a shell that rode on it gives the bait its other power.',
  about: 'A length of the oarfish’s own tail, loose in the water, the cut end showing. It has no colours of its own: it is the oarfish’s, so change those and this follows.',
  palette: {}, build: (pal) => model.tailPiece(pal), baked: true, swim: null, beat: [0, 0], material: {}, show: { scale: 1.6, n: 1, lift: 1.2, spin: true }, states: [{ id: 'still', name: 'Adrift' }] });
// The squid, the moon jelly and the sea nettle live in the first band, at the bloom water (bloom.js says what they do; this says how they look).
// The helmet jelly and the box jelly are still only to be looked at: nothing spawns them and they have no band (so nothing that goes by band can place them).
// `bring`: the pause menu's testing tools can put one in the water beside the fish, to be looked at where it would live.
NPCS.push({ id: 'squid', group: 'Rivals', name: 'Squid', bands: [0], bring: true, length: model.SQUID.length, role: 'A shoal of five lives by the bloom water and hunts the same small fish you do: it takes them one at a time, and leaves a swarm thinner. Come on at it gently and a squid makes itself big and gives ground; harder, it goes pale and jets off; hard, it leaves a copy of itself in ink and the whole shoal scatters, to gather again later. Come close slowly enough and the shoal lets you stay, and hunts no more this visit.',
  about: 'A big-finned squid, a metre of mantle and as much again of arms. The fins run down the whole mantle, so the back of it is an arrowhead. Eight arms and two long tentacles with clubs, each a piece of its own that trails through the water by itself, as the oarfish’s oars do.',
  palette: { back: '#f79fbd', flank: '#ee7fa8', belly: '#fbd3e2', fin: '#f48db3', finUnder: '#dcb0e4', fleck: '#ffe6ef', arm: '#ea6f9b', armUnder: '#f9cfe0', sucker: '#fff4f6', eye: '#fff3f1', pupil: '#221a2e', pale: '#fff1ee' },
  build: (pal) => model.squid(pal), swim: null, beat: [0, 0], material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.06 },
  assemble(a, pal) { squidRig(a, pal); }, // the mantle and head are the model; its ten arms are hung on it, and trail (squid.js, strands.js)
  states: [{ id: 'hover', name: 'Hovering', speed: 0 }, { id: 'jet', name: 'Jetting', speed: 2.6 }, { id: 'turn', name: 'Turning', speed: 1.1 }, { id: 'alarm', name: 'Alarmed', speed: 0 }, { id: 'reach', name: 'Reaching', speed: 0 }, { id: 'bluff', name: 'Bluffing: big and dark, giving ground', speed: 0 }, { id: 'flee', name: 'Pale, jetting away', speed: 2.6 }] });
// The Tail-biters' mega grade (foes.js BITERS.mega says how a pack hunts): the Humboldt squid, made by the squid's own model and rig with a shape of its
// own (critters.js HUMBOLDT, with its sources): heavier, the fins an arrowhead at the back only, thick arms, dark red; drawn HUMBOLDT_SIZE times the
// model, so about 2.75 m from the fins' point to the arm tips (the bloom's squid is 2.4). What the player reads, from far: slow waves of red and pale
// running down it while the pack closes (squid.js SKIN: never a strobe, under three changes a second anywhere); one gone pale all over in a third of a
// second, still and lit, with its arms to a point, is the one about to strike (`glare`, a soft white light over it, also seen through the band's dark);
// spent, it hangs dull and pale-pink and reddens slowly; stunned, and jetting back out of the fight, it is dark and dull. drive(dt, { x, y, z, yaw, pitch, state }) is how foes.js
// says where it is and what it is doing (never a pose).
export const HUMBOLDT_SIZE = 1.25;
const HUMBOLDT_MOOD = { roam: 'swim', close: 'dart', hold: 'circle', cover: 'circle', tell: 'tell', lunge: 'strike', spent: 'spent', flee: 'retreat', stun: 'dazed', retreat: 'retreat', decoy: 'dart', chew: 'aim', circle: 'circle', rest: 'swim' };
NPCS.push({ id: 'humboldt', group: 'Hunters', name: 'Humboldt squid', bands: [3, 4], length: +(model.HUMBOLDT.length * HUMBOLDT_SIZE).toFixed(2),
  role: 'The Tail-biters\u2019 heaviest grade. Hunts in packs of three: one comes up behind the tail, two go out ahead on either side of the way you are heading, and then they strike in quick turns, three segments a strike. The one about to strike goes pale and still: dash on, or turn on it. It fears your head. A dash head-first or a coil round it only stuns it: it falls back while the other two cover it and come at you harder, and it is back soon after. Only the Spine (the one that strikes you dies of it) or the Tusk on a dash kills one. A shed tail draws one of the pack off while the other two keep on. Often the best answer is to sprint away: a pack will not follow you far from its water.',
  about: 'A big dark-red squid, heavier than the pink ones of the bloom water, its fins a single arrowhead at the back of the mantle, its arms thick and crowded with suckers. Hunting, slow bands of red and pale run down its body, as colour moves over the real ones when they hunt together. It lives in the fourth band beside the kitefin, and in the fifth in its place.',
  palette: { back: '#6e1a28', flank: '#8a2434', belly: '#c4636c', fin: '#7c1f2d', finUnder: '#b04f5b', fleck: '#d77f86', arm: '#85222f', armUnder: '#c35c66', sucker: '#f3d6d2', eye: '#ffe4cf', pupil: '#130b10', pale: '#fff6f0', glare: '#fff0e6' },
  build: (pal) => model.squid(pal, model.HUMBOLDT), swim: null, beat: [0, 0], material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.1 },
  // its skin's own light follows the skin: a dull red glow when red (so it reads red, not grey, in the deep bands' blue dark, where a white glow made
  // it a flat grey shape), white and brighter when it flashes white (`glow`: [red, white] intensities)
  glow: [0.32, 0.5],
  assemble(a, pal) { const rig = squidRig(a, pal, model.HUMBOLDT, { waves: true }), glare = sprite(a, pal.glare, 1), mat = a.body.material, red = new THREE.Color(pal.flank), white = new THREE.Color(pal.pale), G = a.spec.glow;
    a.object.add(glare); glare.position.set(0, 0.05, -0.25); glare.visible = false; a.parts.glare = glare;
    a.object.scale.multiplyScalar(HUMBOLDT_SIZE); let lit = 0;
    // the glare comes up once over the tell's front (a third of a second) and goes over half a second: never a pulse (squid.js SKIN)
    const tone = (dt, tell) => { lit = tell ? Math.min(1, lit + dt / SKIN.time.tell) : Math.max(0, lit - dt / 0.5); glare.visible = lit > 0.02; glare.material.opacity = lit; glare.scale.setScalar(2.6 * lit + 0.4);
      const k = Math.min(1, Math.max(0, rig.pose.blanch)); mat.emissive.copy(red).lerp(white, k); mat.emissiveIntensity = G[0] + (G[1] - G[0]) * k; }; // (the whole body's, for whatever reads it; the skin's own light is drawn point by point, below)
    rig.uniforms.uGlowR.value.copy(red).multiplyScalar(G[0]); rig.uniforms.uGlowW.value.copy(white).multiplyScalar(G[1]); rig.uniforms.uGlowOn.value = 1; // its light follows its waves, point by point (squid.js)
    a.drive = (dt, st) => { const mood = HUMBOLDT_MOOD[st.state] || 'hover';
      rig.update(dt, { x: st.x, y: st.y, z: st.z, yaw: st.yaw, pitch: st.pitch || 0, mood, rate: st.rate || 1.4 }); tone(dt, mood === 'tell'); return mood; };
    const show = rig.show; rig.show = (dt, state, speed) => { show(dt, state, speed); tone(dt, state.id === 'tell'); }; },
  states: [{ id: 'hover', name: 'Roaming', speed: 0 }, { id: 'dart', name: 'Hunting: jetting, bands of red and pale running down it', speed: 3 }, { id: 'circle', name: 'Holding its place in the pack', speed: 1.2 }, { id: 'tell', name: 'About to strike: pale and still', speed: 0 }, { id: 'reach', name: 'Striking', speed: 0 }, { id: 'spent', name: 'Spent after a strike', speed: 0 }, { id: 'dazed', name: 'Stunned: dark and dull', speed: 0 }] });
// Four jellyfish, made the same way and first made to be looked at. Each is a bell part clear over what is inside it, with every arm and tentacle
// a piece of its own (jelly.js, strands.js). The moon jelly and the sea nettle live at the bloom water in the first band, the box jelly in the kelp forest's clearing
// (kelpwood.js); the helmet jelly nothing spawns yet.
const JELLY = { group: 'Not yet in the dive', bands: [], bring: true, swim: null, beat: [0, 0], material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.07 }, role: 'Nothing yet. It is a model to look at: no dive has one, and nothing has been decided about what it does.' };
NPCS.push(
  { ...JELLY, id: 'moonjelly', group: 'Company', bands: [0], role: 'Not food, and no danger. Dozens of them hang together in the bloom water, gathered in a shaft of sun; they give way round your body and close behind it, and touching one costs nothing. Small fry shelter under the bells, out of reach from outside: to take them you have to go in among the bells.', name: 'Moon jelly', length: 0.4, about: 'A clear saucer forty centimetres across with four violet horseshoes showing through it, as the real one has. A fine fringe round the rim and four short ruffled arms under it, each a piece of its own. It beats slowly and evenly and never quite stops. A creature of the bright water, seen in numbers.',
    palette: { bell: '#dff1ff', rim: '#ffffff', gonad: '#9a3fe6', gonadPale: '#e3a6ff', canal: '#a78de8', arm: '#e2ccff', frill: '#fbf4ff', fringe: '#f6f8ff' },
    build: (pal) => model.moon(pal), assemble(a, pal) { jellyRig(a, pal, 'moon'); },
    states: [{ id: 'drift', name: 'Drifting', speed: 0 }, { id: 'pulse', name: 'Pulsing', speed: 0.14 }, { id: 'rest', name: 'Flattened, at rest', speed: 0 }] },
  { ...JELLY, id: 'nettle', group: 'Hunters', bands: [0], role: 'Hunts nothing and cannot chase. A few hang at the edge of the bloom water, holding against the current, their trains streaming out with it. The train stings: a segment, two if much of your body crosses it. The bell does not: pass a nettle by its bell, up-current of it.', name: 'Sea nettle', length: 3, about: 'An amber bell half a metre across, darkest at the rim, and behind it a train: twenty-four fine dark red tentacles, each a piece of its own, round four long pale ruffled arms wound in spirals. It beats hard; the train streams out on the stroke and catches up as the bell fills. Fishing, it lets the tentacles hang wide like a net.',
    palette: { bell: '#f2a53f', rim: '#b24c2a', ray: '#ffe0a0', lappet: '#8a3524', gut: '#ffe9cf', gutDark: '#f3c79d', arm: '#fff3e6', frill: '#f7c3ae', tentacle: '#8c2437', tentacleTip: '#cf5f6f' },
    build: (pal) => model.nettle(pal), assemble(a, pal) { jellyRig(a, pal, 'nettle'); },
    states: [{ id: 'drift', name: 'Drifting', speed: 0, lift: 1.15 }, { id: 'pulse', name: 'Pulsing', speed: 0.3 }, { id: 'turn', name: 'Turning', speed: 0.3 }, { id: 'fish', name: 'Fishing, tentacles spread', speed: 0, lift: 1.0 }] },
  { ...JELLY, id: 'helmetjelly', name: 'Helmet jelly', length: 0.9, about: 'Taller than it is wide and coming to a point: a dark red cone inside a dome as clear as glass, a groove round it, and under the groove a crown of sixteen lappets. Twelve thick stiff tentacles, which it carries up and ahead of itself. Touched, a blue-green light runs round the crown. An animal of the dark water: daylight harms the real one.',
    palette: { glass: '#ffd9e2', core: '#4a0818', coreLit: '#6b1024', crown: '#8a1629', crownDark: '#620f20', lappet: '#b8303f', mouth: '#2c0610', tentacle: '#9a1f30', tentacleTip: '#ee7f6c', light: '#74ffe4' },
    build: (pal) => model.helmet(pal), assemble(a, pal) { jellyRig(a, pal, 'helmet', { halo: sprite(a, pal.light, 1) }); }, material: { ...JELLY.material, emissive: '#ff5a66', emissiveIntensity: 0.13 }, // it carries a little red light of its own: red is the first colour the deep takes away
    states: [{ id: 'drift', name: 'Drifting', speed: 0 }, { id: 'pulse', name: 'Pulsing', speed: 0.1 }, { id: 'lit', name: 'Touched: lit', speed: 0 }, { id: 'reach', name: 'Tentacles turned down', speed: 0 }] },
  { ...JELLY, id: 'boxjelly', group: 'Hunters', bands: [0], role: 'One keeps the clearing at the far end of the kelp forest, and the shell that lies in its middle. It patrols, slowly, across the middle and back. It sees: it turns away from your body, and a body laid round it hems it in, so it can be herded with your length. Its tentacles sting by how much of you they touch: a segment for a brush, two for crossing them, three for lying along them. It cannot take you below six segments.', name: 'Box jelly', length: 1.5, about: 'A clear bell that is square from above, a pale rib down each corner and a dark eye low on each side. At each corner a stalk like a hand, with a long ringed ribbon of a tentacle from every finger (five here; the real sea wasp has up to fifteen). Unlike the others it goes somewhere: quick strokes, the tentacles drawn up short behind it. To fish it lets them out, tips over and sinks.',
    palette: { bell: '#bfe3ff', rib: '#f4fbff', gut: '#ffc4d8', gonad: '#e9d6ff', eye: '#1b1730', pedal: '#e6f4ff', tentacle: '#cfe0ff', band: '#6f8fe8' },
    build: (pal) => model.box(pal), assemble(a, pal) { jellyRig(a, pal, 'box'); }, material: { ...JELLY.material, emissive: '#bfe2ff', emissiveIntensity: 0.2 }, // the real one is all but invisible; this one has to be seen
    states: [{ id: 'drift', name: 'Drifting', speed: 0, lift: 0.45 }, { id: 'pulse', name: 'Pulsing', speed: 0.9 }, { id: 'turn', name: 'Turning sharply', speed: 0.7 }, { id: 'fish', name: 'Fishing: tipped over, sinking', speed: 0, lift: -0.55 }] });
// ================================================================ the octopus: the neighbour in his garden (garden.js), and the Mason, a model first
// One animal at two sizes, both planned: a neighbour for the first band, about 2.3 m across its arms, and a keeper for later, the Mason, about 5.8 m,
// older and heavier (shorter, thicker arms, a bigger sac, taller horns over its eyes). The same model and the same rig (octopus.js), told which
// form it is (OCTO.forms in critters.js). The neighbour keeps an octopus's garden in every band (garden.js); the Mason is not in the dive yet, and
// nothing has been decided about what it does. The testing tool brings either to look at (sandpets.js). `skins`: the library offers each skin with every movement (library.js), as well as the mood's own.
const OCTO_STATES = (crawl, jet, carry) => [{ id: 'den', name: 'At rest in its den, arm tips feeling', speed: 0 }, { id: 'crawl', name: 'Crawling on its arms', speed: crawl }, { id: 'jet', name: 'Jetting, mantle first', speed: jet },
  { id: 'reach', name: 'Reaching with one arm, taking a thing under the web', speed: 0 }, { id: 'carry', name: 'Carrying it under the web, on stiff arms', speed: carry }, { id: 'throw', name: 'Going dark, and throwing it', speed: 0 }];
const OCTO_SKIN_NAMES = [['', 'Its own'], ['pale', 'Pale'], ['mottled', 'Mottled, skin raised'], ['dark', 'Dark'], ['blanched', 'Blanched'], ['clouds', 'Passing clouds']];
const OCTOPUS = { group: 'Not yet in the dive', bands: [], bring: true, swim: null, beat: [0, 0], material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.04 }, skins: OCTO_SKIN_NAMES,
  role: 'Nothing yet. It is a model to look at: no dive has one, and nothing has been decided about what it does. Planned: a neighbour in the first band that builds a den of stones and throws things, going dark before a hard throw.' };
NPCS.push(
  { ...OCTOPUS, id: 'octopus', name: 'Octopus', length: 2.3, lift: 0.45, group: 'Company', bands: [0, 1, 2, 3, 4],
    role: 'No danger, and nothing to eat: a craftsman. He keeps a garden in every band, in a quiet corner far from where you start: dishes in a line with a stone head at one end, his den in the broken wall behind them, his hoard stone beside it. Bring your head to his den and press the interact key: he lays the shells off your body into his dishes. Pick a shell, then the dish it should go to, and he carries it there; back at his den, take them back in the new order, for a few discs. Swim off and he puts them back as they were, for nothing. At his hoard stone he lays your coat of discs another way, free, because he loves touching money.',
    about: 'A day octopus, the kind that hunts on shallow reefs by day: a round baggy mantle behind its head, eyes raised on bumps with a horn over each and a pupil like a bar that stays level however it tilts, and eight stout arms five times as long as the mantle, thick at the root and fine at the tip, each a piece of its own, joined at the base by a web. Reddish brown netted with cream, a dark ringed false eye on each side, the underside and suckers pale. Its skin goes pale, mottled, near black, blanched, or runs with passing shadows, and it can raise points of skin. It sits in a den, crawls on its arms, jets mantle first, takes a stone or a shell under its web, walks on stiff arms carrying it, and throws it with its siphon.',
    palette: { base: '#a8573f', pale: '#efd8c0', dark: '#30111b', net: '#552020', under: '#f4dfd1', blanch: '#fbf5ec', ring: '#2a1420', ocellus: '#43265a', ocellusMid: '#9a86c0', sucker: '#f8e8da', eye: '#e8c35e', pupil: '#17121b', rim: '#3b2230', mouth: '#2a1218', stone: '#8d8a80', shell: '#f6e2d0', shellBand: '#d9826a' },
    build: (pal) => model.octopus(pal, model.OCTO.forms.neighbour), assemble(a, pal) { octopusRig(a, pal, 'neighbour'); },
    states: OCTO_STATES(0.3, 1.6, 0.15) },
  { ...OCTOPUS, id: 'mason', name: 'The Mason (octopus)', length: 5.8, lift: 1.3,
    role: 'Nothing yet. A model to look at: the same octopus grown old and huge, planned as a keeper for later. Nothing has been decided about what it does.',
    about: 'The octopus at keeper size: a mantle as long as a man is tall and arms near three metres, shorter for its size and much thicker than the neighbour’s, a heavier sac, taller horns over its eyes and more raised points of skin. Older, darker and rosier. The same rig and the same moves: den, crawl, jet, a stone taken under the web, stilt walking, the dark throw.',
    palette: { base: '#9e4a62', pale: '#e8d0c6', dark: '#2a0f1d', net: '#5a2240', under: '#efd9d2', blanch: '#f8f1ec', ring: '#21101a', ocellus: '#3a2050', ocellusMid: '#8a76b0', sucker: '#f3e2da', eye: '#eaff7c', pupil: '#17121b', rim: '#33202c', mouth: '#24101a', stone: '#9aa6a0', shell: '#efe0c4', shellBand: '#c48a5c' },
    build: (pal) => model.octopus(pal, model.OCTO.forms.mason), assemble(a, pal) { octopusRig(a, pal, 'mason'); },
    states: OCTO_STATES(0.55, 3, 0.3) });
// The Mason as a keeper (mason.js fights, masonrig.js poses): the same 5.8 m octopus in his jar. He keeps the first rift (since the swap of 29 Nov;
// the Workbench can still build a spare one, Fight the Mason). The plain octopus above (`mason`) is the model as it was, for the Bring button; this is the keeper.
NPCS.push({ ...OCTOPUS, id: 'masonkeeper', name: 'The Mason', group: 'Keepers of the rifts', bands: [0], bring: false, length: 5.8, lift: 1.3, skins: undefined,
  role: 'He keeps the first rift. He sits in a big jar worn like a helmet, only his eyes showing, in a den of column drums. Ramming the jar only rings it, and he bites from its mouth. Coil round the jar and squeeze: it cracks in three stages and breaks, while his arms reach out and bite. Bare, he runs for the next jar or drum on his ground: ram him or coil round him before he gets into it. Three times caught and he is beaten. After two, he holds two drums as shields and throws shards: coil them off, or bait them away. A shed tail draws him half out of his jar, and then a ram on him works. Or bribe him: 40 discs at his stone on the rift’s bank.',
  about: 'The octopus at keeper size, after the coconut octopus, which carries shell halves on the sand and hides in them: a heavy old animal in a storage jar of the ruins, mouth down over his head and mantle, his eyes looking out under its front rim. The jar cracks from the rim in stages; bare he goes pale with dark rings round his eyes. His arms reach and bite one segment at a time, each raised high first with its tip toward the part it will take; going dark is the tell before he throws.',
  palette: { base: '#9e4a62', pale: '#e8d0c6', dark: '#2a0f1d', net: '#5a2240', under: '#efd9d2', blanch: '#f8f1ec', ring: '#21101a', ocellus: '#3a2050', ocellusMid: '#8a76b0', sucker: '#f3e2da', eye: '#eaff7c', pupil: '#17121b', rim: '#33202c', mouth: '#24101a', stone: '#9aa6a0', shell: '#efe0c4', shellBand: '#c48a5c',
    clay: '#c98a5a', clayIn: '#3a2418', paint: '#7a3b34', drum: '#b9b2a2', crack: '#f4d7ae', crackLit: '#ffb36a' },
  build: (pal) => model.octopus(pal, model.OCTO.forms.mason), assemble(a, pal) { masonRig(a, pal); },
  states: MASON_STATES });
// the two sets of colours everything built of stone is made from. They are not things: they are what things are tinted with
NPCS.push(
  { id: 'paint', group: 'Colours of the world', kind: 'tokens', name: 'District paint', bands: [0, 1, 2, 3, 4], length: 6, fixed: true, role: 'One colour to a band. It is on the top slab of every column, the caps of the well curbs, the seal over a guarded well, and the lengths of the Sum paid in that band.',
    about: 'The fin’s own reds, paler above and deeper below; the last is the body’s gold. The keepers of the rifts take their band’s colour too, unless given one of their own.',
    palette: Object.fromEntries(DISTRICT.map((c, i) => [`band${i + 1}`, c])), swim: null, beat: [0, 0], states: [{ id: 'row', name: 'The five bands' }] },
  { id: 'stone', group: 'Colours of the world', kind: 'tokens', name: 'Stone', bands: [0, 1, 2, 3, 4], length: 6, fixed: true, role: 'The stone of each band’s ruins. Each block takes this colour or one of a few near it.',
    about: 'Stone weathers from the top down: the shallow ruins are the oldest and greenest, the deepest are clean.',
    palette: { band1: '#c3cfae', band2: '#d2d8c2', band3: '#dde0cf', band4: '#e2e3d8', band5: '#e8e8e0' }, swim: null, beat: [0, 0], states: [{ id: 'row', name: 'The five bands' }] });
export const NPC = Object.fromEntries(NPCS.map((s) => [s.id, s]));
// The library lists its groups in this order. Other files add their own things to it with register().
export const GROUPS = ['The oarfish', 'Swarms', 'Company', 'Rivals', 'Hunters', 'Keepers of the rifts', 'The Sum', 'Not yet in the dive', 'Shells', 'Loose things', 'Things that grow', 'On the bed', 'Stonework', 'Colours of the world'];
export function register(spec) { const full = { bands: [0, 1, 2, 3, 4], swim: null, beat: [0, 0], palette: {}, states: [{ id: 'still', name: 'As it stands' }], kind: 'thing', fixed: true, ...spec }; NPCS.push(full); NPC[full.id] = full; return full; }
export const inOrder = () => [...NPCS].sort((a, b) => GROUPS.indexOf(a.group) - GROUPS.indexOf(b.group));
export const swarmFor = (band) => ['sprat', 'sprat', 'lanternfish', 'lanternfish', 'ghostfish'][band] || 'sprat';

// ---------------------------------------------------------------- changes made in the library, kept in this browser
const HEX = /^#[0-9a-f]{6}$/i;
let saved = null;
const load = () => { if (!saved) { try { saved = JSON.parse(localStorage.getItem('oarfish.npc')) || {}; } catch { saved = {}; } prune(); } return saved; };
// a stored oarfish colour equal to the shipped one is no change (George's own belly and body became the shipped ones on 6 Dec): dropped, so the
// "as before 6 Dec" switch can show the old two in his browser too
function prune() {
  const o = saved.oarfish, d = NPC.oarfish?.palette; if (!o?.palette || !d) return;
  let n = 0; for (const [k, v] of Object.entries(o.palette)) if (typeof v === 'string' && d[k] && v.toLowerCase() === d[k].toLowerCase()) { delete o.palette[k]; n++; }
  if (!n) return; if (!Object.keys(o.palette).length && o.scale === undefined) delete saved.oarfish; keep();
}
const keep = () => { try { localStorage.setItem('oarfish.npc', JSON.stringify(saved)); } catch { /* storage is off: the changes last as long as the page */ } };
export const tweaks = {
  of: (id) => load()[id] || null,
  changed: () => Object.keys(load()).filter((id) => NPC[id]),
  set(id, key, value) {
    const t = load(), o = (t[id] ||= { palette: {} }); o.palette ||= {};
    if (key === 'scale') { if (Math.abs(value - 1) < 0.005) delete o.scale; else o.scale = +value.toFixed(2); }
    else if (!HEX.test(value) || value.toLowerCase() === NPC[id].palette[key].toLowerCase()) delete o.palette[key]; else o.palette[key] = value.toLowerCase();
    if (!Object.keys(o.palette).length && o.scale === undefined) delete t[id];
    keep();
  },
  reset(id) { if (id) delete load()[id]; else saved = {}; keep(); },
  // the changes as a few lines to paste to whoever keeps the code, so they can be written in for everyone
  text() { const ids = tweaks.changed(); return ids.length ? `Oarfish NPC changes, to write into npc.js:\n${ids.map((id) => { const o = load()[id]; return `${id}: ${[...Object.entries(o.palette || {}).map(([k, v]) => `${k} ${v}`), ...(o.scale !== undefined ? [`scale ${o.scale}`] : [])].join(', ')}`; }).join('\n')}` : ''; },
};
// a component as it stands now: its defaults with this browser's changes over them
export function resolve(id, forced = null) {
  const spec = NPC[id], t = load()[id] || {}, palette = { ...spec.palette, ...(id === 'oarfish' && gameLook.before ? OARFISH_BEFORE_6DEC : {}) };
  if (spec.paintOf !== undefined && id !== 'paint') palette.tone = paintOf(spec.paintOf); // a keeper wears its band's colour, unless it has been given one of its own
  for (const [k, v] of Object.entries({ ...(t.palette || {}), ...(forced?.palette || {}) })) if (k in palette && HEX.test(v)) palette[k] = v;
  return { palette, scale: forced?.scale ?? t.scale ?? 1 };
}

// the tints a component hands to whoever scatters it: its palette's tone1, tone2…
export const tonesOf = (id) => { const p = resolve(id).palette; return Object.keys(p).filter((k) => /^tone\d+$/.test(k)).map((k) => p[k]); };
// the paint of a band, and its stone: the stone as a few near colours, moved with the one that can be chosen
export const paintOf = (band) => resolve('paint').palette[`band${band + 1}`];
const STONES = [['#c3cfae', '#b3c6a2', '#a5bd9a', '#bcc9b0'], ['#d2d8c2', '#c4cdb8', '#b9c6b0', '#cdd2bf'], ['#dde0cf', '#cdd2bf', '#c8cfc4', '#d6d9cc'], ['#e2e3d8', '#d8dbd0', '#dedfd6'], ['#e8e8e0', '#e0e1da']];
export function stoneOf(band) {
  const to = new THREE.Color(resolve('stone').palette[`band${band + 1}`]), from = new THREE.Color(STONES[band][0]), d = [to.r - from.r, to.g - from.g, to.b - from.b];
  return STONES[band].map((c) => { const k = new THREE.Color(c); return `#${k.setRGB(Math.min(1, Math.max(0, k.r + d[0])), Math.min(1, Math.max(0, k.g + d[1])), Math.min(1, Math.max(0, k.b + d[2]))).getHexString()}`; });
}

// ---------------------------------------------------------------- building
const cache = new Map();
const shared = (key, build) => { if (!cache.has(key)) cache.set(key, build()); return cache.get(key); };
// the model of a component as it stands now. Shared by every creature of the kind, and never thrown away
export const geometry = (id) => { const look = resolve(NPC[id].paletteFrom || id); return shared(`${id}|${JSON.stringify(look.palette)}`, () => NPC[id].build(look.palette)); };

// One creature. Returns { object (put this in the scene), body (the mesh that swims), parts, look, tick(dt, speed), dispose() }.
// preview: a look to show in place of the saved one, for trying a change before keeping it; its model is the creature's own.
export function make(id, { preview = null } = {}) {
  const spec = NPC[id], look = resolve(id, preview), own = !!preview;
  const material = alive(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide, ...(spec.material || {}) }), { swim: spec.swim });
  const body = new THREE.Mesh(own ? spec.build(look.palette) : geometry(id), material);
  body.castShadow = true; body.rotation.order = 'YXZ';
  const a = { id, spec, look, body, object: body, parts: {}, owned: [material],
    // advance its tail-beat: speed is how fast it is swimming, in metres a second
    tick(dt, speed = 0) { material.userData.swim.value += dt * (spec.beat[0] + spec.beat[1] * speed); },
    dispose() { for (const o of a.owned) o.dispose(); if (own) body.geometry.dispose(); } };
  spec.assemble?.(a, look.palette);
  a.object.scale.multiplyScalar(look.scale);
  rimOn(id, spec.group, a, material); // (water light's rim: a creature's materials are marked; stone, plants and the bed never are)
  return a;
}
// A swarm's fish are drawn all at once, so a swarm component hands over the pieces instead: the model, a material (glow:
// how much light the fish give off at this depth), the tints, how fast the tails beat, and where each fish goes.
export function swarmKit(id, { glow = 0, preview = null } = {}) {
  const spec = NPC[id], look = resolve(id, preview), own = !!preview;
  const material = alive(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide, emissive: '#9fe8ff', emissiveIntensity: glow * 0.8 }), { glow: 1, swim: spec.swim });
  const geo = own ? spec.build(look.palette) : geometry(id);
  return { id, spec, look, geometry: geo, material, tones: [look.palette.tone1, look.palette.tone2, look.palette.tone3, look.palette.tone4], beat: spec.beat[0], place, scale: look.scale, dispose() { material.dispose(); if (own) geo.dispose(); } };
}

// ================================================================ the sand flat: not yet in the dive
// A batch made for the sand flat of the first band, and one animal made for the oarfish's long body. Like the squid and the jellyfish they are
// here to be looked at first: no band has them and nothing has been decided about what they do. Each has its rig in a file of its own (hermit.js,
// trumpet.js, burrow.js, gardeneel.js, puffer.js), with the sources it was read from and the one trait proposed for it at the top. The pause menu's
// testing tool brings each into the water beside the fish (sandpets.js says how each lives there).
const SAND = { group: 'Not yet in the dive', bands: [], bring: true, swim: null, beat: [0, 0], role: 'Nothing yet. It is a model to look at: no dive has one, and nothing has been decided about what it does.' };
for (const spec of [
  { ...SAND, id: 'hermit', name: 'Hermit crab', length: 0.4, material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.08 },
    about: 'The front half of a crab and the soft curled back half of a lobster, living in a shell it did not make. Two pairs of banded walking legs, the right claw far bigger than the left and flat enough to shut the shell like a door, eyes on stalks, two long feelers and two short ones. It can draw right in, peer out over its claw, walk, and climb out of its shell to take another. It comes in four sizes, and wears a plain snail shell or any of the ten the oarfish carries.',
    palette: { body: '#e8553f', bodyPale: '#ffb894', belly: '#ffd9c8', leg: '#ec6a4c', legBand: '#fff1de', claw: '#d9433a', clawTip: '#4a1d2c', eye: '#1b1724', eyeRing: '#f4f0b0', feeler: '#ff8f5e', shell: '#f1e2c4', shellBand: '#c48a5c', shellLine: '#8d503b', mouth: '#38202f', lip: '#ffd3c2' },
    build: (pal) => model.hermit(pal), assemble(a, pal) { hermitRig(a, pal, { shellOf: (kind) => geometry(`shell-${kind}`) }); },
    states: [{ id: 'walk', name: 'Walking', speed: 0.12 }, { id: 'pick', name: 'Picking at the sand', speed: 0 }, { id: 'in', name: 'Drawn in, the big claw for a door', speed: 0 }, { id: 'peer', name: 'Peering out', speed: 0 },
      { id: 'probe', name: 'Feeling an empty shell', speed: 0 }, { id: 'change', name: 'Out of its shell and into the next', speed: 0 }, { id: 'hold', name: 'In a line, holding the shell ahead', speed: 0 }, { id: 'wardrobe', name: 'In each of the shells by turns', speed: 0.1 }] },
  { ...SAND, id: 'trumpet', name: 'Trumpetfish', length: model.TRUMPET.length * model.TRUMPET.size, material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.06 },
    about: 'A stiff stick of a fish, made at 1.4 m where the biggest real ones reach a metre: a tube of a snout with a barbel on the chin, a row of short spines along the back that lie flat or stand, and right at the back the two soft fins it swims by, a small round tail behind them. Mottled red-brown with silvery streaks; it has a yellow phase. It hangs head down among tall things, and it lies close along a big harmless body to get near what it hunts.',
    palette: { back: '#7c3f37', flank: '#b8664b', belly: '#efd2ab', mottle: '#4e2429', streak: '#e9f0f2', fin: '#d6966a', bar: '#24161c', jawLine: '#2b1a20', eye: '#ffd98a', yellow: '#ffcf3a' },
    build: (pal) => model.trumpet(pal), assemble(a, pal) { trumpetRig(a, pal); },
    states: [{ id: 'hang', name: 'Hanging head down', speed: 0 }, { id: 'swim', name: 'Swimming on its back fins', speed: 0.5 }, { id: 'shadow', name: 'Lying along a big body', speed: 1.2 }, { id: 'stalk', name: 'Stalking, snout lowered', speed: 0 }, { id: 'strike', name: 'The strike', speed: 0 }, { id: 'yellow', name: 'Yellow phase', speed: 0 }] },
  { ...SAND, id: 'burrow', name: 'Goby and pistol shrimp', length: model.GOBY.length, material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.06 },
    about: 'A pair at the hole they share in the sand. The goby, yellow with pale blue spots, keeps watch at the mouth propped on its fins; the shrimp, pale and netted brown, all but blind, digs, bulldozing sand out onto the heap with one long red feeler laid on the goby the whole time. A flick of the goby’s tail and the shrimp stops; at real danger the goby goes down the hole head first. The shrimp’s one great claw snaps. Both made four times their size.',
    palette: { yellow: '#ffd23e', back: '#e2a12c', belly: '#fff2b0', spot: '#8fdcff', fin: '#ffc94a', eye: '#2a2230', shell: '#fff1cc', net: '#c8693f', legBand: '#ffe2c4', clawTip: '#5a2a30', feeler: '#e2403a', sand: '#c8c9a6', sandDark: '#b4b693', sandPale: '#d6d5b1', hole: '#2c2a22' },
    build: (pal) => model.burrow(pal), assemble(a, pal) { burrowRig(a, pal, { flash: sprite(a, '#ffffff', 0.2) }); },
    states: [{ id: 'watch', name: 'On watch', speed: 0 }, { id: 'work', name: 'The shrimp at work, its feeler on the goby', speed: 0 }, { id: 'flick', name: 'The goby flicks: a warning', speed: 0 }, { id: 'gone', name: 'Both gone down, the goby head first', speed: 0 }, { id: 'snap', name: 'The shrimp’s snap', speed: 0 }] },
  { ...SAND, id: 'gardeneel', name: 'Garden eels', length: model.GARDEN.long, material: { flatShading: true }, // (the sand: no light of its own; the eels have their own material)
    about: 'A colony in a patch of sand, each eel in its own hole: long, thin and round, white with fine black dots, three big black spots and large eyes. They stand up to two thirds out, facing into the current, sway and pick at what drifts by; in a strong current they draw half in and bend with it; when something comes near they sink into their holes, and rise again slowly once it has gone. One light model, drawn twenty at a time. Made three times their size.',
    palette: { skin: '#f6f3ea', dot: '#2b2730', spot: '#17141c', eye: '#e8e6dc', sand: '#c8c9a6', sandDark: '#b4b693', sandPale: '#d6d5b1', hole: '#2c2a22' },
    build: (pal) => model.eelField(pal), assemble(a, pal) { gardenEelRig(a, pal); },
    states: [{ id: 'feed', name: 'Two thirds out, feeding', speed: 0 }, { id: 'current', name: 'A strong current: half in, bent', speed: 0 }, { id: 'heads', name: 'Only their heads out', speed: 0 }, { id: 'down', name: 'All gone down', speed: 0 }, { id: 'wave', name: 'Something passes: they sink, and rise behind it', speed: 0 }] },
  { ...SAND, id: 'puffer', name: 'White-spotted puffer', length: model.PUFFER.length, material: { flatShading: true, emissive: '#ffffff', emissiveIntensity: 0.07 },
    about: 'A small round pufferfish, brown above with white spots, the belly silvery white, that swims on fluttering fins. It builds a circle in the sand with its body: belly down, ploughing straight furrows in from the edge with its fins beating, sand flying; stirring the middle to fine sand; setting fragments of shell on the peaks. It can blow itself up into a spined ball. Made two and a half times its size; its circle is its own component.',
    palette: { back: '#8a6a45', flank: '#b08a5a', belly: '#f3efe6', spot: '#fffaf0', eye: '#ffe08a', beak: '#f2e8d2', fin: '#d6b98a', silt: '#e6dfbd', bitA: '#fff6ea', bitB: '#ffb3a8' },
    build: (pal) => model.puffer(pal), assemble(a, pal) { pufferRig(a, pal); },
    states: [{ id: 'swim', name: 'Swimming on its fins', speed: 0.2 }, { id: 'plough', name: 'Ploughing a furrow, belly down', speed: 0.25 }, { id: 'stir', name: 'Stirring the middle', speed: 0 }, { id: 'carry', name: 'Carrying a shell to a peak', speed: 0.1 }, { id: 'puffed', name: 'Puffed up', speed: 0 }] },
  { ...SAND, id: 'sandcircle', name: 'A puffer’s sand circle', length: 2.9, material: { flatShading: true }, // (no light of its own: it is the bed, and has to be the bed's colour)
    about: 'The circle the white-spotted puffer builds: twenty-eight radial valleys and ridges round a flat middle of fine sand, with fragments of shell and coral set on the peaks. It can be shown at any stage: the first ring dug, the valleys ploughed rough, the ridges sharpened, finished, and left to flatten after the eggs. Made half as big again as the real one, 2.9 m across.',
    palette: { sand: '#c8c9a6', sandDark: '#adaf8b', sandPale: '#dcdab6', fine: '#e2dfc2', bitA: '#fffaf2', bitB: '#ff8f86' },
    build: (pal) => model.sandCircle(pal), assemble(a, pal) { circleRig(a, pal); },
    states: [{ id: 'build', name: 'Being built, from nothing', speed: 0 }, { id: 'ring', name: 'The first ring', speed: 0 }, { id: 'valleys', name: 'Valleys ploughed', speed: 0 }, { id: 'ridges', name: 'Ridges sharpened', speed: 0 }, { id: 'done', name: 'Finished, shells on the peaks', speed: 0 }, { id: 'left', name: 'Left, flattening', speed: 0 }] },
]) { NPCS.push(spec); NPC[spec.id] = spec; }
// The reef head (reef.js): the trumpetfish lives in the first band now, by the sea rods of the reef, and the reef has a cleaning station, so its cleaners do too.
// (Still `bring`: the testing tool brings one as before, sandpets.js.)
Object.assign(NPC.trumpet, { group: 'Rivals', bands: [0], role: 'Two or three hang head down among the sea rods of the reef head. Swim by one close and it peels off and lies along your flank, turned yellow, riding you as the real one rides a big harmless fish to get near its prey. Close a loop on a swarm with it aboard and it darts out and takes a fish of it, twice at most, and then goes home. A dash, or a coil round nothing, shakes it off; it is a poor swimmer, and a fish that sprints past it is not caught up.' });
NPC.cleaner.bands = [0, 1, 2, 3, 4]; NPC.cleaner.role += ' In the first band, where nothing hunts, the station at the reef head only mends: it gives back what the fish has lost, and a whole fish gets nothing.';
// Four of them now live at the sand flat in the first band (sandflat.js): company, each with a rule of its own and paying in something other than fish
for (const [id, role] of Object.entries({
  gardeneel: 'Not food, and no danger. A colony fills the old cistern rim on the sand flat; each eel sinks into its hole when something comes near fast, and rises again when it is quiet. Cross the meadow slowly and smoothly enough that none goes all the way down: the best crossing is kept in the nest.',
  hermit: 'Not food, and no danger. A line of four waits at a market table on the sand flat, each in one of your kinds of shell. Stop swimming with one of your shells over the table, and it slides off to them; the line moves up one house each, and the smallest crab’s old shell is yours.',
  burrow: 'Not food, and no danger. Two pairs keep burrows on the sand flat. Come in fast and both vanish for a while; hold still near by and the shrimp goes on digging, and after a while pushes up a shell fragment for you to carry.',
  puffer: 'Not food, and no danger. It ploughs a circle on the sand flat, a stage further each visit. Shell fragments carried over it are set on its ridges and hurry it on; a careless body flattens it. Finished, it does you a favour: the next bite costs you nothing, and the nest remembers the circle.',
  sandcircle: 'The puffer’s work on the sand flat, a stage further each visit, kept in the nest between visits. A new one is begun beside the last when it is done.',
})) Object.assign(NPC[id], { group: 'Company', bands: [0], role });
// The hermit crabs' stall and the sand flat's old tables (sandflat.js lays them; George, 28 Nov: 'they have 4 almost identical tables while only
// one of them is working... diversify their surroundings a bit and don't hesitate to add a few new 3d models'). Things, in their own colours.
for (const spec of [
  { id: 'stallfan', name: 'The stall’s windbreak', length: 2.6, build: (pal) => model.stallFan(pal), show: { scale: 1, n: 1 },
    about: 'The flat valve of a great scallop, propped on two driftwood posts behind the hermit crabs’ table and leaning back from it, its ribs fanned up. Seen from across the sand flat it says which table is the stall; from above it is a fan behind the table and leaves the top clear.',
    palette: { shell: '#f4a08e', rib: '#e27f72', rim: '#ffe0cf', inner: '#fff1e6', post: '#9a7a5c', postDark: '#6a523f' } },
  { id: 'shellrack', name: 'The stall’s display step', length: 1.5, build: (pal) => model.shellRack(pal), show: { scale: 1, n: 1 },
    about: 'A stepped stone beside the stall with shells set out on its steps to be seen, each step edged in paint.',
    palette: { stone: '#dcd8c2', stoneDark: '#cbc8b2', paint: '#f2b6c3' } },
  { id: 'shellsign', name: 'The stall’s sign', length: 2.5, build: (pal) => model.shellSign(pal), show: { scale: 1, n: 1 },
    about: 'Two posts with a cord sagging between them, small shells hung along it and a bigger one on each post: a shop sign without a word on it.',
    palette: { post: '#9a7a5c', postDark: '#6a523f', cord: '#c9b48e', shellA: '#fff1dc', shellB: '#f6b3a6', band: '#c48a5c' } },
  { id: 'shellheap', name: 'A heap of empty shells', length: 1.7, build: (pal) => model.shellHeap(pal), show: { scale: 1, n: 1 },
    about: 'The houses the crabs have moved out of, heaped on a low mound of sand behind the stall.',
    palette: { sand: '#dcd9b8', sandDark: '#c7c6a4', shellA: '#fff1dc', shellB: '#f2c2a4', band: '#c48a5c', scallop: '#f4a08e' } },
  { id: 'discbasket', name: 'The crabs’ basket', length: 0.76, build: (pal) => model.discBasket(pal), show: { scale: 1, n: 1 },
    about: 'A woven basket by the stall, heaped with the discs the crabs have taken.',
    palette: { reed: '#c9a66e', reedDark: '#a07e4f', rim: '#7a5c3b' } },
  { id: 'tablegrowth', name: 'An overgrown table', length: 2, build: (pal) => model.tableGrowth(pal), show: { scale: 1, n: 1 },
    about: 'What has grown over a market table nobody keeps: barnacles crusting the rim of its top, a sea fan and a tube sponge up out of it, sea grass round its leg.',
    palette: { barnacle: '#ece6d2', barnacleDark: '#8b8576', fan: '#b47be0', fanTip: '#e6c8ff', sponge: '#f6d040', spongeIn: '#a8801e', grass: '#7fa36f', grassTip: '#b9d39a' } },
  { id: 'tablestar', name: 'A sea star asleep on a table', length: 1.2, build: (pal) => model.tableStar(pal), show: { scale: 1, n: 1 },
    about: 'A big cushion star asleep across the top of an old market table, and a few pale bits of shell the puffer has left beside it: the table is used by something, but not for trade.',
    palette: { star: '#f08a4b', starPale: '#f7b07a', knob: '#fff0d8', bitA: '#fff6ea', bitB: '#ffb3a8' } },
]) register({ ...spec, group: 'Stonework', bands: [0], baked: true, role: 'Stands at the sand flat in the first band. Nothing to the fish but something to swim round.' });
