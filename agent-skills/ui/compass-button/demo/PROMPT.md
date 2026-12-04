# Compass Button demo prompts

## Minimal prompt

```text
Use $compass-button to put a small compass in the header's main button. The needle settles on north in a few swings when the page opens, points into the button on hover and keyboard focus, and swings when the page scrolls.
```

## Recreate the demo

Use `$compass-button` to build **Compass Button** as one standalone HTML file with no build step and no animation library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's paper: cream `#f4f1e9` with a faint 24 px drafting grid, ink `#171615`, second ink `#4a4744`, red `#c8372d`, pine `#2f5a3f`. Barlow 300 to 500 for text, Barlow Condensed 400 to 600 in letter-spaced capitals for labels, EB Garamond italic for "wild places.".
- A fixed header on the paper: the Ferrow mark (three squares and a red diagonal) and FERROW, the nav (About, Cabins, Stays, Build with us), and the ink button "Book a stay | from $240". A brass compass medallion, 30 px, sits half outside the button's left edge.
- On load the needle opens 140° off north and settles in swings of −59, 25, −10, 4 degrees, one every 1.12 s. At 4.2 s the demo reaches for the button on its own (the button fills red, the needle swings to 128° and settles on 90°, into the label), and lets go at 7 s (back past north to −38° and settled).
- The hero on the left: the kicker FERROW, FOUR SITES, THREE CABINS, the headline "We design, build / and run cabins / in wild places." (two lines of condensed capitals, then the serif), the sub line and a hint "Hover Book a stay, Tab to it, or scroll the page".
- On the right, sticky: a loupe (the same compass ten times larger, its needle copying the button's every frame, the phase Settling, Pointing in or At rest, and a readout of angle, speed and target), a plot of the needle angle and its target over the last 6 s, and the panel.
- The panel names the technique and its stack and holds Replay (picks it up again at 140°), Slow motion (four times slower), X-ray (the target line in the loupe, the button's three layers outlined), Drift (Ferrow's ±4° wandering target, on by default) and a Face switch between With depth and Flat (the first try, a 16 px line icon), with one line of notes.
- Below the fold, PLAN · 1:50 and the three cabins, so the page scrolls and the scroll pushes the needle.

### Implementation contract

- One self-contained HTML file. Google Fonts by link is the only network request.
- The needle is a damped spring stepped in slices of at most 1/240 s: stiffness 34, damping 3.1. Hover and focus move its target to 90°, a scroll adds `clamp(dy / dt, ±1.6 px/ms) × 70` to its speed, a tap adds 280.
- With Drift off it stops asking for animation frames once it is within 0.1° of north and slower than 1° a second.
- The drop shadow sits on a group around the needle, never on the rotating element.
- The clock is `document.timeline.currentTime` divided by the Slow motion factor. `window.__demo = { ready, compass, frames, replay, reach, leave }`. URL presets `?face=flat&slow=1&xray=1&drift=0&auto=0&start=0`.
- Under `prefers-reduced-motion: reduce`, no loop and no lean: the needle rests on north.
- 390 px to 1440 px with no sideways scroll (on a phone the loupe comes first, the price hides), every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- The needle's angle, sampled every frame, swings back from 140° in alternating swings each 0.42 of the one before, 1.12 s apart, inside 1° of north by 3.2 s.
- With Drift off, no animation frame is requested once it rests.
- A real hover swings it past 90° and settles it there within 3° by 2.6 s. Keyboard focus does the same.

## Remix prompt

```text
Use $compass-button on a landing page for Hütte, a network of mountain huts in the Alps that you book bunk by bunk. A dark slate page (#1d2427) with snow-white type (#eef0ec), glacier blue (#8fb3c4) for small labels and one signal orange (#e5672d). The headline "Sleep above the clouds." in a heavy grotesk, a short line about twelve huts between 2,100 and 3,200 m, and a second section below it listing four huts with their altitude, so the page scrolls. The compass is not in a header: it sits in the hero's main button, a wide orange pill "Reserve a bunk", as a steel medallion (a brushed grey gradient instead of brass) set half outside the pill's left edge, with a dark recessed card, 24 ticks, an N, a red and white needle, glass over it and the pill leaning toward the pointer. Mark the pill with data-compass and the element that rotates with data-needle, and set window.__demo = { ready: performance.now() } the moment the needle starts. Turn the drift off, so the needle comes to rest and stops asking for frames. Keep the spring (stiffness 34, damping 3.1, fixed steps of 1/240 s), the start 140° off north, the hover and keyboard focus bearing of 90° into the label, the scroll push (70 per px/ms, capped at 1.6 px/ms), the tap flick, the shadow on a group that does not turn, the lean (at most 5° and 3.5°), the reduced-motion still on north and the accessible name exactly as the skill sets them.
```
