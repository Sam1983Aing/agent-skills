# Quarter-Turn Maquette demo prompts

## Minimal prompt

```text
Use $quarter-turn-maquette to turn this maquette between its three models as the page scrolls, each built by its own scan as it comes round.
```

## Recreate the demo

Use `$quarter-turn-maquette` to build **Quarter-Turn Maquette** as one standalone HTML file: Three.js r180 from unpkg through an import map, everything else inline, no model files. Treat `index.html` (built from `src/`) as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's paper maquette on a dark cutting mat (`#1b1a19` desk, a faint 1 m grid): an L of two paper walls 10.4 m high meeting at a corner, a pinwheel of four plan sheets round it in paper `#f4f1e9` with ink `#171615` drawings and one red `#c8372d`.
- The Ferrow 50 stands in front of the walls (5.6 by 10.8 m, charred larch under black steel, a 45° roof). The Ferrow 80 (6.4 by 15 m, natural larch under graphite, a low gable) waits behind the section wall, turned +90° about the corner. The Ferrow 30 (an A-frame, 4.6 by 8 m, silvered larch under bronze) waits behind the elevation wall, turned −90°. The fourth quarter has a stand of model trees and a sheet titled "One way of building."
- A warm low sun from the front left, 17.5° up. The first screen shows the 50 for half a second, then an autoplay turns the maquette: out to the 80, which is built by a rising red scan as the camera arrives, past the trees, on to the 30 and its scan, and back to the 50. The whole turn takes about 12 s. A scroll or the Turn slider takes over.
- A title block card top left on paper (kicker "Ferrow 30 · 50 · 80", h1 "One way of building." with "building." in red, one line under it), a caption bottom left for each cabin at its rest (Barlow light, a Barlow Condensed kicker with a red rule, a chip with area and sleeps), and a dark panel top right naming the technique and its stack, with Replay, Slow motion, X-ray (a view from above: the four quarters, each cabin's box, the camera and the sun turning together), a switch between Quarter turn, Sun fixed and First try, the Turn slider and one line of notes.

### Implementation contract

- One file. Google Fonts by link (Barlow, Barlow Condensed) and three.js from unpkg are the only network requests. The canvas drawings wait for the fonts.
- Every waiting cabin is built where the 50 stands and put in a pivot at the corner, turned by its angle. The model never moves: the camera and the sun turn about the corner by the same angle, with the shadow box and `scene.environmentRotation`.
- Each cabin's materials share one scan height uniform, and its shadow caster gets the same height test. Everything is read off one value, the turn progress along the scroll.
- Animation runs on `requestAnimationFrame` timestamps. `window.__demo` exposes `ready`, `setTurn(f)` (which holds its `f` until the page is scrolled), `state()` and the measurement helpers used by `check.mjs`.
- Under `prefers-reduced-motion: reduce`, no autoplay: the scroll and the slider cut from rest to rest, each cabin already built, opening on the 80.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab with a visible focus ring, a clean console.

### Acceptance

- At the first view not one pixel of the 30 or the 80 reaches the screen.
- The camera's heading minus the sun's bearing stays constant over the whole turn.
- At each rest the camera and the sun, seen from that cabin's own frame, are where they were for the 50, and the paper under each cabin is equally bright.
- During a scan the highest visible point of the cabin sits at the scan height. The 80 is whole exactly at 90°.

## Remix prompt

```text
Use $quarter-turn-maquette for Holm, a made-up maker of garden studios, as one standalone HTML file with Three.js r180 from unpkg through an import map and no model files.

The scene: one pale concrete plinth (#d8d4cc) on a charcoal ground (#1f2321), and on it two board-formed concrete walls (#c6c1b8), 8 m high, meeting at a corner at the world origin. One runs from the corner along -x, the other along +z, and the first studio stands in the quarter between them (x < 0, z > 0), seen from the front left and a little above. Three studios, each built in code as a simple timber box with a glazed front, a door and a small deck: Studio M (4 x 6 m, mono-pitch roof, dark stained timber) stands in front of the walls and is the first view. Studio L (5 x 9 m, mono-pitch with a green sedum roof, pale timber) waits behind one wall, built where Studio M stands and turned +90 degrees about the corner. Studio S (3 x 4 m, flat roof, grey timber) waits behind the other wall, turned -90 degrees. The fourth quarter, at 180 degrees, holds three birch trees.

The page: the copy sits on the right this time. Kicker "Holm garden studios" in DM Mono, h1 "Room to think." in DM Sans light, one line under it. A caption for each studio at its rest, bottom right: Studio L "For a workshop.", Studio S "For one desk.", Studio M "For two desks." Amber #d9822b for the scan line, the kicker rule and the focus rings. A small control strip bottom left with Replay and a Turn slider.

The motion: the scroll drives the turn over 200 vh after a 12 vh lead on Studio M, with a short autoplay on load that the scroll takes over. Keep the skill's turn keys (rests at 90, 270 and 360 degrees, the passing beat at 180), the dolly (out 17 % for the long studio, in 10 % for the small one, 40 % out on a phone), a low warm sun from the front left about 17 degrees up that turns with the camera by the same angle (shadow box and environment too), each waiting studio fully hidden with its shadow until its own scan, the scan from 5 cm under the floor to 1.3 m over its highest point with an amber plane at the height, the scan windows (0.08 to 0.2 of the turn for the +90 studio, 0.46 to 0.6 for the -90 one), the captions keyed to the angle, the reduced-motion still and 390 to 1440 px with no sideways scroll, exactly as the skill sets them.

For testing, expose window.__demo = { ready, corner, products, scene, camera, renderer, setTurn, state }: ready is performance.now() when the motion starts, corner is [0, 0, 0], products is [{ name: 'studio-m', turn: 0 }, { name: 'studio-l', turn: 90 }, { name: 'studio-s', turn: -90 }] with each studio's root object named so scene.getObjectByName(name) finds it, setTurn(f) puts the camera, the sun, the scans and the captions at turn progress f (0 to 1) at once, with no smoothing and no autoplay, renders, and holds there until the page is scrolled, and state() returns { turnDeg, sunDeg, scan: { 'studio-m': height, 'studio-l': height, 'studio-s': height } } with each scan height in world metres.
```
