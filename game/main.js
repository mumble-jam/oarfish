// The run: scene setup, input, camera, the rules of the dive, and the HUD.

import * as THREE from 'three';
import { aim as aimSight, SEE, SIGHT } from './sight.js'; // (review polish)
import { buildOarfish, PALETTE, stature, fullSkin } from './oarfish.js';
import { OarfishRig, SPEED } from './rig.js';
import { createLibrary } from './library.js';
import { resolve, make, NPC, inOrder, stoneOf } from './npc.js';
import { createWorld, createWorldSteps, aheadOf, FLOORS, SWARMS, CLEAN, NEST, wrapRule, canWrap, START_LIFT } from './world.js';
import { RIDE, primeAncestor } from './ride.js';
import { LANDMARKS, roomPull, towerPull } from './landmarks.js';
import { createFoes, gradeOf, BITERS } from './foes.js';
import { createMusic } from './music.js';
import { createPad, BTN } from './pad.js';
import { createSum } from './boss.js';
import { createSurface, SKY } from './surface.js';
import { createGuard, KEEPER_FIGHT, SHEARER_FIGHT } from './guards.js';
import { SHELLS, SHELL_TYPES, SHELL_FEATS, shellPool, SLOT_EVERY, shellMods, createShellKit, createShellField, shellSpots } from './shells.js';
import { clamp, damp, lerp, glowTexture } from './geo.js';
import { SAND_PETS, bringSand } from './sandpets.js';
import { createBloom, BLOOM, diveMix, MIX } from './bloom.js';
import { createSandflat, SANDFLAT } from './sandflat.js';
import { createKelpwood, KELPWOOD } from './kelpwood.js';
import { REACH, setReach } from './reach.js'; // (small4) the render distance, a test
import { createGrowDots } from './growdots.js'; // (small4) white dots to the gauge
import { createShapeView } from './shapes.js';
import { SEAL } from './seal.js';
import { createReef, REEF } from './reef.js';
import { createBarracuda, BARRACUDA, layBarracuda } from './barracuda.js';
import { createTail, TAIL } from './tail.js';
import { FEEL } from './feel.js';
import { createSpineKill } from './spinekill.js';
import { createBench } from './bench.js';
import { createRingLooks, RINGLOOK } from './rings.js';
import { createShow } from './figures.js';
import { createEarly } from './early.js'; // the early-access note at the start of a visitor's first dive (every word in EARLY there)
import { createSender, FEEDBACK } from './feedback.js'; // the feedback sheet's Send, once the owner's Web3Forms key is in FEEDBACK.key
import { createDiscs, DISCS, MATERIALS } from './discs.js';
import { layGarden, createGarden, OCTOGARDEN } from './garden.js';
import { createBribe, BRIBE } from './bribe.js';
import { createMason, layMasonGround, benchSpot, MASON } from './mason.js';
import { layBasin, createBasin, BASIN } from './basin.js';
import { createSpecimen, SPECIMEN } from './specimen.js';
import { createGardenCards, gardenLabels, GARDENCARDS } from './gardencards.js';
import { FAVOUR, createFavourMark, createFavourFx } from './favour.js';
import { createCrater, CRATER } from './crater.js';
import { createTrack, TRACK } from './lengthtrack.js';
import { CURRENTS, currentsOn, layBand, moveHomes, carry } from './currents.js';
import { createCurrentsFx, CURFX } from './currentsfx.js';
import { waterLook } from './waterlooks.js';
import { riftLook } from './riftlooks.js';
import { hintLook, cardTimer, installHintLook, cardSign, shellTypeOf, HINTLOOK } from './hintlook.js';
import { marks, mark, installKeywords } from './keywords.js';
import { INTERACT, pick as pickOffer } from './interact.js';
import { createAnalytics } from './analytics.js';
import { buildName } from './build.js';
import { createChase, CHASE } from './chase.js'; // the rift as a place: a short chase down through the mist (the owner's brief of 4 Dec, section 7)
import { createSave, SAVE } from './save.js'; // the descent's save (5 Dec): one plain JSON state, this browser's storage for now
import { createWaterLight, waterLightButton, WLIGHT } from './waterlight.js';
import { CONTACT, readContact, contactButton } from './contact.js';
import { look as gameLook } from './look.js'; // (main.js has a `look` of its own: the adventure camera's pointer)
import { SAND, SAND_U, readSand, sandButtons, createPuffs, createTrails } from './sand.js'; // (bed24) ripples, puffs and trails in the sand
import { BED, readBed, bedButton } from './bed.js';
import EDITS from '../world/edits.js'; // (load1, 5 Dec: the world played: each band from its seed, with the hand edits on top; world/README.md. tools/world_edit.mjs writes it; the whole plan is baked to world/frozen.js, which the game does not load)
import { editsRecord } from './layout.js';
import { slabLook } from './slablook.js';
import { keepPrograms } from './keep.js';
import { drain, slices } from './steps.js';
import { createTouch, TOUCH } from './touch.js';
const WLIGHT_FISH = WLIGHT.near.fish;
import { FRY, phraseStep, createDebt, owedOf, debtEat, debtSpend, debtLevel, debtRepay, createFryHomes } from './fry.js';

// Balance, all in one place. A segment is one spine bone, about 0.31 m of body.
const START_SEGS = 10, MIN_SEGS = 4, MAX_SEGS = 26, SHED_COST = 1, SHED_MOST = 3; // SHED_COST: segments a shed tail gives up as shipped (the owner, 29 Nov: 'try 1 instead of 3'; it was 3); the Settings dial "Shed" sets it from 1 to SHED_MOST (feel.shed). Shedding needs MIN_SEGS + that many: what is left is never under MIN_SEGS, as when it was 3 (7 needed)
// Length is the dive's money, and these are its prices, all in one place.
//   cost    fish to grow one segment: the first figure at the starting length and below, the second at one short of the longest, along a curve
//           bent by `bend` (1 is a straight line; more keeps it cheap for longer). A bitten fish grows back fast; a long one needs the big
//           swarms. The first four segments must cost 24 or less, or the nursery's two small swarms (NURSERY.small in world.js, 12 fish each) no longer buy its bigger swarm.
//           (The Pearl takes a fifth off.)
//   toll    what a rift takes as the fish goes down it: `part` of every segment over `over`, never fewer than `least`. It never leaves a fish
//           with fewer than `keep`, the least that can still take a small swarm: a fish that cannot spare it is turned back while there is
//           still something here it could eat, and let through for nothing when there is not.
//           Each carving won on the band's mural in this dive (world.js, MURAL: its greatest swarm, a cache, an offering to the rift) takes `mural` of
//           it off (George: 'each of the glowing icons here should reduce like 16.5% of the hit'). Segments are whole, so the share is rounded down,
//           and each carving is worth at least one segment more than the one before it, down to `lowest`: the rift always takes something.
//   charge  full grown, food is not wasted: `full` fish fill the crest. Charged, a dash goes `reach` times as far, and the next ram that lands
//           counts for `blows` and stuns what is within `shock` metres for `stun` seconds. That spends it.
const LENGTH = { cost: [5, 17], bend: 1.15, toll: { part: 0.4, over: 8, least: 2, keep: 8, mural: 0.165, lowest: 1 }, charge: { full: 30, reach: 1.5, blows: 2, shock: 6, stun: 2.5 } };
const growCost = (segs, discount = 1) => Math.max(1, Math.round(lerp(LENGTH.cost[0], LENGTH.cost[1], Math.pow(clamp((segs - START_SEGS) / (MAX_SEGS - 1 - START_SEGS), 0, 1), LENGTH.bend)) * discount));
// The oars. An oarfish is named for the two long fins under its chin, and here they are rowed: pull the left and the right in turn, on
// the beat of the band. A pull in time adds a voice to a chord the band holds for the fish (`top` of them) and each voice adds `speed` to
// its pace. That is all there is to learn. What there is to master: a pull between the beats, where the band swings it, adds `drive` on
// top (up to `driveTop` pulls of it) and is lost at the first one missed; both oars together on the first beat of a bar, with `surgeAt`
// voices or more, is a surge; and all of it has to be kept up while steering, wrapping and running away.
// good, perfect: how near the beat a pull must be, in seconds. hold: beats the chord lasts with no pull before a voice goes.
const OARS = { good: 0.115, perfect: 0.045, top: 5, speed: 0.15, hold: 2, drive: 0.05, driveTop: 8, surgeAt: 3, surge: 0.7, both: 0.09, sprint: 0.5, tempo: 0.5 };
// Catches in a row: one within `window` seconds of the last adds a layer to the band, up to `top` of them, and the top one is a solo.
// A bite ends it.
const CHAIN = { window: 9, top: 3 };
const riftToll = (segs, marks = 0) => { const T = LENGTH.toll, n = Math.max(T.least, Math.round((segs - T.over) * T.part)); return marks > 0 ? Math.max(T.lowest, Math.min(Math.floor(n * (1 - T.mural * marks) + 1e-9), n - marks)) : n; }; // marks: carvings won on the band's mural
// Stamina. It is only spent while something is hunting the fish; with nothing about, sprinting and dashing are free.
// sprint: seconds of sprint in a full bar. regen: seconds to refill, after `pause` seconds of not spending.
// dash: the share of the bar one dash costs. cool: seconds between dashes. linger: how long a hunt still counts after it breaks off.
const STAMINA = { sprint: 5, regen: 3, pause: 0.7, dash: 0.3, cool: 0.55, linger: 1.5 };

// The score as shipped: slider values 0..100 for every depth, then any depth that should sound different.
// A preset code from the drawer drops straight in here (zones are numbered from 0, the sunlight zone).
const MUSIC_KEYS = ['dream', 'energy', 'menace', 'react', 'swing', 'band'];
const SHIPPED_MUSIC = { all: { dream: 60, energy: 50, menace: 50, react: 70, swing: 60, band: 50 }, zones: {} };
// Every dive is built from one number, its seed, drawn afresh each time. Players never see it; the checks start a dive
// from a known one (`startRun(4242)`) so that they stand in the same world every run.
const SHIPPED_FEEL = { assist: 60, mode: 'look', look: 50, rumble: 70, shake: FEEL.shake.shipped, shed: SHED_COST, straight: false }; // help with wrapping a swarm; which controls a new player gets (George: the adventure camera, by default; a camera chosen is kept in localStorage['oarfish.feel'].mode); look speed
// The two views. 'point' is the plate: high, far and flat, and the mouse says where to swim. 'look' is the
// adventure camera: nearer and wider, free to drop below the fish, and the mouse (or the right stick) turns it.
const VIEW = { point: { fov: 30, k: 1, low: 0.16 }, look: { fov: 40, k: 0.66, low: -0.3 } };
const LOOK_LEVEL = 0.34; // the tilt the adventure camera settles at behind the fish; with the view here, forward is level
const PLATE_LEVEL = 0.56; // and the tilt the plate is seen at; with both mouse buttons held, that is where forward is level
const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// Everything a key or a controller button can be set to do, in the order the binding menu lists it.
// A key action takes up to two keys. Movement on a controller is always the left stick, and looking the right.
const ACTIONS = [
  ['up', 'Swim forward'], ['down', 'Swim back'], ['left', 'Swim left'], ['right', 'Swim right'],
  ['sprint', 'Dash, hold to sprint'], ['wrap', 'Wrap or coil, side picked for you'], ['wrapL', 'Wrap or coil left'], ['wrapR', 'Wrap or coil right'],
  ['oarL', 'Left oar, on the beat'], ['oarR', 'Right oar, on the beat'],
  ['rise', 'Rise'], ['dive', 'Dive'], ['shed', 'Shed tail as bait'], ['interact', 'Interact: trade or bribe'], ['pause', 'Pause'], ['full', 'Full screen'], ['hide', 'Keys and tools on screen'],
  ['view', 'Switch camera'], ['behind', 'Bring the view behind you'], ['lookL', 'Turn the view left'], ['lookR', 'Turn the view right'], ['zoomIn', 'Zoom in'], ['zoomOut', 'Zoom out'],
]; // (lookL / lookR, upkeep 4 Dec: before them a keyboard alone could not turn the view in either camera)
const STICK = new Set(['up', 'down', 'left', 'right']);
const DEFAULT_BINDS = {
  keys: { up: ['KeyW', 'ArrowUp'], down: ['KeyS', 'ArrowDown'], left: ['KeyA', 'ArrowLeft'], right: ['KeyD', 'ArrowRight'], sprint: ['ShiftLeft', 'ShiftRight'], wrap: [], wrapL: ['KeyQ'], wrapR: ['KeyE'], oarL: ['KeyJ', 'Digit1'], oarR: ['KeyK', 'Digit2'],
    rise: ['Space'], dive: ['KeyC'], shed: ['KeyX'], interact: ['KeyR'], pause: ['KeyP'], full: ['KeyF'], hide: ['KeyH'], view: ['KeyV'], behind: [], lookL: ['Comma'], lookR: ['Period'], zoomIn: [], zoomOut: [] },
  pad: { sprint: 7, wrap: 6, wrapL: null, wrapR: null, oarL: 4, oarR: 5, rise: 0, dive: 1, shed: 2, interact: 3, pause: 9, full: null, hide: 8, view: null, behind: 11, lookL: null, lookR: null, zoomIn: 12, zoomOut: 13 },
};
// a clean copy of a set of bindings, with anything missing or malformed taken from the defaults
function cleanBinds(b) {
  const keys = {}, padB = {};
  for (const [a] of ACTIONS) {
    const k = b?.keys?.[a];
    keys[a] = Array.isArray(k) ? k.filter((c) => typeof c === 'string').slice(0, 2) : [...DEFAULT_BINDS.keys[a]];
    if (!STICK.has(a)) { const n = b?.pad?.[a]; padB[a] = Number.isInteger(n) && n >= 0 && n < 18 ? n : b?.pad && a in b.pad ? null : DEFAULT_BINDS.pad[a]; }
  }
  return { keys, pad: padB };
}
const KEY_NAMES = { ShiftLeft: 'Shift', ShiftRight: 'R Shift', Space: 'Space', ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Enter', Tab: 'Tab', CapsLock: 'Caps', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Backslash: '\\' };
const keyName = (code) => (!code ? '' : code.startsWith('Key') ? code.slice(3) : code.startsWith('Digit') ? code.slice(5) : KEY_NAMES[code] || code.replace(/^Numpad/, 'Num '));
const NO_FOES = { update() {}, catchWith: () => [], ram: () => [], stun: () => 0, blast: () => [], kill: () => null, mines: [], leeches: [], spawnPiece() {}, dispose() {}, state: { danger: 0 }, pieces: [], biters: [], anglers: [], hooks: [] }; // nothing hunts at the surface

const $ = (id) => document.getElementById(id);
const store = {
  get(k, fallback) { try { const v = localStorage.getItem(k); return v === null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is a convenience only */ } },
};

export async function start(saved = {}) {
  const stage = $('stage');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const touch = matchMedia('(hover: none), (pointer: coarse)').matches;

  const renderer = new THREE.WebGLRenderer({ antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  keepPrograms(renderer); // (perf2) every compiled program kept for the page: a band, a death or a new descent links none it has linked before (keep.js)
  stage.prepend(renderer.domElement);
  const canvas = renderer.domElement;
  // a phone or a tablet (touch.js): twin thumbs, the buttons' arc, the safe areas, the browser kept out of the way. Nothing here for a mouse, keys or a controller
  const tc = createTouch({ stage, canvas, on: touch, store, playing: () => { try { return !paused && run.state === 'play' && !lib.isOpen && !cine(); } catch { return false; } }, held: () => paused || !!early?.open,
    turn: (dx, dy, k) => turnView(dx, dy, k), zoom: (f) => { cam.zoom = clamp(cam.zoom * f, 0.4, 2.6); }, rumble: () => feel.rumble, touched: () => setDev('keys') });

  const scene = new THREE.Scene();
  const ringLooks = createRingLooks(THREE, scene, { calm, floor: () => run.floor }); // the rings' look (rings.js; drawn from ringsBefore)
  scene.background = new THREE.Color();
  scene.fog = new THREE.Fog(0x000000, 16, 74);
  const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 2);
  const sun = new THREE.DirectionalLight('#fff3d2', 2.3);
  const SUN_OFFSET = new THREE.Vector3(9, 34, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -27, right: 27, top: 27, bottom: -27, near: 1, far: 90 });
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.05;
  const crater = createCrater(scene, { on: typeof store.get('oarfish.feel', {}).crater === 'boolean' ? store.get('oarfish.feel', {}).crater : CRATER.shipped }); // the crater painted far off: the wall, the drop and the opening overhead (crater.js; the "Crater backdrop" switch), sunOff where it puts the sun
  const sunOff = new THREE.Vector3();
  const lamp = new THREE.PointLight('#ffe6ee', 0, 30, 1); // the fish's own glow, all there is in the deep
  const crest = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd27a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); // the charge a full-grown fish eats into its crest: seen on the fish, not on the plate
  crest.renderOrder = 5; scene.add(crest);
  // The crest also counts the young fry toward the next segment (fry.js, FRY.phrase), in pale pink: one step brighter a fish, a flash when the
  // segment comes back. One owner: while there is any charge the sprite is the charge's, exactly as before; the count only has it when there is none
  // (a fish owed length is never full grown, so the two never show at once). steps: 0 to FRY.phrase.notes; flash: seconds left of the flash
  const fryCrest = { steps: 0, flash: 0, gold: new THREE.Color('#ffd27a'), pink: new THREE.Color(FRY.phrase.glow), owner: 'charge' };
  const hitView = createShapeView(scene); // the testing tool 'Show hit shapes' (shapes.js)
  const wlight = createWaterLight(scene, store, { renderer, world: () => world, time: () => run.time, hunters: () => foes && [foes.biters, foes.anglers, foes.leeches], fish: () => Object.values(fishMats), lamps: { get foes() { return foes; }, get guard() { return guard; }, get head() { return rig.snout; } } }); // water light, a trial (waterlight.js; the Workbench's "Water light" switch and dials): off, nothing is touched
  // (freeze) which world a dive is laid in: the frozen one (world/frozen.js, every dive the same world, as the owner asked on 4 Dec), or one drawn
  // afresh from the dive's seed as before. The Workbench's "World: frozen / generated" (localStorage['oarfish.world']), frozen as shipped. A page a check
  // drives keeps the generated world of the seed it asks for (`startRun(4242)`), unless it asks for the frozen one: `?world=frozen` or
  // `window.__world = 'frozen'` before the page boots (tools/test_quick.mjs with OARFISH_WORLD=frozen). Read when a band is entered.
  const WORLD = { key: 'oarfish.world', modes: ['frozen', 'generated'] };
  const worldMode = () => { const q = new URLSearchParams(location.search).get('world'); if (WORLD.modes.includes(q)) return q; if (WORLD.modes.includes(window.__world)) return window.__world;
    if (navigator.webdriver === true) return 'generated'; const v = store.get(WORLD.key, 'frozen'); return WORLD.modes.includes(v) ? v : 'frozen'; };
  const frozenBand = (i) => (worldMode() === 'frozen' && EDITS.bands[i] ? editsRecord(EDITS.bands[i]) : null); // (load1: the band's seed and its hand edits; the bed is planned in the page)
  const worldOpts = (i) => { const fb = frozenBand(i); if (fb && fb.ancestor !== null && fb.ancestor !== undefined) primeAncestor(fb.seed, i, fb.ancestor); return fb ? { seed: fb.seed, layout: fb } : { seed: run.seed }; }; // (the ancestor's spot handed to ride.js, which still lays the 2nd band's currents ahead, in slices, in the 1st)
  let worldText = null; // (the Workbench button's words, said again as a band is entered: its seed is the dive's)
  const worldSeed = (i) => worldOpts(i).seed; // the seed a band's world is laid from: the frozen file's for that band, or the dive's own
  BED.style = readBed(store); // the bed's shape (bed.js; the Workbench's "Bed: bold / gentle / flat"): read before any band is laid, taken by the next band laid
  CONTACT.on = readContact(store); // contact shadows, a trial (contact.js; the Workbench's switch beside the water light): read before any band is laid
  const devSee = { marker: false, seal: SEAL.looks[0] }; // testing tools: the old marker to the rift (no player sees it), and which look a closed rift has (seal.js; the shoal since George chose it over the glass, 27 Nov)
  scene.add(hemi, sun, sun.target, lamp);
  const camera = new THREE.PerspectiveCamera(30, 1, 0.3, 260);

  // ---------------------------------------------------------------- the oarfish, rebuilt whenever its length changes
  const fishPulse = { value: new THREE.Vector3(-1, 0, 1) }; // where the swell is along the body (0 the head, 1 the tail), how strong, and the body's length as the model has it
  const pulse3 = { at: 9, k: 0, pace: 1.5 }; // the swell on its way: see growPulse
  const fishMats = {};
  for (const [name, color] of Object.entries(PALETTE)) {
    fishMats[name] = new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0, flatShading: true, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    fishMats[name].name = name;
    fishMats[name].userData.waterLightNear = WLIGHT_FISH; // (water light: the fish keeps most of its pink)
    fishMats[name].userData.waterLightRim = WLIGHT.rim.fish; fishMats[name].userData.waterLightWarm = 1; // (water light: the rim, a little warmer on the fish)
    fishMats[name].onBeforeCompile = (sh) => { // a swell of light that runs from the head to the tail when the fish grows
      sh.uniforms.uPulse = fishPulse;
      sh.vertexShader = `uniform vec3 uPulse;\nvarying float vPulse;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vPulse = uPulse.y * exp(-pow((-position.z / uPulse.z - uPulse.x) / 0.085, 2.0));\n  transformed.xy *= 1.0 + 0.22 * vPulse;')}`;
      sh.fragmentShader = `varying float vPulse;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += vec3(1.0, 0.86, 0.6) * vPulse * 0.55;')}`;
      tail.shade(sh); // the tail's buds, wound, marks and the calm sign (tail.js)
      fullSkin.shader(sh); // the skin kept whole where the body bends (oarfish.js)
    };
  }
  // the oarfish is a component too: its colours as they stand now, laid on the materials every length of body shares
  let tailMats = null; // the shed or bitten-off pieces' materials (tail.js), painted with the fish (they took oarfish.js PALETTE alone until 6 Dec)
  const paintFish = () => { const pal = resolve('oarfish').palette; for (const name of Object.keys(fishMats)) { const c = pal[name[0].toLowerCase() + name.slice(1)] || PALETTE[name]; fishMats[name].color.set(c); tailMats?.[name]?.color.set(c); } };
  paintFish();
  // a faint tint of the fish wherever a column or rock hides it, drawn before the fish itself
  const ghostMat = new THREE.MeshBasicMaterial({
    color: '#f4a4b9', depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 0.4,
  });
  const wireMat = new THREE.MeshBasicMaterial({ color: '#06222e', wireframe: true, transparent: true, opacity: 0.6 });
  // the skeleton: wherever a column, a lintel, kelp or a coral head hides the fish, its model shows through as a dark wireframe (George: 'it was
  // beautiful'). Drawn with the ghost, after the world and before the fish itself, only where something already stands nearer the camera, so the
  // fish's own surface never has it; blended like the ghost (not in the transparent pass), the wire's colour at `blendAlpha`.
  const SKELETON = false; // off: George looked at it and wants the faint pink tint alone, as it always was ('that was exactly what i needed'); true brings the wireframe back
  const boneMat = new THREE.MeshBasicMaterial({
    color: '#06222e', wireframe: true, depthFunc: THREE.GreaterDepth, depthWrite: false, fog: false,
    blending: THREE.CustomBlending, blendSrc: THREE.ConstantAlphaFactor, blendDst: THREE.OneMinusConstantAlphaFactor, blendAlpha: 0.6,
  });
  const rig = new OarfishRig();
  // ---- the tail that comes off and grows back (tail.js): the picture of the length changing, none of it a rule. buildFish asks it how to build
  // the end of the body; a loss hands it the joint and the kind of hit; it poses its marks on the bones after the rig each frame (`tail.step`)
  const tail = createTail({ scene, rig, mats: fishMats, kit: () => kit, foes: () => foes, world: () => world, whole: () => run.debt.whole, safe: () => (run.state === 'play' ? run.safe : 0) });
  tailMats = tail.pieceMats; paintFish();
  for (const m of [ghostMat, boneMat, wireMat]) m.onBeforeCompile = (sh) => { tail.form(sh); fullSkin.shader(sh); }; // the twins drawn with the fish keep its shape: the buds, the stump (tail.js), the skin whole where it bends
  Object.defineProperty(window, '__tail', { get: () => tail, configurable: true }); // for the checks: window.__tail
  const show = { wire: !!saved.wire, bones: !!saved.bones };
  let fish = null;
  const bodyShells = new Map(); let shellHidden = new Set(); // the shells drawn on the body, by segment; those the octopus has in his dishes are not drawn (garden.js)
  function buildFish(segments) {
    if (fish) { scene.remove(fish.group, fish.helper); fish.mesh.geometry.dispose(); fish.mesh.skeleton.dispose(); fish.helper.dispose?.(); }
    const end = tail.build(segments); rig.taper = end.whole / segments; // a stump keeps the taper it had: the hit shapes read it too (shapes.js)
    const built = buildOarfish({ bones: segments, materials: fishMats, merge: false, clip: false, ...end });
    fishPulse.value.z = 0.78 * 0.4 * segments; glowFish(segments); // the model's own length, for the swell; and the glow its length has earned
    const mesh = built.mesh;
    const twin = (material, order) => { const m = new THREE.SkinnedMesh(mesh.geometry, material); m.bind(mesh.skeleton, mesh.bindMatrix); m.frustumCulled = false; m.renderOrder = order; built.group.add(m); return m; };
    mesh.frustumCulled = false; // the bones carry the mesh far from its rest-pose bounds
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.renderOrder = 2;
    const ghost = twin(ghostMat, 1), bones = twin(boneMat, 1.5), wire = twin(wireMat, 3); bones.visible = SKELETON;
    wire.visible = show.wire;
    const helper = new THREE.SkeletonHelper(built.group);
    helper.visible = show.bones; helper.frustumCulled = false;
    scene.add(built.group, helper);
    fish = { group: built.group, mesh, ghost, bones, wire, helper };
    rig.attach(built.group);
    discs?.fit(segments); // a shorter body (a shed, the toll): the discs past its end move up onto it (a bite has knocked its own off first, in lose)
    bodyShells.clear();
    for (const s of run.shells) { // each shell sits on the back of the segment that carries it
      const bone = rig.spine[s.seg - 1];
      if (!bone) continue;
      const m = kit.mesh(s.type, 0.27); m.position.set(0, 0.11, -0.12); m.renderOrder = 2; m.visible = !shellHidden.has(s.seg);
      bone.add(m); bodyShells.set(s.seg, m);
    }
  }
  const kit = createShellKit();
  // ---- discs (discs.js): the lost civilisation's coins. They lie about the ruins, stick to the body that swims over them and are carried as a coat
  // (one instanced draw, laid by discs.layOn), burst off what a bite hits, and pay the hermit crabs. For this dive only. Every number is in DISCS
  // The disc magnet's strength (discs.js, DISCS.magnet): multipliers of its range and its pull, read by discs.js through `magnet` below, every
  // frame. This is the one place a shell perk would strengthen it ('a cowrie pulls discs like a magnet', a stronger pull for a rarer set of
  // shells): return bigger numbers here. The Workbench's `Disc magnet` tries a stronger one (MAGNET_TRY), for this dive only: never saved
  const MAGNET_TRY = [{ range: 1, pull: 1 }, { range: 3, pull: 1.5 }, { range: 6, pull: 2 }];
  let magnetTry = 0;
  function discMagnet() { const m = MAGNET_TRY[magnetTry] || MAGNET_TRY[0]; return { range: m.range, pull: m.pull }; }
  const discs = createDiscs(scene, { rig, segs: () => run.segs, whole: () => Math.round((rig.taper || 1) * rig.spine.length), wrap: (d) => wrapD(d), magnet: () => discMagnet(),
    chime: (k) => { music.coin(k); buzz(0, 0.08, 25); },
    said: (what) => { if (what === 'first') say('disc', 'Discs stick to you as you swim over them. Traders take them.', 9);
      else if (what === 'scatter') say('scatter', 'A bite knocks discs loose. Swim back through them before they fade.', 8, 'warn', { while: () => discs.debug.drifting() > 0 }); } });
  const roomForShell = () => { for (let s = SLOT_EVERY; s <= run.segs; s += SLOT_EVERY) if (!run.shells.some((x) => x.seg === s)) return true; return false; };

  // ---------------------------------------------------------------- effects: caught things fly to the mouth, a closed loop flashes
  const glowMap = glowTexture();
  const MOTES = 96, moteArr = new Float32Array(MOTES * 3).fill(-9999), motes = [];
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(moteArr, 3));
  const moteCloud = new THREE.Points(moteGeo, new THREE.PointsMaterial({ map: glowMap, color: '#fff2c2', size: 0.5, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  moteCloud.frustumCulled = false;
  const FLASH_MAX = 40, flashArr = new Float32Array(FLASH_MAX * 9);
  const flashGeo = new THREE.BufferGeometry();
  flashGeo.setAttribute('position', new THREE.BufferAttribute(flashArr, 3));
  const flash = new THREE.Mesh(flashGeo, new THREE.MeshBasicMaterial({ color: '#ff9db8', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  flash.frustumCulled = false;
  scene.add(moteCloud, flash);
  // from: where it starts. wait: seconds before it sets off. stream: the catch it belongs to, if it is part of one (see `gulp`)
  function mote(from, food, wait = Math.random() * 0.09, stream = null) {
    if (motes.length >= MOTES) { if (stream) { stream.food += food; stream.total--; } else addFood(food); return; }
    motes.push({ from: from.clone(), t: -wait / 0.5, food, stream });
  }
  // A swarm that has been wrapped is not eaten all at once. It streams to the mouth, the nearest fish first, over a time that grows with
  // the swarm; each arrival steps a run of notes up the scale (music.gulp); and only when the last is in does the fish grow, all at once.
  // points: where the swarm's fish were. size: the swarm against a great one, 0 to 1.
  // young: how many of the fish were young fry come back, whose food pays only what is owed (fry.js). phrase: a young fish snapped, which sounds
  // the next note of the fry's phrase when it is in (repay) instead of a gulp
  function gulp(points, food, size, young = 0, phrase = false) {
    const n = Math.min(points.length, 24), per = Math.ceil(points.length / n), span = lerp(0.3, 1.15, size), each = food / points.length;
    const stream = { total: 0, in: 0, food: 0, notes: Math.round(lerp(5, 14, size)), played: -1, size, young, phrase };
    const near = points.map((p) => [p, p.distanceToSquared(rig.snout)]).sort((a, b) => a[1] - b[1]);
    for (let i = 0, k = 0; i < near.length; i += per, k++) { stream.total++; mote(near[i][0], each * Math.min(per, near.length - i), (k / Math.max(1, n - 1)) * span, stream); }
    if (stream.total <= 0) eat(Math.round(food), size, young, phrase); // there was no room for a single spark: it is eaten all the same
    stream.notes = Math.max(1, Math.min(stream.notes, stream.total)); // never more notes than there are sparks to sound them
    return stream;
  }
  // light up the patch of water the body has just closed round: nose, then the first k joints
  function flashWrap(k, y) {
    const pts = [rig.snout, ...rig.joints.slice(0, k + 1)], n = Math.min(pts.length, FLASH_MAX);
    let cx = 0, cz = 0;
    for (let i = 0; i < n; i++) { cx += pts[i].x; cz += pts[i].z; }
    cx /= n; cz /= n;
    for (let i = 0; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      flashArr.set([cx, y, cz, a.x, y, a.z, b.x, y, b.z], i * 9);
    }
    flashGeo.setDrawRange(0, n * 3);
    flashGeo.attributes.position.needsUpdate = true;
    flash.material.opacity = 0.55;
  }

  // ---------------------------------------------------------------- the run
  const music = createMusic();
  const pad = createPad();
  let dev = 'keys'; // what the player last touched: 'keys' (keyboard, mouse, finger) or 'pad'
  // a moment of the game, told to the band and, on a controller, to its motors
  const RUMBLE = { clang: [0.6, 0.5, 160], crack: [0.3, 0.5, 90], shatter: [0.9, 0.7, 260], dash: [0, 0.3, 70], ram: [0.8, 0.6, 140], wake: [0.8, 0.4, 900], open: [1, 0.8, 900], close: [0.3, 0.6, 1200], bite: [0.9, 0.5, 260], snag: [0.7, 0.9, 220], shed: [0.4, 0.7, 160], catch: [0, 0.45, 110], kill: [0.5, 0.7, 180], grow: [0, 0.25, 90], crest: [0.5, 0.5, 320], cache: [0.6, 0.6, 260], surge: [0.5, 0.6, 200], burst: [0.2, 0.5, 120], flit: [0, 0.22, 70], part: [0.15, 0.4, 110], descend: [0.3, 0.2, 500], dead: [1, 0.6, 700], win: [0.2, 0.5, 600] };
  function moment(kind, strength) {
    music.hit(kind, strength);
    if (tc.on && dev !== 'pad') tc.buzz(kind); // a phone's own buzz, where it has one (touch.js: a bite, a closed ring)
    const r = RUMBLE[kind];
    if (r && kind === 'catch' && strength !== undefined) buzz(0.75 * strength * strength, r[1] * (0.6 + 0.6 * strength), r[2] + 130 * strength); // a bigger catch is a bigger thump
    else if (r) buzz(r[0], r[1], r[2]);
  }
  // ---- what the hands feel. The controller plays one effect at a time, so everything is mixed here: a hit is an
  // envelope that dies away, and under the hits run the things that last (a hunter closing, a loop closing, speed).
  const hap = { pulses: [], sent: 0, last: [0, 0], beat: 0, click: 0, wrap: 0, sprint: 0, log: null };
  function buzz(strong, weak, ms) { hap.pulses.push({ s: strong, w: weak, t: ms / 1000, full: ms / 1000 }); }
  function haptics(dt) {
    let s = 0, w = 0;
    for (const p of hap.pulses) { const k = Math.sqrt(clamp(p.t / p.full, 0, 1)); s = Math.max(s, p.s * k); w = Math.max(w, p.w * k); p.t -= dt; }
    hap.pulses = hap.pulses.filter((p) => p.t > 0);
    if (!paused && run.state === 'play') {
      // something is after the body: a heartbeat, two knocks to the beat, quicker and harder as it closes
      const fear = Math.max(foes.state.danger, sum ? sum.state.danger : 0, guard ? guard.state.danger : 0);
      if (fear > 0.2) { hap.beat = (hap.beat + dt * lerp(1.0, 2.3, fear)) % 1; const knock = hap.beat < 0.1 ? 1 : hap.beat > 0.22 && hap.beat < 0.3 ? 0.55 : 0; s = Math.max(s, knock * lerp(0.3, 0.75, fear)); } else hap.beat = 0;
      // a loop closing: a hum that climbs, and a click at each eighth of the way round
      if (hap.wrap > 0.04) { w = Math.max(w, 0.05 + 0.22 * hap.wrap); const step = Math.floor(hap.wrap * 8); if (step > hap.click) buzz(0, 0.55, 50); hap.click = step; } else hap.click = 0;
      // water over the body at a sprint
      hap.sprint = damp(hap.sprint, clamp((rig.speed - SPEED.swim) / (SPEED.sprint - SPEED.swim), 0, 1), 6, dt); w = Math.max(w, 0.11 * hap.sprint);
      // a leech feeding
      if (foes.state.leeched) w = Math.max(w, 0.14 + 0.1 * Math.sin(run.time * 8));
    }
    s *= feel.rumble; w *= feel.rumble;
    if (hap.log) hap.log.push([+s.toFixed(2), +w.toFixed(2)]);
    if (dev !== 'pad' || !pad.state.connected) return;
    hap.sent -= dt;
    if (s > 0.012 || w > 0.012) { if (hap.sent <= 0 || Math.abs(s - hap.last[0]) > 0.05 || Math.abs(w - hap.last[1]) > 0.05) { pad.rumble(s, w, 140); hap.sent = 0.08; hap.last = [s, w]; } }
    else if (hap.last[0] || hap.last[1]) { pad.still(); hap.last = [0, 0]; }
  }
  const session = { dives: 0, played: 0, frames: 0, clock: 0 }; // what this visit has been like, for a note of feedback
  // play analytics (analytics.js; ANALYTICS.md): the dive counted for the owner's store on the private preview. With no store (null: GitHub Pages, the checks) it does nothing at all
  const ana = createAnalytics({ build: () => buildName(), onStatus: (t) => { const el = document.getElementById('dev-record-state'); if (el) el.textContent = t; } });
  let anaCast = null; // (the creatures the band's frame found near, kept for the analytics' look)
  let early = null; // the early-access note (early.js), made once the game is
  const fb = { open: false, own: false }; // the feedback sheet. own: it opened over the end of a dive, with no pause menu under it
  const run = { seed: 1, floor: 0, segs: START_SEGS, food: 0, charge: 0, toll: 0, spared: 0, chain: 0, chainT: 0, harmony: 0, drive: 0, caches: [], haul: null, hauled: 0, cleaned: 0, caught: 0, longest: START_SEGS, time: 0, state: 'play', stateT: 0, safe: 0,
    stamina: 1, winded: false, hunted: 0, rest: 9, dashCool: 0, kick: 0, freeze: 0, shells: [], noRoom: -9, debt: createDebt(START_SEGS), snapT: 0 };
  let mods = shellMods([]), field = null; // what the worn shells add up to; the shells lying about this band
  let world = null, foes = null, bloom = null; // bloom: what lives at the bloom water, in the first band (bloom.js)
  const wrapD = (d) => (world ? world.wrap(d) : d); // the shortest way round the world the dive is in: each band says how far across it is
  // ---- the rift as a place (chase.js): going down is a short chase through the mist after a swarm, catching its stragglers; or as before, a cut.
  // The Workbench's `Rift: chase / as before`, kept in localStorage['oarfish.riftway']. Under automation (navigator.webdriver) it is as before
  // unless the page asks (`window.__chase = true` or `?chase=1`), so every older check that dives into a rift sees what it always saw.
  const riftWay = { mode: (() => { try { return localStorage.getItem('oarfish.riftway') === 'before' ? 'before' : 'chase'; } catch { return 'chase'; } })() };
  const chaseOn = () => riftWay.mode === 'chase' && (!navigator.webdriver || window.__chase === true || /[?&]chase=1/.test(location.search));
  const _chaseC = new THREE.Color();
  // ---- the ancestors' gate (world.js ANCESTOR_GATE; the job "gate", 5 Dec; the owner's brief of 4 Dec, section 7, first bullet). Its carvings light
  // once the band's keeper is beaten or bribed (`gateStep`). With the chase, the rift no longer opens the moment the keeper falls: its seal stays shut
  // (guards.js and mason.js are handed `hold: sealHeld`) until the fish has come to the gate and the swarm has burst out of it and dived into the rift
  // (chase.js mouthStep: `called`); then the seal goes as it went when the keeper fell, and the way down is open. Nothing of it is saved: a reload, or a
  // band entered again, has the gate lit (the keeper is kept beaten or bribed) and the swarm waiting in it. "As before" keeps the old way: the seal
  // opens as the keeper falls, and the gate only lights.
  const gateCall = { world: null, called: false };
  const gateCalled = () => gateCall.world === world && gateCall.called;
  function sealHeld() { return chaseOn() && !!world?.gate && !gateCalled(); }
  const GATE_WORDS = { mason: 'The Mason is beaten. The ancestors’ gate at the rift is lit.', paid: 'He takes the bribe back to his den. The ancestors’ gate at the rift is lit.' };
  const riftChase = createChase(scene, { rig, wrap: (d) => wrapD(d), burst: () => moment('shed'),
    caught(at, n, i, of) { mote(at, n); music.gulp(Math.min(i - 1, 13), 14, 0.55 + 0.45 * (i / of)); buzz(0, 0.1, 25); } }); // a straggler eaten: a spark to the mouth that grows the body when it is in (addFood), a note up the scale
  let sum = null, arena = null, guard = null, basin = null; // guard: what keeps this band's rift // the last band's boss, and the band's collisions with the boss's body added
  // how the dive ends, once the Sum is dealt with: 'open' (its head ringed) or 'close' (its gap filled)
  const end = { kind: null, swap: 0, quake: 0, vista: 0, turn: 0, burst: -9 };
  const cine = () => run.state === 'opening' || run.state === 'rise' || run.state === 'surface' || run.state === 'closing';
  const cam = { yaw: 0.62, pitch: PLATE_LEVEL, zoom: 1, dist: 15, fit: 1, fov: VIEW.point.fov, k: 1, pull: 1, ease: null };
  const feel = { assist: SHIPPED_FEEL.assist / 100, mode: 'point', look: SHIPPED_FEEL.look / 100, rumble: SHIPPED_FEEL.rumble / 100, shake: SHIPPED_FEEL.shake / 100, shed: SHIPPED_FEEL.shed, straight: SHIPPED_FEEL.straight };
  const focus = new THREE.Vector3();
  const game = {
    safe: () => run.safe > 0 || run.hush > 0 || run.state !== 'play', // (hush: kept from harm without showing it, for a testing tool. It is not `safe`, which shows: the calm sign, tail.js. The idle show does not use it: George wants a fish hurt while it performs to be hurt)
    // a hunter has reached a bait: what the shell that went with the bait does about it
    baited(decoy, hunter) {
      if (decoy.fx === 'spire') { for (const h of foes.blast(decoy.pos, 2.8)) mote(h.pos, h.food); decoy.life = Math.min(decoy.life, 0.15); run.kick = 1; moment('kill'); }
      else if (decoy.fx === 'spine') { const h = spineDeath(hunter, 'bait'); if (h) mote(h.pos, 1); } // (it was foes.kill and the ram's drum hit: now a death of its own, spinekill.js)
      else if (decoy.fx === 'tusk') mote(decoy.pos, 2);
    },
    fed: (pos, food) => mote(pos, food), // something died on the body
    leech(joint, from) { // a leech eats what the fish has eaten; with nothing there, it eats the fish
      if (run.food > 0) { run.food--; pulse('hurt'); } else game.bite(1, joint, from, 'leech');
      say('leech', `A leech is on you. ${dev === 'pad' ? `Tap ${pb('sprint')}` : touch ? 'Tap Dash' : `Tap ${kb('sprint')}`} to throw it off, or coil tight to crush it.`, 8, 'warn', { while: () => foes.leeches.some((x) => x.alive !== false && x.state === 'on' && x.grade?.where !== 'tip') });
    },
    // the black swallower (foes.js, LEECHES.swallower): 'on' it has fastened on the tail tip, 'rasp' the tail is scraping it (k: how far, 0 to 1), 'off' scraped off,
    // 'gulp' a segment swallowed (the bite itself went through bite() as any bite), 'shed' it went with a shed tail
    swallower(what, l, k = 0) {
      if (what === 'on') say('swallower', `A black swallower is eating your tail. Shed it (${dev === 'pad' ? pb('shed') : touch ? 'Shed' : kb('shed')}), or scrape it off on stone.`, 10, 'warn', { while: () => l.alive !== false && l.state === 'on' });
      else if (what === 'rasp') { if (run.time - (game.rasped || -9) > 0.11) { game.rasped = run.time; music.crunch({ grains: 3, span: 0.06, low: 2400, high: 6500, thump: 0, gain: 0.12 + 0.22 * k }); buzz(0.1 + 0.3 * k, 0.15, 60); } }
      else if (what === 'off') { moment('ram'); music.crunch(); }
    },
    bite(n, joint, from, kind) {
      if (game.safe()) return false;
      if (rig.dashT > 0 && Number.isInteger(joint) && joint <= Math.ceil(rig.spine.length / 3)) return false; // mid-dash the front of the body cannot be bitten; the tail still can
      if (run.favour && FAVOUR.kinds.includes(kind)) { favourTook(joint, from, kind); return true; } // the puffer's favour takes it, before the Cap (favour.js)
      const cap = run.shells.findIndex((s) => s.type === 'cap');
      if (cap >= 0) { // the Cap takes it
        run.shells.splice(cap, 1); shellsChanged(); buildFish(run.segs); ana.shellGone(['cap'], 'cap');
        run.safe = 1; pulse('hurt'); moment('burst'); tell('It took that bite for you.', 4, { kind: 'warn', title: 'The Cap broke' });
        tail.hit(joint, null); // it flinches all the same
      } else lose(n, kind, joint);
      if (Number.isInteger(joint) && rig.joints[joint]) { const j = rig.joints[joint]; if (j.y - world.height(j.x, j.z) < 1.6) sandPuffNear(j.x, j.z, 0.55); } // (bed24) a strike near the bed raises sand
      if (mods.thorns && kind === 'biter') spineDeath(foes.biters.find((b) => b.pos === from), 'worn'); // only the one that struck (it was foes.kill and two loose bits tumbling: now a death of its own, spinekill.js)
      return true;
    },
  };
  // ---- the puffer's favour (favour.js): the next bite costs nothing. run.favour, given by the finished puffer's circle (sandflat.js hooks.favour)
  const favourMark = createFavourMark($('scale')), favourFx = createFavourFx(scene), knocks = [];
  function favourTook(joint, from, kind) {
    run.favour = false; favourMark.set(false); run.safe = 1; run.favoured = (run.favoured || 0) + 1;
    const J = rig.joints, j = Number.isInteger(joint) ? J[Math.min(Math.max(joint, 0), J.length - 1)] : J[J.length - 1], at = new THREE.Vector3(j.x, j.y, j.z);
    favourFx.burst(at); music.favour?.(); moment('burst');
    if (from && from.isVector3 && kind !== 'guard' && kind !== 'sum') { const d = new THREE.Vector3(from.x - at.x, 0, from.z - at.z); if (d.lengthSq() < 1e-6) d.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)).negate(); knocks.push({ p: from, d: d.normalize(), left: FEEL.favour.knock }); } // it gets nothing, and is pushed back a little
    tell('That bite cost you nothing. The favour is spent.', 4, { kind: 'shell', title: 'The puffer’s favour' });
    logFeel({ what: 'favour', joint, kind, at: run.time });
  }
  function giveFavour() { run.favour = true; favourMark.set(true); }
  function favourStep(dt) { favourFx.update(dt); favourMark.set(!!run.favour);
    for (let i = knocks.length - 1; i >= 0; i--) { const k = knocks[i], s = Math.min(k.left, (FEEL.favour.knock / FEEL.favour.knockT) * dt); k.p.addScaledVector(k.d, s); k.left -= s; if (k.left <= 1e-4) knocks.splice(i, 1); } }
  const bodyMetres = () => rig.length + 0.5;
  // what the bloom water's creatures may do to the dive (bloom.js): a nettle stings in length, as a bite does; the squid's try is kept in the nest
  const bloomHooks = { rig, safe: () => game.safe(), bite: (n, joint, from) => game.bite(n, joint, from, 'sting'), hurt: () => { pulse('hurt'); moment('bite'); }, segs: () => run.segs, playing: () => run.state === 'play',
    moment: (k, v) => moment(k, v), gulp: (i, n, v) => music.gulp(i, n, v), say: (id, text) => say(id, text, 8, 'warn'), get best() { return nest.squid; },
    settled(r) { run.settled = r; moment('cache'); buzz(0.2, 0.4, 200); if (r.best) { nest.squid = r.kept; store.set('oarfish.nest', nest); tell(`${r.time} seconds${r.bluffs ? '' : ', not one bluff'}.`, 6, { kind: 'note', kick: 'A new best', title: 'The squid settled' }); } } };
  // the reef head (reef.js): its station mends what this dive has lost, its trumpetfish ride and take, its coral is the nest's record of mural goals won
  let reef = null; const reefHooks = { rig, playing: () => run.state === 'play', safe: () => game.safe(), lost: () => Math.max(0, run.longest - run.segs), say: (id, text) => say(id, text, 8), moment: (k, v) => moment(k, v), gulp: (i, n, v) => music.gulp(i, n, v), get nest() { return nest; }, keep: () => store.set('oarfish.nest', nest),
    mend() { run.cleaned++; if (run.segs < MAX_SEGS) growDots.fed({ seg: 1 }); run.segs = Math.min(MAX_SEGS, run.segs + 1); buildFish(run.segs); remember(); growPulse(1, false); music.gulp(6, 7, 0.8); pulse('grow'); moment('grow', 0.7); } };

  // ---- the first band's barracuda (barracuda.js): it hangs in open water, grows interested by the shine of the coat, and snatches at it; the dazzle coat it
  // cannot see, shown on a carved slab in the ruins (seen once, remembered in the nest: `nest.dazzle`, and the octopus lays it from then on, garden.js)
  let barra = null;
  const barraHooks = { rig, playing: () => run.state === 'play', safe: () => game.safe(), quiet: () => !!tut.on, segs: () => run.segs, coat: () => discs.debug.coat, style: () => discs.style,
    dashing: () => rig.dashT > 0, bite: (n, joint, from) => game.bite(n, joint, from, 'barracuda'), stone: stoneOf(0),
    say: (id, text, w) => say(id, text, 10, 'warn', { while: () => run.state === 'play' && w() }),
    windup(at) { const p = earOf(at), d = p.d; music.glint?.(clamp(1.1 - d / 26, 0.25, 1), p); buzz(0.15, 0.2, 80); },
    rammed() { moment('ram'); music.crunch?.(); },
    knows: () => !!nest.dazzle, learn() { if (!nest.dazzle) { nest.dazzle = true; store.set('oarfish.nest', nest); } ana.feature('sign:dazzle'); },
    event: (kind) => ana.barracuda?.(kind, discs.style === 'dazzle') };
  // ---- the sand flat (sandflat.js): its four creatures, made the first time the band's world is seen with it and thrown away with that world. It pays in
  // shells (the hermit crabs' trade), fragments for the circle, and records kept under nest.sandflat; `fresh` moves the puffer's circle on a step each dive
  let sand = null, sandDive = -1;
  const sandHooks = { rig, playing: () => run.state === 'play', shells: () => run.shells, pool: () => run.pool, say: (id, text) => say(id, text, 9), gulp: (i, n, v) => music.gulp(i, n, v), moment: (k, v) => moment(k, v),
    setDown(seg) { const i = run.shells.findIndex((s) => s.seg === seg); if (i < 0) return null; const [sh] = run.shells.splice(i, 1); shellsChanged(); buildFish(run.segs); return sh.type; },
    drop: (x, z, type) => field?.drop(x, z, type, 1.0), purse: () => discs.count, kinds: () => discs.debug.coat.map((d) => d.kind), price: (i) => DISCS.price[Math.min(i, DISCS.price.length - 1)], pay: (n, to) => discs.take(n, to), room: () => roomForShell(), discMat: discs.material, tell: (t, h, o) => tell(t, h, o), favour() { giveFavour(); pulse('grow'); }, kept: () => nest.sandflat || null, keep(v) { nest.sandflat = v; store.set('oarfish.nest', nest); } };
  // ---- the octopus's garden (garden.js): one in every band (since 29 Nov), laid from the band's world without changing it, made the first time a frame finds the fish in a band
  // that has one, and thrown away with that world. He moves the shells on the body for OCTOGARDEN.fee discs, and restyles the coat for nothing
  let garden = null;
  const gardenHooks = { rig, playing: () => run.state === 'play', shells: () => run.shells, segs: () => run.segs, slotEvery: SLOT_EVERY, kit, make, discMat: discs.material,
    arrange(list) { run.shells = list.map((s) => ({ type: s.type, seg: s.seg })); shellsChanged(); buildFish(run.segs); remember(); },
    hide(set) { shellHidden = new Set(set); for (const [seg, m] of bodyShells) m.visible = !shellHidden.has(seg); },
    shellAt(seg, out) { const bone = rig.spine[seg - 1]; if (!bone) return out.copy(rig.snout); bone.updateMatrixWorld(true); return bone.localToWorld(out.set(0, 0.11, -0.12)); },
    purse: () => discs.count, kinds: () => discs.debug.coat.map((d) => d.kind), pay: (n, to) => discs.take(n, to), restyle: (name) => { const ok = discs.restyle(name); if (ok && name === 'dazzle') ana.feature('coat:dazzle'); return ok; }, style: () => discs.style, knows: (k) => k === 'dazzle' && !!nest.dazzle,
    say: (id, text) => say(id, text, 9), tell: (t, h, o) => tell(t, h, o), moment: (k, v) => moment(k, v), gulp: (i, n, v) => music.gulp(i, n, v),
    // what sends him into his cave (octo3): any hunter chasing the fish within r of (x, z) (foes.js `chasers`), or the band's keeper in a fight there
    threat(x, z, r, count) { const n = foes?.chasers ? foes.chasers(x, z, r).length : 0, kp = guard && !guard.done && guard.state?.danger > 0 && guard.pos && Math.hypot(wrapD(guard.pos.x - x), wrapD(guard.pos.z - z)) < r; count?.(n + (kp ? 1 : 0)); return n > 0 || !!kp; } };
  function gardenStep(dt) { if (garden && garden.world !== world) { garden.dispose(); garden = null; }
    if (!garden && world && world.spawn && !world.gardenTried) { world.gardenTried = true; const plan = layGarden(world, run.wseed, run.floor, shellSpots(world, { seed: run.wseed, floor: run.floor, count: world.hall ? 2 : 3 })); if (plan) { world.level?.(plan.x, plan.z, (plan.extent || 6) + 1); garden = createGarden(scene, world, plan, gardenHooks); } } // (bed.js: the garden on level ground)
    garden?.update(dt, camera); }
  Object.defineProperty(window, '__garden', { get: () => garden, configurable: true }); // for the checks: window.__garden
  // ---- currents (currents.js lays them and says what the water does; currentsfx.js draws them and makes them heard): the owner's brief of 29 Nov,
  // BATCH 2, a TRIAL on the 2nd band only (CURRENTS.bands). Laid at a band's first frame, from runs of numbers of their own (nothing in the world
  // moves; hunters' homes in or by a current are moved, `moveHomes`). The switch "Currents on the 2nd band" (Workbench; localStorage
  // 'oarfish.currents', on unless '0'): off, the band is as it was. What the water does here: it carries the fish's head and every point of the
  // trail its body follows (so the body streams); in strong water a body shorter than the current wants pushes upstream at `short` of its own
  // (`carry`); a strong current holds every hunter out at its edge, and one chasing gives up there; a weak one carries them; a shed tail and loose
  // discs in the water drift with it (discs never past the rift's edge: they stop 2 m short of it, and what lies on the bed is not swept).
  const curSwitch = { on: (() => { try { return localStorage.getItem('oarfish.currents') !== '0'; } catch { return true; } })() };
  let cur = null, curBalk = new WeakSet();
  const curO = { x: 0, z: 0, k: 0, tier: null, grip: 1 }, curW = {}, curH = {};
  function curShell() { // the cache's shell: a rare one if the dive's pool has one not worn or lying about (the four that are unlocked by feats first), else any such
    const have = new Set([...run.shells.map((s) => s.type), ...(field?.items || []).filter((it) => !it.taken).map((it) => it.type)]), pool = (run.pool || SHELL_TYPES).filter((t) => !have.has(t));
    return pool.find((t) => SHELL_FEATS[t]) || pool[pool.length - 1] || null; }
  function curBuild() {
    const shells = shellSpots(world, { seed: run.wseed, floor: run.floor, count: world.hall ? 2 : 3 }), gp = layGarden(world, run.wseed, run.floor, shells);
    const plan = layBand(world, run.wseed, run.floor, { garden: gp, shells, hooks: foes.hooks.map((h) => ({ x: h.x, z: h.z })) });
    const homes = [...foes.biters.filter((b) => !b.pack).map((b) => ({ kind: 'biter', home: b.home, who: [b] })), ...foes.packs.map((pk) => ({ kind: 'pack', home: pk.home, who: foes.biters.filter((b) => b.pack === pk) })),
      ...foes.leeches.map((l) => ({ kind: 'leech', home: l.home, who: [l] })), ...foes.anglers.map((a) => ({ kind: 'angler', home: a.home, who: [a] })), ...foes.mines.map((m) => ({ kind: 'drifter', home: m.home, who: [m] }))];
    const moved = moveHomes(plan, world, homes, run.wseed);
    for (const m of moved) for (const h of m.who || []) if (h.pos) { h.pos.x = m.to[0]; h.pos.z = m.to[1]; h.wander?.set?.(m.to[0], h.pos.y, m.to[1]); } // (a band's first frame: every hunter is at home)
    if (plan.spring) world.level?.(plan.spring.x, plan.spring.z, 3); // (bed.js: the bonus spring's ring of stones on level ground)
    const fx = createCurrentsFx(scene, world, plan, { music, dropShell: (x, z, t) => field?.drop(x, z, t, 1.0), burst: (x, y, z, n) => discs.burst(x, y, z, n), shellType: curShell });
    return { world, plan, fx, moved, dt: 1 / 60 };
  }
  function curStep(dt) {
    const want = curSwitch.on && world && currentsOn(run.floor) && !world.hall && world.rift;
    if (cur && (cur.world !== world || !want)) { cur.fx.dispose(); cur = null; track.want(null); }
    if (!cur && want && foes && field) cur = curBuild();
    if (!cur) return;
    cur.dt = dt;
    if (run.state === 'play' && dt > 0) {
      const f = cur.plan.field, c = carry(f, rig.pos.x, rig.pos.z, rig.forward.x * rig.speed, rig.forward.z * rig.speed, run.segs, curO);
      { const up = clamp(1 - (rig.pos.y - world.ceiling) / 1.5, 0, 1); if (up < 1) { c.x *= up; c.z *= up; c.k *= up; } } // (bed24) the water over the band's ceiling (only under the coiled ancestor's dome, world.ceilingAt) is still: its streaks stop at the ceiling, and nothing else follows the fish up there. In world 130 a weak stream runs 1.2 m from the shell on his head and held a fish off it, unseen
      if (c.k > 0.002) { rig.pos.x += c.x * dt; rig.pos.z += c.z * dt; }
      ana.water(dt, c.k, c.tier, c.c, rig.pos.x, rig.pos.z, c.x, c.z); // (analytics: rides, crossings, time in strong water)
      // the whole body is carried as one, by what carries the head (it was each part by the water it was in: a body half in a current, or one rowing
      // against strong water, whose head is carried back harder than the water by `grip`, was pulled apart point by point and drawn as a staircase:
      // the owner, 30 Nov, 'the body break[s] into a jagged, kinked zig-zag'). The fish's own drift, speed and hold-your-ground rule are the head's, as before
      if (c.k > 0.002) for (const t of rig.trail) { t.p.x += c.x * dt; t.p.z += c.z * dt; }
      if (c.k > 0.4) say('current', 'Currents run toward the rift. Ride them, or row against them.', 9, 'teach', { first: true });
    }
    cur.fx.update(dt, { camera, head: rig.joints[0], on: true });
    const nr = cur.fx.near, strongNear = nr.tier === 'strong' && nr.level > 0.12 && cur.plan.wants;
    track.want(strongNear && run.state === 'play' ? cur.plan.wants : null);
    if (strongNear && run.state === 'play') say('strongwater', `Strong water: row and sprint, with ${cur.plan.wants} segments or more (the mark under your scale).`, 9, 'teach', { first: true });
  }
  // hunters see the world through this: what stands, and the currents (a strong one holds them out at its edge, a weak one carries them)
  function foesWorld(w) { return Object.create(w, { pushOut: { value(p, r) { w.pushOut(p, r); curHold(p); }, writable: true, configurable: true } }); }
  function curHold(p) {
    if (!cur || run.state !== 'play') return;
    const f = cur.plan.field, w = f.at(p.x, p.z, curH); if (!w.k) return;
    if (w.tier === 'strong' && w.k > 0.12) { const c = w.c;
      if (c.kind === 'spring') { const dx = world.wrap(p.x - c.x), dz = world.wrap(p.z - c.z), r = Math.hypot(dx, dz) || 1, to = c.r1 + CURRENTS.edge * 0.6; /* (out of the ring: nothing lives in its eye) */ p.x += (dx / r) * (to - r); p.z += (dz / r) * (to - r); }
      else { const ux = w.x / w.speed, uz = w.z / w.speed, sd = Math.sign(w.side) || 1, out = c.half + CURRENTS.edge * 0.6 - Math.abs(w.side); p.x += uz * sd * out; p.z += -ux * sd * out; }
      curBalk.add(p); return; }
    const k = f.bedK(p.y - world.height(p.x, p.z)); p.x += w.x * cur.dt * k; p.z += w.z * cur.dt * k; // weak water carries it as it carries the fish
  }
  // after the hunters have moved: one held at a strong current's edge while chasing gives up the chase there (and rests before the next)
  function curFoes(dt) {
    if (!cur || run.state !== 'play') { curBalk = new WeakSet(); return; }
    for (const b of foes.biters) if (curBalk.has(b.pos)) {
      if (b.pack) { if (b.state === 'close' || b.state === 'hold' || b.state === 'tell') { const pk = b.pack; pk.phase = 'roam'; pk.lost = 0; pk.cool = Math.max(pk.cool || 0, CURRENTS.giveUp); b.state = 'roam'; b.t = 0; b.balked = (b.balked || 0) + 1; } } // (a pack: as when it is shaken off its leash, foes.js)
      else if (b.state === 'hunt') { b.state = 'roam'; b.t = 0; b.chase = 0; b.cool = Math.max(b.cool, CURRENTS.giveUp); b.gaveUp = (b.gaveUp || 0) + 1; b.balked = (b.balked || 0) + 1; } }
    for (const l of foes.leeches) if (curBalk.has(l.pos) && l.state === 'dart') { l.state = 'roam'; l.t = 0; l.cool = Math.max(l.cool || 0, CURRENTS.giveUp); l.balked = (l.balked || 0) + 1; }
    curBalk = new WeakSet();
    const f = cur.plan.field, drift = (o, y) => { if (world.rift.in(o.x, o.z) > -2) return; const w = f.at(o.x, o.z, curW); if (!w.k) return; const k = f.bedK(y - world.height(o.x, o.z)); o.x += w.x * dt * k; o.z += w.z * dt * k; };
    for (const p of foes.pieces) drift(p.pos, p.pos.y); // a shed tail, and what a kill leaves, drift with the water
    for (const l of discs.debug.loose) if (l.mode === 'fly' || l.mode === 'drift') drift(l, l.y); // loose discs too, never over the rift's edge; what lies on the bed stays
  }
  Object.defineProperty(window, '__currents', { value: { get cur() { return cur; }, switch: curSwitch, CURRENTS, CURFX, step: curStep }, configurable: true }); // for the checks
  // ---- the Mason's stone (bribe.js): his price, BRIBE.price discs, laid on it as rings; paid, he goes back into his den and the rift opens with no fight.
  // Made with the band's keeper (only those in BRIBE.kinds take one: the Mason, the first band's), thrown away with it: so a new dive's Mason must be paid or beaten again
  let bribe = null;
  const bribeHooks = { rig, playing: () => run.state === 'play', purse: () => discs.count, kinds: () => discs.debug.coat.map((d) => d.kind), pay: (n, to) => discs.take(n, to), discMat: discs.material,
    say: (id, text) => say(id, text === BRIBE.words.paid && sealHeld() ? GATE_WORDS.paid : text, 9), tell: (t, h, o) => tell(t, h, o), moment: (k, v) => moment(k, v) };
  function bribeStep(dt) { if (bribe && (bribe.world !== world || bribe.guard !== guard)) { bribe.dispose(); bribe = null; }
    if (!bribe && guard && world && !guard.bribeTried) { guard.bribeTried = true; bribe = createBribe(scene, world, guard, bribeHooks); if (bribe) bribe.guard = guard; }
    bribe?.update(dt); }
  Object.defineProperty(window, '__bribe', { get: () => bribe, configurable: true }); // for the checks: window.__bribe
  // ---- the Mason (mason.js; the owner's brief of 29 Nov, batch 3): the first band's keeper of the rift since the swap (enterFloor makes him where the
  // band's guard is made: `guard` is then he, his den laid on the band's keeper's ground). The Workbench can still build a spare one anywhere (Fight
  // the Mason): `mason` below, his den and ground on clear seabed near the fish, away from the band's keeper, its rift and its seal, with a stone of his
  // own (bribe.js) at the edge of his ground; taken away on a second press, when the band changes, or when the dive ends. Both are heard and told alike.
  let mason = null, masonStone = null, masonDaze = 0;
  const masonWords = (who, S) => () => { const m = who(); return !!m && !m.done && !!S(m.state); };
  const masonGameOf = (who) => ({ // who: the Mason these hooks belong to (the band's own, or the Workbench's spare)
    bite: (n, joint, from) => game.bite(n, joint, from, 'guard'),
    daze(t, dir, push) { ana.keeper('mason', 'daze'); masonDaze = t; rig.dashT = 0; rig.yaw = Math.atan2(dir.x, dir.z); rig.speed = push; rig.yawRate = 0; cam.shake = Math.max(cam.shake, 0.35); }, // bounced off his jar: turned away, pushed off, nothing asked of it is done for a moment
    event(kind, pos) {
      if (descent.quiet) return; // (as guardGame's)
      ana.keeper('mason', kind); // (analytics: the fight, and how it ends)
      if (kind === 'clang') { moment('clang'); say('mason-bounce', MASON.words.bounce, 8, 'teach'); }
      else if (kind === 'clunk') moment('ram');
      else if (kind === 'squeeze') say('mason-coil', MASON.words.coil, 9, 'teach', { while: masonWords(who, (S) => S.armour === 'jar') });
      else if (kind === 'crack') { moment('crack', who() ? who().state.stage / 3 : 1); cam.shake = Math.max(cam.shake, 0.2); }
      else if (kind === 'break') { moment('shatter'); run.freeze = Math.max(run.freeze, 0.08); cam.shake = Math.max(cam.shake, 0.5); }
      else if (kind === 'bare') say('mason-naked', MASON.words.naked, 6, 'teach', { while: masonWords(who, (S) => S.armour === 'none') });
      else if (kind === 'hurt') { moment('kill'); pulse('grow'); run.freeze = Math.max(run.freeze, 0.1); cam.shake = Math.max(cam.shake, 0.45); }
      else if (kind === 'shieldoff' || kind === 'knocked') { moment('burst'); cam.shake = Math.max(cam.shake, 0.3); }
      else if (kind === 'shields') { music.flourish('mason', 'solo'); say('mason-shields', MASON.words.shields, 9, 'warn', { while: masonWords(who, (S) => S.armour === 'shields') }); }
      else if (kind === 'windup') music.flourish('mason', 'fill');
      else if (kind === 'shardhit') moment('burst');
      else if (kind === 'down') { // what a keeper gives (as guardGame's 'down'): its discs and a shell the fish is not wearing; with the band's rift his (`seal`), the way down
        moment('kill'); pulse('grow'); run.kick = 1; feat('guard');
        if (pos) discs.burst(pos.x, (pos.y ?? world.height(pos.x, pos.z)) + 1.2, pos.z, DISCS.pay.keeper);
        const spare = run.pool.filter((t) => !run.shells.some((x) => x.type === t));
        if (field && spare.length && pos) field.drop(pos.x, pos.z, spare[(run.seed + run.floor * 7 + 3) % spare.length], 1.1);
        say('mason-down', who()?.seal ? (sealHeld() ? GATE_WORDS.mason : 'The Mason is beaten. The rift is open.') : 'The Mason is beaten. (This one was the Workbench’s: the rift is still the band’s own keeper’s.)', 7); }
    },
  });
  const masonGame = masonGameOf(() => mason), bandMasonGame = masonGameOf(() => (guard?.kind === 'mason' ? guard : null));
  // the first band's keeper: his den on the band's keeper's ground (world.keeperGround), opening toward the start; he keeps the rift's seal
  function bandMason(index) {
    const kg = world.keeperGround, sp = world.spawn; if (!kg || !world.rift) return null;
    const plan = layMasonGround(world, { x: kg.x, z: kg.z, face: Math.atan2(wrapD(sp.x - kg.x), wrapD(sp.z - kg.z)) });
    const m = createMason(scene, world, { plan, seal: { floor: index, look: devSee.seal }, hold: sealHeld }, bandMasonGame); m.world = world; return m;
  }
  // a body too short to coil round his jar, by him: the bait is the way in (said once, by either Mason)
  function masonShort(m) { const g = m.ring, S = m.state;
    if (g && !g.can && S.armour === 'jar' && run.state === 'play' && Math.hypot(wrapD(m.worldPos.x - rig.pos.x), wrapD(m.worldPos.z - rig.pos.z)) < 10 && (S.bounces > 0 || run.time - (S.metAt ??= run.time) > 6)) say('mason-short', MASON.words.short, 10, 'teach'); }
  function masonClear() { masonStone?.dispose(); masonStone = null; mason?.dispose(); mason = null; masonDaze = 0; }
  // build him on clear seabed near the fish; the fish put 14 m out on his den's open side, facing him. Returns what to say, or null
  function masonBuild() {
    if (world.hall || !world.rift) return 'Not in the palace hall.';
    if (mason) return null;
    const avoid = []; if (garden?.plan) avoid.push([garden.plan.x, garden.plan.z, (garden.plan.extent || 8) + 2]);
    const at = benchSpot(world, { x: rig.pos.x, z: rig.pos.z, yaw: rig.yaw }, avoid); if (!at) return 'No clear seabed for him near here.';
    const plan = layMasonGround(world, at); mason = createMason(scene, world, { plan }, masonGame); mason.world = world;
    const sa = plan.face + 0.9, sx = plan.x + Math.sin(sa) * (MASON.leash + 8), sz = plan.z + Math.cos(sa) * (MASON.leash + 8); // his stone: at the edge of his ground, out of his reach
    masonStone = createBribe(scene, world, mason, bribeHooks, { plan: { x: sx, z: sz, yaw: Math.atan2(plan.x - sx, plan.z - sz) } });
    return null;
  }
  function masonPut(far = 14) { const P = mason.plan, x = P.x + Math.sin(P.face) * far, z = P.z + Math.cos(P.face) * far; rig.reset(new THREE.Vector3(x, world.height(x, z) + 1.6, z), P.face + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.2; }
  // ---- the Lamplighter, benched (guards.js, BENCHED; the owner, 29 Nov): in no band since the Keeper crab took the 3rd rift. The Workbench brings him
  // (Bring the Lamplighter) to hang 14 m ahead of the fish over open bed and live his fight there, keeping no rift; taken away on a second press, a new band or the dive's end
  let benched = null;
  const lampGame = { bite: (n, joint, from) => game.bite(n, joint, from, 'guard'), event(kind) { if (kind === 'windup') music.flourish('lamplighter', 'fill'); else if (kind === 'laststand') music.flourish('lamplighter', 'solo'); else if (kind === 'clang') moment('burst'); else if (kind === 'hit') { moment('kill'); pulse('grow'); } else if (kind === 'down') say('lamp-down', 'The Lamplighter is beaten. (He keeps no rift yet: he is on the bench.)', 7); } };
  function lampClear() { benched?.dispose(); benched = null; }
  function lampBuild() { if (benched) { lampClear(); return 'The Lamplighter is gone.'; } if (world.hall) return 'Not in the palace hall.';
    const f = rig.forward, x = rig.pos.x + f.x * 14, z = rig.pos.z + f.z * 14; benched = createGuard(scene, world, { seed: run.seed, floor: run.floor, kind: 'lamplighter', at: { x, z } }, lampGame); benched.world = world; return null; }
  function lampStep(dt) { if (benched && (benched.world !== world || run.state === 'dead' || run.state === 'won')) lampClear(); if (!benched) return; benched.update(dt, sctx); }
  function masonStep(dt) {
    lampStep(dt);
    if (guard?.kind === 'mason') masonShort(guard); // (the band's own: it is stepped with the band's guard)
    if (mason && (mason.world !== world || run.state === 'dead' || run.state === 'won')) masonClear();
    if (!mason) return;
    Object.assign(sctx, { rig, pos: rig.pos, joints: rig.joints, pieces: foes.pieces, total: bodyMetres() - 0.05, focus, time: world.time.value, playing: run.state === 'play' });
    mason.update(dt, sctx); masonStone?.update(dt);
    masonShort(mason);
  }
  Object.defineProperty(window, '__lamp', { get: () => ({ lamp: benched, build: lampBuild, clear: lampClear }), configurable: true }); // for the checks
  Object.defineProperty(window, '__mason', { get: () => ({ mason, stone: masonStone, MASON, build: masonBuild, clear: masonClear, put: masonPut, said: (id) => said.has(id) || !!teach.learned[`say:${id}`], /* (said in this dive, or learned before: each line is said once) */ get daze() { return masonDaze; } }), configurable: true }); // for the checks
  function sandStep(dt) { if (sand && sand.world !== world) { sand.dispose(); sand = null; }
    if (!sand && world?.quiet?.sandflat && run.floor === 0) { sand = createSandflat(scene, world, { ...sandHooks, seed: run.seed, fresh: sandDive !== session.dives }); sandDive = session.dives; }
    sand?.update(dt, camera); }
  $('dev-forget').addEventListener('click', () => { nest.sandflat = null; store.set('oarfish.nest', nest); }); // Empty the nest forgets the sand flat too
  Object.defineProperty(window, '__sand', { get: () => sand, configurable: true }); // for the checks: window.__sand

  // ---- young fry (fry.js): while length is owed they come back to the homes of small swarms that have been eaten, and their food pays only the debt.
  // The homes are made for each band's world the first time it is stepped. Under FRY.snap.below segments the head snaps single fish (`snapping`)
  let fry = null;
  function fryStep(dt) {
    if (!fry || fry.world !== world) fry = createFryHomes(world, { owed: debtOwed, head: () => rig.snout, say: () => say('fry', 'Young fish gather where you ate. They regrow only what was bitten.', 5) });
    debtLevel(run.debt, run.segs); // length come by without food (a station, the Pearl's bait, a testing tool) is never owed
    if (run.state === 'play') fry.update(dt);
  }
  // A body too short to go round even a small swarm: the head snaps single fish off any swarm in reach, one at a time. A young one pays the debt; any other
  // is that swarm's own, counted off its number, so it is finite food like the rest
  function snapping(dt) {
    run.snapT = Math.max(0, run.snapT - dt);
    if (run.segs >= FRY.snap.below || run.haul || run.snapT > 0) return;
    const p = world.snap(rig.snout, FRY.snap.reach); if (!p) return;
    run.snapT = FRY.snap.every; run.snapped = (run.snapped || 0) + 1;
    gulp([p], 1, 0, p.young ? 1 : 0, !!p.young);
  }

  // the kelp forest's box jelly, its shell and the nook's fragment (kelpwood.js): it stings as the nettle does; the shell is laid as a cache's prize is; a clean take is kept in the nest
  let kelp = null; const BH = bloomHooks, kelpHooks = { rig, safe: BH.safe, bite: BH.bite, hurt: BH.hurt, segs: BH.segs, playing: BH.playing, moment: BH.moment, say: BH.say, get best() { return nest.kelp; }, prize(x, z, lift) { const have = new Set([...run.shells.map((s) => s.type), ...field.items.filter((it) => !it.taken).map((it) => it.type)]); return field.drop(x, z, run.pool.find((t) => !have.has(t)) || SHELL_TYPES[(run.floor * 3 + 1) % SHELL_TYPES.length], lift); },
    took(r) { run.kelp = r; if (r.best) { nest.kelp = r.kept; store.set('oarfish.nest', nest); tell(r.stings ? `${r.time} seconds, stung ${r.stings} ${r.stings === 1 ? 'time' : 'times'}.` : `${r.time} seconds, not stung once.`, 6, { kind: 'note', kick: 'A new best', title: 'The box jelly\u2019s shell' }); } } };

  // ---- the mix (MIX and diveMix in bloom.js): which place of the quiet side rests this dive, and whether a current runs, drawn from the dive's own
  // seed the first time a place asks (hooks.mix). Where the player has been is kept in the nest (nest.places, written by the places through
  // hooks.been). The testing tools can force either. A page a test is driving draws nothing (every place awake, the water still) unless the test sets
  // mix.allow, as with adrift. world.water.current is the value the plants are to read (0 still, 1 running; kelpwood.js eases it), and
  // world.water.way the way each place's water goes (set by reef.js and kelpwood.js)
  const mix = { allow: navigator.webdriver !== true, dive: -1, seed: null, drawn: null, rest: 'drawn', current: 'drawn' };
  function mixNow() {
    if (mix.dive !== session.dives || mix.seed !== run.seed) { mix.dive = session.dives; mix.seed = run.seed; mix.drawn = mix.allow ? diveMix(run.seed, nest.places) : { rest: null, current: false }; }
    const d = mix.drawn, rest = mix.rest === 'drawn' ? d.rest : mix.rest === 'none' ? null : mix.rest, current = mix.current === 'drawn' ? d.current : mix.current === 'running';
    if (world && !world.water) world.water = { current: { value: 0 }, way: {} }; // (a world that makes its own keeps it: its plants' materials hold it)
    return { rest: run.floor === 0 ? rest : null, current };
  }
  const been = (name) => { if (nest.places?.[name] || !MIX.places.includes(name)) return; nest.places = { ...(nest.places || {}), [name]: true }; store.set('oarfish.nest', nest); };
  for (const h of [bloomHooks, reefHooks, sandHooks, kelpHooks]) Object.assign(h, { mix: mixNow, been });
  const MIX_NAMES = { drawn: 'as drawn', none: 'none', sandflat: 'sand flat', reef: 'reef head', kelpwood: 'kelp forest' };
  $('dev-rest').addEventListener('click', () => { const all = ['drawn', 'none', ...MIX.places]; mix.rest = all[(all.indexOf(mix.rest) + 1) % all.length]; $('dev-rest').textContent = `Resting: ${MIX_NAMES[mix.rest]}`; const m = mixNow(); stir();
    showDev(mix.rest === 'drawn' ? `As this dive drew it: ${m.rest ? MIX_NAMES[m.rest] + ' rests' : 'nothing rests'} (it rests only a place you have been to, once you know two).` : m.rest ? `The ${MIX_NAMES[m.rest]} rests now, whatever the dive drew.` : 'Every place is awake now.'); });
  $('dev-current').addEventListener('click', () => { const all = ['drawn', 'still', 'running']; mix.current = all[(all.indexOf(mix.current) + 1) % all.length]; $('dev-current').textContent = `Water: ${mix.current === 'drawn' ? 'as drawn' : mix.current === 'still' ? 'still' : 'a current'}`; const m = mixNow(); stir();
    showDev(m.current ? 'A current runs: the eels sit low, the jellies crowd to one side, the nettles’ trains stream out.' : 'The water is still.'); });
  $('dev-forget').addEventListener('click', () => { nest.places = null; store.set('oarfish.nest', nest); }); // Empty the nest forgets where you have been, so every place is awake again
  Object.defineProperty(window, '__mix', { get: () => Object.assign(mix, { now: mixNow, draw: diveMix }), configurable: true }); // for the checks: window.__mix

  function applyLook(F) {
    scene.background.set(F.water); scene.fog.color.set(F.water);
    hemi.color.set(F.sky); hemi.groundColor.set(F.bed); hemi.intensity = F.hemi;
    sun.intensity = F.sun; sun.castShadow = F.sun > 0.2;
    lamp.intensity = F.lamp; lamp.distance = F.lampReach * mods.lamp;
    glowFish();
  }
  // The fins and the eye give light: as much as the band asks for, and more the longer the fish is, a step at each standing (see
  // `stature` in oarfish.js), so that a long fish glows a little even in daylight and a good deal in the dark.
  const STATURE_GLOW = [0, 0.1, 0.22, 0.38];
  function glowFish(segs = run.segs) { const F = world?.floor || FLOORS[0], rank = stature(segs), k = F.finGlow * (1 + 0.3 * rank) + STATURE_GLOW[rank] + 0.06 * run.harmony; // and a little for every voice it is rowing
    for (const n of ['FinPale', 'FinPink', 'FinMid', 'FinRed', 'Eye']) { fishMats[n].emissive.set(PALETTE[n]); fishMats[n].emissiveIntensity = k * (n === 'Eye' ? 1.4 : 1); } }
  // (perf2) entering a band is a run of steps (steps.js): drained at once it is what it always was; a new descent from the ending's card or the pause
  // menu runs it a few milliseconds a frame behind the water's fade (`restart`, below). A `yield` only ends a slice; nothing between two of them reads the
  // clock or the frame, and while it is under way the dive is neither stepped nor drawn. `o.calm`: the fade is left as the caller set it
  function enterFloor(index, fromAbove) { return drain(enterFloorSteps(index, fromAbove)); }
  function* enterFloorSteps(index, fromAbove, o = {}) {
    if (riftChase.on) { if (run.chase) cam.pitch = run.chase.pitch; riftChase.stop(); } // (a band entered mid-chase, from the Workbench or a new descent: the chase is put away)
    run.haul = null; // what was being carried stays in the band it was found in
    sum?.dispose(); sum = null;
    world?.dispose(); spineFx.clear(); foes?.dispose();
    run.floor = index; ana.band(index); run.wseed = worldSeed(index); worldText?.();
    yield 'teardown';
    world = yield* createWorldSteps(scene, { ...worldOpts(index), floor: index, calm, nursery: index === 0 && teach.on && !teach.done && !window.__noNursery,
      nest: index === 0 ? { record: nest.record, fragments: nest.fragments, places: SHELL_TYPES.map((type) => ({ type, found: nest.shells.includes(type), sign: SHELL_FEATS[type] || null, open: !SHELL_FEATS[type] || !!nest.feats[SHELL_FEATS[type]] })) } : null });
    yield 'world';
    nestShells.length = 0; // the shells the nest has to show, each over its own place (the world made the places; the shells are this file's to make)
    if (world.react?.nest) for (const p of world.react.nest.places) if (p.found) { const m = kit.mesh(p.type, 0.95); m.position.set(p.x, p.y, p.z); world.react.nest.group.add(m); nestShells.push({ m, p, ph: nestShells.length * 1.7 }); }
    yield 'nest';
    foes = createFoes(scene, foesWorld(world), { seed: run.wseed }, game);
    yield 'foes';
    sandBand(); // (bed24) the trails cleared, the puffs gone, the phone's frame-time watch begun again
    bloom?.dispose(); bloom = world.bloom ? createBloom(scene, world, bloomHooks) : null;
    yield 'bloom';
    reef = createReef(scene, world, reefHooks); // (it goes when the world does)
    yield 'reef';
    barra?.dispose(); barra = index === 0 ? createBarracuda(scene, world, barraHooks, { seed: run.wseed }) : null; // the first band's barracuda and its slab
    yield 'barracuda';
    field?.dispose(); field = createShellField(scene, world, kit, { seed: run.wseed, floor: index, count: world.hall ? 2 : 3, types: run.pool || SHELL_TYPES });
    yield 'shells';
    kelp?.dispose(); kelp = world.quiet ? createKelpwood(scene, world, kelpHooks) : null;
    yield 'kelp';
    // the coiled ancestor's hidden shell (the 2nd band, under the dome: landmarks.js `top`, the named spot 'colossus-top'): an ordinary shell of the dive's
    // kinds, chosen as the kelp forest's prize is, found once (taken, it is gone for the dive). Laid after the band's own three, drawing nothing from their run
    if (world.landmark?.top) { const t = world.landmark.top, have = new Set([...run.shells.map((s) => s.type), ...field.items.map((it) => it.type)]);
      field.drop(t.x, t.z, (run.pool || SHELL_TYPES).find((k) => !have.has(k)) || SHELL_TYPES[(index * 3 + 2) % SHELL_TYPES.length], 0, { y: t.y, ph: 1.3, spot: t.name }); }
    { const mk = world.quiet?.sandflat?.tables?.[SANDFLAT.market.table]; // the discs of this band, lying in its ruins: not on the crabs' table, which shows the price
      discs.enter(world, index, run.wseed, mk ? (x, z) => Math.hypot(x - mk.x, z - mk.z) < mk.size + 0.6 : undefined); }
    Object.assign(tut, { on: !!world.nursery, step: 0, stall: 0, told: false, was: 0, prize: null, look: 0, lookT: 0, yaw: 0, pitch: 0, got: 0, ending: 0, ended: -99 });
    if (tut.on && field.items[0]) { const it = field.items[0]; it.taken = true; it.group.visible = false; tut.prize = it.type; } // the band's first shell waits in the sealed jar
    $('btn-skip').hidden = !tut.on;
    yield 'discs';
    guard?.dispose(); guard = null; basin?.dispose(); basin = null;
    if (world.hall) sum = createSum(scene, world, { seed: run.wseed }, sumGame); // the palace: its wall is the Sum
    else if (index === 0) guard = bandMason(index); // every rift has its keeper: the first band's is the Mason (mason.js), on the band's keeper's ground
    else { if (world.keeperGround?.basin) { const bp = layBasin(world, run.wseed); basin = bp ? createBasin(scene, world, bp, basinHooks, { band: index }) : null; } // the 3rd band's: the Keeper in his basin (basin.js; no columns since 4 Dec)
      guard = createGuard(scene, world, { seed: run.wseed, floor: index, seal: devSee.seal, cover: basin, hold: sealHeld }, guardGame); } // the others' are guards.js's: the Shearer, the Keeper (the 3rd band), the Warden
    yield 'keeper';
    arena = { height: world.height, ceiling: world.ceiling, ceilingAt: world.ceilingAt, pushOut(p, r, b, f) { world.pushOut(p, r, b, f); sum?.pushOut(p, r); guard?.pushOut(p, r); sand?.pushOut?.(p, r); garden?.pushOut?.(p, r); mason?.pushOut(p, r); }, /* (the stall's things and the octopus's walls are solid too: sandflat.js, garden.js) */ bend(items, r) { world.bend?.(items, r); guard?.bend?.(items, r); } }; // (world.bend: the rocks as drawn turn the body aside too, the job "solid") // (bend: the Keeper turns the whole body aside, not only the head) // the Sum is solid, and so is the veil over a kept rift
    Object.assign(end, { kind: null, swap: 0, quake: 0, vista: 0, burst: -9 }); cam.shake = 0;
    goalEl.style.display = ''; if (!o.calm) fade(false);
    applyLook(world.floor);
    const fb = fromAbove && frozenBand(index), at = fb?.arrival ? { x: fb.arrival[0], z: fb.arrival[1] } : world.spawn; // (freeze: where a fish coming down arrives, if the file has moved it: world_edit.mjs set-arrival)
    const y = Math.min(world.height(at.x, at.z) + (fromAbove ? 9.5 : START_LIFT), world.ceiling - 1);
    rig.reset(new THREE.Vector3(at.x, y, at.z), fromAbove ? rig.yaw : world.nursery ? world.nursery.dir : NEST.yaw, fromAbove ? -0.5 : 0);
    if (world.nursery) { cam.yaw = world.nursery.dir + Math.PI; cam.ease = null; rig.speed = SPEED.idle; } // looking down the paved way at the first hoop, and at rest: the first move is the player's
    focus.copy(rig.joints[0]);
    nestEnter(index, fromAbove); // (the descent: this band's nest, the checkpoint; a keeper beaten before put down quietly; one-time finds taken before gone)
    run.state = fromAbove ? 'arrive' : 'play'; run.stateT = 0; run.safe = 1.5;
    $('zone').textContent = world.floor.name;
    $('zone-depth').textContent = `${world.floor.depth} m down`;
    card(world.floor.name, `${world.floor.depth} metres down`);
    music.setScene(index, FLOORS.length);
    showPreset();
    const F = world.floor;
    const how = dev === 'pad' ? 'pad' : touch ? 'touch' : feel.mode; // name the control the player actually has
    if (index === 0) say('loop', `${{ pad: `Hold ${pb('wrap')} and swim round a small swarm.`, touch: 'Hold Wrap and swim round a small swarm.', look: `Hold ${kb('wrapL')} or ${kb('wrapR')}, or the left mouse button, and swim round a small swarm.`, point: `Hold ${kb('wrapL')} or ${kb('wrapR')} and swim round a small swarm.` }[how]} Most of the way round takes it whole.`, 9);
    if (F.biters && !gradeOf(F).lay) teachBiters(how); // where the biters are laid away from the start (the first band's young ones), when the first is met: see the step
    if (feel.mode === 'look') cam.ease = { yaw: rig.yaw + Math.PI, pitch: cam.pitch, t: 1 }; // start each band from behind the fish
    if (F.anglers && !said.has('lures')) say('lures', 'Many small cold lights are food. One warm light is a lure.', 9);
    if (index === FLOORS.length - 1) say('palace', 'The palace gate is near: swim through it.', 9);
  }
  // the three lines about biters, shedding and ramming; each said once
  function teachBiters(how = dev === 'pad' ? 'pad' : touch ? 'touch' : feel.mode) {
    if (!said.has('biters')) { say('biters', 'Biters go for your tail. Face them, coil up, or loop them.', 9); say('shed', `${{ pad: pb('shed'), touch: 'Shed', look: kb('shed'), point: kb('shed') }[how]} drops ${shedN()} tail ${shedN() === 1 ? 'segment' : 'segments'} as bait. Ram or wrap hunters there.`, 9); }
    if (!said.has('ram')) say('ram', `${{ pad: `Tap ${pb('sprint')}`, touch: 'Tap Dash', look: `Tap ${kb('sprint')}`, point: `Tap ${kb('sprint')}` }[how]} to dash. Dash head-first into a biter to break it.`, 8);
  }
  // the length gauge (lengthtrack.js): the plate's scale bar, as shell slots
  const track = createTrack($('scale'), { every: SLOT_EVERY, max: MAX_SEGS, colour: (t) => SHELLS[t]?.colour || '#ddd', name: (t) => SHELLS[t]?.name || t });
  // (small4) white dots fly from where the fish ate to the gauge (growdots.js): from the snout on screen, while the help and the gauge are up
  const dotV = new THREE.Vector3(), dotAt = [0, 0];
  const growDots = createGrowDots(stage, { shown: () => run.state === 'play' && !paused && !window.__front?.holds && !stage.classList.contains('cine'),
    from: () => { dotV.copy(rig.snout).project(camera); if (dotV.z > 1) return null; const r = canvas.getBoundingClientRect(); dotAt[0] = r.left + (dotV.x * 0.5 + 0.5) * r.width; dotAt[1] = r.top + (-dotV.y * 0.5 + 0.5) * r.height; return dotAt; } });
  function startRun(seed, from = null) { return drain(startRunSteps(seed, from)); } // from: a saved descent to continue (save.js), or nothing for a new one
  function* startRunSteps(seed = (Math.random() * 1e6) | 0, from = null, o = {}) { // (perf2: a run of steps, as enterFloorSteps; o.calm leaves the fade as the caller set it)
    if (!Number.isFinite(seed)) seed = (Math.random() * 1e6) | 0;
    session.dives++; track.reset(); growDots.clear(); ana.dive(seed);
    masonClear(); // (the Workbench's Mason goes with the dive)
    if (end.kind) { cam.zoom = 1; cam.pitch = feel.mode === 'look' ? LOOK_LEVEL : PLATE_LEVEL; cam.ease = null; } // an ending leaves the camera somewhere odd
    Object.assign(run, { seed, segs: START_SEGS, food: 0, charge: 0, toll: 0, spared: 0, chain: 0, chainT: 0, harmony: 0, drive: 0, caches: [], haul: null, hauled: 0, cleaned: 0, caught: 0, longest: START_SEGS, time: 0, stamina: 1, winded: false, hunted: 0, rest: 9, dashCool: 0, kick: 0, freeze: 0, shells: [], noRoom: -9, debt: createDebt(START_SEGS), snapT: 0 });
    run.favour = false; run.favoured = 0; // the puffer's favour is the dive's (favour.js): none carried into the next
    run.pool = shellPool(nest.feats); // the kinds of shell this dive can turn up: what has been unlocked by now, and no more until the next
    descentBegin(from); ana.descent(descent.id, from ? 'continue' : 'new');
    shellsChanged();
    said.clear(); hintQueue.length = 0; hintT = 0; saidLog.length = 0; cutIn = false;
    motes.length = 0; // a catch still on its way to the mouth belongs to the dive that made it
    $('end').classList.remove('on'); if (!o.calm) $('fade').classList.remove('on');
    tail.dive(); // whole again
    discs.reset(); // discs are for this dive only
    magnetTry = 0; { const b = document.getElementById('dev-magnet'); if (b) b.textContent = 'Disc magnet: ×1'; } // the Workbench's stronger magnet is not kept into a new dive
    if (from) descentBuild(from); // its live build as last saved: length, shells, discs (laid on the fish before the band is entered)
    buildFish(run.segs);
    yield 'fish';
    yield* enterFloorSteps(from ? from.band : 0, false, o);
    if (from) descentArrive(from);
    if (o.calm) { yield 'entered'; fryStep(0); yield 'fry'; sandStep(0); yield 'sandflat'; gardenStep(0); yield 'garden'; bribeStep(0); yield 'bribe'; placeCamera(0); world.update(0, focus, rig.pos, camera); yield 'dressed'; } // (behind the water: what the dive's first step would build, as title.js's warmDive has it made behind the front page: g.prepare) // at this band's nest, the snapshot's shells waiting there, the heap where it lies
    moment('start');
  }

  // ---------------------------------------------------------------- the oars (the rules and the numbers are at OARS, at the top)
  // What shows them: a small light at each side of the head that beats with the band, the one to pull next the brighter; and a ring
  // of light let go at every pull, its colour saying how the pull went, which the fish swims on through.
  const oarLights = [-1, 1].map(() => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: '#ffd98a', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, fog: false })); s.renderOrder = 4; scene.add(s); return s; });
  const ringGeo = new THREE.RingGeometry(0.93, 1, 36);
  const oarRings = Array.from({ length: 8 }, () => { const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: '#ffd98a', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })); m.visible = false; m.frustumCulled = false; m.userData = { t: 9, life: 0.5, from: 0.4, to: 1.5, peak: 0.7 }; scene.add(m); return m; });
  const RING = { good: ['#ffd98a', 0.5, 0.55], perfect: ['#ffffff', 0.85, 0.6], drive: ['#9fe8ff', 0.5, 0.4], surge: ['#ffffff', 0.9, 0.8], miss: ['#b0506a', 0.45, 0.3] }; // colour, how bright, how long
  const oars = { side: 0, beat: -99, offBeat: -99, idle: 0, seen: null, pairAt: -9, pairSide: 0, pairBeat: -99, pending: null, surged: -99, metronome: false, last: '', ring: 0, level: 0, awake: 0 };
  function oarRing(kind, size = 1) {
    const m = oarRings[oars.ring++ % oarRings.length], [colour, peak, life] = RING[kind];
    m.material.color.set(colour); m.position.copy(rig.joints[0]); m.lookAt(m.position.x + rig.forward.x, m.position.y + rig.forward.y, m.position.z + rig.forward.z);
    Object.assign(m.userData, { t: 0, life, from: 0.35 * size, to: (kind === 'miss' ? 0.7 : 1.1 + 0.22 * run.harmony) * size, peak }); m.visible = true;
  }
  // Where the beat is: the band's own, if it is playing; else a plain count kept from the dive's clock, so that the oars work with no
  // sound at all. d: seconds from the nearest beat (negative, early). offD: the same from the nearest swung off-beat.
  function beatNow() {
    const p = oars.metronome ? null : music.pulse();
    if (p) return p;
    const dur = OARS.tempo, t = run.time, k = Math.round(t / dur), off = 0.66 * dur, ko = Math.round((t - off) / dur);
    return { d: t - k * dur, index: k, dur, offD: t - (ko * dur + off), offIndex: ko, phase: (((t / dur) % 1) + 1) % 1 };
  }
  // One oar pulled: side -1 the left, 1 the right. Returns what came of it: 'good', 'perfect', 'drive', 'surge', 'both', 'again', 'miss',
  // 'wait' (the wrong oar for this beat, unless the other comes with it: see rowing), or '' if it did not count at all.
  function stroke(side) {
    if (run.state !== 'play' || paused) return '';
    const b = beatNow(), onBeat = Math.abs(b.d) <= OARS.good, onOff = Math.abs(b.offD) <= OARS.good * 0.8;
    const done = (kind) => { oars.last = kind; return kind; };
    oars.awake = 12; rig.pull(side);
    const lands = (sd) => { // a pull in time, by the oar whose turn it was
      const perfect = Math.abs(b.d) <= OARS.perfect;
      run.harmony = Math.min(OARS.top, run.harmony + 1); oars.side = sd; oars.beat = b.index; oars.idle = 0; oars.pairAt = run.time; oars.pairSide = sd; oars.pairBeat = b.index;
      music.oar(perfect ? 'perfect' : 'good', run.harmony); buzz(0, perfect ? 0.3 : 0.2, 35); oarRing(perfect ? 'perfect' : 'good');
      if (run.harmony >= 4) say('oars2', 'Pull between the beats for more drive. Both oars on beat 1 of a bar: a surge.', 9);
      return perfect ? 'perfect' : 'good';
    };
    const together = () => { // both oars on one beat: a surge, if it is the first of the bar and there is chord enough behind it
      if (b.index % 4 !== 0 || run.harmony < OARS.surgeAt || oars.surged === b.index) return done('both');
      oars.surged = b.index; rig.boost = Math.max(rig.boost, OARS.surge); run.kick = Math.max(run.kick, 0.45);
      music.oar('surge', run.harmony); buzz(RUMBLE.surge[0], RUMBLE.surge[1], RUMBLE.surge[2]); oarRing('surge', 1.3); oarRing('surge', 0.8);
      return done('surge');
    };
    const held = oars.pending; // the wrong oar, pulled a moment ago on this beat and waiting to see if this one comes with it
    if (held && onBeat && held.beat === b.index && held.side === -side && run.time - held.at <= OARS.both) { oars.pending = null; lands(side); return together(); }
    if (onBeat && oars.pairBeat === b.index && oars.pairSide === -side && run.time - oars.pairAt <= OARS.both) return together(); // the other oar, hard on the first
    if (onBeat && b.index === oars.beat) return done('again'); // a second pull on a beat already rowed: nothing gained, nothing lost
    if (onBeat && side !== oars.side) return done(lands(side));
    if (onBeat && run.harmony > 0) { oars.pending = { side, at: run.time, beat: b.index }; return done('wait'); } // in time, but the same oar as the last: a miss, unless it is half of a pair
    if (onOff && side !== oars.side && run.harmony >= 2 && b.offIndex !== oars.offBeat) { // between the beats, where the band swings it
      run.drive = Math.min(OARS.driveTop, run.drive + 1); oars.side = side; oars.offBeat = b.offIndex;
      music.oar('drive', run.harmony); buzz(0, 0.14, 25); oarRing('drive', 0.7);
      return done('drive');
    }
    return done(fumble(side));
  }
  // a pull that was out of time, or out of turn: it costs a voice and all the drive. With nothing built it is only a splash
  function fumble(side) {
    if (run.harmony <= 0 && run.drive <= 0) { oars.side = 0; return ''; }
    run.harmony = Math.max(0, run.harmony - 1); run.drive = 0; oars.side = side;
    music.oar('miss'); oarRing('miss', 0.8);
    return 'miss';
  }
  // every frame: voices go when the rowing stops, the pace follows what is held, and the lights and rings are drawn
  function rowing(dt) {
    const b = beatNow(), playing = run.state === 'play';
    if (!playing) { run.harmony = 0; run.drive = 0; oars.side = 0; oars.pending = null; }
    if (oars.pending && run.time - oars.pending.at > OARS.both) { const p = oars.pending; oars.pending = null; oars.last = fumble(p.side); } // the other oar did not come: it was the wrong one
    if (oars.seen === null || Math.abs(b.index - oars.seen) > 8) oars.seen = b.index; // a new dive, or the band has only now begun
    while (playing && oars.seen < b.index) { // a beat has gone by: was it rowed?
      const i = oars.seen++;
      if (oars.beat !== i && run.harmony > 0 && ++oars.idle > OARS.hold) run.harmony--;
      if (oars.offBeat < i - 1 && run.drive > 0) run.drive = Math.max(0, run.drive - 2);
    }
    if (run.harmony <= 0) run.drive = 0;
    rig.tempo = damp(rig.tempo, (1 + OARS.speed * run.harmony + OARS.drive * run.drive) * (run.haul ? HAUL.slow : 1), 3.5, dt); // a load slows it
    if (run.harmony !== oars.level) { oars.level = run.harmony; glowFish(); }
    // the lights: one at each side of the head, where the oars are rooted, flashing on the beat and resting between
    const beat = Math.exp(-b.phase * 6), sx = Math.cos(rig.yaw), sz = -Math.sin(rig.yaw), h = rig.joints[0], next = oars.side === 0 ? 0 : -oars.side; // (sx, sz) points to the fish's own left
    oars.awake = Math.max(0, oars.awake - dt); const lit = !playing ? 0 : oars.awake > 0 || run.harmony > 0 ? 1 : 0.4; // faint until an oar has been tried, so that a player who never rows is not nagged
    oarLights.forEach((s, k) => { const sd = k ? 1 : -1, due = next === 0 || next === sd, on = due ? 1 : 0.3;
      s.position.set(h.x - sx * sd * 0.55, h.y - 0.22, h.z - sz * sd * 0.55); s.scale.setScalar(0.35 + 0.6 * beat * on + 0.06 * run.harmony);
      s.material.opacity = damp(s.material.opacity, lit * on * (0.1 + 0.05 * run.harmony + 0.75 * beat * (0.55 + 0.09 * run.harmony)), 16, dt); });
    for (const m of oarRings) { const u = m.userData; if (u.t >= u.life) { m.visible = false; continue; } u.t += dt; const k = clamp(u.t / u.life, 0, 1); m.scale.setScalar(lerp(u.from, u.to, 1 - (1 - k) * (1 - k))); m.material.opacity = u.peak * (1 - k) * (1 - k); }
  }
  // ---------------------------------------------------------------- hauling: a fragment of the ruins, wrapped and dragged to the rift
  // Go round a fallen column top as round a swarm and the body takes hold of it. It rides under the body from then on, and the body is
  // tied up with it: no wrapping, no shedding the tail, and a slower swim. A bite shakes it loose; so does the shed key, which lets it go
  // on purpose. Carried out over the open rift (or to the palace gate) it is given to the deep, and counted: in this dive, for the card
  // at its end, and for good, in this browser, for the nest that is to come.
  const HAUL = { slow: 0.85, at: 0.55, grip: 0.8, wait: 1.5 }; // `wait`: seconds a dropped one lies before a body still curled round it can take it up again
  const nest = (() => { const n = store.get('oarfish.nest') || {}; return { ...n, fragments: n.fragments | 0, record: n.record | 0, shells: Array.isArray(n.shells) ? n.shells.filter((t) => SHELLS[t]) : [], feats: { ...(n.feats || {}) } }; })();
  const nestShells = [];
  // what the nest is to remember, noted as it happens so that a dive cut short still counts: the longest body, and each kind of shell found
  function remember() { let changed = false;
    if (run.longest > nest.record) { nest.record = run.longest; changed = true; }
    for (const sh of run.shells) if (!nest.shells.includes(sh.type)) { nest.shells.push(sh.type); changed = true; }
    if (changed) store.set('oarfish.nest', nest); }
  // A feat, done for the first time in any descent, puts a new kind of shell in the pool from then on (shells.js, SHELL_FEATS; before the descent, for the dives after this one).
  function feat(kind) {
    if (nest.feats[kind]) return false;
    nest.feats[kind] = true; store.set('oarfish.nest', nest); ana.feature(`feat:${kind}`); run.pool = shellPool(nest.feats); // (the descent: it can turn up from now on, not from a next dive)
    const type = Object.keys(SHELL_FEATS).find((t) => SHELL_FEATS[t] === kind), d = SHELLS[type];
    if (d) tell(`${d.worn}\nIt can turn up from now on.`, 9, { kind: 'shell', kick: 'A new kind of shell', title: d.name, tone: d.colour });
    return true;
  }
  function takeUp(f) { run.haul = f; f.held = true; moment('loop'); buzz(0.4, 0.4, 120); run.kick = Math.max(run.kick, 0.3); }
  function letGo(how) { const f = run.haul; if (!f) return false; run.haul = null; world.react?.settle(f); f.wait = HAUL.wait; if (how === 'bite') buzz(0.5, 0.3, 160); return true; }
  function hauling(dt) {
    const frags = world.react?.fragments; if (!frags || run.state !== 'play') { if (run.haul && run.state !== 'play') letGo('end'); return; }
    const f = run.haul;
    if (!f) { // is the body round one of them?
      const rule = wrapRule(feel.assist);
      const orbit = clamp((0.9 * (bodyMetres() - 0.05)) / rule.sweep, 0.8, 1.5); // the ring the wrap keys swim, as for a swarm: one this body can close
      for (const g of frags) { g.ring.orbit = orbit; if (g.wait > 0) g.wait -= dt; if (g.gone || g.held || g.wait > 0 || Math.hypot(g.ring.x - rig.snout.x, g.ring.z - rig.snout.z) > 7) continue; const w = rig.wrap(g.ring.x, rig.pos.y, g.ring.z, 5.2); if (w.angle >= rule.sweep * HAUL.grip && w.minD > 0.25) { flashWrap(w.k, rig.pos.y); takeUp(g); break; } }
      return;
    }
    const N = rig.joints.length - 1, j = rig.joints[clamp(Math.round(N * HAUL.at), 1, N)]; // it rides under the middle of the body
    f.x = j.x; f.z = j.z; f.y = j.y - 0.62; f.mesh.position.set(f.x, f.y, f.z); f.mesh.rotation.y += dt * 0.4;
    const r = world.rift, there = r ? r.in(rig.pos.x, rig.pos.z) > r.ledge + 0.4 : Math.hypot(wrapD(rig.pos.x - world.goal.x), wrapD(rig.pos.z - world.goal.z)) < 5;
    if (there) { discs.offering(f.x, f.y + 0.6, f.z, DISCS.pay.haul); // thrown up over the rift, to be swept up before they sink into it (DISCS.offering)
      run.haul = null; f.held = false; f.gone = true; run.hauled++; nest.fragments++; store.set('oarfish.nest', nest); moment('cache'); run.kick = Math.max(run.kick, 0.5); flash.material.opacity = Math.max(flash.material.opacity, 0.25);
      if (r && world.react?.earn('offer')) say('offer', 'Offering taken: it is carved on the mural. The toll is lighter.', 8, 'teach', { now: true }); } // (at once: what it interrupts comes back after it) // an offering to the rift: the mural's third carving
  }
  // A cache has been opened by one of the body puzzles in the ruins (world.js, PUZZLE): what was put by in it comes to the mouth, as a
  // catch does, and from some a shell is left lying by it. What is opened is counted, band by band, for whatever keeps score later.
  function openCache(c) {
    const at = new THREE.Vector3(rig.pos.x + wrapD(c.x - rig.pos.x), c.y, rig.pos.z + wrapD(c.z - rig.pos.z));
    gulp(Array.from({ length: 12 }, (_, i) => at.clone().add(new THREE.Vector3(Math.sin(i * 2.4) * 0.5, 0.12 * i, Math.cos(i * 2.4) * 0.5))), c.food, 0.6);
    moment('cache'); run.kick = Math.max(run.kick, 0.5); run.caches[run.floor] = (run.caches[run.floor] || 0) + 1; world.react?.earn('cache'); feat('cache');
    discs.burst(c.x, c.y + 0.4, c.z, DISCS.pay.cache); // what was put by in it: discs, which spill out over the cist
    if (c.shell) { const have = new Set([...run.shells.map((s) => s.type), ...field.items.filter((it) => !it.taken).map((it) => it.type)]); field.drop(c.x + 1.6, c.z + 1.2, run.pool.find((t) => !have.has(t)) || SHELL_TYPES[(run.floor * 3 + 1) % SHELL_TYPES.length], 1.1); }
  }
  // The swell that runs down the body when it grows: k is how strong, and a slow one (a new standing) takes its time.
  function growPulse(k, slow = false) { pulse3.at = -0.12; pulse3.k = k; pulse3.pace = slow ? 0.85 : 1.55; }
  // size: how big the catch was that this came from, 0 to 1, if it came from one
  function addFood(n, size = 0) {
    if (run.segs < MAX_SEGS && n > 0) growDots.fed({ food: n }); // (small4) white dots to the gauge
    debtEat(run.debt, n, (s) => growCost(s, mods.food), MAX_SEGS); // finite food: the never-hurt fish of the debt eats it too (fry.js)
    run.food += n; run.caught += n;
    const before = run.segs;
    let grew = false;
    while (run.segs < MAX_SEGS && run.food >= growCost(run.segs, mods.food)) { run.food -= growCost(run.segs, mods.food); run.segs++; grew = true; }
    if (run.segs >= MAX_SEGS && run.food > 0) { // full grown: what it eats goes to its crest
      const was = run.charge; run.charge = Math.min(1, run.charge + run.food / LENGTH.charge.full); run.food = 0;
      if (run.charge >= 1 && was < 1) { moment('grow'); pulse('grow'); }
      say('charge', 'Full length: eating charges your crest. Dash farther, next ram 2× harder.', 9);
    }
    if (grew) {
      const up = stature(run.segs) > stature(before), by = run.segs - before;
      buildFish(run.segs); run.longest = Math.max(run.longest, run.segs); remember(); pulse('grow');
      growPulse(up ? 1.5 : clamp(0.7 + 0.12 * by + 0.3 * size, 0.7, 1.3), up);
      moment(up ? 'crest' : 'grow', clamp(0.45 + 0.14 * by + 0.3 * size, 0, 1));
      say('grow', 'Eat to grow longer. Your length is your health.', 7);
      if (up) say('crest', 'Long enough now for a bigger swarm. Your crest stands taller.', 8);
    }
    if (grew && growCost(run.segs, 1) >= LENGTH.cost[0] + 3) say('cost', 'New segments cost more as you grow. Long bodies need bigger swarms.', 8);
    if (run.segs >= 12 && run.floor === 0) say('well', 'Long enough to go down. Find the rift, a crack in the seabed, and dive in.', 9);
  }
  // a catch: the young fry's share of it pays only what is owed (fry.js); the rest is food like any other
  function eat(n, size, young = 0, phrase = false) { const y = Math.min(young, n); if (n - y > 0) addFood(n - y, size); if (y) repay(y, phrase); }
  // phrase: one young fish snapped (snapping): it sounds the next note of the fry's phrase (FRY.phrase), whose place is the debt's own count toward
  // the next segment, and the segment comes back on its last note. The crest's pink glow (fryCrest) shows the same count, for a player without sound
  function repay(n, phrase = false) {
    if (run.segs < MAX_SEGS && n > 0) growDots.fed({ food: n }); // (small4) white dots to the gauge
    run.caught += n; const before = run.segs, owed = debtOwed() > 0;
    run.segs = debtRepay(run.debt, run.segs, n, (s) => growCost(s, mods.food), MAX_SEGS);
    const grew = run.segs > before;
    if (phrase) { if (owed) { const k = grew ? FRY.phrase.notes - 1 : phraseStep(run.debt) - 1; run.phrase = { k, grew, m: music.fry(k, grew) }; } else music.gulp(0, 1, 0.5); } // nothing was owed after all: a plain gulp
    if (grew) { fryCrest.flash = FRY.phrase.flash; buildFish(run.segs); run.longest = Math.max(run.longest, run.segs); remember(); pulse('grow'); growPulse(0.8, false); moment('grow', 0.45); }
  }
  const debtOwed = () => owedOf(run.debt, run.segs); // segments lost to being hurt that young fry may still grow back
  function lose(n, kind, joint) {
    ana.lost(n, kind === 'guard' ? guard?.kind || 'guard' : kind); if (kind === 'guard' && guard) ana.keeper(guard.kind, 'bite'); // (analytics: what took it)
    { const how = tail.markOf(kind === 'guard' ? guard?.kind : kind); tail.hit(joint, how); // (tail.js) the flinch from where it was hit, and the mark of what hit it;
      if (run.segs - n >= MIN_SEGS) tail.cut(n, how, null, run.shells.filter((s) => s.seg > run.segs - n)); } // what is lost leaves as one piece of the body, its shells on it
    pulse('hurt'); run.chain = 0; run.chainT = 0; run.harmony = Math.max(0, run.harmony - 2); run.drive = 0; letGo('bite');
    if (run.segs - n < MIN_SEGS) return die(kind); // (the coat drops as a heap where it died: die)
    discs.bite(joint, run.segs - n); // the discs where it landed, and on what is lost, burst off (discs.js, DISCS.bite)
    run.segs -= n; run.safe = 1.5;
    { const g = trimShells(); if (g.length) { ana.shellGone(g.map((x) => x.type), kind); tell('It rode on the segment you lost.', 4, { kind: 'warn', title: 'A shell is gone' }); } }
    buildFish(run.segs);
    moment(kind === 'hook' ? 'snag' : 'bite');
    biteFeel(joint);
    if (kind === 'hook') say('hooks', 'Keep your whole body clear of the hooks hanging from above.', 8);
    if (run.segs <= MIN_SEGS + 2) say('low', 'Feed now. You are almost too short to survive a bite.', 7, 'warn', { while: () => run.state === 'play' && run.segs <= MIN_SEGS + 2 });
  }
  // ---- how a bite that took length feels (feel.js, FEEL.bite; the owner's brief of 27 Nov). Only from lose(), so only a bite that took
  // length: one the Cap took, one on a dashing head, one while the fish cannot be hurt, a sting that took nothing, and the bite that ends
  // the dive (it has its own show) get none of it. On top of tail.js's flinch, raised crest and calm sign: the dive holds still for
  // three frames, the segment it landed on lights, a crunch, a short shake, and the band muffles for a beat
  const jolt = { t: 0 }; // what is left of the bite's shake, in seconds
  function biteFeel(joint) {
    const B = FEEL.bite;
    run.freeze = Math.max(run.freeze, B.freeze); // (a ram's or a catch's longer freeze at the same instant is not cut short)
    tail.flash(joint, run.segs);
    jolt.t = B.shake.time;
    music.crunch(); music.muffle();
    logFeel({ what: 'bite', freeze: run.freeze, joint, segs: run.segs, at: run.time });
  }
  // ---- the Spine's kill (spinekill.js, FEEL.spine): the hunter out of the hunt (foes.spineKill), its death drawn, the crack and the choke, two frames
  // held, a small shake (none under reduced motion; the Screen shake dial scales it as every shake), two buzzes, the Spine's sign on the gauge pulsing once
  const spineFx = createSpineKill(scene, { calm: () => calm, camera: () => camera, floor: (x, z) => (world ? world.height(x, z) : -1e9), at: (k) => { if (k === 'convulse') buzz(...FEEL.spine.rumble[1]); } });
  function spineDeath(h, how) {
    if (!foes.spineKill(h)) return null;
    const S = FEEL.spine; spineFx.start(h, how);
    run.freeze = Math.max(run.freeze, S.freeze); if (!calm) cam.shake = Math.max(cam.shake, S.shake);
    music.spine(); buzz(...S.rumble[0]); track.pulse('spine');
    logFeel({ what: 'spine', how, look: h.actor?.id, at: run.time, freeze: run.freeze });
    return { pos: h.pos.clone() };
  }
  const feelLog = [], logFeel = (e) => { feelLog.push(e); if (feelLog.length > 20) feelLog.shift(); }; // for the checks: each bite feel and shed, as it happened
  // how many segments a shed gives up: the Settings dial "Shed" (feel.shed, 1 to SHED_MOST, kept in localStorage['oarfish.feel'].shed; SHED_COST as shipped).
  // Read at each shed, so a change applies from the next one. Everything else about a shed is as it was with three: the bait lasts as long (foes.js,
  // 7 s), calls as far, holds a hunter as long, the Keeper eats it as long; the burst of speed is the same; a shell goes with it if it rode on the part shed
  const shedN = () => clamp(Math.round(feel.shed) || SHED_COST, 1, SHED_MOST);
  function shed() {
    if (run.state !== 'play') return;
    if (letGo('shed')) return; // with a fragment in its coils the tail cannot be shed: the key lets the load go instead
    if (foes.state.stalked > 0) know('shed');
    const n = shedN();
    if (run.segs - n < MIN_SEGS) { tell('Too short to shed your tail.', 3, { kind: 'warn' }); return; }
    const worn = run.shells.find((s) => s.seg > run.segs - n); // a shell on the part being shed goes with it, and the bait takes its power (shed one segment, that is only when the last segment carries one)
    const piece = foes.spawnPiece(rig.joints[rig.spine.length], 'decoy', worn ? worn.type : null);
    tail.cut(n, tail.markOf('shed'), piece, worn ? [worn] : []); // the bait is the tail itself (tail.js)
    run.segs -= n; debtSpend(run.debt, n); run.safe = 0.9; rig.boost = 1.6; // spent on purpose: not owed back
    trimShells();
    if (worn) throwShell(piece, worn.type);
    buildFish(run.segs);
    moment('shed'); ana.shed();
    music.snap(); // a crisp snap and a bright note in the band's chord (FEEL.shed); no freeze, nothing waits
    logFeel({ what: 'shed', freeze: run.freeze, segs: run.segs, at: run.time, boost: rig.boost, n });
  }
  // ---- shells: which segments can carry one, taking one, losing one, and what one does to a bait
  function shellsChanged() { // after any change to what is worn
    mods = shellMods(run.shells);
    if (world) lamp.distance = world.floor.lampReach * mods.lamp;
    $('shell-list').innerHTML = run.shells.length
      ? [...run.shells].sort((a, b) => a.seg - b.seg).map((s) => { const d = SHELLS[s.type]; return `<li><i style="background: ${d.colour}"></i><b>${d.name}</b>, on segment ${s.seg}. ${d.worn} Shed with its segment, ${d.shed}</li>`; }).join('')
      : '<li>None yet. They lie glowing about each band; swim your head over one to take it.</li>';
  }
  // ---- the rift's toll. What it would take from the fish as it is; nothing if the fish cannot spare it
  // The mural's carvings won in this band (earned counts, lit at the stele or not: the kinder reading) lighten it. A fish too short for the full toll
  // pays the lighter one only where it would otherwise be turned back; where it would be let through for nothing it still is: a carving never costs.
  const carvings = () => (world?.react?.mural ? world.react.mural.signs.filter((sg) => sg.earned).length : 0);
  const tollOf = (segs, marks = carvings()) => { const full = riftToll(segs), cut = riftToll(segs, marks);
    if (segs - full >= LENGTH.toll.keep) return cut;
    return cut < full && segs - cut >= LENGTH.toll.keep && couldFeed() ? cut : 0; };
  const couldFeed = () => world.schools.some((sc) => sc.left > 0 && canWrap(bodyMetres() - 0.05, sc.least || sc.ball)); // is there still a swarm here this body could take
  // the gate lit while this band's keeper is beaten or bribed (at once for a band just entered, so a reload's gate is lit as it opens); the swarm's call kept for this band
  function gateStep(dt) { const G = world?.gate; if (!G) return; const on = !guard || guard.done;
    if (gateCall.world !== world) { gateCall.world = world; gateCall.called = false; G.light(on, 0, true); } else G.light(on, dt);
    if (!gateCall.called && riftChase.mouth.called && riftChase.mouth.gate === G && run.state === 'play') gateCall.called = true; }
  const riftOpen = () => (!guard || guard.done) && !sealHeld(); // the keeper dealt with, and (with the chase) the ancestors' gate has called
  const overRift = () => world.rift && run.floor < FLOORS.length - 1 && riftOpen() && world.rift.in(rig.pos.x, rig.pos.z) > 0 && rig.pos.y < world.rift.y + 6;
  const tollHere = () => (run.state === 'play' && overRift() ? tollOf(run.segs) : 0);
  // Going down the rift. owed: the toll, as tollOf gave it at the rift (its size and rule are as they were). As before: the tail is cut and the water
  // closes at once. With the chase (chase.js): the fish falls after the swarm first, and the tail is cut and the water closes at the bottom; the
  // toll is paid on arrival in both, as it always was (the 'descend' branch of step).
  function goDown(owed) {
    run.toll = owed; run.spared = owed ? Math.max(0, riftToll(run.segs) - owed) : 0;
    if (chaseOn() && world.rift) { startChase(); return; }
    if (tail.cut(owed, tail.markOf('toll'))) buildFish(run.segs - owed); // what the rift takes is left behind in the cloud, one piece; the count goes when the band does (payToll)
    run.state = 'descend'; run.stateT = 0; fade(true, `#${world.rift.murk.getHexString()}`); moment('descend'); know('down');
  }
  // What all the stragglers on the way down are worth together: CHASE.prize of the food that grows back the rift's full toll (riftToll, not lightened
  // by the mural: a carving still makes the toll lighter, it does not make the catch smaller), counted from the length the fish goes in with.
  // So a fish that eats every one grows back about what the rift will take; a good chase a little less; a lazy one a little.
  function chasePrize(segs = run.segs) { const n = Math.max(LENGTH.toll.least, riftToll(segs)); let f = 0; for (let i = 0; i < n && segs + i < MAX_SEGS; i++) f += growCost(segs + i, mods.food); return Math.max(CHASE.groups * CHASE.per * 0.5, Math.round(f * CHASE.prize)); }
  function startChase() {
    const R = world.rift; run.chase = { band: run.floor, segs0: run.segs, fish: 0, of: 0, food: chasePrize(), grew: 0, secs: 0, toll: run.toll, pitch: cam.pitch };
    run.state = 'chase'; run.stateT = 0; moment('descend'); know('down');
    riftChase.start({ x: rig.pos.x, y: rig.pos.y, z: rig.pos.z, tx: R.tx, tz: R.tz, from: run.floor, to: run.floor + 1, food: run.chase.food, murk: `#${R.murk.getHexString()}`, keep: [moteCloud, flash], clouds: world.riftClouds });
    cam.ease = { yaw: cam.yaw, pitch: Math.max(cam.pitch, CHASE.look), t: 1.6, rate: 2.2 };
    say('chase', 'Follow the swarm down. Swim through the stragglers to eat them.', 6, 'teach', { now: true });
  }
  // the bottom of the chase: the tail is cut as it was at the rift's floor before, and the water closes in the band below's colour
  function endChase() {
    const st = riftChase.stats(); Object.assign(run.chase, { fish: st.fish, of: st.of, secs: st.secs });
    if (tail.cut(run.toll, tail.markOf('toll'))) buildFish(run.segs - run.toll);
    run.state = 'descend'; run.stateT = 0; fade(true, FLOORS[Math.min(run.floor + 1, FLOORS.length - 1)].water, 0.5);
  }
  function payToll(n, spared = 0) { if (n > 0) ana.lost(n, 'toll'); // the tail goes; the shells that rode on it move up the body to the rearmost places left. spared: what the mural took off it
    if (n <= 0) return;
    const riding = run.shells.filter((sh) => sh.seg > run.segs - n).sort((a, b) => b.seg - a.seg);
    run.segs -= n; debtSpend(run.debt, n); run.shells = run.shells.filter((sh) => sh.seg <= run.segs); // (the toll is a price: not owed back)
    let lost = 0;
    for (const sh of riding) { let seg = 0; for (let k = SLOT_EVERY; k <= run.segs; k += SLOT_EVERY) if (!run.shells.some((x) => x.seg === k)) seg = k; if (seg) run.shells.push({ type: sh.type, seg }); else lost++; }
    shellsChanged(); buildFish(run.segs);
    const segsN = `${n} ${n === 1 ? 'segment' : 'segments'}`, mild = spared ? ` The mural spared you ${spared}.` : '';
    tell(lost ? `The rift took ${segsN} and ${lost === 1 ? '1 shell' : `${lost} shells`}: no room was left for ${lost === 1 ? 'it' : 'them'}.${mild}` : `The rift took ${segsN}.${mild}`, 5, { kind: lost ? 'warn' : 'note', title: 'The toll' });
  }
  function trimShells() { // shells whose segment is no longer there
    const gone = run.shells.filter((s) => s.seg > run.segs);
    if (gone.length) { run.shells = run.shells.filter((s) => s.seg <= run.segs); shellsChanged(); saveSoon(); }
    return gone;
  }
  function giveShell(type) { // onto the rearmost free place: every third segment can carry one
    let seg = 0;
    for (let s = SLOT_EVERY; s <= run.segs; s += SLOT_EVERY) if (!run.shells.some((x) => x.seg === s)) seg = s;
    if (!seg) return false;
    run.shells.push({ type, seg }); shellsChanged(); buildFish(run.segs); remember(); ana.shell(type); saveSoon();
    return true;
  }
  function throwShell(piece, type) {
    if (!piece.model) piece.mesh.add(kit.mesh(type, 0.55)); // (a tail shed whole carries its shell where it rode: tail.js)
    if (type === 'ring') { piece.life = piece.full = 14; piece.pull = 44; }
    else if (type === 'cap') { piece.life = piece.full = 21; piece.tough = true; }
    else if (type === 'fan') { run.stamina = 1; run.winded = false; rig.boost = 3; }
    else if (type === 'horn') { foes.stun(piece.pos, 6, 2.5); run.kick = 0.6; }
    else if (type === 'lamp') { foes.stun(piece.pos, 12, 3.5, 'angler'); pulse('grow'); }
    else if (type === 'coil') piece.push = new THREE.Vector3(piece.pos.x - rig.pos.x, 0, piece.pos.z - rig.pos.z).setLength(2.2);
  }
  // ================================================================ THE DESCENT (5 Dec; the brief of 4 Dec, §1 and §4, and its addendum on death)
  // The game is one descent from the first band to the last, with a checkpoint on every band: the band's nest. Nothing here ends a dive any more but the
  // ending. In order, what a death does (`die`, then `respawn`): the coat drops as a small heap of discs where the fish died (a heap still lying from a
  // death before is gone); the screen goes calmly to the band's water; the fish comes back at this band's nest, at the starting length, with the
  // shells of the snapshot (what it arrived on this band with), those whose slots a short body has settled on at once and the rest waiting in the nest's
  // dishes, each flying to the body as its slot comes into being; the band's hunters are sent home and those killed come back (out of sight of the
  // nest), every swarm eaten comes back whole; a keeper's fight in hand starts again, the keeper whole and at home; a keeper beaten or bribed stays so.
  //   SNAP_AFTER_TOLL  the snapshot is what the fish ARRIVES with, after the rift's toll (George was told this reading, 4 Dec: else dying on arrival
  //                    would undo the toll). false: what it went down with, before the toll. Only going down a rift writes it.
  //   DEATH            seconds: the water closes in (`fade`), is held (`hold`) while the band is put right, and opens on the nest (`open`)
  //   RESPAWN          everything a band spends comes back on its own, except its keeper, one thing at a time, each a while after it was spent and
  //                    only out of the fish's sight (`sight` m from the head), never while a keeper's fight is hot: swarms `swarm` seconds (each its
  //                    own time between the two), hunters `hunter` (at their own home; the same one comes back, so never more than the band laid),
  //                    the band's own discs lying in its ruins `discs`, a cleaning station's use `station`, a sale of the crabs' `crabs`. On a death
  //                    every swarm comes back at once, and every hunter whose home is more than `nestClear` m from the nest (the rest on their time).
  //                    One-time finds never come back: the shells laid in a band, the caches' prizes, the colossus's shell, the mural's carvings, jars.
  const SNAP_AFTER_TOLL = true;
  const DEATH = { fade: 0.9, hold: 0.5, open: 1.1, safe: 2.5, back: 4 }; // back: metres from the nest's middle the fish comes back at, toward the start
  const RESPAWN = { tick: 1, sight: 45, swarm: [180, 300], hunter: [360, 480], discs: 600, station: 480, crabs: 600, nestClear: 25 };
  const DESCENT_SAVE = { every: 60, soon: 0.5, hurt: 2 }; // seconds: a save every minute of play, one half a second after a shell is won or lost, and at most every 2 s while length is being lost
  const saver = createSave();
  // Saving is on for every player. Under automation it is off (no older check's page writes or reads a save) unless the page asks: ?save=1 or window.__save
  const saveOn = navigator.webdriver !== true || /[?&]save=1\b/.test(location.search) || window.__save === true;
  const descent = { id: null, snap: { band: 0, shells: [] }, waiting: [], heap: null, keepers: {}, finds: {}, time: 0, deaths: 0, longest: START_SEGS, testing: false, quiet: false,
    bandT: 0, respawnT: 0, due: Infinity, every: DESCENT_SAVE.every, hurtT: 0, heapN: 0, respawned: {}, saved: 0, over: false, lastSave: null, how: 'new' };
  const descentId = () => `d-${new Date().toISOString()}`;
  const caughtAll = () => (descent.caughtBase || 0) + run.caught; // small fish caught in this descent, across lives and visits (the save's `caught`, since version 2)
  const shellsNow = () => [...run.shells].sort((a, b) => a.seg - b.seg).map((x) => ({ type: x.type, seg: x.seg }));
  // which world the descent is played in: the frozen file, with its revision (`@e<hand edits>-<hash of where things stand>`: a hand edit, or the file
  // swapped for another, changes it), or one drawn from the seed. A save from another world, or from another revision of this one, is continued with
  // what is bound to a place put right (`descentArrive`)
  // (load1) the revision is counted by the bake (tools/bake_world.mjs revOf, from the whole plan it writes, as this counted it from world/frozen.js
  // before) and written into world/edits.js as `rev`, so a save made before the edits file names the very same world
  const frozenRev = () => EDITS.rev || `e${EDITS.bands.reduce((n, b) => n + (b.edits || []).length, 0)}-unbaked`;
  const worldId = () => (worldMode() === 'frozen' ? `frozen:${EDITS.name ?? 130}@${frozenRev()}` : `gen:${run.seed}`);
  const worldBase = (id) => String(id || '').split('@')[0]; // the world without its revision: 'frozen:130', 'gen:4242'
  function descentBegin(from) { // a new descent, or the one being continued: what is kept between lives
    nestWaitClear();
    Object.assign(descent, { id: from?.id || descentId(), snap: { band: from?.snap?.band ?? 0, shells: from?.snap?.shells ? from.snap.shells.map((x) => ({ ...x })) : [] }, waiting: [], heap: null,
      keepers: { ...(from?.keepers || {}) }, finds: from && from.world && worldBase(from.world) !== worldBase(worldId()) ? {} : JSON.parse(JSON.stringify(from?.finds || {})), /* (another world: its one-time finds were other things in other places) */ time: from?.time || 0, deaths: from?.deaths || 0, longest: Math.max(START_SEGS, from?.longest || 0), caughtBase: from?.caught || 0, /* (the catch of the visits before this one: run.caught is this visit's) */
      testing: false, quiet: false, bandT: 0, respawnT: 0, due: Infinity, every: DESCENT_SAVE.every, hurtT: 0, heapN: 0, respawned: {}, over: false, how: from ? 'continue' : 'new', moved: null, heapGiven: 0, heapMoved: null });
  }
  const okShell = (x, segs) => x && SHELLS[x.type] && Number.isFinite(x.seg) && x.seg > 0 && x.seg % SLOT_EVERY === 0 && x.seg <= MAX_SEGS;
  function descentBuild(from) { // the live build as last saved, laid on the fish before its band is entered
    const F = from.fish || {};
    run.segs = clamp(Number.isFinite(F.segs) ? F.segs : START_SEGS, MIN_SEGS, MAX_SEGS); run.longest = Math.max(run.segs, F.longest || 0); run.debt = createDebt(run.segs);
    const seen = new Set(); run.shells = (F.shells || []).filter((x) => okShell(x) && x.seg <= run.segs && !seen.has(x.seg) && seen.add(x.seg)).map((x) => ({ type: x.type, seg: x.seg }));
    for (const k of F.discs || []) discs.give(1, k);
    descent.waiting = (from.waiting || []).filter((x) => okShell(x) && !run.shells.some((y) => y.seg === x.seg)).map((x) => ({ type: x.type, seg: x.seg }));
    shellsChanged();
  }
  function descentArrive(from) { // at the band's nest, as after a reload: the fight undone, the heap where it was left
    placeAtNest();
    // a save from another world (generated against frozen, another seed, another frozen file's name: `moved` 'other'): the descent is kept (band,
    // snapshot, build, keepers, time) and what is bound to a place is not: the heap's discs are given back to the fish, the one-time finds forgotten
    // (descentBegin); the waiting shells wait at this nest. From another revision of the same frozen world (a hand edit: 'edited') places may have
    // moved: the heap stays where it was unless that is now in something solid, in the rift or off the bed, and then lies on the nearest free bed
    const now = worldId(); descent.moved = !from.world || from.world === now ? null : worldBase(from.world) === worldBase(now) ? 'edited' : 'other';
    let h = from.heap && from.heap.band === run.floor && from.heap.kinds?.length ? { ...from.heap, kinds: [...from.heap.kinds] } : null;
    if (h && descent.moved === 'other') { for (const k of h.kinds) discs.give(1, k); descent.heapGiven = h.kinds.length; h = null; }
    else if (h && descent.moved === 'edited') { const p = heapFree(h.x, h.z); descent.heapMoved = +Math.hypot(wrapD(p.x - h.x), wrapD(p.z - h.z)).toFixed(2); h.x = p.x; h.z = p.z; h.y = world.height(p.x, p.z); }
    if (h) { discs.heap(h.x, h.z, h.kinds); descent.heap = h; descent.heapN = h.kinds.length; }
    nestWaitMake();
    if (descent.moved) saveSoon(); // (kept as it now is, with this world's id)
  }
  // where a heap may lie: on the band's bed (its square round the start), out of the rift, in nothing solid; else the nearest such place, rings of
  // half a metre outward (12 directions a ring), up to 30 m
  function heapFree(x0, z0) {
    const sp = world.spawn, wx = sp.x + wrapD(x0 - sp.x), wz = sp.z + wrapD(z0 - sp.z), R = world.rift, P = { x: 0, y: 0, z: 0 };
    const free = (x, z) => { const y = world.height(x, z); if (!Number.isFinite(y)) return false; if (R && run.floor < FLOORS.length - 1 && R.in(x, z) > -1.5) return false;
      if (world.hall && Math.hypot(wrapD(x - world.hall.x), wrapD(z - world.hall.z)) < world.hall.R + 1) return false; P.x = x; P.y = y + 0.3; P.z = z; return !world.inStone(P, 0.6); };
    if (free(wx, wz)) return { x: wx, z: wz };
    for (let r = 0.5; r <= 30; r += 0.5) for (let k = 0; k < 12; k++) { const a = (k / 12) * Math.PI * 2 + r, x = wx + Math.sin(a) * r, z = wz + Math.cos(a) * r; if (free(x, z)) return { x, z }; }
    return { x: wx, z: wz };
  }
  // ---- the band's nest: where it is, laid on level ground, and the fish put there
  const NEST_WORDS = { nest: 'The nest: after a death, you come back here.', died: 'Your discs lie where you died. Your shells wait at the nest.' };
  let nestMade = null; // this band's nest: { x, y, z, yaw, places: [{ x, y, z }] } in the band's own metres
  // (descent2) the beat on the nest after coming down a rift: for `T` seconds the point the camera looks at is drawn `pull` of the way from the fish
  // to the nest (a little over its middle), easing back to the fish over the last `out` seconds; any look input ends it
  const NEST_LOOK = { T: 4.2, pull: 0.5, out: 1.4, over: 0.4 }, arriveLook = { t: 0 };
  function nestEnter(index, fromAbove) {
    nestWaitClear(); descent.bandT = 0; descent.respawnT = RESPAWN.tick; descent.discGone = new Map();
    if (descent.heap && descent.heap.band !== index) { ana.heap(descent.heapN, true); descent.heap = null; descent.heapN = 0; } // (the heap stays in its band: left behind, it is gone)
    nestMade = null;
    if (world.hall || index > 0) {
      const bn = world.bandNest;
      if (bn) { // clear of the octopus's garden, the hunters' homes and the basin, which main.js knows and the world does not
        const gp = (() => { try { return layGarden(world, run.wseed, run.floor, shellSpots(world, { seed: run.wseed, floor: run.floor, count: world.hall ? 2 : 3 })); } catch { return null; } })();
        const homes = [...foes.biters, ...foes.anglers, ...foes.leeches].filter((h) => h.home).map((h) => h.home);
        const avoid = (x, z) => (gp && Math.hypot(wrapD(x - gp.x), wrapD(z - gp.z)) < (gp.extent || 8) + 5) || homes.some((h) => Math.hypot(wrapD(x - h.x), wrapD(z - h.z)) < 16) || (basin?.plan && Math.hypot(wrapD(x - basin.plan.x), wrapD(z - basin.plan.z)) < 30);
        const at = bn.at(avoid); world.level?.(at.x, at.z, 3.4); const built = bn.lay(at);
        nestMade = { x: at.x, z: at.z, y: world.height(at.x, at.z), yaw: at.yaw, places: built.places.map((p) => ({ x: at.x + p.x, y: p.y, z: at.z + p.z })) };
      }
    }
    if (!nestMade) { const sp = world.spawn, yaw = NEST.yaw, fw = [Math.sin(yaw), Math.cos(yaw)], rt = [Math.cos(yaw), -Math.sin(yaw)]; // the first band's: its start (the record nest stands round it)
      const places = Array.from({ length: 8 }, (_, i) => { const x = sp.x + fw[0] * 2.6 + rt[0] * (i - 3.5) * 0.8, z = sp.z + fw[1] * 2.6 + rt[1] * (i - 3.5) * 0.8; return { x, z, y: world.height(x, z) + 0.45 }; });
      nestMade = { x: sp.x, z: sp.z, y: world.height(sp.x, sp.z), yaw, places, start: true }; }
    world.nest = { x: nestMade.x, y: nestMade.y, z: nestMade.z, yaw: nestMade.yaw };
    if (fromAbove && !nestMade.start) { rig.reset(rig.pos.clone(), Math.atan2(wrapD(nestMade.x - rig.pos.x), wrapD(nestMade.z - rig.pos.z)), -0.5); focus.copy(rig.joints[0]); cam.ease = { yaw: rig.yaw + Math.PI, pitch: cam.pitch, t: 1 }; // coming down, it faces its nest, and the view comes round behind it
      arriveLook.t = NEST_LOOK.T; } // (descent2) ...and holds on the nest for a beat: the view rests between the fish and the nest, so the nest is in the middle of the picture, clear of the band's title above it and the message card below
    else arriveLook.t = 0;
    // a keeper beaten or bribed in this descent stays so: put down again, quietly (nothing paid twice)
    const kept = descent.keepers[index];
    if (kept && guard && !guard.done) { descent.quiet = true; try { if (kept === 'bribed' && guard.bribe) guard.bribe(); else guard.debug?.fall?.(); } catch { /* left standing */ } finally { descent.quiet = false; } }
    // one-time finds taken before (a reload): the band's own shells, a named spot's, the caches opened
    const f = descent.finds[index];
    if (f) { const own = world.hall ? 2 : 3;
      for (const i of f.shells || []) { const it = field?.items[i]; if (it && i < own && !it.taken) field.take(it); }
      for (const sp of f.spots || []) { const it = field?.items.find((x) => x.spot === sp && !x.taken); if (it) field.take(it); }
      for (const i of f.caches || []) { const pz = world.react?.puzzles?.[i]; if (pz && !pz.done) { pz.done = true; pz.kept = true; pz.k = 1; if (pz.cache) pz.cache.open = 1; } } }
    if (index === 1 && fromAbove) say('nest', NEST_WORDS.nest, 9);
  }
  function placeAtNest() { // the fish at the nest, a little toward the start, facing out; the camera behind it
    const n = nestMade || { x: world.spawn.x, z: world.spawn.z, yaw: NEST.yaw, start: true };
    let x = n.x, z = n.z, yaw = n.yaw;
    if (!n.start) { x = n.x + Math.sin(n.yaw) * DEATH.back; z = n.z + Math.cos(n.yaw) * DEATH.back; }
    const y = Math.min(world.height(x, z) + START_LIFT, world.ceiling - 1);
    rig.reset(new THREE.Vector3(x, y, z), yaw, 0); focus.copy(rig.joints[0]); rig.speed = SPEED.idle;
    cam.ease = feel.mode === 'look' ? { yaw: yaw + Math.PI, pitch: cam.pitch, t: 1 } : null;
  }
  // ---- the snapshot's shells waiting in the nest, and flying to the body as each slot comes into being
  const waitMeshes = []; // { type, seg, m, at: { x, y, z }, fly: null | { t, T, x0, y0, z0 } }
  const flyTo = new THREE.Vector3();
  function nestWaitClear() { for (const w of waitMeshes) scene.remove(w.m); waitMeshes.length = 0; }
  function nestWaitMake() {
    nestWaitClear(); if (!nestMade) return;
    descent.waiting.sort((a, b) => a.seg - b.seg).forEach((w, i) => { const pl = nestMade.places[(w.seg / SLOT_EVERY - 1) % nestMade.places.length] || nestMade.places[i % nestMade.places.length];
      const m = kit.mesh(w.type, 0.95); scene.add(m); waitMeshes.push({ type: w.type, seg: w.seg, m, at: { x: pl.x, y: pl.y, z: pl.z }, fly: null, ph: i * 1.7 }); });
  }
  function nestStep(dt) {
    if (!waitMeshes.length) return;
    const fx = rig.pos.x, fz = rig.pos.z, t = world.time.value;
    for (let i = waitMeshes.length - 1; i >= 0; i--) { const w = waitMeshes[i];
      if (!w.fly) { // in its dish, turning; once its slot is there (and free), it goes
        w.m.position.set(fx + wrapD(w.at.x - fx), w.at.y + 0.05 * Math.sin(t * 1.3 + w.ph), fz + wrapD(w.at.z - fz)); w.m.rotation.y += dt * 0.5;
        if (run.state === 'play' && run.segs >= w.seg && !run.shells.some((x) => x.seg === w.seg) && !waitMeshes.some((o) => o !== w && o.fly && o.seg === w.seg)) {
          const far = Math.hypot(wrapD(rig.pos.x - w.m.position.x), wrapD(rig.pos.z - w.m.position.z)); w.fly = { t: 0, T: clamp(0.9 + far * 0.012, 0.9, 2.6), x0: w.m.position.x, y0: w.m.position.y, z0: w.m.position.z };
          music.chime?.(2, 0.45); }
        continue; }
      const F = w.fly; F.t += dt; const k = clamp(F.t / F.T, 0, 1), e = k * k * (3 - 2 * k);
      gardenHooks.shellAt(w.seg, flyTo); const tx = F.x0 + wrapD(flyTo.x - F.x0), tz = F.z0 + wrapD(flyTo.z - F.z0);
      w.m.position.set(F.x0 + (tx - F.x0) * e, F.y0 + (flyTo.y - F.y0) * e + Math.sin(Math.PI * k) * 2.2, F.z0 + (tz - F.z0) * e); w.m.rotation.y += dt * 6; w.m.scale.setScalar(lerp(1, 0.6, e));
      if (k >= 1) { scene.remove(w.m); waitMeshes.splice(i, 1); descent.waiting = descent.waiting.filter((x) => !(x.seg === w.seg && x.type === w.type));
        if (run.segs >= w.seg && !run.shells.some((x) => x.seg === w.seg)) { run.shells.push({ type: w.type, seg: w.seg }); shellsChanged(); buildFish(run.segs); remember(); }
        else descent.waiting.push({ type: w.type, seg: w.seg }); // (lost its slot on the way: a bite; it waits again)
        if (!waitMeshes.some((o) => o.seg === w.seg)) nestWaitMake();
        moment('grow', 0.5); pulse('grow'); music.chime?.(4, 0.6); buzz(0.1, 0.3, 80); if (tc.on && dev !== 'pad') tc.buzz('shell'); saveSoon(); }
    }
  }
  // ---- death
  const heapAt = (x, z) => { const R = world.rift; if (!R || run.floor >= FLOORS.length - 1 || R.in(x, z) < -1.5) return { x, z }; // out of the rift, onto the bank it is nearest
    for (let d = 0.5; d < 40; d += 0.5) for (const sg of [-1, 1]) { const px = x + R.nx * sg * d, pz = z + R.nz * sg * d; if (R.in(px, pz) < -1.5) return { x: px, z: pz }; } return { x, z }; };
  function die(cause = null) {
    if (run.state === 'dead' || run.state === 'won') return;
    letGo('end');
    const kinds = discs.drop(), at = heapAt(rig.pos.x, rig.pos.z);
    if (descent.heap && descent.heapN > 0) ana.heap(discs.heapLeft, true); // the heap from the death before, not taken back: gone
    discs.clearHeap(); descent.heap = null; descent.heapN = 0;
    if (kinds.length) { discs.heap(at.x, at.z, kinds); descent.heap = { band: run.floor, x: at.x, y: world.height(at.x, at.z), z: at.z, kinds }; descent.heapN = kinds.length; }
    ana.life({ b: run.floor, by: cause, len: run.segs, shells: shellsNow().map((x) => x.type), discs: kinds.length });
    descent.deaths++;
    run.state = 'dead'; run.stateT = 0; run.haul = null; run.keeperBack = false;
    moment('dead');
    fade(true, world.floor.water, DEATH.fade);
    saveNow('death'); // (as it will come back: a page closed now opens at the nest, short, the heap lying)
  }
  // back at the nest: short, the snapshot's shells (settled where a slot is, the rest waiting in the nest), the band put right but its beaten keeper
  function respawn() {
    if (run.state !== 'dead') return;
    Object.assign(run, { segs: START_SEGS, food: 0, charge: 0, chain: 0, chainT: 0, harmony: 0, drive: 0, stamina: 1, winded: false, hunted: 0, rest: 9, dashCool: 0, kick: 0, freeze: 0, snapT: 0, noRoom: -9, debt: createDebt(START_SEGS), haul: null, favour: false });
    favourMark.set(false); motes.length = 0; tail.dive();
    const snap = descent.snap.band === run.floor ? descent.snap.shells : [];
    run.shells = snap.filter((x) => x.seg <= START_SEGS).map((x) => ({ ...x })); descent.waiting = snap.filter((x) => x.seg > START_SEGS).map((x) => ({ ...x }));
    shellsChanged(); buildFish(run.segs);
    respawnKeeper();
    // the band's hunters sent home and calmed; those killed back at once where their home is out of the nest's sight; every swarm whole
    const n = nestMade || world.spawn, farNest = (h) => Math.hypot(wrapD(h.x - n.x), wrapD(h.z - n.z)) > RESPAWN.nestClear;
    let hb = 0, sw = 0;
    for (const h of hunters()) { if (!h.alive && !farNest(h.home)) continue; if (foes.revive(h, true)) hb++; h.goneAt = null; }
    for (const sc of world.schools) if (sc.n > 0 && !sc.bloom && sc.kind !== 'half' && (sc.left < sc.n || (sc.twin && sc.split))) { if (world.restock(sc)) sw++; sc.goneAt = null; }
    if (hb) ana.respawn('death-hunter', hb); if (sw) ana.respawn('death-swarm', sw);
    placeAtNest(); nestWaitMake();
    run.state = 'play'; run.stateT = 0; run.safe = DEATH.safe;
    fade(false, world.floor.water, DEATH.open);
    say('nest', NEST_WORDS.nest, 9); say('died', NEST_WORDS.died, 10);
    saveNow('death');
  }
  // the keeper's fight in hand starts again: the keeper whole and at home (one beaten or bribed stays so). (perf2) Made as soon as the water has closed,
  // a frame of its own before the fish is put back (`step`, the 'dead' branch), so the frame of the return is not also the frame he is made in
  function respawnKeeper() {
    if (run.keeperBack) return; run.keeperBack = true;
    if (guard && !guard.done) { guard.dispose(); guard = run.floor === 0 ? bandMason(0) : createGuard(scene, world, { seed: run.wseed, floor: run.floor, seal: devSee.seal, cover: basin, hold: sealHeld }, guardGame); }
    if (sum && !end.kind) { sum.dispose(); sum = createSum(scene, world, { seed: run.wseed }, sumGame); }
  }
  const hunters = () => [...foes.biters, ...foes.anglers, ...foes.leeches, ...(foes.mines || [])].filter((h) => !h.brought && h.home);
  // ---- what a band spends comes back (RESPAWN): a check a second, one thing at a time where it is due
  const hashK = (i) => (((Math.sin(i * 12.9898 + 78.233) * 43758.5453) % 1) + 1) % 1;
  function respawnStep(dt, force = false) {
    if (!world || (run.state !== 'play' && !force)) return 0;
    descent.bandT += dt; descent.respawnT -= dt; if (descent.respawnT > 0 && !force) return 0; descent.respawnT = RESPAWN.tick;
    if ((guard && !guard.done && guard.state.danger > 0.05) || (sum && sum.state.danger > 0)) return 0; // never while a keeper's fight is hot
    const T = descent.bandT, far = (x, z) => Math.hypot(wrapD(x - rig.pos.x), wrapD(z - rig.pos.z)) > RESPAWN.sight, got = (k, m = 1) => { descent.respawned[k] = (descent.respawned[k] || 0) + m; ana.respawn(k, m); };
    let n = 0;
    world.schools.forEach((sc, i) => { if (!(sc.n > 0) || sc.bloom || sc.kind === 'half') return; const gone = sc.left <= 0 && (!sc.twin || sc.twin.left <= 0);
      if (!gone) { sc.goneAt = null; return; } if (sc.goneAt == null) { sc.goneAt = T; return; }
      if (T - sc.goneAt >= lerp(RESPAWN.swarm[0], RESPAWN.swarm[1], hashK(i)) && far(sc.hx, sc.hz)) { if (world.restock(sc)) { got('swarm'); n++; } sc.goneAt = null; } });
    hunters().forEach((h, i) => { if (h.alive) { h.goneAt = null; return; } if (h.goneAt == null) { h.goneAt = T; return; }
      if (T - h.goneAt >= lerp(RESPAWN.hunter[0], RESPAWN.hunter[1], hashK(i + 50)) && far(h.home.x, h.home.z)) { if (foes.revive(h)) { got('hunter'); n++; } h.goneAt = null; } });
    { const G = (descent.discGone ??= new Map()); for (let i = 0; i < discs.placedCount(); i++) { if (discs.isGone(i)) { if (!G.has(i)) G.set(i, T); } else G.delete(i); } // (when each of the band's own discs was taken, on the band's clock)
      const d = discs.respawn((i) => G.has(i) && T - G.get(i) >= RESPAWN.discs, far); if (d) { got('discs', d); n += d; for (const i of [...G.keys()]) if (!discs.isGone(i)) G.delete(i); } }
    for (const st of world.react?.stations || []) { if (st.uses >= CLEAN.uses) { st.backAt = null; continue; } st.backAt ??= T; if (T - st.backAt >= RESPAWN.station) { st.uses++; st.backAt = null; got('station'); n++; } }
    if (sand?.state?.market) { const m = sand.state.market; if (m.trades <= 0) sand.backAt = null; else { sand.backAt ??= T; if (T - sand.backAt >= RESPAWN.crabs && sand.back?.()) { sand.backAt = null; got('crabs'); n++; } } }
    return n;
  }
  // ---- one-time finds taken (kept in the save, so a reload does not lay them again)
  function findTaken(kind, v) { const f = (descent.finds[run.floor] ??= { shells: [], spots: [], caches: [] }); if (!f[kind].includes(v)) { f[kind].push(v); saveSoon(); } }
  function findShell(it) { const i = field.items.indexOf(it), own = world.hall ? 2 : 3; if (it.spot) findTaken('spots', it.spot); else if (i >= 0 && i < own) findTaken('shells', i); }
  // ---- the save (save.js): when, and what. Never while the Workbench has been used for a jump or a gift (`testing`): the real save stays as it was
  function descentState() {
    const coatKinds = discs.debug.coat.map((d) => d.kind), heapKinds = discs.debug.loose.filter((l) => l.heap && l.mode !== 'pull').map((l) => l.kind);
    return { id: descent.id, world: worldId(), seed: run.seed, band: run.floor, snap: { band: descent.snap.band, shells: descent.snap.shells.map((x) => ({ ...x })) },
      ...(run.state === 'dead' ? (() => { const sn = descent.snap.band === run.floor ? descent.snap.shells : []; // (dead, it is saved as it will come back: the nest's build)
        return { fish: { segs: START_SEGS, longest: run.longest, shells: sn.filter((x) => x.seg <= START_SEGS).map((x) => ({ ...x })), discs: [] }, waiting: sn.filter((x) => x.seg > START_SEGS).map((x) => ({ ...x })) }; })()
        : { fish: { segs: run.segs, longest: run.longest, shells: shellsNow(), discs: coatKinds }, waiting: [...descent.waiting.map((x) => ({ ...x }))] }),
      heap: descent.heap && heapKinds.length ? { band: descent.heap.band, x: descent.heap.x, y: descent.heap.y, z: descent.heap.z, kinds: heapKinds } : null,
      keepers: { ...descent.keepers }, finds: JSON.parse(JSON.stringify(descent.finds)), time: Math.round(descent.time), deaths: descent.deaths, longest: descent.longest, caught: caughtAll() };
  }
  function saveNow(why = 'tick') {
    descent.due = Infinity; descent.every = DESCENT_SAVE.every;
    if (!saveOn || descent.testing || descent.over || !world) return false;
    if (!['play', 'arrive', 'refused', 'dead'].includes(run.state)) return false;
    const st = descentState(); descent.lastSave = { why, at: performance.now() };
    if (saver.save(st)) { descent.saved++; return true; } return false;
  }
  const saveSoon = (t = DESCENT_SAVE.soon) => { descent.due = Math.min(descent.due, t); };
  function descentStep(dt) { // every step: the descent's clock, the save's timers, the heap taken back, a keeper beaten or bribed
    if (run.state === 'play') { descent.time += dt; descent.longest = Math.max(descent.longest, run.segs); descent.every -= dt; descent.due -= dt; descent.hurtT -= dt; if (descent.due <= 0 || descent.every <= 0) saveNow(descent.due <= 0 ? 'soon' : 'tick'); }
    if (descent.heap) { const left = discs.heapLeft; if (left < descent.heapN) { ana.heap(descent.heapN - left); descent.heapN = left; saveSoon(2); } if (left <= 0) { descent.heap = null; descent.heapN = 0; } }
    if (guard && guard.done && !descent.keepers[run.floor] && !descent.quiet) { descent.keepers[run.floor] = guard.bribed ? 'bribed' : 'beaten'; saveSoon(); }
    nestStep(dt);
  }
  // a new descent: the save forgotten, a fresh one begun (the title page's New descent, the pause menu's, the ending's)
  function newDescent() { saver.clear(); startRun(); }
  // (perf2) The same, as a player asks for it (the ending's card: its key, its button, a click or the controller; the pause menu's New descent): the
  // water closes over the picture (RESTART.fade, as a death's does, shorter), the descent is made behind it a few milliseconds a frame (startRunSteps, the
  // very same steps newDescent drains at once: steps.js), nothing of the dive stepped or drawn meanwhile, and the water opens on the 1st band. No word,
  // nothing that reads as loading: a slower machine only holds the water a little longer. It took one frame of 0.5 to 1.6 s here (tools/restart_check.mjs)
  const RESTART = { slice: 45, fade: 0.3, open: 0.7 }; // slice: ms of the work at a time; fade, open: seconds of the water closing and opening
  // (the work is run in tasks of its own, one after another, not one a frame: nothing is drawn meanwhile, so there is no frame to wait for; between two
  // the page still answers, draws the water's fade and plays the band)
  let restart = null; const pump = new MessageChannel();
  pump.port1.onmessage = () => { if (restart) restartStep(); };
  function newDescentCalm() {
    if (restart) return false;
    saver.clear();
    fade(true, FLOORS[0].water, RESTART.fade); $('end').classList.remove('on');
    restart = { job: slices(startRunSteps(undefined, null, { calm: true })), t0: performance.now(), frames: 0 };
    pump.port2.postMessage(0);
    return true;
  }
  function restartStep() {
    const R = restart; R.frames++;
    if (!R.job.step(RESTART.slice)) { pump.port2.postMessage(0); return; }
    restart = null; const S = R.job.stats;
    lastRestart = { frames: R.frames, ms: Math.round(performance.now() - R.t0), spent: Math.round(S.spent), longest: +S.longest.toFixed(1), at: S.at, worstStep: Math.round(S.worstStep) };
    openAfter = 2; stir(); // (the water opens once the new band's first frames are drawn under it)
  }
  let lastRestart = null, openAfter = 0; // openAfter: frames drawn under the water before it opens (the first frame of a new band sends it all to the card)
  // (perf2) every material the dive has, compiled: what is out of sight too (a far jelly, the rings' halo copies), which a draw would leave to the frame it
  // first comes into view (title.js warmDive draws what is in view; the release frame compiled the other 7). Programs are kept for the page (keep.js)
  function warmPrograms() { try { ringsStep(0); ringsBefore(); try { renderer.compile(scene, camera); } finally { ringsAfter(); } } catch { /* drawn as before */ } }
  // the Workbench's four for the descent (bench.js files them: Go to a place, The descent; Try an effect, The descent). None of them marks the visit as testing
  function descentBench() {
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-descent';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.append(b); return b; };
    mk('dev-nestgo', 'Go to this band’s nest', () => { placeAtNest(); run.safe = 1.5; return null; });
    mk('dev-die', 'Die here', () => { die('bench'); return null; });
    mk('dev-savenow', 'Save now', () => !saveOn ? 'Saving is off on this page (a check drives it).' : descent.testing ? `Not saved: this visit used the Workbench (${descent.testedBy}), so the real save is kept as it was.` : saveNow('bench') ? `Saved: band ${run.floor + 1}, ${run.segs} segments, ${run.shells.length} shells, ${discs.count} discs.` : 'Not saved (the store refused).');
    mk('dev-wipe', 'Wipe the save', () => { saver.clear(); return 'The save is wiped. The front page offers only a new descent now; this descent goes on, and is saved again at its next moment unless the Workbench was used.'; });
    $('dev-msg').before(row);
  }
  function markTesting(why) { if (descent.testing) return; descent.testing = true; descent.testedBy = why || 'workbench'; }
  // ---- the Sum, and the two ways the dive can end. Nothing here is said in words: the player rings the
  // head or fills the gap, and the world answers.
  // the keeper of a rift: when it falls the veil goes, and it leaves a shell the fish is not wearing
  const guardGame = {
    bite: (n, joint, from) => game.bite(n, joint, from, 'guard'),
    fed: (pos, food) => mote(pos, food), // a leg the Keeper has lost, eaten
    event(kind, pos) {
      if (descent.quiet) return; // (a keeper beaten in this descent, put down again as the band is entered: nothing paid twice)
      ana.keeper(guard?.kind, kind); // (analytics: the fight, and how it ends)
      if (kind === 'clang') moment('burst');
      else if (kind === 'windup') music.flourish(guard?.kind, 'fill'); // the wind-up of its biggest blow: its instrument plays a fill (seldom: music.js sees to that)
      else if (kind === 'laststand') music.flourish(guard?.kind, 'solo');
      else if (kind === 'turned') say('keeper-shell', 'Ram a leg after it strikes and misses. Its shell turns rams.', 7);
      else if (kind === 'slam') { if (pos.distanceTo(rig.pos) < 16) { cam.shake = Math.max(cam.shake, 0.4); moment('burst'); } } // the great claw, or the Keeper itself, coming down on the bed
      else if (kind === 'numb') say('keeper-leg', 'Numb leg: ram it again, or wrap it, to take it off.', 7, 'teach', { while: lasts((S) => S.leg.includes(1)) });
      else if (kind === 'crack') { moment('ram'); pulse('grow'); cam.shake = Math.max(cam.shake, 0.25); }
      else if (kind === 'knock') { moment('burst'); pulse('grow'); cam.shake = Math.max(cam.shake, 0.5); say('keeper-knock', 'Ram a raised leg to knock it away. It stumbles.', 6, 'teach', { while: lasts((S) => S.stun > 0 || S.open) }); }
      else if (kind === 'stomp') { cam.shake = Math.max(cam.shake, 0.45); moment('burst'); say('keeper-stomp', 'Ram that leg: its spike is stuck in the bed.', 6, 'teach', { while: lasts((S) => S.stomp && S.stomp.stuck > 0) }); }
      else if (kind === 'held') say('keeper-held', 'You hold its leg. Swim away to drag it out.', 6, 'teach', { while: lasts((S) => S.held) });
      else if (kind === 'topple') { cam.shake = Math.max(cam.shake, 0.7); moment('kill'); }
      else if (kind === 'shed') { moment('burst'); say('keeper-shed', 'It let the leg go. Eat it: the leg is food.', 6); }
      else if (kind === 'ate') { pulse('grow'); }
      else if (kind === 'tear') { moment('kill'); pulse('grow'); run.freeze = Math.max(run.freeze, 0.1); cam.shake = Math.max(cam.shake, 0.5); }
      else if (kind === 'rage') { cam.shake = Math.max(cam.shake, 0.7); music.flourish(guard?.kind, 'solo'); if (guard?.kind === 'keeper') say('keeper-rage', 'Watch the sand: it is quicker now, and digs.', 6, 'warn'); else say('shearer-rage', 'Watch the silt: it is quicker now, and comes back down its line.', 6, 'warn'); }
      else if (kind === 'aimed') say('shearer-still', 'Hold still: its line slides off you. It feels moving water.', 7);
      else if (kind === 'sawturned') say('shearer-saw', 'Ram its side when it is spent or its saw is stuck.', 7);
      else if (kind === 'tooth') { moment('kill'); pulse('grow'); run.freeze = Math.max(run.freeze, 0.08); cam.shake = Math.max(cam.shake, 0.4); }
      else if (kind === 'snap') { cam.shake = Math.max(cam.shake, 0.6); moment('burst'); }
      else if (kind === 'down') {
        moment('kill'); pulse('grow'); run.kick = 1; feat('guard'); // (its shell and its feat; the mural's third carving is the offering now)
        if (pos) discs.burst(pos.x, (pos.y ?? world.height(pos.x, pos.z)) + 1.2, pos.z, DISCS.pay.keeper); // the keeper's hoard bursts out of it
        const spare = run.pool.filter((t) => !run.shells.some((s) => s.type === t));
        if (field && spare.length) field.drop(pos.x, pos.z, spare[(run.seed + run.floor * 7) % spare.length], 1.1);
      }
    },
  };
  // the Keeper's basin (basin.js)
  const basinHooks = {}; // (its columns, and their 'smash', were taken out on 4 Dec: the analytics' fight field `cols` stays in the schema and reads 0)
  const sumGame = {
    take: (n) => game.bite(n, null, null, 'sum'),
    event(kind) {
      if (kind === 'wake') { moment('wake'); goalEl.style.display = 'none'; end.quake = 0.6; }
      else if (kind === 'loop') moment('loop');
      else if (kind === 'missed') moment('burst');
      else if (kind === 'fill') { moment('grow'); pulse('grow'); }
      else if (kind === 'closed') closeCircle();
    },
  };
  function openCircle() { // its head ringed: the body lets go, and the way up is open
    run.state = 'opening'; run.stateT = 0; end.kind = 'open'; end.turn = rig.yaw;
    sum.ringed(); moment('open'); pulse('grow');
  }
  function closeCircle() { // its gap filled: head meets tail, the palace lights, and the fish stays
    run.state = 'closing'; run.stateT = 0; end.kind = 'close';
    moment('close');
    cam.ease = { yaw: cam.yaw, pitch: 1.12, t: 9, rate: 0.6 };
  }
  const fadeEl = $('fade');
  // the screen goes to one colour and comes back from it; it goes as it came, in the colour it came in
  function fade(on, colour = '', seconds = 0) { if (on) fadeEl.style.background = colour; fadeEl.style.transitionDuration = seconds ? `${seconds}s` : ''; fadeEl.classList.toggle('on', on); }
  function riseInto(index) { // up out of the rift it once went down
    sum?.dispose(); sum = null; field?.dispose(); field = null; guard?.dispose(); guard = null; basin?.dispose(); basin = null;
    world.dispose(); spineFx.clear(); foes.dispose(); bloom?.dispose(); bloom = null;
    kelp?.dispose(); kelp = null;
    run.floor = index;
    run.wseed = worldSeed(index); world = createWorld(scene, { ...worldOpts(index), floor: index, calm });
    foes = createFoes(scene, foesWorld(world), { seed: run.wseed }, game);
    sandBand();
    arena = world;
    applyLook(world.floor);
    const g = world.goal;
    rig.reset(new THREE.Vector3(g.x, world.height(g.x, g.z) + 1.4, g.z), rig.yaw, 0.6);
    focus.copy(rig.joints[0]);
    $('zone').textContent = world.floor.name; $('zone-depth').textContent = `${world.floor.depth} m down`;
    goalEl.style.display = 'none';
    music.setScene(index, FLOORS.length);
  }
  function surface() { // under an empty sky
    world.dispose(); spineFx.clear(); foes.dispose(); bloom?.dispose(); bloom = null; field?.dispose(); field = null; guard?.dispose(); guard = null; basin?.dispose(); basin = null;
    kelp?.dispose(); kelp = null;
    const at = { x: rig.pos.x, z: rig.pos.z };
    world = createSurface(scene, at, { x: at.x - Math.sin(cam.yaw) * 10, z: at.z - Math.cos(cam.yaw) * 10 }); // the raft lies beyond the fish, in view
    foes = NO_FOES; arena = world; run.floor = 0;
    applyLook(world.floor);
    rig.reset(new THREE.Vector3(at.x, -7, at.z), rig.yaw, 0.55);
    focus.copy(rig.joints[0]);
    run.state = 'surface'; run.stateT = 0; end.quake = 0; cam.shake = 0;
    $('zone').textContent = ''; $('zone-depth').textContent = '';
    cam.ease = { yaw: cam.yaw, pitch: 0.2, t: 9, rate: 0.7 };
    moment('win');
  }
  function finish() {
    run.state = 'won'; run.stateT = 0; ana.won(end.kind);
    descent.over = true; if (saveOn && !descent.testing) saver.clear(); // the descent is done: nothing to continue (the title page offers a new one)
    const T = descent.time, m = Math.floor(T / 60), sec = String(Math.floor(T % 60)).padStart(2, '0');
    endScreen('The descent is over', `It took ${m}:${sec}, ${descent.deaths === 1 ? '1 death' : `${descent.deaths} deaths`}.`);
  }
  // steer round a point at a set distance: how the fish circles the raft, and how it joins the ring
  function circling(cx, cz, radius, out) {
    const dx = wrapD(rig.pos.x - cx), dz = wrapD(rig.pos.z - cz), d = Math.hypot(dx, dz) || 1, pull = clamp((radius - d) * 0.6, -1, 1);
    return out.set(dz / d + (dx / d) * pull, 0, -dx / d + (dz / d) * pull).normalize();
  }
  // stone coming down while the seabed shakes
  const RUBBLE = 70, rubble = [];
  const rubbleMesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: '#cfd4c4', roughness: 0.95, flatShading: true }), RUBBLE);
  rubbleMesh.frustumCulled = false; rubbleMesh.visible = false;
  scene.add(rubbleMesh);
  const rm = new THREE.Matrix4(), rq = new THREE.Quaternion(), re = new THREE.Euler(), rs = new THREE.Vector3(), rp = new THREE.Vector3();
  function fall(dt) {
    const on = end.quake > 0.05 && (run.state === 'opening' || run.state === 'rise');
    rubbleMesh.visible = on;
    if (!on) return;
    for (let i = 0; i < RUBBLE; i++) {
      let r = rubble[i];
      if (!r || r.y < world.height(r.x, r.z) - 1 || Math.hypot(r.x - focus.x, r.z - focus.z) > 26) {
        const a = Math.random() * 6.283, d = 3 + Math.random() * 18;
        r = rubble[i] = { x: focus.x + Math.sin(a) * d, z: focus.z + Math.cos(a) * d, y: focus.y + 6 + Math.random() * 14, v: 3 + Math.random() * 5, s: 0.25 + Math.random() * 0.9, a: Math.random() * 6, w: 1 + Math.random() * 2 };
      }
      r.y -= r.v * dt; r.a += r.w * dt;
      rubbleMesh.setMatrixAt(i, rm.compose(rp.set(r.x, r.y, r.z), rq.setFromEuler(re.set(r.a, r.a * 0.7, r.a * 1.3)), rs.set(r.s, r.s * 0.7, r.s * 1.2)));
    }
    rubbleMesh.instanceMatrix.needsUpdate = true;
  }
  function endScreen(title, line) {
    const done = (store.get('oarfish.descents', 0) | 0) + 1; store.set('oarfish.descents', done); // (the descent: the end card is only the ending's now; 'oarfish.best', the deepest dive, meant nothing once every ending is the deepest)
    $('end-title').textContent = title;
    $('end-text').textContent = `${line} Longest body ${(Math.max(run.longest, descent.longest) * 0.312 + 0.5).toFixed(1)} m. ${caughtAll()} caught.${nest.fragments ? ` ${nest.fragments} ${nest.fragments === 1 ? 'fragment' : 'fragments'} of the ruins given to the rift in all.` : ''}`; // (the descent's catch; the fragments the nest's count, as this visit's alone meant nothing on a descent's end)
    $('end-best').textContent = done === 1 ? 'Your first descent' : `Descents finished: ${done}`;
    setTimeout(() => { $('end').classList.add('on'); $('btn-again').focus({ preventScroll: true });
      if (look.locked) { look.mine = true; document.exitPointerLock?.(); } // the end is a menu: the mouse is given back, so its pointer shows (George, 28 Nov). Dive again takes it once more
    }, 900);
  }

  // ---------------------------------------------------------------- HUD: hints, the title card, flashes
  const said = new Set(), hintQueue = [];
  let hintT = 0, hintHold = 1, cardT = 0;
  // ---- teaching. One setting. On: whatever has not been learned yet is taught once, by the place itself where it can be.
  // Off: nothing is taught, and a dive never opens in the nursery. Turning it back on starts over.
  const teach = { on: true, done: false, learned: {}, ...store.get('oarfish.teach', {}) };
  const saveTeach = () => store.set('oarfish.teach', { on: teach.on, done: teach.done, learned: teach.learned });
  const know = (id) => { if (!teach.learned[id]) { teach.learned[id] = 1; saveTeach(); } };
  const LESSONS = ['hoop', 'hoop', 'hoop', 'grow', 'big', 'jar'], COVERED = new Set(['loop', 'grow', 'toobig', 'ram', 'well', 'stamina', 'guard', 'cost', 'charge', 'toll', 'crest', 'oars']); // what the nursery teaches itself, and what can wait until it is over
  const tut = { on: false, step: 0, stall: 0, told: false, was: 0, prize: null, look: 0, lookT: 0, yaw: 0, pitch: 0, got: 0 }; // look: the camera lesson, 0 not yet, 1 its chip up, 2 its line said and the chip given way, 3 done
  // ---- the camera lesson (George, 2 Dec: 'it teaches only how to use keyboard and movement, but not how to look around'). Right after the first hoop
  // (the movement lesson), the look control of whatever is in the player's hands, as a chip over the fish, switching live with the input, until the
  // view has really been turned by the player's own look input (turnView: LOOK.turn of yaw or LOOK.tilt of tilt from where it was, not a twitch);
  // then ticked off as a lesson is, and learned (`look`) for good. It holds nothing up: the hoops still count while it is up. After LOOK.patience s
  // without a look, as the movement lesson, the sentence (say 'look'), and the chip gives way to the nursery's own; a look later in the nursery still
  // ticks it. While its chip is up the next hoop's patience waits. The keys turn it too since 4 Dec (Turn the view left / right, , and . as shipped),
  // but the lesson still names the mouse (nothing new is taught; a key turn ticks it off as a mouse turn does). Every word of it is here.
  const LOOK = { turn: 0.6, tilt: 0.3, patience: 20 };
  // on a touch screen the controls are named as they are on the screen (touch.js): the thumbs (swapped for a left-handed player) and the buttons' own words
  const thumb = (looking) => ((looking !== tc.lefty) ? 'Right thumb' : 'Left thumb');
  const TOUCH_BTN = { rise: 'Rise', dive: 'Dive', sprint: 'Dash', wrap: 'Wrap', wrapL: 'Wrap', wrapR: 'Wrap', shed: 'Shed' };
  const lookHow = () => (dev === 'pad' ? 'pad' : touch ? 'touch' : feel.mode !== 'look' ? 'point' : look.locked || look.free ? 'look' : 'grab');
  function lookChip(how = lookHow()) {
    if (how === 'pad') { const b = binds.pad.behind != null ? pb('behind') : ''; return { keys: ['Right stick'], verb: 'look around', more: b ? { keys: [b], verb: 'view behind you' } : null }; }
    return { touch: { keys: [thumb(false)], verb: TOUCH.words.swims, more: { keys: [TOUCH.words.anyOther], verb: TOUCH.words.looks } }, point: { keys: ['Left mouse'], verb: 'drag to look around' },
      look: { keys: ['Mouse'], verb: 'look around' }, grab: { keys: ['Mouse'], verb: 'click the water, then look around' } }[how];
  }
  function lookLine(how = lookHow()) {
    const behindIt = binds.pad.behind != null ? ` ${pb('behind')} looks behind you.` : '';
    return { pad: feel.mode === 'look' ? `The right stick looks around. You swim where you look.${behindIt}` : `The right stick looks around.${behindIt}`,
      touch: TOUCH.words.lookLine(thumb(false)),
      point: 'Drag with the left mouse button to look around. Scroll zooms.',
      look: 'Move the mouse to look around. You swim where you look. Scroll zooms.',
      grab: 'Click the water, then move the mouse to look around. You swim where you look.' }[how];
  }
  function lookLesson(dt) {
    if (tut.look === 3) return;
    if (tut.look === 0) { if (tut.step < 1 || cardT > 0) return; if (teach.learned.look) { tut.look = 3; return; } Object.assign(tut, { look: 1, lookT: 0, yaw: 0, pitch: 0 }); return; }
    if (Math.abs(tut.yaw) >= LOOK.turn || Math.abs(tut.pitch) >= LOOK.tilt) { tut.look = 3; know('look'); music.hit('catch', 0.8); buzz(0, 0.5, 120); pulse('grow'); return; }
    if (tut.look === 1) { tut.lookT += dt; tut.stall = 0; if (tut.lookT > LOOK.patience) { tut.look = 2; say('look', lookLine(), 9); } }
  }
  // a line of text is the last resort: once ever, never while the nursery is teaching the same thing by other means
  // (review polish) o.while: a line about a passing moment is shown at once and only while it lasts, taken down when it ends, and if it ended before its turn came
  // it is not counted as said; o.first: a line about a place, shown as soon as the place is met and not behind whatever is waiting
  function say(id, text, hold = 7, kind = 'teach', o = {}) { if (!teach.on || said.has(id) || teach.learned[`say:${id}`] || (tut.on && COVERED.has(id))) return; said.add(id); know(`say:${id}`); ana.line(id); const m = card3({ text, hold, kind, id, while: o.while }); if (o.while || o.now) urgent(m); else if (o.first) hintQueue.unshift(m); else hintQueue.push(m); } // (a line about a moment goes up at once, and what it interrupts comes back after it, as tell() does; a line about a place goes next, after what is showing)
  const unsay = (id) => { said.delete(id); if (teach.learned[`say:${id}`]) { delete teach.learned[`say:${id}`]; saveTeach(); } }; // (review polish)
  const lasts = (test) => () => { try { return !!guard && !guard.done && !!test(guard.state); } catch { return false; } }; // (review polish) a moment of the keeper's fight
  function setTeach(on, quiet) {
    if (on && !teach.on) { teach.done = false; teach.learned = {}; } // asked for again: from the beginning
    teach.on = on; saveTeach();
    $('f-teach').checked = on;
    if (!on && tut.on) { ana.nursery('skipped', tut.step); tut.on = false; if (world?.nursery) world.schools[5].shown = false; if (!quiet) tell('Teaching is off. Turn it back on in the pause menu.', 7); }
    $('btn-skip').hidden = !tut.on;
  }
  // the nursery's last line, after the jar: said once the shell that was in it has been taken (its card first), or after 6 s if it is left lying.
  // It was said the moment the jar broke and the shell's card came over it a tenth of a second later
  function nurseryEnd(dt) {
    if (!(tut.ending > 0)) return;
    tut.ending -= dt; const took = tut.prize && run.shells.some((x) => x.type === tut.prize);
    if (took || tut.ending <= 0) { tut.ending = 0; tut.ended = run.time; tell('The paved way ends here. Find the rest on your own.', 8, { kind: 'teach', title: 'That was the nursery', after: true }); }
  }
  function lessons(dt) {
    const N = world.nursery; if (!tut.on || !N || run.state !== 'play') return;
    tut.stall += dt;
    const L = LESSONS[tut.step], head = rig.snout, t = world.time.value;
    const next = () => { tut.step++; tut.stall = 0; tut.told = false; tut.was = 0; music.hit('catch', 0.8); buzz(0, 0.5, 120); pulse('grow');
      if (tut.step >= LESSONS.length) { tut.on = false; teach.done = true; saveTeach(); $('btn-skip').hidden = true; tut.ending = 6; ana.nursery('finished', tut.step); } }; // (its last line waits for the shell from the jar to be taken, or 6 s: see nurseryEnd)
    if (L === 'hoop') {
      const h = N.hoops[tut.step], dx = wrapD(head.x - h.x), dz = wrapD(head.z - h.z), along = dx * h.ux + dz * h.uz, off = Math.hypot(dx - along * h.ux, dz - along * h.uz, head.y - h.y);
      h.mesh.material.emissiveIntensity = 0.3 + 0.25 * Math.sin(t * 3.2);
      if (tut.was < 0 && along >= 0 && tut.was > -3 && off < h.r) { h.mesh.material.emissiveIntensity = 1; know(['move', 'rise', 'dive'][tut.step]); next(); if (LESSONS[tut.step] === 'grow') { tut.got = smallTaken(); growTask(); } } else tut.was = along;
    } else if (L === 'grow') { const got = smallTaken(); if (got && !teach.learned.wrap) know('wrap'); if (got !== tut.got) { tut.got = got; if (got < 2) growTask(); } if (got >= 2 && world.schools[5].can) next(); } // (on to the bigger swarm once the body has grown: the fish eaten stream to the mouth first)
    else if (L === 'big') { if (world.schools[5].left === 0) next(); }
    else if (N.jar.broken) { know('dash'); next(); }
    world.schools[5].shown = tut.on && (LESSONS[tut.step] === 'grow' || LESSONS[tut.step] === 'big'); // the bigger swarm's ring is up from the start of the growth task: too big (coral), then pale
    if (tut.on && LESSONS[tut.step] === 'big' && tut.told !== 'big') { tut.told = 'big'; tell('Wrap the big swarm. Its ring is pale now.', 30, { kind: 'teach', title: 'Long enough', while: () => tut.on && LESSONS[tut.step] === 'big' }); }
    if (tut.on) lookLesson(dt);
    if (tut.on && tut.stall > 20 && !tut.told) { tut.told = true; const how = dev === 'pad' ? 'pad' : touch ? 'touch' : 'keys';
      const wrapLine = how === 'pad' ? `Hold ${pb('wrap')} and swim round a small swarm. Close the loop.` : how === 'touch' ? 'Hold Wrap and swim round a small swarm. Close the loop.' : feel.mode === 'look' ? `Hold the left mouse button (or ${kb('wrapL')} or ${kb('wrapR')}) and swim round a small swarm. Close the loop.` : `Hold ${kb('wrapL')} or ${kb('wrapR')} and swim round a small swarm. Close the loop.`;
      const line = { hoop: ['Swim through the lit hoop.', `Higher hoop: ${how === 'pad' ? pb('rise') : how === 'touch' ? 'Rise' : kb('rise')} rises.`, `Lower hoop: ${how === 'pad' ? pb('dive') : how === 'touch' ? 'Dive' : kb('dive')} dives.`][tut.step],
        grow: teach.learned.wrap ? null : wrapLine,
        jar: `Dash into the jar to break it: ${how === 'pad' ? `tap ${pb('sprint')}` : how === 'touch' ? 'tap Dash' : `tap ${kb('sprint')}`}.` }[L];
      if (line) tell(line, 9, { kind: 'teach', while: ((st) => () => tut.on && tut.step === st)(tut.step) }); }
  }
  // the growth task (George, 4 Dec: 'this explainer should come upfront with a small task to the player'): said as the swarms begin, with its count
  // as the card's kicker ('0 of 2'), kept up while the task lasts and its count changed in place as each small swarm is eaten
  const smallTaken = () => (world.schools[0].left === 0 ? 1 : 0) + (world.schools[1].left === 0 ? 1 : 0);
  function growTask() {
    const kick = `${tut.got} of 2`, text = tut.got ? 'One more small swarm, then the big one.' : 'Wrap the 2 small swarms. Each one makes you longer.';
    const m = { text, hold: 600, kind: 'teach', kick, title: 'Grow longer first', id: 'grow-task', while: () => tut.on && LESSONS[tut.step] === 'grow' };
    if (showing?.id === 'grow-task') { Object.assign(showing, m); hintT = hintHold = m.hold; showHint(showing); return; }
    for (let i = hintQueue.length; i--;) if (hintQueue[i].id === 'grow-task') hintQueue.splice(i, 1);
    tell(text, m.hold, m);
  }
  // where the marker should point while the nursery is teaching, in place of the rift
  function tutTarget() {
    const N = world.nursery; if (!tut.on || !N) return null;
    const L = LESSONS[tut.step], sc = (i) => { const c = world.schools[i]; return { x: c.x || c.hx, y: (c.y || c.hy) - 1.5, z: c.z || c.hz }; };
    if (L === 'hoop') { const h = N.hoops[tut.step]; return { x: h.x, y: h.y - 1.5, z: h.z, label: 'the hoop' }; }
    if (L === 'grow') return { ...sc(world.schools[0].left ? 0 : 1), label: 'the small swarms' };
    if (L === 'big') return { ...sc(5), label: 'the bigger swarm' };
    return { x: N.jar.x, y: N.jar.y + N.jar.size - 1.2, z: N.jar.z, label: 'the jar' };
  }
  // the key for the thing in front of you, hung over the thing itself: keys to show, a word, and where
  // (the pen offers the wrap keys beside the left mouse button: on a trackpad a click with two fingers down is the right button, which dashes)
  // the interact button (interact.js): what can be traded or paid for in reach of the head now, the nearest of the hermit crabs' table, the octopus's
  // den, hoard and dishes, and the Mason's stone. One press, one action; a press with nothing in reach does nothing
  function interactOffer() { if (run.state !== 'play' || paused) return null; return pickOffer(sand?.state.market.offer, garden?.state.offer, bribe?.state.offer, masonStone?.state.offer); }
  function interact() { const o = interactOffer(); if (!o) return false; o.act(); return true; }
  const promptEl = $('prompt'), actBtn = $('btn-act'); let promptKey = '';
  function prompt() {
    let p = null;
    const io = interactOffer(); // the key and the verb over the thing in reach: shown in every view, with the help on or off, since it is the only way to trade
    actBtn.hidden = !io; if (io && actBtn.textContent !== io.word) actBtn.textContent = io.word;
    if (io) p = { keys: touch ? [] : [dev === 'pad' ? pb('interact') : kb('interact')], verb: io.verb, at: [io.x, io.y, io.z] };
    else if (garden?.state.notice && run.state === 'play' && !paused) { const n = garden.state.notice; p = { keys: [], verb: n.verb, at: [n.x, n.y, n.z] }; } // the octopus hiding: a line over his thing, not an action (octo3)
    else if (teach.on && tut.on && tut.look === 1 && run.state === 'play' && !paused && cardT <= 0) p = { ...lookChip(), at: [rig.pos.x, rig.pos.y + 1.5, rig.pos.z] }; // the camera lesson, on every input (touch too)
    else if (teach.on && run.state === 'play' && !paused && cardT <= 0) { // not across the band's title card
      const padOn = dev === 'pad', fing = touch && !padOn, N = world.nursery, L = tut.on ? LESSONS[tut.step] : null, near = (o, d) => Math.hypot(wrapD(o.x - rig.pos.x), wrapD(o.z - rig.pos.z)) < d;
      const k1 = (a) => (padOn ? pb(a) : fing ? TOUCH_BTN[a] : kb(a)); // on a touch screen, the button's own word (the mobile pass, 2 Dec: touch had no chip but the look's)
      if (L === 'hoop' && tut.step === 0) p = { keys: padOn ? ['Left stick'] : fing ? [thumb(false)] : [kb('up'), kb('left'), kb('down'), kb('right')], verb: 'swim', at: [rig.pos.x, rig.pos.y + 1.5, rig.pos.z] };
      else if (L === 'hoop' && near(N.hoops[tut.step], 14)) { const h = N.hoops[tut.step], a = tut.step === 1 ? 'rise' : 'dive'; p = { keys: [k1(a)], verb: a, at: [h.x, h.y + h.r + 0.9, h.z] }; }
      else if (L === 'grow' && [0, 1].some((i) => world.schools[i].left > 0 && near(world.schools[i], 12))) { const c = world.schools[[0, 1].find((i) => world.schools[i].left > 0 && near(world.schools[i], 12))]; p = { keys: padOn ? [pb('wrap')] : fing ? ['Wrap'] : feel.mode === 'look' ? ['Left mouse', 'or', kb('wrapL'), kb('wrapR')] : [kb('wrapL'), kb('wrapR')], verb: 'hold, and go round', at: [c.x, c.y + 1.5, c.z] }; }
      else if (L === 'jar' && near(N.jar, 13)) p = { keys: [k1('sprint')], verb: 'dash into it', at: [N.jar.x, N.jar.y + N.jar.size + 0.8, N.jar.z] };
      else if (!tut.on && !teach.learned.shed && foes.state.stalked > 0 && run.segs - shedN() >= MIN_SEGS) { const tail = rig.joints[rig.joints.length - 1]; p = { keys: [k1('shed')], verb: 'shed your tail', at: [tail.x, tail.y + 1.2, tail.z] }; }
      else if (!tut.on && !teach.learned.down && world.rift && guard?.done && world.rift.in(rig.pos.x, rig.pos.z) > world.rift.ledge - 1) p = { keys: [k1('dive')], verb: 'dive into the rift', at: [rig.pos.x, rig.pos.y - 1.7, rig.pos.z] }; // over the open rift, the first time
    }
    if (!p) { if (promptKey) { promptKey = ''; promptEl.classList.remove('on'); } specimenStep(io, null); return; }
    const pairs = p.more ? [p, p.more] : [p], key = pairs.map((q) => q.keys.join('|') + q.verb).join('/'); // (p.more: a second key and verb in the same chip, the camera lesson's recentre)
    if (key !== promptKey) { promptKey = key; promptEl.innerHTML = `<div class="in">${pairs.map((q, i) => `${i ? '<i>·</i>' : ''}${q.keys.map((k) => (k === 'or' ? '<i>or</i>' : `<kbd>${k}</kbd>`)).join('')}<span>${q.verb}</span>`).join('')}</div>`; promptEl.classList.add('on'); }
    proj.set(rig.pos.x + wrapD(p.at[0] - rig.pos.x), p.at[1], rig.pos.z + wrapD(p.at[2] - rig.pos.z)).project(camera);
    const w = stage.clientWidth, h = stage.clientHeight, off = proj.z > 1;
    promptEl.style.opacity = off ? 0 : '';
    const half = Math.min(w / 2 - 6, (promptEl.firstElementChild?.offsetWidth || 180) / 2 + 6); // (kept whole inside the picture: a phone upright is narrower than two chips)
    const chipX = clamp((proj.x * 0.5 + 0.5) * w, half, w - half); let chipY = clamp((-proj.y * 0.5 + 0.5) * h, 120, h - 170);
    { // (onboard2, the book look) never under the message card: on a phone upright the card stands where the chip would; then the chip goes just below the card (the glass look is left as it was)
      const tEl = $('toast'), inn = promptEl.firstElementChild;
      if (hintLook.book && tEl.classList.contains('on') && inn) { const sb = stage.getBoundingClientRect(), tr = tEl.getBoundingClientRect(), cw = inn.offsetWidth, ch = inn.offsetHeight, up = hintLook.book ? ch / 2 + HINTLOOK.lift : 0;
        const top = chipY - up - ch / 2, bot = chipY - up + ch / 2, l = chipX - cw / 2, r = chipX + cw / 2, T = tr.top - sb.top - 12, B = tr.bottom - sb.top + 16, L = tr.left - sb.left - 6, R = tr.right - sb.left + 6; // (12: the card slides 8 px as it comes)
        if (l < R && r > L && top < B && bot > T) chipY = Math.min(h - 40, B + up + ch / 2); } }
    promptEl.style.transform = `translate(${chipX.toFixed(1)}px, ${chipY.toFixed(1)}px)`;
    specimenStep(io, off ? null : { x: chipX, y: chipY });
  }
  // the shell's label beside the chip (specimen.js; George, 29 Nov: a tooltip of the shell's effects while sorting at the octopus's garden): at his
  // dishes while they hold the shells, the shell in the dish in reach, or the one picked (with the dish in reach as where it would go); at the hermit
  // crabs' stall, the shell on offer and its price. Placed clear of the chip, the dishes it is about, the fish's body and the HUD, from either camera
  const specimen = createSpecimen(stage), spV = new THREE.Vector3(), spU = new THREE.Vector3();
  installKeywords(); installHintLook(); // (the marked words and the hint look: their styles, and the switches as kept)
  function specimenInfo(io) {
    const S = garden?.state;
    if (S && S.mode === 'open' && !S.hide.on && run.state === 'play' && !paused && !gardenLabels.all) { // (all at once: the garden's cards show every shell instead, gardencards.js)
      const n = garden.debug.slots(), at = io && io.kind === 'dish' ? io.i : null, goes = (i) => (i + 1) * SLOT_EVERY > run.segs - shedN();
      if (S.sel !== null && S.cur[S.sel]) { const to = at ?? S.sel; return { type: S.cur[S.sel], picked: true, n, from: S.sel, at: to, swap: to !== S.sel ? S.cur[to] || null : null, shed: goes(to) }; }
      if (at !== null && S.cur[at]) return { type: S.cur[at], n, at, shed: goes(at) };
    }
    if (io && io.kind === 'market' && io.type && SHELLS[io.type]) return { type: io.type, price: io.price };
    return null;
  }
  function specimenStep(io, chip) {
    const info = specimenInfo(io); let at = null;
    const w = stage.clientWidth, h = stage.clientHeight, toPx = (x, y, z, r) => { spV.set(rig.pos.x + wrapD(x - rig.pos.x), y, rig.pos.z + wrapD(z - rig.pos.z)); spU.copy(spV).addScaledVector(camera.up, r); spV.project(camera); spU.project(camera); if (spV.z > 1) return null; const px = (spV.x * 0.5 + 0.5) * w, py = (-spV.y * 0.5 + 0.5) * h; return [px, py, Math.max(10, Math.hypot((spU.x * 0.5 + 0.5) * w - px, (-spU.y * 0.5 + 0.5) * h - py))]; };
    const avoid = [];
    if (info) {
      const chipBox = chip && promptEl.firstElementChild?.getBoundingClientRect(), sb = stage.getBoundingClientRect();
      if (chip) at = chipBox && chipBox.width ? { x: chipBox.left + chipBox.width / 2 - sb.left, y: chipBox.top + chipBox.height / 2 - sb.top, w: chipBox.width, h: chipBox.height } : { x: chip.x, y: chip.y, w: 160, h: 26 }; // (where the chip is drawn: the book look lifts it off its point, hintlook.js)
      for (const j of rig.joints) { const c = toPx(j.x, j.y, j.z, SPECIMEN.body); if (c) avoid.push(c); }
      { const c = toPx(rig.snout.x, rig.snout.y, rig.snout.z, SPECIMEN.body); if (c) avoid.push(c); }
      if (info.n) for (const i of new Set([info.at, info.from].filter((v) => v != null))) { const d = garden.debug.dishes[i], o = garden.debug.off, c = toPx(d.x + o.x, d.top, d.z + o.z, SPECIMEN.dish); if (c) avoid.push(c); }
      if (!at && info.n) { const d = garden.debug.dishes[info.from ?? info.at], o = garden.debug.off, c = toPx(d.x + o.x, d.top + 0.9, d.z + o.z, 0); if (c) at = { x: c[0], y: c[1], w: 0, h: 0 }; } // a shell picked with nothing in reach: beside its dish
      var boxes = ['scale', 'toast', 'btn-act', 'btn-shed', 'btn-dash', 'btn-rise', 'btn-dive', 'stamina'].map((id) => $(id)).filter((e) => e && e.offsetParent !== null && getComputedStyle(e).opacity !== '0')
        .map((e) => { const r = e.getBoundingClientRect(); return { l: r.left - sb.left - 6, t: r.top - sb.top - 6, r: r.right - sb.left + 6, b: r.bottom - sb.top + 6 }; }).filter((r) => r.r > r.l && r.b > r.t);
    }
    specimen.update(info, at, avoid, boxes || []);
    specimen.state.avoid = avoid; specimen.state.at = at;
    gardenCardsStep(io, chip);
  }
  // every shell's label at once at the octopus's garden (gardencards.js; George, 4 Dec 22:39): a card in the world over each shell lying in his dishes, or
  // the panel where the cards cannot be read; the Workbench's `Garden labels: one at a time` is the single label above, as it was. What it is handed is
  // filled into its own objects (no new ones a frame): each shell's anchor on the screen and how many px a metre is there; what it must not cover
  const gcards = createGardenCards(stage), gc = { V: new THREE.Vector3(), F: new THREE.Vector3(), last: 0,
    view: { on: false, presence: 0, textM: 0, phone: false, avoid: { hard: [], soft: [], boxes: [] }, panelAvoid: [] },
    pool: Array.from({ length: 40 }, () => [0, 0, 0, 0]), box: Array.from({ length: 14 }, () => ({ l: 0, t: 0, r: 0, b: 0, w: 1 })), used: 0, boxes: 0, chip: null, ids: ['scale', 'toast', 'btn-act', 'btn-shed', 'btn-dash', 'btn-rise', 'btn-dive', 'btn-wrap', 'stamina', 'btn-pause', 'btn-fs', 'btn-skip'] };
  function gardenCardsStep(io, chip) {
    const S = garden?.state, v = gc.view, A = v.avoid, dt = gc.dt; gc.dt = 0; // (the dive's own step, from hud(); 0 for a prompt the checks ask for)
    v.on = !!(gardenLabels.all && S && (S.mode === 'open' || S.mode === 'laying') && !S.hide.on && run.state === 'play' && !paused);
    if (!v.on) { gcards.input.n = 0; gcards.update(v, dt); return; }
    const P = garden.plan, o = garden.debug.off, w = stage.clientWidth, h = stage.clientHeight, I = gcards.input.cards;
    const dist = Math.hypot(rig.snout.x - o.x - P.x, rig.snout.z - o.z - P.z); v.presence = clamp((P.R + OCTOGARDEN.leave - dist) / OCTOGARDEN.leave, 0, 1); // (fades from the edge of his ground to where the shells go back)
    camera.updateMatrixWorld(); gc.F.set(0, 0, -1).applyQuaternion(camera.quaternion);
    const tanH = Math.tan((camera.fov * Math.PI) / 360);
    // px: where (x, y, z) is on the screen, written into gc.V (x, y); the px a metre is there (as a thing facing the camera); null behind it
    const scr = (x, y, z) => { gc.V.set(rig.pos.x + wrapD(x - rig.pos.x), y, rig.pos.z + wrapD(z - rig.pos.z)); const depth = (gc.V.x - camera.position.x) * gc.F.x + (gc.V.y - camera.position.y) * gc.F.y + (gc.V.z - camera.position.z) * gc.F.z; if (depth <= 0.3) return 0; gc.V.project(camera); gc.V.x = (gc.V.x * 0.5 + 0.5) * w; gc.V.y = (-gc.V.y * 0.5 + 0.5) * h; return h / (2 * depth * tanH); };
    const circle = (list, x, y, z, r, wgt = 1) => { const ppm = scr(x, y, z); if (!ppm || gc.used >= gc.pool.length) return; const c = gc.pool[gc.used++]; c[0] = gc.V.x; c[1] = gc.V.y; c[2] = Math.max(10, r * ppm); c[3] = wgt; list.push(c); };
    gc.used = 0; A.hard.length = 0; A.soft.length = 0; A.boxes.length = 0; v.panelAvoid.length = 0;
    // the shells: in dish order, those lying in a dish, and one in his arms or in the air where it is (its number the dish the plan has for it)
    const items = garden.debug.items, dishes = garden.debug.dishes; let n = 0, near = io && io.kind === 'dish' ? io.i : -1;
    if (near < 0) { let bd = 2.5; for (const it of items) { if (it.fly || it.dish < 0) continue; const d = dishes[it.dish], dd = Math.hypot(rig.snout.x - o.x - d.x, rig.snout.z - o.z - d.z); if (dd < bd) { bd = dd; near = it.dish; } } }
    for (let i = 0; i < dishes.length && n < GARDENCARDS.max; i++) for (const it of items) { if (it.fly || n >= GARDENCARDS.max) continue; const lying = it.dish === i, going = it.dish < 0 && S.cur?.indexOf(it.type) === i; if (!lying && !going) continue;
      const d = dishes[i], m = it.mesh.position, ppm = lying ? scr(d.x + o.x, d.top + 0.16, d.z + o.z) : scr(m.x + o.x, m.y + 0.2, m.z + o.z); if (!ppm) continue;
      const c = I[n++]; c.type = it.type; c.no = i + 1; c.picked = S.sel === i && lying; c.near = i === near && lying; c.ax = gc.V.x; c.ay = gc.V.y; c.ppm = ppm; }
    gcards.input.n = n;
    // what the cards must not cover: the head; every dish holding a shell, the dish in reach and the one picked from; the chip; the gauge, the card, the buttons
    circle(A.hard, rig.snout.x, rig.snout.y, rig.snout.z, SPECIMEN.body + 0.12);
    let held = 0; for (const it of items) if (it.dish >= 0) held |= 1 << it.dish;
    for (const d of dishes) { const has = !!(held & (1 << d.i)), want = has || d.i === near || d.i === S.sel || (io && io.kind === 'dish' && io.i === d.i); if (want) circle(A.hard, d.x + o.x, d.top, d.z + o.z, SPECIMEN.dish * 0.75); if (has || want) circle(v.panelAvoid, d.x + o.x, d.top, d.z + o.z, SPECIMEN.dish, 2); }
    for (let j = 1; j < rig.joints.length; j += 2) { const q = rig.joints[j]; circle(A.soft, q.x, q.y, q.z, SPECIMEN.body, 0.3); circle(v.panelAvoid, q.x, q.y, q.z, SPECIMEN.body, 0.2); }
    circle(v.panelAvoid, rig.snout.x, rig.snout.y, rig.snout.z, SPECIMEN.body + 0.12, 3);
    { const O = garden.debug.octo; circle(A.soft, O.x + o.x, world.height(O.x, O.z) + 0.45, O.z + o.z, 0.75, 3); }
    { const sb = stage.getBoundingClientRect(); gc.boxes = 0;
      const add = (e, pad, wgt = 1) => { if (!e || e.offsetParent === null || gc.boxes >= gc.box.length) return; const cs = getComputedStyle(e); if (cs.opacity === '0' || cs.visibility === 'hidden') return; const r = e.getBoundingClientRect(); if (r.width <= 0 || r.height <= 0) return; const b = gc.box[gc.boxes++]; b.l = r.left - sb.left - pad; b.t = r.top - sb.top - pad; b.r = r.right - sb.left + pad; b.b = r.bottom - sb.top + pad; b.w = wgt; A.boxes.push(b); };
      gc.chip = null; if (chip && promptEl.classList.contains('on')) { const k = gc.boxes; add(promptEl.firstElementChild, 4, 3); if (gc.boxes > k) gc.chip = gc.box[k]; }
      for (const id of gc.ids) add($(id), 6, id === 'toast' ? 1 : id === 'scale' ? 4 : 8); } // (the weights: what the panel weighs covering each, where it cannot help covering something; the cards cover none)
    v.clear = A.hard.length ? A.hard[0][1] - A.hard[0][2] : null; if (gc.chip) v.clear = Math.min(v.clear ?? Infinity, gc.chip.t); A.chip = gc.chip; // (the top of the head and of the chip: a lift that clears both is tried)
    // the cards' world size, from the camera's real distance to the garden: the farthest shell's card is made to read at the least size at the zoom
    // the player has not changed (cam.zoom 1); the player's zoom then grows or shrinks them as things in the world. Eased, so it does not jitter
    v.phone = !!tc.on && Math.min(w, h) <= GARDENCARDS.phone;
    let far = Infinity; for (let j = 0; j < n; j++) far = Math.min(far, I[j].ppm);
    if (n) { const want = ((v.phone ? GARDENCARDS.text.phone : GARDENCARDS.text.desk) * GARDENCARDS.spare) / (far * cam.zoom); v.textM = v.textM && dt ? damp(v.textM, want, 6, dt) : v.textM && !dt ? v.textM : want; }
    gcards.update(v, dt);
  }
  function card(name, depth) { $('card-name').textContent = name; $('card-depth').textContent = depth; $('card').classList.add('on'); cardT = 3.2; }
  // the early-access note (early.js) takes the band's title card down while it shows and has it shown again, from its start, once the dive goes on
  let cardHeld = false;
  function cardHold(on) { if (!on) { cardHeld = cardHeld || cardT > 0; cardT = 0; $('card').classList.remove('on'); } else if (cardHeld) { cardHeld = false; $('card').classList.add('on'); cardT = 3.2; } }
  function pulse(kind) { stage.classList.remove('hurt', 'grow'); void stage.offsetWidth; stage.classList.add(kind); }
  const goalEl = $('goal'), goalLabel = $('goal-label'), goalArrow = $('goal-arrow'), staminaEl = $('stamina'), staminaArc = $('stamina-arc');
  let nowT = 0, clearT = 0, clearTop = 150;
  const proj = new THREE.Vector3();
  // say it now, ahead of the queue. What it interrupts is not lost: it comes back afterwards for the time it had left.
  // after: true waits its turn instead
  let showing = null;
  // a message on the card: its words (their terms marked, keywords.js), title, kicker and kind, and the sign at its head for the book look (hintlook.js)
  function showHint(m) {
    const el = $('toast'), kind = m.kind || 'note';
    $('hint').innerHTML = mark(m.text, { once: true, label: `${m.title || ''} ${m.kick || ''}` }); $('toast-title').textContent = m.title || ''; $('toast-kick').textContent = m.kick || ''; // (quiet: one mark on the card, never a word its title says)
    el.className = `on ${kind}${m.title || m.kick ? '' : ' bare'}`; el.querySelector('.mark').innerHTML = cardSign(kind, kind === 'shell' ? shellTypeOf(m.title) : null);
    if (m.tone) el.style.setProperty('--tone', m.tone); else el.style.removeProperty('--tone');
  }
  // a tap on the card, or a click on it with the pointer free, puts it away (no key of its own; with the pointer held for the adventure camera a
  // click goes to the water, not the card). The card is not the canvas, so neither the stick, the look nor the mouse's swim sees it
  $('toast').addEventListener('pointerdown', (e) => { if (!showing) return; e.stopPropagation(); e.preventDefault(); dismissCard(); });
  function tell(text, hold = 4, o = {}) {
    const m = card3({ text, hold, kind: 'note', ...o });
    if (showing && showing.text === text) { if (!showing.while) hintT = hintHold = m.hold; return; }
    if (o.after) { if (!hintQueue.some((q) => q.text === text)) hintQueue.push(m); return; }
    urgent(m);
  }
  // ---- how long a card stays, and how it goes (the toasts pass, 4 Dec; the owner: 'right now it feels like a ticking bomb with this timer
  // progress bar pattern'). Three behaviours, decided per message from what the code knows, and no countdown shown (the Workbench's `Card timer`
  // brings the old hairline back to compare):
  //   lesson  (a `while`: the code can tell when it is done): stays until it is done; no clock. One that has been up `yieldAfter` s while others
  //           wait steps behind them and comes back if it is still true.
  //   warning (a `while` on a `warn`: a danger still true): stays while it is true, leaves when it is not.
  //   notice  (everything else: something happened, or a lesson the code cannot see done): timed by its words, title and kicker counted,
  //           hold = clamp(base + per × words, min, max); a teaching line the code cannot see done gets the more generous `teach` rule. A hand-set
  //           hold is kept only as `o.keep` (a stated reason). Its clock stops while the player cannot read (`cannotRead`).
  // A new card never cuts one that has been up under `least` s, unless it is a warning: it waits that long, then cuts. Each card leaves with a
  // `fade` s fade (hintlook.js). A tap or a click on the card puts it away (no new key). What was said is kept for the pause leaf (`saidLog`).
  const CARD = { base: 5, per: 0.6, min: 8, max: 20, teach: { base: 8, per: 0.8, min: 12, max: 28 }, /* doubled on the owner's word, 4 Dec: 'i'd double all your timings' */ least: 1.5, yieldAfter: 20, fade: 0.4, log: 12 };
  const cardWords = (m) => `${m.title || ''} ${m.kick || ''} ${m.text || ''}`.split(/\s+/).filter(Boolean).length;
  const holdFor = (m) => { const r = m.kind === 'teach' ? CARD.teach : CARD; return clamp(r.base + r.per * cardWords(m), r.min, r.max); };
  function card3(m) { m.how = m.while ? (m.kind === 'warn' ? 'warning' : 'lesson') : 'notice'; m.hold = m.while ? Infinity : m.keep || holdFor(m); return m; }
  // the player cannot read the card: the dive paused (the leaf, the early note, the feedback sheet), the tab hidden, or something hunting the fish
  // (`run.hunted`: a hunter's danger, a keeper's blow winding up or a fight's danger at 0.5 or more, the Sum awake; it lingers STAMINA.linger s)
  const cannotRead = () => paused || document.hidden || run.hunted > 0;
  let upT = 0, cutIn = false; const saidLog = [];
  function urgent(m) { // up at once, or as soon as what shows has had `least` s; what it cuts comes back after it for the time it had left
    if (showing && upT < CARD.least && m.kind !== 'warn') { hintQueue.unshift(m); cutIn = true; return; }
    cut(m);
  }
  function cut(m) {
    if (showing && m !== showing && showing.kind !== 'note' && hintQueue.length < 4 && (showing.while ? showing.while() : hintT > 1.2)) hintQueue.splice(m ? 0 : 1, 0, { ...showing, hold: showing.while ? Infinity : Math.max(3, hintT), back: true });
    if (m) hintQueue.unshift(m); hintT = 0;
  }
  function dismissCard() { if (!showing) return false; const was = showing; showing = null; hintT = 0; cutIn = false; $('toast').classList.remove('on'); return !!was; }
  // the dive's record of what the cards said, newest first: lessons and notices, a warning once
  function logSaid(m) {
    if (m.back) return;
    const i = saidLog.findIndex((x) => x.text === m.text && x.title === (m.title || '')); if (i >= 0) { if (m.how === 'warning') return; saidLog.splice(i, 1); }
    saidLog.unshift({ text: m.text, title: m.title || '', kick: m.kick || '', kind: m.kind || 'note', band: world?.floor?.name || '', floor: run.floor, at: run.time });
    saidLog.length = Math.min(saidLog.length, CARD.log);
  }
  // How much is going on round the fish, 0 to 1: the swarms and hunters near it, whatever keeps this band, and the chase
  // itself. The band's Energy follows it (music.js), so the slider is only where the band rests when the water is empty.
  const nearBy = (p, reach) => { const d = Math.hypot(wrapD(p.x - rig.pos.x), wrapD(p.z - rig.pos.z)); return d >= reach ? 0 : 1 - d / reach; };
  function activity() {
    let a = 0;
    for (const s of world.schools) if (s.left > 0) a += 0.3 * nearBy(s, 16) * Math.min(1, 0.35 + s.left / 18);
    for (const b of foes.biters) if (b.alive) a += 0.3 * nearBy(b.pos, 22);
    for (const f of foes.anglers) if (f.alive) a += 0.3 * nearBy(f.pos, 22);
    for (const l of foes.leeches) if (l.alive !== false) a += 0.2 * nearBy(l.pos, 18);
    for (const m of foes.mines) if (m.alive) a += 0.1 * nearBy(m.pos, 14);
    for (const h of foes.hooks) a += 0.15 * nearBy(h, 14);
    a += 0.3 * Math.min(2, foes.state.stalked); // hunted outright
    if (guard && !guard.done) a += 0.6 * nearBy(guard.pos, 26);
    if (sum) a += sum.state.awake ? 0.9 : 0.25 * nearBy(world.hall, 40);
    return clamp(a, 0, 1);
  }
  // Who is close enough to sit in with the band (music.js, CAST): each kind of hunter by its nearest, this band's keeper, the Sum
  // (castAt: where the nearest of each is, for those placed to their side: castPlaces, below)
  let castAt = {};
  function castNear() {
    const c = {}, most = (id, v, p) => { if (v > (c[id] || 0)) { c[id] = v; if (p) castAt[id] = p; } }; castAt = {};
    for (const b of foes.biters) if (b.alive) most(b.grade.look, nearBy(b.pos, 22) * (b.state === 'hunt' || (b.pack && b.pack.phase !== 'roam') ? 1 : 0.75), b.pos); // each grade by the component it wears: the kitefin's muted trumpet ('biter'), the young cookiecutter's cornet, the Humboldt pack's trombones, at its loudest while its pack hunts
    for (const f of foes.anglers) if (f.alive) most('angler', nearBy(f.pos, 22));
    for (const l of foes.leeches) if (l.alive !== false) most(l.grade.look, nearBy(l.pos, 18), l.pos); // the Leech's bass clarinet, the black swallower's bassoon
    if (garden && !garden.state.hide.on) { const O = garden.debug.octo, near = nearBy(O, 20), busy = !!(O.job || O.tidy) || garden.state.mode !== 'idle'; if (near > 0) most('octopus', busy ? 0.65 + 0.35 * near : 0.6 * near, O); } // the octopus's marimba: busier at work, silent while he hides
    if (sand) { const P = sand.debug.circle.object.position; most('puffer', nearBy(P, 14), P); } // the puffer's squeezebox, only near the circle he ploughs
    for (const m of foes.mines) if (m.alive) most('drifter', nearBy(m.pos, 14));
    for (const h of foes.hooks) most('hook', nearBy(h, 14));
    if (guard && !guard.done) most(guard.kind, nearBy(guard.pos, 30));
    if (mason && !mason.done) most('mason', nearBy(mason.worldPos, 30)); // the Mason on the Workbench: his clay pots
    if (benched && !benched.done) most('lamplighter', nearBy(benched.pos, 30)); // the benched Lamplighter, brought by the Workbench: his celesta
    if (sum) most('sum', sum.state.awake ? 1 : 0.35 * nearBy(world.hall, 40));
    bloom?.cast(most, nearBy);
    kelp?.cast(most, nearBy);
    barra?.cast(most, nearBy);
    return c;
  }
  // Where this band's keeper is, for the band to carry it from afar and place it left or right (FAR in music.js): its nearest copy across
  // the band's repeating edge, from the fish, against the way the camera looks on the level (the fish's heading if it looks straight down).
  const earDir = new THREE.Vector3();
  // where a point is from the fish, against the way the camera looks on the level: { d, side, ahead }, as keeperAt says it
  function earOf(pos) {
    const dx = wrapD(pos.x - rig.pos.x), dz = wrapD(pos.z - rig.pos.z);
    camera.getWorldDirection(earDir); let fx = earDir.x, fz = earDir.z; const l = Math.hypot(fx, fz);
    if (l < 0.05) { fx = Math.sin(rig.yaw); fz = Math.cos(rig.yaw); } else { fx /= l; fz /= l; }
    return { d: Math.hypot(dx, dz), side: -dx * fz + dz * fx, ahead: dx * fx + dz * fz };
  }
  // for the band: where each creature that is heard from its side is (music.js PLACE), from what castNear found
  function castPlaces() { const o = {}; for (const [id, p] of Object.entries(castAt)) o[id] = earOf(p); return o; }
  function keeperAt() {
    let who = guard && !guard.done ? { kind: guard.kind, pos: guard.pos } : null; // the band's keeper, or the Workbench's Mason if he is nearer
    if (mason && !mason.done) { const mp = mason.worldPos; if (!who || Math.hypot(wrapD(mp.x - rig.pos.x), wrapD(mp.z - rig.pos.z)) < Math.hypot(wrapD(who.pos.x - rig.pos.x), wrapD(who.pos.z - rig.pos.z))) who = { kind: 'mason', pos: mp }; }
    if (!who) return null;
    return { id: who.kind, ...earOf(who.pos) };
  }
  function nowPlaying(dt) { // what the band is playing, for whoever is tuning it
    nowT -= dt;
    if (nowT > 0 || !$('drawer').classList.contains('open')) return;
    nowT = 0.3;
    const d = music.describe();
    $('music-now').textContent = music.muted ? 'Sound is off.' : d ? `Now: ${d.mood}, in ${d.key}. ${d.bpm} bpm, energy ${Math.round(d.energy * 100)}%, intensity ${Math.round(d.intensity * 100)}%.${d.sitting.length ? ` Sitting in: ${d.sitting.join(', ')}.` : ''}` : 'Press any key or click to start the sound.';
    $('energy-live').style.width = `${Math.round(music.energy * 100)}%`;
  }
  let titleAside = false; // (review polish)
  function hud(dt) {
    { // (review polish) the band's title steps aside while a keeper is being fought, so its beads (drawn over its back) never sit on the words
      gc.dt = dt; // (the garden's cards: their changes between cards and panel wait in the dive's own time)
      const k = guard && !guard.done && world.wrap ? Math.hypot(world.wrap(rig.pos.x - guard.pos.x), world.wrap(rig.pos.z - guard.pos.z)) : 1e9;
      titleAside = k < (titleAside ? 30 : 26); // a little wider to come back than to go, so it does not blink at the edge
      const el = document.querySelector('.lettering.where'); if (el && el.classList.contains('aside') !== titleAside) el.classList.toggle('aside', titleAside);
    }
    // hints, one at a time
    if (showing) upT += dt;
    if (showing && !showing.while && !cannotRead()) hintT -= dt; // a notice's clock, stopped while the player cannot read
    if (showing?.while && !showing.while()) hintT = Math.min(hintT, 0); // (review polish) its moment is over: take it down
    if (cutIn && upT >= CARD.least) { cutIn = false; cut(null); } // a card that waited for this one's `least` s cuts in now
    if (showing?.how === 'lesson' && upT >= CARD.yieldAfter && hintQueue.some((q) => !q.back)) { hintQueue.push({ ...showing, back: true }); hintT = 0; } // a lesson long up steps behind what waits
    while (hintT <= 0 && hintQueue[0]?.while && !hintQueue[0].while()) { const q = hintQueue.shift(); if (!q.back) unsay(q.id); } // (review polish) its moment ended before its turn: not said
    if (hintT <= 0) {
      const next = hintQueue.shift();
      const el = $('toast');
      if (next) { showing = next; showHint(next); hintT = hintHold = next.hold; upT = 0; cutIn = false; logSaid(next); } // (a card that was waiting to cut in has come up in its turn: nothing waits now)
      else if (showing) { showing = null; el.classList.remove('on'); }
    }
    $('toast').style.setProperty('--left', (showing?.while ? 1 : clamp(hintT / hintHold, 0, 1)).toFixed(3));
    $('toast').classList.toggle('held', !!showing?.while);
    if (cardT > 0) { cardT -= dt; if (cardT <= 0) $('card').classList.remove('on'); }
    nowPlaying(dt);
    // the plate's scale bar is the health bar, drawn as shell slots (lengthtrack.js); over an open rift its dark end is what the rift will take
    growDots.step(dt); // (small4) the dots in flight, if any
    track.update(dt, { segs: run.segs, food: run.segs >= MAX_SEGS ? 0 : run.food / growCost(run.segs, mods.food), toll: tollHere(), low: run.segs <= MIN_SEGS + 2, shells: run.shells, metres: bodyMetres() });
    $('btn-shed').disabled = run.segs - shedN() < MIN_SEGS;
    if (tc.on) { const tired = run.dashCool > 0 || (run.hunted > 0 && run.stamina < STAMINA.dash); if (tired !== dashTired) { dashTired = tired; $('btn-dash').classList.toggle('cool', tired); } } // the Dash button reads tired while a dash would not go (touch.js)
    // marker to the rift or the palace, or to whatever the nursery is teaching. No player sees it (George: 'the player should explore everything on their
    // own'): it is a testing tool, 'Show the marker to the rift', for the people building the game
    prompt();
    goalEl.hidden = !devSee.marker;
    const w = stage.clientWidth, h = stage.clientHeight;
    if (devSee.marker) {
    const lesson = tutTarget(), g = lesson || world.goal;
    const dx = wrapD(g.x - rig.pos.x), dz = wrapD(g.z - rig.pos.z), dist = Math.hypot(dx, dz);
    proj.set(rig.pos.x + dx, g.y + 1.5, rig.pos.z + dz).project(camera);
    const behind = proj.z > 1;
    let sx = (proj.x * 0.5 + 0.5) * w, sy = (-proj.y * 0.5 + 0.5) * h;
    if (behind) { sx = w - sx; sy = h - sy; }
    clearT -= dt;
    if (clearT <= 0) { clearT = 0.5; clearTop = document.querySelector('.where').getBoundingClientRect().bottom - stage.getBoundingClientRect().top + 26; } // keep the marker below the lettering
    const mx = 64, top = clearTop, bottom = 150;
    const inside = !behind && sx > mx && sx < w - mx && sy > top && sy < h - bottom;
    let ang = -90;
    if (!inside) {
      const cx = w / 2, cy = (top + h - bottom) / 2, vx = sx - cx, vy = sy - cy;
      const k = Math.min((w / 2 - mx) / Math.max(Math.abs(vx), 1e-3), ((h - bottom - top) / 2) / Math.max(Math.abs(vy), 1e-3));
      sx = cx + vx * k; sy = cy + vy * k;
      ang = (Math.atan2(vy, vx) * 180) / Math.PI;
    }
    goalEl.style.transform = `translate(${sx.toFixed(1)}px, ${sy.toFixed(1)}px)`;
    goalArrow.style.transform = `rotate(${ang.toFixed(1)}deg)`;
    goalEl.classList.toggle('here', inside);
    goalLabel.textContent = `${lesson ? lesson.label : g.kind === 'palace' ? 'the palace' : 'the rift'} · ${Math.round(dist)} m`;
    }
    // stamina: a ring by the head, there only while it matters
    const showRing = run.state === 'play' && (run.stamina < 0.995 || run.hunted > 0);
    staminaEl.classList.toggle('on', showRing); staminaEl.classList.toggle('low', run.winded);
    if (showRing) {
      proj.copy(rig.pos).project(camera);
      staminaEl.style.transform = `translate(${((proj.x * 0.5 + 0.5) * w + 20).toFixed(1)}px, ${((-proj.y * 0.5 + 0.5) * h - 50).toFixed(1)}px)`;
      staminaArc.style.strokeDashoffset = (100 * (1 - run.stamina)).toFixed(1);
    }
  }

  // ---------------------------------------------------------------- input
  const keys = new Set();
  // keys pressed since the dive last read its input (`readInput`): a key pressed and let go between two reads, or while the dive is held
  // still (run.freeze: a bite, a ram, a catch), still counts as down for one read, so a tap is never eaten. `latch`: the same for what is
  // read by holding (the mouse's dash button, a controller's, the touch Dash) while the dive is held still
  const struck = new Set(), latch = { sprint: false, wrap: false };
  const held = { rise: false, dive: false, dash: false, wrap: false };
  let dashTired = false;
  let wasSprint = false;
  const pointers = new Map(); // pointerId → { x, y, button }
  let steerId = null, mouseId = null, gesture = null;
  // The mouse as a camera, in the adventure controls. `locked` is the browser's pointer lock. `free` is the
  // stand-in when the page is not allowed to lock: the view follows the pointer while it moves over the water.
  const look = { locked: false, free: false, ever: false, mine: false, over: false, mx: 0, buttons: 0 };
  const ui = store.get('oarfish.ui', {});
  const fp = store.get('oarfish.feel', {});
  let paused = false, pausedAt = 0, fsMine = false, side = 1, wasWrap = false, navY = 0, padText = null, padGreeted = false, newT = 0;
  const ended = () => run.state === 'won'; // (the descent: a death is a short way back to the nest, not an end)
  // going quiet: while the dive is paused nothing in the picture moves, so it is drawn once and left standing. It is drawn again when anything is pressed, clicked or changed,
  // and once a second in case. An end card left alone for a while goes the same way, until somebody comes back.
  const QUIET = { after: 0.35, beat: 1, away: 90 };
  let drawUntil = 0, drewAt = 0, owed = 0, touchedAt = performance.now();
  const touched = () => { touchedAt = performance.now(); };
  const stir = () => { touchedAt = performance.now(); drawUntil = touchedAt + QUIET.after * 1000; owed = 3; }; // a few frames at the least, however long the thing that was pressed takes
  for (const type of ['pointermove', 'wheel']) window.addEventListener(type, touched, { capture: true, passive: true });
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'keyup', 'click', 'input', 'change']) window.addEventListener(type, stir, { capture: true, passive: true });
  // a lighter picture, for a machine that runs hot: off unless it is asked for. One pixel to a point of the screen and not two, a shadow map of half the size,
  // and no more than about sixty frames a second on a screen that would show more
  const light = { on: false, gap: 12.5 };
  function setLight(on, keep = true) {
    light.on = on; crater.setLight(on); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, on ? 1 : 2));
    const size = on ? 1024 : 2048; if (sun.shadow.mapSize.x !== size) { sun.shadow.mapSize.set(size, size); if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; } }
    if (keep) { fp.light = on; store.set('oarfish.feel', fp); }
    stir();
  }
  // Left alone in the middle of a dive, the fish does not just hang there: after QUIET.away seconds it performs by itself, dances in place and short swims (figures.js),
  // unprotected: a hit counts as in play and gives it back, as any touch does. (Not while the page is being driven by a test, unless the test asks.)
  const adrift = createShow({ rig, run, world: () => world, guard: () => guard, sum: () => sum, foes: () => foes }), figures = (dt) => adrift.step(dt) || readInput(); // (hurt, it is given back that frame)
  // Places that ask the fish to stay put hold the show off while it is in one and the place still has something to give: a cleaning station's ring with the
  // whole body in it (the hunters come round a station at work and do not bite; the show would carry the fish out of the ring, `clear.station`), a goby's
  // burrow within its `near` that has fragments left, the puffer's finished circle while the head rests in it. Left there, it stays, as the player left it.
  const stayPut = () => {
    if (world.react?.stations?.some((st) => st.uses > 0 && (st.on || (st.whole?.share ?? 0) >= 1))) return true;
    const S = sand?.state, h = rig.snout; if (!S || !h) return false;
    if (S.burrows?.some((b) => b.given < SANDFLAT.burrow.per && Math.hypot(h.x - b.spot.x, h.z - b.spot.z) < SANDFLAT.burrow.near)) return true;
    return (S.circle?.calmT ?? 0) > 0; };
  const withOctopus = () => !!garden?.holds(); // the fish with the octopus in his garden: the idle show waits, as at a cleaning station
  // Creatures to look at, in the water beside the fish: whatever the library holds under "Not yet in the dive". None of them is in the dive: this is a testing
  // tool (the pause menu), there so that a model can be seen where it would live. Each is brought and taken away by its own button; none harms or is harmed.
  // The squid hovers, turning to watch the fish; every few seconds it jets, mantle first, to another place near by; crowded, it blanches and goes.
  // A jellyfish simply lives: it beats, and each beat really moves it; it sinks a little between beats, wanders, and keeps near the fish.
  const pets = {}, BRING = inOrder().filter((n) => n.bring); // the detailed creatures (npc.js marks them), those not in the dive and those that are
  // how each jelly lives. n: how many are brought; ring: how far from the fish it may wander before it turns back; push, drag: what a stroke gives it and what the
  // water takes; sink: how fast it sinks, left to itself; turn: how fast it comes round (radians a second), leg: how long it holds a heading, veer: how far it then turns;
  // high: the heights over the bed it keeps between; lean: how far its bell lies over when it climbs and when it lets itself down; moods: what it does, and for how long
  const LIVES = {
    moonjelly: { n: 6, ring: 6, push: 0.6, drag: 1.6, sink: 0.035, turn: 0.3, leg: 6, veer: 0.7, high: [2.2, 4.6], lean: [0.3, 1.05], moods: [['pulse', 8], ['drift', 5], ['pulse', 6], ['rest', 4]] },
    nettle: { n: 1, ring: 7, push: 1.25, drag: 1.3, sink: 0.05, turn: 0.32, leg: 8, veer: 0.6, high: [3.6, 6], lean: [0.6, 1.3], moods: [['pulse', 12], ['drift', 4], ['pulse', 8], ['fish', 8]] },
    helmetjelly: { n: 1, ring: 6, push: 0.55, drag: 1.5, sink: 0.03, turn: 0.25, leg: 7, veer: 0.6, high: [2.2, 4.4], lean: [0.25, 1.0], moods: [['pulse', 9], ['drift', 5], ['lit', 3.5], ['pulse', 6], ['reach', 4]] },
    boxjelly: { n: 1, ring: 9, push: 4.4, drag: 1.5, sink: 0.05, turn: 2.8, leg: 3.2, veer: 1.9, high: [2, 4.6], lean: [1.0, 1.4], moods: [['pulse', 10], ['drift', 3], ['pulse', 7], ['fish', 6]] },
  };
  const fracOf = (x) => x - Math.floor(x);
  function bring(id, on) {
    if (pets[id]) { if (pets[id].dispose) pets[id].dispose(); else for (const s of pets[id].list) { scene.remove(s.a.object); s.a.dispose(); } delete pets[id]; }
    if (!on || !BRING.some((n) => n.id === id)) return;
    if (SAND_PETS[id]) { pets[id] = bringSand(id, sandCtx); return; } // the creatures of the sand flat live as sandpets.js says
    const ahead = (d, up) => new THREE.Vector3(rig.pos.x + rig.forward.x * d, rig.pos.y + up, rig.pos.z + rig.forward.z * d), L = LIVES[id];
    if (!L) { const a = make(id); scene.add(a.object); pets[id] = { list: [{ id, a, pos: ahead(5, 1), to: new THREE.Vector3(), yaw: rig.yaw + Math.PI, mood: 'hover', t: 2.5, n: 1 }] }; return; } // the squid
    pets[id] = { list: Array.from({ length: L.n }, (_, i) => { const a = make(id), ph = i * 2.399, r = i ? 1.3 + 0.55 * i : 0, s = { id, a, i, ph, pos: ahead(5, 1.2 + (i % 3) * 0.5).add(new THREE.Vector3(Math.sin(ph) * r, 0, Math.cos(ph) * r)), vel: new THREE.Vector3(), yaw: rig.yaw + 1.2 + ph, head: rig.yaw + 1.2 + ph, tilt: 0.6, k: 0, mood: L.moods[0][0], t: L.moods[0][1] * (0.4 + 0.6 * fracOf(i * 0.37 + 0.2)), leg: L.leg * fracOf(i * 0.53 + 0.4), n: i };
      scene.add(a.object); a.rig.pose.q = fracOf(i * 0.37); return s; }) }; // (no two of a group beat together)
  }
  const sandCtx = { make, scene, rig, wrapD, get world() { return world; }, get time() { return run.time; } };
  const bringSquid = (on) => bring('squid', on);
  function squidStep(dt, s) {
    const p = s.pos, dx = wrapD(rig.pos.x - p.x), dz = wrapD(rig.pos.z - p.z), far = Math.hypot(dx, dz), turn = (a, rate) => { s.yaw += clamp(Math.atan2(Math.sin(a - s.yaw), Math.cos(a - s.yaw)), -rate * dt, rate * dt); };
    if (far > 34) { p.set(rig.pos.x + rig.forward.x * 6, rig.pos.y + 1, rig.pos.z + rig.forward.z * 6); s.mood = 'hover'; s.t = 2; } // the fish has gone a long way, or down a rift: it is there again
    s.t -= dt;
    const leave = (away) => { s.n++; const a = away ? Math.atan2(-dx, -dz) + Math.sin(s.n * 2.4) * 0.7 : s.n * 2.4, r = away ? 9 : 5 + (s.n % 3) * 2, x = (away ? p.x : rig.pos.x) + Math.sin(a) * r, z = (away ? p.z : rig.pos.z) + Math.cos(a) * r;
      s.to.set(x, world.height(x, z) + 2.4 + (s.n % 4) * 1.1, z); s.mood = 'jet'; s.t = 4; };
    if (s.mood === 'hover') { turn(Math.atan2(dx, dz), 1.2); p.y += Math.sin(run.time * 0.9) * 0.12 * dt; if (far < 2.6 && Math.abs(rig.pos.y - p.y) < 2.5) { s.mood = 'alarm'; s.t = 0.7; } else if (s.t <= 0) leave(false); }
    else if (s.mood === 'alarm') { turn(Math.atan2(dx, dz), 3); if (s.t <= 0) leave(true); }
    else { const tx = wrapD(s.to.x - p.x), ty = s.to.y - p.y, tz = wrapD(s.to.z - p.z), d = Math.hypot(tx, ty, tz); turn(Math.atan2(-tx, -tz), 4); // its arms point back the way it came
      if (d < 0.6 || s.t <= 0) { s.mood = 'hover'; s.t = 3 + (s.n % 3); } else { const v = Math.min(4.2, d * 2 + 0.6) * dt / d; p.x += tx * v; p.y += ty * v; p.z += tz * v; } }
    p.y = Math.max(p.y, world.height(p.x, p.z) + 1.2);
    const X = rig.pos.x - wrapD(rig.pos.x - p.x), Z = rig.pos.z - wrapD(rig.pos.z - p.z); p.x = X; p.z = Z; // the nearest copy of the world to the fish
    s.a.rig.update(dt, { x: p.x, y: p.y, z: p.z, yaw: s.yaw, pitch: 0, mood: s.mood, rate: 1.2 });
  }
  function jellyStep(dt, s) {
    const L = LIVES[s.id], p = s.pos, v = s.vel, dx = wrapD(rig.pos.x - p.x), dz = wrapD(rig.pos.z - p.z), far = Math.hypot(dx, dz);
    if (far > 34) { const r = 5 + s.i * 0.8; p.set(rig.pos.x + rig.forward.x * 6 + Math.sin(s.ph) * r * 0.4, rig.pos.y + 1.2, rig.pos.z + rig.forward.z * 6 + Math.cos(s.ph) * r * 0.4); v.set(0, 0, 0); } // the fish has gone a long way, or down a rift: it is there again
    if ((s.t -= dt) <= 0) { s.k = (s.k + 1) % L.moods.length; s.mood = L.moods[s.k][0]; s.t = L.moods[s.k][1] * (0.8 + 0.4 * fracOf(++s.n * 0.37)); }
    // where it is headed: it holds a heading for a while and then takes another; gone too far from the fish, it turns back toward it
    if ((s.leg -= dt) <= 0) { s.leg = L.leg * (0.7 + 0.6 * fracOf(++s.n * 0.61)); s.head = far > L.ring ? Math.atan2(dx, dz) + (fracOf(s.n * 0.29) - 0.5) : s.head + (s.n % 2 ? 1 : -1) * L.veer * (0.5 + fracOf(s.n * 0.47)); }
    s.yaw += clamp(wrapPi(s.head - s.yaw), -L.turn * dt, L.turn * dt);
    // how it lies: beating, it leans up to climb and lies over to go level, between the two heights it keeps; drifting, it rights itself; the box jelly, fishing, tips right over
    const bed = world.height(p.x, p.z), h = p.y - bed, want = (L.high[0] + L.high[1]) / 2 + ((L.high[1] - L.high[0]) / 2) * Math.sin(run.time * 0.13 + s.ph * 2);
    const lean = s.mood === 'pulse' ? lerp(L.lean[0], L.lean[1], clamp((h - want) / 1.6 + 0.6, 0, 1)) : s.mood === 'fish' && s.id === 'boxjelly' ? 2.75 : 0.12 + 0.1 * Math.sin(run.time * 0.4 + s.ph);
    s.tilt = damp(s.tilt, lean, s.id === 'boxjelly' ? 2.2 : 0.7, dt);
    // a stroke pushes it the way the top of its bell points; the water slows it; left to itself it sinks
    // (drifting, it beats gently, and when it has risen over the height it wants it stops beating and lets itself down)
    if (s.mood === 'pulse') s.idle = false; else if (h > want + 0.5) s.idle = true; else if (h < want - 0.2) s.idle = false;
    const T = s.a.rig.pose.thrust * L.push * (s.mood === 'pulse' ? 1 : 0.45), st = Math.sin(s.tilt);
    v.x += (Math.sin(s.yaw) * st * T - v.x * L.drag) * dt; v.y += (Math.cos(s.tilt) * T - (v.y + L.sink) * L.drag) * dt; v.z += (Math.cos(s.yaw) * st * T - v.z * L.drag) * dt;
    p.addScaledVector(v, dt); if (p.y < bed + 1.1) { p.y = bed + 1.1; v.y = Math.max(0, v.y); }
    p.x = rig.pos.x - wrapD(rig.pos.x - p.x); p.z = rig.pos.z - wrapD(rig.pos.z - p.z); // the nearest copy of the world to the fish
    s.a.rig.update(dt, { x: p.x, y: p.y, z: p.z, yaw: s.yaw, tilt: s.tilt, mood: s.mood, rate: s.idle ? 0 : undefined });
  }
  function petStep(dt) { for (const id in pets) { if (pets[id].step) { pets[id].step(dt); continue; } for (const s of pets[id].list) (LIVES[id] ? jellyStep : squidStep)(dt, s); } }
  const still = () => !window.__hold && (paused || (ended() && run.stateT > QUIET.away && performance.now() - touchedAt > QUIET.away * 1000));
  const lookK = () => Math.pow(4, feel.look - 0.5); // the Look speed slider: half speed to double
  // A captured mouse now and then reports one absurd movement: a known fault of Chrome-family browsers, hundreds or thousands of pixels in a single
  // event, which at 0.0028 rad a pixel is most of a half turn in one frame (George, 28 Nov: 'feels like full 180 on a single frame'). What a hand
  // does is never one lone giant step between small ones, so that is what is thrown away, and nothing else: a hard flick grows over several events
  // and passes, and the movement saved up over a stalled frame (events `flow` ms apart or more) passes whole.
  //   raw, rawJump   where the browser gives the raw events folded into one (getCoalescedEvents): a raw event over `raw` px and `rawJump` times its neighbours is dropped
  //   least, jump    where it does not: an event over `least` px and `jump` times the recent ones, with events flowing, is held one event; if the next
  //                  is small again it was the fault and is dropped, and if the movement goes on (`goes` of it) both are used
  const MOUSE = { raw: 250, rawJump: 5, least: 500, jump: 8, goes: 0.25, flow: 40, calm: 0.3 };
  const mouse = { avg: 0, lastRaw: 0, at: 0, held: null, dropped: 0, biggest: 0 };
  const mouseDrop = (m) => { mouse.dropped++; mouse.biggest = Math.max(mouse.biggest, m); };
  function mouseTurn(e) {
    let dx = e.movementX || 0, dy = e.movementY || 0;
    const dt = e.timeStamp - mouse.at; mouse.at = e.timeStamp;
    const C = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    if (C.length > 1 && Math.abs(C.reduce((a, c) => a + (c.movementX || 0), 0) - dx) < 2 && Math.abs(C.reduce((a, c) => a + (c.movementY || 0), 0) - dy) < 2) { // the raw events, where they add up to the event (some browsers leave them empty)
      const M = C.map((c) => Math.hypot(c.movementX || 0, c.movementY || 0)); let sx = 0, sy = 0;
      C.forEach((c, i) => { const near = Math.max(i ? M[i - 1] : mouse.lastRaw, i < C.length - 1 ? M[i + 1] : 0, 10);
        if (M[i] > MOUSE.raw && M[i] > MOUSE.rawJump * near) mouseDrop(M[i]); else { sx += c.movementX || 0; sy += c.movementY || 0; } });
      mouse.lastRaw = M[M.length - 1]; mouse.held = null; mouse.avg += (Math.hypot(sx, sy) - mouse.avg) * MOUSE.calm; return [sx, sy];
    }
    const m = Math.hypot(dx, dy);
    if (mouse.held) { const h = mouse.held; mouse.held = null; if (m >= h.m * MOUSE.goes) { dx += h.dx; dy += h.dy; } else mouseDrop(h.m); } // the one held back: used if the movement goes on, dropped if it stood alone
    else if (m > MOUSE.least && m > MOUSE.jump * Math.max(mouse.avg, 8) && dt < MOUSE.flow) { mouse.held = { dx, dy, m }; return [0, 0]; }
    mouse.lastRaw = m; mouse.avg += (m - mouse.avg) * MOUSE.calm; return [dx, dy];
  }
  function turnView(dx, dy, kx, ky = kx * 0.85) {
    if (cine()) return; // the endings hold the camera
    const y0 = cam.yaw, p0 = cam.pitch;
    cam.yaw -= dx * kx * lookK();
    cam.pitch = clamp(cam.pitch + dy * ky * lookK(), VIEW[feel.mode].low, 1.4);
    cam.ease = null; if (arriveLook.t > 0.4) arriveLook.t = 0.4; // (the beat on the nest lets go, quickly and softly)
    if (tut.look === 1 || tut.look === 2) { tut.yaw += cam.yaw - y0; tut.pitch += cam.pitch - p0; } // the camera lesson: how far the player has turned the view
  }
  const behind = (pitch = cam.pitch) => { cam.ease = { yaw: rig.yaw + Math.PI, pitch, t: 1 }; };

  // --- the key list, written for whatever is in the player's hands
  const K = (...ks) => ks.map((k) => `<kbd>${k}</kbd>`).join('');
  const row = (...parts) => { let h = ''; for (let i = 0; i < parts.length; i += 2) h += `<span class="pair">${parts[i]}<span>${parts[i + 1]}</span></span>`; return `<li class="key">${h}</li>`; }; // key caps, then what they do
  function legend() {
    if (dev === 'pad') return row(K('Left stick'), 'steer', K(pb('sprint')), 'dash, hold to sprint') + row(K(pb('wrap')), 'wrap, or coil', K(pb('sprint')), 'tight') + row(K(pb('rise')), 'rise', K(pb('dive')), 'dive') + row(K(pb('oarL'), pb('oarR')), 'oars: in turn, on the beat') + row(K(pb('shed')), 'shed tail as bait', K(pb('interact')), 'trade or bribe') + row(K(pb('pause')), 'pause', K(pb('hide')), 'hide this')
      + `<li class="note">The right stick looks around; ${pb('behind')} brings the view behind you. ${pb('zoomIn')} and ${pb('zoomOut')} zoom.</li>`;
    if (touch) return `<li class="note">${TOUCH.words.lookLine(thumb(false))} The first finger on the water swims if it lands on the ${thumb(false) === 'Left thumb' ? 'left' : 'right'} side, and looks if it lands on the other. Wrap held beside a swarm wraps round it. A button to trade or bribe shows by the others while something is in reach.</li>`;
    return row(K(kb('up'), kb('left'), kb('down'), kb('right')), 'steer', K(kb('sprint')), 'dash, hold to sprint') + row(K(kb('wrapL'), kb('wrapR')), 'wrap, or coil', K(kb('sprint')), 'tight') + row(K(kb('rise')), 'rise', K(kb('dive')), 'dive') + row(K(kb('oarL'), kb('oarR')), 'oars: in turn, on the beat') + row(K(kb('shed')), 'shed tail as bait', K(kb('interact')), 'trade or bribe') + row(K(kb('pause')), 'pause', K(kb('full')), 'full screen', K(kb('hide')), 'hide this')
      + (feel.mode === 'look' ? `<li class="note">The mouse turns the view${look.locked || look.free ? '' : ': click the water to take it'}. Tilt the view up or down and the fish swims that way. Left button wraps, right button dashes and sprints, scroll zooms. On a trackpad a click with two fingers down is the right button; ${kb('wrapL')} and ${kb('wrapR')} wrap from the keys. ${kb('view')} goes back to pointing.</li>`
        : `<li class="note">Mouse: drag with the left button to look around. Hold both buttons to swim where you look, up and down too. Hold the right one to swim to the pointer. Scroll zooms. ${kb('view')} switches to the adventure camera.</li>`);
  }
  function renderLegend() { const h = legend(); $('keys').innerHTML = h; $('pause-keys').innerHTML = h; }
  function setDev(d) {
    if (dev === d) return;
    dev = d; stage.dataset.dev = d; renderLegend();
    if (d === 'pad' && !padGreeted) { padGreeted = true; if (!paused) tell(tut.on ? `${pad.title()} found.` : `${pad.title()} found. Hold ${pb('wrap')} and swim round a swarm to wrap it.`, tut.on ? 3 : 6); } // (in the nursery the wrap is taught at the swarms, not named before it)
  }

  // --- the two sets of controls
  function showMode() {
    $('mode-point').setAttribute('aria-pressed', String(feel.mode === 'point')); $('mode-look').setAttribute('aria-pressed', String(feel.mode === 'look'));
    $('mode-note').textContent = feel.mode === 'point' ? 'Drag with the left mouse button to look around. Hold both buttons and the fish swims where you look; hold the right one alone and it swims to the pointer. The view stays high, as on the plate.'
      : look.free ? 'The keys swim and the mouse turns the view. This page was not allowed to capture the mouse, so the view follows it while it moves over the water, and keeps turning while it rests at the left or right edge. Tilt the view up or down and the fish swims that way.'
        : 'The keys swim and the mouse turns the view, with no button held. Tilt the view up or down and the fish swims that way. Click the water to hand the mouse to the game. Esc takes it back and pauses.';
  }
  function setMode(m, quiet) {
    if (touch || m !== 'look') m = 'point';
    const changed = feel.mode !== m;
    feel.mode = m; fp.mode = m; store.set('oarfish.feel', fp);
    stage.dataset.mode = m;
    if (changed && m === 'look') { cam.plate = cam.pitch; behind(LOOK_LEVEL); }
    if (changed && m === 'point') {
      if (look.locked) { look.mine = true; document.exitPointerLock?.(); }
      look.buttons = 0;
      cam.ease = { yaw: cam.yaw, pitch: cam.plate ?? 0.56, t: 1 }; // back up to the angle the plate view was left at
    }
    showMode(); renderLegend();
    if (changed && !quiet && !paused) tell(m === 'point' ? 'Point and swim: drag to look; hold both mouse buttons to swim that way.' : look.free ? 'Adventure camera: the mouse turns the view.' : 'Adventure camera: click the water, then the mouse turns the view.', 5);
  }
  // ask the browser to hand the mouse to the game. Browsers only allow it from a real click
  function grab(fromClick) {
    if (feel.mode !== 'look' || touch || document.pointerLockElement === canvas) return;
    const refused = () => { if (fromClick && !look.ever && !look.free) { look.free = true; showMode(); renderLegend(); } };
    if (!canvas.requestPointerLock) return refused();
    try { const p = canvas.requestPointerLock(); if (p?.catch) p.catch(refused); } catch { refused(); }
  }
  document.addEventListener('pointerlockerror', () => { if (feel.mode === 'look' && !look.ever && !look.free) { look.free = true; showMode(); renderLegend(); } });
  document.addEventListener('pointerlockchange', () => {
    const was = look.locked;
    look.locked = document.pointerLockElement === canvas;
    if (look.locked) { look.ever = true; look.free = false; }
    else if (was) { // Esc, or the browser took the mouse back: that is a pause
      look.buttons = 0;
      if (!look.mine && !paused && !ended()) setPaused(true);
    }
    look.mine = false;
    showMode(); renderLegend();
  });

  // --- pause, full screen, hiding the help
  function setPaused(on) {
    if (on === paused || (on && ended())) return;
    paused = on; pausedAt = performance.now(); stir();
    stage.classList.toggle('paused', on); $('pause').classList.toggle('on', on);
    $('btn-pause').setAttribute('aria-pressed', String(on)); $('btn-pause').setAttribute('aria-label', on ? 'Resume' : 'Pause');
    music.duck(on ? 0.5 : 1);
    keys.clear(); struck.clear(); latch.sprint = latch.wrap = false; held.rise = held.dive = held.dash = held.wrap = false; look.buttons = 0; steerId = null; pointers.clear(); gesture = null; tc.reset();
    newDive(false); $('pause-msg').textContent = ''; openBinds(false); openNote(false);
    if (on) {
      if (look.locked) { look.mine = true; document.exitPointerLock?.(); }
      showMode(); renderLegend(); showDev();
      $('btn-resume').focus({ preventScroll: true });
    } else {
      if ($('pause').contains(document.activeElement)) document.activeElement.blur();
      if (!ui.full) closeDrawer();
    }
  }
  const fsOn = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  const note = (text) => { if (paused) $('pause-msg').textContent = text; else tell(text, 5); };
  function fullscreen(real = true) {
    if (fsOn()) { fsMine = true; (document.exitFullscreen || document.webkitExitFullscreen)?.call(document)?.catch?.(() => {}); return; }
    if (!real) return note('Press F for full screen. The browser needs a key or a click.');
    const no = () => note('Full screen is not available here.');
    try {
      const el = document.documentElement, req = el.requestFullscreen || el.webkitRequestFullscreen; // (an iPad's Safari before 16.4 has only the webkit name; an iPhone has neither)
      if (!req) return no();
      const p = Promise.resolve(req.call(el, { navigationUI: 'hide' }));
      // with Esc handed to the page, Esc pauses and the dive stays full screen; where that is refused, Esc leaves full screen as usual.
      // On a touch screen it also asks to stay on its side (Android's Chrome allows it in full screen; refused quietly elsewhere)
      p.then(() => { navigator.keyboard?.lock?.(['Escape'])?.catch?.(() => {}); if (touch) screen.orientation?.lock?.('landscape')?.catch?.(() => {}); }).catch(no);
    } catch { no(); }
  }
  const fsChange = () => {
    const on = fsOn();
    for (const id of ['btn-fs', 'btn-full']) $(id).setAttribute('aria-pressed', String(on));
    $('btn-fs').setAttribute('aria-label', on ? 'Leave full screen' : 'Full screen');
    if (!on) { try { navigator.keyboard?.unlock?.(); } catch { /* nothing was locked */ } }
    if (!on && !fsMine && !paused && !ended()) setPaused(true); // Esc took the page out of full screen: it usually means pause
    fsMine = false;
  };
  document.addEventListener('fullscreenchange', fsChange);
  if (!('onfullscreenchange' in document)) document.addEventListener('webkitfullscreenchange', fsChange); // (Chrome sends both: only one is listened to)
  function closeDrawer() { $('drawer').classList.remove('open'); $('music-tab').setAttribute('aria-expanded', 'false'); }
  // Two views. The plain one is the game: the plate, the scale bar, the key prompts, the messages, and a way to pause.
  // The full one adds what is for looking things up and for tuning: the key list, the tuning drawer, the model tools.
  function setFull(on, quiet) {
    ui.full = !!on; delete ui.bare; store.set('oarfish.ui', ui); // `bare` was this setting the other way round, when the full view was the usual one
    stage.classList.toggle('full', ui.full);
    $('btn-keys').setAttribute('aria-pressed', String(ui.full)); // a switch on the leaf's Settings page: a pearl for on
    if (!ui.full && !paused) closeDrawer();
    if (!ui.full && !quiet && !paused) tell(dev === 'pad' ? `Keys and tools hidden. ${pb('hide')} brings them back.` : touch ? 'Keys and tools hidden.' : `Keys and tools hidden. ${kb('hide')} brings them back.`, 4);
  }
  function newDive(arm) { // leaving a dive takes two presses
    clearTimeout(newT);
    const b = $('btn-new');
    b.dataset.armed = arm ? '1' : ''; b.textContent = arm ? 'Wipe this descent? Press again' : 'New descent'; // (the descent: it forgets the save)
    if (arm) newT = setTimeout(() => newDive(false), 4000);
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) setPaused(true); else stir(); });

  // ---- key and button bindings. `binds` is what is in force; named sets of them are kept in this browser.
  const bindStore = store.get('oarfish.binds', {});
  if (!bindStore.presets || typeof bindStore.presets !== 'object') bindStore.presets = {};
  let binds = cleanBinds(bindStore.now || DEFAULT_BINDS), wait = null; // wait: the slot that is listening for a key or a button
  const saveBinds = () => { bindStore.now = binds; store.set('oarfish.binds', bindStore); };
  const kd = (a) => binds.keys[a].some((c) => keys.has(c) || struck.has(c)); // is a key for this action down (or was it pressed since the last read: `struck`)
  const pd = (a, min) => binds.pad[a] != null && pad.held(binds.pad[a], min);
  const pp = (a) => binds.pad[a] != null && pad.pressed(binds.pad[a]);
  const kb = (a) => keyName(binds.keys[a][0]) || 'an unset key'; // what to call it in a hint
  const pb = (a) => pad.name(binds.pad[a]) || 'an unset button';
  const actionOf = (code) => { for (const [a] of ACTIONS) if (binds.keys[a].includes(code)) return a; return null; };
  const sameBinds = (a, b) => JSON.stringify(cleanBinds(a)) === JSON.stringify(cleanBinds(b));
  function showBinds(msg) {
    const head = '<b>Action</b><b>Keyboard</b><b>Or</b><b>Controller</b>'; // the leaf sets the two key columns under one ruled head
    const f = document.activeElement?.closest?.('#bind-grid button'), keep = f ? `button[data-a="${f.dataset.a}"]${f.dataset.p ? '[data-p]' : `[data-k="${f.dataset.k}"]`}` : ''; // the grid is redrawn: keep the place
    $('bind-grid').innerHTML = head + ACTIONS.map(([a, label]) => {
      const slot = (i) => `<button type="button" data-a="${a}" data-k="${i}"${wait && wait.a === a && wait.k === i ? ' class="wait"' : ''}>${wait && wait.a === a && wait.k === i ? 'press a key' : keyName(binds.keys[a][i]) || '\u2013'}</button>`;
      const padSlot = STICK.has(a) ? '<span class="fixed">Left stick</span>' : `<button type="button" data-a="${a}" data-p="1"${wait && wait.a === a && wait.p ? ' class="wait"' : ''}>${wait && wait.a === a && wait.p ? 'press a button' : pad.name(binds.pad[a]) || '\u2013'}</button>`;
      return `<span>${label}</span>${slot(0)}${slot(1)}${padSlot}`;
    }).join('');
    if (keep) $('bind-grid').querySelector(keep)?.focus({ preventScroll: true });
    const names = Object.keys(bindStore.presets).sort(), sel = $('bind-preset');
    const current = sameBinds(binds, DEFAULT_BINDS) ? '' : names.find((n) => sameBinds(binds, bindStore.presets[n])) ?? '*';
    sel.innerHTML = `<option value="">The defaults</option>${names.map((n) => `<option value="${n.replace(/"/g, '&quot;')}">${n.replace(/</g, '&lt;')}</option>`).join('')}${current === '*' ? '<option value="*">Not saved yet</option>' : ''}`;
    sel.value = current;
    $('bind-delete').disabled = !current || current === '*';
    if (msg !== undefined) $('bind-msg').textContent = msg;
    renderLegend();
  }
  function setKey(a, k, code) { // put a key on an action, taking it off whatever had it
    let took = '';
    for (const [o, label] of ACTIONS) { const i = binds.keys[o].indexOf(code); if (i >= 0 && !(o === a && i === k)) { binds.keys[o].splice(i, 1); took = label; } }
    const list = binds.keys[a]; while (list.length < k) list.push(''); list[k] = code;
    binds.keys[a] = list.filter(Boolean);
    saveBinds();
    return took ? `${keyName(code)} was on \u201c${took}\u201d and has moved.` : '';
  }
  function setPad(a, i) {
    let took = '';
    for (const [o, label] of ACTIONS) if (!STICK.has(o) && o !== a && binds.pad[o] === i) { binds.pad[o] = null; took = label; }
    binds.pad[a] = i; saveBinds();
    return took ? `${pad.name(i)} was on \u201c${took}\u201d and has moved.` : '';
  }
  function openBinds(on) { wait = null; $('pause').classList.toggle('binding', on); if (on) { showBinds('Click a slot, then press the key or the button for it. Backspace empties a slot, Esc leaves it as it was.'); $('bind-back').focus({ preventScroll: true }); } }
  $('bind-grid').addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    wait = b.dataset.p ? { a: b.dataset.a, p: true } : { a: b.dataset.a, k: +b.dataset.k };
    showBinds(wait.p ? 'Press the controller button for it.' : 'Press the key for it.');
  });
  window.addEventListener('keydown', (e) => { // a slot is listening: this key is for it, not for the game
    if (!wait) return;
    e.preventDefault(); e.stopImmediatePropagation();
    const w = wait; wait = null;
    if (e.code === 'Escape') return showBinds('Left as it was.');
    if (e.code === 'Backspace' || e.code === 'Delete') { if (w.p) binds.pad[w.a] = null; else binds.keys[w.a].splice(w.k, 1); saveBinds(); return showBinds('Emptied.'); }
    if (w.p) return showBinds('That slot takes a controller button. Click it again and press one.');
    if (/^(Control|Alt|Meta|OS)/.test(e.code)) return showBinds('Ctrl, Alt and the system key cannot be used.');
    showBinds(setKey(w.a, Math.min(w.k, binds.keys[w.a].length), e.code));
  }, true);
  $('btn-binds').addEventListener('click', () => openBinds(true));
  // ---- feedback. With no key in FEEDBACK.key (feedback.js), nothing leaves the page by itself: the note is put on the clipboard, or handed to
  // the device's own share sheet, and the player sends it to whoever gave them the link. With the key, Send posts it to the maker by email
  // (feedback.js), and Copy and Share stay as a quiet second way. With it goes a few lines on how the dive went, which they can read first and leave out.
  function noteFacts() {
    const mins = (s) => (s < 90 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`), ua = navigator.userAgent;
    const browser = /Edg\//.test(ua) ? 'Edge' : /OPR\//.test(ua) ? 'Opera' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'a browser';
    const system = /iPhone|iPad|iPod/.test(ua) ? 'iOS' : /Android/.test(ua) ? 'Android' : /Mac OS X/.test(ua) ? 'macOS' : /Windows/.test(ua) ? 'Windows' : /Linux|CrOS/.test(ua) ? 'Linux' : 'an unknown system';
    const hands = dev === 'pad' ? `a controller (${pad.report()[0] || pad.title()})` : matchMedia('(pointer: coarse)').matches ? 'touch' : 'keyboard and mouse';
    const built = new Date(document.lastModified), when = Number.isNaN(+built) ? '' : ` · build of ${built.toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}`;
    return [
      `Band ${run.floor + 1} of ${FLOORS.length}, ${world.floor.name.replace(/^The /, 'the ')}: ${run.state === 'won' ? 'finished' : run.state === 'dead' ? 'died there' : 'still diving'}`,
      `This descent ${mins(Math.max(descent.time, run.time))}, ${descent.deaths === 1 ? '1 death' : `${descent.deaths} deaths`}; ${mins(session.played)} played this visit. Longest body ${(Math.max(run.longest, descent.longest) * 0.312 + 0.5).toFixed(1)} m, ${caughtAll()} caught`,
      `${feel.mode === 'look' ? 'Adventure camera' : 'Point and swim'}, ${hands}, ${ui.full ? 'keys and tools shown' : 'plain view'}`,
      `${browser} on ${system}, ${innerWidth}×${innerHeight}${session.clock > 2 ? `, ${Math.round(session.frames / session.clock)} frames a second` : ''}${when}`,
    ].join('\n');
  }
  const noteBody = () => `Oarfish dive: feedback\n\n${$('note-text').value.trim()}${$('note-facts').checked ? `\n\nHow the dive went\n${noteFacts()}` : ''}\n\n${location.origin}${location.pathname}`;
  function openNote(on) {
    if (on === fb.open) return;
    const p = $('pause'); fb.open = on;
    if (on) { fb.own = !paused; if (fb.own) p.classList.add('on'); $('note-facts-text').textContent = noteFacts(); $('note-msg').textContent = ''; $('note-out').hidden = true; $('note-share').hidden = typeof navigator.share !== 'function'; sender.open(); }
    else if (fb.own) p.classList.remove('on');
    p.classList.toggle('noting', on); p.scrollTop = 0;
    (on ? $('note-text') : fb.own ? $('btn-again') : $('btn-note')).focus({ preventScroll: true });
  }
  const noteReady = () => { if ($('note-text').value.trim()) return true; $('note-msg').textContent = 'Write a line first, even a short one.'; $('note-text').focus({ preventScroll: true }); return false; };
  const noteByHand = (text, why) => { const o = $('note-out'); o.hidden = false; o.value = text; o.focus({ preventScroll: true }); o.select(); $('note-msg').textContent = `${why} The whole note is in the box below, selected: copy it from there.`; };
  // Send (feedback.js): what is sent is what the sheet shows: the note, the facts as the box shows them when it is ticked, the build and the address
  const sender = createSender({ $, ready: noteReady, facts: () => ($('note-facts').checked ? $('note-facts-text').textContent : ''),
    build: () => buildName() || (() => { const d = new Date(document.lastModified); return Number.isNaN(+d) ? 'not named' : `not named; the page is of ${d.toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}`; })(), page: () => `${location.origin}${location.pathname}` });
  $('btn-note').addEventListener('click', () => openNote(true));
  $('btn-note-end').addEventListener('click', () => openNote(true));
  $('note-back').addEventListener('click', () => openNote(false));
  $('note-facts').addEventListener('change', () => { $('note-out').hidden = true; });
  $('note-copy').addEventListener('click', async () => {
    if (!noteReady()) return;
    const text = noteBody();
    try { await navigator.clipboard.writeText(text); $('note-out').hidden = true; $('note-msg').textContent = 'Copied. Paste it into a message to whoever sent you the link.'; }
    catch { noteByHand(text, 'Copying was blocked here.'); }
  });
  $('note-share').addEventListener('click', async () => {
    if (!noteReady()) return;
    const text = noteBody();
    try { await navigator.share({ title: 'Oarfish dive: feedback', text }); $('note-msg').textContent = 'Handed over. Thank you.'; }
    catch (e) { if (e?.name !== 'AbortError') noteByHand(text, 'Sharing was refused here.'); }
  });
  $('bind-back').addEventListener('click', () => { openBinds(false); $('btn-resume').focus({ preventScroll: true }); });
  $('bind-reset').addEventListener('click', () => { binds = cleanBinds(DEFAULT_BINDS); saveBinds(); showBinds('Back to the defaults.'); });
  $('bind-preset').addEventListener('change', (e) => {
    const n = e.target.value;
    if (n === '*') return;
    binds = cleanBinds(n ? bindStore.presets[n] : DEFAULT_BINDS); saveBinds(); showBinds(n ? `Using \u201c${n}\u201d.` : 'Back to the defaults.');
  });
  $('bind-save').addEventListener('click', () => {
    const sel = $('bind-preset').value, n = $('bind-name').value.trim() || (sel && sel !== '*' ? sel : '');
    if (!n) return showBinds('Type a name for this set first.');
    bindStore.presets[n] = cleanBinds(binds); saveBinds(); $('bind-name').value = '';
    showBinds(`Saved as \u201c${n}\u201d in this browser.`);
  });
  $('bind-delete').addEventListener('click', () => { const n = $('bind-preset').value; if (!n || n === '*') return; delete bindStore.presets[n]; saveBinds(); showBinds(`Deleted \u201c${n}\u201d. The keys stay as they are until you change them.`); });

  const typing = (e) => ['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target?.tagName);
  window.addEventListener('keydown', (e) => {
    if (restart) return; // (perf2: a new descent is being made behind the water, for a few frames: its keys wait)
    if (lib.isOpen) { // the library has the keyboard while it is open
      if (e.code === 'Escape') { e.preventDefault(); lib.close(); } else if ((e.code === 'ArrowDown' || e.code === 'ArrowUp') && !typing(e)) { e.preventDefault(); lib.step(e.code === 'ArrowDown' ? 1 : -1); }
      return;
    }
    if (fb.open) { if (e.code === 'Escape') { e.preventDefault(); openNote(false); } return; } // so has the feedback sheet
    music.unlock();
    if (e.metaKey || e.ctrlKey || e.altKey || (typing(e) && e.target.type !== 'range' && e.target.type !== 'checkbox')) return; // text being typed is not for the game
    setDev('keys');
    if (ended() && (e.code === 'Enter' || e.code === 'KeyR')) { e.preventDefault(); newDescentCalm(); grab(true); return; } // by key as by the button: the mouse, given back at the end, is taken again
    const act = actionOf(e.code);
    if (act === 'pause' || e.code === 'Escape') { // Esc always pauses, whatever else is bound
      if (e.repeat || ended()) return;
      e.preventDefault();
      // Esc can arrive just after the browser has already released the mouse and paused the dive: do not undo that
      if (paused && performance.now() - pausedAt < 350) return;
      setPaused(!paused);
      if (!paused && look.ever) grab(false);
      return;
    }
    if (!e.repeat && act === 'full') { e.preventDefault(); return fullscreen(); }
    if (!e.repeat && act === 'hide') return setFull(!ui.full);
    if (!e.repeat && act === 'view' && !touch) return setMode(feel.mode === 'look' ? 'point' : 'look');
    if (paused || typing(e) || !act) return; // a focused slider keeps its arrow keys
    if ((e.code === 'Space' || e.code === 'Enter') && document.activeElement?.tagName === 'BUTTON') return; // let a focused button be a button
    if (!e.repeat && act === 'shed') shed();
    if (!e.repeat && act === 'interact') interact();
    if (!e.repeat && (act === 'oarL' || act === 'oarR')) stroke(act === 'oarL' ? -1 : 1);
    if (!e.repeat && act === 'behind') behind(clamp(cam.pitch, 0.2, 0.6));
    keys.add(e.code); struck.add(e.code);
    e.preventDefault();
  });
  window.addEventListener('keyup', (e) => keys.delete(e.code));
  window.addEventListener('blur', () => { keys.clear(); struck.clear(); held.rise = held.dive = held.dash = held.wrap = false; look.buttons = 0; });
  window.addEventListener('pointerdown', () => music.unlock(), true);
  window.addEventListener('click', () => music.unlock(), true);

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  const lookMouse = (e) => e.pointerType !== 'touch' && feel.mode === 'look'; // whatever is not a finger: some browsers leave the kind of pointer empty while they hold it
  canvas.addEventListener('pointerdown', (e) => {
    setDev('keys');
    if (tc.on && e.pointerType === 'touch') return; // a finger on a touch screen is touch.js's: the stick and the look
    if (lookMouse(e)) { look.buttons = e.buttons; return; } // the buttons are wrap and sprint here, read in readInput
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* not while the pointer is locked */ }
    // On the plate the mouse's left button turns the view, its right button has the fish swim to the pointer, and the two together swim it
    // where the view points while the mouse steers (readInput). A mouse is one pointer however many of its buttons are down, and says which
    // in `buttons`; a finger is a pointer each, and the fish swims to the first of them.
    const mouse = e.pointerType !== 'touch';
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, button: e.button, mouse, buttons: e.buttons });
    if (pointers.size === 1 && !mouse && e.button === 0) steerId = e.pointerId;
    if (pointers.size === 2) { steerId = null; gesture = null; }
  });
  canvas.addEventListener('pointermove', (e) => {
    if (tc.on && e.pointerType === 'touch') return;
    if (lookMouse(e)) {
      look.buttons = e.buttons; look.over = true;
      const r = canvas.getBoundingClientRect();
      look.mx = ((e.clientX - r.left) / Math.max(r.width, 1)) * 2 - 1;
      if (look.locked || look.free) { const [dx, dy] = mouseTurn(e); if (dx || dy) turnView(dx, dy, 0.0028); }
      return;
    }
    const p = pointers.get(e.pointerId);
    if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y;
    p.x = e.clientX; p.y = e.clientY;
    if (p.mouse) { p.buttons = e.buttons; if (e.buttons & 1) turnView(dx, dy, 0.006); } // the left button, alone or with the right: the view turns with the mouse. (A second button going down or coming up arrives here too, as a move.)
    else if (pointers.size === 2) { // two fingers: pinch to zoom, drag to look around
      const [a, b] = [...pointers.values()];
      const g = { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
      if (gesture) {
        cam.zoom = clamp(cam.zoom * (gesture.d / Math.max(g.d, 1)), 0.4, 2.6);
        turnView(g.cx - gesture.cx, g.cy - gesture.cy, 0.006);
      }
      gesture = g;
    }
  });
  const release = (e) => {
    if (tc.on && e.pointerType === 'touch') return;
    if (lookMouse(e)) look.buttons = e.buttons;
    pointers.delete(e.pointerId);
    if (steerId === e.pointerId) steerId = null;
    gesture = null;
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointercancel', release);
  canvas.addEventListener('pointerleave', () => { look.over = false; });
  canvas.addEventListener('click', (e) => {
    if (feel.mode !== 'look' || e.pointerType === 'touch') return;
    if (ended() && look.locked && run.stateT > 1.2) return newDescentCalm(); // the mouse is the game's, so the button on the end card is out of reach: a click dives again
    if (!look.locked) grab(true);
  });
  canvas.addEventListener('wheel', (e) => { e.preventDefault(); cam.zoom = clamp(cam.zoom * Math.exp(e.deltaY * 0.0011), 0.4, 2.6); }, { passive: false });

  // --- the controller, once a frame: its menu buttons, its camera stick; and the edge turn of an uncaptured mouse
  function moveFocus(menu, dir) {
    const items = [...menu.querySelectorAll('button, input')].filter((el) => !el.disabled && el.offsetParent !== null);
    const i = items.indexOf(document.activeElement);
    items[i < 0 ? (dir > 0 ? 0 : items.length - 1) : (i + dir + items.length) % items.length]?.focus();
  }
  function devices(dt) {
    const P = pad.poll();
    if (P.active) { setDev('pad'); stir(); }
    const text = P.blocked ? 'Controllers are blocked in this view of the page.' : !P.connected ? 'No controller seen yet. To use one, click the page once, then press any button on it.'
      : `${pad.title()} is connected${pad.motors ? ', and can vibrate' : `, but the browser reports no vibration motors for it${!/dualsense|054c/i.test(P.name) ? '' : !pad.direct.supported ? ': Chrome and Edge can get round that' : pad.direct.allowed ? ': press “Connect DualSense motors” below' : ': “Connect DualSense motors” gets round that, but only on the game’s own page, not in a preview like this one'}`}.${P.standard ? '' : ' The browser does not recognise its layout, so buttons may be mixed up. Chrome and Edge read a DualSense properly.'}`;
    if (text !== padText) { padText = text; $('pad-note').textContent = text; }
    if (P.connected && wait && wait.p) { // the binding menu is listening for a button
      const i = pad.anyPressed();
      if (i >= 0) { const w = wait; wait = null; showBinds(setPad(w.a, i)); }
    } else if (P.connected) {
      if (fb.open) { // the feedback sheet, over a pause, the end card or the front page: the D-pad walks it, Cross presses, Circle closes it
        const sheet = $('pause').querySelector(':scope > .note');
        const go = (pad.pressed(BTN.down) || (P.ly > 0.6 && navY <= 0.6) ? 1 : 0) - (pad.pressed(BTN.up) || (P.ly < -0.6 && navY >= -0.6) ? 1 : 0);
        if (go) { const items = [...sheet.querySelectorAll('button, input, textarea')].filter((el) => !el.disabled && el.offsetParent !== null && el.tabIndex >= 0); const i = items.indexOf(document.activeElement); items[i < 0 ? (go > 0 ? 0 : items.length - 1) : (i + go + items.length) % items.length]?.focus(); }
        const at = sheet.contains(document.activeElement) ? document.activeElement : null;
        if (pad.pressed(BTN.cross) && at && (at.tagName === 'BUTTON' || at.type === 'checkbox')) at.click();
        if (pad.pressed(BTN.circle)) openNote(false);
      } else if (early?.open) { // the early-access note (early.js): the D-pad or the stick moves between its two buttons, Cross (or Options) presses, Circle is Dive.
        // A button already down as it showed (early.blocked) counts only once it has been let go, so the press that dived on the front page is not also a press here
        for (const i of early.blocked) if (!pad.held(i)) early.blocked.delete(i);
        const hit = (i) => pad.pressed(i) && !early.blocked.has(i);
        const go = (hit(BTN.down) || hit(BTN.right) || (P.ly > 0.6 && navY <= 0.6) ? 1 : 0) - (hit(BTN.up) || hit(BTN.left) || (P.ly < -0.6 && navY >= -0.6) ? 1 : 0);
        if (go) early.at(early.cur + go);
        if (hit(BTN.cross) || hit(BTN.options)) early.press(); else if (hit(BTN.circle)) early.dive();
      } else if (pp('pause') && !ended()) setPaused(!paused);
      else if (ended() && run.stateT > 1 && (pad.pressed(BTN.options) || pp('pause'))) newDescentCalm();
      const menu = fb.open || early?.open ? null : paused ? $('pause') : ended() && $('end').classList.contains('on') ? $('end') : null;
      if (menu) { // in a menu the D-pad, Cross and Circle are fixed, whatever they are bound to in the dive
        const go = (pad.pressed(BTN.down) || (P.ly > 0.6 && navY <= 0.6) ? 1 : 0) - (pad.pressed(BTN.up) || (P.ly < -0.6 && navY >= -0.6) ? 1 : 0);
        if (go) moveFocus(menu, go);
        const at = menu.contains(document.activeElement) ? document.activeElement : null;
        const nudge = (pad.pressed(BTN.right) ? 1 : 0) - (pad.pressed(BTN.left) ? 1 : 0);
        if (nudge && at?.type === 'range') { at.value = +at.value + nudge * 5; at.dispatchEvent(new Event('input')); }
        if (pad.pressed(BTN.cross)) (at && (at.tagName === 'BUTTON' || at.type === 'checkbox') ? at : menu.querySelector('button')).click();
        if (paused && pad.pressed(BTN.circle)) { if ($('pause').classList.contains('binding')) openBinds(false); else if (!window.__leaf?.back()) setPaused(false); } // from inside a chapter, Circle first goes back to the left page
      } else if (!fb.open && !early?.open) {
        if (pp('hide')) setFull(!ui.full);
        if (pp('shed')) shed();
        if (pp('interact')) interact();
        if (pp('oarL')) stroke(-1);
        if (pp('oarR')) stroke(1);
        if (pp('behind')) behind(clamp(cam.pitch, 0.2, 0.6));
        if (pp('full')) fullscreen(false);
        if (pp('view') && !touch) setMode(feel.mode === 'look' ? 'point' : 'look');
        if (P.rx || P.ry) { const curve = (v) => v * (0.4 + 0.6 * Math.abs(v)); turnView(curve(P.rx) * dt, curve(P.ry) * dt, 2.6, 1.6); }
      }
      navY = P.ly;
    }
    if (!paused && !ended()) { // zoom, from a controller button or a key
      const z = (pd('zoomOut') || kd('zoomOut') ? 1 : 0) - (pd('zoomIn') || kd('zoomIn') ? 1 : 0);
      if (z) cam.zoom = clamp(cam.zoom * Math.exp(z * 1.2 * dt), 0.4, 2.6);
      const ky = (kd('lookR') ? 1 : 0) - (kd('lookL') ? 1 : 0); // turning the view from keys (, and . as shipped): the right stick's full turn, by the Look speed dial
      if (ky) turnView(ky * dt, 0, 1.7);
    }
    if (!paused && !ended() && feel.mode === 'look' && look.free && look.over) {
      const edge = Math.sign(look.mx) * clamp((Math.abs(look.mx) - 0.78) / 0.2, 0, 1);
      if (edge) turnView(edge * dt, 0, 1.7);
    }
  }

  for (const [id, key] of [['btn-rise', 'rise'], ['btn-dive', 'dive'], ['btn-dash', 'dash'], ['btn-wrap', 'wrap']]) {
    const b = $(id);
    b.addEventListener('pointerdown', (e) => { held[key] = true; b.classList.add('on'); b.setPointerCapture?.(e.pointerId); e.preventDefault(); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(ev, () => { held[key] = false; b.classList.remove('on'); });
    b.addEventListener('keydown', (e) => { if (e.code === 'Enter' || e.code === 'Space') held[key] = true; });
    b.addEventListener('keyup', () => { held[key] = false; });
  }
  $('btn-shed').addEventListener('click', (e) => { shed(); if (e.detail > 0) e.currentTarget.blur(); });
  $('btn-act').addEventListener('click', (e) => { interact(); if (e.detail > 0) e.currentTarget.blur(); });
  $('btn-again').addEventListener('click', (e) => { newDescentCalm(); if (e.isTrusted) grab(true); }); // (the end card after the ending: a new descent)
  $('btn-again').textContent = 'New descent'; $('btn-new').textContent = 'New descent';
  $('btn-pause').addEventListener('click', (e) => { setPaused(!paused); if (!paused) { if (e.isTrusted) grab(true); if (e.detail > 0) e.currentTarget.blur(); } });
  $('btn-resume').addEventListener('click', (e) => { setPaused(false); if (e.isTrusted) grab(true); });
  for (const id of ['btn-fs', 'btn-full']) $(id).addEventListener('click', (e) => { fullscreen(e.isTrusted); if (id === 'btn-fs' && e.detail > 0) e.currentTarget.blur(); });
  $('btn-new').addEventListener('click', (e) => {
    if (!$('btn-new').dataset.armed) return newDive(true);
    setPaused(false); newDescentCalm();
    if (e.isTrusted) grab(true);
  });
  $('mode-point').addEventListener('click', () => setMode('point'));
  $('mode-look').addEventListener('click', () => setMode('look'));
  $('btn-keys').addEventListener('click', () => setFull(!ui.full, true));
  // ---- testing tools: in the pause menu, and only while the keys and tools are on screen. Straight to any band, a longer body, the keeper out of the way
  $('dev-bands').innerHTML = FLOORS.map((f, i) => `<button type="button" data-band="${i}" title="${f.name}" aria-pressed="false">${i + 1}</button>`).join('');
  const DEV_NOTE = 'For trying things out. A band starts fresh, at the length you have.';
  function showDev(msg) { for (const b of $('dev-bands').children) b.setAttribute('aria-pressed', String(+b.dataset.band === run.floor)); $('dev-keeper').disabled = !guard || guard.done; $('dev-grow').disabled = run.segs >= MAX_SEGS; $('dev-msg').textContent = msg || DEV_NOTE; showOwed(); }
  const showOwed = () => { const t = `Owed: ${debtOwed()}`; if ($('dev-owed').textContent !== t) $('dev-owed').textContent = t; }; // segments the fry may still grow back (fry.js)
  $('dev-bands').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || ended()) return; enterFloor(+b.dataset.band, false); setPaused(false); if (e.isTrusted) grab(true); });
  $('dev-grow').addEventListener('click', () => { run.segs = Math.min(MAX_SEGS, run.segs + 4); run.longest = Math.max(run.longest, run.segs); buildFish(run.segs); showDev(`${run.segs} segments now.`); });
  // Testing young fry: every small swarm of this band eaten (for nothing) and the fish bitten down to six, so that fry start coming back as soon as it swims away
  function devFry() {
    if (ended()) return;
    for (const sc of world.schools) if (sc.tier === 's' && !sc.bloom && !sc.of && sc.left > 0) world.take(sc);
    debtLevel(run.debt, Math.max(run.segs, START_SEGS)); // (bitten from below six, it is owed as if it had started whole)
    run.segs = 6; trimShells(); buildFish(run.segs); pulse('hurt'); run.safe = 1.5;
    showDev(`The small swarms here are eaten and you are six segments long, ${debtOwed()} owed. Swim ${FRY.away} m away from where one was: young fish come back there, one every ${FRY.back} s.`);
  }
  $('dev-fry').addEventListener('click', devFry);
  $('dev-unlock').addEventListener('click', () => { for (const k of Object.values(SHELL_FEATS)) nest.feats[k] = true; store.set('oarfish.nest', nest); run.pool = shellPool(nest.feats); showDev('Every kind of shell can be found from now on.'); });
  $('dev-forget').addEventListener('click', () => { nest.reef = null; }); // the reef's coral (reef.js) is forgotten with the rest
  $('dev-forget').addEventListener('click', () => { Object.assign(nest, { record: 0, shells: [], fragments: 0, feats: {}, squid: null, kelp: null }); store.set('oarfish.nest', nest); showDev('The nest remembers nothing: no record, no shells, no fragments, nothing unlocked, no best with the squid or the box jelly. It shows the next time the first band is laid.'); });
  $('dev-bloom').addEventListener('click', (e) => { if (ended()) return; if (run.floor !== 0) enterFloor(0, false); const b = world.bloom; if (!b) return; // to the edge of the bloom water, on the side toward the start, facing in
    const dx = b.x - world.spawn.x, dz = b.z - world.spawn.z, d = Math.hypot(dx, dz), x = b.x - (dx / d) * (b.R + 9), z = b.z - (dz / d) * (b.R + 9);
    rig.reset(new THREE.Vector3(x, world.height(x, z) + 3.3, z), Math.atan2(dx, dz)); focus.copy(rig.joints[0]); run.safe = 1.5; setPaused(false); if (e.isTrusted) grab(true); });
  // to one of the quiet side's places (world.quiet, quiet.js): outside its gate arch, on the side the fish arrives from, facing in through it
  const goQuiet = (name) => (e) => { if (ended()) return; if (run.floor !== 0) enterFloor(0, false); const q = world.quiet && world.quiet[name]; if (!q) return;
    const g = q.gate, fx = Math.sin(g.yaw), fz = Math.cos(g.yaw), x = g.x + fx * 7, z = g.z + fz * 7;
    rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), g.yaw + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.5; setPaused(false); if (e.isTrusted) grab(true); };
  for (const name of ['sandflat', 'reef', 'kelpwood']) $(`dev-${name}`).addEventListener('click', goQuiet(name));
  $('dev-bring').innerHTML = BRING.map((n) => `<button type="button" data-bring="${n.id}"${n.id === 'squid' ? ' id="dev-squid"' : ''} aria-pressed="false">${n.name}</button>`).join('');
  $('dev-bring').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; const id = b.dataset.bring, on = !pets[id], name = NPC[id].name.toLowerCase(), many = LIVES[id]?.n > 1; bring(id, on); b.setAttribute('aria-pressed', String(on));
    const sand = SAND_PETS[id]; if (sand) { showDev(on ? sand.here : sand.gone); return; }
    showDev(on ? (many ? `${LIVES[id].n} ${name === 'moon jelly' ? 'moon jellies' : `${name}s`} are in the water just ahead of you. They are only to look at.` : `A ${name} is in the water just ahead of you. It is only to look at.`) : many ? 'They are gone.' : `The ${name} is gone.`); });
  $('dev-shapes').addEventListener('click', () => { hitView.on = !hitView.on; $('dev-shapes').setAttribute('aria-pressed', String(hitView.on)); if (hitView.on && guard?.shapes) hitView.draw(guard.shapes(sctx)); stir(); showDev(hitView.on ? 'Hit shapes on: blue is your body, white what is solid, green a leg that can be hurt now (grey: not now), amber a blow on its way, red where it lands.' : 'Hit shapes off.'); });
  $('dev-keeper').addEventListener('click', () => { if (guard && !guard.done) { guard.debug.fall(); showDev(`The ${guard.kind} is beaten: the rift is open.`); } });
  adrift.onSay = (text) => tell(text, 3, { kind: 'note' }); // (an act named as it begins while the tool runs the show, or what one needs where it cannot be placed)
  $('dev-figures').addEventListener('click', () => { adrift.tool(); setPaused(false); }); // the idle show at once, and each press the next act of FIG.tool.order (the hang first, then every dance and swim), begun at once and named as it begins; a key or a click gives the fish back
  $('dev-marker').addEventListener('click', () => { devSee.marker = !devSee.marker; $('dev-marker').setAttribute('aria-pressed', String(devSee.marker)); stir(); showDev(devSee.marker ? 'The old marker is back, for you only: it points to the rift (or to the nursery’s lesson) with how far it is.' : 'Marker off, as a player has it.'); });
  $('dev-seal').addEventListener('click', () => { devSee.seal = SEAL.looks[(SEAL.looks.indexOf(devSee.seal) + 1) % SEAL.looks.length]; $('dev-seal').textContent = `Closed rift: ${devSee.seal}`; guard?.reseal(devSee.seal); stir(); showDev(devSee.seal === 'glass' ? 'A closed rift is sealed by a sheet like a second surface.' : 'A closed rift is filled by a shoal of small silver fish.'); });
  { // ---- the rings' look (rings.js): as today, the engraver's line, drifting motes; every ring at once, kept in the browser. And a place to see both states
    const rb = document.createElement('button'); rb.type = 'button'; rb.id = 'dev-rings'; const rbText = () => `Rings: ${ringLooks.name()}`; rb.textContent = rbText(); $('dev-seal').after(rb);
    rb.addEventListener('click', () => { ringLooks.next(); rb.textContent = rbText(); stir();
      showDev({ today: 'Rings as today: a pale stroke when you are long enough, coral when not.', engraver: 'Rings drawn as an engraver’s line on the plate: whole and ticked when you are long enough, broken red dashes when not.', motes: 'Rings of drifting motes: an even band when you are long enough, ragged coral clumps drifting off when not.' }[ringLooks.look]); });
    const fb = document.createElement('button'); fb.type = 'button'; fb.id = 'dev-riftlook'; const fbText = () => `Rift look: ${riftLook.name()}`; fb.textContent = fbText(); rb.after(fb); // the rift's look (riftlooks.js): glow, or darkness; kept in the browser, live
    fb.addEventListener('click', () => { riftLook.next(); fb.textContent = fbText(); stir();
      showDev({ glow: 'The rift glows gold under its cloud, as before.', darkness: 'The rift is a darkness over its mouth, breathing very slowly once it is open; on the deep bands its ledges have a thin pale rim.' }[riftLook.look]); });
    const pb = document.createElement('button'); pb.type = 'button'; pb.id = 'dev-ringpair'; pb.textContent = 'Go to a swarm too big for me and one I can loop'; rb.after(pb);
    { // the teaching hints and message cards in the shell label's look, or as they were (hintlook.js); and the game's terms marked in them and in the shell labels (keywords.js). Both kept in the browser, live
      const hb = document.createElement('button'); hb.type = 'button'; hb.id = 'dev-hintlook'; const hbText = () => `Hint look: ${hintLook.name()}`; hb.textContent = hbText(); fb.after(hb);
      hb.addEventListener('click', () => { hintLook.next(); hb.textContent = hbText(); stir(); showDev(hintLook.book ? 'Hints and message cards printed on paper, as the shell labels are.' : 'Hints and message cards on dark glass, as before.'); });
      const kb2 = document.createElement('button'); kb2.type = 'button'; kb2.id = 'dev-marks'; const kbText = () => `Marked words: ${marks.name()}`; kb2.textContent = kbText(); hb.after(kb2);
      const ct = document.createElement('button'); ct.type = 'button'; ct.id = 'dev-cardtimer'; const ctText = () => `Card timer: ${cardTimer.name()}`; ct.textContent = ctText(); kb2.after(ct); // the old countdown hairline on timed cards, to compare (hintlook.js)
      const gl = document.createElement('button'); gl.type = 'button'; gl.id = 'dev-gardenlabels'; const glText = () => `Garden labels: ${gardenLabels.name()}`; gl.textContent = glText(); ct.after(gl); // every shell's label at once at the octopus's garden, or one at a time as before (gardencards.js)
      gl.addEventListener('click', () => { gardenLabels.next(); gl.textContent = glText(); prompt(); });
      ct.addEventListener('click', () => { cardTimer.next(); ct.textContent = ctText(); stir(); showDev(cardTimer.look === 'hairline' ? 'Timed message cards show the time they have left as a hairline along the foot, as before.' : 'Message cards show no countdown: they fade when their time is up.'); });
      kb2.addEventListener('click', () => { marks.next(); kb2.textContent = kbText(); stir(); showDev({ quiet: 'Marked words, quiet: one term a line in the page’s ink, a little heavier, with a small engraving; in a list only the first time.', full: 'Marked words, full: every term in its colour with its glyph, amounts bold (as first built).', off: 'Words unmarked.' }[marks.mode]); }); }
    pb.addEventListener('click', (e) => { if (ended() || run.state !== 'play') return showDev('Only in a dive.');
      const plain = (sc) => sc.left > 0 && !sc.bloom && !sc.of && !sc.split && sc.kind !== 'glow' && !sc.emptied && !(sc.young > 0) && sc.ring; // (a fry home shows no ring to a short fish: fry.js)
      const near = (a, b) => Math.hypot(a.x - rig.snout.x, a.z - rig.snout.z) - Math.hypot(b.x - rig.snout.x, b.z - rig.snout.z);
      const first = (list) => list.filter((sc) => !sc.kind)[0] || list[0]; // a swarm with no temper first (one that bolts or parts in two moves the picture)
      const big = first(world.schools.filter((sc) => plain(sc) && !sc.can).sort(near)), small = first(world.schools.filter((sc) => plain(sc) && sc.can && sc !== big).sort(near));
      if (!big) return showDev('No swarm here is too big for you: lose some length first (Hurt me), then try again.');
      if (!small) return showDev('No swarm here is small enough for you to loop: grow first, or go to another band.');
      const gap = big.ball + small.ball + 3.2;
      small.hx = big.x + gap; small.hz = big.z; small.px = small.pz = 0; small.r = 0; small.sx = small.sz = 0; // (with no wander its middle is its home, brought to the copy of the band the fish is in)
      const mx = big.x + gap / 2, mz = big.z, x = mx, z = mz - 4.5;
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), 0); focus.copy(rig.joints[0]); run.safe = 1.5;
      setPaused(false); if (e.isTrusted) grab(true); stir(); });
  }
  { // ---- testing tools for the tail (tail.js): every kind of loss and growth without a fight, and which way the tip goes
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-tail';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.append(b); return b; };
    const hurt = (n, j, kind) => { if (run.segs - n < MIN_SEGS) return 'Too short for that: grow first.'; run.safe = 0; run.hush = 0; game.bite(n, j, null, kind); };
    const grow = (k) => { const to = Math.min(MAX_SEGS, run.segs + k); if (to === run.segs) return 'Full grown already.'; run.segs = to; buildFish(run.segs); run.longest = Math.max(run.longest, run.segs); remember(); growPulse(1, false); pulse('grow'); };
    mk('dev-lose', 'Lose a segment', () => hurt(1, run.segs, 'bite'));
    mk('dev-cut', 'Cut four', () => hurt(4, run.segs - 4, 'cut'));
    mk('dev-sting', 'Sting', () => hurt(1, Math.round(run.segs / 2), 'sting'));
    mk('dev-crush', 'Crush two', () => hurt(2, run.segs - 2, 'crush'));
    mk('dev-grow1', 'Grow one', () => grow(1));
    mk('dev-grow3', 'Grow three', () => grow(3));
    const tipText = () => `Tail tip: ${TAIL.tip === 'regrow' ? 'grows back' : 'stump stays'}`;
    const tip = document.createElement('button'); tip.type = 'button'; tip.id = 'dev-tip'; tip.textContent = tipText(); row.append(tip);
    tip.addEventListener('click', () => { TAIL.tip = TAIL.tip === 'regrow' ? 'stump' : 'regrow'; tip.textContent = tipText(); buildFish(run.segs); stir();
      showDev(TAIL.tip === 'regrow' ? 'A lost tip grows back, last, once nothing is owed (young fry, a cleaning station); a tail shed or paid at the rift was not owed, so its tip buds back at once.' : 'A stump stays until the fish dies; new segments grow behind it.'); });
    $('dev-msg').before(row);
  }
  { // ---- testing tools for the discs (discs.js): fill the coat, knock it off, a disc of each kind to look at, and to the crabs' table
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-discs';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.append(b); return b; };
    mk('dev-mousejumps', 'Mouse jumps thrown away', () => mouse.dropped ? `${mouse.dropped} since the page opened. The biggest was ${Math.round(mouse.biggest)} px, which would have turned the view ${Math.round(mouse.biggest * 0.0028 * lookK() * 180 / Math.PI)} degrees in one frame.` : 'None since the page opened.');
    mk('dev-discs20', 'Give me 20 discs', () => { discs.give(20); });
    mk('dev-discscap', 'Fill the coat', () => { const n = DISCS.coat.cap - discs.count; if (n <= 0) return `The coat is full: ${discs.count} discs, ${DISCS.coat.cap} drawn.`; discs.give(n); });
    mk('dev-discskinds', 'Three of every kind', () => { for (const k of Object.keys(MATERIALS)) discs.give(3, k); });
    mk('dev-discscatter', 'Scatter my discs', () => { if (!discs.count) return 'No discs to scatter: take some first.'; discs.bite(Math.round(run.segs / 2), run.segs); }); // as a bite in the middle of the body would, and nothing hurt
    mk('dev-discsdrop', 'Drop 12 around me', () => { const a = rig.forward; discs.burst(rig.snout.x + a.x * 3, rig.snout.y + 0.5, rig.snout.z + a.z * 3, 12); });
    // the disc magnet a shell perk might give (discMagnet): range and pull, ×1, ×3, ×6 by turns; for this dive only, never saved
    const mag = document.createElement('button'); mag.type = 'button'; mag.id = 'dev-magnet'; mag.textContent = 'Disc magnet: ×1'; row.append(mag);
    mag.addEventListener('click', () => { magnetTry = (magnetTry + 1) % MAGNET_TRY.length; const m = MAGNET_TRY[magnetTry]; mag.textContent = `Disc magnet: ×${m.range}`;
      showDev(magnetTry ? `Discs fly to you from ${(DISCS.magnet.range * m.range).toFixed(1)} m (${m.pull}× the pull), as a magnet shell might. For this visit only.` : 'The plain magnet: discs fly to you from about a metre.'); });
    $('dev-msg').before(row);
  }
  { // ---- testing tools for the mural and the rift's toll (world.js, MURAL; LENGTH.toll): go to the stele, win its next carving, a fragment in hand by the rift
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-mural';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.append(b); return b; };
    mk('dev-mural-go', 'Go to the mural', () => { const m = world.react?.mural; if (!m) return 'This band has no mural.'; const x = m.x + Math.sin(m.yaw) * 9, z = m.z + Math.cos(m.yaw) * 9;
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 2.4, z), m.yaw + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.5; });
    mk('dev-mural-win', 'Win the next carving', () => { const m = world.react?.mural; if (!m) return 'This band has no mural.'; const sg = m.signs.find((x) => !x.earned); if (!sg) return 'All three are won: the rift takes ' + tollOf(run.segs) + ' of ' + riftToll(run.segs) + '.';
      world.react.earn(sg.kind); return `Won: ${{ swarm: 'the greatest swarm', cache: 'a cache', offer: 'the offering' }[sg.kind]}. It lights when you come up to the mural. The rift takes ${tollOf(run.segs)} of ${riftToll(run.segs)} now.`; });
    // (put down 6 m out from the rift's near edge, 10 m along from its middle: clear of the two pillars that mark the middle)
    mk('dev-mural-haul', 'A fragment, by the rift', () => { const F = world.react?.fragments?.find((f) => !f.gone && !f.held), r = world.rift; if (!F || !r) return 'No fragment left here, or no rift.'; if (run.haul) letGo('end');
      const u = 10, x = r.x + r.tx * u + r.nx * (r.mid(u) - r.w(u) - 6), z = r.z + r.tz * u + r.nz * (r.mid(u) - r.w(u) - 6); rig.reset(new THREE.Vector3(x, world.height(x, z) + 2.4, z), Math.atan2(r.nx, r.nz)); focus.copy(rig.joints[0]); takeUp(F); run.safe = 3; });
    // the Mason's stone on the first band's rift (bribe.js): the fish put down 9 m outside it, on the side away from his ground, facing it, with at least his price in discs
    // (the id is the band's keeper's stone's, as it was when the crab kept the first rift)
    mk('dev-keeperstone', `Go to the Mason’s stone, with ${BRIBE.price} discs`, () => { if (run.floor !== 0) enterFloor(0, false); bribeStep(0); const b = bribe; if (!b) return 'This band’s keeper takes no bribe.'; if (guard?.done) return guard.bribed ? 'He has taken his bribe already: the rift is open.' : 'He is beaten already: the rift is open.';
      if (discs.count < BRIBE.price) discs.give(BRIBE.price - discs.count); const P = b.plan, a = P.yaw + Math.PI, R = b.debug.R + 9, x = P.x + Math.sin(a) * R, z = P.z + Math.cos(a) * R;
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 2.6, z), P.yaw); focus.copy(rig.joints[0]); run.safe = 1.5; });
    $('dev-msg').before(row);
  }
  { // ---- testing tools for the Mason (mason.js). `Go to the Mason`: the first band's own, on his ground by the rift. The rest build a spare one anywhere
    // (fight him, try each beat of his fight, his stone): beside the band's own keeper, never instead of it
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-mason-row';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(b); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.appendChild(b); return b; };
    const fresh = () => { masonClear(); const no = masonBuild(); if (no) return no; masonPut(); return null; };
    mk('dev-mason-go', 'Go to the Mason', () => { if (run.floor !== 0) enterFloor(0, false); const m = guard?.kind === 'mason' ? guard : null; if (!m) return 'The first band has no Mason here.';
      const P = m.plan, x = P.x + Math.sin(P.face) * 16, z = P.z + Math.cos(P.face) * 16; rig.reset(new THREE.Vector3(x, world.height(x, z) + 1.6, z), P.face + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.2;
      return m.done ? (m.bribed ? 'He has taken his bribe: the rift is open.' : 'He is beaten: the rift is open.') : null; }); // 16 m out on his den's open side, facing him: outside his `near` (15)
    mk('dev-mason', 'Fight the Mason', () => { if (mason) { masonClear(); return 'The Mason and his ground are gone.'; } return fresh(); });
    mk('dev-mason-half', 'The Mason, jar half broken', () => fresh() || (mason.debug.squeezeTo(0.5), null));
    mk('dev-mason-naked', 'The Mason, naked', () => { const no = fresh(); if (no) return no; masonPut(7); mason.debug.naked(); return null; });
    mk('dev-lamplighter', 'Bring the Lamplighter', () => lampBuild()); // (benched: in no band; he hangs 14 m ahead and lives his fight, keeping no rift)
    mk('dev-mason-two', 'The Mason, phase two', () => fresh() || (mason.debug.phase2(), null));
    mk('dev-mason-stone', `Go to a spare Mason’s stone, with ${BRIBE.price} discs`, () => { const no = mason ? null : masonBuild(); if (no) return no; if (mason.done) return mason.bribed ? 'He has taken his bribe already.' : 'He is beaten already.';
      if (discs.count < BRIBE.price) discs.give(BRIBE.price - discs.count); const P = masonStone.plan, a = P.yaw + Math.PI, R = masonStone.debug.R + 9, x = P.x + Math.sin(a) * R, z = P.z + Math.cos(a) * R;
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 2.6, z), P.yaw); focus.copy(rig.joints[0]); run.safe = 1.5; return null; });
    $('dev-msg').before(row);
  }
  { // ---- the landmarks (landmarks.js): the fish put before each, in its band, facing the way in (the gap in the coil, the colonnade's mouth, the temple's break)
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-landmarks';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(b); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.appendChild(b); return b; };
    const there = (kind) => { const band = LANDMARKS.of.indexOf(kind); if (run.floor !== band) enterFloor(band, false); return world.landmark && world.landmark.made ? world.landmark : null; };
    const put = (x, y, z, yaw) => { rig.reset(new THREE.Vector3(x, Math.min(y, world.ceiling - 2), z), yaw); focus.copy(rig.joints[0]); run.safe = 1.5; if (feel.mode === 'look') cam.ease = { yaw: yaw + Math.PI, pitch: cam.pitch, t: 1 }; };
    // 12 m back along the way through the gap, at its height, facing through it
    mk('dev-lm-ancestor', 'Go to the coiled ancestor', () => { const L = there('ancestor'); if (!L) return 'No coiled ancestor in this band.'; const g = L.gap; put(g.x - g.tx * 12, g.y, g.z - g.tz * 12, Math.atan2(g.tx, g.tz)); });
    // 8 m before the colonnade's mouth, facing in along the corridor
    mk('dev-lm-colonnade', 'Go to the spiral colonnade', () => { const L = there('colonnade'); if (!L) return 'No spiral colonnade in this band.'; const m = L.mouth, x = m.x - m.dx * 8, z = m.z - m.dz * 8; put(x, world.height(x, z) + 2.4, z, Math.atan2(m.dx, m.dz)); });
    // outside the break (since the temple grew, the bay it makes down to the floor), 15 m past the ring of columns, facing the temple's middle, at a
    // height to swim straight in by
    mk('dev-lm-temple', 'Go to the domed temple', () => { const L = there('temple'); if (!L) return 'No domed temple in this band.'; const b = L.breach, r = (L.ring || 12.6) + 15, x = L.x + b.nx * r, z = L.z + b.nz * r;
      put(x, Math.min(Math.max(L.floorY + 5, world.height(x, z) + 3), world.ceiling - 2.2), z, Math.atan2(-b.nx, -b.nz)); });
    $('dev-msg').before(row);
  }
  { // ---- testing tools for the currents (currents.js; the trial on the 2nd band): the switch, and the fish put by a weak current, a strong one, the bonus spring
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-currents-row';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(b); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.appendChild(b); return b; };
    const label = () => `Currents on the 2nd band: ${curSwitch.on ? 'on' : 'off'}`;
    const sw = mk('dev-currents', label(), (b) => { curSwitch.on = !curSwitch.on; try { localStorage.setItem('oarfish.currents', curSwitch.on ? '1' : '0'); } catch {} b.textContent = label(); curStep(0); return `Currents ${curSwitch.on ? 'on' : 'off'}${run.floor === 1 ? '' : ' (they are on the 2nd band only)'}. A new descent or a Continue lays the band ${curSwitch.on ? 'with' : 'without'} them; hunters moved for them stay moved until then.`; });
    mk('dev-water', `Water look: ${waterLook.name()}`, (b) => { waterLook.next(); b.textContent = `Water look: ${waterLook.name()}`; // (how the moving water is drawn: waterlooks.js; it changes at once, fading)
      return { streaks: 'The water drawn as streaks, as before.', silk: 'The water drawn as silk threads of plankton bending with it.', bubbles: 'The water drawn as chains of bubbles riding it.', lines: 'The water drawn as an engraver’s flow lines, in the plate’s ink.' }[waterLook.look]; });
    const there = () => { if (!curSwitch.on) return 'The currents are switched off.'; if (run.floor !== 1) enterFloor(1, false); curStep(0); return cur ? null : 'This band has no currents.'; };
    const put = (x, z, yaw, up = 2.6) => { rig.reset(new THREE.Vector3(x, world.height(x, z) + up, z), yaw); focus.copy(rig.joints[0]); run.safe = 1.5; };
    // beside the middle of the trunk (or the longest weak current), 9 m off its bank, facing across it
    mk('dev-cur-weak', 'Go to a weak current', () => { const no = there(); if (no) return no; const list = cur.plan.list.filter((c) => c.tier === 'weak'), c = list.find((x) => x.id === 'trunk') || list.sort((a, b) => b.len - a.len)[0]; if (!c) return 'No weak current here.';
      const i = Math.floor(c.pts.length / 2), [ax, az] = c.pts[i - 1] || c.pts[i], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az) || 1, nx = (bz - az) / l, nz = -(bx - ax) / l, d = c.half + 9;
      put(bx + nx * d, bz + nz * d, Math.atan2(-nx, -nz)); });
    // outside the bonus spring's ring of strong water, on the side away from the rift, facing its eye across it
    mk('dev-cur-strong', 'Go to a strong current', () => { const no = there(); if (no) return no; const s = cur.plan.spring; if (!s) return 'No strong current here.';
      let ax = world.wrap(s.x - world.goal.x), az = world.wrap(s.z - world.goal.z); const l = Math.hypot(ax, az) || 1; ax /= l; az /= l; const d = s.r1 + 7;
      put(s.x + ax * d, s.z + az * d, Math.atan2(-ax, -az)); });
    // in the spring's calm eye, by the cache, facing out the way the water leaves toward the rift
    mk('dev-cur-bonus', 'Go to the bonus area', () => { const no = there(); if (no) return no; const s = cur.plan.spring; if (!s) return 'No bonus spring here.';
      const ax = world.wrap(world.goal.x - s.x), az = world.wrap(world.goal.z - s.z), l = Math.hypot(ax, az) || 1; put(s.x - (ax / l) * 1.6, s.z - (az / l) * 1.6, Math.atan2(ax, az), 2.2); });
    // (Currents 2) at the head of the band's best ride, facing down it; and 6 m short of where the straight way from the start to a place crosses
    // moving water (strong water first, then the crossing that saves most against going round), facing that place
    mk('dev-cur-ride', 'Go to a ride', () => { const no = there(); if (no) return no; const r = [...(cur.plan.rides || [])].sort((a, b) => a.t / a.still - b.t / b.still)[0]; if (!r) return 'No ride in this band.';
      const c = cur.plan.list.find((q) => q.id === r.id), [ax, az] = c.pts[0], [bx, bz] = c.pts[Math.min(2, c.pts.length - 1)]; put(r.x, r.z, Math.atan2(bx - ax, bz - az)); });
    mk('dev-cur-cross', 'Go to a crossing', () => { const no = there(); if (no) return no; const xs = (cur.plan.crossings || []).filter((q) => q.at && q.kind !== 'bonus' && q.save >= 20).sort((a, b) => (b.tier === 'strong') - (a.tier === 'strong') || Math.min(b.save, 999) - Math.min(a.save, 999)); const q = xs[0]; if (!q) return 'No crossing that saves 20 m here.';
      const S0 = world.spawn, dx = world.wrap(q.x - S0.x), dz = world.wrap(q.z - S0.z), l = Math.hypot(dx, dz) || 1; put(q.at[0] - (dx / l) * 6, q.at[1] - (dz / l) * 6, Math.atan2(dx, dz)); });
    void sw; $('dev-msg').before(row);
  }
  { // ---- testing tools for the octopus's garden (garden.js): go there, and shells to have him move
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-garden';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.append(b); return b; };
    mk('dev-octogarden', 'Go to the octopus’s garden', () => { gardenStep(0); const g = garden; if (!g) return 'This band has no octopus garden.'; // (every band has one, since 29 Nov: this one's)
      const P = g.plan, fx = Math.sin(P.facing), fz = Math.cos(P.facing), x = P.x + fx * (P.R + 6), z = P.z + fz * (P.R + 6); // outside it, on the side toward the start, facing in
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), P.facing + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.5; });
    // octo3: a hunter chasing the fish brought by his garden, so he hides at once: the fish put by the garden as above (if it is not near), and a grown
    // Tail-biter 9 m behind it, awake and hunting; where no hunter can be brought, he is simply told to hide for a while
    mk('dev-octofright', 'Frighten the octopus', () => { gardenStep(0); const g = garden; if (!g) return 'This band has no octopus garden.'; const P = g.plan, o = g.debug.off, fx = Math.sin(P.facing), fz = Math.cos(P.facing);
      if (Math.hypot(rig.snout.x - P.x - o.x, rig.snout.z - P.z - o.z) > 16) { const x = P.x + o.x + fx * (P.R + 4), z = P.z + o.z + fz * (P.R + 4); rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), P.facing + Math.PI); focus.copy(rig.joints[0]); }
      if (foes.bring) { const a = rig.yaw + Math.PI, x = rig.pos.x + Math.sin(a) * 9, z = rig.pos.z + Math.cos(a) * 9; foes.bring(x, z); } else g.debug.frighten(6);
      run.safe = 0.5; });
    // the hermit crabs' table (sandflat.js): the fish put down 6 m out from it toward the flat's middle, facing it, with discs for a few shells
    mk('dev-crabtable', 'Go to the hermit crabs’ table, with 60 discs', () => { if (run.floor !== 0) enterFloor(0, false); const q = world.quiet?.sandflat, tb = q?.tables?.[Math.min(SANDFLAT.market.table, (q?.tables?.length || 1) - 1)]; if (!tb) return 'This band has no sand flat.';
      if (discs.count < 60) discs.give(60 - discs.count); const a = Math.atan2(q.x - tb.x, q.z - tb.z), R = tb.size + 6, x = tb.x + Math.sin(a) * R, z = tb.z + Math.cos(a) * R;
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 2.4, z), a + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.5; });
    mk('dev-favour', 'Give me the puffer’s favour', () => { if (run.favour) return 'You have it already: the next bite costs you nothing.'; giveFavour(); return 'The puffer’s favour: the next bite costs you nothing (its mark is at the tail end of the gauge).'; });
    mk('dev-shells3', 'Give me three shells', () => { const spare = (run.pool || SHELL_TYPES).filter((t) => !run.shells.some((s) => s.type === t)); let n = 0;
      for (const t of spare) { if (n >= 3) break; if (!roomForShell()) { if (run.segs + 3 > MAX_SEGS) break; run.segs = Math.min(MAX_SEGS, run.segs + 3); buildFish(run.segs); run.longest = Math.max(run.longest, run.segs); } if (giveShell(t)) n++; }
      return n ? null : 'No room for more shells.'; });
    $('dev-msg').before(row);
  }
  { // ---- a testing tool for the first band's young Tail-biters (foes.js, BITERS.young): the fish put down 14 m from the nearest, facing it, and that one awake
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-young';
    const b = document.createElement('button'); b.type = 'button'; b.id = 'dev-youngbiter'; b.textContent = 'Go to a young Tail-biter';
    b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); if (run.floor !== 0) enterFloor(0, false);
      const all = foes.biters.filter((o) => o.alive && o.grade?.lay); if (!all.length) return showDev('No young Tail-biter left in this band.');
      const y = all.reduce((a, o) => (o.pos.distanceTo(rig.snout) < a.pos.distanceTo(rig.snout) ? o : a)), away = Math.atan2(world.spawn.x - y.pos.x, world.spawn.z - y.pos.z); // on its side toward the start
      const x = y.pos.x + Math.sin(away) * 14, z = y.pos.z + Math.cos(away) * 14; rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), away + Math.PI); focus.copy(rig.joints[0]); run.safe = 1.5;
      for (const o of all) o.wake = 0; stir(); setPaused(false); if (e.isTrusted) grab(true); });
    // a grown one (the kitefin shark of the deeper bands, BITERS.grown), brought into this band 12 m ahead of the fish, facing it and hunting
    const k = document.createElement('button'); k.type = 'button'; k.id = 'dev-grownbiter'; k.textContent = 'Bring a grown Tail-biter';
    k.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); if (!foes.bring) return showDev('No hunters in this place.');
      const f = rig.forward, n = Math.hypot(f.x, f.z) || 1, x = rig.snout.x + (f.x / n) * 12, z = rig.snout.z + (f.z / n) * 12; foes.bring(x, z); run.safe = 1.5; stir(); setPaused(false); if (e.isTrusted) grab(true); });
    // a pack of the mega grade (the Humboldt squid, BITERS.mega), brought 14 m ahead of the fish, awake; it closes as soon as it senses the body
    const h = document.createElement('button'); h.type = 'button'; h.id = 'dev-humboldt'; h.textContent = 'Bring a Humboldt pack';
    h.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); if (!foes.bringPack) return showDev('No hunters in this place.');
      const f = rig.forward, n = Math.hypot(f.x, f.z) || 1, x = rig.snout.x + (f.x / n) * 14, z = rig.snout.z + (f.z / n) * 14; foes.bringPack(x, z); run.safe = 1.5; stir(); setPaused(false); if (e.isTrusted) grab(true); });
    // the Spine's kill, to be seen at once (spinekill.js): the Spine put on the body (grown three if there is no room) and one Tail-biter of this band's own grade
    // brought 12 m ahead, hunting (the first band a young one, the 5th a Humboldt pack, of which only the one that strikes dies)
    const sp = document.createElement('button'); sp.type = 'button'; sp.id = 'dev-spine'; sp.textContent = 'Give me the Spine shell and bring a Tail-biter';
    sp.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); if (!foes.bring) return showDev('No hunters in this place.');
      if (!run.shells.some((x) => x.type === 'spine')) { if (!roomForShell()) { run.segs = Math.min(MAX_SEGS, run.segs + 3); buildFish(run.segs); run.longest = Math.max(run.longest, run.segs); } if (!giveShell('spine')) return showDev('No room for the Spine.'); }
      const G = gradeOf(world.floor), f = rig.forward, n = Math.hypot(f.x, f.z) || 1, x = rig.snout.x + (f.x / n) * 12, z = rig.snout.z + (f.z / n) * 12;
      if (G.pack) foes.bringPack(x, z); else foes.bring(x, z, G); run.safe = 1.5; stir(); setPaused(false); if (e.isTrusted) grab(true); });
    row.append(b, k, h, sp); $('dev-msg').before(row);
  }
  { // ---- the first band's barracuda (barracuda.js): go to one (14 m off it, facing it, in its sight; it is woken), or to the carved slab (7 m off its face)
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-barra';
    const mk = (id, text, fn) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); const said = fn(); stir(); if (said) return showDev(said); setPaused(false); if (e.isTrusted) grab(true); }); row.append(b); return b; };
    const put = (x, z, yaw, up = 3) => { rig.reset(new THREE.Vector3(x, world.height(x, z) + up, z), yaw); focus.copy(rig.joints[0]); run.safe = 1.5; };
    mk('dev-barracuda', 'Go to a barracuda', () => { if (!barra || !barra.fish.length) return 'Only the first band has barracuda.';
      const f = barra.fish.reduce((m, b) => (Math.hypot(wrapD(b.pos.x - rig.pos.x), wrapD(b.pos.z - rig.pos.z)) < Math.hypot(wrapD(m.pos.x - rig.pos.x), wrapD(m.pos.z - rig.pos.z)) ? b : m));
      const a = f.yaw, x = f.pos.x + Math.sin(a) * 14, z = f.pos.z + Math.cos(a) * 14; put(x, z, a + Math.PI); barra.state.t = Math.max(barra.state.t, BARRACUDA.wake); f.seen = false; f.lookT = 0; });
    mk('dev-dazzleslab', 'Go to the carved slab', () => { const sl = barra?.slab; if (!sl) return 'Only the first band has the slab.';
      const p = sl.mesh.position, a = sl.plan.yaw, x = p.x + Math.sin(a) * 7, z = p.z + Math.cos(a) * 7; put(x, z, a + Math.PI, 2); });
    $('dev-msg').before(row);
  }
  { // ---- the Leech's second grade (foes.js, LEECHES.swallower): a black swallower brought into this band, 8 m ahead and hunting; or put straight on the tail tip
    const row = document.createElement('div'); row.className = 'row wrap'; row.id = 'dev-swallower';
    const one = (id, text, on) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text;
      b.addEventListener('click', (e) => { if (run.state !== 'play') return showDev('Only in a dive.'); if (!foes.bringSwallower) return showDev('No hunters in this place.');
        const f = rig.forward, n = Math.hypot(f.x, f.z) || 1, tip = rig.joints[rig.joints.length - 1], x = on ? tip.x : rig.snout.x + (f.x / n) * 8, z = on ? tip.z : rig.snout.z + (f.z / n) * 8;
        foes.bringSwallower(x, z, on, on ? tip.y : undefined); if (!on) run.safe = 1.5; stir(); setPaused(false); if (e.isTrusted) grab(true); });
      return b; };
    row.append(one('dev-swallower-bring', 'Bring a black swallower', false), one('dev-swallower-tail', 'Put a black swallower on my tail', true)); $('dev-msg').before(row);
  }
  {
    const ls = $('f-look');
    ls.value = Number.isFinite(fp.look) ? fp.look : SHIPPED_FEEL.look;
    const setLook = () => { feel.look = +ls.value / 100; fp.look = +ls.value; store.set('oarfish.feel', fp); };
    ls.addEventListener('input', setLook);
    feel.look = +ls.value / 100;
    $('f-teach').checked = teach.on;
    $('f-light').checked = !!fp.light; if (fp.light) setLight(true, false);
    $('f-light').addEventListener('change', (e) => setLight(e.target.checked));
    { const box = $('f-crater'); // "Crater backdrop": the crater painted far off (crater.js), off as shipped (the owner, 28 Nov: kept for later); off, every band looks as it did before it
      const setCrater = (on, keep = true) => { crater.set(on); if (box) box.checked = on; if (keep) { fp.crater = on; store.set('oarfish.feel', fp); }
        if (world) { crater.update(camera, world, cam.murk || 0, end.vista || 0, scene.fog.color); sun.position.copy(focus).add(crater.sunOffset(SUN_OFFSET, sunOff)); } stir(); }; // (live: paused, the next drawn frame shows it)
      setCrater(typeof fp.crater === 'boolean' ? fp.crater : CRATER.shipped, false);
      box?.addEventListener('change', (e) => setCrater(e.target.checked));
      Object.assign(crater, { switchTo: setCrater }); }
    $('f-teach').addEventListener('change', (e) => setTeach(e.target.checked));
    $('btn-skip').addEventListener('click', (e) => { setTeach(false); if (e.detail > 0) e.currentTarget.blur(); });
    const ks = $('f-shake'); // Screen shake (FEEL.shake): scales every shake of the camera; kept as the other settings are
    ks.value = Number.isFinite(fp.shake) ? fp.shake : SHIPPED_FEEL.shake;
    const setShake = () => { feel.shake = clamp(+ks.value / 100, 0, 1); fp.shake = +ks.value; store.set('oarfish.feel', fp); };
    ks.addEventListener('input', setShake);
    feel.shake = clamp(+ks.value / 100, 0, 1);
    const rs = $('f-rumble');
    rs.value = Number.isFinite(fp.rumble) ? fp.rumble : SHIPPED_FEEL.rumble;
    const setRumble = () => { feel.rumble = +rs.value / 100; fp.rumble = +rs.value; store.set('oarfish.feel', fp); };
    rs.addEventListener('input', setRumble);
    feel.rumble = +rs.value / 100;
    // the test plays the three things the motors do: the light one, the heavy one, then a heartbeat
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    $('btn-rumble').addEventListener('click', async () => {
      const say = (t) => { $('rumble-msg').textContent = t; };
      if (!pad.state.connected) return say('No controller is connected. Press any button on it first.');
      const seen = pad.report().join('; ');
      if (!pad.motors) return say(`${seen}. ${!/dualsense|054c/i.test(pad.state.name) ? 'The browser gives this page no motors to drive for this controller.' : pad.direct.supported ? 'On Windows the browser has no motor code for a DualSense, whatever the cable. Press “Connect DualSense motors” and pick the controller from the browser’s list: the game then drives the motors itself.' : 'This browser has no motor code for a DualSense and cannot hand the controller to the page either. Chrome and Edge can: open the game in one of them and press “Connect DualSense motors”.'}`);
      if (feel.rumble <= 0) return say('Vibration is turned all the way down.');
      say(`${seen}. Playing: the light motor, the heavy motor, then a heartbeat.`);
      const k = feel.rumble, first = await pad.test(0, k, 350);
      await wait(200); await pad.test(k, 0, 350); await wait(250);
      for (const m of [0.8, 0.45, 0.8, 0.45]) { await pad.test(k * m, 0, 90); await wait(m > 0.5 ? 70 : 350); }
      say(`${seen}. The browser ${first === 'played' ? 'played all three' : `answered: ${first}`}. If your hands felt nothing, the command is being dropped between the browser and the controller: try a USB cable in place of Bluetooth, and close Steam if it is running.${pad.direct.trouble ? ` (${pad.direct.trouble})` : ''}`);
    });
    // A DualSense on Windows: no browser drives its motors, but Chrome and Edge will hand the controller to the page (pad.js). The browser
    // shows its own list, the player picks the controller once, and it is taken up again on every later visit without asking.
    const db = $('btn-direct'), directName = () => { db.textContent = pad.direct.connected ? 'DualSense motors: connected' : 'Connect DualSense motors'; };
    db.hidden = !pad.direct.supported;
    db.addEventListener('click', async () => {
      const say = (t) => { $('rumble-msg').textContent = t; };
      const got = pad.direct.connected ? 'connected' : await pad.direct.connect();
      directName();
      if (got === 'connected') { pad.rumble(0.7, 0.7, 220); return say(`Connected (${pad.direct.how}): you should have felt one short buzz. The game drives the motors itself from now on, and reads the buttons and sticks straight from the controller too; the browser will remember it. If you felt nothing, close Steam or anything else that manages the controller and press this again.`); }
      say({ none: 'No controller was picked. In the browser’s list choose the one called DualSense or Wireless Controller, then press Connect.', blocked: 'This is a preview inside another page, and the browser does not let those reach devices. It works on the game’s own page.', unsupported: 'This browser cannot do this. Chrome and Edge can.', failed: `The controller would not open: ${pad.direct.trouble || 'no reason given'}. Close Steam, DS4Windows or anything else that manages the controller, and try again.` }[got] || `The browser answered: ${got}.`);
    });
    // once the page holds the controller it reads the buttons from it (pad.js): say so when that changes, so the lines above stay true
    pad.direct.onstatus = (now, was) => { const say = (t) => { $('rumble-msg').textContent = t; stir(); }; directName();
      if (now === 'reading' && was !== 'waiting') say(`Connected (${pad.direct.how}): the game ${was === 'stopped' ? 'reads the buttons and sticks straight from the controller again' : 'now reads the buttons and sticks straight from the controller'}.`);
      else if (now === 'stopped') say(`Connected (${pad.direct.how}), but the controller has stopped sending its buttons to the page, so the game reads it through the browser again. If the buttons do nothing, unplug it, plug it back in and press this button.`);
      else if (now === 'silent') say(`Connected (${pad.direct.how}) for the motors, but the controller has not sent its buttons to the page, so the game reads them through the browser as before.`);
      else if (now === 'off' && was !== 'waiting') say('The controller was unplugged or let go: the game reads controllers through the browser again. Press this button to connect the motors again.'); };
    pad.direct.resume().then(directName);
  }
  const toggle = (id, key, apply) => {
    const b = $(id);
    const set = (v) => { show[key] = v; b.setAttribute('aria-pressed', String(v)); apply(v); };
    b.addEventListener('click', (e) => { set(!show[key]); if (e.detail > 0) b.blur(); });
    b.setAttribute('aria-pressed', String(show[key]));
  };
  toggle('show-wire', 'wire', (v) => { fish.wire.visible = v; });
  toggle('show-bones', 'bones', (v) => { fish.helper.visible = v; });

  // The Tuning drawer. Every music slider is one decision about the score. A set of them is a preset:
  // it can apply to every depth or only to the depth you are in, and travels as a short text code.
  // The turnaround's three sliders and its switch (TURN in music.js) are music sliders like the rest, as shipped here: every 4 bars (66 of
  // off/8/4/2), a walk-up of three (66 of one passing note/2/3/4), stepwise (20), keepers only (0). A code from before them gives these.
  const TURN_SHIPPED = { turn: 66, turnsize: 66, turnheight: 20, turnall: 0 };
  // The keeper heard from afar (FAR in music.js) is a switch in the same way: on as shipped (100); a code from before it gives it on.
  const FAR_SHIPPED = { farcarry: 100 };
  // The dash's cymbal (DASH in music.js; George, 29 Nov): choked (a new hit cuts the last off over 40 ms: 16 of 10 to 200 ms) and on the band's grid
  // of triplet eighths (50 of swung eighths / triplet eighths / sixteenths), both on as shipped; a code from before them gives these.
  const DASH_SHIPPED = { dashchoke: 100, dashlen: 16, dashquant: 100, dashgrid: 50 };
  for (const [k, v] of Object.entries({ ...TURN_SHIPPED, ...FAR_SHIPPED, ...DASH_SHIPPED })) { if (!MUSIC_KEYS.includes(k)) MUSIC_KEYS.push(k); SHIPPED_MUSIC.all[k] ??= v; }
  const prefs = store.get('oarfish.music', {});
  if (!prefs.all) { prefs.all = {}; for (const k of MUSIC_KEYS) if (Number.isFinite(prefs[k])) prefs.all[k] = prefs[k]; } // settings saved by the first version
  prefs.zones ||= {};
  const savePrefs = () => store.set('oarfish.music', prefs);
  const preset = (floor) => ({ ...SHIPPED_MUSIC.all, ...prefs.all, ...(SHIPPED_MUSIC.zones[floor] || {}), ...(prefs.zones[floor] || {}) });
  const zoneName = (i) => FLOORS[i].name.replace(/^The /, 'the ').replace(/,.*/, '');
  function showPreset() { // put the sliders, and the band, on whatever applies at this depth
    const p = preset(run.floor), own = !!prefs.zones[run.floor];
    for (const k of MUSIC_KEYS) { $(`m-${k}`).value = p[k]; music.set(k, p[k] / 100); }
    $('scope-all').setAttribute('aria-pressed', String(!own)); $('scope-zone').setAttribute('aria-pressed', String(own));
    $('scope-note').textContent = own ? `These sliders are set for ${zoneName(run.floor)} only.` : 'These sliders are set for every depth without its own setting.';
  }
  const presetCode = () => { const p = preset(run.floor); return `oarfish-music:1:${MUSIC_KEYS.map((k) => `${k}=${Math.round(p[k])}`).join(',')}${prefs.zones[run.floor] ? `,zone=${run.floor + 1}` : ''}`; };
  function applyCode(text) { // returns a sentence saying what happened
    const m = /oarfish-music:1:([a-z0-9=,]+)/i.exec(text || '');
    if (!m) return 'That is not a preset code. A code starts with oarfish-music:1:';
    const got = {};
    let zone = null;
    for (const part of m[1].split(',')) {
      const [k, v] = part.split('='), n = Number(v);
      if (!Number.isFinite(n)) continue;
      if (k === 'zone' && n >= 1 && n <= FLOORS.length) zone = Math.round(n) - 1;
      else if (MUSIC_KEYS.includes(k)) got[k] = clamp(Math.round(n), 0, 100);
    }
    if (!Object.keys(got).length) return 'That code has no settings in it.';
    if (!Object.keys(TURN_SHIPPED).some((k) => k in got)) Object.assign(got, TURN_SHIPPED); // a code from before the turnaround: its shipped setting
    if (!('farcarry' in got)) Object.assign(got, FAR_SHIPPED); // and from before the keeper carried far
    if (!Object.keys(DASH_SHIPPED).some((k) => k in got)) Object.assign(got, DASH_SHIPPED); // and from before the dash's cymbal had its dials
    if (zone === null) Object.assign(prefs.all, got); else prefs.zones[zone] = { ...preset(zone), ...got };
    savePrefs(); showPreset();
    if (zone !== null) return `Applied to ${zoneName(zone)} only.`;
    return prefs.zones[run.floor] ? `Applied to every depth. ${zoneName(run.floor)[0].toUpperCase()}${zoneName(run.floor).slice(1)} keeps its own setting.` : 'Applied to every depth.';
  }
  {
    const drawer = $('drawer'), tab = $('music-tab');
    tab.addEventListener('click', (e) => { const open = !drawer.classList.contains('open'); drawer.classList.toggle('open', open); tab.setAttribute('aria-expanded', String(open)); if (e.detail > 0) tab.blur(); });
    drawer.querySelectorAll('input[type=range]').forEach((el) => el.addEventListener('pointerup', () => el.blur())); // hand the keyboard back to the fish
    for (const k of MUSIC_KEYS) $(`m-${k}`).addEventListener('input', (e) => {
      (prefs.zones[run.floor] || prefs.all)[k] = +e.target.value;
      music.set(k, +e.target.value / 100); savePrefs();
    });
    const vol = $('m-volume');
    if (Number.isFinite(prefs.volume)) vol.value = prefs.volume;
    vol.addEventListener('input', () => { music.set('volume', +vol.value / 100); prefs.volume = +vol.value; savePrefs(); });
    music.set('volume', +vol.value / 100);
    $('scope-all').addEventListener('click', (e) => { delete prefs.zones[run.floor]; savePrefs(); showPreset(); if (e.detail > 0) e.currentTarget.blur(); });
    $('scope-zone').addEventListener('click', (e) => { prefs.zones[run.floor] ||= preset(run.floor); savePrefs(); showPreset(); if (e.detail > 0) e.currentTarget.blur(); });
    const msg = (t) => { $('preset-msg').textContent = t; };
    $('preset-copy').addEventListener('click', async (e) => {
      const code = presetCode(), b = e.currentTarget;
      try { await navigator.clipboard.writeText(code); msg(`Copied: ${code}`); }
      catch { $('preset-in').value = code; $('preset-in').select(); msg('Copying was blocked here. The code is in the box below, selected: copy it from there.'); }
      if (e.detail > 0) b.blur();
    });
    const apply = () => { msg(applyCode($('preset-in').value)); };
    $('preset-apply').addEventListener('click', (e) => { apply(); if (e.detail > 0) e.currentTarget.blur(); });
    $('preset-in').addEventListener('keydown', (e) => { if (e.code === 'Enter') { apply(); e.target.blur(); } });
    const mute = $('music-mute');
    const setMute = (m) => { music.mute(m); mute.setAttribute('aria-pressed', String(!m)); mute.textContent = m ? 'Sound off' : 'Sound on'; prefs.muted = m; savePrefs(); };
    mute.addEventListener('click', (e) => { setMute(!music.muted); if (e.detail > 0) mute.blur(); });
    setMute(!!prefs.muted);
    // the feel
    const as = $('f-assist');
    if (Number.isFinite(fp.assist)) as.value = fp.assist; else as.value = SHIPPED_FEEL.assist;
    const setAssist = () => { feel.assist = +as.value / 100; fp.assist = +as.value; store.set('oarfish.feel', fp); };
    as.addEventListener('input', setAssist);
    feel.assist = +as.value / 100;
    const sd = $('f-shed'); // "Shed: segments given up" (1 to SHED_MOST): read at the next shed; kept as the other settings are
    sd.value = Number.isFinite(fp.shed) ? clamp(Math.round(fp.shed), 1, SHED_MOST) : SHIPPED_FEEL.shed;
    const setShed = () => { feel.shed = clamp(Math.round(+sd.value), 1, SHED_MOST); fp.shed = feel.shed; store.set('oarfish.feel', fp); };
    sd.addEventListener('input', setShed);
    feel.shed = clamp(Math.round(+sd.value), 1, SHED_MOST);
    { // "Keep the oarfish straight, not following the camera angle" (small4, the owner's call of 4 Dec): off as shipped, kept as the other settings are.
      // A row made here, after the Camera row (index.html untouched); its words set as text. Only the view's tilt stops aiming the fish (readInput).
      const row = document.createElement('label'); row.className = 'sw mouse'; row.id = 'f-straight-row';
      const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = 'Keep the oarfish straight';
      const ld = document.createElement('i'); ld.className = 'ld';
      const box = document.createElement('input'); box.type = 'checkbox'; box.id = 'f-straight';
      const st = document.createElement('span'); st.className = 'st';
      const fn = document.createElement('span'); fn.className = 'fn'; fn.textContent = 'Not following the camera angle: tilting the view no longer takes it up or down. Rise and Dive still do.';
      row.append(nm, ld, box, st, fn);
      const camRow = document.querySelector('#pause .rw.mouse'); if (camRow) camRow.after(row); else $('f-look')?.closest('.dial')?.before(row);
      feel.straight = typeof fp.straight === 'boolean' ? fp.straight : SHIPPED_FEEL.straight; box.checked = feel.straight;
      box.addEventListener('change', (e) => { feel.straight = !!e.target.checked; fp.straight = feel.straight; store.set('oarfish.feel', fp); });
    }
    // Settings "Colours" (grade.js, 5 Dec): a filter on the canvas only, none at all while every slider is neutral; its row, its page and its store are grade.js's
    import('./grade.js').then(({ mountGrade }) => mountGrade({ canvas })).catch((e) => console.error(e));
  }

  // what the player is asking for this frame
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), plane = new THREE.Plane(), hit = new THREE.Vector3();
  const input = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false, aim: null };
  const dirVec = new THREE.Vector3(), aimVec = new THREE.Vector3();
  // What sprinting and dashing cost. Nothing, unless something is hunting the fish: then a sprint drains the bar,
  // a dash takes a third of it, and an empty bar means swimming at the ordinary pace until some of it is back.
  function effort(dt, inp) {
    const hunt = foes.state.danger > 0 || (sum ? sum.state.danger >= 0.5 : false) || (guard ? guard.state.danger >= 0.5 : false);
    run.hunted = hunt ? STAMINA.linger : Math.max(0, run.hunted - dt);
    const taxed = run.hunted > 0;
    run.dashCool = Math.max(0, run.dashCool - dt); run.rest += dt;
    inp.dash = false; inp.winded = false;
    const cost = (STAMINA.dash * mods.dashCost) / mods.stamina; // shells change what a dash costs and how long the bar lasts
    if (inp.dashNow && !inp.coil && run.dashCool <= 0 && (!taxed || run.stamina >= cost - 1e-6)) {
      inp.dash = true; inp.dashScale = mods.dashScale * (run.charge >= 1 ? LENGTH.charge.reach : 1); run.dashCool = STAMINA.cool * mods.dashCool;
      if (taxed) { run.stamina = Math.max(0, run.stamina - cost); run.rest = 0; }
      moment('dash');
    }
    if (inp.sprint && inp.dir && !inp.coil) {
      if (run.winded) inp.winded = true;
      else if (taxed) {
        run.stamina -= (dt / (STAMINA.sprint * mods.stamina)) * (run.harmony >= OARS.top ? OARS.sprint : 1); run.rest = 0; // in full harmony a sprint costs half
        if (run.stamina <= 0) { run.stamina = 0; run.winded = true; inp.winded = true; }
        say('stamina', 'The ring by your head is your stamina. Sprints use it only while hunted.', 7);
      }
    }
    if (!taxed) run.stamina = Math.min(1, run.stamina + dt / 1.2);
    else if (run.rest > STAMINA.pause) run.stamina = Math.min(1, run.stamina + dt / STAMINA.regen);
    if (run.winded && run.stamina >= cost) run.winded = false;
  }
  const ringable = () => { const big = sum?.ring || guard?.ring, mr = mason?.ring; const l = big ? [...world.schools, big] : world.schools; return mr ? [...l, mr] : l; }; // swarms, and the Sum's head while it holds still
  const ringableToo = () => [...(world.react?.posts || []), ...(world.react?.fragments || []).map((f) => f.ring)]; // and, when none of those is in reach, a capstan or a fragment in the ruins
  // what the wrap keys would go round from here, and how far off it is: the nearest swarm or keeper in reach, else the nearest thing in the ruins
  function nearestRing() {
    let t = null, td = Infinity;
    if (run.haul) return { t, td }; // a body with a load in it goes round nothing
    for (const list of [ringable(), ringableToo()]) {
      for (const sc of list) {
        if (sc.left <= 0 || !sc.can || sc.threat < 0.3) continue;
        const d = Math.hypot(sc.x - rig.snout.x, sc.z - rig.snout.z);
        if (d < sc.orbit * 2.4 + 1.2 && d < td) { t = sc; td = d; }
      }
      if (t) break;
    }
    return { t, td };
  }
  // the nearest swarm the body could take, and which way round it the fish is already heading
  function wrapSide() {
    const { t, td } = nearestRing();
    if (t) return rig.forward.x * (rig.snout.z - t.z) - rig.forward.z * (rig.snout.x - t.x) >= 0 ? 1 : -1;
    return Math.abs(rig.yawRate) > 0.25 ? Math.sign(rig.yawRate) : side;
  }
  // ---- the keyboard's swim ramps up from slow (George: "swim ramping up from slow as you hold"). A direction key first pressed swims the fish at the
  // slowest a controller's stick gives (`amount` 0: SPEED.swim * 0.45, about 1.5 m/s, the target rig.js eases the body toward), so a tap or a short
  // hold is a slow, careful swim; held, it builds smoothly (an S-curve) to today's full swim over `full` seconds. Turning, or changing keys, while any
  // direction key stays down keeps what has been built; letting go of all of them starts it again. A held sprint swims at the sprint as before (the ramp
  // goes on building under it), and the stick, the mouse and a finger are as they were: only the keys ramp.
  const KEY_RAMP = { from: 0, full: 1.0 }; // from: the amount at the first press (0 the stick's slowest, 1 full); full: seconds of holding to full swim
  const keyRamp = { t: 0, amount: 1 };
  function rampKeys(dt, held) { keyRamp.t = held ? Math.min(KEY_RAMP.full, keyRamp.t + dt) : 0; const u = KEY_RAMP.full > 0 ? keyRamp.t / KEY_RAMP.full : 1; return (keyRamp.amount = KEY_RAMP.from + (1 - KEY_RAMP.from) * u * u * (3 - 2 * u)); }
  Object.defineProperty(window, '__keyRamp', { get: () => ({ ...keyRamp, ...KEY_RAMP }), configurable: true }); // for the checks
  function readInput(dt = 0) {
    let ix = (kd('right') ? 1 : 0) - (kd('left') ? 1 : 0), iy = (kd('up') ? 1 : 0) - (kd('down') ? 1 : 0), amount = 1;
    const keyed = !!(kd('right') || kd('left') || kd('up') || kd('down')); amount = rampKeys(dt, keyed); if (!keyed) amount = 1; // (see KEY_RAMP)
    const P = pad.state, mouse = feel.mode === 'look' && (look.locked || (look.free && look.over)) ? look.buttons : 0;
    input.dir = null; input.amount = 1; input.gentle = false; input.aim = null;
    const sprintKey = kd('sprint') || !!(mouse & 2) || pd('sprint', 0.3) || held.dash || latch.sprint;
    if (keyed && sprintKey) amount = 1; // a sprint is a sprint from the first moment, as it was
    input.sprint = sprintKey; input.dashNow = sprintKey && !wasSprint; input.dash = false; input.winded = false; // pressing the sprint button is the dash; holding it on is the sprint
    wasSprint = sprintKey;
    // the one-button wrap (left mouse button, or whatever is bound to it) picks its own side, once, when it goes down; the left and right ones still choose
    const wrap = !!(mouse & 1) || kd('wrap') || pd('wrap', 0.35) || latch.wrap || held.wrap;
    if (wrap && !wasWrap) side = wrapSide();
    wasWrap = wrap;
    input.coil = (kd('wrapL') || pd('wrapL', 0.35) ? 1 : 0) - (kd('wrapR') || pd('wrapR', 0.35) ? 1 : 0) || (wrap ? side : 0);
    if (input.coil) side = input.coil;
    input.tight = sprintKey; // sprint while coiling winds a tight spiral
    input.coilR = (bodyMetres() - 0.05) / (wrapRule(feel.assist).sweep + 0.35); // a plain coil is just tight enough to count as a wrap
    input.vertical = clamp((kd('rise') || held.rise || pd('rise') ? 1 : 0) - (kd('dive') || held.dive || pd('dive') ? 1 : 0), -1, 1);
    if (!ix && !iy && (P.lx || P.ly)) { ix = P.lx; iy = -P.ly; amount = Math.min(1, Math.hypot(ix, iy)); } // the stick also says how fast
    if (!ix && !iy && tc.stick.mag > 0) { ix = tc.stick.x; iy = tc.stick.y; amount = Math.min(1, tc.stick.mag); } // the touch screen's stick (touch.js), read as a controller's
    // the mouse on the plate: which of its buttons are down. Both together is forward, and forward is where the view points.
    let btns = 0; if (feel.mode === 'point') for (const [id, p] of pointers) if (p.mouse) { btns = p.buttons & 3; mouseId = id; }
    const both = btns === 3;
    if (both && !ix && !iy) iy = 1;
    if (ix || iy) {
      // relative to the camera: up on the keyboard is away from the viewer
      const s = Math.sin(cam.yaw), c = Math.cos(cam.yaw);
      input.dir = dirVec.set(c * ix - s * iy, 0, -s * ix - c * iy).normalize();
      input.amount = amount;
      // the adventure camera also aims the fish up and down: forward goes where the view points, back goes the other way.
      // A little either side of level changes nothing, so the fish holds its depth until the view is tilted on purpose.
      // Settings "Keep the oarfish straight" (feel.straight, off as shipped): the view's tilt no longer aims it; it turns as ever and holds its depth, Rise and Dive alone take it up and down
      if ((feel.mode === 'look' || both) && !feel.straight) { // and so does the plate's view while both mouse buttons are held
        const tilt = (feel.mode === 'look' ? LOOK_LEVEL : PLATE_LEVEL) - cam.pitch, past = Math.abs(tilt) - (feel.mode === 'look' ? 0.1 : 0.15); // a held mouse wanders more than a locked one: the plate forgives a little more
        if (past > 0) input.vertical = clamp(input.vertical + Math.sign(tilt) * Math.min(1, past / 0.5) * (iy / Math.hypot(ix, iy)) * amount, -1, 1);
      }
    } else if ((steerId !== null && pointers.has(steerId)) || btns === 2) {
      // swim to the point under the pointer, at the fish's own depth: a finger, or the mouse with its right button down
      const p = pointers.get(btns === 2 ? mouseId : steerId), r = canvas.getBoundingClientRect();
      ndc.set(((p.x - r.left) / r.width) * 2 - 1, -((p.y - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      plane.set(THREE.Object3D.DEFAULT_UP, -rig.pos.y);
      if (ray.ray.intersectPlane(plane, hit)) {
        input.aim = aimVec.copy(hit);
        dirVec.set(hit.x - rig.pos.x, 0, hit.z - rig.pos.z);
        const d = dirVec.length();
        if (d > 0.7) {
          input.dir = dirVec.multiplyScalar(1 / d);
          input.gentle = true; // slow right down as it reaches the pointer
          input.amount = clamp((d - 0.7) / 5.5, 0, 1);
          input.sprint = input.sprint || d > 9.5;
        }
      }
    }
    return input;
  }
  // The loop assist. Near a swarm the body is long enough to take, steering is drawn onto the ring just
  // outside the ball: gently if the player is already circling, fully if they hold a coil key or point at
  // the swarm itself. Steering away from the ring drops it at once. `feel.assist` scales all of it.
  const assisted = { dir: new THREE.Vector3(), amount: 1, vertical: 0, sprint: false, gentle: true, coil: 0, tight: false, bite: false };
  function assist(inp) {
    const a = feel.assist;
    if (a < 0.02 || inp.tight) return inp;
    const { t, td } = nearestRing();
    if (!t) return inp;
    const rx = (rig.snout.x - t.x) / (td || 1e-3), rz = (rig.snout.z - t.z) / (td || 1e-3); // from the swarm out to the nose
    let sense = rig.forward.x * rz - rig.forward.z * rx >= 0 ? 1 : -1, full = false; // keep going the way the fish already turns
    if (a >= 0.25 && inp.coil) { full = true; sense = inp.coil; }
    else if (a >= 0.25 && inp.aim && Math.hypot(inp.aim.x - t.x, inp.aim.z - t.z) < t.orbit + 0.35) full = true;
    const pull = clamp((t.orbit - td) * 1.6, -0.95, 0.95); // back out to the ring, or in to it
    const dx = sense * rz + rx * pull, dz = -sense * rx + rz * pull, dl = Math.hypot(dx, dz) || 1;
    const cap = clamp((Math.min(SPEED.swim, 2.5 * t.orbit) - SPEED.idle * 1.6) / (SPEED.swim - SPEED.idle * 1.6), 0.1, 1); // slow enough to hold the turn
    Object.assign(assisted, { vertical: inp.vertical, sprint: false, dash: inp.dash, bite: inp.bite, coil: 0, tight: false, gentle: true });
    if (full) { assisted.dir.set(dx / dl, 0, dz / dl); assisted.amount = cap; return assisted; }
    if (!inp.dir || inp.sprint) return inp;
    const agree = (inp.dir.x * dx + inp.dir.z * dz) / dl;
    if (agree < 0.2) return inp; // the player is steering somewhere else
    const near = clamp(1 - Math.abs(td - t.orbit) / (t.orbit + 0.8), 0, 1);
    const w = a * 0.8 * clamp((agree - 0.2) / 0.5, 0, 1) * (0.35 + 0.65 * near);
    assisted.dir.set(lerp(inp.dir.x, dx / dl, w), 0, lerp(inp.dir.z, dz / dl, w)).normalize();
    assisted.gentle = inp.gentle;
    assisted.amount = lerp(inp.amount, Math.min(inp.amount, inp.gentle ? cap : clamp((2.5 * t.orbit - SPEED.swim * 0.45) / (SPEED.swim * 0.55), 0, 1)), w);
    return assisted;
  }
  const scripted = { dir: new THREE.Vector3(), amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, bite: false };
  const idle = { dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, bite: false };

  // ---------------------------------------------------------------- camera and light
  const want = new THREE.Vector3(), camPos = new THREE.Vector3();
  function placeCamera(dt) {
    const bedH = riftChase.on ? () => -1e5 : world.height; // (the chase: falling below the band, there is no bed for the camera to keep over)
    const N = rig.joints.length - 1, V = VIEW[feel.mode];
    want.copy(rig.joints[0]).lerp(rig.joints[Math.min(5, N)], 0.5).addScaledVector(rig.forward, rig.speed * 0.32);
    if (adrift.on) want.copy(adrift.focus); // performing in place, it is not followed: the view rests on the figure
    else if (arriveLook.t > 0 && nestMade && !nestMade.start) { // (descent2) the beat on the nest after coming down a rift (NEST_LOOK)
      const L = NEST_LOOK, e = Math.min(1, arriveLook.t / L.out), k = L.pull * e * e * (3 - 2 * e);
      want.x += wrapD(nestMade.x - want.x) * k; want.z += wrapD(nestMade.z - want.z) * k; want.y += (nestMade.y + L.over - want.y) * k;
      if (run.state === 'play' || run.state === 'arrive') arriveLook.t -= dt; }
    focus.lerp(want, dt ? 1 - Math.exp(-3.4 * dt) : 1);
    if (cam.ease) { // a move the game asked for, such as swinging in behind the fish; any look input cancels it
      const k = dt ? 1 - Math.exp(-(cam.ease.rate || 5) * dt) : 1;
      cam.yaw += wrapPi(cam.ease.yaw - cam.yaw) * k; cam.pitch += (cam.ease.pitch - cam.pitch) * k;
      cam.ease.t -= dt || 1;
      if (cam.ease.t <= 0) cam.ease = null;
    }
    cam.pitch = clamp(cam.pitch, V.low, 1.4);
    cam.dist = damp(cam.dist, 10.6 + 1.2 * bodyMetres() + Math.max(guard?.view || 0, mason?.view || 0), dt ? 1.5 : 1e3, dt || 1); // step back as the body grows, and while the tall Keeper is near (guard.view)
    cam.fov = damp(cam.fov, V.fov, dt ? 3 : 1e3, dt || 1); cam.k = damp(cam.k, V.k, dt ? 3 : 1e3, dt || 1);
    if (Math.abs(camera.fov - cam.fov) > 0.01) { camera.fov = cam.fov; camera.updateProjectionMatrix(); }
    cam.ck = dt ? damp(cam.ck ?? 1, riftChase.on ? CHASE.near : 1, 1.6, dt) : (cam.ck ?? 1); // (the chase: the view comes in while falling)
    const d = cam.dist * cam.zoom * cam.fit * cam.k * cam.ck, cp = Math.cos(cam.pitch), sy = Math.sin(cam.yaw), cy = Math.cos(cam.yaw);
    camPos.set(focus.x + sy * cp * d, focus.y + Math.sin(cam.pitch) * d, focus.z + cy * cp * d);
    // inside the domed temple, the camera stays inside with the fish (landmarks.js roomPull): it comes in along its line to the fish, quickly, and
    // goes back out slowly, so nothing pops (the owner, 4 Dec: the temple was 'blocking camera most time you're in it')
    const room = world.landmark?.kind === 'temple' ? roomPull(world.landmark, focus, camPos, world.wrap) : world.landmark?.dome ? towerPull(world.landmark, focus, camPos, world.wrap) : 1; // (the coiled ancestor's tower, under his dome: landmarks.js towerPull)
    cam.room = dt ? damp(cam.room ?? 1, room, room < (cam.room ?? 1) ? 5 : 1.4, dt) : room;
    if (cam.room < 0.999) camPos.lerpVectors(focus, camPos, cam.room);
    camPos.y = Math.max(camPos.y, bedH(camPos.x, camPos.z) + 1.2); // a low camera skims the seabed
    // ...and if a rise in the seabed still stands between it and the fish, it comes in to the last clear point
    let clear = 1;
    for (let i = 2; i < 10; i++) {
      const t = i / 10;
      if (lerp(focus.y, camPos.y, t) < bedH(lerp(focus.x, camPos.x, t), lerp(focus.z, camPos.z, t)) + 0.3) { clear = Math.max(0.4, (i - 1) / 10); break; }
    }
    cam.pull = dt ? damp(cam.pull, clear, clear < cam.pull ? 12 : 2, dt) : clear;
    if (cam.pull < 0.999) { camPos.lerpVectors(focus, camPos, cam.pull); camPos.y = Math.max(camPos.y, bedH(camPos.x, camPos.z) + 1.2); }
    if (riftChase.on) riftChase.keepIn(camPos); // (the chase: the camera stays inside the shaft's walls)
    const shook = cam.shake * feel.shake; cam.shook = shook; // every shake in the game, scaled by the Settings dial "Screen shake" (feel.shake: 0 off to 1 full)
    if (shook) { camPos.x += (Math.random() - 0.5) * shook; camPos.y += (Math.random() - 0.5) * shook; camPos.z += (Math.random() - 0.5) * shook; }
    camera.position.copy(camPos);
    camera.lookAt(focus);
    const F = world.floor;
    scene.fog.near = d * F.fog[0];
    scene.fog.far = d + F.fog[1] * REACH.k + end.vista * 80; // the closed circle is seen whole, from far above (REACH.k: the render distance test, reach.js; 1 as shipped)
    // sinking into the rift's cloud, it closes round: sight comes in to a few metres and takes the cloud's colour.
    // A new band is arrived at the same way, out of it.
    const R = world.rift, into = R && R.in(rig.pos.x, rig.pos.z) > R.ledge - 1.5 ? clamp((R.ledgeY - 0.9 - rig.pos.y) / 3, 0, 1) : 0;
    cam.murk = dt ? damp(cam.murk || 0, into * into * (3 - 2 * into), 3.5, dt) : (cam.murk || 0);
    if (cam.murk > 0.002 || cam.murky) {
      scene.fog.near = lerp(scene.fog.near, 0.4, cam.murk); scene.fog.far = lerp(scene.fog.far, d + 6, cam.murk);
      scene.fog.color.set(F.water); if (R) scene.fog.color.lerp(R.murk, cam.murk);
      scene.background.copy(scene.fog.color); cam.murky = cam.murk > 0.002;
    }
    if (riftChase.on) { riftChase.fog(scene.fog, scene.background, d); cam.murky = true; } // the chase's mist: the cloud above, the band below's water rising
    { const far = Math.max(REACH.camFar * REACH.k, scene.fog.far + REACH.margin, crater.on ? REACH.camFar : 0); // the far plane goes with the render distance (the crater's dome, 200 m off, kept while it is on)
      if (Math.abs(camera.far - far) > 1) { camera.far = far; camera.updateProjectionMatrix(); } }
    crater.update(camera, world, cam.murk || 0, end.vista || 0, scene.fog.color); // (after the fog and the camera: it fades with the rift's cloud)
    sun.position.copy(focus).add(crater.sunOffset(SUN_OFFSET, sunOff));
    sun.target.position.copy(focus);
    world.dress?.(focus, dressView()); // (review polish: small things by what the camera can show, sight.js block) (the last hall is a world of its own kind, with no dressing) what casts is whatever stands in the sun's box where it now is: this catches a cut, which moves it all at once
    lamp.position.set(rig.pos.x + sy * 2.4, rig.pos.y + 3, rig.pos.z + cy * 2.4); // above and on the viewer's side, so the flank is lit
    { const c = run.charge, full = c >= 1, beat = full ? 0.5 + 0.5 * Math.sin(world.time.value * 7) : 0; // the crest: a glow over the head that grows as it fills, and beats when it is full
      const F = fryCrest; F.steps = debtOwed() > 0 ? phraseStep(run.debt) : 0; F.flash = Math.max(0, F.flash - dt);
      crest.position.copy(rig.joints[0]).y += 0.3;
      if (c > 0 || (!F.steps && F.flash <= 0 && F.owner === 'charge')) { // the charge's, as it always was
        if (F.owner !== 'charge') { F.owner = 'charge'; crest.material.color.copy(F.gold); }
        crest.scale.setScalar(c > 0 ? 0.5 + 0.9 * c + 0.3 * beat : 0.01); crest.material.opacity = damp(crest.material.opacity, c > 0 ? 0.2 + 0.4 * c + 0.2 * beat : 0, 6, dt);
      } else { // the fry's count: a small pink glow a step brighter a fish, and a flash as the segment comes back; it hands the sprite back once dark
        if (F.owner !== 'fry') { F.owner = 'fry'; crest.material.color.copy(F.pink); }
        const s = F.steps / FRY.phrase.notes, f = F.flash / FRY.phrase.flash;
        crest.scale.setScalar(F.steps || f > 0 ? Math.max(0.5 + 0.7 * s, 0.6 + 1.0 * f) : 0.01); crest.material.opacity = Math.max(damp(crest.material.opacity, F.steps ? 0.15 + 0.4 * s : 0, 8, dt), 0.75 * f);
        if (!F.steps && f <= 0 && crest.material.opacity < 0.005) { F.owner = 'charge'; crest.material.color.copy(F.gold); crest.material.opacity = 0; }
      } }

    seeFish(); // (review polish) the window round the fish, where the camera now is (switched off since skeleton-look: SEE.on in sight.js)
    ringsStep(dt); // (review polish) rings fade in
  }
  // ---- review polish: the window round the fish (sight.js). Whatever stands between the camera and the fish is stippled away round it,
  // and whatever is right in front of the lens; world.js hands its standing materials to it. Off in the testing tools' `devSee.window`, and
  // off for everyone while `SEE.on` is false (it is: the skeleton, `boneMat`, shows the fish through things instead).
  const seeSize = new THREE.Vector2();
  function seeFish() {
    camera.updateMatrixWorld(); renderer.getDrawingBufferSize(seeSize);
    aimSight(camera, rig.joints, seeSize.x, seeSize.y, devSee.window !== false);
  }
  // small dressing is drawn by what the camera can show (world.js, VIEW_REACH): where it is, which way it looks across the bed, how far the fog lets it see
  const dressAt = { x: 0, z: 0, fx: 0, fz: 1, far: 60 }, dressDir = new THREE.Vector3();
  function dressView() { camera.getWorldDirection(dressDir); const l = Math.hypot(dressDir.x, dressDir.z);
    if (l > 0.05) { dressAt.fx = dressDir.x / l; dressAt.fz = dressDir.z / l; } dressAt.x = camera.position.x; dressAt.z = camera.position.z; dressAt.far = scene.fog ? scene.fog.far : 60; return dressAt; }
  // Rings fade in (review polish). Every ring in the game is a one-pixel line that its owner (world.js, reef.js, foes.js, boss.js, guards.js) shows
  // or hides at once, which popped it on at a fixed distance. Here, without touching any owner: each line's own share of light, `k`, comes up
  // from nothing over `RINGS.fade` seconds of the dive from the moment it is shown; while it is drawn, its material is swapped for a copy with
  // that share in it and put back straight after (so an owner never sees the copy); and two more copies of it, a pixel to the side and a pixel
  // up, are drawn with it at `RINGS.halo` of its light, so that it reads as a line two pixels wide from either camera without being heavy.
  // Hiding is as it was (at once): the checks read `.visible`, and it stays the owner's.
  const RINGS = { fade: 0.6, halo: 0.55, every: 0.5 };
  const ringState = new Map(), ringNudge = { x: { value: new THREE.Vector2() }, y: { value: new THREE.Vector2() } }, ringHalo = new THREE.Group();
  let ringScan = 0;
  // the rings round what can be looped, in the look chosen on the Workbench (rings.js; the owner, 29 Nov): `today` leaves every line as it was;
  // another look draws them itself and keeps the owners' lines out of the picture by their layers (ringsBefore skips those)
  const ringVisit = (fn) => { for (const sc of world?.schools || []) if (sc.ring) fn(sc.ring, sc.arc, sc); const L = sum?.lines; if (L) fn(L.ring, L.arc, L.target); };
  let ringClock = 0;
  const ringLike = (o) => o.isLine && o.material && o.material.isLineBasicMaterial && !o.material.vertexColors && o.material.depthTest !== false;
  function ringsStep(dt) {
    if ((ringScan -= dt || 0) <= 0 || !dt) { ringScan = RINGS.every; const seen = new Set();
      scene.traverse((o) => { if (ringLike(o)) { seen.add(o); if (!ringState.has(o)) ringState.set(o, { k: 0, was: false, copies: new Map() }); } });
      for (const o of ringState.keys()) if (!seen.has(o)) ringState.delete(o); }
    for (const [o, st] of ringState) { let on = true; for (let p = o; p; p = p.parent) if (!p.visible) { on = false; break; }
      if (on && !st.was) st.k = 0; st.was = on; st.k = on ? Math.min(1, st.k + (dt || 0) / RINGS.fade) : 0; }
  }
  const ringCopy = (st, base) => { let c = st.copies.get(base); if (c) return c;
    const nudge = (m, u) => { m.onBeforeCompile = (sh) => { sh.uniforms.uNudge = u; sh.vertexShader = 'uniform vec2 uNudge;\n' + sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n  gl_Position.xy += uNudge * gl_Position.w;'); }; m.customProgramCacheKey = () => `ring-nudge-${u === ringNudge.x ? 'x' : 'y'}`; return m; };
    c = { fade: base.clone(), x: nudge(base.clone(), ringNudge.x), y: nudge(base.clone(), ringNudge.y) };
    for (const m of [c.fade, c.x, c.y]) m.transparent = true;
    st.copies.set(base, c); return c; };
  const ringDrawn = [];
  function ringsBefore() { renderer.getDrawingBufferSize(seeSize); ringNudge.x.value.set(2 / seeSize.x, 0); ringNudge.y.value.set(0, 2 / seeSize.y);
    { const now = performance.now(), dt = ringClock ? Math.min(0.1, (now - ringClock) / 1000) : 0; ringClock = now; ringLooks.frame(dt, ringVisit, camera, renderer); }
    for (const [o, st] of ringState) { if (!o.visible || !o.parent || !o.layers.test(camera.layers)) continue; const base = o.material, c = ringCopy(st, base);
      for (const m of [c.fade, c.x, c.y]) { m.color.copy(base.color); m.blending = base.blending; m.depthWrite = base.depthWrite; m.fog = base.fog; }
      c.fade.opacity = base.opacity * st.k; c.x.opacity = c.y.opacity = base.opacity * st.k * RINGS.halo;
      o.material = c.fade; ringDrawn.push([o, base]);
      for (const m of [c.x, c.y]) { let t = st[m === c.x ? 'tx' : 'ty']; if (!t) { t = st[m === c.x ? 'tx' : 'ty'] = new THREE.Line(o.geometry, m); t.matrixAutoUpdate = false; t.frustumCulled = false; }
        t.geometry = o.geometry; t.material = m; t.renderOrder = o.renderOrder; o.updateWorldMatrix(true, false); t.matrix.copy(o.matrixWorld); t.matrixWorld.copy(o.matrixWorld); ringHalo.add(t); } }
    if (ringHalo.children.length) scene.add(ringHalo); }
  function ringsAfter() { for (const [o, base] of ringDrawn) o.material = base; ringDrawn.length = 0; ringHalo.clear(); scene.remove(ringHalo); }
  window.__sight = { SEE, SIGHT, devSee, fish: () => fish, rings: ringState, RINGS, guardEvent: (k, p) => guardGame.event(k, p), say: (...a) => say(...a) }; // for the checks and tools (tools/sight_fn.mjs)
  // ---- end review polish
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setSize(w, h, false); stir(); // a canvas that changes size is wiped
    camera.aspect = w / h;
    cam.fit = Math.max(1, Math.pow(1.35 / camera.aspect, 0.8)); // step back on tall screens
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();

  // ---------------------------------------------------------------- one tick of the game
  const ctx = { joints: null, snout: rig.snout, focus, time: 0, fear: 1.75 };
  const sctx = {};
  const body = { joints: rig.joints, snout: rig.snout, total: 3.5, assist: feel.assist };
  function step(dt, forced) {
    let inp = forced || (adrift.on ? figures(dt) : readInput(dt));
    if (masonDaze > 0) { masonDaze -= dt; if (run.state === 'play') inp = idle; } // (bounced off the Mason's jar: nothing asked is done for a moment)
    struck.clear(); latch.sprint = latch.wrap = false; // read: what was pressed while the dive was held is in this step's input
    if (run.state === 'play' && run.haul && (inp.coil || inp.tight)) inp = { ...inp, coil: 0, tight: false }; // a body with a load in it cannot coil
    if (run.state === 'play') { effort(dt, inp); inp = assist(inp); }
    run.stateT += dt;
    if (run.state === 'play') run.time += dt;
    ana.frame(dt, run.state === 'play', adrift.on); // (analytics: a number added; every quarter second a look at where the fish is)
    scripted.sprint = false; scripted.gentle = false;
    if (run.state === 'play') petStep(dt);
    descentStep(dt); respawnStep(dt); // (the descent: its clock and save, the heap, the waiting shells; what the band spends coming back)
    if (run.state === 'arrive') { // sinking in from the band above
      scripted.dir.copy(rig.forward).setY(0).normalize(); scripted.vertical = -0.9; scripted.amount = 0.6;
      inp = scripted;
      if (run.stateT > 1.5) run.state = 'play';
    } else if (run.state === 'chase') { // falling after the swarm (chase.js): the player steers, the water carries it down
      inp = riftChase.input(inp); riftChase.before(dt);
    } else if (run.state === 'descend') {
      scripted.dir.copy(rig.forward).setY(0).normalize(); scripted.vertical = -1; scripted.amount = 0.3;
      inp = scripted;
      if (run.stateT > 0.8) { const owed = run.toll, spared = run.spared, before = shellsNow(); run.toll = run.spared = 0;
        const chased = riftChase.on; if (chased) { cam.pitch = run.chase.pitch; cam.ease = null; riftChase.stop(); run.chase.grew = run.segs - run.chase.segs0; ana.chase(run.chase.band, run.chase.fish, run.chase.of, run.chase.secs, run.chase.grew); } // (the seam for the toll's next job: run.chase.grew is the length caught on the way down, in segments, before the toll)
        enterFloor(run.floor + 1, true); $('fade').classList.remove('on'); payToll(owed, spared);
        descent.snap = { band: run.floor, shells: SNAP_AFTER_TOLL ? shellsNow() : before }; descent.waiting = []; ana.snap(run.floor, descent.snap.shells.map((x) => x.type)); saveNow('arrive'); } // the checkpoint: only the rift writes it
    } else if (run.state === 'refused') { // too short for the rift: it is carried back up out of it
      scripted.dir.copy(rig.forward).setY(0).normalize(); scripted.vertical = 1; scripted.amount = 0.5;
      inp = scripted;
      if (run.stateT > 1.1) run.state = 'play';
    } else if (run.state === 'opening') { // the Sum lets go and the seabed begins to shake
      inp = idle; end.quake = Math.min(1, run.stateT / 3);
      if (run.stateT > 5.5) { run.state = 'rise'; run.stateT = 0; }
    } else if (run.state === 'rise') { // up through every band it came down, in one swim, the ruins coming down behind it
      end.turn += dt * 0.4; end.quake = 1;
      scripted.dir.set(Math.sin(end.turn), 0, Math.cos(end.turn)); scripted.vertical = 1; scripted.amount = 1; scripted.sprint = true;
      inp = scripted;
      if (!end.swap && rig.pos.y > world.ceiling - 4.5) { end.swap = 1e-3; fade(true, run.floor > 0 ? FLOORS[run.floor - 1].water : SKY, 0.35); }
      if (end.swap && (end.swap += dt) > 0.45) { end.swap = 0; if (run.floor > 0) riseInto(run.floor - 1); else surface(); fade(false, fadeEl.style.background, 0.5); }
    } else if (run.state === 'surface') { // it breaks the surface and circles the raft
      circling(world.raft.position.x, world.raft.position.z, 5.2, scripted.dir); scripted.vertical = 1; scripted.amount = 0.5; scripted.gentle = run.stateT > 3;
      inp = scripted;
      if (run.stateT > 13) finish();
    } else if (run.state === 'closing') { // it takes its place along the inside of the ring
      const h = world.hall;
      circling(h.x, h.z, h.R - 3, scripted.dir); scripted.vertical = clamp((h.y + 2.2 - rig.pos.y) * 0.5, -0.6, 0.6); scripted.amount = 0.45; scripted.gentle = true;
      inp = scripted;
      end.vista = Math.min(1, run.stateT / 5); cam.zoom = damp(cam.zoom, 2.6, 0.5, dt);
      if (run.stateT > 11) finish();
    } else if (run.state === 'dead') { inp = idle; if (run.stateT > DEATH.fade + DEATH.hold) respawn(); else if (run.stateT > DEATH.fade + 0.1) respawnKeeper(); } // the water closed in: back at the nest (the keeper made again a beat before)
    else if (run.state === 'won') inp = idle;
    cam.shake = calm ? 0 : 0.16 * end.quake + 0.22 * run.kick;
    if (jolt.t > 0) { const k = jolt.t / FEEL.bite.shake.time; jolt.t = Math.max(0, jolt.t - dt); if (!calm) cam.shake = Math.max(cam.shake, FEEL.bite.shake.amp * k * k); } // a bite's shake (FEEL.bite.shake), dying away
    stage.classList.toggle('cine', cine()); // the endings play with the help put away
    if (run.state === 'play') end.quake = Math.max(0, end.quake - dt * 0.5);
    fall(dt);
    run.safe = Math.max(0, run.safe - dt); run.hush = Math.max(0, (run.hush || 0) - dt);
    curStep(dt); // (the currents: carries the body before it swims, so its own swim is what is left)
    rig.update(dt, inp, riftChase.on ? riftChase.arena : arena); // (the chase: the shaft is its world, no bed and its walls)
    if (run.state === 'chase') { if (riftChase.after(dt)) endChase(); else { const k = riftChase.chase.k, A = FLOORS[run.floor], B = FLOORS[Math.min(run.floor + 1, FLOORS.length - 1)]; // the light goes from the band above's to the band below's (applyLook sets it whole on arrival)
      hemi.intensity = lerp(A.hemi, B.hemi, k); sun.intensity = lerp(A.sun, B.sun, k); lamp.intensity = lerp(A.lamp, B.lamp, k); hemi.color.set(A.sky).lerp(_chaseC.set(B.sky), k); } }
    else if (run.state === 'play') riftChase.mouthStep(dt, { band: run.floor, on: chaseOn() && !!world.rift && run.floor < FLOORS.length - 1, open: !guard || guard.done, gate: world.gate, fish: rig.pos });
    gateStep(dt);
    tail.step(dt); // (tail.js) buds, the wound, the flinch and the calm sign, after the rig has posed the body
    sandFx(dt); // (bed24, sand.js) puffs and trails where the body and the Keeper's feet meet the sand
    discs.update(dt, { take: run.state === 'play' && !adrift.on, focus, time: world.time.value, visible: fish.mesh.visible }); // (discs.js) taken, drifting, and the coat laid on the body as it is posed
    if (adrift.on) rig.asked = SPEED.idle; // the show is not the player: nothing is asked for (sandflat.js's market reads a fish left alone as let be, whatever figure it swims)
    if (run.state === 'play' && rig.dashT > 0) for (const u of world.urns) { // a dash breaks a sealed jar open
      if (u.broken || Math.hypot(wrapD(rig.snout.x - u.x), wrapD(rig.snout.z - u.z)) > u.col.r + 0.85 || rig.snout.y > u.y + u.size + 0.4) continue;
      world.breakUrn(u); sandPuffNear(u.x, u.z, 0.75); moment('ram'); run.freeze = 0.06; cam.shake = Math.max(cam.shake, 0.35); rig.dashT = 0;
      const at = new THREE.Vector3(rig.pos.x + wrapD(u.x - rig.pos.x), u.y + u.size * 0.5, rig.pos.z + wrapD(u.z - rig.pos.z));
      if (u.prize === 'shell') field.drop(u.x, u.z, tut.prize || 'spire', 1.1); else for (let i = 0; i < 3; i++) mote(at.clone().add(new THREE.Vector3(Math.sin(i * 2.1) * 0.5, 0.3 * i, Math.cos(i * 2.1) * 0.5)), 1);
    }
    if (run.state === 'play' && rig.dashT > 0) { // a dash that meets a hunter head-on is a ram
      const hits = foes.ram(rig.snout, rig.forward, mods.tusk);
      if (sum?.ram(rig.snout)) hits.push({ kind: 'sum', pos: rig.snout, food: 0 });
      const charged = run.charge >= 1, blow = guard?.ram(rig.snout, charged ? LENGTH.charge.blows : 1);
      if (blow && blow.bounced) { rig.dashT = 0; run.kick = 0.5; } // it shrugged the ram off
      else if (blow) hits.push(blow);
      const lblow = benched?.ram(rig.snout, charged ? LENGTH.charge.blows : 1); if (lblow && lblow.bounced) { rig.dashT = 0; run.kick = 0.5; } else if (lblow) hits.push(lblow); // (the benched Lamplighter, if the Workbench brought him)
      const mblow = mason?.ram(rig.snout, charged ? LENGTH.charge.blows : 1); // the Mason (mason.js): his jar rings and turns it; bare, or half out for a bait, it hurts him
      if (mblow && mblow.bounced) { rig.dashT = 0; run.kick = 0.5; } else if (mblow) hits.push(mblow);
      if (hits.length) {
        for (const h of hits) { if (h.food) mote(h.pos, h.food); if (h.killed) for (let i = 0; i < 2; i++) foes.spawnPiece(h.pos, 'debris'); }
        run.stamina = Math.min(1, run.stamina + (STAMINA.dash * mods.dashCost) / mods.stamina); run.dashCool = 0; // a ram that lands pays for itself
        run.kick = 1; run.freeze = 0.07;
        if (charged) { run.charge = 0; foes.stun(rig.snout, LENGTH.charge.shock, LENGTH.charge.stun); run.freeze = 0.12; cam.shake = Math.max(cam.shake, 0.6); moment('kill', 1); } // the crest spends itself on the blow
        if (hits.some((h) => !h.killed)) rig.dashT = 0; // something that survives the blow stops the dash; small things break and the dash carries on through them
        moment(hits.some((h) => h.baited) ? 'kill' : 'ram'); pulse('grow');
      }
    }
    run.kick = Math.max(0, run.kick - dt * 4);
    if (run.chainT > 0 && (run.chainT -= dt) <= 0) run.chain = 0; // nothing caught in time: the band goes back to what it was playing
    rowing(dt);
    hauling(dt);
    if (run.state === 'play' && !tut.on && !(tut.ending > 0) && run.time - (tut.ended ?? -99) > 16 && run.time > 16 && rig.speed > 2) say('oars', /* (not over the nursery's last line: it waits 16 s after it) */ dev === 'pad' ? `${pb('oarL')} and ${pb('oarR')} are your oars. Pull them in turn, on the beat, for speed.` : `${kb('oarL')} and ${kb('oarR')} are your oars. Pull them in turn, on the beat, for speed.`, 10);
    if (pulse3.at < 1.25) { pulse3.at += dt * pulse3.pace; fishPulse.value.x = pulse3.at; fishPulse.value.y = pulse3.k * clamp((1.25 - pulse3.at) / 0.3, 0, 1); } else fishPulse.value.y = 0;
    fish.mesh.visible = true; // (the descent: a death is the water closing in, calmly; it used to blink here) // it no longer blinks while it cannot be hurt: tail.js shows that calmly

    // going most of the way round something catches it
    let wrapBest = 0;
    if (run.state === 'play' && !adrift.on) { // (a fish performing figures takes nothing)
      const rule = wrapRule(feel.assist);
      rule.sweep *= mods.sweep; // the Ring
      let fishCaught = 0;
      const lying = field?.at(rig.snout);
      if (lying) { // a shell under the head
        const d = SHELLS[lying.type];
        if (giveShell(lying.type)) { findShell(lying); field.take(lying); moment('grow'); pulse('grow'); if (tc.on && dev !== 'pad') tc.buzz('shell'); tell(`${d.worn}\nShed: ${d.shed}`, 10, { kind: 'shell', kick: 'A shell', title: d.name, tone: d.colour }); }
        else if (run.time - run.noRoom > 6) { run.noRoom = run.time; tell('Grow longer first. Each shell needs 3 segments to ride on.', 5, { kind: 'warn', title: 'No room yet' }); }
      }
      for (const p of foes.pieces) if (p.fx === 'pearl' && !p.dead && p.age > 1.5 && p.life > 0.2 && p.pos.distanceTo(rig.snout) < 1.1) { // the Pearl's bait, taken back
        p.life = 0.1; if (run.segs < MAX_SEGS) growDots.fed({ seg: 2 }); run.segs = Math.min(MAX_SEGS, run.segs + 2); buildFish(run.segs); moment('grow'); pulse('grow');
      }
      snapping(dt);
      for (const sc of world.schools) {
        if (sc.left <= 0 || sc.threat < 0.3 || run.haul) { sc.progress = 0; continue; }
        const w = rig.wrap(sc.x, sc.y, sc.z, sc.ball * 2.6 + 2);
        sc.progress = clamp(w.angle / rule.sweep, 0, 1); sc.arcStart = w.start; sc.arcSign = w.sign;
        if (sc.can) wrapBest = Math.max(wrapBest, sc.progress);
        if (w.angle < rule.sweep) continue;
        if (sc.can && w.minD >= sc.fit * 0.88) { // long enough, and the body went round the ball, not through it
          flashWrap(w.k, sc.y);
          const at = world.take(sc); ana.swarm(sc.tier, at.length); // the whole swarm streams to the mouth, a few fish to a spark
          gulp(at, at.length, clamp(Math.sqrt(sc.n / SWARMS.h.n), 0, 1), at.young);
          fishCaught += sc.n;
          if (sc.tier === world.react?.greatest && sc.n === SWARMS[sc.tier].n) { world.react.earn('swarm'); feat('swarm'); discs.burst(sc.x, sc.y, sc.z, DISCS.pay.swarm); } // the band's greatest swarm, whole: a carving on its mural
          if (sc.tier !== 's') say(`swarm-${sc.tier}`, sc.tier === 'h' ? 'The great swarm, whole.' : 'A bigger swarm, whole. Bigger ones need a longer body.', 6);
        } else if (!sc.can && sc.burst <= 0) { // a body too short to go round it: the swarm bursts out and regroups
          sc.burst = 1; moment('burst');
          say('toobig', 'Too big to wrap yet. Its ring turns pale when you are long enough.', 8);
        }
      }
      const ringed = foes.catchWith((pos, room, held) => {
        const w = rig.wrap(pos.x, pos.y, pos.z, room * 2 + 3.5);
        if (w.angle < rule.sweep || w.minD < room) return false;
        if (!held) flashWrap(w.k, pos.y); // (a Humboldt squid already held in the coil: it is kept, with nothing shown again)
        return true;
      });
      const big = ringed.filter((g) => !g.held), held = ringed.filter((g) => g.held); // held: a Humboldt squid, stunned in the coil and not taken (foes.js BITERS.mega.stunOnly)
      for (const g of big) mote(g.pos, g.food);
      if (held.length) { moment('ram', 0.7); run.freeze = Math.max(run.freeze, 0.05); run.kick = Math.max(run.kick, 0.4); }
      if (fishCaught || big.length) { // the catch lands: the world holds for an instant, the band hits as hard as the catch was big, and a catch soon after another adds to the band
        const size = clamp(Math.sqrt((fishCaught + big.length * 12) / SWARMS.h.n), 0, 1);
        run.chain = run.chainT > 0 ? Math.min(CHAIN.top, run.chain + 1) : 0; run.chainT = CHAIN.window;
        moment(big.length ? 'kill' : 'catch', size);
        if (run.chain) music.hit('chain', run.chain / CHAIN.top);
        run.freeze = Math.max(run.freeze, lerp(0.045, 0.1, size)); run.kick = Math.max(run.kick, 0.25 + 0.45 * size);
        if (mods.shock) foes.stun(rig.pos, 5, 2); // the Horn
      }
      const prey = sum?.ring || guard?.ring; // the Sum's head held still over a shed tail, or a rift's keeper when it can be held: ringed like anything else
      if (prey) {
        const g = prey, w = rig.wrap(g.x, g.y, g.z, g.room * 2 + 3.5);
        g.progress = clamp(w.angle / rule.sweep, 0, 1); g.arcStart = w.start; g.arcSign = w.sign; g.sweep = rule.sweep / (Math.PI * 2);
        g.fit = g.room * rule.squeeze; g.orbit = clamp((0.9 * (bodyMetres() - 0.05)) / rule.sweep, g.fit + 0.1, g.room * 0.95 + 0.3); // the ring an assisted swim follows, as for a swarm
        if (g.can) wrapBest = Math.max(wrapBest, g.progress);
        if (w.angle >= rule.sweep && w.minD >= g.fit * 0.88) {
          if (g.can) { flashWrap(w.k, g.y); if (sum) openCircle(); else guard.wrapped(); }
          else if (run.time - end.burst > 2) { end.burst = run.time; moment('burst'); } // a body too short to hold it
        }
      }
      if (mason?.ring) { // the Mason's jar, or him: held round it squeezes (mason.js), closed round it counts once more
        const g = mason.ring, w = rig.wrap(g.x, g.y, g.z, g.room * 2 + 3.5);
        g.progress = clamp(w.angle / rule.sweep, 0, 1); g.arcStart = w.start; g.arcSign = w.sign; g.sweep = rule.sweep / (Math.PI * 2);
        g.fit = g.room * rule.squeeze; g.orbit = clamp((0.9 * (bodyMetres() - 0.05)) / rule.sweep, g.fit + 0.1, g.room * 0.95 + 0.3);
        if (g.can) wrapBest = Math.max(wrapBest, g.progress);
        if (w.angle >= rule.sweep && w.minD >= g.fit * 0.88 && g.can) mason.wrapped();
      }
      if (guard && !guard.done && (Math.hypot(wrapD(world.goal.x - rig.pos.x), wrapD(world.goal.z - rig.pos.z)) < 20 || Math.hypot(wrapD(guard.pos.x - rig.pos.x), wrapD(guard.pos.z - rig.pos.z)) < 30)) say('guard', guard.kind === 'mason' ? 'The Mason keeps this rift. Beat him, or bribe him at his stone.' : 'Something keeps this rift. Beat it to open the way down.', 7, 'teach', { first: true }); // (review polish) said as its ground is first met, before it takes up
      if (overRift()) { const owed = tollOf(run.segs), full = riftToll(run.segs); // the mural's carvings have made it lighter: said once, the first time it shows (with the toll's own line, if that has not been said)
        if (owed && owed < full) { const first = !said.has('toll') && !teach.learned['say:toll'];
          say('lighter', `Going down costs ${owed} segments, not ${full}: your mural carvings lighten it.${first ? ' The dark end of your scale is the toll.' : ''}`, 10);
          if (said.has('lighter') && first) { said.add('toll'); know('say:toll'); } }
        say('toll', 'Going down costs tail segments: the dark end of your scale.', 9); }
      if (run.state === 'play' && run.floor < FLOORS.length - 1 && riftOpen() && world.atGoal(rig.pos)) { // the palace gate only leads into the hall
        const owed = tollOf(run.segs);
        if (!owed && couldFeed()) { run.state = 'refused'; run.stateT = 0; moment('burst'); pulse('hurt'); tell('Too short for the rift. Feed first.', 4, { kind: 'warn' }); } // it cannot spare the toll, and there is still food here
        else goDown(owed);
      }
    }
    ctx.joints = rig.joints; ctx.time = world.time.value; ctx.dash = rig.dashT > 0; ctx.coil = rig.coiling;
    { const st = run.state === 'play' ? world.react?.stations.find((x) => x.k > 0.02) : null; // a cleaning station at work: the hunters come round, closer as it goes, and do not bite
      ctx.truce = st ? { x: st.cx, y: st.top + 0.9, z: st.cz, r: lerp(CLEAN.ring[0], CLEAN.ring[1], st.k), call: CLEAN.call, most: CLEAN.most, grace: CLEAN.grace } : null; }
    ctx.fear = clamp(0.45 * rig.length, 0.6, 1.75); // a short body cannot hide its tail behind its own head
    foes.update(dt, ctx); curFoes(dt); spineFx.step(dt);
    if (run.state === 'play' && !said.has('ram') && foes.biters.some((b) => b.alive && b.grade?.lay && b.pos.distanceTo(rig.snout) < b.grade.sense + 8)) teachBiters(); // the first young Tail-biter met
    if (run.state === 'play' && !said.has('pack') && foes.packs?.some((p) => p.phase !== 'roam')) say('pack', 'A Humboldt pack. The pale one strikes next. Sprint away: they do not follow far.', 11, 'warn', { while: () => run.state === 'play' && !!foes.packs?.some((p) => p.phase !== 'roam') }); // the first pack that closes
    bloom?.update(dt, camera);
    fryStep(dt);
    reef?.update(dt);
    barra?.update(dt);
    sandStep(dt);
    gardenStep(dt);
    favourStep(dt);
    kelp?.update(dt, camera);
    field?.update(dt, focus, world.time.value);
    if (foes.state.mineNear) say('mine', 'Dash through a spined drifter, or wrap it. Brushing it costs a segment.', 8);
    if (sum || guard) {
      Object.assign(sctx, { rig, pos: rig.pos, joints: rig.joints, pieces: foes.pieces, total: bodyMetres() - 0.05, focus, time: world.time.value, playing: run.state === 'play' });
      sum?.update(dt, sctx); guard?.update(dt, sctx);
    }
    basin?.update(dt, rig.pos); // (its broken columns coming down, and the copy of the band the fish is in)
    bribeStep(dt);
    masonStep(dt);
    if (hitView.on) hitView.draw(guard && guard.shapes ? guard.shapes(sctx) : []); // the testing tool: what the fight believes, drawn over the picture

    // caught things streak to the mouth
    let eating = false;
    for (let i = 0; i < MOTES; i++) {
      const m = motes[i];
      if (!m) { moteArr[i * 3 + 1] = -9999; continue; }
      m.t += dt / 0.5;
      const k = clamp(m.t, 0, 1), e = k * k * (3 - 2 * k);
      moteArr[i * 3] = lerp(m.from.x, rig.snout.x, e); moteArr[i * 3 + 1] = lerp(m.from.y, rig.snout.y, e) + Math.sin(k * Math.PI) * 0.5; moteArr[i * 3 + 2] = lerp(m.from.z, rig.snout.z, e);
      if (m.t > 0.6) eating = true;
    }
    for (let i = motes.length - 1; i >= 0; i--) if (motes[i].t >= 1) { const [m] = motes.splice(i, 1), st = m.stream;
      if (!st) { addFood(m.food); continue; }
      st.food += m.food; st.in++;
      const note = Math.round(((st.in - 1) / Math.max(1, st.total - 1)) * (st.notes - 1)); // the first in sounds the bottom of the run, the last the top
      if (note > st.played && !st.phrase) { st.played = note; music.gulp(note, st.notes, 0.5 + 0.5 * st.size); buzz(0, 0.12 + 0.1 * st.size, 30); }
      if (st.in >= st.total) eat(Math.round(st.food), st.size, st.young, st.phrase); // the last one is in: now it grows (a snapped young fish: the phrase's next note, repay)
    }
    moteGeo.attributes.position.needsUpdate = true;
    idle.bite = input.bite = scripted.bite = eating;
    flash.material.opacity = Math.max(0, flash.material.opacity - dt * 1.1);

    placeCamera(dt);
    body.joints = rig.joints; body.total = bodyMetres() - 0.05; body.assist = feel.assist; body.segs = run.segs; // (segs: a fry home shows no ring to a fish that snaps, world.js)
    if (world.rift?.look) world.rift.look.open = (!guard || !!(guard.state?.done || guard.state?.bribed)) && !sealHeld(); // the rift's dark look breathes once open (riftlooks.js)
    world.update(dt, focus, rig.pos, camera, body);
    if (world.react) for (const c of world.react.opened.splice(0)) openCache(c);
    if (world.react?.puzzles) world.react.puzzles.forEach((pz, i) => { if (pz.done && !pz.kept) { pz.kept = true; findTaken('caches', i); } }); // (the descent: a cache opened stays open)
    for (const sh of nestShells) { sh.m.rotation.y += dt * 0.5; sh.m.position.y = sh.p.y + 0.05 * Math.sin(world.time.value * 1.3 + sh.ph); } // the nest's shells turn over their places
    // the mural at the rift (world.js, MURAL) lights a carving as the fish comes up to it: a note each, rising, and when all three are lit the band answers
    if (world.react) for (const c of world.react.carved.splice(0)) {
      if (c.what === 'sign') { music.chime(1 + c.i * 2, 0.9); buzz(0.15, 0.3, 90); }
      else if (c.what === 'whole') { moment('cache'); buzz(0.4, 0.5, 260); feat('mural'); discs.burst(rig.snout.x, rig.snout.y + 0.6, rig.snout.z, DISCS.pay.mural); }
    }
    // a cleaning station (world.js, CLEAN): a note for each step of the work, and at the end of it a segment grown back
    if (world.react) for (const c of world.react.cleaned.splice(0)) {
      if (run.state !== 'play') continue;
      if (c.what === 'near') say('clean', 'Cleaning station: curl your whole body in its ring and hold still. +1 segment.', 8);
      else if (c.what === 'start') { moment('loop'); say('truce', 'Nothing bites while the cleaners work. Hunters gather close meanwhile.', 8); }
      else if (c.what === 'tick') { music.gulp(c.i, 7, 0.6); buzz(0, 0.14, 45); }
      else if (c.what === 'broke') moment('flit');
      else if (c.what === 'done') {
        run.cleaned++;
        if (run.segs < MAX_SEGS) { growDots.fed({ seg: 1 }); run.segs++; buildFish(run.segs); run.longest = Math.max(run.longest, run.segs); remember(); growPulse(1, false); }
        else run.charge = Math.min(1, run.charge + 0.34); // full grown: it goes to the crest
        music.gulp(6, 7, 0.8); pulse('grow'); moment('grow', 0.7);
        foes.startle(rig.snout, CLEAN.ring[1] + 4, CLEAN.start); // the body flares as it grows, and the hunters that had closed in start back from it: that is the moment to go
      }
    }
    // a swarm with a temper has just shown it (world.js, TEMPER): the band marks it, and the first time each is seen there is a line about what it wants
    if (world.react) for (const c of world.react.swarms.splice(0)) {
      if (run.state !== 'play') continue;
      if (c.what === 'bolt') { moment('flit'); say('bolt', 'Get above this swarm, then loop it. Met level, it bolts upward.', 8); }
      else if (c.what === 'part') { moment('part'); say('twin', 'The swarm split in two. Take one half, then the other.', 8); }
      else if (c.what === 'shy') { moment('flit'); say('glow', 'Drive this swarm to a lantern flower and loop it there. It will not bunch in the dark.', 8); }
      else if (c.what === 'lit') music.chime(2, 0.5);
    }
    if (world.react) for (const c of world.react.rang.splice(0)) { music.chime(c.note, c.v); buzz(0, 0.16 * c.v, 40); } // a chime brushed: the band gives it its note, the hands a tick. (The sea's surface, at the end, is a world with nothing in it to answer.)
    lessons(dt); nurseryEnd(dt);
    hud(dt);
    music.update(dt, {
      speed: clamp(rig.speed / SPEED.sprint, 0, 1), coil: Math.max((hap.wrap = wrapBest, rig.coiling * 0.5), wrapBest), danger: Math.max(foes.state.danger, sum ? sum.state.danger : 0, guard ? guard.state.danger : 0), // the roll tightens as the wrap closes
      low: run.segs <= MIN_SEGS + 2, alive: run.state !== 'dead', length: run.segs / MAX_SEGS, activity: activity(), cast: (anaCast = castNear()), places: castPlaces(), far: keeperAt(), chain: run.state === 'play' ? run.chain : 0, harmony: run.state === 'play' ? run.harmony : 0,
    });
  }

  // one frame: the devices are read even while the dive is held, since the controller also works the menus
  function tick(dt) {
    devices(dt);
    tc.step(dt, !paused && run.state === 'play' && !lib.isOpen && !cine());
    if (keys.size || pointers.size || look.buttons || tc.active()) touchedAt = performance.now(); // something held down is a hand on it, however long it is held
    adrift.watch({ free: !paused && !lib.isOpen && run.state === 'play' && !cine() && (adrift.on || !(stayPut() || withOctopus())), long: performance.now() - touchedAt > QUIET.away * 1000 }); // started, and stopped: a touch or a hit gives the fish back
    haptics(dt);
    if (run.freeze > 1e-6 && !paused) { // (1e-6: three sixtieths taken off a twentieth leave a crumb of rounding, which is not a fourth frame) a ram lands, a catch closes, a bite takes length: the world holds still for an instant. What is pressed meanwhile is kept for the next read (`struck`, `latch`), never eaten
      const mouse = feel.mode === 'look' && (look.locked || (look.free && look.over)) ? look.buttons : 0;
      if ((mouse & 2) || pd('sprint', 0.3) || held.dash) latch.sprint = true;
      if ((mouse & 1) || pd('wrap', 0.35) || held.wrap) latch.wrap = true;
      run.freeze -= dt; return; }
    if (!paused) return step(dt);
    nowPlaying(dt);
    music.update(dt, { speed: 0, coil: 0, danger: 0, low: false, alive: run.state !== 'dead' }); // the band idles
  }

  // ---- (bed24, sand.js) the sand answers: puffs and trails. Every number in SAND; the ripples are the bed's own material (world.js), switched here
  readSand(store);
  const sandAuto = { trails: true, ft: 0, n: 0, t: 0, last: 0, told: false }; // (a touch device's frame-time rule for the trails: SAND.trail.phone)
  const puffs = createPuffs(scene, { phone: !!(tc.phone || touch), calm }), trails = createTrails(renderer);
  const sandS = { dashT: 0, touchT: 0, wasDash: false, lastY: null, lastAlt: 9, ram: false, marks: new Float32Array(256).fill(1e9), legT: new Float32Array(8).fill(-1), cur: { x: 0, z: 0, k: 0 } };
  const trailsOn = () => SAND.on.trails && sandAuto.trails;
  function sandPuff(x, z, k) { if (!SAND.on.puffs || !world) return 0; return puffs.burst(x, world.drawn(x, z), z, k, { world }); }
  function sandPuffNear(x, z, k, r = 1.6) { if (!SAND.on.puffs || !world) return 0; if (world.sandAt(x, z) >= SAND.puff.sand) return sandPuff(x, z, k); for (let i = 0; i < 8; i++) { const a = i * 0.785, px = x + Math.sin(a) * r, pz = z + Math.cos(a) * r; if (world.sandAt(px, pz) >= SAND.puff.sand) return sandPuff(px, pz, k * 0.8); } return 0; } // (a jar broken or a bite on paving: the sand next to it, if there is any)
  function sandBand() { if (!world) return; trails.setBand(world.size); puffs.clear(); sandS.marks.fill(1e9); sandS.legT.fill(-1); sandS.lastY = null; sandAuto.t = 0; sandAuto.n = 0; sandAuto.ft = 0; }
  function sandFx(dt) { // (bed24; not the sand flat's sandStep)
    if (!world) return;
    SAND_U.uRipOn.value = SAND.on.ripples ? 1 : 0;
    SAND_U.uRipCaus.value = wlight.on ? ((WLIGHT.bands[run.floor]?.caus || 0) / 0.55) * (wlight.state.caus ?? 1) : 0;
    SAND_U.uTrailOn.value = trailsOn() && trails.on ? 1 : 0;
    const playing = run.state === 'play' && dt > 0 && !adrift.on, P = SAND.puff, TR = SAND.trail;
    // a touch device: after `after` s of play in a band, a frame slower than `ms` (real time, averaged) turns the trails off for this page, unless they were switched by hand
    if (playing && (tc.phone || touch) && sandAuto.trails && store.get(SAND.keys.trails, null) === null) { const now = performance.now(); if (sandAuto.last && now - sandAuto.last < 1000) { sandAuto.ft += Math.min(200, now - sandAuto.last); sandAuto.n++; sandAuto.t += (now - sandAuto.last) / 1000; } sandAuto.last = now; // (real seconds: a slow phone's dive clock runs slower than they)
      if (sandAuto.t > TR.phone.after && sandAuto.n > 30) { if (sandAuto.ft / sandAuto.n > TR.phone.ms) { sandAuto.trails = false; trails.clear(); } sandAuto.t = -1e9; } }
    if (playing) {
      const h = rig.pos, alt = h.y - world.height(h.x, h.z); sandS.dashT -= dt; sandS.touchT -= dt;
      if (SAND.on.puffs) {
        const D = P.dash, dashNew = rig.dashT > 0 && !sandS.wasDash, hard = Math.abs(rig.yawRate) > D.turn && rig.speed > 2;
        if ((dashNew || hard) && alt < 0.7 + D.near && sandS.dashT <= 0) { sandPuff(h.x - rig.forward.x * 0.6, h.z - rig.forward.z * 0.6, dashNew ? 0.85 : 0.45); sandS.dashT = D.gap; }
        const vy = sandS.lastY === null ? 0 : (h.y - sandS.lastY) / dt, Tc = P.touch;
        if (alt < Tc.alt && sandS.lastAlt >= Tc.alt && vy < -Tc.fall && sandS.touchT <= 0) { sandPuff(h.x, h.z, Math.min(1, 0.35 + (-vy - Tc.fall) / 3)); sandS.touchT = Tc.gap; }
        // a dash into a boulder, a rock or a fallen block (low stone): once a dash
        if (rig.dashT > 0 && !sandS.ram) for (const c of world.solids) { if (c.off) continue; const dx = wrapD(c.x - rig.snout.x), dz = wrapD(c.z - rig.snout.z), d = Math.hypot(dx, dz), bed = world.height(c.x, c.z);
          const low = c.top !== undefined ? c.top - bed < 3.2 && rig.snout.y < c.top + 0.4 : c.y - c.r < bed + 1 && Math.abs(rig.snout.y - c.y) < c.r + 0.4; if (!low || d > c.r + 0.55) continue;
          sandS.ram = true; const ux = dx / (d || 1), uz = dz / (d || 1); sandPuff(c.x - ux * (c.r + 0.3), c.z - uz * (c.r + 0.3), 0.9); break; }
      }
      if (rig.dashT <= 0) sandS.ram = false; sandS.wasDash = rig.dashT > 0; sandS.lastY = h.y; sandS.lastAlt = alt;
      // the trails: a joint that drags on the sand leaves a mark every `gap` m
      if (trailsOn()) { const J = rig.joints, w = TR.width[0] + (TR.width[1] - TR.width[0]) * clamp((run.segs - 6) / 20, 0, 1);
        for (let i = 0; i < J.length && i < 128; i += (i < J.length - 3 ? 2 : 1)) { const j = J[i], a = j.y - world.height(j.x, j.z); if (a >= TR.touch) continue;
          const mx = sandS.marks[i * 2], mz = sandS.marks[i * 2 + 1]; if (Math.hypot(j.x - mx, j.z - mz) < TR.gap) continue;
          const sa = world.sandAt(j.x, j.z); if (sa < 0.3) continue; sandS.marks[i * 2] = j.x; sandS.marks[i * 2 + 1] = j.z;
          trails.stamp(j.x, j.z, w * (i > J.length * 0.7 ? 0.75 : 1), TR.deep * sa * clamp((TR.touch - a) / 0.22, 0.3, 1)); } }
    }
    // the Keeper's feet: a puff and a footprint where each comes down (legs.js: a step ends when its `t` goes back under 0)
    const W = guard?.kind === 'keeper' ? guard.rig?.walker : null;
    if (W && dt > 0) W.legs.forEach((l, i) => { if (i >= 8) return; const was = sandS.legT[i]; sandS.legT[i] = l.t; if (!(was >= 0 && l.t < 0) || l.gone) return; const f = l.foot, k = guard.scale || 1;
      if (Math.hypot(wrapD(f.x - rig.pos.x), wrapD(f.z - rig.pos.z)) > 60) return; sandPuff(f.x, f.z, 0.8); if (trailsOn() && world.sandAt(f.x, f.z) > 0.3) trails.stamp(f.x, f.z, TR.foot * k, 0.8); });
    puffs.update(dt, { current: cur ? (x, z, o) => { const w = cur.plan.field.at(x, z, sandS.cur); return w.k ? w : null; } : null });
    if (trailsOn()) trails.update(dt, rig.pos);
  }
  // the descent (save.js): with a save in this browser the page opens on it (the title page's Continue, ?title=0), at its band's nest; a dive the viewer
  // brings back (the hot snapshot) is as it was. A save that cannot be read (or from a version this code cannot bring forward) is passed over: a new descent
  const loaded = saveOn && !Number.isFinite(saved.seed) ? saver.load() : null;
  startRun(Number.isFinite(saved.seed) ? saved.seed : loaded && Number.isFinite(loaded.seed) ? loaded.seed : undefined, loaded && Number.isFinite(loaded.seed) ? loaded : null);
  setMode(fp.mode || SHIPPED_FEEL.mode, true);
  setFull(ui.full === true, true);
  renderLegend();
  if (Number.isFinite(saved.floor) && saved.floor > 0 && saved.floor < FLOORS.length) { run.segs = clamp(saved.segs | 0, MIN_SEGS, MAX_SEGS); run.longest = Math.max(run.longest, run.segs); run.debt = createDebt(run.segs); buildFish(run.segs); enterFloor(saved.floor, false); }
  if (Number.isFinite(saved.seed)) { ana.back(saved.ana); ana.descent(descent.id, 'back'); } // (analytics: a dive the viewer brought back on a new version of the page, not a jump: its band entered at second 0)
  for (const k of ['yaw', 'pitch', 'zoom']) if (Number.isFinite(saved[`cam_${k}`])) cam[k] = saved[`cam_${k}`];
  placeCamera(0);
  world.update(0, focus, rig.pos, camera);
  let last = performance.now();
  // the specimen library borrows the renderer: while it is open the dive is held and its own scene is drawn
  const lib = createLibrary({ renderer, root: $('library'), onHear: (id) => music.audition(id), onClose(changed) { stage.classList.remove('lib'); if (changed) { paintFish(); kit.refresh(); shellsChanged(); $('pause-msg').textContent = 'The oarfish and the shells have changed already. Everything else shows from the next band or a new descent.'; } $('btn-library').focus({ preventScroll: true }); if (early?.pending) early.show(); } }); // (a #library link: the early-access note when the library is closed into the dive)
  function openLibrary(id) { if (!paused && !ended()) setPaused(true); stage.classList.add('lib'); lib.open(id); }
  $('btn-library').addEventListener('click', () => openLibrary());
  if (/^#library/.test(location.hash)) openLibrary(location.hash.split('/')[1]);
  // ---- the frame gauge (gauge.js): "Show frame time" and "Measure the first band" in the testing tools. It wraps the animation loop set
  // just below, and the renderer's render() only while one of them is on; off, it adds nothing to the page and draws nothing differently
  { const { createGauge } = await import('./gauge.js');
    window.__gauge = createGauge({ renderer, step, focus, ended, levels: { look: LOOK_LEVEL, point: PLATE_LEVEL }, game: () => window.__game }); }
  // ---- the front page (title.js): while it holds the dive (`holds`), nothing of the dive is stepped or drawn. It wraps the loop set just
  // below, as the gauge does. The library still draws its own stage; while one of the dive's menus is open over the page (`menus`), the
  // devices are still read, so a controller works that menu, and the dive's picture is still not drawn. With no front page, nothing changes.
  if (window.__front) { const set = renderer.setAnimationLoop.bind(renderer);
    renderer.setAnimationLoop = (fn) => set(fn && ((now) => { const F = window.__front;
      if (!F.holds || lib.isOpen) return fn(now);
      const dt = Math.min((now - last) / 1000, 0.05); last = now;
      if (F.menus && paused) tick(dt); else if (F.menus && fb.open) devices(dt); })); } // (the feedback sheet over the page holds no pause: only the controller is read for it)
  // the 2nd band's ancestor settled ahead (ride.js settleAhead): a few milliseconds of this frame while the fish is in the 1st band, past the dive's
  // first seconds, and not while a keeper is fought, the band's title card shows or the idle show runs; entering the band then builds it once
  function rideAhead() {
    if (run.floor !== 0 || run.state !== 'play' || run.time < RIDE.ahead.after || titleAside || cardT > 0 || adrift.on) return;
    aheadOf({ ...worldOpts(1), floor: 1, calm, nest: null })?.step(RIDE.ahead.slice); // (a frozen 2nd band knows where its ancestor stands: nothing to settle ahead)
  }
  renderer.setAnimationLoop((now) => {
    if (light.on && now - last < light.gap) return; // a lighter picture: on a fast screen, every other frame
    const dt = Math.min((now - last) / 1000, 0.05);
    if (!paused && !lib.isOpen && run.state === 'play' && !window.__hold) { session.played += dt; session.frames++; session.clock += Math.min((now - last) / 1000, 0.5); ana.ft(now - last); } // (analytics: the frame time, into its band's histogram)
    last = now;
    if (lib.isOpen) { if (!window.__hold) lib.frame(dt); return renderer.render(lib.scene, lib.camera); }
    if (restart) return; // (perf2: a new descent being made behind the water, in tasks of its own: nothing stepped or drawn)
    if (!window.__hold) { tick(dt); rideAhead(); }
    if (still() && owed <= 0 && now > drawUntil && now - drewAt < QUIET.beat * 1000) return; // nothing has moved: what is on the screen stays there
    owed--; drewAt = now; ringsBefore(); renderer.render(scene, camera); ringsAfter(); // (review polish: rings fade in and read two pixels wide)
    if (openAfter > 0 && --openAfter === 0) fade(false, world.floor.water, RESTART.open); // (perf2: a new descent's water opens on its second frame drawn)
  });

  // keep the dive going when the page is republished under an open viewer
  window.claude?.hot?.snapshot?.(() => ({ ana: ana.id, seed: run.seed, floor: run.floor, segs: run.segs, cam_yaw: cam.yaw, cam_pitch: cam.pitch, cam_zoom: cam.zoom, wire: show.wire, bones: show.bones }));

  // the Workbench tidied (bench.js): every button made above moved under its heading, a search box, the last few used; a button added later finds its place by itself
  const wlBench = waterLightButton(document, wlight, () => stir(), (t) => showDev(t)); $('dev-seal').parentElement.append(wlBench.button); // water light (waterlight.js): its switch with the others, its dials under it
  const ctBench = contactButton(document, () => world, store, () => stir(), (t) => showDev(t)); $('dev-seal').parentElement.append(ctBench.button); // contact shadows (contact.js), beside it
  { const sb = sandButtons(document, store, (k, on) => { if (k === 'trails') { if (on) sandAuto.trails = true; else trails.clear(); } if (k === 'puffs' && !on) puffs.clear(); stir(); }, (t) => showDev(t)); for (const k of ['ripples', 'puffs', 'trails']) $('dev-seal').parentElement.append(sb[k].button); } // (bed24) the sand's three switches (sand.js)
  $('dev-seal').parentElement.append(bedButton(document, store, (t) => showDev(t)).button);
  { // (freeze) the Workbench's "World: frozen / generated (seed N)": taken by the next band entered; "New dive" or a band button shows it at once
    const b = document.createElement('button'); b.type = 'button'; b.id = 'dev-world';
    const text = () => { const m = worldMode(); b.textContent = m === 'frozen' ? 'World: frozen' : `World: generated (seed ${run.seed})`; b.setAttribute('aria-pressed', String(m === 'frozen')); b.title = 'frozen (world/frozen.js) / generated from the dive\'s seed'; };
    b.addEventListener('click', () => { const m = worldMode() === 'frozen' ? 'generated' : 'frozen'; window.__world = m; store.set(WORLD.key, m); text(); showDev(m === 'frozen' ? 'The frozen world, from the next band entered.' : `A world drawn from the dive's seed (${run.seed}), from the next band entered.`); });
    text(); $('dev-seal').parentElement.append(b); window.__worldMode = worldMode; worldText = text; } // the bed's shape (bed.js): bold, gentle or flat, from the next band laid
  { // the discs laid on the Mason's stone (slablook.js; the owner, 1 Dec: they looked like coins to pick up): mosaic, ghost, engraved, or as before. Live, kept in the browser
    const sb = document.createElement('button'); sb.type = 'button'; sb.id = 'dev-slab'; const sbText = () => `Slab discs: ${slabLook.name()}`; sb.textContent = sbText(); $('dev-seal').parentElement.append(sb);
    sb.addEventListener('click', () => { slabLook.next(); sb.textContent = sbText(); stir();
      showDev({ mosaic: 'The discs on the Mason’s stone are inlaid flush in the stone, stone-toned with a thin rim of their metal.', ghost: 'The discs on the Mason’s stone are pale ghosts hovering over it, slowly fading in and out.', engraved: 'The discs on the Mason’s stone are outlines cut into it, their kind told by small cut dots.', before: 'The discs on the Mason’s stone are real coins, as before.' }[slabLook.look]); }); }
  { // the rift as a place (chase.js): the switch, and a way to try it from anywhere
    const rw = document.createElement('button'); rw.type = 'button'; rw.id = 'dev-riftway'; const rwText = () => `Rift: ${riftWay.mode === 'chase' ? 'chase' : 'as before'}`; rw.textContent = rwText(); $('dev-seal').parentElement.append(rw);
    rw.addEventListener('click', () => { riftWay.mode = riftWay.mode === 'chase' ? 'before' : 'chase'; try { localStorage.setItem('oarfish.riftway', riftWay.mode); } catch {} rw.textContent = rwText(); stir();
      showDev(riftWay.mode === 'chase' ? 'Going down a rift is a short chase after a swarm, eating its stragglers on the way; then the next band, and the toll.' : 'Going down a rift is a cut, as before: the water closes and the next band opens.'); });
    { // the whole look (look.js; George, 6 Dec): new (his grade, his belly and body, the water light and contact shadows on) or as before 6 Dec
      // (no picture filter, the old belly and body, both lights off). Live, kept in the browser. Turning it resets those to the look's own; the
      // Colours page, the fish's colours in the library and the light switches and dials still work on top of it, and are kept
      const lk = document.createElement('button'); lk.type = 'button'; lk.id = 'dev-look'; const lkText = () => { lk.textContent = `Look: ${gameLook.name()}`; lk.setAttribute('aria-pressed', String(!gameLook.before)); }; lkText(); $('dev-seal').parentElement.append(lk);
      lk.addEventListener('click', () => { gameLook.set(!gameLook.before); lkText();
        window.__grade?.reset(); paintFish();
        wlight.reset(); wlBench.draw();
        try { localStorage.removeItem(CONTACT.key); } catch {} const ct = readContact(store); if (ct !== CONTACT.on) { CONTACT.on = ct; world?.contact?.set(ct); } ctBench.draw(); stir();
        showDev(gameLook.before ? 'The look as before 6 Dec: no picture filter, the oarfish’s old belly and body, water light and contact shadows off.' : 'The new look: the picture graded, the oarfish’s new belly and body, water light and contact shadows on.'); });
    }
    const rg = document.createElement('button'); rg.type = 'button'; rg.id = 'dev-riftgo'; rg.textContent = 'Go down this band’s rift'; $('dev-seal').parentElement.append(rg);
    rg.addEventListener('click', (e) => { if (ended() || run.state !== 'play') return showDev('Only in a dive.'); if (!world.rift || run.floor >= FLOORS.length - 1) return showDev('This band has no rift: it is the last.');
      const w = world.goal, R = world.rift; rig.reset(new THREE.Vector3(w.x, R.ledgeY - 5, w.z), Math.atan2(R.nx, R.nz)); focus.copy(rig.joints[0]); cam.murk = 1;
      goDown(tollOf(run.segs)); setPaused(false); if (e.isTrusted) grab(true); }); // (the keeper is passed by, as the Workbench's band jumps pass everything; the toll is the one the rift would take here)
    // (the job "gate") put down 16 m inland of the band's ancestors' gate, facing it and the rift beyond: just outside where its swarm bursts out
    const gg = document.createElement('button'); gg.type = 'button'; gg.id = 'dev-gatego'; gg.textContent = 'Go to this band’s gate'; $('dev-seal').parentElement.append(gg);
    gg.addEventListener('click', (e) => { if (ended() || run.state !== 'play') return showDev('Only in a dive.'); const G = world.gate; if (!G) return showDev('This band has no ancestors’ gate: it has no rift.');
      const x = G.x - G.fx * 16, z = G.z - G.fz * 16; rig.reset(new THREE.Vector3(x, world.height(x, z) + 2.4, z), G.yaw); focus.copy(rig.joints[0]); run.safe = 1.5; if (feel.mode === 'look') cam.ease = { yaw: G.yaw + Math.PI, pitch: cam.pitch, t: 1 };
      stir(); setPaused(false); if (e.isTrusted) grab(true);
      showDev(!(!guard || guard.done) ? 'The gate is dark: this band’s keeper still stands.' : !chaseOn() ? 'The gate is lit. (Rift: as before, so no swarm comes out: the rift is open as it always was.)' : gateCalled() ? 'The gate is lit and has called: the rift is open.' : 'The gate is lit: swim up to it and its swarm bursts out.'); });
  }
  descentBench(); // (the descent's four Workbench buttons, made before the Workbench is tidied so bench.js files them)
  const bench = createBench(document.querySelector('#pause .set.dev'), store); window.__bench = bench;
  addEventListener('pagehide', () => saveNow('pagehide')); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') saveNow('hidden'); }); // (the descent: kept as the page goes)
  { // a Workbench jump or gift marks this visit as testing: the real save is no longer written (the descent's own four buttons and the switches do not)
    const work = document.querySelector('#pause .set.dev')?.closest('.ch'), TEST = new Set(['go', 'bring', 'give', 'try']), FREE = new Set(['dev-die', 'dev-savenow', 'dev-wipe', 'dev-nestgo', 'dev-record', 'dev-forget']);
    work?.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (!b || b.classList.contains('b-head') || b.classList.contains('b-proxy') || FREE.has(b.id)) return;
      const grp = b.closest('[data-g]')?.dataset.g || (b.closest('#dev-bands') ? 'go' : null); if (TEST.has(grp)) markTesting(b.id || (b.dataset.band != null ? `band:${b.dataset.band}` : 'bench')); }, true); }
  wlBench.dials();
  // (small4) a dial on the Workbench, made as the water light's are (a `.dial` beside its row's buttons, the leaf's own look): its words set as text
  const benchDial = (id, name, { min, max, step, value, lo, hi, show }, onInput) => {
    const d = document.createElement('div'); d.className = 'dial'; d.id = `${id}-dial`; d.style.flex = '1 1 100%';
    const lab = document.createElement('label'); lab.htmlFor = id; lab.textContent = name;
    const r = document.createElement('input'); r.type = 'range'; r.id = id; r.min = String(min); r.max = String(max); r.step = String(step); r.value = String(value);
    const l = document.createElement('span'); l.className = 'lo'; l.textContent = lo;
    const h = document.createElement('span'); h.className = 'hi'; const say = () => { h.textContent = `${hi}${show(+r.value)}`; }; say();
    r.addEventListener('input', () => { onInput(+r.value); say(); stir(); });
    d.append(lab, r, l, h); return d; };
  // The render distance, a test (reach.js; the owner, 4 Dec): 0.5 to 3 times each band's own distance, 1 as shipped; live; kept. On the Workbench, beside
  // the frame time it changes (Measure and show, Frame time): Settings has no room for it on one page (see the job's report)
  // "Current streaks" (waterlooks.js `waterLook.streaks`; the owner, 4 Dec: 'streaks at about 50% opacity, with a handle'): beside the Water look switch,
  // in the 2nd band's currents row; 0 to 100%, 50 as shipped, live, kept. It sets the streaks only (the other three looks keep their own strength)
  $('dev-water')?.after(benchDial('dev-streaks', 'Current streaks', { min: 0, max: 100, step: 5, value: Math.round(waterLook.streaks * 100), lo: 'none', hi: '', show: (v) => `${Math.round(v)}%` }, (v) => waterLook.setStreaks(v / 100)));
  $('dev-measure')?.after(benchDial('dev-reach', 'Render distance (a test)', { min: REACH.least, max: REACH.most, step: REACH.step, value: REACH.k, lo: 'near', hi: '', show: (v) => `far · × ${v.toFixed(2)}` }, (v) => setReach(v)));
  // ---- play analytics (analytics.js, ANALYTICS.md): what it reads of the dive, the Workbench's presses, the page going away, and its switch
  { const posOf = (g) => g && (g.worldPos || g.pos);
    ana.attach({
      wrap: (d) => wrapD(d), shellTypes: () => SHELL_TYPES,
      state: () => ({ world, x: rig.pos.x, z: rig.pos.z, segs: run.segs, longest: run.longest, discs: discs.count, input: dev === 'pad' ? 'pad' : touch ? 'touch' : 'keys', cam: feel.mode,
        water: waterLook.name(), rings: ringLooks.name(), shed: shedN(), sound: music.muted ? 'off' : 'on', worn: [...run.shells].sort((a, b) => a.seg - b.seg).map((x) => x.type),
        contact: CONTACT.on ? 'on' : 'off', bed: world?.bed ? world.bed.plan.style || 'gentle' : 'flat', worldOf: world?.layout?.frozen ? 'frozen' : `generated ${run.wseed}`, hint: hintLook.name(), marks: marks.name(), timer: cardTimer.name(), garden: gardenLabels.look, straight: feel.straight ? 'on' : 'off', slab: slabLook.look, ripples: SAND.on.ripples ? 'on' : 'off', puffs: SAND.on.puffs ? 'on' : 'off', trails: trailsOn() ? 'on' : SAND.on.trails ? 'auto-off' : 'off', tut: tut.on && world?.nursery ? tut.step : null }),
      creatures: () => anaCast, // (what the band's frame found near: castNear, read and not asked again)
      // frame time's company (read every quarter second, never a frame): the look switches on, the canvas, the graphics card (asked once)
      looks: () => ({ wl: wlight.on ? 1 : 0, wlc: wlight.state.caus, wll: wlight.state.loss, wlf: wlight.state.fog, wls: wlight.state.sky, wlr: wlight.state.rim, wlp: wlight.state.lamp, water: waterLook.name(), rings: ringLooks.name(), rift: riftLook.name(), seal: devSee.seal, light: light.on ? 1 : 0, ct: CONTACT.on ? 1 : 0, rd: REACH.k, rip: SAND.on.ripples ? 1 : 0, puf: SAND.on.puffs ? 1 : 0, trl: trailsOn() ? 1 : 0 }), // (rip, puf, trl: the sand's three, since bed24) // (rd: the render distance test, since small4) // (ct: contact shadows, since 4 Dec)
      screen: () => ({ w: canvas.width, h: canvas.height, dpr: window.devicePixelRatio || 1, pr: renderer.getPixelRatio() }),
      layout: () => tc.layout(),
      gpu: () => { const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info'); return ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : null; },
      places: () => anaPlaces(),
      keeper: (k) => { const g = k === 'mason' && mason ? mason : guard?.kind === k ? guard : null, p = posOf(g); /* (the Workbench's spare Mason first: he is the one being fought) */ return g && { beaten: !!g.beaten, bribed: !!g.bribed, d: p ? Math.hypot(wrapD(p.x - rig.pos.x), wrapD(p.z - rig.pos.z)) : 0 }; },
      bandKeeper: () => guard && { ref: guard, kind: guard.kind, bribed: !!guard.bribed },
      known: () => ({ lines: Object.keys(teach.learned || {}).filter((k) => k.startsWith('say:')).map((k) => k.slice(4)),
        features: [...Object.keys(nest.feats || {}).filter((k) => nest.feats[k]).map((k) => `feat:${k}`), ...(nest.shells || []).map((t) => `shell:${t}`)], places: Object.keys(nest.places || {}).filter((k) => nest.places[k]) }),
    });
    // every place the plans name in the band the fish is in: { name, x, z, r } (or `in(x, z)`), read from the world and the places' own plans
    function anaPlaces() {
      const L = [], at = (name, p, r) => { if (p && Number.isFinite(p.x) && Number.isFinite(p.z)) L.push({ name, x: p.x, z: p.z, r }); };
      if (!world) return L;
      at('nest', world.spawn, 6);
      if (world.nursery) { for (const h of world.nursery.hoops || []) at('nursery', h, 6); if (world.nursery.jar) at('nursery', world.nursery.jar, 6); }
      if (world.bloom) at('bloom', world.bloom, world.bloom.R || 13);
      const q = world.quiet;
      if (q) { for (const pl of q.places || []) at(pl.name, pl, pl.R); const sf = q.sandflat, rf = q.reef, kw = q.kelpwood;
        if (sf) { at('meadow', sf.meadow, sf.meadow?.r); at('market', sf.tables?.[SANDFLAT.market.table], 5); for (const b of sf.burrows || []) at('burrows', b, 4); at('puffer', sf.puffer, 4); }
        if (rf) at('reefstation', rf.station, (rf.station?.r || 3) + 1);
        if (kw) { at('clearing', kw.clearing, kw.clearing?.r); at('nook', kw.nook, (kw.nook?.r || 2) + 1); } }
      if (world.landmark) at(world.landmark.kind, world.landmark, world.landmark.kind === 'temple' ? LANDMARKS.temple.K.podium[0][0] + 3 : 18); // (the temple, grown in Dec: its podium and 3 m, as 18 was before)
      if (garden?.plan) at('garden', garden.plan, (garden.plan.extent || 8) + 2);
      if (world.react?.mural) at('mural', world.react.mural, 8);
      if (bribe?.plan) at('stone', bribe.plan, 6);
      if (world.keeperGround) at('keeper', world.keeperGround, 20);
      if (cur?.plan?.spring) at('spring', cur.plan.spring, cur.plan.spring.r1 || 15);
      for (const st of world.react?.stations || []) at('station', st, 6);
      if (world.rift) L.push({ name: 'rift', in: (x, z) => world.rift.in(x, z) > 0 });
      if (world.hall) at('palace', world.hall, world.hall.R || 20);
      return L;
    }
    // every Workbench button pressed, by its id (a band's and a creature's buttons by `band:<n>` and `bring:<id>`, as bench.js keys them); the Recent row's copies press the real one
    const work = document.querySelector('#pause .set.dev')?.closest('.ch'); // (the Workbench chapter's page: the left page's line for it has data-ch too)
    work?.addEventListener('click', (e) => { const b = e.target.closest?.('button'); if (!b || b.id === 'dev-record' || b.classList.contains('b-head') || b.classList.contains('b-proxy')) return;
      ana.bench(b.id || (b.dataset.band != null ? `band:${b.dataset.band}` : b.dataset.bring ? `bring:${b.dataset.bring}` : null)); }, true);
    // the switch: "Record my play: on / off" (kept in localStorage 'oarfish.record'), and beside it whether the store is there
    if (work) { const row = document.createElement('div'); row.className = 'row'; row.id = 'dev-record-row';
      const b = document.createElement('button'); b.type = 'button'; b.id = 'dev-record'; const st = document.createElement('span'); st.id = 'dev-record-state'; st.setAttribute('aria-live', 'polite');
      const draw = () => { b.textContent = `Record my play: ${ana.on ? 'on' : 'off'}`; b.setAttribute('aria-pressed', String(ana.on)); st.textContent = ana.status(); };
      b.addEventListener('click', () => { ana.on = !ana.on; draw(); }); draw(); row.append(b, st);
      (work.querySelector('.lf-plain') || work.firstElementChild)?.after(row); }
    { const take = discs.take; discs.take = (n, to) => { const was = discs.count, r = take(n, to); ana.paid(was - discs.count); return r; }; } // discs paid (the crabs, the octopus, a keeper's bribe), told apart from discs knocked off
    addEventListener('pagehide', () => ana.hide(true));
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') ana.hide(false); else ana.show(); });
  }
  // used by the automated checks: advance the simulation without waiting for real time
  window.__game = {
    rig, run, cam, scene, camera, renderer, music, feel, growDots, REACH, setReach, touch: tc, held, TOUCH, shed, discs, DISCS, MATERIALS, THREE, addFood, startRun, enterFloor, tell: (t, h, o) => tell(t, h, o), get showing() { return showing; }, get saidLog() { return saidLog; }, CARD, cannotRead: () => cannotRead(), dismissCard: () => dismissCard(), get upT() { return upT; }, get hintT() { return hintT; }, cardTimer, hintLook, marks, LESSONS, buildFish, snap: () => placeCamera(0), presetCode, applyCode,
    get binds() { return binds; }, bindStore, hap, buzz, teach, tut, setTeach, get lib() { return lib; }, openLibrary: (id) => openLibrary(id), pad, look, ui, setPaused, setMode, setFull, fullscreen, mouseTurn, mouseGuard: mouse, MOUSE, activity, castNear, castPlaces, keeperAt, readInput, session, QUIET, BITERS, KEEPER_FIGHT, SHEARER_FIGHT, bringSquid, bring, pets, BLOOM, get bloom() { return bloom; }, get kelp() { return kelp; }, KELPWOOD, get pet() { return pets.squid?.list[0] || null; }, light, adrift, sun, noteBody, openNote, sender, FEEDBACK, die, LENGTH, CHAIN, OARS, HAUL, CLEAN, nest, feat, oars, stroke, beatNow, fishPulse, stature, growCost, riftToll, tollOf, carvings, bite: game.bite, FEEL, feelLog, jolt, STAMINA, giveShell, SHELLS,
    crater, CRATER, interact, interactOffer, INTERACT, track, TRACK, setDev, get mods() { return mods; }, get field() { return field; }, get guard() { return guard; }, get basin() { return basin; }, BASIN, get bribe() { return bribe; }, BRIBE, bribeStep, hitView, sctx, devSee, tutTarget,
    dropShells() { run.shells = []; shellsChanged(); buildFish(run.segs); },
    get world() { return world; }, get foes() { return foes; }, get barra() { return barra; }, BARRACUDA, layBarracuda, get sum() { return sum; }, end, get paused() { return paused; }, get dev() { return dev; },
    sim(seconds, forced) { for (let t = 0; t < seconds; t += 1 / 60) { if (forced) step(1 / 60, forced); else tick(1 / 60); } }, // with no forced input, the real devices are read
  };
  // ---- the early-access note (early.js): once per browser, at the start of a visitor's first dive. With the front page, title.js shows it as the page
  // lifts off the dive (its `release`); with no front page (?title=0, a # link) it is shown here, before the dive's first frame is stepped (a
  // #library link: when the library is closed into the dive). Not for a dive the viewer brings back. Never under automation unless ?early=1.
  early = createEarly({ phone: tc.phone, setPaused, noting: () => fb.open, feedback: () => openNote(true), card: cardHold, unlock: () => music.unlock(), fullKey: (code) => actionOf(code) === 'full', fullscreen: () => fullscreen() });
  window.__game.early = early;
  if (!window.__front && !Number.isFinite(saved.seed)) early.start({ library: lib.isOpen });
  // what a dive makes for itself the first time it is stepped (the sand flat's creatures, the octopus's garden, the Mason's stone, the fry's homes), made
  // now and not then, with nothing advanced: the front page asks for it while it holds the dive, so the release frame does not build them (title.js warmDive)
  Object.defineProperties(window.__game, { prepare: { value: () => { if (!world) return; fryStep(0); sandStep(0); gardenStep(0); bribeStep(0); warmPrograms(); } } });
  Object.defineProperties(window.__game, { spineFx: { value: spineFx }, spineDeath: { value: spineDeath } });
  Object.assign(window.__game, { finish, descent, saver, SAVE, saveOn, saveNow, descentState, newDescent, newDescentCalm, restarting: () => !!restart, restartLast: () => lastRestart, RESTART, respawn, respawnStep, RESPAWN, DEATH, DESCENT_SAVE, SNAP_AFTER_TOLL, riftChase, CHASE, riftWay, chaseOn, gateCall, gateCalled, sealHeld, riftOpen, goDown, chasePrize, placeAtNest, waitMeshes, markTesting, worldId, frozenRev, heapFree, NEST_LOOK, arriveLook, hasSave: () => saveOn && saver.has(), continueSaved: () => { if (!saveOn) return false; const s0 = saver.load(); if (!s0) return false; startRun(s0.seed, s0); return true; } }); // (the descent, for the checks and title.js)
  Object.defineProperty(window.__game, 'nestMade', { get: () => nestMade }); // the Spine's kill (spinekill.js)
  Object.defineProperties(window.__game, { SHED: { value: { shipped: SHED_COST, most: SHED_MOST, min: MIN_SEGS } }, shedN: { value: shedN } }); // how many segments a shed gives up (the Settings dial "Shed")
  Object.defineProperties(window.__game, { reef: { get: () => reef }, REEF: { value: REEF } }); // the reef head (reef.js)
  Object.defineProperties(window.__game, { analytics: { value: ana } });
  Object.defineProperties(window.__game, { sand: { value: { SAND, SAND_U, puffs, trails, auto: sandAuto, puff: (x, z, k) => sandPuff(x, z, k), step: sandFx, hurt: (j) => game.bite(1, j, null, 'bite') } } }); // (bed24) the sand, for the checks
  Object.defineProperties(window.__game, { wlight: { value: wlight }, WLIGHT: { value: WLIGHT }, CONTACT: { value: CONTACT } }); // water light (waterlight.js), for the checks // play analytics (analytics.js), for the checks
  Object.defineProperties(window.__game, { specimen: { value: specimen }, gardenCards: { value: gcards }, gardenLabels: { value: gardenLabels }, prompt: { value: () => prompt() } }); // the shell's label beside the chip (specimen.js), and a prompt drawn now (for the checks)
  window.__game.riftLook = riftLook; window.__game.rings = ringLooks; window.__game.RINGLOOK = RINGLOOK; window.__game.ringsFrame = (dt = 0) => ringLooks.frame(dt, ringVisit, camera, renderer); // the rings' look (rings.js), for the checks
  Object.defineProperties(window.__game, { magnet: { get: () => discMagnet() }, magnetTry: { get: () => magnetTry } }); // the disc magnet's multipliers now (discs.js), and the Workbench's try
  Object.defineProperties(window.__game, { fry: { get: () => fry }, FRY: { value: FRY }, owed: { value: debtOwed }, eat: { value: eat }, payToll: { value: payToll }, devFry: { value: devFry }, fryStep: { value: fryStep }, fryCrest: { value: fryCrest }, crest: { value: crest }, phraseStep: { value: () => phraseStep(run.debt) } }); // young fry and the debt (fry.js)
  return true;
}
