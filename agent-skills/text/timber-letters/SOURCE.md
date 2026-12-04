# Where Timber Letters came from

**Page:** Ferrow, cabins for wild places, a landing page for a company that designs, builds and runs cabins on four sites. An architect's drafting sheet on a cutting mat in Three.js, cream paper, ink and one red, Barlow and Barlow Condensed. Near the end of the story the maquette turns to a fourth sheet, a stand of trees with "One way of building." printed on the left and the three cabins down the right.
**Build:** `016 Ferrow Cabin`, in Sam's interactive 3D landing pages folder.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/title3d-options.js`: the module header (Sam's words), `COMBO` and `SPEC` (the finishes in metres), `loopsOf()` (the edge walk), `smooth()`, `area()`, `inPoly()`, `larch()`, `build()` and `one()` (trace, extrude, materials, contact shadow). `js/cabins.js`: `floorSheet('forest')` around line 600, where the title's draw function and box become `TITLE3D` and the names `NAMES3D` instead of being painted, and `buildPaper()` around line 717, where `T3.build()` hangs the letters off the forest sheet's own mesh. Live: `http://localhost:8016/versions/v28-final/?p=0.68` (`?tdepth=pick21` the first pick, `?tdepth=now` the flat print).
**Approved:** 3 December 2026. First as picks21 (review page Version 31): "Let's try relief for the text One way of building, and apply timber to Ferrow 30, Ferrow 50, Ferrow 80." Then the swap the same day, approved in chat (round `tswap`, clip `pick22-d.mp4`): "since the text is so small, it's hard to read. On One way of building add the third option, and for the three models use option one." Picked as a skill on 4 December (picks27), one of Claude's five candidates ("traced timber letters").
**Extracted:** 4 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 3 Dec, r23 | Looking at the forest sheet: "is there a way to add some depth into the letters, so One way of building feels like it has some height to it, instead of lying flat on the map? Just that title." | Sam | |
| 3 Dec, r23 | Three options behind `?tdepth=`: Card (black card, 6 cm on letters about 1.8 m tall), Relief (the paper pushed up, ink on the faces that look up), Timber (larch blocks 20 cm thick). All traced from the sheet's own canvas text, no font files, each in a blurred contact shadow because the sun's shadow box does not reach that corner for most of the story | Claude (the three, the tracing) | |
| 3 Dec, picks21 | Relief for the title, timber for the three cabin names, traced at four times the resolution since they are small, 7 cm on half-metre letters. Checked at the same frame rate as before | Sam (the mix) | Sam |
| 3 Dec, after picks21 | "since the text is so small, it's hard to read." The title becomes timber, the names thin black card (2.2 cm) | Sam (the swap) | Sam, in chat (`tswap`) |
| 4 Dec, picks27 | "Traced timber letters" offered as a skill among twelve candidates, and picked | Claude | Sam |

## Wrong turns worth teaching

- **The first pick was hard to read.** Relief kept the title low and the names in timber put grain and deep walls on letters half a metre tall. From the low camera of the story the small words blurred into blocks. Swapping the finishes (the big word in the heavy finish, the small words in the thin one) fixed it with no new code. The demo keeps the first pick behind Finish, First pick.
- **One title, 38 draw calls.** Found while extracting: `ExtrudeGeometry` gives every letter its own two material groups, so the title and the names cost 86 draw calls on Ferrow. Reordering the vertices by material makes it two per block.
- **The first alignment probe blamed the letters for the camera.** On the demo the camera drifts slowly after the entrance. The probe read the traced outlines after taking the photograph and found the letters 4 px off. The photograph shows the frame of the read before it: read first, then photograph, and the error is 0.5 px.

## Where the before and after live

- Journal entries in Ferrow's `teach/journal.md`: "2026-12-03 · r23 · Seed · Two option rounds: the sheet's title with height, the headline at rest", "r23 · Direction · picks21" and "r23 · Direction · The sheet: timber title, card names". Decisions in `teach/decisions.md` (3 December, two rows, and the skills row of 4 December). The asks in `teach/session-log.md` ("r23, a run of asks" and "r23, picks21").
- Stills: `teach/shots/r23/relief-title-timber-names.jpg` (and `-low`), `teach/shots/r23/timber-title-card-names.jpg` (and `-story`).
- Clips: `demo/tdepth/clips/now-d.mp4` (the flat print, the before), `card-d.mp4`, `relief-d.mp4`, `timber-d.mp4` (the three options), `pick21-d.mp4` (the first pick), `pick22-d.mp4` (the approved pair).
- The frozen copy before the first pick: `versions/v23-r23-options/`.

## What stayed behind

The sheet itself (a canvas texture on a paper mesh that grows out of the corner and folds with the maquette), the trees and the plan symbols on it, the three cabins, the turn of the maquette, the sun through the evening and the story's scroll. The letters appear between story positions 0.655 and 0.695. The demo keeps the sheet's copy, palette, type and layout, the rows of plans and the low warm light, so it reads as the same page.

## What changed on the way into the skill

- **Metres became em.** Every depth, bevel and blur is a fraction of the traced text's font size (Ferrow's title was 1.69 m per em on the sheet), so the numbers carry to a 58 px phone title as they do to a 155 px sheet title.
- **A route from HTML.** Ferrow traced its own canvas draw function and never had HTML to match. `runsFromDom()` reads each word's place and baseline from the layout (a zero-size inline-block marker, `offsetLeft` and `offsetTop`, which ignore transforms) with the computed font, letter spacing, kerning and text transform. The draw-function route is still there for text that lives in a canvas.
- **The contact shadow's blur** comes from `shadowBlur` on text painted off the canvas instead of `ctx.filter`, which older Safari ignores.
- **Two draw calls per block** instead of two per letter (the regroup above).
- **Three.js r160 to r180:** nothing the module uses changed (`Shape`, `Path`, `ExtrudeGeometry` with `bevelOffset`, `CanvasTexture`, `MeshStandardMaterial`). The code ran as it was.
- **The demo's sheet is HTML in 3D** (`CSS3DRenderer`) instead of a canvas texture, so the HTML text can be shown under the letters at any camera angle. It adds the sun's shadow on a `ShadowMaterial` (Ferrow had only the contact shadow in that corner), a camera that lifts from square on to 42° with the sun dropping to 22° on load, a trace density switch, and the X-ray with the traced outlines and the canvas they came from.
- The larch canvas is drawn once and shared, and the timber names in the first pick keep the title's grain scale, as on Ferrow.

## Tested on a new page

4 December 2026. Two fresh agents got the same brief for a different hero (Hewn & Set, a stonemason: "Cut from / one stone." in Cormorant Garamond 500 as limestone blocks, three product names in charcoal card, a flat page with the camera square on), one with this skill and one without. Both pages were measured with `teach/transfer-test/ferrow/timber-letters/probe.mjs`.

- **Both scored 9 of 9.** Right outsides and holes for every word, the depths, bevels and contact shadows asked for, and the traced outlines within 0.25 to 0.71 px of the browser's own text at 1440 px and again after a resize to 390 px. The remix prompt names the method and every number, so the prompt alone carried what the probe measures. The agent without the skill rebuilt the trace from that description and got it right.
- **Where they differed was the look,** which the probe does not measure. With the skill: long soft sun shadows, pale tops and light grey walls, the headline clearly stone blocks. Without: softer and lower in contrast, the blocks close to the paper's tone.
- **What the agent with the skill had to work out alone,** now in the skill: a finish other than timber (`plain()`), the fill a pale block on pale paper needs (step 7), the block's text when a `<br>` drops the space (`traced.text`), and loading each exact family before tracing. From the agent without it: a gotcha and a test for a serif's hairlines thinner than twice the bevel (`bevelThatFits`).
- Next time the remix prompt should leave the method out, so the test can show what the skill itself carries. Notes in `teach/transfer-test/ferrow/timber-letters/notes.md`.
