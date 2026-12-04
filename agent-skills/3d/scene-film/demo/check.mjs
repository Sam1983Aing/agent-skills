// Scene Film: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. The film follows the plan: 144 frames, 6 s, 960 x 540, and the hook said it was deterministic when it was rendered.
// 2. The film is the live scene: at sample frames, the hook drawn at that frame's view and the film's frame are the same
//    picture (mean difference a few levels of 255, against tens for a frame half a second off). The live canvas on
//    screen matches the film too.
// 3. The hook is a pure function of the view: the same view twice is identical, and drawing another view in between
//    changes nothing. The clock T moves only a little (the fire), the story position s moves the light.
// 4. The slow machine: the live side really drops frames while the film keeps its 24 a second.
// 5. The controls do what they say. Lens is the film's own: with it on, the film no longer matches the live side.

const W = 960, H = 540
async function load(page, url) {
  await page.goto(url)
  await page.until('window.__demo && window.__demo.ready != null', 'demo started', 30000)
}
// mean absolute difference over RGB, in levels of 255
const DIFF = `const mad = (p, q) => { let d = 0; for (let i = 0; i < p.length; i += 4) d += Math.abs(p[i] - q[i]) + Math.abs(p[i + 1] - q[i + 1]) + Math.abs(p[i + 2] - q[i + 2]); return d / (p.length / 4 * 3) }`
// The hook at frame k, drawn at the film's render size (2x) and scaled down, against the film's frame k on screen.
const MATCH = (k, other = k) => `(async () => {
  ${DIFF}
  const D = window.__demo, v = document.getElementById('film')
  await D.at(${k} / D.fps)
  const grab = (src, w, h) => { const c = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true }); c.imageSmoothingQuality = 'high'; c.drawImage(src, 0, 0, w, h); return c.getImageData(0, 0, w, h).data }
  const big = document.createElement('canvas'); big.width = ${W * 2}; big.height = ${H * 2}
  const film = grab(v, ${W}, ${H})
  D.view(big, D.viewAt(${k} / D.fps)); const same = grab(big, ${W}, ${H})
  D.view(big, D.viewAt(${other} / D.fps)); const other = grab(big, ${W}, ${H})
  const live = grab(document.getElementById('live'), 240, 135), film2 = grab(v, 240, 135)
  return { frame: ${k}, same: mad(film, same), other: mad(film, other), live: mad(live, film2), shown: Math.floor(v.currentTime * D.fps + 1e-3), liveFrame: D.live.frame }
})()`

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]
  const desk = label === 'desktop'

  // 1. The film follows the plan.
  await load(page, base)
  const meta = await page.js(`(() => { const D = window.__demo, v = document.getElementById('film')
    return { frames: D.frames, fps: D.fps, dur: v.duration, w: v.videoWidth, h: v.videoHeight, src: D.film.src, playing: !v.paused, seconds: D.plan.seconds } })()`)
  add('the film plays on load', meta.playing && meta.src === 'plain', `src ${meta.src}, playing ${meta.playing}`)
  add('the film follows the plan (frames, length, size)', Math.round(meta.dur * meta.fps) === meta.frames && meta.frames === meta.seconds * meta.fps && meta.w === W && meta.h === H,
    `${meta.frames} frames planned, ${meta.dur.toFixed(3)} s x ${meta.fps} fps = ${(meta.dur * meta.fps).toFixed(1)} in the film, ${meta.w} x ${meta.h}`)

  // 2. Frame for frame.
  const samples = desk ? [0, 40, 80, 120, 143] : [0, 100]
  const m = []
  // the control: the mirror frame (0 against 143, 40 against 103). Half a second apart is too little at the ends of an
  // eased move, where the camera and the light barely change (1.6 of 255 between frame 0 and frame 12)
  for (const k of samples) m.push(await page.js(MATCH(k, meta.frames - 1 - k === k ? 0 : meta.frames - 1 - k)))
  const worst = Math.max(...m.map(x => x.same)), best = Math.min(...m.map(x => x.other))
  add('the film and the hook are the same picture at every sample frame', worst < 2.5 && m.every(x => x.shown === x.frame),
    m.map(x => `#${x.frame} ${x.same.toFixed(2)}`).join(', ') + ' of 255')
  add('and another frame of the film is a different picture (the test can fail)', best > worst * 3 && best > 5, `against the mirror frame: ${m.map(x => x.other.toFixed(1)).join(', ')} of 255`)
  add('the live canvas on screen matches the film', m.every(x => x.live < 4 && x.liveFrame === x.frame), m.map(x => x.live.toFixed(2)).join(', ') + ' of 255 at 240 x 135')

  // 3. A pure function of the view.
  const det = await page.js(`(() => {
    ${DIFF}
    const D = window.__demo, c = document.createElement('canvas'); c.width = 480; c.height = 270
    const g = v => { D.view(c, v); return c.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, 480, 270).data }
    const lum = p => { let s = 0; for (let i = 0; i < p.length; i += 4) s += .2126 * p[i] + .7152 * p[i + 1] + .0722 * p[i + 2]; return s / (p.length / 4) }
    const v0 = D.viewAt(3), a = g(v0), b = g(v0)
    g(D.viewAt(5.5)); const c2 = g(v0)
    const t = g({ ...v0, T: v0.T + .4 }), s0 = g({ ...v0, s: 0 }), s1 = g({ ...v0, s: 1 })
    return { twice: mad(a, b), between: mad(a, c2), clock: mad(a, t), light: mad(s0, s1), dusk: lum(s0), night: lum(s1) }
  })()`)
  add('the hook is deterministic: the same view twice is identical', det.twice === 0, `${det.twice} of 255`)
  add('nothing carries over from the last draw', det.between === 0, `${det.between} of 255 after another view in between`)
  add('the clock moves the fire, the story position moves the light', det.clock > 0 && det.light > det.clock * 4 && det.night < det.dusk * .75,
    `T + 0.4 s: ${det.clock.toFixed(2)}, s 0 to 1: ${det.light.toFixed(1)}, brightness ${det.dusk.toFixed(0)} to ${det.night.toFixed(0)}`)

  if (desk) {
    // 4. The slow machine.
    await load(page, base)
    await wait(2600)
    const fast = await page.js(`({ live: __demo.live.fps, film: __demo.film.fps })`)
    await page.js(`document.querySelector('[data-machine="slow"]').click()`)
    const q0 = await page.js(`(() => { const q = document.getElementById('film').getVideoPlaybackQuality(); return { d: q.droppedVideoFrames, n: q.totalVideoFrames, p: __demo.film.presented, l: __demo.live.draws, t: performance.now() } })()`)
    await wait(3000)
    const q1 = await page.js(`(() => { const q = document.getElementById('film').getVideoPlaybackQuality(); return { d: q.droppedVideoFrames, n: q.totalVideoFrames, p: __demo.film.presented, l: __demo.live.draws, t: performance.now() } })()`)
    const secs = (q1.t - q0.t) / 1000, liveFps = (q1.l - q0.l) / secs, filmFps = (q1.p - q0.p) / secs
    add('fast: the live side keeps up with the film', fast.live >= 20 && fast.film >= 20, `live ${fast.live} fps, film ${fast.film} fps`)
    add('slow machine: the live side drops frames', liveFps < 14, `${liveFps.toFixed(1)} live frames a second`)
    add('slow machine: the film keeps its 24 a second', filmFps > 20 && q1.d - q0.d <= 3, `${filmFps.toFixed(1)} film frames a second presented, ${q1.d - q0.d} dropped`)
    await page.js(`document.querySelector('[data-machine="fast"]').click()`)

    // 5. Controls.
    await page.js(`document.getElementById('xray').click()`)
    await wait(1200)
    const x = await page.js(`({ on: document.getElementById('xray').getAttribute('aria-pressed') === 'true', xr: getComputedStyle(document.getElementById('xr-live')).display, text: document.getElementById('xr-live').textContent, diff: __demo.xray.diff })`)
    add('X-ray shows the five numbers and live minus film', x.on && x.xr === 'block' && /eye/.test(x.text) && /\bT\b/.test(x.text) && x.diff !== null && x.diff < 6, `difference ${x.diff?.toFixed(2)} of 255 while playing`)
    await page.js(`document.getElementById('slow').click()`)
    const rate = await page.js(`document.getElementById('film').playbackRate`)
    add('Slow motion plays the film and the live side four times slower', rate === .25, `playbackRate ${rate}`)
    await page.js(`document.getElementById('slow').click()`)
    await wait(1500)
    await page.js(`document.getElementById('replay').click()`)
    await wait(150)
    const rp = await page.js(`document.getElementById('film').currentTime`)
    add('Replay starts the evening again', rp < .5, `${rp.toFixed(2)} s in, 150 ms after the click`)
    await page.js(`document.querySelector('[data-finish="lens"]').click()`)
    await page.until(`__demo.film.src === 'lens' && document.getElementById('film').readyState >= 2`, 'lens film', 10000)
    const lens = await page.js(MATCH(80)), plain = m.find(x => x.frame === 80)
    add('Lens is the film\'s own finish: the film moves away from the live side', lens.same > plain.same * 2 && lens.same > 3, `${lens.same.toFixed(2)} of 255 at frame 80, plain ${plain.same.toFixed(2)}`)
  }
  return r
}

export async function reduced({ page, wait }) {
  await page.until('window.__demo && window.__demo.ready != null', 'demo started', 30000)
  const a = await page.js(`({ draws: __demo.live.draws, paused: document.getElementById('film').paused, frame: __demo.live.frame, shown: Math.floor(document.getElementById('film').currentTime * __demo.fps + 1e-3) })`)
  await wait(1200)
  const b = await page.js(`__demo.live.draws`)
  return [
    { name: 'the film is still', ok: a.paused },
    { name: 'the live side is drawn once and stops', ok: a.draws === 1 && b === 1, detail: `${b} draw(s)` },
    { name: 'both sides show the same composed moment', ok: a.frame === a.shown && a.frame > 100, detail: `live frame ${a.frame}, film frame ${a.shown}` },
  ]
}
