// The feedback sheet's sending (the owner, 2 Dec: notes that reach him by email, through Web3Forms, a form-to-email service for a
// static site: https://web3forms.com, a POST to its address with an access key, which is public by design; the free plan takes 250
// notes a month).
//
// One switch: FEEDBACK.key. Empty, the sheet is exactly as it was: the note is copied, or handed to the device's own share sheet
// (main.js, "---- feedback"), and nothing says "send". With the key, the sheet's main button is Send: the note, an email to answer
// to if the player gives one, the lines on how the dive went if their box is ticked (the very lines the box shows), the game's build
// and the page's address go to the maker; Copy and Share stay, as a quiet second way. Every word the sheet says when it sends is in
// FEEDBACK.words. Nothing here runs while the dive does: it only answers the sheet's buttons, and a send never waits on the dive.
export const FEEDBACK = {
  key: '6fcba655-1861-4452-aa16-998ad6ab3aab', // the Web3Forms access key (the owner's, 2 Dec; registered for https://mumble-jam.github.io/oarfish). Empty (''): no sending, the sheet copies and shares as before
  endpoint: 'https://api.web3forms.com/submit',
  subject: 'Oarfish dive: feedback', from: 'Oarfish dive', // the email's subject line and its sender's name
  max: 4000, // characters in a note (the box takes no more)
  gap: 30, // seconds between two notes sent
  visit: 5, // notes sent in one visit of the page
  wait: 20, // seconds before a send that has heard nothing back is given up as failed
  hold: 0.7, // seconds "Sending" is shown at the least, so a quick answer does not flash it
  words: {
    intro: 'What worked, what did not, where you got stuck: a line is plenty.', // the sheet's first line, in place of "Nothing is sent from this page…"
    email: 'Your email, if you would like an answer',
    send: 'Send', sending: 'Sending…', copy: 'Copy instead',
    sent: 'Thank you. It has reached the maker.',
    failed: 'It did not go through. Your note is still here: copy it, or try again.',
    badEmail: 'That email does not look complete. Leave it empty if you would rather not have an answer.',
    soon: (s) => `One note every half a minute, please: this one can go in ${s} s.`,
    enough: 'That is five notes from this visit, thank you. Any more can go by Copy instead.',
    line: 'Sent to the maker by email, through Web3Forms. Only what you see here is sent.',
    also: (page, build) => `With it go the page’s address (${page}) and the game’s build (${build}).`,
  },
};

// The key in force: FEEDBACK.key. A check may set window.__feedbackKey (a stand-in, or '' for the sheet with no key: tools/early_check.mjs), and
// a page driven by a test (navigator.webdriver, as the front page and the idle show go by) never uses the real key unless it is given it
// there: so no check of any suite can post to the owner's inbox, and every older check sees the sheet it was written for.
export const feedbackKey = () => {
  if (typeof window !== 'undefined' && typeof window.__feedbackKey === 'string') return window.__feedbackKey;
  if (typeof navigator !== 'undefined' && navigator.webdriver) return '';
  return FEEDBACK.key;
};

// What is sent, as Web3Forms takes it: its own fields (access_key, subject, from_name, email as the address to answer, botcheck), and
// the note's, named as they will read in the email.
export function payload({ key, note, email, facts, build, page, trap }) {
  const p = { access_key: key, subject: FEEDBACK.subject, from_name: FEEDBACK.from, message: note.slice(0, FEEDBACK.max) };
  if (email) p.email = email;
  if (facts) p['How the dive went'] = facts;
  p.Build = build; p.Page = page;
  if (trap) p.botcheck = true; // the honeypot: a person never ticks it (it is not shown); Web3Forms drops a note that has it
  return p;
}

// The sheet, given the key: an email field, a hidden honeypot, Send, Copy and Share moved to a quiet row, and the line saying what goes
// where. Made the first time the sheet opens with a key; `open()` (each time the sheet opens) puts the sheet into the one form or the other.
export function createSender({ $, ready, facts, build, page, fetch = (...a) => window.fetch(...a) }) {
  const W = FEEDBACK.words, sheet = $('note-text').closest('.note'), intro = sheet.querySelector('p'), introPlain = intro.textContent;
  const S = { state: '', sent: 0, last: -1e9, busy: false, made: false, posted: null };
  let el = null;
  function make() {
    if (el) return el;
    const field = document.createElement('label'); field.className = 'field'; field.id = 'note-email-row';
    field.innerHTML = `<span></span><input type="email" id="note-email" name="email" autocomplete="off" inputmode="email" spellcheck="false" maxlength="200">`;
    field.firstChild.textContent = W.email;
    const trap = document.createElement('input'); trap.type = 'checkbox'; trap.name = 'botcheck'; trap.id = 'note-bot'; trap.className = 'trap'; trap.tabIndex = -1; trap.setAttribute('aria-hidden', 'true');
    const send = document.createElement('button'); send.type = 'button'; send.id = 'note-send'; send.className = 'main'; send.textContent = W.send;
    const alt = document.createElement('div'); alt.className = 'row alt'; alt.id = 'note-alt';
    const line = document.createElement('p'); line.className = 'sent-by'; line.id = 'note-line';
    el = { field, email: field.querySelector('input'), trap, send, alt, line };
    send.addEventListener('click', go);
    el.email.addEventListener('input', () => { if (S.state === 'failed' || S.state === 'sent') state(''); });
    $('note-text').addEventListener('input', () => { if (S.state === 'sent') state(''); });
    return el;
  }
  function state(s) { S.state = s; if (s) sheet.dataset.state = s; else delete sheet.dataset.state; }
  const foot = () => sheet.querySelector('.row.foot'), copy = () => $('note-copy'), share = () => $('note-share');
  // the sheet in its sending form, or as it always was
  function open() {
    const on = !!feedbackKey();
    sheet.classList.toggle('post', on);
    if (S.busy) return; // (closed and opened again while a note is on its way: it is left as it is)
    state('');
    if (!on) { // as before: the first line, Copy as the main button beside Back and Share
      if (!el) return;
      intro.textContent = introPlain; copy().classList.add('main'); copy().textContent = 'Copy';
      foot().append(share(), copy());
      el.field.remove(); el.trap.remove(); el.send.remove(); el.alt.remove(); el.line.remove();
      return;
    }
    const e = make();
    intro.textContent = W.intro;
    $('note-facts').closest('label').after(e.field, e.trap);
    copy().classList.remove('main'); copy().textContent = W.copy;
    foot().append(e.send); e.alt.append(copy(), share()); foot().after(e.alt);
    e.line.textContent = `${W.line} ${W.also(page(), build())}`;
    $('note-out').after(e.line);
    e.send.textContent = W.send; e.send.removeAttribute('aria-disabled');
  }
  async function go() {
    if (S.busy) return;
    const msg = $('note-msg');
    if (!ready()) return; // an empty note: main.js says so and puts the cursor in the box
    if (el.email.value.trim() && !el.email.checkValidity()) { msg.textContent = W.badEmail; el.email.focus({ preventScroll: true }); return; }
    if (S.sent >= FEEDBACK.visit) { msg.textContent = W.enough; return; }
    const since = (performance.now() - S.last) / 1000;
    if (since < FEEDBACK.gap) { msg.textContent = W.soon(Math.ceil(FEEDBACK.gap - since)); return; }
    const body = payload({ key: feedbackKey(), note: $('note-text').value.trim(), email: el.email.value.trim(), facts: facts(), build: build(), page: page(), trap: el.trap.checked });
    S.busy = true; S.posted = body; state('sending'); msg.textContent = '';
    el.send.textContent = W.sending; el.send.setAttribute('aria-disabled', 'true'); $('note-text').readOnly = true; el.email.readOnly = true;
    const t0 = performance.now();
    let ok = false;
    if (navigator.onLine !== false) {
      const stop = typeof AbortController === 'function' ? new AbortController() : null, timer = setTimeout(() => stop?.abort(), FEEDBACK.wait * 1000);
      try {
        const r = await fetch(FEEDBACK.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(body), signal: stop?.signal });
        const j = await r.json().catch(() => null);
        ok = !!(r.ok && j && j.success === true);
      } catch { ok = false; } // refused (a preview's sandbox, an ad blocker), offline, or given up: the failed state says so
      clearTimeout(timer);
    }
    const left = FEEDBACK.hold * 1000 - (performance.now() - t0);
    if (left > 0) await new Promise((r) => setTimeout(r, left));
    S.busy = false; $('note-text').readOnly = false; el.email.readOnly = false;
    el.send.textContent = W.send; el.send.removeAttribute('aria-disabled');
    if (ok) { S.sent++; S.last = performance.now(); $('note-text').value = ''; $('note-out').hidden = true; state('sent'); msg.textContent = W.sent; }
    else { state('failed'); msg.textContent = W.failed; }
  }
  return { open, send: go, S, get on() { return !!feedbackKey(); } };
}
