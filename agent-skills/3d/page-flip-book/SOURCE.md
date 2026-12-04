# Where Page-Flip Book came from

**Page:** Ferrow, cabins for wild places. A landing page for small cabins that a studio draws, builds and runs, laid out like an architect's drafting sheet over a live 3D cabin. Barlow and Barlow Condensed on cream paper, ink and one red.
**Build:** the frozen final copy, `versions/v28-final/` in the Ferrow project.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/table-book.js` (`buildBook`, `pageCanvas`, `inkEntry`, `sheetGeo` and `bend` for the bent sheet, `camAt` and the keys `K` for the camera, `frame` for the scroll), `css/table-book.css` (the 470 vh track over a fixed canvas), and `js/sections.js` (`view()`, which shows the book only in the walk and in this section's own `tour` view). The page is served at `http://localhost:8016/versions/v28-final/?p=1.84`.
**Approved:** the guestbook on the table in picks17 (3 December 2026), made the default on wide screens, and Codex round 3 on the book (the cover, the ribbon, the four hands) in picks24 (4 December 2026). Sam, on the turn: "I really love the transition to the next page." And when he picked it as a skill (picks27): "maybe the book flip for the guests, the cabin books."
**Extracted:** 4 December 2026, one of the ten Ferrow techniques Sam picked as skills.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 2 Dec | The Guests and owners cards "read as a spec sheet". Three testimonial layouts instead: One voice, Quiet wall and Cabin book (a flat guestbook open on the spruce table of the Cabin wall, the entries writing themselves line by line) | Sam (the feeling), a helper (the three) | Sam |
| 3 Dec, picks15 | The Cabin book becomes Guests and owners | helpers (options) | Sam |
| 3 Dec, r20 | On the Cabin book: "the wood texture doesn't fit the landing page". His idea: "that book sits on the main table of the Ferrow 50, in the living room by the fireplace... the page can rotate slightly to show some testimonial, and as we scroll toward the last section the camera goes outside from the living room... One continuous motion." And: "that book can sit there since the beginning inside the walkthrough" | Sam | Sam |
| 3 Dec, r20 | Built behind `?gl=table`: the book in 3D on the 50's oak table, pages drawn on canvas, one leaf turning as a bent sheet (the cloth skill's angle integration, since Meng's paper skill says a page-turning book needs its own bend rig), then the camera stands, crosses the room and leaves by the front door to the last call's frame | Sam (idea), Claude (the build, the bend) | Claude |
| 3 Dec, r20 | The book on the near side of the table, in front of a chair, because the runner down the middle is set end to end. Phones keep the Cabin book | Claude | Claude |
| 3 Dec, picks17 | The guestbook on the table approved and made the default on wide screens (`?gl=book` brings the Cabin book back) | Sam (idea), Claude (build) | Sam |
| 3 Dec | "I really love the transition to the next page." (his notes for Codex round 3, `CODEX-BRIEF-3.md` in the project) | Sam | |
| 3 Dec, Codex round 3 | Sam's notes on the book: a darker wood table "so the cloth stops blending", the headline rule, more detail on the cover, the ribbon and the pages, and "the writing feels too perfect, too clean... make each testimonial feel a little different but visible". Codex gave each guest their own hand, pen and margin, Ines's crossed-out "two", Noor's "even" over a caret, show-through, thumb wear, a cup ring, headbands, worn corners and a satin ribbon. "The original bent-sheet geometry and scroll timing still turn the page" | Sam (the list), Claude (the brief), Codex (the work) | Sam (picks24, 4 Dec) |
| 4 Dec, picks27 | "Maybe the book flip for the guests, the cabin books." The four hands were offered as a skill of their own and skipped | Sam | Sam |

## Wrong turns worth teaching

- **A flat book first.** The Cabin book was a DOM picture of a book on a wood texture, and the texture was what Sam didn't like. The fix wasn't a better texture. It was to take his story literally: the book was always on that table, so put it there.
- **Blank pages.** The first 3D pages faced down. The triangles were wound the wrong way, so the left page showed nothing and the right page showed the back of the leaf, mirrored. The skill's leaf geometry keeps the winding from the fix.
- **No texture at all.** A comment at the end of a one-line statement swallowed the `uv.push` after it, so the fixed pages had no texture coordinates. It was the second time the same trap hit the project.
- **A dashed line across the pages.** The book wasn't in the depth pass that the contact shadow and the lens read, so the runner's hem under it was shaded over the pages and the blur took the table's depth for the book's.
- **Too clean.** One tidy hand on every page read as printed. Per-letter wander, tilt and pressure, a crossed-out word and an insertion made the pages look written. The skill keeps those touches in one hand.
- **A recording that missed.** The guestbook grows the page by about 3,400 px once it mounts, so scroll targets read before that landed on the first spread. Read positions after the track exists.
- **There was no rigid first try.** The bend was right on the first build. The demo's Rigid board and Hinge and bulge are the two usual shortcuts, built for comparison, not Ferrow's history.

## Where the before and after live

- Ferrow's `teach/journal.md`: "r20 · Seed · Sam's idea: the guestbook on the 50's living room table", "r20 · Technique · The guestbook on the table, and one camera from the page to the front view", "r21 · Direction · picks17", and "3 December 2026 · Ferrow 50 porch, guestbook and desk" (Codex round 3). `teach/decisions.md`, the 3 December rows about the guestbook.
- The build notes: `demo/gl2/NOTES.md`. Codex's report: `codex/REPORT-3.md`, with before and after stills in `teach/shots/v25-before-codex-r3/r3/desktop/` (`6-book-read`, `7-book-turn`, `8-book-spread`) and `teach/shots/codex-r3/`.
- Clips: `demo/r3/clips/book-before.mp4` and `book-after.mp4` (Codex round 3, the turn at about 10 s). Stills of the table guestbook as the default: `teach/shots/r21/`.
- Versions: the Cabin book is `versions/v19-r20-fixes/`, the table behind its switch `versions/v20-r21-table-opt/`, the table as the default `versions/v21-r21-table-default/`, before Codex round 3 `versions/v25-before-codex-r3/`.

## What stayed behind

The cabin and its room (the stove, the sofa, the runner with its carafe, glasses, fruit bowl and candles), the walk through the 50 where the book first lies unnoticed, the camera's exit across the room, through the front door, down the porch steps and round to the last call's frame, the lens (depth of field focused on the page, then the room, then the cabin), the four hands (Kalam, Patrick Hand, Edu SA Beginner and Caveat), the section's Ink headline entrance, and the phone's Cabin book.

## What changed on the way into the skill

- **One leaf became any number.** Ferrow turned one leaf over a fixed page. The skill gives every leaf a rest height in a stack (0.7 mm, then 0.22 mm a leaf) and climbs it from one slot to the other as it turns, so four, twelve or forty leaves turn in either direction without fighting.
- **The bend became its own function.** `leafProfile(theta, width, out, { mode })` is the old `bend` without the geometry, so it can be checked alone. The modes `rigid` and `bulge` exist for the demo's comparison.
- **The scroll became a reader.** Ferrow's one window on a 470 vh track (the turn from 0.15 to 0.36 of the section's progress) became rests and turns per leaf, with Ferrow's measured pace (about 0.75 of a screen of rest and a screen per turn), a first leaf that turns by itself, and `scrollFor` for checks and recordings.
- **The camera reads.** Ferrow's Hermite keys through the room became `cameraAt`: a seat at the table with Ferrow's 35 degrees and 30 degree lens, a drift from the left page to the right during each rest, a pan from page to page on a phone, and a pull back at the end instead of the walk out of the door.
- **One hand, real show-through.** Edu SA Beginner, Ferrow's pencil hand, writes every note, with each guest's own ink and pen. Ferrow's show-through was stand-in words in a system hand. The skill mirrors the real writing from the other side of the leaf. Sketches, stamps and the bookplate are new for the demo, in Ferrow's drafting style.
- **The writer reports its layout.** `writeEntry` returns the font size, the line count, the furthest right a line reaches and the signature's foot, so a check can prove every note fits.
- **The table.** Ferrow's final table is walnut planks under a flax runner (Codex round 3, at Sam's ask). The demo lays the book on pale oak with no runner, mid-toned so the cream pages and the green cloth both stay apart from it. The spine and the ribbon's tail were lowered to rest on a table at height 0 (Ferrow's book lay 1.5 mm up, on the runner), and the ribbon lost its loose threads and its own shadow strip.
- **A shadow.** Every mesh of Ferrow's book had `castShadow` off. In the demo the turning leaf casts onto the pages and the table, and the flat ones don't.
- **three.js r160 to r180.** The book's code ran on r180 unchanged.

## Tested on a new page

4 December 2026. Two fresh agents got the same brief for a different page (Saltmarsh Sailing School's logbook on a teak chart table, navy, chalk and signal orange, Caveat for the hand, five leaves), one with this skill and one without. The same probe measured both.

- **With the skill:** 11 of 11. The leaf kept its length through the turn (0.00% off), its free edge trailed a rigid board by 21.7 degrees at mid-turn, it landed flat, it followed the scroll both ways, and the camera's target stayed on the open book at all six positions while it read each spread left to right.
- **Without:** 10 of 11, and a decent page. Its bend matched to the decimal, which says the remix prompt carried the bend on its own, since it gives the formula and its numbers. What the skill added is the reading camera: without it, the target rose with the turning leaf, to 0.55 of its height, so at every turn the camera looked into the air and the spread dropped down the screen (3 of 6 positions on the book).
- **What the agent with the skill had to work out alone,** now in the skill: Ferrow's colours, fonts and stamp sizes were hard-coded in the modules (now a theme with Ferrow's values as defaults), a scroll weight without Lenis (now `follow`), and keeping the heading and the controls clear as well as a panel (now `fitClear` with a list of rectangles). The notes are in `teach/transfer-test/ferrow/page-flip-book/notes.md` in the skills repo.
