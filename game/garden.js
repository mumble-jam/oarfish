// The octopus's garden (George, 27 Nov: 'not a boss, not a threat, but a craftsman'; brief /home/claude/brief/octopus-shell-sorter.md).
// A small octopus, the neighbour of OCTO.forms (octopus.js), keeps a den in the first band, and round it the one tidy spot in the ruins: a neat ring of
// pale stones and shells, a ring of the discs he has collected catching the light, his hoard on a flat stone, and a ring of dishes round his den. Real
// octopuses keep gardens: shells and stones round the den, a midden at its door (The Cephalopod Page; Octopus cyanea's midden: Wikipedia, as in
// octopus.js). He is a craftsman, not a threat: he does not attack and cannot be hurt.
//
// WHAT HE DOES FOR THE FISH. He moves the shells on its body, for a small steady fee in discs (`OCTOGARDEN.fee`). No menu: the head brought to one
// of his things and the interact key pressed (interact.js; the key and what it would do show over the thing). Until 28 Nov it was a stop over it.
//   at his den: "ask him to lay out your shells"  he comes out, and the shells fly down off the body into his dishes, one dish for each place a shell can ride
//                                         (every third segment), the first by a tall pale stone (the head), each smaller than the last as the body tapers;
//                                         dishes past the body's end are dull. Too few discs for his fee: the rings on his hoard stone blink, nothing moves
//   at a dish with a shell: "pick this shell"    he goes and takes it up (it is lit at once); the same dish again, "put it back": he leaves it
//   at another dish: "place it here"       he carries it there, and if a shell lay there, takes that one back to where the first one was (a swap)
//   swim out of his garden                at any time (since 29 Nov, the owner): the shells come back to the body in the order laid out in the dishes,
//                                         and he takes his fee if anything moved (closeService). A bite or growth while they lie there does the same
//   at his den: "take your shells back"   the same at once, without swimming away (if nothing was moved, he puts them back for nothing)
//   at his hoard: "restyle my coat"         he restyles the coat of discs, free, because he loves touching money (`OCTOGARDEN.coat`, discs.restyle)
// The fish keeps its shells all the while (their effects are kept); only where they are drawn changes until it leaves or asks at the den. Nothing is handed back
// that was lost, nothing slides after a bite: the dishes are the places on the body as it is now.
//
// WHERE (`layGarden`, pure, so a tool can count it in Node): after the world is built, from a run of numbers of its own (seed * 977 + OCTOGARDEN.seed),
// reading only what the world hands out, and changing nothing in it: so the world's fingerprint is the same as before it, in every band. One garden in
// EVERY band, always (the owner, 29 Nov: 'it has to exist on every level'; this replaced the old rule, OCTOGARDEN.per / .live, rarer the harder the
// band and built in the first band only). The surface and the hall of the Sum have none.
//   the first band: exactly where it always was (`first`): in the outer ring (outside the home water, where the swarms, hunters and hooks are), off the
//     Keeper's ground, away from the rift, the nursery's way, the start, the three quiet places and their ground, the bloom water, the swarms, the disc
//     spots and the shells; on the clearest of the ground that is free (the fewest scattered pieces under it).
//   bands 2 to 5 (`deep`): 144 m across and all home water, so a quiet corner by its own rule: clear of the rift, the keeper's ground (round the rift's
//     middle, or the palace gate), every claimed site (ruins, puzzles, pens, the hall), what is solid, the cleaning station and the hunters' seats it
//     keeps, the jars, swarms, disc spots and shells, and the way from the start to the rift; and of what is free, as far from the start as it can be.
//     Where a world has no such spot it eases in steps (`deep.ease`; tools/garden3_fn.mjs counts how often). The hunters' homes then keep clear of it
//     (foes.js, `OCTOGARDEN.keep`): it is safe ground, though a hunter already chasing the fish may follow it in.
import * as THREE from 'three';
import { rng, clamp, lerp, damp, glowTexture } from './geo.js';
import { SHELLS } from './shells.js';
import { createBoard, discMesh, paint, dirty } from './discs.js';
import { INTERACT, reachOf } from './interact.js';
import { tonesOf } from './npc.js';
import { drain } from './steps.js';

export const OCTOGARDEN = {
  seed: 81919, // the run of numbers the garden is laid from: seed * 977 + this. Nothing else draws from it
  // ---- one in every band (the owner, 29 Nov). It replaced `per` (exp(-(d - 1) / 3.3) by the band's difficulty, rarer the deeper) and `live` ([0]: only the
  // first band built), the old rule, on the owner's word.
  // ---- where, in the first band (as it always was): rel, radians round from the way to the rift, in three sectors that leave out the way to the rift
  // and the nursery's way (NURSE_TURN, 1.6, in world.js); dist, metres from the start; R, the ground it claims (radius); room: how far clear of everything else beyond R
  rel: [[0.45, 1.1], [2.1, 3.14], [-3.14, -0.45]], dist: [72, 100], R: 5.4, room: 2,
  // ---- where, in bands 2 to 5: spots tried on a grid `grid` m apart (jittered by the garden's own run); clear of the rift by `rift` past its ground, of
  // the keeper's ground (the rift's middle, or the palace gate) by `keeper`, of the way from the start to the rift by `way` (metres either side of the
  // line, past its ground), of the cleaning station by `station` (its hunters live 15 m out and roam: this is that and their keep-clear below), of the
  // hunters' seats the world keeps (the shearing stalls, the lamp plinths, the hooks' floor) by `seats`, and of the start by `start`. Of the free ones, the
  // `pick` farthest from the start, and of those the clearest. `ease`: what gives, a step at a time, where a world has nothing free
  deep: { grid: 3, rift: 12, keeper: 34, way: 12, station: 56, seats: 30, start: 40, pick: 8,
    ease: [{}, { station: 36, seats: 18 }, { station: 30, seats: 12, way: 7, keeper: 28 }, { station: 24, seats: 0, way: 4, keeper: 24, rift: 8, start: 30 }] },
  // ---- the hunters' homes keep clear of his garden, past its ground, in every band (foes.js; the owner, 29 Nov: his garden is safe ground). By kind,
  // metres: about how far each roams from its home and how near it starts a chase, so none comes by on its own; a hunter already chasing may follow
  // the fish in. young: the first band's young Tail-biters (laid clear by layYoung, BITERS.young.lay.garden, since 28 Nov); grown: the kitefin (roams
  // 14, senses 14); mega: a Humboldt pack's home (its members 3 m round it, roam 12, sense 16); leech and swallower (roam 12, sense 10); angler (it
  // lurks at home and lunges a few metres); hook (it sways 1.4 m and takes only what touches it, so 6 m past the ground is 4 m clear of the hideout; and 6 keeps every first band as it was: of 400 tried, the nearest hook hangs 6.3 m past it, world 59 with the nursery); drifter (the spined drifter, which hunts nothing but costs a segment to brush)
  keep: { young: 28, grown: 30, mega: 32, leech: 24, swallower: 24, angler: 14, hook: 6, drifter: 8 },
  // ---- what is in it. Everything is laid in the garden's own frame: `u` across (toward +u is the right of a fish arriving from the start), `v` toward
  // the start (the open side, where the fish comes in from), metres from its middle. Second pass (George, 28 Nov): the dishes in a line as the shells
  // lie on the body, with a wordless hint of the head end; and the den tucked into a hideout, walls at his back, the garden at his door.
  // line: the dishes, one for each place a shell can ride, head first: `gap` apart along u, the first at u = -(n-1)/2 gap + `shift` (the head end,
  // to the left as the fish arrives), on a gentle bow: `v` at the middle, `bow` m further back at the far end (so the ends come round toward him)
  line: { n: 8, gap: 1.5, shift: 0.35, v: 0.95, bow: 0.85, size: [0.36, 0.24] },
  // the hint of the head: a low spine of flat stones under the line, widening past the first dish to a head (a pale pointed flag, a dark eye, a crest of
  // short red rays standing, as the oarfish's own) and thinning past the last to a forked tail: how far each reaches past its dish, and the crest
  head: { past: 1.0, wide: 0.42, crest: 5, tall: [0.32, 0.6] }, tail: { past: 0.75 },
  den: { u: 0, v: -2.1, size: 0.85 }, // his den: tucked into the hideout, facing the line (the offer's round, as before)
  work: { u: 0, v: -0.55 }, // where he waits while he has the shells, between his den and the line
  hoard: { u: 1.7, v: -0.9, size: 0.85, pile: 26 }, // his hoard stone, beside the den on the tail's side: the fee as rings, and his pile of discs
  // the hideout at his back: a broken ruin corner round the den, `r` m out from it, from `from` to `to` radians round from straight behind it
  // (both sides), tallest behind; a broken column standing at one back corner (`column`: its turn and height, the tallest thing in the garden, what
  // is seen of it from afar); a stump at the other; a big jar lying behind his spot with its mouth to him, and a flat stone on two rocks over it
  wall: { r: 3.6, to: 1.75, n: 12, tall: [2.5, 0.65], column: { at: -0.8, tall: 4.4 }, stump: { at: 0.95, tall: 1.5 } },
  // his cave (octo3, 29 Nov; the owner: 'octopuses den typically has a cave, so if you'd add a cave for octopus to be able to hide in'): a low rock overhang
  // built into the broken wall behind his den, its dark mouth to him. It took the place of the big jar and the flat stone over it (the jar went; its broken
  // neck lies by the mouth). `back`: its middle, metres behind his den; `wide`, `deep`, `high`: its size (the mouth `mouth` m high); `r`: what of it is
  // solid; `in`: where he sits when he hides, metres in from its middle toward the mouth (his eyes at the mouth)
  cave: { back: 2.1, wide: 2.1, deep: 1.7, high: 1.05, mouth: 0.62, r: 0.85, in: -0.3 },
  // he hides (octo3): when a hunter chasing the fish is within `near` m of his garden's middle (any hunter, in its chasing state, on every band; or the band's
  // keeper in a fight), he goes into his cave at `quick` m/s, flattening, his arms last; he comes out `out` s after none is. While he hides he trades
  // nothing (no chip at his things; the chip says he is hiding); shells in his dishes stay where they lie. A shell in his arms is put into the dish the plan
  // has for it as he goes (and a shell he had knocked out of it into the other): nothing is lost. `eyes`: the light in his eyes in the dark of the mouth, by band
  hide: { near: 14.5, quick: 3.2, out: 3, eyes: [0.45, 0.45, 0.45, 0.5, 0.55] },
  midden: { n: 14 }, // at his door, as a real octopus keeps: broken shells and small stones heaped to one side of his den
  // his ring of stones and shells, on the open side, closing on the wall: an ellipse (`a` across, `b` along, its middle `v0`) from -`to` to `to`
  // radians round from the front; every `every`-th stone stands `high` m (seen from further off); one place open (he moves the others along it)
  ring: { a: 6.6, b: 3.8, v0: -0.6, to: 2.4, n: 21, stone: [0.2, 0.3], tall: [0.16, 0.3], every: 4, high: [0.9, 1.25] },
  discs: { n: 34, r: [1.05, 1.75] }, // his collected discs, laid flat in a spill round his hoard stone, catching the light (not in front of the line, where they read as a second line)
  // ---- the service. fee: discs, each time something was moved (a small steady fee, the same every time). What is asked of him is asked with the
  // interact key (interact.js: the nearest of his den, his hoard and his dishes within INTERACT.reach of the head; it was a stop over it, the market's
  // gesture, until 28 Nov). leave: the head this far past R and the shells come back in the order laid out. fly: seconds a shell takes to fly between the body
  // and a dish; gap: between two; refuse: seconds after a refusal before he is asked again
  fee: 5, leave: 4, fly: 0.85, gap: 0.22, refuse: 2.5,
  // ---- how he moves (metres a second; seconds): walk, carrying and working; idle, when tidying alone; reach, the time to take a thing up; down, to set it down
  walk: 0.62, idle: 0.32, reachT: 1.25, downT: 0.55, watch: 14, fast: 3.2,
  // with the line the walks are longer, and a move may take no longer than it did round the ring (7 s; George found that slow already): `leg`, the
  // seconds a walk to a dish is meant to take, at no less than `walk` and no more than `hurry` m/s; and a shell going further than `toss` m is thrown
  // (Octopus tetricus throws shells: Godfrey-Smith et al. 2022; octopus.js has the throw): `tossT` the throw, the shell's flight `fly0` + `flyM` a metre
  leg: 1.5, hurry: 2, toss: 2.4, tossT: 0.95, fly0: 0.35, flyM: 0.07,
  // ---- the plants of the band, in two layers (the owner, 29 Nov: 'maybe there should be some vegetation around him (probably both as part of the garden
  // and some randomized plants growing near him). these should be according to the level of course'). Laid by `layPlants` from a run of their own
  // (seed * 977 + seed + 1), so nothing else in the garden moves. Per band (from 0): `own`, his planting, a few neat clumps along his wall and at the
  // ends of the line of dishes, one kind and one tint a clump, in a ring; `wild`, the band's own growth round him, [kind, weight], thick at his wall
  // and thinning outward over `reach` m past it, so the garden's edge fades into the seabed; `n` how many wild ones are tried for. The kinds are PLANTS
  // (below): what the band already grows (world.js) and five new models grown only here (eelgrass, leather coral, feather star, bamboo coral, harp sponge)
  plants: {
    reach: 7.5, n: 440, clump: 4, // (wild: the band of ground past his wall it grows in; tries; a clump of his own: how many)
    clear: { thing: 1.0, low: 1.7, lowTall: 0.45, front: 5.2, frontTall: 0.3 }, // no plant within `thing` m of a dish, his den, his hoard, where he works; none taller than `lowTall` within `low`; in front of the line (the fish's way in) only what is under `frontTall`, out to `front` m either side of the middle
    bands: [
      { own: ['anemone', 'leathercoral', 'eelgrass'], wild: [['seagrass', 6], ['eelgrass', 5], ['staghorn', 2], ['seafan', 1.5], ['sponge', 1.5], ['anemone', 2], ['leathercoral', 1.5], ['starfish', 1], ['kelp', 0.6]] },
      { own: ['featherstar', 'leathercoral', 'eelgrass'], wild: [['eelgrass', 4], ['seagrass', 4], ['seafan', 2], ['sponge', 1.5], ['sealily', 1.5], ['anemone', 1.5], ['featherstar', 2], ['staghorn', 1.5], ['kelp', 0.5]] },
      { own: ['featherstar', 'anemone', 'leathercoral'], wild: [['seafan', 2], ['sponge', 2], ['sealily', 2.5], ['glasssponge', 1.5], ['featherstar', 2.5], ['lantern', 1.2], ['seapen', 1], ['brittlestar', 1.5], ['leathercoral', 1]] },
      { own: ['bamboocoral', 'sealily', 'tubeworms'], wild: [['glasssponge', 2.5], ['sealily', 2], ['tubeworms', 2.5], ['bamboocoral', 3], ['lantern', 1.2], ['seapen', 1.5], ['featherstar', 1.2], ['brittlestar', 1.5]] },
      { own: ['harpsponge', 'tubeworms', 'bamboocoral'], wild: [['glasssponge', 2.5], ['tubeworms', 3], ['harpsponge', 3], ['bamboocoral', 2], ['sealily', 1.5], ['lantern', 1.2], ['seapen', 1.5], ['brittlestar', 1.5]] },
    ] },
  // ---- the light on his column's break, by band (bands from 0): `glow` how much its stone gives off its own light, `halo` a soft light over it (opacity
  // and size, m; drawn in the fog, so it is gone where the water is: found from about 20 m from the adventure camera in the dark bands, never a beacon)
  lamp: { glow: [0.3, 0.35, 0.6, 0.8, 0.9], halo: [[0, 0], [0.12, 1.4], [0.3, 1.8], [0.38, 2], [0.42, 2.1]] },
  // ---- the coat of discs (discs.js STYLES), in the order he cycles through them; how long between two restyles
  // ('dazzle', the barracuda's blind spot, barracuda.js: only for a fish that has seen the carved slab, hooks.knows('dazzle'), kept between dives;
  // the first restyle after it is seen lays it at once, as he would lay what he was shown; then it is one of the turns)
  coat: { styles: ['stripes', 'collar', 'sorted', 'rows', 'dazzle', 'scattered'], every: 2.2 },
  // ---- the shells' size in the dishes and in his arms (as kit.mesh's scale)
  shell: 0.44,
};

const TAU = Math.PI * 2;
// The kinds of plant that grow in and round his garden: the model (world.js geometries), its material (as the band's own of that kind: kit.growing), the
// sizes it is drawn at (as world.js scatters it), how far it is sunk, and about how tall it stands at size 1 (m). `low`: small enough for in front of the line
export const PLANTS = {
  seagrass: { geo: 'tuft', mat: { sway: 1.3, give: 0.35 }, s: [1.1, 1.7], tall: 0.75, sink: 0.04, low: true },
  eelgrass: { geo: 'eelgrass', mat: { sway: 1.4, give: 0.35 }, s: [0.8, 1.3], tall: 0.95, sink: 0.04 },
  staghorn: { geo: 'stag', mat: { double: false }, s: [0.6, 1.1], tall: 0.75, sink: 0.08 },
  seafan: { geo: 'seaFan', mat: { sway: 0.5, give: 0.15 }, s: [0.9, 1.6], tall: 1.3, sink: 0.06 },
  sponge: { geo: 'sponge', mat: { double: false }, s: [0.6, 1.1], tall: 1.0, sink: 0.06 },
  anemone: { geo: 'anemone', mat: { sway: 0.9, shy: 1 }, s: [0.55, 0.95], tall: 0.5, sink: 0.03, low: true },
  leathercoral: { geo: 'leathercoral', mat: { double: false }, s: [0.6, 1.0], tall: 0.45, sink: 0.04, low: true },
  starfish: { geo: 'star', mat: { double: false }, s: [0.2, 0.34], tall: 0.05, sink: -0.012, flat: true, low: true },
  brittlestar: { geo: 'brittle', mat: { double: false }, s: [0.3, 0.5], tall: 0.05, sink: -0.012, flat: true, low: true },
  sealily: { geo: 'lily', mat: { sway: 0.5, shy: 1 }, s: [0.8, 1.4], tall: 1.2, sink: 0.02 },
  glasssponge: { geo: 'glass', mat: { double: false }, s: [0.6, 1.2], tall: 0.9, sink: 0.04 },
  tubeworms: { geo: 'worms', mat: { double: false, shy: 1 }, s: [0.7, 1.2], tall: 0.9, sink: 0.03 },
  lantern: { geo: 'lantern', mat: { sway: 0.3, glow: 1.15, give: 0.2 }, s: [0.9, 1.3], tall: 1.1, sink: 0.05 },
  seapen: { geo: 'pen', mat: { sway: 0.3, glow: 1.15, shy: 1 }, s: [0.9, 1.3], tall: 1.3, sink: 0.05 },
  kelp: { geo: 'kelp', mat: { sway: 1, give: 0.25 }, s: [1.3, 1.8], tall: 4, sink: 0.15, back: true }, // (only behind his wall)
  featherstar: { geo: 'featherstar', mat: { sway: 0.4, shy: 1 }, s: [0.7, 1.1], tall: 0.55, sink: 0.02, low: true },
  bamboocoral: { geo: 'bamboocoral', mat: { double: false, glow: 1.0 }, s: [0.8, 1.4], tall: 1.3, sink: 0.04 },
  harpsponge: { geo: 'harpsponge', mat: { double: false, glow: 0.55 }, s: [0.7, 1.15], tall: 0.6, sink: 0.03, low: true },
};

// Where the band's garden is, or null. `w`: the band's world (createWorld). `shells`: [[x, z]] where the band's shells lie (shells.js shellSpots).
// Returns { x, z, R, facing, dishes: [{ x, z, r, i }], head, hoard, den, ring: [{ x, z, kind, i }], discs: [{ x, z, yaw }], clutter }
export function layGarden(w, seed, band, shells = []) { return drain(layGardenSteps(w, seed, band, shells)); }
// (the same, in slices: ride.js judges the 2nd band ahead with it; steps.js)
export function* layGardenSteps(w, seed, band, shells = []) {
  if (!w || !w.spawn || !w.goal || (!w.rift && !w.hall)) return null; // (the surface has neither, and no garden)
  const G = OCTOGARDEN, r = rng(((seed | 0) * 977 + G.seed) >>> 0), rr = (a, b) => a + (b - a) * r(), wrap = w.wrap, s0 = w.spawn, size = w.size;
  const goalAngle = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z), R = G.R, need = R + G.room;
  const hand = w.layout?.hand?.('garden') || null; // (hooks, 5 Dec: moved by hand, world/edits.js `b<band>.garden`: the rule still looks, drawing what it always draws, and the garden is laid at that spot)
  const far = (x, z, cx, cz, d) => Math.hypot(wrap(x - cx), wrap(z - cz)) > d;
  const pieces = w.piecesSteps ? yield* w.piecesSteps() : w.pieces ? w.pieces() : []; // (the same list either way)
  const clutter = (x, z) => pieces.reduce((n, p) => n + (Math.hypot(wrap(p.x - x), wrap(p.z - z)) < R ? 1 : 0), 0) + (w.dropped || []).reduce((n, p) => n + (Math.hypot(wrap(p[0] - x), wrap(p[1] - z)) < R ? 1 : 0), 0); // (and what the dressing's footprint rule left out, world.js DRESS: counted as it was before the rule, so no garden moves)
  const common = (x, z) => (w.sites || []).every((s) => far(x, z, s[0], s[1], s[2] + need))
    && (w.solids || []).every((c) => far(x, z, c.x, c.z, c.r + need))
    && (w.schools || []).every((sc) => far(x, z, sc.hx, sc.hz, (sc.ball || 1) * 2.6 + 2 + need))
    && (w.discSpots || []).every((d) => far(x, z, d.x, d.z, (d.r || 1) + need))
    && shells.every(([sx, sz]) => far(x, z, sx, sz, need + 2));
  let found = [], eased = 0;
  if (band === 0 && w.rift) { // ---- the first band: as it always was, to the number
    const home = (size >= 180 ? 144 : size) / 2; // the home water: a square round the start (world.js `home`)
    const kg = w.keeperGround, bloom = w.bloom, quiet = w.quiet;
    const free = (x, z) => x - need > 1 && z - need > 1 && x + need < size - 1 && z + need < size - 1
      && Math.max(Math.abs(x - s0.x), Math.abs(z - s0.z)) > home + R // the outer ring
      && w.rift.in(x, z) < -(need + 10) && (!kg || far(x, z, kg.x, kg.z, 13 + 6.6 + need + 6))
      && (!bloom || far(x, z, bloom.x, bloom.z, bloom.R + need + 6))
      && (w.sites || []).every((s) => far(x, z, s[0], s[1], s[2] + need))
      && (w.solids || []).every((c) => far(x, z, c.x, c.z, c.r + need))
      && (!quiet || ((quiet.claimed || []).every(([cx, cz, cr]) => far(x, z, cx, cz, cr + need + 3)) && quiet.places.every((p) => far(x, z, p.x, p.z, p.R + need + 3))))
      && (w.schools || []).every((sc) => far(x, z, sc.hx, sc.hz, (sc.ball || 1) * 2.6 + 2 + need))
      && (w.discSpots || []).every((d) => far(x, z, d.x, d.z, (d.r || 1) + need))
      && shells.every(([sx, sz]) => far(x, z, sx, sz, need + 2));
    // look over both sectors in a fixed order and then by chance; of the first `pick` spots that are free, the one with the least under it
    for (let t = 0; t < 900 && found.length < 8; t++) {
      if (t % 40 === 0) yield;
      const sec = G.rel[t % G.rel.length], rel = rr(sec[0], sec[1]), d = rr(G.dist[0], G.dist[1]), x = s0.x + Math.sin(goalAngle + rel) * d, z = s0.z + Math.cos(goalAngle + rel) * d;
      if (free(x, z)) found.push({ x, z, c: clutter(x, z) });
    }
    if (!found.length && !hand) return null;
    found.sort((a, b) => a.c - b.c);
  } else { // ---- bands 2 to 5: a quiet corner, as far from the start as it can be
    const D = G.deep, gx = w.goal.x, gz = w.goal.z, st = (w.react && w.react.stations) || [], sp = w.spots || {};
    const seats = [...(sp.biters || []), ...(sp.anglers || []), ...(sp.hooks || [])];
    const wayLen = Math.hypot(wrap(gx - s0.x), wrap(gz - s0.z)), wx = wrap(gx - s0.x) / wayLen, wz = wrap(gz - s0.z) / wayLen;
    const toWay = (x, z) => { const dx = wrap(x - s0.x), dz = wrap(z - s0.z), t = clamp(dx * wx + dz * wz, 0, wayLen); return Math.hypot(dx - wx * t, dz - wz * t); };
    const spots = []; // the grid, each spot jittered by the garden's own run (drawn whether or not it is used, so the run is the same for every rule)
    for (let i = 0; i < size / D.grid; i++) { yield; for (let j = 0; j < size / D.grid; j++) { const x = (i + 0.5) * D.grid + rr(-1, 1), z = (j + 0.5) * D.grid + rr(-1, 1); spots.push({ x, z, d: Math.hypot(wrap(x - s0.x), wrap(z - s0.z)), ok: common(x, z) }); } }
    for (eased = 0; eased < D.ease.length && !found.length; eased++) {
      const E = { ...D, ...D.ease[eased] };
      const free = (x, z) => (!w.rift || w.rift.in(x, z) < -(need + E.rift)) && far(x, z, gx, gz, E.keeper + need) && far(x, z, s0.x, s0.z, E.start + need)
        && toWay(x, z) > E.way + need && st.every((q) => far(x, z, q.x, q.z, E.station + need)) && (!E.seats || seats.every((q) => far(x, z, q[0], q[1], E.seats + need)))
        && (w.urns || []).every((u) => far(x, z, u.x, u.z, need + 2));
      found = []; for (let k = 0; k < spots.length; k++) { if ((k & 127) === 127) yield; const q = spots[k]; if (q.ok && free(q.x, q.z)) found.push(q); } // (spots.filter, in slices)
    }
    eased--;
    if (!found.length && !hand) return null;
    found.sort((a, b) => b.d - a.d); { const top = []; for (const q of found.slice(0, D.pick)) { top.push({ ...q, c: clutter(q.x, q.z) }); yield; } found = top.sort((a, b) => a.c - b.c || b.d - a.d); }
  }
  const { x, z, c } = hand ? { x: hand.x, z: hand.z, c: clutter(hand.x, hand.z) } : found[0], facing = band === 0 ? Math.atan2(s0.x - x, s0.z - z) : Math.atan2(wrap(s0.x - x), wrap(s0.z - z)); // (the first band's as it always was)
  // (from here on the garden's own run is drawn from only for its look: where the garden stands is decided above)
  const fx = Math.sin(facing), fz = Math.cos(facing), ux = Math.cos(facing), uz = -Math.sin(facing);
  const at = (u, v) => ({ x: x + ux * u + fx * v, z: z + uz * u + fz * v }), local = (u, v) => ({ u, v, ...at(u, v) });
  // the line of dishes, head first, on its bow; each dish knows which way the line runs there (toward the head) for the shell lying in it
  const L = G.line, end = (L.n - 1) / 2 * L.gap + L.shift, uOf = (i) => (i - (L.n - 1) / 2) * L.gap + L.shift, vOf = (u) => L.v - L.bow * (u / end) ** 2;
  const along = (u) => { const du = -1, dv = (2 * L.bow * u) / (end * end); return Math.atan2(ux * du + fx * dv, uz * du + fz * dv); }; // the way along the line toward its head end, at u
  const dishes = Array.from({ length: L.n }, (_, i) => { const u = uOf(i), v = vOf(u); return { ...at(u, v), u, v, r: L.size[0] + (L.size[1] - L.size[0]) * (i / (L.n - 1)), i, bearing: along(u) }; });
  // the spine under it, the head past the first dish and the tail past the last (along the bow, continued)
  const spine = []; for (let k = 0; k <= (L.n - 1) * 3; k++) { if (k % 3 === 0) continue; const u = uOf(0) + (k / 3) * L.gap, v = vOf(u); spine.push({ ...at(u, v), u, v, s: 0.16 + 0.07 * (1 - k / ((L.n - 1) * 3)), yaw: along(u) + rr(-0.3, 0.3) }); }
  const hu = uOf(0) - G.head.past, tu = uOf(L.n - 1) + G.tail.past;
  const head = { ...at(hu, vOf(hu)), u: hu, v: vOf(hu), yaw: along(hu), neck: at(uOf(0) - 0.45, vOf(uOf(0) - 0.45)), wide: G.head.wide,
    crest: Array.from({ length: G.head.crest }, (_, k) => ({ ...at(uOf(0) - 0.25 - k * 0.11, vOf(uOf(0) - 0.25 - k * 0.11) - 0.16), tall: G.head.tall[1] - (G.head.tall[1] - G.head.tall[0]) * (k / (G.head.crest - 1)), lean: 0.35 + 0.1 * k })) };
  const tail = { ...at(tu, vOf(tu)), u: tu, v: vOf(tu), yaw: along(tu), pebbles: [0.25, 0.48].map((d) => at(uOf(L.n - 1) + d, vOf(uOf(L.n - 1) + d))) };
  const den = { ...at(G.den.u, G.den.v), yaw: facing, r: G.den.size }, work = at(G.work.u, G.work.v);
  const hoard = { ...at(G.hoard.u, G.hoard.v), r: G.hoard.size };
  // the hideout: a broken wall round the back of the den, a column at one back corner and a stump at the other, and his cave built into the wall behind him
  const W = G.wall, wallAt = (a, r = W.r) => at(G.den.u + Math.sin(a) * r, G.den.v - Math.cos(a) * r); // a: radians round from straight behind the den
  const wall = []; for (let k = 0; k < W.n; k++) { const a = -W.to + (2 * W.to * k) / (W.n - 1), e = Math.abs(a) / W.to, h = W.tall[1] + (W.tall[0] - W.tall[1]) * (1 - e * e) * rr(0.8, 1.05);
    wall.push({ ...wallAt(a, W.r + rr(-0.15, 0.2)), a, h, w: rr(0.95, 1.2), d: rr(0.55, 0.75), yaw: facing + a + rr(-0.12, 0.12), tilt: rr(-0.06, 0.06), top: e < 0.6 && r() < 0.6 }); }
  const column = { ...wallAt(W.column.at, W.r + 0.55), tall: W.column.tall }, stump = { ...wallAt(W.stump.at, W.r + 0.45), tall: W.stump.tall };
  const CV = G.cave, cave = { ...at(G.den.u, G.den.v - CV.back), yaw: facing, wide: CV.wide, deep: CV.deep, high: CV.high, mouth: CV.mouth, r: CV.r, in: at(G.den.u, G.den.v - CV.back + CV.in), lip: at(G.den.u, G.den.v - CV.back + CV.deep / 2), sherd: at(G.den.u + CV.wide * 0.55, G.den.v - CV.back + CV.deep * 0.5) };
  const midden = Array.from({ length: G.midden.n }, (_, k) => { const a = k * 2.39996, d = 0.38 * Math.sqrt((k + 0.5) / G.midden.n); return { ...at(G.den.u - 1.15 + Math.sin(a) * d, G.den.v + 0.25 + Math.cos(a) * d), k, s: rr(0.07, 0.13), yaw: rr(0, TAU), shell: k % 3 !== 0 }; });
  // his ring on the open side: slots along an arc, each a stone or a shell; one left open
  const RG = G.ring, ring = Array.from({ length: RG.n }, (_, i) => { const t = -RG.to + (2 * RG.to * i) / (RG.n - 1), p = at(RG.a * Math.sin(t), RG.v0 + RG.b * Math.cos(t)), high = i % 2 === 0 && (i / 2) % RG.every === 1;
    return { ...p, i, kind: i % 2 ? 'shell' : 'stone', size: rr(RG.stone[0], RG.stone[1]), tall: high ? rr(RG.high[0], RG.high[1]) : rr(RG.tall[0], RG.tall[1]), yaw: rr(0, TAU), tone: r(), high }; });
  let open = Math.floor(r() * RG.n); if (ring[open].high) open = (open + 1) % RG.n; // the one place in the ring left open: he moves the others along it (never a standing stone)
  const D = G.discs, discs = []; for (let i = 0; i < D.n; i++) { const t = i * 2.39996, d = D.r[0] + (D.r[1] - D.r[0]) * Math.sqrt((i + 0.5) / D.n), u = G.hoard.u + Math.sin(t) * d, v = G.hoard.v + Math.cos(t) * d * 0.8;
    if (v > vOf(u) - 0.55 || Math.hypot(u - G.den.u, v - G.den.v) < G.den.size + 0.3 || Math.hypot(u - G.work.u, v - G.work.v) < 0.5 || wall.some((w) => { const q = at(u, v); return Math.hypot(q.x - w.x, q.z - w.z) < Math.max(w.w, w.d) * 0.5 + 0.2; })) { rr(0, 1); r(); continue; } discs.push({ ...at(u, v), yaw: rr(0, TAU), kind: r() }); }
  const plan = { ...(hand ? { hand: true } : {}), x, z, R, facing, eased, dishes, spine, head, tail, den, work, hoard, wall, column, stump, cave, midden, ring, open, discs, clutter: c, band, at, extent: Math.max(RG.a + 0.35, W.r + 0.8 - G.den.v) };
  plan.hard = [...wall.map((q) => [q.x, q.z, Math.max(q.w, q.d) * 0.55]), [column.x, column.z, 0.6], [stump.x, stump.z, 0.6], [cave.x, cave.z, Math.max(cave.wide, cave.deep) * 0.62], [cave.sherd.x, cave.sherd.z, 0.35],
    ...ring.map((q) => [q.x, q.z, q.size + 0.2]), ...midden.map((q) => [q.x, q.z, 0.2]), ...spine.map((q) => [q.x, q.z, 0.25]), [head.x, head.z, 0.9], [tail.x, tail.z, 0.7], ...discs.map((q) => [q.x, q.z, 0.12])];
  plan.things = [...dishes.map((d) => [d.x, d.z, d.r]), [den.x, den.z, den.r], [hoard.x, hoard.z, hoard.r], [work.x, work.z, 0.5]];
  yield; plan.plants = yield* layPlantsSteps(plan, w, seed, plan.hard, plan.things);
  return plan;
}

// His planting and the band's wild growth round him: [{ kind, x, z, s, yaw, tone, own, tall }], in the band's metres. Pure (reads the plan and the world),
// from a run of its own, so it changes nothing else of the garden. `hard`: what of the garden a plant may not stand on ([x, z, r]); `things`: what he
// uses ([x, z, r]: his dishes, den, hoard, where he works), kept clear of every plant and of anything but a low one near by (`clear`), so no plant
// hides the chip's thing or the light over it, and none stands in the way of a dish
export function layPlants(P, w, seed, hard, things) { return drain(layPlantsSteps(P, w, seed, hard, things)); }
function* layPlantsSteps(P, w, seed, hard, things) {
  const G = OCTOGARDEN, PL = G.plants, B = PL.bands[clamp(P.band ?? 0, 0, PL.bands.length - 1)], r = rng(((seed | 0) * 977 + G.seed + 1) >>> 0), rr = (a, b) => a + (b - a) * r(), C = PL.clear;
  const ux = Math.cos(P.facing), uz = -Math.sin(P.facing), fx = Math.sin(P.facing), fz = Math.cos(P.facing), wrap = w.wrap || ((d) => d);
  const local = (x, z) => ({ u: (x - P.x) * ux + (z - P.z) * uz, v: (x - P.x) * fx + (z - P.z) * fz });
  const RG = G.ring, inRing = (u, v) => (u / (RG.a + 0.4)) ** 2 + ((v - RG.v0) / (RG.b + 0.4)) ** 2 < 1 && v > P.den.v - 0.4 - (P.den.v - (P.den.v - G.wall.r)) * 0; // (inside the arc of his ring, in front of his wall: his tidy ground)
  const den = local(P.den.x, P.den.z), lineEnd = Math.max(Math.abs(P.dishes[0].u), Math.abs(P.dishes[P.dishes.length - 1].u)) + 1.5;
  const out = [], solids = w.solids || [], sites = w.sites || [];
  const tooTall = (x, z) => { let cap = Infinity; for (const [tx, tz, tr] of things) { const d = Math.hypot(x - tx, z - tz) - tr; if (d < C.thing) return 0; if (d < C.low) cap = Math.min(cap, C.lowTall); } return cap; };
  const free = (x, z, rad) => hard.every(([hx, hz, hr]) => Math.hypot(x - hx, z - hz) > hr + rad) && out.every((q) => Math.hypot(x - q.x, z - q.z) > rad + q.rad)
    && solids.every((c) => Math.hypot(wrap(x - c.x), wrap(z - c.z)) > c.r + rad + 0.2) && sites.every((st) => st[3] === 'bloom' || st[3] === 'quiet' || Math.hypot(wrap(x - st[0]), wrap(z - st[1])) > st[2] * 0.6) && (!w.rift || w.rift.in(x, z) < -2);
  const put = (kind, x, z, s, tone, own, yaw = rr(0, TAU)) => { const K = PLANTS[kind]; out.push({ kind, x, z, s, yaw, tone, own, tall: K.tall * s, rad: Math.max(0.12, 0.25 * s) }); };
  // ---- his own: a clump of each of his kinds by turns, along the inside of his wall (both sides of his cave) and at the two ends of the line, in a ring
  const W = G.wall, spots = [-1.22, 1.22, -0.82, 0.82].map((a) => ({ ...P.at(G.den.u + Math.sin(a) * (W.r - 0.95), G.den.v - Math.cos(a) * (W.r - 0.95)), at: 'wall' }));
  spots.push({ ...P.at(P.head.u - 0.75, P.head.v - 0.15), at: 'end' }, { ...P.at(P.tail.u + 0.7, P.tail.v - 0.15), at: 'end' });
  spots.forEach((q, k) => { const kind0 = B.own[k % B.own.length], cap = tooTall(q.x, q.z); let kind = kind0; if (PLANTS[kind].tall * PLANTS[kind].s[0] > cap || (q.at === 'end' && !PLANTS[kind].low)) kind = B.own.find((o) => PLANTS[o].low && PLANTS[o].tall * PLANTS[o].s[0] <= cap) || null;
    if (!kind) return; const K = PLANTS[kind], tones = tonesOf(kind), tone = tones[k % tones.length], n = PL.clump, s0 = lerp(K.s[0], K.s[1], 0.45), sMax = Math.min(s0, cap / K.tall), ring = 0.3 * Math.sqrt(s0);
    if (sMax < K.s[0] * 0.7) return;
    for (let i = 0; i <= n; i++) { const a = (i / n) * TAU + k, x = i === n ? q.x : q.x + Math.sin(a) * ring, z = i === n ? q.z : q.z + Math.cos(a) * ring, s = (i === n ? sMax : sMax * 0.78); if (tooTall(x, z) >= K.tall * s && free(x, z, 0.05)) put(kind, x, z, s, tone, true, a * 0.5 + k); } });
  // ---- the band's own, round him: thick at his wall, thinning outward over `reach` metres past it; out of his tidy ground; low in front of the line
  const wild = B.wild, sum = wild.reduce((a, [, wt]) => a + wt, 0), choose = () => { let q = r() * sum; for (const [k, wt] of wild) { q -= wt; if (q <= 0) return k; } return wild[0][0]; };
  for (let t = 0; t < PL.n; t++) {
    if (t % 24 === 0) yield;
    const a = rr(0, TAU), d = W.r + 0.3 + PL.reach * Math.pow(r(), 1.6), u = den.u + Math.sin(a) * d, v = den.v - Math.cos(a) * d, kind0 = choose(), sz = r(), yaw = rr(0, TAU), pick = r(), keep = r(); // (every try draws the same numbers)
    const past = d - W.r - 0.3, back = v < den.v + 0.5, k = back ? Math.exp(-past / 2.6) : 0.55 * Math.exp(-past / 2.2);
    if (keep > k + 0.08 || inRing(u, v)) continue;
    const { x, z } = P.at(u, v); let cap = tooTall(x, z); if (!cap) continue;
    const front = v > -0.6 && Math.abs(u) < Math.max(C.front, lineEnd); if (front) cap = Math.min(cap, C.frontTall);
    let kind = kind0; const K0 = PLANTS[kind];
    if ((K0.back && !(back && past > 0.6)) || K0.tall * K0.s[0] > cap) { const lows = wild.map(([k2]) => k2).filter((k2) => PLANTS[k2].tall * PLANTS[k2].s[0] <= cap && !PLANTS[k2].back); if (!lows.length) continue; kind = lows[Math.floor(pick * lows.length)]; }
    const K = PLANTS[kind], s = Math.min(lerp(K.s[0], K.s[1], sz) * (back ? 1 : 0.85), cap / K.tall); if (s < K.s[0] * 0.6) continue;
    if (!free(x, z, Math.max(0.12, 0.22 * s))) continue;
    const tones = tonesOf(kind); put(kind, x, z, s, tones[Math.floor(pick * tones.length) % tones.length], false, yaw);
  }
  return out;
}

// ================================================================ the garden in the dive
// world: the band's world; plan: layGarden's. hooks, from main.js:
//   rig (the fish's); playing(); shells() ([{ type, seg }]); segs(); slotEvery; arrange(list): the shells put on the body as `list` ([{ type, seg }]);
//   hide(segs): the body's own shells on these segments not drawn (a Set; empty to show them all); shellAt(seg, out): where a shell rides, in the world;
//   kit (the shells' meshes); purse() (discs carried); kinds() (their kinds); pay(n, to(i)): discs off the body to the world point to(i), false if too few;
//   discMat; restyle(name); style(); say(id, text); tell(text, secs, o); moment(kind); gulp(i, n, v); make(id)
// What of the garden stands on the bed (the hideout's walls, its column and stump, the cave): the band's dressing is not left growing through it
// (world.clearDressing, the job "solid"; tools/solid_check.mjs asks the same). { x, z, r, top } each, in the band's own metres
export function gardenFoot(P, world) { if (!P) return []; const out = [];
  for (const w of P.wall || []) out.push({ x: w.x, z: w.z, r: Math.max(w.w, w.d) * 0.5 + 0.1, top: world.drawn(w.x, w.z) + w.h + (w.top ? 0.34 : 0) });
  for (const q of [P.column, P.stump]) if (q) out.push({ x: q.x, z: q.z, r: 0.55, top: world.drawn(q.x, q.z) + q.tall + 0.3 });
  if (P.cave) out.push({ x: P.cave.x, z: P.cave.z, r: Math.hypot(P.cave.wide, P.cave.deep) / 2 + 0.3 });
  return out; }
export function createGarden(scene, world, plan, hooks) {
  world.clearDressing?.(gardenFoot(plan, world)); // (the job "solid")
  const G = OCTOGARDEN, P = plan, T = world.size, rig = hooks.rig, TAUf = Math.PI * 2;
  const root = new THREE.Group(); root.name = 'octogarden'; scene.add(root);
  const owned = [], own = (o) => { owned.push(o); return o; };
  const bed = (x, z) => world.drawn(x, z);
  const off = { x: 0, z: 0 }, head = new THREE.Vector3(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
  const state = { t: 0, near: false, seen: false, mode: 'idle', offer: null, sel: null, jobs: [], log: [], refused: 0, paid: 0, visits: 0, restyles: 0, wait: 0, styleI: -1, hoard: 0, hidden: new Set(), hide: { on: false, calm: 0, times: 0, forced: 0, by: 0, out: false }, notice: null };
  const note = (kind, v = {}) => { state.log.push({ kind, t: +state.t.toFixed(2), ...v }); if (state.log.length > 60) state.log.shift(); };
  const flat = (geo, colour) => { const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose(); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(colour); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
  const stoneMat = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const glowMat = (c) => own(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const glow = own(glowTexture());
  const solid = (geo, colour, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(own(flat(geo, colour)), stoneMat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  const hsh = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453; return v - Math.floor(v); };

  // ---------------------------------------------------------------- what is built (nothing in the world moves: all of it is the garden's own)
  // the den: his own low wall of stones round the back of his spot (octopus.js `den`, laid with him below), and a low pale kerb round it, so it is
  // seen; nothing tall in front of it, for his ways out to the dishes go across it
  const DN = P.den, solids = []; // solids: [x, z, r, top over the bed], what of the hideout the fish cannot swim through (pushOut, below)
  { const n = 14, r0 = G.den.size; for (let i = 0; i < n; i++) { const b = P.facing + Math.PI * 0.35 + (i / n) * Math.PI * 1.3, px = DN.x + Math.sin(b) * r0, pz = DN.z + Math.cos(b) * r0; if (Math.abs(i - (n - 1) / 2) < 1.6) continue; // (a gap behind him: the way into his cave)
      solid(new THREE.DodecahedronGeometry(0.14 + 0.04 * hsh(i, 7), 0), '#e9e1cb', px, bed(px, pz) + 0.06, pz, hsh(i, 8) * 6, 1, 0.6, 1); } }
  // the hideout: a broken ruin corner at his back (squared blocks, tallest behind him, a second course here and there), a broken column standing at one
  // back corner with a little light of its own on its break (what is seen of the garden from afar), a stump at the other
  const ruin = ['#e6dfc8', '#dcd5bd', '#d2cbb2', '#e9e3cf'], lit = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#fff4dc', emissiveIntensity: 0.3 }));
  P.wall.forEach((w, i) => { const y = bed(w.x, w.z), c = ruin[i % ruin.length]; solid(new THREE.BoxGeometry(1, 1, 1), c, w.x, y + w.h / 2 - 0.08, w.z, w.yaw, w.w, w.h, w.d).rotation.z = w.tilt;
    if (w.top) solid(new THREE.BoxGeometry(1, 1, 1), ruin[(i + 2) % ruin.length], w.x, y + w.h + 0.17, w.z, w.yaw + 0.15 * (hsh(i, 3) - 0.5), w.w * 0.8, 0.34, w.d * 0.9);
    solids.push([w.x, w.z, Math.max(w.w, w.d) * 0.5, w.h + (w.top ? 0.34 : 0)]); });
  const shaftAt = (q, k) => { const y = bed(q.x, q.z), drums = Math.ceil(q.tall / 1.1); solid(new THREE.CylinderGeometry(0.48, 0.52, 0.3, 10), ruin[0], q.x, y + 0.1, q.z, 0.2); // its base
    for (let d = 0; d < drums; d++) { const h = Math.min(1.1, q.tall - d * 1.1), m = solid(new THREE.CylinderGeometry(0.38 - d * 0.02, 0.4 - d * 0.02, h, 8), ruin[(d + k) % 2 + 1], q.x, y + 0.25 + d * 1.1 + h / 2, q.z, d * 0.4 + k); if (d === drums - 1 && k === 0) m.material = lit; }
    const top = y + 0.25 + q.tall; solid(new THREE.DodecahedronGeometry(0.3, 0), ruin[1], q.x + 0.05, top, q.z, 0.4, 1.2, 0.5, 1).material = k === 0 ? lit : stoneMat; // the break
    solids.push([q.x, q.z, 0.45, q.tall + 0.3]); };
  shaftAt(P.column, 0); shaftAt(P.stump, 1);
  // the light on the column's break, by band (`lamp`): so that in the dark bands he can be found from about 20 m, and no farther
  { const b = clamp(P.band ?? 0, 0, 4), [op, size] = G.lamp.halo[b]; lit.emissiveIntensity = G.lamp.glow[b];
    if (op > 0) { const halo = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: glow, color: '#ffe9c0', transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, fog: true })));
      halo.position.set(P.column.x + 0.05, bed(P.column.x, P.column.z) + 0.25 + P.column.tall + 0.15, P.column.z); halo.scale.setScalar(size); halo.name = 'column-light'; root.add(halo); } }
  // his cave: a low rock overhang built into the broken wall at his back, its dark mouth to him. Rocks for its sides and back, a slab for its roof, a
  // dark shell inside so the mouth reads dark from the line (drawn by itself, unlit), a few pale pebbles laid neat along the lip (his tidiness), two
  // shells set either side of the mouth, and the jar's broken neck by it (the jar he lived in went for the cave)
  { const C = P.cave, y = Math.max(bed(C.x, C.z), bed(C.in.x, C.in.z), bed(C.lip.x, C.lip.z)), fx = Math.sin(C.yaw), fz = Math.cos(C.yaw), ux = Math.cos(C.yaw), uz = -Math.sin(C.yaw), at = (u, v) => [C.x + ux * u + fx * v, C.z + uz * u + fz * v];
    const rock = ['#8e887c', '#7f7a70', '#9a9386', '#857f74'], rockAt = (u, v, sx, sy, sz, k, lift = 0) => { const [x, z] = at(u, v); return solid(new THREE.DodecahedronGeometry(1, 0), rock[k % rock.length], x, bed(x, z) + sy * 0.55 + lift, z, C.yaw + k * 0.7, sx, sy, sz); };
    const hw = C.wide / 2, hd = C.deep / 2;
    for (const sd of [-1, 1]) { rockAt(sd * (hw - 0.1), 0.25, 0.42, C.mouth * 0.62, 0.5, sd > 0 ? 1 : 2); rockAt(sd * (hw - 0.22), -hd * 0.55, 0.5, C.high * 0.55, 0.55, sd > 0 ? 3 : 0); rockAt(sd * (hw + 0.25), -hd - 0.35, 0.55, C.high * 0.75, 0.6, sd > 0 ? 0 : 1, 0.1); } // its sides, and where it meets the wall
    rockAt(0, -hd - 0.1, hw * 0.95, C.high * 0.62, 0.55, 2); // its back
    { const [x, z] = at(0, -0.15); const roof = solid(new THREE.DodecahedronGeometry(1, 0), rock[0], x, y + C.mouth + 0.22, z, C.yaw + 0.3, hw + 0.35, 0.3, hd + 0.3); roof.rotation.x = -0.08; // the roof slab, its lip over the mouth
      const [x2, z2] = at(0.2, -hd * 0.6); solid(new THREE.DodecahedronGeometry(1, 0), rock[3], x2, y + C.high + 0.05, z2, C.yaw + 1.1, hw * 0.7, 0.32, hd * 0.65); } // and a rock on it, into the wall
    { const g = new THREE.SphereGeometry(1, 9, 5, Math.PI * 0.72, Math.PI * 1.56, 0, Math.PI / 2); // the dark inside, open toward the mouth (+v)
      const m = new THREE.Mesh(own(g), own(new THREE.MeshBasicMaterial({ color: '#120d10', side: THREE.BackSide, fog: true }))); const [x, z] = at(0, -0.05); m.position.set(x, y - 0.02, z); m.rotation.y = C.yaw; m.scale.set(hw * 0.86, C.mouth + 0.06, hd * 0.92); m.name = 'cave-dark'; root.add(m);
      const floor = new THREE.Mesh(own(new THREE.CircleGeometry(1, 10)), own(new THREE.MeshBasicMaterial({ color: '#1b1418', fog: true }))); floor.rotation.set(-Math.PI / 2, 0, C.yaw); floor.position.set(x, y + 0.015, z); floor.scale.set(hw * 0.84, hd * 0.9, 1); root.add(floor); }
    for (let k = 0; k < 9; k++) { const u = -hw * 0.75 + (k / 8) * hw * 1.5, [x, z] = at(u, hd + 0.12); solid(new THREE.DodecahedronGeometry(0.075, 0), '#ece4cf', x, bed(x, z) + 0.04, z, k, 1, 0.55, 1); } // his pebbles, neat along the lip
    { const kinds = Object.keys(SHELLS); for (const sd of [-1, 1]) { const [x, z] = at(sd * (hw + 0.05), hd + 0.2), m = hooks.kit.mesh(kinds[(sd + 6) % kinds.length], 0.26); m.position.set(x, bed(x, z) + 0.1, z); m.rotation.y = C.yaw + sd * 0.6; m.castShadow = true; root.add(m); } }
    { const S = C.sherd, prof = [[0.3, -0.25], [0.36, 0], [0.24, 0.25], [0.2, 0.32]].map(([r0, h]) => new THREE.Vector2(r0 * 0.62, h)); const m = solid(new THREE.LatheGeometry(prof, 8), '#c9946f', S.x, bed(S.x, S.z) + 0.16, S.z, 0); m.rotation.set(1.35, C.yaw + 0.9, 0, 'YXZ'); m.material = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); } // the jar's broken neck
    solids.push([C.x, C.z, C.r, C.high + 0.2]); }
  // the midden at his door: broken shells and small stones in a low heap
  { const kinds = Object.keys(SHELLS); P.midden.forEach((q) => { const y = bed(q.x, q.z);
      if (q.shell) { const m = hooks.kit.mesh(kinds[q.k % kinds.length], 0.34); m.position.set(q.x, y + 0.06, q.z); m.rotation.set(1.1 + hsh(q.k, 2), q.yaw, 0.3); m.castShadow = true; root.add(m); }
      else solid(new THREE.DodecahedronGeometry(q.s, 0), '#d8d0b8', q.x, y + q.s * 0.4, q.z, q.yaw, 1, 0.6, 1); }); }
  // the hint of where the head is: a low spine of pale flat stones along the line, under the dishes, widening past the first dish to a head (a pointed
  // flag, a dark eye, a crest of short red rays, as on the oarfish itself) and thinning past the last to a forked tail. Wordless, and flat but for the crest
  const flag = (x, z, yaw, sx, sz, colour, lift = 0.02) => solid(new THREE.CylinderGeometry(0.5, 0.55, 0.06, 6), colour, x, bed(x, z) + lift, z, yaw, sx, 1, sz);
  for (const q of P.spine) flag(q.x, q.z, q.yaw, q.s * 1.3, q.s, '#eee7d2');
  { const h = P.head, fx = Math.sin(h.yaw), fz = Math.cos(h.yaw), y = bed(h.x, h.z);
    const pts = [[0, 0.55], [-h.wide, -0.15], [-h.wide * 0.7, -0.55], [h.wide * 0.7, -0.55], [h.wide, -0.15]], shape = new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b)));
    const g = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: false }); g.rotateX(-Math.PI / 2); // flat on the bed, its point toward +z (the head's way)
    const m = solid(g, '#f3eddb', h.x, y + 0.0, h.z, h.yaw); m.receiveShadow = true;
    for (const sd of [-1, 1]) { const ex = h.x + fx * 0.12 + Math.cos(h.yaw) * sd * h.wide * 0.45, ez = h.z + fz * 0.12 - Math.sin(h.yaw) * sd * h.wide * 0.45; solid(new THREE.DodecahedronGeometry(0.075, 0), '#2e2a36', ex, y + 0.1, ez, 0, 1, 0.55, 1); }
    h.crest.forEach((c, k) => { const ray = solid(new THREE.CylinderGeometry(0.018, 0.045, c.tall, 4), k % 2 ? '#e2566b' : '#f0708a', c.x, bed(c.x, c.z) + c.tall / 2 + 0.03, c.z, h.yaw); ray.rotation.set(-c.lean, h.yaw, 0, 'YXZ'); }); }
  { const t = P.tail, y = bed(t.x, t.z); t.pebbles.forEach((q, k) => flag(q.x, q.z, t.yaw, 0.22 - k * 0.06, 0.16 - k * 0.04, '#eee7d2'));
    for (const sd of [-1, 1]) { const w = solid(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 3), '#eee7d2', t.x, y + 0.02, t.z, t.yaw + sd * 0.5, 0.32, 1, 0.14); w.position.x += Math.sin(t.yaw + Math.PI + sd * 0.5) * 0.12; w.position.z += Math.cos(t.yaw + Math.PI + sd * 0.5) * 0.12; } }
  // the dishes: a low pale rim and a darker hollow, smaller toward the tail; `lit` is how much each is lit (the body reaches it)
  const dishes = P.dishes.map((d) => { const y = bed(d.x, d.z), g = new THREE.Group(); g.position.set(d.x, y, d.z); root.add(g);
    const rimMat = own(new THREE.MeshLambertMaterial({ color: '#efe6cf', flatShading: true, emissive: '#fff2d6', emissiveIntensity: 0 })), hollow = own(new THREE.MeshLambertMaterial({ color: '#7d7467', flatShading: true }));
    const rim = new THREE.Mesh(own(new THREE.CylinderGeometry(d.r, d.r * 1.12, 0.12, 9)), rimMat); rim.position.y = 0.04; rim.receiveShadow = true; rim.castShadow = true; g.add(rim);
    const in_ = new THREE.Mesh(own(new THREE.CylinderGeometry(d.r * 0.74, d.r * 0.74, 0.02, 9)), hollow); in_.position.y = 0.1; g.add(in_);
    const hi = new THREE.Sprite(glowMat('#fff1c8')); hi.position.y = 0.35; hi.scale.setScalar(d.r * 3.2); g.add(hi);
    return { ...d, y, g, rimMat, hollow, hi, top: y + 0.11 }; });
  // the hoard stone: a flat round stone with his pile of discs, and the fee laid on it as rings (createBoard, as the crabs' price)
  const H = P.hoard, hoardY = bed(H.x, H.z);
  solid(new THREE.CylinderGeometry(H.r, H.r * 1.1, 0.22, 10), '#6f6a62', H.x, hoardY + 0.06, H.z, 0.2); // dark slate, so his discs and the rings of his fee show on it
  const hoardTop = hoardY + 0.17;
  const pile = discMesh(G.hoard.pile + 64, hooks.discMat); root.add(pile); own({ dispose: () => pile.geometry.dispose() });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S3 = new THREE.Vector3();
  function drawPile() { const n = Math.min(pile.instanceMatrix.count, G.hoard.pile + state.hoard); // a low heap at the back of the stone, the newest on top
    for (let i = 0; i < n; i++) { const a = i * 2.39996, d = 0.06 * Math.sqrt(i % 24 + 0.5), layer = Math.floor(i / 24), b = P.facing + Math.PI;
      const x = H.x + Math.sin(b) * H.r * 0.42 + Math.sin(a) * d, z = H.z + Math.cos(b) * H.r * 0.42 + Math.cos(a) * d;
      Q.setFromEuler(E.set((hsh(i, 2) - 0.5) * 0.5, a, (hsh(i, 3) - 0.5) * 0.5)); pile.setMatrixAt(i, M4.compose(V.set(x, hoardTop + 0.012 + layer * 0.03 + hsh(i, 4) * 0.02, z), Q, S3.setScalar(0.07)));
      paint(pile, i, i < G.hoard.pile ? KINDS_PILE[Math.floor(hsh(i, 5) * KINDS_PILE.length)] : (state.paidKinds[i - G.hoard.pile] || 'copper'), i * 0.1, hsh(i, 6), 0.05); }
    pile.count = n; pile.instanceMatrix.needsUpdate = true; dirty(pile); }
  state.paidKinds = [];
  drawPile();
  const pileAt = { x: H.x + Math.sin(P.facing + Math.PI) * H.r * 0.42, z: H.z + Math.cos(P.facing + Math.PI) * H.r * 0.42, r: 0.36 };
  const board = createBoard(root, { x: H.x, y: hoardTop, z: H.z }, H.r * 0.95, hooks.discMat, pileAt); // the rings round his pile, clear of it
  // the ring of collected discs, laid flat round the dishes, catching the light
  { const n = P.discs.length, m = discMesh(n, hooks.discMat); root.add(m); own({ dispose: () => m.geometry.dispose() });
    P.discs.forEach((d, i) => { Q.setFromEuler(E.set(0.08 * Math.sin(i), d.yaw, 0.08 * Math.cos(i * 1.3))); m.setMatrixAt(i, M4.compose(V.set(d.x, bed(d.x, d.z) + 0.03, d.z), Q, S3.setScalar(0.11)));
      paint(m, i, d.kind < 0.08 ? 'gold' : d.kind < 0.3 ? 'pearl' : d.kind < 0.36 ? 'coral' : 'copper', i * 0.4, d.kind, 0.08); });
    m.count = n; m.instanceMatrix.needsUpdate = true; dirty(m); }
  // the outer ring: pale stones and shells by turns, each a thing he can lift; one place open
  const shellKinds = Object.keys(SHELLS);
  const ring = P.ring.map((q) => { let mesh;
    if (q.kind === 'stone') { mesh = new THREE.Mesh(own(flat(new THREE.DodecahedronGeometry(1, 0), q.tone < 0.5 ? '#ece3cc' : '#e0d6bc')), stoneMat); mesh.scale.set(q.size, q.tall, q.size * 0.85); }
    else { mesh = hooks.kit.mesh(shellKinds[q.i % shellKinds.length], 0.7); }
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.rotation.y = q.yaw; root.add(mesh);
    const it = { ...q, mesh, slot: q.i, home: { x: q.x, z: q.z }, at: { x: q.x, z: q.z } }; return it; });
  const ringOpen = { i: P.open, dir: 1, x: P.ring[P.open].x, z: P.ring[P.open].z }; ring[P.open].mesh.visible = false; ring[P.open].gone = true;
  const placeRing = (it) => { const y = bed(it.at.x, it.at.z); it.mesh.position.set(it.at.x, y + (it.kind === 'stone' ? it.tall * 0.55 : 0.12), it.at.z); };
  ring.forEach(placeRing);

  // ---------------------------------------------------------------- the plants: his own clumps and the band's growth round him (layPlants), one instanced
  // piece a kind, in the band's own materials (world.grow: they sway and answer the fish as the band's own of that kind do). Their places are kept in the
  // world's own metres for the copy of the band the fish is in (seatPlants, again when the fish crosses into another copy), so they answer its body
  const plantMeshes = [];
  { const byKind = new Map(); for (const q of P.plants || []) { if (!byKind.has(q.kind)) byKind.set(q.kind, []); byKind.get(q.kind).push(q); }
    const C = new THREE.Color();
    for (const [kind, list] of byKind) { const K = PLANTS[kind], geo = world.plantGeo?.(K.geo); if (!geo || !world.grow) continue;
      const m = own(new THREE.InstancedMesh(geo, own(world.grow(K.mat)), list.length)); m.name = `garden-${kind}`; m.userData.list = list; m.userData.K = K;
      list.forEach((q, i) => m.setColorAt(i, C.set(q.tone))); m.instanceColor.needsUpdate = true; m.castShadow = false; m.receiveShadow = !K.mat.glow; root.add(m); plantMeshes.push(m); } }
  const plantAt = { x: NaN, z: NaN };
  function seatPlants() { if (plantAt.x === off.x && plantAt.z === off.z) return; plantAt.x = off.x; plantAt.z = off.z;
    for (const m of plantMeshes) { const K = m.userData.K; m.position.set(-off.x, 0, -off.z);
      m.userData.list.forEach((q, i) => { Q.setFromEuler(E.set(0, q.yaw, 0)); m.setMatrixAt(i, M4.compose(V.set(q.x + off.x, bed(q.x, q.z) - K.sink * q.s, q.z + off.z), Q, S3.setScalar(q.s))); });
      m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); } }
  // ---------------------------------------------------------------- the octopus
  const a = hooks.make('octopus'), R = a.rig; root.add(a.object); R.ownProps = true;
  const sz = R.pose.size;
  const O = { x: DN.x, z: DN.z, yaw: P.facing, mood: 'den', k: 0, skin: '', job: null, tidy: null, blanch: 0, tidyWait: 6, carried: null };
  const watch = new THREE.Vector3();
  // the shells in his dishes and his arms: { type, mesh, dish (where it lies, or -1 held, -2 aside), x, z, y, fly }
  const items = [];
  const hi = new THREE.Sprite(glowMat('#fff1c8')); root.add(hi); // over the dish, the den or the hoard that is in reach (the one the key would act on)
  const selGlow = new THREE.Sprite(glowMat('#ffffff')); root.add(selGlow); // over the shell he has been asked to take up
  const eyeGlints = [0, 1].map(() => { const g = new THREE.Sprite(glowMat('#fff2b0')); g.material.fog = false; g.renderOrder = 2; g.scale.setScalar(0.22); g.visible = false; root.add(g); return g; }); // his eyes in the dark of his cave

  // ---------------------------------------------------------------- helpers
  const slots = () => Math.min(P.dishes.length, Math.floor(hooks.segs() / hooks.slotEvery)); // the dishes the body reaches
  const segOf = (i) => (i + 1) * hooks.slotEvery;
  const shellSize = G.shell;
  const turnTo = (a0, b, k) => a0 + clamp(Math.atan2(Math.sin(b - a0), Math.cos(b - a0)), -k, k);
  const sig = () => `${hooks.segs()}|${hooks.shells().map((s) => `${s.type}@${s.seg}`).sort().join(',')}`;
  const dishOf = (i) => dishes[i];
  const itemIn = (i) => items.find((it) => it.dish === i);
  // move toward (x, z), at `speed`, as `mood`; true when within `close`
  function walk(dt, x, z, speed, close = 0.06, mood = 'crawl') {
    const dx = x - O.x, dz = z - O.z, d = Math.hypot(dx, dz); if (d <= close) return true;
    O.yaw = turnTo(O.yaw, Math.atan2(dx, dz), 3.2 * dt); const facing = Math.cos(Math.atan2(dx, dz) - O.yaw), v = Math.min(d - close + 0.01, speed * dt * clamp(facing, 0.25, 1));
    O.x += (dx / d) * v; O.z += (dz / d) * v; O.mood = mood; return false;
  }
  // where to stand to set a thing down at (x, z): what he holds sits ahead of his crown (under the web), so a little short of it
  const AHEAD = () => (0.3 + (R.thing.r / sz) * 0.9) * sz;
  const DOWN = { x: 0, z: 0 };

  // ---------------------------------------------------------------- the service
  function startService() {
    const list = hooks.shells(); state.visits++;
    state.orig = list.map((s) => ({ ...s })); state.sig = sig(); state.cur = Array.from({ length: P.dishes.length }, () => null);
    for (const s of list) { const i = s.seg / hooks.slotEvery - 1; if (i >= 0 && i < P.dishes.length) state.cur[i] = s.type; }
    state.mode = 'laying'; state.sel = null; state.jobs = []; state.layT = 0; state.hidden = new Set();
    // the shells fly down off the body, from the head back, one after another, each to the dish of its place
    [...list].sort((p, q) => p.seg - q.seg).forEach((s, k) => { const i = s.seg / hooks.slotEvery - 1; if (i < 0 || i >= P.dishes.length) return;
      const mesh = hooks.kit.mesh(s.type, shellSize); mesh.castShadow = true; root.add(mesh); mesh.visible = false;
      items.push({ type: s.type, mesh, dish: i, x: dishes[i].x, z: dishes[i].z, y: dishes[i].top, fly: { from: null, seg: s.seg, t: -k * G.gap, dir: 'down' } }); });
    if (O.tidy) dropTidy();
    note('open', { shells: list.length }); hooks.moment('shed'); hooks.say('garden-work', WORDS.work);
  }
  // he puts them back, always in the order laid out in his dishes (the owner, 29 Nov: 'no need to get back to the octopus to wear the new order of
  // the shells: the shells are coming back to you as you swim away in the order you've arranged'). `how`: 'done' (asked at his den), 'leave' (the
  // fish swam out of his garden, or the game left play), 'body' (a bite or growth changed the body under them). His fee is taken only if the order
  // changed, at this moment; a fish that somehow has fewer discs than his fee now (it had them to begin) keeps the new order and he takes what it has.
  // A shell picked but not placed is still in its own dish (the plan moves only on a place). A bite or growth: what the fish owns NOW is laid in the
  // arranged order (a shell the bite took is gone, a shell it took up meanwhile is kept), and what has no place there (its dish past the body's end, or
  // new) goes to its own place if that is free, else to the free place nearest the head
  function arranged() {
    const owned = hooks.shells().map((s) => ({ ...s })), n = Math.floor(hooks.segs() / hooks.slotEvery), out = [], used = new Set();
    state.cur.forEach((type, i) => { if (!type || i >= n) return; const k = owned.findIndex((s) => s.type === type); if (k < 0) return; owned.splice(k, 1); out.push({ type, seg: segOf(i) }); used.add(i); });
    for (const s of owned) { let i = s.seg / hooks.slotEvery - 1; if (!(i >= 0 && i < n) || used.has(i) || i !== Math.round(i)) { i = -1; for (let j = 0; j < n; j++) if (!used.has(j)) { i = j; break; } } if (i < 0) continue; used.add(i); out.push({ type: s.type, seg: segOf(i) }); }
    return out.sort((p, q) => p.seg - q.seg); }
  function closeService(how) {
    const changed = orderChanged();
    if (changed) { const fee = Math.min(G.fee, hooks.purse()); // (the order is kept even if he cannot be paid in full: the player's work is never lost)
      if (fee > 0 && hooks.pay(fee, (i) => root.localToWorld(boardSpot(i)))) { state.paid += fee; for (const k of (hooks.kinds() || []).slice(-fee)) state.paidKinds.push(k); state.feeT = 0.9; O.skin = 'clouds'; O.skinT = 2.2; note('paid', { fee, short: fee < G.fee }); hooks.moment('cache'); }
      else note('unpaid', { purse: hooks.purse() }); }
    const newList = changed ? arranged() : hooks.shells().map((s) => ({ ...s }));
    if (changed) { hooks.arrange(newList); state.sig = sig(); }
    // every shell flies back up to the place it now has on the body; the body's own are hidden until each lands
    const segs = new Set(newList.map((s) => s.seg)); state.hidden = segs; hooks.hide(segs);
    const left = [...newList];
    for (const it of items) { it.toss = null; const k = left.findIndex((s) => s.type === it.type); const s = k >= 0 ? left.splice(k, 1)[0] : null; it.fly = { seg: s ? s.seg : null, t: 0, dir: 'up', from: { x: it.mesh.position.x, y: it.mesh.position.y, z: it.mesh.position.z } }; }
    items.sort((p, q) => (p.fly.seg ?? 99) - (q.fly.seg ?? 99)).forEach((it, k) => { it.fly.t = -k * G.gap; });
    state.mode = 'closing'; state.sel = null; state.jobs = []; O.job = null; R.drop(); state.result = { how, changed }; note(how, { changed });
    if (how !== 'done' && changed && hooks.playing()) hooks.say('garden-kept', WORDS.kept);
  }
  const orderChanged = () => { const was = Array.from({ length: P.dishes.length }, () => null); for (const s of state.orig) { const i = s.seg / hooks.slotEvery - 1; if (i >= 0 && i < was.length) was[i] = s.type; } return was.some((t, i) => t !== state.cur[i]); };
  function refuse(why) { board.refuse(); state.blinked = board.state.blink > 0; state.refused++; state.wait = G.refuse; O.skin = 'pale'; O.skinT = 1.6; O.turnAway = 1.6; hooks.moment('burst'); hooks.say('garden-poor', WORDS.poor); note('refused', { why, purse: hooks.purse() }); }
  const boardSpot = (i) => { const sl = board.slotAt(i); return new THREE.Vector3(sl[0], hoardTop + 0.02, sl[1]); };
  // a stop over a dish while his dishes hold the shells: take one up, or say where it goes
  function onDish(i) {
    if (i >= slots()) { note('beyond', { i }); return; } // past the body's end: nothing can go there
    if (state.sel === null) { if (!state.cur[i]) { note('empty', { i }); return; } state.sel = i; note('take', { i, type: state.cur[i] }); hooks.gulp(1, 4, 0.3); return; }
    const from = state.sel; state.sel = null;
    if (from === i) { note('leave', { i }); return; }
    const a0 = state.cur[from], b0 = state.cur[i]; state.cur[i] = a0; state.cur[from] = b0; // the plan changes at once; his arms catch up
    state.jobs.push({ from, to: i, swap: !!b0 }); note('move', { from, to: i, swap: !!b0 }); hooks.gulp(2, 4, 0.35);
  }

  // ---------------------------------------------------------------- the offer: the head within reach of one of his things, and the interact key
  // (interact.js; George could not place a shell by stopping over the dishes, 1.5 m apart). The nearest thing in reach is the one named; if it has
  // nothing to be done with it now (an empty dish with no shell picked, a dish past the body's end, his den while the shells are on their way), nothing
  // is offered, rather than the next thing along
  const things = () => { const out = [{ kind: 'den', x: DN.x, z: DN.z, r: G.den.size }, { kind: 'hoard', x: H.x, z: H.z, r: G.hoard.size }];
    if (state.mode === 'open' || state.mode === 'laying') for (const d of dishes) out.push({ kind: 'dish', i: d.i, x: d.x, z: d.z, r: d.r });
    return out; };
  function verbOf(q) {
    if (q.kind === 'den') return state.mode === 'idle' ? (hooks.shells().length ? ['ask him to lay out your shells', 'Ask'] : null) : state.mode === 'open' && !state.closing ? ['take your shells back', 'Take back'] : null;
    if (q.kind === 'hoard') return hooks.purse() > 0 ? ['restyle my coat', 'Restyle'] : null;
    if (state.mode !== 'open' || q.i >= slots()) return null; // past the body's end: nothing can go there
    if (state.sel === null) return state.cur[q.i] ? ['pick this shell', 'Pick'] : null;
    if (state.sel === q.i) return ['put it back', 'Put back'];
    return state.cur[q.i] ? ['swap them', 'Swap'] : ['place it here', 'Place'];
  }
  function offerStep(dt) {
    let best = null; state.notice = null;
    if (state.hide.on) { // hiding: nothing is offered; the chip says so, over the thing in reach (a line, not an action: the key does nothing)
      if (hooks.playing()) for (const q of things()) { const d = reachOf(head.x, head.y, head.z, q.x, bed(q.x, q.z), q.z, q.r); if (d < INTERACT.reach && (!best || d < best.d)) best = { ...q, d }; }
      state.offer = null; if (best) state.notice = { verb: WORDS.hiding, x: best.x + off.x, y: bed(best.x, best.z) + 0.9, z: best.z + off.z, d: best.d };
      hi.material.opacity = damp(hi.material.opacity, 0, 8, dt); return; }
    if (hooks.playing() && state.wait <= 0) for (const q of things()) { const d = reachOf(head.x, head.y, head.z, q.x, bed(q.x, q.z), q.z, q.r); if (d < INTERACT.reach && (!best || d < best.d)) best = { ...q, d }; }
    const v = best && verbOf(best);
    state.offer = v ? { kind: best.kind === 'dish' ? 'dish' : best.kind, i: best.i, verb: v[0], word: v[1], x: best.x + off.x, y: bed(best.x, best.z) + 0.9, z: best.z + off.z, d: best.d, act: () => act(best) } : null;
    if (state.offer) { hi.position.set(best.x, bed(best.x, best.z) + 0.45, best.z); hi.scale.setScalar(best.kind === 'dish' ? 1.1 : 1.8); }
    hi.material.opacity = damp(hi.material.opacity, state.offer ? INTERACT.glow : 0, 8, dt);
  }
  function act(L) { // one press, one action
    if (!state.offer) return false; state.offer = null;
    if (L.kind === 'den') {
      if (state.mode === 'idle') { const n = hooks.shells().length; if (!n) { note('nothing'); O.lookT = 2; return true; } if (hooks.purse() < G.fee) { refuse('ask'); return true; } startService(); }
      else if (state.mode === 'open') { state.closing = true; note('asked-done'); } // done, once his arms have caught up
    } else if (L.kind === 'hoard') { restyle(); }
    else if (L.kind === 'dish' && state.mode === 'open') onDish(L.i);
    return true;
  }
  function restyle() {
    const known = !!hooks.knows?.('dazzle'), S = known ? G.coat.styles : G.coat.styles.filter((x) => x !== 'dazzle'), cur = S.indexOf(hooks.style()); state.styleI = (cur + 1) % S.length;
    if (known && !state.dazzled && hooks.style() !== 'dazzle') state.styleI = S.indexOf('dazzle'); // the slab seen: the next restyle is that one
    if (!hooks.purse()) { note('coat-none'); O.lookT = 1.5; return; }
    hooks.restyle(S[state.styleI]); state.restyles++; if (S[state.styleI] === 'dazzle') state.dazzled = true; O.skin = 'clouds'; O.skinT = 1.8; hooks.gulp(3, 5, 0.4); hooks.say('garden-coat', WORDS.coat); note('coat', { style: S[state.styleI] });
  }

  // ---------------------------------------------------------------- his work: one job at a time, a move (and its swap)
  function workStep(dt) {
    if (!O.job && state.jobs.length) { const j = state.jobs.shift(); O.job = { ...j, phase: 'go', t: 0, item: itemIn(j.from) }; if (!O.job.item) O.job = null; }
    const J = O.job; if (!J) { // waiting: back by his den, facing the fish
      if (walk(dt, P.work.x, P.work.z, pace(P.work.x, P.work.z), 0.08)) { O.mood = 'den'; O.yaw = turnTo(O.yaw, Math.atan2(head.x - O.x, head.z - O.z), 1.5 * dt); } // (waiting where the line is near)
      if (state.closing && state.mode === 'open') { state.closing = false; closeService('done'); }
      return; }
    J.t += dt; const it = J.item, target = () => dishOf(J.back ? J.from : J.to);
    if (J.phase === 'go') { const d = dishOf(J.at ?? J.from), tx = J.aside ? J.aside.x : d.x, tz = J.aside ? J.aside.z : d.z, b = Math.atan2(tx - O.x, tz - O.z), stand = 2.1 * sz, gx = tx - Math.sin(b) * stand, gz = tz - Math.cos(b) * stand;
      J.v ??= pace(gx, gz); // (the speed is set as he sets off, so a long walk takes no longer than `leg`)
      if (walk(dt, gx, gz, J.v, 0.05)) { J.phase = 'reach'; J.t = 0; J.v = null; R.lay(it.mesh.position.x, it.mesh.position.z, 'shell'); it.dish = -1; O.reachYaw = b - OCTO_ARM0; } }
    else if (J.phase === 'reach') { O.mood = 'reach'; O.k = clamp(J.t / G.reachT, 0, 1); O.yaw = turnTo(O.yaw, O.reachYaw, 3 * dt);
      if (J.t >= G.reachT) { const d = target(); J.phase = Math.hypot(d.x - O.x, d.z - O.z) > G.toss ? 'toss' : 'carry'; J.t = 0; } }
    else if (J.phase === 'toss') { // a long way: he turns to the dish and throws the shell into it from under his web (and a shell lying there is knocked out)
      const d = target(), b = Math.atan2(d.x - O.x, d.z - O.z); O.yaw = turnTo(O.yaw, b, 4 * dt); O.mood = 'throw'; O.k = clamp(0.25 + (0.75 * J.t) / G.tossT, 0, 1);
      if (!J.flung && O.k >= 0.5) { J.flung = true; const th = R.thing.pos, far = Math.hypot(d.x - th.x, d.z - th.z), other = !J.back && J.swap ? items.find((o) => o !== it && o.dish === d.i) : null;
        J.knock = other; if (other) J.aside = { x: d.x + (P.work.x - d.x) * 0.3, z: d.z + (P.work.z - d.z) * 0.3 };
        it.dish = -3; it.toss = { from: { x: th.x, y: th.y, z: th.z }, to: d.i, t: 0, T: G.fly0 + G.flyM * far, h: 0.45 + 0.12 * far, knock: other, aside: J.aside }; R.drop(); }
      if (J.flung && !it.toss && J.t >= G.tossT) { O.k = 1; hooks.gulp(0, 3, 0.25);
        if (J.aside && !J.back) { O.job = { ...J, phase: 'go', t: 0, item: J.knock || null, knock: null, back: true, at: null, flung: false, v: null }; if (!O.job.item) O.job = null; } else O.job = null; } }
    else if (J.phase === 'carry') { const d = target(), b = Math.atan2(d.x - O.x, d.z - O.z), ahead = AHEAD(), gx = d.x - Math.sin(b) * ahead, gz = d.z - Math.cos(b) * ahead;
      J.v ??= pace(gx, gz);
      if (walk(dt, gx, gz, J.v, 0.05, 'carry')) { J.phase = 'down'; J.t = 0; J.v = null;
        // a swap: the shell lying there is nudged out of the dish, toward where he waits, to be taken back next
        if (!J.back && J.swap) { const other = itemIn(J.to); if (other) { const ax = d.x + (P.work.x - d.x) * 0.3, az = d.z + (P.work.z - d.z) * 0.3; other.dish = -2; other.hop = { from: { x: other.mesh.position.x, z: other.mesh.position.z }, to: { x: ax, z: az }, t: 0 }; J.other = other; J.aside = { x: ax, z: az }; } } }
      else O.mood = 'carry'; }
    else if (J.phase === 'down') { O.mood = 'den'; if (J.t >= G.downT) { const d = target(); it.dish = d.i; it.settle = { from: { x: it.mesh.position.x, z: it.mesh.position.z, y: it.mesh.position.y }, t: 0 }; R.drop(); hooks.gulp(0, 3, 0.25);
        if (J.other && !J.back) { O.job = { ...J, phase: 'go', t: 0, item: J.other, back: true, at: null, other: null, v: null }; } else { O.job = null; } } }
  }
  // how fast he goes to (x, z): quick enough that the walk takes `leg` seconds, never slower than his walk nor faster than `hurry`
  const pace = (x, z) => clamp(Math.hypot(x - O.x, z - O.z) / G.leg, G.walk, G.hurry);
  const OCTO_ARM0 = Math.PI / 8; // the arm he reaches with (his first, a little to his left: octopus.js holds with it)

  // ---------------------------------------------------------------- he hides (octo3): a hunter chasing the fish near his garden sends him into his cave
  const CAVE = P.cave;
  function place(it, i) { it.toss = null; it.hop = null; it.dish = i; it.settle = { from: { x: it.mesh.position.x, z: it.mesh.position.z, y: it.mesh.position.y }, t: 0 }; }
  // a job under way is finished as he goes, so nothing is lost: the shell he has goes into the dish the plan has for it, and a shell he had knocked out
  // of that dish (a swap) into the one the first came from (the plan, `state.cur`, already says so)
  function finishJob(J) { const it = J.item; if (!it) return; const to = J.back ? J.from : J.to; place(it, to);
    if (!J.back && J.swap) { const other = J.other || J.knock || items.find((o) => o !== it && o.dish === J.to) || items.find((o) => o !== it && o.dish === -2); if (other) place(other, J.from); }
    R.drop(); note('finished', { to }); }
  function hideStep(dt) {
    const H = state.hide, threat = H.forced > 0 || !!(hooks.threat && hooks.threat(P.x + off.x, P.z + off.z, G.hide.near, (n) => { H.by = n; }));
    if (H.forced > 0) H.forced -= dt;
    if (threat) { H.calm = 0; if (!H.on) { H.on = true; H.out = false; H.times++; H.since = state.t; if (O.job) { finishJob(O.job); O.job = null; } if (O.tidy) dropTidy(); R.drop(); O.blanch = 0; note('hide');
      if (hooks.playing()) hooks.say('garden-hide', WORDS.hide); } }
    else if (H.on) { H.calm += dt; if (H.calm >= G.hide.out) { H.on = false; H.out = true; note('out', { hid: +(state.t - H.since).toFixed(2) }); } }
    if (H.on) { const dx = CAVE.in.x - O.x, dz = CAVE.in.z - O.z, d = Math.hypot(dx, dz), v = Math.min(d, G.hide.quick * dt); if (d > 1e-4) { O.x += (dx / d) * v; O.z += (dz / d) * v; } // in, quickly, mantle first and his arms last, backing in: his face, and his eyes, stay to the mouth
      O.mood = 'hide'; O.yaw = turnTo(O.yaw, P.facing, 6 * dt); return true; }
    if (H.out) { if (walk(dt, DN.x, DN.z, G.walk, 0.08)) H.out = false; else return true; } // out again, back to his den
    return false; }

  // ---------------------------------------------------------------- his own life when no one asks: tidying his ring, watching, resting
  function lifeStep(dt) {
    const fishNear = Math.hypot(head.x - DN.x, head.z - DN.z) < G.watch;
    if (O.tidy) { const td = O.tidy, it = td.item; td.t += dt;
      if (td.phase === 'go') { const b = Math.atan2(it.at.x - O.x, it.at.z - O.z), st = 2.1 * sz; if (walk(dt, it.at.x - Math.sin(b) * st, it.at.z - Math.cos(b) * st, G.idle, 0.05)) { td.phase = 'reach'; td.t = 0; R.lay(it.at.x, it.at.z, it.kind); O.reachYaw = b - OCTO_ARM0; } }
      else if (td.phase === 'reach') { O.mood = 'reach'; O.k = clamp(td.t / (G.reachT * 1.3), 0, 1); O.yaw = turnTo(O.yaw, O.reachYaw, 2 * dt); if (td.t >= G.reachT * 1.3) { td.phase = 'carry'; td.t = 0; it.held = true; } }
      else if (td.phase === 'carry') { const to = td.to, b = Math.atan2(to.x - O.x, to.z - O.z), ah = AHEAD(); if (walk(dt, to.x - Math.sin(b) * ah, to.z - Math.cos(b) * ah, G.idle, 0.05, 'carry')) { td.phase = 'down'; td.t = 0; } else O.mood = 'carry'; }
      else if (td.phase === 'down') { O.mood = 'den'; if (td.t >= G.downT * 1.4) { placeTidy(); } }
      else if (td.phase === 'home') { if (walk(dt, DN.x, DN.z, G.idle, 0.08)) { O.tidy = null; O.tidyWait = 10 + 8 * hsh(state.t, 1); } } }
    else { O.mood = 'den'; if (walk(dt, DN.x, DN.z, G.idle, 0.08)) O.mood = 'den';
      const want = fishNear ? Math.atan2(head.x - O.x, head.z - O.z) : P.facing; O.yaw = turnTo(O.yaw, want, (fishNear ? 1.2 : 0.4) * dt);
      O.tidyWait -= dt; if (O.tidyWait <= 0 && !fishNear) { // the stone or shell next to the open place, round the ring one way, is moved into it: he is never done tidying
        // the ring is an arc: the stone or shell in the next place along from the open one, the way he is going, and he turns back at an end or at a standing stone
        let item = null; for (let k = 0; k < 2 && !item; k++) { const j = ringOpen.i + ringOpen.dir, q = ring.find((it) => it.slot === j && !it.gone); if (q && !q.high) item = q; else ringOpen.dir = -ringOpen.dir; }
        if (item) O.tidy = { item, phase: 'go', t: 0, to: { x: ringOpen.x, z: ringOpen.z }, from: { x: item.at.x, z: item.at.z }, slot: item.slot }; } }
  }
  function placeTidy() { const td = O.tidy, it = td.item; it.held = false; R.drop(); it.at = { x: td.to.x, z: td.to.z };
    it.settle = { from: { x: it.mesh.position.x, z: it.mesh.position.z, y: it.mesh.position.y }, t: 0 }; it.slot = ringOpen.i; ringOpen.i = td.slot; ringOpen.x = td.from.x; ringOpen.z = td.from.z; // the open place is where it came from
    td.phase = 'home'; td.t = 0; state.tidied = (state.tidied || 0) + 1; }
  function dropTidy() { const td = O.tidy; if (!td) return; if (td.phase === 'carry' || td.phase === 'down' || td.item.held) { placeTidy(); } O.tidy = null; R.drop(); }

  // ---------------------------------------------------------------- the shells moving: flying between the body and the dishes, in his arms, settling
  const _p = new THREE.Vector3();
  function itemsStep(dt) {
    for (let k = items.length - 1; k >= 0; k--) { const it = items[k], m = it.mesh;
      if (it.fly) { const f = it.fly; f.t += dt / G.fly;
        if (f.dir === 'down') { if (f.t < 0) { m.visible = false; continue; } if (!f.from) { hooks.shellAt(f.seg, _p); _p.x -= off.x; _p.z -= off.z; f.from = { x: _p.x, y: _p.y, z: _p.z }; state.hidden.add(f.seg); hooks.hide(state.hidden); }
          const e = ease(clamp(f.t, 0, 1)), d = dishes[it.dish]; m.visible = true; m.position.set(lerp(f.from.x, d.x, e), lerp(f.from.y, d.top + 0.05, e) + Math.sin(Math.PI * e) * 0.9, lerp(f.from.z, d.z, e)); m.rotation.set(e * 2.4, e * 3.1, 0);
          m.scale.setScalar(hooks.kit.size(it.type) * lerp(0.27, shellSize, e)); if (f.t >= 1) { it.fly = null; m.rotation.set(0, d.bearing, 0); } }
        else { if (f.t < 0) continue; if (f.seg == null) { m.visible = f.t < 1; m.scale.multiplyScalar(0.92); if (f.t >= 1) { root.remove(m); items.splice(k, 1); } continue; }
          hooks.shellAt(f.seg, _p); _p.x -= off.x; _p.z -= off.z; const e = ease(clamp(f.t, 0, 1));
          m.position.set(lerp(f.from.x, _p.x, e), lerp(f.from.y, _p.y, e) + Math.sin(Math.PI * e) * 0.9, lerp(f.from.z, _p.z, e)); m.rotation.set(-e * 2.4, e * 3.1, 0); m.scale.setScalar(hooks.kit.size(it.type) * lerp(shellSize, 0.27, e));
          if (f.t >= 1) { state.hidden.delete(f.seg); hooks.hide(state.hidden); root.remove(m); items.splice(k, 1); } }
        continue; }
      if (it.toss) { const f = it.toss, d = dishes[f.to]; f.t += dt / f.T; const e = clamp(f.t, 0, 1); // thrown: an arc from under his web into the dish, spinning
        m.position.set(lerp(f.from.x, d.x, e), lerp(f.from.y, d.top + 0.05, e) + Math.sin(Math.PI * e) * f.h, lerp(f.from.z, d.z, e)); m.rotation.set(e * 6.3, e * 2.2, 0);
        if (f.t >= 1) { it.toss = null; it.dish = f.to; m.rotation.set(0, d.bearing, 0); m.position.set(d.x, d.top + 0.05, d.z);
          if (f.knock) { const o = f.knock; o.dish = -2; o.hop = { from: { x: o.mesh.position.x, z: o.mesh.position.z }, to: { x: f.aside.x, z: f.aside.z }, t: 0 }; } }
        continue; }
      if (it.dish === -1) { const th = R.thing; m.position.set(th.pos.x, th.pos.y + 0.02, th.pos.z); m.rotation.set(1.25, O.yaw + 0.6, 0, 'YXZ'); continue; } // lying on its side under the web, not standing up through him // in his arms, under the web
      if (it.hop) { const h = it.hop; h.t += dt / 0.45; const e = ease(clamp(h.t, 0, 1)); m.position.set(lerp(h.from.x, h.to.x, e), bed(lerp(h.from.x, h.to.x, e), lerp(h.from.z, h.to.z, e)) + 0.1 + Math.sin(Math.PI * e) * 0.25, lerp(h.from.z, h.to.z, e)); if (h.t >= 1) it.hop = null; continue; }
      if (it.settle) { const s = it.settle; s.t += dt / 0.35; const d = dishes[it.dish], e = ease(clamp(s.t, 0, 1)); m.position.set(lerp(s.from.x, d.x, e), lerp(s.from.y, d.top + 0.05, e), lerp(s.from.z, d.z, e)); if (s.t >= 1) { it.settle = null; m.rotation.set(0, dishes[it.dish].bearing, 0, 'XYZ'); } continue; }
      if (it.dish >= 0) { const d = dishes[it.dish], lift = state.sel === it.dish ? 0.18 + 0.05 * Math.sin(state.t * 4) : 0; m.position.set(d.x, d.top + 0.05 + lift, d.z); }
    }
    if (state.mode === 'laying' && items.every((it) => !it.fly)) { state.mode = 'open'; note('laid'); }
    if (state.mode === 'closing' && !items.length) { state.mode = 'idle'; state.hidden = new Set(); hooks.hide(state.hidden); note('closed', state.result); }
    // the shell he has been asked to take up is lit in its own colour
    const sel = state.sel !== null ? itemIn(state.sel) : null;
    if (sel) { selGlow.position.copy(sel.mesh.position).y += 0.2; selGlow.material.color.set(SHELLS[sel.type]?.colour || '#ffffff'); selGlow.scale.setScalar(1.3); }
    selGlow.material.opacity = damp(selGlow.material.opacity, sel ? 0.75 : 0, 8, dt);
  }
  // ring items being carried or settling (his tidying)
  function ringStep(dt) {
    for (const it of ring) { if (it.gone) continue;
      if (it.held) { const th = R.thing; it.mesh.position.set(th.pos.x, th.pos.y + (it.kind === 'stone' ? it.tall * 0.3 : 0.05), th.pos.z); continue; }
      if (it.settle) { const s = it.settle; s.t += dt / 0.35; const e = ease(clamp(s.t, 0, 1)), y = bed(it.at.x, it.at.z) + (it.kind === 'stone' ? it.tall * 0.55 : 0.12); it.mesh.position.set(lerp(s.from.x, it.at.x, e), lerp(s.from.y, y, e), lerp(s.from.z, it.at.z, e)); if (s.t >= 1) it.settle = null; } }
  }

  // ---------------------------------------------------------------- one frame
  let sight = null; const eye = new THREE.Vector3();
  function update(dt, camera) {
    state.t += dt; if (state.wait > 0) state.wait -= dt; if (state.feeT > 0) state.feeT -= dt;
    sight = camera && scene.fog ? scene.fog.far : null; if (camera) eye.copy(camera.position);
    off.x = T * Math.round((rig.pos.x - P.x) / T); off.z = T * Math.round((rig.pos.z - P.z) / T); root.position.set(off.x, 0, off.z); seatPlants();
    head.set(rig.snout.x - off.x, rig.snout.y, rig.snout.z - off.z);
    const dist = Math.hypot(head.x - P.x, head.z - P.z);
    state.near = dist < 60;
    root.visible = state.near || !!(sight && Math.hypot(P.x + off.x - eye.x, P.z + off.z - eye.z) < sight + P.extent);
    if (!state.near && state.mode === 'idle') { state.offer = null; return; }
    if (!state.seen && dist < G.watch && hooks.playing()) { state.seen = true; hooks.say('garden', WORDS.seen); note('seen'); }
    // the shells out of his dishes come back to the fish IN THE ORDER ARRANGED when it leaves, or when anything about the body changes under them (a bite, growth)
    if ((state.mode === 'laying' || state.mode === 'open') && (dist > P.R + G.leave || sig() !== state.sig || !hooks.playing())) closeService(sig() !== state.sig ? 'body' : 'leave');
    const hiding = hideStep(dt); offerStep(dt);
    if (hiding) {} else if (state.mode === 'open' || state.mode === 'laying') workStep(dt); else if (state.mode === 'idle') lifeStep(dt); else { O.mood = 'den'; walk(dt, DN.x, DN.z, pace(DN.x, DN.z), 0.08); }
    itemsStep(dt); ringStep(dt);
    // a fast fish close by: he blanches and draws in (he does not leave his garden, and nothing hurts him)
    if (!state.hide.on && rig.speed > G.fast && Math.hypot(head.x - O.x, head.z - O.z) < 3) O.blanch = 0.7;
    if (O.blanch > 0) O.blanch -= dt; if (O.skinT > 0) O.skinT -= dt; else O.skin = ''; if (O.turnAway > 0) { O.turnAway -= dt; O.yaw = turnTo(O.yaw, Math.atan2(O.x - head.x, O.z - head.z), 2.5 * dt); }
    const skin = state.hide.on ? 'dark' : O.blanch > 0 ? 'blanched' : O.skin || (state.mode !== 'idle' ? 'mottled' : ''); // (hiding: dark, as he is in the dark of his cave, so his eyes are what shows)
    const mood = state.hide.on ? 'hide' : O.blanch > 0 && !O.job ? 'den' : O.mood;
    watch.set(head.x, head.y, head.z); const looking = dist < G.watch * 1.6;
    R.thingScale = O.job || O.tidy?.item?.kind === 'shell' ? 1.5 : O.tidy ? 2 : 1;
    R.update(Math.min(dt, 0.05), { x: O.x, z: O.z, yaw: O.yaw, mood, k: O.k, ground: bed, watch: looking ? watch : null, skin });
    { const want = state.hide.on ? G.hide.eyes[clamp(P.band ?? 0, 0, 4)] : 0; for (let i = 0; i < eyeGlints.length; i++) { const g = eyeGlints[i], e = R.eyes[i]; g.material.opacity = damp(g.material.opacity, want, 5, dt); g.visible = g.material.opacity > 0.005;
        if (g.visible) { e.e.getWorldPosition(g.position); g.position.x -= off.x; g.position.z -= off.z; g.position.y += 0.02; } } } // a glint in each eye, in the dark of the mouth
    // the dishes: lit while his dishes are open and the body reaches them; the price on his hoard
    const n = slots(), open = state.mode === 'open' || state.mode === 'laying';
    for (const d of dishes) { const reach = d.i < n; d.rimMat.emissiveIntensity = damp(d.rimMat.emissiveIntensity, open ? (reach ? 0.35 : 0) : reach ? 0.08 : 0, 4, dt); d.rimMat.color.set(reach ? '#efe6cf' : '#a39a88');
      d.hi.material.opacity = damp(d.hi.material.opacity, open && reach && state.sel !== null && d.i !== state.sel ? 0.18 + 0.08 * Math.sin(state.t * 3 + d.i) : 0, 6, dt); }
    { const show = dist < G.watch * 1.4 && state.mode !== 'closing'; board.show(show); if (show) { const have = Math.min(hooks.purse(), G.fee); if (board.state.price !== G.fee || board.state.have !== have) board.set(G.fee, have, hooks.kinds?.()); } board.update(dt, state.t); }
    if (state.hoardShown !== state.paidKinds.length && !(state.feeT > 0)) { state.hoard = state.paidKinds.length; state.hoardShown = state.paidKinds.length; drawPile(); }
  }
  function dispose() { if (state.mode !== 'idle') { hooks.hide(new Set()); } board.dispose(); root.remove(a.object); a.dispose(); for (const o of owned) o.dispose?.(); scene.remove(root); }
  // for the checks, the pictures and the testing tools
  const debug = { root, plantMeshes, eyeGlints, frighten: (secs = 6) => { state.hide.forced = secs; }, octo: O, rig: R, items, ring, dishes, board, slots, solids, get cur() { return state.cur; }, orderChanged, plan: P, ringOpen,
    // the head put over one of his things, as the checks' fish would be (they move the fish there and let it go; this only says where)
    restyle: () => restyle(), // (the hoard's 'restyle my coat', for the checks: tools/barracuda_check.mjs)
    where: (kind, i = 0) => (kind === 'den' ? { x: DN.x, z: DN.z } : kind === 'hoard' ? { x: H.x, z: H.z } : { x: dishes[i].x, z: dishes[i].z }), off };
  // the hideout's walls, the column, the jar and its ledge stand solid (main.js asks, as it asks the keeper): a part of the body is pushed out, or lifted over
  function pushOut(p, radius) { const x = p.x - off.x, z = p.z - off.z; if (Math.abs(x - P.x) > P.extent + 2 || Math.abs(z - P.z) > P.extent + 2) return; const by = world.height(x, z);
    for (const [cx, cz, r0, top] of solids) { const R0 = r0 + radius, dx = x - cx, dz = z - cz, d2 = dx * dx + dz * dz; if (d2 >= R0 * R0 || p.y > by + top + radius) continue;
      if (p.y > by + top - 0.25) { p.y = by + top + radius; continue; } const d = Math.sqrt(d2) || 1e-4; p.x += (dx / d) * (R0 - d); p.z += (dz / d) * (R0 - d); } }
  return { update, dispose, pushOut, world, state, debug, plan: P, holds: () => state.mode !== 'idle' || Math.hypot(head.x - P.x, head.z - P.z) < P.extent + 1 };
}
const ease = (t) => t * t * (3 - 2 * t);
const KINDS_PILE = ['copper', 'copper', 'copper', 'pearl', 'gold', 'coral'];
// what is said, once each, in the game's voice
export const WORDS = {
  seen: 'The octopus’s garden. For discs he reorders your shells, at his den.',
  work: 'Pick a shell, then its new dish, counted from the stone head.',
  kept: 'Your shells are back, in the new order.',
  poor: `Not enough discs: he wants ${OCTOGARDEN.fee}. Each empty ring is 1 more.`,
  coat: 'At his hoard stone he lays out your discs anew, free.',
  hide: 'The octopus hides while you are hunted. No trades until then.',
  hiding: 'he is hiding in his cave',
};
