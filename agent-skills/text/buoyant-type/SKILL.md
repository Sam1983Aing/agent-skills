---
name: buoyant-type
description: A headline made of 3D letters floating in a glass wave tank, seen side-on through the glass with half of each letter above the water and half below. Send a swell and every letter is lifted, heeled and rocked by the water, then settles. Each letter is a floating body that samples a live shallow-water wave field under seven strips of its base, at half the density of water, so the bob and the tilt come from the water itself and not from an animation curve. Ships the Pelagic Lab tank as ready Three.js modules (wave field, letters, glass optics, bubbles, sound). Use for floating letters, buoyant type, a word floating in water, letters bobbing on waves, text in an aquarium or a wave tank, a wave or swell button that rocks a headline, a wave flume, buoyancy physics in three.js, buoys or blocks rocking on a wave, grab and dunk a letter, a waterline cutting through text, or "make it a big wave so everything moves".
---

# Buoyant Type

A word that floats, built in Three.js r180 with one `WebGLRenderer`, three passes and no model files, textures from disk or physics library. The physics is about 700 lines of plain JavaScript on typed arrays. The Pelagic Lab tank is ready to use in [assets/flume/](assets/flume/): the wave field and the floating bodies, the letters and their hull paint, the spar buoy, the glass optics, the bubbles and the sound.

Extracted from Pelagic Lab, a one-screen Neuform hero where the word BUOYANT floats in a lab wave flume with a calibrated buoy beside it. Sam approved v8 on 9 December 2026, the version where Send a swell became a wave train ("make it like big wave, so everything is moving"). The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** you need an open sea with a horizon and a camera that moves over it (Meng's `3d-ultra-realistic-water`, whose buoyancy is one height query per boat on a Gerstner spectrum), a harbour with docks and rain rings (Meng's `3d-harbour-water`), or 3D letters that stand still on the page in its own webfont (this repo's `timber-letters`). This skill is for type the water moves, seen through the side of a tank, where a hand or a button stirs the water and the letters answer.

## Use it

```js
import { createBuoyantType } from './buoyant-type/assets/flume/index.js'

const flume = createBuoyantType(document.querySelector('#stage'), {
  word: 'BUOYANT',                          // hand-drawn glyphs: B U O Y A N T. Any other letter needs font
  spar: { label: '025', font: 'Overpass' }, // the buoy after the word on wide screens, or false
  dock: document.querySelector('#dock'),    // the words in the water: it calms behind them, letters stay above them
  swellButton: document.querySelector('#btn-swell'),
  calmButton: document.querySelector('#btn-calm'),  // enabled only while the tank is stirred
})
if (!flume) showTheFallback()   // null without WebGL2

flume.swell(1)          // a wave train from the left (-1: from the right). No argument: they alternate
flume.dunk(3)           // shove the fourth letter under, the keyboard's way of grabbing one
flume.calm()
flume.tide(1)           // raise the water one step (0.12), -1 lowers it
flume.replay()          // the word sinks to the floor and surfaces again
flume.timeScale = 0.25  // the water, the letters and the bubbles all run on the tank's clock
flume.xray = true       // the waterline the letters feel, the seven strips under each, the moorings
flume.firstTry = true   // v7's single smaller crest, for teaching
```

The container must be positioned. The tank fills it: one canvas for the scene and one for the X-ray go inside. The canvas is focusable (`role="application"`) with keys: left and right send swells, up and down move the tide, Space or Enter dunks the next letter, Escape or Home calms. Style its ring with `.buoyant-canvas:focus-visible`. It writes `is-arrived` (the word has surfaced) and `is-stirred` on `opts.root` or the container, and calls `onArrive`, `onStirred`, `onSwell` and `onNoWebGL`. Paint the spar's label in a webfont only after `document.fonts.load('900 80px "YourFont"')`, because it is baked into a canvas texture. Other options: `palette`, `paint`, `topClearance` (px kept clear at the top, for a header), `audio: false`, `label`, `describedBy`.

**Any word.** Pass a three.js `Font` from `FontLoader` (a typeface JSON) as `font`. Each glyph is scaled so a capital H stands 1.84 units tall, centred on its own box, extruded and given the same paint. A space becomes an extra gap. Upper case reads best: the waterline paint sits at the middle of each letter's box, so a descender moves it.

```js
import { FontLoader } from 'three/addons/loaders/FontLoader.js'
const font = await new FontLoader().loadAsync('https://unpkg.com/three@0.180.0/examples/fonts/helvetiker_bold.typeface.json')
createBuoyantType(stage, { word: 'AHOY', font, spar: false, palette: { water: { surface: '#1f8fb0', mid: '#156f8c', deep: '#08303f', floor: '#0a3445' } } })
```

ES modules don't load from `file://`. Serve the page, or bundle it the way `scripts/bundle-demo.mjs` does. Built demo: [demo/index.html](demo/index.html).

## The mechanism

One thing makes it work. Take it away and the letters are stickers on a moving picture.

**Every letter is a floating body that reads the water under seven points of its base.** A 256-column shallow-water field (`eta`, the height, and `vel`, its vertical speed) runs along the glass from one end of the tank to the other. Each frame every letter splits its base into seven strips across 92% of its width, finds where the water is above each strip, and pushes each strip up by how deep it sits. The letters have half the density of water, so a strip's push is `2 g × submerged fraction` and the letter rests exactly half under. When a wave arrives, the strips on the crest side sit deeper than the others, so they push harder, and the difference across the width is the torque that heels the letter. Nothing tells a letter to tilt. The water does.

Three things come out of that one rule:

1. **Bob.** The vertical force is the sum of the strips minus gravity, plus a drag towards the water's own vertical speed. A crest lifts a letter, a trough drops it.
2. **Heel and rock.** The strip torque, plus a restoring pull towards the wave's own angle (stiffer the deeper the letter sits), minus angular damping. The letter is a damped body, so its tilt trails the wave. Measured: the tilt matches the wave's angle with a correlation of 0.97 when shifted by 383 ms, and only 0.5 with no shift. That lag is what makes the letters feel heavy.
3. **Two-way coupling.** A letter plunging faster than the water pushes ripples back into the field, a letter bursting up through the surface heaves a crest, and a dragged one leaves a wake. The bubbles ride the same field.

The swell itself is only new numbers in the field: a shaped packet written into `eta`, with `vel` derived from its slope so it travels, and the same solver carries it across the tank, off the far wall and back.

## Numbers (Pelagic Lab v8)

| Part | Value | Why |
| --- | --- | --- |
| Wave field | 256 columns spanning the visible back wall. 6 substeps a frame, dt clamped to 1 to 33 ms | the columns are about 0.07 units apart, finer than a letter's strips |
| Solver | acceleration = 64² × Laplacian − 40 × biharmonic − 1.45 η − (0.62 + sponge) × vel. Sponge e² × 2.6 over the last 10 columns at each end. Velocity smoothed 0.972 / 0.014 / 0.014. η clamped ±1.48, vel ±10 | the biharmonic term and the smoothing kill grid noise, the sponges let a wave reflect without ringing forever |
| Idle | a wave-maker at each end over 14 columns: left 0.044 sin(1.65 t) + 0.016 cos(2.55 t), right −0.038 sin(1.65 t − 0.9) | the letters breathe at rest. Off under reduced motion |
| Bodies | gravity 15.8. 7 strips over 0.92 of the width. Strip lift 2 × 15.8 × submerged fraction. Drag (water vy − strip vy) × (1.2 + 5.6 × fraction). vy × exp(−dt (0.45 + 1.8 × fraction)) | half density, so half under at rest (checked: 50% for every letter) |
| Heel | strip torque × 18.5 × 0.055 (spar 22). Restoring (wave angle × 1.08 − tilt) × 14.5 × (0.25 + 0.95 × fraction), spar 1.22 and 18. Damping 2.2 + 3.8 × fraction | tilt follows the wave 383 ms behind, correlation 0.97 |
| Tilt caps | 0.6 rad (34°) wide, 0.48 (27.5°) tall, the spar 0.42 (24°). First try 0.4 | the spar's 1.9 unit mast would swing out of frame |
| Drift | surge −slope × 5.2 × fraction, a mooring spring of 7.2 to the letter's anchor, vx × exp(−3.6 dt). Past 0.32 (tall 0.14) the outward speed flips to −0.2 × and the letter glides back at exp(−6 dt) | a letter rides the wave and comes home, never teleports |
| Neighbours | kept (w₁ + w₂) / 2 + 0.07 apart, 0.14 less when the right one tucks under (YA, AT, VA...) | heeled letters never pass through each other |
| Soft ceiling and floor | above `visibleTopY − (half height + 0.35)` a letter is eased down at exp(−14 dt) and its upward speed killed at exp(−30 dt). From 2.5 s after it surfaces, the same at 12 above the dock's top + half height + 0.3 | a big crest can throw a letter, never off screen or onto the sentence |
| Swell (wave train) | starts 0.55 of the half width from the near end. Lead `(cos 4.4u − 0.42 sin 4.4u) e^(−2.6u²)`, trail `0.55 cos(6(u + 0.42)) e^(−4(u + 0.42)²)`, the old water × 0.3. vel = −dir × c × dη/dx × 0.92, c = 64 columns a second. 120 bubbles | in the check: peak energy 1.07, letters lift 0.44 and heel 17° on average |
| Swell (first try) | one crest `(0.52 cos 4.4u − 0.22 sin 4.4u) e^(−3.4u²)` from 0.48, 72 bubbles | peak energy 0.62, lift 0.26, heel 12°. Sam: "just a little wave" |
| Letters | cap height 1.84, extruded 0.5, bevel 0.055 deep and 0.046 wide in 5 steps, creased normals at 35° | the curves read smooth, the corners of A, N, T, Y stay sharp |
| Spacing | 0.24 between letters wide, 0.16 tall. Overhanging pairs 0.26 (tall 0.22) closer. Spar centre 0.64 past the last letter | at the ends of the word the camera sees about 0.15 of each side wall |
| Paint | slate #181D22 at the line to #2A333B at the crown, orange #FF4F17 from exactly the line down, a #F4F7FA stripe at +0.026, a wet band 0.14 tall that is darker (× 0.68) and glossier (roughness 0.1). Clearcoat 0.6, side walls satin (roughness 0.62) | under water the specular drops to 12%, as a painted block in water barely reflects |
| Camera | fov 25, z at least 15.55, else (word half width + 0.97, tall + 0.64) / (tan 12.5° × aspect). Far plane z + 14 | the word always fits with room to heel |
| Tank | glass at z 1.15, back wall at −2.15, floor −3.4. Tall (aspect under 0.8): waterline at 33% from the top, no spar, the floor's front edge just below the screen | |
| Entrance | each letter let go from the floor (at most 3.4 below the line, 1.95 tall) from 0.55 s, 0.11 s apart, the spar 0.16 s later. `is-arrived` 0.9 s after the last release | the word surfaces by its own buoyancy, then the words around it |
| Optics | meniscus bead 1.35 px wide (+ 1.75 × foam), refraction lift 0.0048 e^(−2.15 depth), sideways slope term 0.01, dispersion ±6%, Beer-Lambert (0.38, 0.11, 0.09) × 0.68 per unit of water, god rays 12 steps at half resolution | |
| Renderer | scene pass HalfFloat at 1.5 to 2 × the CSS size, canvas device ratio up to 2, quality steps down 0.125 after 90 frames averaging over 26 ms and back up under 18 | |

## Build it (how the modules are made, to change them)

### 1. The water ([wave-flume.js](assets/flume/wave-flume.js))

`WaveFlumeSimulation` holds `eta`, `vel`, `slope`, `foam` and `zPhase` (a cross-tank ripple for the 3D water sheet) as `Float32Array(256)`, and packs them each frame into one 256 × 1 RGBA float texture that every shader reads. `sampleEtaAtWorldX(x)` maps world x across `flumeHalfWidth` to a column and lerps. Keep `flumeHalfWidth` equal to the visible back wall's half width, so the field covers exactly what you see.

### 2. The bodies (same file, `stepBuoyantRigidBodies`)

```js
for (let s = 0; s < 7; s++) {
  const u = (s / 6 - 0.5) * 2 * b.width * 0.46                     // along the base
  const x = b.x + u * Math.cos(b.rotZ)
  const bottom = b.y + u * Math.sin(b.rotZ) - b.draftHalfHeight
  const water = this.baseWaterY + this.sampleEtaAtWorldX(x)
  const frac = clamp((water - bottom) / (2 * b.draftHalfHeight), 0, 1)  // how much of the body is under here
  const lift = 2 * GRAVITY * frac                                    // half density: rests at frac 0.5
  up += (lift + (waterVy - stripVy) * (1.2 + frac * 5.6)) / 7
  torque += (u / halfSpan) * (lift / 7) * (b.torqueGain * 0.055)    // deeper strips on one side tip it
}
```

`stripsOf(body)` returns the same seven samples for anything that wants to see them (the X-ray, the checks).

### 3. The swell (`sendSwell`)

Write the packet into `eta`, keep 30% of the water that was there, then set `vel` from the packet's slope with the sign of its direction. Without that velocity the packet splits into two halves running both ways. A burst of bubbles at the near end and a thump sell the moment.

### 4. The letters ([glyphs.js](assets/flume/glyphs.js))

`createBuoyantLetters(word, material, { font })` extrudes, centres each letter on its box and runs `toCreasedNormals`. `createHullMaterial(water, paint)` is a `MeshPhysicalMaterial` with an `onBeforeCompile` that reads the live wave texture to find the waterline at every fragment: the paint changes at the letter's middle (where the water sits at rest), the wet band follows the real water, and the specular fades where the fragment is under it.

### 5. The glass ([optics.js](assets/flume/optics.js))

Pass 1 draws the letters, the spar and the bubbles into a HalfFloat target with depth. Pass 2 marches 12 steps of god rays through the tank at half resolution, brighter under a crest. Pass 3 is one full-screen shader that finds the meniscus on the front glass, draws the receding water sheet above it, and below it refracts, tints and caustic-lights the 3D pass. The water's colours are `palette` (air: top, base, low, grid, water: surface, mid, deep, floor).

### 6. The frame ([index.js](assets/flume/index.js))

Lays the word out with optical spacing, fits the camera to it, sets the glass bounds a held or thrown letter must stay inside, the calm patch behind the dock and the floor below it, wires pointer, keys and buttons, and runs the loop (paused with the tab, idle under reduced motion once still).

## Adapt it

- **Another word.** Pass `font`. Short words leave more water round them, because the camera never comes closer than z 15.55. Long words back the camera off, so keep them under about ten letters.
- **No buoy.** `spar: false`. The word centres on its own.
- **Another water.** `palette.water` sets the whole column. The highlight colours (meniscus silver, caustics, crest glow) are near-white cyan in `optics.js` and suit most blue or green water. For a muddy or dark water, tint them there too.
- **Another paint.** `paint: { line, crown, below, stripe }`. Keep `below` saturated: the underwater halves are seen through the tint.
- **Heavier or lighter letters.** The density is in the strip lift: `2.0 * GRAVITY` is `GRAVITY / density`. At 0.5 they float half under. Move the paint split with it, it sits at the letter's middle.
- **A gentler swell.** Scale the lead and trail amplitudes together, or set `firstTry`. The caps and the soft ceiling keep anything bigger on screen.

## Expensive gotchas (symptom first)

- **The swell feels like a ripple.** One crest at half a unit only nudges a word that size. Sam, on v7: "it feels just a little wave". A lead crest of 1.0 with a trailing wave, and tilt caps raised to 0.6, moved everything (energy 0.62 to 1.07 in the check).
- **The whole word vanishes on a phone.** The camera backs off to fit the width (about 54 units at a portrait aspect) past a far plane of 45. Set `camera.far = camZ + 14`.
- **Neighbouring letters run into each other at the ends of the word.** The camera sees about 0.15 units of side wall there, more than a 0.12 gap. Space optically: 0.24, and tuck A under Y.
- **A second, ghostly word shows under the water.** The dark paint ran 0.24 below the line and the refraction lift repeated it. Start the underwater colour exactly at the letter's middle.
- **The letters look like pale glass under water.** They still mirror the studio's softboxes. Read the wave texture in the letter shader and drop the specular below the line.
- **The underwater halves slide sideways out of register in a swell.** The refraction took the surface slope at full strength. Looking through a vertical glass wall, the slope above barely shifts what's below. Keep the sideways term at 0.01.
- **A released letter snaps back to its place.** A hard clamp on the drift. Kill the outward speed and glide it home.
- **A big crest throws a letter off the top, or the buoy's mast off the side.** Add the soft ceiling and give the spar its own lower tilt cap.
- **The god rays read as flat haze.** The light field changed with depth, so every view ray averaged several shafts. A flume's waves run the width of the tank, so vary the field across the sun direction in the glass plane and only a little with depth.
- **A reduced-motion tank keeps drawing at 60 fps.** Residual slosh kept entraining bubbles. Entrain only above energy 0.05, and under reduced motion start with flat water and every body at the line.
- **The copy breaks the physics.** "Each letter weighs half as much as the water it pushes aside" is false: a floating body weighs exactly as much as the water it displaces. The true line: "Each letter weighs half as much as the same volume of water, so it floats with exactly half of itself below the line."
- **The letters lose their weight when the tilt is set straight from the slope.** That pins them to the wave with no lag. The strips and the damping are what make them heavy: let the tilt trail.
- **A long word shows a hard seam and a dark slab along the bottom of the screen.** Backing the camera off for the width lifts the tank floor's front edge into view. Keep the floor just below where the bottom of the screen meets the glass (the frame does this for wide screens, and portrait already did).
- **Letters outside BUOYANT throw.** Only those seven are drawn by hand. Pass a three.js `Font`.
- **Nothing moves in a hidden tab or a background preview.** `requestAnimationFrame` doesn't fire while hidden. Test a visible page, or step it with `flume.debug.advance(seconds)`.

## Cost

Measured in headless Chrome on an M-series Mac: 19 draw calls and 9 programs at 1440 × 900 (10 calls and 7 programs at 390 × 844, where the spar is hidden). About 127k triangles, most of them the 300 instanced bubbles, which sit at scale zero when idle. One step of the water and every body took 0.03 ms. GPU time was not measured. On paper the dearest part is the composite: a 10-step march for the water sheet near the meniscus and a 12-step god-ray march at half resolution, on top of four scene samples per channel below the line.

## Verify it

`node scripts/check-demo.mjs agent-skills/text/buoyant-type` steps the tank by hand at 1/60 s and measures: half of every letter under water at rest, a swell lifting (more than 0.2) and heeling (more than 7°) every letter, the tilt following the wave's angle (correlation over 0.85), the wave train beating the first try, every body on screen and above the sentence through two swells 0.7 s apart, pixels changing on the GPU, the controls, the keyboard and reduced motion.

## Where it stands

Checked headless in Chrome at 1440 × 900 and 390 × 844, and with reduced motion. The source page was also checked at 1512 × 944, 1280 × 640 and 375 × 812. Not checked in Safari, Firefox, on a real phone or with touch. The sound (the slosh bed, the thump, the bubble plops) was not judged. The `font` path was tried once, with AHOY THERE in three.js's helvetiker bold, new water and new paint: nine letters, each half under, swell and rest stills only.
