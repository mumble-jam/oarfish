// The length gauge, redrawn as shell slots (George, 28 Nov: "this is the closest one, but i'd get rid of the text '3 of 4 slots' -- i think it's more
// or less obvious without words"; the design page "Oarfish length track", the figure "The game's own scale, regrouped into shell slots"; brief
// /home/claude/brief/hud/README.md). The plate's scale bar as before, a tick a segment, the head at the left, but:
//   a tall tick every third segment, so each place a shell can ride (shells.js SLOT_EVERY) is a cell, every other cell faintly filled;
//   over a cell with a shell, that shell's sign (the pause menu's, leaf.js SHELL_SIGN) in the shell's colour; over a free one, an empty socket;
//   past the end, the next cell still growing drawn dotted, with a dotted socket; the food toward the next segment a coral stub at the end (#scale-food);
//   over an open rift, the end the rift will take drawn dark (#scale-toll: CSS, from --segs and --toll on #scale, as before);
//   the length in metres under the middle, never moving. No "N of M slots": the cells say it.
// A bite (any loss: a bite, a shed tail, the rift's toll) breaks the end off where it happened: the broken piece falls away, the shells on it tumble
// off, the track holds still for `hold` seconds with its left end where it was, then glides to its new centre on a spring that stops just short of
// overshooting (the design page's default, "Beat, then settle"; its other choices were "Reprint", the track inked in again in its new place, and
// "Instant", both ends moving at once as the old bar did). Growth settles the same way. Reduced motion: instant, nothing falls.
// Everything here is drawing: what the body is, is main.js's. Numbers in TRACK.
import { SHELL_SIGN } from './leaf.js';

export const TRACK = {
  tall: 12, short: 5, // tick heights (px): every third segment, and the others
  fill: 5, fillAlpha: 0.32, // the faint fill along the foot of every other cell
  sign: 21, lift: 2, // a shell's sign (px across), and how far over the tall ticks it sits
  socket: 4, // the empty socket's half-size (a diamond)
  food: 3.5, // the coral stub's height
  hold: 0.25, spring: 170, damp: 0.86, // the beat before the track settles (s); the settle's spring and how near critical its damping is
  ink: '#06222e', // the line round a sign (the game's ink, as on the design page)
  pulse: 520, // ms: a sign pulsing once (the Spine's kill)
  want: { size: 5, drop: 4, fade: 0.6 }, // the mark of the length a strong current wants (currents.js): a small caret under the bar at that segment (px), and its fade (s)
};

const esc = (n) => +n.toFixed(2);
function signSvg(type, colour, size) {
  const s = SHELL_SIGN[type];
  if (!s) return `<svg viewBox="0 0 22 22" width="${size}" height="${size}"><circle cx="11" cy="11" r="7" fill="${colour}" stroke="${TRACK.ink}" stroke-width="1.1"/></svg>`;
  const pearl = type === 'pearl' ? `<circle cx="11" cy="8" r="4.5" fill="#eef4ff" stroke="${TRACK.ink}" stroke-width="1.1"/><path d="M8.6 6.4Q9.6 5 11 4.9" fill="none" stroke="${TRACK.ink}" stroke-width=".8" stroke-linecap="round"/>` : '';
  return `<svg viewBox="0 0 22 22" width="${size}" height="${size}" aria-hidden="true"><path d="${s[0]}" fill="${colour}" fill-rule="evenodd" stroke="${TRACK.ink}" stroke-width="1.1" stroke-linejoin="round"/><path d="${s[1]}" fill="none" stroke="${TRACK.ink}" stroke-width=".8" stroke-linecap="round" stroke-linejoin="round" opacity=".85"/>${pearl}</svg>`;
}

// root: #scale. Its children: .ruler (#scale-shells, #scale-bar, #scale-food, #scale-toll) and #len. opts: { every, max, colour(type), name(type) }
export function createTrack(root, opts) {
  const K = TRACK, every = opts.every, ruler = root.querySelector('.ruler'), shellsEl = root.querySelector('#scale-shells'), barEl = root.querySelector('#scale-bar'), lenEl = root.querySelector('#len');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const st = { key: '', segs: 0, shells: [], tick: 0, x: 0, v: 0, hold: 0, falls: 0, pulse: null, pulsed: 0 };
  let tickPx = 0; const readTick = () => { tickPx = parseFloat(getComputedStyle(root).getPropertyValue('--tick')) || 11; };
  readTick(); addEventListener('resize', () => { readTick(); st.key = ''; });

  function draw(n, shells) {
    const T = tickPx, H = K.tall, full = Math.floor(n / every) * every, next = full + every, w = n * T, base = H - 0.6;
    let s = '';
    for (let k = every; k <= full; k += every) if ((k / every) % 2) s += `<rect x="${(k - every) * T}" y="${H - K.fill}" width="${every * T}" height="${K.fill}" fill="currentColor" opacity="${K.fillAlpha}"/>`;
    s += `<path d="M0 ${base}H${w}" stroke="currentColor" stroke-width="1.2"/>`;
    for (let i = 0; i <= n; i++) { const x = Math.min(Math.max(i * T, 0.6), w - 0.6), tall = i % every === 0; s += `<path d="M${esc(x)} ${H - (tall ? K.tall : K.short)}V${H}" stroke="currentColor" stroke-width="${tall ? 1.2 : 1}"/>`; }
    if (n % every && next <= opts.max) { const fx = next * T; s += `<path class="next" d="M${w} ${base}H${fx}" stroke="currentColor" stroke-width="1" stroke-dasharray="1.5 2.5" opacity=".55"/><path class="next" d="M${fx} ${H - K.tall}V${H}" stroke="currentColor" stroke-width="1" stroke-dasharray="2 2" opacity=".55"/>`; }
    barEl.innerHTML = `<svg width="${w}" height="${H}" style="overflow: visible; display: block" aria-hidden="true">${s}</svg>`;
    // the shells' row: a sign over each cell that carries one, an empty socket over a free cell, a dotted one over the next still growing
    const D = K.socket, sockets = [], signs = [];
    for (let k = every; k <= full; k += every) { const sh = shells.find((x) => x.seg === k), cx = (k - every / 2) * T;
      if (sh) signs.push(`<i class="shell" data-seg="${k}" data-type="${sh.type}" style="left: ${esc(cx)}px; color: ${opts.colour(sh.type)}">${signSvg(sh.type, 'currentColor', Math.min(K.sign, every * T - 3))}</i>`);
      else sockets.push(`<i class="socket" data-seg="${k}" style="left: ${esc(cx)}px"><svg width="${2 * D + 2}" height="${2 * D + 2}" aria-hidden="true"><path d="M${D + 1} 1l${D} ${D}l-${D} ${D}l-${D}-${D}z" fill="none" stroke="currentColor" stroke-width="1.1"/></svg></i>`); }
    if (n % every && next <= opts.max) sockets.push(`<i class="socket next" style="left: ${esc((next - every / 2) * T)}px"><svg width="${2 * D + 2}" height="${2 * D + 2}" aria-hidden="true"><path d="M${D + 1} 1l${D} ${D}l-${D} ${D}l-${D}-${D}z" fill="none" stroke="currentColor" stroke-width="1" stroke-dasharray="1.5 1.5"/></svg></i>`);
    shellsEl.innerHTML = signs.join('') + sockets.join(''); // (the signs first: a check reads the first one's colour)
    ruler.style.width = `${w}px`;
    root.setAttribute('aria-label', `Body length: ${n} segments${shells.length ? `, with ${shells.map((x) => opts.name(x.type)).join(', ')}` : ''}`);
  }
  // the end broken off: the piece of track from `from` to `to` segments falls away, and the shells that rode on it tumble off
  function breakOff(to, from, lost) {
    if (calm.matches || from <= to) return;
    const T = tickPx, H = K.tall, rx = ruler.offsetLeft + st.x, ry = ruler.offsetTop, n = from - to;
    let t = `<path d="M0 ${H - 0.6}H${n * T}" stroke="currentColor" stroke-width="1.2"/>`;
    for (let i = to; i <= from; i++) t += `<path d="M${(i - to) * T} ${H - (i % every === 0 ? K.tall : K.short)}V${H}" stroke="currentColor" stroke-width="1"/>`;
    const piece = document.createElement('i'); piece.className = 'track-fall'; piece.style.cssText = `left: ${rx + to * T}px; top: ${ry}px; --r: ${n > 2 ? 18 : -12}deg`;
    piece.innerHTML = `<svg width="${n * T + 2}" height="${H}" style="overflow: visible; display: block" aria-hidden="true">${t}</svg>`; root.appendChild(piece); st.falls++;
    piece.addEventListener('animationend', () => piece.remove()); // (on its own clock, which the page's pictures can stop)
    lost.forEach((sh, j) => { const d = document.createElement('i'); d.className = 'track-lost'; d.style.cssText = `left: ${rx + (sh.seg - every / 2) * T}px; top: ${ry - K.lift - K.sign}px; color: ${opts.colour(sh.type)}; --dx: ${(j % 2 ? -1 : 1) * (10 + j * 6)}px; animation-delay: ${j * 60}ms`;
      d.innerHTML = signSvg(sh.type, 'currentColor', K.sign); root.appendChild(d); d.addEventListener('animationend', () => d.remove()); });
    root.classList.remove('jolt'); void root.offsetWidth; root.classList.add('jolt');
  }
  // each frame. v: { segs, food (0..1 of the next segment), toll (segments), low, shells: [{ type, seg }], metres }
  function update(dt, v) {
    root.style.setProperty('--segs', v.segs); root.style.setProperty('--food', v.food); root.style.setProperty('--toll', v.toll);
    root.classList.toggle('tolled', v.toll > 0); root.classList.toggle('low', !!v.low);
    const key = `${v.segs}|${v.shells.map((x) => `${x.type}@${x.seg}:${opts.colour(x.type)}`).join(',')}|${tickPx}`;
    if (key !== st.key) {
      const was = st.segs;
      if (was && v.segs !== was) { // the left end stays where it was for the beat, then the track settles
        if (v.segs < was) breakOff(v.segs, was, st.shells.filter((x) => x.seg > v.segs));
        if (!calm.matches) { st.x -= ((was - v.segs) * tickPx) / 2; st.hold = K.hold; } } // (centred, a shorter track's left end moves right by half the loss: held back by as much)
      st.key = key; st.segs = v.segs; st.shells = v.shells.map((x) => ({ ...x })); draw(v.segs, v.shells);
    }
    if (st.hold > 0) st.hold -= dt;
    else if (st.x || st.v) { const k = K.spring, c = 2 * Math.sqrt(k) * K.damp, a = -k * st.x - c * st.v; st.v += a * dt; st.x += st.v * dt; if (Math.abs(st.x) < 0.05 && Math.abs(st.v) < 0.05) st.x = st.v = 0; }
    ruler.style.transform = st.x ? `translateX(${st.x.toFixed(2)}px)` : '';
    const m = `${v.metres.toFixed(1)} m`; if (lenEl.textContent !== m) lenEl.textContent = m;
    if (st.pulse) { // a shell's sign pulsing once (the Spine's kill): after the frame's drawing, so a loss in the same frame does not wipe it
      for (const el of shellsEl.querySelectorAll(`.shell[data-type="${st.pulse}"]`)) { st.pulsed++;
        el.animate?.(calm.matches ? [{ filter: 'none' }, { filter: `drop-shadow(0 0 5px ${opts.colour(st.pulse)}) brightness(1.4)` }, { filter: 'none' }]
          : [{ transform: 'translateX(-50%) scale(1)', filter: 'none' }, { transform: 'translateX(-50%) translateY(-4px) scale(1.8)', filter: `drop-shadow(0 0 6px ${opts.colour(st.pulse)}) brightness(1.4)`, offset: 0.25 }, { transform: 'translateX(-50%) scale(1)', filter: 'none' }],
          { duration: K.pulse, easing: 'ease-out' }); }
      st.pulse = null; }
  }
  // the length a strong current wants, near one (main.js, currents.js): a small caret under the bar at that segment's tick, a dotted stalk up to the
  // bar; filled when the body reaches it, hollow when it is short of it (so it reads without colour: the bar stops before a hollow mark). null: none.
  const wantEl = document.createElement('i'); wantEl.className = 'track-want'; wantEl.setAttribute('aria-hidden', 'true');
  wantEl.style.cssText = `position: absolute; top: 100%; width: 0; height: 0; pointer-events: none; opacity: 0; transition: opacity ${K.want.fade}s;`;
  ruler.appendChild(wantEl); const wst = { n: null, ok: null, px: -1 };
  function want(n) {
    if (n == null) { if (wst.n !== null || wst.ok === null) { wantEl.style.opacity = '0'; wst.n = null; wst.ok = false; root.removeAttribute('data-want'); } return; }
    const ok = st.segs >= n, px = n * tickPx;
    if (n !== wst.n || ok !== wst.ok || px !== wst.px) { const W = K.want.size, D = K.want.drop;
      wantEl.style.left = `${px}px`;
      wantEl.innerHTML = `<svg width="${2 * W + 2}" height="${W + D + 2}" style="position: absolute; left: ${-W - 1}px; top: ${-2}px; overflow: visible" aria-hidden="true"><path d="M${W + 1} 0V${D}" stroke="currentColor" stroke-width="1" stroke-dasharray="1.5 1.5"/><path d="M${W + 1} ${D}l${W} ${W}h${-2 * W}z" fill="${ok ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="1.1" stroke-linejoin="round"/></svg>`;
      Object.assign(wst, { n, ok, px }); root.dataset.want = `${n}${ok ? '' : ' short'}`; }
    wantEl.style.opacity = '0.9';
  }
  // a shell's sign pulses once, on the next frame (main.js: the Spine's kill)
  function pulse(type) { st.pulse = type; }
  // a new dive, or anything that is not a loss (the body set by a tool): no fall, no settle
  function reset() { st.key = ''; st.segs = 0; st.x = st.v = st.hold = 0; st.shells = []; for (const el of root.querySelectorAll('.track-fall, .track-lost')) el.remove(); }
  return { update, reset, pulse, want, state: st, get tick() { return tickPx; }, get wanting() { return wst.n; } };
}
