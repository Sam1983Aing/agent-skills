# From Flat to 3D demo prompts

## Minimal prompt

```text
Use $flat-to-3d to make this model appear out of its own plan, elevation and section, in ink first, then in its materials.
```

## Recreate the demo

Use `$flat-to-3d` to build **From Flat to 3D** as one HTML file, its sources in `demo/src/` bundled with three.js r180 from unpkg through an import map. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's drawing sheet already folded into a corner on a dark desk `#1b1a19`: the floor plan (12 × 14 m) on the floor, the front elevation (12 × 8 m) on the back wall, the long section (14 × 8 m) on the right wall. Cream paper `#f4f1e9`, ink `#171615`, one red `#c8372d`. Barlow 300 to 500, Barlow Condensed capitals for every label.
- The drawings are renders of one procedural cabin (a 4.8 × 7.2 m gable box at 45 degrees, a window band, a door, a porch deck with two steps, a chimney, collars, rafter tails): the plan cut 1.2 m above the floor, the section just short of the ridge, walls and roof filled black where cut. On each sheet a draughtsman's notes: "01 FRONT ELEVATION", "02 LONG SECTION A", "03 FLOOR PLAN" with SCALE 1:50, level marks, a dimension, a section mark, a north arrow, tree symbols, and red construction lines carrying the heights across the corner.
- On load, without a click, the story plays once (8.7 s): three red fronts leave the drawings together, each at its own speed, as the faces of a box growing out of the corner. Red projector lines run from each drawing to nine corners of the cabin and a red ring marks a corner once all three have reached it. The cabin exists only inside the box: paper white with the drawing's own board lines and ink edges, a warm grey with a red line wherever a front cuts it.
- Once the ink cabin is whole, a slanted sweep crosses it from the corner nearest the camera: charred larch, black steel and pale oak behind a red line, ink ahead of it. Six trees stand up out of their plan symbols as it reaches them.
- The scroll drives the same story (3.4 screens) after the autoplay. The caption bottom left: kicker "Projection", "Where three drawings agree, there is a cabin." and "Each view pushes its lines into the room. Nothing appears until all three have passed.", then "Material", "Charred larch, black steel, pale oak." A HUD chip reads "Plan 2.93 m up · Elevation 5.66 m out · Section 5.04 m across". A rail at the bottom: Sheet, Projection, Material.
- A panel top right names the technique and its stack and holds Replay, Slow motion (four times slower), X-ray (the three fronts labelled with their distances, the box, the parts not yet agreed on as faint red lines, the sweep plane), Cut fill: Warm grey or Black, the first try, a Story slider, and one line of notes that says what is happening.

### Implementation contract

- `assets/flat-to-3d.js` for the mechanism: every cabin material patched with the box test, the shadow pass with the same test, the ink lines clipped by it, the drawings rendered from the model with the fronts parked at the cuts.
- One `requestAnimationFrame` clock read from its timestamps, never `Date.now()`. `window.__demo` with `ready`, `state`, `seek(u)`, `fronts()`, `sweep()`.
- Under `prefers-reduced-motion: reduce`, no autoplay: the projection held two thirds through, with the box, the projector lines and the cut cabin in view. The slider and the scroll still move it, without easing.
- 390 px to 1440 px with no sideways scroll (on a phone the panel sits at the bottom and the caption above it), Tab reaches every control with a visible focus ring, a clean console.

### Acceptance

- Read back world positions from the real shaders: no cabin fragment outside the box, and inside it the same surface at the same pixel as the finished cabin.
- Sample points on the walls and roof are drawn only once all three fronts have passed them.
- Mid-sweep, pixels behind the plane match the finished cabin and pixels ahead match the ink cabin.
- The cabin's corners land on ink in all three drawings.

## Remix prompt

```text
Use $flat-to-3d to build a one-file landing page hero for Kova, a small Finnish furniture workshop, and its Lounge Chair 04. Build the chair procedurally in Three.js as closed solids (about 0.76 m wide, 0.84 m deep, 0.78 m tall): a low seat frame, a slanted back, two flat armrests on square legs, a seat cushion and a back cushion. No model files, no textures from the web.

The sheet is drafting film already folded into a corner, seen from the FRONT RIGHT this time: the plan (2.4 × 2.8 m) on the floor, the front view (2.4 × 1.6 m) on the back wall, and the side section (2.8 × 1.6 m) on the LEFT wall. The three drawings are renders of the chair itself: the plan cut 0.3 m above the floor (the legs filled where cut), the side section cut down the chair's middle, the front view uncut. Add the notes a draughtsman would: "PLAN · 1:10", "FRONT · 1:10", "SIDE SECTION · 1:10", two dimensions, and plan symbols for a floor lamp, a side table and a potted plant around the chair.

Palette: film #e9edf0, navy ink #1c2733, construction lines and fronts in signal orange #e0592a, desk #22282e. Type: IBM Plex Sans 300 to 500 for text, IBM Plex Mono in capitals for labels (Google Fonts by link). Layout: brand "Kova" and the caption top left (kicker "Projection", headline "Three drawings, one chair.", line "Each view pushes its lines into the room. The chair is there only where all three agree."), a small control panel bottom left (Replay, X-ray, a Story slider), a chip top right with each front's distance in centimetres. After the projection the caption becomes "Material" and "Oiled walnut, blackened steel, undyed wool."

Keep as the skill sets them: the box test in every shader that draws the chair, the same test in the shadow pass and on the ink lines, one shared progress for the three fronts (each its own reach: past the top by 0.15 m, past the front by 0.18 m, across the sheet less 0.11 m), the story in screens of scroll (0.3 lead, 1.56 projection, 0.23 gap, 0.88 material, 0.43 tail) played once on load at one pace with the projection taking 4 s, the fronts at fill 0.035 and edge 0.85, projector lines to six corners of the chair at 1.05 px and 0.85 opacity with a node ring once all three agree, the red cut line 0.9 to 2.2 px, the warm grey cut fill (film × 0.86) while the fronts move and a filled cut in the still drawings, the ink stage written after tone mapping, the material only after the projection is whole, the sweep starting at the corner nearest the camera (for a camera at the front right the normal (-0.62, 0.2, -0.76)), and the lamp, table and plant standing up out of their plan symbols when the sweep is 0.6 m past them, over 0.45 m, with an overshoot of 1.4. Reduced motion holds the projection two thirds through. 390 px to 1440 px, no sideways scroll, every control on Tab with a focus ring, a clean console.

Expose this hook for the checks: window.__demo = { ready (performance.now() when the story starts playing), THREE (the three.js module), renderer, scene, camera, model (the Object3D holding the chair's solids only), seek(u) (jump the story to u from 0 to 1, camera included, and render), state() returning { u, projection, material }, fronts() returning { corner: [x, y, z], axes: [[x, y, z], [x, y, z], [x, y, z]], travelled: [d0, d1, d2] } where a point p is inside when dot(p - corner, axes[i]) <= travelled[i] for all three, and sweep() returning { normal: [x, y, z], offset } where p has its material when dot(p, normal) < offset }.
```
