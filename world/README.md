# The frozen world

Every dive is laid in this one world (the owner's call of 4 Dec: a descent is played once, so a world drawn afresh each dive brings little). The game reads it from `frozen.js`; the generator (`game/world.js` and the modules round it) is now a tool that writes it.

- `frozen.js`: what stands where, band by band. A plain ES module (`export default { ... }`), so the page imports it like any other file: no fetch, works offline and from any static host.
- `bed-b1.js` … `bed-b5.js`: each band's bed as `bed.js` planned it when frozen (`world.bed.plan`); `bed-b1-nursery.js` is the 1st band's bed with the nursery laid. Loaded in place of planning the bed again (the same table to the byte; it also makes entering a band quicker). Machine data, in the generator's metres.

## What a band holds

| field | what it is |
|---|---|
| `band`, `name`, `size` | 1 to 5; the square it repeats in (204 m for the 1st band, 144 m for the others) |
| `seed` | the number the band was generated from. It still drives the builder underneath, and lays what is not written here (see *Layout and dressing*) |
| `frame` | how far the band has been slid round its square by hand (`shift-band`), x and z. Every position in the file is in this frame: what the plans show |
| `arrival` | where a fish coming down from the band above arrives (the 1st band: its start and nest) |
| `ancestor` | the 2nd band: which of the coiled ancestor's ranked spots the currents settled on (so the band is built once, not judged spot by spot) |
| `goal`, `rift.edge` | the rift's middle and its outline (every 2 m); the 5th band's palace gate |
| `edited`, `edits` | present once the band has been edited by hand: a line per edit, with its time |
| `places` | every claimed ground, `[x, z, radius, tag]` (no tag: a ruin's or a pen's ground; `puzzle`, `nursery`, `bloom`, `quiet`, `landmark`...) |
| `modules` | what other parts of the game lay from the band (the keeper's ground, the landmark and its dome, the octopus's garden, the Mason's stone, the barracuda's seats and slab, the Keeper's basin, shells, discs, hunters' homes, the bloom, the quiet side, the 2nd band's currents). **Written for reference** (plans, the overlaps report, later jobs): the game still lays these from the band as built |
| `things` | one line each: every thing that matters to the layout |

A thing: `{"id":"b1.ruin-2.column-3","kind":"column","x":123.86,"z":66.86,"yaw":2.381,"h":1.57,"capital":false}`

- `id` says where it is in the build: the 3rd column of the 1st band's 2nd ruin. A thing whose id starts with another's is part of it, and moves with it.
- Since the job "worldgen" (5 Dec) names are kept stable when a neighbouring part of the band changes: a ruin is named by its slot in the band's list of ruins (`ruin-2` is the 2nd slot even if the 1st built nothing: the 1st and 3rd bands' 1st slot is the hero ring, which is not a ruin), a great food jar by which of the five picks laid it (`great-jar-3`), the 4th band's stalls by their group (`hall-stall-1` to `-12`, `gate-stall-1` to `-9`), and the small sawn rings of the 4th and 5th bands by their try (`stump-ring-1`...). Rocks were already named by the draw they came from (`rock-54`). Re-freezing world 130 with these names renamed 119 things and moved none (every position, turn and field the same; the band-5 swallower edit carried over). The parts of the band these belong to are its zones: `game/world.js`, `ZONES`.
- `x`, `z` in metres (to the centimetre), `yaw` in radians (to the thousandth; a yaw turns +z toward +x). No height: everything stands on the bed at its x, z, and is set down again where it is moved to.
- The rest is what the kind is made from: a column's height `h`, `capital: false` (broken), `sawn`; a fallen column's `len`; a lintel's `len` and `top`; a rock's `size` [x, y, z]; a hero ring's `n` columns; a table's `size` and `stack` of coins; a ruin's `builder` (gate, remains, arch); a puzzle's kind and `cache`; a swarm's `tier` and `temper`.
- `fixed: true`: a group the game builds as it always has, written down only (the rift's stones, the quiet side, the nursery). `optional: "nursery"`: built only on a dive that opens in the nursery.
- `added: true`: put there by hand.

## Layout and dressing

**Layout** (in the file, put where the file says): columns, fallen columns, lintels, posts, tables, stalls, houses, pens, hero rings, ruins, the 2nd band's arcade, measuring posts and paying floor, the 3rd band's plinths and lamp temple, the 4th band's hoop stacks, the 5th band's coin heaps, the great jars, **every rock big enough to stop the fish** (`boulder`: the big ones round which the generator heaps smaller ones; `rock`: the rest that are solid), the three puzzles and their caches, the two fragments, the cleaning station, the mural, the swarms' homes (and their pens).

**Dressing** (generated each time from the band's `seed`, after the layout and round it): grass, kelp, coral (brain coral domes included, though they are solid), pebbles, starfish, small rocks that stop nothing, the paving, rubble and sherds of a place (these go with the place they belong to), the swarms' fish and where in the swarm each swims, the drifting specks and light. It keeps off what the file has moved there, and grows back where a thing was taken away from.

Why there: the brief's line (plants, swarms, pebbles stay generated) plus "anything that stops the fish or that a place is built from is layout". The brain coral domes are the one solid kind left as dressing (they are coral growths and small, 0.6 to 1 m).

## How the game builds a band from it

The band's builder runs with the file's seed, drawing every number in the same order, and every layout thing is put where the file says as it is made (`game/layout.js`). An unedited file is therefore the generated world to the bit (`tools/frozen_check.mjs`); an edited thing moves with everything that is part of it (its pieces, solids, claimed ground, disc spots, chimes); a thing missing from the file is left out; an added one is made last, from numbers of its own. The quiet side, the landmark, the garden, the Mason's stone, the barracuda, the basin, the shells, discs and hunters are laid as before from the band as built.

## Editing by hand

`node tools/world_edit.mjs <verb> ...` (the head of that file lists the verbs). A worked example, moving one column of a ruin 3 m west on a copy:

```
cp -r world out/my-copy
node tools/world_edit.mjs --file out/my-copy/frozen.js list 1 ruin-2
node tools/world_edit.mjs --file out/my-copy/frozen.js move b1.ruin-2.column-3 --dx -3 --plan out/move.jpg
node tools/frozen_check.mjs --file out/my-copy/frozen.js --bands 1
```

The edit checks itself (in the band, out of the rift, its solids clear of every other thing's unless `--force`), changes one line of `frozen.js` (and adds to the band's `edits`), plans the bed again round the edit (`bed-b1.js`, `bed-b1-nursery.js`), and with `--plan` draws the band before and after. The check then lists the edit, proves the column is where the file says with its solids, that every other solid is where it was, and that the bed moved only near it.

## Another world

`node tools/freeze_world.mjs --seed 316` (or `--bands 190,261,207,26,258`, a band from each) writes a new `frozen.js` and its beds here. It refuses to write over a file with hand edits unless given `--force`; `--out <folder>` writes elsewhere.

## Hand edits: why each was made (the edit log)

The file's own `edits` list says what was changed and when; this says why. `tools/frozen_check.mjs` fails on any change the `edits` list does not name.

| when | band | edit | why |
|---|---|---|---|
| 5 Dec (job bed24) | 5 | `move-home 5 leech 6 --to 112 100`: the band's second black swallower, from (84.5, 119.21) to (112, 100) | It lived 16.5 m off the palace gate, 10 m to the side of the straight way from where a fish arrives (72, 72) to the gate. A fish swum that way took it on its tail at the gate in 3 of 3 scripted swims, and so met the Sum with a swallower eating its tail, in a hall with no stone to scrape it off on. Now 38 m off that way and 46 m from the gate. Before and after: `/home/claude/bed24-work/edit-b5-swallower.jpg` |

`move-home` (bed24) is the first edit of something the game did not read from the file before: a Leech's home. `modules.leeches` stays reference for every Leech but one marked `"hand"` (its fourth entry), which `foes.js` puts where the file says after every other rule has laid it.
