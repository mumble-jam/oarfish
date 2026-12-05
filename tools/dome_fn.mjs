// The job "dome" (4 Dec), proved in Node: the coiled ancestor's dome and his shell's spot change the 2nd band by nothing else, and the other bands not at all.
//   node tools/dome_fn.mjs [--ref b6a2d0d] [--seeds 1,7,4242,11,31,2,3,5]      (on the flat bed: OARFISH_BED=flat is set here, so the bed's own shape is
//   not in the comparison; the bold and gentle beds are bed_check's)
// Bands 1, 3, 4, 5: digest.mjs's fingerprint the same as --ref, to the letter. Band 2: every solid the same and in the same order once those that came
// with the dome (`dome: true`: his coil over 15.5 m and his head) are left out; every other part of the fingerprint the same but `solids` and `things`
// (which counts the solids), and the world's own counts the same but its colliders; the landmark the same but `dome` and `top`; and the ceiling: the
// band's 15.5 everywhere outside the dome's reach (flat + ease from his tower), on a 2 m grid.
import { execFileSync } from 'node:child_process'; import path from 'node:path';
import { load } from './headless.mjs';
process.env.OARFISH_BED = 'flat'; process.env.OARFISH_DRESS = 'all'; // (the job "solid": the dressing as before the footprint rule, world.js DRESS)
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const REF = opt('--ref', 'b6a2d0d'), SEEDS = opt('--seeds', '1,7,4242,11,31,2,3,5');
let fails = 0; const check = (n, ok, d = '') => { if (!ok) fails++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? '  ' + d : ''}`); };
const dg = (extra) => execFileSync('node', [path.join(import.meta.dirname, 'digest.mjs'), ...extra], { env: { ...process.env }, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1 << 26 }).toString().split('\n').filter((l) => l.trim());
const a = dg([SEEDS, '0,2,3,4']), b = dg(['--ref', REF, SEEDS, '0,2,3,4']);
check(`bands 1, 3, 4, 5 fingerprint as at ${REF} (digest.mjs, seeds ${SEEDS}, the flat bed: ${a.length} lines)`, a.length > 0 && a.join('\n') === b.join('\n'));
const pa = dg(['--parts', SEEDS, '1']), pb = dg(['--parts', '--ref', REF, SEEDS, '1']), strip = (l) => l.replace(/solids [0-9a-f]+/, '').replace(/things [0-9a-f]+/, '').replace(/^seed .*$/, '');
check(`band 2: every part of the fingerprint as at ${REF} but its solids and the count of them ('things')`, pa.length === pb.length && pa.every((l, i) => strip(l) === strip(pb[i])));
const here = await load(), ref = await load({ ref: REF }); let same = 0, n = 0, ceil = 0, extra = [], worst = '';
const q = (fn) => { const w = console.warn; console.warn = () => {}; try { return fn(); } finally { console.warn = w; } };
const plain = (o) => JSON.stringify(o, (k, v) => (typeof v === 'number' ? +v.toFixed(6) : v));
for (const seed of SEEDS.split(',').map(Number)) { n++; const A = q(() => here.build(seed, 1)).world, B = q(() => ref.build(seed, 1)).world;
  const sa = A.solids.filter((c) => !c.dome), dome = A.solids.length - sa.length; extra.push(dome);
  const L1 = A.landmark, L0 = B.landmark, info = (L) => L && plain({ kind: L.kind, x: L.x, y: L.y, z: L.z, yaw: L.yaw, ground: L.ground, gap: L.gap, head: L.head });
  const ok = plain(sa) === plain(B.solids) && plain({ ...A.stats, colliders: 0 }) === plain({ ...B.stats, colliders: 0 }) && A.stats.colliders - dome === B.stats.colliders && info(L1) === info(L0);
  if (ok) same++; else worst ||= `seed ${seed}`;
  const D = L1.dome; for (let x = 0; x < A.size; x += 2) for (let z = 0; z < A.size; z += 2) { const d = Math.hypot(A.wrap(x - D.x), A.wrap(z - D.z)), c = A.ceilingAt(x, z); if (d >= D.flat + D.ease ? c !== 15.5 : c < 15.5 || c > D.peak) ceil++; }
  A.dispose(); B.dispose(); }
check(`band 2: every solid as at ${REF} once the dome's are left out (${extra.join(', ')} of them: his coil over 15.5 m and his head), the world's counts the same but those, the landmark the same but its dome and top (${same} of ${n} worlds)`, same === n, worst);
check('band 2: the fish\'s ceiling is the band\'s 15.5 m everywhere outside the dome\'s reach and between 15.5 m and its peak inside it (a 2 m grid)', ceil === 0, `${ceil} off`);
console.log(fails ? `${fails} FAILED` : 'all passed'); process.exit(fails ? 1 : 0);
