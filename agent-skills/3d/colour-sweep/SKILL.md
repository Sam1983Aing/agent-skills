---
name: colour-sweep
description: Change a 3D product from one colourway, finish or material to the next with a wipe that follows the camera. All the variants stand in exactly the same place, all but one hidden, and as the camera pans to the next part of the product the next variant sweeps across it in the direction the camera travels, behind a thin seam of light. Each variant's shaders discard the pixels on the wrong side of a moving plane, so both stay solid (a wipe, never a crossfade), and only the parts the plane crosses are drawn twice. Use for colourway or edition switchers, "change the colour as the camera moves", product configurators and finish pickers, a watch, sneaker, chair, phone or car shown in several colours, paint, fabric or leather options, a colour wipe or reveal between product variants, a shader wipe or clipping-plane transition in Three.js, or swapping materials without a fade.
---

# Colour Sweep

One product in several colourways, changed by a wipe that follows the camera. Three.js (r150 or newer), one `onBeforeCompile` patch per material and a plane in three uniforms. No second render target, no post-processing pass, no transparency.

Extracted from Chronos · Frozen in Time, where the collection had to show four editions of one watch without four watches on screen. Sam: "have one watch... as you pan three times it changes the colour at the same time." The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the variants have different shapes (this one assumes shared geometry, see the gotchas), the change is a whole scene or page rather than one object's materials (`paper-cinder-transition` in Meng's repo burns from one frame to the next in screen space), geometry should appear out of nothing (`build-wireframe-scan-reveal`, a scan that leads a wire cage), or a whole scene drifts from one state to another (`3d-four-seasons`). For the watch itself and its colourways, `procedural-watch`. It needs a 3D product. With a photograph of each colourway, a CSS `clip-path` wipe between two images does the same job for far less.

## The mechanism

The variants stand in the same place with the same geometry, each with its own materials. A plane, given by a point and a normal, moves across the product. Every variant's fragment shader works out which side of the plane its pixel lies on and throws the pixel away if it is on the wrong side: the outgoing variant keeps what is ahead of the plane, the incoming one what is behind it. At any pixel the front surface is the same point in both variants, so exactly one of them draws it, solid and correctly lit. A thin emissive band just behind the plane, on the incoming variant only, is the seam of light.

The plane's normal is the direction the camera travels, and its position is tied to the camera's progress between two rests, so the camera seems to bring the new colour with it.

Test of the idea: swap the watch for a sneaker and the palette for anything, and the sentence still holds. Replace the discard with opacity and you get two products through each other (the demo's Crossfade switch). Move the plane on its own clock and it reads as an effect laid over the shot, not a camera move.

## Numbers (Chronos, tag `final`)

| Part | Value | Why |
| --- | --- | --- |
| Variants | 4 full copies at one point, 1 drawn at a rest, 2 during a pan | the same watch in the same pose, so the only change is colour |
| Rests | the bezel at ten o'clock and the dial (frame 2.6 units, yaw −22°, pitch 9°), the crown and right flank (2.45, 34°, 3°), the whole case at three-quarters (3.3, −12°, 12°), the profile with the whole bracelet loop (5, 74°, 6°). 1 unit = 21 mm | Sam wanted the third and fourth to show one whole subject each, in focus ("make sure we see it well") |
| Pan | f, the camera's progress from one rest to the next. Page: `smootherstep((u − .14) / .72)` of the scroll inside a step, followed at `1 − e^(−2.6 dt)`. Demo: smootherstep over 2.4 s | the camera gathers speed, glides and settles, like every move on the page |
| Plane offset | `T = −reach + 2 · reach · smoothstep(f)` along the normal, from the product's centre | eased again on top of the camera: the seam waits for the camera to get going, then crosses in the middle of the pan |
| Reach | 2.7 units either side of the centre (case 2.1 across, bracelet loop 3.7 tall) | the seam enters and leaves off the product and never pops on |
| Crossing time | about 0.34 s across the watch face in a 2.4 s pan (f from 0.37 to 0.63) | a flash of a line while the camera moves fastest. Slow motion shows it |
| Direction | `[1, .15, 0]`, `[−1, −.2, 0]`, `[.6, 0, −1]`: right, left, then round to the back | set by hand to follow each pan. `sweepDirection()` lands within about 20° of each, from the two camera positions alone |
| Seam | warm white `(1, .93, .82)`, 0.035 units wide (0.74 mm), emissive `1.6 · sin(π f)`, incoming side only | a hairline of light, brightest mid-pan, gone at the rests |
| Edge | a straight plane | a ragged noise edge read as torn paper |
| Guard | the wipe acts only within 5 units of the centre | each edition's materials were shared with other watches on the page (the hero is a Midnight) |
| Exposure | one for the collection, 1.2 × 1.05, against 0.96 to 1.18 per edition elsewhere | two editions share the frame mid-pan |
| Copy | the old story leaves once f passes 0.28, the new one arrives once f passes 0.6. The name goes out over f 0.25 to 0.45 and comes in over 0.55 to 0.75 | nothing reads mid-pan, and the copy follows the same f, so it can never disagree with the colour |
| Rest length | page: each rest held until its story had been on screen 1.5 s (1.9 s on the first). Demo: 2.6 s | Sam, on a fast scroll: "the text of the color doesn't have time to appear" |

## Build it

The module is [assets/colour-sweep.js](assets/colour-sweep.js), about 170 lines. The steps below are what it does, so you can rebuild it anywhere.

```js
import { colourSweep, sweepDirection } from './colour-sweep/assets/colour-sweep.js'
const sweep = colourSweep(copies, { centre, reach: 2.7 })   // before the first frame
sweep.show(0)                                                // at a rest
sweep.sweep(0, 1, f, dir)                                    // during a pan: 0 ahead of the plane, 1 behind it
```

### 1. Put the variants in one place

```js
const copies = ['midnight', 'glacier', 'verde', 'sable'].map(id => {
  const c = product.clone(true)           // shares every geometry buffer
  applyColourway(c, id)                   // each variant gets its own material set
  c.position.copy(centre)
  scene.add(c)
  return c
})
```

The materials must belong to one variant each, because each variant carries its own `uWipeSide`. They may be shared with copies elsewhere in the scene, which is what the guard is for. The module throws if two variants share a material.

### 2. Patch every material once, before the first frame

```js
const shared = { uWipeC: { value: centre }, uWipeDir: { value: new T.Vector3(1, 0, 0) }, uWipeT: { value: 0 }, uWipeGlow: { value: 0 } }
function patch(mat, side) {                          // side: { value: -1 | 0 | 1 }, one per variant
  const prev = mat.onBeforeCompile.bind(mat)
  const key = mat.customProgramCacheKey()            // read it BEFORE replacing onBeforeCompile
  mat.onBeforeCompile = (s, r) => {
    prev(s, r)
    Object.assign(s.uniforms, shared, { uWipeSide: side })
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWipeP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWipeP = (modelMatrix * vec4(transformed, 1.0)).xyz;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWipeP;
        uniform vec3 uWipeC, uWipeDir; uniform float uWipeT, uWipeGlow, uWipeSide;
        float wipeS() { return dot(vWipeP - uWipeC, uWipeDir) - uWipeT; }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        float wS = 1e3;
        if (uWipeSide != 0. && distance(vWipeP, uWipeC) < 5.) { wS = wipeS(); if (uWipeSide * wS > 0.) discard; }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (uWipeSide > 0. && wS < 0.) totalEmissiveRadiance += vec3(1., .93, .82) * (1. - smoothstep(0., .035, -wS)) * uWipeGlow;`)
  }
  mat.customProgramCacheKey = () => key + '|wipe'
  mat.needsUpdate = true
}
```

`wS` is the signed distance past the plane. Side −1 (outgoing) discards where `wS < 0`, side +1 (incoming) where `wS > 0`, side 0 never. The discard sits at the top of `main()`, so a thrown-away pixel costs almost nothing. The seam goes in as emissive light, so it is tone mapped with everything else.

### 3. Drive it from the pan

```js
const smooth = x => x * x * (3 - 2 * x)
function sweep(a, b, f, dir) {                       // a: outgoing variant, b: incoming, f: 0 to 1
  shared.uWipeDir.value.copy(dir).normalize()
  shared.uWipeT.value = -REACH + 2 * REACH * smooth(f)
  shared.uWipeGlow.value = 1.6 * Math.sin(Math.PI * f)
  copies.forEach((c, k) => { c.visible = k === a || k === b; sides[k].value = k === a ? -1 : k === b ? 1 : 0 })
}
```

Use the same f for the camera (interpolate the target, yaw and pitch, the log of the fov and the log of the framed height between the two rests) and for the copy. At a rest, show the one variant with its side at 0. For a pan with no hand-set direction, `sweepDirection(from, to)` takes the camera's travel and removes the part along the line of sight, so the seam crosses the screen instead of running into it.

On a scroll page, f comes from the scroll: `target = rest + smootherstep((u - .14) / .72)` inside each step, and the shown position follows the target at `1 - Math.exp(-dt * 2.6)` a frame, so a flick of the wheel never jumps it.

### 4. Draw twice only the parts the plane is crossing

Drawing both variants whole doubles every frame of a sweep (Chronos: 24 ms against 10 to 12). Each piece (a wheel, a link, the bezel) can be drawn only in the variant it shows:

```js
// once: each piece's world box (centre c, half size h) and its own visibility
const d = p.c.clone().sub(centre).dot(n) - T                       // how far past the plane
const r = Math.abs(n.x) * p.h.x + Math.abs(n.y) * p.h.y + Math.abs(n.z) * p.h.z   // its reach along the normal
p.k.visible = p.own && (k === a ? d > -r : d < r)                  // ahead: old, behind: new, crossed: both
```

Every piece passes at least one of the two tests, so together they always draw the whole product, and the shadow map, drawn from whatever is visible, stays whole too. A piece that turns in place (a hand, a wheel) gets a sphere round its own pivot instead of the box, see the gotchas. The page used one bounding sphere per part. The module uses boxes, which are tighter.

### 5. One exposure, and the programs compiled behind the loader

Set one tone-mapping exposure for the whole change. Before the first frame, draw every variant once through the real pipeline (with the finishing pass, if there is one), so every patched program exists before the first pan. `renderer.compile` alone is not enough when the scene is drawn into a float target: it builds the screen version, with tone mapping on.

### 6. Reduced motion

On the page, reduced motion only dropped the time smoothing, so the pan tracked the scroll directly. A demo that runs on its own clock has no scroll to track, so there the next colourway arrives as a cut, camera and colour together, and X-ray shows the next pan frozen halfway as a still diagram.

## Adapt it

Four things change from product to product: what a piece is (the culling unit), the reach, the rests with their directions, and the seam.

**A sneaker's colourways.** Pieces: upper, midsole, outsole, laces, tongue, heel tab, each its own mesh so it can be culled. Reach about 0.6 of the shoe's length either side of its centre. Rests: the toe box from the front three-quarter, the side panel and logo, the heel tab, the outsole from below. Pan along the shoe and the sweep runs toe to heel. A cooler white seam suits rubber and knit, 0.5 to 1 mm wide at shoe scale. Laces are often instanced, see the instancing gotcha.

**A chair's fabrics.** Only the upholstery changes, so only the seat, back and arm pads get variants. The frame stays one shared mesh outside the sweep. Keep the seam faint (glow about 0.6), since a bright line on fabric reads as a laser. A slow pan from the seat up the back works well, the sweep rising with it. Check that the cloth's own `onBeforeCompile` still runs (`prev(s, r)`), or the weave disappears.

**A phone's finishes.** The back glass and the frame change, the screen does not. Back glass is often transparent or writes its own output, as the watch's crystal does. The discard still works there because it sits at the top of `main()`, but the seam won't show on it (that shader never reaches the emissive chunk). Let the seam ride the frame's edge instead. Rests: the camera bump, the side buttons, the logo.

**A car's paint.** Pieces are the body panels (doors, bonnet, wings, bumpers), so a sweep down the side redraws only a door or two at a time. Reach about 0.55 of the car's length. three adds the emissive term under its clearcoat layer, so the seam reads as light inside the paint, which suits it. Wheels, glass and trim usually stay shared and outside the sweep. A camera tracking along the side is the natural pan, with the sweep running front to back.

## Expensive gotchas (symptom first)

- **Midway through the change you see two products through each other, the insides through the shell.** That is a crossfade with opacity (Sam's first thought: "Find a way, maybe opacity"). Two half-transparent copies show each other's insides and sort badly. Discard instead, so every pixel is one variant and solid. On the demo mid-change, 38% of pixels are clearly one edition with the crossfade and 99.9% with the wipe.
- **Every frame of a sweep costs twice as much.** Both variants drawn whole, each throwing half away (Chronos: 24 ms against 10 to 12). Cull per piece (step 4). On the demo the draw calls average 1.06 times one watch over a pan, against 1.98 times with both whole.
- **Another copy of the product elsewhere gets cut too.** The variants' materials are shared with it, and the plane is infinite. Limit the wipe to a radius round the product (`distance(vWipeP, uWipeC) < 5.`).
- **The patch does nothing, or some materials lose an earlier patch.** three caches programs by `customProgramCacheKey`. Its default is the source text of `onBeforeCompile`, so once every material's `onBeforeCompile` is the same wrapper they can end up sharing one key and one program. Read the old key before wrapping and append to it.
- **A hand or a wheel vanishes on one side of the seam once the page has been open a while.** Its box was measured at load. After the minute hand has turned, the box no longer holds it, the cull hides it in the variant that should draw it, and you see through to whatever is behind. Bound a piece that turns in place with a sphere round its pivot (the module switches as soon as the piece's local transform changes). Found while extracting. The page's spheres had the same blind spot.
- **The seam reads as torn paper.** A noisy edge. Keep the plane straight and let the light do the work.
- **The two halves look like two different photographs.** Each variant kept its own exposure. Use one for the whole change.
- **The first pan stutters.** The patched programs compiled mid-pan. Draw every variant once behind the loader (step 5).
- **The seam pops on in the middle of the product.** The reach is shorter than the product's half-extent along the sweep. Measure it along every direction you use (the bracelet loop reaches almost 2 units behind the case).
- **The colour change feels laid over the camera move.** The plane ran on its own clock, or against the pan. Tie its offset to the camera's f and its normal to the camera's travel.
- **The copy names one edition while the watch shows another.** The copy had its own scroll maths. Read the sweep's own f.
- **Variants with different shapes show holes or wrong shadows.** The two culls only add up to the whole product when the shapes match, and depth materials don't discard. Patch `customDepthMaterial` the same way and drop the culling, or keep the shapes shared and vary only the materials.
- **Instanced pieces wipe in the wrong place.** `transformed` comes before the instance matrix. Use `modelMatrix * instanceMatrix * vec4(transformed, 1.0)` under `#ifdef USE_INSTANCING`.
- **A recorded take shows the copy arriving late.** CSS transitions keep wall time under a stepped clock. Drive the copy's opacity from f in JavaScript, as the demo does.

## Cost

Measured on the demo in headless Chrome at 1440 × 900, the Calibre C.01 (29 parts, 142 meshes):

| | |
| --- | --- |
| Draw calls at a rest | 145 (one watch, the finishing pass's 3 included) |
| Over a pan | 1.05 to 1.07 times one watch on average, peaking at 246 to 252 for the few frames the plane passes through the middle and crosses most of the 29 parts |
| Both whole (the first wipe) | 287 for the whole pan |
| Frame time | 6 to 8 ms at a rest and mid-sweep, varying more from run to run than between the two. Reported only (other Chrome sessions shared the GPU) |
| Shader | a dot product, a compare and a discard at the top of each fragment, one smoothstep for the seam. One extra program variant per material, compiled once |
| Memory | nothing extra: the variants share geometry, and each colourway's material set exists anyway |

Chronos measured 13.9 ms against 13.0 ms a frame for the whole collection against the turntable it replaced. Not measured: real phones, and products with thousands of pieces, where the per-piece test on the CPU starts to count (keep pieces coarse, a few dozen).

## Verify

- Mid-sweep, read the frame back and compare it with each variant drawn whole from the same camera: pixels whose surface lies ahead of the plane match the old variant, pixels behind it the new one (the demo: 99.7% or more on every pan).
- The pixels the seam brightens lie within about 0.06 units of the plane, on the incoming side, and within a few pixels of the line where the plane cuts the product on screen.
- The plane's normal runs with the camera's travel, in the world and on screen (cosine over 0.75 on every pan of the demo).
- Counted per mesh with `onBeforeRender`, only the two variants involved draw during a sweep, and one at a rest.
- Draw calls averaged over a pan stay near one product, and below both whole on every frame.
- Reduced motion: no pan, the next variant as a cut.

`node scripts/check-demo.mjs agent-skills/3d/colour-sweep` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)).
