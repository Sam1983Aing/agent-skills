---
name: compass-button
description: Put a small compass in a button whose needle is a damped spring stepped every frame. It opens off north and settles in a few swings like a compass you just picked up, points into the button on hover and keyboard focus, flicks on a tap, swings when the page scrolls, and stops its frame loop once it rests. Optional depth from Ferrow, a brass medallion set half outside the button's edge, a recessed card with ticks, a needle shadow from a fixed light and a plate that leans toward the pointer. Use for a header or CTA button on a travel, outdoor, cabin, hiking, sailing or map page, "a compass in the button", "a needle that settles", "a needle that points at the button", a spring or damped oscillator micro-interaction, a hover icon with physics instead of easing curves, a gauge, level or dial that wobbles and settles, an icon that reacts to scroll speed, or a skeuomorphic brass badge on a button.
---

# Compass Button

A compass needle in a button that behaves like a real one: every disturbance ends in a settle. Vanilla JavaScript, SVG and CSS 3D transforms. No animation library, no canvas, no WebGL.

Extracted from Ferrow, cabins for wild places, where it is the header's Book a stay. Sam asked for a button "different and unique" from the page's others, picked Compass from two rounds of three, and asked for "a little bit more depth". The full story is in [SOURCE.md](SOURCE.md).

**Chronograph Button or this one.** `ui/chronograph-button` in this repo also swaps a button's arrow for a small dial that answers when you reach for it. It sets absolute targets and lets one named CSS transition play each move: a sweep, a tick a second, a flyback. That is a story in beats, timed by you, and it suits an icon that should do exactly the same thing every time (a watch, a stopwatch, a counter). This one integrates a damped oscillator every frame. You never author a curve, you only move the target or push the needle, so any disturbance becomes a believable settle, including the ones you didn't plan for: a hover cut short, a fast scroll, a tap while it still swings. Use it when the icon is a physical thing (a compass, a gauge needle, a spirit level, a hanging tag) and should react to anything. An icon that only loops needs neither, a CSS keyframe does it.

**Reach for another skill when:** the button's surface should carry the effect rather than its icon. `moss-glass-controls`, `liquid-metal-border` and `shade-glass-button-press` in Meng's repo work on the button itself.

## The mechanism

One number, the needle's angle `a`, and its speed `v`. Every frame, in small fixed steps:

```text
v += (-stiffness * (a - target) - damping * v) * dt
a += v * dt
```

Nothing else ever sets the angle. The page only does two things to it:

- **Move the target.** North (0°) at rest, 90° (pointing into the button) while hovered or focused.
- **Push it.** Add to `v`: the scroll speed, a tap.

The settle you see after each of those is the spring's own answer. Under-damped (damping ratio 0.27) it overshoots and comes back in swings that shrink by the same factor each time, at one steady period. That is what reads as a needle on a pivot rather than an animation. Test of the idea: swap the compass for a gauge or a hanging key tag and the sentence still holds (one value, a spring toward a target, pushes from the page). Replace the spring with an eased tween to the target and a scroll or an interrupted hover just snaps.

## Numbers (the approved version, Ferrow v28-final)

| Part | Value | Why |
| --- | --- | --- |
| Spring | stiffness 34 s⁻², damping 3.1 s⁻¹ | natural frequency 5.83 rad/s, damping ratio 0.27: one full swing every 1.12 s, each swing 0.42 of the one before |
| Picked up | starts 140° off north, speed 0 | the settle on load reads like a compass you just picked up: 140 → −59 → 25 → −10 → 4 → −2, inside 1° of north at 3.0 s |
| Hover and focus | target 90°, the button's label side | the needle points into the button, "this way". It swings to 128° at 0.56 s, then 74, 97, 87, inside 2° by 2.4 s |
| Leave | target back to north | swings to −38° and settles, same timing |
| Scroll | `v += clamp(dy / dt, ±1.6 px/ms) × 70` per scroll event | a fast wheel tick pushes about 112°/s, a swing of about 20°. Capped, so a jump to an anchor doesn't spin it |
| Tap | `v += 280` | about 50° and back. A tap has no hover to stay in (not on Ferrow, see SOURCE.md) |
| Drift | target `3 sin(t / 2.3 s) + 1.2 sin(t / 0.97 s + 2)` degrees, on by default | Ferrow: "a needle is never quite still". Up to ±4.2°, periods of 14 s and 6 s. Keeps the loop running for good |
| Rest | within 0.1° and slower than 1°/s, with Drift off | the loop stops asking for frames and the angle snaps to the target. About 4.6 s after a disturbance |
| Steps | at most 1/240 s per step, at most 0.1 s per frame | the same swing at 30, 60 or 120 Hz, and no explosion after a background tab |
| Medallion | 30 px brass disc (26 on a phone), 16 px of it outside the button's left edge (13), `translateZ(14px)` | the instrument sits on the button, not in it |
| Brass | `radial-gradient(circle at 34% 28%, #f3dca0 0, #c99d4f 32%, #8b6427 70%, #5b3f16 100%)`, a 9 px drop shadow, a lit top rim | light from above left |
| Card | 24 px SVG (21), viewBox −12 to 12, r 10.2, `#2c2925` to `#0d0c0b`, inset shadow 0 1px 2px | recessed into the brass |
| Ticks and N | 24 ticks to r 9.6, every sixth from r 7.4, the rest from 8.6, `#d8cbb4` at 70%. N in 3.4 px condensed caps at y −4.2 | reads as a compass card at 24 px |
| Needle | a diamond, tips at ±8.4, 1.9 wide each side, north `#e0483b`, south `#efe6d6`, brass pivot r 1.15 | the only warm thing on the card |
| Shadow | `drop-shadow(.5px 1.1px .5px rgb(0 0 0 / .75))` on a group around the needle | the light is fixed, so the shadow stays put while the needle turns |
| Glass | a crescent at the top left, white at 22% | a dome over the card |
| Lean | `perspective(420px) rotateX(-y × 10°) rotateY(x × 7°)`, x and y from −0.5 to 0.5 across the button, 0.5 s `cubic-bezier(.2, .7, .2, 1)` | at most 5° and 3.5°. Label at `translateZ(4px)`, price at 2 px, so the three layers part |
| Button | Ferrow's ink block, 12 px Barlow Condensed 500 caps at 0.16 em, a 6 px red square in the top right corner growing to fill on hover in 0.45 s | the square moved from the top left to clear the medallion |
| Reduced motion | no loop, needle on north, no lean | a still compass that still reads as one |

## Build it

### 1. The markup: the compass inside the button, hidden from screen readers

```html
<a class="cta" href="#stays" aria-label="Book a stay, from $240 a night" data-compass>
  <span class="cp" aria-hidden="true"><svg viewBox="-12 -12 24 24">
    <defs><radialGradient id="card" cx="40%" cy="35%" r="70%"><stop offset="0" stop-color="#2c2925"/><stop offset="1" stop-color="#0d0c0b"/></radialGradient></defs>
    <circle class="cp-card" r="10.2" fill="url(#card)"/><path class="cp-ticks"/><text class="cp-n" y="-4.2" text-anchor="middle">N</text>
    <g class="cp-shadow"><g class="cp-needle" data-needle>
      <path class="cp-north" d="M0 -8.4 L1.9 0 H-1.9Z"/><path class="cp-south" d="M0 8.4 L1.9 0 H-1.9Z"/></g></g>
    <circle class="cp-pivot" r="1.15"/><path class="cp-glass" d="M-7.6 -4.2 A8.8 8.8 0 0 1 4.4 -7.7 A10 10 0 0 0 -7.6 -4.2Z"/>
  </svg></span><span class="bl">Book a stay</span><span class="pc">from $240</span>
</a>
```

```js
const ticks = Array.from({ length: 24 }, (_, i) => { const a = i * Math.PI / 12, r0 = i % 6 ? 8.6 : 7.4
  return `M${(Math.sin(a) * r0).toFixed(2)} ${(-Math.cos(a) * r0).toFixed(2)}L${(Math.sin(a) * 9.6).toFixed(2)} ${(-Math.cos(a) * 9.6).toFixed(2)}` }).join('')
document.querySelectorAll('.cp-ticks').forEach(p => p.setAttribute('d', ticks))
```

The viewBox is centred on the pivot, so `rotate(a)` needs no origin. On Ferrow the script writes the compass into a plain `<a class="cta">Book a stay</a>`, so the header reads the same with JavaScript off.

### 2. The depth

```css
.cta { position: relative; isolation: isolate; display: inline-flex; align-items: center; margin-left: 14px; padding: 0;
  border: 1px solid var(--ink); background: var(--ink); color: var(--paper);
  transform: perspective(420px) rotateX(var(--rx, 0deg)) rotateY(var(--ry, 0deg)); transform-style: preserve-3d;
  box-shadow: 0 1px 0 rgb(255 255 255 / .14) inset, 0 -1px 0 rgb(0 0 0 / .22) inset, 0 8px 16px -8px rgb(0 0 0 / .55);
  transition: transform .5s cubic-bezier(.2, .7, .2, 1), color .36s, background-color .36s, border-color .36s }
.cta .bl { padding: 10px 12px 9px 8px; transform: translateZ(4px) }
.cta .pc { padding: 0 14px; border-left: 1px solid rgb(244 241 233 / .3); opacity: .8; transform: translateZ(2px) }
.cp { display: grid; place-items: center; width: 30px; height: 30px; margin: -3px 2px -3px -16px; border-radius: 50%; flex: none;
  background: radial-gradient(circle at 34% 28%, #f3dca0 0, #c99d4f 32%, #8b6427 70%, #5b3f16 100%);
  box-shadow: 0 4px 9px -2px rgb(0 0 0 / .55), 0 1px 1px rgb(255 244 210 / .55) inset, 0 -1px 2px rgb(0 0 0 / .35) inset;
  transform: translateZ(14px) }
.cp svg { display: block; width: 24px; height: 24px; overflow: visible; border-radius: 50%; box-shadow: 0 1px 2px rgb(0 0 0 / .7) inset }
.cp-card { stroke: rgb(0 0 0 / .6); stroke-width: .5 }
.cp-ticks { stroke: #d8cbb4; stroke-width: .45; opacity: .7 }
.cp-n { fill: #d8cbb4; font: 600 3.4px/1 "Barlow Condensed", sans-serif; opacity: .8 }
.cp-shadow { filter: drop-shadow(.5px 1.1px .5px rgb(0 0 0 / .75)) }   /* on the group that does NOT turn */
.cp-north { fill: #e0483b } .cp-south { fill: #efe6d6 }
.cp-pivot { fill: #c99d4f; stroke: #5b3f16; stroke-width: .35 }
.cp-glass { fill: rgb(255 255 255 / .22) }
@media (max-width: 760px) { .cp { width: 26px; height: 26px; margin-left: -13px } .cp svg { width: 21px; height: 21px } .cta { margin-left: 12px } }
@media (prefers-reduced-motion: reduce) { .cta { transform: none; transition: none } }
```

```js
function lean(button) {   // the plate leans toward the pointer
  button.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return
    const r = button.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5
    button.style.setProperty('--rx', `${(-y * 10).toFixed(2)}deg`); button.style.setProperty('--ry', `${(x * 7).toFixed(2)}deg`)
  })
  button.addEventListener('pointerleave', () => { button.style.setProperty('--rx', '0deg'); button.style.setProperty('--ry', '0deg') })
}
```

The depth is optional. The spring works the same in a flat 16 px line icon (the demo's Flat switch, Ferrow's first try).

### 3. The needle

```js
function compassNeedle(button, {
  needles = [...button.querySelectorAll('[data-needle]')],
  start = 140, stiffness = 34, damping = 3.1, point = 90,
  scrollKick = 70, flick = 280, drift = true,
  now = () => performance.now(), onFrame = null,
} = {}) {
  let a = start, v = 0, hover = false, focus = false, raf = 0, lastT = 0, T = 0
  const target = t => (hover || focus) ? point : drift ? 3 * Math.sin(t / 2300) + 1.2 * Math.sin(t / 970 + 2) : 0
  const draw = () => { const r = `rotate(${a.toFixed(2)})`; for (const n of needles) n.setAttribute('transform', r) }
  const step = () => {
    const t = now(); T = target(t)
    let dt = Math.min(.1, (t - lastT) / 1000); lastT = t
    while (dt > 1e-6) { const h = Math.min(dt, 1 / 240); v += (-stiffness * (a - T) - damping * v) * h; a += v * h; dt -= h }
    const rest = !drift && !hover && !focus && Math.abs(a - T) < .1 && Math.abs(v) < 1
    if (rest) { a = T; v = 0 }
    draw(); onFrame?.(api)
    raf = rest ? 0 : requestAnimationFrame(step)      // at rest, no more frames until something disturbs it
  }
  const wake = () => { if (!raf) { lastT = now(); raf = requestAnimationFrame(step) } }
  const api = {
    kick(dv) { v += dv; wake() }, hold(on) { hover = on; wake() },
    reset(angle = start, speed = 0) { a = angle; v = speed; wake() }, setDrift(on) { drift = on; wake() },
    get angle() { return a }, get speed() { return v }, get target() { return T }, get running() { return raf !== 0 },
  }
  button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') api.hold(true) })
  button.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') api.hold(false) })
  button.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') api.kick(flick) })   // a tap flicks it
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) { focus = true; wake() } })
  button.addEventListener('blur', () => { focus = false; wake() })
  let lastY = scrollY, lastS = performance.now()
  addEventListener('scroll', () => {
    const t = performance.now(), dy = scrollY - lastY, gap = t - lastS
    lastY = scrollY; lastS = t
    const ms = gap > 120 ? 16 : Math.max(16, gap)      // the first event of a new scroll counts as one frame
    api.kick(Math.max(-1.6, Math.min(1.6, dy / ms)) * scrollKick)
  }, { passive: true })
  draw(); wake()
  return api
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const b = document.querySelector('[data-compass]')
  lean(b); compassNeedle(b)
}
```

Angles are degrees, clockwise from north, as SVG's `rotate()` reads them. `hold(true)` is how a demo or a recording points it in without a pointer (Ferrow used an `is-hover` class for the same).

### 4. Hover colours

Keep the button's own hover. On Ferrow the red corner square sits in the top right (`clip-path: inset(0 0 calc(100% - 6px) calc(100% - 6px))`) and grows to `inset(0)` on `:hover, :focus-visible`, and the label turns white. The needle stays red and cream on red, which still reads because the card is dark.

## Adapting it to another page

Keep the spring, the fixed steps, target and push as the only inputs, and the rest that stops the loop. Change the drawing, the bearing and the constants.

| Page | Moving part | Target on hover | Pushes | What changes |
| --- | --- | --- | --- | --- |
| Sailing school, "Book a lesson" | a compass needle on a white card, navy ring | the bearing of the harbour, 35° | scroll, and a gust every 9 s from a seeded random | stiffness 22, damping 1.6: slower and looser, a needle in liquid |
| Car or e-bike page, "Test ride" | a tachometer needle on a 240° arc | 6,000 rpm on hover, idle at rest | a scroll revs it | damping 9 (close to critical, 0.8): a needle that lands, not one that rings. Clamp the angle to the arc |
| Tool brand, "Shop levels" | a bubble in a vial, `translateX` instead of `rotate` | dead centre | the pointer's tilt over the page | the same equation on a distance in px. Stiffness 60, damping 6 |

What to keep in mind:

- **Damping ratio is the feel.** `damping / (2 × sqrt(stiffness))`. 0.27 rings (a compass), 0.5 settles in one overshoot (a gauge), 0.8 to 1 lands without ringing (a dial on a car). Change stiffness to change the period, damping to change how long it rings.
- **Small fixed steps.** One Euler step per frame with a 50 ms frame (a background tab coming back) at stiffness 34 throws the needle wide. Step at 1/240 s or finer.
- **Drift or rest, pick one.** Drift is Ferrow's look and keeps one frame callback alive for as long as the page is open. On a page with no other animation, turn it off so the needle sleeps.

## Expensive gotchas (symptom first)

- **The needle's shadow swings round with it.** A `drop-shadow` filter on the element you rotate is applied in that element's own coordinates, so its offset turns with it: at 90° a shadow meant to fall down and right falls down and to the left. That was Ferrow's code (the comment said the shadow "stays put", and it didn't). Put the filter on a parent group that never turns.
- **The needle swings faster on a 120 Hz screen, or flies off after you come back to the tab.** One integration step per frame. Step in fixed slices of at most 1/240 s, and cap a frame at 0.1 s.
- **The first wheel tick after a pause does nothing, the second one jolts it.** Scroll speed was measured against the last scroll event, which was seconds ago, so the first event read as almost zero speed. Treat a gap over 120 ms as the start of a new scroll and count it as one frame (16 ms). On Ferrow the first event was lost.
- **A page jump (an anchor link, a restored scroll position) spins the needle round and round.** Uncapped scroll speed. Clamp to 1.6 px/ms per event.
- **Clicking the button points the needle in and it stays there until you click elsewhere.** `focus` fires on a mouse click too. Point it in on focus only when `:focus-visible` matches.
- **On a phone a tap swings the needle by a different amount every time.** Touch fires `pointerenter` and `pointerleave` around each tap, so the needle points in for exactly as long as the finger happens to stay down. Listen to the mouse only for enter and leave, and give a tap one fixed push from `pointerdown` (280°/s, about 50°).
- **The needle turns about the top left corner of the icon.** The viewBox wasn't centred on the pivot. Use `viewBox="-12 -12 24 24"` and draw the needle about 0,0, or set `transform-box` and `transform-origin`.
- **The medallion sits flat while the plate leans.** `transform-style: preserve-3d` is missing on the button, or an ancestor between the button and the medallion flattens it (`overflow: hidden`, a filter or `opacity` below 1 on that ancestor).
- **The loop never stops even with Drift off.** The rest test compares the angle with a target that moves (drift, or a hover that never ended). Rest only when nothing holds it and the target is fixed.
- **A recorded take shows the needle at full speed while CSS runs slowed.** The recorder slowed the animation timeline but the needle runs on `performance.now()`. Pass `now: () => document.timeline.currentTime`, which follows Chrome's playback rate (the demo does, and divides by its Slow motion factor).

## Cost

One `requestAnimationFrame` callback while the needle moves, with up to five 4 ms steps of two multiplies each, and one `transform` attribute write on a 24 px SVG group. With Drift off it costs nothing once settled (the demo's check counts zero frames requested at rest). With Drift on, that callback runs for as long as the page is open. On Ferrow it sat next to a full WebGL scene and never showed in a frame profile. Not measured on its own beyond that.

## Verify

- Load, sample the needle's angle every frame: 140° at the start, then swings of −59, 25, −10, 4, each 0.42 of the one before, 1.12 s apart, inside 1° of north by 3.2 s.
- With Drift off, no `requestAnimationFrame` is requested once it rests, and the needle reads exactly `rotate(0.00)`.
- A real hover: first swing to about 128° at 0.56 s, within 3° of 90° by 2.6 s. Leaving: a swing to about −38°, back on north by 2.6 s. Tab to the button does the same.
- A few wheel ticks swing it more than 5°.
- The needle element itself has no filter, its parent has the drop shadow.
- Reduced motion: `rotate(0)`, no frames.

`node scripts/check-demo.mjs agent-skills/ui/compass-button` runs all of these on the demo (its checks are in `demo/check.mjs`).
