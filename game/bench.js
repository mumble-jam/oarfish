// The Workbench tidied (the pause menu's Workbench chapter; the owner, 29 Nov: 'please, tidy up the workbench as well as it's becoming hard to use').
// About sixty buttons had been added job by job, each row where its job put it. Nothing a button does is touched here, nor its id: main.js makes every
// button and owns what it does, as before; this only moves them (the very elements, with their listeners) under a few headings by what the owner wants
// to do, adds a search box over them and a row of the last few used, and remembers which headings are open (localStorage['oarfish.bench']).
//   Go to a place / Bring a creature / Give me things / Try an effect / Measure and show   (BENCH.groups: which button goes where, by id, under a plain
//   sub-heading; a button nobody listed goes by its first word, BENCH.guess, so a button another job adds later finds a home by itself)
// The rows main.js made stay where they were, empty and hidden, so every id they had is still in the page. #dev-bands and #dev-bring are moved whole
// (their buttons have no ids and answer through the row). A button in a closed group is still in the page: a check that presses it by id with
// .click() is answered as before; a real click (Playwright's page.click) needs it shown: `__bench.reveal(id)` opens its group.
// Keys and the controller: the headings are buttons, in the order of the page, so the arrows and the D-pad walk them as anything else on the leaf, and
// Enter or Cross opens one; in the search box Down goes to the first match, Escape clears it.
export const BENCH = {
  recent: 6, // how many of the last used are kept in the Recent row
  open: { go: true }, // a new visitor's open headings
  groups: [
    { id: 'go', name: 'Go to a place', subs: [
      ['Go to a band', ['#dev-bands']],
      ['The descent', ['dev-nestgo']],
      ['Places in the first band', ['dev-bloom', 'dev-sandflat', 'dev-reef', 'dev-kelpwood', 'dev-octogarden', 'dev-crabtable']],
      ['By the rift', ['dev-riftgo', 'dev-gatego', 'dev-mural-go', 'dev-keeperstone']],
      ['The Mason', ['dev-mason-go', 'dev-mason-stone']],
      ['Landmarks', ['dev-lm-temple', 'dev-lm-ancestor', 'dev-lm-colonnade']],
      ['The 2nd band’s currents (a trial)', ['dev-cur-weak', 'dev-cur-strong', 'dev-cur-bonus', 'dev-cur-ride', 'dev-cur-cross', 'dev-currents', 'dev-water']],
      ['Hunters', ['dev-youngbiter', 'dev-barracuda', 'dev-dazzleslab']],
      ['Swarms', ['dev-ringpair']]] },
    { id: 'bring', name: 'Bring a creature', subs: [
      ['Keepers', ['dev-mason', 'dev-mason-half', 'dev-mason-naked', 'dev-mason-two', 'dev-lamplighter']],
      ['Hunters, awake', ['dev-grownbiter', 'dev-humboldt', 'dev-swallower-bring', 'dev-swallower-tail']],
      ['Bring one to look at (not in the dive yet)', ['#dev-bring']]] },
    { id: 'give', name: 'Give me things', subs: [
      ['Length', ['dev-grow', 'dev-grow1', 'dev-grow3']],
      ['Shells', ['dev-shells3', 'dev-unlock']],
      ['Favours', ['dev-favour']],
      ['Discs', ['dev-discs20', 'dev-discscap', 'dev-discskinds']],
      ['The mural', ['dev-mural-win', 'dev-mural-haul']]] },
    { id: 'try', name: 'Try an effect', subs: [
      ['The Spine’s kill', ['dev-spine']],
      ['The descent', ['dev-die', 'dev-savenow', 'dev-wipe']],
      ['Hurt me', ['dev-lose', 'dev-cut', 'dev-sting', 'dev-crush', 'dev-fry']],
      ['The world', ['dev-keeper', 'dev-octofright', 'dev-discscatter', 'dev-discsdrop', 'dev-figures', 'dev-forget']]] },
    { id: 'show', name: 'Measure and show', subs: [
      ['Switches', ['dev-shapes', 'dev-marker', 'dev-seal', 'dev-rings', 'dev-tip', 'dev-mousejumps', 'dev-magnet', 'dev-bed', 'dev-world', 'dev-slab', 'dev-riftway', 'dev-look']],
      ['Water light', ['dev-wlight', 'dev-contact']],
      ['The sand', ['dev-ripples', 'dev-puffs', 'dev-trails']], // (bed24, sand.js)
      ['This dive’s mix', ['dev-rest', 'dev-current']],
      ['Frame time', ['dev-frametime', 'dev-measure']]] },
  ],
  // a button no group lists: by its first words (a later job's button lands somewhere sensible), else Try an effect
  guess: [[/^go to/i, 'go'], [/^(bring|put)\b/i, 'bring'], [/^(give|grow|fill|unlock)\b/i, 'give'], [/^(show|measure|closed|resting|water)\b/i, 'show']],
  other: 'try', more: 'More',
};

const STYLE = `
#bench { display: flex; flex-direction: column; gap: 4px; }
#bench-find { width: 100%; box-sizing: border-box; margin: 2px 0 4px; padding: 5px 8px; font: italic 400 15px/1.2 var(--os, serif); color: inherit; background: transparent; border: 0; border-bottom: 1px solid color-mix(in srgb, var(--pi, #3b3026) 60%, transparent); outline: none; }
#bench-find:focus { border-bottom-color: var(--pi, #3b3026); box-shadow: 0 1px 0 var(--pi, #3b3026); }
#bench .b-grp { border-top: 1px solid color-mix(in srgb, var(--pi, #3b3026) 28%, transparent); }
#pause #bench .b-head { display: flex; align-items: baseline; gap: 8px; width: 100%; padding: 7px 2px 5px; background: none; border: 0; color: inherit; cursor: pointer; text-align: left; font: 400 13px/1 var(--os, serif); letter-spacing: 0.2em; text-transform: uppercase; }
#bench .b-head::before { content: '▸'; letter-spacing: 0; display: inline-block; width: 0.9em; }
#bench .b-head[aria-expanded="true"]::before { content: '▾'; }
#pause #bench .b-head .n { margin-left: auto; letter-spacing: 0.05em; text-transform: none; font-style: italic; opacity: 0.6; }
#bench .b-head:focus-visible, #bench .b-head:hover { box-shadow: 0 -1px 0 var(--pi, #3b3026) inset; }
#bench .b-body { display: flex; flex-direction: column; gap: 5px; padding: 2px 0 8px; }
#bench .b-sub { font: italic 400 13px/1.2 var(--os, serif); opacity: 0.72; margin-top: 2px; }
#bench .b-recent-cap { font: 400 12px/1 var(--os, serif); letter-spacing: 0.2em; text-transform: uppercase; opacity: 0.72; }
#bench mark.b-hit { background: color-mix(in srgb, var(--pi, #3b3026) 22%, transparent); color: inherit; border-bottom: 2px solid var(--pi, #3b3026); padding: 0; }
#bench .b-miss, #bench .b-gone { display: none !important; }
#bench .b-none { font: italic 400 14px/1.3 var(--os, serif); opacity: 0.7; }
`;

// root: the Workbench's `.set.dev` (main.js passes it); store: main.js's store ({ get(key, fallback), set(key, value) })
export function createBench(root, store) {
  if (!root) return null;
  const doc = root.ownerDocument, $ = (id) => doc.getElementById(id), saved = Object.assign({ recent: [], open: { ...BENCH.open } }, store?.get('oarfish.bench', {}) || {});
  const keep = () => store?.set('oarfish.bench', saved);
  if (!doc.getElementById('bench-style')) { const st = doc.createElement('style'); st.id = 'bench-style'; st.textContent = STYLE; doc.head.appendChild(st); }
  const el = (tag, cls, text) => { const e = doc.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };

  // ---- the frame: the search box, the Recent row, a heading and a body for each group
  const bench = el('div'); bench.id = 'bench';
  const find = el('input'); find.type = 'text'; find.id = 'bench-find'; find.placeholder = 'Find a tool…'; find.autocomplete = 'off'; find.spellcheck = false; find.setAttribute('aria-label', 'Find a tool on the Workbench');
  const recentCap = el('span', 'b-recent-cap', 'Recent'), recentRow = el('div', 'row wrap'); recentRow.id = 'bench-recent'; recentRow.setAttribute('role', 'group'); recentRow.setAttribute('aria-label', 'Recently used');
  const none = el('p', 'b-none', 'Nothing on the Workbench is called that.'); none.hidden = true;
  bench.append(find, recentCap, recentRow, none);
  const G = {}, home = {}; // G: group id -> { box, head, body, subs: name -> row }; home: button id or '#row' -> [group, sub]
  for (const g of BENCH.groups) {
    const box = el('section', 'b-grp'); box.dataset.g = g.id;
    const head = el('button', 'b-head'); head.type = 'button'; head.id = `bench-${g.id}`; head.append(el('span', 'w', g.name), el('span', 'n'));
    const body = el('div', 'b-body'); body.id = `bench-${g.id}-body`; head.setAttribute('aria-controls', body.id);
    box.append(head, body); bench.append(box);
    G[g.id] = { box, head, body, subs: {}, name: g.name };
    for (const [sub, ids] of g.subs) { for (const id of ids) home[id] = [g.id, sub]; }
    head.addEventListener('click', () => { if (find.value.trim()) return; setOpen(g.id, !isOpen(g.id)); });
  }
  root.prepend(bench);
  const isOpen = (g) => !!saved.open[g];
  function setOpen(g, on, remember = true) { if (remember) { saved.open[g] = on; keep(); } draw(); }

  // a sub-heading and its row in a group, made the first time something goes under it, in the order the table gives
  function rowFor(g, sub) {
    const grp = G[g]; if (grp.subs[sub]) return grp.subs[sub];
    const wrap = el('div', 'b-set'), cap = el('span', 'b-sub', sub), row = el('div', 'row wrap'); wrap.append(cap, row);
    const order = (BENCH.groups.find((x) => x.id === g)?.subs || []).map((x) => x[0]), at = order.indexOf(sub);
    const after = [...grp.body.children].find((c) => { const k = order.indexOf(c.dataset.sub); return k < 0 ? at >= 0 : at >= 0 && k > at; });
    wrap.dataset.sub = sub; grp.body.insertBefore(wrap, after || null);
    return (grp.subs[sub] = { wrap, row, cap });
  }
  const whereOf = (b) => { if (b.id && home[b.id]) return home[b.id]; const t = b.textContent.trim(); for (const [re, g] of BENCH.guess) if (re.test(t)) return [g, BENCH.more]; return [BENCH.other, BENCH.more]; };

  // ---- give every button of the Workbench (outside the frame) its place; called now and whenever a job adds one later
  let homing = false;
  function homeAll() {
    if (homing) return; homing = true;
    for (const id of ['dev-bands', 'dev-bring']) { const box = $(id); if (box && !bench.contains(box)) { const [g, sub] = home[`#${id}`]; const r = rowFor(g, sub); r.row.replaceWith(box); r.row = box; if (id === 'dev-bands') { const cap = $('dev-cap'); if (cap) { cap.textContent = sub; r.cap.replaceWith(cap); r.cap = cap; cap.classList.add('b-sub'); } } } }
    for (const b of [...root.querySelectorAll('button')]) {
      if (bench.contains(b)) continue;
      const [g, sub] = whereOf(b), r = rowFor(g, sub), next = b.nextElementSibling, tag = next && next.tagName !== 'BUTTON' && next.id === 'dev-owed' ? next : null; // (the fry's "Owed" stays beside its button)
      r.row.append(b); if (tag) r.row.append(tag);
    }
    for (const c of root.querySelectorAll(':scope > .cap, :scope > .row')) if (!c.querySelector('button')) c.hidden = true; // the old captions and the rows emptied
    homing = false; draw();
  }

  // ---- the last few used: buttons of their own that press the real one (which keeps its id where it lives)
  const keyOf = (b) => b.id ? `#${b.id}` : b.dataset.band != null ? `band:${b.dataset.band}` : b.dataset.bring ? `bring:${b.dataset.bring}` : null;
  const find1 = (k) => k.startsWith('#') ? $(k.slice(1)) : k.startsWith('band:') ? $('dev-bands')?.querySelector(`[data-band="${k.slice(5)}"]`) : k.startsWith('bring:') ? $('dev-bring')?.querySelector(`[data-bring="${k.slice(6)}"]`) : null;
  const labelOf = (b) => (b.dataset.band != null ? `Band ${b.textContent.trim()}` : b.textContent.trim());
  bench.addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b || b.classList.contains('b-head') || b.classList.contains('b-proxy')) return; used(b); }, true);
  function used(b) { const k = keyOf(b); if (!k) return; saved.recent = [k, ...saved.recent.filter((x) => x !== k)].slice(0, BENCH.recent); keep(); queueMicrotask(drawRecent); }
  function drawRecent() {
    recentRow.textContent = '';
    for (const k of saved.recent) { const t = find1(k); if (!t) continue; const p = el('button', 'b-proxy', labelOf(t)); p.type = 'button'; p.dataset.for = k; if (t.getAttribute('aria-pressed') != null) p.setAttribute('aria-pressed', t.getAttribute('aria-pressed')); p.disabled = t.disabled;
      p.addEventListener('click', () => { const r = find1(k); if (r) { used(r); r.click(); } }); recentRow.append(p); }
    recentCap.hidden = recentRow.hidden = !recentRow.children.length || !!find.value.trim();
  }

  // ---- the search: every word typed must be in a button's own words (a band's: its number and its name); the letters matched are marked
  const fold = (s) => s.toLowerCase().replace(/[’‘]/g, "'");
  function unmark(b) { if (b.querySelector('mark.b-hit')) b.textContent = b.textContent; }
  function mark(b, words) {
    const text = b.textContent, low = fold(text), hit = new Array(text.length).fill(false);
    for (const w of words) { let i = low.indexOf(w); while (i >= 0 && w) { for (let k = 0; k < w.length; k++) hit[i + k] = true; i = low.indexOf(w, i + w.length); } }
    if (!hit.some(Boolean)) { unmark(b); return; }
    b.textContent = ''; let k = 0; while (k < text.length) { let j = k; while (j < text.length && hit[j] === hit[k]) j++; const part = text.slice(k, j); b.append(hit[k] ? el('mark', 'b-hit', part) : doc.createTextNode(part)); k = j; }
  }
  function draw() {
    const words = fold(find.value).split(/\s+/).filter(Boolean), searching = words.length > 0; let shown = 0;
    for (const [gid, g] of Object.entries(G)) { let n = 0, total = 0;
      for (const s of Object.values(g.subs)) { let m = 0;
        for (const b of s.row.querySelectorAll('button')) { total++;
          const hay = `${fold(b.textContent)} ${fold(b.title || '')} ${b.dataset.band != null ? `band ${+b.dataset.band + 1}` : ''}`; // (its own words, and a band's number and name: not the headings', which matched everything under them)
          const ok = !searching || words.every((w) => hay.includes(w)); b.classList.toggle('b-miss', !ok);
          if (searching && ok) mark(b, words); else unmark(b); if (ok) m++; }
        s.wrap.classList.toggle('b-gone', (searching && !m) || !s.row.querySelector('button')); n += m; }
      const open = searching ? n > 0 : isOpen(gid); g.body.hidden = !open; g.box.classList.toggle('b-gone', searching && !n);
      g.head.setAttribute('aria-expanded', String(open)); g.head.querySelector('.n').textContent = searching ? `${n} of ${total}` : `${total}`; shown += n; }
    none.hidden = !searching || shown > 0; drawRecent();
  }
  find.addEventListener('input', draw);
  find.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && find.value) { find.value = ''; draw(); e.preventDefault(); e.stopPropagation(); }
    else if (e.code === 'ArrowDown' || e.code === 'Enter') { const first = [...bench.querySelectorAll('.b-body button')].find((b) => b.offsetParent !== null && !b.disabled); if (first) { first.focus(); e.preventDefault(); e.stopPropagation(); } }
  });

  homeAll();
  new MutationObserver(() => { if (!homing && [...root.querySelectorAll('button')].some((b) => !bench.contains(b))) homeAll(); }).observe(root, { childList: true, subtree: true });
  // reveal(id): open the group a button is in (for a real click from outside, as a check's); state: for the checks
  function reveal(id) { const b = $(id) || find1(id); const grp = b && Object.entries(G).find(([, g]) => g.body.contains(b)); if (grp) { saved.open[grp[0]] = true; keep(); draw(); } return !!grp; }
  return { reveal, draw, homeAll, groups: G, saved, find, el: bench, groupOf: (id) => { const b = $(id); const grp = b && Object.entries(G).find(([, g]) => g.body.contains(b)); return grp ? grp[0] : null; } };
}
