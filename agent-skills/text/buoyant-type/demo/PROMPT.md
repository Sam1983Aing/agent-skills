# Buoyant Type demo prompts

## Minimal prompt

```text
Use $buoyant-type to float the word in this hero in a glass wave tank, with a Send a swell button under the waterline.
```

## Recreate the demo

Use `$buoyant-type` to build **Buoyant Type** as one HTML page with the skill's `assets/flume/` modules, bundled so it opens from `file://`. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A lab wave flume seen side-on through its glass. Pale air above (`#F6F9FC` to `#ECF2F7` with a faint grid), teal water below (`#129BA6` at the surface to `#04353E` at depth) with the waterline at the middle of a wide screen and at 33% from the top of a phone.
- The word BUOYANT in the skill's hand-drawn glyphs, slate above the line and orange `#FF4F17` below it with a thin pale stripe at the line, followed on wide screens by a striped spar buoy marked 025 in Overpass 900. At load every letter lies on the tank floor and rises by its own buoyancy, 0.11 s apart from 0.55 s, then the words in the water fade in.
- Under the water, in Overpass: the sentence "Each letter weighs half as much as the same volume of water, so it floats with exactly half of itself below the line.", a Send a swell button, a Calm it button that is only enabled while the tank is stirred, and the hint "Or grab a letter and dunk it." When the tank has focus the hint becomes the key list.
- Send a swell launches the wave train from alternating ends: every letter lifts, heels up to 34° and rocks, the spar swings less, and the tank settles over a few seconds. Letters can be grabbed and dunked or thrown.
- A light glass panel top left names the technique ("Three.js r180 · wave field · buoyancy", Buoyant Type, one line on how it works) and holds the controls: Replay (the word sinks and surfaces again), Slow motion (a quarter speed), X-ray (the waterline each letter feels, its seven strips shaded by how deep they sit, and its mooring) and a Swell switch between Wave train and "One crest, the first try". One line of notes says what each does, and a small stats line shows the energy and the steepest heel.

### Implementation contract

- Three.js r180 by import map from unpkg and Overpass from Google Fonts are the only network requests. The spar's label is painted after Overpass 900 has loaded.
- Without WebGL2 the page shows the word as plain type over a still tank.
- The canvas is focusable with a visible ring: left and right send swells, up and down move the tide, Space dunks a letter, Esc calms.
- Under `prefers-reduced-motion: reduce`, no entrance and no idle swell: flat water, the word already afloat, nothing drawing until someone acts.
- 390 px to 1440 px with no sideways scroll and no letter ever above the screen or onto the sentence, a clean console.

### Acceptance

- At rest every letter is 50% under water, measured from its seven strips.
- A swell lifts every letter more than 0.2 units and heels it more than 7°, and each letter's tilt follows the water's angle under it with a correlation over 0.85 at some lag under 0.6 s.
- The wave train beats the first try: peak energy over 1.4 times higher.

## Remix prompt

```text
Use $buoyant-type for a hero for Ahoy, a sailing school on Lake Geneva: the word AHOY in a bold webfont through a three.js Font, no buoy, pale sky air #EEF3F6, lake water from #1F8FB0 at the surface to #08303F at the bottom, letters navy #1B2A4A above the line and sail yellow #F2C14E below it, one sentence and a "Send a wave" button under the waterline. Keep the wave field, the seven strips at half density, the wave train, the tilt caps, the soft ceiling, the camera fit, the keyboard and the reduced-motion still exactly as the skill sets them.
```
