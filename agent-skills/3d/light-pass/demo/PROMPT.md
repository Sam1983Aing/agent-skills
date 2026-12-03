# Light Pass demo prompts

## Minimal prompt

```text
Use $light-pass to run a bar of light across the 3D product whenever the visitor stops scrolling or dragging.
```

## Recreate the demo

Use `$light-pass` to build **Light Pass** as one HTML file, with the Calibre C.01 and its studio from `procedural-watch` (`assets/stage.js`) and three.js r180 from unpkg through an import map. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The Chronos hero: near-black `#0a0605` with a pool of ember light behind the watch, the eyebrow "Calibre C.01 · Frozen in time", the headline "The second / stands still." in Marcellus with the second line in `#e39a5c`, the lede in Manrope, muted `#a08d78`. A small cue under it: "Turn the watch, then hold still".
- The watch on the right at three quarters, yaw −22°, pitch −12°, a 16° lens at 12.5 units, Midnight edition. Drag or wheel turns it, with a short heavy carry after a drag.
- The visitor is at rest on load, so the first pass starts 0.6 s after the page is ready: a warm white bar crosses from the left of the lens to the right in 1.8 s, its reflection runs over the bezel's facets and the crystal, the whole watch brightens for a moment at the mirror angle, and it fades. Again every 6 s while nothing moves.
- Any drag or wheel ends a pass at once. The next one starts 0.6 s after the watch has come to rest (300 ms with no input and the eased camera arrived).
- A panel bottom left names the technique and its stack and holds Replay (a pass now), Slow motion (a quarter speed), X-ray (the bar's outline in 3D and a plan seen from above with the lens, the watch, the arc and the reflection's path) and a Light switch between "Only during a pass" and "Always there, the first try". A stats line shows the frame time, whether the light is in the scene, and the program count.

### Implementation contract

- One file. Google Fonts by link and three.js on unpkg are the only network requests. The watch builds behind a loading line painted first.
- Create the bar before the warm-up. The warm-up shows every mesh, turns culling off and draws one real frame through the stage's finishing pass with the bar and one without. After it, the program count never changes.
- The bar is `visible` only while 0 < pass < 1 (intensity 0 outside a pass, never `sin(π)`).
- The pass clock is the page's own seconds, so Slow motion slows the wait and the pass.
- Under `prefers-reduced-motion: reduce`, no passes and one still frame, with a note that says why.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.
- `window.__demo` exposes `ready`, `programsAfterWarmUp`, `state`, `log`, `freeze()`, `home()`, `sampleAt(p)`, `perf()` and `programSwap()` for the checks.

### Acceptance

- The program count after the warm-up equals the count during a pass. With `?nowarm` the first pass compiles about 15 programs on one frame.
- No pass during a 1.2 s drag, and the next one 0.6 s after rest.
- The light the bar adds moves from left to right across the watch as the pass runs.
- Between passes the frame costs what it costs with no light. "Always there" costs more.

## Remix prompt

```text
Use $light-pass on a product page for a matte black wireless speaker with a polished aluminium top ring and a glass top panel, in a cool studio: background #0b0d10, a soft blue-grey pool of light behind the product, a white sans headline "Sound, held still." and one line of copy. Build the speaker in Three.js (a cylinder with a bevelled ring and a dark glass disc on top) standing on a dark satin floor, lit by an HDR environment of a few softboxes, on orbit controls with damping. Make the bar a cool white (#eef4ff). Keep the rest detection (300 ms of quiet input and the camera arrived, then 0.6 s), the 6 s period, the 1.8 s pass, the arc in the camera's frame (75° either side, radius 0.6 × distance, raised 0.15 × radius), the bar's size from the distance (0.07 and 1.4), the intensity 70 × sin, the visibility switch, the warm-up through the real render path, the floor left out of the light and the reduced-motion still exactly as the skill sets them.
```
