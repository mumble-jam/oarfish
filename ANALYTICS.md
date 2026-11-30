# Play analytics: what is stored, and how to read it

The game counts the owner's own play on the private preview and keeps it in the artifact's store (`db`), for the admin panel's Analytics tab and for the orchestrator. Written by `game/analytics.js` (every number in `ANALYTICS` at its top), called from `game/main.js` at the game's own event points. Brief: `/home/claude/brief/analytics.md`.

- **Where**: `await window.claude?.use?.("db")`. Null (GitHub Pages, the checks, a view not granted, no answer in 10 s): nothing is counted, kept or written, ever, in that visit. The game runs the same either way.
- **When**: a dive's document is written at most once every 25 s (`every`) while something in it changes, and at once at the dive's end and when the page is hidden or closed. `meta/seen` and `meta/totals` follow the same rule. A dive with under 5 s of play (`minPlay`) is never written (a dive made ready behind the front page and not swum).
- **Off switch**: the Workbench's first row, **Record my play: on / off** (default on, kept in `localStorage['oarfish.record']`, `'0'` = off), and beside it one of: `recording`, `no store here`, `off` (and `looking for the store` for up to 10 s after the page opens).
- **Nothing personal, no free text**: ids, counts, seconds, the build and the world's seed.
- **Size**: a dive document is never written over 60,000 bytes (`cap`); past it, lists are cut and `trunc` is 1. A typical 15-minute dive is about 1.5 KB; a busy 40-minute one about 2 KB.

Units: times of play are **seconds of play** (the dive's own clock: paused, front page and menus do not count), with one decimal; dates are ISO 8601 UTC strings; `ms0` is milliseconds since 1970. Bands count **from 0** (0 = the first band, the sunlight zone; 4 = Ryūgū, the palace), as in the code.

## `dives/<id>`: one document a dive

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
| `how` | how it ended: `died` (taken by the deep), `won` (the Sum dealt with, the ending played out), `quit` (New dive, Front page, or any new dive begun over it), `closed` (the page was closed: `pagehide`; if the page comes back from the browser's cache and the dive goes on, it is rewritten as it then ends), `open` (still being played at the last write) | string |
| `by` | what took the last segment lost (for `died`: what killed it). The same words as `lost` below | string or null |
| `band` | the deepest band reached | 0 to 4 |
| `play` | seconds of play | s |
| `idle` | of those, seconds the idle show was performing (the fish left alone; not the player's swim) | s |
| `len` | length at the end (or now) | segments |
| `longest` | the longest it was | segments |
| `discs` | discs on the coat at the end (or now) | count |
| `wb` | 1 if any Workbench button was pressed in this dive: a test visit, not a real dive | 0 / 1 |
| `bench` | every Workbench button pressed: its id and how many times. A band's buttons are `band:<n>` (n from 0), a creature's under "Bring one to look at" `bring:<id>` | `{ id: count }`, at most 60 ids |
| `set.input` | seconds played on each kind of control: `keys` (keyboard and mouse: not told apart), `pad` (a controller), `touch` | `{ kind: s }` |
| `set.cam` | seconds with each camera: `look` (the adventure camera), `point` (the plate's) | `{ kind: s }` |
| `set.water` | the water looks in use (the Workbench's Water look: `streaks`, `silk`, `bubbles`, `lines`), in the order first used | list, at most 6 |
| `set.rings` | the rings' looks in use (`today`, `engraver`, `motes`) | list |
| `set.shed` | the Settings dial "Shed: segments given up" values in use | list of 1 to 3 |
| `set.sound` | `on` / `off` (the sound switch) in use | list |
| `bands` | one entry for each band entered in this dive, in band order (below) | list, at most 5 |
| `fights` | each keeper's fight (below) | list, at most 12 |
| `shells.got` | every shell taken onto the body, in order: `[kind, band, second of play]` (from the bed, a cache, the crabs' stall, a keeper, the Workbench) | list, at most 40 |
| `shells.gone` | every shell lost off the body: `[kind, why, band]`, why = what took the segment it rode on (`biter`, `sting`, …) or `cap` (the Cap broke taking a bite) | list, at most 40 |
| `shells.worn` | the shells on the body at the end (or now), head to tail | list of kinds |
| `firsts` | how many things were met for the first time ever in this dive (see `meta/seen`) | count |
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

### `fights[]`: one entry a keeper's fight

A fight begins at the first event of a keeper's fight (a wind-up, a ram that clangs, a bite by it…) and ends beaten, bribed, at the dive's end, or left (the fish 45 m or more from it with nothing of the fight for 25 s, or another band). A keeper beaten or bribed with no fight before it is a fight of no length.

| field | meaning | unit / values |
|---|---|---|
| `k` | which keeper: `mason` (the first band's), `shearer`, `keeper` (the Keeper crab, 3rd band), `warden`, `sum` | string |
| `b` | the band | 0 to 4 |
| `t` | the second of play it began | s |
| `dur` | how long | s of play |
| `out` | `beaten`, `bribed`, `left` (also when the dive was quit or the page closed in it), `died` (the dive ended in it), `open` (still on at the last write) | string |
| `lost` | segments lost during it (to anything) | count |
| `bait` | tails shed during it | count |
| `cols` | columns broken during it (the Keeper's basin) | count |
| `hits` | blows that hurt it (a crack, a numb leg, a leg off, a tooth, a hurt) | count |

## `meta/seen`: the first time each thing was met

```
{ v, upd, line: { id: [when, build] }, place: {…}, creature: {…}, feature: {…}, all: { line: [ids], place: [...], creature: [...], feature: [...], n } }
```
- `when` is an ISO UTC date, or `'before'` with build `null` for what the game's own memory says was met before recording began (teaching lines already learned, feats done, shells found, quiet places been to).
- `line`: a teaching line (its `say` id) shown for the first time. Lines shown through `tell()` have no id and are not counted.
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
- `dives` (real dives written), `play` (s), `died` / `won` / `quit` / `closed` (dives by how they ended), `reached[b]` (dives that entered band b), `lost` (segments by what took them), `keepers` (fights by keeper and outcome), `swarms` (taken), `shells` (taken), `discs` (came onto the coat), `rides`, `cross`, `strong` (s), `last` (the id of the last dive folded in).
- A dive is folded in at its end and at page hide, as the difference from what it added last time, so a dive written as closed and then played on is counted once.
- **Approximate**: read once when the store answers, then rewritten whole. Two tabs playing at once can overwrite each other's counts, and a dive that ended before the store answered (in the first seconds of a visit) is not in them. `dives/` is the truth; the totals are a shortcut.

## Three example queries (the db API)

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
```
Other filters on top-level fields work the same way: `.where('how', '==', 'died')`, `.where('band', '>=', 2)`, `.where('build', '==', '<commit>')`, `.where('ms0', '>=', Date.parse('2026-12-01'))`.

## Checks
- `node tools/analytics_check.mjs [--example out.json]` (Node, a fake store; no browser).
- `node tools/analytics_page.mjs` (one page, under the lock: the switch, the game's hooks into the document, no store).
- `node tools/analytics_catalogue.mjs [--write]` (the teaching lines' catalogue, and the creature list against `npc.js`).
