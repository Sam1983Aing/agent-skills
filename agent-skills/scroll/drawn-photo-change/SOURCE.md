# Where Drawn Photo Change came from

**Page:** Ferrow, cabins for wild places. A landing page for three timber cabins (the 30, the 50, the 80) that the studio draws, builds and runs, laid out like an architect's drafting sheet: cream paper, ink, thin red rules, Barlow and Barlow Condensed, a three.js forest and a walk-through of the Ferrow 50.
**Build:** Sam's Ferrow project, `005 LANDING PAGES - INTERACTIVE 3D/016 Ferrow Cabin`, marked final on 4 December 2026.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/cphoto-options.js` (the `drawn` fragment shader in `FS`, `setup`, `texOf`, `warm`, `draw`, `render`, and `drawWalk` for the live canvas), `js/cabins-options.js` (`frame`: the change windows p 0.14 to 0.46 and 0.54 to 0.86, the phone clock, the photos under the canvas), `js/cwalk-options.js` (`drawnFrame`: the change into the walk, the snapshot, the words stepping back), `css/cabfx-options.css` (`.cp-canvas`). Identical in `versions/v27-r26-approved/`.
**Approved:** 3 December 2026, picks19 (Drawn picked out of three photo changes). Into the walk: 4 December 2026, picks24, approved with no note. Sam, asking for it: "In the cabins section we have a nice transition between the images. So to transition into the walkthrough, instead of the slide going up and revealing what's behind it, can we create that same image transition?"
**Extracted:** 4 December 2026, picked by Sam as one of ten Ferrow skills (picks27).
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 3 Dec, r22 | "For the cabins section, we have three images that transition after each other... Right now I think we have a pretty basic transition, very common, clean, professional. I just want to explore transitions that fit our landing page more." | Sam | |
| 3 Dec, r22 | Three changes, all as one WebGL2 canvas over the real photos, drawn only while a change is under way: Boards (larch cladding going on), Drawn, Trees (a birch crossing close to the lens) | Claude | |
| 3 Dec, r22 | Drawn first went to a cream sheet like the hero's drawing. The white words on the left vanished on it, so the sheet went dark | Claude | Claude |
| 3 Dec, r22 | The first clips showed each change in about half a second. Each change got its own straight window of the scroll and the shader took over the easing | Claude | Claude |
| 3 Dec, picks19 | Drawn picked and made the default (`?cphoto=now` brings back the cross-fade) | Claude (option) | Sam |
| 3 Dec, r22 | The first drawing froze the page for 0.8 s. Photos decoded off the main thread, uploaded one a frame and drawn once while hidden. Reduced motion, no WebGL2 or a lost context get the cross-fade | Claude | Claude |
| 3 Dec, r26 | "After the Ferrow 80, instead of scrolling up, the same image transition reveals the inside of the Ferrow 50, the walkthrough." The walk's own canvas becomes the change's second picture (`drawWalk`, `uBoxB`), replacing Lift away | Sam (idea), Claude (the live canvas) | Sam (picks24, approved 4 Dec) |
| 4 Dec, picks27 | Picked as a skill | Sam | Sam |

## Wrong turns worth teaching

- **The cream sheet.** The page's hero is a drawing on cream paper, so the first Drawn went to cream too. The cabins' words sit on the photos in white, and on a cream sheet they disappeared for the length of the change. A dark sheet keeps them readable all the way. The demo's Cream sheet switch is rebuilt from the journal's description (the original code was replaced the same day and no copy was frozen).
- **No room to draw in.** The cabins run turned the scroll into a step through a smoothstep, and the cross-fade only used the middle 60 % of that, so the visible change sat in about a quarter of a step. A fade gets away with it. A drawing that has to cross the whole picture flickers past. Journal: "A transition needs scroll room, not only a good look." The cross-fade kept its old timing so the comparison stayed honest, and the demo's Cross-fade switch keeps it too.
- **The 0.8 s freeze.** The three 1600 px photos were uploaded and the shader compiled on the first frame that drew. Nothing looked wrong in a still. A frame-time check found it (`tools/cabins-check.mjs`).
- **The walk that stayed hidden.** After the change into the walk, the walk didn't show: the stylesheet hid it until the change had run, and clearing the inline style handed control back to that rule. `visibility: visible`, set explicitly.

## Where the before and after live

- Journal entries in Ferrow's `teach/journal.md`: "r22 · Technique · Photo transitions as one shader canvas over the real photos", "r22 · Fix · A transition needs scroll room, not only a good look", "r22 · Direction · picks19", "r22 · Fix · Full quality for the three picks", "r26 · Turn · About lifts off the cabins, the Drawn change carries the 80 into the walk", "r26 · Wrap · picks24".
- Clips: `demo/cabfx/clips/drawn-d.mp4` and `drawn-p.mp4` (after), `pnow-d.mp4` and `pnow-p.mp4` (the cross-fade before), `boards-*.mp4` and `trees-*.mp4` (the two that weren't picked). The change into the walk: `demo/abx/clips/walk-before.mp4` and `walk-after.mp4`.
- Stills: `teach/shots/r22/`. The page before the three options: `versions/v22-r22-options/`.

## What stayed behind

Boards and Trees, the other two changes in the same module. The cabins run itself (the pinned stage, About lifting off it, the 30 / 50 / 80 tabs, the cards), the three.js walk-through, the forest and the rest of the page. The demo keeps the run's look, copy and shade so it reads as the same page, and stands in for the walk with a small 2D canvas of the 50's porch.

## What changed on the way into the skill

- The numbers in the skill are measured on the frozen page at 1440 x 900: 340 px of scroll per photo change (0.38 of a screen) and 700 px (0.78) into the walk. The journal's r22 entry says about 0.7 of a screen for a photo change. The page's own code gives 0.32 of a 1.2-screen run, so the skill goes with the measurement.
- Ferrow's page had Lenis to smooth the scroll. The demo has no library, so it eases the position instead, with Lenis's constant (0.19 s).
- The shader module draws only when `u`, the size or a switch has changed. Ferrow drew every frame of a change window, even while the scroll held still.
- Each picture gets its own cover crop. Ferrow used the photo on show's crop for both, since its photos are all the same square.
- The r26 journal says the walk is uploaded every frame. The approved code takes one snapshot when the change starts and uploads again from u 0.85, while the hidden walk stops drawing. The skill follows the code.
- The demo plays one change on its own at load (on the 1.7 s phone clock), then moves the scroll to the 50 so the scroll and the picture agree. On the page the scroll does everything on wide screens.
- Demo only: X-ray (the whole edge drawing, the front as a hairline, the wash as a blue mask, and a timeline of the four parts), Slow motion for the clock plays, the Cream sheet switch, and the Cross-fade switch. The Boards option's `uN` uniform is gone from the shader.
- No three.js in Ferrow's module or in the skill, so nothing to port from r160 to r180.

## Tested on a new page

4 December 2026. Two fresh agents got the same brief for a different page (Halde Boatworks, three wooden sailing boats painted procedurally, a live harbour canvas as the fourth picture, the words on the right, a slate sheet and an orange nib), one with this skill and one without.

- **With the skill:** Ferrow's shader carried over as it is, retinted to slate. Measured mid-change, the lines follow the next boat's edges (partial correlation 0.42, against 0.11 for the boat it leaves), the sheet ahead of the front is at 0.099, the nib sits on the front at all four points, each change ends on the next picture (0.2 of 255) and the change into the harbour ends on the live canvas. 11 of 11 on the probe, a clean console.
- **Without:** also a real drawn change, because the remix prompt names nearly every number. It guessed the rest length, an untuned XDoG and a nib made of a hairline bar, and fades the lines out early. Its drawing is thinner and its nib barely shows over open water. 11 of 11 on the same probe, which measures the mechanism, not line quality.
- **The first probe failed both pages on things that were its own fault** (8 and 9 of 11): pictures from one series share edges, a bright picture lifted the sheet at u 0.3, and the pages' cards showed through the probe's hidden words. Fixed in the probe, which still fails a plain cross-fade on all five mechanism checks.
- **What the agent had to work out alone,** now in the skill: handing the position between a clock (the autoplay, the tabs) and the scroll without a jump (step 10), and recolouring the shader's three constants.

Notes and results: `teach/transfer-test/ferrow/drawn-photo-change/` in the skills repo (not in git).
