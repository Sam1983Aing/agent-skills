# Where Light Strings came from

**Page:** AFTERIMAGE, Pricing. A Neuform pricing section for a night of light art: a white beam writes in under "Choose how long you look.", strikes the full stop and splits into a spectrum that lands on three tickets, Glance, Gaze and Stare. The tiers come from a true fact: an afterimage lasts longer the longer you looked.
**Build:** v4, `AFTERIMAGE - Pricing v4.html` in the Neuform UIs folder, filed by Sam into `Week 11 - November 30/`.
**Code at:** no git in that folder, so the page is pinned by size and hash: 72,332 bytes, sha256 starting `3f88cc7d18fb79a1`. The mechanism is `THREAD_VS` (the landing and the push), `glassLight` in `FINAL_FS`, `measure()` and `spring()`.
**Approved:** 9 December 2026, in the chat after review round 3. Sam: "I'm fine with the V4. So this is done."
**Extracted:** 10 December 2026. Sam: "Okay, let's create that skill for our component."
**Live page:** https://claude.ai/artifact/AM7k7ryeRAu9CLitF1kisg (v4, hosted so it opens without a local server)

## How it got here, in Sam's words

| When | What happened | Idea from | Decided by |
| --- | --- | --- | --- |
| 13 Oct | The AFTERIMAGE hero, a remix of a Codex build: 780 WebGL threads leave a full stop drawn in light, the page measures the headline so the beam follows the sentence, and closing your eyes shows the light in its opposite colours. The fan fades out in mid-air | Codex's beam and fan, Claude's remix | Sam: "I have this concept, which is good." |
| 7 Dec | v1 pricing: "Instead of a hero section, maybe we can apply it for a pricing section. Make sure it's optimized and performance not too heavy on the loading." Every thread's end is solved to land on the tickets' left edge, the spectrum is ported to JS to colour the tickets, 780 threads down to 520 | Sam (pricing), Claude (the landing) | Sam |
| 9 Dec | v2: "I don't like how it ends abruptly." The fan becomes three beams, one per ticket, and the final pass carries the light on under each card's glass. The hand parts the threads | Sam named the problem, Claude the fix | Sam on the review page |
| 9 Dec | v3: "Maybe you can bring it further behind the card so we see that nice effect behind the card. So maybe up until the price." The shader learns each stub's width and fades the streaks before the perforation | Sam | Sam, in chat |
| 9 Dec | v4: "There's movement, but it feels a little bit like too stiff. Maybe the hover can be a little bit more calm and subtle." Springs instead of eases, a 34 px soft core instead of 4, push 30 to 17, others dim to 55% instead of 26%, a small drag | Sam named the feel, Claude found the cause | Sam: "I'm fine with the V4. So this is done." |
| 10 Dec | "Okay, let's create that skill for our component." Claude proposed the light strings as the one technique worth a skill | Claude | Sam |

## Wrong turns worth teaching

- **The fan that stopped at a wall.** In v1 every thread landed on the tickets' column and stopped there, which read as light hitting a wall. A fade at the edge would only have softened the wall. The fix was physical: light that reaches glass goes on into it, so the final pass samples the light arriving just outside each card and carries it in. The demo's "No glass light" switch shows the first try.
- **Glass that glowed like a colour bar.** The first glass light was so strong the cards looked lit from inside. The coefficients came down step by step, measured with `readPixels`, until the glow faded by mid-card.
- **The stiff hover.** v3 followed the hand with an exponential ease (moves 21% of the way in the first frame) and parted the threads with a 4 px soft core, so a hard line stuck to the cursor. Sam couldn't say why it felt wrong, only that it did. The cause was the start of the motion, not its speed. The "Stiff hover" switch shows v3's numbers.
- **The wave counted twice.** v3's glint wave was too bright where it entered the glass, because the edge sample already carried the fan's wave and the glass multiplied it again. The fan's wave now eases off near the cards.
- **A transition fighting the frame.** In v4's Linger idea, JavaScript set a value every frame and a CSS transition on the same property restarted every frame, so nothing moved. Measured 28 to 92 on the blue channel after the transition came off.
- **Squares in the haze.** v3's first haze used value noise, which showed a grid in the dark opening frames. Gradient noise with each octave rotated fixed it.

## Where the before and after live

- Journal: `teach/journal.md` in Neuform UIs, the AFTERIMAGE entries from 13 October (the hero) and 7 to 9 December (pricing v1 to v4), with `teach/session-log.md` and `teach/decisions.md` next to it.
- Stills: `teach/shots/afterimage-pricing/` (v3 and v4 hover on Glance, after a button press, one still per v4 idea).
- Clips and the review page: `demo/afterimage/` in Neuform UIs. Rounds 1 to 3 are the pricing versions, round 4 is this skill.
- Every version: only v4 is still on disk, in `Week 11 - November 30/`. Sam removed v1 to v3 once v4 was approved. Each one survives as a clip in the Neuform folder's `demo/afterimage/clips/` (`v1-d.mp4`, `v2-d.mp4`, `r3-v3-d.mp4`), and on the AFTERIMAGE review page.

## What stayed behind

The headline's letter-develop entrance and the glint that runs along the beam every 8 seconds, the haze's slow drift and the pointer stirring it, the ticket wipe and the bar drawing in on arrival, the sheen on the glass, the closed-eyes afterimage of the hero and v1 to v3 (removed in v4 at Sam's request), and v4's three ideas (Linger, Dust, Lit prices). The haze stays in the demo as a still texture, since the light reads better with something to fall on.

## What changed on the way into the skill

- **Teaching parts.** Replay, Slow motion, an X-ray (the origin, each card's rect and band, sample threads, the hand's radius and soft core) and two first-try switches. The page has none of them.
- **A stepping hook.** `window.__demo` pauses the clock, steps it, freezes the threads' drift and reads pixels back, so `check.mjs` measures the mechanism at a fixed 1/60 s. The page had none.
- **The glint, the wave and the letter-develop entrance are gone.** They are a second technique (one event read in three places) and would make this one harder to see. The arrival keeps the beam, the growing threads and the light running under each card's glass.
- **The haze is held still.** The page drifts it and lets the pointer stir it. In the demo only the light moves.
- **The ideas switch (`?more=`) and the dust and linger code are gone.**
