// The frozen world's layout, as the band's builder meets it (the job "freeze", 5 Dec; world/README.md says what the file holds).
//
// A band is still laid by world.js's builders, from the seed the frozen file gives for it, so that every run of chance they draw is drawn in the same
// order; but every thing that matters to the layout is opened and closed round its making (`begin` / `end`), and what it added to the band's lists
// in between (its pieces, solids, claimed ground, disc spots, chimes, seats...) is its own. On a frozen band each thing is then put where the file says:
//   - a thing whose place in the file is where it was laid (to the file's rounding) is left exactly as laid: an unedited file is the generated band to the bit;
//   - a thing the file has moved or turned has everything it added moved and turned with it (round its own middle), and set on the bed at its new spot
//     (raised or lowered by the drawn bed's difference there);
//   - a thing the file no longer lists is taken out (everything it added), where its kind may be taken out;
//   - a thing the file adds (`added: true`) is made at the end of the layout by the kind's builder, from a run of numbers of its own.
// The ids are the things' places in the build: `b1.hero-ring-2.column-7` is the 7th column of the band's 2nd hero ring. They stay the same as long as
// the builder is not changed; tools/frozen_check.mjs says when it has been (the file's things against a fresh build of the same seed).
// Without a frozen band (`band` null) it only records: the freeze tool reads `world.layout.things`.
// (load1, 5 Dec) Two kinds of band record. The game's own is an edits-only record (`editsRecord`, from world/edits.js): it lists only what was edited
// by hand (`overrides: true`), so a thing it does not name is left as laid, a thing it marks `removed` is taken out with everything in it, and an
// entry whose id the build never makes is an orphan (`missing()`: the game warns in the console, tools/frozen_check.mjs fails). A full record (the
// bake, world/frozen.js, written by tools/bake_world.mjs) lists every thing, and a thing it leaves out is taken out, as before: the tools build from it
// to prove the bake is the game's world.

export const PREC = { at: 100, turn: 1000 }; // the file's rounding: positions to the centimetre, turns to the thousandth of a radian
const NEAR = { at: 0.0051, turn: 0.00051 }; // a place within this of where it was laid is where it was laid (half the rounding, and a hair)
const CARRIED = { at: 0.012, turn: 0.0011 }; // (load1) the same for a thing inside one that was moved: its place in a bake was carried with it and then rounded, which a turn can make a hair more than half the rounding on one axis
// what a hand edit may do to a kind (world_edit.mjs reads the same table): move/turn it, take it out, add one. Kinds not listed are written down for
// reference (plans, the overlaps report, later jobs) and the game does not read their place from the file yet
export const EDIT = {
  column: 'mra', fallen: 'mra', lintel: 'mr', post: 'mr', table: 'mr', stall: 'mr', house: 'mr', pen: 'mr', 'hero-ring': 'mr', ruin: 'mr', plinth: 'mr',
  'lamp-temple': 'mr', 'measuring-posts': 'mr', 'paying-floor': 'mr', arcade: 'mr', 'hoop-stack': 'mr', 'coin-heap': 'mr', 'great-jar': 'm',
  boulder: 'mra', rock: 'mra', swarm: 'm', puzzle: 'm', fragment: 'm', station: 'm', mural: 'm', gate: 'm', 'kelp-field': 'm', 'glow-rows': 'm',
};
export const can = (kind, what) => (EDIT[kind] || '').includes(what); // m move (and turn), r remove, a add
// (hooks, 5 Dec) HOOKS: places that are not laid as a layout thing, each from a rule of its own once the band (or part of it) is laid, that a hand edit
// can still move. Each has one id a band, `b<band>.<kind>`, and its edit is `{ id, kind, x, z }`: where its middle now stands. The rule that lays it
// asks `layout.hand(kind)` and, given a spot, lays the place there with everything that belongs to it (worked out from that spot as the rule always
// does: which way it faces, its parts, the bed levelled under it); with no edit it asks nothing new, so an unedited band is laid as it always was.
//   nest            a band's nest (its checkpoint; bands 2 to 5: the 1st band's is its start): world.js bandNest.at, its dishes, stones and levelled bed
//   garden          the octopus's garden: garden.js layGarden, its dishes, walls, cave, plants and labels
//   landmark        the band's landmark (the temple, the coiled ancestor and his dome, the colonnade): landmarks.js, its solids, its ceiling, the stonework
//                   under it left out, the shell it holds
//   keeper-ground   the 1st band's Mason's ground (his den, his stone, his jars) and the 3rd band's Keeper's basin: world.js keeperW; the fight's bounds go with it
export const HOOKS = { nest: 'the band\'s nest (bands 2 to 5)', garden: 'the octopus\'s garden', landmark: 'the band\'s landmark (bands 1, 2, 4)', 'keeper-ground': 'the keeper\'s ground (the Mason\'s on band 1, the Keeper\'s basin on band 3)' };
export const isHook = (kind) => Object.prototype.hasOwnProperty.call(HOOKS, kind);
const round = (v, k) => Math.round(v * k) / k;
const wrapTo = (d, T) => d - T * Math.round(d / T);

export function createLayout({ floor, size, band = null, drawnY = null }) {
  const B = `b${floor + 1}`, order = [], things = [], stack = [], counts = new Map(), lists = [], seen = new Set();
  const file = new Map(); if (band) for (const t of band.things || []) file.set(t.id, t);
  const only = !!band?.overrides; // (load1) an edits-only record: what it does not name stays as laid
  const gone = (id) => !!file.get(id)?.removed, underGone = () => only && stack.some((a) => gone(a.id));
  const exact = new Map(); const moved = []; // { id, before: [x, z, r], after: [x, z, r] } for every thing put somewhere else: the dressing gives way at its new spot
  // register(list, how): how an entry of that list is moved: 'item' {x,y,z,q} pieces, 'solid' {x,z,y?,top?}, 'site' [x,z,r], 'spot' [x,z,y?], 'disc' {x,z,y?,top?},
  // 'chime' {x,z,y,q,bars}, 'grown' {x,y,z,q,cx?,cz?}, 'obj' {x,y?,z} (and cx, cz)
  const register = (list, how) => { lists.push({ list, how }); };
  const name = (kind) => { const parent = stack.length ? stack[stack.length - 1].id : B, k = `${parent}|${kind}`, n = (counts.get(k) || 0) + 1; counts.set(k, n); return `${parent}.${kind}-${n}`; };
  // begin(kind, { x, z, yaw }, { id, fields }): a thing is being made at x, z (its middle), turned yaw
  function begin(kind, at, { id = null, fields = null, fixed = false, wait = false } = {}) { // (wait: its middle is not known yet: `repose` will say)
    const fid = id ? `${stack.length ? stack[stack.length - 1].id : B}.${id}` : name(kind);
    const f = { id: fid, kind, x: at.x, z: at.z, yaw: at.yaw ?? 0, fields: fields || {}, lens: lists.map((l) => l.list.length), objs: [], fixed: fixed || (stack.length > 0 && stack[stack.length - 1].fixed), xf: null };
    stack.push(f); if (!wait) pose(f); order.push(fid); return f;
  }
  // where the file wants frame f, brought back through every thing it is part of; `repose` when a thing's middle is only known once it is part made
  function repose(x, z, yaw) { const f = stack[stack.length - 1]; f.x = x; f.z = z; if (yaw !== undefined) f.yaw = yaw; f.xf = null; stack.pop(); pose(f); stack.push(f); }
  function pose(f) {
    const want = band && !f.fixed ? file.get(f.id) : null, kind = f.kind;
    if (want && !want.removed && can(kind, 'm')) {
      let [x, z] = [want.x ?? f.x, want.z ?? f.z], yaw = want.yaw ?? round(f.yaw, PREC.turn);
      for (const a of stack) if (a.xf) { [x, z] = unxf(a.xf, x, z); yaw -= a.xf.dyaw; }
      const dx = wrapTo(x - f.x, size), dz = wrapTo(z - f.z, size), dyaw = yaw - round(f.yaw, PREC.turn);
      const near = stack.some((a) => a !== f && a.xf) ? CARRIED : NEAR;
      if (Math.abs(dx) >= near.at || Math.abs(dz) >= near.at || Math.abs(dyaw) >= near.turn) f.xf = { px: f.x, pz: f.z, nx: f.x + dx, nz: f.z + dz, dyaw };
    }
  }
  const unxf = (t, x, z) => { const ox = wrapTo(x - t.nx, size), oz = wrapTo(z - t.nz, size), c = Math.cos(t.dyaw), s = Math.sin(t.dyaw); return [t.px + ox * c - oz * s, t.pz + ox * s + oz * c]; };
  const at = (f) => (f.xf ? [f.xf.nx, f.xf.nz] : [f.x, f.z]); // where a thing being made will stand
  function obj(o, how = 'obj') { if (stack.length) stack[stack.length - 1].objs.push([o, how]); return o; } // a thing's own object that is not in a list (a puzzle, the mural...)
  function end(more) {
    const f = stack.pop(); if (more) Object.assign(f.fields, more);
    const rec = { id: f.id, kind: f.kind, x: round(f.x, PREC.at), z: round(f.z, PREC.at) };
    if (f.yaw) rec.yaw = round(f.yaw, PREC.turn);
    for (const [k, v] of Object.entries(f.fields)) rec[k] = v;
    // the thing's solids: [x, z, r] each, for the overlaps report and the plans (written, never read back by the game)
    const sol = lists.find((l) => l.how === 'solid'), si = lists.indexOf(sol);
    if (sol) { const own = sol.list.slice(f.lens[si]).filter((c) => !c.thing); for (const c of own) c.thing = f.id; }
    if (f.fixed && !(stack.length && stack[stack.length - 1].fixed)) rec.fixed = true; // (a group the game does not move by hand yet: the rift's stones, the quiet side, the nursery)
    things.push(rec); seen.add(f.id); exact.set(f.id, [f.x, f.z, f.yaw]); // (exact: where it was laid, unrounded, for the bake: tools/bake_world.mjs)
    if (!band || f.fixed) return rec;
    if (only ? gone(f.id) || underGone() : !file.has(f.id)) { if (can(f.kind, 'r')) drop(f); return rec; } // not in the file (a full record) or marked removed (an edits-only one, or what it is part of): taken out (a kind that may not be is left as laid)
    if (!file.has(f.id)) return rec; // (an edits-only record that does not name it: as laid)
    if (!f.xf) return rec;
    shift(f, f.xf);
    moved.push({ id: f.id, kind: f.kind, before: [f.xf.px, f.xf.pz], after: [f.xf.nx, f.xf.nz], solids: sol ? sol.list.slice(f.lens[si]).map((c) => [c.x, c.z, c.r]) : [] });
    return rec;
  }
  // move everything thing f added: round (px, pz) by dyaw, then (px, pz) to (nx, nz), and up or down by the drawn bed's difference between the two
  function shift(f, { px, pz, nx, nz, dyaw }) {
    const dy = drawnY ? drawnY(((nx % size) + size) % size, ((nz % size) + size) % size) - drawnY(px, pz) : 0;
    const c = Math.cos(dyaw), s = Math.sin(dyaw), qa = dyaw ? yawQ(dyaw) : null;
    const xz = (x, z) => { const ox = wrapTo(x - px, size), oz = wrapTo(z - pz, size); return [nx + ox * c + oz * s, nz - ox * s + oz * c]; }; // (the game's turn: a yaw a turns +z toward +x)
    const mv = (o) => { const [x, z] = xz(o.x, o.z); o.x = x; o.z = z; if (typeof o.y === 'number') o.y += dy; if (typeof o.top === 'number') o.top += dy; if (qa && o.q) o.q.premultiply(qa);
      if (typeof o.cx === 'number') { const [a, b] = xz(o.cx, o.cz); o.cx = a; o.cz = b; }
      if (typeof o.hx === 'number') { const [a, b] = xz(o.hx, o.hz); o.hx = a; o.hz = b; if (typeof o.hy === 'number') o.hy += dy; } };
    lists.forEach(({ list, how }, i) => { for (let k = f.lens[i]; k < list.length; k++) { const o = list[k]; if (!o) continue;
      if (how === 'site' || how === 'spot') { const [x, z] = xz(o[0], o[1]); o[0] = x; o[1] = z; if (how === 'spot' && typeof o[2] === 'number') o[2] += dy; continue; }
      if (how === 'chime') { mv(o); for (const b of o.bars) mv(b); continue; }
      mv(o); } });
    for (const [o, how] of f.objs) { if (how === 'skip') continue; mv(o); for (const k of ['cache', 'ring']) if (o[k] && typeof o[k].x === 'number' && !lists.some((l) => l.list.includes(o[k]))) mv(o[k]); for (const h of o.hoops || []) mv(h);
      if (o.fish) for (const fi of o.fish) { const [x, z] = xz(fi.p.x, fi.p.z); fi.p.x = x; fi.p.z = z; fi.p.y += dy; } }
  }
  function drop(f) { lists.forEach(({ list }, i) => { list.length = Math.min(list.length, f.lens[i]); }); for (const [o] of f.objs) o.gone = true; f.keep = false; }
  // the things the file adds: made by `make(kind, rec)` (the builder world.js hands over), each with its own run of numbers
  function additions(make) { if (!band) return; for (const t of band.things || []) if (t.added && !t.removed && can(t.kind, 'a')) { const f = begin(t.kind, t, { fields: { added: true } }); f.id = t.id; f.xf = null; make(t.kind, t); end(); } }
  // what the file lists that this build never made (the builder changed under the file, or a typo in a hand edit): frozen_check prints them
  const missing = () => { if (!band) return []; const opt = (band.things || []).filter((t) => t.optional).map((t) => `${t.id}.`), skip = (id) => opt.some((o) => id.startsWith(o) || `${id}.` === o);
    return (band.things || []).filter((t) => !t.added && !isHook(t.kind) && !seen.has(t.id) && !skip(t.id)).map((t) => t.id); }; // (a hook's edit is not a thing the build makes: world.js checks it is one this band has)
  // (hooks) where a hand edit puts a hook's place (HOOKS above), in the band's own metres, or null: as laid by its rule
  const hand = (kind) => { const t = band && isHook(kind) ? file.get(`${B}.${kind}`) : null; return t && !t.removed && t.kind === kind && typeof t.x === 'number' ? { x: t.x, z: t.z } : null; };
  return { order, begin, repose, end, obj, register, additions, things, exact, moved, missing, hand, at, frozen: !!band, band, depth: () => stack.length }; // (band: the file's record, for what other modules read from it by hand: foes.js's Leeches)
}

let Q = null; // (set by world.js: the quaternion maker, so this file needs no three.js of its own)
export const useQuat = (make) => { Q = make; };
const yawQ = (a) => Q(a);

// the band's record as the game reads it: the file's metres are the band's frame (`frame`: how far it has been slid by hand, tools/world_edit.mjs
// shift-band); the builder's are the square as generated. Every x, z of the things and the arrival is taken back by the frame (and wrapped)
const inner = new WeakMap();
export function bandRecord(rec) {
  if (!rec) return null; if (inner.has(rec)) return inner.get(rec);
  const T = rec.size, [fx, fz] = rec.frame || [0, 0], w = (v) => Math.round((((v % T) + T) % T) * 1e6) / 1e6; // (to the micrometre: a slid band comes back to the very numbers it had)
  const out = !fx && !fz ? rec : { ...rec, things: rec.things.map((t) => (typeof t.x === 'number' ? { ...t, x: w(t.x - fx), z: w(t.z - fz) } : t)), arrival: rec.arrival && [w(rec.arrival[0] - fx), w(rec.arrival[1] - fz)] };
  inner.set(rec, out); return out;
}

// (load1, 5 Dec) the game's record of a band from world/edits.js: the seed the band is laid from and the hand edits on top of it, nothing else.
//   { band, seed, size, ancestor, frame?, arrival?, edits: [log lines], things: [edits by id], leeches: [[i, x, z]], keep: [...] }
// `things` holds a moved or turned thing as `{ id, kind, x, z, yaw }` (where it stands now, in the band's frame), a removed one as
// `{ id, kind, removed: true }`, an added one as the bake writes it (`added: true`). `leeches` sets a Leech's home by hand (the i-th of the band's
// Leeches, from 1; foes.js reads it as `modules.leeches`, marked 'hand'). `keep` is not an edit: what the seed alone does not give the game at play
// and the bake knows (the 1st band's five great jars as the band lays them without the nursery, which a first dive keeps: world.js urnAt); a hand
// edit of the same id wins. `size` and `ancestor` are written by the bake from the seed (frozen_check proves them), and so are `pins` for a band
// whose layout was edited: where each zone's runs of chance begin in the band as generated (world.js ZONES), so the band is laid zone by zone and an
// edit moves what the ground forces, not every zone after it. (hooks) `recipe` is the band's lever settings (world.js RECIPE), passed to the builder; a
// hook's edit (HOOKS above) is in `things` and read by its rule through `layout.hand`.
const fromEdits = new WeakMap();
export function editsRecord(e) {
  if (!e) return null; const sig = JSON.stringify(e), had = fromEdits.get(e); if (had && had.sig === sig) return had.out; // (the game's file never changes; a tool's may, between builds)
  const hand = new Set((e.things || []).map((t) => t.id)), leeches = [];
  for (const [i, x, z] of e.leeches || []) leeches[i - 1] = [x, z, null, 'hand'];
  const rec = { band: e.band, name: e.name, seed: e.seed, size: e.size, frame: e.frame || [0, 0], arrival: e.arrival || null, ancestor: e.ancestor ?? null,
    edited: !!(e.edits || []).length, edits: e.edits || [], overrides: true, ...(e.pins ? { pins: e.pins } : {}), ...(e.recipe ? { recipe: e.recipe } : {}), modules: { leeches }, things: [...(e.keep || []).filter((t) => !hand.has(t.id)), ...(e.things || [])] };
  const out = bandRecord(rec); fromEdits.set(e, { sig, out }); return out;
}
