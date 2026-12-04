---
name: ink-tide
description: Keep a hero headline alive once it has set, with two quiet idles that never stop. Ink Tide, every 7 seconds a soft band of light ink runs through the capitals, line after line, where the heavy weight thins and the light weight of the same face shows through. Wind, a serif accent line sways letter by letter about its baseline like grass in slow wind, each letter a little behind the one before, the gusts coming and going. One band per line crosses several words because each word's mask is offset by its place in the line, read from layout. Use for "the headline feels static", "make the hero headline always move", a subtle idle or ambient animation on a headline, a shimmer, sheen or light band through text that repeats, letters swaying or breathing, wavy or grass-like letters, a weight change that travels along a line, a variable-weight sweep, text at rest on an editorial, architecture, outdoor or luxury landing page, or the moment after a text entrance.
---

# Ink Tide and Wind

The headline at rest: Ink Tide on the capitals, Wind on the serif accent, on one clock. Vanilla JavaScript, DOM and CSS masks. No canvas, no WebGL, no animation library, no variable font.

Extracted from Ferrow, cabins for wild places, where the hero headline had just been rebuilt and Sam wrote: "I love the new headline. If the user stares at the hero, it feels too static." Of three idles he picked this pair: "I like ink tide, and let's apply wind to wild places." The full story is in [SOURCE.md](SOURCE.md).

**Frozen Letters and this one.** `text/frozen-letters` in this repo is an entrance: letters set out of a scatter, then one band of warm light crosses each line once they have set, again every 14 s. Its light is a glowing copy of each glyph, made for light letters on a dark page. This skill is what happens after any entrance and never ends. Its band is dark ink lightening on cream paper (the heavy weight thinning over the light one), it comes every 7 s, and the wind is a second idle for a serif accent line. Use them together as an entrance and then this idle: start the idle once the last letter has landed (Ferrow starts it 1 s after that), and switch off Frozen Letters' sweep, or two bands cross the same line. What to reuse from Frozen Letters: the layout measurement (`offsetLeft` and `offsetTop` against the headline, lines grouped by `offsetTop`, measured after the webfonts and again when late fonts land) and its font-load wait.

**Reach for another skill when:** the words should arrive rather than idle (`masked-reveal`, `staggered-word-reveal`), or the motion should follow the scroll (`scroll-scrubbed-word-reveal`). Those are in Meng's repo.

## The mechanism

**Ink Tide.** Each capital word is two copies of itself: the heavy weight on top, the light weight of the same face under it, every light letter centred on the heavy letter it stands for. Each line has one band position `X`, in the line's coordinates. Every heavy word gets a mask gradient that is solid black except for a dip at `X - word.x`, its distance into the line. Where the dip passes, the heavy ink thins to 28% and the light letters show through, so the word reads as changing weight, not fading. Because every word subtracts its own place in the line, one band crosses all of them as if the line were one piece of type.

**Wind.** The accent keeps its own kerned text, hidden, for the layout and for screen readers. A copy of each letter sits on top at its real place. Each copy turns about its own baseline: a sine that falls back 0.45 rad per letter, so the sway runs along the word, scaled by a slow gust between half and full strength, with a skew of half the turn so the letter bends like a stem instead of tipping like a sign.

Test of the idea: change the face, the palette and the layout and both sentences still hold. Take away the per-word offset and each word gets its own band. Take away the light copy and the band reads as the ink fading out, a shadow passing. Take away the per-letter lag and the word swings as one block, a pendulum.

## Numbers (the approved version, Ferrow v28-final)

| Part | Value | Why |
| --- | --- | --- |
| Tide period | 7 s | slow enough to feel like breathing, often enough that a reader staring at the hero sees it |
| Line after line | 0.07 of the period, 0.49 s | the band seems to roll down into the next line |
| Sweep | 0.42 of the period, 2.94 s, cubic ease in and out, from 0.55 em before the line to 0.55 em past it | the band drifts in, crosses, drifts out. About 1.7 s of it is over ink on Ferrow's lines. Then 4 s of rest per cycle |
| Band | a triangle, 0.55 em either side of its centre, in ems of the headline's font size (47.5 px at 86.4 px on Ferrow, measured live) | wide enough to cover a letter and a half, narrow enough to read as a band |
| Dip | heavy ink down to 28% at the centre (dip 0.72) | the light weight under it carries the letter, the heavy stays as a soft halo |
| Weights | Barlow Condensed 600 over Barlow Condensed 300, capitals at 0.96 em, tracking 0.005 em | one family, so the light letter sits inside the heavy one |
| Light copy | letter-spacing 0, each letter at its heavy letter's centre (`translateX(-50%)`), opacity 1 only while its line's band is on | no ghost strokes at rest |
| Wind amplitude | `1.5 + 0.5 sin(1.7 i)` degrees for letter i, so 1 to 2 degrees | neighbours differ, as grass does |
| Wind speed | 1.3 rad/s, one sway every 4.83 s | slower than the tide's band, never in step with it |
| Wind lag | 0.45 rad per letter, a crest takes 0.35 s to move one letter right | the wind blows left to right, the way the line reads |
| Gust | `0.5 + 0.5 (0.5 + 0.5 sin(0.37 t) sin(0.23 t + 1.3))`, between 0.5 and 1 | two slow sines that never line up, so it never looks like a loop |
| Lean | `rotate(a) skewX(-a/2)`, origin at the letter's baseline centre | the foot stays planted, the top bends |
| Ease in | both idles scale from 0 to full with a smoothstep over 1.6 s when the idle starts | nothing jumps when the entrance hands over |
| Start | 3.4 s after the headline's entrance began, about 1 s after its last letter lands | the entrance has finished speaking |
| Headline | 6 vw at 1440 px (86.4 px), the phone `clamp(36px, 10.5vw, 50px)`, "wild places." in EB Garamond italic 500 at 1.06 em, pine `#2f5a3f`, ink `#171615` on paper `#f4f1e9` | the demo's sizes |
| Reduced motion | neither idle runs | the headline is exactly the still one |

## Build it

### 1. Split

```js
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
// A capital line: each word is the heavy text (real text, read by screen readers) and an aria-hidden light copy.
function inkSplit(line) {
  line.innerHTML = line.textContent.trim().split(/\s+/)
    .map(w => `<span class="w"><span class="hv">${esc(w)}</span><span class="lt" aria-hidden="true"></span></span>`).join(' ')
  return [...line.querySelectorAll('.w')].map(w => ({ w, hv: w.querySelector('.hv'), lt: w.querySelector('.lt') }))
}
// The accent: its kerned text stays (hidden) for the layout and screen readers, one copy per letter on top.
function windSplit(em) {
  const t = em.textContent.replace(/\s+/g, ' ').trim()
  em.innerHTML = `<span class="et">${esc(t)}</span><span class="lc" aria-hidden="true">${
    [...t].filter(c => !/\s/.test(c)).map(c => `<span>${esc(c)}</span>`).join('')}</span>`
  em.classList.add('cl')
  return [...em.querySelectorAll('.lc > span')]
}
```

```css
.h { position: relative }                         /* the words' offsetParent: every word measured against it */
.h .caps { font: 600 .96em/1 "Barlow Condensed", sans-serif; text-transform: uppercase; letter-spacing: .005em }
.h .w { display: inline-block; position: relative }
.h .hv { display: inline-block; position: relative; z-index: 1 }
.h .lt { position: absolute; inset: 0; z-index: 0; pointer-events: none; opacity: 0 }
.h .lt > span { position: absolute; top: 0; transform: translateX(-50%); font-weight: 300; letter-spacing: 0; white-space: pre }
.h em.cl { position: relative; display: inline-block }
.h em.cl .et { opacity: 0 }
.h .lc { position: absolute; inset: 0; pointer-events: none }
.h .lc > span { position: absolute; top: 0; white-space: pre }
@media (prefers-reduced-motion: reduce) { .h .hv { mask-image: none !important } .h .lc > span { transform: none !important } }
```

The line wrappers must not be positioned, or each one becomes its words' `offsetParent` and the offsets stop being line coordinates (the same trap as in Frozen Letters). Under reduced motion you can skip the split altogether.

### 2. Measure, at rest and after the webfonts

```js
let lines = []
function measure(h1, ink, letters) {
  const fs = parseFloat(getComputedStyle(h1).fontSize); lines = []
  let top = -Infinity
  for (const o of ink) {                           // lines from layout: offsetTop / offsetLeft ignore transforms
    const t = o.w.offsetTop, x = o.w.offsetLeft
    if (t > top + o.w.offsetHeight / 2) { lines.push({ x0: Infinity, x1: -Infinity }); top = t }
    const L = lines[lines.length - 1]; L.x0 = Math.min(L.x0, x); L.x1 = Math.max(L.x1, x + o.w.offsetWidth)
    o.x = x; o.line = lines.length - 1
    const tn = o.hv.firstChild, wr = o.w.getBoundingClientRect(), r = document.createRange(); let html = ''
    for (let i = 0; i < tn.length; i++) {          // each light letter at the centre of its heavy letter
      r.setStart(tn, i); r.setEnd(tn, i + 1); const c = r.getBoundingClientRect()
      if (c.width) html += `<span style="left:${(c.left + c.width / 2 - wr.left).toFixed(2)}px">${esc(tn.data[i])}</span>`
    }
    o.lt.innerHTML = html
  }
  // The accent's copies: on the hidden letter's x, and on its baseline, turning about that baseline.
  const em = h1.querySelector('em.cl'), et = em.querySelector('.et'), tn = et.firstChild, er = em.getBoundingClientRect(), r = document.createRange()
  const probe = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; return i }
  const p = probe(); et.append(p); const base = p.getBoundingClientRect().top; p.remove()
  let k = 0
  for (let i = 0; i < tn.length; i++) {
    if (/\s/.test(tn.data[i])) continue
    r.setStart(tn, i); r.setEnd(tn, i + 1); const c = r.getBoundingClientRect(), l = letters[k++]
    l.style.transform = 'none'; l.style.left = `${(c.left - er.left).toFixed(2)}px`; l.style.top = '0px'
    const q = probe(); l.append(q); const lb = q.getBoundingClientRect().top; q.remove()
    const by = lb - l.getBoundingClientRect().top
    l.style.top = `${(base - lb).toFixed(2)}px`
    l.style.transformOrigin = `50% ${by.toFixed(2)}px`
  }
  return fs
}
```

### 3. One frame, both idles

```js
const TIDE = { period: 7, lag: .07, sweep: .42, band: .55, dip: .72 }
const WIND = { amp: 1.5, vary: .5, speed: 1.3, lag: .45 }
const clamp = (v, a = 0, b = 1) => Math.min(Math.max(v, a), b)
const ss = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t) }
const eio = t => { t = clamp(t); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
const put = (e, k, v) => { const c = e.__s || (e.__s = {}); if (c[k] !== v) { c[k] = v; e.style.setProperty(k, v) } }   // write on change

function idle(t, fs, ink, letters) {             // t: seconds since the idle started (negative before)
  const ramp = ss(0, 1.6, t), bw = TIDE.band * fs
  const X = lines.map((L, n) => {
    const ph = t <= 0 ? 1 : clamp((((t / TIDE.period) - n * TIDE.lag) % 1) / TIDE.sweep)
    return ph > 0 && ph < 1 ? L.x0 - bw + (L.x1 - L.x0 + 2 * bw) * eio(ph) : null
  })
  for (const o of ink) {
    if (X[o.line] === null) { put(o.hv, 'mask-image', ''); put(o.lt, 'opacity', '0'); continue }
    const lx = X[o.line] - o.x, a = (1 - TIDE.dip * ramp).toFixed(3)
    put(o.lt, 'opacity', '1')
    put(o.hv, 'mask-image', `linear-gradient(90deg, #000 ${(lx - bw).toFixed(2)}px, rgba(0,0,0,${a}) ${lx.toFixed(2)}px, #000 ${(lx + bw).toFixed(2)}px)`)
  }
  const gust = .5 + .5 * (.5 + .5 * Math.sin(t * .37) * Math.sin(t * .23 + 1.3))
  letters.forEach((l, i) => {
    const a = t > 0 ? ramp * gust * (WIND.amp + WIND.vary * Math.sin(i * 1.7)) * Math.sin(t * WIND.speed - i * WIND.lag) : 0
    put(l, 'transform', a ? `rotate(${a.toFixed(2)}deg) skewX(${(-.5 * a).toFixed(2)}deg)` : 'none')
  })
}
```

Set `-webkit-mask-image` too for Safari (the demo writes both). The cubic in-out is Ferrow's `eio`. Keep `X` in line coordinates and subtract `o.x` per word: that subtraction is the whole trick.

### 4. Start it after the fonts and after the entrance

```js
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const h1 = document.querySelector('.h'), ink = [...h1.querySelectorAll('.caps')].flatMap(inkSplit), letters = windSplit(h1.querySelector('em'))
  const fonts = Promise.all(['600 1em "Barlow Condensed"', '300 1em "Barlow Condensed"', 'italic 500 1em "EB Garamond"'].map(f => document.fonts.load(f)))
  let fs = 0, start = 0, dirty = true, rt = 0
  fonts.then(() => { dirty = true })                // late fonts: measure again
  addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { dirty = true }, 160) })
  Promise.race([fonts, new Promise(r => setTimeout(r, 2500))]).then(() => {
    start = performance.now() + 3400               // Ferrow: 3.4 s after the entrance began. Hand over from your own entrance here
    const loop = now => { if (dirty) { fs = measure(h1, ink, letters); dirty = false }; idle((now - start) / 1000, fs, ink, letters); requestAnimationFrame(loop) }
    requestAnimationFrame(loop)
  })
}
```

On Ferrow the clock is the hero's own page clock, so stills shot frame by frame and live playback agree. In a demo that gets recorded with Chrome's animation playback rate slowed, use `document.timeline.currentTime` instead of `performance.now()` (the demo does, divided by its Slow motion factor).

## Adapting it to another page

Keep the two stacked weights, the band in line coordinates, the per-letter lag and the gust. Change the faces, the colours and the length of the cycle.

| Page | Capitals | Accent | What changes |
| --- | --- | --- | --- |
| A winery or a coffee roaster, cream paper | Oswald 600 over Oswald 300 | Cormorant Garamond italic | nothing but the faces. Any family with a heavy and a light weight works. Longer lines: the band keeps its 2.94 s, so it travels faster |
| A night page, light type on dark | the same two weights, paper-coloured | a pale accent | the band now dims rather than lightens (thinner strokes give less light). Dip 0.6 so the line never goes faint. The wind is unchanged |
| A logo or a one-line wordmark | the wordmark's heavy and light cuts | none, skip the wind | one line, so no lag. A 9 to 12 s period: a wordmark is looked at longer than a headline |

What to keep in mind:

- **Two copies, not a variable font.** Animating `font-weight` letter by letter changes each letter's width, so the line shifts as the band passes. Two stacked copies keep the layout fixed and need no variable font.
- **The light copy must be the same family.** A light weight from another face doesn't sit inside the heavy letters and reads as a double image.
- **The band in ems, the timing in seconds.** At 46 px on a phone the band is 25 px either side, at 100 px it is 55 px, and both take 2.94 s to cross.

## Expensive gotchas (symptom first)

- **Each word gets its own band, or the band jumps at every word gap.** The gradient was laid out in each word's own coordinates. Keep `X` in line coordinates and subtract the word's `offsetLeft`. If the offsets still disagree, something between the words and the headline is positioned: a positioned line wrapper becomes their `offsetParent`.
- **The band reads as a grey shadow passing.** Only the heavy ink fades and nothing is under it. The light weight underneath is what turns the fade into a change of weight.
- **The light letters drift out of their heavy letters along the word.** The light word was laid out as one string, and the light weight is narrower. Place each light letter at the centre of its heavy letter (a `Range` rect per character) with `translateX(-50%)` and letter-spacing 0.
- **Thin strokes ghost through the heavy letters at rest.** The light copy was left visible between passes and shows at anti-aliased edges and inside counters. Show it only while its line's band is on.
- **The light copy shows lowercase letters.** The capitals come from `text-transform: uppercase` on the line and the copy didn't inherit it (it was rendered outside the line, or uppercased in only one copy). Keep both copies inside the same styled line.
- **The swaying letters sit a pixel off, or jump when the idle starts.** The copies were placed by their box tops, and an absolutely positioned span with a small line height puts its baseline somewhere else. Measure both baselines with a zero-size inline-block and shift the copy until they meet, then put the transform origin on that baseline. (On Ferrow `top: 0` happened to line up, measured to 0 px. With another line height it doesn't.)
- **The letters tip like signs in the wind.** Rotation alone turns the whole glyph about its foot. Add `skewX(-a/2)` so the top bends further than the base turns.
- **The word swings as one block.** No lag per letter. Take 0.45 rad off each letter's phase, left to right.
- **After a minute the wind looks like a loop.** Constant strength. Scale it by the gust, two slow sines that never line up.
- **Everything twitches when the idle starts.** The dip and the turns started at full strength. Ease both in over 1.6 s.
- **After the webfont arrives or the window resizes, the band runs off the end of a line.** The lines were measured against the fallback font or the old width. Measure again when the fonts land, and 160 ms after a resize.
- **Running Frozen Letters' sweep as well, two bands cross the line.** Pick one band per headline.
- **A recorded take shows the band at full speed while the CSS runs slowed.** A recorder that slows the animation timeline doesn't touch `performance.now()`. Drive the clock from `document.timeline.currentTime`.

## Cost

While a band is on (3.4 s of every 7 s on a two-line headline), one `mask-image` per capital word on that line changes every frame, which repaints those words. The wind writes 11 transforms a frame on small absolutely positioned spans. Everything else is written only when it changes. On Ferrow, with the full WebGL scene behind it, the hero and the scroll past the sheet held 60 fps with both idles on (p95 frame 16.8 ms, none over 34 ms), on a desktop and on a phone, the same as without them. Not measured on a long paragraph, and not meant for one.

## Verify

- At rest, every copy of the accent sits on its kerned letter, within 0.6 px across and on the baseline.
- Mid-pass, every heavy word of a line puts the band's centre (`offsetLeft` plus the gradient's middle stop) on the same point of that line, to within a pixel, where the timing formula puts it.
- The heavy ink is at 28% at the band's centre, and the light letters show only on a line the band is crossing.
- Frame by frame from the masks: line 1 from 0 to 2.94 s, line 2 from 0.49 s, the next pass at 7.00 s.
- Each accent letter turns at most 2°, its skew is minus half its turn, and its phase is 0.45 rad behind the letter on its left.
- Reduced motion: no mask, no turned letter, nothing changes.

`node scripts/check-demo.mjs agent-skills/text/ink-tide` runs all of these on the demo (its checks are in `demo/check.mjs`).
