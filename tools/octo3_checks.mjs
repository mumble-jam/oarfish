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
}
