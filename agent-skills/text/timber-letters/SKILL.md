---
name: timber-letters
description: Give a headline or a few labels real depth in three.js, traced from the page's own type with no font file. The browser paints the text in the page's own webfont at its own layout position into a canvas, the edges of the ink are traced into closed outlines (holes of o, e, a, b, d found by their winding) and extruded into blocks that stand exactly on the HTML text, each in a soft contact shadow. Ships finishes for model maker's timber, cut black card and paper relief. Use for 3D text, 3D letters, extruded text or an extruded headline, letters with depth or height, letters standing on the page, a sheet, a map or a plan, wooden or timber letters, cut card or paper letters, raised or embossed type, TextGeometry without a typeface JSON, a Google webfont in three.js, 3D type that lines up with the HTML layout, or "make this title feel like it has some height".
---

# Timber Letters

The page's own text, given height. Three.js r180, canvas 2D, `ExtrudeGeometry`. No font file, no typeface JSON, no opentype.js, no `TextGeometry`, no SDF text. The module is [assets/letters.js](assets/letters.js) (about 340 lines, nothing to install). Before anything is traced, load every face the text uses by its exact family and weight, `document.fonts.load('500 120px "Cormorant Garamond"')`, or the canvas paints the fallback (step 1).

Extracted from Ferrow, cabins for wild places, where the title "One way of building." lay printed on a drafting sheet in a 3D scene and Sam asked for "some height to it, instead of lying flat on the map". It became larch blocks, and the three cabin names under it black card. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the text only needs to be readable in WebGL, flat (an SDF text library such as troika-three-text), the letters must survive a macro close-up or an export at print size (exact Bézier outlines: `TextGeometry` with a typeface JSON, or opentype.js reading a font file you host), or the timber itself is the subject in close-up (Meng's `3d-wood-material`, a procedural shader with growth rings and end grain: keep this skill's geometry and put that material on it, grain axis along x). Meng's repo has no 3D text skill. In this repo, `frozen-letters` and `ink-tide` animate HTML type in place, this one gives it depth. Not for body copy or text that changes every second: each block costs 20 to 40 ms to trace.

## The mechanism

The browser draws the letters, the code only reads the ink back. The text is painted again into an offscreen canvas, with the font, size, weight, letter spacing and kerning the page uses, at the exact place the browser laid it out. Every boundary between ink and paper in that canvas becomes a unit edge with the ink on its left, the edges link into closed loops, the stair steps are smoothed and thinned, and the winding of each loop says whether it is the outside of a letter or a hole in one. The loops are extruded with a bevel kept inside the traced line.

Because the outlines come from the browser's own rendering of the page's own layout, they land on the HTML text to the pixel (measured: 0.2 to 0.7 px off on a 500 px title, flat or tilted 42°), with no font file and no second layout engine to disagree with. Swap the font, the colours, the finish and the scene, and that still holds. Paint the canvas in another font, or at a guessed position, and the letters stop lining up.

## Numbers (Ferrow, picks22)

Lengths are in em of the traced text's own font size, so they carry to any size. Ferrow's title was Barlow 300 at 155 px on a sheet of 92 px per metre (1.69 m per em), the names 64 px (0.70 m).

| Part | Value | Why |
| --- | --- | --- |
| Trace density | 300 canvas px per em (Ferrow: title at 2×, 310 px per em, names at 4×, 256) | the outline follows the curves. At 60 px per em the curves turn into visible facets and the triangles drop from 22,008 to 8,560 |
| Ink threshold | alpha above 127 | the 50 % coverage line of the anti-aliased glyph is its true edge |
| Smoothing | the middle of every stair step, relaxed twice (1, 2, 1) / 4, then Douglas-Peucker at 0.28 canvas px (0.001 em) | removes the pixel staircase, keeps corners crisp, thins straight runs to two points |
| Specks | loops of fewer than 8 unit edges are dropped | a 2 × 2 pixel blob is noise, a full stop at 300 px per em is about 30 px wide |
| Paint box | 0.3 em left and right of the words, 1.15 em above the baseline, 0.45 em below | room for overhangs, accents and descenders |
| Timber (the title) | 0.119 em deep, bevel 0.0083 em in 3 segments (0.2 m and 1.4 cm on Ferrow) | "chunky larch blocks like a model maker's letters", sanded edges |
| Card (the names) | 0.032 em deep, bevel 0.0029 em, 1 segment (2.2 cm on half-metre letters) | thin, so small words stay crisp. Timber at this size was "hard to read" |
| Card on a title | 0.036 em, bevel 0.0024 em | the option Sam saw first for the title |
| Relief (first pick) | 0.036 em, bevel 0.0154 em in 4 segments, ink where the face looks up: smoothstep of (nz − 0.3) / 0.35 | the paper pushed up into the letters, the words still read from a low camera |
| Contact shadow | the text painted again at half resolution, blurred, black. Timber σ 0.155 em at 0.5, card 0.065 at 0.42, small card 0.094 at 0.36, relief 0.116 at 0.3, small timber 0.125 at 0.42 | the sun's shadow did not reach that corner of the sheet for most of the story. This one always does |
| Bevel fit | the bevel narrowed (0.6, 0.36, 0.2) until the strokes eroded by it keep every piece and hole | an inset bevel wider than half a stroke folds the top face over itself. Not needed on Ferrow's Barlow 300, there for serifs |
| Foot | the mesh lifted by the bevel plus 0.0012 em (2 mm) | the bevel reaches below z = 0. The lift keeps it off the paper without a visible gap |
| Larch | 512² canvas, base `#a58c6e`, darker stripes along u, 900 flecks, one tile per 0.66 em (0.9 per metre on Ferrow) | the UVs of `ExtrudeGeometry` run along the line on the faces and round every wall, so the stripes follow the block |
| Timber material | faces roughness 0.74, walls roughness 0.82 tinted `#cdbca6` | walls a touch paler and duller, like sanded end grain |
| Card material | faces `#1b1a18` roughness 0.82, walls `#3b3834` roughness 0.9 | black card, its cut edge a little lighter |
| Ferrow's light | ACES, exposure 1.3, a warm sun `#ffd2a0` at 4.6 low in the sky, hemisphere 0.16, a soft sky through PMREM for the fill | the walls catch the low sun, so the height reads from any angle |

Keep the ratios when you change the size: depth about 1/8 em for a block, 1/30 em for card, and the contact shadow's blur wider than the letters are deep.

## Build it

### 1. Wait for the webfont

```js
await Promise.race([
  Promise.all(['300 132px Barlow', '400 18px Barlow'].map((f) => document.fonts.load(f))),
  new Promise((r) => setTimeout(r, 3000)),
]);
```

A canvas paints with whatever is loaded at that moment and never repaints. Name every face the traced text uses, with the family exactly as the CSS spells it (quotes round names with spaces) and each weight and style. `document.fonts.ready` alone is not enough: a face the page has not drawn yet has not been asked for, so it is not loading and `ready` resolves without it. If the race times out, trace with the fallback (the HTML shows the fallback too, so they still agree) and trace again when the fonts land.

### 2. Say what to trace

From the HTML (the common case). `runsFromDom` wraps each word once in a `nowrap` span that starts with a zero-size inline-block. An empty inline-block sits on the baseline, so its `offsetTop` is the baseline and its `offsetLeft` the word's start, and both ignore CSS transforms:

```js
import { runsFromDom, trace, buildLetters } from './timber-letters/assets/letters.js';
const runs = runsFromDom(document.querySelector('h1'), container);   // container: a positioned ancestor, the letters' origin
// [{ text: 'One', x: 69, y: 364, fontPx: 132, font: 'normal 300 132px Barlow, ...', letterSpacing: '0px', kerning: 'normal' }, { text: 'way', x: 317, ... }, ...]
```

Each run carries the computed font, `letter-spacing`, `font-kerning` and `text-transform`, so the canvas paints what the page paints. Or, when the text is already painted in a canvas (Ferrow's sheet was a canvas texture), pass the same draw function and its box:

```js
const traced = trace((ctx) => ctx.fillText('One way', x, y), { fontPx: 155, box: [x0, y0, x1, y1] });
```

### 3. Trace

```js
const traced = trace(runs, { pxPerEm: 300 });
// { loops, outers (each with .holes and .bbox), holes, text (joined from the runs), canvas, scale, box, fontPx, ms }
```

Inside, in layout px with y down: the canvas is `ceil(box width × 300 / fontPx)` wide, the text painted black with the context scaled and translated so layout px map onto it. Then, for every ink pixel, each side that faces paper adds one directed edge, ink on the left. The edges link corner to corner into closed loops. Where two pieces touch only at a corner (two diagonal pixels), the walk keeps turning the way a corner of its own piece turns, so it never crosses into the neighbour and makes a figure eight. Loops are smoothed (above), mapped back to layout px, and sorted by signed area: with y down and ink on the left, outsides come out negative and holes positive. Each hole goes to the smallest outside that contains its first point (the hole of an o inside the bowl of a d inside nothing else).

Trace each element on its own. Three names spread down a column make one huge mostly empty canvas if traced together.

### 4. Extrude and finish

```js
const letters = buildLetters(traced, { finish: 'timber' });   // or 'card', 'relief', 'cardSmall', 'timberSmall', or your own { depth, bevel, ... }
scene.add(letters);                                            // a Group in layout px, y up, its foot at z = 0
```

The core of it:

```js
const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, -y));
const shapes = traced.outers.map((o) => { const s = new THREE.Shape(v2(o.pts)); o.holes.forEach((h) => s.holes.push(new THREE.Path(v2(h.pts)))); return s; });
const geo = new THREE.ExtrudeGeometry(shapes, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 3, curveSegments: 4 });
mesh.position.z = bevel + 0.0012 * em;
```

`bevelOffset: -bevel` keeps the widest outline on the traced line and lets the bevel eat into the letter. That needs every stroke at least twice as wide as the bevel, so `buildLetters` tests it first (`bevelThatFits`): it paints the runs again, erodes every stroke by the bevel (`strokeText` with `destination-out`, line width 2 × bevel), traces, and if a piece splits, vanishes or loses a hole it tries 0.6, 0.36 and 0.2 of the bevel. Barlow 300 at 132 px takes Ferrow's 1.1 px and nothing over 1.8 px. A high-contrast serif in a light weight is where it bites. About 11 ms per block. The module then reorders the vertices so all faces come first and all walls after (two draw calls instead of two per letter), and adds the contact shadow: the same runs painted at half resolution into a second canvas, blurred with `shadowBlur` (σ = blur / 2), on a plane a hair above the paper with `depthWrite: false`. The letters hide it under themselves, so what shows is the soft dark halo at their feet.

### 5. Another finish in one line

`plain(faces, { walls })` gives two matte materials. Pass them as `materials` with the depth and bevel of the finish you want:

```js
import { plain } from './timber-letters/assets/letters.js';
buildLetters(traced, { finish: 'timber', materials: plain('#d9d3c7') });                      // limestone blocks, no grain
buildLetters(traced, { finish: 'cardSmall', materials: plain('#2b2a28', { walls: '#3f3d3a' }) });   // charcoal card
buildLetters(traced, { finish: { look: 'card', depth: 0.06, bevel: 0.012, segments: 4, shadow: { blur: 0.08, opacity: 0.45 } },
  materials: plain('#b9bcc0', { roughness: 0.3, metalness: 1 }) });                              // brushed steel (needs an environment map)
```

The walls default to 94 % of the face colour and a little rougher, so the cut edge reads as an edge. The block's numbers stay the finish's: a stone block is timber's depth with a stone colour.

### 6. Put the letters where the text is

The group is in the layout's own px. Where it goes depends on where the text lives.

**Text painted on a 3D surface** (Ferrow). The same draw function and box, and one more step from px to the surface's units. Ferrow's sheet was a plane of `FWk × D` metres at 92 px per metre, and the letters hung off its own mesh, so they folded, turned and appeared with it:

```js
const letters = buildLetters(trace(title.draw, { fontPx: 155, box: title.box }), { finish: 'timber' });
letters.scale.setScalar(1 / PXM); letters.position.set(-FWk / 2, D / 2, 0);   // sheet px to the plane's metres, from its middle
sheetMesh.add(letters);
```

**A flat HTML page.** Make one world unit one CSS px on the plane z = 0: a perspective camera on the axis at distance `d = (innerHeight / 2) / tan(fov / 2)`, looking straight at the plane. Put the group at the container's top-left corner, `(rect.left - innerWidth / 2, innerHeight / 2 - rect.top, 0)`, and draw the canvas over the page with a transparent clear colour. The foot of every letter is then on its HTML glyph and the height shows through perspective and a low raking light. Keep the camera on the axis: any tilt pulls the foot off the flat text.

**HTML in 3D** (the demo). Put the HTML element into the same space with `CSS3DRenderer`, one camera for both renderers, and the letters in the element's frame, `(-W / 2, H / 2, 0)` from its centre. Then the camera can tilt and turn and the letters stay on their text, because both renderers project the same point the same way.

### 7. Light it

The fill does most of the work, not the sun. Ferrow's hemisphere of 0.16 only works because a sky environment lights every wall from above:

```js
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(skyScene, 0.03).texture;   // a back-faced sphere with a warm horizon, a blue zenith and the sun's glow
pm.dispose();
scene.add(new THREE.HemisphereLight(0xdfe8f5, 0xcfc6b8, 0.16));   // with the sky: 0.16. Without any environment: about 2
const sun = new THREE.DirectionalLight(0xffd2a0, 4.6);              // ACES, exposure 1.3, the sun low (about 22 degrees)
```

The demo's `main.js` has the sky shader in eight lines. With dark blocks (card, ink) on pale paper almost any fill works. **Pale blocks on pale paper** (stone, white card, pale timber) are the hard case: the walls turned from the sun are lit only by the fill, and when they go much darker than the paper they read as an ink outline round a hole in the page. Judge the shaded walls in a still: a light grey, clearly darker than the paper but nowhere near the ink. The transfer page (limestone `#d9d3c7` on `#ece9e2`, no environment) needed a hemisphere of 2.2 to get there. Keep the sun's shadow on pale paper light too (0.22 opacity in the demo, 0.3 already looked heavy on the transfer page): the contact shadow is what puts the letters on the paper.

### 8. Hide the HTML text, keep it

```css
.is-3d h1 { color: transparent }
```

Not `display: none`, `visibility: hidden` or `aria-hidden`: the text keeps its place in the layout (the next trace reads it) and screen readers read it. The canvas gets `aria-hidden="true"`.

### 9. Trace again when the layout changes

```js
addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { dispose(letters); letters = buildLetters(trace(runsFromDom(h1, container)), { finish }); scene.add(letters); }, 160); });
```

New line breaks, new letters. Dispose the old geometry, materials and canvas textures. The demo's phone layout stacks the sheet and the letters follow, traced from whichever layout the browser chose.

The demo has all of it in one file: [demo/index.html](demo/index.html), sources in [demo/src/](demo/src/).

## Adapt it

**A product page with a metal wordmark** (a watch or a knife maker): `finish: { look: 'card', depth: 0.06, bevel: 0.012, segments: 4, shadow: { blur: 0.08, opacity: 0.45 } }`, then swap the materials for a metal (`materials` option, `metalness: 1`, roughness 0.3), which needs an environment map to show anything. Meng's `3d-metal-material` has the studio. The rounder bevel is what catches the light lines.

**A map, plan or site drawing with names that stand up** (Ferrow's sheet, a trail map, an estate plan): trace each label on its own with the draw-function route, small card for anything under half the title's size, and rely on the contact shadow: a scene's sun rarely covers every corner of a big sheet. Scale by the map's px per metre and parent the letters to the map mesh so they move with it.

**A ceramics or stone brand** (a kiln, a stonemason): timber's depth with `plain('#d9d3c7')` for pale stone, and the fill raised for a pale block on pale paper (step 7). Or the relief finish with stone colours in place of paper and ink (change `INK` and `PAPER` in `materialsFor`). A high-contrast serif in a light weight may get a smaller bevel from `bevelThatFits`. Under a low light that turns slowly, a flat page with the camera on the axis is enough to read the height.

## Expensive gotchas (symptom first)

- **The letters come out in Helvetica, or a few pixels wider than the text.** Traced before the webfont arrived. The canvas never waits and never repaints. `document.fonts.load` every face first and trace again when late fonts land.
- **The letters sit half an em off once the element is tilted in 3D.** The positions came from `getBoundingClientRect`, which includes CSS transforms. `offsetLeft` and `offsetTop` read the layout before transforms.
- **Every line is a pixel or two high or low.** The baseline was guessed from font metrics (`fontBoundingBoxAscent` against the line box rounds differently). The zero-size inline-block marker reads the baseline itself.
- **A word wraps but its marker stays on the line above.** An inline-block is a break opportunity. The word span is `white-space: nowrap`.
- **Capital labels trace in lowercase, or letter-spaced capitals drift right.** `textContent` ignores `text-transform`, and the canvas needs `ctx.letterSpacing` (Chrome 99 and Firefox 115 have it, older Safari does not). `runsFromDom` applies both. On an older Safari, paint letter-spaced text one glyph at a time.
- **An o or an e comes out solid.** The hole was not given to its letter: the winding sign was read the wrong way round (with y down and ink on the left, outsides are negative) or the hole was matched to a bigger outside first. Match it to the smallest outside that contains it.
- **A letter grows a spike or a fan of thin triangles.** Two pieces touched at one corner and were walked as one figure-eight loop. Keep the corner rule in `loopsOf`.
- **Letters look fatter than the text.** A plain bevel grows the outline outward by `bevelSize`. Set `bevelOffset: -bevel`.
- **Thin spikes or a flickering top face on a serif's hairlines.** The inset bevel is wider than half the stroke, so the top face folds over itself. Keep every stroke at least twice the bevel: `bevelThatFits` (on by default) erodes the strokes by the bevel and narrows it until nothing splits.
- **The block's text reads "One wayof building."** `textContent` drops the space at a `<br>`. Use `traced.text`, joined from the runs, to name a block or match it to its heading.
- **Pale stone letters look outlined in ink, like holes in the page.** Too little fill: the walls away from the sun go dark. A sky environment, or a hemisphere of about 2 without one (step 7).
- **The letters float above the paper or sink into it.** The bevel adds `bevelThickness` below z = 0 and above the depth. Lift the mesh by the bevel. The height is depth plus two bevels: 0.1356 em for timber.
- **Curved walls show bands under a raking light.** Each wall facet is flat shaded. 300 px per em keeps facets to about 8° on a bowl. For close-ups, raise the density or soften the walls with `toCreasedNormals` (three/addons, a 30° crease angle), which keeps the corners.
- **The contact shadow is hard in some Safaris.** Older Safari ignores `ctx.filter = 'blur()'`, which Ferrow used. Paint the text off the canvas and keep only its `shadowBlur` shadow, as the module does.
- **One title costs 38 draw calls.** `ExtrudeGeometry` makes two groups per shape. Regroup by material (the module does it).
- **Small names in timber are hard to read.** Sam, on Ferrow: "since the text is so small, it's hard to read". Grain and a deep block crowd a small word. Card at 0.032 em for anything under half the title's size.
- **The text shows twice, a shadow of ink around each block.** The HTML text is still painted under the letters. `color: transparent` while they stand.
- **A screen reader skips the heading.** The heading was removed or `aria-hidden`. Keep it in the page, transparent.
- **CSS3D and WebGL slide apart.** The HTML and the canvas were sized differently, or one renderer drew a frame behind the other. Same size, same camera, both rendered in the same `requestAnimationFrame`.

## Cost

Measured in headless Chrome on an M1 Max, the demo at 1440 × 900:

| | |
| --- | --- |
| Trace | title 31 ms (a 1617 × 780 canvas), the three names 35 ms. At 60 px per em: 2 ms and 4.5 ms |
| Build | 160 ms for everything on the first load (trace, bevel test, extrude, contact shadows, materials), 80 ms on a rebuild. The bevel test is about 11 ms of that per block |
| Geometry | title 22,008 triangles, the three names 18,260 (Ferrow: 23,504 and 17,012) |
| Draw calls | 2 per block plus 1 for its contact shadow: 13 for the demo's scene (91 before the regroup) |
| Memory | the trace canvas lives only while tracing (5 MB for the title). Kept: one half-size shadow canvas per block, one 512² larch canvas shared |
| Frame | on Ferrow, with the first pick on (relief title, timber names), the hero and the scroll past the sheet held 60 fps (p95 16.8 ms, no frame over 34 ms), the same as without, on a phone too |

Not measured: very long text (a paragraph would trace and render, but hundreds of letters make hundreds of thousands of triangles), and a slow phone's trace time, which grows with the canvas area.

## Where to push it

- The walls are flat shaded. Creased normals would make the bowls read rounder in close light.
- The larch is a 512² canvas stretched along the block. For a close-up, Meng's `3d-wood-material` with the grain axis along x gives growth rings on the faces and end grain where a cut runs across.
- One mesh per block. For letters that arrive one by one, build a mesh per outside (each with its holes) and keep the run order.

## Verify

- The trace finds every piece: "One way of building." in Barlow 300 is 19 outsides and 7 holes, "Ferrow 30, 50, 80" 24 and 11. Every O, e, a, o, b, d, g and 0 has one hole, every 8 two, nothing else any.
- Photograph the HTML text alone (forced magenta, canvases hidden). Its ink bounds match the traced outlines projected through the same camera within 3 px, square on and tilted, and again after a resize to 390 px.
- The mesh's height is (depth + 2 × bevel) × font size, its foot between 0 and 0.005 em.
- The contact shadow's alpha is above 0.05 along every traced outline and zero 0.9 em away.
- The faces' v equals y and the walls' v equals 1 − z: the stripes run along the line and round every wall.
- At 60 px per em the triangles drop by more than half and the holes stay.
- The bevel fits the strokes: on the demo's Barlow 300 at 132 px, `bevelThatFits` keeps Ferrow's 1.1 px and cuts a 3 px bevel to 1.8.

`node scripts/check-demo.mjs agent-skills/text/timber-letters` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)).
