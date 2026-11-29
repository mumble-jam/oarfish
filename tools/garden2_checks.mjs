// Checks of the garden's second pass and the hermit crabs' stall (garden2, 28 Nov), in the game's page. Run by test_game, and alone (under the lock)
// by `node tools/garden2_check.mjs`. The layout itself over many worlds is tools/garden2_fn.mjs (Node).
//   garden2Checks(ev, check)   ev runs a function in the page; check(name, ok, detail) reports one. The page needs window.T (none), as every suite makes it.
export async function garden2Checks(ev, check) {
  let s;
  await ev(() => { const g = window.__game;
    window.G2 = {
      fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
        for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        g.dropShells(); for (const t of shells) g.giveShell(t); if (discs) g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, window.T.none()); return window.__garden; },
      // the head put right over (x, z) (the body behind it, the way `a` points), let be a moment
      over(x, z, a, lift = 1.5) { const px = x - Math.sin(a) * 0.25, pz = z - Math.cos(a) * 0.25; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + lift, pz), a); g.snap(); g.sim(0.15, window.T.none()); },
      at(q) { const G = window.__garden; return { x: q.x + G.debug.off.x, z: q.z + G.debug.off.z }; },
      busy() { const G = window.__garden; return G.state.jobs.length || G.debug.octo.job; },
    }; });

  // ---- the dishes in a line, the head's end hinted: they run head first along the line from the stone head; with the head of the fish over each
  // dish (from the open side), and over his den and his hoard, the chip and the light name that very thing, and a press there does it
  s = await ev(() => { const g = window.__game, G2 = window.G2, out = { names: [], lit: [] }; const G = G2.fresh(), P = G.plan, D = G.debug.dishes;
    const fx = Math.sin(P.facing), fz = Math.cos(P.facing), ux = Math.cos(P.facing), uz = -Math.sin(P.facing), u = (q) => (q.x - P.x) * ux + (q.z - P.z) * uz;
    out.order = D.every((d, i) => !i || u(d) > u(D[i - 1]) + 1) && u(P.head) < u(D[0]) && u(P.tail) > u(D[D.length - 1]); out.gap = +Math.min(...D.slice(1).map((d, i) => Math.hypot(d.x - D[i].x, d.z - D[i].z))).toFixed(2);
    const back = P.facing + Math.PI; // (the fish comes in from the open side, facing in)
    { const w = G2.at(P.den); G2.over(w.x, w.z, back); const o = g.interactOffer(); out.den = o && o.kind; g.interact(); for (let t = 0; t < 4 && G.state.mode !== 'open'; t += 0.1) g.sim(0.1, window.T.none()); out.mode = G.state.mode; }
    { const w = G2.at(D[4]); G2.over(w.x, w.z, back); g.interact(); out.picked = G.state.sel; } // (a shell picked, so that every dish the body reaches has something to offer)
    for (const d of D) { const w = G2.at(d); G2.over(w.x, w.z, back); const o = g.interactOffer(); out.names.push(o && o.kind === 'dish' ? o.i : o ? o.kind : null); out.lit.push(o ? +Math.hypot(o.x - w.x, o.z - w.z).toFixed(2) : null); }
    { const w = G2.at(D[4]); G2.over(w.x, w.z, back); g.interact(); out.left = G.state.sel; } // put back
    { const w = G2.at(P.hoard); G2.over(w.x, w.z, back); const o = g.interactOffer(); out.hoard = o && o.kind; }
    // a press over dish 6 (the tail's shell) picks it, a press over dish 0 places it: the plan has it at the head end
    { let w = G2.at(D[6]); G2.over(w.x, w.z, back); g.interact(); out.sel = G.state.sel; w = G2.at(D[0]); G2.over(w.x, w.z, back); out.verb = g.interactOffer()?.verb; g.interact(); out.cur = G.state.cur.map((t) => t || '-').join(' '); }
    return out; });
  check('the octopus\'s dishes lie in a line, head first from the stone head (each dish further along than the last, 1.5 m apart), and the head of the fish over any of the eight dishes, his den or his hoard has that very thing named by the chip (the light over it), and a press there does it: the tail\'s shell picked and placed in the head\'s dish',
    s.order && s.gap >= 1.45 && s.den === 'den' && s.mode === 'open' && s.picked === 4 && s.names.slice(0, 7).join() === '0,1,2,3,4,5,6' && s.names[7] === null && s.lit.slice(0, 7).every((d) => d !== null && d < 0.01) && s.left === null && s.hoard === 'hoard' && s.sel === 6 && s.verb === 'place it here' && s.cur.startsWith('horn'), JSON.stringify(s));

  // ---- he is no slower than he was round the ring (7 s a move; George found that slow already): the tail's shell to the head's dish, the farthest
  // move in the line, by a throw; a swap of two neighbours; a swap of the two ends. Seconds from the press that asks it to his arms being done
  s = await ev(() => { const g = window.__game, G2 = window.G2, out = {}; const back = () => window.__garden.plan.facing + Math.PI;
    const time = (pairs) => { const G = G2.fresh(), P = G.plan, D = G.debug.dishes; let w = G2.at(P.den); G2.over(w.x, w.z, back()); g.interact(); for (let t = 0; t < 4 && G.state.mode !== 'open'; t += 0.1) g.sim(0.1, window.T.none());
      const r = []; for (const [a, b] of pairs) { w = G2.at(D[a]); G2.over(w.x, w.z, back()); g.interact(); w = G2.at(D[b]); G2.over(w.x, w.z, back()); g.interact(); let t = 0.3, tossed = false; while (t < 40 && G2.busy()) { g.sim(0.1, window.T.none()); t += 0.1; tossed ||= G.debug.items.some((it) => it.toss); } r.push({ t: +t.toFixed(1), tossed }); }
      return { r, cur: G.state.cur.map((x) => x || '-').join(' '), at: G.debug.items.map((it) => it.dish).join() }; };
    out.far = time([[6, 0]]); out.near = time([[4, 5]]); out.ends = time([[6, 0], [0, 4]]); return out; });
  check('he is no slower than round the ring (a move about 7 s, a swap about 9): the farthest move in the line (the tail\'s shell to the head\'s dish) is thrown and done within 7 s, a swap of neighbours within 9 s, a swap of the far ends within 10 s; every shell ends in the dish the plan has for it',
    s.far.r[0].tossed && s.far.r[0].t <= 7 && s.near.r[0].t <= 9 && s.ends.r[1].t <= 10 && s.far.cur === 'horn - - - spire fan - -' && s.near.cur === '- - - - fan spire horn -' && s.ends.cur.split(' ').filter((x) => x !== '-').length === 3, JSON.stringify(s));

  // ---- the hideout: his den is walled behind, and the walls stand solid (a fish swum at them from outside is held out); the head still reaches his den
  s = await ev(() => { const g = window.__game, G2 = window.G2, out = {}; const G = G2.fresh(16, [], 0), P = G.plan, W = G.debug.solids;
    // from 6 m behind the back of the wall, straight at the den, a plain swim for 5 s: no part of the body inside any wall stone
    const den = G2.at(P.den), a = P.facing, sx = den.x - Math.sin(a) * 9, sz = den.z - Math.cos(a) * 9; g.rig.reset(g.rig.pos.clone().set(sx, g.world.height(sx, sz) + 1.5, sz), a); g.snap(); let deep = 0;
    for (let t = 0; t < 5; t += 1 / 30) { const h = g.rig.snout, dx = den.x - h.x, dz = den.z - h.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 30, { ...window.T.none(), dir: { x: dx / d, y: 0, z: dz / d } });
      for (const j of g.rig.joints) for (const [cx, cz, r, top] of W) { const x = j.x - G.debug.off.x, z = j.z - G.debug.off.z, by = g.world.height(x, z); if (j.y < by + top - 0.3) deep = Math.max(deep, r - Math.hypot(x - cx, z - cz)); } }
    out.deep = +deep.toFixed(2); out.walls = W.length; out.offer = g.interactOffer()?.kind || null;
    // from the open side the head comes to his den
    const f = G2.fresh(16, ['horn'], 10); G2.over(den.x, den.z, P.facing + Math.PI); out.front = g.interactOffer()?.kind || null; return out; });
  check('the octopus\'s den is a hideout: walls, a column and his cave (octo3: it took the jar\'s place) at his back stand solid (a fish swum at the den from behind is held out of every one of them), and from the open side the head comes to his den, where the chip asks him',
    s.walls >= 10 && s.deep < 0.12 && s.front === 'den', JSON.stringify(s));

  // ---- the hermit crabs' stall: its things stand round the crabs' table and clear of the line of crabs (each crab out from under every table and every
  // thing of the stall), the table's top is clear for the price, the chip at the table still says buy, and the other three tables are laid as ruins
  s = await ev(() => { const g = window.__game, out = {}; g.startRun(4242); g.discs.give(60); g.sim(0.1, window.T.none()); const sd = window.__sand, q = g.world.quiet.sandflat, tb = sd.debug.table, st = sd.debug.stall, o = sd.debug.off;
    out.roles = q.tables.map((t) => t.role).join(); out.stallIs = q.tables.indexOf(tb) === q.stall;
    const solid = [...q.tables.map((t) => [t.x, t.z, t.size]), ...['fan', 'rack', 'sign', 'heap', 'basket'].flatMap((k) => st[k].parts)];
    out.crabs = +Math.min(...sd.debug.crabs.map((c) => Math.min(...solid.map(([x, z, r]) => Math.hypot(c.pos.x - x, c.pos.z - z) - r)))).toFixed(2);
    out.onTop = ['fan', 'rack', 'sign', 'heap', 'basket'].flatMap((k) => st[k].parts).filter(([x, z, r]) => Math.hypot(x - tb.x, z - tb.z) < tb.size + r - 0.05).length;
    let n = 0; g.scene.traverse((x) => { if (x.parent?.name === 'sandflat' && /stallfan|shellrack|shellsign|shellheap|discbasket|tablegrowth|tablestar/.test(x.name || '')) n++; }); out.models = n;
    const a = Math.atan2(q.x - tb.x, q.z - tb.z), px = tb.x + o.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + o.z + Math.cos(a) * (tb.size + 1.2); g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.6, pz), a + Math.PI); g.snap(); g.sim(0.2, window.T.none());
    out.chip = g.interactOffer()?.verb || null;
    // the fan stands solid: a fish swum into it from behind is held out
    const f = st.fan, bx = f.x + o.x + f.bx * 5, bz = f.z + o.z + f.bz * 5; g.rig.reset(g.rig.pos.clone().set(bx, g.world.height(bx, bz) + 1.5, bz), Math.atan2(-f.bx, -f.bz)); g.snap(); let deep = 0;
    for (let t = 0; t < 4; t += 1 / 30) { g.sim(1 / 30, { ...window.T.none(), dir: { x: -f.bx, y: 0, z: -f.bz } }); for (const j of g.rig.joints) for (const [cx, cz, r] of f.parts) { if (j.y < g.world.height(j.x, j.z) + 2.0) deep = Math.max(deep, r - Math.hypot(j.x - o.x - cx, j.z - o.z - cz)); } }
    out.fan = +deep.toFixed(2); g.startRun(4242); return out; });
  check('the hermit crabs\' stall reads as the stall: a windbreak, a display step with shells, a sign of shells, a heap of empty shells and a basket of discs stand round the crabs\' table and none on it, every crab of the line stands clear of every table and every thing of the stall, the chip at the table still says "buy the shell", the windbreak stands solid; the other three tables are a fallen one, an overgrown one and a bare one with a sea star asleep on it',
    s.stallIs && s.roles === 'fallen,stall,overgrown,bare' && s.crabs > 0 && s.onTop === 0 && s.chip === 'buy the shell' && s.fan < 0.12, JSON.stringify(s));
}
