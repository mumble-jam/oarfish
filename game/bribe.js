// The Keeper's bribe (the owner's design, 28 Nov: the first band's Keeper stays a crazy-hard boss that a player normally pays, and can beat if tough).
// On the rift's bank, to one side of the Keeper's ground (since 28 Nov: from its old place out toward the start what paying does, the seal opening, could
// not be seen), stands his stone: a round stone table, its top dark slate with the price laid on it
// as rings (createBoard, as the hermit crabs' table and the octopus's hoard show theirs), one ring a disc, each filled with a disc for each one the fish
// carries; all filled, they breathe. It stands out of his reach (at least `BRIBE.out` from the middle of his ground: he takes up with a body only within
// 18 m of him and within his leash and 7 m of the middle of his ground, so a fish can stop at it without the fight beginning, and one already fighting
// him can swim out to it), and far enough from the rift's line that nothing laid on it can go in. A fish comes to it from inland, facing the rift.
//   the head brought to it and the interact key pressed (interact.js; it was the market's stop, the body let be over it), carrying `price` discs: the discs fly off the body onto the stone (`discs.take`), the rift's seal opens as it does when he
//   falls, and he comes over, takes them up into his mouth, walks off away from it and from the rift and settles there, tucked, for the rest of this dive (guards.js,
//   `bribe`, the `paid` / `take` / `aside` / `settled` states). He fights no more, cannot be hurt, and nothing of the beaten Keeper's is given.
//   with too few: nothing is taken, the empty rings blink (the crabs' and the octopus's refusal) and a line says the rings are discs still to find;
//   the stone waits `refuse` seconds before it reads the fish again.
// While a fish is near the stone and not fighting him, he comes to the edge of his ground on the stone's side and holds his great claw up and open
// toward it (`KEEPER_FIGHT.bribe.beckon`). One line teaches it, said once, the first time the stone is seen (`words.seen`).
// Only the Keeper takes a bribe now (`kinds`); the stone is laid from whatever keeper's ground it is given, so another keeper could take one later.
// It is the dive's only (a new guard and a new stone are made with each band entered): a new dive's Keeper must be paid or beaten again.
// Nothing in the world is moved by it: it reads where things stand and lays its own stone in a group of its own.
import * as THREE from 'three';
import { clamp, glowTexture } from './geo.js';
import { createBoard, discMesh, paint, dirty, DISCS } from './discs.js';
import { INTERACT, reachOf } from './interact.js';

export const BRIBE = {
  price: 40, // THE price, in discs (the hermit crabs' dearest shell is 40; a beaten Keeper pays out 24)
  kinds: ['keeper', 'mason'], // which keepers take one (guards.js KINDS, and the Mason, mason.js: built beside the Keeper, his stone laid with him by the Workbench). The other three are as they were
  // where the stone stands (the owner, 28 Nov: from the old place, 24.5 m out toward the start, what paying does could not be seen): on the rift's
  // bank, to one side of his ground, so that the seal over the rift opens beside the fish that pays. `along`: metres along the rift from its
  // middle, tried in turn, the side away from the mural first; `bank`: metres from the rift's line to the stone's rim (on level bank, never on the
  // lip, so nothing laid on it can roll in); `out`: the least it may stand from the middle of his ground (nothing of it nearer than out less its
  // radius: he takes up only with a body within his leash and 7 m of that middle, 20 m); `wide`: the least half-width of the rift beside it, so
  // there is a seal to see; `ends`: metres it keeps back from the rift's ends. If no place on either bank is clear (none in 200 worlds tried), it
  // stands where it stood before (stoneBefore: `before` metres toward the start, turned by the first of `turns` that is clear, and further out by
  // `more` if none is), and the plan says `inland`.
  out: 26, along: [23, 24.5, 26, 27.5, 29, 30.5, 32], bank: 2.4, wide: 5, ends: 7,
  before: 24.5, more: [0, 2.5, 5], turns: [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 0.95, -0.95, 1.2, -1.2],
  scale: 2, top: 1.15, foot: 0.5, tall: 0.5, post: 1.6, // in the model's size: the top's radius, the drum's radius, the drum's height, the four posts' height (drawn at `scale`)
  // the offer is the interact button (interact.js: the head within INTERACT.reach of the stone's edge, and the key pressed; it was a stop over it,
  // which George found rigid: he paid while only resting on it). refuse: seconds before a refused stone offers again
  refuse: 2.5,
  seen: 18, // metres from the stone at which the head first sees it (the teaching line)
  words: {
    seen: 'The Keeper’s stone. Each ring on it is a disc of his bribe. Bring a disc for every ring, press the key that shows over it, and he lets you by.',
    poor: 'Each empty ring on his stone is a disc you do not have yet. Find more in the ruins, or fight him.',
    paid: 'He takes the bribe and steps aside. The rift is open.',
    // the Mason's (mason.js): the same stone, the same price, his own name
    mason: { seen: 'The Mason’s stone. Each ring on it is a disc of his bribe. Bring a disc for every ring, press the key that shows over it, and he lets you by.', poor: 'Each empty ring on his stone is a disc you do not have yet. Find more in the ruins, or fight him.', paid: 'He takes the bribe and goes back into his den. The way is open.' },
  },
};

// Where the stone stands (pure: reads the world, changes nothing). Returns { x, z, yaw, W: the middle of the keeper's ground, u: metres along the
// rift (signed), side: +1 or -1 along it, bank: metres from the rift's line to its rim, from: metres from W } or null. yaw is the way the stone
// faces: toward the rift, so a fish comes to it from yaw + PI (inland) and has the rift, and its seal, straight ahead beyond it.
export function layStone(world) {
  const B = BRIBE, kg = world.keeperGround, rift = world.rift; if (!kg || !rift) return null;
  const W = { x: kg.x, z: kg.z }, sp = world.spawn, R = B.top * B.scale, wrap = world.wrap || ((d) => d);
  const far = (x, z, a, b, r) => Math.hypot(wrap(x - a), wrap(z - b)) >= r;
  const mural = world.react?.mural, frags = world.react?.fragments || [];
  const clear = (x, z, pad = 3) => rift.in(x, z) < -(R + pad) && world.solids.every((c) => c.off || far(x, z, c.x, c.z, c.r + R + 0.8)) && (world.sites || []).every(([sx, sz, r]) => far(x, z, sx, sz, r * 0.75 + R))
    && (!mural || far(x, z, mural.x, mural.z, R + 4)) && frags.every((f) => far(x, z, f.x, f.z, R + 2)) && (world.urns || []).every((u) => far(x, z, u.x, u.z, R + 0.8)) && far(x, z, sp.x, sp.z, 12);
  // on the bank: the side of the rift away from the mural first (so the two are seen apart), each `along` in turn
  const muralSide = mural ? Math.sign(wrap(mural.x - rift.x) * rift.tx + wrap(mural.z - rift.z) * rift.tz) || 1 : 1;
  for (const side of [-muralSide, muralSide]) for (const s of B.along) {
    const u = side * s; if (Math.abs(u) > rift.half - B.ends || rift.w(u) < B.wide) continue;
    const a = rift.mid(u) - rift.w(u) - R - B.bank, x = rift.x + rift.tx * u + rift.nx * a, z = rift.z + rift.tz * u + rift.nz * a;
    const from = Math.hypot(wrap(x - W.x), wrap(z - W.z)); if (from < B.out) continue;
    let rim = -Infinity; for (let i = 0; i < 12; i++) { const t = (i / 12) * Math.PI * 2; rim = Math.max(rim, rift.in(x + Math.sin(t) * R, z + Math.cos(t) * R)); } // the rift's line is ragged: measured round its rim
    if (rim > -B.bank * 0.5 || !clear(x, z, -1e9)) continue;
    return { x, z, yaw: Math.atan2(rift.nx, rift.nz), W, u, side, bank: +(-rim).toFixed(2), from }; }
  // nowhere on either bank: where it stood before, out toward the start
  return { ...stoneBefore(world), inland: true };
}
// Where the stone stood until 28 Nov (pure): `out` (24.5 m, BRIBE.before) from the middle of his ground toward the start, turned by the first of `turns` that is
// clear. layStone falls back on it; and the first band's young Tail-biters (foes.js layYoung) are still laid clear of it as well as of the stone, so that their
// homes, which are drawn one try after another, stand where they stood in every world (moving it freed ground in their way, and moved them in 135 worlds of 200).
export function stoneBefore(world) {
  const B = BRIBE, kg = world.keeperGround, rift = world.rift; if (!kg || !rift) return null;
  const W = { x: kg.x, z: kg.z }, sp = world.spawn, base = Math.atan2(sp.x - W.x, sp.z - W.z), R = B.top * B.scale, wrap = world.wrap || ((d) => d), out = B.before;
  const far = (x, z, a, b, r) => Math.hypot(wrap(x - a), wrap(z - b)) >= r;
  const mural = world.react?.mural, frags = world.react?.fragments || [];
  const clear = (x, z) => rift.in(x, z) < -(R + 3) && world.solids.every((c) => c.off || far(x, z, c.x, c.z, c.r + R + 0.8)) && (world.sites || []).every(([sx, sz, r]) => far(x, z, sx, sz, r * 0.75 + R))
    && (!mural || far(x, z, mural.x, mural.z, R + 4)) && frags.every((f) => far(x, z, f.x, f.z, R + 2)) && (world.urns || []).every((u) => far(x, z, u.x, u.z, R + 0.8)) && far(x, z, sp.x, sp.z, 12);
  for (const more of B.more) for (const turn of B.turns) { const a = base + turn, x = W.x + Math.sin(a) * (out + more), z = W.z + Math.cos(a) * (out + more);
    if (clear(x, z)) return { x, z, yaw: Math.atan2(W.x - x, W.z - z), W, turn, more, from: out + more }; }
  const x = W.x + Math.sin(base) * out, z = W.z + Math.cos(base) * out; return { x, z, yaw: Math.atan2(W.x - x, W.z - z), W, turn: 0, more: 0, crowded: true, from: out }; // nothing clear: where it was meant to be
}

// The stone in the dive. hooks, from main.js: rig; playing(); purse(); kinds(); pay(n, to(i)); discMat; say(id, text); tell(text, secs, o); moment(kind)
// opts.plan: where the stone stands ({ x, z, yaw }), for a keeper whose ground is not the band's keeper's (the Mason on the Workbench); left out, layStone's
export function createBribe(scene, world, guard, hooks, opts = {}) {
  const B = BRIBE, T = world.size, rig = hooks.rig, who = guard?.kind === 'mason' ? 'Mason' : 'Keeper', W = guard?.kind === 'mason' ? B.words.mason : B.words, id = guard?.kind || 'keeper';
  const plan = opts.plan || layStone(world); if (!plan || !guard || !B.kinds.includes(guard.kind)) return null;
  const root = new THREE.Group(); root.name = `${id}stone`; scene.add(root);
  const owned = [], own = (o) => { owned.push(o); return o; };
  const bed = Math.min(...[[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => world.drawn(plan.x + a * B.top * B.scale, plan.z + b * B.top * B.scale))); // the lowest of the bed under it: the drum goes into the bed, never hangs
  const stand = new THREE.Group(); stand.position.set(plan.x, bed, plan.z); stand.rotation.y = plan.yaw; stand.scale.setScalar(B.scale); root.add(stand);
  const flat = (geo, colour) => { const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose(); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(colour); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
  const stoneMat = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const paleMat = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#fff4dc', emissiveIntensity: 0.3 })); // its rim a little light of its own, as the octopus's head stone, so it reads pale from every side
  const capMat = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#fff1cf', emissiveIntensity: 0.8 }));
  const solid = (geo, colour, y, mat = stoneMat, x = 0, z = 0, ry = 0) => { const m = new THREE.Mesh(own(flat(geo, colour)), mat); m.position.set(x, y, z); m.rotation.y = ry; m.castShadow = true; m.receiveShadow = true; stand.add(m); return m; };
  const topY = B.tall + 0.14; // the top of the slate, in the model's size
  solid(new THREE.CylinderGeometry(B.foot, B.foot * 1.25, B.tall + 0.2, 8), '#9c9282', (B.tall + 0.2) / 2 - 0.2); // the drum, sunk a little into the bed
  solid(new THREE.CylinderGeometry(B.top + 0.12, B.top + 0.06, 0.12, 12), '#ece3cc', B.tall + 0.04, paleMat); // the pale rim
  solid(new THREE.CylinderGeometry(B.top, B.top, 0.04, 12), '#5f5a53', topY - 0.02); // the dark slate top, for the rings and the discs to show on
  for (let i = 0; i < 4; i++) { const a = Math.PI / 4 + i * Math.PI / 2, r = B.top + 0.5; // four pale posts round it, each with a lit cap: what is seen of it from afar, over the grass and between the columns
    solid(new THREE.CylinderGeometry(0.08, 0.13, B.post, 5), '#e6dcc4', B.post / 2 - 0.1, paleMat, Math.sin(a) * r, Math.cos(a) * r, a);
    solid(new THREE.DodecahedronGeometry(0.13, 0), '#fbf6ea', B.post - 0.08, capMat, Math.sin(a) * r, Math.cos(a) * r, a); }
  const board = createBoard(stand, { x: 0, y: topY, z: 0 }, B.top * 0.95, hooks.discMat);
  // the discs taken up: from the stone to his mouth, one after another, while he takes them (his `take`)
  const flyers = discMesh(B.price, hooks.discMat); flyers.frustumCulled = false; scene.add(flyers); own({ dispose: () => { scene.remove(flyers); flyers.geometry.dispose(); } });
  const glowMap = own(glowTexture()), holdGlow = new THREE.Sprite(own(new THREE.SpriteMaterial({ map: glowMap, color: '#f3c24c', transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }))); holdGlow.scale.setScalar(1.4); scene.add(holdGlow); own({ dispose: () => scene.remove(holdGlow) });
  guard.offer?.({ x: plan.x, z: plan.z }); // he knows where his stone is (guards.js: he comes to the edge of his ground toward it while a fish is by it)
  const state = { t: 0, seen: false, offer: null, wait: 0, refused: 0, paid: 0, at: -1, kinds: [], taken: false, log: [] };
  const note = (kind, v = {}) => { state.log.push({ kind, t: +state.t.toFixed(2), ...v }); if (state.log.length > 40) state.log.shift(); };
  const off = { x: 0, z: 0 }, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), MOUTH = new THREE.Vector3();
  const slot = (i, out = new THREE.Vector3()) => { const s = board.slotAt(i); stand.updateMatrixWorld(true); return stand.localToWorld(out.set(s[0], topY + 0.01, s[1])); }; // where the i-th ring lies, in the world (this copy)
  const R = B.top * B.scale;
  function update(dt) {
    state.t += dt;
    const fx = rig.pos.x, fz = rig.pos.z; off.x = T * Math.round((fx - plan.x) / T); off.z = T * Math.round((fz - plan.z) / T); root.position.set(off.x, 0, off.z); // the copy of the band the fish is in
    const cx = plan.x + off.x, cz = plan.z + off.z, J = rig.joints, head = J[0], dHead = Math.hypot(head.x - cx, head.z - cz), price = B.price;
    const G = guard.state, beaten = guard.state.done, bribed = !!G.bribed, playing = hooks.playing();
    if (!state.seen && playing && !beaten && !bribed && dHead < B.seen) { state.seen = true; hooks.say(`${id}-stone`, W.seen); note('seen', { d: +dHead.toFixed(1) }); }
    // the price on the stone: before it is paid, a ring a disc, filled for each the fish carries; paid, the discs as they land; taken, nothing
    if (beaten || (bribed && state.taken)) board.show(false);
    else if (!bribed) { board.show(true); const have = Math.min(hooks.purse(), price); if (board.state.price !== price || board.state.have !== have) board.set(price, have, hooks.kinds()); }
    else { const P = DISCS.pay2, since = state.t - state.at; let landed = 0; for (let i = 0; i < price; i++) if (since >= (i / Math.max(1, price - 1)) * P.spread + P.time) landed++;
      const left = G.state === 'take' ? Math.round(landed * (1 - clamp(1 - G.t / Math.max(1e-3, G.T), 0, 1) / 0.8)) : landed; // he takes them up one after another over his `take`
      const shown = Math.max(0, Math.min(landed, left)); board.show(true); if (board.state.have !== shown || board.state.price !== price) board.set(price, shown, state.kinds); }
    board.update(dt, state.t);
    // the discs on their way from the stone to his mouth
    let nf = 0;
    if (bribed && G.state === 'take' && !state.taken) { const k = clamp(1 - G.t / Math.max(1e-3, G.T), 0, 1), yaw = guard.yaw; if (guard.mouth) guard.mouth(MOUTH); else MOUTH.set(guard.pos.x + Math.sin(yaw) * 2.4, guard.pos.y + 0.2, guard.pos.z + Math.cos(yaw) * 2.4); // (the Mason's mouth is under his web: mason.js)
      for (let i = 0; i < price; i++) { const go = (i / price) * 0.8, e = clamp((k - go) / 0.2, 0, 1); if (e <= 0 || e >= 1) continue; slot(price - 1 - i, V); const s = e * e * (3 - 2 * e);
        V.lerp(MOUTH, s); V.y += Math.sin(Math.PI * s) * 1.4; Q.setFromEuler(E.set(s * 6, i + s * 9, 0)); flyers.setMatrixAt(nf, M4.compose(V, Q, S3.setScalar(0.15 * (1 - 0.6 * s)))); paint(flyers, nf, state.kinds[(price - 1 - i) % Math.max(1, state.kinds.length)] || 'copper', i * 0.13, i * 0.37, 0); nf++; } }
    if (bribed && !state.taken && (G.state === 'aside' || G.state === 'settled')) { state.taken = true; note('taken'); }
    flyers.count = nf; flyers.instanceMatrix.needsUpdate = true; if (nf) dirty(flyers);
    // the offer (the interact button, interact.js): the head within reach of the stone and the key pressed. Nothing is paid by resting on it
    if (state.wait > 0) state.wait -= dt;
    const open = playing && !beaten && !bribed && state.wait <= 0, top = bed + topY * B.scale, sn = rig.snout || head;
    const d = open ? reachOf(sn.x, sn.y, sn.z, cx, top, cz, R) : Infinity;
    state.offer = d < INTERACT.reach ? { kind: id, verb: `bribe the ${who}`, word: 'Bribe', x: cx, y: top + 0.9, z: cz, d, act: pay } : null;
    if (state.offer) holdGlow.position.set(cx, top + 0.35, cz);
    holdGlow.material.opacity += ((state.offer ? INTERACT.glow : 0) - holdGlow.material.opacity) * Math.min(1, 8 * dt);
  }
  function pay() { // the key pressed at the stone
    if (!state.offer) return false; state.offer = null; const price = B.price, purse = hooks.purse();
    if (purse < price) { state.wait = B.refuse; state.refused++; board.refuse(); hooks.moment('burst'); hooks.say(`${id}-poor`, W.poor); note('refused', { price, purse }); return true; }
    const kinds = hooks.kinds(); state.kinds = kinds.slice(kinds.length - price).reverse(); // (the coat pays its last discs first: `take`)
    const ok = hooks.pay(price, (i) => slot(i)); // the discs fly off the body onto the stone
    if (ok && guard.bribe({ x: plan.x, z: plan.z })) { state.paid += price; state.at = state.t; board.set(price, 0, state.kinds); hooks.moment('shed'); hooks.say(`${id}-paid`, W.paid); note('paid', { price, purse }); }
    else note('failed', { price, purse });
    return true;
  }
  function dispose() { board.dispose(); for (const o of owned) o.dispose?.(); scene.remove(root); }
  const debug = { board, plan, flyers, get R() { return R; }, top: () => bed + topY * B.scale, at: () => ({ x: plan.x + off.x, z: plan.z + off.z }) };
  return { update, dispose, state, plan, world, root, debug };
}
