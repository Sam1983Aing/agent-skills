# Where Scroll-Reactive Light Blades came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope. Between sections the camera travels through a dark marble hall with blades of light down both sides.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder. The blades started in the earlier build, `02 Frozen in Time (Claude final)`.
**Code at:** git tag `final` in 04, files `src/v2/gallery.ts` (the blades, their shaders and the scroll signal in `update`), `src/v2/hall-light.ts` (the hall's grid of blades and the light field the stone reads), `src/v2/hall.ts` and `src/v2/stone.ts` (the piers and the stone the blades light). The three options are at commit `a209d69` (c06).
**Approved:** 2 December 2026, review page round 15 (picks15). Sam: "I like current. This is premium, but I think just decrease the intensity a little bit, maybe by 25%." Current at 75% approved in round 16 (picks16). The clip: `02 .../demo/c06/clips/final-d.mp4`.
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 19 Nov | Night Gallery picked from three travel demos: the camera travels through a gallery with blades of light between sections | Claude (three options) | Sam |
| 19 Nov | His note on the gallery: the blades felt unfinished, with hard tops and bottoms. Each blade becomes a plane with a core inside a halo, fades at both ends, turns to face the lens | Sam (the note), Claude (the fade) | Sam |
| 2 Dec, c01 | The blades follow Meng To's `webgl-laser`: a white-hot core, a warm halo, smoke drifting up. The judges had said the blades light nothing, so the stone takes their light | Claude (Meng's repo), the judges (the faults) | Claude |
| 2 Dec, c06 | "The vertical line is very nice. I love it. Feels premium... It feels static, even though we have a nice concept. Maybe the light make it more alive, make it more like it reacts to movement or the angle... make the light a little bit more reactive to our scrolling experience." Three options from one signal: Breath, Current, Glint | Sam (more reactive), Claude (the three) | |
| 2 Dec, round 15 | "I like current. This is premium, but I think just decrease the intensity a little bit, maybe by 25%." | | Sam (picks15) |
| 2 Dec, c06b | Current at 75% is the default, Breath and Glint removed, `?blades=off` keeps the static blades for comparing. Round 16 approved as it stands | Sam | Sam (picks16) |

The three options, all fed by the same three numbers: **Breath** (the blades brighten, the halo widens and the smoke streams with the scroll), **Current** (pulses of light run up each tube in step with the scroll, slowly at rest) and **Glint** (each tube catches the light at the camera's eye level, so a highlight slides along the blades as the camera rises and falls).

## Wrong turns worth teaching

- **Blades with hard ends.** The first gallery's blades stopped abruptly top and bottom and read as unfinished. Fading both ends and turning each halo to face the lens made them read as light.
- **A neon tube in clean air.** a06's halo was a smooth fall-off, so each beam read as a clean neon tube. The core, halo and drifting smoke from `webgl-laser` gave it air.
- **Light that knew nothing about the page.** Breath and smoke on a slow clock, "static, even though we have a nice concept". The fix was not more animation but a signal from the scroll.
- **Three options that looked the same.** The first recording of Breath, Current and Glint had the effects too quiet for blades out of focus behind the watch, and half the take on close-ups with no blade in frame. Turned up until they read at review size, recorded where the blades are, then Sam took his pick down 25%.

## Where the before and after live

- Journal entries in `04 .../teach/journal.md`: "Options · c06, the light blades that answer the scroll" and "Fix · c06b, Sam's round 15 notes". In `02 .../teach/journal.md`: "Direction · Night Gallery, with only the section in focus" and "Technique · Blades of light that fade".
- Decisions 134, 171 to 174 in `04 .../teach/decisions.md`. The session log's "c06 · the blades, and round 15's notes".
- Clips in `02 .../demo/c06/clips/`: `now-d.mp4` (the static blades), `breath-d.mp4`, `current-d.mp4`, `glint-d.mp4` and `final-d.mp4` (Current at 75%), each with a phone version.
- On the page: `?blades=off` brings back the static blades.

## What stayed behind

The hall itself: the Nero Marquina marble drawn in world space, the mirrored floor, the smoke volumes beside each pier (`air.ts`), the fog that closes behind each section, the lens blur that keeps the blades soft behind the watch, the camera path tested against every pier. Breath and Glint. The demo keeps the copy, palette and type, the watch from `procedural-watch`, and a plain dark stone that takes the blades' light.

## What changed on the way into the skill

- The module takes a list of blade positions instead of the hall's grid, and the tube's seed comes from a per-vertex attribute rather than from rebuilding the grid in the shader. Same seed, any layout.
- The response and the X-ray tint are uniforms (`current`, `xray`), so the demo's first-try switch is instant. The page compiled the response in or out with `?blades=off`. Measured in the demo, the two cost the same.
- The shaders' time runs on the page's own clock instead of `performance.now()`, so Slow motion and a stepped recording clock drive the pulses too.
- The demo's hall is narrower (10.5 units, 6.2 on phones) and shorter (11 rows, 6.4 apart), and the camera arcs round the watch on its plinth instead of travelling between stations, so a few blades stand apart behind the watch in every frame. No lens blur, no mirror floor.
- The scene background is opaque in the demo. The page drew the hall over its own sky.

## Tested on a new page

The transfer test (a fresh agent, the remix prompt, with and without the skill) has not been run yet.
