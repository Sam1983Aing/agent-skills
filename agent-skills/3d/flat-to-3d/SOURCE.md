# Where From Flat to 3D came from

**Page:** Ferrow, cabins for wild places, a landing page for a made-up maker of forest cabins. An architect's drawing sheet (front elevation, long section, floor plan) folds into a corner and the Ferrow 50 builds itself between the drawings, all in Three.js code with no model files. Paper `#f4f1e9`, ink `#171615`, one red `#c8372d`, Barlow and Barlow Condensed.
**Build:** born as Three Views on 13 November 2026 (one of three new flat-to-3D techniques in Sam's Architects folder, `14 Three Views`), given the Ferrow cabin on 17 November, carried into the Higgsfield build of the page (53 frozen rounds, `three-views/frozen/v10.0-r20`) and refined in Sam's Ferrow project (`016 Ferrow Cabin`) until it was marked final.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/main.js`: `setClip` (the three fronts as `uClipMin.x`, `uClipMax.y`, `uClipMax.z`, and as three clipping planes for the ink), `FX`, `FY`, `FZ` (each front's reach), the `fronts` planes, `updateProjectors`, `makeDrawings` (the plan, elevation and section rendered from the model with the fronts parked at the cuts), `sceneAt` (the story's `f` and `m`, the trees standing up) and `CAPS` (line ~494). `js/look.js`: `makeUniforms`, `CLIP` (the discard), `TAIL` (the ink stage, the warm grey cut, the wall skin rule, the red cut line, the sweep line) and the paper's red outline. `js/draw.js`: `orthoCams`, `renderOrtho`, `paintNotes`. `js/house.js`: the parts as closed solids, `CUT_PLAN`, `CUT_SEC`, `keyPoints`.
**Approved:** the projection's clean cut on review round fourteen of the Higgsfield build (24 November 2026), the page marked final on picks25 (4 December), and the projection picked as its own skill on picks27 (4 December 2026). Sam: "the scanning with the red line on the first house... from flat to 3D using that wireframe, its own skill, or part of the three cabin maquette?"
**Extracted:** 4 December 2026.
**Live page:** the first build is published at github.com/Sam1983Aing/ferrow-3d-landing (GitHub Pages). Add the final page's link once it is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 13 Nov | "Come up with three super strong new techniques that we have not seen in those mentioned, or maybe a hybrid version, enhanced." Three Views is the hybrid: plan, elevation and section on one sheet, the sheet folds into a corner, the house appears where the drawings meet. The glass box from first-year descriptive geometry, running live | Sam (a hybrid), Claude (Three Views) | Claude, for Sam to confirm |
| 13 Nov | The projection is one growing box. Three fronts leave the drawings together, one pair of uniforms clips every house material, the shadow pass and the ink lines, and the red outline on the paper is the same box. The drawings are renders of the model: "if the drawing is a render, it can never disagree with the model" | Claude | Claude |
| 13 Nov, second pass | The black wall: when a front ran inside a wall's thickness the whole wall went black. A rule instead of a cap: a far face along the front that cut it, within 0.4 m, is drawn as the wall | the reviewing session (the note), Claude (the rule) | Claude |
| 17 Nov | "I really love the concept for Three Views and the details... I really love the concept of flat paper that then you can fold. But make a better house." The technique stays, the house becomes the Ferrow 50 forest cabin, and the trees grow out of their plan symbols as the sweep passes them | Sam (the cabin), the brief (the trees) | Sam |
| 19 Nov | Sam wanted "more 3D" for the Higgsfield video and pointed at Three Views | Sam | Sam |
| 24 Nov | "I like the assembly effect, but I noticed there's some glitches as it expands. Make sure it's clean." The cut fill turns from black to a warm grey while the fronts move, and the red line stays | Sam (the note), Claude (the fix) | Sam, round fourteen |
| 24 Nov | "Right now it's too long till it gets to the money shot." The story now opens on the standing drawings, so Projection comes right after the headline | Sam | Sam, round fifteen |
| 4 Dec | Ferrow marked final. On picks27 the projection becomes its own skill, apart from the maquette | Sam | Sam |

Worth saying on camera: Sam's note was "glitches as it expands". The fix wasn't in the projection's math, which was right. It was in what a correct section fill looks like on thin members while it moves.

## Wrong turns worth teaching

- **The black cut while moving.** A section fill that reads well on a thick wall turns into noise on a row of thin members. Every rafter, purlin and joist the fronts sliced showed a black box, and the roof edge and the floor edge flickered black and white as the cut slid along them. Now a warm grey (paper × 0.86) while the fronts move, with the red line on top, and black only in the still drawings. The demo's Cut fill switch shows both.
- **The black wall.** True and ugly: a front running lengthwise inside a wall made the whole wall black for a moment, and a proper cap would have done the same. The fix is a rule about which far faces count as the cut.
- **A shadow before the house.** Without a clipped depth material the whole house cast its shadow on the plan before it existed.
- **The ported lines, on the way into the skill.** Moved from r160 to r180, the demo's drawings came out with lines six times too thick: since r165 `LineSegments2` resets its resolution from the renderer's viewport on every draw. Ferrow's `renderOrtho` sets the resolution by hand, which r180 would overwrite.

## Where the before and after live

- Three Views' own journal (`14 Three Views/teach/journal.md` in Sam's Architects folder): "The drawings are renders of the model", "Black back faces are the poché", "Prove the alignment with numbers", "The projection is one growing box", "One material for ink, paper white and the real thing", and the second pass ("The black wall").
- The Higgsfield build's journal: "Nov 24, mid-morning", "Projection, a clean cut". Its session log, asks 48 to 50, and its decisions for 24 Nov ("Projection cut filled soft grey instead of black while the fronts move").
- Before and after the clean cut: `three-views/frozen/v8.6-media/` and `v8.7-walk/`, with clips in `three-views/demo/v87/` (`projection-desktop.mp4`, `projection-phone.mp4`).
- Ferrow's journal (`016 Ferrow Cabin/teach/journal.md`), line 6, the seed: "three red lines leave the paper. The cabin builds itself behind them, ink first, then charred larch, black steel and oak".
- The clip the skill was picked from: Ferrow's `demo/skills/clips/projection-d.mp4`.

## What stayed behind

The fold of the flat sheet into the corner (with its arc-length crease), the loader that drafts the three views, the opening camera, the Ferrow 50's 2,300 lines of parts and its interior, the room probe, the walk, golden hour and dusk, the maquette that turns to the 30 and the 80 (`quarter-turn-maquette`), Ferrow's needle-spray trees, the elevation's 6 cm silhouette pass, the second sharper plan where the camera walks, and the page under the story.

## What changed on the way into the skill

- The test is written for drawings at any angle: three dot products against the drawings' normals instead of an axis-aligned box. On Ferrow's layout it is the same box.
- A small cabin built for the demo (63 solids: a gable box, a window band, a door, a porch deck, a chimney, collars, rafter tails), with its plan, elevation and section rendered from the same solids. Its roof edge stands 2.55 m from the section's wall, close to Ferrow's 2.6 m.
- The story is in screens of scroll with Ferrow's lengths and plays once on load. Ferrow's scroll ran the fold first, and its opening then started the story on the standing drawings.
- The drawings render straight into one multisampled RGBA target each, not in tiles into single-channel textures, and their pens are 1.4 times as heavy because the demo's camera stands further back.
- The ink lines are clipped by the same patch as the solids, not by three.js clipping planes, so the X-ray can draw their inverse (the parts not yet agreed on).
- Ported from three r160 to r180: `renderer.setViewport` around every off-screen render with `LineSegments2`, and on-screen pens in CSS pixels. Nothing else changed.
- X-ray, the Cut fill switch, the Story slider and the probes in `window.__demo` exist only in the demo.

## Tested on a new page

4 December 2026. Two fresh agents (the same model on both sides) got the remix prompt for a different hero: Kova's Lounge Chair 04 on a 2.4 m drafting-film sheet, navy and signal orange, the section on the left wall and the camera at the front right. One had this skill, one didn't. Both pages were measured from their own depth through the hook the prompt asks for.

- **With the skill:** 9 of 9. No fragment outside the box at any point of the projection (0 of 10,688 px at 0.9), the chair inside the box already the finished chair (100%), the material only after the projection, and mid-sweep 100% of the pixels behind the plane finished and 98.9% ahead still ink.
- **Without:** 8 of 9, and a reasonable page. It kept the box too, because the prompt names the box test, the shadow and the lines: on the mechanism the prompt alone carried a lot. Its sweep is where it fell short. A 7 cm glow on the ink side of the plane and a sweep range not fitted to the chair left only 325 px ahead of the plane at material 0.5, and 32% of them still matched the ink. It also missed the prompt's orange for the cut line and eased nothing.
- **What the agent with the skill had to work out alone,** now in the skill: the sheets for a section on the left wall (`cornerSheet`) and a cut measured from either wall (`cutAt`), which numbers to mirror when the camera changes side, which numbers scale with the sheet and which stay in pixels, where to put the model so it shows early (`appearsAt`), and a trees' sweep long enough for every plan symbol to finish growing. The notes are in this repo's `teach/transfer-test/ferrow/flat-to-3d/notes.md`.
