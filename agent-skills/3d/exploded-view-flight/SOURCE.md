# Where Exploded View Flight came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js, a dark marble hall, Ember palette, Marcellus and Manrope. Chapter 05, the anatomy, opens the watch into its layers.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder.
**Code at:** git tag `final` in that build (the flight itself arrived at tag `c02`). Files `src/v2/story.ts` (`anatomy()`, `ANATOMY_LABELS`, the `caseback` and `study` keys), `src/v2/rig.ts` (`mapScroll`, `sampleKeys`, `applyCamera`, `rewrap`, the `calm` flag), `src/v2/study.ts` (the whole-stack frame, `DIR`), `src/v2/stage.ts` (`explodeStudy`, `layerAt`), `src/v2/main.ts` (`placeLabel`, the anatomy labels, the explode ramp, the copy going out in `hud()`), and the explode steps in the watch, `src/watch/index.ts` (`STUDY`, `STUDY_PART`).
**Approved:** 2 December 2026, review page round 11 (doc `picks11`), approved as it stands. The copy going out during the flight followed in round 14, the straight move out in round 13 (Sam: "one continuous and premium motion").
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| v2 round 5, 20 Nov | The first exploded view: the opened watch from behind and below, the bracelet left on as the last layer behind the back. "The angle, we don't see the full layering of the components." | Claude (the view), Sam (the problem) | |
| Round 6, 20 Nov | Three framings demoed behind `?study=`: Profile Row (the axis across the screen at 52 degrees, each layer its own ellipse), Tower, Orbit. In all three the bracelet drops out of the frame. "I love implode, let's take it. Then Profile Row." | Sam (the problem), Claude (the three) | Sam |
| Round 10, 21 Nov | The camera spun more than two full turns into the anatomy (a yaw set at boot, never wrapped). "It's kind of dizzy." Wrapped again, and the study seen from the back's side | Sam, Claude (the cause) | Sam |
| 21 Nov | "The bracelet goes through everything, sliding down, so it doesn't feel clean." The opening in two steps: the bracelet leaves first, across the axis, then the layers lift | Sam (the note), Claude (the two steps) | Sam |
| c01, 2 Dec | Two judges found the pallet fork and balance labels on the same bridge: both pivots sat under the balance cock. Their dots moved to visible points by hand | the judges, Claude (the anchors) | Claude |
| c02, 2 Dec | "Maybe we can enter the exploded view from the back and then have some kind of text telling what each element is... the camera can go through the back and side and see all the components of the watch and exit from the sapphire crystal." Seven keys, a stop per layer, round the left of the stack, a name and a line at each stop | Sam (the path), Claude (the stops and texts) | Sam, approved round 11 |
| c02 | The mainplate stop read as a grey bar. The camera moved 30 degrees behind the plate | Claude | Claude |
| c02 | The whole stack moved to the dial's side at 34 degrees, after the first clip ended behind a lit pier | Claude (from the after clip) | Claude |
| c03, 2 Dec | "It should just go straight to the next section... not like forward, then slightly backward and then forward again." New travel keys and a `calm` flag on the whole stack | Sam (the note), Claude (the keys) | Sam, round 13 |
| c04, 2 Dec | "As we go through each element, the text is like disappeared, but we still see it. So maybe there you can just hide it, and when we reach the final element, it can appear back. Not like low opacity in between." | Sam | Sam, round 14 |

## Wrong turns worth teaching

- **One angle for the whole stack.** From behind and below, the bracelet was the biggest shape in the frame and the layers stood behind each other. The demo keeps it as the First try, measured: five of nine layers sit behind another part.
- **A disc seen edge-on is a bar.** The mainplate stop, from beside the stack, was a thin grey line. Standing 30 degrees behind the plate made it a plate. The sight line was checked on paper first: at that angle the camera stands 1.85 off the axis, outside the lugs.
- **A view that is right at its stop can put the lens somewhere odd.** Turning the whole-stack view to the dial's side at 52 degrees moved the camera out by the hall's wall, 19 units off, with a lit pier between the lens and the watch. Four other angles were shot. 34 degrees stands in the gap between two piers.
- **The camera looked back after the anatomy.** A travel key made for the older study angle (heading 95 against the new 31), and the curve took its slope at the study from the crystal close-up, so the distance overshot. New keys and `calm`.
- **Dimmed copy is still copy.** At 12 percent the headline and paragraph still competed with the labels.
- **The camera went through the glass.** In the page's first draft (v1) the camera crossed a sapphire crystal between two stops and a grey disc filled the frame. Since then the whole path is walked against the parts before every recording, which this skill's check does too.

## Where the before and after live

- Journal entries in 04's `teach/journal.md`: "Technique · the anatomy as a flight", "Lesson · a disc seen edge-on is a bar", "Fix · labels on hidden pivots", "Fix · the whole-stack view stood behind a pier", "Fix · the camera after the anatomy looked back", "Fix · the 05 copy goes out during the flight". In 02's: "Turn · The first exploded view has a layering issue", "Direction · Three ideas in one round", "Fix · Labels in one column", "Fix · The watch opens in two steps", "Fix · The camera went through the glass".
- Clips: `02 Frozen in Time (Claude final)/demo/c02/clips/anatomy-before-d.mp4` (one stop, 14 s) and `anatomy-after-d.mp4` (seven stops, 26 s), phone versions beside them. The opening in two steps: `02 .../demo/open/`.
- Stills: 04's `teach/shots/c02-anatomy/`, `c02-anatomy2/`, `c02-anatomy-gaps/` (the frames between stops), `c02-anatomy-phone/`, `c02-study-pier/`. The before of the flight is tag `c02-start` and `versions/c01b-start/`. The three study framings: `02 .../versions/v2-r6-demos/`.

## What stayed behind

The marble hall, its piers and light blades, the fog, the dust, the four editions, the enamel back, the burst and the implode, the Frozen Letters on the copy, the sound. The demo keeps the chapter's copy, palette and type, and the procedural watch from `procedural-watch`.

## What changed on the way into the skill

- **The dots are measured, not placed by hand.** At each stop the line of sight to every dot is tested against the real triangles. Measured on the page's own anchors, the barrel's pivot sat behind the mainplate at the mainplate stop, and the dial's, the hands' and the bridges' floated over open space. Those four now slide to the nearest visible point of their own layer.
- **Two names at one stop open up and down by where their dots land.** The page gave each name a fixed side, and at 1440 × 900 the plate's and the barrel's names met.
- **Flat tangents at turning points.** The page's plain Catmull-Rom let the look point swing 0.08 units past the crystal before it settled. The track zeroes a channel's tangent where it turns round (`makeTrack(keys, { flat: false })` gives the page's curve back). The camera's position never stepped back on either.
- **The caseback's words.** The page had a grand feu enamel back built in the page (`back.ts`). The skill's watch keeps the sapphire back, so the name uses the page's `?back=glass` words.
- **Autoplay, Slow motion, X-ray and the First try exist only in the demo.** On the page the visitor scrolls. The autoplay pace (1.2 s on each stop, 72 vh a second between) is the demo's own. The First try is the round 5 view, rebuilt from `02 .../versions/v2-r5c` (spread 1, the bracelet 42 mm behind the back), shifted right to clear the panel.
- **Phones.** The page pushed the watch down below its copy (`py` 0.16). The demo measures the band between its copy and its panel instead, the way Chronos `fit.ts` measured free space.
- **No hall, no fog, no lens blur.** The demo's backdrop is the page's pool of ember light in CSS.

## Tested on a new page

The transfer test has not been run yet.
