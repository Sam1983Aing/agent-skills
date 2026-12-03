# Where Light Pass came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder. The light pass itself was written in the earlier build, `02 Frozen in Time (Claude final)`, and carried over unchanged.
**Code at:** git tag `final` in 04, files `src/v2/sweep.ts` (the bar), `src/v2/main.ts` (the rest detection in `frame`, the call to `sweep.update`, and `warmUp`) and `src/v2/stone.ts` (the stone left out of the light).
**Approved:** 20 November 2026, after the round 2 hero demos, and kept on every section since. Sam: "the light sweep throughout the whole experience, subtle, a little more on the hero, and as you scroll into depth, if the user is frozen in time, nice light sweeps on all the components, interior, exterior." The clip the skill was matched against is the hero of round 11 (approved 2 December, picks11): `02 .../demo/c02/clips/hero-after-d.mp4`.
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 20 Nov, round 2 | Three hero options. Sam's note on the first draft: "When we look at the front face, it feels flat. Maybe add it in a more immersive way." Option 03, Light Sweep: every few seconds a tall bar of light travels across in front of the watch | Sam (the flat hero), Claude (the three options) | |
| 20 Nov | The sweep is a moving area light, not a turning studio: on black titanium the studio turn barely showed | Claude | Claude |
| 20 Nov | Sam wants all three heroes, and the sweep everywhere: "if the user is frozen in time, nice light sweeps on all the components" | Sam | Sam |
| 20 Nov | The light only exists during a pass. Both versions of every shader are built behind the loader | Claude | Claude |
| 21 Nov | The bar also lit the stone floor near each stop. The stone leaves area lights out | Claude | Claude |
| 2 Dec, round 11 | The hero becomes a close-up on the case and dial, the passes unchanged. "Round 11 approved as it stands" | Sam (the hero) | Sam (picks11) |

## Wrong turns worth teaching

- **The studio turn that did nothing.** The first sweep rotated the watch's environment so its softboxes slid across the case. On black titanium the reflections barely moved. A real light in front of the watch is what made a band of light travel over it.
- **The light that cost 15% while it was dark.** The round 2 demo kept the bar in the scene at intensity 0 between passes, "so its shaders exist from the start". Every pixel of metal still evaluated it, and the whole page ran about 15% slower. Switching `visible` and building both shader versions behind the loader fixed it. The demo keeps that version behind the Light switch, with a frame readout.
- **The warm-up that did not warm up.** The page already called `renderer.compile` behind the loader, and shaders still compiled on the first scroll (seven of them, the worst a 145 ms freeze). `compile` built the versions for drawing to the screen, and the page draws into a float target with tone mapping off. Drawing one real frame through the post chain, with every mesh shown, fixed it, and that frame is now drawn twice, with the bar and without.
- **The lamp on the floor.** Near each stop the bar lit the stone floor too, which read as a lamp passing, not as a reflection on the watch. The stone's shader drops the area light by editing three's light chunk text, because redefining the light count breaks the shader.

## Where the before and after live

- Journal entries in `02 Frozen in Time (Claude final)/teach/journal.md`: "Wrap · Round 2 demos (the hero)", "Direction · All three heroes, and a loader that is the watch", "Technique · A light that only exists while it shines", "Fix found · Shaders compiling mid-scroll", "Fix · Warm everything up behind the loader (the freeze is gone)", and the stone fix in "Fix · Why the dark plinths kept coming out pale" (its second cause, the light sweep lighting everything near the stop).
- Decisions 66 to 70 and 93 in `02 .../teach/decisions.md`.
- The round 2 option code: `02 .../versions/v2-r2-demos/hero-options.ts`. Clips: `02 .../demo/hero/clips/`.
- The approved hero with its passes: `02 .../demo/c02/clips/hero-after-d.mp4` and `hero-after-p.mp4`.
- The hitch measurement: `02 .../tools/v2-hitch.mjs`, before 7 programs compiled after the loader, after 0.

## What stayed behind

The hall, the stone, the dust, the burst and the other sections, the hero's tilt toward the pointer, the 120 Hz rest rate (at rest the page draws every other frame, from the same `resting` test) and the loader. The demo keeps the hero's copy, palette and type, and the watch from `procedural-watch`.

## What changed on the way into the skill

- The pass clock counts the page's own seconds (`dt`) instead of `performance.now()` since the pass started, so the demo's Slow motion and a stepped recording clock slow it with everything else. The timing is the same at real speed.
- Outside a pass the intensity is set to 0 rather than left at `sin(π)`, which is 1.2e-16.
- The demo turns the watch by drag or wheel instead of a scroll path, so "still" there means no input for 300 ms and the eased camera within 0.02° of where the input left it. The page tested the eased scroll against the scroll (0.01 vh).
- The demo's hero is a three-quarter view (yaw −22°, pitch −12°, 16° lens) rather than the page's face-on close-up, because face-on the peak washes the whole dial at once and the travel over the bezel is harder to see.
- X-ray, the plan seen from above, the frame readout, the first-try switch and `?nowarm` exist only in the demo.

## Tested on a new page

The transfer test (a fresh agent, the remix prompt, with and without the skill) has not been run yet.
