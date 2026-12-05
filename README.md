# Oarfish dive

**Play it:** https://mumble-jam.github.io/oarfish/ (this is whatever is on `main`; it updates by itself a minute or two after a merge).

A low-poly game played as an oarfish in sunken ruins: one descent through five depth bands, growing by wrapping your body round swarms of small fish. Your length is your health, your reach and your currency: hunters bite it off, and you can shed your own tail as bait. Each band's rift down is kept by a keeper; at the bottom is the palace, and the Sum. Every band has a nest, the checkpoint: a death sends you back to it, short, with the shells you arrived on the band with, and your discs lie where you died. The descent is saved in the browser, and the front page offers Continue.

It runs in a browser from plain files. There is no build step and nothing to compile.

## Run it

Browsers won't load JavaScript modules from a `file://` address, so the game needs a server, however small:

```
npm start
```

then open http://localhost:8080. Any static server pointed at this folder does the same job (`python3 -m http.server`, the VS Code Live Server extension, GitHub Pages).

`npm install` is only needed for the checks below, not to play.

## What is where

| File | What it is |
| --- | --- |
| `index.html` | The page: all markup and all CSS. The HUD, pause menu, key bindings, specimen library. |
| `game/title.js` | The front page: the old plate come alive before the first dive, its menu, and its music (the Lullaby, `game/titlemusic.js`). |
| `game/titlemusic.js` | The front page's music, generated as it plays with the band's voices, and its hand-over onto the band's first chord and beat at Dive. |
| `game/main.js` | The game itself: the loop, input, camera, HUD, messages, teaching, settings. Start here. |
| `game/save.js` | The descent's save: one plain JSON state in this browser's storage (`load`, `save`, `clear`, `has`), versioned, with a step to bring an older shape forward; made narrow so a server can take its place later. What is in it and when it is written: `CLAUDE.md`, *The descent*. |
| `game/world.js` | One depth band: seabed, the rift that leads down, ruins, plants, swarms. |
| `game/layout.js` | The world as the band's builder meets it: the hand edits of `world/edits.js` laid on the band by id (and a whole baked file, for the tools). |
| `game/sand.js` | The sand answers (bed24): ripples in the bed's material, puffs of sand from one pool, trails in one small off-screen texture; the Workbench's three switches. Every number in `SAND`. |
| `world/edits.js` | The world the game plays: each band's seed (130) and the hand edits on it (about 2 kB). `tools/world_edit.mjs` writes it; `world/README.md` says what is in it. |
| `world/frozen.js` | The bake: the whole world written out, for plans, pictures and checks; the game does not load it. `tools/bake_world.mjs` writes it (world_edit does after every edit). |
| `game/npc.js` | **The cast, as components.** How every creature and thing looks. See below. |
| `game/critters.js` | The models those components are built from. |
| `game/library.js` | The specimen library: a playground for every component. |
| `game/foes.js` | How the hunters behave (biters, anglers, hooks, drifters, leeches) and loose tail pieces. |
| `game/guards.js` | The four keepers of the rifts. |
| `game/chase.js` | Going down a rift: a short chase down through the mist after a swarm, eating its stragglers on the way (the shaft, the swarm, the stragglers, the mist; every number in `CHASE`); the swarm that bursts out of the ancestors' gate (`CHASE.burst`, `mouthStep`; the gate itself is world.js's `ANCESTOR_GATE`; `tools/gate_check.mjs`, `tools/gate_fn.mjs`). The Workbench's `Rift: chase / as before`. `tools/chase_check.mjs` checks it. |
| `game/bribe.js` | The Keeper's stone, on the rift's bank to one side of his ground (`layStone`; `stoneBefore` is where it stood until 28 Nov): his price in discs laid on it as rings; press the interact key at it with enough and he takes them, steps aside and the rift opens with no fight. Every number is in `BRIBE` (the price is `BRIBE.price`). |
| `game/crater.js` | The crater painted far off, at infinity: the opening of sky overhead (wide on the rim, a small dim disc in the deep), the crater's wall behind and its drop toward the rift, as terraces in the band's own water colour. Lays nothing. Every number is in `CRATER`; the "Crater backdrop" switch turns it off. |
| `game/legs.js` | Legs that walk by themselves: feet that plant and step in two groups, and a body that rides on them and leans with the ground. Not tied to any one animal. |
| `game/crab.js` | The Keeper put together: its shell, eight legs and two claws, its eyes on stalks, its mouth and feelers, the cracks its shell takes, and the poses that say what it is about to do and where. |
| `game/spine.js` | A swimming body that bends: a neck that turns and nods, a body that lies along its turn. Not tied to any one animal. |
| `game/sawfish.js` | The Shearer put together and in motion: its saw and every tooth hung on its head, its tail trailing by itself, its wings, gills and eyes, and how it holds itself for each thing it does. |
| `game/strands.js` | Limbs with no bones in them: an arm or a tentacle that hangs on a body and trails through the water after it. Not tied to any one animal. |
| `game/squid.js` | The squid in motion: ten arms hung on it, each trailing by itself, and how it looks hovering, jetting, alarmed, reaching, bluffing and fleeing pale. A shoal lives at the bloom water (bloom.js). |
| `game/octopus.js` | The octopus, a model not yet in the dive: eight arms each in a socket of its own and trailing by itself, the web made from where they are, eyes whose pupils stay level, a siphon, a skin with tones, a net, raised points, blanching and passing clouds; and how it rests in a den, crawls, jets, reaches, carries a stone under its web and throws it dark. One rig for two sizes (the neighbour and the Mason). Its sources are at the top. |
| `game/jelly.js` | The four jellyfish in motion: a bell that squeezes and fills, part clear over what is inside it, and every arm and tentacle trailing by itself. The moon jelly and the sea nettle live at the bloom water (bloom.js); the other two are not in the dive yet. |
| `game/bloom.js` | The bloom water, the first band's first new place: where it lies (laid by the world from its own run of numbers), its moon jellies and their fry, its sea nettles and their stinging trains, the squid shoal that raids swarms and answers pressure in steps, and the game of settling the shoal, kept in the nest. Every number is in `BLOOM`. |
| `game/fry.js` | Young fry, the food that comes back: what the dive owes a fish that was hurt (the debt, against the fish it would be had it never been hurt), the emptied small-swarm homes the fry return to while anything is owed, and the rule that they only give back lost length. `tools/fry_fn.mjs` measures a fish beaten short in the first band without a browser; `tools/budget.mjs` models the whole economy. |
| `game/ink.js` | A squid's ink: a copy of the squid laid in soft see-through puffs that billows, curls, sags and thins away, drawn out in wisps and torn by the fish. All of it one draw call, and a faint stain on the bed. Its numbers are in `BLOOM.ink`. |
| `game/discs.js` | Discs, the lost civilisation's coins: where a band's lie, taking them, the coat they make on the body (one instanced draw), the scatter after a bite, the bursts that pay them out, and the price laid on the crabs' table. Every number is in `DISCS`, `MATERIALS` and `BOARD`. |
| `game/garden.js` | The octopus's garden in the first band: where it is (`layGarden`, read from the world without changing it), what is built there, the octopus's life in it, and his service: the shells on the body laid out in his dishes and moved with the interact key, for a small fee in discs; the coat of discs restyled for nothing. Every number is in `OCTOGARDEN`, the lines in `WORDS`. |
| `game/interact.js` | The interact key (R, Triangle / Y, a button on a touch screen) for trading and bribing: how near a thing must be (`INTERACT`), and the nearest offer of the crabs' table, the octopus's garden and the Keeper's stone. |
| `game/specimen.js` | The shell's label: a small printed specimen card beside the interact chip at the octopus's dishes and the crabs' stall (the shell's sign, name, what it does worn and shed, the place on the body); placed clear of the chip, the dishes and the fish. |
| `game/gardencards.js` | Every shell's label at once at the octopus's garden: a paper card in the world over each shell in his dishes (DOM placed from the world, sized from the camera's distance), or one flat panel listing them where the cards cannot be read; the Workbench's `Garden labels: all at once / one at a time`. |
| `game/favour.js` | The puffer's favour: the finished circle's gift (the next bite costs nothing), its mark on the gauge and the puff of spines when it takes a bite. |
| `game/lengthtrack.js` | The length gauge under the caption, as shell slots: ticks, a cell for each place a shell rides, each shell's sign, the food, the rift's dark end, and a bite breaking the end off. Every number in `TRACK`. |
| `game/sandflat.js` | The sand flat's life, in the first band: garden eels that sink ahead of a fast body, hermit crabs that trade shells down a line at a market table, a goby and its shrimp that dig up shell fragments while it is quiet, and a puffer's circle that grows from dive to dive. Every number is in `SANDFLAT`. |
| `game/reef.js` | The reef head's life, in the first band: a cleaning station that mends what the dive has lost, trumpetfish that ride the oarfish and take from a swarm, and coral that grows from dive to dive for every mural goal won. Every number is in `REEF`. |
| `game/barracuda.js` | The first band's barracuda: one or two hang in open water, watch a fish that wears a shining coat of discs and snatch at it (one segment, discs knocked loose); the dazzle coat it cannot see, and the carved slab in the ruins that shows it. Where they hang (`layBarracuda`, pure) and every number in `BARRACUDA`. |
| `game/kelpwood.js` | The kelp forest's life, in the first band: a box jelly that patrols the clearing and can be herded, the shell it guards, and a fragment in the nook. Every number is in `KELPWOOD`. |
| `game/boss.js` | The Sum, and the palace hall. |
| `game/shells.js` | The ten shells: what each does, and its model. |
| `game/oarfish.js`, `game/rig.js` | The player's fish: its model, and how its body follows its head. |
| `game/tail.js` | The tail coming off as one piece and growing back from the stump, the hit marks and the calm sign: the picture of the length changing, no rules. |
| `game/feel.js` | How a bite and a shed feel: every number (`FEEL`) of the bite's freeze, flash, shake, crunch and muffle, the shed's snap and note, the bait's twitch and glint, and the Screen shake setting. No rules. |
| `game/figures.js` | The idle show: seven figures the fish performs in place when the player has touched nothing for a while. Every number is in `FIG`. |
| `game/kit.js`, `game/geo.js` | Shared tools for building flat-shaded models, and small maths. |
| `game/music.js` | The band: generated jazz that follows the play. Each hunter and keeper has an instrument of its own (`CAST`) that sits in while it is near. |
| `game/pad.js` | Controllers: reading them, and their motors. A DualSense's motors are driven directly (WebHID), since on Windows no browser drives them. |
| `game/surface.js` | The sea surface, for the ending. |
| `tools/` | Scripted checks and screenshot tools. Not part of the game. |

## Changing how something looks

Everything about a creature's or a thing's appearance lives in one place, its component in `game/npc.js` (shells register theirs from `shells.js`, plants and stonework from `world.js`). The game and the specimen library both build from those components, so a change shows in both.

There are three ways to change one:

1. **In the game.** Pause → *Specimen library*. Pick anything, change its colours or size. The change is saved in your browser and the game uses it. Press *Copy changes for Claude* to get it as text.
2. **By asking Claude.** Paste that text, or just describe what you want ("give the biter a longer jaw"). Shapes can only be changed this way.
3. **By hand.** Edit the `palette` of the component in `npc.js`.

Two components are colour sets rather than things: **District paint** (one colour per band, used on column tops, well curbs, the guards and the Sum) and **Stone** (the ruins of each band). Change one and everything built from it follows.

## Working on it together

- `main` is the game as it is played. If GitHub Pages is turned on for this repository, `main` is what it serves.
- Do your work on a branch of your own, and merge it into `main` when the checks pass.
- `CLAUDE.md` tells Claude how this project is put together and what to be careful of. Keep it true.
- `CREATURES.md` is the playbook for making a creature: start from the real animal, give it one trait, let the world move its body, and give every mood a pose. The Keeper and the Shearer were built by it.

## Checks

```
npm install
npx playwright install chromium
npm test
```

`npm test` runs six suites that drive the real game in a headless browser: the dive itself, the keepers, the Sum and the endings, controls, the teaching, the library, and the pause menu (the leaf); `node tools/test_title.mjs` is the seventh, the front page. `node tools/descent_check.mjs` drives the descent (nests, the snapshot, death, respawns, the save). `npm run shots` photographs every model into `out/shots/`; `node tools/shot_rift.mjs` photographs each band's rift; `node tools/shot_react.mjs` photographs the world answering the fish (plants pulling in, silt, pilot fish, chimes); `node tools/shot_puzzles.mjs` the body puzzles; `node tools/perf.mjs` counts triangles and times a frame in each band, for comparing before and after; `node tools/shot_map.mjs <seed> <band> <out.jpg>` draws a whole band from above, to scale, which is the only way to see one at once (bands count from 0); `node tools/digest.mjs` prints a fingerprint of everything each band is built of, to prove that a change has moved nothing. `thumbnail.jpg` is the picture a shared link shows; `node tools/shot_thumbnail.mjs && python3 tools/thumbnail.py out/shots/thumbnail.png thumbnail.jpg` takes it again from the running game. The favicon is drawn by `tools/favicon.py` (`favicon.svg`); `node tools/shot_favicon.mjs` renders `favicon.ico` and `apple-touch-icon.png` from it.

If you already have Chrome, `CHROME=/path/to/chrome npm test` uses it instead of downloading one.

## Good to know

- three.js comes from a CDN through the import map in `index.html`. The game needs a connection the first time it loads.
- Every descent is laid in one world, the frozen one (world 130 from its seed, with the hand edits of `world/edits.js`); the Workbench's "World" switch draws one from the dive's seed instead, for testing.
- The descent is kept in the browser's storage under `oarfish.descent` (`game/save.js`). Where storage is refused or empty, the game simply starts a new descent.
- Settings, key bindings, library changes and what has been taught are kept in the browser's storage under keys starting `oarfish.`.
