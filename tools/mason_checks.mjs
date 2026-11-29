// Checks of the Mason (mason.js, masonrig.js; the Workbench's Fight the Mason, a spare one beside the first band's own: his checks in place are tools/swap_checks.mjs), in the game's page. Run by test_boss, and alone (under the lock) by
// `node tools/mason_check.mjs`. The fight's numbers over whole fights are tools/rate_mason.mjs (Node).
//   masonChecks(ev, check)   ev runs a function in the page; check(name, ok, detail) reports one. The page needs window.T (none), as every suite makes it.
export async function masonChecks(ev, check) {
  let s;
  await ev(() => { const g = window.__game;
    window.MZ = {
      // a fresh dive, the band's hunters and hooks out of the way, nothing that takes a bite for the fish (the favour, the Cap), the Mason built
      fresh(segs = 16, press = 'dev-mason') { g.startRun(4242); g.run.hush = 0; g.run.favour = false; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.dropShells();
        for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
        g.sim(0.05, window.T.none()); document.getElementById(press).click(); g.run.safe = 0; g.sim(0.05, window.T.none()); return window.__mason.mason; },
      // the fish's head put at a point, the way `a` points, at the jar's height
      put(x, z, a, lift = 1.6) { g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + lift, z), a); g.snap(); },
      hold(v) { const T = window.T.none(); return { ...T, vertical: v, dir: null }; },
      toward(p, amount = 1) { const r = g.rig, dx = p.x - r.pos.x, dz = p.z - r.pos.z, d = Math.hypot(dx, dz) || 1, v = Math.max(-1, Math.min(1, (g.world.height(r.pos.x, r.pos.z) + 1.6 - r.pos.y) * 1.2)); return { ...window.T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount, vertical: v }; },
    }; });

  // ---- the Workbench builds a spare one beside the band's keeper (on the first band, the band's own Mason) and takes him away again; the band's keeper, its rift and its seal untouched
  s = await ev(() => { const g = window.__game, out = {}; g.startRun(4242); g.sim(0.1, window.T.none()); const G = g.guard, kp = G.pos.clone(), solids = g.world.solids.length, kids = g.scene.children.length;
    document.getElementById('dev-mason').click(); g.sim(0.2, window.T.none()); const M = window.__mason.mason; out.built = !!M; out.guardSame = g.guard === G && !G.done && G.pos.distanceTo(kp) < 3; out.solids = g.world.solids.length === solids;
    if (M) { const W = M.plan, r = g.world.rift, kg = g.world.keeperGround; out.fromKeeper = +Math.hypot(W.x - kg.x, W.z - kg.z).toFixed(1); out.inRift = +r.in(W.x, W.z).toFixed(1); out.refuges = W.refuges.length; out.den = W.den.length;
      out.fishFacing = +Math.hypot(g.rig.pos.x - (M.worldPos.x), g.rig.pos.z - M.worldPos.z).toFixed(1); out.stone = !!window.__mason.stone; }
    document.getElementById('dev-mason').click(); g.sim(0.1, window.T.none()); out.gone = !window.__mason.mason && g.scene.children.length === kids;
    document.getElementById('dev-mason').click(); g.sim(0.1, window.T.none()); g.startRun(4243); g.sim(0.1, window.T.none()); out.newDive = !window.__mason.mason; return out; });
  check('the Workbench\'s Fight the Mason builds his den (drums), his ground (three spare jars and two drum stacks) and his stone on clear seabed, 40 m or more from the band\'s keeper\'s ground and out of the rift, with the fish put 14 m off facing him; the band\'s keeper is the same and standing, nothing of the world\'s is moved; a second press takes it all away, and so does a new dive',
    s.built && s.guardSame && s.solids && s.fromKeeper >= 40 && s.inRift < -15 && s.refuges === 5 && s.den >= 7 && s.stone && Math.abs(s.fishFacing - 14) < 1 && s.gone && s.newDive, JSON.stringify(s));

  // ---- the bounce: a dash at the jar rings it and does nothing to it; the fish is turned away and dazed; he bites from the jar's mouth; the line is said
  s = await ev(() => { const g = window.__game, Z = window.MZ, out = {}; const M = Z.fresh(16), S = M.state, J = M.debug.jar(), at = J.a.clone().lerp(J.b, 0.5);
    const a = Math.atan2(at.x - g.rig.pos.x, at.z - g.rig.pos.z); Z.put(at.x - Math.sin(a) * 3.2, at.z - Math.cos(a) * 3.2, a); const segs = g.run.segs;
    let bounced = false; for (let t = 0; t < 0.6 && !bounced; t += 1 / 60) { g.sim(1 / 60, { ...Z.toward(at), dashNow: t < 0.02 }); bounced = S.bounces > 0; }
    out.bounced = bounced; out.daze = +window.__mason.daze.toFixed(2); out.hp = S.hp; out.squeeze = S.squeeze; out.stage = S.stage; out.narrow = +S.narrow.toFixed(2);
    const away = Math.cos(g.rig.yaw - a); for (let t = 0; t < 1; t += 1 / 60) g.sim(1 / 60, window.T.none()); out.turned = +away.toFixed(2); out.lost = segs - g.run.segs; out.mouth = S.byKind.mouth || 0; out.said = window.__mason.said('mason-bounce'); out.armour = S.armour; return out; });
  check('ramming his jar only rings it: a dash at it bounces (the jar unharmed, no hurt to him, no crack), the fish is turned away from him and dazed for a moment, his eyes narrow, he bites one segment from the jar\'s mouth, and the line "Ramming his jar only rings it" is said',
    s.bounced && s.daze > 0.3 && s.hp === 3 && s.squeeze === 0 && s.stage === 0 && s.narrow > 0.5 && s.turned < -0.3 && s.lost === 1 && s.mouth === 1 && s.said && s.armour === 'jar', JSON.stringify(s));

  // ---- the coil: the wrap key held round the jar (the game's own assist) squeezes it; the jar cracks in three stages in order, each with its event,
  // and breaks; meanwhile his arms bite, each told first (raised and aimed at least 0.6 s before it lands)
  s = await ev(() => { const g = window.__game, Z = window.MZ, out = { stages: [], tells: 0, bites: 0 }; const M = Z.fresh(16), S = M.state, ring = () => M.ring;
    const r0 = ring(); Z.put(r0.x + Math.sin(M.plan.face) * 3, r0.z + Math.cos(M.plan.face) * 3, M.plan.face + Math.PI + 1.2);
    let t = 0, tellAt = -1, gap = []; for (; t < 40 && S.armour === 'jar'; t += 1 / 30) { const r = ring(); const d = Math.hypot(g.rig.snout.x - r.x, g.rig.snout.z - r.z);
      g.sim(1 / 30, d > 2.5 ? Z.toward(r, 0.7) : { ...window.T.none(), coil: 1, vertical: Math.max(-1, Math.min(1, (g.world.height(g.rig.pos.x, g.rig.pos.z) + 1.6 - g.rig.pos.y) * 1.2)) });
      if (S.stage > out.stages.length) out.stages.push(+t.toFixed(1)); if (S.arm && S.arm.phase === 'tell' && tellAt < 0) tellAt = t; if (S.arm && S.arm.phase === 'strike' && tellAt >= 0) { gap.push(+(t - tellAt).toFixed(2)); tellAt = -1; } }
    out.t = +t.toFixed(1); out.armour = S.armour; out.state = S.state; out.bites = S.byKind.arm || 0; out.gap = gap; out.cracks = S.log.filter((e) => e.kind === 'crack').map((e) => e.stage).join(); out.said = window.__mason.said('mason-coil'); out.segs = g.run.segs; return out; });
  check('coiling round his jar squeezes it: with the wrap key held round it (the game\'s own assist) the jar cracks in three stages, in order, and breaks, and he is bare; his arms bite meanwhile, each one raised and aimed at least 0.6 s before it lands; the coil\'s line is said',
    s.armour === 'none' && s.cracks === '1,2,3' && s.stages.length === 3 && s.gap.length > 0 && s.gap.every((x) => x >= 0.6) && s.said && s.t < 40, JSON.stringify(s));

  // ---- bare, he runs for the next shell; a ram on him on the way hurts him (once a run), and the run's line is said; he gets into the shell, whole again
  s = await ev(() => { const g = window.__game, Z = window.MZ, out = {}; const M = Z.fresh(16, 'dev-mason-naked'), S = M.state; out.state = S.state; out.to = S.refuge && S.refuge.kind;
    let t = 0; while (t < 0.5) { g.sim(1 / 30, window.T.none()); t += 1 / 30; }
    const c = M.debug.crown(); const a = Math.atan2(c.x - g.rig.pos.x, c.z - g.rig.pos.z); Z.put(c.x - Math.sin(a) * 2.6, c.z - Math.cos(a) * 2.6, a);
    for (let k = 0; k < 40 && S.hp === 3; k++) { const cc = M.debug.crown(); g.sim(1 / 30, { ...Z.toward(cc), dashNow: k === 0 || k === 20 }); out.said ||= window.__mason.said('mason-naked'); }
    out.hp = S.hp; out.said = window.__mason.said('mason-naked');
    const c2 = M.debug.crown(); Z.put(c2.x - 2, c2.z, Math.PI / 2); for (let k = 0; k < 15; k++) g.sim(1 / 30, { ...Z.toward(M.debug.crown()), dashNow: k === 0 }); out.hp2 = S.hp; // (a second ram in the same run: nothing)
    Z.put(M.worldPos.x + 20, M.worldPos.z + 20, 0); for (t = 0; t < 12 && S.armour === 'none'; t += 1 / 30) { g.sim(1 / 30, window.T.none()); out.said ||= window.__mason.said('mason-naked'); } out.armour = S.armour; out.used = M.plan.refuges.filter((r) => r.used).length; return out; });
  check('bare, he runs for the nearest spare jar; a ram on him on the way hurts him (three hurts to two), a second ram in the same run does nothing, the run\'s line is said, and he gets into the spare jar (it is used up) and is whole again',
    s.state === 'run' && s.to === 'jar' && s.hp === 2 && s.hp2 === 2 && s.said && s.armour === 'jar' && s.used === 1, JSON.stringify(s));

  // ---- phase two: two drums for shields; a shard thrown with a wind-up of at least 0.6 s (his skin dark, his arm up), aimed where the fish was: a fish
  // that stays put is hit for one segment, a fish that swims off sideways once the wind-up shows is not; a coil held round him takes the shields off
  s = await ev(() => { const g = window.__game, Z = window.MZ, out = {}; const M = Z.fresh(16, 'dev-mason-two'), S = M.state; out.armour = S.armour; out.shields = S.shields; out.said = window.__mason.said('mason-shields');
    const try1 = (dodge) => { const c = M.debug.crown(), a = M.plan.face; Z.put(c.x + Math.sin(a) * 8, c.z + Math.cos(a) * 8, a + Math.PI); S.throwT = 0.05; S.arm = null; S.cool = 99; const segs = g.run.segs; let windT = -1, shotT = -1;
      for (let t = 0; t < 4; t += 1 / 30) { if (S.wind && windT < 0) windT = t; if (S.shot && shotT < 0) shotT = t;
        g.sim(1 / 30, dodge && windT >= 0 && t - windT > 0.3 ? { ...window.T.none(), dir: { x: Math.cos(a), y: 0, z: -Math.sin(a) }, amount: 1, sprint: true, vertical: 0 } : Z.hold(0)); if (shotT >= 0 && !S.shot) break; }
      return { wind: +(shotT - windT).toFixed(2), lost: segs - g.run.segs }; };
    out.still = try1(false); out.dodge = try1(true);
    S.cool = 99; S.throwT = 99; const r0 = M.ring; Z.put(r0.x + 2.5, r0.z, -Math.PI / 2); let t = 0;
    for (; t < 20 && S.armour === 'shields'; t += 1 / 30) { const r = M.ring || r0, d = Math.hypot(g.rig.snout.x - r.x, g.rig.snout.z - r.z); S.throwT = 99; g.sim(1 / 30, d > 2.5 ? Z.toward(r, 0.7) : { ...window.T.none(), coil: 1, vertical: 0 }); }
    out.off = S.log.filter((e) => e.kind === 'shieldoff').length; out.after = S.armour; out.t = +t.toFixed(1); return out; });
  check('phase two: he holds two drums as shields (its line said), throws a shard with a wind-up of at least 0.6 s, aimed where the fish was: a fish that stays put loses one segment, one that swims off sideways once the wind-up shows loses none; a coil held round him takes both shields off and he is bare',
    s.armour === 'shields' && s.shields === 2 && s.said && s.still.wind >= 0.6 && s.still.lost === 1 && s.dodge.wind >= 0.6 && s.dodge.lost === 0 && s.off === 2 && s.after === 'none', JSON.stringify(s));

  // ---- a short fish's way in: 7 segments (too short to coil round his jar: its line said by him), a tail shed by him draws him half out of the jar, and a ram on him then hurts him
  s = await ev(() => { const g = window.__game, Z = window.MZ, out = {}; const M = Z.fresh(7), S = M.state; out.can = M.ring.can;
    const c = M.debug.crown(), a = M.plan.face; Z.put(c.x + Math.sin(a) * 6, c.z + Math.cos(a) * 6, a + Math.PI); for (let t = 0; t < 7; t += 1 / 30) g.sim(1 / 30, Z.hold(0)); out.saidShort = window.__mason.said('mason-short');
    S.cool = 99; Z.put(c.x + Math.sin(a) * 4.3, c.z + Math.cos(a) * 4.3, a); g.shed(); out.segs = g.run.segs; out.shedN = g.shedN(); let t = 0; for (; t < 6 && S.state !== 'half'; t += 1 / 30) { S.cool = 99; g.sim(1 / 30, Z.hold(0)); } for (let k = 0; k < 20; k++) { S.cool = 99; g.sim(1 / 30, Z.hold(0)); }
    out.half = S.state; out.out = +S.outK.toFixed(2); const h = M.debug.head(), b = Math.atan2(h.x - g.rig.pos.x, h.z - g.rig.pos.z); Z.put(h.x - Math.sin(b) * 2.6, h.z - Math.cos(b) * 2.6, b);
    for (let k = 0; k < 20 && S.hp === 3; k++) { S.cool = 99; g.sim(1 / 30, { ...Z.toward(M.debug.head()), dashNow: k === 0 }); } out.hp = S.hp; out.armour = S.armour; return out; });
  check('a fish of 7 segments (too short to coil round the jar) is told the bait; a tail shed by him draws him half out of his jar, and a ram on him then hurts him and knocks the jar off',
    s.can === false && s.saidShort && s.segs === 7 - s.shedN && s.half === 'half' && s.out > 0.8 && s.hp === 2 && s.armour === 'none', JSON.stringify(s));

  // ---- the bribe: Go to the Mason with 40 discs, the chip says "bribe the Mason", a press pays exactly 40; he comes over, takes them, goes back into his den and settles; done, not beaten
  s = await ev(() => { const g = window.__game, out = {}; g.startRun(4242); g.run.hush = 0; g.sim(0.05, window.T.none()); document.getElementById('dev-mason-stone').click(); g.sim(0.1, window.T.none()); const M = window.__mason.mason, st = window.__mason.stone;
    const before = g.discs.count, P = st.plan; let o = null; for (let t = 0; t < 6 && !(o = g.interactOffer()); t += 1 / 30) g.sim(1 / 30, { ...window.T.none(), dir: { x: Math.sin(P.yaw), y: 0, z: Math.cos(P.yaw) }, amount: 0.5 });
    out.verb = o && o.verb; g.interact(); for (let t = 0; t < 2; t += 1 / 30) g.sim(1 / 30, window.T.none()); out.paid = before - g.discs.count; out.bribed = M.bribed; out.done = M.done; out.beaten = M.beaten;
    const states = new Set(); for (let t = 0; t < 30 && M.state.state !== 'settled'; t += 1 / 30) { g.sim(1 / 30, window.T.none()); states.add(M.state.state); } out.states = [...states].join(); out.settled = M.state.state === 'settled';
    out.home = +Math.hypot(M.pos.x - M.plan.x, M.pos.z - M.plan.z).toFixed(2); out.said = window.__mason.said('mason-paid') || window.__mason.said('mason-stone'); return out; });
  check('the bribe: at his stone the chip says "bribe the Mason", a press pays exactly 40 discs, and he comes over, takes them up, goes back into his den and settles; he is done (the way open) and not beaten',
    s.verb === 'bribe the Mason' && s.paid === 40 && s.bribed && s.done && !s.beaten && s.settled && s.home < 0.8 && /take/.test(s.states) && /aside/.test(s.states), JSON.stringify(s));

  // ---- beaten: a keeper's discs and a shell; his instrument sits in with the band near him, and is heard from afar
  s = await ev(() => { const g = window.__game, Z = window.MZ, out = {}; const M = Z.fresh(16); const cast = g.castNear(); out.cast = cast.mason || 0; const far = g.keeperAt(); out.far = far && far.id;
    const shells = g.field.items.filter((i) => !i.taken).length; M.debug.fall(); g.sim(0.5, window.T.none());
    out.down = M.beaten && M.state.state === 'down'; out.shells = g.field.items.filter((i) => !i.taken).length - shells; out.said = window.__mason.said('mason-down'); out.castAfter = g.castNear().mason || 0; return out; });
  check('his clay pots sit in with the band near him and are what the band carries from afar while he stands; beaten, he lies down, a shell is dropped for the fish, the line is said, and the band lets him go',
    s.cast > 0.2 && s.far === 'mason' && s.down && s.shells === 1 && s.said && s.castAfter === 0, JSON.stringify(s));
}

// The Mason in the specimen library (test_library runs it; the runner too): among the Keepers of the rifts, in the first band, every pose
export async function masonLibraryChecks(ev, check) {
  const s = await ev(() => { const g = window.__game, L = g.lib; g.setPaused(true); if (!L.isOpen) g.openLibrary('masonkeeper'); L.pick('masonkeeper'); L.frame(0.3);
    const btn = document.querySelector('#lib-list [data-id="masonkeeper"]'); let head = btn && btn.previousElementSibling; while (head && head.tagName !== 'H3') head = head.previousElementSibling;
    const out = { group: head ? head.textContent : null, where: document.getElementById('lib-where').textContent, states: document.querySelectorAll('[data-set="state"] button').length, poses: {} };
    const btns = [...document.querySelectorAll('[data-set="state"] button')];
    btns.forEach((b, i) => { b.click(); L.state.state = i; for (let k = 0; k < 40; k++) L.frame(0.05); const r = L.actor ? L.actor.rig : null; out.poses[i] = r ? { jar: r.jar.visible === true, shields: r.shields.filter((x) => x.visible === true).length, narrow: +(1 - r.eyes[0].e.scale.y).toFixed(2) } : null; });
    return out; });
  const P = s.poses, ok = P[0] && P[0].jar && P[1] && P[1].narrow > 0.2 && P[5] && P[5].jar && P[7] && !P[7].jar && P[10] && !P[10].jar && P[10].shields === 2 && P[12] && !P[12].jar;
  check('the Mason is in the library among the Keepers of the rifts, in the first band (since the swap of 29 Nov), with fourteen poses: in his jar (worn, his eyes under its rim), the bounce (eyes narrowed), cracked, broken, bare, half out, two shields, the throw, beaten, bribed',
    /Keepers of the rifts/.test(s.group || '') && !/in no band/i.test(s.where) && /^[^·]*\S[^·]*·/.test(s.where) && s.states === 14 && ok, JSON.stringify(s)); 
}
