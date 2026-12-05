// The rift as a place: a short chase down through the mist (the owner's brief of 4 Dec, section 7, second bullet: 'a short chase down through
// the mist after that swarm. You catch fish as you fall, so you grow during the descent, and the more skilfully you swim the more you catch').
//
// What it is. Once the band's keeper is beaten or bribed, the carvings on the ancestors' gate at the rift's edge light up (world.js), and when the
// fish comes near the gate a swarm bursts out of it and dives into the rift (the job "gate"; until then a stand-in swarm waited over the cloud). The fish goes down after it: inside the rift it falls through a shaft of its own, below the band,
// for about fifteen seconds. The swarm stays ahead, below; the stragglers it sheds hang in the water in clusters and in lines that lead on to the
// next cluster. Steering through them eats them, and the body grows by the game's own rule (main.js's addFood, where every catch grows it). The
// mist closes far things off, rock walls and ledges slide up past, streaks rush by, and the water's colour goes from the band above's cloud to
// the band below's water. Then the next band opens as it always did, and the toll is paid there, as before.
//
// What it is not: nothing here bites, nothing can be lost, nothing is saved (main.js's saveNow refuses every state but play), and it draws no number
// from any band's run of chance: its own numbers come from a little generator seeded by the band and the place the fish went in (`rnd`), so no
// world's fingerprint moves. Nothing is built again the second time: the shaft, the streaks and one fish mesh for each kind of small fish are made
// once for the page and kept (perf2's rule).
//
// main.js owns the rules: when it starts (the old moment the fish reached the rift's floor), what a catch is worth (the hook `caught`), the toll,
// the snapshot, the save. Here: where things are, what the player is steered by, the picture.
import * as THREE from 'three';
import { swarmKit, swarmFor } from './npc.js';
import { FLOORS } from './world.js';

export const CHASE = {
  fall: 50,          // metres from where the chase begins to where the next band opens
  rate: 3.4,         // the least the fish falls, m/s: the water carries it down whatever it does (a sprint falls faster)
  most: 20,          // seconds at most: the next band opens then wherever the fish has got to
  room: [15, 10],     // the shaft's half-widths, along the rift and across it (an ellipse round where the fish went in), metres
  edge: 1.3,         // the fish is held this far inside the walls
  groups: 7, per: 8, // the stragglers: seven groups of eight; even ones a cluster, odd ones a line leading down and across to the next cluster
  lead: 12,          // the first cluster has this many: it hangs on the way down, so a fish let be eats it
  first: 6,          // metres below the start of the first group (it hangs right on the way down: a fish that does nothing still eats it)
  step: [3, 5.5],    // metres sideways from one group to the next
  off: 3.6,          // every group after the first, and the way between two, keeps this far from the middle of the shaft (where a fish let be drifts)
  ball: 1.3,         // a cluster's radius
  catch: 1.6,        // a straggler within this of the snout or the head's first joints is eaten
  prize: 1.0,        // all the stragglers together are worth this much of what growing back the rift's full toll costs (main.js)
  ahead: 12,         // the swarm keeps this far below the fish
  swarm: 28,         // fish in the swarm that dives ahead (and waits at the mouth)
  size: 2.3,         // the small fish drawn this much bigger than in their band, to read in the mist
  glow: 0.6,         // and given at least this much light of their own
  near: 0.62,        // the camera comes in to this part of its distance while falling (from further back it sat up in the cloud and outside the walls)
  look: 1.15,        // the camera tilts down to at least this pitch while falling (radians; 1.4 is straight down)
  draw: 6,           // a fish not steered is drawn toward the middle of the shaft, gently (metres for the full slowest swim)
  fog: { near: 0.35, cloud: 12, far: 26, end: 14 }, // near: a part of the camera's distance from the fish; the rest: metres beyond the fish
  streaks: 120,
  shaft: { ring: 32, every: 3, top: 9, depth: 96, rough: 0.16, ledge: 0.12 },
  // the swarm in the ancestors' gate (the job "gate"): it bursts out when the head comes within `close` m of the gate (and no more than `over` m over its
  // lintel), each fish leaving within `spread` s and taking `each` s to arc `rise` m over the lintel and dive `deep` m into the rift; `call` s in, its
  // leaders are at the rift and the way down opens (main.js); it gathers again `back` s after the fish has gone `wake` m off without following
  burst: { close: 12, over: 8, spread: 0.9, each: 2.5, rise: 1.4, deep: 7, call: 1.4, wake: 30, back: 5 },
};

const UP = new THREE.Vector3(0, 1, 0), FWD = new THREE.Vector3(0, 0, 1);
const ease = (k) => k * k * (3 - 2 * k), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, k) => a + (b - a) * k;
function rnd(seed) { let s = seed >>> 0 || 1; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hash = (a, b) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// The shaft: a ragged ring of rock round an ellipse, from a little above where the chase begins to below where it ends, flat-shaded, a grey in
// bands (strata) that the material's colour tints. Made once, in its own frame (x along the rift, z across it), and moved to each rift.
function shaftGeometry() {
  const S = CHASE.shaft, a = CHASE.room[0] + 1.2, b = CHASE.room[1] + 1.2, rings = Math.ceil((S.top + S.depth) / S.every) + 1, M = S.ring;
  const P = [];
  for (let k = 0; k < rings; k++) { const y = S.top - k * S.every;
    for (let i = 0; i < M; i++) { const th = (i / M) * Math.PI * 2;
      const ledge = (k % 4 === 1 || k % 7 === 3) && hash(i * 0.37 + k, k) > 0.55 ? S.ledge * (0.6 + 0.4 * hash(k, i)) : 0; // a ledge juts in here and there
      const r = 1 + S.rough * (hash(i, k) - 0.3) - ledge;
      P.push([Math.cos(th) * a * r, y + (hash(k, i * 3) - 0.5) * S.every * 0.5, Math.sin(th) * b * r]); } }
  const pos = [], col = [];
  const tri = (p, q, s, k) => { pos.push(...p, ...q, ...s); const g = 0.5 + 0.22 * Math.sin(k * 0.9) + 0.18 * hash(p[0] + k, p[2]); for (let j = 0; j < 3; j++) col.push(g, g * 0.98, g * 0.95); };
  for (let k = 0; k < rings - 1; k++) for (let i = 0; i < M; i++) {
    const j = (i + 1) % M, A = P[k * M + i], B = P[k * M + j], C = P[(k + 1) * M + i], D = P[(k + 1) * M + j];
    tri(A, C, B, k); tri(B, C, D, k); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals(); // (not indexed: every face its own normal, flat-shaded like everything else)
  return g;
}

// scene: where it is drawn. hooks: { rig, caught(at, food, i, of), wrap(d) }
export function createChase(scene, hooks) {
  const rig = hooks.rig;
  const group = new THREE.Group(); group.name = 'chase'; group.visible = false; scene.add(group);
  const shaftMat = new THREE.MeshLambertMaterial({ color: '#8a9aa0', vertexColors: true, side: THREE.DoubleSide });
  const shaft = new THREE.Mesh(shaftGeometry(), shaftMat); shaft.frustumCulled = false; shaft.name = 'chase-shaft'; group.add(shaft);
  const N = CHASE.streaks, sArr = new Float32Array(N * 6), sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sArr, 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(N * 6).fill(1), 3)); // (white at every end, and vertexColors on: main.js's rings take any plain line for a ring and draw a halo of it as one joined line)
  const streakMat = new THREE.LineBasicMaterial({ color: '#e8f6f4', vertexColors: true, transparent: true, opacity: 0.4, depthWrite: false });
  const streaks = new THREE.LineSegments(sGeo, streakMat); streaks.frustumCulled = false; streaks.name = 'chase-streaks'; group.add(streaks);
  const sp = Array.from({ length: N }, () => ({ x: 0, y: 0, z: 0, l: 1 }));
  // one mesh of small fish for each kind of small fish (the band above's), made the first time it is wanted and kept; one is shown at a time
  const SLOTS = CHASE.swarm + CHASE.groups * CHASE.per + CHASE.lead - CHASE.per, kinds = {};
  function kindOf(band) { const id = swarmFor(band); if (kinds[id]) return kinds[id];
    const kit = swarmKit(id, { glow: Math.max(FLOORS[band].fishGlow, CHASE.glow) }), mesh = new THREE.InstancedMesh(kit.geometry, kit.material, SLOTS);
    mesh.frustumCulled = false; mesh.name = `chase-fish-${id}`; mesh.visible = false; scene.add(mesh);
    const c = new THREE.Color(); for (let i = 0; i < SLOTS; i++) mesh.setColorAt(i, c.set(kit.tones[i % kit.tones.length]));
    return (kinds[id] = { id, kit, mesh, size: kit.scale * CHASE.size }); }
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), d = new THREE.Vector3(), zero = new THREE.Vector3(), sc = new THREE.Vector3();
  const put = (K, i, p, dir, s) => { if (s <= 0.001) { K.mesh.setMatrixAt(i, m4.compose(zero, q.identity(), zero)); return; } d.copy(dir).normalize(); q.setFromUnitVectors(FWD, d); K.mesh.setMatrixAt(i, m4.compose(p, q, sc.setScalar(K.size * s))); };

  // ---- the swarm in the ancestors' gate (world.js ANCESTOR_GATE; the owner's brief of 4 Dec, section 7, first bullet): once the band's keeper is dealt
  // with, a fish that comes near the gate has the swarm burst out of it, arc out over the rift and dive into it, as if calling the fish to follow.
  // Nothing of it shows before. Once its leaders reach the rift it has `called` (main.js then lets the seal go: the way down opens as they dive). It
  // gathers in the gate again `burst.back` seconds after the fish has gone `burst.wake` metres off without following, and bursts again on the next
  // approach. (Until the job "gate" a stand-in swarm milled over the shelf at the rift's middle: gone.)
  const mouth = { K: null, gate: null, state: 'wait', t: 0, away: 0, called: false, shown: false, bursts: 0, at: new THREE.Vector3(), clock: 0 };
  const swim = Array.from({ length: CHASE.swarm }, (_, i) => ({ a: hash(i, 1) * 6.283, r: 0.35 + 0.65 * Math.sqrt(hash(i, 2)), h: hash(i, 3) * 2 - 1, s: 0.7 + 0.6 * hash(i, 4),
    l: (hash(i, 5) - 0.5) * 2, up: 0.2 + 0.6 * hash(i, 6), d: (i / CHASE.swarm) * CHASE.burst.spread + hash(i, 7) * 0.18 })); // (l, up, d: where in the gate's opening it comes out, and when)
  const P0 = new THREE.Vector3(), P1 = new THREE.Vector3(), P2 = new THREE.Vector3();
  // o: { band, on (the chase is the way down here), open (the keeper is dealt with), gate (world.gate), fish (head position) }
  function mouthStep(dt, o) {
    mouth.clock += dt;
    const B = CHASE.burst, G = o.gate, want = o.on && o.open && !!G;
    if (mouth.gate !== G) { mouth.gate = G; mouth.state = 'wait'; mouth.called = false; mouth.away = 0; } // (another band, or the same band laid again: a new gate)
    if (!want) { if (mouth.K && mouth.shown && !chase.on) mouth.K.mesh.visible = false; mouth.shown = false; if (!o.open) { mouth.state = 'wait'; mouth.called = false; } return; }
    const gx = o.fish.x + hooks.wrap(G.x - o.fish.x), gz = o.fish.z + hooks.wrap(G.z - o.fish.z), hd = Math.hypot(o.fish.x - gx, o.fish.z - gz); // in the copy of the band the fish is in
    if (mouth.state === 'wait') { if (hd < B.close && o.fish.y < G.y + G.under + B.over) { mouth.state = 'burst'; mouth.t = 0; mouth.bursts++; mouth.K = kindOf(o.band); hooks.burst?.(); } }
    else if (mouth.state === 'gone') { if (hd > B.wake) mouth.away += dt; else mouth.away = 0; if (mouth.away > B.back) { mouth.state = 'wait'; mouth.away = 0; } }
    if (mouth.state !== 'burst') { if (mouth.K && mouth.shown && !chase.on) mouth.K.mesh.visible = false; mouth.shown = false; return; }
    const K = mouth.K; mouth.t += dt; const T = mouth.t;
    if (T > B.call) mouth.called = true;
    if (T > B.spread + B.each + 0.2) { mouth.state = 'gone'; mouth.away = 0; mouth.shown = false; if (!chase.on) K.mesh.visible = false; return; }
    mouth.shown = true; K.mesh.visible = true;
    const ox = gx - G.x, oz = gz - G.z, out = G.out, base = G.y, under = G.under;
    for (let i = 0; i < CHASE.swarm; i++) { const f = swim[i], s = clamp((T - f.d) / B.each, 0, 1);
      if (s <= 0) { put(K, i, v, d, 0); continue; }
      P0.set(gx + G.rx * f.l * G.span * 0.36 - G.fx * 0.5, base + under * f.up, gz + G.rz * f.l * G.span * 0.36 - G.fz * 0.5); // out of the opening
      P1.set(gx + G.fx * (G.lip * 0.55 + 1) + G.rx * f.l * 2.2, base + under + B.rise * (0.7 + 0.5 * f.s), gz + G.fz * (G.lip * 0.55 + 1) + G.rz * f.l * 2.2); // up and out over the lip
      P2.set(out.x + ox + G.rx * f.l * 1.6, out.y - B.deep * (0.8 + 0.3 * f.s), out.z + oz + G.rz * f.l * 1.6); // and down into the rift
      const a = 1 - s; v.set(0, 0, 0).addScaledVector(P0, a * a).addScaledVector(P1, 2 * a * s).addScaledVector(P2, s * s);
      const w = Math.sin(mouth.clock * 7 * f.s + f.a) * 0.18 * Math.sin(Math.PI * s); v.x += G.rx * w; v.z += G.rz * w;
      d.copy(P1).sub(P0).multiplyScalar(2 * a).addScaledVector(P2, 2 * s).addScaledVector(P1, -2 * s);
      put(K, i, v, d, clamp(s / 0.07, 0, 1) * (1 - ease(clamp((s - 0.8) / 0.2, 0, 1)))); }
    for (let i = CHASE.swarm; i < SLOTS; i++) put(K, i, v, d, 0);
    K.mesh.instanceMatrix.needsUpdate = true; K.kit.material.userData.swim.value = mouth.clock * K.kit.beat * 1.6;
  }

  // ---- the chase
  const chase = { on: false, t: 0, k: 0, x: 0, y: 0, z: 0, tx: 1, tz: 0, from: 0, to: 1, K: null, groups: [], fish: [], eaten: 0, food: 0, each: 0, acc: 0, done: false, lead: new THREE.Vector3(), fogC: new THREE.Color(), pitch: 0 };
  const C0 = new THREE.Color(), C1 = new THREE.Color(), C2 = new THREE.Color(), tint0 = new THREE.Color(), tint1 = new THREE.Color();
  // where a point (u along, w across, from the middle of the shaft) is in the world
  const at = (u, w, y, out = new THREE.Vector3()) => out.set(chase.x + chase.tx * u - chase.tz * w, y, chase.z + chase.tz * u + chase.tx * w);
  const inside = (u, w, m = 0) => (u / (CHASE.room[0] - m)) ** 2 + (w / (CHASE.room[1] - m)) ** 2 <= 1;
  // o: { x, y, z (the head as the chase begins), tx, tz (along the rift), from, to (bands), food (what all the stragglers are worth together), murk (the cloud's colour) }
  // What of the band above is drawn past the fog (lines: the swarms' rings, a current's threads; added light: the beam over the rift, the sun's
  // shafts) would show through the mist far below it, out of place: it is kept hidden while falling, and put back as it was at the end.
  // keep: things of the fish's own that are drawn past the fog and must stay (main.js: the sparks to the mouth, the catch's flash)
  const hidden = []; let hook = null;
  function hideBand(keep) {
    hidden.length = 0; const near2 = 16, f = rig.pos, wp = new THREE.Vector3();
    scene.traverse((o) => { if (o === group || keep.includes(o)) return; for (let p = o.parent; p; p = p.parent) if (p === group || keep.includes(p)) return;
      const m = o.material, lineish = o.isLine || o.isLineSegments || o.isLineLoop, past = m && !Array.isArray(m) && m.fog === false && (o.isMesh || o.isSprite || o.isPoints);
      if (!lineish && !past) return; if (past && !lineish && o.getWorldPosition(wp).distanceToSquared(f) < near2) return; // (what is right by the fish, its own glows, stays)
      hidden.push([o, o.visible]); o.visible = false; }); }
  function start(o) {
    Object.assign(chase, { on: true, t: 0, k: 0, x: o.x, y: o.y, z: o.z, from: o.from, to: o.to, eaten: 0, food: o.food, acc: 0, done: false });
    const tl = Math.hypot(o.tx, o.tz) || 1; chase.tx = o.tx / tl; chase.tz = o.tz / tl;
    const R = rnd(Math.round(o.x * 7.3 + o.z * 3.1) * 31 + o.from * 977 + 4021); // its own run of numbers: no band's stream is touched
    chase.K = kindOf(o.from); if (mouth.K && mouth.K !== chase.K) mouth.K.mesh.visible = false; chase.K.mesh.visible = true; mouth.called = true;
    // the stragglers: a winding trail of groups down the shaft
    const G = CHASE.groups, per = CHASE.per, span = CHASE.fall - CHASE.first - 6;
    chase.groups = []; chase.fish = [];
    let u = 0, w = 0, ang = R() * 6.283;
    for (let g = 0; g < G; g++) {
      const y = chase.y - CHASE.first - (g * span) / (G - 1);
      if (g > 0) { let best = null, bs = -1e9; // a few tries; the best kept: inside the walls, off the middle, and the way from the last not across it
        for (let tries = 0; tries < 40; tries++) { const s = lerp(CHASE.step[0], CHASE.step[1], R()), a = (g === 1 || tries >= 16 ? R() * 6.283 : ang + (R() - 0.5) * 2.4), nu = u + Math.cos(a) * s, nw = w + Math.sin(a) * s;
          const mid = g === 1 ? Math.hypot(nu, nw) : Math.min(Math.hypot(nu, nw), Math.hypot((u + nu) / 2, (w + nw) / 2)), score = (inside(nu, nw, 2.2) ? 0 : -1e6 + R()) + Math.min(mid, CHASE.off) * 3 + R() * 0.5;
          if (score > bs) { bs = score; best = [nu, nw, a]; } if (score >= CHASE.off * 3) break; }
        [u, w, ang] = best; }
      chase.groups.push({ u, w, y, line: g % 2 === 1 });
    }
    for (let g = 0; g < G; g++) { const gr = chase.groups[g], nx = chase.groups[Math.min(G - 1, g + 1)];
      for (let j = 0, m = g === 0 ? CHASE.lead : per; j < m; j++) { let pu, pw, py;
        if (gr.line) { const f = (j + 0.5) / per * 0.85; pu = lerp(gr.u, nx.u, f); pw = lerp(gr.w, nx.w, f); py = lerp(gr.y, nx.y, f); } // a line: down and across toward the next cluster, a trail to follow
        else { const a = R() * 6.283, r = CHASE.ball * Math.sqrt(R()); pu = gr.u + Math.cos(a) * r; pw = gr.w + Math.sin(a) * r; py = gr.y + (R() - 0.5) * CHASE.ball * 1.4; }
        chase.fish.push({ g, p: at(pu, pw, py), ph: R() * 6.283, shown: 0, eaten: false }); } }
    chase.each = chase.food / chase.fish.length;
    shaft.position.set(chase.x, chase.y, chase.z); shaft.rotation.set(0, Math.atan2(-chase.tz, chase.tx), 0); shaft.updateMatrixWorld(true);
    const F0 = FLOORS[o.from], F1 = FLOORS[Math.min(o.to, FLOORS.length - 1)];
    C0.set(o.murk || F0.water); C2.set(F1.water).lerp(new THREE.Color(F1.sky), 0.12); C1.set(F0.water).lerp(C2, 0.5).lerp(C0, 0.35); // (the mist glows a little: the deep bands' water alone is all but black)
    tint0.set(F0.bed).lerp(new THREE.Color('#c8d2d0'), 0.45); tint1.set(F1.bed).lerp(new THREE.Color('#9aa6b0'), 0.3);
    streakMat.color.set(C0).lerp(new THREE.Color('#ffffff'), 0.5);
    for (let i = 0; i < N; i++) respawn(sp[i], true);
    chase.lead.set(chase.x, chase.y - 3, chase.z);
    group.visible = true; mouth.shown = false; if (mouth.state === 'burst') mouth.state = 'gone';
    hideBand(o.keep || []);
    for (const c of o.clouds || []) if (c.mesh) { hidden.push([c.mesh, c.mesh.visible]); c.mesh.visible = false; } // the rift's own cloud bank and its pale floor: from a camera above the fish they lay between the two, a white-out
    if (scene.onBeforeRender !== hook) { const was = scene.onBeforeRender; hook = function (...a) { if (chase.on) for (const [h] of hidden) h.visible = false; return was.apply(this, a); }; scene.onBeforeRender = hook; } // (and again just before every picture: the owners show some of them each frame)
  }
  const R2 = rnd(9137);
  function respawn(s, first) { const a = R2() * 6.283, r = 1.2 + Math.sqrt(R2()) * 11; // (below the fish: from a camera above, streaks between it and the fish would cross the whole picture)
    s.x = rig.pos.x + Math.cos(a) * r; s.z = rig.pos.z + Math.sin(a) * r; s.y = rig.pos.y - (first ? R2() * 28 : 16 + R2() * 14); s.l = 0.35 + R2() * 0.5; }
  // the leader of the swarm ahead, at a depth: on the trail between the groups it has passed and the next
  function leadAt(y, out) { const G = chase.groups; if (y >= G[0].y) return at(G[0].u, G[0].w, y, out);
    for (let g = 0; g < G.length - 1; g++) if (y >= G[g + 1].y) { const f = ease((G[g].y - y) / (G[g].y - G[g + 1].y)); return at(lerp(G[g].u, G[g + 1].u, f), lerp(G[g].w, G[g + 1].w, f), y, out); }
    const L = G[G.length - 1]; return at(L.u, L.w, y, out); }
  // the player's steering, as the chase takes it: always diving; the horizontal is theirs. Left alone, the water draws the fish gently to the middle
  const steer = { dir: new THREE.Vector3(), amount: 0, vertical: -1, sprint: false, gentle: true, coil: 0, tight: false, bite: false, dash: false };
  function input(inp) {
    if (inp.dir) return { ...inp, vertical: -0.55, coil: 0, tight: false }; // steered: nose down a little less, so more of its swim goes sideways (the water carries it down anyway)
    const hx = chase.x - rig.pos.x, hz = chase.z - rig.pos.z, dl = Math.hypot(hx, hz);
    if (dl > 0.6) steer.dir.set(hx / dl, 0, hz / dl); else steer.dir.set(rig.forward.x, 0, rig.forward.z).normalize();
    Object.assign(steer, { amount: clamp(dl / CHASE.draw, 0, 1) * 0.5, sprint: false, dash: inp.dash, bite: inp.bite, gentle: true });
    return steer;
  }
  // the shaft as the fish's world: no bed, and the walls hold it in
  const arena = {
    height: () => -1e5, ceiling: 1e5,
    pushOut(p) { if (!chase.on) return; const dx = p.x - chase.x, dz = p.z - chase.z, u = dx * chase.tx + dz * chase.tz, w = -dx * chase.tz + dz * chase.tx;
      const a = CHASE.room[0] - CHASE.edge, b = CHASE.room[1] - CHASE.edge, e = Math.sqrt((u / a) ** 2 + (w / b) ** 2);
      if (e > 1) { const nu = u / e, nw = w / e; p.x = chase.x + chase.tx * nu - chase.tz * nw; p.z = chase.z + chase.tz * nu + chase.tx * nw; }
      if (p.y > chase.y + 4) p.y = chase.y + 4; },
  };
  // the camera kept inside the shaft (main.js's placeCamera): a point outside the walls is brought in along its line from the middle
  function keepIn(p, m = 3) { if (!chase.on) return; const dx = p.x - chase.x, dz = p.z - chase.z, u = dx * chase.tx + dz * chase.tz, w = -dx * chase.tz + dz * chase.tx;
    const e = Math.sqrt((u / (CHASE.room[0] - m)) ** 2 + (w / (CHASE.room[1] - m)) ** 2); if (e <= 1) return; const nu = u / e, nw = w / e; p.x = chase.x + chase.tx * nu - chase.tz * nw; p.z = chase.z + chase.tz * nu + chase.tx * nw; }
  let prevY = 0;
  // a step of the chase, after the input is read and before the rig swims: the water carries the fish down, at least `rate` with its own dive
  function before(dt) {
    prevY = rig.pos.y;
    const own = Math.max(0, -rig.forward.y * rig.speed);
    rig.pos.y -= Math.max(0, CHASE.rate - own) * dt;
  }
  // after the rig has swum: the swarm, the stragglers and what is eaten, the streaks, the walls' tint. Returns true when it is over
  function after(dt) {
    chase.t += dt; const fall = Math.max(CHASE.rate, (prevY - rig.pos.y) / Math.max(dt, 1e-3));
    const depth = chase.y - rig.pos.y; chase.k = clamp(depth / CHASE.fall, 0, 1);
    const K = chase.K, T = chase.t;
    // the swarm ahead
    const ly = Math.min(rig.pos.y - CHASE.ahead, chase.y - 2 - T * 6);
    leadAt(ly, chase.lead);
    for (let i = 0; i < CHASE.swarm; i++) { const f = swim[i], a = f.a + T * 2.2 * f.s, r = 1.6 * f.r;
      v.set(chase.lead.x + Math.cos(a) * r, chase.lead.y + f.h * 2.6 - (i % 3) * 0.8, chase.lead.z + Math.sin(a) * r);
      d.set(-Math.sin(a) * 0.6, -1, Math.cos(a) * 0.6); put(K, i, v, d, clamp(T / 0.6, 0, 1)); }
    // the stragglers: shown once the swarm has gone past them; eaten by the head
    const s0 = rig.snout, j1 = rig.joints[1] || s0, j2 = rig.joints[2] || s0, c2 = CHASE.catch * CHASE.catch;
    for (let i = 0; i < chase.fish.length; i++) { const f = chase.fish[i], slot = CHASE.swarm + i;
      if (f.eaten) { put(K, slot, v, d, 0); continue; }
      if (chase.lead.y < f.p.y + 0.5) f.shown = Math.min(1, f.shown + dt / 0.5);
      const wig = Math.sin(T * 2.3 + f.ph) * 0.18; v.set(f.p.x + wig, f.p.y + Math.sin(T * 1.7 + f.ph) * 0.12, f.p.z + Math.cos(T * 2.1 + f.ph) * 0.18);
      if (f.shown > 0.3 && (v.distanceToSquared(s0) < c2 || v.distanceToSquared(j1) < c2 || v.distanceToSquared(j2) < c2)) {
        f.eaten = true; chase.eaten++; chase.acc += chase.each; const n = Math.floor(chase.acc + 1e-9); chase.acc -= n;
        hooks.caught(v.clone(), n, chase.eaten, chase.fish.length); put(K, slot, v, d, 0); continue; }
      d.set(Math.cos(f.ph + T * 0.4) * 0.5, -1, Math.sin(f.ph + T * 0.4) * 0.5); put(K, slot, v, d, f.shown); }
    K.mesh.instanceMatrix.needsUpdate = true; K.kit.material.userData.swim.value = T * K.kit.beat * 1.4;
    // streaks rushing up past
    for (let i = 0; i < N; i++) { const s = sp[i]; if (s.y > rig.pos.y + 1.5 || Math.hypot(s.x - rig.pos.x, s.z - rig.pos.z) > 15) respawn(s, false);
      const l = s.l * (0.4 + fall * 0.22); sArr.set([s.x, s.y, s.z, s.x, s.y + l, s.z], i * 6); }
    sGeo.attributes.position.needsUpdate = true;
    shaftMat.color.copy(tint0).lerp(tint1, chase.k); shaftMat.emissive.copy(chase.fogC).multiplyScalar(0.35); // (the rock never goes black against the mist)
    // the water's colour: the cloud above, a mist between the two bands, the band below's water rising
    const k = chase.k; if (k < 0.2) chase.fogC.copy(C0).lerp(C1, ease(k / 0.2)); else chase.fogC.copy(C1).lerp(C2, ease((k - 0.2) / 0.8));
    streakMat.opacity = 0.3 * (1 - 0.4 * k);
    for (const [h] of hidden) h.visible = false; // (some are shown again each frame by their owners)
    chase.done = depth >= CHASE.fall || T >= CHASE.most;
    return chase.done;
  }
  // the fog while falling (main.js's placeCamera calls it after its own)
  // d: how far the camera is from what it looks at
  function fog(f, background, d) {
    const k = chase.k, F = CHASE.fog;
    f.near = d * F.near; f.far = d + (k < 0.1 ? lerp(F.cloud, F.far, ease(k / 0.1)) : k > 0.8 ? lerp(F.far, F.end, ease((k - 0.8) / 0.2)) : F.far);
    f.color.copy(chase.fogC); background.copy(chase.fogC);
  }
  function stop() { for (const [h, was] of hidden) h.visible = was; hidden.length = 0; chase.on = false; group.visible = false; if (chase.K) chase.K.mesh.visible = false; mouth.shown = false; mouth.state = 'wait'; mouth.called = false; }
  return { CHASE, chase, mouth, keepIn, start, input, before, after, fog, stop, arena, mouthStep, group, kinds, get on() { return chase.on; }, stats: () => ({ fish: chase.eaten, of: chase.fish.length, secs: +chase.t.toFixed(2), food: chase.food, k: +chase.k.toFixed(3) }) };
}
