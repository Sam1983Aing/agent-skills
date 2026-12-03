# Procedural Watch demo prompts

## Minimal prompt

```text
Use $procedural-watch to put the Calibre C.01, built in code and lit by its own studio, in the hero of this page, slowly turning, with an edition switch.
```

## Recreate the demo

Use `$procedural-watch` to build **Procedural Watch** as one HTML file that opens by double-click, bundled from `demo/src/` with this repo's `scripts/bundle-demo.mjs` (three.js r180 from unpkg through an import map, everything else inline). Import `createStage` from `assets/stage.js`. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The Chronos page's look: near-black `#0a0605`, a pool of ember light `#43261a` behind the watch, Marcellus for the headline, Manrope for the copy, DM Mono for labels, accent `#e39a5c`.
- A left column with the eyebrow "Calibre C.01 · Made in code", the headline "Every part, / in millimetres." (the second line in the accent), one line of copy and "18 000 vph · 21 jewels · 44 mm", then a panel naming the technique and its stack (Three.js r180 · MeshPhysicalMaterial · PMREM · no model files). The watch fills the rest.
- "Building 29 parts in code" shows while the build blocks the page (about 4 s). Then the watch arrives as the exploded study, seen from the dial's side 34 degrees off its axis, holds for 0.5 s and closes over 2.8 s while the camera comes round to the hero angle (front left, low). The bracelet slides back in last.
- After that it turns at 6 degrees a second, the studio turning with it, the hands at real time from 10:08:37 and the balance at 2.5 Hz. Drag turns it, and the turntable resumes 2.5 s after letting go.
- Controls: Replay (the assembly again), Slow motion (one eighth: the escape wheel's steps become visible), X-ray (every assembly layer in its own colour, the stack opened and stood upright, each layer named left and right of it without overlaps), Edition (Midnight, Glacier, Verde, Sable, materials only), an Explode slider, and Occlusion On or "Off, the first try".
- A note line says what the last control did, and a stats line gives parts, meshes, triangles and the build time.

### Implementation contract

- Everything 3D comes from the skill's assets: `createStage({ canvas, edition })`, `stage.view`, `stage.render`, `stage.watch.animate`, `stage.watch.parts`, `stage.setEdition`.
- Paint the loading line before the build (two animation frames), then build.
- Under `prefers-reduced-motion: reduce`: assembled at once, no turntable, hands still at 10:08:37. The slider and X-ray still work, without tweens.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.
- `window.__demo` with a `ready` time and handles for the checks.

### Acceptance

- `node scripts/check-demo.mjs agent-skills/3d/procedural-watch` passes: build under 15 s, 29 parts, no NaN, the train's real ratios, the explode order, geometry kept across a colourway swap, a dark ground with a few near-white highlights, the first try measurably brighter, X-ray names that never overlap.

## Remix prompt

```text
Use $procedural-watch to build a 41 mm diver watch in code for a deep-sea expedition brand: a steel case with large crown guards, a 120-click rotating bezel with a black ceramic insert and printed minute numerals, a closed matte black dial with large lume plots and sword hands, and an Oyster-style bracelet with a brushed centre row. Show it on a navy page (#06101c, a cold blue pool of light, a white condensed sans) turning slowly, with a Steel and a Bronze edition. Keep the millimetre units and the 1/21 root scale, the geometry kit (lathe, prism with profiled edge bands, distance-field outlines, one mesh per finish), the finish records drawn in the shader in millimetre UVs with the pixel-footprint fade, the HDR card studio prefiltered with PMREM, the three occluders (shadow-only key light, baked sky visibility rebaked with scripts/bake-visibility.mjs, contact shading), colourways that swap materials only, the exploded study offsets per layer, and the stage's tone mapping and pixel rule exactly as the skill sets them.
```
