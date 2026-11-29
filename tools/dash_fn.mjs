// The dash's cymbal (music.js DASH: choked, and put on the band's grid), measured in Node with no browser and no sound card: the band is run on
// a stand-in AudioContext that only writes down what it is asked (every gain's automation), through the band's own render(). Then:
//   1. ten presses of the dash in two seconds (a quick, uneven hand), at three tempos, with the shipped dials: how many of the cymbal's voices
//      ever sound together (read from the voices' own gains: the envelope times the choke, above -60 dB of its peak), and where each hit lands
//      against the band's grid (the beats the band scheduled, written down as it went); the same presses with the choke off and quantise off, as
//      the game was before (to show what was fixed)
//   2. the longest the sound can wait after a press, at each grid, at the slowest and the fastest tempo the band plays (108 and 189 bpm), with
//      the shipped swing, worked out from DASH and the band's own clock, and the longest wait seen in a thousand random presses
//   node tools/dash_fn.mjs [--json]
import { pathToFileURL } from 'node:url';
import path from 'node:path';
const ROOT = path.resolve(import.meta.dirname, '..');

// ---- a stand-in AudioContext: nodes connect to anything, params keep their automation and can be read at any time
class Param {
  constructor(v = 0) { this.v0 = v; this.ev = []; }
  get value() { return this.v0; } set value(v) { this.v0 = v; }
  setValueAtTime(v, t) { this.ev.push({ k: 'set', v, t }); this.ev.sort((a, b) => a.t - b.t); return this; }
  linearRampToValueAtTime(v, t) { this.ev.push({ k: 'lin', v, t }); this.ev.sort((a, b) => a.t - b.t); return this; }
  exponentialRampToValueAtTime(v, t) { this.ev.push({ k: 'exp', v, t }); this.ev.sort((a, b) => a.t - b.t); return this; }
  setTargetAtTime(v, t, tc) { this.ev.push({ k: 'tgt', v, t, tc }); this.ev.sort((a, b) => a.t - b.t); return this; }
  cancelScheduledValues(t) { this.ev = this.ev.filter((e) => e.t < t); return this; }
  cancelAndHoldAtTime(t) { const v = this.at(t); this.cancelScheduledValues(t); this.setValueAtTime(v, t); return this; }
  // the value at time x, by the Web Audio rules for these four kinds of event
  at(x) {
    let v = this.v0, t = 0;
    for (let i = 0; i < this.ev.length; i++) {
      const e = this.ev[i];
      if (e.k === 'lin' || e.k === 'exp') {
        if (x < e.t) { const k = (x - t) / Math.max(e.t - t, 1e-9); return e.k === 'lin' ? v + (e.v - v) * k : v > 0 && e.v > 0 ? v * Math.pow(e.v / v, k) : v; }
        v = e.v; t = e.t; continue;
      }
      if (e.t > x) break;
      if (e.k === 'set') { v = e.v; t = e.t; }
      else if (e.k === 'tgt') { const end = this.ev[i + 1] ? this.ev[i + 1].t : Infinity, upto = Math.min(x, end); v = e.v + (v - e.v) * Math.exp(-(upto - e.t) / e.tc); t = upto; if (x <= end) return v; }
    }
    return v;
  }
}
function node(extra = {}) {
  const n = { connect: (o) => o, disconnect() {}, start() {}, stop() {}, type: '', buffer: null, ...extra };
  for (const k of ['gain', 'frequency', 'Q', 'detune', 'delayTime', 'pan', 'threshold', 'ratio', 'attack', 'release', 'knee', 'playbackRate']) n[k] = new Param(k === 'gain' ? 1 : 0);
  return n;
}
function mockContext() {
  const gains = [];
  return { gains, sampleRate: 8000, currentTime: 0, state: 'running', destination: node(),
    createGain() { const g = node(); gains.push(g); return g; }, createBiquadFilter: () => node(), createDynamicsCompressor: () => node(), createConvolver: () => node(), createDelay: () => node(),
    createOscillator: () => node(), createStereoPanner: () => node(), createBufferSource: () => node(),
    createBuffer: (ch, len) => ({ getChannelData: () => new Float32Array(len) }), startRendering: async () => null, resume: async () => {} };
}

// presses: seconds into the run; dials: the band's params to set; energy: the Energy dial (0..1, the tempo)
export async function presses({ at, dials = {}, energy = 0.5, from = 4 } = {}) {
  const { createMusic, DASH } = await import(pathToFileURL(path.join(ROOT, 'game/music.js')).href + `?${Math.random()}`);
  const ctx = mockContext(), music = createMusic({ context: ctx }); music.set('energy', energy); for (const [k, v] of Object.entries(dials)) music.set(k, v);
  const want = at.map((t) => t + from), voices = [], beats = new Map(); let i = 0;
  const step = 0.002, until = want[want.length - 1] + 1;
  await music.render(until, (t) => {
    for (const b of music.state.beats) beats.set(b.index, b);
    const hits = []; while (i < want.length && want[i] <= t + 1e-9) { hits.push(['dash', 1]); i++; }
    return { hits, activity: 0 };
  }, step);
  // the hits as the band wrote them down, each with its voice (read back from st.dash as it was made: the log keeps the record, the voice its gains)
  const log = music.state.fx.dash || [];
  return { music, DASH, log, beats: [...beats.values()].sort((a, b) => a.at - b.at), ctx };
}
// the same, with each voice's gains kept: hit() is wrapped so that st.dash is read just after each press
export async function measure({ at, dials = {}, energy = 0.5 } = {}) {
  const { createMusic, DASH } = await import(pathToFileURL(path.join(ROOT, 'game/music.js')).href + `?${Math.random()}`);
  const ctx = mockContext(), music = createMusic({ context: ctx }); music.set('energy', energy); for (const [k, v] of Object.entries(dials)) music.set(k, v);
  const from = 4, want = at.map((t) => t + from), voices = [], beats = new Map(); let i = 0, lastDash = null;
  const hit = music.hit; music.hit = (k, s) => { const r = hit(k, s); const d = music.state.dash; if (k === 'dash' && d && d !== lastDash) { voices.push(d); lastDash = d; } return r; };
  await music.render(want[want.length - 1] + 1, (t) => {
    for (const b of music.state.beats) beats.set(b.index, b);
    const hits = []; while (i < want.length && want[i] <= t + 1e-9) { hits.push(['dash', 1]); i++; }
    return { hits, activity: 0 };
  }, 0.002);
  const B = [...beats.values()].sort((a, b) => a.at - b.at), log = (music.state.fx.dash || []).slice(-at.length);
  // how loud each voice is at time x: its envelope (noise()'s gain) times its choke, against its own peak
  const level = (v, x) => (x < v.at ? 0 : v.voice.g.gain.at(x) * v.choke.gain.at(x)); // (nothing before its source starts)
  const peak = (v) => { let m = 0; for (let x = v.at; x < v.at + 0.4; x += 0.0005) m = Math.max(m, level(v, x)); return m; };
  const P = voices.map(peak);
  // overlap: any moment at which two voices are both above -60 dB of their peaks
  let overlap = 0, most = 0; const t0 = voices.length ? voices[0].at : 0, t1 = voices.length ? voices[voices.length - 1].at + 0.5 : 0;
  for (let x = t0; x < t1; x += 0.0005) { let k = 0; voices.forEach((v, j) => { if (level(v, x) > P[j] * 1e-3) k++; }); most = Math.max(most, k); if (k > 1) overlap += 0.0005; }
  // the grid each hit is measured against: from the beats the band scheduled, at the grid the dial chose
  const g = DASH.grids[Math.round(Math.min(1, Math.max(0, music.params.dashgrid)) * 2)], late = 0.5 + 0.24 * music.params.swing;
  const fr = g === 'swung eighths' ? [0, late] : g === 'triplet eighths' ? [0, 1 / 3, 2 / 3] : [0, 0.25, 0.5, 0.75];
  const points = B.flatMap((b) => fr.map((f) => b.at + f * b.dur));
  const offGrid = (x) => { let best = Infinity; for (const p of points) if (p <= x + 1e-9) best = Math.min(best, x - p); return best; };
  const hits = log.filter((r) => !r.merged).map((r) => ({ press: +(r.press - from).toFixed(3), at: +(r.at - from).toFixed(3), wait: r.wait, offGrid: +offGrid(r.at).toFixed(4) }));
  return { grid: g, bpm: B.length ? Math.round(60 / B[B.length - 1].dur) : null, presses: at.length, hits: hits.length, merged: log.filter((r) => r.merged).length, voices: voices.length, mostAtOnce: most, overlap: +overlap.toFixed(3),
    worstOff: Math.max(0, ...hits.map((h) => h.offGrid)), worstWait: Math.max(0, ...hits.map((h) => h.wait)), hitList: hits, DASH };
}
// the longest the sound can wait: one step of the grid less the slack, the longest step of each grid at a tempo
export function worstWait(DASH, bpm, swing = 0.6) {
  const beat = 60 / bpm, late = 0.5 + 0.24 * swing;
  const step = { 'swung eighths': late, 'triplet eighths': 1 / 3, sixteenths: 0.25 };
  return Object.fromEntries(Object.entries(step).map(([g, s]) => [g, Math.round((s * beat - DASH.slack) * 1000)]));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  // ten presses in two seconds, unevenly, as a hand taps
  const taps = [0, 0.17, 0.41, 0.6, 0.83, 1.02, 1.21, 1.47, 1.66, 1.9];
  const out = { taps };
  for (const [name, energy] of [['slow', 0], ['shipped', 0.5], ['fast', 1]]) out[name] = await measure({ at: taps, energy });
  out.before = await measure({ at: taps, dials: { dashchoke: 0, dashquant: 0 } });
  out.chokeOnly = await measure({ at: taps, dials: { dashquant: 0 } });
  for (const [k, v] of [['eighths', 0], ['sixteenths', 1]]) out[k] = await measure({ at: taps, dials: { dashgrid: v } });
  const { DASH } = await import(pathToFileURL(path.join(ROOT, 'game/music.js')).href);
  out.worst = { 108: worstWait(DASH, 108), 189: worstWait(DASH, 189) };
  // a thousand random presses, at the shipped tempo, each grid: the longest wait seen
  out.seen = {};
  for (const [k, v] of [['swung eighths', 0], ['triplet eighths', 0.5], ['sixteenths', 1]]) { const at = Array.from({ length: 200 }, (_, i) => i * 0.613 + Math.random() * 0.3); const r = await measure({ at, dials: { dashgrid: v }, energy: 0 }); out.seen[k] = { bpm: r.bpm, worstWait: Math.round(r.worstWait * 1000), worstOff: Math.round(r.worstOff * 1000) }; }
  if (process.argv.includes('--json')) console.log(JSON.stringify(out));
  else { for (const k of ['slow', 'shipped', 'fast', 'before', 'chokeOnly', 'eighths', 'sixteenths']) { const r = out[k]; console.log(k.padEnd(10), JSON.stringify({ grid: r.grid, bpm: r.bpm, presses: r.presses, hits: r.hits, merged: r.merged, mostAtOnce: r.mostAtOnce, overlap: r.overlap, worstOffMs: Math.round(r.worstOff * 1000), worstWaitMs: Math.round(r.worstWait * 1000) })); }
    console.log('worst wait (ms), worked out:', JSON.stringify(out.worst)); console.log('seen in 200 random presses at 108 bpm:', JSON.stringify(out.seen)); }
}
