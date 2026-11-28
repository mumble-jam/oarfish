// The octopus's garden (George, 27 Nov: 'not a boss, not a threat, but a craftsman'; brief /home/claude/brief/octopus-shell-sorter.md).
// A small octopus, the neighbour of OCTO.forms (octopus.js), keeps a den in the first band, and round it the one tidy spot in the ruins: a neat ring of
// pale stones and shells, a ring of the discs he has collected catching the light, his hoard on a flat stone, and a ring of dishes round his den. Real
// octopuses keep gardens: shells and stones round the den, a midden at its door (The Cephalopod Page; Octopus cyanea's midden: Wikipedia, as in
// octopus.js). He is a craftsman, not a threat: he does not attack and cannot be hurt.
//
// WHAT HE DOES FOR THE FISH. He moves the shells on its body, for a small steady fee in discs (`OCTOGARDEN.fee`). No menu: the head brought to one
// of his things and the interact key pressed (interact.js; the key and what it would do show over the thing). Until 28 Nov it was a stop over it.
//   at his den: "ask him to lay out your shells"  he comes out, and the shells fly down off the body into his dishes, one dish for each place a shell can ride
//                                         (every third segment), the first by a tall pale stone (the head), each smaller than the last as the body tapers;
//                                         dishes past the body's end are dull. Too few discs for his fee: the rings on his hoard stone blink, nothing moves
//   at a dish with a shell: "pick this shell"    he goes and takes it up (it is lit at once); the same dish again, "put it back": he leaves it
//   at another dish: "place it here"       he carries it there, and if a shell lay there, takes that one back to where the first one was (a swap)
//   at his den: "take your shells back"   done: he puts them back on the body in the new order and takes his fee (the discs fly to his hoard); if
//                                         nothing was moved, he puts them back for nothing
//   swim out of his garden                at any time: he puts them back as they were, for nothing
//   at his hoard: "restyle my coat"         he restyles the coat of discs, free, because he loves touching money (`OCTOGARDEN.coat`, discs.restyle)
// The fish keeps its shells all the while (their effects are kept); only where they are drawn changes until the den is touched. Nothing is handed back
// that was lost, nothing slides after a bite: the dishes are the places on the body as it is now.
//
// WHERE (`layGarden`, pure, so a tool can count it in Node): after the world is built, from a run of numbers of its own (seed * 977 + OCTOGARDEN.seed),
// reading only what the world hands out, and changing nothing in it: so the world's fingerprint is the same as before it, in every band. In the outer
// ring of the band (outside the home water, where the swarms, hunters and hooks are), off the Keeper's ground, away from the rift, the nursery's way,
// the start, the three quiet places and their ground, the bloom water, the swarms, the disc spots and the shells; on the clearest of the ground that
// is free (the fewest scattered pieces under it). How many a band has is `OCTOGARDEN.per(difficulty)` (rarer the harder the band); only the first band is
// built (`OCTOGARDEN.live`).
import * as THREE from 'three';
import { rng, clamp, lerp, damp, glowTexture } from './geo.js';
import { SHELLS } from './shells.js';
import { createBoard, discMesh, paint, dirty } from './discs.js';
import { INTERACT, reachOf } from './interact.js';

export const OCTOGARDEN = {
  seed: 81919, // the run of numbers the garden is laid from: seed * 977 + this. Nothing else draws from it
  // ---- how many a band has: about one an area at difficulty 1, one every few areas at 5, barely any at 10 (George's rule). difficulty: each band's
  // (1 to 10, bands count from 0). per(d): the chance an area of that difficulty has one. live: the bands that have one built now (only the first: the
  // brief keeps octopuses in other bands for later)
  difficulty: [1, 3, 5, 7, 9],
  per: (d) => Math.exp(-(clamp(d, 1, 10) - 1) / 3.3),
  live: [0],
  // ---- where: rel, radians round from the way to the rift, in three sectors that leave out the way to the rift and the nursery's way (NURSE_TURN,
  // 1.6, in world.js); dist, metres from the start; R, the ground it claims (radius); room: how far clear of everything else beyond R
  rel: [[0.45, 1.1], [2.1, 3.14], [-3.14, -0.45]], dist: [72, 100], R: 5.4, room: 2,
  // ---- what is in it (metres from its middle; a bearing 0 is toward the start, the side the fish arrives from)
  ring: { r: 4.55, n: 22, stone: [0.2, 0.3], tall: [0.16, 0.3], every: 4, high: [0.9, 1.25] }, // the outer ring: pale stones and shells by turns, one place left open (he moves them); every `every`-th stone stands `high` m (seen from further off)
  discs: { r: 3.05, n: 46 }, // the ring of collected discs, laid flat
  dishes: { r: 1.95, n: 8, size: [0.36, 0.24], first: 0.42 }, // one dish for each place a shell can ride; `first`: the bearing of the first (the head's)
  head: { r: 2.75, tall: 2.4 }, // the tall pale stone by the first dish (the tallest thing in it: what is seen of it from afar)
  hoard: { at: Math.PI, r: 3.05, size: 0.85, pile: 26 }, // his hoard stone, behind the den: the fee as rings, and his pile of discs
  den: { size: 0.85 }, // the den: a low kerb of pale stones round the back of his spot, this far out
  // ---- the service. fee: discs, each time something was moved (a small steady fee, the same every time). What is asked of him is asked with the
  // interact key (interact.js: the nearest of his den, his hoard and his dishes within INTERACT.reach of the head; it was a stop over it, the market's
  // gesture, until 28 Nov). leave: the head this far past R and the shells go back as they were. fly: seconds a shell takes to fly between the body
  // and a dish; gap: between two; refuse: seconds after a refusal before he is asked again
  fee: 5, leave: 4, fly: 0.85, gap: 0.22, refuse: 2.5,
  // ---- how he moves (metres a second; seconds): walk, carrying and working; idle, when tidying alone; reach, the time to take a thing up; down, to set it down
  walk: 0.62, idle: 0.32, reachT: 1.25, downT: 0.55, watch: 14, fast: 3.2,
  // ---- the coat of discs (discs.js STYLES), in the order he cycles through them; how long between two restyles
  coat: { styles: ['stripes', 'collar', 'sorted', 'rows', 'scattered'], every: 2.2 },
  // ---- the shells' size in the dishes and in his arms (as kit.mesh's scale)
  shell: 0.44,
};

const TAU = Math.PI * 2;

// Where the band's garden is, or null. `w`: the band's world (createWorld). `shells`: [[x, z]] where the band's shells lie (shells.js shellSpots).
// Returns { x, z, R, facing, dishes: [{ x, z, r, i }], head, hoard, den, ring: [{ x, z, kind, i }], discs: [{ x, z, yaw }], clutter }
export function layGarden(w, seed, band, shells = []) {
  if (!OCTOGARDEN.live.includes(band) || !w.rift || w.hall) return null;
  const G = OCTOGARDEN, r = rng(((seed | 0) * 977 + G.seed) >>> 0), rr = (a, b) => a + (b - a) * r(), wrap = w.wrap, s0 = w.spawn, size = w.size;
  const goalAngle = Math.atan2(w.goal.x - s0.x, w.goal.z - s0.z), R = G.R, need = R + G.room;
  const far = (x, z, cx, cz, d) => Math.hypot(wrap(x - cx), wrap(z - cz)) > d;
  const home = (size >= 180 ? 144 : size) / 2; // the home water: a square round the start (world.js `home`)
  const kg = w.keeperGround, bloom = w.bloom, quiet = w.quiet;
  const free = (x, z) => x - need > 1 && z - need > 1 && x + need < size - 1 && z + need < size - 1
    && Math.max(Math.abs(x - s0.x), Math.abs(z - s0.z)) > home + R // the outer ring
    && w.rift.in(x, z) < -(need + 10) && (!kg || far(x, z, kg.x, kg.z, 13 + 6.6 + need + 6))
    && (!bloom || far(x, z, bloom.x, bloom.z, bloom.R + need + 6))
    && (w.sites || []).every((s) => far(x, z, s[0], s[1], s[2] + need))
    && (w.solids || []).every((c) => far(x, z, c.x, c.z, c.r + need))
    && (!quiet || ((quiet.claimed || []).every(([cx, cz, cr]) => far(x, z, cx, cz, cr + need + 3)) && quiet.places.every((p) => far(x, z, p.x, p.z, p.R + need + 3))))
    && (w.schools || []).every((sc) => far(x, z, sc.hx, sc.hz, (sc.ball || 1) * 2.6 + 2 + need))
    && (w.discSpots || []).every((d) => far(x, z, d.x, d.z, (d.r || 1) + need))
    && shells.every(([sx, sz]) => far(x, z, sx, sz, need + 2));
  const pieces = w.pieces ? w.pieces() : [];
  const clutter = (x, z) => pieces.reduce((n, p) => n + (Math.hypot(wrap(p.x - x), wrap(p.z - z)) < R ? 1 : 0), 0);
  // look over both sectors in a fixed order and then by chance; of the first `pick` spots that are free, the one with the least under it
  const found = [];
  for (let t = 0; t < 900 && found.length < 8; t++) {
    const sec = G.rel[t % G.rel.length], rel = rr(sec[0], sec[1]), d = rr(G.dist[0], G.dist[1]), x = s0.x + Math.sin(goalAngle + rel) * d, z = s0.z + Math.cos(goalAngle + rel) * d;
    if (free(x, z)) found.push({ x, z, c: clutter(x, z) });
  }
  if (!found.length) return null;
  found.sort((a, b) => a.c - b.c);
  const { x, z, c } = found[0], facing = Math.atan2(s0.x - x, s0.z - z);
  const at = (bearing, d) => ({ x: x + Math.sin(facing + bearing) * d, z: z + Math.cos(facing + bearing) * d });
  const D = G.dishes, dishes = Array.from({ length: D.n }, (_, i) => ({ ...at(D.first + (i / D.n) * TAU, D.r), r: D.size[0] + (D.size[1] - D.size[0]) * (i / (D.n - 1)), i, bearing: facing + D.first + (i / D.n) * TAU }));
  const head = { ...at(D.first - 0.32, G.head.r), tall: G.head.tall };
  const hoard = { ...at(G.hoard.at, G.hoard.r), r: G.hoard.size };
  const ring = Array.from({ length: G.ring.n }, (_, i) => { const p = at((i / G.ring.n) * TAU + 0.07, G.ring.r), high = i % 2 === 0 && (i / 2) % G.ring.every === 0; return { ...p, i, kind: i % 2 ? 'shell' : 'stone', size: rr(G.ring.stone[0], G.ring.stone[1]), tall: high ? rr(G.ring.high[0], G.ring.high[1]) : rr(G.ring.tall[0], G.ring.tall[1]), yaw: rr(0, TAU), tone: r(), high }; });
  let open = Math.floor(r() * G.ring.n); if (ring[open].high) open = (open + 1) % G.ring.n; // the one place in the ring left open: he moves the others round it (never a standing stone)
  const discs = []; for (let i = 0; i < G.discs.n; i++) { const b = (i / G.discs.n) * TAU, p = at(b, G.discs.r); if (Math.hypot(p.x - hoard.x, p.z - hoard.z) < hoard.r + 0.35) continue; discs.push({ ...p, yaw: rr(0, TAU), kind: r() }); }
  return { x, z, R, facing, dishes, head, hoard, den: { x, z, yaw: facing }, ring, open, discs, clutter: c, band };
}

// ================================================================ the garden in the dive
// world: the band's world; plan: layGarden's. hooks, from main.js:
//   rig (the fish's); playing(); shells() ([{ type, seg }]); segs(); slotEvery; arrange(list): the shells put on the body as `list` ([{ type, seg }]);
//   hide(segs): the body's own shells on these segments not drawn (a Set; empty to show them all); shellAt(seg, out): where a shell rides, in the world;
//   kit (the shells' meshes); purse() (discs carried); kinds() (their kinds); pay(n, to(i)): discs off the body to the world point to(i), false if too few;
//   discMat; restyle(name); style(); say(id, text); tell(text, secs, o); moment(kind); gulp(i, n, v); make(id)
export function createGarden(scene, world, plan, hooks) {
  const G = OCTOGARDEN, P = plan, T = world.size, rig = hooks.rig, TAUf = Math.PI * 2;
  const root = new THREE.Group(); root.name = 'octogarden'; scene.add(root);
  const owned = [], own = (o) => { owned.push(o); return o; };
  const bed = (x, z) => world.drawn(x, z);
  const off = { x: 0, z: 0 }, head = new THREE.Vector3(), V = new THREE.Vector3(), V2 = new THREE.Vector3();
  const state = { t: 0, near: false, seen: false, mode: 'idle', offer: null, sel: null, jobs: [], log: [], refused: 0, paid: 0, visits: 0, restyles: 0, wait: 0, styleI: -1, hoard: 0, hidden: new Set() };
  const note = (kind, v = {}) => { state.log.push({ kind, t: +state.t.toFixed(2), ...v }); if (state.log.length > 60) state.log.shift(); };
  const flat = (geo, colour) => { const g = geo.index ? geo.toNonIndexed() : geo; if (g !== geo) geo.dispose(); const n = g.attributes.position.count, a = new Float32Array(n * 3), c = new THREE.Color(colour); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.computeVertexNormals(); return g; };
  const stoneMat = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  const glowMat = (c) => own(new THREE.SpriteMaterial({ map: glow, color: c, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  const glow = own(glowTexture());
  const solid = (geo, colour, x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => { const m = new THREE.Mesh(own(flat(geo, colour)), stoneMat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.set(sx, sy, sz); m.castShadow = true; m.receiveShadow = true; root.add(m); return m; };
  const hsh = (i, k = 0) => { const v = Math.sin(i * 127.1 + k * 311.7 + 0.5) * 43758.5453; return v - Math.floor(v); };

  // ---------------------------------------------------------------- what is built (nothing in the world moves: all of it is the garden's own)
  // the den: his own low wall of stones round the back of his spot (octopus.js `den`, laid with him below), and a low pale kerb round it, so it is
  // seen; nothing tall in the middle, for his ways out to the dishes go across it
  { const n = 14, r0 = G.den.size; for (let i = 0; i < n; i++) { const b = P.facing + Math.PI * 0.35 + (i / n) * Math.PI * 1.3, px = P.x + Math.sin(b) * r0, pz = P.z + Math.cos(b) * r0;
      solid(new THREE.DodecahedronGeometry(0.14 + 0.04 * hsh(i, 7), 0), '#e9e1cb', px, bed(px, pz) + 0.06, pz, hsh(i, 8) * 6, 1, 0.6, 1); } }
  // the head stone: tall and pale, by the first dish
  { const h = P.head, lit = own(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, emissive: '#fff4dc', emissiveIntensity: 0.32 })); // a little light of its own, so it reads pale from every side
    const s1 = solid(new THREE.CylinderGeometry(0.17, 0.27, h.tall, 6), '#f1ead6', h.x, bed(h.x, h.z) + h.tall / 2 - 0.05, h.z, 0.3); s1.rotation.z = 0.05; s1.material = lit;
    solid(new THREE.DodecahedronGeometry(0.2, 0), '#f6f1e4', h.x, bed(h.x, h.z) + h.tall - 0.02, h.z, 0.9, 1, 0.7, 1).material = lit; }
  // the dishes: a low pale rim and a darker hollow, smaller toward the tail; `lit` is how much each is lit (the body reaches it)
  const dishes = P.dishes.map((d) => { const y = bed(d.x, d.z), g = new THREE.Group(); g.position.set(d.x, y, d.z); root.add(g);
    const rimMat = own(new THREE.MeshLambertMaterial({ color: '#efe6cf', flatShading: true, emissive: '#fff2d6', emissiveIntensity: 0 })), hollow = own(new THREE.MeshLambertMaterial({ color: '#7d7467', flatShading: true }));
    const rim = new THREE.Mesh(own(new THREE.CylinderGeometry(d.r, d.r * 1.12, 0.12, 9)), rimMat); rim.position.y = 0.04; rim.receiveShadow = true; rim.castShadow = true; g.add(rim);
    const in_ = new THREE.Mesh(own(new THREE.CylinderGeometry(d.r * 0.74, d.r * 0.74, 0.02, 9)), hollow); in_.position.y = 0.1; g.add(in_);
    const hi = new THREE.Sprite(glowMat('#fff1c8')); hi.position.y = 0.35; hi.scale.setScalar(d.r * 3.2); g.add(hi);
    return { ...d, y, g, rimMat, hollow, hi, top: y + 0.11 }; });
  // the hoard stone: a flat round stone with his pile of discs, and the fee laid on it as rings (createBoard, as the crabs' price)
  const H = P.hoard, hoardY = bed(H.x, H.z);
  solid(new THREE.CylinderGeometry(H.r, H.r * 1.1, 0.22, 10), '#6f6a62', H.x, hoardY + 0.06, H.z, 0.2); // dark slate, so his discs and the rings of his fee show on it
  const hoardTop = hoardY + 0.17;
  const pile = discMesh(G.hoard.pile + 64, hooks.discMat); root.add(pile); own({ dispose: () => pile.geometry.dispose() });
  const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S3 = new THREE.Vector3();
  function drawPile() { const n = Math.min(pile.instanceMatrix.count, G.hoard.pile + state.hoard); // a low heap at the back of the stone, the newest on top
    for (let i = 0; i < n; i++) { const a = i * 2.39996, d = 0.06 * Math.sqrt(i % 24 + 0.5), layer = Math.floor(i / 24), b = P.facing + Math.PI;
      const x = H.x + Math.sin(b) * H.r * 0.42 + Math.sin(a) * d, z = H.z + Math.cos(b) * H.r * 0.42 + Math.cos(a) * d;
      Q.setFromEuler(E.set((hsh(i, 2) - 0.5) * 0.5, a, (hsh(i, 3) - 0.5) * 0.5)); pile.setMatrixAt(i, M4.compose(V.set(x, hoardTop + 0.012 + layer * 0.03 + hsh(i, 4) * 0.02, z), Q, S3.setScalar(0.07)));
      paint(pile, i, i < G.hoard.pile ? KINDS_PILE[Math.floor(hsh(i, 5) * KINDS_PILE.length)] : (state.paidKinds[i - G.hoard.pile] || 'copper'), i * 0.1, hsh(i, 6), 0.05); }
    pile.count = n; pile.instanceMatrix.needsUpdate = true; dirty(pile); }
  state.paidKinds = [];
  drawPile();
  const pileAt = { x: H.x + Math.sin(P.facing + Math.PI) * H.r * 0.42, z: H.z + Math.cos(P.facing + Math.PI) * H.r * 0.42, r: 0.36 };
  const board = createBoard(root, { x: H.x, y: hoardTop, z: H.z }, H.r * 0.95, hooks.discMat, pileAt); // the rings round his pile, clear of it
  // the ring of collected discs, laid flat round the dishes, catching the light
  { const n = P.discs.length, m = discMesh(n, hooks.discMat); root.add(m); own({ dispose: () => m.geometry.dispose() });
    P.discs.forEach((d, i) => { Q.setFromEuler(E.set(0.08 * Math.sin(i), d.yaw, 0.08 * Math.cos(i * 1.3))); m.setMatrixAt(i, M4.compose(V.set(d.x, bed(d.x, d.z) + 0.03, d.z), Q, S3.setScalar(0.11)));
      paint(m, i, d.kind < 0.08 ? 'gold' : d.kind < 0.3 ? 'pearl' : d.kind < 0.36 ? 'coral' : 'copper', i * 0.4, d.kind, 0.08); });
    m.count = n; m.instanceMatrix.needsUpdate = true; dirty(m); }
  // the outer ring: pale stones and shells by turns, each a thing he can lift; one place open
  const shellKinds = Object.keys(SHELLS);
  const ring = P.ring.map((q) => { let mesh;
    if (q.kind === 'stone') { mesh = new THREE.Mesh(own(flat(new THREE.DodecahedronGeometry(1, 0), q.tone < 0.5 ? '#ece3cc' : '#e0d6bc')), stoneMat); mesh.scale.set(q.size, q.tall, q.size * 0.85); }
    else { mesh = hooks.kit.mesh(shellKinds[q.i % shellKinds.length], 0.7); }
    mesh.castShadow = true; mesh.receiveShadow = true; mesh.rotation.y = q.yaw; root.add(mesh);
    const it = { ...q, mesh, home: { x: q.x, z: q.z }, at: { x: q.x, z: q.z } }; return it; });
  const ringOpen = { i: P.open, x: P.ring[P.open].x, z: P.ring[P.open].z }; ring[P.open].mesh.visible = false; ring[P.open].gone = true;
  const placeRing = (it) => { const y = bed(it.at.x, it.at.z); it.mesh.position.set(it.at.x, y + (it.kind === 'stone' ? it.tall * 0.55 : 0.12), it.at.z); };
  ring.forEach(placeRing);

  // ---------------------------------------------------------------- the octopus
  const a = hooks.make('octopus'), R = a.rig; root.add(a.object); R.ownProps = true;
  const sz = R.pose.size;
  const O = { x: P.x, z: P.z, yaw: P.facing, mood: 'den', k: 0, skin: '', job: null, tidy: null, blanch: 0, tidyWait: 6, carried: null };
  const watch = new THREE.Vector3();
  // the shells in his dishes and his arms: { type, mesh, dish (where it lies, or -1 held, -2 aside), x, z, y, fly }
  const items = [];
  const hi = new THREE.Sprite(glowMat('#fff1c8')); root.add(hi); // over the dish, the den or the hoard that is in reach (the one the key would act on)
  const selGlow = new THREE.Sprite(glowMat('#ffffff')); root.add(selGlow); // over the shell he has been asked to take up

  // ---------------------------------------------------------------- helpers
  const slots = () => Math.min(P.dishes.length, Math.floor(hooks.segs() / hooks.slotEvery)); // the dishes the body reaches
  const segOf = (i) => (i + 1) * hooks.slotEvery;
  const shellSize = G.shell;
  const turnTo = (a0, b, k) => a0 + clamp(Math.atan2(Math.sin(b - a0), Math.cos(b - a0)), -k, k);
  const sig = () => `${hooks.segs()}|${hooks.shells().map((s) => `${s.type}@${s.seg}`).sort().join(',')}`;
  const dishOf = (i) => dishes[i];
  const itemIn = (i) => items.find((it) => it.dish === i);
  // move toward (x, z), at `speed`, as `mood`; true when within `close`
  function walk(dt, x, z, speed, close = 0.06, mood = 'crawl') {
    const dx = x - O.x, dz = z - O.z, d = Math.hypot(dx, dz); if (d <= close) return true;
    O.yaw = turnTo(O.yaw, Math.atan2(dx, dz), 3.2 * dt); const facing = Math.cos(Math.atan2(dx, dz) - O.yaw), v = Math.min(d - close + 0.01, speed * dt * clamp(facing, 0.25, 1));
    O.x += (dx / d) * v; O.z += (dz / d) * v; O.mood = mood; return false;
  }
  // where to stand to set a thing down at (x, z): what he holds sits ahead of his crown (under the web), so a little short of it
  const AHEAD = () => (0.3 + (R.thing.r / sz) * 0.9) * sz;
  const DOWN = { x: 0, z: 0 };

  // ---------------------------------------------------------------- the service
  function startService() {
    const list = hooks.shells(); state.visits++;
    state.orig = list.map((s) => ({ ...s })); state.sig = sig(); state.cur = Array.from({ length: P.dishes.length }, () => null);
    for (const s of list) { const i = s.seg / hooks.slotEvery - 1; if (i >= 0 && i < P.dishes.length) state.cur[i] = s.type; }
    state.mode = 'laying'; state.sel = null; state.jobs = []; state.layT = 0; state.hidden = new Set();
    // the shells fly down off the body, from the head back, one after another, each to the dish of its place
    [...list].sort((p, q) => p.seg - q.seg).forEach((s, k) => { const i = s.seg / hooks.slotEvery - 1; if (i < 0 || i >= P.dishes.length) return;
      const mesh = hooks.kit.mesh(s.type, shellSize); mesh.castShadow = true; root.add(mesh); mesh.visible = false;
      items.push({ type: s.type, mesh, dish: i, x: dishes[i].x, z: dishes[i].z, y: dishes[i].top, fly: { from: null, seg: s.seg, t: -k * G.gap, dir: 'down' } }); });
    if (O.tidy) dropTidy();
    note('open', { shells: list.length }); hooks.moment('shed'); hooks.say('garden-work', WORDS.work);
  }
  // he puts them back: as they were (cancel) or in the new order (done; the fee taken first)
  function closeService(how) {
    const changed = how === 'done' && orderChanged();
    if (changed) {
      if (hooks.purse() < G.fee || !hooks.pay(G.fee, (i) => root.localToWorld(boardSpot(i)))) { refuse('done'); how = 'cancel'; }
      else { state.paid += G.fee; for (const k of (hooks.kinds() || []).slice(-G.fee)) state.paidKinds.push(k); state.feeT = 0.9; O.skin = 'clouds'; O.skinT = 2.2; note('paid', { fee: G.fee }); hooks.moment('cache'); }
    }
    const newList = how === 'done' ? state.cur.map((type, i) => (type ? { type, seg: segOf(i) } : null)).filter(Boolean) : state.orig;
    if (how === 'done' && changed) { hooks.arrange(newList); state.sig = sig(); }
    // every shell flies back up to the place it now has on the body; the body's own are hidden until each lands
    const segs = new Set(newList.map((s) => s.seg)); state.hidden = segs; hooks.hide(segs);
    const left = [...newList];
    for (const it of items) { const k = left.findIndex((s) => s.type === it.type); const s = k >= 0 ? left.splice(k, 1)[0] : null; it.fly = { seg: s ? s.seg : null, t: 0, dir: 'up', from: { x: it.mesh.position.x, y: it.mesh.position.y, z: it.mesh.position.z } }; }
    items.sort((p, q) => (p.fly.seg ?? 99) - (q.fly.seg ?? 99)).forEach((it, k) => { it.fly.t = -k * G.gap; });
    state.mode = 'closing'; state.sel = null; state.jobs = []; O.job = null; R.drop(); state.result = { how, changed }; note(how, { changed });
  }
  const orderChanged = () => { const was = Array.from({ length: P.dishes.length }, () => null); for (const s of state.orig) { const i = s.seg / hooks.slotEvery - 1; if (i >= 0 && i < was.length) was[i] = s.type; } return was.some((t, i) => t !== state.cur[i]); };
  function refuse(why) { board.refuse(); state.blinked = board.state.blink > 0; state.refused++; state.wait = G.refuse; O.skin = 'pale'; O.skinT = 1.6; O.turnAway = 1.6; hooks.moment('burst'); hooks.say('garden-poor', WORDS.poor); note('refused', { why, purse: hooks.purse() }); }
  const boardSpot = (i) => { const sl = board.slotAt(i); return new THREE.Vector3(sl[0], hoardTop + 0.02, sl[1]); };
  // a stop over a dish while his dishes hold the shells: take one up, or say where it goes
  function onDish(i) {
    if (i >= slots()) { note('beyond', { i }); return; } // past the body's end: nothing can go there
    if (state.sel === null) { if (!state.cur[i]) { note('empty', { i }); return; } state.sel = i; note('take', { i, type: state.cur[i] }); hooks.gulp(1, 4, 0.3); return; }
    const from = state.sel; state.sel = null;
    if (from === i) { note('leave', { i }); return; }
    const a0 = state.cur[from], b0 = state.cur[i]; state.cur[i] = a0; state.cur[from] = b0; // the plan changes at once; his arms catch up
    state.jobs.push({ from, to: i, swap: !!b0 }); note('move', { from, to: i, swap: !!b0 }); hooks.gulp(2, 4, 0.35);
  }

  // ---------------------------------------------------------------- the offer: the head within reach of one of his things, and the interact key
  // (interact.js; George could not place a shell by stopping over the dishes, 1.5 m apart). The nearest thing in reach is the one named; if it has
  // nothing to be done with it now (an empty dish with no shell picked, a dish past the body's end, his den while the shells are on their way), nothing
  // is offered, rather than the next thing along
  const things = () => { const out = [{ kind: 'den', x: P.x, z: P.z, r: G.den.size }, { kind: 'hoard', x: H.x, z: H.z, r: G.hoard.size }];
    if (state.mode === 'open' || state.mode === 'laying') for (const d of dishes) out.push({ kind: 'dish', i: d.i, x: d.x, z: d.z, r: d.r });
    return out; };
  function verbOf(q) {
    if (q.kind === 'den') return state.mode === 'idle' ? (hooks.shells().length ? ['ask him to lay out your shells', 'Ask'] : null) : state.mode === 'open' && !state.closing ? ['take your shells back', 'Take back'] : null;
    if (q.kind === 'hoard') return hooks.purse() > 0 ? ['restyle my coat', 'Restyle'] : null;
    if (state.mode !== 'open' || q.i >= slots()) return null; // past the body's end: nothing can go there
    if (state.sel === null) return state.cur[q.i] ? ['pick this shell', 'Pick'] : null;
    if (state.sel === q.i) return ['put it back', 'Put back'];
    return state.cur[q.i] ? ['swap them', 'Swap'] : ['place it here', 'Place'];
  }
  function offerStep(dt) {
    let best = null;
    if (hooks.playing() && state.wait <= 0) for (const q of things()) { const d = reachOf(head.x, head.y, head.z, q.x, bed(q.x, q.z), q.z, q.r); if (d < INTERACT.reach && (!best || d < best.d)) best = { ...q, d }; }
    const v = best && verbOf(best);
    state.offer = v ? { kind: best.kind === 'dish' ? 'dish' : best.kind, i: best.i, verb: v[0], word: v[1], x: best.x + off.x, y: bed(best.x, best.z) + 0.9, z: best.z + off.z, d: best.d, act: () => act(best) } : null;
    if (state.offer) { hi.position.set(best.x, bed(best.x, best.z) + 0.45, best.z); hi.scale.setScalar(best.kind === 'dish' ? 1.1 : 1.8); }
    hi.material.opacity = damp(hi.material.opacity, state.offer ? INTERACT.glow : 0, 8, dt);
  }
  function act(L) { // one press, one action
    if (!state.offer) return false; state.offer = null;
    if (L.kind === 'den') {
      if (state.mode === 'idle') { const n = hooks.shells().length; if (!n) { note('nothing'); O.lookT = 2; return true; } if (hooks.purse() < G.fee) { refuse('ask'); return true; } startService(); }
      else if (state.mode === 'open') { state.closing = true; note('asked-done'); } // done, once his arms have caught up
    } else if (L.kind === 'hoard') { restyle(); }
    else if (L.kind === 'dish' && state.mode === 'open') onDish(L.i);
    return true;
  }
  function restyle() {
    const S = G.coat.styles, cur = S.indexOf(hooks.style()); state.styleI = (cur + 1) % S.length;
    if (!hooks.purse()) { note('coat-none'); O.lookT = 1.5; return; }
    hooks.restyle(S[state.styleI]); state.restyles++; O.skin = 'clouds'; O.skinT = 1.8; hooks.gulp(3, 5, 0.4); hooks.say('garden-coat', WORDS.coat); note('coat', { style: S[state.styleI] });
  }

  // ---------------------------------------------------------------- his work: one job at a time, a move (and its swap)
  function workStep(dt) {
    if (!O.job && state.jobs.length) { const j = state.jobs.shift(); O.job = { ...j, phase: 'go', t: 0, item: itemIn(j.from) }; if (!O.job.item) O.job = null; }
    const J = O.job; if (!J) { // waiting: back by his den, facing the fish
      if (walk(dt, P.x, P.z, G.walk, 0.08)) { O.mood = 'den'; O.yaw = turnTo(O.yaw, Math.atan2(head.x - O.x, head.z - O.z), 1.5 * dt); }
      if (state.closing && state.mode === 'open') { state.closing = false; closeService('done'); }
      return; }
    J.t += dt; const it = J.item;
    if (J.phase === 'go') { const d = dishOf(J.at ?? J.from), tx = J.aside ? J.aside.x : d.x, tz = J.aside ? J.aside.z : d.z, b = Math.atan2(tx - O.x, tz - O.z), stand = 2.1 * sz;
      if (walk(dt, tx - Math.sin(b) * stand, tz - Math.cos(b) * stand, G.walk, 0.05)) { J.phase = 'reach'; J.t = 0; R.lay(it.mesh.position.x, it.mesh.position.z, 'shell'); it.dish = -1; O.reachYaw = b - OCTO_ARM0; } }
    else if (J.phase === 'reach') { O.mood = 'reach'; O.k = clamp(J.t / G.reachT, 0, 1); O.yaw = turnTo(O.yaw, O.reachYaw, 3 * dt); if (J.t >= G.reachT) { J.phase = 'carry'; J.t = 0; } }
    else if (J.phase === 'carry') { const d = dishOf(J.back ? J.from : J.to), b = Math.atan2(d.x - O.x, d.z - O.z), ahead = AHEAD();
      if (walk(dt, d.x - Math.sin(b) * ahead, d.z - Math.cos(b) * ahead, G.walk, 0.05, 'carry')) { J.phase = 'down'; J.t = 0;
        // a swap: the shell lying there is nudged out of the dish, toward his den, to be taken back next
        if (!J.back && J.swap) { const other = itemIn(J.to); if (other) { const ax = d.x + (P.x - d.x) * 0.3, az = d.z + (P.z - d.z) * 0.3; other.dish = -2; other.hop = { from: { x: other.mesh.position.x, z: other.mesh.position.z }, to: { x: ax, z: az }, t: 0 }; J.other = other; J.aside = { x: ax, z: az }; } } }
      else O.mood = 'carry'; }
    else if (J.phase === 'down') { O.mood = 'den'; if (J.t >= G.downT) { const d = dishOf(J.back ? J.from : J.to); it.dish = d.i; it.settle = { from: { x: it.mesh.position.x, z: it.mesh.position.z, y: it.mesh.position.y }, t: 0 }; R.drop(); hooks.gulp(0, 3, 0.25);
        if (J.other && !J.back) { O.job = { ...J, phase: 'go', t: 0, item: J.other, back: true, at: null, other: null }; } else { O.job = null; } } }
  }
  const OCTO_ARM0 = Math.PI / 8; // the arm he reaches with (his first, a little to his left: octopus.js holds with it)

  // ---------------------------------------------------------------- his own life when no one asks: tidying his ring, watching, resting
  function lifeStep(dt) {
    const fishNear = Math.hypot(head.x - P.x, head.z - P.z) < G.watch;
    if (O.tidy) { const td = O.tidy, it = td.item; td.t += dt;
      if (td.phase === 'go') { const b = Math.atan2(it.at.x - O.x, it.at.z - O.z), st = 2.1 * sz; if (walk(dt, it.at.x - Math.sin(b) * st, it.at.z - Math.cos(b) * st, G.idle, 0.05)) { td.phase = 'reach'; td.t = 0; R.lay(it.at.x, it.at.z, it.kind); O.reachYaw = b - OCTO_ARM0; } }
      else if (td.phase === 'reach') { O.mood = 'reach'; O.k = clamp(td.t / (G.reachT * 1.3), 0, 1); O.yaw = turnTo(O.yaw, O.reachYaw, 2 * dt); if (td.t >= G.reachT * 1.3) { td.phase = 'carry'; td.t = 0; it.held = true; } }
      else if (td.phase === 'carry') { const to = td.to, b = Math.atan2(to.x - O.x, to.z - O.z), ah = AHEAD(); if (walk(dt, to.x - Math.sin(b) * ah, to.z - Math.cos(b) * ah, G.idle, 0.05, 'carry')) { td.phase = 'down'; td.t = 0; } else O.mood = 'carry'; }
      else if (td.phase === 'down') { O.mood = 'den'; if (td.t >= G.downT * 1.4) { placeTidy(); } }
      else if (td.phase === 'home') { if (walk(dt, P.x, P.z, G.idle, 0.08)) { O.tidy = null; O.tidyWait = 10 + 8 * hsh(state.t, 1); } } }
    else { O.mood = 'den'; if (walk(dt, P.x, P.z, G.idle, 0.08)) O.mood = 'den';
      const want = fishNear ? Math.atan2(head.x - O.x, head.z - O.z) : P.facing; O.yaw = turnTo(O.yaw, want, (fishNear ? 1.2 : 0.4) * dt);
      O.tidyWait -= dt; if (O.tidyWait <= 0 && !fishNear) { // the stone or shell next to the open place, round the ring one way, is moved into it: he is never done tidying
        const ao = Math.atan2(ringOpen.x - P.x, ringOpen.z - P.z); let item = null, best = 9;
        for (const it of ring) { if (it.gone || it.high) continue; const da = ((Math.atan2(it.at.x - P.x, it.at.z - P.z) - ao) % TAUf + TAUf) % TAUf; if (da > 0.05 && da < best) { best = da; item = it; } }
        if (item) O.tidy = { item, phase: 'go', t: 0, to: { x: ringOpen.x, z: ringOpen.z }, from: { x: item.at.x, z: item.at.z } }; } }
  }
  function placeTidy() { const td = O.tidy, it = td.item; it.held = false; R.drop(); it.at = { x: td.to.x, z: td.to.z };
    it.settle = { from: { x: it.mesh.position.x, z: it.mesh.position.z, y: it.mesh.position.y }, t: 0 }; ringOpen.x = td.from.x; ringOpen.z = td.from.z; // the open place is where it came from
    td.phase = 'home'; td.t = 0; state.tidied = (state.tidied || 0) + 1; }
  function dropTidy() { const td = O.tidy; if (!td) return; if (td.phase === 'carry' || td.phase === 'down' || td.item.held) { placeTidy(); } O.tidy = null; R.drop(); }

  // ---------------------------------------------------------------- the shells moving: flying between the body and the dishes, in his arms, settling
  const _p = new THREE.Vector3();
  function itemsStep(dt) {
    for (let k = items.length - 1; k >= 0; k--) { const it = items[k], m = it.mesh;
      if (it.fly) { const f = it.fly; f.t += dt / G.fly;
        if (f.dir === 'down') { if (f.t < 0) { m.visible = false; continue; } if (!f.from) { hooks.shellAt(f.seg, _p); _p.x -= off.x; _p.z -= off.z; f.from = { x: _p.x, y: _p.y, z: _p.z }; state.hidden.add(f.seg); hooks.hide(state.hidden); }
          const e = ease(clamp(f.t, 0, 1)), d = dishes[it.dish]; m.visible = true; m.position.set(lerp(f.from.x, d.x, e), lerp(f.from.y, d.top + 0.05, e) + Math.sin(Math.PI * e) * 0.9, lerp(f.from.z, d.z, e)); m.rotation.set(e * 2.4, e * 3.1, 0);
          m.scale.setScalar(hooks.kit.size(it.type) * lerp(0.27, shellSize, e)); if (f.t >= 1) { it.fly = null; m.rotation.set(0, d.bearing, 0); } }
        else { if (f.t < 0) continue; if (f.seg == null) { m.visible = f.t < 1; m.scale.multiplyScalar(0.92); if (f.t >= 1) { root.remove(m); items.splice(k, 1); } continue; }
          hooks.shellAt(f.seg, _p); _p.x -= off.x; _p.z -= off.z; const e = ease(clamp(f.t, 0, 1));
          m.position.set(lerp(f.from.x, _p.x, e), lerp(f.from.y, _p.y, e) + Math.sin(Math.PI * e) * 0.9, lerp(f.from.z, _p.z, e)); m.rotation.set(-e * 2.4, e * 3.1, 0); m.scale.setScalar(hooks.kit.size(it.type) * lerp(shellSize, 0.27, e));
          if (f.t >= 1) { state.hidden.delete(f.seg); hooks.hide(state.hidden); root.remove(m); items.splice(k, 1); } }
        continue; }
      if (it.dish === -1) { const th = R.thing; m.position.set(th.pos.x, th.pos.y + 0.02, th.pos.z); m.rotation.set(1.25, O.yaw + 0.6, 0, 'YXZ'); continue; } // lying on its side under the web, not standing up through him // in his arms, under the web
      if (it.hop) { const h = it.hop; h.t += dt / 0.45; const e = ease(clamp(h.t, 0, 1)); m.position.set(lerp(h.from.x, h.to.x, e), bed(lerp(h.from.x, h.to.x, e), lerp(h.from.z, h.to.z, e)) + 0.1 + Math.sin(Math.PI * e) * 0.25, lerp(h.from.z, h.to.z, e)); if (h.t >= 1) it.hop = null; continue; }
      if (it.settle) { const s = it.settle; s.t += dt / 0.35; const d = dishes[it.dish], e = ease(clamp(s.t, 0, 1)); m.position.set(lerp(s.from.x, d.x, e), lerp(s.from.y, d.top + 0.05, e), lerp(s.from.z, d.z, e)); if (s.t >= 1) { it.settle = null; m.rotation.set(0, dishes[it.dish].bearing, 0, 'XYZ'); } continue; }
      if (it.dish >= 0) { const d = dishes[it.dish], lift = state.sel === it.dish ? 0.18 + 0.05 * Math.sin(state.t * 4) : 0; m.position.set(d.x, d.top + 0.05 + lift, d.z); }
    }
    if (state.mode === 'laying' && items.every((it) => !it.fly)) { state.mode = 'open'; note('laid'); }
    if (state.mode === 'closing' && !items.length) { state.mode = 'idle'; state.hidden = new Set(); hooks.hide(state.hidden); note('closed', state.result); }
    // the shell he has been asked to take up is lit in its own colour
    const sel = state.sel !== null ? itemIn(state.sel) : null;
    if (sel) { selGlow.position.copy(sel.mesh.position).y += 0.2; selGlow.material.color.set(SHELLS[sel.type]?.colour || '#ffffff'); selGlow.scale.setScalar(1.3); }
    selGlow.material.opacity = damp(selGlow.material.opacity, sel ? 0.75 : 0, 8, dt);
  }
  // ring items being carried or settling (his tidying)
  function ringStep(dt) {
    for (const it of ring) { if (it.gone) continue;
      if (it.held) { const th = R.thing; it.mesh.position.set(th.pos.x, th.pos.y + (it.kind === 'stone' ? it.tall * 0.3 : 0.05), th.pos.z); continue; }
      if (it.settle) { const s = it.settle; s.t += dt / 0.35; const e = ease(clamp(s.t, 0, 1)), y = bed(it.at.x, it.at.z) + (it.kind === 'stone' ? it.tall * 0.55 : 0.12); it.mesh.position.set(lerp(s.from.x, it.at.x, e), lerp(s.from.y, y, e), lerp(s.from.z, it.at.z, e)); if (s.t >= 1) it.settle = null; } }
  }

  // ---------------------------------------------------------------- one frame
  let sight = null; const eye = new THREE.Vector3();
  function update(dt, camera) {
    state.t += dt; if (state.wait > 0) state.wait -= dt; if (state.feeT > 0) state.feeT -= dt;
    sight = camera && scene.fog ? scene.fog.far : null; if (camera) eye.copy(camera.position);
    off.x = T * Math.round((rig.pos.x - P.x) / T); off.z = T * Math.round((rig.pos.z - P.z) / T); root.position.set(off.x, 0, off.z);
    head.set(rig.snout.x - off.x, rig.snout.y, rig.snout.z - off.z);
    const dist = Math.hypot(head.x - P.x, head.z - P.z);
    state.near = dist < 60;
    root.visible = state.near || !!(sight && Math.hypot(P.x + off.x - eye.x, P.z + off.z - eye.z) < sight + P.R);
    if (!state.near && state.mode === 'idle') { state.offer = null; return; }
    if (!state.seen && dist < G.watch && hooks.playing()) { state.seen = true; hooks.say('garden', WORDS.seen); note('seen'); }
    // the shells out of his dishes go back as they were when the fish leaves, or anything about the body changes under them (a bite, growth)
    if ((state.mode === 'laying' || state.mode === 'open') && (dist > P.R + G.leave || sig() !== state.sig || !hooks.playing())) closeService('cancel');
    offerStep(dt);
    if (state.mode === 'open' || state.mode === 'laying') workStep(dt); else if (state.mode === 'idle') lifeStep(dt); else { O.mood = 'den'; walk(dt, P.x, P.z, G.walk, 0.08); }
    itemsStep(dt); ringStep(dt);
    // a fast fish close by: he blanches and draws in (he does not leave his garden, and nothing hurts him)
    if (rig.speed > G.fast && Math.hypot(head.x - O.x, head.z - O.z) < 3) O.blanch = 0.7;
    if (O.blanch > 0) O.blanch -= dt; if (O.skinT > 0) O.skinT -= dt; else O.skin = ''; if (O.turnAway > 0) { O.turnAway -= dt; O.yaw = turnTo(O.yaw, Math.atan2(O.x - head.x, O.z - head.z), 2.5 * dt); }
    const skin = O.blanch > 0 ? 'blanched' : O.skin || (state.mode !== 'idle' ? 'mottled' : '');
    const mood = O.blanch > 0 && !O.job ? 'den' : O.mood;
    watch.set(head.x, head.y, head.z); const looking = dist < G.watch * 1.6;
    R.thingScale = O.job || O.tidy?.item?.kind === 'shell' ? 1.5 : O.tidy ? 2 : 1;
    R.update(Math.min(dt, 0.05), { x: O.x, z: O.z, yaw: O.yaw, mood, k: O.k, ground: bed, watch: looking ? watch : null, skin });
    if (!state.denLaid) { state.denLaid = true; R.den(P.x, P.z, P.facing); } // (once it knows the bed)
    // the dishes: lit while his dishes are open and the body reaches them; the price on his hoard
    const n = slots(), open = state.mode === 'open' || state.mode === 'laying';
    for (const d of dishes) { const reach = d.i < n; d.rimMat.emissiveIntensity = damp(d.rimMat.emissiveIntensity, open ? (reach ? 0.35 : 0) : reach ? 0.08 : 0, 4, dt); d.rimMat.color.set(reach ? '#efe6cf' : '#a39a88');
      d.hi.material.opacity = damp(d.hi.material.opacity, open && reach && state.sel !== null && d.i !== state.sel ? 0.18 + 0.08 * Math.sin(state.t * 3 + d.i) : 0, 6, dt); }
    { const show = dist < G.watch * 1.4 && state.mode !== 'closing'; board.show(show); if (show) { const have = Math.min(hooks.purse(), G.fee); if (board.state.price !== G.fee || board.state.have !== have) board.set(G.fee, have, hooks.kinds?.()); } board.update(dt, state.t); }
    if (state.hoardShown !== state.paidKinds.length && !(state.feeT > 0)) { state.hoard = state.paidKinds.length; state.hoardShown = state.paidKinds.length; drawPile(); }
  }
  function dispose() { if (state.mode !== 'idle') { hooks.hide(new Set()); } board.dispose(); root.remove(a.object); a.dispose(); for (const o of owned) o.dispose?.(); scene.remove(root); }
  // for the checks, the pictures and the testing tools
  const debug = { octo: O, rig: R, items, ring, dishes, board, slots, get cur() { return state.cur; }, orderChanged, plan: P, ringOpen,
    // the head put over one of his things, as the checks' fish would be (they move the fish there and let it go; this only says where)
    where: (kind, i = 0) => (kind === 'den' ? { x: P.x, z: P.z } : kind === 'hoard' ? { x: H.x, z: H.z } : { x: dishes[i].x, z: dishes[i].z }), off };
  return { update, dispose, world, state, debug, plan: P, holds: () => state.mode !== 'idle' || Math.hypot(head.x - P.x, head.z - P.z) < P.R + 1 };
}
const ease = (t) => t * t * (3 - 2 * t);
const KINDS_PILE = ['copper', 'copper', 'copper', 'pearl', 'gold', 'coral'];
// what is said, once each, in the game's voice
export const WORDS = {
  seen: 'An octopus keeps this garden, the one tidy place in the ruins. For a few discs he will move the shells on your body: bring your head to his den and press the key that shows there.',
  work: 'Your shells lie in his dishes as they ride on you, the first by the tall stone. Pick a shell, then the dish it should go to. Back at his den, take them back when you are done; swim away and he puts them back as they were.',
  poor: `He wants ${OCTOGARDEN.fee} discs for his work. Each empty ring on his stone is a disc you do not have yet.`,
  coat: 'He loves touching money. At his hoard stone he lays your discs another way, for nothing, each time you ask.',
};
