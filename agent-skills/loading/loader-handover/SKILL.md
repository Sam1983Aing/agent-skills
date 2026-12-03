---
name: loader-handover
description: Make a page's loader and its 3D hero one continuous shot. The loader is pictures of the page's own 3D object, rendered from the camera the page opens on at the pose it comes to rest in, darkened, with one part moving (a watch's hands, a car's wheels, a liquid line) while the scene is built. The live object takes over in the dark while that part still moves, under a black layer that matches the pictures' brightness exactly, the part glides to rest, the light spreads out from it and the camera pulls back, so nobody sees a swap. Use for a loader or preloader that becomes the hero, "the loader feels disconnected from the page", "two sequences stitched together", a seamless handoff from loading screen to a Three.js or WebGL scene, a loader made of the product itself, a spinning watch loader, an intro that turns into the hero, a luxury product page whose 3D model takes seconds to build or download, or a crossfade from loader to page that shows two images at once. Needs a 3D hero.
---

# Loader Handover

A loader made of pictures of the page's own 3D object that hands over to the live object in the dark, while something in it still moves, and then lights up and pulls back as one image. Three.js r180 for the scene, a 2D canvas for the dark layer, Web Animations for the spin during the build, plain JavaScript for the rest. No video, no GSAP.

Extracted from Chronos · Frozen in Time, where the watch is built in code and takes 4 to 6 seconds, during which the page can draw nothing 3D. The full story is in [SOURCE.md](SOURCE.md).

**It needs a 3D hero.** If the hero is a photo or a video, show the photo. If the scene is ready in under about half a second, skip the loader. The pullback from a close-up is half of the effect, so the page has to open on a close-up of the object.

**Reach for another skill when:** the loader is its own effect and must keep animating smoothly through hundreds of milliseconds of blocked main thread, with a progress count (Meng's `fire-paper-loader`, a Worker drawing on an OffscreenCanvas). Use both if you want: this skill's pictures can spin over that loader's thread. For the headline arriving after the handover, `frozen-letters`. For the watch itself, `procedural-watch`.

## The mechanism

The loader's last frame and the page's first frame are the same image. Three things make that true, and taking away any one of them shows the seam:

1. **Pictures of the real object from the opening camera, at rest.** Render the loader's pictures from the live scene itself, at the exact framing the page opens on and at the pose the moving part comes to rest in. Metal catches the light differently at every angle, so a picture turned round never quite matches the real part, except at the angle it was rendered at. The part stays a picture until it is all but at rest, then the live part takes its place at the same angle.
2. **The swap happens in the dark, while something moves.** The loader shows its still picture at brightness `b` (0.22). After the swap a black layer at `1 - b` (0.78) lies over the live scene, so the live scene looks exactly like the picture did. The eye is on the moving part, which is still a picture, so nothing it looks at changes.
3. **One move after the swap.** The moving part glides to rest at its own speed (it only ever brakes), the light spreads out of the dark from that part, and the camera starts pulling back while the light is still spreading. Light and camera together, so it never reads as a lit screen arriving.

Measured on the demo with time stopped at the swap: the frames before and after differ by 0.9 of 255 over the dial. Without the dark layer that would be 25.7.

## How it plays out for someone who uses it

Sam asked: "if someone go to my repo and use the loader handover, how will it play out for them?" On their page, in this order:

1. They pick the opening framing (a close-up of their object) and the pose it rests in. These two are fixed from then on: change either and the pictures must be rendered again.
2. A script renders the pictures from their live scene: the object without its moving part, and the moving part alone (and any followers alone, cropped, with the rest of the object hiding them where it covers them). [scripts/render-pictures.mjs](scripts/render-pictures.mjs) is the watch's version, about 12 seconds.
3. The page paints those pictures first, darkened, with the moving part turning on the compositor. Then it builds or downloads the 3D scene, which can block the page for seconds.
4. When the scene is ready it draws one frame behind the loader (shader compile) and keeps drawing for 250 ms under it.
5. The swap, the landing, the light and the pullback run from one clock. About 3.5 s from the end of the build to the page fully lit.

What they will tune: the moving part and how it loops, the rest pose, where the light starts, the hero framing at the end of the pullback. What they keep: the brightness pair, the order of events and the timings in the table below.

## Numbers (Chronos, approved rounds 14 to 17 and c09)

| Part | Value | Why |
| --- | --- | --- |
| Face picture | `filter: brightness(.22)` | dark enough that a swap can't be seen, light enough to read the dial |
| Dark layer | black at 0.78 over the live scene | 1 minus the face's brightness: the same image on both sides |
| Loader background | the page's backdrop with every colour times 0.22 | the backdrop shows through the live canvas too, so it must match as well |
| Spin | minute hand 1.6 s a turn, hour hand 19.2 s | quick enough to hold the eye, 12 to 1 like a watch |
| Wheels | -1, 1, -2, 3, -5 turns per turn of the minute hand | whole numbers, so every wheel is back in its picture's pose whenever the hand is |
| Settle | 250 ms of live drawing under the opaque loader | nothing compiles or uploads at the swap |
| Swap | timed so the hands spin on for 0.3 s after it, then land | the eye is on a hand in full spin at the swap, never on a hand at rest |
| Still pictures | fade out over 0.4 s after the swap | they are already identical to what is under them |
| Landing | 1.1 s, start speed 1.5 to 4 times the average | it starts at the speed the hand already has and only brakes |
| Light and pullback start | at 70% of the landing | c05: starting after the landing read as a cut to a lit screen |
| Live hands take over | at 90% of the landing | within about 2 degrees of rest, where picture and hand are one image |
| Light | 2.2 s, radius `lit^0.85 x (0.62 x diagonal + feather)`, feather 0.95 x the dial picture | c05: 0.9 s with a narrow edge uncovered the whole case in 0.2 s |
| Pullback | 3.8 s, `1 - (1-u)^4 (1+4u)`, frame 1.7 to 2.75 units, lens 26 to 11 degrees | slope 0 at the start, half the move by a third of the time, a long settle |
| Clocks | advance at most 50 ms a frame | a stutter pauses the move instead of skipping to the end |
| Copy | fades in from 52% to 85% of the pullback | the headline arrives as the camera settles |
| Vignette | clear to 22vmin, base colour at 80vmin, fades over 2.2 s from the landing | the edges are the last to light |
| Ring of light | 2.2 px hairline on the chapter ring (79.2% of the picture) and the bezel (91%), 3.2 s and 6.4 s a turn, full light for half the trail then fading to nothing | c09: "it just slowly disappearing" |
| Pictures (demo) | face 1200 px WebP at quality 58 (101 KB), hands 1600 px at 86 (27 KB), five wheels (23 KB) | the face is only seen at 22%. Chronos served 2000 and 3000 px sets by `srcset` |

## Build it

The demo has the whole thing in one file: [demo/index.html](demo/index.html), built from [demo/src/main.js](demo/src/main.js). The parts that don't depend on the object are in [assets/handover.js](assets/handover.js) (timings, glide, pullback curve, clock, dark layer, silhouettes) and [assets/glint-ring.js](assets/glint-ring.js) (the ring of light).

### 1. Render the pictures from the live scene

Same renderer, same studio, same post pass, same camera as the page's opening, on a square window (so the lens rule below can place them on any window shape), transparent background, the object at rest.

```js
stage.view({ yaw: 0, pitch: 0, fov: 26, distance: 1.7 / (2 * Math.tan(13 * DEG)), target: pivot })
watch.animate(0)                                 // 10:08:37, the rest pose
// the face: everything but the moving parts
hands.forEach(h => h.visible = false); wheels.forEach(w => w.visible = false)
// one moving part alone: everything else hidden
// one follower alone, hidden by what covers it: the rest draws depth only, drawn FIRST
const ghost = new THREE.MeshBasicMaterial({ colorWrite: false })
root.traverse(o => {
  if (!o.isMesh || isInside(o, wheel)) return
  if (o.material.transparent || o.material.alphaMap) { o.visible = false; return }   // glass and print hide nothing
  o.material = ghost; o.renderOrder = -1          // three sorts opaque meshes by material before depth
})
```

Capture with Chrome DevTools Protocol `Page.captureScreenshot({ format: 'webp', quality, clip })` on a transparent default background, the followers cropped to themselves with their pivot written beside them. Inline them as data URLs for a one-file page, or serve them as files.

### 2. The loader: paint it first, spin it on the compositor

```css
.loader { position: fixed; inset: 0; z-index: 10; background: /* the page backdrop, every colour x 0.22 */ }
.dial { position: absolute; left: 50%; top: 50%; width: var(--dial); height: var(--dial); translate: -50% -50% }
.dial img { position: absolute; inset: 0; width: 100%; height: 100%; will-change: transform }
.face, .wheel { filter: brightness(.22) }
```

```js
// The pictures were rendered on a square window. The camera widens its lens on windows under 1.25:1, so the
// picture is scaled by the same rule, and slid by the camera's view offset if it has one.
const fit = a => Math.pow(Math.max(1, 1.25 / a), .72)
dial.style.setProperty('--dial', innerHeight * fit(1) / fit(innerWidth / innerHeight) + 'px')

await Promise.race([Promise.all(pictures.map(i => i.decode())), sleep(1500)])   // a blocked page can't show a new image
const spins = [minute.animate([{ rotate: '0deg' }, { rotate: '360deg' }], { duration: 1600, iterations: Infinity }), ...]
spins.forEach(a => a.startTime = document.timeline.currentTime)                  // all in step
await frames(2)
const stage = createStage(...)        // blocks for seconds: the spin keeps going on the compositor
stage.render()                        // compiles every program, still behind the loader
```

### 3. Take the spin over in the first frame after the build

```js
requestAnimationFrame(function loop(now) {
  requestAnimationFrame(loop)
  const t = clock.tick(now)                                  // createClock(): capped at 50 ms a frame
  if (spins) { spin0 = t - spins[0].currentTime; spins.forEach(a => a.cancel()); spins = null }
  advance(t); present(t)                                     // from here every angle comes from t
})
```

Read `currentTime` inside requestAnimationFrame. Read right after the build returns, it is the time of the last frame before the build, and the hands jump back by the length of the build.

### 4. Swap in the dark, while the part still moves

```js
const [later] = spinAt(t + 300)
if (t - underAt >= 250 && canLand(startSpeed(225, 1100, mod(REST - later, 360)))) {
  loader.style.background = 'transparent'   // the live scene shows through, under the dark layer
  darkCanvas.style.visibility = 'visible'   // black at 0.78, drawn every frame since the live view started
  fadeStillPictures(400)                    // the face and wheels: identical to what is under them
  ref = projectPivot()                      // where the hands are on screen at the loader's framing
}
```

The moving parts stay pictures and keep turning, now from the clock. The live wheels get the same turn on top of their own: `wheel.rotation.z -= ratio * (am - REST) * DEG`.

### 5. Land, light, pull back

```js
const u = clamp01((t - landAt) / 1100)
am = fromM + (toM - fromM) * glide(u, m0)              // toM = am + mod(REST - am, 360): forward, never back
if (u >= .7 && lightAt === null) lightAt = pullAt = t  // the light and the camera start together
if (u >= .9) { liveHands.visible = true; handPictures.style.opacity = 0 }   // same frame
dark.draw({ lit: clamp01((t - lightAt) / 2200), cx, cy, size: dialPx * dpr, cuts })
camera(pullEase((t - pullAt) / 3800))                  // log-lerp lens and frame from the opening to the hero
```

`cuts` are soft silhouettes of the hands made from their pictures (`softSilhouette`), drawn `destination-out` at the live hands' angle, and placed by projecting the live pivot every frame and scaling by its distance on screen against `ref`. Without that, the cut-outs stay where the hands were at the loader's framing and leave a dark ghost of the needle on the lit dial as the camera draws back.

### 6. Reduced motion

No spin, no swap: the still loader until the scene is built, then the hero at rest, lit, with the copy. No running animations.

## Adapt it to another page

Swap the subject and the sentence still holds: pictures of the object from the opening camera, the swap in the dark while one part moves, the light from that part, the pullback.

- **A perfume bottle.** The moving part is the liquid line rising: a picture of the juice alone, clipped by an inset that rises and starts again (a translate, not a rotate). It lands at the rest fill level with the same glide. The light spreads from the liquid's surface or the atomiser. The ring of light becomes an arc along the shoulder, or goes. Glass is mostly reflection, so render the bottle's pictures with the same environment map and exposure as the page, or the swap shows.
- **A sneaker or a car.** Wheels are the watch's wheels: each one its own picture turning by a whole number of turns per turn of the master, so they land in their pose. For a shoe on a turntable, one rotating picture won't do (the object turns in 3D): use a short sequence of pictures of one turn (24 to 36), step through them, and swap on the frame whose angle the live camera holds. The light spreads from the headlights or the sole's light line.
- **A speaker.** The cone pulses (a scale on the cone's picture around its centre), lands at scale 1, and the light spreads from the cone. Keep the pulse a whole number of beats per loop of anything else that moves.

What changes each time: the moving part and its loop, the rest pose, the light's centre, the hero framing. What doesn't: 0.22 and 0.78, the 250 ms settle, the swap before the landing, brake-only landing, light and pullback together at 70%, the live part at 90%, 2.2 s of light, 3.8 s of pullback, clocks capped at 50 ms.

## Expensive gotchas (symptom first)

- **"Two sequences stitched together."** The pictures crossfaded over the live scene while its camera was already moving, so for 0.7 s two images of the object were on screen, lit differently. The demo's first-try switch shows it: 14.7 of 255 of second image over the dial while the camera moves, against 1.4 in the dark.
- **"The hero screen just loads."** The light uncovered the whole object in about 0.2 s while the camera had moved 6% (c05). Start the light and the pullback together at 70% of the landing, spread the light over 2.2 s with an edge as wide as the dial.
- **The hands change tone as they come to rest.** The pictures were rendered pointing at 12 and turned. Render them at the rest pose and keep them until 90% of the landing.
- **A shadow of the needle stays on the dial after the zoom-out.** The dark layer's cut-outs were drawn where the hands sat at the loader's framing. Project the live pivot every frame (c06).
- **The hands show only at the end of the loader.** The pictures loaded during the build, and a blocked page can't put a new image on screen. Wait for `decode()` (1.5 s at most), then two frames, then build.
- **The hands jump back when the clock takes over.** `currentTime` was read before the page's timeline caught up with the build. Read it inside requestAnimationFrame.
- **A wheel picture shows the whole wheel through the bridges.** three.js sorts opaque meshes by material before depth, so the depth-only meshes drew after the wheel. `renderOrder = -1` on them. And hide glass and printing: as depth they cover everything.
- **A wheel jumps at the swap or at the landing.** Its ratio to the master isn't a whole number, so it is somewhere else each time the master comes round.
- **The swap shows as a faint step in the background.** The loader's backdrop wasn't dimmed by the same 0.22 as the picture. Multiply every stop of the page's backdrop gradient.
- **The swap stutters.** The first frame of a scene compiles every shader (about 1.5 s for the watch). Draw once behind the loader and keep drawing 250 ms before swapping.
- **Loader and scene don't line up on a phone.** The camera widened its lens on a narrow window and the picture didn't follow. Scale it by the same rule, and slide it by the camera's view offset.
- **Safari sometimes shows a whole cone of light.** It dropped the CSS mask that cut a conic gradient down to a ring. Draw the arc into a canvas and turn the canvas.
- **The ring's tail reads as grit on a retina screen.** Specks brighter than the line under them. One smooth stroke, specks never brighter than the line, and judge at 2x: a 1x clip smooths the grain away (c09).

## Cost

| | |
| --- | --- |
| Download | 150 KB of pictures in the demo (inlined, 199 KB as base64). Chronos: the 2000 px face 413 KB, the hands 50 KB, a 3000 px set for big retina windows |
| Build | unchanged. The loader adds the wait for its pictures to decode (about 50 ms here, 1.5 s at most) and one frame behind it |
| Per frame | the dark layer: a full-window 2D canvas, one fill, one radial gradient, two `drawImage`. About 4 ms of main thread per frame at 1440 x 900 while the light spreads (5.5 ms a frame against 1.2 once it has gone, headless Chrome on an M1 Max with other work running) |
| Duration | about 3.5 s from the end of the build to the page fully lit, plus up to 1.1 s waiting for the hand to reach landing range on a first load |
| Upkeep | render the pictures again whenever the object's look, the rest pose or the opening framing changes |

## Verify

- With time stopped at the swap, the frame before and after differ by under 1.5 of 255 over the frame and 2.5 over the object (the demo: 0.6 and 0.9 on desktop, 0.6 and 1.2 on a phone).
- The dark layer's alpha plus the picture's brightness is 1.
- The moving part only ever slows down while it lands, and lands exactly on its rest pose. Every follower lands on its own rest pose.
- The cleared share of the dark layer grows without a step over about 2.2 s (the demo: at most 9.4% in 0.1 s), and the camera's distance only grows.
- Headless Chrome can't screenshot a page whose main thread is blocked (the capture waits for the build), so check the spin through its own clock: when the page takes the pictures over, they are as far into their spin as the build took.

`node scripts/check-demo.mjs agent-skills/loading/loader-handover` runs these on the demo, on a stepped clock (`?step`), together with the first try's jump and the controls ([demo/check.mjs](demo/check.mjs)).

## The demo's controls and clocks

Replay (the watch is built, so the pictures spin 2.4 s instead of the build), Slow motion (4 times slower), Hold on the loader (pictures only, turning), X-ray (pictures rimmed and tinted cyan, the dark layer violet with the live hands cut out of it, the light's soft edge as a dashed ring, a timeline that flags the swap), and Handover: In the dark or Crossfade, the first try. URL switches: `?xray`, `?mode=first`, `?hold`, `?step`. `window.__demo` holds `ready` (the moment of the last swap, from `performance.now()`), `state`, `turns()`, `step(ms)`, `replay()`.

The first load spins the pictures with Web Animations on `document.timeline`, because the build blocks the page. From the first frame after the build, everything, the pictures' angles included, comes from one clock read from `performance.now()` in requestAnimationFrame, so a stepped clock records it frame by frame. Record from Replay.
