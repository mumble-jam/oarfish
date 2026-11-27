// A fish beaten short, measured in the real world with no browser: the first band built in Node (tools/headless.mjs), its swarms moving by
// world.update, the young fry coming back by game/fry.js's own createFryHomes, single fish snapped by world.snap and wrapped homes taken by
// world.take, and the length paid back by fry.js's debt, all the code the game runs. Only the fish is a stand-in: a head that swims at
// SPEED.swim from emptied home to emptied home (the nearest next), snaps what is there while it is under FRY.snap.below segments and wraps a
// home whole (WRAP seconds there) from that length up. main.js cannot be loaded in Node (it builds the page), so its prices are read out of
// its text, as tools/budget.mjs does.
//   node tools/fry_fn.mjs [seed] [band]      prints what happened; the game suite runs fryRecovery() as a check
// The case: a fish that has eaten the band's small swarms (and nothing else) and is then beaten down to MIN_SEGS, so that no swarm left in the
// band can be wrapped at its length. It returns what it saw: whether fry came, the minutes to win back every owed segment, and the longest the
// fish ever was through fry, which must not pass what it was before it was beaten.
import fs from 'node:fs'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import { load } from './headless.mjs';

const ROOT = path.resolve(import.meta.dirname, '..');
export const WRAP = 3; // seconds to wrap a small swarm once at it (a loop round a 0.42 m ball at coil speed), as budget.mjs takes it

export async function fryRecovery({ seed = 4242, band = 0, limit = 1800, after = 240 } = {}) {
  const game = await load(), W = game.W, THREE = game.THREE;
  const [Fry, Rig] = await Promise.all(['fry.js', 'rig.js'].map(game.mod)), { FRY, createDebt, owedOf, debtEat, debtRepay, createFryHomes } = Fry, { SPEED } = Rig;
  const main = fs.readFileSync(path.join(ROOT, 'game', 'main.js'), 'utf8'), grab = (re) => main.match(re)[0];
  const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const { START_SEGS, MIN_SEGS, MAX_SEGS, growCost } = new Function('lerp', 'clamp', [grab(/const START_SEGS = [^;]+;/), grab(/const LENGTH = \{[^\n]+\};/), grab(/const growCost = [^\n]+;/),
    'return { START_SEGS, MIN_SEGS, MAX_SEGS, growCost };'].join('\n'))(lerp, clamp);
  const cost = (s) => growCost(s, 1), SEG = 0.78 * 0.4, total = (segs) => segs * SEG + 0.45;

  const { world } = game.build(seed, band), camera = new THREE.PerspectiveCamera(), wrap = world.wrap;
  const head = { x: world.spawn.x, y: 0, z: world.spawn.z }, out = { seed, band, MIN_SEGS, START_SEGS };
  const step = (dt) => { camera.position.set(head.x, head.y + 6, head.z + 8); world.update(dt, head, new THREE.Vector3(head.x, head.y, head.z), camera); };
  step(0.1);

  // it eats the band's small swarms (finite food, so the never-hurt fish eats them too), and is then beaten down to MIN_SEGS
  let segs = START_SEGS, food = 0; const debt = createDebt(START_SEGS);
  for (const sc of world.schools) if (sc.tier === 's' && !sc.bloom && !sc.of && sc.left > 0) {
    const n = world.take(sc).length; debtEat(debt, n, cost, MAX_SEGS); food += n; while (segs < MAX_SEGS && food >= cost(segs)) { food -= cost(segs); segs++; } }
  out.before = segs; segs = MIN_SEGS; out.owed = owedOf(debt, segs);
  // nothing left can be wrapped at this length (the bloom's fry aside, which come back by bloom.js, not run here)
  out.catchable = world.schools.filter((sc) => sc.left > 0 && !sc.bloom && canWrapAt(sc)).length;
  function canWrapAt(sc) { return W.canWrap(total(segs), sc.ball); }

  const fry = createFryHomes(world, { owed: () => owedOf(debt, segs), head: () => head, say() {} });
  out.homes = fry.homes.length;
  const mine = new Set(fry.homes), dist = (sc) => Math.hypot(wrap(sc.x - head.x), wrap(sc.z - head.z));
  let t = 0, busy = 0, target = null, snapT = 0, top = segs, eatenYoung = 0; const dt = 0.1;
  const marks = {}, at = (k) => { if (marks[k] === undefined) marks[k] = +t.toFixed(1); };
  // the route: round the homes by the nearest next, from where the fish is, and round again (as budget.mjs's 'round')
  const order = (() => { const left = [...fry.homes], o = []; let at = head; while (left.length) { left.sort((a, b) => Math.hypot(wrap(a.x - at.x), wrap(a.z - at.z)) - Math.hypot(wrap(b.x - at.x), wrap(b.z - at.z))); at = left.shift(); o.push(at); } return o; })();
  let k = -1; const pick = () => order[(k = (k + 1) % order.length)];
  let paidAt = null, cameAfter = null;
  while (t < limit) {
    t += dt; step(dt); fry.update(dt);
    if (fry.state.came > 0) at('first');
    const owed = owedOf(debt, segs);
    if (owed <= 0 && paidAt === null) { paidAt = t; at('paid'); cameAfter = fry.state.came; segs = debtRepay(debt, segs, 10000, cost, MAX_SEGS); top = Math.max(top, segs); } // and then all the fry in the sea: none of it counts
    if (paidAt !== null && t - paidAt >= after) break;
    if (busy > 0) { busy -= dt; continue; }
    if (!target) target = pick();
    const gx = wrap(target.x - head.x), gz = wrap(target.z - head.z), g = Math.hypot(gx, gz);
    head.y = lerp(head.y, target.y, 0.3);
    if (g > 0.3) { const s = Math.min(g, SPEED.swim * dt); head.x += (gx / g) * s; head.z += (gz / g) * s; continue; }
    if ((target.young || 0) <= 0) { target = null; continue; }
    const n0 = segs;
    if (segs < FRY.snap.below) { // the head in among them, one at a time
      snapT -= dt; if (snapT > 0) continue;
      const p = world.snap(new THREE.Vector3(head.x, target.y, head.z), FRY.snap.reach + target.ball, (sc) => mine.has(sc)); // (reach from the ball's middle: the head swims through it)
      if (!p) { target = null; continue; }
      snapT = FRY.snap.every; if (p.young) { eatenYoung++; segs = debtRepay(debt, segs, 1, cost, MAX_SEGS); }
    } else { busy = WRAP; const got = world.take(target); eatenYoung += got.young; segs = debtRepay(debt, segs, got.young, cost, MAX_SEGS); target = null; }
    top = Math.max(top, segs);
    if (segs > n0) { if (segs >= FRY.snap.below) at('wraps'); if (segs - MIN_SEGS >= Math.ceil(out.owed / 2)) at('half'); }
  }
  Object.assign(out, { segs, top, eatenYoung, came: fry.state.came, cameAfter, left: fry.state.left, waiting: fry.homes.reduce((a, sc) => a + (sc.young || 0), 0), t: +t.toFixed(1), marks,
    minutes: marks.paid === undefined ? null : +(marks.paid / 60).toFixed(1), FRY: { back: FRY.back, away: FRY.away, most: FRY.most, snap: FRY.snap }, swim: SPEED.swim });
  return out;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const r = await fryRecovery({ seed: +(process.argv[2] || 4242), band: +(process.argv[3] || 0) });
  console.log(JSON.stringify(r, null, 1));
}
