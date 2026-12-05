// Shader programs kept for the page (perf2, 5 Dec). three.js deletes a material's program when the last material using it is disposed, and a band
// or a dive disposes all of its materials when it goes, so every band entered, every new descent and the keeper made again at a death linked the very
// same programs again (about 30 a band, 37 a new descent, 7 a death on band 1: tools/restart_check.mjs programs), a long frame each time in a
// software renderer. Here every program three.js makes for one of its own materials (a cache key that begins with the material's shader name: basic,
// lambert, physical, points... with whatever onBeforeCompile adds, named by customProgramCacheKey) is counted as used once more, so it is never let go:
// the next material with the same key, in this band or the next, finds it compiled. What a key stands for must be the same source every time: a patch
// that writes a number into the shader names it in its key (seal.js's shoal, `riftShoal|…`); restart_check's programs part holds it (a key standing for
// two sources fails). A ShaderMaterial's key carries the ids three.js gives its source text, which are new each time the last material with that text
// goes, so those are left to come and go as before (none is made per band). How many are kept is bounded by the keys there are (about 170 for all
// five bands and the looks); a program is small, and nothing else on the GPU is kept.
export function keepPrograms(renderer) {
  const list = renderer.info.programs; if (!list || list.__kept) return;
  const push = list.push;
  list.push = function (...ps) { for (const p of ps) if (p && typeof p.cacheKey === 'string' && !/^\d/.test(p.cacheKey)) { p.usedTimes++; p.__kept = true; } return push.apply(this, ps); };
  list.__kept = true;
}
