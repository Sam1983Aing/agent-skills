---
name: procedural-watch
description: Build a believable luxury watch entirely in code with Three.js, no model file and no photograph. Real sizes in millimetres, a movement laid out from real tooth counts, machined parts made of profiled bands that each carry one finish, finishes (brushing, Côtes de Genève, perlage, polish) drawn in the shader in millimetre UVs, lit only by a studio of HDR softboxes, with exploded views, colourways and a ticking movement. Ships the Calibre C.01 from Chronos as a ready module plus the studio that shows it. Use for a procedural watch, a luxury watch or skeleton watch in Three.js, a watch made in code, a mechanical movement or gear train, a watch product page or configurator, watch colourways or editions, an exploded view of a watch, brushed or anisotropic metal on a product, a dress watch, diver or chronograph in WebGL, or "make this 3D product look like a luxury brand render".
---

# Procedural Watch

A complete mechanical watch built from code: Three.js r180, `MeshPhysicalMaterial` with one shader patch, PMREM. No GLB, no textures from disk, no photographs. The Calibre C.01 (44 mm skeleton, hand-wound, 29 parts, 559k triangles) is ready to use in [assets/watch/](assets/watch/), and [assets/stage.js](assets/stage.js) is the studio that shows it the way the page did.

Extracted from Chronos · Frozen in Time, where the watch was the whole page: the hero, the burst, the macro of the balance, the exploded study and four editions. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** you only need one metal to look right on an existing model (Meng's `3d-metal-material`, which this watch's finishes grew from), you have a scanned or modelled watch to integrate and LOD (`3d-high-poly-models`), or the watch looks soft on a retina screen (`3d-retina-resolution`). This skill is for building the object itself in code and keeping it editable as numbers. It needs a 3D hero: a still product photo does the same job for less if nothing has to move, open or change colour.

## Use it

```js
import { createStage, EDITIONS } from './procedural-watch/assets/stage.js'

await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))  // paint a loader first: the build blocks 1 to 6 s
const stage = createStage({ canvas: document.querySelector('canvas'), edition: 'midnight' })
stage.view({ yaw: -46, pitch: -28, distance: 9 })   // degrees, world units (1 unit = 21 mm). The studio turns with the yaw
let t = 0
stage.renderer.setAnimationLoop(() => { stage.watch.animate(t += 1 / 60); stage.render() })
stage.setEdition('glacier')                          // materials only, the geometry stays
stage.watch.explode(1)                               // the exploded study (0 is assembled)
```

`stage.watch` is `buildWatch(renderer)` from [assets/watch/index.js](assets/watch/index.js): `parts` (name, layer, object, home, study offset, burst direction), `explode(t)`, `animate(seconds)`, `setColorway(name, target)`, `clone(colorway, { light })`, `show(group, on)`, `setBracelet('loop' | 'flat')`, `glassCard(v)`, `setEnvRotation(euler)`, `info()`, `env`, `key`. The canvas is transparent and `stage` paints the page's pool of ember light behind it in CSS. Three.js comes from an import map (`three` and `three/addons/`). Built demo: [demo/index.html](demo/index.html).

## The mechanism

Three things make code read as a luxury watch. Take any one away and it reads as a toy.

1. **Real sizes and real mechanics.** Everything is in millimetres at real scale, the root scaled by 1/21. Wheel centres come from tooth counts and modules, every pair of overlapping wheels sits at its own height, screws and jewels have watchmaker sizes. The eye knows these proportions even when it can't name them.
2. **Machined geometry, one band per finish.** A part is an outline plus a list of bands round its edge (a polished chamfer, a grained flank, a lower chamfer), and each band keeps its own normals. The crisp line between a polished bevel and a brushed flank is what a watch photograph is made of. All geometry of one finish in a part merges into one mesh, so a part is a `Group` with one mesh per finish slot.
3. **Finishes drawn in the shader, lit only by a studio, with the reflections occluded.** UVs are millimetres and carry the grain direction. One shader patch draws brushing, circular graining, sunburst, perlage, Côtes de Genève and polish, steers the anisotropy per pixel and fades each pattern below its pixel footprint. Metal has no colour of its own, so the light is a scene of HDR softboxes prefiltered with PMREM, and three things stop that light reaching where it couldn't: a shadow-only key light, sky visibility baked per vertex, and contact shading from depth.

## Numbers (Chronos final)

| Part | Value | Why |
| --- | --- | --- |
| Units | mm, root scale 1/21 (`MM`), case 44 mm across the bezel flats, 10.8 mm thick | real sizes make tooth counts, jewels and screw heads believable |
| Train | barrel 72 → centre pinion 12, centre 80 → third pinion 10, third 75 → fourth pinion 10, fourth 80 → escape pinion 8, 15-tooth club escape | the fourth wheel turns once a minute (small seconds at 9), 18,000 vph, like a Unitas 6497 |
| Centre distance | module × (teeth + leaves) / 2. Modules 0.15, 0.115, 0.1, 0.085 | the third wheel's place is solved as a circle-circle intersection so the fourth lands at 9 o'clock |
| Tooth | addendum 1.32 m (an ogive, never a flat top), dedendum 1.55 m, radial flanks, rounded root | clock teeth, not gear-catalogue involutes |
| Machined outlines | straight bars and round bosses joined by a 0.45 smooth-min (about a 0.15 mm fillet) | a 1 mm blend read as melted to every judge (watch round 8) |
| Bevels | anglage 0.12 mm, rough 0.17 (was 0.05). Case arrises rounded in four facets (0.55 and 0.45 mm) | a mirror bevel shows each strip light as a dash, four facets always catch one |
| Chamfer rule | every corner radius larger than the deepest inset under it (bracelet: corners 1.05, lower chamfer 0.48) | a deeper inset folds into a white needle |
| Bracelet | 27.6 mm at the lug to 20.4 at the clasp, nine joints, bends weighted 1 + 3e^(-i/3), largest 32° (was 46°), ends cut back at half the bend plus 4° | a chain that can fold without links crashing |
| Hands | lume channel 0.3 mm in from each edge, sunk 0.075, a 0.12 ridge along the spine fading over the last 1.2 mm | full lume read as paint. A steep ridge lights one side and darkens the other |
| Brushing | lines about 0.004 mm apart (260 per mm), passes at 72 per mm, a weave at 18 per mm | three scales, each faded below 2 px |
| Côtes de Genève | stripes 2.1 mm wide at 0.52 rad, wheel radius 1.6 × the stripe, grain 130 per mm, a faint 34 per mm | stronger coarse grain read as wavy plastic (round 7) |
| Fade | `1 - smoothstep(.22, .65, fw * f)`: a pattern of f cycles per mm fades once a cycle is under about 2 px | no shimmer or moiré at any distance |
| Metal F0 | DLC .082, DLC on brushed links .118, rose gold (.95, .655, .585), platinum (.6, .61, .635), steel .6, rhodium .74, ruthenium .15 | conductors: metalness 1, colour is F0, no albedo |
| Studio | 15 HDR cards (overhead 14 × 9 at about 10, strips 8 to 9 with one cooler, a hot accent at 16, dim reflectors at 1 to 1.45) in a charcoal sweep, PMREM at 512 | metal shows only what it reflects |
| Exposure | NeutralToneMapping, 1.2 × Midnight 1.18, Glacier 1, Verde 1.06, Sable 0.96 | a black watch needs more light than platinum in the same studio |
| Occlusion | key shadow darkens the studio by 0.82 (movement), 0.45 (case), 0.28 (bracelet). Sky visibility: 40 directions, 256² depth maps, 1 byte per vertex | without it every recess glows (round 1, the demo's first try) |
| Pixels | device ratio capped at 2 desktop, 1.6 phones, inside 8 million pixels. MSAA 2 at 1.9 and up, else 4 | the cap at 1.75 drew the watch at 77% of the text's pixels (c03) |
| Exploded study | each layer its own step along the axis: back −16, plate 20, barrel 32, train 38 to 54, balance 60, bridges 72 to 87, dial 104, hands 113 to 119, crystal 128, bezel 139 mm. The page used 0.9 of it | an even stack reads as an engineering drawing |
| Balance | 2.5 Hz, amplitude 4.6 rad, escape steps half a tooth per beat with a 0.02 to 0.16 impulse | a watch that ticks instead of spins |

## Build it (how the module is made, to extend it)

### 1. Lay out the movement from tooth counts ([layout.js](assets/watch/layout.js))

```js
const dist = (m, a, b) => m * (a + b) / 2                        // centre distance of a wheel and its pinion
const BARREL = polar(C, dist(.15, 72, 12), 45)
const FOURTH = [-8.4, 0]                                          // under the small seconds at 9
const THIRD = circleIntersection(C, dist(.115, 80, 10), FOURTH, dist(.1, 75, 10))   // above the centre-fourth line
const ESCAPE = polar(FOURTH, dist(.085, 80, 8), -58)
```

Heights (`ZL`) come next: a wheel meets the pinion it drives at the same height, and two wheels that overlap in plan never share one. A debug view with the bridges hidden caught the third wheel sitting on the escape wheel once: the intersection had picked the wrong side.

### 2. The geometry kit ([geo.js](assets/watch/geo.js))

Every builder returns indexed geometry with position, normal and uv in millimetres, so pieces of one finish merge.

- `lathe(profile, slots, seg)`: a surface of revolution from `[radius, z]` points. Each segment is its own band (own normals, own slot). u runs round the circumference in mm, so circular graining just works. `smoothLathe` shares normals for domes and pivots.
- `prism({ outer, holes, outerEdge, holeEdge, top, bottom, uv, warp, shift })`: a machined plate. `edge([[inset, z], ...], slots)` lists the bands from the top face outward and down, and the same list goes round every hole. u on a flank is the arc length along the contour, so a flank's brushing runs round it. `warp(x, y, z)` bends it (a lug sloping to the bracelet), `shift` moves points by height (a link end cut back underneath).
- `sd.*` and `trace(field, x0, y0, x1, y1, cell, step)`: outlines as signed distance fields (circle, box, capsule, polygon, smooth union, cut), traced by marching squares into clean contours. The case is a circle smooth-unioned with four lug polygons (4.2 mm blend) and two crown guards (2.6 mm), minus the end-link slot.
- `fillet(points, radius)` rounds polygon corners. `untangle` collapses an inset ring where it would fold into a loop (the swallowtail that renders as a white needle).
- `meshCap` gives warped caps interior points (Delaunay): the case middle went from 605k triangles to 14k this way, with no visible change.
- `tube`, `strip` (hairspring, mainspring), `patch` (the crown's 38 flutes).
- `Batch`: `add(slot, geometry, matrix)`, `addMap(slotMap)`, `build(name, origin)` merges everything per slot into one mesh each.
- `addTangents(geometry)` after every merge, or brushed metal breaks into triangles (see gotchas).

```js
const b = new Batch()
b.addMap(prism({
  outer: fillet(dodecagon, 1.5, .12), holes: [circle(17.9, 256)],
  // polished chamfer, a 0.06 softened arris, polished, brushed flank, polished foot
  outerEdge: edge([[.56, 5.9], [.49, 5.875], [.04, 5.43], [0, 5.37], [0, 3.3], [.2, 3.1]],
                  ['bezel.polished', 'bezel.polished', 'bezel.polished', 'case.brushed', 'bezel.polished']),
  top: 'bezel.top', bottom: 'case.dark', uv: (x, y) => [x, y],
}))
parts.push({ name: 'Bezel', layer: 'bezel', batch: b, origin: [0, 0, 3.1], explode: [0, 0, 1] })
```

### 3. Finishes: one MeshPhysicalMaterial and a patch ([finish.js](assets/watch/finish.js))

A finish is a small record, keyed by a slot name the geometry uses:

```js
'mv.bridge': { kind: 'metal', color: F0.ruthenium, rough: .29, pattern: 'cotes', aniso: .57, grain: .11, tilt: .105, env: 1 }
```

`makeMaterial` turns it into a `MeshPhysicalMaterial` (metalness 1 and colour = F0 for metals) and `onBeforeCompile` adds, after `normal_fragment_maps`:

- the pattern for `pattern` (linear, circular, radial, perlage, cotes, frosted, polished), evaluated on `vFin = uv` in mm. Two are tiles drawn once on a canvas: perlage as overlapping punched swirls in 2.25 mm cells ([graining.js](assets/watch/graining.js)), and for polish a 12 mm square of short broken buffing traces under faint smears and micro scratches ([polish.js](assets/watch/polish.js)), because polish is never perfect,
- `roughness += spread * uGrain` and `normal += (T * tilt.x + B * tilt.y) * uTilt` in the tangent frame (vertex tangents when present),
- three's `anisotropyVector` replaced by `finA * uAniso`, so the highlight follows the grain per pixel: across the brushing for linear, round the centre for circular, tangential for a sunburst,
- every term multiplied by `fRes(fw, cyclesPerMm)`, where `fw` is the pixel's footprint in mm from `dFdx(uv)`.

Other kinds: `dielectric` (ceramic and lacquer, with clearcoat), `print` (a canvas drawn white on black used as `alphaMap`, `polygonOffset -2`), `lume`, `jewel` (ruby, ior 1.76, an inner reflection sampled through a short refracted path), `glass` (below).

Sapphire with an anti-reflective coat reflects under 1% face on, so a correct crystal is an invisible crystal. The glass shader writes only the light it adds, blends One and OneMinusSrcAlpha with `premultipliedAlpha = false`, and lays the photographer's card into the shader: a soft rectangular softbox in the upper left, a broad diagonal sheen and a lit bevel line.

The hairspring breathes in the vertex shader: each point turns by the balance angle times (1 − its distance along the strip / its length), so the collet end turns and the stud end stays. No geometry update per frame.

### 4. The studio ([env.js](assets/watch/env.js))

Fifteen planes with a soft-edged canvas texture each (a strip lamp behind silk: one bright edge, a long fall to black), additive and HDR (colour values 1 to 16), inside a charcoal sweep, rendered once into `PMREMGenerator.fromScene(scene, .004, .1, 60, { size: 512 })`. Watch space: dial +z, 12 o'clock +y, crown +x, the camera usually front left and low. Each card says in its comment what it is for (the overhead sheen on the crystal, two strips so curved edges carry two lines, a hot card for screw heads, dim reflectors so a black flank always holds a gradient). Change the light by moving cards and judging contact sheets, not by reasoning: the round 7 clasp and profile were picked from nine and eight studio rotations.

Each vertex also carries its assembled position (`studioPosition`, Int16 at 1/256 mm), and the reflection is looked up where the reflected ray meets a 5 unit sphere, so near cards shift across a flat panel instead of painting it one colour.

### 5. Occlusion, three ways

- **Shadow-only key light** (`watch.key`, intensity 0, 4096² map): `ENV_SHADOW` darkens the studio's light by its shadow, only on faces turned toward it.
- **Baked sky visibility** ([visibility.js](assets/watch/visibility.js)): one byte per vertex for the bracelet, case, plate and bridges, each assembly baked against its own triangles so an opened watch never carries a neighbour's shadow. `iblIrradiance *= sky`, `radiance *= mix(sky, sky², .36)`.
- **Contact shading** in [post.js](assets/post.js): eight depth taps in a golden-angle spiral, about 2 mm across.

After any change to the case, bracelet or movement geometry, rebake:

```bash
node agent-skills/3d/procedural-watch/scripts/bake-visibility.mjs --check   # which slots changed, writes nothing
node agent-skills/3d/procedural-watch/scripts/bake-visibility.mjs           # rewrites assets/watch/visibility.json
```

It runs in Node where `three` is installed, otherwise in headless Chrome through this repo's `scripts/cdp.mjs`. About 5 s. On the shipped assets it reproduces the file to the byte.

### 6. Parts, layers, explode and burst ([index.js](assets/watch/index.js))

Each builder returns specs: `{ name, layer, batch, origin, explode }`. `buildWatch` builds each into a `Group` at its origin, attaches `studioPosition`, tangents and visibility, sets shadows, and records per part `home`, `study` (the exploded offset: `STUDY_PART[name] || STUDY[layer]`, mm along the axis) and `burst` (its own direction plus 0.045 × its distance from the axis, for a slow-motion explosion that fans out). Layers are the assembly layers: `case`, `bezel`, `bezelScrews`, `crystal`, `crown`, `back`, `backScrews`, `bracelet`, `dial`, `hands`, `handMinute`, `handSeconds`, `plate`, `barrel`, `train`, `balance`, `bridges`, `motion`. The page's study moved the bracelet out sideways first, then lifted the layers (the demo does the same).

### 7. Time

`animate(s)` shows 10:08:37 plus s. The escape wheel steps half a tooth per beat, and every other wheel follows through the real ratios: `fourth = -escape / 10`, `third = -fourth * 10 / 75`, `centre = -third * 10 / 80`, `barrel = -centre * 12 / 72`. The seconds hand steps five times a second. The balance swings `4.6 sin(2π 2.5 s + .4)`.

### 8. Colourways

`COLORWAYS[name][slot]` holds a finish for every slot. `materialSet(name)` builds one material per slot once and caches it, and `setColorway(name, target)` walks the meshes and assigns `set.get(mesh.userData.slot)`. Geometry is never touched, so switching is instant and every copy made by `clone()` shares the same buffers. `clone(cw, { light: true })` also hides jewels, screws, chatons, print and the hairspring: about 40% fewer draw calls for a watch seen far away.

### 9. The stage ([stage.js](assets/stage.js))

Renderer (transparent, NeutralToneMapping, PCF soft shadows redrawn every second frame), the watch, its studio as `scene.environment`, the key light following the camera's yaw, the exposure per edition, the pixel rule, and the finishing pass. `view()` turns the studio with the yaw (`env = 0.3 + yaw − hero yaw`) so whatever faces the lens is lit as the hero angle was tuned. `post.js` keeps contact shading, a faint glow above an energy of 2.25 and local reflections of neighbouring parts, and leaves out the lens blur.

## Adapt it

**Add a part.** Write a builder that returns specs, pass it as `buildWatch(renderer, { extra: [() => specs] })` (or `createStage({ watch: { extra } })`), name its layer, add the layer to `STUDY` in index.js so it opens with the rest, and use slot names every colourway already has (or add the slot to each). If it belongs to the case, bracelet or plates, add it to `bakedParts()` in [scripts/visibility-core.js](scripts/visibility-core.js) and rebake.

**A dress watch** (39 mm, thin, polished, leather strap):
- `case.js`: `caseOutline` becomes a round body with four slim curved horns (smaller `LUG.halfWidth`, a 1 to 2 mm blend), `Z` thinner (case top about 2, bezel top about 3.6). The bezel becomes a polished `lathe` profile, so the dodecagon prism and the `Bezel screws` part go (and their `STUDY` entries).
- Crystal: raise the dome from 0.065 mm to about 0.8.
- `dial.js`: a closed dial, one `prism` disc with `pattern: 'radial'` (sunburst) or a lacquer `dielectric` with clearcoat, the printing drawn into the `dialPrint` canvas. The movement then shows only through the back.
- Hands: `batonHand(length, w0, w1, ...)` with a narrower blade, no lume channel, `hand.metal` polished gold.
- Bracelet: replace `buildBracelet` with a strap from `patch` (a curved band with a stitched edge strip) and a buckle `prism`. Colourways: yellow gold `F0.yellowGold` or steel. Rebake.

**A diver** (42 mm, rotating bezel, 300 m):
- Bezel: a `prism` whose outline has 120 notches (an `sd` box cut repeated round a circle, then `trace`), a ceramic insert as a `dielectric` with clearcoat 1, its numerals in a canvas `print` like the dial's, and a lume pip.
- Case: bigger crown guards (the `guard` polygon in `caseOutline`), `Z` up by about 1.5 mm.
- Dial: closed and matte, large applied lume plots, `dial.lume` emissive raised.
- Hands: sword or Mercedes outlines through `sd.polygon` and `trace`, wide lume.
- Bracelet: keep `buildBracelet`, set `W0`, `WA` and `TOP`, and brush the centre row (`brace.center` with `pattern: 'linear'`).

**A chronograph** (pushers, three subdials):
- `layout.js` gains the chronograph runner on the fourth wheel's arbor.
- Case: two pushers, `lathe` profiles like the crown at ±30° from 3 o'clock, each with its own guard shape.
- Dial: three subdial rings, copies of the small-seconds ring code at 3, 6 and 9 (`sd.circle` cuts and a printed track each).
- Hands: a long central needle like the small seconds, and the subdial hands.
- Movement: a column wheel as a castellated `prism`, the coupling lever and clutch as SDF outlines. `animate` drives the chronograph hand when running. Every new part gets a layer and a `STUDY` step.

## Expensive gotchas (symptom first)

- **The page throws "Rebake watch visibility for Bracelet, 12 o'clock/brace.polished".** A builder's vertex count changed. Run `scripts/bake-visibility.mjs`. A change that keeps the count fails silently with slightly wrong shading, so rebake after those too.
- **Brushed metal creases at triangle edges, links cut like emeralds.** No tangent attribute, so the grain frame came from screen derivatives, constant per triangle (Chronos c03, Sam: "rough edges"). `addTangents` after every merge, with a fallback for vertices no triangle gives a tangent, or the shader normalises zero into black.
- **A white needle along a chamfer at a corner.** The inset is deeper than the corner radius and the ring folded into a loop. `untangle`, and corners rounder than the deepest inset (the bracelet's lower chamfer 0.75 against a 0.8 corner gave slivers under every link end).
- **The crystal can't be seen, whatever you tune.** `premultipliedAlpha = true` multiplied the glass's light by its alpha a second time, about 3.5% (four rounds). When a fix changes nothing at all, test the extreme: nothing changing means the pipe is broken.
- **The crystal is correct and still invisible.** Coated sapphire reflects under 1%. Add the card, the sheen and the lit bevel line in the shader. Physically correct is not the same as readable.
- **Recesses glow and the movement looks flat.** Image-based light ignores occlusion. The demo's Occlusion switch shows it: the watch's mean luminance rises 32% with the three occluders off.
- **Grain shimmers or moirés as the watch gets smaller.** A pattern drawn finer than a pixel. Fade every term with `fRes`.
- **The anglage reads as chains of dashed white beads.** Each strip light mirrored in a bevel polished to 0.05. Raise it to 0.12 to 0.17 so the lights run together.
- **Black DLC links crush to black holes.** DLC reflects 11 to 13%. F0 0.118 on a land rough enough (0.37) to spread the softboxes across it.
- **Plates and bridges look melted or organic.** A big smooth-union blend. Straight bars, round bosses, a 0.45 smooth-min.
- **Ice blue reads slate.** As a metal it reflects a dark studio. Make it a lacquer: a light dielectric under a clearcoat.
- **Links crash into each other near the lug.** The loop's bend was 46° at one joint. Lay the chain out joint by joint with the bend spread, then cut each end back by half the largest bend plus 4°.
- **Lume fills half of each index, gear teeth wear halos.** The lens blur at macro scale. Keep depth of field off close up (post.js has none).
- **The hands read as stickers.** A wide matte lume channel inside a hairline of metal. Narrow it, sink it, frame it with a polished inner bevel, steepen the ridge (c04).
- **The minute hand's tip looks soft.** The ridge was measured against the blade's full width and folded over the bevel at the point. Follow the tapering width and fade the ridge over the last 1.2 mm (c05).
- **Screw slots look random on a round bezel.** Parallel slots. Point every slot at the centre.
- **A flat white shape shows through the dial.** Normals flipped twice (a mirror transform, then by hand). Hide parts one at a time and read the pixel back: it finds the culprit in seconds.
- **The page freezes for seconds at load.** The build blocks the thread, then the first frame compiles 19 programs (about 1.5 s). Paint the loader first, wait two frames, build, then draw every mesh once behind the loader.

## Cost

Measured on an M1 Max in headless Chrome, Midnight, hero angle:

| | |
| --- | --- |
| Build | 3.8 to 4.1 s: movement 2.1 s (the SDF traces), dial 0.7, bracelet 0.4, case 0.4, merging 0.07, studio 0.06. Then about 1.5 s of shader compile on the first frame |
| Scene | 29 parts, 142 meshes, 45 materials in use, 19 programs, 526k vertices, 559k unique triangles |
| Draw calls | 145, or 282 on frames that redraw the shadow map. `clone(cw, { light: true })` cuts about 40% |
| Frame | 9.2 ms median at 2880 × 1800 (1440 × 900 at 2x), 5.4 to 6.5 ms at 1440 × 900. Shadow redraw about 0.1 ms, local reflections about 0.3 ms |
| Geometry memory | 30.6 MB: tangents 8, positions 6, normals 6, uv 4, studio positions 3, index 3.2, visibility 0.3 |
| Texture memory | dial print 3072² (about 50 MB with mips), caseback engraving 2048² (about 22 MB), PMREM 1536 × 2048 half float (about 25 MB), clasp engraving, polish and perlage tiles. The print canvases are the first thing to shrink on phones |
| Download | about 330 KB for the whole demo bundle (watch, stage and demo) plus three.js from the CDN |

Not measured: real phones (the page dropped to 1.6x and fewer contact taps there), and build time on a slow CPU, where the 2.1 s of movement tracing grows first.

## Where it stands, and where to push it

Two blind judges scored the watch at c01 against luxury brand renders, the lower score counting: bracelet 5.5, crystal 6, case 6.5, exploded study 6, dial and hands 7, movement 7, caseback 7, crown 7.5. The bar was 9. Sharper hands, the clean tip, tangents and 2x pixels came after (c02 to c05) and were never judged again. The judges' open notes say where the next points are:

- **Bracelet (5.5):** blocky "keycap" links, a slab clasp with a jigsaw notch instead of a folding mechanism, Midnight links greyer than the case. More bevel bands and rounder transitions on each link, a real double-fold clasp. `3d-high-poly-models` is the right companion for silhouettes and bevels.
- **Movement (7):** the hairspring reads as rings, the escape wheel's teeth as spikes rather than club teeth, the pallet stones as boxes, the rubies as oversized candy. Geometry first (club tooth profile, tighter flatter coils, a visible collet and stud, smaller stones).
- **Crystal (6):** a frosted disc in the exploded view. Dim `glassCard` for opened views and give the edge ring more of the work.
- **Metal and light:** when a finish reads as plastic, `3d-metal-material` (measured F0, card studio, worn edges) is where these finishes came from. Use it for a new alloy or a patina, then express the result as a finish record here.
- **Softness on retina:** `3d-retina-resolution`. The page's cap went from 1.75 to 2 with it.

## Verify

- It builds in under 15 s, with 29 parts and no NaN in any position, normal or tangent.
- In 60 s of `animate`, the fourth wheel turns exactly once and the centre wheel 1/60. In 0.2 s the escape wheel steps 12°. The hands start at 10:08:37.
- `explode(1)` moves every non-bracelet part along the axis only, in assembly order.
- A colourway swap keeps every geometry uuid and changes every material, and the first set comes back on return.
- A frame has a dark ground (corners under 0.05 luminance), the watch, and a few near-white highlights (a few hundred pixels, under 2% of the watch).
- With occlusion off the watch is brighter in the recesses.

`node scripts/check-demo.mjs agent-skills/3d/procedural-watch` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)).
