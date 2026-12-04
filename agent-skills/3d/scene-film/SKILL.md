---
name: scene-film
description: Render a film of a page's own 3D scene, one frame at a time, so the film is the live scene exactly and plays where the live 3D can't (phones, a backdrop, a social cut). One view hook draws the scene from an eye, a look, a lens, the story position that sets the light and the page clock that moves the fire, and a script steps those numbers frame by frame in headless Chrome and encodes them with ffmpeg. Ships the renderer. Use for a video of a three.js or WebGL scene, exporting a Three.js camera move to MP4, a mobile video fallback for heavy 3D ("phones get the film, desktop gets the live 3D"), a day to night time-lapse of a 3D scene, a background video that matches the live scene, replacing an AI-generated video that "looks generated" with the real model, a frame-perfect canvas recording with no dropped frames, a CCapture-style offline render, deterministic frame-by-frame export, a poster frame that doesn't jump, or a lens on the film (depth of field, bloom, grain).
---

# Scene Film

A film made by the page's own renderer, drawn one frame at a time from a list of camera keys, then encoded. Three.js (any WebGL renderer works) for the frames, Chrome DevTools Protocol to drive the page headless, ffmpeg to encode. No screen recording, no MediaRecorder, no CCapture, no AI video.

Extracted from Ferrow, cabins for wild places, whose last call ran a Higgsfield night film that both blind judges read as generated. The film became the Ferrow 50 itself at dusk, drawn by the page's section renderer as the evening goes from blue hour to night. Sam picked it over the Higgsfield film against both judges. Phones play the film, wide screens get the live 3D. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the video is made of HTML scenes with a voice and captions (Meng's `html-explainer-video` or `html-reel`, which render a `window.__frame(t)` page the same frame-by-frame way, as screenshots of the whole page), you need the lens itself in the live scene (Meng's `control-camera-lenses`), you want a recording of someone using the page with a cursor (Meng's `codex/browser-video-recording`), or you need a still or a clip of a whole demo page with its UI (`scripts/shoot.mjs` in this repo). For stills of the 3D for a loader, `loader-handover` renders pictures the same way. For serving heavy films without slowing the first load, use `honest-loader`'s film queue alongside this one. This skill reads only the 3D canvas, through the page's own hook, so the film can stand in for the live scene.

## The mechanism

One view hook draws the page's 3D from five numbers (an eye, a look, a lens, the story position that sets the light, the page clock that moves the fire), and a script steps those numbers one frame at a time and encodes what the hook drew. So the film is the live scene, frame for frame, however slow the machine was while it rendered.

Three things make that hold, and each one fails in its own way when it is missing:

1. **The scene is a function of the view.** Everything it shows comes from `s` and `T`: the sun, the sky and the lamps from `s`, the flicker, sparks and smoke from `T`. Nothing reads a clock, nothing is random at draw time, nothing carries over from the last frame. Draw the same view twice and the pixels are identical.
2. **One hook draws any view into any canvas.** The page's live loop and the film script call the same function with the same numbers, so they can't drift apart. On Ferrow it was `window.__view` in `js/sections.js`, the same function that drew every photo stand-in on the page.
3. **Frames, not real time.** The script asks for frame 0, waits until it is drawn, reads the canvas, asks for frame 1. A frame that takes 300 ms to draw still lands at 1/24 s in the film. A screen recording would bake every stutter in.

Measured on the demo: the film's frame and the hook drawn at that frame's view differ by 1.5 to 2.1 of 255 on average (that is H.264 at crf 26), against 28 to 49 for another frame of the same film. With the page's main thread 95 ms busy every frame, the live side drew 10 frames a second while the film presented 23.4 and dropped none.

## What a page must expose

```js
window.__view = (canvas, view) => { /* draw view into canvas, filling canvas.width x canvas.height */ }
window.__ready = true   // once the scene is built and every texture is in
```

A `view` is `{ eye: [x, y, z], look: [x, y, z], fov, s, T }`, plus anything else the hook understands (Ferrow's took `dof`, `world`, `fx`, `door`). The hook draws in the same task (or returns a promise), and depends on nothing but its arguments: not the window's size, not the time, not the frame before. That is the whole contract for [scripts/render-film.mjs](scripts/render-film.mjs).

## Numbers (Ferrow's last call, picks16 and picks17)

| Part | Value | Why |
| --- | --- | --- |
| Film | 10 s at 24 fps, 240 frames | plays once as the last call locks under the header, then holds its last frame |
| Size | 1920 x 1080 wide, 1080 x 1920 phone, drawn at 2x and scaled down with lanczos | supersampled edges for free, the film never has to be quick |
| Story position | s from 0.775 to 0.858, eased in and out | the page's own sunset: blue hour to night, the fire lights about 3 s in, the string lights come on, the mist rises |
| Clock | T = 40 + t | past every one-time animation on the page clock (the loader's drawing ran from T 0.9 to 4.4) |
| Camera, wide | eye (7.85, 1.72, 22.9) to (7.5, 1.65, 22.3), about 7 cm a second, 54 degree lens aimed 5.5 m left of the cabin | the headline ends at 57% of the width, so the cabin starts at 55%. Slow enough to read as a held shot |
| Camera, phone | 90 degree lens from low on the path (eye 1.05 m up), aimed up at (2.8, 13.6, 4) | the words and two choices fill a phone's section. The first cut put the cabin behind the cards |
| Depth of field | focus 12 m (the porch), 8 px of blur toward infinity, capped at 6 px, on a 1920 frame | in the hook, because it needs the depth buffer |
| Bloom | everything over 0.64 blurred at sigma 20 (on 1920) and screened back at 0.7 | in ffmpeg, it only needs the picture |
| Grain | ffmpeg `noise=alls=6:allf=t` | moves every frame, so it reads as film, not a texture |
| Encode | H.264, preset slow, crf 26, `+faststart` | wide 1.37 MB, phone 0.95 MB. The first cut without the lens was 2.93 and 1.82 MB: blur and bloom compress well |
| Which one plays | the film at 760 px wide or less, the live 3D above, chosen once at load | on a wide screen the guestbook camera walks out of the cabin live and lands on the film's own frame. Phones keep the Cabin book and get the film |
| Loading | queued until the page is up and the section is within six screens, one film at a time, fetched whole into a blob URL | nothing fights the build for the line, and a blob seeks and loops on any server |
| Start | the poster is the film's own first frame. On `loadeddata`, seek to 0.001, then hide the still | Sam: "there's no frame shifting" |

Demo numbers: 6 s, 144 frames at 960 x 540 drawn at 2x, plain film 288 KB, lens film 224 KB, rendered in 11 to 16 s each on an M1 Max (most of it PNG encoding and the trip over the DevTools protocol).

## Build it

### 1. Make the scene a function of the view

List everything that moves. Each thing gets its value from `s` or `T` inside one function, `set(s, T)`, that the hook calls before it renders.

```js
// Ferrow's flicker, main.js lightAt: a function of T, so frame 117 flickers the same way every time it is drawn
const fl = (T, k) => .82 + .18 * Math.sin(T * 9.1 + k) * Math.sin(T * 5.3 + 2 * k) + .06 * Math.sin(T * 23 + k)
function set(s, T) {
  const night = ss(.04, .95, s), burn = ss(.22, .34, s)
  sky.uniforms.uZen.value.copy(ZEN_DUSK).lerp(ZEN_NIGHT, night)
  fire.light.intensity = 18 * burn * fl(T, 4)
  flame.uniforms.uT.value = T                       // shaders get T as a uniform, never their own clock
  smoke.forEach((p, i) => { const life = (T * .085 + i / 7) % 1; p.position.y = FLUE.y + life * 4.6 })
  return lerp(1.08, 1.4, night)                     // the exposure for this view
}
```

Seed any randomness at build time (`seeded(50)`), never per frame. Anything with history (particles integrated with `dt`, temporal anti-aliasing, a spring settled over frames, physics) has to become a function of `T`, or stay out of the hook. Sparks become `life = fract(T * speed + seed)`.

### 2. Expose the hook

The demo's [view.js](demo/src/view.js), the same shape as Ferrow's: one renderer draws into the top-left corner of its own canvas, and the corner is copied into the target in the same task. Nothing extra goes to the GPU, and a live canvas, a photo slot and the film script can all ask for views.

```js
export function createView({ scene, set }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setPixelRatio(1)
  const camera = new THREE.PerspectiveCamera(50, 16 / 9, .1, 900)
  let cw = 0, ch = 0
  return function view(cv, o) {
    const w = cv.width, h = cv.height
    if (w > cw || h > ch) { cw = Math.max(cw, w); ch = Math.max(ch, h); renderer.setSize(cw, ch, false) }
    renderer.toneMappingExposure = set(o.s, o.T)
    camera.position.set(...o.eye); camera.up.set(0, 1, 0); camera.lookAt(...o.look)
    camera.fov = o.fov; camera.aspect = w / h; camera.updateProjectionMatrix()
    renderer.setViewport(0, ch - h, w, h); renderer.setScissor(0, ch - h, w, h); renderer.setScissorTest(true)
    renderer.render(scene, camera)                 // or the lens pass when o.dof is set
    renderer.setScissorTest(false)
    cv.getContext('2d').drawImage(renderer.domElement, 0, 0, w, h, 0, 0, w, h)   // same task: the buffer isn't kept
  }
}
window.__view = createView(built); window.__ready = true
```

The aspect comes from the target canvas, so a 16:9 film and a 9:16 phone cut are both right. Draw a few views into a hidden canvas while the loader is up: the first draw compiles every shader (Ferrow warmed the dusk porch and the lens this way).

The lens goes in the hook when it needs depth. The demo's port of Ferrow's thin-lens gather renders into a multisampled target with a depth texture, then each pixel gathers 24 samples over a disc of `|1/focus - 1/z| x k x focus` pixels, capped, with the rule that no sharp sample bleeds onto a blurred one ([view.js](demo/src/view.js)).

### 3. Write the plan, compose with stills

```json
{ "seconds": 10, "fps": 24, "clock": 40, "ease": "inout", "sEase": "inout",
  "keys": [ { "t": 0,  "eye": [7.85, 1.72, 22.9], "look": [-5.6, 2.45, 9], "fov": 54, "s": 0.775 },
            { "t": 10, "eye": [7.5,  1.65, 22.3], "look": [-5.5, 2.4,  9], "fov": 54, "s": 0.858 } ],
  "dof": [12, 8, 6], "post": "lens" }
```

[scripts/plan.mjs](scripts/plan.mjs) turns it into one view per frame (frame f at t = f / fps, numbers and arrays eased between keys, anything else held). Call the length `seconds` (it also reads `duration`, then the last key's time).

Each cut is its own plan, with its own keys, lens and `dof` focus measured from its own eye. Ferrow's phone cut is a 90 degree lens from low on the path, not the wide plan's 54 degrees widened. The lens (`dof` and `post`) is for the film only: the live canvas draws the same views without it, because a depth pass every frame is exactly what the film saves. Compose before rendering a whole film: `--test 0,5,9.9` writes stills at those seconds at the film's size. Compose each cut for the layout it sits under: where does the headline end, what covers the bottom third on a phone.

### 4. Render

```bash
node scripts/render-film.mjs --url http://localhost:8016/?shoot --film films/dusk.json --out media/dusk.mp4 --poster
node scripts/render-film.mjs --url http://localhost:8016/?shoot --film films/dusk-p.json --size 1080x1920 --out media/dusk-p.mp4 --poster
```

It opens the page headless (GPU on), waits for `__ready`, draws frame 0 once and throws it away (shader compile), draws frame 0 twice more around another frame and warns if they differ (the hook isn't pure), then renders every frame into a canvas over the whole window, reads it with `toDataURL`, closes Chrome, encodes, writes the poster from the encoded film, and checks the film's frame count and size against the plan. `--post lens` (or `"post": "lens"` in the plan) adds the bloom and the grain. The film is converted and tagged BT.709, limited range. On the demo's dusk scene, ffmpeg's untagged default came out within half a level of that, so it matters more on saturated scenes than on this one, but it costs nothing.

### 5. Serve it: film or live, once, at load

```js
const PHONE = matchMedia('(max-width: 760px)').matches          // Ferrow: once at load, by width
if (PHONE) {
  const v = Object.assign(document.createElement('video'), { muted: true, playsInline: true, loop: false, preload: 'auto', poster: 'media/dusk-p.jpg' })
  still.after(v)
  ;(window.__film || (f => f()))(() => fetch('media/dusk-p.mp4').then(r => r.blob()).then(b => { v.src = URL.createObjectURL(b) }), section)
  v.addEventListener('loadeddata', () => {                     // no jump: show the film's own first frame, then drop the still
    const show = () => { v.removeAttribute('poster'); still.style.visibility = 'hidden' }
    if (v.currentTime > 0) show(); else { v.addEventListener('seeked', show, { once: true }); v.currentTime = .001 }
  }, { once: true })
  // plays once when the section locks in, holds the last frame, starts over only after the section has left
} else startLiveScene()
```

When the film can't load, the still that stands in is the portrait cut's own: its poster (the film's first frame), or the hook drawing the portrait plan's view. Don't widen the wide plan's lens for it, because then the still and the film are two different pictures. The live loop and any `__demo.at(t)` stay on the wide plan.

`window.__film` is `honest-loader`'s queue. Under a recording mode (Ferrow's `?shoot`), seek the film to the page clock every frame and let the frame wait for `seeked`, because a video's own clock is wall time.

## Adapt it to another page

What changes: the scene's `set(s, T)`, the plan, the size of each cut. What stays: the hook's contract, frames not real time, T started past one-time animations, drawn at 2x, the lens split (depth in the hook, bloom and grain in the encoder), the film's own first frame as poster, the choice made once at load.

- **A product page with a heavy configurator (a watch, a sneaker, a car).** `s` is the colourway blend or the explode amount, `T` the ticking or a turntable. Render one short film per colourway for phones, and the same hook draws the colourway stills in the gallery, so every picture on the page matches the live model.
- **An architecture walk-through or a real-estate tour.** `s` is the time of day or the position along the walk. A film of the walk plays on phones and goes out as the listing's video. Keep the camera slow (Ferrow: 7 cm a second) and let `s` carry the change.
- **A launch reel or social cut from the site's own 3D.** A 1080 x 1920 plan with its own lens (Ferrow's 90 degree phone cut), rendered with `--post lens`, so the ad and the site show the same object in the same light. Use Meng's `html-reel` to cut it to a voice.

## Expensive gotchas (symptom first)

- **The film shimmers, or doesn't match the live scene.** The hook isn't a pure function of the view: a `Math.random()` per frame, a `dt` accumulator, a `performance.now()` in a shader uniform, a particle system that steps. The script draws frame 0 twice and warns before it renders 240 frames. The demo's check draws a view, another view, then the first again, and wants zero difference.
- **The opening animation shows up in the film.** The clock started at 0, where Ferrow's loader was still drawing its lines. Start `T` past every one-time animation (Ferrow: 40).
- **One frame jumps.** Ferrow's walk did, at exactly `s = 0.868`, where a clamp landed on a keyframe boundary and picked the next segment (60 dB of PSNR down to 21 for one frame). Keep plans inside one segment of the page's own curve, or stop 0.0001 short of a boundary.
- **The live side starts a second behind the film.** The first draw compiled every shader while the film was already playing: 27 frames missed on the demo's first try. Draw once into a hidden canvas before anything starts.
- **The film jumps when it starts playing.** The poster was a still made another way (the PNG, or an older render), a slightly different picture. Use the film's own first frame, seek to 0.001 on `loadeddata`, then hide the still.
- **The film won't loop or seek on the dev server.** The server has no byte ranges. Fetch it whole into a blob URL.
- **"It looks generated", or "it reads as a render".** The judges' words for the Higgsfield film, then for the first cut of ours. The lens closed it: depth of field focused on the porch, bloom on the bulbs and the fire, a fine grain. It also made the film half the size.
- **A recording of the page shows the film running ahead.** Recorders step the page's clock, but a video plays in wall time. In recording mode, seek the film to the page clock each frame and wait for `seeked` before the frame is taken.
- **The copy from the renderer comes out black.** `drawImage` ran after the task that rendered (a `requestAnimationFrame` later, an `await`), and the drawing buffer was gone. Copy in the same task, or set `preserveDrawingBuffer`.
- **The phone cut hides the subject.** The first portrait cut put the cabin behind the two choices. Compose every cut against its own layout with `--test` stills.

## Cost

| | |
| --- | --- |
| Render | the demo: 144 frames of 1920 x 1080 (960 x 540 at 2x) in 11 to 16 s. Ferrow's 240 frames at 3840 x 2160 were not timed |
| Download | Ferrow 1.37 MB wide, 0.95 MB phone (only phones fetch a film). Demo 288 and 224 KB |
| Playback | a hardware video decode, shown by the compositor. Nothing on the main thread, so a busy page doesn't touch it |
| On the page | the hook costs nothing extra: it is the renderer the page already has, pointed at a canvas |
| Upkeep | render again whenever the model, the light or the plan changes. The film is a picture of the scene on the day it was rendered |

## Verify

- The film follows the plan: frames = seconds x fps, its duration and size (the script checks this with ffprobe).
- At a few sample frames, the film's frame and the hook drawn at that frame's view at 2x, scaled down, differ by under 2.5 of 255 on average. Another frame of the same film differs by far more (the demo: 28 to 49).
- The same view twice gives identical pixels, with another view drawn in between. `T` moves a little (the fire), `s` moves the light a lot.
- With the main thread busy, the live side drops frames and the film doesn't (the demo: 10 against 23.4 a second, none dropped).

`node scripts/check-demo.mjs agent-skills/3d/scene-film` runs all of these on the demo ([demo/check.mjs](demo/check.mjs)). The demo plays a film that this skill's script really rendered from the demo's own hook ([demo/make-film.mjs](demo/make-film.mjs)), inlined so the page stays one file.

## The demo's controls

Replay, Slow motion (four times slower, both sides), X-ray (the five numbers each side was drawn from, and live minus film eight times over in the corner), Machine Fast or Slow (95 ms of busy main thread a frame), Film Plain or Lens (the picks17 finish: depth of field from the hook, bloom and grain from ffmpeg). The lanes under the panes mark every film frame presented and every frame the live side drew. URL switches: `?xray=1`, `?machine=slow`, `?finish=lens`, `?slow=1`, `?film` (only the hook, for the renderer), `?pace=5` (for a recorder that slows the page five times). `window.__demo` holds `ready`, `plan`, `viewAt(t)`, `view` (the hook), `at(t)` (both sides on one frame), `live` and `film` (frame, fps, missed).
