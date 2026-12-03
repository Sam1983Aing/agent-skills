# Where Procedural Watch came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope. The watch, the CHRONOS Calibre C.01, is the whole page: hero, burst, macro of the balance, exploded study, four editions.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, which was Astra's polish of the watch Claude rebuilt in `02 Frozen in Time (Claude final)`.
**Code at:** git tag `final` in that build. The watch: `src/watch/` (`index.ts`, `layout.ts`, `geo.ts`, `parts.ts`, `case.ts`, `bracelet.ts`, `dial.ts`, `movement.ts`, `finish.ts`, `env.ts`, `graining.ts`, `polish.ts`, `visibility.ts`, `visibility.json`, `local-reflections.ts`), compiled to JavaScript with the comments kept. The stage: `src/v2/main.ts` (renderer, exposure per edition, pixel rule), `src/v2/stage.ts`, `src/v2/post.ts`, `src/v2/study.ts`, `src/studio.ts`. The bake: `tools/astra-bake-contacts.mjs`.
**Approved:** the watch as a06, 25 November 2026. Sam: "the watch is really amazing, it feels like real life, very hard to tell it was made by code." Its last fixes in review rounds 13, 14 and 16 (picks13, picks14, picks16), and the build called final after c09 on 2 December: "everything is done now, I won't fix anything else."
**Extracted:** 2 December 2026, at Sam's ask: "can we make a skill just to make that watch fully in code in Three.js... one skill that reproduces a well polished watch, like the one I did."
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 19 Nov | "The watch should feel premium, like those high-end luxury brands... Every detail should feel polished. It should feel like real life, made in code. Check every part and reach at least 9 out of 10." The bar: 9 on every part against brand renders, two blind judges, the lower score counts | Sam | Sam |
| Round 0 | A studio of fixed product shots built before any new geometry, so every round is judged on the same frames. The first watch scored 5.5 there (bracelet 2.5) | Claude | Claude |
| Rounds 1 to 6 | Millimetres, an inverted Unitas 6497 layout from tooth counts, outlines as distance fields, one prism builder for every machined part, finishes drawn in the shader, a studio of HDR cards, the shadow-only key light. Then a plateau between 6 and 7.5 | Claude | Claude |
| Round 7 | "For example, a bracelet. Do you think you can mix it with another part of the watch?" The bracelet rebuilt as a chain from one measured number, 46 degrees at its first joint: 3.5 to 6 | Sam (pairs), Claude (the chain) | Sam |
| Round 8 | "Movement and caseback": plates and bridges cut as straight bars and bosses instead of melted blends | Sam (the pair), Claude | Sam |
| 25 Nov, a06 | Astra (Codex) polished it with Meng's skills: the studio reflected on finite walls, local reflections of neighbouring parts, sky visibility baked per assembly, the polish and the anisotropy fixed inside the lighting chunk | Sam (the relay), Astra | Sam |
| 2 Dec, c01 | Bracelet corners rounder than their chamfers, DLC at 11 to 13 percent, the clasp blades in each edition's metal, the crystal's sheen and lit bevel | The judges (the faults), Claude (the fixes) | Claude |
| c03, round 13 | "Some rough edges" in the close-ups, and "a little bit sharper": per-vertex tangents for the grain, 2 device pixels per CSS pixel. Sam: "much better" | Sam, Claude (the cause) | Sam |
| c04, round 14 | The hands "feel not as sharp... off compared to the rest of the material, polishing": a narrow sunk lume channel, steeper facets, mirror polish | Sam, Claude (the cause) | Sam |
| c05, round 16 | The long hand "feels like soft on the end and not like part of the needle": the ridge now follows the blade's taper and fades before the point | Sam, Claude (the cause) | Sam |
| 2 Dec | The watch, its studio and a bake that works on the skill's own files, packaged as this skill | Sam | Sam |

## The level it reached

Two fresh blind judges scored c01 against a06 from the same 18 studio stills (2880 × 1800) and 12 page frames (3840 × 2160), against luxury brand renders. The lower of the two counts (`04 .../teach/reviews/c01-blind-review.md`):

| Part | a06 | c01 |
| --- | --- | --- |
| Case | 6.5 | 6.5 |
| Crown | 7.5 | 7.5 |
| Bracelet and clasp | 5 | 5.5 |
| Dial and hands | 6.5 | 7 |
| Crystal | 6 | 6 |
| Movement | 7 | 7 |
| Caseback (the enamel back, which stayed behind) | 7 | 7 |
| Exploded study | 6 | 6 |
| Midnight | 6.5 | 7 |
| Glacier | 6 | 6.5 |
| Verde | 6.5 | 6.5 |
| Sable | 5.5 | 6 |

No part reached the bar of 9. c02 to c09 (sharper hands, the clean tip, tangents, 2x pixels, the loader) were never judged again. What the judges still named: links like keycaps and a slab clasp, a hairspring that reads as rings, spiky escape teeth, boxy pallet stones, rubies like candy, a frosted crystal in the exploded view.

## Wrong turns worth teaching

- **The crystal nobody could see.** Four rounds of "invisible" and no tweak changed anything. One flag: `premultipliedAlpha` multiplied the glass's light by its alpha a second time, about 3.5 percent. Then the second lesson: a correct crystal is invisible anyway, so the photographer's card went into the shader.
- **Melted bridges.** Smooth unions with a 1 mm blend read as cast or organic to every judge for five rounds. The blend radius is a style decision: 0.45 reads machined.
- **Tuning instead of measuring.** Six rounds of chamfer and material tweaks kept the bracelet between 2.5 and 4. One number (a 46 degree bend at the first joint) and a chain built from it took it to 6.
- **A judge's fix made it worse.** Round 5 called the inside of the clasp a black void, round 6 gave it plain steel blades, and both round 6 judges called the grey clasp its worst fault. A judge names a symptom, not a prescription.
- **Facets that were not in the mesh.** The bracelet looked cut like emeralds. The outlines were fine: the brushed grain took its direction from screen derivatives, constant per triangle. One `computeTangents` call fixed it, same triangle count.
- **The lens blur lied at macro.** Lume filling half of each index and halos on gear teeth both came from depth of field. The skill's finishing pass has none.
- **Ice blue as a metal reads slate** in a dark studio. As a lacquer it reads ice blue.
- **The demo's first try:** the studio with nothing occluding it (round 1), behind the Occlusion switch. The watch's mean luminance rises 32 percent and the movement goes flat.

## Where the before and after live

- The rebuild, rounds 0 to 8: `02 .../teach/watch/journal.md`, scorecards `02 .../teach/reviews/watch-score-1.md` to `watch-score-10.md` with the judges' notes in `watch-rounds/`, the frozen code in `02 .../versions/watch-r0/` to `watch-r8/` and `watch-final/`, before and after in `02 .../teach/shots/watch-before-after.jpg`.
- The c01 to c09 polish: `04 .../teach/journal.md` and `decisions.md` (157 tangents, 158 pixels, 165 hands, 173 tip), stills in `04 .../teach/shots/watch-c00/`, `watch-c01*`, `c03-sharp-before/`, `c03-sharp-after/`, `c04-hands/`, `c05-tip/`, the start in `04 .../versions/a06-start/`, the end in `versions/c09-final/`.
- Clips Sam approved: `02 .../demo/c03/clips/sharp-before-d.mp4` and `sharp-after-d.mp4`, `02 .../demo/c04/clips/hands-before-d.mp4` and `hands-after-d.mp4`, the anatomy flight in `02 .../demo/c02/clips/anatomy-after-d.mp4`.

## What stayed behind

The enamel caseback (`src/v2/back.ts`, the Grand Feu back the page shows, so the skill ships the sapphire display back from the module), the burst and its per-layer speeds, the anatomy flight, the colour sweep, the loader and handover, the light pass, the hall, the dust, the lens blur and the floor mirror. Most of those are skills of their own in this repo, built on this one's `stage.js`.

## What changed on the way into the skill

- The TypeScript in `src/watch/` became JavaScript with TypeScript's own compiler, comments kept, imports ending in `.js` and the JSON imported with `with { type: 'json' }`. The API of `index.js` is unchanged.
- `stage.js` is new: it gathers what the page spread over `main.ts`, `stage.ts` and `post.ts` (renderer, exposure per edition, pixel rule, studio, key light, pool of light) behind one small API. Its studio turns with the camera's yaw, which the page did per camera key instead.
- `post.js` keeps contact shading, the glow and local reflections from `src/v2/post.ts` and drops the lens blur, the blueprint mode and the particle overlay.
- The bake is split into `scripts/visibility-core.js` (the algorithm, unchanged) and `scripts/bake-visibility.mjs`, which runs it in Node when `three` is installed or in headless Chrome through this repo's `scripts/cdp.mjs`, and has a `--check` mode. On the shipped assets it reproduces `visibility.json` to the byte.
- The demo's X-ray (layers coloured and named, the stack stood upright), the turntable with the studio following it, and the Occlusion switch exist only in the demo.

## Tested on a new page

The transfer test has not been run yet.
