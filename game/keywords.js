// Marked words (the owner, 4 Dec: 'can you mark words like "dash", "stamina", "loops", etc. with colour-coding (or maybe even icons?)').
// One table of the game's terms, each with its word forms, one hue and one small inline icon, and `mark(text)`, which turns a plain sentence into
// safe markup: the text is escaped first, then whole words are wrapped (case-insensitive, never inside another word), each term once per line.
// Used by the shell labels (specimen.js: the octopus's dishes and the crabs' stall; leaf.js: This dive's table) and by the teaching cards and
// toasts (main.js `showHint`). Nothing else on screen is marked.
// The rules (Xbox XAG 102/103, gameaccessibilityguidelines.com, as the owner asked): the colour is never alone, every mark is the icon and a
// heavier weight too, so it reads with no colour at all; a term the HUD already colours takes that hue; seven hues at most; each tone at least
// 4.5:1 against what it sits on in the worst case. A term has one hue in two tones: `ink` on paper (the labels and the book-look cards: paper
// #f3eedb, its darkest patch about #e2d8bb) and `pale` on the old glass card (the game's ink at 68% over the water: #516770 over the brightest
// water, darker over dark water). The numbers are printed by tools/onboard2_check.mjs. Amounts (50%, 2×, +2, a third) get weight, no colour.
// Its own switch: `Marked words: quiet / full / off` on the Workbench (localStorage 'oarfish.marks'), quiet by default (a stored true or 'on'
// from before is quiet). FULL is the look above: every term in its hue with its flat glyph, amounts bold. QUIET (the owner, 4 Dec, of the pause
// page's Shells worn list: 'i think it's overloaded and i don't like the symbols (i'd prefer something closer to the shells icons)'): no hue,
// the marked word in the page's own ink a weight heavier (on the glass card its light ink), with a small engraving of the thing in that ink,
// drawn as the shell signs are (leaf.js SHELL_SIGN: an outline and a few engraved lines, no fill); at most ONE mark a line, the term the line is
// about (the first in it not yet marked); in a list (Shells worn, the octopus's dishes, the crabs' stall, Said this dive) a term only the first
// time it is marked in that list; never a word the line's own label says (a card's title); on a card one mark in all; amounts in ink, no weight.
// Both looks come from the same markup (the quiet pick carries .kw-q and the engraving), so the switch stays live.

const I = (d) => `<svg class="kw-i" viewBox="0 0 12 12" aria-hidden="true" focusable="false"><path d="${d}"/></svg>`;
export const KEYWORDS = {
  // term: forms (whole words), hue in two tones, icon (a 12-unit line drawing in the game's flat, faceted manner), where the hue comes from
  dash: { forms: ['dash', 'dashes', 'dashed', 'dashing', 'ram', 'rams', 'rammed', 'ramming'], ink: '#1c5a8c', pale: '#cde6ff', from: 'its own (no HUD hue: the Dash button is ink and foam); a ram is a dash that lands, so the two share it' },
  stamina: { forms: ['stamina'], ink: '#2f6a2c', pale: '#c8f2b9', from: 'its own (the stamina ring is foam, no hue)' },
  loop: { forms: ['loop', 'loops', 'looped', 'wrap', 'wraps', 'wrapped', 'wrapping'], ink: '#69409a', pale: '#e9deff', from: 'its own (the rings are foam or ink by look)' },
  bait: { forms: ['bait'], ink: '#735100', pale: '#f7e3a8', from: 'the bait’s glint (FEEL.shed.glint #fffaf0), warmed to a hue that can be read' },
  light: { forms: ['light', 'lure', 'lures'], ink: '#8f3e00', pale: '#ffdcbd', from: 'the lure’s light (WLIGHT.lamps.lure #ffad55)' },
  segment: { forms: ['segment', 'segments'], ink: '#0c6266', pale: '#bdf1ea', from: 'its own (the length gauge is ink and foam)' },
  hunter: { forms: ['hunter', 'hunters', 'biter', 'biters', 'angler', 'anglers'], ink: '#a3233d', pale: '#ffd6dd', from: 'the warning colour (--alarm #ff7f96, the bite and warn cards)' },
};
// the icons, one per term, and the ram its own beside the dash's (same hue)
const ICON = {
  dash: I('M1 4.5h5M2 7.5h4M6 2.5L10.5 6L6 9.5Z'), // an arrowhead with two motion lines
  ram: I('M1 3.5L7 6L1 8.5ZM9 1.5V10.5M11 3V9'), // a head driven into a wall
  stamina: I('M6 1.4A4.6 4.6 0 1 1 1.6 4.6M6 6L6 3.2'), // the ring by the head, not full
  loop: I('M9.6 3.6A4.3 4.3 0 1 0 10.3 6.8M8.2 1.8L9.8 3.7L7.6 4.7'), // a circle closing on itself
  bait: I('M1.5 6L6 4.2L10.5 1.8L9.3 6L10.5 10.2L6 7.8Z'), // a tail cut off, its fin spread
  light: I('M6 3.4L8 6L6 8.6L4 6ZM6 .8V2M6 10V11.2M.8 6H2M10 6H11.2'), // the lozenge of a lure, shining
  segment: I('M1 9.5H11M2 9.5V6.5M5 9.5V6.5M8 9.5V3.5M11 9.5V6.5'), // the gauge's ticks, every third tall
  hunter: I('M1 3.5L2.8 8L4.6 3.5L6.4 8L8.2 3.5L10 8L11.4 3.5'), // a row of teeth
};
const iconOf = (term, word) => (term === 'dash' && /^ram/i.test(word) ? ICON.ram : ICON[term]);

// QUIET's engravings: each a small thing of the game, drawn in a 16-unit box as the shell signs are drawn in their 22 (an outline 1.1 wide,
// engraved lines 0.75 at 85%, round ends; no fill), shown about 1.1em, so at the list's 15 px they stand at the signs' own line weight.
const r1 = (v) => +v.toFixed(2);
function coilBody() { // an oarfish curled into a loop: a ribbon round a ring, the tail thin, the head round with its eye, cross-hatched by segment
  const cx = 8, cy = 8.3, R = 5, a0 = 2.6, sweep = 5.55, n = 28, out = [], inn = [], ticks = [];
  for (let i = 0; i <= n; i++) { const u = i / n, a = a0 + sweep * u, w = 0.35 + 1.25 * Math.min(1, u * 2.2); out.push([cx + (R + w) * Math.cos(a), cy + (R + w) * Math.sin(a)]); inn.push([cx + (R - w) * Math.cos(a), cy + (R - w) * Math.sin(a)]);
    if (i > 3 && i < n - 1 && i % 3 === 0) ticks.push(`M${r1(out[i][0])} ${r1(out[i][1])}L${r1(inn[i][0])} ${r1(inn[i][1])}`); }
  const ae = a0 + sweep, hx = cx + R * Math.cos(ae), hy = cy + R * Math.sin(ae), tx = -Math.sin(ae), ty = Math.cos(ae); // the head: a round snout past the last ring
  const P = (q) => `${r1(q[0])} ${r1(q[1])}`;
  const outline = `M${P(inn[0])}L${out.map(P).join('L')}Q${r1(hx + tx * 2.6 + Math.cos(ae) * 1.6)} ${r1(hy + ty * 2.6 + Math.sin(ae) * 1.6)} ${r1(hx + tx * 2.7)} ${r1(hy + ty * 2.7)}Q${r1(hx + tx * 2.6 - Math.cos(ae) * 1.6)} ${r1(hy + ty * 2.6 - Math.sin(ae) * 1.6)} ${P(inn[n])}L${inn.slice().reverse().map(P).join('L')}Z`;
  return [outline, ticks.join(''), `<circle cx="${r1(hx + tx * 1.3 + Math.cos(ae) * 0.55)}" cy="${r1(hy + ty * 1.3 + Math.sin(ae) * 0.55)}" r=".75"/>`];
}
// [outline, engraved lines, extra (dots of ink: an eye)]
export const ENGRAVING = {
  dash: ['M5.2 4.4C9.6 4.1 13.2 5.5 15.3 8C13.2 10.5 9.6 11.9 5.2 11.6Q6.6 8 5.2 4.4Z', 'M8.4 4.6Q9.6 8 8.4 11.4M.8 6H3.6M.4 8H3.2M.8 10H3.6', '<circle cx="11.9" cy="7.2" r=".8"/>'], // a fish's head darting, the water streaming off it
  stamina: ['M11.6 9.6A4.6 4.6 0 1 1 2.4 9.6A4.6 4.6 0 1 1 11.6 9.6ZM15.3 4.2A1.7 1.7 0 1 1 11.9 4.2A1.7 1.7 0 1 1 15.3 4.2ZM11.7 1.4A.95 .95 0 1 1 9.8 1.4A.95 .95 0 1 1 11.7 1.4Z', 'M4.4 8.6Q4.8 6.4 7 5.8M8.6 13.4L10.6 11.4M6.6 13.9L10.3 10.2'], // a breath: a bubble and two rising, the big one lit and hatched on its shade
  loop: coilBody(),
  bait: ['M2.6 5.4L9.4 6.9L14.6 3.2L13.2 8L14.6 12.8L9.4 9.1L2.6 10.6Z', 'M2.6 5.4Q1.2 8 2.6 10.6M3.9 5.8Q2.6 8 3.9 10.3M10.4 8L13.6 4.6M10.4 8L13.6 11.4M5.6 7.2L5.6 9.1M7.4 7.5L7.4 8.8'], // the cut tail: its fin spread, the cut face at the left
  light: ['M14.8 8.8A2.4 2.4 0 1 1 10 8.8A2.4 2.4 0 1 1 14.8 8.8Z', 'M1.6 15.4Q2.4 3.4 9.6 3.1Q12.6 3 12.4 6.4M11.2 9.9L13.6 7.6M12 10.8L14.3 8.6M5.6 9.4L4.2 8.6M6.6 12.8L5 13.2M8.8 13.6L8.2 15.2', ''], // the lure on its stalk, shining
  segment: ['M2.8 9H13.2Q14.6 11.5 13.2 14H2.8Q1.4 11.5 2.8 9Z', 'M3.4 9L4 3.4L12.6 5.2V9M6 9V3.9M8.6 9V4.4M11.2 9V4.9M13.2 9Q11.8 11.5 13.2 14M4.6 12.6H11.4M5.6 13.4H10.4'], // one segment of the body, standing its fin
  hunter: ['M15 8.6L1.4 3.4Q6 1.6 15 8.6ZM15 8.6L1.4 13.6Q6 15.4 15 8.6Z', 'M3 3.4L3.8 5.4L4.8 3M6.4 3.6L7 5.6L7.9 4M9.4 5L9.8 6.6L10.6 5.6M3 13.6L3.8 11.6L4.8 14M6.4 13.4L7 11.4L7.9 13M9.4 12.2L9.8 10.6L10.6 11.5'], // an open jaw: the upper and lower bones from the hinge, teeth along each
};
const E = (term) => { const [o, l, x] = ENGRAVING[term]; return `<svg class="kw-i kw-e" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="${o}" fill="none" fill-rule="evenodd" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/><path d="${l}" fill="none" stroke="currentColor" stroke-width=".75" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>${x ? `<g fill="currentColor">${x}</g>` : ''}</svg>`; };

const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a convenience only */ } } };
const MODES = ['quiet', 'full', 'off'];
const readMode = () => { const v = store.get('oarfish.marks', 'quiet'); return v === false || v === 'off' ? 'off' : v === 'full' ? 'full' : 'quiet'; }; // (true or 'on' from before: quiet)
export const marks = {
  mode: readMode(),
  get on() { return this.mode !== 'off'; },
  set(v) { if (v === true) v = 'quiet'; if (v === false) v = 'off'; if (!MODES.includes(v)) return this.mode; this.mode = v; store.set('oarfish.marks', v); classes(); return v; },
  next() { return this.set(MODES[(MODES.indexOf(this.mode) + 1) % MODES.length]); },
  name() { return this.mode; },
};
// QUIET's two open choices, tried on the sheet (tools/marks_sheet.mjs): the marked word heavier ('bold') or in small caps ('caps'); and whether
// the hunters' word keeps the warning red. Decided: see MARKS below.
export const MARKS = { face: 'bold', red: false };
function classes() { if (typeof document === 'undefined') return; const h = document.documentElement.classList; h.toggle('kw-off', marks.mode === 'off'); h.toggle('kw-quiet', marks.mode === 'quiet'); h.toggle('kw-caps', MARKS.face === 'caps'); h.toggle('kw-red', !!MARKS.red); }
export const setMarksTry = (o) => { Object.assign(MARKS, o); classes(); }; // (for the sheet)

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const FORMS = new Map(); for (const [term, k] of Object.entries(KEYWORDS)) for (const f of k.forms) FORMS.set(f.toLowerCase(), term);
const WORD = new RegExp(`(?<![\\p{L}\\p{N}'’-])(${[...FORMS.keys()].sort((a, b) => b.length - a.length).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}'’-])`, 'giu');
const AMOUNT = /(?<![\p{L}\p{N}])([+−-]?\d+(?:\.\d+)?(?:%|×)?|a third|a half|twice)(?![\p{L}\p{N}])/giu;

// a plain sentence to markup. Text only: escaped before anything is added, so a term table entry or a sentence holding < or & stays text.
// The marks are always made; the switch shows them full, quiet or not at all by a class on the page (html.kw-quiet, html.kw-off), so it is live.
// `o`: false gives the escaped sentence only (as `force` did); or { seen, label, once }:
//   seen   a Set kept across a list (Shells worn, the dishes, the stall, Said this dive): a term quiet-marked once in the list is not again
//   label  the line's own label (a card's title, a shell's name): a term it says is not marked
//   once   one quiet mark in the whole text (a card), not one a line
export const termsIn = (s) => new Set([...String(s ?? '').matchAll(WORD)].map((m) => FORMS.get(m[1].toLowerCase())));
export function mark(text, o) {
  const on = o !== false, plain = String(text ?? ''), opt = o && typeof o === 'object' ? o : {};
  if (!on) return esc(plain);
  const used = opt.seen || new Set(), said = termsIn(opt.label); let picked = 0;
  return plain.split('\n').map((line) => {
    const seen = new Set(), out = []; let last = 0, q = false;
    const hits = [];
    for (const m of line.matchAll(WORD)) { const term = FORMS.get(m[1].toLowerCase()); if (seen.has(term)) continue; seen.add(term);
      const pick = !q && !(opt.once && picked) && !used.has(term) && !said.has(term); if (pick) { q = true; picked++; used.add(term); }
      hits.push({ at: m.index, len: m[1].length, html: (w) => `<span class="kw kw-${term}${pick ? ' kw-q' : ''}">${iconOf(term, w)}${pick ? E(term) : ''}${esc(w)}</span>` }); }
    for (const m of line.matchAll(AMOUNT)) if (!hits.some((h) => m.index < h.at + h.len && h.at < m.index + m[1].length)) hits.push({ at: m.index, len: m[1].length, html: (w) => `<span class="kw-n">${esc(w)}</span>` });
    hits.sort((a, b) => a.at - b.at);
    for (const h of hits) { out.push(esc(line.slice(last, h.at)), h.html(line.slice(h.at, h.at + h.len))); last = h.at + h.len; }
    out.push(esc(line.slice(last)));
    return out.join('');
  }).join('\n');
}
// the markup's text, for the checks: what a reader without colour or icons reads
export const unmark = (html) => { const d = document.createElement('div'); d.innerHTML = html; return d.textContent; };

// the styles: on paper the ink tone, on the old glass card the pale one; the icon sits on the baseline, about 0.9em, in the term's colour
const INK = '#3b3026', RED = '#a3233d', PALE_RED = '#ffd6dd';
const CSS = `
@font-face { font-family: "Marks Fell SC"; src: url(title/fonts/fell-sc.woff2) format("woff2"); font-display: swap; }
.kw { font-weight: 700; white-space: nowrap; color: var(--kw); } /* (spans, not b: the cards style their own b and em) */
.kw .kw-i { display: inline-block; width: .9em; height: .9em; margin: 0 .18em 0 .04em; vertical-align: -.08em; fill: none; stroke: currentColor; stroke-width: 1.25; stroke-linejoin: round; stroke-linecap: round; }
.kw-n { font-weight: 700; }
.kw .kw-i.kw-e { display: none; } /* (the engraving is QUIET's only) */
${Object.entries(KEYWORDS).map(([t, k]) => `.kw-${t} { --kw: ${k.ink}; } .kw-pale .kw-${t}, #stage:not(.hb) #toast .kw-${t} { --kw: ${k.pale}; }`).join('\n')}
html.kw-off .kw { color: inherit; font-weight: inherit; } html.kw-off .kw .kw-i { display: none; } html.kw-off .kw-n { font-weight: inherit; }
/* QUIET: no hue; the one mark a line in the page's ink (on paper: the leaf, the shell label, the book card), a weight heavier, its engraving
   before it; on the glass card the card's own light ink. Everything else plain; amounts in ink at the text's weight */
html.kw-quiet .kw { color: inherit; font-weight: inherit; white-space: normal; }
html.kw-quiet .kw .kw-i { display: none; }
html.kw-quiet .kw-n { font-weight: inherit; color: var(--kw-ink, inherit); }
html.kw-quiet .kw.kw-q { color: var(--kw-ink, inherit); font-weight: 700; white-space: nowrap; }
html.kw-quiet.kw-caps .kw.kw-q { font-weight: 400; font-family: "IM Fell English SC", "Marks Fell SC", serif; font-size: 1.06em; letter-spacing: .03em; line-height: 1; }
html.kw-quiet .kw.kw-q .kw-i.kw-e { display: inline-block; width: 1.12em; height: 1.12em; margin: 0 .2em 0 .02em; vertical-align: -.2em; }
html.kw-quiet.kw-red .kw.kw-q.kw-hunter { --kw-ink: ${RED}; } html.kw-quiet.kw-red #stage:not(.hb) #toast .kw.kw-q.kw-hunter { --kw-ink: ${PALE_RED}; }
#pause .leaf, #specimen, #stage.hb #toast, .kw-paper { --kw-ink: ${INK}; }
`;
export function installKeywords() {
  if (typeof document === 'undefined' || document.getElementById('kw-style')) return;
  const st = document.createElement('style'); st.id = 'kw-style'; st.textContent = CSS; document.head.appendChild(st);
  classes();
}
