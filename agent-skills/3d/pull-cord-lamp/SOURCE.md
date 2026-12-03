# Where Pull-Cord Lamp came from

**Page:** Atelier Lux, a one-screen hero for the Neuform platform. A plaster wall, LIGHT SHAPES MATTER standing out of it, a black and brass pendant and a ball chain you pull. Bellefair and Ysabeau Office, near-black plaster lit warm.
**Build:** `ATELIER LUX - Pull Cord Lamp v3.html` in Sam's Neuform UIs folder. v1 (the straight port) and v2 (the skills polish) sit beside it.
**Code at:** that folder is not a git repository, so there is no tag. The approved file is v3 as it was on 3 December 2026, 114,881 bytes, sha256 starting `aef79cbbe9326c19`. It is one HTML file built from TypeScript sources (`main.ts`, `verletCord.ts`, `typography3d.ts`, `plasterTextures.ts`, `audio.ts`, `style.css`), which were compiled to the JavaScript in `assets/lamp/` with the comments kept. The idea and most of the lamp came from a Gemini showcase: `tactile-social-20/showcases/13-verlet-pull-cord-lamp/` in Sam's Gemini folder (also not in git).
**Approved:** v3 on 3 December 2026, review round 2 on the Atelier Lux review page, with the Approve button in the chat. Sam, on the concept: "Here we really have a nice concept. I like that we can pull stuff and the light is moving."
**Extracted:** 3 December 2026, at Sam's ask: "make a skill for this component".
**Live page:** add the link once the page is published.

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| Before 3 Dec | Gemini built the pull-cord lamp as showcase 13 of the Tactile 80 lookbook: the Verlet chain with its switch detent, the swinging pendant, the plaster type and the four bulbs | Gemini | Sam (kept it) |
| 3 Dec, v1 | "I want to have this copy because I want to show it as a demo... I really like the concept." Ported to one HTML file, nothing changed | Sam | Sam |
| 3 Dec, v2 | One pass with Meng's skills: contact-hardening shadows instead of a hard black slab, brass as a true conductor, a 2048 plaster bake in a Worker, wider bevels, dust in the beam, the cord pulling itself as the entrance, a Pull tag by the acorn, a quieter row of bulbs | Sam (the pass), Claude (the changes) | Claude |
| 3 Dec, v3 | "The particles are attached to the light. When the lamp is swinging, the particles swing with the same momentum... They should be more on their own, moving like some parallax effect, and the light lights them." Then: "Top left you can remove, top right the button can be removed. Let's focus just on the component." The dust moved into the room, lit by the beam, with depth from focus. The wordmark and the Commission button went | Sam | Sam |
| 3 Dec | Approved v3, then "make a skill for this component" | Sam | Sam |

## Wrong turns worth teaching

- **Dust that rode on the lamp.** v2 built the motes in the haze cone's own space and added them as its child, so every swing carried the whole cloud. It looked like a sticker on the light. The fix moved them into the scene and handed the beam to the shader as two uniforms. The demo's "On the lamp, the first try" switch brings the old version back.
- **The first fix was too quiet.** With 900 motes spread evenly through the room, almost none sat in the narrow top of the beam, so the lamp looked dustless up close. 1800 motes and a brightness term that grows near the bulb fixed it without bunching them up.
- **The crack in SHAPES.** A dark line ran down through the G, SHAPES and MATTER in v1 and looked like broken geometry. Turning `castShadow` off letter by letter found the G's shadow falling into the gap between A and P. It was correct and drawn too hard. Soft shadows made it read as a gap.
- **An entrance nobody saw.** The self-pull was timed from load, and the first shader compile (heavier with the soft shadows) could swallow the whole dark beat. The clock now starts on the second presented frame.
- **A slow plaster bake.** The noise hash multiplied floats past 2^53: 4.7 s in Node, 0.40 s in Chrome. An integer `Math.imul` hash took Chrome to 0.30 s, and the 2048 bake moved to a Worker.

## Where the before and after live

- Neuform UIs `teach/journal.md`, `teach/session-log.md` and `teach/decisions.md`, under ATELIER LUX.
- Stills in `teach/shots/atelier-lux/`, including `dust-v2-swings-with-lamp-top-v3-stays-bottom.png` and `crack-was-the-G-shadow-left-on-right-off.png`.
- Clips in `demo/atelier-lux/clips/` (`before-d`, `after-d`, `dust-before-d`, `dust-after-d`), the review page's rounds in `demo/atelier-lux/review/round1/` and `round2/`.

## What stayed behind

The page's own copy and the review page. The capture mode and the QA hook of the Gemini showcase (`window.__triggerShowcaseActive`) became `lamp.showActive()`. The wordmark and the Commission button were already gone in v3.

## What changed on the way into the skill

- **three.js r170 to r180,** the version this repo pins. The shadow chunk is the same apart from an optional reversed depth buffer, so the patch carried over unchanged.
- **One function instead of a page.** `createPullCordLamp(container, opts)` takes the buttons, the status line and the tag as options instead of finding them by id, and returns an API (mode, pull, replay, time scale, X-ray, the first try, debug hooks).
- **The shadow patch takes its numbers.** v3 hard-coded the spotlight's near, far and cone in the GLSL. The module computes them from options.
- **Any words.** The type takes rows and an optional three.js font. v3 could only spell LIGHT SHAPES MATTER.
- **The lamp's own clock.** Physics, the self-pull, the flicker and the dust all run on seconds that Slow motion can scale and the checks can hold.
- **Teaching parts.** The X-ray (the cone, the box of air, every mote, the chain's nodes) and the first-try switch (dust in the cone and plain PCF) exist only for the demo and cost nothing when off.
