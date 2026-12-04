# Drawn Photo Change demo prompts

## Minimal prompt

```text
Use $drawn-photo-change to replace the cross-fade between the photos in this pinned section with the Drawn change.
```

## Recreate the demo

Use `$drawn-photo-change` to build **Drawn Photo Change** as one standalone HTML file that opens by double-click, with no library and no network except Google Fonts. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's cabins run: a paper header (`#f4f1e9`, ink `#171615`, "FERROW · Cabins for wild places", "Sheet 03 · The cabins" with a red `#c8372d` square), then a pinned stage where a photo of a cabin fills the screen under a light dark shade from the left.
- On the left over the photo: a red-square kicker "The cabins", the headline "THREE SIZES." in Barlow Condensed 600 light red `#e3594b` over "One way of building." in Barlow 300, a 30 / 50 / 80 index whose current number fills a red rule, and one card per cabin (31 m² · sleeps 2, 50 m² · sleeps 4, 82 m² · sleeps 8, one sentence each).
- The scroll changes the 30 into the 50 into the 80, then into a live canvas of the 50's porch at dusk ("Inside the Ferrow 50 · 01 Porch", "Two steps up, under the roof."). Each change: the photo dims to a near-black sheet, the next picture is drawn on it in paper-white line from left to right with a warm red nib on the front, then its colour washes in through the drawing.
- Scroll room: rest 0.3 of a screen, change 0.38, rest 0.3, change 0.38, rest 0.3, change into the live canvas 0.78, rest 0.5. The picture follows the scroll with a 0.19 s ease.
- On load the 30 rests for half a second, then the change to the 50 plays on its own (1.7 s) and the scroll moves to the 50's rest. The first scroll or touch takes over.
- A paper panel bottom right names the technique and its stack and holds Replay, Slow motion (the clock plays four times slower), X-ray (the whole edge drawing, the front as a red hairline, the wash as a blue mask, a timeline of the four parts with a playhead and the canvas state) and a Change switch: Drawn, Cream sheet (the first try, the white words vanish) and Cross-fade (the page before).

### Implementation contract

- WebGL2 and one fragment shader. The canvas sits over the pictures, under the shade and the words, and is visible only while `u` is between 0.0005 and 0.9995. At rest the real photo shows and nothing is drawn.
- The drawing is an XDoG of the next picture from two `textureLod` reads of its mip chain, with the line weight set from texels per screen pixel. The shader redoes `object-fit: cover` per picture, and maps the live canvas's box from bounding rects.
- Pictures decoded with `createImageBitmap`, uploaded one a frame, the shader compiled and drawn once while hidden, before the first change.
- The live canvas is uploaded once when its change starts and every frame from u 0.85, so the change ends on the live picture.
- No WebGL2, a lost context or `prefers-reduced-motion: reduce`: the photos cross-fade with the scroll instead, no autoplay.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.
- `window.__demo = { ready, k, scrollFor(k), canvas, pictures, draws, probe(i0, u) }`, with `ready` set when the autoplay starts.

### Acceptance

- At rest the canvas is hidden and draws nothing. During a change it is on.
- Mid-change the drawn frame correlates with a Sobel of the next picture (r above 0.2) at least three times more than with the picture it leaves. Ahead of the front the frame is darker than 0.16.
- The nib's column follows the front curve to within 0.05 of the width.
- The last frame of each change matches the next picture, and the live canvas for the last one.
- The same scroll position shows the same frame from above and from below.

## Remix prompt

```text
Use $drawn-photo-change on a landing page for Halde Boatworks, a yard that builds three wooden sailing boats: the Halde 18 (a day sailer), the Halde 24 (a weekender) and the Halde 32 (a cruiser). One HTML file, no library, no image files and no network except Google Fonts: paint the three boats procedurally on 2D canvases at load (hull planking, a mast, rigging lines, sails, the horizon, water with reflections, enough edges to draw) and hand each to the page as an <img> made with toDataURL. Palette: fog #e9ecec paper, ink #0f1416, signal orange #e0592a as the accent, and the change's dark sheet the colour of wet slate #10161a. Type: a condensed sans in letter-spaced capitals for labels and a light sans for text. Layout, changed from the source: a pinned section where each boat fills the screen, the words in a column on the RIGHT over a soft shade from the right (kicker "The boats", headline "Three hulls. One way of building.", a short card per boat with its length and berths), the 18 / 24 / 32 index as a row along the bottom, and after the 32 a fourth picture that is a live 2D canvas of the harbour at night (moving water, a swinging lantern) with its own caption "On the water · 01 The harbour", which arrives only at the end of that change. Each change: the boat on show dims to the dark sheet, the next picture is drawn on it in pale line from its own edges, the front moving left to right, with a warm orange nib on the front, then its colour washes in through the drawing. Keep the mechanism and the numbers exactly as the skill sets them. One WebGL2 canvas over the pictures, visible only while a change runs and drawing nothing at rest. The XDoG from the mip chain, with the line weight from texels per screen pixel. Dim over u 0 to 0.38, the front on smoothstep(0.1, 0.55, u) from -0.2 to 1.15, the nib until 0.56, the wash from 0.52 to 1 through a noise mask and the lines gone by 0.98, so the last frame is the next picture exactly. devicePixelRatio capped at 1.5. Scroll room of 0.38 of a screen per boat change and 0.78 into the live canvas, with rests between, the picture following the scroll with a 0.19 s ease. The pictures decoded, uploaded and drawn once while hidden before the first change. The live canvas uploaded once at the start of its change and every frame from u 0.85. One change playing on its own at load (1.7 s) that the scroll takes over, and the 18 / 24 / 32 index playing the changes on a 1.7 s clock when clicked. The cross-fade under reduced motion, without WebGL2 or after a lost context. 390 px to 1440 px with no sideways scroll, Tab to every control with a visible focus ring. Expose window.__demo = { ready, k, scrollFor(k), canvas, pictures }: ready is performance.now() when the page starts its autoplay, k is the run's position (0 the 18, 1 the 24, 2 the 32, 3 the harbour, fractional during a change, its fractional part the u the shader gets), scrollFor(k) returns the scroll y that shows k, canvas is the WebGL canvas and pictures the four picture elements in order.
```
