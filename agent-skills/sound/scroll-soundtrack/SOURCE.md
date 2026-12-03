# Where Scroll Soundtrack came from

**Page:** Chronos · Frozen in Time, a landing page for a hand-wound skeleton watch caught at the instant it came apart. Three.js hero, dark ember palette, Marcellus and Manrope. The page is about one second held still, so silence had a job too.
**Build:** `04 Frozen in Time Astra (Claude polish)`, Claude's polish of Astra's a06, in Sam's Chronos project folder.
**Code at:** git tag `final` in that build (the sound is unchanged since `c08c`), files `src/v2/sound.ts` (the engine, the switch, the offline render), `src/v2/sound.css` (the switch), `src/v2/main.ts` (`soundFrame`, the state it builds each frame, and the `setupSound` call), `tools/c-sound.mjs` (records a take and renders its sound from the page's log), `tools/c-sound-render.mjs` (renders a saved log again) and `tools/c-sound-switch.mjs` (clicks the switch for real in headless Chrome). The first soundtrack, written on a timeline: `02 Frozen in Time (Claude final)/tools/v2-sound.mjs` and `v2-sound-hook.mjs`.
**Approved:** 2 December 2026, review page round 19 (`picks19`), no notes, after Sam's call on round 18: "I want you to combine movement plus moments."
**Extracted:** 2 December 2026.
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 23 Nov (build 02) | The demo video gets a soundtrack, "a little mysterious, fits frozen in time": the watch ticking, a swell into the burst, glass, a pad that changes chord at each chapter, the ticking back at the end. Synthesized offline on the take's cues | Sam (the brief), Claude (the score) | Sam |
| 2 Dec, c08 | Sam: "do you think if we can add a nice sound to match the scrolling effect? What do you think?" Three directions described before building, Movement, Air and Moments, with the two catches up front: a browser needs a click first, and the review page played clips muted. Sam: "Yes, build them." | Sam (the ask), Claude (the three directions) | Sam |
| c08 | One engine for all three, driven by a stream of states, the Sound switch in the header, a recorder that renders each option from the page's own log of one take. Round 18 plays with sound | Claude | Claude |
| c08 | Re-balanced by numbers after the first render, and Movement ticks softly at every whole watch in view, since the page says they stay alive after the burst | Claude | Sam, round 18 |
| Round 18 | "I want you to combine movement plus moments." | Sam | Sam |
| c08b | Both together. With both on, the beat ducks to 40 percent under each accent and comes back over 1.6 s. Re-rendered from the round 18 logs, so the picture is the same take | Claude | Sam, round 19 (`picks19`) |
| c08c | The combined sound becomes the page's sound. The switch shows without anything in the link, still off until pressed. Air is removed, `?sound=off` takes the switch away for comparing | Claude | Sam (the approval) |

## Wrong turns worth teaching

- **The first soundtrack only fit one video.** The 23 November score was written on the take's cue times (when the burst happened, when each chapter arrived), so it could never follow a visitor's own scroll. The page's engine takes states instead of times, and that is what lets it play live and render any take.
- **Too quiet, and uneven.** The first render had Movement at −37 LUFS with its ticks peaking at −19 dBFS, Air at −28, and Moments with a loud glass break but bells and shimmers you could barely hear. A half-second envelope of each soundtrack showed the shape before anyone listened. The re-balance put Movement and Moments near −30 with clear peaks near −8, and the combined mix at about −28 LUFS (measured again for this skill: −28.4 LUFS, true peak −7.3 dBFS).
- **Silent where the story says alive.** The first end take had Movement silent for the whole collection. The page's own story says the second is frozen but every whole watch stays alive, so the editions tick softly and the last watch clearly.
- **Two good sounds can still fight.** "Played straight on top of each other the bells and the ticks fight" (journal, c08b). Layering needed a rule for who steps back. The demo's Ducking switch plays the layers stacked.
- **The live check clicked nothing.** The first run of `tools/c-sound-switch.mjs` missed the switch because the loader was still fading out over the header.

## Where the before and after live

- Journal entries in the build's `teach/journal.md`: "Options · c08, sound that follows the scroll" and "Fix · c08b, Movement and Moments together". `teach/session-log.md` sections c08 and c08b, `teach/decisions.md` rows 177 to 183.
- Clips with sound, in `02 Frozen in Time (Claude final)/demo/c08/clips/`: `sound-combined-d.mp4` (the approved one), `sound-movement-d.mp4` (round 19's Before, Movement alone), `sound-air-d.mp4`, `sound-moments-d.mp4`, and the opening and end takes per option (`open-*.mp4`, `end-*.mp4`) with their logged states (`open-log.json`, `end-log.json`).
- Review archives: `02 .../demo/review/round18/` (with Sam's chat text as `picks18.json`) and `round19/`.

## What stayed behind

The watch, the 3D hall and everything that moves on screen. The Air option (a room tone that opened up while scrolling, the one costume that used scroll speed), removed from the code once round 19 was approved. The `?sound=movement` and `?sound=moments` switches that play one layer alone. The bell when the loader lands (880 Hz), kept in the routing but with no loader in the demo to ring it. The review page copy that plays clips with sound. The camera holds (`stops.ts`) that decided when a chapter had arrived.

## What changed on the way into the skill

- **Split in three.** On the page it is one `createEngine`. Here the score (grid, ducking, routing) is separate from the costume (the sounds), so another page swaps only the costume and its state builder.
- **Accents before beats.** In each update the score routes accents before it schedules beats, so a beat scheduled in the same call already steps back. On the page the order was the other way round. The one beat already handed to the audio clock stays as it was, in both.
- **No catching up.** After a gap the beat grid starts again. On the page, turning the switch back on after a while scheduled every missed tick at once, under the fade-in, which hid most of it.
- **Arrivals, jumps and the merge rule are new.** On the page an arrival was the camera coming to rest on a chapter key, and a fling never rested. A plain scroll page has no holds, so here an arrival is 0.15 s at rest inside a chapter, a move of more than 40 vh in a frame is a jump that crosses nothing, and the same accent within 90 ms plays once.
- **The second click stops the clock.** On the page it faded the master and the context kept running. Here the context is suspended 1.2 s after the fade.
- **Groups and a trim.** The room, the beat and the accents each have their own way into the mix and the hall, so a check can hear one alone. A gain after the compressor (`?mute=1`) keeps automated checks silent while the context really runs.
- **Recording.** The demo walks a scripted scroll plan on a virtual clock (`scripts/sound-take.mjs`) instead of logging a live take, and runs its page time on `document.timeline`, so `scripts/shoot.mjs --clip` can record it slowed and the picture stays on the stream's time. Chronos' way still works: `?soundlog` keeps the states in `window.__demo.log`.
- **Controls.** No Slow motion: slowing the page would slow the beat, and five a second is the point. Tour takes its place (the page scrolls itself in 12 s and rests at each chapter). The Ducking switch is the first try. The X-ray, the "Listen" line under each chapter and the callout under the switch exist only in the demo. The switch gets a focus ring (on the page it only changed colour).

## Tested on a new page

Not run yet. The transfer test (a fresh agent with the remix prompt, once with this skill and once without, the same checks on both pages) is still to do.
