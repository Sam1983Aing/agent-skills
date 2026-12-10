---
name: letter-lamps
description: Hang a word as opal glass letter lamps on springy cords over a table, one lamp per person. Pull a letter down and it brightens like a dimmer, and its brightness alone decides which words of that person's quote are lit on the table, nearest the middle of the pool of light first. Let go past half way and it stays on, short of that it springs back. At rest the letters sway and bob slowly. Vanilla JavaScript, DOM and CSS clip-path, with one optional WebGL2 shader for the room light. Use for a team or about section, meet the team, founders, staff or chef quotes, testimonials as a physical tab switcher, a brand name hung as pendant lamps, hanging letters on cords that swing, sway and bob, pull to switch on, a pull-down dimmer, text revealed by light, a quote read by a spotlight, a word by word reveal from the centre, or a restaurant, bar, hotel or shop section.
---

# Letter Lamps

A word hung as lamps, one per person, built with plain DOM and CSS. Each letter is a polygon clipped out of three layers (a brass return, a glass rim, an opal core), and one WebGL2 fragment shader lights the room behind it. No canvas text, no animation library, no images. The Tafel lamps are ready to use in [assets/](assets/): the factory, 17 letters and the room light.

Extracted from TAFEL · By a Thread, the team section of a 24-seat restaurant by a canal in Utrecht. Tafel is Dutch for table, and its five people hang over theirs as the letters T A F E L. Sam asked for it as a skill on 10 December 2026, the morning after the round where the letters started to bounce and sway and the quotes started to light word by word. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the lamp is a real 3D pendant with a ball chain and cast shadows (this repo's `pull-cord-lamp`, Three.js), a light follows the cursor over an image (Meng's `reveal-hover-effect`), a paragraph lights word by word as you scroll (Meng's `scroll-scrubbed-word-reveal`), a highlight passes over a product by itself (this repo's `light-pass`), or a headline only needs a calm entrance (`frozen-letters`). This one is for choosing between a few people or items by pulling a physical thing, where the light you pull is also what lets you read.

## Use it

```js
import { createLetterLamps } from './letter-lamps/assets/letter-lamps.js'

const room = document.querySelector('.room')          // positioned. Holds the wall, the cloth and an optional canvas
const lamps = createLetterLamps(room, {
  word: 'TAFEL',                                       // up to 8 letters from A C D E F H I L M N O T U V X Y Z
  labels: ['Noor Haddad, front of house, the letter T', /* one per letter */],
  wall: room.querySelector('.wall'),                   // the lamps hang in it (it becomes the tablist)
  cloth: room.querySelector('.cloth'),                 // the quotes sit on it
  places: room.querySelectorAll('.place'),             // one <figure> per letter: <blockquote> + <figcaption>
  names: room.querySelectorAll('.who'),                // optional buttons in your copy, one per letter
  thread: room.querySelector('.thread'),               // optional underline that slides to the chosen name
  canvas: room.querySelector('#light'),                // optional. Without it (or without WebGL2) the room gets .no-gl
  light: { wall: [.12, .17, .15] },                    // optional room colours, sRGB 0 to 1 (see ROOM in room-light.js)
  current: 2,                                          // the lamp that comes on first
  fonts: document.fonts.load('400 46px "Mozilla Headline"'),   // measure the quotes after your webfont
  onSelect: (i) => {},
  onArrive: () => {},                                  // the moment the lamps start coming down
})

lamps.select(3)          // what a click, a name or the arrow keys do
lamps.replay()           // the lamps go up into the ceiling and come down again
lamps.timeScale = 0.25   // the cords, the swing, the bob and the light all run on the lamps' own clock
lamps.xray = true        // each word's distance, the ring of light, each lamp's brightness, the reach
lamps.firstTry = true    // Pull a Lamp: no spring, no bob, the quote fades in whole. For teaching
lamps.debug              // pause(), advance(ms), state(), sample(x, y): the hooks the checks use
```

The module builds the lamps and the ceiling roses itself and injects its own CSS once (`#ll-style`, classes `ll-*`). Your page owns the layout of the room (three rows: wall, cloth, the front of the table), the type of the quotes and everything else. The module writes `--ll-base` on the room (0 until the first lamp has lit, then 1) so you can fade in the copy under the table, and adds `ll-live` once the lamps exist. Recolour the cords with `--ll-cord`, `--ll-cord-dark` and `--ll-cord-mid` on the room. The lamps are a tablist: Tab reaches the lit one, and the arrow keys, Home and End choose another (focus follows). Built demo: [demo/index.html](demo/index.html), sources in [demo/src/](demo/src/).

## The mechanism

**How far you pull a letter is how bright it burns, and its brightness alone decides which words of its quote are lit.**

1. **The pull is a dimmer.** While you drag a lamp down, `lit = 0.75 × pull / reach`. Nothing else sets it. Let go past half the reach and the lamp is chosen and warms to 1. Short of that, `lit` falls to 0 and the cord's spring takes it back up.
2. **Every word knows its distance from the light.** Each word of a quote is its own span. Once laid out, its distance from the middle of its lamp's pool is measured in a pool squashed 1.7 times sideways (the light is an ellipse), then divided by the farthest word × 1.08, so `d` runs from 0 to about 0.93. The name under the quote gets `d = 1`.
3. **The brightness lights the words.** A word's light is `v = smoothstep((show − 0.62 d) / 0.38)`. As `show` rises from 0 to 1 the light spreads out from the middle of the quote, word by word, each one arriving out of a 6 px blur and a 5 px drop. Because it reads the brightness and nothing else, a half pull lights half a quote for free, the warm-up after a click reads it out, and a dimming lamp hides it from the edges in.
4. **One quote at a time.** The chosen lamp's quote is shown at `lit × (1 − other / 0.36)`, where `other` is the brightest of the other lamps. A pulled lamp's quote is shown at `(lit − 0.14) / 0.5`. So pulling another lamp clears the lit quote from its edges just as the new one starts from its middle.

Take away step 3 and you have a tab switcher with a fade (the demo's First try switch). Change the word, the colours and the quotes and every number above still holds.

What makes it a lamp rather than a picture of one:

- **It hangs.** Each lamp is a pendulum on its cord: `ω² = 9.81 / (0.0055 × cord length in px)`, so a longer cord swings slower (about 2.5 s on a desktop), damped at 0.9, with a small draft (0.017 rad) that never lets it stop. Along the cord the pull is a spring (`k 44, c 4`), so a lamp switched on by a click or a name drops and bounces three or four times, and one let go short of half springs back up the same way. A lamp held still at the bottom and let go just stays there. On top of that, a slow bob, `max(1.4 px, 3% of the letter's height) × sin`, each lamp on its own period between 5.4 and 6.8 s.
- **The glow follows the letter, not its box.** The clip-path is on the children (`.ll-side`, `.ll-glyph`, `.ll-core`), and the `drop-shadow` glow is a filter on their parent (`.ll-body`), so it takes the letter's outline.
- **Off, the glass is pale.** The unlit core is milky frosted glass, `#aca79f` to `#7e7a74` with a little grain, so the letters read on a dark wall before any of them is lit. The lit one is still the brightest thing on the page.

## Numbers (TAFEL · By a Thread, 9 December 2026)

| Part | Value | Why |
| --- | --- | --- |
| Letter size | unit = min((width − 2 × margin) / span, wall height × 0.4 / tall), at least 16 px. Height 1.22 units (1.5 below 640 px). Stroke 0.21 units. Gap 0.5 units (0.22 below 640 px) | the row fits the width and the wall, a phone gets taller letters |
| Margin | 4.6% of the width, 32 to 80 px (5%, 20 to 40 px below 1024) | |
| Reach | min(34% of the letter height, (wall − letter − 52) / 2), at least 16 px | how far a lamp can be pulled, the space left under it |
| Hang height | (wall − letter − reach) × 0.45 (× 0.58 below 640 px), at least 40 px | the cords take the top of the wall |
| Material | rim inset max(1, 6.5% of the stroke). Brass return max(1.5, 12% of the stroke) deep, shifted up to 0.9 × that toward the room's middle. Cap 52% × 34% of the stroke. Cord 5.6% of the stroke, at least 1.4 px. Ceiling rose 105% × 26% of the stroke | sign letters seen from below and from the middle of the room |
| Pendulum | 0.0055 m per px of cord, damping 0.9, clamp ±0.14 rad, draft 0.017 rad | calm, about 2.5 s a swing |
| Spring | k 44, c 4 on the pull. A click on the lit lamp kicks 150 px/s and nudges 0.07 rad. A name kicks 140 px/s (the nod, about 13 px). A cursor brushing past kicks up to 90 and nudges up to 0.14 | |
| Bob | max(1.4 px, 3% of the height) × sin(t × 2π / period + phase) × (0.75 + 0.25 sin(0.17 t)). Periods 5.4, 6.3, 5.8, 6.8, 6.1, 5.6, 6.5, 6.0 s | about 6 px each way on a desktop, never in step |
| Dimmer | lit = 0.75 × pull / reach while dragging. Past the reach the cord gives at 30%. Kept from 0.5 of the reach | the pull alone never reaches full brightness, choosing does |
| Warm-up | lit to 1 over 1050 ms (ease-out cubic) after 140 ms. The lamp that was on dims over 420 ms. Pre-light on hover: `--near` to 1 over 260 ms (the off glass brightens 26%) | 1050 is slow enough to watch the words arrive |
| Reveal | v = smoothstep((show − 0.62 d) / 0.38). Blur (1 − v) × 6 px, drop (1 − v) × 5 px. Distances in a pool squashed 1.7 sideways, over farthest × 1.08 | centre first, the name last |
| Handover | lit quote × (1 − other / 0.36). Pulled quote (lit − 0.14) / 0.5 | one quote readable at a time |
| Pool | rx = max(1.5 × letter width, 0.95 × drop + 0.45 × width, half the screen below 640 px), stretched so the quote's farthest corner sits at 62% of it. ry = 62% of the cloth's height. Centre 48% down the cloth. The quote's mask is the same ellipse and follows the swing | the quote is lit where the light lands |
| Quote measure | 440 px (360 below 1024), kept inside the margins | |
| Glow | lit: drop-shadow 0.22 × stroke at 95% `rgb(255 240 212)` and 1.15 × stroke at 62% `rgb(255 186 112)`. Off: a shadow 0.3 × stroke down, 0.5 × stroke blur, 40% black | |
| Arrival | each lamp drops from above the ceiling over 1.5 s (a decaying cosine settle), 110 ms apart from 120 ms, swinging ±0.05. The first lamp lights at 120 + 110 × (n − 1) + 1100 ms. `--ll-base` rises over 900 ms, 500 ms after that | the lamps arrive, then one is pulled down |
| Room light | wall albedo `[.275, .28, .285]` with a limewash mottle at 260, 70 and 14 px. Ambient `[.31, .325, .355]`. Halo 4.6, broad wash 0.75 over 260 px, up the wall 0.9, beam 0.6, bounce at the wall's foot 1.4. Cloth pools 2.3 × e^(−1.7 e) + 1.8 × e^(−6 e). Tone map 1 − e^(−1.05 x), gamma 2.2, ±1/255 dither. Device ratio capped at 1.5. A 3% breath every 7.5 s | the lamps carry the warmth, the room stays cool |

## Build it (how the modules are made, to change them)

### 1. The letters ([glyphs.js](assets/glyphs.js))

Each letter is a function of its box and stroke that returns polygons, the outline first, then any counter. `clipOf` turns them into `clip-path: path(evenodd, ...)`, so a counter is a hole. The rim comes from insetting the same polygons. Every corner moves along the sum of its two edge normals divided by `1 + n1 · n2` (the miter), the outline inward and a counter outward, with the sign taken from each polygon's area. The full shape is the rim, the inset shape is the glass.

```js
const polys = GLYPHS.A.shape(w, h, s)
glyph.style.clipPath = side.style.clipPath = clipOf(polys)
core.style.clipPath = clipOf(inset(polys, Math.max(1, s * .065)))
```

A letter also has a `share` (its width in units) and a `hang` (where its cord meets its top edge: the middle for T, the stem for L, H, M, N and U, the left arm for V, X and Y). For another letter pass `shapes: { K: { share, hang, shape } }`. Curves are arcs sampled into points (O is two ellipses of 56 points, C is one arc out and one back).

### 2. One lamp

```html
<button class="ll-lamp" role="tab">
  <span class="ll-cord"></span>                       <!-- braided: three stripes at 152°, lit toward its bottom -->
  <span class="ll-cap"><span class="ll-glint"></span></span>   <!-- brass, its glint slides with the swing -->
  <span class="ll-body">                              <!-- the filter (glow or shadow) lives here -->
    <span class="ll-side"></span>                     <!-- brass return, clipped, shifted down and sideways -->
    <span class="ll-glyph"><span class="ll-core"></span></span>   <!-- rim, then the inset opal glass -->
  </span>
</button>
```

The button is the letter's box. It rotates about the ceiling rose (`transform-origin: hang −hangY`) and moves down by the pull: `rotate(angle) translate(0, pull + bob)`. The core's lit colour sits underneath, and its off glass is a `::before` whose opacity is `1 − lit`, so lighting is one custom property. Its `::after` warms the edge nearest a lit neighbour (`--ls`, `--rs`) and carries a soft reflection that fades as the lamp lights.

### 3. The physics, once a frame

```js
if (!lamp.grab) {                                    // the cord: a spring on the pull
  lamp.pullV += (-44 * (lamp.pull - lamp.pullTo) - 4 * lamp.pullV) * dt
  lamp.pull += lamp.pullV * dt
}
lamp.bob = Math.max(1.4, lamp.h * .03) * Math.sin(clock * lamp.bobW + lamp.phase) * (.75 + .25 * Math.sin(clock * .17 + lamp.phase * 1.3))
const w0 = Math.sqrt(9.81 / Math.max((hangY + lamp.pull + lamp.h * .5) * .0055, .3))
lamp.spin += (-w0 * w0 * lamp.swing - .9 * lamp.spin) * dt
lamp.swing = clamp(lamp.swing + lamp.spin * dt, -.14, .14)
lamp.angle = .017 * Math.sin(w0 * .97 * clock + lamp.phase) * (.62 + .38 * Math.sin(clock * .19 + lamp.phase * 2)) + lamp.swing
```

Choosing a lamp moves its `pullTo` to the reach and tweens `lit` to 1, and the spring does the rest. The lamp that was on gets `pullTo = 0` and rides back up. Where each letter really is comes from the swing, not from the page. Its centre is rotated about the rose, and its pool lands at `centre x + (cloth middle − centre y) × −tan(angle)`, so the pool and the quote's mask follow the swing.

### 4. The reveal

```js
// once laid out (and again after the webfont and every resize)
word.d = Math.hypot((wordCentreX - poolX) / 1.7, wordCentreY - poolY)    // then ÷ (farthest × 1.08)
// every frame
const other = Math.max(...lamps.filter((l, i) => i !== current).map((l) => l.lit))
const show = i === current ? lit * (1 - clamp(other / .36, 0, 1)) : clamp((lit - .14) / .5, 0, 1)
let v = clamp((show - word.d * .62) / .38, 0, 1)
v = v * v * (3 - 2 * v)
word.style.opacity = v
word.style.filter = v > .98 ? 'none' : `blur(${(1 - v) * 6}px)`
word.style.transform = v > .98 ? 'none' : `translateY(${(1 - v) * 5}px)`
```

The words are inline-block spans inside an `aria-hidden` copy, and screen readers get one plain copy of the sentence. Only write a style when its value changed. The module caches every write, which keeps five quotes of twenty words from touching the DOM every frame.

### 5. The room light ([room-light.js](assets/room-light.js))

One full-screen triangle and one fragment shader in three bands: the wall (above the cloth's top), the cloth, and the cloth falling over the table's edge (below the cloth's bottom). Each band has an albedo in linear light and adds up what each lamp gives it. The wall gets a halo round the letter, a broad wash, light up to the ceiling, a faint beam down along the swing and the cloth's bounce along its foot. The cloth gets one elliptical pool per lamp. The front gets a lit lip and a little spill. The lamps hand it numbers only: the letter's box, its pool, its brightness and its tilt. A lamp's power is `lit × (how close it hangs to the cloth)^1.1`, so pulling a lamp down also brightens its pool.

### 6. Arrival and the clock

The lamps wait above the ceiling until the wall is 30% on screen (IntersectionObserver), and the quotes are measured after the fonts (or 1.4 s). Everything runs on the lamps' own clock in milliseconds: the tweens, the delays, the physics and the breath. That is what lets `timeScale` slow all of it, and `debug.pause()` and `debug.advance(ms)` step it for checks and recordings. The loop runs while the room is on screen and stops when it is not.

## Adapt it

- **Another word.** Up to 8 letters from the 17 shipped, or add your own polygons. A long word makes every letter smaller, since the row has to fit the width.
- **Another room.** Pass `light: { wall, cloth, ambient, warm, hot }` (sRGB 0 to 1) and recolour the cords with the `--ll-cord` variables. Keep the off glass pale whatever the wall. That is the contrast fix.
- **A surface that should read in the dark.** Linen under a dark room is meant to sink until a lamp finds it. Wood, stone or a painted counter usually has to read with no lamp over it: raise `light.clothAmbient` from .1 to about .4.
- **No WebGL.** Leave out the canvas and style `.room.no-gl` with gradients. The lamps, the glow and the reveal are all DOM, so the section still works.
- **Not a team.** Any small set of choices with one short text each: five dishes, four rooms of a hotel, three opening hours.

## Expensive gotchas (symptom first)

- **A lit letter glows as a rectangle, or the glow is cut off at the letter's edge.** The filter is on the element that has the clip-path, and the clip cuts it. Clip the children, filter their parent. This was the bug in One Lamp Each, fixed in Pull a Lamp.
- **Pulling a second lamp lays two quotes on top of each other.** Each quote followed only its own lamp. Fade the lit quote by the brightest other lamp (`× (1 − other / 0.36)`) and start a pulled one at 0.14. Found while checking By a Thread.
- **The quote pops in, or fades in whole.** That is the first try, and it makes the light decoration. Give every word its distance and let the brightness decide.
- **The words arrive in a jumble.** The distances were measured against the fallback font, or before a resize rewrapped the quote. Measure after the webfont and again whenever the room's size changes (the module compares a size key every frame).
- **The letters look stiff, like they slide on rails.** The pull was a tween. Make the pull a spring (k 44, c 4) and add the bob. Sam asked for exactly this: letters that "bounce a little up and down slowly and sway left to right".
- **The swing is nervous.** A pendulum timed from the cord in px swings far too fast. 0.0055 m per px gives about 2.5 s. The first try used 0.0026 and looked busy.
- **The unlit letters disappear into the wall.** Navy letters on a navy wall. Sam, on Pull a Lamp: "the contrast is not good". Make the off glass pale and frosted. A lighter wall is the wrong fix.
- **The pool stays put while the lamp swings.** The pool was read from the letter's rest position. Rotate the letter's centre about its rose and project it down to the cloth by the tilt, every frame, and move the quote's mask with it.
- **The underline under the chosen name slides in from nowhere after a resize.** It animates every move. Turn its transition off for moves that come from layout (the module does this with `instant`).
- **A drag dies at random.** `setPointerCapture` throws on a stale pointer id. Wrap it in try and catch.
- **Nothing moves in a hidden browser tab or a headless check.** `requestAnimationFrame` does not fire in a hidden pane. Use `debug.pause()` and `debug.advance(ms)` to step the lamps' clock yourself, as `demo/check.mjs` does.

## Cost

Per lamp: one button, seven spans and three clip-paths. Per quote word: one span whose opacity, filter and transform are written only when they change, so a room at rest writes about 15 values a frame (the lamps' transforms and cords). The lit lamp's two drop-shadows repaint while its brightness changes and are only composited while it moves. The shader is one full-screen triangle at a device ratio of at most 1.5, with a loop of at most 8 lamps per band. GPU time per frame was not measured. The loop stops when the room leaves the screen.

## Verify it

- The pull is a dimmer. Hold a lamp at a quarter, half, three quarters and all of its reach and read `lit`: 0.19, 0.38, 0.56, 0.75.
- The light reads from the middle. Halfway through a warm-up, or at half a pull, the rank correlation between a word's distance and its light is below −0.75 (the demo measures −0.98 to −1.00).
- Handover: once another lamp passes 0.36 the lit quote is fully gone.
- Let go at 0.3 of the reach and it springs back off. Let go at the reach and it is chosen. Click a lamp that is off and it drops, crosses its rest height at least twice and settles within 3 s.
- At rest, every lamp bobs 2.5 to 30 px and sways more than 0.25°, each on its own period between 5 and 7 s.
- With WebGL, the cloth under the lit lamp's pool reads brighter than under the others (249 against 48 on a desktop), and the bright spot moves when another lamp is chosen.
- Reduced motion: the first lamp on and down at once, its quote fully lit, nothing moving.

`node scripts/check-demo.mjs agent-skills/text/letter-lamps` runs all of these on the demo, at 1440 × 900, 390 × 844 and with reduced motion (its own checks are in [demo/check.mjs](demo/check.mjs)).
