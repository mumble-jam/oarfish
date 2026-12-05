// Checks of the batch of 29 Nov evening (batch2), in the game's page. Run by test_game, and alone (under the lock) by `node tools/batch2_check.mjs`.
//   batch2Checks(ev, check)   ev runs a function in the page; check(name, ok, detail) reports one. The page needs window.T (none), as every suite makes it.
// 1 the Mason is bribed, not paid (the Keeper's stone until the swap of 29 Nov); 2 the octopus's garden: swimming away brings the shells back in the order laid out; 3 the shell's label while
// sorting (specimen.js) and at the crabs' stall; 4 the garden eels' meadow without its wall; 5 the puffer's favour (favour.js).
export async function batch2Helpers(ev) {
  await ev(() => { const g = window.__game, none = () => window.T.none();
    window.B2 = {
      fresh(segs = 22, shells = ['horn', 'fan', 'spire'], discs = 30) { g.startRun(4242); g.run.hush = 0; g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs);
        for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        g.dropShells(); for (const t of shells) g.giveShell(t); if (discs) g.discs.give(discs); g.run.safe = 1e9; g.sim(0.1, none()); return window.__garden; },
      // the head right over one of his things, from the open side, let be a moment
      over(kind, i = 0) { const G = window.__garden, P = G.plan, w = G.debug.where(kind, i), o = G.debug.off, a = P.facing + Math.PI, x = w.x + o.x - Math.sin(a) * 0.25, z = w.z + o.z - Math.cos(a) * 0.25;
        g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), a); g.snap(); g.sim(0.15, none()); },
      press(kind, i = 0, wait = 0.2) { this.over(kind, i); g.interact(); g.sim(wait, none()); },
      open() { const G = window.__garden; this.press('den', 0, 0.2); for (let t = 0; t < 6 && G.state.mode !== 'open'; t += 0.1) g.sim(0.1, none()); return G.state.mode; },
      work() { const G = window.__garden; for (let t = 0; t < 40 && (G.state.jobs.length || G.debug.octo.job); t += 0.25) g.sim(0.25, none()); },
      // the fish put `d` m out of the garden on the start's side (past his ground and `leave`), heading away
      away(d = 12) { const G = window.__garden, P = G.plan, o = G.debug.off, x = P.x + o.x + Math.sin(P.facing) * (P.R + d), z = P.z + o.z + Math.cos(P.facing) * (P.R + d); g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 2, z), P.facing); g.snap(); },
      until(fn, secs = 8) { let t = 0; for (; t < secs && !fn(); t += 0.05) g.sim(0.05, none()); return +t.toFixed(2); },
      shells: () => g.run.shells.map((s) => `${s.type}@${s.seg}`).sort().join(' '),
      gauge() { g.sim(1 / 60, none()); return [...document.querySelectorAll('#scale-shells i.shell')].map((i) => `${i.dataset.type}@${i.dataset.seg}`).sort().join(' '); },
    }; });
}
export async function batch2Checks(ev, check, { touch = null } = {}) {
  let s;
  await batch2Helpers(ev);

  // ---- 1. the words: the Mason is bribed (the first band's keeper since the swap of 29 Nov; the crab, now the 3rd band's, takes none)
  s = await ev(() => { const g = window.__game, T = window.T, B = window.B2; B.fresh(14, [], 0); g.run.safe = 0; document.getElementById('dev-keeperstone').click(); T.idle(0.3); const st = window.__bribe.debug.at();
    for (let t = 0; t < 20; t += 1 / 30) { const h = g.rig.snout, dx = st.x - h.x, dz = st.z - h.z, dd = Math.hypot(dx, dz); if (dd < 0.6) break; g.sim(1 / 30, { ...T.none(), dir: { x: dx / dd, y: 0, z: dz / dd }, amount: 0 }); }
    const o = g.interactOffer(); g.run.safe = 1e9; return { verb: o?.verb, word: o?.word, btn: document.getElementById('btn-act').textContent, seen: window.__bribe && g.BRIBE ? g.BRIBE.words.seen : '', paid: g.BRIBE?.words.paid || '' }; });
  check('the Mason\'s stone offers "bribe the Mason" (the touch button "Bribe"), and no line of his says pay', s.verb === 'bribe the Mason' && s.word === 'Bribe' && !/\bpa(y|id)\b/i.test(s.seen + s.paid), JSON.stringify(s));

  // ---- 2. the garden: swimming away brings them back in the order laid out
  // the tail's horn (dish 6, segment 21) placed at the head (dish 0); then the fan (dish 5) picked and not placed; then the fish swims away
  s = await ev(() => { const g = window.__game, T = window.T, B = window.B2, out = {}; const G = B.fresh(), purse0 = g.discs.count; out.before = B.shells(); out.gaugeBefore = B.gauge();
    out.mode = B.open(); B.press('dish', 6); B.press('dish', 0); B.work(); B.press('dish', 5); out.sel = G.state.sel; out.plan = G.state.cur.map((t) => t || '-').join(' ');
    B.away(); g.sim(1 / 30, T.none()); out.closing = G.state.mode; out.how = G.state.result?.how; out.paidAt = purse0 - g.discs.count; // (the fee is asked as they set off)
    out.flights = G.debug.items.filter((it) => it.fly).sort((a, b) => b.fly.t - a.fly.t).map((it) => `${it.type}>${it.fly.seg}`).join(' '); // the order they fly in: the first to set off first
    out.t = B.until(() => G.state.mode === 'idle'); out.after = B.shells(); out.gaugeAfter = B.gauge(); out.paid = purse0 - g.discs.count; out.hidden = G.state.hidden.size; out.said = !!g.teach.learned['say:garden-kept'];
    return out; });
  check('swimming away from the octopus\'s garden brings the shells back in the order laid out (the tail\'s horn now at the head; a fan picked and not placed back in its own place), flying head first, his fee taken once as they set off; the gauge shows the new order; a line says so',
    s.before === 'fan@18 horn@21 spire@15' && s.mode === 'open' && s.sel === 5 && s.plan.startsWith('horn') && s.closing === 'closing' && s.how === 'leave' && s.flights.split(' ')[0] === 'horn>3' && s.after === 'fan@18 horn@3 spire@15'
    && s.gaugeAfter === s.after && s.gaugeBefore === s.before && s.paid === 5 && s.paidAt === 5 && s.hidden === 0 && s.t < 4 && s.said, JSON.stringify(s));
  // nothing moved, swum away: back for nothing; a picked shell, swum away with: back where it was
  s = await ev(() => { const g = window.__game, B = window.B2, out = {}; const G = B.fresh(), purse0 = g.discs.count; B.open(); B.press('dish', 4); out.sel = G.state.sel; B.away(); B.until(() => G.state.mode === 'idle'); out.after = B.shells(); out.paid = purse0 - g.discs.count; return out; });
  check('a shell picked and not placed, swum away with, goes back to its own place, and nothing moved costs nothing', s.sel === 4 && s.after === 'fan@18 horn@21 spire@15' && s.paid === 0, JSON.stringify(s));
  // fewer discs than his fee by then: the order is kept and he takes what there is
  s = await ev(() => { const g = window.__game, B = window.B2, out = {}; const G = B.fresh(22, ['horn', 'fan', 'spire'], 5); B.open(); B.press('dish', 6); B.press('dish', 0); B.work();
    g.discs.take(3, () => g.rig.snout.clone()); g.sim(1.5, window.T.none()); out.purse = g.discs.count; B.away(); B.until(() => G.state.mode === 'idle'); out.after = B.shells(); out.left = g.discs.count; out.log = G.state.log.filter((l) => l.kind === 'paid').map((l) => l.fee); return out; });
  check('with fewer discs than his fee by the time it swims away (it had them to begin), the new order is kept and he takes what it has', s.purse === 2 && s.after === 'fan@18 horn@3 spire@15' && s.left === 0 && s.log.join() === '2', JSON.stringify(s));
  // a bite, and growth, while they lie in his dishes: back in the order laid out (what the bite took is gone)
  s = await ev(() => { const g = window.__game, B = window.B2, T = window.T, out = {};
    { const G = B.fresh(); B.open(); B.press('dish', 6); B.press('dish', 0); B.work(); g.run.safe = 0; g.bite(1, g.run.segs, null, 'biter'); g.run.safe = 1e9; g.sim(0.05, T.none()); out.how1 = G.state.result?.how; B.until(() => G.state.mode === 'idle'); out.one = B.shells(); out.segs1 = g.run.segs; }
    { const G = B.fresh(); B.open(); B.press('dish', 6); B.press('dish', 0); B.work(); g.run.safe = 0; g.bite(2, g.run.segs, null, 'biter'); g.run.safe = 1e9; g.sim(0.05, T.none()); B.until(() => G.state.mode === 'idle'); out.two = B.shells(); out.segs2 = g.run.segs; }
    { const G = B.fresh(); B.open(); B.press('dish', 6); B.press('dish', 0); B.work(); g.run.segs = 23; g.run.longest = 23; g.buildFish(23); g.sim(0.05, T.none()); out.how3 = G.state.result?.how; B.until(() => G.state.mode === 'idle'); out.grown = B.shells(); }
    return out; });
  check('a bite while they lie in his dishes brings them back in the order laid out (a bite of one: the horn at the head; a bite of two, which took the segment the horn rode on, the other two where they were laid), and so does growing',
    s.how1 === 'body' && s.segs1 === 21 && s.one === 'fan@18 horn@3 spire@15' && s.segs2 === 20 && s.two === 'fan@18 spire@15' && s.how3 === 'body' && s.grown === 'fan@18 horn@3 spire@15', JSON.stringify(s));
  // while he hides in his cave: swum away, the same
  s = await ev(() => { const g = window.__game, B = window.B2, out = {}; const G = B.fresh(); B.open(); B.press('dish', 6); B.press('dish', 0); B.work(); G.debug.frighten(8); g.sim(0.3, window.T.none()); out.hid = G.state.hide.on;
    B.away(); B.until(() => G.state.mode === 'idle'); out.after = B.shells(); return out; });
  check('while he hides in his cave, swimming away brings them back in the order laid out too', s.hid && s.after === 'fan@18 horn@3 spire@15', JSON.stringify(s));

  // ---- 3. the shell's label (specimen.js): the Workbench's "Garden labels: one at a time" (gardencards.js; since cards3d the default shows every
  // shell at once, checked by tools/garden_cards_check.mjs and test_quick), put back to all at once after
  await ev(() => window.__game.gardenLabels?.set('one'));
  const card = () => { const el = document.getElementById('specimen'), S = window.__game.specimen.state; return { shown: !!el && !el.hidden && el.classList.contains('on'), name: el?.querySelector('.nm')?.firstChild?.textContent || '', text: el?.textContent || '', wh: el?.querySelector('.wh')?.textContent || '', cost: S.rect?.cost, side: S.side, marks: el ? el.querySelectorAll('.pl svg path[fill]:not([fill="none"])').length : 0, rect: S.rect }; };
  s = await ev((cardSrc) => { const card = eval(cardSrc), g = window.__game, B = window.B2, out = {}, SH = g.SHELLS; const G = B.fresh(); B.over('dish', 4); g.prompt(); out.before = card(); B.open();
    for (const [i, t] of [[4, 'spire'], [5, 'fan'], [6, 'horn']]) { B.over('dish', i); g.prompt(); const c = card(); out[t] = { ...c, worn: c.text.includes(SH[t].worn), shed: c.text.includes(SH[t].shed), chip: document.getElementById('prompt').textContent }; }
    B.over('dish', 1); g.prompt(); out.empty = card();
    B.press('dish', 6); B.over('dish', 2); g.prompt(); out.picked = card(); B.over('dish', 4); g.prompt(); out.swap = card(); B.press('dish', 6); // (put back)
    { const P = G.plan, o = G.debug.off, x = P.x + o.x + Math.sin(P.facing) * 4.6, z = P.z + o.z + Math.cos(P.facing) * 4.6; g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), P.facing + Math.PI); g.snap(); g.sim(0.1, window.T.none()); B.press('dish', 5); g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + 1.5, z), P.facing + Math.PI); g.snap(); g.sim(0.1, window.T.none()); g.prompt(); out.carried = card(); B.press('dish', 5); }
    G.debug.frighten(4); g.sim(0.3, window.T.none()); B.over('dish', 4); g.prompt(); out.hiding = card(); return out; }, `(${card})`);
  const placeOk = (c, words) => c.shown && c.cost === 0 && c.wh.startsWith(words);
  check('at his dishes the shell in the dish in reach has its label beside the chip: its name, what it does worn and shed in the shells\' own words, and the place it stands for ("Fifth from the head", "Sixth...", "Seventh...", the last place), covering neither the chip, the dish nor the fish; none before he lays them out, none at an empty dish, none while he hides',
    !s.before.shown && placeOk(s.spire, 'Fifth from the head') && placeOk(s.fan, 'Sixth from the head') && placeOk(s.horn, 'Seventh from the head, the last place') && ['spire', 'fan', 'horn'].every((t) => s[t].name.trim().toLowerCase() === t && s[t].worn && s[t].shed) && !s.empty.shown && !s.hiding.shown, JSON.stringify(s));
  check('a shell picked: the label is that shell\'s, its place marked where it lies and where it would go ("To the third from the head (it lies seventh from the head)"), the swap named; carried with no dish in reach, it stays beside its dish',
    s.picked.shown && s.picked.name.trim() === 'Horn' && /^To the third from the head \(it lies seventh from the head\)/.test(s.picked.wh) && s.picked.marks === 2 && /swaps with the Spire/.test(s.swap.wh) && s.carried.shown && s.carried.name.trim() === 'Fan' && s.picked.cost === 0, JSON.stringify({ picked: s.picked, swap: s.swap.wh, carried: s.carried }));
  // both cameras, a few ways round: never over the chip, the dish or the fish
  s = await ev((cardSrc) => { const card = eval(cardSrc), g = window.__game, B = window.B2, out = [], mode = g.feel.mode; const G = B.fresh(); B.open();
    for (const m of ['point', 'look']) { g.setMode(m); for (const i of [4, 5, 6]) for (const turn of [0, 0.7, -0.7]) { B.over('dish', i); g.cam.yaw = g.rig.yaw + Math.PI + turn; g.sim(0.3, window.T.none()); g.prompt(); const c = card(); out.push({ m, i, turn, shown: c.shown, cost: c.cost, side: c.side }); } }
    g.setMode(mode); return out; }, `(${card})`);
  check('from the plate camera and the adventure camera, at three dishes and three turns of the view, the label shows and covers none of the chip, the dishes it is about, the fish\'s body or the gauge', s.every((c) => !c.m || c.shown) && s.every((c) => c.cost === 0), JSON.stringify(s));
  // the stall: the same label with the price
  s = await ev((cardSrc) => { const card = eval(cardSrc), g = window.__game, B = window.B2; B.fresh(16, ['horn'], 60); const sd = window.__sand, tb = sd.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2);
    g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none()); const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, window.T.none()); g.prompt();
    const o = g.interactOffer(), c = card(); return { verb: o?.verb, type: o?.type, price: o?.price, ...c, priceShown: document.querySelector('#specimen .pr b')?.textContent }; }, `(${card})`);
  check('at the hermit crabs\' stall the shell on offer has the same label, with its price in discs', s.verb === 'buy the shell' && s.shown && s.cost === 0 && s.name.trim().toLowerCase() === s.type && +s.priceShown === s.price && s.price > 0, JSON.stringify(s));
  // printed: ink on paper, dark enough; and it fades in, at once under reduced motion
  s = await ev(() => { const el = document.getElementById('specimen'), cs = getComputedStyle(el), lum = (c) => { const v = c.match(/\d+(\.\d+)?/g).slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const ink = lum(cs.color), paper = lum(cs.backgroundColor), q = getComputedStyle(el.querySelector('p i') || el), quiet = lum(q.color);
    return { ink: +((paper + 0.05) / (ink + 0.05)).toFixed(1), quiet: +((paper + 0.05) / (quiet + 0.05)).toFixed(1), fade: cs.transitionDuration, calm: matchMedia('(prefers-reduced-motion: reduce)').matches, font: getComputedStyle(el.querySelector('.nm')).fontFamily }; });
  check('the label is printed ink on paper (ink at least 7 to 1 against it, the quiet ink at least 4.5 to 1), its name in the plate\'s small caps; it fades in (none under reduced motion)', s.ink >= 7 && s.quiet >= 4.5 && /Fell English SC/.test(s.font) && (s.calm ? s.fade === '0s' : s.fade !== '0s'), JSON.stringify(s));
  if (touch) { const t = await touch(); check('on a touch screen the label comes with the chip and its button (no hover), at a dish and at the stall', t.dish.shown && t.dish.btn && t.stall.shown && t.stall.btn && t.dish.cost === 0, JSON.stringify(t)); }

  await ev(() => window.__game.gardenLabels?.set('all'));
  // ---- 4. the garden eels' meadow: no wall, a soft edge
  s = await ev(() => { const g = window.__game, B = window.B2; B.fresh(16, [], 0); g.sim(0.2, window.T.none()); const sd = window.__sand, q = g.world.quiet.sandflat, M = q.meadow, E = sd.debug.edge, holes = sd.debug.allEels;
    const ring = g.world.pieces().filter((p) => Math.abs(Math.hypot(p.x - M.x, p.z - M.z) - M.r) < 0.9 && !/tuft|grass|pebble|shell/i.test(p.name)).length;
    const near = Math.min(...E.map((p) => Math.min(...holes.map((h) => Math.hypot(h.x - p.x, h.z - p.z)))));
    const by = [0, 0, 0, 0, 0, 0]; for (const p of E) { const d = Math.hypot(p.x - M.x, p.z - M.z) - M.r; if (!p.among && d > -1 && d < 5) by[Math.floor(d + 1)]++; }
    return { ring, plants: E.length, among: E.filter((p) => p.among).length, eelgrass: E.filter((p) => p.kind === 'eelgrass').length, near: +near.toFixed(2), by, meshes: sd.debug.edgeMeshes.map((m) => `${m.name}:${m.count}`).join(' '), eels: holes.length, rule: JSON.stringify([g.SANDFLAT?.eels.calm, g.SANDFLAT?.eels.per, g.SANDFLAT?.eels.over]) }; });
  check('the garden eels\' meadow has no wall of stones round it; sea grass and eelgrass grow thickest at its edge and thin outward, a few low tufts among the holes, none on an eel\'s hole; the eels\' own rule is as it was',
    s.ring === 0 && s.plants > 150 && s.eelgrass > 30 && s.among > 4 && s.among <= 16 && s.near >= 0.3 && s.by[1] > s.by[3] && s.by[3] > s.by[5] && /meadow-seagrass:\d+ meadow-eelgrass:\d+/.test(s.meshes) && s.eels > 100 && (s.rule === 'null' || s.rule === '[null,null,null]' || s.rule === '[0.9,0.7,1.2]'), JSON.stringify(s));

  // ---- 5. the puffer's favour
  s = await ev(() => { const g = window.__game, B = window.B2, T = window.T, out = {}; B.fresh(18, ['cap'], 0); g.sim(0.1, T.none()); const mark = () => { const el = document.querySelector('#scale .favour-mark'); return !!el && !el.hidden; };
    out.none = mark(); document.getElementById('dev-favour').click(); g.sim(0.05, T.none()); out.given = g.run.favour; out.mark = mark();
    // a Tail-biter's bite: taken by the favour, before the Cap
    g.run.safe = 0; const segs = g.run.segs, owed = g.run.debt.whole - g.run.segs, from = g.rig.joints[g.rig.joints.length - 1].clone().add(new g.THREE.Vector3(0.6, 0, 0)), was = from.clone();
    out.took = g.bite(3, g.rig.spine.length, from, 'biter'); g.sim(0.05, T.none()); out.fx = g.feelLog?.slice(-1)[0]?.what; g.sim(0.4, T.none());
    out.after = { segs: g.run.segs - segs, owed: (g.run.debt.whole - g.run.segs) - owed, cap: g.run.shells.some((x) => x.type === 'cap'), favour: g.run.favour, mark: mark(), pushed: +from.distanceTo(was).toFixed(2), sound: !!g.music?.debug?.fx?.favour || null };
    // the next one: the Cap takes it
    g.run.safe = 0; g.bite(3, g.rig.spine.length, null, 'biter'); g.sim(0.1, T.none()); out.next = { segs: g.run.segs - segs, cap: g.run.shells.some((x) => x.type === 'cap') };
    // not bites: a sting and a hook pass it by
    g.run.shells = []; document.getElementById('dev-favour').click(); g.run.safe = 0; const s2 = g.run.segs; g.bite(1, g.rig.spine.length, null, 'sting'); g.sim(0.1, T.none()); g.run.safe = 0; g.bite(1, g.rig.spine.length, null, 'hook'); g.sim(0.1, T.none()); out.notBites = { lost: s2 - g.run.segs, still: g.run.favour };
    // kept across bands; not into a new dive
    g.enterFloor(1, false); g.sim(0.2, T.none()); out.band2 = { favour: g.run.favour, mark: mark() }; g.startRun(4242); g.sim(0.1, T.none()); out.newDive = { favour: g.run.favour, mark: mark() };
    return out; });
  check('the puffer\'s favour: given (the Workbench), it shows as a mark at the tail end of the gauge; a Tail-biter\'s bite then costs nothing (no length, nothing owed), is taken before the Cap, the biter is pushed back, the mark goes; the next bite the Cap takes; a sting and a hook do not use it; it is kept across bands and not into a new dive',
    !s.none && s.given && s.mark && s.took && s.after.segs === 0 && s.after.owed === 0 && s.after.cap && !s.after.favour && !s.after.mark && s.after.pushed > 1 && s.next.segs === 0 && !s.next.cap && s.notBites.lost === 2 && s.notBites.still && s.band2.favour && s.band2.mark && !s.newDive.favour && !s.newDive.mark, JSON.stringify(s));
  // the finished circle gives it
  s = await ev(() => { const g = window.__game, B = window.B2, T = window.T, kept = JSON.stringify(g.nest); g.nest.sandflat = null; B.fresh(16, [], 0); g.sim(0.2, T.none()); const sd = window.__sand, C0 = sd.debug.C0, c = sd.debug.circle.object.position;
    C0.p = 3; C0.paid = false; g.rig.reset(g.rig.pos.clone().set(c.x + 6, g.world.height(c.x + 6, c.z) + 2, c.z), 0); g.snap(); g.sim(0.3, T.none()); const out = { favour: g.run.favour, paid: C0.paid, said: !!g.teach.learned['say:favour'] };
    Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); return out; });
  check('finishing the puffer\'s circle gives the puffer\'s favour, and says so', s.favour && s.paid && s.said, JSON.stringify(s));
}
