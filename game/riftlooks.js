// The rift's look, a trial (the owner, 30 Nov: the opposite of the glow it has now, 'very, very slightly pulsating darkness as we're going deeper').
// Two looks behind one Workbench switch ("Rift look: glow / darkness"), kept in localStorage['oarfish.riftlook'] and changed live:
//   glow      the gold light under the cloud and the pale beam, exactly as before (world.js: `lamps`, `beaconMat`; nothing here is read).
//   darkness  the same meshes turned dark: the two pools of light laid over the cloud, the heart and the loom, and the beam, each given a dark tone
//             and laid over what is behind it (normal blending) instead of added, so the mouth, and the water just above it, read as a darker,
//             deeper place. Open, it breathes: a smooth sine of `period` seconds, `pulse` of its strength either way (nothing flashes). Sealed,
//             it lies flat and still (the breath comes and goes over `ease` seconds when the seal opens, never a cut). On the deep bands, where the
//             water is already nearly black, a thin pale rim is laid along the ledges' inner edge (`rim`, made the first time it is asked for, so a
//             band is built exactly as before), so that the shape of the mouth reads.
// The seal's own gold (seal.js reads world.rift.light()) is left as it is: rift.light() reports the glow's swell whichever look is shown.
export const RIFTLOOK = {
  looks: ['glow', 'darkness'], // the first is the one a player gets until the owner picks
  names: { glow: 'glow', darkness: 'darkness' },
  period: 7, pulse: 0.05, ease: 2, // seconds a breath; its depth, a share of the darkness's strength either way; seconds for the breath to come in when the seal opens
  spread: [1.15, 1.9], // the two pools are drawn this much longer along the rift and wider across it (the walls and ledges hide what passes under them),
  topOrder: -2.9, // and the upper pool is drawn over the thin wisps at the ledges' height (-3), so the pale cloud does not grey the dark
  rimWide: 0.35, // metres: the rim's width, lying on the ledge at its inner edge
  // per band that has a rift (0 the sunlight zone .. 3 deep twilight): the dark's tone; how strong it is (opacity at the middle of the rift) for the pool
  // between the layers of cloud, the pool on top of the bank, the heart, the loom over the mouth and the beam; and the rim (0: none)
  tones: [
    { dark: '#06202a', low: 0.95, top: 0.95, heart: 0.5, loom: 0.32, beam: 0.22, rim: 0 },
    { dark: '#051a28', low: 0.95, top: 0.95, heart: 0.5, loom: 0.32, beam: 0.22, rim: 0 },
    { dark: '#030f1c', low: 0.95, top: 0.95, heart: 0.55, loom: 0.34, beam: 0.24, rim: 0 },
    { dark: '#010610', low: 0.95, top: 0.9, heart: 0.6, loom: 0.36, beam: 0.24, rim: 0.3, rimTone: '#cfe2f2' },
  ],
};

const KEY = 'oarfish.riftlook';
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return RIFTLOOK.looks.includes(v) ? v : RIFTLOOK.looks[0]; } catch { return RIFTLOOK.looks[0]; } };
// the choice, for the whole page (the Workbench switch sets it; every band's rift reads it each frame)
export const riftLook = {
  look: read(),
  set(v) { if (!RIFTLOOK.looks.includes(v)) return this.look; this.look = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* storage is a convenience only */ } return v; },
  next() { return this.set(RIFTLOOK.looks[(RIFTLOOK.looks.indexOf(this.look) + 1) % RIFTLOOK.looks.length]); },
  name() { return RIFTLOOK.names[this.look]; },
};
