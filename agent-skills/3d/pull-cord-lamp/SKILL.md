---
name: pull-cord-lamp
description: A pendant lamp hero in Three.js that you switch by pulling its brass ball chain. Drag the chain past its detent and it clicks to the next bulb and swings, one spotlight throws shadows of plaster letters that are sharp where they meet the wall and soft as they fall (PCSS), and dust hangs in the room and lights up only where the beam passes. Ships the Atelier Lux lamp as ready modules. Use for a pull cord or pull chain switch, a pendant or desk lamp you can turn on, a swinging light, a light switch hero, 3D type lit by a moving lamp, shadows of letters on a wall, contact-hardening or soft shadows in three.js, PCSS, dust motes in a light beam that should stay in the air while the light moves, a lamp with colour temperatures, a tactile physics toy hero, or "the particles move with the light, make them stay in the room".
---

# Pull-Cord Lamp

A lamp you switch with your hand, built in Three.js r180 with one `WebGLRenderer`, one shadow-casting spotlight, one shader-chunk patch and two point clouds. No model files, no textures from disk, no post-processing. The Atelier Lux lamp is ready to use in [assets/lamp/](assets/lamp/): the chain, the pendant, the soft shadows, the dust, the plaster wall and the extruded type.

Extracted from Atelier Lux, a one-screen Neuform hero where the lamp was the page: pull the cord and LIGHT SHAPES MATTER throws its shadows down the wall. Sam approved v3 on 3 December 2026, the version where the dust stopped riding on the lamp. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the light never moves and comes through a window (Meng's `3d-wood-lighting-scorecard`, whose dust is gated to fixed shafts), you need real volumetric light marched through a room (Meng's `light-a-threejs-workspace`), only the brass has to look right (Meng's `3d-metal-material`), or a highlight should pass over a product on its own (this repo's `light-pass`). This skill is for a light the visitor moves, where the shadows and the air have to answer the movement.

## Use it

```js
import { createPullCordLamp } from './pull-cord-lamp/assets/lamp/index.js'

const lamp = createPullCordLamp(document.querySelector('#stage'), {
  modeButtons: document.querySelectorAll('[data-mode]'),  // tungsten, candle, daylight, off
  status: document.querySelector('#status'),               // aria-live, one sentence per bulb
  pullTag: document.querySelector('#pull-tag'),            // moved beside the acorn every frame, a click pulls
})
if (!lamp) showTheFallback()   // null without WebGL

lamp.pull()              // the keyboard path: the same grab a hand makes, past the detent and released
lamp.setMode('candle')   // a click and a small tug on the chain
lamp.timeScale = 0.25    // the chain, the swing and the dust drift all run on the lamp's own clock
lamp.xray = true         // the beam's cone, the box of air, every mote, the chain's nodes
lamp.firstTry = true     // dust inside the cone and plain PCF shadows, for teaching
lamp.replay()            // out, then the cord pulls itself again
```

Three.js comes from an import map (`three`). The lamp fills the window. It writes `data-lamp-mode`, `is-ready`, `is-lit` and `has-pulled` on `document.body` (or `opts.root`) for CSS, and calls `onMode`, `onReady`, `onUserPull` and `onNoWebGL` if you pass them. Other words: `words: ['OPEN', 'LATE']`. The hand-drawn glyphs cover only `ILTHEAMPRGS`, so any other letter needs a three.js `Font` (`font`, from `FontLoader`). `lamp.debug` holds the hooks the checks use (freeze, pose, hold the clock, draw the dust alone). Built demo: [demo/index.html](demo/index.html).

## The mechanism

Three things make it a lamp and not a picture of one. Take any one away and it stops working.

1. **The switch lives in the chain.** A 29-node Verlet chain hangs from a spring plunger in the canopy. The switch fires when the plunger has travelled 0.19 and re-arms below 0.065, so a small tug does nothing, a pull past the detent clicks once, and the release kicks the pendant into a swing. The entrance and the keyboard path drive the same `beginGrab`, `updateGrab` and `endGrab`, so the detent fires for real instead of the mode being set from outside.
2. **One light whose shadows behave like a bulb.** A real bulb is not a point. A patched shadow chunk searches for the blocker, sizes the penumbra by similar triangles (bulb size times receiver-to-blocker distance over blocker distance) and filters that wide. The letters' shadows are crisp where they leave the wall and open up as they fall, and they move with every swing.
3. **The air belongs to the room.** 1800 motes live in world space and move only with time: one slow draft, a settle, a wander each. The beam reaches them as two uniforms, its mouth and its axis, and decides nothing but which motes are lit. A swing sweeps light through still air. Depth comes from focus: the wall is in focus, so nearer motes open into larger, softer discs and cross the screen faster.

## Numbers (Atelier Lux v3)

| Part | Value | Why |
| --- | --- | --- |
| Camera | fov 38, z 11.2. Below aspect 1.55 it backs off to `11.2 × min(1.85, 1.55 / max(0.68, aspect))` | the type and the chain both stay in frame on a phone |
| Wall and type | wall at z 0. Letters 0.96 tall, extruded 0.464, set 0.032 into the wall, rows 1.2 apart around y −0.18, group at x −0.24 | the front face sits at z 0.45, which is what the shadows are cast from |
| Bevel | thickness 0.03, size 0.024, offset −0.011, 6 segments | a rounded arris catches a line of lamplight, the negative offset keeps the outline and the kerning |
| Pendant | pivot (−0.22, 4.46, 1.66), cord 1.96. ω² 4.54 (a 2.95 s period), damping 0.32, clamp ±0.68 rad. Depth sway ω² 3.8, damping 0.45, ±0.18. Shade turns back by 0.24 × the swing | a heavy fixture, and the beam keeps raking the type instead of leaving it |
| Chain | 29 nodes, 28 links of 0.112. Gravity −21.5, damping 0.9968, 8 substeps, 14 constraint passes, neighbours two apart kept 1.88 links apart (about 28° of bend) | a ball chain hangs straight and can't fold back on itself |
| Anchor | (3.16, 2.66, 1.56), x at 0.55 × the half width, clamped 2.65 to 3.45 | the acorn hangs beside the type at any aspect |
| Switch | plunger rest 0.16, travel up to 0.34, fires at 0.19, re-arms at 0.065 | a 10 px tug does nothing, a 110 px pull clicks (measured) |
| Self-pull | down 0.44 in 300 ms (ease-out cubic), release at 400 ms, +0.16 rad/s to the pendant, 1.3 s after the second presented frame | the page teaches the verb before anyone reads |
| Spotlight | angle 1.08, penumbra 0.85, decay 1.12, distance 18.5. Intensity 21.5 tungsten, 20.5 candle, 22.5 daylight | the pool covers the three rows and falls off before the corners |
| Shadow map | 2048², near 0.35, far 14.5, focus 0.92, bias −0.00022, normalBias 0.016, radius 100 | a radius above 50 is the switch onto the soft path |
| PCSS | bulb 0.42, 16 blocker taps within 0.022 uv, 32 filter taps, filter at least 1.25 texels, a Vogel disc turned per pixel | a rod's shadow edge measures 3.5 px at the wall and 20 px at its far end (plain PCF: 1 and 1) |
| Haze cone | radius 0.64 to 4.9 over 6.6, tilted −0.22. Opacity 0.135 tungsten, 0.155 candle, 0.105 daylight | the dust uses the same cone for its light test |
| Dust | 1800 motes in x −6.2 to 6.2, y −4.6 to 2.8, z 0.5 to 5.4. Draft 0.045 to 0.065 u/s sideways, settle 0.012 to 0.028 u/s, wander ±0.24, ±0.18, ±0.22 | 900 read as empty near the bulb, where the cone is narrow |
| Dust light | lit from 0.5 to 0.97 of the cone's radius, faded in over 0.25 to 0.9 along it and down to 20% from 2.4 to 6.4, brightness × (0.6 + 1.6 / (1 + 0.1 · along²)) | brighter near the bulb, as the haze is |
| Dust depth | focus at camera z − 0.3, blur over 0.42 of that distance, size × (1 + 3.2 · blur), alpha ÷ (1 + 1.6 · blur) | the same light spread over a bigger disc |
| Bulbs | 2700 K tungsten, 2100 K candle (breathes ±3.2% and ±1.8% at 5.7 and 11.3 rad/s), 5200 K daylight, off. Pull order tungsten, candle, daylight, off | each pull is one stop |
| Entrance flicker | 0, 0.5, 0.06, 0.62, 0.18, 0.86, 0.58, 1 at 0, 0.05, 0.09, 0.17, 0.23, 0.36, 0.46, 0.7 s | a filament warming up, once |
| Renderer | ACES filmic, exposure 1.08, PCFSoftShadowMap, device ratio capped at 2 | |

## Build it (how the modules are made, to change them)

### 1. The chain and its switch ([verlet-cord.js](assets/lamp/verlet-cord.js))

Position Verlet in 8 substeps a frame, then 14 passes of distance constraints plus a bend lock between nodes two apart. Node 0 is pinned to the plunger, a damped spring along the canopy's axis that the chain's tension pulls down. Every frame the plunger's travel is compared with the detent, with hysteresis so one pull clicks once:

```js
if (this.switchArmed && this.plungerTravel >= this.detentFireTravel) {   // 0.19
  this.switchArmed = false
  this.callbacks.onSwitchDetentClick()                                   // next bulb, the click
  for (let i = 1; i < this.nodeCount; i++) this.nodes[i].prev.y += 0.0022 // a small snap down the beads
} else if (!this.switchArmed && this.plungerTravel <= this.detentResetTravel) {  // 0.065
  this.switchArmed = true
  this.callbacks.onSwitchReturnSnick()
}
```

Grabbing works on any node from a pointer ray (`hitTestRay`). The grabbed node follows the pointer on a plane at the chain's depth, clamped so the links never stretch, and `endGrab()` returns the angular impulse the release gives the pendant. Beads, pins and the coupling are instanced meshes placed from the nodes every frame.

### 2. The pendant

A damped pendulum, `α = −4.54 sin θ − 0.32 ω + 0.42 · chain torque`, plus a slow draft of 0.008 rad/s² (off under reduced motion), and a smaller one front to back. The shade counter-rotates by 0.24 θ so the beam stays on the type. The spotlight's target slides along the wall with the swing: `x = −0.22 + 0.92 sin θ`, `y = −0.44 − 0.18 (1 − cos θ)`.

### 3. Contact-hardening shadows ([contact-shadows.js](assets/lamp/contact-shadows.js))

```js
installContactHardeningShadows({ near: 0.35, far: 14.5, angle: 1.08, focus: 0.92, lightSize: 0.42 })  // before the first render
spotLight.shadow.radius = CONTACT_SHADOW_RADIUS   // 100. Every other light keeps its usual shadow
```

The patch adds `luxPCSS()` to `shadowmap_pars_fragment` and one line at the top of `getShadow`: `if ( shadowRadius > 50.0 ) return mix( 1.0, luxPCSS(...), shadowIntensity )`. The defines come from the opted-in light's shadow camera, so pass its real near, far, angle and focus. The bulb size is the one number to tune by eye: bigger is softer everywhere except at the contact.

### 4. Dust in the room ([room-dust.js](assets/lamp/room-dust.js))

```js
const dust = createRoomDust(1800)
scene.add(dust)                                 // the scene, never the lamp
// every frame, after the lamp has moved:
aimRoomDust(dust, hazeCone)                     // the cone's world position and its -Y axis become uApex and uAxis
dust.material.uniforms.uTime.value = seconds    // the room's clock, held at 5.2 under reduced motion
dust.material.uniforms.uOpacity.value = coneOpacity / 0.135
// on resize:
sizeRoomDust(dust, renderer, camera)            // device ratio, and focus on the wall
```

The vertex shader moves each mote by time, wraps it in the box with a fade at the faces, then tests it against the beam: `along = dot(p − apex, axis)`, `across = length(p − apex − axis · along)`, lit when `across / (0.64 + 0.645 · along)` is under 0.97. The first try is still there as `createLampDust()`, for the demo's switch.

### 5. The entrance

The room opens in moonlight (a cool clerestory spotlight at 11.2, ambient 1.08). The entrance clock starts on the second presented frame, not at load, because the first compile can take a second and would eat the dark beat. At 1.3 s the cord pulls itself through the real grab, the detent clicks and the filament flickers up over 0.7 s.

### 6. Plaster without a stall ([plaster.js](assets/lamp/plaster.js))

The bake is a pure function. It runs at 1024 on the main thread for the first frame, then again at 2048 inside a Worker built from the function's own source text (`fn.toString()` in a Blob), and the maps are swapped in while the bulb warms up. Pixel-scale terms are keyed to the 1024 grid, so 2048 is the same plaster, sharper. Without Workers the 1024 plaster stays.

## Adapt it

- **Other words.** `words` takes rows, upper case. Spaces work. Load a typeface for anything outside `ILTHEAMPRGS` and pass `font` and `fontScale` (1.38 brings a typical cap height to the hand glyphs' 0.96).
- **Other light.** `LAMP_PRESETS` holds every colour and intensity per bulb. Keep the cone opacity and the spotlight intensity moving together: the dust's brightness is the cone opacity over 0.135.
- **Another room.** Move the dust box with the scene. It has to cover the space the beam can sweep, in front of the wall and the type (z from 0.5), and its faces should sit outside the frame or in the dark.
- **A different fixture.** Anything works if its beam has a mouth and a −Y axis for `aimRoomDust`, and its shadow camera's numbers go to `installContactHardeningShadows`.

## Expensive gotchas (symptom first)

- **The dust swings with the lamp.** It was built in the cone's space and added as the cone's child. Sam, on the first try: "the particles swing with the same momentum of the lamp". Put it in the scene and hand the beam over as uniforms.
- **The dust looks thin up near the bulb.** Real dust is even, and the cone is narrow there, so few motes are inside it. Raise the count (1800) and let motes near the bulb catch more light, rather than packing them near the lamp.
- **The shadows run as one hard black slab to the bottom of the screen.** Plain PCF from a point light. The patch fixes it, and the long tails go soft.
- **A dark crack runs through a letter.** Probably a correct shadow drawn too hard. In Atelier Lux it was the G's shadow falling into the gap between A and P. Find the caster by turning `castShadow` off letter by letter. Soft shadows turn it into a gap.
- **Every shader compiles again when the lamp goes off.** Hiding the spotlight changes the light count. Keep it visible at intensity 0.
- **The entrance plays before anyone sees it.** The first compile (the soft shadows add to it) swallowed the dark beat. Start the clock on the second presented frame.
- **The plaster bake takes seconds.** A float hash multiplied past 2^53. An integer hash with `Math.imul` brought Chrome's bake from 0.40 s to 0.30 s, and the Worker takes the 2048 bake off the main thread.
- **The soft shadows never appear.** The patch ran after a material had compiled, the light's radius is 50 or less, or the chunk changed shape (`installContactHardeningShadows` returns false). It assumes the default depth buffer, not `USE_REVERSED_DEPTH_BUFFER`.
- **The bulb changes without a click.** Setting the mode from outside skips the chain. Drive the grab (`lamp.pull()`), so the detent fires and the pendant gets its kick.
- **The Pull tag lands on the headline on a phone.** There's no room beside the acorn. On narrow screens it sits a fifth of the way down the chain, left of it.
- **Nothing moves in a hidden tab or a background preview.** The loop pauses on `visibilitychange` by design, and `requestAnimationFrame` doesn't fire while hidden. Test with a visible page.

## Cost

Measured in headless Chrome on an M-series Mac: 36 draw calls, 53.5k triangles and 13 programs at 1440 × 900 (37 calls at 390 × 844, device ratio 2). The chain is three instanced meshes. GPU time was not measured: with `gl.finish()` a frame timed at 0.15 ms whether the soft shadows or the dust were on or off, which is the cost of sending the frame, not of drawing it. On paper the dearest parts are the 48 shadow taps per lit pixel of the wall and type (16 to find the blocker, 32 to filter) and the 2048 shadow map drawn every frame because the lamp moves. The dust is 1800 points. The Worker keeps the 2048 plaster bake off the main thread.

## Where it stands

Checked headless in Chrome at 1440 × 900 and 390 × 844, and with reduced motion. Not checked in Safari, Firefox, a real phone or a visible Chrome window (two headful captures returned no frames). The sound (a click at the detent, a snick on the way back, the bead chain) was not judged. Drags were tested with mouse events, not touch.

## Verify

`node scripts/check-demo.mjs agent-skills/3d/pull-cord-lamp` runs these on the demo (see [demo/check.mjs](demo/check.mjs)):

- A 10 px tug leaves the bulb as it is, a 110 px pull clicks it to the next stop.
- With the clock and the beam's uniforms held and every mote drawn, the dust alone renders the same pixels with the lamp at −0.4 and +0.4 rad (0.00% change). The first try changes 100%.
- The lit dust's centre follows the lamp (431 px to 957 px across a 1440 px screen).
- A test rod 0.6 out of the wall: its shadow edge is at least twice as wide at the far end as near the wall, and at least 2.5 times plain PCF's far edge.
- Slow motion, X-ray, the first-try switch and Replay do what they say. Reduced motion starts lit with the dust clock held at 5.2.
