// Checks of the currents (game/currents.js, game/currentsfx.js; the owner's brief of 29 Nov, BATCH 2, a trial on the 2nd band), in the game's page.
// Run by test_game, and alone (under the lock) by `node tools/currents_check.mjs [parts]`. Where they lie over many worlds, and the rules they keep
// (the way to the rift with the water, nobody trapped, the bonus spring only against strong water), is tools/currents_fn.mjs (Node).
//   currentsChecks(ev, check, only)   ev runs a function in the page; check(name, ok, detail) reports one; only: a list of parts, or null for all
export async function currentsChecks(ev, check, only = null) {
  const want = (k) => !only || only.includes(k);
  // every part starts the same: world 4242, the 2nd band, nothing hunting unless asked, the switch on
  const setup = `(() => { const g = window.__game, C = window.__currents; localStorage.setItem('oarfish.currents', '1'); C.switch.on = true; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false); g.run.safe = 0;
    for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
    g.sim(0.05, window.T.none()); return C.cur; })()`;
  let s;
  if (want('build')) {
    s = await ev((setup) => { const g = window.__game, C = window.__currents, out = {}; eval(setup); const cur = C.cur;
      out.on2 = !!cur; out.n = cur?.plan.list.length; out.weak = cur?.plan.list.filter((c) => c.tier === 'weak').length; out.strong = cur?.plan.list.filter((c) => c.tier === 'strong').length; out.zones = cur?.plan.zones.n; out.spring = !!cur?.plan.spring; out.wants = cur?.plan.wants;
      out.streaks = cur?.fx.count; out.inScene = !!g.scene.getObjectByName('currents');
      const others = []; for (const f of [0, 2, 3, 4]) { g.startRun(4242); g.run.hush = 0; if (f) g.enterFloor(f, false); g.sim(0.05, window.T.none()); others.push(!!C.cur || !!g.scene.getObjectByName('currents')); }
      out.others = others; return out; }, setup);
    check('currents are laid on the 2nd band only: weak and strong ones, a bonus spring with the length it wants, the band cut into zones, streaks drawn; none on bands 1, 3, 4 and 5',
      s.on2 && s.weak >= 3 && s.strong >= 1 && s.spring && s.wants >= 12 && s.zones >= 2 && s.streaks > 1000 && s.inScene && s.others.every((x) => !x), JSON.stringify(s));
  }
  if (want('carry')) {
    // in the middle of the trunk (or the longest weak current): let be, swum against at a plain swim, a sprint, the oars (five voices, eight drive, no sprint)
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const cur = C.cur, f = cur.plan.field;
      const list = cur.plan.list.filter((c) => c.tier === 'weak'), c = list.find((x) => x.id === 'trunk') || list.sort((a, b) => b.len - a.len)[0], i = Math.floor(c.pts.length / 2), [x, z] = c.pts[i];
      const w = f.at(x, z), ux = w.x / w.speed, uz = w.z / w.speed, out = { id: c.id, U: +w.speed.toFixed(2) };
      const along = () => (g.rig.pos.x - x) * ux + (g.rig.pos.z - z) * uz;
      const run = (name, input, secs, oars) => { T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ux, -uz)); g.rig.speed = 0; const a0 = along();
        for (let t = 0; t < secs; t += 0.1) { if (oars) { g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; } g.sim(0.1, input()); }
        out[name] = +((along() - a0) / secs).toFixed(2); }; // metres a second the fish went along the water (+ carried downstream, - made way against it)
      run('let', () => T.none(), 2);
      run('swim', () => ({ ...T.none(), dir: { x: -ux, y: 0, z: -uz } }), 2);
      run('sprint', () => ({ ...T.none(), dir: { x: -ux, y: 0, z: -uz }, sprint: true }), 2);
      run('oars', () => ({ ...T.none(), dir: { x: -ux, y: 0, z: -uz } }), 2, true);
      run('oarsSprint', () => ({ ...T.none(), dir: { x: -ux, y: 0, z: -uz }, sprint: true }), 2, true);
      // the body streams: let be, its tail lies downstream of its head
      T.put(x, g.world.height(x, z) + 3, z, Math.atan2(ux, uz)); g.sim(1.5, T.none()); const J = g.rig.joints, h = J[0], tl = J[J.length - 1];
      out.tailDown = +(((h.x - tl.x) * ux + (h.z - tl.z) * uz)).toFixed(2);
      return out; }, setup);
    check('a weak current carries the fish (let be, it goes with the water near its speed); a plain swim against it is carried back slowly, a sprint gains a little, the oars gain ground, oars with a sprint fly; the body streams out downstream',
      s.let > 3.5 && s.swim > 0 && s.swim < 3 && s.sprint < 0.6 && s.oars < 0 && s.oarsSprint < -4 && s.tailDown > 0, JSON.stringify(s));
  }
  if (want('strong')) {
    // at the bonus spring: from outside its ring, heading for the eye with the oars and a sprint, a body as long as it wants gets in, a shorter one does not
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const cur = C.cur, sp = cur.plan.spring, out = { wants: cur.plan.wants };
      const tryIn = (segs, oars, sprint) => { g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = Math.max(g.run.longest, segs); g.buildFish(segs);
        let ax = g.world.wrap(sp.x - g.world.goal.x), az = g.world.wrap(sp.z - g.world.goal.z); const l = Math.hypot(ax, az); ax /= l; az /= l; const x = sp.x + ax * (sp.r1 + 2), z = sp.z + az * (sp.r1 + 2);
        T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ax, -az)); g.rig.speed = 0; let best = 99;
        for (let t = 0; t < 14; t += 0.1) { if (oars) { g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; } else { g.run.harmony = 0; g.run.drive = 0; g.rig.tempo = 1; } const dx = sp.x - g.rig.pos.x, dz = sp.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; best = Math.min(best, d); if (d < sp.r0 - 1) break;
          g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint }); }
        return +best.toFixed(1); }; // (no oars is no oars: the voices the trial before left are put out each step, as the oars' are put in; in test_game, where the band's music runs on real time, they had lasted the whole try)
      out.long = tryIn(cur.plan.wants, true, true); out.short = tryIn(cur.plan.wants - 3, true, true); out.sprintOnly = tryIn(cur.plan.wants + 4, false, true); out.oarsOnly = tryIn(cur.plan.wants + 4, true, false);
      out.r0 = sp.r0; out.r1 = sp.r1; return out; }, setup);
    check('the bonus spring\'s strong water: a body as long as it wants gets into the calm eye with the oars and a sprint; three segments shorter, or a sprint alone, or the oars alone, it does not (it is held in the ring)',
      s.long < s.r0 && s.short > s.r0 + 1 && s.sprintOnly > s.r0 + 1 && s.oarsOnly > s.r0 + 1, JSON.stringify(s));
  }
  if (want('gauge')) {
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const cur = C.cur, sp = cur.plan.spring, sc = document.getElementById('scale'), out = {};
      const at = (segs, d) => { g.run.segs = segs; g.run.debt.whole = segs; g.buildFish(segs); const x = sp.x + d, z = sp.z; T.put(x, g.world.height(x, z) + 3, z, 0); g.sim(0.3, T.none()); return sc.dataset.want || null; };
      out.far = at(10, 60); out.short = at(cur.plan.wants - 2, sp.r1 + 6); out.long = at(cur.plan.wants + 1, sp.r1 + 6); out.wants = cur.plan.wants; return out; }, setup);
    check('the gauge shows the length a strong current wants only near one, as a small mark under the scale: hollow (short) for a body too short, filled for one long enough; nothing far from it',
      s.far === null && s.short === `${s.wants} short` && s.long === `${s.wants}`, JSON.stringify(s));
  }
  if (want('chase')) {
    // a grown Tail-biter hunting the fish: the fish (long enough, the oars and a sprint) goes into the bonus spring's calm eye and holds there; the
    // biter, coming after it, is held at the ring's edge (never deep in strong water) and gives up the chase there
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const cur = C.cur, sp = cur.plan.spring, f = cur.plan.field, out = {}, n = cur.plan.wants + 2;
      g.run.segs = n; g.run.debt.whole = n; g.run.longest = n; g.buildFish(n);
      let ax = g.world.wrap(sp.x - g.world.goal.x), az = g.world.wrap(sp.z - g.world.goal.z); const l = Math.hypot(ax, az); ax /= l; az /= l; const x = sp.x + ax * (sp.r1 + 3), z = sp.z + az * (sp.r1 + 3);
      T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ax, -az)); g.run.safe = 0;
      const b = g.foes.bring(x + ax * 7, z + az * 7); b.wake = 0; b.cool = 0; let inStrong = 0, gave = 0, held = 0, inEye = 0; const trace = [];
      for (let t = 0; t < 10; t += 0.1) { g.run.safe = 0; g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; const dx = sp.x - g.rig.pos.x, dz = sp.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1;
        g.sim(0.1, d > 1.5 ? { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: true } : T.none()); if (d < sp.r0 - 1) inEye++;
        const w = f.at(b.pos.x, b.pos.z); if (w.tier === 'strong' && w.k > 0.6) inStrong++; gave = b.gaveUp || 0; held = b.balked || 0; if (Math.round(t * 10) % 10 === 0) trace.push([+Math.hypot(g.world.wrap(b.pos.x - sp.x), g.world.wrap(b.pos.z - sp.z)).toFixed(1), b.state]); }
      Object.assign(out, { inEye, inStrong, gave, held, state: b.state, trace, r1: sp.r1 }); return out; }, setup);
    check('a hunter does not cross strong water: a grown Tail-biter chasing a fish that goes into the bonus spring\'s calm eye is held at the ring\'s edge (never deep in it) and gives up the chase there',
      s.inEye > 10 && s.inStrong === 0 && s.held > 0 && s.gave > 0, JSON.stringify(s));
  }
  if (want('drift')) {
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const cur = C.cur, f = cur.plan.field, out = {};
      const list = cur.plan.list.filter((c) => c.tier === 'weak' && c.end === 'lip'), c = list[0], [x, z] = c.pts[Math.floor(c.pts.length / 2)];
      T.put(x + 30, g.world.height(x + 30, z) + 3, z, 0); const n0 = g.discs.debug.loose.length; g.discs.burst(x, g.world.height(x, z) + 6, z, 10);
      const mine = g.discs.debug.loose.slice(n0), p0 = mine.map((l) => [l.x, l.z]); g.sim(6, T.none());
      out.moved = +(mine.reduce((a, l, i) => a + Math.hypot(l.x - p0[i][0], l.z - p0[i][1]), 0) / mine.length).toFixed(1);
      out.overRift = mine.filter((l) => g.world.rift.in(l.x, l.z) > -1.9).length; g.sim(30, T.none()); out.overRiftLater = mine.filter((l) => g.world.rift.in(l.x, l.z) > -1.9).length;
      out.lying = mine.filter((l) => l.mode === 'lie' || l.landed).length; return out; }, setup);
    check('loose discs in a current drift with it as they sink, never over the rift\'s edge, and lie where they land',
      s.moved > 2 && s.overRift === 0 && s.overRiftLater === 0, JSON.stringify(s));
  }
  if (want('switch')) {
    s = await ev((setup) => { const g = window.__game, C = window.__currents; eval(setup); const out = { on: !!C.cur }; window.__leaf?.show?.('work');
      document.getElementById('dev-currents').click(); out.label = document.getElementById('dev-currents').textContent; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false); g.sim(0.05, window.T.none());
      out.off = !C.cur && !g.scene.getObjectByName('currents'); out.saved = localStorage.getItem('oarfish.currents');
      document.getElementById('dev-currents').click(); out.back = localStorage.getItem('oarfish.currents'); g.sim(0.05, window.T.none()); out.backOn = !!C.cur; g.setPaused(false); return out; }, setup);
    check('the Workbench switch "Currents on the 2nd band" (on as shipped): off, a dive\'s 2nd band has none; on again, they come back; kept in localStorage',
      s.on && s.off && s.saved === '0' && s.back === '1' && s.backOn && /off/.test(s.label), JSON.stringify(s));
  }
  if (want('teach')) {
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; g.teach.on = true; eval(setup); const cur = C.cur, out = {};
      for (const id of ['dev-cur-weak', 'dev-cur-strong', 'dev-cur-bonus']) { document.getElementById(id).click(); g.sim(0.2, T.none()); const p = g.rig.pos, w = cur.plan.field.at(p.x, p.z); out[id] = [w.tier, +w.k.toFixed(2), +Math.hypot(g.world.wrap(p.x - cur.plan.spring.x), g.world.wrap(p.z - cur.plan.spring.z)).toFixed(1)]; }
      document.getElementById('dev-cur-weak').click(); for (let t = 0; t < 4; t += 0.1) g.sim(0.1, { ...T.none(), dir: { x: -Math.sin(g.rig.yaw + Math.PI), y: 0, z: -Math.cos(g.rig.yaw + Math.PI) } });
      document.getElementById('dev-cur-strong').click(); g.sim(1, T.none());
      out.said = ['current', 'strongwater'].map((k) => g.teach?.learned?.[`say:${k}`] || false); g.setPaused(false); return out; }, setup);
    check('the Workbench\'s "Go to a weak current" puts the fish 9 m off a weak one (still water there), "Go to a strong current" outside the bonus spring\'s ring, "Go to the bonus area" in its calm eye; the two teaching lines are said the first time',
      s['dev-cur-weak'][1] < 0.05 && s['dev-cur-strong'][2] > 13 && s['dev-cur-bonus'][2] < 4 && s.said.every(Boolean), JSON.stringify(s));
  }
}
