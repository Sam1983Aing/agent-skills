# Where Lift-Off came from

**Page:** Ferrow, cabins for wild places. A landing page for three timber cabins (the 30, the 50, the 80) that the studio draws, builds and runs, laid out like an architect's drafting sheet: cream paper, ink, thin red rules, Barlow and Barlow Condensed, a three.js forest and a walk-through of the Ferrow 50.
**Build:** Sam's Ferrow project, `005 LANDING PAGES - INTERACTIVE 3D/016 Ferrow Cabin`, marked final on 4 December 2026.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/cabins-options.js` (`ABX`, the `lead` in `frame`, `abxFrame`: the shade, the head's trigger, `data-lead` on the stage), `css/cabfx-options.css` (the `.abx` block: About's paper and shadow, the run's `margin-top: -100vh` and 420vh track, `.abx-shade`), `js/hl-options.js` (`inkAgain`, the head inking in again once uncovered), `js/main.js` (`landY`, where a link lands, reading `data-lead`), and the forward direction in `css/page.css` (`#page` over the fixed `#gl`). The ABX code is the same in `versions/v27-r26-approved/`.
**Approved:** 4 December 2026, picks24, all seven rounds approved with no note ("pick sent"), "About lifting off the cabins" among them. Sam, asking for it on 3 December: "This section, when it transitions, comes overlaid on top of the hero section. But when we transition to the cabins section, I don't want it to scroll one after another. I want the cabins to be fixed behind it, and 'every cabin drawn, built and run by us' just scrolls away. So that section creates the transition from the hero, but in reverse."
**Extracted:** 4 December 2026, suggested by Claude as one of ten Ferrow skills and accepted by Sam (picks27).
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 30 Nov, r13 | "When we click, it brings us to the section, but the section sits too low... there's a gap with the previous section." Links now land where a section's stage pins, measured with the stage put back in the flow (`landY`) | Sam (the note), Claude (the fix) | Sam |
| 30 Nov, r14 | Stays slides over the held plan: "two pins overlapping". Stays is pulled up with a negative margin, the first screen of its track becomes a lead, its own journey starts after the lead, and the stage says how long the lead is in `data-lead` so the link lands after it | Sam (the overlay), Claude (the pins) | Sam |
| 3 Dec, r26 | "I want the cabins to be fixed behind it, and 'every cabin drawn, built and run by us' just scrolls away... the transition from the hero, but in reverse" | Sam | |
| 3 Dec, r26 | Built as the default on wide screens: the run pulled up a screen under About (`margin-top: -100vh`, the track 320vh to 420vh), About's paper edge to edge with the page's top-edge shadow mirrored onto its lower edge, a shade on the cabins eased off as About goes, the run's progress minus the lead so the 30 still rests where it did. `?abx=now` brings back the old way | Claude (the build, reusing r14's pins) | Claude |
| 3 Dec, r26 | Trap: the cabins' head inked in while About still hid it, since an IntersectionObserver can't see occlusion. It inks in again once About's edge passes it (`inkAgain`) | Claude | Claude |
| 3 Dec, r26 | Trap: the header's Cabins link landed where the stage pins, under About. The stage says how long its reveal takes (`data-lead`) and the link lands after it | Claude | Claude |
| 4 Dec, picks24 | Approved with no note | | Sam |
| 4 Dec, picks27 | Suggested as a skill and accepted | Claude | Sam |

Session log, r26, worth saying on camera: "Sam described both changes as a reverse or a reuse of something already on the page. That is the cheapest kind of idea to build and the strongest for consistency: the page gets one way of entering a section and one way of changing a picture, used everywhere."

## Wrong turns worth teaching

- **One after another.** The page before r26 (`?abx=now`, and `versions/v26-codex-r3/`): About scrolled up and away, a strip of paper went by, and the cabins came up after it and only then pinned. Two sections in a row, nothing uncovered. The demo keeps it behind the One after another switch.
- **A title that had already played.** The cabins' head entered when an IntersectionObserver said it was on screen. Under About it was on screen, only covered, so the entrance played out where nobody could see it. The fix starts it from About's edge, and arms it again when About comes back over it, so it plays on every reveal.
- **A link that stopped under About.** The r13 rule (land where the stage pins) was right until the stage started pinning a screen before it showed. r14 had already met this with Stays and added `data-lead`. The cabins stage now says its lead too.
- **The progress that would have run early.** Not a bug that shipped, but the reason for the one line that matters: without the lead in the run's progress, the 30 would have turned into the 50 under About and the visitor would have met the 50 first.

## Where the before and after live

- Journal entries in Ferrow's `teach/journal.md`: "r26 · Turn · About lifts off the cabins, the Drawn change carries the 80 into the walk" (the reverse overlay and its two traps), "r13 · Fix · Links that land where the section was composed" (why the link needs a lead), "r14 · Technique · The plan surveyed by a scroll-driven scan, then Stays slides over it" (two pins overlapping, the first lead), "r22 · Fix · A transition needs scroll room, not only a good look".
- Decisions: "About lifts off the cabins, which wait pinned under it (the hero's overlay in reverse, `?abx=now` old)", asked for by Sam, approved by Sam in picks24.
- Clips: `demo/abx/clips/about-after.mp4` (the approved lift) and `about-before.mp4` (one after another), both from `demo/abx/record.sh about`.
- Versions: `versions/v26-codex-r3/` before, `versions/v27-r26-approved/` and `versions/v28-final/` after.

## What stayed behind

The cabins run's own content: the three photos and the Drawn change between them (its own skill, `drawn-photo-change`), the walk-through it hands over to, the 30 / 50 / 80 tabs and their phone behaviour, and the three.js maquette the photos replaced. Lenis, which smooths Ferrow's wheel scroll but has nothing to do with the lift. The Ink set's light-to-heavy letter layers, which the demo simplifies to words pressed in and a rule drawn.

## What changed on the way into the skill

- **The nav mark counts the section from its top plus the lead.** Ferrow's header marks a section by its box, and the cabins' box starts a screen early, so on the frozen page Cabins is marked from the start of the lead. Measured at 1440 × 900: Cabins marked at reveal 0.1, with About's edge at 810 px and About covering 90% of the screen.
- **A focus guard.** On the frozen page a cabins tab can take focus under About: measured mid-lift, the tab focused at top 410 px with About's edge at 540, no scroll, and hit-testing at the tab finds About. The demo scrolls to the end of the reveal when focus enters the run while it is covered.
- **The lead is written in px from the script** (`--lead`), and kept through an address-bar resize. Ferrow used `100vh` in the CSS and `innerHeight` in the script, the same on a desktop, and switched the lift off under 761 px because its cabins column doesn't pin there. The demo keeps the lift on phones.
- **The negative margin sits on the section,** not on the track inside it, where on Ferrow it collapsed through the section's top.
- **The title's entrance is simplified** (each word pressed in, the red caps a beat apart, the rule drawn), with the Ink set's timings.
- **No Lenis.** The demo scrolls natively and its links use the browser's smooth scroll.
- Demo only: a short autoplay through the lift that the first wheel, touch or key takes over (`?autoplay=0` turns it off), Slow motion (the autoplay and the title three times slower), X-ray (About's paper see-through over the pinned run, labels on the edge, the pin, the shade and the title's 45% line, a map of the scroll with the lead inside About's last screen), and the One after another switch.
- No three.js in the technique, so nothing to port from r160 to r180.

## Tested on a new page

4 December 2026. Two fresh agents got the same brief for a different page (Varde Cycles, a frame builder: a sage paper story section in one centred column lifting off a pinned blue-black run of three frames), one with this skill and one without. Both pages were measured with `teach/transfer-test/ferrow/lift-off/probe.mjs`.

- **With the skill:** 19 of 19. The title waited hidden under the story and started with the edge at 174 px against its 45% line at 175. It played again on the next reveal, and the nav marked Story at 0.3 of the reveal and Frames at 0.8.
- **Without:** 15 of 19. The lead, the progress offset, the shade, the link landing, the focus guard and the shadow all passed, because the remix prompt spells out every one of those numbers. What it got wrong is what the prompt can only name: the title's trigger was measured against the screen (45% of 900 px) instead of the title. The title sits at 60 to 209 px, so its entrance started with the title still fully covered. It only re-armed once the story covered the whole screen again, so it never played a second time. The nav switched to Frames only after the reveal, so Story stayed marked with Frames filling 80% of the screen.
- **What the agent had to work out alone:** the re-arm rule (worked out wrong), the address-bar guard, the focus guard racing the browser's scroll-into-view, and the clipped shadow. All of it was already in the skill, so nothing went back in. The agent with the skill reported no gap.
