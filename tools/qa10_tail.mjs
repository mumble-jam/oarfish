// qa10: test_game's last two checks (the sand flat's ruined tables, the young Tail-biters), Node only, run alone when a full test_game ran out of its 1800 s in them.
import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { fpRun } from './swap_fp.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'); let failures = 0; const check = (n, ok, d = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d && !ok ? '  ' + d : ''}`); };
const DEEP = [['1,2,3,4', '--without', 'hunters']];
{
  const run = (bands, ...a) => fpRun([...a, '1,2,3,7,99,777,4242', bands]) /* (across the swap: tools/swap_fp.mjs) */;
  const deepRun = (...a) => DEEP.map(([bands, ...w]) => run(bands, ...a, ...w)).join('\n');
  let deep = ['', ''], first = ['', '']; try { deep = [deepRun('--ref', 'a6de0e5'), deepRun()]; first = [run('0', '--ref', 'a6de0e5', '--leave', 'tables,meadow'), run('0', '--leave', 'tables,meadow')]; } catch (e) { deep[0] = `could not be read: ${e.message}`; }
  check('the sand flat\'s three ruined tables moved nothing else: bands 2 to 5 of seven worlds fingerprint as at a6de0e5, and the first band too once what lies within 2.6 m of a market table is left out',
    deep[0] === deep[1] && deep[1].split('\n').length === 28 && first[0] === first[1] && first[1].split('\n').length === 7, `${deep[0] === deep[1] ? '' : `deep before:\n${deep[0]}\nnow:\n${deep[1]}`} ${first[0] === first[1] ? '' : `first before:\n${first[0]}\nnow:\n${first[1]}`}`); }
// the first band's young Tail-biters moved nothing: against the commit before them (58001aa), bands 2 to 5 fingerprint the same to the letter, hunters and all,
// and the first band the same with its hunters left out; and in it the two hooks hang where they hung (the young ones draw from a run of their own)
{ const run = (bands, ...a) => fpRun([...a, '1,2,3,777,4242', bands]) /* (across the swap: tools/swap_fp.mjs) */;
  const deepRun = (...a) => DEEP.map(([bands, ...w]) => run(bands, ...a, ...w)).join('\n');
  let deep = ['', ''], first = ['', ''], hooks = null; try { deep = [deepRun('--ref', '58001aa'), deepRun()]; first = [run('0', '--ref', '58001aa', '--without', 'hunters', '--leave', 'tables,meadow'), run('0', '--without', 'hunters', '--leave', 'tables,meadow')];
    hooks = execFileSync('node', [path.join(import.meta.dirname, 'biters_fn.mjs'), '--hooks'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().trim(); } catch (e) { deep[0] = `could not be read: ${e.message}`; }
  check('the young Tail-biters moved nothing else: bands 2 to 5 of five worlds fingerprint as at 58001aa (but for their hunters, see DEEP), the first band as there but for its hunters, and its hooks hang where they hung',
    deep[0] === deep[1] && deep[1].split('\n').length === 20 && first[0] === first[1] && first[1].split('\n').length === 5 && hooks === 'hooks same in 40 worlds', `${deep[0] === deep[1] ? '' : `deep before:\n${deep[0]}\nnow:\n${deep[1]}`} ${first[0] === first[1] ? '' : `first before:\n${first[0]}\nnow:\n${first[1]}`} ${hooks}`); }
process.exit(failures ? 1 : 0);
