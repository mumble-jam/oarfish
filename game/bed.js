// The shape of the bed: dunes, hollows and drifted sand (the owner, 1 Dec: 'it's a bit frustrating that the bottom is so flat'; the job "Bed 1", 4 Dec).
// SHAPE ONLY, and worked out ONCE, when a band is laid: nothing here runs while the dive plays (the bed's height reads one small table more).
//
// How it is made, in two steps, so that nothing anyone has placed moves (every placed thing keeps its x and z; only heights change):
//  Everything is placed on the bed as it was (so every choice, even one made by how high something stands, is made as before). Then, once the
//  stonework stands (world.js `shapeBed`, just before the rocks), two tables of heights are added at every corner of the bed's 3 m cells:
//  A. `lift`: the shelf falls toward the rift (`slope`): the land drops `drop` metres over `reach` metres to the rift's edge, so the way down reads
//     from the lie of the land. Everything already standing goes down with it, by the table under its own foot, and the table is made level over
//     every claimed ground and built place (a ruin, a pen, the nest...), so a ruin goes down whole and nothing in it leans or parts.
//  B. `form`: the shape itself:
//     - dunes: long low waves across the band (`dune`), their steep side facing down-current (the way from the start to the rift), crossed by a
//       second wave, coming and going in fields (`field`), and broad swells under them (`swell`);
//     - round every big thing that stands (a column, a post, a big rock): sand drifted against its up-current side (`drift`), a scour hollow in its
//       lee (`hollow`), and a shallow pit round its foot (`pit`);
//     - fallen columns and some ruin blocks half buried: the bed rises round them (`mound`); they do not move;
//     - levelled ground: under every place that is built (a paved way, a pen, a podium, a basin, a market table, the nest, the rift's shelf) the
//       dunes and drifts fade out over a soft skirt, so it stands on the ground it was built on, level as it was laid, never tilted;
//     - and every piece that touches the bed holds its corners: paving and low stone exactly where it was (`hold`), what stands may be buried a
//       little by a drift but never undermined (`bury`, up to `cap` of how tall it stands), and loose rubble and sherds are set down again on the new
//       sand (`loose`). The pieces' own feet are found from the bed as it was (`keeps`), corner by corner, the way the bed is drawn.
// Everything in A and B is written down as plain numbers in `plan` (world.bed.plan): the band's waves, the features, the levelled circles and the feet
// that are held. `gridOf(plan, ctx)` makes the table from that plan alone (the build itself goes through it), so a world frozen to a file keeps its
// bed by saving `world.bed.plan` (JSON) and handing it back as `BED.load[band]` before the band is laid: the same table, to the byte (tools/bed_check.mjs
// proves the round trip). Hand-editing it is editing that list: move a drift, delete a pit, add a `level` circle.
//
// The switch: the Workbench's "Bed: bold / gentle / flat" (`#dev-bed`, localStorage['oarfish.bed'] 'bold' | 'gentle' | 'flat', bold as shipped; a stored
// 'dunes', the old switch's word, reads as bold), read by main.js before any band is laid and taking effect on the next band laid. Bold is the shape that
// reads at play distance (`BED.bold`, 4 Dec, the job "dome"); gentle is the first night's numbers (`BED.bands`); flat is the bed as it was, byte for byte
// (nothing of A or B is made). `OARFISH_BED=bold|gentle|flat` sets it in the Node tools (tools/headless.mjs).

export const BED = {
  style: 'bold', // 'bold' | 'gentle' | 'flat'; main.js sets it from the Workbench's switch before any band is laid
  get on() { return this.style !== 'flat'; }, // (shaped at all: world.js asks this)
  set on(v) { this.style = v ? (this.style === 'flat' ? 'bold' : this.style) : 'flat'; },
  styles: ['bold', 'gentle', 'flat'],
  key: 'oarfish.bed',
  load: {}, // a band's saved plan (`world.bed.plan`), by band index, to lay that band's bed from instead of working it out
  skirt: { site: 6, piece: 5, level: 6 }, // m: over how far the dunes fade back in round a claimed ground, round a piece on the bed, round a levelled place
  rift: { from: -22, to: -14 }, // metres inside the rift's line (negative: outside) between which the shaping fades out toward the rift's own shelf
  contact: 0.3, // a piece touches the bed if its foot is less than this over the bed (as it was drawn)
  hold: 0.8, // ...and if it stands less than this high it is held exactly (paving, kerbs, pens, coins, slabs): nothing of the shape under it
  capOf: 0.3, // what stands taller may be buried by a drift up to this part of its height...
  capMost: 0.5, // ...and never more than this
  tall: 1.2, // a thing standing at least this high over the bed has a drift, a hollow and a pit round it
  passes: 12, // how many times the feet are gone round to hold them (bed_check measures what is left)
  // a foot the passes cannot hold (a steep face beside a pinned corner: it can be neither lifted out of the hollow nor let down from the drift) gets
  // a pad: the shape faded to nothing round it (its sampled reach and a cell and a half, back over `skirt` m), so it stands on the bed it was built on,
  // gone down with the fall. Done `rounds` times at most (a pad can only bring the bed nearer the flat bed's, so it settles in one or two).
  pad: { skirt: 4, rounds: 4, wide: 1.45 },
  // (bold) how the drawn bed tells a dune's two faces apart (world.js, where the bed's triangles are coloured): a face's colour times 1 - lee * (how far
  // it is turned down-current: the sine of its slope that way), held between dark and light. A sun nearly overhead (main.js SUN_OFFSET, 71 degrees up)
  // and the sand's own mottle leave a 20-degree lee only a few per cent darker than the flat: this is what makes the planes read, in every band, sun or not.
  faces: { lee: 1.1, dark: 0.72, light: 1.1 },
  // Per band (0 the sunlight zone .. 4 the palace): GENTLE, the first night's numbers. dune: len (m, crest to crest), amp (m, half the height crest to
  // trough), skew (how much steeper the lee is than the back), cross (a second wave turned `turn` rad, as a part of amp), field (how much the dunes fade
  // between fields; 0 never, 1 to nothing), fieldLen (m); swell: broad rises and dips under them (amp m, len m); drift/hollow/pit/mound: heights in m;
  // slope: the fall to the rift (drop m over reach m), none on the last band.
  bands: [
    { mood: 'the sunlight zone: clean rippled sand waves, a metre or so high', dune: { len: 28, amp: 0.55, skew: 0.38, cross: 0.28, turn: 0.5, field: 0.5, fieldLen: 100 }, swell: { amp: 0.3, len: 70 }, drift: 0.45, hollow: 0.3, pit: 0.32, mound: 0.4, slope: { drop: 2.0, reach: 50 } },
    { mood: 'the edge of light: the currents comb it, tighter, sharper waves', dune: { len: 22, amp: 0.45, skew: 0.5, cross: 0.2, turn: 0.4, field: 0.4, fieldLen: 72 }, swell: { amp: 0.25, len: 48 }, drift: 0.55, hollow: 0.38, pit: 0.38, mound: 0.38, slope: { drop: 2.2, reach: 46 } },
    { mood: 'the 3rd band: rougher, broken hummocks round the Keeper', dune: { len: 20, amp: 0.4, skew: 0.3, cross: 0.45, turn: 0.9, field: 0.35, fieldLen: 48 }, swell: { amp: 0.35, len: 40 }, drift: 0.4, hollow: 0.35, pit: 0.45, mound: 0.45, slope: { drop: 2.5, reach: 44 } },
    { mood: 'deep twilight: a silt plain, long low swells', dune: { len: 40, amp: 0.3, skew: 0.2, cross: 0.2, turn: 0.6, field: 0.5, fieldLen: 72 }, swell: { amp: 0.2, len: 72 }, drift: 0.3, hollow: 0.25, pit: 0.3, mound: 0.3, slope: { drop: 2.5, reach: 50 } },
    { mood: 'the palace: near still, the faintest swell', dune: { len: 48, amp: 0.22, skew: 0.15, cross: 0.15, turn: 0.7, field: 0.5, fieldLen: 72 }, swell: { amp: 0.15, len: 72 }, drift: 0.25, hollow: 0.2, pit: 0.25, mound: 0.3, slope: null },
  ],
  // BOLD (as shipped since the job "dome", 4 Dec; the owner: 'it's a bit frustrating that the bottom is so flat', and the gentle bed did not read).
  // dune: a real dune's section instead of a sum of sines: a long windward back rising over (1 - lee) of the wave, a short lee face (`lee`, a part of
  // the wave) falling from a sharp brink to a soft toe, so the two faces are two planes that catch the light differently; its crests wander (`wob`
  // rad of phase over `wobLen` m along the crest) and its height comes and goes in fields (`field`, `fieldLen`). bowls: broad hollows in open ground
  // (n per 144 m square, radius r m, depth h m). pit: the bowl round a tall foot, `at` m out past its skin, `wide` m wide (wider than the first
  // night's: inside 3 m the drawn bed's corners are the foot's own, and the foot is held). slope.steps: the fall to the rift taken in that many
  // shelves, each riser `riser` m across, instead of one even tilt.
  bold: [
    { mood: 'the sunlight zone: clean sand dunes, crests of one and a half to two and a half metres, a steep lee toward the rift', dune: { len: 34, amp: 1.25, lee: 0.28, cross: 0.16, turn: 0.55, field: 0.35, fieldLen: 102, wob: 0.9, wobLen: 68 }, swell: { amp: 0.35, len: 68 }, bowls: { n: 3, r: [8, 12], h: [0.9, 1.4] }, drift: 1.0, hollow: 0.6, pit: 0.7, pitAt: 3.0, pitWide: 3.2, mound: 0.6, slope: { drop: 3.6, reach: 52, steps: 2, riser: 5 }, limit: 0.7 },
    { mood: 'the edge of light: the currents comb it, tighter, sharper dunes', dune: { len: 26, amp: 0.9, lee: 0.25, cross: 0.14, turn: 0.4, field: 0.35, fieldLen: 72, wob: 0.7, wobLen: 48 }, swell: { amp: 0.3, len: 48 }, bowls: { n: 3, r: [6, 9], h: [0.7, 1.1] }, drift: 1.0, hollow: 0.6, pit: 0.7, pitAt: 3.0, pitWide: 3.0, mound: 0.55, slope: { drop: 3.0, reach: 46, steps: 2, riser: 6 }, limit: 0.7 },
    { mood: 'the 3rd band: rougher, broken hummocks round the Keeper', dune: { len: 22, amp: 0.6, lee: 0.34, cross: 0.55, turn: 0.95, field: 0.35, fieldLen: 48, wob: 1.1, wobLen: 36 }, swell: { amp: 0.45, len: 40 }, bowls: { n: 5, r: [5, 8], h: [0.7, 1.1] }, drift: 0.8, hollow: 0.55, pit: 0.75, pitAt: 3.0, pitWide: 3.0, mound: 0.6, slope: { drop: 3.2, reach: 44, steps: 2, riser: 5 }, limit: 0.75 },
    { mood: 'deep twilight: a silt plain, long low swells and wide shallow pans', dune: { len: 44, amp: 0.55, lee: 0.36, cross: 0.2, turn: 0.6, field: 0.45, fieldLen: 88, wob: 0.6, wobLen: 72 }, swell: { amp: 0.35, len: 72 }, bowls: { n: 3, r: [10, 14], h: [0.8, 1.2] }, drift: 0.6, hollow: 0.4, pit: 0.5, pitAt: 3.0, pitWide: 3.0, mound: 0.45, slope: { drop: 3.0, reach: 50, steps: 2, riser: 7 }, limit: 0.6 },
    { mood: 'the palace: near still, long faint swells', dune: { len: 48, amp: 0.32, lee: 0.4, cross: 0.15, turn: 0.7, field: 0.5, fieldLen: 72, wob: 0.5, wobLen: 72 }, swell: { amp: 0.22, len: 72 }, bowls: { n: 2, r: [10, 14], h: [0.4, 0.6] }, drift: 0.4, hollow: 0.3, pit: 0.35, pitAt: 3.0, pitWide: 3.0, mound: 0.4, slope: null, limit: 0.5 },
  ],
};

// the switch as stored: 'bold' | 'gentle' | 'flat' (a stored 'dunes', from the two-state switch, is the default)
export const readBed = (store) => { const v = store.get(BED.key, 'bold'); return BED.styles.includes(v) ? v : v === false || v === 'off' ? 'flat' : 'bold'; };
const SAY = { bold: 'Bed: bold dunes, hollows and drifted sand, from the next band laid (go to a band, or a new descent).', gentle: 'Bed: gentle, the first night\'s low dunes, from the next band laid (go to a band, or a new descent).', flat: 'Bed: flat, as it was, from the next band laid (go to a band, or a new descent).' };
export function bedButton(doc, store, say) {
  const b = doc.createElement('button'); b.type = 'button'; b.id = 'dev-bed';
  const text = () => { b.textContent = `Bed: ${BED.style}`; b.setAttribute('aria-pressed', String(BED.on)); b.title = 'bold / gentle / flat'; };
  text();
  b.addEventListener('click', () => { BED.style = BED.styles[(BED.styles.indexOf(BED.style) + 1) % BED.styles.length]; store.set(BED.key, BED.style); text(); say?.(SAY[BED.style]); });
  return { button: b, draw: text };
}

const smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k));
const rngOf = (seed) => { let s = seed >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
// the dune's profile along its wave: a gentle back and a steeper lee (a sawtooth's first terms), scaled to a half height of 1
const NORM = new Map();
const profileOf = (skew) => { if (!NORM.has(skew)) { let m = 0; for (let i = 0; i < 720; i++) { const p = (i / 720) * Math.PI * 2; m = Math.max(m, Math.abs(Math.sin(p) + skew * Math.sin(2 * p) + 0.6 * skew * skew * Math.sin(3 * p))); } NORM.set(skew, m); }
  const n = NORM.get(skew); return (p) => -(Math.sin(p) + skew * Math.sin(2 * p) + 0.6 * skew * skew * Math.sin(3 * p)) / n; };
// Bold: a dune's own section along its wave (phase p, 2π a wave; the water goes the way p grows): the windward back rises from the trough over 1 - lee
// of the wave (a long, gentle, even plane), the lee falls from a sharp brink (steepest at the top, as a slip face) to a soft toe; half height 1.
const duneOf = (lee) => (p) => { const t = ((p / (Math.PI * 2)) % 1 + 1) % 1, back = 1 - lee;
  if (t < back) { const u = t / back; return -1 + 2 * (0.35 * u + 0.65 * smooth(u)); }
  const v = (t - back) / lee; return 1 - 2 * (0.5 * v * (2 - v) + 0.5 * smooth(v)); };
// a wave across a square of `size` that meets itself at the seam: whole numbers of waves along x and z, as near `len` long and along (dx, dz) as they allow
const waveOf = (size, dx, dz, len, ph) => { const n = size / len; let kx = Math.round(dx * n), kz = Math.round(dz * n); if (!kx && !kz) kx = 1; return { k: [kx, kz], ph: +ph.toFixed(6), len: +(size / Math.hypot(kx, kz)).toFixed(3) }; };

// The fall to the rift (step A): how much lower the bed lies at d metres outside the rift's widest outline. Flat at -drop for the last 6 m (the shelf
// the rift's own lip levels out to), easing back to 0 at `reach`.
// Bold (`steps`): the same drop taken in `steps` shelves, a riser `riser` m across at the middle of each part of the reach, level treads between.
const fallAt = (S, d) => { if (!S.steps) return -S.drop * (1 - smooth((d - 6) / S.reach));
  let f = -S.drop; for (let i = 0; i < S.steps; i++) f += (S.drop / S.steps) * smooth((d - 6 - S.reach * (i + 0.5) / S.steps) / S.riser + 0.5); return f; };
// metres from (x, z) to the rift's widest outline (o: its middle, across nx nz, half its length, half its widest width)
const outside = (o, wrap) => (x, z) => { const dx = wrap(x - o.x), dz = wrap(z - o.z), a = dx * o.nx + dz * o.nz, u = dx * o.nz - dz * o.nx; return Math.hypot(Math.max(0, Math.abs(u) - o.half), Math.max(0, Math.abs(a) - o.wide)); };

// The plan of a band's bed, worked out from the band as it stands. ctx: { floor, seed, size, cell, spawn, goal, rift ({ x, z, nx, nz, half, wide } or null),
// sites [[x, z, r, tag]], levels [[x, z, r]] (places built that must stand level), pieces [{ list, x, z, y, foot, top, r, kind }], tall [{ x, z, r, top }]
// (upright solids), lying [{ x, z, r }] (solids lying on the bed: fallen columns), rocks [{ x, z, r }] }. A generator (yields now and then).
export function* planSteps(ctx) {
  const bold = BED.style === 'bold', BS = bold ? BED.bold : BED.bands, B = BS[ctx.floor] || BS[0], T = ctx.size, wrap = (d) => d - T * Math.round(d / T), r = rngOf(ctx.seed * 977 + ctx.floor * 7919 + 80021); // (a run of its own: nothing else in the band draws from it)
  // which way the water goes over this band: from the start toward the way down, turned a little by chance
  let wx = wrap(ctx.goal.x - ctx.spawn.x), wz = wrap(ctx.goal.z - ctx.spawn.z); const wl = Math.hypot(wx, wz) || 1; wx /= wl; wz /= wl;
  { const t = (r() - 0.5) * 0.5, c = Math.cos(t), s = Math.sin(t); [wx, wz] = [wx * c + wz * s, -wx * s + wz * c]; }
  const turn = (a) => { const c = Math.cos(a), s = Math.sin(a); return [wx * c + wz * s, -wx * s + wz * c]; };
  const D = B.dune, tau = Math.PI * 2;
  const waves = {
    dune: bold ? { ...waveOf(T, wx, wz, D.len, r() * tau), amp: D.amp, lee: D.lee } : { ...waveOf(T, wx, wz, D.len, r() * tau), amp: D.amp, skew: D.skew },
    cross: { ...waveOf(T, ...turn(D.turn), D.len * 1.6, r() * tau), amp: D.amp * D.cross },
    field: { ...waveOf(T, ...turn(1.15), D.fieldLen, r() * tau), amp: D.field },
    swell: [waveOf(T, ...turn(0.8), B.swell.len, r() * tau), waveOf(T, ...turn(-0.7), B.swell.len * 1.3, r() * tau)].map((w) => ({ ...w, amp: B.swell.amp })),
  };
  if (bold) { // (drawn after the first night's, so a gentle plan is drawn as it was)
    waves.wob = { ...waveOf(T, ...turn(Math.PI / 2 + 0.25), D.wobLen, r() * tau), amp: D.wob }; // the crests wander: their phase moved along the crest
    const n = Math.max(1, Math.round(B.bowls.n * (T / 144) ** 2)); waves.bowls = [];
    for (let i = 0; i < n; i++) waves.bowls.push({ x: +(r() * T).toFixed(3), z: +(r() * T).toFixed(3), r: +(B.bowls.r[0] + r() * (B.bowls.r[1] - B.bowls.r[0])).toFixed(3), h: +(B.bowls.h[0] + r() * (B.bowls.h[1] - B.bowls.h[0])).toFixed(3) });
  }
  const R2 = (n) => +n.toFixed(3);
  const features = [];
  // round what stands tall: a drift up-current, a hollow in its lee, a pit round its foot (the drift side half filled)
  const stands = bold
    ? (x, z, rad, scale = 1) => { features.push({ k: 'drift', x: R2(x), z: R2(z), r: R2(rad), h: R2(B.drift * scale), len: R2(8 + rad * 3), wide: R2(rad + 3.5), ramp: 4 }, // (bold: a longer, wider drift, a deeper scour and a bowl round the foot wide enough for the 3 m cells to draw)
      { k: 'hollow', x: R2(x), z: R2(z), r: R2(rad), h: R2(B.hollow * scale), at: R2(rad + 4), wide: 4.5 }, { k: 'pit', x: R2(x), z: R2(z), r: R2(rad), h: R2(B.pit * scale), at: R2(rad + B.pitAt), wide: B.pitWide }); }
    : (x, z, rad, scale = 1) => { features.push({ k: 'drift', x: R2(x), z: R2(z), r: R2(rad), h: R2(B.drift * scale), len: R2(5 + rad * 2.5), wide: R2(rad + 2.2) },
    { k: 'hollow', x: R2(x), z: R2(z), r: R2(rad), h: R2(B.hollow * scale), at: R2(rad + 2.6), wide: 3.4 }, { k: 'pit', x: R2(x), z: R2(z), r: R2(rad), h: R2(B.pit * scale), at: R2(rad + 1.7), wide: 2.4 }); };
  for (const t of ctx.tall) stands(t.x, t.z, t.r, t.r > 1.2 ? 1.25 : 1);
  for (const k of ctx.rocks) stands(k.x, k.z, k.r, bold ? 1 : 1.3);
  yield;
  for (const l of ctx.lying) features.push({ k: 'mound', x: R2(l.x), z: R2(l.z), r: R2(l.r), h: R2(B.mound), wide: R2(l.r + 2.2) });
  // some ruin blocks half buried: one in three of the low walls standing on the bed, by its place in the list (no number drawn)
  ctx.pieces.forEach((p, i) => { if (p.kind === 'bury' && p.list === 'blocks' && p.top - p.foot > 0.6 && p.top - p.foot < 1.4 && (i * 0.618034) % 1 < 0.34) features.push({ k: 'mound', x: R2(p.x), z: R2(p.z), r: R2(p.r), h: R2(B.mound * 0.8), wide: R2(p.r + 1.8) }); });
  yield;
  // where the dunes fade out: ground that is claimed (sites), and round everything on the bed; where everything of B fades out: places built level
  const fade = [], level = [];
  for (const [x, z, rad, tag] of ctx.sites) { fade.push([R2(x), R2(z), R2(rad), BED.skirt.site]); if (tag && tag !== 'colonnade' && tag !== 'rift') level.push([R2(x), R2(z), R2(rad), BED.skirt.level]); }
  for (const [x, z, rad] of ctx.levels) level.push([R2(x), R2(z), R2(rad), BED.skirt.level]);
  // the feet that hold: [x, z, cap, x0, z0]: at (x, z) the bed is to lie, against where it lay, as the piece standing at (x0, z0) goes down with the
  // fall: no higher and no lower (cap 0: paving, kerbs, what is held exactly), or no lower and at most cap higher (what may be drifted over);
  // sampled at the middle and eight points round the foot
  const keeps = [];
  for (const p of ctx.pieces) { if (p.kind === 'loose') continue; fade.push([R2(p.x), R2(p.z), R2(p.r + 0.5), BED.skirt.piece]);
    const rs = Math.min(p.r, 2.5), cap = p.kind === 'hold' ? 0 : R2(Math.min(BED.capMost, BED.capOf * (p.top - p.foot)));
    for (const [a, b] of [[0, 0], [rs, 0], [-rs, 0], [0, rs], [0, -rs], [0.7 * rs, 0.7 * rs], [-0.7 * rs, 0.7 * rs], [0.7 * rs, -0.7 * rs], [-0.7 * rs, -0.7 * rs]]) keeps.push([R2(p.x + a), R2(p.z + b), cap, R2(p.x), R2(p.z)]); }
  // the ground a fall toward the rift keeps level: every claimed ground and built place (a ruin goes down whole)
  // (a terrace that holds the rift is at the rift's full fall: the rift and its shelf go down as one, by `drop`. A landmark keeps its height whatever the fall round it: what of it is solid, and the temple's dome over the fish's ceiling, are reckoned from
  // the water's surface, which does not move; its ground stands as a low terrace, eased into the fallen land over `hold` m)
  const keepLevel = [...ctx.sites.filter((st) => st[3] !== 'rift').map(([x, z, rad, tag]) => (tag === 'landmark' ? [R2(x), R2(z), R2(rad + 4), 'L'] : [R2(x), R2(z), R2(rad)])), ...ctx.levels.map(([x, z, rad]) => [R2(x), R2(z), R2(rad)])];
  // the rift itself: circles along it, at the full fall (whatever is built against it goes down to its shelf with it)
  if (ctx.rift) for (let u = -36; u <= 36; u += 9) keepLevel.push([R2(ctx.rift.x + ctx.rift.nz * u), R2(ctx.rift.z - ctx.rift.nx * u), 13, 'R']);
  // and every piece on the bed outside them, on a small terrace of its own (pieces close together share one): nothing standing is ever on the slope
  for (const p of ctx.standing || ctx.pieces.filter((q) => q.kind !== 'loose')) keepLevel.push([R2(p.x), R2(p.z), R2(Math.min(p.r, 3)), 0, 1.5, 3]);
  const fall = B.slope && ctx.rift ? { ...B.slope, rift: { x: R2(ctx.rift.x), z: R2(ctx.rift.z), nx: +ctx.rift.nx.toFixed(6), nz: +ctx.rift.nz.toFixed(6), half: ctx.rift.half, wide: ctx.rift.wide }, keep: keepLevel, edge: 4.5, skirt: 10, hold: 14 } : null;
  return { v: 1, style: bold ? 'bold' : 'gentle', band: ctx.floor, size: T, cell: ctx.cell, wind: [R2(wx), R2(wz)], waves, features, fade, level, keeps, fall,
    rift: BED.rift, passes: BED.passes, pad: BED.pad, ...(bold ? { limit: B.limit, faces: BED.faces } : {}), mood: B.mood };
}

// (perf2, 5 Dec) The table a plan makes, kept for the page: a band laid again from the very same plan object (a frozen band's own, world/frozen.js or
// world/bed-b*.js: a new descent's 1st band, a band entered again) over the very same ground gets a copy of the table it made the first time instead of
// making it again (gridSteps is pure: the same plan and the same ground give the same table; it was most of a new descent's long frame). `ground`: a few
// of the inputs read off the world (the bed as meant and the rift, at fixed corners) that must match, or the table is made afresh. Copies both ways: the
// dive levels the bed later (`after`), and a kept table is never changed.
const KEPT_GRID = new WeakMap();
const gridCopy = (o) => ({ ...o, form: o.form.slice(), lift: o.lift.slice(), total: o.total.slice() });
export function* gridKeptSteps(plan, ctx, ground) {
  const k = KEPT_GRID.get(plan);
  if (k && k.ground === ground) return gridCopy(k.out);
  const out = yield* gridSteps(plan, ctx);
  KEPT_GRID.set(plan, { ground, out: gridCopy(out) });
  return out;
}
export const gridGround = (plan, ctx) => { const T = plan.size, C = plan.cell, N = Math.round(T / C), v = []; for (let j = 1; j < N; j += 7) for (let i = 3; i < N; i += 7) { const x = i * C, z = j * C; v.push(ctx.base(x, z).toFixed(5), (ctx.riftIn ? ctx.riftIn(x, z) : -99).toFixed(5)); } return v.join(','); };

// The table of heights the plan makes: one number at every corner of the bed's cells, added to the bed. ctx: { riftIn(x, z) } (the rift is the
// world's own; with none, -99). Pure: the same plan gives the same table. A generator.
export function* gridSteps(plan, ctx) {
  const T = plan.size, C = plan.cell, N = Math.round(T / C), K = (Math.PI * 2) / T, wrap = (d) => d - T * Math.round(d / T), idx = (i, j) => (((j % N) + N) % N) * N + (((i % N) + N) % N);
  const W = plan.waves, prof = W.dune.lee !== undefined ? duneOf(W.dune.lee) : profileOf(W.dune.skew), ph = (w, x, z) => K * (w.k[0] * x + w.k[1] * z) + w.ph;
  const dunes = new Float32Array(N * N), fadeD = new Float32Array(N * N), fadeL = new Float32Array(N * N), local = new Float32Array(N * N);
  for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) { const x = i * C, z = j * C, m = 1 - W.field.amp * (0.5 + 0.5 * Math.sin(ph(W.field, x, z)));
    const pd = ph(W.dune, x, z) + (W.wob ? W.wob.amp * Math.sin(ph(W.wob, x, z)) : 0);
    let h = W.dune.amp * m * prof(pd) + W.cross.amp * m * Math.sin(ph(W.cross, x, z)) + W.swell[0].amp * Math.sin(ph(W.swell[0], x, z)) * Math.cos(ph(W.swell[1], x, z));
    if (W.bowls) for (const b of W.bowls) { const d = Math.hypot(wrap(x - b.x), wrap(z - b.z)); if (d < b.r) h -= b.h * smooth(1 - d / b.r); }
    dunes[j * N + i] = h; const q = ctx.riftIn ? ctx.riftIn(x, z) : -99, k = smooth((q - plan.rift.from) / (plan.rift.to - plan.rift.from)); fadeD[j * N + i] = k; fadeL[j * N + i] = k; }
    if ((j & 15) === 15) yield; }
  // a circle's weight at every corner near it: 1 inside r, easing to 0 over the skirt
  const stamp = (into, [x, z, r, sk]) => { const reach = r + sk, i0 = Math.floor((x - reach) / C), i1 = Math.ceil((x + reach) / C), j0 = Math.floor((z - reach) / C), j1 = Math.ceil((z + reach) / C);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const d = Math.hypot(wrap(i * C - x), wrap(j * C - z)); if (d >= reach) continue; const w = 1 - smooth((d - r) / sk), k = idx(i, j); if (w > into[k]) into[k] = w; } };
  for (let n = 0; n < plan.fade.length; n++) { stamp(fadeD, plan.fade[n]); if ((n & 255) === 255) yield; }
  for (const [x, z, r, sk] of plan.level) { stamp(fadeD, [x, z, r + C * 1.5, sk]); stamp(fadeL, [x, z, r + C * 1.5, sk]); } // (full to a cell and a half past the edge: every triangle under the place is level)
  yield;
  // the features, each added at the corners near it
  const [wx, wz] = plan.wind;
  for (let n = 0; n < plan.features.length; n++) { if ((n & 15) === 15) yield; const f = plan.features[n], reach = f.k === 'drift' ? f.len + f.r + 1 : f.k === 'mound' ? f.wide + 1 : (f.at || 0) + f.wide + 1;
    const i0 = Math.floor((f.x - reach) / C), i1 = Math.ceil((f.x + reach) / C), j0 = Math.floor((f.z - reach) / C), j1 = Math.ceil((f.z + reach) / C);
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const dx = wrap(i * C - f.x), dz = wrap(j * C - f.z), d = Math.hypot(dx, dz), u = dx * wx + dz * wz, v = -dx * wz + dz * wx; let h = 0;
      if (f.k === 'drift') { if (u < f.r * 0.5) h = f.h * smooth(1 - Math.max(0, -u - f.r) / f.len) * smooth(1 - Math.abs(v) / f.wide) * smooth((f.r * 0.5 - u) / (f.ramp || 1.5)); } // against its up-current side, tapering away up-current
      else if (f.k === 'hollow') { const du = u - f.at; h = -f.h * smooth(1 - Math.hypot(du, v * 1.2) / f.wide); } // in its lee
      else if (f.k === 'pit') { const up = Math.max(0, -u / Math.max(d, 1e-6)); h = -f.h * smooth(1 - Math.abs(d - f.at) / f.wide) * (1 - 0.75 * up); } // round its foot, filled on the drift's side
      else if (f.k === 'mound') h = f.h * smooth(1 - Math.max(0, d - f.r * 0.6) / f.wide);
      if (h) local[idx(i, j)] += h; }
    }
  const grid = new Float32Array(N * N), lo = -1.4 * Math.max(...plan.features.filter((f) => f.k !== 'drift' && f.k !== 'mound').map((f) => f.h), 0.3), hi = 1.3 * Math.max(...plan.features.filter((f) => f.k === 'drift' || f.k === 'mound').map((f) => f.h), 0.3);
  for (let k = 0; k < N * N; k++) grid[k] = dunes[k] * (1 - fadeD[k]) + Math.min(hi, Math.max(lo, local[k])) * (1 - fadeL[k]);
  yield;
  // A: the fall toward the rift, made level over what is built (each corner takes the level of the place it is most within)
  const lift = new Float32Array(N * N);
  if (plan.fall) { const S = plan.fall, far = outside(S.rift, wrap), most = new Float32Array(N * N), K = S.keep, n = K.length;
    for (let k = 0; k < N * N; k++) { lift[k] = fallAt(S, far((k % N) * C, Math.floor(k / N) * C)); if ((k & 1023) === 1023) yield; }
    // built ground that lies close together goes down as one: circles whose ground and skirts would meet are one terrace, at the mean of their falls
    // (so no skirt of one ever reaches into another, and a corner is only ever eased toward one level; a landmark's terrace keeps its height)
    const sk = (c) => (c[3] === 'L' ? S.hold : c[5] ?? S.skirt), ed = (c) => c[4] ?? S.edge, top = K.map((_, i) => i), find = (i) => { while (top[i] !== i) i = top[i] = top[top[i]]; return i; };
    // (what is near enough to join: by a grid of 12 m buckets, so that a band's thousand feet are not each held against every other)
    const most0 = Math.max(0, ...K.map((c) => c[2] + ed(c) + sk(c))), B12 = Math.max(12, most0 * 2), nb = Math.ceil(T / B12), bucket = new Map(), bk = (i, j) => ((j % nb) + nb) % nb * nb + ((i % nb) + nb) % nb;
    K.forEach((c, i) => { const k = bk(Math.floor(c[0] / B12), Math.floor(c[1] / B12)); if (!bucket.has(k)) bucket.set(k, []); bucket.get(k).push(i); });
    for (let a = 0; a < n; a++) { if ((a & 127) === 127) yield; const A = K[a], bi = Math.floor(A[0] / B12), bj = Math.floor(A[1] / B12);
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) for (const b of bucket.get(bk(bi + di, bj + dj)) || []) { if (b <= a) continue; const Bc = K[b];
        if (Math.hypot(wrap(A[0] - Bc[0]), wrap(A[1] - Bc[1])) < A[2] + Bc[2] + ed(A) + ed(Bc) + sk(A) + sk(Bc)) top[find(a)] = find(b); } }
    const sum = new Map(); for (let i = 0; i < n; i++) { const r0 = find(i), e = sum.get(r0) || { s: 0, n: 0, hold: false, rift: false }; e.s += fallAt(S, far(K[i][0], K[i][1])); e.n++; e.hold ||= K[i][3] === 'L'; e.rift ||= K[i][3] === 'R'; sum.set(r0, e); }
    for (let c = 0; c < n; c++) { const [x, z, rad] = K[c], e = sum.get(find(c)), at = e.hold ? 0 : e.rift ? -S.drop : e.s / e.n, skc = e.hold ? S.hold : sk(K[c]), edc = ed(K[c]), reach = rad + edc + skc;
      for (let j = Math.floor((z - reach) / C); j <= Math.ceil((z + reach) / C); j++) for (let i = Math.floor((x - reach) / C); i <= Math.ceil((x + reach) / C); i++) {
        const d = Math.hypot(wrap(i * C - x), wrap(j * C - z)); if (d >= reach) continue; const w = 1 - smooth((d - rad - edc) / skc), k = idx(i, j);
        if (w > most[k]) { most[k] = w; lift[k] = fallAt(S, far(i * C, j * C)) * (1 - w) + at * w; } }
      if ((c & 31) === 31) yield; }
    yield; }
  // (bold) no slope steeper than `limit` (rise over run) that the shape made: between every two corners of a drawn triangle, where the bed with the
  // shape on it is steeper than the limit and steeper than the bed was (as built, gone down with the fall), the shape at the two is brought together
  // by what is too much. ctx.base(x, z): the bed as it was meant, at a corner (world.js); levelled corners are not moved.
  if (plan.limit && ctx.base) { const L = plan.limit, base = new Float32Array(N * N);
    for (let k = 0; k < N * N; k++) base[k] = ctx.base((k % N) * C, Math.floor(k / N) * C) + lift[k];
    const pairs = [[1, 0], [0, 1], [1, 1], [1, -1]];
    for (let it = 0; it < 24; it++) { let most = 0;
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const a = j * N + i;
        for (const [di, dj] of pairs) { const b = idx(i + di, j + dj), dist = C * Math.hypot(di, dj);
          const dt = base[a] + grid[a] - base[b] - grid[b], allow = Math.max(L * dist, Math.abs(base[a] - base[b])), ex = Math.abs(dt) - allow; if (ex <= 1e-4) continue;
          const fa = fadeL[a] >= 0.999 ? 0 : 1, fb = fadeL[b] >= 0.999 ? 0 : 1; if (!fa && !fb) continue; const sg = Math.sign(dt), sh = ex / (fa + fb);
          grid[a] -= sg * sh * fa; grid[b] += sg * sh * fb; most = Math.max(most, ex); } }
      if ((it & 3) === 3) yield; if (most < 0.01) break; } }
  // the feet: a held foot pins the corners of the triangle under it to nothing of the shape (it goes down with the fall, and is tipped with it:
  // world.js shapeBed); a foot that may be buried (and goes down with the fall by its middle, standing as it stood) is lifted out of any hollow (the corners under it raised together) and let down from more than its cap.
  // The triangle under a point is the drawn bed's own (world.js cutY).
  const pinned = new Uint8Array(N * N), corners = [], weights = [];
  const under = (x, z) => { const fx = x / C, fz = z / C, ix = Math.floor(fx), iz = Math.floor(fz), a = fx - ix, b = fz - iz;
    if ((ix + iz) & 1) { if (b >= a) { corners.splice(0, 3, idx(ix, iz), idx(ix, iz + 1), idx(ix + 1, iz + 1)); weights.splice(0, 3, 1 - b, b - a, a); } else { corners.splice(0, 3, idx(ix, iz), idx(ix + 1, iz), idx(ix + 1, iz + 1)); weights.splice(0, 3, 1 - a, a - b, b); } }
    else if (a + b <= 1) { corners.splice(0, 3, idx(ix, iz), idx(ix + 1, iz), idx(ix, iz + 1)); weights.splice(0, 3, 1 - a - b, a, b); }
    else { corners.splice(0, 3, idx(ix, iz + 1), idx(ix + 1, iz), idx(ix + 1, iz + 1)); weights.splice(0, 3, 1 - a, 1 - b, a + b - 1); } };
  const liftAt = (x, z) => gridAt(lift, N, C, x, z);
  for (let k = 0; k < N * N; k++) if (fadeL[k] >= 0.999) pinned[k] = 1; // (what is levelled stays so: a foot there needs nothing, and a foot beside it is not helped at its cost)
  let pn = 0; for (const [x, z, cap] of plan.keeps) if (cap === 0) { if ((++pn & 2047) === 0) yield; under(x, z); for (let c = 0; c < 3; c++) if (weights[c] > 1e-9) { grid[corners[c]] = 0; pinned[corners[c]] = 1; } }
  yield;
  for (let pass = 0; pass < plan.passes; pass++) { let moved = 0;
    let kn = 0; for (const [x, z, cap, x0, z0] of plan.keeps) { if ((++kn & 1023) === 0) yield; if (cap === 0) continue; under(x, z); let v = -liftAt(x0, z0), free = 0; for (let c = 0; c < 3; c++) { v += (grid[corners[c]] + lift[corners[c]]) * weights[c]; if (!pinned[corners[c]]) free += weights[c]; }
      const want = v < 0 ? -v : v > cap ? cap - v : 0; if (!want || free < 0.05) continue; const add = want / free; for (let c = 0; c < 3; c++) if (!pinned[corners[c]]) grid[corners[c]] += add; moved++; }
    yield; if (!moved) break; }
  // the feet the passes could not hold: a pad under each (the shape faded out round it), and gone round again until none is left (plan.pad)
  let pads = 0;
  if (plan.pad) { const P = { wide: 1.45, ...plan.pad }, slack = 0.02, piece = new Map();
    for (const [x, z, cap, x0, z0] of plan.keeps) { if (cap === 0) continue; const key = `${x0},${z0}`, e = piece.get(key) || { x0, z0, r: 0, ks: [] }; e.r = Math.max(e.r, Math.hypot(x - x0, z - z0)); e.ks.push([x, z, cap]); piece.set(key, e); }
    const list = [...piece.values()], padded = new Set();
    for (let round = 0; round < P.rounds; round++) { let n = 0;
      for (const e of list) { if (padded.has(e)) continue; const l0 = liftAt(e.x0, e.z0), cap = e.ks[0][2]; let bad = false;
        // (its held points, and the same eight again a little wider: a piece's footprint as drawn can reach past the radius it was held at)
        const wide = e.ks.slice(0, 9).map(([x, z]) => [e.x0 + (x - e.x0) * P.wide, e.z0 + (z - e.z0) * P.wide]);
        for (const [x, z] of [...e.ks, ...wide]) { under(x, z); let v = -l0; for (let c = 0; c < 3; c++) v += (grid[corners[c]] + lift[corners[c]]) * weights[c]; if (v < -slack || v > cap + slack) { bad = true; break; } }
        if (!bad) continue; padded.add(e); n++; pads++;
        const r0 = e.r * P.wide + C * 1.5, reach = r0 + P.skirt;
        for (let j = Math.floor((e.z0 - reach) / C); j <= Math.ceil((e.z0 + reach) / C); j++) for (let i = Math.floor((e.x0 - reach) / C); i <= Math.ceil((e.x0 + reach) / C); i++) {
          const d = Math.hypot(wrap(i * C - e.x0), wrap(j * C - e.z0)); if (d >= reach) continue; grid[idx(i, j)] *= smooth((d - r0) / P.skirt); } }
      yield; if (!n) break; } }
  const out = { form: grid, lift, total: new Float32Array(N * N), pads };
  for (let k = 0; k < N * N; k++) out.total[k] = out.lift[k] + out.form[k];
  return out;
}
// A place laid after the shaping (a food jar, the octopus's garden, the 2nd band's bonus spring) levels its ground: the shape faded to nothing within
// r (and a cell and a half past it), back over the skirt, and the fall made level there. It is done where the place is laid (world.level), at that
// moment of the build or the dive, and written down in the plan as `after`, in order: a band laid again from a saved plan lays those places at the
// same moments and levels them the same (world.js levelCore does not write them twice), so the table and every piece come out the same.
// (To level more ground by hand in a saved plan, add a `level` circle: `after` is the record of what the game did.)
export function fadeAfter(g, plan, [x, z, r, sk]) {
  const T = plan.size, C = plan.cell, N = Math.round(T / C), wrap = (d) => d - T * Math.round(d / T), reach = r + C * 1.5 + sk, at = gridAt(g.lift, N, C, x, z); let n = 0; // (full to a cell and a half past r: every triangle under the place is level)
  for (let j = Math.floor((z - reach) / C); j <= Math.ceil((z + reach) / C); j++) for (let i = Math.floor((x - reach) / C); i <= Math.ceil((x + reach) / C); i++) {
    const d = Math.hypot(wrap(i * C - x), wrap(j * C - z)); if (d >= reach) continue; const k = (((j % N) + N) % N) * N + (((i % N) + N) % N), keep = smooth((d - r - C * 1.5) / sk);
    g.form[k] *= keep; g.lift[k] = g.lift[k] * keep + at * (1 - keep); const tot = g.total || g.grid; if (tot) tot[k] = g.lift[k] + g.form[k]; n++; }
  return n;
}
// the height the table adds at (x, z): on the triangle under it, as the bed is drawn
export function gridAt(grid, N, C, x, z) {
  const fx = x / C, fz = z / C, ix = Math.floor(fx), iz = Math.floor(fz), a = fx - ix, b = fz - iz, g = (i, j) => grid[(((j % N) + N) % N) * N + (((i % N) + N) % N)];
  if ((ix + iz) & 1) return b >= a ? g(ix, iz) * (1 - b) + g(ix, iz + 1) * (b - a) + g(ix + 1, iz + 1) * a : g(ix, iz) * (1 - a) + g(ix + 1, iz) * (a - b) + g(ix + 1, iz + 1) * b;
  return a + b <= 1 ? g(ix, iz) * (1 - a - b) + g(ix + 1, iz) * a + g(ix, iz + 1) * b : g(ix, iz + 1) * (1 - a) + g(ix + 1, iz) * (1 - b) + g(ix + 1, iz + 1) * (a + b - 1);
}
