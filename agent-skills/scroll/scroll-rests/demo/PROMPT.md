# Scroll Rests demo prompts

## Minimal prompt

```text
Use $scroll-rests so a fast scroll down rests on each item of the pinned collection until its story has come in.
```

## Recreate the demo

Use `$scroll-rests` to build **Scroll Rests** as one HTML file, with Lenis 1.3.27 bundled in and no other library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A dark, warm luxury page for a hand-wound skeleton watch, Chronos. Near-black `#0a0605` with an ember pool of light behind the product, faint marble veins and fine grain. Marcellus for display, Manrope for text, DM Mono for labels. The Chronos mark and wordmark top left, a Reserve button top right.
- The first screen says what to do: "Scroll fast." in Marcellus with "fast." in the accent `#e39a5c`, a short line on what the collection will do, and a small scroll cue. A large watch dial drawn in CSS sits on the right in the first edition's colours.
- The page is about four screens of scroll with one 110 vh hold for the collection, "06 · The collection", "Four editions.". Four rests inside it, 1 vh in, a third, two thirds and 1 vh before the end. At each one the dial wipes across to the next edition (Midnight, black titanium and rose gold. Glacier, platinum and ice blue. Verde, forest green ceramic and pale gold. Sable, sand ceramic and rose gold) and that edition's story comes in line by line, with its name under it.
- A fast scroll down is caught 10 vh before each rest, glided onto it in 0.55 s and held until the story has been on screen 1.5 s (1.9 s on the first), then let go. Each rest holds once per visit. Scrolling back up never stops. The closing screen, "07 · Reserve", "One of eighty-eight.", invites a fast scroll back up.
- A panel at the bottom names the technique and its stack and holds the controls: Rests On or Off (the first try, where a fast wheel blows through and the stories never come in), Replay (back to the top), Slow motion (everything four times slower, the rests included) and X-ray (the rests as lines that scroll up to a scroll position line, the catch zones, a readout with the hold timer, the wheel input swallowed during the hold, the speed and its trace, and Lenis's state). One line of notes says what the current mode does.
- Reserve jumps to the closing screen and glides past every rest without stopping.

### Implementation contract

- Lenis with `duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false`, driven from one requestAnimationFrame loop. The rests run in the same frame, after `lenis.raf()` and after the page has decided which story is on.
- The hold is `lenis.scrollTo(rest, { duration: .55, lock: true, force: true })` then `lenis.stop()` in its `onComplete`, and `lenis.start()` to let go. Lenis's stopped rule (`overflow: clip`) is in the page's CSS.
- The clock starts when the story is the one on screen, never at the catch, with a 4.2 s cap.
- Only `isScrolling === 'smooth'` with `direction === 1` is caught. Touch and keys stay native and never rest. The page's own jumps call `pause()` first and release any hold.
- Under `prefers-reduced-motion: reduce`: no rests, no glide, each story simply there when its edition is.
- Fonts by link are the only network request, the story lines are measured after they load, screen readers get one plain copy of each story. 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console. One hook for checks: `window.__rests` with the events (catch, arrive, ready, release, story) and a per-frame trace.

### Acceptance

- With real wheel events (240 px every 30 ms), the scroll stops on each of the four rests within 3 px, stays there while the wheel keeps coming, lets go once the story has been up 1.5 s (1.9 s on the first) and moves on.
- The same wheel upward never stops. With the rests off it crosses the collection in well under a second. Under reduced motion nothing stops.

## Remix prompt

```text
Use $scroll-rests on a product page for a pair of studio headphones: a light page in warm grey #e9e6e1 with near-black type, a pinned section of five features (noise cancelling, 40-hour battery, memory foam, folding hinge, the case), each with a short looping clip on the right and a three-line caption that comes in line by line on the left. Rest on each feature and start the clock when its caption is the one on screen. Keep the mechanism and the numbers exactly as the skill sets them: catch 10 vh before each rest, glide 0.55 s with input locked, stop Lenis during the hold, stay 1.5 s (1.9 s on the first), cap 4.2 s, once per visit, only going down, touch and keys native, pause() before the page's own jumps, no rests under reduced motion, and the Lenis settings duration 1.5 and wheelMultiplier 0.9.
```
