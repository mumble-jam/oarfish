// The checks for the Settings dial "Shed: segments given up" (main.js shedN, SHED_COST 1 as shipped, SHED_MOST 3; tail.js, a short piece flicks
// whole). Run by test_game.mjs (whose page sheds three unless a check sets the dial, as here) and by tools/batch1_check.mjs. `ev` runs a function in
// the page, `check(name, ok, detail)` counts; window.T is the suites' helper.
export async function shedChecks(ev, check) {
  let s;
  // ---- one, two and three: the price, the bait it leaves, what it does not change, and the shortest body that may shed
  s = await ev(() => { const g = window.__game, T = window.T, dial = document.getElementById('f-shed'), set = (v) => { dial.value = v; dial.dispatchEvent(new Event('input')); }, out = { was: +dial.value, ship: g.SHED.shipped, most: g.SHED.most, min: g.SHED.min, n: {} };
    for (const n of [1, 2, 3]) {
      g.startRun(4242); g.run.hush = 0; for (const h of g.foes.hooks) h.y0 += 500; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
      g.run.segs = 12; g.buildFish(12); T.from(0, -22, 3); T.idle(0.3); set(n); g.run.safe = 0; const owed = g.owed(), before = g.run.segs; g.shed();
      const piece = window.__tail.state.pieces.at(-1), bait = g.foes.pieces.find((p) => p.kind === 'decoy');
      const o = { cost: before - g.run.segs, owed: g.owed() - owed, size: piece ? piece.N - piece.M : 0, isBait: !!piece?.bait, life: bait?.life, pull: bait?.pull, boost: g.rig.boost, safe: g.run.safe, said: g.feelLog.at(-1)?.n };
      // the piece writhes: its bones move against how they were cut (a piece of one has only its first bone, and that one swings now)
      const q0 = piece.bones.slice(piece.M, piece.N).map((b) => b.quaternion.clone()); let most = 0; for (let i = 0; i < 40; i++) { g.sim(1 / 30, T.none()); piece.bones.slice(piece.M, piece.N).forEach((b, k) => { most = Math.max(most, b.quaternion.angleTo(q0[k])); }); }
      o.writhe = +most.toFixed(2);
      // the shortest body that may shed is four left over: MIN_SEGS + n; one under it is told it is too short and keeps every segment
      g.startRun(4242); g.run.hush = 0; T.from(0, -22, 3); T.idle(0.2); g.run.segs = g.SHED.min + n - 1; g.buildFish(g.run.segs); g.run.safe = 0; g.shed(); o.under = g.run.segs === g.SHED.min + n - 1 && !g.foes.pieces.some((p) => p.kind === 'decoy');
      g.sim(1 / 60, T.none()); o.button = document.getElementById('btn-shed').disabled; // (drawn by the dive's frame)
      g.run.segs = g.SHED.min + n; g.buildFish(g.run.segs); g.sim(1 / 60, T.none()); o.buttonAt = document.getElementById('btn-shed').disabled; g.run.safe = 0; g.shed(); o.at = g.run.segs === g.SHED.min && g.foes.pieces.some((p) => p.kind === 'decoy');
      out.n[n] = o; }
    out.kept = JSON.parse(localStorage.getItem('oarfish.feel') || '{}').shed;
    set(out.was); g.run.safe = 1e9; return out; });
  { const n = s.n, same = (k) => n[1][k] === n[2][k] && n[2][k] === n[3][k];
    check('the Settings dial "Shed" ships at one segment and goes to three; a shed gives up what it says and leaves a bait that many segments long, not owed back; the bait lasts and calls as far, the burst of speed and the calm after it are the same at one, two and three; the piece writhes at every size',
      s.ship === 1 && s.most === 3 && [1, 2, 3].every((k) => n[k].cost === k && n[k].size === k && n[k].isBait && n[k].owed === 0 && n[k].said === k && n[k].writhe > 0.15) && same('life') && same('pull') && same('boost') && same('safe') && n[1].life === 7 && n[1].boost === 1.6 && s.kept === 3, JSON.stringify(s));
    check('the shortest body that may shed leaves four segments, as when a shed was always three (seven to shed three, six for two, five for one): one segment shorter is told it is too short, keeps every segment, and the Shed button is greyed',
      [1, 2, 3].every((k) => n[k].under && n[k].at && n[k].button === true && n[k].buttonAt === false) && s.min === 4, JSON.stringify(s)); }
  // ---- a bait of one still works: a young Tail-biter chasing the tail goes to it and chews; the teaching line says what the dial says
  s = await ev(() => { const g = window.__game, T = window.T, dial = document.getElementById('f-shed'), set = (v) => { dial.value = v; dial.dispatchEvent(new Event('input')); }, was = +dial.value, out = {};
    g.startRun(4242); g.run.hush = 0; for (const h of g.foes.hooks) h.y0 += 500; const bs = g.foes.biters.filter((b) => b.alive); const b = bs[0]; for (const o of bs) if (o !== b) { o.alive = false; o.mesh.visible = false; }
    g.run.segs = 12; g.buildFish(12); T.from(0, -22, 3); T.idle(0.3); set(1); g.run.safe = 0; const J = g.rig.joints; b.wake = 0; b.pos.copy(J[J.length - 1]); b.pos.x += 4; b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0;
    g.shed(); g.run.safe = 1e9; const seen = new Set(); for (let i = 0; i < 30; i++) { g.sim(0.1, { ...T.none(), dir: { x: 0, y: 0, z: 1 } }); seen.add(b.state); } out.states = [...seen].join(); out.lured = !!b.lured || b.state === 'chew';
    out.grade = b.grade.look;
    set(2); out.n = g.shedN();
    set(was); return out; });
  check('a one-segment bait still draws a hunter: a young Tail-biter near the tail goes to it and chews (and the dial is read at each shed: set to two, two it is)', s.lured && /decoy|chew/.test(s.states) && s.grade === 'youngbiter' && s.n === 2, JSON.stringify(s));
}
