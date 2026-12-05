// The first band's barracuda and the dazzle coat (game/barracuda.js), checked: in the page and in Node.
//   flock -w 7200 /tmp/oarfish-heavy.lock node tools/barracuda_check.mjs [page] [node] [--worlds 200] [--rates 6]
// Page (one browser): interest follows the disc count (none under BARRACUDA.shine.none copper discs' worth, all the way at `sure`); the wind-up is
// visible (stiff, the glint showing) for at least BARRACUDA.windup s before the rush; a strike costs exactly BARRACUDA.cost segments and knocks discs
// loose that drift and can be taken back; no strike under the threshold; the dazzle coat ends its interest (it turns away) and no strike comes; a ram
// in the wind-up stuns it; anything solid between them breaks its sight; the slab stands once in the first band and in no other; seeing it is kept in
// the nest and the octopus lays the dazzle coat from then on (and not before); the analytics counts; its piccolo's run on the wind-up; the library entry.
// Node: the seats and the slab in `--worlds` worlds (once each, off the nursery's way, clear of the start), and the scripted strike rates (tools/barracuda_fn.mjs).
import { openGame } from './mega_page.mjs';
import { load } from './headless.mjs';
import { layout, rates } from './barracuda_fn.mjs';
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const want = (k) => !process.argv.slice(2).some((a) => a === 'page' || a === 'node') || process.argv.includes(k);
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? +process.argv[i + 1] : d; };

if (want('page')) {
  const { page, ev, close } = await openGame({ mode: 'point', size: { width: 1000, height: 640 } });
  let errors = 0; page.on('pageerror', () => errors++);
  await ev(() => {
    const g = window.__game, T = window.T;
    // a fish of 14 segments, n copper discs (shine n), `dist` m in front of the first barracuda, lying across its view; the others put out of it
    window.BC = {
      setup(n, { style = 'scattered', dist = 7, kind = 'copper', seed = 4242 } = {}) {
        g.startRun(seed); if (g.run.floor !== 0) g.enterFloor(0, false); g.run.hush = 0; g.run.segs = 14; g.buildFish(14);
        for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; } for (const h of g.foes.hooks) h.y0 += 500;
        const B = g.barra; B.state.t = 999; const f = B.fish[0];
        for (const o of B.fish) if (o !== f) { o.state = 'cool'; o.cool = 1e9; }
        f.state = 'hang'; f.interest = 0; f.cool = 0; f.lookT = 0; f.seen = false; f.vel.set(0, 0, 0); f.pos.copy(f.home);
        // (the fish laid across its view `dist` m off, on the nearest bearing to its facing from which nothing solid stands between its eye and the fish's
        // middle, by the barracuda's own rule (barracuda.js `blocked`, against the middle joint it watches): a world's columns can stand in that lane. bed24: in world 130, the
        // frozen world, a column of the ruins 4.6 m off seat 1 hid the middle of a fish laid 12 m straight in front of it, and three checks read 'no interest')
        const T0 = g.world.size, cl = (v, a, b) => Math.max(a, Math.min(b, v)), hid = (A, P) => { const dx = P.x - A.x, dz = P.z - A.z, L2 = dx * dx + dz * dz || 1e-6;
          for (const c of g.world.solids || []) { if (c.off) continue; let cx = c.x, cz = c.z; cx += T0 * Math.round((A.x - cx) / T0); cz += T0 * Math.round((A.z - cz) / T0);
            const t = cl(((cx - A.x) * dx + (cz - A.z) * dz) / L2, 0, 1), px = A.x + dx * t - cx, pz = A.z + dz * t - cz, y = A.y + (P.y - A.y) * t; if (px * px + pz * pz > c.r * c.r) continue;
            if (c.top !== undefined ? y < c.top : Math.abs(y - c.y) < c.r) return true; } return false; };
        let a = f.yaw; this.turned = 0;
        for (const off of [0, 0.12, -0.12, 0.24, -0.24, 0.36, -0.36, 0.5, -0.5, 0.65, -0.65, 0.8, -0.8, 1, -1]) { a = f.yaw + off;
          const x = f.pos.x + Math.sin(a) * dist, z = f.pos.z + Math.cos(a) * dist, y = Math.max(g.world.height(x, z) + 1.6, f.pos.y - 1.2);
          g.rig.reset(new g.THREE.Vector3(x - Math.cos(a) * 1.2, y, z + Math.sin(a) * 1.2), a + Math.PI / 2); g.sim(0.05, T.none());
          const J = g.rig.joints, m = Math.floor((J.length - 1) / 2); if (![-3, -2, -1, 0, 1, 2, 3].some((d) => hid(f.pos, J[m + d]))) { this.turned = off; break; } } // (the joint it looks at, the middle, and three either side: the body drifts while it is watched)
        g.discs.give(n, kind); if (style !== 'scattered') g.discs.restyle(style); B.readCoat(g.run.segs);
        g.run.safe = 0; f.lookT = 0; return f; },
      // step `secs`, the fish held (no input), recording the barracuda's state each 1/30 s; until(f) stops early
      run(secs, until) { const f = g.barra.fish[0], log = []; for (let t = 0; t < secs; t += 1 / 30) { g.run.safe = Math.min(g.run.safe, 1.5); g.sim(1 / 30, T.none()); log.push({ t: +t.toFixed(3), s: f.state, i: +f.interest.toFixed(3), glint: !!f.actor.parts.glint?.visible, segs: g.run.segs, discs: g.discs.count }); if (until && until(f)) break; } return log; },
    };
  });
  // ---- interest by the disc count (copper: shine = count)
  const interest = await ev(() => { const out = {}; for (const n of [0, 10, 20, 40]) { BC.setup(n, { dist: 12 }); const log = BC.run(5); out[n] = { most: Math.max(...log.map((l) => l.i)), wound: log.some((l) => l.s === 'windup') }; } return out; });
  const S = await ev(() => window.__game.BARRACUDA.shine);
  check(`interest follows the shine: none under ${S.none} copper discs, partway at 20, full by 40 (5 s in its sight, 12 m off: out of range)`,
    interest[0].most === 0 && interest[10].most === 0 && interest[20].most > 0.3 && interest[20].most < 1 && interest[40].most >= 1 && !interest[40].wound, JSON.stringify(interest));
  // ---- the wind-up, the strike and its cost
  const strike = await ev(() => { const B = window.__game.BARRACUDA; BC.setup(40); const log = BC.run(12, (f) => f.state === 'glide'); const w0 = log.findIndex((l) => l.s === 'windup'), r0 = log.findIndex((l) => l.s === 'rush');
    const wind = log.slice(w0, r0), segs0 = log[0].segs, after = log[log.length - 1], g = window.__game;
    const loose = g.discs.debug.drifting(); const more = BC.run(4); const back = g.discs.count;
    const cool = BC.run(18); return { w0: log[w0]?.t, wind: r0 > w0 && w0 >= 0 ? +(log[r0].t - log[w0].t).toFixed(3) : null, glint: wind.filter((l) => l.glint).length / Math.max(1, wind.length), segs0, segs1: after.segs, discs0: log[0].discs, discs1: after.discs, loose, back, B: { windup: B.windup, cost: B.cost },
      again: cool.some((l) => l.s === 'windup' || l.s === 'rush'), states: [...new Set(log.map((l) => l.s))].join('>') }; });
  check(`the wind-up is shown for at least BARRACUDA.windup (${strike.B.windup} s) before the rush, the glint running down it`, strike.wind !== null && strike.wind >= strike.B.windup - 0.04 && strike.glint > 0.6, JSON.stringify({ wind: strike.wind, glint: strike.glint, states: strike.states }));
  check(`a strike costs exactly ${strike.B.cost} segment and knocks discs loose, which drift and can be taken back`, strike.segs0 - strike.segs1 === strike.B.cost && strike.discs1 < strike.discs0 && strike.loose > 0 && strike.back > strike.discs1,
    `segments ${strike.segs0}->${strike.segs1}, discs ${strike.discs0}->${strike.discs1}, drifting ${strike.loose}, after 4 s ${strike.back}`);
  check('after a strike it glides off and takes no interest for a while (no wind-up in the next 22 s)', !strike.again);
  // ---- no strike under the threshold
  const under = await ev(() => { BC.setup(11); const log = BC.run(30); return { wound: log.some((l) => l.s === 'windup'), most: Math.max(...log.map((l) => l.i)) }; });
  check('a fish wearing 11 copper discs, 7 m in front of it for 30 s, is left alone', !under.wound && under.most === 0, JSON.stringify(under));
  // ---- the dazzle coat
  const dz = await ev(() => { const g = window.__game, B = g.BARRACUDA; const f = BC.setup(40, { dist: 12 }); const a = BC.run(4); const was = f.interest; g.discs.restyle('dazzle');
    const b = BC.run(20), firstLow = b.findIndex((l) => l.i < B.notice), mid = g.rig.joints[Math.floor(g.rig.joints.length / 2)], away = Math.sin(f.yaw) * (mid.x - f.pos.x) + Math.cos(f.yaw) * (mid.z - f.pos.z) < 0;
    // and from the start in the dazzle coat, 7 m in front: never
    BC.setup(40, { style: 'dazzle' }); const c = BC.run(25);
    return { limit: +((1 - B.notice) / B.drop + 0.3).toFixed(2), was, lowAt: firstLow >= 0 ? b[firstLow].t : null, wound: b.some((l) => l.s === 'windup') || c.some((l) => l.s === 'windup'), most: Math.max(...c.map((l) => l.i)), away, ignored: f.ignored, style: g.discs.style }; });
  check('the dazzle coat ends its interest: from full it drops under the watching mark within (1 - notice) / drop s and the coat’s next reading (0.25 s), it turns its back, and no wind-up comes; worn from the start, none at all', dz.was >= 0.99 && dz.lowAt !== null && dz.lowAt <= dz.limit && !dz.wound && dz.most === 0 && dz.away && dz.ignored >= 1, JSON.stringify(dz));
  // ---- a ram in the wind-up stuns it
  const ram = await ev(() => { const g = window.__game, T = window.T; const f = BC.setup(40, { dist: 4 }); BC.run(10, (x) => x.state === 'windup');
    const ok = f.state === 'windup'; const dx = f.pos.x - g.rig.snout.x, dz = f.pos.z - g.rig.snout.z, l = Math.hypot(dx, dz);
    g.rig.yaw = Math.atan2(dx, dz); g.run.dashCool = 0; g.run.stamina = 1; // (turned on it, as a player would, and dashing)
    for (let i = 0; i < 20 && f.state === 'windup'; i++) g.sim(1 / 30, { ...T.none(), dir: { x: dx / l, y: 0, z: dz / l }, ...(i === 0 ? { dashNow: true, dash: true, dashScale: 1 } : {}), sprint: true });
    return { ok, state: f.state, rams: f.rams }; });
  check('a ram (a dash at it) in its wind-up stuns it', ram.ok && ram.state === 'stun' && ram.rams === 1, JSON.stringify(ram));
  // ---- broken sight: a column between them (a solid put in the way for the check, then taken out)
  const los = await ev(() => { const g = window.__game, f = BC.setup(40, { dist: 12 }); const m = g.rig.joints[Math.floor(g.rig.joints.length / 2)], c = { x: (f.pos.x + m.x) / 2, z: (f.pos.z + m.z) / 2, r: 1.2, top: f.pos.y + 4 };
    g.world.solids.push(c); f.lookT = 0; const log = BC.run(5); g.world.solids.splice(g.world.solids.indexOf(c), 1); return { most: Math.max(...log.map((l) => l.i)), seen: f.seen }; });
  check('anything solid between it and the fish breaks its sight (a column in the way: no interest)', los.most === 0, JSON.stringify(los));
  // ---- the slab: once in the first band, none in the others; seeing it is kept; the octopus lays the dazzle coat only after
  const slab = await ev(() => { const g = window.__game; localStorage.setItem('oarfish.nest', JSON.stringify({ ...(JSON.parse(localStorage.getItem('oarfish.nest') || '{}')), dazzle: false }));
    BC.setup(20); const named = []; g.scene.traverse((o) => { if (o.name === 'dazzle-slab') named.push(o); });
    // before: the octopus's turns do not include it
    g.sim(0.05, window.T.none()); const gd = () => window.__garden; document.getElementById('dev-octogarden').click(); g.sim(0.1, window.T.none());
    const before = []; for (let i = 0; i < 6; i++) { gd().debug.restyle(); before.push(g.discs.style); }
    document.getElementById('dev-dazzleslab').click(); g.sim(0.5, window.T.none()); const seen = g.barra.slab.seen, kept = JSON.parse(localStorage.getItem('oarfish.nest') || '{}').dazzle === true;
    document.getElementById('dev-octogarden').click(); g.sim(0.1, window.T.none()); gd().debug.restyle(); const after = g.discs.style; const turns = []; for (let i = 0; i < 6; i++) { gd().debug.restyle(); turns.push(g.discs.style); }
    g.enterFloor(1, false); g.sim(0.05, window.T.none()); let other = 0; g.scene.traverse((o) => { if (o.name === 'dazzle-slab') other++; }); const fishOther = !!g.barra;
    g.enterFloor(0, false); g.sim(0.05, window.T.none());
    return { named: named.length, before, seen, kept, after, turns, other, fishOther }; });
  check('the slab stands once in the first band and in no other band; no barracuda past the first', slab.named === 1 && slab.other === 0 && !slab.fishOther, JSON.stringify({ named: slab.named, other: slab.other }));
  check('before the slab is seen the octopus never lays the dazzle coat; seen, it is kept in the nest and the next restyle lays it, and it stays one of his turns', !slab.before.includes('dazzle') && slab.seen && slab.kept && slab.after === 'dazzle' && slab.turns.includes('dazzle'), JSON.stringify({ before: slab.before, after: slab.after, turns: slab.turns }));
  // ---- the teaching line, the instrument, analytics
  const misc = await ev(() => { const g = window.__game; g.teach.on = true; delete g.teach.learned['say:barracuda']; BC.setup(40, { dist: 12 }); BC.run(4); const line = (g.saidLog || []).some((c) => /barracuda is watching/i.test(c.text));
    const orig = g.music.glint; let called = 0; g.music.glint = (...a) => { called++; return orig.apply(g.music, a); };
    BC.setup(40); BC.run(10, (f) => f.state === 'rush'); g.music.glint = orig; return { line, called, cast: Object.keys(g.castNear()) }; });
  check('the teaching line is said when it first watches (id barracuda), and its piccolo runs up on the wind-up', misc.line && misc.called === 1 && misc.cast.includes('barracuda'), JSON.stringify(misc));
  check('no page error', errors === 0, `${errors}`);
  await close();
}

if (want('node')) {
  const L = await layout({ worlds: arg('--worlds', 200) });
  check(`the seats and the slab in ${L.worlds} worlds: one or two seats in each, a slab in each, seats 34 m or more from the start and 6 m or more clear of anything solid`, !L.bad.length && L.slab === L.worlds && Math.min(...L.start) >= 33.9 && Math.min(...L.solid) >= 5.9);
  // the nursery's way: every seat and slab clear of it (measured as layBarracuda measures)
  const game = await load(), Bm = await game.mod('barracuda.js'); let worst = Infinity, worstSlab = Infinity;
  for (let seed = 1; seed <= 200; seed++) { const { world: w, wrap } = game.build(seed, 0, { nursery: true }); const P = Bm.layBarracuda(w, seed), N = w.nursery;
    const pts = []; for (const o of N?.lessons || N?.stops || []) if (o && Number.isFinite(o.x)) pts.push(o);
    const s0 = w.spawn, gA = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z) + 1.6, ux = Math.sin(gA), uz = Math.cos(gA);
    const way = (p) => { const dx = wrap(p.x - s0.x), dz = wrap(p.z - s0.z), t = Math.max(10, Math.min(56, dx * ux + dz * uz)); return Math.hypot(dx - ux * t, dz - uz * t); };
    for (const s of P.seats) worst = Math.min(worst, way(s)); if (P.slab) worstSlab = Math.min(worstSlab, way(P.slab)); }
  check('off the nursery\'s way: every seat 26 m or more from it, the slab 24 m or more (200 worlds)', worst >= 26 && worstSlab >= 24, `seats ${worst.toFixed(1)} m, slab ${worstSlab.toFixed(1)} m`);
  const R = await rates({ worlds: arg('--rates', 6), secs: 300 });
  const by = (coat, route, style = 'scattered') => R.find((a) => a.coat === coat && a.route === route && a.style === style);
  check('scripted strike rates: no strike at 0 or 10 discs; strikes at 40; none in the dazzle coat; dodging across its lane misses', by(0, 'roam').strikes === 0 && by(10, 'roam').strikes === 0 && by(40, 'roam').strikes > 0 && by(40, 'roam', 'dazzle').strikes === 0 && by(40, 'dodge').strikes < by(40, 'roam').strikes);
}
console.log(failures ? `\n${failures} check(s) failed` : '\nall barracuda checks passed');
process.exit(failures ? 1 : 0);
