// The picture's colours (George, 5 Dec: 'basic gamma sliders in the settings … I'd prefer overall more vibrant colours in this game. We should not
// cross the line of oversaturation, and that's why I need those sliders'). A grade laid over the finished picture as a filter on the game's canvas
// only (never the menus, the cards or the HUD): CSS saturate / contrast / brightness, and an inline SVG filter (made here, at run time) for the
// midtones (gamma), the warmth and the vibrance. Nothing in the scene, its materials, lights or the renderer is touched.
// Every slider at neutral (GRADE[k].n) = no filter set on the canvas at all ("no filter": what Hold to compare shows).
// The default since 6 Dec is George's own grade (DEFAULT below), so a new visitor gets it with no action; "as before 6 Dec" (look.js, the Workbench's
// `Look: new / as before 6 Dec`) and a page driven by a script (unless ?look=1) start at neutral instead. Reset goes to whichever of the two is the
// default here. Kept in localStorage['oarfish.grade']: nothing stored at the default, anything else stored (neutral included). Settings has one row, "Colours", which opens a page of its own on the leaf's right page; on that page
// the left page and the veil step aside so the dive is seen beside it while a slider is dragged.
// Vibrance is honest: it measures how coloured each pixel is (the summed distance of R, G and B from its brightness) and pushes a pixel away from
// grey by `vib` times a weight that is 1 for grey and falls to 0 for strong colours (VIB.full), so dull water gains colour and what is already
// vivid is left as it is.

import { look as gameLook } from './look.js';

export const GRADE = { // n: neutral (no change); every value as shown on the page and in the copy line
  sat: { name: 'Saturation', min: 0.7, max: 1.6, n: 1, lo: 'greyer', hi: 'more colour', note: 'All colours together, stronger or weaker. Past about 1.3 the bright ones start to glare: use Vibrance for the dull ones instead.' },
  vib: { name: 'Vibrance', min: 0, max: 1, n: 0, lo: 'off', hi: 'dull colours lifted', note: 'Lifts the dull, greyish colours and leaves the vivid ones as they are: the guard against oversaturation.' },
  con: { name: 'Contrast', min: 0.8, max: 1.3, n: 1, lo: 'flatter', hi: 'punchier', note: 'Darks darker and lights lighter, or the other way.' },
  bri: { name: 'Brightness', min: 0.8, max: 1.25, n: 1, lo: 'darker', hi: 'brighter', note: 'The whole picture, lighter or darker.' },
  gam: { name: 'Midtones', min: 0.75, max: 1.35, n: 1, lo: 'darker', hi: 'lighter', note: 'Gamma: lifts or sinks the middle tones and leaves black and white where they are.' },
  warm: { name: 'Warmth', min: -1, max: 1, n: 0, lo: 'cooler', hi: 'warmer', note: 'A tint over everything: toward blue, or toward amber.' },
};
export const DEFAULT = { sat: 1, vib: 0.25, con: 1.15, bri: 0.96, gam: 0.96, warm: 0.08 }; // George's grade, 6 Dec: the shipped look
const KEYS = Object.keys(GRADE);
const STEP = 0.01, KEY_STEP = 0.05; // a drag lands on hundredths; an arrow key moves 0.05 (with Shift 0.01)
const WARM = 0.08; // warmth ±1: red and blue gains of 1 ± 0.08
const VIB = { full: 0.75, scale: 1 / 1.2 }; // the weight is 0 from a summed chroma of full / scale (about 0.9: a clear blue or red) up
const STORE = 'oarfish.grade';

const neutral = () => Object.fromEntries(KEYS.map((k) => [k, GRADE[k].n]));
const base = () => (gameLook.fresh() ? { ...DEFAULT } : neutral()); // the default here: George's grade, or no filter (as before 6 Dec, or a script)
const same = (a, b) => KEYS.every((k) => Math.abs(a[k] - b[k]) < 1e-9);
const clampTo = (k, v) => { const g = GRADE[k], n = Number(v); return Number.isFinite(n) ? Math.min(g.max, Math.max(g.min, Math.round(n / STEP) * STEP)) : g.n; };
function load() { const v = base(); try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s) for (const k of KEYS) if (k in s) v[k] = clampTo(k, s[k]); } catch { /* a convenience only */ } return v; }
function save(v) { try { if (same(v, base())) localStorage.removeItem(STORE); else localStorage.setItem(STORE, JSON.stringify(v)); } catch { /* a convenience only */ } }
const isNeutral = (v) => KEYS.every((k) => Math.abs(v[k] - GRADE[k].n) < 1e-9);
const fmt = (k, v) => (k === 'warm' ? `${v >= 0 ? '+' : '−'}${Math.abs(v).toFixed(2)}` : v.toFixed(2));
export const codeOf = (v) => KEYS.map((k) => `${k} ${fmt(k, v[k])}`).join(' · ');

// ---- the SVG filter: one <svg> of size 0 in the body, its <filter> rewritten when gamma, warmth or vibrance changes
const SVGNS = 'http://www.w3.org/2000/svg';
let svgFilter = null;
function svgParts(v) {
  const parts = [];
  let src = 'SourceGraphic', n = 0;
  const step = (html) => { n++; parts.push(html.replace('%IN%', src).replace('%OUT%', `s${n}`)); src = `s${n}`; };
  if (v.vib > 0) { // vibrance (see the head of the file); every stage in sRGB as the CSS functions are
    const L = [0.2126, 0.7152, 0.0722], row = (i) => [0, 1, 2].map((j) => (((i === j ? 1 : 0) - L[j]) / 2).toFixed(4)).join(' ') + ' 0 0.5';
    const w = Array.from({ length: 17 }, (_, i) => { const t = i / 16, s = Math.min(1, t / VIB.full); return Math.pow(1 - s, 1.5).toFixed(4); }).join(' ');
    const c = VIB.scale.toFixed(4);
    parts.push(`<feColorMatrix in="SourceGraphic" type="matrix" result="vd" values="${row(0)} ${row(1)} ${row(2)} 0 0 0 1 0"/>`, // 0.5 + (channel − luma) / 2
      '<feComponentTransfer in="vd" result="va"><feFuncR type="table" tableValues="1 0 1"/><feFuncG type="table" tableValues="1 0 1"/><feFuncB type="table" tableValues="1 0 1"/></feComponentTransfer>', // |channel − luma|
      `<feColorMatrix in="va" type="matrix" result="vc" values="${c} ${c} ${c} 0 0 ${c} ${c} ${c} 0 0 ${c} ${c} ${c} 0 0 0 0 0 1 0"/>`, // summed: how coloured, in every channel
      `<feComponentTransfer in="vc" result="vw"><feFuncR type="table" tableValues="${w}"/><feFuncG type="table" tableValues="${w}"/><feFuncB type="table" tableValues="${w}"/></feComponentTransfer>`, // the weight: 1 grey, 0 vivid
      '<feComposite in="vw" in2="vd" operator="arithmetic" k1="1" k2="-0.5" k3="0" k4="0.5" result="vx"/>', // 0.5 + weight × (channel − luma) / 2
      `<feComposite in="SourceGraphic" in2="vx" operator="arithmetic" k1="0" k2="1" k3="${(2 * v.vib).toFixed(4)}" k4="${(-v.vib).toFixed(4)}" result="v0"/>`); // + vib × weight × (channel − luma)
    src = 'v0';
  }
  if (Math.abs(v.gam - 1) > 1e-9) { const e = (1 / v.gam).toFixed(4); step(`<feComponentTransfer in="%IN%" result="%OUT%"><feFuncR type="gamma" exponent="${e}"/><feFuncG type="gamma" exponent="${e}"/><feFuncB type="gamma" exponent="${e}"/></feComponentTransfer>`); }
  if (Math.abs(v.warm) > 1e-9) { const r = (1 + WARM * v.warm).toFixed(4), b = (1 - WARM * v.warm).toFixed(4), gg = (1 + WARM * 0.15 * v.warm).toFixed(4);
    step(`<feColorMatrix in="%IN%" type="matrix" result="%OUT%" values="${r} 0 0 0 0 0 ${gg} 0 0 0 0 0 ${b} 0 0 0 0 0 1 0"/>`); }
  return parts.length ? parts.join('') : null;
}
export function filterOf(v) { // the canvas's filter string for these values ('' at neutral); makes or rewrites the SVG filter as needed
  if (isNeutral(v)) return '';
  const out = [], inner = svgParts(v);
  if (inner) {
    if (!svgFilter) {
      const svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('width', '0'); svg.setAttribute('height', '0');
      svg.style.cssText = 'position:absolute;width:0;height:0;overflow:hidden;pointer-events:none';
      svgFilter = document.createElementNS(SVGNS, 'filter'); svgFilter.id = 'oarfish-grade'; svgFilter.setAttribute('color-interpolation-filters', 'sRGB');
      svgFilter.setAttribute('x', '0'); svgFilter.setAttribute('y', '0'); svgFilter.setAttribute('width', '1'); svgFilter.setAttribute('height', '1');
      svg.append(svgFilter); document.body.append(svg);
    }
    if (svgFilter.innerHTML !== inner) svgFilter.innerHTML = inner;
    out.push('url(#oarfish-grade)');
  }
  if (Math.abs(v.sat - 1) > 1e-9) out.push(`saturate(${v.sat.toFixed(2)})`);
  if (Math.abs(v.con - 1) > 1e-9) out.push(`contrast(${v.con.toFixed(2)})`);
  if (Math.abs(v.bri - 1) > 1e-9) out.push(`brightness(${v.bri.toFixed(2)})`);
  return out.join(' ');
}

// the page's look; injected once (index.html untouched). On the Colours page the veil and the left page step aside so the dive shows beside it.
const CSS = `
#pause[data-ch="colours"] .ch[data-ch="colours"] { display: flex; }
#pause[data-ch="colours"] { background: transparent; backdrop-filter: none; -webkit-backdrop-filter: none; }
#pause[data-ch="colours"]:not(.single) .leaf { background: none; box-shadow: none; }
#pause[data-ch="colours"]:not(.single) .verso { visibility: hidden; }
#pause[data-ch="colours"]:not(.single) .recto { background: var(--pp) url(menu/paper.jpg) right center / 200% 100% no-repeat; box-shadow: 0 34px 90px rgba(2, 16, 24, 0.6), 0 3px 10px rgba(2, 16, 24, 0.4); }
#pause.single[data-ch="colours"] { place-items: end center; place-content: end center; }
#pause.single[data-ch="colours"] .leaf, #pause.single[data-ch="colours"] .leaf > section { height: auto; }
#pause .leaf button.rw#f-colours { width: 100%; }
.leaf .ch[data-ch="colours"] .dial > label b { font-weight: 400; font-variant-numeric: lining-nums tabular-nums; color: var(--pq); margin-left: 0.5em; }
.leaf .gr-code { margin-top: 14px; font: 400 16px/1.3 var(--os); font-variant-numeric: lining-nums tabular-nums; user-select: text; -webkit-user-select: text; }
.leaf .gr-acts { display: flex; align-items: center; gap: 18px; margin-top: 12px; flex-wrap: wrap; }
#pause .leaf .gr-acts button { position: relative; padding: 7px 0; font: 400 14px/1 var(--font-caps); letter-spacing: 0.2em; white-space: nowrap; touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none; }
#pause .leaf .gr-acts button:focus::before, #pause .leaf .gr-acts button:hover::before { opacity: 1; }
#pause .leaf .gr-acts button.held { text-decoration: underline; text-underline-offset: 6px; }
`;

// main.js calls this once, with the dive's canvas: applies the kept grade at once and builds the Settings row and the Colours page
export function mountGrade({ canvas }) {
  const v = load(), $ = (id) => document.getElementById(id);
  let comparing = false;
  const apply = () => { canvas.style.filter = comparing ? '' : filterOf(v); };
  apply();
  const api = { get values() { return { ...v }; }, get filter() { return canvas.style.filter; }, code: () => codeOf(v), GRADE, DEFAULT,
    // the Workbench's Look switch (main.js): back to that look's default, nothing stored
    reset() { try { localStorage.removeItem(STORE); } catch { /* a convenience only */ } Object.assign(v, base()); for (const k of KEYS) if (inputs[k]) inputs[k].value = v[k]; apply(); show(); } };
  const inputs = {}, nums = {}; let show = () => {};
  window.__grade = api; // for the checks
  const settings = document.querySelector('#pause .ch[data-ch="settings"]'), pause = $('pause');
  if (!settings || !pause) return api;
  if (!$('grade-style')) { const st = document.createElement('style'); st.id = 'grade-style'; st.textContent = CSS; document.head.append(st); }

  // the row in Settings, under Picture, after Screen shake
  const row = document.createElement('button'); row.type = 'button'; row.className = 'rw'; row.id = 'f-colours';
  const nm = document.createElement('span'); nm.className = 'nm'; nm.textContent = 'Colours';
  const ld = document.createElement('i'); ld.className = 'ld';
  const vl = document.createElement('span'); vl.className = 'vl';
  const fn = document.createElement('span'); fn.className = 'fn'; fn.textContent = 'Saturation, vibrance, contrast and the rest, for the whole picture. Opens a page beside the dive, so you can see the water as you set them.';
  row.append(nm, ld, vl, fn);
  ($('f-shake')?.closest('.dial') || settings.querySelector('.lf-foot'))?.[$('f-shake') ? 'after' : 'before'](row);

  // the page
  const page = document.createElement('div'); page.className = 'ch'; page.dataset.ch = 'colours';
  const h = document.createElement('h3'); h.textContent = 'Colours.';
  const cap = document.createElement('div'); cap.className = 'grp'; cap.textContent = 'The picture';
  page.append(h, cap);
  for (const k of KEYS) {
    const g = GRADE[k], d = document.createElement('div'); d.className = 'dial';
    const lab = document.createElement('label'); lab.htmlFor = `g-${k}`; lab.textContent = g.name;
    const num = document.createElement('b'); lab.append(num); nums[k] = num;
    const inp = document.createElement('input'); inp.type = 'range'; inp.id = `g-${k}`; inp.min = g.min; inp.max = g.max; inp.step = STEP; inp.value = v[k];
    const lo = document.createElement('span'); lo.className = 'lo'; lo.textContent = g.lo;
    const hi = document.createElement('span'); hi.className = 'hi'; hi.textContent = g.hi;
    const p = document.createElement('p'); p.textContent = g.note;
    d.append(lab, inp, lo, hi, p); page.append(d); inputs[k] = inp;
    inp.addEventListener('input', () => { v[k] = clampTo(k, inp.value); changed(); });
    inp.addEventListener('keydown', (e) => { // left / right: 0.05, with Shift 0.01
      if (e.code !== 'ArrowLeft' && e.code !== 'ArrowRight') return;
      e.preventDefault(); e.stopPropagation();
      v[k] = clampTo(k, v[k] + (e.code === 'ArrowRight' ? 1 : -1) * (e.shiftKey ? STEP : KEY_STEP)); inp.value = v[k];
      inp.dispatchEvent(new Event('input', { bubbles: true })); // (the leaf's dial tick)
    });
    inp.addEventListener('pointerup', () => inp.blur());
  }
  const code = document.createElement('p'); code.className = 'gr-code'; code.id = 'g-code';
  const acts = document.createElement('div'); acts.className = 'gr-acts';
  const mk = (id, text) => { const b = document.createElement('button'); b.type = 'button'; b.id = id; b.textContent = text; return b; };
  const bCompare = mk('g-compare', 'Hold to compare'), bReset = mk('g-reset', 'Reset'), bCopy = mk('g-copy', 'Copy values'), bBack = mk('g-back', 'Back to Settings');
  const lz = () => { const i = document.createElement('i'); i.className = 'lz'; i.setAttribute('aria-hidden', 'true'); return i; };
  acts.append(bCompare, lz(), bReset, lz(), bCopy, lz(), bBack);
  const foot = document.createElement('div'); foot.className = 'lf-foot'; foot.append(document.createElement('p'));
  page.append(code, acts, foot);
  settings.after(page);

  show = () => {
    for (const k of KEYS) nums[k].textContent = fmt(k, v[k]);
    code.textContent = codeOf(v);
    vl.textContent = same(v, base()) ? (gameLook.before ? 'as before 6 Dec' : 'as shipped') : 'graded';
  };
  function changed() { apply(); save(v); show(); }
  show();

  const leaf = () => window.__leaf;
  const open = () => pause.classList.contains('on');
  const onPage = () => pause.dataset.ch === 'colours';
  function toSettings() { leaf()?.show('settings', true); row.focus({ preventScroll: true }); }
  row.addEventListener('click', () => {
    const L = leaf(); if (!L) return;
    if (!L.__graded) { const back = L.back; L.back = () => (onPage() && open() ? (toSettings(), true) : back()); L.__graded = true; } // ○ on a controller: back to Settings first
    L.show('colours', true); L.sfx?.play('turn');
    $('ch-settings')?.setAttribute('aria-current', 'true'); // the chapter in hand is still Settings
  });
  bBack.addEventListener('click', toSettings);
  bReset.addEventListener('click', () => { Object.assign(v, base()); for (const k of KEYS) inputs[k].value = v[k]; changed(); });
  bCopy.addEventListener('click', async () => {
    const text = codeOf(v), p = foot.firstChild;
    try { await navigator.clipboard.writeText(text); p.textContent = `Copied: ${text}`; }
    catch { const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); p.textContent = 'Copying was blocked here. The values above are selected: copy them from there.'; }
  });
  // Compare: the picture with no grade while held (mouse, touch, Space or Enter)
  const hold = (on) => { if (comparing === on) return; comparing = on; bCompare.classList.toggle('held', on); apply(); };
  bCompare.addEventListener('pointerdown', (e) => { hold(true); bCompare.setPointerCapture?.(e.pointerId); });
  for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) bCompare.addEventListener(ev, () => hold(false));
  bCompare.addEventListener('contextmenu', (e) => e.preventDefault());
  bCompare.addEventListener('keydown', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); if (!e.repeat) hold(true); } });
  bCompare.addEventListener('keyup', (e) => { if (e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); hold(false); } });
  bCompare.addEventListener('blur', () => hold(false));
  bCompare.addEventListener('click', (e) => e.preventDefault());
  // the left arrow on the page's buttons goes back to Settings, not to the left page (before the leaf's own listener)
  addEventListener('keydown', (e) => {
    if (!open() || !onPage() || e.code !== 'ArrowLeft' || e.altKey || e.ctrlKey || e.metaKey) return;
    const at = document.activeElement; if (!at || !page.contains(at) || at.type === 'range') return;
    e.preventDefault(); e.stopImmediatePropagation(); toSettings();
  }, true);
  // the picture comes back whole when the leaf closes with Compare held
  new MutationObserver(() => { if (!open()) hold(false); }).observe(pause, { attributes: true, attributeFilter: ['class'] });
  return api;
}
