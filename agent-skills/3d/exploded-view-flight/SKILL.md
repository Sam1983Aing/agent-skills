---
name: exploded-view-flight
description: Fly a scroll-driven camera into a product's exploded view and through its layers, with a stop and a name at each one. The product opens along one axis (whatever is in the way leaves first, across the axis), the camera goes in at the back, rests on each layer while its name and one line on what it does appear, and leaves past the front to a calm view of the whole stack. The route is data, a target on the axis and a place to stand per layer, laid along the scroll with an eased move between stops, so the camera stands still on every layer and only moves between them. Each name sits on a point of its layer the camera can actually see. Use for an exploded view, an anatomy or "how it's made" section, a product teardown, "fly through the layers", "enter the exploded view from the back", a camera path with stops, labelled parts on scroll, a watch, sneaker, phone, speaker or building shown layer by layer in Three.js.
---

# Exploded View Flight

A camera flight through an opened product: in at the back, a stop per layer with its name, out past the front. Three.js r180, a route written as data, Lenis for the scroll, DOM labels. The route math ([demo/src/flight.js](demo/src/flight.js)) has no three.js in it.

Extracted from Chronos · Frozen in Time, a dark luxury watch page, where the anatomy chapter flies through the exploded Calibre C.01 from the caseback to the sapphire crystal. Sam asked for it in c02: "enter the exploded view from the back... and exit from the sapphire crystal", with "some kind of text telling what each element is". The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:**
- the parts should fly into place rather than be visited (`3d-construction-sequence` in Meng To's repo), or the camera tours the rooms of a place with a floor plan (`3d-virtual-tour`).
- the page is a whole scroll world with chapters, light and atmosphere (`build-threejs-scroll-worlds`). This skill is one chapter of such a page.
- fast scrollers race past the stops and the names never show: add `scroll-rests` on top, which holds the scroll by time. This skill holds it by distance.
- you need the watch itself: `procedural-watch` builds it, and this demo imports it.

It needs a product that opens along one axis and a 3D scene. A row of still renders with captions does the same job for less if nothing has to move.

## The mechanism

The route is a list of keys, each a point on the product's axis to look at and a direction to stand in. The keys are laid end to end along the scroll, and a stop is a key with a length of scroll during which the camera does not move. Between two stops the scroll is eased with one half cosine over the whole move, so the camera's speed falls to zero on the way into every stop and rises from zero on the way out. The names are keyed to the same stops: in just before the camera settles, gone just before it leaves.

Swap the watch for a sneaker or a phone, the dark page for a white one, and the sentence still holds. Take away the stops and you have a fly-through where every name shows while the camera is moving. Take away the route's directions and you are back at the first try: one angle where the layers hide each other.

## Numbers (Chronos c02, approved in round 11)

World units are the page's (1 unit = 21 mm, the case is 44 mm across, its bezel 1.15 units in radius).

| Part | Value | Why |
| --- | --- | --- |
| Stops | 6: caseback, mainplate (and barrel), wheel train (and balance), bridges, dial (and hands), crystal | the order the watch is built in, as the copy says ("In the order it was built.") |
| Scroll per stop | rests 41 vh (46 × 0.9), moves 50 vh (55 × 0.9) to the next | long enough to read a name and a line, short enough to keep going |
| Way in | the closed watch from straight behind for 45 vh, then 126 vh to the first stop while it opens | the opening needs room before the camera arrives |
| Way out | 63 vh from the crystal to the whole stack, which rests 90 vh | a short turn, not a half turn |
| Between stops | position eased by `0.5 − 0.5 cos(π f)` over the whole move, waypoints included | speed is exactly zero at each stop and peaks halfway |
| Camera | 2.45 to 3.6 units off the axis (2.1 to 3.1 bezel radii), fov 30, lens shift 0.14 to the right | close enough to fill the frame with one layer, never inside the bezel |
| Side | round the left of the stack | the crown sticks out on the right |
| A flat layer | stand 30° behind it, not beside it (the plate stop: dir −1, 0.2, −0.55) | a disc seen edge-on is a bar |
| Whole stack | 34° off the axis from the dial's side, frame 0.86 of the stack's diameter, a calm key | at 52° the lens stood behind a pier. Calm: the move out cannot swing back |
| Opening | from 4 vh after the closed view to 4 vh into the first layer stop. Bracelet over the first half, straight up and down 300 mm. Layers from 30% to 100%, along the axis at 0.9 of the module's spacing | it leaves across the axis before the layers lift, so it never passes through one |
| Names | in from 8 vh before a stop to 6 vh after it lands, a second name 6 vh later, out from 8 vh before the move to 6 vh after | they never show while the camera moves fast |
| Copy | out from 2 to 14 vh after the first stop, back from 16 to 4 vh before the whole stack | Sam: "just hide it... Not like low opacity in between" |
| Scroll | Lenis duration 1.5, wheel 0.9, then the flight follows the scroll at a rate of 3.4 per second | one more layer of weight, so a flick glides |
| Phones | 1.45 × further, no sideways shift, the whole stack turned upright (roll 90°, frame 0.7) | a tall screen holds a standing stack |

Keep the ratios when you retime it: a stop rests a little less scroll than the move to the next, the names fade inside the stop, and the way in is long enough for the product to open.

## Build it

### 1. Open the product along one axis, in two steps

```js
// Whatever would cross the layers leaves first, across the axis (the bracelet up and down, out of the shot).
// Only once it is mostly clear do the layers lift along the axis.
const smooth = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t) }
function explodeTo(t) {
  const tb = smooth(t / .5), tl = smooth((t - .3) / .7)
  for (const p of parts) {
    if (p.layer === 'bracelet') { p.object.position.copy(p.home).addScaledVector(p.out, tb); p.object.visible = t <= .55 }
    else p.object.position.copy(p.home).addScaledVector(p.study, tl * .9)   // p.study: this layer's step along the axis
  }
}
```

Give each layer its own step along the axis (the watch's back −16 mm, plate 20, barrel 32, wheels 38 to 54, balance 60, bridges 72 to 87, dial 104, hands 113 to 119, crystal 128). An even stack reads as an engineering drawing. Drive `t` from the scroll: 0 at the closed view, 1 by the time the camera reaches the first layer.

### 2. Write the route as data

```js
// at: the point on the axis this stop looks at. dir: where the camera stands, seen from there. dist: how far.
const STOPS = [
  { id: 'enter',   at: [0, 0, -.4],    dir: [-.55, .2, -1],    dist: 3.6,  go: 60 },             // a waypoint, no stop
  { id: 'back',    at: [0, 0, -.55],   dir: [-.95, .25, -.75], dist: 3.5,  hold: 46, go: 55 },
  { id: 'plate',   at: [0, 0, 1.05],   dir: [-1, .2, -.55],    dist: 2.6,  hold: 46, go: 55 },   // 30 degrees behind the plate
  { id: 'train',   at: [0, -.05, 2.3], dir: [-1, .35, -.05],   dist: 2.45, hold: 46, go: 55 },
  { id: 'bridges', at: [0, 0, 3.6],    dir: [-1, .3, .3],      dist: 2.45, hold: 46, go: 55 },
  { id: 'dial',    at: [0, 0, 4.85],   dir: [-.9, .25, .65],   dist: 2.6,  hold: 46, go: 55 },
  { id: 'crystal', at: [0, 0, 5.8],    dir: [-.35, .15, 1],    dist: 2.6,  hold: 46, go: 70 },
]
const LABELS = [
  { key: 'plate', layer: 'plate', text: 'Mainplate', sub: 'The base every part is built on' },
  { key: 'plate', layer: 'barrel', text: 'Barrel', sub: 'The mainspring, 46 hours by hand' },
  // ...one or two per stop
]
```

How the directions were chosen, in the order that matters:
- **Targets on the axis**, each near the layer it names, so the layers either side frame it.
- **Swing the direction from behind to in front** as the stops go forward. The camera starts behind the back (dir z −0.75), passes beside the train (z −0.05) and ends in front of the crystal (z +1). That turn is what makes it read as going through.
- **One side only**, the side with nothing sticking out.
- **Never edge-on to a flat layer.** Step 25 to 35 degrees off its plane.
- **Distance in product radii.** Two to three times the widest ring's radius keeps the camera outside it at every stop and in between (step 7 checks it).
- **Then a calm overview** from the front side, framed on the opened stack's bounding sphere.

### 3. Lay the keys on the scroll ([flight.js](demo/src/flight.js))

```js
import { keyFrom, makeTrack } from './flight.js'
const track = makeTrack([
  keyFrom({ id: 'closed', target: [0, 0, 0], dir: [0, -.0001, -1], fov: 24, dist: 6.6, hold: 50, go: 80 }),
  ...STOPS.map(o => keyFrom({ id: o.id, target: o.at, dir: o.dir, dist: o.dist, fov: 30, ox: .14, hold: o.hold || 0, go: o.go })),
  keyFrom({ id: 'stack', target: sphere.center.toArray(), dir: [-.5, .3, .85], fov: 24, frame: sphere.radius * 2 * .86, ox: .17, hold: 100, calm: true }),
], { scale: .9 })   // hold and go in units of 0.9 vh
```

`keyFrom` turns a direction into yaw and pitch, and a `frame` (the width of world the lens holds) into a distance. `makeTrack` lays the keys end to end and gives `map(s)` and `at(s)`. The heart of `map`:

```js
// s between stop a (its rest ends at s0) and the next stop b (its rest starts at s1):
const f = (s - s0) / (s1 - s0)
const se = s0 + (.5 - .5 * Math.cos(Math.PI * f)) * (s1 - s0)   // one ease over the whole move, waypoints included
// then find the segment se falls in and return a fractional key index
```

`sample(idx)` runs Catmull-Rom through the keys for the target, yaw, pitch, roll and the log of fov and frame. Two guards in it:
- **calm**: a key left with no velocity. The curve's previous point is replaced by the next one, so the slope out of it is zero.
- **flat at turning points**: if a channel turns round at a key (the keys either side lie on the same side of it), its tangent there is zero. Without it the look point swung 0.08 units past the crystal and came back, because the next key looks back at the middle of the stack.

Take each yaw the short way round from the one before, or the camera spins a full turn between two keys (`makeTrack` does).

### 4. Drive the camera from the scroll

```js
const lenis = new Lenis({ duration: 1.5, smoothWheel: true, wheelMultiplier: .9, autoRaf: false })
let sD = 0, last = performance.now()
function frame(now) {
  requestAnimationFrame(frame)
  const dt = Math.min(.05, (now - last) / 1000); last = now
  lenis.raf(now)
  const s = scrollY / (innerHeight / 100)                    // the scroll in vh
  sD += (s - sD) * (1 - Math.exp(-dt * 3.4))                  // the flight follows at 3.4 per second
  const c = track.at(sD)
  stage.view({ yaw: c.yaw, pitch: c.pitch, roll: c.roll, distance: c.distance, target: c.t, fov: c.fov, offset: [c.ox, c.oy] })
  explodeTo(ramp(sD, track.H1('closed') + 4, track.H0('back') + 4))
  placeLabels(sD)
  render()
}
```

The page is as tall as the track (`track.length` vh plus one screen). `stage.view` places a camera from yaw, pitch, roll, distance and a lens shift (the procedural-watch stage, or Chronos `applyCamera`): position = target + (sin yaw cos pitch, sin pitch, cos yaw cos pitch) × distance, `lookAt`, `rotateZ(roll)`, `setViewOffset` for the shift.

### 5. Name each stop, on a point the camera can see

```js
const show = track.labelShow(sD, label.key, nth)   // in from h0 - 8 to h0 + 6 (+6 per name), out from h1 - 8 to h1 + 6
```

Chronos pointed each name at its layer's pivot (the middle of its parts' origins) and moved two by hand when the judges found them on the wrong part. Measure it instead, once per stop, with the camera standing there:

```js
// The first surface the line of sight to the dot meets must be the layer's own (its own glass counts).
function sight(layer, at) {
  const from = camera.getWorldPosition(new Vector3()), dir = at.clone().sub(from), d = dir.length()
  ray.set(from, dir.normalize()); ray.far = d + .12                      // 2.5 mm past the dot
  const hit = ray.intersectObjects(meshesExceptOthersGlass(layer), false)[0]
  const by = hit && layerOf(hit.object)
  return { hidden: hit && by !== layer && hit.distance < d - .02 ? by : null, on: by === layer }
}
```

If the pivot fails (another part in front, or it floats over a gap like the centre of a skeleton dial), slide the dot to the nearest point of that layer on screen that passes: take the layer's vertices, keep one per 14 px cell, sort them by distance to the pivot's projection, test in order. Store the point in the watch's frame as an offset from the part's position, so it stays put while a wheel turns under it. On the watch this moved four of nine dots at 1440 × 900: the barrel's pivot was behind the mainplate (61 px), the dial's, the hands' and the bridges' floated over open space (104, 6 and 2 px).

When a stop names two layers, the one whose dot sits higher on screen opens upward and the lower one downward, with a vertical leader. With fixed sides the plate's and the barrel's names met in the middle. Then try that layout for real at the stop, and swapped, and both up, and both down, and keep the first whose boxes stay on screen, apart, and clear of the panel and of any copy still showing. At 1024 × 768 that is what kept the mainplate's name out from under the panel, and on a 430 px phone it kept the dial's and the hands' apart. On a phone the names open left and right, shorten their leader when short of room, then wrap. When a shot names three or more parts, put the names in one column instead (Chronos's movement close-up, Sam: "you can make them align").

### 6. Only the names speak during the flight

```js
const out = ramp(sD, track.H1('back') + 2, track.H1('back') + 14) * (1 - ramp(sD, track.H0('stack') - 16, track.H0('stack') - 4))
copy.style.opacity = 1 - out                      // the section's copy goes out, the names carry the flight
```

Drive it from the scroll, not from a CSS transition, so it slows with the flight and a recorded take stays in step.

### 7. Check the route against the product

Sample the camera every 0.5 vh over the whole track, open the product to the same `t` at each sample, and measure the distance from the camera to every visible part's bounding box. It must stay above the near plane everywhere. On the watch the closest pass is 0.75 units (16 mm) from the bezel screws' box, between the dial and the crystal. Then stand at each stop and run `sight` for every name.

## Adapt it

The route is the part that changes. Keep the stop and move lengths, the ease, the name timing and the two checks.

**A sneaker** (outsole, midsole, footbed, upper, laces). The axis is vertical and the laces and the tongue leave first, sideways. Go in from below the outsole and come out above the collar. The outsole and midsole are flat: stand 30 degrees below and above them, never level with them. Go round the inside of the shoe, because the heel tab and pull loop stick out at the back. Five stops at about 2.5 times the sole's half length.

**A phone teardown** (back glass, battery, logic board, cameras, display). The stack is wide and thin, so the layers need a bigger spread than the watch (each about a third of the phone's width apart). Stand at 2.2 to 2.8 times the half diagonal. Every layer is a slab, so every stop sits 30 to 40 degrees off the layers' plane. The camera bump sticks out: go round the other long side. Name the battery and the board at one stop, opening up and down.

**A building's floors** (foundations, ground floor, typical floors, roof). The axis is vertical and the floors lift apart. A floor plate seen level is a line, so each stop looks down 25 to 35 degrees onto its floor. Go up the side with no balconies or towers. The overview at the end comes from high on the entrance side. One name per floor, with what it holds ("Lobby and café", "Twelve flats").

## Expensive gotchas (symptom first)

- **A layer reads as a thin grey bar at its stop.** The camera is level with a flat layer, and a disc seen edge-on is a line. Stand 30 degrees behind it (the mainplate stop, c02).
- **The layers hide each other and the biggest thing in the frame is not a layer.** One static angle for the whole stack, from behind and below, with the bracelet left on as the last layer (the first try, round 5). Sam: "the angle, we don't see the full layering of the components". A route with a stop per layer, or at least a side view with the bracelet gone.
- **A grey disc fills the frame between two stops.** The camera passed through a part (the crystal, in the first draft of the page). Sample the whole route against every part's box before you record (step 7).
- **A name points at the wrong part.** Its pivot is hidden behind another part or floats over a gap. Test the line of sight at the stop and slide the dot (step 5). Chronos c01 fixed two by hand (the pallet fork and the balance, both under the balance cock). Measured, the barrel's pivot sat behind the mainplate at its own stop.
- **Two names of one stop overlap, or one slides under the panel.** Fixed up and down sides. Choose them from where the dots land on screen, then try the layout for real and fall back to the next one that fits.
- **The camera swings back after the last stop before it goes on.** The curve took its slope at the overview from the close-up before it (c03, Sam: "not like forward, then slightly backward and then forward again"). A calm key, and flat tangents where a channel turns round.
- **The camera spins one and a half turns between two keys.** A yaw set at runtime landed 360 degrees off its neighbour (Sam: "dizzy"). Re-wrap every yaw against the one before after any key changes.
- **The overview has a bright blurred band down one side.** The lens stood behind a lit pier. At 52 degrees off the axis the camera was 19 units out by the hall's wall. Measure where the camera stands in the world, not only what it frames.
- **The bracelet sweeps through the layers as the product opens.** It travelled back and down along the axis. Move it across the axis, first (Sam: "the bracelet goes through everything, sliding down, it doesn't feel clean").
- **The copy sits at low opacity over the flight and competes with the names.** Hide it from the first stop to the overview (c04).
- **The X-ray route drawn as a tube is invisible.** The camera stands still at each stop, so the sampled points repeat and the tube's frames turn to NaN. Drop points closer than 0.001 apart.
- **The autoplay runs slow in a headless recording.** Frames take longer than the 0.05 s cap on `dt`. Record with a stepped clock, or shoot a still with `?at=<stop>`.

## Cost

| | |
| --- | --- |
| Route | a few dozen multiplications per frame. No allocation in `at(s, out)` |
| Dots | rays against the real triangles, once per stop at load and after a resize: 0.39 s for nine names, four of them moved (M1 Max, headless Chrome). Bake the offsets into the data if that matters |
| Names | nine DOM elements, transforms only, sizes measured once |
| Frame | 3.8 ms median at 1440 × 900 with the watch (186 draw calls). The product is the cost, not the flight |

Not measured: real phones, and the dot search on a product much denser than the watch's 559k triangles (each ray tests every triangle of every part it might cross).

## Verify

- From the first layer stop to the last, neither the camera nor the point it looks at ever moves back toward the start, and each stop looks further along the axis.
- Per vh of scroll the camera is still through every stop, its speed falls steadily to about 3% of the move's top speed half a vh from each stop, and peaks near the middle of each move.
- At each stop the named layers are the ones nearest the line of sight.
- No dot's line of sight meets another layer first, and every dot sits on its own layer.
- The route stays outside every part's box, and the names stay on screen, apart and clear of the panel.
- The first try (one angle) hides at least three layers. Reduced motion cuts from stop to stop as stills.

`node scripts/check-demo.mjs agent-skills/3d/exploded-view-flight` runs all of these on the demo (its own checks are in [demo/check.mjs](demo/check.mjs)).
