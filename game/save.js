// The descent's save: one small module with a narrow interface, so that a server (the Supabase plan) can take the place of this browser's
// storage later without the game noticing. The game hands it ONE plain JSON state and gets the same back; nothing else is read or written here.
//
//   load()        the state as last saved (migrated to this version), or null: none, unreadable, or from a version that cannot be brought forward
//   save(state)   keeps it (stamped with the version and the time); false if the store refused (a private window, a full disc)
//   clear()       forgets it
//   has()         whether there is one to continue
//   peek()        the raw object as stored, unmigrated (for the checks)
//
// Where: localStorage[SAVE.key]. A later server keeps the same calls: load() and save() become asynchronous there, so the game calls them only
// at its own moments (arriving on a band, a death, a keeper beaten, a shell bought or lost, every minute, the page going away) and never waits
// on them in a frame.
//
// The state (every field plain JSON; version SAVE.version):
//   v         the version of this shape
//   id        the descent's id (its UTC start, so ids sort by time): the analytics' descent id too
//   world     which world it is played in: 'frozen:<name>' or 'gen:<seed>' (the seed the bands are laid from)
//   seed      the dive's seed (the generated world's; the frozen file names its own per band)
//   band      the band the fish is in (0 to 4)
//   snap      the checkpoint: { band, shells: [{ type, seg }] } written only by going down a rift (after its toll): what the fish arrived with
//   fish      the live build as last saved: { segs, longest, shells: [{ type, seg }], discs: [kind, ...] }
//   waiting   the snapshot's shells still waiting in the nest for their slots: [{ type, seg }]
//   heap      the discs dropped at the last death, if not yet taken back: { band, x, y, z, kinds: [kind, ...] } or null
//   keepers   per band: 'beaten' or 'bribed' ({ '0': 'bribed', '1': 'beaten' })
//   finds     one-time finds taken, per band: { '<band>': { shells: [field index], spots: [named spot], caches: [puzzle index] } }
//   time      seconds played in this descent; deaths; longest (segments, the longest the fish has been in this descent)
//   caught    small fish caught in this descent, across lives and visits (since version 2; a version-1 save starts it at 0)
//   saved     when it was written (ISO)
export const SAVE = { key: 'oarfish.descent', version: 2 };

// Older shapes brought forward, one step each: MIGRATE[n] takes a version-n state and returns a version-(n+1) one.
// A state with no version, or a version newer than this code knows, is not loaded (the title page then offers only a new descent).
const MIGRATE = {
  1: (s) => ({ ...s, v: 2, caught: Number.isFinite(s.caught) ? s.caught : 0 }), // (5 Dec, seasons job) the descent's catch count: a version-1 save had none, so it starts at 0
};

const arr = (a) => (Array.isArray(a) ? a : []);
const shellList = (a) => arr(a).filter((s) => s && typeof s.type === 'string' && Number.isFinite(s.seg)).map((s) => ({ type: s.type, seg: s.seg | 0 }));
// what a loaded state must look like: anything missing or of the wrong kind is put right or the whole is refused (never a crash in the game)
export function sane(s) {
  if (!s || typeof s !== 'object' || !Number.isFinite(s.band)) return null;
  const band = Math.max(0, Math.min(4, s.band | 0)), fish = s.fish && typeof s.fish === 'object' ? s.fish : {};
  return {
    v: SAVE.version, id: typeof s.id === 'string' ? s.id : null, world: typeof s.world === 'string' ? s.world : null, seed: Number.isFinite(s.seed) ? s.seed : null, band,
    snap: { band: Number.isFinite(s.snap?.band) ? s.snap.band | 0 : band, shells: shellList(s.snap?.shells) },
    fish: { segs: Number.isFinite(fish.segs) ? fish.segs | 0 : null, longest: Number.isFinite(fish.longest) ? fish.longest | 0 : null, shells: shellList(fish.shells), discs: arr(fish.discs).filter((k) => typeof k === 'string') },
    waiting: shellList(s.waiting),
    heap: s.heap && Number.isFinite(s.heap.x) && Number.isFinite(s.heap.z) && Number.isFinite(s.heap.band) ? { band: s.heap.band | 0, x: s.heap.x, y: Number.isFinite(s.heap.y) ? s.heap.y : 0, z: s.heap.z, kinds: arr(s.heap.kinds).filter((k) => typeof k === 'string') } : null,
    keepers: Object.fromEntries(Object.entries(s.keepers && typeof s.keepers === 'object' ? s.keepers : {}).filter(([, v]) => v === 'beaten' || v === 'bribed')),
    finds: Object.fromEntries(Object.entries(s.finds && typeof s.finds === 'object' ? s.finds : {}).map(([b, f]) => [b, { shells: arr(f?.shells).filter(Number.isFinite), spots: arr(f?.spots).filter((x) => typeof x === 'string'), caches: arr(f?.caches).filter(Number.isFinite) }])),
    time: Number.isFinite(s.time) ? s.time : 0, deaths: Number.isFinite(s.deaths) ? s.deaths | 0 : 0, longest: Number.isFinite(s.longest) ? s.longest | 0 : 0,
    caught: Number.isFinite(s.caught) ? Math.max(0, s.caught | 0) : 0,
    saved: typeof s.saved === 'string' ? s.saved : null,
  };
}
export function migrate(raw) {
  if (!raw || typeof raw !== 'object' || !Number.isInteger(raw.v) || raw.v < 1 || raw.v > SAVE.version) return null;
  let s = raw;
  for (let v = raw.v; v < SAVE.version; v++) { if (!MIGRATE[v]) return null; s = MIGRATE[v](s); if (!s) return null; }
  return sane(s);
}

// storage: anything with getItem / setItem / removeItem (localStorage; a fake in the checks)
export function createSave({ storage = (() => { try { return window.localStorage; } catch { return null; } })(), key = SAVE.key } = {}) {
  const peek = () => { try { const t = storage?.getItem(key); return t ? JSON.parse(t) : null; } catch { return null; } };
  return {
    version: SAVE.version, key,
    peek,
    load() { return migrate(peek()); },
    has() { return !!migrate(peek()); },
    save(state) { try { storage?.setItem(key, JSON.stringify({ ...state, v: SAVE.version, saved: new Date().toISOString() })); return !!storage; } catch { return false; } },
    clear() { try { storage?.removeItem(key); } catch { /* nothing kept */ } },
  };
}
