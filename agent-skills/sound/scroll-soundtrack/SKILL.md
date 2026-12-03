---
name: scroll-soundtrack
description: Give a scroll page its own sound, synthesized in the browser with the Web Audio API and off until the visitor presses a Sound switch. A quiet beat that belongs to the product (a watch's tick, an engine, a drip) plays where the story says it is alive and stops where it stops, accents mark the story's moments (a bell as a chapter arrives, glass at a burst, a click per layer), and the beat steps back under each accent. The page builds one state per frame (time, scroll speed, how audible the beat is, events) and a small engine turns that stream into sound, so the same code plays live and renders a recorded take offline for a video. Use for "add sound to my landing page", sound that follows the scroll, scroll-driven audio, a website soundtrack or ambient sound, sound design for a product page, a sound or mute toggle, ticking, chimes or UI sounds on scroll, procedural audio with no sound files, and laying a page's real sound under a screen recording.
---

# Scroll Soundtrack

Sound that follows a scroll page: a beat and accents, all synthesized with the Web Audio API. Vanilla JavaScript. No samples, no library, nothing to license or load. Off until the visitor presses Sound, because browsers only allow audio after a click.

Extracted from Chronos · Frozen in Time, a dark luxury watch page about one second held still. Sam asked "can we add a nice sound to match the scrolling effect?", picked from three directions, then combined two of them: "I want you to combine movement plus moments." The full story is in [SOURCE.md](SOURCE.md).

**Reach for another skill when:** the sound is game feedback (hits, pickups, music states: Meng's `build-game-audio-feedback` and `author-game-foley`) or a voice (`elevenlabs-tts`). If the page must use recorded files or licensed music, keep this engine and swap the costume for buffer playback (see "Recorded sounds instead"). It needs no 3D, only a page with chapters.

## Ask two questions first

Before writing a line, ask the person, or settle it with them:

1. **What is this page's heartbeat?** One quiet sound that belongs to the product and says it is alive. Its rate, where it is loudest, where it stops. On Chronos it is the watch's own escapement, five ticks a second, and it stops dead where the page freezes the second.
2. **What are its moments?** Four to eight events in the story that deserve an accent. For each, decide whether it is a **crossing** (the scroll passes a mark: the burst, a layer, an edition) or an **arrival** (the visitor comes to rest in a chapter).

Then one rule: who steps back when both sound at once. On Chronos the beat ducks under every accent. Write the answers as a table (state field or event, then the sound) before choosing a single sound. Decide what is heard where first, the way you would score a camera move, and only then what each thing sounds like.

## The mechanism

The page never plays a sound. Three parts, and only the first one knows the page:

```text
page, once per frame               score (general)                      costume (this page)
scroll, chapters, story  ─state─▶  beat grid, ducking, accent routing  ─note─▶  tick, bell, glass, shimmer
{ t, v, tick, heart, events }      merge rule, look-ahead                       on an AudioContext (live)
                                                                                or an OfflineAudioContext (video)
```

The engine takes a **stream of states**, never the page. That one decision is the technique. The page turns its story into numbers (how audible the beat is here, what just happened), the score turns numbers into notes on the audio clock, the costume turns notes into sound. So the same code plays live and renders offline, sample exact, from a logged or scripted stream: one recording can be scored three ways and every soundtrack lines up with the picture. Fire sounds straight from scroll handlers instead and you get sound that cannot be recorded, cannot be re-mixed without a new take, and piles up on every fast scroll.

## Numbers (the approved version, Chronos c08c)

| Part | Value | Why |
| --- | --- | --- |
| Beat | 5 ticks a second on a grid (the C.01 beats 18,000 vph, a 2.5 Hz balance), scheduled 0.12 s ahead on the audio clock, states stamped `ctx.currentTime + 0.04` | the product's real rate. Ahead so a slow frame never drops a tick |
| Tick | band-passed noise 3300 Hz, Q 5, 30 ms. Ping 5200 Hz at 22 percent, 45 ms. Body 960 Hz at 35 percent, 18 ms. Every other beat (the tock) 2500, 4300 and 820 Hz | a click, a little metal and a body. The alternation keeps it off the metronome |
| Beat levels | 0.75 × `tick`. Hero 1, falling to 0.55 as the hero leaves, 0 from the burst on. Whole watches in view 0.45, the last one 0.8, ramped over 40 vh | faint. The visitor should notice it is there, not hear it |
| Heartbeat | the same tick through a 1300 Hz low-pass, 0.32 into the hall, 0.7 × `heart`, ramped in and out over 30 vh at the movement chapter | the balance up close, muffled, like a heartbeat |
| Ducking | under each accent the beat drops to 40 percent and returns over 1.6 s, squared: `0.4 + 0.6 * clamp((t - accentAt) / 1.6) ** 2` | the bells and the ticks fought. Measured on the demo: about −7 dB on the next two beats, −4.5 dB 0.8 s later, back to 0 by 1.8 s |
| Bell | partials × 1, 2.76, 5.4, 8.9 at 1, 0.42, 0.22, 0.08, decays 3.4, 1.8, 0.9, 0.5 s, 4 ms attack, level 0.2 | inharmonic, so it reads as a bell and not a synth note |
| Bell notes | A minor pentatonic down the page: 220, 261.63, 293.66, 329.63, 392, 440, 523.25 Hz. The end a low A, 110 Hz at 0.32 | rising as you go deeper, home at the end |
| Burst | a low hit (sine 92 to 41 Hz over 0.5 s, 1.1 s decay, 0.4), then glass at +0.08 s: 26 sine pings 2.6 to 7.8 kHz bunched toward the start of 0.9 s, each ringing 0.25 to 0.95 s, panned ±0.8, and a breath of 5.2 kHz noise | a slowed glass break, the second letting go |
| Layer click | one tick at 0.7, no duck | small enough to repeat seven times |
| Edition shimmer | noise through a band sweeping 2.4 to 8.8 kHz over 0.9 s (Q 4, 0.25 s attack), glints at 3951 and 5274 Hz at +0.32 and +0.58 s. Ducks from +0.3 s | it swells, so the duck waits for the swell |
| Hall | a convolver on 4 s of stereo noise, one-pole low-passed (0.22), decaying `e^(−1.25 t)`, 20 ms pre-delay, return 0.8 | dark and big, never bright |
| Room | looped noise low-passed at 300 Hz, level 0.012. A pad of 73.42 Hz sine, 110.33 Hz triangle and 146.5 Hz sine through a 420 Hz low-pass, level 0.018 | a bed under the beat, so the silences are a place |
| Master | high-pass 38 Hz, compressor −18 dB, 2.5:1, 20 ms attack, 350 ms release. Switch fade with a 0.25 s time constant | |
| Loudness | the approved clip measures −28.4 LUFS integrated, true peak −7.3 dBFS. The demo's 14 s tour, denser, −24.7 LUFS | quiet on purpose. Normalize to −16 LUFS only for a social clip |
| Speed | `abs(Δscroll) / dt / 60 vh`, clamped to 1 | in the stream for costumes that need it (the Air option did). The approved costume ignores it |

Added on the way into the skill (Chronos got these from its camera holds, a plain page needs them): an **arrival** fires after 0.15 s at rest (under 3 percent of a brisk scroll) inside a chapter. A move of more than **40 vh in one frame** is a jump, not a scroll, and crosses nothing. The same accent within **90 ms** plays once.

## Build it

The demo holds all of it in one file: [demo/index.html](demo/index.html), parts 1 to 4 of its script.

### 1. The state, once per frame (the page side)

The only code that knows the story. Measure the chapters from the DOM in vh of scroll (on load and on resize), then build one state per frame:

```js
function createStates() {
  let prev = null, frozen = false, arrived = null, still = 0
  return function step(t, s) {                       // t: seconds, s: scroll in vh (scrollY / innerHeight * 100)
    const dt = prev ? Math.max(0, t - prev.t) : 0, ds = prev ? s - prev.s : 0
    const jump = Math.abs(ds) > 40                    // a link, Replay, a reload mid-page: not a scroll
    const v = dt > 0 && !jump ? Math.min(1, Math.abs(ds) / dt / 60) : 0
    const events = [], crossed = m => prev && !jump && (prev.s < m) !== (s < m)
    if (!frozen && s >= M.burstAt) { frozen = true; if (prev && !jump) events.push('burst') }
    else if (frozen && s < M.burstAt - 3) frozen = false          // back above it, the watch runs again
    M.layers.forEach((m, k) => { if (crossed(m)) events.push('arrive:an-' + LAYERS[k]) })
    M.editions.forEach(m => { if (crossed(m)) events.push('edition') })
    still = v < .03 ? still + dt : 0                  // arrival: at rest for 0.15 s inside a chapter
    const here = chapterAt(s)
    if (here && here !== arrived && still >= .15) { arrived = here; events.push('arrive:' + here) }
    const near = (id, level, edge = 25) => level * ramp(s, M[id].a - edge, M[id].a) * (1 - ramp(s, M[id].b, M[id].b + edge))
    const heroTick = frozen ? 0 : 1 - .45 * ramp(s, M.hero.b, M.burstAt)
    const endTick = .8 * ramp(s, M.reserve.a - 40, M.reserve.a)
    prev = { t, s }
    return { t, s, v, tick: Math.max(heroTick, endTick, near('collection', .45)), heart: near('balance', 1, 30), frozen, events }
  }
}
```

`M[id] = { a, b }` is the span where a chapter rests (its top, until its pinned stage starts to leave), `ramp` a smoothstep between two scroll positions. Levels are 0 to 1 and come from the story, never from the effect: the page says every whole watch stays alive, so the editions tick softly even though the hero's second is frozen. Events from outside the scroll (Chronos rings 880 Hz when its loader lands) go into the same list.

### 2. The score (the general part, copy it as it is)

```js
function createScore({ rate = 5, ahead = .12, duckTo = .4, duckBack = 1.6, layers = ['tick', 'heart'], route, play }) {
  let next = -1, n = 0, accentAt = -1e9, last = {}
  const duck = t => duckTo + (1 - duckTo) * Math.min(1, Math.max(0, (t - accentAt) / duckBack)) ** 2
  return {
    duck, set duckTo(v) { duckTo = v },
    reset() { next = -1; accentAt = -1e9; last = {} },          // a new clock: the switch, an offline render
    update(s) {
      for (const e of s.events) {                              // accents first, so this call's beats already step back
        const a = route(e)
        if (!a || s.t - (last[a.sound] ?? -1e9) < .09) continue // a fast pass over several marks: one accent
        last[a.sound] = s.t
        play({ kind: 'accent', t: s.t, event: e, ...a })
        if (a.duck != null) accentAt = Math.max(accentAt, s.t + a.duck)
      }
      if (next < 0 || next < s.t - .25) next = s.t              // after a gap, start again, never catch up
      while (next < s.t + ahead) {
        const d = duck(next)
        for (const layer of layers) if (s[layer] > .01) play({ kind: 'beat', layer, t: next, level: s[layer], duck: d, n })
        next += 1 / rate; n++
      }
    },
  }
}
```

`route(event)` returns `{ sound, duck, ...args }` or `null`. `duck` is the delay before the beat starts coming back (0 for a bell, 0.3 for a shimmer that swells), or `null` for an accent too small to duck for. Stacked, the first try, is `duckTo = 1`.

### 3. The costume (this page's sounds)

The routing, then a master chain, a hall, three groups (room, beat, accents) that can each be heard alone, and one function per sound:

```js
const NOTE = { burst: 220, balance: 261.63, crown: 293.66, bracelet: 329.63, caseback: 392, study: 440, collection: 523.25, reserve: 110 }
function route(e) {
  if (e === 'burst') return { sound: 'glass', duck: 0 }
  if (e === 'edition') return { sound: 'shimmer', duck: .3 }
  if (e.startsWith('arrive:an-')) return { sound: 'click', duck: null }
  const id = e.startsWith('arrive:') && e.slice(7)
  return NOTE[id] ? { sound: 'bell', f: NOTE[id], level: id === 'reserve' ? .32 : .2, duck: 0 } : null
}

const master = ctx.createGain(), hp = ctx.createBiquadFilter(), comp = ctx.createDynamicsCompressor(), trim = ctx.createGain()
hp.type = 'highpass'; hp.frequency.value = 38
comp.threshold.value = -18; comp.ratio.value = 2.5; comp.attack.value = .02; comp.release.value = .35
master.gain.value = 0                                          // the switch fades it in
master.connect(hp).connect(comp).connect(trim).connect(ctx.destination)

const env = (g, t, peak, attack, decay) => { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + attack); g.gain.exponentialRampToValueAtTime(1e-4, t + attack + decay) }
const osc = (type, f, t0, t1, out) => { const o = ctx.createOscillator(); o.type = type; o.frequency.value = f; o.connect(out); o.start(t0); o.stop(t1) }
function tick(t, level, out, tock) {                           // the escapement: a click, a ping, a body
  const s = ctx.createBufferSource(); s.buffer = noise
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = tock ? 2500 : 3300; bp.Q.value = 5
  const g = ctx.createGain(); env(g, t, level, .0008, .03); s.connect(bp).connect(g).connect(out); s.start(t, rnd() * 1.5, .06)
  const pg = ctx.createGain(); env(pg, t, level * .22, .0005, .045); osc('sine', tock ? 4300 : 5200, t, t + .08, pg); pg.connect(out)
  const bg = ctx.createGain(); env(bg, t, level * .35, .001, .018); osc('sine', tock ? 820 : 960, t, t + .05, bg); bg.connect(out)
}
function bell(t, f, level) {                                   // four inharmonic partials into the hall
  for (const [k, a, d] of [[1, 1, 3.4], [2.76, .42, 1.8], [5.4, .22, .9], [8.9, .08, .5]]) {
    const g = ctx.createGain(); env(g, t, level * a, .004, d); osc('sine', f * k, t, t + d + .1, g); g.connect(bellBus)
  }
}
function play(n) {
  if (n.kind === 'beat') tick(n.t, (n.layer === 'tick' ? .75 : .7) * n.level * n.duck, n.layer === 'tick' ? tickBus : heartBus, n.n % 2 === 1)
  else ({ glass: () => { hit(n.t, .4); glass(n.t + .08, .75) }, shimmer: () => shimmer(n.t, 2.6), bell: () => bell(n.t, n.f, n.level), click: () => tick(n.t, .7, clickBus, false) })[n.sound]?.()
}
```

The hall, the buses, `glass`, `hit`, `shimmer` and the room are in the demo, with their numbers in the table. Everything random comes from one seeded generator, so an offline render is the same file every time. The trim after the compressor is 1 on the page and 0 in automated checks.

### 4. The switch: off until pressed

```js
button.addEventListener('click', () => {
  on = !on
  if (on && !ctx) { ctx = new AudioContext({ latencyHint: 'playback' }); costume = createCostume(ctx) }   // only inside the click
  clearTimeout(offTimer)
  if (on) { ctx.resume(); costume.setOn(true, ctx.currentTime) }            // master.gain.setTargetAtTime(1, t, .25)
  else { costume.setOn(false, ctx.currentTime); offTimer = setTimeout(() => { if (!on) ctx.suspend() }, 1200) }
  button.setAttribute('aria-pressed', String(on))
})
document.addEventListener('visibilitychange', () => { if (ctx && on) document.hidden ? ctx.suspend() : ctx.resume() })
// each frame:
const audio = !!(ctx && on)
if (audio !== wasAudio) { score.reset(); wasAudio = audio }
score.update({ ...state, t: audio ? ctx.currentTime + .04 : document.timeline.currentTime / 1000 })
```

Chronos' switch sits in the header just left of Reserve: four fine bars and the word, flat and muted while off, breathing in the accent while on (each bar rests at 22 percent of its height and, while on, swings between 25 and 100 percent over 0.95 to 1.6 s, out of step). On a page where sound is the point, make the first action obvious: a quiet ring on the switch until it is pressed, or a line under it. The score can run while the sound is off (on the page clock, for a visualizer). Nothing can sound, because no context exists yet.

### 5. Offline: the page's sound under a video

A headless recorder hears nothing, and a soundtrack made in an editor drifts from the scroll. Render the same stream instead:

```js
async function renderStream(stream, { seconds, from = 0, on = 0, ducking = true, sr = 48000 }) {
  const oc = new OfflineAudioContext(2, Math.ceil(seconds * sr), sr)
  const c = createCostume(oc), sc = createScore({ duckTo: ducking ? .4 : 1, route, play: n => c.play(n) })
  if (on > 0) { c.setOn(false, 0, true); c.setOn(true, on) } else c.setOn(true, 0, true)   // pressed mid-clip: the live fade
  for (const s of stream) { const t = s.t - from; if (t < on) continue; if (t >= seconds) break; sc.update({ ...s, t }) }
  return oc.startRendering()                                   // then a 16-bit WAV (toWav in the demo)
}
```

Two ways to get the stream:

- **Log a live take** (Chronos, `tools/c-sound.mjs`): with `?soundlog` the page pushes every state into an array during the recording, the recorder renders that log after the take, once per option, and keeps it beside the clip so a new mix is a re-render, not a new take.
- **Walk a scripted take** (the demo, [scripts/sound-take.mjs](scripts/sound-take.mjs)): the page's own state builder steps through the same scroll plan the recorder uses, on a virtual clock at 60 states a second. No waiting, no audio device.

```bash
node agent-skills/sound/scroll-soundtrack/scripts/sound-take.mjs --press 0.5 --tour 1.0 --seconds 14 --out take.wav --video clip.mp4
ffmpeg -i clip.mp4 -i take.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 192k -shortest clip-sound.mp4   # what --video does
```

If the recorder slows the page to shoot frame by frame (`scripts/shoot.mjs --clip` slows the document timeline through `Animation.setPlaybackRate`), drive the scroll and every visual from `document.timeline.currentTime`, never from `performance.now()` or the audio clock, and the picture stays on the stream's time.

## Other pages: what the beat and the accents become

The engine stays. The two answers and the costume change.

| Page | Heartbeat (state, rate) | Moments | How to synthesize |
| --- | --- | --- | --- |
| Headphones | a soft sub pulse at 2 Hz (120 bpm), a low-pass opening from 300 Hz to 3 kHz as the product comes closer (a `focus` field, 0 to 1) | the noise-cancelling chapter: everything ducks to 15 percent and the room drops out (the hush). The drivers: a sweep left to right. Each spec: a blip. The end: the pulse with the filter wide open | pulse: sine 120 to 45 Hz in 0.12 s with a 2 ms noise click. Hush: white noise through a low-pass falling 8 kHz to 200 Hz over 0.6 s. Sweep: filtered noise through a StereoPanner ramped −1 to 1 over 1.2 s. Blip: 1.2 kHz sine, 40 ms |
| Coffee brand | a drip every 1.25 s (0.8 Hz) while the brew chapter runs, and a grinder hum whose level follows `v` in the grind chapter | an origin arriving: a spoon tapping porcelain. The pour: a rising swell. The milk: steam. The end: the cup set down on its saucer | drip: sine falling 1400 to 700 Hz in 40 ms through a 1.2 kHz band-pass. Tap: partials at 2100, 3400 and 5900 Hz decaying 0.3 s. Pour: noise through a band rising 400 Hz to 2 kHz over 1.5 s. Steam: noise high-passed at 4 kHz with a slow tremolo |
| Architecture studio | no rhythm, room tone breathing once every 12 s, and footsteps at 1.8 Hz only while the camera walks a plan (a `walk` field) | a latch as each project opens, a low swell into a long hall when a big room comes into view, pencil scratches while the blueprint draws, quiet on the end card | step: 80 ms of noise under a 400 Hz low-pass with a 120 Hz body. Latch: two band-passed clicks 30 ms apart and a low thunk. Swell: noise under 600 Hz into a 6 s convolver, 1.5 s attack. Pencil: noise band-passed 3 to 5 kHz, its gain jittered every 25 ms |
| Car | the engine, continuous: rpm from `v` (800 at rest, 4000 at a full scroll), firing rate = rpm / 60 × 2 for four cylinders (27 Hz at idle) | the door shutting on the first chapter, an indicator at 1.5 Hz in the lane chapter, a gear change at each arrival (rpm drops 30 percent in 0.15 s), the engine off at the end and a tick of cooling metal | engine: two sawtooths a few cents apart at the firing rate and one an octave down, through a low-pass following rpm (300 to 2400 Hz), every value set with `setTargetAtTime` (τ 0.08 s). Door: 70 Hz sine for 0.15 s with low-passed noise. Indicator: the watch tick at 0.5 |

A continuous heartbeat (the car, the room tone) is not a grid. Give the costume a `follow(state)` called after `score.update` each frame, set the voice's pitch and filter there with `setTargetAtTime`, and duck it with a gain on that voice using the score's `duck(t)`. A crossing on these pages is the same `crossed(mark)` test, an arrival the same rest test. Keep the beat at 0.3 to 0.75 of an accent's level, and measure the loudness rather than trusting laptop speakers.

**Recorded sounds instead.** Decode the files after the first click (`ctx.decodeAudioData`), then let `play(note)` start an `AudioBufferSourceNode` at `note.t` through the same groups and hall. The score, the ducking, the switch and the offline render do not change. An `OfflineAudioContext` decodes too.

## Expensive gotchas (symptom first)

- **Nothing plays, or the context reports `suspended`.** It was created before a click. Chrome lets you build one and leaves it suspended, other browsers do the same or worse. Create it inside the click handler, and only then.
- **Turning Sound back on after a while gives a crackle or a burst of ticks.** The grid kept its old time and scheduled every missed beat at once. On Chronos the fade-in hid most of it. Restart the grid after a gap (`next < s.t - .25`) and reset the score whenever its clock changes.
- **A link to the end rings every bell on the way.** A jump crosses every mark in a frame or two. Treat more than 40 vh in one frame as a teleport: update the state, fire nothing, and let the arrival ring once it lands. A Chronos log shows it: eleven events inside 0.6 s while the page jumped into place before a take, which is why its render starts from the last state before the take, without that state's events.
- **A fast fling over the anatomy sounds like a machine gun.** Merge the same accent within 90 ms. A pass at a normal pace (0.12 s or more between marks) still plays every click.
- **The bells and the ticks fight.** Two good layers played straight on top of each other (Chronos c08b). Duck the beat under each accent. The demo's Ducking switch plays it stacked.
- **The first beat after an accent is not ducked.** With look-ahead, one beat (up to 0.12 s away) was already handed to the audio clock. Route accents before scheduling beats so at least this call's beats step back, and accept the one.
- **The room hums on after the switch is off, or in a hidden tab.** Fading the master is not stopping: the oscillators and the looped room keep running. Suspend the context after the fade (1.2 s) and while the tab is hidden.
- **The clip's soundtrack drifts from the scroll.** It was made apart from the picture, or timed by hand. Render it from the take's own states, logged or walked.
- **A slowed recording shows the scroll or the visualizer at the wrong speed.** The page ran on `performance.now()`, which the recorder cannot slow. Use `document.timeline.currentTime` for page time.
- **It is all too quiet, or the bells vanish next to the glass.** The first Chronos render had Movement at −37 LUFS with ticks peaking at −19 dBFS, and the bells barely audible. Measure (`ffmpeg -af ebur128=peak=true`) and look at a half-second envelope before listening. The approved mix sits near −28 LUFS with peaks around −7 dBFS.
- **The beat goes silent where the page says it should live.** The first Movement was silent for the whole collection, against the page's own line that every whole watch stays alive. Map levels from the story.
- **Automated checks play through the speakers.** Headless Chrome can output audio. Put a trim gain after the compressor and set it to 0 for checks (`?mute=1` in the demo), so the context still really runs.

## Cost

A tick is seven nodes (a buffer source, a filter, three gains, two oscillators), five a second, each stopped within 80 ms. A bell is eight and rings 3.5 s. The glass break is about eighty, gone within 2.2 s. The hall's impulse is 4 s of stereo at 48 kHz, made once. Offline, 9.5 s of sound renders in about 650 ms in headless Chrome, and a 14 s take with the page load in under 2 s. Live CPU on phones has not been profiled. The score itself is a few comparisons a frame.

## Verify

- With the beat alone: onsets 200 ms apart (within 3 ms) while `tick` is 1, none while it is 0, and the heartbeat at the same 5 Hz but darker (its high-frequency share under 70 percent of the tick's).
- With the accents alone: each event's sound starts within 60 ms of its frame (the shimmer swells, within 0.45 s) and rises more than 12 dB over what came before. Seven marks inside 50 ms give one click, 0.2 s apart give seven.
- Ducking: the two beats after an accent at 30 to 55 percent of their level before it, between that and full 0.8 s later, back above 90 percent by 1.8 s. Stacked stays above 90 percent.
- Live: no AudioContext before the first click (wrap the constructor before the page loads and count), `running` after a real click, its clock advancing while the page scrolls, the burst and the arrival bell heard, then a second click takes the master under 0.02 and leaves the context `suspended` with its clock still.

`node scripts/check-demo.mjs agent-skills/sound/scroll-soundtrack` runs all of these on the demo (its own checks are in `demo/check.mjs`), silently.
