// Checks of the disc magnet (discs.js, DISCS.magnet) and of the offering's thrown discs (DISCS.offering), and that a payout is never lost to
// the rift (DISCS.magnet.rescue). Run by test_game.mjs, and alone by `node tools/test_magnet.mjs` (under the lock, as every browser run).
//   magnetChecks(ev, check): ev runs a function in the game's page, check(name, ok, detail) reports one check
export async function magnetChecks(ev, check) {
  // helpers in the page: a fish in open water, with nothing else about, and a disc laid where a check wants it
  await ev(() => { const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.MG = {
      none,
      fresh(segs = 16) { g.startRun(4242); g.run.hush = 0; g.run.safe = 1e9; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
        for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        const s = g.world.spawn, x = s.x + 14, z = s.z + 10; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), 1.9); g.snap();
        g.sim(0.5, none()); g.discs.debug.loose.length = 0; g.discs.debug.coat.length = 0; },
      // a disc lying `side` metres to the fish's side of joint j, `up` metres over it (null: on the bed under that place)
      lay(j, side, up = 0, kind = 'copper') { const J = g.rig.joints[j], f = g.rig.forward, x = J.x + f.z * side, z = J.z - f.x * side, y = up == null ? g.world.drawn(x, z, 0.1) + 0.02 : J.y + up;
        const l = { kind, x, y, z, vx: 0, vy: 0, vz: 0, yaw: 0, tip: 0, spin: 0, mode: 'lie', t: 0, wait: 0, settle: 'lie', life: Infinity, seed: 0.37, placed: true }; g.discs.debug.loose.push(l); return l; },
      // how far it is from every joint, across and up
      gap(l) { let best = 1e9, dy = 0; for (const J of g.rig.joints.slice(1)) { const d = Math.hypot(l.x - J.x, l.z - J.z); if (d < best) { best = d; dy = l.y - J.y; } } return { across: +best.toFixed(2), up: +dy.toFixed(2) }; },
      work() { window.__leaf?.show?.('work'); const b = document.getElementById('dev-magnet'); return b; },
    };
  });

  // ---- a disc in range flies: it leaves its place, its position changes frame after frame, it is not on the coat until it lands, then it is
  let s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG; M.fresh(); const out = {};
    const l = M.lay(6, 1.0, 0.1); out.gap = M.gap(l); const was = { x: l.x, y: l.y, z: l.z }; const path = [], counts = []; let frames = 0, landed = -1;
    for (let k = 0; k < 90; k++) { g.sim(1 / 60, M.none()); const inLoose = D.debug.loose.includes(l); if (inLoose && l.mode === 'pull') { frames++; path.push([l.x, l.y, l.z]); counts.push(D.count); } if (!inLoose && landed < 0) { landed = k; break; } }
    let moves = 0; for (let i = 1; i < path.length; i++) if (Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]) > 1e-4) moves++;
    const last = path[path.length - 1] || [was.x, was.y, was.z];
    // where it sits now on the coat, against where it was the frame before it landed
    g.sim(1 / 60, M.none()); const m = new g.THREE.Matrix4(), p = new g.THREE.Vector3(); D.debug.coatMesh.getMatrixAt(D.count - 1, m); p.setFromMatrixPosition(m);
    Object.assign(out, { frames, moves, landed, countsInFlight: [...new Set(counts)], after: D.count, found: D.debug.stats.found, inLoose: D.debug.loose.includes(l), lastStep: +p.distanceTo(new g.THREE.Vector3(...last)).toFixed(2), left: +Math.hypot(last[0] - was.x, last[2] - was.z).toFixed(2) });
    return out; });
  check('the disc magnet: a disc a metre off the body leaves its place and flies to it over several frames, moving every frame, and is not on the coat until it lands; then it is one disc on the coat, near where its flight ended',
    s.frames >= 6 && s.moves >= s.frames - 2 && s.countsInFlight.length === 1 && s.countsInFlight[0] === 0 && s.after === 1 && s.found === 1 && !s.inLoose && s.lastStep < 0.45 && s.left > 0.5, JSON.stringify(s));

  // ---- just out of range it stays; on the bed under a fish at its usual height it is taken (the vertical rule); the base range is about today's
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG, R = g.DISCS.magnet; M.fresh(); const far = M.lay(6, R.range + 0.25, 0), bed = M.lay(9, 0.45, null); const out = { far: M.gap(far), bed: M.gap(bed) };
    g.sim(1.2, M.none()); out.farStays = D.debug.loose.includes(far) && far.mode === 'lie'; out.bedTaken = !D.debug.loose.includes(bed); out.count = D.count; out.range = R.range; out.high = R.high; return out; });
  check('just out of the magnet\'s range a disc stays where it lies; a disc on the bed under a fish swimming at its usual height (1.5 m over the bed) is still taken',
    s.farStays && s.bedTaken && s.count === 1 && s.bed.up < -1.2, JSON.stringify(s));

  // ---- several pulled at once land one after another, a patter, not in one lump
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG; M.fresh(); for (const [j, sd] of [[3, 0.6], [4, -0.7], [5, 0.5], [6, -0.6], [7, 0.8], [8, -0.5]]) M.lay(j, sd, 0.2);
    const times = []; let had = 0; for (let k = 0; k < 120; k++) { g.sim(1 / 60, M.none()); if (D.count > had) { for (let i = had; i < D.count; i++) times.push(k); had = D.count; } }
    const steps = times.slice(1).map((t, i) => t - times[i]); return { times, steps, count: D.count, gap: g.DISCS.magnet.gap }; });
  check('several discs pulled at once land one after another in a quick patter, never two in the same frame, all within a second',
    s.count === 6 && s.steps.every((d) => d >= 3) && s.times[5] - s.times[0] < 60, JSON.stringify(s));

  // ---- a burst disc waits its `wait` before it can be pulled
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG; M.fresh(); const J = g.rig.joints[6]; D.burst(J.x, J.y, J.z, 5);
    let early = 0; for (let t = 0; t < g.DISCS.loose.wait - 0.05; t += 1 / 60) { g.sim(1 / 60, M.none()); early = Math.max(early, D.count + D.debug.flying()); }
    g.sim(4, M.none()); return { early, after: D.count, wait: g.DISCS.loose.wait }; });
  check('discs paid out in a burst cannot be pulled for their `wait` after bursting; then the magnet takes them', s.early === 0 && s.after >= 1, JSON.stringify(s));

  // ---- a bite, a death, a band changing or a new dive while discs are in flight: none lost, none counted twice
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG, out = {};
    const fly = () => { for (const [j, sd] of [[4, 0.7], [6, -0.8], [8, 0.9]]) M.lay(j, sd, 0.1); for (let k = 0; k < 4; k++) g.sim(1 / 60, M.none()); return D.debug.flying(); };
    { M.fresh(); D.give(10); const f = fly(), total = D.count + f, found = D.debug.stats.found; const n = D.bite(8, g.run.segs); out.bite = { f, total, n, count: D.count, flying: D.debug.flying(), sum: D.count + n, found: D.debug.stats.found - found }; }
    { M.fresh(); D.give(4); const f = fly(), total = D.count + f; const n = D.scatterAll(); out.death = { f, total, n, count: D.count, drifting: D.debug.drifting() }; }
    { M.fresh(); D.give(2); const f = fly(), total = D.count + f; g.enterFloor(1, false); g.sim(0.1, M.none()); out.band = { f, total, count: D.count, flying: D.debug.flying() }; g.enterFloor(0, false); }
    { M.fresh(); const f = fly(); g.startRun(4242); out.fresh = { f, count: D.count, flying: D.debug.flying() }; }
    return out; });
  check('a bite, a death or the band changing while discs fly to the body lands them first: none lost, none counted twice; a new dive starts with none',
    s.bite.f === 3 && s.bite.sum === s.bite.total && s.bite.flying === 0 && s.bite.found === 3 && s.death.f === 3 && s.death.n === s.death.total && s.death.count === 0 && s.death.drifting === s.death.total
    && s.band.f === 3 && s.band.count === s.band.total && s.band.flying === 0 && s.fresh.f === 3 && s.fresh.count === 0 && s.fresh.flying === 0, JSON.stringify(s));

  // ---- the multiplier widens the range (the hook a shell perk will use); the Workbench's control cycles it and a new dive does not keep it
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG, R = g.DISCS.magnet, out = {}; M.fresh();
    const b = M.work(); out.labels = [b.textContent]; out.base = g.magnet; b.click(); out.labels.push(b.textContent); out.x3 = g.magnet; g.setPaused?.(false);
    const l = M.lay(6, R.range * 2.2, 0); g.sim(1.5, M.none()); out.wide = { taken: !D.debug.loose.includes(l), count: D.count };
    b.click(); out.labels.push(b.textContent); out.x6 = g.magnet; b.click(); out.labels.push(b.textContent); out.back = g.magnet; b.click(); g.setPaused?.(false);
    // (the Workbench remembers the ids of the buttons last pressed, `recent` in localStorage['oarfish.bench'] since 7acc86b: a button's id, not the
    // magnet's strength; everything else in every key, that one's other fields included, must still say nothing of a magnet)
    const without = (k) => { const v = localStorage.getItem(k) || ''; if (k !== 'oarfish.bench') return v; try { const o = JSON.parse(v); delete o.recent; return JSON.stringify(o); } catch { return v; } };
    out.kept = Object.keys(localStorage).filter((k) => /magnet/i.test(k) || /magnet/i.test(without(k)));
    out.recent = (() => { try { return JSON.parse(localStorage.getItem('oarfish.bench') || '{}').recent; } catch { return null; } })();
    g.startRun(4242); out.fresh = { magnet: g.magnet, label: b.textContent, try: g.magnetTry }; return out; });
  check('the magnet\'s strength is read through one hook ({ range, pull }); the Workbench\'s “Disc magnet” goes ×1, ×3, ×6 and round, a stronger one takes a disc from twice the plain range; nothing of it is saved and a new dive is back to ×1',
    JSON.stringify(s.labels) === JSON.stringify(['Disc magnet: ×1', 'Disc magnet: ×3', 'Disc magnet: ×6', 'Disc magnet: ×1']) && s.base.range === 1 && s.x3.range === 3 && s.x6.range === 6 && s.back.range === 1
    && s.wide.taken && s.wide.count === 1 && s.kept.length === 0 && (s.recent || []).every((k) => /^(#[\w-]+|band:\d+|bring:[\w-]+)$/.test(k)) && s.fresh.magnet.range === 1 && s.fresh.label === 'Disc magnet: ×1' && s.fresh.try === 0, JSON.stringify(s));

  // ---- the offering: the discs it pays are thrown up over the rift; a fish that sweeps through them takes them all, one that leaves takes none,
  // and those missed are seen to sink into the rift and are then gone
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG, P = g.DISCS.pay.haul, O = g.DISCS.offering, out = { pay: P };
    const offer = () => { M.fresh(); window.__leaf?.show?.('work'); document.getElementById('dev-mural-haul').click(); g.setPaused?.(false); g.sim(0.2, M.none()); const R = g.world.rift;
      let t = 0; for (; t < 12 && g.run.haul; t += 1 / 30) g.sim(1 / 30, { ...M.none(), dir: { x: R.nx, y: 0, z: R.nz }, amount: 0.7 });
      const L = D.debug.loose.filter((l) => l.offer); return { R, L, t, at: g.rig.joints.map((j) => j.clone()), coat: D.count, over: L.filter((l) => R.in(l.x, l.z) > 0).length }; };
    // swim off at once, back the way it came
    { const o = offer(), seen = new Map(), M2 = g.DISCS.magnet; let sank = 0, took = 0;
      for (const l of o.L) seen.set(l, { from: null, to: null, low: l.y, y0: l.y });
      for (let t = 0; t < O.life + 1; t += 1 / 30) { g.sim(1 / 30, { ...M.none(), dir: { x: -o.R.nx, y: 0, z: -o.R.nz }, amount: 1 });
        for (const [l, r] of seen) { if (!D.debug.loose.includes(l)) continue; r.low = Math.min(r.low, l.y);
          // takeable: within the magnet's reach of the body as it lay when the offering was made, after its wait
          let q = 9; for (const j of o.at.slice(1)) q = Math.min(q, ((l.x - j.x) ** 2 + (l.z - j.z) ** 2) / (M2.range ** 2) + ((l.y - j.y) ** 2) / (M2.high ** 2));
          if (l.wait <= 0 && q < 1) { if (r.from == null) r.from = l.t; r.to = l.t; } } }
      for (const [l, r] of seen) if (r.low < r.y0 - 2.5) sank++;
      const from = [...seen.values()].map((r) => r.from ?? -1), to = [...seen.values()].map((r) => r.to ?? -1);
      out.leave = { n: o.L.length, over: o.over, t: +o.t.toFixed(1), took: D.count - o.coat, left: D.debug.loose.filter((l) => l.offer).length, sank,
        takeable: { first: +Math.min(...from).toFixed(2), allFrom: +Math.max(...from).toFixed(2), allTo: +Math.min(...to).toFixed(2), last: +Math.max(...to).toFixed(2) } }; }
    // sweep through them: steer the head at the nearest one still in the water, up or down to it
    { const o = offer(); let t = 0; for (; t < O.life && D.debug.loose.some((l) => l.offer && l.mode !== 'pull'); t += 1 / 30) {
        const h = g.rig.snout, L = D.debug.loose.filter((l) => l.offer && l.mode !== 'pull'); let n = L[0], best = 1e9; for (const l of L) { const d = Math.hypot(l.x - h.x, l.z - h.z); if (d < best) { best = d; n = l; } }
        const dx = n.x - h.x, dz = n.z - h.z, d = Math.hypot(dx, dz) || 1, dy = n.y - h.y; g.sim(1 / 30, { ...M.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.55, vertical: dy > 0.6 ? 1 : dy < -0.6 ? -1 : 0 }); }
      g.sim(1.2, M.none()); out.sweep = { n: o.L.length, over: o.over, took: D.count - o.coat, t: +t.toFixed(1), left: D.debug.loose.filter((l) => l.offer).length }; }
    return out; });
  check('the offering pays its discs thrown up into the water over the rift; a fish that swims off at once takes none, and they are seen to sink into the rift and are gone; a fish that sweeps through them takes every one, and the coat counts them',
    s.leave.n === s.pay && s.leave.over === s.pay && s.leave.took === 0 && s.leave.left === 0 && s.leave.sank === s.pay && s.sweep.n === s.pay && s.sweep.took === s.pay && s.sweep.left === 0, JSON.stringify(s));

  // ---- nothing paid out is lost to the rift: a Keeper felled at its edge, and a burst thrown right over the rift, end on the coat or lying
  // on the bank within reach of a fish at its usual height
  s = await ev(() => { const g = window.__game, D = g.discs, M = window.MG, R0 = g.DISCS.magnet, out = {};
    const judge = (R) => { const L = D.debug.loose.filter((l) => l.paid); return { coat: D.count, lying: L.length, lost: L.filter((l) => R.in(l.x, l.z) > 0 || l.mode !== 'lie' || l.y - g.world.height(l.x, l.z) > 1.5 + R0.high || l.y < g.world.height(l.x, l.z) - 0.5).map((l) => [+R.in(l.x, l.z).toFixed(1), l.mode, +(l.y - g.world.height(l.x, l.z)).toFixed(1)]) }; };
    { M.fresh(); const R = g.world.rift, k = g.guard.pos || g.guard.debug?.pos || g.world.goal; const ax = k.x - R.x, az = k.z - R.z, a = ax * R.nx + az * R.nz, u = ax * R.tx + az * R.tz;
      // the fish 7 m back from the edge on the bank, opposite where the Keeper stands
      const e = R.mid(u) - R.w(u) - 7, x = R.x + R.tx * u + R.nx * e, z = R.z + R.tz * u + R.nz * e; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), Math.atan2(R.nx, R.nz)); g.snap();
      g.guard.debug.fall(); g.sim(10, M.none()); out.keeper = { at: +R.in(k.x, k.z).toFixed(1), ...judge(R), pay: g.DISCS.pay.keeper, done: g.guard.done }; }
    { M.fresh(); const R = g.world.rift, u = 6, e = R.mid(u) - R.w(u) - 6, x = R.x + R.tx * u + R.nx * e, z = R.z + R.tz * u + R.nz * e; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), Math.atan2(R.nx, R.nz)); g.snap(); g.sim(0.3, M.none());
      const bx = R.x + R.tx * u + R.nx * (R.mid(u) - R.w(u) + 3), bz = R.z + R.tz * u + R.nz * (R.mid(u) - R.w(u) + 3); D.burst(bx, g.world.height(x, z) + 1, bz, 24); g.sim(12, M.none()); out.edge = { at: +R.in(bx, bz).toFixed(1), ...judge(R) }; }
    return out; });
  check('nothing paid out is lost to the rift: a Keeper felled at its edge, and 24 discs burst 3 m in over the rift with the fish on the bank, all end on the coat or lying on the bank within reach',
    s.keeper.done && s.keeper.coat + s.keeper.lying === s.keeper.pay && s.keeper.lost.length === 0 && s.edge.coat + s.edge.lying === 24 && s.edge.lost.length === 0 && s.edge.coat > 0, JSON.stringify(s));
}
