# Light Strings demo prompts

## Minimal prompt

```text
Use $light-strings to make a fan of light leave the full stop of my pricing headline and land on the three plan cards, one band of the spectrum each, carrying on under their glass to the price.
```

## Recreate the demo

Use `$light-strings` to build **Light Strings** as one standalone HTML file with raw WebGL2, no library. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- A hall at night, deep teal `#0a1b20` with a still haze that only shows where the light reaches it. On the left, the headline "Choose how long you look." in M PLUS 1 at weight 100, paper `#f3efe5`, over the sentence "The longer you look at a light, the longer it stays when you close your eyes. The tickets work the same way." in Mona Sans. On the right, three frosted glass tickets with a perforated price stub: Glance €28, Gaze €54 (a quiet "Most chosen" pill) and Stare €120, each with a line on what you get, a bar from 21:00 to dawn lit for its hours, and a "Choose" pill whose rim is painted from its own light.
- At load a white beam writes in under the headline over 1.2 s, the full stop (drawn in light) flashes, and 520 threads grow out of it into a spectrum: violet to cyan lands on Glance, green on Gaze, amber to red on Stare. Each light runs on under its card's glass and fades out before the perforation.
- Moving through the fan parts the threads softly around the hand and carries them a little the way it moves. Resting on a ticket swings the light to it: its band keeps its light, the others dim to 55%, and the ticket lifts 3 px. Everything follows on springs.
- A small glass panel at the bottom left names the technique ("WebGL2 · instanced threads · cards measured from the DOM", Light Strings, one line on how it works) with Replay, Slow motion (a quarter speed), X-ray (the origin, each card's rect and band, sample threads, the hand's radius and soft core) and two first tries: "No glass light" (v1, the light stops at the card edge) and "Stiff hover" (v3, a hard 4 px parting line on an ease). One line of notes says what each does.

### Implementation contract

- One file, raw WebGL2 with half-float targets and an 8-bit fallback. Fonts by link are the only network requests.
- The origin is measured from the full stop's ink and the cards from their rects on every resize. Nothing about the light is placed by hand.
- Without WebGL2 the full stop stays visible and a CSS fan and a tint in each card keep the picture.
- Every button reachable with Tab, with a visible ring. Focus on a ticket's button swings the light like a hover, and the arrow keys, Home and End move between the three.
- Under `prefers-reduced-motion: reduce` the finished picture draws once, springs snap and nothing draws at rest.
- 390 px to 1440 px with no sideways scroll. Wide windows are one locked screen. Under 1024 px the tickets stack and the fan pours into a gap above them with no landing and no parting. A clean console.

### Acceptance

- The origin sits inside the full stop's glyph box, and every thread end lands within 4 px of its card's left edge, inside its band.
- The glass light just before the perforation is under 10% of its strength just inside the edge, and under 3% under the price.
- Across the hand the threads move up to about 12 px and never faster than 0.8 px per px of distance. With the hand on a landing point the end does not move.
- After the hand jumps 200 px the first frame moves under 2% of the way, with no overshoot, within 1 px by 1.6 s.
- Looking at a ticket keeps its band's light, dims the other two by more than 10% and lifts it 3 px.

## Remix prompt

```text
Use $light-strings for the plans section of Strand, a fibre broadband company: the headline "Light all the way to your desk." in Bricolage Grotesque at a light weight, the sentence "Every plan is the same glass fibre to your door. You only choose how much light we send down it." in Instrument Sans, on a deep plum ground #1a1024 with paper #f4eee8 type. Three glass plan cards on the right: Home 300 at £24 a month, Home 900 at £36 (marked "Most homes"), Studio 2000 at £58, each with one line on who it suits, a "Choose" button and its price in a stub on the right. The light leaves the headline's full stop. Keep the landing on each card's band, the light under the glass that fades before the price, the soft parting, the springs, the focus, the numbers, the keyboard, the reduced-motion still and the phone pour exactly as the skill sets them, and include the same window.__demo hook as the skill's demo so the checks can run.
```
