# Where Ink Tide and Wind came from

**Page:** Ferrow, cabins for wild places, a landing page for a company that designs, builds and runs cabins on four sites. An architect's drafting sheet on a cutting mat in Three.js, cream paper, ink and one red, Barlow and Barlow Condensed, "wild places." in EB Garamond italic.
**Build:** `016 Ferrow Cabin`, in Sam's interactive 3D landing pages folder.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/hh-options.js`: the module header (Sam's words for every hero headline round), `IDLE` and `idleOne()` (the tide and the wind, around line 620), the `inkset` option with `inkSplit()`, `inkLayout()` and `press()` (the two weights), `clones()` and `cloneLayout()` (the accent's letter copies), `measure()`. `css/hh-options.css`: `.hh-lt`, `.hh-lc` and the Ink set block at the end. The hero markup in `index.html` (`<section class="hero">`, the h1 in three `.ln` lines).
**Approved:** 3 December 2026, picks21 (review page Version 31). Sam: "I like ink tide, and let's apply wind to wild places." The default from then on (`?hidle=now` brings back the still headline), and picked again as a skill on 4 December (picks27).
**Extracted:** 4 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 27 Nov, r12 | Sam's own sketch for the headline: an outlined architect's face for "design", a bolder "build", "a different font that feels nature" for "wild places." | Sam | Sam |
| 30 Nov, r13 | "wild places." in EB Garamond italic, picked from a sheet of five serifs | Claude (the sheet) | Sam |
| 3 Dec, picks19 | Ink set: the first two lines in the section titles' condensed capitals, each word pressed in light first, then the heavy ink takes. "wild places." kept as it was | Claude (three one-voice headlines, after reading "five type voices in seven words") | Sam |
| 3 Dec, r23 | "I love the new headline. If the user stares at the hero, it feels too static. Three options for a subtle animation on the headline so it always creates motion?" Wind, Ink tide and Survey, behind `?hidle=` | Sam (the ask), Claude (three) | |
| 3 Dec, picks21 | "I like ink tide, and let's apply wind to wild places." The two together became the default | Sam (the mix) | Sam |
| 4 Dec, picks27 | One of the ten Ferrow techniques to become skills | Sam | Sam |

## Wrong turns worth teaching

- **Still was the first version.** Ink set lands and then stops, and a reader who stays on the hero sees a poster. Sam named the feeling ("too static"), not a fix, and the three answers came from three different places: the accent (Wind), the type itself (Ink tide), the drawing around it (Survey, a red dimension line drawn under one line at a time).
- **One option wasn't the answer.** Sam took two of the three and put them on different parts of the headline. Tide and Wind work together because they never compete for the same letters and never share a rhythm: 7 s against 4.83 s.
- **The idle reuses the entrance.** Ink set's press already stacked the light weight under the heavy one, so the tide costs no new layer: for a moment it plays the press's last beat backwards. Worth saying on camera: look at what the entrance already built before adding an idle.

## Where the before and after live

- Journal entries in Ferrow's `teach/journal.md`: "r23 · Seed · Two option rounds: the sheet's title with height, the headline at rest" and "r23 · Direction · picks21", and the headline rounds before them (r12, r13). Decisions: "The headline at rest: Ink tide on the capitals with Wind on wild places, the default (`?hidle=now`)".
- Clips in `demo/hidle/clips/`: `now-d.mp4` (the still headline), `tide-d.mp4`, `wind-d.mp4`, `survey-d.mp4` and the phone versions, the round's reel `demo/hidle/hidle-options-desktop.mp4`.
- The frozen copy from before the pick: `versions/v23-r23-options/`.

## What stayed behind

Ink set's entrance (the press, the eyebrow's square and site markers, the sub line and buttons that wait for the words), Survey, the other headline options (Drawn, Setting out, Fold up, Settle, One serif), the quiet scroll hint and the 3D sheet behind the hero.

## What changed on the way into the skill

- **Lines come from layout.** Ferrow's three lines were fixed spans in the markup. The skill groups words into lines by `offsetTop`, so a headline that wraps differently on a phone still gets one band per visual line.
- **Baselines are measured.** Ferrow put each copy of "wild places." at `top: 0`, which happened to line up at its line height (measured live: 0 px off). The skill measures both baselines and shifts the copy until they meet.
- **Its own clock.** Ferrow read the hero's page clock (a GSAP timeline live, a frame counter for recordings). The demo uses the document timeline divided by its Slow motion factor, and starts the idle 0.8 s after its fade instead of 3.4 s after an entrance.
- **Masks are written only when they change.** On Ferrow another module wrote the same masks every frame, so this one had to as well.
- **The light copy is hidden between passes by the tide itself.** On Ferrow the entrance's press set it back to transparent every frame.
- The demo's Idle switch, X-ray and Slow motion exist only in the demo.

## Tested on a new page

4 December 2026. Two fresh agents on Sonnet got the same remix prompt (Vinya Alta, a terraced vineyard, Oswald 600 over 300, the accent in Cormorant Garamond italic), one with this skill and one without. Measured with `teach/transfer-test/ferrow/ink-tide/probe.mjs`, which photographs the capitals for 15 s and finds the band in the pixels.

- **With the skill: 15 of 15.** It used the skill's code unchanged. One band per line, 0.51 em either side of its centre, line 2 0.49 s behind line 1, a pass every 7.00 s. The wind swings ±1.95°, one sway every 4.83 s, 0.45 rad per letter. Its first score (10 of 14) came from two faults in the probe, not the page: Oswald's tall text boxes let each line's strip take in the swaying accent, and its light letters reach a hair outside the heavy ones.
- **Without: 12 of 15.** The prompt alone carried the tide: from the numbers it built its own per-letter crossfade, and it passed every tide check. It did not carry the wind: it read "1.5 ± 0.5 degrees" as a lean that breathes between 1° and 2° and never swings through upright. The remix prompt now says so plainly.
- **Nothing in the skill changed.** Details in `teach/transfer-test/ferrow/ink-tide/notes.md`.
