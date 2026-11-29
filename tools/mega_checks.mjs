// The Tail-biters in three grades (foes.js BITERS: young, grown, mega): the young one's look (a cookiecutter shark), the Humboldt squid's pack.
// Checks in Node (no browser: tools/headless.mjs) and in the page; run by test_game (Node) and test_library (the page's library entry);
// alone: node tools/mega_check.mjs [node] [page] (the page part under the lock, as every browser run).
//   megaNodeChecks(check)   the numbers, the layout against 708b114, the pack's roles and strikes, every answer, the station, the measured table's shape
//   megaPageChecks(ev, check)  in a dive (window.__game): the Workbench button, the glare and strobe, the library entry
import { load } from './headless.mjs';

export async function megaNodeChecks(check, { worlds = 40 } = {}) {
  const game = await load(), was = await load({ ref: '708b114' }), THREE = game.THREE, [Foes, Rig, Fish, Npc] = await Promise.all(['foes.js', 'rig.js', 'oarfish.js', 'npc.js'].map(game.mod)), Old = await was.mod('foes.js');
  const B = Foes.BITERS, M = B.mega;
  check('the young and grown Tail-biters hunt by exactly the numbers they had at 708b114 (every key of BITERS.young and BITERS.grown, the young one\'s laying too)',
    JSON.stringify({ ...B.young, look: 0 }) === JSON.stringify({ ...Old.BITERS.young, look: 0 }) && JSON.stringify(B.grown) === JSON.stringify(Old.BITERS.grown) && B.young.look === 'youngbiter', JSON.stringify({ young: B.young.hunt, grown: B.grown.hunt }));
  check('the mega grade: a pack of three, three segments a strike (the young take one, the grown two), a tell of at least 0.6 s, faster than a plain swim and slower than a sprint',
    M.pack === 3 && M.bite === 3 && B.young.bite === 1 && B.grown.bite === 2 && M.strike.tell >= 0.6 && M.hunt > Rig.SPEED.swim && M.hunt < Rig.SPEED.sprint && M.look === 'humboldt', JSON.stringify({ pack: M.pack, bite: M.bite, tell: M.strike.tell, hunt: M.hunt }));
  { const { layout } = await import('./mega_fn.mjs'), r = await layout({ worlds });
    check(`in ${worlds} worlds the 4th band has three kitefin and one pack of three Humboldt squid, the 5th two packs and no kitefin, on the very seats the six kitefin had; bands 1 to 3 have the same Tail-biters as at 708b114; every hook, angler, drifter and leech where it was (a home the octopus's garden moved clear of it, octo3, is put back first, and only if it lay within its kind's keep-clear and now lies clear; the 1st band moves none)`,
      !r.bad.length && r.count['4:3k3s1p'] === worlds && r.count['5:0k6s2p'] === worlds && r.count['1:6k0s0p'] === worlds && r.count['2:3k0s0p'] === worlds && r.count['3:5k0s0p'] === worlds, JSON.stringify({ count: r.count, putBack: r.undone, bad: r.bad.slice(0, 5) })); }

  // a fish and one pack, in the 5th band's world with nothing else in it
  const scene0 = () => { const b = game.build(4242, 4); return b; };
  function setup({ segs = 18, others = false } = {}) {
    const { scene, world: w } = scene0(), rig = new Rig.OarfishRig(); let model = null, segsNow = segs; const bites = [];
    const build = (n) => { if (model) scene.remove(model.group); model = Fish.buildOarfish({ bones: n, merge: false, clip: false }); scene.add(model.group); rig.attach(model.group); };
    build(segs); let safe = 0, t = 0;
    const g = { safe: () => safe > 0, bite(n, j, from, kind) { if (safe > 0) return false; bites.push({ n, j, kind, t: +t.toFixed(2), from: from && from.clone() }); segsNow -= n; safe = 1.5; build(segsNow); return true; }, baited() {}, fed() {}, leech() {} };
    const foes = Foes.createFoes(scene, w, { seed: 4242 }, g);
    for (const h of foes.hooks) h.y0 += 500; for (const a of foes.anglers) a.alive = false; for (const m of foes.mines) m.alive = false; for (const l of foes.leeches) l.alive = false;
    if (!others) for (const b of foes.biters) { b.alive = false; b.mesh.visible = false; }
    const s0 = w.spawn; rig.reset(new THREE.Vector3(s0.x, w.height(s0.x, s0.z) + 3, s0.z), 0, 0);
    const ctx = { joints: rig.joints, snout: rig.snout, focus: new THREE.Vector3(), time: 30, fear: 1.75, truce: null };
    const step = (inp, dt = 1 / 30) => { safe = Math.max(0, safe - dt); rig.update(dt, inp, w); t += dt; ctx.joints = rig.joints; ctx.focus.copy(rig.joints[0]); ctx.time = 30 + t; ctx.dash = rig.dashT > 0; ctx.coil = rig.coiling; ctx.fear = Math.max(0.6, Math.min(1.75, 0.45 * rig.length)); foes.update(dt, ctx); };
    const swim = (yaw = 0, extra = {}) => ({ dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) }, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false, dashNow: false, dash: false, winded: false, ...extra });
    const still = () => ({ ...swim(), dir: null });
    return { w, rig, foes, step, swim, still, bites, ctx, get t() { return t; }, get segs() { return segsNow; }, setSafe: (v) => { safe = v; }, done() { foes.dispose(); w.dispose(); } };
  }
  const ahead = (S, m) => { const f = S.rig.forward, n = Math.hypot(f.x, f.z); return new THREE.Vector3(S.rig.snout.x + (f.x / n) * m, 0, S.rig.snout.z + (f.z / n) * m); };
  // roles: a pack brought 14 m ahead of a fish swimming straight closes; one is behind the tail, one each side ahead of the head
  { const S = setup(), p = ahead(S, 14), pk = S.foes.bringPack(p.x, p.z); let roles = null, at = null, phases = new Set();
    for (let i = 0; i < 30 * 14 && !roles; i++) { S.step(S.swim(0)); phases.add(pk.phase); if (pk.phase === 'close' && pk.inPlace > 0.3) { const J = S.rig.joints, N = J.length - 1, H = J[0], T = J[N], h = new THREE.Vector3().subVectors(J[0], J[3]).setY(0).normalize();
        roles = {}; at = {}; for (const b of pk.members) { const r = pk.roles.get(b), d = new THREE.Vector3().subVectors(b.pos, H).setY(0); roles[r] = { along: +d.dot(h).toFixed(1), side: +(d.x * h.z - d.z * h.x).toFixed(1), behindTail: +new THREE.Vector3().subVectors(b.pos, T).setY(0).dot(h).toFixed(1), state: b.state }; } } }
    check('a pack round a swimming fish takes its roles: the presser behind the tail, the two flankers ahead of the head, one on each side of it, all in place (held) before a strike',
      roles && roles.press.behindTail < -1.5 && roles.a.along > 0.5 && roles.b.along > 0.5 && Math.sign(roles.a.side) !== Math.sign(roles.b.side) && Math.abs(roles.a.side) > 3 && Math.abs(roles.b.side) > 3 && Object.values(roles).every((r) => r.state === 'hold'), JSON.stringify({ roles, phases: [...phases] }));
    S.done(); }
  // a round: three tells in quick turns, each white and still at least 0.6 s before its lunge; one strike lands, taking three segments; the others fall in the grace after it
  { const S = setup(), p = ahead(S, 14), pk = S.foes.bringPack(p.x, p.z); const seen = []; let segs0 = S.segs, firstLunge = null;
    for (let i = 0; i < 30 * 25; i++) { S.step(S.swim(0)); for (const b of pk.members) { if (b.state !== b._w) { seen.push({ m: pk.members.indexOf(b), s: b.state, t: +S.t.toFixed(2), role: pk.roles.get(b) }); b._w = b.state; } } if (S.bites.length) break; }
    const tells = seen.filter((e) => e.s === 'tell'), lunges = seen.filter((e) => e.s === 'lunge'), first = tells[0], l0 = first && lunges.find((e) => e.m === first.m && e.t > first.t);
    const gaps = tells.slice(1, 3).map((e, i) => +(e.t - tells[i].t).toFixed(2));
    check('a round of strikes comes in quick turns (each next tell 0.5 to 1 s after the last), the tell lasting at least 0.6 s before the lunge; the strike takes three segments, from the back two thirds of the body',
      first && l0 && l0.t - first.t >= 0.6 && (tells.length < 2 || gaps.every((g) => g >= 0.5 && g <= 1)) && S.bites[0]?.n === 3 && S.segs === segs0 - 3 && S.bites[0].j >= Math.ceil((S.rig.joints.length + 2) / 3) - 1, JSON.stringify({ tells: tells.slice(0, 3), lunge: l0, gaps, bite: S.bites[0] && { n: S.bites[0].n, j: S.bites[0].j } }));
    S.done(); }
  // the dodge: a fish that dashes at the first tell is missed by that strike (the part aimed at is not where it was aimed); one that holds its course is struck
  { const out = {}; for (const how of ['hold', 'dash']) { const S = setup(), p = ahead(S, 14), pk = S.foes.bringPack(p.x, p.z); let first = null, got = null;
      for (let i = 0; i < 30 * 25 && !got; i++) { const b = pk.members.find((m) => m.state === 'tell'); if (b && !first) first = b; const dash = how === 'dash' && first && first.state === 'tell' && first.t < 0.5 && !S._d; if (dash) S._d = true;
        S.step(how === 'stop' && first ? S.still() : S.swim(0, dash ? { dashNow: true, dash: true, dashScale: 1, sprint: true } : first && how === 'dash' ? { sprint: true } : {}));
        if (first && (first.state === 'spent' || first.state === 'flee')) got = { hit: S.bites.some((x) => x.from && x.from.distanceTo(first.pos) < 2), missed: first.missed || 0 }; }
      out[how] = got; S.done(); }
    check('a strike can be read and dodged: holding course through the tell, the strike lands; dashing on in the tell, that strike misses', out.hold?.hit && out.dash && !out.dash.hit, JSON.stringify(out)); }
  // the answers, each on one squid of a pack
  { const S = setup(), p = ahead(S, 14), pk = S.foes.bringPack(p.x, p.z), [a, b, c] = pk.members; S.setSafe(1e9);
    for (let i = 0; i < 30 * 4; i++) S.step(S.swim(0));
    // it fears the head
    a.state = 'close'; a.pos.copy(S.rig.snout).x += 1.2; S.step(S.swim(0)); const fled = a.state;
    // a dash head-first within 1.25 m stuns it (squid2, 29 Nov: a hit only stuns it, as the Angler; it was broken)
    b.state = 'hold'; b.pos.copy(S.rig.snout).addScaledVector(S.rig.forward, 0.9); const rammed = S.foes.ram(S.rig.snout, S.rig.forward).filter((r) => r.kind === 'biter' && !r.killed).length, bStun = b.alive && b.state === 'stun';
    // a loop round it holds it, stunned (it is wider to a loop than a biter); it was taken
    const caught = S.foes.catchWith((pos, room) => pos === c.pos && room >= 0.4), cHeld = c.alive && c.state === 'stun' && caught.length === 1 && caught[0].held;
    check('every answer works on a Humboldt squid, to its rule: it flees the head; a dash head-first within 1.25 m stuns it; a loop holds it stunned (it is wider to a loop than a biter); neither kills it', fled === 'flee' && rammed >= 1 && bStun && cHeld, JSON.stringify({ fled, rammed, bStun, cHeld }));
    S.done(); }
  // a shed tail draws off ONE of a pack; the others keep hunting
  { const S = setup(), p = ahead(S, 14), pk = S.foes.bringPack(p.x, p.z);
    for (let i = 0; i < 30 * 5 && pk.phase === 'roam'; i++) S.step(S.swim(0));
    const J = S.rig.joints, d = S.foes.spawnPiece(J[J.length - 1].clone(), 'decoy'); const st = []; let lured = 0, most = 0;
    for (let i = 0; i < 30 * 5; i++) { S.step(S.swim(0)); const n = pk.members.filter((m) => m.state === 'decoy' || m.state === 'chew').length; most = Math.max(most, n); if (n) lured++; }
    const others = pk.members.filter((m) => m.state !== 'decoy' && m.state !== 'chew').map((m) => m.state);
    check('a shed tail draws off only one squid of a pack: one goes to it and eats, the other two keep their places and hunt on', most === 1 && lured > 30 && pk.phase !== 'roam' && others.length === 2 && others.every((s) => ['close', 'hold', 'tell', 'lunge', 'spent'].includes(s)) && d.fed >= 1, JSON.stringify({ most, lured, phase: pk.phase, others, fed: d.fed }));
    S.done(); }
  // a cleaning station's truce holds a pack: each squid takes one of its places, as a biter does, and none bites
  { const S = setup(), p = ahead(S, 6), pk = S.foes.bringPack(p.x, p.z); S.setSafe(0);
    const tr = { x: S.rig.pos.x, y: S.rig.pos.y, z: S.rig.pos.z, r: 5, call: 32, most: 3, grace: 1.6 }; S.ctx.truce = tr; let circling = 0;
    const st = S.step; for (let i = 0; i < 30 * 8; i++) { S.ctx.truce = tr; st(S.still()); circling = Math.max(circling, S.foes.state.circling); S.ctx.truce = tr; }
    check('a cleaning station at work holds a pack as it holds biters: each squid takes one of its three places and circles, and nothing is bitten', circling === 3 && !S.bites.length && pk.members.every((m) => m.state === 'circle'), JSON.stringify({ circling, bites: S.bites.length, states: pk.members.map((m) => m.state) }));
    S.done(); }
  // what counts it: the danger (stalked, and a tell as an angler's flare) and the young look
  { const S = setup(), p = ahead(S, 14), pk = S.foes.bringPack(p.x, p.z); let danger = 0, flared = 0; for (let i = 0; i < 30 * 12; i++) { S.step(S.swim(0)); danger = Math.max(danger, S.foes.state.danger); flared = Math.max(flared, S.foes.state.flared); }
    check('a closing pack counts for the danger (so the stamina, the heartbeat and the band\'s Energy feel it), and a squid in its tell counts as an angler\'s flare does', danger >= 0.9 && flared >= 1, JSON.stringify({ danger, flared }));
    S.done(); }
  { const a = Npc.make('youngbiter'), geo = a.body.geometry; geo.computeBoundingBox(); const c = geo.attributes.color; let lum = 0, collar = 0;
    const P = Npc.NPCS.find((s) => s.id === 'youngbiter').palette, C = new THREE.Color(P.lum), D = new THREE.Color(P.collar);
    for (let i = 0; i < c.count; i++) { if (c.getW(i) === 0 && Math.abs(c.getX(i) - C.r) < 0.01 && Math.abs(c.getY(i) - C.g) < 0.01) lum++; if (Math.abs(c.getX(i) - D.r) < 0.01 && Math.abs(c.getY(i) - D.g) < 0.01) collar++; }
    const h = Npc.make('humboldt');
    check('the young Tail-biter is a cookiecutter of its own: about 0.56 m, a dark collar, a belly of self-lit faces; the Humboldt squid is the squid\'s rig at 1.25 times a heavier model, with its glare for the tell',
      Math.abs(geo.boundingBox.max.z - geo.boundingBox.min.z - 0.56) < 0.03 && lum >= 60 && collar >= 30 && h.rig.arms.length === 10 && Math.abs(h.object.scale.x - 1.25) < 1e-6 && !!h.parts.glare && /cookiecutter/.test(a.spec.about) && /^Six keep in pairs along the way to the rift/m.test(a.spec.about.split('. ').slice(-1)[0]),
      JSON.stringify({ len: +(geo.boundingBox.max.z - geo.boundingBox.min.z).toFixed(3), lum, collar, scale: h.object.scale.x })); }
}

// in the page
export async function megaPageChecks(ev, check) {
  let s = await ev(() => { const g = window.__game; g.startRun(4242); g.enterFloor(3, false); g.run.hush = 0; g.sim(0.1, window.T.none()); const n0 = g.foes.biters.length, p0 = g.foes.packs.length; window.__leaf?.show?.('work'); document.getElementById('dev-humboldt').click(); g.sim(0.1, window.T.none());
    const pk = g.foes.packs[g.foes.packs.length - 1], d = Math.hypot(pk.home.x - g.rig.snout.x, pk.home.z - g.rig.snout.z), ids = pk.members.map((b) => b.actor.id).join(); g.setPaused?.(false);
    const btn = document.getElementById('dev-humboldt'), next = btn.previousElementSibling?.id; return { n: [n0, g.foes.biters.length], p: [p0, g.foes.packs.length], ids, d: +d.toFixed(1), next, text: btn.textContent }; });
  check('the Workbench’s “Bring a Humboldt pack”, beside “Bring a grown Tail-biter”, brings a pack of three Humboldt squid about 14 m ahead of the fish', s.n[1] === s.n[0] + 3 && s.p[1] === s.p[0] + 1 && s.ids === 'humboldt,humboldt,humboldt' && s.d > 10 && s.d < 18 && s.next === 'dev-grownbiter', JSON.stringify(s));
  // in the dive: hunting it strobes red and white; in the tell it is white and its glare is lit; the young are pale over the sand
  s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(4, false); g.run.hush = 0; g.run.segs = 18; g.buildFish(18); g.run.safe = 0; for (const b of g.foes.biters) { b.alive = false; b.mesh.visible = false; }
    const f = g.rig.forward, x = g.rig.snout.x + f.x * 14, z = g.rig.snout.z + f.z * 14, pk = g.foes.bringPack(x, z); const bl = new Set(); let glare = 0, tellBlanch = null, n = 0;
    let cloud = 0, flick = 0; for (let i = 0; i < 400; i++) { T.swim(1 / 30, g.rig.forward.x, g.rig.forward.z); for (const b of pk.members) { const u = b.actor.rig.pose; if (b.state === 'hold' || b.state === 'close') { cloud = Math.max(cloud, u.cloud); flick = Math.max(flick, u.flick); } if (b.state === 'tell' && b.t < 0.3) { tellBlanch = u.blanch; glare = Math.max(glare, b.actor.parts.glare.material.opacity); } } }
    return { cloud: +cloud.toFixed(2), flick, tellBlanch: tellBlanch === null ? null : +tellBlanch.toFixed(2), glare: +glare.toFixed(2) }; });
  check('hunting, the squid wear slow waves of red and pale (no strobe: squid2, 29 Nov); the one in its tell is pale (its skin all but fully pale) and its glare is lit', s.cloud > 0.25 && s.flick === 0 && s.tellBlanch > 0.85 && s.glare > 0.6, JSON.stringify(s));
}
