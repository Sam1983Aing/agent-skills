# Where Honest Loader came from

**Page:** Ferrow, cabins for wild places, a landing page for a company that designs, builds and runs cabins. A sheet of drawings folds into a corner and projects the Ferrow 50 in three.js, built procedurally in the browser, then the page under it (stays, the three cabins, build with us). Paper, ink and one red, Barlow and Barlow Condensed.
**Build:** the Ferrow Cabin project, built by Sam with Claude Code (and Codex for a few rounds on the cabins), November and December 2026.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `index.html`: the `#boot` style and the inline script in the head (`paint`, the `PerformanceObserver` file count against 68, `__boot`, `__bootGo`, `__bootDone`, the film queue `__film(job, near)` and `__filmsGo`), and the `#boot` markup first in the body. `js/main.js`: `step()` (line 31), the four `await step(...)` calls at 0.62, 0.72, 0.80 and 0.92, and the end of the boot (lines 1332 to 1337: films 3.5 s after ready, the boot screen cleared 2.6 s after ready in any case). `js/loader-options.js`: `frame()` calls `__bootGo` at T > 0.02 and `__bootDone` at T > 1.3. `css/loader-options.css`: the lockup loader the boot screen hands over to. The film callers: `js/about-options.js`, `js/stays-options.js`, `js/build-options.js`, `js/end-options.js`.
**Approved:** the boot screen and the film queue on 30 November 2026 (round 13, decided by Sam), films on approach and the page hidden under the boot screen with the final page on 4 December (picks25), and picked as a skill on the review page (picks27). Sam, on what it fixed: "sometimes the screen goes black for a long time, and we think it's a bug, but in fact it's just loading."
**Extracted:** 4 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| Nov 24, round 15 | The lockup loader: "more like architecture outline animations, super simple, on the three blocks with the red line, and then maybe on the word... fill up from the left to the right, like a nice scanning effect, and then it loads." Guides picked. Its lockup is the one the boot screen later draws faintly | Sam (brief), Claude (three options) | Sam |
| Nov 25, round 9 | "Sometimes one or two lines sit alone and we wait 1 or 2 seconds before the loader animation appears." The loader drew on real time from the first paint and the 3D boot froze it for about 2 s. Fix: nothing draws until the page clock starts | Sam (problem), Claude (cause and fix) | Sam, approved Nov 26 |
| Nov 30, round 13 | "Sometimes the screen goes black for a long time, and we think it's a bug, but in fact it's just loading." Measured first with a new tool (`tools/boot-timing.mjs`, a cold Chrome on a throttled line): 15 s of black on 20 Mbps, 35 MB before the first frame, seven films (43 MB) fighting the scripts. Three fixes: the films wait in a queue, every module is preloaded, and a boot screen in the HTML fills with real progress while a light runs on the compositor | Sam (problem), Claude (measurement and fix) | Sam |
| Nov 30, round 13 | A bug worth telling: the boot screen's state classes were `.done` and `.s2`, and a page stylesheet's `.done` lifted the lockup 220 px at the handover. Prefixed `b-` | Claude | |
| Dec 3, round 23 | The walk-through drawn once behind the loader, so its first draw stops hitching (876 ms to 57 ms). The loader runs about a second longer | Claude (follow-up), Sam ("Yes, fix it") | Sam |
| Dec 3, round 23 | "It goes straight, shifting a little to the right, then around halfway it shifts back a little to the left. So it feels like a curve." The loader's square now only grows | Sam | Sam (picks21) |
| Dec 4, round 27 | "One last checkup" on loading: films wait until their section is within six screens (39.8 MB to 0 for a visitor who stays on the hero), the hero and header stay hidden under the boot screen (layout shift 0.36 to 0.004) | Sam (ask), Claude (findings and fixes) | Sam (picks25, with the final page) |
| Dec 4, round 28 | "The loader" named among the techniques Sam wanted as skills, and picked on the review page | Sam | Sam (picks27) |

## Wrong turns worth teaching

- **The loader on real time.** Its lines started drawing at the first paint, then the 3D build froze the page for about 2 s with one or two of them out, and when the page clock started it replayed from zero. Sam saw lonely lines and a wait. Two clocks driving one animation disagree exactly when the machine is busy. The demo's "Frozen lines" switch rebuilds this.
- **The fix for that was a black screen.** Making the loader wait for the page clock removed the lonely lines, but now nothing at all showed until the 3D was ready, and on a slow line that was 15 seconds. It read as a bug. The demo's "Black screen" switch rebuilds this.
- **The films were the black screen.** They were fetched whole as soon as their sections mounted, so 35 MB came down before the first frame. Queued after the build, then queued until near, they stopped holding anything up.
- **An honest metric.** Hiding the hero under the boot screen fixed the 0.36 layout shift and moved the largest-paint figure from 0.3 s to 2.8 s. The old number had been measuring a paint nobody could see.

## Where the before and after live

- Ferrow's `teach/journal.md`: "r9 · Fix · The loader's lonely lines" (Nov 25), "r13 · Fix · The black screen was the films" (Nov 30), "r23 · Fix · The walk's first draw, behind the loader" and "r23 · Fix · The loader's square flew in a curve" (Dec 3), "r27 · Fix · The final checkup" (Dec 4). Decisions: "First load: films queued until the 3D is up, modules preloaded, a boot screen with real progress from the first paint" (Nov 30), "Loader: the square only grows, no slide" (picks21), the Dec 4 final checkup row.
- Strips of the first seconds, before and after round 13: `teach/shots/r13-boot/` (`boot-before-after.jpg`, `before-cable.jpg`, `after-cable.jpg`).
- Clips: `demo/fix9/clips/loader-before-d.mp4` and `loader-after-d.mp4` (the lonely lines), `demo/fix22/clips/loader-before.mp4` and `loader-after.mp4` (the square, approved).
- Numbers: `teach/reviews/final/README.md`. The tools: `tools/boot-timing.mjs`, `tools/final-check.mjs`. The page before the final checkup: `versions/v27-r26-approved/`.

## What stayed behind

The lockup loader itself (`js/loader-options.js`): guide lines through every edge of the mark, a red construction line at 45 degrees, the scan that fills the lockup, the flight into the top-right square onto the paper. The 3D cabin, the sheet and everything on the page under it. The re-encoded films (`media/opt/`) and the `?shoot` recording mode. The demo keeps the boot screen's look exactly, the lockup and the copy, and builds its own small cabin for the boot to report on.

## What changed on the way into the skill

- **The handover.** On Ferrow the boot screen turns clear and the lockup loader draws over it. The demo has no second loader, so the boot screen inks its own mark (squares, red diagonal, the word filled behind a red scan line) and fades.
- **The files' share and count.** Ferrow: 60%, against 68 files counted on the page. The demo: 30%, from its own timings, against what its HTML asks for up front, counted once it is parsed.
- **The light starts mid-pass** (`-0.5s` delay), so it is crossing the bar at the first frame. On Ferrow the first half second of the first pass is hidden off the bar's left end.
- **Accessibility.** Ferrow's boot screen was `aria-hidden`. Here it is a `role="progressbar"` with `aria-valuenow`.
- **A stall says so.** After 8 s without progress in the files' phase the status reads "Slow connection · still loading the drawings".
- **Films.** The demo is one file, so its films are stand-in downloads (150 ms per MB), and `near` is half a screen on its short page (six screens on Ferrow).
- **Demo only:** each build step is held to a fixed length (0.45 to 0.65 s) with a busy loop after its real work, so the block shows on any machine. X-ray adds a requestAnimationFrame light under the bar, magnifies both bars to 3 px and logs each step's block. Slow motion stretches every duration four times, and `?pace=` stretches only the JavaScript clocks for recordings.
- **three.js.** Ferrow ran r160 from jsDelivr. The boot screen doesn't touch three.js, so nothing was ported. The demo's small cabin is new and runs on r180 from unpkg (`three.module.min.js` now imports `three.core.min.js`, so both are preloaded).

## Tested on a new page

4 December 2026. Two fresh agents (Sonnet, the same model on both sides) got the same brief for a different page (Halden Boatworks, a wooden rowing boat built procedurally on a slipway, harbour night, sailcloth and signal orange, a round maker's stamp as the lockup), one with this skill and one without. Both pages were measured with the transfer probe (`teach/transfer-test/ferrow/honest-loader/probe.mjs`), which films the boot from the compositor.

- **With the skill:** 16 of 16. The boot screen was on screen inside the first blocked step, and its light changed in 19 to 21 of the frames filmed inside every step. The light is the approved one exactly (1.7 s, eased, starting mid-pass, transform only). The percentage only grew, every step got a frame before it blocked, and the films waited 3.5 s after ready, then for their sections, one at a time.
- **Without:** also 16 of 16. The remix prompt spells out the whole mechanism, so it carried the technique on its own. The differences are in numbers the probe doesn't test: the light runs linear over a wider track with its own delay, and the bar's shares and file count are its own.
- **The first run** scored 15 and 14. Both "failures" were the probe's: it jumped straight to the bottom of the page, past a section whose film rightly never came near, and it read a 100% set inside the last step's task (painted only after it) as 1 ms early. The probe now scrolls half a screen at a time and checks the first frame after 100% is set.
- **What the agent had to work out alone:** spacing the sections so only the first film is near at the top, the step shares without a measurement, and clearing the boot screen if the three.js import fails. The skill says the last one in a single line ("an error handler if the build can fail").
- A fairer test would be a brief that names the problem ("the screen goes black while the boat is built") without listing the mechanism.
