// The five instruments for the creatures that had none in the band (brief /home/claude/brief/band-instruments.md; CAST, PLACE and the five
// voices in music.js; castNear and castPlaces in main.js): the Humboldt pack's muted trombones, the young cookiecutter's cup-muted cornet, the
// black swallower's bassoon, the octopus's marimba and the puffer's squeezebox. Nobody can hear them from here, so this measures what can be
// measured, in one browser run (under the lock, as every browser run):
//   A. offline, on a blank page (the music's own synthesis on an OfflineAudioContext, Math.random seeded alike): each voice exists and plays;
//      every note is on the band's grid (a tick of its swung triplets) and in the chord's scale; it is silent when its creature is not near and
//      stops when it goes; it is placed to the side it is on (left and right against ahead); it is quieter and sparser further off; how loud it
//      sits against the band's other creatures and the keepers' lines. WAVs in out/sound/ (instr-<id>.wav, its line alone, four bars at 120;
//      instr-<id>-band.wav, twelve seconds of the band with it sitting in), and the nearest existing instrument's line beside each.
//   B. in the game: the library entry of each says "In the band: <instrument>. Hear it" and the button plays that voice (photographed into
//      out/shots/instr-lib-<id>.png); in the dive castNear gives each creature its own instrument (and no longer the trumpet or the clarinet), with a
//      place to its side, it sits in, and it goes when the creature does (the pack gone, the octopus hiding, the fish swum away).
//   node tools/instruments_check.mjs            (CHROME=/usr/bin/google-chrome in this sandbox)
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const ROOT = path.resolve(import.meta.dirname, '..'), SOUND = path.join(ROOT, 'out/sound'), SHOTS = path.join(ROOT, 'out/shots');
fs.mkdirSync(SOUND, { recursive: true }); fs.mkdirSync(SHOTS, { recursive: true });
const MIME = { '.html': 'text/html', '.js': 'text/javascript' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  if (u === '/__blank') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end('<!doctype html><title>hear</title>'); }
  const CDN = '/npm/three@0.170.0/';
  const p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const url = `http://localhost:${server.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
let failures = 0;
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const NEW = { humboldt: 'trombone', youngbiter: 'cornet', swallower: 'bassoon', octopus: 'marimba', puffer: 'accordion' };
// the nearest existing instrument to each, for the ear and the contact sheet: [its creature, its voice]
const NEAR = { humboldt: ['keeper', 'tuba'], youngbiter: ['biter', 'trumpet'], swallower: ['leech', 'clarinet'], octopus: ['angler', 'vibes'], puffer: ['sum', 'organ'] };

// ---------------------------------------------------------------- A. offline
const blank = await browser.newPage();
blank.on('pageerror', (e) => console.log('[pageerror]', e.message));
await blank.goto(url + '__blank');
const A = await blank.evaluate(async ({ NEW, NEAR }) => {
  const seed = (k) => { let a = k >>> 0; Math.random = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
  const M = await import('/game/music.js'), SR = 22050;
  const pack = (buf) => { const out = []; for (let c = 0; c < 2; c++) { const d = buf.getChannelData(c), i16 = new Int16Array(d.length); for (let i = 0; i < d.length; i++) i16[i] = Math.max(-32768, Math.min(32767, Math.round(d[i] * 32767))); let s = ''; const u8 = new Uint8Array(i16.buffer); for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); out.push(btoa(s)); } return out; };
  const rms = (buf, c) => { const chans = c === undefined ? [0, 1] : [c]; let e = 0, n = 0; for (const ch of chans) { const d = buf.getChannelData(ch); for (const x of d) { e += x * x; n++; } } return Math.sqrt(e / n); };
  const db = (x) => +(20 * Math.log10(Math.max(x, 1e-9))).toFixed(1);
  // one line alone: `bars` bars at 120 beats a minute from bar 0, as near as p; `place` puts it to a side
  const line = async (id, { bars = 8, p = 1, place = null, k = 7 } = {}) => { seed(k); const secs = bars * 2 + 1.6, ctx = new OfflineAudioContext(2, Math.round(secs * SR), SR), m = M.createMusic({ context: ctx }); m.state.log = [];
    m.line(id, bars, { bpm: 120, at: 0.1, p, place }); const log = m.state.log.slice(), chords = Array.from({ length: bars + 1 }, (_, b) => m.chordOf(b)); const buf = await ctx.startRendering(); return { buf, log, chords, swing: m.params.swing }; };
  // the band, with `cast` handed to it for `secs` seconds (a function of t, so a creature can leave)
  const band = async (cast, secs = 12, k = 11, places = null) => { seed(k); const ctx = new OfflineAudioContext(2, Math.round(secs * SR), SR), m = M.createMusic({ context: ctx }); m.state.log = [];
    const buf = await m.render(secs - 0.8, (t) => ({ cast: cast(t), places, speed: 0.3, danger: 0.3 })); return { buf, log: m.state.log, m }; };
  const out = { names: Object.fromEntries(Object.entries(M.CAST).map(([k, v]) => [k, v.name])), each: {}, wav: {}, levels: {} };
  for (const [id, voice] of Object.entries(NEW)) {
    const o = out.each[id] = {};
    // exists, and plays; on the grid; in the key
    const L = await line(id), mine = L.log.filter((e) => e.voice === voice);
    o.notes = mine.length; o.others = L.log.filter((e) => e.voice !== voice).length; o.ticks = [...new Set(mine.map((e) => e.at[1]))].sort((a, b) => a - b);
    const late = 0.5 + (0.74 - 0.5) * L.swing, frac = [0, 1 / 3, late];
    o.offGrid = mine.filter((e) => { const [bar, tick] = e.at, at = 0.1 + bar * 2 + Math.floor(tick / 3) * 0.5 + frac[tick % 3] * 0.5; return Math.abs(e.t - at) > 0.03; }).length;
    o.outKey = mine.filter((e) => { const ch = L.chords[e.at[0]], pc = (((e.m - ch.root) % 12) + 12) % 12; return !ch.scale.includes(pc); }).length;
    o.range = [Math.min(...mine.map((e) => e.m)), Math.max(...mine.map((e) => e.m))];
    o.rms = db(rms(L.buf));
    // heard by side: to the right, to the left, straight ahead, and unplaced (the library's middle)
    const right = await line(id, { bars: 4, place: { d: 8, side: 8, ahead: 0 } }), left = await line(id, { bars: 4, place: { d: 8, side: -8, ahead: 0 } }), ahead = await line(id, { bars: 4, place: { d: 8, side: 0, ahead: 8 } }), mid = await line(id, { bars: 4 });
    const lr = (r) => db(rms(r.buf, 1)) - db(rms(r.buf, 0));
    o.side = { right: +lr(right).toFixed(1), left: +lr(left).toFixed(1), ahead: +lr(ahead).toFixed(1), aheadVsMiddle: +(db(rms(ahead.buf)) - db(rms(mid.buf))).toFixed(1), panRight: +M.panOf({ d: 8, side: 8, ahead: 0 }).toFixed(2), panFar: +M.panOf({ d: 20, side: 20, ahead: 0 }).toFixed(2) };
    // fades by distance: as near as castNear gives it at 2 m and at 16 m of its reach (1 - d / reach), the same dice
    const near = await line(id, { p: 0.9 }), far = await line(id, { p: 0.25 });
    o.fade = { nearDb: db(rms(near.buf)), farDb: db(rms(far.buf)), nearNotes: near.log.filter((e) => e.voice === voice).length, farNotes: far.log.filter((e) => e.voice === voice).length };
    // silent when absent; plays when near; stops once it has gone (the band's own smoothing: about four seconds to fall under 0.12)
    const none = await band(() => ({}), 10), zero = await band(() => ({ [id]: 0 }), 10), here = await band(() => ({ [id]: 0.9 }), 12), goes = await band((t) => (t < 5 ? { [id]: 0.9 } : {}), 16);
    o.absent = { none: none.log.filter((e) => e.voice === voice).length, zero: zero.log.filter((e) => e.voice === voice).length, here: here.log.filter((e) => e.voice === voice).length,
      sitting: here.m.state.sitting.includes(id), described: (here.m.describe()?.sitting || []).includes(M.CAST[id].name), afterGone: goes.log.filter((e) => e.voice === voice && e.t > 11).length, beforeGone: goes.log.filter((e) => e.voice === voice && e.t < 5).length };
    out.wav[`instr-${id}`] = pack((await line(id, { bars: 4 })).buf); out.wav[`instr-${id}-band`] = pack(here.buf);
    const [nid, nvoice] = NEAR[id]; if (!out.wav[`instr-${nid}`]) { const N = await line(nid, { bars: 4 }); out.wav[`instr-${nid}`] = pack(N.buf); out.levels[nid] = db(rms(N.buf)); }
    o.near = { id: nid, voice: nvoice };
  }
  // how loud the others sit, their line alone at p = 1, the same way: the mix
  for (const id of ['biter', 'angler', 'hook', 'drifter', 'leech', 'squid', 'moonjelly', 'nettle', 'boxjelly', 'keeper', 'mason', 'shearer', 'warden', 'sum']) if (!(id in out.levels)) out.levels[id] = db(rms((await line(id)).buf));
  return out;
}, { NEW, NEAR });
await blank.close();

const wav = ([l, r], file, SR = 22050) => {
  const L = Buffer.from(l, 'base64'), R = Buffer.from(r, 'base64'), n = L.length / 2, data = Buffer.alloc(n * 4);
  for (let i = 0; i < n; i++) { data.writeInt16LE(L.readInt16LE(i * 2), i * 4); data.writeInt16LE(R.readInt16LE(i * 2), i * 4 + 2); }
  const h = Buffer.alloc(44); h.write('RIFF', 0); h.writeUInt32LE(36 + data.length, 4); h.write('WAVE', 8); h.write('fmt ', 12); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22); h.writeUInt32LE(SR, 24); h.writeUInt32LE(SR * 4, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  fs.writeFileSync(file, Buffer.concat([h, data]));
};
for (const [name, pcm] of Object.entries(A.wav)) wav(pcm, path.join(SOUND, name + '.wav'));
const others = Object.entries(A.names).filter(([id]) => !(id in NEW)).map(([, n]) => n), creatures = ['biter', 'angler', 'hook', 'drifter', 'leech', 'squid', 'moonjelly', 'nettle', 'boxjelly'].map((id) => A.levels[id]), keepers = ['keeper', 'mason', 'shearer', 'warden'].map((id) => A.levels[id]);
check('the five have instruments of their own in the cast, none doubling one already in the band', Object.keys(NEW).every((id) => A.names[id] && !others.includes(A.names[id])) && new Set(Object.keys(NEW).map((id) => A.names[id])).size === 5, JSON.stringify(Object.fromEntries(Object.keys(NEW).map((id) => [id, A.names[id]]))));
for (const [id, o] of Object.entries(A.each)) {
  check(`${id} (${A.names[id]}): its voice plays its line, and nothing else does`, o.notes >= 6 && o.others === 0 && o.rms > -60, JSON.stringify({ notes: o.notes, ticks: o.ticks, range: o.range, rms: o.rms }));
  check(`${id}: every note on the band's grid (a tick of its swung triplets) and in the scale of the chord it falls in`, o.offGrid === 0 && o.outKey === 0, JSON.stringify({ offGrid: o.offGrid, outKey: o.outKey }));
  check(`${id}: placed to its side (8 m off at the side: louder in that ear by 5 dB or more, the other side the mirror; ahead, even, and as loud as heard in the middle)`, o.side.right > 5 && o.side.left < -5 && Math.abs(o.side.right + o.side.left) < 1.5 && Math.abs(o.side.ahead) < 0.5 && Math.abs(o.side.aheadVsMiddle) < 1, JSON.stringify(o.side));
  check(`${id}: quieter and sparser further off (as near as at 2 m and at 16 m of its reach)`, o.fade.farDb < o.fade.nearDb - 2 && o.fade.farNotes < o.fade.nearNotes, JSON.stringify(o.fade));
  check(`${id}: silent with its creature not near (none handed, or at nought), sits in when it is, and stops once it has gone`, o.absent.none === 0 && o.absent.zero === 0 && o.absent.here > 4 && o.absent.sitting && o.absent.described && o.absent.beforeGone > 0 && o.absent.afterGone === 0, JSON.stringify(o.absent));
}
const lo = Math.min(...creatures), hi = Math.max(...creatures);
// the keepers of the bands each lives in (bands from 0: the Mason 0, the Shearer 1, the Keeper 2, the Warden 3, the Sum 4): the young cookiecutter and the puffer the first band; the pack and the swallower the 4th and 5th; the octopus every band
const KEEPS = { youngbiter: ['mason'], puffer: ['mason'], humboldt: ['warden', 'sum'], swallower: ['warden', 'sum'], octopus: ['mason', 'shearer', 'keeper', 'warden', 'sum'] };
check('each sits in the mix as the other creatures do: its line alone no quieter than the quietest creature\'s by more than 4 dB, no louder than the loudest\'s, and under the line of every keeper of the bands it lives in',
  Object.entries(A.each).every(([id, o]) => o.rms >= lo - 4 && o.rms <= hi + 0.5 && KEEPS[id].every((k) => o.rms < A.levels[k])), JSON.stringify({ new: Object.fromEntries(Object.entries(A.each).map(([id, o]) => [id, o.rms])), creatures: [lo, hi], keepers: Object.fromEntries(['keeper', 'mason', 'shearer', 'warden', 'sum'].map((id) => [id, A.levels[id]])) }));

// ---------------------------------------------------------------- B. in the game
const ctx = await browser.newContext({ viewport: { width: 1440, height: 820 } });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { errors.push(m.text().slice(0, 300)); console.log('[error]', m.text().slice(0, 300)); } });
await page.addInitScript(() => { window.__noNursery = true; });
await page.addInitScript(() => { try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); } catch {} });
await page.goto(url, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
const ev = (fn, arg) => page.evaluate(fn, arg);
await ev(() => { window.__hold = true; const g = window.__game; g.music.unlock();
  const none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
  window.T = { none, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); }, idle(s) { g.sim(s, none()); } }; });

// the library: the line, and Hear it plays the voice
for (const [id, voice] of Object.entries(NEW)) {
  const s = await ev(({ id, voice }) => { const g = window.__game; g.setPaused(true); g.openLibrary(id); g.lib.pick(id); g.lib.frame?.(0.3);
    const b = document.getElementById('lib-hear'), text = b.textContent, shown = !b.hidden; g.music.state.log = []; b.click(); const log = g.music.state.log; g.music.state.log = null;
    return { text, shown, played: log.filter((e) => e.voice === voice).length, others: log.filter((e) => e.voice !== voice && !e.voice.startsWith('drum:')).length, name: document.getElementById('lib-name')?.textContent || '' }; }, { id, voice });
  await page.waitForTimeout(300);
  await page.locator('#library').screenshot({ path: path.join(SHOTS, `instr-lib-${id}.png`) }).catch((e) => console.log('shot', e.message));
  await page.locator('#lib-hear').screenshot({ path: path.join(SHOTS, `instr-hear-${id}.png`) }).catch((e) => console.log('shot', e.message)); // its line, close
  await ev(() => { const g = window.__game; g.lib.close(); g.setPaused(false); });
  check(`the library's ${id}: "In the band: ${A.names[id]}. Hear it", and the button plays its ${voice}`, s.shown && s.text === `In the band: ${A.names[id]}. Hear it` && s.played >= 2 && s.others === 0, JSON.stringify(s));
}

// in the dive: each creature by its own instrument, placed to its side, sitting in, gone when it goes
const near = await ev(() => { const g = window.__game, T = window.T, out = {}, place = (p, dx, dz) => { T.put(p.x + dx, g.world.height(p.x + dx, p.z + dz) + 2, p.z + dz, 0); T.idle(0.1); };
  const read = (id) => { const c = g.castNear(), P = g.castPlaces(); return { v: +(c[id] || 0).toFixed(2), side: P[id] ? +P[id].side.toFixed(1) : null, d: P[id] ? +P[id].d.toFixed(1) : null, pan: P[id] ? +g.music.placing(P[id]).toFixed(2) : null, biter: c.biter || 0, leech: c.leech || 0 }; };
  const sits = (id, secs = 3) => { T.idle(secs); return g.music.state.sitting.includes(id); };
  // the first band: a young cookiecutter (no kitefin here), the octopus in his garden, the puffer at his circle
  g.startRun(4242); g.run.safe = 1e9; T.idle(0.3);
  const yb = g.foes.biters.find((b) => b.grade.look === 'youngbiter'); yb.wake = 1e9; yb.state = 'roam'; place(yb.pos, -6, 0); yb.pos.y = g.rig.pos.y; out.young = read('youngbiter'); out.young.sits = sits('youngbiter', 2);
  for (const b of g.foes.biters) b.alive = false; out.young.gone = read('youngbiter').v;
  g.enterFloor(0, false); g.run.safe = 1e9; T.idle(0.3); for (const b of g.foes.biters) b.alive = false;
  const G = window.__garden, o = G.debug.off, O = G.debug.octo; place({ x: O.x + o.x, z: O.z + o.z }, 0, 8); out.octo = read('octopus'); out.octo.sits = sits('octopus', 2);
  G.debug.frighten(8); T.idle(0.6); out.octo.hiding = G.state.hide.on; out.octo.hid = read('octopus').v; T.idle(2); out.octo.sittingHid = g.music.state.sitting.includes('octopus');
  const S = window.__sand; T.idle(0.2); const F = S.debug.circle.object.position, so = S.debug.off; place({ x: F.x + so.x, z: F.z + so.z }, 0, 6); out.puffer = read('puffer'); out.puffer.sits = sits('puffer', 3);
  place({ x: F.x + so.x, z: F.z + so.z }, 0, 40); out.puffer.away = read('puffer').v;
  // the 4th band: a Humboldt pack brought by the Workbench, beside the band's kitefin
  g.enterFloor(3, false); g.run.safe = 1e9; T.idle(0.2); for (const b of g.foes.biters) b.alive = false; window.__leaf?.show?.('work'); document.getElementById('dev-humboldt').click(); g.sim(0.1, T.none());
  const pk = g.foes.packs[g.foes.packs.length - 1]; out.pack = read('humboldt'); out.pack.sits = sits('humboldt', 2); for (const b of pk.members) b.alive = false; out.pack.gone = read('humboldt').v;
  // the 5th band: a black swallower put on the tail (the band's own taken out of the way)
  g.enterFloor(4, false); g.run.safe = 1e9; T.idle(0.2); for (const l of g.foes.leeches) l.alive = false; document.getElementById('dev-swallower-tail').click(); g.sim(0.05, T.none());
  out.sw = read('swallower'); out.sw.sits = sits('swallower', 2); for (const l of g.foes.leeches) l.alive = false; out.sw.gone = read('swallower').v;
  g.setPaused(false); return out; });
check('in the dive the young cookiecutter plays its cornet (not the trumpet), placed to its side (6 m off), sits in, and goes when it does', near.young.v > 0.3 && near.young.biter === 0 && near.young.side !== null && Math.abs(near.young.pan) > 0.2 && near.young.sits && near.young.gone === 0, JSON.stringify(near.young));
check('the octopus plays his marimba near his garden, placed, sits in, and is silent while he hides', near.octo.v > 0 && near.octo.d !== null && near.octo.sits && near.octo.hiding && near.octo.hid === 0, JSON.stringify(near.octo));
check('the puffer plays its squeezebox at its circle, placed, sits in, and not from 40 m off', near.puffer.v > 0 && near.puffer.d !== null && near.puffer.sits && near.puffer.away === 0, JSON.stringify(near.puffer));
check('a Humboldt pack plays its trombones (not the trumpet), placed, sits in, and goes when the pack does', near.pack.v > 0.2 && near.pack.biter === 0 && near.pack.d !== null && near.pack.sits && near.pack.gone === 0, JSON.stringify(near.pack));
check('a black swallower plays its bassoon (not the clarinet), placed, sits in, and goes when it does', near.sw.v > 0.3 && near.sw.leech === 0 && near.sw.d !== null && near.sw.sits && near.sw.gone === 0, JSON.stringify(near.sw));
// the panner follows: a creature on the right is heard to the right, by the band's own clock (the music runs in real time here)
const pan = await ev(async () => { const g = window.__game; g.startRun(4242); g.run.safe = 1e9; g.sim(0.3, window.T.none()); const yb = g.foes.biters.find((b) => b.grade.look === 'youngbiter'); yb.wake = 1e9;
  const P = g.rig.pos, fx = Math.sin(g.rig.yaw), fz = Math.cos(g.rig.yaw); const out = {};
  for (const [name, k] of [['right', 1], ['left', -1]]) { // the camera's right, from earOf's own frame: side = -dx * fz + dz * fx
    let best = null; for (const a of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) { const dx = Math.cos(a) * 6, dz = Math.sin(a) * 6; yb.pos.set(P.x + dx, P.y, P.z + dz); g.castNear(); const q = g.castPlaces().youngbiter; if (q && (!best || k * q.side > k * best.q.side)) best = { a, q }; }
    yb.pos.set(P.x + Math.cos(best.a) * 6, P.y, P.z + Math.sin(best.a) * 6); for (let i = 0; i < 20; i++) g.sim(0.1, window.T.none());
    await new Promise((r) => setTimeout(r, 2500)); out[name] = { side: +best.q.side.toFixed(1), pan: g.music.placedNow('youngbiter') }; }
  return out; });
check('in the dive the panner follows: a young cookiecutter on the camera\'s right is heard on the right, on the left on the left', pan.right.pan > 0.2 && pan.left.pan < -0.2, JSON.stringify(pan));
check('no page error in the game', errors.length === 0, errors.slice(0, 3).join(' | '));
fs.writeFileSync(path.join(SOUND, 'instruments.json'), JSON.stringify({ A: { names: A.names, each: A.each, levels: A.levels }, near, pan }, null, 1));
await browser.close(); server.close();
console.log(failures ? `${failures} FAILED` : 'all passed');
process.exit(failures ? 1 : 0);
