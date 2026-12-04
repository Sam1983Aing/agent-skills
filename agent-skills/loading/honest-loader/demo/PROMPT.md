# Honest Loader demo prompts

## Minimal prompt

```text
Use $honest-loader to give this page a boot screen that paints first, fills with real progress from the build steps and keeps moving while the 3D is built.
```

## Recreate the demo

Use `$honest-loader` to build **Honest Loader** as one standalone HTML file that opens by double-click. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The first frame is Ferrow's boot screen on the desk colour `#1b1a19`: the brand mark (three squares and a red diagonal) beside the word FERROW and "CABINS FOR WILD PLACES", all as faint hairlines, `min(500px, 80vw)` wide. Under it a 180 × 1 px bar with a red `#c8372d` fill, a 46 px light running along it every 1.7 s, and the status in Barlow Condensed capitals: "Loading the drawings 4%".
- The bar fills to 30% as the files arrive, then the page builds a procedural three.js cabin in four steps that each block the main thread: "Cutting the timber" (textures baked on canvases, 30%), "Building the cabin" (44%), "Planting the forest" (63%), "Lighting the rooms" (shader compile and the first draws, 84%). Each square of the mark brightens as the bar passes 30, 60 and 90%.
- At 100% "Ready", the mark inks: the squares fill one after another, the red diagonal draws, the word fills behind a red scan line. Then the boot screen fades onto the hero: "We design, build and run cabins in wild places." over the cabin on its plan, "wild places." in EB Garamond italic in pine green.
- Below the hero, three sites (Tallmoss, Still Water, High Larch), each with a still of the 3D cabin standing in for its film. The films wait until 3.5 s after ready and until their section is within half a screen, then load one at a time.
- A dark panel bottom right names the technique and its stack and holds the controls: Replay (reloads, so the boot starts from the first paint), Slow motion (everything four times slower), X-ray (a requestAnimationFrame light under the bar that stops dead in every step while the CSS light keeps going, and a log of how long each step blocked), and Version: Honest, Black screen (nothing until the build is done) and Frozen lines (the mark drawn by requestAnimationFrame, frozen by each step).

### Implementation contract

- The boot screen's style and script are inline in the head, before the font link, and `#boot` is the first element in the body. Prefix its classes with `b-`.
- The bar only grows. Files are counted with a `PerformanceObserver`, then each build step calls `__boot(p, name)` and waits one frame (`requestAnimationFrame`, then `setTimeout(0)`) before its work.
- The light animates `transform` only, starting mid-pass (`-0.5s`). The fill eases on `transform` for 0.6 s.
- The page under the boot screen is `visibility: hidden` until the boot screen clears, and every path clears it.
- Each step is held to a fixed length with a busy loop after its real work (0.45, 0.6, 0.65, 0.5 s) so the block shows on any machine. Say so in the panel.
- three.js r180 from unpkg through an import map, with `modulepreload` for `three.module.min.js`, `three.core.min.js` and the addon. Google Fonts by link. Nothing else remote.
- `role="progressbar"` with `aria-valuenow`. Under `prefers-reduced-motion: reduce` no light and nothing eases, but the steps are still counted. 390 px to 1440 px with no sideways scroll, Tab reaches every control with a visible focus ring, a clean console.
- `window.__demo` holds `ready`, the progress `trace`, the `steps` with their paint, frame, start and end times, `readyAt`, `done` and the `films`.

### Acceptance

- Filmed from the compositor, the boot screen is on screen inside the first blocked step, and inside every step the CSS light keeps changing position while the requestAnimationFrame light stays where it was.
- The percentage only grows, follows the four steps in order and reaches 100% only after the last one. Each step's name gets a frame before the step blocks.
- No film starts before 3.5 s after ready, only the near one starts at the top, and they never overlap. Layout shift under 0.1.

## Remix prompt

```text
Use $honest-loader on a landing page for Halden Boatworks, a yard that builds wooden rowing boats by hand. One HTML file that opens by double-click, three.js r180 from unpkg through an import map, Google Fonts by link, nothing else remote.

The hero is a clinker-built rowing boat on a slipway, built procedurally in the browser in four named steps in the yard's own words, each of which really blocks the main thread: "Steaming the planks" (bake an oak texture and a sailcloth texture pixel by pixel on canvases), "Laying the strakes" (the hull from overlapping planks), "Fitting the thwarts and oars", and "Lighting the boathouse" (renderer.compile and the first render). After each step's real work, hold the main thread with a busy loop until the step has lasted 450 ms, so the block shows on a fast machine, and say so in a small note.

Palette and type: harbour night #12181d for the boot screen, sailcloth #efe9dc for the page, tar #1b1a17 for ink, signal orange #e0632a as the one accent. IBM Plex Sans Condensed in letter-spaced capitals for labels, IBM Plex Sans for text, Fraunces italic for one accent word in the headline. Layout change: the boot lockup is a round maker's stamp, a circle with HB in the middle and "HALDEN BOATWORKS · EST. 1961" around it, centred, drawn as faint hairlines, with the bar and the status line under it. After the boot, the hero copy is centred over the boat: "Built by hand, rowed for life." Below the hero, three sections (The steam box, Planking, First launch), each with a film that is a stand-in download of 150 ms per MB (4.8, 6.1 and 5.5 MB, there are no files) loaded through the skill's film queue with a half-screen near margin, showing a still of the 3D boat until its film arrives. Space the sections so only the first is near while the page sits at the top.

The boot screen is an element with id="boot", written in the HTML as the first thing in the body, and its status shows the step name and a percentage, like "Laying the strakes 47%". Expose window.__demo = { ready, readyAt, done, films: [{ name, start, end }] } with performance.now() times: readyAt when the build finished, done once the boot screen is removed, and each film's start and end.

Keep exactly as the skill sets them: the inline style and head script before any stylesheet, the bar that only grows (files counted with a PerformanceObserver up to their share, then the steps, shares split by time), one frame per named step before it blocks, the light as a transform-only CSS animation (46 px, 1.7 s a pass, starting mid-pass), the fill eased on transform for 0.6 s, the page hidden under the boot screen until it clears, every path clearing it, films opening 3.5 s after ready and loading one at a time, modulepreload for three.js, role="progressbar", and reduced motion with no light but the count kept.
```
