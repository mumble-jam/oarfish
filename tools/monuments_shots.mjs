// The landmarks' pictures for the contact sheet (game/landmarks.js; world 4242), into out/shots/mon-<kind>-<view>.png.
// Run by `node tools/monuments_check.mjs none --sheet` (under the lock); the plans by `node tools/shot_map.mjs <seed> <band> out/shots/mon-map-<band>-<seed>.jpg`;
// `python3 tools/monuments_sheet.py <out.jpg>` lays the sheet out. Each landmark: from the adventure camera coming up on it (40 m), close with the fish
// for scale, the fish going through it (the gap in the coil; the colonnade's corridor and its heart; the temple's break, and inside with the light),
// and from straight above.
import path from 'node:path';
const OUT = (n) => path.resolve(import.meta.dirname, `../out/shots/mon-${n}.png`);

export async function monumentsShots(browser, url, ev, page) {
  void browser; void url;
  const frame = () => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  const shot = async (name) => { await ev(() => { window.__game.sim(0.02, window.T.none()); }); await frame(); await frame(); await page.screenshot({ path: OUT(name) }); console.log('shot', name); };
  await ev(() => { window.__hold = true; const g = window.__game; g.teach.on = false; });
  const fresh = (band) => ev((band) => { const g = window.__game; g.startRun(4242); g.run.hush = 0; g.enterFloor(band, false);
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; const o = b.mesh || b.group || b.actor?.object; if (o) o.visible = false; }
    g.run.segs = 26; g.run.debt.whole = 26; g.run.longest = 26; g.buildFish(26); g.sim(6, window.T.none()); document.getElementById('toast')?.classList.remove('on'); }, band);
  // the fish at (x, y, z) heading `yaw`, still; the camera `mode` ('look' the adventure camera, 'point' the plate's), turned `turn` from behind the fish, pitched, at a zoom
  const view = (o) => ev((o) => { const g = window.__game, T = window.T; g.setMode(o.mode || 'look'); T.put(o.x, o.y, o.z, o.yaw); g.rig.speed = 0; g.cam.yaw = o.yaw + Math.PI + (o.turn || 0); g.cam.pitch = o.pitch ?? 0.18; g.cam.zoom = o.zoom ?? 1; g.cam.ease = null;
    g.sim(o.settle ?? 0.5, { ...T.none(), dir: { x: Math.sin(o.yaw), y: 0, z: Math.cos(o.yaw) }, gentle: true }); /* (swimming gently on: a fish let be hangs head up, the idle show's pose) */ g.cam.yaw = g.rig.yaw + Math.PI + (o.turn || 0); g.cam.pitch = o.pitch ?? 0.18; g.snap(); }, o);
  const L = (band) => ev((band) => { const l = window.__game.world.landmark, w = window.__game.world, s = w.spawn; return { x: l.x, y: l.y, z: l.z, yaw: l.yaw, gap: l.gap, mouth: l.mouth, breach: l.breach, floorY: l.floorY, baseY: l.baseY, shell: l.shell,
    mids: l.mid ? [0, 0.3, 0.6, 0.93, 1].map((u) => l.mid(u)) : null, from: Math.atan2(w.wrap(l.x - s.x), w.wrap(l.z - s.z)), bed: w.height(l.x, l.z) }; }, band);
  const H = (x, z) => ev(({ x, z }) => window.__game.world.height(x, z), { x, z });
  const around = async (band, tag, far, near, extra) => {
    await fresh(band); const l = await L(band), toward = l.from; // coming from the start's side
    for (const [d, name, pitch] of [[far, 'approach', 0.12], [near, 'close', 0.16]]) { const x = l.x - Math.sin(toward) * d, z = l.z - Math.cos(toward) * d; await view({ x, y: (await H(x, z)) + (name === 'approach' ? 6 : 3), z, yaw: toward, pitch, zoom: name === 'close' ? 1.3 : 1 }); await shot(`${tag}-${name}`); }
    await extra(l);
    await view({ x: l.x, y: (await H(l.x, l.z)) + 12, z: l.z, yaw: l.yaw, mode: 'point', pitch: 1.45, zoom: 3.4, settle: 0.3 }); await shot(`${tag}-above`);
    await ev(() => { const g = window.__game; g.cam.zoom = 1; g.setMode('point'); });
  };
  await around(1, 'ancestor', 40, 16, async (l) => { const g = l.gap; // through the gap: the fish in it, the camera behind and a little to the side; and looking up at the head
    await view({ x: g.x - g.tx * 2.5, y: g.y, z: g.z - g.tz * 2.5, yaw: Math.atan2(g.tx, g.tz), turn: 0.5, pitch: 0.05, zoom: 1.2 }); await shot('ancestor-gap');
    await view({ x: g.x - g.tx * 14 - g.nx * 6, y: g.y + 2, z: g.z - g.tz * 14 - g.nz * 6, yaw: Math.atan2(g.tx + g.nx * 0.4, g.tz + g.nz * 0.4), turn: 0, pitch: -0.25, zoom: 1.4 }); await shot('ancestor-head'); });
  await around(3, 'colonnade', 46, 24, async (l) => { const [, a, , d, e] = l.mids;
    const yawA = Math.atan2(l.mids[2].x - a.x, l.mids[2].z - a.z); await view({ x: a.x, y: (await H(a.x, a.z)) + 2.2, z: a.z, yaw: yawA, pitch: 0.12, zoom: 1.1 }); await shot('colonnade-corridor');
    await view({ x: d.x, y: (await H(d.x, d.z)) + 2.4, z: d.z, yaw: Math.atan2(e.x - d.x, e.z - d.z), pitch: 0.35, zoom: 1.2 }); await shot('colonnade-heart'); });
  await around(0, 'temple', 48, 30, async (l) => { const b = l.breach, yIn = Math.min(b.y + 1.5, 13.3);
    await view({ x: l.x + b.nx * 15, y: yIn, z: l.z + b.nz * 15, yaw: Math.atan2(-b.nx, -b.nz), pitch: 0.15, zoom: 1.3 }); await shot('temple-breach');
    await view({ x: l.x - b.nx * 4, y: l.floorY + 4.5, z: l.z - b.nz * 4, yaw: Math.atan2(b.nx, b.nz), turn: 0.3, pitch: -0.1, zoom: 1.4 }); await shot('temple-inside'); });
}
