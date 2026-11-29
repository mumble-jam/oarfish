// The Humboldt squid's second pass and the dash's cymbal, alone: node tools/squid2_check.mjs [node] [page]   (the page part under the lock, as every browser run)
import { squid2NodeChecks, squid2PageChecks } from './squid2_checks.mjs';
const want = (k) => process.argv.length <= 2 || process.argv.includes(k);
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
if (want('node')) await squid2NodeChecks(check);
if (want('page')) { const { openGame } = await import('./mega_page.mjs'); const { ev, close } = await openGame(); await squid2PageChecks(ev, check); await close(); }
console.log(failures ? `\n${failures} check(s) failed` : '\nall squid2 checks passed');
process.exit(failures ? 1 : 0);
