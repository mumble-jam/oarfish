# Play analytics: what is stored, and how to read it

The game counts the owner's own play on the private preview and keeps it in the artifact's store (`db`), for the admin panel's Analytics tab and for the orchestrator. Written by `game/analytics.js` (every number in `ANALYTICS` at its top), called from `game/main.js` at the game's own event points. Brief: `/home/claude/brief/analytics.md`.

- **Where**: `await window.claude?.use?.("db")`. Null (GitHub Pages, the checks, a view not granted, no answer in 10 s): nothing is counted, kept or written, ever, in that visit. The game runs the same either way.
- **When**: a dive's document is written at most once every 25 s (`every`) while something in it changes, and at once at the dive's end and when the page is hidden or closed. `meta/seen` and `meta/totals` follow the same rule (the totals follow an open dive too, at that pace). A dive with under 5 s of play (`minPlay`) is never written (a dive made ready behind the front page and not swum).
- **The end is written at once, whatever is on its way** (since 4 Dec): before, a write already in flight held the end back until it was answered, and closing a tab sends 'hidden' a moment before 'pagehide', so the 'hidden' write took the writer and the closing page never heard back: 11 of the first 12 dives read `open`, and `meta/totals` stood still from 30 Nov 22:25. Now the end goes beside it (a whole `set`, sent after the one before it), the tab going hidden already writes the dive as `closed` (taken back if it is seen again), and a dive that ends before the store has answered (a quick New dive in a visit's first seconds) is written once it does. Documents written before 4 Dec have no `ended`, `nursery`, `back`, `from`, `set.contact`/`hint`/`marks`/`timer` or `looks.ct`: read them as unknown (a dash), not as 'no'.
- **Off switch**: the Workbench's first row, **Record my play: on / off** (default on, kept in `localStorage['oarfish.record']`, `'0'` = off), and beside it one of: `recording`, `no store here`, `off` (and `looking for the store` for up to 10 s after the page opens).
- **Nothing personal, no free text**: ids, counts, seconds, the build and the world's seed.
- **Size**: a dive document is never written over 60,000 bytes (`cap`); past it, lists are cut and `trunc` is 1. A typical 15-minute dive is about 1.5 KB; a busy 40-minute one about 2 KB.

Units: times of play are **seconds of play** (the dive's own clock: paused, front page and menus do not count), with one decimal; dates are ISO 8601 UTC strings; `ms0` is milliseconds since 1970. Bands count **from 0** (0 = the first band, the sunlight zone; 4 = Ryūgū, the palace), as in the code.

## `dives/<id>`: one document a dive

**Since the descent (5 Dec) a "dive" is one play session of a descent**: from a new descent, a Continue (the title page, `?title=0`) or a page brought back by the viewer, to the page going, a new descent or the front page. The game is now one descent from the first band to the last, saved in the browser (`game/save.js`), and a death no longer ends anything: the fish comes back at the band's nest. So a new document's `how` is never `died` (it is `won`, `quit`, `closed` or `open`) and its `ended` never `death`; its deaths are in `lives`. Documents written before keep their `died` and stay as valid as they were: every old field is still written with the same meaning, the new ones are only added, and the admin's reader (`/home/claude/analytics-tab/build.mjs`) tallies `how` and `ended` by whatever value it finds, so it reads both; since descent2 (5 Dec) it also reads the new fields (deaths per band and their causes, discs dropped / taken back / lost, time to each band, snapshots, per descent grouped by `desc`; dashes on older documents: its README says what, and what the tab's page still needs to show them). `tools/analytics_page.mjs --dump <file>` writes one such document from a scripted descent. One descent spans many documents: group them by `desc`.

| field | meaning | unit / values |
|---|---|---|
| `desc` | the descent's id (its UTC start, `d-<ISO>`): the same in every session of one descent | string or null (before 5 Dec: absent) |
| `start` | how this session began: `new` (a new descent), `continue` (from the save), `back` (brought back by the viewer) | string or null |
| `deaths` | deaths in this session | count |
| `lives[]` | one entry a death: `b` band, `t` seconds of play, `by` what took the last segment, `len` segments at death, `shells` worn at death (head first), `discs` dropped in the heap, `back` of them taken back, `lost` of them gone (a second death first, or the band left) | list (at most 40) |
| `snaps[]` | each checkpoint written by going down a rift: `[band arrived on, [shells arrived with, head first], seconds]` | list (at most 40) |
| `chases[]` | each chase down a rift (chase.js, since 5 Dec; only with the Workbench's `Rift: chase`, the default): `[band left (from 0), stragglers eaten, stragglers laid, seconds of the chase, segments grown on the way down (before the toll)]` | list (at most 40; absent before) |
| `resp` | what came back on its own, by kind: `swarm`, `hunter`, `discs`, `station`, `crabs`, and on a death `death-swarm`, `death-hunter` | `{ kind: count }` |

`<id>` is the dive's start in UTC with `:` as `-`, then three letters: `2026-11-30T17-00-00Z-bra`. Ids sort by time.

| field | meaning | unit / values |
|---|---|---|
| `v` | schema version | 1 |
| `id` | the dive's id (same as the document's) | string |
| `build` | the commit the page shows: `window.__build`, else `<meta name="oarfish-build" content="…">`, else `dev` | string |
| `seed` | the world's seed (the same seed builds the same five bands) | integer |
| `ms0` | when the dive began | ms since 1970 (sort and filter by this) |
| `t0` | when the dive began | ISO UTC |
| `t1` | when it ended, or the last write while it is open | ISO UTC |
| `how` | how it ended: `died` (taken by the deep: before 5 Dec only, when a death ended the dive), `won` (the Sum dealt with, the ending played out), `quit` (New descent, Front page, or any new dive begun over it; before 5 Dec New dive), `closed` (the tab went hidden or the page was closed; if it is seen again and the dive goes on, it is rewritten as it then ends), `open` (still being played at the last write; before 4 Dec also every dive whose end did not land) | string |
| `ended` | what ended it (since 4 Dec): `death` (before 5 Dec only), `win`, `new` (a new dive begun over it: New descent, from the pause page or the end card; before 5 Dec New dive, Dive again, the Workbench), `title` (back to the front page), `hidden` (the tab went hidden and was not seen again), `pagehide` (the page was closed); null while open; absent before 4 Dec | string or null |
| `by` | what took the last segment lost (for `died`: what killed it). The same words as `lost` below | string or null |
| `band` | the deepest band reached | 0 to 4 |
| `play` | seconds of play | s |
| `idle` | of those, seconds the idle show was performing (the fish left alone; not the player's swim) | s |
| `len` | length at the end (or now) | segments |
| `longest` | the longest it was | segments |
| `discs` | discs on the coat at the end (or now) | count |
| `wb` | 1 if any Workbench button was pressed in this dive: a test visit, not a real dive | 0 / 1 |
| `back` | 1 if the dive was brought back by the page (the viewer's reload on a new version of the page: the same seed, band and length as the page before): its band is entered at second 0 with no Workbench button, and that is neither a jump nor swum. Since 4 Dec; before, such a dive shows only as a band entered at 0 s with the seed of the dive before it (30 Nov 21:46, `qaj`) | 0 / 1 |
| `from` | with `back`, the id of the dive it was brought back from (when the page before handed it over), else null | string or null |
| `nursery` | the tutorial's nursery in this dive: `{ out, step, at, t }`, `out` `finished` (its last lesson done), `skipped` (Skip tutorial, or teaching switched off in it) or `open` (begun, not ended); `step` the lesson it was at (0 the first hoop), `at` the second of play it began, `t` the second it ended. null: no nursery in this dive (teaching done before) | object or null |
| `barra` | the first band's barracuda (barracuda.js) in this dive, or null if nothing of it happened: `{ notice, windup, strike, miss, ram, ignore, slab, dz: { windup, strike } }`, counts: `notice` it began watching the fish, `windup` it wound up, `strike` it took its segment, `miss` its rush missed, `ram` it was stunned by a ram in its wind-up, `ignore` it lost interest because the coat was worn in the dazzle style, `slab` the carved slab was seen; `dz` the wind-ups and strikes that came while the dazzle coat was worn (by the rule, none). Its segments are also in `bands[].lost.barracuda`. The features `sign:dazzle` (the slab seen) and `coat:dazzle` (the octopus laid the dazzle coat) are in `meta/seen` | object or null |
| `bench` | every Workbench button pressed: its id and how many times. A band's buttons are `band:<n>` (n from 0), a creature's under "Bring one to look at" `bring:<id>` | `{ id: count }`, at most 60 ids |
| `set.input` | seconds played on each kind of control: `keys` (keyboard and mouse: not told apart), `pad` (a controller), `touch` | `{ kind: s }` |
| `set.cam` | seconds with each camera: `look` (the adventure camera), `point` (the plate's) | `{ kind: s }` |
| `set.water` | the water looks in use (the Workbench's Water look: `streaks`, `silk`, `bubbles`, `lines`), in the order first used | list, at most 6 |
| `set.rings` | the rings' looks in use, in the switch's words (`as today`, `engraver’s line`, `drifting motes`; a new visitor gets `drifting motes` since 1 Dec, `as today` before) | list |
| `set.shed` | the Settings dial "Shed: segments given up" values in use | list of 1 to 3 |
| `set.sound` | `on` / `off` (the sound switch) in use | list |
| `set.contact` | contact shadows (the Workbench's switch) in use: `on` / `off` (since 4 Dec) | list |
| `set.bed` | the bed's shape in the bands this dive was laid on (the Workbench's "Bed: bold / gentle / flat", bed.js): `bold` / `gentle` / `flat` (since 4 Dec, absent before; until the job "dome" of 4 Dec it read `dunes` / `flat`, and `dunes` was the shape now called gentle; a switch takes effect on the next band laid, so a dive can hold more than one) | list |
| `set.world` | which world the dive's bands were laid in (the Workbench's "World: frozen / generated", since the job "freeze" of 5 Dec, absent before): `frozen` (world/frozen.js) or `generated <seed>` (drawn from that seed as before); `seed` above is still the dive's own number, which no longer lays a frozen world | list |
| `set.hint` | the Workbench's Hint look in use: `book` / `glass` (since 4 Dec) | list |
| `set.marks` | the Workbench's Marked words in use: `quiet` / `full` / `off` (since the quiet look, 4 Dec; dives before it wrote `on`, which was the look now called `full`) | list |
| `set.timer` | the Workbench's Card timer in use: `hidden` / `hairline` (since 4 Dec) | list |
| `set.garden` | the Workbench's "Garden labels" in use at the octopus's garden: `all` (every shell's label at once, as cards or the panel: gardencards.js) / `one` (the single label, as before) (since 4 Dec, branch cards3d, absent before; all as shipped; live, so a dive can hold both) | list |
| `set.straight` | the Settings switch "Keep the oarfish straight" in use: `on` / `off` (since small4, 4 Dec; off as shipped) | list |
| `set.slab` | the Workbench's "Slab discs" look of the discs laid on the Mason's stone (slablook.js) in use: `mosaic` / `ghost` / `engraved` / `before` (since 4 Dec, branch slab, absent before; mosaic as shipped; live, so a dive can hold several) | list |
| `set.ripples`, `set.puffs`, `set.trails` | the Workbench's three sand switches (sand.js, bed24, 5 Dec) in use: `on` / `off`; `set.trails` also `auto-off` (a touch device whose frame time was over `SAND.trail.phone.ms` after `after` s of play in a band, the switch left alone: the trails stop for that page). All on as shipped; live, so a dive can hold both (absent before 5 Dec) | list |
| `bands` | one entry for each band entered in this dive, in band order (below) | list, at most 5 |
| `fights` | each keeper's fight (below) | list, at most 12 |
| `shells.got` | every shell taken onto the body, in order: `[kind, band, second of play]` (from the bed, a cache, the crabs' stall, a keeper, the Workbench) | list, at most 40 |
| `shells.gone` | every shell lost off the body: `[kind, why, band]`, why = what took the segment it rode on (`biter`, `sting`, …) or `cap` (the Cap broke taking a bite) | list, at most 40 |
| `shells.worn` | the shells on the body at the end (or now), head to tail | list of kinds |
| `firsts` | how many things were met for the first time ever in this dive (see `meta/seen`) | count |
| `gpu` | the graphics card as the browser names it (`WEBGL_debug_renderer_info`'s renderer string, asked once a page); `null` where the browser does not give it | string or null |
| `lay` | on a touch screen, the layout as the dive began (`touch.js` `layout()`, read at the first quarter-second look: the first dive of a page begins before the game hands it in): `o` `land` or `port`, `app` 1 opened from the home screen, 2 the browser's full screen, 0 in the browser, `safe` 1 if the screen has a notch or home bar inset in use; `null` with no touch screen. Since e2cbb72; before 4 Dec it was null on every first dive of a page, touch or not | object or null |
| `trunc` | 1 if the document had to be cut to fit the cap | 0 / 1 |

### `bands[]`: one entry a band entered

| field | meaning | unit / values |
|---|---|---|
| `b` | the band | 0 to 4 |
| `t` | seconds of play in it | s |
| `at` | the second of play it was first entered | s |
| `n` | how many times it was entered (rising up through it at the ending counts) | count |
| `out` | how it was left: `rift` (down the rift), `rise` (up, at the ending), or the dive's `how` if the dive ended in it | string |
| `places` | every named place the fish came into: `{ name: [first second of play, times entered] }`. Names: `nest` (the start), `nursery` (the tutorial's hoops and jar), `bloom` (the bloom water), `sandflat`, `meadow` (the garden eels), `market` (the hermit crabs' table), `burrows` (the goby and shrimp), `puffer` (the puffer's circle), `reef` (the reef head), `reefstation` (its cleaning station), `kelpwood` (the kelp forest), `clearing` (its box jelly's clearing), `nook`, `temple` / `ancestor` / `colonnade` (the band's landmark), `garden` (the octopus's garden), `mural`, `stone` (the keeper's stone, the bribe), `keeper` (the keeper's ground), `spring` (the bonus spring of the 2nd band's currents), `station` (a cleaning station of the deeper bands), `rift` (inside the rift's edge), `palace` (the palace hall) | `{ name: [s, count] }` |
| `swarms` | swarms taken whole, by size: `s`, `m`, `l`, `h` (the great swarm) | `{ size: count }` |
| `fish` | fish of those swarms | count |
| `shells` | shells taken in this band, in order | list of kinds, at most 40 |
| `discs.got` | discs that came onto the coat (a disc knocked off and taken again counts again) | count |
| `discs.paid` | discs paid (the crabs' shells, the octopus's fee, a keeper's bribe) | count |
| `discs.lost` | discs that went off the coat otherwise (bites, scattered) | count |
| `lost` | segments lost, by what took them: `biter`, `leech`, `hook`, `sting` (the sea nettles, the box jelly), `toll` (the rift's toll, counted in the band it leads into), a keeper's kind (`mason`, `shearer`, `keeper`, `warden`; also for the Workbench's Mason and Lamplighter), `sum`, `bite` (the Workbench's Hurt me), and any other kind the game gives its bites | `{ what: segments }` |
| `cur.rides` | rides taken: a stretch in moving water (strength over 0.3) that carried the head 12 m or more along the water's way | count |
| `cur.cross` | crossings: a stretch in moving water that did not | count |
| `cur.strong` | time in strong water | s |
| `cur.water` | time in moving water of any kind | s |
| `cur.ids` | the currents ridden, by the layout's id (`trunk`, …) | list, at most 12 |
| `ft` | frame time in this band: one entry for each set of look switches it was played with (below) | list, at most 6 |

### `bands[].ft[]`: frame time, one entry a set of look switches

So that what a look costs can be judged on the player's own machine. A frame is the time from one drawn frame of play to the next (the animation loop's own clock: so it includes the graphics card's time, and cannot be quicker than the screen's refresh; with Lighter picture on a fast screen, every other frame). Only frames of play count: not paused, not the library, not the end card. A gap longer than 2 s is not a frame (a hidden tab) and is left out. Kept in a fixed histogram (65 bins: 1 ms to 40 ms, 5 ms to 100, 25 ms to 250, 125 ms to 1000, one over), never a list of frames; the numbers below are read from it (inside a bin as if its frames were spread evenly, so to about half a bin). The switches are read every quarter second of play: a set not seen before in this band starts a new entry (a set seen before goes back to its own), so frames with the water light on and off are kept apart; up to 6 sets a band, past that the last entry takes them all.

| field | meaning | unit / values |
|---|---|---|
| `looks` | the switches: `rd` the Workbench's Render distance test (0.5 to 3 times each band's own distance, 1 as shipped; since small4, 4 Dec, absent before: read as 1), `ct` contact shadows (1 on, 0 off; since 4 Dec, absent before), `rip`, `puf`, `trl` the sand's ripples, puffs and trails (1 on, 0 off; `trl` 0 too when a phone's frame time turned them off; since bed24, 5 Dec, absent before: read as 0), `wl` the Workbench's Water light (1 on, 0 off), `wlc`, `wll`, `wlf`, `wls`, `wlr`, `wlp` its six dials (Caustics, Colour loss, Fog gradient, Sky and bed light, Rim light, Lures and lamps: 0 to 1.5; `wls` and `wlr` since 1 Dec, `wlp` since 1 Dec, branch `light3`, absent before), `water` the water look, `rings` the rings' look, `rift` the Workbench's Rift look (glow, darkness), `seal` the closed rift's look (shoal, glass), `light` Lighter picture (1 on) | object; `null` if the game handed in none |
| `n` | frames counted | count |
| `med` | the median frame time | ms |
| `p95` | the 95th percentile: one frame in twenty is slower than this | ms |
| `max` | the worst frame | ms (exact) |
| `over` | the share of frames longer than 25 ms (under 40 a second) | 0 to 1 |
| `px` | the canvas, in device pixels (what is drawn), when the entry was last read | `[w, h]` |
| `dpr` | the screen's `devicePixelRatio` | number |
| `pr` | the pixel ratio the game draws at (`renderer.getPixelRatio()`: at most 2, 1 with Lighter picture) | number |

### `fights[]`: one entry a keeper's fight

A fight begins at the first event of a keeper's fight (a wind-up, a ram that clangs, a bite by it…) and ends beaten, bribed, at the dive's end, or left (the fish 45 m or more from it with nothing of the fight for 25 s, or another band). A keeper beaten or bribed with no fight before it is a fight of no length.

| field | meaning | unit / values |
|---|---|---|
| `k` | which keeper: `mason` (the first band's), `shearer`, `keeper` (the Keeper crab, 3rd band), `warden`, `sum` | string |
| `b` | the band | 0 to 4 |
| `t` | the second of play it began | s |
| `dur` | how long | s of play |
| `out` | `beaten`, `bribed`, `left` (also when the dive was quit or the page closed in it), `died` (the fish died in the fight; before 5 Dec, the dive ended in it), `open` (still on at the last write) | string |

Once a keeper is beaten or bribed, nothing more it does in that band is a fight (stepping aside, taking the discs). Before 4 Dec one bribe of the Mason could read as three fights of no length, all `bribed` (30 Nov 20:19, at 377.3, 377.4 and 393.9 s): a reader should count fights of a keeper after its first beaten or bribed in the same band, themselves beaten or bribed, as that one again (unless the dive pressed a `dev-mason…` button: the Workbench's spare Mason is a new one).
| `lost` | segments lost during it (to anything) | count |
| `bait` | tails shed during it | count |
| `cols` | columns broken during it (the Keeper's basin; the basin has no columns since 4 Dec, so it reads 0 from then on: kept in the schema) | count |
| `hits` | blows that hurt it (a crack, a numb leg, a leg off, a tooth, a hurt) | count |

## `meta/seen`: the first time each thing was met

```
{ v, upd, line: { id: [when, build] }, place: {…}, creature: {…}, feature: {…}, all: { line: [ids], place: [...], creature: [...], feature: [...], n } }
```
- `when` is an ISO UTC date, or `'before'` with build `null` for what the game's own memory says was met before recording began (teaching lines already learned, feats done, shells found, quiet places been to).
- `line`: a teaching line (its `say` id) shown for the first time. Lines shown through `tell()` have no id and are not counted. **Retired ids**: the store still holds `keeper-poor` and `keeper-stone` (dated `before`: from the game's own memory, from when the Keeper took the bribe, before 29 Nov); they are no longer in the catalogue and the store is not rewritten. A reader ignores ids not in `all`; since 4 Dec the game puts only catalogue ids into `line` from its memory.
- `place`: the names above.
- `creature`: by its component id in `npc.js` (`biter`, `youngbiter`, `humboldt`, `octopus`, `masonkeeper`, …): met when near enough to be heard by the band (castNear, over 0.3), when its swarm is taken, or when its place is entered (the sand flat's four, the trumpetfish at the reef, the cleaners at a station, the moon jellies at the bloom, the octopus at his garden, the box jelly in the kelp forest).
- `feature`: `feat:swarm|cache|guard|mural` (the four feats that unlock a shell), `band:1` to `band:4` (reached), `end:won`, `ride`, `crossing`, `strong` (in strong water), `shed`, `bribe`, `fight:<keeper>`, `beat:<keeper>`, `column`, `swarm:s|m|l|h`, `disc` (took one), `workbench` (pressed a button), `shell:<kind>` (wore one).
- `all`: the catalogue, written once (and again when it changes): every id there is. The teaching lines' list is made by `node tools/analytics_catalogue.mjs --write` from the code; run it after adding a line.
- Written with `set` the first time and `update` (deep merge) after, so two tabs do not erase each other's sightings; an older date already in the store is never overwritten.

## `meta/totals`: running totals

```
{ v, upd, last, dives, bench, play, died, won, quit, closed, reached: [n, n, n, n, n], lost: { what: segments },
  keepers: { kind: { fights, beaten, bribed, left, died, open } }, swarms, shells, discs, rides, cross, strong }
```
- Real dives only: a dive with `wb` 1 adds 1 to `bench` and nothing else.
- Since 4 Dec it is folded in at the batch's pace while a dive is open as well, so it no longer waits for an end that may never land.
- `dives` (real dives written), `play` (s), `died` / `won` / `quit` / `closed` (dives by how they ended), `reached[b]` (dives that entered band b), `lost` (segments by what took them), `keepers` (fights by keeper and outcome), `swarms` (taken), `shells` (taken), `discs` (came onto the coat), `rides`, `cross`, `strong` (s), `last` (the id of the last dive folded in).
- A dive is folded in at its end and at page hide, as the difference from what it added last time, so a dive written as closed and then played on is counted once.
- **Approximate**: read once when the store answers, then rewritten whole. Two tabs playing at once can overwrite each other's counts, and a dive that ended before the store answered (in the first seconds of a visit) is not in them. `dives/` is the truth; the totals are a shortcut.

## Example queries (the db API)

```js
const db = await window.claude.use('db');      // (from the orchestrator: db_query / db_get with the artifact's slug)

// 1. the last 20 dives (newest first); real dives only: add .where('wb', '==', 0) before orderBy
const last = await db.collection('dives').orderBy('ms0', 'desc').limit(20).get();
const dives = last.docs.map((d) => d.data());   // each: { id, t0, how, band, play, len, wb, bands: [...], fights: [...], ... }

// 2. the totals
const totals = (await db.doc('meta/totals').get()).data();   // { dives, play, died, won, reached, keepers, ... }

// 3. what has never been seen: the catalogue less what is in it
const seen = (await db.doc('meta/seen').get()).data();
const never = Object.fromEntries(['line', 'place', 'creature', 'feature'].map((k) => [k, seen.all[k].filter((id) => !seen[k][id])]));

// 4. frame time by band, water light on against off (real dives; medians weighted by frames, the 95th the worst of the entries'; read the
//    `px` and `gpu` too: a different screen or machine is a different comparison)
const recent = (await db.collection('dives').where('wb', '==', 0).orderBy('ms0', 'desc').limit(50).get()).docs.map((d) => d.data());
const by = {};   // '1:on' -> { frames, med, p95, over }
for (const dv of recent) for (const b of dv.bands) for (const f of b.ft || []) { if (!f.looks) continue;
  const r = (by[`${b.b + 1}:${f.looks.wl ? 'on' : 'off'}`] ||= { frames: 0, med: 0, p95: 0, over: 0 });
  r.frames += f.n; r.med += f.med * f.n; r.over += f.over * f.n; r.p95 = Math.max(r.p95, f.p95); }
for (const r of Object.values(by)) { r.med /= r.frames; r.over /= r.frames; }   // e.g. { '1:off': { frames: 9000, med: 16.7, p95: 22, over: 0.01 }, '1:on': {...} }
```
The dive in which the switch (or a dial) is pressed is a Workbench dive (`wb` 1); the switch is remembered, so the dives after it are real dives with it on (or off). To compare within the dive it was switched in, drop the `wb` filter.
Other filters on top-level fields work the same way: `.where('how', '==', 'died')`, `.where('band', '>=', 2)`, `.where('build', '==', '<commit>')`, `.where('ms0', '>=', Date.parse('2026-12-01'))`.

## Checks
- `node tools/analytics_check.mjs [--example out.json]` (Node, a fake store; no browser). It also holds the frame time: kept per band and per set of switches, read back right from the histogram, a hidden tab's gap left out, a game handing in nothing still counted, nothing made per frame (a million frames, the heap), and query 4.
- `node tools/analytics_page.mjs` (pages under the lock, the store stubbed in the page and every write sent out to Node as it is made: the switch, the game's hooks into the document, no store; how dives end as the store receives them: died, won (scripted: the last band's ending played out), a new dive, back to the front page, and the page going away (hidden, then pagehide); the totals; one bribe one fight; the looks; `lay` on a touch page).
- `analytics_check.mjs` also holds the ends with a slow store (writes answered late or never): a tab closed, a tab hidden and played on, each end with a write on its way, the totals during an open dive, a dive ended before the store answered, `lay` begun before attach, the looks, one bribe one fight, the nursery, a dive brought back, a retired line.
- `node tools/analytics_catalogue.mjs [--write]` (the teaching lines' catalogue, and the creature list against `npc.js`).
