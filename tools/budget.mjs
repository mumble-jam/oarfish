// The dive's money, worked out without a browser: what each band has to eat, what length takes what, what each hit costs, and what the young
// fry (game/fry.js) pay back and how fast. A plain node script; it takes no lock.
//   node tools/budget.mjs [seeds]            seeds: the worlds whose swarm homes are measured (default 4242,1,2,3,77)
// Where the numbers come from: SWARMS, FLOORS, canWrap and the swarm homes from game/world.js (each band is built in Node, tools/headless.mjs);
// FRY and the debt's own functions from game/fry.js (the same code the game runs); SPEED from game/rig.js; KEEPER_FIGHT and SHEARER_FIGHT from
// game/guards.js; BLOOM from game/bloom.js; KELPWOOD from game/kelpwood.js. main.js cannot be imported here (it builds the page), so LENGTH,
// START_SEGS, MIN_SEGS, MAX_SEGS, SHED_COST, growCost and riftToll are read out of its text and run as written; and the hits whose sizes are
// written into a call (`game.bite(2, ...)` in foes.js and guards.js) are read out of those files' text. A segment is 0.312 m of body, as main.js
// counts it (0.78 of the model's 0.4 scale), and a body is that times its segments and 0.45 m more (bodyMetres() - 0.05).
import fs from 'node:fs'; import path from 'node:path';
import { load } from './headless.mjs';

const ROOT = path.resolve(import.meta.dirname, '..'), src = (f) => fs.readFileSync(path.join(ROOT, 'game', f), 'utf8');
const seeds = (process.argv[2] || '4242,1,2,3,77').split(',').map(Number);
const game = await load(), W = game.W;
const [Fry, Rig, Guards, Bloom, Kelp] = await Promise.all(['fry.js', 'rig.js', 'guards.js', 'bloom.js', 'kelpwood.js'].map(game.mod));
const { FRY, createDebt, owedOf, debtEat, debtSpend, debtRepay } = Fry, { SWARMS, FLOORS, canWrap } = W, { SPEED } = Rig;
if (process.env.FRY_BACK) FRY.back = +process.env.FRY_BACK; if (process.env.FRY_AWAY) FRY.away = +process.env.FRY_AWAY; // to try other numbers without editing fry.js

// ---- main.js's prices, as written there
const main = src('main.js'), grab = (re, what) => { const m = main.match(re); if (!m) throw new Error(`main.js: cannot find ${what}`); return m[0]; };
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const { START_SEGS, MIN_SEGS, MAX_SEGS, SHED_COST, LENGTH, growCost, riftToll } = new Function('lerp', 'clamp', [
  grab(/const START_SEGS = [^;]+;/, 'START_SEGS'), grab(/const LENGTH = \{[^\n]+\};/, 'LENGTH'),
  grab(/const growCost = [^\n]+;/, 'growCost'), grab(/const riftToll = [^\n]+;/, 'riftToll'),
  'return { START_SEGS, MIN_SEGS, MAX_SEGS, SHED_COST, LENGTH, growCost, riftToll };'].join('\n'))(lerp, clamp);
const cost = (s) => growCost(s, 1), SEG = 0.78 * 0.4, total = (segs) => segs * SEG + 0.45;
const tollOf = (segs) => (segs - riftToll(segs) >= LENGTH.toll.keep ? riftToll(segs) : 0);
const least = (room) => { for (let s = 1; s <= MAX_SEGS; s++) if (canWrap(total(s), room)) return s; return Infinity; };
const need = Object.fromEntries(Object.entries(SWARMS).map(([k, v]) => [k, least(v.r)]));
const line = (s = '') => console.log(s), head = (s) => { line(); line(s); line('-'.repeat(s.length)); };
const pad = (v, n) => String(v).padStart(n);

// ---- 1. each band: what there is to eat, and what length takes it
head('1. Each band: fish to eat, and the length that wraps each size');
line(`A body wraps a swarm by canWrap() in world.js. Smallest length (segments) for each size: ${Object.entries(need).map(([k, v]) => `${k} (${SWARMS[k].n} fish) from ${v}`).join(', ')}.`);
line(`Under ${need.s} segments nothing can be wrapped; that is FRY.snap.below (${FRY.snap.below}): ${FRY.snap.below === need.s ? 'they agree' : 'THEY DISAGREE'}.`);
const PUZ = JSON.parse(src('world.js').match(/const PUZZLE = \{ food: (\[[^\]]+\])/)[1]), LEGS = Guards.KEEPER_FIGHT.shed?.food ?? 3;
const bands = [];
for (let b = 0; b < FLOORS.length; b++) {
  const F = FLOORS[b], swarms = [...F.schools].map((t) => SWARMS[t].n), fish = swarms.reduce((a, n) => a + n, 0), smalls = [...F.schools].filter((t) => t === 's').length;
  const homes = []; let urns = 0, caches = 0;
  for (const seed of seeds) { const { world } = game.build(seed, b); urns += world.urns.length; caches += (world.react?.puzzles?.length || 0);
    homes.push({ seed, wrap: world.wrap, list: world.schools.filter((sc) => sc.tier === 's' && !sc.bloom && !sc.of && sc.kind !== 'half' && sc.n === FRY.most).map((sc) => ({ x: sc.hx, z: sc.hz })), bloom: world.bloom ? { x: world.bloom.x, z: world.bloom.z } : null }); }
  urns = Math.round(urns / seeds.length); caches = Math.round(caches / seeds.length);
  bands.push({ b, F, swarms, fish, smalls, homes, urns, caches, cacheFood: caches * PUZ[b], jarFood: urns * 3, legs: b === 0 ? 8 * LEGS : 0, bloom: b === 0 ? SWARMS.s.n : 0 });
  line(`band ${b} (${F.name}): swarms '${F.schools}' = ${fish} fish${b === 0 ? ` (+${SWARMS.s.n} fry in the bloom water)` : ''}; ${smalls} small; caches ${caches} x ${PUZ[b]} fish; jars ${urns} x 3; ${b === 0 ? `the Keeper's 8 legs x ${LEGS}` : 'no legs'}`);
}
line();
line('Fish per segment (growCost), by the length it is grown from:');
line(Array.from({ length: MAX_SEGS - MIN_SEGS }, (_, i) => MIN_SEGS + i).map((s) => `${s}:${cost(s)}`).join('  '));

// ---- 2. the hits
head('2. What each kind of hit takes (segments), read from the code');
const bites = (file) => [...src(file).matchAll(/game\.bite\((\d+), [^)]*?'(\w+)'\)/g)].map((m) => [m[2], +m[1]]);
const KF = Guards.KEEPER_FIGHT, SF = Guards.SHEARER_FIGHT, NT = Bloom.BLOOM.nettle, BJ = Kelp.KELPWOOD.jelly?.sting || Kelp.KELPWOOD.sting;
const guardsTxt = src('guards.js'), literal = (re) => +(guardsTxt.match(re)?.[1] ?? NaN);
const hits = [
  ...bites('foes.js').map(([k, n]) => [`${k} (foes.js)`, String(n), k === 'biter' ? 'bands 1-4' : k === 'angler' ? 'bands 2-4' : k === 'hook' ? 'every band with hooks (2 in band 0)' : k === 'mine' ? 'bands 1-4' : '']),
  ['leech (foes.js)', '1, only when the fish has no food in hand', 'bands 1-4'],
  ...['slam', 'sweep', 'jab', 'charge', 'dig', 'stomp', 'belly'].map((k) => [`Keeper ${k} (guards.js)`, String(KF[k].cost), 'band 0']),
  ['Shearer cut (guards.js)', `everything behind the joint the saw crosses, 1 to ${SF.cut.most}`, 'band 1'],
  ['Shearer swipe (guards.js)', String(SF.swipe.cost), 'band 1'],
  ['Lamplighter lunge (guards.js)', String(literal(/tailNear\(ctx, 0\.95\); if \(j >= 0 && game\.bite\((\d+)/)), 'band 2'],
  ['Warden tighten (guards.js)', String(literal(/inside && game\.bite\((\d+)/)), 'band 3'],
  ['the Sum (boss.js)', '3 with the head inside, 2 for a sheared tail', 'band 4'],
  ['sea nettle sting (bloom.js)', `${NT.cost.join(' or ')}, never below ${NT.keep}`, 'band 0, the bloom water'],
  ['box jelly sting (kelpwood.js)', `${BJ.cost.join(', ')}, never below ${BJ.keep}`, 'band 0, the kelp forest'],
];
for (const [k, n, where] of hits) line(`${k.padEnd(32)} ${n.padEnd(46)} ${where}`);
line(`Spent on purpose (not hits, never owed): shedding the tail ${SHED_COST} as shipped (the Settings dial: 1 to 3); a rift's toll ${LENGTH.toll.part} of every segment over ${LENGTH.toll.over}, at least ${LENGTH.toll.least}, never below ${LENGTH.toll.keep}.`);

// ---- the trap today, in the first band
head('3. The trap today: the first band with its small swarms eaten');
{
  const grow = (segs, food) => { let s = segs, f = food; while (s < MAX_SEGS && f >= cost(s)) { f -= cost(s); s++; } return { s, f }; };
  const B = bands[0], smallFish = B.smalls * SWARMS.s.n, a = grow(START_SEGS, smallFish), c = grow(START_SEGS, smallFish + SWARMS.s.n);
  line(`From ${START_SEGS} segments, the ${B.smalls} small swarms (${smallFish} fish) make ${a.s} (and ${a.f} fish toward the next); with the bloom's first ${SWARMS.s.n} fry too, ${c.s}.`);
  const firstM = (() => { let s = START_SEGS, f = 0, k = 0; while (s < need.m && k < B.smalls) { const r = grow(s, f + SWARMS.s.n); s = r.s; f = r.f; k++; } return { k, s }; })();
  line(`A medium swarm needs ${need.m}: reached after ${firstM.k} small swarms (${firstM.s} segments). Until a medium is taken, the margin over ${need.m} is ${a.s - need.m} segments with every small eaten (${c.s - need.m} with the bloom's fry).`);
  line(`So with the small swarms gone and no medium yet taken, any single hit of ${a.s - need.m + 1} or more leaves nothing catchable but the bloom's fry: of the band's hits that is the Keeper's slam, dig or belly drop (3) in one blow, or any two hits that add up to ${a.s - need.m + 1} (two hooks, a hook and a sting, a sweep and a jab...).`);
  line(`Below ${need.s}: the nettles and the box jelly stop at ${NT.keep}, which is under ${need.s}, so a fish of ${need.s}-${need.s + 1} stung once or twice can wrap nothing at all, not even the bloom's fry.`);
  line(`Softening it, if still unopened: the band's ${B.caches} caches (${PUZ[0]} fish each, a puzzle and no wrap) and about ${B.urns} jars (3 fish each, a dash) need no length; the Keeper's legs (${LEGS} each) need the fight.`);
  const bloomBack = Bloom.BLOOM.fry.back; let s = need.m - 2, t = 0; while (s < need.m) { t += cost(s) * bloomBack; s++; }
  line(`Today's only way out from ${need.m - 2} segments: the bloom's fry, one every ${bloomBack} s, ${t} s of waiting (${(t / 60).toFixed(1)} min) to get back to ${need.m}, and those fish add new length (the leak this work closes).`);
}

// ---- 4. winning back length: a fish that goes round the emptied homes, against one that waits by one home
head('4. Winning back length with the numbers in FRY');
line(`FRY: back ${FRY.back} s, away ${FRY.away} m, ${FRY.most} to a home; snapping under ${FRY.snap.below}: one every ${FRY.snap.every} s within ${FRY.snap.reach} m. Swim ${SPEED.swim} m/s, sprint ${SPEED.sprint} m/s.`);
const WRAP_T = 3, ARRIVE = 1.2; // seconds to wrap a small swarm once there (a loop round a 0.42 m ball at coil speed, with the cornering); how near counts as there
// primed: the homes were emptied before the hit, so each has its first young fish ready (fry.js holds a home's clock at `back` while nothing is owed)
function winBack({ homes, wrap, segs, owed, speed, plan, wait = 1, limit = 1500, primed = true }) {
  const H = homes.map((h) => ({ ...h, n: 0, t: primed ? FRY.back : 0 })), d = createDebt(segs + owed), dt = 0.1, start = owed;
  let x = H[0].x, z = H[0].z, t = 0, busy = 0, target = null, order = [], k = 0; const marks = {};
  const dist = (a, bx, bz) => Math.hypot(wrap(a.x - bx), wrap(a.z - bz));
  if (plan === 'round') { const left = H.slice(1); let at = H[0]; order = [H[0]]; while (left.length) { left.sort((p, q) => dist(p, at.x, at.z) - dist(q, at.x, at.z)); at = left.shift(); order.push(at); } }
  const H0 = H[0], other = H.length > 1 ? H[1] : { x: H0.x + 1, z: H0.z }, ux = wrap(other.x - H0.x), uz = wrap(other.z - H0.z), ul = Math.hypot(ux, uz) || 1;
  const park = { x: H0.x + (ux / ul) * (FRY.away + ARRIVE + 0.5), z: H0.z + (uz / ul) * (FRY.away + ARRIVE + 0.5) }; // just far enough to count as away
  while (t < limit && owedOf(d, segs) > 0) {
    t += dt;
    const o = owedOf(d, segs);
    for (const h of H) { if (dist(h, x, z) <= FRY.away) continue; h.t += dt; if (o > 0 && h.n < FRY.most && h.t >= FRY.back) { h.n++; h.t = 0; } }
    if (busy > 0) { busy -= dt; continue; }
    if (!target) { if (plan === 'round') { k = (k + 1) % order.length; target = order[k]; } else target = (H0.n >= wait ? H0 : park); }
    const gx = wrap(target.x - x), gz = wrap(target.z - z), g = Math.hypot(gx, gz);
    if (g > ARRIVE) { const step = Math.min(g, speed * dt); x += (gx / g) * step; z += (gz / g) * step; continue; }
    if (target.n > 0) { // there: wrap them whole, or snap them one by one
      const n = target.n; target.n = 0;
      busy = segs >= FRY.snap.below ? WRAP_T : n * FRY.snap.every + 0.5;
      segs = debtRepay(d, segs, n, cost, MAX_SEGS);
      const paid = start - owedOf(d, segs); for (const m of [1, 4]) if (paid >= Math.min(m, start) && marks[m] === undefined) marks[m] = t + busy;
    }
    target = plan === 'wait' && target === H0 ? park : plan === 'wait' && target === park ? null : null;
  }
  return marks;
}
const fmt = (v) => (v === undefined ? '  never' : pad(`${Math.round(v)} s`, 7));
const cases = [[6, 4, 'bitten from 10 to 6 (snaps)'], [12, 4, 'bitten from 16 to 12 (wraps)'], [18, 4, 'bitten from 22 to 18 (a long fish)']];
const verdicts = [];
for (const B of bands) {
  const usable = B.homes.filter((h) => h.list.length);
  if (!usable.length) { line(`band ${B.b}: no small swarm homes`); continue; }
  line(`band ${B.b}: ${usable[0].list.length} small homes; mean over ${usable.length} worlds; times to win back 1 and 4 segments`);
  for (const [segs, owed, what] of cases) {
    const avg = (plan, wait, speed) => { const r = usable.map((h) => winBack({ homes: h.list, wrap: h.wrap, segs, owed, speed, plan, wait })); const m = (k) => (r.some((x) => x[k] === undefined) ? undefined : r.reduce((a, x) => a + x[k], 0) / r.length); return { 1: m(1), 4: m(4) }; };
    let best = null; for (let w = 1; w <= FRY.most; w++) { const r = avg('wait', w, SPEED.swim); if (!best || (r[4] ?? 1e9) < (best.r[4] ?? 1e9)) best = { w, r }; }
    const one = usable[0].list.length < 2, round = one ? best.r : avg('round', 0, SPEED.swim), fast = one ? best.r : avg('round', 0, SPEED.sprint);
    const fresh = one ? best.r : (() => { const r = usable.map((h) => winBack({ homes: h.list, wrap: h.wrap, segs, owed, speed: SPEED.swim, plan: 'round', primed: false })); const m = (k) => (r.some((x) => x[k] === undefined) ? undefined : r.reduce((a, x) => a + x[k], 0) / r.length); return { 1: m(1), 4: m(4) }; })();
    line(`  ${what.padEnd(36)} round, swim:${fmt(round[1])}${fmt(round[4])}  sprint:${fmt(fast[1])}${fmt(fast[4])}  homes just emptied:${fmt(fresh[1])}${fmt(fresh[4])}  waiting by one (in at ${best.w}):${fmt(best.r[1])}${fmt(best.r[4])}${one ? '  (one home: going round it is waiting by it)' : ''}`);
    verdicts.push({ b: B.b, homes: usable[0].list.length, what, round, wait: best.r });
  }
}
line();
line('Waiting by one home against going round (4 segments back), where there is more than one home:');
for (const v of verdicts.filter((x) => x.homes > 1)) line(`  band ${v.b}, ${v.what}: ${(v.wait[4] ?? Infinity) > (v.round[4] ?? Infinity) ? 'going round is quicker' : 'WAITING IS QUICKER OR AS QUICK'} (${fmt(v.round[4]).trim()} against ${fmt(v.wait[4]).trim()})`);

// ---- 5. the longest a fish can be, with and without young fry
head('5. The longest reachable length per band, with and without returning fry');
line('Finite food per band: every swarm, the bloom\'s first fry, the caches, the jars and (band 0) the Keeper\'s legs. Each band: eat it all, then pay the toll.');
line('Hurt: the same food, a hit after every meal (seeded), fry without limit half the time and at the end of each band. Compared after every meal.');
{
  const meals = (B, all) => [...B.swarms, B.bloom, ...(all ? [...Array(B.caches).fill(PUZ[B.b]), ...Array(B.urns).fill(3), ...Array(B.b === 0 ? 8 : 0).fill(LEGS)] : [])].filter(Boolean);
  const eat = (f, n) => { f.food = (f.food || 0) + n; while (f.segs < MAX_SEGS && f.food >= cost(f.segs)) { f.food -= cost(f.segs); f.segs++; } if (f.segs >= MAX_SEGS) f.food = 0; };
  let ok = true;
  for (const all of [false, true]) for (const trial of [1, 2, 3]) {
    let rnd = 12345 * trial; const r = () => (rnd = (rnd * 16807) % 2147483647) / 2147483647;
    const plain = { segs: START_SEGS }, hurt = { segs: START_SEGS, d: createDebt(START_SEGS) }; const tops = [];
    for (const B of bands) {
      let topP = 0, topH = 0, over = 0;
      for (const n of meals(B, all)) {
        eat(plain, n); topP = Math.max(topP, plain.segs);
        eat(hurt, n); debtEat(hurt.d, n, cost, MAX_SEGS);
        const hit = Math.min(1 + Math.floor(r() * 3 * trial), hurt.segs - MIN_SEGS); hurt.segs -= hit; // a hit after every meal, bigger in later trials
        if (r() < 0.5) hurt.segs = debtRepay(hurt.d, hurt.segs, 10000, cost, MAX_SEGS); // and, half the time, as many fry as it likes
        topH = Math.max(topH, hurt.segs); if (hurt.segs > plain.segs) over++;
      }
      hurt.segs = debtRepay(hurt.d, hurt.segs, 10000, cost, MAX_SEGS); topH = Math.max(topH, hurt.segs); if (hurt.segs > plain.segs) over++;
      if (B.b < FLOORS.length - 1) for (const f of [plain, hurt]) { const n = tollOf(f.segs); f.segs -= n; if (f.d) debtSpend(f.d, n); }
      ok = ok && !over && topH <= topP; tops.push(`${topP}/${topH}${over ? ` (LONGER ${over} times)` : ''}`);
    }
    line(`  ${all ? 'all finite food' : 'swarms only    '}, trial ${trial}: longest per band, never hurt / hurt and paid back: ${tops.join('  ')}`);
  }
  line(ok ? '  Holds: after every meal of every band, the hurt fish paid back by fry is never longer than the never-hurt fish.' : '  DOES NOT HOLD.');
  // and a harder case: a fish bitten short, eating a big swarm cheaply while short, then paid back (the reason the debt is measured against a never-hurt fish)
  const d = createDebt(20); let s = 10; debtEat(d, 36, cost, MAX_SEGS); { let f = 0; while (f + cost(s) <= 36) { f += cost(s); s++; } }
  const counted = s + 10; s = debtRepay(d, s, 10000, cost, MAX_SEGS);
  line(`  A fish of 20 bitten to 10, eating a large swarm (36) while short, reaches ${s} once paid back; the never-hurt fish reaches ${d.whole}. Counting only the 10 segments the bite took would have let it reach ${Math.min(MAX_SEGS, counted)}.`);
}
