# Timber Letters demo prompts

## Minimal prompt

```text
Use $timber-letters to stand this page's headline up in timber letters that sit exactly on its HTML text, traced from the page's own webfont.
```

## Recreate the demo

Use `$timber-letters` to build **Timber Letters** as one standalone HTML file, sources in `demo/src/` and bundled with `scripts/bundle-demo.mjs` (three.js r180 from unpkg through an import map). Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's fourth drafting sheet on a dark desk `#1b1a19` with a faint grid: cream paper `#f4f1e9`, a hairline frame, `04 THREE CABINS / SCALE 1:50` top left, `PLAN · 1:50` with a short red rule top right, `DRAWN, BUILT AND RUN BY US` and `SHEET F00-104` at the foot. On the left the red kicker `FERROW · THREE CABINS`, the title "One way / of building." in Barlow 300 at 132 px, and a grey two-line intro. A hairline down the middle. On the right three rows under ink rules, each with a small floor plan and a name ("Ferrow 30", "Ferrow 50", "Ferrow 80") in Barlow 300 at 54 px, a caption and a caps line (`31 M² · SLEEPS 2`).
- The sheet is real HTML. It opens square on, like a page. At 0.45 s the HTML title and names fade into the traced letters, which rise from the paper over 1.7 s: the title in larch blocks 0.119 em deep with sanded edges, the names in black card 0.032 em thick. From 0.6 s the camera tilts 42° and turns 10° over 3.4 s while a warm sun drops from 62° to 22° and swings round to the upper left, so long soft shadows show the height. Every letter stands in a blurred contact shadow. After 5 s the camera drifts ±4° over 28 s.
- On a phone the sheet stacks (title 58 px, names 30 px under it) and the letters are traced from that layout.
- A panel names the technique and its stack (`Three.js r180 · canvas 2D tracing · CSS3D`) with Replay, Slow motion (four times slower), X-ray (the traced outsides in red, holes in green, the blocks as wires, and the canvas the title was traced from with its size and counts), HTML text (the browser's own text in red with the traced outline drawn on it, letters away), Finish (Timber, Card, First pick: a relief title and timber names, the pick Sam swapped) and Trace (300 or 60 px per em), with a line of notes for each.

### Implementation contract

- `assets/letters.js` does the work: `runsFromDom` reads each word's place and baseline from the layout, `trace` paints and traces, `buildLetters` extrudes with the finish and adds the contact shadow.
- The sheet goes into the same space as the letters with `CSS3DRenderer` and one camera, so the letters stay on their text at every angle. The WebGL canvas sits over it with a transparent clear colour.
- Wait for the webfonts before tracing, and trace again on resize (160 ms) and when late fonts land.
- The HTML title and names stay in the page as text, transparent while the letters stand. The canvas is `aria-hidden`.
- Reduced motion shows the letters standing, the camera at rest and the sun low, at once, with no drift.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab with a focus ring, a clean console. `window.__demo` set when the entrance starts, the clock from `performance.now()` (`?rate=` slows it for a recorder).

### Acceptance

- "One way of building." traces to 19 outsides and 7 holes, the names to 24 and 11. Every O, e, a, o, b, d, g, 0 has one hole, every 8 two.
- Photographed alone, the HTML text's ink bounds match the traced outlines projected through the camera within 3 px, square on and tilted.
- The mesh is (depth + 2 × bevel) × font size high, its foot on the paper. The contact shadow is under every letter. The grain runs along the line and round every wall.

## Remix prompt

```text
Use $timber-letters on the hero of Hewn & Set, a stonemason's workshop. One standalone HTML file that opens by double-click from file://, three.js r180 from unpkg (https://unpkg.com/three@0.180.0/...) through an import map, Google Fonts by link, nothing else remote.

The page: light and editorial, limestone paper #ece9e2, charcoal ink #2b2a28, one oxide accent #9c4a2f, Cormorant Garamond for display and Inter for text. It stays flat and scrolls normally, no tilting. A centred hero: a small oxide kicker in letter-spaced capitals "HEWN & SET · WORKSHOP", then the headline as the page's one <h1>, "Cut from" on the first line and "one stone." on the second, in Cormorant Garamond 500 at about 120 px on desktop and 56 px on a 390 px phone. A two-line intro in Inter 17 px under it. Below that a row of three product names as <h2> elements, "Hearth", "Lintel" and "Step", in Cormorant Garamond 500 at about 0.4 of the headline's size, each with a one-line caption in Inter (stacked on a phone). A quiet section after the hero so the page scrolls.

The technique: give the headline and the three names real depth, traced from the page's own HTML text in its own webfont, no font files and no typeface JSON. The letters must stand exactly on their HTML text: a camera square on to the page, one world unit one CSS pixel on the plane z = 0, the canvas over the hero with a transparent background. The headline in pale limestone blocks: the skill's timber depth and bevel (0.119 em deep, a 0.0083 em bevel kept inside the traced line) with a matte stone colour #d9d3c7 and no grain. The three names in thin charcoal card (0.032 em deep, a 0.0029 em bevel). Each block in its contact shadow (the headline 0.155 em blur at 0.5, the names 0.094 em at 0.36). Trace at 300 px per em. On load a low raking light turns slowly from high to about 22 degrees over about four seconds so the depth shows on the first screen, then the light and camera hold still.

Keep the HTML text in the page for screen readers and for the next trace: transparent while the letters stand, never removed, display none or aria-hidden. Wait for the webfonts before tracing, and trace again on resize and when late fonts land. Under prefers-reduced-motion show the letters standing in the final light at once. 390 px to 1440 px with no sideways scroll, a clean console.

Expose window.__demo = { ready, blocks() }: ready is performance.now() when the letters are built, and blocks() returns one entry per traced element: { text, fontPx, outsides, holes, depthPx, bevelPx, footBox: { x0, y0, x1, y1 }, shadow: { blurEm, opacity } }, where outsides and holes are the traced loop counts and footBox is the bounds of the traced outlines at the letters' foot, projected to the screen in CSS px of the viewport, read at the moment blocks() is called.

Keep the trace density, the smoothing, the finish and shadow numbers, the bevel inside the traced line and the font wait exactly as the skill sets them.
```
