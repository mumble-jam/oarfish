// White dots fly to the length gauge when the fish eats (small4; the owner's notes of 4 Dec: 'White dots animation going to the GUI's length gauge').
// Whatever adds to growth (a swarm taken, a ram that feeds, a young fry, a bait taken back, a segment mended) sends a handful of small white dots from
// where it was eaten on screen (the snout, where the caught things stream to) to the part of the gauge that fills (the end of the bar, where the coral
// food stub is: #scale-food), and the gauge ticks as each lands (a small lift of the bar, no sound of its own: the gulp already sounds). As many dots
// as were eaten (`per` food a dot, `seg` dots a segment), at most `most`; each flies `time` seconds on an eased arc, set off a little after the last.
// Screen-space DOM over the picture, made once (a pool of `most` dots): nothing is made, measured or touched while none is flying. Never takes input.
// None while the help is hidden (an ending, the pause, the front page) or the gauge cannot be seen; under reduced motion no dots fly, the gauge
// just pulses once. The gauge is found where it is drawn (getBoundingClientRect), so a phone's layout and either hint look are the same to it.
// Every number in DOTS; its styles are its own (injected once), index.html untouched.
export const DOTS = {
  most: 12, // dots at most for one meal
  per: 2, // food a dot (a small swarm of 12 fish: 6 dots; a young fry: 1)
  seg: 4, // dots for a segment given whole (a cleaning station, the Pearl's bait taken back)
  time: [0.55, 0.75], // s: a dot's flight, the first to the last (eased in and out)
  gap: 0.04, // s between two dots setting off
  arc: 0.22, // how far the flight bows out, against its length (up and toward the screen's middle)
  size: 5, // px across
  tick: 90, // ms: two ticks of the gauge no closer than this
  pulse: 240, // ms: the gauge's tick
};

const CSS = `
#growdots { position: absolute; inset: 0; z-index: 3; pointer-events: none; overflow: hidden; contain: strict; }
#growdots i { position: absolute; left: 0; top: 0; width: ${DOTS.size}px; height: ${DOTS.size}px; margin: ${-DOTS.size / 2}px 0 0 ${-DOTS.size / 2}px; border-radius: 50%;
  background: #fff; box-shadow: 0 0 6px 1px rgba(255, 255, 255, 0.75), 0 0 1px 1px rgba(255, 255, 255, 0.9); opacity: 0; will-change: transform, opacity; display: none; }
#stage.paused #growdots, #stage.cine #growdots { display: none; }
#scale-bar { transform-origin: 50% 100%; }
`;

// stage: #stage. o: { from() -> [x, y] in the page's px or null (where it was eaten), shown() -> whether the help and the gauge are up }
export function createGrowDots(stage, o) {
  if (!document.getElementById('growdots-style')) { const st = document.createElement('style'); st.id = 'growdots-style'; st.textContent = CSS; document.head.appendChild(st); }
  const box = document.createElement('div'); box.id = 'growdots'; box.setAttribute('aria-hidden', 'true'); stage.appendChild(box);
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const pool = [];
  for (let i = 0; i < DOTS.most; i++) { const el = document.createElement('i'); box.appendChild(el); pool.push({ el, on: false, t: 0, dur: 0, x0: 0, y0: 0, cx: 0, cy: 0 }); }
  const state = { flying: 0, sent: 0, landed: 0, ticks: 0, pulses: 0, last: null, lastTick: -1e9, target: null };
  const foodEl = () => document.getElementById('scale-food'), barEl = () => document.getElementById('scale-bar');
  // where the gauge fills, in the stage's px: the end of the bar (the food stub's far end)
  function target() {
    const f = foodEl(); if (!f) return null; const r = f.getBoundingClientRect(), s = stage.getBoundingClientRect();
    if (!r.height && !r.width && !r.left && !r.top) return null;
    return [r.right - s.left, r.bottom - 1.5 - s.top];
  }
  function gaugeSeen() {
    const sc = document.getElementById('scale'); if (!sc) return false;
    const r = sc.getBoundingClientRect(); if (r.width < 2 || r.height < 2) return false;
    return sc.checkVisibility ? sc.checkVisibility({ opacityProperty: true, visibilityProperty: true }) : true;
  }
  // the gauge ticks: the bar lifts a little and brightens (under reduced motion it only brightens)
  function tick() {
    const now = performance.now(); if (now - state.lastTick < DOTS.tick) return; state.lastTick = now; state.ticks++;
    const b = barEl(); if (!b?.animate) return;
    b.animate(calm.matches ? [{ filter: 'none' }, { filter: 'brightness(1.6) drop-shadow(0 0 3px #fff)' }, { filter: 'none' }]
      : [{ transform: 'scaleY(1)', filter: 'none' }, { transform: 'scaleY(1.45)', filter: 'brightness(1.6) drop-shadow(0 0 3px #fff)', offset: 0.3 }, { transform: 'scaleY(1)', filter: 'none' }],
      { duration: DOTS.pulse, easing: 'ease-out', composite: 'replace' });
  }
  // something was eaten. food: how much (a segment given whole: pass seg: n instead)
  function fed({ food = 0, seg = 0 } = {}) {
    if (!o.shown() || !gaugeSeen()) return 0;
    const n = Math.max(1, Math.min(DOTS.most, seg ? seg * DOTS.seg : Math.ceil(food / DOTS.per)));
    if (calm.matches) { state.pulses++; state.lastTick = -1e9; tick(); state.last = { n: 0, calm: true }; return 0; }
    const to = target(); if (!to) return 0;
    const s = stage.getBoundingClientRect(), at = o.from(), x0 = at ? at[0] - s.left : s.width / 2, y0 = at ? at[1] - s.top : s.height / 2;
    let k = 0;
    for (const d of pool) { if (k >= n) break; if (d.on) continue;
      const dx = to[0] - x0, dy = to[1] - y0, L = Math.hypot(dx, dy) || 1, side = x0 < s.width / 2 ? 1 : -1, jit = (k % 3 - 1) * 0.35; // (a fan of arcs, bowing up and inward)
      d.on = true; d.t = -k * DOTS.gap; d.dur = DOTS.time[0] + (DOTS.time[1] - DOTS.time[0]) * (n > 1 ? k / (n - 1) : 0);
      d.x0 = x0 + (k % 4 - 1.5) * 3; d.y0 = y0 + ((k * 7) % 5 - 2) * 3;
      d.cx = (x0 + to[0]) / 2 + (-dy / L) * L * DOTS.arc * side * (1 + jit) * 0.5 + side * L * 0.05; d.cy = (y0 + to[1]) / 2 - L * DOTS.arc * (1 + jit);
      d.el.style.display = 'block'; d.el.style.opacity = '0'; k++; }
    state.flying += k; state.sent += k; state.last = { n: k, from: [Math.round(x0), Math.round(y0)], to: [Math.round(to[0]), Math.round(to[1])] };
    return k;
  }
  const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
  // each frame (main.js hud): nothing while none is flying
  function step(dt) {
    if (!state.flying) return;
    const to = target(); if (to) state.target = to;
    const T = state.target; if (!T) return;
    for (const d of pool) { if (!d.on) continue;
      d.t += dt; if (d.t < 0) continue;
      const u = Math.min(1, d.t / d.dur), e = ease(u), a = 1 - e;
      const x = a * a * d.x0 + 2 * a * e * d.cx + e * e * T[0], y = a * a * d.y0 + 2 * a * e * d.cy + e * e * T[1], sc = u > 0.85 ? 1 + (u - 0.85) * 4 : 0.7 + 0.3 * Math.min(1, u * 5);
      d.el.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${sc.toFixed(2)})`;
      d.el.style.opacity = String(u < 0.12 ? u / 0.12 : u > 0.88 ? Math.max(0, (1 - u) / 0.12) : 1);
      if (u >= 1) { d.on = false; d.el.style.display = 'none'; state.flying--; state.landed++; tick(); }
    }
  }
  // put every dot away at once (a new dive, the band changed)
  function clear() { for (const d of pool) if (d.on) { d.on = false; d.el.style.display = 'none'; } state.flying = 0; }
  return { fed, step, clear, state, box, pool };
}
