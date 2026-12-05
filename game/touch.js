// The dive on a phone or a tablet (the mobile pass, 2 Dec; the owner played the live game on his iPhone: 'the interface is very weak right now.
// I'd prefer to play in the horizontal mode … the layout of the buttons is off, the camera controls are not really great'). Every number is in
// TOUCH, every word in TOUCH.words. main.js makes it once (`createTouch`), right after the canvas, and asks it for the stick, the look and the buzz;
// it changes nothing for a mouse, a keyboard or a controller: with no touch screen (`on` false) it only adds the Wrap button, hidden as the others are.
//
// What it does on a touch screen:
// - Twin thumbs. The LEFT half's first finger is a floating stick: it appears where the thumb lands (a ring and a knob in the plate's lines), with a
//   dead zone and a clear rim, and is read as a controller's left stick is (main.js readInput: where the fish swims, relative to the view, and how
//   fast). Pushed past the rim, the ring follows the thumb. Any other finger on the water looks around (the RIGHT thumb's drag, a little smoothed);
//   two such fingers pinch to zoom and, dragged together, look (the old two-finger look, kept). A finger that starts on a button never steers or
//   looks (the buttons are over the water and take their own touches). A lost or cancelled touch, a pause, a hidden tab or a lost focus let go of everything.
//   **The roles go by exclusion** (the phone demo, 4 Dec; the owner: 'it's like 80-90% accurate with knowing if that's a camera or movement
//   input'): while a finger steers, every other finger on the water looks, wherever it lands; while a finger looks and none steers, the next one
//   steers, wherever it lands. Only a first finger, with nothing else on the water, is decided by where it lands: the stick's side is the left
//   `split` (0.42) of the width between the safe edges, the rest looks. Two fingers that land together close by (within `pinchWindow` and
//   `pinchNear`, before the first has moved) are a pinch, on either side: two thumbs land far apart. A look finger turns nothing until it has moved `slop` px (a tap on
//   the water does not jerk the view), and each role shows itself: the stick's ring and knob, and the look's own mark where it grabbed (`#look-mark`).
// - The buttons in an arc under the right thumb (the CSS below): Dash nearest and largest, Wrap, Dive and Rise round it, Shed and the trade or bribe
//   button (Act) further out; pressed, disabled and tired states; they fade a little while unused and come back at a touch. Left-handed mirrors it
//   all (Settings, on a touch screen only).
// - The page held still in a dive: no scroll, bounce, pull to refresh, double-tap zoom, selection, callout or long-press menu on the water and the
//   buttons; the feedback sheet's fields and the menus as they were.
// - Safe areas: with viewport-fit=cover (index.html) every control and line keeps clear of the notch and the home bar, in both landscape turns.
// - (The whole-screen slip, 'Share, then Add to Home Screen', was taken out on 4 Dec: the phone is a demo, not the place to play, and nobody adds a
//   demo to their home screen. The manifest and the standalone layout stay, for anyone who does.)
// - Upright on a phone, in a dive: a chip on paper, 'The dive is played on its side: turn your phone.', shown whenever the phone is upright in a dive
//   and nothing is over its place (it waits for the note, a pause and the band's title card), gone the moment the phone is turned, back when it is
//   turned upright again, at most once a minute (`TOUCH.turn`).
// - A small buzz where the browser has one (navigator.vibrate: Android; none on an iPhone), for a bite, a closed ring and a shell; never under
//   reduced motion, never with Vibration at zero.
export const TOUCH = {
  // CSS px; dead and follow are shares of the radius; split: the stick's share of the width between the safe edges, for a first finger only (the
  // arc of buttons starts at 67 to 69% of the width on a phone on its side, a left thumb lands under about 40%: the line sits in the empty water
  // between, a little left of the middle, so a right thumb reaching left of the arc looks); pinchWindow (s) and pinchNear (px): two fingers landing
  // together this close on the stick's side are a pinch
  stick: { radius: 58, dead: 0.14, follow: 1.3, split: 0.42, pinchWindow: 0.22, pinchNear: 170 },
  // radians a CSS px, before the Look speed dial (as the mouse's drag on the plate, 0.006); smooth: how quickly a drag is caught up, a second;
  // slop: px a look finger must move before it turns anything; mark: seconds held still before its mark shows anyway
  look: { speed: 0.0062, smooth: 24, slop: 7, mark: 0.2 },
  pinch: { look: 0.006 },
  idle: { after: 4, }, // seconds untouched before the buttons fade a little (CSS: .depth.idle)
  buzz: { bite: 45, catch: 14, loop: 14, shell: [12, 50, 12], gap: 0.12 }, // ms of vibration; gap: seconds between two at the least
  turn: { show: 10, again: 60 }, // the upright chip: real seconds shown in the clear (it waits while covered), and not again for this long after it went
  words: {
    turn: 'The dive is played on its side: turn your phone.',
    // the look lesson on touch (main.js lookChip / lookLine), in the plainest words: what steers and what looks (the roles go by exclusion)
    swims: 'swims', anyOther: 'Any other finger', looks: 'looks around',
    lookLine: (stickThumb) => `${stickThumb} swims. Drag any other finger to look around. Pinch to zoom.`,
    close: 'Close',
    lefty: 'Left-handed',
    leftyNote: 'The buttons under your left thumb, and the stick under your right.',
  },
};

const CSS = `
:root { --sat: env(safe-area-inset-top, 0px); --sar: env(safe-area-inset-right, 0px); --sab: env(safe-area-inset-bottom, 0px); --sal: env(safe-area-inset-left, 0px); }
#btn-wrap { display: none; }
#stick, #turn-line, #look-mark { display: none; }
@media (hover: none), (pointer: coarse) {
  html, body { height: 100%; height: 100dvh; overscroll-behavior: none; }
  body { position: fixed; inset: 0; width: 100%; }
  #stage { min-height: 0; -webkit-user-select: none; user-select: none; -webkit-touch-callout: none; -webkit-tap-highlight-color: transparent; }
  #stage textarea, #stage input, #note-out, #lib-text { -webkit-user-select: text; user-select: text; -webkit-touch-callout: default; }
  #stage button { touch-action: manipulation; }
  .plate { inset: max(12px, var(--sat)) max(12px, var(--sar)) max(12px, var(--sab)) max(12px, var(--sal)); }
  .book { left: max(24px, calc(var(--sal) + 14px)); top: max(24px, calc(var(--sat) + 12px)); }
  .class { right: max(30px, calc(var(--sar) + 14px)); }
  .top { top: max(14px, calc(var(--sat) + 8px)); right: max(16px, calc(var(--sar) + 10px)); }
  .top .icon { width: 48px; height: 48px; }
  .top { gap: 8px; }
  .top > button { min-height: 48px; }
  #stage:not(.full):not(.paused) > .top > button { opacity: 0.8; }
  html.fs-able #stage:not(.full):not(.paused) > .top > #btn-fs { display: grid; }
  .foot { bottom: max(22px, calc(var(--sab) + 8px)); left: max(16px, var(--sal)); right: max(16px, var(--sar)); }
  #pause, #end { padding: max(16px, var(--sat)) max(16px, var(--sar)) max(16px, var(--sab)) max(16px, var(--sal)); }
  #drawer { right: max(12px, var(--sar)); top: max(12px, var(--sat)); bottom: max(12px, var(--sab)); }
  #prompt .in { font-size: 13.5px; }
  /* the buttons: an arc under the right thumb round Dash, each placed by its centre (--x left of Dash, --y above it) */
  .depth { display: block; top: auto; transform: none; width: 0; height: 0; gap: 0; right: calc(var(--sar) + 14px + 42px); bottom: calc(var(--sab) + 14px + 42px); transition: opacity 0.6s; --m: -1; }
  html.lefty .depth { right: auto; left: calc(var(--sal) + 14px + 42px); --m: 1; }
  .depth button { position: absolute; width: var(--s); height: var(--s); left: calc(var(--m) * var(--x) - var(--s) / 2); top: calc(-1 * var(--y) - var(--s) / 2); padding: 0; display: grid; place-items: center;
    border-radius: 50%; font: 400 12.5px/1 var(--font-caps); letter-spacing: 0.1em; text-indent: 0.1em; background: color-mix(in srgb, var(--ink) 52%, transparent);
    border: 1.5px solid color-mix(in srgb, var(--foam) 42%, transparent); color: var(--foam); box-shadow: 0 2px 10px color-mix(in srgb, var(--ink) 35%, transparent); transition: background 0.08s, opacity 0.3s; }
  .depth #btn-wrap { display: grid; }
  .depth button.on, .depth button:active:not(:disabled) { background: var(--coral); border-color: var(--coral); color: var(--ink); }
  .depth button:disabled { opacity: 0.35; border-style: dashed; }
  .depth #btn-dash.cool { opacity: 0.5; border-style: dashed; }
  .depth #btn-dash { --s: 84px; --x: 0px; --y: 0px; font-size: 15px; }
  .depth #btn-wrap { --s: 66px; --x: 104px; --y: 0px; font-size: 13.5px; }
  .depth #btn-dive { --s: 60px; --x: 73px; --y: 73px; }
  .depth #btn-rise { --s: 60px; --x: 0px; --y: 106px; }
  .depth #btn-shed { --s: 54px; --x: 150px; --y: 104px; }
  .depth #btn-act { --s: 66px; --x: 68px; --y: 180px; font: 600 13px/1 var(--font-body); letter-spacing: 0; text-indent: 0; }
  .depth.idle { opacity: 0.55; }
  /* the stick: a ring where the thumb landed and a knob under it, in the plate's lines */
  #stick { display: block; position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity 0.2s; will-change: transform; }
  #stick.on { opacity: 1; transition: none; }
  #stick .ring { position: absolute; left: calc(-1 * var(--r)); top: calc(-1 * var(--r)); width: calc(2 * var(--r)); height: calc(2 * var(--r)); border-radius: 50%;
    border: 1.5px solid color-mix(in srgb, var(--foam) 55%, transparent); background: color-mix(in srgb, var(--ink) 22%, transparent); }
  #stick .ring::after { content: ""; position: absolute; inset: calc(var(--r) * (1 - var(--dead)) - 1px); border-radius: 50%; border: 1px dotted color-mix(in srgb, var(--foam) 40%, transparent); }
  #stick .knob { position: absolute; left: -22px; top: -22px; width: 44px; height: 44px; border-radius: 50%; background: color-mix(in srgb, var(--foam) 62%, transparent);
    border: 1px solid color-mix(in srgb, var(--ink) 40%, transparent); will-change: transform; }
  /* the look's mark, where the look finger grabbed: no knob, no fill, two short arcs either side of a small eye, so it never reads as the stick */
  #look-mark { display: block; position: absolute; left: 0; top: 0; width: 0; height: 0; z-index: 3; pointer-events: none; opacity: 0; transition: opacity 0.25s; will-change: transform; }
  #look-mark.on { opacity: 1; transition: opacity 0.12s; }
  #look-mark svg { position: absolute; left: -30px; top: -30px; width: 60px; height: 60px; overflow: visible; fill: none; stroke: color-mix(in srgb, var(--foam) 72%, transparent); stroke-width: 1.6; stroke-linecap: round;
    filter: drop-shadow(0 1px 3px color-mix(in srgb, var(--ink) 60%, transparent)); }
  /* the message card at the top, out of the thumbs' way: on the left in landscape, in the middle upright */
  #stage #toast { bottom: auto; top: calc(var(--sat) + 104px); }
  /* the upright chip: the teaching chips' pill, on the front page's paper, with a phone turning on its side */
  #turn-line { display: flex; align-items: center; gap: 10px; position: absolute; z-index: 3; left: 50%; top: max(122px, calc(var(--sat) + 110px)); transform: translate(-50%, -6px); margin: 0; box-sizing: border-box;
    width: max-content; max-width: calc(100% - 28px - var(--sal) - var(--sar)); padding: 8px 18px 8px 10px; border-radius: 999px; background: #f3eedb; color: #3b3026;
    border: 1px solid color-mix(in srgb, #3b3026 40%, transparent); box-shadow: 0 6px 22px rgba(6, 34, 46, 0.34); font: italic 400 15.5px/1.25 "IM Fell English", Georgia, serif; text-align: left;
    opacity: 0; transition: opacity 0.45s, transform 0.45s; pointer-events: none; }
  #turn-line svg { flex: none; width: 30px; height: 30px; fill: none; stroke: currentColor; stroke-width: 1.5; stroke-linecap: round; stroke-linejoin: round; }
  #turn-line.on { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
  /* the corner buttons stand aside while the pause menu, the note or the feedback sheet is open (on a phone they sat over the leaf's right page) */
  html.phone #stage.paused > .top, html.phone #stage:has(> #pause.on) > .top { visibility: hidden; }
}
/* a phone on its side, or any short touch screen */
@media (hover: none) and (max-height: 520px), (pointer: coarse) and (max-height: 520px) {
  .where { top: max(16px, calc(var(--sat) + 10px)); width: min(420px, calc(100% - 330px)); }
  .where b { font-size: 17px; } .where span { font-size: 11.5px; }
  .book { font-size: 13px; }
  .caption b { font-size: 13.5px; } .caption i { font-size: 14px; }
  .scale { margin-top: 18px; gap: 5px; }
  #stage #toast { left: max(16px, calc(var(--sal) + 8px)); top: calc(var(--sat) + 52px); max-width: min(380px, 42vw); transform: translate(0, -8px); }
  #stage #toast.on { transform: none; }
  html.lefty #stage #toast { left: auto; right: max(16px, calc(var(--sar) + 8px)); top: calc(var(--sat) + 72px); }
  #stage #toast b { font-size: 17px; } #stage #hint { font-size: 13.5px; }
}
/* a small phone on its side (under 700 px wide): the arc a little smaller, so it stays clear of the middle and the caption */
@media (hover: none) and (max-height: 520px) and (max-width: 700px), (pointer: coarse) and (max-height: 520px) and (max-width: 700px) {
  .depth #btn-dash { --s: 76px; }
  .depth #btn-wrap { --s: 60px; --x: 94px; }
  .depth #btn-dive { --s: 54px; --x: 66px; --y: 66px; }
  .depth #btn-rise { --s: 54px; --y: 96px; }
  .depth #btn-shed { --s: 50px; --x: 136px; --y: 96px; }
  .depth #btn-act { --s: 58px; --x: 62px; --y: 164px; }
}
/* a phone held upright: the arc a little smaller, hugging the right edge above the caption */
@media (hover: none) and (max-width: 520px) and (orientation: portrait), (pointer: coarse) and (max-width: 520px) and (orientation: portrait) {
  .depth { right: calc(var(--sar) + 12px + 38px); bottom: calc(var(--sab) + 120px + 38px); }
  .where { top: max(72px, calc(var(--sat) + 60px)); }
  html.lefty .depth { left: calc(var(--sal) + 12px + 38px); }
  .foot { bottom: max(18px, calc(var(--sab) + 6px)); }
  .depth #btn-dash { --s: 76px; }
  .depth #btn-wrap { --s: 60px; --x: 88px; }
  .depth #btn-dive { --s: 54px; --x: 64px; --y: 64px; }
  .depth #btn-rise { --s: 54px; --y: 92px; }
  .depth #btn-shed { --s: 50px; --x: 0px; --y: 160px; }
  .depth #btn-act { --s: 58px; --x: 60px; --y: 140px; }
  #stage #toast { left: 50%; top: max(152px, calc(var(--sat) + 140px)); transform: translate(-50%, -8px); }
  #stage #toast.on { transform: translate(-50%, 0); }
  #stage.turn-on #toast { top: max(212px, calc(var(--sat) + 200px)); } /* the upright chip sits under the title, where the message card would be: the card goes below it */
}
@media (prefers-reduced-motion: reduce) { #turn-line, .depth, #stick, #look-mark { transition: none; } }
`;

export function createTouch(o) {
  const { stage, canvas, on, store } = o;
  const doc = document, html = doc.documentElement, $ = (id) => doc.getElementById(id);
  const style = doc.createElement('style'); style.id = 'touch-style'; style.textContent = CSS; doc.head.append(style);
  // (part J, 5 Dec) the message card's place on a touch screen is this file's: its rules carry #stage, so they outrank index.html's #toast and #toast.on
  // whatever order the sheets end in; and the card's style is settled at once, so no slide is begun from index.html's place (the middle, 10 px low)
  // to this one: a card shown before that slide had run showed from there, half off a phone on its side (onboard2_check part 5 'side')
  { const t = $('toast'); if (t) { getComputedStyle(t).transform; for (const a of t.getAnimations?.() || []) a.finish(); } }
  // the Wrap button: made always (main.js wires it with the others), shown only on a touch screen
  const wrapBtn = doc.createElement('button'); wrapBtn.type = 'button'; wrapBtn.id = 'btn-wrap'; wrapBtn.textContent = 'Wrap';
  const depth = stage.querySelector('.depth'); depth?.insertBefore(wrapBtn, $('btn-shed'));
  for (const [id, glyph] of [['btn-rise', 'Rise'], ['btn-dive', 'Dive']]) $(id)?.setAttribute('aria-label', glyph);
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, mag: 0, t0: 0, moved: false };
  // phone: a phone (not a tablet, not a desktop's touch screen), the mobile pass's test: a touch screen whose short side is 520 CSS px or less
  const api = { on, stick, phone: false, active: () => false, step() {}, reset() {}, buzz() {}, layout: () => null, lefty: false, wake() {}, idle: false, roles: () => null };
  if (!on) return api;

  const S = TOUCH.stick, L = TOUCH.look;
  const pref = store.get('oarfish.touch', {});
  const save = () => store.set('oarfish.touch', pref);
  const phone = api.phone = Math.min(screen.width, screen.height) <= 520;
  html.classList.toggle('phone', phone);
  const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const fsAble = !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  html.classList.toggle('fs-able', fsAble && !standalone());

  // ---- left-handed (Settings, on a touch screen only: put beside Look speed)
  api.lefty = !!pref.lefty; html.classList.toggle('lefty', api.lefty);
  const look = $('f-look')?.closest('.dial');
  if (look) {
    const row = doc.createElement('label'); row.className = 'sw'; row.id = 'touch-lefty';
    row.innerHTML = `<span class="nm">${TOUCH.words.lefty}</span><i class="ld"></i><input type="checkbox" id="f-lefty"><span class="st"></span><span class="fn">${TOUCH.words.leftyNote}</span>`;
    look.after(row);
    const box = row.querySelector('input'); box.checked = api.lefty;
    box.addEventListener('change', () => { api.lefty = pref.lefty = box.checked; html.classList.toggle('lefty', api.lefty); save(); reset(); });
  }

  // ---- the stick's picture
  const pic = doc.createElement('div'); pic.id = 'stick'; pic.setAttribute('aria-hidden', 'true'); pic.innerHTML = '<i class="ring"></i><i class="knob"></i>';
  pic.style.setProperty('--r', `${S.radius}px`); pic.style.setProperty('--dead', String(S.dead));
  stage.append(pic); const knob = pic.querySelector('.knob');
  const showStick = () => {
    const r = stage.getBoundingClientRect();
    pic.style.transform = `translate(${(stick.ox - r.left).toFixed(1)}px, ${(stick.oy - r.top).toFixed(1)}px)`;
    knob.style.transform = `translate(${(stick.x * S.radius).toFixed(1)}px, ${(-stick.y * S.radius).toFixed(1)}px)`;
  };

  // ---- the look's mark: where the look finger grabbed (no knob, no fill: two arcs round a small eye)
  const mark = doc.createElement('div'); mark.id = 'look-mark'; mark.setAttribute('aria-hidden', 'true');
  mark.innerHTML = '<svg viewBox="-30 -30 60 60"><path d="M -12 -19 A 22 22 0 0 0 -12 19"/><path d="M 12 -19 A 22 22 0 0 1 12 19"/><path d="M -9 0 Q 0 -7 9 0 Q 0 7 -9 0 Z"/><circle r="2.2" fill="currentColor" stroke="none"/></svg>';
  mark.style.color = 'color-mix(in srgb, var(--foam) 72%, transparent)';
  stage.append(mark);
  let markId = null;
  const showMark = (f, id) => { const r = stage.getBoundingClientRect(); markId = id; mark.style.transform = `translate(${(f.sx - r.left).toFixed(1)}px, ${(f.sy - r.top).toFixed(1)}px)`; mark.classList.add('on'); };
  const hideMark = () => { markId = null; mark.classList.remove('on'); };

  // ---- fingers on the water. Roles by exclusion: while a finger steers, every other finger looks; while one looks and none steers, the next
  // steers; only a first finger, with nothing else on the water, is decided by where it lands (TOUCH.stick.split, from the left safe edge)
  const free = new Map(); // pointerId → { x, y, sx, sy, t0, live }: every finger on the water that is not the stick (live: moved past the slop)
  let pinch = null; const lookOwed = { x: 0, y: 0 };
  let wokeAt = performance.now();
  const wake = () => { wokeAt = performance.now(); if (api.idle) { api.idle = false; depth?.classList.remove('idle'); } };
  api.wake = wake;
  const leftSide = (x) => { const r = canvas.getBoundingClientRect(), [, sr, , sl] = insets(); const x0 = r.left + sl, w = Math.max(1, r.width - sl - sr); const left = x - x0 < w * S.split; return api.lefty ? !left : left; };
  function stickOff() { stick.id = null; stick.x = stick.y = stick.mag = 0; stick.moved = false; pic.classList.remove('on'); }
  function reset() { stickOff(); free.clear(); pinch = null; hideMark(); lookOwed.x = lookOwed.y = 0; for (const b of depth?.querySelectorAll('button.on') || []) b.classList.remove('on'); }
  api.reset = reset;
  const pinchOf = () => { const [a, b] = [...free.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; };
  const startStick = (e, now) => { Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, mag: 0, t0: now, moved: false }); pic.classList.add('on'); showStick(); };
  const addFree = (id, x, y, now, live = false) => { free.set(id, { x, y, sx: x, sy: y, t0: now, live }); pinch = free.size === 2 ? pinchOf() : null; };
  function down(e) {
    if (e.pointerType !== 'touch') return;
    wake(); o.touched?.();
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    const now = performance.now() / 1000, play = o.playing();
    if (stick.id === null && free.size === 1) { // two fingers down together, close by, on the look side: a pinch (two thumbs land far apart)
      const f = free.values().next().value;
      if (!f.live && now - f.t0 < S.pinchWindow && Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < S.pinchNear) { addFree(e.pointerId, e.clientX, e.clientY, now, true); f.live = true; return; }
    }
    if (stick.id === null && play && (free.size > 0 || leftSide(e.clientX))) { // a finger looks and none steers: this one steers, wherever it lands; or the first finger, on the stick's side
      startStick(e, now); return;
    }
    if (stick.id !== null && !stick.moved && now - stick.t0 < S.pinchWindow && free.size === 0 && Math.hypot(e.clientX - stick.ox, e.clientY - stick.oy) < S.pinchNear) {
      // two fingers down together, close by, on the stick's side: a pinch, not a stick and a look
      const first = stick.id, fx = stick.ox, fy = stick.oy; stickOff(); addFree(first, fx, fy, now, true); addFree(e.pointerId, e.clientX, e.clientY, now, true); return;
    }
    addFree(e.pointerId, e.clientX, e.clientY, now); // a finger that looks (the first on the look side, or any while one steers)
  }
  function move(e) {
    if (e.pointerType !== 'touch') return;
    if (e.pointerId === stick.id) {
      let dx = e.clientX - stick.ox, dy = e.clientY - stick.oy, d = Math.hypot(dx, dy);
      const R = S.radius, far = R * S.follow;
      if (d > far) { const k = 1 - far / d; stick.ox += dx * k; stick.oy += dy * k; dx = e.clientX - stick.ox; dy = e.clientY - stick.oy; d = far; } // pushed past the rim: the ring follows the thumb
      const v = Math.min(1, d / R), mag = v <= S.dead ? 0 : (v - S.dead) / (1 - S.dead);
      if (v > S.dead) stick.moved = true;
      stick.mag = mag; stick.x = d > 0 ? (dx / d) * mag : 0; stick.y = d > 0 ? (-dy / d) * mag : 0;
      showStick(); return;
    }
    const f = free.get(e.pointerId); if (!f) return;
    if (!f.live) { // not a look until it has moved past the slop: a tap on the water turns nothing; the slop itself is not turned either (no jerk)
      if (Math.hypot(e.clientX - f.sx, e.clientY - f.sy) < L.slop) return;
      f.live = true; f.x = e.clientX; f.y = e.clientY; if (free.size === 2) pinch = pinchOf(); return;
    }
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (!o.playing()) return;
    if (free.size === 1) { lookOwed.x += dx; lookOwed.y += dy; }
    else if (free.size === 2) { const g = pinchOf(); if (pinch) { o.zoom(pinch.d / Math.max(g.d, 1)); o.turn(g.cx - pinch.cx, g.cy - pinch.cy, TOUCH.pinch.look); } pinch = g; }
  }
  function up(e) {
    if (e.pointerType !== 'touch') return;
    if (e.pointerId === stick.id) stickOff();
    if (free.delete(e.pointerId)) { pinch = free.size === 2 ? pinchOf() : null; if (e.pointerId === markId) hideMark(); }
  }
  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) canvas.addEventListener(t, up);
  addEventListener('blur', reset);
  doc.addEventListener('visibilitychange', () => { if (doc.hidden) reset(); });
  // the browser kept out of the way on the water and the buttons (touch-action does most of it; iOS's own pinch and its long-press menu need these)
  const playSurface = (t) => t instanceof Element && (t === canvas || !!t.closest?.('.depth'));
  canvas.addEventListener('touchstart', (e) => { e.preventDefault(); }, { passive: false }); // no double-tap zoom, no callout, no selection, no mouse emulation
  canvas.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
  depth?.addEventListener('touchmove', (e) => { e.preventDefault(); }, { passive: false });
  for (const t of ['gesturestart', 'gesturechange']) doc.addEventListener(t, (e) => { if (playSurface(e.target)) e.preventDefault(); }, { passive: false });
  stage.addEventListener('contextmenu', (e) => { if (!e.target.closest?.('textarea, input')) e.preventDefault(); });
  addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') wake(); }, true);

  api.active = () => stick.id !== null || free.size > 0;
  api.step = (dt, playing) => {
    if (!playing) { lookOwed.x = lookOwed.y = 0; if (stick.id !== null) { stick.x = stick.y = stick.mag = 0; } }
    else if (lookOwed.x || lookOwed.y) {
      const k = dt > 0 ? 1 - Math.exp(-L.smooth * dt) : 1, ax = lookOwed.x * k, ay = lookOwed.y * k;
      lookOwed.x -= ax; lookOwed.y -= ay; if (Math.abs(lookOwed.x) < 0.05 && Math.abs(lookOwed.y) < 0.05) lookOwed.x = lookOwed.y = 0;
      o.turn(ax, ay, L.speed);
    }
    const idle = performance.now() - wokeAt > TOUCH.idle.after * 1000 && !api.active();
    if (idle !== api.idle) { api.idle = idle; depth?.classList.toggle('idle', idle); }
    if (markId === null && free.size) { const [id, f] = free.entries().next().value; if (f.live || performance.now() / 1000 - f.t0 > L.mark) showMark(f, id); } // the look shows itself once it is one
    turnStep();
  };
  // what each finger is now, for the checks: the stick's pointer, the look fingers (live or not yet), the marks shown
  api.roles = () => ({ stick: stick.id, look: [...free.keys()], live: [...free.values()].map((f) => f.live), pinch: free.size === 2, stickMark: pic.classList.contains('on'), lookMark: mark.classList.contains('on') });

  // ---- a buzz, where there is one
  let buzzAt = -9;
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  api.buzz = (kind) => {
    const p = TOUCH.buzz[kind]; if (!p || typeof navigator.vibrate !== 'function' || calm() || o.rumble() <= 0) return false;
    const t = performance.now() / 1000; if (t - buzzAt < TOUCH.buzz.gap) return false; buzzAt = t;
    try { return navigator.vibrate(p); } catch { return false; }
  };

  // ---- the layout, for the dive's record (analytics): orientation, from the home screen or the browser, the safe area in use
  const probe = doc.createElement('i'); probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)'; doc.body.append(probe);
  const insets = () => { const c = getComputedStyle(probe); return [c.paddingTop, c.paddingRight, c.paddingBottom, c.paddingLeft].map((v) => parseFloat(v) || 0); };
  api.layout = () => ({ o: innerWidth >= innerHeight ? 'land' : 'port', app: standalone() ? 1 : doc.fullscreenElement || doc.webkitFullscreenElement ? 2 : 0, safe: insets().some((v) => v > 0) ? 1 : 0 });
  api.insets = insets;

  // ---- the upright chip: on a phone held upright in a dive, whenever nothing is over its place (it waits for the early note, a pause, the band's
  // title card and the front page); `show` real seconds in the clear, then it goes; gone the moment the phone is turned; when the phone is upright
  // again it is owed again, and shown once `again` seconds have passed since it last went; so is it after more than 5 s out of play (a new dive, a
  // long pause). A tap puts it away (as its time running out does).
  const turnEl = doc.createElement('p'); turnEl.id = 'turn-line'; turnEl.setAttribute('role', 'status');
  turnEl.innerHTML = '<svg viewBox="0 0 30 30" aria-hidden="true"><rect x="10" y="3.5" width="10" height="17" rx="2"/><path d="M13.5 6.2h3"/><path d="M5 22.5a10.5 10.5 0 0 0 9 4.4"/><path d="M14 26.9l-2.6-1.4M14 26.9l-1.7 2.2"/><rect x="18.5" y="16" width="9" height="5.6" rx="1.4" opacity="0.55"/></svg><span></span>';
  turnEl.querySelector('span').textContent = TOUCH.words.turn; stage.append(turnEl);
  const T = TOUCH.turn; let turnOn = false, turnLeft = 0, turnGone = -1e9, owed = false, wasUpright = false, turnAt = performance.now(), coveredAt = 0;
  const upright = () => phone && innerHeight > innerWidth;
  const cardOn = () => !!doc.getElementById('card')?.classList.contains('on');
  const frontOver = () => !!window.__front && window.__front.state !== 'gone';
  const clear = () => o.playing() && !o.held() && !cardOn() && !frontOver();
  const turnShow = () => { turnOn = true; turnEl.classList.add('on'); stage.classList.add('turn-on'); };
  function turnHide(spent) { if (turnOn) { turnOn = false; turnEl.classList.remove('on'); stage.classList.remove('turn-on'); } if (spent) { owed = false; turnGone = performance.now(); } }
  function turnStep() {
    const now = performance.now(), dt = Math.min(0.25, (now - turnAt) / 1000); turnAt = now;
    const up = upright();
    if (up && !wasUpright) owed = true; // upright again: owed again (shown once the minute since it last went has passed)
    if (!up && wasUpright) { const was = turnOn || turnLeft > 0; turnHide(false); if (was) turnGone = now; turnLeft = 0; owed = false; } // turned: gone at once
    wasUpright = up;
    if (!up) return;
    const ok = clear();
    if (!ok) { if (!coveredAt) coveredAt = now; } else { if (coveredAt && now - coveredAt > 5000) owed = true; coveredAt = 0; } // back in a dive after a while away (a new dive, a long pause): owed again
    if (turnOn) { if (!ok) { turnHide(false); return; } turnLeft -= dt; if (turnLeft <= 0) turnHide(true); return; } // covered: it waits, its time kept
    if (!ok) return;
    if (turnLeft > 0) { turnShow(); return; } // back from under what covered it, the rest of its time
    if (owed && now - turnGone >= T.again * 1000) { owed = false; turnLeft = T.show; turnShow(); }
  }
  turnEl.addEventListener('click', () => { turnLeft = 0; turnHide(true); });
  addEventListener('resize', () => { if (!upright() && (turnOn || turnLeft > 0)) { turnHide(false); turnLeft = 0; owed = false; turnGone = performance.now(); } });
  api.turn = () => ({ on: turnOn, left: +turnLeft.toFixed(2), owed, upright: upright(), clear: clear(), sinceGone: Math.round((performance.now() - turnGone) / 1000) });
  return api;
}
