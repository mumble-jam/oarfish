// One depth band of the dive: the seabed and everything rooted on it.
// A band is a square of sea that repeats in x and z; fog hides the seam, so it reads as open water. How far across the square is belongs
// to the band (`size` in FLOORS; BASE where a band gives none), and so to the world that createWorld builds of it, never to this file:
// world.size, world.spawn (the start, at its middle) and world.wrap(d) (the shortest way round) are what everything else reads.

import * as THREE from 'three';
import { rng, lerp, clamp, soup, M, glowTexture, beamTexture, poolTexture } from './geo.js';
import { mesher, ringY, ringZ, shaded, alive, tint, dim, bright, growing, WAKE, FLOW } from './kit.js';
import { swarmKit, swarmFor, register, tonesOf, paintOf, stoneOf, TEMPER } from './npc.js';
import { layBloom } from './bloom.js';
import { layQuiet, laneDistance, QUIET } from './quiet.js';
import { shellSpots } from './shells.js';
import { FRY } from './fry.js';
import { seeThrough } from './sight.js';
import { gradeOf } from './foes.js';
import { layStone, BRIBE } from './bribe.js';
import { layLandmarkSteps, buildLandmarkSteps, heartOf, shaftGlow, LANDMARKS } from './landmarks.js';
import { settleAncestor, settleAncestorSteps, settleAhead } from './ride.js';
import { drain } from './steps.js';
import { RIFTLOOK, riftLook } from './riftlooks.js';
import { CONTACT, kitOf, aoSteps, boxSource, solidSource, skirt } from './contact.js';
import { BED, planSteps, gridSteps, gridKeptSteps, gridGround, gridAt, fadeAfter } from './bed.js';
import { createLayout, useQuat, isHook } from './layout.js';
import { hullOf, placeHull, push as hullPush, footIn, span as hullSpan } from './solidfit.js'; // (the job "solid": a rock's solid is its drawn hull; the dressing's footprint rule)
import { SAND, SAND_U, BED_VERTEX, BED_HEAD, BED_RIPPLES, BED_TRAILS, bandRipples } from './sand.js'; // (bed24) ripples and trails in the bed's material
useQuat((a) => new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), a)); // (layout.js turns what the file turns)

export const BASE = 144; // a band is this far across unless it says otherwise. What a band counts (rocks, kelp, the wave counts of its bed) is counted for a square of this size
const CELL = 3, GRID = 46;
// By a rift the bed is drawn in small triangles, FINE to a side of a cell, since a lip a metre and a half wide cannot be drawn in triangles of three.
// The lip itself begins RIM inside the rift's line: a little more than the longest side of a small triangle, so that every triangle that reaches
// outside the line lies flat, and what stands on the shelf at the rift's edge stands on what is drawn there.
const FINE = 4, SUB = CELL / FINE, RIM = SUB * Math.SQRT2 + 0.06, FINE_FROM = -2.6, FINE_TO = 9.6;

// Swarms of small fish are the treasure chests: a swarm is only caught whole, by a body long enough to
// go round the entire ball, so the big ones wait for a long body. n fish, ball radius r in metres.
export const SWARMS = { s: { n: 8, r: 0.42 }, m: { n: 18, r: 0.76 }, l: { n: 36, r: 1.05 }, h: { n: 70, r: 1.34 } };
// Not every swarm waits to be gone round. Each band's `kinds` gives one letter to a swarm of its `schools`: '.' the plain sort; and
//   b  bolts: come at from the side or from below it goes straight up, out of the plane the body turns in. It holds for a body that is over it.
//   t  twins: cornered, it parts in two along the line its two lobes lie on, each half a swarm one size down. Left alone the halves mend.
//   g  glow-seekers: in the dark they will not bunch at all. Frightened, they run, bearing for the nearest lantern flower, and bunch in its light.
// The loop that takes them is the same loop; what differs is how the swarm is brought to hold still for it.
export { TEMPER };
const KIND = { b: 'bolt', t: 'twin', g: 'glow' }, LOWER = { m: 's', l: 'm' };
// The nest: where every dive starts, in the first band, and what it remembers of the dives before (main.js keeps the record and hands it in).
// To the left of the body as it lies at the start, a line of stones as long as the longest body there has been, painted at both ends, so the
// new body is measured against it at a glance. To the right, a place for each kind of shell, in two rows: a dish that holds the shell once
// that kind has been found. The first of them stand on the column tops that have been hauled to the rifts, one for each.
// The dressing's footprint rule (the job "solid", 5 Dec): which scattered kinds it holds (`kinds`, by model name), and what is allowed to stand in or on a
// solid ON PURPOSE (`allowed`, the one table; nothing else may). `on: false` lays the dressing as it was before the rule (OARFISH_DRESS=all in the
// Node tools: the comparisons with older commits, tools/headless.mjs).
export const DRESS = { on: true, move: 1.0, clear: 0.08, // move: a piece is moved out to the footprint's edge if that is this near (m), else left out; clear: and this far past it
  kinds: ['rock', 'kelp', 'stag', 'table', 'lantern', 'pen', 'tuft', 'pebble', 'star', 'brittle', 'urchin', 'clam', 'brain', 'seaFan', 'sponge', 'anemone', 'lily', 'glass', 'worms', 'giantKelp', 'seaRod'],
  allowed: {
    grown: 'what took root on the stonework (growOn): coral on capitals, column bases, fallen columns and lintels (1st and 2nd bands), lamps on them (3rd to 5th), coral on the reef\'s coral heads: it is laid on the stone, its foot on top of it, not in it',
    solidRocks: 'a rock big enough to stop the fish is a solid itself, not dressing (rock piles round a reef stone are layout)',
    brain: 'a brain coral dome is not a solid to the rule: coral may grow against coral',
    moss: 'none: nothing in the game puts moss or growth on a boulder, so nothing is allowed on one' } };
export const NEST = { yaw: 2.5, line: -1.25, step: 0.42, rows: [2.3, 3.45], gap: 0.95, lift: 0.3, stand: 0.6 };
// The mural at a rift: a stele back from the near lip, clear of the row of columns that stands behind the kerb, with three carvings, lit for what has been done in this band in this dive: its greatest swarm taken,
// a cache opened, an offering given to the rift (a fragment of the ruins hauled out over it and let go down). They light, one after another, when the head
// comes within `near` metres; all three lit, the stele's painted top lights too. Nothing is written on it. Each one won lightens the rift's toll (main.js, LENGTH.toll).
// The third carving was the keeper's own sign until the offering took its place: the rift opens only when its keeper falls, so that one was won by every fish
// that went down. The offering's sign is the same in every band.
// Every rift has one. It is looked for at `back` metres from the rift's line and `side` along it, nearest first; where all of that ground is taken (a ruin, a puzzle, the Keeper),
// the search goes wider (`wide`), and at the last it stands on the first of that wider ground that is clear of the rift and of anything solid, whoever has claimed it.
export const MURAL = { near: 13, each: 0.55, back: [19.5, 22, 25, 28, 32], side: [7.5, 9.5, 12, 15, 18], wide: { back: [19.5, 22, 25, 28, 32, 36, 40, 45], side: [7.5, 9.5, 12, 15, 18, 21, 24, 27, 30, 34] }, signs: ['swarm', 'cache', 'offer'] };
const TIERS = 'smlh';
// A cleaning station: a coral head kept by cleaner wrasse, one to a band where there are tail-biters. The whole body held still inside its ring (every
// joint from the snout to the tail within the ring's radius, the head slower than `still`) for `time` seconds has a segment grown back; a station does this `uses` times in a dive, with `rest` seconds between. While the cleaners
// work nothing bites, but up to `most` of the tail-biters within `call` metres come and go round, closing from the first of `ring` to the second; when
// the work is done they start back from the body for `start` seconds; done or broken off, it is `grace` seconds before any of them hunts again.
export const CLEAN = { reach: 3.5, grow: 0.3, from: 3.55, still: 0.9, time: 7, uses: 2, rest: 25, call: 32, ring: [7.5, 3.4], most: 3, grace: 1.6, start: 0.9, fish: 6 };
// The whole body, not the head alone (George: 'the longer the oarfish is, the harder it is to accomplish the task'). The ring is `reach` across for the starting
// body (`from` metres) and `grow` metres wider for every metre of body past that, a third of what the body grows, so a long body has to curl up tight to fit; it
// has to hold the curl and the creep too, since a resting fish never quite stops (rig.js idles at 0.22 m/s). Measured with a scripted fish that coils once round
// the middle and lets go: the farthest any part of it got from the middle in the 7.5 s after it was still was 3.3 m at the starting length, 4.6 m at the longest.
// (review polish) The band's keeper's ground in the first band, as far as it can reach: laid for the Keeper crab, who kept the first rift until the
// swap of 29 Nov; the Mason keeps it now, and his whole ground (mason.js: within 12.5 m of the middle, `edge` 6 back from the rift) lies inside it, so
// nothing in the first band was moved for him. Anywhere the crab's body could stand (within `leash` of the middle of its ground, `back` metres from
// the rift, and `edge` back from the rift's line) and `reach` round that (its feet stood ten to eleven metres apart and its great claw reached 5.5 m).
// No standing column is built there: its pieces are made and dropped, so every number is drawn as before and nothing else in the band moves (what it
// would have stopped stops nothing; its solid is taken out only once the whole band is built). Its tall sea grass is kept to `grass` metres. Puzzles,
// fragments and the like that stand there are left as they are.
export const KEEPER_GROUND = { leash: 13, edge: 5, reach: 6.6, grass: 1.1, back: 24 };
// The Keeper's basin on the 3rd band (the swap of 29 Nov; the owner's brief, batch 3 items 2 and 3): the crab come down to the twilight zone as a giant,
// `scale` times the first band's (guards.js scales his fight by it), in an open, wide basin near the rift. Its middle is the first of these that is
// clearest of what the band always lays there (the start, the avenue of lamp plinths, the temple, the glowing rows, the broken ring: their places are
// fixed by the band's way, so nothing is drawn to choose it): `back` metres back from the rift's middle and `along` it to one side or the other. His body
// stands within `leash` of the middle and `edge` back from the rift's line (KEEPER_FIGHT scaled: a check holds them equal), and his great claw reaches
// `reach` round that. As on the first band no standing column of the band's own is built in that reach (made and dropped); the basin claims its ground
// (`sites`, radius `claim`) once the band's ruins are built, so that puzzles, fragments, the cleaning station, the mural, the hunters' homes, the hooks,
// the Leeches and the octopus's garden, laid after, keep off it as they keep off the rift's middle. The basin's own columns and ruin fragments, which
// his claw breaks, are basin.js's.
export const KEEPER_BASIN = { band: 2, scale: 1.4, leash: 17, edge: 7, reach: 9.3, grass: 0.9, claim: 24, back: [22, 26, 18], along: [30, 34, 26, 38], start: 14 };
export const groundOf = (floor) => (floor === 0 ? KEEPER_GROUND : floor === KEEPER_BASIN.band ? KEEPER_BASIN : null);
// The ancestors' gate at the rift's edge (the job "gate", 5 Dec; the owner's brief of 4 Dec, section 7, first bullet). A stone gate of the same people as
// the mural, in the band's stone with a crown in its paint: two square posts on plinths, a lintel, and carvings like the mural's (dark until the band's
// keeper is beaten or bribed, then lit in the band's paint, steadily). It stands on the shelf just back from the rift's line, its opening facing the
// rift, so a fish coming from inland swims through it straight out over the rift. main.js lights it and has the swarm burst out of it (chase.js).
// Where: laid last, after the whole band, by a fixed rule from the rift and nothing drawn (no run of chance is asked: no other thing moves); the first
// of `along` x `back` on the near side (the start's), on the mural's end of the rift first, then the other end, then the far side, that is clear of the
// rift, the keeper's ground, the basin, every claimed ground, everything solid and every piece of the band's stonework, and `stone` m clear of the
// first band's bribe stone (bribe.js layStone, asked here of the band as main.js will lay it). Its solids are its own list (world.gateSolids), which the fish, the hunters and the keepers meet (pushOut, inStone,
// topNear, steer, footing) and which nothing laid after the band reads, so no later placement can move because of it. The dressing under its feet is
// taken out (world.clearDressing). Its id is `b<band>.gate`: tools/world_edit.mjs can move it (kind `gate`, 'm').
//   span: between the posts' middles; post: the shaft's width, depth, height; plinth, cap: wider blocks under and over it; lintel: its height, depth and
//   how far it reaches past the posts; crown: the painted steps on the lintel; sill: the low threshold between the posts; dark/glow: the carvings
//   unlit and lit (emissive strength in the band's paint, more in the dark bands); ease: seconds to light
export const ANCESTOR_GATE = { along: [22, 25, 28, 31, 19.5, 34], back: [3.4, 4.8, 6.4, 8.2], stone: [4], span: 6.1, post: [1.1, 1.0, 5.0], plinth: [1.7, 0.5, 1.6], cap: [1.5, 0.32, 1.4],
  lintel: [0.9, 1.25, 1.2], crown: [[2.8, 0.42, 1.0], [1.4, 0.34, 0.7]], sill: [5.2, 0.16, 1.6], clear: 1.5, pieces: 1.4, dark: '#3a4a52', glow: [0.9, 1.5], ease: 2.4 };
// The sand flat's market tables that nobody keeps (QUIET.sandflat.tables.roles; the crabs' stall is whole). fallen: the top slid `slide` of its
// radius off the leg, tilted `tilt` and sunk `sink` m at its middle, the leg broken to `stump` of its height and leaning `lean`; buried: how deep the
// coins of the others are sunk at their feet
export const SANDTABLE = { fallen: { slide: 0.95, tilt: 0.5, sink: 0.22, stump: 0.42, lean: 0.3 }, buried: 0.06 };
export const cleanReach = (len) => CLEAN.reach + CLEAN.grow * Math.max(0, (len || 0) - CLEAN.from);
// How much of a body is inside a ring of radius r round (cx, cz): the share of its points (the snout and every joint) inside, and the points outside, into `out`.
export function bodyIn(snout, joints, cx, cz, r, out) { let n = 0, inn = 0; if (out) out.length = 0;
  for (let i = -1; i < joints.length; i++) { const p = i < 0 ? snout : joints[i]; n++; if (Math.hypot(p.x - cx, p.z - cz) <= r) inn++; else if (out) out.push(p); }
  return n ? inn / n : 0; }
// Warm points on the parts of a body that are still outside a station's ring, so that a fish that has parked only its head sees what is left out. One draw call.
export function bodyMarks() {
  const most = 48, pos = new Float32Array(most * 3), geo = new THREE.BufferGeometry(), map = glowTexture();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setDrawRange(0, 0);
  const mat = new THREE.PointsMaterial({ color: '#ff9a40', size: 1.0, map, transparent: true, opacity: 0.95, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, sizeAttenuation: true });
  const points = new THREE.Points(geo, mat); points.frustumCulled = false; points.visible = false; points.renderOrder = 3;
  return { points, set(list) { const n = Math.min(most, list.length); for (let i = 0; i < n; i++) { pos[i * 3] = list[i].x; pos[i * 3 + 1] = list[i].y + 0.25; pos[i * 3 + 2] = list[i].z; }
    geo.attributes.position.needsUpdate = true; geo.setDrawRange(0, n); points.visible = n > 0; }, dispose() { geo.dispose(); mat.dispose(); map.dispose(); } }; }
// What counts as ringing something. `assist` (0..1) is the one feel setting: with more of it the body
// need not go quite all the way round, and the ball packs a little tighter to fit inside.
export const wrapRule = (assist) => ({ sweep: Math.PI * 2 * lerp(0.93, 0.8, assist), squeeze: lerp(0.96, 0.84, assist) });
const GATE = wrapRule(0.6); // which body length may take which swarm never depends on the assist setting
export const canWrap = (total, room) => (0.9 * total) / GATE.sweep >= room * GATE.squeeze + 0.12;

// The five bands of the dive. Counts are per band; light fades and the hunters multiply on the way down.
// A band may say three things about its ground, and the first band does:
//   size  how far across it is, in metres. It has to be a whole number of pairs of the bed's 3 m cells (a multiple of 6), or the bed's seam shows
//   way   how far from the start its rift lies. Without it the distance is drawn by chance, 58 to 70 m
//   home  how far across the square round the start is in which its swarms have their homes and its hunters their seats. Less than `size`, and
//         the sea beyond holds neither: the first band is wider than the others, but its food is no further from the nest, which is where a dive
//         lost to the Keeper begins again
// What is scattered by chance (reefs, rocks, kelp, coral, what lives on the bed) is counted for a BASE square and made in proportion to the band's
// area, so a wider band is as thickly grown, not thinner. What is counted for the dive (swarms, hunters, ruins, puzzles, shells) is as written.
// `biters` is how many tail-biters' seats a band has, and `grade` which kind sits in them (BITERS in foes.js: 'grown' where it says nothing; the first band's
// are 'young'), or a mix, { grade: how many, ... }, seat by seat in that order (foes.js gradesOf): the fourth band has a pack of three Humboldt squid
// ('mega') and three kitefin, the fifth two packs. A seat is laid with the numbers it always drew, whatever sits in it, so nothing else moves.
// `ruins` names what is built at a place drawn by chance (the builders: gate, remains, arch). 'ring', in the first band and the third, has no builder
// and is passed over, drawing nothing: it is older than this file's history, and by what stands there now it was a ring of columns before the hero's
// rings were given their own places in each band. It is left in the lists as it was found. Give it a builder and both bands would gain a ruin and be laid out anew.
export const FLOORS = [
  { name: 'The sunlight zone', depth: 40, water: '#2b93a3', sky: '#e2f8ff', bed: '#4f97a0', hemi: 2.0, sun: 2.3, lamp: 0, lampReach: 30, fog: [0.75, 42], seaLight: 0.2, shafts: 0.42, fishGlow: 0, finGlow: 0,
    rocks: 170, kelp: 46, coral: 150, glow: 0, schools: 'sssssmmlh', kinds: '......b..', biters: 6, grade: 'young', hooks: 2, anglers: 0, ruins: ['ring', 'gate', 'remains'], size: 204, way: 100, home: 144 },
  { name: 'The edge of light', depth: 180, water: '#1d6f8e', sky: '#bfe6f5', bed: '#2f6f85', hemi: 1.5, sun: 1.35, lamp: 3, lampReach: 26, fog: [0.7, 36], seaLight: 0.1, shafts: 0.22, fishGlow: 0.2, finGlow: 0.12,
    rocks: 180, kelp: 34, coral: 90, glow: 30, schools: 'ssssmmml', kinds: '...b.t..', biters: 3, hooks: 6, anglers: 0, ruins: ['gate', 'remains', 'arch'] },
  { name: 'The twilight zone', depth: 450, water: '#12426a', sky: '#7fb4d8', bed: '#173f5e', hemi: 0.85, sun: 0.4, lamp: 10, lampReach: 24, fog: [0.62, 28], seaLight: 0.03, shafts: 0, fishGlow: 0.7, finGlow: 0.3,
    rocks: 200, kelp: 14, coral: 40, glow: 110, schools: 'sssmmllh', kinds: '.gbtg.t.', biters: 5, hooks: 4, anglers: 3, ruins: ['ring', 'remains'] },
  { name: 'Deep twilight', depth: 800, water: '#0a2444', sky: '#4d7fb0', bed: '#0d2a4a', hemi: 0.42, sun: 0, lamp: 16, lampReach: 21, fog: [0.55, 22], seaLight: 0, shafts: 0, fishGlow: 1, finGlow: 0.5,
    rocks: 210, kelp: 0, coral: 14, glow: 170, schools: 'ssmmllh', kinds: '.gbtg..', biters: 6, grade: { mega: 3, grown: 3 }, hooks: 2, anglers: 5, ruins: ['gate', 'remains', 'arch'] },
  { name: 'Ryūgū, the palace below', depth: 1000, water: '#07142e', sky: '#3c6aa0', bed: '#0a1c3a', hemi: 0.3, sun: 0, lamp: 17, lampReach: 19, fog: [0.5, 20], seaLight: 0, shafts: 0, fishGlow: 1, finGlow: 0.6,
    rocks: 190, kelp: 0, coral: 30, glow: 200, schools: 'smmllh', kinds: '.btg..', biters: 6, grade: { mega: 6 }, hooks: 0, anglers: 6, ruins: ['remains'] },
];

// a number from 0 to 1 for a cell of the bed, the same on every copy of a world that comes round every `NCELL` cells
const hasher = (NCELL) => function hash2(ix, iz, salt = 0) {
  ix = ((ix % NCELL) + NCELL) % NCELL; iz = ((iz % NCELL) + NCELL) % NCELL;
  let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(salt, 1442695041)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

// ---------------------------------------------------------------- geometry, built once and shared by every band
let GEO = null, ROCK_HULL = null;
// the rock model's convex hull, as planes (solidfit.js): what of a rock is solid, turned and scaled with each rock (the job "solid")
export function rockPlanes() { return ROCK_HULL || (ROCK_HULL = hullOf(geometries().rock.attributes.position.array)); }
function geometries() {
  if (GEO) return GEO;
  const rand = rng(4242);
  const rock = new THREE.IcosahedronGeometry(1, 1);
  {
    const a = rock.attributes.position, seen = new Map();
    for (let i = 0; i < a.count; i++) {
      const key = `${a.getX(i).toFixed(3)},${a.getY(i).toFixed(3)},${a.getZ(i).toFixed(3)}`;
      if (!seen.has(key)) seen.set(key, 0.78 + rand() * 0.4);
      const f = seen.get(key);
      a.setXYZ(i, a.getX(i) * f, a.getY(i) * f, a.getZ(i) * f);
    }
    rock.computeVertexNormals();
  }
  // --- stonework. Each piece is white with its own shading baked in; the instance colour is the stone.
  const grey = (k) => dim('#ffffff', k);
  const plain = (parts) => { const m = mesher(); for (const [g, mx, c] of parts) m.add(g, mx, c || '#ffffff'); return m.geometry(); };
  // darker toward the foot, where silt gathers and less light reaches
  const grounded = (geo, lo = 0.78, hi = 1.03) => {
    geo.computeBoundingBox(); const { min, max } = geo.boundingBox, c = geo.attributes.color, p = geo.attributes.position;
    for (let i = 0; i < c.count; i++) { const k = lerp(lo, hi, (p.getY(i) - min.y) / Math.max(max.y - min.y, 1e-6)); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
    return geo;
  };
  // a drum of a fluted column, one unit tall: eight flutes, the faces of each a little apart in tone
  const flutes = (i, k) => [grey(k % 2 ? 0.8 : 0.95), grey(k % 2 ? 0.86 : 1.02)];
  const fluted = (y) => ringY(y, 0.5, 16, { star: 0.9 });
  const shaft = (bottom) => { const m = mesher().skin([fluted(0), fluted(1)], flutes).cap(fluted(1), [0, 1, 0], grey(0.97)); if (bottom) m.cap(fluted(0), [0, -1, 0], grey(0.8)); return m.geometry(); };
  // a column snapped off: the break climbs to one side and is hollowed where the core came away
  const stump = (() => {
    const top = fluted(0).map((p, k) => [p[0], 0.16 + 0.5 * Math.max(0, Math.sin(k * 0.39 + 0.4)) + 0.22 * ((k * 7) % 5) / 4, p[2]]);
    return mesher().skin([fluted(0), top], flutes).cap(top, [0, 1, 0], grey(0.82), -0.3).geometry();
  })();
  const lathe = (profile, n, paint, capTop) => { const rings = profile.map(([r, y]) => ringY(y, r, n)), m = mesher().skin(rings, paint); if (capTop) m.cap(rings[rings.length - 1], [0, 1, 0], capTop); return m; };
  // the moulding a column stands on, and the cushion under its top slab
  const base = lathe([[0.6, 0], [0.7, 0.06], [0.7, 0.13], [0.57, 0.2]], 10, (i) => grey([0.8, 0.95, 1.0][i]), grey(0.9)).geometry();
  const echinus = lathe([[0.5, 0], [0.58, 0.04], [0.52, 0.08], [0.75, 0.2]], 10, (i) => grey([0.92, 0.78, 1.0][i]), grey(0.9)).geometry();
  // a paving flag: no two corners alike
  const flag = (() => { const r = [0.5, 0.42, 0.52, 0.38, 0.5, 0.46], ring = (y, k) => r.map((d, i) => { const a = (i / 6) * Math.PI * 2 + (i % 2) * 0.2; return [Math.sin(a) * d * k, y, Math.cos(a) * d * k]; });
    return mesher().skin([ring(0, 1.04), ring(1, 1)], grey(0.74)).cap(ring(1, 1), [0, 1, 0], [grey(1), grey(0.93), grey(0.97)]).geometry(); })();
  // a chunk of broken masonry
  const rubble = (() => { const g = new THREE.BoxGeometry(1, 0.7, 0.8).toNonIndexed(), a = g.attributes.position, seen = new Map();
    for (let i = 0; i < a.count; i++) { const key = `${a.getX(i)},${a.getY(i)},${a.getZ(i)}`; if (!seen.has(key)) seen.set(key, [rand() * 0.3 - 0.15, rand() * 0.24 - 0.12, rand() * 0.3 - 0.15]); const d = seen.get(key); a.setXYZ(i, a.getX(i) + d[0], a.getY(i) + d[1] + 0.35, a.getZ(i) + d[2]); }
    return grounded(plain([[g, null]]), 0.74, 1.04); })();
  // a storage jar, whole: foot, belly, shoulder, neck, lip, two handles, a painted band
  const jar = (broken) => {
    const prof = [[0.09, 0], [0.13, 0.04], [0.3, 0.3], [0.34, 0.5], [0.27, 0.72], [0.11, 0.84], [0.1, 0.94], [0.15, 1]];
    const tone = [0.62, 0.9, 1, 0.5, 0.92, 0.8, 0.66];
    if (broken) { const rings = prof.slice(0, 5).map(([r, y]) => ringY(y, r, 8)); rings[4] = rings[4].map((p, k) => [p[0], 0.5 + 0.3 * ((k * 5) % 8) / 8, p[2]]); return mesher().skin(rings, (i) => grey(tone[i])).cap(rings[0], [0, -1, 0], grey(0.5)).skin([rings[4].map((p) => [p[0] * 0.86, p[1], p[2] * 0.86]), rings[3].map((p) => [p[0] * 0.86, p[1], p[2] * 0.86]), ringY(0.1, 0.1, 8)], grey(0.34)).geometry(); }
    const m = lathe(prof, 8, (i) => grey(tone[i]), grey(0.3));
    for (const sx of [-1, 1]) m.add(new THREE.TorusGeometry(0.1, 0.022, 3, 5, Math.PI), M(sx * 0.2, 0.8, 0, 0, 0, sx > 0 ? -Math.PI / 2 : Math.PI / 2), grey(0.8));
    return m.geometry();
  };
  // a potsherd, a roof tile, a broken plate: something thin with a curve to it
  const shard = mesher().tri([-0.2, 0.02, -0.12], [0.22, 0.05, -0.05], [0, 0.1, 0.2], [grey(1), grey(0.8), grey(0.92)]).tri([-0.2, 0.02, -0.12], [0, 0.1, 0.2], [-0.16, 0, 0.14], grey(0.7)).tri([0.22, 0.05, -0.05], [0.2, 0, 0.16], [0, 0.1, 0.2], grey(0.82)).geometry();
  // the people's ring: a body closed on itself, segment by segment. The nursery's hoops are made of it
  const wreath = (() => { const m = mesher(), n = 18;
    for (let i = 0; i < n; i++) { const a0 = (i / n) * Math.PI * 2 + 0.02, a1 = ((i + 1) / n) * Math.PI * 2 - 0.02, sec = (a, s) => [[0.14, 0], [0, 0.17], [-0.12, 0], [0, -0.13]].map(([r, y]) => [Math.sin(a) * (1 + r * s), Math.cos(a) * (1 + r * s), y * s]);
      m.skin([sec(a0, 0.86), sec((a0 + a1) / 2, 1.05), sec(a1, 0.86)], grey(i % 3 ? 1 : 0.72)); }
    return m.geometry(); })();
  // --- what grows and what lies about. White with shading baked in, like the stone: the instance is the colour.
  const add3 = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
  const aim = (yaw, tilt) => [Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt)];
  // kelp: four broad blades, each folded along its midrib so the two halves take the light differently, the edges
  // ruffled, the tip paler; and round the foot a few young blades on their floats
  const kelpGeo = (() => { const m = mesher(), segs = 6;
    for (let b = 0; b < 4; b++) {
      const yaw = (b / 4) * Math.PI * 2 + rand() * 0.8, lean = 0.12 + rand() * 0.2, h = 0.68 + rand() * 0.32, c = Math.cos(yaw), sn = Math.sin(yaw), fold = 0.03;
      // a point on the blade: i along it, side -1 (one edge), 0 (the midrib, pushed out of the plane), 1 (the other edge)
      const pt = (i, side) => { const y = i / segs, wd = 0.085 * Math.pow(Math.sin(Math.PI * (0.1 + 0.9 * y)), 0.75) * (1 + (i % 2 ? 0.16 : -0.1) * Math.abs(side)), o = lean * y * y + (side ? 0 : fold * Math.sin(Math.PI * y)) + (i % 2 ? 0.02 : -0.02);
        return [o * c - wd * side * sn, y * h, o * sn + wd * side * c]; };
      for (let i = 0; i < segs; i++) { const k = 0.56 + 0.4 * (i / segs), k1 = 0.56 + 0.4 * ((i + 1) / segs), tip = i === segs - 1;
        m.quad(pt(i, -1), pt(i, 0), pt(i + 1, 0), pt(i + 1, -1), [grey(k * 0.8), grey(k * 0.8), tip ? bright(1.15) : grey(k1 * 0.8)]);
        m.quad(pt(i, 0), pt(i, 1), pt(i + 1, 1), pt(i + 1, 0), [grey(k), grey(k), tip ? bright(1.3) : grey(k1)]); }
    }
    for (let i = 0; i < 4; i++) { const yaw = i * 1.7 + rand(), o = [Math.sin(yaw), Math.cos(yaw)], base = [o[0] * 0.05, 0.05 + 0.05 * i, o[1] * 0.05], L = 0.2 + 0.08 * rand();
      const tipP = [base[0] + o[0] * L, base[1] + 0.07, base[2] + o[1] * L], mid = [base[0] + o[0] * L * 0.5, base[1] + 0.02, base[2] + o[1] * L * 0.5];
      m.tri(base, [mid[0] - o[1] * 0.04, mid[1], mid[2] + o[0] * 0.04], tipP, [grey(0.6), grey(0.8), bright(1.1)]).tri(base, tipP, [mid[0] + o[1] * 0.04, mid[1] + 0.012, mid[2] - o[0] * 0.04], [grey(0.5), bright(1.1), grey(0.7)]);
      m.limb([base[0], base[1] - 0.012, base[2]], [base[0] + o[0] * 0.05, base[1] + 0.012, base[2] + o[1] * 0.05], 0.014, 0.02, 3, '#f6ee9a'); }
    return m.geometry(); })();
  // a tuft of seagrass
  const tuft = (() => { const m = mesher();
    for (let b = 0; b < 6; b++) { const yaw = b * 1.05 + rand(), lean = 0.12 + 0.34 * rand(), h = 0.55 + 0.45 * rand(), c = Math.cos(yaw), sn = Math.sin(yaw), w = 0.024;
      const at = (t, sg) => [lean * t * t * sn + c * w * sg * (1 - t * 0.6), t * h, lean * t * t * c - sn * w * sg * (1 - t * 0.6)];
      m.quad(at(0, -1), at(0, 1), at(0.55, 1), at(0.55, -1), grey(0.62)).tri(at(0.55, -1), at(0.55, 1), at(1, 0), [grey(0.8), grey(0.8), bright(1.15)]); }
    return m.geometry(); })();
  // staghorn coral: each branch forks, and the growing tips are pale
  const stag = (() => { const m = mesher();
    for (let i = 0; i < 6; i++) { const yaw = i * 1.05 + rand(), tilt = i ? 0.3 + rand() * 0.5 : 0.08, h = 0.38 + rand() * 0.5, a = [Math.sin(yaw) * 0.1, 0, Math.cos(yaw) * 0.1], b = add3(a, aim(yaw, tilt), h);
      m.limb(a, b, 0.11, 0.07, 4, [grey(0.58), grey(0.92)]);
      for (const sg of [-1, 1]) { const c = add3(b, aim(yaw + sg * (0.7 + rand() * 0.5), tilt + 0.3), 0.2 + rand() * 0.2); m.limb(b, c, 0.06, 0.016, 4, [grey(0.92), bright(1.5)]); } }
    return m.geometry(); })();
  // table coral: tiers of plates with a scalloped, paler rim, dark underneath
  const tableGeo = (() => { const m = mesher();
    const plate = (cx, cy, cz, r, tx, tz, k) => { const rim = (s, dy) => Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2, d = r * s * (0.8 + 0.2 * Math.sin(i * 2.4 + k)), x = Math.sin(a) * d, z = Math.cos(a) * d; return [cx + x, cy + dy + x * tx + z * tz, cz + z]; });
      const top = rim(1, 0), under = rim(0.84, -0.07);
      m.cap(top, [0, 1, 0], [grey(0.72), bright(1.18), bright(1.18)], 0.03).skin([under, top], [grey(0.5), grey(0.95)]).cap(under, [0, -1, 0], grey(0.42), 0.16); };
    m.limb([0, 0, 0], [0, 0.6, 0], 0.2, 0.11, 5, [grey(0.5), grey(0.7)]);
    plate(0, 0.66, 0, 1, 0.07, 0.03, 0.4); plate(0.36, 0.9, 0.2, 0.56, -0.08, 0.05, 2.1); plate(-0.3, 1.06, -0.24, 0.36, 0.05, -0.09, 3.3);
    return m.geometry(); })();
  // brain coral: a dome, its ridges and valleys in two tones
  const brain = (() => { const g = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), a = g.attributes.position, m = mesher();
    for (let i = 0; i < a.count; i += 3) { const p = [0, 1, 2].map((k) => [a.getX(i + k), a.getY(i + k) * 0.62, a.getZ(i + k)]), cy = (p[0][1] + p[1][1] + p[2][1]) / 3, cx = (p[0][0] + p[1][0] + p[2][0]) / 3, cz = (p[0][2] + p[1][2] + p[2][2]) / 3;
      if (cy < -0.12) continue;
      m.tri(p[0], p[1], p[2], grey(Math.sin(Math.atan2(cx, cz) * 5 + cy * 9) > 0 ? 1 : 0.7)); }
    return m.geometry(); })();
  // a sea fan: one flat spray of branches
  const seaFan = (() => { const m = mesher();
    const branch = (x, y, ang, len, w, depth) => { const x2 = x + Math.sin(ang) * len, y2 = y + Math.cos(ang) * len, px = Math.cos(ang), py = -Math.sin(ang), z = (depth % 2 ? 0.012 : -0.012);
      m.quad([x - px * w, y - py * w, z], [x + px * w, y + py * w, z], [x2 + px * w * 0.6, y2 + py * w * 0.6, z], [x2 - px * w * 0.6, y2 - py * w * 0.6, z], [grey(0.55 + 0.12 * depth), grey(0.55 + 0.12 * depth), depth === 3 ? bright(1.3) : grey(0.67 + 0.12 * depth)]);
      if (depth < 3) { branch(x2, y2, ang - 0.42 + rand() * 0.2, len * 0.74, w * 0.62, depth + 1); branch(x2, y2, ang + 0.42 - rand() * 0.2, len * 0.74, w * 0.62, depth + 1); if (!depth) branch(x2, y2, ang, len * 0.85, w * 0.62, 1); } };
    branch(0, 0, 0, 0.28, 0.035, 0);
    return m.geometry(); })();
  // tube sponges: open chimneys, wider at the lip, dark inside
  const sponge = (() => { const m = mesher();
    for (let i = 0; i < 4; i++) { const yaw = i * 1.6 + rand(), d = i ? 0.16 : 0, a = [Math.sin(yaw) * d, 0, Math.cos(yaw) * d], h = i ? 0.45 + rand() * 0.35 : 0.95, b = add3(a, aim(yaw, i ? 0.22 : 0.04), h);
      m.limb(a, b, 0.09, 0.14, 6, [grey(0.55), bright(1.1)]).cap(m.last, [0, 1, 0], grey(0.2), -0.3); }
    return m.geometry(); })();
  // an anemone: a short column and a crown of tentacles with pale ends
  const anemone = (() => { const m = mesher();
    m.tuck((p) => [p[0] * 1.12, p[1] * 0.72, p[2] * 1.12]); // touched, the column squats and the crown is drawn in over the mouth
    m.limb([0, 0, 0], [0, 0.2, 0], 0.17, 0.22, 7, [grey(0.5), grey(0.75)]).cap(m.last, [0, 1, 0], grey(0.45), -0.03);
    for (let i = 0; i < 11; i++) { const yaw = (i / 11) * Math.PI * 2 + rand() * 0.3, t0 = 0.5 + rand() * 0.5, a = [Math.sin(yaw) * 0.16, 0.2, Math.cos(yaw) * 0.16], b = add3(a, aim(yaw, t0), 0.22), c = add3(b, aim(yaw, t0 - 0.5), 0.2 + rand() * 0.12);
      m.tuck([Math.sin(yaw) * 0.1, 0.15, Math.cos(yaw) * 0.1], 0.86);
      m.limb(a, b, 0.04, 0.03, 3, [grey(0.7), grey(0.95)]).limb(b, c, 0.03, 0.008, 3, [grey(0.95), bright(1.6)]); }
    return m.tuck().geometry(); })();
  // a starfish (arm 0.38) or, with thin arms, a brittle star
  const star = (waist, lift) => { const m = mesher(), top = [0, lift, 0], pts = Array.from({ length: 10 }, (_, k) => { const a = (k / 10) * Math.PI * 2, r = k % 2 ? waist : 1; return [Math.sin(a) * r, k % 2 ? lift * 0.45 : 0.01, Math.cos(a) * r]; });
    for (let k = 0; k < 10; k++) m.out(top, pts[k], pts[(k + 1) % 10], [0, -1, 0], k % 2 ? [grey(0.72), grey(0.8), bright(1.25)] : [grey(0.72), bright(1.25), grey(0.8)]);
    return m.geometry(); };
  // a small urchin on the bed
  const urchin = (() => { const m = mesher(); m.cap(ringY(0, 0.42, 7), [0, 1, 0], [grey(0.75), grey(0.45), grey(0.45)], 0.36);
    for (let i = 0; i < 10; i++) { const yaw = i * 2.4, tilt = 0.25 + (i % 5) * 0.27, a = add3([0, 0.12, 0], aim(yaw, tilt), 0.25); m.limb(a, add3(a, aim(yaw, tilt), 0.45 + (i % 3) * 0.14), 0.035, 0.004, 3, [grey(0.5), bright(1.3)]); }
    return m.geometry(); })();
  // a clam, or what is left of one: two ribbed valves, standing open
  const clam = (() => { const m = mesher();
    for (const [open, k] of [[0.06, 1], [0.8, 0.85]]) { const rim = Array.from({ length: 6 }, (_, i) => { const a = -0.95 + (i / 5) * 1.9, d = 1 - 0.07 * (i % 2); return [Math.sin(a) * d * 0.9, Math.sin(open) * Math.cos(a) * d + (i % 2 ? 0.03 : 0), Math.cos(open) * Math.cos(a) * d]; });
      if (open > 0.5) { const c = Math.cos(open - 0.14), sn = Math.sin(open - 0.14); m.tuck((p) => [p[0], p[1] * c - p[2] * sn, p[2] * c + p[1] * sn]); } // the standing valve shuts, turning on the hinge
      for (let i = 0; i < 5; i++) m.tri([0, 0, 0], rim[i], rim[i + 1], [grey(0.5 * k), i % 2 ? bright(1.15 * k) : grey(0.86 * k), i % 2 ? grey(0.86 * k) : bright(1.15 * k)]); }
    return m.tuck().geometry(); })();
  const pebble = (() => { const g = new THREE.OctahedronGeometry(1, 0), a = g.attributes.position; for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * 1.1, a.getY(i) * 0.5 + 0.2, a.getZ(i) * 0.8); return grounded(plain([[g, null]]), 0.7, 1.06); })();
  // a sea lily: a jointed stalk and a cup of arms that curl in
  const lily = (() => { const m = mesher(), top = [0.05, 0.6, 0.02];
    m.limb([0, 0, 0], [0.03, 0.3, 0], 0.03, 0.026, 4, grey(0.55)).limb([0.03, 0.3, 0], top, 0.026, 0.035, 4, grey(0.65));
    for (let i = 0; i < 9; i++) { const yaw = (i / 9) * Math.PI * 2, o = aim(yaw, 1.0), s = [Math.cos(yaw), 0, -Math.sin(yaw)], w = 0.03;
      const at = (t) => [top[0] + o[0] * 0.3 * Math.sin(t * 2.0), top[1] + 0.42 * t, top[2] + o[2] * 0.3 * Math.sin(t * 2.0)], side = (p, sg, k) => [p[0] + s[0] * w * sg * k, p[1], p[2] + s[2] * w * sg * k];
      m.tuck((p) => [top[0] + (p[0] - top[0]) * 0.22, top[1] + (p[1] - top[1]) * 0.8, top[2] + (p[2] - top[2]) * 0.22]); // the arms close up over the cup
      for (let j = 0; j < 3; j++) { const p = at(j / 3), q = at((j + 1) / 3); m.quad(side(p, -1, 1 - j * 0.25), side(p, 1, 1 - j * 0.25), side(q, 1, 0.75 - j * 0.25), side(q, -1, 0.75 - j * 0.25), [grey(0.7 + 0.1 * j), grey(0.7 + 0.1 * j), j === 2 ? bright(1.4) : grey(0.8 + 0.1 * j)]); } }
    return m.tuck().geometry(); })();
  // a glass sponge: a pale vase of lattice
  const glass = (() => { const rings = [[0.05, 0], [0.13, 0.3], [0.19, 0.68], [0.25, 1]].map(([r, y]) => ringY(y, r, 7, { x: 0.05 * y * y }));
    return mesher().skin(rings, (i, k) => grey((i + k) % 2 ? 1 : 0.66)).cap(rings[3], [0, 1, 0], grey(0.3), -0.42).geometry(); })();
  // tube worms: white tubes, red plumes. Coloured in itself
  const worms = (() => { const m = mesher();
    for (let i = 0; i < 6; i++) { const yaw = i * 1.9 + rand(), d = 0.05 + 0.13 * (i % 3), a = [Math.sin(yaw) * d, 0, Math.cos(yaw) * d], h = 0.4 + rand() * 0.6, b = add3(a, aim(yaw, 0.1 + rand() * 0.25), h);
      m.tuck().limb(a, b, 0.05, 0.042, 5, ['#9a968c', '#efeadc']);
      m.tuck(add3(b, aim(yaw, 0.1), -0.07)); // the plume is gone down the tube before anything can touch it
      for (let k = 0; k < 4; k++) { const t = add3(b, aim(yaw + k * 1.57, 0.6), 0.2); m.tri(b, [t[0] - 0.03, t[1], t[2] - 0.03], [t[0] + 0.03, t[1], t[2] + 0.03], ['#a81f3c', '#ff5b6e', '#ff5b6e']); } }
    return m.tuck().geometry(); })();
  // a sea pen: a quill that makes its own light along its vanes
  const pen = (() => { const m = mesher(), spine = (t) => [0.1 * t * t, t, 0.02 * Math.sin(t * 5)];
    m.tuck((p) => { const s = spine(p[1]); return [s[0] * 0.3, p[1] * 0.3, s[2] * 0.3]; }, 0.9); // the vanes fold to the quill and the quill goes down into the bed
    m.limb(spine(0), spine(0.3), 0.03, 0.022, 3, grey(0.3));
    for (let i = 0; i < 7; i++) { const t = 0.3 + i * 0.1, p = spine(t), q = spine(t + 0.1), L = 0.2 * (1 - i / 9);
      m.limb(p, q, 0.022 - i * 0.002, 0.02 - i * 0.002, 3, grey(0.4));
      for (const sg of [-1, 1]) m.tri(p, [p[0] + 0.02, p[1] + 0.13, p[2] + sg * L], q, [grey(0.5), bright(1.1), grey(0.6)], true); }
    return m.tuck().geometry(); })();
  // the lantern flower of the dark bands: the stalk bows over and the light hangs from it in its sepals
  const lantern = (() => { const m = mesher(), arc = [[0, 0, 0], [0.03, 0.45, 0], [0.09, 0.82, 0], [0.2, 0.98, 0], [0.31, 0.9, 0]];
    for (let i = 0; i < 4; i++) m.limb(arc[i], arc[i + 1], 0.03 - i * 0.004, 0.026 - i * 0.004, 3, grey(0.22 + 0.04 * i));
    for (const sg of [-1, 1]) m.tri([0.01, 0.12, 0], [0.04, 0.34, sg * 0.16], [0.03, 0.3, 0], [grey(0.25), grey(0.4), grey(0.3)]);
    const c = [0.31, 0.74, 0], bud = [ringY(c[1] + 0.1, 0.05, 5, { x: c[0] }), ringY(c[1], 0.11, 5, { x: c[0] }), ringY(c[1] - 0.13, 0.03, 5, { x: c[0] })];
    m.skin(bud, (i) => (i ? [bright(1.1), bright(0.7)] : [bright(0.8), bright(1.1)]), true).cap(bud[2], [0, -1, 0], bright(0.7), 0.04, true);
    for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; m.tri([c[0], c[1] + 0.17, 0], [c[0] + Math.sin(a - 0.5) * 0.09, c[1] + 0.06, Math.cos(a - 0.5) * 0.09], [c[0] + Math.sin(a + 0.5) * 0.09, c[1] + 0.06, Math.cos(a + 0.5) * 0.09], grey(0.3)); }
    return m.geometry(); })();
  const rockGeo = (() => { const m = mesher().add(rock, null, '#ffffff'); const g = grounded(m.geometry(), 0.66, 1.06); return g; })();
  // a chime: a flat bar of bronze on a cord, hanging from where it is put, one long (it is stretched to its length). The band near its
  // foot is painted, and lit where there is no other light to find it by
  const chime = (() => { const m = mesher(), at = (y, k = 1) => ringY(y, 0.115 * k, 4, { turn: Math.PI / 4, squash: 0.3 });
    m.limb([0, 0, 0], [0, -0.43, 0], 0.011, 0.011, 3, grey(0.3));
    m.cap(at(-0.42, 0.8), [0, 1, 0], grey(0.75), 0.012).skin([at(-0.42, 0.8), at(-0.47), at(-0.83)], (i) => (i ? [grey(0.95), bright(1.08)] : [grey(0.75), grey(0.95)]));
    m.skin([at(-0.83), at(-0.9)], bright(1.7), true).skin([at(-0.9), at(-1)], [bright(1.08), grey(0.8)]).cap(at(-1), [0, -1, 0], grey(0.6), 0.01);
    return m.geometry(); })();
  // --- what grows only on the quiet side (quiet.js), made from a run of numbers of their own so that the models above stay as they were
  const qrand = rng(52711);
  // a coral head: a mound of the brain coral's ridged lobes with pillars standing up out of it, as pillar coral grows, each pillar grooved and rounded
  // at its tip, paler where it is growing; a plate grown out from one side. About a unit across and a unit tall; scattered at two to four metres
  const coralHead = (() => { const m = mesher(), ico = new THREE.IcosahedronGeometry(1, 1).toNonIndexed(), a = ico.attributes.position;
    const lobe = (cx, cy, cz, rx, ry, rz, ph) => { for (let i = 0; i < a.count; i += 3) { const p = [0, 1, 2].map((k) => [a.getX(i + k), a.getY(i + k), a.getZ(i + k)]), my = (p[0][1] + p[1][1] + p[2][1]) / 3;
      if (my < -0.45) continue; const mx = (p[0][0] + p[1][0] + p[2][0]) / 3, mz = (p[0][2] + p[1][2] + p[2][2]) / 3, ridge = Math.sin(Math.atan2(mx, mz) * 4 + my * 7 + ph) > 0;
      const q = p.map(([x, y, z]) => [cx + x * rx, cy + Math.max(y, -0.45) * ry, cz + z * rz]), k = 0.6 + 0.4 * clamp((my + 0.3) / 1.2, 0, 1);
      m.tri(q[0], q[1], q[2], ridge ? grey(k) : grey(k * 0.7)); } };
    lobe(0, 0.12, 0, 0.95, 0.36, 0.9, 0); lobe(0.42, 0.18, -0.3, 0.45, 0.28, 0.45, 2);
    // (review polish) the pillars were seven-sided and grooved with a point of a cap, and stretched two to four times their width they read as crystal
    // (an amethyst geode). Now each is a thick round finger that swells and narrows a little as it grows, its polyps a fuzz of pale and darker
    // stripes, ending in a dome (made flat here, as the head is stood up about twice as tall as it is wide), and some fork into a short knob.
    const pillar = (x, z, h, r, ph, knob) => { const n = 10, ring = (y, rr) => ringY(y, rr, n, { x, z, turn: ph });
      const rs = [ring(0.1, r * 1.18), ring(h * 0.34, r * (1.02 + 0.07 * Math.sin(ph * 3))), ring(h * 0.68, r * (0.95 + 0.07 * Math.cos(ph * 2))), ring(h, r), ring(h + r * 0.2, r * 0.84), ring(h + r * 0.33, r * 0.5)];
      m.skin(rs, (i2, k) => { const t = i2 / 5, fuzz = k % 2 ? 0.9 : 1; return [grey((0.62 + 0.3 * t) * fuzz), i2 >= 3 ? bright(1.05 + 0.1 * (i2 - 3)) : grey((0.7 + 0.3 * t) * fuzz)]; });
      m.cap(rs[5], [0, 1, 0], bright(1.25), r * 0.05); // rounded at the tip, where it is growing
      if (knob) { const yaw = ph + 1.3, y0 = h * 0.5, base = [x + Math.sin(yaw) * r * 0.7, y0, z + Math.cos(yaw) * r * 0.7], tip = [x + Math.sin(yaw) * r * 1.9, y0 + h * 0.28, z + Math.cos(yaw) * r * 1.9];
        m.limb(base, tip, r * 0.6, r * 0.5, 8, [grey(0.74), grey(0.92)]); m.cap(m.last, [Math.sin(yaw) * 0.45, 0.9, Math.cos(yaw) * 0.45], bright(1.2), r * 0.18); } };
    for (const [x, z, h, r, ph, knob] of [[0, 0, 1.0, 0.24, 0.2, true], [0.36, 0.16, 0.74, 0.2, 1.1, false], [-0.33, 0.21, 0.66, 0.2, 2.3, true], [-0.1, -0.36, 0.84, 0.21, 3.1, false], [0.4, -0.27, 0.5, 0.17, 4.4, false]]) pillar(x, z, h, r, ph, knob);
    { const rim = (sc, dy) => Array.from({ length: 9 }, (_, i) => { const t = 2.2 + (i / 8) * 1.9, d = sc * (0.85 + 0.15 * Math.sin(i * 2.1)); return [Math.sin(t) * d, 0.3 + dy, Math.cos(t) * d]; });
      const inner = rim(0.75, 0.02), outer = rim(1.3, 0.09); for (let i = 0; i < 8; i++) m.quad(inner[i], outer[i], outer[i + 1], inner[i + 1], [grey(0.7), bright(1.25), bright(1.25)]); }
    return m.geometry(); })();
  // a sea rod: a soft coral, a few tall thin stems that fork once and stand up into the water, the polyps paler toward the tips. A unit tall
  const seaRod = (() => { const m = mesher();
    for (let i = 0; i < 5; i++) { const yaw = i * 1.26 + qrand() * 0.5, d = i ? 0.04 : 0, a = [Math.sin(yaw) * d, 0, Math.cos(yaw) * d], tilt = i ? 0.1 + qrand() * 0.16 : 0.03, h = (i ? 0.45 : 0.55) + qrand() * 0.12, b = add3(a, aim(yaw, tilt), h);
      m.limb(a, b, 0.026, 0.02, 4, [grey(0.55), grey(0.8)]);
      for (const sg of [-1, 1]) { if (i && sg > 0 && qrand() < 0.5) continue; const c = add3(b, aim(yaw + sg * (0.4 + qrand() * 0.4), tilt * 0.6 + 0.08), 0.3 + qrand() * 0.25); m.limb(b, c, 0.02, 0.012, 4, [grey(0.82), bright(1.35)]); } }
    return m.geometry(); })();
  // giant kelp: one long stipe with a blade on a float every little way up it, by turns to either side, and at the top a spray of long fronds
  // lying out on the water. A unit tall; scattered at nine to thirteen metres. Paler at the top, where the light is
  // (Made lighter for the forest's cost: seven narrow blades of two faces each and a crown of three, all lying downstream (+z), and a holdfast, on a stipe of two lengths: 35 faces
  // where it was 92, twelve broad blades and a spray of five every way. The forest turns every stem to the same current.)
  const giantKelp = (() => { const m = mesher(), stipe = (t) => [0.05 * Math.sin(t * 3.1), t, 0.04 * Math.sin(t * 2.3 + 1) + 0.05 * t * t]; // leaning a little downstream toward the top
    for (let i = 0; i < 2; i++) m.limb(stipe(i / 2), stipe((i + 1) / 2), 0.01, 0.008, 3, [grey(0.3 + 0.12 * i), grey(0.42 + 0.12 * i)]);
    // a blade: long and narrow, its edges hanging below its midrib so that its two halves take the light differently, gold at its root where the float is
    const blade = (t, yaw, len, wide, droop, k) => { const b = stipe(t), o = [Math.sin(yaw), Math.cos(yaw)], side = [Math.cos(yaw), -Math.sin(yaw)];
      const at = (u, w, lift = 0) => [b[0] + o[0] * len * u + side[0] * w, b[1] + 0.03 * u - droop * u * u + lift, b[2] + o[1] * len * u + side[1] * w];
      const root = at(0.04, 0), L = at(0.4, -wide, -0.014), R = at(0.4, wide, -0.014), tip = at(1, 0);
      m.tri(root, L, tip, ['#e8de8a', grey(k * 0.78), bright(k * 1.15)], true).tri(root, tip, R, ['#e8de8a', bright(k * 1.2), grey(k)], true); }; // (marked to give light: kelp is thin and lets the sun through, so a blade seen from under is golden, not dark)
    // the blades stream one way, as kelp does in a current, long and hanging: that, and not their number, is what tells it from a reed
    for (let i = 0; i < 7; i++) { const t = 0.16 + i * 0.105; blade(t, (i % 2 ? 0.42 : -0.42) + qrand() * 0.3 - 0.15, 0.4 + 0.06 * qrand(), 0.068, 0.26, 0.5 + 0.5 * t); }
    for (let i = 0; i < 3; i++) blade(0.97, -0.32 + i * 0.32 + qrand() * 0.12, 0.6 + 0.08 * qrand(), 0.06, 0.12, 1.05); // the crown, lying out downstream on the water
    { const f = [0, 1, 2].map((k) => [Math.sin(k * 2.09) * 0.022, 0, Math.cos(k * 2.09) * 0.022]); for (let k = 0; k < 3; k++) m.out(f[k], f[(k + 1) % 3], [0, 0.03, 0], [0, -1, 0], grey(0.22)); } // the holdfast, a dark knot of roots on the rock
    return m.geometry(); })();
  // ---- the octopus's gardens' plants (octo3, 29 Nov: the owner, 'don't hesitate to add more plants even for the other levels!'), from a run of their own
  // so that no model above changes. They grow only in and round his gardens (garden.js), in the bands each is registered for.
  const prand = rng(9137);
  // eelgrass: long flat ribbons from one root, bowed over by the water, wider than the seagrass's blades and longer
  const eelgrass = (() => { const m = mesher();
    for (let b = 0; b < 7; b++) { const yaw = b * 0.9 + prand() * 0.6, lean = 0.25 + 0.4 * prand(), h = 0.7 + 0.5 * prand(), c = Math.cos(yaw), sn = Math.sin(yaw), w = 0.032;
      const at = (t, sg) => [lean * t * t * sn + c * w * sg * (1 - t * 0.35), t * h * (1 - 0.25 * t * lean), lean * t * t * c - sn * w * sg * (1 - t * 0.35)];
      for (let k = 0; k < 3; k++) { const t0 = k / 3, t1 = (k + 1) / 3; m.quad(at(t0, -1), at(t0, 1), at(t1, 1), at(t1, -1), [grey(0.5 + 0.15 * k), grey(0.5 + 0.15 * k), grey(0.65 + 0.15 * k)]); }
      m.tri(at(1, -1), at(1, 1), at(1.08, 0), [grey(0.95), grey(0.95), bright(1.12)]); }
    return m.geometry(); })();
  // a leather coral, the toadstool (Sarcophyton): a thick smooth stalk, a wide cap folded at its rim, the cap's top furred with pale polyps
  const leathercoral = (() => { const m = mesher(), n = 10;
    const stalk = [ringY(0, 0.16, n), ringY(0.18, 0.13, n), ringY(0.3, 0.15, n)]; m.skin(stalk, (i) => [grey(0.55 + 0.1 * i), grey(0.65 + 0.1 * i)]);
    const rim = Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * Math.PI * 2, r = 0.42 + 0.06 * Math.sin(k * 2.3), y = 0.34 + 0.07 * Math.sin(a * 5 + 0.4); return [Math.sin(a) * r, y, Math.cos(a) * r]; });
    const under = Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * Math.PI * 2; return [Math.sin(a) * 0.15, 0.3, Math.cos(a) * 0.15]; });
    m.skin([under, rim], [grey(0.5), grey(0.72)]);
    const mid = Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * Math.PI * 2; return [Math.sin(a) * 0.24, 0.45 + 0.02 * Math.sin(a * 5 + 0.4), Math.cos(a) * 0.24]; }); // the cap, a low dome inside its folded rim
    m.skin([rim, mid], [grey(0.8), grey(0.92)]); const top = [0, 0.48, 0]; for (let k = 0; k < n * 2; k++) m.out(mid[k], mid[(k + 1) % (n * 2)], top, [0, 0, 0], [grey(0.92), grey(0.92), grey(0.97)]);
    for (let k = 0; k < 26; k++) { const a = k * 2.4, d = 0.05 + 0.33 * Math.sqrt((k + 0.5) / 26), x = Math.sin(a) * d, z = Math.cos(a) * d, y = (d < 0.24 ? 0.48 - 0.03 * d / 0.24 : 0.45 - 0.11 * (d - 0.24) / 0.18) + 0.01; // the polyps, a fur of short pale points standing out of the cap
      const nx = x / (d || 1) * 0.02, nz = z / (d || 1) * 0.02; m.tri([x - nz, y, z + nx], [x + nz, y, z - nx], [x + nx * 0.5, y + 0.035, z + nz * 0.5], [bright(1.02), bright(1.02), bright(1.3)]).tri([x + nz, y, z - nx], [x - nz, y, z + nx], [x + nx * 0.5, y + 0.035, z + nz * 0.5], [bright(1.02), bright(1.02), bright(1.3)]); }
    return m.geometry(); })();
  // a feather star (a crinoid): a small cup on a tuft of clawed legs, ten feathered arms curling up and out; it curls them in when the fish comes by
  const featherstar = (() => { const m = mesher(), cup = [0, 0.16, 0];
    for (let k = 0; k < 6; k++) { const a = k * 1.05, f = [Math.sin(a) * 0.13, 0, Math.cos(a) * 0.13]; m.limb(f, [f[0] * 0.3, 0.14, f[2] * 0.3], 0.012, 0.016, 3, grey(0.35)); } // the cirri it grips the rock with
    m.limb([0, 0.13, 0], cup, 0.05, 0.06, 5, grey(0.45));
    m.tuck((p) => [p[0] * 0.25, cup[1] + (p[1] - cup[1]) * 0.35, p[2] * 0.25], 0.85); // the arms roll in toward the cup
    for (let k = 0; k < 10; k++) { const a = k * 0.628 + 0.1 * prand(), ox = Math.sin(a), oz = Math.cos(a); let prev = cup;
      for (let j = 1; j <= 4; j++) { const t = j / 4, r = 0.46 * t, up = 0.2 * Math.sin(t * 2.4) + 0.03, curl = t > 0.7 ? (t - 0.7) * 0.6 : 0, p = [ox * (r - curl), cup[1] + up - curl * 0.5, oz * (r - curl)];
        m.limb(prev, p, 0.016 - j * 0.002, 0.014 - j * 0.002, 3, [grey(0.6 + 0.08 * j), grey(0.68 + 0.08 * j)]);
        for (const sg of [-1, 1]) m.tri(prev, p, [(prev[0] + p[0]) / 2 + oz * sg * 0.05, (prev[1] + p[1]) / 2 + 0.01, (prev[2] + p[2]) / 2 - ox * sg * 0.05], [grey(0.7), grey(0.85), bright(1.1)]); // the pinnules, a feather along it
        prev = p; } }
    return m.tuck().geometry(); })();
  // a bamboo coral (Isididae) of the deep: white stems jointed by dark nodes, branching up in one fan; the nodes make their own blue light, as the real ones
  // do when touched (here, always, a little)
  const bamboocoral = (() => { const m = mesher();
    const branch = (a, dir, len, depth) => { const segs = 3, step = len / segs; let p = a;
      for (let k = 0; k < segs; k++) { const q = [p[0] + dir[0] * step, p[1] + dir[1] * step, p[2] + dir[2] * step]; m.limb(p, q, 0.028 - depth * 0.007, 0.024 - depth * 0.007, 4, [grey(0.92), bright(1.02)]);
        m.limb([q[0], q[1] - 0.025, q[2]], [q[0], q[1] + 0.025, q[2]], 0.034 - depth * 0.007, 0.034 - depth * 0.007, 4, [grey(0.35), grey(0.35)], true); // a node, lit
        if (depth < 2 && k === 1) for (const sg of [-1, 1]) { const tilt = 0.5 + 0.25 * prand(), d2 = [dir[0] + sg * Math.sin(tilt), dir[1] * 0.85, dir[2] + 0.12 * (prand() - 0.5)], l = Math.hypot(...d2); branch(q, d2.map((v) => v / l), len * 0.62, depth + 1); }
        p = q; }
      m.tri([p[0] - 0.02, p[1], p[2]], [p[0] + 0.02, p[1], p[2]], [p[0], p[1] + 0.06, p[2]], [bright(1.1), bright(1.1), bright(1.3)], true); };
    m.limb([0, 0, 0], [0, 0.05, 0], 0.08, 0.05, 5, grey(0.3)); // its holdfast
    branch([0, 0.05, 0], [0, 1, 0], 0.62, 0);
    return m.geometry(); })();
  // a harp sponge (Chondrocladia lyra): a few stolons lying out from the middle like the arms of a star, a row of upright vanes standing on each, each
  // vane tipped with a round ball. The real one catches crustaceans on its vanes; the glow on the balls is ours, so it is seen in the palace's dark
  const harpsponge = (() => { const m = mesher();
    for (let k = 0; k < 4; k++) { const a = k * 1.571 + 0.2 * prand(), ox = Math.sin(a), oz = Math.cos(a), L = 0.38 + 0.06 * prand();
      m.limb([0, 0.03, 0], [ox * L, 0.04, oz * L], 0.03, 0.022, 4, grey(0.55));
      for (let j = 1; j <= 5; j++) { const t = j / 5.5, b = [ox * L * t, 0.04, oz * L * t], h = 0.32 + 0.22 * Math.sin(t * Math.PI) + 0.05 * prand(), top = [b[0], h, b[2]];
        m.limb(b, top, 0.012, 0.009, 3, [grey(0.7), grey(0.95)]);
        const ball = [ringY(h + 0.045, 0.012, 5, { x: b[0], z: b[2] }), ringY(h + 0.025, 0.024, 5, { x: b[0], z: b[2] }), ringY(h, 0.014, 5, { x: b[0], z: b[2] })];
        m.skin(ball, [grey(0.75), bright(0.95)], true); } }
    return m.geometry(); })();
  GEO = {
    coralHead, seaRod, giantKelp, eelgrass, leathercoral, featherstar, bamboocoral, harpsponge,
    rock: rockGeo, kelp: kelpGeo, chime, tuft, stag, brain, seaFan, sponge, anemone, star: star(0.38, 0.14), brittle: star(0.13, 0.07), urchin, clam, pebble, lily, glass, worms, pen, lantern,
    finger: stag, table: tableGeo,
    drum: grounded(plain([[new THREE.CylinderGeometry(0.5, 0.5, 1, 10, 1).translate(0, 0.5, 0), null]]), 0.8, 1.02),
    block: grounded(plain([[new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), null]]), 0.8, 1.03),
    shaft: shaft(false), shaftEnd: shaft(true), stump, base, echinus, flag, rubble, jar: jar(false), jarBroken: jar(true), shard, wreath,
    coin: plain([[new THREE.TorusGeometry(0.17, 0.055, 4, 8), M(0, 0, 0, Math.PI / 2, 0, 0)]]), // a tail segment, the coin
    hoop: plain([[new THREE.TorusGeometry(0.42, 0.05, 4, 10), M(0, 0.95, 0)], [new THREE.CylinderGeometry(0.05, 0.07, 0.55, 4), M(0, 0.27, 0)], [new THREE.CylinderGeometry(0.16, 0.2, 0.08, 6), M(0, 0.04, 0), grey(0.8)]]),
    // the carved coil: a body that has almost closed on itself, with a crest where the head is
    coil: plain([[new THREE.TorusGeometry(0.62, 0.15, 5, 14, Math.PI * 1.8), M(0, 0, 0, Math.PI / 2, 0, 0)],
      ...[0, 1, 2].map((i) => [new THREE.ConeGeometry(0.05, 0.5 - i * 0.1, 4), M(0.62, 0.3 - i * 0.02, -0.04 - i * 0.16, -0.25 - i * 0.2, 0, 0)])]),
    glow: glowTexture(), beam: beamTexture(), pool: poolTexture(),
  };
  return GEO;
}

// ---------------------------------------------------------------- what the world is made of, as components
// Each model above is white with its shading baked in; what colours it is the tint it is scattered with. So a thing
// that grows carries its own tints (they can be changed in the specimen library, and are read here), and a thing of
// stone carries none: it takes its band's stone, or its band's paint, from the two sets in npc.js.
{
  const pal = (list) => Object.fromEntries(list.map((c, i) => [`tone${i + 1}`, c]));
  // what answers the fish has a second pose to show: pulled in (`shy`), or leaning out of its way (`give`). See kit.growing
  const answers = (m) => (m.shy ? [{ id: 'still', name: 'As it stands' }, { id: 'near', name: 'Pulled in, the fish going by', near: 1 }] : m.give ? [{ id: 'still', name: 'As it stands' }, { id: 'near', name: 'Leaning, the fish going by', near: 1 }] : undefined);
  const thing = (group) => (id, name, geo, bands, length, about, tones, show, material = {}) => register({ id, group, name, bands, length, about, role: material.shy ? 'Pulls in when the fish comes by, and opens again when it has gone.' : material.give ? 'Leans out of the way of the fish, and comes back.' : group === 'On the bed' ? 'Lies on the bed. Nothing to the fish but something to swim over.' : 'Grows where it grows. The fish swims through or round it.', palette: pal(tones), build: () => geometries()[geo], material, show, ...(answers(material) ? { states: answers(material) } : {}) });
  const grows = thing('Things that grow'), lies = thing('On the bed');
  grows('kelp', 'Kelp', 'kelp', [0, 1, 2], 5, 'Four broad blades, each folded along its midrib so the two halves take the light differently, the edges ruffled; round the foot, young blades on their floats.', ['#4ba57c', '#5fb88a', '#7bb262', '#3f9a8a', '#6cc09a'], { scale: [1.7, 5, 1.7], n: 5, spread: 1.7 }, { sway: 1, give: 0.25 });
  grows('giantkelp', 'Giant kelp', 'giantKelp', [0], 11, 'Golden brown, as the real giant kelp is, where the old field\'s kelp is green. One long stem with a blade on a gold float every little way up it, by turns to either side, and a spray of long fronds at the top. It grows only in the kelp forest of the first band, about twice as tall as the kelp of the old field, tall enough to hide the fish from the side and low enough for the camera to look down into its lanes.', ['#8f7d34', '#9a8a3e', '#7f7a35', '#a08a40', '#86803a'], { scale: [2.8, 8, 2.8], n: 3, spread: 2.2 }, { sway: 1, give: 0.25, glow: 0.4 });
  grows('coralhead', 'Coral head', 'coralHead', [0], 3, 'A mound of ridged lobes with thick round pillars standing up out of it, as pillar coral grows, domed and paler at the tips, a few forked, and a plate grown out from one side. They stand two to four metres tall round the middle of the reef head; the fish goes round.', ['#e9a86f', '#e38f8a', '#cf93a8', '#e2c46a', '#a9bf86'], { scale: [1.5, 3, 1.5], n: 1 }, { double: false });
  grows('searod', 'Sea rod', 'seaRod', [0], 2.8, 'A soft coral of a few tall thin stems that fork once, the polyps paler toward the tips. They stand among the coral heads of the reef head.', ['#b66fb0', '#8f5aa8', '#d0875f', '#c99a6a'], { scale: [1.8, 2.8, 1.8], n: 3, spread: 1.2 }, { sway: 0.6, give: 0.2 });
  grows('seagrass', 'Seagrass', 'tuft', [0, 1], 0.7, 'A tuft of narrow blades. It grows on the green patches of the two bands that have light.', ['#6fbf86', '#86c98f', '#5aa884', '#9bd28e'], { scale: [1.4, 0.7, 1.4], n: 9, spread: 1.3 }, { sway: 1.3, give: 0.35 });
  grows('staghorn', 'Staghorn coral', 'stag', [0, 1, 2, 3, 4], 1.3, 'Each branch forks, and the growing tips are pale. It also takes root on the stonework where there is light.', ['#f28d7d', '#f6b95f', '#c98fe3', '#f9d9c9', '#ea6079', '#ff9fb0'], { scale: 1.3, n: 3, spread: 1.4 }, { double: false });
  grows('tablecoral', 'Table coral', 'table', [0, 1, 2, 3, 4], 2.4, 'Tiers of plates on a stalk, with a scalloped, paler rim and dark underneath.', ['#f28d7d', '#f6b95f', '#c98fe3', '#f9d9c9', '#ea6079', '#ff9fb0'], { scale: 1.3, n: 1 }, { double: false });
  grows('braincoral', 'Brain coral', 'brain', [0, 1], 1.8, 'A dome, its ridges and valleys in two tones. The big ones are solid: the fish goes round.', ['#f6b95f', '#d9a86a', '#9fc59a', '#f28d7d', '#e8c9a0'], { scale: 0.9, n: 1 }, { double: false });
  grows('seafan', 'Sea fan', 'seaFan', [0, 1, 2], 1.5, 'One flat spray of branches, standing across the current.', ['#b47be0', '#f08a4b', '#e2566b', '#f6d040', '#ff9fb0'], { scale: 1.5, n: 3, spread: 1.3 }, { sway: 0.5, give: 0.15 });
  grows('sponge', 'Tube sponge', 'sponge', [0, 1, 2], 1.1, 'Open chimneys, wider at the lip, dark inside.', ['#f6d040', '#c98fe3', '#f08a4b', '#7fd6c8'], { scale: 1.1, n: 3, spread: 1.2 }, { double: false });
  grows('anemone', 'Anemone', 'anemone', [0, 1, 2], 0.6, 'A short column and a crown of tentacles with pale ends, moving with the water. It shuts when the fish comes by.', ['#f4a4b9', '#9fe0b0', '#fff1d0', '#c98fe3', '#ff9f7a'], { scale: 0.95, n: 5, spread: 1 }, { sway: 0.9, shy: 1 });
  grows('sealily', 'Sea lily', 'lily', [1, 2, 3, 4], 1.3, 'A jointed stalk and a cup of arms that curl in. An animal, for all it looks like a flower: the arms close when the fish comes by.', ['#f6d040', '#f6b95f', '#fff1d0', '#f4a4b9'], { scale: 1.3, n: 3, spread: 1.1 }, { sway: 0.5, shy: 1 });
  grows('glasssponge', 'Glass sponge', 'glass', [2, 3, 4], 1, 'A pale vase of lattice, from the dark bands.', ['#e4f1ff', '#cfe3f2', '#f2faf7'], { scale: 1, n: 3, spread: 1 }, { double: false });
  grows('tubeworms', 'Tube worms', 'worms', [3, 4], 1.1, 'White tubes with red plumes, in a clump by the rocks of the deepest bands. They are coloured in themselves: the tint only warms or cools them. The plumes are gone down the tubes before the fish can touch them.', ['#ffffff'], { scale: 1.1, n: 3, spread: 0.9 }, { double: false, shy: 1 });
  grows('lantern', 'Lantern flower', 'lantern', [1, 2, 3, 4], 1.2, 'The stalk bows over and the light hangs from it in its sepals. Below the reach of the sun these are most of what there is to see by.', ['#7ff3ff', '#b79bff', '#9dffb4', '#ff9de0'], { scale: [1.25, 1.2, 1.25], n: 5, spread: 1 }, { sway: 0.3, glow: 1.15, give: 0.2 });
  grows('seapen', 'Sea pen', 'pen', [1, 2, 3, 4], 1.4, 'A quill that makes its own light along its vanes. Come near and it folds and goes down into the bed.', ['#7ff3ff', '#b79bff', '#9dffb4', '#ff9de0'], { scale: [1.5, 1.4, 1.5], n: 3, spread: 0.9 }, { sway: 0.3, glow: 1.15, shy: 1 });
  // the octopus's gardens' own (octo3, 29 Nov): they grow only in and round his garden on each band (garden.js `PLANTS`)
  grows('eelgrass', 'Eelgrass', 'eelgrass', [0, 1], 1, 'Long flat green ribbons from one root, bowed over by the water: a meadow plant of the bright shallows. It grows thick round the octopus\'s garden in the two bands that have light, and he keeps a neat tuft of it by his wall.', ['#5fae6f', '#73bd7a', '#4f9f74', '#86c27c'], { scale: [1.4, 1, 1.4], n: 7, spread: 1.2 }, { sway: 1.4, give: 0.35 });
  grows('leathercoral', 'Leather coral', 'leathercoral', [0, 1, 2], 0.5, 'A toadstool of soft coral: a thick smooth stalk and a wide cap folded at its rim, its top furred with pale polyps. The octopus keeps them in tidy clumps at the ends of his line of dishes.', ['#d9c48f', '#c7b98a', '#b9c48a', '#d8b4c6', '#e2cfa0'], { scale: 1.2, n: 3, spread: 1 }, { double: false });
  grows('featherstar', 'Feather star', 'featherstar', [1, 2, 3], 0.6, 'Ten feathered arms curling up from a small cup on a tuft of clawed legs: an animal, a crinoid, kin to the sea lily but free to walk off. It rolls its arms in when the fish comes by. It grows round the octopus\'s garden in the middle bands.', ['#f6c84a', '#f08a4b', '#e2566b', '#f4efe0', '#b47be0'], { scale: 1.2, n: 3, spread: 1 }, { sway: 0.4, shy: 1 });
  grows('bamboocoral', 'Bamboo coral', 'bamboocoral', [3, 4], 0.9, 'A coral of the deep: white stems jointed by dark nodes, branching up in one fan. Its nodes make their own blue light (the real ones light up when touched). It grows round the octopus\'s garden in the two darkest bands.', ['#f4f6ff', '#ffe9f2', '#f2f0dc', '#e6f2ff'], { scale: 1.4, n: 3, spread: 1.1 }, { double: false, glow: 1.0 });
  grows('harpsponge', 'Harp sponge', 'harpsponge', [4], 0.6, 'A sponge of the deep: four arms lying out from its middle, a row of upright vanes on each like the strings of a harp, each tipped with a round ball. The real one catches small crustaceans on its vanes; the light on the balls is ours. It grows round the octopus\'s garden in Ryūgū.', ['#f6f1ff', '#ffe6ef', '#e9f7ff'], { scale: 1.3, n: 3, spread: 1.1 }, { double: false, glow: 0.55 });
  lies('starfish', 'Starfish', 'star', [0, 1, 2], 0.6, 'Five arms, paler at the tips, lying to the slope of the bed.', ['#f08a4b', '#e2566b', '#f6b95f', '#b47be0', '#f4a4b9'], { scale: 0.3, n: 5, spread: 0.7, flat: true }, { double: false });
  lies('brittlestar', 'Brittle star', 'brittle', [2, 3, 4], 0.9, 'The starfish of the dark bands: a small disc and long thin arms.', ['#e9dfc0', '#d7b9a0', '#f4a4b9', '#cfe3f2'], { scale: 0.45, n: 5, spread: 0.9, flat: true }, { double: false });
  lies('urchin', 'Urchin', 'urchin', [0, 1, 2, 3], 0.5, 'A small one on the bed, by the rocks. It is the spined drifter’s harmless cousin.', ['#3b2a4d', '#2b2038', '#5a2f4f', '#7a2f45'], { scale: 0.36, n: 5, spread: 0.8 });
  lies('clam', 'Clam', 'clam', [0, 1, 2, 3, 4], 0.5, 'Two ribbed valves, standing open, that shut as the fish goes over.', ['#f3ead2', '#f9cdd6', '#d9c7a8', '#e7d3e8'], { scale: 0.26, n: 5, spread: 0.7 }, { shy: 1 });
  lies('pebble', 'Pebbles', 'pebble', [0, 1, 2, 3, 4], 0.3, 'Pebbles and broken shell, in drifts.', ['#9aa39a', '#b7b8a6', '#8b9299', '#dcd9c6', '#7d8790', '#c9b9a0'], { scale: 0.14, n: 12, spread: 0.6, flat: true }, { double: false });
  lies('rock', 'Rock', 'rock', [0, 1, 2, 3, 4], 2.4, 'Darker toward the foot, where silt gathers. The big ones stand in reefs, and the corals keep to them.', ['#8f95a8', '#7f889c', '#a29dac', '#8c9aa3', '#969fb0'], { scale: [1.3, 0.95, 1.2], n: 1 }, { double: false });
  const built = (id, name, geo, length, about, tintWith = 'stone', show = { scale: 1, n: 1 }) => register({ id, group: 'Stonework', name, length, about, tintWith, role: `Has no colour of its own: it takes its band’s ${tintWith === 'paint' ? 'paint' : tintWith === 'clay' ? 'clay, warmed by its band’s paint' : 'stone'} (see Colours of the world).`, build: () => geometries()[geo], material: { stone: true, double: geo === 'shard' || geo === 'jarBroken' || geo === 'jar' }, show });
  built('shaft', 'Column drum', 'shaft', 1.2, 'One drum of a fluted column: eight flutes, the two faces of each a little apart in tone. A column is a stack of these, narrowing as it climbs.', 'stone', { scale: [1.05, 1.2, 1.05], n: 1 });
  built('stump', 'Broken top', 'stump', 1, 'Where a column snapped: the break climbs to one side and is hollowed where the core came away.');
  built('base', 'Column base', 'base', 1.4, 'The moulding a column stands on.');
  built('echinus', 'Capital cushion', 'echinus', 1.5, 'The cushion under a column’s top slab. The slab itself is a block in the district’s paint.');
  built('block', 'Block', 'block', 1, 'The squared stone everything else is built of: plinths, lintels, walls, kerbs, steps. Darker toward the foot.');
  built('flag', 'Paving flag', 'flag', 1, 'No two corners alike. Roads, the floors of houses, the rings round the wells.', 'stone', { scale: [1.1, 0.1, 1.1], n: 5, spread: 0.9 });
  built('rubble', 'Rubble', 'rubble', 0.6, 'A chunk of broken masonry, half sunk where it fell.', 'stone', { scale: 0.5, n: 4, spread: 0.6 });
  built('wreath', 'The people’s ring', 'wreath', 3.4, 'A body closed on itself, segment by segment. The nursery’s hoops are this ring.', 'paint', { scale: 1.55, n: 1, lift: 1.9 });
  built('hoop', 'A young one’s hoop', 'hoop', 1.4, 'The stone hoops the young swam through, beside the houses and along the way to the first well.', 'paint');
  built('coil', 'The carved coil', 'coil', 1.4, 'A body that has almost closed on itself, with a crest where the head is. It sits at the middle of every hero’s ring.', 'paint', { scale: 1.2, n: 1, lift: 0.2 });
  built('coin', 'A tail, as coin', 'coin', 0.4, 'A tail segment: what the Long Ones paid with. Stacked on the market tables, heaped at the wells.', 'paint', { scale: 1, n: 6, spread: 0.3, lift: 0.1 });
  register({ id: 'chime', group: 'Stonework', name: 'Chime', length: 2, tintWith: 'bronze', about: 'A flat bar of bronze on a cord. They hang in a row, the longest in the middle, under a lintel or on a line between two columns. The band near the foot is painted, and lit where there is nothing else to find it by.',
    role: 'Brushed, it swings aside and rings, on a note of whatever chord the band is playing at that moment. It stops nobody.', build: () => geometries().chime, material: { double: false, glow: 0.7 }, show: { scale: [1, 2, 1], n: 5, spread: 0.9, lift: 2.3 } });
  built('jar', 'Jar', 'jar', 1, 'A storage jar: foot, belly, shoulder, neck, lip, two handles, a painted band. At nearly three times the size, sealed, it is the jar a dash breaks open.', 'clay');
  built('jarbroken', 'Broken jar', 'jarBroken', 0.8, 'What is left standing when a jar is broken.', 'clay');
  built('shard', 'Sherd', 'shard', 0.4, 'A potsherd, a roof tile, a broken plate: something thin with a curve to it.', 'clay', { scale: 1, n: 6, spread: 0.5, flat: true });
}

// instanced decoration that re-seats itself on the nearest copy of the repeating world, and casts a shadow only from inside the sun's box
const SIGHT = { step: 2, light: 4 }; // it is seated again when the fish has gone this far, and the box is taken this much wider to cover that
// (review polish) the circle small things are drawn in, as parts of how far the camera sees: its middle `ahead` of the camera, its radius `wide`.
// It holds everything within the fog's far edge out to 75 degrees either side of where the camera looks, and behind it to 0.7 of that
const VIEW_REACH = { ahead: 0.3, wide: 1.0, step: 2, turn: 0.12 };
class Scatter {
  // reach: small things are only drawn within this many metres of the fish; beyond it they are too small to miss
  // size: how far across the world it is scattered in is
  constructor(geometry, material, items, { cast = true, receive = true, reach = 0, shade = material, size = BASE } = {}) {
    const n = items.length;
    this.items = items; this.reach = reach; this.shaded = n; this.size = size; this.geo0 = geometry; // (geo0: its own model; contact shadows may draw a darkened copy, contact.js)
    this.mesh = new THREE.InstancedMesh(geometry, material, Math.max(n, 1));
    this.mesh.count = n;
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = false; this.mesh.receiveShadow = receive;
    // What casts is a second mesh of the same pieces, holding only those in the sun's box and drawn only in the shadow pass. (One mesh with those put first would do,
    // but then two flags that overlap would change places as the box passed over them: which of two faces in one plane shows goes by the order they are drawn in.)
    // Its material is a blank that says only which side casts: in the picture it draws nothing, and the shadow pass takes no more from a material than that.
    this.shade = cast ? new THREE.InstancedMesh(geometry, shade, Math.max(n, 1)) : null;
    if (cast) { const sh = this.shade; sh.count = 0; sh.frustumCulled = false; sh.castShadow = true; sh.receiveShadow = false;
      sh.onBeforeShadow = () => { sh.count = this.shaded; }; sh.onAfterShadow = () => { sh.count = 0; }; }
    // each piece's matrix and tone, worked out once: seating it again is a copy and two sums
    const m = new THREE.Matrix4(), p = new THREE.Vector3(), c = new THREE.Color();
    this.base = new Float32Array(n * 16); this.tone = new Float32Array(n * 3); this.span = new Float32Array(n);
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const round = geometry.boundingSphere.center.length() + geometry.boundingSphere.radius;
    items.forEach((it, i) => {
      m.compose(p.set(it.x, it.y, it.z), it.q, it.s).toArray(this.base, i * 16); c.set(it.color || '#ffffff').toArray(this.tone, i * 3);
      this.span[i] = round * Math.max(Math.abs(it.s.x), Math.abs(it.s.y), Math.abs(it.s.z)); // how far from where it stands any of it can be
    });
    this.mesh.setColorAt(0, c.set('#ffffff'));
  }
  // take out the pieces `gone(it)` says (the dressing under the garden's walls or the Mason's den, laid after the band: world.clearDressing); how many
  drop(gone) { const { items, base, tone, span } = this; let k = 0, n = 0;
    for (let i = 0; i < items.length; i++) { if (gone(items[i])) { n++; const e = this.entryOf?.get(items[i]); if (e) e.st = 'gone'; continue; } if (k !== i) { items[k] = items[i]; base.copyWithin(k * 16, i * 16, i * 16 + 16); tone.copyWithin(k * 3, i * 3, i * 3 + 3); span[k] = span[i]; } k++; }
    items.length = k; if (this.shade) this.shaded = Math.min(this.shaded, k); this.mesh.count = Math.min(this.mesh.count, k); return n; }
  // fx, fy, fz: the fish, which the world wraps round, and which the sun's box is centred on.
  // light: the two axes across the sun's rays and half the width of its box; null, and everything that can cast does; false, and nothing does (there is no sun to cast by)
  // view (review polish): where the camera is, which way it looks across the bed (a unit fx, fz) and how far the fog lets it see. Given, small things
  // are drawn by what the camera can show, not by how far they are from the fish: every one in a circle laid out ahead of the camera, wide enough to
  // hold all it can see out to where the fog is whole, so nothing is ever seen to come or go (`VIEW_REACH`). Not given, as before (the tools).
  wrap(fx, fy, fz, light, view) {
    const { items, base, tone, span, mesh } = this, n = items.length, im = mesh.instanceMatrix.array, ic = mesh.instanceColor.array, sm = this.shade ? this.shade.instanceMatrix.array : null;
    let r2 = this.reach ? this.reach * this.reach : Infinity; const T = this.size;
    let cx = fx, cz = fz; if (view && this.reach) { cx = view.x + view.fx * view.far * VIEW_REACH.ahead; cz = view.z + view.fz * view.far * VIEW_REACH.ahead; r2 = (view.far * VIEW_REACH.wide + 2 * VIEW_REACH.step) ** 2; } // (and the slack it is seated again by: the camera moves, and sees farther, up to `step` before it is)
    let a = 0, b = 0;
    for (let i = 0; i < n; i++) {
      const it = items[i], x = it.x + T * Math.round((fx - it.x) / T), z = it.z + T * Math.round((fz - it.z) / T), dx = x - fx, dz = z - fz, s = i * 16;
      if (sm && light !== false) { // in the sun's box, or all of them where there is no box to go by
        const dy = it.y - fy, h = light ? light.half + span[i] : 0;
        if (!light || (Math.abs(dx * light.ax + dy * light.ay + dz * light.az) <= h && Math.abs(dx * light.bx + dy * light.by + dz * light.bz) <= h)) { const o = a++ * 16; for (let k = 0; k < 16; k++) sm[o + k] = base[s + k]; sm[o + 12] = x; sm[o + 14] = z; }
      }
      if ((x - cx) ** 2 + (z - cz) ** 2 > r2) continue;
      const o = b * 16; for (let k = 0; k < 16; k++) im[o + k] = base[s + k]; im[o + 12] = x; im[o + 14] = z; // what is drawn keeps the order it was made in
      ic[b * 3] = tone[i * 3]; ic[b * 3 + 1] = tone[i * 3 + 1]; ic[b * 3 + 2] = tone[i * 3 + 2]; b++;
    }
    mesh.count = b; mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor.needsUpdate = true;
    if (sm) { this.shaded = a; this.shade.instanceMatrix.needsUpdate = true; }
  }
}

// How far round from the line to the rift the nursery's way runs, in radians (see the nursery in createWorld). Measured, not judged by eye:
// from 1.5 on, every piece of it keeps 75 m or more from the Keeper's ground (less and the pens come nearer, the other way lies the kelp forest);
// of 1.45 to 1.7, tried in ten worlds each, 1.6 had the most swarms in sight of the jar.
export const NURSE_TURN = 1.6;
// How high over the bed a dive begins (main.js puts the fish there; the nursery's first hoop is hung where a fish that only steers arrives from it)
export const START_LIFT = 3.3;
// The nursery's numbers (onboard2, 4 Dec; George: 'first circle of the nursery isn't (at least for some spawns) within your reach if you are just
// steering', 'a pot overlapping with the fish swarm', and the growth task told upfront, two small swarms buying the bigger one).
//   hoops   along the way, side, and the lift over the bed the rise and dive hoops start from. The first is hung where a fish that only steers
//           arrives (`arrive`: the start's height, pushed up where the bed under the way comes within `clear` of it, as rig.js does); the second
//           at least `need` higher than where a fish that only steers would come to it (so the rise is needed, on purpose), the third at least
//           `need` lower than the second (so the dive is)
//   small   fish in each of the nursery's two small swarms: 12, so two buy exactly the four segments (5 + 6 + 6 + 7 = 24, LENGTH in main.js) that
//           a 10-segment fish needs to go round the middling swarm (14 segments; 13 is 0.22 m short). Three swarms of 8 did the same before
//   room    the water a lesson's swarm is looped in, kept clear of anything solid or breakable: its pen, and `room` more round it (a 10-segment fish
//           coiled round a swarm reaches about 1 m out from the ball; the rest is room to steer)
export const NURSERY = { hoops: { at: [8, 14, 20], side: [0, 1.8, -1.8], lift: [1.9, 3.9, 2.3], R: 1.7, clear: 1.5, need: 2.6 }, small: 12, room: 2.4 };
// ZONES (worldgen, 5 Dec). A band is laid zone by zone, in this order, each seeing only the ground claimed by the zones before it:
//   bones (the rift or the palace, the bed's rolls) · the era's set pieces, a zone each (1st band: start-ring, great-ring, far-ring, kelp-field, houses,
//   fallen; 2nd: arcade, measuring-posts, paying-floor, stalls, hero-ring; 3rd: plinths, lamp-temple, well-heap, glow-rows, broken-ring; 4th: sawn-rings,
//   stall-halls, gate-wall, hoop-stacks, stump-rings, well-heap; 5th: hall-floor, coin-heaps, stump-rings) · nursery (a generated first dive) · ruin-1,
//   ruin-2, ruin-3 (by the slot in FLOORS.ruins, built or not) · rift-works or palace-gate · capstan, windows, vent · fragments · station · mural ·
//   swarm-1 … swarm-n (one a swarm, in FLOORS.schools order) ·
//   bloom · quiet · landmark (a rule: no number) · late-nursery · swarm-fish · rocks · kelp · coral · glow · bed-dressing · specks · jars · answers ·
//   rift-cloud · hunters (what is drawn from the band's run once it is built: world.openSpot, ride.js's ownRun).
// Every zone draws from three runs (rand: where things stand; drand: dressing; xrand: what answers the fish). The runs are mulberry32, whose state
// moves on by one constant a draw, so a zone's PIN, how far into each run of the band it began when laid in one go, restarts it exactly. Laid with no
// `zones` option the runs go on from zone to zone as they always have (every world as it was); with `zones: { name: n }` every zone starts at its
// pin and those named start runs of their own (zoneSeedOf): only they change, and a later zone only where it must make way for their ground.
// world.zones lists each zone's pin ({ name, r, d, x, cap, site: claims before it, thing: the layout's things before it }; cap: the capitals carrying coral before it). The bloom, the quiet side and the late nursery have seeds of their
// own (seed * 977 + their salt), which `zones` replaces. The modules laid from the built band (garden, basin, barracuda, shells, discs, keepers,
// the Leeches and young biters, currents) have seeds of their own already and are not zones here.
// RECIPE (the job "hooks", 5 Dec): a zone's settings, its LEVERS. Each is one rule's number pulled out of the builder; its `def` is the number the
// builder always used, so a band with no setting is the band it always was, to the bit. A band's settings live in world/edits.js (`recipe`, beside its
// seed and hand edits: the one small file the game loads), are set by `tools/world_edit.mjs set <band> <zone> <lever> <value>`, and are read here as
// the band is laid. A band with a setting is laid zone by zone from its pins (as an edited band is), so the lever's zone is laid anew and every other
// zone keeps its runs of chance: only what must make way for it moves. To add a lever: one entry here, and the one line in its zone that reads it.
//   rocks.gap  the narrowest gap, in metres, a rock that stops the fish (or a reef boulder) may leave between itself and the stone already standing
//              (stonework, boulders, rocks laid before it). A rock that would leave a narrower gap is not laid; one touching (a pile) is. 0 (as
//              always): any gap. The tight passes the generator makes are mostly a rock beside a boulder (world 130: 39 of its 55 passes under 3 m
//              wide have a rock on one side); at 3, 19 are left
export const RECIPE = {
  rocks: { gap: { def: 0, min: 0, max: 6, unit: 'm', what: 'the narrowest gap a rock may leave to stone already standing (0: any gap; a rock touching another is a pile, and stays)' } },
};
const ZK = 0x6d2b79f5;
const mulberry = (a) => { let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// a run of chance as geo.js's rng(seed) gives it, that knows how many it has given (`n`) and can begin `n` numbers in
export function zoneStream(s, n = 0) { const s0 = s | 0; return { s: s0, n, next() { this.n++; return mulberry((s0 + Math.imul(this.n, ZK)) | 0); } }; }
// the seed of a zone asked for anew: from the band's seed, the band, the zone's name and the number asked for
export function zoneSeedOf(seed, floor, name, n) { let h = 2166136261; for (const c of `${seed}|${floor}|${name}|${n}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
// the pins of a band laid in one go (the same options, without `zones`): built and put away again
function legacyPins(opts) { const w = drain(buildBandSteps(new THREE.Scene(), { ...opts, zones: null, pins: null, bake: false, recipe: {} })), p = w.zones; w.dispose(); return p; } // (hooks: the pins are the band's as generated, with no recipe setting)
// A band's world. On the 2nd band the coiled ancestor's place is settled by ride.js (the currents laid round him must keep a ride and every rule): it
// builds the band, judges it, and only where his first spot fails builds it again with his next (`ancestor`: which of his ranked spots; -1 leaves him out).
export function createWorld(scene, opts = {}) { return settleAncestor(scene, opts, buildBand); }
// the same as a run of steps (steps.js), for main.js's new descent: drained at once it is createWorld (perf2)
export function createWorldSteps(scene, opts = {}) { return settleAncestorSteps(scene, opts, buildBandSteps); }
// The 2nd band's ancestor settled ahead, while the fish is still in the 1st (ride.js settleAhead): the job under way for that band, or null
export function aheadOf(opts) { return settleAhead(opts, buildBandSteps); }
function buildBand(scene, opts) { return drain(buildBandSteps(scene, opts)); }
// (the band's builder is a run of steps, so that ride.js can build the 2nd band a few milliseconds at a time while the fish is still in the 1st:
// steps.js. Each `yield` below only ends a slice there; run through at once (`drain`) it is the builder it always was)
const KEPT_PLANS = new WeakMap(); // (load1) a band record (world/edits.js, layout.js editsRecord) -> its bed's plans, by nursery and style: planned once a page
function* buildBandSteps(scene, opts = {}) { const { seed = 1, floor = 0, calm = false, nursery = false, nest = null, landmarks = true, ancestor = 0, bake = true, layout: band = null } = opts; // (load1) a band with hand edits (world/edits.js) is laid zone by zone from its pins, so an edit moves what the ground forces and no more: its record carries them
  // (hooks) the band's recipe: its zones' settings (RECIPE above), from its record (world/edits.js) or asked for (`recipe`); `{}` none
  const recipe = opts.recipe ?? band?.recipe ?? null, leverOn = !!recipe && Object.entries(recipe).some(([z, o]) => Object.entries(o || {}).some(([k, v]) => RECIPE[z]?.[k] && v !== RECIPE[z][k].def));
  const lever = (z, k) => { const v = recipe?.[z]?.[k]; return v === undefined || v === null ? RECIPE[z][k].def : v; };
  const zoneSeeds = opts.zones ?? (band?.pins || leverOn ? {} : null), zonePins = opts.pins ?? (band?.pins ? band.pins.map(([name, r, d, x, cap]) => ({ name, r, d, x, cap })) : null); // (zones: a zone's own seed in place of its pin, `{ 'ruin-2': 7 }`: see ZONES above; pins: the legacy pins, if the caller has them) // (layout: the band's record in the frozen file, world/frozen.js, in the band's own metres: layout.js) // (bake: false, the contact shadows are not worked out even with the switch on: ride.js's judging runs, never drawn) // (landmarks: false lays the band without its landmark, for the tools that measure what it costs)
  const F = FLOORS[floor], G = geometries();
  const last = floor === FLOORS.length - 1;
  // How far across this world is, and what follows from it: how many cells of bed come round, the start at its middle, the shortest way round.
  // They are this world's own (world.size, world.spawn, world.wrap); the hunters, keepers and shells read them from the world they are given.
  const T = F.size || BASE, NCELL = T / CELL, K = (Math.PI * 2) / T, hash2 = hasher(NCELL);
  if (T % (CELL * 2)) throw new Error(`a band ${T} m across cannot be laid: its size has to be a multiple of ${CELL * 2}`);
  const SPAWN = new THREE.Vector3(T / 2, 0, T / 2);
  const wrapD = (d) => d - T * Math.round(d / T); // shortest way round the repeating world
  const area = (T * T) / (BASE * BASE), dense = (n) => Math.round(n * area); // what is scattered by chance is counted for a BASE square: a wider band has more of it, as thickly
  const wave = (n) => Math.round((n * T) / BASE) || Math.sign(n); // and the bed's rolls are counted the same way, so that a wider band has more of them and not longer ones
  const HOME = Math.min(F.home || T, T); // how far across the home water is: the square round the start in which swarms and hunters live (the whole band, unless it says less)
  // the two runs of chance are read through `randNow` and `drandNow`, so that a place with a run of its own (the quiet side, below) can lend it to the
  // builders the rest of the band uses (a column, a table, a lintel) and give the band's own back untouched
  // (the band's own run is counted, so that ride.js can judge the band with a copy of it where it has got to: `ownRun`, below)
  // (worldgen, 5 Dec) the three runs are counted streams (zoneStream), so that each zone can start its own where the band's legacy run had got to (its pin)
  const RUNS = { r: seed * 977 + floor * 7919 + 13, d: seed * 977 + floor * 7919 + 4099, x: seed * 977 + floor * 7919 + 9001 };
  let RS = zoneStream(RUNS.r), DS = zoneStream(RUNS.d), XS = zoneStream(RUNS.x);
  let randNow = () => RS.next();
  const rand = () => randNow();
  const rr = (a, b) => a + (b - a) * rand();
  const pick = (list) => list[Math.floor(rand() * list.length)];
  let drandNow = () => DS.next();
  const drand = () => drandNow(), dr = (a, b) => a + (b - a) * drand(), dpick = (list) => list[Math.floor(drand() * list.length)]; // dressing only: never decides where anything that matters stands
  const xrand = () => XS.next(), xr = (a, b) => a + (b - a) * xrand(); // for what answers the fish (chimes, pilot fish): a run of its own, so that nothing else moves to make room
  // The band's zones (ZONES above), in the order they are laid. With no `zones` asked for, nothing is switched: the three runs go on from zone to zone as
  // they always did, and each zone's start is written down (its pin: how far into each run it begins, and how much ground was claimed before it).
  // With `zones`, every zone starts its runs at its pin (taken from a build of the band without them, `pins`), and a zone named there from a seed of its own:
  // so a zone asked for anew changes only itself, and what after it must make way for the ground it claims.
  const zoneLog = [], pinOf = !zoneSeeds ? null : new Map((zonePins || legacyPins(opts)).map((p) => [p.name, p]));
  const zone = (name) => { const at = { name, r: RS.n, d: DS.n, x: XS.n, site: sites ? sites.length : 0, thing: layoutNow ? layoutNow.things.length : 0, cap: capK };
    if (pinOf) { const p = pinOf.get(name); if (!p) throw new Error(`no pin for zone ${name} of band ${floor + 1}`); Object.assign(at, { r: p.r, d: p.d, x: p.x, cap: p.cap, own: zoneSeeds[name] !== undefined }); capK = p.cap; // (capK: which capitals carry coral goes by the order they were made in, counted across the band: pinned too)
      if (at.own) { const z0 = zoneSeedOf(seed, floor, name, zoneSeeds[name]); RS = zoneStream(z0 + 13); DS = zoneStream(z0 + 4099); XS = zoneStream(z0 + 9001); }
      else { RS = zoneStream(RUNS.r, p.r); DS = zoneStream(RUNS.d, p.d); XS = zoneStream(RUNS.x, p.x); } }
    zoneLog.push(at); };
  // the seed a zone with runs of its own (the bloom, the quiet side, the nursery laid late) is laid from: the band's, or one of its own if asked for
  const ownSeed = (name) => (zoneSeeds && zoneSeeds[name] !== undefined ? zoneSeedOf(seed, floor, name, zoneSeeds[name]) % 2000003 : seed);
  let layoutNow = null, sites = null, capK = 0; // (layoutNow: the band's layout once it is made, so a zone knows which of its things are its own; claimed ground, made below: a zone's pin also says how much was claimed before it)
  zone('bones');
  const time = { value: 0 }, seaLight = { value: F.seaLight };
  const wake = { value: Array.from({ length: WAKE }, () => new THREE.Vector4()), bound: { value: new THREE.Vector3() } }; // where the fish's body is, and for a moment where its tail was: what grows leans from it or pulls in (kit.growing)
  const colliders = []; // { x, y, z, r } spheres and { x, z, r, top } upright cylinders
  const scatters = [], owned = [], materials = [];
  const add = (o) => { scene.add(o); owned.push(o); return o; };
  const mat = (m) => { materials.push(m); return m; };
  const blanks = new Map(), blank = (m) => { if (m.map || m.alphaMap || m.alphaTest || m.wireframe) return m; const key = `${m.side}:${m.shadowSide}`;
    if (!blanks.has(key)) blanks.set(key, mat(new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, depthTest: false, side: m.side, shadowSide: m.shadowSide }))); return blanks.get(key); };
  // what grows and lies about by chance is kept off a place that wants open water (the bloom, below): taken out where it stands, so that nothing else moves
  // (and off the quiet side's places, which also hand in what they grow themselves: `extras`, added to the band's own pieces of the same kind after that)
  let keepOff = null, wild = null;
  const keeps = [], extras = new Map(), more = (geo, list) => { if (!extras.has(geo)) extras.set(geo, []); extras.get(geo).push(...list); };
  const scatter = (geo, material, items, opts) => { if (keepOff && (wild ||= new Set(['rock', 'kelp', 'finger', 'table', 'lantern', 'pen', 'tuft', 'pebble', 'star', 'brittle', 'urchin', 'clam', 'brain', 'seaFan', 'sponge', 'anemone', 'lily', 'glass', 'worms'].map((k) => G[k]))).has(geo)) for (let i = items.length; i--;) if (!keepOff(items[i].x, items[i].z)) items.splice(i, 1);
    if (extras.has(geo)) { items.push(...extras.get(geo)); extras.delete(geo); }
    const dress = DRESS.kinds.includes(nameOf(geo)), orig = dress && DRESS.on ? items.map((it) => ({ it, gx: it.x, gz: it.z, st: 'kept' })) : null; if (orig) keepOffStone(geo, items, new Map(orig.map((e) => [e.it, e]))); // (the job "solid": nothing grows or lies inside a solid's footprint)
    const s = new Scatter(geo, material, items, { ...opts, shade: blank(material), size: T }); scatters.push(s); add(s.mesh); if (s.shade) add(s.shade); if (dress) { s.dress = true; s.mesh.userData.dress = true; if (s.shade) s.shade.userData.dress = true; } if (orig) { s.orig = orig; s.entryOf = new Map(orig.map((e) => [e.it, e])); } return s; };
  // ---- the dressing's footprint rule (the job "solid", 5 Dec; the owner's report of 1 Dec: 'sprigs and twigs through a boulder's top'). A piece of
  // dressing (DRESS.kinds) whose foot lies inside the footprint of something solid is not laid: taken out where it stands, after every number for it
  // has been drawn, so nothing else moves (the bloom's `keepOff` way). Each solid by its own footprint, as the fish's collision has it (solidfit.js
  // footIn): a rock by its drawn hull, a column or a block by its circle up to its top, a fallen column or a lintel by its ball's section at the foot's
  // height, the landmark by its own shapes. Not a solid here: a brain coral dome's ball (dressing itself). What is allowed on purpose: DRESS.allowed.
  // A dome left out keeps its ball in world.solids for what was decided as the band was laid (jars, shells, the Mason's refuges see the band as before)
  // and it stops nothing at play (`gone`). What was left out is kept in `dropped` ([x, z, name]): the garden counts it as it counted it before (garden.js).
  const onStone = (it) => { stoneSet.add(it); return it; }, stoneSet = new WeakSet(), dressOwn = new WeakMap(), rockOwn = new WeakSet(), droppedDress = [], dressMoved = [], dressGrown = []; // (and each dressing scatter's `orig`: its pieces as they were laid before the rule, kept, moved or gone, with where each stood: see levelCore) // (dressGrown: what took root on stone and was kept, DRESS.allowed.grown: for the checks)
  const nameOf = (geo) => Object.keys(G).find((k) => G[k] === geo);
  let footGrid = null, footN = -1;
  const footSolids = () => { if (footGrid && footN === colliders.length) return footGrid; footN = colliders.length; const C = 6, N = Math.max(1, Math.round(T / C)), cells = Array.from({ length: N * N }, () => []);
    for (const c of colliders) { if (c.off || dressOwnList.has(c)) continue; const R = (c.hull ? c.hull.R : c.r) + 0.05, i0 = Math.floor((c.x - R) / C), i1 = Math.floor((c.x + R) / C), j0 = Math.floor((c.z - R) / C), j1 = Math.floor((c.z + R) / C);
      for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) cells[(((i % N) + N) % N) * N + (((j % N) + N) % N)].push(c); }
    return (footGrid = { C, N, cells }); };
  const dressOwnList = new Set(); // (the domes' balls, filled as they are made)
  // the solid a foot at (x, fy, z) stands in: a collider, `true` for the landmark's own shapes, or null
  const inSolid = (x0, fy, z0, rocksOnly = false) => { const { C, N, cells } = footSolids(), x = ((x0 % T) + T) % T, z = ((z0 % T) + T) % T;
    for (const c of cells[(Math.floor(x / C) % N) * N + (Math.floor(z / C) % N)]) if ((!rocksOnly || c.hull) && footIn(c, wrapD(x0 - c.x), fy, wrapD(z0 - c.z))) return c;
    if (rocksOnly) return null;
    if (landmark?.made?.shapes?.length) { const p = new THREE.Vector3(x0, fy, z0); for (const sh of landmark.made.shapes) { sh.push(p, 0.001, wrapD); if (p.x !== x0 || p.y !== fy || p.z !== z0) return true; } }
    return null; };
  // a piece near the edge of what it stands in is moved straight out from its middle to just past its footprint (DRESS.move at most; no number drawn),
  // where that is clear (of every solid, the rift, ground claimed, and anything the band keeps open); else it is left out
  function keepOffStone(geo, items, entryOf) { const name = nameOf(geo);
    for (let i = items.length; i--;) { const it = items[i]; if (rockOwn.has(it)) continue; const grown = stoneSet.has(it), fy = it.y + 0.02, c = inSolid(it.x, grown ? fy - 0.3 : fy, it.z, grown); if (!c) { if (grown) dressGrown.push([it.x, it.z, name]); continue; } // (what took root on stone is held only to the rocks, its foot being in its own stone by design; and not within 0.3 m over a rock either: nothing roots on a boulder)
      let to = null;
      if (c !== true && !grown && DRESS.move > 0 && !dressOwn.has(it)) { // (a brain coral dome is never moved: its ball, which stays for what was laid, would not be under it)
        let ux = wrapD(it.x - c.x), uz = wrapD(it.z - c.z); const d = Math.hypot(ux, uz); if (d > 1e-3) { ux /= d; uz /= d;
        const lift = it.y - drawnPeek(it.x, it.z), footAt = (x, z) => drawnPeek(x, z) + lift + 0.02; // (its foot where it would go: as far over the bed as it was)
        for (let t = 0.05; t <= DRESS.move + 1e-9; t += 0.05) { const k = d + t, kx = c.x + ux * k, kz = c.z + uz * k; if (footIn(c, ux * k, footAt(kx, kz), uz * k)) continue;
          const nx = c.x + ux * (k + DRESS.clear), nz = c.z + uz * (k + DRESS.clear), ny = footAt(nx, nz);
          if (!inSolid(nx, ny, nz) && !inSolid(nx, ny - 0.15, nz) && !footIn(c, wrapD(nx - c.x), ny - 0.15, wrapD(nz - c.z)) && // (0.15 m to spare: the bed may yet be levelled round a place, world.level, and lift a rock a little)
            riftClear(nx, nz, 0.6) && (!keepOff || keepOff(nx, nz)) && (!clearOfSites(it.x, it.z) || clearOfSites(nx, nz))) to = [nx, nz, ny - 0.02]; break; } } }
      if (to) { it.x = to[0]; it.z = to[1]; it.y = to[2]; dressMoved.push([it.x, it.z, name]); entryOf.get(it).st = 'moved'; continue; }
      entryOf.get(it).st = 'gone'; items.splice(i, 1); droppedDress.push([it.x, it.z, name]); const own = dressOwn.get(it); if (own) own.gone = true; } }
  const qY = (yaw, rx = 0, rz = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, yaw, rz, 'YXZ'));
  const S = (x, y = x, z = x) => new THREE.Vector3(x, y, z);
  const farFrom = (x, z, cx, cz, r) => Math.hypot(wrapD(x - cx), wrapD(z - cz)) > r;
  const homeSpot = () => { const x = SPAWN.x - HOME / 2 + rand() * HOME, z = SPAWN.z - HOME / 2 + rand() * HOME; return [x, z]; }; // somewhere in the home water, by chance
  const polar = (a, d) => [SPAWN.x + Math.sin(a) * d, SPAWN.z + Math.cos(a) * d];

  // ------------------------------------------------------------ where this band leads: a rift down, or the palace
  const goalAngle = floor === 0 ? 3.9 : rr(0, Math.PI * 2);
  const goalD = rr(50, 62);
  const [gx, gz] = polar(goalAngle, last ? goalD : F.way || goalD + 8); // a rift lies further out than the palace does, so that what is built on the way to it stands on the shelf; a band that says how far (`way`) has it there
  const goal = { x: gx, z: gz, y: 0, kind: last ? 'palace' : 'rift' };
  // Ryūgū is one ring hall whose wall is the Sum (boss.js). The gate stands just outside the wall's only gap.
  // phi is the bearing of that gap from the hall's centre; gapHalf is half its width along the ring, in metres.
  const hall = last ? { x: gx + Math.sin(goalAngle) * 24.6, z: gz + Math.cos(goalAngle) * 24.6, R: 22, phi: goalAngle + Math.PI, gapHalf: 5.4, y: undefined } : null;

  // ------------------------------------------------------------ the lie of the seabed
  const ph = Array.from({ length: 8 }, () => rr(0, Math.PI * 2));
  // Its rolls are whole numbers of waves across the world, so that they meet at the seam. The numbers are those of a BASE square; a wider band has
  // more waves in proportion (`wave`), each as near the same length as a whole number allows. (The longest roll is one wave across whatever the size.)
  const [[b1x, b1z], [b2x, b2z], [b3x, b3z], [b4x, b4z]] = [[1, 1], [2, 1], [3, -2], [5, 4]].map(([a, b]) => [wave(a), wave(b)]);
  const bed0 = (x, z) => 1.5 * Math.sin(K * (b1x * x) + ph[0]) * Math.cos(K * (b1z * z) + ph[1])
    + 0.9 * Math.sin(K * (b2x * x + b2z * z) + ph[2])
    + 0.55 * Math.cos(K * (b3x * x + b3z * z) + ph[3])
    + 0.3 * Math.sin(K * (b4x * x + b4z * z) + ph[4]); // before anything is cut into it
  const bed = bed0, shaped = BED.on; // (bed.js shapes it once the stonework stands: see shapeBed)
  // The rift. The shelf this band stands on has cracked across the way, and the crack is the way down: long and ragged,
  // closing to nothing at both ends, stepping down to a ledge and then dropping sheer into the dark of the next band.
  // Its middle is the goal. n points along the way from the start to the goal, t runs along the crack; a point is
  // u metres along the crack from its middle and a metres across it. The shelf levels out toward its edge, at rift.y.
  const rift = last ? null : { x: gx, z: gz, y: bed(gx, gz), nx: Math.sin(goalAngle), nz: Math.cos(goalAngle), tx: Math.cos(goalAngle), tz: -Math.sin(goalAngle),
    half: 38, wide: 12.5, lip: 1.6, ledge: 4.6, wall: 7.4, step: 2.4, deep: 14 }; // half its length, half its width at the middle; across it from the edge in: the lip, the ledge, the wall; how far the ledge and the bottom lie below the shelf
  const smooth = (k) => k * k * (3 - 2 * k);
  const riftMid0 = 2.6 * Math.sin(ph[5]) + 1.2 * Math.sin(ph[6]);
  const riftMid = (u) => 2.6 * Math.sin(u * 0.11 + ph[5]) + 1.2 * Math.sin(u * 0.29 + ph[6]) - riftMid0; // how far the crack wanders off its line
  const riftW = (u) => { const k = 1 - (u / rift.half) ** 2; return k <= 0 ? 0 : rift.wide * Math.pow(k, 0.6) + k * (1 - Math.exp(-(u * u) / 60)) * (1.1 * Math.sin(u * 0.31 + ph[7]) + 0.7 * Math.sin(u * 0.83 + ph[1])); }; // half its width, edge to edge
  // how far inside the rift's edge a point is, in metres; less than nothing outside it
  function riftIn(x, z) {
    if (!rift) return -99;
    const dx = wrapD(x - rift.x), dz = wrapD(z - rift.z), a = dx * rift.nx + dz * rift.nz;
    if (Math.abs(a) > rift.wide + 16) return rift.wide - Math.abs(a); // far off: near enough, and cheap
    const u = dx * rift.tx + dz * rift.tz, over = Math.abs(u) - rift.half;
    if (over >= 0) return -Math.hypot(over, a); // past its ends
    return riftW(u) - Math.abs(a - riftMid(u));
  }
  const riftDrop = (q) => rift.step * smooth(clamp((q - RIM) / rift.lip, 0, 1)) + (rift.deep - rift.step) * smooth(clamp((q - rift.ledge) / (rift.wall - rift.ledge), 0, 1)); // the lip, RIM in from the line; then the ledge; then the wall
  const riftClear = (x, z, pad = 0) => !rift || riftIn(x, z) < -pad;
  let flat = null; // the sand flat (the quiet side): level out to R, eased back into the bed over `blend` metres. Set once it is laid; nothing stands there before
  let shape = null; // (bed.js, step B) the dunes, drifts and hollows: a table of heights at the bed's corners, added once the stonework stands. Null with the bed flat, and until then
  function heightOf(x, z, bd, ry) {
    let h = bd(x, z);
    if (flat) { const d = Math.hypot(wrapD(x - flat.x), wrapD(z - flat.z)); if (d < flat.R + flat.blend) h = lerp(h, flat.level, smooth(clamp((flat.R + flat.blend - d) / flat.blend, 0, 1))); }
    if (rift) {
      const q = riftIn(x, z);
      if (q > -10) { h = lerp(h, ry, smooth(clamp((q + 10) / 8, 0, 1))); if (q > 0) h -= riftDrop(q); }
    } else if (hall.y !== undefined) {
      const d = Math.hypot(wrapD(x - hall.x), wrapD(z - hall.z));
      if (d < hall.R + 9) { const k = clamp((hall.R + 9 - d) / 7, 0, 1); h = lerp(h, hall.y, k * k * (3 - 2 * k)); } // the hall has a level floor
    }
    return h;
  }
  const riftY0 = rift ? rift.y : 0; // (rift.y goes down with the shelf's fall once the bed is shaped; the bed as it was is cut from where it was)
  const height = !shaped ? (x, z) => heightOf(x, z, bed, riftY0) : (x, z) => heightOf(x, z, bed, riftY0) + (shape ? gridAt(shape.grid, NCELL, CELL, x, z) : 0);
  if (hall) hall.y = height(hall.x, hall.z);
  const [[m1x, m1z], [m2x, m2z], [m3x, m3z]] = [[2, -1], [1, 3], [6, 5]].map(([a, b]) => [wave(a), wave(b)]); // the green patches are counted as the rolls are
  const meadow = (x, z) => Math.sin(K * (m1x * x + m1z * z) + ph[5]) * Math.cos(K * (m2x * x + m2z * z) + ph[6]) + 0.25 * Math.sin(K * (m3x * x + m3z * z) + ph[7]);
  goal.y = last ? height(goal.x, goal.z) : rift.y;

  // Which cells are drawn fine: any part of them near the rift's edge, from a little outside it to the foot of its walls. Kept for the whole world, which
  // comes round every NCELL cells; so are the heights of the corners, and of the small corners inside the fine cells, worked out as they are asked for.
  const wrapI = (i, n) => ((i % n) + n) % n, NF = NCELL * FINE;
  const fineMap = new Uint8Array(NCELL * NCELL), cornerY = new Float32Array(NCELL * NCELL).fill(NaN), smallY = new Float32Array(NF * NF).fill(NaN);
  let fineCells = 0;
  if (rift) for (let iz = 0; iz < NCELL; iz++) { if ((iz & 7) === 7) yield; for (let ix = 0; ix < NCELL; ix++) { const q = riftIn((ix + 0.5) * CELL, (iz + 0.5) * CELL), reach = CELL * 0.71; if (q > FINE_FROM - reach && q < FINE_TO + reach) { fineMap[iz * NCELL + ix] = 1; fineCells++; } } }
  const fineCell = (ix, iz) => fineMap[wrapI(iz, NCELL) * NCELL + wrapI(ix, NCELL)] === 1;
  const nTri = GRID * GRID * 2 + fineCells * (FINE * FINE - 1) * 2;
  const tPos = new Float32Array(nTri * 9), tCol = new Float32Array(nTri * 9), tNor = new Float32Array(nTri * 9);
  const tGeo = new THREE.BufferGeometry();
  tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3));
  tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
  tGeo.setAttribute('normal', new THREE.BufferAttribute(tNor, 3));
  const tSand = new Float32Array(nTri * 3); tGeo.setAttribute('aSand', new THREE.BufferAttribute(tSand, 1)); // (bed24, sand.js) how much each corner is open sand: the ripples' mask
  const ripU = bandRipples(floor, 0, 1); let sandC = null; // (the band's ripples: its wavelength, strength and the way its water runs, set when the bed is first drawn)
  const bedShade = { on: false, C: null, F: null }; // contact shadows (contact.js): each corner of the bed darkened by what stands near it, worked out once (`contactSteps`, below)
  const tMat = mat(new THREE.MeshLambertMaterial({ vertexColors: true }));
  tMat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time; sh.uniforms.uSea = seaLight; sh.uniforms.uFlow = FLOW.map; sh.uniforms.uFlowOn = FLOW.on; sh.uniforms.uFlowSize = FLOW.size; // (FLOW: the currents, kit.js)
    Object.assign(sh.uniforms, SAND_U, ripU); // (bed24, sand.js: the switches and the trails' texture are shared; the ripples' numbers are the band's)
    sh.vertexShader = 'varying vec2 vSea;\n' + BED_VERTEX.head + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vSea = transformed.xz;' + BED_VERTEX.body);
    sh.fragmentShader = sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
  { // ripples the current has combed into the sand (bed24, sand.js): fine, crisp, and fading before they can shimmer
   if (uRipOn > 0.5) { ${BED_RIPPLES}
   } // (off: none. The faint sine ripple drawn everywhere before bed24, over built ground too, is gone: these replace it)
    if (uFlowOn > 0.5) { // a current over it (currentsfx.js): ripples combed across the water, steep on their downstream side, scour lines along it,
      // a pale line at each bank (the shear line), all bolder in strong water
      vec4 cf = texture2D(uFlow, vSea / uFlowSize);
      float ck = cf.b;
      if (ck > 0.003) {
        vec2 cd = normalize(cf.rg * 2.0 - 1.0 + vec2(1e-4)), cn = vec2(-cd.y, cd.x);
        float st = cf.a > 0.75 ? 1.0 : 0.0;
        float rp = dot(vSea, cd) * (2.4 - 0.6 * st) + 0.9 * sin(dot(vSea, cn) * 0.55);
        float saw = fract(rp / 6.2832);
        float rip = smoothstep(0.0, 0.78, saw) * (1.0 - smoothstep(0.78, 1.0, saw));
        float comb = smoothstep(0.55, 1.0, sin(dot(vSea, cn) * 3.1 + 1.3 * sin(dot(vSea, cd) * 0.21)));
        float keepC = clamp(1.0 - fwidth(rp) * 0.5, 0.0, 1.0);
        float inC = smoothstep(0.15, 0.7, ck);
        diffuseColor.rgb *= 1.0 + inC * keepC * ((0.16 + 0.1 * st) * (rip - 0.45) + (0.07 + 0.07 * st) * comb) - 0.08 * st * inC;
        float bank = 1.0 - smoothstep(0.0, 0.16, abs(ck - 0.42));
        diffuseColor.rgb += vec3(0.11 + 0.07 * st) * bank;
      }
    }
    ${BED_TRAILS}
  }`);
    sh.fragmentShader = BED_HEAD + `uniform float uTime;
uniform float uSea;
uniform sampler2D uFlow;
uniform float uFlowOn;
uniform float uFlowSize;
varying vec2 vSea;
// light rippling through the surface far above: a few warped sine ridges
float seaLight(vec2 p, float t) {
  vec2 q = p;
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i);
    q += 0.7 * vec2(sin(q.y * 1.25 + t * 0.6 + f * 1.7), cos(q.x * 1.15 - t * 0.5 + f * 2.3));
    a += abs(sin(q.x * 0.85 + t * 0.25) * cos(q.y * 0.85 - t * 0.2));
  }
  return pow(clamp(1.0 - a / 3.0, 0.0, 1.0), 6.0);
}
` + sh.fragmentShader.replace('#include <opaque_fragment>', '  outgoingLight += vec3(0.95, 1.0, 0.85) * seaLight(vSea * 0.42, uTime) * uSea;\n#include <opaque_fragment>');
  };
  const terrain = add(new THREE.Mesh(tGeo, tMat));
  terrain.receiveShadow = true;
  terrain.frustumCulled = false;
  owned.push({ dispose: () => tGeo.dispose() });

  const sandA = new THREE.Color('#c8c9a6'), sandB = new THREE.Color('#b9bd9b'), sandHi = new THREE.Color('#d3d2ad');
  const paleA = new THREE.Color('#e4e1c3'), paleB = new THREE.Color('#d8d6b8'); // the sand flat's
  const grassA = new THREE.Color('#a5c09f'), grassB = new THREE.Color('#95b596'), pit = new THREE.Color(FLOORS[Math.min(floor + 1, FLOORS.length - 1)].water).multiplyScalar(0.55);
  const rockA = new THREE.Color('#a9ad97'), rockB = new THREE.Color('#7f8a80'); // the rock of the shelf, where the rift has laid it bare
  const vertexY = (ix, iz) => { const k = wrapI(iz, NCELL) * NCELL + wrapI(ix, NCELL); let y = cornerY[k]; if (y !== y) y = cornerY[k] = height(ix * CELL, iz * CELL) + (hash2(ix, iz) - 0.5) * 0.36; return y; };
  // A small corner, gx and gz counted in small steps across the world. One that is also a cell's corner is that corner. One on a cell's side that the
  // cell across it does not share (that cell is drawn coarse) lies on the straight line between the two corners, so that no crack opens there.
  const smallVertexY = (gx, gz) => {
    const k = wrapI(gz, NF) * NF + wrapI(gx, NF); let y = smallY[k]; if (y === y) return y;
    const ix = Math.floor(gx / FINE), iz = Math.floor(gz / FINE), i = gx - ix * FINE, j = gz - iz * FINE;
    if (!i && !j) y = vertexY(ix, iz);
    else if (!i && !(fineCell(ix - 1, iz) && fineCell(ix, iz))) y = lerp(vertexY(ix, iz), vertexY(ix, iz + 1), j / FINE);
    else if (!j && !(fineCell(ix, iz - 1) && fineCell(ix, iz))) y = lerp(vertexY(ix, iz), vertexY(ix + 1, iz), i / FINE);
    else y = height(gx * SUB, gz * SUB) + (hash2(ix, iz, 11 + i * FINE + j) - 0.5) * 0.08;
    return (smallY[k] = y);
  };
  // the height at (a, b) in a square whose corners stand at y00, y01 (one on in z), y10 (one on in x) and y11, cut along one diagonal or the other
  const cutY = (a, b, odd, y00, y01, y10, y11) => (odd
    ? (b >= a ? y00 + (y11 - y01) * a + (y01 - y00) * b : y00 + (y10 - y00) * a + (y11 - y10) * b)
    : (a + b <= 1 ? y00 + (y10 - y00) * a + (y01 - y00) * b : y11 + (y01 - y11) * (1 - a) + (y10 - y11) * (1 - b)));
  // The bed as it is drawn: the height of the triangle under a point. `height` is the bed as it is meant, and what the fish swims over; this is what
  // a thing has to stand on if it is not to hang in the water or sink in the sand. With a radius, the lowest of the middle and four points round it.
  function drawnY(x, z, r = 0) {
    if (r > 0) return Math.min(drawnY(x, z), drawnY(x + r, z), drawnY(x - r, z), drawnY(x, z + r), drawnY(x, z - r));
    const fx = x / CELL, fz = z / CELL, ix = Math.floor(fx), iz = Math.floor(fz);
    if (fineCell(ix, iz)) { const gx = Math.floor(x / SUB), gz = Math.floor(z / SUB);
      return cutY(x / SUB - gx, z / SUB - gz, (gx + gz) & 1, smallVertexY(gx, gz), smallVertexY(gx, gz + 1), smallVertexY(gx + 1, gz), smallVertexY(gx + 1, gz + 1)); }
    return cutY(fx - ix, fz - iz, (ix + iz) & 1, vertexY(ix, iz), vertexY(ix, iz + 1), vertexY(ix + 1, iz), vertexY(ix + 1, iz + 1));
  }
  // The same, worked out afresh without filling the store of corners (whose values depend a little on when each is first asked for, so a new
  // question during the build moves whatever asks after it by a billionth of a metre, and every fingerprint with it). For what is laid where
  // nothing was asked before (the sand flat's ruined tables); near a rift, where the drawn bed is fine, it is the bed as meant
  function drawnNow(x, z) {
    const fx = x / CELL, fz = z / CELL, ix = Math.floor(fx), iz = Math.floor(fz); if (fineCell(ix, iz)) return height(x, z);
    const v = (a, b) => height(a * CELL, b * CELL) + (hash2(a, b) - 0.5) * 0.36;
    return cutY(fx - ix, fz - iz, (ix + iz) & 1, v(ix, iz), v(ix, iz + 1), v(ix + 1, iz), v(ix + 1, iz + 1));
  }
  // (the job "solid") the bed as drawn under a point, read from the store of corners where it has them and worked out without storing where it has not:
  // what drawnY would say now, without moving anything asked after it (the dressing moved off a stone is seated by it)
  function drawnPeek(x, z) {
    const vy = (ix, iz) => { const y = cornerY[wrapI(iz, NCELL) * NCELL + wrapI(ix, NCELL)]; return y === y ? y : height(ix * CELL, iz * CELL) + (hash2(ix, iz) - 0.5) * 0.36; };
    const fx = x / CELL, fz = z / CELL, ix = Math.floor(fx), iz = Math.floor(fz);
    if (fineCell(ix, iz)) { const gx = Math.floor(x / SUB), gz = Math.floor(z / SUB), sv = (gx, gz) => { const y = smallY[wrapI(gz, NF) * NF + wrapI(gx, NF)]; if (y === y) return y;
        const ix = Math.floor(gx / FINE), iz = Math.floor(gz / FINE), i = gx - ix * FINE, j = gz - iz * FINE;
        if (!i && !j) return vy(ix, iz); if (!i && !(fineCell(ix - 1, iz) && fineCell(ix, iz))) return lerp(vy(ix, iz), vy(ix, iz + 1), j / FINE);
        if (!j && !(fineCell(ix, iz - 1) && fineCell(ix, iz))) return lerp(vy(ix, iz), vy(ix + 1, iz), i / FINE); return height(gx * SUB, gz * SUB) + (hash2(ix, iz, 11 + i * FINE + j) - 0.5) * 0.08; };
      return cutY(x / SUB - gx, z / SUB - gz, (gx + gz) & 1, sv(gx, gz), sv(gx, gz + 1), sv(gx + 1, gz), sv(gx + 1, gz + 1)); }
    return cutY(fx - ix, fz - iz, (ix + iz) & 1, vy(ix, iz), vy(ix, iz + 1), vy(ix + 1, iz), vy(ix + 1, iz + 1));
  }
  // (bed.js) the bed as the stonework was built on it: the shaped bed less its table. For what decides where a thing goes by what stands round it in
  // three dimensions (pushOut asked from a height over the bed), so that the dunes move no decision; with the bed flat, the bed itself
  const drawnBuilt = (x, z) => (shape ? drawnY(x, z) - gridAt(shape.grid, NCELL, CELL, x, z) : drawnY(x, z));
  const heightBuilt = (x, z) => (shape ? height(x, z) - gridAt(shape.grid, NCELL, CELL, x, z) : height(x, z));
  // (bed24, sand.js) how much of each corner of the bed is open sand, for the ripples and the puffs: none on built ground (a claimed place, its
  // skirt), a levelled place, paving held exactly, the meadow's grass, near the rift. Worked out once, the first time the bed is drawn (it reads
  // only what is laid: no number is drawn), from SAND.ripple.mask
  const sm01 = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
  function sandMask() {
    const Mk = SAND.ripple.mask, out = new Float32Array(NCELL * NCELL).fill(1), cut = (k, v) => { if (v < out[k]) out[k] = v; };
    for (let j = 0; j < NCELL; j++) for (let i = 0; i < NCELL; i++) { const x = i * CELL, z = j * CELL, k = j * NCELL + i;
      if (rift) cut(k, 1 - sm01((riftIn(x, z) - Mk.rift[0]) / (Mk.rift[1] - Mk.rift[0])));
      cut(k, 1 - sm01((meadow(x, z) - Mk.grass[0]) / (Mk.grass[1] - Mk.grass[0]))); }
    const circle = (cx, cz, r, sk) => { const reach = r + sk; for (let j = Math.floor((cz - reach) / CELL); j <= Math.ceil((cz + reach) / CELL); j++) for (let i = Math.floor((cx - reach) / CELL); i <= Math.ceil((cx + reach) / CELL); i++) {
      const d = Math.hypot(wrapD(i * CELL - cx), wrapD(j * CELL - cz)); if (d < reach) cut(wrapI(j, NCELL) * NCELL + wrapI(i, NCELL), sm01((d - r) / sk)); } };
    for (const [x, z, r, what] of sites) if (!what || /^(puzzle|landmark|nursery|garden)$/.test(what)) circle(x, z, r * Mk.site, Mk.skirt); // (the bloom water and the quiet side's places are open sand: kept)
    const P = shape?.plan; if (P) { for (const c of [...(P.level || []), ...(P.after || [])]) if (!(keeperW && floor === KEEPER_BASIN.band && Math.hypot(wrapD(c[0] - keeperW.x), wrapD(c[1] - keeperW.z)) < 3)) circle(c[0], c[1], c[2], Mk.skirt); for (const [x, z, cap] of P.keeps || []) if (cap === 0) circle(x, z, 0.2, Mk.paving); } // (the Keeper's basin is levelled, and is his sand: kept)
    const w = P?.wind || (() => { const dx = wrapD(goal.x - SPAWN.x), dz = wrapD(goal.z - SPAWN.z), l = Math.hypot(dx, dz) || 1; return [dx / l, dz / l]; })();
    ripU.uRipB.value.z = w[0]; ripU.uRipB.value.w = w[1];
    return out;
  }
  const sandAt = (x, z) => { if (!sandC) sandC = sandMask(); const fx = x / CELL, fz = z / CELL, i = Math.floor(fx), j = Math.floor(fz), a = fx - i, b = fz - j, g = (p, q) => sandC[wrapI(q, NCELL) * NCELL + wrapI(p, NCELL)];
    return (g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b; };
  let tcx = 1e9, tcz = 1e9;
  function rebuildTerrain(fx, fz) {
    const cx = Math.round(fx / CELL), cz = Math.round(fz / CELL);
    if (cx === tcx && cz === tcz) return;
    tcx = cx; tcz = cz;
    const col = new THREE.Color(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), n = new THREE.Vector3(), e = new THREE.Vector3();
    const bold = shape && shape.plan.style === 'bold' && shape.plan.faces ? { wind: shape.plan.wind, ...shape.plan.faces } : null;
    let o = 0;
    // one triangle, its corners given in steps of `step` metres: whole cells, or the small ones
    const tri = (ax, az, bx, bz, qx, qz, salt, step = CELL, Y = vertexY) => {
      const sk = bedShade.on ? (Y === vertexY ? bedShade.C : bedShade.F) : null, sn = Y === vertexY ? NCELL : NF; // (contact shadows: the darkening at each corner)
      const kA = sk ? sk[wrapI(az, sn) * sn + wrapI(ax, sn)] : 1, kB = sk ? sk[wrapI(bz, sn) * sn + wrapI(bx, sn)] : 1, kQ = sk ? sk[wrapI(qz, sn) * sn + wrapI(qx, sn)] : 1;
      A.set(ax * step, Y(ax, az), az * step); B.set(bx * step, Y(bx, bz), bz * step); C.set(qx * step, Y(qx, qz), qz * step);
      n.subVectors(B, A).cross(e.subVectors(C, A)).normalize();
      const mx = (A.x + B.x + C.x) / 3, mz = (A.z + B.z + C.z) / 3, my = (A.y + B.y + C.y) / 3;
      const h = hash2(ax + bx + qx, az + bz + qz, salt);
      if (meadow(mx, mz) > 0.55) col.copy(grassA).lerp(grassB, h);
      else col.copy(sandA).lerp(sandB, h).lerp(sandHi, clamp((my + 1) / 4, 0, 1) * 0.5);
      // (bed.js, the bold bed only) the two faces of a dune told apart: a face turned down-current (a lee, a slip face, where the finer sand lies in the
      // shade of the crest) darker, a face turned up into the water (a windward back, scoured) lighter, by how far it is turned; the rest as it was.
      // The flat and the gentle beds are drawn as they were.
      if (bold && n.y > 0.5) { const f = n.x * bold.wind[0] + n.z * bold.wind[1]; col.multiplyScalar(clamp(1 - bold.lee * f, bold.dark, bold.light)); }
      if (flat) { const d = Math.hypot(wrapD(mx - flat.x), wrapD(mz - flat.z)); if (d < flat.R + 3) col.lerp(paleA, smooth(clamp((flat.R + 3 - d) / 4.5, 0, 1))).lerp(paleB, h * 0.5 * smooth(clamp((flat.R + 3 - d) / 4.5, 0, 1))); } // the sand flat: paler, finer sand
      if (rift) {
        const q = riftIn(mx, mz);
        if (q > -1.5) { // the rift: bare rock in beds where the shelf has broken, darkening toward the next band
          const down = rift.y - my;
          if (n.y < 0.9 || down > 1) col.copy(rockA).lerp(rockB, (Math.floor((my + 60) / 1.15) & 1 ? 0.7 : 0.12) + h * 0.3);
          col.lerp(pit, clamp((down - 1.2) / (rift.deep - 4), 0, 1) * 0.95);
        }
      }
      for (const p of [A, B, C]) {
        tPos[o] = p.x; tPos[o + 1] = p.y; tPos[o + 2] = p.z;
        tNor[o] = n.x; tNor[o + 1] = n.y; tNor[o + 2] = n.z;
        const k = p === A ? kA : p === B ? kB : kQ; // (1, exactly, with contact shadows off)
        tCol[o] = col.r * k; tCol[o + 1] = col.g * k; tCol[o + 2] = col.b * k;
        tSand[o / 3] = sandAt(p.x, p.z);
        o += 3;
      }
    };
    const half = GRID / 2;
    const square = (x0, z0, step, Y) => { const x1 = x0 + 1, z1 = z0 + 1;
      if ((x0 + z0) & 1) { tri(x0, z0, x0, z1, x1, z1, 1, step, Y); tri(x0, z0, x1, z1, x1, z0, 2, step, Y); }
      else { tri(x0, z0, x0, z1, x1, z0, 1, step, Y); tri(x1, z0, x0, z1, x1, z1, 2, step, Y); } };
    for (let j = -half; j < half; j++) for (let i = -half; i < half; i++) {
      const x0 = cx + i, z0 = cz + j;
      if (fineCell(x0, z0)) { for (let b = 0; b < FINE; b++) for (let a = 0; a < FINE; a++) square(x0 * FINE + a, z0 * FINE + b, SUB, smallVertexY); }
      else square(x0, z0, CELL, vertexY);
    }
    tGeo.setDrawRange(0, o / 3);
    tGeo.attributes.position.needsUpdate = true;
    tGeo.attributes.color.needsUpdate = true;
    tGeo.attributes.normal.needsUpdate = true;
    tGeo.attributes.aSand.needsUpdate = true;
  }

  // ------------------------------------------------------------ stonework
  // Stone weathers from the top down: the shallow ruins are the oldest and greenest, the deepest are clean.
  const stoneTones = stoneOf(floor);
  // Each district paints its column tops in one fin colour; the last band's is the body's own gold.
  const district = paintOf(floor);
  const drums = [], blocks = [], coins = [], hoops = [], coils = [];
  const discSpots = []; // where the lost discs can lie (discs.js chooses among them with its own chance: nothing here draws a number)
  const shafts = [], shaftEnds = [], stumps = [], bases = [], echini = [], flags = [], rubbles = [], shards = [], jars = [], jarsBroken = [];
  const grownFingers = [], grownBulbs = []; // what has taken root on the stonework: coral where there is light, lamps where there is none
  const up = new THREE.Vector3(0, 1, 0);
  // lying on the seabed at (x, z), following its slope
  const lie = (x, z, yaw = drand() * 6.28) => { const gx = (height(x + 0.4, z) - height(x - 0.4, z)) / 0.8, gz = (height(x, z + 0.4) - height(x, z - 0.4)) / 0.8; return new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(-gx, 1, -gz).normalize()).multiply(new THREE.Quaternion().setFromAxisAngle(up, yaw)); };
  const stoneLike = (tone) => tint(tone, dpick(stoneTones), 0.5);
  const greened = (tone, k = 0.4) => (floor <= 1 ? tint(tone, ['#8fbf8c', '#8ab59a'][floor], k) : tone); // growth on what faces the light, in the two bands that have any
  const flagAt = (x, z, size = 1, yaw) => flags.push({ x, y: drawnY(x, z) - 0.03, z, q: lie(x, z, yaw), s: S(size * dr(0.9, 1.25), 0.1, size * dr(0.9, 1.25)), color: tint(dpick(stoneTones), '#7c9794', dr(0.25, 0.5)) });
  const paveRing = (cx, cz, r, size = 1.2, miss = 0.14) => { const n = Math.max(5, Math.round((Math.PI * 2 * r) / (size * 1.12))); for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; if (drand() >= miss) flagAt(cx + Math.sin(a) * r, cz + Math.cos(a) * r, size, a + dr(-0.15, 0.15)); } };
  const paveRoad = (ax, az, bx, bz, half = 1.3, size = 1.25) => { const len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len; for (let d = 0; d < len; d += size * 1.1) for (const side of [-half, 0, half]) if (drand() > 0.2) flagAt(ax + ux * d + uz * side + dr(-0.12, 0.12), az + uz * d - ux * side + dr(-0.12, 0.12), size, Math.atan2(ux, uz) + dr(-0.12, 0.12)); };
  const rubbleAt = (cx, cz, r0, r1, n) => { for (let i = 0; i < n; i++) { const a = drand() * 6.28, d = dr(r0, r1), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, sz = dr(0.22, 0.62); rubbles.push({ x, y: drawnY(x, z, sz * 0.45) - sz * 0.22, z, q: lie(x, z).multiply(qY(0, dr(-0.5, 0.5), dr(-0.5, 0.5))), s: S(sz * dr(0.8, 1.4), sz, sz * dr(0.8, 1.3)), color: stoneLike(dpick(stoneTones)) }); } };
  const clay = () => tint('#c98f6c', district, dr(0.1, 0.45));
  const shardsAt = (cx, cz, r, n, color) => { for (let i = 0; i < n; i++) { const a = drand() * 6.28, d = dr(0.2, r), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; shards.push({ x, y: drawnY(x, z) + 0.01, z, q: lie(x, z), s: S(dr(0.6, 1.5)), color: color || clay() }); } };
  // a storage jar: standing (and then solid), lying on its side, or a broken base with its sherds about it
  function jarAt(x, z, how = drand() < 0.55 ? 'up' : drand() < 0.5 ? 'down' : 'broken') {
    const sz = dr(0.85, 1.25), y = drawnY(x, z), color = clay();
    if (how === 'broken') { jarsBroken.push({ x, y: y - 0.04, z, q: lie(x, z), s: S(sz), color }); shardsAt(x, z, 1.1, 4, color); }
    else if (how === 'down') jars.push({ x, y: y + 0.3 * sz, z, q: qY(drand() * 6.28, Math.PI / 2 - 0.12), s: S(sz), color });
    else { jars.push({ x, y: y - 0.05, z, q: qY(drand() * 6.28, dr(-0.06, 0.06), dr(-0.06, 0.06)), s: S(sz), color }); colliders.push({ x, z, r: 0.3 * sz, top: y + 1.0 * sz }); }
  }
  // something small growing on stone at a given height
  const growOn = (x, y, z, chance = 0.4) => { if (drand() > chance) return; if (floor <= 1) grownFingers.push({ x: x + dr(-0.3, 0.3), y: y - 0.04, z: z + dr(-0.3, 0.3), q: qY(drand() * 6.28, dr(-0.2, 0.2), dr(-0.2, 0.2)), s: S(dr(0.3, 0.6)) }); else grownBulbs.push({ x: x + dr(-0.35, 0.35), y: y - 0.03, z: z + dr(-0.35, 0.35), q: qY(drand() * 6.28, dr(-0.4, 0.4), dr(-0.4, 0.4)), s: S(0.8, dr(0.3, 0.7), 0.8) }); };
  const spots = { hooks: [], biters: [], anglers: [], pens: new Map() };
  sites = [[goal.x, goal.z, 14]];
  // (freeze) every thing that matters to the layout is opened and closed round its making; on a frozen band it is put where the file says (layout.js)
  const L = createLayout({ floor, size: T, band, drawnY: (x, z) => drawnY(x, z) }), r2 = (v) => Math.round(v * 100) / 100;
  layoutNow = L;
  const lateNursery = !!band && nursery && floor === 0; // (a frozen first band: the nursery is laid over the band as it is, not before its ruins: see layNursery)
  if (hall) {
    sites.push([hall.x, hall.z, (hall.R + 4) / 0.75]); // nothing grows or stands in the hall, or against its wall
    for (let i = 0; i < 4; i++) { const a = hall.phi + 1.1 + i * 1.3; spots.biters.push([hall.x + Math.sin(a) * (hall.R - 2.6), hall.z + Math.cos(a) * (hall.R - 2.6)]); } // biters live on the Sum as cleaner fish do on a whale
  }
  // (review polish) the band's keeper's ground, as KEEPER_GROUND (the first band) and KEEPER_BASIN (the 3rd) above: the points its body may stand on,
  // a metre apart, and whether (x, z) is in reach of one
  const KG = groundOf(floor), keeperHand = KG && rift ? L.hand('keeper-ground') : null; // (hooks: the keeper's ground moved by hand, world/edits.js `b<band>.keeper-ground`: everything that is the keeper's is laid from it)
  const keeperW = KG && rift ? (keeperHand ? { ...keeperHand, hand: true } : floor === 0 ? { x: rift.x - rift.nx * KG.back, z: rift.z - rift.nz * KG.back } : basinAt()) : null;
  function basinAt() { // the 3rd band's: the candidate clearest of what the band lays at fixed places (see KEEPER_BASIN), no number drawn
    const B = KEEPER_BASIN, R = B.leash + B.reach, keep = [[SPAWN.x, SPAWN.z, B.start], [...polar(goalAngle + 1.25, 30), 12], [...polar(goalAngle - 1.0, 20), 9], [...polar(goalAngle + 2.7, 34), 14]];
    const wayLen = Math.hypot(wrapD(goal.x - SPAWN.x), wrapD(goal.z - SPAWN.z)), wx = wrapD(goal.x - SPAWN.x) / wayLen, wz = wrapD(goal.z - SPAWN.z) / wayLen;
    const toWay = (x, z) => { const dx = wrapD(x - SPAWN.x), dz = wrapD(z - SPAWN.z), t = clamp(dx * wx + dz * wz, 0, wayLen); return Math.hypot(dx - wx * t, dz - wz * t); }; // the avenue of plinths, 4.2 m each side of the way
    let best = null;
    for (const back of B.back) for (const al of B.along) for (const sg of [1, -1]) { const x = rift.x - rift.nx * back + rift.tx * al * sg, z = rift.z - rift.nz * back + rift.tz * al * sg;
      const room = Math.min(toWay(x, z) - 6.7, ...keep.map(([kx, kz, kr]) => Math.hypot(wrapD(x - kx), wrapD(z - kz)) - kr)) - R;
      if (!best || room > best.room + 1e-6) best = { x: ((x % T) + T) % T, z: ((z % T) + T) % T, room, back, along: al * sg }; }
    return best; }
  const keeperSpots = [];
  if (keeperW) for (let i = -KG.leash; i <= KG.leash; i++) for (let j = -KG.leash; j <= KG.leash; j++) if (i * i + j * j <= KG.leash * KG.leash && riftIn(keeperW.x + i, keeperW.z + j) + KG.edge <= 0) keeperSpots.push([keeperW.x + i, keeperW.z + j]);
  const keeperReach = (x, z, pad = 0) => keeperSpots.length > 0 && !farFrom(x, z, keeperW.x, keeperW.z, KG.leash + KG.reach + pad) && keeperSpots.some(([a, b]) => !farFrom(x, z, a, b, KG.reach + pad));
  const dropped = []; // the solids of what was left out there, taken out when the band is built
  let basinClaim = null; // (the 3rd band's basin, once the ruins are built: see below)
  const clearNow = (x, z, pad) => (!basinClaim || farFrom(x, z, basinClaim[0], basinClaim[1], basinClaim[2] + pad)) && sites.every(([sx, sz, r]) => farFrom(x, z, sx, sz, r + pad)) && farFrom(x, z, SPAWN.x, SPAWN.z, 6 + pad) && riftClear(x, z, pad + 1);
  // A column is a stack: a plinth, a moulded base, fluted drums that narrow as they climb, a cushion and a top slab
  // in the district's colour. Where it broke, the break is jagged; where it was sawn (the Narrowing) it is flat.
  // (review polish) coral on a capital sat dead centre on every one that had any. By the order it grew in (no number drawn): one in three is left
  // bare, one is a staghorn off to one side and leaning out over the edge, one a small table coral off to the other side
  const capCoral = (g) => { if (g.gone) return null; if (!g.cap || floor !== 0) return g; // (the first band only: the others stay as they were)
    const k = g.capK, a = k * 2.39996 + 0.7; if (k % 3 === 1) return null;
    const r = k % 3 === 0 ? 0.6 : 0.45; return { ...g, x: g.cx + Math.sin(a) * r, z: g.cz + Math.cos(a) * r, q: qY(a, k % 3 === 0 ? 0.5 : 0.08, 0), table: k % 3 === 2 }; };
  function column(x, z, h, o = {}) { const yaw = o.yaw ?? rand() * 3; // (freeze: one thing; its yaw drawn here, where the builder below drew it)
    L.begin('column', { x, z, yaw }, { fields: { h: r2(h), ...(o.capital === false ? { capital: false } : {}), ...(o.sawn ? { sawn: true } : {}) } }); const top = column0(x, z, h, { ...o, yaw }); L.end(); return top; }
  function column0(x, z, h, { capital = true, yaw = rand() * 3, collide = true, sawn = false } = {}) {
    const leave = keeperReach(x, z, 0.8) && riftIn(x, z) < 0 ? leaveOut() : null; // (review polish) on the Keeper's ground: made, then dropped (not the tall pillars on the ledge that mark the rift)
    const y = drawnY(x, z) - 0.25, tone = pick(stoneTones), tx = rr(-0.02, 0.02), tz = rr(-0.02, 0.02), top = y + 0.5 + h;
    if (!leave) discSpots.push({ k: 'column', x, z, y: y + 0.25, top: capital ? top + 0.385 : null }); // (the capital's slab is laid from top + 0.2, 0.18 thick)
    blocks.push({ x, y, z, q: qY(yaw), s: S(1.55, 0.5, 1.55), color: tone });
    bases.push({ x, y: y + 0.5, z, q: qY(yaw), s: S(1), color: tone });
    const n = Math.max(1, Math.round((h - 0.2) / 1.2)), each = (h - 0.2) / n;
    for (let i = 0; i < n; i++) {
      const d = lerp(1.07, capital ? 0.93 : 1.01, n > 1 ? i / (n - 1) : 0), slip = i > 0 && drand() < 0.16 ? dr(0.03, 0.09) : 0, a = drand() * 6.28;
      shafts.push({ x: x + Math.sin(a) * slip, y: y + 0.7 + i * each, z: z + Math.cos(a) * slip, q: qY(yaw + (i ? dr(-0.25, 0.25) : 0), tx, tz), s: S(d, each, d), color: i === n - 1 && !capital ? greened(stoneLike(tone)) : stoneLike(tone) });
    }
    if (capital) {
      echini.push({ x, y: top, z, q: qY(yaw), s: S(0.97, 1, 0.97), color: tone });
      blocks.push({ x, y: top + 0.2, z, q: qY(yaw), s: S(1.5, 0.18, 1.5), color: district });
      { const n0 = grownFingers.length; growOn(x, top + 0.38, z, 0.3); if (grownFingers.length > n0) Object.assign(grownFingers[n0], { cap: true, cx: x, cz: z, capK: capK++ }); } // (review polish) marked: see capCoral
    } else {
      if (!sawn) stumps.push({ x, y: top - 0.01, z, q: qY(drand() * 6.28, tx, tz), s: S(1.01, dr(0.6, 1.3), 1.01), color: greened(stoneLike(tone)) });
      rubbleAt(x, z, 1.1, 2.8, sawn ? 1 : 2 + Math.floor(drand() * 3));
    }
    growOn(x + 0.9, y + 0.5, z, 0.25);
    if (collide) colliders.push({ x, z, r: 0.78, top: y + 0.9 + h });
    leave?.();
    return top + (capital ? 0.38 : 0);
  }
  // (review polish) what a builder makes from here on is taken back when the returned function is called: the pieces at once, the solids at the end
  function leaveOut() {
    const lists = [blocks, bases, shafts, echini, stumps, rubbles, chimeSets], lens = lists.map((l) => l.length), from = colliders.length, grown = [grownFingers.length, grownBulbs.length];
    return () => { lists.forEach((l, i) => { l.length = lens[i]; }); for (let i = from; i < colliders.length; i++) dropped.push(colliders[i]);
      for (const [l, n] of [[grownFingers, grown[0]], [grownBulbs, grown[1]]]) for (let i = n; i < l.length; i++) l[i].gone = true; }; // (what grew on it is tinted later, one draw each: kept in the list so that the draws are)
  }
  // a shaft that came down: its drums lie where they rolled, the last of them a little apart
  function fallen(x, z, len, yaw) { L.begin('fallen', { x, z, yaw }, { fields: { len: r2(len) } }); fallen0(x, z, len, yaw); L.end(); }
  function fallen0(x, z, len, yaw) {
    const y = drawnY(x, z) + 0.3, tip = Math.PI / 2 + rr(-0.06, 0.06), tone = pick(stoneTones);
    const n = Math.max(2, Math.round(len / 1.3)), each = len / n;
    for (let i = 0; i < n; i++) {
      const end = i === n - 1, off = end ? dr(-0.45, 0.45) : dr(-0.06, 0.06), along = i * each + (end ? dr(0.15, 0.5) : 0), px = x + Math.sin(yaw) * along + Math.cos(yaw) * off, pz = z + Math.cos(yaw) * along - Math.sin(yaw) * off;
      shaftEnds.push({ x: px, y: drawnY(px, pz) + 0.3 - dr(0, 0.1), z: pz, q: qY(yaw + (end ? dr(-0.3, 0.3) : dr(-0.04, 0.04)), tip).multiply(new THREE.Quaternion().setFromAxisAngle(up, drand() * 6.28)), s: S(1.05, each * 0.94, 1.05), color: greened(stoneLike(tone), 0.25) });
      growOn(px, drawnY(px, pz) + 0.8, pz, 0.3);
    }
    rubbleAt(x + Math.sin(yaw) * len * 0.5, z + Math.cos(yaw) * len * 0.5, 0.9, 2.2, 2);
    for (let i = 0.15; i < 1; i += 0.3) colliders.push({ x: x + Math.sin(yaw) * len * i, y, z: z + Math.cos(yaw) * len * i, r: 0.7 });
  }
  // a beam across two columns: cut in two lengths, with a row of beam-ends and a painted course over them
  // Chimes: bars on cords in a row, longest in the middle, under a lintel or on a line between two columns (`line`). Brushed, a bar
  // swings aside and rings; the note is the band's to give (main.js, music.chime). They stop nobody, and nothing depends on them.
  const chimeSets = [];
  function hang(ax, az, bx, bz, y, line = false) {
    const full = Math.hypot(bx - ax, bz - az), span = full - 1.7, n = clamp(Math.round(span / 0.95), 3, 7), gap = Math.min(0.72, span / n), yaw = Math.atan2(bx - ax, bz - az), ux = Math.sin(yaw), uz = Math.cos(yaw);
    const mx = (ax + bx) / 2, mz = (az + bz) / 2, long = clamp(y - drawnY(mx, mz) - 2.9, 1.1, 3.2), turn = xrand() < 0.5 ? 1 : -1;
    const order = Array.from({ length: n }, (_, k) => k).sort((a, b) => Math.abs(a - (n - 1) / 2 + 0.01 * turn) - Math.abs(b - (n - 1) / 2 + 0.01 * turn)); // from the middle out, a side at a time
    const bars = Array.from({ length: n }, (_, k) => { const d = (k - (n - 1) / 2) * gap, rank = order.indexOf(k);
      return { x: mx + ux * d, z: mz + uz * d, y, len: long * lerp(1, 0.52, rank / (n - 1)) * xr(0.97, 1.03), note: rank, ox: 0, oz: 0, vx: 0, vz: 0, held: 0, lit: 0, i: 0 }; });
    chimeSets.push({ x: mx, z: mz, y, q: qY(yaw), bars, wx: NaN, wz: NaN, awake: 0 });
    if (line) blocks.push({ x: mx, y: y - 0.025, z: mz, q: qY(yaw), s: S(0.05, 0.05, full - 0.9), color: '#4a4036' });
  }
  function lintel(ax, az, bx, bz, top, thick = 0.6, hung = true) { L.begin('lintel', { x: (ax + bx) / 2, z: (az + bz) / 2, yaw: Math.atan2(bx - ax, bz - az) }, { fields: { len: r2(Math.hypot(bx - ax, bz - az)), top: r2(top) } }); lintel0(ax, az, bx, bz, top, thick, hung); L.end(); }
  function lintel0(ax, az, bx, bz, top, thick = 0.6, hung = true) {
    const yaw = Math.atan2(bx - ax, bz - az), len = Math.hypot(bx - ax, bz - az) + 1.5, tone = pick(stoneTones);
    const ux = Math.sin(yaw), uz = Math.cos(yaw), mx = (ax + bx) / 2, mz = (az + bz) / 2, cutAt = dr(0.38, 0.62), sag = drand() < 0.3 ? dr(0.04, 0.09) : 0;
    const leave = keeperReach(ax, az, 0.8) || keeperReach(bx, bz, 0.8) ? leaveOut() : null; // (review polish) a lintel over a column left off the Keeper's ground goes with it
    for (const [from, to, drop] of [[0, cutAt, 0], [cutAt, 1, sag]]) {
      const c = (from + to) / 2 - 0.5;
      blocks.push({ x: mx + ux * len * c, y: top - drop, z: mz + uz * len * c, q: qY(yaw, 0, drop ? dr(-0.02, 0.02) : 0), s: S(1.35, thick, len * (to - from) - 0.03), color: stoneLike(tone) });
    }
    blocks.push({ x: mx, y: top + thick, z: mz, q: qY(yaw), s: S(1.56, 0.13, len + 0.2), color: district });
    for (let d = -len / 2 + 0.45; d < len / 2 - 0.3; d += 0.78) blocks.push({ x: mx + ux * d, y: top + thick - 0.17, z: mz + uz * d, q: qY(yaw), s: S(1.5, 0.15, 0.3), color: tone });
    for (let i = 0; i < 2; i++) { const d = dr(-0.4, 0.4) * len; growOn(mx + ux * d, top + thick + 0.13, mz + uz * d, 0.5); }
    for (let i = 0; i <= 1.001; i += 0.25) colliders.push({ x: lerp(ax, bx, i), y: top + 0.3, z: lerp(az, bz, i), r: 0.75 });
    if (hung) hang(ax, az, bx, bz, top - sag);
    leave?.();
  }
  // a line of chimes between two neighbours of a row of standing columns ([x, z, top]), in `count` places
  function strung(cols, closed, count) {
    const pairs = cols.length - (closed ? 0 : 1), first = Math.floor(xrand() * pairs);
    for (let k = 0; k < count && pairs > 1; k++) { const c = (first + Math.round((k * pairs) / count)) % pairs, a = cols[c], b = cols[(c + 1) % cols.length]; hang(a[0], a[1], b[0], b[1], Math.min(a[2], b[2]) - 0.14, true); }
  }
  // --- the pieces the story is told with
  const post = (x, z, h, r = 0.5) => { L.begin('post', { x, z }, { fields: { h: r2(h), r: r2(r) } }); const t = post0(x, z, h, r); L.end(); return t; };
  const post0 = (x, z, h, r = 0.5) => { const y = drawnY(x, z) - 0.2; bases.push({ x, y: y + 0.18, z, q: qY(0), s: S(r * 2.3, r * 2.2, r * 2.3), color: dpick(stoneTones) }); drums.push({ x, y, z, q: qY(rand() * 3), s: S(r * 2, h, r * 2), color: pick(stoneTones) }); colliders.push({ x, z, r: r + 0.25, top: y + h + 0.2 }); return y + h; };
  const slab = (x, z, r, color = district, lift = 0.02) => drums.push({ x, y: drawnY(x, z) + lift, z, q: qY(0), s: S(r * 2, 0.07, r * 2), color });
  const coinStack = (x, y, z, n) => { for (let i = 0; i < n; i++) coins.push({ x: x + rr(-0.03, 0.03), y: y + i * 0.1, z: z + rr(-0.03, 0.03), q: qY(rand() * 6), s: S(1), color: i % 3 ? '#e9dfc0' : district }); };
  yield;
  for (const l of [drums, blocks, coins, hoops, coils, shafts, shaftEnds, stumps, bases, echini, flags, rubbles, shards, jars, jarsBroken]) L.register(l, 'item');
  L.register(grownFingers, 'grown'); L.register(grownBulbs, 'grown'); L.register(colliders, 'solid'); L.register(sites, 'site'); L.register(discSpots, 'disc'); L.register(chimeSets, 'chime');
  L.register(spots.biters, 'spot'); L.register(spots.anglers, 'spot'); L.register(spots.hooks, 'spot');
  const gateSolids = []; L.register(gateSolids, 'solid'); // (the ancestors' gate's own solids: see ANCESTOR_GATE)
  const standing = [colliders, gateSolids], standingBuilt = [colliders]; // what the fish, the hunters and the keepers meet; what a decision taken as the band is laid asks (the gate is not in it: nothing laid moves for it)
  const coinHeap = (cx, cz, r, n) => { discSpots.push({ k: 'heap', x: cx, z: cz, r }); for (let i = 0; i < n; i++) { const a = rand() * 6.28, d = Math.sqrt(rand()) * r, x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d; coins.push({ x, y: drawnY(x, z, 0.12) + 0.06 + rand() * 0.2, z, q: qY(rand() * 6, rr(-0.6, 0.6), rr(-0.6, 0.6)), s: S(rr(0.8, 1.2)), color: rand() < 0.3 ? district : '#e9dfc0' }); } };
  const hoop = (x, z, s = 1, flat = 0) => hoops.push({ x, y: drawnY(x, z) + flat, z, q: flat ? qY(rand() * 6, Math.PI / 2) : qY(rand() * 6), s: S(s), color: flat ? pick(stoneTones) : district });
  // A hero's monument: a ring of columns, one for each segment of the hero's body, round a carved coil.
  function heroRing(cx, cz, n, o = {}) { L.begin('hero-ring', { x: cx, z: cz }, { id: o.id || null, fields: { n, ...(o.sawn ? { sawn: true } : {}), ...(o.gap ? { gap: o.gap } : {}), ...(o.carved === false ? { carved: false } : {}) } }); const R = heroRing0(cx, cz, n, o); L.end({ R: r2(R) }); return R; }
  function heroRing0(cx, cz, n, { sawn = false, gap = 0, carved = true } = {}) {
    const R = Math.max(3.4, n * 0.5); // wide enough to swim between the columns
    sites.push([cx, cz, R + 3]);
    const stood = [];
    for (let i = gap; i < n; i++) { const a = (i / n) * Math.PI * 2, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; stood.push([x, z, column(x, z, sawn ? 1.1 : 4.4, { capital: !sawn, yaw: a, sawn })]); }
    if (!sawn) strung(stood, gap === 0, n >= 14 ? 2 : 1);
    const py = drawnY(cx, cz) - 0.3;
    blocks.push({ x: cx, y: py, z: cz, q: qY(0.2), s: S(2.6, 0.7, 2.6), color: pick(stoneTones) });
    blocks.push({ x: cx, y: py - 0.05, z: cz, q: qY(0.2), s: S(3.5, 0.4, 3.5), color: stoneLike(dpick(stoneTones)) });
    paveRing(cx, cz, 2.9, 1.0); if (R > 5) paveRing(cx, cz, R - 1.5, 1.25);
    if (sawn) { shardsAt(cx, cz, R + 2, 8, dpick(stoneTones)); rubbleAt(cx, cz, R + 0.8, R + 3, 5); }
    colliders.push({ x: cx, z: cz, r: 1.6, top: py + 1.1 });
    if (carved) coils.push({ x: cx, y: py + 0.86, z: cz, q: qY(rand() * 6), s: S(sawn ? 0.8 : 1.3), color: sawn ? pick(stoneTones) : district });
    return R;
  }
  // a low ring of kerb stones where a swarm was kept
  function pen(cx, cz, r) { L.begin('pen', { x: cx, z: cz }, { fields: { r: r2(r) } }); pen0(cx, cz, r); L.end(); }
  function pen0(cx, cz, r) { for (let i = 0; i < 12; i++) { if (i === 0) continue; const a = (i / 12) * Math.PI * 2, x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r; blocks.push({ x, y: drawnY(x, z) - 0.15, z, q: qY(a), s: S(0.9, 0.5, 0.4), color: pick(stoneTones) }); }
    for (const a of [-0.3, 0.3]) { const x = cx + Math.sin(a) * r, z = cz + Math.cos(a) * r, y = drawnY(x, z) - 0.15; drums.push({ x, y, z, q: qY(0), s: S(0.34, 1.05, 0.34), color: dpick(stoneTones) }); blocks.push({ x, y: y + 1.05, z, q: qY(a), s: S(0.46, 0.1, 0.46), color: district }); }
    flagAt(cx, cz + r + 0.9, 1.1, 0); flagAt(cx + dr(-0.3, 0.3), cz + r + 2.0, 0.9); }
  // a round house wall with a doorway, and the small hoops the young swam through beside it
  function house(cx, cz, kids) { L.begin('house', { x: cx, z: cz }, { fields: { kids } }); house0(cx, cz, kids); L.end(); }
  function house0(cx, cz, kids) {
    for (let i = 1; i < 9; i++) { const a = (i / 9) * Math.PI * 2, x = cx + Math.sin(a) * 2.2, z = cz + Math.cos(a) * 2.2; blocks.push({ x, y: drawnY(x, z) - 0.2, z, q: qY(a), s: S(1.3, 1.0, 0.45), color: pick(stoneTones) }); }
    for (let i = 3; i < 7; i++) if (drand() < 0.7) { const a = ((i + 0.5) / 9) * Math.PI * 2, x = cx + Math.sin(a) * 2.2, z = cz + Math.cos(a) * 2.2; blocks.push({ x, y: drawnY(x, z) + 0.8, z, q: qY(a + dr(-0.05, 0.05)), s: S(dr(0.9, 1.25), dr(0.5, 0.8), 0.42), color: stoneLike(dpick(stoneTones)) }); }
    { let t = 0; for (const a of [-0.36, 0.36]) { const x = cx + Math.sin(a) * 2.25, z = cz + Math.cos(a) * 2.25, y = drawnY(x, z) - 0.2; drums.push({ x, y, z, q: qY(0), s: S(0.3, 1.6, 0.3), color: dpick(stoneTones) }); t = Math.max(t, y + 1.6); }
      blocks.push({ x: cx, y: t, z: cz + 2.25, q: qY(Math.PI / 2), s: S(0.36, 0.2, 2.1), color: district }); flagAt(cx, cz + 2.4, 1.3, 0); flagAt(cx + dr(-0.2, 0.2), cz + 3.5, 1.0); }
    for (let i = 0; i < 4; i++) { const a = drand() * 6.28, d = dr(0, 1.2); flagAt(cx + Math.sin(a) * d, cz + Math.cos(a) * d, 0.9); }
    for (let i = 0; i < 2; i++) { const a = dr(1.2, 5.1), d = 3.0 + dr(0, 0.5); jarAt(cx + Math.sin(a) * d, cz + Math.cos(a) * d); }
    colliders.push({ x: cx, z: cz, r: 2.3, top: drawnY(cx, cz) + 1.5 });
    for (let i = 0; i < kids; i++) hoop(cx + rr(2.8, 4.2) * (i % 2 ? 1 : -1), cz + rr(-2, 2), rr(0.75, 1));
  }
  // a narrow stall: two short posts and a low lintel, where a citizen held still to be shorn
  function stall(x, z, yaw) { L.begin('stall', { x, z, yaw }); stall0(x, z, yaw); L.end(); }
  function stall0(x, z, yaw) {
    const nx = Math.cos(yaw) * 0.75, nz = -Math.sin(yaw) * 0.75;
    const t = Math.max(post(x - nx, z - nz, 1.9, 0.3), post(x + nx, z + nz, 1.9, 0.3));
    blocks.push({ x, y: t, z, q: qY(yaw + Math.PI / 2), s: S(0.6, 0.3, 2.3), color: district });
    flagAt(x, z, 1.5, yaw); flagAt(x + Math.sin(yaw) * 1.5, z + Math.cos(yaw) * 1.5, 1.1, yaw); shardsAt(x, z, 1.6, 3, district);
    spots.biters.push([x + Math.sin(yaw) * 1.6, z + Math.cos(yaw) * 1.6]);
  }
  // a stone table with the day's takings on it
  function table(x, z, size, stack, role = 'stall') { L.begin('table', { x, z }, { fields: { size: r2(size), stack, ...(role !== 'stall' ? { role } : {}) } }); table0(x, z, size, stack, role); L.end(); }
  function table0(x, z, size, stack, role = 'stall') { const y = drawnY(x, z) - 0.1, c0 = pick(stoneTones), yaw = rand(), c1 = pick(stoneTones); // (drawn in the order they always were)
    colliders.push({ x, z, r: size, top: y + 1 });
    if (role === 'stall') { drums.push({ x, y, z, q: qY(0), s: S(0.5, 0.75, 0.5), color: c0 }, { x, y: y + 0.75, z, q: qY(yaw), s: S(size * 2, 0.16, size * 2), color: c1 }); discSpots.push({ k: 'table', x, z, y: y + 0.915, r: size }); /* (the slab is laid from y + 0.75, 0.16 thick) */ coinStack(x, y + 0.96, z, stack); }
    else { // what is left of a market table nobody keeps (the sand flat's, SANDTABLE; George, 28 Nov: four alike, and only one of them trades, confused). The same
      // numbers are drawn as for a whole one, so nothing laid after it moves; where its pieces lie comes from where it stands (no number drawn)
      const T = SANDTABLE, h = (k) => { const v = Math.sin(x * 12.9898 + z * 78.233 + k * 37.719) * 43758.5453; return v - Math.floor(v); }, a = h(1) * 6.28, ux = Math.sin(a), uz = Math.cos(a), n0 = coins.length;
      coinStack(x, y + 0.96, z, stack); // (its numbers drawn; the coins are then laid where this table's story puts them)
      if (role === 'fallen') { // the leg snapped short and leaning, the top slid off it onto the sand on one side, its far edge sunk
        const F = T.fallen, sx = x + ux * size * F.slide, sz = z + uz * size * F.slide;
        drums.push({ x: x - ux * 0.08, y: y - 0.05, z: z - uz * 0.08, q: qY(a, F.lean, 0), s: S(0.5, F.stump, 0.5), color: c0 }, { x: sx, y: drawnNow(sx, sz) - F.sink, z: sz, q: qY(a, F.tilt, 0), s: S(size * 2, 0.16, size * 2), color: c1 });
        discSpots.push({ k: 'table', x: sx, z: sz, y: drawnNow(sx, sz) + 0.02, r: size * 1.3 }); // its discs lie on the sand where its top came down
        for (let i = n0; i < coins.length; i++) { const k = i - n0, b = a + 1.2 + k * 2.1 + h(10 + k), d = size * (0.9 + 0.5 * h(20 + k)), cx = x + Math.sin(b) * d, cz = z + Math.cos(b) * d; Object.assign(coins[i], { x: cx, y: drawnNow(cx, cz) + 0.02, z: cz, q: qY(b, 0.15 * h(30 + k), 0.15 * h(40 + k)) }); } // spilled, lying flat
      } else { // overgrown, or bare: whole, but its coins long gone into the sand at its foot; sandflat.js lays what has grown on it, or what uses it now
        drums.push({ x, y, z, q: qY(0), s: S(0.5, 0.75, 0.5), color: c0 }, { x, y: y + 0.75, z, q: qY(yaw), s: S(size * 2, 0.16, size * 2), color: c1 }); discSpots.push({ k: 'table', x, z, y: y + 0.915, r: size });
        for (let i = n0; i < coins.length; i++) { const k = i - n0, b = a + k * 2.4, d = 0.55 + 0.25 * h(50 + k), cx = x + Math.sin(b) * d, cz = z + Math.cos(b) * d; Object.assign(coins[i], { x: cx, y: drawnNow(cx, cz) + 0.1 - T.buried, z: cz, q: qY(b, 1.2, 0.4 * h(60 + k)) }); } // sunk on edge in the sand under it
      }
    }
    { const a = drand() * 6.28; jarAt(x + Math.sin(a) * (size + 0.6), z + Math.cos(a) * (size + 0.6)); shardsAt(x, z, size + 1.2, 3); } }
  const along = (d, side = 0) => { const [x, z] = polar(goalAngle, d); return [x + Math.cos(goalAngle) * side, z - Math.sin(goalAngle) * side]; }; // a point on the way to the goal
  const goalDist = Math.hypot(goal.x - SPAWN.x, goal.z - SPAWN.z);

  const builders = {
    gate(cx, cz) { // a long gateway to swim through
      const yaw = rr(0, 3);
      sites.push([cx, cz, 16]);
      const dx = Math.sin(yaw), dz = Math.cos(yaw), nx = Math.cos(yaw), nz = -Math.sin(yaw);
      for (let i = -2; i <= 2; i++) {
        const ax = cx + dx * i * 6.5 - nx * 3.6, az = cz + dz * i * 6.5 - nz * 3.6, bx = ax + nx * 7.2, bz = az + nz * 7.2;
        if (i === 1) { column(ax, az, 2.2, { capital: false, yaw }); column(bx, bz, 5.6, { yaw }); fallen(ax + 1.5, az + 1, 4.2, yaw + 1.9); continue; }
        const ta = column(ax, az, 5.6, { yaw }), tb = column(bx, bz, 5.6, { yaw });
        lintel(ax, az, bx, bz, Math.max(ta, tb));
      }
      paveRoad(cx - dx * 15, cz - dz * 15, cx + dx * 15, cz + dz * 15, 1.3, 1.3);
    },
    remains(cx, cz) { // scattered stumps and fallen shafts
      sites.push([cx, cz, 12]);
      for (let i = 0; i < 6; i++) {
        const a = rand() * 6.28, d = rr(2, 10), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
        if (i < 3) column(x, z, rr(1.5, 5.5), { capital: i === 0 }); else fallen(x, z, rr(3, 5), rand() * 6.28);
      }
      rubbleAt(cx, cz, 2, 11, 9); for (let i = 0; i < 7; i++) { const a = drand() * 6.28, d = dr(1, 9); flagAt(cx + Math.sin(a) * d, cz + Math.cos(a) * d, dr(0.9, 1.4)); } jarAt(cx + dr(-4, 4), cz + dr(-4, 4), 'broken');
    },
    arch(cx, cz) { // a lone arch
      sites.push([cx, cz, 8]);
      const yaw = rr(0, 3), bx = cx + Math.sin(yaw) * 6, bz = cz + Math.cos(yaw) * 6;
      const t1 = column(cx, cz, 5.4, { yaw }), t2 = column(bx, bz, 5.4, { yaw });
      lintel(cx, cz, bx, bz, Math.max(t1, t2));
      paveRoad(cx + Math.cos(yaw) * 4 + Math.sin(yaw) * 3, cz - Math.sin(yaw) * 4 + Math.cos(yaw) * 3, cx - Math.cos(yaw) * 4 + Math.sin(yaw) * 3, cz + Math.sin(yaw) * 4 + Math.cos(yaw) * 3, 1.2, 1.2);
    },
  };
  // --- what each era left behind (see the plot document: the dive is their history)
  const teaseAt = polar(goalAngle + 0.5, 26); // where the great swarm is kept, in the first band
  if (floor === 0) { // The Gardens: plenty, long bodies, heroes honoured by size, children
    zone('start-ring'); heroRing(SPAWN.x + 8, SPAWN.z - 14, 12); // a minor hero, barely longer than the player starts
    zone('great-ring'); heroRing(teaseAt[0], teaseAt[1], 26); // the greatest, with the great swarm still circling inside
    zone('far-ring'); { const [x, z] = polar(goalAngle + 2.6, 34); heroRing(x, z, 20); }
    zone('kelp-field'); { const [fx, fz] = polar(goalAngle - 1.1, 22); L.begin('kelp-field', { x: fx, z: fz }, { fixed: true }); sites.push([fx, fz, 11]); // a kelp field, planted in rows
      spots.kelpRows = []; for (let r = 0; r < 5; r++) for (let c = 0; c < 8; c++) spots.kelpRows.push([fx + (c - 3.5) * 2.1, fz + (r - 2) * 2.6]); L.end({ rows: 5, cols: 8 }); }
    zone('houses'); for (let i = 0; i < 4; i++) { const [x, z] = polar(goalAngle - 1.9 - i * 0.28, 15 + (i % 2) * 6); L.begin('house', { x, z }, { fields: { kids: 2 } }); sites.push([x, z, 5]); house0(x, z, 2); L.end(); }
    zone('fallen'); for (let i = 0; i < 5; i++) fallen(...polar(rand() * 6.28, rr(18, 60)), rr(3, 5), rand() * 6.28);
  } else if (floor === 1) { // The Market: payment was the tail, and the lines from above collected it
    zone('arcade'); for (let d = 10, i = 0; d < goalDist - 13; d += 7.5, i++) { // the arcade road from well to well
      const [ax, az] = along(d, -3.4), [bx, bz] = along(d, 3.4);
      L.begin('arcade', { x: along(d)[0], z: along(d)[1], yaw: goalAngle }); sites.push([...along(d), 6]);
      lintel(ax, az, bx, bz, Math.max(column(ax, az, 4.4, { yaw: goalAngle }), column(bx, bz, 4.4, { yaw: goalAngle })), 0.6, i % 2 === 0);
      const [tx, tz] = along(d + 3.7, i % 2 ? 5.2 : -5.2);
      yield;
      table(tx, tz, 1.15 - i * 0.12, 2 + i * 2); // further along the road the tables shrink and the coin stacks grow
      L.end();
    }
    yield;
    paveRoad(...along(8), ...along(goalDist - 12), 1.25, 1.2); // the road itself, worn through in places
    zone('measuring-posts'); { const [px, pz] = polar(goalAngle - 0.75, 22); L.begin('measuring-posts', { x: px, z: pz, yaw: goalAngle }); sites.push([px, pz, 9]); // the measuring posts, shortest to tallest
      for (let i = 0; i < 9; i++) { const x = px + (i - 4) * 1.5 * Math.cos(goalAngle), z = pz - (i - 4) * 1.5 * Math.sin(goalAngle), t = post(x, z, 0.6 + i * 0.5, 0.24);
        for (let k = 0.5; k < 0.5 + i * 0.5; k += 0.5) bases.push({ x, y: t - k, z, q: qY(0), s: S(0.47, 0.3, 0.47), color: k % 1 ? dpick(stoneTones) : district }); // a notch at every half length
        flagAt(x, z + 0.9, 0.9); } L.end(); }
    zone('paying-floor'); { const [cx, cz] = polar(goalAngle + 0.95, 30); L.begin('paying-floor', { x: cx, z: cz }); sites.push([cx, cz, 10]); slab(cx, cz, 6.6, pick(stoneTones), 0.0); // the paying floor, a marked circle under each line
      for (let i = 0; i < 7; i++) { const a = (i / 6) * Math.PI * 2, x = i === 6 ? cx : cx + Math.sin(a) * 4.4, z = i === 6 ? cz : cz + Math.cos(a) * 4.4; slab(x, z, 1.1, district, 0.06); spots.hooks.push([x, z]); } L.end(); }
    zone('stalls'); for (let i = 0; i < 4; i++) { const [x, z] = along(14 + i * 9, i % 2 ? -9 : 9), yw = goalAngle + (i % 2 ? Math.PI / 2 : -Math.PI / 2); L.begin('stall', { x, z, yaw: yw }); sites.push([x, z, 3]); stall0(x, z, yw); L.end(); }
    yield;
    zone('hero-ring'); { const [x, z] = polar(goalAngle + 2.4, 36); heroRing(x, z, 18); }
  } else if (floor === 2) { // The Lamp Streets: the light failed, faith turned downward
    yield;
    zone('plinths'); for (let d = 9, i = 0; d < goalDist - 12; d += 8, i++) for (const side of [-4.2, 4.2]) { // an avenue of lamp plinths, some still occupied
      const [x, z] = along(d, side), y = drawnY(x, z) - 0.2;
      L.begin('plinth', { x, z, yaw: goalAngle }); sites.push([x, z, 2.5]);
      blocks.push({ x, y, z, q: qY(goalAngle), s: S(1.3, 1.5, 1.3), color: pick(stoneTones) }, { x, y: y + 1.5, z, q: qY(goalAngle), s: S(1.6, 0.2, 1.6), color: district });
      colliders.push({ x, z, r: 1, top: y + 1.9 });
      const taken = (i + (side > 0 ? 1 : 0)) % 3 === 0; // the lamp housing: four posts and a roof, or what an angler has left of it
      for (let k = 0; k < 4; k++) { if (taken && k % 2) continue; const a = goalAngle + Math.PI / 4 + k * Math.PI / 2; blocks.push({ x: x + Math.sin(a) * 0.62, y: y + 1.7, z: z + Math.cos(a) * 0.62, q: qY(goalAngle), s: S(0.13, taken ? dr(0.2, 0.5) : 0.62, 0.13), color: dpick(stoneTones) }); }
      if (!taken) { blocks.push({ x, y: y + 2.32, z, q: qY(goalAngle), s: S(1.25, 0.12, 1.25), color: district }); blocks.push({ x, y: y + 2.44, z, q: qY(goalAngle + Math.PI / 4), s: S(0.6, 0.16, 0.6), color: dpick(stoneTones) }); if (drand() < 0.5) grownBulbs.push({ x, y: y + 1.7, z, q: qY(0), s: S(1, 0.42, 1) }); }
      else shardsAt(x, z, 1.8, 4, dpick(stoneTones));
      flagAt(x + Math.cos(goalAngle) * (side > 0 ? -1.3 : 1.3), z - Math.sin(goalAngle) * (side > 0 ? -1.3 : 1.3), 1.2);
      if (taken) spots.anglers.push([x, z, y + 2.9]);
      L.end({ taken });
    }
    zone('lamp-temple'); { const [cx, cz] = polar(goalAngle + 1.25, 30); // the temple: rings within rings round a pillar wrapped in a coil
      L.begin('lamp-temple', { x: cx, z: cz }); sites.push([cx, cz, 12]);
      for (const [n, R, h] of [[14, 9.5, 4.2], [9, 6, 3.2], [5, 3, 2.3]]) { const stood = []; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + R, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R; stood.push([x, z, column(x, z, h, { yaw: a })]); } if (n === 14) strung(stood, true, 3); }
      const top = post(cx, cz, 5.5, 0.45);
      for (let i = 0; i < 6; i++) coils.push({ x: cx, y: top - 5.2 + i * 0.9, z: cz, q: qY(i * 1.1), s: S(1.05), color: district });
      coinHeap(cx, cz, 2.6, 26); paveRing(cx, cz, 4.5, 1.2); paveRing(cx, cz, 7.7, 1.3); for (let i = 0; i < 4; i++) { const a = drand() * 6.28; jarAt(cx + Math.sin(a) * 1.6, cz + Math.cos(a) * 1.6); } L.end(); }
    zone('well-heap'); coinHeap(goal.x, goal.z, 9, 70); // tails given to the well
    zone('glow-rows'); spots.glowRows = []; { const [gx2, gz2] = polar(goalAngle - 1.0, 20); L.begin('glow-rows', { x: gx2, z: gz2 }, { fixed: true }); sites.push([gx2, gz2, 9]); for (let r = 0; r < 3; r++) for (let c = 0; c < 9; c++) spots.glowRows.push([gx2 + (c - 4) * 1.6, gz2 + (r - 1) * 2.2]); L.end({ rows: 3, cols: 9 }); }
    zone('broken-ring'); { const [x, z] = polar(goalAngle + 2.7, 34); heroRing(x, z, 14, { gap: 2 }); } // a broken ring: the unfinished, the dead
  } else if (floor === 3) { // The Narrowing: length taxed, then capped, then gone
    zone('sawn-rings'); { const [x, z] = polar(goalAngle + 0.9, 28); heroRing(x, z, 20, { sawn: true }); } // monuments sawn down to equal stumps
    { const [x, z] = polar(goalAngle - 1.0, 30); heroRing(x, z, 16, { sawn: true, gap: 3 }); }
    zone('stall-halls'); for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) { const [x, z] = along(16 + i * 3.2, r ? 6 : -6), yw = goalAngle + (r ? -Math.PI / 2 : Math.PI / 2); L.begin('stall', { x, z, yaw: yw }, { id: `hall-stall-${r * 6 + i + 1}` }); sites.push([x, z, 2]); stall0(x, z, yw); L.end(); } // halls of stalls
    zone('gate-wall'); for (let i = 0; i < 9; i++) { const [x, z] = along(goalDist - 20, (i - 4) * 3.1); L.begin('stall', { x, z, yaw: goalAngle }, { id: `gate-stall-${i + 1}` }); sites.push([x, z, 2]); stall0(x, z, goalAngle); L.end(); } // a wall of gates too small for a long body
    zone('hoop-stacks'); for (let i = 0; i < 4; i++) { const [x, z] = polar(goalAngle + 2.2 + i * 0.5, rr(16, 30)); L.begin('hoop-stack', { x, z }); sites.push([x, z, 3]); for (let k = 0; k < 7; k++) hoops.push({ x: x + rr(-0.1, 0.1), y: drawnY(x, z) + 0.05 + k * 0.1, z: z + rr(-0.1, 0.1), q: qY(rand() * 6, Math.PI / 2), s: S(0.8), color: pick(stoneTones) }); L.end(); } // hoops never used, stacked
    zone('stump-rings'); for (let i = 0; i < 4; i++) { const [x, z] = polar(rand() * 6.28, rr(24, 55)); if (clearNow(x, z, 6)) heroRing(x, z, 8, { sawn: true, gap: 2, carved: false, id: `stump-ring-${i + 1}` }); }
    zone('well-heap'); coinHeap(goal.x, goal.z, 8, 40);
  } else { // Ryūgū: no houses, no pens; what is left is coin, and a marked floor
    zone('hall-floor'); slab(hall.x, hall.z, 3.4, district, 0.03);
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; slab(hall.x + Math.sin(a) * 10.5, hall.z + Math.cos(a) * 10.5, 0.8, pick(stoneTones), 0.03); }
    zone('coin-heaps'); for (let d = 14; d < goalDist - 10; d += 9) { const [x, z] = along(d, rr(-7, 7)); L.begin('coin-heap', { x, z }); coinHeap(x, z, 2.2, 18); L.end(); }
    zone('stump-rings'); for (let i = 0; i < 3; i++) { const [x, z] = polar(goalAngle + 1.6 + i * 1.1, rr(22, 40)); if (clearNow(x, z, 5)) heroRing(x, z, 8, { sawn: true, gap: 3, carved: false, id: `stump-ring-${i + 1}` }); }
  }
  // Great sealed jars. A dash breaks one open; what was put by in it comes out.
  const urns = [];
  L.register(urns, 'obj'); // (a great jar's solid is in the solids, moved with them)
  const urnAt = (x, z, size, prize, id = null) => { const f = L.begin('great-jar', { x, z }, { id, fields: { size: r2(size), prize } }), want = band?.things?.find((t) => t.id === f.id); // (a frozen jar keeps its size: the dressing's run of numbers that drew it can be moved by the nursery)
    const u = urnAt0(x, z, want?.size && Math.abs(want.size - size) > 0.006 ? want.size : size, prize); L.end(); return u; };
  const urnAt0 = (x, z, size, prize) => { const y = drawnY(x, z) - 0.06, col = { x, z, r: 0.36 * size, top: y + size }; if (shape) col.lift = drawnY(x, z) - drawnBuilt(x, z); colliders.push(col); const u = { x, y, z, size, r: 0.42 * size, prize, broken: false, col, color: clay(), mesh: null }; urns.push(u); for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; flagAt(x + Math.sin(a) * 0.5 * size, z + Math.cos(a) * 0.5 * size, 0.9); } return u; };
  // The nursery: where the young of the Long Ones were taught, and where a first dive begins. A paved way runs out from
  // the start: three hoops to swim through, a pen with one small swarm, two more small pens with a bigger one beyond them
  // (which cannot be taken until the small ones are eaten), and a sealed jar across the way, where the way ends.
  // It runs off to the side, a quarter turn and a little more from the line to the rift (`NURSE_TURN`). It used to run almost at the rift, and a new
  // player finishing the lessons had the Keeper in plain view, a few metres from waking it (George: 'the crab should be far away from the spawn').
  // The turn was chosen by measuring: every piece of it is at least 75 m from the middle of the Keeper's ground, across the band's edge too (the jar
  // about 94, the nearest pen about 81), it crosses none of the quiet side's places, the bloom water or the rings by the start, and from the jar
  // the player looks out over open home water with swarms about. Turned the other way it would run into the kelp forest.
  let nurse = nursery && floor === 0 && !lateNursery ? { dir: goalAngle + NURSE_TURN, hoops: [], keep: {}, rooms: [], sites: 0 } : null;
  // (freeze) laid where it always was, before the ruins; on a frozen first band it is laid over the band as the file has it (`lateNursery`, after
  // the landmark, below), its stones drawn from a run of their own: the band is then the same band with or without it, and only the nursery is added
  function layNursery() {
    L.begin('nursery', { x: SPAWN.x, z: SPAWN.z, yaw: nurse.dir }, { id: 'nursery', fixed: true });
    const A = nurse.dir, ux = Math.sin(A), uz = Math.cos(A), nx = Math.cos(A), nz = -Math.sin(A), NH = NURSERY.hoops;
    const P = (d, side = 0) => [SPAWN.x + ux * (d + 4.5) + nx * side, SPAWN.z + uz * (d + 4.5) + nz * side]; // measured from where the head is when the dive begins, a body's length out from the start
    for (let d = 0; d <= 48; d += 6) sites.push([...P(d), 8.5, 'nursery']); // (tagged: no jar of food is set down on the way, world's end)
    // the hoops' heights: where a fish that only steers comes to each (the bed as meant, `height`, as the fish swims over it; nothing drawn is asked)
    const reach = (y, [ax, az], [bx, bz]) => { for (let k = 0; k <= 24; k++) { const x = ax + (bx - ax) * (k / 24), z = az + (bz - az) * (k / 24); y = Math.max(y, height(x, z) + NH.clear); } return y; };
    const spots = NH.at.map((d, i) => P(d, NH.side[i])), beds = spots.map(([x, z]) => drawnY(x, z)); // (drawnY asked at the same places, in the same order, as before)
    const y0 = Math.max(reach(height(SPAWN.x, SPAWN.z) + START_LIFT, [SPAWN.x, SPAWN.z], spots[0]), beds[0] + NH.lift[0]);
    let y1 = Math.max(beds[1] + NH.lift[1], reach(y0, spots[0], spots[1]) + NH.need, beds[2] + NH.lift[0] + NH.need);
    const y2 = Math.max(beds[2] + NH.lift[0], Math.min(beds[2] + NH.lift[2], reach(y1, spots[1], spots[2]) - NH.need));
    [y0, y1, y2].forEach((y, i) => {
      const [x, z] = spots[i], R = NH.R;
      for (const sg of [-1, 1]) { const px = x + nx * sg * (R + 0.2), pz = z + nz * sg * (R + 0.2), py = drawnY(px, pz) - 0.2; drums.push({ x: px, y: py, z: pz, q: qY(A), s: S(0.42, y - py, 0.42), color: pick(stoneTones) }); bases.push({ x: px, y: py + 0.15, z: pz, q: qY(A), s: S(0.75, 0.8, 0.75), color: dpick(stoneTones) }); blocks.push({ x: px, y, z: pz, q: qY(A), s: S(0.56, 0.12, 0.56), color: district }); colliders.push({ x: px, z: pz, r: 0.4, top: y + 0.2, thing: 'b1.nursery' }); }
      nurse.hoops.push({ x, y, z, r: R, ux, uz, mesh: null });
    });
    // one small swarm in a pen; a second small one beyond it; and, beyond that, a middling one too big to take until both small ones are eaten
    nurse.keep[0] = P(26.5); nurse.keep[1] = P(33.5, 5.2); nurse.keep[5] = P(41.5);
    // the water each is looped in is the lesson's: claimed (nothing laid after it stands there) and kept (the natural dressing gives way, below)
    for (const [i, [x, z]] of Object.entries(nurse.keep)) { const r = SWARMS[i === '5' ? 'm' : 's'].r * 2.6 + 1.1 + NURSERY.room; nurse.rooms.push({ x, z, r, i: +i }); sites.push([x, z, r, 'nursery']); }
    nurse.sites = sites.length - 1; // (landmarks.js reads past the nursery's claims by this count)
    { // what the town laid there before the nursery was claimed (a fallen column across a pen, in about one world in twelve) is taken away: the lesson's things win
      const inRoom = (x, z, pad) => nurse.rooms.some((o) => !farFrom(x, z, o.x, o.z, o.r + pad));
      for (const l of [blocks, bases, shafts, shaftEnds, stumps, echini, rubbles, shards, jars, jarsBroken, drums, coins, coils, chimeSets, discSpots]) for (let i = l.length; i--;) if (inRoom(l[i].x, l[i].z, 0.6)) l.splice(i, 1);
      for (const g of grownFingers) if (inRoom(g.x, g.z, 0.4)) g.gone = true;
      for (let i = colliders.length; i--;) if (inRoom(colliders[i].x, colliders[i].z, colliders[i].r)) colliders.splice(i, 1); }
    keeps.push((x, z) => nurse.rooms.every((o) => farFrom(x, z, o.x, o.z, o.r + 2))); // (+2: what stands just outside reaches in)
    { const [x, z] = P(26.5, 3.6), y = drawnY(x, z) - 0.2; blocks.push({ x, y, z, q: qY(A), s: S(1.3, 0.7, 1.3), color: pick(stoneTones) }); coils.push({ x, y: y + 0.86, z, q: qY(A), s: S(0.62), color: district }); } // the lesson, carved: a body closed round a swarm
    nurse.jar = urnAt(...P(49), 2.7, 'shell');
    paveRoad(...P(-3), ...P(47), 1.2, 1.2); // and no further: past the jar nothing leads anywhere, and the rest of the sea is the player's to find
      L.end({ optional: 'nursery' });
  }
  zone('nursery'); if (nurse) layNursery();
  yield;
  F.ruins.forEach((kind, i) => {
    zone(`ruin-${i + 1}`); // (named by its slot, built or not: a ruin that finds no ground renames none after it)
    if (!builders[kind]) return; // 'ring' has none (see FLOORS), and draws nothing
    for (let tries = 0; tries < 12; tries++) { const [x, z] = polar(rr(0, 6.28), rr(30, 60)); if (clearNow(x, z, 16)) { L.begin('ruin', { x, z }, { id: `ruin-${i + 1}`, fields: { builder: kind } }); builders[kind](x, z); L.end(); break; } }
  });

  // the rift's middle, where people came to it: old stones along both edges, a pillar at either side of the mouth, a pale beam rising out of it
  yield;
  const beacons = [];
  const beaconMat = mat(new THREE.MeshBasicMaterial({ map: G.beam, color: last ? '#ffd9a0' : '#bfe9ff', transparent: true, opacity: last ? 0.5 : 0.34, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
  const portal = { mesh: null, level: 1 }; // level dims the gate's light: the Sum puts it out when it wakes
  zone(last ? 'palace-gate' : 'rift-works');
  if (!last) {
    L.begin('rift-works', { x: goal.x, z: goal.z, yaw: goalAngle }, { id: 'rift-works', fixed: true }); // (the rift is cut in the bed: its stones go with it, and are not moved by hand)
    const { nx, nz, tx, tz } = rift, yawT = goalAngle, yawN = goalAngle - Math.PI / 2; // a block turned to lie along the rift, or across it
    const at = (u, a) => { const k = a + riftMid(u); return [goal.x + tx * u + nx * k, goal.z + tz * u + nz * k]; }; // u metres along the rift from its middle, a metres across it
    // a curb along both edges, capped in the district's colour, with gaps to swim in through, and bollards on it
    for (const side of [-1, 1]) for (let i = -6; i <= 6; i++) {
      if (i === 0 || Math.abs(i) === 4) continue;
      const u = i * 2.5, [x, z] = at(u, side * (riftW(u) + 0.7)), y = drawnY(x, z) - 0.15;
      blocks.push({ x, y, z, q: qY(yawT), s: S(2.3, 0.8, 0.8), color: pick(stoneTones) }, { x, y: y + 0.8, z, q: qY(yawT), s: S(2.45, 0.16, 0.95), color: district });
      colliders.push({ x, z, r: 0.85, top: y + 1.0 });
      if (Math.abs(i) % 3 === 2) { drums.push({ x, y: y + 0.96, z, q: qY(yawT), s: S(0.4, 0.5, 0.4), color: dpick(stoneTones) }); blocks.push({ x, y: y + 1.46, z, q: qY(yawT), s: S(0.5, 0.1, 0.5), color: district }); if (floor >= 2) grownBulbs.push({ x, y: y + 1.56, z, q: qY(0), s: S(1, 0.3, 1) }); } // lamps on them once it is dark
    }
    // a row of columns behind each curb, and paving between
    for (const side of [-1, 1]) for (const [u, tall] of [[-17, 0], [-11, 1], [-5, 0], [5, 1], [11, 0], [17, 1]]) {
      yield;
      const [x, z] = at(u, side * (riftW(u) + 3.3)), big = (side > 0) === !!tall;
      yield;
      column(x, z, big ? rr(2.6, 3.6) : rr(1.2, 2.2), { capital: big, yaw: yawT });
    }
    for (const side of [-1, 1]) for (let u = -19; u <= 19; u += 1.4) for (const out of [1.95, 4.6]) if (drand() > (out > 2 ? 0.32 : 0.12)) { const [x, z] = at(u, side * (riftW(u) + out)); flagAt(x, z, out > 2 ? 1.4 : 1.25, yawT + dr(-0.15, 0.15)); }
    // steps let into the near wall, going down into the dark
    // Each is set into the wall where the wall is at that step's own height, a third of it in the rock, so that none of them hangs clear of it.
    { const inv = (t) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(t, 0, 1)) / 3); // smooth(), the other way round
      for (let i = 0; i < 15; i++) {
        const down = 0.25 + i * 0.66, face = rift.ledge + (rift.wall - rift.ledge) * inv(down / (rift.deep - rift.step)); // how far in from the rift's line the wall's face is, that far below the ledge
        const u = -10 + i * 1.25, [x, z] = at(u, -(riftW(u) - face - 0.2));
        blocks.push({ x, y: rift.y - rift.step - down, z, q: qY(yawT), s: S(1.5, 0.2, 1.1), color: i % 5 === 4 ? district : stoneLike(dpick(stoneTones)) });
      } }
    { // a tall pillar on the ledge at either side of the mouth, to mark the rift's middle from far off. Nothing hangs between them: a ring there
      // looked like the nursery's hoops, which are for swimming through, and this is no place to be told to swim through anything
      const out = riftW(0) - rift.ledge + 0.9, [ax, az] = at(0, -out), [bx, bz] = at(0, out);
      column(ax, az, 8.4, { yaw: goalAngle }); column(bx, bz, 8.4, { yaw: goalAngle });
    }
    // further along, nobody tends it: what has broken off lies on the edge and on the ledges
    for (let u = -34; u <= 34; u += 3.5) for (const side of [-1, 1]) {
      if (Math.abs(u) > 19 && drand() < 0.75) { const [x, z] = at(u, side * (riftW(u) + dr(0.4, 1.6))); rubbleAt(x, z, 0.2, 1.5, 2 + Math.floor(drand() * 3)); }
      if (riftW(u) > rift.ledge + 0.5 && drand() < 0.5) { const [x, z] = at(u + dr(-1, 1), side * (riftW(u) - dr(2.2, 3.8))); rubbleAt(x, z, 0.1, 0.9, 2); }
    }
    for (let u = -31; u <= 31; u += 5.5) for (const side of [-1, 1]) if (riftW(u) > rift.ledge + 0.6) { const [x, z] = at(u, side * (riftW(u) - rift.ledge * 0.5)); discSpots.push({ k: 'ledge', x, z, y: null }); } // the ledges just inside the lip (its height is asked once the world is made: asking here would move the drawn bed's own making)
    const beam = add(new THREE.Mesh(new THREE.PlaneGeometry(7, 40), beaconMat));
    beam.position.set(goal.x, goal.y + 13, goal.z);
    beam.frustumCulled = false; beam.rotation.order = 'YXZ'; beam.rotation.z = Math.PI; // brightest where it leaves the pit
    beacons.push(beam);
    L.end();
  } else {
    // the palace gate: two great columns, a doubled lintel, lanterns leading up to it, light between the posts
    L.begin('palace-gate', { x: goal.x, z: goal.z, yaw: goalAngle }, { id: 'palace-gate', fixed: true });
    const yaw = goalAngle, nx = Math.cos(yaw), nz = -Math.sin(yaw), dx = Math.sin(yaw), dz = Math.cos(yaw);
    const ax = goal.x - nx * 4.2, az = goal.z - nz * 4.2, bx = goal.x + nx * 4.2, bz = goal.z + nz * 4.2;
    const top = Math.max(column(ax, az, 8.5, { yaw }), column(bx, bz, 8.5, { yaw }));
    lintel(ax - nx * 1.4, az - nz * 1.4, bx + nx * 1.4, bz + nz * 1.4, top, 0.8, false);
    lintel(ax, az, bx, bz, top - 2.1, 0.5);
    for (let i = 1; i <= 4; i++) for (const sgn of [-1, 1]) column(goal.x - dx * i * 6 + nx * sgn * 5, goal.z - dz * i * 6 + nz * sgn * 5, 2.4, { capital: true, yaw });
    const glowMat = mat(new THREE.MeshBasicMaterial({ map: G.glow, color: '#ffcf8a', transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    portal.mesh = add(new THREE.Mesh(new THREE.PlaneGeometry(9, 9), glowMat));
    portal.mesh.position.set(goal.x, goal.y + 4.6, goal.z);
    portal.mesh.rotation.y = yaw;
    portal.mesh.frustumCulled = false;
    const beam = add(new THREE.Mesh(new THREE.PlaneGeometry(10, 44), beaconMat));
    beam.position.set(goal.x, goal.y + 20, goal.z);
    beam.frustumCulled = false; beam.rotation.order = 'YXZ'; beam.rotation.z = Math.PI;
    beacons.push(beam);
    L.end();
    goal.y += 4.6;
  }

  // The 3rd band's basin claims its ground now that the band's ruins are built (KEEPER_BASIN): what is laid from here on from the third run of numbers
  // (puzzles, fragments, the cleaning station, the mural) keeps off it (`clearNow`); the natural dressing scattered after it is taken out where it stands
  // there (`keeps`, as for the bloom water: no stream of chance is asked for more); and it is claimed in `sites` once everything is scattered, so that the
  // hunters, the hooks, the Leeches and the octopus's garden, laid from the built world, keep off it too.
  if (keeperW && floor === KEEPER_BASIN.band) { basinClaim = [keeperW.x, keeperW.z, KEEPER_BASIN.claim]; keeps.push((x, z) => farFrom(x, z, keeperW.x, keeperW.z, KEEPER_BASIN.claim * 0.75)); }
  // ------------------------------------------------------------ body puzzles: three kinds, each one something only a long body can do,
  // each opening a cache. Nobody has to. Nothing is written by them: what must be done is shown by what moves when the fish begins to
  // do it. They are made of pieces the ruins already had, and placed from the third run of numbers, last of all, so that the rest of
  // the band stands where it did.
  //   capstan  a post with the carved coil for its head and a line to a lidded cist: swim round it and the head turns, the lid slides
  //   windows  four hoops in a row, as in the nursery: go through all of them in one pass and each lights as it is threaded
  //   vent     a chimney breathing silt, and its twin, capped: lie over the open one and the cap of the other is blown off
  yield;
  const PUZZLE = { food: [12, 16, 20, 24, 28], turns: 1.25, reach: 4.6, gap: 5.5, between: 6, plug: 1.5 };
  const puzzles = [];
  {
    const kerb = (x, z, r, n = 9) => { for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2, bx = x + Math.sin(a) * r, bz = z + Math.cos(a) * r; blocks.push({ x: bx, y: drawnY(bx, bz) - 0.15, z: bz, q: qY(a), s: S(0.74, 0.5, 0.36), color: stoneTones[i % stoneTones.length] }); } };
    // a post, as `post` makes one, but with nothing drawn from the runs of numbers the rest of the band is laid out by
    const stand = (x, z, h, r) => { const y = drawnY(x, z) - 0.2; bases.push({ x, y: y + 0.18, z, q: qY(0), s: S(r * 2.3, r * 2.2, r * 2.3), color: stoneTones[1 % stoneTones.length] }); drums.push({ x, y, z, q: qY(xr(0, 3)), s: S(r * 2, h, r * 2), color: stoneTones[0] }); colliders.push({ x, z, r: r + 0.25, top: y + h + 0.2 }); return y + h; };
    const flagsTo = (ax, az, bx, bz) => { const len = Math.hypot(bx - ax, bz - az); for (let d = 0.9; d < len - 0.6; d += 1.15) { const x = lerp(ax, bx, d / len) + xr(-0.1, 0.1), z = lerp(az, bz, d / len) + xr(-0.1, 0.1); flags.push({ x, y: drawnY(x, z) - 0.03, z, q: lie(x, z, Math.atan2(bx - ax, bz - az)), s: S(0.95, 0.1, 0.8), color: tint(stoneTones[0], '#7c9794', 0.35) }); } };
    // a cist: a ring of kerb stones with a round lid in the band's paint, and what was put by inside it
    const cist = (x, z) => { kerb(x, z, 1.05); const y = drawnY(x, z); for (let i = 0; i < 7; i++) { const a = xr(0, 6.28), d = xr(0, 0.6); coins.push({ x: x + Math.sin(a) * d, y: y + 0.05 + i * 0.03, z: z + Math.cos(a) * d, q: qY(xr(0, 6), xr(-0.5, 0.5), xr(-0.5, 0.5)), s: S(1), color: i % 2 ? '#e9dfc0' : district }); } return { x, y: y + 0.42, z, open: 0 }; };
    // somewhere clear for one: first beside the way to the well, where it will be come upon; failing that, anywhere in the band
    const spot = (pad) => { for (let t = 0; t < 260; t++) { const [x, z] = t < 90 ? along(xr(16, Math.max(goalDist - 16, 22)), (xrand() < 0.5 ? -1 : 1) * xr(9, 26)) : polar(xr(0, 6.28), xr(16, 66)); if (clearNow(x, z, pad) && puzzles.every((p) => farFrom(x, z, p.x, p.z, 15))) return [x, z]; } return null; };
    const kinds = last ? ['capstan', 'vent'] : ['capstan', 'windows', 'vent'];
    for (const kind of kinds) {
      zone(kind); yield;
      if (kind === 'capstan') {
        const at = spot(5.5); if (!at) continue; const [x, z] = at, a = xr(0, 6.28), cx = x + Math.sin(a) * 5.2, cz = z + Math.cos(a) * 5.2;
        L.begin('puzzle', { x, z }, { id: 'capstan', fields: { puzzle: 'capstan' } });
        const top = stand(x, z, 2.5, 0.34); kerb(x, z, 0.95, 7); flagsTo(x, z, cx, cz);
        blocks.push({ x: (x + cx) / 2, y: drawnY((x + cx) / 2, (z + cz) / 2) + 0.2, z: (z + cz) / 2, q: qY(a), s: S(0.06, 0.06, 5.2), color: '#4a4036' }); // the line from the capstan to the lid
        sites.push([x, z, 6.5, 'puzzle'], [cx, cz, 2.5, 'puzzle']);
        puzzles.push({ kind, x, z, y: top - 0.55, cache: cist(cx, cz), ax: Math.sin(a), az: Math.cos(a), turn: 0, was: null, done: false, k: 0, ring: { x, z, y: top - 0.55, left: 1, can: true, threat: 1, orbit: 2.0 } }); // `ring`: what the wrap keys go round, as they do a swarm
        L.obj(puzzles[puzzles.length - 1]); L.end({ cache: [r2(cx), r2(cz)] });
      } else if (kind === 'windows') {
        let made = null;
        for (let t = 0; t < 500 && !made; t++) { if ((t & 31) === 31) yield; const p = t < 180 ? along(xr(14, Math.max(goalDist - 14, 22)), (xrand() < 0.5 ? -1 : 1) * xr(8, 26)) : polar(xr(0, 6.28), xr(16, 66));
          const dir = t < 180 ? goalAngle + xr(-0.6, 0.6) : xr(0, 6.28), ux = Math.sin(dir), uz = Math.cos(dir), pts = [0, 1, 2, 3].map((k) => [p[0] + ux * k * PUZZLE.gap + Math.cos(dir) * Math.sin(k * 1.3) * 0.9, p[1] + uz * k * PUZZLE.gap - Math.sin(dir) * Math.sin(k * 1.3) * 0.9]);
          const end = [p[0] + ux * (3 * PUZZLE.gap + 4.2), p[1] + uz * (3 * PUZZLE.gap + 4.2)];
          if ([...pts, end].every(([hx, hz]) => clearNow(hx, hz, 2.7) && puzzles.every((q) => farFrom(hx, hz, q.x, q.z, 12)))) made = { dir, ux, uz, pts, end }; }
        if (!made) continue;
        const { dir, ux, uz, pts, end } = made, nx = Math.cos(dir), nz = -Math.sin(dir), R = 1.55;
        L.begin('puzzle', { x: pts[0][0], z: pts[0][1], yaw: dir }, { id: 'windows', fields: { puzzle: 'windows' } });
        const hoops4 = pts.map(([hx, hz], k) => { const y = drawnY(hx, hz) + 2.3 + 0.5 * Math.sin(k * 2.1 + 1);
          for (const sg of [-1, 1]) { const px = hx + nx * sg * (R + 0.2), pz = hz + nz * sg * (R + 0.2), py = drawnY(px, pz) - 0.2; drums.push({ x: px, y: py, z: pz, q: qY(dir), s: S(0.4, y - py, 0.4), color: stoneTones[k % stoneTones.length] }); bases.push({ x: px, y: py + 0.15, z: pz, q: qY(dir), s: S(0.72, 0.8, 0.72), color: stoneTones[(k + 1) % stoneTones.length] }); blocks.push({ x: px, y, z: pz, q: qY(dir), s: S(0.54, 0.12, 0.54), color: district }); colliders.push({ x: px, z: pz, r: 0.4, top: y + 0.2 }); }
          sites.push([hx, hz, 3, 'puzzle']); return { x: hx, y, z: hz, r: R, lit: 0, side: 0, mesh: null }; });
        flagsTo(pts[0][0] - ux * 2.5, pts[0][1] - uz * 2.5, end[0], end[1]); sites.push([end[0], end[1], 2.5, 'puzzle']);
        puzzles.push({ kind, x: pts[0][0], z: pts[0][1], y: hoops4[0].y, dir, ux, uz, hoops: hoops4, cache: cist(end[0], end[1]), next: -1, step: 0, timer: 0, done: false, k: 0 });
        L.obj(puzzles[puzzles.length - 1]); L.end({ hoops: pts.map(([a, b]) => [r2(a), r2(b)]), cache: [r2(end[0]), r2(end[1])] });
      } else {
        const at = spot(5.5); if (!at) continue; const [x, z] = at, a = xr(0, 6.28), bx = x + Math.sin(a) * 6, bz = z + Math.cos(a) * 6;
        L.begin('puzzle', { x, z }, { id: 'vent', fields: { puzzle: 'vent' } });
        const chimney = (vx, vz) => { const y = drawnY(vx, vz) - 0.2; bases.push({ x: vx, y: y + 0.12, z: vz, q: qY(a), s: S(1.5, 1.1, 1.5), color: stoneTones[1 % stoneTones.length] }); shafts.push({ x: vx, y: y + 0.3, z: vz, q: qY(a), s: S(1.3, 1.25, 1.3), color: stoneTones[0] }); drums.push({ x: vx, y: y + 1.5, z: vz, q: qY(a), s: S(0.84, 0.06, 0.84), color: '#1d2530' }); colliders.push({ x: vx, z: vz, r: 0.72, top: y + 1.56 }); return y + 1.56; };
        const topA = chimney(x, z), topB = chimney(bx, bz); flagsTo(x, z, bx, bz); kerb(bx, bz, 1.25, 8);
        sites.push([x, z, 4, 'puzzle'], [bx, bz, 4, 'puzzle']);
        puzzles.push({ kind, x, z, y: topA, cache: { x: bx, y: topB + 0.02, z: bz, open: 0, shell: true }, press: 0, puff: 0, done: false, k: 0 });
        L.obj(puzzles[puzzles.length - 1]); L.end({ cache: [r2(bx), r2(bz)] });
      }
    }
  }
  // Fragments of the ruins that can be hauled to the rift (main.js, `haul`): the top of a column, fallen, its slab still in the band's paint.
  // Two to a band, a good way from the rift, so that getting one there is a journey with the body tied up.
  zone('fragments'); const fragments = [], LIE = 0.45; // how far off the bed the middle of one is, lying on its side
  for (let i = 0, t = 0; i < 2 && t < 300; t++) { const [x, z] = t < 120 ? along(xr(12, Math.max(goalDist - 26, 16)), (xrand() < 0.5 ? -1 : 1) * xr(7, 22)) : polar(xr(0, 6.28), xr(14, 60));
    if (!clearNow(x, z, 2.5) || !farFrom(x, z, goal.x, goal.z, 24) || fragments.some((f) => !farFrom(x, z, f.x, f.z, 16)) || puzzles.some((p) => !farFrom(x, z, p.x, p.z, 7))) continue;
    L.begin('fragment', { x, z }); sites.push([x, z, 2.2, 'puzzle']); i++;
    fragments.push({ x, y: drawnY(x, z) + LIE, z, yaw: xr(0, 6.28), tilt: xr(1.2, 1.36), held: false, gone: false, sink: 0, mesh: null, ring: { x, z, left: 1, can: true, threat: 1, orbit: 1.5 } }); L.obj(fragments[fragments.length - 1]); L.end(); }
  // A cleaning station (CLEAN), near where tail-biters live if they have a place of their own in this band, else off the way to the rift.
  zone('station'); const stations = [];
  if (F.biters > 0 && gradeOf(F).station) for (let t = 0; t < 300 && !stations.length; t++) { if ((t & 15) === 15) yield; // (not for the first band's young ones: its one place to recover is the reef's, reef.js)
    const from = t < 200 && spots.biters.length ? spots.biters[Math.floor(xrand() * spots.biters.length)] : null, a = xr(0, 6.28), d = xr(9, 15);
    yield;
    const [x, z] = from ? [from[0] + Math.sin(a) * d, from[1] + Math.cos(a) * d] : along(xr(14, Math.max(goalDist - 20, 18)), (xrand() < 0.5 ? -1 : 1) * xr(8, 20));
    yield;
    if (!clearNow(x, z, 4.5) || !farFrom(x, z, goal.x, goal.z, 20) || (hall && !farFrom(x, z, hall.x, hall.z, hall.R + 6)) || fragments.some((f) => !farFrom(x, z, f.x, f.z, 7)) || puzzles.some((p) => !farFrom(x, z, p.x, p.z, 8))) continue;
    L.begin('station', { x, z }); const y = drawnY(x, z), col = { x, z, r: 1.25, top: y + 1.15 }; colliders.push(col); sites.push([x, z, 4, 'puzzle']);
    stations.push({ x, y, z, top: y + 1.3, yaw: xr(0, 6.28), k: 0, uses: CLEAN.uses, rest: 0, on: false, near: false, live: false, cx: x, cz: z, away: 0, ring: null, arc: null,
      fish: Array.from({ length: CLEAN.fish }, (_, i) => ({ p: new THREE.Vector3(x, y + 1.9, z), v: new THREE.Vector3(), ph: xr(0, 6.28), slot: 0.08 + 0.84 * ((i * 0.618) % 1), side: i % 2 ? 1 : -1, yaw: xr(0, 6.28), pitch: 0, size: 1 })) });
    L.obj(stations[stations.length - 1]); L.end();
  }
  // The mural (MURAL): beside the way in, a little back from the rift's near lip, turned to face whoever is coming.
  zone('mural'); let mural = null;
  if (rift) { const turn = xrand() < 0.5 ? 1 : -1;
    // Three goes at it, and the third cannot fail: the ground it has always been given; then wider ground by the same rule; then that wider ground again, asking only
    // that it is not in the rift, not on the Keeper's ground and not in anything that stands. (A world that had its mural at the first go has it where it was.)
    const free = (x, z) => clearNow(x, z, 2.6) && !stations.some((o) => !farFrom(x, z, o.x, o.z, 8)) && !fragments.some((f) => !farFrom(x, z, f.x, f.z, 5)) && !puzzles.some((p) => !farFrom(x, z, p.x, p.z, 8));
    const bare = (x, z) => riftClear(x, z, 3.6) && colliders.every((c) => farFrom(x, z, c.x, c.z, c.r + 2.6));
    find: for (const [net, ok] of [[MURAL, free], [MURAL.wide, free], [MURAL.wide, bare], [MURAL.wide, (x, z) => riftClear(x, z, 3.6)]]) for (const back of net.back) for (const side of net.side) for (const sgn of [turn, -turn]) {
      const x = rift.x - rift.nx * back + rift.tx * side * sgn, z = rift.z - rift.nz * back + rift.tz * side * sgn;
      if (keeperW && !farFrom(x, z, keeperW.x, keeperW.z, floor === 0 ? 14 : KEEPER_BASIN.claim)) continue; // not on the band's keeper's ground (the first band's: the shelf at the near edge, where the crab walked and the Mason's den is; the 3rd's: the basin)
      if (!ok(x, z)) continue;
      const yaw = Math.atan2(rift.x - rift.nx * (back + 11) - x, rift.z - rift.nz * (back + 11) - z), y = drawnY(x, z) - 0.12;
      L.begin('mural', { x, z, yaw }, { id: 'mural' });
      for (const k of [-1.3, 0, 1.3]) colliders.push({ x: x + Math.cos(yaw) * k, z: z - Math.sin(yaw) * k, r: 0.5, top: y + 3.2 });
      sites.push([x, z, 3, 'puzzle']);
      mural = { x, y, z, yaw, cx: x, cz: z, near: false, whole: false, glow: 0, wait: 0, signs: MURAL.signs.map((kind) => ({ kind, earned: false, lit: 0, on: false, mesh: null })) };
      L.obj(mural); { const f = L.end(); if (f && L.frozen) { const w = band.things.find((t) => t.id === f.id); if (w && w.yaw !== undefined && Math.abs(w.yaw - mural.yaw) > 6e-4) mural.yaw = w.yaw; } }
      break find; } }
  const clearOfSites = (x, z, pad = 0) => sites.every(([sx, sz, r, what]) => what === 'landmark' || farFrom(x, z, sx, sz, r * 0.75 + pad)) && farFrom(x, z, SPAWN.x, SPAWN.z, 5 + pad) && riftClear(x, z, pad + 0.6);

  // ------------------------------------------------------------ swarms of small fish: the food, in four sizes
  const fishKit = swarmKit(swarmFor(floor), { glow: F.fishGlow }); // this band's small fish, as their component gives them
  const schools = [], schoolTones = fishKit.tones;
  [...F.schools].forEach((tier, s) => {
    zone(`swarm-${s + 1}`); // (a zone each: a swarm that must look again for a home moves no other)
    const first = floor === 0 && s === 0, tease = floor === 0 && tier === 'h';
    let [hx, hz] = homeSpot();
    const kept = nurse ? nurse.keep[s] : null;
    if (first) { hx = SPAWN.x + 8; hz = SPAWN.z - 13; } // inside the ring of columns, to learn on
    if (kept) { [hx, hz] = kept; pen(hx, hz, SWARMS[tier].r * 2.6 + 1.1); }
    if (tease) [hx, hz] = [teaseAt[0] + 3.2, teaseAt[1]]; // the great swarm, kept inside the greatest hero's ring, in plain sight long before it can be caught
    const penned = !kept && !first && !tease && (floor === 0 || (floor === 1 && s % 2 === 0)); // deeper down nobody keeps them
    L.begin('swarm', { x: hx, z: hz }, { fields: { tier }, wait: true }); // (its home: where it is first looked for, moved on by the rules below: `repose` once it has one)
    if (penned) { for (let t = 0; t < 12 && !clearNow(hx, hz, 5); t++) [hx, hz] = homeSpot(); L.repose(hx, hz); sites.push([hx, hz, 4]); pen(hx, hz, SWARMS[tier].r * 2.6 + 1.1); }
    if (hall) for (let t = 0; t < 20 && !farFrom(hx, hz, hall.x, hall.z, hall.R + 12); t++) [hx, hz] = homeSpot(); // no swarm drifts into the hall
    if (rift && !kept && !first && !tease) for (let t = 0; t < 20 && !riftClear(hx, hz, 5); t++) [hx, hz] = homeSpot(); // or lives in the rift
    L.repose(hx, hz);
    const sw = SWARMS[tier];
    let kind = kept || first || tease ? '' : KIND[(F.kinds || '')[s]] || '';
    if (kind === 'twin' && (penned || !LOWER[tier])) kind = ''; // the halves need room to part, and a size to be
    if (kind === 'glow' && penned) kind = '';
    const many = kept && tier === 's' ? NURSERY.small : sw.n; // (the nursery's two small swarms: NURSERY.small)
    const sc = { tier, kind, n: many, ball: sw.r, fit: sw.r, orbit: sw.r + 0.3, can: false, px: 0, pz: 0, pack: 1, progress: 0, arcStart: 0, arcSign: 1, hx, hz, hy: height(hx, hz) + rr(2.6, 4.2), ph: rand() * 6.28, r: kept ? 0.6 : first ? 1.6 : tease ? 1.4 : penned ? 0.7 : rr(4, 9), clock: rand() * 50,
      threat: 0, x: hx, z: hz, y: 0, left: many, burst: 0, tone: schoolTones[s % schoolTones.length], ring: null, arc: null };
    // what the tempers add: how the loose swarm is shaped (`slack` wider or narrower, `tall` stretched or flattened), and each sort's own state
    if (kind === 'bolt') Object.assign(sc, { hy: sc.hy + TEMPER.bolt.hang, slack: TEMPER.bolt.slack, tall: TEMPER.bolt.tall, by: 0, capped: false, bolted: 0 });
    if (kind === 'twin') Object.assign(sc, { slack: TEMPER.twin.slack, ax: Math.sin(sc.ph), az: Math.cos(sc.ph), gap: sw.r * TEMPER.twin.lobes, whole: { tier, n: sw.n, ball: sw.r }, split: false, part: 0, calm: 0, sx: 0, sz: 0, swell: 1 });
    if (kind === 'glow') Object.assign(sc, { slack: TEMPER.glow.slack, tall: TEMPER.glow.flat, lit: false, fled: 0, light: null });
    schools.push(sc); L.obj(sc);
    { L.end({ ...(kind ? { temper: kind } : {}), ...(penned ? { penned: true } : {}), ...(first ? { first: true } : {}), ...(tease ? { great: true } : {}), ...(kept ? { nursery: true } : {}) }); }
  });
  // the other half of each swarm that parts: it has no fish until the parting, then half of them, and keeps to the same drift as the half it came from
  for (const sc of schools.filter((x) => x.kind === 'twin')) {
    const low = SWARMS[LOWER[sc.tier]];
    sc.twin = { ...sc, kind: 'half', tier: LOWER[sc.tier], n: 0, left: 0, ball: low.r, fit: low.r, slack: 1, gap: 0, whole: null, twin: null, of: sc, split: true, ring: null, arc: null };
    schools.push(sc.twin);
  }
  // ------------------------------------------------------------ the quiet side, built (quiet.js lays it out; see there for what each place is for)
  // Everything here draws from two runs of numbers of its own, lent to the band's builders while it is built (randNow, drandNow), so that nothing else in
  // the band moves. What grows here that the band also grows is handed to the band's own scatter (`more`); what is new to it (coral heads, sea rods,
  // giant kelp) is gathered in `quietGrown` and scattered after the rest.
  const quietGrown = { heads: [], rods: [], tall: [] }, QUIET_GRASS = QUIET.sandflat.grass;
  const KELP_TALL = 0.7, KELP_WALL = 2.4, KELP_THIN = 3, KELP_GLOW = 0.4; // the giant kelp: of its first height (7 to 9.5 m); how far from a lane's edge every stem stands; one in this many elsewhere; how much of the sun comes through a blade
  function buildQuiet(Q) {
    const ownR = randNow, ownD = drandNow; randNow = rng(quietSeed * 977 + 52713); drandNow = rng(quietSeed * 977 + 52717);
    const fingersBefore = grownFingers.length;
    const S2 = Q.sandflat, RF = Q.reef, KW = Q.kelpwood;
    // the sand flat is made level (`flat`, read by height()); the corners of the drawn bed under it are worked out again
    flat = { x: S2.x, z: S2.z, R: S2.R, blend: S2.blend, level: S2.level };
    { const reach = S2.R + S2.blend + CELL * 2; for (let iz = Math.floor((S2.z - reach) / CELL); iz <= Math.ceil((S2.z + reach) / CELL); iz++) for (let ix = Math.floor((S2.x - reach) / CELL); ix <= Math.ceil((S2.x + reach) / CELL); ix++) cornerY[wrapI(iz, NCELL) * NCELL + wrapI(ix, NCELL)] = NaN; }
    // what grows by chance keeps off: all of the sand flat and the reef (which grow their own), the forest and its clearing, the arches and the columns
    const axisD = (x, z) => { const a = KW.axis, dx = wrapD(x - a.ax), dz = wrapD(z - a.az), L = Math.hypot(a.bx - a.ax, a.bz - a.az), t = clamp(dx * a.ux + dz * a.uz, 0, L); return Math.hypot(dx - a.ux * t, dz - a.uz * t); };
    keeps.push((x, z) => farFrom(x, z, S2.x, S2.z, S2.R + 0.5) && farFrom(x, z, RF.x, RF.z, RF.R) && axisD(x, z) > KW.axis.half + 0.5 && farFrom(x, z, KW.clearing.x, KW.clearing.z, KW.clearing.r + 1)
      && Q.places.every((p) => { const g = p.gate, dx = wrapD(x - g.x), dz = wrapD(z - g.z), f = dx * Math.sin(g.yaw) + dz * Math.cos(g.yaw), v = dx * Math.cos(g.yaw) - dz * Math.sin(g.yaw); return !(f > -4 && f < 12 && Math.abs(v) < 4.5); }) // the way in: open water before each arch
      && Q.colonnade.every((c) => farFrom(x, z, c.x, c.z, 2.2)) && KW.lanes.every((ln) => laneDistance(ln, x, z) > ln.half + 0.6));
    const tones = (id) => tonesOf(id);
    const root = (id, x, z, s0, s1, sink = 0.06) => { const sz = dr(s0, s1); return { x, y: drawnY(x, z) - sink * sz, z, q: qY(drand() * 6.28, dr(-0.1, 0.1), dr(-0.1, 0.1)), s: S(sz), color: dpick(tones(id)) }; };
    // an arch to come in by: two tall columns and a lintel, wide and tall enough for the fish to thread, and a little paving through it
    const gateArch = (g) => { const nx = Math.cos(g.yaw), nz = -Math.sin(g.yaw), fx = Math.sin(g.yaw), fz = Math.cos(g.yaw), h = g.span / 2;
      const ax = g.x - nx * h, az = g.z - nz * h, bx = g.x + nx * h, bz = g.z + nz * h;
      const top = Math.max(column(ax, az, g.tall, { yaw: g.yaw + Math.PI / 2 }), column(bx, bz, g.tall, { yaw: g.yaw + Math.PI / 2 }));
      lintel(ax, az, bx, bz, top, 0.6, false); g.under = top - drawnY(g.x, g.z); // how much water there is under the lintel
      // (review polish) a stepped crown on the middle of the lintel, in the band's paint, so that from afar and from above two columns and a beam say
      // 'gate' and not 'two more of the colonnade'. Laid with no number drawn (stone of the band's first tone), so nothing after it moves
      blocks.push({ x: g.x, y: top + 0.73, z: g.z, q: qY(g.yaw + Math.PI / 2), s: S(1.3, 0.34, 2.0), color: stoneTones[0] }, { x: g.x, y: top + 1.07, z: g.z, q: qY(g.yaw + Math.PI / 2), s: S(1.42, 0.1, 2.15), color: district },
        { x: g.x, y: top + 1.17, z: g.z, q: qY(g.yaw + Math.PI / 2), s: S(0.8, 0.3, 0.85), color: stoneTones[0] }, { x: g.x, y: top + 1.47, z: g.z, q: qY(g.yaw + Math.PI / 2), s: S(0.9, 0.08, 0.95), color: district });
      paveRoad(g.x + fx * 3.5, g.z + fz * 3.5, g.x - fx * 3.5, g.z - fz * 3.5, 1.1, 1.15); };
    // ---- the sand flat: the market tables at one edge; sea grass round the edge; nothing else stands on it. The cistern's rim round the garden eels'
    // meadow is gone (the owner, 29 Nov: 'i'd got rid of the walls around the eels. i'd rather prefer them to be blended into the natural vegetation';
    // the meadow's soft edge of eelgrass and sea grass is sandflat.js's, `SANDFLAT.edge`). Its stones are still worked out, and not laid: every number
    // they drew from `drand` and every corner of the drawn bed they asked for is asked as before, so nothing laid after them moves
    { const M = S2.meadow, n = Math.round((Math.PI * 2 * M.r) / 1.2), gone = () => {};
      for (let i = 0; i < n; i++) { if (drand() < 0.2) continue; const a = (i / n) * Math.PI * 2 + dr(-0.03, 0.03), x = M.x + Math.sin(a) * M.r, z = M.z + Math.cos(a) * M.r, down = drand() < 0.15;
        gone({ x, y: drawnY(x, z) - (down ? 0.3 : 0.14), z, q: qY(a + dr(-0.06, 0.06), down ? dr(0.25, 0.5) : 0, dr(-0.04, 0.04)), s: S(dr(1.0, 1.2), dr(0.38, 0.55), 0.46), color: stoneLike(dpick(stoneTones)) });
        if (i % 7 === 3) gone({ x, y: drawnY(x, z) + 0.36, z, q: qY(a), s: S(1.05, 0.08, 0.5), color: district }); } // (a painted coping stone here and there, likewise)
      for (const t of S2.tables) table(t.x, t.z, t.size, 2 + Math.floor(rand() * 3), t.role || 'stall');
      const grass = [], [g0, g1] = QUIET_GRASS;
      for (let i = 0, want = Math.round(Math.PI * ((S2.R + g1) ** 2 - (S2.R + g0) ** 2) * 0.5); i < want * 2 && grass.length < want; i++) {
        const a = drand() * 6.28, d = Math.sqrt(dr((S2.R + g0) ** 2, (S2.R + g1) ** 2)), x = S2.x + Math.sin(a) * d, z = S2.z + Math.cos(a) * d;
        if (!farFrom(x, z, S2.gate.x, S2.gate.z, 4) || drand() > smooth(clamp((d - S2.R - g0) / 2.2, 0, 1)) || !clearNow(x, z, 0.5)) continue; // thinning toward the sand, and clear of the way in
        grass.push({ x, y: drawnY(x, z) - 0.04, z, q: qY(drand() * 6.28), s: S(dr(1.1, 1.8), dr(0.45, 1.0), dr(1.1, 1.8)), color: dpick(tones('seagrass')) }); }
      more(G.tuft, grass);
      gateArch(S2.gate); }
    // ---- the reef head: coral heads round a clear middle, sea rods among them, a garden round the outside, the spots for coral to come marked by bare rubble
    { const headTones = tones('coralhead'), first = Math.floor(drand() * headTones.length); RF.heads.forEach((h, i) => { const y = drawnY(h.x, h.z, h.r * 0.6) - 0.15; quietGrown.heads.push({ x: h.x, y, z: h.z, q: qY(h.yaw, dr(-0.05, 0.05), dr(-0.05, 0.05)), s: S(h.r, h.tall, h.r * dr(0.85, 1.05)), color: headTones[(first + i) % headTones.length] }); // each its own colour, round the ring
        colliders.push({ x: h.x, z: h.z, r: h.r * 0.82, top: y + h.tall * 0.92 }); growOn(h.x, y + h.tall * 0.95, h.z, 0.6); });
      for (const r of RF.rods) quietGrown.rods.push({ x: r.x, y: drawnY(r.x, r.z) - 0.05, z: r.z, q: qY(r.yaw), s: S(dr(1.6, 2.1), r.tall, dr(1.6, 2.1)), color: dpick(tones('searod')) });
      const taken = [...RF.heads, ...RF.rods.map((r) => ({ ...r, r: 0.7 })), ...RF.grow.map((g) => ({ ...g, r: g.r - 0.4 }))];
      const garden = (geo, id, n, s0, s1, sink, gap) => { const out = [];
        for (let t = 0; t < n * 12 && out.length < n; t++) { const a = drand() * 6.28, d = dr(RF.garden[0], RF.garden[1]), x = RF.x + Math.sin(a) * d, z = RF.z + Math.cos(a) * d;
          if (Math.abs(Math.atan2(Math.sin(a - RF.facing), Math.cos(a - RF.facing))) < 0.32 || !taken.every((o) => Math.hypot(x - o.x, z - o.z) > (o.r || 0) + gap)) continue;
          const it = root(id, x, z, s0, s1, sink); out.push(it); taken.push({ x, z, r: gap * 0.5 }); }
        more(geo, out); return out; };
      garden(G.finger, 'staghorn', 16, 0.9, 1.8, 0.06, 0.7); garden(G.table, 'tablecoral', 5, 1.0, 1.7, 0.06, 1.2); garden(G.brain, 'braincoral', 6, 0.5, 0.9, 0.1, 0.9);
      garden(G.anemone, 'anemone', 9, 0.7, 1.2, 0.03, 0.6); garden(G.clam, 'clam', 7, 0.18, 0.3, 0.0, 0.5); garden(G.seaFan, 'seafan', 6, 1.1, 1.9, 0.06, 0.8); garden(G.sponge, 'sponge', 5, 0.8, 1.3, 0.06, 0.8);
      const bone = ['#efe9d6', '#e2dcc6', '#d9d2bb'], rubble = [];
      for (const g of RF.grow) for (let k = 0; k < 4; k++) { const a = (k / 4) * 6.28 + dr(0, 1.2), d = dr(0.25, 0.75), x = g.x + Math.sin(a) * d, z = g.z + Math.cos(a) * d, sz = dr(0.1, 0.2);
        rubble.push({ x, y: drawnY(x, z) - sz * 0.25, z, q: lie(x, z), s: S(sz * dr(1, 1.6), sz, sz * dr(0.9, 1.4)), color: dpick(bone) }); } // dead coral where new coral will take: pale, low, nothing to bump
      more(G.pebble, rubble);
      gateArch(RF.gate); }
    // ---- the kelp forest: giant kelp, shorter toward its edge, with lanes, a clearing and a nook left open; a thin run of it back to the field if it starts further out
    { const a = KW.axis, L = Math.hypot(a.bx - a.ax, a.bz - a.az), step = QUIET.kelpwood.stem, vx = a.uz, vz = -a.ux, kt = tones('giantkelp');
      const open = (x, z) => KW.lanes.some((ln) => laneDistance(ln, x, z) < ln.half + 0.5) || !farFrom(x, z, KW.clearing.x, KW.clearing.z, KW.clearing.r + 0.5)
        || !farFrom(x, z, KW.nook.x, KW.nook.z, KW.nook.r + 0.4) || !farFrom(x, z, KW.gate.x, KW.gate.z, 4.2);
      const flow = Math.atan2(a.ux, a.uz); // every stem streams the same way, out along the forest toward the clearing, so that the lanes, which run that way, read as lanes
      // (a stem that is not kept still draws its numbers, so that what is built after the forest, from the same run, is as it was)
      const stem = (x, z, k, keep = true) => { const it = { x, y: drawnY(x, z) - 0.2, z, q: qY(flow + (drand() - 0.5) * 0.5), s: S(dr(2.4, 3.1), dr(7, 9.5) * k * KELP_TALL, dr(2.4, 3.1)), color: dpick(kt) }; if (keep) quietGrown.tall.push(it); };
      // the lanes are walled: every stem within `wall` metres of a lane's edge stands, and away from the lanes only one in `thin` (a checkerboard of the rows)
      const walls = (x, z) => KW.lanes.some((ln) => laneDistance(ln, x, z) < ln.half + KELP_WALL);
      for (let s = -a.half, si = 0; s <= L + a.half; s += step, si++) for (let v = -a.half, vi = 0; v <= a.half; v += step * 0.87, vi++) {
        const x = a.ax + a.ux * s + vx * (v + (Math.round(s / step) % 2 ? step * 0.43 : 0)) + dr(-0.5, 0.5), z = a.az + a.uz * s + vz * (v + (Math.round(s / step) % 2 ? step * 0.43 : 0)) + dr(-0.5, 0.5), e = axisD(x, z);
        if (e > a.half || open(x, z) || !clearNow(x, z, 0.6)) continue;
        stem(x, z, 0.7 + 0.3 * smooth(clamp((a.half - e) / 3.5, 0, 1)), walls(x, z) || (si + vi) % KELP_THIN === 0); }
      { const fx = KW.field.x, fz = KW.field.z, d = Math.hypot(a.ax - fx, a.az - fz); // the run back to the field, when the forest begins away from it
        if (d > 16) for (let s = 12; s < d - 3; s += 3.2) { const x = fx + (a.ax - fx) * (s / d) + dr(-2, 2), z = fz + (a.az - fz) * (s / d) + dr(-2, 2); if (clearNow(x, z, 1) && !open(x, z)) stem(x, z, dr(0.55, 0.75)); } }
      // the clearing's rim is the band's own kelp, lower, so the giant kelp stands back from it
      const rim = []; for (let i = 0; i < 14; i++) { const t = (i / 14) * 6.28, x = KW.clearing.x + Math.sin(t) * (KW.clearing.r + 0.9), z = KW.clearing.z + Math.cos(t) * (KW.clearing.r + 0.9); if (drand() < 0.75 && !KW.lanes.some((ln) => laneDistance(ln, x, z) < ln.half + 0.3) && clearNow(x, z, 0.5)) rim.push({ x, y: drawnY(x, z) - 0.15, z, q: qY(drand() * 6.28), s: S(1.7, dr(3.5, 5), 1.7), color: dpick(tones('kelp')) }); }
      more(G.kelp, rim);
      gateArch(KW.gate); }
    // ---- the colonnade
    for (const c of Q.colonnade) {
      if (c.state === 'standing') column(c.x, c.z, c.h, { yaw: c.yaw });
      else if (c.state === 'broken') column(c.x, c.z, c.h, { capital: false, yaw: c.yaw });
      else { column(c.x, c.z, dr(0.8, 1.3), { capital: false, yaw: c.yaw }); fallen(c.x + Math.sin(c.yaw) * 1.4, c.z + Math.cos(c.yaw) * 1.4, c.h, c.yaw); } }
    // what took root on this stonework is coloured here, from this run, and handed in with the band's coral (coloured where the band's own is, it would ask the band's run for more)
    { const st = tones('staghorn'), tt = tones('tablecoral'), grew = grownFingers.splice(fingersBefore).map((g) => [g, dpick(st)]).map(([g, color]) => { const c = capCoral(g); return c && { ...c, color }; }).filter(Boolean); // (review polish) capCoral
      more(G.finger, grew.filter((c) => !c.table).map(onStone)); more(G.table, grew.filter((c) => c.table).map((c) => onStone({ ...c, color: tt[st.indexOf(c.color) % tt.length] }))); }
    randNow = ownR; drandNow = ownD;
  }
  // The bloom water (bloom.js), in the first band: laid after the swarms and before anything is scattered, from a run of numbers of its own, so that what is
  // scattered keeps off it and nothing placed before it moves. Its fry are a swarm like the others, added last (their fish have numbers of the bloom's own).
  zone('bloom'); const bloom = floor === 0 ? layBloom({ seed: ownSeed('bloom'), spawn: SPAWN, goalAngle, clear: clearNow, drawn: height, wrap: wrapD, size: T, swarm: SWARMS.s, tone: schoolTones[0] }) : null;
  if (bloom) keeps.push((x, z) => farFrom(x, z, bloom.x, bloom.z, bloom.R * 0.85));
  // The quiet side (quiet.js): the sand flat, the reef head, the kelp forest and the colonnade, laid out from a run of numbers of their own after the bloom
  // and before anything is scattered, and built here, with the band's own builders lent runs of their own. Their ground is claimed after the scatter, as the bloom's is.
  zone('quiet'); const quietSeed = ownSeed('quiet'), quiet = floor === 0 ? layQuiet({ seed: quietSeed, spawn: SPAWN, goalAngle, size: T, wrap: wrapD, height, sites, field: polar(goalAngle - 1.1, 22),
    swarms: schools.filter((sc) => sc.n > 0).map((sc) => ({ hx: sc.hx, hz: sc.hz, ball: sc.ball })), bloom,
    shells: shellSpots({ spawn: SPAWN, wrap: wrapD, goal, rift: rift && { in: riftIn }, hall }, { seed, floor, count: hall ? 2 : 3 }),
    riftIn, keeper: rift ? { x: rift.x - rift.nx * 24, z: rift.z - rift.nz * 24, r: 14 } : null, solids: colliders }) : null; // (solids: what stands that claimed no ground, such as the fallen columns of the town)
  if (quiet) { L.begin('quiet', { x: SPAWN.x, z: SPAWN.z }, { id: 'quiet', fixed: true }); buildQuiet(quiet); L.end(); } // (written down from world.quiet by the freeze tool; not moved by hand yet)
  // The band's landmark (landmarks.js: the domed temple on the 1st band, the coiled ancestor on the 2nd, the spiral colonnade on the 4th), laid by a rule
  // that draws no number, clear of all of the above; what of the band's own stonework stands under it is left out (made, then dropped, as on the Keeper's
  // ground), and what is scattered from here on keeps off it. Its ground is claimed in `sites` after the scatter ('landmark'), as the bloom's is.
  yield;
  zone('landmark'); let asked = null; // (what ride.js asked of the ancestor's spots, and how many there are: world.asked)
  const landmark = yield* (function* () {
    if (!LANDMARKS.of[floor] || !rift || !landmarks || ancestor < 0) return null;
    const at = yield* layLandmarkSteps({ pick: LANDMARKS.of[floor] === 'ancestor' ? ancestor : 0, floor, T, spawn: SPAWN, wrap: wrapD, goal, riftIn, keeper: floor === 0 ? keeperW : { x: goal.x, z: goal.z }, sites, nurseSites: nurse ? nurse.sites : 0,
      schools: schools.filter((sc) => sc.n > 0 || sc.hx !== undefined), shells: shellSpots({ spawn: SPAWN, wrap: wrapD, goal, rift: rift && { in: riftIn }, hall }, { seed, floor, count: hall ? 2 : 3 }),
      stations, bloom, quiet, nurse: floor === 0 ? { dir: goalAngle + NURSE_TURN, len: 53.5 } : null, height, ...(L.hand('landmark') ? { hand: L.hand('landmark') } : {}) }); // (hooks: a landmark moved by hand is laid at that spot by its own rule: turned as it turns, its ground round it) // (the bed as meant: asking the drawn bed now would fill its store of corners in another order, as the bloom's note says)
    if (at && at.pick !== undefined) asked = { pick: at.pick, spots: at.spots, none: !!at.none };
    if (!at || at.none) return null;
    const under = (x, z, pad = 0) => at.ground.some(([gx, gz, r]) => !farFrom(x, z, gx, gz, r + pad));
    let left = 0; // what stood under it: left out
    yield;
    for (const l of [blocks, bases, shafts, shaftEnds, stumps, echini, flags, rubbles, shards, jars, jarsBroken, drums, coins, hoops, coils, chimeSets, discSpots]) for (let i = l.length; i--;) if (under(l[i].x, l[i].z, 0.4)) { l.splice(i, 1); left++; }
    yield;
    for (const l of [grownFingers, grownBulbs]) for (const g of l) if (under(g.x, g.z, 0.4)) g.gone = true;
    for (let i = colliders.length; i--;) if (under(colliders[i].x, colliders[i].z, 0.2)) { colliders.splice(i, 1); left++; }
    keeps.push((x, z) => !under(x, z, 0.6));
    const info = { ...at, left, made: null };
    if (at.kind === 'colonnade') { const sp = shellSpots({ spawn: SPAWN, wrap: wrapD, goal, rift: rift && { in: riftIn }, hall }, { seed, floor, count: hall ? 2 : 3 }); let bi = 0, bd = Infinity;
      sp.forEach(([x, z], i) => { const d = Math.hypot(wrapD(x - at.x), wrapD(z - at.z)); if (d < bd) { bd = d; bi = i; } }); const h = heartOf(at); info.shell = { i: bi, x: h.x, z: h.z, from: sp[bi] }; } // the band's shell nearest it lies at its heart (shells.js)
    return info;
  })();
  zone('late-nursery'); const lateSeed = ownSeed('late-nursery');
  if (lateNursery) { // (freeze) the nursery over a frozen first band: laid now, its stones from a run of their own; its swarms taken into its pens
    const ownR = randNow, ownD = drandNow; randNow = rng(lateSeed * 977 + 30011); drandNow = rng(lateSeed * 977 + 30017);
    nurse = { dir: goalAngle + NURSE_TURN, hoops: [], keep: {}, rooms: [], sites: 0 }; layNursery(); L.begin('nursery-pens', { x: SPAWN.x, z: SPAWN.z }, { id: 'nursery-pens', fixed: true });
    for (const [i, [x, z]] of Object.entries(nurse.keep)) { const sc = schools[+i]; if (!sc) continue; const was = height(sc.hx, sc.hz);
      Object.assign(sc, { hx: x, hz: z, x, z, hy: sc.hy - was + height(x, z), r: 0.6, kind: '' }); if (sc.tier === 's') { sc.n0 = sc.n; sc.n = sc.left = NURSERY.small; } pen(x, z, SWARMS[sc.tier].r * 2.6 + 1.1); }
    L.end({ optional: 'nursery' }); randNow = ownR; drandNow = ownD;
  }
  if (L.frozen) { keeps.push((x, z) => L.moved.every((m) => m.solids.every(([sx, sz, r]) => farFrom(x, z, sx, sz, r + 0.4)))); keepOff = (x, z) => keeps.every((k) => k(x, z)); } // (what the file moved: the dressing gives way at its new spot)
  else if (keeps.length) keepOff = (x, z) => keeps.every((k) => k(x, z));
  const total = schools.reduce((a, sc) => a + sc.n, 0) + (bloom ? bloom.fry.n : 0);
  const minnowMat = mat(fishKit.material), fishSize = new THREE.Vector3().setScalar(fishKit.scale), youngSize = fishSize.clone().multiplyScalar(FRY.look.size);
  const fishMesh = add(new THREE.InstancedMesh(fishKit.geometry, minnowMat, Math.max(total, 1)));
  fishMesh.frustumCulled = false; fishMesh.castShadow = true;
  const minnows = [];
  yield;
  {
    const c = new THREE.Color();
    zone('swarm-fish'); const side = rng(lateSeed * 977 + 30013); // (freeze: the fish a frozen band's nursery adds to its two small swarms come from a run of their own, so nothing after them moves)
    for (const sc of schools) for (let i = 0; i < sc.n; i++) {
      // an even-ish fill of the ball: radius by cube root, so the middle is not crowded
      const own = sc.n0 !== undefined && i >= sc.n0, R = own ? side : rand, RR = (a, b) => a + (b - a) * R();
      minnows.push({ sc, half: i % 2, ph: R() * 6.28, rho: 0.25 + 0.75 * Math.cbrt(R()), h: RR(-1, 1), sp: RR(0.7, 1.3), flee: new THREE.Vector3(), p: new THREE.Vector3(), first: true, alive: true });
      fishMesh.setColorAt(minnows.length - 1, c.set(sc.tone));
    }
    if (bloom) { schools.push(bloom.fry); for (let i = 0; i < bloom.fry.n; i++) { minnows.push({ sc: bloom.fry, half: i % 2, ...bloom.minnow(), flee: new THREE.Vector3(), p: new THREE.Vector3(), first: true, alive: true }); fishMesh.setColorAt(minnows.length - 1, c.set(bloom.fry.tone)); } }
  }
  // Round a cornered swarm: a faint ring, pale if the body is long enough to go round it and coral if not,
  // and a bright arc that fills as the body wraps it.
  const circle = Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.sin((i / 48) * Math.PI * 2), 0, Math.cos((i / 48) * Math.PI * 2)));
  const ringGeo = new THREE.BufferGeometry().setFromPoints(circle);
  owned.push({ dispose: () => ringGeo.dispose() });
  const line = (color, opacity) => mat(new THREE.LineBasicMaterial({ color, transparent: true, opacity, fog: false }));
  const ringYes = line('#f2faf7', 0.32), ringNo = line('#ff7f96', 0.5), arcYes = line('#ffffff', 0.95), arcNo = line('#ff7f96', 0.9), insideYes = line('#ffe9b8', 0.95); // (insideYes: how much of the body is in a cleaning station's ring)
  ringNo.userData.short = arcNo.userData.short = true; // (rings.js: a ring drawn coral says the body is too short, whatever look draws it)
  for (const sc of schools) {
    sc.ring = add(new THREE.Line(ringGeo, ringYes)); sc.arc = add(new THREE.Line(ringGeo.clone(), arcYes));
    owned.push({ dispose: () => sc.arc.geometry.dispose() });
    for (const o of [sc.ring, sc.arc]) { o.frustumCulled = false; o.visible = false; }
  }

  // ------------------------------------------------------------ the bed shaped (bed.js, step B): dunes, drifted sand, hollows and pits
  // Everything built stands; where every rock lies is known. Work out the plan (or take a saved one, BED.load), make its table, put it under the bed,
  // and set down again what lies loose on the bed (rubble, sherds, the hauled column tops, where discs lie at a foot) and the swarms' heights over it.
  const BED_LISTS = () => ({ drums: [drums, G.drum], blocks: [blocks, G.block], coins: [coins, G.coin], hoops: [hoops, G.hoop], coils: [coils, G.coil], shafts: [shafts, G.shaft], shaftEnds: [shaftEnds, G.shaftEnd],
    stumps: [stumps, G.stump], bases: [bases, G.base], echini: [echini, G.echinus], flags: [flags, G.flag], rubbles: [rubbles, G.rubble], shards: [shards, G.shard], jars: [jars, G.jar], jarsBroken: [jarsBroken, G.jarBroken] });
  const BED_HOLD = new Set(['flags', 'coins', 'hoops', 'coils', 'jars', 'jarsBroken']), BED_LOOSE = new Set(['rubbles', 'shards']);
  const bedFeet = function* () { // every piece on the bed: its foot, how tall what stands there is, how far it reaches, and what may happen under it
    const v = new THREE.Vector3(), all = [], stack = new Map(), key = (x, z) => `${Math.round(x * 2)},${Math.round(z * 2)}`;
    for (const [name, [list, g]] of Object.entries(BED_LISTS())) { if (!g.boundingBox) g.computeBoundingBox(); const bb = g.boundingBox;
      for (const it of list) { let lo = Infinity, hi = -Infinity, r = 0;
        for (const X of [bb.min.x, bb.max.x]) for (const Y of [bb.min.y, bb.max.y]) for (const Z of [bb.min.z, bb.max.z]) { v.set(X * it.s.x, Y * it.s.y, Z * it.s.z).applyQuaternion(it.q); lo = Math.min(lo, v.y); hi = Math.max(hi, v.y); r = Math.max(r, Math.hypot(v.x, v.z)); }
        const p = { list: name, it, x: it.x, z: it.z, foot: it.y + lo, top: it.y + hi, r }; all.push(p); const k = key(it.x, it.z); stack.set(k, Math.max(stack.get(k) ?? -1e9, p.top)); if ((all.length & 255) === 0) yield; }
      yield; }
    const out = [];
    let nn = 0; for (const p of all) { if ((++nn & 511) === 0) yield; const bd = drawnY(p.x, p.z); if (p.foot > bd + BED.contact || p.top < bd - 0.05) continue; const tall = stack.get(key(p.x, p.z)) - bd;
      out.push({ list: p.list, it: p.it, x: p.x, z: p.z, r: p.r, foot: bd, top: bd + tall, kind: BED_LOOSE.has(p.list) ? 'loose' : BED_HOLD.has(p.list) || tall < BED.hold ? 'hold' : 'bury' }); }
    return out; };
  function* shapeBed(bigRocks) {
    const feet = yield* bedFeet(), rockSet = new Set(rockSolids.map(([, c]) => c));
    const tall = [], lying = [];
    for (const c of colliders) { if (rockSet.has(c)) continue; const bd = drawnY(c.x, c.z);
      if (c.top !== undefined) { if (c.top - bd >= BED.tall && !c.off) tall.push({ x: c.x, z: c.z, r: c.r, top: c.top }); }
      else if (c.y - c.r < bd + 0.45 && c.y < bd + 1.1) lying.push({ x: c.x, z: c.z, r: c.r }); }
    const here = sites.map(([x, z, r, tag], i) => [x, z, r, tag || (i === 0 && rift ? 'rift' : null)]); // (the first is the rift's own ground)
    if (quiet) { for (const [x, z, r] of quiet.claimed) here.push([x, z, r, 'quiet']); for (const c of quiet.colonnade) here.push([c.x, c.z, 2, 'colonnade']); }
    if (landmark) for (const [x, z, r] of landmark.ground) here.push([x, z, r + 4, 'landmark']); // (and a little round it: what lies fallen at its foot)
    if (basinClaim) here.push([...basinClaim.slice(0, 3), 'keeper']);
    const levels = [[SPAWN.x, SPAWN.z, 8]]; // the start and the nest
    if (keeperW) levels.push([keeperW.x, keeperW.z, (KG.leash || 6) + 2]);
    if (hall) levels.push([hall.x, hall.z, hall.R + 9]);
    if (mural) levels.push([mural.x, mural.z, 4]);
    for (const st of stations) levels.push([st.x, st.z, 4]);
    yield;
    const filed = band && (lateNursery ? band.bedNursery : band.bed), fits = filed && filed.style === BED.style ? filed : null; // (freeze: the frozen band's bed, as it was planned when frozen, if the bed is drawn the same way)
    // (load1, 5 Dec) the bed of a band laid from world/edits.js is planned here, in the page (the bed files are gone from the game); the plan is kept for
    // the page by the band's record, so a band laid again (a new descent, a band entered again) takes the very same plan object, as a filed plan was
    // taken before, and with it the kept table (bed.js gridKeptSteps)
    const keptKey = band && !filed ? `${lateNursery ? 'nursery' : 'band'}|${BED.style}` : null, kept = keptKey ? KEPT_PLANS.get(band)?.get(keptKey) || null : null;
    const plan = fits || kept || BED.load[floor] || (yield* planSteps({ floor, seed, size: T, cell: CELL, spawn: SPAWN, goal, sites: here, levels, rift: rift && { x: rift.x, z: rift.z, nx: rift.nx, nz: rift.nz, half: rift.half, wide: rift.wide }, pieces: feet.filter((p) => riftIn(p.x, p.z) < -12).map(({ list, x, z, r, foot, top, kind }) => ({ list, x, z, r, foot, top, kind })), standing: feet.filter((p) => p.kind !== 'loose').map(({ x, z, r }) => ({ x, z, r })), tall, lying, // (by the rift nothing is shaped: what stands there only goes down with the fall)
      rocks: bigRocks.map((k) => ({ x: k.x, z: k.z, r: (k.s.x + k.s.z) * 0.25 })) }));
    const gctx = { riftIn, base: (x, z) => heightOf(x, z, bed, riftY0) }, filedPlan = plan === BED.load[floor] || (!!fits && plan === fits) || (!!kept && plan === kept);
    if (keptKey && !kept) { if (!KEPT_PLANS.has(band)) KEPT_PLANS.set(band, new Map()); KEPT_PLANS.get(band).set(keptKey, plan); } // (base: the bed as meant at a corner, for the bold bed's slope limit)
    const made = filedPlan || keptKey ? yield* gridKeptSteps(plan, gctx, gridGround(plan, gctx)) : yield* gridSteps(plan, gctx); // (perf2: a filed plan laid again over the same ground keeps its table: bed.js)
    // what is set down again: by how much the bed as drawn moved under it
    const loose = feet.filter((p) => p.kind === 'loose').map((p) => { const rr0 = p.list === 'rubbles' ? p.it.s.y * 0.45 : 0; return [p.it, rr0, drawnY(p.x, p.z, rr0)]; });
    const spots = discSpots.filter((d) => typeof d.y === 'number').map((d) => [d, drawnY(d.x, d.z)]), frags = fragments.map((f) => [f, drawnY(f.x, f.z)]), swarms = schools.filter((sc) => typeof sc.hy === 'number').map((sc) => [sc, height(sc.hx, sc.hz)]);
    shape = { plan, grid: made.total, lift: made.lift, form: made.form, pads: made.pads, N: NCELL, cell: CELL, loaded: filedPlan }; cornerY.fill(NaN); smallY.fill(NaN);
    // what stands goes down with the shelf's fall (A), by the table under its own foot (level over every built place, so a ruin goes down whole)
    const liftAt = (x, z) => gridAt(made.lift, NCELL, CELL, x, z), up = (o) => { o.y += liftAt(o.x, o.z); };
    const looseSet = new Set(loose.map(([it]) => it)); yield;
    for (const [list] of Object.values(BED_LISTS())) for (const it of list) if (!looseSet.has(it)) up(it);
    for (const c of colliders) { if (rockSet.has(c)) continue; const l = liftAt(c.x, c.z); if (c.top !== undefined) c.top += l; if (c.y !== undefined) c.y += l; c.lift = l; }
    for (const d of discSpots) if (typeof d.top === 'number') d.top += liftAt(d.x, d.z);
    for (const u of urns) up(u);
    if (nurse) for (const h of nurse.hoops) up(h);
    for (const p of puzzles) { const l = liftAt(p.x, p.z); p.y += l; if (p.ring && typeof p.ring.y === 'number') p.ring.y += l; if (p.cache) up(p.cache); for (const h of p.hoops || []) up(h); }
    for (const st of stations) { const l = liftAt(st.x, st.z); st.y += l; st.top += l; }
    if (mural) up(mural);
    for (const cs of chimeSets) { const l = liftAt(cs.x, cs.z); cs.y += l; for (const b of cs.bars) b.y += l; }
    for (const g of [...grownFingers, ...grownBulbs, ...quietGrown.heads, ...quietGrown.rods, ...quietGrown.tall]) up(g);
    for (const list of extras.values()) for (const it of list) up(it);
    yield;
    if (rift) { const l = liftAt(rift.x, rift.z); rift.y += l; if (!last) goal.y = rift.y; }
    for (const [it, rr0, was] of loose) it.y += drawnY(it.x, it.z, rr0) - was;
    // what lies flat on the bed (held and loose) is tipped with the fall where it is not level (outside built ground: a lone flag on the slope)
    { const n = new THREE.Vector3(), tip = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0);
      for (const p of feet) { if (p.kind === 'bury') continue; const gx = (liftAt(p.x + 0.5, p.z) - liftAt(p.x - 0.5, p.z)), gz = (liftAt(p.x, p.z + 0.5) - liftAt(p.x, p.z - 0.5)); if (Math.abs(gx) + Math.abs(gz) < 1e-5) continue;
        p.it.q = tip.setFromUnitVectors(UP, n.set(-gx, 1, -gz).normalize()).clone().multiply(p.it.q); } }
    for (const [d, was] of spots) d.y += drawnY(d.x, d.z) - was;
    for (const [f, was] of frags) f.y += drawnY(f.x, f.z) - was;
    for (const [sc, was] of swarms) sc.hy += height(sc.hx, sc.hz) - was;
    shape.feet = feet.length;
    return shape;
  }

  // ------------------------------------------------------------ rocks
  zone('rocks'); const rockTones = tonesOf('rock');
  const rocks = [], reefs = [];
  L.register(rocks, 'item');
  const REEFS = dense(26), ROCKS = dense(F.rocks), rockGap = lever('rocks', 'gap'); // (`dense`: counted for a BASE square, made in proportion to this band's area)
  for (let i = 0; i < REEFS; i++) reefs.push([rand() * T, rand() * T]);
  const rockSolids = [];
  for (let i = 0; i < ROCKS; i++) {
    if ((i & 7) === 7) yield;
    let x, z;
    const big = i < REEFS;
    if (big) [x, z] = reefs[i];
    else if (i < ROCKS * 0.65) { const c = pick(reefs), a = rand() * 6.28, d = rr(1.5, 9); x = c[0] + Math.sin(a) * d; z = c[1] + Math.cos(a) * d; }
    else { x = rand() * T; z = rand() * T; }
    const base = big ? rr(1.6, 3.4) : rr(0.35, 1.3);
    const s = S(base * rr(0.8, 1.3), base * rr(0.55, 1.0), base * rr(0.8, 1.3)), q = qY(rand() * 6.28, rr(-0.3, 0.3), rr(-0.3, 0.3)), tone = pick(rockTones);
    if (!clearOfSites(x, z, big ? 3 : 0)) continue;
    if (rockGap > 0 && base > 0.9) { const r0 = (s.x + s.z) * 0.47; if (colliders.some((c) => { if (c.off) return false; const g = Math.hypot(wrapD(c.x - x), wrapD(c.z - z)) - c.r - r0; return g > 0 && g < rockGap; })) continue; } // (hooks: the lever rocks.gap; every number for the rock is drawn first, so the zone's run is the same)
    const it = { x, y: 0, z, q, s, color: tone, big }, solid = base > 0.9 && (!keepOff || keepOff(x, z)); // (seated once the bed is shaped, below: where a rock lies does not depend on it)
    if (solid) L.begin(big ? 'boulder' : 'rock', { x, z }, { id: `${big ? 'boulder' : 'rock'}-${i + 1}`, fields: { size: [r2(s.x), r2(s.y), r2(s.z)] } }); // (named by the draw it came from, so that one kept off the nursery's way moves no other's name) // (freeze: a rock big enough to stop the fish is layout; the rest is dressing)
    rocks.push(it);
    if (solid) { const c = { x, y: 0, z, r: (s.x + s.z) * 0.47 }; colliders.push(c); rockSolids.push([it, c]); L.end(); } // (one in the bloom is taken out as it is scattered, and stops nothing)
  }
  // (freeze) what the file adds by hand: made here, before the bed is shaped round it, each from a run of numbers of its own
  L.additions((kind, t) => { const ownR = randNow, ownD = drandNow, h = [...t.id].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7); randNow = rng(seed * 977 + h); drandNow = rng(seed * 977 + h + 1);
    if (kind === 'column') column(t.x, t.z, t.h ?? 4, { yaw: t.yaw ?? 0, capital: t.capital !== false, sawn: !!t.sawn });
    else if (kind === 'fallen') fallen(t.x, t.z, t.len ?? 4, t.yaw ?? 0);
    else if (kind === 'boulder' || kind === 'rock') { const [sx, sy, sz] = t.size || [2.4, 1.6, 2.4], it = { x: t.x, y: 0, z: t.z, q: qY(t.yaw ?? 0, 0.1, -0.08), s: S(sx, sy, sz), color: rockTones[0], big: kind === 'boulder' }, c = { x: t.x, y: 0, z: t.z, r: (sx + sz) * 0.47 };
      rocks.push(it); colliders.push(c); rockSolids.push([it, c]); }
    randNow = ownR; drandNow = ownD; });

  yield;
  // (bed.js, step B) the dunes, drifts, hollows and pits, now that everything built stands and the rocks' places are known
  if (shaped) { yield 'bed'; shape = yield* shapeBed(rocks.filter((k) => k.big)); }
  for (const k of rocks) { k.y = (shape && k.big ? drawnY(k.x, k.z, (k.s.x + k.s.z) * 0.2) : drawnY(k.x, k.z)) + k.s.y * 0.2; delete k.big; } // (a big rock with the bed shaped: by the lowest of its footprint, so a scour pit never leaves it hanging)
  for (const [it, c] of rockSolids) { c.y = it.y; if (shape) c.lift = it.y - (drawnBuilt(it.x, it.z) + it.s.y * 0.2); c.hull = placeHull(rockPlanes(), it); c.drawn = it; rockOwn.add(it); } // (c.drawn: the rock as drawn, whose height a later levelling of the bed may move, world.level; the ball's c.y is left as it was) // (the job "solid": what of it stops the fish, at play, is the rock as drawn: solidfit.js)
  yield;
  scatter(G.rock, mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true })), rocks);

  // everything that grows shares one kind of material: it may sway with the water, and faces marked for it give light
  const plant = (o) => mat(growing(o, time, wake));
  const grownAt = {}; // where the things that answer the fish stand, by kind, for the checks and the pictures
  // ------------------------------------------------------------ kelp, swaying
  zone('kelp'); if (F.kelp) {
    const kelpMat = plant({ sway: 1, give: 0.25 });
    const kelpTones = tonesOf('kelp'), kelp = [];
    for (let c = 0, clumps = dense(F.kelp); c < clumps; c++) {
      yield;
      const cx = rand() * T, cz = rand() * T, n = 3 + Math.floor(rand() * 7), tall = rr(3, 7.5);
      for (let i = 0; i < n; i++) {
        const a = rand() * 6.28, d = rr(0, 2.8), x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, w = rr(1.3, 2.2), hgt = tall * rr(0.6, 1.1), yaw = rand() * 6.28, tone = pick(kelpTones);
        if (clearOfSites(x, z)) kelp.push({ x, y: drawnY(x, z) - 0.15, z, q: qY(yaw), s: S(w, hgt, w), color: tone });
      }
    }
    for (const [x, z] of spots.kelpRows || []) kelp.push({ x, y: drawnY(x, z) - 0.15, z, q: qY(rand() * 6.28), s: S(1.6, rr(3.6, 4.6), 1.6), color: pick(kelpTones) });
    yield;
    for (const k of kelp) if (keeperReach(k.x, k.z)) { k.s.x = Math.min(k.s.x, 1.5); k.s.z = Math.min(k.s.z, 1.5); k.s.y = Math.min(k.s.y, KG.grass); } // (review polish) low on the Keeper's ground
    scatter(G.kelp, kelpMat, (grownAt.kelp = kelp), { receive: false });
  }

  // ------------------------------------------------------------ coral near the big rocks; lower down, things that make their own light
  yield;
  zone('coral'); const coralTones = tonesOf('staghorn'), tableTones = tonesOf('tablecoral');
  const fingers = [], tables = [];
  for (let i = 0, n = dense(F.coral); i < n; i++) {
    const c = pick(reefs), a = rand() * 6.28, d = rr(1.8, 8), x = c[0] + Math.sin(a) * d, z = c[1] + Math.cos(a) * d;
    const s = rr(0.8, 1.9), q = qY(rand() * 6.28, rr(-0.12, 0.12), rr(-0.12, 0.12)), tone = pick(coralTones), finger = rand() < 0.62;
    if (clearOfSites(x, z)) (finger ? fingers : tables).push({ x, y: drawnY(x, z) - 0.1, z, q, s: S(s), color: finger ? tone : tableTones[coralTones.indexOf(tone) % tableTones.length] });
  }
  for (const g of grownFingers) { const color = dpick(coralTones), c = capCoral(g); if (c) (c.table ? tables : fingers).push(onStone({ ...c, color: c.table ? tableTones[coralTones.indexOf(color) % tableTones.length] : color })); }
  const coralMat = mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }));
  scatter(G.finger, coralMat, fingers, { cast: false });
  scatter(G.table, coralMat, tables);
  zone('glow'); const glowTones = tonesOf('lantern'), penTones = tonesOf('seapen'), lanterns = [], pens = [];
  for (let i = 0, n = dense(F.glow); i < n; i++) {
    yield;
    const c = rand() < 0.7 ? pick(reefs) : [rand() * T, rand() * T], a = rand() * 6.28, d = rr(0.5, 9), x = c[0] + Math.sin(a) * d, z = c[1] + Math.cos(a) * d;
    const hgt = rr(0.5, 1.9), q = qY(rand() * 6.28, rr(-0.25, 0.25), rr(-0.25, 0.25)), tone = pick(glowTones);
    if (clearOfSites(x, z)) (i % 3 === 2 ? pens : lanterns).push({ x, y: drawnY(x, z) - 0.05, z, q, s: i % 3 === 2 ? S(1.5, hgt * 0.9 + 0.4, 1.5) : S(1.25, hgt * 0.75 + 0.35, 1.25), color: i % 3 === 2 ? penTones[glowTones.indexOf(tone) % penTones.length] : tone });
  }
  for (const [x, z] of spots.glowRows || []) lanterns.push({ x, y: drawnY(x, z) - 0.05, z, q: qY(rand() * 6.28), s: S(1.3, rr(1.2, 1.6), 1.3), color: glowTones[0] });
  for (const g of grownBulbs) { const color = dpick(glowTones); if (!g.gone) lanterns.push(onStone({ ...g, s: S(g.s.x * 1.1, g.s.y * 1.6 + 0.2, g.s.z * 1.1), color })); }
  scatter(G.lantern, plant({ sway: 0.3, glow: 1.15, give: 0.2 }), lanterns, { cast: false, receive: false });
  scatter(G.pen, plant({ sway: 0.3, glow: 1.15, shy: 1 }), (grownAt.seapen = pens), { cast: false, receive: false });

  // ------------------------------------------------------------ the bed itself: what lives and lies on it, band by band
  zone('bed-dressing'); {
    const at = (list) => dense(list[floor] || 0); // each list is counted for a BASE square, band by band
    const open = (pad = 1) => { for (let t = 0; t < 8; t++) { const x = drand() * T, z = drand() * T; if (clearOfSites(x, z, pad)) return [x, z]; } return null; };
    const byReef = (r0, r1) => { for (let t = 0; t < 8; t++) { const c = dpick(reefs), a = drand() * 6.28, d = dr(r0, r1), x = c[0] + Math.sin(a) * d, z = c[1] + Math.cos(a) * d; if (clearOfSites(x, z, 1)) return [x, z]; } return null; };
    const strew = (n, where, make) => { const out = []; for (let i = 0; i < n; i++) { const p = where(); if (p) { const it = make(p[0], p[1]); if (it) out.push(it); } } return out; };
    const flat = (tones, s0, s1, lift = 0.012) => (x, z) => ({ x, y: drawnY(x, z) + lift, z, q: lie(x, z), s: S(dr(s0, s1)), color: dpick(tones) });
    const rooted = (tones, s0, s1, sink = 0.06) => (x, z) => { const sz = dr(s0, s1); return { x, y: drawnY(x, z) - sink * sz, z, q: qY(drand() * 6.28, dr(-0.1, 0.1), dr(-0.1, 0.1)), s: S(sz), color: dpick(tones) }; };
    const still = plant({ double: false }), stillBoth = plant();
    // seagrass in the green patches of the two bands that have light
    yield;
    { const grass = []; for (let i = 0, n = at([1400, 700]); i < n * 7 && grass.length < n; i++) { if ((i & 255) === 255) yield; const x = drand() * T, z = drand() * T; if (meadow(x, z) > 0.5 && clearOfSites(x, z, 0.5)) grass.push({ x, y: drawnY(x, z) - 0.04, z, q: qY(drand() * 6.28), s: S(dr(1.1, 1.8), dr(0.4, 0.95), dr(1.1, 1.8)), color: dpick(tonesOf('seagrass')) }); }
      yield;
      if (grass.length) scatter(G.tuft, plant({ sway: 1.3, give: 0.35 }), (grownAt.seagrass = grass), { cast: false, receive: false, reach: 44 }); }
    // pebbles and broken shell, in drifts
    yield;
    { const stones = [], tones = tonesOf('pebble');
      for (let c = 0, n = at([170, 170, 190, 210, 200]); c < n; c++) { if ((c & 15) === 15) yield; const p = open(0.5); if (!p) continue; for (let i = 0, k = 3 + Math.floor(drand() * 6); i < k; i++) { const x = p[0] + dr(-1.3, 1.3), z = p[1] + dr(-1.3, 1.3), sz = dr(0.05, 0.2); stones.push({ x, y: drawnY(x, z) - sz * 0.25, z, q: lie(x, z), s: S(sz * dr(0.8, 1.5), sz, sz * dr(0.8, 1.3)), color: dpick(tones) }); } }
      yield;
      scatter(G.pebble, still, stones, { cast: false, reach: 40 }); }
    yield;
    scatter(G.star, still, strew(at([70, 60, 30]), () => open(), flat(tonesOf('starfish'), 0.2, 0.38)), { cast: false, reach: 44 });
    yield;
    scatter(G.brittle, still, strew(at([0, 0, 30, 60, 60]), () => open(), flat(tonesOf('brittlestar'), 0.3, 0.55)), { cast: false, reach: 44 });
    yield;
    scatter(G.urchin, stillBoth, strew(at([44, 40, 30, 20]), () => byReef(1, 6), rooted(tonesOf('urchin'), 0.24, 0.46, 0.02)), { cast: false, reach: 44 });
    yield;
    scatter(G.clam, plant({ shy: 1 }), (grownAt.clam = strew(at([60, 50, 34, 24, 24]), () => open(), flat(tonesOf('clam'), 0.16, 0.32))), { cast: false, reach: 44 });
    yield;
    { const domes = strew(at([30, 16]), () => byReef(2, 8), rooted(tonesOf('braincoral'), 0.5, 1.25, 0.1));
      for (const d of domes) if (d.s.x > 0.8 && (!keepOff || keepOff(d.x, d.z))) { const c = shape ? { x: d.x, y: d.y, z: d.z, r: d.s.x * 0.8, lift: drawnY(d.x, d.z) - drawnBuilt(d.x, d.z) } : { x: d.x, y: d.y, z: d.z, r: d.s.x * 0.8 }; colliders.push(c); dressOwn.set(d, c); dressOwnList.add(c); } // (dressOwn: a dome left out by the footprint rule leaves its ball `gone`: see DRESS)
      scatter(G.brain, still, domes); }
    yield;
    scatter(G.seaFan, plant({ sway: 0.5, give: 0.15 }), strew(at([34, 30, 16]), () => byReef(1.5, 8), rooted(tonesOf('seafan'), 1.0, 2.0)), { receive: false });
    yield;
    scatter(G.sponge, still, strew(at([30, 30, 20]), () => byReef(1.5, 7), rooted(tonesOf('sponge'), 0.7, 1.4)));
    scatter(G.anemone, plant({ sway: 0.9, shy: 1 }), (grownAt.anemone = strew(at([44, 30, 12]), () => byReef(1, 6), rooted(tonesOf('anemone'), 0.6, 1.25, 0.03))), { cast: false });
    scatter(G.lily, plant({ sway: 0.5, shy: 1 }), (grownAt.sealily = strew(at([0, 12, 40, 40, 22]), () => (drand() < 0.6 ? byReef(1, 8) : open()), rooted(tonesOf('sealily'), 0.9, 1.8, 0.02))), { receive: false });
    scatter(G.glass, still, strew(at([0, 0, 14, 40, 40]), () => (drand() < 0.5 ? byReef(1, 8) : open()), rooted(tonesOf('glasssponge'), 0.6, 1.4)));
    scatter(G.worms, plant({ double: false, shy: 1 }), (grownAt.tubeworms = strew(at([0, 0, 0, 30, 50]), () => byReef(0.8, 4), (x, z) => ({ ...rooted(tonesOf('tubeworms'), 0.8, 1.5)(x, z) }))));
  }
  if (bloom) sites.push([bloom.x, bloom.z, bloom.R, 'bloom']);
  if (basinClaim) sites.push([...basinClaim, 'keeper']); // the Keeper's basin (KEEPER_BASIN), claimed likewise
  if (quiet) { for (const [x, z, r] of quiet.claimed) sites.push([x, z, r, 'quiet']); for (const c of quiet.colonnade) sites.push([c.x, c.z, 2, 'quiet']); } // the quiet side's ground, claimed likewise
  if (landmark) for (const [x, z, r] of landmark.ground) sites.push([x, z, r, 'landmark']); // the landmark's (landmarks.js), likewise; openSpot passes over it (the hunters' homes are moved off it from a run of their own: foes.js)
  if (quiet) { // what grows only on the quiet side
    scatter(G.coralHead, plant({ double: false }), (grownAt.coralhead = quietGrown.heads));
    scatter(G.seaRod, plant({ sway: 0.6, give: 0.2 }), (grownAt.searod = quietGrown.rods), { receive: false });
    // (review polish) no two stems alike, by each stem's own place in the list and no new number drawn: every second one is the mirror image (its
    // blades on the other side), a third turned further off the current, and each leans a little and is a little wider or taller than the last
    quietGrown.tall.forEach((it, i) => { const f = (k) => ((i * k) % 1 + 1) % 1, turn = (f(0.618034) - 0.5) * 0.5 + (i % 3 === 2 ? 0.35 * (i % 2 ? 1 : -1) : 0);
      it.q.multiply(qY(turn, (f(0.381966) - 0.5) * 0.14, (f(0.754878) - 0.5) * 0.14)); it.s.x *= (i % 2 ? -1 : 1) * (0.88 + 0.24 * f(0.569840)); it.s.z *= 0.88 + 0.24 * f(0.245122); it.s.y *= 0.92 + 0.16 * f(0.430160); });
    const giant = scatter(G.giantKelp, plant({ sway: 1, give: 0.25, glow: KELP_GLOW }), (grownAt.giantkelp = quietGrown.tall), { receive: false });
    // (review polish) its shadow is half a shadow, as a clear jelly's is: drawn into the shadow map as a chequer, which the soft filter averages, so the
    // bed is not printed with sharp combs (kelp is thin and lets the sun through)
    if (giant.shade) { const d = mat(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }));
      d.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('void main() {', 'void main() {\n  if (mod(floor(gl_FragCoord.x) + floor(gl_FragCoord.y), 2.0) < 1.0) discard;'); };
      d.customProgramCacheKey = () => 'kelp-shade-half'; giant.shade.customDepthMaterial = d; } } // its ground, claimed only now that everything scattered by chance has been, so that no stream of chance was asked for more

  // ------------------------------------------------------------ drifting specks and slow light shafts
  const dressEnd = colliders.length; // (what stands from here on came after the dressing: see clearDressing below)
  zone('specks'); const SPECKS = 320, BOX = new THREE.Vector3(46, 16, 46);
  const sp = new Float32Array(SPECKS * 3), spBase = new Float32Array(SPECKS * 3);
  for (let i = 0; i < SPECKS * 3; i++) spBase[i] = rand();
  const spGeo = new THREE.BufferGeometry();
  spGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  yield;
  const specks = add(new THREE.Points(spGeo, mat(new THREE.PointsMaterial({ color: '#f1fbf8', size: 0.07, transparent: true, opacity: 0.55, depthWrite: false }))));
  specks.frustumCulled = false;
  owned.push({ dispose: () => spGeo.dispose() });

  const rays = [];
  if (F.shafts) {
    const shaftMat = mat(new THREE.MeshBasicMaterial({ map: G.beam, color: '#ebfff0', transparent: true, opacity: F.shafts, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }));
    for (let i = 0; i < 9; i++) {
      const m = add(new THREE.Mesh(new THREE.PlaneGeometry(rr(3.5, 7), 34), shaftMat));
      m.userData = { x: rand() * 70, z: rand() * 70, ph: rand() * 6.28 };
      m.frustumCulled = false;
      rays.push(m);
    }
  }

  // ------------------------------------------------------------ all the stonework, instanced once every builder has added its pieces
  zone('jars'); { const nurseJ = lateNursery ? null : nurse; // (freeze: over a frozen band the jars are chosen as without the nursery, and one that falls in its ground is then left out, below)
    const places = sites.slice(1).filter(([x, z, r, what]) => r >= 5 && !what && (!hall || farFrom(x, z, hall.x, hall.z, hall.R + 8)) && (!nurseJ || urns.every((u) => farFrom(x, z, u.x, u.z, 12))));
    const roomy = (x, z, r) => !nurseJ || nurseJ.rooms.every((o) => farFrom(x, z, o.x, o.z, o.r + r));
    const nurseOut = (x, z, r) => lateNursery && (!nurse.rooms.every((o) => farFrom(x, z, o.x, o.z, o.r + r)) || !farFrom(x, z, nurse.jar.x, nurse.jar.z, 12) || sites.some(([sx, sz, sr, what]) => what === 'nursery' && !farFrom(x, z, sx, sz, sr * 0.75))); // (onboard2: a jar was set down in the swarm George was learning to wrap)
    for (let i = 0; i < 5 && places.length; i++) { const [sx, sz, r] = places.splice(Math.floor(drand() * places.length), 1)[0], a = drand() * 6.28, p = new THREE.Vector3(sx + Math.sin(a) * r * 0.45, 0, sz + Math.cos(a) * r * 0.45); p.y = drawnBuilt(p.x, p.z) + 1; pushOut(p, 1.3, true); const size = dr(1.9, 2.4); if (roomy(p.x, p.z, 0.42 * size)) { if (nurseOut(p.x, p.z, 0.42 * size)) { const n0 = [urns.length, colliders.length, flags.length]; urnAt(p.x, p.z, size, 'food', `great-jar-${i + 1}`); urns.length = n0[0]; colliders.length = n0[1]; flags.length = n0[2]; } else { if (shape) levelCore(p.x, p.z, 0.5 * size + 1, 3); urnAt(p.x, p.z, size, 'food', `great-jar-${i + 1}`); } } } } // (bed.js: a jar stands on level ground, its ring of flags with it)
  const single = [];
  yield;
  for (const u of urns) { u.mesh = add(new THREE.Mesh(G.jar, mat(new THREE.MeshLambertMaterial({ color: u.color, vertexColors: true, side: THREE.DoubleSide })))); u.mesh.scale.setScalar(u.size); u.mesh.rotation.y = drand() * 6.28; u.mesh.castShadow = true; u.mesh.frustumCulled = false; single.push(u); }
  yield;
  if (nurse) for (const h of nurse.hoops) { h.mesh = add(new THREE.Mesh(G.wreath, mat(new THREE.MeshLambertMaterial({ color: district, vertexColors: true, emissive: '#ffe9b0', emissiveIntensity: 0 })))); h.mesh.scale.setScalar(h.r); h.mesh.rotation.y = nurse.dir; h.mesh.castShadow = true; h.mesh.frustumCulled = false; single.push(h); }

  // the parts of the puzzles that move: a capstan's head, the hoops of a row of windows, and the lid of every cache
  { const paint = () => mat(new THREE.MeshLambertMaterial({ color: district, vertexColors: true, emissive: '#ffe9b0', emissiveIntensity: 0 }));
    for (const p of puzzles) {
      const c = p.cache, wide = p.kind === 'vent' ? 1.75 : 2.35;
      c.lid = { mesh: add(new THREE.Mesh(G.drum, paint())), x: c.x, y: c.y, z: c.z }; c.lid.mesh.scale.set(wide, 0.14, wide); c.lid.mesh.castShadow = true; c.lid.mesh.frustumCulled = false; single.push(c.lid);
      if (p.kind === 'capstan') { const g = add(new THREE.Group()), m = paint(), ring = new THREE.Mesh(G.coil, m); ring.scale.setScalar(1.25); ring.castShadow = true; g.add(ring);
        for (const a of [0, Math.PI / 2]) { const bar = new THREE.Mesh(G.block, m); bar.scale.set(0.13, 0.13, 3.1); bar.position.y = -0.07; bar.rotation.y = a; bar.castShadow = true; g.add(bar); }
        p.head = { mesh: g, x: p.x, y: p.y, z: p.z, mat: m }; single.push(p.head); }
      if (p.kind === 'windows') for (const h of p.hoops) { h.mesh = add(new THREE.Mesh(G.wreath, paint())); h.mesh.scale.setScalar(h.r); h.mesh.rotation.y = p.dir; h.mesh.castShadow = true; h.mesh.frustumCulled = false; single.push(h); }
    } }
  // The top of a column with the snapped end of its shaft still on it: lying on its side on the bed, hanging upright under whoever carries it.
  for (const f of fragments) { const g = add(new THREE.Group()), stone = mat(new THREE.MeshLambertMaterial({ color: stoneTones[0], vertexColors: true })), cushion = new THREE.Mesh(G.echinus, stone), neck = new THREE.Mesh(G.stump, stone),
      slab = new THREE.Mesh(G.block, mat(new THREE.MeshLambertMaterial({ color: district, vertexColors: true, emissive: district, emissiveIntensity: 0.2 })));
    slab.scale.set(1.5, 0.18, 1.5); slab.position.y = 0.2; neck.rotation.x = Math.PI; cushion.castShadow = slab.castShadow = neck.castShadow = true; g.add(neck, cushion, slab); g.scale.setScalar(0.8); g.rotation.set(f.tilt, f.yaw, 0, 'YXZ'); f.mesh = g; f.slab = slab; single.push(f); }
  // The mural's stonework and its three carvings. A carving is a flat sign standing a little proud of its panel: dark until it is lit.
  // Each is drawn in a square a metre across, x to the right and y up, from triangles and bars.
  const SIGNS = (() => {
    const draw = (fn) => { const m = mesher(), tri = (a, b, c) => m.tri([a[0], a[1], 0], [b[0], b[1], 0], [c[0], c[1], 0], '#ffffff'), quad = (a, b, c, d) => { tri(a, b, c); tri(a, c, d); };
      const bar = (p, q, w) => { const dx = q[0] - p[0], dy = q[1] - p[1], L = Math.hypot(dx, dy) || 1, nx = (-dy / L) * w / 2, ny = (dx / L) * w / 2; quad([p[0] + nx, p[1] + ny], [q[0] + nx, q[1] + ny], [q[0] - nx, q[1] - ny], [p[0] - nx, p[1] - ny]); };
      const gem = (x, y, r, a = 0, long = 1) => { const c = Math.cos(a), sn = Math.sin(a), P = (u, v) => [x + u * c - v * sn, y + u * sn + v * c]; quad(P(r * long, 0), P(0, r), P(-r * long, 0), P(0, -r)); };
      fn({ tri, quad, bar, gem }); const g = m.geometry(); owned.push({ dispose: () => g.dispose() }); return g; };
    const arc = (bar, r, from, to, n, w) => { for (let i = 0; i < n; i++) { const a = from + ((to - from) * i) / n, b = from + ((to - from) * (i + 1)) / n; bar([Math.sin(a) * r, Math.cos(a) * r], [Math.sin(b) * r, Math.cos(b) * r], w); } };
    return {
      // a swarm with a body going round it: the ring not quite closed, its head a little bigger than its tail
      swarm: draw(({ bar, gem }) => { arc(bar, 0.36, 0.5, 5.9, 12, 0.075); gem(Math.sin(0.5) * 0.36, Math.cos(0.5) * 0.36, 0.075, -0.5 + 1.57, 1.5);
        for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.3; gem(Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0.042, -a, 2.1); } gem(0, 0, 0.042, 0.4, 2.1); }),
      // a cache: a stone box, its lid lifted, and what was in it going up
      cache: draw(({ quad, bar, gem }) => { quad([-0.27, -0.36], [0.27, -0.36], [0.23, -0.08], [-0.23, -0.08]); bar([-0.3, 0.05], [0.2, 0.19], 0.085); gem(-0.06, 0.3, 0.05); gem(0.16, 0.36, 0.038); gem(-0.24, 0.34, 0.032); }),
      // the mural itself, its three carvings as three stones: for what is won by lighting a whole one
      mural: draw(({ bar, gem }) => { bar([-0.4, -0.33], [0.4, -0.33], 0.1); bar([-0.38, 0.31], [0.38, 0.31], 0.09); bar([-0.33, -0.3], [-0.33, 0.28], 0.06); bar([0.33, -0.3], [0.33, 0.28], 0.06); for (const x of [-0.19, 0, 0.19]) gem(x, -0.01, 0.07); }),
      // an offering to the rift: a column top going down between the rift's two walls, the depth under it as three falling marks
      offer: draw(({ tri, quad, gem }) => { const fan = (pts) => { for (let k = 1; k < pts.length - 1; k++) tri(pts[0], pts[k], pts[k + 1]); };
        for (const sd of [-1, 1]) fan([[0.44, -0.42], [0.44, 0.1], [0.16, 0.1], [0.22, -0.1], [0.18, -0.22], [0.3, -0.42]].map(([x, y]) => [x * sd, y])); // the two walls, the bed's edge at their tops
        const a = 0.42, c = Math.cos(a), sn = Math.sin(a), P = (x, y) => [0.02 + x * c - y * sn, 0.2 + x * sn + y * c]; // the column top, tipping as it goes in
        quad(P(-0.15, 0.06), P(0.15, 0.06), P(0.15, 0), P(-0.15, 0)); quad(P(-0.11, 0), P(0.11, 0), P(0.06, -0.08), P(-0.06, -0.08)); quad(P(-0.035, -0.08), P(0.035, -0.08), P(0.035, -0.13), P(-0.035, -0.13));
        gem(-0.01, -0.06, 0.04); gem(0.01, -0.18, 0.032); gem(0, -0.29, 0.024); }),
      // the crab's claw, for a keeper beaten: the sign in the nest's place for the Horn (the mural carried the keepers' own signs until the offering took their place)
      // (the ancestors' gate) a swarm going down between the rift's two walls: five fish in a curve, heads down, the lowest deepest
      dive: draw(({ tri, gem }) => { const fan = (pts) => { for (let k = 1; k < pts.length - 1; k++) tri(pts[0], pts[k], pts[k + 1]); };
        for (const sd of [-1, 1]) fan([[0.44, -0.44], [0.44, 0.0], [0.2, 0.0], [0.25, -0.18], [0.2, -0.3], [0.3, -0.44]].map(([x, y]) => [x * sd, y]));
        for (const [x, y, r] of [[-0.3, 0.36, 0.05], [-0.13, 0.31, 0.05], [0.02, 0.2, 0.048], [0.04, 0.03, 0.044], [0.0, -0.16, 0.04], [-0.02, -0.33, 0.034]]) gem(x, y, r, -1.25, 2.2); }),
      // (the ancestors' gate) the long body following down: a wave of a body, its crest at the head, diving
      follow: draw(({ bar, gem, tri }) => { const P = []; for (let i = 0; i <= 10; i++) { const t = i / 10; P.push([-0.32 + 0.5 * t + 0.1 * Math.sin(t * 9), 0.4 - 0.78 * t]); }
        for (let i = 0; i < 10; i++) bar(P[i], P[i + 1], 0.09 - i * 0.005); gem(P[10][0], P[10][1] - 0.03, 0.06, -1.3, 1.6);
        for (let i = 1; i < 6; i++) { const [x, y] = P[i]; tri([x, y], [x - 0.12, y + 0.08], [x - 0.04, y + 0.1]); } }),
      claw: draw(({ tri, quad }) => { quad([-0.36, -0.38], [-0.08, -0.4], [0.14, -0.06], [-0.14, 0.1]); tri([-0.14, 0.1], [0.12, 0.38], [0.32, 0.16]); tri([-0.14, 0.1], [0.32, 0.16], [0.06, 0.02]); tri([0.14, -0.06], [0.4, 0.02], [0.16, -0.24]); }),
    }; })();
  // The nest (NEST). One group, moved with the world as it comes round; everything in it is placed from the start point.
  let nestAt = null;
  if (nest && floor === 0 && !nursery) { const g = add(new THREE.Group()), yaw = NEST.yaw, fw = [Math.sin(yaw), Math.cos(yaw)], rt = [Math.cos(yaw), -Math.sin(yaw)];
    const at = (f, r) => [SPAWN.x + fw[0] * f + rt[0] * r, SPAWN.z + fw[1] * f + rt[1] * r], here = (x, y, z) => new THREE.Vector3(x - SPAWN.x, y, z - SPAWN.z);
    const stoneMat = mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true })), nm = new THREE.Matrix4(), nc = new THREE.Color(), flat = new THREE.Quaternion(), turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), upside = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI);
    const lay = (geo, items) => { if (!items.length) return null; const m = new THREE.InstancedMesh(geo, stoneMat, items.length); items.forEach((it, i) => { m.setMatrixAt(i, nm.compose(it.p, it.q || flat, it.s)); m.setColorAt(i, nc.set(it.color)); });
      m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); owned.push({ dispose: () => m.dispose() }); return m; };
    // the line: a stone every `step`, the two ends standing and painted
    const L = nest.record > 0 ? nest.record * 0.312 + 0.5 : 0, n = Math.round(L / NEST.step), tones = tonesOf('pebble'), stones = [];
    for (let i = 0; i <= n && n > 0; i++) { const [x, z] = at(0.5 - (i / n) * L, NEST.line), p = new THREE.Vector3(x, drawnY(x, z) - 0.03, z), pb = new THREE.Vector3(x, drawnBuilt(x, z) - 0.03, z), q = pb.clone(); pushOut(q, 0.15, true); if (q.distanceToSquared(pb) > 1e-6) continue; // not where something stands (asked against the bed as it was built: bed.js)
      const end = i === 0 || i === n, k = 0.2 + 0.035 * Math.sin(i * 2.3); stones.push({ p: here(p.x, p.y, p.z), q: turned, s: end ? new THREE.Vector3(0.24, 0.75, 0.24) : new THREE.Vector3(k, k * 0.9, k * 1.2), color: end ? district : tones[i % tones.length] }); }
    lay(G.pebble, stones);
    // the places for shells: a kerb under each row, a dish at each place, and under the first of the found ones a column top that was hauled
    const places = [], dishes = [], blocks = [], stumps = [], cushions = [], S = NEST.stand; let stood = 0;
    (nest.places || []).forEach((pl, i) => { const row = i < 5 ? 0 : 1, [x, z] = at(0.4 - (i % 5) * NEST.gap, NEST.rows[row]), ground = drawnY(x, z), raised = pl.found && stood < (nest.fragments | 0); let top = ground + 0.12;
      if (raised) { stood++; const neck = ground + 0.9 * S - 0.14; stumps.push({ p: here(x, neck, z), q: upside, s: new THREE.Vector3(S, S, S), color: stoneTones[0] }); cushions.push({ p: here(x, neck, z), s: new THREE.Vector3(S, S, S), color: stoneTones[0] });
        blocks.push({ p: here(x, neck + 0.2 * S, z), q: turned, s: new THREE.Vector3(1.5 * S, 0.18 * S, 1.5 * S), color: district }); top = neck + 0.38 * S; }
      dishes.push({ p: here(x, top, z), s: new THREE.Vector3(0.62, 0.07, 0.62), color: pl.found ? stoneTones[1 % stoneTones.length] : new THREE.Color(stoneTones[0]).multiplyScalar(0.6) });
      // a kind that has to be won has, lying in its dish, the sign of what wins it: dark until that has been done, lit ever after
      if (pl.sign) { const sg = new THREE.Mesh(SIGNS[pl.sign === 'guard' ? 'claw' : pl.sign], mat(new THREE.MeshLambertMaterial({ color: pl.open ? '#fff1c4' : '#3a4a52', vertexColors: true, side: THREE.DoubleSide, emissive: '#ffdf9a', emissiveIntensity: pl.open ? 0.8 : 0 })));
        sg.rotation.set(-Math.PI / 2, yaw + Math.PI, 0, 'YXZ'); sg.position.set(x - SPAWN.x, top + 0.078, z - SPAWN.z); sg.scale.setScalar(0.52); sg.userData.sign = pl.sign; g.add(sg); }
      places.push({ type: pl.type, found: !!pl.found, sign: pl.sign || null, open: pl.open !== false, raised, x: x - SPAWN.x, y: top + 0.07 + NEST.lift, z: z - SPAWN.z, top: top + 0.07 }); });
    for (const r of places.length ? NEST.rows : []) { const [x, z] = at(0.4 - 2 * NEST.gap, r); blocks.push({ p: here(x, drawnY(x, z) - 0.06, z), q: turned, s: new THREE.Vector3(0.9, 0.18, 4.7), color: stoneTones[0] }); }
    lay(G.drum, dishes); lay(G.block, blocks); lay(G.stump, stumps); lay(G.echinus, cushions);
    nestAt = { x: SPAWN.x, y: 0, z: SPAWN.z, mesh: g, group: g, places, line: L, stones: stones.length, stood, yaw }; single.push(nestAt); }
  // ---- The descent's checkpoint (5 Dec): one nest on every band, where the fish comes back after a death and where the shells of the build it went down
  // the rift with wait for their slots. The first band's is its start (the nest above, or the nursery's start). On the bands below, a spot near where
  // a fish arrives from the rift above (the start: world.spawn), worked out from what the world holds, drawing no number from any run and building
  // nothing here, so every band is built exactly as before (fingerprints untouched): `bandNest.at(avoid)` gives the first of a fixed ring of spots
  // round the start (from the side away from the rift, 7 to 17 m out) clear of every claimed site, the keeper's ground and the basin, the rift, the
  // palace hall and anything solid, and that `avoid(x, z)` (main.js: the octopus's garden, the hunters' homes) lets be; `bandNest.lay(at)` builds it
  // there (main.js levels the bed under it first, as it does for the garden), in the band's stone and paint: a kerb with eight dishes in two rows,
  // one for each shell slot of the longest body, and a painted stone standing at each end so it is seen from the water above.
  // ring: the pale standing stones round it (n spaced round, those within `gap` rad of the start's side left out; `f`, `r` the ellipse's half-axes across
  // and along the kerb; `tall` front to back, m; `pale` how far the stone's tone goes toward bone-white; `paint` every second stone this far to the band's
  // paint). glow: the light the dishes and stones give of their own (`dishLit`, `stoneLit`: [band 2's, more by band 5]), steady. pool: the soft light
  // on the bed under it, `r` m, [band 2's strength, more by band 5]
  const BAND_NEST = { R: 2.6, rings: [7, 8.5, 10, 12, 14.5, 17], turns: 16, rows: [-0.55, 0.55], gap: 0.95, per: 4, stand: 1.25, lift: 0.3,
    ring: { n: 12, gap: 0.6, f: 2.05, r: 3.05, tall: [1.1, 2.1], pale: 0.6, paint: 0.35 },
    glow: { light: '#ffe6b0', dish: '#f2e6cc', dishLit: [0.35, 0.45], stoneLit: [0.08, 0.3] },
    pool: { r: 3.8, light: [0.12, 0.28] } };
  const bandNest = floor === 0 ? null : (() => {
    const N = BAND_NEST, away = Math.atan2(wrapD(SPAWN.x - goal.x), wrapD(SPAWN.z - goal.z));
    const clear = (x, z) => sites.every(([sx, sz, r]) => farFrom(x, z, sx, sz, r + N.R)) && riftClear(x, z, N.R + 3) && (!basinClaim || farFrom(x, z, basinClaim[0], basinClaim[1], basinClaim[2] + N.R + 2))
      && (!keeperW || farFrom(x, z, keeperW.x, keeperW.z, (KG.leash || 0) + (KG.reach || 0) + N.R + 4)) && (!hall || farFrom(x, z, hall.x, hall.z, hall.R + N.R + 6))
      && colliders.every((c) => c.off || farFrom(x, z, c.x, c.z, (c.r || 0) + N.R + 0.4));
    const spots = []; for (const r of N.rings) for (let k = 0; k < N.turns; k++) { const a = away + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI * 2 / N.turns), x = SPAWN.x + Math.sin(a) * r, z = SPAWN.z + Math.cos(a) * r; spots.push({ x, z }); }
    const face = (x, z) => Math.atan2(wrapD(SPAWN.x - x), wrapD(SPAWN.z - z)); // it faces the start: a fish coming down sees its dishes
    const at = (avoid = () => false) => { const h = L.hand('nest'); if (h) return { x: h.x, z: h.z, y: drawnY(h.x, h.z), yaw: face(h.x, h.z), hand: true }; // (hooks: moved by hand, world/edits.js `b<band>.nest`; it faces the start from there, as anywhere)
      const s0 = spots.find((p) => clear(p.x, p.z) && !avoid(p.x, p.z)) || spots.find((p) => clear(p.x, p.z)) || spots[0]; return { x: s0.x, z: s0.z, y: drawnY(s0.x, s0.z), yaw: face(s0.x, s0.z) }; };
    let built = null;
    function lay(o) {
      if (built) return built;
      const g = add(new THREE.Group()), yaw = o.yaw, fw = [Math.sin(yaw), Math.cos(yaw)], rt = [Math.cos(yaw), -Math.sin(yaw)], C = o;
      const P = (f, r) => [C.x + fw[0] * f + rt[0] * r, C.z + fw[1] * f + rt[1] * r], here = (x, y, z) => new THREE.Vector3(x - C.x, y, z - C.z);
      const stoneMat = mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true })), nm = new THREE.Matrix4(), nc = new THREE.Color(), flat = new THREE.Quaternion(), turned = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
      const lay1 = (geo, items) => { const m = new THREE.InstancedMesh(geo, stoneMat, items.length); items.forEach((it, i) => { m.setMatrixAt(i, nm.compose(it.p, it.q || flat, it.s)); m.setColorAt(i, nc.set(it.color)); });
        m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); owned.push({ dispose: () => m.dispose() }); return m; };
      const places = [], dishes = [], blocks = [], ends = [];
      N.rows.forEach((f, row) => { const [bx, bz] = P(f, 0); blocks.push({ p: here(bx, drawnY(bx, bz) - 0.06, bz), q: turned, s: new THREE.Vector3(N.per * N.gap + 0.5, 0.2, 0.9), color: stoneTones[0] });
        for (let i = 0; i < N.per; i++) { const [x, z] = P(f, (i - (N.per - 1) / 2) * N.gap), top = drawnY(x, z) + 0.12;
          dishes.push({ p: here(x, top, z), s: new THREE.Vector3(0.62, 0.07, 0.62), color: N.glow.dish });
          places.push({ x: x - C.x, y: top + 0.07 + N.lift, z: z - C.z, top: top + 0.07, slot: row * N.per + i }); } });
      // (descent2) the nest reads on every band from where a fish arrives: a ring of pale standing stones round the kerb, open toward the start (the way
      // the fish comes in), the dishes and the stones giving a steady soft light of their own (deeper bands more), and a soft pool of light on the bed
      // under it (one draw call). Nothing in it moves or pulses. The stones are not solid, as the painted end stones before them were not
      const k = floor / 4, pale = new THREE.Color(stoneTones[0]).lerp(new THREE.Color('#f4ecdc'), N.ring.pale), tall = N.ring.tall;
      for (let i = 0; i < N.ring.n; i++) { const a = (i + 0.5) / N.ring.n * Math.PI * 2; if (Math.cos(a) > Math.cos(N.ring.gap)) continue; // (open toward the start: +fw)
        const f = Math.cos(a) * N.ring.f, r = Math.sin(a) * N.ring.r, [x, z] = P(f, r), h = tall[0] + (tall[1] - tall[0]) * (0.5 - 0.5 * Math.cos(a)) * (0.85 + 0.15 * ((i * 7) % 3) / 2);
        ends.push({ p: here(x, drawnY(x, z) - 0.05, z), q: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + a), s: new THREE.Vector3(0.42, h, 0.3), color: pale.clone().lerp(new THREE.Color(district), N.ring.paint * ((i % 2) ? 0 : 1)) }); }
      const glowMat = (base, add) => { const m = mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, emissive: new THREE.Color(N.glow.light), emissiveIntensity: base + add * k })); return m; };
      const dishM = lay1(G.drum, dishes); dishM.material = glowMat(N.glow.dishLit[0], N.glow.dishLit[1]); lay1(G.block, blocks);
      const ringM = lay1(G.block, ends); ringM.material = glowMat(N.glow.stoneLit[0], N.glow.stoneLit[1]);
      { const R = N.pool.r, seg = 40, pos = [0, 0, 0], col = [1, 1, 1], idx = [], c0 = new THREE.Color(N.glow.light);
        for (let j = 0; j < seg; j++) { const a = (j / seg) * Math.PI * 2; pos.push(Math.sin(a) * R * 0.45, 0, Math.cos(a) * R * 0.45, Math.sin(a) * R, 0, Math.cos(a) * R); col.push(0.55, 0.55, 0.55, 0, 0, 0); }
        for (let j = 0; j < seg; j++) { const a = 1 + j * 2, b = 1 + ((j + 1) % seg) * 2; idx.push(0, b, a, a, b, a + 1, a + 1, b, b + 1); }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setIndex(idx);
        const pm = new THREE.Mesh(geo, mat(new THREE.MeshBasicMaterial({ color: c0.multiplyScalar(N.pool.light[0] + N.pool.light[1] * k), vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
        pm.position.set(0, drawnY(C.x, C.z) + 0.04, 0); pm.renderOrder = 1; pm.frustumCulled = false; g.add(pm); owned.push({ dispose: () => geo.dispose() }); }
      built = { x: C.x, y: 0, z: C.z, yaw, mesh: g, group: g, places, band: floor }; single.push(built); // (moved with the world as it comes round, as the first band's nest is)
      return built;
    }
    return { at, lay, get built() { return built; }, spots, clear };
  })();
  if (mural) { const g = add(new THREE.Group()), lambert = (color, more) => mat(new THREE.MeshLambertMaterial({ color, vertexColors: true, ...more }));
    const block = (color, x, y, z, sx, sy, sz, more) => { const m = new THREE.Mesh(G.block, lambert(color, more)); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    const shade = new THREE.Color(stoneTones[0]).multiplyScalar(0.62);
    block(stoneTones[1 % stoneTones.length], 0, 0, 0, 4.5, 0.42, 1.05); block(stoneTones[0], 0, 0.42, 0, 3.95, 2.45, 0.44);
    mural.top = block(district, 0, 2.87, 0, 4.35, 0.26, 0.66, { emissive: district, emissiveIntensity: 0 });
    mural.signs.forEach((sg, i) => { const x = (i - 1) * 1.26; block(shade, x, 1.06, 0.2, 1.06, 1.06, 0.06).castShadow = false;
      const geo = SIGNS[sg.kind], m = new THREE.Mesh(geo, mat(new THREE.MeshLambertMaterial({ color: '#3a4a52', vertexColors: true, side: THREE.DoubleSide, emissive: '#ffdf9a', emissiveIntensity: 0 })));
      m.position.set(x, 1.59, 0.262); m.scale.setScalar(1.08); g.add(m); sg.mesh = m; });
    g.rotation.y = mural.yaw; mural.mesh = g; single.push(mural); }
  // A cleaning station: a coral head on a mound with a sponge or two at its foot, its cleaners over it, and a pale ring that fills as they work.
  yield;
  const cleanKit = stations.length ? swarmKit('cleaner', { glow: Math.max(F.fishGlow, 0.2) }) : null, cleanMat = cleanKit && mat(cleanKit.material), cleanSize = new THREE.Vector3();
  const cleanMesh = cleanKit && add(new THREE.InstancedMesh(cleanKit.geometry, cleanMat, stations.length * CLEAN.fish));
  if (cleanMesh) { cleanMesh.frustumCulled = false; cleanMesh.castShadow = true; owned.push({ dispose: () => cleanKit.dispose() }); }
  for (const st of stations) { const g = add(new THREE.Group()), coral = tonesOf('braincoral'), tube = tonesOf('sponge'), lit = 0.1 + 0.25 * F.fishGlow;
    const part = (geo, color, x, y, z, sx, sy = sx, sz = sx) => { const m = new THREE.Mesh(geo, mat(new THREE.MeshLambertMaterial({ color, vertexColors: true, emissive: color, emissiveIntensity: geo === G.rock ? 0 : lit }))); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.castShadow = m.receiveShadow = true; g.add(m); return m; };
    part(G.rock, stoneTones[0], 0, 0.1, 0, 1.55, 0.8, 1.45); part(G.brain, coral[floor % coral.length], 0.1, 0.62, -0.05, 0.78); part(G.brain, coral[(floor + 3) % coral.length], -0.95, 0.3, 0.6, 0.42);
    part(G.sponge, tube[floor % tube.length], 1.05, 0.2, 0.55, 0.8); part(G.sponge, tube[(floor + 1) % tube.length], 0.75, 0.15, -1.0, 0.6);
    g.rotation.y = st.yaw; st.mesh = g; single.push(st);
    st.ring = add(new THREE.Line(ringGeo.clone(), ringYes)); st.arc = add(new THREE.Line(ringGeo.clone(), arcYes)); owned.push({ dispose: () => { st.arc.geometry.dispose(); st.ring.geometry.dispose(); } });
    st.marks = bodyMarks(); add(st.marks.points); owned.push(st.marks); st.whole = { share: 0, reach: CLEAN.reach }; // (kept in an object of its own: tools/digest.mjs fingerprints a station's plain numbers, and this is state, not layout)
    st.inside = add(new THREE.Line(ringGeo.clone(), insideYes)); st.inside.frustumCulled = false; st.inside.visible = false; owned.push({ dispose: () => st.inside.geometry.dispose() });
    for (const o of [st.ring, st.arc]) { o.frustumCulled = false; o.visible = false; } }
  // a jar breaks: what stands there afterwards is its foot, and it no longer stops anyone
  const breakUrn = (u) => { if (u.broken) return false; u.broken = true; u.col.off = true; u.mesh.geometry = G.jarBroken; return true; };

  const stone = mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }));
  yield;
  scatter(G.drum, stone, drums);
  yield;
  scatter(G.block, stone, blocks);
  yield;
  scatter(G.coin, stone, coins, { cast: false });
  scatter(G.hoop, stone, hoops);
  scatter(G.coil, stone, coils);
  scatter(G.shaft, stone, shafts);
  scatter(G.shaftEnd, stone, shaftEnds);
  scatter(G.stump, stone, stumps);
  scatter(G.base, stone, bases);
  scatter(G.echinus, stone, echini);
  scatter(G.flag, stone, flags, { cast: false, reach: 60 });
  scatter(G.rubble, stone, rubbles, { cast: false, reach: 60 });
  yield;
  scatter(G.shard, mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide })), shards, { cast: false, reach: 40 });
  scatter(G.jar, stone, jars);
  scatter(G.jarBroken, mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide })), jarsBroken);
  // the landmark, built now that everything else stands (it reads the drawn bed only after the rest has: see the bloom's note): its solids, and each of
  // its pieces one instanced mesh in the band's stone (the temple's two-sided: its dome is seen from inside), and the temple's shaft of light
  if (landmark) {
    yield;
    if (shape) { const R = landmark.ground[0][2] - 0.5; let a = -99, b = -99; // (bed.js) chosen and seated by the bed as it was; seated again by its highest point on the bed as it is
      for (const k of [0, 0.5, 1]) for (let i = 0; i < (k ? 12 : 1); i++) { const t = (i / 12) * Math.PI * 2, x = landmark.x + Math.sin(t) * R * k, z = landmark.z + Math.cos(t) * R * k; a = Math.max(a, heightBuilt(x, z)); b = Math.max(b, height(x, z)); }
      landmark.y += b - a; }
    const made = landmark.made = yield* buildLandmarkSteps(landmark, { tones: stoneTones, drawnY: height, shafts: F.shafts }); // (by the bed as meant: asking the drawn bed fills its store of corners in another order, and the bed as drawn moves by a hundred-millionth: the bloom's note) colliders.push(...made.solids); Object.assign(landmark, made.info, { kind: landmark.kind });
    yield;
    if (shape) for (const c of made.solids) c.lift = gridAt(shape.grid, NCELL, CELL, c.x, c.z);
    colliders.push(...made.solids); Object.assign(landmark, made.info, { kind: landmark.kind });
    const two = mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true, side: THREE.DoubleSide }));
    for (const pc of landmark.made.pieces) if (pc.items.length) scatter(pc.geo, pc.geo.userData.piece === 'domedtemple' ? two : stone, pc.items);
    for (const g of landmark.made.owned) owned.push({ dispose: () => g.dispose() });
    if (landmark.shaft) { const m = add(new THREE.Mesh(landmark.shaft.geo, mat(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide }))));
      m.frustumCulled = false; m.visible = false; m.renderOrder = 2; m.rotation.y = landmark.yaw; landmark.shaft.mesh = m; owned.push({ dispose: () => landmark.shaft.geo.dispose() }); }
  }

  // ------------------------------------------------------------ what answers the fish as it goes by. No rule hangs on any of it
  // (the job "solid") what was laid after the dressing and stands on the bed (the jars): the dressing under it is taken out too, as the garden's is
  clearDressing(colliders.slice(dressEnd).filter((c) => !c.off && c.top !== undefined).map((c) => ({ x: c.x, z: c.z, r: c.r, top: c.top })));
  // ---- the ancestors' gate (ANCESTOR_GATE): laid now that the whole band stands, by a rule and nothing drawn; heights by drawnPeek (the store of corners
  // is not touched, so nothing asked after it moves by a hair)
  let gate = null;
  if (rift && !last) {
    const Gt = ANCESTOR_GATE, half = Gt.span / 2, muralSide = mural ? Math.sign(wrapD(mural.x - rift.x) * rift.tx + wrapD(mural.z - rift.z) * rift.tz) || 1 : 1;
    const frame = (u, side, back) => { const a = riftMid(u) + side * (riftW(u) + back), x = rift.x + rift.tx * u + rift.nx * a, z = rift.z + rift.tz * u + rift.nz * a, yaw = Math.atan2(-side * rift.nx, -side * rift.nz);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw); return { x, z, yaw, posts: [[x - rx * half, z - rz * half], [x + rx * half, z + rz * half]], fx, fz }; };
    const near = (lists, x, z, r) => lists.some((l) => l.some((p) => !farFrom(x, z, p.x, p.z, r)));
    const stonework = [blocks, drums, shafts, shaftEnds, bases, stumps, echini, rubbles, flags, coins, hoops, coils, jars, jarsBroken, shards];
    const ok = (g, strict) => { const pts = [...g.posts, [g.x, g.z], [g.x - g.fx * 1.2, g.z - g.fz * 1.2]];
      if (pts.some(([x, z]) => riftIn(x, z) > -1.1)) return false;
      const ys = g.posts.map(([x, z]) => drawnPeek(x, z)); if (Math.abs(ys[0] - ys[1]) > 1.1) return false;
      if (!pts.every(([x, z]) => colliders.every((c) => c.off || farFrom(x, z, c.x, c.z, (c.hull ? c.hull.R : c.r) + Gt.clear)))) return false;
      if (!pts.every(([x, z]) => sites.every(([sx, sz, r]) => farFrom(x, z, sx, sz, r * 0.75 + 2)))) return false;
      if (keeperW && pts.some(([x, z]) => keeperReach(x, z, 2) || !farFrom(x, z, keeperW.x, keeperW.z, floor === 0 ? 16 : KEEPER_BASIN.claim + 2))) return false;
      if (basinClaim && !farFrom(g.x, g.z, basinClaim[0], basinClaim[1], basinClaim[2] + 3)) return false;
      if (mural && !farFrom(g.x, g.z, mural.x, mural.z, 9)) return false;
      if (!farFrom(g.x, g.z, SPAWN.x, SPAWN.z, 20)) return false;
      if (strict && pts.slice(0, 3).some(([x, z]) => near(stonework, x, z, Gt.pieces))) return false;
      return true; };
    let pick = null;
    // the first band's bribe stone stands on the near bank, `along` 23 to 32 m from the middle (bribe.js layStone, laid by main.js once the band is
    // built, from what the band holds then: asked here of the same, so the gate keeps `stone[0]` m off it)
    const stone = floor === 0 && keeperW ? (() => { try { const left = new Set(dropped); return layStone({ keeperGround: { x: keeperW.x, z: keeperW.z }, rift: { ...rift, in: riftIn, w: riftW, mid: riftMid }, spawn: SPAWN, wrap: wrapD,
      react: { mural, fragments }, solids: colliders.filter((c) => !left.has(c)), sites, urns }); } catch { return null; } })() : null;
    const stoneR = BRIBE.top * BRIBE.scale;
    const stoneBank = (u, side, back) => { if (!stone) return false; const g = frame(u, side, back); return [...g.posts, [g.x, g.z]].some(([x, z]) => !farFrom(x, z, stone.x, stone.z, stoneR + Gt.stone[0])); };
    find: for (const strict of [true, false]) for (const side of [-1, 1]) for (const sg of [muralSide, -muralSide]) for (const s of Gt.along) for (const back of Gt.back) {
      const u = sg * s; if (Math.abs(u) > rift.half - 6 || riftW(u) < 3 || stoneBank(u, side, back)) continue;
      const g = frame(u, side, back); if (ok(g, strict)) { pick = { ...g, u, side, back }; break find; } }
    if (!pick) pick = { ...frame(muralSide * Gt.along[0], -1, Gt.back[0]), u: muralSide * Gt.along[0], side: -1, back: Gt.back[0], forced: true }; // (never in 60 worlds tried: said by tools/gate_check.mjs)
    L.begin('gate', { x: pick.x, z: pick.z, yaw: pick.yaw }, { id: 'gate' });
    gate = { x: pick.x, z: pick.z, y: 0, yaw: pick.yaw, u: pick.u, side: pick.side, forced: !!pick.forced, lit: 0, want: false, mesh: null };
    { const ys = pick.posts.map(([x, z]) => drawnPeek(x, z)); gate.y = Math.min(...ys, drawnPeek(pick.x, pick.z)) - 0.12; }
    const topP = gate.y + Gt.plinth[1] + Gt.post[2] + Gt.cap[1], lintelY = topP + Gt.lintel[0] / 2;
    for (const [x, z] of pick.posts) gateSolids.push({ x, z, r: 0.74, top: topP, gate: true });
    { const rx = Math.cos(pick.yaw), rz = -Math.sin(pick.yaw), reach = half + Gt.lintel[2]; for (let i = -2; i <= 2; i++) gateSolids.push({ x: pick.x + rx * reach * i / 2, y: lintelY, z: pick.z + rz * reach * i / 2, r: 0.62, gate: true }); }
    for (const c of gateSolids) c.thing = `b${floor + 1}.gate`;
    L.obj(gate); { const f = L.end(); if (f && L.frozen) { const w = band.things.find((t) => t.id === f.id); if (w && w.yaw !== undefined && Math.abs(w.yaw - gate.yaw) > 6e-4) gate.yaw = w.yaw; } }
    // where it stands now (moved by a hand edit, if one moved it), and where the rift's middle line is in front of it: the swarm dives there
    { const fx = Math.sin(gate.yaw), fz = Math.cos(gate.yaw), rx = Math.cos(gate.yaw), rz = -Math.sin(gate.yaw); Object.assign(gate, { fx, fz, rx, rz, span: Gt.span, top: topP + Gt.lintel[0], under: topP - gate.y });
      let k = 0; for (; k < 40; k += 0.5) if (riftIn(gate.x + fx * k, gate.z + fz * k) > 0) break; // the rift's line ahead
      const u = wrapD(gate.x + fx * k - rift.x) * rift.tx + wrapD(gate.z + fz * k - rift.z) * rift.tz, dx = rift.x + rift.tx * u + rift.nx * riftMid(u), dz = rift.z + rift.tz * u + rift.nz * riftMid(u);
      gate.out = { x: gate.x + wrapD(dx - gate.x), z: gate.z + wrapD(dz - gate.z), y: rift.y - rift.step, u }; gate.lip = k; }
    // its dressing: what grows where its feet and its sill stand is taken out (as under the jars, the garden and the Mason's den)
    gate.posts = [-1, 1].map((k) => [gate.x + gate.rx * half * k, gate.z + gate.rz * half * k]);
    gate.cleared = clearDressing([...gate.posts.map(([x, z]) => ({ x, z, r: Gt.plinth[0] * 0.8 })), ...[-0.5, 0, 0.5].map((k) => ({ x: gate.x + gate.rx * half * k, z: gate.z + gate.rz * half * k, r: Gt.sill[2] / 2 + 0.3 }))]);
    // drawn: all its stone one mesh, all its carvings one mesh (two draw calls, and the shadow); in its own frame, x across, +z toward the rift, y up from its foot
    { const g = add(new THREE.Group()), st = mesher(), sg = mesher(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3();
      const box = (w, h, d, x, y, z, colour) => st.add(G.block, m4.compose(v.set(x, y, z), q.identity(), s.set(w, h, d)), colour);
      const [pw, ph, pd] = Gt.post, [bw, bh, bd] = Gt.plinth, [cw, chh, cd] = Gt.cap, [lh, lr, ld] = Gt.lintel, shade = new THREE.Color(stoneTones[0]).multiplyScalar(0.62);
      const s0 = stoneTones[0], s1 = stoneTones[1 % stoneTones.length], s2 = stoneTones[2 % stoneTones.length], ly = bh + ph + chh, len = Gt.span + 2 * lr;
      box(Gt.sill[0], Gt.sill[1], Gt.sill[2], 0, 0, 0, s1);
      for (const k of [-1, 1]) { const x = k * half; box(bw, bh, bd, x, 0, 0, s1); box(pw, ph, pd, x, bh, 0, s0); box(cw, chh, cd, x, bh + ph, 0, s2);
        box(pw * 0.82, pw * 0.82, 0.07, x, bh + ph * 0.52, -pd / 2 - 0.02, shade); } // the panel its carving stands proud of, on the side a fish comes from
      box(len, lh, ld, 0, ly, 0, s0); for (const x of [-1.75, 0, 1.75]) box(0.86, 0.72, 0.06, x, ly + 0.09, -ld / 2 - 0.02, shade); box(0.86, 0.72, 0.06, 0, ly + 0.09, ld / 2 + 0.02, shade);
      let cy = ly + lh; for (const [w, h, d] of Gt.crown) { box(w, h, d, 0, cy, 0, district); cy += h; } // the crown in the band's paint, as the quiet side's arches wear
      const sign = (kind, x, y, z, rx, ry, k) => sg.add(SIGNS[kind], m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, 0, 'YXZ')), s.setScalar(k)), '#ffffff');
      for (const k of [-1, 1]) sign('follow', k * half, bh + ph * 0.52 + pw * 0.41, -pd / 2 - 0.07, 0, Math.PI, pw * 0.74); // on the posts, facing inland
      sign('swarm', -1.75, ly + 0.45, -ld / 2 - 0.07, 0, Math.PI, 0.66); sign('dive', 0, ly + 0.45, -ld / 2 - 0.07, 0, Math.PI, 0.7); sign('swarm', 1.75, ly + 0.45, -ld / 2 - 0.07, 0, Math.PI, 0.66);
      sign('dive', 0, ly + 0.45, ld / 2 + 0.07, 0, 0, 0.7); // and the dive on the rift's side
      // lying on the top, for a camera looking down: the swarms at the lintel's ends, the dive on the crown
      sign('swarm', -(len / 2 - 0.62), ly + lh + 0.012, 0, -Math.PI / 2, Math.PI, 0.9); sign('swarm', len / 2 - 0.62, ly + lh + 0.012, 0, -Math.PI / 2, Math.PI, 0.9); sign('dive', 0, cy + 0.012, 0, -Math.PI / 2, Math.PI, 0.66);
      const stoneGeo = st.geometry(), signGeo = sg.geometry(); owned.push({ dispose: () => { stoneGeo.dispose(); signGeo.dispose(); } });
      const stoneM = new THREE.Mesh(stoneGeo, mat(new THREE.MeshLambertMaterial({ color: '#ffffff', vertexColors: true }))); stoneM.castShadow = stoneM.receiveShadow = true; stoneM.name = 'gate-stone';
      const signMat = mat(new THREE.MeshLambertMaterial({ color: Gt.dark, vertexColors: true, side: THREE.DoubleSide, emissive: district, emissiveIntensity: 0 }));
      const signM = new THREE.Mesh(signGeo, signMat); signM.name = 'gate-signs';
      g.add(stoneM, signM); g.position.set(gate.x, gate.y, gate.z); g.rotation.y = gate.yaw; g.name = 'gate'; for (const o of [g, stoneM, signM]) o.frustumCulled = false;
      gate.mesh = g; gate.material = signMat; single.push(gate);
      const dark = new THREE.Color(Gt.dark), lit = new THREE.Color(district).lerp(new THREE.Color('#fff4dc'), 0.55), glow = Gt.glow[0] + (Gt.glow[1] - Gt.glow[0]) * (floor / 3);
      // lit: the carvings come up in the band's paint over `ease` seconds once its keeper is dealt with, and stay so (no pulse); at once when `now`
      gate.light = (on, dt = 0, now = false) => { gate.want = !!on; const was = gate.lit; gate.lit = now ? (on ? 1 : 0) : clamp(gate.lit + (on ? 1 : -1) * dt / Gt.ease, 0, 1);
        if (gate.lit === was && !now) return; const k = gate.lit * gate.lit * (3 - 2 * gate.lit); signMat.color.copy(dark).lerp(lit, k); signMat.emissiveIntensity = glow * k; };
      gate.light(false, 0, true); }
  }
  zone('answers');
  // Silt: where a body moves close over the bed, puffs of it lift, spread and thin away. Close is as close as the fish can swim: it is
  // held about a metre and a half off the bed (rig.js), so a fish kept down against it trails silt, and one swimming free does not.
  const DUST = 72, dustGeo = new THREE.IcosahedronGeometry(1, 1), dustFade = new THREE.InstancedBufferAttribute(new Float32Array(DUST), 1);
  dustGeo.setAttribute('fade', dustFade); owned.push({ dispose: () => dustGeo.dispose() });
  const silt = new THREE.Color(F.bed).lerp(new THREE.Color('#f1e8c9'), 0.5);
  const dustMat = mat(new THREE.MeshLambertMaterial({ color: silt, emissive: silt, emissiveIntensity: 0.2, transparent: true, opacity: 0.74, depthWrite: false }));
  dustMat.onBeforeCompile = (sh) => { // each puff has its own fade, and none has an outline
    sh.vertexShader = `attribute float fade;\nvarying float vFade;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vFade = fade;')}`;
    sh.fragmentShader = `varying float vFade;\n${sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= vFade * pow(smoothstep(0.05, 0.9, abs(dot(normalize(normal), isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)))), 1.3);\n#include <opaque_fragment>')}`;
  };
  const dust = add(new THREE.InstancedMesh(dustGeo, dustMat, DUST)); dust.frustumCulled = false; dust.visible = false; // not drawn at all while there is none
  const puffs = Array.from({ length: DUST }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 1, life: 1, size: 0 }));
  { const gone = new THREE.Matrix4().makeScale(0, 0, 0); for (let i = 0; i < DUST; i++) dust.setMatrixAt(i, gone); }
  let puffNext = 0, puffsLive = 0;
  const SILT = [1.35, 1.95]; // metres over the bed: all of it rises from under a body this low, none from under one this high
  // one puff of silt let go at a place, with a push: for whatever else in the band breathes (a vent, a cache thrown open)
  const puffAt = (x, y, z, vx, vy, vz, size, life) => { const pf = puffs[puffNext]; puffNext = (puffNext + 1) % DUST; pf.p.set(x, y, z); pf.v.set(vx, vy, vz); pf.age = 0; pf.life = life; pf.size = size; puffsLive = DUST; };
  const puffUp = (x, z, vx, vz, k) => { const pf = puffs[puffNext]; puffNext = (puffNext + 1) % DUST;
    pf.p.set(x + (Math.random() - 0.5) * 0.36, height(x, z) + 0.08, z + (Math.random() - 0.5) * 0.36); pf.v.set(vx * 0.2 + (Math.random() - 0.5) * 0.5, 0.28 + Math.random() * 0.4, vz * 0.2 + (Math.random() - 0.5) * 0.5);
    pf.age = 0; pf.life = 1.0 + Math.random() * 1.1; pf.size = (0.16 + Math.random() * 0.22) * (0.7 + 0.6 * k); };

  // Pilot fish: a few to a band, waiting along the way to the well. When the fish comes by they fall in beside its body and ride
  // there. They keep up with a swim but not with a sprint; left behind, they wait where they are for it to come back.
  const pilotKit = swarmKit('pilot', { glow: F.fishGlow }), pilotMat = mat(pilotKit.material), PILOTS = 5, pilotSize = new THREE.Vector3().setScalar(pilotKit.scale);
  const pilotMesh = add(new THREE.InstancedMesh(pilotKit.geometry, pilotMat, PILOTS)); pilotMesh.frustumCulled = false; pilotMesh.castShadow = true;
  const pilots = Array.from({ length: PILOTS }, (_, i) => { const [x, z] = along(9 + (i / (PILOTS - 1)) * Math.max(goalDist - 26, 12), (i % 2 ? -1 : 1) * xr(4, 8)), y = height(x, z) + xr(1.7, 2.8);
    return { hx: x, hz: z, hy: y, p: new THREE.Vector3(x, y, z), v: new THREE.Vector3(), riding: false, wait: 0, lost: 0, slot: 0.14 + 0.66 * ((i * 0.618) % 1), side: i % 2 ? 1 : -1, out: xr(0.5, 0.8), lift: xr(-0.3, 0.22), ph: xr(0, 6.28), yaw: xr(0, 6.28), pitch: 0 }; });

  // Chimes: every bar of every set is one instance, moved only while it swings.
  const chimeBars = chimeSets.flatMap((cs) => cs.bars); chimeBars.forEach((b, i) => { b.i = i; });
  const chimeTone = new THREE.Color(tint('#d9ab5a', district, 0.2)), chimeMat = mat(growing({ double: false, glow: lerp(0.25, 1.1, floor / 4) }, time));
  const chimeMesh = chimeBars.length ? add(new THREE.InstancedMesh(G.chime, chimeMat, chimeBars.length)) : null;
  if (chimeMesh) { chimeMesh.frustumCulled = false; chimeMesh.castShadow = true; }

  const stirred = { head: new THREE.Vector3(), speed: 0, was: [], acc: [], ghosts: [0, 1, 2, 3, 4].map(() => ({ p: new THREE.Vector3(), t: 9 })), ghostT: 0, ghostI: 0, rang: [], rings: 0, puffed: 0, fresh: true };
  const sv = new THREE.Vector3(), sw = new THREE.Vector3(), sq = new THREE.Quaternion(), sm = new THREE.Matrix4(), se = new THREE.Euler(0, 0, 0, 'YXZ'), sc3 = new THREE.Vector3(), down = new THREE.Vector3(0, -1, 0), sc = new THREE.Color(), still = new THREE.Quaternion();
  // body: as update() has it, or null when there is no fish to answer
  function stir(dt, focus, body) {
    const S = stirred, J = body && body.joints.length > 2 ? body.joints : null, N = J ? J.length - 1 : 0, W = wake.value, t = time.value;
    // how fast the head is going; a leap (a new dive, a fall down a rift) is not speed
    if (J) { const leap = S.fresh || J[0].distanceToSquared(S.head) > 9; if (leap) { S.was.length = 0; for (const f of pilots) if (f.riding) { f.riding = false; f.wait = 1; f.hx = f.p.x; f.hz = f.p.z; f.hy = f.p.y; } }
      const now = leap || dt <= 0 ? 0 : J[0].distanceTo(S.head) / dt; S.speed += (now - S.speed) * (dt > 0 ? 1 - Math.exp(-8 * dt) : 0); S.head.copy(J[0]); S.fresh = false; } else { S.speed = 0; S.fresh = true; }

    // ---- the wake that what grows answers: along the body, and for a moment where the tail has just been
    const BODY = WAKE - stirred.ghosts.length, LINGER = 2.5; // seconds a thing stays shut after the tail has gone by
    for (let i = 0; i < BODY; i++) { if (J) { const p = J[Math.round((i / (BODY - 1)) * N)]; W[i].set(p.x, p.y, p.z, 1); } else W[i].w = 0; }
    if (J) { S.ghostT += dt; if (S.ghostT > LINGER / S.ghosts.length) { S.ghostT = 0; const g = S.ghosts[S.ghostI]; S.ghostI = (S.ghostI + 1) % S.ghosts.length; g.p.copy(J[N]); g.t = 0; } }
    S.ghosts.forEach((g, i) => { g.t += dt; const k = J ? clamp(1 - g.t / LINGER, 0, 1) : 0; W[BODY + i].set(g.p.x, g.p.y, g.p.z, k * k * (3 - 2 * k)); });
    { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const w of W) if (w.w > 0) { x0 = Math.min(x0, w.x); x1 = Math.max(x1, w.x); z0 = Math.min(z0, w.z); z1 = Math.max(z1, w.z); }
      if (x1 >= x0) wake.bound.value.set((x0 + x1) / 2, (z0 + z1) / 2, Math.hypot(x1 - x0, z1 - z0) / 2 + 2.8); else wake.bound.value.set(0, 0, 0); } // the circle on the bed outside which nothing is near enough to answer

    // ---- silt
    if (J && dt > 0) {
      const each = Math.min(5.5, 34 / (Math.floor(N / 3) + 1)); // a long body raises no more of it than there are puffs to show
      for (let e = 0, j = 0; j <= N; e++, j += 3) {
        const p = J[j], was = S.was[e] || (S.was[e] = p.clone());
        const vx = (p.x - was.x) / dt, vz = (p.z - was.z) / dt, sp = Math.hypot(vx, (p.y - was.y) / dt, vz); was.copy(p);
        if (sp < 1.3 || sp > 40) { S.acc[e] = 0; continue; }
        const clear = p.y - height(p.x, p.z);
        if (clear > SILT[1] || clear < -0.6) continue;
        S.acc[e] = (S.acc[e] || 0) + dt * each * clamp((sp - 1) / 4, 0.25, 1.5) * clamp((SILT[1] - clear) / (SILT[1] - SILT[0]), 0, 1);
        while (S.acc[e] >= 1) { S.acc[e] -= 1; puffUp(p.x, p.z, vx, vz, clamp(sp / 6, 0, 1)); S.puffed++; puffsLive = DUST; }
      }
    }
    if (puffsLive > 0) { puffsLive = 0;
      for (let i = 0; i < DUST; i++) { const pf = puffs[i]; if (pf.age >= pf.life) continue;
        pf.age += dt; const k = pf.age / pf.life;
        if (k >= 1) { dustFade.array[i] = 0; dust.setMatrixAt(i, sm.makeScale(0, 0, 0)); continue; }
        pf.v.multiplyScalar(Math.exp(-1.7 * dt)); pf.p.addScaledVector(pf.v, dt);
        const s = pf.size * (1 + 2.5 * (1 - (1 - k) * (1 - k)));
        dustFade.array[i] = Math.min(1, k * 9) * (1 - k) * (1 - k); dust.setMatrixAt(i, sm.compose(pf.p, still, sc3.set(s, s * 0.6, s))); puffsLive++; }
      dust.instanceMatrix.needsUpdate = true; dustFade.needsUpdate = true; }
    dust.visible = puffsLive > 0;

    // ---- pilot fish
    let swum = 0;
    pilots.forEach((f, i) => {
      let tx, ty, tz, top, ahead = null;
      f.wait = Math.max(0, f.wait - dt);
      if (!f.riding && J && f.wait <= 0 && S.speed > 0.4 && f.p.distanceToSquared(J[0]) < 64) { f.riding = true; f.lost = 0; }
      if (f.riding && J) {
        const j = clamp(Math.round(f.slot * N), 1, N - 1), c = J[j];
        sv.subVectors(J[j - 1], J[j + 1]); sv.y = 0; if (sv.lengthSq() < 1e-6) sv.set(0, 0, 1); sv.normalize(); ahead = sv;
        const slow = clamp(1 - S.speed / 1.2, 0, 1), out = f.out * (1 + 0.8 * slow) + 0.1 * Math.sin(t * 1.3 + f.ph); // it gives the body more room when the body is still
        tx = c.x + sv.z * f.side * out + sv.x * 0.3 * Math.sin(t * 0.8 + f.ph); tz = c.z - sv.x * f.side * out + sv.z * 0.3 * Math.sin(t * 0.8 + f.ph); ty = c.y + f.lift + 0.12 * Math.sin(t * 1.1 + f.ph * 2); top = 5.2;
        if (f.p.distanceToSquared(c) > 144) { f.lost += dt; if (f.lost > 2.5) { f.riding = false; f.wait = 1.5; f.hx = f.p.x; f.hz = f.p.z; f.hy = f.p.y; } } else f.lost = 0;
      } else { // waiting: a slow turn about its place
        f.riding = false;
        const hx = f.hx + T * Math.round((focus.x - f.hx) / T), hz = f.hz + T * Math.round((focus.z - f.hz) / T);
        if (Math.abs(hx - f.p.x) > T / 2 || Math.abs(hz - f.p.z) > T / 2) f.p.set(hx, f.hy, hz); // the world came round: it is on the nearer copy now
        tx = hx + Math.sin(t * 0.5 + f.ph) * 1.3; tz = hz + Math.cos(t * 0.4 + f.ph * 1.3) * 1.3; ty = f.hy + Math.sin(t * 0.7 + f.ph) * 0.3; top = 1.5;
      }
      sw.set(tx - f.p.x, ty - f.p.y, tz - f.p.z); const d = sw.length(); if (d > 1e-4) sw.multiplyScalar(Math.min(top, d * 3.2) / d);
      f.v.lerp(sw, 1 - Math.exp(-5 * dt)); f.p.addScaledVector(f.v, dt); f.p.y = Math.max(f.p.y, height(f.p.x, f.p.z) + 0.35);
      const sp = f.v.length(); swum += sp;
      let yaw = f.yaw, pitch = 0;
      if (sp > 0.3) { yaw = Math.atan2(f.v.x, f.v.z); pitch = -Math.asin(clamp(f.v.y / sp, -0.6, 0.6)); } else if (ahead) yaw = Math.atan2(ahead.x, ahead.z);
      const k = dt > 0 ? 1 - Math.exp(-9 * dt) : 1; f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * k; f.pitch += (pitch - f.pitch) * k;
      pilotMesh.setMatrixAt(i, sm.compose(f.p, sq.setFromEuler(se.set(f.pitch, f.yaw, 0)), pilotSize));
    });
    pilotMesh.instanceMatrix.needsUpdate = true;
    pilotMat.userData.swim.value += dt * (pilotKit.spec.beat[0] + pilotKit.spec.beat[1] * (swum / PILOTS));

    // ---- chimes
    if (chimeMesh) {
      let moved = false;
      for (const cs of chimeSets) {
        const ox = T * Math.round((focus.x - cs.x) / T), oz = T * Math.round((focus.z - cs.z) / T), reseat = ox !== cs.wx || oz !== cs.wz;
        const near = !!J && Math.hypot(cs.x + ox - J[0].x, cs.z + oz - J[0].z) < body.total + 5;
        if (!near && !reseat && cs.awake <= 0) continue;
        cs.wx = ox; cs.wz = oz; cs.awake = Math.max(0, cs.awake - dt);
        for (const b of cs.bars) {
          const bx = b.x + ox, bz = b.z + oz, ox0 = b.ox, oz0 = b.oz;
          let touched = false;
          if (near) { // a body shoulders the bar aside; only the bar itself, not its cord
            const y0 = b.y - b.len - 0.2, y1 = b.y - b.len * 0.42 + 0.15;
            const press = (p, r) => { if (p.y < y0 || p.y > y1) return; const dx = bx + b.ox - p.x, dz = bz + b.oz - p.z, d = Math.hypot(dx, dz); if (d >= r) return; const k = (r - d) / (d || 1e-3); b.ox += (d ? dx : 1e-3) * k; b.oz += dz * k; touched = true; };
            press(body.snout, 0.4); for (let j = 0; j <= N; j++) press(J[j], 0.42);
          }
          if (touched) {
            if (b.held <= 0) { const v = clamp(0.3 + S.speed / 6.4, 0.3, 1); S.rang.push({ note: b.note, v, x: bx, y: b.y - b.len * 0.8, z: bz }); if (S.rang.length > 24) S.rang.shift(); S.rings++; b.lit = 1; }
            b.held = 0.3;
            if (dt > 0) { b.vx = clamp((b.ox - ox0) / dt, -2.2, 2.2); b.vz = clamp((b.oz - oz0) / dt, -2.2, 2.2); }
          } else { // let go, it swings back through the water: slowly, and not for long
            b.held = Math.max(0, b.held - dt);
            b.vx += (-b.ox * 5.5 - b.vx * 1.5) * dt; b.vz += (-b.oz * 5.5 - b.vz * 1.5) * dt; b.ox += b.vx * dt; b.oz += b.vz * dt;
          }
          const far = Math.hypot(b.ox, b.oz), most = b.len * 0.5; if (far > most) { b.ox *= most / far; b.oz *= most / far; }
          b.lit = Math.max(0, b.lit - dt * 1.5);
          if (far > 0.004 || Math.abs(b.vx) + Math.abs(b.vz) > 0.01 || b.lit > 0) cs.awake = 0.5;
          sv.set(b.ox, -Math.sqrt(Math.max(b.len * b.len - far * far, 0.01)), b.oz).normalize();
          chimeMesh.setMatrixAt(b.i, sm.compose(sw.set(bx, b.y, bz), sq.setFromUnitVectors(down, sv).multiply(cs.q), sc3.set(1, b.len, 1)));
          chimeMesh.setColorAt(b.i, sc.copy(chimeTone).multiplyScalar(1 + 1.6 * b.lit));
          moved = true;
        }
      }
      if (moved) { chimeMesh.instanceMatrix.needsUpdate = true; if (chimeMesh.instanceColor) chimeMesh.instanceColor.needsUpdate = true; }
    }
  }

  // ---- the body puzzles (see PUZZLE): each is watched only while the fish is near, and each shows how far along it is by what moves
  const opened = []; // caches opened since this was last read: { kind, x, y, z, food, shell }. main.js feeds the fish from them
  function unseal(p) { p.done = true; p.k = 1; p.cache.open = 1e-3; opened.push({ kind: p.kind, x: p.cache.x, y: p.cache.y + 0.5, z: p.cache.z, food: PUZZLE.food[floor], shell: !!p.cache.shell });
    for (let i = 0; i < 10; i++) { const a = i * 0.63; puffAt(p.cache.x + Math.sin(a) * 0.6, p.cache.y + 0.2, p.cache.z + Math.cos(a) * 0.6, Math.sin(a) * 1.4, 1.2 + 0.5 * Math.random(), Math.cos(a) * 1.4, 0.26, 1.5); } }
  // ---- the mural (MURAL). `earn(kind)` marks a carving as won; it lights when the head is near enough to see it. News: { what: 'sign' | 'whole', i, kind }.
  const muralNews = [], dark = new THREE.Color('#3a4a52'), gilt = new THREE.Color('#fff1c4');
  function earn(kind) { const sg = mural && mural.signs.find((x) => x.kind === kind); if (!sg || sg.earned) return false; sg.earned = true; return true; }
  function carve(dt, focus, body) {
    if (!mural) return;
    const cx = mural.x + T * Math.round((focus.x - mural.x) / T), cz = mural.z + T * Math.round((focus.z - mural.z) / T), head = body ? body.snout : null; mural.cx = cx; mural.cz = cz;
    mural.near = !!head && Math.hypot(head.x - cx, head.z - cz) < MURAL.near; mural.wait = Math.max(0, mural.wait - dt);
    mural.signs.forEach((sg, i) => {
      if (sg.earned && !sg.on && mural.near && mural.wait <= 0) { sg.on = true; mural.wait = MURAL.each; muralNews.push({ what: 'sign', i, kind: sg.kind }); }
      if (sg.on && sg.lit < 1) sg.lit = Math.min(1, sg.lit + dt * 1.6);
      const k = sg.lit, flare = Math.sin(Math.min(1, k) * Math.PI); // it flares as it catches, then settles to a steady light that breathes a little
      sg.mesh.material.emissiveIntensity = k * (0.75 + 0.1 * Math.sin(time.value * 1.7 + i * 2)) + 0.9 * flare; sg.mesh.material.color.copy(dark).lerp(gilt, k); sg.mesh.scale.setScalar(1.08 * (1 + 0.14 * flare));
    });
    if (!mural.whole && mural.signs.every((sg) => sg.lit >= 1)) { mural.whole = true; muralNews.push({ what: 'whole' }); }
    mural.glow += ((mural.whole ? 1 : 0) - mural.glow) * (1 - Math.exp(-2 * dt)); mural.top.material.emissiveIntensity = 0.55 * mural.glow;
    if (muralNews.length > 8) muralNews.shift();
  }
  // ---- the cleaning stations (CLEAN). What happens at one is told through `cleanNews`: { what: 'near' | 'start' | 'tick' | 'done' | 'broke', i, x, y, z, left }.
  const cleanNews = [], outside = [], tq = new THREE.Quaternion(), te = new THREE.Euler(0, 0, 0, 'YXZ'), tm = new THREE.Matrix4(), tv = new THREE.Vector3(), tw = new THREE.Vector3();
  function tend(dt, focus, body) {
    const J = body ? body.joints : null, N = J ? J.length - 1 : 0, head = body ? body.snout : null, t = time.value; let swum = 0;
    stations.forEach((st, si) => {
      const cx = st.x + T * Math.round((focus.x - st.x) / T), cz = st.z + T * Math.round((focus.z - st.z) / T); st.cx = cx; st.cz = cz;
      st.rest = Math.max(0, st.rest - dt);
      const open = st.uses > 0 && st.rest <= 0, d = head ? Math.hypot(head.x - cx, head.z - cz) : 99, R = st.whole.reach = cleanReach(body ? body.total : 0);
      const share = st.whole.share = J ? bodyIn(head, J, cx, cz, R, outside) : 0; // the whole body has to be in the ring, not the head alone
      const over = open && share >= 1 && head.y > st.top - 0.3 && head.y < st.top + 4.5, still = over && stirred.speed < CLEAN.still, was = st.k;
      if (open && d < 9 && !st.near) cleanNews.push({ what: 'near', x: cx, y: st.top, z: cz });
      st.near = open && d < 12; st.on = still;
      if (still) { st.k = Math.min(1, st.k + dt / CLEAN.time); if (!st.live && st.k > 0.1) { st.live = true; cleanNews.push({ what: 'start', x: cx, y: st.top, z: cz }); } }
      else { st.k = Math.max(0, st.k - dt / (over ? 3.5 : 1.2)); if (st.live && st.k <= 0) { st.live = false; cleanNews.push({ what: 'broke', x: cx, y: st.top, z: cz }); } } // a head that stirs loses ground slowly; one that leaves, fast
      const step = (k) => Math.floor(k * 6); if (still && step(st.k) > step(was) && st.k < 1) cleanNews.push({ what: 'tick', i: step(st.k), x: cx, y: st.top, z: cz });
      if (st.k >= 1) { st.k = 0; st.live = false; st.on = false; st.uses--; st.rest = CLEAN.rest; cleanNews.push({ what: 'done', x: cx, y: st.top, z: cz, left: st.uses }); }
      if (cleanNews.length > 16) cleanNews.shift();
      // the ring over it: there while the station has something to give and the fish is about. It is drawn as far round as the share of the body inside
      // it (a bright arc over the faint whole ring; all round when all of it is), the parts still outside are marked warm, and the white arc just inside it fills as the work goes
      const show = st.near; st.ring.visible = show; st.inside.visible = show && share > 0; st.arc.visible = show && st.k > 0.01; st.marks.set(show && share > 0 && share < 1 ? outside : []);
      if (show) { st.ring.position.set(cx, st.top + 0.5, cz); st.ring.scale.setScalar(R); st.inside.position.set(cx, st.top + 0.505, cz); st.inside.scale.setScalar(R); st.inside.geometry.setDrawRange(0, Math.max(2, Math.round(share * 48) + 1));
        st.arc.position.set(cx, st.top + 0.51, cz); st.arc.scale.setScalar(R * 0.9); st.arc.geometry.setDrawRange(0, Math.max(2, Math.round(st.k * 48) + 1)); }
      // its cleaners: turning over the coral head; along the body while they work; gone into the coral while the station rests or is spent
      st.away += ((open ? 0 : 1) - st.away) * (1 - Math.exp(-2.5 * dt));
      st.fish.forEach((f, i) => {
        let tx, ty, tz, top;
        if (st.k > 0.03 && J && open) { const along = (f.slot + 0.22 * Math.sin(t * 0.7 + f.ph)) * N, j = clamp(Math.round(along), 1, N - 1), c = J[j];
          tv.subVectors(J[j - 1], J[j + 1]); tv.y = 0; if (tv.lengthSq() < 1e-6) tv.set(0, 0, 1); tv.normalize();
          const out = 0.2 + 0.06 * Math.sin(t * 3.1 + f.ph); tx = c.x + tv.z * f.side * out; tz = c.z - tv.x * f.side * out; ty = c.y + 0.1 * Math.sin(t * 2.3 + f.ph * 2); top = 3.6; }
        else { const r = 0.55 + 0.45 * Math.sin(t * 0.37 + f.ph * 3) ** 2, a = t * 0.9 * f.side + f.ph; tx = cx + Math.sin(a) * r; tz = cz + Math.cos(a) * r; ty = st.top + 0.45 + 0.3 * Math.sin(t * 1.3 + f.ph) - 0.9 * st.away; top = 1.6; }
        if (f.p.distanceToSquared(tv.set(tx, ty, tz)) > 900) f.p.set(tx, ty, tz); // the world came round
        tw.set(tx - f.p.x, ty - f.p.y, tz - f.p.z); const dd = tw.length(); if (dd > 1e-4) tw.multiplyScalar(Math.min(top, dd * 4) / dd);
        f.v.lerp(tw, 1 - Math.exp(-6 * dt)); f.p.addScaledVector(f.v, dt);
        const sp = f.v.length(); swum += sp; let yaw = f.yaw, pitch = 0;
        if (sp > 0.15) { yaw = Math.atan2(f.v.x, f.v.z); pitch = -Math.asin(clamp(f.v.y / sp, -0.6, 0.6)); }
        const k = dt > 0 ? 1 - Math.exp(-9 * dt) : 1; f.yaw += Math.atan2(Math.sin(yaw - f.yaw), Math.cos(yaw - f.yaw)) * k; f.pitch += (pitch - f.pitch) * k;
        cleanMesh.setMatrixAt(si * CLEAN.fish + i, tm.compose(f.p, tq.setFromEuler(te.set(f.pitch, f.yaw, 0)), cleanSize.setScalar(cleanKit.scale * (1 - st.away))));
      });
    });
    if (cleanMesh) { cleanMesh.instanceMatrix.needsUpdate = true; cleanMat.userData.swim.value += dt * (cleanKit.spec.beat[0] + cleanKit.spec.beat[1] * (swum / (stations.length * CLEAN.fish))); }
  }
  function solve(dt, focus, body) {
    const J = body && body.joints.length > 2 ? body.joints : null, t = time.value, turnA = (a) => Math.atan2(Math.sin(a), Math.cos(a));
    for (const p of puzzles) {
      const ox = T * Math.round((focus.x - p.x) / T), oz = T * Math.round((focus.z - p.z) / T), c = p.cache, lid = c.lid;
      const near = !!J && Math.hypot(p.x + ox - J[0].x, p.z + oz - J[0].z) < 45;
      if (!near && !(c.open > 0 && c.open < 1)) continue;
      const head = J ? J[0] : null;
      if (!p.done && head) {
        if (p.kind === 'capstan') { // swim round it: the head of the capstan turns with the fish and the line draws the lid off
          const hx = head.x - (p.x + ox), hz = head.z - (p.z + oz), d = Math.hypot(hx, hz), a = Math.atan2(hx, hz);
          if (d < PUZZLE.reach && d > 0.45 && Math.abs(head.y - p.y) < 3.2) { if (p.was !== null) p.turn += turnA(a - p.was); p.was = a; }
          else { p.was = null; p.turn -= Math.sign(p.turn) * Math.min(Math.abs(p.turn), 0.8 * dt); } // left alone, it unwinds
          p.k = Math.min(1, Math.abs(p.turn) / (PUZZLE.turns * Math.PI * 2));
          if (p.k >= 1) unseal(p);
        } else if (p.kind === 'windows') { // through all four in one pass, from either end
          p.timer = Math.max(0, p.timer - dt);
          if (p.got > 0 && p.timer <= 0) { p.got = 0; p.next = null; for (const h of p.hoops) h.lit = 0; } // too long between two of them: they go dark
          p.hoops.forEach((h, k) => {
            const dx = head.x - (h.x + ox), dz = head.z - (h.z + oz), along = dx * p.ux + dz * p.uz, off = Math.hypot(dx - along * p.ux, head.y - h.y, dz - along * p.uz), side = Math.sign(along);
            const through = h.side !== 0 && side !== 0 && side !== h.side && Math.abs(along) < 2.5 && off < h.r * 1.2; if (side) h.side = side;
            if (!through) return;
            if (!p.got && (k === 0 || k === p.hoops.length - 1)) { p.next = k; p.step = k === 0 ? 1 : -1; }
            if (k !== p.next) return;
            h.lit = 1; p.got = (p.got || 0) + 1; p.next += p.step; p.timer = PUZZLE.between; stirred.rang.push({ note: p.got, v: 0.9, x: h.x + ox, y: h.y, z: h.z + oz });
            if (p.got >= p.hoops.length) unseal(p);
          });
          p.k = (p.got || 0) / p.hoops.length;
        } else { // lie over the open chimney: its breath stops and the pressure goes to the cap of the other
          const ax = p.x + ox, az = p.z + oz; let over = false;
          for (let j = 0; j < J.length && !over; j++) { const q = J[j]; over = q.y - p.y < 1.25 && q.y > p.y - 0.5 && Math.hypot(q.x - ax, q.z - az) < 0.95; }
          p.press = clamp(p.press + (over ? dt / PUZZLE.plug : -dt / 2.5), 0, 1); p.k = p.press; p.over = over;
          if (p.press >= 1) unseal(p);
        }
      }
      // ---- what shows
      if (p.kind === 'capstan') { p.head.mesh.rotation.y = p.turn; p.head.mat.emissiveIntensity = 0.12 + 0.6 * p.k; Object.assign(p.ring, { x: p.x + ox, z: p.z + oz, left: p.done ? 0 : 1 }); }
      if (p.kind === 'windows') for (const h of p.hoops) h.mesh.material.emissiveIntensity += ((h.lit ? 1 : 0.22 + 0.14 * Math.sin(t * 2.6 + h.x)) - h.mesh.material.emissiveIntensity) * (1 - Math.exp(-8 * dt));
      if (p.kind === 'vent') { p.puff -= dt;
        if (p.puff <= 0) { p.puff = 0.14; const calm = p.done ? 0.5 : 1;
          if (!p.over || p.done) puffAt(p.x + ox + (Math.random() - 0.5) * 0.3, p.y + 0.05, p.z + oz + (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 1.5 * calm + Math.random() * 0.5, (Math.random() - 0.5) * 0.3, 0.2, 1.7);
          if (!p.done && Math.random() < 0.15 + 0.85 * p.press) { const a = Math.random() * 6.28; puffAt(c.x + ox + Math.sin(a) * 0.8, c.y, c.z + oz + Math.cos(a) * 0.8, Math.sin(a) * (0.5 + 1.2 * p.press), 0.3, Math.cos(a) * (0.5 + 1.2 * p.press), 0.11, 0.9); } } }
      // the lid: drawn off by the capstan's line as it turns, rattling on a chimney under pressure, and thrown off when the cache opens
      if (c.open > 0 && c.open < 1) c.open = Math.min(1, c.open + dt / 0.9);
      const o = c.open, e = o * o * (3 - 2 * o), sx = p.kind === 'capstan' ? -p.ax : 0.8, sz = p.kind === 'capstan' ? -p.az : 0.6, slide = (p.kind === 'capstan' ? 1.5 * p.k : 0) + (p.kind === 'capstan' ? 0.5 : 1.9) * e;
      const shake = p.kind === 'vent' && !p.done ? p.press : 0, hop = (p.kind === 'vent' ? 2.4 : 0.25) * Math.sin(Math.PI * o) - (p.kind === 'vent' ? 1.0 : 0.25) * e;
      lid.x = c.x + sx * slide; lid.z = c.z + sz * slide; lid.y = c.y + hop + 0.1 * shake * (0.5 + 0.5 * Math.sin(t * 43));
      lid.mesh.position.set(lid.x + ox, lid.y, lid.z + oz); lid.mesh.rotation.set(0.05 * shake * Math.sin(t * 37), 0, 0.5 * e + 0.05 * shake * Math.sin(t * 29));
      lid.mesh.material.emissiveIntensity = p.done ? 0.1 : 0.1 + 0.5 * p.k;
    }
  }

  // ------------------------------------------------------------ per-frame
  const m4 = new THREE.Matrix4(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), q1 = new THREE.Quaternion(), fwd = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1), none = new THREE.Vector3(0, 0, 0);
  let wrapTimer = 0;
  // what the dressing was last seated for: where the picture was centred, and whether there was a sun to cast by
  const sight = { on: true, sun: null, lit: false, fx: NaN, fy: 0, fz: NaN, light: { ax: 0, ay: 0, az: 0, bx: 0, by: 0, bz: 0, half: 0 }, z: new THREE.Vector3(), x: new THREE.Vector3(), y: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0) };
  // (bed.js) level the ground under a place built after the band was laid (main.js: the octopus's garden, the bonus spring): the dunes and drifts
  // fade out within r, back over the skirt; what is scattered there is set down again on the bed as it now lies. Nothing with the bed flat.
  function levelBed(x, z, r, sk = BED.skirt.level) { const n = levelCore(x, z, r, sk); if (shape) { tcx = tcz = 1e9; sight.fx = Infinity; } return n; } // (the bed and the dressing are laid again at the next frame)
  function levelCore(x, z, r, sk) {
    if (!shape) return 0;
    const c = [+x.toFixed(3), +z.toFixed(3), +r.toFixed(3), sk];
    const key = c.join(','); if ((shape.applied ||= new Set()).has(key)) return 0; shape.applied.add(key); // (once: a place laid again, the switch turned twice)
    const known = shape.loaded && (shape.plan.after || []).some((a) => a.every((v, i) => v === c[i])); // (laid from a saved plan: written down already, done again now)
    const reach = r + sk + CELL * 3, near = [], lying = [], close = (it) => Math.hypot(wrapD(it.x - x), wrapD(it.z - z)) < reach;
    // (the job "solid") a dressing scatter is gone through as it was laid before the footprint rule (`orig`): the drawn bed asked where each piece stood,
    // in the same order, whether it was kept, moved or left out, so that the store of corners fills exactly as it did (the first ask of a corner gives
    // more digits than the stored one, so even the order counts: every layout thing moves by nothing); a moved piece is seated by drawnPeek
    for (const sc of scatters) { if (!sc.orig) { sc.items.forEach((it, i) => { if (close(it)) near.push([sc, it, i, drawnY(it.x, it.z)]); }); continue; }
      const idx = new Map(sc.items.map((it, i) => [it, i]));
      for (const e of sc.orig) { const at = e.st === 'kept' ? e.it : { x: e.gx, z: e.gz }, here = close(at);
        if (e.st === 'kept') { if (here) near.push([sc, e.it, idx.get(e.it), drawnY(e.it.x, e.it.z)]); continue; }
        if (here) drawnY(e.gx, e.gz);
        if (e.st === 'moved' && (here || close(e.it))) near.push([sc, e.it, idx.get(e.it), drawnPeek(e.it.x, e.it.z), e, here]); else if (here) near.push([null, null, -1, 0, e, true]); } }
    for (const list of [rubbles, shards]) for (const it of list) if (close(it)) lying.push([it, drawnY(it.x, it.z)]); // (loose stone not yet scattered, during the build)
    if (!known) (shape.plan.after ||= []).push(c); fadeAfter(shape, shape.plan, c); cornerY.fill(NaN); smallY.fill(NaN);
    for (const [sc, it, i, was, e, fill] of near) { if (e) { if (fill) drawnY(e.gx, e.gz); if (!it) continue; const d = drawnPeek(it.x, it.z) - was; if (d) { it.y += d; sc.base[i * 16 + 13] = it.y; } continue; }
      const d = drawnY(it.x, it.z) - was; if (d) { it.y += d; sc.base[i * 16 + 13] = it.y; } }
    for (const [it, was] of lying) it.y += drawnY(it.x, it.z) - was;
    if (DRESS.on) { const moved = new Set(near.map(([, it]) => it)); for (const sc of new Set(near.map(([sc]) => sc))) if (sc && sc.dress) sc.drop((it) => { // (the job "solid": dressing the levelled bed lifted into a solid is left out)
      if (!moved.has(it) || stoneSet.has(it) || rockOwn.has(it) || !inSolid(it.x, it.y + 0.02, it.z)) return false; droppedDress.push([it.x, it.z, Object.keys(G).find((k) => G[k] === sc.geo0)]); const own = dressOwn.get(it); if (own) own.gone = true; return true; }); }
    return near.length + lying.length;
  }
  function dress(focus, view = sight.view) { // (review polish) update() calls it with no view: the last one main.js gave stands
    if (!sight.sun) sight.sun = scene.children.find((o) => o.isDirectionalLight) || null;
    const sun = sight.sun && sight.sun.castShadow && sight.sun.visible ? sight.sun : null;
    const was = sight.view, viewSame = !view === !was && (!view || (Math.hypot(view.x - was.x, view.z - was.z) < VIEW_REACH.step && Math.abs(view.far - was.far) < VIEW_REACH.step && view.fx * was.fx + view.fz * was.fz > Math.cos(VIEW_REACH.turn))); // (review polish) the camera moved, turned or sees farther
    if (viewSame && Math.hypot(focus.x - sight.fx, focus.z - sight.fz) < SIGHT.step && Math.abs(focus.y - sight.fy) < SIGHT.step && !sun === !sight.lit) return;
    Object.assign(sight, { fx: focus.x, fy: focus.y, fz: focus.z, lit: !!sun, view: view && { ...view } });
    let light = sun || !sight.sun ? null : false; // a scene with no sun of this kind is somebody else's: there, everything casts
    if (sun && sight.on) { // the sun's box, as its shadow camera will lay it: across the rays, about the point it is aimed at (which is the point the picture is centred on)
      const c = sun.shadow.camera, { x, y, z } = sight;
      z.subVectors(sun.position, sun.target.position).normalize(); x.crossVectors(sight.up, z).normalize(); y.crossVectors(z, x);
      light = Object.assign(sight.light, { ax: x.x, ay: x.y, az: x.z, bx: y.x, by: y.y, bz: y.z, half: Math.max(c.right, -c.left, c.top, -c.bottom) + SIGHT.light });
    }
    for (const s of scatters) s.wrap(focus.x, focus.y, focus.z, light, view);
  }
  // ---- the tempers of swarms (TEMPER). What each does is told to whoever is listening through `swarmNews`: { what: 'bolt' | 'part' | 'shy' | 'lit', x, y, z }.
  const swarmNews = [], tell = (what, sc) => { swarmNews.push({ what, x: sc.x, y: sc.y, z: sc.z }); if (swarmNews.length > 12) swarmNews.shift(); };
  // One that bolts: its height is its own. Cornered by a head that is not over it, it climbs; with the head over it, it stays, and goes down with the head
  // but never up to it. Left alone it sinks back to where it hangs.
  function bolting(sc, cx, cz, rest, dt, head) {
    const W = TEMPER.bolt, top = Math.min(rest + W.top, 15.5 - 3.6), hot = sc.threat > 0.3 && sc.left > 0;
    if (!sc.by) sc.by = rest;
    if (!hot) { sc.capped = false; sc.rising = false; sc.by += clamp(rest - sc.by, -W.sink * dt, W.sink * dt); }
    else if (sc.capped || head.y > sc.by + W.over) { sc.capped = true; sc.by = Math.max(height(cx, cz) + 1.6, Math.min(sc.by, Math.max(head.y, sc.by - 4 * dt))); }
    else if (sc.by < top) { sc.by = Math.min(top, sc.by + W.rise * dt); if (!sc.rising) { sc.rising = true; sc.bolted++; tell('bolt', sc); } }
    return sc.by;
  }
  // One that parts in two. Whole, its fish keep to two lobes `gap` either side of the middle along its own line; parted, the two halves' middles are
  // `mid` either side instead, so nothing jumps on the frame it happens. `swell` eases the fish from the size of the old ball to the new.
  function twinning(sc, dt) {
    const W = TEMPER.twin, tw = sc.twin;
    if (!sc.split) {
      if (sc.left > 0 && sc.threat > W.at) {
        const low = SWARMS[LOWER[sc.whole.tier]], was = sc.ball * lerp(2.6 * sc.slack, sc.pack, sc.threat);
        let a = 0, b = 0; for (const f of minnows) if (f.sc === sc && f.alive) { if (f.half) { f.sc = tw; b++; } else a++; }
        Object.assign(sc, { tier: LOWER[sc.whole.tier], n: a, left: a, ball: low.r, slack: 1, split: true, calm: 0, mid: sc.gap, gap: 0, progress: 0 });
        Object.assign(tw, { n: b, left: b, threat: sc.threat, pack: sc.pack, px: sc.px, pz: sc.pz, y: sc.y, burst: 0, progress: 0 });
        sc.swell = tw.swell = was / (low.r * lerp(2.6, sc.pack, sc.threat));
        tell('part', sc);
      }
    } else {
      const both = sc.left > 0 && tw.left > 0, mending = both && sc.calm > W.mend, to = mending ? sc.whole.ball * W.lobes : (W.part + sc.ball * 3) / 2;
      sc.calm = both && sc.threat < 0.1 && tw.threat < 0.1 ? sc.calm + dt : 0;
      sc.mid += (to - sc.mid) * (1 - Math.exp(-(mending ? 1.2 : 3.5) * dt));
      sc.swell = tw.swell = 1 + (sc.swell - 1) * Math.exp(-3 * dt);
      if (mending && Math.abs(sc.mid - to) < 0.05) { // the halves have come together again: one swarm, as it was
        for (const f of minnows) if (f.sc === tw && f.alive) f.sc = sc;
        Object.assign(sc, { ...sc.whole, left: sc.whole.n, slack: W.slack, split: false, gap: sc.mid, mid: 0, swell: 1 });
        Object.assign(tw, { n: 0, left: 0, threat: 0 }); tw.ring.visible = tw.arc.visible = false;
      }
    }
    const m = sc.mid || 0; sc.sx = -sc.ax * m; sc.sz = -sc.az * m; tw.sx = sc.ax * m; tw.sz = sc.az * m;
    sc.least = sc.split ? sc.ball : SWARMS[LOWER[sc.whole.tier]].r; // the smallest ball it can be taken as
  }
  // One that seeks the light: is it in the light of a lantern flower? In the dark it does not bunch, and with the head near it runs: away, and toward the
  // nearest lantern if there is one in reach. Returns whether it is lit, which is whether it can be cornered.
  let lightX = 0, lightZ = 0;
  const lightFrom = (x, z) => { let bd = 1e9; for (const L of lanterns) { const dx = wrapD(L.x - x), dz = wrapD(L.z - z), q = dx * dx + dz * dz; if (q < bd) { bd = q; lightX = dx; lightZ = dz; } } return Math.sqrt(bd); };
  function seeking(sc, cx, cz, d, dt, head) {
    const W = TEMPER.glow, ld = lightFrom(cx, cz), lit = ld < (sc.lit ? W.hold : W.pool), ease = 1 - Math.exp(-3 * dt);
    if (lit && !sc.lit && sc.left > 0 && d < 24) tell('lit', sc);
    sc.lit = lit; sc.slack += ((lit ? 1 : W.slack) - sc.slack) * ease; sc.tall += ((lit ? 0 : W.flat) - sc.tall) * ease;
    sc.fleeing = !lit && sc.left > 0 && d < W.fear;
    if (sc.fleeing) {
      let ax = (cx - head.x) / (d || 1), az = (cz - head.z) / (d || 1);
      if (ld < W.seek) { ax += (lightX / ld) * W.pull; az += (lightZ / ld) * W.pull; }
      const m = Math.hypot(ax, az) || 1;
      if (Math.hypot(sc.px, sc.pz) < W.far) { sc.px += (ax / m) * W.run * dt; sc.pz += (az / m) * W.run * dt; }
      sc.fled += dt; if (!sc.shied) { sc.shied = true; tell('shy', sc); }
    } else if (d > W.fear + 6) sc.shied = false;
    return lit;
  }

  // body: { joints, snout, total (metres, nose to tail), assist (0..1) }
  function update(dt, focus, fishHead, camera, body = null) {
    if (!calm) time.value += dt;
    rebuildTerrain(focus.x, focus.z);
    wrapTimer -= dt;
    dress(focus);
    if (wrapTimer <= 0) { wrapTimer = 0.3; for (const o of single) o.mesh.position.set(o.x + T * Math.round((focus.x - o.x) / T), o.y, o.z + T * Math.round((focus.z - o.z) / T)); }
    if (landmark?.shaft?.mesh && camera) { const sh = landmark.shaft, m = sh.mesh, k = shaftGlow(landmark, camera.position, wrapD); // the temple's light: by how near the camera is (landmarks.js), never a cut
      sh.now = k; m.visible = k > 0.002; m.material.opacity = k; m.position.set(landmark.x + T * Math.round((camera.position.x - landmark.x) / T), landmark.y, landmark.z + T * Math.round((camera.position.z - landmark.z) / T)); }
    const t = time.value;

    // each swarm drifts on its own clock, balls up when the oarfish comes near, and gives way to its body
    const rule = wrapRule(body ? body.assist : 0);
    for (const sc of schools) {
      if (sc.kind === 'twin') twinning(sc, dt); // before it is placed, so that the frame it parts on has both halves where their fish already are
      if (sc.of) sc.clock = sc.of.clock; else sc.clock += dt * (1 - 0.9 * sc.threat);
      let cx = sc.hx + Math.sin(sc.clock * 0.11 + sc.ph) * sc.r + sc.px + (sc.sx || 0), cz = sc.hz + Math.cos(sc.clock * 0.083 + sc.ph * 1.7) * sc.r + sc.pz + (sc.sz || 0);
      cx += T * Math.round((focus.x - cx) / T); cz += T * Math.round((focus.z - cz) / T);
      const d = Math.hypot(cx - fishHead.x, cz - fishHead.z), rest = Math.max(sc.hy, height(cx, cz) + 1.6);
      let cornered = d < 6 + sc.ball * 3 && sc.left > 0;
      if (sc.kind === 'glow') cornered = seeking(sc, cx, cz, d, dt, fishHead) && cornered;
      if (sc.bloom) cornered = sc.bloom.open(sc, fishHead, dt) && cornered; // the fry: only for a head in among the bells
      sc.threat += ((cornered ? 1 : 0) - sc.threat) * (1 - Math.exp(-2.2 * dt));
      if (sc.kind === 'bolt') sc.y = bolting(sc, cx, cz, rest, dt, fishHead);
      else sc.y = lerp(rest, fishHead.y, sc.threat); // a cornered swarm does not flee up or down
      sc.burst = Math.max(0, sc.burst - dt * 0.9);
      sc.fit = sc.ball * rule.squeeze;
      // the ball slides away from the body, so an arc drawn round it gathers it in, and packs tighter when pressed
      let nearest = 99;
      if (body && sc.threat > 0.2 && sc.left > 0) {
        const lim = sc.fit + 0.02, k = (2 + 6 * body.assist) * dt; // only a body cutting into the ball moves it
        const shove = (p) => {
          if (Math.abs(p.y - sc.y) > 1.8) return;
          const dx = cx - p.x, dz = cz - p.z, dd = Math.hypot(dx, dz) || 1e-3;
          if (dd < nearest) nearest = dd;
          if (dd < lim) { const m = ((lim - dd) / dd) * k; sc.px += dx * m; sc.pz += dz * m; cx += dx * m; cz += dz * m; }
        };
        shove(body.snout);
        for (const p of body.joints) shove(p);
      } else { const fade = Math.exp(-(sc.kind === 'glow' ? (sc.fleeing ? 0 : TEMPER.glow.home) : 0.4) * dt); sc.px *= fade; sc.pz *= fade; } // one that has run to a light is in no hurry home
      sc.pack += (clamp((nearest - 0.14) / sc.ball, rule.squeeze, 1) - sc.pack) * (1 - Math.exp(-6 * dt));
      sc.x = cx; sc.z = cz;
      const total = body ? body.total : 0;
      sc.can = canWrap(total, sc.ball);
      sc.orbit = clamp((0.9 * total) / rule.sweep, sc.fit + 0.1, sc.ball * 0.95 + 0.3); // the ring an assisted swim follows
      const showing = sc.left > 0 && (sc.threat > 0.3 || sc.shown) && !((sc.emptied || sc.young > 0) && !sc.bloom && body && body.segs < FRY.snap.below); // a fry home (fry.js) shows no ring to a fish short enough to snap its fry: red would say it cannot be had
      sc.ring.visible = showing; sc.arc.visible = showing && sc.progress > 0.02;
      if (showing) {
        const R = sc.ball * sc.pack + 0.26;
        sc.ring.position.set(cx, sc.y, cz); sc.ring.scale.setScalar(R); sc.ring.material = sc.can ? ringYes : ringNo;
        sc.arc.position.set(cx, sc.y + 0.01, cz); sc.arc.scale.set(R * sc.arcSign, R, R); sc.arc.rotation.y = sc.arcStart;
        sc.arc.material = sc.can ? arcYes : arcNo;
        sc.arc.geometry.setDrawRange(0, Math.max(2, Math.round(sc.progress * 48 * (wrapRule(body ? body.assist : 0).sweep / (Math.PI * 2))) + 1));
      }
    }
    minnows.forEach((f, i) => {
      if (!f.alive) return;
      const sc = f.sc;
      fishKit.place(v1, f, sc, t);
      v1.y = Math.max(v1.y, height(v1.x, v1.z) + 0.4);
      if (f.first || f.p.distanceToSquared(v1) > 400) { f.p.copy(v1); f.first = false; }
      v2.subVectors(v1, f.p);
      if (v2.lengthSq() > 1e-8) q1.setFromUnitVectors(fwd, v2.normalize());
      f.p.copy(v1);
      fishMesh.setMatrixAt(i, m4.compose(v1, q1, f.young ? youngSize : fishSize)); // a fish that came back is young: smaller (and paler, see revive)
    });
    fishMesh.instanceMatrix.needsUpdate = true;
    minnowMat.userData.swim.value = t * fishKit.beat;

    for (let i = 0; i < SPECKS; i++) {
      for (let a = 0; a < 3; a++) {
        const size = a === 0 ? BOX.x : a === 1 ? BOX.y : BOX.z, c = a === 0 ? focus.x : a === 1 ? focus.y + 2 : focus.z;
        let p = spBase[i * 3 + a] * size + (a === 1 ? t * 0.05 : a === 0 ? t * 0.12 : 0);
        p = c + ((((p - c) % size) + size * 1.5) % size) - size / 2;
        sp[i * 3 + a] = p;
      }
    }
    spGeo.attributes.position.needsUpdate = true;

    for (const m of rays) {
      const u = m.userData;
      const x = u.x + Math.sin(t * 0.05 + u.ph) * 6, z = u.z;
      m.position.set(focus.x + ((((x - focus.x) % 70) + 105) % 70) - 35, focus.y + 12, focus.z + ((((z - focus.z) % 70) + 105) % 70) - 35);
      m.rotation.set(0, Math.atan2(camera.position.x - m.position.x, camera.position.z - m.position.z), 0.22);
    }
    // the goal sits on the nearest copy of the world; its beam turns to face the camera
    const ox = T * Math.round((focus.x - goal.x) / T), oz = T * Math.round((focus.z - goal.z) / T);
    clouds.forEach((c, i) => { const slide = c.flock ? Math.sin(t * 0.07 + i * 2.1) * 0.7 : 0; c.mesh.position.set(ox + rift.tx * slide, c.flock ? Math.sin(t * 0.3 + i * 1.9) * 0.22 : 0, oz + rift.tz * slide); }); // the bank is never quite still
    if (lamps.house) { // the light under the cloud: about three seconds from dark to dark, never quite out
      const swell = 0.5 - 0.5 * Math.cos(t * 1.9), glow = 0.3 + 0.7 * swell * Math.sqrt(swell);
      lamps.house.position.set(rift.x + ox, 0, rift.z + oz);
      lamps.loom.rotation.y = Math.atan2(camera.position.x - lamps.house.position.x, camera.position.z - lamps.house.position.z);
      lampGlow = glow;
      if (riftLook.look === 'darkness') riftDark(dt, t, ox, oz);
      else {
        if (darkShown) dressRift(false);
        for (const l of lamps) l.mesh.material.opacity = l.peak * glow;
        beaconMat.opacity = 0.34 * 0.45 * (0.6 + 0.6 * glow); // (the beam dimmed with the lamp, 27 Nov)
      }
    }
    for (const b of beacons) {
      b.position.x = goal.x + ox; b.position.z = goal.z + oz;
      b.rotation.y = Math.atan2(camera.position.x - b.position.x, camera.position.z - b.position.z);
    }
    if (portal.mesh) { portal.mesh.position.x = goal.x + ox; portal.mesh.position.z = goal.z + oz; portal.mesh.material.opacity = (0.7 + 0.2 * Math.sin(t * 1.6)) * portal.level; beaconMat.opacity = 0.5 * portal.level; }
    solve(dt, focus, body);
    tend(dt, focus, body);
    carve(dt, focus, body);
    stir(dt, focus, body);
    for (const f of fragments) { // a loose one glows a little, slowly; one given to the rift goes down into the cloud; one being carried is placed by whoever carries it
      const ox = T * Math.round((focus.x - f.x) / T), oz = T * Math.round((focus.z - f.z) / T);
      f.slab.material.emissiveIntensity = f.held ? 0.26 : 0.14 + 0.12 * Math.sin(t * 2.1 + f.x);
      if (f.held) f.mesh.rotation.x += (0.3 - f.mesh.rotation.x) * Math.min(1, dt * 4);
      if (f.gone) { if (f.sink < 6) { f.sink += dt; f.y -= dt * (1.2 + 1.5 * f.sink); f.mesh.rotation.x += dt * 0.9; f.mesh.position.set(f.x + ox, f.y, f.z + oz); if (f.sink >= 6) f.mesh.visible = false; } continue; }
      Object.assign(f.ring, { x: f.x + ox, z: f.z + oz, left: f.held ? 0 : 1 });
    }
  }
  // a fragment let go where it is: it comes to rest on the bed
  function settle(f) { f.held = false; f.y = height(f.x, f.z) + LIE; f.mesh.rotation.set(f.tilt, f.yaw, 0, 'YXZ'); f.mesh.position.y = f.y; }

  // Where a foot comes down (legs.js): on the bed, or on top of whatever low stone is there. A foot that would land inside something too
  // tall to step up onto is put down beside it. p is changed: its height always, its place only in that last case.
  function footing(p, step = 1.25) {
    let base = height(p.x, p.z), y = base;
    for (const list of standing) for (const c of list) {
      if (c.off || c.gone) continue;
      const dx = wrapD(p.x - c.x), dz = wrapD(p.z - c.z), d2 = dx * dx + dz * dz;
      if (d2 >= c.r * c.r) continue;
      const ball = c.top === undefined, h = ball ? Math.sqrt(c.r * c.r - d2) : 0, top = ball ? c.y + h : c.top;
      if (top <= base || (ball && c.y - h > base + 2)) continue; // sunk in the bed, or overhead like a lintel
      if (top - base <= step) { y = Math.max(y, top); continue; }
      const d = Math.sqrt(d2) || 1e-4, k = (c.r + 0.12 - d) / d;
      p.x += dx * k; p.z += dz * k; base = y = height(p.x, p.z);
    }
    p.y = y; return p;
  }
  // Keeps a walker's body out of what is too tall for it to climb over. p is moved sideways only.
  function steer(p, radius, step = 1.25) {
    for (const list of standing) for (const c of list) {
      if (c.off || c.gone) continue;
      const dx = wrapD(p.x - c.x), dz = wrapD(p.z - c.z), R = c.r + radius, d2 = dx * dx + dz * dz;
      if (d2 >= R * R) continue;
      const base = height(c.x, c.z);
      if (c.top !== undefined ? c.top - base <= step : c.y + c.r - base <= step || c.y - c.r > base + 2) continue;
      const d = Math.sqrt(d2) || 1e-4, k = (R - d) / d;
      p.x += dx * k; p.z += dz * k;
    }
    return p;
  }
  // The top of whatever stands within `radius` of a point: a column, a lintel, a rock; the bed itself if nothing does. For what swims over things
  // and not round them (the Shearer, guards.js).
  function topNear(x, z, radius) {
    let top = height(x, z);
    for (const list of standing) for (const c of list) {
      if (c.off || c.gone) continue;
      const dx = wrapD(x - c.x), dz = wrapD(z - c.z), R = c.r + radius;
      if (dx * dx + dz * dz < R * R) top = Math.max(top, c.top !== undefined ? c.top : c.y + c.r);
    }
    return top;
  }
  // Is a point in something that stands at least `rise` above the bed: a column, a lintel, a big rock, and not a kerb or a jar?
  function inStone(p, radius, rise = 0) {
    for (const list of standing) for (const c of list) {
      if (c.off || c.gone) continue;
      const dx = wrapD(p.x - c.x), dz = wrapD(p.z - c.z), R = c.r + radius;
      if (dx * dx + dz * dz >= R * R) continue;
      const top = c.top !== undefined ? c.top : c.y + c.r;
      if (top - height(c.x, c.z) < rise) continue;
      if (c.top !== undefined ? p.y < c.top - 0.25 : dx * dx + (p.y - c.y) * (p.y - c.y) + dz * dz < R * R) return true;
    }
    return false;
  }
  // built: asked as the band was built, before bed.js shaped the bed (what was seated after it is taken by `lift` back to where it would have stood):
  // for what decides where a thing goes (a jar, a shell), so that the dunes move no decision
  // fine: a rock is the rock as drawn (its hull, solidfit.js), not its old ball: for the fish (rig.js, the job "solid"); what else is pushed (the hunters,
  // the idle show's room) and what is asked as the band was built keep the ball, so nothing that was laid or how anything else moves has changed
  function pushOut(p, radius, built = false, fine = false) {
    for (const list of built ? standingBuilt : standing) for (const c of list) {
      if (c.off || (c.gone && !built)) continue; // a jar that has been broken; a coral dome the footprint rule left out (it stops nothing, see DRESS)
      if (fine && c.hull && !built) { hullPush(c.hull, p, radius, c.x, c.drawn.y, c.z, wrapD); continue; }
      const dx = wrapD(p.x - c.x), dz = wrapD(p.z - c.z);
      const ly = built && c.lift ? c.lift : 0;
      if (c.top !== undefined) {
        const R = c.r + radius, top = c.top - ly;
        if (p.y > top + radius || dx * dx + dz * dz >= R * R) continue;
        if (p.y > top - 0.25) { p.y = top + radius; continue; }
        const d = Math.hypot(dx, dz) || 1e-4;
        p.x += (dx / d) * (R - d); p.z += (dz / d) * (R - d);
      } else {
        const dy = p.y - (c.y - ly), R = c.r + radius, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= R * R) continue;
        const d = Math.sqrt(d2) || 1e-4, k = (R - d) / d;
        p.x += dx * k; p.y += dy * k; p.z += dz * k;
      }
    }
    if (landmark?.made) for (const sh of landmark.made.shapes) sh.push(p, radius, wrapD); // (the temple's ring wall, dome and seats: landmarks.js)
  }

  // The body kept out of the rocks as they are drawn (the job "solid"): rig.js hands the snout, the trail the body follows and each joint as the chain is
  // built (`bend`, as the Keeper turns them: main.js arena), and each is turned out of every rock it is in, by as far as the body is thick there
  // (`radiusOf(i)`; -1: past the tail). So a body laid over a boulder rests on it, and one coiled round it lies round it. Rocks only: a column, a
  // block, a fallen column keep the head's rule as before. Each rock is looked for in a grid of 6 m cells, made once.
  let rockGrid = null;
  function bend(items, radiusOf) {
    if (!rockGrid) { const C = 6, N = Math.max(1, Math.round(T / C)), cells = Array.from({ length: N * N }, () => []);
      for (const c of colliders) { if (!c.hull) continue; const R = c.hull.R + 0.5, i0 = Math.floor((c.x - R) / C), i1 = Math.floor((c.x + R) / C), j0 = Math.floor((c.z - R) / C), j1 = Math.floor((c.z + R) / C);
        for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) { const k = (((i % N) + N) % N) * N + (((j % N) + N) % N); if (!cells[k].includes(c)) cells[k].push(c); } }
      rockGrid = { C, N, cells }; }
    const { C, N, cells } = rockGrid;
    for (let i = 0; i < items.length; i++) { const r = radiusOf(i); if (r < 0) break; const p = items[i].p, x = ((p.x % T) + T) % T, z = ((p.z % T) + T) % T;
      const here = cells[(Math.floor(x / C) % N) * N + (Math.floor(z / C) % N)]; if (!here.length) continue;
      for (const c of here) if (!c.off && !c.gone) hullPush(c.hull, p, r, c.x, c.drawn.y, c.z, wrapD); }
  }
  // the dressing under what is laid after the band (the octopus's garden, the Mason's den: garden.js, mason.js), taken out as the footprint rule takes
  // it out of the band's own solids: `foot` is a list of { x, z, r, top } (top: a height, or undefined for no top). Returns how many went
  function clearDressing(foot) { if (!DRESS.on || !foot?.length) return 0; let n = 0;
    for (const sc of scatters) { if (!sc.dress) continue; const name = Object.keys(G).find((k) => G[k] === sc.geo0);
      n += sc.drop((it) => { if (stoneSet.has(it) || rockOwn.has(it)) return false; const hit = foot.some((f) => { const dx = wrapD(it.x - f.x), dz = wrapD(it.z - f.z); return dx * dx + dz * dz < f.r * f.r && !(f.top !== undefined && it.y + 0.02 >= f.top); });
        if (hit) { droppedDress.push([it.x, it.z, name]); const own = dressOwn.get(it); if (own) own.gone = true; } return hit; }); }
    return n; }

  // the whole swarm is taken at once; returns where its fish were
  // (at.young: how many of them were young fish that came back, whose food pays only what is owed: fry.js)
  function take(sc) {
    const at = []; at.young = 0;
    minnows.forEach((f, i) => {
      if (f.sc !== sc || !f.alive) return;
      f.alive = false; if (f.young) at.young++; f.young = false;
      at.push(f.p.clone());
      fishMesh.setMatrixAt(i, m4.compose(none, q1, none));
    });
    sc.left = 0; sc.young = 0; sc.progress = 0; sc.ring.visible = false; sc.arc.visible = false;
    fishMesh.instanceMatrix.needsUpdate = true;
    return at;
  }
  // One fish of a swarm taken by something else (the squid, a nettle's train: bloom.js): the one nearest (x, z), in the copy of the world nearest the fish. Returns where it was
  function nibble(sc, x, z) {
    let best = -1, bd = Infinity; minnows.forEach((f, i) => { if (f.sc !== sc || !f.alive) return; const d = (f.p.x - x) ** 2 + (f.p.z - z) ** 2; if (d < bd) { bd = d; best = i; } });
    if (best < 0) return null; return gone(best);
  }
  function gone(i) { // one fish of a swarm out of the water, by whatever took it; where it was, marked young if it was
    const f = minnows[i], sc = f.sc, p = f.p.clone(); p.young = !!f.young;
    f.alive = false; sc.left--; if (f.young) { sc.young--; f.young = false; } fishMesh.setMatrixAt(i, m4.compose(none, q1, none)); fishMesh.instanceMatrix.needsUpdate = true;
    if (sc.left <= 0) { sc.progress = 0; sc.ring.visible = sc.arc.visible = false; }
    return p;
  }
  // Under FRY.snap.below segments the head snaps single fish (main.js): the live fish nearest the point p within `reach` metres, of a swarm ok(sc) allows. Returns where it was (p.young) or null
  function snap(p, reach, ok = () => true) {
    let best = -1, bd = reach * reach;
    minnows.forEach((f, i) => { if (!f.alive || f.first || !ok(f.sc)) return; const d = (f.p.x - p.x) ** 2 + (f.p.y - p.y) ** 2 + (f.p.z - p.z) ** 2; if (d < bd) { bd = d; best = i; } });
    return best < 0 ? null : gone(best);
  }
  // a young fish drifts off (fry.js, when nothing is owed): one of the young of this swarm, quietly
  function leave(sc) { const i = minnows.findIndex((m) => m.sc === sc && m.alive && m.young); return i < 0 ? false : !!gone(i); }
  // and one come back to it (the fry under the bells, bloom.js): it is put where its swarm is
  // Every fish that comes back is young (fry.js: its food pays only what the dive owes), and is drawn smaller and paler than one of the band's own
  function revive(sc) { const i = minnows.findIndex((m) => m.sc === sc && !m.alive); if (i < 0) return false; const f = minnows[i]; f.alive = true; f.first = true; f.young = true; sc.left++; sc.young = (sc.young || 0) + 1;
    fishMesh.setColorAt(i, youngTone.set(sc.tone).lerp(white, FRY.look.pale)); fishMesh.instanceColor.needsUpdate = true; return true; }
  const youngTone = new THREE.Color(), white = new THREE.Color('#ffffff');
  // The descent's respawn (main.js, RESPAWN): a swarm that was eaten comes back whole, every fish of it grown and in the band's own colours (not young: its
  // food grows the fish as the swarm's always did). A swarm that parts is mended first, as when it comes together of itself. The bloom's fry come back
  // by their own rule (bloom.js) and the halves of a parting swarm with their whole. Returns how many fish came back.
  function restock(sc) {
    if (!sc || sc.bloom || sc.kind === 'half') return 0;
    const tw = sc.twin;
    if (tw && sc.whole) { if (sc.split) Object.assign(sc, { ...sc.whole, slack: TEMPER.twin.slack, split: false, gap: sc.mid || sc.gap, mid: 0, swell: 1, part: 0, calm: 0 }); Object.assign(tw, { n: 0, left: 0, threat: 0, young: 0 }); if (tw.ring) tw.ring.visible = false; if (tw.arc) tw.arc.visible = false; }
    let n = 0, live = 0;
    minnows.forEach((f, i) => { if (tw && f.sc === tw) f.sc = sc; if (f.sc !== sc) return;
      if (!f.alive) { f.alive = true; f.first = true; n++; } if (f.young) { f.young = false; } live++;
      fishMesh.setColorAt(i, youngTone.set(sc.tone)); });
    sc.left = live; sc.n = Math.max(sc.n, live); sc.young = 0; sc.progress = 0; sc.burst = 0;
    if (fishMesh.instanceColor) fishMesh.instanceColor.needsUpdate = true;
    return n;
  }
  // Cloud in the rift: a bank of soft round puffs packed between the walls just under the ledges, lit like the stone, with a
  // pale floor under them so that no bed shows through the gaps. The fish drops into it and is gone (main.js closes the
  // water in round it, in the cloud's colour). The puffs are in three flocks that rise, fall and slide a little apart.
  zone('rift-cloud'); const clouds = [], lamps = [], murk = rift ? new THREE.Color('#eef7f3').lerp(new THREE.Color(FLOORS[floor + 1].water), 0.2) : null; // the cloud's colour, from inside it
  if (rift) {
    const pale = new THREE.Color('#f3faf6').lerp(new THREE.Color(F.water), 0.08), shade = pale.clone().lerp(new THREE.Color(FLOORS[floor + 1].water), 0.42);
    const back = (t) => 0.5 - Math.sin(Math.asin(1 - 2 * clamp(t, 0, 1)) / 3); // smooth(), the other way round: how far in the wall is at a given depth
    const room = (u, depth) => riftW(u) - rift.ledge - (rift.wall - rift.ledge) * back((depth - rift.step) / (rift.deep - rift.step)); // half the width between the walls, that far below the shelf
    const P = (u, a, y) => { const c = a + riftMid(u); return [rift.x + rift.tx * u + rift.nx * c, y, rift.z + rift.tz * u + rift.nz * c]; };
    // a puff: a ball of eighty faces pushed out of true and squashed, and shaded as the round thing it nearly is, so that it has no flat faces to catch the light
    const puff = function* (salt) {
      const g = new THREE.IcosahedronGeometry(1, 1), pos = g.attributes.position, nor = g.attributes.normal, moved = new Map(), v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        if ((i & 63) === 63) yield;
        const key = `${pos.getX(i).toFixed(2)},${pos.getY(i).toFixed(2)},${pos.getZ(i).toFixed(2)}`;
        if (!moved.has(key)) { const h = (n) => hash2(moved.size * 7 + n, salt * 13 + n) - 0.5; moved.set(key, [1 + h(1) * 0.4, 1 + h(2) * 0.4, 1 + h(3) * 0.4]); }
        const k = moved.get(key); pos.setXYZ(i, pos.getX(i) * k[0], pos.getY(i) * k[1] * 0.62, pos.getZ(i) * k[2]);
        v.set(pos.getX(i), pos.getY(i) / 0.38, pos.getZ(i)).normalize(); nor.setXYZ(i, v.x, v.y, v.z);
      }
      owned.push({ dispose: () => g.dispose() }); return g;
    };
    // three layers, each in three flocks, from the bottom up: big puffs that close the gaps, smaller ones over them that make the bank's
    // top, and a few wide thin ones at the height of the ledges, lying out over them, that are hardly there at all
    const LAYERS = [[130, 2.0, 3.2, 2.2, 3.9, 0.5, 1, 0.85], [230, 0.55, 1.5, 1.3, 2.8, 0.5, 1, 0.6], [70, -0.5, 0.4, 2.4, 3.8, 2.2, 0.55, 0.26]]; // how many; how far under the ledges, from and to; how big, from and to; how far past the walls; how flat; how solid
    const layers = [];
    for (const [n, top, low, small, big, past, flat] of LAYERS) {
      const flocks = [[], [], []]; layers.push(flocks);
      yield;
      for (let i = 0, made = 0; i < n * 3 && made < n; i++) {
        if ((i & 63) === 63) yield;
        const u = dr(-rift.half, rift.half), down = rift.step + dr(top, low), half = room(u, down) + past;
        if (half < 0.9) continue;
        const r = dr(small, big) * clamp(half / 3, 0.55, 1), [x, y, z] = P(u, dr(-half, half) * 0.96, rift.y - down);
        flocks[made % 3].push({ x, y, z, q: qY(drand() * 6.28, dr(-0.25, 0.25), dr(-0.25, 0.25)), s: S(r * dr(0.85, 1.25), r * dr(0.8, 1.1) * flat, r * dr(0.85, 1.25)), tone: pale.clone().lerp(shade, clamp((down - rift.step - top) / 3 + dr(-0.12, 0.16), 0, 1)) });
        made++;
      }
    }
    // Soft: each puff is part seen through, and thins to nothing round its rim, so that no puff has an outline and the bank has no hard top.
    // Nothing is sorted, so the layers are drawn from the lowest up and each flock from the bottom up, which is right from anywhere above it.
    const rim = (sh) => { sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a *= pow(smoothstep(0.1, 0.95, abs(dot(normalize(normal), isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(vViewPosition)))), 1.4);\n#include <opaque_fragment>'); };
    const m4 = new THREE.Matrix4();
    for (let layer = 0; layer < layers.length; layer++) { const flocks = layers[layer]; // (loops and not forEach, so a slice can end between puffs: steps.js)
      const lit = mat(new THREE.MeshLambertMaterial({ color: '#d9e1de', emissive: pale, emissiveIntensity: lerp(0.3, 0.58, floor / 3), transparent: true, opacity: LAYERS[layer][7], depthWrite: false })); // lit like the stone, but less than it, and holding light of its own, so that a puff is not a pillow with a bright top and dark sides
      lit.onBeforeCompile = rim;
      for (let k = 0; k < flocks.length; k++) { const list = flocks[k]; yield;
        list.sort((a, b) => a.y - b.y);
        const mesh = add(new THREE.InstancedMesh(yield* puff(layer * 3 + k + 1), lit, list.length));
        list.forEach((c, i) => { mesh.setMatrixAt(i, m4.compose(new THREE.Vector3(c.x, c.y, c.z), c.q, c.s)); mesh.setColorAt(i, c.tone); });
        mesh.frustumCulled = false; mesh.receiveShadow = true; mesh.renderOrder = layer - 5;
        clouds.push({ mesh, flock: true });
      }
    }
    { // the floor of the bank
      const m = mesher(), down = rift.step + 3.3, y = rift.y - down;
      for (let u = -rift.half; u < rift.half; u += 2) {
        const s0 = room(u, down) + 0.9, s1 = room(u + 2, down) + 0.9;
        if (s0 < 0.3 && s1 < 0.3) continue;
        m.quad(P(u, -Math.max(s0, 0.05), y), P(u, Math.max(s0, 0.05), y), P(u + 2, Math.max(s1, 0.05), y), P(u + 2, -Math.max(s1, 0.05), y), '#ffffff');
      }
      const geo = m.geometry(), mesh = add(new THREE.Mesh(geo, mat(new THREE.MeshBasicMaterial({ color: shade.clone().lerp(pale, 0.35), side: THREE.DoubleSide }))));
      mesh.frustumCulled = false; owned.push({ dispose: () => geo.dispose() });
      clouds.push({ mesh, flock: false });
    }
    // A light under the cloud, swelling and sinking like a lighthouse's, to say where the way on is: a pool of it between the two layers of
    // puffs, all along the rift and strongest at its middle, so that the bank glows from inside; some of it on the top of the bank; a heart
    // at the middle; and its loom, standing up out of the rift, which is what is seen from across the shelf. The beam keeps time with it.
    // Gold, because everything else down here is the colour of water. Added to a pale cloud any light just turns it white, so the pool is
    // laid over the cloud like paint, and only the heart and the loom are added light.
    // (George, 27 Nov: 'much-much dimmer... it has to be something mysterious, and right now it's rather a lighthouse lighting up the whole
    // foggy area'. RIFT_LAMP scales what was built: `pool` the gold laid over the cloud, `added` the heart and the loom, which are added light
    // and are what turned the bank white. 1 is the old lighthouse. The beam over the goal is dimmed where its opacity is set, in update.)
    const RIFT_LAMP = { pool: 0.38, added: 0.16 };
    const unit = new THREE.PlaneGeometry(1, 1), lie = new THREE.Group(), side = Math.sign(-rift.tz * rift.nx + rift.tx * rift.nz) || 1;
    owned.push({ dispose: () => unit.dispose() });
    lamps.house = add(new THREE.Group()); lie.rotation.y = Math.atan2(-rift.tz, rift.tx); lamps.house.add(lie); // `lie` has the rift running along its x
    const lamp = (parent, wide, tall, y, peak, order, color, added) => {
      const m = new THREE.Mesh(unit, mat(new THREE.MeshBasicMaterial({ map: added ? G.glow : G.pool, color, transparent: true, opacity: 0, blending: added ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false, fog: false, side: THREE.DoubleSide })));
      m.scale.set(wide, tall, 1); m.position.y = y; m.renderOrder = order; m.frustumCulled = false; parent.add(m); lamps.push({ mesh: m, peak: peak * (added ? RIFT_LAMP.added : RIFT_LAMP.pool), glow: { color: m.material.color.clone(), blending: m.material.blending }, k: 1, role: added ? (parent === lamps.house ? 'loom' : 'heart') : order < -4 ? 'low' : 'top' }); return m;
    };
    const flat = (u, ...a) => { const m = lamp(lie, ...a); m.rotation.x = -Math.PI / 2; m.position.x = u; m.position.z = side * riftMid(u); };
    for (const [u, k] of [[-28, 0.4], [-14, 0.7], [0, 1], [14, 0.7], [28, 0.4]]) {
      flat(u, 30, 24, rift.y - rift.step - 1.75, 0.95 * k, -4.5, '#ffb85c', false); lamps[lamps.length - 1].k = k; // between the layers: the upper puffs lie dark across it
      flat(u, 28, 22, rift.y - rift.step - 0.3, 0.42 * k, -3.5, '#ffc477', false); lamps[lamps.length - 1].k = k; // on the top of the bank, under the wisps
    }
    flat(0, 15, 12, rift.y - rift.step - 0.25, 0.4, -3.4, '#ffd9a0', true);
    lamps.loom = lamp(lamps.house, 26, 14, rift.y + 2.4, 0.42, -2, '#ffb45a', true);
  }
  // The rift's look (riftlooks.js, the Workbench's "Rift look: glow / darkness"): the same lamps and beam, dressed dark and laid over what is behind them
  // instead of added; open, a slow breath; sealed (`riftOpen` false, set by main.js from the keeper), flat and still. Nothing here runs while the glow is shown
  // but the one undressing when it comes back, so the glow is exactly as it was. The rim on the deep bands is made the first time it is asked for.
  let lampGlow = 0.5, darkShown = false, rimMesh = null, breath = 0;
  const riftDarkState = { open: true, breath: 0, strength: 1, rim: 0 };
  const darkTone = rift ? RIFTLOOK.tones[Math.min(floor, RIFTLOOK.tones.length - 1)] : null, darkColor = darkTone && new THREE.Color(darkTone.dark);
  const beamGlow = { color: beaconMat.color.clone(), blending: beaconMat.blending };
  function dressRift(dark) {
    darkShown = dark;
    for (const l of lamps) { const mt = l.mesh.material, m = l.mesh; l.base = l.base || { sx: m.scale.x, sy: m.scale.y, order: m.renderOrder };
      if (dark) { mt.color.copy(darkColor); mt.blending = THREE.NormalBlending; if (l.role === 'low' || l.role === 'top') m.scale.set(l.base.sx * RIFTLOOK.spread[0], l.base.sy * RIFTLOOK.spread[1], 1); if (l.role === 'top') m.renderOrder = RIFTLOOK.topOrder; }
      else { mt.color.copy(l.glow.color); mt.blending = l.glow.blending; m.scale.set(l.base.sx, l.base.sy, 1); m.renderOrder = l.base.order; } }
    if (dark) { beaconMat.color.copy(darkColor); beaconMat.blending = THREE.NormalBlending; } else { beaconMat.color.copy(beamGlow.color); beaconMat.blending = beamGlow.blending; }
    if (rimMesh) rimMesh.visible = dark;
  }
  function makeRim() { // a thin pale strip along each ledge's inner edge, where it drops sheer
    const m = mesher(), W = RIFTLOOK.rimWide;
    const P = (u, a) => { const c = a + riftMid(u), x = rift.x + rift.tx * u + rift.nx * c, z = rift.z + rift.tz * u + rift.nz * c; return [x, z]; };
    for (const side of [-1, 1]) for (let u = -rift.half; u < rift.half; u += 1) {
      const e0 = riftW(u) - rift.ledge, e1 = riftW(u + 1) - rift.ledge; if (e0 < 0.4 || e1 < 0.4) continue;
      const pt = (uu, a) => { const [x, z] = P(uu, side * a); return [x, 0, z]; };
      const a0 = pt(u, e0), b0 = pt(u, e0 + W), a1 = pt(u + 1, e1), b1 = pt(u + 1, e1 + W);
      // the height of the ledge at the edge: read a little outward of it, on the ledge's floor
      for (const [q, uu, e] of [[a0, u, e0 + 0.15], [b0, u, e0 + W], [a1, u + 1, e1 + 0.15], [b1, u + 1, e1 + W]]) { const [x, z] = P(uu, side * e); q[1] = height(x, z) + 0.06; }
      m.quad(a0, b0, b1, a1, '#ffffff');
    }
    const geo = m.geometry(), mt = new THREE.MeshBasicMaterial({ color: darkTone.rimTone || '#ffffff', transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, side: THREE.DoubleSide });
    const mesh = add(new THREE.Mesh(geo, mt)); mesh.frustumCulled = false; mesh.renderOrder = -1.5; owned.push({ dispose: () => { geo.dispose(); mt.dispose(); } });
    return mesh;
  }
  function riftDark(dt, t, ox, oz) {
    if (!darkShown) dressRift(true);
    const D = darkTone, R = RIFTLOOK, open = riftDarkState.open !== false;
    breath += ((open ? 1 : 0) - breath) * (dt > 0 ? 1 - Math.exp(-dt * 3 / R.ease) : 0); // the breath comes in and goes out over `ease` seconds, never a cut
    const k = 1 + R.pulse * breath * Math.sin((t * 2 * Math.PI) / R.period);
    for (const l of lamps) l.mesh.material.opacity = Math.min(1, D[l.role] * l.k * k);
    beaconMat.opacity = D.beam * k;
    if (D.rim > 0) { if (!rimMesh) rimMesh = makeRim(); rimMesh.visible = true; rimMesh.position.set(ox, 0, oz); rimMesh.material.opacity = D.rim; }
    Object.assign(riftDarkState, { breath, strength: k, rim: D.rim });
  }
  // has the fish gone down the rift, or through the palace gate?
  function atGoal(p) {
    const dx = wrapD(p.x - goal.x), dz = wrapD(p.z - goal.z), d = Math.hypot(dx, dz);
    return last ? d < 3 && Math.abs(p.y - goal.y) < 4.5 : riftIn(p.x, p.z) > rift.ledge + 2 && p.y < rift.y - rift.step - 4.6; // through the gate, or down in the cloud between the walls of the rift, long before its bed
  }
  // a clear spot on the open seabed, for placing hunters and hooks
  function openSpot(minFromSpawn = 24) {
    for (let i = 0; i < 40; i++) {
      const [x, z] = homeSpot();
      if (clearOfSites(x, z, 2) && farFrom(x, z, SPAWN.x, SPAWN.z, minFromSpawn)) return [x, z];
    }
    return homeSpot();
  }
  function dispose() {
    for (const o of owned) {
      if (o.isObject3D) { scene.remove(o); if (o.isInstancedMesh) o.dispose(); else if (o.geometry && !Object.values(G).includes(o.geometry)) o.geometry.dispose(); }
      else o.dispose();
    }
    for (const m of materials) m.dispose();
  }

  // what answered the fish, for whoever gives it sound (rang: chimes brushed since last read, each { note, v, x, y, z }) and for the checks
  const react = { rang: stirred.rang, swarms: swarmNews, cleaned: cleanNews, stations, mural, earn, nest: nestAt, carved: muralNews, greatest: [...F.schools].reduce((a, b) => (TIERS.indexOf(b) > TIERS.indexOf(a) ? b : a), 's'), opened, puzzles, posts: puzzles.filter((p) => p.ring).map((p) => p.ring), fragments, settle, wake, pilots, chimes: chimeSets, grown: grownAt, get rings() { return stirred.rings; }, get puffed() { return stirred.puffed; }, get puffs() { return puffs.filter((pf) => pf.age < pf.life).length; }, get speed() { return stirred.speed; } };
  // for the tools that audit and map what stands where (tools/audit_rift.mjs, tools/shot_map.mjs): every instanced piece with the name of its model, and the single ones.
  // `turn` is how it is turned (a quaternion: x, y, z, w) and `box` the corners of its model ([least x, y, z, most x, y, z]), which with its place and size give the ground it covers
  const pieceOf = (sc) => { const name = Object.keys(G).find((k) => G[k] === sc.geo0) || 'other'; if (!sc.geo0.boundingBox) sc.geo0.computeBoundingBox(); const b = sc.geo0.boundingBox;
    return sc.items.map((it) => ({ name, x: it.x, y: it.y, z: it.z, sx: it.s.x, sy: it.s.y, sz: it.s.z, turn: [it.q.x, it.q.y, it.q.z, it.q.w], box: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], lo: b.min.y, hi: b.max.y, half: Math.max(b.max.x, -b.min.x, b.max.z, -b.min.z), tilt: 2 * Math.acos(Math.min(1, Math.hypot(it.q.w, it.q.y))) })); };
  const singles = () => single.filter((o) => o.signs || o.uses !== undefined || (o.held !== undefined && !o.held && !o.gone)).map((o) => ({ name: o.signs ? 'mural' : o.uses !== undefined ? 'station' : 'fragment', x: o.x, y: o.y - (o.held !== undefined ? 0.45 : 0), z: o.z, sx: 1, sy: 1, sz: 1, lo: 0, hi: 1, half: o.signs ? 1.6 : 0.6, tilt: 0 })); // (a fragment lies with its middle 0.45 m up; the moving parts of the puzzles hang where they are meant to)
  const pieces = () => [...scatters.flatMap(pieceOf), ...singles()];
  function* piecesSteps() { const out = []; for (const sc of scatters) { for (const p of pieceOf(sc)) out.push(p); yield; } for (const p of singles()) out.push(p); return out; } // (the same list, in slices: garden.js judges the 2nd band ahead with it)
  // for the checks: have everything cast (false) or only what is in the sun's box (true), and count what is drawn and what the shadow pass draws
  const sorting = (on) => { sight.on = on; sight.fx = NaN; sight.view = null; };
  const tally = () => scatters.reduce((o, sc) => { o.all += sc.items.length; o.shown += sc.mesh.count; if (sc.shade) { o.cast += sc.items.length; o.shaded += sc.shaded; } return o; }, { all: 0, shown: 0, cast: 0, shaded: 0 });
  // whatever stands (stone, plants, coral, jars) can be cut away in the window round the fish (sight.js); the bed cannot, nor anything see-through
  // (while SEE.on is false, as now, seeThrough leaves every material as it is)
  for (const m of materials) if (m !== tMat) seeThrough(m);
  for (const c of dropped) colliders.splice(colliders.indexOf(c), 1); // (review polish) the Keeper's ground: see leaveOut
  // size, spawn, wrap: how far across this world is, its start, and the shortest way round it. solids and sites are for the tools that map and audit: what stands in the way, and the ground that places have claimed
  // the octopus's garden grows the band's own plants round him (garden.js): it asks for a plant's model, and for a material that sways and answers the fish as the band's own do
  const grow = (o) => growing(o, time, wake), plantGeo = (name) => G[name];
  // ride.js judges the band as the page will have it, hunters and all, before the page makes its own hunters; the hunters' homes are drawn from the
  // band's run (openSpot), so the judging draws from a copy of that run, where it has got to, and the band's own run is left where it was
  const ownRun = (fn) => { const own = randNow, copy = zoneStream(RS.s, RS.n); randNow = () => copy.next(); try { return fn(); } finally { randNow = own; } }; // (a copy of the hunters' run where it has got to)
  // ---- contact shadows (contact.js), worked out once: the instanced stone's darkened models, the one-of-a-kind stone corner by corner, the bed's
  // skirt. Nothing here draws a number or asks the drawn bed's store of corners (the bed as meant, `height`), so nothing laid moves; off, none of it runs
  const KITNAME = new Map([['block', G.block], ['base', G.base], ['shaft', G.shaft], ['stump', G.stump], ['echinus', G.echinus], ['drum', G.drum]].map(([k, g]) => [g, k]));
  const BYHEIGHT = new Set([G.shaft, G.shaftEnd]); // drums: one model, no corners part way up it, so a drum low on its column is darkened whole, by its height over the bed (its instance colour)
  const SKIRTED = new Set([G.block, G.base, G.shaft, G.shaftEnd, G.stump, G.echinus, G.drum, G.coil]); // what stands or lies on the bed for good (not jars, sherds, coins, flags, rubble)
  const contact = { on: false, baked: false, ms: 0, kits: [], ones: [], tones: [], dyn: [], C0: null, F0: null, H: null, HF: null };
  const cornerH = (ix, iz, fine) => { const n = fine ? NF : NCELL, k = wrapI(iz, n) * n + wrapI(ix, n), A = fine ? contact.HF : contact.H; let y = A[k]; if (y !== y) y = A[k] = fine ? height(ix * SUB, iz * SUB) : height(ix * CELL, iz * CELL); return y; };
  const fineNear = (gx, gz) => { const ix = Math.floor(gx / FINE), iz = Math.floor(gz / FINE), ex = gx % FINE === 0, ez = gz % FINE === 0; return fineCell(ix, iz) || (ex && fineCell(ix - 1, iz)) || (ez && fineCell(ix, iz - 1)) || (ex && ez && fineCell(ix - 1, iz - 1)); };
  // each corner of the bed a source reaches: fn(index, coarse?, x, y, z)
  const reachOf = (src, fn) => { const R = src.half + CONTACT.bed.reach;
    for (let iz = Math.ceil((src.z - R) / CELL); iz * CELL <= src.z + R; iz++) for (let ix = Math.ceil((src.x - R) / CELL); ix * CELL <= src.x + R; ix++) fn(wrapI(iz, NCELL) * NCELL + wrapI(ix, NCELL), true, ix * CELL, cornerH(ix, iz, false), iz * CELL);
    if (!fineCells) return;
    for (let gz = Math.ceil((src.z - R) / SUB); gz * SUB <= src.z + R; gz++) for (let gx = Math.ceil((src.x - R) / SUB); gx * SUB <= src.x + R; gx++) if (fineNear(gx, gz)) fn(wrapI(gz, NF) * NF + wrapI(gx, NF), false, gx * SUB, cornerH(gx, gz, true), gz * SUB); };
  const lay = (src, into) => { const b = height(src.x, src.z); reachOf(src, (k, coarse, x, y, z) => { const d = skirt(src, x, y, z, b); if (d > 0) (coarse ? into.C : into.F)[k] *= 1 - d; }); };
  // the final darkening at the corners a source reaches: the band's own sources, then whatever stands there now (the basin's columns, the Mason's den)
  const settleCorners = (src) => { const fl = CONTACT.bed.floor;
    reachOf(src, (k, coarse, x, y, z) => { let v = (coarse ? contact.C0 : contact.F0)[k]; for (const d of contact.dyn) { const s = skirt(d, x, y, z, d.bed); if (s > 0) v *= 1 - s; } (coarse ? bedShade.C : bedShade.F)[k] = Math.max(fl, v); }); };
  function* contactSteps() {
    const t0 = performance.now(), m4 = new THREE.Matrix4(), pv = new THREE.Vector3();
    contact.H = new Float32Array(NCELL * NCELL).fill(NaN); contact.HF = fineCells ? new Float32Array(NF * NF).fill(NaN) : null;
    const into = { C: new Float32Array(NCELL * NCELL).fill(1), F: fineCells ? new Float32Array(NF * NF).fill(1) : new Float32Array(0) };
    let n = 0;
    for (const sc of scatters) {
      const kind = KITNAME.get(sc.geo0) || sc.geo0.userData?.piece; if (kind && kitOf(sc.geo0, kind) !== sc.geo0) contact.kits.push({ sc, kit: kitOf(sc.geo0, kind) });
      if (BYHEIGHT.has(sc.geo0)) { const D = CONTACT.drum, on = sc.tone.slice(); sc.items.forEach((it, i) => { const up = it.y - height(it.x, it.z), k = 1 - D.dark * (1 - Math.min(1, Math.max(0, up / D.over))) ** 2; for (let j = 0; j < 3; j++) on[i * 3 + j] *= k; }); contact.tones.push({ sc, off: sc.tone, on }); }
      if (!SKIRTED.has(sc.geo0) && !/^colonnade-(whole|broken|drum)$/.test(sc.geo0.userData?.piece || '')) continue;
      if (!sc.geo0.boundingBox) sc.geo0.computeBoundingBox();
      for (const it of sc.items) { if ((++n & 127) === 0) yield 'contact-bed'; lay(boxSource(sc.geo0.boundingBox, m4.compose(pv.set(it.x, it.y, it.z), it.q, it.s)), into); }
    }
    yield 'contact-bed';
    if (landmark?.made) {
      for (const o of landmark.made.solids) if (!(o.y !== undefined && o.y - o.r > height(o.x, o.z) + 1)) lay(solidSource(o), into); // (the temple's podium and columns, the ancestor's plinth, what lies fallen)
      for (const pc of landmark.made.pieces) { if (!landmark.made.owned.includes(pc.geo)) continue; const it = pc.items[0]; yield 'contact-ao';
        const r = yield* aoSteps(pc.geo, m4.compose(pv.set(it.x, it.y, it.z), it.q, it.s), height); contact.ones.push({ geo: pc.geo, ...r }); }
    }
    contact.C0 = into.C; contact.F0 = into.F; bedShade.C = new Float32Array(into.C.length); bedShade.F = new Float32Array(into.F.length);
    for (let i = 0; i < into.C.length; i++) bedShade.C[i] = Math.max(CONTACT.bed.floor, into.C[i]);
    for (let i = 0; i < into.F.length; i++) bedShade.F[i] = Math.max(CONTACT.bed.floor, into.F[i]);
    for (const d of contact.dyn) settleCorners(d);
    contact.baked = true; contact.ms = performance.now() - t0;
  }
  const shadeNow = (on) => { contact.on = on;
    for (const { sc, kit } of contact.kits) sc.mesh.geometry = on ? kit : sc.geo0; // (what casts keeps its own model: a shadow is by shape alone)
    for (const o of contact.ones) { o.geo.attributes.color.array.set(on ? o.on : o.off); o.geo.attributes.color.needsUpdate = true; }
    for (const t of contact.tones) t.sc.tone = on ? t.on : t.off; if (contact.tones.length) sight.fx = NaN; // (the drums' instance colours: seated again on the next frame)
    bedShade.on = on; tcx = tcz = 1e9; }; // (the bed's colours are made again on the next frame)
  const contactApi = { get on() { return contact.on; }, get baked() { return contact.baked; }, get ms() { return contact.ms; }, get extra() { return contact.dyn.length; }, terrain, kits: contact.kits, ones: contact.ones, tones: contact.tones, bed: bedShade, // (terrain, kits, ones, tones, bed: for the checks)
    // live: on works the band out now if it was laid with the switch off (one long piece of a frame, once), off puts back what was there
    set(on) { on = !!on; if (on === contact.on) return; if (on && !contact.baked) drain(contactSteps()); shadeNow(on); },
    // a skirt for something that stands in the band but is not the band's (the basin's columns, the Mason's den): solids as world.solids has them.
    // Gives { remove() }: what is taken away takes its skirt with it
    add(list) { const srcs = list.map((o) => Object.assign(solidSource(o), { bed: height(o.x, o.z) })); contact.dyn.push(...srcs);
      if (contact.baked) { for (const s of srcs) settleCorners(s); if (contact.on) tcx = tcz = 1e9; }
      return { remove() { let any = false; for (const s of srcs) { const i = contact.dyn.indexOf(s); if (i >= 0) { contact.dyn.splice(i, 1); any = true; if (contact.baked) settleCorners(s); } } if (any && contact.on) tcx = tcz = 1e9; } }; },
    at(x, z) { if (!bedShade.C) return 1; const ix = Math.round(x / CELL), iz = Math.round(z / CELL); return bedShade.C[wrapI(iz, NCELL) * NCELL + wrapI(ix, NCELL)]; }, // (the checks: the darkening at the coarse corner nearest a point)
  };
  if (bake && CONTACT.on) { yield 'contact'; yield* contactSteps(); shadeNow(true); }
  // The fish's ceiling, place by place (the dome of 4 Dec, landmarks.js LANDMARKS.ancestor.dome): the band's ceiling (`ceiling`, 15.5 m, which every
  // creature, current and look keeps to) everywhere, rising over the coiled ancestor on the 2nd band to `peak` (1.5 m over the tips of his crest),
  // flat out to `flat` m from his tower's middle and eased back down over `ease` m. Only the fish (rig.js, through main.js's arena) asks for it.
  const CEILING = 15.5, dome = landmark?.dome || null;
  const ceilingAt = !dome ? () => CEILING : (x, z) => { const d = Math.hypot(wrapD(x - dome.x), wrapD(z - dome.z)); if (d >= dome.flat + dome.ease) return CEILING;
    return CEILING + (dome.peak - CEILING) * (d <= dome.flat ? 1 : 1 - smooth((d - dome.flat) / dome.ease)); };
  zone('hunters'); // (what is drawn from the band's run once it is built: the hunters' homes, world.openSpot; ride.js's copy of it, ownRun)
  // (load1) a hand edit (world/edits.js) whose id this build never made is an orphan: the builder changed under it, or the id is mistyped. Said, never dropped quietly
  const hooksHere = { nest: floor > 0, garden: !!(rift || hall), landmark: !!landmark, 'keeper-ground': !!keeperW }; // (hooks: what this band has that a hand edit may move)
  const orphans = L.frozen && band.overrides ? [...L.missing(), ...(band.things || []).filter((t) => isHook(t.kind) && !t.removed && (t.id !== `b${floor + 1}.${t.kind}` || !hooksHere[t.kind])).map((t) => t.id)] : [];
  if (orphans.length) console.warn(`world/edits.js: ${orphans.length} hand edit${orphans.length === 1 ? '' : 's'} of band ${floor + 1} name${orphans.length === 1 ? 's' : ''} nothing this build makes (an orphan; run node tools/frozen_check.mjs): ${orphans.join(', ')}`);
  return { recipe: Object.fromEntries(Object.entries(RECIPE).map(([z, o]) => [z, Object.fromEntries(Object.keys(o).map((k) => [k, lever(z, k)]))])), gate, gateSolids, riftClouds: clouds, zones: zoneLog, orphans, sandAt, ripples: ripU, layout: L, restock, bandNest, nest: floor === 0 ? { x: SPAWN.x, z: SPAWN.z, yaw: NEST.yaw, start: true } : null, bed: shape, level: levelBed, built: heightBuilt, drawnBuilt, glows: lanterns, contact: contactApi, asked, ownRun, grow, plantGeo, discSpots, keeperGround: keeperW && { x: keeperW.x, z: keeperW.z, reach: keeperReach, ground: KG, basin: floor === KEEPER_BASIN.band, band: floor }, size: T, spawn: SPAWN, wrap: wrapD, solids: colliders, sites, update, react, pushOut, bend, clearDressing, dropped: droppedDress, dressMoved, dressGrown, topNear, inStone, footing, steer, height, drawn: drawnY, pieces, piecesSteps, dress, sorting, tally, puff: puffAt, ceiling: CEILING, ceilingAt, time, floor: F, index: floor, goal, hall, portal, schools, take, atGoal, openSpot, rift: rift && { ...rift, in: riftIn, mid: riftMid, w: riftW, ledgeY: rift.y - rift.step, murk, light: () => lampGlow, look: riftDarkState }, dispose, rand, spots, urns, breakUrn, nursery: nurse, bloom, quiet, landmark, nibble, revive, snap, leave,
    stats: { rocks: rocks.length, coral: fingers.length + tables.length, colliders: colliders.length, minnows: minnows.length, swarms: F.schools } };
}
