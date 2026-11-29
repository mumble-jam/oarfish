// The checks for the Spine's kill (game/spinekill.js, FEEL.spine; spineDeath in main.js; foes.spineKill; music.spine; lengthtrack.js pulse). Run by
// test_game.mjs and by tools/batch1_check.mjs. `ev` runs a function in the page, `check(name, ok, detail)` counts; window.T is the suites' helper.
// Sound cannot be heard here: the checks know only that it was asked for and built without error.
export async function spineChecks(ev, check) {
  let s;
  // ---- worn: each grade that can bite (a young cookiecutter in the 1st band, a kitefin in the 2nd, a Humboldt squid of a pack in the 5th) bites a fish
  // wearing the Spine and dies the Spine's death: out of the hunt, its body still drawn, quills out, lit in the shell's colour, the sound, two frames held
  // (inside the bite's three), the sign on the gauge pulsed, and then gone; of a pack only the one that struck
  s = await ev(async () => { const g = window.__game, T = window.T, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
    g.music.unlock(); await wait(200);
    for (const [band, look] of [[0, 'youngbiter'], [1, 'biter'], [4, 'humboldt']]) {
      g.startRun(4242); g.run.hush = 0; if (band) g.enterFloor(band, false); g.run.segs = 14; g.buildFish(14); T.idle(0.3);
      for (const h of g.foes.hooks) h.y0 += 500; for (const a of g.foes.anglers) { a.alive = false; a.group.visible = false; } for (const l of g.foes.leeches) { l.alive = false; l.mesh.visible = false; }
      for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      g.dropShells(); g.giveShell('spine'); g.run.shells[0].seg = 3; T.from(0, -22, 3); T.idle(0.3); // (on the third segment: a bite of three at the tail would take a Spine riding there with it, and then nothing dies of it, as the game has it)
      const J = g.rig.joints, N = g.rig.spine.length, tip = J[N];
      let b, pack = null; if (look === 'humboldt') { pack = g.foes.bringPack(tip.x + 3, tip.z); b = pack.members[0]; } else { b = g.foes.bring(tip.x + 3, tip.z, g.BITERS[look === 'youngbiter' ? 'young' : 'grown']); }
      b.pos.copy(tip); b.mesh.position.copy(tip); g.run.safe = 1e9; g.sim(1 / 60, T.none()); const M = g.rig.spine.length; b.pos.copy(g.rig.joints[M]);
      g.music.state.fx = {}; g.feelLog.length = 0; g.run.freeze = 0; g.run.safe = 0; const pulsed = g.track.state.pulsed;
      const took = g.bite(look === 'humboldt' ? 3 : look === 'biter' ? 2 : 1, M, b.pos, 'biter'); const fr = +g.run.freeze.toFixed(3);
      const d = g.spineFx.deaths.find((x) => x.h === b), o = { look: b.actor.spec.id, took, alive: b.alive, shown: b.mesh.visible, death: !!d, how: d?.how, freeze: fr, sound: !!g.music.state.fx.spine, log: g.feelLog.map((e) => e.what).join() };
      g.sim(0.2, T.none()); o.quills = d ? +Math.max(...d.quills.map((m) => m.scale.y)).toFixed(2) : 0; o.len = d ? +d.L.toFixed(2) : 0;
      const em = (b.actor.owned || []).find((m) => m.emissive); o.lit = em ? [+em.emissive.r.toFixed(2), +em.emissive.g.toFixed(2)] : null; o.pulsed = g.track.state.pulsed - pulsed;
      o.others = pack ? pack.members.filter((x) => x !== b).map((x) => x.alive).join() : '';
      g.sim(0.9, T.none()); o.turned = d ? +d.obj.quaternion.angleTo(d.q0).toFixed(2) : 0;
      g.sim(2.5, T.none()); o.after = { shown: b.mesh.visible, deaths: g.spineFx.deaths.length, left: g.scene.children.filter((c) => c.name === 'spinekill').length };
      out[look] = o; }
    out.bite = g.FEEL.bite.freeze; out.spine = g.FEEL.spine.freeze; g.run.safe = 1e9; return out; });
  { const ok = (o) => o && o.took && !o.alive && o.shown && o.death && o.how === 'worn' && o.freeze === s.bite && o.sound && /spine/.test(o.log) && o.quills > 0.15 && o.lit && o.lit[0] > 0.4 && o.lit[0] > 2 * o.lit[1] && o.pulsed >= 1 && o.turned > 0.5 && !o.after.shown && o.after.deaths === 0 && o.after.left === 0;
    check('the Spine worn: a young cookiecutter, a kitefin and a Humboldt squid that bite die the Spine\'s own death (quills out, lit in its colour, the crack and choke asked for, the sign on the gauge pulsed, convulsed and rolled, gone after about three seconds, nothing left in the scene), its hold of the dive inside the bite\'s; of a pack only the one that struck',
      ok(s.youngbiter) && ok(s.biter) && ok(s.humboldt) && s.humboldt.others === 'true,true' && s.spine < s.bite, JSON.stringify(s)); }
  // ---- shed: the Spine on the one segment shed (the Settings dial at one); a young Tail-biter reaches the bait and dies the same death; a food mote flies
  s = await ev(() => { const g = window.__game, T = window.T, dial = document.getElementById('f-shed'), set = (v) => { dial.value = v; dial.dispatchEvent(new Event('input')); }, was = +dial.value, out = {};
    g.startRun(4242); g.run.hush = 0; for (const h of g.foes.hooks) h.y0 += 500; const bs = g.foes.biters.filter((b) => b.alive), b = bs[0]; for (const o of bs) if (o !== b) { o.alive = false; o.mesh.visible = false; }
    g.run.segs = 12; g.buildFish(12); g.dropShells(); g.giveShell('spine'); out.seg = g.run.shells[0].seg; T.from(0, -22, 3); T.idle(0.3); set(1); g.run.safe = 0;
    const J = g.rig.joints; b.wake = 0; b.pos.copy(J[J.length - 1]); b.pos.x += 4; b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0;
    g.shed(); g.run.safe = 1e9; const bait = g.foes.pieces.find((p) => p.kind === 'decoy'); out.fx = bait?.fx; out.worn = g.run.shells.length;
    let d = null; for (let i = 0; i < 40 && !d; i++) { g.sim(0.1, { ...T.none(), dir: { x: 0, y: 0, z: 1 } }); d = g.spineFx.deaths.find((x) => x.h === b); }
    out.died = !!d; out.how = d?.how; out.alive = b.alive; set(was); return out; });
  check('the Spine shed with a one-segment tail: the bait carries it, and the young Tail-biter that reaches the bait dies the same death', s.seg === 12 && s.fx === 'spine' && s.worn === 0 && s.died && s.how === 'bait' && !s.alive, JSON.stringify(s));
  // ---- reduced motion: no tremble, no convulsion, no roll (the flash and the quills stay); and the Workbench's button gives the Spine and brings one of the band's grade
  s = await ev(() => { const g = window.__game, T = window.T, out = {};
    g.startRun(4242); g.run.hush = 0; T.from(0, -22, 3); T.idle(0.2); const b = g.foes.bring(g.rig.pos.x + 6, g.rig.pos.z); g.sim(1 / 60, T.none());
    g.foes.spineKill(b); const d = g.spineFx.start(b, 'worn'); d.calm = true; let most = 0; for (let i = 0; i < 60; i++) { g.spineFx.step(1 / 60); most = Math.max(most, d.obj.quaternion.angleTo(d.q0)); }
    out.calm = { turned: +most.toFixed(3), quills: +Math.max(...d.quills.map((m) => m.scale.y)).toFixed(2) };
    g.startRun(4242); g.run.hush = 0; g.dropShells(); T.from(0, -22, 3); T.idle(0.2); window.__leaf?.show?.('work'); const n0 = g.foes.biters.length;
    document.getElementById('dev-spine').click(); out.bench = { spine: g.run.shells.some((x) => x.type === 'spine'), added: g.foes.biters.length - n0, look: g.foes.biters.at(-1)?.actor.spec.id };
    g.enterFloor(4, false); g.sim(0.2, T.none()); const n4 = g.foes.biters.length; document.getElementById('dev-spine').click(); out.bench5 = { added: g.foes.biters.length - n4, look: g.foes.biters.at(-1)?.actor.spec.id, spines: g.run.shells.filter((x) => x.type === 'spine').length };
    g.setPaused?.(false); g.run.safe = 1e9; return out; });
  check('under reduced motion the dying hunter does not tremble, convulse or roll (its quills still come out); the Workbench\'s "Give me the Spine shell and bring a Tail-biter" puts the Spine on and brings one of the band\'s grade (a young one in the 1st band, a Humboldt pack in the 5th)',
    s.calm.turned < 1e-3 && s.calm.quills > 0.15 && s.bench.spine && s.bench.added === 1 && s.bench.look === 'youngbiter' && s.bench5.added === 3 && s.bench5.look === 'humboldt' && s.bench5.spines === 1, JSON.stringify(s));
}
