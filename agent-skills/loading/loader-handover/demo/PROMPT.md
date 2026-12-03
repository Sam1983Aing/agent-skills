# Loader Handover demo prompts

## Minimal prompt

```text
Use $loader-handover to turn this page's loader into pictures of its 3D hero that hand over to the live scene in the dark.
```

## Recreate the demo

Use `$loader-handover` to build **Loader Handover** as one HTML file built from sources (the procedural-watch skill's `assets/stage.js` for the watch and its studio, three.js r180 from unpkg by import map). Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The Chronos hero: near-black `#0a0605`, a pool of ember light `#43261a` behind the watch, Marcellus and Manrope, the accent `#e39a5c`. Copy: "Calibre C.01 · Frozen in time", "The second / stands still.", the lede and "Hand-wound · 21 jewels · 44 mm".
- First load: the loader is pictures of the Calibre C.01 face-on and close (1.7 units of height in a 26 degree lens, on the hands' pivot): the face without its hands or turning wheels at 22% brightness, five wheels at 22% turning -1, 1, -2, 3 and -5 times per turn of the minute hand, the two hands at full brightness, the minute hand turning in 1.6 s and the hour hand in 19.2 s. Two hairline rings of light with long trails run round the chapter ring and the bezel. The name and a progress line sit inside the inner ring. The watch is built meanwhile (4 to 6 s, the page blocked).
- After the build the live watch draws 250 ms under the loader, then the swap: the loader's background goes, the face and wheels fade over 0.4 s, and a black layer at 78% lies over the live watch. The hands spin on as pictures for 0.3 s, then glide to rest on 10:08:37 in 1.1 s, only ever slowing. At 70% of the landing the light spreads from the hands (2.2 s) and the camera pulls back to the case beside the copy (3.8 s). At 90% the live hands take over, cut out of the dark layer, following the live hands as the camera moves. The copy arrives during the pullback.
- A panel bottom left names the technique and its stack and holds Replay, Slow motion (4 times slower), Hold on the loader, X-ray (pictures tinted and rimmed cyan, the dark layer violet, the light's edge dashed, a timeline that flags the swap) and a Handover switch between In the dark and Crossfade, the first try, with one line of notes.

### Implementation contract

- The pictures are rendered from the same stage at the opening framing and the rest pose by a script, and inlined as WebP data URLs. The wheels are shot alone with the rest of the watch drawing depth only (drawn first) and glass and printing hidden.
- The loader's background is the page's backdrop with every colour times 0.22. The dark layer is exactly 1 minus the face's brightness.
- The pictures spin with Web Animations during the build. From the first frame after it, one clock read from `performance.now()` in requestAnimationFrame sets every angle, capped at 50 ms a frame. A `?step` mode moves only when told.
- Under `prefers-reduced-motion: reduce`: a still loader until the watch is built, then the hero at rest, lit, with the copy, and no running animation.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- With time stopped at the swap, the frames before and after differ by under 1.5 of 255 over the frame.
- The hands land on 10:08:37 and every wheel lands on its rest pose. The lit share of the dark layer grows without a step over about 2.2 s.
- The first try puts a second image of the watch on screen while the camera moves, and the handover in the dark doesn't.

## Remix prompt

```text
Use $loader-handover on a landing page for a perfume, "Ambre Nocturne", whose hero is a faceted glass bottle with amber liquid built in Three.js (it takes a few seconds to load its environment and geometry). Open on a close-up of the bottle's shoulder and cap. Render the loader's pictures from that camera with the liquid at its resting level: the bottle without the liquid at 22% brightness, and the liquid alone at full brightness, clipped by an inset that rises from empty to the rest level and starts again every 2.4 s while the scene loads. Hand over to the live bottle in the dark while the liquid is still rising, let it glide to the rest level, spread the light from the liquid's surface and pull back to the whole bottle beside the headline. Keep the brightness pair (0.22 and 0.78, the backdrop dimmed too), the 250 ms settle under the loader, the swap 0.3 s before the landing, the 1.1 s brake-only landing, the light and the pullback starting together at 70% of it, the live liquid taking over at 90%, 2.2 s of light, a 3.8 s pullback on 1 - (1-u)^4 (1+4u), clocks capped at 50 ms a frame and the reduced-motion still exactly as the skill sets them.
```
