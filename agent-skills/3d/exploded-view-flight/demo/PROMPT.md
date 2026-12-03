# Exploded View Flight demo prompts

## Minimal prompt

```text
Use $exploded-view-flight to open this product along its axis and fly the camera through it on scroll, in at the back and out at the front, with a stop and a name at each layer.
```

## Recreate the demo

Use `$exploded-view-flight` to build **Exploded View Flight** as one HTML file that opens by double-click. Three.js r180 from unpkg through an import map, Lenis bundled in, the watch from `agent-skills/3d/procedural-watch/assets/stage.js`. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The anatomy chapter of a dark luxury watch page: near-black `#0a0605` with a soft ember pool of light behind the watch, fine grain. Eyebrow "05 · The anatomy", headline "In the order it was built." in Marcellus with "built." in the accent `#e39a5c`, the chapter's paragraph and italic line in Manrope and Marcellus.
- On load the flight plays by itself. The closed Calibre C.01 from straight behind, then the bracelet slides straight up and down out of the lugs and the layers lift apart along the watch's axis while the camera comes round the left of the stack and in behind the caseback.
- Six stops, in the order the watch is built: caseback, mainplate and barrel, wheel train and balance, bridges, skeleton dial and hands, sapphire crystal. At each the camera stands still while one or two names appear on their layers, each with a line on what it does, on a dot with a vertical leader. They are gone before the camera moves on.
- The headline and paragraph go out as the camera leaves the caseback and come back when it pulls out past the crystal to a calm view of the whole stack from the dial's side.
- Scrolling, or the Flight slider, takes over from the autoplay at any moment.
- A panel bottom left names the technique and its stack and holds Replay, Slow motion (a quarter speed), X-ray (a director's view of the camera's route round the stack, a numbered dot at each stop, a line to the point on the axis it looks at, the flying camera as a small frustum, and a trace of its speed along the scroll that drops to zero at every stop) and Path: Flight or First try (the whole opened stack from one fixed angle, behind and below, with the bracelet left on, and a dot per layer, hollow where another part stands in front of it).

### Implementation contract

- The route is data: per stop a target on the axis, a direction to stand in, a distance, a hold and a go, laid end to end along the scroll in units of 0.9 vh. The move between two stops is one half-cosine ease, so the camera stands still on each layer.
- Every name's dot is tested with a ray at its stop. If its pivot is hidden or over a gap it slides to the nearest visible point of its own layer.
- The copy's fade is driven by the scroll, not by a CSS transition.
- Under `prefers-reduced-motion: reduce`: no autoplay and no travel. It rests on the wheel train stop with its names, and the scroll cuts from stop to stop.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab with a visible focus ring, a clean console. `window.__demo` exposes the track, `at(s)`, `labels()` and `clearance()` for checks.

### Acceptance

- From the first stop to the last the camera never moves back toward the caseback, and it is still through every stop.
- At each stop the named layers are the ones nearest the line of sight, no dot is hidden behind another part, and the route stays outside every part's box.

## Remix prompt

```text
Use $exploded-view-flight on a product page for a running shoe: a procedural or modelled shoe whose outsole, midsole, footbed, upper and laces lift apart along a vertical axis (the laces and tongue leave first, sideways, before the layers lift). Fly the camera in from below the outsole and out above the collar, round the inside of the shoe, with a stop per layer and a name with one line on what it does ("Midsole · Foam that gives back 80% of each step"). Light, editorial page: off-white #F2F0EB, a near-black grotesk, one signal orange accent. Keep the route as data, the stop and move lengths (41 vh rests, 50 vh moves, in units of 0.9 vh), the half-cosine ease between stops, the name timing (in from 8 vh before a stop, out by 6 vh after it), stops 30 degrees off every flat layer, the copy hidden during the flight, the line-of-sight test and slide for every dot, the route-against-parts check and the reduced-motion stills exactly as the skill sets them.
```
