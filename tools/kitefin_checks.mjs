// The grown Tail-biter as a kitefin shark (critters.js `kitefin`, `kitefinJaw`; the component 'biter' in npc.js): its checks, run by test_game and
// alone by tools/kitefin_check.mjs. How it hunts is foes.js's BITERS.grown and is not touched: the first check holds its numbers.
//   kitefinChecks(ev, check)   in the page (window.__game, window.T)
//   stoneLayoutCheck(check)    in Node: where the Keeper's stone stands in 200 worlds (tools/stone_fn.mjs; it moved onto the rift's bank, 28 Nov)
export async function kitefinChecks(ev, check) {
  let s;
  // the numbers of its hunt are as they were; it is still called the Tail-biter; its look is the kitefin's, and the young keep their own
  s = await ev(() => { const g = window.__game, G = g.BITERS.grown; g.startRun(4242); g.enterFloor(1, false); g.sim(0.1, window.T.none()); const b = g.foes.biters[0], a = b.actor, spec = a.spec;
    return { hunt: [G.look, G.bite, G.hunt, G.roam, G.sense, String(G.chase), G.rest, G.wake, G.station].join(), name: spec.name, about: /kitefin/.test(spec.about) && !/red|tall fin|underbite/i.test(spec.about), jaw: !!a.parts.jaw, tris: a.rig.triangles, young: g.foes.biters.length }; });
  check('the grown Tail-biter is drawn as a kitefin shark (its own model, a jaw of its own, about 500 triangles) and hunts exactly as before: bites 2, chases at 3.8 m/s, roams at 1.2, within 14 m, never gives up, no rest, awake at once, with a station; it is still called the Tail-biter and its library entry describes the kitefin',
    s.hunt === 'biter,2,3.8,1.2,14,Infinity,0,0,true' && s.name === 'Tail-biter' && s.about && s.jaw && s.tris > 400 && s.tris < 650, JSON.stringify(s));
  // the tell: closing on a tail it drops its jaw (only a look: the bite is judged as before), shuts it on the bite and works it as it takes its piece; the tail beats all the while
  s = await ev(() => { const g = window.__game, T = window.T; g.startRun(4242); g.enterFloor(1, false); g.run.hush = 0; g.run.segs = 14; g.buildFish(14); for (const h of g.foes.hooks) h.pos.y += 500;
    const [b, ...rest] = g.foes.biters; for (const o of rest) { o.alive = false; o.mesh.visible = false; } g.run.safe = 1e9; g.sim(0.2, T.none());
    const N = g.rig.joints.length - 1, tail = g.rig.joints[N]; b.pos.set(tail.x + 0.5, tail.y + 0.3, tail.z - 6); b.vel.set(0, 0, 0); b.cool = 0; b.state = 'roam'; g.run.safe = 0;
    const jaw = () => b.actor.parts.jaw.rotation.x, beat = () => b.actor.body.material.userData.swim.value; let far = null, wide = 0, atBite = null, chew = [], beat0 = beat(), segs = g.run.segs, prev = 0;
    for (let i = 0; i < 300; i++) { g.sim(1 / 30, T.none()); const d = b.pos.distanceTo(g.rig.joints[g.rig.joints.length - 1]);
      if (b.state === 'hunt' && d > 3 && far === null) far = jaw(); if (b.state === 'hunt') wide = Math.max(wide, jaw());
      if (b.state === 'chew') { if (atBite === null) atBite = { open: +prev.toFixed(2) }; chew.push(jaw()); if (chew.length > 40) break; } prev = jaw(); }
    return { far: far === null ? null : +far.toFixed(2), wide: +wide.toFixed(2), atBite, chew: chew.length ? [+Math.min(...chew).toFixed(2), +Math.max(...chew).toFixed(2)] : null, beat: +(beat() - beat0).toFixed(1), lost: segs - g.run.segs }; });
  check('the tell: hunting from afar its jaw is shut; closing on the tail it drops it wide (about 0.6 rad) and the bite lands with it open; it works it as it takes its piece (two segments, as before); its tail beats all the while',
    s.far !== null && s.far < 0.15 && s.wide > 0.5 && s.atBite && s.atBite.open > 0.3 && s.chew && s.chew[1] - s.chew[0] > 0.15 && s.beat > 20 && s.lost === 2, JSON.stringify(s));
  // its light: a dark shape in the light, faintly lit in the deep, more the deeper the band; the young ones are as they were
  s = await ev(() => { const g = window.__game, out = []; g.startRun(4242); for (const band of [1, 2, 3, 4]) { g.enterFloor(band, false); g.sim(0.05, window.T.none()); const k = g.foes.biters.find((b) => !b.pack) || g.foes.bring(g.world.spawn.x, g.world.spawn.z); out.push(+k.actor.body.material.userData.glow.value.toFixed(2)); } // (the 5th band has no kitefin since biters3: one is brought)
    g.startRun(4242); g.sim(0.05, window.T.none()); const y = g.foes.biters[0].actor; return { glow: out, young: y.id, youngGlow: y.body.material.userData.glow.value, youngJaw: !!y.parts.jaw }; });
  check('its light rises band by band (glow 1 in the second band, more in each deeper one); the young Tail-biters of the first band are unchanged (their own model, no jaw piece, glow 1)',
    s.glow[0] === 1 && s.glow.every((v, i) => i === 0 || v > s.glow[i - 1]) && s.young === 'youngbiter' && s.youngGlow === 1 && !s.youngJaw, JSON.stringify(s));
  // the Workbench: bring a grown one to the fish in the first band
  s = await ev(() => { const g = window.__game; g.startRun(4242); g.sim(0.1, window.T.none()); const n0 = g.foes.biters.length; window.__leaf?.show?.('work'); document.getElementById('dev-grownbiter').click(); g.sim(0.1, window.T.none());
    const b = g.foes.biters[g.foes.biters.length - 1], d = Math.hypot(b.pos.x - g.rig.snout.x, b.pos.z - g.rig.snout.z); const out = { n: [n0, g.foes.biters.length], id: b.actor.id, grade: b.grade === g.BITERS.grown, d: +d.toFixed(1), band: g.run.floor }; g.setPaused?.(false); return out; });
  check('the Workbench’s “Bring a grown Tail-biter” puts a grown one (the kitefin) in the first band about 12 m ahead of the fish', s.n[1] === s.n[0] + 1 && s.id === 'biter' && s.grade && s.d > 9 && s.d < 15 && s.band === 0, JSON.stringify(s));
}
export async function stoneLayoutCheck(check) {
  const { stoneLayout } = await import('./stone_fn.mjs'), r = await stoneLayout({ worlds: 100 });
  check('the Keeper’s stone stands on the rift’s bank in every world (200: a hundred, with and without the nursery), 23 to 32 m along the rift, its rim at least a metre from the rift’s line, no head that can pay there within his leash and 7 m of his ground’s middle, clear of the mural, the fragments and the Workbench’s offering place',
    r.bank === r.worlds && r.worlds === 200 && !r.bad.length && r.head > 21 && r.rim[0] >= 1 && r.mural > 6 && r.frag > 4 && r.offering > 8 && r.along[0] >= 23, JSON.stringify(r));
}
