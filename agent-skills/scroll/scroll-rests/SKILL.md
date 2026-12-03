---
name: scroll-rests
description: Hold a fast scroll down at each chapter of a scroll page until that chapter's content has had time to land, then let it go. A scroll that reaches a rest is glided onto it with Lenis, the wheel input is swallowed while the content plays (text coming in line by line, a colour change, a short clip), and the page carries on once that content has been on screen for a set time. Only on the way down, only for wheel and trackpad, once per visit, never longer than a few seconds. Use when visitors scroll too fast and miss the text or the animation, for "add a short stop on each section", "pause the scroll on each colour, product, plan or project", "make sure the text appears before they scroll on", scroll rests, scroll stops, scroll holds, dwell on a section, snap and hold, a pinned collection or feature list where each item has its own story, or a Lenis page where fast scrollers should slow down without being trapped.
---

# Scroll Rests

A short, timed stop at each chapter of a long scroll, for visitors who flick the wheel hard. Lenis 1.3 and a small module in vanilla JavaScript. No GSAP, no ScrollTrigger snap, no CSS scroll-snap.

Extracted from Chronos · Frozen in Time, a dark luxury watch page whose collection shows four editions in one long pinned hold, each with a story that comes in line by line. A fast wheel went through all four in about a third of a second and the stories never appeared. The full story is in [SOURCE.md](SOURCE.md).

**Reach for something else when:**
- every section should always settle on a snap point, even after a slow scroll: CSS `scroll-snap`, Lenis Snap (`lenis/snap`) or ScrollTrigger's `snap`. Those snap after the scroll ends. They don't catch a flick in flight and they don't wait for content.
- the beat needs more scroll distance, not more time: the dwell budgets in `horizontal-scroll-scenes` or `scrollWeight` in `build-threejs-scroll-worlds` (Meng To's repo). Distance doesn't help someone moving nine screens a second.
- the reveal itself should follow the scroll position: `scroll-scrubbed-word-reveal`. A scrubbed reveal can't be skipped, so it needs no rest.

This one fits content that plays on time once its chapter is reached (copy that comes in, a colour sweep, a short clip) on a page with Lenis. The story entrance in the demo is the Line Pass from `frozen-letters`, but any entrance works as long as the page can say when it is on screen.

## The mechanism

**The hold is timed by the content, not by the scroll.** A scroll down that reaches a rest is glided onto it, Lenis is stopped so the wheel input is thrown away rather than queued, and Lenis only starts again once that rest's content has been on screen for a set time.

1. **Catch.** Every frame, right after `lenis.raf()`, the module checks whether this frame went down (smooth scroll, direction 1, not one of the page's own jumps) and reached a rest that the last frame was short of: anywhere in the 10 vh before it, or past it in one big step.
2. **Glide and stop.** `lenis.scrollTo(rest, { duration: .55, lock: true, force: true })`, then `lenis.stop()` in its `onComplete`. The glide replaces the overshoot a hard wheel has queued (in the check, Lenis's target ran up to 65 vh ahead of the page) and `lock` ignores input while it runs. Once stopped, Lenis calls `preventDefault` on every wheel event and ignores it.
3. **Release.** A clock starts when the page reports that this rest's content is the one on screen (`ready(k)`), not at the catch. After the stay (1.5 s, 1.9 s on the first) it calls `lenis.start()`, which resets Lenis's target to where the page is, so nothing swallowed during the hold jumps the page afterwards. A hard cap (4.2 s) lets go whatever happens.

Each rest holds once per visit. Scrolling up never catches. Native scroll (touch, keys, the scrollbar) never catches.

Swap the watch for a pricing table and the stories for plan features, and the sentence still holds. Take away the stop and the queued wheel carries straight on after the glide. Start the clock at the catch instead of at the content and the hold lets go early whenever the content is late (a slow pan, a late font, a dropped frame).

## Numbers (the approved version, Chronos c04)

| Part | Value | Why |
| --- | --- | --- |
| Rests | 4 in a 110 vh hold: 1 vh in, a third, two thirds, 1 vh before the end (36.7 vh apart) | One per edition, where the camera's four shots are |
| Catch zone | 10 vh before each rest | Wider than the biggest step a hard wheel makes in one frame (6.8 vh measured at 60 fps), so a fast scroll lands in it and glides forward |
| Glide | 0.55 s, Lenis's default ease (exponential out), input locked | Reads as the page settling, not a jump |
| Stay | 1.9 s on the first rest, 1.5 s on the others, from the moment the story is on screen | The first also waits on the section's headline. A four-line story takes 2.0 s to land fully, so it lets go with the story about 96% in (mean letter opacity), and the story only leaves once the next pan is 28% along |
| Cap | 4.2 s from the catch | Nobody is ever trapped, even if the content never reports in |
| Re-arm | 60 vh outside the first or last rest | Someone who leaves and comes back gets the rests again. Someone browsing back and forth inside the section does not |
| Down only | moved more than 0.02 vh this frame, `isScrolling === 'smooth'`, `direction === 1`, not inside `pause()` | Wheel and trackpad only, never upward, never the page's own jumps |
| Lenis | `duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false` | The page's own smooth scroll. The rests run in the same frame, right after `lenis.raf()` |
| What it waits for | the story starts 0.3 s after the switch, lines 0.16 s apart, 0.42 s across a line, letters 0.75 s | 4 lines land in 2.0 s, 5 lines in 2.14 s |
| When the story switches | the old one leaves at 28% of the way to the next rest, the new one comes at 60% | The content follows the scroll by `1 - exp(-dt * 2.6)` (about 0.4 s), so on rests 2 to 4 the story comes about 0.35 s after the catch |
| Result | a hard wheel (240 px every 30 ms) holds about 1.95 s on the first rest and 1.82 s on the others. The collection takes about 8 s instead of 0.3 s | Measured on the demo with real wheel events, 1440 × 900 and 390 × 844 |

Keep the ratios if you retime it: the stay is a little shorter than the content's full entrance, the content stays up a little after the release, and the cap is about twice the longest stay.

## Build it

### 1. Lenis in your own loop, with its stylesheet

```js
import Lenis from 'lenis'
const lenis = new Lenis({ duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false })
```

```css
html.lenis, html.lenis body { height: auto }
.lenis:not(.lenis-autoToggle).lenis-stopped { overflow: clip }   /* keys and the scrollbar can't move a held page */
```

`autoRaf: false` matters: the rests have to run in the same frame as `lenis.raf()`, after it, or they read the last frame's scroll.

### 2. The module

```js
export function setupRests({ lenis, rests, ready, stay = 1500, most = 4200, catchVh = 10, rearmVh = 60, glide = .55,
  scale = () => 1, enabled = () => true, onEvent = () => {} }) {
  const done = new Set()   // rests already held on this visit
  let hold = null          // { k, since, arrived, readyAt }
  let last = -1, quietUntil = 0
  const vh = () => innerHeight / 100
  const stayOf = k => (Array.isArray(stay) ? stay[Math.min(k, stay.length - 1)] : stay) * scale()

  function release(now, why) {
    if (!hold) return
    done.add(hold.k)
    onEvent({ type: 'release', k: hold.k, t: now, y: scrollY, why })
    hold = null
    lenis.start()   // resets Lenis's target to where the page is: the swallowed input is gone
  }

  return {
    pause(ms) { quietUntil = performance.now() + ms },                 // the page's own jumps pass through
    reset() { release(performance.now(), 'reset'); done.clear() },     // let go, and every rest holds again
    frame(y, now) {                                                    // every frame, right after lenis.raf(now)
      const r = rests()
      if (hold) {
        // The clock starts once the rest's content is the one on screen, not when the scroll was caught.
        if (!hold.readyAt && ready(hold.k, now)) { hold.readyAt = now; onEvent({ type: 'ready', k: hold.k, t: now, y }) }
        if (!enabled()) release(now, 'off')
        else if (hold.readyAt && now - hold.readyAt > stayOf(hold.k)) release(now, 'stay')
        else if (now - hold.since > most * scale()) release(now, 'most')
        last = y
        return
      }
      if (y < r[0] - rearmVh * vh() || y > r[r.length - 1] + rearmVh * vh()) done.clear()   // a new visit
      const down = y > last + .02 * vh() && lenis.isScrolling === 'smooth' && lenis.direction === 1 && now > quietUntil
      // Caught when this frame reaches a rest it was short of, even a flick that carries past it in one frame.
      if (enabled() && down) for (let k = 0; k < r.length; k++) {
        if (done.has(k) || last >= r[k] || y < r[k] - catchVh * vh()) continue
        const h = hold = { k, since: now, arrived: 0, readyAt: 0 }
        onEvent({ type: 'catch', k, t: now, y })
        lenis.scrollTo(r[k], { duration: glide * scale(), lock: true, force: true, onComplete: () => {
          if (hold !== h) return
          h.arrived = performance.now()
          lenis.stop()   // wheel input is swallowed until start()
          onEvent({ type: 'arrive', k, t: h.arrived, y: scrollY })
        } })
        break
      }
      last = y
    },
    get state() { return hold ? { holding: true, ...hold, stay: stayOf(hold.k), most: most * scale() } : { holding: false } },
    get holding() { return !!hold },
  }
}
```

The demo's copy, with comments, is [demo/src/rests.js](demo/src/rests.js). `scale` is there for a slow-motion control: it stretches the glide, the stay and the cap with everything else.

### 3. Say where the rests are and when the content is up

```js
const rests = setupRests({
  lenis,
  rests: () => [A + 1, A + L / 3, A + 2 * L / 3, A + L - 1].map(v => v * innerHeight / 100),   // px, read every frame
  ready: k => storyOn === k,        // true once rest k's content is the one on screen
  stay: [1900, 1500, 1500, 1500],
  enabled: () => !matchMedia('(prefers-reduced-motion: reduce)').matches,
})
```

`A` and `L` are where the pinned section starts and how long it holds, in vh of scroll. `rests` returns px and is called every frame, so a resize needs nothing. `ready` is whatever your page knows: on Chronos it is the story switch below. It can be a video's `playing` event, an image's `decode()` promise, an animation's start. If the content follows the scroll with an eased value, compare with a margin, since an exponential ease never reaches its target exactly.

```js
// Chronos stories.ts: the collection's position follows the scroll in time (pos, 0 to 3).
const i = Math.min(2, Math.floor(pos)), f = pos - i
const next = sectionIsIn ? (f < .28 ? i : f > .6 ? i + 1 : -1) : -1
if (next !== storyOn) { storyOn = next; /* start story `next`'s entrance, send the others out */ }
```

### 4. One frame, in this order

```js
function frame(now) {
  requestAnimationFrame(frame)
  lenis.raf(now)
  const y = scrollY
  updatePage(y)           // camera, colours, which story is on: sets storyOn
  rests.frame(y, now)     // after the page, so ready() sees this frame's story
}
requestAnimationFrame(frame)
```

### 5. The page's own jumps

```js
button.addEventListener('click', () => {
  rests.reset()                                   // a stopped Lenis ignores scrollTo without force
  rests.pause(3600)                               // a little longer than the jump
  lenis.scrollTo(target, { duration: 3.2 })
})
```

## Adapting it to another page

The module doesn't know what a rest is for. What changes from page to page is where the rests sit, what `ready` listens to and how long the stay is.

- **A product feature list** (a pinned list, each feature with a short clip or an animated diagram). One rest per feature. `ready(k)` is the clip's `playing` event or the diagram's first frame, and the stay is the part of the clip that explains the feature, 1.2 to 2 s. Keep the clip playing after the release so the stay can stay short.
- **A pricing page with plans.** People compare plans by scrolling back and forth, so don't hold on every plan. One rest on the plan row, and only if something there plays on time (prices counting up, plans assembling), with the stay as long as that entrance, around 1.2 s. A static table needs no rest at all.
- **A portfolio of projects** (a pinned index, each project's image wiping in under its title). One rest per project, `ready(k)` once the image has decoded and its wipe has started, a stay of 1.0 to 1.5 s. With ten or more projects the holds add up (ten at 1.8 s is 18 s), so hold only the first three or four, or shorten the stay as the visitor goes.

How each input behaves:

| Input | What happens | Notes |
| --- | --- | --- |
| Trackpad | Many small deltas at 60 to 120 Hz, then inertia for a second or more after the fingers lift. Caught like any wheel | Inertia arriving during a hold is swallowed. If it is still running at the release it carries the page to the next rest, which catches it again, so nothing is skipped (tested with a simulated flick) |
| Mouse wheel | Notched steps that Lenis turns into a 1.5 s glide. A hard spin moves up to 6.8 vh a frame | The check's test case: 240 px every 30 ms |
| Touch | Lenis leaves touch native unless `syncTouch: true`, so `isScrolling` is `'native'` and phones never rest. That is how Chronos ships | Never hold a finger that is still on the glass. With `syncTouch`, catch only after `touchend` (the fling, `lenis.isTouching` false). Not tested on Chronos |
| Keyboard | Arrows, Space and PageDown scroll natively and never rest (measured: six PageDowns through the collection, no catch) | During a hold they can't move the page, thanks to Lenis's stopped rule. Without it a PageDown during a hold moves the page a whole screen (measured 900 px) |
| Reduced motion | No rests and no glide (`enabled` false). The content is simply there when its chapter is | Lenis 1.3.27 already makes wheel scroll instant under reduced motion (`respectReducedMotion`) |
| Scrollbar, anchors, find in page | Native scroll, never rests | |

**Without Lenis.** Holding native scroll means blocking wheel events with `preventDefault` and moving the page yourself, which is what Lenis already does. Add Lenis rather than bolting this onto native scroll.

## Expensive gotchas (symptom first)

- **It stops a few vh short of the rest, somewhere different every time.** `lenis.stop()` was called at the catch, wherever the scroll happened to be. Glide onto the rest first and stop in the glide's `onComplete`.
- **When the hold lets go, the page lurches a screen ahead.** The hold was made with your own wheel handler, or by pinning the scroll back each frame, so Lenis's target kept growing underneath. `lenis.stop()` throws the input away, and `start()` resets the target to where the page is.
- **On a slow machine, or in slow motion, it lets go before the text is up.** The clock started at the catch. Start it in `ready(k)`, when the content is on screen, and keep the cap for safety.
- **A chapter link stops at the first rest on its way.** Lenis reports its own `scrollTo` as `isScrolling: 'smooth'` with `direction: 1`, exactly like a wheel. Call `pause(ms)` before every animated jump (measured: without it the demo's jump was caught at rest 1).
- **A button does nothing while the page holds.** A stopped Lenis ignores `scrollTo` unless you pass `force: true`. Release first with `reset()`, then jump. Chronos's own Reserve links have this (harmless there, a hold lasts 4.2 s at most).
- **Pressing Space or PageDown during a hold moves the page a screen.** Lenis's stylesheet isn't loaded. Add `.lenis.lenis-stopped { overflow: clip }` yourself.
- **Scrolling back up stops on every chapter.** No direction check. Catch only on `lenis.direction === 1`.
- **Going back and forth inside the section stops every time.** Each rest holds once per visit (`done`), and only leaving by 60 vh re-arms them.
- **`ready()` never fires and every hold runs to the cap.** The content follows the scroll with an exponential ease, which never quite reaches the rest. Compare with a margin (Chronos switches the story at 60% of the way).
- **Phones never rest.** Intended: touch is native under Lenis's default settings, and holding a finger feels broken. See the input table.

## Cost

A loop over four numbers per frame, nothing measurable. The real cost is the visitor's time: at a hard wheel the collection takes about 8 s instead of 0.3 s. Keep rests for content that is worth those seconds, and keep the count low.

## Verify

- Drive real wheel input, not `scrollTo`: Chrome DevTools Protocol `Input.dispatchMouseEvent` with `type: 'mouseWheel'`, 240 px every 30 ms.
- The scroll stops on each rest within 3 px (0.0 px at 1440 × 900, 0.5 px at most on a 390 px phone at 2x) and stays there while the wheel keeps coming.
- It lets go 1.5 s after the story is up (1.9 s on the first) and is 20 px past the rest within a tenth of a second.
- The same wheel upward never catches. With the rests off it crosses the collection in about 0.3 s (0.5 s on a phone-sized window). Under reduced motion nothing catches.
- A PageDown during a hold doesn't move the page, and keys alone never rest. The page's own jump passes every rest.

`node scripts/check-demo.mjs agent-skills/scroll/scroll-rests` runs all of this on the demo (its own checks are in `demo/check.mjs`). The demo's X-ray shows the rests as lines that scroll up to a scroll position line, the catch zones, the hold timer, the wheel input swallowed and the speed.
