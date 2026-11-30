// Currents 2's three stills for the contact sheet, from the adventure camera (world 4242, the 2nd band, the currents on), into out/shots/cur2-*.png:
// at a crossing (the Workbench's "Go to a crossing", the fish facing across), at a ride (its "Go to a ride", carried down it a moment), and at
// the bonus spring with a long fish (24 segments) lying whole in the calm eye. Run by `node tools/currents_check.mjs none --sheet2` (under the
// lock); `python3 tools/currents2_sheet.py` lays the sheet out.
import path from 'node:path';
const OUT = (n) => path.resolve(import.meta.dirname, `../out/shots/cur2-${n}.png`);

export async function currents2Shots(page, ev) {
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async (name) => { await ev(() => { window.__game.sim(0.02, window.T.none()); }); await frame(); await frame(); await page.screenshot({ path: OUT(name) }); console.log('shot', name); };
  await ev(() => { window.__hold = true; const g = window.__game, C = window.__currents; g.teach.on = false; document.getElementById('toast')?.classList.remove('on');
    localStorage.setItem('oarfish.currents', '1'); C.switch.on = true; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false);
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
    g.run.segs = 14; g.run.debt.whole = 14; g.run.longest = 14; g.buildFish(14); g.sim(6, window.T.none()); g.setMode('look'); });
  const behind = (pitch, secs = 0.8, input = null) => ev(({ pitch, secs, input }) => { const g = window.__game; g.setPaused(false); g.cam.yaw = g.rig.yaw + Math.PI; g.cam.pitch = pitch; g.cam.ease = null;
    for (let t = 0; t < secs; t += 0.1) g.sim(0.1, input ? { ...window.T.none(), ...input } : window.T.none()); g.cam.yaw = g.rig.yaw + Math.PI; g.snap(); }, { pitch, secs, input });
  // at a crossing: 6 m short of where the straight way from the start to a place crosses moving water, facing across it
  const info = {};
  info.cross = await ev(() => { document.getElementById('dev-cur-cross').click(); const g = window.__game, C = window.__currents, q = (C.cur.plan.crossings || []).filter((c) => c.at && c.kind !== 'bonus' && c.save >= 20).sort((a, b) => (b.tier === 'strong') - (a.tier === 'strong') || Math.min(b.save, 999) - Math.min(a.save, 999))[0]; return q ? { to: q.to, tier: q.tier, save: isFinite(q.save) ? Math.round(q.save) : 'no way round' } : null; });
  await behind(0.28, 0.6); await shot('cross');
  // at a ride: at its head, swum down it for a second and a half (the water's own way)
  info.ride = await ev(() => { document.getElementById('dev-cur-ride').click(); const C = window.__currents, r = [...(C.cur.plan.rides || [])].sort((a, b) => a.t / a.still - b.t / b.still)[0]; return r ? { id: r.id, from: r.from, t: +r.t.toFixed(1), still: +r.still.toFixed(1) } : null; });
  await ev(() => { const g = window.__game, f = window.__currents.cur.plan.field; g.setPaused(false); for (let t = 0; t < 1.5; t += 0.1) { const q = f.at(g.rig.pos.x, g.rig.pos.z); const d = q.speed > 0.3 ? { x: q.x / q.speed, y: 0, z: q.z / q.speed } : null; g.sim(0.1, { ...window.T.none(), dir: d }); } });
  await behind(0.3, 0.1); await shot('ride');
  // at the bonus spring: a fish of 24 segments swum into the calm eye with the oars and a sprint, to the cache, let be; the camera behind and above
  info.eye = await ev(() => { const g = window.__game, T = window.T, sp = window.__currents.cur.plan.spring, n = 24; g.run.segs = n; g.run.debt.whole = n; g.run.longest = n; g.buildFish(n);
    let ax = g.world.wrap(sp.x - g.world.goal.x), az = g.world.wrap(sp.z - g.world.goal.z); const l = Math.hypot(ax, az); ax /= l; az /= l; const x = sp.x + ax * (sp.r1 + 2), z = sp.z + az * (sp.r1 + 2);
    T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ax, -az)); g.rig.speed = 0;
    for (let t = 0; t < 14; t += 0.1) { g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; const dx = sp.x - g.rig.pos.x, dz = sp.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; if (d < 1) break; g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: true }); }
    g.run.harmony = 0; g.run.drive = 0; g.rig.tempo = 1; g.sim(4, T.none());
    return { segs: n, far: +Math.max(...g.rig.joints.map((j) => Math.hypot(g.world.wrap(j.x - sp.x), g.world.wrap(j.z - sp.z)))).toFixed(1), calm: sp.r0 - 1, r1: sp.r1 }; });
  await ev(() => { const g = window.__game; g.cam.zoom = 1.6; });
  await behind(0.62, 0.1); await shot('eye');
  await ev(() => { const g = window.__game; g.cam.zoom = 1; g.setMode('point'); });
  console.log('info', JSON.stringify(info));
  return info;
}
