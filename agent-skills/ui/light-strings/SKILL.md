---
name: light-strings
description: A fan of fine light threads that leaves one point on the page, such as a headline's full stop, and lands on a stack of cards, each third of the spectrum on its own card, then carries on under the frosted glass and fades out before the price. A hand in the fan parts the threads softly like strings in moving air, and resting on a card swings the light onto it. The cards are measured from the DOM, so the light always lands where they really are, and the shader's spectrum is ported to JavaScript so each card's CSS colours match the light that reaches it. Use for light strings, a rainbow or prism fan that splits into pricing cards, spectrum light landing on cards, light beams hitting tickets or tiers, fibre-optic or laser threads, rainbow strings that react to the cursor, light flowing under glass cards, a pricing section where each tier gets its own colour of light, threads that part around the mouse, or "make the hover calmer, it feels too stiff".
---

# Light Strings

Raw WebGL2 and GLSL with vanilla JavaScript: 520 instanced threads in one draw call, a five-level bloom and one final pass. No three.js, no library, no image. The cards stay plain HTML and CSS on top of the canvas.

Extracted from AFTERIMAGE, a pricing section for a night of light art, where a white beam writes in under the headline "Choose how long you look.", strikes the full stop and splits into a spectrum that lands on three tickets: Glance, Gaze and Stare. Sam approved v4 on 9 December 2026 ("I'm fine with the V4. So this is done."), the version where the hover became calm instead of stiff. The full story is in [SOURCE.md](SOURCE.md). The working reference is [demo/index.html](demo/index.html), one file with every piece below in it.

**Reach for another skill when:** the light should answer the scroll rather than the pointer (this repo's `light-blades`), a bar of light should sweep a 3D object's reflection when the page holds still (`light-pass`), or you want sun shafts through a 3D scene (Meng's `3d-sky-rays`). This skill is for 2D light that has to find real DOM elements and land on them, and react to a hand.

## The mechanism

**The page tells the light where to go.** On every resize the script measures two things from the DOM: the centre of the full stop's ink, and each card's rect. The vertex shader then solves every thread's end point so it lands exactly on its card's left edge, whatever the angle of the fan. The final pass samples the light arriving just outside each card's edge and carries it on under the glass, measured against the card's own width so it fades before the price stub. Take the measuring away and the fan lands in mid-air beside the cards, which is what the hero it came from did.

Each visible part comes out of that:

- **The fan.** Each thread is a cubic Bezier from the origin. Its end height is set by its place in the spectrum `q`. The threads are split into thirds (`k = floor(q * 3)`), and each third's ends are spread over its own card's band, from just inside the card's top to just inside its bottom. That turns one wall of light into three beams, one per card.
- **The landing.** In the fan's rotated frame the end's x is solved as `x3 = (landDX + endY * sin a) / cos a`, so after rotation every end sits on the same screen x, the cards' left edge. The spread `F = stack height * cos a` makes the spectrum cover the stack from top to bottom. A brightness bump in the last 5% of each thread makes the landing line glow like light striking a surface.
- **Under the glass.** Each card goes to the final pass as a rounded-rect SDF, plus the price stub's width. Inside the card, the light sampled just outside its left edge (three blur levels) runs on as streaks with their own strength, gets blurrier further in (frosted glass), and fades out between 58% and 97% of the way to the perforation. A rim term bends the light just outside the slab, split a little by colour.
- **The hand.** In the vertex shader each thread point is pushed along the fan's screen-space normal by a saturating curve `dn / sqrt(dn² + soft²) * push`, weighted by a Gaussian around the hand. A wide soft core is what keeps it from drawing a hard parting line. The push fades to zero at both ends of the thread, so the ends never leave their card.
- **The look.** Hovering or focusing a card moves a focus centre `fq` to that card's band. Threads near it keep their brightness and gain a little, the rest dim to 55%. The card lifts 3 px.
- **Calm.** The hand position, the focus and the lift all follow on critically damped springs, so they set off slowly, arrive slowly and never overshoot. That, more than any number, is what made Sam call v4 calm and v3 stiff.
- **One spectrum, two places.** The shader's `spectrum(q)` is ported to JavaScript as `spec(q)`, and each card's edge, bar, tag dot and button rim are painted from the band of light that lands on it.

## Numbers (the approved version)

| Part | Value |
| --- | --- |
| Threads | 520, each a strip of 44 segments, one `drawArraysInstanced` |
| Thread half-width | 0.52 to 0.72 px, never under 0.78 device pixels (one in 11 is a "hero" thread at 0.95 px and 2.3x as bright), 1.55x wider at the end |
| Landing | ends 2 px left of the cards' column, each band inset by `min(16, stack height * 0.03)` px top and bottom |
| Landing bump | `2.2 * exp(-((1 - s) / 0.06)²)` |
| Glass light | streaks run 0 to 1 across the space before the stub, `far = 1 - smoothstep(0.58, 0.97, u)`, sharp sample decays over 22 px |
| Hand | Gaussian radius 125 px, push 17 px, soft core 34 px, faded in over s 0.06 to 0.26 and out over 0.84 to 0.97 |
| Drag | spring velocity x 0.05, clamped to ±20 px, relaxes over 0.45 s |
| Hand presence | eases in and out over 0.6 s |
| Springs (ω) | hand 5.5, focus 4.2, lift 6.5, all critically damped, stepped at 1/120 s |
| Focus | others dim to 0.55, the focused band x (0.55 + 0.7 x its weight), weight width 0.17 in q, ends gather 10% toward the band's middle |
| Lift | -3 px |
| Bloom | 5 levels, weights 0.24, 0.34, 0.52, 0.8, 1.08, glow 0.24 |
| Tone | `hall + (1 - hall) * (1 - exp(-light * exposure))`, so light adds to the background and never clips |
| Arrival | beam 1.2 s from 0.15 s, threads grow over 2.2 s and the fan opens over 2.7 s from 1.4 s, middle card lit at 2.3 s then the outer two 0.13 s apart, each light runs under its glass in 1.05 s |
| Canvas | pixel cap 3.2 M, device pixel ratio cap 1.6, half-float targets with an 8-bit fallback |
| First try (v3, "too stiff") | soft core 4 px, push 30 px, exponential ease of 0.07 s, others dim to 0.26, lift -4 px |

## Build it

The demo has every piece wired up. Copy its GL plumbing (`sh`, `prog`, `target`, `alloc`, the bloom pyramid in `draw`) as it is, then make these parts fit your page.

### 1. Mark the origin and measure its ink

Wrap the point the light leaves from in a span, and put a zero-size inline-block right after it to read the baseline. Make the glyph transparent when WebGL runs, because the light draws it.

```html
<h1>Choose how<br>long you look<span class="stop" id="stop">.</span><span class="base" id="base"></span></h1>
<style>.base{display:inline-block;width:0;height:0;vertical-align:baseline} html.gl .stop{color:transparent}</style>
```

A glyph box is much wider than a full stop's ink. Draw the glyph once on a 2D canvas at 200 px in the same face and weight, read its alpha bounding box, and keep the ink's centre as a fraction of the font size (`measureDot` in the demo). Then:

```js
const cx = stopRect.left - page.left + dot.cx * fontSize   // the ink, not the box
const cy = baseRect.top - page.top + 0.014 * fontSize       // on the baseline
```

The x is the ink's centre but the y is the baseline, not the ink's centre, and that is on purpose. The incoming beam runs along the baseline like an underline, passing under the letters instead of through them, and the glyph itself is hidden so the light dot takes its place. Lift the origin to the ink's centre and the beam strikes through the bottoms of the letters.

Re-measure when the webfont arrives (`document.fonts` `loadingdone`), or the origin sits where the fallback font put it.

### 2. Measure the cards and solve the fan

```js
const lr = list.getBoundingClientRect()
const lx = lr.left - page.left - 2                       // where every thread ends
const top = lr.top - page.top, H = lr.height, scy = top + H / 2
const ax = Math.atan2(scy - cy, lx - cx)                 // the fan points at the middle of the stack
const L = Math.hypot(lx - cx, scy - cy)
const F = H * Math.cos(ax)                               // spread so it covers the stack
const ins = Math.min(16, H * 0.03)
cards.forEach(t => {                                     // each card's band, 0..1 down the stack
  const r = t.card.getBoundingClientRect()
  t.b0 = (r.top - page.top - t.lift - top + ins) / H     // take the lift off so a raised card keeps its band
  t.b1 = (r.bottom - page.top - t.lift - top - ins) / H
})
```

Run it from a `ResizeObserver` on the page, the headline and the list, plus `resize` and `pageshow`.

### 3. The threads

One strip of 45 vertex pairs (`aV = (s, side)`) drawn once per thread with an instanced `aI = (q, seed, brightness, halfWidth)`. The heart of the vertex shader:

```glsl
float k = clamp(floor(q * 3.0), 0.0, 2.0);                  // which card
float lq0 = q * 3.0 - k;                                    // where on its band
vec2 b = k < 0.5 ? uB[0] : (k < 1.5 ? uB[1] : uB[2]);
float fw = exp(-pow((q - uFq) / uFw, 2.0));                 // closeness to the looked-at band
float lq = mix(lq0, 0.5, 0.1 * uFoc * fw);
float endY = (mix(b.x, b.y, lq) - 0.5) * uFan * uOpen;
float x3 = (uLandDX + endY * uAx.y) / max(uAx.x, 0.2);      // lands on the cards' edge after rotation
vec2 p1 = vec2(x3 * 0.3, (q - 0.5) * uFan * 0.05 * uOpen);
vec2 p2 = vec2(x3 * (0.62 + 0.06 * sin(q * 5.1 + uT * 0.45)),
               endY + (sin(q * 4.8 + uT * 0.34) * 0.19 + sin(q * 13.0 + uT * 0.21 + 1.3) * 0.024) * uFan * uOpen * 0.7);
vec2 p3 = vec2(x3, endY);
// cubic point p and tangent d at s, normal n, widen by side * width, rotate by the fan's angle into sp
vec2 nS = vec2(n.x * uAx.x - n.y * uAx.y, n.x * uAx.y + n.y * uAx.x);
vec2 dv = sp - uPtr;
float dn = dot(dv, nS);
float near = exp(-dot(dv, dv) / (uPtrR * uPtrR)) * uPtrOn * smoothstep(0.06, 0.26, s) * (1.0 - smoothstep(0.84, 0.97, s));
sp += (nS * (dn / sqrt(dn * dn + uPtrSoft * uPtrSoft)) * uPtrPush + uDrag) * near;
float focus = mix(1.0, 0.55 + 0.7 * fw, uFoc);
```

The brightness along a thread multiplies a growing head (`1 - smoothstep(grow - 0.12, grow, s)`), the landing bump, a soft rim at both edges of the fan and of each beam, and the focus. Draw with `blendFunc(ONE, ONE)` into a half-float target so the light adds up. The fragment shader is a Gaussian across the strip, `exp(-side² * 3)`.

### 4. The light under the glass

In the final pass, for each card (rect in drawing-buffer pixels, y up):

```glsl
float inside = 1.0 - smoothstep(-1.0, 0.5, sdCard(fc, c));
float dx = max(fc.x - c.x, 0.0);
float u = dx / max(c.z - stubWidth, 40.0 * uPx);            // 0 at the edge, 1 at the perforation
float far = 1.0 - smoothstep(0.58, 0.97, u);
vec2 su = vec2((c.x - 3.0 * uPx) / uRes.x, uv.y);           // the light arriving on this row, just outside
vec3 l = texture(uScene, su).rgb * exp(-dx / (22.0 * uPx)) * 0.3
       + texture(uMid, su).rgb * exp(-u * 4.2) * 0.95
       + mix(texture(uMid, su).rgb, texture(uWide, su).rgb, smoothstep(0.0, 0.7, u)) * 0.5 * exp(-u * 0.85) * far * fib * flow;
```

The tone step after it is `hall + (1 - hall) * (1 - exp(-light * exposure))`, where `hall` is the page's own `--hall` read once at start: `cssRGB('--hall')` in the demo.

`fib` is value noise per 2.6 px row (each streak its own strength) and `flow` a slow ripple along it. Add the result before tone mapping. The card's own CSS stays translucent (`rgba(226,246,246,.04 to .1)` plus a bevel and inset shadows) so this light shows through.

### 5. Paint the cards from the same light

Port `spectrum()` to JavaScript and set each card's `--e0`, `--e1` and `--e2` from `spec()` at 10%, 50% and 90% of its band. The edge line, the bar, the tag dot and the button's gradient rim read those variables. The colours then match the light by construction, and keep matching if you change the curve.

### 6. Springs for everything the hand moves

```js
function spring(s, target, dt, w) {          // s = { x, v }, critically damped
  if (reduce) { s.x = target; s.v = 0; return }
  for (let left = dt; left > 1e-6; left -= 1 / 120) {
    const h = Math.min(left, 1 / 120)
    s.v += (-2 * w * s.v - w * w * (s.x - target)) * h
    s.x += s.v * h
  }
}
```

Run the hand's x and y on ω 5.5, the focus amount and the focus centre on 4.2, each card's lift on 6.5. Feed the hand spring's velocity into the drag (`clamp(v * 0.05, -20, 20)`, eased over 0.45 s) so the threads are carried a little the way the hand moves and drift back when it stops.

### 7. Keep it cheap

Cap the drawing buffer at 3.2 M pixels and a ratio of 1.6. Draw every other frame when nothing but the slow drift is moving. Stop drawing when an `IntersectionObserver` says the page is off screen. After 150 frames, if the average frame takes over 31 ms, drop the ratio to 72% once.

### 8. Fallbacks, keyboard, reduced motion

- No WebGL2: `html` never gets `.gl`, the full stop stays visible, and a CSS conic-gradient fan plus a tinted wash in each card keep the picture.
- Focus on a card's button is a look: it swings the light like a hover. Arrow keys, Home and End move between the three buttons.
- Reduced motion: no arrival, no pulse, no drift. The finished picture draws once and nothing draws again until something changes. Springs snap.
- Wide screens only land the light. Under 1024 px the cards stack and the fan pours down into a gap above them instead (aim at 80% across the gap's bottom edge), with no landing and no parting, since phones have no hover.
- On a phone the pour runs down past the paragraph, so the paragraph must stop short of it. The demo's rule, inside the narrow media query:

  ```css
  .say { max-width: min(27em, calc(100% - 84px)); }   /* the fan's width stays clear on the right */
  .spill { display: block; height: clamp(170px, 28svh, 300px); }   /* the gap the light pours into */
  ```

  In the transfer test a page that skipped this poured the light straight over "fibre to your door".

## Adapt it

- **A different number of cards.** Make `uB` an array of N, use `floor(q * N)`, and pass N. Keep the bands inset so the light never lands on a card's rounded corner.
- **A different origin.** Any inline element works. Measure its ink if it is a glyph, its centre if it is a box.
- **Cards on the left.** Mirror the fan (negative x axis) and solve against the right edge.
- **Another background.** Change the CSS `--hall` and nothing else. The shader reads its ground from it at start (`const HALL = cssRGB('--hall')` in the demo), so the canvas and the page can't drift apart. The tone curve adds light to whatever the background is, so dark grounds glow and light ones barely change.

## Expensive gotchas (symptom first)

- **The light stops dead at the cards, "it ends abruptly".** A fade at the edge doesn't fix it. Light that reaches glass goes on into it. Sample the arriving light just outside each card and carry it in (step 4).
- **The hover works but feels stiff.** Two causes, both in v3. An exponential ease starts at full speed the moment the target moves, so swap it for a critically damped spring. A small soft core (4 px) draws a hard parting line that sticks to the cursor, so widen it to about twice the push.
- **Thread ends slide off their card when the hand comes near.** The push must fade out before the end of the thread (`1 - smoothstep(0.84, 0.97, s)`). Check it by putting the hand right on a landing point: the end must not move at all.
- **A value JavaScript writes every frame never seems to change.** A CSS `transition` on the same property restarts every frame and never gets anywhere. When JavaScript already eases a value, take the transition off whatever reads it.
- **The cards look like glowing colour bars.** The glass light is too strong. Bring the coefficients down and measure with `readPixels` until the glow is gone by mid-card, then check by eye.
- **Too bright where the light enters the glass.** The edge sample already carries whatever the fan adds near the cards, and the glass carries it again. Ease the fan's extras off near the cards and let the glass take over.
- **The beam strikes through the headline.** Dim the beam to about 8% between the first letter and just before the full stop (`uDim`), and only let it run hot during the arrival.
- **The fan jumps when the headline animates.** Anything that changes letter widths (`font-weight` on a variable face) moves the full stop and the whole fan with it. Thicken glyphs with `-webkit-text-stroke` instead, which leaves layout alone.
- **Squares in the haze.** Value noise shows its grid in the dark. Use gradient noise and rotate each octave.
- **On a phone the fan crosses the paragraph.** Aim the pour at 80% across the gap, not its centre, and keep the paragraph narrower than the screen by the fan's width (step 8 has the CSS).
- **The page is the right colour but the light sits on another ground.** The canvas covers the page, so the shader's ground wins. In the transfer test a page set `--hall` to plum and kept the demo's teal numbers in the shader, and the whole section came out teal. Read the shader's ground from the CSS (step 4's `HALL`), never type the colour twice.
- **The strings fly off and vanish after the first pass of the mouse.** Seen on the page built without the skill: each thread was a chain of springs kicked by the hand's speed, and one quick pass threw them out of the fan for good. Here the threads hold no state. Each frame works out the push from where the spring-smoothed hand is now, so nothing can build up or blow up.
- **`readPixels` returns black.** Without `preserveDrawingBuffer` the buffer is gone after the frame is shown. Draw and read in the same task, which is what `__demo.mean` does.
- **Everything looks frozen in a hidden preview pane.** `requestAnimationFrame` doesn't fire there. Test by stepping the clock by hand (`__demo.pause`, `run`, `advance`), not by waiting.

## Cost

Measured in Chrome on an Apple M1 Max, with a 1-pixel `readPixels` after each frame to force the GPU to finish: 3.4 ms a frame at 1440 x 900, and 4.0 to 4.5 ms on a 2x screen at 1440 x 900 and 1512 x 944 (the pixel cap holds the buffer at about 2264 x 1413). The JavaScript step is about 1 µs a frame. 46,800 vertices a frame for the threads, 15 passes in all (sprites, threads, 5 down, 4 up, final). Not measured on a phone or an integrated GPU: the slow-machine drop in step 7 is there for those.

## Verify

`demo/check.mjs` measures each of these on the page, and the same checks run on any page built from this skill:

- The fan leaves the ink of the full stop (the origin sits inside its glyph box).
- Every thread end lands within 4 px of its card's left edge and inside its own band.
- The light under the glass is strong just inside the edge, under 10% of that just before the perforation, and under 3% under the price.
- Across the hand the threads move up to about 12 px but never faster than 0.8 px per px of distance, so there is no hard line (v3 measures 7). With the hand on a landing point the end moves 0 px.
- After the hand jumps 200 px, the first frame moves under 2% of the way (v3: 21%), never overshoots, and is within 1 px by 1.6 s.
- Looking at a card keeps its band's light, dims the other two by more than 10% and grows its share of the light. The card lifts 3 px.
- The hand changes the frame on the GPU, read back with `readPixels`.
- One locked screen on wide windows, nothing cropped, and reduced motion draws nothing at rest.
