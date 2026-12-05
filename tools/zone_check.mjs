// The band's zones (world.js ZONES; the job "worldgen", 5 Dec): each zone draws from runs of its own, pinned to where the band's legacy runs had got
// when it began, so that asking one zone anew changes that zone, and the others only where they must make way for the ground it claims.
//   node tools/zone_check.mjs [--seeds 130,4242,7] [--bands 0,1,2,3,4] [--zones ruin-2,rocks] [--json out/zones.json]
// For each seed and band: (1) the band laid with every zone at its pin is the band laid in one go (layout, hunters, every piece, to the bit);
// (2) for each zone, that zone asked anew (`zones: { name: 1 }`): every other zone's things (the layout's things by id, the hunters' homes, the pilot
// fish, the dressing by kind) against the band as it was, and how far the ripple goes: what changed, and how far the changed thing lies from the
// asked zone's things (as they were and as they are now: the ground it gave up and the ground it took); (3) names: nothing of another zone that
// stands where it stood has a new name. Node only, about ten minutes for three seeds.
// A zone's things are those its layout made (world.zones[i].thing to the next zone's); `hunters` are the homes from the band's run once built
// (world.openSpot) and the hunters' own runs, the pilot fish are `answers`, the dressing pieces are named by the zone that scatters them.
import fs from 'node:fs'; import path from 'node:path';
import { load } from './headless.mjs';

const args = process.argv.slice(2), take = (f, d) => { const i = args.indexOf(f); return i < 0 ? d : args.splice(i, 2)[1]; };
const SEEDS = take('--seeds', '130,4242,7').split(',').map(Number), BANDS = take('--bands', '0,1,2,3,4').split(',').map(Number);
const ONLY = take('--zones', null)?.split(','), JSON_OUT = take('--json', null);
const game = await load(), Foes = await game.mod('foes.js');
// the dressing pieces (world.pieces() names), by the zone that scatters them; everything else instanced is stone, laid by the zone it stands in
const DRESS = { rocks: ['rock'], kelp: ['kelp'], coral: ['finger', 'table'], glow: ['lantern', 'pen'], 'bed-dressing': ['tuft', 'pebble', 'star', 'brittle', 'urchin', 'clam', 'brain', 'seaFan', 'sponge', 'anemone', 'lily', 'glass', 'worms'] };
const NO_DRAWS = new Set(['landmark']); // (a rule: asking it anew changes nothing)
const r3 = (v) => Math.round(v * 1000) / 1000, key = (t) => JSON.stringify(t);

function read(seed, band, zones) {
  const { world: w, scene, size } = game.build(seed, band, zones ? { zones } : {}), L = w.layout, Z = w.zones;
  const zoneOf = new Map(); // a thing's id -> its zone
  Z.forEach((z, i) => { const to = i + 1 < Z.length ? Z[i + 1].thing : L.things.length; for (let k = z.thing; k < to; k++) zoneOf.set(L.things[k].id, z.name); });
  const things = new Map(L.things.map((t) => [t.id, t]));
  const f = Foes.createFoes(scene, w, { seed }, {}), homes = { biters: f.biters.map((b) => [r3(b.home.x), r3(b.home.z)]), hooks: f.hooks.map((h) => [r3(h.x), r3(h.z)]), anglers: (f.anglers || []).map((a) => [r3(a.home?.x ?? a.pos.x), r3(a.home?.z ?? a.pos.z)]), leeches: (f.leeches || []).map((l) => [r3(l.home.x), r3(l.home.z)]) };
  f.dispose?.();
  const pieces = {}; for (const p of w.pieces()) (pieces[p.name] ||= []).push([r3(p.x), r3(p.z), r3(p.y)]);
  const pilots = w.react.pilots.map((p) => [r3(p.hx), r3(p.hz)]);
  const places = { bloom: w.bloom ? [[w.bloom.x, w.bloom.z]] : [], quiet: w.quiet ? w.quiet.claimed.map(([x, z]) => [x, z]) : [] };
  const out = { places, size, zones: Z.map((z) => ({ ...z })), zoneOf, things, homes, pieces, pilots, chance: [w.rand(), w.rand()] };
  w.dispose(); return out;
}
const wrapOf = (T) => (d) => d - T * Math.round(d / T);
function nearest(T, x, z, pts) { const w = wrapOf(T); let d = Infinity; for (const [a, b] of pts) d = Math.min(d, Math.hypot(w(x - a), w(z - b))); return d; }

let fails = 0; const report = [];
const fail = (m) => { fails++; console.log(`  FAIL ${m}`); };
for (const seed of SEEDS) for (const band of BANDS) {
  const base = read(seed, band, null), pinned = read(seed, band, {});
  // (1) pinned = in one go
  const same = (a, b) => key([...a.things.values()]) === key([...b.things.values()]) && key(a.homes) === key(b.homes) && key(a.pieces) === key(b.pieces) && key(a.pilots) === key(b.pilots) && key(a.chance) === key(b.chance);
  console.log(`seed ${seed} band ${band + 1}: ${base.zones.length} zones, ${base.things.size} things; every zone at its pin ${same(base, pinned) ? 'is the band laid in one go' : 'DIFFERS'}`);
  if (!same(base, pinned)) fail(`seed ${seed} band ${band + 1}: pinned is not the band laid in one go`);
  for (const z of base.zones) {
    if (NO_DRAWS.has(z.name) || (ONLY && !ONLY.includes(z.name)) || z.name === 'late-nursery') continue;
    const now = read(seed, band, { [z.name]: 1 }), T = base.size;
    // the asked zone's things, as they were and as they are now: the ground the ripple is measured from
    const own = (r) => [...r.things.values()].filter((t) => r.zoneOf.get(t.id) === z.name).map((t) => [t.x, t.z]);
    const ground = [...own(base), ...own(now)];
    const homesNow = z.name === 'hunters' ? [] : Object.entries(base.homes).flatMap(([k, list]) => list.map((h, i) => [k, i, h, now.homes[k]?.[i]]));
    for (const p of [...(base.places[z.name] || []), ...(now.places[z.name] || [])]) ground.push(p); // (the bloom's and the quiet side's ground: they make no layout thing of their own)
    for (const nm of DRESS[z.name] || []) { const A = new Set((base.pieces[nm] || []).map(key)), B = new Set((now.pieces[nm] || []).map(key)); for (const q of [...A].filter((x) => !B.has(x)).concat([...B].filter((x) => !A.has(x)))) ground.push(JSON.parse(q)); } // (a dressing zone: the pieces of its own that moved)
    if (z.name === 'answers') for (const [i, p] of base.pilots.entries()) ground.push(p, now.pilots[i] || p);
    const row = { seed, band: band + 1, zone: z.name, own: { was: own(base).length, now: own(now).length }, others: {}, far: 0, renamed: 0 };
    // layout things of every other zone, by id
    const ids = new Set([...base.things.keys(), ...now.things.keys()]);
    for (const id of ids) { const zb = base.zoneOf.get(id) ?? now.zoneOf.get(id); if (zb === z.name) continue;
      const a = base.things.get(id), b = now.things.get(id); if (a && b && key(a) === key(b)) continue;
      const t = a || b, d = ground.length ? Math.min(...[a, b].filter(Boolean).map((q) => nearest(T, q.x, q.z, ground))) : Infinity;
      const o = (row.others[zb] ||= { changed: 0, gone: 0, added: 0, far: 0 }); if (!a) o.added++; else if (!b) o.gone++; else o.changed++; o.far = Math.max(o.far, r3(d)); row.far = Math.max(row.far, r3(d));
      // (3) names: a thing of another zone that stands exactly where one stood, under another name
      if (!a && b) for (const [id2, c] of base.things) if (id2 !== id && c.kind === b.kind && c.x === b.x && c.z === b.z && base.zoneOf.get(id2) !== z.name && !now.things.has(id2)) { row.renamed++; fail(`seed ${seed} band ${band + 1}: asking ${z.name} anew renamed ${id2} to ${id}`); } }
    // the hunters' homes
    if (z.name !== 'hunters') { let n = 0, far = 0; for (const [k, i, h, g] of homesNow) if (key(h) !== key(g)) { n++; far = Math.max(far, ground.length ? r3(nearest(T, h[0], h[1], ground)) : Infinity); }
      if (n) { row.others.hunters = { changed: n, far, kinds: [...new Set(homesNow.filter(([, , h, g]) => key(h) !== key(g)).map(([k]) => k))].join('+') }; row.far = Math.max(row.far, far); } }
    if (z.name !== 'answers' && key(base.pilots) !== key(now.pilots)) row.others.answers = { changed: base.pilots.filter((p, i) => key(p) !== key(now.pilots[i])).length };
    // the dressing, kind by kind: how many pieces differ (as sets of places) and, for those, how far from the asked zone's things
    for (const [dz, names] of Object.entries(DRESS)) { if (dz === z.name) continue; let n = 0, far = 0;
      for (const nm of names) { const A = new Set((base.pieces[nm] || []).map(key)), B = new Set((now.pieces[nm] || []).map(key));
        for (const p of [...[...A].filter((x) => !B.has(x)), ...[...B].filter((x) => !A.has(x))].map((s) => JSON.parse(s))) { n++; far = Math.max(far, ground.length ? r3(nearest(T, p[0], p[1], ground)) : Infinity); } }
      if (n) row.dress = { ...(row.dress || {}), [dz]: { pieces: n, far } }; }
    report.push(row);
    const others = Object.entries(row.others).map(([k, o]) => `${k} ${o.changed + (o.gone || 0) + (o.added || 0)}${o.kinds ? ` ${o.kinds}` : ''}${o.far !== undefined ? ` (to ${o.far} m)` : ''}`).join(', ');
    const dress = row.dress ? Object.entries(row.dress).map(([k, o]) => `${k} ${o.pieces} (to ${o.far} m)`).join(', ') : '';
    console.log(`  ${z.name.padEnd(16)} own ${row.own.was}->${row.own.now} things;  others: ${others || 'none'}${dress ? `;  dressing: ${dress}` : ''}`);
  }
}
if (JSON_OUT) { fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(report, null, 1)); }
console.log(`\n${fails} failures`); process.exit(fails ? 1 : 0);
