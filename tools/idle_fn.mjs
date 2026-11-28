// Checks of the idle show's figures (figures.js), made in Node with no browser (tools/headless.mjs): the real rig (rig.js) led by the real show in a real
// world, at three body lengths. For the game suite, and on its own:
//   node tools/idle_fn.mjs [segs,segs,…]       prints a line per figure and length, and the verdicts
// For each figure: it starts and ends at the anchor, never goes further from it than its own size, the head keeps to the curve, no joint jumps from
// one frame to the next (the head's own speed and a little), and how much of the curve the body lies along at its best moment (the hang: how much of
// the body hangs upright while it turns). And the order: never the same figure twice running.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export async function idleFigures({ lengths = [10, 18, 26], seed = 4242 } = {}) {
  const game = await load(), THREE = game.THREE;
  const { buildOarfish } = await game.mod('oarfish.js'), { OarfishRig } = await game.mod('rig.js'), { createShow, FIG, ACT_ROOM } = await game.mod('figures.js');
  const { world, spawn } = game.build(seed, 0), ORDER = FIG.order.slice(), rows = [];
  const seg = new THREE.Line3(), q = new THREE.Vector3();
  let rs = 11; const rnd = Math.random; Math.random = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  // a spot where the show needs neither to lift nor to move the anchor
  const spot = (rig, show) => { for (const [dx, dz] of [[-30, 30], [-40, 10], [30, 40], [-20, -40], [40, -10], [10, 50]]) {
    const x = spawn.x + dx, z = spawn.z + dz; rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), 0.6); show.start(); const f = show.found; show.stop();
    if (f && f.lift === 0 && f.moved === 0) return [x, z]; } return null; };
  try {
    for (const segs of lengths) for (const name of ORDER) {
      const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: segs, merge: false, clip: false }).group);
      const run = { segs }, show = createShow({ rig, run, world: () => world, guard: () => null, sum: () => null });
      const at = spot(rig, show); if (!at) { rows.push({ segs, name, error: 'no clear spot' }); continue; }
      rig.reset(new THREE.Vector3(at[0], world.height(at[0], at[1]) + 3, at[1]), 0.6);
      FIG.order = [name]; show.next();
      const r = { segs, name, L: +rig.length.toFixed(2), start: null, end: null, far: 0, size: 0, off: 0, jump: 0, jumpAt: '', fastest: 0, cover: 0, upright: 0, secs: 0 };
      const last = rig.joints.map((j) => j.clone()); let began = false, t = 0;
      while (t < 120) {
        const inp = show.step(1 / 60); rig.update(1 / 60, inp, world); t += 1 / 60;
        const f = show.fig, inFig = show.phase === 'fig' && f && f.name === name;
        if (inFig && !began) { began = true; r.start = +rig.pos.distanceTo(show.anchor).toFixed(3); const b = f.box; r.size = +b.max.clone().sub(b.min).length().toFixed(2); /* its size: corner to corner */ r.len = +f.len.toFixed(2); r.laps = f.laps; }
        if (began && (inFig || show.phase === 'rest')) {
          r.fastest = Math.max(r.fastest, rig.speed);
          rig.joints.forEach((j, i) => { const d = j.distanceTo(last[i]); if (d > r.jump) { r.jump = d; r.jumpAt = `${show.phase} ${t.toFixed(2)} joint ${i}`; } });
        }
        if (inFig) {
          r.secs += 1 / 60;
          r.far = Math.max(r.far, rig.pos.distanceTo(show.anchor));
          let near = Infinity; for (let i = 1; i < f.pts.length; i++) near = Math.min(near, seg.set(f.pts[i - 1], f.pts[i]).closestPointToPoint(rig.pos, true, q).distanceToSquared(rig.pos)); r.off = Math.max(r.off, Math.sqrt(near)); // the head on the curve
          if (Math.round(t * 60) % 6 === 0) {
            let n = 0, k = 0; const [i0, i1] = f.core || [0, f.pts.length - 1]; for (let i = i0; i <= i1; i += 4) { /* the upright eight: the eight itself, not the ring that joins it */ k++; if (rig.joints.some((j) => j.distanceToSquared(f.pts[i]) < 0.16)) n++; } r.cover = Math.max(r.cover, n / k);
            if (name === 'hang') { let up = 0; for (let i = 1; i < rig.joints.length; i++) { const d = rig.joints[i - 1].clone().sub(rig.joints[i]).normalize(); if (d.y > 0.95) up++; } r.upright = Math.max(r.upright, up / (rig.joints.length - 1)); }
          }
        }
        rig.joints.forEach((j, i) => last[i].copy(j));
        if (began && show.phase === 'rest') { r.end = +rig.pos.distanceTo(show.anchor).toFixed(3); break; }
      }
      for (const k of ['far', 'off', 'jump', 'fastest', 'cover', 'upright', 'secs']) r[k] = +r[k].toFixed(3);
      rows.push(r);
    }
    // the order: two hundred figures dealt, never the same twice running, every one of the seven in every round
    FIG.order = ORDER.slice();
    const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: 18, merge: false, clip: false }).group);
    const show = createShow({ rig, run: { segs: 18 }, world: () => world, guard: () => null, sum: () => null }), dealt = [];
    for (let i = 0; i < 200; i++) dealt.push(show.debug.deal());
    const twice = dealt.filter((n, i) => i && n === dealt[i - 1]).length, more = Object.values(FIG.often || {}).reduce((a, b) => a + b, 0), per = 7 + more, rounds = Array.from({ length: Math.floor(dealt.length / per) }, (_, i) => { const r = dealt.slice(i * per, i * per + per); return new Set(r).size === 7 && Object.entries(FIG.often || {}).every(([n, k]) => r.filter((x) => x === n).length === 1 + k); }).every(Boolean); // a round: every one of the seven, and those dealt more often (FIG.often) that many times more
    // the whole show, dances and swims mixed, from two places (one in the open, one beside a small swarm): which acts, in what order, how far each
    // swim went from where the player left the fish, what it came near, and the largest move of any joint in a frame, joins included
    const mixed = [];
    for (const [dx, dz, expect] of [[-30, 30, 'both'], [10, 50, 'both'], [-40, 10, 'both'], [-10, 10, 'dances']]) { // (beside the swarm at -10, 10 no swim is safe: it only dances)
      const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: 14, merge: false, clip: false }).group);
      const run = { segs: 14 }, show = createShow({ rig, run, world: () => world, guard: () => null, sum: () => null });
      const x = spawn.x + dx, z = spawn.z + dz; rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), 0.6); show.allow = true; show.watch({ free: true, long: true });
      const m = { from: [dx, dz], expect, acts: [], leash: 0, near: [], jump: 0, jumpAt: '', fastest: 0, swimJump: 0 }; const last = rig.joints.map((j) => j.clone()); let was = null;
      for (let t = 0; t < 300; t += 1 / 60) {
        const inp = show.step(1 / 60); rig.update(1 / 60, inp, world);
        const act = show.act(); if (act && act !== was) { m.acts.push(act); was = act; }
        m.fastest = Math.max(m.fastest, rig.speed);
        const mid = show.phase === 'swim' && show.swim && show.swim.t > 0.5 && show.swim.t < show.swim.T - 0.5; // inside a swim, away from its joins: the swim as it always was
        rig.joints.forEach((j, i) => { const d = j.distanceTo(last[i]); if (process.env.V && d > 0.07) console.log('   jump', d.toFixed(3), show.act(), t.toFixed(2), i, rig.speed.toFixed(2), m.from.join(','), show.debug.hazard(rig.joints[i]), rig.pos.y.toFixed(1), (rig.pos.y - world.height(rig.pos.x, rig.pos.z)).toFixed(2));
          if (mid) m.swimJump = Math.max(m.swimJump, d); else if (d > m.jump) { m.jump = d; m.jumpAt = `${show.phase} ${show.act()} ${t.toFixed(2)} joint ${i}`; } last[i].copy(j); });
        if (show.phase === 'swim') { m.leash = Math.max(m.leash, Math.hypot(rig.pos.x - show.home.x, rig.pos.z - show.home.z)); if (Math.round(t * 60) % 6 === 0) for (const j of [rig.joints[0], rig.joints[rig.joints.length >> 1], rig.joints[rig.joints.length - 1]]) { const h = show.debug.hazard(j); if (h && m.near.length < 5) m.near.push(`${show.swim.name} ${t.toFixed(1)}: ${h}`); } }
      }
      m.leash = +m.leash.toFixed(2); m.jump = +m.jump.toFixed(3); m.swimJump = +m.swimJump.toFixed(3); m.fastest = +m.fastest.toFixed(2);
      m.hangs = show.played.filter((a) => a === 'hang').length; m.sought = show.sought.map((o) => +Math.hypot(o.to.x - show.home.x, o.to.z - show.home.z).toFixed(1)); m.skippedHang = show.skipped.filter((a) => a === 'hang').length; mixed.push(m);
    }
    // the hang dealt where it does not fit and no open water for it within the leash (the leash drawn in to the margin kept inside it, so that there is none): left out, as
    // before, and the show goes on; beside the swarm at -10, 10, where it never fits (FIG.seek)
    const none = {}; { const leash = FIG.swim.leash; FIG.swim.leash = FIG.seek.margin; FIG.order = ['hang', 'eight', 'ring'];
      try { const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: 14, merge: false, clip: false }).group);
        const show = createShow({ rig, run: { segs: 14 }, world: () => world, guard: () => null, sum: () => null }); const x = spawn.x - 10, z = spawn.z + 10;
        rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), 0.6); show.allow = true; show.watch({ free: true, long: true });
        for (let t = 0; t < 120; t += 1 / 60) rig.update(1 / 60, show.step(1 / 60), world);
        Object.assign(none, { played: show.played.slice(), sought: show.sought.length, skipped: show.skipped.filter((a) => a === 'hang').length });
      } finally { FIG.swim.leash = leash; FIG.order = ORDER.slice(); } }
    // the Workbench's button (show.tool, FIG.tool): N presses at a pace from 0.3 s to 10 s apart, in the open and beside the swarm (where the hang
    // does not fit where the fish is): the acts it began, in order, what it said, and the largest move of any joint in a frame
    const tool = [];
    for (const [dx, dz, gap, n, none] of [[-30, 30, 0.3, 11], [-30, 30, 0.8, 11], [-30, 30, 3, 11], [10, 50, 10, 11], [-10, 10, 0.3, 4], [-10, 10, 5, 4], [-30, 30, 1, 2, true]]) { // (none: no dance fits anywhere, every size made smaller than it may be: each press says so)
      const shrink = FIG.shrink; if (none) FIG.shrink = [0.01];
      const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: 14, merge: false, clip: false }).group);
      const run = { segs: 14 }, show = createShow({ rig, run, world: () => world, guard: () => null, sum: () => null }); const x = spawn.x + dx, z = spawn.z + dz;
      rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), 0.6);
      const said = [], last = rig.joints.map((j) => j.clone()); let jump = 0, fastest = 0, t = 0, pressed = 0; show.onSay = (text) => said.push(text);
      const step = () => { rig.update(1 / 60, show.step(1 / 60), world); t += 1 / 60; fastest = Math.max(fastest, rig.speed); rig.joints.forEach((j, i) => { jump = Math.max(jump, j.distanceTo(last[i])); last[i].copy(j); }); };
      for (; pressed < n; pressed++) { show.tool(); for (let k = 0; k < Math.round(gap * 60); k++) step(); }
      for (let k = 0; k < 3600 && (show.tooling.want || show.tooling.going); k++) step(); // (the last presses answered)
      const began = show.tooling.began.slice(), needs = said.filter((x) => / needs more open water here$/.test(x));
      FIG.shrink = shrink;
      tool.push({ from: [dx, dz], gap, presses: n, none: !!none, began, needs, said: said.slice(0, 30), named: began.every((a) => said.includes(show.names[a])), jump: +jump.toFixed(3), fastest: +fastest.toFixed(2), cycle: FIG.tool.order.slice(0, n) });
    }
    return { rows, order: { twice, rounds, first: dealt.slice(0, 14) }, mixed, none, tool, room: ACT_ROOM, leash: FIG.swim.leash, seekMargin: FIG.seek.margin, swims: Object.keys(FIG.swim.acts) };
  } finally { FIG.order = ORDER; Math.random = rnd; }
}

// the verdicts, for the suite and for a person: which rows fail which rule
const TALL = { upright: { 10: 0.3, 18: 0.5, 26: 0.7 }, knot: { 10: 0.22, 18: 0.36, 26: 0.5 } };
export function judge({ rows, order }, cover = { 10: 0.4, 18: 0.6, 26: 0.6 }) {
  const bad = [];
  for (const r of rows) {
    if (r.error) { bad.push(`${r.name} ${r.segs}: ${r.error}`); continue; }
    if (!(r.start < 0.05 && r.end < 0.05)) bad.push(`${r.name} ${r.segs}: starts ${r.start} / ends ${r.end} m from the anchor`);
    if (!(r.far <= r.size + 0.05)) bad.push(`${r.name} ${r.segs}: strays ${r.far} m, its size is ${r.size}`);
    if (!(r.off < 0.03)) bad.push(`${r.name} ${r.segs}: the head is ${r.off} m off the curve`);
    if (!(r.jump < r.fastest / 60 + 0.02)) bad.push(`${r.name} ${r.segs}: a joint moved ${r.jump} m in a frame (${r.jumpAt}), the head at most ${(r.fastest / 60).toFixed(3)}`);
    // the upright eight and the knot bend the body across its height, and are drawn bigger than the body asks so that they do not pinch it (FIG.upright.bend,
    // FIG.knot.bend; tools/idle_motion.mjs): a short or middling body covers less of them
    const want = (TALL[r.name] || cover)[r.segs] ?? 0.6;
    if (r.name === 'hang' ? r.upright < (r.segs <= 10 ? 0.7 : 0.8) : r.cover < want) bad.push(`${r.name} ${r.segs}: the body covers ${r.name === 'hang' ? `${r.upright} upright` : r.cover} of it`);
  }
  if (order.twice || !order.rounds) bad.push(`order: ${order.twice} repeats, every round whole: ${order.rounds}`);
  for (const m of arguments[0].mixed || []) {
    const swims = m.acts.filter((a) => a.startsWith('swim')), dances = m.acts.filter((a) => !a.startsWith('swim')), at = `mixed show from ${m.from}`;
    if (m.expect === 'both' ? !swims.length || !dances.length : swims.length || !dances.length) bad.push(`${at}: ${swims.length} swims and ${dances.length} dances, ${m.expect} wanted (${m.acts.join(' ')})`);
    if (m.acts.some((a, i) => i && a === m.acts[i - 1])) bad.push(`${at}: an act twice running (${m.acts.join(' ')})`);
    if (m.leash > arguments[0].leash) bad.push(`${at}: a swim went ${m.leash} m from where it was left`);
    if (m.near.length) bad.push(`${at}: a swim came near ${m.near.join('; ')}`);
    if (!(m.jump < m.fastest / 60 + 0.03)) bad.push(`${at}: a joint moved ${m.jump} m in a frame (${m.jumpAt}), the head at most ${(m.fastest / 60).toFixed(3)}`);
    if (!(m.swimJump < m.fastest / 60 + 0.07)) bad.push(`${at}: inside a swim a joint moved ${m.swimJump} m in a frame`); // (looser: today's swims flick the tail a little in the long wave, as they always did)
    // the hang plays from every place (beside the swarm it never fits where the fish is, and goes to open water for it), never further out than the leash allows
    if (!(m.hangs >= 2)) bad.push(`${at}: the hang played ${m.hangs} times in five minutes (gone to open water for it ${m.sought.length} times, left out ${m.skippedHang})`);
    if (m.sought.some((d) => d > arguments[0].leash - arguments[0].seekMargin + 0.01)) bad.push(`${at}: went to open water for the hang ${m.sought.join(', ')} m from where it was left`);
  }
  for (const T of arguments[0].tool || []) { // every press answered in turn: the act of the cycle begun (and named), or in words what it needs; the hang first
    const at = `the Workbench's button from ${T.from}, ${T.presses} presses ${T.gap} s apart`, got = []; let b = 0, k = 0;
    for (const want of T.cycle) { if (T.began[b] === want) { got.push(want); b++; } else if (T.needs[k] && T.needs[k].startsWith(arguments[0].room?.[want] ?? '')) { got.push(`needs:${want}`); k++; } else got.push(`missing:${want}`); }
    if (got.some((g) => g.startsWith('missing')) || b !== T.began.length) bad.push(`${at}: began ${T.began.join(' ')}; said ${T.said.join(' / ')}`);
    if (!T.named) bad.push(`${at}: not every act begun was named (${T.said.join(' / ')})`);
    if (!T.none && T.gap <= 3 && T.from.join() === '-30,30' && T.began.length !== T.presses) bad.push(`${at}: in open water every one of the eleven should be reached (${T.began.join(' ')}; ${T.needs.join(' / ')})`);
    if (T.began[0] && T.began[0] !== 'hang' && !T.needs[0]?.startsWith('The hang')) bad.push(`${at}: the first press was not the hang`);
    if (T.none && !(T.needs.join() === 'The hang needs more open water here,The figure of eight needs more open water here' && !T.began.length)) bad.push(`${at}, nowhere for a dance: said ${T.said.join(' / ')}, began ${T.began.join(' ')}`);
    if (!(T.jump < T.fastest / 60 + 0.03)) bad.push(`${at}: a joint moved ${T.jump} m in a frame, the head at most ${(T.fastest / 60).toFixed(3)}`);
  }
  const N = arguments[0].none;
  if (N && (N.sought || !N.skipped || N.played.length < 3)) bad.push(`no open water within the leash: went for the hang ${N.sought} times, left it out ${N.skipped} times, then played ${N.played.join(' ')}`);
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lengths = (process.argv[2] || '10,18,26').split(',').map(Number), res = await idleFigures({ lengths });
  for (const r of res.rows) console.log(JSON.stringify(r));
  console.log('order', JSON.stringify(res.order)); for (const m of res.mixed) console.log('mixed', JSON.stringify(m)); console.log('none', JSON.stringify(res.none)); for (const T of res.tool) console.log('tool', JSON.stringify({ ...T, said: undefined, cycle: undefined }));
  const bad = judge(res); console.log(bad.length ? bad.join('\n') : 'all good');
}
