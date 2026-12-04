# Where Quarter-Turn Maquette came from

**Page:** Ferrow, cabins for wild places, a landing page for a made-up cabin company. An architect's drawing sheet folds into a corner, the Ferrow 50 is projected out of its three drawings and turns into charred larch and black steel, then the maquette turns to show the other two cabins. All Three.js code, no model files.
**Build:** the refinement in Sam's Ferrow project (016 Ferrow Cabin). The maquette itself was first built on 23 November in the first Ferrow build (the Fable 5.2 project, versions v5.0-maquette to v6.1-plans) and carried over.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/cabins.js` (header comment, `SPECS`, `CORNER`, `toWorld`, `HIDE` and `installHide`, `buildCabins`, `REVEAL`, `buildPaper`, `awayTrees`), `js/main.js` (`SEGS`, `TK` and `storyAt`, the turntable block at the end of `placeCamera`, `lightAt` for the sun, the scan block in `sceneAt`, the `scans` planes and `frontMat`, `TURNCAPS` and `capAt`).
**Approved:** 4 December 2026, picks27 on the review page, when Sam picked ten techniques to become skills. Sam: "the maquette as you scroll and it reveals like three houses by scrolling. This is super nice."
**Extracted:** 4 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 22 Nov | Only the 50 is in 3D. The 30 and the 80 get plan drawings and photos, because building them in 3D "would take hours each" | Claude | |
| 23 Nov, ask 15 | "On the right side, maybe another model can sit behind that wall, and behind the other wall another one. At first we only see one on the plan, but when the walls rise we focus on the main 3D, and the two others get built in the back, in silence. Then maybe the maquette can rotate and we see each model we have." | Sam | |
| 23 Nov | Turn the maquette, not the camera, so the low sun stays put and each cabin gets the golden light when it comes round. Turn the camera instead and the 30 and the 80 sit in the walls' shadow | Claude | |
| 23 Nov, v5.0 | Built: the 80 behind the section wall, the 30 behind the elevation wall, a stand of trees in the fourth quarter, each laid out where the 50 stands and turned a quarter turn about the corner. The turn became the camera and the sun together, which is the same picture and keeps the house shader's world-space logic valid. The two hidden cabins built silently by the same fronts as the 50. The story got 200 vh longer | Sam ("Yes, build it"), Claude (camera and sun) | Sam |
| 23 Nov, after v5.3 | "I like the scanning concept with the LED line, but when I scroll it builds with a lot of glitches around the edges, and that removes the high-end effect." Plus drawings on the walls that match each model, its floor plan appearing as its walls rise, and three unique models. "The concept is strong, I like it. Execution I'd give it a 7, but we can do it better." | Sam | |
| 23 Nov, v6.0 | The glitch was the idea, not the effect: half-built cabins peeked past the wall edges. Each hidden cabin now waits fully hidden and is built by its own scan as the maquette turns to it. Back faces dropped while it scans. Paper, plan, walls in that order, timed in one table (`REVEAL`). Three cabins with their own shape and colour | Claude (own scan, order), Sam (unique cabins, plans and drawings) | Sam |
| 23 Nov, ask 19 | "I love the new 3D model. It's nice when it transforms." The hero ends on the turn, then an aerial view of the whole maquette | Sam (end on the turn), Claude (the aerial) | Sam |
| 3 Dec, r23 and r24 | A reading hold on the turn's captions ("At the Ferrow 80 it appears and I scroll past, the text is not there yet"), tried, then switched back off by default (`?gate=1`) | Sam | Sam |
| 4 Dec, picks27 | Picked to become a skill: "the maquette as you scroll and it reveals like three houses by scrolling. This is super nice." | Sam and Claude (the harvest of the finished page) | Sam |

## Wrong turns worth teaching

- **Built in silence, out of sight.** The first try (v5) built the 30 and the 80 with the 50, by the same three fronts, behind the walls. It cost nothing, and it was not out of sight: the 30 ran past the sheet's left edge and the 80's far end showed over the section wall's corner, so half-built cabins sat at the edges of the frame. Sam read it as glitches in the scan. The fix changed the idea: each cabin waits fully hidden and gets its own scan when the camera comes round. The demo keeps the first try behind its First try switch, and the check measures how much of them showed: 41,000 px at 1440 × 900.
- **Black boxes in the scan.** While a cabin was cut by the scan its walls showed their insides as black boxes. Dropping back faces inside the scan box while it runs made the cut walls read as clean shells over the plan. Sam's journal: "That one line made the scan look clean."
- **Turn the model, or the camera?** Claude's first plan was to turn the maquette under a fixed sun. The house shader works out inside, outside and occlusion from world positions against the 50's outline, so turning the model would have broken it (the 30 and the 80 had already come out in pale spruce once, for that reason). Turning the camera and the sun by the same angle gives the same picture and keeps every world-space effect valid. The demo's Sun fixed switch shows what turning the camera alone does.
- **Paper that popped and a cabin on the wrong sheet.** The 80 first stood on the 50's title block, because the sheet's fourth panel lies flat behind the section wall once it folds. Each cabin got its own sheet, and the sheets grew from the corner instead of appearing in one frame (Sam: "the paper should grow gradually").
- **Drawings in patches.** The 80's elevation on the back of the section wall showed in patches. It sat 3 cm off a paper wall that is not perfectly flat. 6 cm cleared it.

## Where the before and after live

- The first build's journal (`teach/journal.md` in the Fable 5.2 project): "Nov 23: v5, the maquette (Sam's turntable)" and "Nov 23: v6, the hero reworked". Its `teach/decisions.md`, the rows of 23 November.
- Frozen versions in that project: `three-views/frozen/v5.0-maquette/` (the silent build), `v5.3-tour` (the before of v6), `v6.0-hero` (the own scans), `v6.1-plans` (the hero ends on the turn).
- Clips in that project: `three-views/demo/v5/` and `three-views/demo/v6/`. Stills: `teach/shots/three-views-v5-turntable-desktop-contact.jpg`, `three-views-v6-scan-desktop.jpg`, `three-views-v6-80-and-30.jpg`.
- The approved clip in Ferrow: `demo/skills/clips/maquette-d.mp4` (the 80 at the end of its scan, the trees, the 30, the 50, the aerial).

## What stayed behind

The fold and the projection that build the 50 (that is `flat-to-3d`), the materials and the 2,300 lines of the 50, the cabins' interiors, the night and the walk inside, the paper that falls off the back of the walls, the aerial at the end, the caption hold, the configurator that turns to the 30 or the 80 with the same turn about the corner, and the three cabins' sheet title in 3D letters. The demo keeps the cabins' sizes, roofs and colours, their windows from the plans, the drafting look and the captions, so it reads as the same maquette.

## What changed on the way into the skill

- **One uniform per cabin, not a box in a shared shader.** Ferrow's 30 and 80 share the 50's house materials, so it hides them with boxes (`HIDE.HB` and `HIDE.HY`, slots 2 and 3). The demo's cabins have their own materials, so each gets its own `uScanY`. The test inside the shader is the same, and SKILL.md gives the box version for shared materials.
- **three r160 to r180.** The cabins, the scan and the turn needed no change. r180 has `scene.environmentRotation` (r162 and later), so the sky's warm side turns with the sun. Ferrow's environment stayed put.
- **Simple procedural cabins.** Gables with Ferrow's windows from `plans.js`, a glazed gable with an oak door, a porch roof, a flue, a deck and steps, board grooves in the shader. About 15,000 triangles for the three, against Ferrow's 316,000 for the whole maquette.
- **A pinwheel of four equal sheets.** Ferrow sizes the 30's and the forest's paper to the strip that folds up. The demo gives every quarter the 50's sheet, turned, which shows the layout more plainly.
- **Framing.** On desktop the demo frames 21 by 16.2 m, shifted 5 % up (Ferrow: 18.5 by 14.2, shifted 5 % right and 3 % down), to leave room for the title block and the panel. The phone frame is shifted up 6 % instead of 4 %.
- **Demo only:** the autoplay (18 vh a second after half a second on the 50), Slow motion, the scrub slider, X-ray (a view from above with the camera and the sun drawn closer than they are, on their true bearings), the Sun fixed and First try switches, and `window.__demo` for the checks and the transfer probe.

## Tested on a new page

4 December 2026. Two fresh agents got the same brief for a different page (Holm, garden studios: three timber studios on a concrete plinth with two concrete walls, a charcoal ground, amber for the scan, the copy on the right), one with this skill and one without. Same model on both sides.

- **With the skill:** 18 of 18 on the probe. The autoplay played the turn on load, it rested at 90, 270 and 360, the camera and the sun turned on one angle (their difference constant to 0.00°), the waiting studios showed 0 px at the first view, each studio at its rest had the first view's camera and sun once turned back (0.00° off), both scans rose with nothing showing above the scan height, and the captions came and went with the angle.
- **Without:** 15 of 18. A reasonable page that also turned the camera and the sun together and hid the waiting studios, because the brief says so in words. But the load autoplay was a small nudge out and back (6.5° then 0°), the turn never rested back at 360 (0.02 of the turn), and a caption stayed at 0.99 a third of the way into the turn.
- **What the agent had to work out alone,** now in the skill: the shadow box's `updateProjectionMatrix()`, the scroll without Lenis (native scroll and a 7 per second follow), a check hook that holds its turn until the page is scrolled, and copy that needs its own ground over pale walls. Details in `teach/transfer-test/ferrow/quarter-turn-maquette/notes.md`.
