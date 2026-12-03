---
name: light-blades
description: Make tall blades of light in a 3D scene answer the scroll. Pulses of light run up the blades as the visitor scrolls down and down them as they scroll back, faster and brighter the faster they go, and settle to a slow drift when they stop. Three numbers measured from the eased scroll (its speed with a short lag, an energy that fades over a second, the distance travelled) drive one band term in the blades' shaders, for all the blades in four draw calls. Use for scroll-reactive light, light strips, neon or LED columns, light pillars or windows of light in a Three.js hall, gallery, tunnel or showroom that should feel alive, "the light feels static", "make the light react to the scroll", pulses travelling along light tubes, scroll velocity driving a shader, or a premium dark 3D landing page with architectural light.
---

# Scroll-Reactive Light Blades

Tall blades of light that answer the scroll. Three.js r180, two `ShaderMaterial`s (an instanced billboard halo and a merged tube mesh) and a three-line scroll signal. No post effect, no per-blade JavaScript, no texture.

Extracted from Chronos · Frozen in Time, a luxury watch page whose camera travels through a dark marble hall between sections. Tall blades of light stand down both sides like windows. Sam: "the vertical line is very nice. I love it. Feels premium... It feels static, even though we have a nice concept." Of three ways to make it answer the scroll he picked Current: "I like current. This is premium." The full story is in [SOURCE.md](SOURCE.md).

**When to use which.** Meng's `webgl-laser` is the blade itself: one flat beam with a white-hot core, a coloured halo and smoke, as a full-screen background behind the page. This skill puts many of those blades into a 3D scene and makes them answer the scroll, so use `webgl-laser` for the look and this one for the response. `light-pass` is the opposite moment: a light that only plays once the scroll stops. **Needs a 3D scene the scroll moves through.** On a page where the scroll moves DOM only, a CSS gradient that reads `--scroll-velocity` is cheaper.

## The mechanism

The blades never see the scroll directly. Once a frame the page measures three numbers from the eased scroll position (the value the camera follows, not the raw scroll):

- **vel**, the speed, from −1 to 1, catching up with the scroll with a 0.17 s time constant,
- **energy**, how much it has moved lately: the larger of |vel| and the last energy faded by e^(−1.4 dt),
- **flow**, the distance travelled: vel × dt × 6, added up.

Both shaders draw the same narrow band, `pow(0.5 + 0.5 sin(y × 0.55 − flow × 1.15 − time × 0.25 + seed × 2π), 12)`, and brighten it by 0.45 + 1.4 × energy. Because the band rides on `flow`, the pulses travel with the distance scrolled: up when the visitor scrolls down, down when they scroll back, a slow 0.45 units a second when nothing moves. Because the brightness rides on `energy`, a fast scroll lights the blades and a stop lets them settle over about a second. Every blade gets its own seed from its position, so the pulses never line up into a scan line.

Take away `flow` and the pulses run on a clock, which reads as a loading animation that has nothing to do with the visitor. Take away the lag and the fade, and the blades twitch with every wheel tick.

## Numbers (Chronos `final`, Current at 75%)

| Part | Value | Why |
| --- | --- | --- |
| Input | the eased scroll in vh: Lenis (duration 1.5, wheel × 0.9), then the camera's own ease at 3.4 a second | the blades answer how the camera moves, so a wheel tick and the glide after it read as one motion |
| Full speed | 40 vh a second of eased scroll is vel 1, clamped to ±1 | a brisk scroll fills the range, a fling does not blow it out |
| Lag | vel += (v − vel)(1 − e^(−6 dt)): 63% in 0.17 s | smooths the wheel's steps without feeling late |
| Energy | max(\|vel\|, energy × e^(−1.4 dt)): half in 0.5 s, a tenth in 1.6 s | the light stays up through short pauses and settles visibly after a stop |
| Flow | flow += vel × dt × 6 | sets how far the pulses travel for a given scroll |
| Band | (0.5 + 0.5 sin)^12, 0.55 rad per unit: a band every 11.4 units, two or three on a 29-unit blade | narrow bright pulses with dark gaps, few enough to follow |
| Band speed | 0.25 rad/s at rest (0.45 units/s), 1.15 rad per unit of flow: 13 units/s up at full speed down, 12 units/s down at full speed up | a drift so the blades never freeze, a rush when the visitor moves |
| Band brightness | (0.45 + 1.4 × energy) × 0.75 on the halo (core × 2.4, glow × 0.95, smoke × 0.3), the tube × (1 + 1.95 × band × (0.45 + 1.4 × energy)) | 4.1 times brighter at full energy. The 0.75 is Sam's "decrease the intensity... maybe by 25%" |
| Seed | fract(sin(dot(blade.xz, (12.9898, 78.233))) × 43758.5453), the same in halo and tube | blades pulse out of step with each other, halo and tube in step |
| Halo | a 4 × 29 unit billboard turning about its vertical axis to the lens. Core e^(−(x/0.06)²), glow e^(−(x/0.24)^1.45), smoke fbm drifting up, a breath of 0.92 + 0.08 sin(1.15 t) on the halo only, soft ends over the last 6% at each end | from `webgl-laser`. A smooth fall-off alone read as a clean neon tube |
| Fades | smoothstep(1.5, 7, distance) near the lens, and out with the fog | a blade never fills the lens, the hall ends in the dark |
| Colour | warm white `(1, 0.85, 0.62)` moved 27% toward the palette's accent | stays subtle on every palette |
| Phones | halo × 0.68, tube × 0.62 | a narrower lens stacks more blades on top of each other |
| Hall | blades 14.3 units either side of the nave, a row every 7.2, 14 rows, from y −7.43 to 21.6 | tall windows between marble piers |

## Build it

The module is [assets/blades.js](assets/blades.js): `scrollSignal()` and `createBlades({ positions, foot, top, tint, envMap, narrow })`. The steps below are what it does.

### 1. Measure the signal from the eased scroll

```js
const sig = { vel: 0, energy: 0, flow: 0, last: NaN }
function updateSignal(eased, dt) {           // eased: the scroll the camera follows, in vh. dt: seconds
  const v = Number.isFinite(sig.last) ? Math.max(-1, Math.min(1, (eased - sig.last) / dt / 40)) : 0
  sig.last = eased
  sig.vel += (v - sig.vel) * (1 - Math.exp(-dt * 6))
  sig.energy = Math.max(Math.abs(sig.vel), sig.energy * Math.exp(-dt * 1.4))
  sig.flow += sig.vel * dt * 6
  return sig
}
```

On Chronos the eased value is the camera's own: `sD += (scroll - sD) * (1 - Math.exp(-dt * 3.4))`, read after `lenis.raf(now)`. Any value that moves with the camera works: a scroll progress, a ScrollTrigger's `progress × length`, a camera's travel along its path. Use `Math.exp`, never a fixed lerp per frame, or a 120 Hz screen feels twice as quick.

### 2. One band in both shaders

```glsl
uniform float time, energy, flow;
float bladeBand(float y, float seed) {
  return pow(.5 + .5 * sin(y * .55 - flow * 1.15 - time * .25 + seed * 6.283), 12.);
}
float bladeLift() { return .45 + 1.4 * energy; }
```

In the halo, after the steady core, glow and smoke:

```glsl
float band = bladeBand(local.y, seed);
c += vec3(1., .95, .86) * band * (core * 2.4 + glow * .95 + smoke * .3) * bladeLift() * .75;
```

In the tube: `float k = 1. + 1.95 * bladeBand(worldY - centreY, seed) * bladeLift(); gl_FragColor = vec4(hot * k, alpha);`.

`y` runs up the blade in world units in both, so a band crosses the halo and the tube at the same height.

### 3. The same seed in the halo and the tube

The halo is an `InstancedMesh`, so its vertex shader reads the blade's centre from `instanceMatrix[3].xz`. The tubes are merged into one mesh, so each vertex carries its blade's centre as an attribute:

```js
for (const [i, [x, z]] of positions.entries()) {
  const g = tubes[i], n = g.getAttribute('position').count
  g.setAttribute('bladeCentre', new T.Float32BufferAttribute(new Float32Array(n * 2).map((_, k) => k % 2 ? z : x), 2))
}
const tube = new T.Mesh(mergeGeometries(tubes), tubeMaterial)
```

```glsl
attribute vec2 bladeCentre; varying float seed;
seed = fract(sin(dot(bladeCentre, vec2(12.9898, 78.233))) * 43758.5453);   // the halo: instanceMatrix[3].xz
```

Chronos rebuilt the centre from the world position and the hall's grid instead. The attribute works for any layout.

### 4. Drive it once a frame

```js
blades.uniforms.vel.value = sig.vel
blades.uniforms.energy.value = sig.energy
blades.uniforms.flow.value = sig.flow
blades.uniforms.time.value = seconds          // the page's clock, so a recording's stepped clock drives it too
```

Three uniforms shared by both materials. No geometry changes, no per-blade work.

### 5. Reduced motion

No pulses: keep `energy` at 0 and stop feeding `flow`, and draw a still frame when the scroll moves the camera. The demo also skips its opening walk.

## Expensive gotchas (symptom first)

- **"It feels static, even though we have a nice concept."** The blades ran on a slow clock (a breath, drifting smoke) and nothing in them knew the page was moving. Drive them from the scroll (step 1).
- **The pulses run on their own and read as a loading bar.** They ride on time. They have to ride on the distance scrolled (`flow`), with only a slow drift on time.
- **The blades twitch with every wheel tick.** The signal reads the raw scroll, or has no lag. Read the eased value the camera follows, and low-pass the speed (rate 6).
- **All the blades pulse together, like a scan line.** No per-blade seed, or the halo and the tube compute different seeds and pulse out of step with each other. One seed from the blade's position, shared by both (step 3).
- **Three options recorded and all three looked the same.** On Chronos the first take of Breath, Current and Glint was too quiet for blades sitting out of focus behind the watch, and half the take showed close-ups with no blade in frame. Turn the response up until it reads at review size, then pull it back (Sam took Current down 25%), and record where the blades are on screen.
- **The light floods the whole hall when you scroll.** Driving the stone's lighting, the fog or the exposure with `energy` flickers large areas. On Chronos the light the blades throw on the stone stayed steady. Keep the response in the blades.
- **Bands strobe or crawl backwards at speed.** A band that moves more than half its spacing in a frame aliases. At full speed it moves 0.22 units a frame at 60 fps against an 11.4 unit spacing. If you raise the gain or the band frequency, keep that under an eighth.
- **On a phone the hall is empty.** A portrait lens sees little of the sides, so blades 14 units out are only visible far away, in the fog. Bring them in for narrow screens (the demo uses 6.2 instead of 10.5), and dim them (halo × 0.68, tube × 0.62) where they stack.
- **A recording shows the pulses out of step with the scroll.** The signal, Lenis and the shader time all run on the page's frame clock (`requestAnimationFrame` timestamps). Record with a stepped clock that drives rAF and `performance.now`.

## Cost

Measured on the demo (M1 Max, headless Chrome, 1440 × 900 at 1x, other headless Chromes running):

| | |
| --- | --- |
| Draw calls | 4 for all 22 blades (halo instanced, tubes, rails and fittings each merged). The response adds none |
| Frame | 6.7 ms with no blades, 6.9 to 7.2 with them, static or reactive within the noise (the band is a few instructions in two shaders) |
| CPU | the signal update, about 25 ns a frame. Three uniforms |
| Memory | one instanced plane, one merged tube mesh (12 sides), no textures |

The halos are additive and 4 units wide, so the cost grows with how many overlap on screen. Looking straight down a long nave stacks them, which also looks worse (a wall of light). Frame the camera so blades stand apart.

## Adapt it

The signal is the same on any page. What changes is where the blades stand and which way the band runs:

- **A car in a tunnel of light.** Strips along the walls and ceiling instead of standing blades. Run the band along the strip toward the lens (`y` becomes the distance along the tunnel), so a scroll forward sends pulses past the car like speed. Keep the lag and the fade, and raise the band frequency so several pulses are on each strip.
- **A perfume bottle or a ring in a gallery of glass fins.** Five or six tall blades behind the product, in a cool white moved toward the brand colour. A calmer response suits it, so start from follow 4, settle 1 and an energy boost of 1 and judge it on the page. The pulses should read as light through glass, not as speed.
- **A dark product or SaaS hero with a 3D logo.** One row of blades behind the object, closer and fewer, so each stands apart. The scroll that rotates the logo drives the pulses. On phones, halve the row and dim them as Chronos did.

## Verify

- Feed the signal a sudden full speed: vel reaches 63% in 0.17 s.
- On screen, with the same instant drawn without the response subtracted: the pulses run up a blade at about 13 units a second at full speed down, down it at full speed up, and drift at 0.45 units a second at rest. They are brighter while scrolling.
- After a stop the energy is about half at 0.5 s and under a tenth at 2 s, and the pulses are back to the drift.
- A real wheel scroll through Lenis and the eased camera drives it, and scrolling back reverses the flow.
- The blades cost 4 draw calls, and the response adds none and no measurable frame time.
- Reduced motion: no pulses, a still frame that follows the scroll.

`node scripts/check-demo.mjs agent-skills/3d/light-blades` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)). The demo, [demo/index.html](demo/index.html), is built from `demo/src/` with `node scripts/bundle-demo.mjs agent-skills/3d/light-blades` and uses the watch and studio from `procedural-watch`.
