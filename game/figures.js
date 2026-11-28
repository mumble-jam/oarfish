// The idle show. A dive left alone (QUIET.away in main.js) has the fish perform by itself, in place, like a ribbon gymnast on one spot:
// seven closed figures drawn round the point where it was left (the anchor), each sized to the fish's own length so that the body lies along
// most of it and the shape can be seen. The head is led along the curve (rig.js, `lead`); the body follows the trail it leaves as it follows
// any path. Every figure starts and ends at the anchor, heading the way the fish was heading, at rest; between two there is a short rest.
// The camera is not moved by the fish while it performs: it looks at the middle of the figure (`focus`).
//
// Every number is in FIG. Lengths are in metres; `per` is the length of the figure's curve for a body one metre long (it is scaled to the body).
import * as THREE from 'three';
import { clamp, lerp } from './geo.js';

export const FIG = {
  speed: { base: 0.55, per: 0.17, min: 0.9, max: 1.9 }, // how fast the head goes along a figure: base + per metre of body, within min and max
  bank: 0.15, // radians it may lean into a turn while it performs (rig.js; 0.5 when swimming): a lean tips a level turn partly across the body's height, the way it pinches, and in the tightest lobes it folded the dorsal fin into the bend
  calm: 0.6, // the swimming wave while it performs, of what it would be: gentler, and the body lies truer on the curve (in the tightest bends a full wave flicks the tail)
  ramp: 1.8, // seconds to come up to speed from rest, and to come to rest again
  least: 9, // a figure goes round as many times as it takes to last about this long (laps), at most `laps`
  laps: 3,
  rest: 2.4, first: 0.8, // seconds of rest between two figures, and after arriving
  squeeze: 1, // made smaller for room, a bend may go this much tighter than `bend`, and no more (it was 0.85: a figure squeezed for room pinched; see tools/idle_motion.mjs)
  bend: 0.38, // no curve is tighter than this radius, whatever the body: a short fish draws its figures bigger than its body and covers less of them
  shrink: [1, 0.85, 0.72, 0.6, 0.5], // tried in this order where there is not room for a figure at its own size, by the figures that can be made smaller (`small`)
  // which can: made smaller, a figure is shorter than the body that swims it, and the eight, the ring and the corkscrew then put the body through itself
  // or pinch it (measured, tools/idle_motion.mjs --tight); the coil goes down a step; the upright eight, the hang and the knot keep their bends whatever
  // their size (their `bend`), and go down to the last
  small: { coil: 0.85, upright: 0.5, hang: 0.5, knot: 0.5 },
  clear: {
    bed: 2.0, top: 1.0, solid: 1.3, // the curve keeps this far over the bed, under the surface, and out of anything standing
    swarm: 5, // beyond a swarm's reach for a wrap (its ball * 2.6 + 2)
    station: 9, puzzle: 10, fragment: 8, mural: 8, urn: 2.5, // horizontal, from each
    place: 5, high: 9.5, // the quiet side's sand flat and kelp forest: stay this far outside their ground, or keep every point this far over the bed there
    reef: 7, bloom: 16, // the reef head and the bloom water: kept out of altogether, by this much past their ground
    rift: 6, keeper: 26, // metres outside a rift's edge; from a keeper not yet dealt with
    lift: 0.5, nudge: [0, 3, 6, 10, 15, 22, 30], turns: 8, // how the anchor is looked for: lifted in steps of `lift`, then moved out by each of `nudge` in `turns` directions
  },
  // the seven. per: curve length for a body of 1 m (so a body covers about 1/per of it); and the shape's own numbers
  eight: { per: 1.25, apart: 1.6, over: 0.46 }, // a flat figure of eight: two round lobes whose middles are `apart` lobe-radii from the crossing; the second pass through the crossing is `over` metres higher than the first (the body passes over itself, its height and its fin, and does not go through)
  upright: { per: 1.25, apart: 1.6, join: 1.1, bend: 0.8, squeeze: 1, over: 0.4 }, // the same stood on end, across the way the fish heads, rising from the bottom of its lower lobe; `join`: the radius of the little level ring that joins it to the anchor
  // (1.1, as wide as any way to an anchor, FIG.transit: at 0.6 the ring's quarter turn out from the rest folded a long body's tail, 26 segments, joint 23 about
  // 90 degrees, once the hang dealt twice a round had put an upright eight straight after a flat one; tools/idle_motion.mjs --whole).
  // bend: its lobes turn the body across its height (the way it pinches, and one lobe of the two has the back and the fin inside), so they are never tighter than this, made smaller for room or not (squeeze 1);
  // over: the two passes through the crossing are this far apart across the way the fish was heading (the body's width, and a margin), so it passes beside itself
  coil: { per: 1.7, inner: 0.4, rise: [0.35, 0.6, 2.2] }, // wound in one turn and out one, to `inner` of its radius; the way out `rise` higher (of the body, at least, at most)
  corkscrew: { per: 1.5, tall: 0.42, low: 1.2, wider: 0.6, bend: 0.46 }, // a turn rising round an upright line and a turn sinking back, `tall` of the body high; where the way down crosses under the way up it is `wider` metres out
  hang: { R: [0.1, 0.8, 0.9], bend: 0.8, squeeze: 1, over: 0.25, spin: 10, still: 1.2, calm: 0.2 }, // up a quarter circle (R: of the body, at least, at most; over the top it turns the body across its height, so never under 0.8 m: see `bend` on the upright eight) and straight up the body's length and `over`; it hangs there, turns once about itself in `spin` seconds with `still` before and after, and goes on over the top and down the far side
  ring: { per: 1.06, gap: 0.3, laps: 2 }, // a circle the body's length and `gap` round: the head comes round to just behind the tail
  knot: { per: 1.3, tall: 0.36, low: 1.0, bend: 0.56, steep: 0.45, squeeze: 1 }, // a trefoil knot, seen from above three lobes; its rise and fall `tall` of its width, at least `low` metres. Its rise and fall bends the body across its height
  // most where a lobe opens out (about 0.6 h / k² a metre, k its size), so h is held under k² / `steep` (a radius of about 0.75 m, the body's limit with
  // its back and fin inside). Its lobes are not level, and a body swimming them is bent partly across its height however small h is: under `bend` 0.52
  // they pinched (it was 0.3; measured, tools/idle_motion.mjs). So a short body covers less of it than it did. It is not made tighter for room
  transit: 1.1, // metres: the tightest bend on the way to an anchor (see transit)
  climb: 2.6, // lifted, the anchor is also moved on ahead this many metres for each metre up, so the way up to it is a slope and not a wall (it was 1.3: an S that steep bent the body across its height past what it takes, tools/idle_motion.mjs)
  order: ['eight', 'upright', 'coil', 'corkscrew', 'hang', 'ring', 'knot'],
  // dealt where it does not fit, these go to open water for it rather than being left out (George, 28 Nov: the hang 'a bit more often'; it needs a clear
  // circle for a long body's swing, and from some places it never played): the nearest anchor `ring` metres out in `turns` directions and `up` metres
  // up or down (over a swarm the anchor is lifted over its reach, and there the hang rose into the surface) where it fits, no further from where the
  // player left the fish than the swims' leash less `margin`, and never steeper than `climb` (a way down three metres in seven was swum
  // nearly straight down, and the body rolled over on itself); with none, it is left out as before
  // THE WORKBENCH'S STEPPING (`Show the idle figures`, main.js): each press goes on to the next act of `order` (all seven dances and the four swims, the hang
  // first) and that act begins at once, where the head is and from the speed it has, and is named as it begins; a dance that does not fit there is
  // swum to in the nearest open water (FIG.seek, within the leash, the way there at `speed` m/s), and the presses that come meanwhile wait for it; one
  // that has nowhere is said in words, and the next press goes on. An act is shown at least `least` seconds before a waiting press cuts it
  tool: { order: ['hang', 'eight', 'upright', 'coil', 'corkscrew', 'ring', 'knot', 'swim-eight', 'swim-rise', 'swim-coil', 'swim-wave'], speed: 3, ease: 0.4, least: 1, carry: 3.5, level: 0.3, ahead: [2.5, 4] }, // carry: the most of the head's speed a dance begun at once goes on from (it eases to its own over FIG.ramp); level: begun at once only where the head points no more steeply than this (the sine), else swum to `ahead`; ease: seconds to come to `speed` on the way
  seek: { acts: ['hang'], ring: [3, 5, 7.5, 10, 13, 16], turns: 12, up: [0, -1.5, 1.5, -3, 3, -4.5], margin: 2 },
  often: { hang: 1 }, // how many more times a round a figure is dealt than the others (George, 28 Nov: the hang 'a bit more often than all other figures': it is how the real fish holds itself). A round is every figure once, and these again
  // THE SWIMS: the show as it was before the dances (George: 'I still very much like our current idle state'), steered by pretend input as a player
  // would, now one act each between the dances. acts: name and seconds. every: after this many dances (one of them, by chance) a swim comes, when one
  // can be swum safely from where the fish is. stray: past this far from where the swim began it turns back (as it always did); leash: never this far
  // from where the player left the fish; reach, high: the water looked over before a swim (round where it begins, and as high as a swim climbs);
  // solid: the margin kept from anything standing, in that look (0: stone does not stop a swim, which turns from it as it comes, `ahead`); ahead, wide: how far ahead of the head a swim feels for anything standing, and how wide, to turn from it (and rise over it);
  // shy: hazards are steered away from within their keep-off and this much more, turning at most `turn` radians a second; ease: seconds at the end of a
  // swim spent going back toward where it began, slower, before the next dance takes its anchor there; lead: seconds it swims out straight at the start. hook: how far a hook's line is kept off. feel: the points felt for stone, from the head
  // out to `ahead`; give: how much its own figure and the way back at its end give way while it turns from stone (1: wholly); side: met this nearly head on (the push across the way under
  // `side` of the whole push), it goes round on the side the leash or the way back pulls to; slow: how much slower it
  // swims then, at the most; over: how hard it rises where what is ahead has a top it would pass low over (the swim's coil was drawn up on top of two columns);
  // lag: radians the way it wants may run ahead of the way it heads
  swim: { acts: { 'swim-eight': 15, 'swim-rise': 8, 'swim-coil': 4.5, 'swim-wave': 8 }, every: [2, 3], stray: 7, leash: 18, reach: 6, high: 4.5, solid: 0, ahead: 4, wide: 1.6, shy: 4, turn: 2.4, ease: 2.5, lead: 1.5, hook: 4, feel: 4, give: 0.85, side: 0.5, slow: 0.5, over: 0.8, lag: 1 },
};
// what an act is called, for the testing tool's message; and, where one cannot be placed, what it needs ('The hang needs more open water here')
export const ACT_ROOM = { eight: 'The figure of eight', upright: 'The figure of eight on end', coil: 'The coil', corkscrew: 'The corkscrew', hang: 'The hang', ring: 'The ring',
  knot: 'The knot', 'swim-eight': 'A ring each way', 'swim-rise': 'A ring that climbs', 'swim-coil': 'The swim drawn up into a coil', 'swim-wave': 'The long wave' };
export const ACT_NAMES = { eight: 'Dance: figure of eight', upright: 'Dance: figure of eight on end', coil: 'Dance: the coil', corkscrew: 'Dance: the corkscrew', hang: 'Dance: the hang',
  ring: 'Dance: the ring', knot: 'Dance: the knot', 'swim-eight': 'Swim: a ring each way', 'swim-rise': 'Swim: a ring that climbs', 'swim-coil': 'Swim: drawn up into a coil', 'swim-wave': 'Swim: a long wave' };

const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

// ---------------------------------------------------------------- the shapes, at the scale of a body `L` metres long.
// Each gives points in the figure's own frame: a along the way the fish heads, b to its side, y up; starting at (0, 0, 0) heading +a, level,
// and coming back there the same way. `flat`: turned in the level plane so that its first step is +a. `plane`: drawn in the upright plane (a, y).
function raw(name, L) {
  const F = FIG[name], pts = [];
  const add = (a, b, y) => pts.push([a, b, y]);
  const fit = (want) => { // scaled to the length it should have
    let len = 0; for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1], pts[i][2] - pts[i - 1][2]);
    for (const p of pts) { p[0] *= want / len; p[1] *= want / len; p[2] *= want / len; }
  };
  if (name === 'eight' || name === 'upright') {
    // two round lobes of radius 1, their middles `apart` from the crossing, joined by straight runs through it: of all the eights this one has the
    // gentlest bend for its length, so a body fills the most of it. Built flat from the crossing, heading up the first run; stood on end, it is
    // started from the bottom of its lower lobe, where it runs level.
    const d = F.apart, sb = 1 / d, b0 = Math.asin(sb), cb = Math.cos(b0), run = d * cb, arc = Math.PI + 2 * b0, n = 240, m = 60;
    const lobe = (side) => { // the run out from the crossing, round the lobe, and the run back in. side 1: the lobe at +x
      for (let i = 0; i < m; i++) { const s = (i / m) * run; add(side * cb * s, sb * s, 0); }
      const f1 = Math.atan2(cb, -side * sb);
      for (let i = 0; i < n; i++) { const f = f1 - side * (i / n) * arc; add(side * d + Math.cos(f), Math.sin(f), 0); }
      for (let i = 0; i < m; i++) { const s = run - (i / m) * run; add(side * cb * s, -sb * s, 0); }
    };
    lobe(1); lobe(-1); add(0, 0, 0);
    if (name === 'eight') { // the second pass through the crossing (half way round) higher than the first, rising and falling evenly over the lap, as far as
      // a gentle slope allows (a short body never reaches the crossing while it is still lying across it: it needs none)
      fit(F.per * L); const len = F.per * L, A = Math.min(F.over / 2, (len * len) / 40); let s = 0;
      for (let i = 0; i < pts.length; i++) { if (i) s += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); pts[i][2] = A * (1 - Math.cos((TAU * s) / len)); }
      return { pts, flat: true };
    }
    if (name === 'upright') { // stood on end (x up), and begun at the bottom
      let lo = 0; for (let i = 0; i < pts.length; i++) if (pts[i][0] < pts[lo][0]) lo = i;
      const ring = pts.slice(lo, pts.length - 1).concat(pts.slice(0, lo + 1)), o = ring[0];
      const dir = Math.sign(ring[1][1] - o[1]) || 1;
      pts.length = 0; for (const p of ring) add(dir * (p[1] - o[1]), 0, p[0] - o[0]);
    }
    fit(F.per * L);
    if (name === 'eight') return { pts, flat: true };
    // On end, the eight stands across the way the fish was heading, so that from behind it (where the view usually is) it is seen face on and not
    // edge on. It is joined to the anchor by a small level ring beside it: a quarter of the ring out to the foot of the eight, now heading sideways,
    // the eight, and the other three quarters back. Only the eight carries its own side (lean): the ring is swum upright.
    const eight = pts.splice(0), r = F.join, lean = [];
    // the eight drawn at the size its own bend asks (the ring that joins it is level, the thin way, and stays its own size: scaled with the eight, a
    // short body's ring was metres across and took most of the act)
    const own = tightest(eight); if (own < F.bend) for (const e of eight) { e[0] *= F.bend / own; e[1] *= F.bend / own; e[2] *= F.bend / own; }
    for (let i = 0; i <= 30; i++) { const f = (i / 30) * (Math.PI / 2); add(r * Math.sin(f), r - r * Math.cos(f), 0); lean.push(0); }
    const core = [pts.length];
    // begun at the bottom of a lobe, it passes the crossing a quarter and three quarters of the way round: there it is `over` apart across, eased in and out
    let el = 0; const es = [0]; for (let i = 1; i < eight.length; i++) es.push((el += Math.hypot(eight[i][0] - eight[i - 1][0], eight[i][2] - eight[i - 1][2])));
    for (let i = 1; i < eight.length; i++) { const e = eight[i]; add(r + (F.over / 2) * Math.sin((TAU * es[i]) / el), r + e[0], e[2]); lean.push(1); }
    core.push(pts.length - 1);
    for (let i = 1; i <= 90; i++) { const f = Math.PI / 2 + (i / 90) * (Math.PI * 1.5); add(r * Math.sin(f), r - r * Math.cos(f), 0); lean.push(0); }
    return { pts, plane: true, lean, core, across: true };
  }
  if (name === 'coil') { // a spiral wound one turn in and one turn out, about a middle beside the anchor; the way out a little higher, so the body passes over itself
    const r0 = Math.max(((F.per * L) / (TAU * (1 + F.inner))) * F.inner, FIG.bend * 1.05), R = Math.max(r0 / F.inner, r0 + 0.5), rise = clamp(F.rise[0] * L, F.rise[1], F.rise[2]);
    for (let i = 0; i <= 900; i++) {
      const u = i / 900, p = u * 2 * TAU, r = r0 + (R - r0) * (1 + Math.cos(p / 2)) / 2;
      add(r * Math.sin(p), R - r * Math.cos(p), rise * Math.sin(Math.PI * u) ** 2 * (0.2 + 1.6 * u));
    }
    return { pts, flat: true };
  }
  if (name === 'corkscrew') { // round an upright line beside the anchor: one turn up and one turn down. Up and down must cross somewhere on the way round;
    // where they do (a quarter of the way up, three quarters round) the way down bulges `wider` out, so the body passes outside itself
    const H = Math.max(F.tall * L, F.low), turn = Math.sqrt(Math.max(((F.per * L) / 2) ** 2 - H * H, 0.01)), r = Math.max(turn / TAU, (F.bend || FIG.bend) * 1.05);
    for (let i = 0; i <= 900; i++) {
      const u = i / 900, p = u * 2 * TAU, bump = u > 0.55 && u < 0.95 ? Math.sin((Math.PI * (u - 0.55)) / 0.4) ** 2 : 0, rr = r + F.wider * bump;
      add(rr * Math.sin(p), r - rr * Math.cos(p), H * (1 - Math.cos(TAU * u)) / 2);
    }
    return { pts, flat: true };
  }
  if (name === 'hang') { // a tall loop on end: up a quarter circle, straight up (it hangs and turns at the top of this), over the top, down, and round into the start
    const R = clamp(F.R[0] * L, F.R[1], F.R[2]), H = L + F.over, n = 60;
    for (let i = 0; i <= n; i++) { const f = -Math.PI / 2 + (i / n) * (Math.PI / 2); add(R * Math.cos(f), 0, R + R * Math.sin(f)); }
    for (let i = 1; i <= n; i++) add(R, 0, R + (H * i) / n);
    for (let i = 1; i <= n * 2; i++) { const f = (i / (n * 2)) * Math.PI; add(R * Math.cos(f), 0, R + H + R * Math.sin(f)); }
    for (let i = 1; i <= n; i++) add(-R, 0, R + H - (H * i) / n);
    for (let i = 1; i <= n; i++) { const f = Math.PI + (i / n) * (Math.PI / 2); add(R * Math.cos(f), 0, R + R * Math.sin(f)); }
    return { pts, plane: true, hold: (Math.PI / 2) * R + H, R, H };
  }
  if (name === 'ring') {
    const r = Math.max((F.per * L + F.gap) / TAU, FIG.bend);
    for (let i = 0; i <= 360; i++) { const p = (i / 360) * TAU; add(r * Math.sin(p), r - r * Math.cos(p), 0); }
    return { pts, flat: true };
  }
  if (name === 'knot') { // the trefoil: x = sin t + 2 sin 2t, z = cos t - 2 cos 2t, y = -sin 3t, from its lowest point (t = pi/6), where it runs level
    // its length is about 25.5 times its size, and seen from above its tightest bend is the size itself
    const t0 = Math.PI / 6, k = Math.max((F.per * L) / 25.5, F.bend * 1.05), h = Math.min(Math.max(F.tall * 3 * k, F.low / 2), (k * k) / F.steep); // h: half its rise and fall, enough to pass over itself where it crosses, and no more than its lobes' size lets it bend the body across its height (`steep`)
    const ox = Math.sin(t0) + 2 * Math.sin(2 * t0), oz = Math.cos(t0) - 2 * Math.cos(2 * t0);
    for (let i = 0; i <= 900; i++) {
      const t = t0 + (i / 900) * TAU;
      add(k * (Math.sin(t) + 2 * Math.sin(2 * t) - ox), k * (Math.cos(t) - 2 * Math.cos(2 * t) - oz), h * (1 - Math.sin(3 * t)));
    }
    return { pts, flat: true, bend: k };
  }
  throw new Error(`no figure called ${name}`);
}

// the smallest radius of the curve, for the shortest body it must still be swum by
function tightest(pts) {
  let r = Infinity;
  for (let i = 2; i < pts.length - 2; i += 2) {
    const a = pts[i - 2], b = pts[i], c = pts[i + 2];
    const ab = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), bc = Math.hypot(c[0] - b[0], c[1] - b[1], c[2] - b[2]), ac = Math.hypot(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
    const cr = Math.hypot((b[1] - a[1]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[1] - a[1]), (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]), (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
    if ((b[0] - a[0]) * (c[0] - b[0]) + (b[1] - a[1]) * (c[1] - b[1]) + (b[2] - a[2]) * (c[2] - b[2]) < 0) r = Math.min(r, Math.min(ab, bc) / 2); // turned back on itself (a cusp: its three points lie in a line)
    else if (cr > 1e-9) r = Math.min(r, (ab * bc * ac) / (2 * cr));
  }
  return r;
}

// A figure placed in the world: its points, the length along it to each, and what the head carries (lean, side) while drawing it
function place(name, L, anchor, f0, hand, scale) {
  let shape = raw(name, L);
  const own = shape.core ? shape.pts.slice(shape.core[0], shape.core[1] + 1) : shape.pts; // (the upright eight: the eight itself, not the little level ring that joins it)
  const least = (FIG[name].bend || FIG.bend) / (shape.bend || (shape.R ? Math.min(shape.R, tightest(own)) : tightest(own))); // the size at which its tightest bend is its `bend` (the knot says its own, seen from above)
  const k = Math.max(Math.max(1, least) * scale, least * (FIG[name].squeeze ?? FIG.squeeze)); // as big as the body asks, or as the bend does; made smaller for room, but never much tighter
  let rot = 0;
  if (shape.flat) { const p = shape.pts[1]; rot = -Math.atan2(p[1], p[0]); } // turned so that its first step is straight ahead
  const c = Math.cos(rot), s = Math.sin(rot), side = new THREE.Vector3(f0.z, 0, -f0.x); // side: UP x f0
  const pts = shape.pts.map(([a, b, y]) => {
    const A = (a * c - b * s) * k, B = (a * s + b * c) * k * hand, Y = y * k;
    return new THREE.Vector3(anchor.x + f0.x * A + side.x * B, anchor.y + Y, anchor.z + f0.z * A + side.z * B);
  });
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const box = new THREE.Box3().setFromPoints(pts);
  if (shape.across) side.set(-f0.x * hand, 0, -f0.z * hand); // its plane faces the way the fish heads: the side it carries is back along the heading
  return { name, pts, cum, len: cum[cum.length - 1], plane: !!shape.plane, side: side.clone(), lean: shape.lean || null, core: shape.core || null, hold: shape.hold ? shape.hold * k : 0, R: (shape.R || 0) * k, H: (shape.H || 0) * k, scale: k, box, centre: box.getCenter(new THREE.Vector3()) };
}

// where along a placed curve the head is at length `s`, and the way it points
function along(fig, s, pos, dir) {
  const { pts, cum, len } = fig;
  s = ((s % len) + len) % len;
  let lo = 0, hi = cum.length - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
  const f = (s - cum[lo]) / Math.max(cum[hi] - cum[lo], 1e-9);
  pos.lerpVectors(pts[lo], pts[hi], f); fig._lean = fig.lean ? lerp(fig.lean[lo], fig.lean[hi], f) : null;
  const a = Math.max(lo - 1, 0), b = Math.min(hi + 1, pts.length - 1);
  dir.subVectors(pts[b], pts[a]);
  if (dir.lengthSq() < 1e-12) dir.subVectors(pts[hi], pts[lo]);
  return dir.normalize();
}

// How far along a move of length D is, t seconds in: from speed v0 up (or down) to vc over `ramp`, and down to rest over `ramp` at the end
function profile(D, v0, vc, ramp) {
  let T1 = ramp, T3 = ramp, cruise;
  if ((v0 + vc) / 2 * T1 + vc * T3 / 2 > D) {
    vc = (D - (v0 * T1) / 2) / T1;
    if (vc < 0.05) { if (v0 > 0.05) { vc = v0; T1 = 0; T3 = (2 * D) / v0; } else { vc = Math.max(D / ramp, 1e-3); } }
  }
  const d1 = ((v0 + vc) / 2) * T1, d3 = (vc * T3) / 2; cruise = Math.max(0, (D - d1 - d3) / vc);
  const T = T1 + cruise + T3;
  return {
    T, D,
    at(t) {
      if (t <= 0) return { s: 0, v: v0 };
      if (t < T1) { const x = t / T1; return { s: v0 * t + ((vc - v0) / 2) * (t - (T1 / Math.PI) * Math.sin(Math.PI * x)), v: v0 + (vc - v0) * (1 - Math.cos(Math.PI * x)) / 2 }; }
      if (t < T1 + cruise) return { s: d1 + vc * (t - T1), v: vc };
      if (t < T) { const u = t - T1 - cruise, x = u / T3; return { s: d1 + vc * cruise + (vc / 2) * (u + (T3 / Math.PI) * Math.sin(Math.PI * x)), v: vc * (1 + Math.cos(Math.PI * x)) / 2 }; }
      return { s: D, v: 0 };
    },
  };
}

// the testing tool's quick way to an anchor: from the speed it has to `vc` over FIG.tool.ease seconds, and on at that speed to the end, not slowing
// (the dance there is begun from it, FIG.tool), so a way there takes about its length over vc and not the three and a half seconds of two eases
function glide(D, v0, vc) {
  const r = FIG.tool.ease, d1 = ((v0 + vc) / 2) * r, T = D <= d1 ? (2 * D) / (v0 + vc) : r + (D - d1) / vc;
  return { T, D, end: vc, at(t) { if (t >= T) return { s: D, v: vc }; if (t < r) { const v = v0 + ((vc - v0) * t) / r; return { s: Math.min(D, ((v0 + v) / 2) * t), v }; } return { s: Math.min(D, d1 + vc * (t - r)), v: vc }; } };
}
// a cubic from where the fish is, the way it is going, to the anchor, heading f0: how it arrives, and how it goes back to start a figure early.
// A short way to an anchor behind or beside the fish turned it on the spot, the body folding across itself where it followed (measured over the whole show,
// tools/idle_motion.mjs): the ends are drawn out further, a step at a time, until no bend on the way is tighter than `least` metres (or as wide as it gets)
function transit(p0, d0, p1, f1, least = FIG.transit) {
  // an anchor well off to the side or behind: first a level turn toward it, `least` and a half round (a cubic cannot turn back on itself: it went out and
  // back along one line, a cusp), then the cubic from there
  const lead = [], p = p0.clone(); let h = Math.atan2(d0.x, d0.z), dy = d0.y;
  const off = () => { const w = Math.atan2(p1.x - p.x, p1.z - p.z) - h; return Math.atan2(Math.sin(w), Math.cos(w)); };
  if (Math.hypot(p1.x - p0.x, p1.z - p0.z) > 0.3 && Math.abs(off()) > 1.3) {
    const R = least * 1.5, sgn = Math.sign(off()) || 1;
    for (let turned = 0; Math.abs(off()) > 0.9 && turned < TAU; turned += 0.05 / R) { h += (sgn * 0.05) / R; dy *= 0.97; p.x += Math.sin(h) * 0.05; p.z += Math.cos(h) * 0.05; lead.push(p.clone()); }
  }
  const s0 = lead.length ? p : p0, sd = lead.length ? new THREE.Vector3(Math.sin(h), dy, Math.cos(h)).normalize() : d0;
  const chord = Math.max(s0.distanceTo(p1), 0.05), curve = (a, b) => { // the ends drawn out a and b times the chord
    const pts = [], t0 = sd.clone().multiplyScalar(chord * a), t1 = f1.clone().multiplyScalar(chord * b);
    for (let i = lead.length ? 1 : 0; i <= 160; i++) {
      const u = i / 160, u2 = u * u, u3 = u2 * u, h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
      pts.push(new THREE.Vector3().copy(s0).multiplyScalar(h00).addScaledVector(t0, h10).addScaledVector(p1, h01).addScaledVector(t1, h11));
    }
    const all = [p0.clone(), ...lead, ...pts]; let len = 0; for (let i = 1; i < all.length; i++) len += all[i].distanceTo(all[i - 1]);
    return { pts: all, len, r: tightest(all.map((q) => [q.x, q.y, q.z])) };
  };
  let best = curve(1.1, 1.1);
  if (best.r < least && chord >= 0.3) { // the shortest that is wide enough everywhere, or else the widest
    let ok = null;
    for (const a of [1.1, 1.6, 2.2, 3, 4, 5.5, 7]) for (const b of [0.6, 1.1, 1.6, 2.2, 3]) {
      const c = curve(a, b);
      if (c.r >= least) { if (!ok || c.len < ok.len) ok = c; } else if (!ok && c.r > best.r) best = c;
    }
    if (ok) best = ok;
  }
  const pts = best.pts.filter((q, i, A) => !i || q.distanceToSquared(A[i - 1]) > 1e-10), cum = [0]; for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  return { name: 'transit', pts, cum, len: cum[cum.length - 1], plane: true, side: new THREE.Vector3(f1.z, 0, -f1.x), tightest: best.r };
}

// ---------------------------------------------------------------- the show
// game: { rig, run, world(), guard(), sum() } — what it reads; it changes nothing in them. A performing fish is not protected (George: 'If you're hurt
// during dancing, you're hurt'): a hit costs what it costs in play, and the show ends at once and does not begin again until the player has touched something.
export function createShow(game) {
  const { rig, run } = game;
  const show = {
    names: ACT_NAMES, room: ACT_ROOM, onSay: null, said: [], on: false, allow: typeof navigator === 'undefined' || navigator.webdriver !== true, forced: false, FIG,
    anchor: new THREE.Vector3(), home: new THREE.Vector3(), swim: null, f0: new THREE.Vector3(0, 0, 1), focus: new THREE.Vector3(),
    fig: null, phase: 'off', t: 0, played: [], skipped: [], sought: [], found: null, // played: every figure begun, in order (the checks read it)
    debug: { place: (name, scale = 1, hand = 1) => place(name, rig.length, show.anchor, show.f0, hand, scale), fits: (f) => fits(f), raw, along, deal: () => deal(), next: () => nextAct(), path: () => path, queue: (name) => { queued = name; }, // (queue: the act that comes after this rest, for the pictures)
      // what a point is too near, if anything: a keep-off of the dances (`ball`, `col`, `low`), the rift, or something solid (for the checks of the swims)
      hazard(p) { things = keepOff(); const W = game.world(), wrap = W.wrap || ((d) => d), bed = W.height(p.x, p.z);
        if (W.rift && W.rift.in(p.x, p.z) > -FIG.clear.rift + 1) return 'rift';
        for (const t of things) { const dx = wrap(p.x - t[0]), dz = wrap(p.z - t[2]), dy = t[4] === 'ball' ? p.y - t[1] : 0; if (dx * dx + dy * dy + dz * dz < t[3] * t[3] && !(t[4] === 'low' && p.y > bed + FIG.clear.high)) return `${t[4]} ${t.slice(0, 4).map((v) => +v.toFixed(1)).join(',')}`; }
        const q = p.clone(); W.pushOut(q, 0.3); return q.distanceToSquared(p) > 1e-8 ? 'solid' : null; } },
  };
  const lead = { pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, 1), speed: 0, lean: 0, side: new THREE.Vector3(1, 0, 0), calm: 1, yaw: 0, spin: 0, bank: FIG.bank };
  const _p = new THREE.Vector3(), _q = new THREE.Vector3(), _was = new THREE.Vector3(), drift = { dir: null, amount: 0, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false };
  let bag = [], move = null, spun = 0, path = null, dealt = null, arriveLean = 0, seeking = null; // seeking: the figure it has gone to open water for

  const speedFor = () => clamp(FIG.speed.base + FIG.speed.per * rig.length, FIG.speed.min, FIG.speed.max);
  // what the figure must keep clear of, now: [x, z, r, kind] where kind is 'col' (a vertical column), 'low' (a column it may pass over, high enough), or [x, y, z, r, 'ball']
  function keepOff() {
    const W = game.world(), C = FIG.clear, out = [], R = W.react || {};
    for (const sc of W.schools || []) if (sc.left > 0) out.push([sc.x ?? sc.hx, sc.y ?? sc.hy, sc.z ?? sc.hz, (sc.ball || 1) * 2.6 + 2 + C.swarm, 'ball']);
    for (const o of R.stations || []) out.push([o.cx ?? o.x, 0, o.cz ?? o.z, C.station, 'col']);
    for (const o of R.puzzles || []) out.push([o.x, 0, o.z, C.puzzle, 'col']);
    for (const o of R.fragments || []) if (!o.gone) out.push([o.x, 0, o.z, C.fragment, 'col']);
    if (R.mural) out.push([R.mural.cx ?? R.mural.x, 0, R.mural.cz ?? R.mural.z, C.mural, 'col']);
    for (const u of W.urns || []) if (!u.broken) out.push([u.x, 0, u.z, C.urn, 'col']);
    for (const p of W.quiet?.places || []) out.push([p.x, 0, p.z, p.R + (p.name === 'reef' ? C.reef : C.place), p.name === 'reef' ? 'col' : 'low']);
    if (W.bloom) out.push([W.bloom.x, 0, W.bloom.z, W.bloom.R + C.bloom, 'col']);
    const G = game.guard(); if (G && !G.done && G.pos) out.push([G.pos.x, 0, G.pos.z, C.keeper, 'col']);
    const S = game.sum(); if (S && S.pos) out.push([S.pos.x, 0, S.pos.z, C.keeper, 'col']);
    for (const h of game.foes?.()?.hooks || []) out.push([h.x, 0, h.z, FIG.swim.hook, 'col']); // a hook hangs on its line from the surface
    return out;
  }
  let things = [];
  // is a point clear enough for the curve to pass through it?
  function clearAt(p, solid = FIG.clear.solid) { // solid: the margin from anything standing
    const W = game.world(), C = FIG.clear, wrap = W.wrap || ((d) => d), bed = W.height(p.x, p.z);
    if (p.y < bed + C.bed || p.y > W.ceiling - C.top) return false;
    if (W.rift && W.rift.in(p.x, p.z) > -C.rift) return false;
    for (const t of things) {
      if (t[4] === 'ball') { const dx = wrap(p.x - t[0]), dy = p.y - t[1], dz = wrap(p.z - t[2]); if (dx * dx + dy * dy + dz * dz < t[3] * t[3]) return false; continue; }
      const dx = wrap(p.x - t[0]), dz = wrap(p.z - t[2]);
      if (dx * dx + dz * dz < t[3] * t[3] && !(t[4] === 'low' && p.y > bed + C.high)) return false;
    }
    if (!solid) return true;
    _q.copy(p); W.pushOut(_q, solid);
    return _q.distanceToSquared(p) < 1e-10;
  }
  function fits(fig, step = 0.3) {
    let next = 0;
    for (let i = 0; i < fig.pts.length; i++) { if (fig.cum[i] < next && i < fig.pts.length - 1) continue; next = fig.cum[i] + step; if (!clearAt(fig.pts[i])) return false; }
    if (fig.name === 'hang' && rig.length > fig.H + 0.1) { // turning about itself, a body longer than the upright line swings its lower part round: that circle must be clear too
      const r = rig.length - fig.H + fig.R, at = new THREE.Vector3();
      along(fig, fig.hold, at, new THREE.Vector3());
      for (let a = 0; a < 16; a++) if (!clearAt(_p.set(at.x + Math.sin(a * 0.3927) * r, fig.pts[0].y + fig.R, at.z + Math.cos(a * 0.3927) * r))) return false;
    }
    return true;
  }
  // the anchor: where the fish is (and the little way it glides on), lifted or moved out only as far as the flat figures need, at their own size
  function findAnchor() {
    const C = FIG.clear, W = game.world(), p0 = _p.copy(rig.pos).addScaledVector(rig.forward, rig.speed * FIG.ramp * 0.5), f0 = show.f0;
    const flats = ['eight', 'coil', 'ring'], tries = [];
    for (const r of C.nudge) for (let k = 0; k < (r ? C.turns : 1); k++) for (let up = 0; p0.y + up < W.ceiling - C.top; up += C.lift) tries.push([r, (k / C.turns) * TAU, up, up + r * 1.5]);
    tries.sort((a, b) => a[3] - b[3]);
    const at = new THREE.Vector3(), way = new THREE.Vector3();
    for (const [r, a, up] of tries) {
      at.set(p0.x + Math.sin(a) * r + f0.x * up * FIG.climb, p0.y + up, p0.z + Math.cos(a) * r + f0.z * up * FIG.climb);
      if (!clearAt(at)) continue;
      // moved out, the figures face the way it goes there: the way to an anchor behind the fish, with the figure facing on as the fish faced, turned
      // it twice on the spot (measured over the whole show, tools/idle_motion.mjs)
      way.set(at.x - rig.pos.x, 0, at.z - rig.pos.z); if (r === 0 || way.lengthSq() < 0.25) way.copy(f0); else way.normalize();
      if (flats.every((n) => fits(place(n, rig.length, at, way, 1, 1)))) return { at, lift: up, moved: r, f0: way.clone() };
    }
    return null;
  }
  // the next act: two or three dances, then a swim when one can be swum safely from here, never the same act twice running
  let danced = 0, due = 2, lastSwim = null;
  function nextAct() {
    if (danced >= due && swimSafe()) {
      const names = Object.keys(FIG.swim.acts).filter((n) => n !== lastSwim), name = names[Math.floor(Math.random() * names.length)];
      danced = 0; due = FIG.swim.every[0] + Math.floor(Math.random() * (FIG.swim.every[1] - FIG.swim.every[0] + 1)); lastSwim = name; return name;
    }
    danced++; return deal();
  }
  // can a swim be done from where the fish is: all the water it may cover clear, and inside the leash
  function swimSafe(p = rig.pos) {
    const W = game.world(), Sw = FIG.swim, at = new THREE.Vector3(), wrap = W.wrap || ((d) => d);
    things = keepOff();
    for (const r of [0, Sw.reach / 3, (Sw.reach * 2) / 3, Sw.reach]) for (let a = 0; a < (r ? 12 : 1); a++) for (const up of [0, Sw.high / 2, Sw.high]) {
      at.set(p.x + Math.sin(a * 0.5236) * r, 0, p.z + Math.cos(a * 0.5236) * r);
      at.y = Math.min(Math.max(p.y + up, W.height(at.x, at.z) + FIG.clear.bed), W.ceiling - FIG.clear.top - 0.01); // (the surface does not stop a swim: the rig keeps it under it; only the water under it is looked at)
      if (Math.hypot(wrap(at.x - show.home.x), wrap(at.z - show.home.z)) > Sw.leash - Sw.stray + 3) return false; // a swim may wander about `stray` from where it begins (the leash turns it back before that)
      if (!clearAt(at, Sw.solid)) return false;
    }
    return true;
  }
  function deal() { // the next figure: a shuffled round of all seven (and those of `often` again), never the same twice running
    if (!bag.length) { // (shuffled again, a few times at most, until no figure follows itself, in the round or across from the last one)
      for (let tries = 0; tries < 24; tries++) {
        bag = FIG.order.slice(); for (const [n, k] of Object.entries(FIG.often || {})) if (bag.includes(n)) for (let i = 0; i < k; i++) bag.push(n);
        for (let i = bag.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [bag[i], bag[j]] = [bag[j], bag[i]]; }
        if (bag[0] !== dealt && bag.every((n, i) => !i || n !== bag[i - 1])) break;
      }
    }
    return (dealt = bag.shift());
  }
  // a figure placed at the anchor, as big as there is room for, or null
  function sized(name) { // (either hand, the one dealt first: a figure that leans one way into something may fit the other way round)
    const hand = Math.random() < 0.5 ? 1 : -1;
    for (const k of FIG.shrink) for (const h of [hand, -hand]) { if (k < (FIG.small[name] ?? 1) - 1e-9) continue; const f = place(name, rig.length, show.anchor, show.f0, h, k); if (fits(f)) return f; }
    return null;
  }
  // open water for a figure that does not fit at the anchor (FIG.seek): where it does, within the leash, nearest first; or null. Changes nothing
  function roomFor(name, test = () => sized(name)) { // (test: whether the act can be placed at show.anchor; a swim's is swimSafe there)
    const K = FIG.seek, W = game.world(), wrap = W.wrap || ((d) => d), was = show.anchor.clone(), wasF = show.f0.clone(), p0 = rig.pos, tries = [];
    for (const r of K.ring) for (let k = 0; k < K.turns; k++) for (const up of K.up) if (Math.abs(up) * FIG.climb <= r) tries.push([r, (k / K.turns) * TAU, up, Math.hypot(r, Math.abs(up) * FIG.climb)]);
    tries.sort((a, b) => a[3] - b[3]);
    const at = new THREE.Vector3(), way = new THREE.Vector3(); let found = null;
    for (const [r, a, up] of tries) {
      at.set(p0.x + Math.sin(a) * r, p0.y + up, p0.z + Math.cos(a) * r);
      if (Math.hypot(wrap(at.x - show.home.x), wrap(at.z - show.home.z)) > FIG.swim.leash - K.margin || !clearAt(at)) continue;
      way.set(at.x - p0.x, 0, at.z - p0.z).normalize(); // (it faces the way it goes there, as an anchor moved out does)
      show.anchor.copy(at); show.f0.copy(way);
      if (test(at)) { found = { at: at.clone(), f0: way.clone(), name, from: p0.clone() }; break; }
    }
    show.anchor.copy(was); show.f0.copy(wasF);
    return found;
  }
  function begin(name) {
    things = keepOff();
    let fig = null;
    for (let i = 0; i < FIG.order.length && !fig; i++) {
      const n = i === 0 && name ? name : deal(); fig = sized(n);
      if (!fig && FIG.seek.acts.includes(n) && seeking !== n) { const room = roomFor(n); if (room) { show.sought.push({ name: n, from: room.from, to: room.at.clone() }); seeking = n; queued = n; show.anchor.copy(room.at); show.f0.copy(room.f0); arrive(); return; } } // off to open water for it
      if (!fig) show.skipped.push(n);
    }
    seeking = null;
    for (const n of FIG.order) if (!fig) fig = sized(n); // (every one of them, before giving up here)
    // nothing fits here any more (something has come near since the anchor was found): it does not rest here again and again, which was the fish
    // standing still in its last pose for rest after rest (George: 'the fish freezes in some poses some time'); it takes a new anchor, and goes there
    // (and where the new anchor is where it already is, it drifts on as a fish left alone does, and looks again: see 'hover')
    if (!fig) { _was.copy(show.anchor); settle(); if (show.phase === 'arrive' && show.anchor.distanceToSquared(_was) < 1) { show.phase = 'hover'; show.t = 0; show.focus.copy(rig.pos); } return; }
    perform(fig);
  }
  // a placed figure begun: from rest, or (the testing tool, begun where the head is) from the speed the head has
  function perform(fig, v0 = 0) {
    const v = clamp(Math.max(speedFor(), fig.len / FIG.least), FIG.speed.min, FIG.speed.max); // a figure bigger than the body (a short one's) is drawn a little quicker
    fig.laps = fig.name === 'hang' ? 1 : fig.name === 'ring' ? FIG.ring.laps : clamp(Math.round((FIG.least * v) / fig.len), 1, FIG.laps); fig.v = v;
    const H = FIG.hang, hold = fig.name === 'hang' ? H.still * 2 + H.spin : 0;
    // the moves: along the curve from s0 to s1 (with an ease in and out), or held still at s (the hang's turn)
    fig.moves = fig.name === 'hang'
      ? [{ s0: 0, p: profile(fig.hold, v0, v, FIG.ramp) }, { s0: fig.hold, hold, spin: true }, { s0: fig.hold, p: profile(fig.len - fig.hold, 0, v, FIG.ramp) }]
      : [{ s0: 0, p: profile(fig.len * fig.laps, v0, v, FIG.ramp) }];
    fig.total = fig.moves.reduce((a, m) => a + (m.spin ? m.hold : m.p.T), 0); fig.done = 0; // seconds it takes, and has taken (show.progress)
    show.fig = fig; show.phase = 'fig'; show.t = 0; spun = 0; mi = 0; show.played.push(fig.name); named(fig.name);
    show.focus.copy(fig.centre);
  }
  let mi = 0;
  // the testing tool's 'next': the rest of the lap it is on, quicker, and then the next figure. Not in the middle of the hang's turn: that is let finish first.
  function hurry() {
    const fig = show.fig, m = fig.moves[mi];
    if (m.spin) { fig.moves.splice(mi + 1); fig.moves.push({ s0: fig.hold, p: profile(fig.len - fig.hold, 0, fig.v * 1.8, FIG.ramp * 0.6) }); return; }
    const now = m.p.at(show.t), s = m.s0 + now.s, lap = fig.name === 'hang' ? fig.len : Math.ceil((s + 1e-6) / fig.len) * fig.len;
    fig.moves.splice(mi, fig.moves.length - mi, { s0: s, p: profile(lap - s, now.v, Math.max(fig.v * 1.8, now.v), FIG.ramp * 0.6) });
    show.t = 0; spun = 0;
  }
  function arrive(cruise = 0) { // from wherever the fish is to the anchor, the first time (cruise: as fast as this, the testing tool's way to open water)
    path = transit(rig.pos, rig.forward, show.anchor, show.f0);
    // a way that still bends the body past what it takes (an anchor close behind, after a swim): the figures there face another way, the one with the
    // widest way in (each figure is fitted again as it begins, so a heading that does not suit one leaves it out)
    if (path.tightest < FIG.transit) {
      const h0 = Math.atan2(show.f0.x, show.f0.z), f = new THREE.Vector3();
      for (let i = 1; i < 12 && path.tightest < FIG.transit; i++) {
        const h = h0 + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * (TAU / 12); f.set(Math.sin(h), 0, Math.cos(h));
        const p = transit(rig.pos, rig.forward, show.anchor, f); if (p.tightest > path.tightest) { path = p; show.f0.copy(f); }
      }
    }
    move = cruise ? glide(path.len, rig.speed, cruise) : profile(path.len, rig.speed, Math.max(speedFor(), Math.min(rig.speed, 2.5)), FIG.ramp); // from the speed it has (after a swim, it is moving)
    show.phase = 'arrive'; show.t = 0; show.focus.copy(show.anchor);
    lead.side.copy(rig.lean.w > 0 ? rig.lean.side : path.side); arriveLean = rig.lean.w;
  }
  // a side turned toward another about the way the head points, as far as `most` radians
  function turnSide(side, to, about, most) {
    const ang = Math.acos(clamp(side.dot(to), -1, 1));
    if (ang < 1e-4) return side.copy(to);
    const ax = _q.crossVectors(side, to); if (ax.lengthSq() < 1e-8) ax.copy(about);
    return side.applyAxisAngle(ax.normalize(), Math.min(ang, most)).normalize();
  }

  show.start = () => {
    show.on = true; bag = []; show.skipped = []; show.sought = []; seeking = null; queued = null; show.segs = run.segs; show.hurt = false; danced = 0; due = 2; show.home.copy(rig.pos);
    settle();
  };
  // a dance's anchor, where the fish is now (at the start, and after a swim)
  function settle() {
    show.f0.copy(rig.forward).setY(0); if (show.f0.lengthSq() < 1e-6) show.f0.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)); show.f0.normalize();
    things = keepOff();
    show.found = findAnchor();
    show.fig = null;
    if (show.found) { show.anchor.copy(show.found.at); show.f0.copy(show.found.f0); arrive(); } else { show.anchor.copy(rig.pos); show.phase = 'hover'; show.t = 0; show.focus.copy(rig.pos); } // nowhere clear: it drifts on, and looks again
  }
  show.stop = () => { show.on = false; show.forced = false; show.phase = 'off'; tool.want = 0; tool.going = null; }; // (where the testing tool's cycle is, is kept) // given back as it is: no grace, as there was no protection
  let queued = null, forcedAt = 0;
  // the testing tool: start at once, or go on to the next figure
  show.next = () => {
    show.forced = true; forcedAt = Date.now();
    if (!show.on) { show.start(); return 'The idle show: first a dance'; }
    queued = nextAct();
    if (show.phase === 'rest') show.t = FIG.rest;
    else if (show.phase === 'fig') hurry();
    else if (show.phase === 'swim') swimEnd();
    return ACT_NAMES[queued] || queued;
  };
  // the Workbench's button (FIG.tool): the next act of the cycle, begun at once and named as it begins (it used to name the act it would go on to and
  // play it only once the one under way had finished and the fish had swum to a new anchor, so presses quicker than that named one act and showed another)
  const tool = { i: 0, want: 0, going: null, since: Infinity, began: [] }; show.tooling = tool; // began: every act the tool began, in order (the checks read it)
  show.tool = () => {
    show.forced = true; forcedAt = Date.now();
    if (!show.on) show.start();
    show.home.copy(rig.pos); tool.want++; toolStep();
  };
  function named(name) { if (show.forced) say(null, ACT_NAMES[name]); }
  function say(name, text = `${ACT_ROOM[name]} needs more open water here`) { show.said.push(text); if (show.onSay) show.onSay(text); }
  function toolStep() {
    if (tool.going || tool.since < FIG.tool.least) return; // on its way to open water for the act named next, or the one just begun shown for a moment
    const T = FIG.tool.order, name = T[tool.i % T.length]; tool.i++; tool.want--; queued = null; things = keepOff();
    if (FIG.swim.acts[name]) {
      if (swimSafe()) { if (show.phase === 'swim') show.lastSwim = show.swim; swimStart(name); tool.since = 0; tool.began.push(name); return; }
      const room = roomFor(name, (at) => swimSafe(at)); // (its water not clear here: the nearest that is, as for a dance)
      if (room) { show.swim = null; show.anchor.copy(room.at); show.f0.copy(room.f0); tool.going = name; arrive(FIG.tool.speed); return; }
      say(name); return;
    }
    // a dance: where the head is, the way it heads on the level, from the speed it has; where the head is pointing up or down (cut in an upright loop,
    // or the hang) a dance begun level there turned the body's line on the spot, and the corner ran down the body as a kick: it is swum to a little
    // ahead instead (`ahead` metres, at the head's height), quickly, as to open water
    show.f0.copy(rig.forward).setY(0); if (show.f0.lengthSq() < 1e-6) show.f0.set(Math.sin(rig.yaw), 0, Math.cos(rig.yaw)); show.f0.normalize();
    show.anchor.copy(rig.pos); show.swim = null; show.focus.copy(rig.pos);
    const level = Math.abs(rig.forward.y) < FIG.tool.level, fig = level && sized(name);
    if (fig) { perform(fig, Math.min(rig.speed, FIG.tool.carry)); tool.since = 0; tool.began.push(name); return; }
    if (!level) for (const d of FIG.tool.ahead) { show.anchor.copy(rig.pos).addScaledVector(show.f0, d); if (clearAt(show.anchor) && sized(name)) { tool.going = name; arrive(FIG.tool.speed); return; } }
    show.anchor.copy(rig.pos);
    const room = roomFor(name);
    if (room) { show.anchor.copy(room.at); show.f0.copy(room.f0); tool.going = name; arrive(FIG.tool.speed); return; }
    say(name);
  }
  if (typeof window !== 'undefined') for (const type of ['keydown', 'pointerdown', 'wheel']) window.addEventListener(type, () => { if (show.forced && Date.now() > forcedAt) show.forced = false; }, { capture: true, passive: true });
  // run by main.js every frame: whether the show should be on. quiet: { long (nothing touched for QUIET.away), free (in a dive, nothing paused or open) }
  show.act = () => (show.phase === 'swim' ? show.swim.name : show.fig?.name || null); // what it is doing now
  show.progress = () => (show.phase === 'fig' && show.fig ? clamp(show.fig.done / show.fig.total, 0, 1) : show.phase === 'rest' && show.fig ? 1 : 0); // how far through the figure it is
  show.watch = (quiet) => {
    const G = game.guard(), S = game.sum(), fighting = (G && !G.done && G.state?.danger > 0.05) || (S && S.state?.danger > 0.05);
    if (show.on && run.segs < show.segs) { show.hurt = true; show.stop(); } // hurt while it performs: the show is over, and the fish is the player's
    if (!quiet.long) show.hurt = false; // (and it waits for the player to have touched something before it performs again)
    if (show.on) show.segs = run.segs;
    const want = quiet.free && !show.hurt && (show.forced || (show.allow && quiet.long && (show.on || !fighting)));
    if (want && !show.on) show.start(); else if (!want && show.on) show.stop();
  };

  // one step: where the head goes this frame. Returns the input rig.update takes.
  show.step = (dt) => {
    tool.since += dt; if (tool.want) toolStep();
    if (show.phase === 'swim') { if (run.segs < show.segs) { show.hurt = true; show.stop(); return null; } show.t += dt; return swimStep(dt); }
    if (run.segs < show.segs) { show.hurt = true; show.stop(); return null; } // hurt between two frames' watching: given back at once (step falls to the player's input)
    show.t += dt; lead.spin = 0; lead.calm = FIG.calm;
    const f0 = show.f0; lead.yaw = Math.atan2(f0.x, f0.z);
    if (show.phase === 'hover') { // nowhere clear to perform: it drifts on as a fish left alone does (it used to hang dead still, six seconds at a time),
      // and looks again every rest; as it drifts, the water round it changes
      if (show.t > FIG.rest) { settle(); if (show.phase !== 'hover') return show.step(0); show.t = 0; }
      return drift;
    }
    if (show.phase === 'arrive') {
      const m = move.at(show.t);
      // swum upright: a side carried from what went before is let go over half a second (it was held at 1 the whole way, turning toward the anchor's side,
      // and on a way that climbed or turned back that side came to lie along the body, which then rolled over on itself)
      along(path, Math.min(m.s, path.len - 1e-6), lead.pos, lead.dir); lead.speed = m.v; lead.lean = Math.max(0, arriveLean - show.t * 2);
      turnSide(lead.side, _p.crossVectors(UP, lead.dir).lengthSq() > 1e-6 ? _p.normalize() : path.side, lead.dir, 4 * dt);
      if (show.t >= move.T) { lead.pos.copy(show.anchor); lead.dir.copy(f0); show.phase = 'rest'; show.t = FIG.rest - FIG.first;
        if (tool.going) { const n = tool.going; tool.going = null; queued = null; things = keepOff(); // (the testing tool: no rest, it begins as it arrives)
          if (FIG.swim.acts[n]) { show.home.copy(rig.pos); if (swimSafe()) { swimStart(n); tool.since = 0; tool.began.push(n); return swimStep(dt); } say(n); }
          else { const fig = sized(n); if (fig) { perform(fig, move.end || 0); tool.since = 0; tool.began.push(n); } else say(n); } } }
      return { lead };
    }
    if (show.phase === 'rest') {
      lead.pos.copy(show.anchor); lead.dir.copy(f0); lead.speed = 0; lead.lean = rig.lean.w; turnSide(lead.side, _p.crossVectors(UP, f0).normalize(), f0, 3 * dt);
      if (show.t >= FIG.rest) { const q = queued || nextAct(); queued = null; if (FIG.swim.acts[q]) { swimStart(q); return swimStep(dt); } begin(q); }
      if (show.phase !== 'fig') return show.phase === 'hover' ? drift : { lead }; // (resting still, or, nothing fitting here, off to a new anchor)
    }
    const fig = show.fig, H = FIG.hang;
    fig.done += dt;
    lead.lean = fig.plane ? 1 : 0; lead.side.copy(fig.side);
    let m = fig.moves[mi], s, v;
    if (m.spin) { // it hangs, and turns once about itself
      const u = clamp((show.t - H.still) / H.spin, 0, 1), turn = TAU * u * u * (3 - 2 * u);
      lead.spin = turn - spun; spun = turn; lead.calm = H.calm; s = m.s0; v = 0;
      if (show.t >= m.hold) { spun = 0; mi++; show.t = 0; }
    } else {
      const at = m.p.at(show.t); s = m.s0 + at.s; v = at.v;
      if (show.t >= m.p.T) { s = m.s0 + m.p.D; v = 0; mi++; show.t = 0; }
    }
    along(fig, s, lead.pos, lead.dir); lead.speed = v; if (fig.lean) lead.lean = fig._lean;
    if (spun) { const c = Math.cos(spun), sn = Math.sin(spun), sx = fig.side.x, sz = fig.side.z; lead.side.set(sx * c + sz * sn, 0, -sx * sn + sz * c); lead.yaw += spun; }
    if (mi >= fig.moves.length) { lead.pos.copy(show.anchor); lead.dir.copy(f0); show.phase = 'rest'; show.t = 0; mi = 0; }
    return { lead };
  };
  // ---- the swims: as the show was before (adrift in main.js), steered by pretend input; leashed, and shy of anything that can hurt or be disturbed
  const swimInp = { dir: { x: 0, y: 0, z: 1 }, amount: 1, vertical: 0, sprint: false, gentle: true, coil: 0, tight: false, bite: false, aim: null, bank: FIG.bank };
  function swimStart(name) {
    show.swim = { name, t: 0, T: FIG.swim.acts[name], at: rig.pos.clone(), turn: rig.yaw, path: [] };
    show.phase = 'swim'; show.t = 0; show.fig = null; show.played.push(name); things = keepOff(); show.focus.copy(rig.pos); named(name);
  }
  function swimEnd() { show.lastSwim = show.swim; show.swim = null; settle(); } // the next dance takes its anchor where the fish now is
  function swimStep(dt) {
    const Sw = FIG.swim, S = show.swim, p = rig.pos, o = swimInp, W = game.world(), wrap = W.wrap || ((d) => d);
    S.t += dt; const t = S.t, kind = S.name;
    if (S.path.length < 4000) S.path.push([p.x, p.y, p.z]);
    let rate = 0; o.vertical = 0; o.coil = 0; o.amount = 1;
    if (kind === 'swim-eight') rate = (t < S.T / 2 ? 1 : -1) * 0.84; // one ring to the left, one to the right
    else if (kind === 'swim-rise') { rate = 0.9; o.vertical = Math.sin((t / S.T) * Math.PI * 2) * 0.8; } // a ring that climbs and comes down again
    else if (kind === 'swim-coil') { rate = 0.5; o.coil = t > 0.4 && t < 3.6 ? 1 : 0; } // drawn up into itself, and let go
    else rate = 1.3 * Math.sin(t * 2.1); // a long wave
    if (t < Sw.lead + rig.length / Math.max(rig.speed, 1)) rig.calm = Math.min(rig.calm, FIG.calm); // and the wave stays gentle until the tail is out of them too
    // something standing ahead, felt first because it comes first: along the way the head will really go if nothing changes (from rig.yaw and the rate it
    // is turning at: the wanted way runs ahead of the head in a turn, and a ring curving onto a column never saw it straight ahead), at the head and at
    // `feel` steps out to `ahead`, how far each point is pushed out of anything standing within `wide`, and to which side. Only the push across the way
    // counts: a point past a column's middle is pushed on ahead, which said nothing. A column met head on, or the leash pulling home past one, had the
    // head driven into it and held there by the rig, the body wrapping round it (tools/idle_fn.mjs, the mixed show from -40,10)
    let across = 0, push = 0, stone = 0;
    { let h = rig.yaw, x = p.x, z = p.z; const step = Sw.ahead / Sw.feel, w = clamp(rig.yawRate, -3, 3) / Math.max(rig.speed, 1);
      for (let i = 0; i <= Sw.feel; i++) {
        if (i) { h += w * step; x += Math.sin(h) * step; z += Math.cos(h) * step; }
        const hx = Math.sin(h), hz = Math.cos(h), f = _p.set(x, p.y, z), q = _q.copy(f); W.pushOut(q, Sw.wide);
        const dx = q.x - f.x, dz = q.z - f.z, dy = q.y - f.y; if (dx * dx + dz * dz < 1e-8) { if (dy > 1e-4) { o.vertical = Math.max(o.vertical, Sw.over); o.coil = 0; } continue; } // (over a column's top: up, and no coiling down onto it)
        const near = 1 - (i / Sw.feel) * 0.6, lat = dx * hz - dz * hx; // across the way: + is the way S.turn grows
        across += (Math.abs(lat) > 1e-3 ? lat : Math.hypot(dx, dz) * (across >= 0 ? 1 : -1)) * near; push += Math.hypot(dx, dz) * near; stone = Math.max(stone, near * Math.min(1, Math.hypot(dx, dz) / Sw.wide + 0.5));
        o.vertical = Math.max(o.vertical, 0.5); } }
    const toward = (x, z, k) => { const a = Math.atan2(wrap(x - p.x), wrap(z - p.z)); S.turn += clamp(Math.atan2(Math.sin(a - S.turn), Math.cos(a - S.turn)), -1, 1) * k * dt; };
    const far = Math.hypot(wrap(S.at.x - p.x), wrap(S.at.z - p.z)), home = Math.hypot(wrap(show.home.x - p.x), wrap(show.home.z - p.z));
    if (stone) { // turned aside from what stands ahead, slower, and its own figure gives way. Met nearly head on while the leash or the way back is pulling
      // it round, it goes round on the side they pull to: turned the other way, the two cancelled and the head was driven into the column
      const back = home > Sw.leash - 6 ? show.home : far > Sw.stray ? S.at : null;
      let way = Math.sign(across || 1);
      if (back && Math.abs(across) < push * Sw.side) { const a = Math.atan2(wrap(back.x - p.x), wrap(back.z - p.z)) - rig.yaw; way = Math.sign(Math.sin(a)) || way; }
      S.turn += way * Sw.turn * clamp(Math.abs(across) * 3, 0.6, 1.5) * dt; o.coil = 0; o.amount = Math.min(o.amount, 1 - Sw.slow * stone); }
    S.turn += rate * dt * smooth(0, Sw.lead, t) * (1 - Sw.give * stone); // swum out straight at first, so the body is drawn out of the dance's last bends before it turns
    if (far > Sw.stray) toward(S.at.x, S.at.z, 1.6); // it does not wander off (as it always did)
    if (home > Sw.leash - 6) toward(show.home.x, show.home.z, Sw.turn * clamp((home - Sw.leash + 6) / 3, 0, 2)); // the leash
    if (home > Sw.leash - 2) { o.coil = 0; o.amount = Math.min(o.amount, 0.5); }
    // shy: away from anything within its keep-off and `shy` more, harder the nearer
    let ax = 0, az = 0;
    for (const h of things) {
      const hx = wrap(p.x - h[0]), hz = wrap(p.z - h[2]), d = Math.hypot(hx, hz), r = h[3] + Sw.shy;
      if (d >= r || (h[4] === 'ball' && Math.abs(p.y - h[1]) > r) || (h[4] === 'low' && p.y > W.height(p.x, p.z) + FIG.clear.high)) continue;
      const k = (r - d) / Sw.shy; ax += (hx / (d || 1)) * k; az += (hz / (d || 1)) * k;
    }
    // and nothing standing over it, ahead or where it is (a lintel): rising into one, the head was pushed down onto the body behind it, which folded
    for (const k of [0, 0.5, 1]) { const f = _p.set(p.x + Math.sin(S.turn) * Sw.ahead * k, p.y + 1.2, p.z + Math.cos(S.turn) * Sw.ahead * k), q = _q.copy(f); W.pushOut(q, 0.6);
      if (q.distanceToSquared(f) > 1e-8) { o.vertical = -0.4; S.under = 0.6; } }
    if (S.under > 0) { S.under -= dt; o.vertical = Math.min(o.vertical, -0.4); }
    if (ax || az) { const a = Math.atan2(ax, az), k = Math.min(1.5, Math.hypot(ax, az)); S.turn += clamp(Math.atan2(Math.sin(a - S.turn), Math.cos(a - S.turn)), -1, 1) * Sw.turn * k * dt; o.coil = 0; }
    const ending = t > S.T - Sw.ease; // the end of a swim: back toward clear water where it began, slower
    if (ending) { toward(S.at.x, S.at.z, 1.2 * (1 - Sw.give * stone)); o.coil = 0; o.amount = Math.min(o.amount, clamp((S.T - t) / Sw.ease, 0.25, 1)); }
    o.vertical = o.vertical || clamp((S.at.y - p.y) * 0.5, -0.6, 0.6);
    // the way it wants never runs more than `lag` ahead of the way it heads: the rig turns as hard as it can from about a radian off, and what was wound
    // up past that had to be unwound before a column ahead could turn it the other way (it was a radian and a half ahead when one was met head on)
    { const d = Math.atan2(Math.sin(S.turn - rig.yaw), Math.cos(S.turn - rig.yaw)); S.turn = rig.yaw + clamp(d, -Sw.lag, Sw.lag); }
    o.dir.x = Math.sin(S.turn); o.dir.z = Math.cos(S.turn);
    if (t >= S.T) swimEnd();
    return o;
  }
  return show;
}
