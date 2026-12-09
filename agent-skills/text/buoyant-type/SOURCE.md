# Where Buoyant Type came from

**Page:** Pelagic Lab, Buoyant Type. A one-screen Neuform hero: the word BUOYANT floats half under the water of a lab wave flume, seen through the glass, with a striped spar buoy beside it and one button, Send a swell.
**Build:** v8, `PELAGIC LAB - Buoyant Type v8.html` in the Neuform UIs folder, filed by Sam into `Week 11 - November 30/`.
**Code at:** no git in that folder, so the page is pinned by size and hash: 127,468 bytes, sha256 starting `c120b788b8d73327`. Its TypeScript sources are in `teach/pelagic-lab/source/v8-ts/` (`waveFlumePhysics.ts`, `buoyantGlyphs.ts`, `flumeOpticalShader.ts`, `hydroFlumeAudio.ts`, `main.ts`) with `v8-shell.html`. The mechanism is `WaveFlumeSimulation.stepBuoyantRigidBodies` and `launchInteractiveRogueSwell`.
**Approved:** 9 December 2026, review page round 3 (v8). Sam: "Good. Let's create a skill for that kind of effect."
**Extracted:** 9 December 2026
**Live page:** add the link once the page is published

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| before 3 Dec | Showcase 25 of the 80 Gemini-made pieces in `tactile-social-20`, "waterline aquarium type": a Vite and TypeScript project with the wave field, the strips, the optical shader and the spar already there | Gemini | Sam, who loved the concept |
| 3 Dec | v1, a faithful port to one HTML file. On a phone the word was missing | Sam | Sam |
| 3 Dec | v2, one polish pass with the MengTo skills: god rays, Fresnel and glitter, creased normals, retina sizing, the entrance from the tank floor, the dock cut down to one sentence and one button | Sam asked, Claude chose the skills | Claude, Sam on the review page |
| 9 Dec | "Okay, how would you rate out of 10?" v1 scored 4, v2 7 | Sam | Claude with a blind judge |
| 9 Dec | "Yes, get it to 8". v3 to v7: no specular under water, optical spacing, orange from the line down, no sideways refraction, the glide-back, the floor seam. The blind judges plateaued at 7 to 7.5 | Sam set the bar, Claude the fixes | Claude, stopped at the plateau |
| 9 Dec | v8: "remove top left, top right. We don't need it. And for the button send a swell, make it a little bit more like powerful. Right now, it feels just a little wave, so just make it like big wave, so everything is moving." The wave train, higher tilt caps, the spar cap and the soft ceiling | Sam | Sam asked, Claude shaped it |
| 9 Dec | "Good. Let's create a skill for that kind of effect." | Sam | Sam |

## Wrong turns worth teaching

- **The swell that felt like a ripple.** v7's single crest (0.52 and 0.22 on its cosine and sine terms) gave a peak energy of 0.62 in the check, and the letters heeled about 12° on average. Sam: "it feels just a little wave". The wave train in v8 doubles the lead crest and adds a follower, and the energy reaches 1.07. Both are in the demo: the Swell switch flips between them.
- **The word that vanished on a phone.** The camera backed off to about 54 units for a portrait aspect, past a far plane of 45. Found in the very first port, and it is in Gemini's original too.
- **God rays as haze.** Following the god-ray skill literally gave a light field that changed with depth, so every view ray averaged several shafts. A flume's waves run the width of the tank, so the light they focus makes sheets parallel to the glass.
- **Copy that broke physics.** "Every letter weighs half as much as the water it pushes aside" is false (Archimedes). The density line replaced it.
- **Pale glass letters, a ghost word, sliding halves.** Three underwater faults the blind judges kept finding, all fixed by being more physical rather than more decorated.

## Where the before and after live

- Journal: `teach/pelagic-lab/journal.md` in Neuform UIs, with the session log and the decisions table next to it.
- Stills: `teach/pelagic-lab/shots/` (01 the v1 port, 02 the missing word on a phone, 09 v8 without the top bar, 10 the big swell sequence, 11 v7 before).
- Clips and the review page: `demo/pelagic-lab/` in Neuform UIs, and the review page's round 3 (v8) and round 4 (this skill).
- Every version: v1 to v7 in the Neuform root, v8 in `Week 11 - November 30/`.

## What stayed behind

The Neuform dock styling round the sentence and the buttons (the demo keeps a close copy so it reads as the same tank), the pointer cursor states and the page's HTML fallback text. The sound stays in the skill but is optional (`audio: false`).

## What changed on the way into the skill

- **Three.js r170 to r180.** The hull paint patches `lights_physical_fragment` and `output_fragment` through `onBeforeCompile`. Both chunks were checked in r180 before porting.
- **A factory, not a page.** `createBuoyantType(container, opts)` replaces `main.ts`. It takes the word, the dock, the buttons, a top clearance and callbacks, and returns the controls and a `debug` hook that can pause and step the tank, which the checks use.
- **Any word.** Pelagic Lab only drew B, U, O, Y, A, N, T by hand. The skill keeps those and takes a three.js `Font` for anything else, scaled to the same cap height and centred on its own box.
- **Palette and paint options.** The water column, the air, the letter paint and the stripe were hardcoded linear colours in the shaders. They are uniforms now, set from hex.
- **A floor guard for long words.** A long word backs the camera off and lifted the floor's front edge into view. The frame now keeps the floor below the bottom of the screen on wide screens too, not only in portrait.
- **Reduced motion starts flat.** The page let the idle swell settle before going still. The skill starts with flat water and every body at the line, so nothing draws until someone acts.
- **Teaching parts.** Slow motion, the X-ray overlay of the waterline the letters feel and their seven strips, and the first-try switch. The source has none of them.

## Tested on a new page

9 December 2026. Two fresh Sonnet agents got the same brief, which only names the problem: a hero for Ahoy, a sailing school on Lake Geneva, where the word AHOY floats half under in a glass tank and a Send a wave button rocks it "like real floating objects, not an animation", in navy and sail yellow on lake blue. One had this skill, the other nothing. Neither could open a browser. Both pages were then measured by the same probe through a `window.__tank` hook the brief asked for, at 1440 × 900, 390 × 844 and under reduced motion (`teach/transfer-test/buoyant-type/` in this repo, not published).

| | With the skill | Without |
| --- | --- | --- |
| Probe | 27 of 27 pass | 20 of 27 |
| At rest | each letter 50% under | 49 to 51% under |
| A swell lifts | 15 to 36% of a letter's height | 7 to 13% |
| A swell heels | 12° to 28° | 5° to 7° |
| Tilt follows the water under it | correlation 0.96 to 0.98, 350 ms behind | 0.42 |
| Ready after load | 1.7 to 1.9 s | 7 s, from a fallback timer |
| Time to write it | under a minute | seven and a half minutes |

The page without the skill got a lot right: nine columns of real buoyancy, half under at rest, a paint split that follows the live water, a calm settle, the keyboard, a clean console, and its own glass box. Its swell was the fault Sam named on v7, a wave too small to move anything, and its letters' tilt barely follows the water. Its underwater halves also look as dry as the top halves, with no tint or bend from the water.

The agent with the skill copied `assets/flume/` unchanged, loaded three.js's helvetiker bold because AHOY has an H, and set the palette and paint. Nothing in the skill had to change for it.
