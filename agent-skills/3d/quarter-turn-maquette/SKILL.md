---
name: quarter-turn-maquette
description: Show three or four products of one range on a single scroll, with no cuts, by laying them out a quarter turn apart round the corner of two walls and turning the camera and the sun about that corner by the same angle. Each product then comes round framed and lit exactly the way the first one was. The ones waiting behind the walls are hidden in their own shaders, and each is built by its own rising scan as the camera arrives. Use for a scale model or maquette that turns to show several models, "the maquette turns and reveals three houses as you scroll", a turntable of sizes (S, M, L) for cabins, tiny homes, garden rooms, pavilions, apartment types, furniture or speakers in Three.js, a scroll-driven turn between products, keeping the light the same while a scene turns, or a per-object scan or build reveal timed to a camera move.
---

# Quarter-Turn Maquette

One model on a desk, three products in it, and the model never moves. Each product waiting behind the paper walls is laid out exactly where the first one stands, then turned a quarter turn about the corner where the walls meet. The scroll turns the camera and the sun about that corner by the same angle. That is the picture of the maquette turning under a fixed sun, so each product arrives framed and lit the way the first one was. Until its turn a product is hidden in its own shader, and a rising scan builds it as the camera comes round. Three.js r180, Lenis, no model files.

Extracted from Ferrow, cabins for wild places, where the paper maquette turns from the Ferrow 50 to the 80, past a stand of trees, to the 30 and back to the 50. Sam (picks27): "the maquette as you scroll and it reveals like three houses by scrolling. This is super nice." The story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:**
- one model should appear out of nothing, a wire cage leading the solid in a wave (`build-wireframe-scan-reveal` in Meng To's repo). Its front is a radial distance in world space and runs on its own clock. The scan here is a flat height per product, without wire, and it waits for the camera.
- the camera should fly through one product's layers (`exploded-view-flight`) or walk the rooms of one place (`3d-virtual-tour`).
- the first product should come out of its drawings (`flat-to-3d`, Ferrow's other skill). This one starts where that one ends: the first cabin stands, the others wait.
- parts should fly into place (`3d-construction-sequence` in Meng's repo) or the visitor drags to orbit one object (`3d-orbit-inspect-demo`).

It needs two or more products that read best from the same angle, and something that can stand between them: walls, partitions, screens, a plinth's raised edges. With one product, a turntable with no walls is simpler.

## The mechanism

Three moves, all read off one number, the turn progress `f` (0 to 1) along the scroll:

1. **Layout.** Every product is built in the first one's own coordinates (its "front position"), then put in a pivot at the corner, turned +90° (Ferrow's 80, behind the section wall), −90° (the 30, behind the elevation wall) or 180° (a stand of trees).
2. **Turn.** The camera is the first product's frame, dollied a little for the product coming round, then turned about the corner's vertical axis by φ. The sun, the shadow box and the environment map turn by the same φ. Seen from each product's own frame, the camera and the sun are exactly where they were for the first.
3. **Reveal.** Each waiting product has a scan height in its shaders: everything above it is discarded, in the colour pass and in the shadow pass. At −1 the product is gone, at 9e3 it is whole, and in between a red plane marks the height as it rises.

Test of the idea: swap the cabins for speakers and the paper walls for oak partitions, and all three still hold. Take away the sun's turn and the 80 comes round in the section wall's shadow. Take away the per-product scan and the waiting cabins peek past the wall ends at the first view (Ferrow's first try).

## Numbers (Ferrow v28-final, approved 4 December 2026)

World units are metres. The 50 stands on a 13.2 by 17.2 m sheet, the walls are 10.4 m high.

| Part | Value | Why |
| --- | --- | --- |
| Corner | the vertical line where the walls meet, (13.2, 0, 0). Elevation wall along x (0 to 13.2), section wall along z (0 to 17.2) | the axis of every turn |
| Layout | the 30, 50 and 80 all start 1.4 to 1.8 m off the backdrop wall and centre at x = 7.0 to 7.5 m in their own coordinates. Pivots at the corner turned 0, +90° and −90°, the trees at 180° | the same frame fits each one |
| Track | the turn takes 200 vh of scroll (one sixth of Ferrow's 1200 vh story) | a full turn plus three rests without hurrying |
| Turn keys | `f` to degrees: 0 to 0, 0.2 to 90, 0.3 to 90, 0.43 to 180, 0.57 to 270, 0.67 to 270, 0.88 to 360, 1 to 360. Each leg eased with smootherstep (`ss5`) | rests of 20 vh at the 80 and the 30 and 24 vh back at the 50. The trees at 180 are a passing beat: zero speed, no rest |
| Camera | the 50's frame at golden hour: a 26° lens, 18.5 by 14.2 m of world framed, from the front left and 14° down | Ferrow key cC |
| Dolly | distance × (1 + 0.17 sin²φ) on the 80's side, × (1 − 0.10 sin²φ) on the 30's. 0.4 for the 80 on a phone | the 80 is 15 m long, the 30 is 8 m. On a tall screen the 80's length needs more room |
| Sun | the same φ about the same axis. From the 50: direction (−0.84, 0.3, 0.45), 17.5° up, `#ffd2a0` at 5.0, ACES at exposure 1.3. The ±16 m shadow box follows the scene centre (7, 2, 8) turned by φ | each cabin gets the same low warm side light |
| Scan height | from −0.05 m (under the floor) to the ridge + 1.3 m (the flue and its cap) | the cut never leaves a sliver at the bottom or a floating cap at the top |
| Scan timing | the 80: `f` 0.08 to 0.2 (24 vh), the 30: 0.46 to 0.6 (28 vh), cubic smoothstep | the 80 is whole the moment the camera lands at 90°. The 30 starts as the camera leaves the trees (186°) and ends 6 vh into its rest |
| Scan plane | a red `#c8372d` hairline round the product's box (1.4 px with `fwidth`) and a 3.5 % wash inside. Opacity in over the first 5 % of the rise, out over the last 7 % | reads as a surveyor's line, not a slab |
| Waiting | scan at −1: every fragment and its shadow discarded | the walls alone leave 37,000 px of the 80 and 4,200 px of the 30 showing at 1440 × 900 (measured in the demo) |
| Plan ink | drawn in from the product's back to its steps: the 80 at 0.02 to 0.08, the 30 at 0.38 to 0.45 | paper, plan, walls: the order the reveal tells |
| Wall drawing | each product's elevation on the wall behind it, drawn up to `k × (H + 0.1)` with its scan | the drawing and the building rise together |
| Trees | grow 0.12 to 0.27 (80), 0.27 to 0.43 (the stand), 0.52 to 0.66 (30), staggered over 55 % of the window, overshoot 1.4 | each quarter fills in after its cabin |
| Captions | full within 22° of the product's angle, gone by 38°, none in the first 16 to 30° | one name at a time, never mid-turn |
| Scroll | Lenis `lerp: 0.085`, `wheelMultiplier: 0.9`, then the turn follows the scroll at 7 per second | the model feels heavy, a flick glides |

Keep the ratios when you retime it: a rest is about a tenth of the track, each scan ends as its product lands or just after, and the passing beat between two rests is shorter than a leg to a rest.

## Build it

### 1. Build every product where the first stands, then turn it about the corner

```js
const CORNER = new THREE.Vector3(13.2, 0, 0)
function quarter(turn) {                       // a pivot at the corner, an inner group in front-position coordinates
  const pivot = new THREE.Group(); pivot.position.copy(CORNER); pivot.rotation.y = turn
  const inner = new THREE.Group(); inner.position.set(-CORNER.x, 0, -CORNER.z); pivot.add(inner)
  return { pivot, inner }
}
for (const S of [{ key: 'm50', turn: 0 }, { key: 'm80', turn: Math.PI / 2 }, { key: 'm30', turn: -Math.PI / 2 }]) {
  const { pivot, inner } = quarter(S.turn)
  inner.add(buildCabin(SPECS[S.key]))          // modelled at its own ox, oz on the first product's sheet
  scene.add(pivot)
}
```

Give each quarter its own copy of whatever sits under the first product (here the paper sheet with its plan), turned the same way. A pinwheel of four sheets meets at the walls. The same turn, for points, without three.js:

```js
// a point turned by phi about the vertical through the corner, the same turn as rotation.y = phi
const turnAbout = ([x, y, z], [cx, , cz], phi) => { const dx = x - cx, dz = z - cz, c = Math.cos(phi), s = Math.sin(phi)
  return [cx + dx * c + dz * s, y, cz - dx * s + dz * c] }
```

### 2. One number along the scroll, everything read off it

```js
const ss = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
const ss5 = t => t * t * t * (t * (t * 6 - 15) + 10)
const TURN_KEYS = [[0, 0], [0.2, 90], [0.3, 90], [0.43, 180], [0.57, 270], [0.67, 270], [0.88, 360], [1, 360]]
function turnAt(f) {                            // degrees, never going back
  let i = 0; while (i < TURN_KEYS.length - 2 && f >= TURN_KEYS[i + 1][0]) i++
  const [f0, d0] = TURN_KEYS[i], [f1, d1] = TURN_KEYS[i + 1]
  return d0 + (d1 - d0) * ss5(Math.min(1, Math.max(0, (f - f0) / (f1 - f0))))
}
const REVEAL = { m80: { plan: [0.02, 0.08], scan: [0.08, 0.2], trees: [0.12, 0.27] }, forest: { trees: [0.27, 0.43] },
                 m30: { plan: [0.38, 0.45], scan: [0.46, 0.6], trees: [0.52, 0.66] } }
const f = Math.min(1, Math.max(0, (scrollVh - LEAD) / 200))   // the turn's 200 vh, after a short lead on the first product
```

Because every state comes from `f`, scrolling back un-builds the cabins and un-grows the trees for free, and a check can jump to any `f`.

### 3. Turn the camera and the sun together

```js
// once: the shadow box round the product in view, 32 m across, the light 70 m out
const sc = sun.shadow.camera
sc.left = sc.bottom = -16; sc.right = sc.top = 16; sc.near = 30; sc.far = 130
sc.updateProjectionMatrix()      // three only does this itself when it first makes the map: a box set later is ignored without it

const Y = new THREE.Vector3(0, 1, 0)
const dolly = (phi, phone) => 1 + (phone ? 0.4 : 0.17) * Math.max(0, Math.sin(phi)) ** 2 - 0.1 * Math.max(0, -Math.sin(phi)) ** 2
function placeCamera(phi) {     // BASE: the first product's frame (the point it looks at, its direction, distance, rotation)
  camera.position.copy(BASE.look).addScaledVector(BASE.dir, -BASE.dist * dolly(phi, phone))
    .sub(CORNER).applyAxisAngle(Y, phi).add(CORNER)
  camera.quaternion.copy(BASE.quat).premultiply(new THREE.Quaternion().setFromAxisAngle(Y, phi))
  camera.updateMatrixWorld()
}
function placeSun(phi) {
  const d = SUN_DIR.clone().applyAxisAngle(Y, phi)                       // the same angle about the same axis
  const c = SC.clone().sub(CORNER).applyAxisAngle(Y, phi).add(CORNER)    // the shadow box follows the product in view
  sun.position.copy(c).addScaledVector(d, 70); sun.target.position.copy(c); sun.target.updateMatrixWorld()
  scene.environmentRotation.y = phi                                      // r162+: the sky's warm side turns too
}
```

Why not turn the model? Ferrow's house shader works out inside, outside and occlusion from world positions against the 50's outline, and so do the drawings on the walls, the paper and the shadow box. Turning the camera and the sun keeps every world-space effect valid and gives the same picture. Turn the camera alone and the light is wrong for every product but the first (step 8 has the measurement).

### 4. Hide each waiting product in its own shader, then scan it up

```js
// every material of one product shares one uniform: { value: -1 } hides it all, 9e3 hides nothing
function scanMaterial(material, scan) {
  material.onBeforeCompile = (sh) => {
    sh.uniforms.uScanY = scan
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vScanW;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 sw = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
          sw = instanceMatrix * sw;
          #endif
          vScanW = (modelMatrix * sw).xyz; }`)
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vScanW; uniform float uScanY;')
      // above the scan: gone. While scanning, back faces too, so a cut solid reads as a clean shell
      .replace('#include <clipping_planes_fragment>', 'if (vScanW.y > uScanY || (uScanY < 8e3 && !gl_FrontFacing)) discard;\n#include <clipping_planes_fragment>')
  }
  const key = material.customProgramCacheKey.bind(material)
  material.customProgramCacheKey = () => key() + '|scan'
  return material
}
// the shadow caster gets the height test only: the shadow pass draws the faces turned away from the light
mesh.customDepthMaterial = scanDepthMaterial(scan)   // MeshDepthMaterial({ depthPacking: RGBADepthPacking }), same patch, 'if (vScanW.y > uScanY) discard;'

// per frame
const k = ss(...REVEAL[key].scan, f)
cabin.scan.value = k >= 0.999 ? 9e3 : k <= 0.001 ? -1 : -0.05 + (ridge + 1.3 + 0.05) * k
plane.visible = k > 0.001 && k < 0.999
plane.position.y = cabin.scan.value
plane.material.uniforms.uA.value = ss(0, 0.05, k) * (1 - ss(0.93, 1, k))
```

The plane is a flat quad the size of the product's box (deck and steps included) with this fragment shader, from Ferrow's projection fronts:

```glsl
varying vec2 v; uniform float uA; uniform vec2 uSize; uniform vec3 uC;
void main(){ vec2 d = min(v, 1.0 - v) * uSize; float e = min(d.x, d.y); float w = fwidth(e) * 1.4;
  float ln = 1.0 - smoothstep(w * 0.5, w * 1.5, e);
  gl_FragColor = vec4(uC, uA * (0.035 + 0.85 * ln)); }
```

When products share materials (Ferrow's 30 and 80 use the 50's house materials), use a box instead of a uniform per product: `uniform vec4 uHb[4]; uniform float uHy[4];` and discard when the fragment is inside box `i` (in x and z) and above height `i`. The same test, one set of materials.

### 5. Paper, plan, walls

The reveal tells the order a building is made in. A product's plan draws in on its sheet first, from its back to its steps (a clipping plane across its length, its constant driven by `ss(...REVEAL[key].plan, f)`). Then the scan builds the product on the plan, while its elevation draws in on the back of the wall behind it, from the ground up (a clipping plane at `y = k × (H + 0.1)`). Then the trees round it grow. Sit those drawings 6 cm off the wall, not 3: paper walls are never quite flat.

### 6. Captions keyed to the angle

```js
const CAPTIONS = [{ at: 90, k: 'Ferrow 80' }, { at: 270, k: 'Ferrow 30' }, { at: 360, k: 'Ferrow 50' }]
const capAt = (deg) => CAPTIONS.map((c, i) => ({ i, o: (1 - ss(22, 38, Math.abs(deg - c.at))) * ss(16, 30, deg) })).reduce((a, b) => (b.o > a.o ? b : a))
```

Drive their opacity from the angle, not from a timer, so they stay in step when the visitor scrubs back. Without this, the transfer test's page kept a caption at 0.99 a third of the way into the turn.

### 7. The scroll, with or without Lenis

Any smoothed scroll value works. Ferrow uses Lenis and then lets the turn follow it. Plain native scroll with the same follow is enough, and it is what the transfer test's page used when Lenis was not allowed:

```js
let sD = 0, last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(0.25, Math.max(0, (now - last) / 1000)); last = now   // the rAF timestamp, never Date.now()
  const s = scrollY / (innerHeight / 100)                                  // native scroll in vh (or Lenis's)
  sD += (s - sD) * (1 - Math.exp(-7 * dt))                                 // the turn follows at 7 per second
  apply(Math.min(1, Math.max(0, (sD - LEAD) / 200)))
  renderer.render(scene, camera)
}
```

A demo's autoplay plays the whole turn once (18 vh a second, about 12 s) by setting the scroll, and any wheel, touch or key hands it back. A hook for checks that jumps to an `f` should hold that `f` until the page is scrolled: otherwise the follow drifts it by the rounding of `scrollY` to whole pixels between two measurements.

### 8. Check the light by measurement

Seen from each product's own frame (the inverse of its pivot's world matrix), the camera's forward vector and the sun's direction at its rest must equal the first product's at 0°. In the demo both differ by 0.000°, and the median brightness of the paper under each cabin is 218 at all three rests, the deck 169, 168 and 171. With the sun left where it was for the 50, the 80's larch drops from 202 to 153 (it sits in the section wall's shadow) and the 30's roof from 89 to 66 (it shows the camera its shaded side).

## Adapt it

The layout, the turn and the scan carry over. The products, the walls and the keys change.

**Three sofa sizes in a showroom maquette** (2-seat, 3-seat, corner). The walls become two oak partitions on a pale plinth. Model each sofa against the backdrop partition at the same offset, so the same frame fits. The corner sofa plays the 80: dolly it out about 15 % and give it the longer scan. Swap the warm low sun for a soft studio key at about 40°, which still has to turn with the camera, or the partitions throw their shadow over the second sofa.

**Apartment types in a residential scheme** (studio, two-bed, three-bed). The maquette is a floor plate on a table, the walls are two cut sections of the building. The scan rises from the slab to the ceiling (about 3 m, plus 0.5 m for the parapet) and the plan draws in first, room by room. Four types use all four quarters: drop the passing beat at 180 and rest there too, with keys at 0.16, 0.24, 0.4, 0.48, 0.64, 0.72 and 0.9.

**Garden rooms or tiny homes from one maker** (S, M, L). This is the remix in [demo/PROMPT.md](demo/PROMPT.md): concrete walls, a sage and charcoal palette, the copy on the right. Keep every number in the table.

Copy over pale walls and paper needs its own ground, because the background under it changes with every quarter: the demo sets its intro on a paper title block, the transfer test's page put dark panels behind its copy.

More than four products needs more than four quarters: lay them out every 360°/n with a partition between each pair, and the dolly becomes a factor per product rather than a sin² blend.

## Expensive gotchas (symptom first)

- **The second and third products arrive dark or flat.** Only the camera turned. The low sun stayed where it was for the first product, so Ferrow's 80 lands in the section wall's shadow and the 30 shows its shaded side. Turn the sun by the same angle, with the shadow box and `scene.environmentRotation`. Claude's first plan on 23 November was the reverse, turning the model under a fixed sun: the same picture, but it breaks every world-space shader.
- **Half-built products peek past the wall ends at the first view.** Ferrow's first try (v5, 23 November) built the 30 and the 80 with the 50, out of sight behind the walls. Out of sight was not true: the 30 ran past the sheet's left edge and the 80's far end showed over the section wall's corner. Hide each one completely (scan at −1) until its own scan, timed to its turn. The demo's First try switch shows it, and the check measures 41,000 px of the two at 1440 × 900.
- **A product shows as black boxes while it scans.** The cut solids show their insides. Drop back faces while the scan runs (`uScanY < 8e3 && !gl_FrontFacing`). Ferrow: "That one line made the scan look clean."
- **A hidden product's shadow lies on the paper before it exists.** The shadow pass does not run your colour shader. Give every scanned mesh a `customDepthMaterial` with the same height test. Leave the back-face rule out of it: the shadow pass draws the faces turned away from the light, and the shadows would vanish while it scans.
- **The second product wears the first one's materials** (the 30 and the 80 came out in pale spruce, v5). A world-space shader decided "outside" from the 50's outline. Turning the model would break the rest the same way, which is why the camera turns.
- **The 80 stood on the 50's title block.** The first product's sheet folded under it. Each quarter needs its own sheet, turned with its product.
- **A drawing on the back of a wall shows in patches.** It sat 3 cm off a paper wall that is not perfectly flat. 6 cm cleared it.
- **The environment does not turn with the sun** (Ferrow, on three r160). `scene.environmentRotation` arrived in r162. On older versions, rebuild the PMREM per rest or keep the sky symmetric round the vertical.
- **The long product does not fit a phone.** Ferrow dollies the 80 out 40 % on a tall screen instead of 17 %. Measure its screen box at the rest.
- **The camera's bearing from the corner drifts during the turn.** That is the dolly moving it along the view direction, and it is fine. Check that the camera's heading and the sun's bearing turn together, not the camera's position.
- **A recorded take runs late.** Drive the animation from the `requestAnimationFrame` timestamp, never `performance.now()` or `Date.now()`. Chrome's `Animation.setPlaybackRate` (what `scripts/shoot.mjs` uses) slows the rAF timestamps too, so a demo on rAF time records frame-exact with no clock of its own.
- **The first screen shows nothing happening, or the turn ends without settling.** A token nudge on load (out a few degrees and back) teaches nothing, and an ease with no flat stretch at 360 never lets the first product rest again. Both happened on the page built without this skill. Play the whole turn once and keep the keys' rests at 90, 270 and 360.
- **A fast scroller races past the names.** Sam asked for a reading hold on the captions (r23), tried it and switched it back the same day. If you need one, put `scroll-rests` on top and keep it off by default.

## Cost

| | |
| --- | --- |
| Turn | one rotation of the camera and the sun per frame, nothing rebuilt |
| Scan | one comparison and a possible discard per fragment of the scanned products, colour and shadow passes. No extra render target |
| Waiting products | still drawn, then discarded. With heavy products, set `visible = false` while the scan is at −1 |
| Demo | 15,000 triangles and 33 to 36 draw calls with the shadow pass, the three cabins built in 16 ms. Frame time not measured on a real GPU |

Ferrow's whole maquette is 316,000 static triangles, and the turn adds nothing to that.

## Verify

- At the first view, a flat mask render with the same scan test finds 0 px of each waiting product. With the scan off, the walls alone let some show (desktop).
- The turn never goes back over the track and rests at 90, 270 and 360.
- The camera's heading minus the sun's bearing stays constant to 0.01° over the whole turn.
- At each rest, the camera's forward and the sun, both in the product's own frame, match the first product's (under 0.05°), the screen box sits within 8 % of the first's, and the paper and deck brightness match within 3 % and 5 %.
- During a scan the highest pixel of the product sits at the scan height (within 10 cm). The 80 is whole exactly at 90°.
- Sun fixed darkens the 80's cladding and the 30's roof by more than 15 %.

`node scripts/check-demo.mjs agent-skills/3d/quarter-turn-maquette` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)). The demo sources are in [demo/src/](demo/src/): `turn.js` (the numbers, no three.js), `scan.js` (the shader patch and the plane), `maquette.js` (the model), `main.js` (the page).
