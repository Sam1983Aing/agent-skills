---
name: drawn-photo-change
description: Change one photo into the next as a drawing. The photo dims to a dark sheet, the next photo is drawn on it in white line from its own edges with a warm nib riding the front, then its colour washes in through the drawing. One small WebGL2 canvas over the real photos, there only while they change, driven by the scroll (or a clock on a tap), and the next picture can be a live canvas such as a 3D scene. Use for an image transition or photo transition that fits a drafting, architecture, craft or editorial page better than a cross-fade, "replace this basic cross-fade", a sketch, pencil, ink or line-drawing transition, an edge-detection, Sobel or XDoG shader between images, a drawn reveal of the next image, scroll-driven changes between photos in a pinned section (cabins, rooms, projects, products), a gallery or slideshow transition in WebGL, or a transition from a photo into a live canvas or 3D walk-through.
---

# Drawn Photo Change

A transition between photos in which the next one is drawn before it appears. Vanilla JavaScript, WebGL2 and one fragment shader of about forty lines. No three.js, no library, no extra images: the drawing is made from the next photo itself.

Extracted from Ferrow, a landing page for cabins in wild places drawn like an architect's sheet. Its pinned cabins run changed three photos with what Sam called "a pretty basic transition, very common, clean, professional", and this replaced it. He later asked for the same change to carry the last photo into the page's 3D walk-through. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:**
- the change should destroy the old page, a burn between whole scenes: `paper-cinder-transition` in Meng To's repo. Same shape (one full-screen pass over a frozen frame and a live scene), a different story.
- an illustration you already have as a plate is revealed in brush passes and settles once: `animate-ink-landscapes` in Meng's repo. That one needs a hand-made ink plate. This one makes its drawing from any photo or canvas.
- a 3D product changes colourway: `colour-sweep` in this repo. Geometry appearing out of nothing: `build-wireframe-scan-reveal`.
- fast scrollers skip the photos altogether: add `scroll-rests` (this repo) on top. The change needs scroll room, and a rest makes sure each photo is seen.
- the photos don't need a story: a CSS cross-fade or a `clip-path` wipe costs nothing and is what this replaced.

## The mechanism

One canvas over the photos, only while they change, paints the next photo as a line drawing of its own edges on the old photo dimmed to a dark sheet, then lets the next photo's colour in through the drawing.

Everything comes from one number, `u`, from 0 to 1 across the change:

- **The sheet.** The photo on show mixes into a near-black sheet over `u` 0 to 0.38. The sheet is a touch lighter where the next photo is light (its tone, read from far down its mip chain), so a ghost of what is coming is already there.
- **The drawing.** An XDoG of the next photo: two blurs of its luminance, read from its mip chain with `textureLod`, subtracted and thresholded. Lines appear behind a front that crosses from left to right (u 0.1 to 0.55), a little wavy down its height.
- **The nib.** A warm point of light on the front while it draws, only where there is ink.
- **The wash.** From u 0.52 the next photo's colour comes in through a soft noise mask, not as a wipe. The lines fade out from 0.78 to 0.98, so at u = 1 the frame is the next photo exactly. That is what lets the canvas hide and the real photo take over without a pop.

Test of the idea: swap the cabins for anything with edges, change the palette and the layout, and the sentence still holds. Take the drawing from a fixed texture instead of the next picture and it stops being a change. It's an overlay.

## Numbers (Ferrow, frozen 4 December 2026)

| Part | Value | Why |
| --- | --- | --- |
| Sheet | `vec3(.105, .1, .094)`, times 0.85 to 1.35 with the next photo's tone at `uLod + 3`, paper tooth ±3 % | Dark, so the white words over the photos stay readable all the way (the cream first try lost them) |
| Dim | `smoothstep(0, .38, u)` | Dark before the front has crossed half the screen |
| Line | `vec3(.93, .91, .86)` at 0.8, softened under the wash | Paper white, not pure white |
| XDoG | `g1` at `uLod`, `g2` at `uLod + 1.7`, ink = `1 - smoothstep(-.034, -.008, g1 - .975 * g2)`. A finer pass at `uLod - .6` against `g1`, at 0.45 | The fine pass catches the cladding and the roof seams |
| Line weight | `uLod = max(0, log2(texels across / canvas pixels)) + 1` | One mip level past "one texel per pixel", so the lines look the same on a phone and on a 5K screen |
| Front | `smoothstep(.1, .55, u) * 1.35 - .2`, wobble ±0.035 from fbm down the height, lines fade in over 0.05 behind it | Starts and ends off screen, so it never pops in |
| Nib | `vec3(.78, .25, .18)`, a Gaussian 1/60 of the width, in over u 0.1 to 0.2, out 0.5 to 0.56, times ink | The page's drafting red, as light |
| Wash | fbm mask `uv * (3.2, 2.6)`, `smoothstep(w - .08, w + .08, smoothstep(.52, 1, u) * 1.45 - .25)` | Colour pools in, like paint on a drawing |
| Lines out | `1 - smoothstep(.78, .98, u)` | Gone before u = 1 |
| Canvas | over the photos, under the shade and the words, `devicePixelRatio` capped at 1.5, `alpha: false, antialias: false` | A full-screen fragment pass. Half the pixels of a 2x screen look the same here |
| Scroll room | 340 px per photo change at a 900 px screen (0.38 of a screen, 0.32 of a 1.2-screen run), 700 px (0.78) into the walk | Measured on the frozen page. Each change has its own straight window and the shader eases it |
| Rests | the 30: 160 px before the first change, the 50: 100 px, the 80: 260 px | Measured. Short, because Lenis glides onto them |
| Smooth scroll | Lenis, `lerp: 0.085`, `wheelMultiplier: 0.9` (a time constant of 0.19 s at 60 fps) | A wheel notch glides through a change instead of jumping |
| Phones | the column does not pin, a tap on 30 / 50 / 80 plays the change on a clock, 1.7 s each | The cross-fade had 1.25 s |
| Words | each card at `1 - abs(k - i) * 2.2`, so the text swaps while the sheet is dark | |
| Into the walk | the cabins' words step back over `smoothstep(.42, .8, u)`, the walk's own words come in over `smoothstep(.9, 1, u)` | The walk arrives clean |
| Live picture | one snapshot when the change starts, uploaded again every frame from u 0.85 | The hidden walk stops drawing while the snapshot serves |
| Photos | three 1600 px squares (the demo inlines 1200 px at JPEG quality 76) | |

## Build it

### 1. Stack the pictures, put the canvas over them

```html
<div class="view">                      <!-- the frame the photos fill -->
  <img class="pic" src="cabin-30.jpg" alt="The Ferrow 30">
  <img class="pic" src="cabin-50.jpg" alt="The Ferrow 50">
  <img class="pic" src="cabin-80.jpg" alt="The Ferrow 80">
  <canvas class="fx" aria-hidden="true"></canvas>   <!-- the change, hidden at rest -->
  <i class="shade"></i>                              <!-- the shade and the words stay on top -->
</div>
```

```css
.view > img, .view > canvas { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; display: block }
.fx { z-index: 3; visibility: hidden; pointer-events: none }
```

At rest the photo itself is on screen, sharp, with its alt text. The canvas only covers it while `u` is between 0.0005 and 0.9995.

### 2. The shader

A triangle that covers the screen, with `vUv` running down like the image (`vUv = vec2(p.x * .5 + .5, .5 - p.y * .5)`), so no texture flip is needed. Ferrow's fragment shader:

```glsl
uniform sampler2D uA, uB;        // the photo on show, the next picture (both with mipmaps)
uniform float uU, uLod;
uniform vec2 uRes, uCov;         // canvas pixels; how much of A shows under object-fit: cover
uniform vec4 uBoxB;              // where B sits: its uv = uv * xy + zw
// cov(uv) = (uv - .5) * uCov + .5, covB(uv) = clamp(uv * uBoxB.xy + uBoxB.zw, 0., 1.)
// vn = value noise, fbm = 5 octaves of it (q = q * 2.03 + 17.1), lum = dot(c, vec3(.299, .587, .114))
void main() {
  vec2 uv = vUv, q = cov(uv), qb = covB(uv);
  vec3 A = texture(uA, q).rgb, B = texture(uB, qb).rgb;
  float g1 = lum(textureLod(uB, qb, uLod).rgb), g2 = lum(textureLod(uB, qb, uLod + 1.7).rgb);
  float ink = 1. - smoothstep(-.034, -.008, g1 - .975 * g2);
  float fine = 1. - smoothstep(-.024, -.004, lum(textureLod(uB, qb, max(uLod - .6, 0.)).rgb) - .985 * g1);
  ink = max(ink, fine * .45);
  float tone = lum(textureLod(uB, qb, uLod + 3.).rgb);
  vec3 sheet = vec3(.105, .1, .094) * (.85 + .5 * smoothstep(.05, .7, tone));
  sheet *= .96 + .06 * vn(uv * uRes / 3.);                       // tooth
  vec3 line = vec3(.93, .91, .86);
  vec3 c = mix(A, sheet, smoothstep(0., .38, uU));
  float front = smoothstep(.1, .55, uU) * 1.35 - .2 + .07 * (fbm(vec2(uv.y * 4., 3.)) - .5);
  float drawn = smoothstep(front, front - .05, uv.x);
  float lines = ink * .8 * drawn * (1. - smoothstep(.78, .98, uU));
  float w = fbm(uv * vec2(3.2, 2.6) + 4.);
  float wash = smoothstep(w - .08, w + .08, smoothstep(.52, 1., uU) * 1.45 - .25);
  c = mix(c, B, wash);
  c = mix(c, line, lines * (1. - .6 * wash));
  float nib = exp(-pow((uv.x - front) * 60., 2.)) * smoothstep(.1, .2, uU) * (1. - smoothstep(.5, .56, uU));
  c += vec3(.78, .25, .18) * nib * ink * .9;
  o = vec4(c, 1.);
}
```

Every picture is a texture with `generateMipmap` and `LINEAR_MIPMAP_LINEAR`. The blurs are free that way: no blur pass, no second render target. WebGL2 builds mipmaps for any size, so the photos needn't be powers of two.

### 3. Cover, box and line weight, every frame it draws

```js
const dpr = Math.min(devicePixelRatio || 1, 1.5)
const w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr)
if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h }
const ca = w / h, cover = (iw, ih) => ca > iw / ih ? [1, (iw / ih) / ca] : [ca / (iw / ih), 1]
const cA = cover(a.naturalWidth, a.naturalHeight)
let box, across
if (b instanceof HTMLCanvasElement) {           // a live canvas: map this canvas's frame into its box
  const r = cv.getBoundingClientRect(), rb = b.getBoundingClientRect()
  box = [r.width / rb.width, r.height / rb.height, (r.left - rb.left) / rb.width, (r.top - rb.top) / rb.height]
  across = b.width * box[0]
} else {
  const cB = cover(b.naturalWidth, b.naturalHeight)
  box = [cB[0], cB[1], .5 - .5 * cB[0], .5 - .5 * cB[1]]
  across = b.naturalWidth * cB[0]
}
gl.uniform2f(U.uCov, cA[0], cA[1]); gl.uniform4f(U.uBoxB, ...box)
gl.uniform1f(U.uLod, Math.max(0, Math.log2(across / w)) + 1)
```

The shader redoes `object-fit: cover` with one scale vector, so the first frame of the change sits exactly on the photo it covers. If your photos use `object-position`, shift `q` the same way.

### 4. Warm it up before the first change

```js
async function warm(imgs) {
  const bmps = await Promise.all(imgs.map(im => im.decode().then(() => createImageBitmap(im))))
  for (let i = 0; i < imgs.length; i++) { await nextFrame(); upload(imgs[i], bmps[i]) }   // one a frame
  await nextFrame(); render(imgs[0], imgs[1], .5)                                         // a hidden first draw
}
```

Start it when the section is a few screens away (Ferrow: three). Decoding off the main thread, one upload a frame and a first draw while hidden took the first change from a 0.8 s freeze to a 16.7 ms frame.

### 5. Give each change its own window of the scroll

```js
// the run as screens of scroll: rest, change, rest, change, rest, change, rest
const PLAN = [.3, .38, .3, .38, .3, .78, .5]
function kOfScroll(y) {                     // whole numbers at the rests, straight through each change
  let s = (y - run.offsetTop) / innerHeight, k = 0
  for (let i = 0; i < PLAN.length; i++) { if (i % 2) k += clamp(s / PLAN[i]); s -= PLAN[i]; if (s <= 0) break }
  return k
}
const i0 = Math.min(pics.length - 2, Math.floor(k)), u = clamp(k - i0)
```

Straight, not eased: the shader has its own easing in every curve. Without a smooth scroll on the page, ease `k` instead: `shown += (k - shown) * (1 - Math.exp(-dt / .19))`, which is Lenis's 0.085 at 60 fps.

### 6. Draw only while it changes, swap in one frame

```js
const changing = u > .0005 && u < .9995
if (changing && draw(pics[i0], pics[i0 + 1], u)) {
  cv.style.visibility = 'visible'
  pics.forEach((p, i) => p.style.opacity = i === i0 ? 1 : 0)        // the photo on show stays under the canvas
} else {
  cv.style.visibility = 'hidden'
  const on = Math.round(k)
  pics.forEach((p, i) => p.style.opacity = i === on ? 1 : 0)        // at rest, the photo itself
}
```

Skip the draw when `u` and the size haven't changed since the last frame. A scroll held mid-change then costs nothing.

### 7. A live canvas as the next picture

The next picture can be any canvas the page is already drawing: on Ferrow, the 3D walk-through waiting fixed behind the held 80. Upload it as `uB` with `texImage2D(..., canvas)` and `generateMipmap`, map its box with `uBoxB` (step 3), and take `uLod` from its own width.

```js
const live = b instanceof HTMLCanvasElement
const fresh = live && (!snapTaken || u > .85)   // one snapshot serves the drawing, the end of the wash is live
if (fresh) { upload(b, b); snapTaken = true }
liveIdle = live && u > 0 && u <= .85            // the live scene can skip its own frames meanwhile
```

The last frame of the change is then the live canvas itself, so handing over to it can't pop. Show the live section's own words over the last tenth (`smoothstep(.9, 1, u)`). Ferrow's walk is a three.js canvas with the default `preserveDrawingBuffer: false`, uploaded at the start of the next frame, and Chrome hands over the frame on screen. Not tested in Safari or Firefox: if the change draws black there, upload right after the scene renders, or turn `preserveDrawingBuffer` on.

### 8. Fall back to the cross-fade

No WebGL2, a shader that fails to compile, a `webglcontextlost` event (call `preventDefault`), or `prefers-reduced-motion: reduce`: hide the canvas for good and cross-fade the photos over the same scroll windows. Never leave a black canvas over the page.

### 9. Phones

On Ferrow the cabins column does not pin on a phone, so the scroll can't drive it. The 30 / 50 / 80 tabs play the change on a clock instead, `k` moving at 1 / 1.7 s toward the tab, through any change in between. The demo uses the same clock for its tabs and its Replay at every size.

### 10. A clock and the scroll on one position

A tab, a Replay or an autoplay on load drives `k` from a clock, and the scroll drives it the rest of the time. Keep one `k` and hand it over cleanly both ways, or the picture jumps:

```js
let clock = null, prog = 0                       // prog: the last scroll position the page set itself
const play = to => { clock = { from: shown, to, t0: performance.now(), per: 1.7 } }
const takeOver = () => { clock = null }          // the visitor scrolled: the scroll has it from here
addEventListener('wheel', takeOver, { passive: true }); addEventListener('touchstart', takeOver, { passive: true })
addEventListener('scroll', () => { if (Math.abs(scrollY - prog) > 2) takeOver() }, { passive: true })
function tick(now, dt) {                        // dt: seconds since the last frame
  if (clock) {
    const d = clock.to - clock.from, p = Math.max(0, (now - clock.t0) / 1000 / clock.per)
    shown = clock.from + Math.sign(d) * Math.min(Math.abs(d), p)
    if (shown === clock.to) { clock = null; prog = scrollFor(shown); scrollTo({ top: prog, behavior: 'instant' }) }
  } else shown += (kOfScroll(scrollY) - shown) * (1 - Math.exp(-dt / .19))   // eases from wherever the clock left it
}
```

When a clock finishes, move the scroll to the rest that shows its picture, so the next scroll starts from what is on screen. When the visitor scrolls during a clock, drop the clock and let the eased position glide from where the clock left it to where the scroll is. Both transfer-test agents had to work this out alone.

## Adapt it to another page

What stays: the sheet behind the words, the drawing made from the next picture, the front, the wash that ends exactly on it, the canvas only during the change, the room per change.

- **An architect's or interior designer's project index.** Photos of rooms changing as you scroll through projects. Keep the dark sheet if the captions are light. With dark captions on a light page, the sheet goes light and the lines go to ink, which is the cream first try and works only when nothing white sits on top. Interiors have long straight edges, so the XDoG reads clean as it is.
- **A furniture or product maker with several models.** The drawing shows each object's form before its colour, which suits a change of model better than a change of finish (two finishes of one chair draw the same lines). For finishes, use `colour-sweep` or a plain wipe.
- **A hotel, a trail or a guided walk ending in a live map or 3D scene.** The last change goes into the live canvas (step 7). Give it more room than a photo change, as Ferrow did (0.78 of a screen against 0.38), and let the live scene's own words arrive at the very end.
- **Renders, illustrations or flat graphics instead of photos.** Not tested. Flat colour gives fewer edges and cleaner lines. Lower the threshold (`-.034`) a little if the drawing looks thin, and try it on the busiest picture first.
- **Another palette** is three constants in the shader: the sheet, the line and the nib. Keep the sheet's luminance near 0.08 to 0.1 before the tone factor (Ferrow's `vec3(.105, .1, .094)`, a slate `#10161a` is `vec3(.063, .086, .102)`), and the line near paper white with a hint of the page's paper.
- **The nib** takes the page's accent. On a light sheet it has to be mixed in, not added, or it washes out to pink.

## Expensive gotchas (symptom first)

- **The white words vanish halfway through the change.** The sheet is light. Ferrow's first Drawn went to a cream sheet like the hero's drawing, and the white copy over the photos disappeared on it. The sheet has to be darker than the words on top of it are light. The demo's Cream sheet switch shows it.
- **The change flashes past in half a second, even with a slow scroll.** It was driven by a step that was itself a smoothstep of the scroll, and only the middle of that step was used. On Ferrow the cross-fade's visible part sat in about a quarter of the step. A fade gets away with it. A drawing that has to cross the whole picture flickers past. Give each change its own straight window and let the shader ease.
- **The page freezes for most of a second on the first change.** Three 1600 px photos uploaded and the program compiled on the first frame that drew (0.8 s on Ferrow). Warm up ahead (step 4).
- **The drawing jumps through in three steps on a mouse wheel.** A wheel notch is around 100 px and a change is about 340. Smooth the scroll (Lenis) or ease `k`.
- **A flash or a pop at the end of the change.** The last frame isn't the photo, or the canvas hides a frame before or after the photo shows. The wash must reach 1 everywhere and the lines must be gone before u = 1. Then hide the canvas and show the photo in the same frame.
- **Lines are hair thin on a phone and blobby on a big screen.** A fixed blur radius in texels. Pick the mip level from texels per screen pixel (`uLod`).
- **The drawing sits beside the photo, or stretched.** The shader's crop doesn't match `object-fit: cover`. Work out the cover per picture, and for a live canvas map its box from both bounding rects.
- **The live picture stays hidden after the change.** On Ferrow the stylesheet hid the walk until the change had run, and clearing the inline style handed control back to that rule. Set `visibility: visible` explicitly.
- **The live canvas costs a frame every frame.** Uploading it and building its mipmaps on each frame of a long change adds up. Take one snapshot for the drawing, go live again from u 0.85, and let the hidden scene skip its own frames meanwhile.
- **A black canvas after the laptop wakes.** The context was lost. Listen for `webglcontextlost`, `preventDefault`, and fall back to the cross-fade.
- **`texImage2D` throws a SecurityError.** The photos come from another origin without CORS. Serve them from the page's origin, or with `crossorigin="anonymous"` and the right headers. Data URLs are fine.
- **A pixel test reads all zeros.** `preserveDrawingBuffer` is false, so the buffer is cleared once the frame is shown. Read the pixels in the same call that drew them.

## Cost

Measured on Ferrow after the warm-up: the cabins run with both drawings at a p95 of 16.7 ms a frame and a max of 16.8 ms, scrolling forwards and back. Before the warm-up the first change froze for 0.8 s. At rest it costs nothing: the canvas is hidden and draws nothing, and the demo's check counts 0 draws in 0.6 s at every rest.

A change is one full-screen pass: six texture reads (four from the mip chain) and two fbm calls of five octaves each, at no more than 1.5 device pixels per CSS pixel. The live canvas upload was not measured on its own. Ferrow's frame times above include it. The demo is one 1.39 MB file, almost all of it the three photos.

## Verify

- At rest the canvas is hidden and its draw count doesn't move. During a change it is on and drawing.
- Mid-change (u 0.5) the drawn frame correlates with a Sobel of the next photo (the demo: r 0.32 on desktop, 0.27 on a phone) and hardly with the photo it leaves (r 0.06). Ahead of the front at u 0.3, the frame's luminance is under 0.16 where the photo had 0.38.
- The warm nib's column sits on the front curve: at u 0.26, 0.32, 0.38 and 0.44 it is at 0.19, 0.46, 0.72 and 0.95 of the width, against 0.19, 0.45, 0.72 and 0.95.
- At u 0.9994 the frame matches the next photo to within 1 level in 255. Into the live canvas it matches the live canvas.
- The same scroll position shows the same frame from above and from below.
- Reduced motion: no canvas, the photos cross-fade with the scroll.

`node scripts/check-demo.mjs agent-skills/scroll/drawn-photo-change` runs all of these on the demo (its own checks are in `demo/check.mjs`). The demo's sources are in `demo/src/`: `drawn.js` is the technique as a module you can lift (`createDrawnChange(view)`, then `warm`, `draw`, `hide`), `main.js` is the scroll run and `porch.js` the live canvas. Rebuild with `node scripts/bundle-demo.mjs agent-skills/scroll/drawn-photo-change`.
