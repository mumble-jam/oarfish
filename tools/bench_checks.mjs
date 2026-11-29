// The checks for the Workbench tidied (game/bench.js) and the Settings dial "Shed" in its chapter. Run by test_controls.mjs and tools/batch1_check.mjs.
// `ev` runs a function in the page, `check(name, ok, detail)` counts. The page must have a dive running.
export const BENCH_IDS = ['dev-grow', 'dev-keeper', 'dev-bloom', 'dev-fry', 'dev-sandflat', 'dev-reef', 'dev-kelpwood', 'dev-rest', 'dev-current', 'dev-shapes', 'dev-marker', 'dev-seal', 'dev-figures',
  'dev-frametime', 'dev-measure', 'dev-squid', 'dev-unlock', 'dev-forget', 'dev-lose', 'dev-cut', 'dev-sting', 'dev-crush', 'dev-grow1', 'dev-grow3', 'dev-tip', 'dev-mousejumps', 'dev-discs20', 'dev-discscap',
  'dev-discskinds', 'dev-discscatter', 'dev-discsdrop', 'dev-magnet', 'dev-mural-go', 'dev-mural-win', 'dev-mural-haul', 'dev-keeperstone', 'dev-octogarden', 'dev-crabtable', 'dev-shells3', 'dev-youngbiter',
  'dev-grownbiter', 'dev-humboldt', 'dev-spine', 'dev-swallower-bring', 'dev-swallower-tail', 'dev-octofright']; // every button the Workbench had with an id on 29 Nov, and the Spine's
export async function benchChecks(ev, check) {
  let s;
  // ---- every button is still there, once, under a heading; the containers that answer for their buttons whole; nothing left outside
  s = await ev((ids) => { const g = window.__game, B = window.__bench, root = document.querySelector('#pause .set.dev'), out = {};
    g.setPaused(true); window.__leaf.show('work');
    out.missing = ids.filter((id) => !document.getElementById(id) || !B.el.contains(document.getElementById(id)));
    out.twice = ids.filter((id) => document.querySelectorAll(`#${id}`).length !== 1);
    out.outside = [...root.querySelectorAll('button')].filter((b) => !B.el.contains(b)).map((b) => b.id || b.textContent);
    out.bands = document.querySelectorAll('#bench #dev-bands button').length; out.bring = document.querySelectorAll('#bench #dev-bring button').length;
    out.heads = [...B.el.querySelectorAll('.b-head .w')].map((h) => h.textContent);
    out.where = Object.fromEntries(['dev-kelpwood', 'dev-humboldt', 'dev-grow', 'dev-spine', 'dev-frametime', 'dev-bands', 'dev-bring'].map((id) => [id, B.groupOf(id)]));
    out.owed = document.getElementById('dev-owed')?.previousElementSibling?.id; out.rows = [...root.querySelectorAll(':scope > .row')].filter((r) => !r.hidden).length;
    return out; }, BENCH_IDS);
  check('the Workbench: every button it had keeps its id and is there once, under five headings by what it is for (Go to a place, Bring a creature, Give me things, Try an effect, Measure and show); the bands and the creatures to look at keep their rows; nothing is left outside',
    !s.missing.length && !s.twice.length && !s.outside.length && s.bands === 5 && s.bring >= 13 && s.heads.join('|') === 'Go to a place|Bring a creature|Give me things|Try an effect|Measure and show'
    && s.where['dev-kelpwood'] === 'go' && s.where['dev-humboldt'] === 'bring' && s.where['dev-grow'] === 'give' && s.where['dev-spine'] === 'try' && s.where['dev-frametime'] === 'show' && s.where['dev-bands'] === 'go' && s.where['dev-bring'] === 'bring' && s.owed === 'dev-fry' && s.rows === 0, JSON.stringify(s));
  // ---- a button in a closed group, pressed by its id, does what it did; a heading opens and closes, and is remembered; the Recent row
  s = await ev(() => { const g = window.__game, B = window.__bench, out = {}; const head = (id) => document.getElementById(`bench-${id}`), body = (id) => document.getElementById(`bench-${id}-body`);
    if (B.saved.open.give) head('give').click(); out.closed = body('give').hidden && document.getElementById('dev-grow').offsetParent === null;
    const segs = g.run.segs; document.getElementById('dev-grow').click(); out.grew = g.run.segs - segs; g.setPaused(true); window.__leaf.show('work');
    head('show').click(); out.opened = !body('show').hidden && head('show').getAttribute('aria-expanded') === 'true'; out.kept = JSON.parse(localStorage.getItem('oarfish.bench') || '{}').open?.show === true;
    document.getElementById('dev-shapes').click(); g.setPaused(true); window.__leaf.show('work'); B.draw();
    const proxies = [...document.querySelectorAll('#bench-recent button')]; out.recent = proxies.map((p) => p.textContent);
    out.stored = JSON.parse(localStorage.getItem('oarfish.bench') || '{}').recent;
    const was = document.getElementById('dev-shapes').getAttribute('aria-pressed'); proxies.find((p) => p.dataset.for === '#dev-shapes')?.click(); out.toggled = [was, document.getElementById('dev-shapes').getAttribute('aria-pressed')];
    g.setPaused(true); window.__leaf.show('work'); if (document.getElementById('dev-shapes').getAttribute('aria-pressed') === 'true') document.getElementById('dev-shapes').click();
    head('show').click(); g.setPaused(true); window.__leaf.show('work'); return out; });
  check('a button inside a closed heading, pressed by its id, works as before (Grow four segments: four more); a heading opens and closes and is remembered in the browser; the last used are kept in a Recent row whose buttons press the real ones',
    s.closed && s.grew === 4 && s.opened && s.kept && s.recent[0] === 'Show hit shapes' && s.recent.includes('Grow four segments') && s.stored[0] === '#dev-shapes' && s.toggled[0] !== s.toggled[1], JSON.stringify(s));
  // ---- the search: narrows as it is typed, marks the letters matched, opens what it found, finds a band by its number and name; Escape clears it
  s = await ev(() => { const B = window.__bench, f = B.find, type = (v) => { f.value = v; f.dispatchEvent(new Event('input')); }, vis = (id) => document.getElementById(id).offsetParent !== null, out = {};
    type('kelp'); out.kelp = { shown: [...B.el.querySelectorAll('.b-body button')].filter((b) => b.offsetParent !== null).map((b) => b.textContent), marked: [...document.querySelectorAll('#dev-kelpwood mark.b-hit')].map((m) => m.textContent).join(), text: document.getElementById('dev-kelpwood').textContent, grow: vis('dev-grow') };
    type('band 3'); out.band = [...document.querySelectorAll('#dev-bands button')].filter((b) => b.offsetParent !== null).map((b) => b.textContent);
    type('swallow'); out.sw = [...B.el.querySelectorAll('.b-body button')].filter((b) => b.offsetParent !== null).map((b) => b.id);
    type('zzzz'); out.none = !B.el.querySelector('.b-none').hidden;
    type('spine'); f.focus(); f.dispatchEvent(new KeyboardEvent('keydown', { code: 'ArrowDown', bubbles: true })); out.down = document.activeElement?.id;
    f.focus(); f.dispatchEvent(new KeyboardEvent('keydown', { code: 'Escape', bubbles: true })); out.cleared = { value: f.value, marks: B.el.querySelectorAll('.b-body mark').length, kelp: document.getElementById('dev-kelpwood').innerHTML, missing: B.el.querySelectorAll('.b-miss').length };
    return out; });
  check('the Workbench\'s search narrows the buttons as it is typed and marks the letters matched (kelp: the kelp forest alone; band 3: the third band; swallow: both black swallower buttons; nonsense: a line saying nothing is called that); Down goes to the first match; Escape clears it and every mark',
    s.kelp.shown.join() === 'Go to the kelp forest' && s.kelp.marked === 'kelp' && s.kelp.text === 'Go to the kelp forest' && !s.kelp.grow && s.band.join() === '3' && s.sw.join() === 'dev-swallower-bring,dev-swallower-tail' && s.none && s.down === 'dev-spine'
    && s.cleared.value === '' && s.cleared.marks === 0 && s.cleared.kelp === 'Go to the kelp forest' && s.cleared.missing === 0, JSON.stringify(s));
  // ---- a button another job adds later finds its heading by itself; the headings are on the way of the arrows and the D-pad
  s = await ev(async () => { const B = window.__bench, out = {};
    const row = document.createElement('div'); row.className = 'row'; const b = document.createElement('button'); b.type = 'button'; b.id = 'dev-later-test'; b.textContent = 'Go to the far reef'; row.append(b); document.getElementById('dev-msg').before(row);
    await new Promise((r) => setTimeout(r, 30)); out.later = B.groupOf('dev-later-test'); b.remove(); row.remove(); B.draw();
    const items = [...document.querySelectorAll('#pause .leaf button, #pause .leaf input')].filter((el) => !el.disabled && el.offsetParent !== null); out.heads = ['go', 'bring', 'give', 'try', 'show'].every((g) => items.includes(document.getElementById(`bench-${g}`)));
    out.find = items.includes(B.find); return out; });
  check('a Workbench button added later (as the next job\'s will be) goes under its heading by itself; every heading and the search box are on the way the arrows and the D-pad walk', s.later === 'go' && s.heads && s.find, JSON.stringify(s));
  // ---- the Settings dial "Shed": in the play settings (Controls, before Picture), one to three in whole steps, its words
  s = await ev(() => { window.__leaf.show('settings'); const d = document.getElementById('f-shed'), row = d.closest('.dial'), grps = [...document.querySelectorAll('.ch[data-ch="settings"] > .grp, .ch[data-ch="settings"] > .dial, .ch[data-ch="settings"] > .rw')];
    const at = grps.indexOf(row), groupBefore = grps.slice(0, at).filter((x) => x.classList.contains('grp')).map((x) => x.textContent).pop();
    return { min: d.min, max: d.max, step: d.step, label: row.querySelector('label').textContent, group: groupBefore, shown: d.offsetParent !== null }; });
  check('the Settings dial "Shed: segments given up" sits with the play settings (under Controls, not Picture), one to three in whole steps', s.min === '1' && s.max === '3' && s.step === '1' && s.label === 'Shed: segments given up' && s.group === 'Controls' && s.shown, JSON.stringify(s));
}
