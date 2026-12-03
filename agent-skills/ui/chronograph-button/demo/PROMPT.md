# Chronograph Button demo prompts

## Minimal prompt

```text
Use $chronograph-button to replace the arrow on the Reserve button with a seconds dial that sweeps, ticks and flies back.
```

## Recreate the demo

Use `$chronograph-button` to build **Chronograph Button** as one standalone HTML file with no build step and no animation library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A dark, warm luxury hero for a hand-wound skeleton watch. Near-black `#0a0605` with a soft ember pool of light, faint marble veins and fine grain. The header holds the Chronos mark (an hourglass in a bezel ring) and the name in wide Marcellus capitals.
- The headline "The second / stands still." in Marcellus, about 86 px on desktop, the second line in the accent `#e39a5c`, a short Manrope paragraph in `#a08d78` and an italic proof line.
- The Reserve button is a dark pill with a polished rim (a light-to-dark gradient border like a watch bezel), 21 px Manrope, and where the arrow would be, a 20 px seconds dial: a hairline ring, four indices, a rose gold hand at twelve.
- On load the button plays its story once on its own: at 0.9 s the hand sweeps one full turn in 1.1 s, ticks on 6 degrees at 2.0, 3.0 and 4.0 s after arrival, then flies back to twelve in 0.55 s.
- On the right, a loupe: the same dial ten times larger in a polished disc, its hand copied from the button's every frame, with the four phases (At rest, Sweep 1.1 s, Tick 6° a second, Flyback 0.55 s) lighting up below as they play.
- A small panel names the technique and its stack and holds the controls: Replay, Slow motion (four times slower, ticks included), X-ray (a 60-mark seconds track and the pivot in the loupe, the rotation readout, the icon's box in the button) and an Icon switch between Seconds dial and Arrow (c01), with one line of notes.

### Implementation contract

- One self-contained HTML file. Google Fonts by link is the only network request.
- The hand turns with the CSS `rotate` property about `transform-origin: 8px 8px` with `transform-box: view-box`. The script sets absolute angles that only grow and names each move in `data-m`, and each name has its own transition.
- The ticks are counted from a clock inside `requestAnimationFrame`, never added on a timer. The clock is the document timeline divided by the Slow motion factor.
- Mouse hover, keyboard focus (`:focus-visible` only), and a tap (one sweep, no ticks) all work. The dial is `aria-hidden` and the button's name stays "Reserve".
- Under `prefers-reduced-motion: reduce`, no dial script runs and the hand stays at twelve.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- A real hover: 360 degrees at 1.1 s, then plateaus 6 degrees apart starting 2.0 s after arrival, one a second.
- Leaving flies back to the last whole turn within 0.55 s without moving forwards. Focus and blur do the same as hover and leave.

## Remix prompt

```text
Use $chronograph-button on a travel brand's "Plan your route" button: a pale sand page #efe7da, a deep green serif headline, and in place of the arrow a small compass whose needle swings from north to the destination's bearing (64 degrees) when you reach for the button, trembles 1.5 degrees either side while you stay, and swings back to north the short way round when you leave. Keep the three beats, the absolute targets with one named CSS transition per move, the stay beat counted from the clock inside requestAnimationFrame, the mouse, focus-visible and tap handling, and the reduced-motion still exactly as the skill sets them.
```
