---
name: frozen-burst
description: Turn a change of scene into one continuous object. A 3D product blows apart in slow motion on its own clock and freezes mid-air, and at the next stop of the scroll the same parts start in that exact scattered pose and fly back together, so the new shot reads as the moment rewound instead of a cut. One spec per part (direction, travel, spin) and one drag curve pose both copies, played forward on real time and backwards on scroll. Three.js, no physics engine. Use for an exploding product frozen in time, a slow-motion explosion or exploded view that freezes in mid-air, parts flying apart and then reassembling, an implode or self-assembling product on scroll, a burst played in reverse into the next section, a frozen moment on a scroll page, a transition between two 3D shots of the same object, or when "the product is whole again and it reads as a cut".
---

# Frozen Burst

A product comes apart in slow motion and holds still in mid-air. At the next stop its parts start in that same pose and fly home as the visitor scrolls in. Three.js r180 and plain JavaScript: no physics engine, no animation library, no baked animation. The technique itself is about 60 lines, [demo/src/burst.js](demo/src/burst.js).

Extracted from Chronos · Frozen in Time, a dark luxury watch page that is one frozen second. The hero watch had to burst and hold still, and the next chapter had to be the same watch, not a new one. The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the exploded view is the destination, layers lifting along one axis for a study (`explode(t)` in `procedural-watch`, or `exploded-view-flight` in this repo), a surface should crumble into grains around the pointer (Meng's `hover-particle-dissolve`), a structure should build itself from a wireframe (Meng's `3d-construction-sequence`), or only the colourway changes between shots (`colour-sweep`). This one needs an object made of separate parts that each know their home, and a page with at least two stops where that object shows. With one stop, a plain explode and assemble is enough.

## The mechanism

Both the burst and the rewind are the same function of one number. Each part sits at `home + dir × speed × tr` and turns by `spin × tr` about its own axis, where `tr` is the travel, 0 at home and 1 at the end of the burst. The burst feeds that function real time. The next copy feeds it the scroll, running backwards. Because the rewind starts where the freeze ended, the eye reads one object across the change of scene.

- **One spec per part.** Direction, travel in mm, spin axis and spin, drawn once from a seeded random, so the explosion is the same on every visit and both copies can share it.
- **Two clocks.** Scrolling past a trigger arms the burst, then real time plays it to the freeze at its own pace and holds it there. The scroll only moves the camera. A scrubbed explosion moves when the finger moves, so it never feels like time stopping on its own.
- **The rewind is the burst backwards.** The copy at the next stop uses the same specs, the same travel curve and the same rest rotation (its wheels at the angle the hero's froze at). It starts at exactly the frozen pose and lands home as the camera arrives. Its second runs back one second while it does.

Swap the watch for a sneaker and the dark hall for a white studio and this still holds. Take away the shared pose and the second stop is just a whole product again, which is what both blind judges called a cut.

## Numbers (Chronos final)

| Part | Value | Why |
| --- | --- | --- |
| Burst length | 4.6 s of real time from the trigger | slow motion you can follow layer by layer, then it settles and holds (the page's journal: "about four seconds") |
| Playback curve | `e = 1 - (1 - u)²` on the clock, then drag `tr = (1 - e^(-2.4 e)) / (1 - e^(-2.4))` | squared, not cubed: the parts are visibly travelling for longer (draft 5). Drag lands each one softly |
| Trigger | once the lens has turned to three quarters (demo: 0.10 of the scroll) | started face-on, everything flew straight at the camera and nothing seemed to move |
| Travel per layer | crystal 110 mm, hands 88 to 96, dial 70, bezel screws 70, balance 66, motion works 64, train 60, bridges 56, bezel 52, caseback screws 50, crown 46, barrel 44, caseback 38, plate 24, case 0 | front layers fly furthest, the case stays put as the reference, so the burst reads in assembly order |
| Spread per part | 0.72 to 1.28 of its layer's travel | parts of one layer separate instead of moving as a block |
| Spin (largest, either way) | screws 1.2 to 1.4 rad, crown 1.3, balance 1.2, hands 1.0 to 1.3, train 1.0, motion works 0.9, barrel 0.6, bridges 0.5, crystal 0.35, caseback 0.3, dial 0.28, bezel 0.22, plate 0.18, case 0 | small parts tumble, big parts barely turn, so the big shapes stay readable |
| Direction | the part's own axis of travel, plus `0.045 × distance from the axis` (module), plus `0.028 × home xy`, plus ±0.175 sideways at random, normalised. Seed 7 | a wider fan, so parts cross the frame instead of stacking toward the lens |
| Bracelet | halves hinge off the lugs (8 mm, 0.7 rad, up and down), clasp straight back 52 mm | at 5 mm the caseback flew back into the loop and the layers read as tangled (Sam, 20 Nov) |
| Watch time in the burst | ramps over 0.45 s from 1× to a quarter of the burst's speed (about 1/9×), down to 0× at the freeze | the balance slows with the explosion instead of stopping dead |
| Scrolled back above the trigger | the burst plays back 2.5× faster | scrolling back up undoes it in under 2 s instead of replaying it |
| Scroll smoothing | `sD += (s - sD) × (1 - e^(-3.4 dt))` | the rewind reads the smoothed scroll, so it lands softly however the wheel moves |
| Rewind stretch | the travel from the burst to the next stop, ending before the camera rests (demo: 0.60 to 0.90 of the scroll, rest at 0.94) | whole before the camera stops, so the rest shows a still, ticking watch |
| Rewind curve | smootherstep of the scroll progress, then `tr = travel(1 - a)` | the burst slowed under drag, so backwards the parts gather speed toward home and land softly |
| Rewind start | 0.6 of the hero's travel on Chronos (positions only, spin in full). The demo uses 1.0 | Chronos: "enough to read as the same explosion, close enough that the scattered watch still fits the frame as the camera comes in" |
| Timecode | Rewind, −1×, one second back while the parts fly home | one second before the burst, the watch was whole |
| Lens clearance | the path out of the burst stays over 1.2 units (25 mm) from every open part. Demo: 7.3 units at the closest | the first path flew through the bracelet loop, "a pile of grey tiles" |
| Shadow box | half-width 6 units while a watch is open, 2.3 when whole | the shadow-only key light has to cover the scattered parts |

When you retime it, keep the order: the burst finishes before the camera leaves, the frozen pose holds for a beat (about 1.5 s in the demo's take), and the rewind ends before the camera comes to rest.

## Build it

The demo's [burst.js](demo/src/burst.js) holds steps 1 to 4 as a module. Its [main.js](demo/src/main.js) is the page around it.

### 1. A home and a spec for every part

Every part needs a home (its position in the whole object) and a unit direction of travel. Then one spec each:

```js
export function burstSpecs(parts, { speed = {}, spin = {}, fan = .028, jitter = .35, seed = 7, override = {} } = {}) {
  const rnd = seeded(seed)   // a small LCG: the same explosion on every visit
  return parts.map(p => {
    const travelMm = (speed[p.layer] ?? 20) * (.72 + .56 * rnd())
    const axis = new T.Vector3(rnd() - .5, rnd() - .5, rnd() - .5).normalize()
    const turn = (spin[p.layer] ?? .5) * (rnd() * 2 - 1)
    const dir = p.burst.clone().add(new T.Vector3(p.home.x, p.home.y, 0).multiplyScalar(fan))
      .add(new T.Vector3(rnd() - .5, rnd() - .5, 0).multiplyScalar(jitter)).normalize()
    const o = override[p.name]   // parts that must open their own way (the bracelet)
    if (o) return { dir: new T.Vector3(...o.dir).normalize(), speed: o.speed, axis: new T.Vector3(...(o.axis || [1, 0, 0])).normalize(), spin: o.spin }
    return { dir, speed: travelMm, axis, spin: turn }
  })
}
```

Draw the random numbers in a fixed order, overridden parts included, so a seed always gives the same burst. The watch from `procedural-watch` already carries `home` and `burst` on each of its 29 parts.

### 2. One pose function for both copies

```js
export const travel = e => e <= 0 ? 0 : e >= 1 ? 1 : (1 - Math.exp(-2.4 * e)) / (1 - Math.exp(-2.4))

export function pose(objects, homes, base, specs, tr, spread = 1) {
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i], s = specs[i]
    o.position.copy(homes[i]).addScaledVector(s.dir, s.speed * tr * spread)
    o.quaternion.setFromAxisAngle(s.axis, s.spin * tr).multiply(base[i])   // burst turn on top of the rest rotation
  }
}
```

`base[i]` is the part's rotation at rest, the ticking wheels and hands included: `homeQ[i] × Rz(tick angle)`. Compose the quaternion yourself every frame. Never write `rotation.z` on a part whose quaternion you also write (see the gotchas).

### 3. Real time drives the burst, scroll drives the camera

```js
const PLAY = 4.6
function stepBurst(clock, dt, armed, reduced) {
  if (reduced) return armed ? PLAY : 0
  return armed ? Math.min(PLAY, clock + dt) : Math.max(0, clock - dt * 2.5)
}

// every frame
sD += (s - sD) * (1 - Math.exp(-dt * 3.4))                 // the smoothed scroll
burst = stepBurst(burst, dt, sD >= BURST_AT, reduced)      // armed by the scroll, played by the clock
watchTime += dt * clockRate(burst)                         // the watch's own time slows and stops with it
tick(hero, watchTime)
pose(hero.kids, homes, hero.base, specs, travel(1 - (1 - burst / PLAY) ** 2))
```

`clockRate` is 1 before the burst, ramps over 0.45 s down to `0.25 × 2(1 - u) / PLAY`, and is 0 once frozen. Clamp `dt` to 0.1 s, so a dropped frame doesn't skip half the explosion.

### 4. The next stop: the same pose, backwards

Clone the object (sharing geometry and materials) and place it at the next stop. Pose it with the same specs, the travel running backwards on the smoothed scroll:

```js
const smoother = x => { const t = Math.max(0, Math.min(1, x)); return t * t * t * (t * (t * 6 - 15) + 10) }
const a = smoother((sD - FROM) / (TO - FROM))              // 0 scattered, 1 whole
tick(next, watchTime - a)                                  // its second runs back while it assembles
pose(next.kids, homes, next.base, specs, travel(1 - a), SPREAD)
```

`homes` are local to each copy, so the same numbers pose a copy anywhere. At `a = 0` the next copy matches the frozen hero part for part, position and rotation, because every input is the same. Once `a` reaches 1, let it tick from `watchTime - 1` onward: a whole watch is alive again. Without the rewind (the first try), the next copy is simply whole.

### 5. Keep the rewind in frame

The rewind is wasted if the camera is still turning when it happens. On Chronos the path out of the burst was "already looking up toward the movement, so the next watch is in frame early". The demo does the same with two extras on its camera key:

- `lead: 0.44`: the look target reaches the next stop by 44% of the move, while the camera's position eases over the whole of it.
- `via`: the camera bends through a pulled-back point (a quadratic curve), so the scattered copy fits the frame while it is at its widest.

Then start the rewind once the copy is in frame (0.60 of the scroll, the move runs 0.50 to 0.94). If the next stop has to be framed close, start from a share of the burst instead (`SPREAD = 0.6` on Chronos). Move the shadow-only key light to whichever copy the camera is nearest, with a 6 unit box while that copy is open.

### 6. A timecode, if the page has one

The page's timecode showed the watch's own time to the millisecond and what the second was doing: Running 1×, Slow motion 1/29×, Frozen 0×, Rewind −1× (stepping back a second). Sam later removed it from the page. The demo keeps it in its panel, because it makes the two clocks visible. If a page keeps one, the first try is easy to spot: a whole watch ticking under a timecode that still says Frozen.

### 7. Reduced motion

Show the frozen burst at once (`burst = PLAY` as soon as the trigger has passed) and keep the next copy simply whole, with no rewind, as the page did. Nothing animates, and moving the scroll moves the camera without easing.

## Adapt it to another page

What carries over unchanged: the spec per part, the pose function, the two clocks, the drag curve and the rewind. What changes is the parts table and the framing.

- **A sneaker.** Parts: outsole, midsole, insole, upper, tongue, heel counter, laces as five or six segments. The outsole is the reference (travel 0, like the case). Directions follow each layer's normal: the sole layers drop, the upper lifts, the laces fan out sideways. Laces and eyelets get the big spins (1 to 1.4 rad), the sole layers almost none. Next stop: the side profile, where the shoe assembles from the same scatter before a close-up of the sole.
- **A camera lens.** Parts: the glass groups, the aperture blades, the focus and zoom rings, the barrel. Keep the fan small (`fan` 0.01) so the elements stay near the optical axis and the burst reads as an optical diagram. The blades spin like screws, the glass barely at all. Pale tumbling glass reads as white plates (the crystal did), so dim its reflection while it flies. Next stop: the lens rewinds onto a camera body.
- **A burger in layers.** The bottom bun is the reference. The top bun travels furthest straight up, the fillings fan out sideways with small tilts (0.1 to 0.3 rad), never tumbling, because a spinning patty reads as a joke. Freeze at the moment it would be bitten, then rewind it onto the plate in the menu section.
- **A perfume bottle (mind the taste).** A luxury house won't want its bottle shattering. Split it along its real seams instead: cap, collar, atomiser, bottle, and the juice held as a still column. If it must be glass shards, keep them few, large and slow, keep every edge away from the lens (measure it), and let the rewind make it whole, so it reads as made rather than broken.

For any of them, write the parts' homes in the object's own frame and give each part a direction you would draw on a sketch. The random terms only add life on top.

## Expensive gotchas (symptom first)

- **The next stop reads as a cut.** The product is whole again where the burst was a moment ago. Both blind judges said it ("the watch is whole again by d09"), and the page's timecode said Frozen while the picture didn't. That is the first try, behind the demo's "Whole again" switch. The rewind is the fix.
- **The burst happens and nobody sees it move.** It started while the lens was a face-on telephoto, so everything flew straight at the camera, and by the time the camera swung round the parts had stopped (Chronos draft 4). Trigger it once the lens has turned to three quarters, and use the squared playback curve so the parts travel visibly for longer.
- **The explosion feels scrubbed, never like time stopping.** It was tied to scroll position. Give it its own clock and let the scroll only arm it.
- **The rewind happens out of frame.** In the demo's first build the camera's look and position moved together, so mid-move it looked at empty space between the stops, and the next frame the watch was whole. Lead the look, pull the camera back while the copy is widest, and start the rewind once the copy is in frame.
- **Parts jump at the start of the rewind.** The next copy was posed from its own random numbers, a recomputed pose or a lerp toward home. Use the same specs, the same curve and the same rest rotation (wheels at the frozen time). The check measures the gap at the start of the rewind: it must be 0.
- **Parts overshoot home or wobble back out.** A back or elastic easing on the rewind. Smootherstep and the drag curve only ever move toward home. The check measures the largest step away from home: 0.
- **Wheels and hands turn on a tilted axis after the burst.** The burst wrote the quaternion, three.js decomposed it into Euler angles, then the tick wrote `rotation.z` on top of the leftover x and y. Compose `burst turn × home rotation × tick` into the quaternion yourself every frame.
- **Layers tangle in the burst.** The caseback flew straight back into the bracelet loop and the clasp showed through it (Sam, 20 Nov). Open the parts that would collide their own way (the `override` table) instead of retuning the random fan.
- **The camera flies through the burst.** The path out of the burst passed through the bracelet's loop, "a pile of grey tiles" to the judges. Measure the camera's distance to every part's box (in the part's own frame, so a turned part counts right) along the whole path. Chronos kept over 1.2 units.
- **The scattered copy's recesses glow, or shadows stay on the other watch.** The shadow-only key light still sat on the first copy with a small box. Move it to the copy in view and widen the box to 6 units while that copy is open.
- **The frozen watch's hairspring still breathes.** The hairspring's swing is one shared uniform. Drive it from the copy the camera is nearest.
- **A recorder counts from page load and every still is early.** The demo builds the watch for 4 s before its hook exists, so `scripts/shoot.mjs` fell back to load time. Set `window.__frozen = { ready: null }` before the build, then the real hook with `ready` once the take starts.
- **A recorded take shows the burst out of step.** The burst runs on `requestAnimationFrame` and `performance.now`, which a CSS playback rate does not slow. Record it with a stepped clock.

## Cost

Measured in headless Chrome at 1440 × 900 on an M1 Max, with other headless Chromes running:

| | |
| --- | --- |
| One step (both clocks, two ticks, both poses, the camera) | about 0.02 ms for 2 × 29 parts |
| A drawn frame | 4.9 to 6.2 ms with the shadow map redrawn, 280 to 282 draw calls (one copy in view and the shadow pass. three.js culls the copy out of frame mesh by mesh) |
| Memory | the second copy shares every geometry and material (`watch.clone`), so it costs its scene graph only |
| Build | the watch, 3.9 to 4.3 s. The burst adds nothing measurable |

With both copies in frame the draw calls roughly double. Not measured: real phones, and objects with hundreds of parts, where `pose` would still be cheap but the draw calls would not.

## Verify

- The take runs in order: running, burst, frozen, rewind, whole.
- At the freeze every part sits at `home + dir × speed` and doesn't move while frozen.
- The next copy, before it moves, matches the frozen hero part for part: 0 mm, 0 rad, each in its own frame.
- During the rewind no part ever steps away from home, and it ends within 0.001 mm and 0.001 rad of home.
- The camera never comes within twice its near plane of any part, frozen or flying.
- With the scroll held still past the trigger, the burst still plays to the freeze. Scrolled back, it plays back in under 3 s.
- The first try shows a whole watch while the timecode says Frozen.
- Reduced motion shows the frozen burst at once, nothing moves, and the next watch is simply whole.

`node scripts/check-demo.mjs agent-skills/3d/frozen-burst` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)).
