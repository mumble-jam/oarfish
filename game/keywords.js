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
// Its own switch: `Marked words: on / off` on the Workbench (localStorage 'oarfish.marks'), on by default.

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

const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem(k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* a convenience only */ } } };
export const marks = {
  on: store.get('oarfish.marks', true) !== false,
  set(v) { this.on = !!v; store.set('oarfish.marks', this.on); document.documentElement.classList.toggle('kw-off', !this.on); return this.on; },
  next() { return this.set(!this.on); },
  name() { return this.on ? 'on' : 'off'; },
};

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const FORMS = new Map(); for (const [term, k] of Object.entries(KEYWORDS)) for (const f of k.forms) FORMS.set(f.toLowerCase(), term);
const WORD = new RegExp(`(?<![\\p{L}\\p{N}'’-])(${[...FORMS.keys()].sort((a, b) => b.length - a.length).map((f) => f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})(?![\\p{L}\\p{N}'’-])`, 'giu');
const AMOUNT = /(?<![\p{L}\p{N}])([+−-]?\d+(?:\.\d+)?(?:%|×)?|a third|a half|twice)(?![\p{L}\p{N}])/giu;

// a plain sentence to markup. Text only: escaped before anything is added, so a term table entry or a sentence holding < or & stays text.
// The marks are always made; `Marked words: off` hides them by a class on the page (html.kw-off), so the switch is live. `force` false: the escaped sentence only.
export function mark(text, force) {
  const on = force ?? true, plain = String(text ?? '');
  if (!on) return esc(plain);
  return plain.split('\n').map((line) => {
    const seen = new Set(), out = []; let last = 0;
    const hits = [];
    for (const m of line.matchAll(WORD)) { const term = FORMS.get(m[1].toLowerCase()); if (seen.has(term)) continue; seen.add(term); hits.push({ at: m.index, len: m[1].length, html: (w) => `<span class="kw kw-${term}">${iconOf(term, w)}${esc(w)}</span>` }); }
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
const CSS = `
.kw { font-weight: 700; white-space: nowrap; color: var(--kw); } /* (spans, not b: the cards style their own b and em) */
.kw .kw-i { display: inline-block; width: .9em; height: .9em; margin: 0 .18em 0 .04em; vertical-align: -.08em; fill: none; stroke: currentColor; stroke-width: 1.25; stroke-linejoin: round; stroke-linecap: round; }
.kw-n { font-weight: 700; }
${Object.entries(KEYWORDS).map(([t, k]) => `.kw-${t} { --kw: ${k.ink}; } .kw-pale .kw-${t}, #stage:not(.hb) #toast .kw-${t} { --kw: ${k.pale}; }`).join('\n')}
html.kw-off .kw { color: inherit; font-weight: inherit; } html.kw-off .kw .kw-i { display: none; } html.kw-off .kw-n { font-weight: inherit; }
`;
export function installKeywords() {
  if (typeof document === 'undefined' || document.getElementById('kw-style')) return;
  const st = document.createElement('style'); st.id = 'kw-style'; st.textContent = CSS; document.head.appendChild(st);
  document.documentElement.classList.toggle('kw-off', !marks.on);
}
