# Page-Flip Book demo prompts

## Minimal prompt

```text
Use $page-flip-book to lay a guestbook open on a table in a Three.js scene and turn its pages with the scroll, one spread at a time.
```

## Recreate the demo

Use `$page-flip-book` to build **Page-Flip Book** as one HTML file from the skill's modules (`assets/book/`), with three.js r180 from unpkg through an import map and Lenis bundled in. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Ferrow's cabin guestbook: a green buckram book lying open on a pale oak table in the evening, one warm lamp to the left behind it, the room falling off into the dark. Barlow and Barlow Condensed, cream `#f4f1e9`, ink `#171615`, Ferrow red `#c8372d` (light red `#e3594b` on dark ground).
- Top left, in paper over the dark of the room: the kicker GUESTS, a red rule, THE CABIN BOOKS, and the headline "From the books / IN OUR CABINS." with the second line in Barlow Condensed capitals in light red.
- The book opens on a printed bookplate (left) and a handwritten title page with a sketch of the cabin and a red stamp (right). Half a second after the first frame that leaf lifts at the spine, curls over with its free edge trailing and lands on the left over 1.8 s, showing Ines and Noor.
- Scroll turns the next leaves, one screen of scroll per turn after 0.8 of a screen of rest, on an ease-in-out cubic. Scroll back and they turn back. The camera sits at the table, 35 degrees down through a 30 degree lens, drifts from the left page to the right during each rest and follows the leaf during each turn. On a phone it reads one page at a time. At the end it pulls back to the whole book and a pencil on the table.
- Ten pages in one hand (Edu SA Beginner), each guest with their own ink and pen: Ines (a crossed-out "two"), Noor (an "even" over a caret), Lea and Tomas, Marc, Hanna, a child's drawing of the cabin, Elin and Per, and "Your turn." on the last page. Dates, small ink sketches, red stamps, faint rules, a gutter shadow and the other side's writing showing through.
- Bottom left, a paper label: SPREAD 02 / 05, who wrote it, and a red rule for the whole track. A "Scroll to turn the page" hint after the first leaf has turned, gone once the visitor scrolls.
- A panel bottom right names the technique and its stack and holds Replay, Slow motion (a quarter speed), X-ray (the spine line, the 33 nodes across the turning leaf, a dashed line where a rigid board would be) and a Leaf switch: Bent sheet, Rigid board, Hinge and bulge. A note says what each shows. A stats line shows the leaf, its spine angle, how far its edge trails and its width in millimetres.

### Implementation contract

- One file. Google Fonts by link and three.js on unpkg are the only network requests. The pages are drawn on canvases after the hand's webfont has loaded (at most 2.5 s) and drawn again if it arrives later.
- The leaves bend with `bendLeaf` (the angle walked across the width, `phi = theta - 0.95 sin(theta) s^1.5`, 32 segments), rest in stacks from `buildBook`, and follow `createReader` and `cameraAt`. Only a leaf between the stacks casts a shadow.
- One h1. The notes are in the page as text for screen readers, the canvas is `aria-hidden`. Every control shows a focus ring.
- Under `prefers-reduced-motion: reduce`: no autoplay, no curl, a still camera, and the scroll cuts from spread to spread at the middle of each turn.
- 390 px to 1440 px with no sideways scroll and a clean console. A fallback with the notes as text without WebGL.
- `window.__demo` with `ready`, `angle(i)`, `section(i)`, `scrollFor(i, t)`, `scrollTo(px)`, `target()`, `spreadBox()` and the rest the checks use.

### Acceptance

- Through a whole turn the leaf's arc length stays within 1% of the page width and no vertex goes below the spine.
- At mid-turn the free edge sits more than 0.3 rad behind where a rigid board would be.
- A turned leaf lands flat on top of the leaf turned before it.
- Scrolled to mid-turn, past, back to mid-turn and back, the leaf reads 90, 180, 90 and 0 degrees.
- The camera's target stays on the open book, and each rest shows its own spread.

## Remix prompt

```text
Use $page-flip-book for Saltmarsh Sailing School: the school's logbook lies open on a dark teak chart table in a boat's cabin at dusk, and its pages turn with the scroll. Palette: deep navy #14213d for the room and the type, chalk #f2efe6 paper, signal orange #e0662c for one accent. Work Sans for the page, Caveat (Google Fonts) for the handwriting. Put the heading on the right this time, "Logged / at sea." with "at sea." in signal orange, and frame the book left of centre so it stays clear of the heading and the controls on a wide screen.

The logbook has five leaves (six spreads). Its pages are canvas textures: a printed header row on each (DATE · WIND · COURSE · CREW in small capitals), then one voyage per page written in Caveat in navy or pencil grey: the date, a few sentences, the skipper's name signed at the right, sometimes a small ink sketch of a coastline and a round harbour stamp in signal orange. The first spread is a printed title page, and the last right page says "Your watch." Each note must fit its page (wrap at the margins, shrink the hand until it fits).

Keep the mechanism and its numbers exactly as the skill sets them. Each leaf bends by walking its angle across its width with phi = theta - 0.95 sin(theta) s^1.5 over 32 segments, so it keeps its length and its free edge trails the spine. It lifts 0.7 mm times sin(theta) while turning. Leaves rest in stacks 0.22 mm apart above 0.7 mm, so each lands on top. The page is 185 x 250 mm. The first leaf turns by itself on load, starting 0.5 s after the first frame and taking 1.8 s. After that each leaf turns over one screen of scroll after 0.8 of a screen of rest, on an ease-in-out cubic, and turns back when you scroll back. The camera sits 35 degrees down through a 30 degree lens, drifts from the left page to the right during each rest, follows the leaf during each turn, reads one page at a time on a phone held upright, and pulls back to the whole book at the end. Give the scroll some weight (an exponential follow is enough).

Accessibility and budgets as the skill sets them: one h1, every note also in the page as text for screen readers, a focus ring on every control, reduced motion with no autoplay and no curl (the scroll cuts between spreads at mid-turn), 390 px to 1440 px with no sideways scroll, a clean console, three.js r180 from unpkg through an import map and nothing else remote except Google Fonts.

For measuring, expose exactly this, in world metres with y up and the book lying flat:
window.__demo = {
  ready,            // performance.now() when the first leaf's turn clock starts
  leaves,           // the number of leaves
  pageWidth,        // a leaf's width in metres
  angle(i),         // leaf i's spine angle in radians, 0 flat on the right, Math.PI flat on the left
  section(i),       // leaf i's current vertices along one edge, from the spine to the free edge, [[x, y, z], ...], at least 17 points
  scrollFor(i, t),  // the scrollY in px where leaf i is at fraction t (0 to 1) of its turn (null for the first leaf)
  scrollTo(px),     // scroll there at once and stop the autoplay
  target(),         // the camera's look-at point [x, y, z]
  spreadBox(),      // the open book's two pages as { min: [x, y, z], max: [x, y, z] }
}
```
