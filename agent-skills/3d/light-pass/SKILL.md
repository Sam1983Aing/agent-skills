---
name: light-pass
description: When the visitor stops scrolling or dragging and the moment holds still, a tall thin bar of light runs across whatever the camera is looking at, so its reflection travels over polished metal, glass or lacquer. One Three.js RectAreaLight that only exists during a pass, with both versions of every shader built behind the loader, so switching it on costs no compile and between passes no pixel pays for it. Use for a light sweep or shine across a 3D product when the user stops, an idle highlight that passes over a watch, car, phone, jewellery, bottle or any glossy object, a specular sweep on a hero, "make the metal catch the light", a light that reacts to scroll rests, or when a light switched on later makes the page stutter (shader compile on first use) or an always-on area light makes every frame slower.
---

# Light Pass

A bar of light that runs across the subject whenever the visitor holds still. Three.js r180, one `RectAreaLight`, a rest detector and a warm-up behind the loader. No post effect, no extra render pass, no texture.

Extracted from Chronos · Frozen in Time, a luxury watch page where the page itself is a second frozen in time. Sam asked for "nice light sweeps on all the components, interior, exterior" whenever "the user is frozen in time", and the passes stayed on every section to the end. The full story is in [SOURCE.md](SOURCE.md).

**Needs a 3D scene with something glossy in it.** On matte materials the bar only brightens the object a little and reads as a flicker. **Reach for another skill when:** the metal looks flat all the time (the studio is the problem, use `3d-metal-material` or the studio in `procedural-watch`), the light should cross type rather than an object (the Light Sweep in `frozen-letters`), or the light should answer the scroll while it moves (`light-blades`). This one only plays when nothing moves.

## The mechanism

Three builds a separate version of each lit shader for each count of area lights in the scene. So a `RectAreaLight` with `visible = false` is not a dark light, it is no light: every material draws with the version that has no area light in it. The pass flips `visible` on for the 1.8 s it shines and off again. Both versions of every shader are built behind the loader by drawing one real frame with the bar and one without, so the flip only switches between two programs that already exist.

Take away the warm-up and the first pass compiles a program per lit material mid-page (a 160 to 180 ms frame in the demo). Take away the visibility switch and leave the bar in the scene at intensity 0, and every lit pixel pays for it on every frame (about 15% on the Chronos page, 8 to 27% on the demo's watch alone).

The rest is staging that made it read as light rather than an effect. The bar travels on an arc in the camera's own frame, so it looks the same from any angle, and it is sized from the camera's distance, so a macro gets a fine line and a wide shot a broad band.

## Numbers (Chronos `final`)

| Part | Value | Why |
| --- | --- | --- |
| Still means | no scroll change for 300 ms and the eased camera within 0.01 vh of the scroll | an ease still settling is motion, and a pass that starts while the camera drifts looks like a glitch |
| Wait before the first pass | 0.6 s of stillness on the hero, 1.4 s elsewhere | the hero is where people stop to look. Deeper in, a short stop between two flicks should not fire |
| Period | a pass every 6 s on the hero, 7.5 s elsewhere, while the visitor stays still | long enough to see the object at rest between passes |
| Pass | 1.8 s, the angle eased with smoothstep | quick enough to read as a glint, slow enough to follow over the parts |
| Arc | from 75° left of the line between subject and lens to 75° right, radius 0.6 × the camera's distance, raised 0.15 × the radius | starts and ends outside the frame. In the camera's frame, so every section gets the same pass |
| Bar | 0.07 × distance wide, 1.4 × distance tall, `lookAt(subject)` | sized to the shot. Tall, so it crosses every part in one go |
| Colour | `#fff1dc` | a warm white, a little warmer than the neutral studio |
| Intensity | 70 × sin(π × pass) on the hero, half of it elsewhere | rises and falls with the pass, so nothing pops. "Subtle, a little more on the hero" |
| Exists | only while 0 < pass < 1 | always there at intensity 0 it cost about 15% of every frame |
| Interrupt | any motion ends the pass at once and resets the wait | the light belongs to the still moment |
| Warm-up | one real frame with the bar and one without, every mesh shown, culling off, through the same targets and post chain as the page | built in place, so the visitor never meets a compile |

At the peak the bar crosses the mirror direction of the largest flat faces (on the watch: the plates, the dial, the bracelet tops) and the whole object brightens for a moment. That is the approved look: the watch's mean brightness rises about 2.35 times at the peak on the Chronos page and 2.25 times in the demo.

## Build it

The module is [assets/light-pass.js](assets/light-pass.js), about 120 lines with comments. The steps below are what it does and what the page has to give it.

### 1. The bar, placed in the camera's frame

```js
import * as T from 'three'
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js'

RectAreaLightUniformsLib.init()                      // the LTC tables area lights need, once
const bar = new T.RectAreaLight(0xfff1dc, 0, 1, 1)
bar.visible = false                                  // not dark: absent
scene.add(bar)

const smooth = x => x * x * (3 - 2 * x)
const right = new T.Vector3(), up = new T.Vector3(), back = new T.Vector3()
function place(camera, focus, dist, p, hero = 1) {
  camera.matrixWorld.extractBasis(right, up, back)   // back points from the subject to the lens
  const a = (-75 + 150 * smooth(p)) * Math.PI / 180, r = dist * .6
  bar.position.copy(focus).addScaledVector(back, Math.cos(a) * r).addScaledVector(right, Math.sin(a) * r).addScaledVector(up, r * .15)
  bar.lookAt(focus)
  bar.width = dist * .07; bar.height = dist * 1.4
  const passing = p > 0 && p < 1
  bar.intensity = passing ? 70 * (.5 + .5 * hero) * Math.sin(Math.PI * p) : 0
  bar.visible = passing
}
```

`focus` is the point the camera looks at and `dist` the camera's distance to it. On a page with a camera rig that is the target and the length of the lens arm. With orbit controls it is `controls.target` and `camera.position.distanceTo(controls.target)`.

### 2. Decide when the visitor is still

```js
let movedAt = 0, lastScroll = -1
function stillNow(now, scroll, easedScroll) {
  if (Math.abs(scroll - lastScroll) > 1e-3) { lastScroll = scroll; movedAt = now }
  return now - movedAt > 300 && Math.abs(scroll - easedScroll) < .01   // input quiet, and the camera has arrived
}
```

Count every input that moves the camera (scroll, drag, wheel, keys). Leave out motion that is part of the rest itself: on Chronos the hero turns a few degrees toward the pointer and the watch ticks, and neither counts.

### 3. Run it once a frame, after the camera is placed

```js
let still = 0, clock = -1
function updatePass({ camera, focus, dist, resting, busy, hero, dt, reduced }) {
  still = resting && !busy ? still + dt : 0
  const wait = hero > .5 ? .6 : 1.4
  if (reduced || still < wait) { bar.visible = false; bar.intensity = 0; clock = -1; return }
  clock = clock < 0 ? 0 : clock + dt
  const period = hero > .5 ? 6 : 7.5
  place(camera, focus, dist, Math.min(1, (clock % period) / 1.8), hero)
}
```

`busy` is anything else that owns the camera (Chronos passed its opening move). `hero` is 1 on the first screen and falls to 0 over the next 40 vh. `dt` is the page's own clock in seconds, so a slow motion or a stepped recording clock slows the pass with everything else.

### 4. Warm up both versions behind the loader

```js
function warmUp(renderFrame) {
  const shown = [], culled = []
  scene.traverse(o => {
    if (o === bar) return
    if (!o.visible) { shown.push(o); o.visible = true }
    if (o.frustumCulled) { culled.push(o); o.frustumCulled = false }
  })
  place(camera, focus, dist, .5)
  bar.visible = true;  renderFrame()                 // every lit shader, with one area light
  bar.visible = false; renderFrame()                 // and without
  shown.forEach(o => { o.visible = false }); culled.forEach(o => { o.frustumCulled = true })
}
buildScene(); warmUp(() => post.render(scene, camera)); hideLoader()
```

`renderFrame` must draw exactly the way the page draws: the same render target, the same post passes, the same shadow settings. Create the bar before the warm-up and after anything else that adds materials (Chronos built the hall and the collection's colourways first). After this, `renderer.info.programs.length` must not change for the rest of the visit.

### 5. Leave a material out of the light

A floor or a wall near the subject catches the bar too, and a bright band sweeping over the floor reads as a lamp, not a reflection. Chronos took the area light out of the stone's shader:

```js
material.onBeforeCompile = s => {
  s.fragmentShader = s.fragmentShader.replace('#include <lights_fragment_begin>',
    T.ShaderChunk.lights_fragment_begin.replace('( NUM_RECT_AREA_LIGHTS > 0 ) && defined( RE_Direct_RectArea )', '0'))
}
```

Edit the chunk's text like this rather than redefining `NUM_RECT_AREA_LIGHTS`: three swaps that name for a number before compiling, so a `#define` of it breaks the shader. The material still gets two versions (the light count is part of its program key), so it still needs the warm-up.

### 6. Reduced motion

No passes. A light that moves across the object is motion, and the still object is the composed frame. The demo says so in its note.

## Expensive gotchas (symptom first)

- **The page freezes for a moment the first time the light appears.** A program per lit material compiles on that frame. In the demo with `?nowarm`: 19 programs before the first pass, 34 after, a 160 to 180 ms frame. Warm up both versions (step 4).
- **It still compiles mid-page after `renderer.compile(scene, camera)`.** `compile` builds programs for drawing to the screen, with tone mapping on. A page that draws into a float target for its post pass draws with tone mapping off, which is a different program (Chronos: seven programs built on the first scroll, the worst a 145 ms freeze). Draw one real frame through the whole pipeline instead.
- **Every frame got slower, even between passes.** The light stayed in the scene at intensity 0. Intensity is a uniform, not a define, so every lit fragment still evaluates the area light. About 15% on the Chronos page. The demo's first-try switch shows it live in the frame readout: 8 to 27% on the watch alone, depending on what else shares the GPU.
- **Turning the studio across the object changes nothing.** The first Chronos try rotated the environment's softboxes. On black titanium the reflections barely moved. A real light in front of the object, with its own reflection, is what reads as a pass.
- **A band of light slides across the floor.** The floor is lit by the bar like any material. Take the area light out of its shader (step 5).
- **The pass never starts.** Something keeps "moving": an idle turntable, a damped ease that never reaches its target, a pointer sway counted as input. Count only input and the camera's arrival.
- **A pass starts while the page is still gliding.** Smooth scroll keeps moving after the wheel stops. Test the eased value against the scroll position, not only the time since the last wheel event.
- **The shader fails to compile, or the bar is black.** `RectAreaLightUniformsLib.init()` was never called, so the LTC tables are missing.
- **The light stays "on" between passes in a log.** `Math.sin(Math.PI)` is 1.2e-16, not 0. Set the intensity to 0 outside the pass instead of trusting the sine.
- **The whole object flashes white mid-pass.** The bar crossed the mirror direction of big flat faces. It is the approved look on Chronos (see the numbers). On a product made mostly of flat faces, lower the intensity or frame it so the mirror angle falls late in the pass, where the sine is lower.
- **A recording shows the pass in the wrong place or stuttering.** The pass runs on the page's frame clock (`requestAnimationFrame` and `performance.now`). Record with a stepped clock that drives both.

## Cost

Measured on the demo (M1 Max, headless Chrome, 1440 × 900 at 1x, other headless Chromes running):

| | |
| --- | --- |
| Programs | 19 with no light, 35 after the warm-up (each lit material twice, plus the X-ray outline) |
| First pass without the warm-up | 15 programs compiled on one frame, 163 to 179 ms (173 in the last run) |
| Frame between passes | the same as with no light in the scene, within the noise of a shared GPU (up to 11% either way in these runs) |
| Frame with the bar always there at 0 | 8 to 27% more than between passes |
| Frame mid-pass | about the same as always there: the cost is the light being evaluated, not its brightness |
| Memory | the two LTC tables (64 × 64, half float), about 64 KB |

Not measured: phones. The fragment cost scales with the lit pixels, so a full-screen product on a phone pays the same share.

## Adapt it

The module only needs the camera, the point it looks at and the distance. What changes per product:

- **A car on a turntable or in a scroll story.** Larger distances make the bar large too, which is right: a broad band down the flank and over the glass. Keep the arc in the camera's frame. Take the area light out of the floor and the backdrop (step 5). Long flat panels flash at the mirror angle, so start the intensity at about 40 and raise it until the flank reads.
- **A phone or a laptop.** Mostly flat glass in a thin metal frame. The pass shows best as a band crossing the screen glass, so frame the device a few degrees off face-on. On a black screen the band is the whole effect, so it can come every 4 s.
- **Jewellery, a ring or a bottle in macro.** A small distance gives a fine line, as on the watch's balance close-ups. Facets (a diamond, cut glass) catch it one after another, so it reads as sparkle with no extra work. Keep the 0.6 s wait: people stop to look at jewellery.
- **Several stations on one page.** Pass `hero` as 1 on the first screen and 0 elsewhere, as Chronos did. Deeper sections get the 1.4 s wait, a 7.5 s period and half the intensity.

## Verify

- `renderer.info.programs.length` right after the warm-up equals the count during and after a pass.
- A lit material uses two different programs with the bar and without, both already in its cache.
- Drag for a second: no pass while it moves, the pass in progress ends at once, and the next one starts 0.6 s after the camera comes to rest.
- Draw the same instant with and without the bar at several phases: the light the bar adds moves from left to right across the object.
- Between passes the frame costs the same as with no light. The first try costs more.
- Reduced motion shows no pass.

`node scripts/check-demo.mjs agent-skills/3d/light-pass` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)). The demo, [demo/index.html](demo/index.html), is built from `demo/src/` with `node scripts/bundle-demo.mjs agent-skills/3d/light-pass` and uses the watch and studio from `procedural-watch`.
