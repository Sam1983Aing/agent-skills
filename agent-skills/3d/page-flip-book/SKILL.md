---
name: page-flip-book
description: A 3D book in Three.js whose pages turn with the scroll. Each leaf turns as a bent sheet that lifts at the spine, curls over and lands flat, the pages are canvas textures written in a hand (dates, notes, sketches, stamps), and the camera reads one spread at a time. The bend integrates the leaf's angle across its width, so the page keeps its length while the free edge trails the spine. Ships Ferrow's cabin guestbook as modules (the bend rig, the book, the page writer, the scroll reader). Use for a page flip or page turn in WebGL, a 3D book, flipbook, guestbook, journal, sketchbook, recipe book, logbook, catalogue, lookbook or menu whose pages turn on scroll, testimonials written in a book, a "turn the page" transition, paper that curls instead of swinging like a lid, a book lying open on a table in a 3D scene, or "the page bends but the text stretches".
---

# Page-Flip Book

A book lying open on a table, its leaves turned by the scroll. Three.js r180, one `MeshStandardMaterial` per page, canvas 2D for the pages. No model files, no image textures, no shaders of its own, no physics engine. The modules are in [assets/book/](assets/book/): the bend rig ([bend.js](assets/book/bend.js)), the book around it ([book.js](assets/book/book.js)), the pages ([pages.js](assets/book/pages.js)) and the scroll and the camera ([reader.js](assets/book/reader.js)).

Extracted from Ferrow, cabins for wild places, where the testimonials became the guestbook on the Ferrow 50's living-room table. The idea was Sam's own, and of the turn he said: "I really love the transition to the next page." The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the paper itself has to survive a macro close-up (a torn deckle edge, fibres, light through the sheet) or hangs and never turns. That is Meng's `3d-paper-material`, which says outright that a page-turning book needs a bend rig it does not provide. This skill is that rig, and the two combine: its paper on these leaves. For cloth that drapes, use Meng's `3d-cloth-material`. Its rule 1 (integrate folds from an angle, not a height) is where this bend came from. When the camera should leave the book and walk the room afterwards, as Ferrow's did, add Meng's `3d-virtual-tour`. And for flat DOM pages with no 3D scene around them, a CSS `rotateY` flip is cheaper and enough.

## Use it

```js
import { buildBook, drawPages, setTheme, fontsReady, createReader, cameraAt, follow } from './page-flip-book/assets/book/index.js'

// pages: 2 * leaves + 2 items in reading order. Page 0 is glued inside the front board, leaf k carries pages 2k + 1
// (front) and 2k + 2 (back), the last page lies under every leaf. Each item: { side, seed, entry?, draw?(canvas) }.
setTheme({ hand: { family: 'Caveat' }, stamp: { color: '#e0662c' } })   // optional: Ferrow's paper, hand and red are the defaults
await fontsReady()                                                    // the theme's faces, at most 2.5 s
const { canvases } = drawPages(PAGES, 1024, 0.25 / 0.185, reverse)   // reverse(p): the page on the other side of p's leaf
const book = buildBook({ leaves: 4, pages: canvases })
scene.add(book.group)                                                 // spine along z, right page on +x, table at y 0

const reader = createReader({ leaves: 4 })                            // P in screens of scroll, -1 to 0 is the first leaf on load
track.style.height = `${(reader.total + 1) * innerHeight}px`
let P = 0
function frame(dt) {
  P = follow(P, scrollY / innerHeight, dt)                            // any smoothed scroll value works, Lenis or this follow
  const st = reader.stateAt(P)                                        // leaf angles, the segment, reading position, pull back
  book.setAngles(st.thetas)                                           // bends only the leaves whose angle changed
  const c = cameraAt(st, { aspect: innerWidth / innerHeight, top: book.dims.TOP })
  camera.position.set(...c.eye); camera.lookAt(...c.target)
  renderer.render(scene, camera)
}
```

`buildBook` also takes `paperTint`, `cover`, `ribbon` and `headbands` colours. `book` gives `section(k)` (a leaf's vertices in world space, for checks), `restY(k, left)`, `spreadBox()`, `repaint(p, canvas)` (swap a page after a late webfont) and `leaves[k]` with `front`, `back`, `theta` and `profile`. `drawPages` returns `layouts` too: the font size, the line count and how far each note reaches, so a check can prove nothing runs off a page. The built demo is [demo/index.html](demo/index.html), its sources are in [demo/src/](demo/src/).

## The mechanism

Three things make it read as a book being read. Take the first away and it stops being paper.

1. **The leaf is walked, not displaced.** A leaf is a strip of 32 segments from the spine to the free edge. Each segment gets an angle, and the strip is built by walking out from the spine: `z += cos(phi) * ds`, `y += sin(phi) * ds`. Every segment keeps its length, so the leaf keeps its 185 mm whatever shape it takes and the writing on it never stretches. The angle falls off toward the free edge:

   ```
   phi(s) = theta - 0.95 * sin(theta) * s^1.5        s = 0 at the spine, 1 at the free edge
   ```

   The spine leads, the edge trails, the sheet curls over. `sin(theta)` is zero at both ends of the turn, so the leaf leaves flat and lands flat. And `phi` stays strictly between 0 and pi for every `theta` in between, so the height only ever climbs from the spine outward. The leaf can't dip into the pages under it on either side, and no collision test is needed for that.
2. **Every leaf has its own place in a stack.** On the right the next leaf to turn rests on top, on the left the last one turned. Each rests 0.22 mm above the one under it and the turning leaf rises another 0.7 mm at mid-turn, so a leaf always lands on the pile it belongs to and never flickers against its neighbour.
3. **The scroll reads like a reader.** A rest on each spread (0.8 of a screen), a turn of one screen on an ease-in-out cubic, a rest on the next. The camera sits at the table and reads: during a rest its target drifts from the left page to the right one, during a turn it follows the leaf back to the left page of the next spread. On a phone only one page fits, so the drift becomes a pan from page to page.

Test of the idea: swap the guestbook for a catalogue, the cream for glossy white, the table for a desk, and all three still hold. Swap the walk for a height field (`y = A sin(pi s)`) and the page grows by up to 8% mid-turn, the text swims and the edge stops trailing. The demo's Leaf switch shows exactly that.

## Numbers (Ferrow v28-final, and what the demo added)

| Part | Value | Why |
| --- | --- | --- |
| Page | 185 x 250 mm, an 11 mm page block on 3 mm boards, 6 mm overhang | a guestbook a little under A4 open. Real sizes keep the camera and lens numbers real |
| Segments | 32 across the leaf (5.8 mm each), 2 rows along the spine | the bend only varies across the width. 32 keeps the curl smooth at 0.8 m |
| Curl | `phi = theta - 0.95 sin(theta) s^1.5`, each segment's angle taken at its middle | at mid-turn the free edge segment is at 37 degrees while the spine is at 90, and the edge sits 22 degrees behind where a rigid board would be |
| Lift | rest 0.7 mm over the page block, 0.22 mm per leaf in a stack, plus `0.7 mm * sin(theta)` while turning | clears the fixed pages (0.32 mm plus up to 0.26 mm of cockle) and the neighbours. Ferrow's one leaf rested at 0.9 mm and rose the same 0.7 mm |
| Turn on scroll | 1.05 screens per turn after a 0.75 screen rest, measured on Ferrow at 1728 x 992 (1,038 px and 741 px of a 4,943 px track). Demo: 0.8 rest, 1.0 turn, 1.0 pull back, 0.4 end | about one flick of the wheel per page |
| Turn easing | ease-in-out cubic over the turn window | the leaf peels off slowly, swings, settles |
| Scroll weight | Lenis, lerp 0.085, wheel 0.9 (Ferrow's), and a 0.08 s follow on top. Without Lenis, `follow` alone at about 0.16 s | the page takes the scroll's weight. The reader only needs a smoothed scroll value, from anywhere |
| First leaf (demo) | turns by itself 0.5 s after the first frame, over 1.8 s | the page shows its one trick before anyone scrolls. Ferrow's book sat mid-page and needed none |
| Camera | 35 degrees down, 30 degree lens. Ferrow sat 0.83 m from the page at 1728 x 992 (eye 0.475 m up, 0.68 m back), leaned in 8 cm and went to 29 degrees | someone sat at the table, reading |
| Framing (demo) | the distance fits 0.9 m of width and 0.44 m of height at the target, the spread shifted 5% left and 7.5% down. Phone: 0.235 m (one page), the reading pan 92.5 mm (a page's centre) instead of 22 mm | the heading and the panel stay clear, and the standing leaf (165 mm tall at mid-turn) stays in frame |
| Pages | canvas 1024 x 1384 (768 on phones), paper `#f0e9d6` under a `#f3ede0` material tint, roughness 0.92 | a shade under white, so warm light warms the page instead of burning it out |
| Hand | Edu SA Beginner 500 at 76 px, leading 107, margins 111 and 96, first line at 343, the date at 190 in 0.66 of the size, the signature 1.15 of the size, flush right | Ferrow's pencil hand. A note shrinks 2 px at a time until it ends 310 px above the foot |
| Ink | each letter alone: baseline wander `1.8 sin(7u) + 0.8 sin(19u)` px, a tilt up to 1 degree, about 2% scale jitter, pressure alpha 0.86 to 0.98 | Sam on the pages: "the writing feels too perfect, too clean". Letter by letter fixed it |
| Show-through | the other side's writing, mirrored, at 7% multiply | thin paper. Nobody notices it until it is gone |
| Light (demo) | a warm spot of 9 at 1.6 m, 0.5 rad cone, penumbra 0.9, a 2048 shadow at 0.72 intensity, ACES at 1.15 | Ferrow's evening interior: one lamp, a pool on the table, the room falling off into the dark |

## Build it (how the modules are made, to change them)

### 1. One leaf, two faces ([bend.js](assets/book/bend.js))

```js
export function leafGeometry(height, back = false) {
  const pos = new Float32Array((NS + 1) * 2 * 3), uv = [], idx = []
  for (let j = 0; j < 2; j++) for (let i = 0; i <= NS; i++) uv.push(back ? 1 - i / NS : i / NS, j)
  for (let i = 0; i < NS; i++) {
    const a = i, b = i + 1, c = i + NS + 1, d = c + 1
    if (back) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c)   // the front looks up while the leaf lies on the right
  }
  // ...position (filled by bendLeaf), uv, index
}
```

The front and the back share every position but are wound opposite ways, and the back's `u` runs the other way. `FrontSide` culling then shows the right face from either side, and each page reads the right way round once it lands. No `DoubleSide`, no z-fighting between the two.

### 2. The bend

```js
let z = 0, y = 0
for (let i = 0; i <= NS; i++) {
  out[2 * i] = z; out[2 * i + 1] = y
  if (i === NS) break
  const s = (i + 0.5) / NS, phi = theta - 0.95 * Math.sin(theta) * Math.pow(s, 1.5)
  z += Math.cos(phi) * ds; y += Math.sin(phi) * ds
}
```

`bendLeaf(geos, theta, width, base)` writes this profile into both rows of both faces at `y = base + 0.0007 sin(theta) + profile`, then calls `computeVertexNormals()`. It costs 0.02 ms a leaf, and `setAngles` only bends leaves whose angle changed.

Tune it with the two numbers. The lag (0.95) is how far the edge can fall behind: 0.6 reads as card, 1.2 as tissue. The power (1.5) says where the curl lives: 1 spreads it evenly, 2.5 keeps the leaf flat near the spine and curls only the outer third.

### 3. The stacks ([book.js](assets/book/book.js))

```js
const restY = (k, left) => TOP + STACK.rest + (left ? k : leaves - 1 - k) * STACK.gap   // 0.7 mm and 0.22 mm
const base = restY(k, false) + (restY(k, true) - restY(k, false)) * (theta / Math.PI)
```

Leaf k climbs from its slot on the right to its slot on the left as it turns. Scroll forward and each one lands on top of the last. Scroll back and it lifts off the top of the left pile and lands on top of the right. The pages glued to the boards are fixed meshes under both stacks.

### 4. The pages ([pages.js](assets/book/pages.js))

`paperCanvas` lays the sheet: 70 formation clouds, 2,600 fibres, a speckle tile, a 150 px gutter shadow on the spine side, toasted edges, eight faint rules and thumb wear at the outer foot. `writeEntry` writes a note:

```js
function arrange() {
  c.font = face(size)
  const gap = advances(c, ' '), lines = []; let line = [], used = 0
  for (const word of words) {
    const wide = advances(c, word)                          // the sum of its letters, since each is drawn alone
    if (line.length && used + wide > width - 10) { lines.push(line); line = []; used = 0 }
    line.push({ word, wide }); used += wide + gap
  }
  if (line.length) lines.push(line)
  return lines
}
let lines = arrange()
while (firstY + (lines.length - 1) * leading > H - 310 && size > 60) { size -= 2; leading -= 2; lines = arrange() }
```

Then every letter is drawn on its own with its wander, tilt and pressure. Measure a word as the sum of its letters, not with `measureText(word)`, because the letters are drawn one at a time and lose the font's kerning. `writeEntry` also does Ferrow's two human touches: a word struck out and written again (`cross: { word: 'three.', was: 'two' }`) and a word added above the line with a caret (`insert: 'even'`). `sketch` (a cabin, firs, a jetty, a long table), `stamp` (a red rubber stamp with uneven ink) and `bookplate` (printed labels in a thin red frame) fill the rest.

`drawPages` draws every page's ink on its own layer first, then lays each sheet with its own ink and its reverse's ink mirrored at 7%. Wait for the hand's webfont before drawing (`fontsReady`, at most 2.5 s). If it arrives later, draw again and `repaint`.

Everything that makes the pages Ferrow's is in one theme, `FERROW` in pages.js: the paper colour, the fibres, the gutter shade, the toasting, the thumb wear and the cup ring (as `[r, g, b]`, since they are drawn at several strengths), the rules, the hand (face, weight, fallback, size, leading, margins, first line, date line, smallest size, foot, default ink), the printed face for the bookplate and the stamps, the bookplate's inks and the stamp's colour, strength and scale. `setTheme(over)` merges over it one level deep, so `setTheme({ hand: { family: 'Caveat', size: 84 } })` keeps the rest of the hand. `drawPages(items, W, ratio, reverse, theme)` does the same for one book. Set the theme before `fontsReady`, which loads the theme's faces. A new hand usually needs its own size and leading: Caveat runs smaller than Edu SA Beginner at the same pixel size.

### 5. Scroll to leaves ([reader.js](assets/book/reader.js))

```js
for (const s of turns) {
  const t = (P - s.from) / (s.to - s.from)
  thetas[s.leaf] = snap ? (t >= 0.5 ? Math.PI : 0) : Math.PI * io(t)      // snap: reduced motion
}
```

`P` is the scroll in screens, smoothed by anything: Lenis, or with no library at all the exponential follow the module exports:

```js
export function follow(P, goal, dt, tau = 0.12) {
  const next = P + (goal - P) * (1 - Math.exp(-dt / tau))   // closes 63% of the gap every tau seconds, whatever the frame rate
  return Math.abs(goal - next) < 1e-4 ? goal : next
}
P = follow(P, scrollY / innerHeight, dt, 0.16)               // about the weight of Lenis at lerp 0.085
```

The segments run rest, turn, rest, turn and so on, then a pull back and an end hold. The first leaf's turn sits at -1 to 0, outside the scroll, and plays by itself on load, so the top of the page already shows the first real spread. `scrollFor(k, t)` gives the scroll position of any point of any turn, which is what checks, recordings and a "next page" button need.

### 6. The camera

`cameraAt(state, { aspect, top, zoom, shift })` puts the target on the page surface at `read * pan` across the spread and the eye 35 degrees up, at the distance that fits `fitW` across and `fitH` up the screen. It leans in 3.5% at the middle of a rest and back 3.5% mid-turn. The pull back raises it to 58 degrees and frames 1.3 m of table. The lens shift (`setViewOffset`) moves the book clear of the copy without turning the camera.

`zoom` and `shift` leave room for the page's own UI, and `fitClear` works them out from a list of rectangles to keep clear:

```js
const KEEP_CLEAR = ['.panel', '.head', '.where']   // the heading, the label, the controls: anything that sits beside the book
function refit() {   // on load and on every resize
  const rects = KEEP_CLEAR.map((s) => document.querySelector(s).getBoundingClientRect()).filter((r) => r.width < innerWidth * 0.6)
  const poses = [rest.from + 0.02, (rest.from + rest.to) / 2, rest.to - 0.02, (turn.from + turn.to) / 2].map((P) => reader.stateAt(P))
  fit = fitClear({ project: (st, f) => { place(st, f); return corners.map(toScreen) }, poses, rects, width: innerWidth })
}
```

It projects the open book's corners from both ends of a rest and from mid-turn, and while the book overlaps any rectangle (with 16 px to spare) it steps back 3% and moves the lens shift away from that rectangle's side. Leave out bars that run across a phone: there the phone framing places the book. In the demo nothing changes at 1440 x 900, and at 1024 x 700, where the panel is tall for the screen, the book gets smaller and moves left until it clears.

### 7. Light and shadow

Only a leaf between the stacks casts a shadow (`castShadow` is set in `setAngles`). Flat leaves, pages and the table receive. Two coincident faces casting onto themselves is shadow acne waiting to happen, and a flat leaf's shadow lands under itself anyway. Keep `receiveShadow` on for good: changing it swaps the shader program, a hitch the first time each leaf does it.

### 8. Reduced motion

No autoplay, no curl, no drift. The book opens on the first guests, the camera holds still and the scroll cuts from spread to spread at the middle of each turn (`stateAt(P, true)`). Every note is on the page as plain text too, since the canvases are `aria-hidden`.

## Adapt it

**A product catalogue or lookbook** (12 leaves of photographs): give `drawPages` items a `draw(cv)` that lays an image with `drawImage` and a caption, and leave `entry` out. Raise the paper tint to `#ffffff` and drop roughness to 0.6 for coated stock, and stiffen the curl (lag 0.7, power 1.2), since glossy paper bends less. Shorten the rest to 0.5 screens: people look at photographs faster than they read. Past about eight leaves, draw pages on demand (the spread on screen and the next one) instead of all at load, because each 1024 px page is about 7.5 MB of GPU memory with mipmaps.

**A restaurant's recipe book or a menu** (phones first): keep the phone framing, one page at a time with the pan from page to page, and make it the default on wide screens too if the type is small. Set recipes with `writeEntry` in the page's printed face instead of a hand: `setTheme({ hand: { family: 'Source Serif 4', weight: 400, size: 58, leading: 84 } })`, and the per-letter wander will read as a slightly uneven print run, which suits a menu. The lift and the stacks stay as they are.

**A sketchbook in landscape for a portfolio** (pages 297 x 210 mm, the spine along the short side): pass `dims: { PW: 0.297, PH: 0.21, ... }` and a canvas ratio of `0.21 / 0.297`. A wider leaf curls more for the same lag, so drop it to 0.8. Raise the camera to 40 degrees and fit 1.1 m, because the open book is 0.6 m across.

**A ship's logbook, a field journal, a hotel's visitor book:** the demo as it is, with new `PAGES`. Keep one hand and change the ink per entry, the way the demo does.

## Expensive gotchas (symptom first)

- **The pages are blank, or show the back of the leaf mirrored.** The triangles are wound the wrong way, so the face you see is the back. Ferrow's first build did exactly this. Wind the front `a, b, c` with `b` along the width and `c` along the spine, so its normal points up while it lies on the right, and the back the other way.
- **The text swims and stretches while the page turns.** The bend moves vertices up (a height field) instead of walking an angle. Arc length grows with the slope squared, about 8% for a 3.5 cm bow. The Hinge and bulge switch shows it.
- **The leaf swings like a lid.** One angle for the whole leaf. Add the lag term. The free edge has to fall behind the spine.
- **The turning leaf cuts through the page under it.** With this formula `phi` never leaves (0, pi), so the cut can only come from the leaf's base height. Give every leaf its slot (step 3).
- **Two flat leaves flicker where they overlap.** They rest at the same height, or the gap is under the depth buffer's precision. 0.22 mm is fine with the near plane at 0.02 m. A near plane of 0.001 brings the flicker back.
- **A leaf lands under the one turned before it.** One rest height for every leaf. The top of the left pile has to be the last leaf turned.
- **The first spread is written in a fallback face for half a second.** The canvases were drawn before the webfont arrived. Await `document.fonts.load` with the real size and weight (at most 2.5 s), and redraw and `repaint` if it lands later. Ferrow printed a local hand first and re-inked the same textures.
- **The writing looks typed.** It was drawn with `fillText` a word at a time. Draw letter by letter with a little wander, tilt and pressure, and measure words as the sum of their letters, or the letters overlap.
- **A longer name or another language runs off the page.** Wrap at `width - 10` and shrink until the last line clears the foot. `layouts` reports `maxRight` and `foot` for every page, and the demo's check reads them.
- **The text is soft, or smears toward the far side of a page.** The book is always seen at an angle. The page textures need mipmaps and `anisotropy` 8.
- **The page under a turning leaf goes muddy grey.** The leaf's shadow is the only light there is. Lift it with the room (`shadow.intensity` 0.72 in r180, or a stronger hemisphere fill) and keep the shadow. It is half of what sells the curl.
- **Shadow acne on the pages.** Every leaf casts. Only the one between the stacks should.
- **The panel or the copy covers a page on a short laptop.** Fixed framing numbers only hold at the size they were tuned at. Measure the UI's rectangles on resize and fit the open book around them, from every pose the camera takes (step 6).
- **The spread drops down the screen at every turn.** The camera's target follows the turning leaf up into the air. Keep the target on the page surface and let it follow the leaf across, not up. In the transfer test the agent without this skill lifted its target to 0.55 of the leaf's height, and its target left the open book at every turn.
- **The pages come out in Ferrow's cream and red on someone else's page.** The colours were edited in the module. Pass a theme instead (step 4), and the book's own colours to `buildBook`.
- **The page jumps when the autoplay ends.** The intro hands over to wherever the scroll already is. Follow the goal with a short exponential (0.08 s), so a visitor who scrolled during the intro sees the book catch up instead of jump.
- **Scripted or recorded scroll targets land on the wrong spread.** On Ferrow the guestbook grew the page by about 3,400 px only once it mounted, so positions read before that were wrong. Read them from `reader.scrollFor` after the track has its height.
- **A thin line over the pages under depth of field or contact shadows.** On Ferrow the book was left out of the depth pass, so the runner's hem under it was shaded over the pages and the blur took the table's depth for the book's. Put the book in whatever depth pass your post effects read.
- **The fixed pages render with no texture.** On Ferrow a comment at the end of a one-line statement swallowed the `uv.push` after it. One statement per line in geometry code.

## Cost

Measured in headless Chrome on an M-series Mac, the demo at 1440 x 900 (device ratio 1) and 390 x 844 (ratio 2):

| | |
| --- | --- |
| Draw calls | 23 on desktop, 18 on the phone, with the turning leaf's shadow redrawn every frame |
| Triangles | 2,900 for the whole scene. A leaf is 64 a face |
| Programs | 11 |
| Pages | ten canvases drawn in 88 ms at 1024 px, 73 ms at 768 px. Then about 75 MB of GPU memory with mipmaps at 1024 px (42 MB at 768), and the canvases again in main memory |
| Bend | 0.02 ms per leaf, only for leaves whose angle changed |
| Frame | about 2.5 ms rendered and finished on the GPU at 1440 x 900 |

The pages are the cost, not the geometry. Not measured: real phones, Safari, Firefox, and a book with dozens of leaves.

## Where it stands

Checked in headless Chrome at 1440 x 900 and 390 x 844 and with reduced motion. Touch scrolling was not tested, only wheel events and scroll positions. On Ferrow one leaf turned. The demo turns four with the same rig, one on load and three on the scroll. The leaves have no thickness of their own: they are sheets resting on solid page blocks, which reads right down to about 0.3 m. Closer than that, give each leaf a 0.1 mm edge strip.

## Verify

`node scripts/check-demo.mjs agent-skills/3d/page-flip-book` runs all of these on the demo at both sizes and with reduced motion (its own checks are in [demo/check.mjs](demo/check.mjs)). Every number is read off the leaves' own vertices in world space:

- The first leaf is flat at 0.15 s, mid-turn about a second in, flat on the left by 3.2 s.
- Through a whole turn the leaf's arc length stays within 1% of the page width (it measures 0.000%), and no vertex goes below the spine.
- At mid-turn the spine segment is at the leaf's angle (90 degrees), the free edge segment at 37, and the spine-to-edge chord 22 degrees behind where a rigid board would be.
- A turned leaf lands with every vertex at the same height, on the left, 0.22 mm above the leaf turned before it.
- Scrolled to mid-turn, past it, back to mid-turn and back to the start, the leaf reads 90, 180, 90 and 0 degrees, and the leaves either side never move. Wheel events do the same through Lenis.
- At every rest and turn the camera's target is on the open book, on the left page as a rest begins and on the right page as it ends, and the spread shown is that rest's spread.
- The rigid board keeps its width and never trails. The hinge and bulge never trails either, and grows to 200.4 mm (8.3% too long).
- Every note fits its page, and on a wide screen the open book stays clear of the heading and the panel.
