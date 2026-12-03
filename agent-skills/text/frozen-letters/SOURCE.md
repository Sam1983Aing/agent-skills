# Where Frozen Letters came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder.
**Code at:** git tag `c02b` in that build, files `src/v2/letters.ts`, `letters.css`, `typefx.ts` (parts 1 and 2) and `typefx.css`.
**Approved:** 2 December 2026, review page round 12. Sam: "super clean, super premium".
**Extracted:** 2 December 2026, into this repo's first skill.
**Live page:** add the link here once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| Round 4 (text demos) | Frozen Letters picked from three headline options: the letters hang scattered like the parts of the exploded watch and set into words | Claude (three options) | Sam |
| 2 Dec, after c01 | "It feels like slow motion, it fits the time topic." But once the letters set, "I feel the headline is static." | Sam | |
| c02 | A band of light crosses each headline line once its letters have set, again every 14 s | Sam (a streak or scan), Claude (light through the letters) | Sam |
| c02 | The paragraphs come in "like dust kind of animation, line by line": each letter at its own random moment out of a warm blur | Sam | Sam |
| c02b | "A little bit too much, too slow... more subtle and more clean and a little bit faster." Each line becomes one pass from left to right, a third of the blur, no tint, twice as quick | Sam (the note), Claude (the line pass) | Sam, approved round 12 |

## Wrong turns worth teaching

- **The first light was a shadow.** The band was painted into the letters with `background-clip: text`, a white core between dark shoulders. On cream letters the white barely showed, so it read as a shadow passing. A glowing copy of each glyph on top is what made it read as light.
- **The first dust was noise.** Random timing per letter shimmered up close and competed with the headline. Timing by place along the line fixed it. The demo keeps both behind the Paragraph switch.
- **The first recording lied.** Under the video tool's stepped clock, CSS transitions kept running in wall time, so the timed stills showed the copy arriving late when nothing was wrong with it.

## Where the before and after live

- Journal entries in the build's `teach/journal.md`: "Technique · a light sweep across a headline split into letters", "Technique · dust, line by line", "Fix · c02b, the copy under the headline, quicker and quieter".
- Before and after stills: the build's `teach/shots/c02b-copy/`.
- Close-up clips of the copy: `02 Frozen in Time (Claude final)/demo/c02/clips/copy-before-*.mp4` and `copy-after-*.mp4`.

## What stayed behind

The watch, the 3D hall, the dust in the air, the hourglass logo (part 3 of `typefx.ts`), the collection's stories and the theme switches. The demo keeps the hero's palette, type, copy and button so it reads as the same page.

## What changed on the way into the skill

- Every duration and delay in the demo is multiplied by `--k`, so Slow motion can stretch the whole entrance four times.
- X-ray and the Scattered switch exist only in the demo. Scattered is the c02 version, rebuilt from tag `c02`.
- The hidden starting state is added from a script in the head. On the page a loader covered the first paint, so the problem never showed there. In a plain page it does.

## Tested on a new page

2 December 2026. Two fresh agents got the same brief for a different hero (a ceramic studio, cream `#EDEAE3`, a near-black serif and terracotta), one with this skill and one without.

- **With the skill:** the approved rhythm carried over. Everything settled by about 2.5 s, then the band crossed each line. Measured mid-sweep, the band sat on the same point of the line for every letter (0 px apart on both lines), and the paragraph came in from left to right (rank correlation -0.73 early in the pass). Clean console.
- **Without:** a reasonable page, built another way (a blended gradient strip for the light, a mask sliding over each paragraph line), but strictly one step after another. The paragraph was still arriving at 4 s, which is the "too slow" of the first Chronos try.
- **What the agent had to work out alone,** now in the skill: hiding the plain headline until it is split, light on dark letters over a pale page, the button's hover clashing with the entrance transition, and measuring again when fonts arrive late.
