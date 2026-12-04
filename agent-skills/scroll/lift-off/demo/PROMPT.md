# Lift-Off demo prompts

## Minimal prompt

```text
Use $lift-off so the About section scrolls away and uncovers the next section, already pinned behind it.
```

## Recreate the demo

Use `$lift-off` to build **Lift-Off** as one standalone HTML file with no build step and no library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's drafting sheet: a fixed paper header (`#f4f1e9`, ink `#171615`, a hairline under it) with "FERROW · Cabins for wild places", three links (About, Cabins, Stays, a red dot over the current one) and "Sheet 02 · About" on the right.
- About on cream paper with a faint 3 px tooth, at least a screen tall: the kicker "About Ferrow · Since 2019" with a short red rule, the headline "Every cabin, drawn, built and RUN by us." in Barlow 300 with RUN in red Barlow Condensed caps, a short paragraph, four figures with small line icons (4 sites, 38 cabins built, 11,200 nights hosted, 10 weeks from drawings to keys), and on the right a plan of the Ferrow 50 drawn in ink on a second paper `#ece8dd`.
- Under it, the cabins: a pinned stage on the night desk `#1b1a19` with a faint grid. On the left the kicker "The cabins · Three sizes", the title "THREE SIZES." in light red `#e3594b` caps over "One way of building." with a red rule under the caps, a 30 / 50 / 80 index whose current number fills a red rule, and one card per cabin. On the right an elevation of each cabin drawn in paper-white line with a red dimension line. A rail along the bottom shows the run's progress.
- About lifts off the cabins. Through About's last screen the cabins are already pinned behind it, under a dark shade, About's lower edge casting a soft shadow on them. The shade clears as About goes. The title presses in word by word once About's edge has passed most of it, and the 30, 50, 80 run only starts once About has gone.
- On load the page waits 0.6 s, then scrolls itself through the lift and on to the 50. The first wheel, touch or key takes over.
- A paper panel bottom right names the technique and its stack and holds Replay, Slow motion (three times slower), X-ray (About's paper see-through, labels on the edge, the pin, the shade and the title's 45% line, a map of the scroll with the lead inside About's last screen) and a Handover switch between Lift-off and One after another (the old way).

### Implementation contract

- One self-contained HTML file. Google Fonts by link is the only network request.
- The lead is one screen, in px, from the script, written to `--lead`. The cabins section has `margin-top: calc(-1 * var(--lead))` and its track `height: calc(var(--lead) + 120vh + 100vh)`. The stage is `position: sticky; top: 0; z-index: 0`.
- About is `z-index: 2` with its paper on a 100vw `::before`, `box-shadow: 0 40px 80px rgba(0, 0, 0, .35)` and `clip-path: inset(0 0 -240px 0)`.
- The run's progress is `(-top - lead) / (height - vh - lead)`, the shade `#0d0c0b` at `0.55 × (1 − smoothstep(reveal))`, the run's steps `smoothstep(.18, .42, p) + smoothstep(.58, .82, p)`.
- The title is armed hidden (Web Animations paused at 0) and plays once `top + lead` is above `title.top + 0.45 × title.height`. It arms again when covered.
- Links land where the stage pins plus `data-lead`. The nav mark counts the cabins from their top plus the lead. Focus entering the run while it is covered scrolls to the end of the reveal, a frame later.
- Under `prefers-reduced-motion: reduce`: no autoplay and no title entrance, the lift still follows the scroll.
- 390 px to 1440 px with no sideways scroll, every control reachable with Tab and a visible focus ring, a clean console.
- `window.__demo = { ready, p, reveal, shade, lead, title, liftStart, liftEnd, runEnd, log }`, with `ready` set when the autoplay starts.

### Acceptance

- Through the lead the stage's rect stays at 0 while About's edge travels from the bottom of the screen to the top, and `p` stays exactly 0.
- The shade reads 0.55, 0.275 and 0 at the start, the middle and the end of the reveal.
- The title starts the step About's edge passes 45% of it, never while covered, and again on the next reveal.
- The Cabins link lands at the end of the reveal to the pixel.

## Remix prompt

```text
Use $lift-off on a landing page for Varde Cycles, a two-person workshop that brazes steel bicycle frames by hand. One HTML file, no library, no image files and no network except Google Fonts. Palette: pale sage paper #e7ebe3, ink #1b2320, ochre #c47f2a as the accent, and a blue-black workshop #12171c for the pinned section. Type: a condensed sans in letter-spaced capitals for labels and a light sans for text. The sections, in order. A fixed paper header with the wordmark and three links (Story, Frames, Order, to #story, #frames and #order) that marks the current one with aria-current="location". Then #story, the workshop's story on the paper, laid out differently from the source: one centred column with the kicker "Our workshop", the headline "Every frame is brazed by hand, in one room." with "by hand" in ochre caps, a short paragraph and three figures in a row (frames a year, hours a frame, years at it), at least one screen tall. Then #frames, a pinned run on the blue-black with the h2 "Three frames. One way of brazing." (the first two words in ochre caps over a thin ochre rule), three frames, Road, Gravel and Tour, each a procedural SVG line drawing of its geometry in pale line in the middle of the screen, and the three as buttons in a row along the bottom of the screen that scroll to that frame's rest, the current one lifting and brightening. Then #order on the paper with a closing line. #story lifts off #frames: #frames waits pinned behind it and #story scrolls away. Keep the mechanism and the numbers exactly as the skill sets them. The lead is one screen in px written to a CSS variable. #frames is pulled up under #story by margin-top minus the lead, its track lengthened by the lead, with a run of 120vh and Ferrow's three stops (smoothstep 0.18 to 0.42 and 0.58 to 0.82 of the run's progress). #story sits above on its own opaque paper edge to edge with the shadow 0 40px 80px rgba(0,0,0,.35) on its lower edge only. A shade on the pinned stage goes from 0.55 to 0 on a smoothstep of the reveal. The run's progress stays 0 through the whole lead. The title is armed hidden while covered and plays once the lower edge of #story passes 45% of the way down it, armed again when covered again, so it plays on every reveal. The Frames link lands where the stage pins plus the lead, the nav mark counts #frames from its top plus the lead, and a frame button reached with Tab while #story still covers it brings the section out first. Native scroll, no scroll-jacking, no smooth-scroll library. A short autoplay scroll on load through the lift that the first wheel, touch or key takes over, and ?autoplay=0 turns it off. Under prefers-reduced-motion no autoplay and no title entrance, the lift still follows the scroll. 390 px to 1440 px with no sideways scroll, Tab to every control with a visible focus ring. Expose window.__demo = { ready, p }: ready is performance.now() when the autoplay starts (or when the page is ready with the autoplay off), p is the run's progress from 0 to 1.
```
