# The world

Every dive is laid in one world (the owner's call of 4 Dec: a descent is played once, so a world drawn afresh each dive brings little): world 130, with George's hand edits on top.

Since the job "load1" (5 Dec) the game downloads only one small file for it:

- `edits.js`: **what the game loads.** Each band's seed (130) and the hand edits made on it, nothing else (about 2 kB). The game lays each band from its seed with the generator (`game/world.js`, zone by zone, as it always did), and then lays the hand edits on top (`game/layout.js`, `editsRecord`). The bed is planned in the browser from the band as laid.
- `frozen.js`: **the bake.** The whole world written out: every thing of every band where the game puts it, the bands' places, and what the other modules lay. The game does **not** load it. It is for plans, pictures and checks (`tools/shot_map.mjs --frozen world/frozen.js`, `tools/descent_walk.mjs`, `tools/solid_check.mjs`...). `tools/bake_world.mjs` writes it from `edits.js`; `tools/world_edit.mjs` bakes again after every edit; `tools/frozen_check.mjs` fails if it is out of date.

The bed files (`bed-b1.js` ... `bed-b5.js`, `bed-b1-nursery.js`) are gone: the bed planned in the browser is the same plan to the byte (measured on all five bands and the nursery), so they were 1.35 MB of downloads that bought only a little time. Numbers: CLAUDE.md, *Smaller first load*.

## How to make a hand edit

Always through `tools/world_edit.mjs` (the head of that file lists the verbs). It checks the edit, writes one line into `edits.js` (and one line into the band's log), bakes `frozen.js` again, and with `--plan out.jpg` draws the band before and after. A worked example, moving one column of a ruin 3 m west on a copy:

```
mkdir -p out/my-copy && cp world/edits.js world/frozen.js out/my-copy/
node tools/world_edit.mjs --file out/my-copy/edits.js list 1 ruin-2
node tools/world_edit.mjs --file out/my-copy/edits.js move b1.ruin-2.column-3 --dx -3 --plan out/move.jpg
node tools/frozen_check.mjs --edits out/my-copy/edits.js --bands 1
```

Leave out `--file` to edit the real world (`world/edits.js`). Then run `node tools/frozen_check.mjs`.

The verbs: `list`, `show`, `move`, `rotate`, `remove`, `add`, `shift-band`, `set-arrival`, `move-home` (a Leech's home), `overlaps`, `levers`, `set`.

## How to: levers, and moving the big places (the job "hooks", 5 Dec)

Try everything on a copy first, as above (`--file out/my-copy/edits.js`). Leave out `--file` to change the real world.

**See a band's zones and levers.** A band is laid zone by zone (ruins, swarms, rocks, kelp...). A *lever* is one rule's number in one zone, pulled out so you can change it.

```
node tools/world_edit.mjs levers 5
```

It lists the band's zones in the order they are laid, and under a zone that has levers, each lever: its value now, its default, and what it does.

**Set a lever.** Only that zone is laid again; every other zone keeps its own chance, so only what has to make room moves.

```
node tools/world_edit.mjs set 5 rocks gap 3 --plan out/gap.jpg
node tools/world_edit.mjs set 5 rocks gap default        (back to how it was)
```

It says which things are no longer laid (or are laid now), and what else moved because of it (the octopus's garden, hunters' homes...). There is one lever so far:

- `rocks gap` (metres, default 0): the narrowest gap a rock (or a reef boulder) may leave between itself and stone that already stands. A rock that would leave a tighter gap is not laid; a rock touching another (a pile) stays. Why this one: most tight passes in world 130 are a rock beside a boulder (39 of the 55 passes under 3 m wide have a rock on one side). With `gap 3` on band 5, its 10 tight passes go to 0, and 33 of its 82 rocks and boulders are not laid.

**Move the big places.** These are laid by rules of their own, not as things, so they each have one id a band. Move them with the same `move` verb (`--dx/--dz` or `--to x z`); they cannot be turned or removed (each turns by its own rule, toward the start or as it always faces).

```
node tools/world_edit.mjs list 2 hooks                          (where they stand now)
node tools/world_edit.mjs move b2.nest --dx -7 --dz 5            the nest (bands 2 to 5; band 1's nest is its start)
node tools/world_edit.mjs move b3.garden --to 7 17               the octopus's garden (any band)
node tools/world_edit.mjs move b4.landmark --dx -6 --dz 6        the landmark: temple (band 1), coiled ancestor and dome (2), colonnade (4)
node tools/world_edit.mjs move b1.keeper-ground --dx -5 --dz 4   the Mason's ground (band 1) or the Keeper's basin (band 3)
node tools/world_edit.mjs move b1.gate --dx 3                    the ancestors' gate (bands 1 to 4; an ordinary thing, as before)
```

Each brings what belongs to it: the nest its dishes, stones and level bed; the garden its walls, cave, plants and labels; the landmark its solids, its dome and the shell it holds (stonework under its new spot is left out); the keeper's ground his den, jars, the Mason's stone or the basin, and the ground he fights on.

Before writing, the move is checked. It is **refused** (nothing written) if the place would land in the rift, the palace hall, something solid or another place's ground that it was not already touching where it stood. `--force` writes it anyway. Then it prints notes:

- `ok ... stands where its edit puts it`: the move took.
- `note ... brings ...`: what came with it.
- `note moved with it: ...`: other places the generator laid again round the new spot (hunters' homes, the Mason's stone, puzzles, jars...). Moving the landmark or the keeper's ground can move quite a lot, because places laid after them look for room again. Moving the nest or the garden moves little.
- `note ... into what its rule keeps it clear of`: the landmark now sits on ground its rule would have kept free (a swarm, a shell, the way in). Allowed, but look at the plan.

**Bake and check.** `world_edit` bakes for you. After any change (or if you edited a file by hand):

```
node tools/bake_world.mjs                    (only if needed: world_edit already did it)
node tools/frozen_check.mjs                  (add --edits out/my-copy/edits.js for a copy)
```

The last line is the number of failures; 0 is good. A `FAIL` names what is wrong (a hook that landed in something, an edit or a setting no log line names, the bake out of date). A `note` is something that changed on purpose, or because of an edit: read it, but it is not an error.

## How to bake

`node tools/bake_world.mjs` writes `world/frozen.js` from `world/edits.js`, and writes back into `edits.js` the world's revision (`rev`) and what the seed gives that the game reads from the edits file (see below). `--check` writes nothing and says whether either file is out of date. World_edit does this for you; run it by hand only if you changed the game's builders, or `edits.js` by hand.

## What `edits.js` holds

| field | what it is |
|---|---|
| `name` | the world's name, in the id a save carries (`frozen:130@<rev>`) |
| `rev` | the world's revision: how many hand edits, and a hash of where everything stands in the bake. A save names it; written by the bake (the same count main.js made from `frozen.js` before, so a save made before load1 names the very same world) |
| `bands[].band`, `seed` | the band (1 to 5) and the number it is laid from |
| `size`, `ancestor` | written by the bake from the seed: the band's square (204 m, 144 m) and, on the 2nd band, which of the coiled ancestor's spots the currents settled on (so the band is built once, not judged spot by spot) |
| `edits` | the band's log: a line per hand edit, with its time (why each was made: the table at the end) |
| `things` | the hand edits of things, by id. Moved or turned: `{ id, kind, x, z, yaw }` (where it stands now); removed: `{ id, kind, removed: true }`; added: the whole thing with `added: true`. A big place moved by hand (a hook): `{ id: "b2.nest", kind: "nest", x, z }` (kinds `nest`, `garden`, `landmark`, `keeper-ground`) |
| `leeches` | a Leech's (or black swallower's) home set by hand: `[i, x, z]`, the i-th of the band's Leeches, counted from 1 |
| `frame` | how far the band has been slid round its square by hand (`shift-band`), x and z; every position in the file is in this frame |
| `arrival` | where a fish coming down from the band above arrives, if moved by hand (`set-arrival`) |
| `recipe` | the band's lever settings, by zone: `{"rocks":{"gap":3}}` (`set`); none means every lever at its default |
| `keep` | not an edit (1st band only, written by the bake): the five great jars as the band lays them without the nursery. A first dive lays the nursery over the band, which moves where the generator would put the jars; the game keeps them where they are without it, as it always did |
| `pins` | not an edit (written by the bake, only for a band whose things were edited or that has a lever set): where each zone's runs of chance begin in the band as generated. Such a band is laid zone by zone from them, so an edit moves what the ground forces near it (the dressing gives way, a jar picked from the moved ground follows), not every zone laid after it |

**An orphan**: an edit whose id the build no longer makes (a builder changed under it, or a typo). The game says so in the console (`world/edits.js: ... an orphan`) and lays the band without it; `frozen_check` fails on it. Never dropped quietly.

## What the bake holds (`frozen.js`)

| field | what it is |
|---|---|
| `band`, `name`, `size` | 1 to 5; the square it repeats in |
| `seed` | the number the band is laid from |
| `frame`, `arrival`, `ancestor` | as in `edits.js` (the arrival always written: the start when not moved) |
| `goal`, `rift.edge` | the rift's middle and its outline (every 2 m); the 5th band's palace gate |
| `edited`, `edits` | present once the band has been edited by hand: its log |
| `recipe` | as in `edits.js`, for a band with a lever set |
| `pins` | as in `edits.js`, for an edited band |
| `places` | every claimed ground, `[x, z, radius, tag]` (no tag: a ruin's or a pen's ground; `puzzle`, `nursery`, `bloom`, `quiet`, `landmark`...) |
| `modules` | what other parts of the game lay from the band (the keeper's ground, the landmark and its dome, the octopus's garden, the Mason's stone, the barracuda's seats and slab, the Keeper's basin, shells, discs, hunters' homes, the bloom, the quiet side, the 2nd band's currents), as the generator lays them, for reference. A Leech's home set by hand is marked `"hand"` in `modules.leeches` (the hunters' list keeps the generator's) |
| `things` | one line each: every thing that matters to the layout |

A thing: `{"id":"b1.ruin-2.column-3","kind":"column","x":123.86,"z":66.86,"yaw":2.381,"h":1.57,"capital":false}`

- `id` says where it is in the build: the 3rd column of the 1st band's 2nd ruin. A thing whose id starts with another's is part of it, and moves with it.
- Since the job "worldgen" (5 Dec) names are kept stable when a neighbouring part of the band changes: a ruin is named by its slot in the band's list of ruins (`ruin-2` is the 2nd slot even if the 1st built nothing: the 1st and 3rd bands' 1st slot is the hero ring, which is not a ruin), a great food jar by which of the five picks laid it (`great-jar-3`), the 4th band's stalls by their group (`hall-stall-1` to `-12`, `gate-stall-1` to `-9`), and the small sawn rings of the 4th and 5th bands by their try (`stump-ring-1`...). Rocks are named by the draw they came from (`rock-54`). The parts of the band these belong to are its zones: `game/world.js`, `ZONES`.
- `x`, `z` in metres (to the centimetre), `yaw` in radians (to the thousandth; a yaw turns +z toward +x). No height: everything stands on the bed at its x, z.
- The rest is what the kind is made from: a column's height `h`, `capital: false` (broken), `sawn`; a fallen column's `len`; a lintel's `len` and `top`; a rock's `size` [x, y, z]; a hero ring's `n` columns; a table's `size` and `stack` of coins; a ruin's `builder` (gate, remains, arch); a puzzle's kind and `cache`; a swarm's `tier` and `temper`.
- `fixed: true`: a group the game builds as it always has, written down only (the rift's stones, the quiet side, the nursery). `optional: "nursery"`: built only on a dive that opens in the nursery.
- `added: true`: put there by hand.

## Layout and dressing

**Layout** (what a hand edit can move): columns, fallen columns, lintels, posts, tables, stalls, houses, pens, hero rings, ruins, the 2nd band's arcade, measuring posts and paying floor, the 3rd band's plinths and lamp temple, the 4th band's hoop stacks, the 5th band's coin heaps, the great jars, **every rock big enough to stop the fish** (`boulder`, `rock`), the three puzzles and their caches, the two fragments, the cleaning station, the mural, the swarms' homes (and their pens). `game/layout.js` `EDIT` says which can be moved, removed or added.

**Dressing** (always from the seed, after the layout and round it): grass, kelp, coral (brain coral domes included, though they are solid), pebbles, starfish, small rocks that stop nothing, the paving, rubble and sherds of a place (they go with the place), the swarms' fish, the drifting specks and light. It keeps off what an edit moved there, and grows back where a thing was taken away from.

## Another world

`node tools/freeze_world.mjs --seed 316` (or `--bands 190,261,207,26,258`, a band from each) still writes a whole world file the old way, with its beds, into `--out <folder>`: to look at. To play another world, write its seeds into `edits.js` (with no edits) and run `node tools/bake_world.mjs`.

## Hand edits: why each was made (the edit log)

The band's own `edits` list says what was changed and when; this says why. `tools/frozen_check.mjs` fails on any change the `edits` list does not name.

| when | band | edit | why |
|---|---|---|---|
| 5 Dec (job bed24) | 5 | `move-home 5 leech 6 --to 112 100`: the band's second black swallower, from (84.5, 119.21) to (112, 100) | It lived 16.5 m off the palace gate, 10 m to the side of the straight way from where a fish arrives (72, 72) to the gate. A fish swum that way took it on its tail at the gate in 3 of 3 scripted swims, and so met the Sum with a swallower eating its tail, in a hall with no stone to scrape it off on. Now 38 m off that way and 46 m from the gate. Before and after: `/home/claude/bed24-work/edit-b5-swallower.jpg` |
