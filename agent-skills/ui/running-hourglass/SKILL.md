---
name: running-hourglass
description: Give a logo mark a small physical behaviour that runs on real time and answers the pointer. On Chronos the hourglass in the logo drains over a minute in an SVG, honestly (the sand on top is the bulb's triangle scaled about the neck, the heap below grows from the floor, and their areas always add up to the same amount), then turns itself over, and turns over early when you hover it, the sand carrying on from where it was. One number drives every shape, computed from the clock each frame. Use for an animated logo, "give the logo some life", a living or breathing logo mark, an hourglass or sand timer icon, a logo that reacts to hover, a candle that burns down, a battery that fills, a tide mark, a countdown glyph that tells real time, an SVG micro-animation on a brand mark, or any time-themed page that wants a mark that keeps time.
---

# Running Hourglass

A logo mark with one small physical behaviour that runs on the wall clock and does one thing when you reach for it. Vanilla JavaScript and SVG transform attributes in one `requestAnimationFrame` loop. No canvas, no CSS keyframes, no library.

Extracted from Chronos · Frozen in Time, a dark luxury watch page whose mark is an hourglass in a bezel ring. Sam asked for "some animation on the logo", and the hourglass started to run. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the mark should only draw itself in once on load (a stroke-dashoffset reveal needs none of this), or loop with no state (a CSS keyframe). For a small icon inside a button that answers hover, hold and leave, use `chronograph-button` in this repo. This skill is for a mark that keeps state over minutes and changes it the way the real object would.

## The mechanism

One number, `a`, the part of the run that has gone, computed from the clock every frame: `a = (now - runStart) / run`. Every shape is drawn from that number with a transform whose area you know, and the transforms are picked so the areas always add up:

- **Top:** the top bulb's own triangle, scaled about the neck by `k = 0.82 * sqrt(1 - a)`. Its area goes with `k²`, so it falls in a straight line with time.
- **Heap:** a mound on the floor of the bottom bulb, scaled up from the floor by `a`. Its area rises in a straight line, and when full it matches the full top.
- **Turning over** is the one thing the pointer does. It changes the number the way the object would: what had run is on top afterwards, so `a` becomes `1 - a`. Never a reset.

Test of the idea: swap the hourglass for a candle (wax lost against flame height) or a battery (charge against fill) and the sentence still holds. Drive the shapes from separate animations instead of one number and the amounts drift apart within a run.

## How honest the sand is

- **The amount stays the same.** The full top is 28.77 square units of the 40-unit viewBox, the full heap 28.78, so top and heap add up to the same amount within 0.05% at every frame. The demo's check measures it from the drawn paths.
- **The flow is constant.** The top's area falls in a straight line, which is how sand behaves: a grain flow through a narrow neck runs at nearly the same rate whatever the height of sand above it, unlike water. The level in the top drops slowly at first and fast at the end because the bulb narrows to the neck.
- **A run lasts 60 s from a full top.** Then 1.6 s of rest with the top empty, then the glass turns itself over in 1.7 s and a new minute starts.
- **Turned over mid-run, it carries on.** A glass turned 23 s into its minute has 23 s of sand on top afterwards and runs out 23 s later. On Chronos a turn always filled the top again and started a fresh minute: the total held, but the sand jumped bulbs. The demo keeps that version behind a switch.
- **Where it cheats.** During the 1.7 s turn the sand waits (it neither slides nor keeps falling), and it changes from resting on the neck to heaped on the floor at the halfway point, when the glass lies on its side. The heap keeps the floor's width and only grows taller, where real sand builds a cone. At 30 px none of this reads.
- **It is wall time.** A visitor who comes back from another tab finds the right amount run, and a glass that ran out while they were away turns over when they return.

## Numbers (the approved version, Chronos c02, round 11)

| Part | Value | Why |
| --- | --- | --- |
| Mark | 40-unit viewBox, 30 px on the page, 24 px on phones. Bezel ring r 18.6 (stroke 1.1), inner ring r 15.4 (0.6 at 40%), the glass as a Z: `M13.5 11.5h13L13.5 28.5h13Z` | two triangles meeting at the neck (20, 20), engraved like the watch |
| Top sand | `M14.28 12.52H25.72L20 20Z` scaled about the neck by `0.82 * sqrt(1 - a)` | the top bulb inside the outline's centre line, full at 82% of the bulb's height, the way a real glass is never filled to the brim |
| Heap | 10.8 wide on the floor (y 27.48), 5.33 tall when all has run, scaled up from the floor by `a` | its full area matches the full top (28.78 against 28.77) and it stays inside the bulb at every height |
| Stream | from just under the neck (y 20.2) to 0.3 below the top of the heap, 0.5 wide, dashes 0.55 on 1.05 off, moving 5 units a second | reads as falling grains, shown only while sand runs |
| Run | 60 s, full to empty | calm, and still long enough that a visitor sees it move |
| Rest | 1.6 s with an empty top | a beat, so the turn reads as its own move |
| Turn | 1.7 s through 180 degrees, cubic in and out: `u < .5 ? 4u³ : 1 - (2 - 2u)³ / 2` | weighted, slow off and slow down, like a heavy glass |
| Sand colour | the accent at 62% | warm, under the outline, which is drawn last |
| Hover | `pointerenter` on the logo turns it over, ignored while it turns | the one physical thing an hourglass does |
| Reduced motion | a still at `a = 0.4`, no stream, no turn | both bulbs show, so it still reads as a timer |

## Build it

### 1. The mark

```html
<a class="logo" href="#top" aria-label="Chronos">
  <svg class="mark" viewBox="0 0 40 40" aria-hidden="true">
    <circle cx="20" cy="20" r="18.6"/><circle class="inner" cx="20" cy="20" r="15.4"/>
    <path class="frame" d="M13.5 11.5h13L13.5 28.5h13Z"/>
  </svg>
  <span class="logo__word">Chronos<small>Haute horlogerie</small></span>
</a>
```

```css
.mark { width: 30px; height: 30px; fill: none; stroke: var(--accent); stroke-width: 1.1 }
.mark .inner { stroke: color-mix(in srgb, var(--accent) 40%, transparent); stroke-width: .6 }
.mark .frame { stroke-linejoin: round }
.sand { fill: color-mix(in srgb, var(--accent) 62%, transparent); stroke: none }
.stream { fill: none; stroke: var(--accent); stroke-width: .5; stroke-dasharray: .55 1.05; stroke-linecap: round; transition: opacity .4s }
```

The mark is plain markup, so it shows without JavaScript. The script adds the sand.

### 2. Add the sand under the outline

```js
const SVGNS = 'http://www.w3.org/2000/svg'
const NECK = 20, FLOOR = 27.48, K0 = .82, MOUND = 5.33
function addSand(svg) {
  const frame = svg.querySelector('.frame')
  const el = (tag, cls, d) => { const e = document.createElementNS(SVGNS, tag); e.setAttribute('class', cls); if (d) e.setAttribute('d', d); return e }
  const glass = el('g', 'glass')
  const top = el('path', 'sand sand--top', 'M14.28 12.52H25.72L20 20Z')
  const heap = el('path', 'sand sand--heap', `M14.6 ${FLOOR}H25.4L20 ${FLOOR - MOUND}Z`)
  const stream = el('path', 'stream', `M20 20.2V${FLOOR}`)
  frame.replaceWith(glass)
  glass.append(top, heap, stream, frame)          // the outline last, so it covers the sand's edges
  return { glass, top, heap, stream, last: new Map() }
}
```

### 3. Draw every shape from one number

```js
const set = (v, el, name, value) => { const key = name + value; if (v.last.get(el) === key) return; v.last.set(el, key); el.setAttribute(name, value) }
function draw(v, a, deg, running, t) {
  const k = K0 * Math.sqrt(1 - a)
  set(v, v.glass, 'transform', deg ? `rotate(${deg.toFixed(2)} ${NECK} ${NECK})` : '')
  set(v, v.top, 'transform', `translate(${NECK} ${NECK}) scale(${k.toFixed(4)}) translate(${-NECK} ${-NECK})`)
  set(v, v.heap, 'transform', `translate(0 ${FLOOR}) scale(1 ${a.toFixed(4)}) translate(0 ${-FLOOR})`)
  set(v, v.stream, 'opacity', running ? '1' : '0')
  if (running) {
    set(v, v.stream, 'd', `M20 20.2V${(FLOOR - MOUND * a + .3).toFixed(2)}`)
    v.stream.style.strokeDashoffset = (-(t / 1000) * 5 % 1.6).toFixed(2)
  }
}
```

`set()` writes an attribute only when its value changes. Each scale is wrapped in a translate pair, so it happens about the neck and the floor, never the viewBox's corner.

### 4. Run it on the clock, and turn it over honestly

```js
const clamp01 = x => Math.max(0, Math.min(1, x))
const ease = u => u < .5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2
function runningHourglass(views, { run = 60000, rest = 1600, turn = 1700, now = () => performance.now() } = {}) {
  let runAt = now(), turnAt = -1, from = 0, next = 0
  const gone = t => clamp01((t - runAt) / run)
  const turnOver = () => {
    if (turnAt >= 0) return
    turnAt = now(); from = gone(turnAt)
    next = 1 - from                     // what had run is on top now
  }
  function frame() {
    const t = now()
    if (turnAt >= 0) {
      const u = clamp01((t - turnAt) / turn), e = ease(u)
      // The outline is the same upside down. Past halfway, with the glass on its side, draw it 180 degrees back
      // holding the next state, and the turn ends on an upright glass with nothing to swap.
      views.forEach(v => u < .5 ? draw(v, from, 180 * e, false, t) : draw(v, next, 180 * e - 180, false, t))
      if (u >= 1) { turnAt = -1; runAt = t - next * run }
      return
    }
    const a = gone(t)
    views.forEach(v => draw(v, a, 0, a > 0 && a < 1, t))
    if (t - runAt > run + rest) turnOver()
  }
  return { frame, turnOver }
}
```

`views` is a list so the same glass can draw into several SVGs at once (the demo's loupe is a second view). Call `frame()` from the page's own animation loop if it has one. Chronos calls it from the type layer's frame, so there is no extra loop.

### 5. Wire it

```js
const logo = document.querySelector('.logo')
const view = addSand(logo.querySelector('.mark'))
if (matchMedia('(prefers-reduced-motion: reduce)').matches) draw(view, .4, 0, false, 0)   // a still, and no loop
else {
  const glass = runningHourglass([view])
  logo.addEventListener('pointerenter', () => glass.turnOver())                                 // a tap does this too
  logo.addEventListener('focus', () => { if (logo.matches(':focus-visible')) glass.turnOver() })  // keyboard, not a click
  const loop = () => { requestAnimationFrame(loop); glass.frame() }
  requestAnimationFrame(loop)
}
```

For a recorded demo, pass `now: () => document.timeline.currentTime`. The document timeline follows Chrome's animation playback rate, so a slowed recording (as `scripts/shoot.mjs` makes) slows the sand with everything else.

## Adapting it to another mark

Keep one number from the clock, shapes whose size you can compute from it, and one pointer action that changes the number the way the object would.

| Mark | The number | The shapes | The pointer | The clock |
| --- | --- | --- | --- | --- |
| A candle, for a candle maker or a meditation app | `a`, the part burned | the wax a rect scaled up from its base by `1 - .8a`, the flame translated to ride its top, a drip growing with `a` | the flame leans away from the cursor and gutters, stands again on leave | an hour per candle, so it barely moves while you read and is visibly shorter when you come back |
| A battery, for an energy brand | `a`, the charge | a fill rect scaled up from the bottom by `a`, a bolt that shows while charging | hover plugs it in: the charge rises four times faster, and drains at the real rate once you leave | 90 s from empty to full while plugged |
| A tide mark, for a coastal hotel or a surf brand | the tide height, `0.5 + 0.5 * cos(2π (now - highWater) / 44700 s)` | a water line translated up and down inside a frame, a wet band left where it was | a single wave runs across the water line | the real tide: 12 h 25 min between high waters, from one known high water |

What changes:

- **Pick a quantity that is conserved or only moves one way,** so its honesty can be checked: sand is conserved, wax only goes down, charge only goes up while plugged in, a tide is a known period.
- **Compute every shape from the number,** never animate the shapes on their own timelines.
- **The pointer acts once and moves the number,** the way the object would. Nothing resets unless the real object would reset.

## Expensive gotchas (symptom first)

- **The top empties in the first third of the run, then hangs.** The sand was scaled straight with time, so its area fell as the square of the time left. Scale by the square root of the time left so the area falls in a straight line.
- **The sand grows from the corner of the logo, or slides off the neck as it shrinks.** An SVG transform scales about the viewBox's origin. Wrap it, `translate(20 20) scale(k) translate(-20 -20)`, in the transform attribute. Browsers have disagreed about CSS `transform-origin` on SVG for years.
- **The sand pokes out past the glass at the corners.** The sand triangles sit on the outline's centre line, so the stroke has to cover their edges. Append the outline after the sand.
- **Hovering mid-run fills the top again.** That is the Chronos version, where a turn reset the run. Carry it: `next = 1 - from`.
- **The glass seems to turn twice, or the sand flies across the neck.** The sand switched bulbs at the wrong moment. Switch at halfway, when the glass lies on its side and neither bulb is above, and draw the glass 180 degrees back from there.
- **After another tab, the glass is wrong or races to catch up.** The sand was decremented per frame. Compute `a` from the clock.
- **The stream keeps falling into a full heap, or hangs in the air mid-turn.** Show it only while `0 < a < 1` and the glass isn't turning.
- **Style recalculation every frame from four attribute writes.** Write only what changed (`set()`). Most frames only the top's scale, the heap's scale and the stream move.
- **A tap on the logo jumps to the top of the page.** On Chronos the logo is the back-to-top link, so the turn and the jump go together. Prevent the default if the logo links somewhere else.

## Cost

At most five attribute writes and one style write a frame on a 30 px SVG, inside a loop the page already runs. Nothing to measure next to Chronos's WebGL scene, and it was not measured on its own.

## Verify

- Measure the drawn sand every frame (parse each path, apply its transform, take the area): top and heap add up to the full bulb within 0.2%.
- The top's area falls in a straight line, full to empty in the set run (60 s, or 6 s with the demo's `?run=6`, within 0.12 s). Then a 1.6 s rest and the glass turns itself over.
- Hover: the glass turns 180 degrees in 1.7 s, the top afterwards holds what the heap held, and it runs on from there. The total holds through the turn.
- Tab to the logo turns it too. Reduced motion shows a still at 0.4 that neither runs nor turns.

`node scripts/check-demo.mjs agent-skills/ui/running-hourglass` runs all of these on the demo (its checks are in `demo/check.mjs`).
