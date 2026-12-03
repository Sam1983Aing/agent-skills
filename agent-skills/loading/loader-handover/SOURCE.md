# Where Loader Handover came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero built entirely in code, dark ember palette, Marcellus and Manrope.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder. The loader and handover were built earlier in `02 Frozen in Time (Claude final)` and carried over.
**Code at:** git tag `final` in that build, files `src/v2/loader.ts` (the wheels' pictures, the ring of light, the name's place), `src/v2/handoff.ts` (the swap, the landing, the dark layer and the light), `src/v2/loader-gears.json`, the loader markup in `v2.html` and its rules under "Loader" in `src/v2/style.css`, `tools/v2-loader-sprites.mjs` (renders the pictures from the live watch at the resting time), `src/v2/hero.ts` (`OPENING` and the pullback), and `boot()` in `src/v2/main.ts` (when `startHandoff` and `setupLoaderArt` run).
**Approved:** 2 December 2026, review page rounds 14 to 17: the loader's wheels and ring (round 14), the handover (round 15), the handover without the needle's shadow (round 16), the ring's long trail (round 17), all without a note. Then the c09 ring live on the page, Sam: "It looks great like that".
**Extracted:** 2 December 2026.
**Live page:** add the link here once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 20 Nov, round 2 | "And the loader is weak. I need something that connects to the pullback: the small and the long thing that shows the time, centered from the actual watch, zoomed. The rest dark, only the two things, moving like it's loading, and when it hits 100 it pulls back from the actual watch into position." Pictures of the face and hands rendered from the 3D watch at the opening framing, spun by CSS on the compositor while the watch builds | Sam (the idea), Claude (pictures from the live watch, compositor spin, same framing) | Sam |
| 20 Nov, round 5 | "When it transitions to the real watch it feels a little bit disconnected, not the same... so it doesn't feel like two sequences stitched together." The live watch now takes over in the dark while the hands still spin, under black at 78%, and the light spreads from the hands | Sam (the note), Claude (the handover in the dark) | Sam |
| 21 Nov | "Is it a real loading? It feels a little long, and the rotation is long." Timed on the page: 4.7 s of real work, then 4.1 s of staged handover. Trimmed to 2.5 s | Sam, Claude (what to cut) | Sam (picks on the review page) |
| 21 Nov | "At the beginning it's one style, then as it rotates toward the watch it changes a little. Make it one clean image." The pictures are rendered at the resting time, 10:08:37, and the real hands take over only at 90% of the landing | Sam, Claude (why and how) | Sam |
| 21 and 22 Nov | "Some slight light effect around the edges that rotates." Two rings of light on the dial's bright rings. In Safari: "sometimes only the two outlines, sometimes a big light sweep", so each ring became a canvas | Sam | Sam |
| 2 Dec, c04 | "If the gear can have some animation as well, that would add to the loader effect." The wheels turn a whole number of times per turn of the minute hand, so they land with it | Sam (the gears), Claude (the whole-number rule) | Claude, then Sam (picks14) |
| 2 Dec, c05 | "After the loader finished, the hero screen just loads. So it doesn't feel like one continuous motion." The pullback starts as the hands land, the light takes 2.2 s with a softer edge, the clocks never skip | Sam (the note), Claude (the cause and the fix) | Sam (picks15) |
| 2 Dec, c06 | "As the watch zoom out a little bit to the hero section, we see some like leftover of shadow of the needle that stays there." The hands' cut-outs follow the live hands | Sam (the note), Claude (the fix) | Sam (round 16) |
| 2 Dec, c07 and c09 | "Add longer trail. Like it feels like dust trail", approved in round 17, then on a retina screen "it feels like rough edges... the end tail of the border can like is a little bit like lighter, so it feels like as it rotates, it just slowly disappearing." One smooth line that fades out | Sam (both asks), Claude (the fixes) | Sam (picks17, then live) |

## Wrong turns worth teaching

- **The first handover was a crossfade.** The pictured hands landed, the pictured dial brightened all at once, then the pictures faded out over the 3D watch while its camera was already pulling back. For a moment two images of the watch were on screen, the hands rose and glowing in one and cream in the other. The demo keeps it behind the Handover switch: 48 to 59% of the light arrives before anything moves, and the second image reaches 14.7 of 255 over the dial while the camera moves, against 1 to 1.4 in the dark.
- **Pictures pointing at 12.** Turned by CSS, a picture keeps its reflections at every angle and the real hand doesn't, so the tone jumped when the real hand took over mid-spin. Turning the real hands' reflections with them couldn't match. Rendering the pictures at the resting time and handing over at rest did.
- **A loader image that only showed at the end.** The pictures had loaded during the build, but showing a newly loaded image needs the main thread, which the build was holding. The build now waits for the pictures to decode (1.5 s at most), and progress is a line that fills on the compositor, since a number can't count on a blocked page.
- **A cut that wasn't in the code (c05).** Nothing broke. The hero had become a close-up, so the pullback only widened the frame 1.6 times, and its ease-in-out barely moved in the first second while the light uncovered the case in 0.2 s. Screenshots taken straight from the page every 80 ms showed it. A recording had made it look like a jump in scale, because the recorder resamples frames around the loader's freezes. Measure before trusting a clip.
- **The ring's dust (c07 to c09).** Grains up to three times brighter than the line they sat on read as grit at 2x, which the 1x review clips had smoothed away.

## Where the before and after live

- Journal entries in `02 .../teach/journal.md`: "Technique · Images of the real watch for the loader", "Fix · A new image can't appear while the page is blocked", "Turn · Two sequences stitched together", "Technique · Hand over in the dark, while things move", "Fix · The loader, trimmed", "Fix · One image from the first spin to the page", "Technique · Glints that run round the dial", "Fix · The glints in Safari, and the name off the ring".
- Journal entries in `04 .../teach/journal.md`: "Technique · gears that turn in the loader and land with the hands", "Fix · c05, the loader's handover had become a cut", "Fix · c06b, Sam's round 15 notes", "Fix · c07, the ring's trail turns to dust", "Fix · c09, the ring's tail fades instead of crumbling".
- The first try: `02 .../versions/v2-r5-demos/` and `02 .../demo/handoff/clips/before-*.mp4`, the handover in the dark in `after-*.mp4`.
- c05 before and after: `02 .../demo/c05/clips/handover-before-*.mp4` and `handover-after-*.mp4`. The approved handover with the c06 cut-outs: `02 .../demo/c06/clips/handover2-d.mp4`.
- The ring: `04 .../teach/shots/c09/` (ring pictures, tail crops side by side) and `02 .../demo/c09/clips/ring2-after-retina.mp4`. Earlier loaders in `02 .../demo/loader2/`, `loader3/` and `loader-trim/`.

## What stayed behind

The rest of the page: the hall, the burst, the study, the collection, the sound, the letters. The page's build warms up every shader of every section behind the loader (the demo only has the hero). The 3000 px picture set chosen by `srcset`. The progress line's exact link to the build (on the page it fills on the compositor toward 90% and completes when the build is done, the demo does the same on the first load and fakes it on Replay).

## What changed on the way into the skill

- The pictures are rendered by [scripts/render-pictures.mjs](scripts/render-pictures.mjs) from the demo's own stage (the procedural-watch skill's watch and studio) and inlined as WebP data URLs, so the demo stays one file. The wheel shots needed two fixes the page never hit: depth-only occluders drawn first (`renderOrder = -1`), and glass and printing hidden rather than turned into depth.
- The loader's background is the page's backdrop dimmed by the same 0.22 as the face, so the swap matches outside the watch too. On the page the loader sat on plain base colour over a pool of light, a few levels apart.
- The swap is timed so the hands land 0.3 s after it. On the page the hands spun on until they reached landing range, 0.3 to about 1.4 s. The visitor sees the same thing, and the demo's timings become exact.
- After the build, every angle comes from one clock read from `performance.now()`, the spin's Web Animations adopted in the first frame. On the page the pictures stopped their CSS spin at the swap.
- On a phone the opening framing is lifted by 10% of the screen (a view offset) to clear the demo's panel, and the pictures slide with it.
- Replay, Slow motion, Hold, X-ray and the first try exist only in the demo. Hold is the page's `?loaderhold`. The first try is rebuilt from the journal (round 2 and 5), with pictures at the resting time rather than at 12.

## Tested on a new page

The transfer test has not been run yet.
