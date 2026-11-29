// Checks of the interact button (interact.js: trading and paying with one key, at the hermit crabs' table, the octopus's garden and the Keeper's stone)
// and of the length gauge drawn as shell slots (lengthtrack.js). Run by the suites, and alone by `node tools/interact_check.mjs` (under the lock):
//   tradeChecks(ev, check)  the crabs' table, the octopus's garden, the Keeper's stone through the Workbench, the key itself (test_game.mjs)
//   gaugeChecks(ev, check)  the gauge (test_game.mjs)
//   bribeChecks(ev, check)  the Keeper's stone and his fight (test_boss.mjs)
//   bindChecks(ev, check, page, openTouch)  the default keys and buttons, a real key press, the button on a touch screen (test_controls.mjs)
// ev runs a function in the game's page; check(name, ok, detail) reports one check. The page needs window.T (put, none, idle), as every suite makes it.

// the page's helpers these checks lean on, made if the suite has not made them
async function helpers(ev) {
  await ev(() => { const g = window.__game;
    const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }), T = (window.T ||= {});
    T.none ||= none; T.put ||= (x, y, z, yaw = 0) => { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }; T.idle ||= (s) => g.sim(s, T.none());
    if (!window.SF) window.SF = { fresh: () => g.startRun(4242) };
  });
}

export async function tradeChecks(ev, check) {
  let s;
  await helpers(ev);
  // the hermit crabs' market, paid in discs (discs.js): the head at the table and the interact key pressed, and the price in discs flies off it; the crabs' own
  // stock shell goes down the line and the smallest's old shell is the player's to take. The player's own shells and length are not touched. With too
  // few discs nothing is taken and the empty rings on the table blink; with enough, the next shell can be bought, and the next. A fast body sends the
  // waiting crabs in; a slow one near by brings them out
  s = await ev(() => { const g = window.__game, T = window.T, out = {};
    SF.fresh(); g.discs.debug.loose.length = 0; g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.giveShell('fan'); g.sim(0.2, T.none()); const sd = window.__sand, C = sd.debug.crabs, tb = sd.debug.table, f = sd.debug.foot, m = sd.state.market;
    const kinds = () => C.map((c) => c.a.rig.worn.kind), before = kinds(); out.before = { kinds: before, sizes: C.map((c) => +c.k.toFixed(2)), game: before.every((k) => !!g.SHELLS[k]) };
    { const yaw = Math.atan2(f.x - tb.x, f.z - tb.z) + Math.PI / 2, px = f.x - Math.sin(yaw) * 3.5 + Math.sin(yaw - Math.PI / 2) * 2.5, pz = f.z - Math.cos(yaw) * 3.5 + Math.cos(yaw - Math.PI / 2) * 2.5; T.put(px, g.world.height(px, pz) + 1.6, pz, yaw); g.sim(3, T.none());
      let prize = null; g.scene.traverse((o) => { if (o.isSprite && o.parent?.name === 'sandflat' && o.material.opacity > 0.2 && o.material.color.getHexString() === g.SHELLS[before[3]].colour.slice(1).toLowerCase()) prize = o; }); out.prize = !!prize;
      out.calm = C.map((c) => +c.a.rig.pose.in.toFixed(2)); }
    { const px = f.x + 6, pz = f.z; T.put(px, g.world.height(px, pz) + 1.6, pz, -Math.PI / 2); g.run.safe = 0; g.run.hush = 0; let most = 0; for (let t = 0; t < 3; t += 0.1) { g.sim(0.1, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, amount: 1 }); most = Math.max(most, ...C.map((c) => c.a.rig.pose.in)); } out.rushed = +most.toFixed(2); g.sim(2, { ...T.none(), dir: { x: -1, y: 0, z: 0 }, amount: 1 }); out.rushedKept = g.run.shells.length === 2 && m.trades === 0 && !m.busy; g.run.safe = 1e9; g.sim(4, T.none()); }
    const away = () => { T.put(tb.x + 30, g.world.height(tb.x + 30, tb.z) + 1.6, tb.z, 0); g.sim(0.1, T.none()); };
    const lie = () => { const yaw = Math.atan2(f.x - tb.x, f.z - tb.z) + Math.PI / 2, px = tb.x - Math.sin(yaw) * (tb.size + 0.8), pz = tb.z - Math.cos(yaw) * (tb.size + 0.8); T.put(px, g.world.height(tb.x, tb.z) + 1.6, pz, yaw); g.sim(0.05, T.none());
      const h = g.rig.snout; T.put(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z, yaw); g.sim(0.05, T.none()); }; // the head 0.8 m out from the table's edge, facing it
    const setTo = (n) => { g.discs.debug.coat.length = 0; g.discs.give(n, 'copper'); };
    // too few: nothing taken, the board shows the price and what is carried, the empty rings blink
    setTo(5); away(); g.sim(0.3, T.none()); const B = sd.debug.board; out.board = { price: B.state.price, have: B.state.have, can: B.state.can, slots: B.slots };
    lie(); const pressed = g.interact(); g.sim(0.1, T.none()); out.poor = { refused: m.refused, pressed, trades: m.trades, busy: !!m.busy, discs: g.discs.count, blink: B.state.blink > 0, shells: g.run.shells.length };
    away(); g.sim(2.6, T.none());
    setTo(200); g.sim(0.2, T.none()); out.rich = { can: B.state.can, have: B.state.have };
    const buy = () => { const had = { shells: JSON.stringify(g.run.shells), discs: g.discs.count, segs: g.run.segs }, stock = sd.debug.stock?.kind; lie(); g.interact(); let t = 0; const set = m.busy ? 0 : 9; paid = had.discs - g.discs.count, mid = { shells: JSON.stringify(g.run.shells) === had.shells };
      for (t = 0; t < 25 && m.busy; t += 0.1) g.sim(0.1, T.none()); return { set: +set.toFixed(1), paid, stock, kept: mid.shells && JSON.stringify(g.run.shells) === had.shells, segs: g.run.segs === had.segs, done: +t.toFixed(1), kinds: kinds(), last: m.last }; };
    const takeUp = (L) => { T.put(L.x, g.world.height(L.x, L.z) + 1.4, L.z, 0); g.sim(0.05, T.none()); T.put(2 * L.x - g.rig.snout.x, g.rig.pos.y, 2 * L.z - g.rig.snout.z, 0); g.sim(0.6, T.none()); };
    out.one = buy(); { const got = out.one.last?.got; takeUp(out.one.last); out.one.took = g.run.shells.some((x) => x.type === got); out.one.shells = g.run.shells.length; }
    away(); out.two = buy(); takeUp(out.two.last); out.two.shells = g.run.shells.length;
    away(); out.three = buy(); out.left = g.discs.count;
    SF.fresh(); return out; });
  { const o = s.one, b = s.before.kinds, P = await ev(() => window.__game.DISCS.price);
    check('the hermit crabs\' market sells for discs: four crabs of rising size wait at a table, each in one of the game\'s shells, the smallest\'s glowing faintly; a fast body sends them in, a slow one brings them out; the price is laid on the table as rings filled with the discs carried; with too few a press takes nothing, the shells stay and the empty rings blink',
      s.before.game && new Set(b).size === 4 && s.before.sizes.every((k, i, A) => !i || k < A[i - 1]) && s.prize && s.calm.every((v) => v < 0.3) && s.rushed > 0.8 && s.rushedKept
      && s.board.price === P[0] && s.board.have === 5 && !s.board.can && s.board.slots >= P[2] && s.poor.refused === 1 && s.poor.pressed && s.poor.trades === 0 && !s.poor.busy && s.poor.discs === 5 && s.poor.blink && s.poor.shells === 2 && s.rich.can, JSON.stringify(s));
    check('a press at the table buys at once: it takes the price in discs and gives a shell: the crabs\' stock shell goes down the line, each crab moves up, the smallest\'s old shell lies for the head to take; the player\'s own shells and length are untouched; while discs last the next shell can be bought, and the next, each at its own price',
      o.paid === P[0] && o.kept && o.segs && o.set < 2 && o.done < 20 && o.kinds.join() === [o.stock, ...b.slice(0, 3)].join() && o.last.got === b[3] && o.took && o.shells === 3
      && s.two.paid === P[1] && s.two.kept && s.two.segs && s.two.last.got === b[2] && s.two.shells === 4 && s.three.paid === P[2] && s.three.kept && s.three.segs && s.left === 200 - P[0] - P[1] - P[2], JSON.stringify(s)); }

  // ---- the key itself, at the crabs' table: the chip names what it does only while the head is in reach; resting over the table, crossing it and a
  // press out of reach buy nothing; a press in reach buys at once; while the crabs are busy, or after a refusal, nothing is offered
  s = await ev(() => { const g = window.__game, T = window.T, out = {};
    const setup = (n = 100) => { SF.fresh(); g.discs.debug.loose.length = 0; g.run.safe = 1e9; g.run.segs = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.discs.give(n); g.sim(0.2, T.none()); return window.__sand; };
    const traded = (sd) => sd.state.market.trades + (sd.state.market.busy ? 1 : 0);
    const headAt = (x, z, yaw) => { T.put(x, g.world.height(x, z) + 1.6, z, yaw); g.sim(0.05, T.none()); const h = g.rig.snout; T.put(g.rig.pos.x + x - h.x, g.rig.pos.y, g.rig.pos.z + z - h.z, yaw); g.sim(0.05, T.none()); };
    const chip = () => { const el = document.getElementById('prompt'); return el.classList.contains('on') ? el.textContent : ''; };
    let sd = setup(), tb = sd.debug.table; const yaw = 0.4, dx = Math.sin(yaw), dz = Math.cos(yaw);
    // how far out the offer reaches, from the table's edge
    out.reach = []; for (const gap of [0.5, 1.5, 1.9, 2.3, 3.5]) { headAt(tb.x - dx * (tb.size + gap), tb.z - dz * (tb.size + gap), yaw); const o = g.interactOffer(); out.reach.push({ gap, verb: o?.verb || null, chip: chip() }); }
    // a press out of reach does nothing; resting with the whole body over the table for three seconds buys nothing
    headAt(tb.x - dx * (tb.size + 4), tb.z - dz * (tb.size + 4), yaw); out.far = { pressed: g.interact(), traded: traded(sd), discs: g.discs.count };
    { T.put(tb.x, g.world.height(tb.x, tb.z) + 1.6, tb.z, yaw); g.sim(0.05, T.none()); const j = g.rig.joints[8]; T.put(g.rig.pos.x + tb.x - j.x, g.rig.pos.y, g.rig.pos.z + tb.z - j.z, yaw); g.sim(3, T.none()); out.rest = { traded: traded(sd), discs: g.discs.count, offered: !!g.interactOffer() }; }
    // swum across at the slowest swim and at a plain swim, never pressed: nothing
    out.cross = []; for (const amount of [0, 1]) { sd = setup(); tb = sd.debug.table; T.put(tb.x - dx * 14, g.world.height(tb.x, tb.z) + 1.6, tb.z - dz * 14, yaw); let seen = false;
      for (let t = 0; t < 12; t += 0.1) { g.sim(0.1, { ...T.none(), dir: { x: dx, y: 0, z: dz }, amount }); seen = seen || !!g.interactOffer(); } out.cross.push({ amount, seen, traded: traded(sd), discs: g.discs.count }); }
    // pressed in reach: bought at once (the crabs busy in the same step, the price on its way); while they are busy, nothing more is offered
    sd = setup(); tb = sd.debug.table; headAt(tb.x - dx * (tb.size + 1), tb.z - dz * (tb.size + 1), yaw); const pressed = g.interact(); out.press = { pressed, busy: !!sd.state.market.busy, offered: !!g.interactOffer() };
    g.sim(0.2, T.none()); out.press.after = !!g.interactOffer(); out.press.paid = 100 - g.discs.count;
    // too few discs: the press refuses, and nothing is offered while the table waits; then it is offered again
    sd = setup(3); tb = sd.debug.table; headAt(tb.x - dx * (tb.size + 1), tb.z - dz * (tb.size + 1), yaw); g.interact(); g.sim(0.2, T.none()); out.poor = { refused: sd.state.market.refused, waiting: !g.interactOffer() }; g.sim(2.6, T.none()); out.poor.again = !!g.interactOffer();
    SF.fresh(); return out; });
  check('the interact key at the crabs\' table: “buy the shell” with its key shows over the table while the head is within 2 m of its edge and not past it; a press out of reach, resting the body over the table and swimming across it buy nothing; a press in reach buys at once; while the crabs work, or after a refusal, nothing is offered for a while',
    s.reach.map((r) => !!r.verb).join() === 'true,true,true,false,false' && s.reach.every((r) => !r.verb || (r.verb === 'buy the shell' && r.chip === 'Rbuy the shell')) && !s.far.pressed && s.far.traded === 0 && s.rest.traded === 0 && s.rest.discs === 100
    && s.cross.every((c) => c.traded === 0 && c.discs === 100) && s.cross.every((c) => c.seen) && s.press.pressed && s.press.busy && !s.press.after && s.press.paid > 0 && s.poor.refused === 1 && s.poor.waiting && s.poor.again, JSON.stringify(s));

  // ---- the Keeper's bribe (bribe.js): the Workbench takes the fish to his stone with his price, and the interact key there pays exactly it and opens the rift;
  // his fight's own bribe checks are in test_boss.mjs. The stone is not part of the world: every band's fingerprint is checked elsewhere in this suite
  s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } g.run.safe = 0; g.run.hush = 0; T.idle(0.2);
    const btn = document.getElementById('dev-keeperstone'), label = btn && btn.textContent; btn.click(); T.idle(0.3); const b = window.__bribe, st = b.debug.at(), d = Math.hypot(g.rig.snout.x - st.x, g.rig.snout.z - st.z), had = g.discs.count, met = g.guard.state.met;
    for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, dd = Math.hypot(dx, dz); if (dd < 0.6) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 0 }); } const verb = g.interactOffer()?.verb; g.interact(); T.idle(2);
    const out = { label, verb, d: +d.toFixed(1), had, met, left: g.discs.count, bribed: g.guard.bribed, open: g.guard.seal.state.open >= 0, metAfter: g.guard.state.met, again: (btn.click(), document.getElementById('dev-msg').textContent) }; g.startRun(4242); return out; });
  check('the Workbench’s “Go to the Keeper’s stone, with 40 discs” puts the fish by his stone with his price; “bribe the Keeper” shows over the stone and the key pays exactly that, opens the rift and starts no fight',
    /Keeper.s stone, with 40 discs/.test(s.label) && s.verb === 'bribe the Keeper' && s.d < 14 && s.had === 40 && !s.met && s.left === 0 && s.bribed && s.open && !s.metAfter && /taken his bribe already/.test(s.again), JSON.stringify(s));

  // ---- the octopus's garden (garden.js): placed in the first band; he is there and harmless; a rearrangement moves exactly the shells asked and
  // nothing else, takes the fee, is refused without enough discs and undone for nothing by swimming off; a bite still leaves its gap; the idle show waits
  await ev(() => { const g = window.__game, T = window.T;
    window.GD = {
      fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
        for (const list of [g.foes.biters, g.foes.anglers || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        g.dropShells(); for (const t of shells) g.giveShell(t); g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, T.none()); return window.__garden; },
      outside(d = 9) { const P = window.__garden.plan, o = window.__garden.debug.off, x = P.x + o.x + Math.sin(P.facing) * d, z = P.z + o.z + Math.cos(P.facing) * d; T.put(x, g.world.height(x, z) + 2, z, P.facing + Math.PI); g.sim(0.5, T.none()); },
      where(kind, i) { const G = window.__garden, w = G.debug.where(kind, i), o = G.debug.off; return { x: w.x + o.x, z: w.z + o.z }; },
      // swim the head there at the slowest swim, to within half a metre, and press the interact key (press = false: only come there, and let it be)
      come(kind, i) { const w = this.where(kind, i); for (let t = 0; t < 14; t += 1 / 30) { const h = g.rig.snout, dx = w.x - h.x, dz = w.z - h.z, d = Math.hypot(dx, dz); if (d < 0.5) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); } return g.interactOffer()?.verb || null; },
      to(kind, i, wait = 1.5, press = true) { const verb = this.come(kind, i); if (press) g.interact(); g.sim(wait, T.none()); return verb; },
      work() { const G = window.__garden; for (let t = 0; t < 40 && (G.state.jobs.length || G.debug.octo.job); t += 0.25) g.sim(0.25, T.none()); },
      shells: () => g.run.shells.map((s) => `${s.type}@${s.seg}`).sort().join(' '),
    }; });
  s = await ev(() => { const g = window.__game, T = window.T, GD = window.GD, out = {}; const G = new Proxy({}, { get: (_, k) => window.__garden[k] }); // (a new dive makes a new garden: always the one there now)
    const G0 = GD.fresh(); out.has = !!G0; if (!G0) return out; const P = G0.plan, s0 = g.world.spawn;
    out.plan = { R: P.R, outer: Math.max(Math.abs(P.x - s0.x), Math.abs(P.z - s0.z)) > 72 + P.R, rift: +g.world.rift.in(P.x, P.z).toFixed(1), keeper: +Math.hypot(P.x - g.world.keeperGround.x, P.z - g.world.keeperGround.z).toFixed(1),
      quiet: Math.min(...g.world.quiet.places.map((q) => Math.hypot(P.x - q.x, P.z - q.z) - q.R)), dishes: P.dishes.length, octo: 0, extent: P.extent ?? 5 };
    g.scene.traverse((x) => { if (x.name === 'octopus') out.plan.octo++; });
    // harmless: the fish swims back and forth through his garden at a sprint and lies over him; nothing is lost, he stays in his garden
    { g.run.safe = 0; const segs = g.run.segs, O = G.debug.octo; let far = 0; GD.outside(12);
      for (let k = 0; k < 4; k++) { const w = GD.where('den'); for (let t = 0; t < 4; t += 1 / 30) { const h = g.rig.snout, dx = w.x - h.x + (k % 2 ? 6 : -6) * Math.cos(P.facing), dz = w.z - h.z, d = Math.hypot(dx, dz) || 1; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, sprint: true }); far = Math.max(far, Math.hypot(O.x - P.x, O.z - P.z)); } }
      out.harmless = { segs: g.run.segs === segs, far: +far.toFixed(2), mode: G.state.mode }; g.run.safe = 1e9; GD.outside(12); g.sim(3, T.none()); }
    // a whole visit: ask, take the shell at the tail end (dish 6, segment 21) and put it at the head (dish 0); swap two; done
    { GD.fresh(); GD.outside(); const before = GD.shells(), purse = g.discs.count; const v0 = GD.to('den', 0, 3.5); out.asked = { mode: G.state.mode, hidden: [...G.state.hidden].length };
      const v1 = GD.to('dish', 6), v2 = GD.to('dish', 0); GD.work(); GD.to('dish', 4); const v3 = GD.to('dish', 5); GD.work(); out.verbs = [v0, v1, v2, v3]; out.plan2 = G.state.cur.map((t) => t || '-').join(' '); out.during = GD.shells() === before;
      out.verbs.push(GD.come('den')); GD.to('den', 0, 6); out.visit = { before, after: GD.shells(), paid: purse - g.discs.count, mode: G.state.mode, fee: g.OCTOGARDEN?.fee ?? 5, hidden: [...G.state.hidden].length, drawn: g.rig.spine.map((b) => b.children.filter((c) => c.isMesh && c.visible).length).reduce((a, b) => a + b, 0) }; }
    // swum off in the middle (since 29 Nov): they come back in the order laid out (the tail's horn at the head), the fee taken then
    { GD.fresh(); GD.outside(); const before = GD.shells(), purse = g.discs.count; GD.to('den', 0, 3.5); GD.to('dish', 6); GD.to('dish', 0); GD.work(); GD.outside(18); g.sim(4, T.none());
      out.cancel = { before, after: GD.shells(), paid: purse - g.discs.count, mode: G.state.mode, hidden: [...G.state.hidden].length }; }
    // resting at his den and over a dish, not pressing, asks nothing
    { GD.fresh(); GD.outside(); GD.to('den', 0, 3, false); out.rest = { mode: G.state.mode, verb: GD.come('den') }; GD.to('dish', 0, 2, false); out.rest.after = G.state.mode; GD.outside(18); g.sim(2, T.none()); }
    // nothing moved: done for nothing
    { GD.fresh(); GD.outside(); const purse = g.discs.count; GD.to('den', 0, 3.5); GD.outside(1.2); GD.to('den', 0, 5); out.nothing = { paid: purse - g.discs.count, mode: G.state.mode }; }
    // too few discs: refused, nothing moves
    { GD.fresh(22, ['horn', 'fan'], 3); GD.outside(); const before = GD.shells(); GD.to('den', 0, 3.5); out.poor = { mode: G.state.mode, refused: G.state.refused, after: GD.shells() === before, discs: g.discs.count, blink: G.state.blinked }; }
    // a shell taken up and let go of over the same dish is left; a stop over a dish past the body's end does nothing; passing over dishes without stopping does nothing
    { GD.fresh(16, ['horn', 'fan'], 30); GD.outside(); GD.to('den', 0, 3.5); const cur = G.state.cur.join(); GD.to('dish', 4); const took = G.state.sel; GD.outside(1.2); const back = GD.to('dish', 4); const left = G.state.sel;
      GD.to('dish', 7); const beyond = G.state.cur.join() === cur && G.state.sel === null;
      const w = GD.where('dish', 2), v = GD.where('dish', 5); let t = 0; for (; t < 6; t += 1 / 30) { const h = g.rig.snout, dx = v.x - h.x, dz = v.z - h.z, d = Math.hypot(dx, dz); if (d < 0.3) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 0.6 }); }
      out.careful = { took, back, left, beyond, passed: G.state.cur.join() === cur && G.state.sel === null && !G.state.jobs.length, w: !!w }; GD.outside(18); g.sim(4, T.none()); }
    // the coat: a stop over his hoard lays it another way, for nothing
    { GD.fresh(16, [], 40); GD.outside(); const purse = g.discs.count, was = g.discs.style; const cv = GD.to('hoard', 0, 2); out.coat = { verb: cv, ... { was, now: g.discs.style, purse: g.discs.count === purse, restyles: G.state.restyles } }; }
    // the idle show waits while the fish is with him
    return out; });
  check('the octopus\'s garden is in the first band: in the outer ring, clear of the rift, the Keeper\'s ground and the quiet places, with a dish for each place a shell can ride, and one octopus in it',
    s.has && s.plan.outer && s.plan.rift < -10 && s.plan.keeper > 30 && s.plan.quiet > 5 && s.plan.dishes === 8 && s.plan.octo === 1, JSON.stringify(s.plan));
  check('he is harmless: a fish sprinting back and forth through his garden loses nothing, and he never leaves it', s.harmless.segs && s.harmless.far < s.plan.extent && s.harmless.mode === 'idle', JSON.stringify({ ...s.harmless, extent: s.plan.extent })); // (garden2: his ring reaches further round his den than it did, so his own ground is `extent`)
  check('a visit, with the interact key: “ask him to lay out your shells” at his den lays the shells out in his dishes (the body\'s own hidden); the tail\'s shell moved to the head and two swapped are what is put back, nothing else moves, the fee is taken once, and every shell is drawn on the body again; the chip names each thing as it is in reach (pick this shell, place it here, swap them, take your shells back)',
    s.verbs.join('|') === 'ask him to lay out your shells|pick this shell|place it here|swap them|take your shells back' && s.asked.mode === 'open' && s.asked.hidden === 3 && s.during && s.plan2 === 'horn - - - fan spire - -' && s.visit.before === 'fan@18 horn@21 spire@15' && s.visit.after === 'fan@15 horn@3 spire@18' && s.visit.paid === 5 && s.visit.mode === 'idle' && s.visit.hidden === 0 && s.visit.drawn === 3, JSON.stringify({ verbs: s.verbs, asked: s.asked, plan2: s.plan2, visit: s.visit }));
  check('swimming off in the middle brings them back in the order laid out (the tail\'s horn now at the head), and his fee is taken then, once; a visit that moved nothing costs nothing; with too few discs he refuses: nothing moves, nothing is taken, the rings blink',
    s.cancel.before === 'fan@18 horn@21 spire@15' && s.cancel.after === 'fan@18 horn@3 spire@15' && s.cancel.paid === 5 && s.cancel.mode === 'idle' && s.cancel.hidden === 0 && s.nothing.paid === 0 && s.nothing.mode === 'idle' && s.poor.mode === 'idle' && s.poor.refused === 1 && s.poor.after && s.poor.discs === 3 && s.poor.blink, JSON.stringify({ cancel: s.cancel, nothing: s.nothing, poor: s.poor }));
  check('no shell moves that was not meant to: resting at his den or over a dish without the key asks nothing; a shell picked and pressed again (“put it back”) is left where it was, a dish past the body\'s end offers nothing, and swimming over dishes does nothing; “restyle my coat” at his hoard restyles it for nothing',
    s.rest.mode === 'idle' && s.rest.verb === 'ask him to lay out your shells' && s.rest.after === 'idle' && s.careful.back === 'put it back' && s.coat.verb === 'restyle my coat' && s.careful.took === 4 && s.careful.left === null && s.careful.beyond && s.careful.passed && s.coat.was === 'scattered' && s.coat.now === 'stripes' && s.coat.purse && s.coat.restyles === 1, JSON.stringify({ rest: s.rest, careful: s.careful, coat: s.coat }));
  s = await ev(async () => { const g = window.__game, T = window.T, GD = window.GD, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
    GD.fresh(16, ['horn'], 10); GD.outside(); GD.to('den', 0, 0.2); g.setPaused(false); window.__hold = false; const away = g.QUIET.away; g.QUIET.away = 0.5; g.adrift.allow = true;
    await wait(2500); out.inGarden = g.adrift.on; window.__hold = true; g.adrift.stop?.(); GD.outside(40); g.sim(3, T.none()); window.__hold = false; await wait(2500); out.away = g.adrift.on; window.__hold = true; g.adrift.stop?.();
    g.QUIET.away = away; g.adrift.allow = false;
    // a bite still leaves its gap: shells at 6, 9 and 12; the tail bitten; 12's shell goes and the others stay where they were; grown back, 12 is empty
    GD.fresh(12, ['horn', 'fan', 'spire'], 0); const before = GD.shells(); g.run.safe = 0; g.run.hush = 0; g.bite(1, 12, null, 'biter'); g.sim(0.3, T.none()); const bitten = GD.shells(); g.run.segs = 13; g.buildFish(13); g.sim(0.2, T.none());
    out.gap = { before, bitten, grown: GD.shells() }; g.run.safe = 1e9; return out; });
  check('the idle show waits while the fish is in his garden, and starts again away from it; a bite still leaves its gap (the shells do not slide, growing back hands nothing back)',
    s.inGarden === false && s.away === true && s.gap.bitten === s.gap.before.split(' ').filter((x) => !x.endsWith('@12')).join(' ') && s.gap.grown === s.gap.bitten, JSON.stringify(s));
}

export async function gaugeChecks(ev, check) {
  let s;
  await helpers(ev);
  // the gauge as shell slots: a tick a segment, a tall one every third; a shell's sign (in its colour) over its cell, an empty socket over a free
  // one, a dotted socket over the next still growing; no "of ... slots" words; the length in metres; the toll's dark end and the food stub as before
  s = await ev(() => { const g = window.__game, T = window.T, out = {}, sc = document.getElementById('scale'), ruler = sc.querySelector('.ruler');
    const read = () => { g.sim(0.05, T.none()); const bar = document.querySelector('#scale-bar svg'), paths = [...bar.querySelectorAll('path')];
      const ticks = paths.filter((p) => /^M[\d.]+ \d+(\.\d+)?V\d+$/.test(p.getAttribute('d')) && !p.classList.contains('next'));
      return { segs: g.run.segs, ticks: ticks.length, tall: ticks.filter((p) => +p.getAttribute('d').split(' ')[1].split('V')[0] === 0).length, width: Math.round(ruler.getBoundingClientRect().width), tick: g.track.tick,
        signs: [...document.querySelectorAll('#scale-shells i.shell')].map((i) => `${i.dataset.type}@${i.dataset.seg}`).join(' '), colour: document.querySelector('#scale-shells i.shell')?.style.color || '',
        sockets: [...document.querySelectorAll('#scale-shells i.socket:not(.next)')].map((i) => i.dataset.seg).join(' '), next: document.querySelectorAll('#scale-shells i.next').length, dotted: bar.querySelectorAll('path.next').length,
        text: sc.textContent.trim(), label: sc.getAttribute('aria-label') }; };
    g.startRun(4242); g.run.safe = 1e9; g.dropShells(); out.ten = read();
    g.run.segs = 16; g.run.longest = 16; g.run.debt.whole = 16; g.buildFish(16); g.giveShell('horn'); g.giveShell('fan'); out.sixteen = read(); out.colourWant = g.SHELLS[g.run.shells[0].type].colour;
    g.run.segs = 18; g.run.longest = 18; g.run.debt.whole = 18; g.buildFish(18); out.eighteen = read();
    // the food stub, and the low warning
    g.run.food = g.growCost(18, g.mods.food) * 0.5; g.sim(0.05, T.none()); out.food = +(+sc.style.getPropertyValue('--food')).toFixed(2); // (its width follows in a fifth of a second of the page's own time)
    g.run.segs = 6; g.run.longest = 18; g.buildFish(6); g.sim(0.05, T.none()); out.low = sc.classList.contains('low'); g.startRun(4242); return out; });
  { const t = s.ten, a = s.sixteen, b = s.eighteen, want = (n) => n + 1;
    check('the length gauge is the scale as shell slots: a tick a segment and a tall one every third, a shell’s sign in its colour over its cell, an empty socket over each free cell and a dotted one over the next still growing, the length in metres, and no words about slots',
      t.ticks === want(10) && t.tall === 4 && t.sockets === '3 6 9' && t.next === 1 && t.dotted === 2 && t.signs === '' && t.width === 10 * t.tick && /^\d+\.\d m$/.test(t.text)
      && a.ticks === want(16) && a.tall === 6 && a.signs.split(' ').length === 2 && a.sockets.split(' ').length === 3 && a.next === 1 && a.width === 16 * a.tick && !/slot/i.test(a.text + t.text + b.text)
      && b.ticks === want(18) && b.tall === 7 && b.next === 0 && b.dotted === 0 && b.sockets.split(' ').length === 4 && s.food > 0.4 && s.food < 0.6 && s.low, JSON.stringify(s)); }
  // a bite: the end breaks off and falls where it was, the shells on it tumble off, the left end holds still for the beat and then the track settles
  // to its new middle; a new dive just redraws it
  s = await ev(() => { const g = window.__game, T = window.T, sc = document.getElementById('scale'), ruler = sc.querySelector('.ruler'), out = {};
    g.startRun(4242); g.run.hush = 0; g.run.segs = 18; g.run.longest = 18; g.run.debt.whole = 18; g.buildFish(18); g.dropShells(); g.giveShell('horn'); g.giveShell('fan'); g.giveShell('spire'); g.sim(0.3, T.none());
    const falls0 = sc.querySelectorAll('.track-fall').length; const before = { left: ruler.getBoundingClientRect().left, shells: g.run.shells.map((x) => x.seg).sort((p, q) => p - q).join() }; g.run.safe = 0;
    g.bite(4, g.rig.spine.length, null, 'biter'); g.sim(1 / 60, T.none());
    out.at = { segs: g.run.segs, left: +(ruler.getBoundingClientRect().left - before.left).toFixed(1), falls: sc.querySelectorAll('.track-fall').length, before: falls0, lost: sc.querySelectorAll('.track-lost').length, shells: before.shells };
    g.run.safe = 1e9; g.sim(0.15, T.none()); out.held = +(ruler.getBoundingClientRect().left - before.left).toFixed(1);
    g.sim(1.5, T.none()); const r = ruler.getBoundingClientRect(), mid = sc.getBoundingClientRect(); out.settled = { off: +((r.left + r.right) / 2 - (mid.left + mid.right) / 2).toFixed(1), x: g.track.state.x };
    g.startRun(4242); g.sim(1 / 60, T.none()); out.fresh = { x: g.track.state.x, falls: g.track.state.falls }; return out; });
  check('a bite breaks the end off the gauge where it happened: the piece falls, the shells that rode on it tumble off, the left end holds still for the beat, then the gauge settles on its new middle; a new dive only redraws it',
    s.at.segs === 14 && Math.abs(s.at.left) < 1 && s.at.before === 0 && s.at.falls === 1 && s.at.lost === 2 && Math.abs(s.held) < 1 && Math.abs(s.settled.off) < 1.5 && s.settled.x === 0 && s.fresh.x === 0, JSON.stringify(s));
}

const BR_FIGHT = /^(stalk|slam|stuck|sweep|sweeping|jab|charge|run|stomp|stomped|pinned|heave|drop|grounded|dig|under|rise|rest)$/;
export async function bribeChecks(ev, check) {
  let s;
  await helpers(ev);
  // ---- the Keeper's bribe (bribe.js; guards.js `bribe`): his stone at the edge of his ground, BRIBE.price discs laid on it as rings
  await ev(() => { const g = window.__game, none = window.T.none();
    window.BR = { g, none,
      fresh(discs, seed = 31) { g.startRun(seed); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const h of g.foes.hooks) h.y0 += 500; g.run.segs = 16; g.buildFish(16); g.discs.give(discs); g.run.safe = 0; g.run.hush = 0; g.sim(0.1, none); return window.__bribe; },
      stone() { return window.__bribe.debug.at(); },
      outside(d) { const P = window.__bribe.plan, s = this.stone(), a = P.yaw + Math.PI, x = s.x + Math.sin(a) * d, z = s.z + Math.cos(a) * d; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2.2, z), P.yaw); g.snap(); },
      // swim the head over the stone's middle at the slowest swim, press the interact key (press = false: only rest there) and let the fish be `wait` seconds; notes every state the Keeper was in
      over(wait, seen = new Set(), press = true) { const s = this.stone(); for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = s.x - h.x, dz = s.z - h.z, d = Math.hypot(dx, dz); if (d < 0.6) break; g.sim(1 / 30, { ...none, dir: { x: dx / d, y: 0, z: dz / d }, amount: 0 }); seen.add(g.guard.state.state); }
        this.verb = g.interactOffer()?.verb || null; if (press) g.interact();
        for (let t = 0; t < wait; t += 1 / 30) { g.sim(1 / 30, none); seen.add(g.guard.state.state); } return seen; },
      fight: /^(stalk|slam|stuck|sweep|sweeping|jab|charge|run|stomp|stomped|pinned|heave|drop|grounded|dig|under|rise|rest)$/,
    }; });
  // where it stands, and how it reads before anything is done: on the rift's bank to one side of his ground, out of his reach, the price laid as rings
  s = await ev(() => { const BR = window.BR, g = BR.g, b = BR.fresh(12), F = g.KEEPER_FIGHT, kg = g.world.keeperGround, s = BR.stone(), P = b.plan, r = g.world.rift, R = b.debug.R;
    const fromMiddle = Math.hypot(s.x - kg.x, s.z - kg.z), board = b.debug.board.state; let rim = -1e9; for (let i = 0; i < 24; i++) { const t = i / 24 * Math.PI * 2; rim = Math.max(rim, r.in(s.x + Math.sin(t) * R, s.z + Math.cos(t) * R)); }
    return { price: g.BRIBE.price, fromMiddle: +fromMiddle.toFixed(1), head: +(fromMiddle - R - g.INTERACT.reach).toFixed(1), reach: F.leash + 7, rings: board.price, filled: board.have, bank: !P.inland, u: +P.u.toFixed(1), wide: +r.w(P.u).toFixed(1), rim: +rim.toFixed(2) }; });
  check('the Keeper’s stone stands on the rift’s bank to one side of his ground (20 m or more along it, the rift at least 5 m wide there, its rim over a metre from the rift’s line), out of his reach (no head that can pay there is within his leash and 7 m of his ground’s middle), its price laid as rings, filled for the discs carried',
    s.price === 40 && s.bank && Math.abs(s.u) >= 20 && s.wide >= 5 && s.rim < -1 && s.head > s.reach + 1 && s.rings === 40 && s.filled === 12, JSON.stringify(s));
  // how far he reaches, measured: a fish held at the edge of what he takes up with, on the stone's side, for 30 s of fight; every shape of his (shell, legs, claws, blows) against the stone's paying zone
  s = await ev(() => { const BR = window.BR, g = BR.g, T = window.T, b = BR.fresh(40), G = g.guard, S = G.state, kg = g.world.keeperGround, st = BR.stone(), R = b.debug.R, r = g.world.rift;
    const hx = st.x - kg.x, hz = st.z - kg.z, hd = Math.hypot(hx, hz), ux = hx / hd, uz = hz / hd; g.run.safe = 1e9; let most = 0, states = new Set(), blows = 0;
    const far = () => { for (const sh of G.shapes(g.sctx)) { if (sh.role === 'fish' || !sh.r) continue; for (const p of [sh.a, sh.b]) if (p && p.lengthSq() > 1) most = Math.max(most, Math.hypot(p.x - kg.x, p.z - kg.z) + (sh.r || 0)); } };
    for (let k = 0; k < 6; k++) { const turn = (k - 2.5) * 0.18, a = Math.atan2(ux, uz) + turn, d = 17.5 + (k % 2) * 1.5, x = kg.x + Math.sin(a) * d, z = kg.z + Math.cos(a) * d; T.put(x, g.world.height(x, z) + 1.6, z, Math.atan2(-Math.sin(a), -Math.cos(a)));
      for (let t = 0; t < 5; t += 1 / 20) { g.sim(1 / 20, BR.none); far(); states.add(S.state); if (S.pending) blows++; } }
    const zone = Math.hypot(st.x - kg.x, st.z - kg.z) - R - g.INTERACT.reach; return { most: +most.toFixed(1), zone: +zone.toFixed(1), margin: +(zone - most).toFixed(1), fought: [...states].filter((x) => BR.fight.test(x)).join() }; });
  check('measured: in 30 s of fight with a fish at the edge of his reach on the stone’s side, nothing of his (shell, legs, claws, any blow’s shape) came within 1.5 m of where a head can pay at the stone', s.fought && s.margin > 1.5, JSON.stringify(s));
  // a fish resting at the stone, unpaid, body behind it, for 20 s: not taken up with, nothing lost, nothing of his within 3 m of it; and one that fled a fight
  // along the bank from his ground and rests there (its body trailing back toward him) is not reached either
  s = await ev(() => { const BR = window.BR, g = BR.g, T = window.T, out = {};
    const watch = (secs) => { const G = g.guard, S = G.state, seg0 = g.run.segs, b0 = S.bites; let near = 1e9; for (let t = 0; t < secs; t += 1 / 20) { g.sim(1 / 20, BR.none); for (const sh of G.shapes(g.sctx)) { if (sh.role === 'fish') continue; for (const j of g.rig.joints) for (const p of [sh.a, sh.b]) if (p) near = Math.min(near, Math.hypot(p.x - j.x, p.z - j.z) - (sh.r || 0)); } }
      return { lost: seg0 - g.run.segs, bites: S.bites - b0, near: +near.toFixed(1), state: S.state }; };
    BR.fresh(12); BR.outside(10); g.run.safe = 0; BR.over(0.1, new Set(), false); out.rest = watch(20);
    { BR.fresh(12); const G = g.guard, S = G.state, kg = g.world.keeperGround, st = BR.stone(); g.run.safe = 1e9; T.put(kg.x + (st.x - kg.x) * 0.35, g.world.height(kg.x, kg.z) + 2, kg.z + (st.z - kg.z) * 0.35, Math.atan2(kg.x - st.x, kg.z - st.z));
      let t = 0; while (!BR.fight.test(S.state) && t < 8) { g.sim(0.05, BR.none); t += 0.05; } out.fighting = S.state; BR.over(0.1, new Set(), false); g.run.safe = 0; out.fled = watch(15); }
    return out; });
  check('a fish resting at the stone, unpaid, is not reached: none of his shapes within 3 m of any part of it in 20 s, nothing lost; nor one that fled a fight along the bank to it and rests there',
    s.rest.lost === 0 && s.rest.bites === 0 && s.rest.near > 3 && BR_FIGHT.test(s.fighting) && s.fled.lost === 0 && s.fled.bites === 0 && s.fled.near > 1.5, JSON.stringify(s));
  // resting on it with his price, the key not pressed, pays nothing
  s = await ev(() => { const BR = window.BR, g = BR.g, b = BR.fresh(46); BR.outside(14); g.sim(0.5, BR.none); BR.over(3, new Set(), false); return { verb: BR.verb, discs: g.discs.count, paid: b.state.paid, bribed: g.guard.bribed }; });
  check('resting on the Keeper’s stone with his price pays nothing (“bribe the Keeper” shows over it, and only the key pays)', s.verb === 'bribe the Keeper' && s.discs === 46 && s.paid === 0 && !s.bribed, JSON.stringify(s));
  // too few: nothing is taken, the rings blink, the rift stays shut, and he does not take up with the fish
  s = await ev(() => { const BR = window.BR, g = BR.g, b = BR.fresh(12); BR.outside(14); g.sim(0.5, BR.none); const seen = BR.over(3);
    return { discs: g.discs.count, refused: b.state.refused, blink: b.debug.board.state.blink > 0 || b.state.log.some((l) => l.kind === 'refused'), done: g.guard.done, bribed: g.guard.bribed, shut: g.guard.seal.state.open < 0, met: g.guard.state.met, fought: [...seen].filter((x) => BR.fight.test(x)).join(), said: g.teach.learned['say:keeper-poor'] || false }; });
  check('with too few discs nothing is taken: the empty rings blink, a line says so, the rift stays shut, and the Keeper does not take up with the fish', s.discs === 12 && s.refused >= 1 && s.blink && !s.done && !s.bribed && s.shut && !s.met && !s.fought, JSON.stringify(s));
  // enough: exactly the price is taken, the rift opens, no fight begins, and nothing of the beaten Keeper's is given
  s = await ev(() => { const BR = window.BR, g = BR.g; delete g.nest.feats.guard; const b = BR.fresh(46); BR.outside(14); g.sim(0.5, BR.none); const shells0 = g.field.items.length, lying0 = g.discs.debug.lying(), segs0 = g.run.segs, seen = BR.over(2);
    const paid = { discs: g.discs.count, paid: b.state.paid, bribed: g.guard.bribed, done: g.guard.done, beaten: g.guard.beaten, open: g.guard.seal.state.open >= 0 };
    for (let t = 0; t < 40 && g.guard.state.state !== 'settled'; t += 0.25) { g.sim(0.25, BR.none); seen.add(g.guard.state.state); }
    const r = g.world.rift, w = g.world.goal; return { ...paid, after: g.discs.count, settled: g.guard.state.state, fought: [...seen].filter((x) => BR.fight.test(x)).join(), met: g.guard.state.met, segs: g.run.segs - segs0, shells: g.field.items.length - shells0, lying: g.discs.debug.lying() - lying0, feat: !!g.nest.feats.guard, limbs: g.guard.debug.limbs().length, aside: +Math.hypot(g.guard.pos.x - BR.stone().x, g.guard.pos.z - BR.stone().z).toFixed(1), offRift: +(-r.in(g.guard.pos.x, g.guard.pos.z)).toFixed(1), edge: g.KEEPER_FIGHT.edge }; });
  check('with enough discs the stone takes exactly the price (46 carried, 6 left), the rift opens with no fight, and none of the beaten Keeper’s rewards is given (no discs burst out, no shell, no Horn, no legs to eat); he takes them, steps aside and settles', s.discs === 6 && s.after === 6 && s.paid === 40 && s.bribed && s.done && !s.beaten && s.open && !s.fought && !s.met && s.segs === 0 && s.shells === 0 && s.lying === 0 && !s.feat && s.limbs === 0 && s.settled === 'settled' && s.offRift > s.edge, JSON.stringify(s));
  // paid, he never attacks: a fish lying under him, across his front and against his legs for twelve seconds loses nothing; a ram rings off him and hurts nothing
  s = await ev(() => { const BR = window.BR, g = BR.g, T = window.T, G = g.guard, S = G.state; g.run.safe = 0; g.run.hush = 0; const segs0 = g.run.segs, bites0 = S.bites, seen = new Set();
    for (const [dx, dz] of [[0, 0], [3, 0], [0, 3], [-3, 1], [2, -2], [0, -4]]) { T.put(G.pos.x + dx, g.world.height(G.pos.x, G.pos.z) + 1.6, G.pos.z + dz, Math.atan2(-dx, -dz)); for (let t = 0; t < 2; t += 0.05) { g.sim(0.05, BR.none); seen.add(S.state); } }
    const legs0 = S.leg.join(), hits0 = S.hits; let rams = 0; for (let i = 0; i < 4; i++) { g.sim(0.6, BR.none); const sh = G.debug.solids().find((x) => x.leg === i), r = G.ram(sh.a.clone().lerp(sh.b, 0.5), 2); if (r && r.bounced) rams++; }
    // and over the open rift the fish goes down
    const r = g.world.rift; T.put(r.x + r.tx * 14 + r.nx * r.mid(14), r.y - 9, r.z + r.tz * 14 + r.nz * r.mid(14), 0); g.sim(0.3, BR.none);
    return { lost: segs0 - g.run.segs, bites: S.bites - bites0, danger: S.danger, states: [...seen].join(), legs: S.leg.join() === legs0, hits: S.hits - hits0, rams, open: S.open, run: g.run.state }; });
  check('a paid Keeper never attacks: a fish lying under him, across his front and against his legs loses nothing; a ram rings off and hurts no leg; and the rift takes the fish down', s.lost <= 0 && s.bites === 0 && s.states === 'settled' && s.legs && s.hits === 0 && s.rams === 4 && !s.open && s.run === 'descend', JSON.stringify(s));
  // a fight already begun: swim out of his reach to the stone and pay, at the same price
  s = await ev(() => { const BR = window.BR, g = BR.g, T = window.T; BR.fresh(40); const G = g.guard, S = G.state, kg = g.world.keeperGround, s = BR.stone(); g.run.safe = 1e9;
    T.put(kg.x + (s.x - kg.x) * 0.3, g.world.height(kg.x, kg.z) + 2, kg.z + (s.z - kg.z) * 0.3, Math.atan2(kg.x - s.x, kg.z - s.z)); let t = 0; while (!BR.fight.test(S.state) && t < 8) { g.sim(0.05, BR.none); t += 0.05; } const fighting = S.state;
    BR.over(2.5); g.sim(0.2, BR.none); return { fighting, bribed: G.bribed, discs: g.discs.count, open: G.seal.state.open >= 0, state: S.state }; });
  check('a fight already begun can be ended the same way: out of his reach, at his stone, at the same price', /stalk|slam|sweep|jab|charge|stomp|heave/.test(s.fighting) && s.bribed && s.discs === 0 && s.open && /paid|take/.test(s.state), JSON.stringify(s));
  // paid with the fish resting at the stone the whole time: his walk aside never comes back across the stone (from the moment he turns away, ever farther
  // from it), and he settles away from the rift; nothing is lost. How near his legs come to the resting fish, and whether they shove it, is measured and said
  s = await ev(() => { const BR = window.BR, g = BR.g; BR.fresh(46); const G = g.guard, S = G.state; BR.outside(10); g.run.safe = 0; BR.over(0.1); const st = BR.stone(), seg0 = g.run.segs, r = g.world.rift;
    let legNear = 1e9, legNearIn = '', shove = 0, back = 0, last = null, closest = 1e9, from = null; const h0 = g.rig.snout.clone();
    for (let t = 0; t < 40 && S.state !== 'settled'; t += 1 / 20) { g.sim(1 / 20, BR.none); const d = Math.hypot(G.pos.x - st.x, G.pos.z - st.z);
      if (S.state === 'aside') { if (from === null) from = d; if (last !== null && d < last - 0.02) back = Math.max(back, last - d); closest = Math.min(closest, d); last = d; }
      for (const sh of G.debug.solids()) { if (sh.leg < 0) continue; for (const j of g.rig.joints) for (const p of [sh.a, sh.b]) { const q = Math.hypot(p.x - j.x, p.z - j.z) - sh.r; if (q < legNear) { legNear = q; legNearIn = S.state; } } }
      shove = Math.max(shove, g.rig.snout.distanceTo(h0)); }
    return { settled: S.state, lost: seg0 - g.run.segs, asideFrom: +(from ?? -1).toFixed(1), asideClosest: +closest.toFixed(1), cameBack: +back.toFixed(2), settledFrom: +Math.hypot(G.pos.x - st.x, G.pos.z - st.z).toFixed(1), offRift: +(-r.in(G.pos.x, G.pos.z)).toFixed(1), legNear: +legNear.toFixed(2), legNearIn, headMoved: +shove.toFixed(2) }; });
  check('paid while resting at the stone: his walk aside goes away from the stone and never back across it, he settles off the rift, and nothing is lost (how near his legs come to the resting fish is in the detail)',
    s.settled === 'settled' && s.lost === 0 && s.cameBack < 0.1 && s.asideClosest >= s.asideFrom - 0.1 && s.settledFrom > s.asideFrom + 5 && s.offRift > 5, JSON.stringify(s));
  // the default adventure camera, behind a fish that pays at the stone: the seal beside it is in the picture as it opens
  s = await ev(() => { const BR = window.BR, g = BR.g, THREE = g.THREE, mode = g.feel.mode; g.setMode('look'); BR.fresh(46); BR.outside(10); const P = window.__bribe.plan; g.cam.yaw = P.yaw + Math.PI; g.cam.pitch = 0.34; g.cam.ease = null; g.sim(1.5, BR.none); BR.over(0.1); const P2 = P, r = g.world.rift, cam = g.camera;
    const opened = g.guard.seal.state.open >= 0; g.sim(0.7, BR.none); cam.updateMatrixWorld(true); let seen = 0, tried = 0; const o = window.__bribe.debug.at(), dx = o.x - P.x, dz = o.z - P.z;
    for (const du of [-4, 0, 4]) for (const k of [-0.5, 0, 0.5]) { const u = P.u + du, a = r.mid(u) + k * r.w(u), p = new THREE.Vector3(r.x + dx + r.tx * u + r.nx * a, r.y - r.step, r.z + dz + r.tz * u + r.nz * a).project(cam); tried++; if (p.z < 1 && Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95) seen++; }
    const out = { mode: g.feel.mode, opened, seen, tried, open: +g.guard.seal.state.open.toFixed(2) }; g.setMode(mode); return out; });
  check('with the adventure camera behind a fish that came to the stone from inland (the view as it was left, looking the way the fish swam in) and pays, the seal beside it opens in the picture (most of nine points on it in view)', s.mode === 'look' && s.opened && s.seen >= 5, JSON.stringify(s));
  // a new dive's Keeper is unpaid; and in bands 2 to 4 the keepers take no bribe
  s = await ev(() => { const BR = window.BR, g = BR.g; BR.fresh(46); BR.outside(10); BR.over(2); const was = g.guard.bribed; g.startRun(31); g.sim(0.1, BR.none); const fresh = { bribed: g.guard.bribed, done: g.guard.done, shut: g.guard.seal.state.open < 0, paid: window.__bribe.state.paid };
    const others = []; for (const f of [1, 2, 3]) { g.enterFloor(f, false); g.sim(0.1, BR.none); others.push({ kind: g.guard.kind, stone: !!window.__bribe, takes: g.guard.bribe({ x: 0, z: 0 }), done: g.guard.done }); } g.startRun(31);
    return { was, fresh, others }; });
  check('a new dive’s Keeper must be paid again; the Shearer, the Lamplighter and the Warden have no stone and take no bribe', s.was && !s.fresh.bribed && !s.fresh.done && s.fresh.shut && s.fresh.paid === 0 && s.others.map((o) => o.kind).join() === 'shearer,lamplighter,warden' && s.others.every((o) => !o.stone && !o.takes && !o.done), JSON.stringify(s));
}

export async function bindChecks(ev, check, page, openTouch) {
  let s;
  await helpers(ev);
  // the defaults: R and Triangle / Y, both free before it; listed in the Keys chapter as one more action, rebindable as the others
  await ev(() => { const g = window.__game; if (g.run.state !== 'play') g.startRun(4242); g.setPaused(true); }); await page.click('#btn-binds'); await page.waitForTimeout(150);
  s = await ev(() => { document.getElementById('bind-reset').click(); const g = window.__game, b = g.binds, keysUsing = (code) => Object.entries(b.keys).filter(([, ks]) => ks.includes(code)).map(([a]) => a), padUsing = (n) => Object.entries(b.pad).filter(([, v]) => v === n).map(([a]) => a);
    const rows = document.getElementById('bind-grid')?.textContent || '', slot = document.querySelector('#bind-grid button[data-a="interact"][data-k="0"]')?.textContent;
    const out = { key: b.keys.interact, pad: b.pad.interact, R: keysUsing('KeyR'), three: padUsing(3), listed: /Interact: trade or bribe/.test(rows), slot }; g.setPaused(false); return out; });
  check('the interact action is bound to R and to Triangle / Y (button 3) by default, nothing else uses either, and the Keys chapter lists it to be rebound',
    s.key.join() === 'KeyR' && s.pad === 3 && s.R.join() === 'interact' && s.three.join() === 'interact' && s.listed && s.slot === 'R', JSON.stringify(s));
  // a real R pressed at the crabs' table buys; pressed away from anything, nothing happens
  await ev(() => { const g = window.__game, T = window.T; g.setPaused(false); g.startRun(4242); g.run.safe = 1e9; g.discs.give(100); g.sim(0.3, T.none()); const sd = window.__sand, tb = sd.debug.table, yaw = 0.4, x = tb.x - Math.sin(yaw) * (tb.size + 4), z = tb.z - Math.cos(yaw) * (tb.size + 4);
    T.put(x, g.world.height(x, z) + 1.6, z, yaw); g.sim(0.1, T.none()); });
  await page.keyboard.press('KeyR'); await ev(() => window.__game.sim(0.05, window.T.none()));
  const away = await ev(() => ({ busy: !!window.__sand.state.market.busy, discs: window.__game.discs.count }));
  await ev(() => { const g = window.__game, T = window.T, tb = window.__sand.debug.table, yaw = 0.4, x = tb.x - Math.sin(yaw) * (tb.size + 1), z = tb.z - Math.cos(yaw) * (tb.size + 1);
    T.put(x, g.world.height(x, z) + 1.6, z, yaw); g.sim(0.05, T.none()); const h = g.rig.snout; T.put(g.rig.pos.x + x - h.x, g.rig.pos.y, g.rig.pos.z + z - h.z, yaw); g.sim(0.1, T.none()); });
  const chip = await ev(() => document.getElementById('prompt').textContent);
  await page.keyboard.press('KeyR'); await ev(() => window.__game.sim(0.05, window.T.none()));
  s = { away, chip, near: await ev(() => ({ busy: !!window.__sand.state.market.busy, discs: window.__game.discs.count })) };
  await ev(() => window.__game.startRun(4242));
  check('R pressed at the crabs’ table buys the shell (the chip read “R buy the shell”); pressed with nothing in reach, nothing happens', !s.away.busy && s.away.discs === 100 && s.chip === 'Rbuy the shell' && s.near.busy && s.near.discs < 100, JSON.stringify(s));
  // on a touch screen: a button that is there only while something is in reach, with the word on it, and a tap does it
  if (openTouch) { const tp = await openTouch(); const tev = (fn, a) => tp.evaluate(fn, a); await helpers(tev);
    const far = await tev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.run.safe = 1e9; g.discs.give(100); g.sim(0.3, T.none()); return { hidden: document.getElementById('btn-act').hidden }; });
    const near = await tev(() => { const g = window.__game, T = window.T, tb = window.__sand.debug.table, yaw = 0.4, x = tb.x - Math.sin(yaw) * (tb.size + 1), z = tb.z - Math.cos(yaw) * (tb.size + 1);
      T.put(x, g.world.height(x, z) + 1.6, z, yaw); g.sim(0.05, T.none()); const h = g.rig.snout; T.put(g.rig.pos.x + x - h.x, g.rig.pos.y, g.rig.pos.z + z - h.z, yaw); g.sim(0.1, T.none());
      const b = document.getElementById('btn-act'); return { hidden: b.hidden, word: b.textContent, shown: getComputedStyle(b).display !== 'none', chip: document.getElementById('prompt').textContent }; });
    await tp.tap('#btn-act'); const after = await tev(() => { window.__game.sim(0.05, window.T.none()); return { busy: !!window.__sand.state.market.busy, hidden: document.getElementById('btn-act').hidden }; });
    s = { far, near, after }; await tp.context().close();
    check('on a touch screen a Buy button shows only while the crabs’ table is in reach (the chip says “buy the shell” with no key), and a tap buys', s.far.hidden && !s.near.hidden && s.near.word === 'Buy' && s.near.shown && s.near.chip === 'buy the shell' && s.after.busy && s.after.hidden, JSON.stringify(s)); }
}
