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
  // the puffer's favour taking a bite (favour.js; the owner, 29 Nov). No freeze, no shake, no flash: a soft swell of spines and a soft sound of its own.
  // time: s, the whole puff; out: the part of it the spines take to stand; hold: from here they are drawn back and fade; ball: its radius from and to (m);
  // ballAlpha: how much of the pale ball is seen; reach: the spines' length (m); spines: how many; knock: metres the biter is pushed back, over `knockT` s
  favour: { time: 0.75, out: 0.16, hold: 0.45, ball: [0.18, 0.5], ballAlpha: 0.55, reach: 0.42, spines: 22, knock: 1.4, knockT: 0.3,
    // the sound: a breath puffing up (noise, bandpassed low, swelling in `swell` s and gone in `decay`), a round note gliding up a fifth under it
    // (`from` to `to` Hz), and a few dry ticks of the spines (`ticks`, over `span` s, high and quiet). All on the fx bus, under the band's level
    sound: { gain: 0.32, swell: 0.05, decay: 0.32, bp: 520, from: 330, to: 495, glide: 0.12, ticks: 5, span: 0.09, tick: 5200, tickGain: 0.09 } },
  shed: { // the tail dropped as bait: one press, instant, no freeze
    snap: { gain: 0.5, hz: 4200, decay: 0.03 }, // the snap: a dry click of noise (highpass at hz), how loud, how quick
    note: { gain: 0.16, decay: 0.9, above: 84 }, // the bright note: a note of the chord the band is on at that moment, at or over this MIDI note; how loud, how long it rings
    // the dropped piece, while it is bait (as long as the loose piece lives and is a decoy, 7 s unless eaten sooner): it keeps writhing at
    // least `floor` of its first writhe (TAIL.piece.writhe) and jerks every `every` s; a glint runs down it from the cut to the tip every `glint` s
    twitch: { floor: 0.45, every: 0.85, jerk: 0.5, snap: 0.14 }, // jerk: radians a bone at the jerk's top; snap: how quickly a jerk dies (s)
    glint: { every: 1.1, run: 0.45, size: 0.5, tone: '#fffaf0' }, // size: metres across at its brightest
  },
  // the Spine's kill (spinekill.js; the owner, 29 Nov: more feedback, of its own, so the player knows at once the Spine did it). Times are seconds from the moment
  // it struck (worn) or reached the bait (shed): stiff and trembling till `convulse`, the convulsion lasting `jerk`, rolling over from `roll` in `over`, fading from `fade`, gone at `end`
  spine: { tone: '#d83c5f', freeze: 0.033, shake: 0.2, // the dive holds still two frames (a bite's is three, 0.05); a small shake (a bite's 0.24), both under the Screen shake dial
    time: { burst: 0.1, flash: 0.35, ring: 0.45, convulse: 0.3, jerk: 0.16, roll: 0.5, over: 0.9, fade: 2.3, end: 2.9 },
    quill: { n: 7, spread: 0.8, long: 0.55, wide: 0.06, thin: 0.045, least: 0.6 }, // quills: how many, over how much of its length, how long and wide against its length (m), the thinnest, the least length a creature counts as
    flash: { size: 2.8, glow: 1.6, after: 0.35 }, // the burst of light (m across, plus its length), how bright its own skin is lit, and how much of that stays while it dies
    ring: 1.6, sink: -1.2, tremble: 0.09, stiff: 0.08, convulse: 0.7, // the ring's reach (m, plus its length); how far it drifts down (less than nothing: up); radians of tremble and of the convulsion; how much longer it is drawn, stiff
    rumble: [[0.85, 0.35, 90], [0.3, 0.6, 150]], // the hands: the crack, then the convulsion ([strong, weak, ms])
    sound: { crack: 0.62, splinter: 4, choke: 0.4, gurgle: 4, gap: 0.05, low: 210, under: 70 } }, // a crack (gain, and splinters after it) and a choke (gain, pulses `gap` s apart from `low` Hz, a falling tone to `under` Hz)
  shake: { shipped: 100 }, // the Settings dial "Screen shake", 0 (off) to 100 (full): scales every shake of the camera in the game
};
