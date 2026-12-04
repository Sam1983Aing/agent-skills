# Where Scene Film came from

**Page:** Ferrow, cabins for wild places, a landing page for a company that designs, builds and runs cabins in four wild sites. A three.js story on an architect's drafting sheet (the cabin drafts itself, folds up, walks you through the Ferrow 50), cream paper, ink and one red, Barlow and Barlow Condensed.
**Build:** `016 Ferrow Cabin` in Sam's interactive 3D landing pages folder, three.js r160.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. The film tool is `tools/dusk-film.mjs` at the project root, with its plans in `tools/films/dusk-50.json` and `dusk-50-p.json`. The view hook is `view()` and `window.__view` in `js/sections.js`, the light and the flicker are `lightAt()` in `js/main.js`, the lens is `dof()` in `js/ssao.js` (called through `dofRun()` in `main.js`), the warm-up is near the end of `main.js` (`walk warm-up`), and the choice between film and live, the player and the no-jump start are in `js/end-options.js` (`DUSK`, `NIGHT_FILM`, `frame()`). The films are `media/dusk-50-film.mp4` and `media/dusk-50-film-p.mp4`, with their posters.
**Approved:** 3 December 2026. Sam picked our own film over the Higgsfield one on the review page (picks16), against both blind judges, then approved its lens (picks17). He accepted it as a skill on 4 December (picks27).
**Extracted:** 4 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| Nov 24 | The last call's backdrop becomes a Higgsfield night film made from a still of the 3D. Sam: "a nice 4K video... more zoomed out... a time lapse of the sky with stars... a better forest... a real-life cabin" | Sam | Sam |
| Round 16 | The film plays once, from its first frame, when the section arrives. Sam: "the video only starts when we start reaching that section and not before, so it always plays in one continuous motion" | Sam | Sam |
| Round 16, blind judges | Both judges: "the last call's night forest looks generated" | judges | |
| Round 17 | No jump at the start. Sam: "once that section locks in the video starts playing, and there's no frame shifting" | Sam | Sam |
| Dec 3, r20 | The backdrop filmed from the page's own 3D: a tool opens the page headless and draws each frame with the section renderer, from an eye, a look, a lens and the story position. 0.775 to 0.858 over ten seconds is a real sunset on our own model. The Higgsfield film stays behind `?dusk=film` | judges (the problem), Claude (how) | |
| Dec 3, r20 | Scored blind: the page from 6.83 to 7.00, the last call down, because both judges prefer the Higgsfield film's photo look. The last call becomes a straight choice between the two films on the review page | judges, Claude | Sam to pick |
| Dec 3, picks16 | Sam picks our own film over the Higgsfield one, against both judges. The session log puts it this way: the judges compare against photographs, and Sam wants the page to show his own cabin | Sam | Sam |
| Dec 3, r20 | The film gets a lens: depth of field on the cabin (the page's own DOF pass, used outdoors for the first time), bloom on the bulbs and the fire, a fine grain. Taking what the judges saw (it reads as a render) and closing that gap on the version Sam picked | judges (render look), Claude | Claude |
| Dec 3, picks17 | Sam approves the guestbook on the 50's table, the film's lens and the real footer. Wide screens get the live 3D, whose camera walks out of the cabin and lands on the film's frame. Phones keep the Cabin book and the film | Sam (the table), Claude (the lens) | Sam |
| Dec 4, picks27 | Ten Ferrow techniques become skills. This one, filming the page's own 3D, was one of Claude's five | Claude | Sam |

The journal's own line for teaching it: "if your scene is driven by one number, a film of it is just a loop over that number."

## Wrong turns worth teaching

- **The first film was generated.** A Higgsfield film made from a still of an older 3D frame. It looked good on its own, and both judges still read it as generated, because the forest and the cabin were not the page's. The fix was not a better prompt but the page's own renderer.
- **The first cut of our film read as a render.** Sharp front to back, lamps without a glow. The judges preferred the photograph. The lens took what they saw and fixed it: depth of field from the hook (it needs depth), bloom and grain from ffmpeg (they only need the picture). The lensed film was also half the size, 1.37 MB against 2.93.
- **The first phone cut hid the cabin.** On a phone the last call's words and its two choices fill the section, and a portrait cut with the whole gable in the middle put the cabin behind the cards. The second cut is a 90 degree lens from low on the path, aimed up, with the lit porch and the fire in the open band at the foot.
- **A held view jumped on its last step.** Not in the film, in the live walk next to it, but the same family: at exactly `s = 0.868` the walk's clamp landed on a keyframe boundary and picked the next segment, one frame with the lens shift cleared (60 dB of PSNR down to 21). Rendering at 0.85, 0.858 and 0.864 gave identical frames, which is how the boundary was found. The walk now stops 0.0001 short.

## Where the before and after live

- Journal entries in Ferrow's `teach/journal.md`: "Technique · Filming the page's own 3D for the last call", "Fix · The held porch view jumped on its very last step", "Direction · picks17: the guestbook on the table is the default".
- Decisions in Ferrow's `teach/decisions.md`, the rows of 3 December from "The last call's backdrop filmed from the page's own 3D" to "Our film's lens kept".
- Notes and masters: `demo/p05/dusk/NOTES.md`, the high quality masters `dusk-50-film-hq.mp4` and `dusk-50-film-p-hq.mp4` (and `-v2-hq`), clips in `demo/p05/dusk/clips/` (`dusk-before-*`, `dusk-v1-*`, `dusk-v2-*`).
- On the page: `?nfilm=v1` plays the first cut without the lens (`media/dusk-50-film-v1.mp4`), `?dusk=film` the Higgsfield film, `?dusk=night` its still.
- The clip on the skills review page: `demo/review/media/sk-film-01.mp4`.

## What stayed behind

The rest of the last call (the words, the two choices, the footer in the same screen on a wide screen), the guestbook on the table and its camera out through the door, the walk-through and its forest, the paper story, the Higgsfield film and the stills. The demo keeps the page's paper, ink and red, its type, and a small Ferrow 50 at dusk with a fire bowl and string lights, built for the demo, since the page's cabin and forest are thousands of lines of their own.

## What changed on the way into the skill

- **One tool for any page.** `tools/dusk-film.mjs` was Ferrow's: its URL, its `__frame(30, 0)` set-up, its one `dof` for the whole film. `scripts/render-film.mjs` takes any page with `window.__view` and `window.__ready`, any `--setup` expression, and keys that carry their own `dof` or any other number. It goes through the repo's `scripts/cdp.mjs` (or the copy in `scripts/lib/` when the skill travels alone).
- **The plan is shared.** The easing between keys moved into `scripts/plan.mjs`, which the page can import too. On Ferrow the live page never replayed the film's plan (the film and the live 3D showed different frames on different screens). The demo replays it to show the two side by side, frame for frame.
- **Checks built in.** The tool draws frame 0 twice and warns if the hook isn't pure, writes the poster from the encoded film, and checks the film's frame count and size against the plan with ffprobe.
- **Colour.** The film is converted and tagged BT.709, limited range. Ferrow left it to ffmpeg's defaults. On the demo's dusk scene the two came within half a level of each other.
- **The bloom scales with the film.** Sigma 20 at 1920 px wide, proportionally less on a smaller film.
- **The lens, ported to r180.** Ferrow resolved its multisampled canvas into a target, reused the occlusion pass's depth and gathered at half resolution. The demo renders into a multisampled target with a depth texture (r180 resolves both) and gathers 24 samples at full resolution, since its films are small. Same circle of confusion, same rule against sharp samples bleeding onto blurred ones. Nothing else in the mechanism changed between r160 and r180.
- **The hook fills the target's pixels.** Ferrow's sized itself from the canvas's box times the renderer's pixel ratio. The demo's reads `canvas.width` and `canvas.height`. The tool sets both, so either kind works.
- **Only in the demo:** the slow machine, the lanes, the X-ray and the replayed plan.

## Tested on a new page

4 December 2026. Two fresh agents got the same brief for a different page (Halvør Light, a lighthouse you can stay in, fog paper, slate ink and one signal orange, a lighthouse and a keeper's cottage from blue hour to night), one with this skill and one without.

- **With the skill:** a pure hook from the start (the same view twice, and after other views: 0 of 255), the live canvas exactly the hook's view on the plan (0.00 of 255 at t = 3 s), shaders warmed before anything ran, and the poster swap and film-or-live rule as the skill sets them. Then the skill's own `render-film.mjs` filmed the page from its hook: 192 frames at 2160 x 3840 in 51 s, and the film plays on the phone path. 17 of 17.
- **Without:** also a pure hook and a live canvas on the plan, built another way. But the plan's length was called `duration`, which the tool didn't read then (it would have made a 10 s film), the hook ignored the lens, and the phone poster was requested on wide screens too. 17 of 17 once films sat beside it, 16 of 17 without them (the console).
- **The first run scored 16 and 12**, mostly the probe's fault: it wanted the video on screen even when no film existed, where both pages rightly drew a still, and it read only `seconds`. Fixed in the probe, and the prompt now names the plan's fields.
- **What the agent had to work out alone,** now in the skill: the lens is for the film only, not the live canvas. Each cut is its own plan with its own `dof`. The still that stands in for a missing phone film is the portrait cut's own, not the wide view with a wider lens. Notes in `teach/transfer-test/ferrow/scene-film/notes.md`.
