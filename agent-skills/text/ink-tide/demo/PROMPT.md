# Ink Tide and Wind demo prompts

## Minimal prompt

```text
Use $ink-tide to keep the hero headline alive once its entrance is done: a soft band of light ink through the capitals every 7 seconds, and the italic accent line swaying letter by letter in a slow wind.
```

## Recreate the demo

Use `$ink-tide` to build **Ink Tide and Wind** as one standalone HTML file with no build step and no animation library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's drafting sheet: cream paper `#f4f1e9` with a faint 24 px grid, a thin ruled frame, small capital labels in the corners (01 FRONT ELEVATION with a red rule under it, FERROW 80, SCALE 1:50 · SHEET 3 OF 12). Ink `#171615`, red `#c8372d`, pine `#2f5a3f`.
- The hero, centred: the kicker FERROW | FOUR SITES, THREE CABINS with a glowing red square and four small site squares, the headline "WE DESIGN, BUILD / AND RUN CABINS / in wild places." (6 vw at 1440 px, the phone `clamp(36px, 10.5vw, 50px)`), two lines of Barlow Condensed 600 capitals at 0.96 em, "in" in Barlow 300, "wild places." in EB Garamond italic 500 at 1.06 em in pine, the sub line in two lines and the two buttons, Walk through the 50 and Build with us. The hero fades in over 0.6 s.
- At 0.8 s the idle starts and eases in over 1.6 s. Every 7 s a band 0.55 em either side of its centre runs through the first capital line in 2.94 s (cubic in and out), the second line 0.49 s behind. Under the band the heavy ink thins to 28% and the light weight of the same face shows.
- "wild places." sways all the time: each letter turns 1 to 2 degrees about its baseline and leans with it, one sway every 4.83 s, 0.45 rad behind the letter on its left, the gusts swelling and dropping.
- A panel bottom right (below the hero on narrow screens) names the technique and its stack and holds Replay, Slow motion (everything four times slower), X-ray (a red marker on each line where the band is, the light letters outlined in red, a dot on each accent letter's pivot, a readout of where each band is and the gust) and an Idle switch: Both, Tide, Wind, Still (the headline before), with one line of notes.

### Implementation contract

- One self-contained HTML file. Google Fonts by link is the only network request. Measure after the fonts load and again if they land late.
- Each capital word is the heavy text (real text) plus an aria-hidden light copy, each light letter centred on its heavy letter. The band lives in line coordinates and each word's mask subtracts the word's `offsetLeft`.
- "wild places." keeps its kerned text hidden for layout and screen readers, with aria-hidden copies placed on each letter's x and baseline.
- One clock, `document.timeline.currentTime` divided by the Slow motion factor. `window.__demo = { ready, idleAt, state, TIDE, WIND, replay, lines, fs }`. Presets `?idle=tide|wind|still&slow=1&xray=1&at=0.8`.
- Under `prefers-reduced-motion: reduce`, no split and no idle: the still headline.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.

### Acceptance

- Mid-pass, every heavy word of a line puts the band's centre on the same point of the line, within a pixel. The heavy ink is at 28% there.
- Frame by frame, line 1 runs from 0 to 2.94 s, line 2 from 0.49 s, and line 1 comes back at 7.00 s.
- Each accent letter turns at most 2°, with a skew of minus half its turn, and its phase is 0.45 rad behind its left neighbour.

## Remix prompt

```text
Use $ink-tide on the hero of Vinya Alta, a family vineyard on terraced slopes in Priorat. Warm paper #f2ede4, ink a deep claret black #2a1418, one olive #5d6b2f for the accent. Lay the hero out left aligned in the left half of the page, with a thin vertical rule beside it and a small label "Finca · 420 m" above the headline, instead of centred. The headline is "WE GROW, PRESS / AND POUR OUR WINE / on the terraces." in one h1: two lines of capitals in Oswald 600 (its 300 weight as the light ink), then "on the terraces." alone on the third line in an <em>, Cormorant Garamond italic 600 in olive. Under it a short line about forty years on the same slopes and a "Visit the cellar" button. The headline fades in, and once it is in, the idle starts. Keep Ink Tide (the band every 7 s, 0.49 s between lines, 2.94 s to cross with a cubic ease in and out, a band 0.55 em either side of its centre, the heavy ink down to 28% over the light weight, the light letters centred one by one and shown only while their line's band passes) and Wind on the em (each letter swinging both ways through upright, as far as 1.5 ± 0.5 degrees depending on the letter, 1.3 rad/s, 0.45 rad behind each letter on its left, the gust between half and full strength, rotate with a skew of minus half the turn about each letter's baseline), both easing in over 1.6 s, with the screen reader text, the reduced-motion still and the font-load wait exactly as the skill sets them.
```
