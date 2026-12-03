# Where Running Hourglass came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope. Its mark is an hourglass in a bezel ring beside the name in wide capitals.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder.
**Code at:** git tag `final` in that build (the sand arrived in tag `c02` and did not change after), files `src/v2/typefx.ts` part 3 ("The mark": `setupMark`, `sand`, `markFrame`), `src/v2/typefx.css` part 3, the logo markup in `v2.html` (`.top .logo`, the same Z as `public/monogram.svg`).
**Approved:** 2 December 2026, review page round 11 (doc `picks11`, After picked on all three clips). Sam's ask that started it: "some animation on the logo".
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 21 Nov (earlier build) | The wordmark gets "more class, premium, high end": a fine engraved mark, an hourglass in a bezel, beside the name in wide capitals with a small line under it | Sam (the note), Claude (the mark, decision 102 in the earlier build) | Sam (kept it) |
| 2 Dec, after watching c01 | Among eight notes: "some animation on the logo" | Sam | |
| c02 | The hourglass drains over a minute and turns over, and hovering the logo turns it over early. When the page first shows, the bezel ring draws round once and the name's letters settle. Built as one considered version, not options, by a helper working on the type while Claude did the 3D | Sam (animate the logo), Claude (the sand) | Claude (decision 151) |
| Round 11 | Hero, anatomy and collection approved as they stand, the logo included | Claude | Sam (picks11) |

## Wrong turns worth teaching

- **None on the page, one found while measuring it.** The journal says the glass "drains honestly over a minute", and within a run it does: the top's area and the heap's area add up to the same amount at every frame. But a hover mid-run filled the top bulb again and started a fresh minute. The total still held, so nothing looked broken, yet the sand that had run jumped back up through the neck. Measuring the two volumes before and after a hover (as this skill's check does) is what showed it. The skill carries the sand on, and the demo keeps the page's version behind the Turn switch.
- **The square root is the whole trick.** Scaling the top straight with time would have emptied most of it in the first third of the minute. Scaling by the square root of the time left makes the area fall in a straight line, which is also how real sand runs.

## Where the before and after live

- Journal entries in the build's `teach/journal.md`: "Seed · the type layer, 2 Dec 2026" and "Technique · an hourglass that runs". Decision 151 in `teach/decisions.md`. The session log's c02 block ("The hourglass drains honestly...").
- Before: tag `c02-start` (the still mark). After: tag `c02`.
- Stills: the build's `teach/shots/c02-type/after-logo-intro-sand-flip.png`, the before in `before-hero.png`.
- Clips: the hero takes `02 Frozen in Time (Claude final)/demo/c02/clips/hero-before-*.mp4` and `hero-after-*.mp4`, and the close-up `02 .../demo/skills/clips/hourglass-d.mp4`.

## What stayed behind

The logo's entrance on the page (the bezel ring draws round from twelve over 2 s, the name's letters settle out of a blur one after the other, the small line opens out, and the sand starts 2.2 s later), the loader's copy of the mark, the watch, the Frozen Letters and the rest of the page. The demo keeps the hero's palette, type, copy and button so it reads as the same page, and only the sand moves.

## What changed on the way into the skill

- **Turned over mid-run, the sand carries on** (`next = 1 - from`). On the page a turn always started a full minute.
- **The sand waits during the turn.** On the page it went on running through the first half of the turn, stream and all.
- **Keyboard focus turns it too** (`:focus-visible` only). On the page only the pointer did.
- **The logo is doubled** in the demo (a 60 px mark) and a loupe draws the same glass about five times over from the same state, with an X-ray of the full shapes, the neck, the floor and the two volumes measured from the drawn paths.
- **The demo starts 38% into a run** so both bulbs show on the first screen. `?run=` sets the run in seconds and `?at=` where it starts. Every time in the demo runs on its own clock (the document timeline divided by the Slow motion factor), so Slow motion slows the sand, the grains and the turn four times.
- The skill adds the section on how honest the sand is and on adapting it to a candle, a battery and a tide mark. On the page there is only the hourglass.

## Tested on a new page

Not yet. The transfer test (a fresh agent with and without the skill, on a different mark) has not been run.
