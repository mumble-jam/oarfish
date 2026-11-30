// The catalogue the play analytics writes into `meta/seen.all` (game/analytics.js): every teaching line's id, found in game/*.js, and a check
// that the creature list still matches npc.js. Node only, no browser.
//   node tools/analytics_catalogue.mjs          prints what it finds and what differs from game/analytics.js
//   node tools/analytics_catalogue.mjs --write  rewrites the LINES list in game/analytics.js (between LINES:BEGIN and LINES:END)
// A line is `say('<id>', …)` (main.js's say, and every module's hooks.say); ids built from a template are spelt out below.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..'), GAME = path.join(ROOT, 'game');
const TEMPLATED = { 'swarm-${sc.tier}': ['swarm-m', 'swarm-l', 'swarm-h'], '${id}-paid': ['mason-paid'], '${id}-poor': ['mason-poor'], '${id}-stone': ['mason-stone'] };
const ids = new Set();
for (const f of fs.readdirSync(GAME).filter((f) => f.endsWith('.js') && f !== 'analytics.js')) {
  const src = fs.readFileSync(path.join(GAME, f), 'utf8');
  for (const m of src.matchAll(/\bsay\(\s*'([A-Za-z0-9_:.-]+)'\s*,/g)) ids.add(m[1]);
  for (const m of src.matchAll(/\bsay\(\s*`([^`]*)`\s*,/g)) for (const id of TEMPLATED[m[1]] || []) ids.add(id);
}
const lines = [...ids].sort();
const A = await import(pathToFileURL(path.join(GAME, 'analytics.js')).href), N = await import(pathToFileURL(path.join(GAME, 'npc.js')).href);
const groups = ['Swarms', 'Company', 'Rivals', 'Hunters', 'Keepers of the rifts', 'The Sum'];
const creatures = N.NPCS.filter((s) => groups.includes(s.group)).map((s) => s.id).filter((id) => id !== 'sandcircle');
const miss = creatures.filter((c) => !A.CREATURES.includes(c)), extra = A.CREATURES.filter((c) => !creatures.includes(c));
console.log(`lines: ${lines.length} found; ${A.LINES.length} in analytics.js${lines.join() === A.LINES.join() ? ' (the same)' : ' (DIFFERENT)'}`);
console.log(`creatures: ${creatures.length} in npc.js's groups; not in analytics.js: ${miss.join(', ') || 'none'}; in analytics.js only: ${extra.join(', ') || 'none'}`);
if (process.argv.includes('--write')) {
  const file = path.join(GAME, 'analytics.js'), src = fs.readFileSync(file, 'utf8');
  const body = `export const LINES = [\n${lines.map((l) => `'${l}'`).join(', ').replace(/(.{1,150})(, |$)/g, '  $1,\n').replace(/,\n$/, '\n').replace(/,,/g, ',')}];`;
  const out = src.replace(/(\/\/ LINES:BEGIN\n)[\s\S]*?(\n\/\/ LINES:END)/, `$1${body}$2`);
  fs.writeFileSync(file, out); console.log('written');
}
if (miss.length || extra.length) process.exitCode = 1;
