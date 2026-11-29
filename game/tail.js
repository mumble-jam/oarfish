// The tail that comes off and grows back: the picture of the oarfish's length changing. None of it is a rule.
// The real oarfish sheds its tail: nearly every large one carries a healed stump, some have lost it more than once (that is read from the
// stumps: nobody has seen it happen), and it never grows back. In the game it does, because growing is how the fish gets longer.
//
// What main.js still decides, exactly as before: how many segments a thing costs, that the loss comes off the tail end (a saw cuts where it
// crossed, which is the same thing: everything behind the cut), how long the fish cannot be hurt again (`run.safe`), what a bait does, what
// growing costs. The count changes at the same instant it did; this file only makes the picture follow it, within about a second.
//   - What is lost leaves as one piece cut from the fish's own body at the joint (`cut`): its skin, colours, fin, spots, tail tip and any shell
//     that rode on it, built by `buildOarfish` with `from` and posed where the tail was. It curls and writhes as it drifts and sinks, and it is
//     drawn on the loose piece the dive already keeps (`foes.spawnPiece`): a bite's piece goes the way debris goes, a shed one is the bait.
//   - The body is left ending in a stump (`end: 'stump'`) shaped by what made it (`wound`), with a pale wound that closes into a smooth dome.
//   - Growth buds from the end: each new segment swells out of it over `bud.time`, pale, and takes its colour (`fresh`). It is drawn in the
//     shader of the fish's own materials, so the bones, the joints and everything the game judges by are the full length at once.
//   - The tip: `TAIL.tip`. 'regrow': the stump is how the fish looks while it is owed length (fry.js: the gap between it and the fish it would be
//     had it never been hurt, `run.debt.whole`). Once nothing is owed (young fry, a cleaning station, food) the tip grows back, budding last; a
//     length spent on purpose (a shed tail, the rift's toll) is not owed, so there the tip buds back from the stump at once. Shells are not
//     touched: one that went with a piece is gone, and the gap it left stays. 'stump': the stump stays for the dive, and new segments grow behind it.
//   - A hit: a flinch runs both ways along the body from the joint, the crest flares, the head recoils, and the kind of hit leaves its mark.
//   - The time after a hit in which nothing can hurt it (`run.safe`) is shown by the body gone a shade paler with a soft sheen and the fresh
//     wound glowing, fading out with the last of that time. Nothing blinks.
import * as THREE from 'three';
import { buildOarfish, PALETTE } from './oarfish.js';
import { clamp, glowTexture } from './geo.js';
import { FEEL } from './feel.js';

export const TAIL = {
  tip: 'regrow', // 'regrow' (the tip buds back, last, once nothing is owed: run.debt in fry.js) or 'stump' (the stump stays for the dive)
  blunt: 0.9, // with the stump kept, the body's end is never further than this down the taper: it stays a stump however long the fish grows
  bud: { time: 1.0, gap: 0.2, span: 0.4, thin: 0.3 }, // each new segment swells over `time`; the next starts `gap` later, closer when there are many (all of them under way within `span`); `thin`: how thick a bud starts
  pale: { fade: 3.2 }, // a new segment is pale, and takes its colour over this many seconds after it has grown
  heal: 7, // seconds for a wound to close into a smooth stump
  flinch: { amp: 0.42, speed: 13, width: 1.5, decay: 3.2, life: 1.1 }, // a bump that runs both ways along the body from where it was hit (joints a second, joints wide)
  recoil: 0.26, flare: 1, // the head thrown back (radians), the crest standing up and lighting
  sting: { width: 1.6, fade: 4.5 }, // a sting's pale band: joints either side of where it touched, and how long it takes to fade
  crush: { bend: 0.32, hold: 0.35, time: 1.3, bones: 3 }, // a crushing blow leaves the last bones bent (radians each), held, then easing back
  piece: { curl: 0.36, writhe: 0.55, writheFor: 2.6, spin: 0.3 }, // what has come off curls (radians a bone), writhes for a while, and turns slowly
  safe: { pale: 0.3, sheen: 0.55, wound: 0.7, fade: 0.35 }, // the sign that it cannot be hurt: how much paler, how bright the sheen and the wound; it fades out over the last `fade` seconds
  tones: { wound: '#ea7f91', pale: '#f5ece4', sheen: '#fff1e6' },
  // the kinds of hit the game tells apart (the fourth word of `game.bite`, and for a keeper which keeper it is) and the mark each leaves
  marks: { biter: 'torn', angler: 'torn', leech: 'torn', hook: 'torn', sum: 'torn', lamplighter: 'torn', mine: 'sting', sting: 'sting', shearer: 'clean', keeper: 'crush', mason: 'torn', warden: 'crush', shed: 'clean', toll: 'clean', bite: 'torn', cut: 'clean', crush: 'crush' },
};
const SEGM = 0.78 * 0.4; // one segment, in metres (oarfish.js: SEG at scale 0.4)
const BUDS = 8, FRESH = 8, BANDS = 4;
const ease = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), AZ = new THREE.Vector3(0, 0, 1);
const m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), v1 = new THREE.Vector3();

// api: { scene, rig, mats (the fish's materials), kit () => the shell kit, foes () => the band's foes, world () => the band's world, whole () => the length the
// fish would be had it never been hurt (run.debt.whole: what is owed is that less the length it is), safe () => seconds it cannot be hurt for, shown or not }
export function createTail(api) {
  const { scene, rig, mats } = api;
  const S = { t: 0, built: 0, stumped: false, W: 0, wound: 'clean', heal: 1, buds: [], fresh: [], flinch: [], bands: [], crush: null, flare: 0, flareT: 9, recoil: 9, safe: 0, pieces: [], flash: null };

  // ---- the shader: buds, paleness, the stump healing, the sting's band, the crest's flare and the calm sign, laid over the fish's own materials
  const U = {
    uTailA: { value: new THREE.Vector4(1e4, 0, TAIL.bud.thin, SEGM) }, // x: segments drawn whole, y: buds under way, z: a bud's first thickness, w: a segment's length
    uTailG: { value: new Array(BUDS).fill(1) }, // how far each bud has grown
    uFresh: { value: Array.from({ length: FRESH }, () => new THREE.Vector2(0, 0)) }, // (segment, how pale)
    uTailK: { value: new THREE.Vector4(1, 0, 10, 0) }, // x: healed, y: crest flare, z: segments built
    uTailF: { value: new THREE.Vector4(0, 0, 0, 0) }, // x: the calm sign
    uBand: { value: Array.from({ length: BANDS }, () => new THREE.Vector3(0, 1, 0)) }, // (where, half-width, how strong), in segments from the neck
    uTailH: { value: new THREE.Vector4(0, 0, 1, 0) }, // the bitten segment's flash (feel.js, FEEL.bite.flash): x where (segments from the neck), y how bright, z half-width
    uTailFlashC: { value: new THREE.Color(FEEL.bite.flash.tone) },
    uTailWound: { value: new THREE.Color(TAIL.tones.wound) }, uTailPaleC: { value: new THREE.Color(TAIL.tones.pale) }, uTailSheen: { value: new THREE.Color(TAIL.tones.sheen) },
  };
  function shade(sh) {
    form(sh);
    sh.fragmentShader = `uniform vec4 uTailK;\nuniform vec4 uTailF;\nuniform vec4 uTailH;\nuniform vec3 uTailFlashC;\nuniform vec3 uBand[${BANDS}];\nuniform vec3 uTailWound;\nuniform vec3 uTailPaleC;\nuniform vec3 uTailSheen;\nvarying float vTailS;\nvarying float vTailPart;\nvarying float vTailPale;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  float tW = (vTailPart > 1.5 && vTailPart < 2.5) ? 1.0 - uTailK.x : 0.0; // the wound, until it heals
  float tB = 0.0; for (int i = 0; i < ${BANDS}; i++) { vec3 b = uBand[i]; if (b.z > 0.0) tB = max(tB, b.z * (1.0 - smoothstep(b.y * 0.55, b.y, abs(vTailS - b.x)))); }
  diffuseColor.rgb = mix(diffuseColor.rgb, uTailWound, tW * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, uTailPaleC, max(vTailPale * 0.75, tB * 0.72));
  diffuseColor.rgb = mix(diffuseColor.rgb, uTailPaleC, uTailF.x * ${TAIL.safe.pale.toFixed(2)});
  float tRim = 1.0 - abs(dot(normalize(normal), normalize(vViewPosition)));
  totalEmissiveRadiance += uTailSheen * uTailF.x * ${TAIL.safe.sheen.toFixed(2)} * (0.25 + 0.75 * tRim * tRim);
  totalEmissiveRadiance += uTailWound * tW * (0.15 + ${TAIL.safe.wound.toFixed(2)} * uTailF.x);
  if (vTailPart > 0.5 && vTailPart < 1.5) totalEmissiveRadiance += vec3(1.0, 0.45, 0.55) * uTailK.y * 0.6;
  float tH = uTailH.y * (1.0 - smoothstep(uTailH.z * 0.35, uTailH.z, abs(vTailS - uTailH.x))); // a bite's flash where it landed
  diffuseColor.rgb = mix(diffuseColor.rgb, uTailFlashC, tH * 0.55); totalEmissiveRadiance += uTailFlashC * tH * 0.9;`)}`;
  }
  // the shape alone (buds, the stump closing, the crest's flare), for the twins drawn with the fish (the pink ghost behind things, the skeleton, the wire), so they keep its outline
  function form(sh) {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = `attribute float part;\nattribute vec3 healTo;\nuniform vec4 uTailA;\nuniform float uTailG[${BUDS}];\nuniform vec2 uFresh[${FRESH}];\nuniform vec4 uTailK;\nvarying float vTailS;\nvarying float vTailPart;\nvarying float vTailPale;\n${sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
  if (part > 1.5 && part < 2.5) transformed += healTo * uTailK.x; // a stump's cap closing into a dome
  vTailPart = part;
  float tS = -transformed.z / uTailA.w; // segments from the neck
  vTailS = tS;
  float tPale = 0.0;
  for (int i = 0; i < ${FRESH}; i++) { vec2 f = uFresh[i]; if (f.y <= 0.0) continue;
    float lo = smoothstep(f.x - 1.1, f.x - 0.9, tS), hi = f.x >= uTailK.z - 0.5 ? 1.0 : 1.0 - smoothstep(f.x - 0.1, f.x + 0.1, tS);
    tPale = max(tPale, f.y * lo * hi); }
  vTailPale = tPale;
  if (tS > uTailA.x && uTailA.y > 0.5) { // the buds: each segment past the last whole one drawn as long and as thick as it has grown
    float rem = tS - uTailA.x, zz = uTailA.x, g = 1.0, prev = 1.0, fr = 0.0;
    for (int i = 0; i < ${BUDS}; i++) {
      if (float(i) >= uTailA.y) break;
      prev = i == 0 ? 1.0 : mix(uTailA.z, 1.0, g);
      g = uTailG[i];
      if (rem <= 1.0 || float(i) >= uTailA.y - 1.0) { zz += rem * g; fr = rem; break; }
      zz += g; rem -= 1.0;
    }
    transformed.z = -zz * uTailA.w;
    transformed.xy *= mix(prev, mix(uTailA.z, 1.0, g), smoothstep(0.0, 0.45, fr));
  }
  if (part > 0.5 && part < 1.5) { vec3 o = vec3(0.0, 0.22, 0.05); transformed = o + (transformed - o) * vec3(1.0 + 0.2 * uTailK.y, 1.0 + 0.4 * uTailK.y, 1.0 + 0.25 * uTailK.y); } // the crest flares`)}`;
  }

  // ---- the pieces' own materials: the fish's colours, and the cut at a piece's front pale. (Not the fish's: those carry the body's buds.)
  const pieceMats = {};
  for (const name of Object.keys(PALETTE)) {
    const m = new THREE.MeshStandardMaterial({ color: PALETTE[name], roughness: 0.92, metalness: 0, flatShading: true });
    m.name = name;
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTailWound = U.uTailWound;
      sh.vertexShader = `attribute float part;\nvarying float vTailPart;\n${sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vTailPart = part;')}`;
      sh.fragmentShader = `uniform vec3 uTailWound;\nvarying float vTailPart;\n${sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  if (vTailPart > 4.5) { diffuseColor.rgb = mix(diffuseColor.rgb, uTailWound, 0.85); totalEmissiveRadiance += uTailWound * 0.15; }')}`;
    };
    pieceMats[name] = m;
  }
  const HIDE = new THREE.MeshBasicMaterial({ visible: false }); // the loose piece's own small model, which this one replaces
  // the bait's glint (feel.js, FEEL.shed.glint): a small light that runs down the piece from the cut to the tip, now and then, while it is bait
  let glintMat = null;
  const glintSprite = () => { glintMat ??= new THREE.SpriteMaterial({ map: glowTexture(), color: FEEL.shed.glint.tone, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, transparent: true });
    const g = new THREE.Sprite(glintMat); g.scale.setScalar(0); g.renderOrder = 3; g.frustumCulled = false; scene.add(g); return g; };

  // ---- what the next build of the fish is: called by main.js's buildFish with the length it is building
  function build(n) {
    if (S.built && n > S.built) bud(S.built, n);
    else if (n < S.built) { S.buds = S.buds.filter((b) => b.i <= n); S.fresh = S.fresh.filter((b) => b.i <= n); }
    if (S.stumped && TAIL.tip === 'regrow' && n >= api.whole()) { // nothing owed: the tip, budding last (with no new length, the last segment buds again from the stump, as the tip)
      S.stumped = false; if (n <= S.built && n > 1) bud(n - 1, n); }
    S.built = n;
    if (!S.stumped) { S.W = n; return { whole: n, end: 'tip' }; }
    S.W = TAIL.tip === 'regrow' ? Math.max(S.W, n) : Math.max(S.W, Math.ceil(n / TAIL.blunt));
    return { whole: S.W, end: 'stump', wound: S.wound };
  }
  function bud(from, to) {
    const n = to - from, gap = Math.min(TAIL.bud.gap, TAIL.bud.span / Math.max(1, n - 1));
    for (let k = 0; k < n; k++) { const b = { i: from + 1 + k, t0: S.t + k * gap }; S.buds.push(b); S.fresh.push({ ...b }); }
    while (S.buds.length > BUDS) S.buds.shift(); // (more than eight at once: the oldest is drawn whole)
    while (S.fresh.length > FRESH) S.fresh.shift();
  }

  // ---- a loss. n segments off the tail end, at the joint rig.spine.length - n; `how` the mark; `entry` the loose piece the dive keeps for it
  // (the bait, for a shed), or none, and one is made as debris. riders: the shells that rode on what is lost. Call it before the fish is rebuilt.
  function cut(n, how, entry = null, riders = []) {
    const N = rig.spine.length, M = N - n;
    if (n < 1 || M < 1) return null;
    rig.root.parent?.updateMatrixWorld(true);
    const whole = S.stumped ? S.W : N;
    const made = buildOarfish({ bones: N, whole, end: S.stumped ? 'stump' : 'tip', wound: S.wound, healed: S.heal, from: M, front: how, materials: pieceMats, merge: false, clip: false });
    const bones = Array.from({ length: N }, (_, k) => made.group.getObjectByName(`spine_${String(k + 1).padStart(2, '0')}`));
    const holder = new THREE.Object3D(), mid = rig.joints[Math.round((M + N) / 2)].clone();
    holder.position.copy(mid); holder.rotation.order = 'YXZ'; holder.updateMatrixWorld(true);
    const first = bones[M]; first.parent.remove(first); holder.add(first); // the piece hangs from its first bone, held where the tail was
    m4.copy(holder.matrixWorld).invert().multiply(rig.spine[M].matrixWorld); m4.decompose(first.position, first.quaternion, v1);
    for (let k = M + 1; k < N; k++) bones[k].quaternion.copy(rig.spine[k].quaternion);
    for (const s of riders) { const b = bones[s.seg - 1]; if (!b || s.seg <= M) continue; const m = api.kit().mesh(s.type, 0.27); m.position.set(0, 0.11, -0.12); m.renderOrder = 2; b.add(m); }
    made.mesh.frustumCulled = false; made.mesh.castShadow = true; made.mesh.renderOrder = 2;
    scene.add(made.group, holder);
    const foes = api.foes();
    if (!entry) entry = foes.spawnPiece(mid, 'debris');
    if (entry?.mesh) entry.mesh.material = HIDE; // its small stand-in model goes; a bait's glow and ring stay
    const p = { made, holder, bones, M, N, entry, foes, q0: bones.map((b) => b.quaternion.clone()), off: mid.clone().sub(entry ? entry.pos : mid), age: 0, curl: (Math.random() < 0.5 ? -1 : 1) * TAIL.piece.curl, ph: Math.random() * 6.28, how, spin: 0, bait: entry?.kind === 'decoy', glint: null, glintK: 0, jerkK: 0 };
    if (p.bait) p.glint = glintSprite();
    if (entry) entry.model = p;
    holder.updateMatrixWorld(true); // drawn where the tail was from this very frame
    S.pieces.push(p);
    // the body: a stump, shaped by what made it, and no bud past it (it stays a stump while length is owed: `build`)
    S.W = whole; S.stumped = true; S.wound = how; S.heal = 0; S.built = M;
    S.buds = S.buds.filter((b) => b.i <= M); S.fresh = S.fresh.filter((b) => b.i <= M);
    return p;
  }
  function dropPiece(p) { if (p.glint) scene.remove(p.glint); scene.remove(p.made.group, p.holder); p.made.mesh.geometry.dispose(); p.made.mesh.skeleton.dispose(); if (p.entry) p.entry.model = null; }
  function movePiece(p, dt, w) {
    p.age += dt;
    const e = p.entry;
    if (!e || e.dead || p.foes !== api.foes() || !p.foes.pieces.includes(e)) return false;
    p.spin += dt * TAIL.piece.spin * (e.kind === 'decoy' ? 1.4 : 1);
    p.holder.position.copy(e.pos).add(p.off); p.holder.rotation.set(0, p.spin, 0);
    p.holder.scale.setScalar(clamp(e.life / 0.8, 0, 1)); // it goes as the dive's loose piece goes
    const c = ease(p.age / 1.4), bait = p.bait && e.kind === 'decoy' && e.life > 0, TW = FEEL.shed.twitch;
    // it writhes for a while (TAIL.piece.writheFor); while it is bait it never quite stops, and jerks now and then, so it reads as the lure (FEEL.shed.twitch)
    const wr = TAIL.piece.writhe * (bait ? Math.max(Math.exp(-p.age / TAIL.piece.writheFor), TW.floor) : Math.exp(-p.age / TAIL.piece.writheFor)) * Math.min(1, p.age * 6);
    const jk = bait ? TW.jerk * Math.exp(-((p.age + p.ph * 0.1) % TW.every) / TW.snap) : 0; p.jerkK = jk;
    // a piece of one or two segments (a shed of one, the Settings dial) has no joint, or one, to writhe by: its first bone swings too, so the whole
    // piece flicks about where it hangs (a piece of three or more writhes exactly as before)
    for (let k = p.N - p.M < 3 ? p.M : p.M + 1; k < p.N; k++) {
      qa.setFromAxisAngle(AY, p.curl * c + wr * Math.sin(p.age * 9 - (k - p.M) * 0.9 + p.ph) + jk * Math.sin((k - p.M) * 1.3 + p.ph + (k === p.M ? 1.2 : 0)));
      p.bones[k].quaternion.copy(p.q0[k]).multiply(qa);
    }
    p.holder.updateMatrixWorld(true);
    if (w) { let low = 0; for (let k = p.M; k < p.N; k++) { const b = p.bones[k].matrixWorld.elements; low = Math.min(low, b[13] - (w.height(b[12], b[14]) + 0.1)); } if (low < 0) { p.holder.position.y -= low; p.holder.updateMatrixWorld(true); } } // it lies on the bed, not in it
    if (p.glint) { // the glint runs down it, from the cut to the tip, every FEEL.shed.glint.every seconds while it is bait
      const G = FEEL.shed.glint, u = ((p.age + 0.2) % G.every) / G.run, on = bait && u < 1;
      p.glintK = on ? Math.sin(Math.PI * u) : 0; p.glint.visible = on;
      if (on) { const f = (p.M + 0.2 + u * (p.N - 1 - p.M - 0.2)), k = Math.min(p.N - 1, Math.floor(f)), b = p.bones[k].matrixWorld.elements, b2 = p.bones[Math.min(p.N - 1, k + 1)].matrixWorld.elements, t = f - k;
        p.glint.position.set(b[12] + (b2[12] - b[12]) * t, b[13] + (b2[13] - b[13]) * t + 0.1, b[14] + (b2[14] - b[14]) * t); p.glint.scale.setScalar(G.size * p.glintK * p.holder.scale.x); }
    }
    return true;
  }

  // ---- a hit, where it was known: the flinch, the flare, the recoil, and the mark
  function hit(joint, how) {
    const N = rig.spine.length, j = Number.isInteger(joint) ? clamp(joint, 0, N) : N;
    S.flinch.push({ j, a: 0, side: Math.random() < 0.5 ? -1 : 1 }); if (S.flinch.length > 3) S.flinch.shift();
    S.flareT = 0; S.recoil = 0;
    if (how === 'sting') { S.bands.push({ s: j, a: 0 }); if (S.bands.length > BANDS) S.bands.shift(); }
    if (how === 'crush') S.crush = { a: 0, side: Math.random() < 0.5 ? -1 : 1 };
  }

  // ---- a bite that took length: the segment where it landed lights for a moment (feel.js, FEEL.bite.flash). `joint` is where it landed;
  // `left` how many segments the body has after the bite: what landed on the part that came off lights the end it left
  function flash(joint, left) {
    const F = FEEL.bite.flash, j = Number.isInteger(joint) ? joint : left;
    S.flash = { at: clamp(Math.min(j, left) - 0.5, 0.5, Math.max(0.5, left - 0.4)), a: 0 };
    U.uTailH.value.set(S.flash.at, F.strength, F.width, 0); // lit from this very frame, so the freeze that follows holds it lit
  }

  // ---- every frame, after the rig has posed the body
  function step(dt) {
    S.t += dt;
    if (S.flash) { const F = FEEL.bite.flash; S.flash.a += dt; const k = clamp(1 - S.flash.a / F.time, 0, 1); U.uTailH.value.set(S.flash.at, F.strength * k * k, F.width, 0); if (k <= 0) S.flash = null; }
    const N = rig.spine.length;
    // buds
    while (S.buds.length && S.t - S.buds[0].t0 >= TAIL.bud.time) S.buds.shift();
    U.uTailA.value.x = S.buds.length ? S.buds[0].i - 1 : 1e4; U.uTailA.value.y = S.buds.length;
    S.buds.forEach((b, k) => { U.uTailG.value[k] = ease((S.t - b.t0) / TAIL.bud.time); });
    S.fresh = S.fresh.filter((b) => S.t - b.t0 < TAIL.bud.time + TAIL.pale.fade);
    for (let k = 0; k < FRESH; k++) { const b = S.fresh[k]; U.uFresh.value[k].set(b ? b.i : 0, b ? 1 - ease((S.t - b.t0 - TAIL.bud.time * 0.6) / TAIL.pale.fade) : 0); }
    // the wound
    if (S.stumped) S.heal = Math.min(1, S.heal + dt / TAIL.heal);
    U.uTailK.value.x = ease(S.heal); U.uTailK.value.z = S.built;
    // the calm sign: the seconds it cannot be hurt, shown without a flicker, going out over the last of them
    const want = clamp(api.safe() / TAIL.safe.fade, 0, 1);
    S.safe = want > S.safe ? Math.min(want, S.safe + dt / 0.12) : want;
    U.uTailF.value.x = S.safe;
    // the sting's band
    S.bands = S.bands.filter((b) => (b.a += dt) < TAIL.sting.fade);
    for (let k = 0; k < BANDS; k++) { const b = S.bands[k]; U.uBand.value[k].set(b ? b.s : 0, TAIL.sting.width, b ? 1 - ease(b.a / TAIL.sting.fade) : 0); }
    // the crest
    S.flareT += dt; U.uTailK.value.y = TAIL.flare * (S.flareT < 0.08 ? S.flareT / 0.08 : Math.exp(-(S.flareT - 0.08) * 3.2));
    // the bones: a flinch both ways, the crushed end bent, the head thrown back. Drawn only: the rig's joints, which the game judges by, are as they were
    if (N) {
      const F = TAIL.flinch, w2 = F.width * F.width;
      S.flinch = S.flinch.filter((f) => (f.a += dt) < F.life);
      for (let k = 0; k < N; k++) {
        let th = 0;
        for (const f of S.flinch) { const amp = F.amp * Math.exp(-f.a * F.decay) * f.side; for (const c of [f.j - F.speed * f.a, f.j + F.speed * f.a]) { const x = k - c; th += amp * (-2 * x / w2) * Math.exp(-x * x / w2); } }
        if (S.crush) { const C = TAIL.crush, from = N - C.bones; if (k >= from) { const e = S.crush.a < C.hold ? 1 : 1 - ease((S.crush.a - C.hold) / (C.time - C.hold)); qb.setFromAxisAngle(AX, C.bend * e); rig.spine[k].quaternion.multiply(qb); th += 0.4 * C.bend * e * S.crush.side; } }
        if (th) { qa.setFromAxisAngle(AY, th); rig.spine[k].quaternion.multiply(qa); }
      }
      if (S.crush && (S.crush.a += dt) > TAIL.crush.time) S.crush = null;
      S.recoil += dt; if (S.recoil < 0.6) { qa.setFromAxisAngle(AX, -TAIL.recoil * Math.sin(Math.PI * S.recoil / 0.6) * (1 - S.recoil / 0.6 * 0.5)); rig.head.quaternion.multiply(qa); }
    }
    // the pieces
    for (const name of Object.keys(pieceMats)) { const a = mats[name], b = pieceMats[name]; if (!a) continue; b.color.copy(a.color); b.emissive.copy(a.emissive); b.emissiveIntensity = a.emissiveIntensity; }
    const w = api.world();
    S.pieces = S.pieces.filter((p) => { if (movePiece(p, dt, w)) return true; dropPiece(p); return false; });
  }
  // a new dive: whole again
  function dive() { Object.assign(S, { built: 0, stumped: false, W: 0, wound: 'clean', heal: 1, buds: [], fresh: [], flinch: [], bands: [], crush: null, flash: null }); U.uTailH.value.y = 0; }
  const markOf = (kind) => TAIL.marks[kind] || 'torn';

  return { shade, form, build, cut, hit, flash, step, dive, markOf, get state() { return S; }, U, pieceMats };
}
