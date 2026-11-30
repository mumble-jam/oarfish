// Run any browser tool with look switches set in localStorage before every page loads (an init script on every page and context it opens).
//   OARFISH_LS='{"oarfish.wlight":{"on":true,"caus":1,"loss":1,"fog":1},"oarfish.riftlook":"darkness"}' node --import ./tools/with_switches.mjs tools/test_quick.mjs
// Each key is written as JSON on every load of every page (so a check that changes a switch and reloads sees it set again). The suites never turn
// the trial switches on; this is how they are run with them on, without touching the suites.
import { chromium } from 'playwright';
const LS = JSON.parse(process.env.OARFISH_LS || '{}');
const script = (ls) => { try { for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage may be refused */ } };
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const browser = await launch(...a);
  const newContext = browser.newContext.bind(browser), newPage = browser.newPage.bind(browser);
  browser.newContext = async (...o) => { const c = await newContext(...o); await c.addInitScript(script, LS); return c; };
  browser.newPage = async (...o) => { const p = await newPage(...o); await p.addInitScript(script, LS); return p; };
  return browser;
};
console.log('[with_switches]', JSON.stringify(LS));
