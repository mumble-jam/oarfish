// A fish rising beside a column and over its flat top, in Node (no browser): the real rig on the real model, as test_game's column check swims it
// (18 segments there; here 10, 16 and 26), over several lone columns of world 4242 and of the frozen world (130), from two depths under the top and at
// a swim and a sprint. Per frame, two readings of every joint:
//   jump   how much further a joint moved in the frame than the head did (and 0.03): bend_check's JUMP
//   accel  how much a joint's step changed from the frame before (|J - 2 J' + J''|): test_game's 'no joint jumps' (0.3 allowed)
//   node tools/column_step.mjs [segs,…] [--cols n] [--ref <commit>] [--bed flat] [--json file] [--all] [--wide]
//   --wide: one column a world, every speed (gentle, swim, sprint), 1 to 4 m under the top, from 1.6, 2.6 and 3.6 m off and 0.4 rad either side
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function columnStep({ lengths = [10, 16, 26], cols = 3, ref = null, bed = null, worlds = ['4242', 'frozen'], belows = [1.5, 3], speeds = ['swim', 'sprint'], offs = [0], dists = [2.6], trace = null } = {}) {
  const game = await load({ ref, bed }), THREE = game.THREE;
  const { buildOarfish } = await game.mod('oarfish.js'), { OarfishRig, BEND } = await game.mod('rig.js');
  if (process.env.BEND && BEND) Object.assign(BEND, JSON.parse(process.env.BEND)); // (to try other numbers, as bend_check)
  const rows = [];
  for (const wn of worlds) {
    let B;
    if (wn === 'frozen') { const F = (await import(pathToFileURL(new URL('../world/frozen.js', import.meta.url).pathname).href)).default, L = await import(pathToFileURL(new URL('../game/layout.js', import.meta.url).pathname).href); const rec = L.bandRecord(F.bands[0]); B = game.build(rec.seed, 0, { layout: rec }); }
    else B = game.build(+wn, 0);
    const W = B.world;
    const tall = W.solids.filter((c) => c.top !== undefined && c.r > 0.7 && c.r < 0.9 && c.top - W.height(c.x, c.z) > 3);
    const lone = tall.filter((c) => W.solids.every((d) => d === c || Math.hypot(d.x - c.x, d.z - c.z) > 6)).slice(0, cols);
    for (const [ci, c] of lone.entries()) for (const segs of lengths) for (const speed of speeds) for (const below of belows) for (const off of offs) for (const dist of dists) {
      const rig = new OarfishRig(), fish = buildOarfish({ bones: segs, merge: false, clip: false }); rig.attach(fish.group);
      const yaw = 0.5 + Math.PI + off; rig.reset(new THREE.Vector3(c.x + Math.sin(0.5) * dist, c.top - below, c.z + Math.cos(0.5) * dist), yaw);
      const inp = { dir: new THREE.Vector3(Math.sin(yaw), 0, Math.cos(yaw)), amount: 1, vertical: 1, sprint: speed === 'sprint', gentle: speed === 'gentle', coil: 0, tight: false, bite: false };
      let a = null, b = null, worst = 0, worstAt = '', jump = 0, jumpAt = '', over = false, prevHead = rig.pos.clone(); const frames = [];
      for (let t = 0; t < 5; t += 1 / 60) {
        if (rig.pos.y > c.top + 1.2) inp.vertical = 0;
        rig.update(1 / 60, inp, W);
        const J = rig.joints.map((j) => j.clone()), head = rig.pos.distanceTo(prevHead); prevHead.copy(rig.pos);
        if (trace) frames.push({ t, J, head: rig.pos.clone() });
        if (b && t > 1.5 / 60) for (let k = 1; k < J.length; k++) { const m = J[k].distanceTo(b[k]) - Math.max(head, rig.speed / 60) - 0.03; if (m > jump) { jump = m; jumpAt = `j${k} ${t.toFixed(2)}s`; } }
        if (a) for (let k = 1; k < J.length; k++) { const m = J[k].clone().sub(b[k]).sub(b[k]).add(a[k]).length(); if (m > worst) { worst = m; worstAt = `j${k} ${t.toFixed(2)}s`; } }
        a = b; b = J; if (J[J.length - 1].y > c.top) over = true;
      }
      rows.push({ world: wn, col: ci, segs, speed, below, off, dist, over, jump: +jump.toFixed(3), jumpAt, accel: +worst.toFixed(3), accelAt: worstAt, frames: trace ? frames : undefined, c });
    }
  }
  return rows;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), opt = (k) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : null; };
  const lengths = (args[0] && /^[\d,]+$/.test(args[0]) ? args[0] : '10,16,26').split(',').map(Number);
  const wide = args.includes('--wide'), rows = await columnStep({ lengths, cols: +(opt('--cols') || (wide ? 1 : 3)), ref: opt('--ref'), bed: opt('--bed'), ...(wide ? { speeds: ['gentle', 'swim', 'sprint'], belows: [1, 1.5, 2, 3, 4], offs: [-0.4, 0, 0.4], dists: [1.6, 2.6, 3.6] } : {}) });
  const by = {}; for (const r of rows) { const k = r.segs; by[k] ||= { jump: 0, accel: 0, at: '', over: true }; if (r.jump > by[k].jump) { by[k].jump = r.jump; by[k].at = `${r.world} col${r.col} ${r.speed} ${r.below} off ${r.off} at ${r.dist} ${r.jumpAt}`; } by[k].accel = Math.max(by[k].accel, r.accel); by[k].over &&= r.over; }
  if (args.includes('--all')) for (const r of rows) console.log(r.world, 'col', r.col, r.segs, r.speed, r.below, 'over', r.over, 'jump', r.jump, r.jumpAt, 'accel', r.accel, r.accelAt);
  for (const [k, v] of Object.entries(by)) console.log(`segs ${k}: worst jump ${v.jump} (${v.at}), worst accel ${v.accel}, all over ${v.over}`);
  const j = opt('--json'); if (j) (await import('node:fs')).writeFileSync(j, JSON.stringify(rows.map(({ frames, ...r }) => r)));
}
