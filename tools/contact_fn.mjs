// Contact shadows (game/contact.js), measured in Node: no browser.
//   node tools/contact_fn.mjs cost [worlds=40]      the extra time to lay each band with them on (the bake's own time, and the whole laying on
//                                                    against off), median and worst, per band; and that nothing laid moved (placement on = off)
//   node tools/contact_fn.mjs hash [--ref d02f831] [seeds=1,7,4242]   off is today's: a hash of every colour (vertex colours, instance colours) of
//                                                    every mesh of bands 1 to 5, the bed made at the start and at the landmark, here with the switch off
//                                                    and at the commit; and on, to show it does change something
//   node tools/contact_fn.mjs read [seeds=1,7,4242]  readability: what lies at the feet of the stone (discs' spots, shells' spots) against the bed
//                                                    under it, colour difference (CIELAB dE) off and on, and how dark the skirt is there
//   node tools/contact_fn.mjs live [seed=4242]       the switch turned on in a band laid off, and off again: the same colours as laid on, and as laid off
import crypto from 'node:crypto';
import { load } from './headless.mjs';

const args = process.argv.slice(2), mode = args[0] || 'cost', take = (flag) => { const i = args.indexOf(flag); return i < 0 ? null : args.splice(i, 2)[1]; };
const ref = take('--ref');
const here = await load(), C = await here.mod('contact.js'), THREE = here.THREE;
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : NaN; };
const BANDS = [0, 1, 2, 3, 4];

// every colour of every mesh in the scene, after the bed is made round `at` (and round the landmark, if any): one hash
function colours(game, seed, band, drawn = false) { // drawn: only what the bed draws (its buffer past that holds what an earlier spot made)
  const b = game.build(seed, band), w = b.world, V = b.THREE.Vector3, h = crypto.createHash('sha256'), cam = new b.THREE.PerspectiveCamera();
  const spots = [b.spawn]; if (w.landmark) spots.push(new V(w.landmark.x, 0, w.landmark.z));
  for (const s of spots) { const head = new V(s.x, w.height(s.x, s.z) + 2, s.z); cam.position.set(head.x, head.y + 6, head.z + 8); w.update(0, head, head, cam);
    b.scene.traverse((o) => hashMesh(h, o, drawn)); }
  w.dispose(); return h.digest('hex').slice(0, 16);
}
function hashMesh(h, o, drawn) { if (!o.isMesh) return; const c = o.geometry?.attributes?.color;
  if (c) { const n = drawn && !o.isInstancedMesh && Number.isFinite(o.geometry.drawRange.count) ? o.geometry.drawRange.count * c.itemSize : c.array.length; h.update(Buffer.from(c.array.buffer, c.array.byteOffset, n * 4)); }
  if (o.instanceColor) h.update(Buffer.from(o.instanceColor.array.buffer)); }
// where everything stands: instance matrices, the bed's corners, solids, sites, the pieces as the tools see them
function placement(game, seed, band) {
  const b = game.build(seed, band), w = b.world, h = crypto.createHash('sha256'), head = new b.THREE.Vector3(b.spawn.x, 0, b.spawn.z);
  const cam = new b.THREE.PerspectiveCamera(); w.update(0, head, head, cam);
  b.scene.traverse((o) => { if (o.isInstancedMesh) { h.update(Buffer.from(o.instanceMatrix.array.buffer)); } // (not their colours: the drums' are darkened on)
    else if (o.isMesh && o.geometry?.attributes?.position) { const p = o.geometry.attributes.position.array; h.update(Buffer.from(p.buffer, p.byteOffset, p.byteLength)); } });
  h.update(JSON.stringify([w.solids, w.sites, w.pieces().map((p) => [p.name, p.x, p.y, p.z])]));
  const ms = w.contact?.ms || 0; w.dispose(); return { fp: h.digest('hex').slice(0, 16), ms };
}

if (mode === 'cost') {
  const n = +(args[1] || 40), rows = BANDS.map(() => ({ bake: [], on: [], off: [], same: 0, diff: [] }));
  for (let seed = 1; seed <= n; seed++) for (const band of BANDS) {
    C.CONTACT.on = false; let t = performance.now(); const off = placement(here, seed, band); const tOff = performance.now() - t;
    C.CONTACT.on = true; t = performance.now(); const on = placement(here, seed, band); const tOn = performance.now() - t;
    const r = rows[band]; r.bake.push(on.ms); r.on.push(tOn); r.off.push(tOff); if (on.fp === off.fp) r.same++; else r.diff.push(seed);
  }
  C.CONTACT.on = false;
  console.log(`contact shadows, the time to lay a band, ${n} worlds (ms; 'bake' is the work itself, measured inside the builder; 'whole' the laying on less off, noisy)`);
  console.log('| band | bake median | bake worst (world) | next worst | whole on median | whole off median | placement on = off |');
  console.log('|---|---|---|---|---|---|---|');
  rows.forEach((r, i) => console.log(`| ${i + 1} | ${med(r.bake).toFixed(1)} | ${Math.max(...r.bake).toFixed(1)} (${r.bake.indexOf(Math.max(...r.bake)) + 1}) | ${[...r.bake].sort((a, b) => b - a)[1].toFixed(1)} | ${med(r.on).toFixed(0)} | ${med(r.off).toFixed(0)} | ${r.same}/${n}${r.diff.length ? ` (differ: ${r.diff.join(',')})` : ''} |`));
  const bad = rows.some((r) => r.diff.length) || rows.some((r) => med(r.bake) > 60); console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
}

if (mode === 'hash') {
  const seeds = (args[1] || '1,7,4242').split(',').map(Number), old = ref ? await load({ ref }) : null; let bad = 0;
  console.log(`colours of every mesh, bands 1 to 5: off here${old ? ` against ${old.name}` : ''}, and on`);
  for (const seed of seeds) for (const band of BANDS) {
    C.CONTACT.on = false; const off = colours(here, seed, band), was = old ? colours(old, seed, band) : null;
    C.CONTACT.on = true; const on = colours(here, seed, band); C.CONTACT.on = false;
    const ok = !old || off === was; if (!ok) bad++;
    console.log(`world ${seed} band ${band + 1}: off ${off}${old ? ` ${ok ? '=' : 'DIFFERS FROM'} ${was}` : ''}; on ${on}${on === off ? ' (the same: nothing to darken?)' : ''}`);
  }
  console.log(bad ? `FAIL: ${bad} differ` : 'PASS: off is byte for byte the commit\'s'); process.exit(bad ? 1 : 0);
}

if (mode === 'read') {
  // a disc lies at a column's foot (world.discSpots, kind 'column'), a shell at its spot; their colours against the bed under them, off and on
  const lab = (c) => { const f = (v) => (v > 0.008856 ? Math.cbrt(v) : 7.787 * v + 16 / 116); const X = (0.4124 * c.r + 0.3576 * c.g + 0.1805 * c.b) / 0.95047, Y = 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b, Z = (0.0193 * c.r + 0.1192 * c.g + 0.9505 * c.b) / 1.08883;
    return [116 * f(Y) - 16, 500 * (f(X) - f(Y)), 200 * (f(Y) - f(Z))]; };
  const dE = (a, b) => { const p = lab(a), q = lab(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };
  const D = await here.mod('discs.js'), Sh = await here.mod('shells.js');
  const things = [...Object.entries(D.MATERIALS).map(([k, m]) => [`disc, ${m.name.toLowerCase()}`, new THREE.Color(m.face), 1.0]), ...Sh.SHELL_TYPES.map((t) => [`shell, ${t}`, new THREE.Color(Sh.SHELLS[t].colour), 1.3])];
  const seeds = (args[1] || '1,7,4242').split(',').map(Number), out = [];
  C.CONTACT.on = true;
  for (const seed of seeds) for (const band of [0, 1, 2, 3]) {
    const b = here.build(seed, band), w = b.world, bed = b.scene.children.find((o) => o.isMesh && !o.isInstancedMesh);
    const head = new THREE.Vector3(b.spawn.x, 0, b.spawn.z), cam = new THREE.PerspectiveCamera();
    const at = (x, z) => { head.set(x, w.height(x, z) + 2, z); w.contact.set(false); w.update(0, head, head, cam); const c0 = bedColour(bed, x, z); w.contact.set(true); w.update(0, head, head, cam); const c1 = bedColour(bed, x, z); return [c0, c1]; };
    // the darkest skirt by a column's foot in the band (a disc's spot, kind 'column': it lies 0.9 to 1.1 m out from the column's middle)
    let best = null; for (const s of w.discSpots.filter((q) => q.k === 'column')) for (let a = 0; a < 6.28; a += 0.785) { const x = s.x + Math.sin(a), z = s.z + Math.cos(a), k = w.contact.at(x, z); if (!best || k < best.k) best = { x, z, k }; }
    if (!best) { w.dispose(); continue; }
    const [c0, c1] = at(best.x, best.z);
    for (const [what, col] of things) out.push({ seed, band, what, off: dE(col, c0), on: dE(col, c1), k: (c1.r + c1.g + c1.b) / (c0.r + c0.g + c0.b) });
    w.dispose();
  }
  C.CONTACT.on = false;
  console.log('| world | band | what | dE off | dE on | change | bed there, on / off |'); console.log('|---|---|---|---|---|---|---|');
  for (const r of out) console.log(`| ${r.seed} | ${r.band + 1} | ${r.what} | ${r.off.toFixed(1)} | ${r.on.toFixed(1)} | ${(100 * (r.on / r.off - 1)).toFixed(0)}% | ${r.k.toFixed(2)} |`);
  const worse = out.filter((r) => r.on < r.off * 0.9); console.log(worse.length ? `${worse.length} of ${out.length} harder to see by more than a tenth: ${[...new Set(worse.map((r) => r.what))].join(', ')}` : `none of ${out.length} harder to see by more than a tenth`);
}
// the bed's colour at a point: the triangle under it, its corners' colours weighed by where the point is
function bedColour(bed, x, z) {
  const p = bed.geometry.attributes.position.array, c = bed.geometry.attributes.color.array, n = bed.geometry.drawRange.count;
  for (let t = 0; t < n; t += 3) { const a = t * 3, b = a + 3, d = a + 6;
    const v0x = p[d] - p[a], v0z = p[d + 2] - p[a + 2], v1x = p[b] - p[a], v1z = p[b + 2] - p[a + 2], v2x = x - p[a], v2z = z - p[a + 2];
    const d00 = v0x * v0x + v0z * v0z, d01 = v0x * v1x + v0z * v1z, d02 = v0x * v2x + v0z * v2z, d11 = v1x * v1x + v1z * v1z, d12 = v1x * v2x + v1z * v2z, inv = 1 / (d00 * d11 - d01 * d01);
    const u = (d11 * d02 - d01 * d12) * inv, v = (d00 * d12 - d01 * d02) * inv; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue;
    const w0 = 1 - u - v; return new THREE.Color(c[a] * w0 + c[b] * v + c[d] * u, c[a + 1] * w0 + c[b + 1] * v + c[d + 1] * u, c[a + 2] * w0 + c[b + 2] * v + c[d + 2] * u); }
  return new THREE.Color(0, 0, 0);
}

if (mode === 'live') {
  // (the bed's corners near a rift are kept as 32-bit numbers once first asked: a second making of the same cells can differ from the first by the
  // last bit, switch or no switch, so each side is compared on its second pass over the same spots)
  const seed = +(args[1] || 4242); let bad = 0;
  for (const band of BANDS) {
    const pass = (b) => { const w = b.world, x = crypto.createHash('sha256'), V = b.THREE.Vector3, cam = new b.THREE.PerspectiveCamera(), spots = [b.spawn, new V(b.spawn.x + 40, 0, b.spawn.z + 20)]; if (w.landmark) spots.push(new V(w.landmark.x, 0, w.landmark.z));
      for (const s of spots) { const head = new V(s.x, w.height(s.x, s.z) + 2, s.z); w.update(0, head, head, cam); b.scene.traverse((o) => hashMesh(x, o, true)); }
      return x.digest('hex').slice(0, 16); };
    C.CONTACT.on = false; const r0 = here.build(seed, band); pass(r0); const laidOff = pass(r0); r0.world.dispose();
    C.CONTACT.on = true; const r1 = here.build(seed, band); pass(r1); const laidOn = pass(r1); r1.world.dispose(); C.CONTACT.on = false;
    const b = here.build(seed, band), w = b.world; pass(b); w.contact.set(true); const liveOn = pass(b); w.contact.set(false); const liveOff = pass(b); w.dispose();
    const ok = liveOn === laidOn && liveOff === laidOff; if (!ok) bad++;
    console.log(`band ${band + 1}: laid off and switched on ${liveOn === laidOn ? '= laid on' : 'DIFFERS from laid on'}; off again ${liveOff === laidOff ? '= laid off' : 'DIFFERS from laid off'}`);
  }
  console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
}

if (mode === 'stain') {
  // the 3rd band's basin: each column's skirt is there while it stands and gone, to the last bit, when the Keeper breaks it; the drawn bed with it
  const B = await here.mod('basin.js'); let bad = 0;
  for (const seed of (args[1] || '1,7,4242').split(',').map(Number)) {
    C.CONTACT.on = true; const b = here.build(seed, 2), w = b.world; C.CONTACT.on = false;
    const plan = B.layBasin(w, seed); if (!plan) { console.log(`world ${seed}: no basin`); w.dispose(); continue; }
    const feet = plan.columns.map((c) => [c.x + 0.9, c.z]), before = feet.map(([x, z]) => w.contact.at(x, z));
    const bed = b.scene.children.find((o) => o.isMesh && !o.isInstancedMesh), cam = new THREE.PerspectiveCamera();
    const look = (x, z) => { const head = new THREE.Vector3(x, w.height(x, z) + 2, z); w.update(0, head, head, cam); w.update(0, head, head, cam); return bedColour(bed, x, z).r; }; // (twice: the bed made again after the change)
    const drawnBefore = feet.map(([x, z]) => look(x, z));
    const basin = B.createBasin(b.scene, w, plan, {}, { look: false, band: 2 });
    const standing = feet.map(([x, z]) => w.contact.at(x, z)), drawnStanding = feet.map(([x, z]) => look(x, z));
    basin.smash(basin.columns[0], null); if (basin.columns[1]) basin.smash(basin.columns[1], { x: basin.columns[1].x - 3, z: basin.columns[1].z });
    const after = feet.map(([x, z]) => w.contact.at(x, z)), drawnAfter = feet.map(([x, z]) => look(x, z));
    // the same band with only what still stands given its skirt (as if the two broken columns had never stood): the bed must be the same
    C.CONTACT.on = true; const b2 = here.build(seed, 2), w2 = b2.world; C.CONTACT.on = false; const bed2 = b2.scene.children.find((o) => o.isMesh && !o.isInstancedMesh);
    for (const c of basin.columns) if (c.standing) w2.contact.add([{ x: c.x, z: c.z, r: B.BASIN.columns.r, top: c.y0 + c.n * B.BASIN.columns.drum }]);
    for (const f of basin.fragments) w2.contact.add(f.solid);
    const look2 = (x, z) => { const head = new THREE.Vector3(x, w2.height(x, z) + 2, z); w2.update(0, head, head, cam); w2.update(0, head, head, cam); return bedColour(bed2, x, z).r; };
    const never = feet.map(([x, z]) => look2(x, z)); w2.dispose();
    basin.dispose(); const gone = feet.map(([x, z]) => w.contact.at(x, z)), drawnGone = feet.map(([x, z]) => look(x, z));
    feet.forEach((_, i) => { const broken = i < 2, ok = standing[i] < before[i] && drawnStanding[i] < drawnBefore[i] && Math.abs(drawnAfter[i] - never[i]) < 1e-6 && (!broken || after[i] === before[i]) && gone[i] === before[i] && Math.abs(drawnGone[i] - drawnBefore[i]) < 1e-6; if (!ok) bad++;
      console.log(`world ${seed} column ${i}${broken ? ' (broken)' : ''}: the bed by its foot (its nearest corner) ${before[i].toFixed(3)} with no basin, ${standing[i].toFixed(3)} standing, ${after[i].toFixed(3)} after two are broken, ${gone[i].toFixed(3)} with the basin gone; drawn red ${drawnBefore[i].toFixed(4)} -> ${drawnStanding[i].toFixed(4)} -> ${drawnAfter[i].toFixed(4)} (as if never stood: ${never[i].toFixed(4)}) -> ${drawnGone[i].toFixed(4)} ${ok ? 'ok' : 'FAIL'}`); });
    w.dispose();
  }
  console.log(bad ? 'FAIL' : 'PASS'); process.exit(bad ? 1 : 0);
}
