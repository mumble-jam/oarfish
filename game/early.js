// Early access (the owner, 2 Dec): the small standing line on the front page and the note shown once, at the start of a visitor's first
// dive in this browser. Every word of both is here, and nowhere else (title.js reads the line from here).
//
// The note belongs to the dive's start, whichever way the visitor came (the owner, 2 Dec 13:51: the agency's site links straight into a
// dive with ?title=0): after Dive on the front page, as the page lifts off the dive (title.js `release`), or as the page opens straight into a
// dive (?title=0, a # link; for a #library link, when the library is closed into the dive). While it shows the dive is held exactly as the
// pause menu holds it (it IS paused: nothing bites, the clock and the teaching lines wait, the band is ducked as in the pause), with this
// sheet in place of the leaf; the band's title card is taken down and shown again, from its start, once the dive goes on.
// Dive (the default, in focus: Enter, Space, a click or tap, the controller's Cross or Options) lets the dive go on; Esc and Circle do the
// same. Leave feedback opens the feedback sheet over it, and closing that brings the note back with Dive in focus. A key or a click on the
// note is a touch the browser counts, so on a ?title=0 visit it also starts the sound (main.js's own click listener, and `unlock` here for keys).
// Remembered in localStorage the moment it shows. Under automation (navigator.webdriver) it never shows unless ?early=1; ?early=0 never.
export const EARLY = {
  line: 'Early access · things may break', // the front page's standing line (title.js)
  title: 'An early look',
  body: 'Oarfish is in early access. Things may break, change between visits, or not explain themselves well. If something goes wrong or feels unclear, tell me: Leave feedback is in the pause menu.',
  dive: 'Dive', feedback: 'Leave feedback',
  store: 'oarfish.early', // localStorage: set when the note has been shown, so it never shows again in this browser
};

const CSS = `
#pause > .early-note { display: none; }
#pause.early { z-index: 8; padding: 16px; overflow-y: auto; place-items: safe center; place-content: normal; }
#pause.early > .leaf, #pause.early > .in:not(.note) { display: none; }
#pause.early:not(.noting) > .early-note { display: flex; }
#pause .early-note { width: min(460px, 100%); box-sizing: border-box; flex-direction: column; gap: 14px; padding: 34px 40px 30px; border-radius: 2px; color: #3b3026; text-align: left; user-select: text; -webkit-user-select: text;
  background: #f3eedb url(menu/paper.jpg) 0 0 / 212% 100% no-repeat; box-shadow: 0 34px 90px rgba(2, 16, 24, 0.6), 0 3px 10px rgba(2, 16, 24, 0.4); }
#pause .early-note h2 { margin: 0 0 4px; padding-left: 0.18em; text-align: center; font: 700 24px/1.1 "Old Standard TT", "Bodoni 72", Didot, "Times New Roman", serif; letter-spacing: 0.18em; text-transform: uppercase; color: #3b3026; }
#pause .early-note p { margin: 0; font: italic 400 16px/1.45 "Old Standard TT", "Bodoni 72", Didot, "Times New Roman", serif; color: #665848; }
#pause .early-note .ea-row { display: flex; gap: 8px; margin-top: 4px; }
#pause .early-note button { all: unset; box-sizing: border-box; flex: 1 1 0; padding: 10px 14px; border: 1px solid #3b3026; border-radius: 2px; text-align: center; cursor: pointer; font: 400 14px/1.2 "IM Fell English SC", "IM Fell English", Georgia, serif; letter-spacing: 0.2em; color: #3b3026; background: transparent; touch-action: manipulation; }
#pause .early-note button.main { background: #3b3026; color: #f3eedb; }
#pause .early-note button:focus-visible { outline: 2px solid #3b3026; outline-offset: 2px; }
@media (max-width: 420px) { #pause .early-note { padding: 26px 24px 22px; } #pause .early-note .ea-row { flex-direction: column-reverse; } }
`;

// hooks (main.js): setPaused(on), paused(), feedback() (opens the sheet), noting() (the sheet is open), card(on) (takes the band's title card
// down / shows it again from its start), unlock() (the band's sound, from a key), fullKey(code) and fullscreen() (F still works)
export function createEarly(h) {
  const q = new URLSearchParams(location.search).get('early');
  const seen = () => { try { return !!localStorage.getItem(EARLY.store); } catch { return false; } };
  const pause = document.getElementById('pause');
  const style = document.createElement('style'); style.id = 'early-style'; style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div'); el.className = 'early-note'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'early-title');
  el.innerHTML = '<h2 id="early-title"></h2><p></p><div class="ea-row"><button type="button" data-early="feedback"></button><button type="button" class="main" data-early="dive"></button></div>';
  el.querySelector('h2').textContent = EARLY.title; el.querySelector('p').textContent = EARLY.body;
  const btn = [el.querySelector('[data-early="dive"]'), el.querySelector('[data-early="feedback"]')];
  btn[0].textContent = EARLY.dive; btn[1].textContent = EARLY.feedback;
  pause.append(el);
  let open = false, at = 0, pending = false;
  function snapPad() { N.blocked = new Set(); try { for (const g of navigator.getGamepads?.() || []) if (g && g.connected) g.buttons.forEach((b, i) => { if (b?.pressed) N.blocked.add(i); }); } catch { /* no controllers in this view */ } }
  const N = {
    el, EARLY,
    blocked: new Set(), // a controller's buttons that were already down when the note showed: each is read again only once it has been let go (the press that dived is not also a press here)
    get open() { return open; },
    get pending() { return pending; },
    get cur() { return at; },
    wanted: () => q !== '0' && (q === '1' || !navigator.webdriver) && !seen(),
    show() {
      if (open) return true;
      pending = false; open = true; snapPad();
      pause.classList.add('early'); // (before the pause: the leaf never sees itself opened, so it makes no sound and keeps its dials)
      h.setPaused(true); h.card(false);
      try { localStorage.setItem(EARLY.store, new Date().toISOString().slice(0, 10)); } catch { /* storage refused: shown again next time */ }
      N.at(0);
      return true;
    },
    // the dive's start: shown if it is wanted (the front page's release, or the page opened straight into a dive); held over until the library closes
    start({ library = false } = {}) { if (!N.wanted()) return false; if (library) { pending = true; return false; } return N.show(); },
    at(i) { at = (i + 2) % 2; if (open && !h.noting()) btn[at].focus({ preventScroll: true }); },
    focus() { N.at(at); },
    press(i = at) { if (!open || h.noting()) return; if (i === 0) N.dive(); else { at = 1; h.feedback(); } },
    dive() {
      if (!open) return;
      open = false;
      h.setPaused(false); pause.classList.remove('early'); // (the pause first: the leaf, still not open, makes no sound)
      h.card(true);
    },
  };
  btn.forEach((b, i) => {
    b.addEventListener('click', () => N.press(i));
    b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') at = i; });
    b.addEventListener('focus', () => { at = i; });
  });
  // back from the feedback sheet: the note again, Dive one press away (and a controller's Circle that closed the sheet is not also a press here)
  new MutationObserver(() => { if (open && !h.noting() && !el.contains(document.activeElement)) { snapPad(); N.at(0); } }).observe(pause, { attributes: true, attributeFilter: ['class'] });
  // keys: before the game's own (same window, capture), so Esc or P cannot resume the dive under the note
  addEventListener('keydown', (e) => {
    if (!open || h.noting()) return;
    e.stopImmediatePropagation();
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    h.unlock(); // a key is a touch the browser counts: on a ?title=0 visit this is the dive's first, and the band may start
    const k = e.key;
    if (h.fullKey(e.code)) { e.preventDefault(); if (!e.repeat) h.fullscreen(); return; }
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Home', 'End'].includes(k)) { e.preventDefault(); N.at(k === 'Home' ? 0 : k === 'End' ? 1 : at + 1); }
    else if ((k === 'Enter' || k === ' ') && !e.repeat) { e.preventDefault(); N.press(at); }
    else if (k === 'Escape' && !e.repeat) { e.preventDefault(); N.dive(); }
  }, { capture: true });
  return N;
}
