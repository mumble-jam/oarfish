// The shell's label: a small printed specimen card beside the interact chip (George, 29 Nov: 'i'd give a tooltip (as we do with the controls) with
// shell's effects when sorting them at the octopus's garden. think of a good artistic styling closer to what you suggested for the menu': the
// settings book's catalogue, an entry on paper with a small engraving and one sentence, brief /home/claude/brief/book/README.md, direction A).
//
// What it shows (main.js `specimenInfo` says when, from the garden's and the stall's state; this module only draws and places):
//   the shell's sign (the gauge's and the book's, leaf.js SHELL_SIGN) as a little engraving in its colour, hatched; its name in the plate's small caps
//   (IM Fell English SC); a hairline rule; what it does worn and shed, in the shells' own words (shells.js `worn`, `shed`, as the specimen library
//   puts them); and, at the octopus's dishes, the place on the body the dish stands for: a fine line of ticks from head to tail, one a place, the
//   dish's place marked (a picked shell: a hollow mark where it lies, a filled one where it would go), and the place in words ("third from the
//   head"), with "goes with a shed tail" where a shed of the size set now would take it. At the hermit crabs' stall: the price in discs instead.
// Where: beside the chip, on the first side (right, left, above, below, then the corners of the picture) where it covers nothing it must not: the
// chip, the dishes it is about, the fish's body (every joint, as big as the body is drawn), the gauge, the message card and the touch buttons, from
// whichever camera. It keeps the side of the chip it had while that side stays clear (no jumping about); from a corner it goes back beside the chip as soon as it can. Shown with the chip, whatever the device (no hover:
// on a touch screen it comes with the chip and its button). Fades in over 0.18 s, at once under reduced motion. Ink #3b3026 on paper #f3eedb
// (about 11 to 1), the quiet ink #665848 (about 5.8 to 1).
// Its styles are its own (injected once, below), so the module is all of it: the page's stylesheet is not touched.
import { SHELL_SIGN, shellMarks } from './leaf.js';
import { SHELLS } from './shells.js';
import { mark } from './keywords.js';

export const SPECIMEN = {
  w: 252, // px: the card's width (at most 62% of the picture's)
  gap: 14, // px between the card and the chip
  margin: 12, // px kept from the picture's edges
  body: 0.32, // m: how much round each joint of the fish is kept clear (more than the body's half-thickness: its fins)
  dish: 0.55, // m: round a dish it is about
  fade: 180, // ms
  places: ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'],
};

const INK = '#3b3026', QUIET = '#665848', PAPER = '#f3eedb';
const CSS = `
#specimen { position: absolute; left: 0; top: 0; z-index: 2; pointer-events: none; width: min(${SPECIMEN.w}px, 62vw); box-sizing: border-box; padding: 9px 12px 9px 11px;
  color: ${INK}; background: ${PAPER} url(menu/paper.jpg) 18% 40% / 420% auto; /* (a patch of the left page: the leaf's fold is not on it) */ border-radius: 1px; opacity: 0; transition: opacity ${SPECIMEN.fade}ms ease-out;
  box-shadow: 0 0 0 1px rgba(59, 48, 38, 0.55), 0 0 0 3px ${PAPER}, 0 0 0 3.6px rgba(59, 48, 38, 0.35), 0 10px 26px rgba(2, 16, 24, 0.45), 0 2px 6px rgba(2, 16, 24, 0.35);
  font: 400 12.5px/1.34 "Old Standard TT", "Bodoni 72", Didot, "Times New Roman", serif; text-align: left; will-change: transform; }
#specimen.on { opacity: 1; }
#specimen[hidden] { display: none; }
#specimen .hd { display: grid; grid-template-columns: 40px 1fr auto; align-items: center; column-gap: 9px; }
#specimen .hd svg { display: block; width: 40px; height: 40px; }
#specimen .nm { font: 400 17px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.12em; }
#specimen .nm small { display: block; margin-top: 3px; font: italic 400 11.5px/1 "Old Standard TT", Georgia, serif; letter-spacing: 0; color: ${QUIET}; }
#specimen .pr { font: 400 12px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.1em; color: ${QUIET}; text-align: right; white-space: nowrap; }
#specimen .pr b { display: block; font: 400 19px/1 var(--font-display, "IM Fell English", Georgia, serif); letter-spacing: 0; color: ${INK}; font-variant-numeric: lining-nums; }
#specimen hr { border: 0; height: 0; border-top: 0.75px solid ${INK}; margin: 7px 0 6px; opacity: 0.8; }
#specimen p { margin: 0; text-wrap: pretty; }
#specimen p + p { margin-top: 3px; }
#specimen p i { font-style: italic; color: ${QUIET}; }
#specimen .pl { margin-top: 7px; display: grid; grid-template-columns: auto 1fr auto; align-items: end; column-gap: 6px; font: 400 10px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.14em; color: ${QUIET}; }
#specimen .pl svg { display: block; height: 13px; width: 100%; }
#specimen .wh { margin-top: 4px; font: italic 400 12px/1.25 "Old Standard TT", Georgia, serif; color: ${INK}; }
#stage.cine #specimen, #stage.paused #specimen { display: none; }
@media (prefers-reduced-motion: reduce) { #specimen { transition: none; } }
`;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
export const placeWords = (i) => `${SPECIMEN.places[i] || `${i + 1}th`} from the head`;

// the engraving: the sign in its colour with the book's ink lines, a fine hatch over its shaded side, and a short engraved ground under it
// (`clip`: the clip path's id, unique on the page: the garden's cards, gardencards.js, print several at once)
export function engraving(type, clip = 'spec-clip') {
  const colour = SHELLS[type]?.colour || '#e9dfc0', s = SHELL_SIGN[type];
  const hatch = s ? `<clipPath id="${clip}"><path d="${s[0]}"/></clipPath><g clip-path="url(#${clip})" stroke="${INK}" stroke-width=".45" opacity=".42">${Array.from({ length: 9 }, (_, k) => `<path d="M${12 + k * 1.6} 0L${2 + k * 1.6} 24"/>`).join('')}</g>` : '';
  return `<svg viewBox="-1 -1 24 26" aria-hidden="true">${shellMarks(type, colour)}${hatch}<g stroke="${INK}" stroke-width=".5" stroke-linecap="round" opacity=".6"><path d="M3.5 23.2H18.5"/><path d="M5 24.4H8M9.5 24.4H12.5M14 24.4H17"/></g></svg>`;
}
// the place on the body: a tick a place from head to tail, the tall every third (as the gauge's), the place marked with the book's lozenge
function ticks(n, at, from) {
  const W = 120, gap = n > 1 ? (W - 8) / (n - 1) : 0, x = (i) => 4 + i * gap, loz = (i, fill) => `<path d="M${x(i).toFixed(1)} 1.2L${(x(i) + 3.4).toFixed(1)} 6.4L${x(i).toFixed(1)} 11.6L${(x(i) - 3.4).toFixed(1)} 6.4Z" fill="${fill ? INK : PAPER}" stroke="${INK}" stroke-width=".9"/>`;
  let d = `M2 12.4H${W - 2}`; for (let i = 0; i < n; i++) if (i !== at && i !== from) d += `M${x(i).toFixed(1)} 12.4V${i % 3 === 2 ? 5.5 : 8.5}`;
  return `<svg viewBox="0 0 ${W} 13" preserveAspectRatio="xMidYMid meet" aria-hidden="true"><path d="${d}" fill="none" stroke="${INK}" stroke-width=".8"/>${from != null && from !== at ? loz(from, false) : ''}${at != null ? loz(at, true) : ''}</svg>`;
}

export function createSpecimen(stage) {
  if (!document.getElementById('specimen-style')) { const st = document.createElement('style'); st.id = 'specimen-style'; st.textContent = CSS; document.head.appendChild(st); }
  const el = document.createElement('div'); el.id = 'specimen'; el.hidden = true; el.setAttribute('role', 'note'); stage.appendChild(el);
  const state = { key: '', on: false, side: -1, rect: null, info: null, shown: 0 };

  function html(info) {
    const S = SHELLS[info.type]; if (!S) return '';
    const kick = info.picked ? 'picked' : info.price != null ? 'on the crabs’ table' : 'in his dish';
    let h = `<div class="hd">${engraving(info.type)}<div class="nm">${esc(S.name)}<small>${esc(kick)}</small></div>${info.price != null ? `<div class="pr"><b>${info.price}</b>discs</div>` : ''}</div><hr>`;
    const seen = new Set(); // (its terms marked, keywords.js: quietly, a term once on the label, its name never)
    h += `<p><i>Worn.</i> ${mark(S.worn, { seen, label: S.name })}</p>`;
    if (S.shed) h += `<p><i>Shed</i> with the segment it rides on, ${mark(S.shed, { seen, label: S.name })}</p>`;
    if (info.n) {
      h += `<div class="pl"><span>head</span>${ticks(info.n, info.at, info.picked ? info.from : null)}<span>tail</span></div>`;
      let w = info.picked && info.at !== info.from ? `To the ${placeWords(info.at)} (it lies ${placeWords(info.from)})` : cap(placeWords(info.at));
      if (info.at === info.n - 1) w += ', the last place';
      if (info.shed) w += '; goes with a shed tail';
      if (info.picked && info.swap && SHELLS[info.swap]) w += `; swaps with the ${SHELLS[info.swap].name}`;
      h += `<div class="wh">${esc(w)}.</div>`;
    }
    return h;
  }
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));
  const circ = (r, c) => { const cx = Math.max(r.l, Math.min(c[0], r.r)), cy = Math.max(r.t, Math.min(c[1], r.b)), dx = c[0] - cx, dy = c[1] - cy; return dx * dx + dy * dy < c[2] * c[2] ? Math.PI * c[2] * c[2] * 0.25 : 0; };
  // info: what to show (null hides it). at: { x, y, w, h } the chip's box in the stage's px, or null; avoid: [[x, y, r], ...] round things in px;
  // boxes: [{ l, t, r, b }] what else is on screen
  function update(info, at, avoid = [], boxes = []) {
    if (!info || !SHELLS[info.type] || !at) { if (state.on) { state.on = false; el.classList.remove('on'); state.key = ''; state.side = -1; } el.hidden = true; state.info = null; return; }
    const key = JSON.stringify(info);
    if (key !== state.key) { state.key = key; el.innerHTML = html(info); }
    el.hidden = false; state.info = info;
    const W = stage.clientWidth, H = stage.clientHeight, w = el.offsetWidth, h = el.offsetHeight, M = SPECIMEN.margin, g = SPECIMEN.gap;
    const fit = (l, t) => { l = Math.max(M, Math.min(W - M - w, l)); t = Math.max(M + 40, Math.min(H - M - h, t)); return { l, t, r: l + w, b: t + h }; };
    const cands = [fit(at.x + at.w / 2 + g, at.y - h / 2), fit(at.x - at.w / 2 - g - w, at.y - h / 2), fit(at.x - w / 2, at.y - at.h / 2 - g - h), fit(at.x - w / 2, at.y + at.h / 2 + g),
      fit(M, M + 40), fit(W - M - w, M + 40), fit(M, H - M - h), fit(W - M - w, H - M - h)];
    const chip = { l: at.x - at.w / 2 - 4, t: at.y - at.h / 2 - 4, r: at.x + at.w / 2 + 4, b: at.y + at.h / 2 + 4 };
    const cost = (r) => overlap(r, chip) * 4 + avoid.reduce((a, c) => a + circ(r, c), 0) + boxes.reduce((a, b) => a + overlap(r, b), 0);
    let best = -1, bestC = Infinity;
    if (state.side >= 0 && state.side < 4 && cost(cands[state.side]) === 0) best = state.side; // keep the side of the chip it had while that stays clear (a corner is only kept while no side of the chip is)
    else cands.forEach((r, i) => { const c = cost(r) + i * 0.01; if (c < bestC) { bestC = c; best = i; } });
    const r = cands[best]; state.side = best; state.rect = { ...r, cost: +cost(r).toFixed(1) };
    el.style.transform = `translate(${r.l.toFixed(1)}px, ${r.t.toFixed(1)}px)`;
    if (!state.on) { state.on = true; state.shown++; void el.offsetWidth; el.classList.add('on'); }
  }
  return { el, state, update, html };
}
