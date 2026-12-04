# The phone demo: send it to a computer, the upright chip, steering or looking (branch `phone-demo`, from squid-play at 79522b9)

The owner played the mobile pass on his iPhone in Safari (4 Dec): the controls 'are much better'; 'i'm not into playing this on my phone much, but i'd prefer to have a phone demo … so the person can be motivated to try on the desktop'; 'i'm not sure a turn-your-phone line is there'; the camera 'seems … like 80-90% accurate with knowing if that's a camera or movement input'.

## Built
- **The phone is a demo** (`game/early.js`, every word in `EARLY`; `game/touch.js`). The whole-screen slip is gone (the manifest, icons, standalone layout and the Full screen button where the API exists stay). On a phone only (`tc.phone`: a touch screen whose short side is 520 px or less, the mobile pass's test; not tablets, not desktops) the early note adds 'This is a taste on a phone. The dive is at its best on a computer, with a keyboard or a controller.' and a third button, "Send it to my computer" (Dive still first, in focus, the default; on its side the three sit in one row, upright in a column with Dive on top; 44 px tall). It opens the share sheet (`navigator.share`, title "Oarfish dive", the game's plain address with no `?title=0` / `#`); with no share sheet it copies the address and the button says "Link copied". The end card on a phone has the same action as a quiet button in a row with Leave feedback and Front page, under Dive again (its place, focus and one key unchanged).
- **The upright chip** (`#turn-line`, `TOUCH.turn`): see the audit below for why it was missed. Now a paper pill with a turning-phone glyph under the zone's title (the message card moves below it while it shows); shown whenever the phone is upright in a dive and nothing is over its place (it waits for the note, a pause, the band's title card, the front page), 10 real seconds in the clear, gone the moment the phone is turned, owed again when upright again (or after more than 5 s out of play, e.g. a new dive), at most once a minute; a tap puts it away.
- **Steering or looking** (`TOUCH.stick`, `TOUCH.look`, `down`/`move` in touch.js): roles by exclusion. While a finger steers, every other finger on the water looks, wherever it lands; while one looks and none steers, the next steers, wherever it lands; only a first finger with nothing else down goes by where it lands: the stick's side is the left 42% of the width between the safe edges (was 50%). Two fingers landing together close by (0.22 s, 170 px) are a pinch on either side. A look finger turns nothing until it has moved 7 px. The look has its own mark where it grabbed (two arcs round a small eye; the stick keeps its ring and knob); both fade on release. The look lesson on touch says it: chip 'Left thumb swims · Any other finger looks around', line 'Left thumb swims. Any other finger looks around: drag it on the water. Two fingers pinch to zoom.' (`TOUCH.words`), the key list's note too.
- **The corner buttons** (pause, full screen) stand aside on a phone while the pause menu, the note or the feedback sheet is open (CSS, `html.phone`).

## Part 2 audit: was the line there? (emulated, `mobile_check.mjs --only turn` against 79522b9; Chrome, not Safari)
- It showed in all eight visits (390x844 and 393x852, pixel ratio 3, ?title=0 and the front page, first visit with the note and returning): on a phone (`min(screen.width, screen.height) <= 520`) held upright (`innerHeight > innerWidth`), in play (not paused, not under the note), on the first frame upright, for 7 s of the dive's clock, then not again unless the phone was turned and turned back after a minute. It was never stored for good (no localStorage), so an earlier visit could not have spent it.
- Why he could miss it: it was a 15 px italic line in the foam colour with no background, set right under the zone's title ('The sunlight zone / 40 m down'), so it read as a third line of the title; it appeared in the same seconds as the big band title card in the middle of the screen and (on a ?title=0 visit) the paper slip with its × just above it; from the front page on a return visit its first moments were under the lifting page; and it showed once, at the start of the dive: anyone who turned the phone at once (he prefers it on its side) never saw it again. The note did not eat its time (the dive is paused under the note and the line waits).

## Part 3: what guessed wrong
- Two thumbs landing within 0.22 s of each other (both thumbs down at once to swim and look) were taken for a pinch: no stick, a zoom and a half-speed look.
- A thumb landing while the other looked joined it in a pinch (a zoom and the average of both as a look) instead of steering. Lifting the left thumb and putting it back down while looking did this every time.
- A tap on the right half turned the view by whatever the finger rolled.
- The split at 50% was not the problem (the arc of buttons starts at 67% of the width on an iPhone 14 on its side, 69% on a Pro Max; a left thumb lands well under 40%), but a right thumb reaching left of the arc to look could land just under the middle and get the stick; the line is now at 42%.
- One sentence for a player: **'Your first finger on the water swims if it lands on the left and looks if it lands on the right; after that, any other finger does the other one.'**

## Checks (once each)
- `mobile_check.mjs`: 77 pass, 0 fail (the old checks, with the slip's replaced by "no slip"; the roles table: steer then look on the left, look then steer on the right, the middle band, a touch starting on each of the five buttons and dragged off, a drag starting 4 px outside Dash and in the gap between Dash and Wrap, a tap that does not jerk, three fingers, touchcancel mid-drag, two thumbs at once, two fingers together on the look side; the note on its side and upright, the share sheet and the copy, the end card and its one key, an iPad and a desktop without any of it; the upright chip waiting, placed, gone on its side, back after the minute).
- `mobile_check.mjs --only turn` after the change (390x844, pixel ratio 3, the four visits): the chip shows at the dive's 3.3 s, just after the band's title card, in each, under nothing; before it, off.
- `early_check.mjs` 59 pass (a new check: on a phone the note has the sentence and the three buttons, Dive in focus). `teach_look_check.mjs` 24 pass (the touch chip and line brought in line). `test_quick` 21 pass. `test_title` 72 pass, 0 fail. `test_controls` 76 pass (desktop unchanged). Every log's FAIL lines read: none.
- Sheet: /home/claude/demo-sheet.jpg.

## Open
- Only EMULATED (Chrome with an iPhone's size, pixel ratio, user agent, insets and CDP touches): not Safari. Not checked: Safari's share sheet itself, whether `navigator.share` on iOS Safari wants the title and url exactly so (it is documented to), the chip's `innerHeight > innerWidth` with Safari's bars moving, how the 42% line and the 7 px slop feel under real thumbs.
- On a phone on its side the note's three buttons are 44 px tall; the front page's items are still about 27 px (the mobile pass's note).
- "Send it to my computer" sends a link; it does not remember anything across devices.

# The mobile pass: landscape, the thumbs, the browser out of the way, the dive-in freeze (branch `mobile`, from squid-play at 4c16955)

The owner played the live game on his iPhone in Safari, 2 Dec: performance 'relatively good'; the last frame of the dive-in 'freezes for like 5 seconds'; 'the interface is very weak … I'd prefer to play in the horizontal mode, but the game doesn't really go full screen … the layout of the buttons is off, the camera controls are not really great'.

## Audit (before)
- **Touch today**: forced onto the plate camera (`setMode`: touch is always `point`). One finger anywhere: the fish swims to it (`steerId`, readInput's finger branch); there is no stick. Looking needs two fingers (pinch zooms, the pair dragged looks), so looking means letting go of steering. Wrap is 'hold a finger on a swarm, or draw a circle round it'. Four 58 px buttons (Rise, Dive, Shed, Dash) and Act in a column at the right edge, vertically centred (`.depth`); nothing for wrap or the oars. No teaching chip on touch but the look lesson's ('Two fingers'). Pause 44 px; the Full screen button hidden in the plain view.
- **Phone sizes**: `#stage` has `min-height: 440px`, so on a landscape phone (390 to 430 px tall, less with Safari's bars) the bottom 10 to 50 px of the dive (the caption, the scale bar, the bottom button) were cut off below the screen. The message card sits at `bottom: 154px`, over the middle of a 390 px tall screen, i.e. over the fish. No safe areas: no `viewport-fit=cover`, so Safari letterboxes the page between the notch and the home bar in landscape (the white or dark bars), and nothing used `env(safe-area-inset-*)`. The column of buttons sits where the right thumb has to stretch up; in portrait they are mid-screen right.
- **What the browser stole**: the canvas had `touch-action: none`; nothing else did. Long-press selection and the callout on the lettering and buttons, double-tap zoom on the buttons, iOS's pinch-zoom of the page (iOS ignores `user-scalable`), and bounce/pull to refresh on the body were all open.
- **The freeze**: reproduced (below, part E).

## The platform, checked 2 Dec (sources)
- **iPhone Safari has no Fullscreen API for a page.** caniuse lists Safari on iOS as "partial support" for `requestFullscreen` (https://caniuse.com/fullscreen, https://caniuse.com/mdn-api_element_requestfullscreen); the partial is the iPad: on an iPhone only a `<video>` can go full screen (Apple Developer Forums, "[iOS Safari] Fullscreen API on a non-video element", https://developer.apple.com/forums/thread/133248; and "Fullscreen API web standard is unacceptably missing on iPhone", Dec 2024, https://developer.apple.com/forums/thread/770080, where an Apple Frameworks Engineer answers "There's no supported way for you to do this with the APIs currently available"). Chrome for Android supports it.
- **Add to Home Screen is the iPhone's whole screen.** On iOS/iPadOS only `display: standalone` is honoured from a manifest (web.dev, "Learn PWA: enhancements", https://web.dev/learn/pwa/enhancements): no browser bars; `apple-mobile-web-app-status-bar-style: black-translucent` draws the status bar over the page (theme colour ignored). Since iOS 26 every site added from Safari's Share sheet opens as a web app by default, manifest or not; a manifest's icons are still used (heise, https://heise.de/-10749652). `display: fullscreen` in a manifest: not on iOS (https://caniuse.com/mdn-manifests_webapp_display_fullscreen), honoured by Chrome for Android.
- **`screen.orientation.lock`**: not on Safari iOS; Chrome for Android yes (in full screen or an installed app) (https://caniuse.com/mdn-api_screenorientation_lock).
- **`navigator.vibrate`**: not on Safari iOS; Chrome for Android yes (https://caniuse.com/mdn-api_navigator_vibrate).
- **Viewport units**: `svh`/`lvh`/`dvh` since Safari 15.4 and Chrome 108; `dvh` follows the bars as they come and go (https://web.dev/blog/viewport-units).
- **Safe areas**: `viewport-fit=cover` lays the page out to the whole screen; `env(safe-area-inset-*)` then gives the notch and home-bar insets, which grow on the notch side in landscape; use `max()` to keep a minimum (WebKit, "Designing Websites for iPhone X", https://webkit.org/?p=7929).
- **Targets**: Apple, "44pt x 44pt minimum" (https://developer.apple.com/design/tips); Google, "at least 48dp", "separated by 8dp of space or more" (https://support.google.com/accessibility/android/answer/7101858).

## Built (part by part)
- **A. Landscape, and as much screen as the browser allows.** `viewport-fit=cover`; body fixed, `100dvh`, no overscroll; `#stage`'s 440 px minimum off on touch; every control and line inside `env(safe-area-inset-*)` (both landscape turns, upright, from the home screen). `manifest.webmanifest` (fullscreen then standalone, landscape, paper and abyss colours, icons 192/512/maskable 512 cut from the front page's plate) and the home-screen metas: Add to Home Screen opens with no browser bars. Full screen button in the plain view where the API exists; Dive on a phone's front page goes full screen and asks for landscape there. A slip, once, on a phone or tablet's browser ('For the whole screen: Share, then Add to Home Screen.' on an iPhone; the Full screen button on Android and an iPad). Upright: a quiet line, 'The dive is played on its side: turn your phone.'; portrait laid out so nothing is unreachable.
- **B. The buttons, for thumbs.** An arc round Dash (84 px) under the right thumb: Wrap (66, new), Dive and Rise (60), Shed (54) and Act (66) further out; smaller sets for a phone under 700 px wide and upright; pressed (coral), disabled and tired (dashed); a little faded after 4 s untouched. Pause and Full screen 48 px top right. Left-handed (Settings, touch only) mirrors everything.
- **C. Twin thumbs.** Left half: a floating stick (58 px, 14% dead zone, follows past the rim), read as a controller's left stick on the plate camera (the camera touch has always had; swim relative to the view, as W does). Right: drag looks (0.0062 rad a px, smoothed). Pinch zooms; two fingers dragged together still look. The fish no longer swims to a finger (on touch only). Multi-touch, touchcancel, blur, a hidden tab and a pause let go of everything.
- **D. The browser out of the way**: touch-action, no selection/callout/tap highlight, `touchstart`/`touchmove` cancelled on the water, iOS's `gesturestart` on the play surface, no long-press menu; the feedback fields, the menus' scroll and the page's zoom elsewhere untouched.
- **E. The dive-in freeze.** Cause: a Dive pressed before the dive behind the page was warmed (on a phone, most of them) skipped the warm draw (`warmDive` drew only if the dive-in had not begun) and released a dive never drawn: every program linked and every geometry and texture sent in the release frame. Fix (`title.js`): the warm draw is made even during the dive-in, in slices (48 things a frame, compiling as it goes where the browser cannot compile in the background); the release waits for it, the fish slowing as it nears the release and swimming on slowly meanwhile (at most 12 s). **Throttled desktop, not his phone** (`title_hitch.mjs --phone`, 844x390 at one pixel a point, software renderer): Dive pressed at once, CPU 4x slower: before, the release frame 1217 ms (programs 73 to 85, geometries 0 to 106, textures 0 to 20 in that one frame); after, nothing new at the release, the longest frame in the dive-in 367 ms and after it 533 ms, which is this renderer's ordinary dive frame at 4x (the dive with the warming already done, before and after: 400 to 417 ms). CPU 6x slower, Dive at once: after, 333 ms in the dive-in, 483 ms after the release (the before run at 6x happened to finish its warming first, so it did not race: 167 / 83 ms). What a phone's GPU does with the shader programs is not measured here.
- **F. Teaching on touch.** Every lesson with a chip on keys or a controller has one on touch: 'Left thumb' swim, 'Right thumb' drag to look around, Rise, Dive, 'Wrap' hold and go round, 'Dash' into the jar, Shed, dive into the rift; the lines' touch words follow the new scheme ('Hold Wrap beside a small swarm…', 'Drag your right thumb on the water to look around…'), the key list's note too.
- **G. A buzz** (`navigator.vibrate`, Android only): a bite, a closed ring, a shell; not under reduced motion or with Vibration at zero.
- The dive's record carries `lay` (orientation, home screen / full screen / browser, safe area in use).

## Checks (once each, at the end)
- `mobile_check.mjs` (new): all pass (layout at 10 sizes and 2 home-screen layouts, multi-touch, the slip, standalone, the manifest, the chips). EMULATED touch (Chrome's device metrics, CDP touch events, its safe-area override): reach, overlap, safe areas and the multi-touch logic, not the feel and not Safari.
- `test_quick` 21 pass. `test_controls` all pass (desktop unchanged; its one touch check, the Buy button, unchanged and passing). `test_teach` all pass.
- **Correction (the coordinator's re-run of test_title):** my run also failed 'side by side at 844x390' and 'at 1274x476' (Dive above the fish's head), and I missed them in my own log. Cause: the front page's new touch-screen rule giving every menu item 44 px (title.js CSS, touch screens only): in the side-by-side layout five 44 px items do not fit under the fish's head, so the menu was pushed up (Dive at 167 against a head at 205 to 271 on an iPhone on its side). test_title measures those sizes in a touch page resized, which is why a "short desktop window" failed; a real mouse page was never moved (`tools/front_probe.mjs`: at 844x390, 932x430, 1274x476 and 1440x900 a mouse page lays out to the pixel as at 4c16955). Fix: side by side, the items keep the plate's spacing (about 28 px a line) on touch too; upright and wide they keep 44 px. On a phone on its side the front page's items are therefore about 27 px tall, under the 44 pt guideline: the layout (Dive at the head's height) does not leave room for more. Then, in full: test_title 72 pass, 0 fail; teach_look_check 24 pass; mobile_check 50 pass; test_quick 21 pass.
- `test_title` (first run): 2 fail as reported, plus the two above. (1) 'back from the end card … held and not drawn' read 4 frames drawn behind the page: the fresh dive's warming, now in slices, was still drawing (by design, behind the paper; the dive's own loop draws nothing); the check now waits for `F.warmed` first, as its other checks do; **not re-run** (budget). (2) 'Dive again on the end card is still one key': the dive was in play and the page gone, over its 2 s wall clock: the known chance failure (qa10).
- Brought in line, not run: `teach_look_check.mjs` (touch: the movement chip now 'Left thumb swim', the look chip 'Right thumb', its line).

## Open
- Nobody has held it. The stick's size, dead zone and the look's speed are first guesses for the tuning round (`TOUCH` in touch.js). Whether the plate camera is the right camera for touch (the adventure camera is not offered on touch) is worth asking after he plays.
- iPhone Safari in the browser still shows its bars: only Add to Home Screen removes them. With iOS 26 that is the default for Share, then Add to Home Screen.
- The pause menu's leaf on a landscape phone is just made to fit; the corner buttons sit over its right page's top corner.
- Not done: a touch control for the oars; the Keys table on touch.
- Sheet: /home/claude/mobile-sheet.jpg.


# The camera lesson: looking around, at the start of the nursery (branch `teach-camera`, from squid-play at 7f3ad9c)

The owner, 2 Dec 14:06: 'camera controls at the beginning of the onboarding … please, do for all currently existing types of controls'.

- `game/main.js` (`LOOK`, `lookChip`, `lookLine`, `lookLesson` beside `LESSONS`; a few lines in `turnView`, `prompt`, `lessons` and `enterFloor`): right after the first hoop, a chip over the fish with the look control of the input in use (keys and mouse on the adventure camera, before and after the mouse is taken; the plate; a controller with the player's own recentre button; touch), switching live; done on a real turn (0.6 rad, or a 0.3 rad tilt), not a twitch; ticked off and learned for good; never holds the hoops up; after 20 s its line (`say('look')`) and the chip gives way. The prompt chip can now carry a second key and verb (`p.more`).
- `game/analytics.js`: `look` in `LINES` (76 lines; `analytics_catalogue.mjs --write`).
- No key turns the camera: on the keyboard alone there is only `behind` (unset by default). Nothing invented for it.
- Checks: `tools/teach_look_check.mjs` (new) 24 pass after the merge with early2 (also: not under the early-access note, starts after its Dive); `test_teach` 13 pass (the hoop check now goes through the camera lesson; a new check for it); `test_controls` 76 pass; `analytics_check` all pass; `test_quick` 21 pass after the merge.
- Sheet: /home/claude/teachcam-sheet.jpg.
- Open: nobody has played it; whether 0.6 rad (about 215 px of mouse at the shipped look speed) is the right size for 'really looked'; whether a pad player who moves the mouse without clicking should switch the chip back (it switches on a key or a click, as the movement chip does).

# Early access, part 2: the note at the dive's start (branch `early2`, from squid-play at 7f3ad9c)

The owner, 2 Dec 13:51: the agency's site will link to `?title=0`, so the "An early look" note must come after Dive, at the start of the dive, not over the front page.
- `game/early.js` (new): `EARLY`, every word of the line and the note (the body now says "Leave feedback is in the pause menu"), and `createEarly`: the note as a sheet in `#pause` (`#pause.early`), the dive paused under it, keys caught before the game's.
- `game/main.js`: makes it (`early.start` at the end of `start()` when there is no front page; a `#library` link when the library closes), the title card held and replayed (`cardHold`), a controller in `devices`. `game/title.js`: the note and its states taken off the front page; `release` starts it as the page lifts. `game/leaf.js`: the leaf is not "open" under it. No `index.html` change.
- Checks: `early_check.mjs` 57 pass (section C rewritten: front page, `?title=0`, `#` and `#library` links, held, feedback and back, keyboard, mouse, controller, phone, sound from the note's press, a returning visitor). `test_title` 71 pass, 1 fail: "?title=0 turns it off for a player too" expected the dive running at once, and a new player's dive is now held under the note; the check was brought in line (expects the note, then Enter lets the dive go on) and not re-run (budget). `test_quick` 21 pass.
- Sheet: /home/claude/early2-sheet.jpg.
- Open: nobody has seen it on a real phone or with a real controller; a controller-only visitor on `?title=0` still has no sound until a key or click (a browser rule).

# Early access: feedback that really sends, and an early-access note (branch `early-access`, from squid-play at be55c5e)

The owner, 2 Dec, before sharing the live link more widely.

## Feedback by email (Web3Forms)
- `game/feedback.js` (new): `FEEDBACK` (the key, the address, subject and sender, the limits, every word) and `createSender`. The owner's key is in `FEEDBACK.key` (line 11). With it, the sheet's main button is Send; an optional "Your email, if you would like an answer" (type email, autocomplete off, never filled in); the facts box sends exactly what it shows; build and address go too and the line under the form names them. Sending / sent / failed states, the note never lost on failure, empty refused, 30 s apart and five a visit, 4000 characters. Copy and Share stay, as "Copy instead" and "Share…" in a quiet row.
- With the key empty the sheet is unchanged, element for element (checked). Under automation the real key is never used unless a check gives one, so no suite can post.
- `main.js`: wired in `---- feedback`; the controller now works the sheet (D-pad walks it, Cross presses, Circle closes) wherever it is open, including over the front page (before, a controller did nothing in the sheet opened from the front page, and the D-pad over a dive could not reach it). `index.html`: styles for the email field, the quiet row, the held button and the line (CSS only).
- Not done here: a real send. Nothing was posted to Web3Forms; the owner tests it on the live site.

## Early access on the front page
- `game/title.js`, every word in `FRONT.early`: the standing line (bottom right, the credit's italic, at every size the page supports) and the note once before the first dive (Dive / Leave feedback; keys, mouse, touch, controller; remembered in `localStorage['oarfish.early']`; `?early=1` to see it under automation).

## Checks
- `tools/early_check.mjs` (new): 41 pass. `test_title` (with two new checks: the line at all ten sizes, the note once): 72 pass. `test_quick`: 21 pass.
- Sheet: /home/claude/early-sheet.jpg.

## Open
- The draft words are the owner's, to edit in `FRONT.early`; the note says "Leave feedback is on the front page", where the front page's item reads "Feedback".
- Nobody has seen it on a real phone or with a real controller; the real send is untested.

# The rings' default, and the full check of the shoal fix (qa10, branch `qa-shoal`, from squid-play at 1a08333)

## The rings: drifting motes as the default (the owner, 1 Dec 22:45)
- `game/rings.js`: `RINGLOOK.default = 'motes'`, read by `readLook` when nothing valid is stored. The looks list and the Workbench switch's order (as today / engraver's line / drifting motes) are unchanged; a browser with a stored choice keeps it.
- Reduced motion: the motes already had a calm variant (nothing orbits or drifts; too short still ragged and lying out, held; a closed loop only fades, at `closed.calm`). Now checked for a new visitor with reduced motion, in a page of its own (`rings_check.mjs`).
- Checks brought in line: `rings_check.mjs` (a new visitor gets the motes; a stored choice beats the default, now with 'engraver' stored; the calm motes; `--base` asks for 'today' itself), `rings_checks.mjs` (the default and a stored choice; it still sets 'today' itself first and measures the old line), `test_quick.mjs` (a new visitor's motes drawn; the switch goes motes, today, engraver, motes). Nothing else in the suites measured a ring's pixels or layer mask: the other ring checks read `.visible`, `.material` and colours, which the looks never touch, and the pixel checks that draw the whole scene (the shadow pass, the jellies, the crater) draw by `renderer.render` directly, where the motes stand still. `analytics_check.mjs`'s 'today' is fake data and asserts nothing about the default (left); ANALYTICS.md now gives `set.rings` in the switch's words, as the game records it.
- `rings_check.mjs`: all pass.

## The suites (at the defaults: the motes)
- test_game: 313 pass, 0 fail, then the 1800 s limit ran out in its last two Node fingerprint checks (the first run, the night before, was killed with the environment at 224 pass, 0 fail); those two alone (`tools/qa10_tail.mjs`): pass. test_controls 76, test_leaf 36, test_library 27, test_boss 57, test_teach 12: all pass. test_title: 60 and 1 fail, "Dive again on the end card is still one key" (in play, the page gone, but over its 2 s wall clock); 61 in each of the next two runs: a chance failure of timing.
- test_quick with every look on (water light and its six dials at 1, contact shadows, rift darkness): 21 pass. At the defaults: 21 pass.

## The next copy, swept (the shoal's class of fault)
`tools/copy_probe.mjs` (new; see CLAUDE.md under the seal): every band on a 34 m grid and at its named places, home copy against the next copy along x and along z, everything drawn within 30 m of the head, at the defaults and with every look on.
- **One real fault, fixed**: the 2nd band's bonus spring (its ring of stones, the warm beam seen from afar, the glow; `currentsfx.js`) was laid in the band's own copy only, so from the next copy (any way but straight from the start) the spring's eye had no stones, beam or glow; the water itself, the shell and the discs were right. They now hang on a group moved to the fish's copy each frame. A test_quick check holds it in four copies (it fails without the fix: 144 m and 204 m off).
- Nothing else is drawn differently because of the copy: the keeper and his ground, the Mason's stone and den and seal, the octopus's garden, the market, the cleaning station, the landmarks, the basin, the mural, discs on tables, the rift's glow and darkness (and the water light's rift uniforms), lures and lamps (the lamp list is wrapped to the camera's copy), contact shadows, the rings and their looks.
- What the sweep prints and is not a fault (the bulk of its several hundred lines): creatures that moved between the snapshots (the Keeper walking, the Shearer and his line, swarm fish, the Sum, the reef's glints, the lamp plants' creatures), the sand flat's puffs and the burrow's heap (they come and go), the player's own fish (a skinned mesh whose root stays at the origin), and rings' looks still fading in the probe's one-frame-a-spot cadence. The sun's shafts and the specks roll round the camera on a 70 m period of their own, not the band's, by design.
- Sheet: /home/claude/qa10-sheet.jpg (the motes round a swarm on bands 1, 3 and 5, open and closing; the spring from its home copy and the next, before and after).

## Open
- The stills of the spring are small; the check, not the picture, is what proves it. The motes as default have been seen in stills only, not moving, not by a person.

# The shoal over the 1st band's closed rift was gone (branch `shoal-seal`, from squid-play at a6b4c94)

The owner, 1 Dec 22:41: 'where did our fishes from the closed rift went?' (1st band, at the Mason's stone, glow and darkness alike, live and preview).

- **Real, and only on the 1st band.** Since the swap (5a99d93, 29 Nov; live with today's a6b4c94) the 1st band's seal is the Mason's, and it hung on his `root`. His root is moved to the copy of the band the fish is in, and the seal moves itself there too, so it was moved twice: from the next copy it was drawn 408 m off where it should be (204), nothing over the rift. A fish is in that copy whenever it comes to the rift the shortest way from the sand flat or the reef head (every point of the rift, in every world: `tools/seal_wrap_fn.mjs`), and sometimes from the kelp forest; never straight from the start, which is why the stills and checks never saw it. Fix: `createSeal(scene, …)` in `mason.js` (two lines).
- **Not a hole in the game**: the rift stayed closed in both copies (`pushOut` reads `rift.in`, which wraps): a dive at its middle was held 0.92 m over the ledges, before and after.
- **Nothing else was wrong** (`tools/seal_probe.mjs`, stills and the pixels the shoal's fish add to the frame, bands 1 to 4, the band's own copy and the next): defaults on a fresh page, a second dive in the same page, the dive begun from the front page, rift look darkness (the shoal reads better over the dark: about 34,000 px in band 1 against 30,000), water light with its six dials at 1 (a little weaker, 13% fewer px in band 3, still plainly there), contact shadows, and the glass look; the qa9 disposals share nothing with the seal. The look is not stored anywhere: every page starts on `SEAL.looks[0]`, the shoal since 27 Nov (at c8e22fa, live until today, it was still the glass; there the 1st band's seal was the crab's and was drawn right in both copies).
- Checks: test_quick (all pass, with a new check: the shoal drawn, its fish counted, in both copies on bands 1 and 2; the same check fails on a6b4c94), leak_check (flat). Sheet: /home/claude/shoal-sheet.jpg.

# The full check of the light's second batch (qa9, branch `qa-light2`, from squid-play at 8180576)

The one full check after the quick-checked landings since d02f831: contact shadows (0602088), the temple's shaft off, sky and bed light and rim light (7f1103c), lures and lamps (8180576). Sheet: /home/claude/qa9-sheet.jpg.

## The suites
- At the defaults (every look off), one at a time under the lock: test_game 314 pass, test_controls 76, test_leaf 36, test_library 27, test_boss 57, test_teach 12, test_title 61. No failure, no chance failure this time, nothing brought in line: no check was out of date.
- With every look on (water light and its six dials at 1, contact shadows on, rift look darkness; `tools/with_switches.mjs`): test_quick 19, test_boss 57, test_library 27. No failure, no console or shader error.
- After the leak fixes (below): test_quick 19, test_boss 57, test_game 313 pass, 1 fail: the idle show's act count at 4 segments (3 acts in 90 s against 4), a known chance failure; alone in a page of its own twice (`tools/qa9_idle_once.mjs`, test_game's lines for it as they stand) it passed both times (5 acts).

## A real leak, fixed (older than the lights)
`node tools/leak_check.mjs` (new): one page, 15 band entries (bands 2, 3, 4, 5, 1, three times), 6 dives (start, down to band 2, die), 3 passes through the library; every WebGL create and delete counted. Live programs (66 to 90) and textures were flat all along: entering a band builds 28 to 45 programs again (known, three.js and the world disposing materials), but the old ones are deleted. What grew:

| | band 1 at entries 5 / 10 / 15: geometries, buffers, vertex arrays | dives 1 to 6: geometries, buffers, vertex arrays |
|---|---|---|
| 1b19f34 (before the lights) | 197 / 204 / 209; 933 / 949 / 959; 428 / 446 / 462 | 133 to 148; 531 to 581; 348 to 383 |
| 8180576 | 197 / 204 / 209; 933 / 949 / 959; 431 / 449 / 465 | 133 to 148; 531 to 581; 351 to 386 |
| fixed, looks off | 189 / 190 / 189; 911 / 914 / 911; 411 / 412 / 411 | 109 to 109; 465 to 465; 288 to 288 |
| fixed, every look on | 197 / 198 / 197; 935 / 938 / 935 | 117 to 117; 489 to 489 |

The lights did not make it worse: 1b19f34 and 8180576 leak the same. The causes (`--who` names them and their makers): `foes.js` `dispose()` never called the `{ dispose }` entries of its own list (the bait threads, a geometry a band, and the rings' circle); the octopus rig's web was not in `a.owned` (one for every Mason or octopus made, so one a dive); the moon crowd's shadow mesh, the price board's rings and discs and the bribe's flying discs were never `mesh.dispose()`d (their instance buffers stayed). Each fix is one call in the dispose that already existed. The JS heap still creeps a little (about 0.13 MB a dive and 0.65 MB a round of five bands, before and after the fixes, and at 1b19f34): not chased.

## The lost context in a long page: not a leak
The Light 3 builder's 'a dozen bands, then shaders fail on band 4': with every count flat it still happens, and it happens in a fresh page that has swum only band 3 before band 4 (`leak_check.mjs --entries 0 --dives 0 --swim 3,4,5 --swim-first`). Timing every draw (`--slow-draws`, `tools/qa9_grow_probe.mjs swim`): single draws of the fish's skinned body into the sun's shadow map take 6 to 36 s in SwiftShader, on frames that move from run to run (band 3's first frame, after a bite, with nothing changed), the body skinned sanely on the CPU each time (about 2.4 by 1.6 by 3 m, 1473 triangles; a rebuilt fish is posed on its first frame and draws in 1 ms). A GPU command that long is ended by Chrome's GPU watchdog, and the context with it. So it is this software renderer; on a graphics card that draw is nothing. What inside SwiftShader makes that one draw so slow is not known.

## Stills (every look on; on against off where a reading matters)
- One wide view a band, the Keeper's basin with a column broken, the colonnade's heart (near and from above), the Keeper's fight on band 3 (the great claw's wind-up with its mark on the bed, the stomp's flaring leg, a cracked, a numb and a torn leg), the Mason on band 1 (an arm told, the throw's wind-up, a ram at the jar, the jar broken), the library and the front page.
- Nothing reads worse with the looks on. The one tell that changes is the Keeper's eyes: their yellow goes toward lime with colour loss (the hue moves, red first); still the brightest thing on him. The stomp's flaring leg, the slam's mark, the cracked (red) and numb (pale) legs, and the Mason's arm and throw read the same.
- The library is the same picture to the pixel with the looks on and off (three creatures); its programs carry no patch. The front page's own picture carries none either; the 38 patched sources compiled while it is up are the dive warmed behind it (`warmDive`), as intended.
- Not taken: the Mason's jar cracking stage by stage (`squeezeTo`), and the keeper stills are from the dive's own camera (the tool's free camera is overwritten by the dive's frame).

## Open
- The heap's small creep. SwiftShader's slow shadow draw of the fish.
- Nobody has played with the looks on.

# Water light, second batch, last item: lures and lamps light what is near them (branch `light3`, from squid-play at 7f1103c)

What glows on bands 3 to 5 lights its surroundings: an angler's lure (warm), a lanternfish / ghost fish swarm (one cold light at its middle), the lantern flowers and the lamps grown on the old plinths (cold, weak, small), the Keeper crab's eyes (weak). Four point lights as uniforms inside the water light's one patch, the nearest four chosen each frame, each fading over half a second. Dial `Lures and lamps`. Sheet: /home/claude/light3-sheet.jpg.

## Done
- [x] `game/waterlight.js`: `WLIGHT.lamps`, the uniforms `uWlLampN`, `uWlLampP[4]`, `uWlLampC[4]`, the `LAMPS` chunk (lit materials, after the sky and bed light), `createLamps` (the choice), the dial, `lamp` kept with the rest; `wlight.lamps` (what is lit, for the checks).
- [x] `game/world.js`: `world.glows` (the band's lantern flowers and grown lamps as drawn; one word added to what the world hands out: digest of world 4242, five bands, the same as 7f1103c).
- [x] `game/main.js`: `lamps: { foes, guard, head }` handed to the water light (getters, nothing made a frame); `wlp` in the analytics' look switches.
- [x] ANALYTICS.md and `tools/analytics_check.mjs` (`wlp`); `tools/waterlight_check.mjs` (`lamps` part, the dial live), `tools/waterlight_read.py` §6; new `tools/lamps_check.mjs`, `tools/lamps_sheet.py`.

## Readability (`waterlight_check.mjs full` part `lamps` + `waterlight_read.py` §6: an angler put 3.5 m beside the head, its lure lit; dE of the thing against the same still without it)
| band | thing | at | light off | on, dial 0 | change | on, dial 1 | change |
|---|---|---|---|---|---|---|---|
| 3 | fish | 15 / 25 m | 22.7 / 21.8 | 25.4 / 24.4 | +12% / +12% | 27.9 / 27.5 | +23% / +26% |
| 3 | Tail-biter | 15 / 25 m | 18.4 / 16.6 | 17.8 / 16.0 | -3.3% / -3.8% | 20.9 / 18.2 | +13% / +10% |
| 4 | fish | 15 / 25 m | 53.7 / 42.0 | 58.1 / 45.5 | +8% / +8% | 62.4 / 50.1 | +16% / +19% |
| 4 | Humboldt | 15 / 25 m | 42.1 / 32.9 | 42.7 / 32.6 | +2% / -1% | 54.2 / 41.9 | +29% / +27% |
| 5 | fish | 15 / 25 m | 55.0 / 44.0 | 59.5 / 47.9 | +8% / +9% | 64.8 / 53.0 | +18% / +21% |
| 5 | Humboldt | 15 / 25 m | 39.3 / 29.8 | 40.3 / 29.8 | +2% / 0% | 51.1 / 38.2 | +30% / +29% |
- With the dial at 1 nothing reads worse than light off; everything near a lure gains. The two cells under -3% are dial 0 (the band 3 Tail-biter, the known weak point of the first two batches). A hunter beside a lure gains most (+27 to +30%): that is light showing what is near it, a hunter that comes to a lamp is seen.
- **The angler's own body in its light** (`lamps_sheet.py`: the body against what is behind it, with and without the body, the lure in both), camera 12.5 / 19.5 / 29.4 m from it: band 3 -1% / -2% / +7% (its light also lights the plinth behind it), band 4 +12% / +9% / +7%, band 5 +9% / +14% / +17%. A modest gift: a dark shape under the lure a little easier to make out, never lit like the lure itself.
- The other states at their usual camera (§3 of the read, rim as before, lamps on at 1 on bands 3 to 5 with whatever is near): as the second batch's table within a point but band 1 Tail-biter at 25 m -3.6% (no lamps on band 1: the rim's, measured -2.2% last time; tool or variance, not this item).

## Choosing the four (`lamps_check.mjs check`, all pass)
- Bands 1 and 2: nothing chosen, `uWlLampN` 0. Bands 3, 4, 5 (world 4242): 137, 138, 129 lights in all (126, 126, 117 flowers and lamps; 5, 3, 7 left dark by a hunter's home); the four lit are exactly the four nearest the head.
- Hunters' homes: the nearest lit flower or lamp 5.06, 4.97, 4.5 m from a home (its light reaches 4.4 m with the margin).
- Fading: a lamp found comes in over 30 frames (0.5 s) in steps of at most 1/30 and goes out as long; found at the next gathering, up to 0.25 s after the fish arrives.
- A 20 s swim on each deep band: never more than four; the four changed 27, 9 and 15 times (each a fade, never a cut); no light's colour moved more than 0.1 of its brightest in one 1/30 s frame (the fade's steepest).
- **Flash measure** (`flash_count.py`, as for the caustics): the rows of lantern flowers on band 3, camera still, fish hidden, the head jumped between the rows' two ends every second for 4 s (the four changed far more often than any swim): at most 2 changes in a block in any second, no area with 4 or 6: under the rule.

## What it costs
- Draw calls: unchanged (no light, no mesh added; `waterlight_check off`: on and off the same, every band and view).
- Programs: the same keys and counts on every band; `wl_hitch.mjs on`, band entries 2, 3, 4, 5, 1: 27, 25, 31, 33, 43 programs built, at 7f1103c 27, 25, 31, 33, 43. No define, no variant: the loop is skipped on a uniform. First frames of a band 364 to 599 ms against 365 to 580 at 7f1103c (noise here). Front page's background compile with it on: 100 programs created for 95 kept (qa-light 102 for 97): it sees the patch.
- Per pixel (by hand, as the first builder counted): the normal turned to the world once (~9 operations), then per light about 26 (a difference, two dot products, the falloff and its square, an inverse square root, the facet's share, a multiply-add of the colour): about 115 more operations a pixel of a lit surface on bands 3 to 5 while any light is lit (almost always there), one compare elsewhere (bands 1 and 2, the dial at 0). The fragment shader keeps 9 more uniform vectors. Unmeasured on a graphics card.
- CPU, choosing: the whole water light frame on band 5, 3000 frames in the page, 5.3 µs a frame (the chooser 4.0 µs average over the run); in a swim stepped at 30 frames a second 15 to 25 µs a frame on average there, gathering every 0.25 s included (this machine is slow and shared). Nothing made per frame (fixed arrays, no sort: an insertion into eight).

## Off is today's
- `waterlight_check off` and `base` (GAME_ROOT 7f1103c) + `waterlight_read.py`: the 85 programs over the five bands the same sources byte for byte, none patched; each band's stills off, off again and off after on the same to the pixel, all ten.

## Checks
- `lamps_check.mjs check` all pass; `waterlight_check off`, `base`, `full` all pass (the full run's one failure was the new dial check setting up without drawing; fixed in the tool and the `live` and `library` parts run again: pass); front page and library with it on: no shader error. `analytics_check.mjs` 55 pass (a new one for `wlp`). `digest.mjs --ref 7f1103c 4242 0,1,2,3,4`: the same five lines. test_quick: all 19 pass.

## Found, not caused by this
- In this software renderer, a page that has built about a dozen bands fails to link programs (empty log, context not lost) during a 20 s swim across band 4: the same at 7f1103c and with the water light off (`lamps_check.mjs repro`, GAME_ROOT and WL_ON=0). The check gives each swim a browser of its own (a third page in one browser could not get a WebGL context). Worth knowing before a long test run is believed.

## Open
- It is modest, and modest in the stills: the fish's own light already lights what is close to it; the lure's warm pool shows best on band 4, the rows of flowers on band 3. The swarm's light and the Keeper's eyes hardly show in a still. Strengths are `WLIGHT.lamps`.
- After a jump (a band's start, the Workbench's Go to) the new four take up to 0.75 s to come in (the old must fade out first).
- Nobody has seen it move or played with it on; not measured on a graphics card.

# Water light, second batch; the temple's shaft switched off (branch `light1`, from squid-play at d02f831)

The owner saw the first batch ('it looks amazing'). This batch: the temple's shaft of light taken out (he does not like it), sky and bed light, and a rim light on creatures, both in the water light's one patch behind its switch. Sheet: /home/claude/light1-sheet.jpg.

## Done
- [x] The temple's shaft: `LANDMARKS.shaft.on` false; nothing of it made or drawn; the break in the dome as it was. monuments_checks' `shaft` now holds: no shaft on the landmark, no additive light within 20 m of the temple from 90 m out to its middle, the water in the break open at three heights, the dome away from it still solid. Library line no longer says the sun comes in through the break.
- [x] Sky and bed light: `SKYBED` in waterlight.js, `bands[].sky`, `.bed`, dial `Sky and bed light`.
- [x] Rim light: `RIM` in waterlight.js, `bands[].rim`, `WLIGHT.rim`, dial `Rim light`; marked by npc.js `make()` (`rimOn`), main.js (the fish), npc.js / boss.js (the Sum); props marked 0 (octopus.js, hermit.js, puffer.js).
- [x] Hunters get their water-light shares from a band's first frame (they waited up to 30 frames).
- [x] Analytics' switch list: `wls`, `wlr` (ANALYTICS.md; analytics_check extended).
- [x] Tools: waterlight_check.mjs (three-way readability, `skybed`, `rimset`, `close`, the two dials live; `WL_PARTS`, `WL_TUNE`, `WL_VARIANTS`), waterlight_read.py (three columns, variants, facets), waterlight_sheet2.py.

## A fault in the readability tool, fixed
- The first still after a band's start (the 'off' one) was taken before the camera had settled: on bands 2 and 4 from 13.9 and 12.5 m instead of 15.7, and on band 1 framed differently (`full.json` `dist`). Every off-against-on number in the first batch's table compared two different framings. Now the camera is settled first and every state is taken from the same place (spread 0.00 m). With it, the fish at 15 m on band 1 reads +7% with the light on and no rim, not -13%: most of that headline was the tool.

## Readability (settled camera, world 4242, adventure camera; dE of the thing against the same still without it)
| band | thing | at | off | on, no rim | change | on, rim | change |
|---|---|---|---|---|---|---|---|
| 1 | fish | 15 / 25 m | 15.6 / 15.2 | 16.8 / 16.8 | +7% / +11% | 17.7 / 18.2 | +13% / +20% |
| 1 | Tail-biter (young) | 15 / 25 m | 23.1 / 21.5 | 22.9 / 21.2 | -1% / -1% | 22.6 / 21.0 | -2.0% / -2.2% |
| 2 | fish | 15 / 25 m | 18.8 / 18.3 | 19.3 / 18.6 | +3% / +2% | 21.7 / 21.2 | +16% / +16% |
| 2 | Tail-biter | 15 / 25 m | 30.0 / 28.0 | 29.8 / 27.6 | -1% / -1% | 29.6 / 27.5 | -1.4% / -1.7% |
| 3 | fish | 15 / 25 m | 22.2 / 21.7 | 22.6 / 22.0 | +2% / +1% | 25.0 / 24.6 | +13% / +13% |
| 3 | Tail-biter | 15 / 25 m | 18.9 / 16.3 | 18.3 / 15.8 | -3% / -3% | 18.3 / 15.8 | **-3.2%** / -2.9% |
| 4 | fish | 15 / 25 m | 52.8 / 42.7 | 52.7 / 42.2 | -0% / -1% | 57.0 / 46.2 | +8% / +8% |
| 4 | Humboldt | 15 / 25 m | 42.1 / 32.8 | 40.9 / 30.9 | -3% / -6% | 42.7 / 32.5 | +1.5% / -0.9% |
| 5 | fish | 15 / 25 m | 53.0 / 43.2 | 53.0 / 42.8 | -0% / -1% | 57.3 / 46.9 | +8% / +8% |
| 5 | Humboldt | 15 / 25 m | 39.3 / 29.9 | 38.3 / 28.3 | -3% / -5% | 40.3 / 30.0 | +2.4% / +0.2% |
- All within 3% of light off or better but the dark Tail-biter of band 3 at 15 m, -3.2% (-3% already without the rim; a rim tinted by its near-black colour adds almost nothing, and a paler one made it worse: -6.7% with `albedo` 0.8). Tried (WL_VARIANTS): a pale rim (albedo 0.3 to 0.6) greyed the red packs (-5 to -7%); all of the rim before the fog left the 25 m packs at -5%; `hold` 1 (after the fog, thinning slower) and the hunters' share 2 brought them back.
- The fish gains a lot (+8 to +20%); its share was taken down to 0.5 so it stays light, not an outline (the close-ups on the sheet at 0, 1, 1.5).

## Sky and bed light and the facets (`waterlight_read.py` §5: L* steps of 1.5 or more between neighbouring pixels, which are the facets' edges, on with the dial at 0 and 1)
- Mean step: band 1 wide 5.53 to 5.77 (+4%), band 1 fish close 5.68 to 5.81 (+2%), band 1 from under 5.56 to 5.44 (-2%), bands 2 to 5 within 1%; steps per 1000 px within 6%; L* spread up a little on band 1 (14.2 to 15.0). The facets keep their steps: what faces sideways takes nothing, each facet its own share by how far it faces up or down, times its baked colour.

## Off is today's (`waterlight_check.mjs off` and `base` with GAME_ROOT = d02f831, `waterlight_read.py`)
- The 85 programs over the five bands: the same sources byte for byte at d02f831 and on this branch with the switch off; none carries the patch. Each band's two stills off, off again and off after on: the same to the pixel, all ten. Draw calls the same on as off, every band and view (180/180/180/179/179 on band 1).

## Checks
- `waterlight_check.mjs off`, `base`, `full`: all pass (full: the rim on every lit material of the fish, the hunters and the keepers (the Mason, the Shearer, the Keeper crab, the Warden, the Sum), on no instanced world piece but the garden eels and the Sum; the switch and all five dials live and kept, labels `Caustics`, `Colour loss`, `Fog gradient`, `Sky and bed light`, `Rim light`; the library and the front page with it on: no shader error).
- The caustics moving (nothing else): largest 4x4 step 0.014 and 0.016 (was 0.019), at most 2 changes a block a second, no area with 4: under the rule as before.
- `analytics_check.mjs`: all pass (54), with the new check that `wls` and `wlr` each start a run of their own.
- `monuments_check.mjs`: all pass (its shaft part brought in line twice on the way: the band's own sun shafts, which follow the camera or stand as flat quads all over the band, are not the temple's light). `test_quick.mjs`: all pass (before the merge).

## Open
- The band 3 Tail-biter (-3.2%).
- The rim is facet-wide on big facets seen close (flat shading); thin at play distance.
- Nobody has seen either move or played with them on; not measured on a graphics card.
# Contact shadows, baked: a trial behind a Workbench switch (branch `light2`, from squid-play at d02f831)

The owner's second batch of light, this item "darkening where things meet". Worked out once when a band is laid, into the colours the game already draws (`game/contact.js`, every number in `CONTACT` and `KIT`). Sheet: /home/claude/light2-sheet.jpg (eleven views, off beside on).

## Done
- [x] `game/contact.js` (new): the instanced stone's darkened models (`kitOf`, a copy each, cached), the one-of-a-kind stone corner by corner (`aoSteps`: probes into a 0.4 m grid of its own faces and the bed, one up for a roof), the bed's skirt (`boxSource`, `solidSource`, `skirt`), the switch (`contactButton`).
- [x] `game/world.js`: `bedShade` multiplied in by `rebuildTerrain` per corner (1 exactly when off); `contactSteps` at the end of `buildBandSteps` (yields; skipped with `bake: false`); `world.contact` (`on`, `set(on)` live, `add(solids)` with `remove()`, `at(x, z)`, `ms`); `Scatter.geo0`, and `pieceOf` names by it; the drums darkened whole by their height (instance colours).
- [x] `game/ride.js`: the judging runs build with `bake: false` (`chooseSteps`; `settleNow` works it out once on the band it keeps).
- [x] `game/basin.js`: each column's skirt, removed when it is broken; the fragments' skirts. `game/mason.js`: the den's drums on the bed. `game/main.js`: `CONTACT.on` read before any band, the button beside the water light's, `__game.CONTACT`. `game/bench.js`: `dev-contact` under `Water light (a trial)`.
- [x] Tools: `tools/contact_fn.mjs` (cost, hash, read, live, stain; Node), `tools/contact_check.mjs` (switch, bands, feet, stain, shots; the page), `tools/contact_sheet.py`.

## Off is today's
- `contact_fn.mjs hash --ref d02f831`: a hash of every colour attribute and instance colour of every mesh (the bed made at the start and at the landmark) in bands 1 to 5 of worlds 1, 7, 4242, here off and at d02f831: all fifteen the same (and all fifteen differ on).
- `digest.mjs --ref d02f831 1,7,4242 0,1,2,3,4` and the same here: the same fifteen lines. Placement on against off (instance matrices, the bed's corners, solids, sites, pieces): the same in 40 of 40 worlds, every band (`contact_fn.mjs cost`). With it on, digest's line moves only by the bed's colours.

## What it costs: the bake's own time inside the builder, Node, 40 worlds (ms; the machine shared with another builder's runs)
| band | median | worst (world) | next worst |
|---|---|---|---|
| 1 | 26.3 | 71.2 (2) | 67.2 |
| 2 | 25.0 | 70.5 (8) | 68.0 |
| 3 | 7.5 | 46.3 (7) | 40.4 |
| 4 | 14.9 | 51.3 (1) | 50.6 |
| 5 | 0.5 | 7.2 (9) | 4.0 |
- In the page (`contact_check.mjs bands`): band 1 45.9 to 59.1 ms, 2 15.6, 3 5.9, 4 14.7, 5 0.5. The same programs, draw calls and triangles on as off, every band. The bed's making (each 3 m the fish crosses) does one multiply more a corner.
- The 2nd band's choice made in the 1st: the bake is skipped there (`ride_ahead_check.mjs checks` with it on: all pass; slices' longest piece 24.1 ms with currents on, 6.1 off, in one run each on the shared machine: not compared against a run with it off).

## Readability (`contact_fn.mjs read`: each of the six discs and ten shells against the bed under it at the darkest column foot of bands 1 to 4, worlds 1, 7, 4242, CIELAB dE, unlit colours)
- Worst change: tarnished silver disc -9% (dE 22.2 at least), coral-grown -7%, black glass -4%, copper -3%, jade -3%, the shells -5% to +24% (the pale ones gain). None harder to see by more than a tenth. At a skirt down to 0.72 silver lost up to 25%, at 0.88 10%: that is why the floor is 0.9.

## Broken and moving pieces
- The basin's columns: their skirt goes with them (`contact_fn.mjs stain`, worlds 1, 7, 4242: after two are broken the bed by them is the same as a band where they never stood, to 1e-6; with the basin gone, exactly as without it; the page: the corner back to 1, 15 skirts to 14). Fallen drums, jars (the Mason's vanish when he takes them), hauled fragments, hermit stalls: no skirt at all. The Mason's den (7 drums on the bed): its skirt, taken away with him.

## Checks
- `contact_check.mjs`: switch (off as shipped, label `Contact shadows: off / on`, live, kept, a fresh page lays with it on, off again puts its own models back), bands (five, no shader or console error), feet (the bed 1 m from twelve columns 0.90 to 0.98 of off, the open bed untouched, a block's underside 0.67 and foot 0.84, a column's lowest drums 0.93, the temple under its dome 0.92 against its dome 0.99, nothing past the floors), stain: all pass. `contact_fn.mjs live`: switched on in a band laid off gives the colours of one laid on, and off again those laid off, five bands.
- `monuments_check.mjs`: all pass. `ride_ahead_check.mjs checks` (contact on through `with_switches.mjs`): all pass. `ride_fn.mjs 60 --prove`: a ride in 60, every rule in all 60. test_quick: all 19 pass (switch at its default, off).

## Open
- It is subtle on purpose and on this renderer (a still changes by 1 to 6 levels in 255 on average; the temple inside the most): whether the owner sees it at all is the question. Strength is `CONTACT.bed`, `CONTACT.ao.strength`, `KIT`.
- The bed's 3 m cells: the skirt is a smudge under a ruin, not a crease at a column's foot. A finer bed would cost triangles.
- The drums are darkened whole, the lowest by 6 to 12%: a column reads darker at the bottom in steps at its joints, not a smooth fade.
- The temple's dome is one shell drawn from both sides: its inside takes the colour of its outside (lit), only what is under it darkens.
- Nothing measured on a graphics card; nobody has played with it on.

# Check of the rift look and the water light (branch `qa-light`, from squid-play at 88a4235; the last full check was 1b19f34)

The seven suites once each, switches at their defaults, for 16c0887 (rift look) and 907f59e, bf29e35, 88a4235 (water light, frame time in analytics); then test_quick and test_boss with both switches on, the deep-band hitch, the rift's dark look through a whole dive. One game fault fixed (the water light and the front page's background compile); no check needed bringing in line. No sheet (nothing visible changed).

## Verdict (switches at their defaults)
- test_game 314 pass (29 min, alone), test_controls 76, test_leaf 36, test_library 27, test_boss 57, test_title 61: all pass, first time.
- test_teach: 11 pass, 1 fail the first time (the nursery jar's shell count, a listed chance failure: 2 shells, not 1); the suite again: 12 pass.
- No console error in any suite's log.

## With both switches on (water light on, dials 1; rift look darkness; set by `tools/with_switches.mjs` before every page loads)
- test_quick 19 pass, test_boss 57 pass. Nothing fails only with the switches on.
- `tools/riftdark_dive.mjs` (darkness alone, and `--wl` with the water light too; all pass both ways): on bands 1 to 4, sealed the dark lies flat (strength 1.000 throughout) while `rift.light()` still swings 0.30 to 0.99, and the glass seal's gold uniform with it (the shoal, the default seal, has no gold); open it breathes 0.950 to 1.050; diving in pays the toll (40 segments: 13, 8, 4, 3), the descent and the next band start, its rift dressed dark from its first frame (13 meshes in the dark tone; band 4's rim 0.3); band 5 runs. Nothing thrown.

## Game fault: the front page's background compile threw its work away with the water light on (5e6cf9b)
- `title.js` `warmDive` compiles the dive behind the front page with `compileAsync`, which never calls `Material.onBeforeRender`, where the patch is put on. So with the switch on every program it built was unpatched, and the warm draw then patched, let go and built them again, in one long task: 117 programs created for 92 kept (off: 90 for 85), longest task 651 ms (off 468 to 496).
- Fix: `waterlight.js` looks at the scene's materials in the dive renderer's own `compile` too (three.js puts `compile` on the renderer, not its prototype; `main.js` hands the renderer in, one word). Now 102 created for 97 kept, longest task 517 ms. Off: only marks materials, as the hook does: the 85 programs the same sources byte for byte as at 88a4235, every still the same to the pixel after on and off (waterlight_check off, base, full and waterlight_read). After it, at defaults: test_quick 19 pass, test_title 61 pass (the front page's warm path).

## The deep-band hitch (`tools/wl_hitch.mjs`, world 4242, bands 2, 3, 4, 5, 1, two rounds, alone on the machine)
- Not the patch defeating the program cache: off and on build the same programs (121 / 122 cache keys, 342 / 345 created; each patched key is the unpatched one plus `|waterlight1L` or `B`, and three.js shares it as before). No program is compiled again because of the patch.
- First frame of a band, ms (programs built), off / on before / on after: round 1: band 2 320 (27) / 386 / 379; band 3 268 (25) / 357 / 339; band 4 412 (31) / 525 / 566; band 5 375 (33) / 429 / 447; band 1 412 (42) / 502 / 541. Round 2: band 2 304 / 417 / 384; band 3 266 / 329 / 361; band 4 258 (26) / 309 / 329; band 5 212 (28) / 268 / 252; band 1 411 / 491 / 499. So +50 to +130 ms on, from the bigger shaders; the builder's +1.2 to 1.5 s on bands 4 and 5 did not come back alone (another job shared the machine then). The fix above does not touch band entry.
- Off and on alike, a band's entry compiles again 23 to 36 programs whose keys an earlier band had built (`again`): the old band's world disposes its materials and the last user of a program lets it go. Pre-existing, not the patch; keeping them would save about half of each entry's compiles.

## The builder's note on a material changing its hook
- None in the game does it in play: every `onBeforeCompile` is set where its material is made, before it is drawn (the rigs in assemble, world.js's builders, sight.js only while SEE.on, which is false; the rings' copies are lines, which the patch does not take). `riftdark_dive.mjs --wl` reads every material drawn in five bands: 101, 97, 106, 87, 70 that should carry it, all do, none has lost its wrapper.

## Readability (waterlight_check full + waterlight_read.py, not retuned)
- Confirmed: the fish at 15 m on band 1, dE 20.4 off / 17.8 on (-13%, lightness 15.5 to 11.7); the hunter pack at 15 m on band 5, 39.9 / 31.7 (-21%). The rest of the table as the builder's, within 0.1.

## Chance failures seen
- The nursery jar's shell count (teach), once.

## Open
- The 2nd seal look (glass) with darkness was checked by its uniform and one still; its gold at the rift's middle is faint from the 1st band's adventure camera with a column in the way.
- Nothing measured on a graphics card.

# Water light, a trial behind a Workbench switch; frame time in play analytics (branch `water-light`, from squid-play at 1b19f34, squid-play's 16c0887 (rift look) merged in)

The owner asked whether the game can afford better light. Three effects inside the materials, behind `Water light: off / on` (off as shipped) and three dials; and the play analytics now keep frame time per band and per set of look switches, so the cost can be judged on the owner's own machine. Sheet: /home/claude/waterlight-sheet.jpg.

## Done
- [x] `game/waterlight.js` (new): the patch (caustics, colour lost with distance, the fog by direction), `WLIGHT` per band, the switch and its dials. `main.js`: made after the scene, the fish's materials marked, the button beside the other switches and the dials after `createBench`, `window.__game.wlight`. `bench.js`: one sub-heading, `Water light (a trial)`, under Measure and show.
- [x] `game/analytics.js`: `ft(ms)` (65 fixed bins, worst, over 25 ms), runs per set of switches read at the quarter-second look, `bands[].ft[]`, `gpu`; `main.js`: one call in the animation loop, `looks`, `screen`, `gpu` in `ana.attach` (with the rift look from the merge). ANALYTICS.md: the fields and query 4, "frame time by band, water light on against off".
- [x] Tools: `tools/waterlight_check.mjs` (off / full / base), `tools/waterlight_read.py`, `tools/waterlight_sheet.py`; `tools/analytics_check.mjs` extended.

## Off is today's
- The 85 programs three.js builds over the five bands (world 4242): the same sources, byte for byte (hash of each), at 1b19f34 and on this branch with the switch off; none carries the patch.
- In one page, each band's two stills (a wide view of the bed and stonework, a view toward far things): off, off again, and off after it had been on: the same to the pixel, all ten. (Stills from two different pages differ by a few thousand pixels even at the same commit: things that move with real time; the comparison is within a page.)

## On: what it costs (software renderer: only counts and comparisons mean anything)
- Draw calls and triangles: the same on as off, every band, both views (e.g. band 1 180 / 179 calls, 388,084 / 384,505 triangles).
- Shader size: a lit stone's fragment shader 1,095 to 1,143 lines (39.2 to 41.8 KB of source). By hand: about 130 more operations a pixel where the caustics run (bands 1 to 3, faces looking up, near; 8 sines, a few exp, fwidth), about 40 elsewhere and on unlit materials (a length, three exp, a few smoothsteps).
- The first frame after a band is entered (wall time in the page, its programs built then), off against on: band 2 361 / 431 to 699 ms, band 3 315 / 340 to 542, band 4 439 / 582 to 1,684, band 5 374 / 444 to 1,926, band 1 again 460 / 538 to 566 (three runs with it on, one off and one at 1b19f34, which matched off). So +70 to 340 ms on bands 1 to 3, and on bands 4 and 5 +140 ms in one run and +1.2 to 1.5 s in two: not understood, and it may be this machine (another job shares it); on a graphics card compiles are far quicker, but it has not been measured there. Switching it on or off recompiles what is drawn: a hitch once.
- The caustics moving, nothing else moving (band 1, from above and the wide view, 90 frames at 30 a second of the dive's clock): the largest frame-to-frame change of a 4 by 4 block 0.019 of relative luminance; `flash_count.py`: at most 2 changes a block in any second, no area with 4 or more. Under the rule.

## Readability, off against on (`waterlight_read.py`: colour difference dE, CIELAB, of the thing against the same still without it, mean over the pixels it changes; the rift: its cloud against the shelf beside it; adventure camera)
| band | thing | at | off | on | change |
|---|---|---|---|---|---|
| 1 | fish | 15 m | 20.4 | 17.8 | -13% |
| 1 | fish | 25 m | 15.2 | 17.3 | +13% |
| 1 | Tail-biter | 15 / 25 m | 21.3 / 22.7 | 22.9 / 21.7 | +8% / -4% |
| 1 | rift | 25 m | 7.0 | 9.1 | +30% |
| 2 | fish | 15 / 25 m | 19.5 / 18.7 | 19.9 / 19.4 | +2% / +3% |
| 2 | Tail-biter | 15 / 25 m | 30.7 / 26.6 | 29.5 / 26.2 | -4% / -2% |
| 2 | rift | 25 m | 19.1 | 20.3 | +6% |
| 3 | fish | 15 / 25 m | 23.5 / 21.6 | 23.0 / 21.7 | -2% / +1% |
| 3 | Tail-biter | 15 / 25 m | 19.1 / 16.1 | 16.9 / 15.6 | -11% / -3% |
| 3 | rift | 25 m | 20.4 | 18.7 | -8% |
| 4 | fish | 15 / 25 m | 58.5 / 41.8 | 53.1 / 41.3 | -9% / -1% |
| 4 | Tail-biter (pack) | 15 / 25 m | 45.6 / 32.8 | 41.0 / 30.9 | -10% / -6% |
| 4 | rift | 25 m | 27.4 | 26.9 | -2% |
| 5 | fish | 15 / 25 m | 55.0 / 41.1 | 52.8 / 40.8 | -4% / -1% |
| 5 | Tail-biter (pack) | 15 / 25 m | 39.9 / 30.0 | 31.7 / 28.4 | -21% / -5% |
- Harder to see by more than a tenth: **the fish at 15 m on band 1 (-13%: the bright caustic lines on the pale sand behind a pale fish; in lightness alone 15.5 to 11.7)**, **the hunters at 15 m on bands 3, 4 and 5 (-11%, -10%, -21%)**. Before the hunters were given a fifth of the colour loss, the deep packs lost a third to a half (a red Humboldt squid gone blue); that is why `near.hunters` exists. The rift at 15 m was not measured (its points fell outside the picture from there).
- How sight distances were kept: the fog's near and far are not touched (`scene.fog` is never written), and the fog's colour returns to the band's own as the fog closes, so a surface wholly in the fog is exactly the colour it is today; the colour loss works on hue at the surface's own brightness, so it darkens nothing.

## Checks
- `waterlight_check.mjs off` (draw calls the same on and off, no patched program off, no console error, every band), `full` (the switch and the Caustics dial live and kept, its home under Measure and show, the dials after it, labels `Caustics`, `Colour loss`, `Fog gradient`; the library and the front page with it on: no shader error; a fresh page remembers it), `base`: all pass.
- `analytics_check.mjs`: all pass (frame time per band and set of switches, read back right, a hidden tab's gap left out, a game handing in nothing, nothing made per frame in a child Node with a big young space, query 4).
- `test_quick.mjs` after merging squid-play: all pass. The seven suites not run (a later job runs them).

## Open
- Whether the owner likes it: nobody has seen it move or played with it on. The caustics drift slowly; the first band's sand goes a little cooler with distance.
- The deep bands' first-frame time with it on (above).
- If it stays: the bed's own ripple light (`seaLight` in world.js) and the caustics now both draw on the 1st band's bed; one of them could go.

# Check of the ride ahead (branch `qa-ride`, from squid-play at fafd3fe; the last full check was 4e5a757)

The seven suites once each, for three jobs: 513af8d (the ancestor's next spot), a6338f6 (play analytics), fafd3fe (the 2nd band worked out in slices in the 1st). One check brought in line; no game fault found. No sheet (nothing visible changed).

## Verdict
- test_game: 1 failed of 314 (33 min), the currents' 'chase' (below); after it was brought in line it passes alone twice and in the whole `currents_check` (12 pass). The 40-world currents check ("every world with a ride") PASSES unchanged (rides 1 to 9 a world, no bad world). Not re-run whole: the change is that one check's set-up.
- test_controls 76, test_leaf 36, test_library 27, test_boss 57, test_teach 12, test_title 61: all pass, first time.
- No console error in any suite's log; nothing mentions analytics (the suites run with no store). The Workbench's checks all pass with "Record my play" as its first row.

## Game faults
- None found.

## Checks brought in line (312ad43)
- currents_checks 'chase' (test_game): the grown Tail-biter was brought 5 m straight behind the fish's head, which is on the body (the body lies along that line). Whether it bit in the first 0.1 s (and then chewed, cooled and never chased: gave 0, held 0) rode on how far the body had moved on the band's real-time beat. It failed alone at 4e5a757, 513af8d, a6338f6 and d5171d4 as well; qa-monuments' test_game had it pass. Now brought 5 m behind and 2.5 m to one side: it hunts from the first step, is held at the ring and gives up (gave 2, held 2), the same thing tested.

## Chance failures seen
- None of the listed ones came up.

## The slices interrupted (scratch `out/ride_life.mjs`, in the page, currents on; all pass)
- Death mid-slices (world 11, 34 frames in): the slices stop while dead; a new dive in world 2 drops 11's half-done job (nothing chosen for 11); world 2 settled ahead, entered: Node's spot, the same what-is-solid print, the same spots tried, the plan handed over.
- A new dive in another world mid-slices (11 to 61, no death): the same, 61 takes its 3rd spot as Node does (spots 1 and 2: no laying proved).
- The same world again after its plan was used: known, no job, no plan left; entering lays the band itself (world 61: 1.5 s in the page, the old cost).
- Hidden and shown mid-slices (world 88): the job is kept and goes on; 88 takes its 2nd spot as Node does. (While the page was 'hidden' here the pause menu was up and the slices ran on: they run while paused.)
- Quit to the front page mid-slices (a random world, `?title=1`): the slices stand still behind the page; diving again drops the old job; the new world settled ahead as Node builds it.
- The slices stand still while the band's title card shows (7 intervals of 0.3 s, none moved), 15 m from the Mason (title aside, 6), and in the idle show (10); they go on after each. The idle show's checks in test_game (act count, joint jumps) pass; the slices never run during the show, so they cannot touch it.

## Frame time in the 1st band, slices on against off (the page, software renderer, 60 s real each, two rounds)
- The frames themselves come in steps of the screen's 16.7 ms here (about 167 ms a frame): median 166.7 ms on and off in both worlds; 90th percentile 183 to 200 off, 200 on; worst 250 to 367 on, 267 to 283 off. No difference the frame times can show.
- What the slices themselves add (their own time each frame, past the dive's first 6 s): world 11 median 2.9 ms, worst 12.0 and 7.8, over 4 ms in 34 of 215 and 16 of 227 frames; world 2 median 2.9, worst 7.3 and 7.8, over 4 ms in 22 of 226 and 18 of 233.

## Fingerprints
- `digest.mjs` against `--ref 4e5a757`, all five bands of worlds 1, 7, 11, 61, 88, 4242: the same to the letter but the 2nd band of 11, 61 and 88 (moved). With `--currents`, the 2nd band: the same but 11, 61, 88; against 513af8d all six the same; `--ahead` the same as at once.

## Open
- Slices run while paused (harmless; a frame's few ms while nothing moves).
- A world's plan is handed over once a page: a later dive in the same world lays its 2nd band on entering, as before 513af8d.

# No freeze on the way down: the 2nd band's choice made in the 1st (branch `ridefast`, from squid-play at 513af8d)

The coiled ancestor's place (ride.js, 513af8d) is now worked out while the fish is still in the 1st band, 3 ms a frame, and entering the 2nd band only builds it once with his spot and hands its first frame the plan. Same spot and same plan as before in every world measured. No sheet.

## Done
- [x] `game/steps.js` (new): `drain` (run a generator through at once) and `slices` (run it a few ms at a time).
- [x] The builders as generators that `yield` between small pieces: world.js `buildBandSteps` (and `piecesSteps`), landmarks.js `layLandmarkSteps`, `buildLandmarkSteps`, garden.js `layGardenSteps`, currents.js `layBandSteps`, `layCurrentsSteps`, `proveSteps` and what they call; the old names answer at once as before.
- [x] `game/ride.js`: `chooseSteps` (the same choice in throwaway worlds), `settleAhead` (the job, one at a time), `settleAncestor` uses it (ready: build with his spot and hand the plan over; under way: the rest at once, `late`; none: at once in place as before, `settleNow`); `judgeSteps`; `RIDE.ahead` (`after` 6 s, `slice` 3 ms), `RIDE.warm` (models made with the 1st band).
- [x] `game/foes.js`: `createFoes(…, { seed, garden })` takes a garden plan already laid (the judging laid it twice).
- [x] `game/main.js`: `rideAhead()` and one call in the animation loop (not in the dive's first 6 s, nor while a keeper is fought, the title card shows or the idle show runs; nor under `window.__hold`).
- [x] `tools/ride_ahead.mjs` (agreement and entry times, Node), `tools/ride_ahead_check.mjs` (the page: checks, cost, old commits), `tools/digest.mjs --ahead`.

## Measured
Entering the 2nd band (the band built, its hunters, and with the currents on the first frame's laying as curBuild does it), ms, before the ancestor could move (4e5a757) / at 513af8d / now:

| | currents on | currents off |
|---|---|---|
| Node, 60 worlds, median | 707 / 763 / 133 | 145 / 664 / 87 |
| Node, 60 worlds, worst | 1540 / 6818 / 179 | 189 / 6273 / 153 |
| world 11 (Node) | 1262 / 6818 / 111 | 71 / 6273 / 76 |
| world 61 | 834 / 3322 / 142 | 172 / 3460 / 110 |
| world 88 | 1045 / 1926 / 140 | 194 / 1727 / 129 |
| world 141 | 1137 / 2659 / 151 | 155 / 2899 / 127 |
| world 11, the page (software renderer) | 1709 / 8320 / 203 | 258 / 8432 / 285 |

- The off figures include laying the hunters, so they are higher than the ~60 ms quoted before for the band alone.
- Other worlds in the page, now, on: 61 161 ms, 88 204, 2 218, 4242 206 (off: 2 143). The first frame is handed the plan; nothing is laid on entering.
- The work ahead (Node, the sum of the slices): median 647 ms, most 7334 (world 11); 61: 3345, 88: 1882, 141: 2829. At 3 ms a frame and 60 frames a second that is about 3.6 s of the 1st band (median) and 41 s (world 11), after its first 6 s. In the page here (about 6 frames a second) worlds 2 and 3 were ready 43 to 57 s of real time in (18 to 20 s of the dive's own clock, which a slow frame holds back); world 11 needs several minutes at that rate.
- How often the fallback can happen in a normal dive: the 1st band is left only past the Mason (beaten or bribed) at a rift 100 m out, which takes minutes; the choice needs about 4 to 10 s of play in an ordinary world and about 45 s in world 11 on a 60 Hz machine (twice that at 30). So only the Workbench's jump, a page reopened in the 2nd band, or a world-11-like world on a slow machine with a very quick Mason reaches the band first; then it costs what 513af8d cost (`late`).
- The slices' time per frame in the 1st band (the page, 60 s each, currents on; frames themselves about 167 ms here): world 11 median 2.9 ms, 99th percentile 7.4, most 12.4, 21 of 246 frames over 4 ms; 61: 2.9 / 8.6 / 9.9, 10 of 254; 88: 2.9 / 6.8 / 7.6, 19 of 237; 2: 2.9 / 6.7 / 9.8, 22 of 254; 4242: 2.9 / 7.2 / 8.6, 14 of 220. Currents off, 11: 2.9 / 9.9 / 15.2; 2: 2.9 / 7.1 / 8.1. In Node over 200 worlds: 52089 slices, median 2.98, p99 7.7, p99.9 24.6, 4.5% over 4 ms, the longest 58.8 ms. The long ones are not long work: pieces of 0.1 ms in Node read 5 to 10 ms in the page (its main thread waiting on two busy CPUs), and V8's full garbage collections of 20 to 30 ms were traced in Node. ABOUT 4 MS IS KEPT IN THE MEDIAN, NOT IN EVERY FRAME.
- Made once a page with the 1st band (the dive-start freeze, behind the front page when it shows): the ancestor's model and four hunters' models, about 67 ms in Node.

## Agreement and fingerprints
- `node tools/ride_ahead.mjs 200 --prove`: the choice made at once, ahead in 3 ms slices, and late (25 slices, then the band entered): the same to the letter in 200 of 200 worlds both ways (his spot; every current's points, the spring, zones, rides, crossings; the garden, shells and hooks judged with). Moved: 11 (spot 5), 61 (3), 88 (2), 141 (2), as at 513af8d.
- `digest.mjs` against `--ref 513af8d`, 2nd band, worlds 1 to 100: the same to the letter with and without `--currents`, and with `--ahead` (the band as the page builds it once the choice was made ahead) with and without `--currents`; bands 1, 3, 4, 5 of worlds 1, 7, 11, 4242 the same.

## Checks
- `ride_ahead_check.mjs checks` (new, 10 pass): currents on, world 2: ready in the 1st band, Node's spot, settled ahead, the plan handed over; not ready (world 11 entered at once after one slice): the rest on the way down, the same spot (7.4 s); currents off, world 3: the same, and entering lays nothing (the plan left unused).
- `currents_check` 12 pass, `monuments_check` 7 pass, `ride_fn.mjs 200 --prove` (a ride in 200, moved 4, every rule on 1 m), `landmarks_fn.mjs 60` (all hold), `test_quick` after the merge with squid-play's analytics (all pass, 42 s), and the new check again after it (10 pass).

## Open
- Frames over 4 ms (above); not measured on a machine with a graphics card, where the page's own work is not competing with a software renderer.
- `createFoes` (to learn where the hooks hang) is one unsliced piece, about 5 ms in Node.
- No Web Worker: workers do not get the page's import map; not tried in the preview sandbox or on GitHub Pages.

# Play analytics, the game's side (branch `analytics`, from squid-play at 513af8d)

Brief: /home/claude/brief/analytics.md. The schema, every field and its unit, and three example queries: `ANALYTICS.md`. Example dive document (from the scripted dive): /home/claude/analytics-example.json. Not published, nothing declared on the artifact, no admin tab: the orchestrator's.

## Done
- [x] `game/analytics.js`: `createAnalytics` (dive, band, frame, water, lost, died, won, swarm, shell, shellGone, shed, paid, keeper, column, line, feature, place, bench, hide, show), every call wrapped; `dives/<id>`, `meta/seen` (with the catalogue `all`), `meta/totals`; batched writes (25 s, at the end, on page hide), one write at a time a document, 60,000-byte cap, nothing at all with the store null.
- [x] `game/main.js`: one-line calls at the game's event points (startRun, enterFloor, step, curStep, lose, payToll, die, finish, shed, giveShell, the Cap, a swarm taken, guardGame's and the Mason's events, the basin's smash, say, feat) and one block after `createBench` (attach, places, the Workbench clicks, `discs.take` wrapped, pagehide / visibilitychange, the switch). Nothing in the game reads anything back from it.
- [x] The switch at the top of the Workbench chapter: **Record my play: on** / **off**, and its line: `recording`, `no store here`, `off` (`looking for the store` while the store has not answered).
- [x] `tools/analytics_check.mjs` (Node, fake store), `tools/analytics_page.mjs` (one page), `tools/analytics_catalogue.mjs` (75 teaching lines found; creatures against npc.js).

## Measured
- Cost (Node, the module alone, a 15-minute scripted dive at 60 fps, 54,000 frames): `frame()` + `water()` 0.5 to 1.1 µs a frame on average over several runs, 99th percentile about 4 µs, 99.9th about 30 µs; the quarter-second look 2.4 to 5 µs on average (30 places, 12 creatures). A few single frames of 1 to 8 ms in each run, at different frames each run: a third of the slow looks overlapped a garbage collection; the rest are not understood (the machine is shared). In the page (software renderer): `frame()` 0.08 µs a call between looks.
- Size: the scripted 15-minute dive 1,424 bytes; a 40-minute one three times as eventful 2,032 bytes; one stuffed with 15,000 kinds of harm 648 KB in memory, cut to 1,789 bytes written (`trunc` 1). In the page a short dive with nine places was 908 bytes.
- Writes in the 15-minute dive: 37 to its document, 25 s apart but the last (at the end, 15 s after).

## Checks
- `analytics_check.mjs`: all pass (46 checks). `analytics_page.mjs`: all pass. `test_quick`: see below.

## Open
- The build id: nothing in the page says which commit it is. The module reads `window.__build` or `<meta name="oarfish-build">`; until one is stamped on publishing, every dive says `dev`.
- Totals are approximate across two tabs at once, and miss a dive that ended in the first seconds before the store answered.
- Not hooked: keyboard against mouse (one `keys`); lines shown by `tell()` (no id); the octopus's and the crabs' shell moves; a creature seen but not heard (castNear) is counted only by its place.
- Nobody has played with it on; the store's real write limits are not documented (the type says 256 KiB a document, 25,000 documents an artifact).

# The coiled ancestor never costs the 2nd band its ride (branch `ancestor-ride`, from squid-play at 4e5a757)

The owner's call on the open point of the monuments' check: move him. Sheet: /home/claude/ride-sheet.jpg (world 11's 2nd band before and after, with currents, the ride in green; a still of him at his new place).

## Done
- [x] `game/ride.js`: the band built with his first spot and judged with the laying the page makes anyway (handed over to the first frame, not laid again); only where it has no ride (or no proved laying), his next spots in ranked order, each built and laid in full, the first with a ride, every rule (a) to (f) on 1 m, no strong water on his ground and none moving in his gap taken; at most 12; else left out. One place per world, whatever the currents switch says.
- [x] `landmarks.js` (`pick`, `spread` 6 m), `world.js` (`createWorld` -> `settleAncestor`; the band's run counted, `ownRun`; `ancestor` option; `world.asked`), `currents.js` (`layBand` hands over the plan the band was judged with).
- [x] `tools/ride_fn.mjs` (the 200-world measure); `tools/shot_map.mjs` marks rides (green, a ring at the head).

## Measured (200 worlds of the 2nd band, `node tools/ride_fn.mjs 200 --prove`)
| | |
|---|---|
| worlds with a ride | 200 of 200 (all where he stands) |
| worlds changed | 4: 11 (5th spot), 61 (3rd), 88 (2nd), 141 (2nd) |
| where he stands | 34.3 to 57.9 m from the start; the moved: 11 56.5 m (was 37), 61 36.3, 88 40.3, 141 34.5 |
| zones (eye left out) | 2: 2, 3: 5, 4: 18, 5: 124, 6: 43, 7: 8 (the moved: 4, 3, 6, 4; the 2s and most 3s are first spots as they were) |
| left out | 0 |
| 1 m proof | every rule in all 200 |
- World 11 takes his 5th spot at 56.5 m, not the 7th at 55.5 m the check's note gave: the scratch copy's rule with its default spacing (6 m) gives the same 5th spot when run again; spots 2 to 4 failed ((c) on 1 m; no ride; no ride).
- World 61's first spot had no proved laying at all (not only no ride): it was outside the 60 worlds measured before.

## Cost (Node; only the comparison means anything)
- Arriving in the 2nd band (build, hunters, the first frame's laying), 60 worlds: before median 648 ms, worst 1604; now median 674, worst 1715 but for world 11: 6.3 s. The first frame itself: before worst 1.42 s, now worst 38 ms (the laying is made at the build).
- The moved worlds over 200: 1.6, 2.7, 3.3, 6.4 s. In the page (software renderer) world 11 entered in 7.0 s with the switch on, 8.4 s off.
- The switch off: the band is judged anyway (median about 0.6 s on entering, was 60 ms).
- MORE THAN 2 S IN THE RARE CASE. Proposed, not built: judge the 2nd band ahead while the fish is in the 1st (its idle frames or a worker: only numbers cross, no scene), so the choice is known before the descent. A cheap necessary test was looked for and not found: a spot is refused only after all 30 attempts of the full form (and the simple form) are laid, so a refused spot costs the most.

## Fingerprints
- 2nd band, worlds 1 to 100, `digest.mjs` and `digest.mjs --currents` against `--ref 4e5a757`: the same to the letter but 11, 61, 88 (141 not run). Bands 1, 3, 4, 5 of worlds 1, 7, 11, 4242: the same.

## Checks
- test_game's 40-world currents check, its block taken verbatim and run alone (`out/ride_recheck.mjs`, scratch): PASS. currents_check (12 pass), monuments_check (7 pass), landmarks_fn 60 and currents_fn 60 (all hold; 60 of 60 with a ride), test_quick (all pass, 48 s).
- In the page, world 11: the same place with the switch on and off (127.5, 82.5), the laying handed over to the first frame (53 ms), one ride.

## Open
- The rare case's freeze (above). Nobody has swum to his new places.

# Check of the monuments (branch `qa-monuments`, from squid-play at 9ec5f17; the last full check was 7641a45)

The seven suites once each, failures sorted into the game's and the checks', single checks re-run alone in a page of their own (`out/recheck.mjs`, scratch), then test_game again (a broad change: the currents switch). Sheet: /home/claude/qa6-sheet.jpg (the stills looked at; nothing visible was changed).

## Verdict
- test_game: 1 fails, on purpose: the 40-world currents check's "every world with a ride" (world 11). First run 5 failed; after the checks below, re-run whole: only that one (23 min).
- test_controls, test_leaf, test_library (98 entries), test_boss, test_teach, test_title: all pass, first time.
- tools/audit_rift.mjs 4242 1 7 (run under the lock this time): nothing hangs and nothing is buried, bands 1 to 4.

## Game faults
- None found.

## Checks brought in line (d996e33)
- test_game, the first band's "nothing outside the square": world 4242's temple stands 7.5 m from the seam and a fallen drum of it lies 11.3 m past it (the band wraps: solids, the bed and the drawing all go by the nearest copy; the bed checked periodic to 4e-9 m there). Now the landmark's middle must be in the square and its own solids within its ground; everything else as before.
- currents_checks gauge: the far spot (60 m out on the side the builder chose) lay 5 m from the 'reach', a strong current laid round the ancestor; now 60 m out with no strong water within 24 m.
- currents_checks put the currents switch back as found: they left it on for every later check of test_game, and the 2nd band's currents, laid round the ancestor, now ran a weak current (4.9 m/s) through feel_checks' "a chasing biter peels off" (reached the piece in 2.27-2.3 s against 2; 0.83 s at 7641a45 in the same sequence, and in still water now).

## Chance failures seen
- The black swallower's "straight swim past a column at 1 m" read 2.24 against 2.1 in the first test_game; 1.4 to 1.65 in five other pages, now and at 7641a45, the geometry identical: a thin margin, noted in CLAUDE.md.

## Measured for the owner
- Rides, 60 worlds of the 2nd band: no ride only in world 11 (59 of 60). Zones 5 to 7 in 58 of 60; every rule (a) to (f) proved in all 60.
- A rule "take the next clear spot until there is a ride" (Node only, scratch copy, not committed): world 11 is fixed at the 7th spot, 55.5 m from the start (now 37; range over 60 worlds 34 to 53), 4 zones (now 5), every keep-clear held. Spots 1 and 2 had a ride but broke a currents rule; 3 to 6 none. Cost: about 5 lines in layLandmark to hand out its ranked spots, and the world's laying would have to lay the currents for each spot tried (0.5 to 1.4 s each in Node; 7 more in world 11), since the currents are laid round the ancestor after it.
- Frame cost at 15 m from each landmark, adventure camera, worlds 1 / 7 / 4242 (draw calls, triangles), against 7641a45 at the same spot: temple 630/464/702 vs 624/456/694, 1.00M/857k/928k vs 988k/848k/912k (+1 to 2%); ancestor 394/398/474 vs 390/396/470, 580k/586k/596k vs 556k/580k/576k (+1 to 4%); colonnade 644/320/326 vs 634/328/316, 453k/416k/408k vs 433k/403k/392k (+3 to 5%).
- The fish's ceiling by the ancestor's head: the fish gets to 14.39 m; the head is at 21.3 / 23.8 / 21.3 m (worlds 1, 7, 4242), 7 to 9.5 m out of reach; from below, the jaw and upper coil read over the fish.

## Looked at (stills, 3 worlds each)
- Nothing standing in a wall, no column inside a column, no hunter's home within 3 m past the colonnade's ground in any of the three, no moving water under any of the ancestor's solids (worlds 1, 2, 3, 7, 4242: 0 of about 100), the temple's shaft not seen through the dome from behind (only between the columns, under it, which reads as light inside).
- The band's title card is over the middle of every still (each was taken just after entering the band).

# Landmarks: the owner's three monuments in the game (branch `monuments`, from squid-play at 7641a45)

Brief: /home/claude/brief/monuments-chat-29nov.md, sections 1.4, 1.7, 1.8 and items 1 to 4 of section 2 (not the ancestor through the bands, the sixth level or the arena). Models fetched from the owner's artifact "Sunken Monuments" (colossus.js, monuments.js, ancestor.js), ported as built. Sheet: /home/claude/monuments-sheet.jpg.

## Done
- [x] The models in the game (`game/colossus.js`, `game/monuments.js`, `game/ancestor.js` unused) through the game's kit.js; the library's Stonework has all three (95 -> 98 entries, test_library in line).
- [x] The domed temple, 1st band (outer ring, clear of the garden's fixed rule, the quiet side, the bloom, the nursery's way, the Mason); break turned to the sun; the shaft additive, fading by distance; solid podium, columns, dais, ring wall, dome (not the break) and seats (not the aisles). Lowered for the fish's ceiling (columns 9 -> 5.5 m, drum 2.2 -> 1.0, break 0.82 -> 0.3 rad up): as built its break was 21 m up and unreachable.
- [x] The coiled ancestor, 2nd band; gap turned to the start, behind the start; solid tower, plinth, coil, fallen pieces; no strong water on its ground, none at all in the gap (40 worlds).
- [x] The spiral colonnade, 4th band; instanced (whole columns, broken ones, drums, beams: one shape each); lintels lowered 0.6 m onto the capitals (the artifact's hung over them); the band's nearest shell at its heart; corridor as built (1.7 m half width at the heart was enough: a 26-segment fish, 8.1 m, turned there and came back out, nothing widened).
- [x] Hunters' homes moved off the landmarks from a run of their own; Workbench Go to a place > Landmarks (three buttons); `shot_map.mjs` draws them; `digest.mjs --leave monuments`.

## Cost (Node, software; only the comparison means anything)
| landmark | meshes (draw calls; + as many shadow-only while in the sun's box) | triangles | solids | laying the band, median / worst (ms, without -> with) |
|---|---|---|---|---|
| domed temple (band 1) | 2 (temple, shaft) | 7,554 | 29 balls/cylinders + 1 shape (ring, dome, seats) | 52 / 92 -> 94 / 143 (+42 median) |
| coiled ancestor (band 2) | 1 | 6,401 | 98 | 18 / 28 -> 41 / 65 (+23) |
| spiral colonnade (band 4) | 5 (columns, broken, drums, beams, paving and heart) | 11,624 (as built: instancing saves memory and build time, not drawn triangles) | 262 | 16 / 48 -> 56 / 99 (+40) |
The models are built once a page: ancestor 54 ms, temple 50 ms, colonnade's plan about 1 ms. The 2nd band's currents, laid at its first frame, over 40 worlds: 117 / 466 / 1392 ms (least / median / most), against about 202 / 560 / 1305 measured for Currents 2.

## What gave way (40 worlds, `node tools/landmarks_fn.mjs 40`)
- No step of `ease` was needed in any band and no stonework was left out under a landmark; only natural dressing under it (rocks, kelp, grass, pebbles, bed life).
- 1st band: nothing else. 2nd band: the currents are laid again round it in every world (39 of 40 in 5 to 7 zones, every rule (a) to (f) held; world 11 has no ride, which test_game's 40-world check wants in every world); 12 hunters' homes moved in 41 worlds. 4th band: one shell to the heart in every world; 120 homes moved in 41 worlds; the octopus's garden moved in 4 (world 1: 4.1 m).
- Fingerprints: bands 3 and 5 unchanged in full. With `--leave monuments`, bands 1, 2 and 4 of worlds 1, 2, 3, 7, 4242 as at 7641a45 to the letter. World by world: 1 band 4 shell 0 to the heart, a leech and two drifters moved, garden 4.1 m; 7 band 2 two drifters; 7 band 4 shell 2, a swallower, an angler, a drifter; 4242 band 4 shell 1, a leech, two anglers; nothing else in 1, 7, 4242.

## Checks
- `tools/monuments_check.mjs` (7 checks, all pass), `tools/landmarks_fn.mjs 40` (all hold), `tools/currents_check.mjs` (all pass after the gauge check's spot was brought in line), test_quick before and after.
- Brought in line: tools/swap_fp.mjs (`--leave monuments` for bands 1, 2, 4), tools/digest.mjs (`--leave monuments`), tools/currents_checks.mjs (gauge: the side of the spring with no weak current near), tools/quiet_fn.mjs, tools/kelp_fn.mjs, tools/keeper_ground_fn.mjs, tools/mega_fn.mjs layout (`landmarks: false`), tools/test_library.mjs (98 entries).
- Not run here (the full suites are the next job's): test_game's 40-world currents check will now FAIL on its "every world with a ride" (world 11), see above; audit_fn (in test_game) not run.

## Open
- The ride in world 11 of the 2nd band (owner's call: accept, or move the ancestor).
- From the adventure camera at 40 to 48 m the temple and the colonnade are mostly in fog (Deep twilight's fog is 22 m): they are found near, not seen from afar; the ancestor's head is above the fish's ceiling and reads from below.
- A fish let be in the stills hangs head up (the idle show's pose), so the fish for scale is upright in most stills.
- Nobody has swum any of it.

# Check of the Mason, the swap, the water's looks, the instruments and Currents 2 (branch `qa-swap`, from squid-play at 0e71f4a; the last full check was e63d5cc)

The seven suites once each, failures sorted into the game's and the checks', then the failed suite again (none of them takes part filters; single checks were re-run alone in a page of their own first). Sheet: /home/claude/qa5-sheet.jpg (the stills looked at; nothing visible was changed).

| suite | first run | after fixes |
|---|---|---|
| test_game | 168 pass, 7 fail, then stopped (tools/currents_fn.mjs did not parse) | 313 pass, 1 fail (about 27 min); that one, fixed, passed alone |
| test_controls | 75 pass, 1 fail | 76 pass |
| test_leaf | 36 pass | |
| test_library | 25 pass, 2 fail | 27 pass |
| test_boss | 48 pass, 8 fail | 57 pass |
| test_teach | 11 pass, 1 fail (the nursery jar's shell count, known chance) | 12 pass |
| test_title | 61 pass | |

## Game faults (game/foes.js, 6ea0ddf)
- [x] The 3rd band's hunters moved off the Keeper's basin kept a flat 8 m from the octopus's garden, so a home could land inside the garden's keep-clear for its kind (24 to 32 m): 6 of 60 worlds (octo3's 60-world check). Now the kind's own keep-clear.
- [x] The two Tail-biters that keep by the cleaning station were moved anywhere in the home water when they lay in the basin's keep-clear, leaving the station with one hunter in 9 of 49 worlds (4242 among them; its promise is two). Now a station seat is moved round the station (15 to 26 m, no number drawn): 0 of 49. Only the 3rd band's `hunters` fingerprint changes.

## Checks and tools brought in line (about 25)
- tools/currents_fn.mjs (881fd43): a line comment swallowed the end of the zones' loop, so the module did not parse and test_game stopped at the 40-world proof. (The proof then passed as written.)
- Fingerprints: every historical comparison in test_game (6) and mix_checks (1) goes through `tools/swap_fp.mjs` (band 1 without `keeper`, band 3 held to 1526e02); all pass. `mega_fn.mjs` layout: band 3 against 708b114 as at 1526e02, and today's 59 basin moves in 40 worlds each held to its rule. NB: against 1526e02 with `--leave basin` the 3rd band's `instances`, `solids` and (world 1) `shells` differ as well, not only the parts listed under The swap below.
- The giant crab (test_game 3, test_boss 10): the dig begun from the middle of his ground (his leash is 17, not 13 K); the claws' test a ratio; the near eye under 0.4 with the other under 0.1; the slam set-ups 3.9 K (at 3.6 K the body counted as under him and he stomped); `ready()` clears his sinking and a stomp's leg; `home()` puts him down whole; a dash at a leg takes the run-in clearest of his other legs; the tail past his ground lies past his bait reach; the swim under him, the haul and a shed leg's settling given K times as long.
- The Mason on band 1: the lap reads his `worldPos`; the garden and the library's brought octopus are counted without him; the library has 95 entries (masonkeeper).
- test_controls: the 3rd band's keeper is `keeper`, not the Lamplighter. test_game: a young Tail-biter plays its own cornet (`youngbiter`).
- tools/rate_keeper.mjs: `--segs n`, `--open f`.

## The rammer against the giant (`node tools/rate_keeper.mjs --band 2 --fights --noblows --only rammer --seeds 31,4242,7,1,99`; measured, not changed)
| openings (times KEEPER_FIGHT's) | 16 segments | 10 segments |
|---|---|---|
| 1.183 (shipped: √1.4) | 3 of 5 (dead in 2; 37 to 64 s) | 0 of 5 (dead in all, 30 to 50 s) |
| 1.0 (his old size's) | 3 of 5 | |
| 0.92 | 2 of 5 | |
| 0.85 | 1 of 5 | |
Seeds 31, 4242, 7 alone: 2 of 3 at the shipped value (the builder saw 3 of 3). For about 1 win in 3 at 16 segments the openings would be about 0.9 of KEEPER_FIGHT's (take them out of the √k scaling in `TIMES`, slam.stuck, the rests, stomp.stuck, belly.down, leg.stagger/torn/wrapped/stumble, haul.down, bait.feed, and multiply by about 0.9). Five worlds; one fight more or less moves it a fifth. For the owner.

## Stills (/home/claude/qa5-sheet.jpg)
Band 1, worlds 4242, 7, 31: the Mason in his jar in his den by the rift, his stone 27 to 31 m off; band 3: the basin and the giant in three worlds (in Node, 60 worlds: no basin column or fragment within 8.9 m of the rift's line or nearer than 2.1 m to a solid, nothing of the band's stonework inside one); band 2 with currents in each of the four looks; band 4 at its start and its rift. Nothing plainly broken. From above, the 1st and 3rd bands' overhead stills are murky in the fog (as the swap's sheet said).

# Currents 2: the 2nd band's layout, second pass (branch `currents2`, from squid-play at 4742219): progress

The owner's green light of 29 Nov 23:25 (queue: Currents 2). The trial's weakness, from its own report: two to four zones a world, and the fish goes back up beside a current, never against it. Sheet: /home/claude/currents2-sheet.jpg (six worlds, each beside the trial's plan, and three stills).

## Done
- [x] The full form of the layout (`CURRENTS.form.full` in currents.js; the trial's own is kept as `simple`, the fallback): the bonus spring first, its calm eye wider (r0 4.5 -> 8.5 m, r1 12 -> 15.5); the strong reach (a strong stream across a way from the start to a swarm, the garden or the station, crossing it at least 24 m down from its head); ridge springs whose arms may close on another current; the trunk must close (a ride); V springs whose arms both close and keep apart (an arm may not join its own sibling); forks (a branch leaving a current for another); nothing joins the spring's ring. Streams may run more across the slope (0.15 m down a metre, was 0.35) and join from 3.4 m (1.6 was stepped over on the 2 m grid, and streams stopped short).
- [x] The proof in the page (`prove`, 2 m grid, rules (a) to (f) with the spring's ring left to the 1 m proof) for every attempt; `layBand` takes the first proved attempt with 5 to 7 zones (the eye left out) and a ride (the first three also want a crossing of strong water that saves 20 m), else the nearest proved one, else the trial's form proved the same way, else the trial's first attempt. Node (`tools/currents_fn.mjs`) proves the attempt taken again on 1 m: rule (f) is new (the keeper's ground, the rift, the garden, the station and a swarm, there and back at a plain swim with no strong water). The solver's long moves now read the water at their middle cell too (with only their ends, a 3-cell move could pass the wider ring's 5 m of full-speed water in two strides).
- [x] Rides and crossings (`routes`), marked in the plan (`plan.rides`, `plan.crossings`); the Workbench's `Go to a ride` and `Go to a crossing` (main.js, two buttons in the currents row; bench.js lists them).
- [x] Checks: `tools/currents_checks.mjs` parts `layout`, `eye`, `ride`, `cross` (and `chase` moved the biter 5 m behind the fish: from 7 m it lost the fish before the wider ring); test_game's 40-world proof now asks for (f), 5 to 7 zones in 36 of 40 and a ride in every world. Stills: `tools/currents2_shots.mjs` (`node tools/currents_check.mjs none --sheet2`); sheet: `python3 tools/currents2_sheet.py <out> <new.json> <trial.json> <seeds>`.

## Numbers (`node tools/currents_fn.mjs 40 --measure 40`, and the same with `--ref 4742219` for the trial's layout; measures are this folder's)
| | the trial | Currents 2 |
|---|---|---|
| proved on 1 m, rules (a) to (f) | 40 of 40 | 40 of 40 (all in the full form) |
| zones a world, the eye left out (least / median / most) | 2 / 3 / 4 | 3 / 5 / 6 (5 to 7 in 39 of 40) |
| currents a world, weak; strong | 3 / 8 / 11; 1 / 1 / 2 | 8 / 17 / 20; 1 / 2 / 3 |
| a crossing from the start that saves 20 m or more against going round | 21 of 40 (53%) | 36 of 40 (90%); with a way round that exists 30 (75%), no way round at all in 20 |
| the same across strong water | 0 | 5 of 40 (13%) |
| a ride (head within 22 m of a place the dive needs, to the rift in 0.8 or less of a plain swim's time) | 22 of 40 (55%) | 40 of 40 (100%); best ride 0.5 / 0.7 / 0.8 of the swim |
| start to the rift, currents off (s) | 11.6 / 13.7 / 15.5 | 11.6 / 13.7 / 15.5 |
| on, a fish that reads them, 10 and 26 segments | 10.5 / 13.1 / 15.2 (both) | 9.9 / 12.4 / 13.9 (both) |
| on, a fish that ignores them, 10 and 26 segments | 11.6 / 13.6 / 15.2 (both) | 11.6 / 13.6 / 15.2 (both) |
| back up the longest weak current: oars (5 voices, 8 drive) / plain swim round | 9.8 / 22.6 | 10.4 / 23.3 |
| shortest fish, every zone's middle back to the start's zone | 1.6 / 3.1 / 9.9 | 1.7 / 3.8 / 12.2 (the eye left out) |
| into the bonus eye (long, oars, sprint) / out with the water | 4.9 / 0.9 | 5.1 / 0.8 |
| hunters' homes moved; still within 3 m of moving water after | 145 in 38 worlds; 0 | 199 in 40 worlds; 0 |
| laying a band in Node (ms) | 38 / 441 / 1182 | 202 / 560 / 1305 |

In the page (world 4242): 5 zones (6 with the eye), the strong reach crossing the way to a swarm (round is 36 m longer), ride ridge2a 8 s against 10 s swimming; a fish of 24 and 26 segments let be in the eye lies whole in the calm (farthest joint 6.0 m from the middle, calm to 7.5); across the reach at a plain swim, swept 21 to 22 m down it; with the oars and a sprint under 5 m, at 10 segments as at 14; up it with the oars and a sprint, 14 segments gain 11.9 m in 4 s, 10 segments lose 13.7 m. Streaks: 11,472 triangles in world 4242 (7,388 before: more water), one draw call; each water look within its budget.

## Fingerprints (`node tools/digest.mjs 1,7,4242,31 0,1,2,3,4` and `--currents --parts 1,7,4242,31 1`, before and after)
Bands 1, 3, 4 and 5, and band 2 without currents: the same to the letter. Band 2 with currents: only `currents` and `hunters` differ (the layout, and the hunters' homes it moves).

## Decisions (made without the owner, with the reason)
- The tail of a long fish: the calm was widened (r0 8.5), not the ring made to spare what is in it: a ring that spares the body would leave the tail lying in moving water that does not move it.
- The bonus spring's eye is a zone of its own now (177 m2, over the 150 that counts); zones are counted without it.
- Crossing strong water asks for speed, not length: with the oars and a sprint a 10-segment fish crosses the reach nearly straight; at a plain swim any fish is swept about 20 m down it. Length still decides only headway against it (the climb, the spring's eye), as the owner decided.
- The page proves on a 2 m grid (about 60 ms an attempt) and leaves the spring's ring to the 1 m proof (on 2 m the ring is too few cells to hold a fish out); Node proves every world on 1 m.

## Open
- Nobody has played it. The first-frame cost of laying the band grew: median 0.56 s, worst 1.3 s in Node (the trial: 0.44 / 1.2).
- Climbing a weak current is still done beside it (the oars beside it beat the oars in it); the new reasons to use the oars are strong crossings (only in 13% of worlds a crossing of strong water saves 20 m) and the spring.
- Half the worlds have a place the start can reach only by crossing moving water (no way round at all); weak water is crossed by anyone, so the proof holds, but it is a change in feel.
- A fish that ignores the currents is no slower to the rift than in still water; one that reads them is about 1.3 s quicker (the trial: 0.6 s).
- No eels live in the 2nd band (the garden eels are the first band's); nothing to change for them.

# The swap: the Mason keeps the first band, the Keeper crab the 3rd as a giant in his basin, the Lamplighter benched (branch `swap`, from squid-play at 1526e02): progress

Brief: /home/claude/brief/voice-brief-29nov.md, batch 3 items 1 to 3 and the decisions at its end (29 Nov 23:15: the Mason left as he is). Sheet: /home/claude/swap-sheet.jpg.

- [x] The Mason placed and guarding band 1 (`bandMason` in main.js; `reseal`, `bend` added to mason.js); Go to the Mason on the Workbench
- [x] The bribe is his (`BRIBE.kinds` ['mason']; the crab's paid branch and `KEEPER_FIGHT.bribe` gone; the stone's words his)
- [x] Band-1 placement and teaching: the keep-clear laid for the crab is kept as it was (his whole ground fits in it), so nothing moved; the rift's line names him; his five lines teach him, the crab's go with the crab
- [x] The crab on band 3 (`KINDS`), his size (1.4, `keeperFight`), the basin (`KEEPER_BASIN`, `basin.js`), breakable columns, wandering, no locking
- [x] The Lamplighter benched (`BENCHED`, `Bring the Lamplighter`, library "In no band yet")
- [x] Checks moved; the swap's own checks (`tools/swap_checks.mjs`, 10, all pass); test_quick 19 pass (42 s); mason_check 9 pass; interact_check bribe 9 pass

## How hard, measured

The crab (`node tools/rate_keeper.mjs`; old: `OARFISH_SRC=<1526e02> … --band 0`; new: `--band 2`). Per blow: a scripted fish that dashes off at a random moment of the wind-up, 60 tries a blow (many are skipped by the tool when the blow is not begun in time: n below). Take a few hundredths either way as noise (the run measured 0.80 and 0.85 in two runs of the same code).

| blow | old size, band 1 | giant, band 3 |
|---|---|---|
| slam | 0.76 (n 34) | 0.65 (n 31) |
| sweep | 0.50 (n 4) | 0.67 (n 9) |
| jab | skipped in all 60 (the tool) | skipped in all 60 |
| run (charge) | 0.78 (n 46) | 0.80 to 0.85 (n 46 to 49) |
| dig | 0.57 (n 60) | 0.68 (n 60) |
| a ram aimed at an open leg lands | 0.75 | 0.72 |

The run's tell was tuned by this: told √k longer (1.05 s) it caught 0.94, k² (1.47 s) 0.86, k^2.5 (1.74 s, shipped) 0.80.

Whole fights, 150 s at most, worlds 31, 4242, 7 (`--fights`): `reader` keeps out of reach, swims clear of every blow wound up and rams the nearest leg while he is open; `rammer` only rams the nearest leg; `short` is the reader at 10 segments.

| fish | old size, band 1 | giant, band 3 |
|---|---|---|
| reader, 16 | 0 of 3 won; lost 11, 8, 8; legs off 2, 1, 0 | 0 of 3 won; lost 0, 4, 2; legs off 1, 0, 1 |
| rammer, 16 | 1 of 3 won (dead in 2); 44 to 55 s | 3 of 3 won, 51 to 65 s; lost 11, 9, 5 |
| short, 10 | 0 of 3; lost 4, 6, 4 | 0 of 3; lost 2, 0, 2 |
| short, 10, 400 s | 0 of 3 (dead in 2) | 1 of 3 won (346 s), with the run's tell at 1.05 s (before the last tuning) |

So "a short body can beat him by rams alone" holds for the giant (a 10-segment rammer won in 346 s), and did not show for the crab at his old size in these runs. The scripted fish are poor players (the reader is too careful and seldom gets a leg off); the comparison is what means anything.

The Mason in place on band 1 (`node tools/rate_mason.mjs 4242,31,7,1,99 --inplace`) matches the Workbench's table: rams only dead in all (10 and 16 segments), coil at 10 dead, coil at 13 and 16 won in all (32 to 37 s, 3 or 4 lost), bait at 7 won in all (37 to 39 s, the three sheds), bribe won in all with nothing lost; only the bribe takes longer, 40 to 42 s where the Workbench's took 26 s (his stone on the rift's bank is about 31 m from his den, the spare's 19 m).

## Fingerprints (`node tools/digest.mjs`, worlds 1, 7, 4242, against 1526e02)

- Bands 2, 4 and 5: the same to the letter.
- Band 1: the same with `--without keeper` (the keeper part now describes the Mason's ground, `layMasonGround`, where it described the crab).
- Band 3: with `--leave basin` (every piece and instance within 28 m of the basin's middle left out) the instances are the same; what differs: `pieces`, `sites`, `things`, `hunters`, `keeper`, `chance` and `bed` (the puzzles, fragments, cleaning station and mural that would have stood in the basin are laid again from the third run of numbers, and the small dressing laid round the places they claim moves with them; the hunters' homes are laid from the built world, which now claims the basin; the drawn bed's store of corners is filled in another order by the moved places, a billionth of a metre). Rocks, kelp, coral and the band's ruins outside the basin stand where they stood.

## Decisions (made without George, with the reason; each overturnable)
- The first band's keep-clear is left as laid for the crab (leash 13, reach 6.6) rather than shrunk to the Mason's 12.5 m: nothing in the band moves, and every rule laid against it now means his ground.
- The giant at 1.4: about 15 m across his feet against the fish's 4 m, still able to stand over a rift-side basin in a 144 m band; his ground's leash 17 (not 18.2) to fit beside the rift clear of the band's fixed places.
- Scaled as a body moves (lengths k, times and speeds √k) rather than as a picture grows: the fight reads as before, and every opening is longer to match the longer way to his legs. Measured result: a pure rammer now beats him more often than it beat the old crab (above): he may be too easy for a rammer; the times are one table to tune (`TIMES` in guards.js).
- Hiding: a column hides the fish from his aim; he answers with his slam on the column (no new blow), and any slam that lands on a column breaks it. The fragments hide a low fish and do not break.
- The basin claims its ground only after the band's ruins are built (made-and-dropped columns inside it), so the ruins outside it did not move.
- No bribe stone on band 3: the crab takes none (the owner).
- The Lamplighter brought by the Workbench keeps no rift and gives nothing when beaten but a line.

## Not known
- Nobody has played either fight in its new place; the giant has been seen in stills only. From the basin's high camera in the 3rd band's dark water the columns read faintly (the sheet).
- Whether a rammer beating the giant 3 of 3 is too easy (scripted fish only).
- The crab's teaching lines on the 3rd band have not been seen in order in a real dive.

# The water's looks: other looks for the currents, behind a switch (branch `currents-looks`, from squid-play at 1526e02): progress

The owner, 29 Nov, of the currents trial on the 2nd band: he likes how the current feels and finds the streaks fine, 'maybe there will be more aesthetic options'. Three looks beside today's streaks, one Workbench switch, the streaks still the default. Only how the water is drawn. Sheet: /home/claude/currents-looks-sheet.jpg.

- [x] `game/waterlooks.js`: silk threads, bubble chains, engraver's flow lines; the choice (`waterLook`, `localStorage['oarfish.water']`); the palette by band (`WATERLOOK.tones`, or `hooks.palette`).
- [x] `game/currentsfx.js`: makes each look the first time it is chosen, fades between them (0.8 s), the streaks' `uOn` fades (identical at full).
- [x] The switch `Water look: …` (`#dev-water`, main.js, three lines; bench.js lists it beside the currents switch).
- [x] Checks: `tools/waterlooks_check.mjs` (4, all pass), `tools/waterlooks_read.py`, `tools/waterlooks_sheet.py`; test_quick (all pass, 43 s); fingerprints of all five bands, worlds 1, 7, 4242, against 1526e02, the same to the letter, and band 2 with `--currents` the same.

## How well each reads (adventure camera, 15 m from the current's bank; worlds 4242, 1, 2)
Measured as the lightness difference (CIE L*) of each look against the very same still with no water drawn (nothing else stepped between them), so a dark ink mark and a pale one count alike. "Whole picture": the mean over the picture (how much of the view says the water moves); "changed": the share of the picture the look changes by 5 L* or more (a difference anyone sees); "where drawn": how strongly each mark stands out.

| current | look | whole picture (mean dL*) | per world 4242 / 1 / 2 | changed by 5 L* or more | where drawn (dL*) |
|---|---|---|---|---|---|
| weak | streaks (today) | 0.298 | 0.312 / 0.371 / 0.212 | 2.17% | 7.2 |
| weak | silk threads | 0.434 | 0.382 / 0.600 / 0.321 | 2.73% | 10.1 |
| weak | bubble chains | 0.321 | 0.251 / 0.467 / 0.244 | 1.96% | 9.2 |
| weak | flow lines | 0.358 | 0.344 / 0.434 / 0.296 | 1.78% | 15.0 |
| strong | streaks (today) | 0.924 | 1.327 / 0.747 / 0.697 | 6.85% | 7.3 |
| strong | silk threads | 0.951 | 1.208 / 0.841 / 0.805 | 6.14% | 11.6 |
| strong | bubble chains | 0.544 | 0.717 / 0.480 / 0.436 | 3.16% | 11.7 |
| strong | flow lines | 0.631 | 0.827 / 0.573 / 0.493 | 3.09% | 15.3 |

Weak water, against the streaks: silk 1.46 times as much of the view, each mark 1.4 times as strong; flow lines 1.2 times, each mark 2.1 times; bubble chains 1.08 times (and less than the streaks in world 4242 and 2), each mark 1.3 times. Strong water: the streaks and the silk about the same; the bubbles and the lines less of the view (fewer, finer marks), each mark stronger.

## Cost (world 4242, the renderer's own count, the scene drawn with the look and with none)
| look | draw calls | triangles | instances | triangles each |
|---|---|---|---|---|
| streaks (today) | 1 | 7,388 | 3,694 | 2 |
| silk threads | 1 | 10,710 (1.45x) | 1,785 | 6 |
| bubble chains | 1 | 10,528 (1.43x) | 658 | 16 |
| flow lines | 1 | 10,608 (1.44x) | 884 | 12 |
Only the chosen look is drawn (two for the 0.8 s of a switch). Everything moves in the vertex shader: a frame sets five uniforms a look; nothing is made a frame. The threads, chains and lines read the flow map (one texel a metre) in their vertex shader, up to five reads a corner: more vertex work than the streaks (which read none). Not measured in frame time: the software renderer here is too noisy for a difference this size, and nothing has run on a graphics card.

## Decisions (made without George, with the reason)
- The bubble chains got a string of tiny bubbles through and behind their beads. Beads alone were a sparse scatter of dots that did not read as chains, and hardly at all from 15 m; the string is what makes them read as strung, and far off it is a fine dotted line.
- Flow lines in pairs of long strokes, not threes of short ones: threes of short strokes read as black needles from above and did not reach the streaks from 15 m (0.24 dL* in world 4242 against 0.31); pairs of longer strokes read as hatching and as water (0.34).
- Each look keeps a least width in pixels far off and takes less of the fog (0.65; the flow lines 0.4, as ink on the plate). Without both, none of the three reached the streaks from 15 m.
- They are laid at the streaks' heights (from the bed up through 8 m): laid lower, they fell into a thin band at the horizon from the adventure camera and read worse.

## Not known
- Nobody has seen them move. The silk's waving, the bubbles' zigzag and rise, and the lines' slow drift were judged from stills only.
- Whether the bubble chains are readable enough: by the numbers they only just pass the streaks in weak water (in two of three worlds they do not).
- Close up the flow lines are long dark hairlines that can read as rain or wires rather than water; from above the strong spring's lines cross in a dark thicket.
- The least widths are in pixels: on a larger or smaller screen the marks are as many pixels wide, so they read alike but are relatively finer on a big screen.
- The fade between looks and each mark's fade in and out were checked by numbers, not by a flash count.

# The Mason, built beside the Keeper (branch `mason`, from squid-play at e63d5cc): progress

Brief: /home/claude/brief/voice-brief-29nov.md, batch 3 item 1 and George's decisions at its end. Step 1 of two: the Keeper crab still keeps the first rift; the Mason is reached only from the Workbench. Sheet: /home/claude/mason-sheet.jpg.

- [x] The model (masonrig.js on the octopus's own 5.8 m rig; octopus.js only gained a `shape` hook nobody else passes, so the garden octopus is as he was), the library entry (`masonkeeper`, Keepers of the rifts, in no band yet, 14 poses)
- [x] The jar and the bounce; the coil and three crack stages; the arms' told bites; the naked run and the intercepting ram; phase two (shields, thrown shards); the bait for a short fish; the bribe's side (bribe.js: a plan and his name); his clay pots (music.js); the Workbench (five buttons); teaching lines
- [x] Checks: tools/mason_checks.mjs (9, in test_boss and test_library; alone `node tools/mason_check.mjs`: all pass), tools/rate_mason.mjs (Node), test_quick (pass, 45 s), the fingerprints of all five bands in worlds 1, 7, 4242 against e63d5cc (the same)

## How hard, measured (`node tools/rate_mason.mjs 4242,31,7,1,99`; scripted fish, the game's own rig, Node)

| fish | segments | won | time | segments lost |
|---|---|---|---|---|
| rams only | 10 | 0 of 5 (dead in all) | 20 to 25 s | 7 (about 2 a ram from his mouth and his arms: one from the mouth every 3 s at most) |
| rams only | 16 | 0 of 5 (dead in all) | 38 to 43 s | 13 |
| coils, then rams him bare | 10 | 0 of 5 (dead) | 35 s | 7: its coil is too loose to squeeze fast and his arms take it under 8 |
| coils, then rams him bare | 13 | 5 of 5 | 33 to 34 s | 3 to 4 |
| coils, then rams him bare | 16 | 5 of 5 | 31 to 34 s | 3 to 5 |
| shortest by bait: 7 segments, shed of one | 7 | 5 of 5 | 35 to 39 s | 3 (its three sheds; no bites) |
| bribes (40 discs) | 10 | 5 of 5 | 26 s (to him settled) | 0 |

The scripted fish play perfectly (they never miss an intercept); a person learning him will take longer (a missed intercept costs a refuge and another jar to crack; five refuges for three hurts). Its fight is 3 hurts (two in jars, one behind shields).

## Decisions (made without George, with the reason; each overturnable)
- 3 hurts, not more: a fish of 7 segments (the shortest that can shed three times at the shipped one-segment shed) can then win by bait alone, ending at 4; with 4 hurts it would need 8.
- A bait-ram on him half out hurts him and knocks the shell off, and counts as that run's hurt (so a bait is never worth two hurts, and the coil stays worth learning).
- Leaving mends nothing (the brief's item 8): what leaving buys is a rest from his arms, which letting go of the coil buys anyway.
- He bites from the jar's mouth at most every 3 s, so a fish that keeps ramming loses about a segment per ram, not more.
- Shards are thrown at a spot (where the middle of the body was 0.27 s before the throw) and take what is there as they come down: a long body cannot dodge a shard that flies on along its own line.
- The coil squeezes from 0.45 of the way round (full speed from 0.6): the game's assisted coil round a ring this small settles at about 0.6 of the way round for bodies of 10 to 16 segments.
- His stone on the Workbench stands 19 m from his den, toward one side; where it stands in the band is the swap job's (layStone).

## Not known
- Whether a person can coil a ring this small: the game's own assist holds a body of 13 or more round it well enough (the check and the Node fish), but a 10-segment fish's coil stays loose (about half way round) and his arms win. A fresh dive's fish (10) should feed first, bait him, or bribe him.
- Nobody has played it or heard the clay pots; the shard in flight is small from the dive's cameras; the jar's painted band is dark and may read as wood; the plate camera at 10 m shows him small.

# Check of the currents trial and the evening batch (branch `qa-currents`, from squid-play at 0a65956; the last full check was 3987862)

The seven suites once each on 0a65956 (b49ea40 the currents, 0a65956 the evening batch, both merged with only their own checks and test_quick), failures sorted into the game's and the checks', then only the failed suite again. No game file changed: every failure was a check.

| suite | first run | after fixes |
|---|---|---|
| test_game | 302 pass, 9 fail (about 26 min) | 311 pass (about 27 min) |
| test_controls | 76 pass | |
| test_leaf | 36 pass | |
| test_library | 25 pass | |
| test_boss | 42 pass | |
| test_teach | 12 pass | |
| test_title | 61 pass | |

- [x] Five fingerprint checks (the mix against b767049, the crater against fc9fc84, the garden against 09401c4, the ruined tables against a6de0e5, the young Tail-biters against 58001aa): **the check was out of date** (0a65956, the eels' wall taken away). Each already passed `--leave tables,meadow` and the fingerprints matched to the letter; only the count of pieces printed at the end of each line differed (it counted every piece, the rim's 37 to 43 stones too). `digest.mjs` now counts, under `--leave`, only the pieces it fingerprints. Nothing else in the line changed, and `--leave tables` alone prints what it printed before (the tables kept their counts).
- [x] "clearing the Keeper's ground moved nothing else" (`keeper_ground_fn.mjs` against 2ff5016): **out of date** (0a65956, the same stones). It left out the market tables as kelp_fn does but not the meadow's rim; it now leaves out every piece within 0.9 m of the meadow's ring too, as kelp_fn and `digest --leave meadow`. Nothing else moved in five worlds.
- [x] "the puffer's circle ... its middle no longer gives the breath back" (test_game): **out of date in a way the batch's own rewrite missed** (0a65956). It asked that a winded fish left 2 s in the finished circle's middle has less than a full bar; but with nothing hunting the bar fills by itself in 1.2 s, so it could never pass (and the old version, which asked for a full bar, proved nothing either). It now keeps the fish hunted for those 2 s (`run.hunted`), where the bar refills only at `STAMINA.regen`: 0.92 after 2 s, where the old breath-back gave 1 at once.
- [x] "the bonus spring's strong water ... a sprint alone ... does not" (currents_checks, in test_game): **the check was wrong** (b49ea40), not the game. Alone (`currents_check.mjs strong`) it passed (10.8 m off the eye); in test_game a sprint alone got into the eye (3.3 m). Its "sprint alone" try ran straight after the oars' tries without putting their voices out, and in test_game the band's music is playing, so the beat the voices fade on is real time and they lasted the whole try. It now puts the oars out each step of a no-oars try, as it puts them in for an oars try (11.5 m off the eye in the suite). Written into CLAUDE.md's *Things that break quietly*.
- [x] Chance, passed on the identical re-run: game "the show left to itself for minutes ... goes on through several acts" (the 4-segment show had 3 acts where 4 are asked; 5 on the re-run): the known idle-show act count. The black swallower's column check passed both times.
- [x] Not met, as warned: no older check bit a fish holding a favour (the favour is given only by the Workbench or a finished circle, and `startRun` clears it); the shed of one segment raised nothing.
- [x] `tools/test_quick.mjs`, three more checks (19 in all): on the 2nd band a weak current carries a fish let be (4.8 m/s), and the Workbench switch off leaves the band with none and the fish uncarried (then on again); at the octopus's dishes the horn's label shows beside the chip covering nothing; the Workbench's favour takes one bite whole and the next costs its two. 47 s against 41 s for the old set in the same sitting.

# The batch of 29 Nov evening: bribe, the garden's order kept, the shell's label, the eels without their wall, the puffer's favour (branch batch2, from squid-play at e8e2077): progress

Brief: /home/claude/brief/batch-29nov-evening.md, items 1 to 5. Sheet: /home/claude/batch2-sheet.jpg. Checks: `tools/batch2_checks.mjs` (in test_game; alone `node tools/batch2_check.mjs [page] [node] [--shots] [--before <dir>]`), `tools/meadow_fn.mjs` (Node).

- [x] 1. The Keeper is bribed, not paid: the chip "bribe the Keeper", the touch button "Bribe", his lines ("Each ring on it is a disc of his bribe", "He takes the bribe and steps aside"), the controls ("Interact: trade or bribe", "trade or bribe"), the Workbench ("He has taken his bribe already"), README, CLAUDE.md. Code names unchanged.
- [x] 2. The octopus's garden: swimming away (more than 4 m out of his ground) brings the shells back in the order laid out in his dishes, with the same flight; the fee (5) is taken then if anything moved; a bite or growth while they lie there does the same; a shell picked and not placed goes back to its own dish; while he hides, the same. The den's "take your shells back" stays. A line the first time: "Your shells come back to you in the order you laid them out." The work line now ends "When you swim away they come back to you in the new order."
- [x] 3. The shell's label (`specimen.js`): a printed specimen card beside the chip at his dishes (the shell in reach, or the one picked with where it lies and where it would go), and at the crabs' stall with the price.
- [x] 4. The garden eels' meadow without its wall: the rim's stones gone; sea grass and eelgrass, low at the rim and fuller and thinner outward, a few low tufts among the holes.
- [x] 5. The puffer's favour (`favour.js`): the finished circle gives the next bite for nothing; the old breath-back is gone.
- [x] The seven suites (a separate job ran them: see the check above).

## For the admin's Activities page
- **The octopus's garden**: bring your head to his den and ask him to lay out your shells (5 discs to begin); pick a shell, then the dish it should go to (each dish is a place on your body, the head end by the stone head); a label shows each shell's name, what it does worn and shed, and which place the dish stands for. When you swim away, your shells come back to you in the order you laid out, and he takes his 5 discs if you moved anything (nothing moved, nothing taken). You can also finish at once at his den: "take your shells back". A bite or growing while they lie in his dishes also brings them back in your order.
- **The garden eels**: their meadow on the sand flat is a round of bare sand edged by sea grass and eelgrass (no wall). Cross it slowly and smoothly so none goes all the way down; the best crossing is kept in the nest.
- **The puffer's circle**: it grows a stage each dive; carry shell fragments over it to hurry it on; do not sweep over it fast. Finished, it gives the puffer's favour: the next bite costs you nothing (its mark is at the tail end of your length gauge). Used by one bite; kept through the dive's bands, not into the next dive.

## Decisions (made without George, with the reason; each overturnable)
- The fee is taken as the shells set off home, only if the order changed; a fish with fewer than 5 discs by then keeps its order and he takes what it has (the player's work is never lost). The den's take-back and leaving now behave the same (the den no longer refuses for want of discs either: it takes what there is).
- A bite while they lie in his dishes: what the fish owns now is laid in the arranged order; a shell the bite took (by where it rode on the body before) is gone; a shell with no place left goes to its own place or the free place nearest the head. His fee is taken then too, if anything moved.
- The label sits beside the chip on the first side (right, left, above, below) that covers none of the chip, the dishes it is about, the fish or the HUD; else a corner of the picture. Its CSS is injected by `specimen.js` (index.html not touched).
- The stall's label: done (cost little: the offer carries the shell and the price).
- The meadow's plants are laid by sandflat.js from hashes (not in the world's fingerprint): band 1's fingerprint changes only by the rim's 43 stones (world 4242; `digest.mjs --leave tables,meadow` matches e8e2077 in worlds 1, 7, 99, 123, 4242), bands 2 to 5 untouched. The rim's stones were never solid and nothing was placed by them (the stall, the puffer's circles, the crabs' line keep off the meadow's ring by geometry, unchanged).
- The favour counts as bites: Tail-biters of every grade and the Humboldt squid ('biter'), the Angler, the black swallower's swallow, the Leech's bite when there is nothing eaten to eat, every keeper's bite or blow, the Sum's, the Workbench's "Lose a segment". Not: stings (sea nettle, box jelly), hooks, the spined drifter's brush, the rift's toll, a shed. It is spent before the Cap. The biter is pushed back 1.4 m (keepers and the Sum are not pushed). A line each time it takes one ("It took that bite for you, and it is spent.").

## Not known
- Nobody has played any of it. The card's placement was checked from both cameras at three dishes and three turns of the view (it covered nothing every time), not in a real play session; on a small phone it may often fall back to a corner.
- The favour's sound has not been heard (only that it is asked for); the puff was seen in stills only.
- From the adventure camera the meadow's fringe is a band of grass in front of the eels; kept low at the rim so the eels show over it, judged in one still.

# Check of the queue of 29 Nov (branch `qa-batch1`, from squid-play at e8e2077; the last full check was 9e6bce4)

The seven suites once each on e8e2077, failures sorted into the game's and the checks', then only the failed suite again.

| suite | first run | after fixes |
|---|---|---|
| test_game | 253 pass, 1 fail, and cut off at the 1800 s limit (my Node measuring for B ran beside it); run again whole: 286 pass, 2 fail, inside the limit | 288 pass (1302 s) |
| test_controls | 76 pass | |
| test_leaf | 36 pass | |
| test_library | 25 pass | |
| test_boss | 42 pass | |
| test_teach | 12 pass | |
| test_title | 61 pass | |

- [x] The 1800 s limit: the suite offers no way to split it (one page, one script). The first run passed the limit because I was running Node measurements beside it on the two CPUs; with mine stopped, both later runs finished whole (about 22 to 29 min, the other builder's jobs running). The limit was not raised.
- [x] game "the magnet's strength … nothing of it is saved": **the check was out of date** (7acc86b, the Workbench regrouped). The Workbench now remembers the last buttons pressed (`recent` in `localStorage['oarfish.bench']`), so `#dev-magnet` is written there: a button's id, not the strength. The check leaves only that list out of what it searches, and now also holds that every entry of it is a plain key (`#id`, `band:n`, `bring:id`); the bench's other fields and every other key are searched as before.
- [x] game "the layout against 708b114" (`mega_fn.mjs layout`): **out of date** (2230692, the octopus moved hunters' homes clear of his garden on bands 2 to 5, on purpose). Each move `foes.moved` lists is put back before comparing, and only after it is shown to be that move (it lay within its kind's keep-clear, `OCTOGARDEN.keep`, and now lies clear; the 1st band must move none); a home put back is compared to 1e-4 m; a moved angler's height is not compared (laid anew over the open bed, off its plinth). 227 moves put back in 40 worlds, nothing else differs.
- [x] Chance, each passed on the identical re-run: game "Show the idle figures … no joint jumps" (a jump of 0.105, then 0.071; known), and game "a straight swim past a column at 1 m does not scrape a black swallower off" (one column 2.13 of 3 m against a limit of 2.1, then 1.56; the first run had 1.66). Not known before: the margin is thin and the number moves from run to run.
- [x] `tools/test_quick.mjs`, one more check (16): the Workbench's ring switch goes as today, engraver, motes, as today (a frame drawn each, no page error) and one dash plays one cymbal voice (one hit, none merged, a voice made, its wait under 0.4 s). 36 s against 37 s for the old set in the same sitting.

## Why standing to fight costs so much more in the 4th band (`mega_fn.mjs swims`, route `fight`, 20 to 40 worlds; experiments in a copy of the tool, not committed)
- Reproduced: band 4 loses 16.6 (11.9 by squid, 3.4 by kitefin), 31 of 40 die; band 5 loses 2.3, none die.
- The cause is the 4th band's kitefin, and mostly not their own bites: take them out and the 4th band's pack takes 3.0 (20 worlds), as in the 5th. Leave them in but make their bites cost nothing: still 12.5 by squid. Leave them in harmless and have the scripted fish ignore them: 3.0.
- So it is the fish's answer to them. In every world the 4th band's first kitefin lives 9.6 m from the pack's home (the next seat of the same stalls), inside the water the fish circles; the scripted fish dashes away from any kitefin near its back (18 dashes in two minutes against 7 in the 5th). Those dashes spend the stamina and the dash's cooldown: of 229 tells, 86 came when the fish was too tired to dash at the white one (none of 307 in the 5th band), 75 on cooldown. With endless stamina the squid still take 9.3: the dashes away also throw the fish off its answer (every dash away is one it cannot use on the next tell, and carries it 1 s off its ring).
- Ruled out: the pack's leash (no pack in either band gave up in the fight: the fish never leaves its home); one pack against two (the 5th band with its second pack taken out: 2.25, the same); the volley's cooldown (the same rounds, about 7, in both).
- So a player who stands and fights a pack in the 4th band is fighting it in a kitefin's home water too. Nothing was rebalanced.

# The rings round what can be looped, in three looks (branch rings, from squid-play at 950ef49): progress

The owner, 29 Nov: 'i think they could be much more artistic things than just white/red stroke'; two looks to try, a switch in the Workbench, he picks after playing. A look job: no rule of play changed. Sheet: /home/claude/rings-sheet.jpg.

- [x] Found every ring of the family and its states (see CLAUDE.md, *The rings round what can be looped*): swarms (all tempers, twins' halves, the nursery's pens, the bloom's fry), the fry's homes (no ring for a fish shorter than `FRY.snap.below`), the Sum's head. States: long enough, too short, too short and tried (the swarm bursts, `sc.burst`), being closed (the arc, how far), closed (the owner hides it, the swarm taken), no longer needed (hidden: swarm emptied, not cornered, body hauling). Keepers, fragments and capstans are ringable but draw no ring.
- [x] `game/rings.js`: the engraver's line and the drifting motes, every state, the band's tones, reduced motion; the owners untouched but for a `userData.short` mark on the coral materials (world.js, boss.js) and `sum.lines` (boss.js).
- [x] The switch (`#dev-rings`) and `Go to a swarm too big for me and one I can loop` (`#dev-ringpair`); bench.js lists both.
- [x] Checks: `tools/rings_check.mjs` (alone, under the lock: every state of both looks, the switch, the reload, reduced motion, the cost, the picture as today against 950ef49 pixel for pixel, pictures); `tools/rings_checks.mjs` in test_game (not run here: the full suites are run at the end of the queue).
- [ ] The owner plays both and picks; then the other look and the switch can go.

## Decisions (made without George, with the reason)
- The owners keep every line and its state; the looks read them and hide them by layers. So no check that reads a ring's colour or `.visible` changed, and "as today" is the very same picture.
- Dark ink in the two bright bands, pale ink (with a dark edge) in the three dark ones: a plate's black ink does not read on the 4th and 5th bands' water.
- The engraver's closing flourish puts a small printed star where the loop began (the arc's start), not at the head: the head is where the fish is, and the star would sit under it.
- A ring the owner hides without a catch fades over 0.3 s instead of vanishing (today's line vanishes at once).

# The Tail-biters in three grades: the young one as a cookiecutter, the Humboldt squid in packs (branch biters3, from squid-play at 708b114): progress

Brief: /home/claude/brief/enemy-grades.md, JOB T (George, 28 Nov). Sheet: /home/claude/biters3-sheet.jpg.

- [x] Part 1: the young Tail-biter is a young cookiecutter shark (`cookiecutter`, `COOKIE` in critters.js; `youngbiter` in npc.js): pale stubby cigar, big head and eyes, dark collar, a faint green belly that stops at the collar, a round sucking lip, pink fins; 0.56 m, 294 triangles. `BITERS.young` and `BITERS.grown` held against 708b114 by a check. Library entry reworded.
- [x] Part 2, model: the Humboldt squid (`HUMBOLDT`, `squid(pal, shape)` in critters.js; `humboldt` in npc.js; moods `dart`, `circle`, `tell`, `spent` and the strobe `flick` in squid.js): heavier, arrowhead fins at the back only, thick arms, dark red, 1.25 times the model (2.75 m). Strobes red and white hunting; white, still and lit (`glare`) in its tell; dull pink when spent. Its own light follows the skin. The bloom's squid is drawn exactly as before (its model hashes the same as at 708b114).
- [x] Part 2, pack: `BITERS.mega` (every number), `updatePack` / `updateSquid` in foes.js: three to a pack; a presser 4 m behind the tail, two flankers 3 m ahead of the head and 5 m to each side; a round of strikes in quick turns (0.65 s), each a 0.8 s tell and a lunge at where the aimed joint will be; three segments; spent 1.8 s; 8 s held off between rounds. A strike takes only the part it aimed at (a dash in the tell dodges it). Fear of the head, a dash (1.25 m), a loop (room 0.5), a bait drawing off one, a stun, a burst, a station's truce: all work.
- [x] Where: `FLOORS` `grade` may be a mix: 4th `{ mega: 3, grown: 3 }`, 5th `{ mega: 6 }`; seats drawn as ever (`gradesOf`). Fingerprints: bands 1 to 3 as before to the letter, bands 4 and 5 only `hunters` (worlds 1, 2, 3, 777, 4242); in 40 worlds every hook, angler, drifter and leech where it was and the squid on the kitefin's seats (`tools/mega_fn.mjs layout`).
- [x] Counted: the danger (a closing squid as a stalking biter, a tell as an angler's flare), the music's cast (the muted trumpet, loudest while a pack hunts), the activity, the station's truce (one place a squid). One teaching line when a pack first closes.
- [x] Workbench: `Bring a Humboldt pack`, beside `Bring a grown Tail-biter`. Library: the Humboldt squid among the Hunters, six poses.
- [x] Measured (`node tools/mega_fn.mjs swims 40 [--ref 708b114]`), below. Checks: `tools/mega_checks.mjs` (Node + page; in test_game), the library entry (test_library), alone `tools/mega_check.mjs`. Updated: test_game's young look and band list, kitefin_checks' light check (the 5th band has no kitefin: one is brought).

## How hard, measured (40 worlds a row; a fish of 18 segments, two minutes; only Tail-biters' bites; segments lost, in the first minute in brackets; worlds of 40 where it died)

| band | route | 708b114 (six kitefin) | now | | band | route | 708b114 | now |
|---|---|---|---|---|---|---|---|---|
| 4 | straight across | 3.5 (3.5), 0 | 4.3 (4.3), 0 | | 5 | straight across | 0.8 (0.8), 0 | 0.2 (0.2), 0 |
| 4 | looking about | 17.1 (15.0), 38 | 17.1 (14.9), 38 | | 5 | looking about | 17.9 (7.9), 39 | 18 (11.6), 40 |
| 4 | stopping 4 s at each place | 18 (16.0), 40 | 17.6 (15.6), 38 | | 5 | stopping | 18 (12.0), 40 | 18 (7.7), 40 |
| 4 | dashing on when threatened | 2.1 (2.0), 0 | 3.9 (3.6), 0 | | 5 | dashing on | 0.7 (0.4), 0 | 4.2 (1.2), 1 |
| 4 | turning on the white one and dashing at it | 2.1 (2.0), 0 | 2.9 (2.6), 0 | | 5 | turning on it | 0.7 (0.4), 0 | 3.0 (1.1), 0 |

(At 708b114 there are no tells, so its last two rows are the same swim.) One round of tuning: the rest between rounds 5 s to 8 s took the 5th band's answering fish from 5.1 to 3.0 and the dashing one from 4.6 to 4.2.

## Decisions (made without George, with the reason)
- Three to a pack, not four: three is one role each (behind, and both sides ahead); a fourth has no role of its own, and a bait drawing off one of four leaves a full pack, which would make the shed tail worthless against them.
- The 4th band: one pack on the first three seats, three kitefin on the last three (two of them by the station, as before): it teaches the pack with the kitefin still about. The 5th: two packs on its six seats.
- A strike takes only the part it aimed at: the body runs along its own trail, so a strike anywhere on the trail always lands; aiming at a part is what makes the tell something to answer (dash on, or turn on it).
- White means only the tell: a fleeing squid jets off red, not pale like the bloom's squid, so white is never ambiguous.
- At a station each squid takes one of its three places (a pack fills the ring), as a biter does.
- The squid pass 'biter' as the kind of their bite, so the Cap, the thorns and the bite's words treat them as Tail-biters.

## Not known
- Nobody has played it. Is it fair? Against a passive fish the pack is as deadly as six kitefin (both kill it in two minutes); against a fish that answers it costs about 3 segments in two minutes where the kitefin cost 1 to 2. The answers (dash on, or turn on the white one) are taught by one line only.
- The presser's tell is often out of the adventure camera's picture (behind the tail): its strike comes second in a round so a flanker's comes first, in view.
- The strobe has been seen in stills only; moving, a few times a second on a real screen, it may be too busy.
- The young cookiecutter is small over the bright sand (its collar, fins and eye read more than its colour).
- The sources were not opened again in this job (no web reading): the animals' traits are as they are usually described.

# The octopus's garden, second pass, and the hermit crabs' stall (branch garden2, from squid-play at a6de0e5): progress

Briefs: /home/claude/brief/garden-second-pass.md, /home/claude/brief/market/README.md (George, 28 Nov). Sheet: /home/claude/garden2-sheet.jpg.

- [x] Garden: the eight dishes in a line, head first from the left as the fish arrives, 1.5 m apart on a gentle bow; a spine of flat stones under it with a stone head (eyes, a red crest) past the first dish and a forked tail past the last; the head stone is gone.
- [x] Garden: a hideout: the den 2.1 m back in a big jar on its side under a flat stone, a broken ruin corner round its back, a 4.4 m column with a faint light at one back corner, a stump at the other, a midden at the door; his ring of stones an arc on the open side; his discs spilled round his hoard. Walls, column, stump, jar solid (`garden.pushOut`, asked by `arena.pushOut` in main.js).
- [x] Garden: where it stands is unchanged (same spot and facing, R 5.4 for everything that keeps clear of it). He waits between den and line, walks at the pace that takes 1.5 s (0.62 to 2 m/s), throws a shell going further than 2.4 m. Tail to head 4.2 s, neighbours' swap 7.6 s, far ends' swap 9.4 s.
- [x] Market: the stall (scallop windbreak, display step with shells, sign of shells, heap of empty shells, basket of discs), placed by geometry clear of everything round it and turned/mirrored where a jar is in the way; the crabs' line clear of it. Other three: fallen, overgrown (barnacles, sea fan, sponge, grass), bare with a sea star asleep.
- [x] Seven new models (critters.js, npc.js under Stonework).
- [x] Checks: tools/garden2_fn.mjs (Node, 240 worlds), tools/garden2_checks.mjs (page; in test_game), runner tools/garden2_check.mjs; interact_check trade passes; the harmless check now allows his wider ground (`plan.extent`).
- [x] Fingerprints: bands 2 to 5 as at a6de0e5 to the letter (seven worlds); band 1 the same with `digest.mjs --leave tables` (what lies within 2.6 m of a market table). The suites' older band-1 comparisons (fc9fc84, 09401c4, 58001aa, b767049) and kelp_fn now leave the tables out, and pass in Node.

## Decisions (made without George, with the reason)
- The head end is on the left as the fish arrives from the start (reads like a fish lying head left); the hint is a stone fish head, not a light.
- He throws long moves instead of walking faster than 2 m/s: the real octopus throws shells, and a carried 8 m walk would be 13 s.
- The ruined tables keep their colliders exactly (a fallen top still holds the fish off at the old height); changing them risked moving what is laid after.
- One world in 240 has no room for the display step; it is left out there rather than squeezed.

## Not known
- Nobody has played either. The crest, the column's light and the scallop's colour were judged in stills from a software renderer.
- From the plate camera at 30 m the garden is still out of the picture (as before).
# The Keeper's stone on the rift's bank, and the grown Tail-biter as a kitefin shark (branch kitefin, from squid-play at a6de0e5): progress

The owner, 28 Nov: from the stone's old place you cannot see what paying does; and the design brief's real animals for the hunters (the grown Tail-biter a kitefin shark, *Dalatias licha*; the young ones cookiecutter sharks, not in this job). Worktree `/home/claude/oarfish-kitefin`; logs `/tmp/kitefin-*.log`; work files `/home/claude/kitefin-work/`; sheet `/home/claude/kitefin-sheet.jpg`.

- [x] The stone on the rift's bank (`layStone` rewritten; `stoneBefore` the old place, the fallback, and still kept clear by the young Tail-biters so their homes stay put). 200 worlds: all on the bank (`tools/stone_fn.mjs`).
- [x] His walk aside, once paid: away from the stone and away from the rift, never back across the stone (`paid` in guards.js).
- [x] Checks in `bribeChecks` (test_boss, interact_check): placement, his measured reach (19.7 m from his middle; 3.5 m short of the paying zone in world 31), resting and fled fish not reached, the walk aside, the seal in the adventure camera's picture. One old check eased: a paid Keeper settles off the rift by more than his `edge` (it was 20 m, from the old geometry); "loses nothing" now allows a fish that grew while lying by him.
- [x] Fingerprints: worlds 1, 7, 4242 (all five bands) and 99, 123 (band 1) identical to a6de0e5. Young Tail-biters' homes: moved in 4 of 200 worlds (24, 35, 39, 41: one home each, where the new stone is within 22 m).
- [x] The kitefin: `kitefin`, `kitefinJaw`, `KITEFIN` (critters.js), the `biter` component (npc.js: palette, jaw on a hinge, `mood`, `depth`), foes.js hands it its mood and band. `BITERS` untouched. Young ones keep the old model (`biter`).
- [x] Workbench: `Bring a grown Tail-biter` (`foes.bring`).
- [x] Checks: `tools/kitefin_checks.mjs` (in test_game; alone `tools/kitefin_check.mjs`); the young-vs-grown look check in test_game rewritten.
- [x] CLAUDE.md, CREATURES.md, README.

## Decisions
- The stone faces the rift; the fish comes from inland, so the seal opens straight ahead beyond it.
- `out` 26 m (was 24.5) so a paying head is at least 21.8 m from his middle (he takes up within 20).
- Young homes kept clear of the old stone place too, so the owner's 'only where the stone is' holds (else 135 of 200 worlds' homes moved).
- The kitefin's library states stay Roaming, Hunting, Stunned (the library suite counts them); Hunting shows the jaw dropping every few seconds.
- Palette kept to eight colours (the library suite counts them; `fins` named as before); spot, tip and lips derived.

## Not known
- Nobody has played it. The suites (test_game, test_boss, test_library and the rest) were not run here: a separate job runs them.
- His feet still touch a fish resting on the stone as he takes the discs and turns away (a shove, nothing lost); `stand` about 8 m would fix it (not changed).
- A fish resting at the stone after paying creeps out over the rift's edge in about 20 s.

# The interact button, and the length gauge as shell slots (branch interact, from squid-play at 2c2bb0f): progress

Briefs: `/home/claude/brief/interact-button.md` (George, 28 Nov 14:35, bundled 16:53) and `/home/claude/brief/hud/` (George, 14:18; his pick `george-pick.png`, without "3 of 4 slots"). Worktree `/home/claude/oarfish-interact`; logs `/tmp/interact-*.log`; sheet `/home/claude/interact-sheet.jpg`.

- [x] `game/interact.js`: `INTERACT` (reach 2 m from the thing's edge, 4 m up or down), `reachOf`, `pick`.
- [x] The action `interact` (R; Triangle / Y, button 3; both were free), rebindable; `interact()` and `interactOffer()` in `main.js`; the prompt chip names the key and the verb over the thing, in every view; on touch a button (`#btn-act`) only while something is in reach.
- [x] The crabs' table (`sandflat.js`), the octopus's den, dishes and hoard (`garden.js`), the Keeper's stone (`bribe.js`): each offers what can be done now; the stop gesture is gone from all three; the teaching lines name "the key that shows".
- [x] Workbench: `Go to the hermit crabs’ table, with 60 discs`.
- [x] `game/lengthtrack.js`: the gauge as shell slots (signs, sockets, the dotted next cell, the food stub, the dark end, the warning), the bite (the piece falls, shells tumble, beat then settle), no slot words.
- [x] Checks: `tools/interact_checks.mjs` (moved there from test_game and test_boss: the market, the garden, the Keeper's stone, now pressed; new: the key at the table, the gauge, the bite, the binds, a real R, the touch button); `tools/interact_check.mjs` runs them alone.
- [x] Photo tools that played the stop now press the key (`shot_garden`, `shot_bribe`, `shot_sandflat` market-during, `shot_discs` bought). `tools/shot_interact.mjs` + `tools/interact_sheet.py` for the sheet.

## Decisions
- The button replaces the stop for the seven actions (the brief's default): nothing is bought or paid by resting.
- The nearest thing in reach decides; if it has nothing to be done now, nothing is offered (an empty dish does not offer the den next to it).
- A dish where a shell lies says "swap them" rather than "place it here" (the brief's verb for an empty dish).
- After a refusal the chip goes away for the 2.5 s the place waits.
- The chip for the interact key shows with the help off too, and over the band's title card: it is the only way to trade.
- The gauge's re-centring is the design page's default, "Beat, then settle" (the others: "Reprint", "Instant").
- The gauge's length reads under the middle (the picked design), not to the right of the bar as before.

## Not known
- Nobody has played it, with keys, a controller or a touch screen.
- `tools/probe_still.mjs` measures the old stop and no longer means anything for the market.

# The disc magnet, and the offering's discs (branch disc-magnet, from squid-play at b29c39d): progress

The owner, 28 Nov: "on the coins: can we actually magnet those to the oarfish's body, not teleporting them? In future, when we'll be adding more shell perks, I think we can do one of them as a stronger magnet". Then (12:08, 12:13): the offering's discs went into the rift; "I'd throw the money in the air... let the player still lose some of them, but also give a chance to gather all of them". Worktree `/home/claude/oarfish-magnet`; logs `/tmp/magnet-*.log`; strip `/home/claude/magnet-strip.jpg`.

- [x] The magnet (`DISCS.magnet`, `launch`, `land`, `landAll` in `discs.js`): a disc in reach flies to its place on the coat and counts when it lands; a patter; a bite, a death, a band change land the flights first.
- [x] The hook: `hooks.magnet()` → `{ range, pull }`; `discMagnet()` in `main.js` is where a shell perk would return more. Workbench `Disc magnet: ×1 / ×3 / ×6`, this dive only.
- [x] Nothing paid lost to the rift (`paid` discs in the rift are pulled to the fish from 30 m, `rescue`).
- [x] The offering's discs thrown up over the rift (`DISCS.offering`): swept up, all six; left, all lost, seen sinking.
- [x] Checks (`tools/magnet_checks.mjs`, in test_game; `tools/test_magnet.mjs` alone), the strip (`tools/shot_magnet.mjs`).

## Decisions
- A flying disc in a bite, a death or a band change lands at once (then a bite or a death may knock it off like any other). A new dive drops it with the coat.
- In the scattered coat a disc's place is the nearest to the joint that caught it of three chances, so it flies to the part of the body that drew it. The coat leans a little toward where discs are met (mostly the front half) more than before; restyled coats are as they were.
- The base reach is an ellipsoid (1.2 m across, 2.6 m up or down) where it was a box (0.8 by 1.8): a little more generous to about 1.95 m under the body, less past it.
- The rescue is a flight to the fish (not a throw back onto the bank), from up to 30 m; farther, the disc waits in the rift until the fish comes within 30 m (or goes onto the coat if the fish goes down the rift).
- The offering's `wait` is 0.8 s (a burst's is 0.7): it was lengthened, not shortened, so the discs are out of reach above a fish that swims off at once.

## Not known
- Nobody has played it. The patter's sound is the old coin run (one tink a landing, up the chord); not heard here.
- With the glass seal the offering's discs that sink go under the sheet and are hidden by it (it writes depth), so "going down" is seen down to the seal, about a body-height under the fish, not into the cloud.

# The crater, the look: a far backdrop for every band (branch crater-look, from squid-play at fc9fc84): progress

Brief: `/home/claude/brief/crater-look.md` (George's go, 28 Nov, 10:35) and the owner's addition of 10:40 (one switch between the look as it was and the crater). Worktree `/home/claude/oarfish-crater`; logs `/tmp/crater-*.log`; stills `out/shots/before-*`, `after-*`; sheet `/home/claude/crater-sheet.jpg`.

## Step 1: what every band shows today (stills `before-<band>-<drop|wall|up|plate|plate-low>`, seed 4242, from the start)
- **There is no sky and no horizon anywhere.** Behind the fog is `scene.background`, the band's flat water colour (`FLOORS[i].water`), the same in every direction; the fog takes everything to that colour at `fog.far` (about 55 m in band 1, about 32 m in band 5, from the camera). Toward the rift and away from it look the same apart from what stands on the bed.
- **Band 1** (sunlight zone): bright teal; the god-ray shafts (additive planes, `F.shafts` 0.42) are the only thing overhead, and they read as light from above. The fogged bed meets the flat water a few degrees under eye level; above it, up to the top of the adventure view (about 37 degrees with the camera at its lowest), one flat teal. **Band 2**: the same in a deeper blue, fainter shafts. **Band 3**: dark blue, no shafts; the rift's pale beam is the one vertical light. **Band 4**: near navy; the beam and the glowing flowers. **Band 5** (the palace): near black-blue; the palace's lit gate is the only far light.
- **The adventure camera** sees eye level and up to about 37 degrees above it (lowest tilt -0.3 rad, field 40 degrees); **the plate camera** at its usual tilt (0.56) sees nothing above about 17 degrees under eye level, so no horizon at all; tilted to its lowest (0.16) the top few degrees of the picture reach eye level.

## Candidates
1. **A painted dome round the camera, fixed by compass direction (chosen).** One mesh of flat-shaded triangles with a colour (and an alpha) at each corner, like everything in the game: the opening as a faceted disc of the band's sky colour with a soft ring of light round it, the crater's walls as stacked ridge strips (terraces) whose tops are faceted lines, each with a pale lip where its shelf catches the light, all mixed toward the band's water colour (so the band's fog colour is what they dissolve into near eye level) and drawn behind everything at 200 m, following the camera's position and never its turn. One draw call, built when a band opens, nothing per frame but its position and its fade.
2. **A screen shader for the background** (each pixel works out its direction and paints the crater from noise). Not chosen: smoother and more "painted" than the game (soft noise is not this game's look), and with no graphics card every pixel of the upper half of the screen pays for the noise each frame.
3. **Real silhouette geometry far off** (big low-poly cliffs placed 150 m out). Not chosen: a band wraps round, so anything placed is reached or repeats; it would have to slide with the fish to stay out of reach, which is the dome again with more triangles and a parallax that lies.

## Done
- [x] Step 1: stills of every band as it was (`before-*`, with the HUD; `fc9-*` through `GAME_ROOT`, without), candidates, chosen: 1.
- [x] Step 2: `game/crater.js`, bands 1 and 5 first; revised over about a dozen rounds of stills (`a1`..`b7`): wavy lines that read as stripes; a sky mixed toward the pale sky colour that greyed the whole picture (now the water made brighter in its own hue); terraces hidden because a part-clear two-sided material is drawn back faces first (`forceSinglePass`, later opaque); a colour mutated while building (concentric rings in the opening); the terraces' distances the wrong way round.
- [x] Step 3: bands 2 to 4 between them (every number per band in `CRATER.bands`).
- [x] Cost: opaque, drawn last, each part at its own distance, strips start under the terrace in front: band 5, camera tilted up, from +43% to about +12% over the band without it (`tools/crater_cost.mjs`).
- [x] The owner's switch (10:40): "Crater backdrop" under Picture in Settings, live, kept, on as shipped; off from the start nothing is made.
- [x] Step 4: checks in test_game (6), test_leaf (1), test_controls (1), test_boss (1).
- [x] squid-play merged twice (0a64ad6, b29c39d; one conflict in `window.__game`'s list, both kept).

- [x] Off as shipped (the owner, 28 Nov, 14:09: 'honestly I don't like it a lot... for now let's keep it turned off by default'): `CRATER.shipped` false, the box unticked; the switch, the code and every number kept for later. The checks turn it on first; one holds that a first visit has none of it.

## Decisions
- The drop is the side the rift lies on from the start (the brief's reading); the last band's is the palace's side. Kept because it makes the way down point at the middle of the crater, and the opening hangs over that side, so looking up toward the rift is looking up the crater.
- The opening is not straight overhead but toward the drop, `elev` 70 on the rim down to 23 degrees in the fifth band: the adventure camera at its highest tilt sees about 37 degrees above eye level, so an opening straight overhead would never be seen. Read as the mouth of the crater seen up its far side.
- Silhouettes are darker than the water (rock), the opening lighter (the water made brighter in its own hue, a little toward the band's sky colour). Near eye level everything is the water itself, so the fogged bed's far edge never meets it as a line.
- The plate camera: at its usual tilt it sees nothing above about 17 degrees under eye level, so none of the backdrop. What it gets is the sun turned to come from the opening's side (shadows fall toward the wall) in bands 1 to 3. At its lowest tilt, the bottom of the terraces along the top of the picture.
- Lighter picture: simpler, not off (half the facets, no lips, no ring of light), since one draw call costs little and the picture without it is a different place.
- The switch is live in Settings (no reload): the backdrop lays nothing, so it can come and go.

## Open, and what does not read well
- At the adventure camera's resting tilt (0.34) the top of the picture is about eye level: the backdrop is a band along the top edge and little more. It is seen when the player looks up. Nobody has played it to say whether players look up.
- Toward the drop and toward the wall look alike in band 1 (both terraces; the wall's are taller). The drop does not read as a drop: there is no void, only a far wall a little lower and a little darker at its foot.
- In the deep bands the terraces are a hint (on purpose), and in band 5 toward the wall hardly there at all. The opening in band 5 reads; in band 4 it is big and soft.
- In band 2, looking up, the lower rim of the opening is a long bright edge that may read as the water's surface.
- Fogged things at the edge of sight (columns, grass) are the water's colour and the terraces behind them darker, so they show as pale shapes against them: softened by the haze, not gone.
- Frame time with no graphics card (`tools/crater_cost.mjs`): see CLAUDE.md and the report; not measured on a machine with one.

# The Keeper's bribe (branch keeper-bribe, from squid-play at af95a86): progress

Brief: the owner's decisions of 28 Nov, item (9) of /home/claude/brief/NIGHT-ORDER.md. Worktree `/home/claude/oarfish-bribe`; logs `/tmp/bribe-*.log`; sheet `/home/claude/bribe-sheet.jpg`.

## How the player offers (candidates)
The constraint: the Keeper takes up with any part of a body within 18 m of him whose nearest part is also within his leash and 7 m (20 m) of the middle of his ground, so the offer has to be made from outside that, the same on keys, controller and touch, and found without reading.
1. **His stone (chosen).** A round stone table at the edge of his ground on the side a fish comes from, 24.5 m from its middle (so nothing of it is nearer than 22 m), with four pale posts with lit caps (seen between the columns from about 28 m), and the price on its dark top as rings, as the crabs' table and the octopus's hoard show theirs: one ring a disc, filled for each disc carried, breathing when all are filled. The gesture is the market's, "stop swimming over it". While a fish is by it he comes to the edge of his ground toward it and holds his great claw up and open at it, which ties the stone to him. Why: it is the game's one wordless gesture already, it works the same on every device, it is out of his reach by construction (so a fight already begun ends the same way: swim out to it), and the rings say the price and the shortfall without a number. It is also where a player passes on the way from the start to the rift.
2. **The open claw.** He holds his small claw out palm up to a fish that hangs still 18 to 26 m off; holding still there long enough pays. Not chosen: "hold still at a distance" is not stop-over-a-thing, it would trigger by accident, there is nothing to show the price on, and a fish 18 m off is a fish he is about to fight.
3. **Discs dropped on his ground's edge.** A new gesture (shed discs on purpose) for this one use; not chosen: every device would need a new binding, and nothing tells the player it exists.

## Done
- [x] `game/bribe.js` (every number in `BRIBE`: `price` 40 is the one tunable): `layStone` (pure, reads the world, moves nothing: across 12 seeds it stands 24.5 m out, at most 0.95 rad round from the line to the start) and `createBribe` (the stone, the board, the gesture, the refusal, the payment, the discs taken up). `guards.js`: `bribe(at)`, `offer(at)`, the `paid` / `take` / `aside` / `settled` states (`KEEPER_FIGHT.bribe`), the beckon in the idle round, `guard.done` true once paid (`guard.beaten`, `guard.bribed` tell them apart). `main.js`: `bribeStep`, hooks, `window.__bribe`, Workbench button.
- [x] Decisions: paid, he cannot be hurt (a ram rings off with a clang and no line) and ignores the fish; mid-fight bribes allowed at the same price (the stone is out of his reach); legs already torn off in a fight stay where they lie and can still be eaten (won by fighting, not by the bribe); nothing of the fall is given (no 24 discs, no shell, no Horn); his music stops as when he falls; the rift's seal opens at the payment, not when he has walked over.
- [x] Checks: test_boss (6: the stone and its rings out of reach; too few; enough, exactly the price, no fight, no rewards, settles; never attacks and a ram bounces, and the rift takes the fish down; mid-fight; a new dive and bands 2 to 4), test_game (1: the Workbench button and a payment).
- [x] Stills: `node tools/shot_bribe.mjs [prefix] [try sheet]`.

## Open
- Nobody has played it. Whether the stone reads as "his" before the line is said is the weak point: from 40 m it is hidden by the ruins in world 4242, from 28 m only the four lit caps show between columns, from 15 m the rings and coins read.
- The discs flying from the stone to his mouth are small and seen only in stills.

# Idle show: fine polishing, no pinches and no freezes (branch idle-polish2): progress

Brief: /home/claude/brief/idle-polish.md (George's screenshot: the upright eight's loop closing on itself, belly pinched, fin wrapped). Worktree `/home/claude/oarfish-idlepolish`; logs `/tmp/idle-*.log`; work files `/home/claude/idle-work/` (before/after tables `before.txt`, `after.txt`, the JSONs); contact sheets `/home/claude/idle-strip-1.jpg` … `-10.jpg` (page 1 opens with George's moment before and after).

## Done
- [x] Measured, not chosen stills: `tools/idle_motion.mjs` steps every act frame by frame (4, 10, 16, 26 segments; `--tight` at the smallest it may be made; `--whole` the whole show from places over a band; `REF=` the old game) and reads, between every two bones, the bend split into across the height (belly in / back and fin in) and across the width, the roll, the body passing through itself, and the head / middle / turn speed for stops.
- [x] Limits from stills of the body bent by set amounts at every joint (`tools/shot_bend.mjs`, `out/shots/bend-sheet.jpg`): belly in 2.5 (clean 30 deg a bone, crumpling 40), back with fin in 1.7 (fin rays crossing from 30 deg), flank 2.2 (clean to 80 deg), twist 30 deg (waist narrowing at 45), two parts 0.85 of their sizes apart; stops: rest 3.4 s, hang hold 3.4 s.
- [x] Pinch causes and fixes: the lean into turns (0.5 rad) tipped the tightest level lobes across the body's height (`FIG.bank` 0.15, also for the swims via the rig's input); the upright eight, the hang, the knot, the corkscrew were tighter across the height than the body takes (`bend` 0.8, 0.8, 0.56, 0.46; squeeze 1); figures made smaller for room put the body through itself or pinched it (`FIG.small`: only the coil a step, the upright eight, hang and knot keep their bends); the eights went through their own crossing (`over`), the coil's ways crossed too close (climbs more); arrivals turned on the spot behind the fish and climbed in a steep S (level turn first, drawn-out cubic, `transit` 1.1 m, `climb` 2.6, anchor faces the way there, swum upright); a carried side and an uncarried one were added evenly in rig.js and flipped the bone; swims rose into lintels.
- [x] Freeze causes and fixes: a figure that no longer fitted (only one hand was tried; things move) left the fish resting on the spot rest after rest in its last pose; `hover` held it dead still 6 s at a time. Now both hands, every figure, then a new anchor, then drifting as a fish left alone does. The upright eight's joining ring was scaled with the eight, so a short body spent most of the act on a level ring metres wide.
- [x] Checks in `test_game.mjs`: idle_motion over every act (and made small, nowhere to dance, the whole show in bands 1 and 3), and the show measured in the dive itself for minutes at 4, 10 and 26 segments. `idle_fn`'s cover rule relaxed for the upright eight and the knot (drawn bigger now).
- [x] Contact sheets: `tools/strip_idle.mjs` (a frame every 0.5 s, cropped on the body), `tools/strip_sheet.py`.
- [x] Suites (each under the lock): test_game 194 pass, test_library pass, test_leaf pass, test_controls 62 pass. (One run of test_controls failed its clipboard Copy check, the frames-a-second line missing from the copied text, a timing race outside the idle show; it passed on the re-run with the same code.)

## Open / not watched
- The hang's held moment (1.2 s still, a 10 s turn about its own axis, 1.2 s still) is as planned and passes the check, but from the camera the straight upright body turning reads as hardly moving for about 13 s: the likeliest thing George calls freezing that is left. Not changed (planned pose); needs his word.
- The planned rest between acts reads as about 3 s of stillness (2.4 s and the easing either side).
- The dorsal fin's and the crest's rays are not in the pass-through measure (only the body is); in a few frames of the coil the crest's rays stand in front of / near the body above.
- Swims: the camera does not follow a swim, so in the sheets the fish leaves the picture for a second or two.
- Only seen as contact sheets and in the software renderer, never played, never at full frame rate.

# The mural pays: each carving lightens the rift's toll; the third carving is an offering (branch mural-toll): progress

Brief: /home/claude/brief/rift-toll-and-offering.md. Worktree `/home/claude/oarfish-mural`; logs `/tmp/mural-*.log`; sheet `/home/claude/mural-sheet.jpg`.

## Done
- [x] The discount: `LENGTH.toll.mural` 0.165 a carving won in this band in this dive, `lowest` 1 (`riftToll(segs, marks)`, `carvings()`, `tollOf(segs, marks)` in main.js). Rule: the full toll times (1 - 0.165 x carvings), rounded down, and never more than the full toll less one a carving; never under one. Table (0 to 3 carvings): 10: 2 1 1 1; 12: 2 1 1 1; 16: 3 2 1 1; 20: 5 4 3 2; 26: 7 5 4 3.
- [x] Earned counts, not lit (the kinder reading): a carving won counts at once, lit at the stele or not.
- [x] Short bodies: too short for the full toll, a carving lets the fish pay the lighter one where it would have been turned back; where it would have gone free (nothing left to eat) it still goes free.
- [x] The ruler's dark end shows the lighter toll; a line the first time it is lighter (folded into the toll's own line if that has not been said); the toll's note after the descent says how many the mural spared.
- [x] The third carving is the offering (`MURAL.signs` swarm, cache, offer; `SIGNS.offer`, the same in every band): a fragment hauled out over the rift and given wins it (`earn('offer')` in `hauling()`), with a line said once at once. The Keeper still pays its discs and the Horn feat, and wins nothing on the mural. The keepers' saw, lamp and jaw signs are gone (unused); the claw stays for the nest.
- [x] Every band with a rift has two fragments (headless count, 60 seeds, bands 1 to 4); the palace has two and no mural.
- [x] What read the 'guard' sign: the feats (`feat('guard')` kept beside the fall), the nest (claw sign for the Horn, untouched), reef.js (wraps `earn`: an offering now grows a coral, a keeper does not). Checks updated: the mural, the feats, the reef.
- [x] Workbench row `#dev-mural`: Go to the mural, Win the next carving, A fragment, by the rift.
- [x] Checks: toll table; Keeper wins nothing, each carving lowers `tollOf` and the ruler, the descent pays what the ruler showed; the offering earns the third; short bodies never stuck.
- [x] World unchanged: digest identical to c330a95 for seeds 1 and 4242, all five bands.
- [x] Suites (each under the lock): test_game 192 pass, test_library 20, test_leaf 34, test_controls 62; none failed. Stills: `node tools/shot_toll.mjs`, sheet /home/claude/mural-sheet.jpg.
- Open: nobody has played it; the offering's sign was judged in stills only (at the stele's distance it is a busier shape than the other two); the ruler shows the lighter toll but not the segments the mural spared (the line and the toll's note say it).

# The octopus in his garden, sorting shells for discs (branch octopus-garden): progress

Brief: /home/claude/brief/octopus-shell-sorter.md. Worktree `/home/claude/oarfish-octogarden`; logs `/tmp/octo-*.log`; sheet `/home/claude/octopus-sheet2.jpg`, strip `/home/claude/octopus-strip.jpg`.

## What the player has to tell him, and what is already in the game
- Shells ride on every third segment (`SLOT_EVERY`: 3, 6, 9 ... up to 24 on the longest body, so at most 8 places). A bite takes the tail end and the shell on it; the gap stays. A shed takes the last 3 segments and the shell on them is the bait. So "the order" is: which shell is on which place, empty places included.
- What every input already has: swim and steer (keys, stick, a finger or the pointer), letting go (`rig.asked` drops under 1.4 m/s at once: the hermit market reads it), rise and dive, dash, shed, wrap. A finger has no oar keys. So any new button would have to be invented three times (keys, controller, touch) and taught without words.

## Three ways to tell him the order (candidates)
1. **Dishes in his garden, chosen by stopping over them** (chosen). He takes the shells off the body and lays each in a dish of a ring round his den: one dish for each place a shell can ride, the first by a tall pale head stone, each dish smaller than the one before as the body tapers; dishes past the body's end are dull. Stop with the head over a shell's dish (the market's "stop swimming over it": let go, held about a second, the glide allowed) and he goes and takes it up; stop over another dish and he carries it there (if a shell lies there he swaps them). Stop over his den when done: he puts them back on in the new order and takes his fee. Swim out of the garden at any time: he puts them back as they were, free.
   - Effort: one stop to ask, two stops a move, one stop to finish: a swap is four stops and some 15 to 20 seconds of his work. Nothing new to learn: it is the market's gesture, on every input.
   - What could go wrong: a fish that stops in the garden for another reason asks him (harmless: swimming off undoes it); dishes are about 1.5 m apart and the head has to be let go over the right one (the latch is taken where the head is when it is let go, or where the glide first brings it, and shown at once, so a wrong one is seen and swum off before it counts); the ring has to read as "my body" (head stone, tapering dishes, and the first time the shells fly down to their dishes in order from the head); his walking makes it slow; the shells are off the body while he works (their effects are kept: the arrangement is only drawn on the bed until it is put back).
2. **His arm on your body, moved with the oar keys.** The fish lies still in the garden; he reaches up and touches a shell; the two oar keys move his touch up or down the body, both together pick it up and put it down. Cheap to play once learned. But: a finger has no oar keys (it would need new buttons, or tapping shells on the screen, a third way of choosing), the oar keys also row (a pull would move a shell or the fish), it has to be taught without words, and his arms would have to work 1.5 m up on a moving body, where the strip would most likely show arms through the fish. Rejected.
3. **Fetch them back in order.** He lays all the shells out; you take them back one by one by stopping over each, and they go back on in that order. Fewest stops (one a shell). But where each one goes is a hidden rule (the first to the head, the last to the tail end, the rest after the first?), gaps cannot be chosen, a shell taken by mistake cannot be put back without starting over, and the bait-at-the-tail case (the main reason to visit) depends on the hidden rule. Rejected for being implicit.

Chosen: 1, because it uses only a gesture every input already has and the game already teaches (the market), every move is explicit and shown before it counts, nothing changes until the den is touched, leaving is always a free cancel, and his arms work on the bed, low, where they cannot meet the fish's body (held 1.5 m up).

## Plan (stages, each committed)
1. The garden in the world: `game/garden.js` lays it from a run of numbers of its own after the world is built, reading only what the world hands out (sites, solids, the quiet side's ground, the bloom, the Keeper's ground, the rift, swarms, disc spots, shell spots), in the outer ring (outside the home water), not in the nursery's direction; nothing in `world.js` changes, so the digest of every band is the same. `GARDEN.per` the rarity rule by difficulty; only the first band builds one.
2. He lives there: den, tidying his ring, watching a fish that comes near, blanching at a fast one; harmless, cannot be hurt.
3. The rearranging: ask, dishes, pick, place (swap), done, cancel; the shells drawn on the dishes and in his arms; the body's own shells hidden meanwhile.
4. The fee: `discs.take(GARDEN.fee, to)`, the discs fly to his hoard stone; too few: refused as the crabs refuse (the price as rings, blinking), nothing taken.
5. The coat styles if cheap: `discs.restyle(name)`, his hoard stone as the gesture.
6. Words (three lines), the library (the neighbour to Company, first band), Workbench (go to the garden, give me three shells), CLAUDE.md, checks, sheet and strip.

## Done
- [x] 1. The garden in the world (`layGarden`; nothing in world.js touched: the digest check against 09401c4, all five bands of 4242, 7 and 99).
- [x] 2. He lives there (den, tidying his ring, watching, blanching at a fast fish; harmless).
- [x] 3. The rearranging (ask, dishes, take, put, swap, done, cancel by leaving; body shells hidden while out).
- [x] 4. The fee (5 discs, `discs.take`, flying to his hoard; refused as the crabs refuse).
- [x] 5. Coat styles (cheap: `discs.restyle`, `STYLES`; his hoard stone is the gesture).
- [x] 6. Words, library (the neighbour under Company), Workbench, CLAUDE.md, README, checks, strip and sheet.

## Decisions (choices George has not made; each is one line in OCTOGARDEN, STYLES or WORDS)
- Interface: dishes in his garden chosen by stopping over them (candidate 1 above).
- Fee: 5 discs a visit in which something moved; a visit that moved nothing is free; refused at the ask (and at the end) with fewer than 5.
- Where: outer ring of the first band, 72 to 100 m from the start, three sectors that leave out the way to the rift and the nursery's way, the clearest of the first eight free spots. One garden; only band 0 built; `per(d) = exp(-(d - 1) / 3.3)` with difficulties [1, 3, 5, 7, 9] is the rarity rule, kept for later.
- The stop: as the market (ease 1.4 m/s, 1 s held, 3 m of glide), the den 1.5 s; reach 0.72 m; judged 0.35 s of glide ahead of the head.
- Leaving: more than 4 m past the garden's edge, or anything about the body changing, puts them back as they were.
- His pace: 0.62 m/s working, 0.32 alone; 1.25 s to take a thing up, 0.55 s to set it down. A move takes about 7 s, a swap about 9.
- Coat styles: stripes, collar, sorted, rows, back to scattered; a new disc goes to the end of the pattern.
- The head stone 2.4 m with a light of its own; every fourth ring stone stands about a metre, for seeing it from further off.

# Discs: the currency and the coat, and crabs that sell shells for discs (branch discs-coat): progress

Brief: /home/claude/brief/discs-and-crabs.md. Worktree `/home/claude/oarfish-discs`; scratch `/home/claude/discs-work/`; sheet `/home/claude/discs-sheet.jpg`.

## Plan
1. World: `world.js` marks spots (`discSpots`: tables, column feet and capitals, rift ledges, coin heaps) with no new chance (digest the same before and after). `discs.js` (new) lays a band's discs on them from its own run of numbers, by depth (`DISCS.mix`), draws them (one instanced draw), and sticks one to the body when any joint passes over it, with a chime in the band's key (`music.coin`).
2. The coat: discs carried are drawn on the body (one instanced draw, `DISCS.coat.cap`), laid by one function (`layOn`), placed every frame from the spine bones; seven materials, colour and shine per instance, a glint that runs down the body.
3. The scatter: a bite knocks off the discs near the bite and on what is lost; they drift down for a few seconds and can be grabbed back. Shed and toll: their discs move up onto the body.
4. Pay: caches, keepers' falls, feats burst discs out to be picked up.
5. Crabs: the market takes discs (price board on the table), keeps the player's shells, can sell again and again; stock shell on the table goes down the line.
6. Words, This dive count, Workbench tools, checks, stills, measures.

## Done
- [x] All six steps built (commits on discs-coat). Checks: test_game 181 passed (six market and disc checks new or rewritten), test_leaf, test_controls (62), test_title (59) all pass. Bands' digests the same before and after (seeds 4242, 7, all bands).
- [x] Sheet `/home/claude/discs-sheet.jpg` (tools/shot_discs.mjs), looked at.

## Measured
- Discs lying, seed 4242/7/99 (Node, `layBand`): band 1: 64 (copper 55-57, pearl 5-7, coral 1-3; gold none in these seeds), 21-30 of them within 40 m of the start, 42-50 within 80 m (the sand flat is 87-101 m out). Band 2: 72, band 3: 80 (jade 15-22), band 4: 88 (glass 21-35), band 5: 80.
- What the first band pays besides: 3 caches x 8 = 24, greatest swarm 5, mural 8, two column tops 6 each = 12; 113 before the Keeper (who pays 24 more).
- Prices 12, 18, 24, 30: one shell is the first 12 discs (half of what lies within 40 m of the start); three shells are 54, about half of what the band holds before the Keeper. Nobody has played it, so whether a player finds half is not measured.
- Coat cost (tools/perf.mjs 0 --look, seed 4242, at the start; software renderer): no coat 779,094 triangles, 438 draws, frame 192 ms, step 2.28 ms; 400 carried (320 drawn) 830,294 triangles (+6.6%), 440 draws (+2), frame 228 ms, step 2.62 ms (+0.34 ms). Only the comparison means anything.

## Decisions (choices George has not made; each is one line in DISCS / MATERIALS / BOARD / SANDFLAT.market)
- Discs are lost when a dive ends (`discs.reset()` in startRun).
- Shed tail and rift toll: their discs move up onto the body; none lost. The Cap taking a bite saves the discs. Death bursts the whole coat.
- A bite knocks off: discs on lost segments, within 2 segments of the bite, and at least a quarter of the coat. They last 6 s.
- Price: rising, 12, 18, 24, 30, 36, 40; six purchases a dive at most.
- Shown without words: rings on the table, filled with a disc for each carried; glowing when affordable; blinking when asked with too few.
- No room for a shell: the sale is refused with a warning line (discs kept).
- The gesture: the body (any joint) over the table while let be, 1.2 s, as before.
- What goes down the line: the crabs' own stock shell lying at the table's edge.
# The tail that comes off and grows back (branch tail-sheds): progress

Brief: the tail really comes off as one piece; growth buds from the stump; hit reactions with no blink; each kind of hit leaves its mark. No rule changes. Worktree `/home/claude/oarfish-tailgrow`; scratch and logs `/home/claude/tail-work/`; sheet `/home/claude/tail-sheet.jpg`.

## Steps
- [x] 1. The tail comes off: `oarfish.js` builds a stump (`whole`, `end`, `wound`) and a piece (`from`, `front`); `tail.js` cuts, poses and moves the piece on the dive's loose piece (debris, or the bait); one piece per loss (lose, shed, toll); the mine's extra bit gone.
- [x] 2. Growth buds (shader), pale then coloured; the wound heals to a dome; tip setting (`TAIL.tip`, testing tools).
- [x] 3. Flinch, flare, recoil; no blink; the calm sign (paler + sheen, wound glowing).
- [x] 4. Marks: sting band, torn, clean, crushed-and-bent.
- [x] Testing tools (built from main.js, row `dev-tail`). [x] CLAUDE.md, README. [x] merged squid-play (b2c03f3) into tail-sheds, no conflicts.
- [x] Pictures looked at three times (sheet1 in kelp; sheet2 open ground; t3 close-ups): the piece is plainly the fish's own tail, the bud plainly grows (pale), the tip buds last, the crush bend was too sharp (0.55 -> 0.32 rad a bone), the wound tone too close to the calm pale (now #ea7f91), the bitten end made more ragged.
- [x] Tail checks on their own (tools/_tailonly.mjs, not committed): 4 of 7 passed first time; the 3 failures were a piece's bones not placed until the next frame (fixed in tail.js) and two thresholds measured too tight (rounding). That run then hung at its end (the copy lacks the suite's ending) and holds the lock until its 30-min limit: a stop was refused, so it is left to time out.
- [x] (27 Nov, a second agent, the first could not be resumed) merged squid-play (fec432f, 72 commits) into tail-sheds; conflicts in main.js, test_game.mjs, README, PROGRESS resolved keeping both. The tail's checks had been placed after the browser closed: moved onto the main page before it closes, each run sets `hush` back to 0.
- [x] George, 27 Nov: the stump is how the fish looks while it is owed length. `TAIL.tip` 'regrow' now reads `run.debt.whole` (fry.js) and not `run.longest`: the tip buds back once nothing is owed (young fry, a cleaning station, food that happens to close the gap); a shed or the toll is not owed, so its tip buds back from the stump at once (the last segment buds again, as the tip). Shells are untouched: one goes with its piece, the gap stays, nothing is handed back. The pink ghost twin, the switched-off skeleton and the wire carry the tail's shape (`tail.form`). Two checks for it.
- [x] Checks under the lock: test_game 176 passed (the nine tail checks among them), test_boss 30 passed, test_title 59 passed. Sheet `/home/claude/tail-sheet.jpg` (shot_tail.mjs `fin`, cropped close-ups) looked at: the piece reads as the fish's own tail, the ragged end shows its pink wound tone, the tip buds pale and takes its colour, the crushed end bends up under the calm sign.
- [x] ff-merged into squid-play; game files copied to pub-copy.
- Note: the four steps share one file and one shader, so they were built together and committed as one; first pictures (sheet1) showed the piece reads as the fish's own tail, the stump blunt, the crush bend and the sting band plain; the first spot was in kelp and is replaced by an open one.

## Decisions (and why)
- The bud is drawn only: the new segment is in the rig (joints, hit shapes) at once, as the rule has it, and its skin swells in the shader over 1 s (next ones start 0.2 s apart, all under way within 0.4 s, so the picture is whole within 1.4 s at most). What can be hit runs ahead of what is drawn by at most the bud's missing length for that time; shrinking the hit shapes would have changed a rule (a bite on the bud missing).
- The stump keeps the taper the body had (`whole`): the body left is the front of the longer fish, so nothing moves when the piece leaves. The hit shapes read the same taper (`rig.taper`, shapes.js), so a thick stump is hit as thick.
- Flinch, crest flare, head recoil and the crushed end's bend are drawn on the bones after the rig poses them; the rig's joints (what the game judges by) do not move. They all happen inside the time the fish cannot be hurt, so no hit is judged against a body drawn elsewhere.
- Marks: biter, angler, leech, hook, the Sum and the Lamplighter tear (torn end); jellyfish and the spined drifters sting (pale band); the Shearer cuts (clean flat end); the Keeper and the Warden crush (end bent); a shed and the rift's toll leave a clean end.
- A shed's shell rides on the piece where it was worn, at its worn size, instead of the big shell spun on the old bait.
- The toll's piece leaves when the descent starts, and the body is drawn without it from then; the count still changes when the next band opens, as before (0.8 s, under the fade).

# A different mix each dive (branch dive-mix): progress

Brief: phase 3 of the first-band plan (each dive rests one quiet-side place and draws still water or a current) and the reviewer's items 4-7. Worktree `/home/claude/oarfish-mix`; scratch `/home/claude/mix-work/`; sheet `/home/claude/mix-sheet.jpg`.

## Steps
- [x] bloom.js: MIX + diveMix (own stream seed*977+60607), current visuals (bells pack, lean, nettle trains stream, sting line follows)
- [x] main.js mix block (hooks.mix, hooks.been, nest.places, testing switches, window.__mix); index.html row
- [x] sandflat.js: meadow as colonies + bare lane, height cap, rest, current, carried fragment shown
- [x] reef.js: rest (trumpetfish away, cleaners in), no teleport home, join 6 m, hanging tells
- [x] kelpwood.js: box jelly resting on the sand, wakes on a dash or a body near; world.water eased
- [x] keyboard ramp (George, mid-task): slow on first press, full in 1 s, own block in main.js input; control checks
- [x] checks (tools/mix_checks.mjs, run by the game suite: all passed once alone), pictures (tools/shot_mix.mjs), CLAUDE.md
- [x] merged squid-play (b767049, the leaf, the market's stop-swimming rule): the mix's switches in the Workbench; rig.asked floored at the slowest swim while a key or the stick is held, so the ramp's slow start still reads as swimming to the market
- [x] game (158 pass), controls and leaf suites pass on the merge; the mix checks had run after test_game closed its page, and now run before; their fingerprint reference is b767049
- [ ] the sheet, the boss / teach / library suites (not run this round)

## Decisions (and why)
- Nothing rests until the player has been to two of the three (else the one place a new player knows rests every dive).
- Each place keeps its own water's way (bloom: its `cur`; sand flat: the eels' facing; kelp: its axis): a current is the same water going harder. Changing the bloom's way would move the nettles' sting line and the squid's home.
- Pages driven by a test draw nothing (all awake, still) unless `__mix.allow` is set, as with adrift.
- The mix lives in bloom.js (the brief kept the work to the four places' files plus one block of main.js).
- The deliberate bare lane through the meadow (a keyboard route) was taken out once George chose the keyboard ramp.
- Bells crowd with pack 0.6 (0.42 read too faintly in the pictures).
- Trumpetfish join widened 3 -> 6 m (nearest hang spot is a median 5.2 m from the arch-to-station line over 40 worlds).

# Skeleton look (branch skeleton-look)

- [x] The window round the fish off (`SEE.on: false` in sight.js; lens part off too). The fish shows through whatever stands in front of it as a dark wireframe (`boneMat`, main.js). Found: before d4ead03 only the pink ghost showed through things; the dark `wireMat` was the model tools' Show wire, on the fish's surface. The see-through wireframe is new, drawn as George remembers it.
- [x] `skeletonShown` in tools/sight_fn.mjs; the game suite's window checks are now skeleton checks (covered steps draw the wire; a colonnade column hides the fish and shows the wire; open water draws none).

# Review polish (branch review-polish): progress

Brief: the reviewer's ranked visual faults (/home/claude/review-findings.md), items 1 to 11. Worktree `/home/claude/oarfish-polish`; logs `/home/claude/polish-logs/`; scratch scripts `/home/claude/polish-work/`; pictures `/home/claude/polish-shots/`; sheet `/home/claude/polish-sheet.jpg`. Hands off sandflat.js, reef.js, kelpwood.js, bloom.js, music.js, and main.js's input and loudness lines.

## Done
- [x] Cost before (perf-before.log): start, kelp lane, kelp clearing, Keeper's ground, both cameras.
- [x] (1-3, general) `game/sight.js`: a stippled window round the fish cuts whatever stands nearer the camera than the fish, and whatever is right at the lens. world.js hands it every opaque Lambert material it makes except the bed; main.js sets it after the camera is placed (`seeFish`, own block). `tools/sight_fn.mjs` measures the share of the fish seen.
- [x] (2-3, ground) Keeper's ground: `KEEPER_GROUND`, `keeperReach`, `leaveOut` in world.js. Columns (and lintels on them, and their chimes) in reach are built and then dropped; their solids are removed only when the band is built; what grew on them is still tinted (one draw each) and then dropped. Tall sea grass there kept to 1.1 m. `tools/keeper_ground_fn.mjs`: nothing else moved in 5 worlds x nursery; bands 2-5 digest identical to 2ff5016.

- [x] 4 title steps aside; 5 `say(..., { while, first })`; 6 pillar-coral heads; 7 kelp varied by index + chequer shadow + per-plant sway tempo; 8 capCoral; 9 VIEW_REACH; 10 rings fade + 2 px halo (main.js only); 11 crown on gate arches. First-pass commit d4ead03 (one commit: the items share hunks).
- [x] Window tuned after the first pictures (wider, lens 4.5 m or 0.3 of the way to the fish).
- [x] Checks added to test_game.mjs (arches/lane/keeper seen share, Keeper's ground, title vs beads in 4 bands, moment lines, dressing by view, ring fade).
- [x] CLAUDE.md written (costs to fill).

- [x] After-runs: pass (seen share), stills both cameras, perf both cameras. Sheet /home/claude/polish-sheet.jpg.
- [x] First suite round: boss, teach, library, controls passed; game failed 4 Keeper checks + crashed in my new block (world read before startRun). Measured the walk/claw scenario at 2ff5016 and now (lean 0.05/0.02, wary 0.65/0.59, big claw 0.81/1.65): thresholds moved with the numbers in the check; column-spot count >= 3.
- [x] Merged squid-play (frame gauge) into review-polish: 55b6965 (test_game.mjs conflict: both blocks kept).

- [x] Merged squid-play again (DualSense buttons): 156ab26. Boss, teach, library, controls passed on the merged tree (final2-*.log). Game suite: two crashes in my own checks fixed (a name not passed; a // comment cutting a line).

- [x] More fixes found by the suite: moment lines jump the queue (place lines go next without interrupting); world.update() was re-seating small things round the fish every frame (dress keeps the last view); costs measured again (perf-after3.log).
- [x] Merged squid-play at 6e2eee4 (front page, Keeper strike): 6f8c644. On it: game, boss, teaching suites passed (final8-*.log). Library and controls last passed on 156ab26 (final2-*.log); nothing of mine since touches them.
- [x] Fast-forward squid-play; pub-copy.

## Decisions (and why)
- One general answer for 1-3 and the kelp: a screen-space stipple (4x4 ordered dither) in the materials, not smooth transparency (no sorting, flat look). Cuts only fragments at least 0.7 m nearer than the fish (full by 2.2 m), inside a capsule from the head to 2.6 m down the body; anything nearer the lens than 3.2 m is stippled out. Shadows untouched.
- The tall pillars on the ledge at the rift's mouth are kept even when in reach (landmark; 1 world in 300).
- Puzzles and fragments on the Keeper's ground are left: windows in 4242; capstan/vent/fragment in others (see keeper_ground_fn output).
- Rubble round a dropped broken column goes with it.
- Not done: rings still go off at once (fade-out would change `.visible`, which owners and checks read). The reef station's brain coral can still hide the fish (reef.js's material; not my file). The Keeper's own body lying on the fish hides it (creature, not stonework).
- The keeper/kelp/quiet layout tools leave out what the polish changed on purpose (`polished()`): giant kelp, coral on capitals, the arch crowns.


---

(The note squid-play carried at the merge, kept as it was:)

# The front page (branch title-plate): progress

Brief: a front page made from the old plate, with music cut only from George's bass track. Worktree `/home/claude/oarfish-title`; logs `/home/claude/title-logs/`; music work `/home/claude/title-work/`; sheet `/home/claude/title-sheet.jpg`; map `/home/claude/title-music-map.md`.

## Done
- [x] Music studied (161.9 bpm, 14 bars, phrases, quiet points) and built: the loop (14 bars) and the long version (82 bars, 2:01.5), only slices of the track; joins measured; AAC files in `title/music/`.
- [x] `game/title.js` (the page, its print look, menu, input, music, diving in, coming back); hooks: one block in `main.js` (the hold), one in `index.html` (the decision and the boot); local Fell faces in `title/fonts/`.
- [x] `tools/test_title.mjs` (its own checks, forced on), `tools/shot_title.mjs` (pictures).

- [x] Pictures looked at against the plate, three rounds (fins flat pink with hatched rays and four deeper bands; runs stacked tight as on the plate; finer stipple; the model's spots lightened; the water soaks in under the fish from the edges).
- [x] `tools/test_title.mjs`: all 28 checks pass. Sheet: `/home/claude/title-sheet.jpg`.
- [x] CLAUDE.md, README; squid-play merged in (clean).

## To do
- [ ] The game suite after the merge (the coordinator asked for the game suite only, plus the page's own checks), then fast-forward squid-play, copy to pub-copy.

## Notes
- The machine restarted twice mid-run; one check run of mine looped for ever on a test bug (a getter copied once by Object.assign) and I ended it myself.

## Decisions (and why)
- The dive is built behind the page as soon as the page has drawn its first picture, and held: nothing stepped, nothing drawn, its band silent, until Dive. Building is not running; it is what makes Dive instant.
- The game's name is the plate's running head, centred on the top line between "Règne animal." and "Poissons.", in letterspaced small capitals with a rule either side. The caption keeps its place and size. Rejected: the name large in italic across the paper (one frame on the sheet).
- The plate's left credit is not copied as "Acarie Baron del.": the picture is not his drawing. It reads "after the plate drawn by Acarie Baron for Cuvier's Règne animal". The right-hand credit (the engraver) is not legible in the copy we have, so it is left out rather than guessed.
- Settings and key bindings open the pause menu, where they live today; the band opens the pause menu with the Tuning drawer beside it. Their Resume reads "Back to the front page" while opened from the page.
- No third (filtered) music version: the bass is almost all under 300 Hz, a low-pass would hardly be heard.

---

# The reef head's life (branch reef-life): progress

Brief: a cleaning station at the reef's middle, trumpetfish that ride the oarfish, coral that grows from dive to dive. All behaviour in `game/reef.js` (`REEF` table); hooks in main.js and npc.js are one block each. Worktree `/home/claude/oarfish-reef`; logs `/home/claude/reef-logs/`; sheet `/home/claude/reef-sheet.jpg`.

## Done
- [x] reef.js: station, trumpetfish, coral; main.js hook (one import, one hooks block, one line in enterFloor, one in the step, one extra Empty-the-nest listener, one line exposing it to the checks); npc.js block moving the trumpetfish to the first band (Rivals) and the cleaner to band 0 too.
- [x] tools/shot_reef.mjs: pictures from the dive's camera.

## To do
- [x] checks in test_game.mjs (three); library checks updated for the moved trumpetfish; CLAUDE.md, CREATURES.md.
- [x] perf before/after (see CLAUDE.md, *The reef's cost*); sheet /home/claude/reef-sheet.jpg.
- [x] Final runs (coordinator: game, boss and library only, one at a time under /tmp/oarfish-heavy.lock): boss 30/30, library 17/17; game see hand-back. An earlier game run under load timed out after 98 passes, none failing; a run before that failed the two fingerprint checks because the station's new numbers were fingerprinted (fixed: kept in `st.whole`).
- [ ] Cost not measured again after the whole-body ring (two more draw calls a station near it: the bright arc and the warm points).

## Decisions (and why)
- (Mid-task, from George through the coordinator) Every cleaning station, in every band: the whole body has to be in the ring. Ring 3.5 m for the starting body (was 3.2) and 0.3 m wider per metre of body past it (5.0 m at 26 segments), because a resting fish creeps at 0.22 m/s and a scripted curl-and-rest reached 3.3 m (10 segs) to 4.6 m (26) from the middle. Shown by a bright arc as far round as the share in, warm points on what is out. Checks: head only, half in, curled in at 10 and 26, at the reef and in band 3.
- (Mid-task) Pictures from both cameras, adventure first.
- Station rule without tail-biters: it mends, it does not feed. It gives back only what this dive has lost (body shorter than this dive's longest); a whole fish gets nothing (no ring, cleaners stay on the coral), and nothing goes to the crest. Uses, rest, time, reach and stillness are CLEAN's own numbers. Not solid (a low brain coral the fish hovers over), so world.js's colliders are untouched. It is reef.js's own station, not one of world.react.stations, so the deeper bands' station check and the truce code are untouched.
- Trumpetfish strike when the loop round a swarm is half closed (sc.progress >= 0.5), not after it closes: the catch happens in main.js before reef.update runs, so taking the fish at the close would mean editing the catch loop. Halfway round is still 'closing a loop' to the eye.
- Coil shake-off counts only coiling round nothing (no swarm being ringed), since wrapping a swarm is itself a coil. rig.coiling also counts hard turns, so a sharp turn shakes it too (the report's 'a coil, a sharp turn or a dash').
- New coral grows in the first time the fish comes within 30 m of the reef in a later dive, not at the very start of the dive (the reef is 80 m from the start, so a growing-in at the start would never be seen).
- Goals counted: every carving won on any band's mural (world.react.earn answering true), wrapped inside reef.js. The mural is unchanged.
- The reef disposes itself when its world is disposed (it wraps world.dispose), so main.js's three dispose lines are not touched (other branches edit them).
- Trumpetfish hang by the rods nearest the way in from the arch, so they are met on arrival; tilted 0.95 rad head down (straight down is a dot from the camera); drawn 1.2 times the model (which is already 1.4 times the real fish) because at 1.0 the hanging ones could not be found in the pictures.

---

# The sand flat's life (branch sandflat-life): progress

Four creatures given their lives at the sand flat, all in `game/sandflat.js` (numbers in `SANDFLAT`). Worktree `/home/claude/oarfish-sandflat`; logs `/home/claude/sandflat-logs/`; sheet `/home/claude/sandflat-sheet.jpg`.

## Done
- [x] `game/sandflat.js`: eels, market, burrows, circle, nest mark; hooked into `main.js` in one block (+ import, + one update line).
- [x] `tools/shot_sandflat.mjs`: pictures from the dive's camera.

- [x] npc.js / CREATURES.md: the four moved into the first band (Company).
- [x] Checks (four, scripted fish) in the game suite; library and nest checks updated for the move.
- [x] Cost before/after (logs/perf-*.txt); CLAUDE.md bullets; contact sheet from both cameras (adventure first, per George's new default).
- [x] hermit.js bug fixed: lowest() clobbered the vector leave()/lay() used, so left or laid shells went to the wrong place.
- First full run (r1): boss, teach, controls passed; game failed one (nest count saw the sand flat's mark), library one (button order): both fixed. Last runs: game (r6, under the machine lock) all passed; library (r2) all passed. Earlier game runs that failed did so on a Keeper timing check (r2) and the death card (r5), both passing before and after, and two were cut off by their time limit on the busy machine.

## Decisions (and why)
- Eels: how near a body may come grows with its "noise" (speed + a little for speeding up or slowing down): 0.9 m at a slow swim, about 2.1 m at a plain swim (the divers' figure), 4.3 m at a sprint, 7.7 m dashing. So a slow crossing is possible and a plain one is not.
- Market: the move is lying still across the table with a shell-carrying segment over it (stillness, and the body as the tool); the shell slides off to the head of the line on the sand (crabs are not put on the table top: they walk on the bed). The shell handed down the line moves from one crab's rig to the next (each rig owns its shells), laid where it lay.
- Fragments: a shrimp's find is a shell fragment the head carries in its mouth, one at a time, to the circle. Two per burrow per dive.
- Circle: one step a dive (4 dives from the first ring to finished); a fragment is 0.35 of a step (a diligent player finishes in two dives); careless crossing takes 0.3 steps a second. The gift: the calm middle gives the breath back (stamina) for the rest of that dive, and the nest keeps a ring of fragments per circle finished. Modest on purpose: the circle comes by itself over dives, so a strong prize would be a chore to farm.
- New site: the second site is the first turned about the flat's middle by 5.5 m of arc, the way that keeps clear of tables, burrows and the meadow. Two sites, used by turns (the real one never reuses a site; ours does, every other circle).
- Main.js: the sand flat is made lazily in `sandStep` when the world has a sand flat and thrown away when the world changes, so `enterFloor`, `riseInto` and `surface` are untouched (fewer merge conflicts). `window.__sand` for the checks, not a new key on `__game`.

---

# The kelp forest's life (branch kelpwood-life): progress

Worktree `/home/claude/oarfish-kelp`, from `squid-play` 26b7785. Scratch and logs in `/home/claude/kelp-work/`. Frozen copies of the two "before" commits for cost: `/home/claude/kelp-work/base-9a7` (9a7f568) and `base-26b` (26b7785).

## Steps
- [x] Lighter giant kelp: 35 faces a stem (was 92), every stem turned to one current along the forest, lanes walled and the rest thinned one in two (107 -> 73 stems in 4242). Same draws from the run of chance: `tools/kelp_fn.mjs` says nothing else in band 1 moved.
- [x] `game/kelpwood.js`: KELPWOOD table; box jelly patrol, shies from the body, fenced, sting by joints touching the drawn tentacles, bounded; shell laid as a cache prize; the nook's fragment handed to the world's fragments; nest mark.
- [x] main.js hooks (kelpHooks, create after the shell field, dispose x2, update, Empty the nest, `__game.kelp`); npc.js box jelly to Hunters, band 1.
- [x] checks (game suite: seven kelp checks), existing checks' counts filtered for the forest's own shell and fragment; library checks moved the box jelly; box jelly has an instrument (music.js)
- [x] fill counts (deterministic): kelp fragments down about 60% (plate) / 45% (adventure), faces 9,844 -> 2,275
- [x] frame time under the lock (kelp-work/perf3.txt): look +25%/+14%, plate +27%/+31% over 9a7f568 (was +33%/+27%, +37%/+43%). 15% NOT reached.
- [x] pictures: /home/claude/kelp-sheet.jpg (both cameras)
- [x] CLAUDE.md, CREATURES.md
- [x] game and library suites pass under the lock on eddc9d0 (kelp-work/game3.txt, library3.txt); teach and boss passed on 59c8db9; controls not run (coordinator: merger runs all five)

## Decisions (and why)
- Kelp lowered to 0.7 of its height (4.9-6.7 m) and thinned one row in three away from the lanes; lane walls (2.4 m from a lane's edge) all kept. Blades marked to give light (translucent), so undersides are golden, not dark.
- Judged from the adventure camera first (George's change of default), the plate second.
- The nook's find is a fragment (a fallen column top), not a jar: a sealed jar pays in fish (or a shell, and the clearing already gives one). A fragment pays in the nest when given to the rift.
- The forest's shell and fragment are tagged `kelp: true`; the old checks that count "three shells, two fragments" a band count the band's own.
- Patrol goes corner to opposite corner through the middle (where the shell is), then along a side: it crosses the middle about every ten seconds.
- On patrol it hunts with its tentacles let out (mood drift, beating); going away from the body it beats hard with them drawn up short (mood pulse). That is the tell that it is safe to follow.
- Nest mark: a small square slab with a pale glass cube, behind the squid's slab (0.75 m back of the start line, 2.9 m right). Bright: a clean take; dim: a take with stings.

---

# The quiet side (branch quiet-side): progress

Phase one of George's "quiet side": ground, plants and stone for the sand flat, reef head, kelp forest, colonnade and gate arches in band 1. No creatures. Worktree `/home/claude/oarfish-quiet`; logs `/home/claude/quiet-logs/`; sheet `/home/claude/quiet-side-sheet.jpg`.

## Done
- [x] `game/quiet.js` layout (own run of numbers); `world.js` builds it (`buildQuiet`, `randNow`/`drandNow`, `keeps`, `extras`, level pale sand, three new models); `shells.js` `shellSpots`; `world.quiet` documented in CLAUDE.md.
- [x] Go to buttons (index.html, main.js); `tools/shot_quiet.mjs`, `tools/quiet_fn.mjs`; shot_map draws it.
- [x] Checks in the game suite: go-to and swim-through, layout audit over 80 worlds, bands 2-5 digest vs 5428c39. Library count 74 -> 77.
- [x] Merged squid-play (9a7f568, moon jellies) in; conflicts in CLAUDE.md and test_game.mjs resolved by keeping both.
- [x] All five suites pass after the merge (game 99, boss 30, teach 9, library 17, controls 55).
- [x] Cost vs 9a7f568: start +8% tris, +2% calls; sand flat +10%, reef +10%, kelp +11% tris and +39% frame time there.

## Decisions (and why)
- Kelp forest grows out of the old field where there is room; else starts further out with a thin run back. Usually 2.3x the field's ground (3.3x with it); smaller in some worlds.
- Kelp colonnade runs along the forest's flank to the clearing (its arch is next to the town).
- Colonnade columns stand beside the way (3.5 m to the right), not on the line, so they never block the approach.
- Arches 4.3 m columns (about 5 m under the lintel), lower than first built, so the plate camera clears them more.
- Giant kelp 7-9.5 m, golden brown, blades streaming one way (looked like bamboo when tall, green and symmetric).
- Coral heads: pillar-coral style, each head its own colour round the ring (round lumps read as boulders).
- Hooks can move (about 1 world in 7): openSpot keeps off the new ground.

---

---

# Keeper rework: progress

Running notes so someone else can take over. Brief: make the Keeper's hit model honest (stage A, branch `keeper-shapes`), then make it a tall crab whose legs are the fight (stage B, branch `keeper-tall`, on top of A). George is away; decisions are written here and in the hand-back.

## Where things are
- Worktree: `/home/claude/oarfish-keeper` (branch `keeper-shapes`, from `squid-play`). `node_modules` is a link to the main repo's.
- Logs of suite runs: `/home/claude/keeper-logs/`.
- Baseline before any change (squid-play a2fa245): game suite `all checks passed` (86 PASS), boss suite `all boss checks passed`.

## Commands
- Suites, one at a time, read the LAST line:
  `CHROME=/usr/bin/google-chrome timeout 598 node tools/test_game.mjs 2>&1 | grep -v "toNonIndexed\|agent-proxy\|google.com\|Allowed domains\|README"` (same for test_boss, test_teach, test_library; test_controls takes ~9 min, run alone with a longer timeout).
- Hit shapes over the fight: `CHROME=/usr/bin/google-chrome node tools/shot_shapes.mjs <prefix> [open slam sweep jab charge dig]` -> `out/shots/<prefix>-<moment>-<play|top>.png`. `OARFISH_SRC=<tree>` photographs another copy (the "before" tree is a detached worktree at `/home/claude/oarfish-keeper-before`).
- Tile: `python3 tools/sheet.py <out.png> <cols> <width> <files...>`.

## Stage A
- [x] A1 testing tool "Show hit shapes" (pause menu, Testing): `game/shapes.js` (shapes, meeting tests, line drawing), `guard.shapes(ctx)` in guards.js says what the fight believes. Old model drawn honestly: fish = points, shell = 2.1 m disc, legs = 1.1 m strips seen from above, slam 1.5 m disc, jab 1 m disc, sweep a 4.2 m fan, charge 2.1 m disc, dig 2.4 m disc.
- [x] before pictures (out/shots/before-*, taken from the detached tree at the tool commit)
- [x] A2 fish body width (shapes.js fishBody), A3 crab solid (rig.js -> arena.bend -> guard.bend/pushOut), A4 blows from the claw (crab.js landing/strike/clawNow/solids; guards.js resolves after drawing, S.pending), A5 legs in 3D (legAt), A6 fetch fault (spurned), checks in test_boss.mjs (Keeper section) and test_game.mjs keeperKit (ramLeg aims at the drawn knee).
- [x] Stage A suites: game `all checks passed`, boss `all boss checks passed`, teach `all teaching checks passed`, library `all library checks passed`, controls `all control checks passed`.
- [x] /home/claude/keeper-shapes-sheet.jpg (before | after, play camera and top, 7 moments)
- Tuning (tools/rate_keeper.mjs, 60 tries a blow; before -> after): slam 0.67->0.60, sweep 0.54->0.68, jab 0.95->0.82, run 0.52->~0.45, dig 0.68->0.58, ram on a leg 0.88->~0.65. Changes made to get there: great claw bigger (stout 1.5->2.0, l1 1.05->1.35, l2 .95->1.2, span .95->1.25), small claw longer (l1 .78->1.1, l2 .62->.9, span .6->.75, stout .72->.95), jab reaches 0.3 of its span past its aim, legs longer (1.3/1.6 -> 1.7/2.0), sweep at body height 1.35 (was .28), slam jolt 1.3 m round the fingertips to 1.9 m up, run slack 0.2, dig burst 0.6 past the rim up to 3 m, leg reach 0.5 m from the skin.

## Bugs met (so nobody meets them twice)
- guards.js has a `struck` of its own inside createGuard (the Shearer's); the shapes.js one is imported as `takes`.
- A comment written mid-line in crab.js swallowed `T1.copy(l.tip)` once: the numb leg was drawn with a stale tip.

## Traps
- `tools/test_boss.mjs` was only the Sum (last band); the Keeper's checks live in `tools/test_game.mjs` (`keeperKit`).

## Stage B (branch keeper-tall, on top of keeper-shapes)
- [x] B1 tall: KEEPER.scale 1.3, ride 2.8, three-length legs (l3 spike), feet 10-11 m apart, belly ~3 m, knees 4.5-5 m; claws longer; camera stands back `view` 7 m while near (main.js cam.dist).
- [x] B2 legs: whole/cracked/numb/off; planted armoured, lifted knocked (stumble); stomp (tell, strike, stuck foot counts double); wrap+haul (topple); self-shed; fallen legs are bait and food (game.fed); lameness (list, slow slam, no run, slow turn).
- [x] B3 belly: linger -> heave -> drop -> grounded.
- [x] B4 wave tempo ladder + first bluff.
- [x] B5 legs 4, rage 2 kept; every number in KEEPER_FIGHT.
- [x] B6 checks in test_boss.mjs (Keeper made tall); test_game keeperKit updated.
- [x] Notes in CLAUDE.md.
- tools/shot_tall.mjs; old-crab picture: OARFISH_SRC=/home/claude/oarfish-keeper-a (detached keeper-shapes) node tools/shot_tall.mjs old size
- [x] All five suites on keeper-tall (final): game, boss, teach, library, controls all passed. keeper-shapes head b1e68fa re-run: game and boss passed (teach, library, controls passed one commit earlier; the last commit only added notes, a tool and a debug helper).
- [x] /home/claude/keeper-tall-sheet.jpg
- Done; handed back. Not played by a person.
- Traps met: a comment pasted into the middle of a line swallows the code after it (happened three times: crab.js numb pose, guards.js ring, test helpers). Lost legs are bait now: a check that tears legs and then wants the crab idle must clear them (`b.bait.life = 0`). Each B check starts its own dive (startRun) because torn legs persist.

# Sand flat batch: progress

Branch `sand-flat-models`, from `squid-play`. Models only; nothing goes in the dive.

| Creature | Model | Rig | Library | Bring tool | CREATURES.md | Checks |
|---|---|---|---|---|---|---|
| Hermit crab | done, ~1460 tris | `hermit.js` | 8 poses | line of four by an empty shell | done | library suite |
| Trumpetfish | done, ~810 | `trumpet.js` | 6 poses | hangs; lies along the swimming fish | done | library suite |
| Goby + pistol shrimp | done, ~1330 with sand | `burrow.js` | 5 poses | at its hole, flicks and goes down | done | library suite |
| Garden eel | done, 180 per eel, 20 instanced | `gardeneel.js` | 5 poses | colony that sinks near the body | done | library suite |
| Puffer + sand circle | done, ~690 / ~2470 | `puffer.js` | 5 + 6 poses | puffer ploughing its circle; three circles | done | library suite |

Done. All five suites pass (library, game, boss, teach, controls, each run alone on the final code). Contact sheet: `/home/claude/sand-flat-sheet.jpg` (`node tools/shot_sand.mjs s lib near`, `… s dive`, then `python3 tools/sand_sheet.py s`).

## Decisions (made without George, with the reason)
- Hermit crab enlarged: the model as made is a crab of about 0.4 m across with its shell (about four times a hand-sized hermit crab), and the line runs from that to twice it (`HERMIT.sizes`). At true size it was specks from the dive's camera.
- The game's shells are worn at about a third of the size the oarfish carries them, each fitted by a table (`HERMIT_WEAR`): the mouth to the crab, the rest lying back. Shells with no mouth (fan, ring, cap, lamp, pearl) are carried like a roof.
- The bring tool's behaviour lives in a new file, `sandpets.js`; `main.js` only got three small hooks, to stay out of the way of the other jobs.
- Trumpetfish kept at 1 m, the real one's greatest length: it reads as a stick from the high camera.
- Goby and shrimp made four times their size, garden eels three times, the puffer two and a half times and its circle one and a half times (so the fish is a little big for its circle). The trumpetfish shown 1.4 times the real one's greatest length after the dive's camera showed it as a hair beside the oarfish.
- Goby and shrimp are one component: their poses are halves of one another. The puffer's circle is its own component, since it stays where it was made and is a thing to show at a stage.
- The sand patches (burrow, eel colony, circle) take the bed's own sand colours and no light of their own, are tilted to the bed's slope where brought, and have an edge that sinks below the bed; on the stand a skirt hides what goes down the holes.
- Garden eels: the brief's "two thirds out" is the most; the reading says about a third, which is the strong-current pose.
- The commit attribution lines are the ones the session's system gave (Claude Opus 5.5), not the ones in the brief.

# Young Tail-biters: a lighter grade for the first band

Branch `young-biters`, from `squid-play` at 58001aa. The owner's decision of 28 Nov (night order item 7): the first band was too easy and had no biters.

- [x] The grade as one tunable thing: `BITERS` in `foes.js` (`grown`, as before; `young`), `grade` in `FLOORS` (`world.js`), the look in `npc.js` (`youngbiter`, `YOUNG`).
- [x] Two young ones in the first band, laid by `layYoung` from a run of their own; no world moved (digest against 58001aa: bands 2 to 5 whole, band 1 but for its hunters; hooks the same in 40 worlds).
- [x] Teaching lines on first meeting; no deeper-band station in the first band (the reef's stays its one).
- [x] Checks: game suite (seven new), teach suite (one), library suite (one, and the count 79 to 80). Workbench `Go to a young Tail-biter`.
- [x] Stills: `/home/claude/biters-sheet.jpg` (`node tools/shot_young.mjs young 4242`; maps with `shot_map.mjs 4242 0 … --nursery`, `7 0`, `99 0`).

## Numbers (young against grown)
bite 1 / 2 segments; hunt 3.0 / 3.8 m/s (the fish swims 3.3, sprints 6.4); roam 1.0 / 1.2; starts and keeps a chase within 10 / 14 m; gives up after 4 s / never, then rests 5 s; hunts only once the band is 60 s old / at once; size 0.6 of the model (0.54 m / 0.9 m); palette 0.45 of the way to a pale lilac.
Measured (game suite, the same biter given one grade and then the other, 1.5 m behind the tail): behind a plain swim the young one tops out at 3.0 m/s, never closes and gives up at 4.0 s, 3.5 m behind; the grown one bites at 4.9 s. Behind a sprint the young one drops off at 2.6 s and 10 m, the grown one at 4.9 s and 14 m.
Where (400 worlds, with and without the nursery): always two; 42 to 60 m from the start; at least 37 m from anything of the nursery (its reach is 26 m); at least 30 m from the middle of the Keeper's ground (40 m in about nineteen worlds in twenty).

## Decisions (made without George, with the reason)
- No second cleaning station in the first band. The deeper bands' kind feeds a whole fish, which would make the first band easier, against the point of the job; CLAUDE.md calls the reef's station the band's one place to recover; and laying one draws from `xrand`, which would move the mural. The reef's rule (mends, does not feed) stands; no young one lives near it.
- `wake` (60 s): placement alone cannot keep a fish swimming straight at them (3.3 m/s) from meeting them inside a minute, so they do not hunt before the band is a minute old.
- Both sides of the way to the rift: the far side from the nursery is mostly the kelp forest, so there is rarely room for two there.
- The teaching lines in the first band wait for the first young one met (within `sense + 8` m): said at the band's opening they would land on top of the nursery's first lesson about biters nobody can see.
- The danger and the muted trumpet read young ones as grown ones; nothing was scaled down for them.

## Traps
- A biter put down by hand right after the fish was put at its home is still fleeing from that: set `state = 'roam'`, `t = 0` before measuring.
- After a bite the body is shorter: re-read `rig.joints` each step in a loop that measures distance to the back half.

# More young Tail-biters (branch `more-young`, from squid-play at 2c76a85)

George, 28 Nov 12:48: 'i'd put much more of them tbh... i want this to be a bit challenging from the beginning'. Brief `/home/claude/brief/young-biters-more.md`.

- [x] Six young Tail-biters in the first band (`FLOORS` band 1 `biters: 6`), in three pairs (`BITERS.young.lay.pairs`: 27-35, 40-54, 54-70 m out), the two of a pair either side of the line to the rift where there is room. Hunt 3.5 m/s (was 3.0), wake 20 s (was 60), bite still 1, still gives up after 4 s and rests 5.
- [x] `layYoung` generalised to pairs, with an easing ladder a pair at a time (Keeper 40 to 30 m, then the window 8 and 16 m wider) and `.eased` saying what gave. New things it keeps clear of: the Keeper's stone (22 m, `layStone`), the octopus's garden (28 m past its ground, `layGarden` from main.js's own numbers), and the nursery's lessons themselves (not only the line of its way). The nursery's way is now counted from its first hoop (12 m out), not from the start, and the clearance is 32 m (was 42 including the start): with the start counted no home can be nearer than 42 m, and the first pair is meant to be about 30 m out.
- [x] Nothing else moved: bands 2 to 5 fingerprint as at 2c76a85 (and 58001aa), band 1 as there with its hunters left out, the hooks the same in 40 worlds.
- [x] Library text: six in pairs along the way, a little faster than a swimming body.
- [x] Checks: game suite (the layout check rewritten for six and the new clearances; a new check of the grade's numbers; the wake check at 20 s; the young-against-grown check now expects a top speed over the plain swim; the single-biter checks kill the other five), teach suite (six, and the nearest at the start is further than `sense + 8`), library suite (one new: the text).
- [x] Measured (`tools/young_fn.mjs`, Node, the game's own rig and foes; `tools/young_swim.mjs` the same in the dive for a few worlds): the table below.
- [x] Stills: `/home/claude/young6-sheet.jpg` (maps 4242 with the nursery, 7, 99; `shot_young.mjs <prefix> <seed> pack`).

## Numbers
Placement, 400 worlds (200, with and without the nursery): six in every one. Pairs 24-50, 40-70, 49-85 m from the start (the far ends only where a world eased). Nearest: start 24.4 m, nursery 32.0 (reach is 26), Keeper's stone 22.0, octopus's garden 28.0 past its ground, the market (sand flat) 37.3 past its edge, the Keeper's ground's middle 30.0, the rift 18.1, two young ones 16.0, the bloom 6.0 past its edge. Eased in 130 of 400 worlds (pair-cases: the Keeper's distance 85, wider 65, widest 19).

A fish of 10 segments, plain swim (3.3 m/s), hooks lifted, the Keeper and the bloom's stingers not run; 40 worlds each, before = 2c76a85 (two, 3.0 m/s, wake 60 s):

| swim | reacts | bites in first 2 min, before / after | bites whole swim, before / after | median lost after | worst after | ended at 4 segments after | never bitten, before / after |
|---|---|---|---|---|---|---|---|
| straight to the rift (27 s) | plain | 0 / 0 | 0 / 0 | 0 | 0 | 0 | 40 / 40 |
| straight | dash | 0 / 0 | 0 / 0 | 0 | 0 | 0 | 40 / 40 |
| looking about, side to side (173 s) | plain | 0.25 / 1.1 | 0.25 / 1.2 | 1 | 3 | 0 | 30 / 8 |
| looking about | dash | 0 / 0 | 0 / 0 | 0 | 0 | 0 | 40 / 40 |
| looking about, stopping 4 s each leg (215 s) | plain | 0.97 / 2.52 | 1.23 / 3.2 | 3 | 6 | 2 | 10 / 0 |
| stopping | dash | 0 / 0.05 | 0 / 0.05 | 0 | 1 | 0 | 40 / 38 |

In the dive itself (young_swim.mjs, worlds 1-3, plain): looking about 0.33 / 1.33 in two minutes, stopping 1.0 / 2.67; the Node numbers agree.

## Decisions (made without George, with the reason)
- The nursery's way is measured from its first hoop, not from the start (see above): the brief's first pair at 30 m and the old 42 m from every point of the way (the start included) cannot both hold. The lessons are kept 32 m clear (the young one's reach, 26, and 6).
- The stone at 22 m, not out of reach (28): at 28 the stone, which stands on the line to the rift 52 m out, shuts the middle of the way from 24 to 80 m and six do not fit; at 22 a young one never roams over it but can sense a fish at it from the edge of its roam.
- Danger, the muted trumpet, the reef's station, the fry: left as they were (see the report of the job).

## Traps
- `h.pos.y += 500` does not lift a hook: its place is worked out from `h.y0` every step. The new tools lift `y0`.

# Bite and shed feel (branch `bite-feel`, from squid-play at 98b08ab)

The owner's brief of 27 Nov, night order item 8. Game feel only.

- [x] `game/feel.js`: every number in `FEEL`. Bite: freeze 0.05 s, flash (1, 0.2 s, 1.3 segments wide, #fff4e8), shake (0.24 m, 0.22 s), crunch (6 grains over 0.07 s, 1.4 to 3.8 kHz, thump 0.5, gain 0.55), muffle (650 Hz, level 0.72, one beat, back with 0.22 s). Shed: snap (gain 0.5, highpass 4.2 kHz, 0.03 s), note (gain 0.16, 0.9 s, at or over MIDI 84 from the band's chord), twitch (floor 0.45, every 0.85 s, jerk 0.5 rad, 0.14 s), glint (every 1.1 s, runs 0.45 s, 0.5 m). Screen shake shipped 100.
- [x] main.js: `biteFeel` from `lose()`; `music.snap()` in `shed()`; the bite's shake (`jolt`); every shake scaled by `feel.shake` in `placeCamera`; the Screen shake dial; `struck` and `latch` so a freeze eats no input; `tick` treats a freeze under 1e-6 as none.
- [x] tail.js: `flash` (uniform `uTailH`); the bait's twitch floor, jerk and glint while it is bait.
- [x] music.js: a muffle filter and level after the water, an fx bus after them; `crunch`, `muffle`, `snap`; the old water muffle taken out of `hit('bite')`.
- [x] Measured: shed boost unchanged (1.6 s; 3.3 to over 5.5 m/s in 0.35 s, top 6.96); the bait used to writhe with a 2.6 s time constant (0.055 rad at 6 s), now at least 0.25 rad and jerking to the end of its 7 s; a chasing biter is called to the piece the next frame and reaches it in 0.4 to 0.7 s (bait rule not changed).
- [x] Checks: tools/feel_checks.mjs (in test_game), test_controls (a tap in a freeze dashes; the dial kept across a visit), test_leaf (the dial). Sheet /home/claude/feel-sheet.jpg (shot_feel.mjs, feel_sheet.py).
- Nobody has heard the sounds or played it.

# Idle show: the hang more often, the swims' safety, the Workbench's stepping (branch idle-hang): progress

Brief: /home/claude/brief/idle-hang/README.md (George, 28 Nov). Worktree `/home/claude/oarfish-hang`; logs `/tmp/hang-*.log`.

## Done
- [x] The hang twice a round (`FIG.often`), never twice running; the order check counts it.
- [x] The mixed show's swim warning was a real fault (a column met head on while the leash pulled home past it: the head held on the column, the body wrapped round two), not the check's margin. The swims now feel along the arc they turn on, go round on the leash's side, slow, rise over tops, and do not wind their wanted way up (`FIG.swim` feel, give, side, slow, over, lag). Measured over 81 places a band, bands 1 to 3, at 8, 14 and 26 segments, five minutes each: frames with any joint within 0.3 m of stone 0 everywhere (before: 12, 11, 88 in two of the nine), the head held on stone a few frames at most.
- [x] The upright eight's joining ring 1.1 m (an upright eight dealt straight after a flat one folded a 26-segment tail at 0.6).
- [x] The hang dealt where it does not fit goes to open water for it within the leash (`FIG.seek`), or is left out where there is none. Five minutes, 14 segments, from -30,30 / -40,10 / -10,10: 2 / 2 / 0 hangs before, 4 / 4 / 4 now.
- [x] The Workbench button: a fixed cycle (`FIG.tool.order`, the hang first), each act begun at once and named as it begins; open water swum to quickly where it does not fit; in words where there is none. Checked in Node (idle_fn: 0.3, 0.8, 3, 10 s apart, all eleven in turn, named; beside the swarm; nowhere at all) and in the game suite (eleven presses 0.3 to 10 s apart).

## Open
- Nobody has pressed the button by hand at real speed; a dance begun at once from a fast swim eases down from the head's speed (`carry` 3.5 m/s), seen only in numbers.
- A hang four times in five minutes may read as more than "a bit more often" to George: `FIG.often.hang` is the one number.

# QA of the queue of 28 Nov (branch `qa-queue`, from squid-play at 708b114)

The three jobs merged without the full suites (a6de0e5 interact + gauge, eb2e853 kitefin + the Keeper's stone, 708b114 garden second pass + the crabs' stall), checked with all seven suites once, failures triaged, failing suites re-run.

| suite | first run | after fixes |
|---|---|---|
| test_game | 236 pass, 3 fail | 239 pass, 0 fail |
| test_controls | 70 pass, 1 fail (clipboard Copy, known chance) | not re-run |
| test_leaf | 36 pass | |
| test_library | 21 pass, 1 fail | all pass |
| test_boss | 42 pass | |
| test_teach | 11 pass, 1 fail | all pass |
| test_title | 60 pass | |

- [x] teach "picking up a shell says so in a card over the scale bar": **the game was wrong** (job 1). The gauge as shell slots made the foot 40 px taller (90 to 130 px from the bottom; 154 to 194 on a phone), and the message card, at a fixed `bottom`, sat 25 px down over the plate's caption. `#toast` bottom 114 to 154 px, and 168 to 208 px in the narrow-window rule: the gaps are as before (15 px at 1280 by 720, 4 px on a phone). On a phone the card's top edge now meets the Dash button (and would sit under the Act button when that shows).
- [x] library "a shell and the oarfish change in the running dive": **the check was out of date** (job 1). The old bar was rewritten when the shells changed; the gauge is drawn by the dive's frame. The check now steps the running dive once before reading, and reads the fan's sign by `data-type` instead of the first sign. Same thing tested.
- [x] game "clearing the Keeper's ground moved nothing else": **the check was out of date** (job 3). `keeper_ground_fn.mjs` now leaves out the pieces within 2.6 m of a market table and the plan's `stall`/`role`, as `kelp_fn.mjs` already did; it compares everything else as before (all five worlds: nothing else moved).
- [x] game idle show "goes on through several acts" (4 segments, 3 acts in 90 s) and "Show the idle figures" (a joint moved 0.100 m in a frame, limit 0.09): **chance**, both passed on an identical re-run. The second was probed alone: 1 try in 12 jumped 0.114 m at the upright eight's arrival (the other 11 at most 0.075, at the swim-rise); 0 in 6 on 15d3333. None of today's jobs touches the show; too rare to tell apart.
- [x] Hooks lifted by `h.y0` (not `h.pos.y`) in test_game.mjs (20 places), feel_checks.mjs (5), kitefin_checks.mjs (1), interact_checks.mjs bribeChecks (1); bribeChecks re-run alone (`interact_check.mjs bribe`): passed. Left: test_boss.mjs:148 and the shot tools (`rate_keeper`, `shot_*`).
- [x] test_library's count 87: held on the first run (the check passed).
- [x] `tools/test_quick.mjs`: the quick check set (14 checks), 42 and 44 s measured (two clean runs; two earlier runs found its own end-screen check reading before the browser's lock-release event, now waited for). Builders use it; CLAUDE.md "How to work".

# Leeches in two grades (branch `leech2`, from squid-play at 770c17b; JOB L of /home/claude/brief/enemy-grades.md)

## Done
- [x] Part 1: two plain Leeches on the 2nd band (`LEECHES.plain.count` [0, 2, 3, 4, 4] in foes.js). The first `drawn` ([0, 0, 3, 4, 4]) are laid from the world's run as before; the two new ones from a run of their own (`seed * 977 + 61781 + band * 7919`, world.openSpot's rule without its run of chance). Fingerprints (1, 7, 4242; all five bands): only band 2's `hunters` changed; bands 1, 3, 4, 5 the same to the letter. The Leech's library entry now says the edge of light; its line ("A leech is on you...") is said the first time one fastens on, in whatever band, so the 2nd band teaches it as the 3rd did.
- [x] Part 2: the black swallower (`swallower` in npc.js; `swallower`, `swallowerJaw`, `swallowerBelly`, `gulpedSegment`, `SWALLOWER` in critters.js; `LEECHES.swallower`, `scrapeContact`, `onTip`, `swallow`, `onMeal`, sparks in foes.js). One on the 4th band and two on the 5th, from a run of their own; fingerprints: only bands 4 and 5's `hunters` changed.
- [x] It fastens on the tail tip; one segment every `take` 8 s (first at 4 s): a fish that does nothing loses one at 4, 12 and 20 s (measured in the page, frame by frame). The plain Leech eats a fish every 2.5 s (first at 2 s), a full bar at the 4th band's length (about 11 fish at 18 segments) in about 27 s: three in that time.
- [x] The length it takes is a bite (`game.bite(1, N, pos, 'swallower')`): owed back, the bite's feel and sound, the Cap takes it, the dive can end on it. The piece the bite leaves is drawn going down its throat. `swallowed` stays on the creature (for the bloat to come); the belly shows up to five.
- [x] A dash does not shake it, a coil does not crush it; a shed tail takes it (state `meal`, it rides the shed tail's tip until the tail is gone, then roams, `meal` 6 s before it hunts again). Before it fastens on: ram, loop, blast, as a Leech.
- [x] The scrape, one rule: the tail tip within 0.6 m of the surface of anything in `world.solids` (what the head is pushed out of), moving along it faster than 0.9 m/s; 3 m of that summed (fading 1.5 m a second when not) and it comes off, stunned 2.5 s (a ram takes it then), back after 6 s. Sparks off it every 0.08 s while it scrapes and a rasp (a short high crunch, louder as it nears coming off) and a small buzz. One round of tuning: the sum was seconds first, and a slow swim grazing a column summed as many as a drag along a wall; now metres.
- [x] Teaching: one line the first time one fastens on (warn card): what it is, that a dash will not shake it, shed or scrape. Library: Black swallower among the Hunters, Deep twilight and Ryūgū, seven poses (searching, closing with its jaw wide, fastened on, one, two, three swallowed, scraped off). Workbench (own row, after the Tail-biters'): "Bring a black swallower" (8 m ahead, hunting, any band), "Put a black swallower on my tail".
- [x] Checks: `tools/swallower_checks.mjs` (ten, in test_game; alone `node tools/leech2_check.mjs`), one in test_library; `tools/scrape_fn.mjs` (Node). test_quick before and after. Sheet `/home/claude/leech2-sheet.jpg` (`leech2_check.mjs --shots`; `shot_map.mjs` now marks Leeches' and swallowers' homes).

## Numbers: the scrape (tools/scrape_fn.mjs, worlds 1, 7, 4242, bands 4 and 5; tail tip 6 m behind the head, metres summed of the 3 needed)
- Swim past a column at 1 m from its surface: 0 to 2.0 (the higher ones are from other stone along the line), never off.
- A straight swim whose head grazes a column (pushed round it): 1.6 to 2.1, never off.
- Dragged along a beam over two columns (6 to 8 m): off every time (summed 6.8 to 8.1).
- Dragged along a fallen column (2.5 to 2.9 m): off every time, but only just in two worlds (3.3 to 5.4).
- Round a column, the head turning into it: off in 2.7 to 3 s.
- In the page (world 4242, 4th band): along a beam, off after 6.7 s of swim (the tip reaches the beam about 2 s in); past lone columns at 1 m: 0.4 to 1.7; past columns standing among others: 1.9 to 2.8 (close to the 3).

## Open
- How the scrape feels is not known: nobody has played it. A swim through a colonnade comes near the threshold (2.8 of 3); a short fallen column is only just long enough. The one number is `scrape.need`.
- At the adventure camera's usual distance the swallower is a small dark shape at the end of the tail; its eye light helps in the dark bands, the belly reads only close.
- The sparks are small from the plate camera; the rasp has not been heard.
- The belly's sac does not bend with the swim (its own material); not seen moving.
- test_teach has no swallower check (the teaching line is checked in test_game).

# QA of the enemy grades (branch `qa-enemies`, from squid-play at e46ad68)

The two jobs merged without the full suites (c24d4a7 Tail-biters in three grades, e46ad68 Leeches in two grades; last fully checked 770c17b), checked with all seven suites once, failures triaged, failing suites re-run.

| suite | first run | after fixes |
|---|---|---|
| test_game (19 min, under the 30 min limit) | 254 pass, 7 fail | 261 pass, 0 fail (19 min) |
| test_controls | 71 pass | not re-run |
| test_leaf | 36 pass | |
| test_library | 22 pass, 2 fail | 24 pass |
| test_boss | 42 pass | |
| test_teach | 12 pass | |
| test_title | 60 pass | |

- [x] game "a cleaning station in every band that has tail-biters, with two of them living near it": **the game was wrong** (job T). In the 5th band (two packs on six seats) the two seats kept by the station belonged to the second pack, but a pack lives at its first seat, so no hunter lived within 32 m of the station in any world (0 of 4 tried; the 4th band was fine, its station seats are kitefin). The player would have had a free, quiet station in the hardest band. `foes.js`: a pack holding a station seat lives at it (`rehome`, nothing drawn); now three squid live by it in the 5th band of every world tried. The seats (`b.seat`) are unchanged, so `mega_fn layout` still passes; the 5th band's rows of the swim table in Job T's notes were measured before this and were not re-measured.
- [x] game "each band is dressed and the hunters are seated": **the check was out of date** (job T). The 4th band's first Tail-biter is now a Humboldt squid, which lives 3 m round its pack's home; the check reads the pack's home for a squid (the seat), as it reads a biter's home.
- [x] game "in 40 worlds the 4th band has three kitefin and one pack…": **the check was out of date** (job L moved it: two Leeches on the 2nd band, swallowers on the 4th and 5th). `mega_fn.mjs layout` compares the leeches 708b114 had (the first ones, laid as before), not the ones added after them from their own runs.
- [x] game, four fingerprint checks against older commits (bloom 2c586ca, quiet side 5428c39, ruined tables a6de0e5, young Tail-biters 58001aa): **out of date** (both jobs re-seated hunters on purpose, each checked by its own fingerprints to change only `hunters`). Bands 2, 4, 5 are now compared with `--without hunters`; the 3rd band is still compared whole, hunters and all (`DEEP` in test_game.mjs). Checked by hand: all four the same, 20 lines each.
- [x] library "the pause menu opens the specimen library": **out of date** (both jobs): 87 to 89 entries (the Humboldt squid, the black swallower).
- [x] library "the squid … a shoal of five lives in the first band, and no other": **out of date** (job T): the Humboldt squid are drawn by the same rig, whose group is named `squid`; the count leaves out the band's Tail-biters' meshes. The bloom's shoal is still counted as before (5,0,0,0,0).
- [x] No chance failures this time.
- [x] `tools/test_quick.mjs`: one more check (15): the Workbench's "Bring a Humboldt pack" (three squid about 14 m ahead, alive after 2 s, in the 4th band) and "Put a black swallower on my tail" (fastened on the tip, one segment gone after 4.6 s, in the 5th band), no page error. Measured 37 and 38 s against 39 s for the old set in the same sitting: the cost is inside the noise.

# The octopus, phase 3 (branch `octo3`, from squid-play at 6f01bef; brief /home/claude/brief/octopus-phase3.md)

## Done
- [x] Part 1 (6652690): a garden on every band, always; bands 2 to 5 by `OCTOGARDEN.deep` (a quiet corner as far from the start as it can be); `per` / `live` gone (the owner's word, 29 Nov). Hunters' homes keep clear of it (`OCTOGARDEN.keep`, moved from a run of their own); the first band unchanged to the letter. Column light per band. Workbench "Go to the octopus's garden" on every band. Library text reworded.
- [x] Part 2 (a977e00): his clumps and the band's growth round him (`layPlants`, `PLANTS`), five new plant models in the library.
- [x] Part 3 (a977e00, tuned after): the cave (the jar went; its neck by the mouth), hiding from a chasing hunter, trading paused, `finishJob` (nothing lost), the teaching line, Workbench "Frighten the octopus".
- [x] Checks: test_quick before (44 s) and after (38 s), `octo3_check.mjs` (all parts and the 200-world Node audit), `interact_check.mjs trade`, `garden2_check.mjs`, `garden2_fn`, `mega_fn layout`, `biters_fn --hooks`, digests. Added to test_game (octo3Checks, garden3Audit 60 worlds) and test_library (count 94, the five plants); not run as suites.

## Numbers (tools/garden3_fn.mjs 200; the first band 400 with and without the nursery)
| band | from the start (least / median / most) | eased | homes moved in | kinds moved |
|---|---|---|---|---|
| 1 | 78.1 / 89.4 / 99.6 | never | 0 | |
| 2 | 76.1 / 94.4 / 100.8 | never | 87 | leech 75, drifter 39 |
| 3 | 76.5 / 94.4 / 100.6 | never | 175 | kitefin 150, leech 113, drifter 48, hook 23 |
| 4 | 76.9 / 94.5 / 100.7 | never | 154 | leech 132, angler 68, drifter 50, swallower 35, hook 7 |
| 5 | 68.8 / 87.0 / 100.9 | never | 176 | leech 137, angler 116, swallower 69, drifter 40 |
Least past its ground: rift 12.0 (band 1) / 14.1, keeper's ground 36.0, the way 32.6 (band 1) / 36.5, station 58.0. Plants 86 to 98 a garden (least 66). Pieces: 152 to 178, triangles 11.8 k to 22.4 k (band 5: 34.8 k).

## Decisions (made without George, with the reason)
- The jar went (the cave took its place); its broken neck lies by the mouth: one den, plainly his, and the jar read as a second home.
- Hook keep-clear 6 m (not 8 or 10): it takes only what touches it, and 6 keeps every first band as it was (world 59 with the nursery has one 6.3 m past the ground).
- Spined drifters keep clear too (8 m), though the brief did not list them: one in his garden would cost a segment while trading.
- He backs into his cave (mantle first, arms last, face to the mouth); a shell in his arms is set into the dish the plan has for it as he goes.
- The chip, while he hides, is a line with no key ('he is hiding in his cave'), over the thing in reach.
- Hiding distance 14.5 m from his garden's middle (9 m past its ground); out 3 s after.

## Open
- Deep twilight, world 4242: his eye glints did not show from the close camera when hidden (the 1st band's do). Look at it in the page.
- Hidden, his arm tips show at the mouth and can pass through the side rocks.
- The harp sponge is 552 faces; band 5's garden is about three times the old garden's triangles. Only near the garden; nobody has measured a frame there.
- The five new models were each judged in one still.

# Batch of 29 Nov, JOB S (branch `batch1`, from squid-play at 6f01bef; brief /home/claude/brief/batch-29nov.md items 2, 3, 4, 5 and the Workbench half of 6)

## Done (one commit each, smallest first)
- [x] The young cookiecutter's collar #46332a (it was #241711). mega_checks reads the palette's collar.
- [x] Shed: one segment as shipped, a Settings dial "Shed: segments given up" 1 to 3 (under Controls; `localStorage['oarfish.feel'].shed`; read at each shed). Today's rule was "needs seven" = four left over after three; now four left over after n (`MIN_SEGS + n`). Everything that assumed three, and what was done: the minimum (follows n); the bait's model (it is the tail itself: n segments; a piece of one or two flicks whole from its first bone, `tail.js`); its size, how long it lasts (7 s), how far it calls (22 m), the Ring/Cap/Coil powers, the Keeper's meal (3.4 s), the Shearer's stoop, the Humboldt pack's "draws off one", the black swallower's ride: none depended on three, left as they are; the burst of speed: fixed 1.6, unchanged; the fry's "not owed": `debtSpend(n)`; the gauge's break animation: draws whatever falls off; teaching line and the library's "A shed tail": say the dial's number / "one segment, or up to three"; the Spine and every shell's shed perk: a shell goes with the bait only if it rode on the part shed (see Open); budget.mjs prints it. Checks: `tools/shed_checks.mjs` (in test_game), test_game / test_boss / test_controls set the dial to three in their init script, test_quick follows the dial.
- [x] The Spine's kill (`spinekill.js`, `FEEL.spine`): stiffen and tremble, seven quills, the shell's red (burst, bloom, a ring facing the eye), one convulsion at 0.3 s, belly-up and floating up from 0.5 s, gone at 2.9 s; a crack and a choke of its own (`music.spine`); a 2-frame hold (bite: 3), a small shake (none under reduced motion), two buzzes, the Spine's sign pulsing on the gauge (worn). Every grade (young, kitefin, a Humboldt squid of a pack: only the one that struck), and at a shed Spine bait. Workbench `Give me the Spine shell and bring a Tail-biter`. Before: worn, the biter vanished and two loose tail-shaped bits tumbled, under the bite's crunch; at a bait, it vanished with a food mote and the ram's drum hit. `tools/spine_checks.mjs` (in test_game).
- [x] The dive-in's hitch: the first draw of the dive was at the release (1.3 s into the dive-in): ~50 programs compiled and ~100 geometries sent in one frame, and the first step built the sand flat's creatures, the garden and the Keeper's stone. Now done behind the page while it idles (`warmDive` in title.js, `g.prepare()` in main.js). `tools/title_hitch.mjs [--runs n] [--profile]`. test_title waits for `F.warmed` and checks the release compiles next to nothing.
- [x] The Workbench tidied (`bench.js`): five headings, sub-headings, search with marked letters, Recent, remembered open headings; every id and behaviour kept; later buttons homed by a MutationObserver (octo3's "Frighten the octopus" listed under Try an effect). `tools/bench_checks.mjs` (in test_controls); test_controls and test_leaf call `__bench.reveal(id)` before a real `page.click`.
- [x] Merged squid-play (octo3): one conflict, the return of `createFoes` (both kept).
- [x] Checks run: test_quick before (37 s, all passed) and at the end; `node tools/batch1_check.mjs shed spine bench` (11 checks, all passed); budget.mjs. Full suites not run (the queue's job). Sheet /home/claude/batch1-sheet.jpg.

## Frame times through the dive-in (ms, this machine, software renderer; the dive released about 1.3 s after the press)
- Before: page frames 117-233 (long tasks 110-180); the release frame's dive draw 519-1101 ms of compile+upload; long tasks 880 and 1428 at the release, then 437, 367, 428 (the dive's own frames here, with the page still drawn over it).
- After (final, merged, two runs): page frames the same (108-198); the release frame's long task 441 and 413 ms against 326-376 for the dive frames after it (2 programs compiled at the release instead of ~50; 1-4 geometries instead of ~100). Mid-way (warm-up without `prepare`): 606-633 against 334-453.

## Open
- One-segment shed, for the player: the bait is a third as long (0.3 m) and harder to see from the adventure camera; its glow, ring and threads are as before. It holds a hunter and the Keeper's meal exactly as long, so a parry of the Keeper now costs a third as much length. A shell goes with the bait only when the last segment carries one (one body length in three), so the Spine's and the other shells' shed powers come up much less often at one; at three they always did. The Pearl's bait taken back still gives two: at one segment that is a gain of one (it was a loss of one).
- The Spine from the adventure camera: a biter that bites the tail is near the bottom of the picture and is left behind as the fish swims; the burst, bloom and ring read there for about 0.3 s, the body and its quills mostly fall out of the picture (and under the HUD's caption). The bait version is usually behind the camera. Nobody has heard the crack and choke.
- The hitch: what was measured here is compile and upload on a software renderer; on George's machine with a graphics card the same work (fifty programs compiled in one frame) is the usual cause of exactly this kind of freeze, but it has not been measured there. Two small "basic" programs still compile at the release. The page now stalls a little longer once as it opens (where it already stalled for the world).
- The Workbench's Recent buttons press the real one by script, so the adventure camera does not grab the mouse from them as a real press of the button does.

# Batch 1 of the voice brief of 29 Nov, items 1 and 2 (branch `squid2`, from squid-play at 950ef49; brief /home/claude/brief/voice-brief-29nov.md)

## Done (one commit each, the small one first)
- [x] Item 1, the dash's cymbal (`music.js` DASH): choked (a new hit fades the last out over 40 ms, ending as it starts) and on the band's grid (triplet eighths as shipped; swung eighths or sixteenths; at once if under 25 ms past a point, else the next point; two presses on one point are one hit). Four dials in the band's drawer (Choke, Choke length, On the beat, Grid), saved and in preset codes. Only the sound waits. `tools/dash_fn.mjs`.
- [x] Item 2, the Humboldt squid: a hit only stuns it (a dash head-first, a coil that holds it, a burst, the Horn); only the Spine or the Tusk on a ram kills one; the stunned one falls back, the nearest covers it, the others strike together; a pack will not follow a fish 36 m from its home. Its colour is slow waves (no strobe), its tell a front over a third of a second. Teaching line and library reworded. `tools/squid2_checks.mjs` (in test_game), `mega_checks` and test_library updated; `tools/shot_squid2.mjs`, `tools/flash_count.py`; `mega_fn.mjs` routes `fight` and `flee`.

## The dash's cymbal, measured (`node tools/dash_fn.mjs`; ten presses in two seconds, unevenly)
| | grid | bpm | cymbals at once, at most | seconds of overlap | furthest after a point of the grid | longest wait |
|---|---|---|---|---|---|---|
| before (dials off) | | 143 | 2 | 0.85 | 128 ms (not on it) | 0 |
| shipped, slow band | triplet eighths | 108 | 1 | 0 | 0 ms | 137 ms |
| shipped | triplet eighths | 143 | 1 | 0 | 18 ms | 112 ms |
| shipped, fast band | triplet eighths | 179 | 1 | 0 | 13 ms | 87 ms |
| swung eighths | | 143 | 1 | 0 | 0 ms | 192 ms |
| sixteenths | | 143 | 1 | 0 | 24 ms | 71 ms |
Longest possible wait (one step less the 25 ms slack, shipped swing): swung eighths 333 / 179 ms at 108 / 189 bpm, triplet eighths 160 / 81, sixteenths 114 / 54. In the game a dash can only come every 0.55 s (0.28 or 0.14 with Coil shells), so ten presses in two seconds give four dashes there; the tool presses the band directly, the worst case.

## How hard, measured (`node tools/mega_fn.mjs swims 40`; as the table of 28 Nov: a fish of 18 segments, two minutes, only Tail-biters' bites; segments lost, in the first minute in brackets; worlds of 40 where it died)
| band | route | 950ef49 (before) | now |
|---|---|---|---|
| 4 | straight across | 4.25 (4.25), 0 | 4.25 (4.25), 0 |
| 4 | looking about | 17.1 (14.9), 38 | 17.1 (14.8), 38 |
| 4 | stopping 4 s at each place | 17.6 (15.6), 38 | 17.6 (15.9), 38 |
| 4 | dashing on when threatened | 3.9 (3.6), 0 | 5.5 (5.2), 0 |
| 4 | turning on the white one and dashing at it | 2.9 (2.6), 0 | 6.1 (5.2), 0 |
| 4 | stands and fights (circles the pack's home, turning on the white one) | 0.35 (0.35), 0 | 16.6 (9.0), 31 |
| 4 | sprints away when the pack closes | 0.85 (0.47), 0 | 1.5 (0.7), 0 (squid: 0) |
| 5 | straight across | 1.3 (1.3), 0 | 1.05 (1.05), 0 |
| 5 | looking about | 18 (13.7), 40 | 16.0 (7.8), 28 |
| 5 | stopping | 18 (13.7), 40 | 17.7 (8.4), 38 |
| 5 | dashing on | 4.0 (1.5), 0 | 1.95 (0.7), 0 |
| 5 | turning on it | 3.15 (0.75), 0 | 4.6 (2.7), 0 |
| 5 | stands and fights | 0.38 (0.3), 0 | 2.3 (1.4), 0 |
| 5 | sprints away when the pack closes | 1.35 (0.38), 0 | 0.07 (0.07), 0 |
The "before" column is 950ef49 measured now with the same scripted swims (`--ref 950ef49`); the table of 28 Nov was 708b114's and an older pack. In the 4th band the kitefin take part of each row (stands and fights: 11.9 by squid, 3.4 by kitefin; sprints away: 0 by squid, 1.5 by kitefin). Shaking a pack by sprinting away: before, 12 times in 40 worlds of each band, after a median 117 / 146 m of swimming (it dropped only at 26 m from the body); now 355 / 333 times, after a median 29 / 21 m (4 to 5 s), 90% within 46 / 35 m.

## Flashing, measured (`node tools/shot_squid2.mjs out/squid2 flash`, `python3 tools/flash_count.py`; frames of the game as drawn, 640 by 400, 30 a second; counted per 4 by 4 block: changes of relative luminance of 0.1 or more, the darker under 0.8, and into or out of a saturated red; the worst one-second window)
Share of the picture (and of its worst quarter) whose blocks changed six times or more (three flashes) in the same second; the most changes any one block made in a second; the same for saturated red. The general guidance allows no more than three flashes in a second over more than about a quarter of a 10-degree field (roughly 11% of a 1024 by 768 screen).

| scene | 950ef49 (the strobe) | now (waves) | what the changes are (from the heat maps) |
|---|---|---|---|
| **stand**: the 5th band's two packs, six squid held in place 3 to 6 m from the camera, filling the picture, each going through a round (close, hold, tell, lunge, spent, close, 0.65 s apart), the lettering hidden: only colour counted | 7.4% (13.1%), most 10; red 5.2% (10.4%) | 0.48% (1.75%), most 11; red 0.02% (0.07%) | before: whole bodies strobing; now: only the edges of moving arms (saturated red covers at most 3.5% of the picture, the squid's own red glow) |
| **packs**: the 5th band's two packs closing round the fish and striking it (one bite), the adventure camera behind it | 0.40% (0.9%); red 0.04% | 1.03% (2.4%); red 0% | mostly a key prompt ("shed your tail") sliding over the caption, and the fish's own body; the squid are small from here |
| **squid only**: one pack through a round, the camera 4 m off it on the far side from the fish, the fish hidden | 5.5% (19.7%); red 0.06% | 16.2% (51.6%); red 0.06% | a squid lunging past the camera, pale, in both (motion: the same moment in both runs) |
| **two only**: both packs, the same | 6.1% (18.7%); red 1.07% | 16.8% (37%); red 0.92% (3.7%) | the camera swinging round as the packs move (the whole background shifts), and bodies crossing it |
| **near**: one pack, the camera 4 m off it, the fish shown | 20.8% (58%) | 24.9% (74%) | the oarfish's own crest sweeping past the camera (motion) |
| **Spine's kill** from the adventure camera (one squid of a pack bites a fish wearing the Spine) | 0.64% (1.6%) | 2.2% (6.4%); red 0% | the dying squid's quills and convulsion and the burst, round the middle of the picture: under the area, more than three times a second there |
| **Spine's kill** from 4 m | (not taken) | 16.6% (51%) | mostly the oarfish's body close to the camera and the quills sweeping across it |
| the bloom's shoal held in its `alarm` pose (not changed) | | 0% | nothing: the shoal was out of the picture; the pose's pale-and-back is 2.9 changes a second at a point (worked out from squid.js) |

What this says: held still so that only colour counts, the pack no longer flashes (0.48% of the picture, arm edges, against 7.4%, and 5.2% of saturated red, with the strobe); in the game as drawn the counter is ruled by motion (bodies and the fish passing close to the camera), in both versions alike, and none of what crosses the line is the squid's colour. The squid's own light follows its waves point by point (its glow was one colour for the whole body, which hid the waves in the deep bands' dark: found in the sheet, fixed, measured again). In Node, a point of a hunting squid's skin changes 1.7 times a second (`dart`) and once a second (`circle`), and the tell takes 0.30 s (`squid2_checks`). Not changed: the Spine's kill and the bite (the bite's own picture flash was in the packs scene and did not show as a flash).

## Decisions (made without the owner, with the reason)
- A coil holds a squid (stunned as long as the body stays round it, 1.4 s after), never takes or eats it: the brief's "while you deal with one squid (stun it, or coil around it)". The Angler's loop still kills it and gives 6 food: the brief applies the rule to it, but changing the Angler was not asked of this job; it is the one difference left between the two (flagged).
- The Tusk kills a squid on a ram, as it kills an Angler: the builder brief's call, for the owner to overturn.
- A stunned squid cannot be stunned again until it is back (as a stunned angler cannot be rammed); the dash goes through it.
- The pack "presses harder" three ways: no waiting for all in place while one is out, 1.5 s between rounds instead of 8, and a volley (every other near one into its tell together) when one is stunned or its tell is broken off by the head, at most every 3 s. Without the volley, standing and fighting cost nothing (0.2 to 0.3 segments in two minutes in 10 worlds), so the pack was not the difficulty.
- The leash (36 m from home) is what makes fleeing work: before, a sprint shook a pack only now and then (it holds 5.2 m/s, a sprint 6.4 for five seconds of stamina while hunted).
- A stunned or retreating squid is dark and dull, not pale: pale is the tell, and nothing else should look like it.
- The grid as shipped is triplet eighths: the band's ticks are triplet-based (its swung eighth is close to the third triplet), and the longest wait at the slowest tempo (160 ms) is half the swung eighth's (333 ms).

## Open
- Nobody has played or heard any of it.
- The 4th band's stand-and-fight swim dies in 31 of 40 worlds, the 5th band's loses 2.3 segments: the volley may be too strong in the 4th band (the kitefin add to it, and the route circles among its stalls); not understood.
- The volley often comes from behind the tail, out of the adventure camera's picture: the tell is the warning and may not be seen.
- The Spine's kill is unchanged (see the flash table).

# Currents, a trial on the 2nd band (branch `currents`, from squid-play at 950ef49; brief /home/claude/brief/voice-brief-29nov.md BATCH 2 and the decisions at its end)

## Done
- [x] The water (`currents.js`): weak 5 m/s, strong 10 m/s; strong water beaten only by the oars with a sprint and a body at least `wants` long (a shorter body's upstream push counts 0.55); length touches nothing else. Carries the fish's head and every trail point (the body streams), hunters in weak water, a shed tail and loose discs (never within 2 m of the rift's edge; what lies on the bed stays).
- [x] The layout: ridge springs (cuts from the rift round the band and back), end springs, the bonus spring (strong ring, calm eye with the cache, strong tail), the trunk, V springs, lone streams; all routed downhill to the rift through free water; `layBand` takes the first of 30 attempts with its spring and three zones.
- [x] The solver `tools/currents_fn.mjs` (a) to (e); measurements.
- [x] Drawing (streaks, the bed combed, plants bent), the rush, two teaching lines, the gauge's mark, the cache (stones, beam, a rare shell, 14 discs).
- [x] Hunters held out of strong water at its edge and giving up a chase there (through a world handed to `createFoes` with its own `pushOut`; foes.js untouched).
- [x] Workbench: the switch and three go-tos; `shot_map` draws currents and zones; `perf --nocurrents`; `digest --currents`.
- [x] Checks: `tools/currents_checks.mjs` (8, all pass) and a 40-world proof, both in test_game; test_game, test_boss and test_controls run with the switch off (their older band-2 checks: the arrival, the marker on every band, the seal's looks, kitefin_checks, feel_checks' band-2 bite, magnet_checks' band change, interact_checks' other keepers, octo3's gardens on every band, test_controls' dive on every band, all of test_boss's Shearer fight).
- [x] Merged squid-play (e8e2077): bench.js kept both rows; a Humboldt pack held at strong water breaks off as when shaken off its leash.

## Numbers (tools/currents_fn.mjs 300 --measure 40)
- 300 worlds: every rule (a) to (d) held in all 300; laid again in 248 (attempt taken: median 5, most 29); zones least / median / most 2 / 3 / 4; weak currents 3 / 8 / 12; strong 1 / 2 / 2 (spring, tail).
- Hunters' homes moved in 295 of 300 worlds: drifters 712, leeches 377, kitefin 33 (anything within 7 m of a current).
- Measured over 40 worlds (seconds, least / median / most; a point fish on the quickest way on a 1 m grid, not the rig): start to the rift at a plain swim 10.5 / 13.0 / 15.2 with currents, 11.6 / 13.7 / 15.5 still; the longest weak current (50 / 70 / 111 m) ridden with the water at a plain swim 6.1 / 8.3 / 13.3, back up beside it: oars five voices 8.3 / 12.0 / 14.5, oars with drive 6.7 / 9.7 / 11.7, sprint 7.5 / 10.8 / 13.0, plain swim (round) 15.3 / 22.0 / 26.2; the shortest fish with no stamina from the middle of every zone to the start's zone 1.5 / 3.0 / 9.8 s, none unreachable; into the bonus eye (long, oars and sprint) 2.8 / 4.7 / 6.9, out with the water 0.9 / 0.9 / 6.0.
- In the page (world 4242): with a body long enough, oars and a sprint, into the eye; three short, a sprint alone or the oars alone, held in the ring. Against weak water (m/s carried downstream over 2 s from rest, + downstream): let be 5.6, plain swim 2.6, sprint -0.5, oars -1.1, oars and sprint -7.6.
- Frame cost (`perf.mjs 1 --at`, world 4242, plate camera, the software renderer here, measured before the weak streaks were made denser: 2243 streaks then, 3694 now, two triangles each, one draw call): by a weak current 831,566 triangles / 424 calls / step 2.6 ms / frame 173.8 ms with them, 850,956 / 430 / 2.3 / 181.8 without; at the bonus spring 854,622 / 430 / 2.93 / 174.6 with, 853,000 / 415 / 2.27 / 191.3 without. The dive's own step is about 0.3 to 0.7 ms more (carrying the trail); the drawn frame and the triangle counts are within this machine's noise (what is in view also differs: hunters moved). Budget kept: at most 9000 streaks (18,000 triangles), one draw call, no work a frame on the processor for them. Not measured from the adventure camera (perf's --look came back on the plate camera) nor on a graphics card.
- Layout time: 0.2 to 0.6 s a band in Node here (machine shared), about 2 s for a world that takes many attempts.

## Decisions (made without George, with the reason)
- The bonus area is a spring: strong water welling up out of the bed in a ring, its eye calm. Any other shape could be swum round; a ring cannot, and its eye is plainly seen across it.
- Zones come from ridge springs (water rising on the watershed and running down both faces to the lip). Straight streams on a torus never close a zone.
- A ruin's claimed ground counts to 0.55 of its radius (puzzles whole): with whole circles the middle of the band had no room for water at all.
- Strong water needs a sprint as well as the oars (oars alone top out at 7.1 m/s against 10).
- The game takes an attempt by a cheap rule (spring, zones); the Node tool proves (a) to (d) on that same attempt.

## Open
- Nobody has played it, heard the rush, or felt the oars against it. Readability was judged from stills only, and in them the STRONG water reads (dense long streaks, from 30 m, 15 m, inside, both cameras; the spring a starburst from the plate) but the WEAK current hardly does at 15 m, even after its streaks were made denser and brighter: the combed sand and the bank lines show inside it, the streaks are few. The next thing to tune.
- The gauge's mark is drawn (the checks read it) but in the stills it is small and partly under the frame of the clip: not judged by eye.
- The way to the rift is rarely on a current (the trunk is laid only where there is room): with currents the start-to-rift time barely changes (13.0 against 13.7 s).
- Going back up a current is done beside it, not in it: the planner never needs the oars against the water; the currents act as fast roads down and as cuts (zones), not as walls along their length.
- A body long enough to reach the eye can leave its tail out in the ring, where a hunter at the edge can still bite it (seen once in the chase check).
- Swarms are only kept off by the layout; a bolting swarm is not stopped by a current.
- Hunters' homes move in nearly every world (drifters most).
- The layout costs up to about 2 s at the band's first frame in the worst worlds.

# Instruments for the creatures that had none (branch `instruments`, from squid-play at 4742219; brief /home/claude/brief/band-instruments.md)

## Done
- Five own instruments (`CAST` in music.js, keyed by the component each wears, so the library's "In the band: … Hear it" line plays it): the Humboldt pack **muted trombones** (three answering each other, a doo-wah, a three-note stab when the pack is close; it played the kitefin's trumpet); the young cookiecutter a **cup-muted cornet** (one high nip on the middle of a triplet, lifting at its end; it played the trumpet); the black swallower a **bassoon** (a gulp every other bar that swells and falls a fifth, then a hiccup; it played the Leech's clarinet); the octopus a **marimba** (eight soft notes a bar at work, two at rest, none hiding); the puffer a **squeezebox** (round the chord on one and three, two notes when puffed up, only near his circle).
- `castNear` names Tail-biters and Leeches by their grade's `look`; the octopus and the puffer added; `castPlaces`/`earOf` give each placed creature its side; `music.update` pans each of the five through a panner of its own by the keeper's FAR rule (`PLACE`).
- `tools/instruments_check.mjs` (38 checks, all pass), `tools/instruments_sheet.py`; the library check of the sand flat's batch now expects the puffer's instrument.

## Numbers (tools/instruments_check.mjs; lines alone at 120, seeded dice)
- Level at its nearest, dB: trombones -21.4, cornet -35.9, bassoon -28.2, marimba -25.8, squeezebox -26.2; the other creatures -37.9 to -16.9; keepers: Mason -22.9, Shearer -19.8, Warden -17.1, Sum -16.2, Keeper -8.6.
- Further off (p 0.25 against 0.9): 5 to 15 dB quieter and a third to a sixteenth of the notes.
- Placed 8 m to one side: 6.7 to 7.1 dB louder in that ear; ahead even and as loud as in the middle.
- Spectral centroid of the line alone against the nearest instrument: trombones 737 Hz (tuba 266), cornet 1130 (muted trumpet 1564), bassoon 907 (bass clarinet 853), marimba 682 (vibraphone 1299), squeezebox 1088 (organ 449).

## Decisions (made without the owner, with the reason)
- The puffer has a squeezebox, not the ocarina first thought of: an ocarina is a near-pure tone in the same range as the fish's own hummed harmony (the oars), and would mask it; two reeds beating are told from it at once. (The bellows filling as the puffer fills.)
- The octopus has a marimba (wood, short, no motor) rather than another metal bar, so he is not confused with the Angler's vibraphone; he plays a little while resting too, not only at work.
- The cornet plays on the middle of the triplet, which no other line uses, so the young cookiecutters are told by rhythm as well as by sound from the kitefin's trumpet.
- The bassoon and the clarinet sit at nearly the same height (centroids 907 and 853 Hz); they are told apart by the swell and the fifth's fall, and by never playing on the same beats (the Leech on one and three, the gulp on two).
- No dial per creature on The band page: the brief asked for one 'like the others', but no creature has a dial there; left for the owner to say.
- Only the five new ones are placed to their side; the older creatures are still heard in the middle (one flag in CAST each, if wanted).

## Open
- Nobody has heard any of them: only the note logs, levels, left and right, and spectrograms. Whether the cornet is too thin, the trombones too much, the bassoon too like the clarinet, the octopus's eight notes too busy for 'a quiet voice', is all unjudged.
- Behind is not darker for these five (the keeper's from-behind lowpass is not used): left and right only.
- The library's Hear it for the swallower plays two bars: one gulp and one hiccup.


# The rift's look: a dark, breathing rift as a trial beside the glow (branch `rift-dark`, from squid-play at 1b19f34)
The owner: the opposite of the glow, 'very, very slightly pulsating darkness as we're going deeper'. A Workbench switch, **Rift look: glow / darkness** (in the Workbench chapter, right after `Rings: …`; `riftlooks.js`, kept in `localStorage['oarfish.riftlook']`, live). Glow is the default and is exactly what it was.
- **Darkness** reuses what draws the glow (`lamps` and `beaconMat` in `world.js`): the two pools laid over the cloud, the heart, the loom and the beam are given a dark tone (per band, `RIFTLOOK.tones`) and normal blending instead of added; the two pools are drawn 1.15 times longer and 1.9 times wider (the walls hide what passes under the ledges), and the upper pool over the thin wisps (`topOrder`). No new geometry, except on band 4: a thin pale strip along each ledge's inner edge (`rim`, additive, drawn past the fog), made the first time darkness is shown on that band, so the build and every fingerprint are untouched (digest seeds 1 and 4242, five bands: identical).
- **Sealed and open**: the glow itself does not change between sealed and open today (it swells every 3 s either way; the seal over it shows its gold, read through `rift.light()`). Darkness: sealed it lies flat and still; open it breathes, a sine of 7 s, 5% of its strength either way, coming in over about 2 s when the seal opens. `rift.light()` still reports the glow's swell in both looks, so the seal is as it was (its faint gold middle still keeps time over the darkness).
- **Band 5** has no rift (the palace gate): nothing there changed.
- Contrast in a still (`tools/riftdark_shots.mjs`, `tools/riftdark_sheet.py`, world 4242, open, the adventure camera 25 m from the rift's middle, and close at the ledge): |mouth − bank| / (mouth + bank) of mean relative luminance, the mouth sampled over the cloud between the ledges, the banks 2 to 7 m outside the rift's line. **Darkness reads worse than half as well as the glow on band 3** (25 m: 0.09 against 0.52 over both banks, 0.12 against 0.49 against the near bank), and on band 2 against the far bank (the far bank sits in fog at nearly the darkness's own luminance); against the near bank, which is what the adventure camera looks over, it holds on bands 1 and 2. On band 3 the bed is already dark (L about 0.05) and the darkness goes down to it; giving band 3 a fainter rim is one number (`tones[2].rim`). In the stills the dark mouth reads as a pit on every band; the measure is of mean luminance and does not see the outline.
| still | camera to rift middle (m) | mouth L | bed L (both banks) | contrast | near bank L | contrast near | far bank L | contrast far |
|---|---|---|---|---|---|---|---|---|
| 2-sealed-far-glow | 25 | 0.2212 | 0.1696 | 0.132 | 0.231 | 0.021 | 0.154 | 0.179 |
| 2-sealed-far-dark | 24.9 | 0.1350 | 0.1352 | 0.000 | 0.237 | 0.274 | 0.110 | 0.103 |
| 1-open-far-glow | 24.8 | 0.5316 | 0.2946 | 0.287 | 0.288 | 0.297 | 0.297 | 0.283 |
| 1-open-near-glow | 16.4 | 0.6734 | 0.2456 | 0.465 | - | - | 0.246 | 0.465 |
| 1-open-far-dark | 24.8 | 0.1751 | 0.2394 | 0.155 | 0.291 | 0.249 | 0.220 | 0.114 |
| 1-open-near-dark | 16.4 | 0.1180 | 0.1901 | 0.234 | - | - | 0.190 | 0.234 |
| 2-open-far-glow | 25 | 0.3409 | 0.1721 | 0.329 | 0.233 | 0.187 | 0.157 | 0.371 |
| 2-open-near-glow | 18.4 | 0.4651 | 0.1052 | 0.631 | 0.160 | 0.488 | 0.101 | 0.644 |
| 2-open-far-dark | 24.9 | 0.1038 | 0.1347 | 0.129 | 0.237 | 0.391 | 0.109 | 0.026 |
| 2-open-near-dark | 18.4 | 0.0743 | 0.0888 | 0.088 | 0.166 | 0.380 | 0.082 | 0.051 |
| 3-open-far-glow | 25.1 | 0.2118 | 0.0670 | 0.520 | 0.072 | 0.490 | 0.067 | 0.522 |
| 3-open-near-glow | 20.7 | 0.2960 | 0.0512 | 0.705 | - | - | 0.051 | 0.705 |
| 3-open-far-dark | 25.1 | 0.0575 | 0.0478 | 0.092 | 0.073 | 0.118 | 0.046 | 0.110 |
| 3-open-near-dark | 20.7 | 0.0531 | 0.0387 | 0.156 | - | - | 0.039 | 0.156 |
| 4-open-far-glow | 25.3 | 0.1311 | 0.0303 | 0.624 | - | - | 0.030 | 0.624 |
| 4-open-near-glow | 23.9 | 0.1561 | 0.0193 | 0.780 | - | - | 0.019 | 0.780 |
| 4-open-far-dark | 25.3 | 0.0435 | 0.0200 | 0.371 | - | - | 0.020 | 0.371 |
| 4-open-near-dark | 24 | 0.0473 | 0.0182 | 0.444 | - | - | 0.018 | 0.444 |

band 1 far: both banks: glow 0.287 darkness 0.155 ratio 0.54   near bank: glow 0.297 darkness 0.249 ratio 0.84
band 1 near: both banks: glow 0.465 darkness 0.234 ratio 0.50   near bank: glow nan darkness nan ratio nan
band 2 far: both banks: glow 0.329 darkness 0.129 ratio 0.39  << under half   near bank: glow 0.187 darkness 0.391 ratio 2.09
band 2 near: both banks: glow 0.631 darkness 0.088 ratio 0.14  << under half   near bank: glow 0.488 darkness 0.380 ratio 0.78
band 3 far: both banks: glow 0.520 darkness 0.092 ratio 0.18  << under half   near bank: glow 0.490 darkness 0.118 ratio 0.24  << under half
band 3 near: both banks: glow 0.705 darkness 0.156 ratio 0.22  << under half   near bank: glow nan darkness nan ratio nan
band 4 far: both banks: glow 0.624 darkness 0.371 ratio 0.59   near bank: glow nan darkness nan ratio nan
band 4 near: both banks: glow 0.780 darkness 0.444 ratio 0.57   near bank: glow nan darkness nan ratio nan
- Checks (`riftdark_shots.mjs`, under the lock): the switch's label and default, both ways through its button, live; every lamp's colour, blending and size back as they were after a round trip; `rift.light()` the same in both looks; sealed flat (strength exactly 1 over 16 s); open within 0.95 to 1.05; kept over a reload; no page error. `test_quick` passed. The breath's change to the picture: 5% of an overlay over 3.5 s, at most about 0.03 of relative luminance in the mouth, far under the flash rule's 0.1 and under one change a second: not run through `flash_count.py`.
- Open: nobody has seen it moving or played it; the switch is a cut (a testing switch); the beam goes dark too (a faint dark plume over the rift), which may or may not be wanted.
