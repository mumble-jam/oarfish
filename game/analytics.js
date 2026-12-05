// Play analytics: the owner's own play on the private preview, counted and kept in the artifact's store (brief /home/claude/brief/analytics.md;
// the schema, every field and its unit, is in ANALYTICS.md). Nothing personal, no free text: counters, short lists and ids.
//
// Where it goes: `await window.claude?.use?.("db")` gives the store or null (GitHub Pages, the checks, a view not granted, or after 10 s). It
// resolves later, never in the script's first run, so the game starts and runs exactly as it would without this file. With null, everything
// here stops for good (`dead`): no more counting, nothing kept, nothing written. While it has not answered, the dive is counted in memory only.
// The rules: no await anywhere the frame calls (`frame` adds a number and returns; every 0.25 s of play it reads a few positions); writes are
// batched (at most one a document every `every` seconds, and at a dive's end and on page hide); every call is wrapped and every failure swallowed;
// a hard cap on a document's size (`cap`); and an off switch (the Workbench: "Record my play", kept in localStorage 'oarfish.record').
//
// Documents: `dives/<id>` (one a dive, which since the descent (5 Dec) is one play session of a descent, not a run a death ends; the id sorts by time), `meta/seen` (the first time each line, place, creature and feature was met, with a
// catalogue of all of them under `all`), `meta/totals` (running totals, so a reader need not scan every dive).

export const ANALYTICS = {
  v: 1, // the schema's version, written on every document
  lives: 40, // (the descent) at most this many deaths and checkpoints kept in a dive document
  every: 25, // seconds: the least time between two writes of one document, but for a dive's end and the page being hidden
  poll: 5, // seconds: how often the writer looks whether something is owed (a timer, outside the frame)
  tick: 0.25, // seconds of play between two looks at where the fish is (places, creatures, discs, a keeper's fight)
  minPlay: 5, // seconds of play before a dive is written at all (a dive made ready behind the front page and never swum is not a dive)
  cap: 60000, // bytes: a dive document is never written larger (the store's own limit is 256 KiB)
  fights: 12, // the most fights kept in one dive
  shells: 40, // the most shells kept in one dive's list
  bench: 60, // the most different Workbench buttons kept in one dive
  fight: { far: 45, quiet: 25 }, // a fight is left when the fish is `far` metres from the keeper and nothing of the fight has happened for `quiet` seconds
  water: { moving: 0.3, ride: 12 }, // moving water: the current's strength at the head over `moving`; a stretch in it is a ride when it carried the head `ride` metres or more along its way, else a crossing
  creature: 0.3, // how near a creature is (castNear's 0 to 1) for it to count as met
  key: 'oarfish.record',
  // frame time (ms from one drawn frame of play to the next), per band, in a fixed histogram (`FT_EDGES`): nothing kept per frame
  ft: { over: 25, segs: 6, skip: 2000 }, // over: the share of frames longer than this is kept; segs: a band's frame time is kept apart for at most this many
  // different sets of look switches (a new set begins when one is changed); skip: a gap longer than this is not a frame (a hidden tab, a held page)
};

// the histogram's bins (ms): 1 ms to 40, 5 ms to 100, 25 ms to 250, 125 ms to 1000, and one more for anything longer
export const FT_EDGES = (() => { const e = [0]; while (e.at(-1) < 40) e.push(e.at(-1) + 1); while (e.at(-1) < 100) e.push(e.at(-1) + 5); while (e.at(-1) < 250) e.push(e.at(-1) + 25); while (e.at(-1) < 1000) e.push(e.at(-1) + 125); return e; })();
const FT_BINS = FT_EDGES.length; // (the last bin: 1000 ms and over)
const ftBin = (ms) => ms < 40 ? Math.floor(ms) : ms < 100 ? 40 + Math.floor((ms - 40) / 5) : ms < 250 ? 52 + Math.floor((ms - 100) / 25) : ms < 1000 ? 58 + Math.floor((ms - 250) / 125) : FT_BINS - 1;
// the frame time at a share q of the frames (0.5 the median), read from the histogram: inside a bin, as if its frames were spread evenly
export function ftAt(h, n, q, max) {
  if (!n) return null; const want = q * n; let acc = 0;
  for (let i = 0; i < h.length; i++) { const c = h[i]; if (!c) continue; if (acc + c >= want) { if (i === h.length - 1) return max; const lo = FT_EDGES[i], hi = FT_EDGES[i + 1]; return Math.min(max, lo + (hi - lo) * (want - acc) / c); } acc += c; }
  return max;
}

// every place the plans name, in the order a reader would list them
export const PLACES = ['nest', 'nursery', 'bloom', 'sandflat', 'meadow', 'market', 'burrows', 'puffer', 'reef', 'reefstation', 'kelpwood', 'clearing', 'nook', 'temple', 'ancestor', 'colonnade', 'garden', 'mural', 'stone', 'keeper', 'spring', 'station', 'rift', 'palace'];
// what the dive can do once that counts as a feature (and the shells worn, each its own: shell:<kind>)
export const FEATURES = ['death', 'feat:swarm', 'feat:cache', 'feat:guard', 'feat:mural', 'band:1', 'band:2', 'band:3', 'band:4', 'end:won', 'ride', 'crossing', 'strong', 'shed', 'bribe', 'beat:mason', 'beat:shearer', 'beat:keeper', 'beat:warden', 'beat:sum', 'fight:mason', 'fight:shearer', 'fight:keeper', 'fight:warden', 'column', 'swarm:s', 'swarm:m', 'swarm:l', 'swarm:h', 'disc', 'workbench', 'sign:dazzle', 'coat:dazzle'];
// the creatures a player can meet (npc.js's groups Swarms, Company, Rivals, Hunters, Keepers of the rifts, The Sum; `tools/analytics_catalogue.mjs` checks it)
export const CREATURES = ['sprat', 'lanternfish', 'ghostfish', 'pilot', 'cleaner', 'moonjelly', 'octopus', 'hermit', 'burrow', 'gardeneel', 'puffer', 'squid', 'trumpet', 'biter', 'youngbiter', 'angler', 'drifter', 'leech', 'swallower', 'hook', 'humboldt', 'barracuda', 'nettle', 'boxjelly', 'keeper', 'shearer', 'lamplighter', 'warden', 'masonkeeper', 'sum'];
// the teaching lines (say ids), as `tools/analytics_catalogue.mjs` finds them in game/*.js; run it after adding a line
// LINES:BEGIN
export const LINES = [
  'barracuda', 'biters', 'bolt', 'boxjelly', 'burrow', 'charge', 'circle', 'clean', 'cost', 'crest', 'current', 'died', 'disc', 'eels', 'favour', 'fry',
  'garden', 'garden-coat', 'garden-hide', 'garden-kept', 'garden-poor', 'garden-work', 'glow', 'grow', 'guard', 'hooks', 'keeper-held', 'keeper-knock',
  'keeper-leg', 'keeper-rage', 'keeper-shed', 'keeper-shell', 'keeper-stomp', 'lamp-down', 'leech', 'lighter', 'look', 'loop', 'low', 'lures', 'market',
  'market-bought', 'market-poor', 'mason-bounce', 'mason-coil', 'mason-down', 'mason-naked', 'mason-paid', 'mason-poor', 'mason-shields', 'mason-short',
  'mason-stone', 'mine', 'nest', 'nettle', 'oars', 'oars2', 'offer', 'pack', 'palace', 'ram', 'reefclean', 'scatter', 'shearer-rage', 'shearer-saw',
  'shearer-still', 'shed', 'stamina', 'strongwater', 'swallower', 'swarm-h', 'swarm-l', 'swarm-m', 'toll', 'toobig', 'truce', 'twin', 'well'
];
// LINES:END

// a place's creatures, counted as met when the fish comes into the place (they are too small or too many to be found by castNear)
const PLACE_CREATURES = { sandflat: ['hermit', 'gardeneel', 'burrow', 'puffer'], reef: ['trumpet'], reefstation: ['cleaner'], station: ['cleaner'], bloom: ['moonjelly'], garden: ['octopus'], kelpwood: ['boxjelly'] };
const CREATURE_OF = { mason: 'masonkeeper' }; // a keeper's kind where its component is named otherwise
const SWARM_OF = ['sprat', 'sprat', 'lanternfish', 'lanternfish', 'ghostfish']; // npc.js swarmFor

const round = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;
const iso = (ms) => new Date(ms).toISOString().replace(/\.\d+Z$/, 'Z');
// a dive's id: its start in UTC, then three letters, so the ids sort by time (the store's path grammar: letters, digits and - only here)
export const diveId = (ms, rnd = Math.random) => `${iso(ms).replace(/:/g, '-')}-${Array.from({ length: 3 }, () => 'abcdefghijkmnpqrstuvwxyz'[Math.floor(rnd() * 24)]).join('')}`;

// o: { use: () => promise of the store or null (default: window.claude?.use?.("db")), now: () => ms, store: localStorage-like, timers: { set, clear } (setInterval),
//      build: () => string (the commit the page shows), onStatus(text) }
export function createAnalytics(o = {}) {
  const A = ANALYTICS, now = o.now || (() => Date.now()), store = o.store ?? safeStore();
  const timers = o.timers || { set: (f, ms) => setInterval(f, ms), clear: (h) => clearInterval(h) };
  const build = () => { try { return String((o.build && o.build()) || 'dev').slice(0, 40); } catch { return 'dev'; } };
  let db = null, dead = false, phase = 'waiting', on = readOn(), ctx = null, failed = 0, refused = 0, timer = null;
  // ---- the dive in hand
  const bribed = new WeakSet(); let paidSince = 0;
  let gpuName; // the graphics card's name as the browser gives it (WEBGL_debug_renderer_info), null if it does not
  let dive = null, band = null, acc = 0, places = null, placesWas = [], placesWorld = null, placesAge = 0, lastDiscs = null, fight = null, water = null, closed = false;
  const writers = { dive: writer(), seen: writer(), totals: writer() };
  // ---- seen and totals: loaded once from the store when it answers, then kept here
  const seen = { loaded: false, exists: false, doc: { line: {}, place: {}, creature: {}, feature: {} }, news: {}, all: false };
  const totals = { loaded: false, doc: null, dirty: false };
  const backlog = []; // dives ended before the store answered: { id, body, dive }, at most 4
  const settled = new Map(); // a keeper beaten or bribed in this dive, by `<band>:<kind>`: what it does after that (stepping aside, taking the discs) is not another fight

  function safeStore() { try { return window.localStorage; } catch { return null; } }
  function readOn() { try { return store?.getItem(A.key) !== '0'; } catch { return true; } }
  const guard = (f) => (...a) => { if (dead) return undefined; try { return f(...a); } catch (e) { failed++; return undefined; } };

  // ---- the store: asked once; null (or no answer at all) and nothing is ever written
  try {
    const p = o.use ? o.use() : (typeof window !== 'undefined' ? window.claude?.use?.('db') : null);
    Promise.resolve(p).then((got) => { if (!got || typeof got.doc !== 'function') { die(); return; } db = got; phase = 'connected'; status(); load(); }, () => die());
  } catch { die(); }
  function die() { dead = true; phase = 'none'; dive = band = fight = water = null; places = null; status(); stopTimer(); }
  function status() { try { o.onStatus?.(statusText()); } catch {} }
  function statusText() { return !on ? 'off' : phase === 'none' ? 'no store here' : phase === 'waiting' ? 'looking for the store' : 'recording'; }

  // what was met before recording began counts as seen, dated 'before' (the teaching lines a player has learned, the feats, the places been to)
  function load() {
    const d = db;
    swallow(() => d.doc('meta/seen').get()).then((s) => { if (!s) return; seen.loaded = true; seen.exists = !!s.exists;
      const got = s.exists ? s.data() || {} : {}; for (const k of ['line', 'place', 'creature', 'feature']) { const had = got[k] || {}; seen.doc[k] = { ...seen.doc[k], ...had }; // (what the store already had stands: met again before it answered is not news)
        if (seen.news[k]) { for (const id of Object.keys(had)) delete seen.news[k][id]; if (!Object.keys(seen.news[k]).length) delete seen.news[k]; } }
      seen.all = !!got.all && got.all.n === catalogue().n; if (!seen.all || Object.keys(seen.news).length) writers.seen.want(); });
    swallow(() => d.doc('meta/totals').get()).then((s) => { if (!s) return; totals.loaded = true; totals.doc = s.exists ? { ...blankTotals(), ...JSON.parse(JSON.stringify(s.data() || {})) } : blankTotals();
      for (const B of backlog.splice(0)) if (B.dive.pendingFold) fold(true, B.dive); if (dive?.pendingFold) fold(); pump(true); });
    // dives that ended before the store answered (a quick New descent in the first seconds of a visit): written now, as they ended
    if (on) for (const B of backlog) swallow(() => d.doc(`dives/${B.id}`).set(B.body));
  }
  function swallow(f) { try { return Promise.resolve(f()).catch(() => { refused++; return null; }); } catch { refused++; return Promise.resolve(null); } } // (a store call refused or failing: counted, never thrown)

  // ---- a writer per document: one write at a time, at most one every `every` seconds, but forced at the end
  function writer() {
    return { busy: 0, owed: false, force: false, last: -1e12, log: [],
      want(force = false) { this.owed = true; if (force) this.force = true; },
    };
  }
  function startTimer() { if (!timer && !dead) timer = timers.set(() => { try { pump(false); } catch { failed++; } }, A.poll * 1000); }
  function stopTimer() { if (timer) { try { timers.clear(timer); } catch {} timer = null; } }
  startTimer();
  function pump(end) {
    if (dead || !db || !on) return;
    if (dive && !dive.how && totals.doc) fold(false); // (the totals follow an open dive too, at the batch's pace, not only its end: they stood still from 30 Nov 22:25 when no end landed)
    go(writers.dive, 'dive', end); go(writers.seen, 'seen', end); go(writers.totals, 'totals', end);
  }
  // A write already on its way never holds back a dive's end (or the page going): the end is sent at once beside it, a whole `set` that lands
  // after the one before it. (Until 4 Dec it waited for the write in flight, and on closing a tab the 'hidden' write took the writer a moment
  // before 'pagehide': the end waited for an answer the closing page never got, so 11 of 12 dives were left reading 'open'.)
  function go(w, which, end) {
    if (!w.owed || (w.busy && !(w.force || end))) return;
    const t = now(); if (!(w.force || end) && t - w.last < A.every * 1000) return;
    const job = which === 'dive' ? diveJob() : which === 'seen' ? seenJob() : totalsJob(); if (!job) { if (which !== 'dive') w.owed = false; return; }
    w.owed = false; w.force = false; w.busy++; w.last = t; w.log.push({ t, which, end: !!end, bytes: job.bytes || 0 });
    if (w.log.length > 200) w.log.shift();
    swallow(job.run).then(() => { w.busy--; if (w.owed && (w.force || end)) go(w, which, true); });
  }
  function diveJob() {
    if (!dive || dive.play < A.minPlay) return null;
    const doc = capped(diveDoc()); if (!doc) return null; const d = db, path = `dives/${dive.id}`; dive.written = true;
    return { bytes: doc.bytes, run: () => d.doc(path).set(doc.body) };
  }
  function seenJob() {
    if (!seen.loaded) return null; const news = seen.news; seen.news = {}; const d = db;
    const body = { v: A.v, upd: iso(now()) }; for (const k of Object.keys(news)) body[k] = news[k];
    if (!seen.all) { body.all = catalogue(); seen.all = true; }
    if (!seen.exists) { seen.exists = true; const whole = { ...body, line: seen.doc.line, place: seen.doc.place, creature: seen.doc.creature, feature: seen.doc.feature }; return { bytes: JSON.stringify(whole).length, run: () => d.doc('meta/seen').set(whole) }; }
    if (Object.keys(body).length <= 2) return null;
    return { bytes: JSON.stringify(body).length, run: () => d.doc('meta/seen').update(body) };
  }
  function totalsJob() {
    if (!totals.loaded || !totals.dirty) return null; totals.dirty = false; const body = JSON.parse(JSON.stringify(totals.doc)); body.v = A.v; body.upd = iso(now()); const d = db;
    return { bytes: JSON.stringify(body).length, run: () => d.doc('meta/totals').set(body) };
  }

  // ---- the seen document: a key the first time it is met, with when and in which build
  function met(kind, id) {
    if (!id || seen.doc[kind]?.[id]) return; const v = [iso(now()), build()];
    seen.doc[kind][id] = v; (seen.news[kind] ??= {})[id] = v; if (dive) dive.firsts++; writers.seen.want();
  }
  function before(kind, ids) { for (const id of ids) if (id && !seen.doc[kind][id]) { const v = ['before', null]; seen.doc[kind][id] = v; (seen.news[kind] ??= {})[id] = v; writers.seen.want(); } }
  function catalogue() { const all = { line: LINES, place: PLACES, creature: CREATURES, feature: [...FEATURES, ...(ctx?.shellTypes?.() || []).map((t) => `shell:${t}`)] }; all.n = all.line.length + all.place.length + all.creature.length + all.feature.length; return all; }

  // ---- totals: a dive's share, folded in as a difference from what it gave last time (so a dive written at page hide and then played on is not counted twice)
  function blankTotals() { return { v: A.v, dives: 0, bench: 0, play: 0, died: 0, won: 0, quit: 0, closed: 0, reached: [0, 0, 0, 0, 0], lost: {}, keepers: {}, swarms: 0, shells: 0, discs: 0, rides: 0, cross: 0, strong: 0, last: null }; }
  function share(dive) {
    const s = blankTotals(); delete s.v; delete s.last; if (!dive) return s;
    if (dive.wb) { s.bench = 1; return s; } // a dive the Workbench touched is counted apart from real play
    s.dives = 1; s.play = Math.round(dive.play); if (dive.how && s[dive.how] !== undefined) s[dive.how] = 1;
    for (const b of Object.keys(dive.bands)) s.reached[+b] = 1;
    for (const b of Object.values(dive.bands)) { for (const [k, n] of Object.entries(b.lost)) s.lost[k] = (s.lost[k] || 0) + n; s.swarms += Object.values(b.swarms).reduce((a, n) => a + n, 0); s.shells += b.shells.length; s.discs += b.discs.got; s.rides += b.cur.rides; s.cross += b.cur.cross; s.strong += Math.round(b.cur.strong); }
    for (const f of dive.fights) { const k = (s.keepers[f.k] ??= { fights: 0, beaten: 0, bribed: 0, left: 0, died: 0, open: 0 }); k.fights++; k[f.out] = (k[f.out] || 0) + 1; }
    return s;
  }
  function fold(force = true, D = dive) {
    if (!D || D.play < A.minPlay) return; // (a dive too short to be written is not counted either)
    if (!totals.doc) { D.pendingFold = true; return; } // the store's totals have not been read yet: folded when they are (load)
    D.pendingFold = false; const s = share(D), was = D.folded || share0(); D.folded = s;
    add(totals.doc, s, was); totals.doc.last = D.id; totals.dirty = true; writers.totals.want(force);
  }
  function share0() { const s = blankTotals(); delete s.v; delete s.last; return s; }
  function add(T, s, was) {
    for (const k of Object.keys(s)) {
      if (k === 'reached') { T.reached = T.reached || [0, 0, 0, 0, 0]; for (let i = 0; i < 5; i++) T.reached[i] = (T.reached[i] || 0) + (s.reached[i] || 0) - (was.reached[i] || 0); }
      else if (typeof s[k] === 'number') T[k] = (T[k] || 0) + s[k] - (was[k] || 0);
      else if (k === 'lost') { T.lost = T.lost || {}; for (const q of new Set([...Object.keys(s.lost), ...Object.keys(was.lost)])) T.lost[q] = (T.lost[q] || 0) + (s.lost[q] || 0) - (was.lost[q] || 0); }
      else if (k === 'keepers') { T.keepers = T.keepers || {}; for (const q of new Set([...Object.keys(s.keepers), ...Object.keys(was.keepers)])) { const a = s.keepers[q] || {}, b = was.keepers[q] || {}, t = (T.keepers[q] ??= {}); for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) t[f] = (t[f] || 0) + (a[f] || 0) - (b[f] || 0); } }
    }
  }

  // ---- the dive document
  function newBand(i) { return { fts: [], ftCur: null, b: i, t: 0, at: dive ? round(dive.play) : 0, n: 0, places: {}, swarms: {}, fish: 0, shells: [], discs: { got: 0, paid: 0, lost: 0 }, lost: {}, cur: { rides: 0, cross: 0, strong: 0, water: 0, ids: [] }, out: null }; }
  function diveDoc() {
    const D = dive, bands = Object.values(D.bands).sort((a, b) => a.b - b.b).map((b) => ({ ft: b.fts.filter((f) => f.n > 0).map(ftDoc), b: b.b, t: round(b.t), at: b.at, n: b.n, out: b.out, places: b.places, swarms: b.swarms, fish: b.fish, shells: b.shells, discs: b.discs, lost: b.lost, cur: { ...b.cur, strong: round(b.cur.strong), water: round(b.cur.water) } }));
    return { v: A.v, id: D.id, build: D.build, seed: D.seed, ms0: D.ms0, t0: iso(D.ms0), t1: iso(D.ms1 || now()), how: D.how || 'open', by: D.by || null, band: D.deep, play: round(D.play), idle: round(D.idle),
      len: D.len, longest: D.longest, discs: D.discs, wb: D.wb ? 1 : 0, bench: D.bench, set: setDoc(D.set), bands, fights: D.fights.map(fightDoc),
      shells: { got: D.shells, gone: D.gone, worn: D.worn }, firsts: D.firsts, desc: D.desc || null, start: D.start || null, deaths: D.lives.length, lives: D.lives, snaps: D.snaps, chases: D.chases || [], resp: D.resp, gpu: D.gpu ?? null, lay: D.lay ?? null, ended: D.ended || null, nursery: D.nursery, back: D.back, from: D.from, barra: D.barra || null, trunc: 0 };
  }
  function setDoc(S) { return { input: roundAll(S.input), cam: roundAll(S.cam), water: S.water, rings: S.rings, shed: S.shed, sound: S.sound, contact: S.contact, bed: S.bed, world: S.world || [], hint: S.hint, marks: S.marks, timer: S.timer, garden: S.garden || [], straight: S.straight, slab: S.slab || [], ripples: S.ripples || [], puffs: S.puffs || [], trails: S.trails || [] }; }
  const roundAll = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, round(v)]));
  function ftDoc(f) { return { looks: f.looks, n: f.n, med: round(ftAt(f.h, f.n, 0.5, f.max)), p95: round(ftAt(f.h, f.n, 0.95, f.max)), max: round(f.max), over: round(f.over / f.n, 3), px: f.px, dpr: f.dpr, pr: f.pr }; }
  // a touch screen's layout as the dive began (touch.js): null elsewhere; undefined while the game has not handed in its layout yet (the first
  // dive of a page begins before attach(): it is read again at the first quarter-second look, as the graphics card is)
  function layOf() { if (!ctx?.layout) return undefined; try { const l = ctx.layout(); return l ? { o: l.o, app: l.app, safe: l.safe } : null; } catch { return null; } }
  function gpuOf() { if (gpuName !== undefined) return gpuName; if (!ctx?.gpu) return undefined; try { const g = ctx.gpu(); gpuName = g ? String(g).slice(0, 120) : null; } catch { gpuName = null; } return gpuName; } // (asked once a page)
  // the look switches and the canvas, read at the quarter-second look (never a frame): a different set of switches starts a new run of frame times
  function ftLooks() {
    if (!band) return; let L = null, S = null; try { L = ctx?.looks?.() || null; S = ctx?.screen?.() || null; } catch { failed++; }
    const key = L ? JSON.stringify(L) : '';
    if (band.ftCur && band.ftCur.key === key) { if (S) { band.ftCur.px = [S.w | 0, S.h | 0]; band.ftCur.dpr = S.dpr; band.ftCur.pr = S.pr; } return; }
    const was = band.fts.find((f) => f.key === key);
    if (was) { band.ftCur = was; return; }
    if (band.fts.length >= A.ft.segs) { band.ftCur = band.fts.at(-1); band.ftCur.mixed = 1; return; } // (past the cap the last run takes them all)
    band.ftCur = { key, looks: L, h: new Uint32Array(FT_BINS), n: 0, max: 0, over: 0, px: S ? [S.w | 0, S.h | 0] : null, dpr: S?.dpr ?? null, pr: S?.pr ?? null }; band.fts.push(band.ftCur);
  }
  function fightDoc(f) { return { k: f.k, b: f.b, t: round(f.t), dur: round(f.dur), out: f.out, lost: f.lost, bait: f.bait, cols: f.cols, hits: f.hits }; }
  // the hard cap: lists cut back (fights, shells, Workbench ids, places) until it fits; marked `trunc`
  function capped(doc) {
    let s = JSON.stringify(doc); if (s.length <= A.cap) return { body: doc, bytes: s.length };
    doc.trunc = 1; doc.bench = {}; doc.shells.got = doc.shells.got.slice(-10); doc.shells.gone = doc.shells.gone.slice(-10); doc.fights = doc.fights.slice(-4);
    for (const b of doc.bands) { b.shells = b.shells.slice(-6); b.cur.ids = []; b.ft = b.ft.slice(-2); }
    s = JSON.stringify(doc); if (s.length <= A.cap) return { body: doc, bytes: s.length };
    for (const b of doc.bands) { b.places = {}; b.lost = {}; } doc.fights = []; s = JSON.stringify(doc);
    return s.length <= A.cap ? { body: doc, bytes: s.length } : null; // (never: what is left is a few dozen numbers)
  }

  // ---- what the game tells it
  const api = {
    get on() { return on; },
    set on(v) { on = !!v; try { store?.setItem(A.key, on ? '1' : '0'); } catch {} status(); if (on) { if (dive) writers.dive.want(); pump(false); } },
    status: statusText,
    attach: guard((c) => { ctx = c; known(); }),
    // a dive begins (startRun): the one before it, if it was played, ends as left
    dive: guard((seed) => {
      if (dive) { end('quit', null, 'new'); keep(); }
      const t = now(); closed = false;
      dive = { id: diveId(t), ms0: t, ms1: 0, seed: seed | 0, build: build(), play: 0, idle: 0, how: null, ended: null, by: null, deep: 0, len: 0, longest: 0, discs: 0, wb: false, bench: {}, bands: {}, fights: [], barra: null, shells: [], gone: [], worn: [], firsts: 0, written: false, folded: null,
        set: { input: {}, cam: {}, water: [], rings: [], shed: [], sound: [], contact: [], bed: [], world: [], hint: [], marks: [], timer: [], garden: [], straight: [], slab: [], ripples: [], puffs: [], trails: [] }, gpu: gpuOf(), lay: layOf(), nursery: null, back: 0, from: null, desc: null, start: null, lives: [], snaps: [], chases: [], resp: {} };
      band = null; fight = null; water = null; lastDiscs = null; paidSince = 0; acc = 0; places = null; settled.clear();
      known();
    }),
    // the dive in hand was brought back by the page (the viewer's reload on a new version: the same seed, band and length as the page before it).
    // from: that page's dive id, if it handed one over. Not a Workbench jump, and not swum: a reader counts its first band as carried
    back: guard((from) => { if (!dive) return; dive.back = 1; dive.from = typeof from === 'string' ? from.slice(0, 40) : null; changed(); }),
    // the dive is left for the front page (title.js comeBack): it ends as quit, `ended` 'title'
    end: guard((why) => { end('quit', null, String(why || 'title')); }),
    // the nursery (the tutorial's hoops and jar): 'finished' (its last lesson done) or 'skipped' (Skip tutorial, or teaching switched off in it)
    nursery: guard((out, step) => { if (!dive) return; const N = (dive.nursery ??= { out: 'open', step: step | 0, at: round(dive.play) }); if (N.out === 'open') { N.out = out; N.step = step | 0; N.t = round(dive.play); changed(); } }),
    get id() { return dive ? dive.id : null; },
    // ---- the descent (5 Dec): a dive document is now one play session of a descent (from a new descent, a Continue, or a page brought back, to the
    // page going, a new descent or the front page). desc: the descent's id; start: 'new', 'continue' or 'back'. A death no longer ends it: it is a life
    // in `lives`; the keeper's fight in hand ends as died, as before
    descent: guard((id, how) => { if (!dive) return; dive.desc = typeof id === 'string' ? id.slice(0, 40) : null; dive.start = ['new', 'continue', 'back'].includes(how) ? how : null; changed(); }),
    // a death: band, cause, length and shells at death (types, head first), discs dropped in the heap, and (filled in later) how many of them came back
    life: guard((o) => { if (!dive) return; if (fight) closeFight('died'); if (dive.lives.length < A.lives) dive.lives.push({ b: o.b | 0, t: round(dive.play), by: o.by ? String(o.by).slice(0, 24) : null, len: o.len | 0, shells: (o.shells || []).slice(0, 9), discs: o.discs | 0, back: 0, lost: 0 }); met('feature', 'death'); changed(); }),
    // discs of the last heap taken back by swimming over them; or the heap's discs gone (a second death before they were taken, or the band left)
    heap: guard((n, gone) => { const L = dive?.lives[dive.lives.length - 1]; if (!L || !(n > 0)) return; if (gone) L.lost += n | 0; else L.back += n | 0; changed(); }),
    // the checkpoint written by going down a rift: the band arrived on and the shells it arrived with, head first
    chase: guard((b, fish, of, secs, grew) => { if (!dive || (dive.chases || (dive.chases = [])).length >= A.lives) return; dive.chases.push([b | 0, fish | 0, of | 0, round(secs), grew | 0]); changed(); }), // (the rift's chase, chase.js: band left, stragglers eaten, laid, seconds, segments grown on the way down)
    snap: guard((b, shells) => { if (!dive || dive.snaps.length >= A.lives) return; dive.snaps.push([b | 0, (shells || []).slice(0, 9), round(dive.play)]); changed(); }),
    // what came back on its own (RESPAWN in main.js): swarm, hunter, discs, station, crabs; and 'death' kinds as death-swarm, death-hunter
    respawn: guard((kind, n = 1) => { if (!dive || !(n > 0)) return; const k = String(kind).slice(0, 20); dive.resp[k] = (dive.resp[k] || 0) + (n | 0); changed(); }),
    // a band entered (enterFloor): the one left is marked as left by the rift, or by rising out of it at the end
    band: guard((i) => {
      if (!dive) return; if (band && band.b !== i && !band.out) band.out = i > band.b ? 'rift' : 'rise';
      band = dive.bands[i] ??= newBand(i); band.n++; dive.deep = Math.max(dive.deep, i); places = null; water = null;
      if (i > 0) met('feature', `band:${i}`);
      if (fight && fight.b !== i) closeFight('left');
    }),
    // every frame of play: a number added; every `tick` seconds a look at where things are
    frame: guard((dt, playing, idle) => {
      if (!dive || !band || !(dt > 0)) return;
      if (!playing) return; dive.play += dt; band.t += dt; if (idle) dive.idle += dt;
      if (fight) fight.dur += dt;
      if ((acc += dt) >= A.tick) { const k = acc; acc = 0; look(k); }
    }),
    // a drawn frame of play: ms since the one before (main.js's animation loop). A bin counted, the worst kept: nothing made
    ft: (ms) => { if (dead || !band || !(ms > 0) || ms > A.ft.skip) return; let f = band.ftCur; if (!f) { try { ftLooks(); } catch { failed++; } f = band.ftCur; if (!f) return; }
      f.h[ftBin(ms)]++; f.n++; if (ms > f.max) f.max = ms; if (ms > A.ft.over) f.over++; },
    // the water at the head this frame (curStep): k its strength, tier 'weak' | 'strong', c the current it is (its id), x, z the head, fx, fz the way the water goes
    water: guard((dt, k, tier, c, x, z, fx, fz) => {
      if (!dive || !band || !(dt > 0)) return;
      if (k > A.water.moving) {
        band.cur.water += dt; if (tier === 'strong') { band.cur.strong += dt; met('feature', 'strong'); }
        if (!water) water = { x, z, id: c?.id ?? null, ux: 0, uz: 0, t: 0 }; water.t += dt; if (c && c.id != null) water.id = c.id;
        water.ux += (fx || 0) * dt; water.uz += (fz || 0) * dt;
        water.ex = x; water.ez = z;
      } else if (water) { endWater(); }
    }),
    lost: guard((n, what) => { if (!dive || !band) return; const k = String(what || 'unknown'); band.lost[k] = (band.lost[k] || 0) + n; if (fight) fight.lost += n; dive.by = k; changed(); }),
    died: guard((what) => { if (fight) closeFight('died'); end('died', what || dive?.by || null, 'death'); }),
    won: guard((how) => { end('won', how || null, 'win'); met('feature', 'end:won'); }),
    swarm: guard((tier, n) => { if (!band) return; band.swarms[tier] = (band.swarms[tier] || 0) + 1; band.fish += n | 0; changed(); met('feature', `swarm:${tier}`); met('creature', SWARM_OF[band.b] || 'sprat'); }),
    shell: guard((type) => { if (!dive || !band) return; if (dive.shells.length < A.shells) dive.shells.push([type, band.b, round(dive.play)]); if (band.shells.length < A.shells) band.shells.push(type); changed(); met('feature', `shell:${type}`); }),
    shellGone: guard((types, why) => { if (!dive) return; for (const t of types || []) if (dive.gone.length < A.shells) dive.gone.push([t, why || 'lost', band ? band.b : null]); changed(); }),
    shed: guard(() => { met('feature', 'shed'); if (fight) fight.bait++; }),
    paid: guard((n) => { if (band && n > 0) { band.discs.paid += n; paidSince += n; changed(); } }),
    // a keeper's fight: an event of its fight (guards.js, mason.js, basin.js), or a bite by it. who: its kind
    keeper: guard((who, kind) => {
      if (!dive || !band || !who) return;
      if (settled.has(`${band.b}:${who}`)) return; // (beaten or bribed already: his stepping aside, his taking the discs are not a fight. 30 Nov: one bribe read as three fights)
      if (!fight || fight.k !== who) { if (fight) closeFight('left'); fight = { k: who, b: band.b, t: dive.play, dur: 0, out: 'open', lost: 0, bait: 0, cols: 0, hits: 0, quiet: 0 }; if (dive.fights.length < A.fights) dive.fights.push(fight); changed(); if (kind !== 'down' && kind !== 'bribed') met('feature', `fight:${who}`); } // (beaten or bribed with no fight before it: a fight of no length)
      fight.quiet = 0; if (kind === 'hurt' || kind === 'crack' || kind === 'numb' || kind === 'off' || kind === 'tooth' || kind === 'hit') fight.hits++;
      if (kind === 'down') { settle(who); closeFight('beaten'); met('feature', `beat:${who}`); met('feature', 'feat:guard'); } else if (kind === 'bribed') { settle(who); closeFight('bribed'); met('feature', 'bribe'); }
    }),
    column: guard(() => { met('feature', 'column'); if (fight) fight.cols++; }),
    // the first band's barracuda (barracuda.js): kind 'notice' (it began watching), 'windup', 'strike' (it took its segment), 'miss', 'ram' (stunned in its
    // wind-up), 'ignore' (it lost interest because the coat was dazzle), 'slab' (the carved slab seen); dazzle: the coat was in the dazzle style. Counted
    // in the dive's `barra` { notice, windup, strike, miss, ram, ignore, slab, dz: { windup, strike } (those with the dazzle coat on) }
    barracuda: guard((kind, dazzle) => { if (!dive || !kind) return; const B = (dive.barra ??= { notice: 0, windup: 0, strike: 0, miss: 0, ram: 0, ignore: 0, slab: 0, dz: { windup: 0, strike: 0 } });
      if (kind in B && typeof B[kind] === 'number') B[kind]++; if (dazzle && kind in B.dz) B.dz[kind]++; changed(); met('creature', 'barracuda'); }),
    line: guard((id) => met('line', id)),
    feature: guard((id) => met('feature', id)),
    place: guard((name) => visit(name)),
    bench: guard((id) => { if (!dive || !id) return; dive.wb = true; if (/^dev-mason/.test(id)) for (const k of [...settled.keys()]) if (k.endsWith(':mason')) settled.delete(k); /* (the Workbench's spare Mason is a new one to fight) */ if (dive.bench[id] || Object.keys(dive.bench).length < A.bench) dive.bench[id] = (dive.bench[id] || 0) + 1; met('feature', 'workbench'); if (dive.folded) fold(); writers.dive.want(); }),
    // the page is going away or hidden: what is owed goes now; on pagehide the dive is written as closed (played on, it is written again)
    // Hidden (a tab switched, a phone locked, and always just before a page closes): the dive is written as closed at once, `ended` 'hidden', and
    // folded into the totals; 'pagehide' writes it again as 'pagehide'. Seen again (the tab comes back, or the page from the browser's cache), it is
    // open once more and the totals take the 'closed' back: a dive is counted once, as it last ended.
    hide: guard((gone) => { if (!dive) return pump(true);
      if (!dive.how || (closed && dive.how === 'closed')) { dive.how = 'closed'; dive.ended = gone ? 'pagehide' : 'hidden'; dive.ms1 = now(); closed = true; if (band && !band.out) band.out = 'closed'; snapEnd(); fold(); }
      writers.dive.want(true); pump(true); }),
    show: guard(() => { if (dive && closed && dive.how === 'closed') { dive.how = null; dive.ended = null; dive.ms1 = 0; closed = false; if (band && band.out === 'closed') band.out = null; fold(); writers.dive.want(); } }),
    flush: guard((end) => pump(!!end)),
    // for the checks
    debug: { get dive() { return dive && diveDoc(); }, get seen() { return seen; }, get totals() { return totals; }, writers, get dead() { return dead; }, get failed() { return failed; }, get refused() { return refused; }, get phase() { return phase; }, capped, catalogue, pump, get fight() { return fight; } },
  };
  // what was met before recording began, from the game's own memory (teaching lines learned, feats, shells found, places been to): dated 'before'
  // (only lines still in the catalogue: the game's memory can hold retired ones, such as keeper-poor and keeper-stone from before the bribe went to the Mason)
  function known() { try { const k = ctx?.known?.(); if (k) { before('line', (k.lines || []).filter((id) => LINES.includes(id))); before('feature', k.features); before('place', k.places); } } catch { failed++; } }
  function settle(who) { if (band) settled.set(`${band.b}:${who}`, 1); }
  // ended: what ended it ('death' before the descent, 5 Dec; 'win', 'new' a new dive begun over it (New descent), 'title' back to the front page, 'hidden', 'pagehide')
  function end(how, by, why = null) {
    if (!dive || dive.how && dive.how !== 'closed') return; closed = false;
    dive.how = how; dive.ended = why; if (by) dive.by = by; dive.ms1 = now(); if (band && (!band.out || band.out === 'closed')) band.out = how;
    if (fight) closeFight(how === 'died' ? 'died' : 'left');
    if (water) endWater();
    snapEnd(); writers.dive.want(true); fold(); pump(true);
  }
  function keep() { if (db || dead || !dive || dive.play < A.minPlay || backlog.length >= 4) return; const doc = capped(diveDoc()); if (doc) backlog.push({ id: dive.id, body: doc.body, dive }); }
  function snapEnd() { try { const s = ctx?.state?.(); if (s) { dive.len = s.segs; dive.longest = Math.max(dive.longest, s.longest || 0); dive.discs = s.discs; dive.worn = s.worn || []; } } catch {} }
  function closeFight(out) { if (!fight) return; fight.out = out; fight = null; changed(); }
  function changed() { writers.dive.want(); } // something other than the clock moved: the dive is owed a write (sent at the next batch)
  function endWater() {
    const w = water; water = null; if (!w || !band) return;
    const dx = ctx?.wrap ? ctx.wrap(w.ex - w.x) : w.ex - w.x, dz = ctx?.wrap ? ctx.wrap(w.ez - w.z) : w.ez - w.z, ul = Math.hypot(w.ux, w.uz);
    const along = ul > 1e-6 ? (dx * w.ux + dz * w.uz) / ul : 0;
    changed();
    if (along >= A.water.ride) { band.cur.rides++; met('feature', 'ride'); if (w.id != null && band.cur.ids.length < 12 && !band.cur.ids.includes(w.id)) band.cur.ids.push(w.id); }
    else { band.cur.cross++; met('feature', 'crossing'); }
  }
  function visit(name) {
    if (!band || !dive) return; const p = band.places[name];
    if (p) p[1]++; else band.places[name] = [round(dive.play), 1]; changed();
    met('place', name); for (const c of PLACE_CREATURES[name] || []) met('creature', c);
  }
  // every `tick` seconds of play: where the fish is against the band's places, which creatures are near, the discs, the keeper's fight, the settings
  function look(k) {
    const c = ctx; if (!c) return;
    if (dive.gpu === undefined) dive.gpu = gpuOf();
    if (dive.lay === undefined) dive.lay = layOf();
    const s = c.state?.(); if (!s) return;
    if (s.segs !== dive.len) changed(); dive.len = s.segs; dive.longest = Math.max(dive.longest, s.longest || 0);
    // discs: what came on the coat, and what went off it other than paid
    if (lastDiscs !== null && s.discs + paidSince !== lastDiscs) { const d = s.discs + paidSince - lastDiscs; if (d > 0) { band.discs.got += d; met('feature', 'disc'); } else band.discs.lost += -d; } // (paid is counted where it is paid: not again as lost)
    paidSince = 0;
    if (s.discs !== lastDiscs) changed();
    lastDiscs = s.discs; dive.discs = s.discs;
    // settings in use, by time
    ftLooks();
    const S = dive.set; S.input[s.input] = (S.input[s.input] || 0) + k; S.cam[s.cam] = (S.cam[s.cam] || 0) + k;
    for (const [key, v] of [['water', s.water], ['rings', s.rings], ['shed', s.shed], ['sound', s.sound], ['contact', s.contact], ['bed', s.bed], ['world', s.worldOf], ['hint', s.hint], ['marks', s.marks], ['timer', s.timer], ['garden', s.garden], ['straight', s.straight], ['slab', s.slab], ['ripples', s.ripples], ['puffs', s.puffs], ['trails', s.trails]]) if (v !== undefined && v !== null && !(S[key] ||= []).includes(v) && S[key].length < 6) S[key].push(v);
    // the nursery: begun when the game says a lesson is in hand; its step kept until it is finished or skipped
    if (Number.isFinite(s.tut)) { if (!dive.nursery) { dive.nursery = { out: 'open', step: s.tut, at: round(dive.play) }; changed(); } else if (dive.nursery.out === 'open' && dive.nursery.step !== s.tut) { dive.nursery.step = s.tut; changed(); } }
    // places
    if (!places || placesWorld !== s.world || (placesAge += k) > 4) { const was = new Map(places ? places.map((p, i) => [p.name + (p.x ?? '') + (p.z ?? ''), placesWas[i]]) : []); places = c.places?.() || []; placesWas = places.map((p) => !!was.get(p.name + (p.x ?? '') + (p.z ?? ''))); placesWorld = s.world; placesAge = 0; }
    const wrap = c.wrap || ((d) => d);
    for (let i = 0; i < places.length; i++) { const p = places[i]; // (what the game hands in is read, never written: whether the fish was inside is kept here)
      const inside = p.in ? p.in(s.x, s.z) : Math.hypot(wrap(p.x - s.x), wrap(p.z - s.z)) < p.r;
      if (inside && !placesWas[i]) visit(p.name); placesWas[i] = inside;
    }
    // creatures near enough to be heard (castNear), each by its component
    const near = c.creatures?.(); if (near) for (const id in near) if (near[id] > A.creature) met('creature', CREATURE_OF[id] || id);
    // the band's keeper bribed (with or without a fight first: a bribe paid straight is a fight of no length, out 'bribed')
    const bk = c.bandKeeper?.(); if (bk && bk.bribed && !bribed.has(bk.ref)) { bribed.add(bk.ref); if (!settled.has(`${band.b}:${bk.kind}`)) api.keeper(bk.kind, 'bribed'); }
    // a keeper's fight: beaten or bribed as the keeper says; left when the fish is far and nothing has happened for a while
    if (fight) {
      const g = c.keeper?.(fight.k);
      if (g && g.bribed) { settle(fight.k); closeFight('bribed'); met('feature', 'bribe'); } else if (g && g.beaten) { const k = fight.k; settle(k); closeFight('beaten'); met('feature', `beat:${k}`); }
      else if (fight && (fight.quiet += k) > A.fight.quiet && (!g || g.d > A.fight.far)) closeFight('left');
    }
  }
  return api;
}
