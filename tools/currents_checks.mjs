// Checks of the currents (game/currents.js, game/currentsfx.js; the owner's brief of 29 Nov, BATCH 2, a trial on the 2nd band), in the game's page.
// Run by test_game, and alone (under the lock) by `node tools/currents_check.mjs [parts]`. Where they lie over many worlds, and the rules they keep
// (the way to the rift with the water, nobody trapped, the bonus spring only against strong water), is tools/currents_fn.mjs (Node).
//   currentsChecks(ev, check, only)   ev runs a function in the page; check(name, ok, detail) reports one; only: a list of parts, or null for all
export async function currentsChecks(ev, check, only = null) {
  const want = (k) => !only || only.includes(k);
  // the switch as found, put back at the end: test_game opens with the currents off for its older band-2 checks, and these left them on for every
  // check after them (30 Nov, qa-monuments: with the 2nd band's currents laid round the coiled ancestor, a weak one ran through the spot of feel_checks'
  // "a chasing biter peels off", which was written for still water)
  const found = await ev(() => ({ saved: localStorage.getItem('oarfish.currents'), on: window.__currents ? window.__currents.switch.on : null }));
  try { await body(); } finally {
    await ev((f) => { if (f.saved === null) localStorage.removeItem('oarfish.currents'); else localStorage.setItem('oarfish.currents', f.saved); if (window.__currents && f.on !== null) window.__currents.switch.on = f.on; }, found); }
  async function body() {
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
      const f = cur.plan.field, side = (() => { let best = 0, far = -1; for (let k = 0; k < 16; k++) { const a = (k / 16) * Math.PI * 2, px = sp.x + Math.sin(a) * (sp.r1 + 6), pz = sp.z + Math.cos(a) * (sp.r1 + 6); let m = 99; // (the side of the spring with no weak current near: since the landmarks of 30 Nov the 2nd band's currents are laid round the coiled ancestor, and in world 4242 a weak one ran by the spot east of the spring that this used, louder there than the strong ring)
        for (let r = 0; r <= 10; r += 1) for (let q = 0; q < 12; q++) { const w = f.at(px + Math.sin(q / 12 * 6.283) * r, pz + Math.cos(q / 12 * 6.283) * r); if (w.tier === 'weak' && w.k > 0.02) m = Math.min(m, r); } if (m > far) { far = m; best = a; } } return best; })();
      const farSide = (() => { for (let k = 0; k < 16; k++) { const a = side + (k / 16) * Math.PI * 2, px = sp.x + Math.sin(a) * 60, pz = sp.z + Math.cos(a) * 60; let clear = true; // (far: 60 m from the spring and with no strong water within 24 m, more than the 18 m the gauge listens to: since the landmarks the 'reach' of world 4242 ran 5 m from the point 60 m out on the side chosen above, 30 Nov, qa-monuments)
          for (let r = 0; r <= 24 && clear; r += 1) for (let q = 0; q < 24; q++) { const w = f.at(px + Math.sin(q / 24 * 6.283) * r, pz + Math.cos(q / 24 * 6.283) * r); if (w.tier === 'strong' && w.k > 0.02) { clear = false; break; } } if (clear) return a; } return null; })();
      const at = (segs, d, a = side) => { g.run.segs = segs; g.run.debt.whole = segs; g.buildFish(segs); const x = sp.x + Math.sin(a) * d, z = sp.z + Math.cos(a) * d; T.put(x, g.world.height(x, z) + 3, z, 0); g.sim(0.3, T.none()); return sc.dataset.want || null; };
      out.farSide = farSide === null ? null : +farSide.toFixed(2); out.far = farSide === null ? 'no far spot' : at(10, 60, farSide); out.short = at(cur.plan.wants - 2, sp.r1 + 6); out.long = at(cur.plan.wants + 1, sp.r1 + 6); out.wants = cur.plan.wants; return out; }, setup);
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
      const b = g.foes.bring(x + ax * 5 + az * 2.5, z + az * 5 - ax * 2.5); b.wake = 0; b.cool = 0; let inStrong = 0, gave = 0, held = 0, inEye = 0; const trace = []; // (5 m behind the fish: Currents 2's wider eye puts the fish further in, and from 7 m back the biter lost it before it reached the ring; and 2.5 m to one side, 30 Nov, qa-ride: straight behind it was brought onto the body itself, which lies along that line, and whether it bit in the first tenth of a second (and then chewed, cooled and never chased) rode on how far the body had moved on the band's real-time beat: it bit alone and in test_game here, at 4e5a757 too, and not in qa-monuments' test_game)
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
  // ---- Currents 2: the layout's second pass
  if (want('layout')) {
    s = await ev((setup) => { eval(setup); const C = window.__currents, p = C.cur.plan, x = (p.crossings || []).filter((q) => q.kind !== 'bonus');
      return { form: p.form, proved: p.proved, zones: p.zones.real, withEye: p.zones.n, rides: (p.rides || []).map((r) => `${r.id} ${(r.t / r.still).toFixed(2)}`), cross: x.filter((q) => q.save >= 20).length, strongCross: x.filter((q) => q.tier === 'strong' && q.strongSave >= 20).length,
        strong: p.list.filter((c) => c.tier === 'strong').map((c) => c.id), r0: p.spring?.r0, r1: p.spring?.r1 }; }, setup);
    check('Currents 2: the 2nd band is laid in the full form, proved on the page\'s own grid before it is taken, cut into 5 to 7 zones (the bonus spring\'s eye left out), with a ride to the rift and a crossing from the start that saves 20 m against going round; the bonus spring\'s calm eye is wider (r0 8.5 m)',
      s.form === 'full' && s.proved && s.zones >= 5 && s.zones <= 7 && s.rides.length >= 1 && s.cross >= 1 && s.r0 === 8.5, JSON.stringify(s));
  }
  if (want('eye')) {
    // a long fish (26 segments, and one as long as the spring wants) goes into the calm eye with the oars and a sprint, to the cache, and is let be
    // there 5 s: every joint of its body lies in the calm (under r0 - 1 from the middle), none out in the ring
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const sp = C.cur.plan.spring, out = { r0: sp.r0, calm: sp.r0 - 1 };
      const tryEye = (segs) => { g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = Math.max(g.run.longest, segs); g.buildFish(segs);
        let ax = g.world.wrap(sp.x - g.world.goal.x), az = g.world.wrap(sp.z - g.world.goal.z); const l = Math.hypot(ax, az); ax /= l; az /= l; const x = sp.x + ax * (sp.r1 + 2), z = sp.z + az * (sp.r1 + 2);
        T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-ax, -az)); g.rig.speed = 0;
        for (let t = 0; t < 14; t += 0.1) { g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; const dx = sp.x - g.rig.pos.x, dz = sp.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; if (d < 1) break; g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: true }); }
        g.run.harmony = 0; g.run.drive = 0; g.rig.tempo = 1; g.sim(5, T.none());
        const far = Math.max(...g.rig.joints.map((j) => Math.hypot(g.world.wrap(j.x - sp.x), g.world.wrap(j.z - sp.z)))), head = Math.hypot(g.world.wrap(g.rig.joints[0].x - sp.x), g.world.wrap(g.rig.joints[0].z - sp.z));
        return { segs, length: +g.rig.length.toFixed(2), head: +head.toFixed(2), far: +far.toFixed(2) }; };
      out.wants = tryEye(C.cur.plan.wants); out.long = tryEye(24); out.longer = tryEye(26); return out; }, setup);
    check('Currents 2: the bonus spring\'s calm eye holds a long fish whole: one as long as the spring wants, and one of 24 segments, swum in to the cache with the oars and a sprint and let be 5 s, lie with every joint in the calm (its tail no longer hangs out into the ring)',
      s.wants.far < s.calm && s.long.far < s.calm, JSON.stringify(s));
  }
  if (want('ride')) {
    // the Workbench's "Go to a ride": at the head of the band's best ride; the fish swims the way the water goes (and, out of it, at the rift) at a plain
    // swim: it gets to the rift quicker than a plain swim in still water from the same place
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); window.__leaf?.show?.('work'); document.getElementById('dev-cur-ride').click(); g.setPaused(false); g.run.safe = 0;
      const f = C.cur.plan.field, w = g.world, p0 = { x: g.rig.pos.x, z: g.rig.pos.z }, rift = () => w.rift.in(g.rig.pos.x, g.rig.pos.z) > -4 || Math.hypot(w.wrap(g.rig.pos.x - w.goal.x), w.wrap(g.rig.pos.z - w.goal.z)) < 20;
      // the nearest point of the rift (or the keeper's ground) in still water, from the ride's head
      let best = Infinity; for (let u = -w.rift.half; u <= w.rift.half; u += 1) { const x = w.rift.x + w.rift.tx * u, z = w.rift.z + w.rift.tz * u; best = Math.min(best, Math.hypot(w.wrap(x - p0.x), w.wrap(z - p0.z)) - Math.max(0, (w.rift.w?.(u) || 0)) - 4); }
      best = Math.min(best, Math.hypot(w.wrap(w.goal.x - p0.x), w.wrap(w.goal.z - p0.z)) - 20);
      let t = 0; for (; t < 40 && !rift(); t += 0.1) { const q = f.at(g.rig.pos.x, g.rig.pos.z); let dx, dz; if (q.k > 0.1) { dx = q.x / q.speed; dz = q.z / q.speed; } else { dx = w.wrap(w.goal.x - g.rig.pos.x); dz = w.wrap(w.goal.z - g.rig.pos.z); const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; }
        g.run.safe = 0; g.sim(0.1, { ...T.none(), dir: { x: dx, y: 0, z: dz } }); }
      return { ride: C.cur.plan.rides?.[0]?.id, t: +t.toFixed(1), still: +(best / 3.3).toFixed(1), got: rift() }; }, setup);
    check('Currents 2: a ride carries the fish to the rift quicker than swimming: from the Workbench\'s "Go to a ride", swimming the way the water goes, the rift is reached sooner than a plain swim in still water would reach it from there',
      s.got && s.t < s.still, JSON.stringify(s));
  }
  if (want('cross')) {
    // the strong reach (or the bonus spring's tail when the band has no reach): across its middle at a right angle, aiming at the point straight across.
    // What the water does there: at a plain swim (any length) the fish is swept far down it; with the oars and a sprint it holds its line, at a dive's
    // starting length (10 segments) as well as at the length it wants: crossing asks for speed, and length only for headway against it (the climb, below)
    s = await ev((setup) => { const g = window.__game, C = window.__currents, T = window.T; eval(setup); const p = C.cur.plan, c = p.list.find((q) => q.id === 'reach') || p.list.find((q) => q.id === 'tail'), out = { id: c?.id, wants: p.wants };
      if (!c) return out; const f = p.field, i = Math.floor(c.pts.length / 2), [ax, az] = c.pts[i - 1], [bx, bz] = c.pts[i], mx = (ax + bx) / 2, mz = (az + bz) / 2, w0 = f.at(mx, mz), ux = w0.x / w0.speed, uz = w0.z / w0.speed, nx = uz, nz = -ux, off = c.half + 5; // (the water's own way there)
      const go = (segs, oars) => { g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = Math.max(g.run.longest, segs); g.buildFish(segs); const x = mx + nx * off, z = mz + nz * off, tx = mx - nx * off, tz = mz - nz * off;
        T.put(x, g.world.height(x, z) + 3, z, Math.atan2(-nx, -nz)); g.rig.speed = 0; let t = 0, most = 0; // most: the farthest down it the head was carried on the way (a plain swim gets across, far down, and then swims back up the bank)
        for (; t < 10; t += 0.1) { most = Math.max(most, g.world.wrap(g.rig.pos.x - mx) * ux + g.world.wrap(g.rig.pos.z - mz) * uz); g.run.safe = 0; if (oars) { g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; } else { g.run.harmony = 0; g.run.drive = 0; g.rig.tempo = 1; }
          const dx = g.world.wrap(tx - g.rig.pos.x), dz = g.world.wrap(tz - g.rig.pos.z), d = Math.hypot(dx, dz) || 1; if (d < 1.5) break; if ((g.world.wrap(g.rig.pos.x - mx) * nx + g.world.wrap(g.rig.pos.z - mz) * nz) < -off) break; g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: oars }); }
        const down = g.world.wrap(g.rig.pos.x - mx) * ux + g.world.wrap(g.rig.pos.z - mz) * uz, across = -(g.world.wrap(g.rig.pos.x - mx) * nx + g.world.wrap(g.rig.pos.z - mz) * nz);
        return { segs, oars, t: +t.toFixed(1), down: +Math.max(most, down).toFixed(1), across: +across.toFixed(1) }; };
      out.plainLong = go(p.wants + 2, false); out.plainShort = go(10, false); out.oarsShort = go(10, true); out.oarsLong = go(p.wants + 2, true);
      // and up it: from 4 m above its mouth, the oars and a sprint, 4 s against the water: the length it wants gains ground, 10 segments is carried down
      // (steered straight up the water where the head is, each step; how far up it got is read off the current's own length, metres from its head)
      const up = (segs) => { g.run.segs = segs; g.run.debt.whole = segs; g.buildFish(segs); const q0 = f.at(mx, mz), a0 = q0.along;
        T.put(mx, g.world.height(mx, mz) + 3, mz, Math.atan2(-ux, -uz)); g.rig.speed = 0; let a1 = a0;
        for (let t = 0; t < 4; t += 0.1) { g.run.safe = 0; g.run.harmony = 5; g.run.drive = 8; g.rig.tempo = 2.15; const q = f.at(g.rig.pos.x, g.rig.pos.z); if (q.c === c && q.k > 0.3) a1 = q.along;
          const dx = q.c === c && q.speed > 0.5 ? -q.x / q.speed : -ux, dz = q.c === c && q.speed > 0.5 ? -q.z / q.speed : -uz; g.sim(0.1, { ...T.none(), dir: { x: dx, y: 0, z: dz }, sprint: true }); }
        return +(a0 - a1).toFixed(1); };
      out.climbLong = up(p.wants + 2); out.climbShort = up(10); g.run.harmony = 0; g.run.drive = 0; g.rig.tempo = 1; return out; }, setup);
    check('Currents 2: across strong water (the strong reach): at a plain swim the fish is swept more than 15 m down it on the way, long or short; with the oars and a sprint it crosses nearly straight (under 6 m), at 10 segments too; up it, with the oars and a sprint, a body as long as it wants gains ground and one of 10 segments is carried back',
      s.plainLong && s.plainLong.down > 15 && s.plainShort.down > 15 && s.oarsShort.down < 6 && s.oarsLong.down < 6 && s.climbLong > 0 && s.climbShort < 0, JSON.stringify(s));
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
}
