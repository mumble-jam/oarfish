// The game's look, as shipped since 6 Dec, and the old one (George, 6 Dec: 'take a look on my current colors setup and how i recolored the
// oarfish and make it the defaults … keep the current default as a preset somewhere in the workbench', then 'get all the lights and shadows as
// default as well'). The new look: his picture grade (grade.js DEFAULT), his belly and body on the oarfish (npc.js OARFISH_6DEC), the water light
// on with every dial at 1 (waterlight.js) and contact shadows on (contact.js). "As before 6 Dec": no picture filter, the fish's old belly and body,
// the water light and contact shadows off.
// The Workbench's `Look: new / as before 6 Dec` (main.js makes it) is kept in localStorage['oarfish.look'] ('before', or nothing for new).
// Turning it resets the Colours page, the water light (switch and dials) and contact shadows to that look, and forgets what they had stored;
// anything moved after that is stored and kept on top of it, as before.
// A page driven by a script (navigator.webdriver) keeps the old picture, water light and contact shadows unless it asks with ?look=1, so the
// older stills and timings still compare. The fish's colours are not part of that: a script sees the new ones (they are the shipped palette).
export const LOOK = { key: 'oarfish.look', flag: /[?&]look=1\b/ };
let before = (() => { try { return localStorage.getItem(LOOK.key) === 'before'; } catch { return false; } })();
const scripted = () => { try { return navigator.webdriver === true && !LOOK.flag.test(location.search); } catch { return false; } };
export const look = {
  get before() { return before; }, // the switch says "as before 6 Dec"
  fresh: () => !before && !scripted(), // the new look is the default here (the picture grade, the water light, contact shadows)
  set(old) { before = !!old; try { if (before) localStorage.setItem(LOOK.key, 'before'); else localStorage.removeItem(LOOK.key); } catch { /* a convenience only */ } },
  name: () => (before ? 'as before 6 Dec' : 'new'),
};
