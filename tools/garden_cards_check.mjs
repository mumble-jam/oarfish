// Every shell's label at once at the octopus's garden (game/gardencards.js; branch cards3d, 4 Dec): its measurements, its checks and its pictures.
//   node tools/garden_cards_check.mjs [measure] [checks] [shots] [perf]   (all four with none named; under the lock, as every browser run)
// measure: at 1440x900 (mouse), 844x390 (a phone on its side) and 390x844 (upright), from the plate camera and the adventure camera, with 3, 5 and 8
//   shells in his dishes and the head over the middle shell's dish: what shows (cards or the panel, and why), the cards' body text in px (its font size
//   as drawn), overlaps (card with card, card with the head), how much of the screen the cards cover, whether every card is inside the picture.
// checks: every shell in a dish has its words on screen at once in every size and camera (by cards or the panel, by the rule), within the bounds;
//   the nearest dish highlighted; nothing outside the garden; the pick flow with a scripted fish; the switch live and saved, and one at a time is the
//   single label; book and glass, marked words quiet / full / off; the pick-up card, the stall's label, Shells worn and the library as at 857c9bb.
// shots: out/shots/gc-*.png for the sheet (python3 tools/garden_cards_sheet.py). perf: the cost of a prompt() at the garden, all at once against one at a time.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import { execSync } from 'node:child_process';
import { chromium } from 'playwright';
import { batch2Helpers } from './batch2_checks.mjs';
const ROOT = path.resolve(import.meta.dirname, '..'), MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2', '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.ttf': 'font/ttf' };
const serve = (root) => http.createServer((req, res) => {
  let u = decodeURIComponent(req.url.split('?')[0]); if (u === '/') u = '/index.html';
  const CDN = '/npm/three@0.170.0/', p = u.startsWith(CDN) ? path.resolve(ROOT, 'node_modules/three', u.slice(CDN.length)) : path.join(root, u);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { res.writeHead(404); return res.end(); }
  if (u === '/index.html') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(fs.readFileSync(p, 'utf8').replaceAll('https://cdn.jsdelivr.net', '')); }
  res.writeHead(200, { 'content-type': MIME[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(res); });
const args = process.argv.slice(2), want = (k) => !args.some((a) => ['measure', 'checks', 'shots', 'perf'].includes(a)) || args.includes(k);
const server = serve(ROOT); await new Promise((r) => server.listen(0, r)); const url = `http://localhost:${server.address().port}/`;
// the commit before this job, served beside it, for "no shell text anywhere else changed"
const BASE = '857c9bb', baseDir = '/tmp/cards3d-base';
if (want('checks') && !fs.existsSync(path.join(baseDir, 'index.html'))) { fs.mkdirSync(baseDir, { recursive: true }); execSync(`git -C ${ROOT} archive ${BASE} | tar -x -C ${baseDir}`); }
const baseServer = serve(baseDir); await new Promise((r) => baseServer.listen(0, r)); const baseUrl = `http://localhost:${baseServer.address().port}/`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--no-sandbox', '--autoplay-policy=no-user-gesture-required'] });
const OUT = path.resolve(ROOT, 'out/shots'); fs.mkdirSync(OUT, { recursive: true });
let failures = 0; const check = (name, ok, detail = '') => { if (!ok) failures++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  ' + detail : ''}`); };
const t0 = Date.now();
const SIZES = { desk: { w: 1440, h: 900, touch: false }, side: { w: 844, h: 390, touch: true, insets: { top: 0, bottom: 21, left: 47, right: 47 } }, up: { w: 390, h: 844, touch: true, insets: { top: 47, bottom: 34, left: 0, right: 0 } } };
const KINDS = ['spire', 'fan', 'coil', 'ring', 'horn', 'cap', 'lamp', 'tusk'];
const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1';

async function open(size, { root = url, labels = null } = {}) {
  const S = SIZES[size], ctx = await browser.newContext({ viewport: { width: S.w, height: S.h }, hasTouch: S.touch, isMobile: S.touch, userAgent: S.touch ? UA : undefined }), page = await ctx.newPage();
  page.on('pageerror', (e) => { failures++; console.log('[pageerror]', e.message); });
  page.on('console', (m) => { if (m.type() === 'error' && !/toNonIndexed|fonts\.g|ERR_|Failed to load resource|GPU stall|GL Driver|AudioContext/.test(m.text())) { failures++; console.log('[error]', m.text().slice(0, 300)); } });
  await page.addInitScript((l) => { window.__noNursery = true; try { const f = JSON.parse(localStorage.getItem('oarfish.feel') || '{}'); if (!f.mode) localStorage.setItem('oarfish.feel', JSON.stringify({ ...f, mode: 'point' })); if (l) localStorage.setItem('oarfish.gardenlabels', JSON.stringify(l)); } catch {} }, labels);
  if (S.insets) { const cdp = await ctx.newCDPSession(page); try { await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: S.insets }); } catch { /* older Chrome */ } }
  await page.goto(root, { waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
  await page.addStyleTag({ content: '#card { display: none !important; }' });
  const ev = (fn, a) => page.evaluate(fn, a);
  await ev(() => { window.__hold = true; const g = window.__game, none = () => ({ dir: null, amount: 1, vertical: 0, sprint: false, gentle: false, coil: 0, tight: false, bite: false });
    window.T = { none, idle(s) { g.sim(s, none()); }, put(x, y, z, yaw = 0) { g.rig.reset(g.rig.pos.clone().set(x, y, z), yaw); g.snap(); } }; });
  await batch2Helpers(ev);
  // the page's own measuring: what shows at the garden now, read off the DOM (not off the module's own numbers)
  await ev(() => { const g = window.__game;
    window.GC = {
      setup(k, cam, over = null, turn = 0) { const B = window.B2, kinds = ['spire', 'fan', 'coil', 'ring', 'horn', 'cap', 'lamp', 'tusk'].slice(0, k), segs = Math.min(24, Math.max(12, 3 * k + 3));
        g.setMode(cam, true); B.fresh(segs, kinds, 40); B.open(); const shellDishes = window.__garden.debug.items.filter((it) => it.dish >= 0).map((it) => it.dish).sort((a, b) => a - b);
        B.over('dish', over ?? shellDishes[Math.floor(shellDishes.length / 2)]); g.cam.ease = null; g.cam.yaw = g.rig.yaw + Math.PI + turn; g.cam.pitch = g.feel.mode === 'look' ? 0.34 : 0.56; g.cam.zoom = 1; /* (the tilt each camera settles at: LOOK_LEVEL, PLATE_LEVEL; a touch screen is always the plate) */ g.snap(); g.sim(1.2, window.T.none()); g.prompt(); return shellDishes; },
      read() { const st = document.getElementById('stage').getBoundingClientRect(), W = st.width, H = st.height, C = g.gardenCards, S = C.state;
        const cards = [...document.querySelectorAll('#gcards .gcard')].filter((e) => !e.hidden && getComputedStyle(e).display !== 'none').map((e) => { const r = e.getBoundingClientRect(), p = e.querySelector('p'), s = r.width / e.offsetWidth;
          return { l: r.left - st.left, t: r.top - st.top, r: r.right - st.left, b: r.bottom - st.top, text: +(parseFloat(getComputedStyle(p).fontSize) * s).toFixed(2), name: e.querySelector('.nm')?.firstChild?.textContent.trim(), no: e.querySelector('.no')?.textContent, near: e.classList.contains('near'), words: e.textContent }; });
        const panelEl = document.querySelector('#gcards .gpanel'), panelOn = !!panelEl && panelEl.classList.contains('on') && !document.getElementById('gcards').hidden;
        const panel = panelOn ? (() => { const r = panelEl.getBoundingClientRect(), rows = [...panelEl.querySelectorAll('.row')]; return { l: r.left - st.left, t: r.top - st.top, r: r.right - st.left, b: r.bottom - st.top, text: parseFloat(getComputedStyle(panelEl.querySelector('p')).fontSize), rows: rows.length, names: rows.map((x) => x.querySelector('b')?.firstChild?.textContent.trim()), near: rows.findIndex((x) => x.classList.contains('near')), words: panelEl.textContent, tags: [...document.querySelectorAll('#gcards .gtag')].filter((t) => !t.hidden).map((t) => t.textContent) }; })() : null;
        const V = new g.THREE.Vector3().copy(g.rig.snout).project(g.camera), head = [(V.x * 0.5 + 0.5) * W, (-V.y * 0.5 + 0.5) * H];
        const ov = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
        let pair = 0; for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) pair += ov(cards[i], cards[j]);
        const headIn = cards.filter((c) => head[0] > c.l - 12 && head[0] < c.r + 12 && head[1] > c.t - 12 && head[1] < c.b + 12).length;
        const inside = cards.every((c) => c.l >= 0 && c.t >= 0 && c.r <= W && c.b <= H), cover = cards.reduce((a, c) => a + (c.r - c.l) * (c.b - c.t), 0) / (W * H);
        const shown = !document.getElementById('gcards').hidden && document.getElementById('gcards').classList.contains('on');
        return { W, H, shown, mode: S.mode, pass: S.pass, why: S.why, rows: S.rows, n: C.input.n, cards, minText: cards.length ? Math.min(...cards.map((c) => c.text)) : null, pair: Math.round(pair), headIn, inside, cover: +cover.toFixed(3), panel, label: !document.getElementById('specimen').hidden && document.getElementById('specimen').classList.contains('on'), phone: S.phone }; } }; });
  return { page, ctx, ev };
}
const frame = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
const shot = async (page, name) => { await frame(page); await page.screenshot({ path: path.join(OUT, `gc-${name}.png`) }); };

// ================================================================ measure (and the shots that go with it)
const table = [];
if (want('measure') || want('shots') || want('checks')) {
  for (const size of ['desk', 'side', 'up']) {
    const { page, ctx, ev } = await open(size);
    for (const cam of ['point', 'look']) for (const k of [3, 5, 8]) {
      const r = await ev(([k, cam]) => { window.GC.setup(k, cam); return window.GC.read(); }, [k, cam]);
      const row = { size, cam, k, ...r }; table.push(row);
      if (want('shots')) await shot(page, `${size}-${cam}-${k}`);
    }
    if (size === 'desk') for (const [cam, k, turn] of [['point', 5, 0.7], ['point', 8, -0.7], ['look', 5, -0.7], ['look', 8, 0.7]]) { // the view turned off the line, both ways
      const r = await ev(([k, cam, turn]) => { window.GC.setup(k, cam, null, turn); return window.GC.read(); }, [k, cam, turn]); table.push({ size, cam: `${cam}${turn > 0 ? '+' : '-'}`, k, ...r });
      if (want('shots')) await shot(page, `${size}-${cam}-${k}-turn${turn > 0 ? 'R' : 'L'}`); }
    if (want('shots') && size === 'desk') { // the single label (one at a time), the pick-and-place moment, book and glass, and the forced panel at the desk
      await ev(() => { const g = window.__game; g.gardenLabels.set('one'); window.GC.setup(5, 'point'); }); await shot(page, 'desk-one');
      await ev(() => { const g = window.__game, B = window.B2; g.gardenLabels.set('all'); window.GC.setup(5, 'point'); B.press('dish', 5); B.over('dish', 2); g.sim(0.3, window.T.none()); g.prompt(); }); await shot(page, 'desk-pick');
      await ev(() => { const g = window.__game; window.GC.setup(8, 'point'); g.cam.zoom = 1.7; g.sim(1.2, window.T.none()); g.prompt(); }); await shot(page, 'desk-zoomed');
      await ev(() => { const g = window.__game; g.hintLook.set('glass'); window.GC.setup(5, 'look'); g.tell('The octopus’s garden. For discs he reorders your shells, at his den.', 6, { title: 'The garden' }); g.sim(0.3, window.T.none()); g.prompt(); }); await shot(page, 'desk-glass');
      await ev(() => { const g = window.__game; g.hintLook.set('book'); window.GC.setup(5, 'look'); g.tell('The octopus’s garden. For discs he reorders your shells, at his den.', 6, { title: 'The garden' }); g.sim(0.3, window.T.none()); g.prompt(); }); await shot(page, 'desk-book');
    }
    await ctx.close();
  }
  console.log('\nsize   cam    n  shows  text px  pair-overlap  head  inside  cover  rows  why');
  for (const r of table) console.log(`${r.size.padEnd(6)} ${r.cam.padEnd(6)} ${r.k}  ${(r.mode || '-').padEnd(6)} ${String(r.minText ?? (r.panel ? r.panel.text + '(panel)' : '-')).padEnd(8)} ${String(r.pair).padEnd(13)} ${String(r.headIn).padEnd(5)} ${String(r.inside).padEnd(7)} ${String(r.cover).padEnd(6)} ${String(r.rows).padEnd(5)} ${r.why || ''}${r.panel ? `  panel ${Math.round(r.panel.l)},${Math.round(r.panel.t)} ${Math.round(r.panel.r - r.panel.l)}x${Math.round(r.panel.b - r.panel.t)}` : ''}`);
  fs.writeFileSync(path.join(OUT, 'gc-table.json'), JSON.stringify(table.map(({ cards, panel, ...r }) => ({ ...r, cards: cards.map(({ words, ...c }) => c), panel: panel && { ...panel, words: undefined } })), null, 1));
}

// ================================================================ checks
if (want('checks')) {
  // 1. every shell's words on screen at once, in every size and camera, by the cards or the panel, within the bounds
  for (const r of table) {
    const names = KINDS.slice(0, r.k).map((t) => t), need = r.size === 'desk' ? 12 : 11;
    const words = r.mode === 'cards' ? r.cards.map((c) => c.words).join(' ') : r.panel?.words || '';
    const all = names.every((t) => new RegExp(t, 'i').test(words));
    const ok = r.shown && !r.label && all && (r.mode === 'cards' ? r.cards.length === r.k && r.minText >= need - 0.05 && r.pair === 0 && r.headIn === 0 && r.inside && r.cover <= 0.4 : r.mode === 'panel' && r.panel.rows === r.k && r.panel.text >= need && r.panel.b <= r.H && r.panel.tags.length === r.k);
    check(`${r.size} ${r.cam}, ${r.k} shells: every shell's words show at once (${r.mode}${r.mode === 'cards' ? `, text ${r.minText} px, ${Math.round(r.cover * 100)}% covered` : `: ${r.why}`})`, ok, ok ? '' : JSON.stringify({ ...r, cards: r.cards.map(({ words, ...c }) => c), panel: r.panel && { ...r.panel, words: undefined } }));
  }
  // 2. the nearest dish highlighted (both ways), the pick flow with a scripted fish, nothing outside the garden, the switch
  { const { page, ctx, ev } = await open('desk');
    const s = await ev(() => { const g = window.__game, B = window.B2, out = {}, read = () => window.GC.read();
      const d = window.GC.setup(5, 'point', 3), G = window.__garden; out.dishes = d; let r = read(); out.nearCard = r.mode === 'cards' ? r.cards.find((c) => c.near)?.no : r.panel?.near; out.inReach = g.interactOffer()?.i;
      // the pick: dish 5's shell picked, placed in dish 2 (a swap), all the while every shell's words shown; the dish being chosen never under a card
      B.press('dish', 5); out.sel = G.state.sel; B.over('dish', 2); g.sim(0.2, window.T.none()); g.prompt(); r = read(); out.during = { mode: r.mode, n: r.n, picked: r.cards.find((c) => /picked/.test(c.words))?.name, nearNo: r.cards.find((c) => c.near)?.no };
      { const D = G.debug.dishes[2], o = G.debug.off, V = new g.THREE.Vector3(D.x + o.x, D.top, D.z + o.z).project(g.camera), st = document.getElementById('stage').getBoundingClientRect(), px = (V.x * 0.5 + 0.5) * st.width, py = (-V.y * 0.5 + 0.5) * st.height;
        out.chosenCovered = r.cards.some((c) => px > c.l && px < c.r && py > c.t && py < c.b); }
      B.press('dish', 2); B.work(); out.plan = G.state.cur.map((t) => t || '-').join(' '); g.sim(0.3, window.T.none()); g.prompt(); r = read(); out.after = r.mode === 'cards' ? r.cards.map((c) => c.name).join(" ") : r.panel?.names.join(' ');
      // swim away: the cards fade and go; the shells come back
      B.away(0.6); g.sim(0.1, window.T.none()); g.prompt(); out.fading = +(document.getElementById('gcards').style.opacity || 1); out.fadeMode = G.state.mode; B.away(14); B.until(() => G.state.mode === 'idle'); g.prompt(); out.gone = read().shown;
      // nothing elsewhere: the stall, and a plain swim
      B.fresh(16, ['horn'], 60); const tb = window.__sand.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2); g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none()); const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, window.T.none()); g.prompt();
      out.stall = { cards: read().shown, label: read().label }; g.startRun(4242); g.sim(0.5, window.T.none()); g.prompt(); out.plain = read().shown;
      // he hides: none; paused: none
      window.GC.setup(5, 'point'); window.__garden.debug.frighten(4); g.sim(0.3, window.T.none()); g.prompt(); out.hiding = read().shown; g.sim(5, window.T.none());
      return out; });
    check('the dish in reach is the highlighted card', s.nearCard === `No ${s.inReach + 1}`, JSON.stringify(s));
    check('the pick flow with a scripted fish: picked, carried to another dish and swapped, every shell shown all the while, the picked card says so, the dish being chosen is not under a card, the plan is the swap', s.sel === 5 && s.during.n === 5 && s.during.picked && s.during.nearNo === 'No 3' && !s.chosenCovered && s.plan === '- horn spire coil fan ring - -' && s.after === 'Horn Spire Coil Fan Ring', JSON.stringify(s));
    check('they fade as the fish swims off, are gone once it has left and the shells are back; none at the crabs\' stall (its own label shows there as before), none on a plain swim, none while he hides', s.fading > 0 && s.fading < 1 && !s.gone && !s.stall.cards && s.stall.label && !s.plain && !s.hiding, JSON.stringify(s));
    // the switch: live, saved, and one at a time is today's single label
    const w = await ev(() => { const g = window.__game, out = {}; window.__leaf?.show?.('work'); const b = document.getElementById('dev-gardenlabels'); out.text0 = b?.textContent;
      window.GC.setup(5, 'point'); out.before = window.GC.read().shown; b.click(); g.setPaused(false); g.prompt(); out.text1 = b.textContent; out.saved = localStorage.getItem('oarfish.gardenlabels'); const r = window.GC.read(); out.after = r.shown; out.label = r.label;
      out.name = document.querySelector('#specimen .nm')?.firstChild?.textContent.trim(); out.wh = document.querySelector('#specimen .wh')?.textContent; return out; });
    await page.reload({ waitUntil: 'domcontentloaded' }); await page.waitForFunction('window.__ready === true', null, { timeout: 180000 });
    const kept = await ev(() => ({ look: window.__game.gardenLabels.look, text: document.getElementById('dev-gardenlabels')?.textContent }));
    check('the Workbench switch "Garden labels": all at once as shipped; a click is live (the single label at once, the cards gone), saved, and kept over a reload', w.text0 === 'Garden labels: all at once' && w.before && w.text1 === 'Garden labels: one at a time' && w.saved === '"one"' && !w.after && w.label && /from the head/.test(w.wh || '') && kept.look === 'one' && kept.text === 'Garden labels: one at a time', JSON.stringify({ w, kept }));
    await ev(() => localStorage.setItem('oarfish.gardenlabels', '"all"'));
    await ctx.close(); }
  // 3. the hint looks and the marked words: the cards in each (the cards are paper in both looks, as the label is); keys, controller and touch see the same
  { const { ctx, ev } = await open('desk');
    const s = await ev(() => { const g = window.__game, out = {};
      for (const hl of ['book', 'glass']) for (const mk of ['quiet', 'full', 'off']) { g.hintLook.set(hl); g.marks.set(mk); window.GC.setup(5, 'point'); const r = window.GC.read(); const kw = document.querySelectorAll('#gcards .gcard .kw, #gcards .gcard [class*="kw"]').length;
        out[`${hl}-${mk}`] = { mode: r.mode, n: r.mode === 'cards' ? r.cards.length : r.panel?.rows, marks: kw, shown: getComputedStyle(document.querySelector('#gcards .gcard .kw-i') || document.body).display }; }
      g.hintLook.set('book'); g.marks.set('quiet'); return out; });
    const all = Object.values(s); check('in the book look and the glass look, with marked words quiet, full and off, every shell shows (the marks made in all three, shown by the page\'s own switch)', all.every((x) => x.n === 5 && x.marks > 0), JSON.stringify(s));
    const pad = await ev(() => { const g = window.__game; window.GC.setup(5, 'point'); const keys = window.GC.read(); g.setDev?.('pad'); g.prompt(); const p = window.GC.read(); return { keys: keys.shown && keys.mode, pad: p.shown && p.mode }; });
    check('with the keys and with a controller in hand the same cards show', pad.keys && pad.pad, JSON.stringify(pad));
    await ctx.close(); }
  { const { ctx, ev } = await open('side'); const r = await ev(() => { window.GC.setup(3, 'point'); const g = window.__game, r = window.GC.read(); const btn = !document.getElementById('btn-act').hidden; return { ...r, btn, cards: undefined, panel: !!r.panel }; });
    check('on a touch screen (a phone on its side) they show with the Act button, nothing hidden under them', r.shown && r.btn && r.phone, JSON.stringify(r)); await ctx.close(); }
  // 4. no shell text anywhere else changed: the pick-up card, the stall's label, Shells worn, the library, against 857c9bb
  const texts = async (root) => { const { ctx, ev } = await open('desk', { root, labels: 'one' });
    const out = await ev(async () => { const g = window.__game, B = window.B2, o = {};
      g.startRun(4242); g.sim(0.2, window.T.none()); const it = g.field.drop(g.rig.pos.x, g.rig.pos.z + 2, 'fan', 0.6); g.rig.reset(g.rig.pos.clone().set(it.x, it.y, it.z - 1.5), 0); g.sim(0.8, { ...window.T.none(), dir: { x: 0, y: 0, z: 1 } });
      o.pickup = document.getElementById('toast').textContent.trim();
      B.fresh(16, ['horn'], 60); const tb = window.__sand.debug.table, a = 0.4, px = tb.x + Math.sin(a) * (tb.size + 1.2), pz = tb.z + Math.cos(a) * (tb.size + 1.2); g.rig.reset(g.rig.pos.clone().set(px, g.world.height(px, pz) + 1.8, pz), a + Math.PI); g.snap(); g.sim(0.05, window.T.none()); const h = g.rig.snout; g.rig.reset(g.rig.pos.clone().set(g.rig.pos.x + px - h.x, g.rig.pos.y, g.rig.pos.z + pz - h.z), a + Math.PI); g.snap(); g.sim(0.3, window.T.none()); g.prompt();
      o.stall = document.getElementById('specimen').innerHTML;
      B.fresh(); B.open(); B.over('dish', 5); g.prompt(); o.octo = document.getElementById('specimen').innerHTML;
      g.startRun(4242); g.giveShell('fan'); g.giveShell('spire'); g.sim(0.1, window.T.none()); g.setPaused(true); window.__leaf.show('dive'); await new Promise((r) => setTimeout(r, 300)); o.worn = document.getElementById('lf-shells')?.innerHTML || ''; g.setPaused(false);
      return o; });
    await ctx.close(); return out; };
  const now = await texts(url), was = await texts(baseUrl);
  for (const k of ['pickup', 'stall', 'octo', 'worn']) check(`${k === 'octo' ? 'the octopus\'s single label (one at a time)' : k === 'worn' ? 'Shells worn on the pause page' : k === 'stall' ? 'the crabs\' stall label' : 'the pick-up card'}: word for word as at ${BASE}`, now[k] === was[k] && now[k].length > 10, now[k] === was[k] ? '' : JSON.stringify({ now: now[k].slice(0, 400), was: was[k].slice(0, 400) }));
  { const lib = execSync(`git -C ${ROOT} log --no-merges --first-parent --format= --name-only ${BASE}..f05014f -- game/library.js game/shells.js game/leaf.js`).toString().trim(); /* (f05014f: the garden cards' branch as it landed; read on a later branch, HEAD's first parents are other jobs' (the dome put a shell on the colossus's head in shells.js): stale until the full check of 5 Dec) */ check('the library, the shells\' words and the pause page\'s code: untouched by this branch\'s own commits since ' + BASE + ' (what a merge brings is another job\'s)', lib === '', lib); }
}

// ================================================================ perf: a prompt() at the garden, all at once against one at a time (5 and 8 shells)
if (want('perf')) {
  const { ctx, ev } = await open('desk');
  const r = await ev(() => { const g = window.__game, out = {}, B = window.B2;
    for (const k of [5, 8]) for (const look of ['one', 'all']) { g.gardenLabels.set(look); window.GC.setup(k, 'point'); const N = 300; for (let i = 0; i < 20; i++) g.prompt();
      let t = performance.now(); for (let i = 0; i < N; i++) g.prompt(); const p = (performance.now() - t) / N;
      t = performance.now(); for (let i = 0; i < 60; i++) g.sim(1 / 60, window.T.none()); const step = (performance.now() - t) / 60;
      out[`${look}-${k}`] = { prompt: +p.toFixed(3), step: +step.toFixed(2) }; }
    g.gardenLabels.set('all'); return out; });
  console.log('perf (ms; prompt() is the label\'s and the cards\' whole per-frame work; step is the dive\'s own step for comparison):', JSON.stringify(r));
  await ctx.close();
}
console.log(`${failures ? `${failures} check(s) failed` : 'all garden cards checks passed'} (${Math.round((Date.now() - t0) / 1000)} s)`);
await browser.close(); server.close(); baseServer.close(); process.exitCode = failures ? 1 : 0;
