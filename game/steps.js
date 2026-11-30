// Work that can be done in slices (ride.js: the 2nd band's ancestor settled ahead, while the fish is still in the 1st band).
// A long piece of work is written once, as a generator (`function*`) that `yield`s now and then between small pieces of itself; the same
// generator is either run through at once (`drain`: what every caller that wants the answer now gets, exactly as before) or a few
// milliseconds at a time (`slices`), so the answer is the same to the letter either way. A yield carries nothing (or a word naming where it
// is, for the tools that look for long pieces); what a generator returns is its answer.

// run it through at once and give its answer
export function drain(it) { let r; while (!(r = it.next()).done); return r.value; }

// run it a few milliseconds at a time: step(ms) goes on while another piece as long as the last would still end within `ms` (always at least
// one piece) and says whether it is finished;
// finish() runs the rest at once. stats: pieces run, the longest one (ms, and the word yielded just before it), the time spent in all
export function slices(it, { clock = () => performance.now() } = {}) {
  const job = { done: false, value: undefined, stats: { pieces: 0, steps: 0, longest: 0, at: null, spent: 0, worstStep: 0, long: [] } }; // (long: pieces over 3 ms, [ms, word before, word after], the longest kept)
  let last = null;
  const one = () => { const t = clock(), r = it.next(), d = clock() - t; const S = job.stats; S.pieces++; S.spent += d;
    if (d > S.longest) { S.longest = d; S.at = last; } if (d > 3) { S.long.push([+d.toFixed(2), last, r.done ? 'end' : r.value]); if (S.long.length > 40) S.long.sort((a, b) => b[0] - a[0]).length = 20; } last = r.value; if (r.done) { job.done = true; job.value = r.value; } return d; };
  job.step = (ms) => { if (job.done) return true; const t0 = clock(); let d = 0; do d = one(); while (!job.done && clock() - t0 + d < ms); // (no piece is begun that the last one's length says would run past `ms`)
    const S = job.stats; S.steps++; S.worstStep = Math.max(S.worstStep, clock() - t0); return job.done; };
  job.finish = () => { while (!job.done) one(); return job.value; };
  return job;
}
