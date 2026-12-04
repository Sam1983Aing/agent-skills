---
name: honest-loader
description: A boot screen that tells the truth while a heavy page loads. It is written in the HTML, so it paints with the first frame before any script. Its bar moves only on real counts (files that have arrived, then named build steps, each given one frame to paint its name). Its one moving light is a CSS transform the compositor runs, so it keeps moving while JavaScript blocks the main thread. Heavy films wait in a queue until the page is up and their section is near. Use for a loading screen, preloader or splash on a three.js, WebGL or procedural page, "the screen goes black for a long time", "people think it's broken while it loads", a loader that freezes, stutters or shows lonely lines, a progress bar that lies or jumps, real loading progress or a loading percentage, a loader that keeps moving during a long task, videos that hold up the first load, lazy loading films, or a layout shift hidden under the loader.
---

# Honest Loader

A boot screen made of plain HTML and CSS with a small classic script in the `<head>`. It paints first, counts what has really happened, names what the page is doing, and stays alive while the build blocks the page. No library, no canvas, no Worker. It works in front of any build, three.js or not.

Extracted from Ferrow, cabins for wild places, a drafting-sheet landing page whose procedural 3D cabin blocks the main thread for about 4 seconds while it is built. The full story is in [SOURCE.md](SOURCE.md).

**When to use it:** the page needs more than about a second before it can show itself, and that time goes into downloading and then building (geometry, textures, shader compiles, parsing). **When not:** a page that is ready in under a second on a mid phone (a boot screen that flashes is worse than none), or a page of photos and copy (lazy-load the images instead).

**Reach for another skill when:** the loader should be pictures of the page's own 3D object that hand over to it in the dark (`loading/loader-handover` in this repo), or the loader must be a rich drawn animation that keeps its full frame rate through long blocks (Meng's `fire-paper-loader`, a Worker drawing on an OffscreenCanvas). This one is about honesty: real counts, motion that needs only the compositor, and heavy media held back. It combines with both. On Ferrow, the lockup loader played after this boot screen.

## The mechanism

The boot screen is in the HTML, so it is on screen before the first long task, and everything it says is true: **the bar moves only when something really happened, and the only thing that moves on its own is a transform animation, which the compositor keeps running while the main thread is blocked.**

Three parts. Take any one away and the black screen or the frozen one comes back:

1. **First paint.** Inline `<style>` in the head and the markup first in the body. No webfont, stylesheet or module has to arrive first.
2. **Real counts.** A `PerformanceObserver` counts files as they arrive (up to their share of the bar). Then the build calls `__boot(p, 'Planting the forest')` before each step and waits one frame, so the name is painted before the step blocks. The bar only grows.
3. **Compositor-only motion.** The light is `@keyframes` on `transform`, and the fill eases on `transform`. Nothing that moves depends on JavaScript.

Then the part that made the wait shorter in the first place: heavy films wait in a queue (`__film(job, near)`) until the page is up and their section is close, so they never fight the scripts for the connection.

Filmed from the compositor on the demo, inside each blocked step of 450 to 650 ms, the CSS light showed 13 to 30 different positions in the 22 to 34 frames filmed. A requestAnimationFrame light beside it moved 0 px.

## Numbers (Ferrow, `versions/v28-final`)

| Part | Value | Why |
| --- | --- | --- |
| Where it lives | inline `<style>` and `<script>` in the head, `#boot` first in the body | paints before any stylesheet, font or module arrives |
| Lockup | the mark and the word as hairlines, paper at 16 to 22%, `min(500px, 80vw)` wide, exactly where the loader draws it | the loader then draws over it and nothing jumps |
| Bar | 180 × 1 px, track paper at 20%, fill red `#c8372d` | a thin rule, like the page's drafting lines |
| Fill | `transform: scaleX(p)`, eased 0.6 s `cubic-bezier(.2, .7, .2, 1)` | transform, so the ease finishes on the compositor even if a step blocks right after |
| Files' share | 4% to 60%: `0.04 + 0.56 × files / 68`, 68 files counted on the page | on a 20 Mbps line the files were most of the wait |
| Build steps | 62% Building the cabin, 72% Planting the forest, 80% Drawing the plans, 92% Lighting the rooms, then 100% Ready | set before each step, so the line says what is happening now |
| Step yield | `requestAnimationFrame`, then `setTimeout(0)` | one frame to paint the name, about 16 ms a step |
| Light | 46 px gradient, paper at 75% in the middle, 1.7 s a pass, `cubic-bezier(.45, 0, .55, 1)`, `translateX(-46px)` to `translateX(180px)` | transform only, so it runs through the blocked build |
| Marks | each square brightens from 20% to 62% paper as the bar passes 30, 60 and 90% | the lockup fills with the progress |
| Status | Barlow Condensed 500, 11 px, 0.24 em tracking, capitals, paper at 66% | names what the page is doing, in the page's own words |
| Handover | clear at the loader's first frame, fade 0.6 s once the mark is inked (1.3 s in), removed 0.8 s later, cleared anyway 2.6 s after ready | every path clears it |
| Films | the queue opens 3.5 s after ready, one film at a time, each waits until it is within six screens (`rootMargin: 600%`) | the opening plays first, and nothing downloads for a visitor who stays on the hero |
| Page under it | `visibility: hidden` until the boot screen clears | the hero composing under it counted as a 0.36 layout shift |

What it changed, measured on Ferrow with a cold cache:

| | Before | After |
| --- | --- | --- |
| Page ready on a 20 Mbps line | 16.2 s | 2.9 s |
| Downloaded before the first frame | 35 MB | 7 MB |
| Screen black before anything showed | about 15 s | 0 (the boot paints first) |
| Films fetched while sitting on the hero for 40 s | 39.8 MB | 0 |
| Layout shift | 0.36 | 0.004 |

The boot still blocks the main thread for about 4 s in all, the longest task 2.0 s. The light moves through all of it.

## Build it

### 1. The boot screen, in the HTML

```html
<head>
<style>
#boot { position: fixed; inset: 0; z-index: 30; background: #1b1a19; display: grid; place-items: center; pointer-events: none; transition: opacity .6s ease }
#boot.b-done { opacity: 0 }
#boot:not(.b-go) ~ main { visibility: hidden }          /* the page composes under it without a layout shift */
#boot .b-row { position: absolute; left: 50%; top: calc(50% + 100px); transform: translateX(-50%); display: flex; flex-direction: column; align-items: center; gap: 14px; transition: opacity .35s }
#boot.b-go .b-row { opacity: 0 }
#boot .b-bar { width: 180px; height: 1px; background: rgba(244, 241, 233, .2); position: relative; overflow: hidden }
#boot .b-fill { position: absolute; inset: 0; background: #c8372d; transform-origin: left; transform: scaleX(var(--p, .04));
  transition: transform .6s cubic-bezier(.2, .7, .2, 1) }
#boot .b-run { position: absolute; top: 0; bottom: 0; left: 0; width: 46px; will-change: transform;
  background: linear-gradient(90deg, rgba(244, 241, 233, 0), rgba(244, 241, 233, .75), rgba(244, 241, 233, 0));
  animation: b-run 1.7s cubic-bezier(.45, 0, .55, 1) -.5s infinite }
@keyframes b-run { from { transform: translateX(-46px) } to { transform: translateX(180px) } }
#boot .b-st { margin: 0; font: 500 11px "Barlow Condensed", "Arial Narrow", sans-serif; letter-spacing: .24em; text-transform: uppercase; color: rgba(244, 241, 233, .66); white-space: nowrap }
@media (prefers-reduced-motion: reduce) { #boot .b-run { animation: none; opacity: 0 } #boot, #boot * { transition: none !important } }
</style>
<script>/* step 2 goes here, before any stylesheet link */</script>
<link rel="stylesheet" href="...fonts and the page's own CSS...">
</head>
<body>
<div id="boot" role="progressbar" aria-label="Loading the page" aria-valuemin="0" aria-valuemax="100" aria-valuenow="4">
  <svg class="b-lock" viewBox="0 0 480 120" aria-hidden="true"><!-- the brand mark as faint hairlines --></svg>
  <div class="b-row">
    <div class="b-bar"><i class="b-fill"></i><i class="b-run"></i></div>
    <p class="b-st"><span class="b-lab">Loading the drawings</span> <span class="b-pct">4%</span></p>
  </div>
</div>
<main>...</main>
```

Every class is prefixed `b-`, state classes too. Ferrow's boot screen first used `.done` and `.s2`, and a page stylesheet's `.done` added a grid row that lifted the lockup 220 px at the handover.

The `-.5s` delay starts the light already crossing the bar. Without it the first pass begins hidden off the left end and creeps in for half a second, which on a quick load is the whole boot.

### 2. The progress, a classic script in the head

```html
<script>
(function () {
  var FILES = 0.60, EXPECT = 68              // the files' share of the bar, and how many there are (count yours)
  var net = 0.04, steps = 0, text = 'Loading the drawings', shown = 0, el = null
  function paint() {
    var p = Math.max(net, steps); if (p < shown) return; shown = p   // it only ever grows
    el = el || document.getElementById('boot'); if (!el) return
    el.style.setProperty('--p', p.toFixed(3)); el.setAttribute('aria-valuenow', Math.round(p * 100))
    el.querySelector('.b-lab').textContent = text; el.querySelector('.b-pct').textContent = Math.round(p * 100) + '%'
    el.classList.toggle('b-s1', p > .3); el.classList.toggle('b-s2', p > .6); el.classList.toggle('b-s3', p > .9)
  }
  var files = 0
  try { new PerformanceObserver(function (l) {
    l.getEntries().forEach(function (e) { if (/\.(m?js|css|woff2)(\?|$)/.test(e.name) || e.initiatorType === 'link') files++ })
    net = Math.min(FILES, 0.04 + (FILES - 0.04) * files / EXPECT); paint()
  }).observe({ type: 'resource', buffered: true }) } catch (e) {}
  window.__bootFiles = function () { net = FILES; paint() }      // the build is running, so its files are in
  window.__boot = function (p, t) { steps = Math.max(steps, p); if (t) text = t; paint() }
  window.__bootGo = function () { el = el || document.getElementById('boot'); if (!el || el.classList.contains('b-go')) return
    window.__boot(1, 'Ready'); el.classList.add('b-go') }
  window.__bootDone = function () { el = el || document.getElementById('boot'); if (!el || el.classList.contains('b-done')) return
    window.__bootGo(); el.classList.add('b-done'); setTimeout(function () { el.remove() }, 800) }
  document.addEventListener('DOMContentLoaded', paint)
})()
</script>
```

The expected count: Ferrow counted its own files once (68) and wrote the number in. The demo counts what the HTML asks for up front, once it is parsed (`link[rel=stylesheet], link[rel=modulepreload], link[rel=preload], script[src]`). Either way the cap keeps an extra font from pushing the bar past its share.

Shares follow time. Give each phase about the share of the wait it takes on a mid laptop on an ordinary line. Ferrow's files got 60% because on 20 Mbps they were most of the wait. The demo's files come from cache in a few hundred milliseconds, so they get 30% and the four steps share the rest by how long each one takes.

### 3. Name each build step and give it a frame

```js
// the build runs in one go, so a name set without a frame never shows: the next paint is after the whole build
const step = (p, t) => { window.__boot?.(p, t); return new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))) }

window.__bootFiles?.()
await step(.62, 'Building the cabin');   const house = buildHouse()
await step(.72, 'Planting the forest');  const trees = buildTrees()
await step(.80, 'Drawing the plans');    drawPlans()
await step(.92, 'Lighting the rooms');   renderer.compile(scene, camera); renderer.render(scene, camera)
window.__ready = true
```

`requestAnimationFrame` lands just before the next frame's paint and `setTimeout(0)` runs after it, so the step starts only once its name is on screen. The value is the share done before the step. The words are the page's own (Ferrow's are a builder's, "Planting the forest"), never "Loading assets".

Pay first-use costs here too. Ferrow drew its walk-through once into a hidden canvas behind the loader (shader compiles, the forest round the cabin), which took the walk's first draw from 876 ms to 57 ms. Each warm-up is one more named step.

### 4. Hand over, on every path

```js
// Ferrow: the loader that plays after the boot screen calls these on its own clock
if (T > 0.02) window.__bootGo?.()      // the loader has drawn its first frame over the boot screen
if (T > 1.3) window.__bootDone?.()     // its mark is inked, the boot screen fades
// and main.js clears it anyway, in case no loader plays or something above threw
setTimeout(() => { window.__bootGo?.(); window.__bootDone?.() }, 2600)
```

Without a separate loader, ink the boot screen's own mark on `b-go` (the demo fills the squares, draws the red diagonal and fills the word behind a red scan line, about 1.1 s) and call `__bootDone` after it.

A stall should say so. The demo changes the status to "Slow connection · still loading the drawings" after 8 s with no progress in the files' phase, instead of leaving a bar that looks stuck.

### 5. Films and other heavy media wait in a queue

```js
// in the head script
var queue = [], open = false, busy = false
function next() { if (!open || busy || !queue.length) return; busy = true; var job = queue.shift()
  Promise.resolve().then(job).catch(function () {}).then(function () { busy = false; next() }) }
window.__film = function (job, near) {
  if (!near || !('IntersectionObserver' in window)) { queue.push(job); next(); return }
  var io = new IntersectionObserver(function (es) { for (var i = 0; i < es.length; i++) if (es[i].isIntersecting) {
    io.disconnect(); queue.push(job); next(); return } }, { rootMargin: '600% 0px 600% 0px' })
  io.observe(near)
}
window.__filmsGo = function () { open = true; next() }
```

```js
// where a film is mounted, instead of setting video.src
(window.__film || (f => f()))(() => fetch(src).then(r => r.blob()).then(b => { video.src = URL.createObjectURL(b) }), section)
// at the end of the build
setTimeout(() => window.__filmsGo?.(), 3500)
```

One film at a time, whole, so each one can seek. Pick `near` from how long a film takes to come down at an ordinary speed against how fast people scroll. Ferrow's films are 1 to 5 MB after re-encoding and its story is nine screens tall, so six screens. The demo is short, so half a screen. Recordings (Ferrow's `?shoot`) open the queue at once and skip the `near` wait.

### 6. Ask for every module at once

```html
<script type="importmap">{ "imports": { "three": "https://unpkg.com/three@0.180.0/build/three.module.min.js" } }</script>
<link rel="modulepreload" href="https://unpkg.com/three@0.180.0/build/three.module.min.js">
<link rel="modulepreload" href="https://unpkg.com/three@0.180.0/build/three.core.min.js">
<link rel="modulepreload" href="js/main.js"><link rel="modulepreload" href="js/house.js"> <!-- every module the build imports -->
```

After the import map, which has to come first. Ferrow's modules came down one import after another, six of them only after the one before had run. From r170, `three.module.min.js` imports `three.core.min.js`, so preload both.

### 7. Reduced motion and screen readers

Under `prefers-reduced-motion: reduce` the light goes and nothing eases, but the count stays. The bar and the step names are information, not decoration. `role="progressbar"` with `aria-valuenow` lets a screen reader ask how far along it is. The lockup SVG is `aria-hidden`.

## Adapting it to another page

- **A product configurator that downloads a 20 MB GLB.** One file is most of the wait, so count bytes, not files: `fetch` the model, read `response.body.getReader()` and divide by `Content-Length` (or a size you write in when the server compresses). Give the download about 70%. Then steps for decoding (Draco or meshopt), compiling materials and the first draw. With three.js r180, `await renderer.compileAsync(scene, camera)` lets a driver with `KHR_parallel_shader_compile` compile off the main thread, and the step resolves when it is done.
- **A data map or dashboard that parses 30 MB of JSON.** Steps: "Fetching the stations" (bytes), "Reading the data" (`JSON.parse`, a long task of its own), "Building the index", "Drawing the map". If the parse moves to a Worker, the steps come from the Worker's messages and the main thread stays free. The honesty still matters there, the compositor light less so.
- **A WebGL portfolio or a game level that compiles for seconds on phones.** One step per group of materials ("Lighting the studio", "Casting the shadows"), warm-ups for scenes further down the page as named steps, and the films and case-study videos below the fold behind `__film`.

What carries over unchanged: the boot in the HTML, the bar that only grows, one frame per named step, transform-only motion, every path clearing it, the page hidden under it. What changes: the shares (from your own timings), the step names (in the page's voice), the lockup, and `near` for the media.

## Expensive gotchas (symptom first)

- **The screen stays black for seconds and people think the page is broken.** Nothing was drawn until the 3D was ready, and seven films (43 MB) were fetched whole the moment their sections mounted, fighting the scripts for the line. On Ferrow that was 15 s of black on 20 Mbps (round 13). The boot screen in the HTML and the film queue fixed both.
- **The loader shows one or two lines, waits, then jumps or starts over.** It was drawn by `requestAnimationFrame` on real time from the first paint, and the build froze it (Ferrow, round 9: "one or two lines sit alone and we wait 1 or 2 seconds"). Two clocks driving one animation disagree exactly when the machine is busy. Only compositor animations move through a long task. The demo's "Frozen lines" switch is this version.
- **The step names never show, and the bar jumps from 60 to 100.** The names were set without a frame in between. The build runs in one task, so nothing paints until it ends. Wait one frame per step (step 3).
- **The light freezes anyway.** It animates `left`, `width`, `background-position` or a mask, which need the main thread. `transform` and `opacity` are the safe pair for the compositor, on an HTML element (an animation on an element inside an SVG may not be composited). Check with `el.getAnimations()[0].effect.getKeyframes()`.
- **The lockup jumps at the handover.** A page stylesheet's class (`.done`) matched the boot screen's state class. Prefix every class.
- **A layout shift of 0.36 that nobody saw.** The hero and header settled their type under the opaque boot screen. Keep the page `visibility: hidden` until the boot clears. The largest-paint figure then moved from 0.3 s to 2.8 s, which is when a visitor really sees the hero. The old number measured an invisible paint.
- **The bar races to 60% and then crawls.** The shares were not taken from real timings. Measure once (a cold cache and a throttled line) and split by time.
- **The boot screen never goes away when something throws.** Clear it from every path: the loader, a timer after ready, and an error handler if the build can fail.
- **A recording or a screenshot shows the boot frozen mid-step.** `Page.captureScreenshot` waits for the main thread, so every shot asked for inside a step lands after it. Film the compositor instead: [scripts/film.mjs](scripts/film.mjs) records with `Page.startScreencast`, in real time.
- **The fill looks right but the status lags a step.** The status text needs a main-thread paint, the fill's ease doesn't. Set both in the same `paint()` and let the step's frame paint them together.

## Cost

About 3 KB of inline CSS and script, one compositor layer for the light, a `PerformanceObserver`, and one frame per build step (about 16 ms each, 65 ms for four). The film queue costs nothing until it opens. The boot screen adds no time to the build itself.

## Verify

- Load cold at 1440 × 900 and 390 × 844. The boot screen is on screen while the first step blocks, the percentage only grows and reaches 100% only after the last step, the console is clean.
- Film the boot from the compositor (a screencast, not screenshots) and look inside each long task: the light should be in a new place frame after frame, and a `requestAnimationFrame` light should stand still. A screencast only sends a frame when something changed, so a page that freezes sends none. Put a tiny compositor animation of your own in a corner while testing.
- `getAnimations()` on the light lists `transform` keyframes and nothing else.
- Sit on the hero for 40 s with the network panel open: no film comes down. Scroll, and they arrive one at a time.
- Cumulative layout shift under 0.1 through the handover.
- Reduced motion: no light, the steps still counted to 100%.

`node scripts/check-demo.mjs agent-skills/loading/honest-loader` runs all of these on the demo (its own checks are in `demo/check.mjs`, which films the boot through a second DevTools client).
