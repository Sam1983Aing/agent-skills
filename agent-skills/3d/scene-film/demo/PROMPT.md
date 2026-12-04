# Scene Film demo prompts

## Minimal prompt

```text
Use $scene-film to give this page's 3D a view hook, render a film of it with the skill's script, and play the film on phones in place of the live scene.
```

## Recreate the demo

Use `$scene-film` to build **Scene Film** as a three.js demo built into one standalone HTML file (sources in `demo/src/`, bundled with `scripts/bundle-demo.mjs`, three.js r180 from unpkg through an import map). Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's drafting sheet: paper `#f4f1e9`, ink `#171615`, a red `#c8372d` for the live side and the rules, Barlow for text and Barlow Condensed in spaced capitals for labels, "drawn twice." in EB Garamond italic in the forest green `#2f5a3f`. Kicker "Ferrow 50 · Blue hour to night", headline "One evening, drawn twice."
- Two 16:9 panes side by side (stacked under 760 px): **Live**, a canvas drawn every frame through the view hook, and **Film**, a video the skill's `scripts/render-film.mjs` rendered from this very page through the same hook. Each caption shows its frames a second and how many frames it missed this time round.
- The scene: a small Ferrow 50 built in code. A charred board-on-board gable with a glass front and a larch porch, a lit room seen through the glass, two lit side windows, thirteen festoon bulbs on a sag, a fire bowl with a flame, sparks and a flickering light, smoke from the flue, spruces and birches placed from a seed, a moss ground with a path, a sky from blue hour to night with stars, mist that thickens. Everything comes from the story position `s` (0 blue hour, 1 night) and the clock `T`.
- The film: 6 s at 24 fps, 144 frames, 960 x 540 drawn at 2x, H.264 crf 26, a slow push toward the cabin while `s` goes from 0 to 1. The fire lights about a third in, the bulbs come on, then the stars. It plays, holds its last frame for 1.2 s, and starts again.
- The live side reads which film frame is on screen and draws exactly that frame, so on a fast machine the two panes are the same picture, frame for frame. Under both, two lanes mark every film frame presented and every frame the live side drew, with the story's moments (Blue hour, Fire lit, Bulbs on, Stars).
- A dark panel bottom right names the technique and its stack and holds the controls: Replay, Slow motion (both sides four times slower), X-ray (the five numbers each side was drawn from, and live minus film eight times over in a corner), Machine Fast or Slow (95 ms of busy main thread every frame: the live side drops to about ten frames a second, the film keeps its 24), Film Plain or Lens (the film's own finish: depth of field from the hook, bloom and grain from ffmpeg). One line of notes for the last switch pressed.

### Implementation contract

- `window.__view(canvas, { eye, look, fov, s, T, dof })` draws any view into any 2D canvas, filling its width and height: one renderer draws into the corner of its own canvas, copied out in the same task. `window.__ready = true` once the scene is built.
- The scene is a pure function of the view: seeded at build time, every moving thing set from `s` or `T`, nothing carried from frame to frame.
- The films are rendered by the skill's own script from the demo's page (`demo/make-film.mjs`, `?film` keeps the page to the hook only) and inlined as data URLs, played from blob URLs. The poster is the film's own first frame.
- The first draw happens before the film starts (it compiles the shaders).
- `window.__demo` holds `ready`, `plan`, `viewAt(t)`, `view`, `at(t)`, `live` and `film`. URL switches `?xray=1`, `?machine=slow`, `?finish=lens`, `?slow=1`, `?pace=5`.
- Under `prefers-reduced-motion: reduce`, both panes show the same composed frame (the fire lit, the bulbs on) and nothing runs.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab with a visible focus ring, a clean console.

### Acceptance

- At sample frames, the film's frame and the hook drawn at that frame's view differ by under 2.5 of 255 on average, against far more for another frame of the same film.
- The same view drawn twice, with another in between, is identical.
- With the slow machine on, the live side draws under 14 frames a second while the film presents over 20 and drops none.

## Remix prompt

```text
Use $scene-film on the closing section of a landing page for Halvør Light, a lighthouse on a sea cliff that you can stay in. Fog paper #e8ecee, slate ink #16212b, one signal orange #e2622b, the night sea #0e1620. Oswald from Google Fonts in spaced capitals for labels, Fraunces for the headline with its last word in italic. On a wide screen the copy sits in the left third ("The light still turns. You can sleep under it.", a two-line paragraph, two buttons "Book a night" and "Ask about winter") and the scene fills a tall framed window in the right two thirds. Build the 3D in code with three.js r180 from unpkg, no models and no image files: a white lighthouse tower with a red gallery and a glass lamp room, a low keeper's cottage beside it with warm windows, the cliff edge with grass, a dark sea with moving glints, and a sky going from blue hour to night with stars. The story position s (0 blue hour, 1 night) sets the sky, the mist and how bright the windows and the lamp are. The clock T turns the lamp's beam once every 8 seconds and moves the glints. Expose window.__view(canvas, { eye, look, fov, s, T }) that draws any view into any 2D canvas, filling its width and height, as a pure function of the view, and set window.__ready = true once the scene is built. Put the film plan in a <script type="application/json" id="film-plan"> with the fields "seconds": 8, "fps": 24, "clock": 40, "ease": "inout" and "keys" (two keys, each { t, eye, look, fov, s }, for a slow push toward the cottage with s going from 0 to 1). The portrait cut gets its own plan, with its own keys, lens and dof. The live scene is a <canvas id="scene"> drawn only through window.__view, on that plan: it plays the plan's views in order, then holds the last one. The film will be rendered later with the skill's script as film.mp4 and film.jpg (1920 x 1080 at 2x, crf 26, --poster) and a portrait cut film-p.mp4 and film-p.jpg (1080 x 1920, with the lens: depth of field focused on the cottage, 8 and 6 px, and --post lens), next to the page, so the page has to work before those files exist. At 760 px wide or less, decided once at load, the portrait film plays in a <video id="film"> (muted, playsinline, fetched whole into a blob URL, once when the section is on screen, holding its last frame, its own first frame as the poster with no jump at the start) and the live scene does not run. If the film can't load, draw one still from the hook into the canvas instead. Wider than 760 px, the live scene. Expose window.__demo = { plan, viewAt(t), at(t), mode }: viewAt(t) returns the view at t seconds with T = clock + t, at(t) stops the live canvas on the view at t and resolves once it is drawn, mode is "live" or "film". Draw once before anything starts, so the shaders compile first. Under prefers-reduced-motion, one still at 6 s and nothing running. Keep the hook's contract, the frame-by-frame plan, 24 fps, T = 40 + t, the 2x render, the 760 px rule, the lens numbers and the no-jump start exactly as the skill sets them. One HTML file, 390 px to 1440 px with no sideways scroll, Tab reaches every button with a visible focus ring, a clean console.
```
