// Young fry: the food that comes back, and the debt it pays.
//
// Length is the dive's money (LENGTH in main.js), and the swarms are finite: what has been eaten does not come back. So a fish that has eaten
// the small swarms and is then bitten short can find nothing left that it is long enough to wrap. The rule that keeps the money honest:
// food that comes back can win back length the fish lost to being hurt, and can never add new length.
//
// The debt. Beside the fish as it is, the dive keeps the fish as it would be had it never been hurt (`whole`): it eats every fish of finite food
// that the real one eats (debtEat), at the price its own length would pay, and it spends what the real one spends on purpose (the tail shed as a
// decoy, a rift's toll: debtSpend), so those prices stay prices. What is owed is the gap between the two. A hit widens it by what the hit took;
// finite food can narrow it a little, because a short fish pays less for a segment than a long one does. Measuring the gap against the never-hurt
// fish, and not only counting what each hit took, is what makes the promise exact: a fish that is bitten, eats a big swarm cheaply while short and
// is then paid back can never end longer than finite food alone would have made it.
//
// The fry. While anything is owed, young fish gather at the homes of small swarms that have been eaten, one every `back` seconds a home while the
// oarfish is more than `away` metres from it, up to a small swarm's number. They are caught as a small swarm is (wrapped, from 8 segments), and the
// fish they are worth go only to the debt (debtRepay): owed segments grow back at the normal price, and what is left once nothing is owed is
// dropped. They never fill the crest. The bloom's fry that come back are young fish too and pay the same way (world.revive marks every fish that
// comes back). Nothing owed, no fry come: those already waiting drift off, one every `fade` seconds, only while the oarfish is away from them, so
// none vanishes in front of it.
//
// A mouth too short to wrap. Under `snap.below` segments a body cannot go round even a small swarm. So there the head snaps single fish, one every
// `snap.every` seconds, from any swarm within `snap.reach` metres of the snout: young fry (they pay the debt), the bloom's fry, or a fish off any
// swarm (finite food, counted off that swarm's own number, so nothing is made from nothing). From `below` up, nothing changes.
//
// Numbers chosen with tools/budget.mjs, which models the economy from the game's own figures and prints what they give.
export const FRY = {
  // back: seconds for one young fish to come back to an emptied home; away: metres the head must be from that home's swarm for it to count; most: the
  // most a home holds (a small swarm's number); fade: with nothing owed, seconds between young fish drifting off from a home the oarfish is away from
  back: 14, away: 20, most: 8, fade: 6, // (most: SWARMS.s.n in world.js, written out because world.js reads this table)
  // under `below` segments the head snaps single fish: within `reach` metres of the snout, one every `every` seconds
  snap: { below: 8, reach: 1.1, every: 0.45 },
  // how a young fish looks: `size` of a grown one, and `pale` of the way from its swarm's colour to white
  look: { size: 0.7, pale: 0.45 },
  // the count toward the next segment, heard and seen (main.js: repay, the crest; music.js: fry): each young fish snapped toward what is owed plays the
  // next of `notes` notes rising up the band's chord, and the crest glows one step brighter in `glow` (a pale pink: not the charge's gold); the segment
  // comes back on the last note, which resolves the phrase, and the glow flashes (`flash` seconds). Where a segment costs more than `notes` fish (past 11
  // segments) the count takes more than one phrase; it is never stretched. The count is the debt's own (`fry`), so it is never forgotten while anything
  // is owed: a phrase left half played waits where it was
  phrase: { notes: 5, glow: '#ff9dbd', flash: 0.7 }, // (glow: the fry's pink, as deep as it must be to stay pink when added over pale water)
};
// where the count toward the next segment stands, in steps of the phrase: 0 nothing yet, 1 to `notes` (the debt's `fry`, counted in phrases)
export const phraseStep = (d) => (d.fry > 0 ? ((d.fry - 1) % FRY.phrase.notes) + 1 : 0);

// ---------------------------------------------------------------- the debt (pure: main.js keeps one per dive, tools/budget.mjs drives the same code)
// cost(segs): fish to grow one segment at that length (growCost, with the worn shells' discount). most: the longest a fish can be.
export const createDebt = (segs) => ({ whole: segs, food: 0, fry: 0 });
export const owedOf = (d, segs) => Math.max(0, d.whole - segs);
// finite food: the never-hurt fish eats it too. Full grown, what it eats goes to the crest, which is not length, so it is not kept here
export function debtEat(d, n, cost, most) {
  d.food += n;
  while (d.whole < most && d.food >= cost(d.whole)) { d.food -= cost(d.whole); d.whole++; }
  if (d.whole >= most) d.food = 0;
}
// length spent on purpose (a shed tail, a rift's toll): the never-hurt fish would have paid it as well
export function debtSpend(d, n) { d.whole -= n; }
// length come by in other ways (a cleaning station, the Pearl's bait taken back, a testing tool): never leave the fish longer than the never-hurt one
export function debtLevel(d, segs) { if (segs > d.whole) { d.whole = segs; d.food = 0; } }
// young fry: n fish toward what is owed. Returns the fish's new length; what is left over once nothing is owed is dropped
export function debtRepay(d, segs, n, cost, most) {
  if (owedOf(d, segs) <= 0) { d.fry = 0; return segs; }
  d.fry += n;
  while (owedOf(d, segs) > 0 && segs < most && d.fry >= cost(segs)) { d.fry -= cost(segs); segs++; }
  if (owedOf(d, segs) <= 0) d.fry = 0;
  return segs;
}

// ---------------------------------------------------------------- the homes (one per band's world; main.js steps it)
// A home is a small swarm of the band's own (not a twin's half, not the bloom's fry, which come back by bloom.js) that has once been empty.
// hooks: owed() (segments owed now), head() ({ x, z } of the snout), say(text) (the one line, said once)
export function createFryHomes(world, hooks) {
  const homes = world.schools.filter((sc) => sc.tier === 's' && !sc.bloom && !sc.of && sc.kind !== 'half' && sc.n === FRY.most);
  const state = { came: 0, left: 0 };
  function update(dt) {
    const owed = hooks.owed(), head = hooks.head();
    for (const sc of homes) {
      if (sc.left <= 0) sc.emptied = true;
      if (!sc.emptied) continue;
      const away = Math.hypot(world.wrap(sc.x - head.x), world.wrap(sc.z - head.z)) > FRY.away;
      if (!away) continue; // nothing gathers, or leaves, while the oarfish is by: the clock waits
      sc.fryT = Math.min(FRY.back, (sc.fryT || 0) + dt); // (held at `back` while nothing is owed or the home is full: one is ready the moment it is owed again)
      if (owed > 0) { sc.fadeT = 0; if (sc.left < FRY.most && sc.fryT >= FRY.back) { sc.fryT = 0; if (world.revive(sc)) { state.came++; if (state.came === 1) hooks.say(); } } }
      else if (sc.young > 0 && (sc.fadeT = (sc.fadeT || 0) + dt) >= FRY.fade) { sc.fadeT = 0; if (world.leave(sc)) state.left++; }
    }
  }
  return { update, homes, state, world };
}
