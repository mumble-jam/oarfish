// How the idle show (figures.js) moves, measured frame by frame over the whole of every act, in Node with no browser (tools/headless.mjs): the real rig
// (rig.js) led by the real show in a real world, at four body lengths. George (27 Nov): the body pinched and twisted where a tight loop closes, and
// the fish froze in some poses; six stills had not caught either. So nothing here is a chosen moment: every frame of every act is read.
//   node tools/idle_motion.mjs [segs,segs,…] [act…] [--tight] [--whole]   a table per act and length, and the verdicts
//     --tight: every figure at the smallest it may be made for room; --whole: the whole show, SECS long (300), from five places round the start and
//     SPREAD more over the band (BAND, 0); REF=<commit> measures the game as it was at that commit; TRACE=<act>:<segs> prints every tenth of a second
// What is read, every frame, between every two neighbouring bones of the spine (the skin is laid over them, two rings a bone, so this is what it shows):
//   bend   how far the next bone turns from this one, split into the two planes the body has: across its height (the tall ribbon bent belly-in or
//          back-in: the plane it pinches in) and across its width (the thin way: an ordinary swimming turn). Given as the radius that bend draws
//          (the bone's length over the angle), over how far the inside of the bend reaches there: the belly (half the body's height), or the back
//          and the dorsal fin standing on it, or the flank (half its width). Under LIMIT.bend the inside folds through itself (see LIMIT).
//   twist  how far the next bone is rolled about its own length against this one, in degrees.
//   stop   the head, the middle of the body and the way the body faces all as good as still (under LIMIT.still m/s; a turn about itself counts as
//          moving, at the body's own height off its line); the longest such stretch of an act, with what the show was doing.
//   cross  one part of the body passing through another (joints at least three bones apart closer than their two bodies are thick there, read
//          in the body's own frame: its height up and down, its width across).
// LIMIT holds the limits, each tied to what the mesh can take; tools/shot_bend.mjs photographs the body bent and twisted to each, to see them.
import { load } from './headless.mjs';
import { pathToFileURL } from 'node:url';

export const LIMIT = {
  // the radius of a bend over how far its inside reaches, in each plane: under it the inside folds through itself (seen, tools/shot_bend.mjs: the
  // same bend at every joint, out/shots/bend-sheet.jpg). Belly in: clean at 30 deg a bone at the neck (2.98), the grey belly starting to crumple
  // at 40 (2.23), folded as in George's picture at 50 (1.79). Back in, its inside is the back and the dorsal fin standing on it: clean at 20 deg
  // (2.11), the fin's rays crossing each other inside the bend at 30 (1.41), the body itself crumpling at 50 (0.84). The flank (the thin way):
  // clean to 80 deg (2.33), the inside crumpling at 100 (1.86).
  bend: { belly: 2.5, back: 1.7, flank: 2.2 },
  twist: 30, // degrees from one bone to the next; past it the six-sided body's waist narrows visibly between them
  cross: 0.85, // two parts of the body nearer than this of the sum of their sizes (each read as an ellipse, its height and its width) pass through each other
  still: 0.1, // m/s: the head, the middle and the turn all under this is a fish standing still
  // a planned stop: the rest between two acts (FIG.rest, 2.4 s) and the head's easing out of the last act and into the next on either side of it, which
  // together keep it under `still` for about 0.7 s more (measured: 2.4 to 3.2 s at every length; a long body's middle still sways through a rest)
  rest: 2.4 + 1.0,
  // the hang's held moment: hanging still (FIG.hang.still, 1.2 s) before and after its turn, the slow first and last moments of the turn, and the climb
  // easing in to it (measured 2.6 to 3.2 s)
  hold: 1.2 + 2.2,
};
const SEG = 0.78 * 0.4, SCALE = 0.4; // a spine bone's length, and the model's scale (oarfish.js)

export async function idleMotion({ lengths = [4, 10, 16, 26], acts = null, seed = 4242, tight = false, seconds = 0, spread = 0, ref = process.env.REF || null } = {}) {
  const game = await load({ ref }), THREE = game.THREE; // (REF=<commit>: the show as it was then, measured the same way)
  const { buildOarfish, BODY_H, BODY_W } = await game.mod('oarfish.js'), { OarfishRig } = await game.mod('rig.js'), { createShow, FIG } = await game.mod('figures.js');
  const { world, spawn } = game.build(seed, +(process.env.BAND || 0)), ORDER = FIG.order.slice(), SHRINK = FIG.shrink.slice(), SWIMS = Object.keys(FIG.swim.acts);
  const fin = (u) => 0.56 - 0.1 * u; // the dorsal fin's height over the back (oarfish.js finOf, near enough), in body heights
  let rs = 11; const rnd = Math.random; Math.random = () => ((rs = (rs * 16807) % 2147483647) / 2147483647);
  const q = new THREE.Quaternion(), v = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), m = new THREE.Matrix4(), qa = new THREE.Quaternion(), d = new THREE.Vector3();
  const spot = (rig, show) => { for (const [dx, dz] of [[-30, 30], [-40, 10], [30, 40], [-20, -40], [40, -10], [10, 50]]) {
    const x = spawn.x + dx, z = spawn.z + dz; rig.reset(new THREE.Vector3(x, world.height(x, z) + 3, z), 0.6); show.start(); const f = show.found; show.stop();
    if (f && f.lift === 0 && f.moved === 0) return [x, z]; } return null; };
  // one frame's reading of the body: the worst of each, and where
  function read(rig, L) {
    const N = rig.spine.length, out = { bend: Infinity, bendAt: '', twist: 0, twistAt: '', cross: Infinity, crossAt: '' };
    for (let k = 0; k < N; k++) { // bone k against the one before it (the first against the head): its own rotation, as the skeleton holds it
      q.copy(rig.spine[k].quaternion); v.copy(Z).applyQuaternion(q); // the bone's way, in the frame of the one before it
      const tw = Math.abs(2 * Math.atan2(q.z, q.w)); const twist = (Math.min(tw, 2 * Math.PI - tw) * 180) / Math.PI;
      const u = (k * SEG) / L, h = (BODY_H(u) * SCALE) / 2, w = (BODY_W(u) * SCALE) / 2;
      const up = Math.atan2(v.y, v.z), side = Math.atan2(v.x, v.z); // up > 0: the next bone's far end lies under this one's line: belly in
      const inner = up > 0 ? h : h + fin(u) * BODY_H(u) * SCALE; // belly in: the belly is the inside; back in: the back and the fin standing on it
      const rUp = Math.abs(up) > 1e-6 ? SEG / Math.abs(up) / inner : Infinity, rSide = Math.abs(side) > 1e-6 ? SEG / Math.abs(side) / w : Infinity;
      const B = LIMIT.bend, nUp = rUp / (up > 0 ? B.belly : B.back), nSide = rSide / B.flank, r = Math.min(nUp, nSide); // 1: at the limit; under 1, past it
      if (r < out.bend) { out.bend = r; out.bendAt = `joint ${k} ${nUp < nSide ? (up > 0 ? 'belly in' : 'back in') : 'flank'} ${((Math.acos(Math.min(1, v.z)) * 180) / Math.PI).toFixed(0)} deg`; }
      if (twist > out.twist) { out.twist = twist; out.twistAt = `joint ${k}`; }
    }
    // a part of the body through another: joints three or more bones apart, against both their sizes, in the frame of the first
    const J = rig.joints;
    for (let i = 0; i < J.length; i++) for (let j = i + 3; j < J.length; j++) {
      d.subVectors(J[j], J[i]); if (d.lengthSq() > 1.2) continue;
      const bi = rig.spine[Math.min(i, N - 1)]; bi.updateWorldMatrix(true, false); m.extractRotation(bi.matrixWorld); qa.setFromRotationMatrix(m).invert(); d.applyQuaternion(qa);
      const ui = (i * SEG) / L, uj = (j * SEG) / L, H = (BODY_H(ui) + BODY_H(uj)) * SCALE / 2, W = (BODY_W(ui) + BODY_W(uj)) * SCALE / 2;
      const e = Math.hypot(d.x / W, d.y / H); // (along the bone it is not the body's size that matters: a joint ahead is a joint ahead)
      if (Math.abs(d.z) < SEG * 0.6 && e < out.cross) { out.cross = e; out.crossAt = `joints ${i} and ${j}`; }
    }
    return out;
  }
  // a whole act, from show.next() (it arrives and rests) to the rest after it, every frame
  function act(name, segs) {
    const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: segs, merge: false, clip: false }).group);
    const run = { segs }, show = createShow({ rig, run, world: () => world, guard: () => null, sum: () => null });
    const at = spot(rig, show); if (!at) return { name, segs, error: 'no clear spot' };
    rig.reset(new THREE.Vector3(at[0], world.height(at[0], at[1]) + 3, at[1]), 0.6);
    const swim = SWIMS.includes(name); FIG.order = swim ? ORDER.slice() : [name]; if (tight) FIG.shrink = SHRINK.filter((k) => k >= (FIG.small ? FIG.small[name] ?? 1 : 0) - 1e-9).slice(-1); // the smallest it may be made, for room
    show.next(); if (swim) show.debug.queue(name);
    const r = { name, segs, L: +rig.length.toFixed(2), secs: 0, bend: Infinity, bendAt: '', twist: 0, twistAt: '', cross: Infinity, crossAt: '', stop: 0, stopAt: '', stops: [], over: [] };
    const pos = rig.pos.clone(), mid = rig.joints[rig.joints.length >> 1].clone(), side = rig.lean.side.clone(); let n0 = -1, still = 0, stillFrom = '', t = 0;
    const H = (BODY_H(0.3) * SCALE) / 2;
    while (t < 200) {
      const inp = show.step(1 / 60); rig.update(1 / 60, inp, world); t += 1 / 60;
      const mine = show.act() === name && (n0 < 0 || show.played.length === n0);
      if (mine && n0 < 0) n0 = show.played.length;
      if (n0 >= 0 && show.played.length > n0) break; // the next act has begun: this one, and the rest after it, are done
      // speeds: the head, the middle, and the way it faces (turning about itself, at the body's own height off its line)
      const J = rig.joints, M = J[J.length >> 1], hv = rig.pos.distanceTo(pos) * 60, mv = M.distanceTo(mid) * 60, sv = Math.acos(Math.min(1, Math.max(-1, rig.lean.side.dot(side)))) * 60 * H;
      pos.copy(rig.pos); mid.copy(M); side.copy(rig.lean.side);
      if (process.env.TRACE === `${name}:${segs}` && Math.round(t * 60) % 6 === 0) console.log('trace', t.toFixed(2), show.phase, show.act(), hv.toFixed(3), mv.toFixed(3), sv.toFixed(3), JSON.stringify(read(rig, rig.length)));
      if (Math.max(hv, mv, sv) < LIMIT.still) { if (!still) stillFrom = `${show.phase}${show.phase === 'fig' ? ` ${show.fig.name}` : ''} at ${t.toFixed(1)} s`; still += 1 / 60; }
      else { if (still > 0.5) r.stops.push({ secs: +still.toFixed(2), from: stillFrom, hang: /fig hang/.test(stillFrom) }); if (still > r.stop) { r.stop = still; r.stopAt = stillFrom; } still = 0; }
      const f = read(rig, rig.length);
      if (mine) {
        r.secs += 1 / 60;
        if (f.bend < r.bend) { r.bend = f.bend; r.bendAt = `${f.bendAt} at ${t.toFixed(2)} s`; }
        if (f.twist > r.twist) { r.twist = f.twist; r.twistAt = `${f.twistAt} at ${t.toFixed(2)} s`; }
        if (f.cross < r.cross) { r.cross = f.cross; r.crossAt = `${f.crossAt} at ${t.toFixed(2)} s`; }
        if ((f.bend < 1 || f.twist > LIMIT.twist || f.cross < LIMIT.cross) && r.over.length < 400) r.over.push(+t.toFixed(2));
      }
    }
    if (still > r.stop) { r.stop = still; r.stopAt = stillFrom; }
    if (still > 0.5) r.stops.push({ secs: +still.toFixed(2), from: stillFrom, hang: /fig hang/.test(stillFrom) });
    for (const k of ['bend', 'twist', 'cross', 'stop', 'secs']) r[k] = +(+r[k]).toFixed(2);
    return r;
  }
  // the whole show for `seconds` from many places, dances and swims as it deals them: every stop, and the worst of each, by act
  function show(segs, at) {
    rs = (Math.round(at[0] * 10) * 7919 + Math.round(at[1] * 10) * 104729 + segs * 31337) % 2147483646 + 1; // (each place its own run of chance, so one can be traced alone)
    const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: segs, merge: false, clip: false }).group);
    const run = { segs }, S = createShow({ rig, run, world: () => world, guard: () => null, sum: () => null });
    rig.reset(new THREE.Vector3(at[0], world.height(at[0], at[1]) + 3, at[1]), (at[0] * 7 + at[1]) % 6.28); S.allow = true; S.watch({ free: true, long: true });
    const res = { segs, from: at.map((x) => +x.toFixed(1)), acts: [], stop: 0, stopAt: '', stops: [], bend: Infinity, bendAt: '', twist: 0, twistAt: '' };
    const pos = rig.pos.clone(), mid = rig.joints[rig.joints.length >> 1].clone(), side = rig.lean.side.clone(), H = (BODY_H(0.3) * SCALE) / 2; let still = 0, from = '', was = null, inRest = false;
    for (let t = 0; t < seconds; t += 1 / 60) {
      const inp = S.step(1 / 60); rig.update(1 / 60, inp, world);
      const a = S.act(); if (a && a !== was) { res.acts.push(a); was = a; }
      if (S.phase === 'rest' && !S.fig && S.played.length && !inRest) { res.failed = (res.failed || 0) + 1; } inRest = S.phase === 'rest' && !S.fig; if (S.phase === 'hover') res.hover = (res.hover || 0) + 1 / 60;
      const J = rig.joints, M = J[J.length >> 1], hv = rig.pos.distanceTo(pos) * 60, mv = M.distanceTo(mid) * 60, sv = Math.acos(Math.min(1, Math.max(-1, rig.lean.side.dot(side)))) * 60 * H;
      pos.copy(rig.pos); mid.copy(M); side.copy(rig.lean.side);
      if (Math.max(hv, mv, sv) < LIMIT.still) { if (!still) from = `${S.phase} ${S.act() || ''} at ${t.toFixed(1)} s`; still += 1 / 60; }
      else { if (still > 0.5) res.stops.push({ secs: +still.toFixed(2), from, hang: /fig hang/.test(from) }); if (still > res.stop) { res.stop = +still.toFixed(2); res.stopAt = from; } still = 0; }
      if (process.env.TRACEW === `${at.map((x) => +x.toFixed(1)).join(',')},${segs}` && Math.round(t * 60) % 3 === 0) { const f = read(rig, rig.length); console.log('tracew', t.toFixed(2), S.phase, S.fig ? `k ${S.fig.scale.toFixed(2)} len ${S.fig.len.toFixed(1)} v ${S.fig.v?.toFixed(2)} laps ${S.fig.laps}` : '', S.phase === 'arrive' ? `tight ${S.debug.path()?.tightest?.toFixed(2)} len ${S.debug.path()?.len?.toFixed(2)} anchor ${S.anchor.toArray().map((v) => +v.toFixed(2))}` : '', S.act(), rig.pos.toArray().map((v) => +v.toFixed(2)).join(','), rig.forward.toArray().map((v) => +v.toFixed(2)).join(','), f.bend.toFixed(2), f.bendAt, f.twist.toFixed(0)); }
      if (Math.round(t * 60) % 3 === 0) { const f = read(rig, rig.length); if (f.bend < res.bend) { res.bend = +f.bend.toFixed(2); res.bendAt = `${a} ${S.phase} ${f.bendAt} at ${t.toFixed(2)} s`; } if (f.twist > res.twist) { res.twist = +f.twist.toFixed(1); res.twistAt = `${a} ${S.phase} ${f.twistAt} at ${t.toFixed(2)} s`; } }
    }
    if (still > res.stop) { res.stop = +still.toFixed(2); res.stopAt = from; }
    res.skipped = S.skipped.length; return res;
  }
  try {
    const rows = [];
    for (const segs of lengths) for (const name of acts || [...ORDER, ...SWIMS]) rows.push(act(name, segs));
    // nowhere to dance: no figure fits where it is (every one asked to be made smaller than it may be). It used to rest on the spot, rest after rest,
    // still in its last pose; it must keep moving, drifting as a fish left alone does and looking again
    const nowhere = [];
    if (!acts) for (const segs of lengths) {
      const rig = new OarfishRig(); rig.attach(buildOarfish({ bones: segs, merge: false, clip: false }).group);
      const S = createShow({ rig, run: { segs }, world: () => world, guard: () => null, sum: () => null }), at = spot(rig, S);
      rig.reset(new THREE.Vector3(at[0], world.height(at[0], at[1]) + 3, at[1]), 0.6); FIG.order = ORDER.slice(); FIG.shrink = [0.01]; S.next();
      const pos = rig.pos.clone(); let still = 0, most = 0, mostAt = '';
      for (let t = 0; t < 60; t += 1 / 60) { rig.update(1 / 60, S.step(1 / 60), world); const v = rig.pos.distanceTo(pos) * 60; pos.copy(rig.pos);
        if (v < LIMIT.still) { still += 1 / 60; if (still > most) { most = still; mostAt = `${S.phase} at ${t.toFixed(1)} s`; } } else still = 0; }
      nowhere.push({ segs, stop: +most.toFixed(2), stopAt: mostAt, figures: S.played.length }); FIG.shrink = SHRINK.slice();
    }
    const whole = [];
    if (seconds) { // from places all over the band, near things and in the open: the first five round the start, then a spread over the whole band
      FIG.order = ORDER.slice(); FIG.shrink = SHRINK.slice();
      const places = [], size = world.size || 144; for (let i = 0; i < 5; i++) { const a = i * 2.4, r = 12 + i * 5; places.push([spawn.x + Math.sin(a) * r, spawn.z + Math.cos(a) * r]); }
      let h = 7; const rr = () => ((h = (h * 48271) % 2147483647) / 2147483647); for (let i = 0; i < spread; i++) places.push([rr() * size, rr() * size]);
      for (const segs of lengths) for (const p of places) whole.push(show(segs, p));
    }
    return { rows, whole, nowhere, LIMIT };
  } finally { FIG.order = ORDER; FIG.shrink = SHRINK; Math.random = rnd; }
}

// the verdicts: every act, start to finish, at every length
export function judgeMotion({ rows, whole = [], nowhere = [] }) {
  const bad = [];
  for (const n of nowhere) if (n.stop > LIMIT.rest) bad.push(`nowhere to dance at ${n.segs}: stands still ${n.stop} s (${n.stopAt})`);
  for (const r of rows) {
    const at = `${r.name} ${r.segs}`;
    if (r.error) { bad.push(`${at}: ${r.error}`); continue; }
    if (r.bend < 1) bad.push(`${at}: pinched, a bend ${r.bend} of the tightest the body can take (${r.bendAt})`);
    if (r.twist > LIMIT.twist) bad.push(`${at}: twisted ${r.twist} deg between two bones (${r.twistAt})`);
    if (r.cross < LIMIT.cross) bad.push(`${at}: the body passes through itself, ${r.cross} (${r.crossAt})`);
    for (const s of r.stops) if (s.secs > (s.hang ? LIMIT.hold : LIMIT.rest)) bad.push(`${at}: stands still ${s.secs} s (${s.from})`);
  }
  for (const w of whole) { if (w.bend < 1) bad.push(`the whole show at ${w.segs} from ${w.from}: pinched, ${w.bend} (${w.bendAt})`); if (w.twist > LIMIT.twist) bad.push(`the whole show at ${w.segs} from ${w.from}: twisted ${w.twist} deg (${w.twistAt})`); }
  for (const w of whole) for (const s of w.stops) if (s.secs > (s.hang ? LIMIT.hold : LIMIT.rest)) bad.push(`the whole show at ${w.segs} from ${w.from}: stands still ${s.secs} s (${s.from})`);
  return bad;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const lengths = (process.argv[2] || '4,10,16,26').split(',').map(Number), acts = process.argv.slice(3).filter((a) => !a.startsWith('--'));
  const res = await idleMotion({ lengths, acts: acts.length ? acts : null, tight: process.argv.includes('--tight'), seconds: process.argv.includes('--whole') ? +(process.env.SECS || 300) : 0, spread: +(process.env.SPREAD || 0) });
  console.log('act          segs   secs  worst bend (of the limit)           worst twist (deg)        cross    longest stop');
  for (const r of res.rows) console.log(r.error ? `${r.name} ${r.segs} ${r.error}` : `${r.name.padEnd(11)} ${String(r.segs).padStart(4)} ${String(r.secs).padStart(6)}  ${String(r.bend).padStart(5)} ${r.bendAt.padEnd(36)} ${String(r.twist).padStart(5)} ${r.twistAt.padEnd(20)} ${String(r.cross).padStart(5)} ${r.crossAt.padEnd(28)} ${r.stop} (${r.stopAt})`);
  for (const n of res.nowhere) console.log(`nowhere to dance, ${n.segs} segments: the longest it stood still ${n.stop} s (${n.stopAt}), ${n.figures} figures begun`);
  for (const w of res.whole) console.log('whole', JSON.stringify({ ...w, acts: w.acts.join(' ') }));
  const bad = judgeMotion(res); console.log(bad.length ? bad.join('\n') : 'all good');
  if (process.env.JSON) (await import('node:fs')).writeFileSync(process.env.JSON, JSON.stringify(res));
}
