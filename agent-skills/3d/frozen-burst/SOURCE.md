# Where Frozen Burst came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. One frozen second, a Three.js hall the camera travels through, dark ember palette, Marcellus and Manrope.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder. The burst and the implode came over unchanged from `02 Frozen in Time (Claude final)`.
**Code at:** git tag `final` in that build, files `src/v2/stage.ts` (`SPEED`, `SPIN`, `OPEN`, `burstSpec`, `poseBurst`), `src/v2/implode.ts` (the rewind), `src/v2/main.ts` (`clocks()`, the `implodeFrame` call, the timecode in `hud()`), `src/v2/story.ts` and `src/v2/gallery.ts` (the burst key and the path out of it), and the per-part `burst` direction in the watch module (`src/watch/index.ts`). The first burst, four exposures of one event, is `src/burst.ts`.
**Approved:** 21 November 2026, round 6 of the v2 build (decision 90). Sam: "I love implode, let's take it."
**Extracted:** 2 December 2026.
**Live page:** add the link here once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 19 Nov, the seed | "Create that moment when we see the explosion view in slow mo, and then we continue scrolling and we go in depth inside the page." | Sam | Sam |
| 19 Nov | One event photographed four times: every piece leaves with its own velocity and spin and drag slows it, so exposures frozen at different moments agree with each other | Claude | Claude |
| 19 Nov | The burst runs on real time and the camera on scroll. Scroll back and it rewinds | Claude | Claude |
| 19 Nov, draft 5 | The burst waits until the camera has turned to three quarters, and the playback curve is squared instead of cubed | Claude, from the draft 4 reel | Claude |
| 19 and 20 Nov | Two blind scores from stills. Judge A: "the HUD says frozen while the picture doesn't". Judge B, the second time: "the watch is whole again by d09/d10" | judges | |
| 20 Nov | The bracelet opens with the burst, so the caseback stops flying into its loop. Sam: "the first exploded view has a layering issue" | Sam (spotted it), Claude (cause and fix) | Claude |
| 20 Nov | Implode. Sam, with screenshots: "Maybe do the first effect in reverse: as we scroll into that section, the pieces self-assemble to show that final state. Explode, we scroll away, then it implodes." Built next to Now behind `?implode`, with the timecode stepping back a second | Sam (idea), Claude (rewind timecode, timing) | |
| 21 Nov | "I love implode, let's take it." The switch goes and it becomes the page | Sam | Sam |

The session log puts it this way: Sam's idea fixed the story problem the judges named from the other direction. Instead of keeping the burst frozen everywhere, the next stop rewinds it.

## Wrong turns worth teaching

- **The burst happened where nobody could see it.** In draft 4 the burst started on the first scroll, while the lens was still a face-on telephoto. Everything flew straight at the camera, so nothing seemed to move, and by the time the camera swung round the parts had stopped.
- **The next watch was simply whole again.** Up to round 5 the movement chapter showed an assembled watch right after the burst. Both judges read it as the moment being undone, a cut. The demo keeps it behind the "Whole again, the first try" switch.
- **The layers tangled.** The bracelet barely moved (5 mm against the caseback's 38), so the caseback flew back into the loop and the clasp showed through it. Opening the bracelet with the burst put the layers in order.
- **The camera went through the bracelet.** The path out of the burst meant to rise over the loop but flew through its hole, "a pile of grey tiles" to the judges. It now passes beside it, more than 1.2 units from every open part, measured along the path.
- **In the skill's demo, the rewind first happened off screen.** The camera's look and position moved together, so mid-move it looked at the dark between the two stops while the parts flew home. Leading the look and pulling the camera back fixed it. The page didn't have this problem because its path was tuned by hand and the hall filled the frame.

## Where the before and after live

- Journal entries in `02 .../teach/journal.md`: "Technique · One event, four exposures", "Technique · Real time drives the burst, scroll drives the camera", "Bug · The burst happened where nobody could see it", "Fix · Out of the burst, around the bracelet", "Direction · Three ideas in one round: implode, the anatomy's angle, the gallery as a place", "Direction · Implode, Profile Row, Night Hall in marble". Decisions 7, 8, 15, 83, 87 and 90 in `teach/decisions.md`.
- The burst before and after the delay: `02 .../teach/shots/draft4/reel-desktop.mp4` (0:09 to 0:14) and `draft5/reel-desktop.mp4` (0:12 to 0:18).
- Implode next to Now: `02 .../demo/implode/` (`clips/now-d.mp4`, `clips/implode-d.mp4` and the phone takes). The bracelet fix: `02 .../demo/burst-layers/`.
- The page before Implode: `02 .../versions/v2-r5c/`. The round with the switch: `versions/v2-r6-demos/`. After: `versions/v2-r6/`.
- The clip Sam approved last with the burst and the rewind in it: `02 .../demo/c08/clips/open-now.mp4`.
- The judges' notes: `02 .../teach/reviews/v2-r5-review-judge-A.md` and `-judge-B.md`.

## What stayed behind

The hall (marble piers, blades of light, the floor), the dust that freezes with the burst, the lens blur, the four-exposure chronophotography of v1, the loose screws and jewels flung along the camera's path, the movement station's hidden dial and crystal, the hands winding ahead while you scroll, the sound, and the page's copy beyond section 02. The demo keeps the palette, the type and the moment's copy so it reads as the same page.

## What changed on the way into the skill

- **Two stops in one view.** The page's next watch hung about 19 units away, up and to the left, and the hall filled the frame on the way. The demo's next stop is 16 units away in the dark, so its camera leads the look (`lead`) and pulls back on a curve (`via`) to keep the rewind in frame.
- **The rewind starts from the whole frozen pose.** Chronos started the movement at 0.6 of the hero's travel, framed for a close-up of the balance. The demo frames both stops alike, so it uses 1.0, and `?spread=0.6` shows the page's share. That makes "starts from exactly that pose" something the check can measure: 0 mm and 0 rad.
- **The second runs back on the watch, not only on the timecode.** On the page only the timecode stepped back a second while the movement's wheels kept their own time. In the demo the next watch's wheels start at the angles the hero's froze at and turn back a second while they fly home, then tick on.
- **The timecode sits in the panel.** Sam removed it from the page later ("let's remove the timecode"). The demo keeps it because it shows the two clocks.
- **A stand-in scroll.** The page scrolls. The demo autoplays a scroll a visitor might give it, and the Scroll slider or the wheel takes over. Slow motion, X-ray and the switch exist only in the demo.
- **One watch build, two copies.** As on the page, `watch.clone()` shares every geometry and material. The demo writes each copy's quaternions itself (burst turn, home rotation, tick) instead of mixing `rotation.z` with written quaternions.

## Tested on a new page

The transfer test has not been run yet.
