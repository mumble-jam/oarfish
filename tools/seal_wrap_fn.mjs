// How often the 1st band's seal is drawn in the wrong copy of the band (mason.js holds it inside his root, which is already moved to the
// copy the fish is in, and the seal moves itself again): in Node, for each world, a fish come the shortest way from the start to points
// over the rift (its middle line, every 4 m) and to the Mason's stone side; counts the points where the Mason's copy is not the band's own.
//   node tools/seal_wrap_fn.mjs [worlds=60]
import { load } from './headless.mjs';
const N = +(process.argv[2] || 60), game = await load();
let worldsHit = 0, pts = 0, hit = 0;
for (let seed = 1; seed <= N; seed++) {
  const b = game.build(seed, 0), w = b.world, r = w.rift, T = w.size, S = w.spawn, kg = w.keeperGround, wr = (d) => d - T * Math.round(d / T);
  const from = [['start', S.x, S.z], ...(w.quiet?.places || []).map((q) => [q.name, q.x, q.z])];
  const line = [];
  for (const [name, ox, oz] of from) { let any = 0, n = 0;
    for (let u = -r.half + 4; u <= r.half - 4; u += 4) { const k = r.mid(u), px = r.x + r.tx * u + r.nx * k, pz = r.z + r.tz * u + r.nz * k;
      const fx = ox + wr(px - ox), fz = oz + wr(pz - oz); // the fish, come the shortest way from there (that place in the band's own copy)
      const offM = [T * Math.round((fx - kg.x) / T), T * Math.round((fz - kg.z) / T)];
      n++; if (offM[0] || offM[1]) any++; }
    pts += n; hit += any; if (any) worldsHit++; line.push(`${name} ${any}/${n}`); }
  if (seed <= 12) console.log(`world ${seed}: rift ${r.x.toFixed(0)},${r.z.toFixed(0)} keeper ground ${kg.x.toFixed(0)},${kg.z.toFixed(0)} size ${T}; points over the rift with the seal in the wrong copy, come the shortest way from: ${line.join(', ')}`);
}
console.log(`${worldsHit} (world, place) pairs of ${N} worlds have points over the rift where the seal is drawn in the wrong copy; ${hit} of ${pts} points`);
