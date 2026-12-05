// The Leech's two grades (foes.js, LEECHES): the two plain Leeches of the 2nd band, and the black swallower on the 4th and 5th. Run by test_game, and alone by
//   node tools/leech2_check.mjs [--shots]      (under the lock, as every browser run)
// ev: the page's evaluate; check(name, ok, detail).
export async function swallowerChecks(ev, check) {
  // set up a band with nothing else in it that hunts, and a long fish; returns nothing
  const ready = (band) => ev((band) => { const g = window.__game, T = window.T; g.startRun(4242); g.run.hush = 0; g.enterFloor(band, false); g.run.segs = 22; g.buildFish(22); T.idle(0.5);
    for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; for (const m of g.foes.mines) { m.alive = false; m.mesh.visible = false; }
    for (const l of g.foes.leeches) { l.alive = false; l.mesh.visible = false; } g.guard?.debug?.fall?.(); g.run.hush = 0; g.run.safe = 0; }, band);

  // how many of each grade each band has
  let s = await ev(async () => { const g = window.__game, out = []; for (let b = 0; b < 5; b++) { g.startRun(4242); g.enterFloor(b, false); g.sim(0.05);
    out.push([g.foes.leeches.filter((l) => l.grade.look === 'leech').length, g.foes.leeches.filter((l) => l.grade.look === 'swallower').length]); } return out; });
  check('Leeches by band: two plain ones on the 2nd band, and the black swallower mixed in on the 4th (one) and the 5th (two)', JSON.stringify(s) === '[[0,0],[2,0],[3,0],[4,1],[4,2]]', JSON.stringify(s));

  // it fastens on the tail tip, and says so once
  await ready(3);
  s = await ev(() => { const g = window.__game, T = window.T, J = g.rig.joints, N = J.length - 1, tip = J[N]; T.from(0, -24, 3); T.idle(0.3); g.run.safe = 0;
    const l = g.foes.bringSwallower(J[N].x + 3, J[N].z, false, J[N].y); let t = 0; while (l.state !== 'on' && t < 6) { g.sim(0.05, T.none()); t += 0.05; }
    const N2 = g.rig.joints.length - 1, at = l.pos.distanceTo(g.rig.joints[N2]), mid = l.pos.distanceTo(g.rig.joints[Math.round(N2 / 2)]);
    window.__sw = l; return { state: l.state, t: +t.toFixed(2), joint: l.joint, N: N2, at: +at.toFixed(2), mid: +mid.toFixed(2), said: !!g.teach.learned['say:swallower'] || /black swallower/.test(document.getElementById('hint').textContent) }; });
  check('a black swallower darts at the tail tip and fastens on it (not the middle), and the first time one does, a line says what it is', s.state === 'on' && s.joint === s.N && s.at < 0.4 && s.mid > 2 && s.said, JSON.stringify(s));

  // a fish that does nothing loses about three segments in 27 s, one at a time, as bites (owed back, the bite's feel), and they show in its belly
  s = await ev(() => { const g = window.__game, T = window.T, l = window.__sw, segs = g.run.segs, owed = g.owed(), bites = g.feelLog.filter((e) => e.what === 'bite').length, at = [];
    for (let f = 0; f < 27 * 60; f++) { const n = g.run.segs; g.sim(1 / 60, T.none()); if (g.run.segs < n) at.push(+(f / 60).toFixed(2)); } // (frame by frame: sim(0.1) steps seven frames)
    const sac = l.actor.parts.sac, shown = l.actor.parts.inside.filter((m) => m.visible).length;
    return { lost: segs - g.run.segs, at, swallowed: l.swallowed, owed: g.owed() - owed, feels: g.feelLog.filter((e) => e.what === 'bite').length - bites, state: l.state, shown, sacY: +sac.scale.y.toFixed(2), see: +sac.material.opacity.toFixed(2) }; });
  check('fastened on, it swallows a segment every 8 s (about three in the 27 s a plain Leech takes to eat a full bar), each a bite owed back and felt; its belly swells and turns see-through with them in it',
    s.lost === 3 && s.swallowed === 3 && s.owed === 3 && s.feels === 3 && s.state === 'on' && s.shown === 3 && s.sacY > 2.5 && s.see < 0.5 && s.at[0] > 3 && s.at[0] < 5, JSON.stringify(s));

  // a dash does not shake it; a tight coil does not crush it
  s = await ev(() => { const g = window.__game, T = window.T, l = window.__sw, fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.4, fwd); const dash = l.state;
    g.sim(1.5, { ...T.none(), coil: 1, tight: true }); return { dash, coil: l.state, alive: l.alive }; });
  check('a dash does not shake a black swallower, and a tight coil does not crush it', s.dash === 'on' && s.coil === 'on' && s.alive, JSON.stringify(s));

  // shedding the tail takes it away with the tail, which is its meal; when the tail is gone it goes back to its water
  s = await ev(() => { const g = window.__game, T = window.T, l = window.__sw, kept = l.swallowed; g.run.safe = 0; g.shed(); g.sim(0.05, T.none()); const meal = l.state, piece = l.meal && l.meal.kind;
    g.sim(1.5, { ...T.none(), dir: { x: 0, y: 0, z: 1 } }); const with_ = l.meal ? +l.pos.distanceTo(l.meal.pos).toFixed(2) : null, fromFish = +l.pos.distanceTo(g.rig.joints[g.rig.joints.length - 1]).toFixed(2);
    g.sim(8, T.none()); return { meal, piece, with: with_, fromFish, after: l.state, kept: l.swallowed === kept }; });
  check('shedding the tail drops it with the tail (it stays with it as its meal), and it keeps what it swallowed', s.meal === 'meal' && s.piece === 'decoy' && s.with < 1.5 && s.fromFish > 2 && s.after !== 'on' && s.after !== 'meal' && s.kept, JSON.stringify(s));

  // before it fastens on, a ram takes it, as a Leech
  s = await ev(() => { const g = window.__game, T = window.T; g.run.safe = 0; const f = g.rig.forward, sn = g.rig.snout, l = g.foes.bringSwallower(sn.x + f.x * 1.6, sn.z + f.z * 1.6, false, sn.y + f.y * 1.6); l.cool = 99;
    const fwd = { ...T.none(), dir: { x: f.x, y: 0, z: f.z } }; g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.4, fwd); return { alive: l.alive }; });
  check('before it fastens on, a dash head first takes a black swallower, as it takes a Leech', s.alive === false, JSON.stringify(s));

  // the scrape: dragged along a beam over two columns it comes off, stunned, with sparks and a rasp as it goes; a straight swim past a column at 1 m does not
  await ready(3);
  s = await ev(() => { const g = window.__game, T = window.T, w = g.world, wrap = w.wrap, S = g.foes.leeches.find((o) => o.grade.look === 'swallower').grade.scrape;
    // a beam: five spheres of 0.75 m in a line at one height (world.js); its two ends
    const left = w.solids.filter((c) => c.top === undefined && c.r === 0.75), rows = [];
    while (left.length) { const gr = [left.pop()]; for (let k = 0; k < gr.length; k++) for (let i = left.length - 1; i >= 0; i--) { const o = left[i]; if (Math.abs(o.y - gr[k].y) < 0.3 && Math.hypot(wrap(o.x - gr[k].x), wrap(o.z - gr[k].z)) < 2.6) gr.push(...left.splice(i, 1)); } if (gr.length >= 4) rows.push(gr); }
    const far = (p, q) => Math.hypot(wrap(p.x - q.x), wrap(p.z - q.z)), row = rows.sort((p, q) => Math.hypot(wrap(p[0].x - w.spawn.x), wrap(p[0].z - w.spawn.z)) - Math.hypot(wrap(q[0].x - w.spawn.x), wrap(q[0].z - w.spawn.z)))[0];
    const a = row.reduce((m, o) => (far(o, row[0]) > far(m, row[0]) ? o : m)), b = row.reduce((m, o) => (far(o, a) > far(m, a) ? o : m)), L = far(a, b), tx = wrap(b.x - a.x) / L, tz = wrap(b.z - a.z) / L, nx = -tz, nz = tx, R = 0.75, y = a.y + 0.25;
    const back = g.rig.length + 3; T.put(a.x - tx * back + nx * (R + 0.45), y, a.z - tz * back + nz * (R + 0.45), Math.atan2(tx, tz)); g.sim(0.05, { ...T.none(), dir: { x: tx, y: 0, z: tz } });
    const J = g.rig.joints, tip = J[J.length - 1], l = g.foes.bringSwallower(tip.x, tip.z, true, tip.y); l.eat = 99; g.run.safe = 0;
    let t = 0, most = 0, sparks = 0, off = null; window.__wall = { a, b, tx, tz, nx, nz, R, y, L };
    for (; t < (L + back * 2) / 2.6 && off === null; t += 0.05) { const p = g.rig.pos, side = wrap(p.x - a.x) * nx + wrap(p.z - a.z) * nz, k = Math.max(-0.5, Math.min(0.5, (R + 0.1 - side) * 0.8)), d = Math.hypot(tx + k * nx, tz + k * nz);
      g.sim(0.05, { ...T.none(), dir: { x: (tx + k * nx) / d, y: 0, z: (tz + k * nz) / d }, vertical: Math.max(-1, Math.min(1, (y - p.y) * 2)) }); most = Math.max(most, l.scrape); sparks = Math.max(sparks, g.foes.sparks.filter((o) => o.life > 0).length);
      if (l.state === 'stun' && off === null) off = +t.toFixed(2); }
    const stunned = l.state, rammable = l.alive; g.sim(3, T.none()); window.__scraped = l;
    return { wall: +L.toFixed(1), off, most: +most.toFixed(2), need: S.need, sparks, rasps: l.rasps || 0, stunned, later: l.state, swallowed: l.swallowed }; });
  check('dragged along a beam over two columns, the tail scrapes a black swallower off: sparks and a rasp as it goes, and it is left stunned', s.off !== null && s.stunned === 'stun' && s.sparks >= 2 && s.rasps >= 3, JSON.stringify(s));
  s = await ev(() => { const g = window.__game, T = window.T, w = g.world, S = g.foes.leeches.find((o) => o.grade.look === 'swallower').grade.scrape;
    const lone = (c) => w.solids.every((o) => o === c || o.off || Math.hypot(w.wrap(o.x - c.x), w.wrap(o.z - c.z)) - o.r - c.r > 3); // a column standing alone: nothing else within 3 m of it
    const cols = w.solids.filter((c) => c.top !== undefined && c.r >= 0.5 && c.r <= 0.9 && c.top - w.height(c.x, c.z) > 3 && lone(c)).sort((p, q) => Math.hypot(w.wrap(p.x - w.spawn.x), w.wrap(p.z - w.spawn.z)) - Math.hypot(w.wrap(q.x - w.spawn.x), w.wrap(q.z - w.spawn.z)));
    const pass = (list) => { const res = [];
    for (const c of list) { const y = Math.min(c.top - 0.8, w.height(c.x, c.z) + 1.6), run = g.rig.length + 10;
      T.put(c.x - run, y, c.z + c.r + 1, Math.PI / 2); g.sim(0.05, { ...T.none(), dir: { x: 1, y: 0, z: 0 } }); const J = g.rig.joints, tip = J[J.length - 1], l = g.foes.bringSwallower(tip.x, tip.z, true, tip.y); l.eat = 99; g.run.safe = 0;
      let most = 0; for (let t = 0; t < (2 * run) / 3.3; t += 0.05) { g.sim(0.05, { ...T.none(), dir: { x: 1, y: 0, z: 0 } }); most = Math.max(most, l.scrape); }
      res.push({ r: +c.r.toFixed(2), most: +most.toFixed(2), state: l.state, touched: l.touch ? [+l.touch.r.toFixed(2), l.touch.top !== undefined ? 'upright' : 'round', l.touch === c] : null }); l.alive = false; l.mesh.visible = false; }
    return res; };
    const crowded = w.solids.filter((c) => c.top !== undefined && c.r >= 0.5 && c.r <= 0.9 && c.top - w.height(c.x, c.z) > 3 && !lone(c)).slice(0, 4);
    return { need: S.need, res: pass(cols.slice(0, 3)), crowded: pass(crowded) }; });
  console.log('(swallower) straight past lone columns at 1 m', JSON.stringify(s));
  // (the full check of 5 Dec: failing in 3 of 3 test_game runs, no longer by chance: on the bold bed (bed1, 4 Dec) the level swim past 4242's second lone
  // column runs its tail over a round rock (r 1.02) a dune lifts into its way, and stone scrapes the swallower off, as it should. A pass whose tail touched
  // a round solid rather than an upright is left out; the columns' passes are judged as before, and at least two must remain)
  const byCols = s.res.filter((o) => !o.touched || o.touched[1] === 'upright');
  check('a straight swim past a column at 1 m does not scrape a black swallower off', byCols.length >= 2 && byCols.every((o) => o.state === 'on' && o.most < s.need * 0.7), JSON.stringify(s));

  // the Workbench: its two buttons, in any band
  await ready(0);
  s = await ev(async () => { const g = window.__game, T = window.T; T.from(0, -20, 3); T.idle(0.2); g.setPaused(true); window.__leaf?.show?.('work'); await new Promise((r) => requestAnimationFrame(r));
    const before = g.foes.leeches.length, b1 = document.getElementById('dev-swallower-bring'), b2 = document.getElementById('dev-swallower-tail'); b1?.click(); const brought = g.foes.leeches.slice(before);
    g.setPaused(true); window.__leaf?.show?.('work'); b2?.click(); const put = g.foes.leeches.slice(before + brought.length); g.sim(0.05, T.none());
    return { texts: [b1?.textContent, b2?.textContent], brought: brought.map((l) => [l.grade.look, +l.pos.distanceTo(g.rig.snout).toFixed(1)]), put: put.map((l) => [l.grade.look, l.state, l.joint === g.rig.joints.length - 1]), paused: !!document.querySelector('#stage.paused') }; });
  check('the Workbench brings a black swallower to the fish in any band, and puts one on the tail tip', s.texts[0] === 'Bring a black swallower' && s.texts[1] === 'Put a black swallower on my tail' && s.brought.length === 1 && s.brought[0][0] === 'swallower' && s.brought[0][1] < 12 && s.put.length === 1 && s.put[0][1] === 'on' && s.put[0][2], JSON.stringify(s));
}
