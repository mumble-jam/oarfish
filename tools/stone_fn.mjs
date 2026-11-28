// Where the Keeper's stone stands (bribe.js, layStone), measured in Node with no browser (tools/headless.mjs), across worlds:
//   node tools/stone_fn.mjs [worlds]      one line a world with --each; always a summary line
// For each world: on the bank or inland (the old place, the fallback), metres along the rift, metres from the middle of his ground and how far
// nothing of it (and no head that can pay at it) is from that middle, the rift's half-width beside it, its rim's distance from the rift's line, and its
// distance from the mural, the fragments and the place the Workbench's offering is made (10 m along the rift).
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function stoneLayout({ worlds = 60, each = false } = {}) {
  const game = await load(), Bribe = await game.mod('bribe.js'), { INTERACT } = await game.mod('interact.js'), { KEEPER_FIGHT: F } = await game.mod('guards.js');
  const B = Bribe.BRIBE, R = B.top * B.scale, rows = [], bad = [];
  for (let seed = 1; seed <= worlds; seed++) for (const nursery of [false, true]) {
    const { world: w, wrap } = game.build(seed, 0, { nursery }), P = Bribe.layStone(w), r = w.rift, kg = w.keeperGround;
    const d = (a, b) => Math.hypot(wrap(a.x - b.x), wrap(a.z - b.z)), m = w.react.mural;
    const off = { x: r.x + r.tx * 10 + r.nx * (r.mid(10) - r.w(10) - 6), z: r.z + r.tz * 10 + r.nz * (r.mid(10) - r.w(10) - 6) };
    let rim = -Infinity; for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; rim = Math.max(rim, r.in(P.x + Math.sin(t) * R, P.z + Math.cos(t) * R)); }
    const row = { seed: `${seed}${nursery ? 'n' : ''}`, bank: !P.inland, u: +(P.u ?? NaN).toFixed(1), from: +d(P, kg).toFixed(1), head: +(d(P, kg) - R - INTERACT.reach).toFixed(1), wide: P.inland ? 0 : +r.w(P.u).toFixed(1),
      rim: +(-rim).toFixed(2), mural: m ? +d(P, m).toFixed(1) : null, frag: +Math.min(...(w.react.fragments || []).map((f) => d(P, f))).toFixed(1), offering: +d(P, off).toFixed(1), start: +d(P, w.spawn).toFixed(1) };
    rows.push(row); if (each) console.log(JSON.stringify(row));
    if (row.head <= F.leash + 7) bad.push(`${row.seed}: a paying head ${row.head} m from his ground's middle`);
    if (row.rim < 1) bad.push(`${row.seed}: rim ${row.rim} m from the rift`);
    w.dispose();
  }
  const pick = (k, f) => +f(...rows.filter((x) => Number.isFinite(x[k])).map((x) => x[k])).toFixed(1);
  return { worlds: rows.length, bank: rows.filter((x) => x.bank).length, inland: rows.filter((x) => !x.bank).map((x) => x.seed),
    from: [pick('from', Math.min), pick('from', Math.max)], head: pick('head', Math.min), along: [pick('u', (...a) => Math.min(...a.map(Math.abs))), pick('u', (...a) => Math.max(...a.map(Math.abs)))],
    wide: pick('wide', (...a) => Math.min(...a.filter((x) => x > 0))), rim: [pick('rim', Math.min), pick('rim', Math.max)], mural: pick('mural', Math.min), frag: pick('frag', Math.min), offering: pick('offering', Math.min), start: pick('start', Math.min), bad };
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const n = Number(process.argv.find((a) => /^\d+$/.test(a)) || 60); console.log(JSON.stringify(await stoneLayout({ worlds: n, each: process.argv.includes('--each') })));
}
