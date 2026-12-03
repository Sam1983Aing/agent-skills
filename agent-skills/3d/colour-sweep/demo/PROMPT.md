# Colour Sweep demo prompts

## Minimal prompt

```text
Use $colour-sweep to show this product's colourways as one product: the camera rests on a part, pans to the next, and the next colourway sweeps across behind a seam of light.
```

## Recreate the demo

Use `$colour-sweep` to build **Colour Sweep** as one standalone HTML file. Treat `index.html` as the reference for look, motion, layout and accessibility. The watch and its studio come from the `procedural-watch` skill (`assets/stage.js` and `assets/watch/`), bundled with `scripts/bundle-demo.mjs`, three.js r180 from unpkg through an import map.

### Experience

- Chapter 06 of a dark luxury watch page: near-black `#0a0605` with a pool of ember light `#43261a` behind the watch, fine grain. Left column: the eyebrow "06 · The collection" in DM Mono, the headline "Four editions." in Marcellus with "editions." in `#e39a5c`, one short story per edition in Manrope 15 px `#a08d78`, the edition's name and note under it, four small progress dashes.
- The Calibre C.01, very close, to the right of the copy. Four full copies, one per edition (Midnight, Glacier, Verde, Sable), stand at the same point, all but one hidden.
- The camera rests on the bezel at ten o'clock and the dial, then pans to the crown and the right flank, then the whole case at three-quarters, then the profile with the whole bracelet loop, then back to the bezel. Each pan takes 2.4 s on a smootherstep, each rest 2.6 s, and the first pan starts 1.4 s after load.
- On every pan the next edition sweeps across the watch in the direction the camera travels, behind a hairline of warm light. The seam crosses the watch face in about a third of a second, in the middle of the pan.
- The old story leaves as the sweep starts and the new one arrives once the seam is past the middle. The name goes out, then the next one comes in.
- A small panel names the technique and its stack and holds the controls: Next edition, Replay, Slow motion (five times slower), X-ray (the plane, its path, a dot on each part drawn twice, which edition each side keeps) and a Change switch between Wipe and Crossfade, the first try. One line of notes says what each does, and a stats line shows the draw calls now, for one watch and for both drawn whole.

### Implementation contract

- One self-contained HTML file. Google Fonts by link and three.js from unpkg are the only network requests.
- The watch builds behind a loading line painted first, then every edition is drawn once through the finishing pass before the first frame, so no program compiles mid-pan.
- Each edition's materials are patched once in `onBeforeCompile`: a discard against the plane at the top of the fragment shader, the seam as emissive light on the incoming side, its own `customProgramCacheKey`.
- Only the two editions involved are visible during a pan, one at a rest, and each part is drawn only in the edition it shows unless the plane crosses it.
- One tone-mapping exposure for the whole collection.
- The copy is driven from the same pan position as the sweep, in JavaScript.
- Under `prefers-reduced-motion: reduce`: a still at the first rest, Next edition cuts to the next rest, X-ray shows the next pan frozen halfway.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console. A `window.__demo` hook for checks.

### Acceptance

- Mid-sweep, pixels whose surface lies ahead of the plane match the old edition drawn whole from the same camera, and pixels behind it the new one, on every pan.
- The pixels the seam brightens lie on the plane and on the line where it cuts the watch on screen.
- The plane's normal runs with the camera's travel, in the world and on screen.
- Only the two editions involved draw during a sweep, and the draw calls averaged over a pan stay near one watch.
- The crossfade leaves most pixels a mix of both editions, the wipe leaves every pixel one edition.

## Remix prompt

```text
Use $colour-sweep on a product page for a running shoe in four colourways (Chalk, Ember, Moss, Ink): a light page, warm off-white #EDEAE3 with near-black type, a 3D shoe built from separate meshes (upper, midsole, outsole, laces, tongue, heel tab), and a scroll-driven chapter where the camera rests on the toe box, the side panel with the logo, the heel tab and the outsole, panning between them as the visitor scrolls. Make the seam a cooler white, about 1 mm wide at the shoe's scale, and give each colourway a short line of copy that follows the sweep. Keep the mechanism (all four shoes in one place, a discard against a moving plane in each colourway's shaders, the seam on the incoming side only), the plane's offset tied to the camera's progress with the smoothstep on top, the direction from the camera's travel, the culling per piece, one exposure, the warm-up behind the loader and the reduced-motion behaviour exactly as the skill sets them.
```
