// The Mason: the first band's keeper of the rift (the owner's brief of 29 Nov, batch 3 item 1; his design of the fight; built beside the Keeper crab and
// put in the crab's place by the swap of 29 Nov, when the crab went down to the 3rd band). This file is the whole of the Mason's fight and ground: main.js
// makes the band's own where the band's guard is made (`bandMason`, his den on world.keeperGround, with `seal`), and the Workbench a spare one (`Fight the Mason`).
// What he looks like and how he moves is masonrig.js (the octopus of octopus.js at 5.8 m, with his jar, shields and shards); the real animal, the
// coconut octopus, is in its header. Every number is in MASON. Words: keeper, band, rift, seal, segments, coil, shed, discs.
//
// THE FIGHT, shield-based (the owner's):
//   1. He sits in a big jar worn like a helmet, only his eyes showing, in a den of column drums.
//   2. A ram on the jar does not work: the fish bounces off dazed for a moment, the jar rings and is unharmed, his eyes narrow, and he bites from
//      the jar's mouth if the head is still by it. Every player's first try, so it teaches at once and never wins.
//   3. The answer is the coil: round the jar (the wrap, as round a swarm: `ring`, room 0.42, so a body of eight segments can) and held, it squeezes,
//      and the jar cracks in three stages (each with a sound and a line of cracks you can see), then breaks. Meanwhile his arms reach out and
//      bite, one segment a bite, each arm raised and aimed first (the tell): keep squeezing, or let go and recover. The cracks stay.
//   4. Broken, he is bare and panics: he crawls and jets across his ground for the nearest spare jar or drum stack (the fight's clock: each one
//      used is gone). Caught on the way (a ram on him, or a coil round him) he is hurt, once a run. In the next shell, he is whole again.
//   5. After `phase2` hurts he takes drums for shields, not jars: two held up before him, and he throws shards (each told by a wind-up, his arm up
//      and back over his head and his skin going dark; aimed where the fish was, dodgeable, a segment each). A coil held round him takes a shield
//      off; a shed tail draws one down (he reaches for it with that arm). Both gone, he is bare, and runs.
//   6. A body too short to coil (under eight segments) is never stuck: a shed tail is bait. He comes half out of his jar for it, and while he is
//      half out a ram on him (not the jar) hurts him and knocks the jar off.
//   7. The bribe: 40 discs at his stone (bribe.js lays it and takes the discs): he comes over, takes them up, goes back to his den and settles.
//   8. No locking: he keeps to his ground, the fish may leave at any time and come back, and he mends nothing while it is away (decided: what he
//      could mend is the jar's cracks, and the only thing leaving buys is a rest from his arms, which costs the fish nothing he would not lose by
//      letting go of the coil; so nothing mends, and nothing is exploitable that way).
//   9. Beaten (`hp` hurts): what a first-band keeper gives today (main.js: the keeper's discs, a shell the fish is not wearing; the way down, when he
//      keeps a rift: `seal`).
// HOW MANY: 3 hurts (the first two in jars, the third behind shields), so a fight that is read well is two or three minutes (tools/rate_mason.mjs).
import * as THREE from 'three';
import { canWrap } from './world.js';
import { clamp, damp, lerp, glowTexture } from './geo.js';
import { make } from './npc.js';
import { jarModel, drumModel, MASONLOOK } from './masonrig.js';
import { alive } from './kit.js';
import { createSeal, SEAL } from './seal.js';

export const MASON = {
  hp: 3, phase2: 2, // hurts that beat him; hurts after which he takes shields and throws
  leash: 11, near: 15, back: 24, view: 5, // his ground: he keeps within `leash` of its middle; he fights a fish within `near` of him; past `back` from the middle he goes home and sits
  edge: 6, // metres he keeps back from a rift's line (as the Keeper keeps five)
  den: { r: 2.6, n: 7, top: 3 }, // the den: `n` drums round the back of his seat at `r`, `top` more stacked on them
  refuges: { jars: 3, drums: 2, at: [8.5, 7, 10, 9.5], sep: 4.6, clear: 1.5 }, // what stands about for him to run to, `at` metres out (tried in turn), `sep` apart
  jar: { room: 0.42, r: 0.5, solid: 0.08, ram: 0.6, ringY: 1.6, ringBack: 0.42 }, // room: what a coil must go round (canWrap: eight segments can); ram: a snout this near its skin rams it
  bounce: { daze: 0.6, push: 4, every: 0.9, bite: 0.3, mouth: 2.4, cost: 1, narrow: 1.2, again: 3 }, // again: he bites from the mouth at most this often // the fish dazed and pushed off; then he bites from the mouth if the head is within `mouth`
  squeeze: { time: 6, from: 0.45, full: 0.6, close: 0.12, closeEvery: 0.8 }, // seconds of a coil held fully round the jar to break it (from `from` of the way round it squeezes, up to full speed at `full`); a coil closing adds `close`
  arm: { reach: 3.2, tell: 0.75, aim: 0.6, strike: 0.16, back: 0.45, hit: 0.6, cost: 1, every: 3.6, coiled: 4.0, first: 1.2 }, // aim: the part of the tell it follows the body for
  naked: { startle: 0.35, crawl: 2.5, jet: 5.4, jetFor: 0.9, crawlFor: 1.1, hit: 1.3, room: 0.42, coilAfter: 0.6, reel: 1.1, don: 1.2, open: 0.6, cower: 1.4 },
  // hit: a snout this near his body hurts him; coilAfter: seconds into a run before a coil round him counts (he starts inside the coil that broke the jar);
  // don: seconds to get into a shell (hurtable in the first `open` of it); cower: with nothing left to run to he cowers in his den, and is hurt every `cower` s at most
  bait: { near: 10, reach: 2.4, out: 0.5, hold: 2.0, eat: 1.6, walk: 1.5, ram: 1.4, most: 9 }, // he goes for a shed tail within `near`; half out within `reach` of it; ram: a snout this near his head
  shields: { room: 0.42, hold: 1.6, from: 0.45, close: 0.5 }, // a coil held `hold` s round him takes a shield off (a closing coil counts `close` of that)
  throw: { every: 3.4, first: 2, wind: 0.9, aim: 0.7, speed: 11, hit: 0.6, land: 1.6, cost: 1, range: 17, min: 3.5, life: 2.2 }, // aimed at a spot (where the middle of the body was at `aim` of the wind-up): it takes what is within `hit` of it in its last `land` metres
  home: { walk: 1.3, far: 7 }, // back to the den with his shell, at `walk`, when the fish is more than `far` from him
  bribe: { stand: 3.6, walk: 1.6, take: 2.6, most: 14 },
  words: { // each said once (main.js)
    bounce: 'Coil round his jar and squeeze. A ram only rings it.',
    coil: 'Hold the coil: the jar cracks, and cracks stay. Let go if his arms bite.',
    naked: 'He is bare: ram him or coil him before the next jar.',
    short: 'Too short to coil? Shed by him and ram him as he comes out.',
    shields: 'Coil a shield off him, or draw one down with bait. Arm raised: a shard comes.',
  },
};

const wrapPi = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const segD = (p, a, b) => { const abx = b.x - a.x, aby = b.y - a.y, abz = b.z - a.z, l = abx * abx + aby * aby + abz * abz || 1, t = clamp(((p.x - a.x) * abx + (p.y - a.y) * aby + (p.z - a.z) * abz) / l, 0, 1); return Math.hypot(p.x - a.x - abx * t, p.y - a.y - aby * t, p.z - a.z - abz * t); };

// ---------------------------------------------------------------- his ground (pure: reads the world, moves nothing)
// at: { x, z, face } the middle of his ground and the way his den opens (a bearing: toward where a fish comes from). Built where the Keeper's ground is,
// it is `layMasonGround(world, { x: kg.x, z: kg.z, face: toward the start })`: everything stands within leash + 1.5 of the middle, inside the Keeper's
// keep-clear (KEEPER_GROUND: leash 13 and reach 6.6), and `edge` back from the rift.
export function layMasonGround(world, at) {
  const M = MASON, W = { x: at.x, z: at.z }, face = at.face ?? 0, rift = world.rift, wrap = world.wrap || ((d) => d);
  const den = [];
  for (let i = 0; i < M.den.n; i++) { const a = face + Math.PI + (i / (M.den.n - 1) - 0.5) * 3.3, r = M.den.r + 0.15 * Math.sin(i * 2.1); den.push({ x: W.x + Math.sin(a) * r, z: W.z + Math.cos(a) * r, y: 0, yaw: a + i, lean: 0 }); }
  for (let i = 0; i < M.den.top; i++) { const b = den[1 + i * 2]; den.push({ x: b.x, z: b.z, y: 1, yaw: b.yaw + 0.7, lean: i === 1 ? 0.16 : 0 }); }
  const solids = (world.solids || []).filter((c) => !c.off);
  const clear = (x, z, r) => (!rift || rift.in(x, z) < -M.edge) && solids.every((c) => Math.hypot(wrap(x - c.x), wrap(z - c.z)) > c.r + r);
  const cand = []; for (const R of M.refuges.at) for (let k = 0; k < 14; k++) { const a = face + (k / 14) * Math.PI * 2 + R * 0.13; const x = W.x + Math.sin(a) * R, z = W.z + Math.cos(a) * R; if (clear(x, z, M.refuges.clear)) cand.push({ x, z, a, R }); }
  const picked = [], want = M.refuges.jars + M.refuges.drums;
  while (picked.length < want && cand.length) { let best = -1, bs = -1; // the one farthest (round the circle) from those already picked, the first near the way in
    cand.forEach((c, i) => { if (picked.some((p) => Math.hypot(p.x - c.x, p.z - c.z) < M.refuges.sep)) return; const s = picked.length ? Math.min(...picked.map((p) => Math.abs(wrapPi(p.a - c.a)))) : Math.PI - Math.abs(wrapPi(c.a - face)); if (s > bs) { bs = s; best = i; } });
    if (best < 0) break; picked.push(cand.splice(best, 1)[0]); }
  const refuges = picked.map((p, i) => ({ id: i, kind: i % 2 === 0 && i / 2 < M.refuges.jars ? 'jar' : i % 2 === 1 && (i - 1) / 2 < M.refuges.drums ? 'drums' : 'jar', x: p.x, z: p.z, yaw: p.a * 3.1, used: false }));
  return { x: W.x, z: W.z, face, den, refuges, leash: M.leash, R: M.leash + 1.5, short: refuges.length < want };
}
// Where the Workbench builds it (pure): clear seabed near the fish, away from the band's keeper, its ground, the rift and the start. from: { x, z, yaw }
// of the fish; avoid: more circles [x, z, r] to keep off (the octopus's garden, the sand flat ...). The fish is put facing its den's opening.
export function benchSpot(world, from, avoid = []) {
  const M = MASON, rift = world.rift, kg = world.keeperGround, sp = world.spawn, wrap = world.wrap || ((d) => d), solids = (world.solids || []).filter((c) => !c.off);
  let best = null;
  for (const d of [26, 32, 22, 38, 44]) for (const turn of [0, 0.5, -0.5, 1, -1, 1.6, -1.6, 2.2, -2.2, Math.PI]) {
    const a = from.yaw + turn, x = from.x + Math.sin(a) * d, z = from.z + Math.cos(a) * d;
    if (rift && rift.in(x, z) > -(M.leash + M.edge + 2)) continue;
    if (kg && Math.hypot(wrap(x - kg.x), wrap(z - kg.z)) < 40) continue;
    if (sp && Math.hypot(wrap(x - sp.x), wrap(z - sp.z)) < 18) continue;
    if (avoid.some(([ax, az, r]) => Math.hypot(wrap(x - ax), wrap(z - az)) < r + M.leash + 2)) continue;
    let score = 0; for (const c of solids) { const e = Math.hypot(wrap(x - c.x), wrap(z - c.z)) - c.r; if (e < M.leash + 2) score += 1 + (M.leash + 2 - e) * 0.2; }
    for (const s of world.sites || []) { const e = Math.hypot(wrap(x - s[0]), wrap(z - s[1])) - s[2]; if (e < M.leash) score += 0.5; }
    if (!best || score < best.score) best = { x, z, face: Math.atan2(from.x - x, from.z - z), score, d, turn };
    if (score === 0) return best;
  }
  return best;
}

// ---------------------------------------------------------------- the fight
// opts: plan (layMasonGround's); look (false: no model, for the Node tools); seal: a rift he keeps ({ floor, look }: he makes its seal and keeps the fish
// out of the rift until he is beaten or bribed, as guards.js does; the first band's own has it; left out for the Workbench's spare).
// game: bite(n, joint, from), daze(seconds, from, push), event(kind, pos), fed?
// What of his ground stands on the bed (the den's drums, his jar): the band's dressing is not left growing through it (world.clearDressing, the job "solid")
export function masonFoot(plan, world) { return [...plan.den.map((d) => ({ x: d.x, z: d.z, r: MASONLOOK.drum.r + 0.05, top: world.drawn(d.x, d.z) + (d.y + 1) * MASONLOOK.drum.h })), { x: plan.x, z: plan.z, r: MASON.jar.r + 0.1 }]; }
export function createMason(scene, world, { plan, look = true, seal: sealOpts = null, hold: held = () => false } = {}, game) { // (hold: as guards.js's, the job "gate")
  if (look) world.clearDressing?.(masonFoot(plan, world)); // (the job "solid")
  const M = MASON, T = world.size, rift = world.rift, root = new THREE.Group(); root.name = 'mason'; scene.add(root);
  const trash = [], keep = (o) => { trash.push(o); return o; };
  const W = new THREE.Vector3(plan.x, world.height(plan.x, plan.z), plan.z), off = new THREE.Vector3(); // off: the copy of the band the fish is in
  const actor = look ? make('masonkeeper') : null, rig = actor?.rig || null; if (actor) { root.add(actor.object); trash.push({ dispose: () => actor.dispose() }); }
  const ground = (x, z) => world.drawn ? world.drawn(x, z) : world.height(x, z);
  // ---- his ground, drawn: the den's drums, the spare jars and the drum stacks
  const props = [], refugeMesh = new Map();
  if (look) {
    const pal = actor.look.palette, mat = keep(alive(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide }))), jarG = keep(jarModel(pal)), drumG = keep(drumModel(pal));
    const put = (g, x, y, z, rx, ry, rz = 0) => { const o = new THREE.Mesh(g, mat); o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.castShadow = true; o.receiveShadow = true; root.add(o); props.push(o); return o; };
    for (const d of plan.den) put(drumG, d.x, ground(d.x, d.z) - 0.05 + d.y * MASONLOOK.drum.h * 0.98, d.z, d.lean, d.yaw, d.lean * 0.5);
    const skirt = world.contact?.add(plan.den.filter((d) => d.y === 0).map((d) => ({ x: d.x, z: d.z, r: MASONLOOK.drum.r, top: ground(d.x, d.z) + MASONLOOK.drum.h * 2 }))); // the den's soft shadow on the bed (contact.js; his jars and drum stacks have none: they go when he takes them)
    if (skirt) trash.push({ dispose: () => skirt.remove() });
    for (const r of plan.refuges) { const g = new THREE.Group(); root.add(g); const b = ground(r.x, r.z);
      if (r.kind === 'jar') { const o = new THREE.Mesh(jarG, mat); o.castShadow = o.receiveShadow = true; o.rotation.set(Math.PI, r.yaw, 0, 'YXZ'); o.position.set(r.x, b + MASONLOOK.jar.h - 0.04, r.z); g.add(o); } // standing, mouth up
      else for (let i = 0; i < 2; i++) { const o = new THREE.Mesh(drumG, mat); o.castShadow = o.receiveShadow = true; o.position.set(r.x + (i ? 0.06 : 0), b - 0.04 + i * MASONLOOK.drum.h, r.z); o.rotation.y = r.yaw + i * 0.5; g.add(o); }
      refugeMesh.set(r, g); }
  }
  // ---- the beads over him: what he has left, as the other keepers have
  const beadGeo = keep(new THREE.SphereGeometry(0.16, 6, 5)), beadMat = keep(new THREE.MeshBasicMaterial({ color: '#f2faf7' }));
  const beads = look ? Array.from({ length: M.hp }, () => { const b = new THREE.Mesh(beadGeo, beadMat); root.add(b); return b; }) : [];
  // a soft ring where an arm or a shard is aimed: it comes up through the tell and goes, never pulses
  const glowMap = look ? keep(glowTexture()) : null;
  const markMat = look ? keep(new THREE.SpriteMaterial({ map: glowMap, color: '#ffd9a0', blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 })) : null;
  const mark = look ? new THREE.Sprite(markMat) : null; if (mark) { mark.scale.setScalar(1.1); root.add(mark); }
  // the seal is the scene's, not his root's: his root is moved to the copy of the band the fish is in, and the seal moves itself there too
  // (seal.js update), so under his root it was moved twice and drawn a whole band away whenever the fish was not in the band's own copy
  // (the owner, 1 Dec: no shoal over the 1st band's closed rift, come to it from the sand flat or the reef)
  let seal = sealOpts && rift ? createSeal(scene, world, { floor: sealOpts.floor || 0, look: sealOpts.look || SEAL.looks[0] }) : null;

  // ---- what he is and does
  const S = { kind: 'mason', state: 'sit', t: 0, T: 0, hp: M.hp, done: false, bribed: false, danger: 0, armour: 'jar', squeeze: 0, stage: 0, shields: 0, hurts: 0, runHurt: false, runT: 0,
    phase: 1, near: false, narrow: 0, cool: M.arm.first, throwT: M.throw.first, bounceT: 0, mouthT: -1, closeT: 0, shieldT: 0, cowerT: 0, arm: null, wind: null, shot: null, refuge: null,
    bites: 0, byKind: {}, hits: 0, bounces: 0, log: [], said: {} };
  const pos = new THREE.Vector3(W.x, W.y, W.z), vel = new THREE.Vector3(), target = { x: 0, y: 0, z: 0, room: M.jar.room, orbit: 0.7, fit: 0.4, can: false, left: 1, threat: 1, progress: 0, arcStart: 0, arcSign: 1, sweep: 1 };
  let yaw = plan.face, bait = null; const spurned = new WeakSet(), FJ = [], SN = new THREE.Vector3(), V = new THREE.Vector3(), V2 = new THREE.Vector3(), AIM = new THREE.Vector3(), JA = new THREE.Vector3(), JB = new THREE.Vector3(), HEAD = new THREE.Vector3(), CROWN = new THREE.Vector3();
  const set = (state, t = 0) => { S.state = state; S.t = S.T = t; };
  const note = (kind, v = {}) => { S.log.push({ kind, t: +(S.clock || 0).toFixed(2), ...v }); if (S.log.length > 300) S.log.shift(); };
  const toWorld = (p) => p.clone().add(off);
  const event = (kind, p = pos) => game.event?.(kind, toWorld(p));
  const fwdX = () => Math.sin(yaw), fwdZ = () => Math.cos(yaw);
  // where things of his are now (his ground's own space)
  const bedAt = (x, z) => world.height(x, z);
  function jarAxis() { const L = MASONLOOK.jar, b = bedAt(pos.x, pos.z), c = Math.cos(L.tilt), s = Math.sin(L.tilt); JA.set(pos.x - fwdX() * L.back, b + L.rim, pos.z - fwdZ() * L.back); JB.copy(JA).add(V.set(-fwdX() * s * L.h, c * L.h, -fwdZ() * s * L.h)); }
  const AX = new THREE.Vector3(), axisAt = (y) => { if (y < JA.y - 0.3 || y > JB.y + 0.3) return null; const t = clamp((y - JA.y) / (JB.y - JA.y), 0, 1); return AX.lerpVectors(JA, JB, t); }; // the jar's axis at a height (after jarAxis)
  const jarGap = (p) => { const q = axisAt(p.y); return q ? Math.hypot(p.x - q.x, p.z - q.z) : Infinity; }; // across, from the axis
  const near = (p, q, r) => Math.hypot(p.x - q.x, p.z - q.z) < r && Math.abs(p.y - q.y) < r + 1.1; // across within r, and up or down within r and a fish's height off the bed (he is on the bed, the fish swims over it)
  const crown = () => CROWN.set(pos.x, bedAt(pos.x, pos.z) + (S.state === 'run' && S.jet ? 1.3 : 0.45), pos.z);
  const headOut = () => HEAD.set(pos.x + fwdX() * MASONLOOK.out * S.outK, bedAt(pos.x, pos.z) + 0.55, pos.z + fwdZ() * MASONLOOK.out * S.outK);
  S.outK = 0;
  const phaseNow = () => (S.hurts >= M.phase2 ? 2 : 1);
  const fishNear = (r) => { const c = crown(); for (let j = 0; j < FJ.length; j++) if (FJ[j].distanceTo(c) < r) return true; return false; };
  const nearestJoint = (p) => { let best = -1, d = 1e9; for (let j = 0; j < FJ.length; j++) { const e = FJ[j].distanceTo(p); if (e < d) { d = e; best = j; } } return { j: best, d }; };
  const tailmostWithin = (p, r) => { for (let j = FJ.length - 1; j >= 0; j--) if (FJ[j].distanceTo(p) < r) return j; return -1; };
  const bite = (n, j, kind) => { if (j < 0) return false; const ok = game.bite(n, j, toWorld(crown())); if (ok) { S.bites += n; S.byKind[kind] = (S.byKind[kind] || 0) + n; note('bite', { kind, j, st: S.state, arm: S.armour, prog: +target.progress.toFixed(2) }); } return ok; };

  function hurt(how) {
    if (S.done || S.bribed) return null;
    S.hp--; S.hurts++; S.hits++; S.runHurt = true; note('hurt', { how, hp: S.hp }); event('hurt');
    if (S.hp <= 0) { fall(); return { kind: 'guard', pos: toWorld(pos), food: 0, killed: false }; }
    if (S.hurts === M.phase2) event('phase2');
    if (S.armour !== 'none') { const was = S.armour; S.armour = 'none'; S.shields = 0; S.knocked = was === 'jar'; S.squeeze = 0; S.stage = 0; event('knocked'); } // half out: the shell knocked off him
    if (bait) { spurned.add(bait); bait = null; }
    S.arm = null; S.wind = null; set('reel', M.naked.reel); return { kind: 'guard', pos: toWorld(pos), food: 0 };
  }
  function fall() { S.done = true; S.danger = 0; S.arm = null; S.wind = null; S.shot = null; S.armour = 'none'; set('down'); if (!held()) seal?.update?.(0, {}, true); event('down'); note('down'); }
  function bare(how) { // the jar is broken (or the last shield gone): he panics, and runs for the next shell
    S.armour = 'none'; S.shields = 0; S.squeeze = 0; S.arm = null; S.wind = null; S.runHurt = false; S.runT = 0; S.jet = false; S.legT = M.naked.startle;
    if (bait) { spurned.add(bait); bait = null; }
    S.refuge = pickRefuge(); set(S.refuge ? 'run' : 'cower'); S.cowerT = 0; if (how !== 'reel') event('bare'); note('bare', { how, to: S.refuge ? S.refuge.kind : 'none' });
  }
  function pickRefuge() { const prefer = phaseNow() === 2 ? 'drums' : 'jar'; let best = null, bd = 1e9;
    for (const pass of [prefer, null]) { for (const r of plan.refuges) { if (r.used || (pass && r.kind !== pass)) continue; const d = Math.hypot(r.x - pos.x, r.z - pos.z); if (d < bd) { bd = d; best = r; } } if (best) break; }
    return best; }

  // a dash that meets him (main.js calls it while the fish dashes): null, { bounced }, or the blow
  function ram(snout, power = 1) {
    if (S.done || S.bribed) return S.bribed ? null : null;
    SN.copy(snout).sub(off);
    if (S.state === 'half' || S.state === 'bait' && S.outK > 0.5) { if (near(SN, headOut(), M.bait.ram)) return hurt('half'); }
    if (S.armour === 'jar' && S.state !== 'half') { jarAxis(); if (jarGap(SN) < M.jar.r + M.jar.ram) return bounce('jar'); }
    if (S.armour === 'shields' && S.state !== 'half') { const c = crown(); if (near(SN, c, 1.9)) return bounce('shield'); } // (half out for a bait, one shield is down and he is open)
    if (S.armour === 'none') { const c = crown(); c.y += 0.25;
      const open = S.state === 'run' || S.state === 'reel' && !S.runHurt || S.state === 'don' && S.t > S.T - M.naked.open || S.state === 'cower';
      if (open && near(SN, c, M.naked.hit)) { if (S.state === 'cower') { if (S.cowerT > 0) return { bounced: true }; S.cowerT = M.naked.cower; return hurt('cower'); } if (!S.runHurt) return hurt('ram'); }
    }
    return null;
  }
  function bounce(what) {
    if (S.bounceT > 0) return { bounced: true };
    S.bounceT = M.bounce.every; S.bounces++; S.narrow = M.bounce.narrow; S.rung = true; S.mouthT = M.bounce.bite; note('bounce', { what });
    V.copy(SN).sub(crown()).setY(0); if (V.lengthSq() < 1e-6) V.set(fwdX(), 0, fwdZ()); V.normalize();
    game.daze?.(M.bounce.daze, V.clone(), M.bounce.push); event(what === 'jar' ? 'clang' : 'clunk'); return { bounced: true };
  }
  // a body drawn all the way round what can be coiled (main.js, as for the Keeper's leg): a jar squeezes; a shield comes off; bare, he is hurt
  function wrapped() {
    if (S.done || S.bribed) return;
    if (S.armour === 'jar' && S.closeT <= 0) { S.closeT = M.squeeze.closeEvery; S.squeeze += M.squeeze.close; }
    else if (S.armour === 'shields' && S.closeT <= 0) { S.closeT = M.squeeze.closeEvery; S.shieldT += M.shields.hold * M.shields.close; }
    else if (S.armour === 'none' && (S.state === 'run' && S.runT > M.naked.coilAfter || S.state === 'don' && S.t > S.T - M.naked.open) && !S.runHurt) hurt('coil');
    else if (S.state === 'cower' && S.cowerT <= 0) { S.cowerT = M.naked.cower; hurt('coil'); }
  }

  function update(dt, ctx) {
    S.clock = (S.clock || 0) + dt;
    const f = ctx.pos; off.set(T * Math.round((f.x - W.x) / T), 0, T * Math.round((f.z - W.z) / T)); root.position.copy(off); // the copy of the band the fish is in
    const J = ctx.joints || []; while (FJ.length < J.length) FJ.push(new THREE.Vector3()); FJ.length = J.length; for (let j = 0; j < J.length; j++) FJ[j].copy(J[j]).sub(off);
    const fish = FJ[0] || V2.set(1e4, 0, 1e4), playing = ctx.playing !== false;
    S.t -= dt; S.bounceT -= dt; S.closeT -= dt; S.cowerT -= dt; S.narrow = Math.max(0, S.narrow - dt);
    const dW = Math.hypot(fish.x - W.x, fish.z - W.z), dMe = Math.hypot(fish.x - pos.x, fish.z - pos.z);
    S.near = playing && !S.done && !S.bribed && dMe < M.near; S.danger = S.near ? 0.7 : 0;
    S.phase = phaseNow();
    // the bite from the jar's mouth, a moment after a ram rang it
    S.mouthAgain = (S.mouthAgain || 0) - dt; if (S.mouthT >= 0 && (S.mouthT -= dt) < 0) { jarAxis(); const { j, d } = nearestJoint(JA); if (d < M.bounce.mouth && playing && S.mouthAgain <= 0) { S.mouthAgain = M.bounce.again; bite(M.bounce.cost, j, 'mouth'); } }
    if (S.done) { S.outK = damp(S.outK, 0, 4, dt); }
    else if (S.bribed) paid(dt, ctx);
    else fight(dt, ctx, fish, dW, dMe, playing);
    // the ring the wrap keys go round: the jar where the coil sits, him behind his shields, or him bare
    S.wrap = null;
    if (!S.done && !S.bribed && playing && S.state !== 'down') {
      if (S.armour === 'jar' && S.state !== 'half') { jarAxis(); target.x = pos.x - fwdX() * M.jar.ringBack; target.z = pos.z - fwdZ() * M.jar.ringBack; target.y = bedAt(pos.x, pos.z) + M.jar.ringY; target.room = M.jar.room; S.wrap = target; }
      else if (S.armour === 'shields') { target.x = pos.x; target.z = pos.z; target.y = bedAt(pos.x, pos.z) + 1.2; target.room = M.shields.room; S.wrap = target; }
      else if (S.armour === 'none') { const c = crown(); target.x = c.x; target.z = c.z; target.y = c.y + 0.3; target.room = M.naked.room; S.wrap = target; }
      if (S.wrap) { target.can = canWrap(ctx.total ?? 3.5, target.room); target.x += off.x; target.z += off.z; } // (handed over in the world's space)
    }
    if (!S.wrap) target.progress = 0;
    seal?.update(dt, ctx, (S.done || S.bribed) && !held());
    draw(dt, ctx);
  }

  function fight(dt, ctx, fish, dW, dMe, playing) {
    const A = M.arm, st = S.state, bed = bedAt(pos.x, pos.z), held = target.progress;
    // ---- armoured: in a jar or behind shields
    if (st === 'sit') {
      // the squeeze: a coil held round the jar
      if (S.armour === 'jar' && target.can && held >= M.squeeze.from && playing) { S.squeeze += (dt / M.squeeze.time) * clamp((held - M.squeeze.from) / (M.squeeze.full - M.squeeze.from), 0.4, 1); if (!S.said.coil) { S.said.coil = 1; event('squeeze'); } }
      if (S.armour === 'jar') { const stage = S.squeeze >= 0.75 ? 3 : S.squeeze >= 0.5 ? 2 : S.squeeze >= 0.25 ? 1 : 0; /* three stages to be read, then it breaks */ if (stage > S.stage) { S.stage = stage; S.narrow = 0.9; event('crack'); note('crack', { stage }); } if (S.squeeze >= 1) { S.broke = true; event('break'); return bare('broken'); } }
      if (S.armour === 'shields') { if (target.can && held >= M.shields.from && playing) S.shieldT += dt; if (S.shieldT >= M.shields.hold) { S.shieldT = 0; S.shields--; event('shieldoff'); note('shieldoff', { left: S.shields }); if (S.shields <= 0) return bare('shields'); } }
      // a shed tail near him: he goes for it, shell and all
      const b = playing ? ctx.pieces?.find((p) => p.kind === 'decoy' && !p.dead && p.life > 0.8 && !spurned.has(p) && V.copy(p.pos).sub(off).distanceTo(pos) < M.bait.near && Math.hypot(p.pos.x - off.x - W.x, p.pos.z - off.z - W.z) < M.leash + 3) : null;
      if (b && !S.arm && !S.wind) { bait = b; S.arm = null; set('bait', M.bait.most); note('bait'); return; }
      // his arms: the one facing the nearest part of the body within reach is raised (the tell), aimed, and strikes
      if (S.arm) stepArm(dt, playing);
      else if (playing && (S.cool -= dt) <= 0) { const c = crown(); let best = -1, bd = A.reach; for (let j = 0; j < FJ.length; j++) { const d = FJ[j].distanceTo(c); if (d < bd && d > 0.4) { bd = d; best = j; } }
        if (best >= 0) startArm(best); }
      // phase two: shards thrown at a fish farther off
      if (S.phase === 2) stepThrow(dt, fish, dMe, playing);
      // home with his shell to the den, when the fish has gone off (or out of his ground)
      const away = dMe > M.home.far || dW > M.back; const dDen = Math.hypot(pos.x - W.x, pos.z - W.z);
      if (away && dDen > 0.4 && !S.arm && !S.wind) { walkTo(dt, W, M.home.walk); turnTo(dt, Math.atan2(W.x - pos.x, W.z - pos.z), 1.5); }
      else if (dW < M.back) turnTo(dt, Math.atan2(fish.x - pos.x, fish.z - pos.z), 1.4);
      if (dW > M.back && dDen <= 0.4) turnTo(dt, plan.face, 0.8);
    }
    // ---- going for a shed tail, carrying his shell; then half out of it, reaching
    else if (st === 'bait' || st === 'half') {
      if (!bait || bait.dead || bait.life < 0.3) { bait = null; S.arm = null; set('sit'); S.cool = 0.6; return; }
      const bx = bait.pos.x - off.x, bz = bait.pos.z - off.z, d = Math.hypot(bx - pos.x, bz - pos.z);
      bait.life = Math.max(bait.life, 0.9); turnTo(dt, Math.atan2(bx - pos.x, bz - pos.z), 2.5);
      if (st === 'bait') { if (Math.hypot(bx - W.x, bz - W.z) > M.leash + 3 || S.t <= 0) { spurned.add(bait); bait = null; set('sit'); return; } if (d > M.bait.reach) walkTo(dt, { x: bx, z: bz }, M.bait.walk); else { set('half', M.bait.out + M.bait.hold + M.bait.eat); if (S.armour === 'shields') { S.shields--; event('shieldoff'); note('shieldoff', { left: S.shields, how: 'bait' }); } event('half'); } }
      else { const k = S.T - S.t; S.outK = clamp(k / M.bait.out, 0, 1);
        if (k > M.bait.out) S.arm = { i: S.armour === 'shields' ? 1 : 0, phase: 'strike', k: 1, at: V2.set(bx, bedAt(bx, bz) + 0.2, bz).clone(), bait: true };
        if (k > M.bait.out + M.bait.hold && !bait.eatenBy) { bait.eatenBy = 'mason'; bait.life = 0.35; }
        if (S.t <= 0) { bait.dead = true; bait = null; S.arm = null; S.outK = 0; if (S.armour === 'shields' && S.shields <= 0) return bare('shields'); set('sit'); S.cool = 0.8; } }
      if (st === 'bait') S.outK = damp(S.outK, 0, 6, dt);
    }
    // ---- bare: startled, then jetting and crawling for the next shell
    else if (st === 'run') {
      S.runT += dt; const r = S.refuge; if (!r || r.used) { S.refuge = pickRefuge(); if (!S.refuge) { set('cower'); return; } }
      if (S.legT > 0) { S.legT -= dt; return; } // startled: a moment's freeze
      const to = S.refuge, d = Math.hypot(to.x - pos.x, to.z - pos.z); turnTo(dt, Math.atan2(to.x - pos.x, to.z - pos.z), 6);
      S.gait = (S.gait || 0) + dt; const cycle = M.naked.jetFor + M.naked.crawlFor; S.jet = (S.gait % cycle) < M.naked.jetFor;
      walkTo(dt, to, S.jet ? M.naked.jet : M.naked.crawl, 6);
      if (d < 0.9) { set('don', M.naked.don); vel.set(0, 0, 0); S.jet = false; event('don'); }
    }
    else if (st === 'reel') { vel.multiplyScalar(Math.exp(-5 * dt)); if (S.t <= 0) { if (S.armour === 'none') { const keepHurt = S.runHurt; bare('reel'); S.runHurt = keepHurt; S.legT = 0; } else set('sit'); } }
    else if (st === 'don') { const r = S.refuge; if (r && !r.used) { r.used = true; note('don', { shell: r.kind }); } if (S.t <= 0) { S.armour = r && r.kind === 'drums' ? 'shields' : 'jar'; S.shields = S.armour === 'shields' ? 2 : 0; S.squeeze = 0; S.stage = 0; S.shieldT = 0; S.refuge = null; S.cool = 1.4; S.throwT = M.throw.first; set('sit'); event('armoured'); if (S.armour === 'shields' && !S.said.shields) { S.said.shields = 1; event('shields'); } } }
    else if (st === 'cower') { const d = Math.hypot(W.x - pos.x, W.z - pos.z); if (d > 0.5) walkTo(dt, W, M.naked.crawl); if (S.phase === 2) stepThrow(dt, fish, dMe, playing); }
    S.outK = st === 'half' ? S.outK : damp(S.outK, 0, 6, dt);
  }
  function startArm(j) { const c = crown(), bearing = Math.atan2(FJ[j].x - c.x, FJ[j].z - c.z); let best = 2, bd = 9;
    const banned = new Set([S.armour === 'shields' ? 1 : -1, S.armour === 'shields' ? 6 : -1, S.wind ? 0 : -1]);
    for (let i = 0; i < 8; i++) { if (banned.has(i)) continue; const a = Math.PI / 8 + (i * Math.PI) / 4 + yaw, e = Math.abs(wrapPi(a - bearing)); if (e < bd) { bd = e; best = i; } }
    S.arm = { i: best, j, phase: 'tell', k: 0, t: 0, at: FJ[j].clone() }; note('tell', { arm: best, j }); }
  function stepArm(dt, playing) { const A = M.arm, R = S.arm; R.t += dt;
    if (R.phase === 'tell') { R.k = R.t / A.tell; if (R.k < A.aim && FJ[R.j]) R.at.copy(FJ[R.j]); if (R.t >= A.tell) { R.phase = 'strike'; R.t = 0; R.k = 0; } }
    else if (R.phase === 'strike') { R.k = R.t / A.strike; if (R.t >= A.strike) { const j = tailmostWithin(R.at, A.hit); if (j >= 0 && playing) bite(A.cost, j, 'arm'); else note('miss', { arm: R.i }); R.phase = 'back'; R.t = 0; } }
    else { R.k = R.t / A.back; if (R.t >= A.back) { S.arm = null; S.cool = target.progress > 0.5 ? A.coiled : A.every; } } }
  function stepThrow(dt, fish, dMe, playing) { const H = M.throw;
    if (S.shot) { const s = S.shot; s.p.addScaledVector(s.v, dt); s.life -= dt; const left = s.to.distanceTo(s.p), j = left < H.land ? tailmostWithin(s.p, H.hit) : -1; // (thrown at a spot: it takes what is there as it comes down on it, and breaks on the bed)
      if (j >= 0 && playing) { bite(H.cost, j, 'shard'); event('shardhit', s.p); S.shot = null; } else if (s.life <= 0 || s.v.dot(V.subVectors(s.to, s.p)) < 0 || s.p.y < bedAt(s.p.x, s.p.z)) { event('shardland', s.p); S.shot = null; } }
    if (S.wind) { const w = S.wind; w.t += dt; w.k = w.t / H.wind; const mid = FJ[Math.floor(FJ.length / 2)] || fish; if (w.k < H.aim) w.at.copy(mid);
      if (w.t >= H.wind) { const from = crown().clone(); from.y += 2.2; S.shot = { p: from, to: w.at.clone(), v: w.at.clone().sub(from).setLength(H.speed), life: H.life }; S.wind = null; S.throwT = H.every; event('throw'); note('throw'); } return; }
    if (!playing || S.arm || S.state === 'half') return;
    if ((S.throwT -= dt) <= 0 && dMe > H.min && dMe < H.range) { const mid = FJ[Math.floor(FJ.length / 2)] || fish; S.wind = { t: 0, k: 0, at: mid.clone() }; event('windup'); note('wind'); } }
  const turnTo = (dt, a, rate) => { yaw += clamp(wrapPi(a - yaw), -rate * dt, rate * dt); };
  function walkTo(dt, to, speed, turn = 3) { V.set(to.x - pos.x, 0, to.z - pos.z); const d = V.length(); if (d > 1e-3) vel.lerp(V.multiplyScalar(Math.min(speed, d * turn) / d), 1 - Math.exp(-turn * dt)); else vel.set(0, 0, 0);
    pos.addScaledVector(vel, dt); const dx = pos.x - W.x, dz = pos.z - W.z, l = Math.hypot(dx, dz); if (l > M.leash + 1.5) { pos.x = W.x + dx / l * (M.leash + 1.5); pos.z = W.z + dz / l * (M.leash + 1.5); }
    pos.y = bedAt(pos.x, pos.z); return d; }

  // ---- bribed (bribe.js lays the stone and takes the discs): over to the stone, the discs taken up, back to his den, settled there
  let stone = null;
  function offer(at) { stone = at ? { x: at.x, z: at.z } : null; }
  function bribe(at) { if (S.done || S.bribed) return false; if (at) offer(at); Object.assign(S, { bribed: true, danger: 0, arm: null, wind: null, shot: null }); bait = null; target.progress = 0; vel.set(0, 0, 0);
    set('paid', M.bribe.most); event('bribed'); note('bribed'); return true; } // (bare when paid, he takes his discs as he is)
  function paid(dt, ctx) { const B = M.bribe, st = stone ? { x: stone.x, z: stone.z } : { x: pos.x, z: pos.z }, toStone = Math.atan2(st.x - pos.x, st.z - pos.z);
    if (S.state === 'paid') { V.set(pos.x - st.x, 0, pos.z - st.z); if (V.lengthSq() < 1e-4) V.set(0, 0, 1); V.setLength(B.stand); turnTo(dt, toStone, 3); if (stroll(dt, { x: st.x + V.x, z: st.z + V.z }, B.walk) < 0.6 || S.t <= 0) { vel.set(0, 0, 0); set('take', B.take); } }
    else if (S.state === 'take') { turnTo(dt, toStone, 3); S.arm = { i: 0, phase: 'strike', k: 1, at: V2.set(st.x, bedAt(st.x, st.z) + 1, st.z).clone() }; if (S.t <= 0) { S.arm = null; set('aside', B.most); event('taken'); } }
    else if (S.state === 'aside') { turnTo(dt, Math.atan2(W.x - pos.x, W.z - pos.z), 3); if (stroll(dt, W, B.walk) < 0.5 || S.t <= 0) { vel.set(0, 0, 0); set('settled'); } }
    else { const f = FJ[0]; if (f && Math.hypot(f.x - pos.x, f.z - pos.z) < 14) turnTo(dt, Math.atan2(f.x - pos.x, f.z - pos.z), 0.5); else turnTo(dt, plan.face, 0.5); } }
  const stroll = (dt, to, speed) => { V.set(to.x - pos.x, 0, to.z - pos.z); const d = V.length(); if (d > 1e-3) vel.lerp(V.multiplyScalar(Math.min(speed, d * 2) / d), 1 - Math.exp(-3 * dt)); pos.addScaledVector(vel, dt); pos.y = bedAt(pos.x, pos.z); return d; }; // (off his leash)

  // ---- drawn: the rig is told where he is and what he is about
  function draw(dt, ctx) {
    for (const [r, g] of refugeMesh) g.visible = !r.used;
    if (!rig) { S.rung = false; S.broke = false; S.knocked = false; return; }
    const st = S.state, mood = S.done ? 'down' : S.bribed && st === 'settled' ? 'settled' : st === 'run' ? (S.legT > 0 ? 'reel' : S.jet ? 'jet' : 'crawl') : st === 'reel' || st === 'cower' ? 'reel' : 'sit';
    const don = st === 'don' && S.refuge ? { x: S.refuge.x, z: S.refuge.z, k: clamp(1 - S.t / S.T, 0, 1), kind: S.refuge.kind } : st === 'don' && S.donWas ? S.donWas : null; if (don) S.donWas = don;
    const fishW = FJ[0] ? V2.copy(FJ[0]) : null;
    rig.update(dt, { x: pos.x, z: pos.z, yaw, ground, watch: fishW, mood, armour: S.armour, squeeze: S.squeeze, stage: S.stage, out: S.outK, shields: S.shields, arm: S.arm, wind: S.wind, shot: S.shot ? S.shot.p : null,
      narrow: S.narrow > 0 ? 1 : S.stage > 0 && target.progress > 0.5 ? 0.6 : 0, rung: S.rung, broke: S.broke, knocked: S.knocked, don: st === 'don' ? don : null });
    S.rung = false; S.broke = false; S.knocked = false;
    beads.forEach((b, i) => { b.visible = !S.done && !S.bribed && i < S.hp; b.position.set(pos.x + (i - (M.hp - 1) / 2) * 0.5, bedAt(pos.x, pos.z) + 2.9, pos.z); });
    // the aimed point: an arm's through its tell, a shard's through its wind-up
    const aimAt = S.arm && S.arm.phase === 'tell' && !S.arm.bait ? S.arm.at : S.wind ? S.wind.at : null, want = aimAt ? 0.55 : 0;
    markMat.opacity = damp(markMat.opacity, want, 6, dt); if (aimAt) mark.position.copy(aimAt);
  }

  // ---- the fish is kept out of his jar and his den's drums (the head; the body passes, so that a coil can lie close round the jar)
  function pushOut(p, radius) {
    V.copy(p).sub(off);
    if (Math.abs(V.x - W.x) < M.leash + 4 && Math.abs(V.z - W.z) < M.leash + 4 && !S.done) {
      if (S.armour === 'jar' && S.state !== 'half') { jarAxis(); const q = axisAt(V.y); // the jar's skin, pushed out from across (never up: the head is not lifted over it)
        if (q) { const dx = V.x - q.x, dz = V.z - q.z, d = Math.hypot(dx, dz), want = M.jar.solid + radius; if (d < want && d > 1e-4) { p.x = q.x + dx / d * want + off.x; p.z = q.z + dz / d * want + off.z; V.x = p.x - off.x; V.z = p.z - off.z; } } }
      for (const dd of plan.den) { const top = bedAt(dd.x, dd.z) + (dd.y + 1) * MASONLOOK.drum.h; if (V.y > top + radius) continue; const dx = V.x - dd.x, dz = V.z - dd.z, d = Math.hypot(dx, dz), want = MASONLOOK.drum.r + radius; if (d < want && d > 1e-4) { V.x = dd.x + dx / d * want; V.z = dd.z + dz / d * want; p.x = V.x + off.x; p.z = V.z + off.z; } }
    }
    if (seal && ((!S.done && !S.bribed) || held())) { const top = rift.ledgeY + 0.5 + radius; if (p.y < top && rift.in(p.x, p.z) > rift.ledge - 0.3) p.y = top; } // (keeping a rift: as guards.js)
  }
  function dispose() { seal?.dispose(); scene.remove(root); for (const o of trash) o.dispose?.(); }
  // where his mouth is (bribe.js flies the discs to it)
  const mouth = (out = new THREE.Vector3()) => out.set(pos.x + fwdX() * 0.6 + off.x, bedAt(pos.x, pos.z) + 0.7, pos.z + fwdZ() * 0.6 + off.z);
  const debug = {
    set, fall, hurt, bare, plan, W, // for the checks and the Workbench
    squeezeTo(v) { S.squeeze = v; S.stage = v >= 0.75 ? 3 : v >= 0.5 ? 2 : v >= 0.25 ? 1 : 0; },
    naked() { S.broke = true; bare('bench'); },
    phase2() { S.hurts = M.phase2; S.hp = M.hp - M.phase2; for (const r of plan.refuges) if (r.kind === 'jar') r.used = true; S.armour = 'shields'; S.shields = 2; S.squeeze = 0; S.stage = 0; S.throwT = M.throw.first; set('sit'); S.said.shields = 1; event('shields'); },
    jar: () => { jarAxis(); return { a: JA.clone().add(off), b: JB.clone().add(off) }; }, head: () => headOut().clone().add(off), crown: () => crown().clone().add(off),
    get bait() { return bait; }, target,
  };
  // reseal: the Workbench's 'Closed rift: glass / shoal' (as guards.js); a rift already open stays open. bend: the rest of the body is never turned
  // aside by him (only the head, pushOut), so that a coil can lie close round the jar: there is nothing to do, and it is here for the band's keeper's surface
  const reseal = (to) => { if (!seal) return; seal.dispose(); seal = createSeal(scene, world, { floor: sealOpts.floor || 0, look: to || SEAL.looks[0] }); if ((S.done || S.bribed) && !held()) seal.gone(); };
  const bend = () => {};
  return { update, ram, wrapped, pushOut, bribe, offer, dispose, mouth, reseal, bend, state: S, kind: 'mason', pos, rig, root, plan, world, debug,
    get worldPos() { return pos.clone().add(off); }, get yaw() { return yaw; }, get ring() { return S.wrap; }, get done() { return S.done || S.bribed; }, get beaten() { return S.done; }, get bribed() { return S.bribed; },
    get seal() { return seal; }, get view() { return S.near ? M.view : 0; }, shapes: () => [] };
}
