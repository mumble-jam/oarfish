// The whole descent walked on the frozen world (world/frozen.js, world 130), band by band (the job bed24, 5 Dec): is the world playable everywhere?
//   flock -w 7200 /tmp/oarfish-heavy.lock node tools/descent_walk.mjs [--bands 1,2,3,4,5] [--json out/descent/walk.json]   (CHROME=/usr/bin/google-chrome here)
// For each band, in the page as the game lays it (hunters put out of the way, the fish kept from harm, so that only the world is judged):
//  - what a player needs is found where the game laid it: the start (and on the 1st band the nursery's way, hoops and jar), the rift (the 5th band's
//    palace gate), the band's keeper on his ground (the Mason and his stone on the 1st: nothing solid within 3 m of where he sits; the Shearer on the
//    2nd; the Keeper in his basin on the 3rd; the Warden on the 4th; the Sum in his hall on the 5th), the octopus's garden, the crabs' stall (the 1st
//    band's sand flat), the cleaning stations, the landmark (the temple, the colossus and the shell on his head, the colonnade), the shells, the nest;
//  - nothing of it inside anything solid or over the fish's ceiling;
//  - reachable: a way over a 1 m grid of the band from the start to within 2.5 m of each, through water a 10-segment fish (0.5 m of room each side)
//    and a 26-segment one (0.9 m) can pass (a cell is open where, between the bed and the ceiling, 1.2 m of water stands clear of every solid);
//  - swum: a fish of 10 and one of 26 segments swim that way from the start to the rift, by waypoints, and get there;
//  - engaged: a fish swum at the keeper from 15 m off is taken up with (the Sum: woken by a fish swum in through the gate).
// Prints a table per band (thing, found, reachable, fault) and the count of faults; --json writes every band's grid, ways and things for the plans
// (tools/descent_sheet.py).
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path';
import { chromium } from 'playwright';
const argv = process.argv.slice(2), opt = (k, d) => { const i = argv.indexOf(k); return i < 0 ? d : argv[i + 1]; };
const BANDS = opt('--bands', '1,2,3,4,5').split(',').map((b) => +b - 1), JSON_OUT = opt('--json', null);
const ROOT = path.resolve(import.meta.dirname, '..'), NM = path.join(ROOT, 'node_modules');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.json': 'application/json' };
const server = http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(NM, 'three', u.slice(CDN.length)) : path.join(ROOT, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res);
});
await new Promise((r) => server.listen(0, r));
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const FROZEN = (await import(`file://${path.join(ROOT, 'world/frozen.js')}`)).default;
let failures = 0; const errors = [];
const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const page = await (await browser.newContext({ viewport: { width: 640, height: 400 } })).newPage();
page.on('pageerror', (e) => { errors.push(e.message); console.log('[pageerror]', e.message); });
await page.addInitScript(() => { window.__world = 'frozen'; try { localStorage.setItem('oarfish.feel', JSON.stringify({ mode: 'point' })); } catch {} });
await page.goto(`http://localhost:${server.address().port}/`, { waitUntil: 'domcontentloaded' });
await page.waitForFunction('window.__ready === true', null, { timeout: 240000 });
await page.evaluate(() => { window.__hold = true; });
const out = [];

for (const b of BANDS) {
  const mods = FROZEN.bands[b].modules;
  const r = await page.evaluate(({ b, mods }) => {
    const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    const calm = () => { for (const list of [g.foes.biters, g.foes.anglers || [], g.foes.leeches || [], g.foes.mines || []]) for (const x of list) { x.alive = false; const o = x.mesh || x.group || x.actor?.object; if (o) o.visible = false; } for (const h of g.foes.hooks || []) h.y0 += 500; if (g.barra) for (const f of g.barra.fish) { f.state = 'cool'; f.cool = 1e9; } };
    const fresh = (segs, nursery) => { window.__noNursery = !nursery; if (nursery) g.setTeach(true, true); g.startRun(4242); g.run.hush = 0; if (b) g.enterFloor(b, false); calm(); g.run.segs = segs; g.run.debt.whole = segs; g.run.longest = segs; g.buildFish(segs); g.run.safe = 1e9; g.sim(0.3, none()); };
    fresh(10, b === 0);
    const w = g.world, T = w.size, wr = w.wrap, sol = w.solids.filter((c) => !c.off), S0 = { x: g.rig.pos.x, z: g.rig.pos.z };
    // ---- the grid: per 1 m cell, the clear water between the bed and the ceiling, given `room` each side of the fish
    const N = Math.round(T), H = (x, z) => w.height(x, z), C = (x, z) => (w.ceilingAt ? w.ceilingAt(x, z) : w.ceiling);
    const cells = Array.from({ length: N * N }, () => null), at = (i, j) => (((j % N) + N) % N) * N + (((i % N) + N) % N);
    for (const c of sol) { const lo = c.top !== undefined ? -1e9 : c.y - c.r, hi = c.top !== undefined ? c.top : c.y + c.r, R = c.r + 1;
      for (let j = Math.floor(c.z - R); j <= Math.ceil(c.z + R); j++) for (let i = Math.floor(c.x - R); i <= Math.ceil(c.x + R); i++) { const d = Math.hypot(wr(i + 0.5 - c.x), wr(j + 0.5 - c.z)) - c.r; if (d > 1) continue; const k = at(i, j); (cells[k] ||= []).push([lo, hi, d]); } }
    const open = (room) => { const A = new Uint8Array(N * N); for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i + 0.5, z = j + 0.5, bed = H(x, z) + 0.7, top = C(x, z) - 0.5;
        if (w.rift && w.rift.in(x, z) > -1) continue; // (the rift itself is the way down, and sealed: the way is to its edge)
        const iv = (cells[j * N + i] || []).filter((q) => q[2] < room).map((q) => [q[0] - room * 0.5, q[1] + room * 0.5]).sort((p, q) => p[0] - q[0]); let y = bed, ok = false;
        for (const [lo, hi] of iv) { if (lo - y >= 1.2) { ok = true; break; } y = Math.max(y, hi); } if (!ok && top - y >= 1.2) ok = true; A[j * N + i] = ok ? 1 : 0; } return A; };
    const grids = { small: open(0.5), big: open(0.9) };
    const bfs = (A, sx, sz) => { const D = new Int32Array(N * N).fill(-1), P = new Int32Array(N * N).fill(-1), q = [], s = at(Math.floor(sx), Math.floor(sz)); D[s] = 0; q.push(s); // (8 ways; the start itself always open)
      for (let h = 0; h < q.length; h++) { const k = q[h], i = k % N, j = (k / N) | 0; for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = at(i + di, j + dj); if (D[n] >= 0 || !A[n]) continue; if (di && dj && (!A[at(i + di, j)] || !A[at(i, j + dj)])) continue; D[n] = D[k] + 1; P[n] = k; q.push(n); } } return { D, P }; };
    const ways = { small: bfs(grids.small, S0.x, S0.z), big: bfs(grids.big, S0.x, S0.z) };
    const reach = (W, x, z, r = 2.5) => { let best = -1, bk = -1; for (let j = Math.floor(z - r); j <= Math.ceil(z + r); j++) for (let i = Math.floor(x - r); i <= Math.ceil(x + r); i++) { if (Math.hypot(i + 0.5 - x, j + 0.5 - z) > r) continue; const k = at(i, j); if (W.D[k] >= 0 && (best < 0 || W.D[k] < best)) { best = W.D[k]; bk = k; } } return { d: best, k: bk }; };
    const pathTo = (W, k) => { const pts = []; for (let n = k; n >= 0; n = W.P[n]) pts.push([(n % N) + 0.5, ((n / N) | 0) + 0.5]); return pts.reverse(); };
    // ---- the things
    const things = [], add = (name, x, z, o = {}) => things.push({ name, x: ((x % T) + T) % T, z: ((z % T) + T) % T, ...o });
    add('start', S0.x, S0.z);
    if (w.rift) { // the near edge of the rift: the point of its edge nearest the start, 3 m out
      let best = null; for (let u = -w.rift.half; u <= w.rift.half; u += 1) for (const sd of [-1, 1]) { const a = sd * (w.rift.w(u) + 3) + w.rift.mid(u), x = w.rift.x + w.rift.tx * u + w.rift.nx * a, z = w.rift.z + w.rift.tz * u + w.rift.nz * a; const d = Math.hypot(wr(x - S0.x), wr(z - S0.z)); if (!best || d < best.d) best = { x, z, d }; }
      add('the rift (its near edge)', best.x, best.z, { goal: true }); }
    else add('the palace gate', w.goal.x, w.goal.z, { goal: true });
    const G = g.guard; if (G && b < 4) { const kp = G.kind === 'mason' ? (G.plan || G.worldPos) : G.pos; add(`the keeper (${G.kind})`, kp.x, kp.z, { keeper: G.kind }); }
    if (b === 4 && w.hall) add('the Sum (his hall)', w.hall.x, w.hall.z, { keeper: 'sum' });
    if (mods.stone) add('the Mason\'s stone', mods.stone.x, mods.stone.z);
    if (w.keeperGround?.basin) add('the Keeper\'s basin', w.keeperGround.x, w.keeperGround.z);
    if (mods.garden) add('the octopus\'s garden', mods.garden.x, mods.garden.z);
    const sf = w.quiet?.sandflat; if (sf) { const t = sf.tables[1] || sf.tables[0]; add('the crabs\' stall', t.x, t.z); add('the sand flat', sf.gate.x, sf.gate.z); }
    if (w.quiet?.reef) add('the reef\'s cleaning station', w.quiet.reef.station.x, w.quiet.reef.station.z);
    if (w.quiet?.kelpwood) add('the kelp forest\'s clearing', w.quiet.kelpwood.clearing.x, w.quiet.kelpwood.clearing.z);
    (w.react?.stations || []).forEach((s, i) => add(`cleaning station ${i + 1}`, s.x, s.z));
    if (w.landmark) { const L = w.landmark, nm = { temple: 'the domed temple', ancestor: 'the coiled colossus', colonnade: 'the colonnade' }[L.kind] || L.kind; add(nm, L.x, L.z, { landmark: true }); if (L.top) add('the shell on the colossus\'s head', L.top.x, L.top.z, { y: L.top.y, up: true }); }
    (g.field?.items || []).filter((it) => !it.taken).forEach((it, i) => add(`shell ${i + 1} (${it.type})${it.spot ? ' ' + it.spot : ''}`, it.x, it.z, { y: it.y, shell: true }));
    if (w.react?.nest) add('the nest', w.react.nest.x, w.react.nest.z);
    if (w.nursery) { w.nursery.hoops.forEach((h, i) => add(`nursery hoop ${i + 1}`, h.x, h.z, { y: h.y })); add('the nursery\'s jar', w.nursery.jar.x, w.nursery.jar.z); }
    if (g.barra) { g.barra.fish.forEach((f, i) => add(`barracuda seat ${i + 1}`, f.home.x, f.home.z, { y: f.home.y })); if (g.barra.slab) add('the dazzle slab', g.barra.slab.plan.x, g.barra.slab.plan.z); }
    // inside a solid, or over the ceiling (a thing's own solid, which it is, is not counted: the measure is for what stands at its height)
    const inSolid = (x, y, z) => sol.find((c) => { const d = Math.hypot(wr(c.x - x), wr(c.z - z)); return c.top !== undefined ? d < c.r - 0.05 && y < c.top - 0.05 : Math.hypot(d, c.y - y) < c.r - 0.05; });
    for (const t of things) { const y = t.y ?? H(t.x, t.z) + 1.2; t.inside = t.y !== undefined && inSolid(t.x, y, t.z) ? 'in a solid' : null; t.over = y > C(t.x, t.z) + 0.01 ? `over the ceiling (${y.toFixed(1)} > ${C(t.x, t.z).toFixed(1)})` : null;
      const q = w.rift ? w.rift.in(t.x, t.z) : -9, rr = q > -1 ? q + 4 : 2.5; if (q > -1) t.overRift = true; // (a keeper over the rift's middle, the Shearer and the Warden: met from its edge)
      const s = reach(ways.small, t.x, t.z, rr), L = reach(ways.big, t.x, t.z, rr); t.r10 = s.d >= 0 ? s.d : null; t.r26 = L.d >= 0 ? L.d : null; t.k = s.k; t.k26 = L.k; }
    // ---- the Mason's seat: nothing solid within 3 m (his own den's drums aside)
    let mason = null; if (G?.kind === 'mason') { const p = G.plan || G.worldPos; const near = sol.map((c) => ({ d: Math.hypot(wr(c.x - p.x), wr(c.z - p.z)) - c.r, c })).filter((q) => q.d < 3.5).sort((a, c) => a.d - c.d);
      mason = near.map((q) => ({ d: +q.d.toFixed(2), what: q.c.thing || q.c.kind || 'unnamed', top: q.c.top !== undefined ? +(q.c.top - H(q.c.x, q.c.z)).toFixed(2) : null })); }
    const goal = things.find((t) => t.goal), way = { small: goal.k >= 0 ? pathTo(ways.small, goal.k) : [], big: goal.k26 >= 0 ? pathTo(ways.big, goal.k26) : [] };
    // ---- swum: 10 and 26 segments, start to the rift by the way (waypoints every 5 m), up to 3 minutes of swimming
    const swim = (segs, pts) => { fresh(segs, false); calm(); g.run.safe = 1e9; g.rig.reset(new g.THREE.Vector3(S0.x, H(S0.x, S0.z) + 3, S0.z), 0); const wp = pts.filter((_, i) => i % 5 === 4 || i === pts.length - 1); let i = 0, t = 0, stuck = 0, last = null, most = 0;
      for (; t < 180 && i < wp.length; t += 0.1) { const [x, z] = wp[i], dx = wr(x - g.rig.pos.x), dz = wr(z - g.rig.pos.z), d = Math.hypot(dx, dz); if (d < 2) { i++; continue; }
        const want = H(g.rig.pos.x, g.rig.pos.z) + 2.6; g.run.safe = 1e9; g.sim(0.1, { ...none(), dir: { x: dx / d, y: 0, z: dz / d }, vertical: Math.max(-1, Math.min(1, (want - g.rig.pos.y) * 0.6)) });
        if (last && Math.hypot(g.rig.pos.x - last.x, g.rig.pos.z - last.z) < 0.03) stuck++; last = { x: g.rig.pos.x, z: g.rig.pos.z }; most = Math.max(most, i); }
      const f = wp[wp.length - 1] || [S0.x, S0.z]; return { reached: i >= wp.length, of: wp.length, at: i, t: +t.toFixed(1), left: +Math.hypot(wr(f[0] - g.rig.pos.x), wr(f[1] - g.rig.pos.z)).toFixed(1), stuck }; };
    const swum = { s10: way.small.length ? swim(10, way.small) : null, s26: way.big.length ? swim(26, way.big) : null };
    // ---- engaged: from 15 m off, toward the keeper, 8 s
    let engaged = null; fresh(14, false); calm(); g.run.safe = 1e9;
    if (b === 4 && w.hall) { const gate = w.goal, h = w.hall, yaw = Math.atan2(h.x - gate.x, h.z - gate.z); g.rig.reset(new g.THREE.Vector3(gate.x - Math.sin(yaw) * 4, h.y + 2.2, gate.z - Math.cos(yaw) * 4), yaw);
      let t = 0; for (; t < 10 && !g.sum.state.awake; t += 0.1) g.sim(0.1, { ...none(), dir: { x: Math.sin(yaw), y: 0, z: Math.cos(yaw) } }); engaged = { awake: g.sum.state.awake, t: +t.toFixed(1) }; }
    else if (g.guard) { const K = g.guard, kp = K.kind === 'mason' ? K.worldPos : K.pos, s0 = JSON.stringify({ st: K.state.state, met: K.state.met, near: K.state.near }); let ax = S0.x - kp.x, az = S0.z - kp.z; const al = Math.hypot(ax, az) || 1; ax /= al; az /= al;
      g.rig.reset(new g.THREE.Vector3(kp.x + ax * 15, H(kp.x + ax * 15, kp.z + az * 15) + 2.5, kp.z + az * 15), Math.atan2(-ax, -az)); const seen = new Set();
      for (let t = 0; t < 8; t += 0.1) { g.run.safe = 1e9; g.sim(0.1, { ...none(), dir: { x: -ax, y: 0, z: -az } }); seen.add(K.state.state); if (K.state.met || K.state.near) seen.add(K.state.met ? 'met' : 'near'); }
      engaged = { kind: K.kind, from: s0, states: [...seen].join('>'), ok: seen.has('met') || seen.has('near') || [...seen].some((s) => !['idle', 'rest', 'sit', 'home', 'asleep'].includes(s)) }; }
    const small = [], big = []; for (let k = 0; k < N * N; k++) { small.push(grids.small[k]); big.push(grids.big[k]); }
    return { band: b + 1, name: w.floor.name, size: T, things: things.map(({ k, k26, ...t }) => t), mason, swum, engaged, way: way.small.filter((_, i) => i % 2 === 0), way26: way.big.filter((_, i) => i % 2 === 0), open: btoa(String.fromCharCode(...small)), open26: btoa(String.fromCharCode(...big)),
      solids: sol.map((c) => [+c.x.toFixed(1), +c.z.toFixed(1), +c.r.toFixed(2)]), rift: w.rift ? (() => { const e = []; for (let u = -w.rift.half; u <= w.rift.half; u += 2) e.push([w.rift.x + w.rift.tx * u + w.rift.nx * (w.rift.mid(u) - w.rift.w(u)), w.rift.z + w.rift.tz * u + w.rift.nz * (w.rift.mid(u) - w.rift.w(u))]); for (let u = w.rift.half; u >= -w.rift.half; u -= 2) e.push([w.rift.x + w.rift.tx * u + w.rift.nx * (w.rift.mid(u) + w.rift.w(u)), w.rift.z + w.rift.tz * u + w.rift.nz * (w.rift.mid(u) + w.rift.w(u))]); return e; })() : null, hall: w.hall ? [w.hall.x, w.hall.z, w.hall.R] : null };
  }, { b, mods });
  out.push(r);
  // ---- the table
  console.log(`\nband ${r.band} (${r.name}), ${r.size} m`);
  console.log(`  ${'thing'.padEnd(44)} found  reachable 10 / 26 seg   fault`);
  let bad = 0;
  for (const t of r.things) { const fault = [t.inside, t.over, t.r10 === null ? 'no way for a 10-segment fish' : null, t.r26 === null && !t.shell && !/hoop|seat|slab/.test(t.name) ? 'no way for a 26-segment fish' : null].filter(Boolean).join('; ');
    t.fault = fault || null; if (fault) bad++;
    console.log(`  ${t.name.padEnd(44)} yes    ${t.r10 === null ? '  no' : String(t.r10).padStart(4)} / ${t.r26 === null ? 'no' : t.r26} m${' '.repeat(Math.max(1, 12 - String(t.r26 ?? 'no').length))}${fault || '-'}`); }
  if (r.mason) console.log(`  the Mason's seat: solid within 3.5 m: ${r.mason.length ? r.mason.map((m) => `${m.what} ${m.d} m (${m.top === null ? 'a ball' : `${m.top} m tall`})`).join('; ') : 'none'}`);
  console.log(`  swum start to ${r.band === 5 ? 'the gate' : 'the rift'}: 10 segments ${JSON.stringify(r.swum.s10)}, 26 segments ${JSON.stringify(r.swum.s26)}; the keeper engaged: ${JSON.stringify(r.engaged)}`);
  const masonClear = !r.mason || r.mason.every((m) => m.d >= 3 || (m.top !== null && m.top < 0.5) || /mason|den/i.test(m.what));
  check(`band ${r.band}: everything a player needs found, outside every solid and under the ceiling, and reachable (${r.things.length} things)`, bad === 0, bad ? r.things.filter((t) => t.fault).map((t) => `${t.name}: ${t.fault}`).join(' | ') : '');
  check(`band ${r.band}: a 10- and a 26-segment fish swim from the start to ${r.band === 5 ? 'the palace gate' : 'the rift'}`, r.swum.s10?.reached && r.swum.s26?.reached, JSON.stringify(r.swum));
  check(`band ${r.band}: its keeper is where his ground is and is engaged by a fish that comes to him`, !!r.engaged && (r.engaged.ok || r.engaged.awake), JSON.stringify(r.engaged));
  if (r.mason) check('band 1: nothing standing within 3 m of where the Mason sits (low stone under 0.5 m, a pen\'s kerb, aside)', masonClear, JSON.stringify(r.mason));
}
if (JSON_OUT) { fs.mkdirSync(path.dirname(JSON_OUT), { recursive: true }); fs.writeFileSync(JSON_OUT, JSON.stringify(out)); console.log(`\nwrote ${JSON_OUT}`); }
check('no page error', !errors.length, errors.slice(0, 3).join(' | '));
await browser.close(); server.close();
console.log(failures ? `\n${failures} check(s) failed` : '\nthe whole descent walked: no fault');
process.exit(failures ? 1 : 0);
