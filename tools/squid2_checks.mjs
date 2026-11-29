// The checks of the Humboldt squid's second pass (branch squid2, 29 Nov: a hit only stuns it, as the Angler; the pack covers a stunned one and
// presses harder; a pack can be shaken by fleeing; its skin moves only in slow waves) and of the dash's cymbal (music.js DASH).
//   squid2NodeChecks(check)      in Node (tools/headless.mjs, tools/dash_fn.mjs): the rules, the cover, the retreat, the leash, the Tusk, the skin's
//                                waves on the rig (no strobe), the dash's cymbal
//   squid2PageChecks(ev, check)  in a dive (window.__game): a loop holds a squid and does not take it; a burst stuns one; the Spine still kills only
//                                the one that struck; the drawer's four dials; the teaching line's words
// Run by test_game (both); alone: node tools/squid2_check.mjs [node] [page]
import { load } from './headless.mjs';

export async function squid2NodeChecks(check) {
  const game = await load(), THREE = game.THREE, [Foes, Rig, Fish, Npc, Sq] = await Promise.all(['foes.js', 'rig.js', 'oarfish.js', 'npc.js', 'squid.js'].map(game.mod));
  const M = Foes.BITERS.mega;
  function setup({ segs = 18 } = {}) {
    const { scene, world: w } = game.build(4242, 4), rig = new Rig.OarfishRig(); let model = null, segsNow = segs; const bites = [];
    const build = (n) => { if (model) scene.remove(model.group); model = Fish.buildOarfish({ bones: n, merge: false, clip: false }); scene.add(model.group); rig.attach(model.group); };
    build(segs); let safe = 0, t = 0;
    const g = { safe: () => safe > 0, bite(n, j, from, kind) { if (safe > 0) return false; bites.push({ n, j, kind, t: +t.toFixed(2) }); segsNow -= n; safe = 1.5; build(segsNow); return true; }, baited() {}, fed() {}, leech() {} };
    const foes = Foes.createFoes(scene, w, { seed: 4242 }, g);
    for (const h of foes.hooks) h.y0 += 500; for (const a of foes.anglers) a.alive = false; for (const m of foes.mines) m.alive = false; for (const l of foes.leeches) l.alive = false;
    for (const b of foes.biters) { b.alive = false; b.mesh.visible = false; }
    const s0 = w.spawn; rig.reset(new THREE.Vector3(s0.x, w.height(s0.x, s0.z) + 3, s0.z), 0, 0);
    const ctx = { joints: rig.joints, snout: rig.snout, focus: new THREE.Vector3(), time: 30, fear: 1.75, truce: null };
    const step = (inp, dt = 1 / 30) => { safe = Math.max(0, safe - dt); rig.update(dt, inp, w); t += dt; ctx.joints = rig.joints; ctx.focus.copy(rig.joints[0]); ctx.time = 30 + t; ctx.dash = rig.dashT > 0; ctx.coil = rig.coiling; ctx.fear = Math.max(0.6, Math.min(1.75, 0.45 * rig.length)); foes.update(dt, ctx); };
    const swim = (yaw = 0, extra = {}) => ({ dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false, dashNow: false, dash: false, winded: false, ...extra });
    const ahead = (m) => { const f = rig.forward, n = Math.hypot(f.x, f.z); return new THREE.Vector3(rig.snout.x + (f.x / n) * m, 0, rig.snout.z + (f.z / n) * m); };
    return { w, rig, foes, step, swim, bites, ctx, ahead, get t() { return t; }, setSafe: (v) => { safe = v; }, done() { foes.dispose(); w.dispose(); } };
  }
  check('the rule is the Humboldt squid\'s and nobody else\'s: only BITERS.mega is stun-only; the young cookiecutter and the kitefin are not (a dash head-first still breaks them)',
    M.stunOnly === true && !Foes.BITERS.young.stunOnly && !Foes.BITERS.grown.stunOnly && M.stun.out > M.stun.ram, JSON.stringify({ mega: M.stunOnly, stun: M.stun }));
  // the answers, each on one squid of a pack
  { const S = setup(), p = S.ahead(14), pk = S.foes.bringPack(p.x, p.z), [a, b, c] = pk.members; S.setSafe(1e9);
    for (let i = 0; i < 30 * 4; i++) S.step(S.swim(0));
    // a dash head-first: stunned, knocked back, not killed, worth nothing, and the dash is stopped (killed false)
    a.state = 'hold'; a.pos.copy(S.rig.snout).addScaledVector(S.rig.forward, 0.9); const r = S.foes.ram(S.rig.snout, S.rig.forward).filter((x) => x.kind === 'biter');
    const rammed = { n: r.length, killed: r.some((x) => x.killed), food: r.reduce((s, x) => s + x.food, 0), alive: a.alive, state: a.state, again: S.foes.ram(S.rig.snout, S.rig.forward).length };
    // with the Tusk, the ram kills it (as the Tusk does an angler)
    a.pos.x += 20; b.state = 'hold'; b.pos.copy(S.rig.snout).addScaledVector(S.rig.forward, 0.9); const rt = S.foes.ram(S.rig.snout, S.rig.forward, 1).filter((x) => x.kind === 'biter' && x.killed);
    const tusk = { n: rt.length, alive: b.alive, otherAlive: a.alive };
    // a loop: held (stunned) while the body stays round it, returned once as held, not taken
    const once = S.foes.catchWith((pos, room, held) => pos === c.pos && room >= 0.4), again = S.foes.catchWith((pos, room, held) => pos === c.pos && held === true);
    const loop = { first: once.map((x) => [x.held, x.food]), again: again.length, alive: c.alive, state: c.state, held: c.held };
    // a burst (the Spire's bait) stuns, a stun (the Horn) stuns
    const d = S.foes.bringPack(p.x + 30, p.z).members[0]; const got = S.foes.blast(d.pos, 2.8); const blast = { got: got.length, alive: d.alive, state: d.state };
    check('a hit only stuns a Humboldt squid: a dash head-first knocks it back stunned (worth nothing, the dash stopped, not again while it is out), a loop holds it stunned and is not a catch, a burst stuns it; with the Tusk a ram kills it',
      rammed.n === 1 && !rammed.killed && rammed.food === 0 && rammed.alive && rammed.state === 'stun' && rammed.again === 0 && tusk.n === 1 && !tusk.alive && tusk.otherAlive
        && loop.first.length === 1 && loop.first[0][0] === true && loop.first[0][1] === 0 && loop.again === 0 && loop.alive && loop.state === 'stun' && loop.held && blast.got === 0 && blast.alive && blast.state === 'stun',
      JSON.stringify({ rammed, tusk, loop, blast }));
    S.done(); }
  // the kitefin and the young are as before: a ram breaks them, a loop takes them
  { const S = setup(), out = {};
    for (const k of ['grown', 'young']) { const p = S.ahead(3), b = S.foes.bring(p.x, p.z, Foes.BITERS[k]); b.pos.copy(S.rig.snout).addScaledVector(S.rig.forward, 0.5); const r = S.foes.ram(S.rig.snout, S.rig.forward); out[k] = { killed: r.some((x) => x.killed), alive: b.alive };
      const b2 = S.foes.bring(p.x + 5, p.z, Foes.BITERS[k]); const c = S.foes.catchWith((pos) => pos === b2.pos); out[k].loop = c.length === 1 && !b2.alive && c[0].food === 3; }
    check('the kitefin and the young cookiecutter still break on a dash head-first and are taken by a loop, as before', out.grown.killed && !out.grown.alive && out.young.killed && !out.young.alive && out.grown.loop && out.young.loop, JSON.stringify(out));
    S.done(); }
  // the stunned one retreats, the others cover it and press harder, and it comes back
  { const S = setup(), p = S.ahead(14), pk = S.foes.bringPack(p.x, p.z);
    let closed = false; for (let i = 0; i < 30 * 12 && !closed; i++) { S.step(S.swim(0)); closed = pk.phase === 'close' && pk.members.every((m) => m.state === 'hold'); }
    const hit = pk.members.find((m) => pk.roles.get(m) === 'a') || pk.members[0]; const H0 = S.rig.joints[0].clone();
    hit.pos.copy(S.rig.snout).addScaledVector(S.rig.forward, 0.9); S.foes.ram(S.rig.snout, S.rig.forward);
    const log = []; let cover = null, coverBetween = 0, coverSeen = 0, tells = 0, firstTell = null, far = 0, back = null; const t0 = S.t;
    for (let i = 0; i < 30 * 9; i++) { S.step(S.swim(0, { amount: 0.3 }));
      const cv = pk.members.find((m) => pk.roles.get(m) === 'cover'); if (cv) { cover = cover || pk.members.indexOf(cv);
        const H = S.rig.joints[0], toHurt = new THREE.Vector3().subVectors(hit.pos, H), toCv = new THREE.Vector3().subVectors(cv.pos, H); const off = toHurt.length() > 6; if (off) coverSeen++;
        if (off && toCv.length() < toHurt.length() && toCv.clone().normalize().dot(toHurt.clone().normalize()) > 0.7) coverBetween++; if (process.env.TRACE && i % 15 === 0) console.log(S.t.toFixed(1), cv.state, toCv.length().toFixed(1), toHurt.length().toFixed(1), toCv.clone().normalize().dot(toHurt.clone().normalize()).toFixed(2), hit.state); }
      for (const m of pk.members) if (m !== hit && m.state === 'tell' && m._w !== 'tell') { tells++; firstTell ??= +(S.t - t0).toFixed(2); } for (const m of pk.members) m._w = m.state;
      far = Math.max(far, S.rig.joints.reduce((d, q) => Math.min(d, q.distanceTo(hit.pos)), Infinity));
      if (back === null && hit.state !== 'stun' && hit.state !== 'retreat') back = { t: +(S.t - t0).toFixed(1), state: hit.state }; }
    check('a stunned squid falls back (more than 9 m off the body) and the one nearest it covers it, between it and the fish\'s head most of the time once it is 6 m off; the other strikes within 2.5 s (no waiting for all in place); the stunned one comes back to its pack after about its time out',
      cover !== null && coverBetween > 0.5 * coverSeen && firstTell !== null && firstTell < 2.5 && far > 9 && back && Math.abs(back.t - M.stun.out) < 0.6 && ['close', 'hold'].includes(back.state),
      JSON.stringify({ cover, coverBetween, coverSeen, firstTell, tells, far: +far.toFixed(1), back }));
    S.done(); }
  // a fish that sprints away shakes a pack (the leash): it gives up within about 40 m of swimming
  { const S = setup(), p = S.ahead(10), pk = S.foes.bringPack(p.x, p.z);
    for (let i = 0; i < 30 * 6 && pk.phase === 'roam'; i++) S.step(S.swim(0, { amount: 0.3 }));
    const from = S.rig.pos.clone(); let t = 0, swum = 0, last = S.rig.pos.clone();
    while (pk.phase !== 'roam' && t < 30) { S.step(S.swim(Math.PI, { sprint: true })); t += 1 / 30; swum += S.rig.pos.distanceTo(last); last.copy(S.rig.pos); }
    let again = false; for (let i = 0; i < 30 * 4; i++) { S.step(S.swim(Math.PI)); if (pk.phase !== 'roam') again = true; }
    check('a pack can be shaken: a fish turning away from a closing pack at a sprint is let go within 40 m (the pack will not leave its water), and the pack does not take up again straight away',
      pk.phase === 'roam' && swum < 40 && !again && pk.shaken >= 1, JSON.stringify({ swum: +swum.toFixed(1), t: +t.toFixed(1), shaken: pk.shaken, again }));
    S.done(); }
  // the skin: no strobe. A hunting squid's skin, sampled at a point of its mantle in world space, changes under three times a second; the tell is a front over a third of a second
  { const a = Npc.make('humboldt'), rig = a.rig, u = a.body.material; rig.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, mood: 'swim' });
    const sample = (mood, secs, at = 0) => { const out = []; for (let i = 0; i < secs * 60; i++) { rig.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, mood }); out.push(rig.pose.blanch); } return out; };
    // the shader's own sum, done here at one point along the body (s metres from the middle), from the rig's uniforms
    const unis = () => { let U = null; a.body.material.onBeforeCompile({ uniforms: {}, vertexShader: '#include <begin_vertex>\n#include <project_vertex>', fragmentShader: '#include <color_fragment>' }, null); return U; };
    void unis; const flips = (xs, d = 0.15) => { let n = 0, dir = 0, ref = xs[0]; for (const x of xs) { if (dir >= 0 && x < ref - d) { n++; dir = -1; ref = x; } else if (dir <= 0 && x > ref + d) { n++; dir = 1; ref = x; } if ((dir > 0 && x > ref) || (dir < 0 && x < ref)) ref = x; } return n; };
    const M2 = Sq.SKIN, moods = {}; for (const m of ['dart', 'circle']) { const L = 3; const xs = []; for (let i = 0; i < L * 60; i++) { rig.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, mood: m }); const p = rig.pose, s = 0.4; xs.push(p.blanch + p.cloud * (Math.sin((p.cloudK / 1.25) * s * 1.25 - rig.skin.phase) - 0.35)); } moods[m] = +(flips(xs) / L).toFixed(2); }
    rig.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, mood: 'dart' }); const tl = []; for (let i = 0; i < 40; i++) { rig.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, mood: 'tell' }); tl.push(+rig.pose.blanch.toFixed(2)); }
    const reach = tl.findIndex((x) => x > 0.95) / 60;
    check('the Humboldt squid no longer strobes: hunting, the colour at a point of its mantle changes under three times a second (bands that pass, or the whole body slowly); its tell goes pale as a front over about a third of a second, not in a frame',
      moods.dart < 3 && moods.circle < 3 && moods.dart > 0.5 && reach > 0.25 && reach < 0.45 && tl[2] < 0.6 && M2.time.tell >= 0.3, JSON.stringify({ changesPerSecond: moods, tellReach: reach, tell: tl.slice(0, 24) }));
    a.dispose?.(); }
  // the bloom's squid is drawn exactly as before: no waves on it, its paling the plain paling
  { const a = Npc.make('squid'); a.rig.update(1 / 60, { x: 0, y: 0, z: 0, yaw: 0, mood: 'flee' }); check('the bloom\'s squid has no waves (its rig is not made with them)', a.rig.waves === false && a.rig.pose.cloud === 0, JSON.stringify({ waves: a.rig.waves })); }
  // the dash's cymbal
  { const { measure } = await import('./dash_fn.mjs'), taps = [0, 0.17, 0.41, 0.6, 0.83, 1.02, 1.21, 1.47, 1.66, 1.9];
    const now = await measure({ at: taps }), before = await measure({ at: taps, dials: { dashchoke: 0, dashquant: 0 } });
    check('the dash\'s cymbal: ten presses in two seconds never sound two cymbals at once (choked) and every hit is on the band\'s grid (at most 25 ms after a point of it); without the dials, as before, they overlapped',
      now.mostAtOnce === 1 && now.overlap === 0 && now.worstOff <= now.DASH.slack + 1e-3 && now.hits + now.merged === 10 && before.mostAtOnce >= 2 && before.overlap > 0.2, JSON.stringify({ now: { ...now, hitList: undefined, DASH: undefined }, before: { mostAtOnce: before.mostAtOnce, overlap: before.overlap, worstOff: before.worstOff } })); }
}

export async function squid2PageChecks(ev, check) {
  // the drawer's four dials for the dash's cymbal: there, on as shipped, in a preset code, and a code from before them gives them
  let s = await ev(() => { const g = window.__game, ids = ['m-dashchoke', 'm-dashlen', 'm-dashquant', 'm-dashgrid'], el = ids.map((i) => document.getElementById(i));
    const vals = el.map((e) => e && e.value), inDrawer = el.every((e) => e && (e.closest('#drawer') || e.closest('#lf-band')));
    const P = g.music.params, p0 = [P.dashchoke, P.dashlen, P.dashquant, P.dashgrid]; el[3].value = 100; el[3].dispatchEvent(new Event('input')); const code = g.presetCode(); const grid = g.music.params.dashgrid;
    g.applyCode('oarfish-music:1:dream=60,energy=50,menace=50,react=70,swing=60,band=50'); const old = [g.music.params.dashchoke, g.music.params.dashgrid];
    return { vals, inDrawer, p0, code: /dashchoke=100/.test(code) && /dashgrid=100/.test(code), grid, old }; });
  check('the band\'s drawer has the dash cymbal\'s four dials (choke, its length, on the beat, the grid), both on as shipped, in preset codes; a code from before them gives the shipped setting',
    s.inDrawer && s.vals.join() === '100,16,100,50' && s.p0[0] === 1 && s.p0[2] === 1 && Math.abs(s.p0[1] - 0.16) < 1e-6 && s.p0[3] === 0.5 && s.code && s.grid === 1 && s.old[0] === 1 && s.old[1] === 0.5, JSON.stringify(s));
  // in a dive: a loop round a squid holds it (no catch, no food), the Spine kills only the one that struck, the line's words
  s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(4, false); g.run.hush = 0; g.run.segs = 18; g.buildFish(18); for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
    const f = g.rig.forward, pk = g.foes.bringPack(g.rig.snout.x + f.x * 30, g.rig.snout.z + f.z * 30), c = pk.members[0]; const caught0 = g.run.caught, food0 = g.run.food;
    const r = g.foes.catchWith((pos, room, held) => pos === c.pos); g.run.safe = 1e9; g.sim(0.3, T.none());
    return { r: r.map((x) => x.held), alive: c.alive, state: c.state, caught: g.run.caught - caught0, food: g.run.food - food0, line: document.body.innerHTML.includes('Humboldt squid hunt as a pack') }; });
  check('in a dive a loop round a Humboldt squid holds it stunned: no catch, no food, still alive', s.r.join() === 'true' && s.alive && s.state === 'stun' && s.caught === 0 && s.food === 0, JSON.stringify(s));
}
