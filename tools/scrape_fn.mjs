// Measures the black swallower's scrape (foes.js, LEECHES.swallower.scrape, scrapeContact) in Node, with no browser: a head is swum past and along what is
// solid in a band, pushed out of it as rig.js pushes the head (world.pushOut, 0.42 m), and the tail tip is put where the body puts it, on the head's own
// path `behind` metres back. The scrape's own rule is then run on the tip, frame by frame, as onTip() runs it.
//   node tools/scrape_fn.mjs [seed] [band] [behind]
// Prints, for a column and for a wall: a straight swim past at 1 m from its surface, a straight swim that grazes it (the head pushed along it), and a drag
// along it pressing in, at a plain swim (3.3 m/s) and at the slowest (1.5 m/s): the most metres of scrape summed at once (`most`), the seconds the tip was rubbing (`rubbed`), and when it came off (`off`, s from the start).
import { load } from './headless.mjs';

const [seed = 4242, band = 3, behind = 6] = process.argv.slice(2).map(Number);
const game = await load(), { THREE } = game, Foes = await game.mod('foes.js');
const { world: w } = game.build(seed, band), S = Foes.LEECHES.swallower.scrape, dt = 1 / 60;
const cols = w.solids.filter((c) => c.top !== undefined && c.r >= 0.4 && c.r <= 0.9 && c.top - w.height(c.x, c.z) > 2.5); // columns standing
// a wall: a fallen column (three spheres of 0.7 m in a line on the bed) or a beam over two columns (five of 0.75 m in a line at its height): world.js
const rows = []; { const left = w.solids.filter((c) => c.top === undefined && (c.r === 0.7 || c.r === 0.75));
  while (left.length) { const g = [left.pop()]; for (let k = 0; k < g.length; k++) for (let i = left.length - 1; i >= 0; i--) { const o = left[i]; if (o.r === g[k].r && Math.abs(o.y - g[k].y) < 0.3 && Math.hypot(w.wrap(o.x - g[k].x), w.wrap(o.z - g[k].z)) < 2.6) g.push(...left.splice(i, 1)); }
    if (g.length >= 3) rows.push(g); } }
const midY = (c) => (c.top !== undefined ? Math.min(c.top - 0.8, w.height(c.x, c.z) + 1.6) : Math.max(c.y + 0.3, w.height(c.x, c.z) + 0.9));

// swim a head along `steer(p) -> direction` for `secs`, pushed out as the rig pushes it; the tip is `behind` metres back along the path it laid
function swim(start, steer, speed, secs) {
  const p = start.clone(), path = [p.clone()], lens = [0]; let scrape = 0, top = 0, rubbed = 0, off = null, close = Infinity; const tip = new THREE.Vector3(), last = new THREE.Vector3(), vel = new THREE.Vector3(); let had = false;
  for (let t = 0; t < secs; t += dt) {
    const d = steer(p); p.addScaledVector(d, speed * dt); w.pushOut(p, 0.42);
    lens.push(lens[lens.length - 1] + p.distanceTo(path[path.length - 1])); path.push(p.clone());
    const want = lens[lens.length - 1] - behind; if (want < 0) continue;
    let i = lens.findIndex((l) => l >= want); const k = (want - lens[i - 1]) / Math.max(1e-6, lens[i] - lens[i - 1]); tip.lerpVectors(path[i - 1], path[i], k);
    if (had) vel.subVectors(tip, last).divideScalar(dt); last.copy(tip); if (!had) { had = true; continue; }
    const c = Foes.scrapeContact(w, tip, vel, S.near); if (c) close = Math.min(close, c.d);
    const rub = !!c && c.along > S.speed; scrape = rub ? scrape + c.along * dt : Math.max(0, scrape - S.fade * dt); if (rub) rubbed += dt;
    top = Math.max(top, scrape); if (scrape >= S.need && off === null) off = +t.toFixed(2);
  }
  return { most: +top.toFixed(2), rubbed: +rubbed.toFixed(2), off, nearest: close === Infinity ? null : +close.toFixed(2) };
}
const flat = (x, z) => new THREE.Vector3(x, 0, z).normalize();
function column(c, speed) {
  const y = midY(c), out = {}, run = 14;
  // straight past, the tail tip's path 1 m from its surface (the head's too: it runs the same line), along +x
  out.past1m = swim(new THREE.Vector3(c.x - run, y, c.z + c.r + 1), () => flat(1, 0), speed, (2 * run + behind) / speed);
  // straight past, a line that would go 0.2 m into it: the head is pushed along it and the tail follows
  out.graze = swim(new THREE.Vector3(c.x - run, y, c.z + c.r + 0.42 - 0.2), () => flat(1, 0), speed, (2 * run + behind) / speed);
  // round it, pressing in: the head kept turning into it (a fish circling a column with its body against it)
  out.round = swim(new THREE.Vector3(c.x, y, c.z + c.r + 0.5), (p) => { const dx = w.wrap(p.x - c.x), dz = w.wrap(p.z - c.z), h = Math.hypot(dx, dz); return flat(dz / h - 0.35 * dx / h, -dx / h - 0.35 * dz / h); }, speed, 2 * Math.PI * (c.r + 0.5) * 2 / speed + behind / speed);
  return out;
}
function wall(row, speed) {
  // the row's line: from its first piece to the one farthest from it; swim along it on one side, pressing in by 0.3 rad
  const far = (p, q) => Math.hypot(w.wrap(p.x - q.x), w.wrap(p.z - q.z)), a0 = row[0], a = row.reduce((m, o) => (far(o, a0) > far(m, a0) ? o : m)), b = row.reduce((m, o) => (far(o, a) > far(m, a) ? o : m)); // its two ends
  const ux = w.wrap(b.x - a.x), uz = w.wrap(b.z - a.z), L = Math.hypot(ux, uz), tx = ux / L, tz = uz / L, nx = -tz, nz = tx, y = Math.max(...row.map(midY)), R = Math.max(...row.map((o) => o.r));
  const start = (off) => new THREE.Vector3(a.x - tx * (behind + 3) + nx * (R + off), y, a.z - tz * (behind + 3) + nz * (R + off)), secs = (L + 2 * behind + 6) / speed;
  return { length: +L.toFixed(1), pieces: row.length, past1m: swim(start(1), () => flat(tx, tz), speed, secs), drag: swim(start(0.42), (p) => { const side = w.wrap(p.x - a.x) * nx + w.wrap(p.z - a.z) * nz, k = Math.max(-0.5, Math.min(0.5, (R + 0.1 - side) * 0.8)); return flat(tx + k * nx, tz + k * nz); }, speed, secs) }; // hugging it: steered to hold a line 0.1 m off its middle, so pressed against it
}
console.log(`seed ${seed} band ${band + 1}: ${cols.length} columns, ${rows.length} pieces with two or more beside them; tail tip ${behind} m behind the head; rule: within ${S.near} m, along it faster than ${S.speed} m/s, ${S.need} m summed, falling ${S.fade} m/s`);
const c = cols.sort((p, q) => q.top - p.top)[0], beams = rows.filter((g) => g[0].r === 0.75), fallen = rows.filter((g) => g[0].r === 0.7);
console.log(`${beams.length} beams, ${fallen.length} fallen columns`);
for (const speed of [3.3, 1.5]) {
  if (c) console.log(`column r ${c.r.toFixed(2)} at ${speed} m/s`, JSON.stringify(column(c, speed)));
  if (beams[0]) console.log(`a beam over two columns at ${speed} m/s`, JSON.stringify(wall(beams[0], speed)));
  if (fallen[0]) console.log(`a fallen column at ${speed} m/s`, JSON.stringify(wall(fallen[0], speed)));
}
w.dispose();
