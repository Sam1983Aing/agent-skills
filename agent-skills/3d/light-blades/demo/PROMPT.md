# Scroll-Reactive Light Blades demo prompts

## Minimal prompt

```text
Use $light-blades to make the tall light blades in this Three.js hall answer the scroll.
```

## Recreate the demo

Use `$light-blades` to build **Scroll-Reactive Light Blades** as one HTML file, with the Calibre C.01 and its studio from `procedural-watch` (`assets/stage.js`), Lenis bundled in, and three.js r180 from unpkg through an import map. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A dark hall in the Chronos palette: near-black `#0a0605`, fog of the same colour closing in behind the watch, dark stone piers and floor that take a warm gradient beside each blade, and the watch floating over a plinth with a soft pool of light on its top.
- Eleven rows of blades 6.4 units apart, 10.5 units either side of the nave (6.2 on a phone), from y −7.43 to 21.6. Each is a white-hot tube in a warm halo with drifting smoke, the tint `(1, 0.85, 0.62)` moved 27% toward `#e39a5c`.
- The page scrolls 320 vh. The scroll (Lenis, duration 1.5, wheel × 0.9, then the camera's ease at 3.4 a second) arcs the camera round the watch from 32° left to 32° right (16° on a phone), so a few blades stand behind it in every frame.
- On load the camera comes round to the middle in 3.4 s as if the visitor had scrolled: the pulses rush up the blades, then settle to a slow drift.
- The copy, top left: "Calibre C.01 · The hall", the headline "The second / it let go." in Marcellus with "let go." in `#e39a5c`, a lede in Manrope, and a cue "Scroll to move through the hall". A soft shade behind the copy.
- A panel bottom left names the technique and its stack and holds Replay (the whole walk in 5.2 s, then a rest), Slow motion (everything on a quarter-speed clock), X-ray (a chart of the last 4 s: the scroll speed, the blade speed 0.17 s behind, the energy fading over 1.6 s, and the bands tinted in the accent) and a Blades switch between "Current" and "Static, the first try". A stats line shows speed, energy and flow.

### Implementation contract

- One file. Google Fonts by link and three.js on unpkg are the only network requests. The watch builds behind a loading line painted first.
- The signal reads the eased scroll, never the raw scroll: vel follows at rate 6, energy is max(|vel|, energy × e^(−1.4 dt)), flow += vel × dt × 6, full speed at 40 vh a second.
- One band term, `pow(0.5 + 0.5 sin(y × 0.55 − flow × 1.15 − time × 0.25 + seed × 2π), 12)` brightened by 0.45 + 1.4 × energy, in both the halo and the tube, with one seed per blade from its position. The halo's band × 0.75.
- All blades in four draw calls (halo instanced, tubes, rails and fittings merged). Three uniforms a frame.
- Under `prefers-reduced-motion: reduce`: no opening walk, no pulses, the scroll moves the camera with no ease and the blades hold still, with a note that says so.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.
- `window.__demo` exposes `ready`, `state`, `freeze()`, `at(u)`, `step(n, dt, speed)`, `profile(n, { bandOnly })` and `perf()` for the checks.

### Acceptance

- A sudden full-speed scroll brings the blade speed to 63% in 0.17 s.
- On screen the pulses run up at about 13 units a second when scrolling down at full speed, down when scrolling up, 0.45 at rest, and brighter while scrolling.
- After a stop the energy is about half at 0.5 s and under a tenth at 2 s.
- The static blades and the reactive ones cost the same draw calls and frame time.

## Remix prompt

```text
Use $light-blades on a landing page for an electric car: a dark concrete tunnel (#08090b) with thin cool white LED strips running along both walls at waist and ceiling height, the car parked in the middle, and a white sans headline "Quiet is fast." with one line of copy. The scroll moves the camera along the tunnel toward the car with Lenis and an eased camera. Make the strips answer the scroll: the band runs along each strip toward the camera instead of up a blade, tinted 27% toward an electric blue accent #3aa0ff. Keep the signal (the eased scroll, full speed at 40 vh a second, follow 6, settle 1.4, flow gain 6), the band shape and its brightness (0.45 + 1.4 × energy, the halo at 0.75), one seed per strip shared by its glow and its tube, the soft ends and the fade near the lens, the few draw calls and the reduced-motion still exactly as the skill sets them.
```
