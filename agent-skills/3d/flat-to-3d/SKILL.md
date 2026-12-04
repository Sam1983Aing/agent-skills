---
name: flat-to-3d
description: Make a 3D model appear out of its own technical drawings. A plan, an elevation and a section stand in a corner, each pushes a red front into the room, and the model exists only where all three fronts have passed, first as an ink drawing in space, then a sweep turns it into its real materials and the symbols on the plan stand up. Every shader that draws the model discards a fragment unless it is behind all three fronts, and the drawings are renders of the same model, so they always agree with it. Use for "from flat to 3D", drawings that become a building or a product, a plan, elevation and section projecting a house, an orthographic projection made live, a blueprint or architect's sheet turning into a model, red construction lines leaving the paper, a cabin or chair that builds itself from its drawings, an ink or wireframe stage before materials, a clipping-plane or box reveal in Three.js, or trees growing out of their plan symbols.
---

# From Flat to 3D

Three orthographic drawings push their lines into the room and a model appears only where all three agree, in ink, then in its materials. Three.js r180 (works from r155), one `onBeforeCompile` patch per material, `LineSegments2` for the ink. No stencil, no post-processing, no second copy of the model, no model file.

Extracted from Ferrow, a landing page for cabins in wild places, where a drawing sheet folds into a corner and the Ferrow 50 builds itself out of its own plan, elevation and section. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:**
- the model has no drawings and should simply arrive. Meng's `build-wireframe-scan-reveal` sends one radial wavefront from a point, its wire cage leads and the solid follows, then the cage burns away. That reads as a scan or a hologram. This one reads as drawings agreeing: three flat fronts, a box growing out of a corner, an ink stage that is a real drawing with board lines, not a wire cage.
- parts should fly in and settle at their places (Meng's `3d-construction-sequence`). Ferrow used that idea in its configurator, not here.
- one product changes colourway as the camera pans (`colour-sweep` in this repo). The material sweep here is the same discard against a moving plane, but inside one material with two looks (ink ahead, lit behind), on a fixed slant, so the model is drawn once. If you only need the variant change, use `colour-sweep`.
- the maquette turns to show the other cabins (`quarter-turn-maquette` in this repo).

## The mechanism

Every shader that draws the model works out three distances, how far the fragment stands in front of the plan, the elevation and the section, and discards it if any of them is past that drawing's front. The visible model is the intersection of three half-spaces: a box growing out of the corner where the drawings meet.

On Ferrow that is one line in the house shader, `if (any(lessThan(vWp, uClipMin)) || any(greaterThan(vWp, uClipMax))) discard;`, with `uClipMin.x` the section's front (it travels from the right wall toward the left), `uClipMax.y` the plan's front (up from the floor) and `uClipMax.z` the elevation's front (out from the back wall). The ink lines get the same three numbers as three.js clipping planes, and the shadow pass discards the same way. The skill writes it for drawings at any angle: `d = (p - corner) * axes`, discard if `any(greaterThan(d, front))`.

The same three numbers do everything else:

- **The box.** Three faint red planes at the fronts' positions, each with a red edge. Their edges are the box.
- **The red outline on the paper.** The paper shader draws a line where each front crosses that sheet, inside the box.
- **The projector lines.** From each drawing to a key point of the model (an eave, the ridge, the chimney), stopping at the front, and a red node at the point once all three have passed it.
- **The cut.** A cut solid shows its far faces from the inside. While the fronts move they are a warm grey with a red line on the cut edge. In the still drawings they are black: the poché.
- **The drawings.** Park the plan's front 1.2 m above the floor and render from above with an orthographic camera: that is the floor plan. Park the section's front at the cut and render from the side: the long section. The elevation is the model uncut. So the drawings are renders of the model and cannot disagree with it.
- **Ink first, material after.** The same material outputs paper white with the drawing's own hairlines ahead of the sweep plane and its lit look behind it, with a red line where it passes. The board joints come from one line of shader code, so they are in the drawing, in the ink cabin and in the timber.

Test of the idea: swap the cabin for a chair and the palette for anything, and the sentence still holds. Take the discard away and the model is just there. Clip the solids but not the shadow, and the whole cabin's shadow lies on the plan before it exists.

## Use it

```js
import { flatTo3D, cornerSheet } from './flat-to-3d/assets/flat-to-3d.js'

const ft = flatTo3D({
  drawings: cornerSheet({ A, B, H, section: 'right' }),      // plan on the floor, elevation behind, section right or 'left'
  reach: [ridge + 1.1, frontOfDeck + 1.0, A - 0.6],          // how far each front travels
  sweep: { normal: [0.62, 0.2, -0.76], range: [lo, hi] },    // the material sweep's plane
  skin: 0.4,                                                 // a little more than the thinnest wall
})
console.log(ft.appearsAt(modelBox))                          // the f the first fragment can show at: aim for about 0.2
for (const mesh of model.children) { ft.patchSolid(mesh.material, { shell, hair, albedo }); mesh.customDepthMaterial = ft.depthMaterial() }
const ink = ft.inkLines(edgeSegments, { width: 2.1 })        // clipped by the same box, gone behind the sweep
const plan = ft.renderDrawing(renderer, cabinRoot, 0, { ppm: 160, cut: [ft.cutAt(0, [0, 1.65, 0]), 1e4, 1e4], lines })
scene.add(ft.frontGroup, ft.projectors(keyPoints).group)
ft.set({ projection: f, material: m })                        // the story's two numbers, every frame
```

The module is [assets/flat-to-3d.js](assets/flat-to-3d.js), about 300 lines. The demo's procedural cabin is [assets/cabin.js](assets/cabin.js): closed solids, three pen weights, key points, trees. The built demo is [demo/index.html](demo/index.html), with its sources in [demo/src/](demo/src/).

## Numbers (Ferrow, `versions/v28-final`)

| Part | Value | Why |
| --- | --- | --- |
| Layout | first angle: plan on the floor, front elevation on the back wall, long section on the right wall. Ferrow's sheet 13.2 × 17.2 m, walls 10.4 m. The demo's 12 × 14 × 8 | the box a first-year sheet folds into. A long section, because the glazed gable is the front |
| Reach | up: ridge + 0.9 (6.5 m). Out: the end of the deck + 1.0 (16.4 m). Across: the sheet less 0.6 (12.6 m) | the fronts finish clear of the model, so it is whole when the projection ends |
| One progress | every front moves `f × reach`, so they leave together and arrive together, each at its own speed | three timings read as three effects, one `f` as one projection |
| Projection | `f = smoothstep(0.203, 0.333, s)`: 1.56 screens of scroll | long enough to watch the box grow, short enough to stay one move |
| When the model shows | from f ≈ 0.2: Ferrow's roof edge stands 2.6 m from the section's wall, the demo's 2.55 m | the demo's first cabin stood 3.55 m away and nothing appeared until f 0.31 |
| Fronts | fill 0.035, edge 0.85 opacity, `#c8372d`, faded in over f 0 to 0.04 and out over 0.96 to 1 | a red edge reads as a cut line, a fill above 0.1 hides the model |
| Projector lines | 9 key points, 1.05 px at 0.85 opacity, a 7 px node ring once all three agree. In over f 0 to 0.03, out over the first third of the sweep | the corners the eye checks first: eaves, ridge ends, chimney, deck, a window |
| Cut line on the model | red where the nearest front is under 0.9 to 2.2 px away (`fwidth`) | a hairline at any distance |
| Cut fill while moving | paper × 0.86, a warm grey. Black only in the still drawings | black turned every cut rafter into a flickering bar (Sam: "some glitches as it expands") |
| Wall skin | a far face along the front that cut it, within 0.4 to 0.52 m, is drawn as the wall's surface | a front running inside a wall's thickness turned the whole wall black |
| Gap | 0.019 of the story (0.23 screens) between the whole ink cabin and the sweep | the ink cabin gets a beat of its own |
| Material sweep | `m = smoothstep(0.352, 0.425, s)`: 0.88 screens. Plane normal (0.62, 0.2, -0.76), across the model's box projected on it, ±0.2 m | starts at the corner nearest the camera, leaves through the corner of the walls |
| Sweep line | red where the plane is under 0.9 to 2.4 px away | the eye follows one line across the cabin |
| Trees | each stands up when the sweep is 4.5 m past its plan symbol, over 3.2 m, overshoot 1.4 (`backOut`) | they follow the material instead of popping with it |
| Ink stage | paper `#f4f1e9` × (0.9 + 0.1 × n·sun), written after tone mapping. Ink edges 2.1, 1.3 and 0.8 px | the white is the paper's own white, and the shade keeps a sun side |
| Drawings | 236 px a metre, pens 7, 4.2 and 2.4 px (3, 1.8, 1 cm), plan cut 1.2 m above the floor, section just short of the ridge | thin enough to frame, and the section shows the vault and the loft |
| Captions | Projection on screen from s 0.21 to 0.342, Material from 0.356 to 0.442 | each lands just after its beat starts and leaves after it ends |

The demo keeps the story in screens of scroll (0.3 lead, 1.56 projection, 0.23 gap, 0.88 material, 0.43 tail, 3.4 in all) and plays it once on load at one pace: the projection takes 4 s, the whole story 8.7 s. Its drawings are 160 px a metre with the pens 1.4 times as heavy, because it frames the whole sheet from further away than Ferrow's camera.

## Build it

### 1. The sheet and the corner

Each drawing is an origin, a right `u`, an up `v` and a size: the origin is the sheet's bottom-left corner as seen from inside the room. Its normal `u × v` points into the room, and the corner is the one point on all three planes. `cornerSheet({ A, B, H, section })` returns the plan (floor, `origin [0, 0, B]`, `u [1, 0, 0]`, `v [0, 0, -1]`), the elevation (back wall, `origin [0, 0, 0]`, `u [1, 0, 0]`, `v [0, 1, 0]`) and the section, on the right wall (`origin [A, 0, 0]`, `u [0, 0, 1]`, `v [0, 1, 0]`) or the left (`origin [0, 0, B]`, `u [0, 0, -1]`, `v [0, 1, 0]`). Keep the layout honest: in first angle the plan is on the floor, the elevation behind the model and the section on the side it is seen from. A drawing's orthographic camera stands on its normal looking back at it with `up = v`, and the sheet is a `PlaneGeometry(1, 1)` laid on with the matrix `[u·w, v·h, n, centre]`. Built from the same four numbers, the camera and the sheet map every point to the same place (the demo measures 2e-14 m, Ferrow's `__align()` 3e-15).

### 2. The model as closed solids

Every part must be a closed solid wound outward (boxes, outlines extruded with `ExtrudeGeometry`), because the cut fill is the solid's far faces seen from inside. Tag each part with a kind (for its material), `shell` (a wall, a floor, a roof or a beam shows a filled cut, furniture and glass a hollow outline) and a pen. Take the ink edges from `EdgesGeometry(geometry, 20)`. Where two solids meet face to face, keep them 1 to 2 cm apart (see the gotchas).

### 3. Patch every material

```glsl
// declarations
uniform vec3 uFtCorner; uniform mat3 uFtAxes; uniform vec3 uFtFront;   // axes: the three normals as columns
varying vec3 vFtP;                                                     // world position, from the vertex shader
vec3 ftDist(vec3 p) { return (p - uFtCorner) * uFtAxes; }
bool ftOutside(vec3 p) { return any(greaterThan(ftDist(p), uFtFront)); }

// after #include <clipping_planes_fragment>
if (ftOutside(vFtP)) discard;
ftSw = dot(uFtSwN, vFtP) - uFtSweep; ftM = step(ftSw, 0.0);   // 1 behind the material sweep

// after #include <dithering_fragment>, so the paper white is exact
vec3 c = mix(mix(uFtPaper * shade, uFtInk, hair), gl_FragColor.rgb, ftM);
if (!gl_FrontFacing && cutOn) c = mix(mix(uFtInk, uFtPaper * 0.86, uFtFrontOn), c, wallSkin);   // the cut
c = mix(c, uFtRed, uFtFrontOn * (1.0 - smoothstep(pf * 0.9, pf * 2.2, dF)));                       // the cut line
if (uFtDraw > 0.5) gl_FragColor = vec4(vec3(gl_FrontFacing ? 1.0 - hair : 0.0), 1.0);            // drawing mode
```

`patchSolid` does all of this, sets `side: DoubleSide` (the far faces must draw), `shadowSide: BackSide` and its own program key. Its hooks: `hair` is the body of `float ftHair(vec3 p, vec3 n)`, the drawing's lines on that surface (board joints every 0.16 m, roof seams every 0.5 m, deck boards every 0.145 m). `albedo` runs after `<color_fragment>` for the lit look, `surface` after `<metalnessmap_fragment>`, and `inkAlpha` makes glass see-through in ink.

### 4. The same test for the shadow and the ink

`depthMaterial()` is a `MeshDepthMaterial` with the discard, set as every mesh's `customDepthMaterial`. `inkLines()` patches a `LineMaterial`: the vertex shader passes the world position of the segment end it is drawing (`position.y < 0.5 ? instanceStart : instanceEnd`), and the fragment discards outside the box and behind the sweep, so the lines go once the material is on. With `{ ghost: true }` it draws only what the fronts have not all reached yet: the X-ray's view.

### 5. Render the drawings from the model

```js
// each cut is measured from its own sheet: ft.cutAt(i, a point on the cut plane) works for a section on either wall
const cuts = [[ft.cutAt(0, [0, cutPlan, 0]), 1e4, 1e4], [1e4, 1e4, 1e4], [1e4, 1e4, ft.cutAt(2, [cutSec, 0, 0])]]
const rts = cuts.map((cut, i) => ft.renderDrawing(renderer, cabinRoot, i, { ppm: 160, cut, lines: inkLines.map((l, k) => ({ material: l.material, width: pens[k] })) }))
```

`renderDrawing` parks the fronts at the cut, switches the materials to ink values (1 paper, 0 ink, black poché for shells), renders the model alone with the drawing's orthographic camera into a multisampled target, and puts everything back. Leave props and trees out of the model group: a real sheet draws the furniture, not the cups on it. The draughtsman's notes (titles, levels, dimensions, tree symbols, red construction lines carrying heights across the corner) are a 2D canvas per sheet in the same metres.

### 6. The paper

The sheet's material samples the drawing (ink where it is dark), lays the notes over it, and after tone mapping adds `ftOutline(worldPos, sheetIndex)` from `ft.PAPER_GLSL`: the red line where each of the other two fronts crosses this sheet, inside the box.

### 7. The story

```js
const f = smoothstep(P0, P1, u), m = smoothstep(M0, M1, u)   // M0 > P1: the ink cabin is whole before the sweep
ft.set({ projection: f, material: m })
projectors.update([f * reach[0], f * reach[1], f * reach[2]], smoothstep(0, 0.03, f) * (1 - smoothstep(0, 0.33, m)))
```

`u` is the scroll's progress through a tall section, followed with a light ease (about 0.1 s). Play the story once on load by driving the scroll yourself from a `requestAnimationFrame` clock, stop the moment the visitor wheels, touches or presses a scroll key, and let the scroll take over. The story stays a pure function of the scroll, going down and coming back up. Hide the model group while `f` is 0, and open the box completely (1e4) once it is 1, so a finished model costs nothing.

### 8. Trees out of their symbols

Each tree's distance along the sweep is `dot(normal.xz, tree.xz)`. It stands up (`scale.y`) by `backOut((sweepOffset - d) / 3.2)`, with the offset run 4.5 m further than the model's: from the model's start to `max(hi + 4.5, max(d) + 3.2)`, so a symbol far out still finishes growing by the end. Draw the symbol on the plan's notes canvas at the same point, so the tree grows out of its own drawing.

## Adapt it

The sentence carries over: drawings in a corner, three fronts, the model where they agree, ink then material. What changes per product:

- **A furniture maker's chair or table.** Plan on the floor, front view behind, side view on the right. Cut the plan at seat height to show the frame, and the side view through the middle to show the joints. Reach about 1.3 times the chair's size, a sheet about 3 × 3 m and a much closer camera. Hairlines: the grain direction and the upholstery seams. Instead of trees, a rug and a lamp drawn on the plan stand up behind the sweep.
- **A product from an engineering sheet (a speaker, a kettle, a watch case).** In third angle, the American habit, the top view sits above the front view, so lay the sheet out as the drawing says and let the corner follow. Curved parts need a shell cut to show their wall thickness, and a smooth surface wants fewer edges (`EdgesGeometry` at 30 to 40 degrees) or the ink fills with scribble.
- **A boat from its lines plan.** Half-breadth plan, profile and body plan are already three orthographic views: profile on the back wall, body plan on the side, half-breadths on the floor. The hairlines are the waterlines, buttocks and stations, so the ink hull is the lines plan in space. Run the sweep from the bow.

## Changing the side and the scale

**The side.** A section on the left wall means the camera stands at the front right. Mirror everything that has a side:

| | Section on the right (Ferrow) | Section on the left |
| --- | --- | --- |
| Sheets | `cornerSheet({ section: 'right' })` | `cornerSheet({ section: 'left' })` |
| Camera yaw | -37° drifting to -42° (from the front left) | +37° drifting to +42° (from the front right) |
| Sun | (-0.8, 0.5, 0.3), from the left | (0.8, 0.5, 0.3), from the right |
| Sweep normal | (0.62, 0.2, -0.76) | (-0.62, 0.2, -0.76) |
| Section cut | `A - x` | `x` (both are `ft.cutAt(2, [x, 0, 0])`) |
| Model placement | its right side about 0.2 × the across reach from the right wall | its left side the same distance from the left wall |

**The scale.** Every number in metres scales with the sheet: multiply by k = your sheet's width ÷ 13.2 m (Ferrow's). A 2.4 m sheet for a chair gives k = 0.18. Pixels and fractions stay.

| Scales with k (metres) | Stays in pixels | Stays as it is |
| --- | --- | --- |
| reach margins (+0.9 up, +1.0 out, -0.6 across), wall skin 0.4 m, gaps between touching solids 1 to 2 cm, hairline spacing (boards 0.16 m, seams 0.5 m, deck 0.145 m), cut heights (the plan 1.2 m up), the trees' 4.5 m and 3.2 m, the sweep range margins (0.2 to 0.8 m), drawing pens (3, 1.8 and 1 cm), the camera's distance and near and far, the shadow frustum (± the sheet's longer side: ±13 m for the demo's 14 m) and normal bias (0.0025 × the sheet's width) | 3D ink pens 2.1, 1.3 and 0.8 CSS px, projector lines 1.05 px, node ring 7 px × the device ratio, the cut line 0.9 to 2.2 px, the sweep line 0.9 to 2.4 px | the story in screens of scroll, the smoothstep windows, the fronts' fill 0.035 and edge 0.85, the cut fill paper × 0.86, the trees' overshoot 1.4, the drawings' size in pixels (about 2,000 to 3,000 across a sheet, so the pixels a metre rise as the sheet shrinks) |

**The placement.** The fronts start at the drawings, so put the model near the corner: `ft.appearsAt(box)` is the projection's `f` at which its first fragment can show. Ferrow's cabin shows at 0.2 (its roof edge 2.6 m from the section's wall on a 12.6 m reach). Over 0.25 and the box grows through empty room for the first third.

If a fold comes first (Ferrow folds the flat sheet into the corner), a crease with a radius uses paper: a quarter turn of radius r takes r·π/2 of sheet, not 2r. Store each vertex's place on the flat sheet as arc length, or the elevation lands 3 cm off its wall.

## Expensive gotchas (symptom first)

- **The whole cabin's shadow lies on the plan before the cabin exists.** The shadow pass uses its own depth material, which knows nothing of the fronts. Give every mesh `customDepthMaterial = ft.depthMaterial()`.
- **As the fronts move, the roof edges and the floor flicker black and white.** The first try filled the cut black while it moved. Every rafter, purlin and joist the fronts slice shows a black box, and the bars shift as the cut slides along them. Fill moving cuts with paper × 0.86 and keep the red line. The demo's Cut fill switch shows both (12 to 14% of the cabin's pixels dark at f 0.62 with black, 4% with the grey).
- **A whole wall goes black for a moment.** A front is running inside the wall's thickness, and its far skin is the true cut. Draw a far face that lies along the front that cut it, within about two wall thicknesses, as the wall's surface. Correct and readable split here.
- **A cut through the gable shows dashed stripes instead of a fill.** The gable's sloped top lay exactly on the roof's underside, so from inside the cut the two faces z-fight. Keep solids that meet 1 to 2 cm apart.
- **Ported to three r180, the drawings' lines came out six times too thick.** Since r165 `LineSegments2` sets its material's resolution from `renderer.getViewport()` before every draw, so a resolution set by hand for an off-screen render is overwritten with the canvas size (300 × 150 before the first resize). Call `renderer.setViewport(0, 0, w, h)` before rendering into the target and put it back after. On screen, `linewidth` is now in CSS pixels, so don't multiply it by the device ratio.
- **Nothing appears for the first third of the projection.** The fronts start at the drawings, so a model standing far from the corner is reached late. Keep it about 2.5 m from the section's wall, or start the projection when the first front reaches it.
- **The trees are still growing when the story ends.** Their sweep ran a fixed 4.5 m past the model's, and a symbol drawn further out never got its 3.2 m. Run it to `max(hi + 4.5, max(d) + 3.2)`.
- **A left-wall section draws the wrong half of the model.** Its cut was taken as `A - x`, the right wall's rule. Measure every cut from its own sheet with `ft.cutAt`.
- **Every material renders with the first one's shader.** three caches programs by `customProgramCacheKey`, which defaults to `onBeforeCompile.toString()`, the same text for every closure the patch makes. Give each variant its own key (`patchSolid` does).
- **The ink lines draw the whole cabin as a wireframe before it exists.** They were left out of the test. Patch the `LineMaterial` too, with the world position of the right end of each segment.

## Cost

Measured in headless Chrome on Sam's Mac, 1440 × 900:

| | |
| --- | --- |
| Per fragment | three dot products and a compare, before any lighting. A discarded fragment costs no lighting |
| Frame | 2.7 to 2.9 ms median mid-sweep (63 solids merged into 11 meshes, 872 triangles, three line sets, three sheets, six trees, a 4096 shadow map) |
| Build | 170 to 350 ms for the cabin, its edges and the three drawings |
| Drawings | three RGBA targets at 160 px a metre (1920 × 2240, 1920 × 1280, 2240 × 1280): about 51 MB with mipmaps. Ferrow renders 2048 tiles with 4x multisampling into single-channel textures, a quarter of that, so a phone never holds a 4K multisampled target |
| Download | the module about 21 KB unminified, the whole demo 85 KB plus three.js from the CDN |

Not measured: a phone GPU, and a model of hundreds of thousands of triangles (Ferrow's house is 2,300 lines of parts and ran the same test).

## Verify

- Read world positions back from the real materials (the `uFtProbe` output) at several `f`: no fragment outside the box (the demo: 0 of 43,594 at f 0.95), and inside it the same surface at the same pixel as the finished model (100%).
- Project sample points of the walls and roof to the screen: each is drawn only once all three fronts have passed it, and from then on (the demo: 300 points, 19 steps, 0 early, 0 late).
- The material never starts before the projection is whole. Mid-sweep, every model pixel behind the plane matches the finished frame and every pixel ahead matches the ink frame (99.8% and 99.8%).
- The model's corners land on ink in each drawing, and bare paper sits just outside them.
- Each tree stands up only once the sweep has reached its symbol.
- Scroll down in tenths and back up: the story only moves forward going down and comes back to the same states.

`node scripts/check-demo.mjs agent-skills/3d/flat-to-3d` runs all of these on the demo ([demo/check.mjs](demo/check.mjs)).

## The demo

Replay, Slow motion (four times slower), X-ray (the three fronts labelled with their distances, the box, the parts not yet agreed on as faint red lines, the sweep plane), Cut fill: Warm grey or Black, the first try, and a Story slider. After the autoplay the scroll drives the story. URL switches: `?u=0.4` opens at a point of the story, `?xray`, `?mode=first`, `?slow`, `?step` (the clock moves only through `__demo.step(ms)`). `window.__demo` holds `ready`, `state`, `seek(u)`, `fronts()`, `sweep()` and the probes the check uses. Everything moves from one `requestAnimationFrame` clock read from its timestamps, so a recorder can step it.
