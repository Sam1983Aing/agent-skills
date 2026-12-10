# Letter Lamps demo prompts

## Minimal prompt

```text
Use $letter-lamps to turn this team section into the company's name hung as letter lamps, one per person. Pulling a lamp down lights that person's quote on the table.
```

## Recreate the demo

Use `$letter-lamps` to build **Letter Lamps** as one HTML page with the skill's `assets/` modules, bundled so it opens from `file://`. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- The team section of Tafel, a 24-seat restaurant by a canal in Utrecht, as one room in three bands: a graphite plaster wall (`#2b2d2f` around it), a linen tablecloth lit from above, and the cloth falling over the table's edge in shadow.
- The word TAFEL hangs from five brass ceiling roses on red braided cords, as opal glass letter lamps with a brass rim and return. At load the lamps come down from the ceiling one after another (110 ms apart), swing a little, and then the F is pulled down and warms up. Its quote on the cloth is read from the middle of the pool of light outward, word by word, the name last.
- The quotes, in Mozilla Headline, one per letter: Noor Haddad (front of house and co-owner) "I know about three thousand regulars by name. I still mix up the Brandsma twins." Ilse de Wit (bread and pastry) "My sourdough starter came with me from Ghent twelve years ago. It has outlived two ovens." Joris Veldkamp (chef and co-owner) "I write the menu on Wednesday morning, after the two farms tell me what they cut on Tuesday." Tomás Ferreira (wine) "Every bottle on the list is under sixty euros, and I have shaken hands with whoever made it." Kofi Mensah (cook) "I started on the dishes seven years ago. Since March the fish course is mine."
- Under the table, in cream: the h1 "Five of us, one table." in Mozilla Headline, and in Mozilla Text "Tafel is Dutch for table, and ours seats twenty-four by the canal in Utrecht. Pull a lamp down to meet Noor, Ilse, Joris, Tomás or Kofi." Each name is a button. Pointing at one makes its lamp dip like a nod, clicking switches it on, and a strip of the red braid slides under the chosen name. Then an opal glass Book a table button with a brass rim and a dark round arrow, whose light sits under the cursor, and a quiet "We're hiring a second cook" link.
- Pull any lamp down: it brightens with the pull and lights its quote from the middle while the lit quote clears from its edges. Let go past half way and it stays on, bouncing on its cord. Short of that it springs back. At rest every lamp bobs and sways slowly, each on its own period.
- A small dark glass panel names the technique ("Vanilla JavaScript · DOM, CSS clip-path · one WebGL2 shader", Letter Lamps) and holds Replay (the lamps go up and come down again), Slow motion (a quarter speed), X-ray (each word's distance from the light, the ring of light, each lamp's brightness and its reach) and a switch for the quote between Word by word and First try (no spring, no bob, the quote fades in whole). One line of notes says what each does. On a wide screen it floats in the empty wall left of the T, elsewhere it sits under the room.

### Implementation contract

- Vanilla JavaScript, no libraries. Mozilla Headline and Mozilla Text from Google Fonts are the only network requests.
- Without WebGL2 the room is painted with CSS gradients and the lamps, glow and reveal still work.
- The lamps are a tablist of buttons: arrow keys, Home and End choose a lamp, Enter and Space switch it on, each shows a focus ring. Screen readers get each quote once as plain text.
- Under `prefers-reduced-motion: reduce`, no arrival, no swing and no bob: the F is down and on, its quote fully lit, and choosing another lamp switches at once.
- 390 px to 1440 px with no sideways scroll, no letter over the cloth, every quote inside its pool, and a clean console.

### Acceptance

- Holding a lamp at a quarter, half, three quarters and all of its reach gives a brightness of 0.19, 0.38, 0.56 and 0.75.
- Halfway through a warm-up the rank correlation of a word's distance and its light is below −0.75.
- The lit quote is gone once another lamp passes 0.36. A lamp let go at 0.3 of its reach springs back off, and one let go at the reach is chosen and bounces at least twice.
- Every lamp bobs and sways at rest, each on a period between 5 and 7 s, no two alike.
- `node scripts/check-demo.mjs agent-skills/text/letter-lamps` passes.

## Remix prompt

```text
Use $letter-lamps on a bakery called MOLEN (Dutch for mill), four bakers and one miller, hung over a flour-dusted oak counter in a warm terracotta room with cream cords. Keep the dimmer, the reveal from the middle, the handover, the spring and bob, the accessibility and the numbers exactly as the skill sets them.
```
