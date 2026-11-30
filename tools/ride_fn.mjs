// The coiled ancestor and the 2nd band's ride (game/ride.js), in Node, no browser.
//   node tools/ride_fn.mjs [worlds] [--seeds a,b] [--json file] [--each] [--prove]
// For every world it builds the 2nd band as the page does (createWorld settles where the ancestor stands) and lays its currents as the page does
// (tools/currents_fn.mjs layWorld: the plan the world was judged with is handed over, not laid again), and reports: where he stands (which of his
// ranked spots, metres from the start; -1 left out), the zones (the eye left out), the rides, the spots tried and what each came to, and the time
// the band took to build with its judging (in the page that is the band's first frame: the laying moved there from curBuild). --prove proves
// the laying again on the 1 m grid (rules (a) to (f)), as test_game's 40-world check does.
import fs from 'node:fs';
import { load } from './headless.mjs';
import * as F from './currents_fn.mjs';

const args = process.argv.slice(2), flag = (f, d) => { const i = args.indexOf(f); if (i < 0) return d; const v = args[i + 1]; args.splice(i, 2); return v; }, has = (f) => { const i = args.indexOf(f); if (i < 0) return false; args.splice(i, 1); return true; };
const json = flag('--json', null), seedsArg = flag('--seeds', null), each = has('--each'), proveIt = has('--prove'), worlds = +(args[0] || 200);
const seeds = seedsArg ? seedsArg.split(',').map(Number) : Array.from({ length: worlds }, (_, i) => i + 1);
const g = await load(), mods = await Promise.all(['currents.js', 'garden.js', 'shells.js', 'foes.js'].map(g.mod));
const rows = [];
for (const seed of seeds) {
  const b0 = g.build; let ms = 0; g.build = (s, band, o) => { const t = performance.now(), r = b0(s, band, o); ms = performance.now() - t; return r; };
  const L = proveIt ? await F.layWorld(g, mods, seed, 1) : null; g.build = b0;
  const w = L ? L.w : (() => { const t = performance.now(), r = g.build(seed, 1); ms = performance.now() - t; return r.world; })();
  const lm = w.landmark, R = w.ride || {}, plan = L ? L.plan : null;
  const row = { seed, pick: R.pick ?? 0, from: lm ? +Math.hypot(w.wrap(lm.x - w.spawn.x), w.wrap(lm.z - w.spawn.z)).toFixed(1) : null, out: !lm,
    zones: plan ? plan.zones.real ?? plan.zones.n : R.tried?.at(-1)?.zones, rides: plan ? (plan.rides || []).length : R.tried?.at(-1)?.rides, fail: L ? L.res.fail : null,
    tried: (R.tried || []).map((t) => ({ pick: t.pick, ok: t.ok, rides: t.rides, zones: t.zones, why: t.why, ms: t.ms, quick: t.quick })), ms: Math.round(ms) };
  if (!L && R.tried?.length) { const ok = R.tried.find((t) => t.ok); row.zones = ok ? ok.zones : null; row.rides = ok ? ok.rides : 0; }
  rows.push(row);
  if (each || row.pick !== 0) console.log(JSON.stringify(row));
  L?.foes.dispose(); w.dispose();
}
const moved = rows.filter((r) => r.pick > 0), out = rows.filter((r) => r.out), withRide = rows.filter((r) => r.rides > 0), stands = rows.filter((r) => !r.out);
const hist = (l) => Object.entries(l.reduce((o, v) => ((o[v] = (o[v] || 0) + 1), o), {})).map(([k, n]) => `${k}: ${n}`).join(', ');
const ms = rows.map((r) => r.ms).sort((a, b) => a - b);
console.log(`worlds ${rows.length}: a ride in ${withRide.length} (where he stands: ${stands.filter((r) => r.rides > 0).length} of ${stands.length}); moved ${moved.length} (${moved.map((r) => `${r.seed}: spot ${r.pick + 1}, ${r.from} m`).join('; ') || 'none'}); left out ${out.length}${out.length ? ` (${out.map((r) => r.seed).join(', ')})` : ''}`);
console.log(`from the start: ${Math.min(...stands.map((r) => r.from))} to ${Math.max(...stands.map((r) => r.from))} m; zones ${hist(rows.map((r) => r.zones))}`);
console.log(`building the band with its judging (ms): least ${ms[0]}, median ${ms[ms.length >> 1]}, most ${ms.at(-1)}; the moved worlds ${moved.map((r) => r.ms).join(', ') || '-'}`);
if (proveIt) { const bad = rows.filter((r) => r.fail?.length); console.log(`1 m proof: ${bad.length ? bad.map((r) => `world ${r.seed}: ${r.fail.join('; ')}`).join(' | ') : `every rule (a) to (f) in all ${rows.length}`}`); }
if (json) fs.writeFileSync(json, JSON.stringify(rows));
