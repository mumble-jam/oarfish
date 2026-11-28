// The Tail-biters' three grades, alone: node tools/mega_check.mjs [node] [page]   (the page part under the lock, as every browser run)
import { megaNodeChecks, megaPageChecks } from './mega_checks.mjs';
const want = (k) => process.argv.length <= 2 || process.argv.includes(k);
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
if (want('node')) await megaNodeChecks(check);
if (want('page')) { const { openGame } = await import('./mega_page.mjs'); const { ev, close } = await openGame(); await megaPageChecks(ev, check); await close(); }
console.log(failures ? `\n${failures} check(s) failed` : '\nall mega checks passed');
process.exit(failures ? 1 : 0);
