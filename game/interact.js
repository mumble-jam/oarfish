// The interact button (George, 28 Nov: "we'll need an 'interact' button for trading and bribing as this stopping mechanics is a bit too rigid";
// brief /home/claude/brief/interact-button.md). Trading and paying were done by stopping: the head or the body let go over a thing and held there about
// a second. That was rigid (George could not place a shell at the octopus's dishes, and paid the Keeper while resting on his stone). Now one key does
// them (R, Triangle / Y, or a button on the screen that is there only while something is in reach), and nothing is bought or paid by resting.
//
// What gets it (seven actions, all trading or paying):
//   the hermit crabs' table      buy the shell                 (sandflat.js; the price in rings on the table; too few discs or no room refuses as before)
//   the octopus's den            ask him to lay out your shells, and later: take your shells back   (garden.js)
//   a dish with a shell in it    pick this shell; the same dish again: put it back
//   another dish, one picked     place it here (swap them, where a shell lies there)
//   his hoard stone              restyle my coat (free; each press the next style)
//   the Keeper's stone           bribe the Keeper              (bribe.js; works in the middle of the fight, as before)
// What stays as it was, because stillness or the body is the activity itself: the cleaning stations, the goby and its shrimp, the puffer's circle,
// the vent, the squid's shoal, the garden eels, every swarm, the capstan, the windows, hauling and the offering, diving into the rift (its own key).
//
// Each place offers what can be done there now (`offer`: { verb, word, x, y, z, d, act }), worked out in its own update from the head: the thing must
// be within `reach` metres of the head across (from its edge), and the head no more than `high` metres above or below its top. main.js takes the
// nearest offer of all of them (`pick`), hangs the key and the verb over the thing (the prompt chip), and calls its `act` when the key is pressed:
// one press, one action, at once. A press with nothing in reach does nothing.
export const INTERACT = {
  reach: 2, // metres from the thing's edge to the head, across
  high: 4, // metres the head may be over (or under) the thing's top
  glow: 0.55, // the light over the thing that is in reach (its opacity), so the eye finds what the chip names
};

// across from the head (hx, hz) to a round thing at (x, z) of radius r, less its radius; Infinity if the head is too high or low over its top (y)
export function reachOf(hx, hy, hz, x, y, z, r) {
  if (Math.abs(hy - y) > INTERACT.high) return Infinity;
  return Math.max(0, Math.hypot(hx - x, hz - z) - r);
}

// the nearest of the offers (null ones skipped)
export function pick(...offers) {
  let best = null; for (const o of offers) if (o && (!best || o.d < best.d)) best = o; return best;
}
