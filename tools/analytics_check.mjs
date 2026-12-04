// The play analytics' check (game/analytics.js), in Node with a fake store: no browser, no page.
//   node tools/analytics_check.mjs [--example out.json] [--quiet]
// What it holds: a scripted dive gives the expected document (and meta/seen, meta/totals); with the store null, never answering, or answering
// with every call refused, nothing throws, nothing is written and the game's own state (handed in frozen) is untouched; a 40-minute dive stays
// under the cap, and a dive stuffed far past anything real is cut to fit; writes to one document are never closer than ANALYTICS.every
// except at a dive's end and on page hide; the Workbench flag; the three example queries of ANALYTICS.md on the fake store. It measures what
// a frame costs (frame() and water() each frame, the quarter-second look) and a typical 15-minute dive's document in bytes. And the frame time
// (ft(), water light's trial): kept per band and per set of look switches in a fixed histogram, read back as median, 95th percentile, worst and the
// share over 25 ms; the canvas, the pixel ratio and the graphics card; nothing allocated per frame; the query "frame time by band, water light on
// against off" of ANALYTICS.md on the fake store.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..');
const { createAnalytics, ANALYTICS: A, PLACES, LINES, FT_EDGES, ftAt } = await import(pathToFileURL(path.join(ROOT, 'game/analytics.js')).href);
const args = process.argv.slice(2), exampleOut = args.includes('--example') ? args[args.indexOf('--example') + 1] : null, quiet = args.includes('--quiet');
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const flush = async (n = 6) => { for (let i = 0; i < n; i++) await Promise.resolve(); };

// ---- a fake store: documents in a Map, every write logged with the fake clock's time
function fakeDb(clock, { reject = false } = {}) {
  const docs = new Map(), log = [];
  const no = () => Promise.reject({ code: 'unavailable', message: 'refused' });
  const ref = (p) => ({ id: p.split('/').pop(), path: p,
    get: () => (reject ? no() : Promise.resolve({ id: p, exists: docs.has(p), data: () => (docs.has(p) ? JSON.parse(JSON.stringify(docs.get(p))) : undefined), metadata: {} })),
    set: (d) => { if (reject) return no(); if (typeof d !== 'object' || Array.isArray(d)) throw new Error('not an object'); log.push({ t: clock.t, path: p, op: 'set', bytes: JSON.stringify(d).length }); docs.set(p, JSON.parse(JSON.stringify(d))); return Promise.resolve(); },
    update: (d) => { if (reject) return no(); if (!docs.has(p)) return Promise.reject({ code: 'invalid_argument' }); log.push({ t: clock.t, path: p, op: 'update', bytes: JSON.stringify(d).length }); docs.set(p, merge(docs.get(p), JSON.parse(JSON.stringify(d)))); return Promise.resolve(); },
    delete: () => { docs.delete(p); return Promise.resolve(); } });
  const merge = (a, b) => { for (const [k, v] of Object.entries(b)) a[k] = v && typeof v === 'object' && !Array.isArray(v) && a[k] && typeof a[k] === 'object' && !Array.isArray(a[k]) ? merge(a[k], v) : v; return a; };
  const query = (col, f = [], o = null, n = 1000) => ({
    where: (field, op, v) => query(col, [...f, [field, op, v]], o, n), orderBy: (field, dir = 'asc') => query(col, f, [field, dir], n), limit: (k) => query(col, f, o, k),
    get: () => { let L = [...docs.entries()].filter(([p]) => p.startsWith(col + '/') && p.split('/').length === col.split('/').length + 1).map(([p, d]) => ({ id: p.split('/').pop(), exists: true, data: () => d }));
      for (const [field, op, v] of f) L = L.filter((x) => { const a = x.data()[field]; return op === '==' ? a === v : op === '!=' ? a !== v : op === '>' ? a > v : op === '>=' ? a >= v : op === '<' ? a < v : op === '<=' ? a <= v : op === 'in' ? v.includes(a) : true; });
      if (o) L.sort((x, y) => { const a = x.data()[o[0]], b = y.data()[o[0]]; return (a < b ? -1 : a > b ? 1 : 0) * (o[1] === 'desc' ? -1 : 1); });
      L = L.slice(0, n); return Promise.resolve({ docs: L, size: L.length, empty: !L.length }); },
    doc: (id) => ref(`${col}/${id}`) });
  return { db: { doc: ref, collection: (p) => query(p) }, docs, log };
}
// a fake clock and its interval timers
function fakeClock(start = Date.UTC(2026, 10, 30, 17, 0, 0)) {
  const c = { t: start, timers: new Map(), n: 0 };
  c.now = () => c.t;
  c.timers_ = { set: (f, ms) => { const id = ++c.n; c.timers.set(id, { f, ms, next: c.t + ms }); return id; }, clear: (id) => c.timers.delete(id) };
  c.advance = (ms) => { c.t += ms; for (const T of c.timers.values()) while (T.next <= c.t) { T.next += T.ms; T.f(); } };
  return c;
}
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
const deepFreeze = (o) => { if (o && typeof o === 'object' && !Object.isFrozen(o)) { Object.freeze(o); for (const v of Object.values(o)) deepFreeze(v); } return o; };

// ---- the game, as the analytics sees it through attach(): a fish swimming a scripted route through a band's places
function fakeGame({ frozen = false } = {}) {
  const g = { world: { id: 'band' }, x: 102, z: 102, segs: 6, longest: 6, discs: 0, input: 'keys', cam: 'look', water: 'streaks', rings: 'today', shed: 1, sound: 'on', worn: [], cast: {}, guard: null };
  const places = [ { name: 'nest', x: 102, z: 102, r: 6 }, { name: 'bloom', x: 160, z: 120, r: 13 }, { name: 'sandflat', x: 30, z: 60, r: 17 }, { name: 'market', x: 22, z: 52, r: 5 }, { name: 'meadow', x: 33, z: 63, r: 6 },
    { name: 'reef', x: 60, z: 180, r: 15 }, { name: 'reefstation', x: 60, z: 180, r: 4 }, { name: 'kelpwood', x: 150, z: 40, r: 18 }, { name: 'garden', x: 180, z: 180, r: 10 }, { name: 'temple', x: 120, z: 20, r: 18 },
    { name: 'mural', x: 100, z: 195, r: 8 }, { name: 'stone', x: 80, z: 198, r: 6 }, { name: 'keeper', x: 102, z: 200, r: 20 }, { name: 'rift', in: (x, z) => z > 196 && x > 60 && x < 140 } ];
  const ctx = { wrap: (d) => d - 204 * Math.round(d / 204), shellTypes: () => ['ring', 'cap', 'fan', 'horn', 'lamp', 'coil', 'spire', 'spine', 'tusk', 'pearl'],
    state: () => ({ world: g.world, x: g.x, z: g.z, segs: g.segs, longest: g.longest, discs: g.discs, input: g.input, cam: g.cam, water: g.water, rings: g.rings, shed: g.shed, sound: g.sound, worn: g.worn }),
    creatures: () => g.cast, places: () => places.map((p) => ({ ...p })), keeper: (k) => g.guard && g.guard.kind === k ? { beaten: g.guard.beaten, bribed: g.guard.bribed, d: Math.hypot(g.x - 102, g.z - 200) } : null,
    bandKeeper: () => g.guard && { ref: g.guard, kind: g.guard.kind, bribed: g.guard.bribed },
    known: () => ({ lines: ['loop', 'grow'], features: ['feat:swarm'], places: ['sandflat'] }) };
  if (frozen) { deepFreeze(places); }
  return { g, ctx };
}

// one scripted dive (about `minutes` of play), the same each time: it swims to places, takes swarms and shells, loses segments, fights the Mason, rides a current
async function scriptedDive(ana, G, clock, { minutes = 15, fps = 60, bench = false, end = 'died', heavy = 1 } = {}) {
  const { g } = G, dt = 1 / fps, frames = Math.round(minutes * 60 * fps), route = [['nest', 0], ['bloom', 0.08], ['sandflat', 0.18], ['market', 0.22], ['reef', 0.32], ['kelpwood', 0.42], ['garden', 0.52], ['temple', 0.6], ['mural', 0.7], ['stone', 0.74], ['keeper', 0.8], ['rift', 0.95]];
  const P = Object.fromEntries(G.ctx.places().filter((p) => p.x !== undefined).map((p) => [p.name, p]));
  ana.dive(4242); ana.band(0);
  let ri = 0; const cost = { frames: 0, total: 0, worst: 0, all: [] };
  for (let f = 0; f < frames; f++) {
    const k = f / frames;
    while (ri < route.length - 1 && k >= route[ri + 1][1]) ri++;
    const [name] = route[ri], at = P[name] || { x: 100, z: 199 }, riding = k > 0.25 && k < 0.25 + 20 / (minutes * 60); if (!riding) { g.x += (at.x - g.x) * 0.02; g.z += (at.z - g.z) * 0.02; }
    // what happens, now and then (heavy: how many times as often)
    if (f % Math.round(900 / heavy) === 300) { ana.swarm(['s', 'm', 'l', 'h'][(f / 900) % 4 | 0], 12); g.segs = Math.min(40, g.segs + 1); g.longest = Math.max(g.longest, g.segs); }
    if (f % Math.round(4000 / heavy) === 1000) { const t = ['ring', 'fan', 'lamp', 'coil', 'cap', 'spire'][(f / 4000) % 6 | 0]; ana.shell(t); g.worn = [...g.worn, t].slice(-4); }
    if (f % Math.round(3000 / heavy) === 2000) { g.segs = Math.max(6, g.segs - 1); ana.lost(1, ['biter', 'sting', 'hook', 'leech'][(f / 3000) % 4 | 0]); }
    if (f % Math.round(600 / heavy) === 100) g.discs += 3;
    if (f % 20000 === 5000) { ana.paid(12); g.discs = Math.max(0, g.discs - 12); }
    if (f % 15 === 0) g.cast = { biter: 0.2 + 0.6 * ((f / 600) % 1), octopus: name === 'garden' ? 0.9 : 0, moonjelly: name === 'bloom' ? 0.8 : 0 };
    if (f % Math.round(2000 / heavy) === 0) ana.line(LINES[(f / 2000) % LINES.length | 0]);
    if (bench && f === 600) ana.bench('dev-grow');
    if (bench && f === 700) ana.bench('band:2');
    // the Mason's fight, near the keeper's ground (about 40 s of it, with a shed and a column), beaten
    if (name === 'keeper' && !g.guard) g.guard = { kind: 'mason', beaten: false, bribed: false };
    if (name === 'keeper' && f % 120 === 0 && g.guard && !g.guard.beaten) { ana.keeper('mason', ['windup', 'clang', 'hurt', 'crack'][(f / 120) % 4 | 0]); if ((f / 120) % 7 === 3) { ana.lost(1, 'mason'); g.segs--; } if ((f / 120) % 9 === 4) ana.shed(); if ((f / 120) % 11 === 5) ana.column(); }
    if (name === 'rift' && g.guard && !g.guard.beaten) { g.guard.beaten = true; ana.keeper('mason', 'down'); }
    // a ride: 20 s carried along +x by a current, half of it strong; then a crossing of 3 s
    let w = 0, wx = 0, wz = 0, tier = null, c = null;
    if (riding) { w = 0.8; wx = 3; tier = (f % 2) ? 'strong' : 'weak'; c = { id: 'trunk' }; g.x += 3 * dt; }
    if (k > 0.5 && k < 0.5 + 3 / (minutes * 60)) { w = 0.6; wz = 2; tier = 'weak'; c = { id: 'arm2' }; }
    const t0 = performance.now();
    ana.water(dt, w, tier, c, g.x, g.z, wx, wz);
    ana.frame(dt, true, false);
    const ms = performance.now() - t0; cost.total += ms; cost.frames++; cost.all.push(ms); if (ms > cost.worst) cost.worst = ms;
    clock.advance(dt * 1000);
    if (f % 30 === 0) await flush();
  }
  if (end === 'died') ana.died(); else if (end === 'won') ana.won('open'); else if (end === 'hide') ana.hide(true);
  await flush(20);
  return cost;
}

// ======================================================================== 1. a scripted dive into a fake store
{
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame(), status = [];
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_, build: () => 'test-build', onStatus: (t) => status.push(t) });
  ana.attach(G.ctx); await flush(10);
  check('the store found: status says recording', ana.status() === 'recording' && status.includes('recording'), status.join(' > '));
  const cost = await scriptedDive(ana, G, clock, { minutes: 15 });
  const dives = [...F.docs.keys()].filter((p) => p.startsWith('dives/')), d = F.docs.get(dives[0]);
  check('one dive document, its id sorts by time', dives.length === 1 && /^dives\/2026-11-30T17-00-00Z-[a-z]{3}$/.test(dives[0]), dives.join());
  check('dive: how it ended, band, by what', d.how === 'died' && d.band === 0 && typeof d.by === 'string', `${d.how} ${d.band} ${d.by}`);
  check('dive: build, seed, times', d.build === 'test-build' && d.seed === 4242 && d.t0 === '2026-11-30T17:00:00Z' && Math.abs(d.play - 900) < 1, `${d.t0} -> ${d.t1}, play ${d.play}`);
  const b = d.bands[0], visited = Object.keys(b.places);
  const want = ['nest', 'bloom', 'sandflat', 'market', 'meadow', 'reef', 'reefstation', 'kelpwood', 'garden', 'temple', 'mural', 'stone', 'keeper', 'rift'];
  check('band 1: every place on the route visited', want.every((p) => visited.includes(p)), `missing: ${want.filter((p) => !visited.includes(p)).join(', ') || 'none'}`);
  check('band 1: time, swarms, fish, shells, discs', Math.abs(b.t - 900) < 1 && Object.values(b.swarms).reduce((a, n) => a + n, 0) === 60 && b.fish === 720 && b.shells.length === 14 && b.discs.got > 0 && b.discs.paid === 36, JSON.stringify({ t: b.t, sw: b.swarms, sh: b.shells.length, discs: b.discs }));
  check('band 1: segments lost and to what', b.lost.biter > 0 && b.lost.sting > 0 && b.lost.hook > 0 && b.lost.leech > 0 && b.lost.mason > 0, JSON.stringify(b.lost));
  check('band 1: currents (one ride on trunk, one crossing, strong water ~10 s)', b.cur.rides === 1 && b.cur.cross === 1 && b.cur.ids.includes('trunk') && Math.abs(b.cur.strong - 10) < 0.5 && Math.abs(b.cur.water - 23) < 0.6, JSON.stringify(b.cur));
  const fgt = d.fights[0];
  check('the Mason\'s fight: beaten, with time, segments, bait and a column', d.fights.length === 1 && fgt.k === 'mason' && fgt.out === 'beaten' && fgt.dur > 20 && fgt.lost > 0 && fgt.bait > 0 && fgt.cols > 0 && fgt.hits > 0, JSON.stringify(fgt));
  check('settings in use, by time', Math.abs(d.set.input.keys - 900) < 1 && Math.abs(d.set.cam.look - 900) < 1 && d.set.water[0] === 'streaks' && d.set.rings[0] === 'today' && d.set.shed[0] === 1 && d.set.sound[0] === 'on', JSON.stringify(d.set));
  check('not a Workbench dive', d.wb === 0 && Object.keys(d.bench).length === 0);
  check('shells in order, and worn at the end', d.shells.got.length === 14 && d.shells.got[0][0] === 'ring' && d.shells.worn.length === 4, JSON.stringify(d.shells.worn));
  const seen = F.docs.get('meta/seen');
  check('meta/seen: lines, places, creatures, features, with build', seen && seen.place.bloom?.[1] === 'test-build' && seen.creature.octopus && seen.creature.moonjelly && seen.creature.biter && seen.feature.ride && seen.feature['beat:mason'] && seen.feature['fight:mason'] && seen.line[LINES[1]], `${Object.keys(seen?.line || {}).length} lines, ${Object.keys(seen?.place || {}).length} places, ${Object.keys(seen?.creature || {}).length} creatures, ${Object.keys(seen?.feature || {}).length} features`);
  check('meta/seen: what was met before recording is dated "before"', seen.line.loop?.[0] === 'before' && seen.feature['feat:swarm']?.[0] === 'before' && seen.place.sandflat?.[0] === 'before');
  check('meta/seen: the catalogue', seen.all && seen.all.place.length === PLACES.length && seen.all.line.length === LINES.length && seen.all.feature.includes('shell:pearl'), `n ${seen.all?.n}`);
  const T = F.docs.get('meta/totals');
  check('meta/totals: one dive, died, its play and swarms', T && T.dives === 1 && T.died === 1 && T.bench === 0 && T.play === 900 && T.swarms === 60 && T.reached[0] === 1 && T.keepers.mason.beaten === 1 && T.last === d.id, JSON.stringify(T));
  // writes never closer than the batch interval, but for the end
  const gaps = (p) => { const L = F.log.filter((w) => w.path === p); const bad = []; for (let i = 1; i < L.length; i++) { const gap = (L[i].t - L[i - 1].t) / 1000; if (gap < A.every - 1e-6) bad.push({ i, gap, last: i === L.length - 1 }); } return { n: L.length, bad }; };
  const gd = gaps(dives[0]), gs = gaps('meta/seen'), gt = gaps('meta/totals');
  check(`dive writes at least ${A.every} s apart, but the last (the end)`, gd.bad.every((x) => x.last) && gd.n >= 30 && gd.n <= 900 / A.every + 2, `${gd.n} writes; too close: ${JSON.stringify(gd.bad)}`);
  check('seen and totals writes likewise', gs.bad.every((x) => x.last) && gt.bad.every((x) => x.last), `seen ${gs.n}, totals ${gt.n}`);
  const bytes = JSON.stringify(d).length;
  console.log(`  a 15-minute dive: ${bytes} bytes as stored (cap ${A.cap}); every write of it ${F.log.filter((w) => w.path === dives[0]).map((w) => w.bytes).slice(-1)} bytes at the end`);
  { const L = [...cost.all].sort((a, b) => a - b), q = (f) => (L[Math.min(L.length - 1, Math.floor(L.length * f))] * 1000).toFixed(1), late = cost.all.slice(1000).reduce((a, b) => Math.max(a, b), 0);
    console.log(`  cost of frame() + water(), every frame of the 15-minute dive: mean ${(cost.total / cost.frames * 1000).toFixed(2)} us, 99th ${q(0.99)} us, 99.9th ${q(0.999)} us, worst ${(cost.worst * 1000).toFixed(1)} us (worst after the first 1000 frames ${(late * 1000).toFixed(1)} us) over ${cost.frames} frames`);
    const top = cost.all.map((ms, i) => [ms, i]).sort((a, b) => b[0] - a[0]).slice(0, 5).map(([ms, i]) => `${(ms * 1000).toFixed(0)}us@${i}`); console.log(`  the five slowest frames: ${top.join(', ')}`); }
  if (exampleOut) fs.writeFileSync(exampleOut, JSON.stringify(d, null, 1));
  // the queries of ANALYTICS.md
  const last20 = await F.db.collection('dives').orderBy('ms0', 'desc').limit(20).get(), real = await F.db.collection('dives').where('wb', '==', 0).orderBy('ms0', 'desc').limit(20).get();
  const totals = await F.db.doc('meta/totals').get(), sd = (await F.db.doc('meta/seen').get()).data(), never = Object.fromEntries(['line', 'place', 'creature', 'feature'].map((k) => [k, sd.all[k].filter((id) => !sd[k][id])]));
  check('the example queries answer', last20.size === 1 && real.size === 1 && totals.exists && Array.isArray(never.place) && never.place.includes('palace') && !never.place.includes('bloom'), `never seen: ${never.place.length} places, ${never.line.length} lines, ${never.creature.length} creatures, ${never.feature.length} features`);
  globalThis.__cost15 = cost; globalThis.__bytes15 = bytes;
  // the next dive starts: the dive in hand had ended; a quit dive (New dive) is ended as quit
  const before = F.docs.size; G.g.segs = 6; G.g.worn = []; G.g.guard = null;
  ana.dive(7); ana.band(0); for (let i = 0; i < 60 * 8; i++) { ana.frame(1 / 60, true, false); clock.advance(1000 / 60); } ana.dive(8); await flush(20);
  const quit = [...F.docs.entries()].filter(([p, x]) => p.startsWith('dives/') && x.seed === 7)[0]?.[1];
  check('a dive left for a new one ends as quit', quit && quit.how === 'quit' && F.docs.size === before + 1, quit?.how);
  // a dive made ready and not played (under ANALYTICS.minPlay) is never written
  ana.band(0); for (let i = 0; i < 60; i++) { ana.frame(1 / 60, true, false); clock.advance(1000 / 60); } ana.dive(9); await flush(20);
  check('a dive under minPlay is not written', ![...F.docs.values()].some((x) => x.seed === 8));
}

// ======================================================================== 2. the Workbench flag, the switch, page hide and coming back
{
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame(), store = memStore();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store, timers: clock.timers_, build: () => 'b' });
  ana.attach(G.ctx); await flush(10);
  await scriptedDive(ana, G, clock, { minutes: 2, bench: true, end: 'died' });
  const d = [...F.docs.entries()].find(([p]) => p.startsWith('dives/'))[1], T = F.docs.get('meta/totals');
  check('Workbench: the dive is flagged, its presses counted by id', d.wb === 1 && d.bench['dev-grow'] === 1 && d.bench['band:2'] === 1, JSON.stringify(d.bench));
  check('Workbench: totals count it apart (bench 1, dives 0)', T.bench === 1 && T.dives === 0 && T.died === 0, JSON.stringify({ dives: T.dives, bench: T.bench }));
  ana.on = false;
  check('the switch: off, kept, status off', !ana.on && store.getItem(A.key) === '0' && ana.status() === 'off');
  const n0 = F.log.length; G.g.guard = null; await scriptedDive(ana, G, clock, { minutes: 1, end: 'died' });
  check('the switch: off, nothing written', F.log.length === n0, `${F.log.length - n0} writes`);
  ana.on = true;
  // page hide mid-dive: written as closed at once (even inside the interval); coming back and dying makes it died, totals counted once
  const c2 = fakeClock(), F2 = fakeDb(c2), a2 = createAnalytics({ use: () => Promise.resolve(F2.db), now: c2.now, store: memStore(), timers: c2.timers_ }); a2.attach(fakeGame().ctx); await flush(10);
  a2.dive(1); a2.band(0); for (let i = 0; i < 60 * 30; i++) { a2.frame(1 / 60, true, false); c2.advance(1000 / 60); if (i % 30 === 0) await flush(); }
  const w0 = F2.log.filter((w) => w.path.startsWith('dives/')).length; c2.advance(2000); a2.hide(true); await flush(20);
  const dd = () => [...F2.docs.entries()].find(([p]) => p.startsWith('dives/'))[1];
  check('page hide: the dive written at once, as closed', dd().how === 'closed' && F2.log.filter((w) => w.path.startsWith('dives/')).length === w0 + 1 && F2.docs.get('meta/totals').closed === 1);
  a2.show(); for (let i = 0; i < 60 * 10; i++) { a2.frame(1 / 60, true, false); c2.advance(1000 / 60); } a2.died('biter'); await flush(20);
  const T2 = F2.docs.get('meta/totals');
  check('played on after page hide, then died: one dive in the totals, died not closed', dd().how === 'died' && T2.dives === 1 && T2.died === 1 && T2.closed === 0 && Math.abs(T2.play - 40) <= 1, JSON.stringify({ d: T2.dives, died: T2.died, closed: T2.closed, play: T2.play }));
}

// ======================================================================== 3. no store: null, never answering, every call refused, or a bad store
for (const [name, use] of [['null', () => Promise.resolve(null)], ['undefined (no window.claude)', () => undefined], ['never answers', () => new Promise(() => {})], ['use() throws', () => { throw new Error('x'); }], ['use() rejects', () => Promise.reject(new Error('x'))], ['every call refused', 'reject']]) {
  const clock = fakeClock(), F = fakeDb(clock, { reject: use === 'reject' }), G = fakeGame({ frozen: true }), store = memStore();
  const ana = createAnalytics({ use: use === 'reject' ? () => Promise.resolve(F.db) : use, now: clock.now, store, timers: clock.timers_ });
  const snap = JSON.stringify(G.g);
  // the game's state handed in frozen: any write to it would throw in strict mode, and is caught by the module, so count the module's own failures too
  Object.freeze(G.g.world); const g = G.g, frozenState = () => Object.freeze({ ...G.ctx.state() });
  ana.attach({ ...G.ctx, state: frozenState, places: () => Object.freeze(G.ctx.places().map((p) => Object.freeze(p))) });
  let threw = null;
  try { await flush(10); await scriptedDive(ana, G, clock, { minutes: 3, bench: true }); ana.hide(true); ana.flush(true); await flush(20); } catch (e) { threw = e; }
  const after = JSON.stringify({ ...g, segs: JSON.parse(snap).segs }); void after;
  check(`store ${name}: nothing throws, nothing written`, !threw && F.log.length === 0, threw ? String(threw) : `${F.log.length} writes, status '${ana.status()}', store calls refused ${ana.debug.refused}`);
  check(`store ${name}: the module never wrote into what the game handed it`, ana.debug.failed === 0, `${ana.debug.failed} caught`);
  if (name === 'null' || name.startsWith('undefined')) check(`store ${name}: it stops for good (no dive kept, status "no store here")`, ana.debug.dead && ana.debug.dive === null && ana.status() === 'no store here');
}

// ======================================================================== 4. a long dive and a stuffed one: the cap
{
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ });
  ana.attach(G.ctx); await flush(10);
  await scriptedDive(ana, G, clock, { minutes: 40, fps: 30, heavy: 3, bench: true });
  const d = [...F.docs.entries()].find(([p]) => p.startsWith('dives/'))[1], bytes = JSON.stringify(d).length;
  check('a 40-minute dive (three times as eventful) stays under the cap, not cut', bytes < A.cap && !d.trunc, `${bytes} bytes`);
  // stuffed: every band many times, 500 shells, 300 Workbench ids, 100 fights, every place
  ana.dive(5); for (let b = 0; b < 5; b++) { ana.band(b); for (let i = 0; i < 3000; i++) { ana.shell('ring'); ana.lost(1, `a-kind-of-harm-no-game-has-number-${i}`); ana.place(PLACES[i % PLACES.length]); } }
  for (let i = 0; i < 300; i++) ana.bench(`dev-button-number-${i}-with-a-long-name`); for (let i = 0; i < 100; i++) { ana.keeper(i % 2 ? 'mason' : 'shearer', 'windup'); ana.keeper(i % 2 ? 'mason' : 'shearer', 'down'); }
  for (let i = 0; i < 60 * 30; i++) { ana.frame(1 / 60, true, false); clock.advance(1000 / 60); } ana.died(); await flush(20);
  const s = [...F.docs.values()].find((x) => x.seed === 5), sb = s ? JSON.stringify(s).length : 0, raw = JSON.stringify(ana.debug.dive || {}).length;
  check('a stuffed dive (15,000 kinds of harm) is cut to fit the cap and marked', s && sb <= A.cap && s.trunc === 1 && raw > A.cap, `${raw} bytes in memory, ${sb} written (cap ${A.cap}), trunc ${s?.trunc}`);
}

// ======================================================================== 5. cost of the quarter-second look alone, against 30 places and a dozen creatures
{
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame();
  const many = Array.from({ length: 30 }, (_, i) => ({ name: PLACES[i % PLACES.length], x: (i * 37) % 204, z: (i * 53) % 204, r: 8 }));
  G.ctx.places = () => many.map((p) => ({ ...p })); G.g.cast = Object.fromEntries(['biter', 'youngbiter', 'humboldt', 'leech', 'swallower', 'angler', 'octopus', 'puffer', 'drifter', 'hook', 'mason', 'moonjelly'].map((k, i) => [k, i / 12]));
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  ana.dive(1); ana.band(0);
  const times = []; for (let i = 0; i < 20000; i++) { G.g.x = (i * 0.3) % 204; G.g.z = (i * 0.17) % 204; const t0 = performance.now(); ana.frame(A.tick, true, false); times.push(performance.now() - t0); clock.advance(250); if (i % 100 === 0) await flush(); }
  times.sort((a, b) => a - b); const mean = times.reduce((a, b) => a + b, 0) / times.length;
  console.log(`  the look (every ${A.tick} s): mean ${(mean * 1000).toFixed(1)} us, median ${(times[times.length >> 1] * 1000).toFixed(1)}, 99th ${(times[Math.floor(times.length * 0.99)] * 1000).toFixed(1)}, worst ${(times[times.length - 1] * 1000).toFixed(1)} us`);
  const c = globalThis.__cost15, perFrame = c.total / c.frames;
  check('frame cost far under 0.1 ms on average', perFrame < 0.01 && mean < 0.1, `every frame ${(perFrame * 1000).toFixed(2)} us; the look ${(mean * 1000).toFixed(1)} us, once in ${Math.round(A.tick * 60)} frames`);
}
// ======================================================================== 6. meta/seen already in the store: what it had stands
{
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame();
  F.docs.set('meta/seen', { v: 1, line: { loop: ['2026-11-01T10:00:00Z', 'old'] }, place: { bloom: ['2026-11-02T10:00:00Z', 'old'] }, creature: {}, feature: {} });
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  await scriptedDive(ana, G, clock, { minutes: 2 });
  const S = F.docs.get('meta/seen');
  check('meta/seen kept: an older first sighting is not overwritten', S.line.loop[1] === 'old' && S.place.bloom[1] === 'old' && S.line.grow?.[0] === 'before' && S.place.nest && S.all, JSON.stringify({ loop: S.line.loop, bloom: S.place.bloom, grow: S.line.grow }));
}
// ======================================================================== 7. frame time: per band, per set of look switches, in a fixed histogram
{
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame(); const look = { wl: 0, wlc: 1, wll: 1, wlf: 1, wls: 1, wlr: 1, wlp: 1, water: 'streaks', rings: 'today', seal: 'shoal', light: 0 };
  Object.assign(G.ctx, { looks: () => ({ ...look }), screen: () => ({ w: 2880, h: 1640, dpr: 2, pr: 2 }), gpu: () => 'ANGLE (Apple, Apple M2, OpenGL 4.1)' });
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  ana.dive(77); ana.band(0);
  const feed = (ms, n) => { for (let i = 0; i < n; i++) { ana.frame(ms / 1000, true, false); ana.ft(ms); clock.advance(ms); } };
  // band 1, water light off: 900 frames at 16.7 ms, 80 at 30 ms, 20 at 60, one hitch of 180 ms, and a hidden tab's 9 s gap (not a frame)
  feed(16.7, 900); feed(30, 80); feed(60, 20); feed(180, 1); ana.ft(9000);
  // the switch turned on: from the next quarter-second look the frames are kept apart
  look.wl = 1; feed(16.7, 15); const before = ana.debug.dive.bands[0].ft; feed(20, 600); feed(33.3, 100);
  ana.band(1); feed(16.7, 300); look.wl = 0; feed(16.7, 15); feed(16.7, 300);
  ana.died(); await flush(20);
  const d = [...F.docs.values()].find((x) => x.seed === 77), b0 = d?.bands[0].ft || [], b1 = d?.bands[1].ft || [];
  const off0 = b0.find((f) => f.looks.wl === 0), on0 = b0.find((f) => f.looks.wl === 1);
  // exact numbers for the off run, by sorting the very frames fed (as ftAt reads a bin: spread evenly inside it)
  check('frame time per band and per set of switches: band 1 has an off run and an on run, band 2 an on and an off; each with the canvas, pixel ratio and the looks', b0.length === 2 && b1.length === 2 && off0 && on0 && off0.px?.[0] === 2880 && off0.dpr === 2 && on0.looks.water === 'streaks' && on0.looks.wlc === 1, JSON.stringify(b0.map((f) => [f.looks.wl, f.n])) + ' ' + JSON.stringify(b1.map((f) => [f.looks.wl, f.n])));
  check('read back right: off median 16.7 ms (its bin 16 to 17), 95th 30 to 31 ms, worst 180, over 25 ms 101 of ~1001 frames; the 9 s gap is not a frame', off0 && Math.abs(off0.med - 16.5) < 0.6 && off0.p95 >= 30 && off0.p95 <= 31 && off0.max === 180 && Math.abs(off0.over - 101 / off0.n) < 0.002 && off0.n >= 1000 && off0.n <= 1016, JSON.stringify(off0));
  check('the on run: median 20 ms, 95th 33 to 34, worst 33.3', on0 && Math.abs(on0.med - 20.5) < 0.6 && on0.p95 >= 33 && on0.p95 <= 34 && on0.max === 33.3, JSON.stringify(on0));
  // the water light's two dials of the second batch (Sky and bed light `wls`, Rim light `wlr`) are in the switch list: a dial moved starts a run of its own
  ana.dive(78); ana.band(0); look.wl = 1; feed(16.7, 120); look.wlr = 0.5; feed(16.7, 15); feed(16.7, 120); look.wls = 0; feed(16.7, 15); feed(16.7, 120); ana.died(); await flush(20);
  const d78 = [...F.docs.values()].find((x) => x.seed === 78), r78 = d78?.bands[0].ft || [];
  check('the switch list has the water light\'s Sky and bed light (wls) and Rim light (wlr) dials: each moved starts a run of its own, kept with its value', r78.length === 3 && r78[0].looks.wlr === 1 && r78[0].looks.wls === 1 && r78[1].looks.wlr === 0.5 && r78[1].looks.wls === 1 && r78[2].looks.wls === 0, JSON.stringify(r78.map((f) => [f.looks.wls, f.looks.wlr, f.n])));
  // the third dial of the second batch, Lures and lamps (`wlp`): a dial moved starts a run of its own
  ana.dive(79); ana.band(2); look.wl = 1; look.wls = 1; look.wlr = 1; feed(16.7, 120); look.wlp = 0; feed(16.7, 15); feed(16.7, 120); look.wlp = 1.5; feed(16.7, 15); feed(16.7, 120); ana.died(); await flush(20);
  const d79 = [...F.docs.values()].find((x) => x.seed === 79), r79 = d79?.bands[0].ft || [];
  check('the switch list has the water light\'s Lures and lamps dial (wlp): each move starts a run of its own, kept with its value', r79.length === 3 && r79[0].looks.wlp === 1 && r79[1].looks.wlp === 0 && r79[2].looks.wlp === 1.5, JSON.stringify(r79.map((f) => [f.looks.wlp, f.n])));
  check('the graphics card as the browser names it, once on the dive', d?.gpu === 'ANGLE (Apple, Apple M2, OpenGL 4.1)', String(d?.gpu));
  // no ctx.looks / screen / gpu (an older game): frames still counted, in one run with no looks; no card
  { const c2 = fakeClock(), F2 = fakeDb(c2), G2 = fakeGame(); const a2 = createAnalytics({ use: () => Promise.resolve(F2.db), now: c2.now, store: memStore(), timers: c2.timers_ }); a2.attach(G2.ctx); await flush(10);
    a2.dive(78); a2.band(0); for (let i = 0; i < 600; i++) { a2.frame(1 / 60, true, false); a2.ft(16.7); c2.advance(16.7); } a2.died(); await flush(20);
    const e = [...F2.docs.values()].find((x) => x.seed === 78);
    check('a game that hands in no switches, canvas or card: frame time still kept (one run, looks null, gpu null)', e && e.bands[0].ft.length === 1 && e.bands[0].ft[0].looks === null && e.bands[0].ft[0].n === 600 && e.gpu === null, JSON.stringify(e?.bands[0].ft)); }
  // nothing allocated per frame, and the cost: a million frames, in a child Node with a young space big enough that nothing is collected meanwhile
  // (so whatever a frame made would still be in the heap: one small object a frame would be 16 MB or more)
  { const { execFileSync } = await import('node:child_process');
    const code = `const { createAnalytics } = await import(${JSON.stringify(pathToFileURL(path.join(ROOT, 'game/analytics.js')).href)});
      const a = createAnalytics({ use: () => new Promise(() => {}), now: () => 0, store: null, timers: { set: () => 0, clear: () => {} } });
      a.attach({ state: () => null }); a.dive(1); a.band(0); for (let i = 0; i < 1000; i++) a.ft(16); globalThis.gc(); globalThis.gc();
      const h0 = process.memoryUsage().heapUsed, t0 = performance.now(); for (let i = 0; i < 1e6; i++) a.ft(10 + (i % 50));
      const t = performance.now() - t0; console.log(JSON.stringify({ grew: process.memoryUsage().heapUsed - h0, us: t / 1e6 * 1000 }));`;
    let r = { grew: 1e9, us: 1 }; try { r = JSON.parse(execFileSync(process.execPath, ['--expose-gc', '--max-semi-space-size=64', '--input-type=module', '-e', code], { encoding: 'utf8' }).trim().split('\n').pop()); } catch (e) { console.log(String(e).slice(0, 300)); }
    check('nothing made per frame: a million frames with nothing collected grow the heap by under 2 MB (JIT and the like; one small object a frame would be 16 MB); each under 0.1 us on average', r.grew < 2097152 && r.us < 0.1, `heap +${(r.grew / 1024).toFixed(0)} KB, ${r.us.toFixed(3)} us a frame`); }
  // the query of ANALYTICS.md: frame time by band, water light on against off
  { const db = F.db;
    const dives = (await db.collection('dives').where('wb', '==', 0).orderBy('ms0', 'desc').limit(50).get()).docs.map((x) => x.data());
    const by = {}; // band -> on/off -> { frames, med (frame-weighted), p95 (worst of the runs' 95th), over (frame-weighted) }
    for (const dv of dives) for (const b of dv.bands) for (const f of b.ft || []) { if (!f.looks) continue; const k = `${b.b + 1}:${f.looks.wl ? 'on' : 'off'}`, r = (by[k] ||= { frames: 0, med: 0, p95: 0, over: 0 });
      r.frames += f.n; r.med += f.med * f.n; r.over += f.over * f.n; r.p95 = Math.max(r.p95, f.p95); }
    for (const r of Object.values(by)) { r.med = +(r.med / r.frames).toFixed(1); r.over = +(r.over / r.frames).toFixed(3); }
    check('the query "frame time by band, water light on against off" answers', by['1:off'] && by['1:on'] && by['2:on'] && by['2:off'] && by['1:on'].med > by['1:off'].med, JSON.stringify(by)); }
  check('the histogram\'s bins are fixed and few', FT_EDGES.length === 65 && FT_EDGES[40] === 40 && FT_EDGES[52] === 100 && FT_EDGES[58] === 250 && FT_EDGES.at(-1) === 1000 && ftAt(new Uint32Array(65), 0, 0.5, 0) === null, `${FT_EDGES.length} edges`);
}
// ======================================================================== 8. how a dive ends, as it lands (the upkeep of 4 Dec: 11 of 12 real dives read 'open')
// A store whose writes are slow (each set answers `lag` ms of the fake clock later, or never: a closing page never hears back). The document is
// kept as sent, so what lands is what was sent last.
function slowDb(clock, lag) {
  const F = fakeDb(clock), pend = [];
  const tick = () => { for (let i = pend.length - 1; i >= 0; i--) if (pend[i].at <= clock.t) { pend[i].ok(); pend.splice(i, 1); } };
  const inner = F.db.doc; F.db.doc = (p) => { const r = inner(p), set = r.set; r.set = (d) => { set(d); return lag === Infinity ? new Promise(() => {}) : new Promise((ok) => pend.push({ at: clock.t + lag, ok })); }; return r; };
  F.tick = tick; return F;
}
const play = async (ana, clock, secs, F) => { for (let i = 0; i < secs * 60; i++) { ana.frame(1 / 60, true, false); clock.advance(1000 / 60); if (i % 30 === 0) { F?.tick?.(); await flush(); } } };
const diveOf = (F, seed) => [...F.docs.entries()].filter(([p, x]) => p.startsWith('dives/') && x.seed === seed).map(([, x]) => x)[0];
{ // closing a tab: 'hidden' then 'pagehide' at once, while the hidden write has had no answer (the page never hears back)
  const clock = fakeClock(), F = slowDb(clock, Infinity), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  ana.dive(11); ana.band(0); await play(ana, clock, 40, F); ana.hide(false); ana.hide(true); await flush(20);
  const d = diveOf(F, 11), T = F.docs.get('meta/totals');
  check('a tab closed (hidden, then pagehide, the store never answering): the dive lands as closed, ended pagehide, and in the totals', d?.how === 'closed' && d.ended === 'pagehide' && d.bands[0].out === 'closed' && T?.closed === 1 && T.dives === 1, JSON.stringify({ how: d?.how, ended: d?.ended, out: d?.bands[0].out, totals: T && { dives: T.dives, closed: T.closed } }));
}
{ // a tab only hidden (another tab, a phone locked) and then played on: closed while hidden, open again, then its real end; counted once
  const clock = fakeClock(), F = slowDb(clock, 3000), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  ana.dive(12); ana.band(0); await play(ana, clock, 30, F); ana.hide(false); await flush(10);
  const hid = { ...diveOf(F, 12) }; ana.show(); await play(ana, clock, 30, F); const back = { ...diveOf(F, 12) };
  ana.died('biter'); await flush(10); clock.advance(4000); F.tick(); await flush(20);
  const d = diveOf(F, 12), T = F.docs.get('meta/totals');
  check('hidden: written at once as closed (ended hidden); shown again: open; then died: one dive, died, nothing closed in the totals', hid.how === 'closed' && hid.ended === 'hidden' && back.how === 'open' && d.how === 'died' && d.ended === 'death' && T.dives === 1 && T.died === 1 && T.closed === 0 && Math.abs(T.play - 60) <= 1, JSON.stringify({ hid: [hid.how, hid.ended], back: back.how, end: [d.how, d.ended], totals: { dives: T.dives, died: T.died, closed: T.closed, play: T.play } }));
}
{ // each way a dive ends, with a write of it still on its way (a slow store): died, won, a new dive begun over it, back to the front page
  const clock = fakeClock(), F = slowDb(clock, 30000), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  const ends = [];
  for (const [seed, how] of [[21, 'died'], [22, 'won'], [23, 'new'], [24, 'title']]) {
    ana.dive(seed); ana.band(0); await play(ana, clock, 27, F); // (a periodic write went at 25 s and has had no answer)
    const busy = ana.debug.writers.dive.busy > 0;
    if (how === 'died') ana.died('sting'); else if (how === 'won') ana.won('open'); else if (how === 'title') ana.end('title');
    if (how === 'new') ana.dive(99); await flush(10); const d = diveOf(F, seed); ends.push([seed, busy, d?.how, d?.ended]);
  }
  ana.dive(98); await flush(10);
  const want = { 21: ['died', 'death'], 22: ['won', 'win'], 23: ['quit', 'new'], 24: ['quit', 'title'] };
  check('died, won, a new dive, the front page: each lands at once as it ended, though a write of the dive was still on its way', ends.every(([s, busy, h, e]) => busy && want[s][0] === h && want[s][1] === e), JSON.stringify(ends));
  clock.advance(31000); F.tick(); await flush(20); const T = F.docs.get('meta/totals');
  check('the totals: four dives, one died, one won, two quit', T.dives === 4 && T.died === 1 && T.won === 1 && T.quit === 2 && T.closed === 0, JSON.stringify({ dives: T.dives, died: T.died, won: T.won, quit: T.quit, closed: T.closed }));
}
{ // the totals follow a long open dive as it is written (they stood still from 30 Nov 22:25 when no end landed), and are never closer than the batch
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  ana.dive(31); ana.band(0); await play(ana, clock, 120, F); const T1 = { ...F.docs.get('meta/totals') }; await play(ana, clock, 120, F); const T2 = { ...F.docs.get('meta/totals') };
  const L = F.log.filter((w) => w.path === 'meta/totals'), close = L.slice(1).filter((w, i) => (w.t - L[i].t) / 1000 < A.every - 1e-6);
  check('totals advance while a dive is open: play grows, one dive, no end yet; writes at least the batch interval apart', T1.dives === 1 && T1.play >= 90 && T2.play >= 210 && T2.dives === 1 && T2.died === 0 && !close.length, JSON.stringify({ at2min: T1.play, at4min: T2.play, writes: L.length }));
}
{ // a dive that ends before the store answers (New dive in a visit's first seconds) is written once it does, and counted
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame(); let answer; const late = new Promise((r) => { answer = r; });
  const ana = createAnalytics({ use: () => late, now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx);
  ana.dive(41); ana.band(0); await play(ana, clock, 8); ana.dive(42); ana.band(0); await play(ana, clock, 8); answer(F.db); await flush(30);
  const d = diveOf(F, 41), T = F.docs.get('meta/totals');
  check('a dive ended before the store answered: written as it ended (quit, new) and counted', d?.how === 'quit' && d.ended === 'new' && T?.quit === 1 && T.dives === 2, JSON.stringify({ how: d?.how, ended: d?.ended, totals: T && { dives: T.dives, quit: T.quit } }));
}
{ // lay: the first dive of a page begins before attach() (main.js starts the dive, then attaches): the layout is read at the first look
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ });
  ana.dive(51); ana.attach({ ...G.ctx, layout: () => ({ o: 'land', app: 0, safe: 1 }) }); ana.band(0); await flush(10); await play(ana, clock, 6); ana.died(); await flush(20);
  const d = diveOf(F, 51);
  const ana2 = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana2.dive(52); ana2.attach({ ...G.ctx, layout: () => null }); ana2.band(0); await flush(10); await play(ana2, clock, 6); ana2.died(); await flush(20);
  check('lay: a touch dive begun before attach() has its layout; a desktop dive has null', d?.lay?.o === 'land' && d.lay.safe === 1 && diveOf(F, 52)?.lay === null, JSON.stringify([d?.lay, diveOf(F, 52)?.lay]));
}
{ // the looks: contact shadows with the frame-time switches; the hint look, marked words, card timer and contact shadows in the dive's settings
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame(); const look = { wl: 0, ct: 0 }; const st = { contact: 'off', hint: 'book', marks: 'on', timer: 'hidden' };
  const ctx = { ...G.ctx, looks: () => ({ ...look }), state: () => ({ ...G.ctx.state(), ...st }) };
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(ctx); await flush(10);
  ana.dive(61); ana.band(0); const feed = (n) => { for (let i = 0; i < n; i++) { ana.frame(1 / 60, true, false); ana.ft(16.7); clock.advance(16.7); } };
  feed(400); look.ct = 1; st.contact = 'on'; st.hint = 'glass'; st.marks = 'off'; st.timer = 'hairline'; feed(400); ana.died(); await flush(20);
  const d = diveOf(F, 61), ft = d?.bands[0].ft || [];
  check('contact shadows kept apart in frame time (ct 0 and 1); the dive\'s settings list contact, hint, marks and timer as used', ft.length === 2 && ft[0].looks.ct === 0 && ft[1].looks.ct === 1 && d.set.contact.join() === 'off,on' && d.set.hint.join() === 'book,glass' && d.set.marks.join() === 'on,off' && d.set.timer.join() === 'hidden,hairline', JSON.stringify({ ft: ft.map((f) => [f.looks.ct, f.n]), set: d?.set && { c: d.set.contact, h: d.set.hint, m: d.set.marks, t: d.set.timer } }));
}
{ // one bribe is one fight: the keeper's 'bribed', the band's keeper read as bribed a look later, then his taking the discs
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame();
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(G.ctx); await flush(10);
  ana.dive(71); ana.band(0); await play(ana, clock, 6); G.g.guard = { kind: 'mason', beaten: false, bribed: false };
  ana.keeper('mason', 'bribed'); G.g.guard.bribed = true; await play(ana, clock, 2); ana.keeper('mason', 'taken'); await play(ana, clock, 16); ana.keeper('mason', 'aside'); await play(ana, clock, 2);
  ana.bench('dev-mason'); G.g.guard = { kind: 'mason', beaten: false, bribed: false }; /* (main.js reads the spare Mason first) */ ana.keeper('mason', 'windup'); await play(ana, clock, 1); G.g.guard.beaten = true; ana.keeper('mason', 'down'); ana.died(); await flush(20);
  const d = diveOf(F, 71);
  check('one bribe = one fight (bribed); after it, the Workbench\'s spare Mason is a fight of its own', d?.fights.length === 2 && d.fights[0].out === 'bribed' && d.fights[1].out === 'beaten', JSON.stringify(d?.fights.map((f) => [f.k, f.t, f.out])));
  G.g.guard = null;
}
{ // the nursery's outcome, a dive brought back, and a retired line in the game's memory
  const clock = fakeClock(), F = fakeDb(clock), G = fakeGame(); let tut = 0;
  const ctx = { ...G.ctx, state: () => ({ ...G.ctx.state(), tut }), known: () => ({ lines: ['loop', 'keeper-poor', 'keeper-stone'], features: [], places: [] }) };
  const ana = createAnalytics({ use: () => Promise.resolve(F.db), now: clock.now, store: memStore(), timers: clock.timers_ }); ana.attach(ctx); await flush(10);
  ana.dive(81); ana.band(0); await play(ana, clock, 5); tut = 2; await play(ana, clock, 5); ana.nursery('skipped', 2); tut = null; await play(ana, clock, 2); ana.died(); await flush(10);
  ana.dive(82); ana.band(0); tut = 0; await play(ana, clock, 6); tut = 5; await play(ana, clock, 1); ana.nursery('finished', 6); tut = null; await play(ana, clock, 1); ana.died(); await flush(10);
  ana.dive(83); ana.back('2026-11-30T20-59-35Z-xyk'); ana.band(0); ana.band(2); await play(ana, clock, 6); ana.died(); await flush(10);
  ana.dive(84); ana.band(0); await play(ana, clock, 6); ana.died(); await flush(20);
  const a = diveOf(F, 81), b = diveOf(F, 82), c = diveOf(F, 83), e = diveOf(F, 84), S = F.docs.get('meta/seen');
  check('the nursery: skipped at its 3rd lesson; finished; none in a dive with no nursery', a?.nursery?.out === 'skipped' && a.nursery.step === 2 && b?.nursery?.out === 'finished' && e?.nursery === null, JSON.stringify([a?.nursery, b?.nursery, e?.nursery]));
  check('a dive brought back: back 1 and the dive it came from; others back 0', c?.back === 1 && c.from === '2026-11-30T20-59-35Z-xyk' && e?.back === 0, JSON.stringify([c?.back, c?.from, e?.back]));
  check('a retired line in the game\'s memory (keeper-poor, keeper-stone) is not put into meta/seen', S?.line?.loop && !S.line['keeper-poor'] && !S.line['keeper-stone'], Object.keys(S?.line || {}).join(','));
}
console.log(failures ? `${failures} FAILED` : 'all pass');
process.exit(failures ? 1 : 0);
