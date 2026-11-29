// The Mason at keeper size, in motion: the octopus of octopus.js (its 5.8 m form, the same model and rig, untouched) with what is his own hung
// on it here: the jar he wears over his head and mantle like a helmet, mouth down, his eyes under its front rim (and its three stages of cracks,
// and the shards it breaks into), the arms he reaches and bites with, the two column drums he holds up as shields, the shard he throws, the eyes
// that narrow. The fight (mason.js) says where he is and what he is about; this decides nothing. The garden's octopus (2.3 m) does not use this file.
//
// THE ANIMAL. The coconut or veined octopus, Amphioctopus marginatus, of shallow sandy and muddy bottoms in the Indo-West Pacific: it gathers
// coconut-shell halves and clam shells, carries them under its body stilt-walking on stiff arms, and when threatened sits in them or pulls two
// halves shut over itself (Finn, Tregenza and Norman 2009, "Defensive tool use in a coconut-carrying octopus", Current Biology 19; Wikipedia,
// "Coconut octopus"). Ours: a jar of the ruins for its shell, worn mouth down over the head with the eyes looking out under the rim; the look
// stays the day octopus's of octopus.js, darker and rosier as the Mason was already drawn. Taken from it:
//   how it finds things: by sight, from inside its shell (the eyes under the rim, and they narrow when it is struck: ours, as a tell that the
//     blow did nothing).
//   how it moves: on its arms over the bed, carrying its shell (the octopus's crawl, with the jar riding on it), and in a panic by jet.
//   how it hits, and afterwards: the arms reach out of the shell and grab (an octopus grabs prey with its arms and bites with its beak); a shell
//     taken from it leaves it bare, and it hurries for the next one (its whole defence is the shell: true; the run as the window to hit it: ours).
//   the shields: holding two shell halves up is the real animal's (above); column drums for halves, and throwing shards, are ours (the throw is
//     the gloomy octopus's of octopus.js: going dark first is its tell).
import * as THREE from 'three';
import { mesher, ringY, dim, tint, alive } from './kit.js';
import { octopusRig } from './octopus.js';
import { clamp, lerp, damp } from './geo.js';

const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const UP = new THREE.Vector3(0, 1, 0);

// Every measure of the props, in metres (the Mason's mantle is 0.8 m: OCTO.forms.mason)
export const MASONLOOK = {
  // the jar, mouth down: (height from the mouth, radius). Slim enough that a coil of eight segments lies round it (its room is 0.42: mason.js)
  jar: { prof: [[0, 0.43], [0.05, 0.46], [0.11, 0.41], [0.38, 0.47], [0.78, 0.5], [1.12, 0.44], [1.42, 0.3], [1.55, 0.27]], sides: 12, rim: 0.62, back: 0.08, tilt: 0.38, h: 1.55 },
  // rim: the mouth's height over the bed where he sits (just over his eyes); back: how far behind his crown its mouth's middle is; tilt: leaned back so its axis runs up his mantle and the eyes show under the front rim
  drum: { r: 0.5, h: 0.42, sides: 10 },
  shard: { r: 0.22 },
  out: 0.85, // half out for a bait: how far forward of the jar's mouth his crown comes
};

// ---------------------------------------------------------------- the pieces (flat-shaded, a colour at each corner; alpha 0 gives off light)
export function jarModel(pal) {
  const J = MASONLOOK.jar, m = mesher(), n = J.sides, clay = pal.clay, deep = dim(pal.clay, 0.82), band = pal.paint, inside = pal.clayIn;
  const outer = J.prof.map(([y, r]) => ringY(y, r, n)), inner = J.prof.slice(1, -1).map(([y, r]) => ringY(Math.max(0.02, y - 0.02), r - 0.045, n));
  m.skin(outer, (i, k) => (i === 3 || i === 4 ? (k % 2 ? band : dim(band, 0.85)) : i === 0 || i === 1 ? tint(clay, '#ffffff', 0.18) : (i + k) % 2 ? clay : deep)); // a painted band round the belly; the lip pale
  m.cap(outer[outer.length - 1], [0, 1, 0], deep, 0.02);
  m.skin([outer[0], inner[0]], dim(clay, 0.7)); // the lip's edge, into the mouth
  m.skin(inner, (i, k) => (k % 2 ? inside : dim(inside, 0.8))); // dark inside, seen up the mouth
  return m.geometry();
}
// the cracks of each stage: zig-zag lines on the jar's skin, pale (the raw clay under the glaze and paint shows: they read on the dark band too), a little off it; stage 1 two from the rim, stage 2 more and longer, stage 3 across the belly
export function crackModels(pal) {
  const J = MASONLOOK.jar, radius = (y) => { const P = J.prof; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return lerp(P[i - 1][1], P[i][1], t); } return P[P.length - 1][1]; };
  const on = (a, y, out = 0.012) => { const r = radius(y) + out; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
  const line = (m, pts, w, colour) => { for (let i = 0; i + 1 < pts.length; i++) { const [a0, y0] = pts[i], [a1, y1] = pts[i + 1], A = on(a0, y0), B = on(a1, y1), r = radius((y0 + y1) / 2), da = w / Math.max(0.2, r);
    const A2 = on(a0 + da, y0), B2 = on(a1 + da, y1); m.quad(A, B, B2, A2, colour); m.quad(A, A2, B2, B, colour); } };
  const crack = (m, a, y0, len, seed, w = 0.045) => { const pts = [[a, y0]]; let x = a, y = y0; for (let i = 0; i < 6; i++) { y += len / 6; x += (Math.sin(seed * 7.1 + i * 2.3) * 0.16); pts.push([x, y]); } line(m, pts, w, pal.crack);
    const j = Math.floor(2 + (seed % 3)), [ba, by] = pts[j]; line(m, [[ba, by], [ba + 0.22 * Math.sign(Math.sin(seed)), by + len * 0.18], [ba + 0.34 * Math.sign(Math.sin(seed)), by + len * 0.3]], w * 0.7, pal.crack); }; // with a branch
  const stages = [[[0.15, 0.04, 0.55, 1], [-0.65, 0.05, 0.45, 2]], [[0.15, 0.5, 0.45, 3], [2.3, 0.04, 0.7, 4], [-2.0, 0.05, 0.6, 5], [-0.65, 0.45, 0.5, 6]], [[1.1, 0.1, 1.1, 7], [3.4, 0.3, 0.9, 8], [-1.3, 0.6, 0.8, 9], [-2.8, 0.1, 1.2, 10], [0.6, 0.9, 0.5, 11]]];
  return stages.map((list, s) => { const m = mesher(); for (const [a, y, len, seed] of list) crack(m, a, y, len, seed, 0.06 + 0.015 * s); return m.geometry(); });
}
// the shards a jar breaks into: twelve curved patches of its skin, each made round its own middle (`at`: where that middle lies on the jar)
export function shardModels(pal) {
  const J = MASONLOOK.jar, out = [], rows = [[0, 0.38], [0.38, 0.78], [0.78, 1.12], [1.12, 1.55]];
  const r = (y) => { const P = J.prof; for (let i = 1; i < P.length; i++) if (y <= P[i][0]) { const t = (y - P[i - 1][0]) / (P[i][0] - P[i - 1][0]); return lerp(P[i - 1][1], P[i][1], t); } return 0.27; };
  rows.forEach(([y0, y1], ri) => { for (let k = 0; k < 3; k++) { const a0 = (k / 3) * Math.PI * 2 + ri * 0.7, a1 = a0 + (Math.PI * 2) / 3, m = mesher(), cy = (y0 + y1) / 2, ca = (a0 + a1) / 2, C = [Math.sin(ca) * r(cy), cy, Math.cos(ca) * r(cy)];
    const P = (a, y, d = 0) => [Math.sin(a) * (r(y) - d) - C[0], y - C[1], Math.cos(a) * (r(y) - d) - C[2]], steps = 3, colour = ri === 1 || ri === 2 ? pal.paint : pal.clay;
    for (let i = 0; i < steps; i++) { const aa = lerp(a0, a1, i / steps), ab = lerp(a0, a1, (i + 1) / steps), jag = 0.06 * Math.sin(i * 3.1 + ri);
      m.quad(P(aa, y0 + jag), P(ab, y0 - jag), P(ab, y1 + jag), P(aa, y1 - jag), i % 2 ? colour : dim(colour, 0.88)); m.quad(P(aa, y0 + jag, 0.04), P(aa, y1 - jag, 0.04), P(ab, y1 + jag, 0.04), P(ab, y0 - jag, 0.04), pal.clayIn); }
    out.push({ geo: m.geometry(), at: new THREE.Vector3(...C) }); } });
  return out;
}
export function drumModel(pal) { // a column drum, fluted, its axis up
  const D = MASONLOOK.drum, m = mesher(), stone = pal.drum, lo = ringY(0, D.r, D.sides, { star: 0.92 }), hi = ringY(D.h, D.r * 0.97, D.sides, { star: 0.92 });
  m.skin([lo, hi], (i, k) => (k % 2 ? stone : dim(stone, 0.86))).cap(hi, [0, 1, 0], tint(stone, '#ffffff', 0.15)).cap(lo, [0, -1, 0], dim(stone, 0.7));
  return m.geometry();
}
export function thrownModel(pal) { // the shard he throws: a jagged flake of jar
  const m = mesher(), R = MASONLOOK.shard.r, P = [[0, 0.02, R], [R * 0.9, -0.02, R * 0.2], [R * 0.5, 0.03, -R * 0.8], [-R * 0.6, -0.01, -R * 0.6], [-R * 0.9, 0.02, R * 0.3]];
  for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length]; m.tri([0, 0.07, 0], a, b, i % 2 ? pal.paint : pal.clay); m.tri([0, -0.05, 0], b, a, pal.clayIn); }
  return m.geometry();
}

// ---------------------------------------------------------------- the rig
// a: the creature as npc.js makes it (its body the octopus's head and mantle). Returns the rig; a.object is the animal and all it carries.
export function masonRig(a, pal) {
  const octo = octopusRig(a, pal, 'mason'), wrap = a.object, group = wrap.children[0], L = MASONLOOK;
  const propMat = alive(new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: THREE.DoubleSide })); a.owned.push(propMat);
  const crackMat = new THREE.MeshLambertMaterial({ color: pal.crack, emissive: pal.crackLit, emissiveIntensity: 0, side: THREE.DoubleSide, flatShading: true, transparent: true, opacity: 0 }); a.owned.push(crackMat);
  const geo = (g) => { a.owned.push(g); return g; };
  const jarGeo = geo(jarModel(pal)), drumGeo = geo(drumModel(pal)), thrownGeo = geo(thrownModel(pal)), cracks = crackModels(pal).map(geo), shards = shardModels(pal);
  for (const s of shards) a.owned.push(s.geo);
  const mesh = (g, m = propMat) => { const o = new THREE.Mesh(g, m); o.castShadow = true; o.receiveShadow = true; return o; };
  // the jar he wears: a pivot at its mouth's middle, the jar hung mouth down from it, the cracks on it
  const jar = new THREE.Group(); jar.name = 'mason-jar'; jar.rotation.order = 'YXZ'; wrap.add(jar);
  const jarBody = mesh(jarGeo); jar.add(jarBody);
  const crackMeshes = cracks.map((g) => { const o = new THREE.Mesh(g, crackMat); o.visible = false; o.renderOrder = 1; jar.add(o); return o; });
  // the shards when it breaks: flying, then lying where they fell (in the parent's space)
  const flying = shards.map((s) => { const o = mesh(s.geo); o.visible = false; wrap.add(o); return { o, at: s.at, vel: new THREE.Vector3(), spin: new THREE.Vector3(), lying: false }; });
  // a jar knocked off him whole, rolling aside and lying on its side
  const loose = mesh(jarGeo); loose.visible = false; loose.rotation.order = 'YXZ'; wrap.add(loose); const looseS = { vel: new THREE.Vector3(), roll: 0, yaw: 0, on: false };
  // the two shields, and the shard he throws (held, then flying)
  const shields = [mesh(drumGeo), mesh(drumGeo)]; for (const s of shields) { s.visible = false; wrap.add(s); }
  const dropped = []; // shields let fall: lying on the bed
  const held = mesh(thrownGeo); held.visible = false; wrap.add(held); const shot = mesh(thrownGeo); shot.visible = false; wrap.add(shot);
  let triangles = octo.triangles + (jarGeo.attributes.position.count + cracks.reduce((n, g) => n + g.attributes.position.count, 0) + 2 * drumGeo.attributes.position.count + 2 * thrownGeo.attributes.position.count) / 3 + shards.reduce((n, s) => n + s.geo.attributes.position.count / 3, 0);

  const p = { t: 0, armour: 'jar', stage: 0, crackShow: [0, 0, 0], ring: 0, narrow: 0, out: 0, shieldK: [0, 0], don: 0, wasArmour: 'jar', seat: new THREE.Vector3() };
  const V = new THREE.Vector3(), V2 = new THREE.Vector3(), M = new THREE.Vector3(), E = new THREE.Vector3(), R0 = new THREE.Vector3(), FWD = new THREE.Vector3(), LEFT = new THREE.Vector3();
  let ground = () => 0;

  // an arm's still-water shape bent toward a curve: from its root R through M to E, the arm's length along it; w how much
  const bez = (R, Mi, Ei, t, out) => { const u = 1 - t; return out.set(u * u * R.x + 2 * u * t * Mi.x + t * t * Ei.x, u * u * R.y + 2 * u * t * Mi.y + t * t * Ei.y, u * u * R.z + 2 * u * t * Mi.z + t * t * Ei.z); };
  function bend(arm, pts, Mi, Ei, w) { if (w <= 0) return; R0.copy(pts[0]); const n = pts.length - 1; for (let j = 1; j <= n; j++) { const t = arm.cuts[j] / arm.long; bez(R0, Mi, Ei, t, V); pts[j].lerp(V, clamp(w, 0, 1)); } }
  const drawn = (arm, f) => { const st = arm.st, j = Math.min(st.n, Math.round(f * st.n)); return st.joints[j]; }; // a point of the arm as it was drawn last (the parent's space)

  let S = {}; // what the owner said this frame
  function shape(arm, pts) {
    const i = arm.def.i, sz = octo.form.ml, len = arm.long * sz;
    // an arm that reaches for a part of the body: up and cocked toward it for the tell, then out to it, then back
    if (S.arm && S.arm.i === i && S.arm.at) { const A = S.arm, T = A.at; R0.copy(pts[0]); V2.subVectors(T, R0); const d = V2.length(); V2.normalize();
      if (A.phase === 'tell') { const k = ease(A.k / 0.35); E.copy(R0).addScaledVector(V2, Math.min(d, len) * 0.35).addScaledVector(UP, 1.9); M.copy(R0).addScaledVector(UP, 1.2).addScaledVector(V2, 0.2); bend(arm, pts, M, E, k); // raised high, its tip toward the part it will take
        const T2 = E.clone().lerp(T, 0.25); pts[pts.length - 1].lerp(T2, 0.6 * k); }
      else if (A.phase === 'strike') { E.copy(R0).addScaledVector(V2, Math.min(d, len * 0.97)); M.lerpVectors(R0, E, 0.5).addScaledVector(UP, 0.35); bend(arm, pts, M, E, 1); }
      else { const k = 1 - ease(A.k); E.copy(R0).addScaledVector(V2, Math.min(d, len * 0.9)); M.lerpVectors(R0, E, 0.5).addScaledVector(UP, 0.5); bend(arm, pts, M, E, k); } }
    // the shields: arms L2 and R2 hold a drum each up before him
    if ((i === 1 || i === 6) && p.shieldK[i === 1 ? 0 : 1] > 0.01) { const s = i === 1 ? 1 : -1, k = p.shieldK[i === 1 ? 0 : 1];
      E.copy(p.seat).addScaledVector(FWD, 1.05).addScaledVector(LEFT, s * 0.85); E.y = ground(E.x, E.z) + 1.05; M.copy(pts[0]).addScaledVector(UP, 0.8).addScaledVector(LEFT, s * 0.5); bend(arm, pts, M, E, k); }
    // the throw: L1 swung up and back over the head with the shard, the tell, and then flung forward
    if (i === 0 && S.wind) { const k = S.wind.k; E.copy(p.seat).addScaledVector(UP, 2.3).addScaledVector(FWD, -0.9 + 1.4 * ease((k - 0.92) / 0.08)).addScaledVector(LEFT, 0.5); M.copy(pts[0]).addScaledVector(UP, 1.3); bend(arm, pts, M, E, ease(k / 0.3)); }
    // a jar coming onto him: the two front arms up to it
    if ((i === 0 || i === 7) && S.don) { const D = S.don; E.set(D.x, ground(D.x, D.z) + 0.6, D.z).lerp(V.copy(p.seat).addScaledVector(UP, 1.4), ease(D.k)); M.copy(pts[0]).addScaledVector(UP, 0.7); bend(arm, pts, M, E, 1 - ease((D.k - 0.75) / 0.25)); }
    // beaten: every arm laid out flat and straight on the bed
    if (S.mood === 'down') { R0.copy(pts[0]); V2.copy(arm.out).applyAxisAngle(UP, group.rotation.y); E.copy(R0).addScaledVector(V2, len * 0.9); E.y = ground(E.x, E.z) + 0.05; M.lerpVectors(R0, E, 0.4); M.y = ground(M.x, M.z) + 0.1; bend(arm, pts, M, E, clamp(p.downK, 0, 1)); }
  }

  // s: { x, z, yaw, ground, watch, mood ('sit', 'crawl', 'jet', 'reel', 'down', 'settled'), armour ('jar', 'shields', 'none'), squeeze (0 to 1), stage (0 to 3),
  //      out (0 to 1, half out for a bait), shields (how many held), arm ({ i, phase: 'tell' | 'strike' | 'back', k, at }), wind ({ k }), shot (a point, the
  //      flying shard), narrow (0 to 1), skin, broke (the jar broke this frame), knocked (the jar was knocked off him whole this frame), don ({ x, z, k, kind }) }
  function update(dt, s) {
    S = s; p.t += dt; ground = s.ground || (() => 0);
    const yaw = s.yaw || 0, bed = ground(s.x, s.z); FWD.set(Math.sin(yaw), 0, Math.cos(yaw)); LEFT.set(Math.cos(yaw), 0, -Math.sin(yaw)); p.seat.set(s.x, bed, s.z);
    const armour = s.armour || 'none', out = p.out = damp(p.out, s.out || 0, 6, dt);
    // the body: in the jar he is held up under it on his arms; half out he comes forward from under the rim; bare, he is the octopus as it is
    const mood = s.mood === 'jet' ? 'jet' : s.mood === 'down' ? 'hide' : s.mood === 'settled' ? 'den' : s.mood === 'reel' ? 'den' : 'crawl';
    const ox = s.x + FWD.x * out * L.out, oz = s.z + FWD.z * out * L.out;
    let skin = s.skin || '';
    if (s.wind) skin = s.wind.k > 0.12 ? 'dark' : skin;
    if (!skin && armour === 'none' && (s.mood === 'crawl' || s.mood === 'jet')) skin = 'blanched'; // bare, he panics: pale with dark rings round the eyes
    if (s.mood === 'down') skin = 'pale';
    p.downK = s.mood === 'down' ? Math.min(1, (p.downK || 0) + dt * 0.8) : 0;
    octo.update(dt, { x: ox, z: oz, y: s.mood === 'jet' ? bed + 1.3 : undefined, yaw, mood, k: 0, ground, watch: s.watch || null, skin, shape });
    // the eyes narrow (struck through the jar, or squeezed): the lids are the eye squashed along its up
    p.narrow = damp(p.narrow, s.narrow || 0, 10, dt); for (const e of octo.eyes) e.e.scale.set(1, 1 - 0.62 * p.narrow, 1);
    // the jar he wears
    if (p.wasArmour === 'jar' && armour !== 'jar') { if (s.knocked) knockOff(yaw); else if (s.broke) shatter(); }
    p.wasArmour = armour;
    const donning = !!(s.don && s.don.kind === 'jar'); // (booleans: three.js hides only what is `false`)
    jar.visible = armour === 'jar' || donning;
    p.ring = Math.max(0, p.ring - dt * 1.6); if (s.rung) p.ring = 1;
    if (jar.visible) { const k = donning ? ease(s.don.k) : 1, lift = L.jar.rim + 0.08 * Math.sin(p.t * 1.7) * 0.2;
      V.set(s.x, bed + lift, s.z).addScaledVector(FWD, -L.jar.back); if (donning) { V2.set(s.don.x, ground(s.don.x, s.don.z) + L.jar.h, s.don.z); const arc = Math.sin(Math.PI * k) * 1.6; V.lerpVectors(V2, V, k); V.y += arc; }
      jar.position.copy(V); jar.rotation.set(-(L.jar.tilt + 0.42 * out) + p.ring * 0.05 * Math.sin(p.t * 38) + (donning ? Math.PI * (1 - k) : 0), yaw, p.ring * 0.04 * Math.cos(p.t * 31)); // (a ram rings it: it shivers, and nothing more)
      for (let i = 0; i < 3; i++) { const want = (s.stage || 0) > i && !donning ? 1 : 0; p.crackShow[i] = damp(p.crackShow[i], want, 5, dt); const o = crackMeshes[i]; o.visible = p.crackShow[i] > 0.02; }
      crackMat.opacity = Math.max(...p.crackShow); crackMat.emissiveIntensity = 0.25 * clamp(s.squeeze || 0, 0, 1); } // (a faint warm light in the cracks as it is squeezed: it comes up and goes, never pulses)
    // the shields
    const want = armour === 'shields' ? s.shields ?? 2 : 0;
    for (let i = 0; i < 2; i++) { const on = i < want || !!(s.don && s.don.kind === 'drums' && s.don.k > 0.6); p.shieldK[i] = damp(p.shieldK[i], on ? 1 : 0, on ? 5 : 30, dt);
      if (!on && shields[i].visible && p.shieldK[i] < 0.5) letFall(i);
      const arm = octo.arms[i === 0 ? 1 : 6], sh = shields[i]; sh.visible = !!on && p.shieldK[i] > 0.05; if (sh.visible) { sh.position.copy(drawn(arm, 0.62)); sh.rotation.set(Math.PI / 2, yaw, 0, 'YXZ'); sh.position.addScaledVector(FWD, 0.15); } }
    if (s.don && s.don.kind === 'drums' && s.don.k <= 0.6) for (let i = 0; i < 2; i++) { const sh = shields[i]; sh.visible = true; sh.position.set(s.don.x + (i ? 0.1 : 0), ground(s.don.x, s.don.z) + i * L.drum.h, s.don.z).lerp(V.copy(p.seat).addScaledVector(UP, 1).addScaledVector(LEFT, i ? -0.85 : 0.85), ease(s.don.k / 0.6)); sh.rotation.set(Math.PI / 2 * ease(s.don.k / 0.6), yaw, 0, 'YXZ'); }
    // the shard: held up in the throwing arm through the wind-up, then where the fight says it is
    held.visible = !!s.wind; if (s.wind) { held.position.copy(drawn(octo.arms[0], 1)); held.rotation.set(p.t * 2, p.t * 3, 0); held.scale.setScalar(1.6); }
    shot.visible = !!s.shot; if (s.shot) { shot.position.copy(s.shot); shot.rotation.set(p.t * 9, p.t * 7, 0); shot.scale.setScalar(1.6); }
    stepLoose(dt);
  }
  function shatter() { // the jar flies apart, the pieces out and down, and they lie on the bed
    jar.updateMatrixWorld(true); const W = jar.matrix; for (const f of flying) { const at = f.at.clone().applyMatrix4(W); f.o.position.copy(at); f.o.quaternion.copy(jar.quaternion);
      f.vel.subVectors(at, V.set(jar.position.x, at.y - 0.3, jar.position.z)).setLength(2.5 + Math.random() * 2.5); f.vel.y += 2 + Math.random() * 2; f.spin.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4); f.lying = false; f.o.visible = true; } }
  function knockOff(yaw) { loose.visible = true; looseS.on = true; loose.position.copy(jar.position); loose.quaternion.copy(jar.quaternion); looseS.vel.set(-Math.sin(yaw) * 2.4, 1.6, -Math.cos(yaw) * 2.4); looseS.yaw = yaw; looseS.roll = 0; }
  function letFall(i) { const o = shields[i].clone(); o.visible = true; wrap.add(o); dropped.push({ o, vel: new THREE.Vector3((Math.random() - 0.5) * 1.5, 0.5, (Math.random() - 0.5) * 1.5), lying: false }); shields[i].visible = false; }
  function stepLoose(dt) {
    for (const f of flying) { if (!f.o.visible || f.lying) continue; f.vel.y -= 7 * dt; f.vel.multiplyScalar(Math.exp(-1.2 * dt)); f.o.position.addScaledVector(f.vel, dt); f.o.rotation.x += f.spin.x * dt; f.o.rotation.y += f.spin.y * dt; f.o.rotation.z += f.spin.z * dt;
      const b = ground(f.o.position.x, f.o.position.z) + 0.04; if (f.o.position.y < b) { f.o.position.y = b; f.lying = true; f.o.rotation.x = Math.round(f.o.rotation.x / Math.PI) * Math.PI + 0.15; f.o.rotation.z = 0.1; } }
    if (looseS.on) { looseS.vel.y -= 6 * dt; looseS.vel.multiplyScalar(Math.exp(-1.5 * dt)); loose.position.addScaledVector(looseS.vel, dt); const b = ground(loose.position.x, loose.position.z) + 0.5; looseS.roll = Math.min(Math.PI / 2, looseS.roll + dt * 3);
      loose.rotation.set(looseS.roll, looseS.yaw + 1.2, 0); if (loose.position.y < b) { loose.position.y = b; looseS.vel.multiplyScalar(0.3); looseS.vel.y = 0; } }
    for (const d of dropped) { if (d.lying) continue; d.vel.y -= 7 * dt; d.o.position.addScaledVector(d.vel, dt); const b = ground(d.o.position.x, d.o.position.z); if (d.o.position.y < b) { d.o.position.y = b; d.o.rotation.set(0, d.o.rotation.y, 0); d.lying = true; } }
  }
  // what is left lying from an earlier break (shards, a jar knocked off, shields let fall): taken away, for a new fight
  function tidy() { for (const f of flying) { f.o.visible = false; f.lying = false; } loose.visible = false; looseS.on = false; for (const d of dropped) { wrap.remove(d.o); } dropped.length = 0; }

  // ---- on the stand in the library: each pose played over and over
  const stand = { time: 0, id: null, loop: -1 };
  function show(dt, state, speed, lift = 1, skin = '') {
    const id = state.id; if (stand.id !== id) { stand.id = id; stand.time = 0; stand.loop = -1; tidy(); p.shieldK = [0, 0]; for (const sh of shields) sh.visible = false; }
    stand.time += dt; const t = stand.time, bed = () => -lift, wat = rig.watch || new THREE.Vector3(0, 1.4 - lift, 8);
    const s = { x: 0, z: 0, yaw: 0.12 * Math.sin(t * 0.2), ground: bed, watch: wat, mood: 'sit', armour: 'jar', stage: 0, squeeze: 0, skin };
    if (id === 'bounce') { const k = t % 3; s.rung = k < dt * 1.5; s.narrow = k < 2.4 ? 1 : 0; }
    else if (id === 'reach') { const k = t % 3.2; s.arm = { i: 1, at: new THREE.Vector3(1.4, 1.5 - lift, 2.2), phase: k < 2.2 ? 'tell' : k < 2.4 ? 'strike' : 'back', k: k < 2.2 ? Math.min(1, k / 0.8) : k < 2.4 ? (k - 2.2) / 0.2 : Math.min(1, (k - 2.4) / 0.6) }; } // (the tell held longer than in the fight, to be looked at)
    else if (id === 'crack1' || id === 'crack2' || id === 'crack3') { s.stage = +id.slice(-1); s.squeeze = s.stage / 3; s.narrow = 0.5; }
    else if (id === 'break') { const n = Math.floor(t / 4); if (n !== stand.loop) { stand.loop = n; tidy(); p.wasArmour = 'jar'; } const k = t % 4; s.stage = 3; s.armour = k < 1.2 ? 'jar' : 'none'; s.broke = k >= 1.2; s.mood = k < 1.2 ? 'sit' : 'reel'; }
    else if (id === 'naked') { s.armour = 'none'; s.mood = 'crawl'; }
    else if (id === 'jet') { s.armour = 'none'; s.mood = 'jet'; }
    else if (id === 'half') { s.out = 1; s.arm = { i: 0, at: new THREE.Vector3(0, 0.3 - lift, 3.2), phase: 'strike', k: 1 }; }
    else if (id === 'shields') { s.armour = 'shields'; s.shields = 2; }
    else if (id === 'throw') { s.armour = 'shields'; s.shields = 2; const k = t % 3.2; if (k < 2.2) s.wind = { k: Math.min(0.99, k / 1.1) }; else { const f = (k - 2.2) / 1; s.shot = new THREE.Vector3(0.5, 2.3 - lift - f * 1.2, 0.5 + f * 9); } }
    else if (id === 'down') { s.armour = 'none'; s.mood = 'down'; }
    else if (id === 'settled') { s.mood = 'settled'; s.narrow = 0.35; }
    if (s.armour === 'jar') p.wasArmour = 'jar';
    // the library's treadmill is the octopus's own; the Mason's moves are shown standing
    update(dt, s);
  }

  const rig = { update, show, octo, jar, shields, triangles, form: octo.form, tidy, get watch() { return octo.watch; }, set watch(v) { octo.watch = v; },
    eyes: octo.eyes, pose: p, solidsJar() { jar.updateMatrixWorld(true); return jar; } };
  a.rig = rig;
  return rig;
}

export const MASON_STATES = [
  { id: 'jar', name: 'In his jar, only his eyes showing', speed: 0 }, { id: 'bounce', name: 'A ram rings the jar: it shivers, his eyes narrow', speed: 0 },
  { id: 'reach', name: 'An arm told (raised, its tip toward you), then it strikes', speed: 0 },
  { id: 'crack1', name: 'The jar cracked, one stage', speed: 0 }, { id: 'crack2', name: 'Cracked, two stages', speed: 0 }, { id: 'crack3', name: 'Cracked, three: about to break', speed: 0 },
  { id: 'break', name: 'The jar breaks', speed: 0 }, { id: 'naked', name: 'Naked: crawling for the next shell, pale', speed: 0 }, { id: 'jet', name: 'Naked: jetting for it', speed: 0 },
  { id: 'half', name: 'Half out of the jar for a shed tail', speed: 0 }, { id: 'shields', name: 'Two drums held up as shields', speed: 0 },
  { id: 'throw', name: 'Going dark, and throwing a shard', speed: 0 }, { id: 'down', name: 'Beaten: laid out flat and pale', speed: 0 }, { id: 'settled', name: 'Bribed: settled in his den', speed: 0 },
];
