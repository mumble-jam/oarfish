// The Keeper's bribe (the owner's design, 28 Nov: the first band's Keeper stays a crazy-hard boss that a player normally pays, and can beat if tough).
// At the edge of the Keeper's ground, on the side the fish comes from, stands his stone: a round stone table, its top dark slate with the price laid on it
// as rings (createBoard, as the hermit crabs' table and the octopus's hoard show theirs), one ring a disc, each filled with a disc for each one the fish
// carries; all filled, they breathe. It stands out of his reach (`BRIBE.out` from the middle of his ground: he takes up with a body only within 18 m
// of him and within his leash and 7 m of the middle of his ground, so a fish can stop over it without the fight beginning, and one already fighting
// him can swim out to it).
//   stop over it (the market's gesture: the body over it while the player lets the fish be, `rig.asked` under `ease`, held `hold` seconds, the glide
//   allowed within `drift`), carrying `price` discs: the discs fly off the body onto the stone (`discs.take`), the rift's seal opens as it does when he
//   falls, and he comes over, takes them up into his mouth, walks off to one side and settles there, tucked, for the rest of this dive (guards.js,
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

export const BRIBE = {
  price: 40, // THE price, in discs (the hermit crabs' dearest shell is 40; a beaten Keeper pays out 24)
  kinds: ['keeper'], // which keepers take one (guards.js KINDS). The other three are as they were
  // where the stone stands: `out` metres from the middle of his ground, toward the start (the side a fish comes from), turned round from that by the first
  // of `turns` (radians) that is clear, and further out by `more` if none is; `scale`: the stone is modelled at half size and drawn twice that (so its rings read)
  out: 24.5, more: [0, 2.5, 5], turns: [0, 0.22, -0.22, 0.45, -0.45, 0.7, -0.7, 0.95, -0.95, 1.2, -1.2],
  scale: 2, top: 1.15, foot: 0.5, tall: 0.5, post: 1.6, // in the model's size: the top's radius, the drum's radius, the drum's height, the four posts' height (drawn at `scale`)
  // the gesture (the hermit market's numbers): reach past the top's edge a part of the body may be; ease: what the player asks for under which counts as
  // letting it be (m/s); hold: seconds let be; drift: metres the glide may carry the part past the reach; refuse: seconds before a refused stone reads again
  reach: 0.45, ease: 1.4, hold: 1.2, drift: 4, refuse: 2.5,
  seen: 18, // metres from the stone at which the head first sees it (the teaching line)
  words: {
    seen: 'The Keeper’s stone. Each ring on it is a disc of his price. Stop swimming over it with a disc for every ring, and he lets you by.',
    poor: 'Each empty ring on his stone is a disc you do not have yet. Find more in the ruins, or fight him.',
    paid: 'He takes his price and steps aside. The rift is open.',
  },
};

// Where the stone stands (pure: reads the world, changes nothing). Returns { x, z, yaw, W: the middle of the keeper's ground } or null.
export function layStone(world) {
  const B = BRIBE, kg = world.keeperGround, rift = world.rift; if (!kg || !rift) return null;
  const W = { x: kg.x, z: kg.z }, sp = world.spawn, base = Math.atan2(sp.x - W.x, sp.z - W.z), R = B.top * B.scale, wrap = world.wrap || ((d) => d);
  const far = (x, z, a, b, r) => Math.hypot(wrap(x - a), wrap(z - b)) >= r;
  const mural = world.react?.mural, frags = world.react?.fragments || [];
  const clear = (x, z) => rift.in(x, z) < -(R + 3) && world.solids.every((c) => c.off || far(x, z, c.x, c.z, c.r + R + 0.8)) && (world.sites || []).every(([sx, sz, r]) => far(x, z, sx, sz, r * 0.75 + R))
    && (!mural || far(x, z, mural.x, mural.z, R + 4)) && frags.every((f) => far(x, z, f.x, f.z, R + 2)) && (world.urns || []).every((u) => far(x, z, u.x, u.z, R + 0.8)) && far(x, z, sp.x, sp.z, 12);
  for (const more of B.more) for (const turn of B.turns) { const a = base + turn, x = W.x + Math.sin(a) * (B.out + more), z = W.z + Math.cos(a) * (B.out + more);
    if (clear(x, z)) return { x, z, yaw: Math.atan2(W.x - x, W.z - z), W, turn, more }; }
  const x = W.x + Math.sin(base) * B.out, z = W.z + Math.cos(base) * B.out; return { x, z, yaw: Math.atan2(W.x - x, W.z - z), W, turn: 0, more: 0, crowded: true }; // nothing clear: where it was meant to be
}

// The stone in the dive. hooks, from main.js: rig; playing(); purse(); kinds(); pay(n, to(i)); discMat; say(id, text); tell(text, secs, o); moment(kind)
export function createBribe(scene, world, guard, hooks) {
  const B = BRIBE, T = world.size, rig = hooks.rig;
  const plan = layStone(world); if (!plan || !guard || !B.kinds.includes(guard.kind)) return null;
  const root = new THREE.Group(); root.name = 'keeperstone'; scene.add(root);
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
  const state = { t: 0, seen: false, hold: 0, lying: null, wait: 0, refused: 0, paid: 0, at: -1, kinds: [], taken: false, log: [] };
  const note = (kind, v = {}) => { state.log.push({ kind, t: +state.t.toFixed(2), ...v }); if (state.log.length > 40) state.log.shift(); };
  const off = { x: 0, z: 0 }, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S3 = new THREE.Vector3(), MOUTH = new THREE.Vector3();
  const slot = (i, out = new THREE.Vector3()) => { const s = board.slotAt(i); stand.updateMatrixWorld(true); return stand.localToWorld(out.set(s[0], topY + 0.01, s[1])); }; // where the i-th ring lies, in the world (this copy)
  const R = B.top * B.scale;
  function update(dt) {
    state.t += dt;
    const fx = rig.pos.x, fz = rig.pos.z; off.x = T * Math.round((fx - plan.x) / T); off.z = T * Math.round((fz - plan.z) / T); root.position.set(off.x, 0, off.z); // the copy of the band the fish is in
    const cx = plan.x + off.x, cz = plan.z + off.z, J = rig.joints, head = J[0], dHead = Math.hypot(head.x - cx, head.z - cz), price = B.price;
    const G = guard.state, beaten = guard.state.done, bribed = !!G.bribed, playing = hooks.playing();
    if (!state.seen && playing && !beaten && !bribed && dHead < B.seen) { state.seen = true; hooks.say('keeper-stone', B.words.seen); note('seen', { d: +dHead.toFixed(1) }); }
    // the price on the stone: before it is paid, a ring a disc, filled for each the fish carries; paid, the discs as they land; taken, nothing
    if (beaten || (bribed && state.taken)) board.show(false);
    else if (!bribed) { board.show(true); const have = Math.min(hooks.purse(), price); if (board.state.price !== price || board.state.have !== have) board.set(price, have, hooks.kinds()); }
    else { const P = DISCS.pay2, since = state.t - state.at; let landed = 0; for (let i = 0; i < price; i++) if (since >= (i / Math.max(1, price - 1)) * P.spread + P.time) landed++;
      const left = G.state === 'take' ? Math.round(landed * (1 - clamp(1 - G.t / Math.max(1e-3, G.T), 0, 1) / 0.8)) : landed; // he takes them up one after another over his `take`
      const shown = Math.max(0, Math.min(landed, left)); board.show(true); if (board.state.have !== shown || board.state.price !== price) board.set(price, shown, state.kinds); }
    board.update(dt, state.t);
    // the discs on their way from the stone to his mouth
    let nf = 0;
    if (bribed && G.state === 'take' && !state.taken) { const k = clamp(1 - G.t / Math.max(1e-3, G.T), 0, 1), yaw = guard.yaw; MOUTH.set(guard.pos.x + Math.sin(yaw) * 2.4, guard.pos.y + 0.2, guard.pos.z + Math.cos(yaw) * 2.4);
      for (let i = 0; i < price; i++) { const go = (i / price) * 0.8, e = clamp((k - go) / 0.2, 0, 1); if (e <= 0 || e >= 1) continue; slot(price - 1 - i, V); const s = e * e * (3 - 2 * e);
        V.lerp(MOUTH, s); V.y += Math.sin(Math.PI * s) * 1.4; Q.setFromEuler(E.set(s * 6, i + s * 9, 0)); flyers.setMatrixAt(nf, M4.compose(V, Q, S3.setScalar(0.15 * (1 - 0.6 * s)))); paint(flyers, nf, state.kinds[(price - 1 - i) % Math.max(1, state.kinds.length)] || 'copper', i * 0.13, i * 0.37, 0); nf++; } }
    if (bribed && !state.taken && (G.state === 'aside' || G.state === 'settled')) { state.taken = true; note('taken'); }
    flyers.count = nf; flyers.instanceMatrix.needsUpdate = true; if (nf) dirty(flyers);
    // the gesture: the body over the stone while the player lets the fish be (the hermit market's)
    if (state.wait > 0) state.wait -= dt;
    const open = playing && !beaten && !bribed && state.wait <= 0, loose = (rig.asked ?? rig.speed) < B.ease && !(rig.dashT > 0);
    let best = null; if (open) for (let k = 0; k < J.length; k++) { const d = Math.hypot(J[k].x - cx, J[k].z - cz); if (d < R + B.reach && (!best || d < best.d)) best = { k, j: J[k], d }; }
    if (state.lying != null) { const j = J[Math.min(state.lying, J.length - 1)]; if (!open || !loose || !j || Math.hypot(j.x - cx, j.z - cz) > R + B.reach + B.drift) state.lying = null; }
    if (best && loose) state.lying = best.k;
    const lie = state.lying != null && J[Math.min(state.lying, J.length - 1)];
    if (lie) { state.hold += dt; holdGlow.position.set(lie.x, lie.y + 0.25, lie.z); } else { state.hold = Math.max(0, state.hold - dt * 2); if (best) holdGlow.position.set(best.j.x, best.j.y + 0.25, best.j.z); }
    holdGlow.material.opacity = lie || best ? 0.25 + 0.6 * clamp(state.hold / B.hold, 0, 1) : 0;
    if (lie && state.hold >= B.hold) { state.hold = 0; state.lying = null; const purse = hooks.purse();
      if (purse < price) { state.wait = B.refuse; state.refused++; board.refuse(); hooks.moment('burst'); hooks.say('keeper-poor', B.words.poor); note('refused', { price, purse }); }
      else { const kinds = hooks.kinds(); state.kinds = kinds.slice(kinds.length - price).reverse(); // (the coat pays its last discs first: `take`)
        const ok = hooks.pay(price, (i) => slot(i)); // the discs fly off the body onto the stone
        if (ok && guard.bribe({ x: plan.x, z: plan.z })) { state.paid += price; state.at = state.t; board.set(price, 0, state.kinds); hooks.moment('shed'); hooks.say('keeper-paid', B.words.paid); note('paid', { price, purse }); }
        else note('failed', { price, purse }); } }
  }
  function dispose() { board.dispose(); for (const o of owned) o.dispose?.(); scene.remove(root); }
  const debug = { board, plan, flyers, get R() { return R; }, top: () => bed + topY * B.scale, at: () => ({ x: plan.x + off.x, z: plan.z + off.z }) };
  return { update, dispose, state, plan, world, root, debug };
}
