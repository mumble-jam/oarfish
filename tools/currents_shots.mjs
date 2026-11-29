// The currents' pictures for the contact sheet (game/currents.js, the trial on the 2nd band; world 4242), into out/shots/cur-*.png.
// Run by `node tools/currents_check.mjs --sheet [parts]` (under the lock); `python3 tools/currents_sheet.py` lays the sheet out.
// A weak and a strong current from the adventure camera with the camera 30 m and 15 m from the current's near bank and inside it, and from the plate
// camera at 15 m; the weak 15 m views with the switch off; the gauge's mark for a body long enough and one too short; the bonus spring seen across
// its ring; a grown Tail-biter chasing the fish into the ring, held at its edge and giving up, in three frames.
import path from 'node:path';
const OUT = (n) => path.resolve(import.meta.dirname, `../out/shots/cur-${n}.png`);

export async function currentsShots(page, ev) {
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async (name, el = null) => { await ev(() => { window.__game.sim(0.02, window.T.none()); }); await frame(); await frame(); if (el) await page.locator(el).screenshot({ path: OUT(name) }); else await page.screenshot({ path: OUT(name) }); console.log('shot', name); };
  await ev(() => { window.__hold = true; const g = window.__game; g.teach.on = false; document.getElementById('toast')?.classList.remove('on'); });
  const fresh = (on) => ev((on) => { const g = window.__game, C = window.__currents; localStorage.setItem('oarfish.currents', on ? '1' : '0'); C.switch.on = on; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false);
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
    g.run.segs = 14; g.run.debt.whole = 14; g.run.longest = 14; g.buildFish(14); g.sim(6, window.T.none()); return !!C.cur; }, on); // (six seconds: the band's name has faded)
  // the place: a point on a current's near bank (weak: the trunk or longest weak one, at its middle; strong: the bonus spring's ring, on the side away
  // from the rift) and the way across it, worked out with the currents on, then used with them on or off
  const place = await ev(() => { const g = window.__game, C = window.__currents, w = g.world; localStorage.setItem('oarfish.currents', '1'); C.switch.on = true; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false); g.sim(0.05, window.T.none());
    const cur = C.cur, list = cur.plan.list.filter((c) => c.tier === 'weak'), c = list.find((x) => x.id === 'trunk') || list.sort((a, b) => b.len - a.len)[0], i = Math.floor(c.pts.length / 2), [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], l = Math.hypot(bx - ax, bz - az);
    const nx = (bz - az) / l, nz = -(bx - ax) / l, s = cur.plan.spring; let sx = w.wrap(s.x - w.goal.x), sz = w.wrap(s.z - w.goal.z); const sl = Math.hypot(sx, sz); sx /= sl; sz /= sl;
    return { weak: { bank: [bx + nx * c.half, bz + nz * c.half], mid: [bx, bz], out: [nx, nz] }, strong: { bank: [s.x + sx * s.r1, s.z + sz * s.r1], mid: [s.x + sx * (s.r0 + s.r1) / 2, s.z + sz * (s.r0 + s.r1) / 2], out: [sx, sz] }, wants: cur.plan.wants, spring: [s.x, s.z, s.r0, s.r1] }; });
  // the fish `d` metres out from the bank (the camera a few metres behind it), facing across; d < 0: in the current's middle, facing across it
  const view = (p, d, mode) => ev(({ p, d, mode }) => { const g = window.__game, T = window.T; g.setMode(mode); const back = mode === 'look' ? 4.5 : 0, [bx, bz] = d < 0 ? p.mid : p.bank, [nx, nz] = p.out, x = bx + nx * Math.max(0, d - back), z = bz + nz * Math.max(0, d - back), yaw = Math.atan2(-nx, -nz);
    T.put(x, g.world.height(x, z) + 3, z, d < 0 ? yaw + Math.PI / 2 : yaw); g.cam.yaw = (d < 0 ? yaw + Math.PI / 2 : yaw) + Math.PI; g.cam.pitch = mode === 'look' ? 0.3 : 0.56; g.cam.ease = null; g.rig.speed = 0; g.sim(d < 0 ? 0.6 : 1.2, T.none()); g.snap(); }, { p, d, mode });
  for (const tier of ['weak', 'strong']) {
    await fresh(true);
    for (const [d, tag] of [[30, '30'], [15, '15'], [-1, 'in']]) { await view(place[tier], d, 'look'); await shot(`${tier}-look-${tag}`); }
    await view(place[tier], 15, 'point'); await shot(`${tier}-plate-15`);
  }
  await fresh(false); await view(place.weak, 15, 'look'); await shot('off-look-15'); await view(place.weak, 15, 'point'); await shot('off-plate-15');
  await view(place.strong, 15, 'look'); await shot('off-strong-look-15');
  // the gauge's mark, near the strong water: a body as long as it wants (filled) and one three short (hollow)
  await fresh(true);
  for (const [segs, tag] of [[place.wants + 1, 'long'], [place.wants - 3, 'short']]) {
    await ev(({ segs, p }) => { const g = window.__game, T = window.T; g.setMode('point'); g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = Math.max(g.run.longest, segs); g.buildFish(segs); const [bx, bz] = p.bank, [nx, nz] = p.out, x = bx + nx * 6, z = bz + nz * 6; T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-nx, -nz)); g.sim(1, T.none()); }, { segs, p: place.strong });
    await ev(() => { window.__game.sim(0.02, window.T.none()); }); await new Promise((r) => setTimeout(r, 900)); await frame(); await frame(); const b = await page.locator('#scale .ruler').boundingBox(); // (the mark fades in over 0.6 s of real time)
    await page.screenshot({ path: OUT(`gauge-${tag}`), clip: { x: Math.max(0, b.x - 60), y: Math.max(0, b.y - 34), width: b.width + 160, height: b.height + 56 } }); console.log('shot', `gauge-${tag}`);
  }
  // the bonus spring seen across its ring, from the adventure camera (the Workbench's "Go to a strong current" puts the fish just there)
  await ev(() => { const g = window.__game; g.setMode('look'); document.getElementById('dev-cur-strong').click(); g.cam.yaw = g.rig.yaw + Math.PI; g.cam.pitch = 0.22; g.cam.ease = null; g.sim(1, window.T.none()); g.snap(); });
  await shot('bonus-across');
  await ev(() => { const g = window.__game; document.getElementById('dev-cur-bonus').click(); g.cam.yaw = g.rig.yaw; /* (the camera ahead of the fish, looking back past it at the cache) */ g.cam.pitch = 0.3; g.cam.ease = null; g.sim(1, window.T.none()); g.snap(); });
  await shot('bonus-inside');
  // a grown Tail-biter chasing the fish, which goes into the bonus spring's eye (long enough, the oars and a sprint); the plate camera, pulled back
  await ev(({ sp }) => { const g = window.__game, T = window.T, C = window.__currents; g.setMode('point'); const n = C.cur.plan.wants + 2; g.run.segs = n; g.run.debt.whole = n; g.run.longest = n; g.buildFish(n); const [cx, cz, r0, r1] = sp;
    let ax = g.world.wrap(cx - g.world.goal.x), az = g.world.wrap(cz - g.world.goal.z); const l = Math.hypot(ax, az); ax /= l; az /= l; const x = cx + ax * (r1 + 3), z = cz + az * (r1 + 3);
    T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ax, -az)); g.cam.yaw = Math.atan2(-ax, -az) + Math.PI; g.cam.pitch = 1.05; g.cam.zoom = 2.2; g.cam.ease = null; g.run.safe = 0;
    const b = g.foes.bring(x + ax * 7, z + az * 7); b.wake = 0; b.cool = 0; window.__chaser = b; window.__chaseTo = [cx, cz]; }, { sp: place.spring });
  for (const [secs, tag] of [[1.5, 'a'], [1.5, 'b'], [2, 'c']]) {
    await ev((secs) => { const g = window.__game, T = window.T, [cx, cz] = window.__chaseTo; for (let t = 0; t < secs; t += 0.1) { g.run.safe = 0; g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; const dx = cx - g.rig.pos.x, dz = cz - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; g.sim(0.1, d > 1.5 ? { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: true } : T.none()); } }, secs);
    const st = await ev(() => ({ state: window.__chaser.state, gave: window.__chaser.gaveUp || 0, held: window.__chaser.balked || 0 })); console.log('chase', tag, JSON.stringify(st));
    await shot(`chase-${tag}`);
  }
  await ev(() => { const g = window.__game; g.cam.zoom = 1; g.setMode('point'); });
}
