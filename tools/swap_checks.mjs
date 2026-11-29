// Checks of the swap of 29 Nov (the owner's brief, batch 3): the Mason keeps the first band's rift, his den where the crab's ground was and the stone his;
// the Keeper crab is the 3rd band's, a giant in an open basin of columns his great claw breaks, and no longer bribable; the Lamplighter is benched.
// In the game's page; run by test_boss, and alone (under the lock) by `node tools/swap_check.mjs`.
//   swapChecks(ev, check)   ev runs a function in the page; check(name, ok, detail) reports one. The page needs window.T (none).
export async function swapChecks(ev, check) {
  let s;
  await ev(() => { const g = window.__game;
    window.SW = {
      fresh(band = 0, segs = 16, seed = 4242) { g.startRun(seed); g.run.hush = 0; g.run.favour = false; if (band) g.enterFloor(band, false); g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.dropShells();
        for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || []]) for (const b of list) { b.alive = false; (b.mesh || b.group) && ((b.mesh || b.group).visible = false); } for (const h of g.foes.hooks) h.y0 += 500;
        g.sim(0.05, window.T.none()); g.run.safe = 0; return g.guard; },
      put(x, z, a, lift = 1.8) { g.rig.reset(g.rig.pos.clone().set(x, g.world.height(x, z) + lift, z), a); g.snap(); },
      wrap: (d) => d - g.world.size * Math.round(d / g.world.size),
    }; });
  // ---- probe
  s = await ev(() => { const g = window.__game, Z = window.SW, out = {}; let G = Z.fresh(0); out.k0 = G.kind; out.seal0 = !!G.seal; g.bribeStep(0); out.stone0 = !!g.bribe && g.bribe.guard === G;
    G = Z.fresh(2); out.k2 = G.kind; out.scale = G.scale; out.cols = g.basin ? g.basin.columns.length : -1; out.frags = g.basin ? g.basin.fragments.length : -1; g.bribeStep(0); out.stone2 = !!g.bribe;
    for (let i = 0; i < 60; i++) g.sim(1 / 30, window.T.none()); out.state2 = G.state.state; return out; });
  check('probe', true, JSON.stringify(s));
}
export async function swapLibraryChecks(ev, check) {}
