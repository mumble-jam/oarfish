// The checks for how a bite and a shed feel (game/feel.js, FEEL; biteFeel and shed in main.js; flash and the bait's twitch and glint in tail.js;
// crunch, muffle and snap in music.js). Run by test_game.mjs; `ev` runs a function in the page, `check(name, ok, detail)` counts. The page has
// window.T from test_game.mjs. Sound cannot be heard here: the checks know only that the sounds were asked for, built without error, and when.
export async function feelChecks(ev, check) {
  let s;
  // ---- a bite that takes length: the freeze (about 0.05 s and no more), the flash on the segment it landed on, the shake, the muffle that comes back
  s = await ev(async () => { const g = window.__game, T = window.T, F = g.FEEL, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
    g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; for (const b of g.foes.biters) b.alive = false;
    g.music.unlock(); await wait(250); out.ctx = g.music.context?.state; out.started = g.music.state.started;
    T.from(0, -22, 3); T.idle(0.5); g.run.safe = 0; g.run.freeze = 0; g.feel.shake = 1; g.music.state.fx = {};
    g.feelLog.length = 0; const segs = g.run.segs, N = g.rig.spine.length, log = 0; // (the log keeps the last twenty: emptied, so one more is seen)
    out.took = g.bite(2, N - 1, null, 'biter'); out.lost = segs - g.run.segs; out.freeze = +g.run.freeze.toFixed(3); out.feel = g.feelLog.length - log;
    const U = window.__tail.U.uTailH.value; out.flash = { at: +U.x.toFixed(2), on: +U.y.toFixed(2), segs: g.run.segs };
    out.sound = { crunch: !!g.music.state.fx.crunch, grains: g.music.state.fx.crunch?.grains?.length || 0, muffle: g.music.state.fx.muffle ? +(g.music.state.fx.muffle.until - g.music.state.fx.muffle.at).toFixed(3) : null, beat: +(g.music.state.beatDur || 0).toFixed(3) };
    out.dipped = { hz: 1e9, dip: 9 }; for (let i = 0; i < 10; i++) { await wait(30); const m = g.music.muffled; if (m) { out.dipped.hz = Math.min(out.dipped.hz, Math.round(m.hz)); out.dipped.dip = Math.min(out.dipped.dip, +m.dip.toFixed(2)); } } // its deepest over the first 0.3 s (within the beat), as the audio clock runs
    // frame by frame, through tick (which honours the freeze), with nothing pressed: how long the dive holds, how the shake and the flash go
    const frames = []; let held = 0, p0 = g.rig.pos.clone();
    for (let i = 0; i < 30; i++) { g.sim(1 / 60); const moved = g.rig.pos.distanceTo(p0) > 1e-6; p0.copy(g.rig.pos); if (!moved && !frames.some((f) => f.moved)) held++; g.snap();
      frames.push({ i, moved, shook: +(g.cam.shook || 0).toFixed(3), flash: +U.y.toFixed(2) }); }
    out.held = held; out.shake = { top: Math.max(...frames.map((f) => f.shook)), gone: frames.findIndex((f, i) => i > held && f.shook === 0) }; out.flashGone = frames.findIndex((f) => f.flash === 0);
    await wait(Math.round((out.sound.beat || 0.5) * 1000) + 1400); out.back = g.music.muffled && { hz: Math.round(g.music.muffled.hz), dip: +g.music.muffled.dip.toFixed(2) };
    // the same muffle on a band of its own rendered offline, read at set moments of its own clock (the live one above runs on the audio thread, which a busy machine can starve)
    { const { createMusic } = await import('/game/music.js'); const off = new OfflineAudioContext(2, 44100 * 3, 44100), m = createMusic({ context: off }); m.unlock(); const fx = m.muffle(), at = {};
      const read = (t, k) => off.suspend(t).then(() => { const v = m.muffled; at[k] = { hz: Math.round(v.hz), dip: +v.dip.toFixed(2) }; off.resume(); });
      read(0.1, 'in'); read(+(fx.until - 0.02).toFixed(3), 'end'); read(+(fx.until + 0.25).toFixed(3), 'easing'); read(2.5, 'back'); await off.startRendering(); out.offline = { beat: +(fx.until - fx.at).toFixed(3), ...at }; }
    out.limit = F.bite.freeze; g.run.safe = 1e9; return out; });
  { const live = s.ctx === 'running';
    check('a bite that takes length holds the dive still for about a twentieth of a second (three frames at 60 a second) and no more, lights the segment it landed on (the end it left, when what it bit came off) for a fifth of a second, shakes the view a little and briefly, and plays a crunch and a muffle of one beat',
      s.took && s.lost === 2 && s.freeze === 0.05 && s.limit === 0.05 && s.feel === 1 && s.held === 3 && s.flash.on > 0.9 && s.flash.at <= s.flash.segs && s.flash.at > s.flash.segs - 1.2 && s.flashGone > 0 && s.flashGone <= 16
      && s.shake.top > 0.1 && s.shake.top <= 0.25 && s.shake.gone > s.held && s.shake.gone <= s.held + 15 && s.started && s.sound.crunch && s.sound.grains === 6 && Math.abs(s.sound.muffle - s.sound.beat) < 1e-3, JSON.stringify(s));
    const O = s.offline;
    check('the muffle dips the band for one beat (its lowpass down to 650 Hz, its level to 0.72), is on its way back a quarter of a second later, and is back within two seconds (read off a band rendered on its own clock; the live band\'s, as far as a busy machine let it be read, is in the detail)',
      O.in.hz < 700 && O.in.dip < 0.75 && O.end.hz < 700 && O.easing.hz > 2000 && O.easing.hz < 18000 && O.easing.dip > 0.72 && O.back.hz > 19000 && O.back.dip > 0.99, JSON.stringify({ offline: O, live: { ctx: s.ctx, dipped: s.dipped, back: s.back } })); }
  // ---- a bite that takes nothing does none of it: the fish safe, the Cap taking it, a dashing head
  s = await ev(() => { const g = window.__game, T = window.T, out = {};
    g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; for (const b of g.foes.biters) b.alive = false;
    T.from(0, -22, 3); T.idle(0.5); g.music.state.fx = {}; const U = window.__tail.U.uTailH.value, N = g.rig.spine.length;
    const none = () => ({ freeze: g.run.freeze, flash: U.y, jolt: g.jolt.t, fx: Object.keys(g.music.state.fx).join() });
    g.run.freeze = 0; g.run.safe = 1; out.safe = { took: g.bite(2, N, null, 'biter'), ...none() };
    g.run.safe = 0; g.rig.dashT = 0.2; out.dash = { took: g.bite(2, 1, null, 'biter'), ...none() }; g.rig.dashT = 0;
    g.giveShell('cap'); const segs = g.run.segs; g.run.safe = 0; out.cap = { took: g.bite(2, N, null, 'biter'), lost: segs - g.run.segs, shells: g.run.shells.length, ...none() };
    g.run.safe = 1e9; return out; });
  check('a bite that takes nothing does none of it: on a fish that cannot be hurt, on a dashing head, and the one the Cap takes leave no freeze, no flash, no shake and no sound of the bite\'s',
    ['safe', 'dash', 'cap'].every((k) => s[k].freeze === 0 && s[k].flash === 0 && s[k].jolt === 0 && s[k].fx === '') && s.safe.took === false && s.dash.took === false && s.cap.took === true && s.cap.lost === 0, JSON.stringify(s));
  // ---- the Screen shake dial: at off, no shake anywhere (every shake goes through the camera's one place, scaled), and it is kept
  s = await ev(() => { const g = window.__game, T = window.T, out = {}; const dial = document.getElementById('f-shake'), set = (v) => { dial.value = v; dial.dispatchEvent(new Event('input')); };
    g.startRun(4242); g.run.hush = 0; T.from(0, -22, 3); T.idle(0.3);
    const offsets = () => { const a = []; g.cam.shake = 0; g.snap(); const c0 = g.camera.position.clone(); for (const k of [0.25, 0.5, 0.7]) { g.cam.shake = k; g.snap(); a.push(+g.camera.position.distanceTo(c0).toFixed(4)); } g.cam.shake = 0; g.snap(); return a; };
    out.shipped = { dial: +dial.value, feel: g.feel.shake }; out.full = offsets();
    set(0); out.off = { feel: g.feel.shake, offsets: offsets(), saved: JSON.parse(localStorage.getItem('oarfish.feel') || '{}').shake };
    // a ram's kick, a bite and the Keeper's slam (as guards.js asks for it) with the dial off
    g.run.kick = 1; g.sim(0.05); let most = g.cam.shook; g.run.safe = 0; for (const b of g.foes.biters) b.alive = false; g.bite(1, g.rig.spine.length, null, 'biter'); for (let i = 0; i < 12; i++) { g.sim(1 / 60); most = Math.max(most, g.cam.shook); }
    out.off.played = +most.toFixed(3); out.off.jolt = g.FEEL.bite.shake.amp;
    set(50); out.half = { feel: g.feel.shake, offsets: offsets() }; set(100); out.back = { feel: g.feel.shake, saved: JSON.parse(localStorage.getItem('oarfish.feel') || '{}').shake };
    g.run.safe = 1e9; return out; });
  check('the Screen shake dial ships at full; at off nothing shakes the view (a ram, a bite, a shake as big as the Keeper\'s slam), at half it is half, and the setting is kept',
    s.shipped.dial === 100 && s.shipped.feel === 1 && s.full.every((d) => d > 0) && s.off.feel === 0 && s.off.offsets.every((d) => d === 0) && s.off.played === 0 && s.off.saved === 0 && s.half.feel === 0.5 && s.back.feel === 1 && s.back.saved === 100, JSON.stringify(s));
  // ---- a shed: one press, instant, no freeze; the snap and a bright note in the band's chord; the burst of speed, measured
  s = await ev(async () => { const g = window.__game, T = window.T, wait = (ms) => new Promise((r) => setTimeout(r, ms)), out = {};
    g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; for (const b of g.foes.biters) b.alive = false;
    g.music.unlock(); await wait(100); T.from(0, -30, 3); T.swim(3, 0, 1); g.run.safe = 0; g.run.freeze = 0; g.music.state.fx = {};
    const before = +g.rig.speed.toFixed(2), segs = g.run.segs; g.shed(); out.cost = segs - g.run.segs; out.freeze = g.run.freeze; out.boost = g.rig.boost;
    const sn = g.music.state.fx.snap; out.snap = sn ? { note: sn.note, inChord: sn.scale.includes((((sn.note - sn.root) % 12) + 12) % 12) } : null; out.crunch = !!g.music.state.fx.crunch;
    let top = 0, at55 = null; const p0 = g.rig.pos.clone(); g.sim(1 / 60); out.moved = g.rig.pos.distanceTo(p0) > 0; // it goes on at once: the next frame moves
    for (let t = 0; t < 2.5; t += 1 / 60) { g.sim(1 / 60, { ...T.none(), dir: { x: 0, y: 0, z: 1 } }); top = Math.max(top, g.rig.speed); if (at55 === null && g.rig.speed >= 5.5) at55 = +t.toFixed(2); }
    out.speed = { before, top: +top.toFixed(2), at55, after: +g.rig.speed.toFixed(2) }; g.run.safe = 1e9; return out; });
  check('a shed is one press and instant: it sets no freeze and the very next frame moves; it plays the snap and a bright note that is in the chord the band is on (and no crunch); the burst of speed is felt: from a plain swim to over 5.5 m/s within a second',
    s.cost === 3 && s.freeze === 0 && s.moved && s.snap && s.snap.inChord && !s.crunch && s.boost === 1.6 && s.speed.before > 3 && s.speed.top > 6.5 && s.speed.at55 !== null && s.speed.at55 < 1 && s.speed.after < s.speed.top, JSON.stringify(s));
  // ---- the dropped piece twitches and glints for as long as it is bait, and stops when it is gone
  s = await ev(() => { const g = window.__game, T = window.T, out = { win: [] };
    g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500; for (const b of g.foes.biters) b.alive = false;
    T.from(0, -30, 3); T.idle(0.5); g.run.safe = 0; g.shed(); const tail = window.__tail, p = tail.state.pieces.find((q) => q.bait), e = p?.entry; if (!p) return { none: true };
    const k = p.N - 1, ang = () => 2 * Math.acos(Math.min(1, Math.abs(p.bones[k].quaternion.dot(p.q0[k]))));
    out.life = +e.life.toFixed(2);
    for (let w = 0; w < 8; w++) { let lo = 9, hi = -9, glint = 0, jerk = 0; for (let t = 0; t < 1; t += 1 / 30) { T.swim(1 / 30, 0, 1); if (!tail.state.pieces.includes(p)) break; const a = ang(); lo = Math.min(lo, a); hi = Math.max(hi, a); glint = Math.max(glint, p.glint?.visible ? p.glintK : 0); jerk = Math.max(jerk, p.jerkK); }
      out.win.push({ s: w + 1, swing: hi > lo ? +(hi - lo).toFixed(2) : 0, glint: +glint.toFixed(2), jerk: +jerk.toFixed(2), bait: e.life > 0 && !e.dead }); }
    out.gone = { kept: tail.state.pieces.includes(p), glintInScene: !!p.glint?.parent };
    out.was = +(g.FEEL ? 0.55 * Math.exp(-6 / 2.6) : 0).toFixed(3); g.run.safe = 1e9; return out; });
  { const bait = s.win?.filter((w) => w.bait) || [];
    check('the dropped piece keeps twitching and glinting for as long as it is bait (seven seconds): every second of it it swings and a glint runs down it, as much in its last second as after its first; once it has gone, so has its glint',
      !s.none && s.life === 7 && bait.length >= 6 && bait.every((w) => w.swing > 0.15 && w.glint > 0.6 && w.jerk > 0.3) && bait[bait.length - 1].swing > 0.6 * bait[1].swing && !s.gone.kept && !s.gone.glintInScene, JSON.stringify(s)); }
  // ---- a chasing biter peels off to the piece: measured from the press to its turning to it, to its going for the piece and not the fish, and to its reaching it
  s = await ev(() => { const g = window.__game, T = window.T, out = {};
    // two places it chases from: behind the tail and off to one side (where the piece drops is nearly ahead of it), and beside the back half (where it is well off to one side)
    for (const where of ['behind', 'beside']) {
      g.startRun(4242); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); g.enterFloor(1, false); g.sim(0.1);
      const [b, ...rest] = g.foes.biters; for (const o of rest) { o.alive = false; o.mesh.visible = false; } for (const h of g.foes.hooks) h.pos.y += 500;
      T.from(0, -30, 3); T.swim(1.5, 0, 1); g.run.safe = 0; const J = g.rig.joints, N = J.length - 1, at = where === 'behind' ? J[N] : J[Math.round(N * 0.6)];
      b.pos.set(at.x + 3, at.y, at.z - (where === 'behind' ? 1.5 : 0)); b.vel.set(0, 0, 0); b.state = 'roam'; b.cool = 0; b.t = 0;
      const fwd = { ...T.none(), dir: { x: 0, y: 0, z: 1 } }; let chased = 0; for (let t = 0; t < 0.6; t += 1 / 60) { g.sim(1 / 60, fwd); if (b.state === 'hunt') chased += 1 / 60; }
      const chasing = { state: b.state, chased: +chased.toFixed(2) }, segs = g.run.segs; g.run.freeze = 0;
      g.shed(); const piece = g.foes.pieces.find((q) => q.kind === 'decoy' && q.life > 0), off = +(b.vel.angleTo(piece.pos.clone().sub(b.pos)) * 57.3).toFixed(0);
      let state = null, turned = null, goes = null, reached = null;
      for (let t = 1 / 60; t < 4; t += 1 / 60) { g.sim(1 / 60, fwd); const to = piece.pos.clone().sub(b.pos), JJ = g.rig.joints;
        let near = Infinity; for (let j = Math.ceil((JJ.length - 1) * 0.5); j < JJ.length; j++) near = Math.min(near, b.pos.distanceTo(JJ[j]));
        if (state === null && (b.state === 'decoy' || b.state === 'chew')) state = +t.toFixed(3);
        if (turned === null && b.vel.length() > 0.3 && b.vel.angleTo(to) < 0.52) turned = +t.toFixed(3);
        if (goes === null && to.length() < near) goes = +t.toFixed(3);
        if (reached === null && b.state === 'chew') { reached = +t.toFixed(3); break; } }
      out[where] = { chasing, off, state, turned, goes, reached, lost: segs - 3 - g.run.segs }; }
    g.run.safe = 1e9; return out; });
  check('a chasing biter peels off to the dropped piece, from behind the tail and from beside the back half: it is called to it the very frame after the press, is heading for it within half a second, is nearer it than the fish within a second, reaches it within two, and the fish loses nothing more',
    ['behind', 'beside'].every((k) => { const p = s[k]; return p.chasing.state === 'hunt' && p.state !== null && p.state <= 0.02 && p.turned !== null && p.turned <= 0.5 && p.goes !== null && p.goes <= 1 && p.reached !== null && p.reached <= 2 && p.lost === 0; }), JSON.stringify(s));
  return s;
}
