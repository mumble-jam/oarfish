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
//
// On a phone (not a tablet, not a desktop's touch screen: touch.js's test, handed in as `phone`) the phone is a demo, not the place to play (the
// owner, 4 Dec: 'i'd prefer to have a phone demo … so the person can be motivated to try on the desktop'). The note says so in one more sentence
// (`phone`) and has a third button, "Send it to my computer" (`send`): the device's share sheet with the game's plain address (no ?query, no #)
// and a short title; where there is no share sheet the address is copied and the button says "Link copied". The end card on a phone has the same
// action as a quiet button under the others (made here, `endSend`); "Dive again" keeps its place and its one key.
export const EARLY = {
  line: 'Early access · things may break', // the front page's standing line (title.js)
  title: 'An early look',
  body: 'Oarfish is in early access. Things may break, change between visits, or not explain themselves well. If something goes wrong or feels unclear, tell me: Leave feedback is in the pause menu.',
  dive: 'Dive', feedback: 'Leave feedback',
  // on a phone only:
  phone: 'This is a taste on a phone. The dive is at its best on a computer, with a keyboard or a controller.',
  send: 'Send it to my computer', copied: 'Link copied', shareTitle: 'Oarfish dive',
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
/* a phone: the note's third button; on its side the note is wider and tighter, so three buttons sit in one row */
#pause .early-note .ea-phone { display: none; }
#pause .early-note.phone .ea-phone { display: block; }
#pause .early-note.phone button.send { flex-grow: 1.35; }
#pause .early-note.phone button { min-height: 44px; } /* a thumb's target (Apple: 44 pt) */
@media (max-height: 520px) and (min-width: 560px) {
  html.phone #pause.early { padding: max(10px, env(safe-area-inset-top, 0px)) max(16px, env(safe-area-inset-right, 0px)) max(10px, env(safe-area-inset-bottom, 0px)) max(16px, env(safe-area-inset-left, 0px)); }
  #pause .early-note.phone { width: min(620px, 100%); gap: 9px; padding: 20px 30px 18px; }
  #pause .early-note.phone h2 { font-size: 20px; margin-bottom: 0; }
  #pause .early-note.phone p { font-size: 15px; line-height: 1.38; }
  #pause .early-note.phone button { padding: 10px 10px; letter-spacing: 0.12em; font-size: 13.5px; }
}
/* the end card's quiet row on a phone: Leave feedback, Front page and Send it to my computer side by side, under Dive again */
#end .end-more { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 10px; }
@media (max-height: 520px) { html.phone #end .in { gap: 8px; } html.phone #end h2 { font-size: 28px; } html.phone #end p { font-size: 15px; } html.phone #end button { margin-top: 2px; } }
`;

// hooks (main.js): setPaused(on), paused(), feedback() (opens the sheet), noting() (the sheet is open), card(on) (takes the band's title card
// down / shows it again from its start), unlock() (the band's sound, from a key), fullKey(code) and fullscreen() (F still works)
export function createEarly(h) {
  const q = new URLSearchParams(location.search).get('early');
  const seen = () => { try { return !!localStorage.getItem(EARLY.store); } catch { return false; } };
  const pause = document.getElementById('pause');
  const style = document.createElement('style'); style.id = 'early-style'; style.textContent = CSS; document.head.append(style);
  const el = document.createElement('div'); el.className = 'early-note'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-labelledby', 'early-title');
  el.innerHTML = '<h2 id="early-title"></h2><p></p><p class="ea-phone"></p><div class="ea-row"><button type="button" data-early="feedback"></button>'
    + (h.phone ? '<button type="button" class="send" data-early="send"></button>' : '') + '<button type="button" class="main" data-early="dive"></button></div>';
  el.querySelector('h2').textContent = EARLY.title; el.querySelector('p').textContent = EARLY.body; el.querySelector('.ea-phone').textContent = EARLY.phone;
  el.classList.toggle('phone', !!h.phone);
  // in the order the keys walk them: Dive first (the default), then Leave feedback, then (a phone) Send it to my computer
  const btn = [el.querySelector('[data-early="dive"]'), el.querySelector('[data-early="feedback"]'), el.querySelector('[data-early="send"]')].filter(Boolean);
  btn[0].textContent = EARLY.dive; btn[1].textContent = EARLY.feedback; if (btn[2]) btn[2].textContent = EARLY.send;
  pause.append(el);
  if (h.phone) endSend();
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
    at(i) { at = (i + btn.length) % btn.length; if (open && !h.noting()) btn[at].focus({ preventScroll: true }); },
    focus() { N.at(at); },
    press(i = at) { if (!open || h.noting()) return; if (i === 0) N.dive(); else if (i === 2) { at = 2; sendLink(btn[2]); } else { at = 1; h.feedback(); } },
    send: () => sendLink(btn[2] || null), // (for the checks)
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
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Tab', 'Home', 'End'].includes(k)) { e.preventDefault(); N.at(k === 'Home' ? 0 : k === 'End' ? btn.length - 1 : at + (k === 'ArrowLeft' || k === 'ArrowUp' || (k === 'Tab' && e.shiftKey) ? -1 : 1)); }
    else if ((k === 'Enter' || k === ' ') && !e.repeat) { e.preventDefault(); N.press(at); }
    else if (k === 'Escape' && !e.repeat) { e.preventDefault(); N.dive(); }
  }, { capture: true });
  return N;
}

// the game's plain address: what a visitor's own entry added (?title=0, ?early=…, a #place) is left off
export const plainAddress = () => `${location.origin}${location.pathname}`;
// "Send it to my computer": the share sheet where there is one (navigator.share, called straight from the tap, which it needs), and where there is
// none, or it fails for a reason other than the visitor closing it, the address copied and the button saying so for a moment.
// Returns 'shared' | 'closed' | 'copied' | 'failed' (and window.__sent keeps the last, for the checks).
export async function sendLink(button) {
  const url = plainAddress(), done = (how) => { window.__sent = { how, url }; return how; };
  if (typeof navigator.share === 'function') {
    try { await navigator.share({ title: EARLY.shareTitle, url }); return done('shared'); } catch (e) { if (e?.name === 'AbortError') return done('closed'); }
  }
  let ok = false;
  try { await navigator.clipboard.writeText(url); ok = true; } catch { /* no clipboard: the old way */ }
  if (!ok) try { const t = document.createElement('textarea'); t.value = url; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;left:0;top:0'; document.body.append(t); t.select(); ok = document.execCommand('copy'); t.remove(); } catch { ok = false; }
  if (button) { const was = button.dataset.word || button.textContent; button.dataset.word = was; button.textContent = ok ? EARLY.copied : url; clearTimeout(button._back); button._back = setTimeout(() => { button.textContent = was; }, ok ? 2600 : 6000); }
  return done(ok ? 'copied' : 'failed');
}
// the end card on a phone: the same action, quiet, under the others (Dive again keeps its place, its focus and its one key)
function endSend() {
  const end = document.querySelector('#end .in'), again = document.getElementById('btn-again'); if (!end || !again || document.getElementById('btn-send-end')) return;
  const row = document.createElement('div'); row.className = 'end-more'; again.after(row);
  // the quiet buttons go in one row (title.js puts its "Front page" right after "Leave feedback", whenever it is made: in the row either way)
  for (const b of [...end.querySelectorAll(':scope > button.quiet')]) row.append(b);
  const send = document.createElement('button'); send.type = 'button'; send.className = 'quiet'; send.id = 'btn-send-end'; send.textContent = EARLY.send;
  row.append(send); send.addEventListener('click', () => sendLink(send));
}
