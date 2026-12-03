# Where Chronograph Button came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder.
**Code at:** git tag `final` in that build (the dial arrived in tag `c02` and did not change after), files `src/v2/buttons.ts`, `src/v2/buttons.css`, and the three Reserve links in `v2.html` (`.hero .cta`, `.top__cta`, `.cta--fill`) that the script turns into pills.
**Approved:** 2 December 2026, review page round 11 (doc `picks11`, After picked on all three clips). Sam's ask that started it: "I don't like the arrow, it's super generic", "either remove it or replace it".
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 21 Nov (earlier build) | The Reserve buttons become Bezel pills, picked from the interface demos: a dark pill with a polished rim like the watch's bezel, and an arrow that slides 3 px on hover | Claude (demos) | Sam |
| 21 Nov | A glint runs slowly round the rim: "a border rotation of that light effect, super subtle" | Sam | Sam |
| 2 Dec, after watching c01 | The button's arrow is "super generic, either remove it or replace it" | Sam | |
| c02 | A small seconds dial where the arrow was. Still at rest like the page's second, one sweep on hover, a tick a second while you stay, a flyback to twelve on leaving. Built as one considered version, not options, by a helper working on the type while Claude did the 3D | Sam (remove or replace it), Claude (the dial) | Claude (decision 150) |
| Round 11 | Hero, anatomy and collection approved as they stand, the dial included | Claude | Sam (picks11) |

## Wrong turns worth teaching

- **The arrow.** It worked, it was tidy, and it said what every other button on the web says. Sam's note was not about polish but about meaning: the page sells a watch, so the icon should be a piece of one. The demo keeps the arrow behind the Icon switch.
- **Not a wrong turn, but worth saying on camera: the ticks are not on a timer.** The journal records that they run on `requestAnimationFrame` and the page clock rather than `setInterval`, so they also play in the stepped-clock recordings the review clips are made with. Counting the ticks that are due, rather than adding one per callback, is what keeps them honest after a stalled frame or a background tab.

## Where the before and after live

- Journal entries in the build's `teach/journal.md`: "Seed · the type layer, 2 Dec 2026" and "Technique · a button dial instead of an arrow". Decision 150 in `teach/decisions.md`.
- Before: tag `c02-start` (the arrow, `src/v2/buttons.ts` and `buttons.css`). After: tag `c02`.
- Stills: the build's `teach/shots/c02-type/after-cta-sweep.png` and `after-cta-tick-flyback.png`, the before in `before-hero.png`.
- Clips: the hero takes `02 Frozen in Time (Claude final)/demo/c02/clips/hero-before-*.mp4` and `hero-after-*.mp4`, and the close-up `02 .../demo/skills/clips/dial-d.mp4`.

## What stayed behind

The watch, the 3D hall, the Frozen Letters, the hourglass logo, the rim's glint (a conic-gradient arc that circles the pill every 7 s) and the top Reserve that waits until the hero has gone. The demo keeps the hero's palette, type, copy and the polished pill so it reads as the same page, with the glint off so only the dial moves.

## What changed on the way into the skill

- The demo's button is a third larger than the page's (21 px type, a 20 px dial) and a loupe shows the dial ten times over, its hand copied from the button's every frame.
- On load the demo plays the story once by itself (reach, stay 4.3 s, leave), and Replay plays it again, so it can be seen without a mouse. On the page nothing moves until a hand reaches for the button.
- Every duration in the demo is multiplied by `--k` and the ticks follow the demo's own clock (the document timeline divided by the same factor), so Slow motion stretches the whole story four times, ticks included.
- X-ray and the Arrow switch exist only in the demo. The arrow is rebuilt from tag `c02-start`, scaled with the button (4 px of travel instead of 3).
- The skill adds a section on adapting the three beats to other products. On the page there is only the watch.

## Tested on a new page

Not yet. The transfer test (a fresh agent with and without the skill, on a different product) has not been run.
