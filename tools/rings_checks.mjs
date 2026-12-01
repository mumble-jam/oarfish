// The rings' three looks (rings.js; the Workbench's "Rings: as today / engraver's line / drifting motes"). Run by test_game; the fuller set with pictures,
// the pixel comparison against the game before the looks and the cost is tools/rings_check.mjs (alone, under the lock).
// ev: the page's evaluate; check(name, ok, detail). Leaves the look as it found it (the drifting motes on a fresh page since 1 Dec: RINGLOOK.default).
// It sets 'today' itself first, so the old line is still the one measured here, and then goes round the switch from there.
export async function ringsChecks(ev, check) {
  const r = await ev(() => {
    const g = window.__game, none = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false }, out = {};
    const was = g.rings.look, fixed = g.rings.debug.fixed, stored = localStorage.getItem('oarfish.rings');
    out.def = { def: g.RINGLOOK.default, order: g.RINGLOOK.looks.join(), was, stored }; // with nothing stored the page is on the default; a stored choice is the look
    g.rings.set('today'); g.rings.debug.fixed = null;
    g.startRun(4242); g.run.segs = 8; g.buildFish(8); g.run.safe = 1e9; g.sim(0.3, none);
    document.getElementById('dev-ringpair').click(); g.sim(1.2, none);
    const shown = g.world.schools.filter((s) => s.ring.visible); out.pair = { n: shown.length, can: shown.filter((s) => s.can).length, short: shown.filter((s) => !s.can).length };
    out.today = { cols: shown.map((s) => s.ring.material.color.getHexString()).sort().join(','), masks: shown.every((s) => s.ring.layers.mask === 1) };
    g.ringsFrame(1); out.today.drawn = !g.rings.debug.engraver.visible && !g.rings.debug.motes.visible;
    const b = document.getElementById('dev-rings'); out.looks = {};
    for (let i = 0; i < 2; i++) { b.click(); g.ringsFrame(1); const L = g.rings.look, mesh = L === 'engraver' ? g.rings.debug.engraver : g.rings.debug.motes, st = shown.map((s) => g.rings.debug.seen.get(s.ring));
      out.looks[L] = { text: b.textContent, kept: localStorage.getItem('oarfish.rings'), drawn: mesh.visible && mesh.geometry.instanceCount > 0, hidden: g.world.schools.every((s) => s.ring.layers.mask === 0 && s.arc.layers.mask === 0),
        short: st.filter((x) => x && x.short).length, long: st.filter((x) => x && !x.short).length, vis: shown.every((s) => s.ring.visible) }; }
    // a loop closed: the owner hides the ring with its swarm taken; the flourish plays on
    const sc = shown.find((s) => s.can); sc.arc.visible = true; sc.arc.geometry.setDrawRange(0, 45); g.ringsFrame(0); const left = sc.left; sc.left = 0; sc.ring.visible = sc.arc.visible = false; g.ringsFrame(0.2);
    out.closed = g.rings.debug.seen.get(sc.ring).closed; sc.left = left;
    b.click(); g.ringsFrame(1); out.back = { look: g.rings.look, masks: g.world.schools.every((s) => s.ring.layers.mask === 1), kept: localStorage.getItem('oarfish.rings') };
    g.rings.set(was); g.rings.debug.fixed = fixed; return out; });
  check('rings: the default is the drifting motes (the switch\'s order unchanged), and the page is on the stored choice or, with none, on the default',
    r.def.def === 'motes' && r.def.order === 'today,engraver,motes' && r.def.was === (r.def.stored ? JSON.parse(r.def.stored) : 'motes'), JSON.stringify(r.def));
  check('rings: the Workbench pair button shows a swarm too big and one that can be looped, at once', r.pair.can >= 1 && r.pair.short >= 1, JSON.stringify(r.pair));
  check('rings: as today, the owners\' lines are drawn as before (their colours, layer 0) and nothing of the new looks', r.today.masks && r.today.drawn && r.today.cols === 'f2faf7,ff7f96', JSON.stringify(r.today));
  for (const L of ['engraver', 'motes']) { const x = r.looks[L];
    check(`rings: ${L}: the switch draws every ring in it at once, one long enough and one too short, the owners' lines out of the picture by their layers only, kept in the browser`,
      x && x.drawn && x.hidden && x.short >= 1 && x.long >= 1 && x.vis && x.kept === JSON.stringify(L), JSON.stringify(x)); }
  check('rings: a loop closed plays its flourish after the owner has hidden the ring', r.closed > 0 && r.closed < 1, String(r.closed));
  check('rings: the switch goes round to as today, which gives the lines back', r.back.look === 'today' && r.back.masks && r.back.kept === '"today"', JSON.stringify(r.back));
}
