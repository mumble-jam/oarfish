// Checks of the octopus, phase 3 (octo3, 29 Nov; brief /home/claude/brief/octopus-phase3.md), in the game's page. Run by test_game, and alone (under the
// lock) by `node tools/octo3_check.mjs [bands plants cave]`. Where the garden lies over many worlds, and the hunters' homes kept clear of it, is
// tools/garden3_fn.mjs (Node).
//   octo3Checks(ev, check, only)   ev runs a function in the page; check(name, ok, detail) reports one; only: a list of parts, or null for all
export async function octo3Checks(ev, check, only = null) {
  const want = (k) => !only || only.includes(k);
  let s;
  if (want('bands')) {
    // ---- a garden on every band: the Workbench's "Go to the octopus's garden" puts the fish by it, on that band, and the chip at his den asks him
    s = await ev(() => { const g = window.__game, T = window.T, out = [];
      for (let f = 0; f < 5; f++) { g.startRun(4242); g.run.hush = 0; if (f) g.enterFloor(f, false); g.run.segs = 16; g.run.debt.whole = 16; g.run.longest = 16; g.buildFish(16); g.dropShells(); g.giveShell('horn'); g.discs.give(20); g.run.safe = 1e9;
        for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        T.idle(0.2); document.getElementById('dev-octogarden').click(); T.idle(0.5); const G = window.__garden, o = { f, floor: g.run.floor, has: !!G, msg: document.getElementById('dev-msg').textContent };
        if (G) { const P = G.plan, off = G.debug.off, d = Math.hypot(g.rig.snout.x - P.x - off.x, g.rig.snout.z - P.z - off.z), s0 = g.world.spawn;
          o.d = +d.toFixed(1); o.start = +Math.hypot(g.world.wrap(P.x - s0.x), g.world.wrap(P.z - s0.z)).toFixed(1); o.band = P.band; o.octo = 0; g.scene.traverse((x) => { if (x.name === 'octopus') o.octo++; });
          const halo = G.debug.root?.getObjectByName('column-light'); o.halo = halo ? +halo.material.opacity.toFixed(2) : 0;
          const w = { x: P.den.x + off.x, z: P.den.z + off.z }, a = P.facing + Math.PI, px = w.x - Math.sin(a) * 0.25, pz = w.z - Math.cos(a) * 0.25; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.5, pz), a); g.snap(); T.idle(0.2);
          o.verb = g.interactOffer()?.verb || null; }
        out.push(o); }
      return out; });
    check('a garden on every band: on each of the five the Workbench\'s "Go to the octopus\'s garden" puts the fish by that band\'s garden (one octopus in it), 72 m or more from the start, the chip at his den asks him; the dark bands light his column',
      s.length === 5 && s.every((o, f) => o.has && o.floor === f && o.band === f && o.d < 14 && o.start > 68 && o.octo >= 1 && o.verb === 'ask him to lay out your shells') && s[0].halo === 0 && s.slice(2).every((o) => o.halo > 0.2), JSON.stringify(s));
  }

  if (want('plants')) {
    // ---- the plants of the band: his own clumps and the band's growth round him, instanced (one piece a kind). From both cameras (the adventure camera
    // 3.5 m behind and 1.6 m over the head, the plate's 7 m behind and 10 m up), with the head over each dish, his den and his hoard from the open side,
    // no plant stands between the camera and the light over that thing (each plant taken as an upright capsule as tall as it is drawn, as wide as a
    // quarter of its size); and over each the chip names that very thing (the plants block nothing)
    s = await ev(() => { const g = window.__game, T = window.T, out = [];
      const segCap = (a, b, p0, p1, r) => { // does the segment a-b pass within r of the upright segment p0-p1 (sampled)
        for (let k = 0; k <= 40; k++) { const t = k / 40, x = a.x + (b.x - a.x) * t, y = a.y + (b.y - a.y) * t, z = a.z + (b.z - a.z) * t; if (t > 0.97) break; const yy = Math.max(p0.y, Math.min(p1.y, y)); if (Math.hypot(x - p0.x, y - yy, z - p0.z) < r) return true; } return false; };
      for (let f = 0; f < 5; f++) { g.startRun(4242); g.run.hush = 0; if (f) g.enterFloor(f, false); g.run.segs = 22; g.run.debt.whole = 22; g.run.longest = 22; g.buildFish(22); g.dropShells(); for (const t of ['horn', 'fan']) g.giveShell(t); g.discs.give(20); g.run.safe = 1e9;
        for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
        T.idle(0.1); document.getElementById('dev-octogarden').click(); T.idle(0.3); const G = window.__garden, P = G.plan, off = G.debug.off, M = G.debug.plantMeshes;
        const o = { f, kinds: M.length, plants: M.reduce((a, m) => a + m.count, 0), own: (P.plants || []).filter((q) => q.own).length, pieces: 0, blocked: [], names: [] };
        G.debug.root.traverse((x) => { if (x.isMesh || x.isSprite) o.pieces++; });
        const caps = (P.plants || []).map((q) => { const y = g.world.drawn(q.x, q.z); return { k: q.kind, p0: { x: q.x + off.x, y, z: q.z + off.z }, p1: { x: q.x + off.x, y: y + q.tall, z: q.z + off.z }, r: Math.max(0.1, 0.25 * q.s) }; });
        const over = (q) => { const w = { x: q.x + off.x, z: q.z + off.z }, a = P.facing + Math.PI, px = w.x - Math.sin(a) * 0.25, pz = w.z - Math.cos(a) * 0.25; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.5, pz), a); g.snap(); T.idle(0.15); return w; };
        over(P.den); g.interact(); T.idle(3.5); // his dishes open, so that every dish the body reaches offers something
        over(P.dishes[G.state.cur.findIndex((x) => x)]); g.interact(); T.idle(0.1); // a shell picked (the first lying in his dishes), so that every dish the body reaches offers something: place, swap, put back
        for (const [name, q] of [['den', P.den], ['hoard', P.hoard], ...P.dishes.slice(0, 7).map((d) => [`dish${d.i}`, d])]) { const w = over(q);
          const io = g.interactOffer(); o.names.push(io ? (io.kind === 'dish' ? `dish${io.i}` : io.kind) : null);
          const f0 = g.rig.forward, h = g.rig.snout, n = Math.hypot(f0.x, f0.z), ux = f0.x / n, uz = f0.z / n, light = { x: w.x, y: g.world.drawn(w.x, w.z) + 0.45, z: w.z };
          for (const [cam, back, up] of [['look', 3.5, 1.6], ['plate', 7, 10]]) { const c = { x: h.x - ux * back, y: h.y + up, z: h.z - uz * back }; for (const cp of caps) if (segCap(c, light, cp.p0, cp.p1, cp.r)) o.blocked.push(`${name}/${cam}/${cp.k}`); } }
        out.push(o); }
      return out; });
    check('the plants of the band grow in and round the octopus\'s garden on every band (his own clumps and the band\'s own growth, one instanced piece a kind), and from both cameras no plant stands between the camera and the light over any dish, his den or his hoard, each of which the chip still names with the head over it',
      s.length === 5 && s.every((o) => o.plants >= 40 && o.own >= 8 && o.kinds >= 4 && o.kinds <= 12 && !o.blocked.length && o.names.join() === 'den,hoard,dish0,dish1,dish2,dish3,dish4,dish5,dish6'), JSON.stringify(s));
  }
  if (want('cave')) {
    // ---- he hides: the Workbench's "Frighten the octopus" brings a Tail-biter that chases the fish by his garden: he goes into his cave within 1.5 s
    // (at the spot inside its mouth), nothing is offered at his den or his dishes and the chip says he is hiding; the shells in his dishes stay where
    // they lie; the hunter gone, he is out and trading again within his `out` seconds and two more; the line is said once
    s = await ev(() => { const g = window.__game, T = window.T, out = {}; g.startRun(4242); g.run.hush = 0; g.enterFloor(1, false); g.run.segs = 22; g.run.debt.whole = 22; g.run.longest = 22; g.buildFish(22); g.dropShells(); for (const t of ['horn', 'fan', 'spire']) g.giveShell(t); g.discs.give(30); g.run.safe = 1e9;
      for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      T.idle(0.1); document.getElementById('dev-octogarden').click(); T.idle(0.3); const G = window.__garden, P = G.plan, off = G.debug.off, O = G.debug.octo;
      const over = (q) => { const w = { x: q.x + off.x, z: q.z + off.z }, a = P.facing + Math.PI, px = w.x - Math.sin(a) * 0.25, pz = w.z - Math.cos(a) * 0.25; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.5, pz), a); g.snap(); T.idle(0.15); };
      over(P.den); g.interact(); T.idle(3.5); out.mode = G.state.mode; const before = G.debug.items.map((it) => `${it.type}@${it.dish}`).join(); const shells = g.run.shells.map((x) => `${x.type}@${x.seg}`).sort().join();
      // the fish held at his den, a grown Tail-biter brought 9 m behind it, awake: it chases; he hides
      g.run.safe = 0; const n0 = g.foes.biters.length; g.foes.bring(g.rig.pos.x - Math.sin(g.rig.yaw) * 9, g.rig.pos.z - Math.cos(g.rig.yaw) * 9); const b = g.foes.biters[g.foes.biters.length - 1]; out.brought = g.foes.biters.length - n0;
      let t = 0; for (; t < 4 && !G.state.hide.on; t += 1 / 30) g.sim(1 / 30, T.none()); out.hideAfter = +t.toFixed(2); out.biter = b.state; g.run.safe = 1e9; T.idle(1.5);
      out.inCave = +Math.hypot(O.x - P.cave.in.x, O.z - P.cave.in.z).toFixed(2); out.mood = G.debug.rig.pose.mood; out.flat = +(G.debug.rig.pose.flat ?? 1).toFixed(2);
      over(P.den); out.offerDen = g.interactOffer()?.verb || null; out.notice = G.state.notice?.verb || null; out.chip = document.getElementById('prompt')?.textContent || '';
      over(P.dishes[2]); out.offerDish = g.interactOffer()?.verb || null; out.keyDoes = g.interact(); out.after = G.debug.items.map((it) => `${it.type}@${it.dish}`).join(); out.same = out.after === before; out.shellsSame = g.run.shells.map((x) => `${x.type}@${x.seg}`).sort().join() === shells;
      out.said = !!g.teach.learned['say:garden-hide'];
      // the hunter gone: out again, and his den offers again
      b.alive = false; b.mesh.visible = false; t = 0; for (; t < 8 && G.state.hide.on; t += 1 / 30) g.sim(1 / 30, T.none()); out.outAfter = +t.toFixed(2); T.idle(1.5); over(P.den); out.offerBack = g.interactOffer()?.verb || null; out.mode2 = G.state.mode;
      return out; });
    check('he hides: a Tail-biter chasing the fish by his garden (the Workbench\'s "Frighten the octopus" brings one) sends him into his cave within 1.5 s, flat, at its mouth; while he hides his den and his dishes offer nothing, the key does nothing, the chip says he is hiding, the shells in his dishes and on the body stay as they were; the hunter gone, he is out within 5 s and his den offers again; the line is said',
      s.mode === 'open' && s.brought === 1 && s.hideAfter <= 1.5 && s.inCave < 0.3 && s.mood === 'hide' && s.flat < 0.7 && !s.offerDen && !s.offerDish && !s.keyDoes && /hiding/.test(s.notice || '') && /hiding/.test(s.chip) && s.same && s.shellsSame && s.outAfter <= 5 && s.offerBack === 'take your shells back' && s.said, JSON.stringify(s));
    // ---- a shell in his arms when the threat comes: put into the dish the plan has for it (and a shell knocked out of it into the other), nothing lost;
    // taken back afterwards, the body has exactly the new order
    s = await ev(() => { const g = window.__game, T = window.T, out = {}; g.startRun(4242); g.run.hush = 0; g.run.segs = 22; g.run.debt.whole = 22; g.run.longest = 22; g.buildFish(22); g.dropShells(); for (const t of ['horn', 'fan', 'spire']) g.giveShell(t); g.discs.give(30); g.run.safe = 1e9;
      for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group).visible = false; }
      T.idle(0.1); document.getElementById('dev-octogarden').click(); T.idle(0.3); const G = window.__garden, P = G.plan, off = G.debug.off, O = G.debug.octo;
      const over = (q) => { const w = { x: q.x + off.x, z: q.z + off.z }, a = P.facing + Math.PI, px = w.x - Math.sin(a) * 0.25, pz = w.z - Math.cos(a) * 0.25; g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.5, pz), a); g.snap(); T.idle(0.15); };
      over(P.den); g.interact(); T.idle(3.5); out.start = G.state.cur.map((x) => x || '-').join(' ');
      over(P.dishes[4]); g.interact(); over(P.dishes[5]); g.interact(); // a swap of neighbours: he walks, reaches, carries
      for (let t = 0; t < 6 && !(O.job && (O.job.phase === 'carry' || O.job.phase === 'down')); t += 0.05) g.sim(0.05, T.none()); out.phase = O.job?.phase || null;
      G.debug.frighten(3); T.idle(0.1); out.hid = G.state.hide.on; out.jobAfter = !!O.job; T.idle(1);
      out.plan = G.state.cur.map((x) => x || '-').join(' '); out.lying = P.dishes.map((d) => { const it = G.debug.items.find((q) => q.dish === d.i); return it ? it.type : '-'; }).join(' '); out.items = G.debug.items.length;
      for (let t = 0; t < 10 && (G.state.hide.on || G.state.hide.out || G.state.jobs.length || O.job); t += 0.25) g.sim(0.25, T.none());
      over(P.den); g.interact(); T.idle(5); out.body = g.run.shells.map((x) => `${x.type}@${x.seg}`).sort().join(' '); out.mode = G.state.mode; out.paid = G.state.paid;
      return out; });
    check('a shell in his arms when he must hide is put into the dish the plan has for it, and the one it swaps with into the other: nothing lost; after he comes out, "take your shells back" puts them on the body in that order, for his fee',
      s.hid && !s.jobAfter && s.plan === s.lying && s.items === 3 && s.plan !== s.start && s.mode === 'idle' && s.paid === 5 && s.body.split(' ').length === 3, JSON.stringify(s));
  }
}
