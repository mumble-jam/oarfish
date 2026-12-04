// The puffer's favour (the owner, 29 Nov: the finished circle's old gift, the breath back in its calm middle, was worthless: stamina is rarely a
// problem, least of all on the quiet sand flat). Finishing the puffer's circle (sandflat.js) gives the fish THE PUFFER'S FAVOUR: the next bite costs
// it nothing. One at a time; it lasts until a bite uses it, across the bands of the same dive, and not into the next dive (it is on `run`, which
// a new dive makes again). main.js keeps it (`run.favour`) and spends it in `game.bite`, before the Cap.
// What counts as a bite (FAVOUR.kinds, the `kind` game.bite is handed): a Tail-biter of any grade and a Humboldt squid's strike ('biter'), an
// Angler's lunge ('angler'), the black swallower's swallow of one segment ('swallower'), a Leech's bite when it finds nothing eaten to eat
// ('leech'), every keeper's bite or blow that takes segments ('guard': the Keeper, the Shearer, the Lamplighter, the Warden), the Sum's ('sum'),
// and the Workbench's "Lose a segment" ('bite'). Not bites: a sea nettle's or the box jelly's sting ('sting'), a hook ('hook'), the spined
// drifter's brush ('mine'), the rift's toll and a shed (they do not go through game.bite).
// What is seen and heard when it takes a bite: a puff of spines round the bitten part, in the puffer's own colours (this module's `burst`: a pale
// ball swelling and going down again, short spines standing out of it and drawn back; no flash, nothing strobes), and a soft sound of its own
// (music.js `favour`, FEEL.favour.sound); the biter is knocked back a little (main.js) and gets nothing; no length is lost, nothing is owed to the
// fry, and the gauge shows no bite (its mark simply goes).
// The mark on the gauge: a tiny puffed, spined roundel engraved as the shells' signs are (the game's ink, its line), at the tail end of the track,
// where a bite would land (this module's `mark`, laid in the gauge's `.ruler` and placed by the gauge's own --segs and --tick, so the gauge's code is
// not touched).
import * as THREE from 'three';
import { FEEL } from './feel.js';

export const FAVOUR = {
  kinds: ['biter', 'angler', 'swallower', 'leech', 'guard', 'sum', 'bite', 'barracuda'],
  tones: { ball: '#f3efe6', spine: '#d6b98a', back: '#b08a5a', spot: '#fffaf0' }, // the puffer's belly, fins, flank and spots (npc.js `puffer`)
  ink: '#06222e', // the gauge's ink (lengthtrack.js TRACK.ink)
  mark: { size: 17, gap: 5 }, // px across, and its gap past the track's last tick
};

// the roundel: a puffed ball with spines all round, engraved: the ball in the puffer's pale belly with a darker back, spots, a ring of spines
export function favourSvg(size = FAVOUR.mark.size) {
  const T = FAVOUR.tones, I = FAVOUR.ink, spines = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); return `M${(11 + c * 6.4).toFixed(2)} ${(11 + s * 6.4).toFixed(2)}L${(11 + c * 9.6).toFixed(2)} ${(11 + s * 9.6).toFixed(2)}`; }).join('');
  return `<svg viewBox="0 0 22 22" width="${size}" height="${size}" aria-hidden="true"><path d="${spines}" stroke="${I}" stroke-width="1.15" stroke-linecap="round"/><circle cx="11" cy="11" r="6.6" fill="${T.ball}" stroke="${I}" stroke-width="1.1"/>`
    + `<path d="M4.6 10.2Q11 3.4 17.4 10.2Q11 8.4 4.6 10.2Z" fill="${T.back}" stroke="${I}" stroke-width=".6" stroke-linejoin="round"/><g fill="${T.spot}" stroke="${I}" stroke-width=".35"><circle cx="9" cy="7.6" r=".8"/><circle cx="13" cy="7.9" r=".7"/></g>`
    + `<circle cx="14.2" cy="11.4" r="1" fill="${I}"/><path d="M6.6 13.6Q11 16.6 15.4 13.4" fill="none" stroke="${I}" stroke-width=".6" stroke-linecap="round" opacity=".8"/></svg>`;
}

// root: the gauge (#scale). Its mark, shown while the fish has the favour
export function createFavourMark(root) {
  const ruler = root.querySelector('.ruler'), el = document.createElement('i'); el.className = 'favour-mark'; el.hidden = true; el.innerHTML = favourSvg(); el.setAttribute('aria-label', 'The puffer’s favour: the next bite costs you nothing');
  el.style.cssText = `position: absolute; left: calc(var(--segs) * var(--tick) + ${FAVOUR.mark.gap}px); bottom: -3px; line-height: 0; pointer-events: none; color: ${FAVOUR.ink};`;
  ruler.appendChild(el);
  return { el, set(on) { if (el.hidden === !on) return; el.hidden = !on; } };
}

// the puff of spines, in the world: burst(at) at a point of the body; update(dt) each frame
export function createFavourFx(scene) {
  const F = FEEL.favour, calm = matchMedia('(prefers-reduced-motion: reduce)');
  const group = new THREE.Group(); group.name = 'favour-puff'; group.visible = false; scene.add(group);
  const ballMat = new THREE.MeshLambertMaterial({ color: FAVOUR.tones.ball, flatShading: true, transparent: true, opacity: 0, depthWrite: false });
  const ball = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 1), ballMat); group.add(ball);
  const spineGeo = new THREE.ConeGeometry(0.045, 1, 4); spineGeo.translate(0, 0.5, 0);
  const spineMat = new THREE.MeshLambertMaterial({ flatShading: true, transparent: true, opacity: 0, depthWrite: false });
  const spines = new THREE.InstancedMesh(spineGeo, spineMat, F.spines); group.add(spines);
  const dirs = Array.from({ length: F.spines }, (_, i) => { const y = 1 - (2 * (i + 0.5)) / F.spines, r = Math.sqrt(1 - y * y), a = i * 2.39996; return new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r); });
  { const c = new THREE.Color(); dirs.forEach((_, i) => spines.setColorAt(i, c.set(i % 3 ? FAVOUR.tones.spine : FAVOUR.tones.back))); spines.instanceColor.needsUpdate = true; }
  const st = { t: Infinity, bursts: 0, at: new THREE.Vector3(), peak: 0 };
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), P = new THREE.Vector3(), S = new THREE.Vector3();
  function burst(at) { st.t = 0; st.bursts++; st.at.copy(at); group.position.copy(at); group.visible = true; }
  function update(dt) {
    if (st.t === Infinity) return; st.t += dt; const T = F.time, k = st.t / T;
    if (k >= 1) { st.t = Infinity; group.visible = false; return; }
    // out quickly (the first `out` of the time), held, drawn back and faded: a smooth swell, once
    const o = F.out, up = k < o ? 1 - Math.pow(1 - k / o, 3) : k < F.hold ? 1 : 1 - Math.pow((k - F.hold) / (1 - F.hold), 2), fade = k < F.hold ? 1 : 1 - (k - F.hold) / (1 - F.hold);
    const quiet = calm.matches, rad = F.ball[0] + (F.ball[1] - F.ball[0]) * (quiet ? 1 : up), len = F.reach * (quiet ? 1 : up);
    ball.scale.setScalar(rad); ballMat.opacity = F.ballAlpha * fade; spineMat.opacity = fade; st.peak = Math.max(st.peak, rad);
    dirs.forEach((d, i) => { Q.setFromUnitVectors(UP, d); P.copy(d).multiplyScalar(rad * 0.85); M.compose(P, Q, S.set(1, Math.max(0.01, len), 1)); spines.setMatrixAt(i, M); });
    spines.instanceMatrix.needsUpdate = true;
  }
  function dispose() { scene.remove(group); ball.geometry.dispose(); ballMat.dispose(); spineGeo.dispose(); spineMat.dispose(); spines.dispose(); }
  return { burst, update, dispose, state: st, group };
}
