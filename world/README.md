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

The verbs: `list`, `show`, `move`, `rotate`, `remove`, `add`, `shift-band`, `set-arrival`, `move-home` (a Leech's home), `overlaps`.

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
| `things` | the hand edits of things, by id. Moved or turned: `{ id, kind, x, z, yaw }` (where it stands now); removed: `{ id, kind, removed: true }`; added: the whole thing with `added: true` |
| `leeches` | a Leech's (or black swallower's) home set by hand: `[i, x, z]`, the i-th of the band's Leeches, counted from 1 |
| `frame` | how far the band has been slid round its square by hand (`shift-band`), x and z; every position in the file is in this frame |
| `arrival` | where a fish coming down from the band above arrives, if moved by hand (`set-arrival`) |
| `keep` | not an edit (1st band only, written by the bake): the five great jars as the band lays them without the nursery. A first dive lays the nursery over the band, which moves where the generator would put the jars; the game keeps them where they are without it, as it always did |
| `pins` | not an edit (written by the bake, only for a band whose things were edited): where each zone's runs of chance begin in the band as generated. Such a band is laid zone by zone from them, so an edit moves what the ground forces near it (the dressing gives way, a jar picked from the moved ground follows), not every zone laid after it |

**An orphan**: an edit whose id the build no longer makes (a builder changed under it, or a typo). The game says so in the console (`world/edits.js: ... an orphan`) and lays the band without it; `frozen_check` fails on it. Never dropped quietly.

## What the bake holds (`frozen.js`)

| field | what it is |
|---|---|
| `band`, `name`, `size` | 1 to 5; the square it repeats in |
| `seed` | the number the band is laid from |
| `frame`, `arrival`, `ancestor` | as in `edits.js` (the arrival always written: the start when not moved) |
| `goal`, `rift.edge` | the rift's middle and its outline (every 2 m); the 5th band's palace gate |
| `edited`, `edits` | present once the band has been edited by hand: its log |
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
