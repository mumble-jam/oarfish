// The checks for a different mix each dive (bloom.js MIX; the places' resting and the current) and for the reviewer's items at the sand flat and the
// reef (the meadow as colonies, the height rule, the trumpetfish's tells, its pass and its way home). Run by test_game.mjs; `ev` runs a function in
// the page, `check(name, ok, detail)` counts. The page has window.T and window.SF from test_game.mjs.
import path from 'node:path'; import { execFileSync } from 'node:child_process';
export async function mixChecks(ev, check, ROOT) {
  let s;
  // ---- the draw: over many seeds, one place rests once two are known, never one not yet been to; about two dives in five run a current
  s = await ev(() => { const M = window.__mix, all = { sandflat: true, reef: true, kelpwood: true }, out = { all: {}, two: {}, one: 0, none: 0, cur: 0, same: true };
    for (let seed = 1; seed <= 600; seed++) { const a = M.draw(seed, all); out.all[a.rest] = (out.all[a.rest] || 0) + 1; out.cur += a.current;
      const b = M.draw(seed, { sandflat: true, kelpwood: true }); out.two[b.rest] = (out.two[b.rest] || 0) + 1;
      if (M.draw(seed, { reef: true }).rest) out.one++; if (M.draw(seed, {}).rest || M.draw(seed, null).rest) out.none++;
      if (JSON.stringify(M.draw(seed, all)) !== JSON.stringify(a) || M.draw(seed, {}).current !== a.current) out.same = false; }
    out.cur = +(out.cur / 600).toFixed(3); return out; });
  check('each dive draws its own mix from its seed: with all three places known exactly one rests, each about a third of the dives; with two known only one of those two; with one or none known nothing rests; about two dives in five run a current; the same seed draws the same mix, and what is known does not change the water',
    Object.keys(s.all).sort().join() === 'kelpwood,reef,sandflat' && Object.values(s.all).every((n) => n > 150 && n < 250) && Object.keys(s.two).sort().join() === 'kelpwood,sandflat' && s.one === 0 && s.none === 0 && s.cur > 0.33 && s.cur < 0.47 && s.same, JSON.stringify(s));

  // ---- in the dive: each place rests exactly as drawn; a new player's nest has nothing resting, and coming into a place awake writes it down
  s = await ev(() => { const g = window.__game, M = window.__mix, T = window.T, kept = JSON.stringify(g.nest), out = { dives: [], fresh: [], wrote: null };
    M.allow = true; M.rest = 'drawn'; M.current = 'drawn';
    g.nest.places = { sandflat: true, reef: true, kelpwood: true };
    for (const seed of [4242, 11, 12, 13, 14, 15, 16, 17]) { g.startRun(seed); g.sim(0.3, T.none()); const m = M.now(), sd = window.__sand;
      const rests = { sandflat: !!sd?.state.rest, reef: !!g.reef.state.resting, kelpwood: !!g.kelp.state.resting }; out.dives.push({ seed, drawn: m.rest, rests: Object.keys(rests).filter((k) => rests[k]).join() }); }
    g.nest.places = null;
    for (const seed of [4242, 11, 12]) { g.startRun(seed); g.sim(0.3, T.none()); out.fresh.push([!!window.__sand?.state.rest, !!g.reef.state.resting, !!g.kelp.state.resting].some(Boolean)); }
    const q = g.world.quiet.reef; T.put(q.x, g.world.height(q.x, q.z) + 2, q.z, 0); g.sim(0.3, T.none()); out.wrote = { ...(g.nest.places || {}) }; out.stored = JSON.parse(localStorage.getItem('oarfish.nest')).places;
    Object.assign(g.nest, JSON.parse(kept)); g.nest.places = JSON.parse(kept).places ?? null; localStorage.setItem('oarfish.nest', kept); M.allow = false; return out; });
  check('in the dive each place rests exactly as the dive drew it, and only that one; a nest that has been nowhere rests nothing; coming into the reef awake writes it into the nest',
    s.dives.every((d) => d.drawn && d.rests === d.drawn) && s.fresh.every((x) => !x) && s.wrote.reef === true && s.stored?.reef === true, JSON.stringify(s));

  // ---- the sand flat resting: the eels down (a head here and there), the crabs in, the goby and shrimp down the hole, the puffer lying still in the
  // middle of its circle; a crossing is not graded and the best is kept; the circle still moves on a step with the new dive, as on a dive awake
  s = await ev(() => { const g = window.__game, M = window.__mix, T = window.T, kept = JSON.stringify(g.nest), out = {};
    g.nest.sandflat = { eels: { grade: 2, ratio: 0.9 }, circle: { p: 1, site: 0, done: 0, frags: 0, left: -1, paid: false } }; localStorage.setItem('oarfish.nest', JSON.stringify(g.nest));
    M.rest = 'sandflat'; g.startRun(4242); g.run.safe = 1e9; const q = g.world.quiet.sandflat; T.put(q.x + q.fx * 6, g.world.height(q.x, q.z) + 1.6, q.z + q.fz * 6, 0); g.sim(4, T.none()); const sd = window.__sand;
    const eels = sd.debug.allEels; out.eels = { n: eels.length, up: eels.filter((e) => e.want > 0.3).length, heads: eels.filter((e) => e.want > 0).length };
    out.out = +Math.max(...sd.debug.patches.flatMap((p) => p.a.rig.eels.map((e) => e.out))).toFixed(2);
    out.crabs = sd.debug.crabs.map((c) => c.a.rig.pose?.inn ?? c.phase).join(); out.burrows = sd.debug.burrows.map((b) => `${b.mood}:${b.k.toFixed(2)}`).join();
    out.circle = { p: sd.state.circle.p, saved: JSON.parse(localStorage.getItem('oarfish.nest')).sandflat.circle.p }; out.puffer = sd.debug.fish.object.position.distanceTo(sd.debug.circle.object.position);
    const Mm = q.meadow, a = Math.atan2(-q.fx, -q.fz) + 0.3; g.run.safe = 0; g.run.hush = 0; SF.across(Mm.x, Mm.z, a, Mm.r + 4, 1); out.crossing = sd.state.eels.last; out.best = sd.state.eels.best;
    out.prize = sd.debug.crabs.length && sd.state.market.trades;
    M.rest = 'drawn'; Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); g.startRun(4242); return out; });
  check('the sand flat resting: the eels are all down but a head here and there, the hermit crabs are drawn into their shells, the goby and shrimp are down their hole, the puffer lies in the middle of its circle; a crossing is not graded and the best is kept; the circle moved on its step with the dive all the same',
    s.eels.up === 0 && s.eels.heads > 5 && s.eels.heads < s.eels.n * 0.25 && s.out < 0.12 && /gone:0\.60,gone:0\.60/.test(s.burrows) && s.puffer < 0.6 && s.circle.p === 2 && s.circle.saved === 2 && s.crossing === null && s.best.grade === 2, JSON.stringify(s));

  // ---- the reef resting: its trumpetfish have gone off and are not seen from it, its cleaners keep in and a fish short of its longest is not mended;
  // the coral owed still grows in, and is written as seen
  s = await ev(() => { const g = window.__game, M = window.__mix, T = window.T, kept = JSON.stringify(g.nest), out = {};
    g.nest.reef = { grown: 2, seen: 0 }; M.rest = 'reef'; g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); const r = g.reef, q = r.plan, st = r.debug.st;
    out.start = r.fish.map((f) => +Math.hypot(f.pos.x - q.x, f.pos.z - q.z).toFixed(0));
    g.run.segs = 12; g.run.longest = 14; g.buildFish(12); T.put(st.x, st.top + 1.2, st.z, 0); for (let i = 0; i < 40; i++) g.sim(0.25, { ...T.none(), coil: 1, tight: true });
    out.mended = r.state.mended; out.segs = g.run.segs; out.ring = r.debug.ring.visible; out.cleaners = +st.away.toFixed(2);
    out.seen = r.fish.map((f) => f.a.object.visible); out.coral = { at: r.debug.grow.at >= 0, seen: g.nest.reef.seen, pieces: r.debug.pieces.length };
    M.rest = 'drawn'; Object.assign(g.nest, JSON.parse(kept)); g.nest.reef = JSON.parse(kept).reef ?? null; localStorage.setItem('oarfish.nest', kept); g.startRun(4242); return out; });
  check('the reef resting: its trumpetfish have gone off (60 m out, not drawn from the reef), its cleaners keep in the coral and a fish short of its longest curled up in the station is not mended; the coral owed grows in all the same and is written as seen',
    s.start.every((d) => d > 55) && s.seen.every((v) => !v) && s.mended === 0 && s.segs === 12 && !s.ring && s.cleaners > 0.9 && s.coral.at && s.coral.seen === 2 && s.coral.pieces > 0, JSON.stringify(s));

  // ---- the kelp forest resting: the box jelly lies still on the sand at the edge of its clearing; a slow fish going by does not rouse it, a dash near
  // it does: it rises, keeps the clearing a while, and settles again; the shell taken while it rests is a shell, and the best in the nest is kept
  s = await ev(() => { const g = window.__game, M = window.__mix, T = window.T, kept = JSON.stringify(g.nest), out = {};
    g.nest.kelp = { stings: 1, time: 40 }; M.rest = 'kelpwood'; g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, T.none()); const k = g.kelp, b = k.box, C = k.plan.clearing, o = k.debug.off, bed = (x, z) => g.world.height(x, z);
    out.lying = { sleep: b.sleep, over: +(b.pos.y - bed(b.pos.x, b.pos.z)).toFixed(2), edge: +(Math.hypot(b.pos.x - C.x, b.pos.z - C.z) - C.r).toFixed(1), speed: b.speed };
    const p0 = b.pos.clone(); g.sim(5, T.none()); out.still = +b.pos.distanceTo(p0).toFixed(3);
    // a slow fish 4 m off, going by
    const nx = b.pos.x + o.x + 4, nz = b.pos.z + o.z - 6; T.put(nx, bed(nx, nz) + 1.6, nz, 0); for (let i = 0; i < 40; i++) g.sim(0.1, { ...T.none(), dir: { x: 0, y: 0, z: 1 }, amount: 0 }); out.slow = b.sleep;
    // a dash beside it
    T.put(b.pos.x + o.x + 3, bed(b.pos.x, b.pos.z) + 1.6, b.pos.z + o.z, Math.PI / 2); g.sim(0.05, { ...T.none(), dir: { x: 1, y: 0, z: 0 }, dashNow: true }); g.sim(0.5, T.none()); out.dash = b.sleep; out.roused = k.state.roused;
    T.put(C.x + o.x + 30, bed(C.x, C.z) + 1.6, C.z + o.z, 0); g.sim(1.5, T.none()); out.up = { over: +(b.pos.y - bed(b.pos.x, b.pos.z)).toFixed(2) };
    for (let i = 0; i < 30; i++) g.sim(0.5, T.none()); out.again = { sleep: b.sleep, over: +(b.pos.y - bed(b.pos.x, b.pos.z)).toFixed(2) };
    // the shell, taken while it rests
    const it = k.shell; T.put(it.group.position.x - 4, it.group.position.y, it.group.position.z, Math.PI / 2); for (let i = 0; i < 30 && !it.taken; i++) g.sim(0.1, { ...T.none(), dir: { x: 1, y: 0, z: 0 }, amount: 0.3 });
    out.took = { taken: !!it.taken, kept: g.nest.kelp, rested: k.state.restedTake, best: g.run.kelp?.best };
    M.rest = 'drawn'; Object.assign(g.nest, JSON.parse(kept)); g.nest.kelp = JSON.parse(kept).kelp ?? null; localStorage.setItem('oarfish.nest', kept); g.startRun(4242); return out; });
  check('the kelp forest resting: the box jelly lies still on the sand at the edge of its clearing; a slow fish going by a few metres off leaves it lying; a dash beside it rouses it, it rises and keeps the clearing a while, then settles again; the shell taken while it rests is taken, and the best kept in the nest is not touched',
    s.lying.sleep === 'lying' && s.lying.over < 0.5 && s.lying.edge > -2.5 && s.lying.edge < 0 && s.still < 0.01 && s.slow === 'lying' && s.dash === 'up' && s.roused === 1 && s.up.over > 1.2 && s.again.sleep === 'lying' && s.again.over < 0.5
    && s.took.taken && s.took.rested && s.took.best === false && s.took.kept.stings === 1 && s.took.kept.time === 40, JSON.stringify(s));

  // ---- the current: what it changes, and that it changes nothing else. The same dive is run twice with the same inputs, still and with a current.
  s = await ev(() => { const g = window.__game, M = window.__mix, T = window.T, out = {};
    const runOnce = (cur) => { M.current = cur; g.startRun(4242); g.run.safe = 1e9; const B = g.bloom, P = B.plan; T.put(P.x - P.cur.x * (P.R + 6), g.world.height(P.x, P.z) + 3, P.z - P.cur.z * (P.R + 6), 0); g.sim(0.2, T.none());
      for (let i = 0; i < 60; i++) g.sim(0.1, T.none());
      const bells = P.bells.map((b) => ((b.at.x - B.debug.off.x - P.x) * P.cur.x + (b.at.z - B.debug.off.z - P.z) * P.cur.z)), mean = bells.reduce((a, b) => a + b, 0) / bells.length;
      const n = B.nettles[0], o = B.debug.off, seg = (p) => { const ax = n.B.x - n.A.x, ay = n.B.y - n.A.y, az = n.B.z - n.A.z, L = ax * ax + ay * ay + az * az, t = Math.max(0, Math.min(1, ((p.x - n.A.x) * ax + (p.y - n.A.y) * ay + (p.z - n.A.z) * az) / L)); return Math.hypot(p.x - n.A.x - ax * t, p.y - n.A.y - ay * t, p.z - n.A.z - az * t); };
      const tips = n.a.rig.strands.filter((x) => x.def.kind === 't').map((x) => { const p = x.st.joints[x.st.n]; return { x: p.x - o.x, y: p.y, z: p.z - o.z }; });
      const sd = (() => { const q = g.world.quiet.sandflat; T.put(q.x + q.fx * 9, g.world.height(q.x, q.z) + 1.6, q.z + q.fz * 9, 0); for (let i = 0; i < 40; i++) g.sim(0.1, T.none()); return window.__sand; })();
      return { flow: +B.state.flow.toFixed(2), mean: +mean.toFixed(2), tipsIn: tips.filter((p) => seg(p) < 0.75 + 0.5).length, tips: tips.length, sag: +(n.B.y - n.A.y).toFixed(2),
        eelFlow: +sd.debug.patches[0].a.rig.pose.flow.toFixed(2), eelsOut: +(sd.debug.patches.flatMap((p) => p.a.rig.eels.filter((e) => e.k > 0.01).map((e) => e.out)).reduce((a, b) => a + b, 0) / sd.debug.allEels.length).toFixed(2),
        water: +(g.world.water?.current.value ?? -1).toFixed(2),
        // what must not move: the squid, the nettles' bells, the swarms, the trumpetfish, the box jelly, the crabs; and the eels' rule (how near a body may come)
        same: JSON.stringify({ squid: B.squid.map((q) => [q.pos.x.toFixed(2), q.pos.z.toFixed(2), q.step]), nettles: B.nettles.map((q) => [q.pos.x.toFixed(2), q.pos.z.toFixed(2)]), swarms: g.world.schools.map((q) => [q.x.toFixed(2), q.z.toFixed(2), q.left]),
          trumpet: g.reef.fish.map((f) => [f.pos.x.toFixed(2), f.pos.z.toFixed(2), f.do]), box: [g.kelp.box.pos.x.toFixed(2), g.kelp.box.pos.z.toFixed(2)], crabs: sd.debug.crabs.map((c) => c.phase), near: sd.state.eels.near.toFixed(3), segs: g.run.segs }) }; };
    out.still = runOnce('still'); out.run = runOnce('running'); M.current = 'drawn'; g.startRun(4242); return out; });
  check('a current running: the moon jellies crowd toward the down-current side of the bloom, the nettles\' trains stream straighter and their tips stay in the line that stings, the garden eels stand lower and bend harder into it, and the plants\' value runs; the squid, the nettles\' bells, the swarms, the trumpetfish, the box jelly, the crabs and the eels\' rule are as in still water',
    s.still.flow === 0 && s.run.flow > 0.95 && s.run.mean > s.still.mean + 1.2 && s.run.tipsIn >= s.run.tips * 0.7 && s.still.tipsIn >= s.still.tips * 0.7 && s.run.sag > s.still.sag && s.run.eelFlow > 0.75 && s.still.eelFlow < 0.3 && s.run.eelsOut < s.still.eelsOut - 0.15
    && s.run.water > 0.9 && s.still.water === 0 && s.run.same === s.still.same, JSON.stringify({ ...s, still: { ...s.still, same: undefined }, run: { ...s.run, same: undefined }, sameEqual: s.run.same === s.still.same }));

  // ---- the meadow as living colonies: not rows; eels of different height, lean and tone, each its own time in its sway, all facing one way
  s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.sim(0.2, T.none()); const q = g.world.quiet.sandflat; T.put(q.x + q.fx * 9, g.world.height(q.x, q.z) + 1.6, q.z + q.fz * 9, 0); g.sim(0.3, T.none());
    const sd = window.__sand, M = q.meadow, E = sd.debug.allEels, P = sd.debug.patches, live = P.flatMap((p) => p.eels.map((e, j) => ({ e, r: p.a.rig.eels[j] })).filter((x) => x.e.here));
    const ks = live.map((x) => x.r.k), ph = new Set(live.map((x) => x.r.ph.toFixed(3))), tones = live.map((x) => x.e.tone), leans = live.map((x) => Math.abs(x.e.lx) + Math.abs(x.e.lz));
    // colonies' nearest neighbours: on hex rings they were all 3.3 m apart
    const nn = P.map((p) => Math.min(...P.filter((o) => o !== p).map((o) => Math.hypot(o.x - p.x, o.z - p.z))));
    // bare ground: the share of a fine grid inside the meadow with no eel within 0.7 m
    let bare = 0, all = 0; for (let x = -M.r; x <= M.r; x += 0.5) for (let z = -M.r; z <= M.r; z += 0.5) { if (Math.hypot(x, z) > M.r - 0.6) continue; all++; if (!E.some((e) => Math.hypot(e.x - M.x - x, e.z - M.z - z) < 0.7)) bare++; }
    const yaws = P.map((p) => p.a.rig.pose.yaw + p.turn);
    return { n: E.length, colonies: P.length, k: [Math.min(...ks).toFixed(2), Math.max(...ks).toFixed(2)], phases: ph.size, tones: [Math.min(...tones).toFixed(2), Math.max(...tones).toFixed(2)], leaning: leans.filter((l) => l > 0.1).length,
      nn: [Math.min(...nn).toFixed(1), Math.max(...nn).toFixed(1)], bare: +(bare / all).toFixed(2), inRim: E.every((e) => Math.hypot(e.x - M.x, e.z - M.z) < M.r - 0.3), facing: Math.max(...yaws) - Math.min(...yaws) < 1e-6 }; });
  check('the garden eels read as living colonies: thirteen of them, clumped, with bare sand between (colonies closer than on the old rings, and a good part of the meadow bare); every eel its own height, lean, tone and time in its sway, all still facing into the water, all inside the rim',
    s.colonies === 13 && s.n > 150 && s.n < 240 && +s.k[0] < 0.82 && +s.k[1] > 1.15 && s.phases > s.n * 0.95 && +s.tones[1] - +s.tones[0] > 0.25 && s.leaning > s.n * 0.6 && +s.nn[0] < 2.4 && s.bare > 0.25 && s.inRim && s.facing, JSON.stringify(s));

  // ---- the height rule: a body passing high over the meadow at a plain swim sends as many down as at its usual height, and earns nothing
  s = await ev(() => { const g = window.__game, T = window.T, kept = JSON.stringify(g.nest), out = {}; g.nest.sandflat = null; SF.fresh(); g.run.safe = 1e9; g.sim(0.2, T.none()); const sd = window.__sand, q = g.world.quiet.sandflat, M = q.meadow, a = Math.atan2(-q.fx, -q.fz) + 0.3;
    const go = (rise) => { const R = M.r + 4, px = M.x + Math.sin(a) * R, pz = M.z + Math.cos(a) * R; T.put(px, g.world.height(px, pz) + 1.6 + rise, pz, a + Math.PI); g.sim(0.3, T.none()); g.run.safe = 0; g.run.hush = 0; let top = 0;
      for (let t = 0; t < 40; t += 0.1) { g.sim(0.1, { ...T.none(), dir: { x: -Math.sin(a), y: 0, z: -Math.cos(a) }, amount: 1, vertical: Math.max(-1, Math.min(1, (g.world.height(g.rig.pos.x, g.rig.pos.z) + 1.6 + rise - g.rig.pos.y) * 1.5)) }); top = Math.max(top, g.rig.pos.y - g.world.height(g.rig.pos.x, g.rig.pos.z)); const h = g.rig.snout; if ((h.x - M.x) * Math.sin(a) + (h.z - M.z) * Math.cos(a) < -R) break; }
      g.sim(1, T.none()); return { ...sd.state.eels.last, high: +top.toFixed(1) }; };
    out.low = go(0); g.sim(6, T.none()); out.high = go(1.6); g.sim(6, T.none()); out.sky = go(9);
    Object.assign(g.nest, JSON.parse(kept)); localStorage.setItem('oarfish.nest', kept); SF.fresh(); return out; });
  check('a body passing high over the garden eels is seen as well as one at its usual height: a plain swim 1.6 m higher sends many down and earns nothing (it earned full marks before); only far above them (9 m) is it out of their sight, and then it has passed none and earns nothing',
    s.low.passed >= 12 && s.high.passed >= 12 && s.high.down >= s.low.down * 0.8 && s.high.grade === 0 && s.high.high > 2.6 && s.sky.down === 0 && s.sky.grade === 0, JSON.stringify(s));

  // ---- the fragment carried in the mouth is out where it can be seen: ahead of the snout, bigger than one lying, with its light beating
  s = await ev(() => { const g = window.__game, T = window.T; SF.fresh(); g.sim(0.2, T.none()); const q = g.world.quiet.sandflat; T.put(q.x + q.fx * 6, g.world.height(q.x, q.z) + 1.6, q.z + q.fz * 6, 0); g.sim(0.3, T.none()); const sd = window.__sand, f = sd.debug.fragment(); g.sim(0.2, T.none());
    const o = sd.debug.root?.position || { x: 0, z: 0 }, h = g.rig.snout, F = g.rig.forward, p = f.position.clone(); p.x += sd.debug.off?.x ?? 0; p.z += sd.debug.off?.z ?? 0;
    const ahead = (p.x - h.x) * F.x + (p.z - h.z) * F.z; return { ahead: +ahead.toFixed(2), below: +(h.y - p.y).toFixed(2), size: f.children[0].scale.x, halo: +f.userData.halo.scale.x.toFixed(2) }; });
  check('a shell fragment carried in the mouth is held out ahead of the snout, a little below it, larger than one lying on the sand and with a beating light', s.ahead > 0.15 && s.below > 0 && s.below < 0.15 && s.size > 16 && s.halo > 1.6, JSON.stringify(s));

  // ---- the trumpetfish: one hanging turns its head to a fish that comes near and a glint runs down it; a natural pass from the arch to the station at
  // a plain swim has one join; one far from home swims home and is never put back, so none vanishes in sight
  s = await ev(() => { const g = window.__game, T = window.T, out = { joins: [] };
    for (const seed of [4242, 21, 22, 23, 24, 25]) { g.startRun(seed); g.run.safe = 1e9; g.sim(0.2, T.none()); const r = g.reef, q = r.plan, G = q.gate, C = q.station;
      const a = Math.atan2(C.x - G.x, C.z - G.z), sx = G.x - Math.sin(a) * 8, sz = G.z - Math.cos(a) * 8; T.put(sx, g.world.height(sx, sz) + 1.6, sz, a); g.sim(0.3, T.none()); g.run.safe = 0; g.run.hush = 0;
      let joined = false; for (let t = 0; t < 12 && !joined; t += 0.1) { const dx = C.x - g.rig.pos.x, dz = C.z - g.rig.pos.z, d = Math.hypot(dx, dz) || 1; g.sim(0.1, { ...T.none(), dir: { x: dx / d, y: 0, z: dz / d }, amount: 1 }); joined = !!r.rider; }
      out.joins.push(joined); }
    // the hanging one looks at a fish near it
    g.startRun(4242); g.run.safe = 1e9; g.sim(0.2, T.none()); const r = g.reef, f = r.fish[0]; const ang = f.homeYaw + Math.PI - 0.8, ax = f.home.x + Math.sin(ang) * 9, az = f.home.z + Math.cos(ang) * 9; T.put(ax, g.world.height(ax, az) + 1.6, az, 0); g.run.hush = 0;
    const yaws = []; for (let i = 0; i < 30; i++) { g.sim(0.1, T.none()); yaws.push(f.yaw); }
    const toFish = Math.atan2(g.rig.snout.x - f.pos.x, g.rig.snout.z - f.pos.z), off = Math.abs(Math.atan2(Math.sin(f.yaw - toFish), Math.cos(f.yaw - toFish)));
    const homeOff = Math.abs(Math.atan2(Math.sin(f.homeYaw - toFish), Math.cos(f.homeYaw - toFish)));
    let glints = 0; for (let i = 0; i < 80; i++) { g.sim(0.05, T.none()); if (f.g.visible && f.g.material.opacity > 0.3) glints++; }
    out.look = { off: +off.toFixed(2), homeOff: +homeOff.toFixed(2), glints, size: f.a.object.scale.x.toFixed(3) };
    // far from home: carried 60 m off, shaken, and watched every tenth of a second all the way home
    f.do = 'home'; f.pos.set(f.home.x + 60, f.home.y, f.home.z); T.put(f.home.x + 70, g.world.height(f.home.x, f.home.z) + 1.6, f.home.z, 0); let jump = 0, last = f.pos.clone(), t = 0;
    for (; t < 40 && f.do !== 'hang'; t += 0.1) { g.sim(0.1, T.none()); jump = Math.max(jump, f.pos.distanceTo(last)); last.copy(f.pos); }
    out.home = { jump: +jump.toFixed(2), t: +t.toFixed(1), at: f.do };
    return out; });
  check('trumpetfish: a fish swimming the natural line from the arch to the station at a plain swim has one join it in most worlds; one hanging turns toward a fish that comes near (it was turned away) and a glint runs down it, at its own size; one 60 m from home swims all the way back, never more than a swim\u2019s length in a tenth of a second (no jump)',
    s.joins.filter(Boolean).length >= 5 && s.joins[0] && s.look.off < s.look.homeOff - 0.3 && s.look.glints >= 4 && s.home.at === 'hang' && s.home.jump < 0.6, JSON.stringify(s));

  // ---- the layout of every band is as it was (nothing here draws from a band's run of numbers)
  { const run = (...a) => execFileSync('node', [path.join(ROOT, 'tools', 'digest.mjs'), ...a, '1,2,3,777,4242', '0,1,2,3,4'], { cwd: ROOT, maxBuffer: 1 << 24 }).toString().split('\n').filter((l) => l.startsWith('seed')).join('\n');
    const was = run('--ref', 'b767049', '--without', 'hunters', '--leave', 'tables,meadow'), now = run('--without', 'hunters', '--leave', 'tables,meadow'); // (--leave tables: the sand flat's three ruined market tables, garden2) // squid-play as merged in: its own changes to the first band (the Keeper's ground, the fry) came after 2ff5016
    // (the hunters are left out: the first band has its young Tail-biters since 58001aa; that they moved nothing else, and that every other band's hunters are as they were, is checked in test_game.mjs)
    check('the mix moved nothing in any band: all five fingerprint as at b767049 (squid-play as merged in), in five worlds', was.length > 100 && was === now, now === was ? '' : now.slice(0, 300)); }
}
