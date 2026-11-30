// Draws a band from straight above, to scale, as a plan: nobody can see a whole band at once in the dive.
//   node tools/shot_map.mjs <seed> <band> <out.jpg> [--ref <commit>] [--beside <commit>] [--nursery] [--scale <px per metre>]
//   node tools/shot_map.mjs 4242 0 out/shots/map.jpg                         the first band as it is in this folder (bands count from 0, as in the code)
//   node tools/shot_map.mjs 4242 0 map.jpg --beside main                     the same band as it was at a commit, beside it as it is now, at one scale
//   --nocurrents: a band with currents (game/currents.js, the 2nd band) drawn without them; with them, their way and tier, the springs, and the zones they cut
// What is on it: the edge of the square the band repeats in; the start and the nest; a ring for how far the player sees through the fog from the
// start; the home water (where swarms and hunters live, when that is less than the band); the rift with its ledges and its drop; the keeper's
// ground; the ground each place has claimed; all stonework and everything solid as its footprint; puzzles and their caches, fragments, shells,
// sealed jars, the mural, hunters' seats, a cleaning station; every swarm as a dot whose area is its count; and a faint dot for each piece of
// natural dressing, so that how thickly the band is grown can be read. The world is built in Node (tools/headless.mjs); the browser only draws.
import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
import { load } from './headless.mjs';

const args = process.argv.slice(2), take = (flag, has = true) => { const i = args.indexOf(flag); if (i < 0) return null; return has ? args.splice(i, 2)[1] : (args.splice(i, 1), true); };
const ref = take('--ref'), beside = take('--beside'), nursery = !!take('--nursery', false), noCurrents = !!take('--nocurrents', false), scale = +(take('--scale') || 10) / 2; // the picture has two pixels to each point it is drawn on
const [seed, band, file] = [+(args[0] ?? 4242), +(args[1] ?? 0), args[2] || 'out/shots/map.jpg'];

const NATURAL = /^(rock|kelp|stag|finger|table|tuft|pebble|star|brittle|urchin|clam|brain|seaFan|sponge|anemone|lily|glass|worms|lantern|pen|giantKelp|coralHead|seaRod)$/;
const LOW = /^(flag|rubble|shard|coin)$/; // stone that lies and does not stand: paving, rubble, sherds, coin
// the ground a piece covers: the corners of its model, sized, turned and put in its place, seen from above, and the outline round them
function footprint(THREE, p) {
  const q = new THREE.Quaternion(...p.turn), v = new THREE.Vector3(), pts = [];
  for (const i of [0, 3]) for (const j of [1, 4]) for (const k of [2, 5]) { v.set(p.box[i] * p.sx, p.box[j] * p.sy, p.box[k] * p.sz).applyQuaternion(q); pts.push([p.x + v.x, p.z + v.z]); }
  pts.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), half = (list) => { const h = []; for (const pt of list) { while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], pt) <= 0) h.pop(); h.push(pt); } h.pop(); return h; };
  return [...half(pts), ...half([...pts].reverse())].flat().map((n) => +n.toFixed(2));
}
// everything the plan needs from one world, as plain numbers
async function survey(from) {
  const game = await load({ ref: from }), { THREE } = game, { scene, world: w, size, spawn, solids, sites } = game.build(seed, band, { nursery: nursery && band === 0 });
  const [Shells, Foes, Guards] = await Promise.all(['shells.js', 'foes.js', 'guards.js'].map(game.mod)), r = w.rift, F = w.floor, P = w.pieces();
  const shells = Shells.createShellField(scene, w, { mesh: () => new THREE.Object3D(), glow: null }, { seed, floor: band, count: w.hall ? 2 : 3, types: Shells.SHELL_TYPES }).items;
  const foes = Foes.createFoes(scene, w, { seed }, {}), seat = (list, pos) => list.map((o) => { const p = pos(o); return [p.x, p.z]; });
  const lines = r && (() => { const at = (u, a) => [r.x + r.tx * u + r.nx * (a + r.mid(u)), r.z + r.tz * u + r.nz * (a + r.mid(u))], ring = (inset) => { const near = [], far = [];
    for (let u = -r.half; u <= r.half + 1e-6; u += 0.5) { const half = r.w(u) - inset; if (half > 0) { near.push(at(u, -half)); far.push(at(u, half)); } } return [...near, ...far.reverse()]; };
    return { edge: ring(0), ledge: ring(r.ledge), drop: ring(r.wall) }; })();
  const kgr = w.keeperGround; // (since the swap of 29 Nov: the first band's the Mason's ground, his den and refuges within 12.5 m of its middle; the 3rd band's the Keeper's basin, his leash)
  const keeper = !r ? null : kgr ? { x: kgr.x, z: kgr.z, r: band === 0 ? 12.5 : kgr.ground.leash, walks: true } : { x: r.x, z: r.z, r: 0, walks: false };
  const wild = P.filter((p) => NATURAL.test(p.name)), built = P.filter((p) => !NATURAL.test(p.name) && !/^(mural|fragment|station)$/.test(p.name));
  const out = { title: `Band ${band + 1} · ${F.name} · seed ${seed}${nursery && band === 0 ? ' · the dive that opens in the nursery' : ''}`, from: from ? `as it was at ${game.name}` : 'as it is in this folder', size, spawn: [spawn.x, spawn.z], goal: [w.goal.x, w.goal.z, w.goal.kind], fog: F.fog[1], home: Math.min(F.home || size, size),
    way: Math.hypot(w.goal.x - spawn.x, w.goal.z - spawn.z), lines, keeper, nurse: w.nursery && { hoops: w.nursery.hoops.map((h) => [h.x, h.z]), jar: [w.nursery.jar.x, w.nursery.jar.z] }, // the nursery's way: start, hoops, jar hall: w.hall && [w.hall.x, w.hall.z, w.hall.R], nest: band === 0 && !nursery ? { yaw: game.W.NEST.yaw } : null,
    sites: sites.map(([x, z, rad, what]) => [x, z, rad, what ? 1 : 0]), solids: solids.filter((c) => !c.off).map((c) => [c.x, c.z, c.r]),
    wild: wild.map((p) => [+p.x.toFixed(2), +p.z.toFixed(2)]), built: built.filter((p) => !LOW.test(p.name)).map((p) => footprint(THREE, p)), low: built.filter((p) => LOW.test(p.name)).map((p) => footprint(THREE, p)),
    swarms: w.schools.filter((s) => !s.of).map((s) => [s.hx, s.hz, s.n, s.kind || '']), puzzles: w.react.puzzles.map((p) => ({ kind: p.kind, x: p.x, z: p.z, cx: p.cache.x, cz: p.cache.z, hoops: (p.hoops || []).map((h) => [h.x, h.z]) })),
    fragments: w.react.fragments.map((f) => [f.x, f.z]), shells: shells.map((it) => [it.x, it.z]), jars: w.urns.map((u) => [u.x, u.z]), mural: w.react.mural && [w.react.mural.x, w.react.mural.z, w.react.mural.yaw], stations: w.react.stations.map((s) => [s.x, s.z]),
    leeches: foes.leeches.map((l) => [l.home.x, l.home.z, l.grade?.look === 'swallower' ? 1 : 0]), // the Leeches' homes, by grade (foes.js, LEECHES)
    landmark: w.landmark && { name: { temple: 'Domed temple', ancestor: 'Coiled ancestor', colonnade: 'Spiral colonnade' }[w.landmark.kind] || w.landmark.kind, x: w.landmark.x, z: w.landmark.z, ground: w.landmark.ground, solids: (w.landmark.made?.solids || []).map((c) => [c.x, c.z, c.r]) }, // the band's landmark (landmarks.js): its ground and what of it is solid
    // the octopus's garden (octo3: one on every band, foes.js keeps the hunters' homes clear of it): its ground, and how far each kind of hunter's home keeps from it
    garden: foes.garden && await (async () => { const { OCTOGARDEN } = await game.mod('garden.js'); const K = OCTOGARDEN.keep || {}, kinds = new Set([...foes.biters.filter((b) => !b.pack).map((b) => (b.grade?.lay ? 'young' : 'grown')), ...(foes.packs || []).map(() => 'mega'), ...foes.leeches.map((l) => (l.grade?.look === 'swallower' ? 'swallower' : 'leech')), ...foes.anglers.map(() => 'angler'), ...foes.hooks.map(() => 'hook'), ...foes.mines.map(() => 'drifter')]);
      const rings = {}; for (const k of kinds) if (K[k] !== undefined) (rings[K[k]] ||= []).push(k); return { x: foes.garden.x, z: foes.garden.z, R: foes.garden.R, rings: Object.entries(rings).map(([d, ks]) => [+d, ks]), moved: (foes.moved || []).map((m) => [...m.from, ...m.to, m.kind]) }; })(),
    young: foes.biters.filter((b) => b.grade?.lay).map((b) => [b.home.x, b.home.z, 16 + b.grade.sense]), // the first band's young Tail-biters, and how far from home they can reach (they wander 16 m; foes.js)
    hunters: [...seat(foes.hooks, (h) => h), ...seat(foes.biters.filter((b) => !b.grade?.lay), (b) => b.home), ...seat(foes.anglers, (a) => a.home), ...seat(foes.mines, (m) => m.home), ...seat(foes.leeches, (l) => l.home)],
    bloom: w.bloom && await (async () => { const { BLOOM } = await game.mod('bloom.js'), b = w.bloom, N = BLOOM.nettle, k = N.train * Math.cos(N.sag); // the bloom water (bloom.js): its bells, its nettles and their trains, the squid's home
      return { x: b.x, z: b.z, R: b.R, bells: b.bells.map((q) => [q.x, q.z]), nettles: b.nettles.map((n) => [n.x, n.z, n.x + b.cur.x * k, n.z + b.cur.z * k]), home: [b.home.x, b.home.z], squid: BLOOM.squid.n }; })(),
    quiet: w.quiet && (() => { const q = w.quiet, P2 = (o) => [o.x, o.z], g = (p) => ({ x: p.gate.x, z: p.gate.z, yaw: p.gate.yaw, span: p.gate.span });
      return { sand: { ...P2(q.sandflat), R: q.sandflat.R, meadow: [q.sandflat.meadow.x, q.sandflat.meadow.z, q.sandflat.meadow.r], tables: q.sandflat.tables.map(P2), burrows: q.sandflat.burrows.map(P2), puffer: [q.sandflat.puffer.x, q.sandflat.puffer.z, q.sandflat.puffer.r], gate: g(q.sandflat) },
        reef: { ...P2(q.reef), R: q.reef.R, station: [q.reef.station.x, q.reef.station.z, q.reef.station.r], heads: q.reef.heads.map((h) => [h.x, h.z, h.r]), rods: q.reef.rods.map(P2), grow: q.reef.grow.map((o) => [o.x, o.z, o.order]), gate: g(q.reef) },
        kelp: { axis: q.kelpwood.axis, lanes: q.kelpwood.lanes.map((l) => l.points), clearing: [q.kelpwood.clearing.x, q.kelpwood.clearing.z, q.kelpwood.clearing.r], nook: [q.kelpwood.nook.x, q.kelpwood.nook.z, q.kelpwood.nook.r], gate: g(q.kelpwood), mid: P2(q.kelpwood), R: q.kelpwood.R },
        columns: q.colonnade.map((c) => [c.x, c.z, c.state, c.toward]) }; })(),
    // the currents (currents.js), laid as the page lays them: with the garden, the shells and the hooks
    currents: noCurrents ? null : await (async () => { let CU; try { CU = await game.mod('currents.js'); } catch { return null; } if (!CU.layBand || !CU.currentsOn(band) || !r) return null;
      const GD = await game.mod('garden.js'), sh = Shells.shellSpots(w, { seed, floor: band, count: w.hall ? 2 : 3 }), plan = CU.layBand(w, seed, band, { garden: GD.layGarden(w, seed, band, sh), shells: sh, hooks: foes.hooks.map((h) => ({ x: h.x, z: h.z })) });
      return { list: plan.list.map((c) => ({ id: c.id, kind: c.kind, tier: c.tier, half: c.half, pts: c.pts, x: c.x, z: c.z, r0: c.r0, r1: c.r1 })), rides: (plan.rides || []).map((q) => ({ id: q.id, x: q.x, z: q.z, from: q.from })), wants: plan.wants, vents: plan.vents, cache: plan.cache, attempt: plan.attempt,
        zones: { N: plan.zones.N, cell: plan.zones.cell, n: plan.zones.n, lab: Array.from(plan.zones.lab) } }; })(),
    count: { pieces: P.length, wild: wild.length, solid: solids.length, fish: w.schools.reduce((a, s) => a + s.n, 0), perKm2: Math.round(wild.length / ((size * size) / 1000)) } };
  w.dispose(); return out;
}
const panels = [];
if (beside) panels.push(await survey(beside));
panels.push(await survey(ref));

// ---- the drawing, done in the page on one canvas
function draw({ panels, scale }) {
  const INK = '#0b0b0b', INK2 = '#52514e', MUTED = '#898781', HAIR = '#e1e0d9', AXIS = '#c3c2b7', SURFACE = '#fcfcfb', SEA = '#f1f6f7';
  const FOOD = '#2a78d6', TASK = '#eb6834', FIND = '#1baf7a', HARM = '#d03b3b', STONE = '#3c3b38', PAVED = '#b3b1a8', FONT = 'system-ui, -apple-system, "Segoe UI", "DejaVu Sans", sans-serif';
  const PAD = 34, HEAD = 74, FOOT = 56, GAP = 46, LEGEND = 330, tall = Math.max(...panels.map((p) => p.size)) * scale;
  const W = PAD * 2 + panels.reduce((a, p) => a + p.size * scale, 0) + GAP * (panels.length - 1) + GAP + LEGEND, H = HEAD + tall + FOOT + PAD;
  const cv = document.createElement('canvas'); cv.width = W * 2; cv.height = H * 2; cv.style.width = `${W}px`; cv.style.height = `${H}px`; document.body.appendChild(cv);
  const g = cv.getContext('2d'); g.scale(2, 2); g.fillStyle = SURFACE; g.fillRect(0, 0, W, H); g.lineJoin = 'round'; g.lineCap = 'round';
  const text = (s, x, y, { size = 12, color = INK, weight = 400, align = 'left', halo = false } = {}) => { g.font = `${weight} ${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle';
    if (halo) { g.strokeStyle = 'rgba(252,252,251,0.92)'; g.lineWidth = 3.5; g.strokeText(s, x, y); } g.fillStyle = color; g.fillText(s, x, y); };
  const dot = (x, y, r, fill, stroke, lw = 1) => { g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); if (fill) { g.fillStyle = fill; g.fill(); } if (stroke) { g.strokeStyle = stroke; g.lineWidth = lw; g.stroke(); } };
  const dashed = (on, fn) => { g.setLineDash(on); fn(); g.setLineDash([]); };
  // the marks, each drawn about a point: the plan and the legend use the same ones
  const mark = {
    swarm: (x, y, n) => dot(x, y, Math.sqrt(n) * 0.9 + 1.2, FOOD, SURFACE, 1.5),
    puzzle: (x, y) => { g.fillStyle = TASK; g.fillRect(x - 5, y - 5, 10, 10); g.strokeStyle = SURFACE; g.lineWidth = 1.5; g.strokeRect(x - 5, y - 5, 10, 10); },
    cache: (x, y) => { g.fillStyle = SURFACE; g.fillRect(x - 3.5, y - 3.5, 7, 7); g.strokeStyle = TASK; g.lineWidth = 2; g.strokeRect(x - 3.5, y - 3.5, 7, 7); },
    fragment: (x, y) => { g.beginPath(); g.moveTo(x, y - 6.5); g.lineTo(x + 6, y + 4.5); g.lineTo(x - 6, y + 4.5); g.closePath(); g.fillStyle = TASK; g.fill(); g.strokeStyle = SURFACE; g.lineWidth = 1.5; g.stroke(); },
    shell: (x, y) => { g.beginPath(); g.moveTo(x, y - 6.5); g.lineTo(x + 5.5, y); g.lineTo(x, y + 6.5); g.lineTo(x - 5.5, y); g.closePath(); g.fillStyle = FIND; g.fill(); g.strokeStyle = SURFACE; g.lineWidth = 1.5; g.stroke(); },
    jar: (x, y) => dot(x, y, 4, SURFACE, FIND, 2.2),
    leech: (x, y, two) => { dot(x, y, 5.5, two ? '#141017' : '#6a4585', two ? '#8ff0ff' : SURFACE, 2); },
    young: (x, y) => { dot(x, y, 5, '#f2b5c4', HARM, 2); g.strokeStyle = HARM; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 2.5, y - 2.5); g.lineTo(x + 2.5, y + 2.5); g.moveTo(x + 2.5, y - 2.5); g.lineTo(x - 2.5, y + 2.5); g.stroke(); },
    hunter: (x, y) => { g.strokeStyle = SURFACE; g.lineWidth = 5; for (const pass of [0, 1]) { g.beginPath(); g.moveTo(x - 4.5, y - 4.5); g.lineTo(x + 4.5, y + 4.5); g.moveTo(x + 4.5, y - 4.5); g.lineTo(x - 4.5, y + 4.5); g.stroke(); g.strokeStyle = HARM; g.lineWidth = 2.2; } },
    station: (x, y) => { dot(x, y, 5.5, SURFACE, FIND, 2); g.strokeStyle = FIND; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x + 3, y); g.moveTo(x, y - 3); g.lineTo(x, y + 3); g.stroke(); },
    mural: (x, y, yaw = 0) => { g.save(); g.translate(x, y); g.rotate(yaw); g.fillStyle = INK; g.fillRect(-7.5, -2.6, 15, 5.2); g.strokeStyle = SURFACE; g.lineWidth = 1.2; g.strokeRect(-7.5, -2.6, 15, 5.2); g.fillStyle = '#eda100'; for (const k of [-4.6, 0, 4.6]) g.fillRect(k - 1.3, -1.3, 2.6, 2.6); g.restore(); },
    bell: (x, y) => dot(x, y, 2.2, 'rgba(185,150,235,0.55)', '#9a6fd6', 0.8),
    nettle: (x, y, bx = x + 14, by = y) => { g.strokeStyle = SURFACE; g.lineWidth = 6; for (const pass of [0, 1]) { g.beginPath(); g.moveTo(x, y); g.lineTo(bx, by); g.stroke(); g.strokeStyle = HARM; g.lineWidth = 3; } dot(x, y, 4.2, '#e89a3c', SURFACE, 1.5); },
    squid: (x, y) => { for (let k = -2; k <= 2; k++) { const cx = x + k * 5, cy = y + Math.abs(k) * 2; g.beginPath(); g.moveTo(cx, cy - 4.5); g.lineTo(cx + 2.6, cy + 3); g.lineTo(cx - 2.6, cy + 3); g.closePath(); g.fillStyle = '#e8619a'; g.fill(); } },
    start: (x, y) => { dot(x, y, 6.5, SURFACE, INK, 2); g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(x - 10, y); g.lineTo(x + 10, y); g.moveTo(x, y - 10); g.lineTo(x, y + 10); g.stroke(); },
  };
  let ox = PAD;
  for (const p of panels) {
    const S = p.size, px = S * scale, oy = HEAD + (tall - px), X = (x) => ox + x * scale, Y = (z) => oy + (S - z) * scale; // z up the page, so the plan is as seen from above with x to the right
    text(p.title, ox, 22, { size: 15, weight: 600 });
    text(`${S} m across · ${p.from}${p.currents ? ` · ${p.currents.list.length} currents, ${p.currents.zones.n} zones, ${p.currents.rides.length} ride${p.currents.rides.length === 1 ? '' : 's'}, the strong water wants ${p.currents.wants} segments` : ''}`, ox, 42, { size: 12, color: INK2 });
    text(`${p.count.pieces.toLocaleString('en')} pieces · ${p.count.perKm2} of natural dressing to 1000 m² · ${p.swarms.length} swarms, ${p.count.fish} fish · ${p.goal[2] === 'rift' ? 'rift' : 'gate'} ${p.way.toFixed(0)} m from the start`, ox, 59, { size: 11.5, color: INK2 });
    g.save(); g.beginPath(); g.rect(ox, oy, px, px); g.clip(); g.fillStyle = SEA; g.fillRect(ox, oy, px, px);
    // everything is drawn on all nine copies of the square and cut to the one, so that what lies across the seam shows where it comes round
    const tiles = (fn) => { for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) { g.save(); g.translate(i * px, -j * px); fn(); g.restore(); } };
    const wrap = (v) => ((v % S) + S) % S, sx = p.spawn[0], sz = p.spawn[1];
    // how far from the start: faint rings every 50 m, and the way to the rift
    for (let d = 50; d < S; d += 50) { dot(X(sx), Y(sz), d * scale, null, AXIS, 0.8); text(`${d} m`, X(sx) + d * scale * 0.7071 + 3, Y(sz) + d * scale * 0.7071 + 8, { size: 10, color: MUTED }); }
    tiles(() => { for (const [x, z, rad, what] of p.sites) dot(X(x), Y(z), rad * scale, what ? 'rgba(235,104,52,0.07)' : 'rgba(82,81,78,0.07)', what ? 'rgba(235,104,52,0.35)' : AXIS, 0.8); });
    tiles(() => { g.fillStyle = 'rgba(82,81,78,0.42)'; for (const [x, z] of p.wild) g.fillRect(X(x) - 0.8, Y(z) - 0.8, 1.6, 1.6); });
    if (p.lines) tiles(() => { const poly = (pts, fill, stroke) => { if (pts.length < 3) return; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.closePath(); g.fillStyle = fill; g.fill(); if (stroke) { g.strokeStyle = stroke; g.lineWidth = 1; g.stroke(); } };
      poly(p.lines.edge, '#cfd6d8', INK2); poly(p.lines.ledge, '#8b979b', null); poly(p.lines.drop, '#16242b', null); });
    if (p.hall) tiles(() => dot(X(p.hall[0]), Y(p.hall[1]), p.hall[2] * scale, 'rgba(22,36,43,0.10)', INK2, 1.2));
    const outline = (f) => { g.beginPath(); for (let i = 0; i < f.length; i += 2) (i ? g.lineTo(X(f[i]), Y(f[i + 1])) : g.moveTo(X(f[i]), Y(f[i + 1]))); g.closePath(); };
    tiles(() => { g.fillStyle = PAVED; for (const f of p.low) { outline(f); g.fill(); } });
    tiles(() => { g.fillStyle = STONE; g.strokeStyle = STONE; g.lineWidth = 0.7; for (const f of p.built) { g.beginPath(); for (let i = 0; i < f.length; i += 2) (i ? g.lineTo(X(f[i]), Y(f[i + 1])) : g.moveTo(X(f[i]), Y(f[i + 1]))); g.closePath(); g.fill(); g.stroke(); } }); // (the hairline keeps a kerb stone from vanishing between pixels)
    tiles(() => { for (const [x, z, rad] of p.solids) dot(X(x), Y(z), Math.max(1.2, rad * scale), null, 'rgba(11,11,11,0.55)', 0.7); });
    if (p.currents) { const CU = p.currents, Z = CU.zones, hue = (k) => `hsla(${(k * 97 + 20) % 360}, 55%, 55%, 0.13)`; // the zones, tinted; the currents over them: weak pale blue, strong red-orange with a dark double bank; chevrons the way the water goes
      tiles(() => { for (let c = 0; c < Z.N * Z.N; c++) { const k = Z.lab[c]; if (k < 0) continue; g.fillStyle = hue(k); const i = c % Z.N, j = (c - i) / Z.N; g.fillRect(X(i * Z.cell), Y((j + 1) * Z.cell), Z.cell * scale + 0.4, Z.cell * scale + 0.4); } });
      const chev = (x, z, dx, dz, size, col) => { const nx = -dz, nz = dx; g.strokeStyle = col; g.lineWidth = 1.4; g.beginPath(); g.moveTo(X(x - dx * size + nx * size * 0.8), Y(z - dz * size + nz * size * 0.8)); g.lineTo(X(x), Y(z)); g.lineTo(X(x - dx * size - nx * size * 0.8), Y(z - dz * size - nz * size * 0.8)); g.stroke(); };
      tiles(() => { for (const c of CU.list) { const strong = c.tier === 'strong', fill = strong ? 'rgba(226,85,58,0.55)' : 'rgba(110,190,232,0.55)';
        if (c.kind === 'spring') { g.beginPath(); g.arc(X(c.x), Y(c.z), c.r1 * scale, 0, Math.PI * 2); g.arc(X(c.x), Y(c.z), c.r0 * scale, 0, Math.PI * 2, true); g.fillStyle = fill; g.fill('evenodd'); for (const rr of [c.r0, c.r1]) dot(X(c.x), Y(c.z), rr * scale, null, INK, 1.1);
          for (let a = 0; a < 8; a++) { const t = (a / 8) * Math.PI * 2, dx = Math.sin(t), dz = Math.cos(t), m = (c.r0 + c.r1) / 2; chev(c.x + dx * m, c.z + dz * m, dx, dz, 1.4, INK); } continue; }
        g.lineCap = 'butt'; g.beginPath(); c.pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.strokeStyle = fill; g.lineWidth = c.half * 2 * scale; g.stroke();
        if (strong) { g.strokeStyle = INK; g.lineWidth = c.half * 2 * scale + 2.4; g.globalCompositeOperation = 'destination-over'; g.stroke(); g.globalCompositeOperation = 'source-over'; }
        g.lineCap = 'round'; let acc = 4; for (let i = 1; i < c.pts.length; i++) { const [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az); if (!l) continue; for (; acc < l; acc += 8) chev(ax + (bx - ax) * acc / l, az + (bz - az) * acc / l, (bx - ax) / l, (bz - az) / l, strong ? 1.5 : 1.1, strong ? INK : '#245d7a'); acc -= l; } }
        for (const q of CU.rides || []) { const c = CU.list.find((k) => k.id === q.id); if (!c?.pts) continue; // a ride (currents.js routes): the current drawn over in green, a ring at its head
          g.lineCap = 'round'; g.beginPath(); c.pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.strokeStyle = 'rgba(31,154,74,0.9)'; g.lineWidth = 2.6; g.stroke(); dot(X(q.x), Y(q.z), 7, null, '#1f9a4a', 2.4); }
        for (const v of CU.vents) dot(X(v.x), Y(v.z), 3, '#245d7a', SURFACE, 1.2);
        if (CU.cache) { const cx = X(CU.cache.x), cy = Y(CU.cache.z); g.fillStyle = '#f2b632'; g.strokeStyle = INK; g.lineWidth = 1; g.beginPath(); for (let k = 0; k < 10; k++) { const rr = k % 2 ? 2.6 : 6, t = (k / 10) * Math.PI * 2; g[k ? 'lineTo' : 'moveTo'](cx + Math.sin(t) * rr, cy - Math.cos(t) * rr); } g.closePath(); g.fill(); g.stroke(); } });
    }
    // the way, the fog, the home water, the keeper
    g.strokeStyle = MUTED; g.lineWidth = 1; dashed([2, 5], () => { g.beginPath(); g.moveTo(X(sx), Y(sz)); g.lineTo(X(p.goal[0]), Y(p.goal[1])); g.stroke(); });
    if (p.home < S) { g.strokeStyle = FOOD; g.lineWidth = 1.2; dashed([1, 5], () => g.strokeRect(X(sx - p.home / 2), Y(sz + p.home / 2), p.home * scale, p.home * scale)); }
    dashed([7, 5], () => dot(X(sx), Y(sz), p.fog * scale, null, INK2, 1.3));
    if (p.keeper) tiles(() => { if (p.keeper.walks) dashed([4, 3], () => dot(X(p.keeper.x), Y(p.keeper.z), p.keeper.r * scale, 'rgba(208,59,59,0.06)', HARM, 1.3)); });
    // what is set down one at a time
    tiles(() => { for (const q of p.puzzles) { g.strokeStyle = TASK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(X(q.x), Y(q.z)); for (const [hx, hz] of q.hoops) g.lineTo(X(hx), Y(hz)); g.lineTo(X(q.cx), Y(q.cz)); g.stroke(); mark.cache(X(q.cx), Y(q.cz)); mark.puzzle(X(q.x), Y(q.z)); }
      for (const [x, z] of p.fragments) mark.fragment(X(x), Y(z)); for (const [x, z] of p.jars) mark.jar(X(x), Y(z)); for (const [x, z] of p.shells) mark.shell(X(x), Y(z)); for (const [x, z] of p.stations) mark.station(X(x), Y(z));
      if (p.landmark) { const LC = '#7a3fb0'; for (const [x, z, r] of p.landmark.ground) dot(X(x), Y(z), r * scale, 'rgba(122,63,176,0.13)', LC, 1.4); for (const [x, z, r] of p.landmark.solids) dot(X(x), Y(z), Math.max(1.2, r * scale), 'rgba(122,63,176,0.5)', null, 0); }
      if (p.garden) { const G = p.garden, GC = '#2f8f5b'; dot(X(G.x), Y(G.z), G.R * scale, 'rgba(47,143,91,0.22)', GC, 2); for (const [d] of G.rings) dashed([5, 4], () => dot(X(G.x), Y(G.z), (G.R + d) * scale, null, GC, 1.1));
        for (const [fx, fz, tx, tz] of G.moved) { g.strokeStyle = 'rgba(208,59,59,0.55)'; g.lineWidth = 1; dashed([2, 3], () => { g.beginPath(); g.moveTo(X(fx), Y(fz)); g.lineTo(X(tx), Y(tz)); g.stroke(); }); dot(X(fx), Y(fz), 3, null, HARM, 1); } }
      for (const [x, z] of p.hunters) mark.hunter(X(x), Y(z)); for (const [x, z, two] of p.leeches || []) mark.leech(X(x), Y(z), two); for (const [x, z, reach] of p.young || []) { dashed([3, 4], () => dot(X(x), Y(z), reach * scale, 'rgba(208,59,59,0.05)', HARM, 1)); mark.young(X(x), Y(z)); } if (p.mural) mark.mural(X(p.mural[0]), Y(p.mural[1]), p.mural[2]);
      if (p.bloom) { const b = p.bloom; for (const [x, z] of b.bells) mark.bell(X(x), Y(z)); for (const [x, z, bx, bz] of b.nettles) mark.nettle(X(x), Y(z), X(bx), Y(bz)); mark.squid(X(b.home[0]), Y(b.home[1])); }
      for (const [x, z, n] of p.swarms) mark.swarm(X(x), Y(z), n); });
    if (p.quiet) tiles(() => { const q = p.quiet, QC = '#6d5fc7', ring = (x, z, r, stroke, fill, lw = 1.4, dash) => { const f = () => dot(X(x), Y(z), r * scale, fill, stroke, lw); if (dash) dashed(dash, f); else f(); };
      const gate = (o) => { const nx = Math.cos(o.yaw), nz = -Math.sin(o.yaw), h = o.span / 2; g.strokeStyle = QC; g.lineWidth = 3; g.beginPath(); g.moveTo(X(o.x - nx * h), Y(o.z - nz * h)); g.lineTo(X(o.x + nx * h), Y(o.z + nz * h)); g.stroke(); dot(X(o.x - nx * h), Y(o.z - nz * h), 3, QC); dot(X(o.x + nx * h), Y(o.z + nz * h), 3, QC); };
      // the sand flat: pale ground, the meadow's rim, the tables, the burrows, the puffer's patch
      ring(q.sand[0], q.sand[1], q.sand.R, QC, 'rgba(240,226,170,0.35)', 1.4, [6, 4]); ring(...q.sand.meadow, QC, 'rgba(109,95,199,0.07)', 1.2);
      for (const [x, z] of q.sand.tables) { g.fillStyle = QC; g.fillRect(X(x) - 4, Y(z) - 4, 8, 8); } for (const [x, z] of q.sand.burrows) dot(X(x), Y(z), 4, SURFACE, QC, 2); ring(...q.sand.puffer, QC, 'rgba(109,95,199,0.15)', 1.2, [2, 2]); gate(q.sand.gate);
      // the reef head: its ground, the station's middle, heads, rods, and the spots for coral to come, numbered in the order they fill
      ring(q.reef[0], q.reef[1], q.reef.R, QC, 'rgba(240,160,130,0.10)', 1.4, [6, 4]); ring(...q.reef.station, FIND, null, 1.4, [3, 3]);
      for (const [x, z, r] of q.reef.heads) dot(X(x), Y(z), r * scale, '#d98a5f', SURFACE, 1); for (const [x, z] of q.reef.rods) dot(X(x), Y(z), 2.5, '#9a4fa0'); 
      for (const [x, z, o] of q.reef.grow) { dot(X(x), Y(z), 5.5, SURFACE, '#d98a5f', 1.3); text(String(o + 1), X(x), Y(z), { size: 7.5, color: '#9a4f2a', align: 'center' }); } gate(q.reef.gate);
      // the kelp forest: its band, its lanes, the clearing and the nook
      { const a = q.kelp.axis, L = Math.hypot(a.bx - a.ax, a.bz - a.az); g.save(); g.translate(X(a.ax), Y(a.az)); g.rotate(-Math.atan2(a.uz, a.ux)); g.fillStyle = 'rgba(60,140,90,0.13)'; g.strokeStyle = '#3c8c5a'; g.lineWidth = 1.4; g.beginPath(); g.roundRect(-a.half * scale, -a.half * scale, (L + 2 * a.half) * scale, 2 * a.half * scale, a.half * scale); g.fill(); dashed([6, 4], () => g.stroke()); g.restore();
        for (const pts of q.kelp.lanes) { g.strokeStyle = '#2f7a4c'; g.lineWidth = 2; g.beginPath(); pts.forEach(([x, z], i) => (i ? g.lineTo(X(x), Y(z)) : g.moveTo(X(x), Y(z)))); g.stroke(); }
        ring(...q.kelp.clearing, '#2f7a4c', 'rgba(252,252,251,0.7)', 1.5); ring(...q.kelp.nook, '#2f7a4c', '#eda100', 1.2); gate(q.kelp.gate); }
      // the colonnade: a column a ring; broken half filled; fallen a bar
      for (const [x, z, st] of q.columns) { if (st === 'fallen') { g.fillStyle = INK; g.fillRect(X(x) - 5, Y(z) - 1.5, 10, 3); } else dot(X(x), Y(z), 4, st === 'standing' ? INK : MUTED, SURFACE, 1.4); } });
    if (p.nurse) { g.strokeStyle = '#0a7d8c'; g.lineWidth = 3; g.beginPath(); g.moveTo(X(sx), Y(sz)); for (const [x, z] of [...p.nurse.hoops, p.nurse.jar]) g.lineTo(X(x), Y(z)); g.stroke(); for (const [x, z] of p.nurse.hoops) dot(X(x), Y(z), 4, SURFACE, '#0a7d8c', 2); }
    if (p.nest) { g.save(); g.translate(X(sx), Y(sz)); g.rotate(p.nest.yaw); g.strokeStyle = INK; g.lineWidth = 1.2; g.strokeRect(-1.65 * scale, -0.6 * scale, 5.7 * scale, 8.7 * scale); g.restore(); } // the most ground the nest takes: the line of stones to the left of the body, the shells' places to its right
    mark.start(X(sx), Y(sz));
    // the words on the plan: each tries the places round its mark and takes the first that is clear of the words already there and of the marks that matter
    const taken = [], soft = [], keepOff = (x, y, r) => taken.push([x - r, y - r, x + r, y + r]);
    for (const [x, z, rad] of p.sites) if (rad <= 14) { const k = rad * scale * 0.8; soft.push([X(wrap(x)) - k, Y(wrap(z)) - k, X(wrap(x)) + k, Y(wrap(z)) + k]); } // and of the places themselves, if there is anywhere else to go
    if (p.nest) keepOff(X(sx) + (1.2 * Math.cos(p.nest.yaw) - 3.75 * Math.sin(p.nest.yaw)) * scale, Y(sz) + (1.2 * Math.sin(p.nest.yaw) + 3.75 * Math.cos(p.nest.yaw)) * scale, 4.6 * scale); // the nest's own ground
    keepOff(X(sx), Y(sz), 11); for (const [x, z, n] of p.swarms) keepOff(X(wrap(x)), Y(wrap(z)), Math.sqrt(n) * 0.9 + 3); for (const q of p.puzzles) { keepOff(X(wrap(q.x)), Y(wrap(q.z)), 7); keepOff(X(wrap(q.cx)), Y(wrap(q.cz)), 5); }
    for (const [x, z] of [...p.fragments, ...p.shells, ...p.jars, ...p.hunters, ...p.stations]) keepOff(X(wrap(x)), Y(wrap(z)), 7); if (p.mural) keepOff(X(wrap(p.mural[0])), Y(wrap(p.mural[1])), 9);
    const label = (s, x, z, r, o = {}) => { const cx = X(wrap(x)), cy = Y(wrap(z)), size = o.size || 11.5; g.font = `${o.weight || 500} ${size}px ${FONT}`; const w = g.measureText(s).width, h = size + 3, d = r + 5;
      const tries = [[d, 0, 'left'], [-d, 0, 'right'], [0, -d - h / 2, 'center'], [0, d + h / 2, 'center'], [d * 0.8, -d * 0.8 - h / 2, 'left'], [d * 0.8, d * 0.8 + h / 2, 'left'], [-d * 0.8, -d * 0.8 - h / 2, 'right'], [-d * 0.8, d * 0.8 + h / 2, 'right'], [d + 14, 0, 'left'], [-d - 14, 0, 'right'], [0, -d - h * 1.6, 'center'], [0, d + h * 1.6, 'center']];
      for (const shy of [true, false]) for (const [dx, dy, align] of tries) { const x0 = cx + dx - (align === 'left' ? 0 : align === 'right' ? w : w / 2), box = [x0 - 2, cy + dy - h / 2, x0 + w + 2, cy + dy + h / 2], hits = (t) => box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1];
        if (box[0] < ox + 3 || box[2] > ox + px - 3 || box[1] < oy + 3 || box[3] > oy + px - 3) continue;
        if (taken.some(hits) || (shy && !o.onPlace && soft.some(hits))) continue;
        taken.push(box); text(s, cx + dx, cy + dy, { size, weight: o.weight || 500, color: o.color || INK, align, halo: true }); return true; }
      return false; };
    label('Start' + (p.nest ? ' and nest' : ''), sx, sz, 11, { weight: 600, size: 12.5 });
    if (p.goal[2] === 'rift') label('Rift', p.goal[0], p.goal[1], 16 * scale * 0.5, { weight: 600, size: 12.5, onPlace: true }); else label('Palace gate', p.goal[0], p.goal[1], 8, { weight: 600, size: 12.5, onPlace: true });
    if (p.keeper && p.keeper.walks) label('Keeper’s ground', p.keeper.x, p.keeper.z, p.keeper.r * scale, {});
    if (p.nurse) label('Nursery jar', p.nurse.jar[0], p.nurse.jar[1], 8, { weight: 600, size: 12.5, color: '#0a7d8c' });
    if (p.mural) label('Mural', p.mural[0], p.mural[1], 9, {});
    if (p.garden) { label('Octopus’s garden', p.garden.x, p.garden.z, p.garden.R * scale, { weight: 600, size: 12.5, color: '#2f8f5b' }); for (const [d, ks] of p.garden.rings) label(`${d} m: ${ks.join(', ')}`, p.garden.x, p.garden.z - p.garden.R - d, 3, { size: 10, color: '#2f8f5b' }); }
    if (p.bloom) label('Bloom water', p.bloom.x, p.bloom.z, p.bloom.R * scale, { weight: 600, size: 12.5 });
    if (p.landmark) label(p.landmark.name, p.landmark.x, p.landmark.z, Math.max(...p.landmark.ground.map((q) => Math.hypot(q[0] - p.landmark.x, q[1] - p.landmark.z) + q[2])) * scale, { weight: 700, size: 13.5, color: '#7a3fb0' });
    if (p.quiet) { label('Sand flat', p.quiet.sand[0], p.quiet.sand[1], p.quiet.sand.R * scale, { weight: 600, size: 12.5 }); label('Reef head', p.quiet.reef[0], p.quiet.reef[1], p.quiet.reef.R * scale, { weight: 600, size: 12.5 });
      label('Kelp forest', p.quiet.kelp.mid[0], p.quiet.kelp.mid[1], p.quiet.kelp.R * scale * 0.6, { weight: 600, size: 12.5 }); }
    for (const q of p.puzzles) label(q.kind[0].toUpperCase() + q.kind.slice(1), q.x, q.z, 7, {});
    for (const [x, z, n, kind] of p.swarms) label(`${n}${kind ? ` (${kind}s)` : ''}`, x, z, Math.sqrt(n) * 0.9 + 1.2, { size: 10.5, color: INK2, onPlace: true });
    label(`sight through the fog: ${p.fog} m`, sx, sz - p.fog, 3, { size: 10.5, color: INK2 });
    if (p.home < S) label(`home water: ${p.home} m`, sx - p.home / 2 + 20, sz + p.home / 2, 4, { size: 10.5, color: INK2 });
    g.restore();
    g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(ox, oy, px, px); // the edge of the square
    text(`the band repeats beyond this edge: ${S} m across`, ox + px, oy + px + 13, { size: 10.5, color: INK2, align: 'right' });
    // scale bar: 50 m in tens
    { const y = oy + px + 22; g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(ox, y); g.lineTo(ox + 50 * scale, y); for (let m = 0; m <= 50; m += 10) { g.moveTo(ox + m * scale, y - (m % 50 ? 3 : 6)); g.lineTo(ox + m * scale, y); } g.stroke();
      for (const m of [0, 10, 50]) text(`${m}${m === 50 ? ' m' : ''}`, ox + m * scale, y + 12, { size: 10.5, color: INK2, align: m === 50 ? 'left' : 'center' }); text(`${scale * 2} px to a metre`, ox + 50 * scale + 44, y + 12, { size: 10.5, color: MUTED }); }
    ox += px + GAP;
  }
  // ---- the legend, once, in the order the plan is read: the ground, what is built, what is there to be found and done, what is there to eat
  { const x = ox, row = 23; let y = HEAD + 4; const p = panels[panels.length - 1], any = (k) => panels.some((q) => (Array.isArray(q[k]) ? q[k].length : q[k]));
    const head = (s) => { y += 8; text(s, x, y, { size: 11, weight: 600, color: INK2 }); y += row; }, item = (glyph, s, note) => { glyph(x + 14, y); text(s, x + 36, y, { size: 12 }); if (note) { y += 15; text(note, x + 36, y, { size: 10.5, color: MUTED }); } y += row; };
    head('THE GROUND');
    item((cx, cy) => { g.strokeStyle = INK; g.lineWidth = 1.6; g.strokeRect(cx - 9, cy - 7, 18, 14); }, 'Edge of the square', 'the band comes round again beyond it');
    item((cx, cy) => mark.start(cx, cy), p.nest ? 'Start, with the nest beside it' : 'Start');
    item((cx, cy) => dashed([7, 5], () => dot(cx, cy, 9, null, INK2, 1.3)), 'How far the player sees', 'from the start, before fog closes');
    if (panels.some((q) => q.home < q.size)) item((cx, cy) => { g.strokeStyle = FOOD; g.lineWidth = 1.2; dashed([1, 5], () => g.strokeRect(cx - 9, cy - 7, 18, 14)); }, 'Home water', 'swarms and hunters live inside it');
    item((cx, cy) => { g.strokeStyle = AXIS; g.lineWidth = 0.8; g.beginPath(); g.arc(cx - 10, cy + 8, 18, -1.2, 0.1); g.stroke(); g.strokeStyle = MUTED; dashed([2, 5], () => { g.beginPath(); g.moveTo(cx - 10, cy + 5); g.lineTo(cx + 11, cy - 6); g.stroke(); }); }, 'Distance from the start', 'rings every 50 m; dotted, the way down');
    if (any('lines')) item((cx, cy) => { g.fillStyle = '#cfd6d8'; g.fillRect(cx - 11, cy - 8, 22, 16); g.strokeStyle = INK2; g.lineWidth = 1; g.strokeRect(cx - 11, cy - 8, 22, 16); g.fillStyle = '#8b979b'; g.fillRect(cx - 11, cy - 5, 22, 10); g.fillStyle = '#16242b'; g.fillRect(cx - 11, cy - 2.5, 22, 5); }, 'Rift: its ledges, its wall, the deep');
    if (panels.some((q) => q.keeper && q.keeper.walks)) item((cx, cy) => dashed([4, 3], () => dot(cx, cy, 9, 'rgba(208,59,59,0.06)', HARM, 1.3)), 'Keeper’s ground', 'as far as it goes from the middle of it');
    item((cx, cy) => { g.fillStyle = 'rgba(82,81,78,0.42)'; for (const [dx, dy] of [[-8, -4], [-3, 3], [1, -5], [5, 1], [8, 5], [-6, 5], [3, -1]]) g.fillRect(cx + dx - 0.8, cy + dy - 0.8, 1.6, 1.6); }, 'Natural dressing, a dot a piece', 'rock, kelp, coral, grass, pebbles, bed life');
    if (panels.some((q) => q.currents)) { head('CURRENTS (THE WATER RUNS TO THE RIFT)');
      item((cx, cy) => { g.strokeStyle = 'rgba(110,190,232,0.55)'; g.lineWidth = 9; g.beginPath(); g.moveTo(cx - 11, cy); g.lineTo(cx + 11, cy); g.stroke(); g.strokeStyle = '#245d7a'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - 2, cy - 3); g.lineTo(cx + 2, cy); g.lineTo(cx - 2, cy + 3); g.stroke(); }, 'Weak current, and its way', 'the oars beat it; with it the fish flies');
      item((cx, cy) => { g.strokeStyle = INK; g.lineWidth = 11; g.beginPath(); g.moveTo(cx - 11, cy); g.lineTo(cx + 11, cy); g.stroke(); g.strokeStyle = 'rgba(226,85,58,0.9)'; g.lineWidth = 8.6; g.stroke(); g.strokeStyle = INK; g.lineWidth = 1.4; g.beginPath(); g.moveTo(cx - 2, cy - 3); g.lineTo(cx + 2, cy); g.lineTo(cx - 2, cy + 3); g.stroke(); }, 'Strong current (dark banks)', 'only the oars and a sprint, and a body long enough');
      item((cx, cy) => { dot(cx, cy, 9, 'rgba(226,85,58,0.55)', INK, 1.1); dot(cx, cy, 3.5, SURFACE, INK, 1.1); }, 'The bonus spring, its calm eye', 'the cache is the star in it');
      item((cx, cy) => { g.strokeStyle = 'rgba(31,154,74,0.9)'; g.lineWidth = 2.6; g.beginPath(); g.moveTo(cx - 11, cy); g.lineTo(cx + 11, cy); g.stroke(); dot(cx - 11, cy, 5, null, '#1f9a4a', 2); }, 'A ride', 'a current from beside a place the dive needs (ring: its head) that carries a fish to the rift');
      item((cx, cy) => dot(cx, cy, 3, '#245d7a', SURFACE, 1.2), 'Where water rises', 'a spring sending its arms down to the rift');
      item((cx, cy) => { for (const [k, dx] of [[0, -6], [1, 0], [2, 6]]) { g.fillStyle = `hsla(${(k * 97 + 20) % 360}, 55%, 55%, 0.35)`; g.fillRect(cx + dx - 3, cy - 7, 6, 14); } }, 'Zones', 'water the currents (and the rift) cut apart');
    }
    head('WHAT IS BUILT');
    item((cx, cy) => dot(cx, cy, 9, 'rgba(82,81,78,0.07)', AXIS, 0.8), 'Ground a place has claimed', 'nothing else is put there');
    item((cx, cy) => { g.fillStyle = PAVED; g.fillRect(cx - 4, cy - 4, 8, 8); g.fillStyle = STONE; for (let k = 0; k < 8; k++) g.fillRect(cx + Math.sin(k * 0.785) * 8 - 1.6, cy + Math.cos(k * 0.785) * 8 - 1.6, 3.2, 3.2); }, 'Stonework, at its true size', 'dark what stands; pale what lies (paving, rubble)');
    item((cx, cy) => dot(cx, cy, 5, null, 'rgba(11,11,11,0.55)', 0.9), 'Solid: a body is turned by it');
    if (any('mural')) item((cx, cy) => mark.mural(cx, cy), 'Mural');
    head('TO DO AND TO FIND');
    if (any('puzzles')) item((cx, cy) => { g.strokeStyle = TASK; g.lineWidth = 1.5; g.beginPath(); g.moveTo(cx - 7, cy); g.lineTo(cx + 9, cy); g.stroke(); mark.puzzle(cx - 7, cy); mark.cache(cx + 9, cy); }, 'Puzzle, and the cache it opens');
    if (any('fragments')) item((cx, cy) => mark.fragment(cx, cy), 'Fragment to haul to the rift');
    if (any('shells')) item((cx, cy) => mark.shell(cx, cy), 'Shell');
    if (any('jars')) item((cx, cy) => mark.jar(cx, cy), 'Sealed jar');
    if (any('stations')) item((cx, cy) => mark.station(cx, cy), 'Cleaning station');
    if (panels.some((q) => q.landmark)) item((cx, cy) => { dot(cx, cy, 9, 'rgba(122,63,176,0.13)', '#7a3fb0', 1.4); dot(cx, cy, 2.5, 'rgba(122,63,176,0.5)', null, 0); }, 'Landmark (landmarks.js)', 'its ground; dots: what of it is solid');
    if (any('hunters')) item((cx, cy) => mark.hunter(cx, cy), 'Hunter’s seat', 'hook, biter, angler, drifter, leech');
    if (panels.some((q) => q.garden)) item((cx, cy) => { dot(cx, cy, 6, 'rgba(47,143,91,0.22)', '#2f8f5b', 2); dashed([5, 4], () => dot(cx, cy, 10, null, '#2f8f5b', 1.1)); }, 'Octopus’s garden', 'dashed: how far each kind of hunter’s home keeps from it; red dotted: a home moved for it');
    if (panels.some((q) => q.leeches?.some((l) => !l[2]))) item((cx, cy) => mark.leech(cx, cy, 0), 'Leech’s home', 'it roams 12 m about it');
    if (panels.some((q) => q.leeches?.some((l) => l[2]))) item((cx, cy) => mark.leech(cx, cy, 1), 'Black swallower’s home', 'the Leech’s second grade');
    if (panels.some((q) => q.young?.length)) item((cx, cy) => { dashed([3, 4], () => dot(cx, cy, 10, 'rgba(208,59,59,0.05)', HARM, 1)); mark.young(cx, cy); }, 'Young Tail-biter’s home', 'dashed: as far as it reaches from there');
    if (any('bloom')) { item((cx, cy) => { for (const [dx, dy] of [[-7, -3], [-2, 4], [3, -4], [7, 2], [0, 0], [-5, 5]]) mark.bell(cx + dx, cy + dy); }, 'Bloom water: a dot a moon jelly', 'no harm; fry under the bells'); item((cx, cy) => mark.nettle(cx - 8, cy, cx + 10, cy), 'Sea nettle, and its train', 'the train stings; the current runs along it'); item((cx, cy) => mark.squid(cx, cy), 'Where the squid shoal rests'); }
    if (any('quiet')) { head('THE QUIET SIDE (empty for now: the next phase fills it)');
      item((cx, cy) => { dashed([6, 4], () => dot(cx, cy, 9, 'rgba(240,226,170,0.35)', '#6d5fc7', 1.4)); }, 'Sand flat, reef head: their ground', 'dashed; the bar at the edge is the gate arch');
      item((cx, cy) => { dot(cx - 6, cy, 6, 'rgba(109,95,199,0.07)', '#6d5fc7', 1.2); g.fillStyle = '#6d5fc7'; g.fillRect(cx + 4, cy - 4, 8, 8); }, 'Cistern rim (garden eels); market tables (hermits)', 'open circles: burrows; dotted: the puffer’s patch');
      item((cx, cy) => { dot(cx - 7, cy, 5, '#d98a5f', SURFACE, 1); dot(cx + 1, cy, 2.5, '#9a4fa0'); dot(cx + 9, cy, 5.5, SURFACE, '#d98a5f', 1.3); }, 'Coral head; sea rod; spot for coral to come', 'numbered in the order they fill; green dashes: the station');
      item((cx, cy) => { g.fillStyle = 'rgba(60,140,90,0.13)'; g.fillRect(cx - 11, cy - 6, 22, 12); g.strokeStyle = '#2f7a4c'; g.lineWidth = 2; g.beginPath(); g.moveTo(cx - 11, cy); g.lineTo(cx + 11, cy - 2); g.stroke(); dot(cx + 6, cy + 3, 2.5, '#eda100', '#2f7a4c', 1); }, 'Kelp forest, its lanes, the nook (gold)', 'white ring: the clearing');
      item((cx, cy) => { dot(cx - 8, cy, 4, INK, SURFACE, 1.4); dot(cx, cy, 4, MUTED, SURFACE, 1.4); g.fillStyle = INK; g.fillRect(cx + 5, cy - 1.5, 10, 3); }, 'Colonnade: standing, broken, fallen'); }
    head('TO EAT');
    { const sizes = [8, 18, 36, 70]; let cx = x + 10; for (const n of sizes) { const r = Math.sqrt(n) * 0.9 + 1.2; mark.swarm(cx + r, y + 2, n); text(String(n), cx + r, y + 2 + r + 9, { size: 10.5, color: INK2, align: 'center' }); cx += r * 2 + 16; }
      text('Swarm: its area is its count', cx + 2, y - 4, { size: 12 }); text('the number beside each is its fish', cx + 2, y + 11, { size: 10.5, color: MUTED }); }
  }
  return { W, H };
}

const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--no-sandbox'] });
const page = await (await browser.newContext({ viewport: { width: 800, height: 600 }, deviceScaleFactor: 2 })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.setContent('<!doctype html><html><body style="margin:0;background:#fcfcfb"></body></html>');
const { W, H } = await page.evaluate(draw, { panels, scale });
const out = path.resolve(file); fs.mkdirSync(path.dirname(out), { recursive: true });
await page.setViewportSize({ width: Math.ceil(W), height: Math.ceil(H) });
await page.locator('canvas').screenshot({ path: out, type: 'jpeg', quality: 92 });
await browser.close();
for (const p of panels) console.log(`${p.title}, ${p.size} m, ${p.from}: ${p.count.pieces} pieces (${p.count.wild} natural, ${p.count.perKm2} to 1000 m²), ${p.count.solid} solid, swarms at ${p.swarms.map(([x, z]) => Math.hypot(x - p.spawn[0], z - p.spawn[1]).toFixed(0)).join(' ')} m from the start`);
console.log(`wrote ${out} (${Math.ceil(W) * 2} × ${Math.ceil(H) * 2})`);
