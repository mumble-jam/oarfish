// Fingerprints across the swap of 29 Nov (qa-swap), for the checks that compare bands with an old commit (tools/digest.mjs).
// The swap changed two bands on purpose: the first band's `keeper` part now describes the Mason's ground (layMasonGround) where it described the crab's,
// and the 3rd band was laid again round the Keeper's basin (its pieces, sites, things, shells, the bed's store, the instances of the dressing laid round
// the places that moved, hunters, keeper, chance: PROGRESS.md, The swap). So, band by band, for the same seeds:
//   band 1 (0): compared with `--without keeper` added;
//   band 3 (2): "now" is read from the commit just before the swap (SWAP_BASE, 1526e02), so the old commit's band 3 is held to what it was until the
//               swap; what the swap itself did to it is not compared here;
//   every other band: exactly as asked.
// The landmarks of 30 Nov (game/landmarks.js: bands 1, 2 and 4, as 0, 1 and 3 here) each changed their band by themselves and by what they pushed aside,
// so those three bands are compared with `--leave monuments` added (digest.mjs: what stands within a metre of a landmark's ground, the shell it holds,
// the hunters whose homes it moved); bands 3 and 5 are untouched by them.
//   fpRun([...digest args, seeds, bands]) prints what `node tools/digest.mjs <args>` would, its "seed" lines joined, in the same order.
import { execFileSync } from 'node:child_process'; import path from 'node:path';
export const SWAP_BASE = '1526e02';
const ROOT = path.resolve(import.meta.dirname, '..');
// The bed (bed1 and dome jobs, 4 Dec): the shaped bed (bold, as shipped) moves every piece's height on purpose, so these comparisons with older commits are
// made on the flat bed (OARFISH_BED=flat, the old bed byte for byte; a copy from before bed.js ignores it), unless the caller set OARFISH_BED itself; and the
// 2nd band (1) leaves out the dome's solids (`--leave dome`). Both were left stale by those jobs until the full check of 5 Dec.
const run = (a) => execFileSync('node', [path.join(ROOT, 'tools', 'digest.mjs'), ...a], { cwd: ROOT, maxBuffer: 1 << 24, env: { ...process.env, OARFISH_BED: process.env.OARFISH_BED || 'flat', OARFISH_DRESS: process.env.OARFISH_DRESS || 'all' /* (the job "solid": the dressing as before the footprint rule, world.js DRESS) */ } }).toString().split('\n').filter((l) => l.startsWith('seed'));
export const LANDMARK_BANDS = ['0', '1', '3'];
function leaving(a, part) { const i = a.indexOf('--leave'); if (i < 0) return [...a, '--leave', part]; const b = [...a]; b[i + 1] = `${b[i + 1]},${part}`; return b; }
function without(a, part) { const i = a.indexOf('--without'); if (i < 0) return [...a, '--without', part]; const b = [...a]; b[i + 1] = `${b[i + 1]},${part}`; return b; }
export function fpRun(all) {
  const args = all.slice(0, -2), seeds = all[all.length - 2], bands = String(all[all.length - 1]).split(','), hasRef = args.includes('--ref'), byBand = {};
  for (const b of bands) {
    let a = args;
    if (b === '0') a = without(a, 'keeper');
    if (b === '2' && !hasRef) a = ['--ref', SWAP_BASE, ...a];
    if (LANDMARK_BANDS.includes(b)) a = leaving(a, 'monuments');
    if (b === '1') a = leaving(a, 'dome');
    byBand[b] = run([...a, seeds, b]);
  }
  const lines = []; for (const sd of String(seeds).split(',')) for (const b of bands) lines.push(...byBand[b].filter((l) => l.startsWith(`seed ${sd} band ${+b + 1} `)));
  return lines.join('\n');
}
