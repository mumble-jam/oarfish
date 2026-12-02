// The dive on a phone or a tablet (the mobile pass, 2 Dec; the owner played the live game on his iPhone: 'the interface is very weak right now.
// I'd prefer to play in the horizontal mode … the layout of the buttons is off, the camera controls are not really great'). Every number is in
// TOUCH, every word in TOUCH.words. main.js makes it once (`createTouch`), right after the canvas, and asks it for the stick, the look and the buzz;
// it changes nothing for a mouse, a keyboard or a controller: with no touch screen (`on` false) it only adds the Wrap button, hidden as the others are.
//
// What it does on a touch screen:
// - Twin thumbs. The LEFT half's first finger is a floating stick: it appears where the thumb lands (a ring and a knob in the plate's lines), with a
//   dead zone and a clear rim, and is read as a controller's left stick is (main.js readInput: where the fish swims, relative to the view, and how
//   fast). Pushed past the rim, the ring follows the thumb. Any other finger on the water looks around (the RIGHT thumb's drag, a little smoothed);
//   two such fingers pinch to zoom and, dragged together, look (the old two-finger look, kept). A second finger that lands within `pinchWindow` of
//   the first, before the stick has moved, makes the pair a pinch. A finger that starts on a button never steers or looks (the buttons are over the
//   water and take their own touches). A lost or cancelled touch, a pause, a hidden tab or a lost focus let go of everything.
// - The buttons in an arc under the right thumb (the CSS below): Dash nearest and largest, Wrap, Dive and Rise round it, Shed and the trade or bribe
//   button (Act) further out; pressed, disabled and tired states; they fade a little while unused and come back at a touch. Left-handed mirrors it
//   all (Settings, on a touch screen only).
// - The page held still in a dive: no scroll, bounce, pull to refresh, double-tap zoom, selection, callout or long-press menu on the water and the
//   buttons; the feedback sheet's fields and the menus as they were.
// - Safe areas: with viewport-fit=cover (index.html) every control and line keeps clear of the notch and the home bar, in both landscape turns.
// - A slip, once, on a phone's browser (not from the home screen): how to have the whole screen (iPhone: Share, then Add to Home Screen; Android:
//   the Full screen button). In portrait, a quiet line suggests turning the phone.
// - A small buzz where the browser has one (navigator.vibrate: Android; none on an iPhone), for a bite, a closed ring and a shell; never under
//   reduced motion, never with Vibration at zero.
export const TOUCH = {
  stick: { radius: 58, dead: 0.14, follow: 1.3, split: 0.5, pinchWindow: 0.22 }, // CSS px; dead and follow are shares of the radius; split: the stick's share of the width
  look: { speed: 0.0062, smooth: 24 }, // radians a CSS px, before the Look speed dial (as the mouse's drag on the plate, 0.006); smooth: how quickly a drag is caught up, a second
  pinch: { look: 0.006 },
  idle: { after: 4, }, // seconds untouched before the buttons fade a little (CSS: .depth.idle)
  buzz: { bite: 45, catch: 14, loop: 14, shell: [12, 50, 12], gap: 0.12 }, // ms of vibration; gap: seconds between two at the least
  turn: { show: 7, again: 60 }, // the portrait line: seconds shown, and not again for
  hint: { after: 2.5, show: 16 }, // the whole-screen slip: seconds into the page before it shows, and how long it stays
  words: {
    iphone: 'For the whole screen: Share, then Add to Home Screen.',
    ipad: 'For the whole screen: the Full screen button, top right. Or Share, then Add to Home Screen.',
    android: 'For the whole screen: the Full screen button, top right. To keep it: the browser’s menu, then Add to Home screen.',
    other: 'For the whole screen: the Full screen button, top right.',
    turn: 'The dive is played on its side: turn your phone.',
    close: 'Close',
    lefty: 'Left-handed',
    leftyNote: 'The buttons under your left thumb, and the stick under your right.',
  },
};

const CSS = `
:root { --sat: env(safe-area-inset-top, 0px); --sar: env(safe-area-inset-right, 0px); --sab: env(safe-area-inset-bottom, 0px); --sal: env(safe-area-inset-left, 0px); }
#btn-wrap { display: none; }
#stick, #turn-line { display: none; }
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
  /* the message card at the top, out of the thumbs' way: on the left in landscape, in the middle upright */
  #toast { bottom: auto; top: calc(var(--sat) + 104px); }
  #turn-line { display: block; position: absolute; z-index: 3; left: 50%; top: max(116px, calc(var(--sat) + 104px)); transform: translateX(-50%); margin: 0; width: max-content; max-width: calc(100% - 40px);
    font: italic 400 15px/1.3 var(--font-display); text-align: center; color: color-mix(in srgb, var(--foam) 90%, transparent); text-shadow: 0 1px 8px color-mix(in srgb, var(--ink) 70%, transparent);
    opacity: 0; transition: opacity 0.6s; pointer-events: none; }
  #turn-line.on { opacity: 1; pointer-events: auto; }
}
/* a phone on its side, or any short touch screen */
@media (hover: none) and (max-height: 520px), (pointer: coarse) and (max-height: 520px) {
  .where { top: max(16px, calc(var(--sat) + 10px)); width: min(420px, calc(100% - 330px)); }
  .where b { font-size: 17px; } .where span { font-size: 11.5px; }
  .book { font-size: 13px; }
  .caption b { font-size: 13.5px; } .caption i { font-size: 14px; }
  .scale { margin-top: 18px; gap: 5px; }
  #toast { left: max(16px, calc(var(--sal) + 8px)); top: calc(var(--sat) + 52px); max-width: min(380px, 42vw); transform: translate(0, -8px); }
  #toast.on { transform: none; }
  html.lefty #toast { left: auto; right: max(16px, calc(var(--sar) + 8px)); top: calc(var(--sat) + 72px); }
  #toast b { font-size: 17px; } #hint { font-size: 13.5px; }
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
  #toast { left: 50%; top: max(152px, calc(var(--sat) + 140px)); transform: translate(-50%, -8px); }
  #toast.on { transform: translate(-50%, 0); }
}
/* the whole-screen slip: the front page's paper, once */
#phone-hint { position: fixed; z-index: 9; top: calc(env(safe-area-inset-top, 0px) + 10px); left: 50%; transform: translate(-50%, -6px); width: max-content; max-width: min(460px, calc(100% - 32px - env(safe-area-inset-left, 0px) - env(safe-area-inset-right, 0px)));
  display: flex; align-items: center; gap: 4px; padding: 2px 2px 2px 16px; background: #f3eedb; color: #3b3026; border: 1px solid color-mix(in srgb, #3b3026 45%, transparent);
  box-shadow: 0 6px 22px rgba(6, 34, 46, 0.28); font: italic 400 15px/1.3 "IM Fell English", Georgia, serif; opacity: 0; transition: opacity 0.5s, transform 0.5s; pointer-events: none; }
#phone-hint.on { opacity: 1; transform: translate(-50%, 0); pointer-events: auto; }
#phone-hint p { margin: 0; padding: 8px 0; }
#phone-hint button { all: unset; flex: none; width: 44px; height: 44px; display: grid; place-items: center; font: 400 22px/1 Georgia, serif; cursor: pointer; color: inherit; }
@media (prefers-reduced-motion: reduce) { #phone-hint, #turn-line, .depth, #stick { transition: none; } }
`;

export function createTouch(o) {
  const { stage, canvas, on, store } = o;
  const doc = document, html = doc.documentElement, $ = (id) => doc.getElementById(id);
  const style = doc.createElement('style'); style.id = 'touch-style'; style.textContent = CSS; doc.head.append(style);
  // the Wrap button: made always (main.js wires it with the others), shown only on a touch screen
  const wrapBtn = doc.createElement('button'); wrapBtn.type = 'button'; wrapBtn.id = 'btn-wrap'; wrapBtn.textContent = 'Wrap';
  const depth = stage.querySelector('.depth'); depth?.insertBefore(wrapBtn, $('btn-shed'));
  for (const [id, glyph] of [['btn-rise', 'Rise'], ['btn-dive', 'Dive']]) $(id)?.setAttribute('aria-label', glyph);
  const stick = { id: null, ox: 0, oy: 0, x: 0, y: 0, mag: 0, t0: 0, moved: false };
  const api = { on, stick, active: () => false, step() {}, reset() {}, buzz() {}, layout: () => null, lefty: false, wake() {}, idle: false };
  if (!on) return api;

  const S = TOUCH.stick, L = TOUCH.look;
  const pref = store.get('oarfish.touch', {});
  const save = () => store.set('oarfish.touch', pref);
  const phone = Math.min(screen.width, screen.height) <= 520;
  const standalone = () => matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches || navigator.standalone === true;
  const fsAble = !!(doc.fullscreenEnabled || doc.webkitFullscreenEnabled);
  html.classList.toggle('fs-able', fsAble && !standalone());
  const ua = navigator.userAgent, iPhone = /iPhone|iPod/.test(ua), iPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /Android/.test(ua);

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

  // ---- fingers on the water
  const free = new Map(); // pointerId → { x, y }: every finger on the water that is not the stick
  let pinch = null; const lookOwed = { x: 0, y: 0 };
  let wokeAt = performance.now();
  const wake = () => { wokeAt = performance.now(); if (api.idle) { api.idle = false; depth?.classList.remove('idle'); } };
  api.wake = wake;
  const leftSide = (x) => { const r = canvas.getBoundingClientRect(); const left = x - r.left < r.width * S.split; return api.lefty ? !left : left; };
  function stickOff() { stick.id = null; stick.x = stick.y = stick.mag = 0; stick.moved = false; pic.classList.remove('on'); }
  function reset() { stickOff(); free.clear(); pinch = null; lookOwed.x = lookOwed.y = 0; for (const b of depth?.querySelectorAll('button.on') || []) b.classList.remove('on'); }
  api.reset = reset;
  const pinchOf = () => { const [a, b] = [...free.values()]; return { d: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 }; };
  function down(e) {
    if (e.pointerType !== 'touch') return;
    wake(); o.touched?.();
    try { canvas.setPointerCapture?.(e.pointerId); } catch { /* fine */ }
    const now = performance.now() / 1000;
    if (stick.id === null && free.size === 0 && leftSide(e.clientX) && o.playing()) {
      Object.assign(stick, { id: e.pointerId, ox: e.clientX, oy: e.clientY, x: 0, y: 0, mag: 0, t0: now, moved: false });
      pic.classList.add('on'); showStick(); return;
    }
    if (stick.id !== null && !stick.moved && now - stick.t0 < S.pinchWindow && free.size === 0) { // two fingers down together: a pinch, not a stick and a look
      free.set(stick.id, { x: stick.ox, y: stick.oy }); stickOff();
    }
    free.set(e.pointerId, { x: e.clientX, y: e.clientY });
    pinch = free.size === 2 ? pinchOf() : null;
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
    const dx = e.clientX - f.x, dy = e.clientY - f.y; f.x = e.clientX; f.y = e.clientY;
    if (!o.playing()) return;
    if (free.size === 1) { lookOwed.x += dx; lookOwed.y += dy; }
    else if (free.size === 2) { const g = pinchOf(); if (pinch) { o.zoom(pinch.d / Math.max(g.d, 1)); o.turn(g.cx - pinch.cx, g.cy - pinch.cy, TOUCH.pinch.look); } pinch = g; }
  }
  function up(e) {
    if (e.pointerType !== 'touch') return;
    if (e.pointerId === stick.id) stickOff();
    if (free.delete(e.pointerId)) pinch = free.size === 2 ? pinchOf() : null;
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
    turnStep(dt); hintStep(dt);
  };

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

  // ---- the portrait line: in a dive on a phone held upright, now and then
  const turnEl = doc.createElement('p'); turnEl.id = 'turn-line'; turnEl.textContent = TOUCH.words.turn; stage.append(turnEl);
  turnEl.addEventListener('click', () => { turnT = 0; turnEl.classList.remove('on'); });
  let turnT = 0, turnAt = -1e9, wasUpright = false;
  function turnStep(dt) {
    const upright = phone && innerHeight > innerWidth && o.playing();
    if (upright && !wasUpright && performance.now() - turnAt > TOUCH.turn.again * 1000) { turnAt = performance.now(); turnT = TOUCH.turn.show; turnEl.classList.add('on'); }
    wasUpright = upright;
    if (turnT > 0) { turnT -= dt; if (turnT <= 0 || !upright) { turnT = 0; turnEl.classList.remove('on'); } }
  }

  // ---- the whole-screen slip: once in this browser, on a phone or tablet's browser (not from the home screen, not already full screen)
  const hintEl = doc.createElement('div'); hintEl.id = 'phone-hint'; hintEl.setAttribute('role', 'note');
  const words = iPhone ? TOUCH.words.iphone : iPad ? TOUCH.words.ipad : android ? TOUCH.words.android : fsAble ? TOUCH.words.other : TOUCH.words.iphone;
  hintEl.innerHTML = `<p>${words}</p><button type="button" aria-label="${TOUCH.words.close}">×</button>`;
  doc.body.append(hintEl);
  let hintT = -1, readyAt = 0, shownAt = 0; const hintWait = TOUCH.hint.after;
  const seen = () => !!pref.hinted;
  const hintClose = () => { hintT = 0; hintEl.classList.remove('on'); };
  hintEl.addEventListener('click', hintClose);
  api.hintWords = words;
  function hintStep(dt) {
    if (hintT > 0) { if (performance.now() - shownAt > TOUCH.hint.show * 1000) hintClose(); return; }
    if (hintT === 0 || seen() || standalone() || doc.fullscreenElement || doc.webkitFullscreenElement || (navigator.webdriver && !window.__phoneHint)) return;
    const F = window.__front, frontUp = F && F.state === 'menu' && !F.over, ready = frontUp || (o.playing() && !o.held());
    if (!ready) { readyAt = 0; return; }
    const now = performance.now(); if (!readyAt) readyAt = now;
    if (now - readyAt < hintWait * 1000) return; // (real seconds: a slow phone's frames are clamped, and its dive's clock runs slow)
    pref.hinted = 1; save(); hintT = 1; shownAt = now; hintEl.classList.add('on');
  }
  api.hint = () => ({ on: hintEl.classList.contains('on'), words, seen: seen(), t: hintT, playing: o.playing(), held: o.held() });
  // the front page runs before the dive is stepped: its own clock for the slip
  let last = performance.now();
  (function frontTick() { if (window.__front && window.__front.state !== 'gone' && window.__front.holds) { const n = performance.now(); hintStep(Math.min(0.1, (n - last) / 1000)); last = n; } else last = performance.now(); setTimeout(frontTick, 250); })();
  return api;
}
