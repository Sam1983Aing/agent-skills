# Frozen Letters demo prompts

## Minimal prompt

```text
Use $frozen-letters to give the hero headline and the paragraph under it the Frozen Letters entrance.
```

## Recreate the demo

Use `$frozen-letters` to build **Frozen Letters** as one standalone HTML file with no build step and no animation library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A dark, warm luxury hero for a hand-wound skeleton watch, "Calibre C.01 · Frozen in time". Near-black `#0a0605` with a soft ember pool of light where the product would sit, faint marble veins and fine grain.
- The headline "The second / stands still." in Marcellus, about 70 px on desktop, the second line in the accent `#e39a5c`. Its letters start scattered and blurred and set into words over about two seconds.
- Once every letter has landed, a thin warm-white band of light crosses the first line, then the second, 0.34 s later. Again every 14 seconds.
- The paragraph under it (Manrope 15 px, muted `#a08d78`) and the italic accent line arrive one line at a time, each line as one soft pass from left to right out of a faint blur, the words rising a third of an em.
- The eyebrow follows at 0.7 s and the Reserve button at 1.8 s. Everything has settled by about 2.4 s.
- A small panel bottom right names the technique and its stack and holds the controls: Replay, Slow motion (everything four times slower), X-ray (outlines every letter and word box) and a Paragraph switch between Line pass and Scattered, with one line of notes that says what each does.

### Implementation contract

- One self-contained HTML file. Google Fonts by link is the only network request, and the page measures after the fonts load.
- The hidden starting state goes on from a script in the head, before the first paint.
- Letters are measured with `offsetLeft` and `offsetTop`, never `getBoundingClientRect`, so the light and the line pass can be laid out while the letters are scattered.
- Screen readers get one plain copy of each line. The split letters are `aria-hidden`.
- Under `prefers-reduced-motion: reduce`, show the composed still at once with no light sweep.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- Mid-sweep, every letter in a line places the band's centre on the same point of that line, to within a pixel.
- In a paragraph line mid-pass, letters further left are further in. Scattered shows no such order.

## Remix prompt

```text
Use $frozen-letters on a light editorial page for a ceramic studio: cream #EDEAE3 background, a near-black serif headline "Made slowly, / fired once." with "fired once." in terracotta #b4532a, and a two-line intro paragraph in a grey sans. Make the light band a soft shadow-tinted sheen that suits light letters (keep the glowing glyph copy on top, darker glow colours), and play the entrance when the hero scrolls into view, with the letters drifting apart again when it leaves. Keep the layout measurement, the seeded scatter, the band timing (2.15 s, 0.34 s between lines, every 14 s), the line pass numbers (0.16 s between lines, 0.42 s across a line, 0.07 s jitter), the screen reader copy, the reduced-motion still and the font-load wait exactly as the skill sets them.
```
