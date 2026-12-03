# Where Scroll Rests came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hall, dark ember palette, Marcellus and Manrope, Lenis smooth scroll. Its collection is four editions on one watch inside one long pinned hold, each with a short story.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder.
**Code at:** git tag `final` in that build (the rests are unchanged since tag `c04`), files `src/v2/stops.ts` (the rests), `src/v2/main.ts` (Lenis, `setupStops` with the rests list and when it is on, `stops.frame` in the loop, `stops.pause` before the page's own jumps), `src/v2/stories.ts` and `stories.css` (the story that has to appear), `src/v2/collection.ts` (the position along the four rests that the story follows). Tested on the page with `tools/c-wheel.mjs`.
**Approved:** 2 December 2026, review page round 14, approved as it stands with no notes (doc `picks14`). Sam's request: "if the user scroll too fast, the text of the color doesn't have time to appear... add a short stop. So even if they scroll fast, the text animation will appear first with the color, and then as we continue scrolling, it will appear to the next color".
**Extracted:** 2 December 2026.
**Live page:** add the link here once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| c02 | One short story per edition that dusts in as its colour sweeps across the watch. Sam: "the text on the left feels a little bit boring. Maybe we should have some text that can read toward each colour, like a story" | Sam | Sam (decision 152) |
| 2 Dec, during c04 | "if the user scroll too fast, the text of the color doesn't have time to appear. So make sure here maybe to add a short stop." | Sam | |
| c04 | A rest per edition: a scroll down is caught 10 vh before each one, glided on with Lenis with input locked, and held until that edition's story has been up 1.5 s (1.9 s on the first). Once per visit, only going down, never for the page's own jumps. Tested with real wheel events: a continuous fast wheel holds about two seconds on each edition and then carries on | Sam (a short stop), Claude (lock, glide, release on the story) | Sam (decision 162) |
| Round 14 | Approved with the colour switch, the hands and the loader, no notes | | Sam |

## Wrong turns worth teaching

The journal records no wrong turn in the rests themselves. The first version shipped and Sam approved it without notes. What is worth teaching sits around it:

- **The first try was no rest at all.** The stories came in c02 and each one takes about two seconds to come in. Nothing on the page made anyone wait for it, so a fast wheel crossed the whole collection in about a third of a second and the middle stories never showed. The demo keeps that behind Rests: Off.
- **Only a real wheel shows it.** Chronos's own recording and still tools scroll with `scrollTo`, which the rests ignore on purpose (`?still`, `?bench`, `pause()` before the page's jumps). So the test had to send real wheel events through Chrome DevTools Protocol (`tools/c-wheel.mjs`), and the skill's check does the same.
- **Found while extracting:** the Reserve links call `lenis.scrollTo` without `force`, and a stopped Lenis ignores that, so a click during a hold does nothing until the hold ends (4.2 s at most). And the first rest's clock started at the catch, not at the story, which the 1.9 s stay covered. Both are fixed in the skill, and Chronos stays as approved.

## Where the before and after live

- Journal: the build's `teach/journal.md`, "Technique · a short stop on each edition" (c04). Session log, c04. Decisions 152 and 162 in `teach/decisions.md`.
- Before: tag `c03` (no rests), or `?stops=off` on the final page. After: tag `c04` and everything since, up to `final`.
- Clips: `02 Frozen in Time (Claude final)/demo/c04/clips/stops-before-d.mp4` ("A fast wheel blows through") and `stops-after-d.mp4` ("A fast wheel holds on each edition"), phone versions `-p`, reels `02 .../demo/c04/stops-desktop.mp4` and `stops-phone.mp4`.
- The wheel test: `04 .../tools/c-wheel.mjs`.

## What stayed behind

The watch and the 3D hall, the camera's four shots and its pans round one watch (`collection.ts`), the colour sweep across the 3D watch, the edition switch that starts the loop from any colour, the sound, the headline's Frozen Letters and the `?still` and `?bench` tools. The demo keeps the collection's copy, the four stories, the edition names and notes, the Ember palette and the Engraved type, and draws each edition as a CSS dial in its two colours, wiped across as the collection moves on.

## What changed on the way into the skill

- `stops.ts` worked in vh and was handed the collection's position each frame. The module works in px and asks a `ready(k)` callback whether rest k's content is on screen, so any page can say what it waits for.
- On Chronos the clock started once the camera was within 0.35 of a rest along the four shots. For rests 2 to 4 that is the moment the story switches, give or take 50 ms. For the first rest it was the catch itself, up to half a second before the story was on screen. The skill starts every clock on the story.
- Every duration goes through a time scale, so the demo's Slow motion stretches the glide, the stay and the cap with the story.
- The demo releases a hold before the page's own jump, so Reserve works during a hold.
- The plate's wipe runs from 5% to 90% of the way between two rests. With the wipe on the raw position, the slow end of the follow left a sliver of the last edition at the plate's edge during the hold. Staging only, the rests don't depend on it.
- X-ray, the Rests switch, Replay and `?tour` (a fast wheel the page sends itself, for previews and recordings) exist only in the demo.

## Tested on a new page

The transfer test has not been run yet.
