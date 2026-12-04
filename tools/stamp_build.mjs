// Writes game/build.js: the commit the game is built on, for the feedback note's "build" and the play record's `build`, so the live page names
// itself without a hand-patched <meta name="oarfish-build"> (which the preview has and the live index.html does not). Run it before a push:
//   node tools/stamp_build.mjs            then   git add game/build.js && git commit -m "Build stamp"
// A file cannot hold the id of the commit it is in (writing it changes the id), so it holds the commit it was stamped on, with a "+" (that
// commit and the stamp's own commit after it), and the date (UTC). No build step: the game imports game/build.js as it is.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process';
const ROOT = path.resolve(import.meta.dirname, '..');
const id = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short=7', 'HEAD']).toString().trim();
const date = new Date().toISOString().slice(0, 10);
const file = path.join(ROOT, 'game', 'build.js'), src = fs.readFileSync(file, 'utf8');
const out = src.replace(/export const BUILD = \{[^}]*\};/, `export const BUILD = { id: '${id}+', date: '${date}' };`);
if (out === src && !src.includes(`'${id}+'`)) { console.error('game/build.js: the BUILD line was not found'); process.exit(1); }
fs.writeFileSync(file, out); console.log(`game/build.js: ${id}+ (${date})`);
