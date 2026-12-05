// Things that go for the body: tail-biters, hooks on lines from above, anglers behind their lures.
// Also the loose tail pieces: debris from a bite, and the decoy the fish can shed on purpose.

import * as THREE from 'three';
import { rng, clamp, soup, M, glowTexture } from './geo.js';
import { alive } from './kit.js';
import { make, geometry } from './npc.js';
import { layStone, stoneBefore } from './bribe.js';
import { layGarden, OCTOGARDEN } from './garden.js';
import { shellSpots } from './shells.js';
import { LANDMARKS } from './landmarks.js';
const BASIN_KEEP = 4; // metres past the Keeper's basin (his leash and reach) that no hunter's home lies within (the 3rd band)

// ---------------------------------------------------------------- the grades of tail-biter: every number of how each hunts, in one place
// A band says which grade its biters are in FLOORS (world.js, `grade`; 'grown' where it says nothing) and how many (`biters`).
//   look    the component it wears (npc.js: 'biter', the kitefin shark; or 'youngbiter', a young cookiecutter shark, pale; or 'humboldt', the Humboldt squid)
//   bite    segments a bite takes
//   hunt    how fast it chases (m/s); the fish swims at 3.3 and sprints at 6.4 (rig.js SPEED)
//   roam    how fast it wanders about its home
//   sense   how near (m) the nearest point of the back half of the body has to be for it to start a chase, and past which it drops one
//   chase   seconds it keeps up one chase before it gives up (Infinity: never, as long as the body is within `sense`)
//   rest    seconds, after giving up, before it will start again
//   wake    seconds into the band before it hunts at all (it roams, and fears the head, as ever)
//   station whether a band of this grade gets a cleaning station of the deeper kind (world.js, CLEAN)
//   lay     where it lives, for a grade laid by `layYoung` (below) and not on the band's own spots
// What the fish can do to one is the same for every grade: it fears the head (ctx.fear), a dash head-first breaks it (`ram`), a loop closed
// round it takes it (`catchWith`), a shed tail draws it off (the decoy), a station's truce holds it.
export const BITERS = {
  grown: { look: 'biter', bite: 2, hunt: 3.8, roam: 1.2, sense: 14, chase: Infinity, rest: 0, wake: 0, station: true },
  // the first band's (George, 28 Nov: the first band was too easy, and had none; then 'i'd put much more of them... i want this to be a bit challenging
  // from the beginning'): six, in three pairs along the way from the start to the rift, the first about 30 m out; a little faster than the fish's plain swim
  young: { look: 'youngbiter', bite: 1, hunt: 3.5, roam: 1.0, sense: 10, chase: 4, rest: 5, wake: 20, station: false,
    // seed: its own run of numbers (seed * 977 + this), so nothing else in the band moves; pairs: for each pair, metres from the start (the band's
    // `biters` says how many are laid, two to a pair); off: radians either side of the line to the rift (the two of a pair go either side where
    // there is room, else both on one); apart: metres between any two; nursery: metres clear of the nursery's way from its first lesson (`from` m out:
    // the first hoop) to past its jar, and of every lesson on it, measured whether or not this dive opens in the nursery (the start itself is not
    // counted: the first pair is nearer it than that, and `wake` keeps the opening quiet); keeper: metres from the middle of the Keeper's ground
    // (the first; the second where a world has no room at the first); stone: metres from the Keeper's stone (bribe.js layStone: it never roams over it), and from where it stood before 28 Nov (stoneBefore: so the homes did not move when it did);
    // garden: metres clear of the octopus's garden past its own ground (garden.js layGarden: out of its reach); rift: metres back from the rift's
    // edge; room: metres clear of the bloom and the quiet side's places (the kelp forest lies on the far side from the nursery); wider: metres a
    // pair's window is widened by, both ways (once, then twice), in a world with no room for it in its own (counted by tools/biters_fn.mjs)
    lay: { seed: 40483, pairs: [[27, 35], [40, 54], [54, 70]], off: [0, 1.2], apart: 16, nursery: 32, from: 12, keeper: [40, 30], stone: 22, garden: 28, rift: 18, room: 6, wider: 8, tries: 900 } },
};
// The mega grade, the Humboldt squid (npc.js 'humboldt', critters.js HUMBOLDT; George, 28 Nov: the 4th band has them beside the kitefin, the 5th in its
// place; three segments a strike; the head, a dash, a loop and a shed tail all still work, but a shed tail draws off only one of a pack). It hunts as a
// PACK, with roles. Every number here; what each does is in `updatePack` and `updateSquid` below.
//   pack     how many to a pack (3: one to press from behind and one for each side ahead of the fish; see CLAUDE.md for why not four)
//   hunt     how fast it jets to its place in the pack (m/s): over a plain swim (3.3), under a sprint (6.4), so a sprint still gets clear
//   sense    a pack starts a hunt when any of it is this near the back two thirds of the body; drop: it gives up when all of it is further than this
//            for `lose` seconds
//   press    the presser's place: `back` metres behind the tail tip, along the line the body trails
//   flank    each flanker's place: `ahead` metres ahead of the head along its heading and `out` metres to its side: so the two of them close the
//            way out forward and to either side, and turning into one is turning into the jaws' fear of it
//   ready    metres from its place that count as in place; `hold` seconds all in place before the round of strikes, `most` seconds of closing before
//            it strikes with what is in place
//   strike   a round: in quick turns, `gap` seconds apart, in `order` (the flanker nearer the tail first): `tell` seconds white and still with its arms
//            on the joint it will strike (the tell), then a lunge at `lunge` m/s at where that joint will be if the fish holds its course, at most
//            `long` seconds past the time it needs; it takes that part of the body (the joint, or one either side) within `reach` metres, and nothing
//            else: so a fish that holds its course through the tell is struck, and one that dashes, stops or slows hard in it is missed (the body runs
//            along its own trail, so any strike at the trail would land; it is the part aimed at that has to be there); then `spent` seconds dull
//            and slow, when it can be rammed or looped at leisure
//   rest     seconds after a round, holding off at `wide` times its place's distance, before the pack closes again
//   ram      metres from the snout within which a dash head-first breaks one (a biter's is 0.85; this is a bigger animal); room: how wide it is to a
//            loop (a biter's 0.22); fear: how many times the body's own fear distance (ctx.fear) it keeps from the head
//   station  a band with it keeps its cleaning station; at the station's truce each squid takes one of its places, as a biter does (CLEAN.most)
//   stunOnly a hit only stuns it, as it does the Angler (the owner, 29 Nov: the difficulty is the pack, not toughness; only the Angler and this squid,
//            so a kill perk never becomes a must against anything else). A dash head-first, a loop closed round it (it is held while the body keeps
//            round it, and stunned), a burst, the Horn, a crest's shock: stunned. Only a kill perk kills one: the Spine (the one that strikes a fish
//            wearing it, or reaches its bait) and the Tusk on a ram (as the Tusk kills an Angler on a ram)
//   stun     a stunned one: `ram` / `held` / `blast` seconds limp where it was knocked (`knock` m/s back along the dash; held, it hangs in the coil and the
//            time starts again every frame the body is still round it), then it jets `away` metres off the body at `speed` m/s, and it is out of
//            the hunt `out` seconds in all from the hit before it comes back to its pack
//   cover    while one of a pack is out the others cover it and press harder: the one nearest it takes a place between it and the fish's head (at
//            least `near` m from the head, at most `far`, about halfway), and the rest strike as soon as one is in place (no waiting for all in
//            place) and come again `rest` seconds after a round (not 8). And whenever one of a pack is dealt with (stunned, or sent off by the
//            head in its tell), the others that are near the body go into their tell at once, together, from where they are (`tell` seconds), at most every
//            `every` seconds: so turning on one turns your tail to the others
//   leash    metres from its home past which a pack gives up the chase (the head that far off), and will not take up again until the head is `back`
//            metres nearer home and `cool` seconds have gone: a fish that flees at a sprint shakes it (tools/mega_fn.mjs swims, route flee)
BITERS.mega = { look: 'humboldt', bite: 3, pack: 3, hunt: 5.2, roam: 1.1, sense: 16, drop: 26, lose: 2, chase: Infinity, rest: 8, wake: 0, station: true,
  press: { back: 4 }, flank: { ahead: 3, out: 5 }, ready: 2.2, hold: 0.5, most: 6,
  strike: { tell: 0.8, gap: 0.65, lunge: 10, long: 0.25, reach: 1.0, spent: 1.8, order: ['near', 'press', 'far'] },
  wide: 1.8, ram: 1.25, room: 0.5, fear: 1.3, mark: 2,
  stunOnly: true, stun: { ram: 1.0, held: 1.4, blast: 1.6, knock: 5, away: 11, speed: 4.2, out: 5.5 }, cover: { near: 3.2, far: 7, rest: 1.5, tell: 0.8, every: 3, within: 9 },
  leash: { far: 36, back: 6, cool: 6 } };
// A band's hunters, seat by seat: [[grade, ...]]. `grade` in FLOORS is one grade's name (all of the band's `biters` are of it) or a mix, { name: count, ... },
// laid seat by seat in that order (a pack takes `pack` seats in a row). Every seat is laid with the numbers a seat always drew, whatever sits in it.
export const gradesOf = (floor) => { const g = (floor && floor.grade) || 'grown', n = (floor && floor.biters) || 0;
  if (typeof g === 'string') return Array(n).fill(BITERS[g]);
  const out = []; for (const [k, c] of Object.entries(g)) for (let i = 0; i < c; i++) out.push(BITERS[k]); return out; };
// the band's first grade (what the world asks: whether it has a station; whether its biters are laid by layYoung)
export const gradeOf = (floor) => { const g = (floor && floor.grade) || 'grown'; return BITERS[typeof g === 'string' ? g : Object.keys(g)[0]]; };

// ---------------------------------------------------------------- the grades of Leech: every number of both, in one place (as BITERS for the Tail-biters)
// count   how many to a band (bands from 0); the first `drawn` of them are laid from the world's run of chance as they always were (world.openSpot), and any
//         more from a run of their own (`seed`: seed * 977 + this + band * 7919), so nothing else in a band moves for them
// where   what it fastens on: 'middle' (the plain Leech: the nearest joint between three tenths and three quarters of the body) or 'tip' (the last joint)
// sense   metres within which it darts at what it fastens on; dart its speed then (m/s; the fish swims at 3.3 and sprints at 6.4); roam how fast it wanders
// first   seconds from fastening on to its first mouthful; then one every `eat` (the plain Leech: a fish of food, or a bite of one segment when there is no food)
//         or every `take` (the black swallower: one segment of the fish itself, always, as a bite: owed back, the gauge's bite, the bite's sound and feel)
// What the fish can do to either before it fastens on is the same: a snout ram, a loop closed round it or a blast fells it.
// The plain Leech, fastened on, is thrown off by a dash and crushed by a tight coil. The black swallower is neither: a shed tail takes it away with it
// (the tail is then its meal), and `scrape` takes it off (below).
export const BAIT_UNDER = 1.6; // (the job "solid") how far under the snout a Tail-biter at a bait is still rammed by a dash: see `ram`
export const LEECHES = {
  plain: { look: 'leech', count: [0, 2, 3, 4, 4], drawn: [0, 0, 3, 4, 4], seed: 61781, where: 'middle', sense: 10, dart: 5.6, roam: 1.4, first: 2, eat: 2.5 },
  // the black swallower (George, 28 Nov): one on the 4th band and two on the 5th, mixed in with the plain ones, from a run of their own. `take` 8 s: a fish that
  // does nothing loses a segment at 4, 12 and 20 s, three in about the time a plain Leech takes to eat a full bar of food at the 4th band's length (about 11
  // fish at 18 segments, one every 2.5 s after the first at 2 s: 27 s). `full`: the most its belly is drawn with (the count, `swallowed`, goes on).
  swallower: { look: 'swallower', count: [0, 0, 0, 1, 2], seed: 61843, where: 'tip', sense: 10, dart: 4.8, roam: 1.3, first: 4, take: 8, full: 5, mouth: 0.26, meal: 6,
    // scrape: the tail tip within `near` m of the surface of something solid (world.solids: the same columns, walls, rocks and coral the head is pushed out of),
    // moving along that surface faster than `speed` m/s; `need` metres of that, summed (about nine tenths of a second at a plain swim, two seconds
    // at the slowest), and it comes off, stunned for `stun` s and not back for `cool`; while the tip is not scraping the sum falls by `fade` metres a second.
    // (Metres, not seconds, after one round of tuning: a slow swim that grazed a column summed as many seconds as a drag along a wall; tools/scrape_fn.mjs.) The head is pushed out to 0.42 m (rig.js), and the body follows the head's path, so a tail
    // dragged along a wall runs about 0.42 to 0.6 m off it. Sparks fly off it every `spark` s while it scrapes, with a rasp.
    scrape: { near: 0.6, speed: 0.9, need: 3, fade: 1.5, stun: 2.5, cool: 6, spark: 0.08 } },
};
// how near the point p is to the surface of anything solid in the world, and how fast `vel` runs along that surface there: { d, along, at } for the nearest
// within `near`, or null. Pure (reads world.solids and world.wrap), for foes.js and the tools that measure the scrape (tools/scrape_fn.mjs)
export function scrapeContact(world, p, vel, near) {
  let best = null, bd = near;
  for (const c of world.solids || []) {
    if (c.off) continue;
    const dx = world.wrap(p.x - c.x), dz = world.wrap(p.z - c.z);
    if (Math.abs(dx) > c.r + near || Math.abs(dz) > c.r + near) continue;
    let d, nx, ny, nz;
    if (c.top !== undefined) { const h = Math.hypot(dx, dz) || 1e-4, out = h - c.r, up = p.y - c.top;
      if (up > near) continue;
      if (up > 0 && out < 0) { d = up; nx = 0; ny = 1; nz = 0; } else if (up > 0) { d = Math.hypot(out, up); nx = (dx / h) * out / d; ny = up / d; nz = (dz / h) * out / d; } else { d = out; nx = dx / h; ny = 0; nz = dz / h; }
    } else { const dy = p.y - c.y, h = Math.hypot(dx, dy, dz) || 1e-4; d = h - c.r; nx = dx / h; ny = dy / h; nz = dz / h; }
    if (d < -0.3 || d >= bd) continue;
    const vn = vel.x * nx + vel.y * ny + vel.z * nz, along = Math.hypot(vel.x - vn * nx, vel.y - vn * ny, vel.z - vn * nz);
    bd = Math.max(d, 0); best = { d, along, at: { x: p.x - nx * d, y: p.y - ny * d, z: p.z - nz * d }, c };
  }
  return best;
}

// Where a band of a laid grade has its biters: pure, reading only what the world hands out (as garden.js's layGarden), so a tool can count it in
// Node and nothing in the world moves for it. Returns [[x, z, wig], ...], as many as the band's `biters` that could be laid; `.eased` lists what
// had to give, a pair at a time ('keeper': the second Keeper's distance; 'wider', 'widest': the pair's window widened once or twice), for the tools to count.
export function layYoung(w, seed) {
  const F = w.floor, L = gradeOf(F).lay;
  if (!L || !F.biters || !w.rift) return [];
  const r = rng((((seed | 0) * 977) + L.seed + w.index * 7919) >>> 0), rr = (a, b) => a + (b - a) * r();
  const s0 = w.spawn, wrap = w.wrap, goalA = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z);
  const far = (x, z, cx, cz, d) => Math.hypot(wrap(x - cx), wrap(z - cz)) > d;
  // the nursery's way, as world.js lays it: from the start along goalA + NURSE_TURN (1.6), the head 4.5 m out; its first hoop 12.5 m out, its jar at 53.5 m
  const nA = goalA + 1.6, nux = Math.sin(nA), nuz = Math.cos(nA);
  const toWay = (x, z) => { const dx = wrap(x - s0.x), dz = wrap(z - s0.z), t = Math.max(L.from, Math.min(56, dx * nux + dz * nuz)); return Math.hypot(dx - nux * t, dz - nuz * t); };
  // and its lessons, off the middle of the way (world.js: the hoops, the pens, the carved coil, the jar; metres out from the start, metres aside)
  const lessons = [[12.5, 0], [18.5, 1.8], [24.5, -1.8], [31, 0], [31, 3.6], [38, 5.2], [38, -5.2], [46, 0], [53.5, 0]].map(([t, side]) => [s0.x + nux * t + nuz * side, s0.z + nuz * t - nux * side]);
  const kg = w.keeperGround, bloom = w.bloom, quiet = w.quiet, stone = layStone(w), before = stoneBefore(w);
  const garden = layGarden(w, seed, w.index, shellSpots(w, { seed, floor: w.index, count: w.hall ? 2 : 3 })); // where main.js lays it, from the same numbers
  let kd = L.keeper[0];
  const free = (x, z) => toWay(x, z) > L.nursery && lessons.every(([lx, lz]) => far(x, z, lx, lz, L.nursery)) && w.rift.in(x, z) < -L.rift && (!kg || far(x, z, kg.x, kg.z, kd))
    && (!stone || far(x, z, stone.x, stone.z, L.stone)) && (!before || far(x, z, before.x, before.z, L.stone)) && (!garden || far(x, z, garden.x, garden.z, garden.R + L.garden))
    && (!bloom || far(x, z, bloom.x, bloom.z, bloom.R + L.room))
    && (!quiet || quiet.places.every((p) => far(x, z, p.x, p.z, p.R + L.room)))
    && (w.solids || []).every((c) => far(x, z, c.x, c.z, c.r + 2));
  const out = [], eased = [];
  const at = (side, d) => { const a = goalA + side * rr(L.off[0], L.off[1]); return [s0.x + Math.sin(a) * d, s0.z + Math.cos(a) * d]; };
  const ok = ([x, z]) => free(x, z) && out.every(([ox, oz]) => far(x, z, ox, oz, L.apart));
  for (let p = 0; p * 2 < F.biters && p < L.pairs.length; p++) {
    // each pair: the first on either side, the second on the other side if there is room there, else on either; easing, in turn, the Keeper's
    // distance and then the pair's window, only as far as a world needs
    const n = Math.min(2, F.biters - p * 2), mine = [];
    for (const [step, keeper, wide] of [[0, 0, 0], [1, 1, 0], [2, 1, L.wider], [3, 1, L.wider * 2]]) {
      kd = L.keeper[keeper]; const lo = L.pairs[p][0] - wide, hi = L.pairs[p][1] + wide; let first = 0;
      for (let t = 0; t < L.tries && mine.length < n; t++) {
        const side = mine.length && t < L.tries / 2 ? -first : r() < 0.5 ? 1 : -1, c = at(side, rr(lo, hi));
        if (!ok(c)) continue;
        if (!mine.length) first = side;
        const home = [c[0], c[1], r() * 6]; mine.push(home); out.push(home);
      }
      if (mine.length >= n) { if (step) eased.push(`${p}:${['', 'keeper', 'wider', 'widest'][step]}`); break; }
    }
  }
  out.eased = eased;
  // (the full check of 5 Dec) the same rule for a young home moved later (the landmark's block in createFoes): every keep-off of a laid home at its
  // strictest (the Keeper's first distance), and `apart` from the other laid homes but the one being moved (index `self`); `out` is kept up to date by the mover
  out.free = (x, z, self = -1) => { kd = L.keeper[0]; return free(x, z) && out.every(([ox, oz], j) => j === self || far(x, z, ox, oz, L.apart)); };
  return out;
}

let GEO = null;
function geometries() {
  if (GEO) return GEO;
  GEO = {
    glow: glowTexture(),
  };
  return GEO;
}

// game: { safe(): bool, bite(segments, joint, from, kind): bool }
export function createFoes(scene, world, { seed = 1, garden: laid0 } = {}, game) { // (garden: the band's garden plan, when the caller has laid it already: ride.js; the same plan as is laid below)
  const G = geometries(), F = world.floor, T = world.size; // how far across the world is, is the world's to say
  const rand = rng(seed * 31 + world.index * 1013 + 5);
  const rr = (a, b) => a + (b - a) * rand();
  const owned = [], materials = [];
  const add = (o) => { scene.add(o); owned.push(o); return o; };
  // every hunter is its component from npc.js, made here and moved about by what follows
  const actors = [], cast = (id) => { const a = make(id); actors.push(a); add(a.object); return a; };
  const mat = (m) => { materials.push(m); return m; };
  const body = mat(alive(new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide })));
  const sprite = (color, size) => { const s = new THREE.Sprite(mat(new THREE.SpriteMaterial({ map: G.glow, color, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true }))); s.scale.setScalar(size); return s; };
  const near = (p, focus) => { p.x += T * Math.round((focus.x - p.x) / T); p.z += T * Math.round((focus.z - p.z) / T); };
  const v = new THREE.Vector3(), v2 = new THREE.Vector3();
  const state = { danger: 0, stalked: 0, flared: 0, lured: 0, leeched: 0, circling: 0, mineNear: false };

  // ------------------------------------------------------------ tail-biters
  const biters = [], packs = [], GR = gradeOf(F), laid = GR.lay ? layYoung(world, seed) : null, seats = gradesOf(F); // a laid grade draws nothing from this run, so the hooks after it stand where they stood
  for (let i = 0; i < (laid ? laid.length : F.biters); i++) {
    let [x, z] = laid ? laid[i] : world.spots.biters[i] || world.openSpot(26); // in the shearing stalls, where there are any
    const st = world.react?.stations?.[0]; if (st && i >= F.biters - 2) { const a = st.yaw + (i - F.biters) * 2.4; x = st.x + Math.sin(a) * 15; z = st.z + Math.cos(a) * 15; } // and two of them keep near the cleaning station, where things hold still
    const G = laid ? GR : seats[i] || GR;
    if (G.pack) { const wig = rand() * 6; let pk = packs[packs.length - 1]; if (!pk || pk.members.length >= G.pack || pk.grade !== G) pk = pack(x, z, G);
      if (st && i >= F.biters - 2 && !pk.station) { pk.station = true; rehome(pk, x, z); } // a pack holding a station's seat lives by the station (so two or more of the band's hunters do, as the promise has it), not at its first seat
      member(pk, wig).seat = [x, z]; } // a seat of a pack: the pack lives at its first seat, and draws what every seat drew
    else biter(x, z, G, !!laid, () => (laid ? laid[i][2] : rand() * 6));
  }
  // one tail-biter of a grade, at home at (x, z); wig: its own phase (a function, so the run of numbers is drawn where it always was)
  function biter(x, z, GR, laid, wig) {
    const actor = cast(GR.look), mesh = actor.object; actor.depth?.(world.index); // (a kitefin's own light, by band: npc.js)
    const pos = new THREE.Vector3(x, world.height(x, z) + 2.6, z);
    const mark = sprite('#ff9db8', laid ? actor.spec.length : 0.9); mark.position.y = laid ? actor.spec.length / 2 : 0.45; mark.visible = false; mesh.add(mark); // lit while a bait has it
    const b = { mesh, actor, mark, pos, home: pos.clone(), vel: new THREE.Vector3(), wander: pos.clone(), state: 'roam', t: 0, cool: 2, alive: true, lured: null, grade: GR, chase: 0, wake: GR.wake, wig: wig() };
    biters.push(b); return b;
  }
  // the Workbench's 'Bring a grown Tail-biter' (main.js): one more of the grown grade, at home at (x, z), in any band; it draws nothing from the band's run
  const bring = (x, z, G = BITERS.grown) => { const b = biter(x, z, G, false, () => Math.random() * 6); b.wake = 0; b.cool = 0; b.brought = true; return b; };
  // and 'Bring a Humboldt pack': one pack of the mega grade at home at (x, z), awake
  const bringPack = (x, z) => { const G = BITERS.mega, pk = pack(x, z, G); pk.brought = true; for (let k = 0; k < G.pack; k++) member(pk, Math.random() * 6); return pk; };

  // ------------------------------------------------------------ the mega grade: Humboldt squid, hunting as a pack (BITERS.mega)
  // A pack: { grade, home, members, phase, t, roles: Map(member -> role), queue, next, lured, lost }. Phases: 'roam' about its home; 'close' (each to
  // its place: one presses from behind the tail, two take the sides ahead of the head); 'strike' (a round of strikes in quick turns); 'rest' (held off,
  // wider). A member's own state is what the component is told: roam, close (jetting to its place), hold (in it), tell, lunge, spent, flee, stun,
  // decoy, chew, circle (a station's truce).
  function pack(x, z, G) { const pk = { grade: G, home: new THREE.Vector3(x, world.height(x, z) + 3, z), members: [], phase: 'roam', t: 0, roles: new Map(), queue: [], next: 0, lured: null, lost: 0, rounds: 0, inPlace: 0 }; packs.push(pk); return pk; }
  // a pack moved to live at (x, z): its home, and its members laid round it again as member() lays them (nothing drawn)
  function rehome(pk, x, z) {
    pk.home.set(x, world.height(x, z) + 3, z);
    pk.members.forEach((b, k) => { const a = (k / pk.grade.pack) * Math.PI * 2 + 0.4, mx = x + Math.sin(a) * 3, mz = z + Math.cos(a) * 3;
      b.pos.set(mx, world.height(mx, mz) + 3, mz); b.home.copy(b.pos); b.wander.copy(b.pos); b.mesh.position.copy(b.pos); });
  }
  function member(pk, wig) {
    const G = pk.grade, k = pk.members.length, a = (k / G.pack) * Math.PI * 2 + 0.4, x = pk.home.x + Math.sin(a) * 3, z = pk.home.z + Math.cos(a) * 3;
    const actor = cast(G.look), mesh = actor.object, pos = new THREE.Vector3(x, world.height(x, z) + 3, z);
    const mark = sprite('#ff9db8', G.mark); mark.visible = false; mesh.add(mark); // lit while a bait has it
    const b = { mesh, actor, mark, pos, home: pos.clone(), vel: new THREE.Vector3(), wander: pos.clone(), state: 'roam', t: 0, cool: 2, alive: true, lured: null, grade: G, chase: 0, wake: G.wake, wig, pack: pk, yaw: a + Math.PI, aim: new THREE.Vector3(), target: -1, struck: 0 };
    pk.members.push(b); biters.push(b); return b;
  }
  const P1 = new THREE.Vector3(), P2 = new THREE.Vector3(), HD = new THREE.Vector3(), SD = new THREE.Vector3();
  const free = (b) => b.alive && b.state !== 'decoy' && b.state !== 'chew' && !out(b); // a member that is the pack's: not drawn off by a bait, not stunned out of it
  const out = (b) => b.state === 'stun' || b.state === 'retreat'; // stunned, and going back to its pack's cover (BITERS.mega.stun)
  const busy = (b) => b.state === 'tell' || b.state === 'lunge' || b.state === 'spent' || b.state === 'stun' || b.state === 'retreat' || b.state === 'flee';
  // a squid hit (stunOnly): limp for `limp` seconds, knocked along `push` if given, then it goes back out of the fight (updateSquid's 'retreat'); its
  // pack covers it (updatePack). Returns true if it was not already out
  function daze(b, limp, push = null) {
    const S = b.grade.stun, was = out(b), limpNow = b.state === 'stun';
    b.state = 'stun'; b.t = Math.max(limpNow ? b.t : 0, limp); b.outT = Math.max(b.outT || 0, S.out); b.lured = null; b.mark.visible = false;
    if (push) b.vel.copy(push).setY(0).setLength(S.knock);
    if (!was) { b.stuns = (b.stuns || 0) + 1; if (b.pack) { b.pack.covering = true; b.pack.pressNow = true; } }
    return !was;
  }
  // the nearest joint of the back two thirds to p: [index, distance]
  function backJoint(J, p) { const N = J.length - 1; let best = -1, bd = Infinity; for (let j = Math.ceil(N / 3); j <= N; j++) { const d = p.distanceToSquared(J[j]); if (d < bd) { bd = d; best = j; } } return [best, Math.sqrt(bd)]; }
  // where each role stands now, from the body as it is: [press, side A, side B]
  function places(pk, ctx, k = 1) {
    const G = pk.grade, J = ctx.joints, N = J.length - 1, H = J[0], T = J[N];
    HD.subVectors(J[0], J[Math.min(3, N)]).setY(0); if (HD.lengthSq() < 1e-6) HD.set(0, 0, 1); HD.normalize(); SD.set(HD.z, 0, -HD.x);
    P1.subVectors(T, J[Math.max(0, N - 2)]).setY(0); if (P1.lengthSq() < 1e-6) P1.copy(HD).negate(); P1.normalize();
    return { press: new THREE.Vector3().copy(T).addScaledVector(P1, G.press.back * k),
      a: new THREE.Vector3().copy(H).addScaledVector(HD, G.flank.ahead * k).addScaledVector(SD, G.flank.out * k),
      b: new THREE.Vector3().copy(H).addScaledVector(HD, G.flank.ahead * k).addScaledVector(SD, -G.flank.out * k) };
  }
  // give the free members the roles, the fewest metres between them: with three, press and both sides; with two, press and the side nearer them; one, press
  function cast3(pk, ctx) {
    let live = pk.members.filter(free); const at = places(pk, ctx), hurt = pk.members.find((b) => b.alive && out(b));
    pk.coverer = null; pk.hurt = hurt || null;
    if (hurt && live.length >= 2) { // the one nearest the stunned one covers it; the rest take the roles as ever
      const c = live.reduce((m, b) => (b.pos.distanceTo(hurt.pos) < m.pos.distanceTo(hurt.pos) ? b : m)); pk.coverer = c; live = live.filter((b) => b !== c); }
    const names = live.length >= 3 ? ['press', 'a', 'b'] : live.length === 2 ? ['press', null] : ['press'];
    if (names[1] === null) { const m = live.reduce((s, b) => s.add(b.pos), new THREE.Vector3()).multiplyScalar(1 / live.length); names[1] = m.distanceTo(at.a) < m.distanceTo(at.b) ? 'a' : 'b'; }
    const perms = (xs) => (xs.length <= 1 ? [xs] : xs.flatMap((x, i) => perms([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r])));
    let best = null, bd = Infinity; for (const p of perms(names.slice(0, live.length))) { const d = p.reduce((s, r, i) => s + live[i].pos.distanceTo(at[r]), 0); if (d < bd) { bd = d; best = p; } }
    pk.roles.clear(); live.forEach((b, i) => pk.roles.set(b, best ? best[i] : 'press')); if (pk.coverer) pk.roles.set(pk.coverer, 'cover'); pk.cast = live.length + (pk.coverer ? 1 : 0);
  }
  // the coverer's place: on the line from the fish's head to the stunned one, about halfway, never nearer the head than cover.near
  function coverAt(pk, ctx) {
    const G = pk.grade, H = ctx.joints[0], X = pk.hurt.pos, d = H.distanceTo(X), k = clamp(d * 0.5, G.cover.near, Math.max(G.cover.near, Math.min(G.cover.far, d - 1)));
    return new THREE.Vector3().subVectors(X, H).setLength(k).add(H);
  }
  function updatePack(pk, dt, ctx) {
    const G = pk.grade, J = ctx.joints, live = pk.members.filter(free);
    near(pk.home, ctx.focus); pk.t += dt;
    if (pk.lured && (!pk.lured.alive || (pk.lured.state !== 'decoy' && pk.lured.state !== 'chew'))) pk.lured = null;
    if (!live.length) { pk.phase = 'roam'; return; }
    const hurtNow = pk.members.find((b) => b.alive && out(b)) || null;
    if (live.length !== pk.cast || hurtNow !== pk.hurt) cast3(pk, ctx); // one gone (to a bait, broken or stunned) or back: the rest take the roles again
    pk.covering = !!hurtNow;
    if (pk.cool > 0) pk.cool -= dt;
    pk.pressCool = (pk.pressCool || 0) - dt;
    if (pk.pressNow && pk.phase !== 'roam' && pk.pressCool <= 0 && G.cover) { // one of it dealt with: the others near the body strike together, now
      pk.pressCool = G.cover.every; pk.presses = (pk.presses || 0) + 1;
      for (const b of live) if ((b.state === 'hold' || b.state === 'close') && backJoint(J, b.pos)[1] < G.cover.within && pk.roles.get(b) !== 'cover') { b.state = 'tell'; b.t = G.cover.tell; b.target = backJoint(J, b.pos)[0]; }
    }
    pk.pressNow = false;
    const home = Math.hypot(ctx.joints[0].x - pk.home.x, ctx.joints[0].z - pk.home.z); // (pk.home is the copy nearest the fish: near() above)
    let nearest = Infinity; for (const b of live) nearest = Math.min(nearest, backJoint(J, b.pos)[1]);
    const truce = ctx.truce && live.some((b) => Math.hypot(b.pos.x - ctx.truce.x, b.pos.z - ctx.truce.z) < ctx.truce.call);
    if (pk.phase === 'roam') {
      if (!truce && !game.safe() && ctx.time >= live[0].wake && nearest < G.sense && live.some((b) => b.cool <= 0) && !(pk.cool > 0) && (!G.leash || home < G.leash.far - G.leash.back)) { pk.phase = 'close'; pk.t = 0; pk.inPlace = 0; cast3(pk, ctx); }
      return;
    }
    if (G.leash && home > G.leash.far) { // it will not follow the fish out of its water: shaken off
      pk.phase = 'roam'; pk.lost = 0; pk.cool = G.leash.cool; pk.shaken = (pk.shaken || 0) + 1; for (const b of live) if (!busy(b)) { b.state = 'roam'; b.t = 0; } return; }
    // give up: everything far, or a station's truce
    pk.lost = nearest > G.drop ? pk.lost + dt : 0;
    if (pk.lost > G.lose || truce) { pk.phase = 'roam'; pk.lost = 0; for (const b of live) if (!busy(b)) b.state = 'roam'; return; }
    if (pk.phase === 'close') {
      const ready = live.filter((b) => b.state === 'hold').length;
      pk.inPlace = ready === live.length ? pk.inPlace + dt : 0;
      if (pk.inPlace >= G.hold || (pk.t > G.most && ready > 0) || (pk.covering && ready > 0)) { // (while one is out the rest press harder: they strike as soon as one is in place) // a round: in quick turns, the flanker nearer the tail first, then the presser, then the other
        const T = J[J.length - 1], who = (r) => live.find((b) => pk.roles.get(b) === r), A = who('a'), B = who('b');
        const [nr, fr] = A && B ? (A.pos.distanceTo(T) <= B.pos.distanceTo(T) ? [A, B] : [B, A]) : [A || B, null];
        pk.queue = G.strike.order.map((o) => (o === 'press' ? who('press') : o === 'near' ? nr : fr)).filter((b) => b && b.state === 'hold' && pk.roles.get(b) !== 'cover');
        pk.phase = 'strike'; pk.t = 0; pk.next = 0; pk.rounds++;
      }
    } else if (pk.phase === 'strike') {
      pk.next -= dt;
      if (pk.next <= 0 && pk.queue.length) { const b = pk.queue.shift(); if (free(b) && b.state === 'hold') { b.state = 'tell'; b.t = G.strike.tell; b.target = backJoint(J, b.pos)[0]; } pk.next = G.strike.gap; }
      if (!pk.queue.length && !live.some((b) => b.state === 'tell' || b.state === 'lunge')) { pk.phase = 'rest'; pk.t = 0; }
    } else if (pk.phase === 'rest' && pk.t > (pk.covering && G.cover ? G.cover.rest : G.rest)) { pk.phase = 'close'; pk.t = 0; pk.inPlace = 0; cast3(pk, ctx); }
  }
  function updateSquid(b, dt, ctx) {
    near(b.pos, ctx.focus); near(b.home, ctx.focus); near(b.wander, ctx.focus); near(b.aim, ctx.focus);
    const G = b.grade, pk = b.pack, S = G.strike, J = ctx.joints, N = J.length - 1;
    b.t -= dt; b.cool -= dt;
    let speed = G.roam, face = null; const aim = v;
    const decoy = (!pk.lured || pk.lured === b) && pieces.find((p) => p.kind === 'decoy' && p.life > 0.3 && p.pos.distanceTo(b.pos) < p.pull); // a bait draws off one of a pack, no more
    if (b.lured && (b.lured.dead || (b.state !== 'decoy' && b.state !== 'chew'))) b.lured = null;
    b.mark.visible = !!b.lured;
    const fear = ctx.fear * G.fear;
    if (G.stunOnly) b.outT = Math.max(0, (b.outT || 0) - dt);
    if (b.state === 'stun' && G.stunOnly) { // limp where it was knocked (or held in a coil: catchWith keeps the time up), then back out of the fight
      aim.copy(b.pos); speed = 0; b.held = b.held && b.t > 0;
      if (b.t <= 0) { b.state = 'retreat'; b.held = false; }
    } else if (b.state === 'retreat') { // jetting off the body to its pack's cover, mantle first; back in the hunt when its time out is up
      let dn = Infinity; for (const q of J) dn = Math.min(dn, b.pos.distanceTo(q)); // away from the head, until the whole body is `away` off
      aim.subVectors(b.pos, ctx.snout).setY(0); if (aim.lengthSq() < 1e-4) aim.set(1, 0, 0);
      const far = dn >= G.stun.away; aim.setLength(far ? 0.5 : G.stun.away).add(b.pos); speed = far ? 1 : G.stun.speed;
      if (b.outT <= 0) { b.state = pk.phase === 'roam' ? 'roam' : 'close'; b.cool = 0; b.t = 0; }
    }
    else if (b.state === 'stun') { aim.copy(b.pos); speed = 0; if (b.t <= 0) { b.state = 'roam'; b.cool = 1.5; } }
    else if (b.state === 'chew') { aim.copy(b.wander); speed = 0.5; face = b.wander; if (b.t <= 0) { b.state = 'roam'; b.cool = 3.5; } }
    else if (b.state === 'flee') { aim.subVectors(b.pos, ctx.snout).setLength(6).add(b.pos); speed = 5; if (b.t <= 0) { b.state = 'roam'; b.cool = 1; } }
    else if (b.state === 'lunge') { // committed: it goes where it aimed, and takes the part of the body it aimed at if that part is there (a joint either side counts)
      aim.copy(b.aim); speed = S.lunge; face = b.aim;
      let hit = -1; for (let j = Math.max(1, b.target - 1); j <= Math.min(N, b.target + 1); j++) if (b.pos.distanceTo(J[j]) < S.reach) { hit = j; break; }
      if (hit >= 0 && game.bite(G.bite, hit, b.pos, 'biter')) { b.state = 'spent'; b.t = S.spent; b.struck++; b.bit = (b.bit || 0) + 1; }
      else if (b.t <= 0 || b.pos.distanceTo(b.aim) < 0.3) { b.state = 'spent'; b.t = S.spent; b.struck++; b.missed = (b.missed || 0) + 1; }
    } else if (b.state === 'spent') { aim.copy(b.pos).y -= 0.3; speed = 0.4; if (b.t <= 0) b.state = pk.phase === 'roam' ? 'roam' : 'close'; }
    else if (b.pos.distanceTo(ctx.snout) < fear) { if (b.state === 'tell' && pk.phase !== 'roam') pk.pressNow = true; b.state = 'flee'; b.t = 1.1; aim.subVectors(b.pos, ctx.snout).setLength(6).add(b.pos); speed = 5; } // it will not come near the jaws: a tell broken off is a strike lost
    else if (decoy) {
      b.state = 'decoy'; b.lured = decoy; pk.lured = b; aim.copy(decoy.pos); speed = G.hunt; face = decoy.pos;
      if (b.pos.distanceTo(decoy.pos) < 0.9) { b.state = 'chew'; b.t = decoy.life + 1.5; b.wander.copy(decoy.pos); decoy.fed++; game.baited?.(decoy, b, 'biter'); }
    } else if (ctx.truce && Math.hypot(b.pos.x - ctx.truce.x, b.pos.z - ctx.truce.z) < ctx.truce.call) { // a station at work: as a biter does, each squid one of its places
      const tr = ctx.truce, dx = b.pos.x - tr.x, dz = b.pos.z - tr.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + clamp(2.2 / Math.max(d, 1), 0.2, 0.7);
      b.cool = tr.grace;
      if (state.circling < tr.most) { b.state = 'circle'; state.circling++; state.stalked++; aim.set(tr.x + Math.sin(a) * tr.r, tr.y + 0.5 * Math.sin(b.wig * 0.15), tr.z + Math.cos(a) * tr.r); speed = d > tr.r + 2.5 ? 4.4 : 2.4; }
      else { if (b.state !== 'roam' || b.t <= 0) { b.state = 'roam'; b.t = rr(3, 5); b.wander.set(b.home.x + rr(-14, 14), b.home.y + rr(-1, 2), b.home.z + rr(-14, 14)); } aim.copy(b.wander); }
    } else if (b.state === 'tell') { // white and still, its arms on the joint it will strike; then the lunge, at where that joint will be if the fish holds its course
      const j = Math.min(Math.max(b.target, 0), N), P = J[j]; face = P; aim.copy(b.pos); speed = 0.3;
      b.prev ??= P.clone(); const vel = P2.subVectors(P, b.prev).multiplyScalar(1 / Math.max(dt, 1e-4)); b.prev.copy(P);
      if (b.t <= 0) { const d = b.pos.distanceTo(P), tt = d / S.lunge; b.aim.copy(P).addScaledVector(vel, tt); b.state = 'lunge'; b.t = b.pos.distanceTo(b.aim) / S.lunge + S.long; b.prev = null; }
    } else if (pk.phase !== 'roam' && pk.roles.has(b)) { // its place in the pack (the coverer: between the stunned one and the fish)
      const role = pk.roles.get(b), at = role === 'cover' && pk.hurt ? coverAt(pk, ctx) : places(pk, ctx, pk.phase === 'rest' ? G.wide : 1)[role];
      at.y = Math.max(at.y, world.height(at.x, at.z) + 0.8); const d = b.pos.distanceTo(at);
      aim.copy(at); speed = Math.min(G.hunt, 1.2 + d * 1.6); b.state = d < G.ready ? 'hold' : 'close'; face = d < G.ready * 2 ? J[Math.floor(N / 2)] : null;
      if (b.pos.distanceTo(ctx.snout) < 16) state.stalked++;
    } else {
      if (b.state !== 'roam' || b.t <= 0) { b.state = 'roam'; b.t = rr(3, 5); b.wander.set(pk.home.x + rr(-12, 12), pk.home.y + rr(-1, 2), pk.home.z + rr(-12, 12)); }
      aim.copy(b.wander);
    }
    if (b.state === 'tell') { state.flared++; state.stalked++; }
    v2.subVectors(aim, b.pos);
    if (v2.lengthSq() > 1e-6) v2.setLength(Math.min(speed, v2.length() / Math.max(dt, 1e-4))); else v2.set(0, 0, 0);
    b.vel.lerp(v2, 1 - Math.exp(-(b.state === 'lunge' ? 14 : b.state === 'stun' ? 2.2 : 4) * dt)); // (knocked, it drifts to a stop)
    b.pos.addScaledVector(b.vel, dt);
    world.pushOut(b.pos, 0.6);
    b.pos.y = clamp(b.pos.y, world.height(b.pos.x, b.pos.z) + 0.8, world.ceiling);
    // which way it points: its arms to what it faces; jetting, the mantle first (its arms streaming behind); else the way it goes
    const sp = b.vel.length(); let want = b.yaw;
    if (face) want = Math.atan2(face.x - b.pos.x, face.z - b.pos.z);
    else if (sp > 0.3) want = Math.atan2(b.vel.x, b.vel.z) + (b.state === 'close' || b.state === 'flee' || b.state === 'retreat' || b.state === 'decoy' ? Math.PI : 0);
    let dy = want - b.yaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); b.yaw += dy * (1 - Math.exp(-(b.state === 'tell' || b.state === 'lunge' ? 14 : 5) * dt));
    b.wig += dt;
    if (b.actor.drive) b.actor.drive(dt, { x: b.pos.x, y: b.pos.y, z: b.pos.z, yaw: b.yaw, pitch: b.state === 'spent' ? 0.3 : 0, state: b.state });
    else b.mesh.position.copy(b.pos);
  }
  function updateBiter(b, dt, ctx) {
    near(b.pos, ctx.focus); near(b.home, ctx.focus); near(b.wander, ctx.focus);
    const J = ctx.joints, N = J.length - 1;
    b.t -= dt; b.cool -= dt;
    const G = b.grade;
    let speed = G.roam, gap = Infinity; // gap: how far the part of the body it hunts is (its look drops its jaw as it closes: npc.js `mood`)
    const aim = v;
    const decoy = pieces.find((p) => p.kind === 'decoy' && p.life > 0.3 && p.pos.distanceTo(b.pos) < p.pull);
    if (b.lured && (b.lured.dead || (b.state !== 'decoy' && b.state !== 'chew'))) b.lured = null;
    b.mark.visible = !!b.lured;
    if (b.state === 'stun') { // knocked silly: it hangs where it is
      aim.copy(b.pos); speed = 0;
      if (b.t <= 0) { b.state = 'roam'; b.cool = 1.5; }
    } else if (b.state === 'chew') {
      aim.copy(b.wander); speed = 0.6;
      if (b.t <= 0) { b.state = 'roam'; b.cool = 3.5; }
    } else if (b.state === 'flee') {
      aim.subVectors(b.pos, ctx.snout).setLength(5).add(b.pos); speed = 4;
      if (b.t <= 0) b.state = 'roam';
    } else if (b.pos.distanceTo(ctx.snout) < ctx.fear) { // it will not come near the jaws
      b.state = 'flee'; b.t = 1.1;
      aim.subVectors(b.pos, ctx.snout).setLength(5).add(b.pos); speed = 4;
    } else if (decoy) {
      b.state = 'decoy'; b.lured = decoy; aim.copy(decoy.pos); speed = 4.2;
      if (b.pos.distanceTo(decoy.pos) < 0.5) { b.state = 'chew'; b.t = decoy.life + 1.5; b.wander.copy(decoy.pos); decoy.fed++; game.baited?.(decoy, b, 'biter'); }
    } else if (ctx.truce && Math.hypot(b.pos.x - ctx.truce.x, b.pos.z - ctx.truce.z) < ctx.truce.call) {
      // a cleaning station at work (world.js, CLEAN): nothing bites there. The first few come and go round, as near as the work is far along, and
      // wait; any more keep to their own water. `cool` is held at the grace they will give when the truce ends, so that none strikes on the instant.
      const tr = ctx.truce, dx = b.pos.x - tr.x, dz = b.pos.z - tr.z, d = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz) + clamp(2.2 / Math.max(d, 1), 0.2, 0.7);
      b.cool = tr.grace;
      if (state.circling < tr.most) { b.state = 'circle'; state.circling++; state.stalked++; aim.set(tr.x + Math.sin(a) * tr.r, tr.y + 0.5 * Math.sin(b.wig * 0.15), tr.z + Math.cos(a) * tr.r); speed = d > tr.r + 2.5 ? 4.4 : 2.8; }
      else { if (b.state !== 'roam' || b.t <= 0) { b.state = 'roam'; b.t = rr(3, 5); b.wander.set(b.home.x + rr(-16, 16), b.home.y + rr(-1, 2), b.home.z + rr(-16, 16)); } aim.copy(b.wander); }
    } else {
      // the nearest point on the back half of the body
      let best = -1, bd = Infinity;
      for (let j = Math.ceil(N * 0.5); j <= N; j++) { const d = b.pos.distanceToSquared(J[j]); if (d < bd) { bd = d; best = j; } }
      bd = Math.sqrt(bd);
      if (b.cool <= 0 && bd < G.sense && !game.safe() && ctx.time >= b.wake) {
        b.state = 'hunt'; aim.copy(J[best]); speed = G.hunt; b.chase += dt; gap = bd;
        if (bd < 0.42 && game.bite(G.bite, best, b.pos, 'biter')) {
          b.state = 'chew'; b.t = 3.5; b.chase = 0;
          b.wander.subVectors(b.pos, ctx.snout).setLength(6).add(b.pos);
        } else if (b.chase > G.chase) { b.cool = G.rest; b.chase = 0; b.gaveUp = (b.gaveUp || 0) + 1; } // a young one gives up: it goes back to roaming, and rests before the next
      } else {
        b.chase = 0;
        if (b.state !== 'roam' || b.t <= 0) { b.state = 'roam'; b.t = rr(3, 5); b.wander.set(b.home.x + rr(-16, 16), b.home.y + rr(-1, 2), b.home.z + rr(-16, 16)); }
        aim.copy(b.wander);
      }
    }
    v2.subVectors(aim, b.pos);
    if (v2.lengthSq() > 1e-6) v2.setLength(speed);
    else v2.set(0, 0, 0);
    b.vel.lerp(v2, 1 - Math.exp(-3.5 * dt));
    b.pos.addScaledVector(b.vel, dt);
    world.pushOut(b.pos, 0.3);
    b.pos.y = clamp(b.pos.y, world.height(b.pos.x, b.pos.z) + 0.5, world.ceiling);
    b.wig += dt * (4 + b.vel.length() * 3);
    b.mesh.position.copy(b.pos); b.actor.tick(dt, b.vel.length()); b.actor.mood?.(dt, { state: b.state, near: gap });
    if (b.vel.lengthSq() > 1e-4) {
      b.mesh.rotation.y = Math.atan2(b.vel.x, b.vel.z) + Math.sin(b.wig) * 0.05;
      b.mesh.rotation.x = -Math.atan2(b.vel.y, Math.hypot(b.vel.x, b.vel.z));
    }
    if (b.state === 'hunt' && b.pos.distanceTo(ctx.snout) < 16) state.stalked++;
  }

  // ------------------------------------------------------------ anglers: a warm light in the dark, with teeth behind it
  const anglers = [];
  for (let i = 0; i < F.anglers; i++) {
    const seat = world.spots.anglers[i], [x, z] = seat || world.openSpot(30); // on the old lamp plinths, where there are any
    const actor = cast('angler'), group = actor.object, glow = actor.parts.glow;
    const home = new THREE.Vector3(x, seat ? seat[2] : world.height(x, z) + rr(1.5, 2.6), z);
    anglers.push({ group, glow, actor, pos: home.clone(), home, vel: new THREE.Vector3(), state: 'lurk', t: 0, yaw: rand() * 6.28, ph: rand() * 6.28, alive: true, bitten: false, target: 0 });
  }
  function updateAngler(a, dt, ctx) {
    near(a.pos, ctx.focus); near(a.home, ctx.focus);
    const J = ctx.joints, N = J.length - 1;
    a.t -= dt;
    let glow = 1.7 + 0.25 * Math.sin(ctx.time * 3 + a.ph), face = null;
    if (a.state === 'lurk') {
      a.pos.set(a.home.x, a.home.y + Math.sin(ctx.time * 0.7 + a.ph) * 0.25, a.home.z);
      if (a.pos.distanceTo(ctx.snout) < 12) face = ctx.snout;
      const bait = pieces.find((p) => p.kind === 'decoy' && p.life > 0.6 && !p.tough && p.pos.distanceTo(a.pos) < Math.min(7, p.pull));
      if (bait) { a.state = 'windup'; a.t = 0.7; a.bait = bait; } // a bait within reach is taken before the fish is
      else if (!game.safe()) {
        for (let j = 2; j <= N; j++) if (a.pos.distanceToSquared(J[j]) < 2.6 * 2.6) { a.state = 'windup'; a.t = 0.8; a.target = j; a.bait = null; break; }
      }
    } else if (a.state === 'windup') {
      const j = Math.min(a.target, N), at = a.bait ? a.bait.pos : J[j];
      face = at; glow = 4.4 + Math.sin(ctx.time * 40) * 0.7;
      if (!a.bait) state.flared++;
      if (a.t <= 0) { // lunge at where it is now
        v.subVectors(at, a.pos);
        a.vel.copy(v).setLength((v.length() + 0.8) / 0.24);
        a.state = 'lunge'; a.t = 0.24; a.bitten = false;
      }
    } else if (a.state === 'lunge') {
      a.pos.addScaledVector(a.vel, dt);
      glow = 3.2;
      if (a.bait) { if (!a.bitten && a.pos.distanceTo(a.bait.pos) < 0.9) { a.bitten = true; a.bait.fed++; game.baited?.(a.bait, a, 'angler'); a.bait.life = Math.min(a.bait.life, 0.3); } }
      else if (!a.bitten) for (let j = 1; j <= N; j++) if (a.pos.distanceToSquared(J[j]) < 0.62 * 0.62) { a.bitten = true; game.bite(3, j, a.pos, 'angler'); break; }
      if (a.t <= 0) { a.state = 'recover'; a.t = a.bait ? 4 : 3; a.bait = null; } // a mouthful of bait keeps it busy longer
    } else if (a.state === 'stun') { // rammed: knocked back, lamp out, harmless until it comes round
      a.pos.addScaledVector(a.vel, dt); a.vel.multiplyScalar(Math.exp(-3.5 * dt));
      glow = 0.5 + 0.3 * Math.abs(Math.sin(ctx.time * 14));
      if (a.t <= 0) { a.state = 'recover'; a.t = 1.5; }
    } else {
      a.pos.lerp(a.home, 1 - Math.exp(-0.9 * dt));
      if (a.t <= 0) a.state = 'lurk';
    }
    a.pos.y = Math.max(a.pos.y, world.height(a.pos.x, a.pos.z) + 0.7);
    if (face) { const want = Math.atan2(face.x - a.pos.x, face.z - a.pos.z); let d = want - a.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); a.yaw += d * (1 - Math.exp(-(a.state === 'windup' ? 9 : 1.2) * dt)); }
    a.group.position.copy(a.pos); a.actor.tick(dt, a.state === 'lurk' ? 0 : 1);
    a.group.rotation.y = a.yaw;
    a.group.rotation.z = a.state === 'stun' ? 0.45 * Math.sin(ctx.time * 9 + a.ph) : 0;
    a.glow.scale.setScalar(glow);
  }

  // ------------------------------------------------------------ hooks on lines from the surface
  const hooks = [];
  for (let i = 0; i < F.hooks; i++) {
    const [x, z] = world.spots.hooks[i] || world.openSpot(i === 0 && world.index === 0 ? 14 : 20); // over the paying floor, where there is one
    const group = cast('hook').object;
    hooks.push({ group, x, z, y0: world.height(x, z) + rr(2.3, 4.2), ph: rand() * 6.28, state: 'idle', t: 0, lift: 0, pos: new THREE.Vector3() });
  }
  function updateHook(h, dt, ctx) {
    const t = ctx.time;
    h.pos.set(h.x + Math.sin(t * 0.23 + h.ph * 2) * 1.4, h.y0 + Math.sin(t * 0.55 + h.ph) * 1.3 + h.lift, h.z + Math.cos(t * 0.19 + h.ph) * 1.4);
    near(h.pos, ctx.focus);
    if (h.state === 'idle') {
      if (!game.safe()) {
        const J = ctx.joints;
        for (let j = 2; j < J.length; j++) if (h.pos.distanceToSquared(J[j]) < 0.42 * 0.42) {
          if (game.bite(2, j, h.pos, 'hook')) { h.state = 'reel'; }
          break;
        }
      }
    } else if (h.state === 'reel') {
      h.lift += 11 * dt;
      if (h.lift > 34) { h.state = 'gone'; h.t = 7; h.group.visible = false; }
    } else if (h.state === 'gone') {
      h.t -= dt;
      if (h.t <= 0) { h.state = 'drop'; h.group.visible = true; }
    } else {
      h.lift = Math.max(0, h.lift - 7 * dt);
      if (h.lift <= 0) h.state = 'idle';
    }
    h.group.position.copy(h.pos);
    h.group.rotation.y = Math.sin(t * 0.4 + h.ph) * 0.6;
  }

  // ------------------------------------------------------------ loose tail pieces
  // ------------------------------------------------------------ spined drifters: they hunt nothing, and cost a segment to brush against
  const mines = [], leeches = [];
  const spawnAt = (lo, hi) => { const [x, z] = world.openSpot(20); return new THREE.Vector3(x, world.height(x, z) + rr(lo, hi), z); };
  for (let i = 0; i < ([0, 4, 6, 8, 6][world.index] || 0); i++) { const mesh = cast('drifter').object; const pos = spawnAt(1.6, 4.5); mines.push({ mesh, pos, home: pos.clone(), alive: true, ph: rand() * 6.28 }); }
  const leechOf = (GL, pos) => { const actor = cast(GL.look), mesh = actor.object; const l = { mesh, actor, grade: GL, pos, home: pos.clone(), wander: pos.clone(), vel: new THREE.Vector3(), state: 'roam', t: 0, cool: 3, joint: 0, eat: 0, crush: 0, alive: true }; leeches.push(l); return l; };
  // a home in the home water from a run of the Leeches' own (world.openSpot's rule, without its run of chance): clear of what places claim, 20 m from the start, off the rift
  const lrand = rng((((seed | 0) * 977) + LEECHES.plain.seed + world.index * 7919) >>> 0), HOME = Math.min(F.home || T, T), s0 = world.spawn;
  const leechSpot = (lo, hi, r = lrand) => { let x = 0, z = 0;
    for (let t = 0; t < 40; t++) { x = s0.x - HOME / 2 + r() * HOME; z = s0.z - HOME / 2 + r() * HOME;
      const far = (cx, cz, r) => Math.hypot(world.wrap(x - cx), world.wrap(z - cz)) > r;
      if (far(s0.x, s0.z, 20) && (world.sites || []).every(([sx, sz, r, what]) => what === 'landmark' || far(sx, sz, r * 0.75 + 2)) && (!world.rift || world.rift.in(x, z) < -3)) break; }
    return new THREE.Vector3(x, world.height(x, z) + lo + (hi - lo) * r(), z); };
  // a black swallower at home at (x, z): a Leech of the second grade, with what it has swallowed kept on it (`swallowed`, for the bloat that is to come)
  function swallowerOf(x, z, y) { const l = leechOf(LEECHES.swallower, new THREE.Vector3(x, y ?? world.height(x, z) + 3, z)); l.swallowed = 0; l.scrape = 0; l.gulp = Infinity; l.meal = null; l.tipAt = new THREE.Vector3(); l.tipOk = false; l.actor.depth?.(world.index); return l; }
  // the Workbench (main.js): 'Bring a black swallower' (at home at x, z, hunting at once) and 'Put a black swallower on my tail' (on: fastened on the tip now)
  const bringSwallower = (x, z, on = false, y) => { const l = swallowerOf(x, z, y); l.cool = 0; l.brought = true; if (on) { l.state = 'on'; l.eat = l.grade.first; l.joint = -1; game.swallower?.('on', l); } return l; };
  { const P = LEECHES.plain, n = P.count[world.index] || 0, old = Math.min(n, P.drawn[world.index] || 0);
    for (let i = 0; i < old; i++) leechOf(P, spawnAt(2, 4)); // as they always were
    for (let i = old; i < n; i++) leechOf(P, leechSpot(2, 4)); }
  { const W = LEECHES.swallower, n = W.count[world.index] || 0, own = rng((((seed | 0) * 977) + W.seed + world.index * 7919) >>> 0);
    for (let i = 0; i < n; i++) { const { x, z } = leechSpot(2, 4, own); swallowerOf(x, z); } }
  function updateMine(m, dt, ctx) {
    near(m.home, ctx.focus);
    m.pos.set(m.home.x + Math.sin(ctx.time * 0.3 + m.ph) * 1.2, m.home.y + Math.sin(ctx.time * 0.5 + m.ph) * 0.4, m.home.z + Math.cos(ctx.time * 0.27 + m.ph) * 1.2);
    m.mesh.position.copy(m.pos); m.mesh.rotation.y += dt * 0.4; m.mesh.rotation.x += dt * 0.25;
    if (m.pos.distanceToSquared(ctx.snout) < 49) state.mineNear = true;
    if (game.safe()) return;
    const J = ctx.joints;
    for (let j = 1; j < J.length; j++) if (m.pos.distanceToSquared(J[j]) < 0.55 * 0.55) { if (game.bite(1, j, m.pos, 'mine')) fell(m); break; } // (what it took leaves as one piece of the body: tail.js) // the head pushes past it; the body behind does not
  }
  // ------------------------------------------------------------ leeches: they fasten on the middle of the body and eat what the fish has eaten
  function updateLeech(l, dt, ctx) {
    near(l.pos, ctx.focus); near(l.home, ctx.focus); near(l.wander, ctx.focus);
    const J = ctx.joints, N = J.length - 1, GL = l.grade, tip = GL.where === 'tip';
    l.t -= dt; l.cool -= dt;
    if (l.state === 'on' && tip) { onTip(l, dt, ctx); return; }
    if (l.state === 'meal') { onMeal(l, dt); return; }
    if (l.state === 'on') {
      const j = Math.min(l.joint, N); l.pos.copy(J[j]); l.pos.y += 0.17; state.leeched++;
      l.eat -= dt; if (l.eat <= 0) { l.eat = GL.eat; game.leech?.(j, l.pos); }
      l.crush = ctx.coil > 0.8 ? l.crush + dt : 0;
      if (ctx.dash) { l.state = 'stun'; l.t = 2.2; l.cool = 5; l.vel.set(rr(-3, 3), 2.5, rr(-3, 3)); } // a dash throws it off
      else if (l.crush > 0.9) { fell(l); game.fed?.(l.pos, 1); } // a tight coil crushes it
      l.mesh.position.copy(l.pos); l.actor.tick(dt * 0.6, 0);
      if (j > 0) l.mesh.rotation.set(0, Math.atan2(J[j - 1].x - J[j].x, J[j - 1].z - J[j].z), 0);
      return;
    }
    let speed = GL.roam; const aim = v; let gap = Infinity;
    if (l.state === 'stun') { aim.copy(l.pos); speed = 0; l.pos.addScaledVector(l.vel, dt); l.vel.multiplyScalar(Math.exp(-2.5 * dt)); if (l.t <= 0) { l.state = 'roam'; l.vel.set(0, 0, 0); } }
    else {
      let best = -1, bd = Infinity;
      if (tip) { best = N; bd = l.pos.distanceToSquared(J[N]); }
      else for (let j = Math.ceil(N * 0.3); j <= Math.floor(N * 0.75); j++) { const d = l.pos.distanceToSquared(J[j]); if (d < bd) { bd = d; best = j; } }
      bd = Math.sqrt(bd);
      if (l.cool <= 0 && best >= 0 && bd < GL.sense && !game.safe()) {
        l.state = 'dart'; aim.copy(J[best]); speed = GL.dart; state.stalked++; gap = bd;
        if (bd < 0.4) { l.state = 'on'; l.joint = best; l.eat = GL.first; l.crush = 0; l.vel.set(0, 0, 0); if (tip) { l.tipOk = false; l.scrape = 0; game.swallower?.('on', l); } }
      } else {
        if (l.state !== 'roam' || l.t <= 0) { l.state = 'roam'; l.t = rr(3, 6); l.wander.set(l.home.x + rr(-12, 12), l.home.y + rr(-1, 2), l.home.z + rr(-12, 12)); }
        aim.copy(l.wander);
      }
      v2.subVectors(aim, l.pos);
      if (v2.lengthSq() > 1e-6) v2.setLength(speed); else v2.set(0, 0, 0);
      l.vel.lerp(v2, 1 - Math.exp(-5 * dt));
      l.pos.addScaledVector(l.vel, dt);
    }
    l.pos.y = clamp(l.pos.y, world.height(l.pos.x, l.pos.z) + 0.4, world.ceiling);
    l.mesh.position.copy(l.pos); l.actor.tick(dt, l.vel.length());
    if (tip) { l.gulp += dt; l.actor.mood?.(dt, { state: l.state, near: gap, gulp: l.gulp }); l.actor.fill?.(l.swallowed, dt); l.mesh.rotation.z = l.state === 'stun' ? 0.4 * Math.sin(ctx.time * 14) : 0; }
    if (l.vel.lengthSq() > 1e-3) l.mesh.rotation.set(-Math.atan2(l.vel.y, Math.hypot(l.vel.x, l.vel.z)), Math.atan2(l.vel.x, l.vel.z), l.mesh.rotation.z);
  }
  // the black swallower on the tail tip: its jaws round the last joint, its body trailing behind the fish; a segment every `take`; scraped off along what is solid
  const dirV = new THREE.Vector3(), tipV = new THREE.Vector3();
  function onTip(l, dt, ctx) {
    const J = ctx.joints, N = J.length - 1, GL = l.grade, S = GL.scrape, at = J[N];
    dirV.subVectors(at, J[N - 1]); if (dirV.lengthSq() < 1e-8) dirV.set(0, 0, -1); dirV.normalize(); // the way the tail points, away from the head
    l.pos.copy(at).addScaledVector(dirV, GL.mouth); state.leeched++;
    // how fast the tip is going (a joint count that changed, or a jump of the body, starts it again)
    if (l.tipOk && l.joint === N && dt > 0 && at.distanceTo(l.tipAt) < 1.5) tipV.subVectors(at, l.tipAt).divideScalar(dt); else tipV.set(0, 0, 0);
    l.tipOk = true; l.joint = N; l.tipAt.copy(at);
    l.eat -= dt; l.gulp += dt;
    if (l.eat <= 0) swallow(l, N);
    const c = scrapeContact(world, at, tipV, S.near), rub = !!c && c.along > S.speed;
    l.scrape = rub ? l.scrape + c.along * dt : Math.max(0, l.scrape - S.fade * dt); l.rub = rub ? c.along : 0;
    if (rub) { l.sparkT = (l.sparkT || 0) - dt; if (l.sparkT <= 0) { l.sparkT = S.spark; spark(c.at, l.pos, l.scrape / S.need); l.rasps = (l.rasps || 0) + 1; game.swallower?.('rasp', l, l.scrape / S.need); } l.touch = c.c; }
    if (l.scrape >= S.need) { // scraped off: it tumbles away stunned, and a ram takes it now
      l.state = 'stun'; l.t = S.stun; l.cool = S.cool; l.scrape = 0; l.tipOk = false; l.vel.copy(dirV).multiplyScalar(2.2).add(v2.set(rr(-1, 1), 1.6, rr(-1, 1)));
      for (let i = 0; i < 6; i++) spark(c.at, l.pos, 1);
      game.swallower?.('off', l);
    }
    l.mesh.position.copy(l.pos); l.mesh.rotation.set(Math.asin(clamp(dirV.y, -1, 1)), Math.atan2(-dirV.x, -dirV.z), 0.12 * Math.sin(ctx.time * 9) * Math.min(1, l.scrape * 3));
    l.actor.tick(dt * 0.6, 0); l.actor.mood?.(dt, { state: 'on', gulp: l.gulp }); l.actor.fill?.(l.swallowed, dt);
  }
  // a segment of the fish, taken as a bite; the piece the bite leaves (tail.js draws it) goes into its mouth instead of drifting off
  function swallow(l, N) {
    const before = pieces.length;
    if (!game.bite(1, N, l.pos, 'swallower')) { l.eat = 0.3; return; } // (the fish cannot be hurt just now: it tries again in a moment)
    l.eat = l.grade.take;
    const p = pieces.length > before ? pieces[pieces.length - 1] : null;
    if (p && p.kind === 'debris') { l.swallowed++; l.gulp = 0; p.swallow = l; p.life = Math.min(p.life, 0.8); p.vel.set(0, 0, 0); game.swallower?.('gulp', l); } // (no piece: the Cap took it, or the dive ended)
  }
  // a shed tail with a black swallower on it: the tail is its meal, and it stays with it until it is eaten; then it goes back to its water
  function onMeal(l, dt) {
    const p = l.meal, m = p && p.model;
    if (!p || p.dead || p.life <= 0) { l.state = 'roam'; l.meal = null; l.cool = l.grade.meal; l.vel.set(0, 0, 0); return; }
    if (m && m.bones && m.bones[m.N - 1]) { m.holder.updateMatrixWorld(true); m.bones[m.N - 1].getWorldPosition(tipV); m.bones[Math.max(m.M, m.N - 2)].getWorldPosition(dirV); dirV.subVectors(tipV, dirV); }
    else { tipV.copy(p.pos); dirV.set(0, 0, -1); }
    if (dirV.lengthSq() < 1e-8) dirV.set(0, 0, -1); dirV.normalize();
    l.pos.copy(tipV).addScaledVector(dirV, l.grade.mouth); l.gulp += dt;
    l.mesh.position.copy(l.pos); l.mesh.rotation.set(Math.asin(clamp(dirV.y, -1, 1)), Math.atan2(-dirV.x, -dirV.z), 0);
    l.actor.tick(dt * 0.6, 0); l.actor.mood?.(dt, { state: 'on', gulp: l.gulp }); l.actor.fill?.(l.swallowed, dt);
  }
  // the scrape's sign: sparks off the swallower where the tail meets the stone, more and brighter as it nears coming off
  const sparks = [];
  function spark(at, from, k) {
    let s = sparks.find((o) => o.life <= 0);
    if (!s) { if (sparks.length >= 24) return; s = { mesh: add(sprite('#ffe6b8', 0.14)), vel: new THREE.Vector3(), life: 0 }; sparks.push(s); }
    s.mesh.position.set(at.x + rr(-0.06, 0.06), at.y + rr(-0.06, 0.06), at.z + rr(-0.06, 0.06)); s.vel.set(from.x - at.x, from.y - at.y, from.z - at.z).setLength(rr(0.8, 2)).add(v2.set(rr(-1, 1), rr(0.2, 1.4), rr(-1, 1)));
    s.life = s.full = rr(0.25, 0.45); s.size = 0.1 + 0.16 * k; s.mesh.visible = true;
  }
  function updateSparks(dt) { for (const s of sparks) { if (s.life <= 0) continue; s.life -= dt; s.mesh.position.addScaledVector(s.vel, dt); s.vel.multiplyScalar(Math.exp(-3 * dt)); s.vel.y -= 1.5 * dt;
    s.mesh.scale.setScalar(s.size * Math.max(0, s.life / s.full)); if (s.life <= 0) s.mesh.visible = false; } }

  const pieces = [];
  const circle = new THREE.BufferGeometry().setFromPoints(Array.from({ length: 49 }, (_, i) => new THREE.Vector3(Math.sin((i / 48) * Math.PI * 2), 0, Math.cos((i / 48) * Math.PI * 2))));
  owned.push({ dispose: () => circle.dispose() });
  const baitLine = (opacity) => mat(new THREE.LineBasicMaterial({ color: '#ff9db8', transparent: true, opacity, depthWrite: false, fog: false }));
  const threadGeo = new THREE.BufferGeometry(); threadGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(32 * 3), 3));
  owned.push({ dispose: () => threadGeo.dispose() });
  const threads = add(new THREE.LineSegments(threadGeo, baitLine(0.55)));
  threads.frustumCulled = false;
  function spawnPiece(pos, kind, fx = null) {
    const mesh = add(new THREE.Mesh(geometry('tailpiece'), body)); // a shed tail is its component, in the oarfish's own colours
    mesh.rotation.order = 'YXZ';
    let glow = null;
    if (kind === 'decoy') { glow = sprite('#ff9db8', 2.2); mesh.add(glow); }
    const p = { mesh, glow, kind, fx, pos: pos.clone(), vel: new THREE.Vector3(rr(-0.5, 0.5), rr(0.1, 0.5), rr(-0.5, 0.5)), life: kind === 'decoy' ? 7 : 2.6, full: 7, pull: 22, fed: 0, age: 0, tough: false, ph: rand() * 6.28, yaw: rand() * 6.28 };
    if (kind === 'decoy') {
      p.ring = add(new THREE.Line(circle, baitLine(0.8))); p.ping = add(new THREE.Line(circle, baitLine(0.9)));
      for (const o of [p.ring, p.ping]) o.frustumCulled = false;
    }
    pieces.push(p);
    if (kind === 'decoy') for (const l of leeches) if (l.alive && l.state === 'on' && l.grade.where === 'tip') { l.state = 'meal'; l.meal = p; l.scrape = 0; game.swallower?.('shed', l); } // a black swallower goes with a shed tail
    return p;
  }
  function updatePiece(p, dt, ctx) {
    p.life -= dt;
    p.vel.multiplyScalar(Math.exp(-1.3 * dt));
    p.vel.y -= 0.22 * dt;
    p.pos.addScaledVector(p.vel, dt);
    if (p.swallow) { const l = p.swallow; v2.copy(l.pos).addScaledVector(dirV.set(Math.sin(l.mesh.rotation.y), 0, Math.cos(l.mesh.rotation.y)), 0.2); p.pos.lerp(v2, 1 - Math.exp(-9 * dt)); } // going down a black swallower's throat
    if (p.push) p.pos.addScaledVector(p.push, dt); // a bait that swims off on its own
    p.pos.y = Math.max(p.pos.y, world.height(p.pos.x, p.pos.z) + 0.25);
    p.yaw += dt * (p.kind === 'decoy' ? 2.4 : 1.2);
    p.mesh.position.copy(p.pos);
    p.mesh.rotation.set(Math.sin(ctx.time * 7 + p.ph) * 0.3, p.yaw + Math.sin(ctx.time * 9 + p.ph) * 0.5, 0);
    p.mesh.scale.setScalar(clamp(p.life / 0.8, 0, 1) * (p.kind === 'decoy' ? 1.5 : 1.1));
    if (p.glow) p.glow.scale.setScalar(2.2 + Math.sin(ctx.time * 10) * 0.5 + 0.6 * Math.min(p.fed, 4));
    p.age += dt;
    if (p.ring) {
      p.ring.position.copy(p.pos); p.ring.scale.setScalar(0.35 + 0.75 * clamp(p.life / p.full, 0, 1)); // runs down with what is left of it
      const k = clamp(p.age / 0.7, 0, 1); p.ping.visible = k < 1;
      p.ping.position.copy(p.pos); p.ping.scale.setScalar(0.5 + 9 * k); p.ping.material.opacity = 0.9 * (1 - k); // the call going out
    }
    if (p.life <= 0) { scene.remove(p.mesh); if (p.ring) { scene.remove(p.ring); scene.remove(p.ping); } p.dead = true; }
  }

  // ctx: { joints, snout, focus, time, fear, truce }  (fear: how close to the head a biter dares to come; truce: a cleaning station at work, { x, y, z, r, call, most, grace }, or null)
  function update(dt, ctx) {
    state.stalked = 0; state.flared = 0; state.leeched = 0; state.circling = 0; state.mineNear = false;
    for (const m of mines) if (m.alive) updateMine(m, dt, ctx);
    for (const l of leeches) if (l.alive) updateLeech(l, dt, ctx);
    for (const pk of packs) updatePack(pk, dt, ctx);
    for (const b of biters) if (b.alive) (b.pack ? updateSquid : updateBiter)(b, dt, ctx);
    for (const a of anglers) if (a.alive) updateAngler(a, dt, ctx);
    for (const h of hooks) updateHook(h, dt, ctx);
    for (const p of pieces) updatePiece(p, dt, ctx);
    updateSparks(dt);
    for (let i = pieces.length - 1; i >= 0; i--) if (pieces[i].dead) pieces.splice(i, 1);
    { // a thread from each bait to everything it is pulling, so the player sees what it bought
      const arr = threadGeo.attributes.position.array; let n = 0;
      const tie = (from, to) => { if (n < 16) { arr.set([from.x, from.y, from.z, to.x, to.y, to.z], n * 6); n++; } };
      for (const b of biters) if (b.alive && b.lured && !b.lured.dead) tie(b.lured.pos, b.pos);
      for (const a of anglers) if (a.alive && a.bait && !a.bait.dead) tie(a.bait.pos, a.pos);
      state.lured = n;
      threadGeo.setDrawRange(0, n * 2); threadGeo.attributes.position.needsUpdate = true;
    }
    state.danger = clamp(state.stalked * 0.45 + state.flared * 0.8 + state.leeched * 0.5, 0, 1);
  }

  // a dash that meets a hunter head-on. A biter is small enough to be broken by it; an angler is knocked silly
  const fell = (h) => { h.alive = false; (h.mesh || h.group).visible = false; if (h.lured !== undefined) h.lured = null; };
  // stop every hunter within reach for a while (only: 'angler' or 'biter' to spare the other kind)
  function stun(pos, radius, seconds, only = null) {
    let n = 0;
    if (only !== 'angler') for (const b of biters) if (b.alive && b.pos.distanceTo(pos) < radius) { if (b.grade.stunOnly) daze(b, seconds); else { b.state = 'stun'; b.t = seconds; } n++; }
    if (only !== 'biter') for (const a of anglers) if (a.alive && a.pos.distanceTo(pos) < radius) { a.state = 'stun'; a.t = seconds; a.vel.set(0, 0, 0); a.bait = null; n++; }
    return n;
  }
  // a burst: biters within reach are broken, anglers stunned
  function blast(pos, radius) {
    const got = [];
    for (const b of biters) if (b.alive && b.pos.distanceTo(pos) < radius) { if (b.grade.stunOnly) { daze(b, b.grade.stun.blast); continue; } fell(b); got.push({ kind: 'biter', pos: b.pos.clone(), food: 1, killed: true }); } // (a Humboldt squid is stunned, as an angler is)
    for (const m of mines) if (m.alive && m.pos.distanceTo(pos) < radius) { fell(m); got.push({ kind: 'mine', pos: m.pos.clone(), food: 1, killed: true }); }
    for (const l of leeches) if (l.alive && l.state !== 'on' && l.pos.distanceTo(pos) < radius) { fell(l); got.push({ kind: 'leech', pos: l.pos.clone(), food: 1, killed: true }); }
    stun(pos, radius + 0.5, 3, 'angler');
    return got;
  }
  function kill(h) { if (!h || !h.alive) return null; fell(h); return { pos: h.pos.clone() }; }
  // the Spine's kill (main.js, spinekill.js): taken out of the hunt as kill() takes it, but its body is left showing, for the death to be drawn on (spinekill.js hides it when done)
  function spineKill(h) { if (!h || !h.alive) return null; h.alive = false; if (h.lured !== undefined) h.lured = null; if (h.state !== undefined) h.state = 'dead'; if (h.mark) h.mark.visible = false; return h; }
  function ram(snout, forward, tusk = 0) {
    const got = [];
    for (const m of mines) if (m.alive && m.pos.distanceToSquared(snout) < 0.8 * 0.8) { fell(m); got.push({ kind: 'mine', pos: m.pos.clone(), food: 1 + tusk, killed: true }); } // head first, a drifter just breaks
    for (const l of leeches) if (l.alive && l.state !== 'on' && l.pos.distanceToSquared(snout) < 0.7 * 0.7) { fell(l); got.push({ kind: 'leech', pos: l.pos.clone(), food: 1 + tusk, killed: true }); }
    if (tusk) for (const a of anglers) if (a.alive && a.pos.distanceToSquared(snout) < 1.3 * 1.3) { fell(a); got.push({ kind: 'angler', pos: a.pos.clone(), food: 3, killed: true }); }
    for (const b of biters) if (b.alive && b.grade.stunOnly && !tusk && b.pos.distanceToSquared(snout) < b.grade.ram ** 2) { // without the Tusk a ram only stuns a Humboldt squid, as it does an angler
      if (out(b)) continue; daze(b, b.grade.stun.ram, forward); got.push({ kind: 'biter', pos: b.pos.clone(), food: 0, killed: false, stunned: true }); }
    // (the job "solid", 5 Dec) a Tail-biter (young or grown) chewing a bait (`chew` with the bait it was lured by, `lured`: a shed tail, the Pearl's bait;
    // not one chewing what it bit off the body, nor one still closing on a bait) is rammed also when it lies under the snout, within its `ram` across and up to BAIT_UNDER below: a bait sunk in a hollow
    // of the bed is chewed lower than a head kept 0.7 m off the bed can come (tools/bait_hollow.mjs). Any other state, and the Humboldt squid, as before
    const under = (b) => b.lured && b.state === 'chew' && !b.grade.stunOnly && (() => { const dy = snout.y - b.pos.y, r = b.grade.ram || 0.85; return dy >= 0 && dy <= BAIT_UNDER && (b.pos.x - snout.x) ** 2 + (b.pos.z - snout.z) ** 2 < r * r; })();
    for (const b of biters) if (b.alive && !(b.grade.stunOnly && !tusk) && (b.pos.distanceToSquared(snout) < (b.grade.ram || 0.85) ** 2 || under(b))) { b.alive = false; b.mesh.visible = false; got.push({ kind: 'biter', pos: b.pos.clone(), food: (b.lured ? 2 : 1) + tusk, killed: true, baited: !!b.lured }); b.lured = null; } // broken at the bait, it is worth more
    for (const a of anglers) if (a.alive && a.state !== 'stun' && a.pos.distanceToSquared(snout) < 1.3 * 1.3) { a.state = 'stun'; a.t = 3.2; a.vel.copy(forward).multiplyScalar(5); got.push({ kind: 'angler', pos: a.pos.clone(), food: 0, killed: false }); }
    return got;
  }

  // hunters the body has gone round: `ringed(pos, room)` is the game's own test, `room` how wide the hunter is
  // A Humboldt squid ringed is held, not taken (stunOnly): stunned, and kept so while the body stays round it (ringed's third argument: it has been
  // held already, so the game need not show the ring closing again); it is returned once, as { held: true, food: 0 }, when it is first held
  function catchWith(ringed) {
    const got = [];
    for (const b of biters) if (b.alive && b.grade.stunOnly) { const held = b.state === 'stun' && b.held;
      if (ringed(b.pos, b.grade.room, held)) { if (!held) got.push({ pos: b.pos.clone(), food: 0, kind: 'biter', held: true }); daze(b, b.grade.stun.held); b.t = b.grade.stun.held; b.held = true; } }
    for (const b of biters) if (b.alive && !b.grade.stunOnly && ringed(b.pos, b.grade.room || 0.22)) { b.alive = false; b.mesh.visible = false; got.push({ pos: b.pos.clone(), food: 3, kind: 'biter' }); }
    for (const m of mines) if (m.alive && ringed(m.pos, 0.35)) { fell(m); got.push({ pos: m.pos.clone(), food: 2, kind: 'mine' }); }
    for (const l of leeches) if (l.alive && l.state !== 'on' && ringed(l.pos, 0.18)) { fell(l); got.push({ pos: l.pos.clone(), food: 2, kind: 'leech' }); }
    for (const a of anglers) if (a.alive && ringed(a.pos, 0.72)) { a.alive = false; a.group.visible = false; got.push({ pos: a.pos.clone(), food: 6, kind: 'angler' }); }
    return got;
  }
  function dispose() {
    for (const o of owned) { if (o.isObject3D) scene.remove(o); else o.dispose(); } // (the bait's threads and the rings' circle are this band's own: they were never let go, a geometry a band on the GPU, qa9)
    for (const a of actors) a.dispose();
    for (const m of materials) m.dispose();
  }

  // ------------------------------------------------------------ the octopus's garden is safe ground (the owner, 29 Nov): no hunter's HOME lies near it, in any band
  // Every hunter is laid as it always was, with every number drawn where it always was (so nothing else in the band moves); then a home that lies within
  // its kind's keep-clear (OCTOGARDEN.keep, past the garden's own ground) is moved, from a run of numbers of its own (seed * 977 + OCTOGARDEN.seed + 2 +
  // band * 7919), to a spot in the home water clear of it, of the start (20 m), of what places claim and of the rift (world.openSpot's rule, without its
  // run of chance). A hunter already chasing the fish may still follow it in: only where it lives is kept away. `moved` lists what moved, for the tools.
  const garden = laid0 !== undefined ? laid0 : layGarden(world, seed, world.index, shellSpots(world, { seed, floor: world.index, count: world.hall ? 2 : 3 })), moved = [];
  if (garden) {
    const K = OCTOGARDEN.keep, grand = rng((((seed | 0) * 977) + OCTOGARDEN.seed + 2 + world.index * 7919) >>> 0), HW = Math.min(F.home || T, T), s0 = world.spawn;
    const gap = (x, z) => Math.hypot(world.wrap(x - garden.x), world.wrap(z - garden.z)) - garden.R;
    const away = (x, z, keep) => { for (let t = 0; t < 80; t++) { const nx = s0.x - HW / 2 + grand() * HW, nz = s0.z - HW / 2 + grand() * HW, far = (cx, cz, r) => Math.hypot(world.wrap(nx - cx), world.wrap(nz - cz)) > r;
        if (gap(nx, nz) > keep + 1 && far(s0.x, s0.z, 20) && (world.sites || []).every(([sx, sz, r, what]) => what === 'landmark' || far(sx, sz, r * 0.75 + 2)) && (!world.rift || world.rift.in(nx, nz) < -3)) return [nx, nz]; }
      const dx = world.wrap(x - garden.x), dz = world.wrap(z - garden.z), d = Math.hypot(dx, dz) || 1, to = garden.R + keep + 1; return [garden.x + (dx / d) * to, garden.z + (dz / d) * to]; }; // (never needed in the worlds tried)
    const lift = (v, x, z) => { const up = v.y - world.height(v.x, v.z); v.set(x, world.height(x, z) + up, z); };
    for (const b of biters) { if (b.pack || b.grade === BITERS.young) continue; const k = K.grown; if (gap(b.home.x, b.home.z) > k) continue; // (the young are laid clear by layYoung)
      const [x, z] = away(b.home.x, b.home.z, k); moved.push({ kind: 'grown', from: [b.home.x, b.home.z], to: [x, z] }); lift(b.home, x, z); b.pos.copy(b.home); b.wander.copy(b.home); b.mesh.position.copy(b.pos); }
    for (const pk of packs) { if (gap(pk.home.x, pk.home.z) > K.mega) continue; const [x, z] = away(pk.home.x, pk.home.z, K.mega); moved.push({ kind: 'mega', from: [pk.home.x, pk.home.z], to: [x, z] }); rehome(pk, x, z); }
    for (const l of leeches) { const k = l.grade === LEECHES.swallower ? K.swallower : K.leech; if (gap(l.home.x, l.home.z) > k) continue;
      const [x, z] = away(l.home.x, l.home.z, k); moved.push({ kind: l.grade === LEECHES.swallower ? 'swallower' : 'leech', from: [l.home.x, l.home.z], to: [x, z] }); lift(l.home, x, z); l.pos.copy(l.home); l.wander.copy(l.home); l.actor.object.position.copy(l.pos); }
    for (const a of anglers) { if (gap(a.home.x, a.home.z) > K.angler) continue; const [x, z] = away(a.home.x, a.home.z, K.angler); moved.push({ kind: 'angler', from: [a.home.x, a.home.z], to: [x, z] });
      a.home.set(x, world.height(x, z) + 2, z); a.pos.copy(a.home); a.group.position.copy(a.pos); } // (off its lamp plinth, if it had one: it lurks over the open bed)
    for (const h of hooks) { if (gap(h.x, h.z) > K.hook) continue; const [x, z] = away(h.x, h.z, K.hook); moved.push({ kind: 'hook', from: [h.x, h.z], to: [x, z] }); h.y0 += world.height(x, z) - world.height(h.x, h.z); h.x = x; h.z = z; }
    for (const m of mines) { if (gap(m.home.x, m.home.z) > K.drifter) continue; const [x, z] = away(m.home.x, m.home.z, K.drifter); moved.push({ kind: 'drifter', from: [m.home.x, m.home.z], to: [x, z] }); lift(m.home, x, z); m.pos.copy(m.home); m.mesh.position.copy(m.pos); }
  }
  // ------------------------------------------------------------ the Keeper's basin is nobody's home (the 3rd band since the swap of 29 Nov: world.keeperGround.basin)
  // As for the garden above: every hunter is laid as it always was; then a home within the basin's keep-clear (his leash and reach, and `BASIN_KEEP` more) is
  // moved, from a run of numbers of its own (seed * 977 + 61331 + band * 7919), to a spot in the home water clear of it, of the garden, of the start (20 m),
  // of what places claim and of the rift. (Most already keep off it: openSpot keeps off the basin's claim; what came nearest were the two that keep by the
  // cleaning station.) `moved` lists these too, kind 'basin:<kind>'.
  const kg0 = world.keeperGround;
  if (kg0?.basin && kg0.ground) {
    const KR = kg0.ground.leash + kg0.ground.reach + BASIN_KEEP, brand = rng((((seed | 0) * 977) + 61331 + world.index * 7919) >>> 0), HW = Math.min(F.home || T, T), s0 = world.spawn;
    // (gapG: clear of the octopus's garden by the kind's own keep-clear, OCTOGARDEN.keep, as the garden's moves above; it was a flat 8 m, which put a home
    // moved off the basin inside the garden's keep-clear in 6 of 60 worlds, qa-swap. A home by the cleaning station, one of its two seats, is moved round the
    // station, no number drawn, so the station keeps its two hunters, as the promise has it: moved anywhere, 9 of 49 worlds' stations were left with one.)
    const KG = OCTOGARDEN.keep, gapB = (x, z) => Math.hypot(world.wrap(x - kg0.x), world.wrap(z - kg0.z)) - KR, gapG = (x, z, kind) => (garden ? Math.hypot(world.wrap(x - garden.x), world.wrap(z - garden.z)) - garden.R - (KG[kind] ?? 8) - 1 : 1);
    const st0 = world.react?.stations?.[0], seat = (x, z) => st0 && Math.hypot(world.wrap(x - st0.x), world.wrap(z - st0.z)) < 15.5;
    const free = (nx, nz, kind) => { const far = (cx, cz, r) => Math.hypot(world.wrap(nx - cx), world.wrap(nz - cz)) > r;
      return gapB(nx, nz) > 1 && gapG(nx, nz, kind) > 0 && far(s0.x, s0.z, 20) && (world.sites || []).every(([sx, sz, r, what]) => what === 'landmark' || far(sx, sz, r * 0.75 + 2)) && (!world.rift || world.rift.in(nx, nz) < -3); };
    const away = (x, z, kind) => { if (seat(x, z)) for (const r of [15, 18, 22, 26]) for (let k = 0; k < 24; k++) { const a = Math.atan2(world.wrap(x - st0.x), world.wrap(z - st0.z)) + Math.ceil(k / 2) * 0.2618 * (k % 2 ? 1 : -1), nx = st0.x + Math.sin(a) * r, nz = st0.z + Math.cos(a) * r; if (free(nx, nz, kind)) return [nx, nz]; }
      for (let t = 0; t < 120; t++) { const nx = s0.x - HW / 2 + brand() * HW, nz = s0.z - HW / 2 + brand() * HW; if (free(nx, nz, kind)) return [nx, nz]; }
      const dx = world.wrap(x - kg0.x), dz = world.wrap(z - kg0.z), d = Math.hypot(dx, dz) || 1; return [kg0.x + (dx / d) * (KR + 1), kg0.z + (dz / d) * (KR + 1)]; };
    const lift = (v, x, z) => { const up = v.y - world.height(v.x, v.z); v.set(x, world.height(x, z) + up, z); };
    for (const b of biters) { if (b.pack || gapB(b.home.x, b.home.z) > 0) continue; const [x, z] = away(b.home.x, b.home.z, b.grade === BITERS.young ? 'young' : 'grown'); moved.push({ kind: 'basin:biter', from: [b.home.x, b.home.z], to: [x, z] }); lift(b.home, x, z); b.pos.copy(b.home); b.wander.copy(b.home); b.mesh.position.copy(b.pos); }
    for (const pk of packs) { if (gapB(pk.home.x, pk.home.z) > 0) continue; const [x, z] = away(pk.home.x, pk.home.z, 'mega'); moved.push({ kind: 'basin:mega', from: [pk.home.x, pk.home.z], to: [x, z] }); rehome(pk, x, z); }
    for (const l of leeches) { if (gapB(l.home.x, l.home.z) > 0) continue; const [x, z] = away(l.home.x, l.home.z, l.grade === LEECHES.swallower ? 'swallower' : 'leech'); moved.push({ kind: 'basin:leech', from: [l.home.x, l.home.z], to: [x, z] }); lift(l.home, x, z); l.pos.copy(l.home); l.wander.copy(l.home); l.actor.object.position.copy(l.pos); }
    for (const a of anglers) { if (gapB(a.home.x, a.home.z) > 0) continue; const [x, z] = away(a.home.x, a.home.z, 'angler'); moved.push({ kind: 'basin:angler', from: [a.home.x, a.home.z], to: [x, z] }); a.home.set(x, world.height(x, z) + 2, z); a.pos.copy(a.home); a.group.position.copy(a.pos); }
    for (const h of hooks) { if (gapB(h.x, h.z) > 0) continue; const [x, z] = away(h.x, h.z, 'hook'); moved.push({ kind: 'basin:hook', from: [h.x, h.z], to: [x, z] }); h.y0 += world.height(x, z) - world.height(h.x, h.z); h.x = x; h.z = z; }
    for (const m of mines) { if (gapB(m.home.x, m.home.z) > 0) continue; const [x, z] = away(m.home.x, m.home.z, 'drifter'); moved.push({ kind: 'basin:drifter', from: [m.home.x, m.home.z], to: [x, z] }); lift(m.home, x, z); m.pos.copy(m.home); m.mesh.position.copy(m.pos); }
  }
  // ------------------------------------------------------------ the band's landmark is nobody's home (landmarks.js: the temple, the coiled ancestor, the colonnade)
  // (the garden's and the basin's moves above pass over its ground, as openSpot does, so that they draw as they always did; what they put on it is moved here)
  // As for the garden and the basin: every hunter is laid as it always was (openSpot passes over the landmark's ground, so no number is drawn differently);
  // then a home within its kind's keep-clear past the landmark's ground (LANDMARKS.homes) is moved, from a run of numbers of its own (seed * 977 +
  // LANDMARKS.seed + band * 7919), to a spot in the home water clear of it, of the garden, the basin, the start (20 m), what places claim and the rift.
  // `moved` lists these too, kind 'landmark:<kind>', with the hunter's index in its list (`i`) for the tools.
  const LM = world.landmark;
  if (LM && LM.ground) {
    const KL = LANDMARKS.homes, lrand = rng((((seed | 0) * 977) + LANDMARKS.seed + world.index * 7919) >>> 0), HW = Math.min(F.home || T, T), s0 = world.spawn, KG = OCTOGARDEN.keep;
    const gapL = (x, z) => Math.min(...LM.ground.map(([gx, gz, r]) => Math.hypot(world.wrap(x - gx), world.wrap(z - gz)) - r));
    let youngSelf = -1; // (the full check of 5 Dec: a young Tail-biter moved off the landmark keeps the rules it was laid by, layYoung's `free`: since the temple grew (temple2, 4 Dec) the move put one 23 m from the Keeper's ground or 12 m from another young one in about one generated world in ten; none in the frozen world)
    const free = (nx, nz, kind) => { const far = (cx, cz, r) => Math.hypot(world.wrap(nx - cx), world.wrap(nz - cz)) > r;
      return gapL(nx, nz) > (KL[kind] ?? 6) + 1 && (kind !== 'young' || !laid?.free || laid.free(nx, nz, youngSelf)) && (!garden || far(garden.x, garden.z, garden.R + (KG[kind] ?? 8) + 1)) && (!kg0?.basin || far(kg0.x, kg0.z, kg0.ground.leash + kg0.ground.reach + BASIN_KEEP + 1))
        && far(s0.x, s0.z, 20) && (world.sites || []).every(([sx, sz, r, what]) => far(sx, sz, what === 'landmark' ? r + (KL[kind] ?? 6) : r * 0.75 + 2)) && (!world.rift || world.rift.in(nx, nz) < -3); };
    const away = (x, z, kind) => { for (let t = 0; t < 160; t++) { const nx = s0.x - HW / 2 + lrand() * HW, nz = s0.z - HW / 2 + lrand() * HW; if (free(nx, nz, kind)) return [nx, nz]; }
      const [gx, gz, r] = LM.ground[0], dx = world.wrap(x - gx), dz = world.wrap(z - gz), d = Math.hypot(dx, dz) || 1, to = r + (KL[kind] ?? 6) + 30; return [gx + (dx / d) * to, gz + (dz / d) * to]; }; // (never needed in the worlds tried)
    const near = (x, z, kind) => gapL(x, z) <= (KL[kind] ?? 6);
    const lift = (v, x, z) => { const up = v.y - world.height(v.x, v.z); v.set(x, world.height(x, z) + up, z); };
    biters.forEach((b, i) => { if (b.pack) return; const kind = b.grade === BITERS.young ? 'young' : 'grown'; if (!near(b.home.x, b.home.z, kind)) return; youngSelf = i; const [x, z] = away(b.home.x, b.home.z, kind); youngSelf = -1; if (kind === 'young' && laid?.[i]) { laid[i][0] = x; laid[i][1] = z; } moved.push({ kind: `landmark:${kind}`, i, from: [b.home.x, b.home.z], to: [x, z] }); lift(b.home, x, z); b.pos.copy(b.home); b.wander.copy(b.home); b.mesh.position.copy(b.pos); });
    packs.forEach((pk, i) => { if (!near(pk.home.x, pk.home.z, 'mega')) return; const [x, z] = away(pk.home.x, pk.home.z, 'mega'); moved.push({ kind: 'landmark:mega', i, from: [pk.home.x, pk.home.z], to: [x, z] }); rehome(pk, x, z); });
    leeches.forEach((l, i) => { const kind = l.grade === LEECHES.swallower ? 'swallower' : 'leech'; if (!near(l.home.x, l.home.z, kind)) return; const [x, z] = away(l.home.x, l.home.z, kind); moved.push({ kind: `landmark:${kind}`, i, from: [l.home.x, l.home.z], to: [x, z] }); lift(l.home, x, z); l.pos.copy(l.home); l.wander.copy(l.home); l.actor.object.position.copy(l.pos); });
    anglers.forEach((a, i) => { if (!near(a.home.x, a.home.z, 'angler')) return; const [x, z] = away(a.home.x, a.home.z, 'angler'); moved.push({ kind: 'landmark:angler', i, from: [a.home.x, a.home.z], to: [x, z] }); a.home.set(x, world.height(x, z) + 2, z); a.pos.copy(a.home); a.group.position.copy(a.pos); });
    hooks.forEach((h, i) => { if (!near(h.x, h.z, 'hook')) return; const [x, z] = away(h.x, h.z, 'hook'); moved.push({ kind: 'landmark:hook', i, from: [h.x, h.z], to: [x, z] }); h.y0 += world.height(x, z) - world.height(h.x, h.z); h.x = x; h.z = z; });
    mines.forEach((m, i) => { if (!near(m.home.x, m.home.z, 'drifter')) return; const [x, z] = away(m.home.x, m.home.z, 'drifter'); moved.push({ kind: 'landmark:drifter', i, from: [m.home.x, m.home.z], to: [x, z] }); lift(m.home, x, z); m.pos.copy(m.home); m.mesh.position.copy(m.pos); });
  }
  // ------------------------------------------------------------ (freeze) a Leech's home set by hand in the frozen file (bed24, 5 Dec)
  // world/frozen.js writes every band's Leeches' homes under `modules.leeches` ([x, z, grade]) for reference; one that tools/world_edit.mjs
  // `move-home` has moved carries a fourth entry ('hand') and is read here, after every other rule has laid it: that Leech lives there. Nothing else
  // is read, so an unedited file is the generated band to the bit. (The first: world 130's black swallower on the 5th band, 16 m off the palace
  // gate on the straight way down to it; every fish that swam to the gate took it into the Sum's hall on its tail.)
  { const own = world.layout?.band?.modules?.leeches, fr = world.layout?.band?.frame || [0, 0];
    if (own) own.forEach((h, i) => { const l = leeches[i]; if (!h || h[3] !== 'hand') return; if (!l) { console.warn(`world/edits.js: the hand-set home of Leech ${i + 1} names a Leech this band does not lay (an orphan; run node tools/frozen_check.mjs)`); return; } const x = ((h[0] - fr[0]) % T + T) % T, z = ((h[1] - fr[1]) % T + T) % T, up = l.home.y - world.height(l.home.x, l.home.z);
      moved.push({ kind: 'file:leech', i, from: [l.home.x, l.home.z], to: [x, z] }); l.home.set(x, world.height(x, z) + up, z); l.pos.copy(l.home); l.wander.copy(l.home); l.actor.object.position.copy(l.pos); }); }
  // the hunters chasing the fish now within `r` of (x, z) (the octopus hides from them: garden.js). Chasing: a Tail-biter hunting, a pack closing or
  // striking, a Leech darting or fastened on, a black swallower likewise, an angler winding up or lunging
  function chasers(x, z, r) { const out = [], r2 = r * r, close = (p) => (p.x - x) ** 2 + (p.z - z) ** 2 < r2;
    for (const b of biters) if (b.alive && (b.state === 'hunt' || (b.pack && b.alive && (b.pack.phase === 'close' || b.pack.phase === 'strike') && b.state !== 'flee' && b.state !== 'stun' && b.state !== 'retreat' && b.state !== 'decoy' && b.state !== 'chew')) && close(b.pos)) out.push(b);
    for (const l of leeches) if (l.alive && (l.state === 'dart' || l.state === 'on') && close(l.pos)) out.push(l);
    for (const a of anglers) if (a.alive && (a.state === 'windup' || a.state === 'lunge') && close(a.pos)) out.push(a);
    return out; }
  // something has made the tail-biters near `pos` start back: for `seconds` they make off from the head
  function startle(pos, radius, seconds) { let n = 0; for (const b of biters) if (b.alive && b.state !== 'stun' && b.state !== 'retreat' && b.state !== 'chew' && b.pos.distanceTo(pos) < radius) { b.state = 'flee'; b.t = seconds; n++; } return n; }
  // The descent's respawn (main.js, RESPAWN): one that was killed comes back at its own home, as it was laid (never one more than the band laid: the same one
  // comes back), and one alive is sent home and calmed (`calm`: on a death, so the nest is not met by a chase). A pack comes back whole.
  function revive(h, calm = false) {
    if (!h) return false;
    const was = h.alive;
    if (!was || calm) {
      h.alive = true; h.pos.copy(h.home); h.vel?.set(0, 0, 0); h.wander?.copy?.(h.home); h.t = 0; h.lured = h.lured === undefined ? undefined : null;
      if (h.state !== undefined) h.state = h.group ? 'lurk' : 'roam';
      if (h.cool !== undefined) h.cool = 2; if (h.chase !== undefined) h.chase = 0; if (h.bait !== undefined) h.bait = null; if (h.joint !== undefined) { h.joint = 0; h.eat = 0; h.crush = 0; }
      if (h.mark) h.mark.visible = false; (h.mesh || h.group).visible = true; if (h.mesh?.position) h.mesh.position.copy(h.pos); if (h.group?.position) h.group.position.copy(h.pos);
      if (h.pack) { const pk = h.pack; pk.phase = 'roam'; pk.t = 0; pk.lured = null; pk.lost = 0; }
    }
    return !was;
  }
  return { revive, update, catchWith, ram, stun, startle, blast, kill, spineKill, spawnPiece, dispose, state, biters, packs, anglers, hooks, pieces, mines, leeches, bring, bringPack, bringSwallower, sparks, chasers, garden, moved };
}
