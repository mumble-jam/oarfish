// How a bite and a shed feel: every number of it in one place (the owner's brief of 27 Nov, night order item 8). None of it is a rule:
// what a bite takes, what a shed costs, the bait and what any creature does are as they were. Read by main.js (the freeze, the shake,
// the shake setting, when each part plays), tail.js (the flash on the bitten segment, the bait's twitch and glint) and music.js (the
// sounds and the muffle).
//
// The owner's limit: clearly below Hollow Knight, where the freeze and shake on a hit are strong enough that players say it causes a
// second hit. So the freeze is three frames at sixty a second, the shake about as big as a ram's (the Keeper's slam is bigger), and the
// fish stays steerable all through: a key, button or tap that comes while the dive is held still is kept and read when it goes on.
export const FEEL = {
  bite: { // only a bite that takes length (lose() in main.js): one the Cap takes, a dashing head, a safe fish, a sting that takes nothing get none of it
    freeze: 0.05, // s: the dive holds still (run.freeze, as a ram's and a catch's do); never more than this from a bite
    flash: { strength: 1, time: 0.2, width: 1.3, tone: '#fff4e8' }, // the bitten segment lights: how bright (against the wound's glow), how long it takes to go (s), how many segments wide, its colour
    shake: { amp: 0.24, time: 0.22 }, // the camera's shake: metres of jitter at its start (a ram's is 0.22, the Keeper's slam 0.4), and how long it takes to die away (s)
    crunch: { grains: 6, span: 0.07, low: 1400, high: 3800, thump: 0.5, gain: 0.55 }, // the crunch: short grains of noise spread over `span` s, bandpassed between low and high Hz, a low thump under them, how loud against the band
    muffle: { hz: 650, dip: 0.72, beats: 1, back: 0.22 }, // the band muffles: its lowpass falls to `hz` and its level to `dip` for `beats` of the band's beat, then comes back with this time constant (s)
  },
  shed: { // the tail dropped as bait: one press, instant, no freeze
    snap: { gain: 0.5, hz: 4200, decay: 0.03 }, // the snap: a dry click of noise (highpass at hz), how loud, how quick
    note: { gain: 0.16, decay: 0.9, above: 84 }, // the bright note: a note of the chord the band is on at that moment, at or over this MIDI note; how loud, how long it rings
    // the dropped piece, while it is bait (as long as the loose piece lives and is a decoy, 7 s unless eaten sooner): it keeps writhing at
    // least `floor` of its first writhe (TAIL.piece.writhe) and jerks every `every` s; a glint runs down it from the cut to the tip every `glint` s
    twitch: { floor: 0.45, every: 0.85, jerk: 0.5, snap: 0.14 }, // jerk: radians a bone at the jerk's top; snap: how quickly a jerk dies (s)
    glint: { every: 1.1, run: 0.45, size: 0.5, tone: '#fffaf0' }, // size: metres across at its brightest
  },
  shake: { shipped: 100 }, // the Settings dial "Screen shake", 0 (off) to 100 (full): scales every shake of the camera in the game
};
