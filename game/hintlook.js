// The teaching hints and the message cards in the shell label's look: a trial (the owner, 4 Dec: 'let's try styling onboarding hints (including
// those toasters) like we've styled hints for the shells at octopus'). The shell label (specimen.js) and This dive's shell table (leaf.js) are
// printed entries of the book: warm paper (menu/paper.jpg) with a hairline double frame, ink #3b3026 and a quieter ink #665848, the name in the
// plate's small caps (IM Fell English SC) spaced out, the shell's sign as a small engraving at its head, a dot leader across to what is on the
// right, a hairline rule, then the words in Old Standard; it fades in over 0.18 s and does not move.
// `book` dresses the same two things that way, and only those, with nothing moved from where it stands (each device keeps its places, touch.js):
//   the message card (#toast, what tell() and say() show): the paper entry; at its head a sign for its kind (a shell's own engraving, a lozenge of
//     ink for a lesson, a red one for a warning, an open one for a note), the title in small caps, a dot leader, the kicker on the right in
//     italic ('1 of 2', 'A shell'), the hairline rule, the words; no countdown (the toasts pass: `cardTimer`, below, brings back the hairline
//     of ink along the foot that showed the time left, to compare). A card with no title and no
//     kicker is the sign and the words alone.
//   the key chip (#prompt, over the fish or the thing): a paper slip, the keys as small engraved caps in a ruled box, the verb in italic, lifted
//     off the point it is about and joined to it by a dotted leader ending in a lozenge on the point.
// `glass` is the look before it. One switch on the Workbench, `Hint look: book / glass`, kept in localStorage 'oarfish.hintlook'; book by default.
// Its styles are its own (injected once, below): index.html is not touched.
import { SHELL_SIGN, shellMarks } from './leaf.js';
import { SHELLS } from './shells.js';

export const HINTLOOK = {
  looks: ['book', 'glass'], names: { book: 'book', glass: 'glass' },
  lift: 18, // px: how far the key chip stands off the point it is about (its leader's length)
};
const KEY = 'oarfish.hintlook';
const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return HINTLOOK.looks.includes(v) ? v : HINTLOOK.looks[0]; } catch { return HINTLOOK.looks[0]; } };
const INK = '#3b3026', QUIET = '#665848', PAPER = '#f3eedb', RED = '#a3233d';

export const hintLook = {
  look: read(),
  set(v) { if (!HINTLOOK.looks.includes(v)) return this.look; this.look = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* a convenience only */ } apply(); return v; },
  next() { return this.set(HINTLOOK.looks[(HINTLOOK.looks.indexOf(this.look) + 1) % HINTLOOK.looks.length]); },
  name() { return HINTLOOK.names[this.look]; },
  get book() { return this.look === 'book'; },
};
function apply() { const st = document.getElementById('stage'); if (st) { st.classList.toggle('hb', hintLook.book); st.classList.toggle('ct', cardTimer.look === 'hairline'); } }
// the countdown on a timed card (the toasts pass, 4 Dec; the owner: 'it feels like a ticking bomb with this timer progress bar pattern'): hidden by
// default; the Workbench's `Card timer: hidden / hairline` shows the old hairline again, on timed cards only, in both looks. Kept in 'oarfish.cardtimer'
const CT = 'oarfish.cardtimer', CT_LOOKS = ['hidden', 'hairline'];
export const cardTimer = {
  look: (() => { try { const v = JSON.parse(localStorage.getItem(CT)); return CT_LOOKS.includes(v) ? v : CT_LOOKS[0]; } catch { return CT_LOOKS[0]; } })(),
  set(v) { if (!CT_LOOKS.includes(v)) return this.look; this.look = v; try { localStorage.setItem(CT, JSON.stringify(v)); } catch { /* a convenience only */ } apply(); return v; },
  next() { return this.set(CT_LOOKS[(CT_LOOKS.indexOf(this.look) + 1) % CT_LOOKS.length]); },
  name() { return this.look; },
};

// the sign at a card's head: for a shell its engraving (the label's), otherwise a lozenge by kind
export function cardSign(kind, type) {
  if (kind === 'shell' && type && SHELL_SIGN[type]) return `<svg viewBox="-1 -1 24 26" aria-hidden="true">${shellMarks(type, SHELLS[type]?.colour || '#e9dfc0')}</svg>`;
  const fill = kind === 'warn' ? RED : kind === 'note' ? 'none' : INK, stroke = kind === 'warn' ? RED : kind === 'note' ? QUIET : INK;
  return `<svg viewBox="-1 -1 24 26" aria-hidden="true"><path d="M11 5L16 12.5L11 20L6 12.5Z" fill="${fill}" stroke="${stroke}" stroke-width="1.3" stroke-linejoin="round"/></svg>`;
}
export const shellTypeOf = (name) => Object.keys(SHELLS).find((k) => SHELLS[k].name === name) || null;

const CSS = `
#toast .mark svg { display: none; }
#stage.hb #toast { background: ${PAPER} url(menu/paper.jpg) 18% 40% / 420% auto; color: ${INK}; border: 0; border-radius: 1px; -webkit-backdrop-filter: none; backdrop-filter: none;
  box-shadow: 0 0 0 1px rgba(59, 48, 38, 0.55), 0 0 0 3px ${PAPER}, 0 0 0 3.6px rgba(59, 48, 38, 0.35), 0 10px 26px rgba(2, 16, 24, 0.45), 0 2px 6px rgba(2, 16, 24, 0.35);
  padding: 8px 14px 10px 10px; gap: 9px; transition: opacity 180ms ease-out, transform 180ms ease-out; overflow: visible; }
#stage.hb #toast .mark { width: 22px; height: 24px; background: none; border-radius: 0; align-self: start; margin-top: 1px; }
#stage.hb #toast .mark svg { display: block; width: 22px; height: 24px; }
#stage.hb #toast .txt { display: grid; grid-template-columns: auto minmax(18px, 1fr) auto; grid-template-areas: "title lead kick" "rule rule rule" "hint hint hint"; align-items: baseline; }
#stage.hb #toast .txt::before { content: ''; grid-area: lead; align-self: end; height: 5px; margin: 0 7px 5px; opacity: 0.7; background: radial-gradient(circle, ${INK} 0 1px, transparent 1.35px) 0 100% / 8px 5px repeat-x; }
#stage.hb #toast .txt::after { content: ''; grid-area: rule; height: 0; border-top: 0.75px solid ${INK}; opacity: 0.8; margin: 5px 0 5px; }
#stage.hb #toast #toast-title { grid-area: title; margin: 0; font: 400 16px/1.15 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.1em; color: ${INK}; }
#stage.hb #toast #toast-kick { grid-area: kick; margin: 0; font: italic 400 12.5px/1.15 "Old Standard TT", Georgia, serif; letter-spacing: 0; color: ${QUIET}; text-align: right; white-space: nowrap; }
#stage.hb #toast #hint { grid-area: hint; font: 400 13.5px/1.38 "Old Standard TT", "Bodoni 72", Didot, "Times New Roman", serif; color: ${INK}; }
#stage.hb #toast.note #hint { font-size: 13px; color: ${INK}; }
#stage.hb #toast.warn #toast-title { color: ${RED}; }
#stage.hb #toast.bare .txt { display: block; } #stage.hb #toast.bare .txt::before, #stage.hb #toast.bare .txt::after { display: none; }
#stage.hb #toast.bare .mark { height: 18px; } #stage.hb #toast.bare .mark svg { height: 18px; }
#stage.hb #toast.bare #hint { padding-top: 1px; }
#stage.hb #toast .time { left: 10px; right: 10px; bottom: 3px; height: 0; border-top: 1px solid ${INK}; background: none; opacity: 0.45; }
#stage.hb #prompt .in { transform: translate(-50%, calc(-100% - ${HINTLOOK.lift}px)); color: ${INK}; background: ${PAPER} url(menu/paper.jpg) 30% 60% / 420% auto; border-radius: 1px; padding: 4px 10px 4px 5px; gap: 4px;
  box-shadow: 0 0 0 1px rgba(59, 48, 38, 0.55), 0 0 0 2.5px ${PAPER}, 0 0 0 3.1px rgba(59, 48, 38, 0.35), 0 6px 16px rgba(2, 16, 24, 0.4); font: italic 400 14px/1 "Old Standard TT", Georgia, serif; }
#stage.hb #prompt .in::after { content: ''; position: absolute; left: 50%; top: calc(100% + 4px); width: 1.4px; height: ${HINTLOOK.lift - 7}px; transform: translateX(-50%); background: radial-gradient(circle, ${PAPER} 0 0.9px, transparent 1.2px) 50% 0 / 1.4px 3.5px repeat-y; filter: drop-shadow(0 0 1px rgba(2, 16, 24, 0.9)); }
#stage.hb #prompt .in::before { content: ''; position: absolute; left: 50%; top: calc(100% + ${HINTLOOK.lift - 4}px); width: 6px; height: 7px; transform: translateX(-50%); background: ${PAPER}; clip-path: polygon(50% 0, 100% 50%, 50% 100%, 0 50%); filter: drop-shadow(0 0 1px rgba(2, 16, 24, 0.9)); }
#stage.hb #prompt kbd { font: 400 11.5px/1 var(--font-caps, "IM Fell English SC", Georgia, serif); letter-spacing: 0.06em; min-width: 19px; padding: 3px 5px 2px; border-radius: 1px; color: ${INK}; background: transparent; border: 0.75px solid ${INK}; box-shadow: 0 1.2px 0 ${INK}; }
#stage.hb #prompt .in span { margin-left: 4px; }
#stage.hb #prompt .in i { color: ${QUIET}; }
#stage:not(.ct) #toast .time, #stage #toast.held .time { display: none; }
#stage #toast.on { pointer-events: auto; touch-action: manipulation; -webkit-user-select: none; user-select: none; }
#stage #toast:not(.on), #stage.hb #toast:not(.on) { transition-duration: 400ms; }
@media (prefers-reduced-motion: reduce) { #stage.hb #toast { transition: none; } }
`;
export function installHintLook() {
  if (!document.getElementById('hintlook-style')) { const st = document.createElement('style'); st.id = 'hintlook-style'; st.textContent = CSS; document.head.appendChild(st); }
  apply();
}
