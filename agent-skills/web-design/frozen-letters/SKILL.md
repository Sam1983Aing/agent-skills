---
name: frozen-letters
description: Give a hero headline and the copy under it a calm, premium entrance with no animation library. The headline's letters hang scattered and blurred and set into words, a thin band of light crosses each line once they have set, and each paragraph line arrives as one soft left-to-right pass. Every letter is its own span, but its timing and its light come from where it sits in the line (read from layout), so the pieces still behave as one line. Use for luxury, editorial or cinematic landing pages, hero headlines and section titles, "make the headline feel alive", a light sweep or shine across text, letters assembling or settling, text that comes in line by line, a dust or blur text reveal, or a SplitText-style letter effect without GSAP.
---

# Frozen Letters

A three-part type entrance: **Frozen Letters** (the headline sets out of a scatter), **Light Sweep** (a band of light crosses each headline line once it has set) and **Line Pass** (each paragraph line comes in as one pass from left to right). Vanilla JavaScript, DOM and CSS, CSS masks. No canvas, WebGL, GSAP or SplitText.

Extracted from Chronos · Frozen in Time, a dark luxury watch page where the type had to feel like slow motion (the page is about a second frozen in time) and stay quiet under a 3D hero. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** lines should rise out of an overflow mask (`masked-reveal`, or the masked line reveal in `cinematic-landing-page`), words should fade in as they scroll into view (`staggered-word-reveal`), or the reveal is scrubbed by scroll position (`scroll-scrubbed-word-reveal`). This one works per letter, runs on time once a block is shown, and needs no library. The three parts work alone too.

## The mechanism

Every letter is its own element, but its timing and its light come from where it sits in its line, read from layout with `offsetLeft` and `offsetTop`. Those ignore transforms, so the letters can be measured while they are still scattered. From that one measurement:

- **Light Sweep:** each letter gets a glowing copy of its own glyph, masked by a slanted band. Every letter's mask is positioned by the letter's distance from the start of its line, so the band's centre lands on the same point of the line for every letter. Animate the mask position and one band crosses the whole line, though the line is twenty separate elements.
- **Line Pass:** a letter's moment is its line's start plus how far along the line it sits. Each line reads as one pass, and the lines follow each other down the paragraph.

Test of the idea: change the font, the palette and the layout, and the sentence still holds. Take away the layout measurement and both effects fall apart into twenty unrelated letters.

## Numbers (the approved version, Chronos c02b)

| Part | Value |
| --- | --- |
| Scatter (per letter, seeded random) | x ±140 px, y ±90 px, rotate ±38°, blur 6 px, delay 0 to 0.5 s |
| Set | transform 1.6 s `cubic-bezier(.16, 1, .3, 1)`, opacity 1.1 s ease, blur 1.3 s ease, each after its own delay |
| Leave | transform 0.6 s ease-in, opacity and blur 0.5 s ease-in, no delay |
| Light band | 2.2 em wide: a 0.2 em core, 35% shoulders at ±0.45 em, slanted at 104° |
| Light timing | first line at 2.15 s, next lines 0.34 s apart, 1.82 s to cross, `cubic-bezier(.5, .05, .3, 1)`, then again every 14 s |
| Light glow | glyph copy `#fff9f1`, text-shadow 0.06 em at 90%, 0.22 em at 55%, 0.5 em at 28% (warm white) |
| Line Pass timing | first line at 0.75 s, lines 0.16 s apart, 0.42 s to cross a line, 0.07 s of random unevenness, 0.12 s between paragraphs |
| Line Pass look | letters out of a 1.4 px blur (opacity 0.75 s, blur 0.6 s), words rise 0.32 em over 0.9 s `cubic-bezier(.2, .8, .2, 1)` |
| Line Pass leave | words 0.5 s `cubic-bezier(.5, 0, .9, .4)`, letters 0.35 s, spread over 0.25 s at random |
| Rest of the copy | eyebrow at 0.7 s, facts at 1.25 s, button at 1.8 s. Everything in the hero has settled by about 2.4 s |

Keep the ratios when you retime it: the paragraph starts while the headline is still settling, the light waits until every letter has landed.

## Build it

### 1. Put the hidden state on before the first paint

```html
<script>document.documentElement.classList.add('letters', 'pending')</script>
```

```css
.pending .hero { opacity: 0 }   /* until the split is in, or the plain headline shows first */
```

In the `<head>`, before any CSS paints. If `letters` is added later, copy that was already on screen (the eyebrow, the button) runs its leave transition first and then comes back. `pending` keeps the whole block hidden while the fonts load and the text is split, and comes off right after the split (step 6). Both from a script, so the page still reads with JavaScript off.

### 2. Split, keeping words whole and one plain copy for screen readers

```js
const seeded = s => () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296)
const rnd = seeded(3)   // seeded, so the scatter is the same on every visit

function splitLetters(el) {           // headline: words inline-block, letters inline-block
  const plain = el.textContent.replace(/\s+/g, ' ').trim()
  const walk = node => {
    if (node.nodeType === Node.TEXT_NODE) {
      const frag = document.createDocumentFragment()
      for (const part of node.textContent.split(/(\s+)/)) {
        if (!part) continue
        if (/^\s+$/.test(part)) { frag.append(part); continue }
        const w = document.createElement('span'); w.className = 'w'; w.setAttribute('aria-hidden', 'true')
        for (const ch of part) {
          const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch
          s.style.setProperty('--x', `${((rnd() * 2 - 1) * 140).toFixed(0)}px`)
          s.style.setProperty('--y', `${((rnd() * 2 - 1) * 90).toFixed(0)}px`)
          s.style.setProperty('--r', `${((rnd() * 2 - 1) * 38).toFixed(0)}deg`)
          s.style.setProperty('--d', `${(rnd() * .5).toFixed(2)}s`)
          w.append(s)
        }
        frag.append(w)
      }
      node.parentNode.replaceChild(frag, node)
    } else if (node instanceof HTMLElement && !node.matches('.w, .ch, .sr')) [...node.childNodes].forEach(walk)
  }
  ;[...el.childNodes].forEach(walk)   // <em>, <br> and links survive, only text is split
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = plain
  el.prepend(sr)
}

function splitDust(el) {              // paragraph: words inline-block, letters stay inline
  const plain = el.textContent.replace(/\s+/g, ' ').trim()
  const vis = document.createElement('span'); vis.className = 'dust'; vis.setAttribute('aria-hidden', 'true')
  for (const part of plain.split(/(\s+)/)) {
    if (!part) continue
    if (/^\s+$/.test(part)) { vis.append(' '); continue }
    const w = document.createElement('span'); w.className = 'dw'
    for (const ch of part) {
      const c = document.createElement('span'); c.className = 'dc'; c.textContent = ch
      c.dataset.r = rnd().toFixed(3)
      c.style.setProperty('--do', `${(rnd() * .25).toFixed(2)}s`)
      w.append(c)
    }
    vis.append(w)
  }
  const sr = document.createElement('span'); sr.className = 'sr'; sr.textContent = plain
  el.replaceChildren(vis, sr)
  el.classList.add('is-dusted')
}
```

Words are `inline-block` with `white-space: nowrap`, so lines still break between words and never inside one. Headline letters must be `inline-block` because transforms do not apply to inline elements. Paragraph letters stay **inline**, so the font keeps its kerning: they only fade and unblur, which works on inline elements. Only their words move.

Under `prefers-reduced-motion: reduce` you can skip the split altogether. The text stays plain, keeps its kerning and needs no overrides. Keep the reduced-motion CSS in step 6 anyway, for someone who switches the setting on mid-entrance.

### 3. Measure once the webfonts are in

```js
const fonts = Promise.all(['400 1em Marcellus', '400 1em Manrope'].map(f => document.fonts.load(f))).then(() => document.fonts.ready)
await Promise.race([fonts, new Promise(r => setTimeout(r, 2500))])
```

Name the page's own faces. Measured against the fallback font, every offset is wrong once the webfont swaps in. If the fonts miss the 2.5 s wait, measure again when they land: `fonts.then(() => { if (block.classList.contains('is-in')) show(block, true) })`.

### 4. Lay the light: one band per line

```js
function layLight(h) {
  const rows = []; let top = -Infinity
  const at = [...h.querySelectorAll('.ch')].map(c => {
    const t = c.offsetTop, x = c.offsetLeft
    if (t > top + c.offsetHeight / 2) { rows.push({ l: Infinity, r: -Infinity }); top = t }
    const row = rows[rows.length - 1]
    row.l = Math.min(row.l, x); row.r = Math.max(row.r, x + c.offsetWidth)
    return { c, x, n: rows.length - 1 }
  })
  for (const { c, x, n } of at) {
    c.dataset.c = c.textContent                                     // the glyph the light draws
    c.style.setProperty('--bx', `${(x - rows[n].l).toFixed(0)}px`)  // distance from the line's start
    c.style.setProperty('--lw', `${(rows[n].r - rows[n].l).toFixed(0)}px`)
    c.style.setProperty('--ln', String(n))
  }
  h.dataset.lit = ''
}
```

```css
.letters .h[data-lit] .ch { position: relative }
.letters .h[data-lit] .ch::after {
  --iw: calc(3 * var(--lw) + 8em);                                       /* the mask image, wider than any band position */
  --park: calc(var(--lw) + 1.4em - var(--iw) / 2 - var(--bx) + .3em);   /* band waiting just past the line's end */
  content: attr(data-c); position: absolute; inset: -.3em; padding: .3em; pointer-events: none;
  color: #fff9f1; -webkit-text-fill-color: #fff9f1;                      /* also beats a gradient-filled headline */
  text-shadow: 0 0 .06em rgb(255 244 228 / .9), 0 0 .22em rgb(255 226 190 / .55), 0 0 .5em rgb(255 200 150 / .28);
  mask-image: linear-gradient(104deg, transparent calc(50% - 1.1em), rgb(0 0 0 / .35) calc(50% - .45em), #000 calc(50% - .1em),
    #000 calc(50% + .1em), rgb(0 0 0 / .35) calc(50% + .45em), transparent calc(50% + 1.1em));
  mask-size: var(--iw) 100%; mask-repeat: no-repeat; mask-position: var(--park) 0;
  /* repeat the three mask lines with -webkit- for Safari */
}
.letters .is-in > .h[data-lit] .ch::after { animation: h-sweep 14s calc(2.15s + var(--ln) * .34s) infinite both }
@keyframes h-sweep {
  0% { mask-position: calc(-1.4em - var(--iw) / 2 - var(--bx) + .3em) 0; animation-timing-function: cubic-bezier(.5, .05, .3, 1) }
  13%, 100% { mask-position: var(--park) 0 }
}
```

The arithmetic: the copy's box starts 0.3 em left of its letter (`inset: -.3em`, given back by `padding` so the glyph sits exactly on the letter and the glow has room). The band sits at the centre of the mask image. So in line coordinates the band's centre is `--bx - .3em + mask-x + --iw / 2`. Both keyframes subtract `--bx`, which makes that value the same for every letter: from 1.4 em before the line's start to 1.4 em past its end.

**Dark letters on a light page.** The warm-white copy above is for light letters on a dark page. Over dark letters on cream, a white copy just looks like the letters fading out. Lift the copy only to a mid tone that stays darker than the paper, per colour of type, and let a near-white glow brighten the paper around each glyph. The bloom is what reads as light. Tested on a cream `#EDEAE3` page:

```css
.h { --sheen: #b89a78 }                 /* over near-black ink: amber */
.h em { --sheen: #eda57f }              /* over terracotta #b4532a: peach */
.letters .h[data-lit] .ch::after { color: var(--sheen); -webkit-text-fill-color: var(--sheen);
  text-shadow: 0 0 .04em rgb(255 250 240 / .55), 0 0 .16em rgb(255 252 246 / .6), 0 0 .3em rgb(255 252 246 / .35) }
```

### 5. Lay the paragraph lines

```js
const PASS = { line: .16, sweep: .42, jitter: .07 }
function layDust(el, start) {           // returns the number of lines
  const lines = []; let top = -Infinity
  for (const w of el.querySelectorAll('.dw')) {
    if (w.offsetTop > top + w.offsetHeight / 2) { lines.push([]); top = w.offsetTop }
    lines[lines.length - 1].push({ w, x: w.offsetLeft })
  }
  lines.forEach((row, n) => {
    const l = row[0].x, last = row[row.length - 1], span = Math.max(1, last.x + last.w.offsetWidth - l)
    const at = start + n * PASS.line
    for (const { w, x } of row) {
      w.style.setProperty('--wl', `${(at + (x - l) / span * PASS.sweep).toFixed(2)}s`)
      let cx = x
      for (const c of w.querySelectorAll('.dc')) {
        c.style.setProperty('--dl', `${(at + (cx - l) / span * PASS.sweep + Number(c.dataset.r) * PASS.jitter).toFixed(2)}s`)
        cx += c.offsetWidth
      }
    }
  })
  return lines.length
}
```

### 6. Show the block with one class

```js
function show(block, on) {
  if (on) {
    layLight(block.querySelector('.h'))
    let t = .75                                         // the paragraphs start while the headline is still settling
    for (const p of block.querySelectorAll('.lede, .proof')) t += layDust(p, t) * PASS.line + .12
  }
  block.classList.toggle('is-in', on)
  block.querySelectorAll('.is-dusted').forEach(p => p.classList.toggle('dust-in', on))
}
// First showing, right after the split: drop `pending`, then the scattered state has to be on screen
// for a frame, or nothing transitions.
document.documentElement.classList.remove('pending')
void block.offsetWidth
requestAnimationFrame(() => requestAnimationFrame(() => show(block, true)))
```

```css
.letters .w { display: inline-block; white-space: nowrap }
.letters .ch { display: inline-block; transform: translate(var(--x), var(--y)) rotate(var(--r)); opacity: 0; filter: blur(6px);
  transition: transform .6s ease-in, opacity .5s ease-in, filter .5s ease-in }
.letters .is-in .ch { transform: none; opacity: 1; filter: none;
  transition: transform 1.6s cubic-bezier(.16, 1, .3, 1) var(--d), opacity 1.1s ease var(--d), filter 1.3s ease var(--d) }

.letters .hero > :is(.eyebrow, .lede, .proof, .cta) { opacity: 0; translate: 0 10px; transition: opacity .5s ease, translate .5s ease }
.letters .is-in > :is(.eyebrow, .lede, .proof, .cta) { opacity: 1; translate: 0 0;
  transition: opacity .9s ease .7s, translate 1.1s cubic-bezier(.16, 1, .3, 1) .7s }
.letters .is-in > .cta { transition-delay: 1.8s }
.letters .hero > .is-dusted.is-dusted { opacity: 1; translate: none; transition: none }   /* its letters carry it */

.dust .dw { display: inline-block; white-space: nowrap; translate: 0 .32em; transition: translate .5s cubic-bezier(.5, 0, .9, .4) var(--do, 0s) }
.dust .dc { opacity: 0; filter: blur(1.4px); transition: opacity .35s ease var(--do, 0s), filter .35s ease var(--do, 0s) }
.dust-in .dust .dw { translate: 0 0; transition: translate .9s cubic-bezier(.2, .8, .2, 1) var(--wl, 0s) }
.dust-in .dust .dc { opacity: 1; filter: none; transition: opacity .75s ease var(--dl, 0s), filter .6s ease var(--dl, 0s) }

.sr { position: absolute; width: 1px; height: 1px; margin: -1px; overflow: hidden; clip-path: inset(50%); white-space: nowrap }

@media (prefers-reduced-motion: reduce) {
  .letters .ch, .letters .hero > * { transform: none !important; opacity: 1 !important; filter: none !important; translate: none !important; transition: none !important }
  .letters .is-in > .h[data-lit] .ch::after { animation: none; display: none }
  .dust .dw, .dust .dc { translate: none !important; opacity: 1 !important; filter: none !important; transition: none !important }
}
```

On a scrolling page, call `show(block, true)` when a section comes into view and `show(block, false)` when it leaves, and the letters drift apart again on the way out. On a resize, wait 160 ms and run the measurements again for blocks that are showing, since lines break in new places.

Rename `.hero`, `.h`, `.lede`, `.proof`, `.eyebrow` and `.cta` to the page's own selectors. The demo has the whole thing in one file: [demo/index.html](demo/index.html).

## Expensive gotchas (symptom first)

- **The light band slides off the letters, or each word gets its own band.** The letters were measured before the webfont arrived, or they do not share one `offsetParent`. `offsetLeft` is relative to the nearest positioned ancestor, so a `position: relative` on the word wrappers gives every word its own origin. Keep the words unpositioned and measure after step 3.
- **The light reads as a shadow passing, not a light.** That was the first try on Chronos: the band painted into the letters with `background-clip: text` and dark shoulders around a white core. On cream letters white barely shows. A glowing copy of the glyph on top of the letter is what reads as light.
- **The paragraph shimmers and reads as noise.** Each letter picked its own random moment inside 0.8 s, with a warm tint and a sideways drift (Chronos c02). Sam: "a little bit too much, too slow... more subtle and more clean and a little bit faster." Time letters by their place along the line and keep the randomness to 0.07 s. The demo's Scattered switch shows the difference.
- **Body text looks badly spaced.** Inline-block letters lose kerning. Fine for a display face at 70 px, visible in 15 px body copy. Keep paragraph letters inline.
- **Positions come back scattered.** `getBoundingClientRect()` includes transforms. Read `offsetLeft` and `offsetTop` for layout.
- **Copy flashes, fades out, then comes back.** The hidden state arrived after the first paint. See step 1.
- **The button's hover goes dead after the entrance.** The entrance's `transition` on the button replaces the button's own hover transition. Put the entrance on a wrapper around the button, or list the hover properties in the same `transition`.
- **The light turns dark letters pale.** A white glyph copy over dark type reads as fading, not light. See "Dark letters on a light page" in step 4.
- **Nothing animates on first load.** The `is-in` class landed in the same frame as the split. Force a reflow and wait two animation frames.
- **A recorded take shows the copy arriving late.** A stepped clock drives the page's JavaScript, but CSS transitions keep running in wall time. Slow the page's animations instead (Chrome DevTools Protocol `Animation.setPlaybackRate`), as `scripts/shoot.mjs` in this repo does.

## Cost

Each letter is an element with a blur filter while it moves. A headline and two short paragraphs (about 200 letters) is what this was built and tuned for, alongside a full WebGL scene. Running it on long body copy has not been measured: hundreds of blurring spans repaint every frame while they animate, so keep it to hero and section copy.

## Verify

- Load at 1440 × 900 and 390 × 844. Letters start scattered, all have set by 2.25 s, the console is clean.
- Mid-sweep, compute every letter's band centre (`--bx - .3em + mask-x + mask-width / 2`). It should match across a line to within a pixel.
- In a paragraph line, letters further left should be further in: the rank correlation of x against opacity mid-pass sits around -0.9. Random timing sits near 0.
- Reduced motion shows the composed still at once, with no light.
- Tab reaches every control with a visible focus ring. A screen reader reads each line once, as plain text.

`node scripts/check-demo.mjs agent-skills/web-design/frozen-letters` runs all of these on the demo (its own checks are in `demo/check.mjs`).
