# Pull-Cord Lamp demo prompts

## Minimal prompt

```text
Use $pull-cord-lamp to make a hero where you pull a brass chain to switch a pendant lamp over 3D type on a plaster wall.
```

## Recreate the demo

Use `$pull-cord-lamp` to build **Pull-Cord Lamp** as one HTML file from the skill's modules (`assets/lamp/`), with three.js r180 from unpkg through an import map. Treat `index.html` as the reference for look, motion, layout and accessibility.

### Experience

- Atelier Lux: near-black plaster `#12100e`, LIGHT SHAPES MATTER standing 0.45 out of the wall, a black pendant with a brass liner hanging left of centre and a brass ball chain with an acorn to the right of the type. Bellefair for display, Ysabeau Office for the interface.
- The room opens in moonlight. 1.3 s after the first frames the chain pulls itself down past its detent, the bulb flickers on at 2700 K and the pendant starts to swing. The letters' shadows are sharp where they leave the wall and soft at their far ends, and they move with the swing.
- Dust hangs in the air in front of the wall on a slow draft. Only the motes inside the beam catch light. Near the wall they are small and sharp, nearer the viewer bigger and softer.
- Drag the chain: a small tug does nothing, past the detent it clicks to the next bulb (2100 K candle, 5200 K daylight, off) and the release swings the lamp. A "Pull the cord" tag hangs beside the acorn until the first pull. Four stops sit at the bottom.
- A panel top left names the technique and its stack and holds Replay, Slow motion (a quarter speed), X-ray (the beam's cone, the box of air, every mote with the unlit ones in blue, the chain's nodes) and a Dust switch between "In the room" and "On the lamp, the first try". A note explains what each control shows. A stats line shows the bulb, the swing and the time scale.

### Implementation contract

- One file. Google Fonts by link and three.js on unpkg are the only network requests.
- `createPullCordLamp(stage, { modeButtons, status, pullTag })`. The dust is in the scene, never a child of the lamp. The spotlight's shadow radius is 100 and `installContactHardeningShadows` runs before the first render.
- One visually hidden h1 ("Light shapes matter"). The stops are buttons with roving focus (arrows, Home, End). The Pull tag is a button that runs the same grab as a hand. Every control shows a focus ring.
- Under `prefers-reduced-motion: reduce` the lamp starts lit, the dust clock holds at 5.2 and nothing drifts.
- 390 px to 1440 px with no sideways scroll and a clean console. A fallback that still says the headline without WebGL.
- `window.__demo = { lamp, gl }` for the checks.

### Acceptance

- A 10 px tug leaves the bulb, a 110 px pull clicks to the next one.
- With the clock and the beam held and every mote drawn, the dust renders the same pixels with the lamp at −0.4 and +0.4 rad. The first try does not.
- The lit dust's centre follows the lamp across the screen.
- A rod's shadow edge is at least twice as wide at its far end as at the wall, and plain PCF's is not.

## Remix prompt

```text
Use $pull-cord-lamp for a late-night bookshop: a green-shaded banker's lamp hanging over the words OPEN LATE in a three.js typeface, on dark green plaster, with a chain that switches between a warm reading light, a dim night light and off. Keep the chain, the detent, the pendulum, the contact-hardening shadows and the dust in the room exactly as the skill sets them, and keep the accessibility, the reduced motion and the 390 px to 1440 px layout.
```
