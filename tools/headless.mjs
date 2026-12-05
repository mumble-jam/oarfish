// Builds a band's world in Node: no browser, nothing drawn. For the tools that count, compare and map what a band holds
// (tools/digest.mjs, tools/shot_map.mjs).
//   const game = await load();                      the game as it is in this folder
//   const game = await load({ ref: 'main' });       the game as it was at a commit: unpacked under out/headless/, which git ignores
//   const b = game.build(4242, 0);                  { THREE, scene, world, size, spawn, wrap, solids, sites }
// A world made before the size belonged to the world (world.size) is read through the module's own T and SPAWN. One made before `solids`,
// `sites` and the turn and corners of each piece (`turn`, `box` in world.pieces()) were handed out has them handed out in the unpacked copy:
// two lines of its world.js are added to, and nothing that builds the world is touched.
import fs from 'node:fs'; import path from 'node:path'; import { execFileSync } from 'node:child_process'; import { pathToFileURL } from 'node:url';
const ROOT = path.resolve(import.meta.dirname, '..');

// the game paints three small textures on a canvas; here a canvas is a thing that holds nothing
if (!globalThis.document) globalThis.document = { createElement: () => ({ width: 0, height: 0, getContext: () => ({ createImageData: (w, h) => ({ data: new Uint8ClampedArray(w * h * 4) }), putImageData() {} }) }) };

export async function load({ ref = null, bed = null, dress = null } = {}) { // dress: 'all' lays the dressing as before the footprint rule (the job "solid"; also OARFISH_DRESS=all) // bed: 'bold' | 'gentle' | 'flat' for this load, over OARFISH_BED (the full check of 5 Dec: comparisons with commits before the bed run on the flat bed)
  let dir = path.join(ROOT, 'game'), name = 'this folder';
  if (ref) {
    const sha = execFileSync('git', ['-C', ROOT, 'rev-parse', '--short=12', `${ref}^{commit}`]).toString().trim(), base = path.join(ROOT, 'out', 'headless', sha);
    dir = path.join(base, 'game'); name = `${ref} (${sha})`;
    if (!fs.existsSync(path.join(dir, 'world.js'))) {
      fs.mkdirSync(base, { recursive: true });
      execFileSync('tar', ['-x', '-C', base], { input: execFileSync('git', ['-C', ROOT, 'archive', '--format=tar', sha, 'game'], { maxBuffer: 1 << 28 }) });
      const file = path.join(dir, 'world.js'), src = fs.readFileSync(file, 'utf8');
      if (!/\bsolids\b/.test(src)) { // an older world: hand out what stands in the way and what ground is claimed, as the newer ones do
        const at = '  return { update, react, pushOut,';
        if (!src.includes(at)) throw new Error(`cannot read what is solid in the world of ${name}: its last line is not the one expected`);
        const piece = '    return sc.items.map((it) => ({ name, x: it.x,';
        if (!src.includes(piece)) throw new Error(`cannot read how the pieces are turned in the world of ${name}: world.pieces() is not as expected`);
        fs.writeFileSync(file, src.replace(at, '  return { solids: colliders, sites, update, react, pushOut,').replace(piece, '    return sc.items.map((it) => ({ turn: [it.q.x, it.q.y, it.q.z, it.q.w], box: [b.min.x, b.min.y, b.min.z, b.max.x, b.max.y, b.max.z], name, x: it.x,'));
      }
    }
  }
  const mod = (file) => import(pathToFileURL(path.join(dir, file)).href);
  const THREE = await import('three'), W = await mod('world.js');
  // OARFISH_BED=flat lays every band on the bed as it was before bed.js (dunes: the shaped bed, as shipped); a copy without bed.js ignores it
  // (OARFISH_BED=bold|gentle|flat since the job "dome": bold is the default; 'dunes' reads as bold; a copy from before the three-state switch takes flat or not)
  // (a copy's modules are loaded once a process, so a load that asks for no bed puts back the shape the copy ships with, in case an earlier load in the same
  // process asked for another: one check's flat bed must not carry over into the next check's world)
  if (fs.existsSync(path.join(dir, 'bed.js'))) { const Bd = (await mod('bed.js')).BED, v = bed || process.env.OARFISH_BED; if ('style' in Bd) { Bd.__shipped ??= Bd.style; Bd.style = v ? (['bold', 'gentle', 'flat'].includes(v) ? v : 'bold') : Bd.__shipped; } else { Bd.__shipped ??= Bd.on; Bd.on = v ? v !== 'flat' : Bd.__shipped; } }
  // OARFISH_DRESS=all (or load({ dress: 'all' })): the dressing laid as before the job "solid"'s footprint rule (world.js DRESS), for the comparisons with
  // older commits; a load that asks for nothing puts back what the copy ships with
  if (W.DRESS && 'on' in W.DRESS) { W.DRESS.__shipped ??= W.DRESS.on; const v = dress || process.env.OARFISH_DRESS; W.DRESS.on = v ? v !== 'all' : W.DRESS.__shipped; }
  function build(seed, band, opts = {}) {
    const scene = new THREE.Scene(), world = W.createWorld(scene, { seed, floor: band, nest: null, ...opts });
    const size = world.size ?? W.T, spawn = world.spawn ?? W.SPAWN, wrap = world.wrap ?? W.wrapD;
    return { THREE, scene, world, size, spawn, wrap, solids: world.solids, sites: world.sites };
  }
  return { THREE, W, mod, build, name, dir };
}
