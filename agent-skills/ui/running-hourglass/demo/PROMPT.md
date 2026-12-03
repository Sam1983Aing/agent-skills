# Running Hourglass demo prompts

## Minimal prompt

```text
Use $running-hourglass to make the hourglass in our logo run: honest sand over a minute, and a turn when you hover it.
```

## Recreate the demo

Use `$running-hourglass` to build **Running Hourglass** as one standalone HTML file with no build step and no animation library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A dark, warm luxury hero for a hand-wound skeleton watch. Near-black `#0a0605` with a soft ember pool of light, faint marble veins and fine grain.
- The header holds the Chronos mark at twice its page size (60 px): a bezel ring, a fainter inner ring and an hourglass drawn as a Z in the accent `#e39a5c`, beside "Chronos" in wide Marcellus capitals with "Haute horlogerie" under it. A small mono line says to hover the mark or Tab to it.
- The sand runs from the first frame, 38% into its minute: the top bulb's triangle shrinking about the neck, a heap rising from the floor, a dashed stream of grains between them, all at the accent at 62%.
- The hero copy under it: "The second / stands still." in Marcellus, a short Manrope paragraph, an italic proof line, and the dark Reserve pill with a polished rim.
- On the right, a loupe: the same glass about five times larger, drawn by the same code from the same state, with a run clock under it ("0:24 of 1:00 · 36 s of sand on top").
- Hovering the mark turns the glass over in 1.7 s with a weighted ease, and the sand carries on: what was in the heap is on top afterwards.
- A small panel names the technique and its stack and holds the controls: Replay, Slow motion (four times slower, sand and turn), X-ray (the full shapes dashed, the neck and the floor, the top, bottom and total volumes measured from the drawn paths, and a bar that always adds up to 100%) and a Turn switch between Carries on and Starts over (Chronos), with one line of notes.

### Implementation contract

- One self-contained HTML file. Google Fonts by link is the only network request.
- One number drives everything: the part of the run gone, from the clock every frame. The top is scaled about the neck by `0.82 * sqrt(1 - a)`, the heap from the floor by `a`, with SVG transform attributes, and only changed values are written.
- The clock is the document timeline divided by the Slow motion factor. `?run=` sets the run in seconds and `?at=` where it starts.
- Hover, a tap and keyboard focus (`:focus-visible` only) turn the glass. The mark is `aria-hidden` inside a named link.
- Under `prefers-reduced-motion: reduce`, show a still at 0.4 of the run with no stream, and never turn.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- The drawn top and heap add up to a full bulb within 0.2% at every frame, through a turn too.
- The top's area falls in a straight line, full to empty in the set run. After a hover, the top holds what the heap held.

## Remix prompt

```text
Use $running-hourglass on a candle maker's logo: a cream page #f3ece0, a slim ink-brown candle mark beside the name in a serif. The wax burns down over an hour (the body scaled up from its base by 1 - 0.8a, the flame riding its top, a drip growing with a), and when you hover the mark the flame leans away from the cursor and gutters, then stands again when you leave. Keep one number from the clock driving every shape, transforms with known sizes written only when they change, the pointer acting once on that number the way the real object would, the hover, focus-visible and tap handling, and the reduced-motion still exactly as the skill sets them.
```
