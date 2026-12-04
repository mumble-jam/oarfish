// Every shell's label at once at the octopus's garden (George, 4 Dec 22:39: 'show (maybe somehow as 3d cards on top of each shell if it will be
// readable in such way) all the shells tooltips at once at octopus garden'). Until now ONE printed label (specimen.js) showed, for the dish the
// head is nearest; this shows the words of every shell lying in his dishes at the same time, so the set can be read and compared while the order
// is decided. The single label is not gone: the Workbench's `Garden labels: all at once / one at a time` (localStorage 'oarfish.gardenlabels',
// live; all at once by default) brings it back exactly as it was.
//
// TWO WAYS OF SHOWING, chosen every frame by one rule (below):
//   CARDS: a small card standing in the world over each shell, in the label's own manner (the paper plate, the shell's engraved sign, its name in the
//     plate's small caps, the place number, a hairline rule, the Worn line and the Shed line in the shells' own words, terms marked as the label marks
//     them), always facing the camera, with a thin leader down to its shell. They are DOM, not a texture: the card's corners are worked out from the
//     world (its anchor over the shell projected, and its size from the metres a pixel covers there), and the browser draws the words, so small
//     text stays as sharp as the label's own (a canvas texture of 12 px type, drawn into the 3D picture, is resampled by the renderer and softens
//     at every distance but one). Their WORLD size is set from the camera's own distance at the garden (the distance the dive's camera keeps for
//     this body on this screen, `cam.dist * fit * k`, without the player's zoom), so the words come out at least `text.desk` px (`text.phone` on
//     a phone) where the camera usually stands; from there they behave as things in the world: nearer cards are bigger, the player's zoom grows or
//     shrinks them, never past `most` times their readable size. Laid out on the screen each frame: fanned up from the shells in one to three
//     staggered rows (the nearest dish's card in the front), never over one another, the fish's head, a dish that holds a shell or is in reach, the
//     chip, the gauge, the message card or the touch buttons, inside the picture, their leaders crossing no other card and no other leader.
//   PANEL: where the cards cannot meet that (most likely eight shells from the plate camera on a phone): one flat list on the same paper at a screen
//     edge clear of the dishes, the shells in dish order (number, sign, name, Worn, Shed), the nearest dish's row marked, and the same numbers
//     printed small at the dishes themselves, so a row and its dish are matched by number.
// THE RULE (`pass`): the cards are used while ALL of these hold, the panel otherwise: every card's body text at least `text.desk` px tall (11 on a
// phone: a touch screen whose short side is `phone` px or less); a layout with nothing it must not cover (above); every card inside the picture;
// the cards together covering no more than `cover` of the screen. A change waits `hold.fail` s (to the panel) or `hold.pass` s (back to the cards),
// so a turning camera does not make them blink between the two.
// Shown only at the octopus's garden, while his dishes hold the shells (as the single label), fading in as the head comes onto his ground and out
// as it leaves (the shells go back at `leave` past it); not while he hides, nor paused, nor in a cutscene. Nothing is allocated per frame but the
// strings the browser needs for a moved card's transform.
import { SHELLS } from './shells.js';
import { mark } from './keywords.js';
import { engraving } from './specimen.js';

export const GARDENCARDS = {
  text: { desk: 12, phone: 11 }, // px: the least height of a card's body text (its font size, as drawn)
  phone: 520, // px: a touch screen whose short side is this or less is a phone
  spare: 1.04, // the world size is set so the farthest card reads this much over the least (at the player's zoom left as it is)
  most: 1.3, // a card is never drawn bigger than this times its readable size (zoomed right in)
  font: 12, // px: the body text's font size at scale 1 (the card's own CSS)
  w: 186, // px: a card's width at scale 1
  lift: [26, 58, 96, 136], // px: how far the first row stands above its shell (each tried; the least that covers nothing wins)
  gap: 8, rowGap: 10, // px between two cards in a row, between two rows
  margin: 8, top: 44, // px kept from the picture's edges (top: the plate's lettering; on a phone only the margin, the zone's title and the corner buttons being kept clear as boxes)
  cover: 0.4, // the most of the screen the cards may cover together
  hold: { fail: 0.25, pass: 0.8 }, // s
  max: 8, // cards (the dishes)
  fade: 180, // ms
  panel: { w: 320, wide: 1000, strip: 820, corner: 128 }, // px: the panel's column width (a screen `wide` or more has it as a column at its right or left edge, below
  // the corner buttons; a narrower one as a strip across the top or the bottom, in two columns when on its side), the widest strip, and the corner
  // kept for the pause and full-screen buttons beside a strip on a phone on its side
};

const KEY = 'oarfish.gardenlabels', LOOKS = ['all', 'one'], NAMES = { all: 'all at once', one: 'one at a time' };
const readLook = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return LOOKS.includes(v) ? v : LOOKS[0]; } catch { return LOOKS[0]; } };
export const gardenLabels = {
  look: readLook(),
  set(v) { if (!LOOKS.includes(v)) return this.look; this.look = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* a convenience only */ } return v; },
  next() { return this.set(LOOKS[(LOOKS.indexOf(this.look) + 1) % LOOKS.length]); },
  name() { return NAMES[this.look]; },
  get all() { return this.look === 'all'; },
};

const INK = '#3b3026', QUIET = '#665848', PAPER = '#f3eedb';
const FRAME = `0 0 0 1px rgba(59, 48, 38, 0.55), 0 0 0 3px ${PAPER}, 0 0 0 3.6px rgba(59, 48, 38, 0.35)`;
const G = GARDENCARDS;
const CSS = `
#gcards { position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0; transition: opacity ${G.fade}ms ease-out; }
#gcards.on { opacity: 1; }
#gcards[hidden] { display: none; }
#gcards svg.leads { position: absolute; left: 0; top: 0; width: 100%; height: 100%; overflow: visible; }
#gcards .leads line.u { stroke: ${PAPER}; stroke-width: 3; stroke-linecap: round; opacity: 0.85; }
#gcards .leads line.k { stroke: ${INK}; stroke-width: 1.1; stroke-linecap: round; }
#gcards .leads line.k.near { stroke-width: 1.8; }
#gcards .leads circle { fill: ${INK}; stroke: ${PAPER}; stroke-width: 1.4; }
#gcards .leads.off { display: none; }
.gcard { position: absolute; left: 0; top: 0; width: ${G.w}px; box-sizing: border-box; padding: 6px 9px 7px 8px; transform-origin: 0 0; color: ${INK};
  background: ${PAPER} url(menu/paper.jpg) 18% 40% / 420% auto; border-radius: 1px; box-shadow: ${FRAME}, 0 6px 16px rgba(2, 16, 24, 0.4);
  font: 400 ${G.font}px/1.3 "Old Standard TT", "Bodoni 72", Didot, "Times New Roman", serif; text-align: left; }
.gcard[hidden], .gtag[hidden] { display: none; }
.gcard .hd { display: grid; grid-template-columns: 26px 1fr auto; align-items: center; column-gap: 6px; }
.gcard .hd svg { display: block; width: 26px; height: 26px; }
.gcard .nm { font: 400 14px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.1em; }
.gcard .nm small { display: block; margin-top: 2px; font: italic 400 11px/1 "Old Standard TT", Georgia, serif; letter-spacing: 0; color: ${QUIET}; }
.gcard .no, .gpanel .no { font: 400 12px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.06em; color: ${QUIET}; font-variant-numeric: lining-nums; white-space: nowrap; }
.gcard hr { border: 0; height: 0; border-top: 0.75px solid ${INK}; margin: 5px 0 4px; opacity: 0.8; }
.gcard p { margin: 0; text-wrap: pretty; }
.gcard p + p { margin-top: 2px; }
.gcard p i, .gpanel p i { font-style: italic; color: ${QUIET}; }
.gcard.near { box-shadow: 0 0 0 1.6px ${INK}, 0 0 0 3.6px ${PAPER}, 0 0 0 4.4px ${INK}, 0 8px 20px rgba(2, 16, 24, 0.5); }
.gcard.near .no { color: ${INK}; }
.gpanel { position: absolute; left: 0; top: 0; box-sizing: border-box; padding: 6px 10px 7px 8px; color: ${INK}; opacity: 0; transition: opacity ${G.fade}ms ease-out;
  background: ${PAPER} url(menu/paper.jpg) 18% 40% / 420% auto; border-radius: 1px; box-shadow: ${FRAME}, 0 10px 26px rgba(2, 16, 24, 0.45);
  font: 400 ${G.font}px/1.3 "Old Standard TT", "Bodoni 72", Didot, "Times New Roman", serif; column-gap: 16px; column-rule: 0.75px solid rgba(59, 48, 38, 0.35); }
.gpanel.on { opacity: 1; }
.gpanel.two { column-count: 2; }
.gpanel.ph { font-size: ${G.text.phone}px; } .gpanel.ph .row b { font-size: 12px; } .gpanel.ph .row svg { width: 16px; height: 16px; } .gpanel.ph .row { grid-template-columns: 11px 16px 1fr; }
.gpanel .row { display: grid; grid-template-columns: 12px 18px 1fr; column-gap: 5px; align-items: start; padding: 3px 3px 4px 2px; border-top: 0.75px solid rgba(59, 48, 38, 0.4); break-inside: avoid; }
.gpanel .row.first { border-top: 0; }
.gpanel .row svg { display: block; width: 18px; height: 18px; margin-top: 0; }
.gpanel .row .no { padding-top: 2px; text-align: right; }
.gpanel .row p { margin: 0; text-wrap: pretty; }
.gpanel .row b { font: 400 13px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.1em; margin-right: 3px; }
.gpanel .row b small { font: italic 400 11px/1 "Old Standard TT", Georgia, serif; letter-spacing: 0; color: ${QUIET}; margin-left: 2px; }
.gpanel .row.near { background: rgba(59, 48, 38, 0.1); box-shadow: inset 2px 0 0 ${INK}; }
.gpanel .row.near .no { color: ${INK}; }
#gcards .probe { position: absolute; visibility: hidden; left: 0; top: 0; width: 0; height: 0; padding: var(--sat, 0px) var(--sar, 0px) var(--sab, 0px) var(--sal, 0px); }
.gtag { position: absolute; left: 0; top: 0; min-width: 15px; height: 15px; box-sizing: border-box; padding: 2px 3px 0; text-align: center; color: ${INK};
  background: ${PAPER}; border-radius: 1px; box-shadow: 0 0 0 0.75px rgba(59, 48, 38, 0.7), 0 2px 5px rgba(2, 16, 24, 0.45);
  font: 400 11px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); font-variant-numeric: lining-nums; }
.gtag.near { box-shadow: 0 0 0 1.5px ${INK}, 0 0 0 3px ${PAPER}, 0 2px 6px rgba(2, 16, 24, 0.5); }
#stage.cine #gcards, #stage.paused #gcards { display: none; }
@media (prefers-reduced-motion: reduce) { #gcards, .gpanel { transition: none; } }
`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

// the card's words: as the label prints them (specimen.js), less the place line (the number at its head stands for the place)
function cardHtml(type, no, picked, k) {
  const S = SHELLS[type]; if (!S) return '';
  const seen = new Set(); // (its terms marked as the label marks them: a card is a label of its own)
  let h = `<div class="hd">${engraving(type, `gc-clip-${k}`)}<div class="nm">${esc(S.name)}${picked ? '<small>picked</small>' : ''}</div><div class="no">No ${no}</div></div><hr>`;
  h += `<p><i>Worn.</i> ${mark(S.worn, { seen, label: S.name })}</p>`;
  if (S.shed) h += `<p><i>Shed</i> with the segment it rides on, ${mark(S.shed, { seen, label: S.name })}</p>`;
  return h;
}
// a row of the panel: number, sign, name, Worn and Shed, set as the pause page's Shells worn list sets them (leaf.js: 'Worn:' and 'Shed:' before
// the shells' own words), it being a list too; one list, so a term is marked the first time only, as there
function rowHtml(type, no, picked, k, seen) {
  const S = SHELLS[type]; if (!S) return '';
  return `<div class="no">${no}</div>${engraving(type, `gp-clip-${k}`)}<p><b>${esc(S.name)}${picked ? '<small>picked</small>' : ''}</b> <i>Worn:</i> ${mark(S.worn[0].toLowerCase() + S.worn.slice(1), { seen, label: S.name })}${S.shed ? ` <i>Shed:</i> ${mark(S.shed, { seen, label: S.name })}` : ''}</p>`;
}

const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
const circ = (r, cx, cy, cr) => { const x = Math.max(r.l, Math.min(cx, r.r)), y = Math.max(r.t, Math.min(cy, r.b)), dx = cx - x, dy = cy - y; return dx * dx + dy * dy < cr * cr; };
// a segment (x1, y1)-(x2, y2) through a box (shrunk by 1 px)
function segBox(x1, y1, x2, y2, r) { let t0 = 0, t1 = 1; const dx = x2 - x1, dy = y2 - y1, l = r.l + 1, rr = r.r - 1, t = r.t + 1, b = r.b - 1;
  for (const [p, q] of [[-dx, x1 - l], [dx, rr - x1], [-dy, y1 - t], [dy, b - y1]]) { if (p === 0) { if (q < 0) return false; continue; } const u = q / p; if (p < 0) { if (u > t1) return false; if (u > t0) t0 = u; } else { if (u < t0) return false; if (u < t1) t1 = u; } }
  return t0 < t1; }
const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-9) return false; const u = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, v = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return u > 0.02 && u < 0.98 && v > 0.02 && v < 0.98; };

export function createGardenCards(stage) {
  if (!document.getElementById('gcards-style')) { const st = document.createElement('style'); st.id = 'gcards-style'; st.textContent = CSS; document.head.appendChild(st); }
  const box = document.createElement('div'); box.id = 'gcards'; box.hidden = true; box.setAttribute('role', 'note'); const chipEl = document.getElementById('prompt'); if (chipEl && chipEl.parentNode === stage) stage.insertBefore(box, chipEl); else stage.appendChild(box); // (just before the chip: over the plate's lettering, under the chip, the message card and the buttons)
  const NS = 'http://www.w3.org/2000/svg', svg = document.createElementNS(NS, 'svg'); svg.setAttribute('class', 'leads'); svg.setAttribute('aria-hidden', 'true'); box.appendChild(svg);
  const panel = document.createElement('div'); panel.className = 'gpanel'; box.appendChild(panel);
  const probe = document.createElement('div'); probe.className = 'probe'; box.appendChild(probe); const inset = { t: 0, r: 0, b: 0, l: 0, key: '' };
  // every card, tag and leader made once, reused
  const cards = Array.from({ length: G.max }, (_, k) => { const el = document.createElement('div'); el.className = 'gcard'; el.hidden = true; box.appendChild(el);
    const tag = document.createElement('div'); tag.className = 'gtag'; tag.hidden = true; box.appendChild(tag);
    const u = document.createElementNS(NS, 'line'), l = document.createElementNS(NS, 'line'), dot = document.createElementNS(NS, 'circle'); u.setAttribute('class', 'u'); l.setAttribute('class', 'k'); dot.setAttribute('r', '2.6'); svg.append(u, l, dot);
    return { k, el, tag, u, l, dot, lines: [u, l], key: '', w0: G.w, h0: 0, s: 1, x: 0, y: 0, w: 0, h: 0, row: 0, lx: 0, shown: false, tf: '', near: false, tagTf: '' }; });
  // what main.js fills each frame (no new objects): `n` cards, each { type, no, picked, near, ax, ay (px, its shell's top), ppm (px a metre there) }
  const input = { n: 0, cards: Array.from({ length: G.max }, () => ({ type: '', no: 0, picked: false, near: false, ax: 0, ay: 0, ppm: 0, dx: 0, dy: 0 })) };
  const state = { mode: 'off', want: 'cards', t: 0, pass: false, why: '', textM: 0, minText: 0, cover: 0, rows: 0, lift: 0, hard: 0, by: { wide: 0, out: 0, cards: 0, head: 0, dish: 0, hud: 0, leader: 0 }, rects: [], panelRect: null, panelRectObj: { l: 0, t: 0, r: 0, b: 0, cost: 0, fits: true, rows: 0, at: 0 }, panelH: 0, panelTf: '', key: '', panelKey: '', phone: false, shown: 0, presence: 0 };
  // a layout tried: scratch places, and the best kept
  const tryX = new Float64Array(G.max), tryY = new Float64Array(G.max), tryRow = new Int8Array(G.max), bestX = new Float64Array(G.max), bestY = new Float64Array(G.max), bestRow = new Int8Array(G.max);
  const lifts = [...G.lift, 0];
  const rectPool = Array.from({ length: G.max }, () => ({ no: 0, type: '', l: 0, t: 0, r: 0, b: 0, s: 0, text: 0, near: false, ax: 0, ay: 0 }));
  const R = { l: 0, t: 0, r: 0, b: 0 }, R2 = { l: 0, t: 0, r: 0, b: 0 }, order = new Int8Array(G.max), lead = new Float64Array(G.max * 4);
  // where a leader ends: at its shell, or for the card of the dish in reach, at the top of the chip over that dish (the chip's own leader goes on down to it)
  let chipNow = null; const endY = (j, I) => (I[j].near && chipNow && I[j].ax > chipNow.l && I[j].ax < chipNow.r && I[j].ay > chipNow.t ? chipNow.t : I[j].ay - 3);
  const rectOf = (out, j, xs, ys) => { const c = cards[j]; out.l = xs[j]; out.t = ys[j]; out.r = xs[j] + c.w; out.b = ys[j] + c.h; return out; };

  // ---- the layout: `rows` staggered rows over the shells, the first `lift` px above them; `level`: each row level (else each card over its own shell).
  // Returns [hard, soft]: hard counts what it must not do (cover the head, a dish, the HUD, the chip, another card or leader; leave the picture)
  function tryLayout(n, rows, lift, level, W, H, av, rec = null) {
    const I = input.cards; let hard = 0, soft = 0;
    let rowH0 = 0; for (let j = 0; j < n; j++) rowH0 = Math.max(rowH0, cards[j].h);
    let minAy = Infinity; for (let j = 0; j < n; j++) minAy = Math.min(minAy, I[j].ay);
    for (let q = 0; q < n; q++) { const j = order[q]; tryRow[j] = q % rows; }
    // the nearest dish's card in the first row (the front): swap rows with the card that holds it
    { let nj = -1; for (let j = 0; j < n; j++) if (I[j].near) nj = j; if (nj >= 0 && tryRow[nj] !== 0) { let best = -1, bd = Infinity; for (let j = 0; j < n; j++) if (tryRow[j] === 0 && Math.abs(I[j].ax - I[nj].ax) < bd) { bd = Math.abs(I[j].ax - I[nj].ax); best = j; } if (best >= 0) { tryRow[best] = tryRow[nj]; tryRow[nj] = 0; } } }
    for (let r = 0; r < rows; r++) {
      // x: each over its shell, then pushed apart left to right, then back inside the picture from the right and the left
      let prev = -Infinity, total = 0, cnt = 0;
      for (let q = 0; q < n; q++) { const j = order[q]; if (tryRow[j] !== r) continue; const c = cards[j]; let x = I[j].ax - c.w / 2; if (x < prev) x = prev; tryX[j] = x; prev = x + c.w + G.gap; total += c.w + G.gap; cnt++; }
      if (!cnt) continue;
      if (total - G.gap > W - 2 * G.margin) { hard += 1; if (rec) rec.wide++; }
      let lim = W - G.margin; for (let q = n - 1; q >= 0; q--) { const j = order[q]; if (tryRow[j] !== r) continue; if (tryX[j] + cards[j].w > lim) tryX[j] = lim - cards[j].w; lim = tryX[j] - G.gap; }
      lim = G.margin; for (let q = 0; q < n; q++) { const j = order[q]; if (tryRow[j] !== r) continue; if (tryX[j] < lim) tryX[j] = lim; lim = tryX[j] + cards[j].w + G.gap; }
      for (let q = 0; q < n; q++) { const j = order[q]; if (tryRow[j] !== r) continue; const base = level ? minAy : I[j].ay; tryY[j] = base - lift - r * (rowH0 + G.rowGap) - cards[j].h; }
    }
    // leaders: from the card's foot (over its shell as far as the card allows) down to the shell
    for (let j = 0; j < n; j++) { const c = cards[j], x1 = Math.max(tryX[j] + 8, Math.min(I[j].ax, tryX[j] + c.w - 8)); lead[j * 4] = x1; lead[j * 4 + 1] = tryY[j] + c.h; lead[j * 4 + 2] = I[j].ax; lead[j * 4 + 3] = endY(j, I); soft += Math.hypot(x1 - I[j].ax, lead[j * 4 + 1] - I[j].ay) * 0.02; }
    for (let j = 0; j < n; j++) { const a = rectOf(R, j, tryX, tryY);
      if (a.l < G.margin - 0.5 || a.r > W - G.margin + 0.5 || a.t < (state.phone ? G.margin : G.top) || a.b > H - G.margin) { hard++; if (rec) rec.out++; }
      for (let i = j + 1; i < n; i++) if (overlap(a, rectOf(R2, i, tryX, tryY)) > 2) { hard++; if (rec) rec.cards++; }
      for (let q = 0; q < av.hard.length; q++) { const c = av.hard[q]; if (circ(a, c[0], c[1], c[2])) { hard++; if (rec) { if (q === 0) rec.head++; else rec.dish++; } } }
      for (const b of av.boxes) { if (overlap(a, b) > 0) { hard++; if (rec) rec.hud++; } if (b !== av.chip || !I[j].near) if (segBox(lead[j * 4], lead[j * 4 + 1], lead[j * 4 + 2], lead[j * 4 + 3], b)) { hard++; if (rec) rec.leader++; } }
      for (const c of av.soft) if (circ(a, c[0], c[1], c[2])) soft += c[3] || 1;
      for (let i = 0; i < n; i++) if (i !== j && segBox(lead[i * 4], lead[i * 4 + 1], lead[i * 4 + 2], lead[i * 4 + 3], a)) { hard++; if (rec) rec.leader++; }
      for (let i = j + 1; i < n; i++) if (cross(lead[j * 4], lead[j * 4 + 1], lead[j * 4 + 2], lead[j * 4 + 3], lead[i * 4], lead[i * 4 + 1], lead[i * 4 + 2], lead[i * 4 + 3])) { hard++; if (rec) rec.leader++; } }
    return hard * 1000 + soft + rows * 2 + lift * 0.01;
  }

  // view: { on, presence (0 to 1), textM (m: the world size of the body text, from the camera's own distance), phone, avoid: { hard: [[x, y, r]],
  // soft: [[x, y, r, weight]], boxes: [{ l, t, r, b }] }, panelAvoid: [[x, y, r]] }. `input` filled before
  function update(view, dt = 1 / 60) {
    const n = view && view.on ? Math.min(input.n, G.max) : 0;
    if (!n || !(view.presence > 0.01)) { if (state.shown) { box.classList.remove('on'); state.shown = 0; } box.hidden = true; state.mode = 'off'; state.presence = 0; for (const c of cards) if (c.shown) { c.el.hidden = true; c.tag.hidden = true; c.shown = false; } return; }
    chipNow = view.avoid.chip || null;
    const W = stage.clientWidth, H = stage.clientHeight, I = input.cards; state.phone = !!view.phone; state.textM = view.textM; state.presence = view.presence;
    box.hidden = false;
    // the words: each card's, set again only when what it says changes
    let key = ''; for (let j = 0; j < n; j++) key += `${I[j].type}${I[j].no}${I[j].picked ? '*' : ''}|`;
    key += document.documentElement.className.match(/kw-\w+/g)?.join() || ''; // (the marked words' look changes a card's size)
    if (key !== state.key) { state.key = key;
      for (let j = 0; j < G.max; j++) { const c = cards[j]; if (j < n) { c.el.innerHTML = cardHtml(I[j].type, I[j].no, I[j].picked, j); c.el.hidden = false; c.el.style.transform = 'none'; c.tf = ''; c.h0 = c.el.offsetHeight; c.w0 = c.el.offsetWidth; c.tag.textContent = I[j].no; } else { c.el.hidden = true; c.tag.hidden = true; c.shown = false; } }
      let seen = new Set(), h = ''; for (let q = 0; q < n; q++) h += `<div class="row${q ? '' : ' first'}" data-no="${I[q].no}">${rowHtml(I[q].type, I[q].no, I[q].picked, q, seen)}</div>`; panel.innerHTML = h; state.panelKey = ''; }
    // each card's size, from its world size and how many px a metre is where it stands
    const need = state.phone ? G.text.phone : G.text.desk; let minText = Infinity, cover = 0;
    for (let j = 0; j < n; j++) { const c = cards[j], s = Math.min(G.most * need / G.font, view.textM * I[j].ppm / G.font); c.s = s; c.w = c.w0 * s; c.h = c.h0 * s; minText = Math.min(minText, s * G.font); cover += c.w * c.h; }
    for (let q = 0; q < n; q++) order[q] = q; // (by x on the screen)
    for (let a = 1; a < n; a++) { const v = order[a]; let b = a - 1; while (b >= 0 && I[order[b]].ax > I[v].ax) { order[b + 1] = order[b]; b--; } order[b + 1] = v; }
    // the lifts tried: the fixed ones, and the one that clears the head and the chip (both stand over the dish the head is at)
    let minAy = Infinity; for (let j = 0; j < n; j++) minAy = Math.min(minAy, I[j].ay);
    lifts[G.lift.length] = Math.max(G.lift[0], minAy - (view.clear ?? minAy) + 10);
    let best = Infinity, bestRows = 1, bestLift = 0, bestLevel = false;
    for (let rows = 1; rows <= Math.min(3, n); rows++) for (const lift of lifts) for (let lv = 0; lv < 2; lv++) { const level = lv === 1;
      const c = tryLayout(n, rows, lift, level, W, H, view.avoid); if (c < best) { best = c; bestRows = rows; bestLift = lift; bestLevel = level; bestX.set(tryX); bestY.set(tryY); bestRow.set(tryRow); } }
    { const B = state.by; B.wide = B.out = B.cards = B.head = B.dish = B.hud = B.leader = 0; if (best >= 1000) tryLayout(n, bestRows, bestLift, bestLevel, W, H, view.avoid, B); }
    const hard = Math.floor(best / 1000), coverK = cover / (W * H);
    const pass = hard === 0 && minText >= need - 0.05 && coverK <= G.cover;
    state.minText = +minText.toFixed(2); state.cover = +coverK.toFixed(3); state.hard = hard; state.rows = bestRows; state.lift = bestLift; state.pass = pass;
    state.why = pass ? '' : [hard ? `crowds: ${Object.entries(state.by).filter(([, v]) => v).map(([k, v]) => `${k} ${v}`).join(' ')}` : '', minText < need - 0.05 ? `text ${minText.toFixed(1)} px` : '', coverK > G.cover ? `covers ${Math.round(coverK * 100)}%` : ''].filter(Boolean).join(', ');
    // which: a change waits a moment (from nothing it is decided at once)
    const want = pass ? 'cards' : 'panel';
    if (state.mode === 'off') { state.mode = want; state.t = 0; }
    else if (want !== state.mode) { state.t += dt; if (state.t >= (want === 'panel' ? G.hold.fail : G.hold.pass)) { state.mode = want; state.t = 0; } }
    else state.t = 0;
    if (!state.shown) { state.shown = 1; void box.offsetWidth; box.classList.add('on'); }
    box.style.opacity = view.presence < 0.999 ? view.presence.toFixed(3) : '';
    const cardsOn = state.mode === 'cards';
    svg.classList.toggle('off', !cardsOn);
    state.rects.length = 0;
    if (!cardsOn) placePanel(n, W, H, view); else state.panelRect = null;
    for (let j = 0; j < G.max; j++) { const c = cards[j];
      if (j >= n) continue;
      const near = I[j].near;
      if (c.near !== near) { c.near = near; c.el.classList.toggle('near', near); c.tag.classList.toggle('near', near); c.l.classList.toggle('near', near); }
      if (cardsOn) {
        c.x = bestX[j]; c.y = bestY[j]; c.row = bestRow[j];
        const tf = `translate(${c.x.toFixed(1)}px, ${c.y.toFixed(1)}px) scale(${c.s.toFixed(3)})`; if (tf !== c.tf) { c.tf = tf; c.el.style.transform = tf; }
        c.el.style.zIndex = near ? 3 : 2 - c.row;
        if (!c.shown || c.el.hidden) { c.el.hidden = false; c.shown = true; }
        c.tag.hidden = true;
        const x1 = Math.max(c.x + 8, Math.min(I[j].ax, c.x + c.w - 8));
        for (const ln of c.lines) { ln.setAttribute('x1', x1.toFixed(1)); ln.setAttribute('y1', (c.y + c.h).toFixed(1)); ln.setAttribute('x2', I[j].ax.toFixed(1)); ln.setAttribute('y2', endY(j, I).toFixed(1)); }
        c.dot.setAttribute('cx', I[j].ax.toFixed(1)); c.dot.setAttribute('cy', endY(j, I).toFixed(1));
        const q = rectPool[state.rects.length]; q.no = I[j].no; q.type = I[j].type; q.l = c.x; q.t = c.y; q.r = c.x + c.w; q.b = c.y + c.h; q.s = c.s; q.text = c.s * G.font; q.near = near; q.ax = I[j].ax; q.ay = I[j].ay; state.rects.push(q);
      } else {
        if (!c.el.hidden) c.el.hidden = true; c.shown = false;
        // the number at the dish (the panel's rows carry the same)
        const P = state.panelRect, up = I[j].ay - 26, ty = P && I[j].ax > P.l - 8 && I[j].ax < P.r + 8 && up < P.b + 4 && up + 15 > P.t ? I[j].ay + 8 : up; // (under the dish, where the panel reaches the number's place over it)
        c.tag.hidden = false; const tf = `translate(${(I[j].ax - 7.5).toFixed(1)}px, ${ty.toFixed(1)}px)`; if (tf !== c.tagTf) { c.tagTf = tf; c.tag.style.transform = tf; }
      } }
    panel.classList.toggle('on', !cardsOn);
  }

  // the panel: on a wide screen a column at the right edge (else the left), below the corner buttons; narrower, a strip across the top (else the
  // bottom), in two columns on a screen on its side, clear of the pause and full-screen buttons in its corner. Of those, the one that covers least
  // of the dishes, the head and the HUD. Its size is measured once for each arrangement and contents
  const pr = { l: 0, t: 0, r: 0, b: 0 }, cand = Array.from({ length: 2 }, () => ({ l: 0, t: 0, w: 0, h: 0 }));
  function placePanel(n, W, H, view) {
    const ik = `${W}x${H}`; if (inset.key !== ik) { inset.key = ik; const cs = getComputedStyle(probe); inset.t = parseFloat(cs.paddingTop) || 0; inset.r = parseFloat(cs.paddingRight) || 0; inset.b = parseFloat(cs.paddingBottom) || 0; inset.l = parseFloat(cs.paddingLeft) || 0; }
    const P = G.panel, wide = W >= P.wide, side = !wide && W > H, two = side && n > 3, L = G.margin + inset.l, Rm = G.margin + inset.r;
    const pw = wide ? P.w : Math.min(P.strip, W - L - Rm - (side ? P.corner : 0)), pkey = `${state.key}|${pw}|${two}|${state.phone}`;
    if (pkey !== state.panelKey) { state.panelKey = pkey; panel.classList.toggle('two', two); panel.classList.toggle('ph', state.phone); panel.style.width = `${pw}px`; state.panelH = panel.offsetHeight; }
    const ph = state.panelH, top = wide ? 104 : G.margin + inset.t, bottom = H - G.margin - Math.max(inset.b, 0) - ph;
    if (wide) { cand[0].l = W - Rm - pw; cand[0].t = top; cand[1].l = L; cand[1].t = top; }
    else if (side) { cand[0].l = L; cand[0].t = top; cand[1].l = L; cand[1].t = bottom; }
    else { cand[0].l = (W - pw) / 2; cand[0].t = Math.max(top, 112); cand[1].l = (W - pw) / 2; cand[1].t = bottom; }
    let bi = 0, bc = Infinity;
    for (let i = 0; i < 2; i++) { const c0 = cand[i]; pr.l = c0.l; pr.t = c0.t; pr.r = c0.l + pw; pr.b = c0.t + ph; let c = i * 0.5;
      for (const q of view.panelAvoid || []) if (circ(pr, q[0], q[1], q[2])) c += q[3] || 1;
      for (const b of view.avoid.boxes) if (overlap(pr, b) > 0) c += b.w || 1;
      if (c < bc) { bc = c; bi = i; } }
    const l = cand[bi].l, t = cand[bi].t, tf = `translate(${l.toFixed(1)}px, ${t.toFixed(1)}px)`; if (tf !== state.panelTf) { state.panelTf = tf; panel.style.transform = tf; }
    const q = state.panelRectObj; q.l = l; q.t = t; q.r = l + pw; q.b = t + ph; q.cost = bc; q.fits = t >= 0 && t + ph <= H + 0.5; q.rows = n; q.at = bi; state.panelRect = q;
    for (let k = 0; k < n; k++) { const row = panel.children[k]; if (row && row.classList.contains('near') !== input.cards[k].near) row.classList.toggle('near', input.cards[k].near); }
  }
  return { el: box, panel, input, state, update, cards };
}
