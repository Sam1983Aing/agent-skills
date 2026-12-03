# Frozen Burst demo prompts

## Minimal prompt

```text
Use $frozen-burst to blow the hero product apart in slow motion, freeze it mid-air, and have it fly back together at the next section as the visitor scrolls.
```

## Recreate the demo

Use `$frozen-burst` to build **Frozen Burst** as one HTML file built from sources with this repo's `scripts/bundle-demo.mjs`, on the Calibre C.01 from `agent-skills/3d/procedural-watch/assets/` (`createStage` from `stage.js`). Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The Chronos page: near-black `#0a0605` with a soft ember pool of light, Marcellus headlines, Manrope body, DM Mono labels, the accent `#e39a5c`. Left column: "02 · The moment", the headline "The second it let go." with "let go." in the accent, the page's lede and a proof line. The watch, Midnight edition, on the right.
- It plays on its own, like a visitor scrolling: the whole watch ticks at the studio's three-quarter angle, the camera turns in, and the watch blows apart in slow motion over 4.6 s, each part along its own direction, slowed by drag, the small parts tumbling. It freezes. About 1.5 s later the camera pulls back and turns to a second copy of the watch, up and to the left, deeper in the dark. That copy starts in exactly the frozen pose and flies home as the camera comes in, whole before the camera comes to rest, then ticks again.
- A panel bottom left names the technique and its stack and holds the controls: Replay, Slow motion (everything at a quarter), X-ray (a ring at each part's home, a dashed line for its burst path, a dot where it is now, on both watches), a Scroll slider that stands in for the page's scroll, and a Next watch switch between Rewound and "Whole again, the first try". Under them the page's timecode: Running 1×, Slow motion 1/29×, Frozen 0×, Rewind −1× stepping back a second. One line of notes says what is happening.

### Implementation contract

- One spec per part (direction, travel in mm, spin axis, spin) from a seeded random with the Chronos tables, and one pose function with the drag curve `(1 - e^(-2.4 e)) / (1 - e^(-2.4))`. The burst and the rewind both call it.
- Real time drives the burst once the scroll passes the trigger. The scroll drives the camera and the rewind. Scrolled back above the trigger, the burst plays back 2.5 times faster.
- The second copy is `watch.clone()`, sharing every geometry and material. Its wheels start at the angles the hero's froze at. Each copy's quaternions are composed in code: burst turn, home rotation, tick.
- The look target leads the camera toward the next stop and the camera bends through a pulled-back point, so the rewind happens in frame.
- `window.__frozen` exists from the start with `ready: null`, then carries the take's start time, its state and a per-frame trace for the checks.
- Under `prefers-reduced-motion: reduce`, show the frozen burst at once and the next watch simply whole. 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- At the freeze every part sits at `home + dir × speed` and stays still.
- The next watch, before it moves, matches the frozen hero part for part: 0 mm and 0 rad, each in its own frame. During the rewind no part steps away from home, and it ends within 0.001 mm and 0.001 rad.
- The camera never comes within twice its near plane of any part.

## Remix prompt

```text
Use $frozen-burst on a scroll page for a running shoe: a white studio, a pale grey floor shadow, a black sans headline. Build the shoe from separate parts (outsole, midsole, insole, upper, tongue, heel counter, six lace segments) with homes in the shoe's own frame. The outsole stays put as the reference, the sole layers drop, the upper lifts, the laces fan out sideways and tumble, the big parts barely turn. In the hero the shoe bursts on real time once the camera has turned to three quarters, freezes, and at the next section (a side profile) a second copy starts in exactly that pose and assembles as you scroll in, whole before the camera rests. Keep the one spec per part, the seeded random, the drag curve, the 4.6 s burst with the squared playback curve, the 2.5 times faster playback when scrolled back, the smootherstep rewind ending before the rest, the look that leads the camera, the reduced-motion still and the checks (exact start pose, monotonic rewind, assembled end, lens clearance) exactly as the skill sets them.
```
