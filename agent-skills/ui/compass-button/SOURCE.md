# Where Compass Button came from

**Page:** Ferrow, cabins for wild places, a landing page for a company that designs, builds and runs cabins on four sites. An architect's drafting sheet on a cutting mat in Three.js, cream paper, ink and one red, Barlow and Barlow Condensed.
**Build:** `016 Ferrow Cabin`, in Sam's interactive 3D landing pages folder.
**Code at:** `versions/v28-final/` in the Ferrow project, frozen 4 December 2026, no git on purpose. `js/book-options.js` (`compass()`, wired in `mount()`), `css/book-options.css` (the "05 Compass" block), the header button in `index.html` (`<header class="top">`, `<a class="cta">`), and the button's own block and red square in `css/btn-options.css` (`.ui .ui-btn`, `.ui-sm`).
**Approved:** 2 December 2026, picks14 (review page Version 22, round `book2`). Sam picked Compass and wrote: "Maybe add a little bit more depth to it." The default header button from then on, and picked again as a skill on 4 December (picks27).
**Extracted:** 4 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 2 Dec, r16 | "For the main button in the navigation, let's have a different and unique one for that button only, provide 3 options, make it animated also." Round one: Split flap, Plotter, Key tag | Sam (the ask), Claude (three) | |
| 2 Dec, round one | The Key tag hung a leather fob on a spring: "scroll speed kicks it, it rings down in about a second, hover holds it level" (session log). The physics the compass would reuse | Claude | |
| 2 Dec, picks13 | None of the three. "Make three new ones" | | Sam |
| 2 Dec, round two | Three new families: Golden hour (an atmosphere), Compass (an instrument: a damped needle that settles on north and points into the button on hover), Ticker (type in motion) | Claude | |
| 2 Dec, picks14 | Compass picked. "Maybe add a little bit more depth to it." | Sam | Sam |
| 2 Dec | The depth: a brass medallion set half outside the button's edge, a recessed card with 24 ticks and an N, a needle that casts a shadow, a glass highlight, a plate that leans toward the pointer | Sam (more depth), Claude (how) | Sam |
| 4 Dec, picks27 | One of the ten Ferrow techniques to become skills | Sam | Sam |

## Wrong turns worth teaching

- **The first compass was flat.** A 16 px line icon in the label's colour (a ring, four marks, the red and cream needle), the same spring. It worked, and Sam picked it, but it read as one more icon in a row of buttons. The depth is what made it an object: a brass disc that sits on the button, half off its edge, at a different depth from the label. The demo's Flat switch is that first try, rebuilt from the round two clip, since no frozen version holds it.
- **A 12 px rule hid round one.** An old rule sized every svg in the header button to 12 px (`.bt .top .cta svg`). Round one's Plotter frame drew inside a 12 px box and most of its pen never showed. It was found only when round two's sky also came out as a tiny icon. The compass's card needs its own, more specific size rule for the same reason. Lesson from the journal: check each option at full size before recording it.
- **The shadow that was meant to stay put.** Ferrow's CSS put the needle's `drop-shadow` on the rotating group, with a comment saying the light is fixed so the shadow stays put. Measured in Chrome during the extraction, it doesn't: the filter works in the group's own coordinates and its offset turns with the needle. At 24 px nobody saw it. In the demo's loupe, ten times larger, it is obvious. The skill puts the shadow on a parent group that never turns.

## Where the before and after live

- Journal entries in Ferrow's `teach/journal.md`: "r16 · Direction · The header button gets its own", "r16 · Turn · The header button, round two", "r16 · Direction · Compass, with depth, and a new hero action". Decisions: "Header button round two: Golden hour, Compass, Ticker" and "Compass is the header's Book a stay, with depth".
- The flat compass, round two: `demo/book/clips/compass-d.mp4` and `compass-p.mp4` (desktop and phone), and the round's reel `demo/book/book-options-2-desktop.mp4`.
- The compass with depth has no clip of its own. It is in the top right of every later hero clip (for example `demo/hidle/clips/tide-d.mp4`) and in the candidate card `demo/review/media/sk-compass-01.mp4`. The first frozen copy with it is `versions/v15-r16-compass/`.

## What stayed behind

The five other header buttons (Split flap, Plotter, Key tag, Golden hour, Ticker, still behind `?book=` on Ferrow), the header's switch between its light look over the 3D scene and its ink look over the page, the `&bookdemo=1` clock that hovered the button for recordings, the hero and the 3D scene.

## What changed on the way into the skill

- **The shadow sits on a wrapper group** that never turns (see the wrong turns).
- **Fixed steps.** Ferrow took one integration step per frame with the frame capped at 50 ms. The skill steps at most 1/240 s at a time and caps a frame at 0.1 s, so the swing is the same at any frame rate. Measured on the demo, every swing lands where the spring's exact solution puts it, to within a frame.
- **It can rest.** Ferrow's loop ran for good, since the drift kept the target moving. The skill keeps the drift as an option (on by default, as on Ferrow) and stops asking for frames once the needle settles with the drift off.
- **Keyboard focus points it in.** On Ferrow focus filled the button red but the needle only answered the mouse.
- **Touch gets one fixed flick** (280°/s). On Ferrow a tap pointed the needle in for as long as the finger stayed down.
- **The first scroll event of a new scroll counts.** On Ferrow its speed was measured against the previous scroll, seconds earlier, and came out near zero.
- **A `hold()` call** points it in for a demo or a recording. Ferrow polled an `is-hover` class every frame.
- The demo's loupe, plot, Drift switch, Flat switch and Slow motion exist only in the demo. Its clock is the document timeline divided by the Slow motion factor, so recordings slowed with Chrome's animation playback rate stay in step.

## Tested on a new page

4 December 2026. Two fresh agents on Sonnet got the same remix prompt (Hütte, mountain huts, a steel medallion on an orange "Reserve a bunk" pill, drift off), one with this skill and one without. Measured with `teach/transfer-test/ferrow/compass-button/probe.mjs`.

- **Both pages scored 17 of 17** once two faults in the probe were fixed (its lean point sat outside a pill's rounded hit area, and it took the first turning point as the swing). Both opened at 140°, swung back −58.7, 24.6, −10.3, 4.3, one swing every 1.12 s, and stopped asking for frames at rest. The probe still fails a needle that is damped too hard (13 of 17).
- **The prompt alone carried the technique.** It hands over every number, so the page without the skill built the same spring. What the skill added is what the probe doesn't measure: the agent without it guessed a tap flick almost twice as strong (520°/s), put the lean on the other axes, and gave the needle no shadow at all.
- **Nothing in the skill changed.** A sharper test would describe the effect and leave the numbers out. Details in `teach/transfer-test/ferrow/compass-button/notes.md`.
