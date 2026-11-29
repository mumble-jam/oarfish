// Checks of the swap of 29 Nov (the owner's brief, batch 3): the Mason keeps the first band's rift, his den where the crab's ground was and the stone his;
// the Keeper crab is the 3rd band's, a giant in an open basin of columns his great claw breaks, and no longer bribable; the Lamplighter is benched.
// In the game's page; run by test_boss, and alone (under the lock) by `node tools/swap_check.mjs`.
//   swapChecks(ev, check)   ev runs a function in the page; check(name, ok, detail) reports one. The page needs window.T (none).
export async function swapChecks(ev, check) {
  let s;
  await ev(() => { const g = window.__game;
    window.T.put ||= (x, y, z, yaw) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }; // (as the suites' T has it)
    window.SW = {
      fresh(band = 0, segs = 16, seed = 4242) { g.startRun(seed); g.run.hush = 0; g.run.favour = false; if (band) g.enterFloor(band, false); g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.dropShells();
        for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group) && ((b.mesh || b.group).visible = false); } for (const h of g.foes.hooks) h.y0 += 500;
        g.sim(0.05, window.T.none()); g.run.safe = 0; return g.guard; },
      put(x, z, a, lift = 1.8) { g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + lift, z), a); g.snap(); },
      wrap: (d) => d - g.world.size * Math.round(d / g.world.size),
    }; });

  // ---- the first band: the Mason keeps the rift, his den on the band's keeper's ground (where the crab stood), inside its keep-clear; the seal is his
  s = await ev(() => { const g = window.__game, Z = window.SW; const G = Z.fresh(0), kg = g.world.keeperGround, P = G.plan, d = (p) => Math.hypot(Z.wrap(p.x - kg.x), Z.wrap(p.z - kg.z));
    const kgr = kg.ground; return { kind: G.kind, at: +Math.hypot(P.x - kg.x, P.z - kg.z).toFixed(2), far: +Math.max(...P.den.map(d), ...P.refuges.map(d)).toFixed(1), keep: kgr.leash + kgr.reach, refuges: P.refuges.length, short: P.short, seal: !!G.seal && !G.seal.state.gone, done: G.done, inRift: Math.max(...[...P.den, ...P.refuges].map((p) => g.world.rift.in(p.x, p.z))) < -5, none: g.guard.kind !== 'keeper' }; });
  check('the first band\'s keeper is the Mason: his den and ground are laid on the band\'s keeper\'s ground (its middle, where the crab stood), all of it inside the keep-clear laid for the crab and out of the rift; five refuges; he keeps the rift\'s seal',
    s.kind === 'mason' && s.at < 0.01 && s.far <= 12.6 && s.far < s.keep && s.refuges === 5 && !s.short && s.seal && !s.done && s.inRift, JSON.stringify(s));

  // ---- his stone on the rift's bank points at him: "bribe the Mason", 40 discs, the seal opens, he goes back into his den; the crab takes none anywhere
  s = await ev(() => { const g = window.__game, Z = window.SW, out = {}; const G = Z.fresh(0); document.getElementById('dev-keeperstone').click(); g.sim(0.1, window.T.none()); const b = window.__bribe;
    out.label = document.getElementById('dev-keeperstone').textContent; out.stone = !!b && b.guard === g.guard; const P = b.plan; let o = null; for (let t = 0; t < 6 && !(o = g.interactOffer()); t += 1 / 30) g.sim(1 / 30, { ...window.T.none(), dir: { x: Math.sin(P.yaw), y: 0, z: Math.cos(P.yaw) }, amount: 0.5 });
    out.verb = o && o.verb; const before = g.discs.count; g.interact(); g.sim(2, window.T.none()); out.paid = before - g.discs.count; out.bribed = G.bribed; out.beaten = G.beaten;
    for (let t = 0; t < 30 && G.state.state !== 'settled'; t += 1 / 30) g.sim(1 / 30, window.T.none()); out.settled = G.state.state === 'settled'; out.home = +Math.hypot(G.pos.x - G.plan.x, G.pos.z - G.plan.z).toFixed(2);
    out.open = G.seal.state.gone || G.seal.state.open >= 0; out.said = window.__mason.said('mason-paid'); out.kinds = g.BRIBE.kinds.join();
    Z.fresh(2); g.bribeStep(0); out.band3 = !!window.__bribe; out.crab = g.guard.kind; out.crabBribe = typeof g.guard.bribe; out.crabBribed = g.guard.bribed; return out; });
  check('the stone on the first band\'s rift is the Mason\'s: the Workbench\'s "Go to the Mason\'s stone", the chip "bribe the Mason", exactly 40 discs paid, the seal opens, he comes over, takes them, goes back into his den and settles (done, not beaten); the crab takes no bribe anywhere (BRIBE.kinds is the Mason alone; no stone on the 3rd band)',
    /Mason.s stone, with 40 discs/.test(s.label) && s.stone && s.verb === 'bribe the Mason' && s.paid === 40 && s.bribed && !s.beaten && s.settled && s.home < 0.8 && s.open && s.said && s.kinds === 'mason' && !s.band3 && s.crab === 'keeper' && s.crabBribe === 'undefined' && s.crabBribed === false, JSON.stringify(s));

  // ---- beaten in place, he opens the rift, and the fish goes down; Go to the Mason puts the fish 16 m off his den's open side, facing him
  s = await ev(() => { const g = window.__game, Z = window.SW, T = window.T, out = {}; const G = Z.fresh(0); document.getElementById('dev-mason-go').click(); g.sim(0.05, T.none());
    out.go = +Math.hypot(g.rig.pos.x - G.worldPos.x, g.rig.pos.z - G.worldPos.z).toFixed(1); out.facing = +Math.cos(g.rig.yaw - Math.atan2(G.worldPos.x - g.rig.pos.x, G.worldPos.z - g.rig.pos.z)).toFixed(2); out.state = G.state.state;
    G.debug.fall(); g.sim(4, T.none()); out.gone = G.seal.state.gone; const w = g.world.goal, r = g.world.rift; g.run.safe = 1e9; T.put(w.x, r.y + 3, w.z, 0); g.sim(1, T.none()); T.put(w.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, w.z + r.tz * 14 + r.nz * r.mid(14), 0); g.sim(0.1, T.none()); out.s1 = g.run.state; g.sim(3, T.none()); out.floor = g.run.floor; out.said = window.__mason.said('mason-down'); return out; });
  check('Go to the Mason puts the fish 16 m out on his den\'s open side, facing him, before he takes up; beaten, he opens the first rift and the fish goes down to the second band', Math.abs(s.go - 16) < 1 && s.facing > 0.9 && s.state === 'sit' && s.gone && s.floor === 1 && s.said, JSON.stringify(s));

  // ---- the first band teaches the Mason's fight with his own lines (the bounce, the coil, the short body's bait), and not the crab's
  s = await ev(() => { const g = window.__game, Z = window.SW, T = window.T, out = {}; g.setTeach(true, true); for (const k of Object.keys(g.teach.learned)) if (/^say:(mason|keeper|guard)/.test(k)) delete g.teach.learned[k];
    const G = Z.fresh(0, 10), J = G.debug.jar(), at = J.a.clone().lerp(J.b, 0.5), a = Math.atan2(at.x - g.rig.pos.x, at.z - g.rig.pos.z); Z.put(at.x - Math.sin(a) * 3.2, at.z - Math.cos(a) * 3.2, a);
    for (let t = 0; t < 0.6 && G.state.bounces === 0; t += 1 / 60) { const dx = at.x - g.rig.pos.x, dz = at.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 60, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, dashNow: t < 0.02 }); }
    for (let t = 0; t < 7; t += 1 / 30) g.sim(1 / 30, T.none()); const said = (id) => window.__mason.said(id);
    out.bounce = said('mason-bounce'); out.short = said('mason-short'); out.guard = said('guard'); out.crab = ['keeper-shell', 'keeper-leg', 'keeper-knock', 'keeper-stomp', 'keeper-held', 'keeper-shed', 'keeper-rage'].filter(said); g.setTeach(false, false); return out; });
  check('on the first band the Mason\'s own lines teach his fight (his jar rings a ram; too short to coil: the bait), and none of the crab\'s', s.bounce && s.short && s.crab.length === 0, JSON.stringify(s));

  // ---- the 3rd band: the Keeper crab, a giant (his scale, his fight's numbers scaled, his leash and edge the basin's), in his basin of columns and fragments; re-lit for the band
  s = await ev(() => { const g = window.__game, Z = window.SW, T = window.T, out = {}; const G = Z.fresh(2), F = G.fight, kg = g.world.keeperGround, B = kg.ground, bed = g.world.height(G.pos.x, G.pos.z);
    g.sim(0.5, T.none()); const sh = G.debug.solids()[0], W = G.rig.walker.legs; Object.assign(out, { kind: G.kind, K: G.scale, leash: F.leash, edge: F.edge, BL: B.leash, BE: B.edge, reach: +F.slam.reach.toFixed(2), home: +Math.hypot(G.home.x - kg.x, G.home.z - kg.z).toFixed(2),
      belly: +(sh.c.y - sh.ry - g.world.height(sh.c.x, sh.c.z)).toFixed(2), across: +Math.max(...[0, 1, 2, 3].map((i) => W[i].foot.distanceTo(W[i + 4].foot))).toFixed(1), cols: g.basin.columns.length, frags: g.basin.fragments.length,
      solid: g.basin.columns.every((c) => g.world.solids.includes(c.solid)), inLeash: g.basin.columns.every((c) => Math.hypot(c.x - kg.x, c.z - kg.z) < B.leash), lamp: g.world.floor && g.guard.kind, seal: !!G.seal && !G.seal.state.gone, tone: '#' + G.mesh.children[0]?.material?.color?.getHexString?.() });
    return out; });
  check('the 3rd band\'s keeper is the Keeper crab, a giant: 1.4 times as big (his belly and his stance scaled), his fight\'s reach scaled, his ground the basin (leash and edge the basin\'s own, held equal); six columns and three fragments stand in it as solids; he keeps the rift\'s seal',
    s.kind === 'keeper' && s.K === 1.4 && s.leash === s.BL && s.edge === s.BE && Math.abs(s.reach - 5.5 * 1.4) < 0.01 && s.home < 0.01 && s.belly > 2.4 * 1.4 && s.across > 9 * 1.4 && s.cols === 6 && s.frags === 3 && s.solid && s.inLeash && s.seal, JSON.stringify(s));

  // ---- cover: a fish hidden behind a standing column cannot be aimed at; his great claw goes up over the column (the slam's wind-up, the line said),
  // comes down on it and breaks it (rubble, low, that hides nothing); a fish just behind it, where the claw reaches, takes the slam's cost; one farther back takes nothing
  const behind = async (back) => ev((back) => { const g = window.__game, Z = window.SW, T = window.T, out = { back }; const G = Z.fresh(2), S = G.state, F = G.fight, B = g.basin;
    g.setTeach(true, true); delete g.teach.learned['say:keeper-column'];
    const c = B.columns.find((q) => q.standing), W = G.home, a = Math.atan2(c.x - W.x, c.z - W.z), cr = c.solid.r; // the crab on the basin's side of the column, the fish on the far side
    G.debug.set('stalk'); Object.assign(S, { cool: 0, stun: 0, flash: 0, jabT: 9, chargeT: 9, digT: 9, stompT: 9, bellyT: 9, under: 0, met: true, last: 'sweep' }); g.run.safe = 1e9;
    const cd = F.slam.reach * 0.7; G.pos.set(c.x - Math.sin(a) * cd, 0, c.z - Math.cos(a) * cd); G.pos.y = g.world.height(G.pos.x, G.pos.z) + 0.9;
    const fx = c.x + Math.sin(a) * (cr + back), fz = c.z + Math.cos(a) * (cr + back); g.rig.reset(g.rig.pos.clone().set(fx, g.world.height(fx, fz) + 1.6, fz), a + Math.PI / 2); g.snap(); g.sim(1 / 60, T.none());
    // the fish held there (its body laid across behind the column), the crab let go
    const hold = () => { g.rig.reset(g.rig.pos.clone().set(fx, g.world.height(fx, fz) + 1.6, fz), a + Math.PI / 2); };
    let t = 0, wound = -1, smashAt = -1; out.hidden = ''; const segs = g.run.segs; g.run.safe = 0;
    while (t < 8 && c.standing) { g.sim(1 / 30, T.none()); hold(); t += 1 / 30; if (S.hidden && !out.hidden) out.hidden = S.hidden; if (S.state === 'slam' && S.smash === c && wound < 0) wound = t; }
    smashAt = t; out.wound = +wound.toFixed(2); out.broke = !c.standing; out.wind = wound >= 0 ? +(smashAt - wound).toFixed(2) : null; g.sim(0.3, T.none()); out.lost = segs - g.run.segs; out.rubble = +(c.solid.top - g.world.height(c.x, c.z)).toFixed(2);
    out.hides = !!B.hidden(G.pos, { x: fx, y: g.world.height(fx, fz) + 1.6, z: fz }); g.sim(1.2, T.none()); out.fell = c.parts.length ? +(c.parts[c.parts.length - 1].m.position.y - g.world.height(c.x, c.z)).toFixed(2) : null;
    out.said = window.__mason.said('keeper-column'); out.standing = B.standing(); g.setTeach(false, false); return out; }, back);
  const near = await behind(0.9), far = await behind(5.5);
  check('in the basin a fish hidden behind a column cannot be aimed at: his great claw goes up over the column with the slam\'s own wind-up (at least 0.9 s) and breaks it; the broken column is low rubble that hides nothing, its drums down on the bed; a fish just behind it, under the claw, takes the slam\'s cost (three); one 5.5 m behind it takes nothing',
    /column/.test(near.hidden) && near.broke && near.wind >= 0.9 && near.lost === 3 && near.rubble < 1 && !near.hides && near.fell < 2 && far.broke && far.lost === 0 && far.standing === 5, JSON.stringify({ near, far }));

  // ---- no locking: a fish that leaves the fight swims away freely; he stops fighting, keeps to his basin and wanders it
  s = await ev(() => { const g = window.__game, Z = window.SW, T = window.T, out = {}; const G = Z.fresh(2), S = G.state, F = G.fight, W = G.home; g.run.safe = 1e9;
    const a = 0.7, x = W.x + Math.sin(a) * 10, z = W.z + Math.cos(a) * 10; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.6, z), a); g.snap(); g.sim(3, T.none()); out.fighting = S.state;
    const go = { ...T.none(), dir: { x: Math.sin(a), y: 0, z: Math.cos(a) }, sprint: true }; let t = 0; for (; t < 20 && Math.hypot(g.rig.pos.x - W.x, g.rig.pos.z - W.z) < 60; t += 1 / 30) g.sim(1 / 30, go);
    out.left = +Math.hypot(g.rig.pos.x - W.x, g.rig.pos.z - W.z).toFixed(1); out.t = +t.toFixed(1); g.rig.reset(g.rig.pos.clone(), a); const spots = []; let far = 0;
    for (let k = 0; k < 40; k++) { g.sim(0.5, T.none()); spots.push([G.pos.x, G.pos.z]); far = Math.max(far, Math.hypot(G.pos.x - W.x, G.pos.z - W.z)); }
    out.after = S.state; out.far = +far.toFixed(1); out.leash = F.leash; out.walked = +Math.hypot(spots[39][0] - spots[0][0], spots[39][1] - spots[0][1]).toFixed(1); out.danger = S.danger; return out; });
  check('no locking: a fish that sprints out of the fight is 60 m away within 20 s; he stops fighting, stays within his basin\'s leash and wanders it (he has moved on in 20 s)', s.left >= 60 && s.t < 20 && s.after === 'idle' && s.far <= s.leash + 0.01 && s.walked > 2 && s.danger === 0, JSON.stringify(s));

  // ---- the 3rd band's placement keeps clear of the basin; the rift's mural and its toll work as on any band; no Lamplighter in any band
  s = await ev(() => { const g = window.__game, Z = window.SW, out = {}; Z.fresh(2); const w = g.world, kg = w.keeperGround, R = kg.ground.leash + kg.ground.reach, d = (x, z) => Math.hypot(Z.wrap(x - kg.x), Z.wrap(z - kg.z));
    const homes = [...g.foes.biters.map((b) => b.home), ...g.foes.leeches.map((l) => l.home), ...g.foes.anglers.map((a) => a.home), ...g.foes.mines.map((m) => m.home), ...g.foes.hooks.map((h) => ({ x: h.x, z: h.z }))];
    out.hunters = +Math.min(...homes.map((h) => d(h.x, h.z))).toFixed(1); out.R = R; const gd = window.__garden?.plan || null; out.garden = gd ? +(d(gd.x, gd.z) - (gd.R || 0)).toFixed(1) : null;
    out.station = Math.min(...w.react.stations.map((s) => d(s.x, s.z))); out.puzzles = Math.min(...w.react.puzzles.map((p) => d(p.x, p.z))); out.mural = w.react.mural ? +d(w.react.mural.x, w.react.mural.z).toFixed(1) : null; out.toll = g.tollOf(20);
    const kinds = []; for (let f = 0; f < 4; f++) { g.startRun(4242); if (f) g.enterFloor(f, false); kinds.push(g.guard?.kind || null); } out.kinds = kinds.join(); return out; });
  check('on the 3rd band nobody lives in the basin (every hunter\'s home, hook, Leech, angler and drifter past his leash and reach), and the octopus\'s garden, the cleaning station, the puzzles and the mural keep off it; the rift has its mural and its toll; the keepers of bands 1 to 4 are the Mason, the Shearer, the Keeper and the Warden (no Lamplighter)',
    s.hunters > s.R && (s.garden === null || s.garden > 8) && s.station > 24 && s.puzzles > 24 && s.mural > 24 && s.toll === 5 && s.kinds === 'mason,shearer,keeper,warden', JSON.stringify(s));

  // ---- the Lamplighter, benched: the Workbench brings him (in no band), he hangs ahead and bites a fish left in his reach, keeps no rift, falls to three rams; a second press takes him away
  s = await ev(() => { const g = window.__game, Z = window.SW, T = window.T, out = {}; Z.fresh(1, 14); document.getElementById('dev-lamplighter').click(); g.sim(0.6, T.none()); const L = window.__lamp.lamp, S = L.state; out.kind = L.kind; out.sealed = !!L.seal.group;
    out.ahead = +Math.hypot(L.pos.x - g.rig.pos.x, L.pos.z - g.rig.pos.z).toFixed(1); const J = g.rig.joints; L.pos.copy(J[J.length - 1]); L.pos.x -= 3.2; g.run.safe = 0; S.cool = 0; const segs = g.run.segs; let t = 0; while (S.bites === 0 && t < 14) { g.sim(0.1, T.none()); t += 0.1; }
    out.bites = S.bites; out.lost = segs - g.run.segs; let rams = 0; const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } };
    while (!L.done && rams < 9) { S.stun = 0; S.flash = 0; L.debug.set('dim', 4); T.put(L.pos.x, L.pos.y, L.pos.z - 2.9, 0); g.run.safe = 5; g.run.dashCool = 0; g.sim(1 / 60, { ...fwd, dashNow: true }); g.sim(0.35, fwd); rams++; }
    out.rams = rams; out.done = L.done; out.rift = g.guard.done; document.getElementById('dev-lamplighter').click(); out.gone = !window.__lamp.lamp; return out; });
  check('the benched Lamplighter: Bring the Lamplighter puts him 14 m ahead, keeping no rift; he bites a fish left in his reach, falls to three rams, the band\'s own rift stays its keeper\'s; a second press takes him away', s.kind === 'lamplighter' && !s.sealed && Math.abs(s.ahead - 14) < 1.5 && s.bites >= 1 && s.lost >= 2 && s.rams === 3 && s.done && !s.rift && s.gone, JSON.stringify(s));
}

// the library: the Mason among the Keepers of the rifts in the first band; the Keeper in the third; the Lamplighter in no band yet
export async function swapLibraryChecks(ev, check) {
  const s = await ev(() => { const g = window.__game, L = g.lib, out = {}; g.setPaused(true); if (!L.isOpen) g.openLibrary('lamplighter');
    for (const id of ['lamplighter', 'masonkeeper', 'keeper']) { L.pick(id); L.frame(0.3); const btn = document.querySelector(`#lib-list [data-id="${id}"]`); let head = btn && btn.previousElementSibling; while (head && head.tagName !== 'H3') head = head.previousElementSibling;
      out[id] = { group: head ? head.textContent : null, where: document.getElementById('lib-where').textContent }; }
    L.close?.(); g.setPaused(false); return out; });
  check('the library: the Lamplighter is among the Keepers of the rifts, in no band yet; the Mason in the first band; the Keeper in the third', /Keepers/.test(s.lamplighter.group || '') && /In no band yet/.test(s.lamplighter.where) && !/no band/i.test(s.masonkeeper.where) && !/no band/i.test(s.keeper.where) && s.masonkeeper.where !== s.keeper.where, JSON.stringify(s));
}
