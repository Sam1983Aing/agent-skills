---
name: chronograph-button
description: Replace a button's generic arrow with a small icon that tells a story about the product when you reach for it, with real timing. On Chronos it is a seconds dial that stands still at rest, sweeps once round in 1.1 s on hover, ticks on 6 degrees a second while you stay, and flies back to twelve in 0.55 s when you leave, like a chronograph's flyback. The script only sets growing angles and names each move, the stylesheet holds one transition per move, and the ticks are counted from the clock. Covers touch, keyboard focus and reduced motion. Use for a CTA or Reserve button on a watch, car, travel or tool page, "replace the arrow on the button", "make the button icon more interesting", a hover micro-interaction, an animated icon that reacts to hover, a ticking or sweeping hand, a compass needle, gauge or tachometer icon in a button, a sub-dial, flyback or stopwatch hover effect, or an icon with a hover, hold and leave state.
---

# Chronograph Button

An icon inside a button that plays three beats when you reach for it: an answer as you arrive, a sign of life while you stay, a return when you leave. Vanilla JavaScript, SVG and CSS transitions. No animation library, no Lottie, no canvas.

Extracted from Chronos · Frozen in Time, a dark luxury watch page where the Reserve button's arrow read as generic. The arrow became a seconds dial like the sub-dial on a watch face, still like the page's frozen second until you reach for it. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the button's surface should carry the effect, not its icon. `moss-glass-controls` (Meng's repo) runs a gradient round a glass pill's rim on hover, `liquid-metal-border` gives it a WebGL metal border, `shade-glass-button-press` deforms the glass under a press. This skill is about the small moving part inside and its timing. An icon that only loops, with no hover story, needs a CSS keyframe and nothing here.

## The mechanism

The icon has one moving part. The script never animates it. It sets an absolute target and names the kind of move, and the stylesheet holds one transition for each name. The targets only ever grow, and the steady beat is counted from the clock.

- **Sweep** on arrival: the hand goes to the next whole turn past its target, `base = ceil(angle / 360) * 360 + 360`. Always one full forward turn, from wherever it is.
- **Ticks** while you stay: `due = floor((now - arrival - 1000) / 1000)`. When `due` grows, the hand goes to `base + 6 * due`. Counted, never added, so a stalled frame or a background tab can't bunch them up.
- **Flyback** on leaving: back to the last whole turn, `floor(angle / 360) * 360`, which is twelve on the dial.

Test of the idea: swap the dial for a compass needle or a level bubble and the sentence still holds (one part, absolute targets, a named move each, beats counted from the clock). Set the angle back to 0 instead of to the last whole turn and the hand unwinds a full turn backwards on every reset.

## Numbers (the approved version, Chronos c02, round 11)

| Part | Value | Why |
| --- | --- | --- |
| Icon size | 15 px beside a 16 px label (hero), 13 px in the 13 px header button, `margin-right: -2px` | the size of the arrow it replaced, optically centred in the pill |
| Drawing (16-unit viewBox) | ring r 6.7, stroke 0.85 at 38% of the text colour, four indices 1.5 long at 46%, hand from 1.9 behind the pivot to 4.5 in front, 1.15 wide in the accent, pivot cap r 1.05 | reads as a sub-dial at 15 px, the hand is the only warm thing |
| Rest | 0 degrees, no script running | the page is about a frozen second |
| Sweep | one full turn in 1.1 s, `cubic-bezier(.62, 0, .25, 1)` | gathers, then lands firmly, done before the pointer has settled for a click |
| First tick | 2.0 s after arrival, 0.9 s after the sweep lands | a beat of stillness so the sweep reads as its own move |
| Ticks | 6 degrees every 1.0 s, 0.3 s `cubic-bezier(.3, 1.9, .55, 1)` | a real seconds hand (60 to a turn), overshooting about 1.3 degrees and settling, like a hand's recoil |
| Flyback | back to the last whole turn in 0.55 s, `cubic-bezier(.12, .9, .25, 1)` | snaps out, lands soft, always counterclockwise |
| Ring on hover and focus | stroke to the accent at 80% over 0.5 s | the dial wakes with the hand |
| Button on hover | `brightness(1.14)`, a deeper shadow, 0.35 s | the pill's own hover, unchanged from before the dial |
| Tap | one sweep, no ticks, nothing to fly back from | there is no hover to stay in |
| Reduced motion | no script, transitions off, the hand at twelve | a still icon that still reads as a dial |

A real chronograph resets through a heart-shaped cam, which takes the hand back the short way round. Chronos always flies back counterclockwise, which only differs after 30 seconds of hover.

## Build it

### 1. The icon inside the button, hidden from screen readers

```html
<a class="pill" href="#reserve"><span class="pill__label">Reserve</span><svg class="sub" viewBox="0 0 16 16" aria-hidden="true">
  <circle class="sub__ring" cx="8" cy="8" r="6.7"/>
  <path class="sub__marks" d="M8 1.3v1.5M14.7 8h-1.5M8 14.7v-1.5M1.3 8h1.5"/>
  <g class="sub__hand"><path d="M8 9.9V3.5"/><circle cx="8" cy="8" r="1.05"/></g>
</svg></a>
```

The label stays the button's name. On Chronos the markup is a plain `<a class="cta">Reserve</a>` and the script writes the label and the dial in, so the page reads the same with JavaScript off.

### 2. The drawing, the pivot, one transition per move

```css
.pill .sub { width: 15px; height: 15px; flex: none; overflow: visible; margin-right: -2px }
.sub__ring { fill: none; stroke: color-mix(in srgb, currentColor 38%, transparent); stroke-width: .85; transition: stroke .5s ease }
.sub__marks { fill: none; stroke: color-mix(in srgb, currentColor 46%, transparent); stroke-width: .85; stroke-linecap: round }
.sub__hand { transform-box: view-box; transform-origin: 8px 8px }   /* the dial's centre, in viewBox units */
.sub__hand path { fill: none; stroke: var(--accent); stroke-width: 1.15; stroke-linecap: round }
.sub__hand circle { fill: var(--accent) }
.sub__hand[data-m="sweep"] { transition: rotate 1.1s cubic-bezier(.62, 0, .25, 1) }
.sub__hand[data-m="tick"]  { transition: rotate .3s cubic-bezier(.3, 1.9, .55, 1) }
.sub__hand[data-m="fly"]   { transition: rotate .55s cubic-bezier(.12, .9, .25, 1) }
.pill:is(:hover, :focus-visible) .sub__ring { stroke: color-mix(in srgb, var(--accent) 80%, transparent) }
@media (prefers-reduced-motion: reduce) { .pill .sub__hand, .sub__ring { transition: none } }
```

The `data-m` attribute picks the curve. A tick that lands while the sweep is still running takes over from the hand's current position, because a CSS transition always starts from the animated value.

### 3. Arrive, tick, leave

```js
function secondsDial(button, { now = () => performance.now() } = {}) {
  const hand = button.querySelector('.sub__hand')
  let angle = 0, base = 0, since = 0, ticks = 0, raf = 0
  const move = (deg, how) => { angle = deg; hand.dataset.m = how; hand.style.rotate = `${deg}deg` }
  const stop = () => { cancelAnimationFrame(raf); raf = 0 }
  const run = () => {                                  // only while the pointer stays
    raf = requestAnimationFrame(run)
    const due = Math.floor((now() - since - 1000) / 1000)
    if (due > ticks) { ticks = due; move(base + 6 * due, 'tick') }
  }
  const arrive = keep => {
    stop()
    base = Math.ceil(angle / 360) * 360 + 360          // the next whole turn: always forward, never an unwind
    move(base, 'sweep')
    since = now(); ticks = 0
    if (keep) raf = requestAnimationFrame(run)
  }
  const leave = () => { stop(); const zero = Math.floor(angle / 360) * 360; if (zero !== angle) move(zero, 'fly') }
  button.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') arrive(true) })
  button.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') leave() })
  button.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') arrive(false) })   // a tap: one sweep
  button.addEventListener('focus', () => { if (button.matches(':focus-visible')) arrive(true) })  // keyboard, not a click
  button.addEventListener('blur', leave)
  return { arrive, leave }
}

if (!matchMedia('(prefers-reduced-motion: reduce)').matches)
  document.querySelectorAll('.pill').forEach(b => secondsDial(b))
```

Leaving during the sweep needs no special case: the target is already a whole turn, so `leave()` finds nothing to fly back from and the sweep finishes at twelve.

`now` is `performance.now()` on Chronos. In a demo that gets recorded with Chrome's animation playback rate slowed (as `scripts/shoot.mjs` does), pass `() => document.timeline.currentTime`. The document timeline follows that rate, so the ticks stay in step with the CSS transitions. The demo also divides it by its Slow motion factor.

### 4. The rest of the button

Keep the button's own hover (brightness and shadow) as it was. The dial only adds the ring's colour. If the button also has an entrance transition, put the entrance on a wrapper, or the entrance's `transition` replaces the hover's.

## Adapting it to another product

Keep the three beats, the absolute targets and the counted clock. Change the drawing, the units and the curves.

| Product | Moving part | Arrive | Stay | Leave |
| --- | --- | --- | --- | --- |
| Travel brand: a compass | a needle, `rotate` about the centre | swings from north to the destination's bearing in 0.9 s with one damped overshoot | settles with a small tremor, 1.5 degrees either side every 0.7 s from a seeded random | back to north the short way round, 0.6 s |
| Car: a tachometer | a needle over a 240 degree arc | revs from idle to 6,000 rpm in 0.6 s, falls back to 3,000 | blips 200 rpm every 1.2 s | drops to idle in 0.9 s, slower than it rose |
| Tool brand: a spirit level | a bubble, `translate` along the vial | drifts from off-centre to dead centre in 0.8 s with a soft wobble | breathes 0.4 px either side every 2 s | drifts back off-centre in 0.6 s |

What changes:

- **The angle stops growing when the part lives on an arc.** A compass needle or a gauge never makes a full turn, so keep its angle inside its range and take the short way round: `delta = ((target - current + 540) % 360) - 180`.
- **The stay beat can be a counted pulse or a seeded random.** Count it from the clock either way, and seed the randomness, so a recording and a reload look the same.
- **The leave move is quicker than the arrive move,** or the icon seems to keep talking after you've gone. On Chronos it is half the sweep.

## Expensive gotchas (symptom first)

- **The hand unwinds a whole turn backwards when it resets.** It was set back to `0deg` after reaching `360deg`, and CSS interpolates 360 to 0 as a full turn counterclockwise. Keep angles growing and reset to the last whole turn.
- **The hand swings off the dial, round a corner of the icon.** SVG elements turn about the viewBox's origin by default. Set `transform-box: view-box` and `transform-origin: 8px 8px` in viewBox units.
- **Ticks bunch up after you come back to the tab, or drift late.** `setInterval` is throttled in background tabs, and adding 6 degrees per callback replays every missed one. Count the ticks that are due from the elapsed time and set the angle absolutely.
- **The ticks don't move in a recorded take while the CSS does.** A recorder that steps the clock or slows the animation timeline doesn't touch `setInterval`. Drive the ticks from `requestAnimationFrame` and a clock the recorder controls (step 3).
- **Clicking the button starts the ticks and they run until you click elsewhere.** `focus` fires on a mouse click too. Arrive on focus only when `:focus-visible` matches.
- **On a phone the hand sweeps, then flies back or sweeps again on the next tap anywhere.** Touch fires `pointerenter` and `pointerleave` around every tap. Listen to the mouse only for enter and leave, and give a tap one sweep from `pointerdown`.
- **The icon stutters when the pointer moves from the label onto it.** `mouseover` and `mouseout` bubble from the children. Use `pointerenter` and `pointerleave`.
- **Leaving mid-sweep snaps the hand back from halfway.** The flyback was computed from the hand's visual angle. Compute it from the target, which is already a whole turn during a sweep.
- **A screen reader announces an image after "Reserve".** The SVG needs `aria-hidden="true"`.

## Cost

One `requestAnimationFrame` loop while the pointer stays on the button, stopped on leave, and one style write a second. The transitions repaint a 15 px SVG. Nothing here showed up next to Chronos's WebGL scene, and nothing beyond that was measured.

## Verify

- At rest the hand's computed `rotate` is 0.
- A real hover (not a synthetic event): 360 degrees at 1.1 s, a good way round at 0.55 s rather than a jump, then plateaus 6 degrees apart, the first step 2.0 s after arrival and one a second after that.
- Leaving: back to the last whole turn within 0.55 s, never moving forwards.
- Tab to the button does the same as hover, Tab away the same as leaving. A tap gives one sweep and no ticks.
- Reduced motion: the hand stays at 0 under hover.

`node scripts/check-demo.mjs agent-skills/ui/chronograph-button` runs all of these on the demo, reading the computed `rotate` of the hand on every frame (its checks are in `demo/check.mjs`).
