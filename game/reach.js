// The render distance, a test (small4; the owner's call of 4 Dec: 'Render distance slider, working in both directions, for testing for now. Later it
// becomes adaptive to the player's hardware: let it see as far as the machine allows. Note: the fog also carries the mood of depth, so compare before
// committing'). One number, `REACH.k`, from `least` to `most` times each band's own distance (FLOORS `fog[1]`: how far past the fish the fog is whole);
// 1 as shipped, every band as it was. main.js scales the fog's far edge with it and the camera's far plane after it; whatever draws or hides by distance
// reads the fog's far edge (the dressing, the sand flat, the bloom water, the octopus's garden, the lures and lamps) or multiplies its own reach by
// `reachK()` (the currents' looks, the reef's trumpetfish, the kelp forest's box jelly), so nothing comes or goes inside the fog at any setting.
// Kept in localStorage['oarfish.reach']; live (the Workbench's dial "Render distance (a test)", main.js).
export const REACH = {
  k: 1, // the setting now
  least: 0.5, most: 3, shipped: 1, step: 0.05,
  camFar: 260, // m: the camera's far plane at 1 (as before); it goes with the setting, never nearer than the fog's far edge and a margin
  margin: 12, // m kept between the fog's far edge and the far plane
};
const KEY = 'oarfish.reach';
const clampK = (v) => Math.min(REACH.most, Math.max(REACH.least, Number.isFinite(+v) ? +v : REACH.shipped));
try { const v = JSON.parse(localStorage.getItem(KEY)); if (v != null) REACH.k = clampK(v); } catch { /* storage is a convenience only */ }
export function setReach(v) { REACH.k = clampK(v); try { localStorage.setItem(KEY, JSON.stringify(REACH.k)); } catch { /* storage is a convenience only */ } return REACH.k; }
// for a reach that was set for the band's fog at 1: never less than it was (a nearer fog hides more, it does not need things taken away sooner)
export const reachK = () => Math.max(1, REACH.k);
