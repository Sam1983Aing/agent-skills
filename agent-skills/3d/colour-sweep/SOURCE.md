# Where Colour Sweep came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope. Chapter 06, the collection, shows its four editions.
**Build:** first built in `02 Frozen in Time (Claude final)` on 21 November 2026, carried unchanged in its mechanism into `04 Frozen in Time Astra (Claude polish)`, the final page, in Sam's Chronos project folder.
**Code at:** git tag `final` in 04, files `src/v2/collection.ts` (`buildSolo`: the patch, the culling, `BEATS`, `SWEEP`, `REACH`), `src/v2/main.ts` (calls `buildSolo` before the warm-up, `solo.camera()` before the camera is placed, `solo.frame()` after the page has decided which watches to draw, one exposure factor of 1.05 at the collection), `src/v2/stage.ts` (the four full copies at one point), `src/v2/stories.ts` (the copy follows the sweep's position) and `src/v2/stops.ts` (a short stop on each edition).
**Approved:** 21 November 2026, picked as "One watch" on the 02 review page, the Verde and Sable framing approved on 22 November, and the collection with its stories approved as it stands in round 11 on the 04 review page, 2 December 2026. Sam: "From the first colour to the second is good, I love the transition, it feels clean."
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 20 Nov | Three collection demos (Staggered Depth, Turntable, Fanned Deck). Sam picked Turntable: the four editions on a ring the scroll turns | Sam (less stiff, more depth), Claude (the three) | Sam |
| 20 Nov | "When it rotates it feels a little mechanical, it stops too abruptly... so it feels like it's gliding smoothly to the next one." Each step spread over its stretch of scroll with smootherstep and followed in time. The pans kept this easing | Sam | Sam |
| 21 Nov | With a screenshot of the turntable: "Have one watch. Do some panning on each front part of the watch, same watch, but as you pan three times it changes the colour at the same time. The exact same position for the watch. Find a way, maybe opacity, and it just changes the colour as the camera moves." | Sam | |
| 21 Nov | A wipe instead of opacity: each edition's shaders discard behind a plane that moves with the pan, a seam of light on the incoming side, the copy and the names following the same position | Claude | Sam ("One watch" picked on the review page) |
| 21 Nov | The first version drew both editions whole during a sweep. Each part is now drawn only in the edition it shows, and only the parts the seam crosses twice | Claude | Claude |
| 21 Nov | "The third feels a little weak because the main part is out of focus. If you focus on something, make sure we see it well, and on the fourth as well." Verde became the whole case at three-quarters, Sable the profile with the whole bracelet loop, and the sweeps took the new pans | Sam (the note), Claude (the framing) | Sam, 22 Nov |
| 2 Dec, c02 | "The text on the left feels a little bit boring, maybe some text that can read toward each colour, like a story." Four stories that follow the sweep: out once it starts, in once the seam is past the middle | Sam | Sam, round 11 |
| 2 Dec, c04 | "If the user scroll too fast, the text of the color doesn't have time to appear." A short stop on each edition. Then the loop starts from the edition picked in the hero | Sam | Sam |

Worth saying on camera, from the session log: "maybe opacity" was Sam's starting point and the answer was a wipe. The person directing describes the feeling, and the build finds the technique that delivers it without the side effects.

## Wrong turns worth teaching

- **Opacity.** Fading one opaque watch into another shows both through each other at half strength, the movement shows through the case, and see-through metal sorts badly. The wipe keeps both solid. The demo's Crossfade switch rebuilds the opacity version so the difference can be seen and measured (38% of pixels clearly one edition, against 99.9%).
- **Two whole watches drawn through each other.** The first wipe drew both editions whole, each throwing half away: frames twice as heavy, 24 ms against 10 to 12 on a busy machine. Culling per part brought the whole collection to 13.9 ms against the turntable's 13.0 (`tools/v2-ab.mjs`). It meant the collection could no longer be baked into one mesh per material, which was fine with only one or two copies on screen.
- **A detail of a part is not a subject.** The first Verde rest sat on six o'clock with the dial cut off at the top, and Sable on the bracelet with the head cut off. Each rest now frames one whole thing, measured first (the head is about 2.4 units tall, the loop 3.7).
- **A patch on top of a patch.** three caches programs by `customProgramCacheKey`, so the wipe needed its own key on top of each finish's, or the program without the wipe came back.

## Where the before and after live

- 02 journal (`teach/journal.md`): "Direction · Turntable, then make it glide", "Turn · Have one watch (the collection, again)", "Technique · A colour change that is a wipe, not a fade", "Fix · Drawing two watches through each other doubled the cost", "Fix · Verde and Sable, one whole subject each". 02 session log, asks 31 and 37.
- 04 journal: "Technique · stories that follow the sweep", "Technique · a short stop on each edition", "Technique · the colour switch, and the loop that starts from it". 04 decisions 152, 154, 162 and 164.
- Versions in 02: the turntable in `versions/v2-r6/`, the first one-watch collection in `versions/v2-r7/`, before and after the Verde and Sable fix in `versions/v2-r12/` and `versions/v2-r13/`.
- Clips in 02's `demo/`: the turntable options in `collection/`, the first one-watch reel in `solo/`, the Verde and Sable fix in `col34/`, the collection before and after its stories in `c02/clips/collection-before-d.mp4` and `collection-after-d.mp4`. Stills of the editions after c04 in 04's `teach/shots/c04-pick-d/` and `c04-verde-d/`.

## What stayed behind

The Night Hall and its fog closing just behind the collection (so the last watch can't read as a fifth one), the lens blur and its focus range per rest, the shadow box widened to 5.6 units for the collection, the edition switch in the hero and the loop that starts from it, the stops that hold the scroll on each rest, the sound cue on each edition, the dust animation of the stories. The demo keeps the palette, the type, the four stories and the edition names so it reads as the same chapter.

## What changed on the way into the skill

- The demo runs on its own clock (a pan of 2.4 s, rests of 2.6 s), not on the scroll, so the mechanism shows on the first screen. It loops, so a fourth pan takes the camera from the profile back to the bezel. The page had three pans and no direction for a fourth, so that one comes from `sweepDirection()`, the camera's own travel.
- Culling uses each part's world box, and a sphere round its pivot once the part has turned. The page used one bounding sphere per part, measured once, which could miss a hand after it had turned for a while.
- The wipe is a module (`assets/colour-sweep.js`) with the seam's colour, width and glow, the reach and the guard as options. On the page they were constants in `collection.ts`.
- The stories fade from JavaScript, timed on the same f, instead of the page's dust animation in CSS, so they keep time with Slow motion and a stepped clock. The old story fades out by f 0.28 rather than starting to leave there.
- X-ray, Slow motion, Next edition and the Crossfade switch exist only in the demo.
- Reduced motion: the page let the pan track the scroll directly. The demo, with no scroll, cuts to the next rest.

## Tested on a new page

Not yet. The transfer test (a fresh agent, the remix prompt, with and without the skill) has not been run.
