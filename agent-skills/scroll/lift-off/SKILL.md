---
name: lift-off
description: Lift a section off the next one, which waits pinned behind it. The current section scrolls away like a sheet of paper with a shadow on its lower edge and uncovers the next section already in place, whose pinned scroll run only starts once it is uncovered. The next section is pulled up a screen under the current one with a negative margin, and its progress, its title entrance, its nav link and its nav mark all count from the end of that screen. CSS position sticky and a few lines of JavaScript, no GSAP, no Lenis. Use for "the next section fixed behind it and this one just scrolls away", the hero overlay in reverse, a reverse overlay between sections, a section that lifts, peels or slides away to reveal the next, a curtain or reveal transition on scroll, uncovering a pinned or sticky section, stacked sections, a story section leaving a pinned product, menu or project run, or nav links that should land after a reveal.
---

# Lift-Off

The current section scrolls away and uncovers the next one, already pinned in place behind it. Vanilla JavaScript, CSS `position: sticky` and one negative margin. No GSAP, no ScrollTrigger, no Lenis, no canvas.

Extracted from Ferrow, cabins for wild places, where About ("Every cabin, drawn, built and run by us") lifts off the pinned cabins run. Sam asked for it as "the transition from the hero, but in reverse": the page already slid up over the hero with a shadow on its top edge. The full story is in [SOURCE.md](SOURCE.md).

**Reach for something else when:**
- the next section should slide **over** the one before it. That is the forward direction, three CSS lines (see "The forward direction" below), or the sticky card stack in `cinematic-scroll-storytelling` (Meng To's repo).
- a footer at the very end is revealed under the page. A `position: fixed` footer and a bottom margin on the page do it, and since nothing scrolls after it there is no progress to offset and no link to land. This skill is for a section in the middle of the page that has a pinned run of its own.
- the picture inside a pinned run changes: `drawn-photo-change` in this repo, from the same Ferrow run.
- fast scrollers fly through the reveal and its title: add `scroll-rests` (this repo, needs Lenis) with a rest at the end of the lead.
- scenes should advance sideways on one fixed stage: `horizontal-scroll-scenes` (Meng's repo).

## The mechanism

**The next section's pinned run starts a screen early, pulled up under the current section by a negative margin of one screen, and everything that belongs to the run counts from the end of that screen instead of from the run's top.**

That one offset (the lead) does all of it:

- **Already in place.** `margin-top: -lead` on the next section. Its sticky stage pins the moment the current section's lower edge reaches the bottom of the screen, so through the current section's last screen the stage sits still behind it. The track gets the lead added to its height, so the run keeps its length.
- **On top, opaque, one shadow.** The current section sits above (`z-index: 2`) on its own paper, edge to edge, with a shadow on its lower edge only.
- **Progress waits.** `p = (-top - lead) / (height - vh - lead)`. Zero through the whole lead, so the run's first step plays where the visitor can see it.
- **A shade clears.** A dark layer on the stage goes from 0.55 to 0 on a smoothstep of the reveal, so the stage reads as being uncovered, not as sitting there all along.
- **The title waits.** The current section's lower edge is at `top + lead` on the screen. The title plays the frame that edge passes 45% of the way down it, and arms again (hidden) when the edge comes back over it.
- **Links land after the reveal.** A link to the section scrolls to where its stage pins, plus the lead. The nav mark counts the section from its top plus the lead.

Swap About for a kitchen's story and the cabins for a menu, a product or a collection, and the sentence still holds. Take the lead out of the progress and the run plays its first step under the section that covers it: on Ferrow the 50 would already be on screen when About had gone, and nobody would have seen the 30.

## Numbers (Ferrow, frozen 4 December 2026)

Measured on the frozen page at 1440 × 900 unless it says otherwise.

| Part | Value | Why |
| --- | --- | --- |
| Lead | one screen: 100vh in the CSS, `innerHeight` in the script (900 px) | The stage pins when the edge is at `lead` from the top. Any less and the stage scrolls into view behind the edge before it stops |
| Pull-up | `margin-top: -100vh` on the run, its track 320vh → 420vh | The run keeps its 120vh. The 30 still rests where it did |
| The run | 120vh: 420 minus the lead, the stage's own screen and a 100vh hold for the walk that follows | Unchanged by the lift |
| Run steps | `k = ss(.18, .42, p) + ss(.58, .82, p)`, the cabins rest at p 0.08, 0.5, 0.92 | Ferrow's three stops with a hold at each |
| Leaving section | 1575 px (1.75 screens). At least one screen, always | Shorter, and the next section shows under it before it starts to leave |
| Paper | a `::before` 100vw wide behind the section, the page's paper and its 3 px tooth | About is a centred column. Its own box would leave the run showing at the sides |
| Shadow | `0 40px 80px rgba(0, 0, 0, .35)` with `clip-path: inset(0 0 -240px 0)` | The page's top edge over the hero casts `0 -40px 80px` at .35. The lift is the same shadow, mirrored. The clip keeps it off the top and the sides |
| Stacking | the leaving section `z-index: 2`, the stage sticky with its own stacking context | The shade inside the stage (`z-index: 9` on Ferrow) must stay under About |
| Shade | `#0d0c0b` at `0.55 × (1 − smoothstep(0, 1, reveal))` | Measured: 0.55, 0.535, 0.464, 0.275, 0.086, 0.015, 0 at reveal 0, 0.1, 0.25, 0.5, 0.75, 0.9, 1 |
| Title trigger | About's edge above `title.top + 0.45 × title.height` | Most of the title is uncovered, so the entrance is seen whole. Ferrow's head (top at 311 px) played between the edge at 450 and 225 |
| Title entrance | Ferrow's Ink set: each word 640 ms `cubic-bezier(.2, .9, .25, 1)`, 90 ms apart (150 ms after a key word), the rule 900 ms `cubic-bezier(.65, 0, .35, 1)` 420 ms after the last word | About 2.1 s, done before the run's first step is a third of a screen away |
| Link | lands at the stage's pin plus `data-lead` | Measured: the Cabins link stopped at 8424, About's bottom, to the pixel |
| Room | the reveal has a whole screen of scroll to itself, apart from the run's steps | Ferrow journal r22: "A transition needs scroll room, not only a good look" |
| Phones | Ferrow: lead 0 under 761 px, its cabins column doesn't pin there | The demo keeps the lift on phones (see the gotchas for the address bar) |

## Build it

### 1. Markup

```html
<section id="about">…</section>              <!-- leaves, at least one screen tall -->
<section id="cabins">                         <!-- waits -->
  <div class="track">                          <!-- the run's scroll length -->
    <div class="stage">                        <!-- sticky, one screen -->
      …                                        <!-- title, content -->
      <i class="shade" aria-hidden="true"></i>
    </div>
  </div>
</section>
```

### 2. CSS

```css
:root { --lead: 0px; --run: 120vh }            /* --lead comes from the script, in px */
#about { position: relative; z-index: 0; min-height: 100vh }
#about::before { content: ""; position: absolute; z-index: -1; top: 0; bottom: 0; left: 50%; width: 100vw; transform: translateX(-50%);
  pointer-events: none; background: var(--paper) }
.track { position: relative; height: calc(var(--lead) + var(--run) + 100vh) }
.stage { position: sticky; top: 0; z-index: 0; height: 100vh; height: 100dvh; overflow: hidden }
.shade { position: absolute; inset: 0; z-index: 6; pointer-events: none; background: #0d0c0b; opacity: 0 }

/* the lift: added from a script, so with JavaScript off the sections simply follow each other */
.lift #about { z-index: 2 }
.lift #about::before { box-shadow: 0 40px 80px rgba(0, 0, 0, .35); clip-path: inset(0 0 -240px 0) }
.lift #cabins { margin-top: calc(-1 * var(--lead)) }
```

Put the negative margin on the section itself. On Ferrow it sat on the track and collapsed through the section's top, which does the same thing less visibly. Either way the section's box now starts a screen before anyone sees it, so anything that reads that box (a nav mark, a link) has to add the lead back (step 6).

### 3. The lead, from the script

```js
let lead = 0, leadW = 0, leadH = 0
function measureLead(force) {
  const w = innerWidth, h = innerHeight
  // a phone's address bar changes innerHeight by 50 to 120 px as it hides: keep the lead through that
  if (force || !lead || w !== leadW || Math.abs(h - leadH) > 150) { lead = h; leadW = w; leadH = h }
  document.documentElement.style.setProperty('--lead', lead + 'px')
  stage.dataset.lead = String(lead)            // for the links, step 6
  document.documentElement.classList.add('lift')
}
addEventListener('resize', () => { measureLead(); update() })
```

One number in px for both sides. With `100vh` in the CSS and `innerHeight` in the script they agree on a desktop and drift apart on a phone.

### 4. Every scroll frame

```js
const SHADE = .55, OPEN = .45
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
let wasOpen = false
function update() {
  const vh = innerHeight, t = track.getBoundingClientRect(), hr = title.getBoundingClientRect()   // reads first
  const p = Math.min(1, Math.max(0, (-t.top - lead) / Math.max(1, t.height - vh - lead)))      // waits out the lead
  const reveal = lead ? Math.min(1, Math.max(0, -t.top / lead)) : 1                           // 0 covered, 1 gone
  const edge = t.top + lead                                                                    // About's lower edge on screen
  const open = edge < hr.top + hr.height * OPEN
  shade.style.opacity = (SHADE * (1 - ss(0, 1, reveal))).toFixed(3)
  if (open && !wasOpen) playTitle()
  else if (!open && wasOpen) armTitle()                                                        // covered again: ready for the next reveal
  wasOpen = open
  drawRun(p)                                                                                   // the run's own steps, from p
}
addEventListener('scroll', () => requestAnimationFrame(update), { passive: true })
```

`edge` needs no measurement of About: the run's top plus the lead is About's bottom, by construction.

### 5. The title: armed while covered, played once uncovered

```js
let anims = []
function armTitle() {
  anims.forEach(a => a.cancel())
  let d = 80
  anims = words.map(w => { const a = w.animate([{ opacity: 0, transform: 'translateY(-.3em) scale(1.06)' }, { opacity: 1, offset: .4 }, { opacity: 1, transform: 'none' }],
    { delay: d, duration: 640, easing: 'cubic-bezier(.2, .9, .25, 1)', fill: 'both' }); d += w.classList.contains('key') ? 150 : 90; return a })
  anims.push(rule.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { delay: d + 420, duration: 900, easing: 'cubic-bezier(.65, 0, .35, 1)', fill: 'both' }))
  anims.forEach(a => a.pause())                // paused at 0 with fill both: the first keyframe holds, the words wait hidden
}
function playTitle() { anims.forEach(a => a.play()) }
armTitle()                                     // hidden from the start, it is under About
```

Any entrance works. What matters is who starts it: the edge, never an IntersectionObserver.

### 6. Links, the nav mark and focus

```js
// a link lands where the stage pins, plus its lead: the section as it was composed, the leaving one gone
function landY(sec) {
  const st = sec.querySelector('.stage')
  if (!st) return Math.round(sec.getBoundingClientRect().top + scrollY)
  const pos = st.style.position; st.style.position = 'relative'    // back in the flow: reads the same from above or below
  const y = st.getBoundingClientRect().top + scrollY
  st.style.position = pos
  return Math.round(y + (+st.dataset.lead || 0))
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href^="#"]'), sec = a && document.getElementById(a.hash.slice(1)); if (!sec) return
  e.preventDefault(); scrollTo({ top: landY(sec), behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
})

// the nav mark: a section counts from where it is uncovered, its top plus its lead
sections.forEach((s, i) => { const r = s.getBoundingClientRect(), from = r.top + (s === cabins ? lead : 0); if (from < vh * .4 && r.bottom > vh * .4) active = i })

// a control in the run reached with Tab while About covers it: bring the section out first
cabins.addEventListener('focusin', () => { if (lead && revealNow() < 1) requestAnimationFrame(() => scrollTo({ top: landY(cabins), behavior: 'smooth' })) })
```

The demo has all of it in one file, with the autoplay, X-ray and the old way behind a switch: [demo/index.html](demo/index.html).

### The forward direction (the hero overlay)

What Sam was reversing. On Ferrow the hero is a fixed canvas and the page slides up over it:

```css
#gl { position: fixed; inset: 0 }                                    /* the hero stays */
#page { position: relative; z-index: 4; background: var(--paper); box-shadow: 0 -40px 80px rgba(0, 0, 0, .35) }
```

Forward, the thing that waits comes first in the flow, so fixing it costs nothing and nothing has to be offset. In reverse the thing that waits comes after, so it has to be pinned before the flow reaches it. That is the negative margin, and it is why everything that counts from its top is a screen early until you add the lead back.

## Adapting it to another page

What stays: the lead of one screen, the pull-up, the progress offset, the edge as the trigger, the link and the mark. What changes is what is underneath and the shade.

- **A restaurant.** The kitchen's story on paper lifts off a pinned menu run (starters, mains, desserts as three steps). The menu's title plays on the reveal, the dishes step through only after it, and the "Menu" link lands with the story gone. If the menu sits on paper too, the shadow does the work: make the shade the paper colour at 0.5 instead of near black, or drop it.
- **A product launch with a scroll story.** An intro section lifts off a pinned frame sequence or a 3D model. The frame index must come from `p`, so frame 0 is what gets uncovered. A canvas stage is on screen below the edge from the first pixel of the lead, so it starts drawing a screen earlier than it did before the lift. Warm it first (Ferrow drew its walk once behind the loader after an 876 ms first-draw hitch).
- **A studio portfolio.** A studio intro lifts off a pinned project index whose projects wipe in one by one. Links to each project land at the pin plus the lead plus that project's share of the run, the way the demo's 30 / 50 / 80 buttons do with `STOP`.

## Expensive gotchas (symptom first)

- **When the section is uncovered, its run is already on the second step.** The progress still counts from the run's top. Subtract the lead in the numerator and the denominator.
- **The title has already finished when it comes out from under the section.** It was started by an IntersectionObserver, which reports it in view while it is covered (occlusion is not visibility). That was Ferrow's first version (journal r26). Start it from the edge, arm it again when covered.
- **The section's link stops with the leaving section still covering the screen.** The link lands where the stage pins, which is now a screen before the section shows. Add the lead (`data-lead`).
- **The nav marks the next section while the current one still fills the screen.** The next section's box starts a screen early. Count it from its top plus the lead. Ferrow still does this: measured, it marks Cabins at reveal 0.1, with About covering 90% of the screen.
- **Tab puts the focus ring under the leaving section.** The control is inside the viewport (the stage is pinned there), so the browser sees no reason to scroll. Ferrow still does this: measured, a cabins tab focused at top 410 px with About's edge at 540 and no scroll. Guard it in `focusin`, a frame later, or the browser's own scroll-into-view cancels the smooth scroll.
- **The shade sits over the leaving section, or its text vanishes behind the run.** The stage is not a stacking context and the shade's z-index competes with the section's. Sticky elements form one in current browsers. Say `z-index: 0` anyway.
- **The run shows at the sides of the leaving section, or a dark band glows above it.** The section is a centred column with its own background, or its shadow isn't clipped. Paint the paper on a 100vw `::before` and clip the shadow to the lower edge.
- **The next section peeks out under the current one before it leaves.** The leaving section is shorter than a screen. `min-height: 100vh`.
- **The run slides up a little, then stops.** The lead is shorter than the screen it pins on, often `100vh` in the CSS against a smaller `innerHeight` on a phone. Write the lead in px from the script.
- **On a phone the run jumps by the address bar's height mid-scroll.** The lead followed every resize. Keep it unless the width changes or the height moves more than 150 px.
- **The run is a screen shorter than before.** It was pulled up without adding the lead to its track.
- **Under reduced motion the reveal is gone too.** Don't drop the lift. It is the visitor's own scroll, nothing moves on its own. Drop the title's entrance and any autoplay.

## Cost

Measured on the demo at 1440 × 900: the work of one scroll frame takes under 0.1 ms (median and 95th percentile), 1.1 ms at worst, which is the layout the first rect read forces right after a scroll. Four rect reads, then opacity and transform writes, no layout writes. The screen of negative margin costs nothing. What can cost is the stage itself: it is on screen a screen earlier than before.

## Verify

- Through the lead, the stage's rect stays at its sticky top (0.0 px measured at every sample) while the leaving section's lower edge travels from `vh` to 0, and hit-testing finds the leaving section above the edge and the run below it.
- `p` is exactly 0 at every sample of the lead and 0.083 a tenth of a screen after it (a 1.2-screen run).
- The shade reads 0.55, 0.464, 0.275, 0.086, 0 at reveal 0, 0.25, 0.5, 0.75, 1.
- The title is hidden while covered and starts the step the edge passes 45% of it (measured: edge 342 against a line at 343, a step before 354), then settles about 2 s later.
- The section's link lands at the pin plus the lead, to the pixel, with `p` at 0. The nav marks the leaving section at half the reveal and the next one at 0.7.
- Backwards, the stage stays pinned, the shade returns to 0.275 at half, and the title arms and plays again.
- Tab into the run while it is covered scrolls to the end of the reveal.
- The old way (sections one after another) has the stage follow the leaving section up, no shade.

`node scripts/check-demo.mjs agent-skills/scroll/lift-off` runs all of this on the demo at desktop and phone sizes (its own checks are in `demo/check.mjs`).
