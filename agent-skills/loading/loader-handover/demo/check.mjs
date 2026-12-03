// Loader Handover: the mechanism, measured on the demo (run by scripts/check-demo.mjs).
// Most of it runs on the demo's stepped clock (?step: the demo moves only when the check calls __demo.step(ms)), so
// every sample lands on its moment however busy the machine is. Screenshots are compared in the page itself.
// 1. The pictures keep turning while the build blocks the page (two screenshots taken during the build differ).
// 2. Frames just before and after the swap differ very little: with time stopped at the swap, the live watch under
//    the dark layer looks like the loader's pictures (mean absolute difference over the frame and over the dial).
// 3. The dark layer is 1 minus the face picture's brightness (0.78 against 0.22).
// 4. The minute hand only ever slows down as it lands, both hands land on 10:08:37, and the wheels land with them.
// 5. The light grows smoothly over about 2.2 s (no jump) and the camera starts pulling back with it.
// 6. The first try (a crossfade from the pictures to the live watch while its camera already moves) shows a jump.
// 7. The controls do what they say.

const DIAL0 = 10 * 3600 + 8 * 60 + 37
const TAU = Math.PI * 2
const wrap = a => ((a % TAU) + TAU) % TAU
const near = (a, b, tol = 1e-6) => Math.abs(wrap(a - b + Math.PI) - Math.PI) < tol

// Decoding and comparing screenshots in the page (Node has no image decoder without packages).
const HELPERS = `window.__lh ??= {
  shots: {},
  load: src => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const c = document.createElement('canvas');
    c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(i, 0, 0); ok(x.getImageData(0, 0, c.width, c.height)) }; i.onerror = no; i.src = src }),
  diff(a, b, circle) {
    const A = this.shots[a].data, B = this.shots[b].data, w = this.shots[a].width, hist = new Uint32Array(256)
    let all = 0, n = 0, inside = 0, m = 0
    for (let i = 0; i < A.length; i += 4) {
      const d = (Math.abs(A[i] - B[i]) + Math.abs(A[i + 1] - B[i + 1]) + Math.abs(A[i + 2] - B[i + 2])) / 3
      all += d; n++; hist[Math.min(255, Math.round(d))]++
      const p = i / 4, x = p % w, y = (p - x) / w
      if (circle && (x - circle.cx) ** 2 + (y - circle.cy) ** 2 < circle.r ** 2) { inside += d; m++ }
    }
    let acc = 0, p99 = 0
    for (let k = 0; k < 256; k++) { acc += hist[k]; if (acc >= n * .99) { p99 = k; break } }
    return { all: all / n, inside: m ? inside / m : 0, p99 }
  },
  lum(a) { const D = this.shots[a].data; let s = 0; for (let i = 0; i < D.length; i += 4) s += .2126 * D[i] + .7152 * D[i + 1] + .0722 * D[i + 2]; return s / (D.length / 4) },
}; true`

async function grab(page, name, scale = .5) {
  const m = await page.js('({ w: innerWidth, h: innerHeight })')
  await page.js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
  const { data } = await page.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width: m.w, height: m.h, scale } })
  await page.js(`(async () => { __lh.shots[${JSON.stringify(name)}] = await __lh.load('data:image/png;base64,${data}'); return true })()`)
}
async function stepped(page, url) {
  await page.goto(url.split('?')[0] + '?step')
  await page.until('window.__demo && window.__demo.built', 'watch built', 60000)
  await page.js(HELPERS)
}
const step = (page, ms) => page.js(`__demo.step(${ms})`)
async function stepUntil(page, cond, label, by = 1000 / 60, max = 15000) {
  for (let t = 0; t < max; t += by) { const s = await step(page, by); if (await page.js(`(s => ${cond})(__demo.state)`)) return s }
  throw Error('never reached: ' + label)
}

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const desktop = label === 'desktop'

  // 1. The free spin while the watch is built (normal clock, first load). Headless Chrome can't take a screenshot
  //    while the page is blocked (it waits for the build), so this checks the spin's own clock instead: when the demo
  //    takes the pictures over, they are as far into their spin as the build took, so they never stopped.
  if (desktop) {
    await page.goto(url.split('?')[0])
    await page.until('window.__demo && window.__demo.built && window.__demo.adopted !== undefined', 'watch built', 60000)
    const f = await page.js('({ free: __demo.freeSpin, adopted: __demo.adopted, build: __demo.buildMs })')
    add('the pictures spin on their own clock through the build', f.free && f.adopted >= f.build,
      `a Web Animation of rotate started before the build; ${(f.adopted / 1000).toFixed(2)} s into its spin when the demo took over after a ${(f.build / 1000).toFixed(2)} s build`)
  }

  // 2. The swap, with time stopped at it.
  await stepped(page, url)
  const pics = await page.js(`({ gears: document.querySelectorAll('.lh-gear').length, hands: document.querySelectorAll('.lh-hand').length,
    face: !!document.querySelector('.lh-face').naturalWidth, b: __demo.faceBrightness() })`)
  add('the loader is pictures of this watch: a face, five wheels and two hands', pics.face && pics.gears === 5 && pics.hands === 2, `${pics.gears} wheels, ${pics.hands} hands`)
  await stepUntil(page, `s.phase === 'under' && s.t >= 2620`, 'just before the swap')
  const circle = await page.js('__demo.dialRect()')
  await grab(page, 'before')
  const before = await page.js('__demo.state')
  await page.js('__demo.probe()')
  await grab(page, 'after')
  const sc = await page.js(`__lh.shots.after.width / innerWidth`)
  const circ = { cx: (circle.x + circle.w / 2) * sc, cy: (circle.y + circle.h / 2) * sc, r: circle.w * .455 * sc }
  const swap = await page.js(`__lh.diff('before', 'after', ${JSON.stringify(circ)})`)
  // For scale: the same moment with the dark layer taken away (what an undarkened swap would show).
  await page.js(`document.getElementById('dark').style.visibility = 'hidden'`)
  await grab(page, 'bare')
  await page.js(`document.getElementById('dark').style.visibility = 'visible'`)
  const bare = await page.js(`__lh.diff('before', 'bare', ${JSON.stringify(circ)})`)
  add('the frames just before and after the swap differ very little', swap.all < 1.5 && swap.inside < 2.5,
    `mean difference ${swap.all.toFixed(2)} of 255 over the frame, ${swap.inside.toFixed(2)} over the dial (99% of pixels within ${swap.p99}); without the dark layer it would be ${bare.inside.toFixed(1)} over the dial`)
  add('the swap happens while the hands still spin', before.phase === 'under' && (await page.js('__demo.state')).phase === 'spin', `minute hand at ${before.am.toFixed(1)} degrees`)

  // 3. The dark layer against the face picture's brightness.
  const dimness = await page.js('({ alpha: __demo.darkAlpha(3, 3), b: __demo.faceBrightness() })')
  add('the dark layer is 1 minus the face brightness', Math.abs(dimness.alpha + dimness.b - 1) < .01, `black at ${dimness.alpha.toFixed(3)} over the live watch, face picture at brightness ${dimness.b}`)

  // 4. The landing, on a fresh replay.
  await page.js('__demo.replay()')
  await stepUntil(page, `s.phase === 'land'`, 'the landing')
  const ams = []
  let s
  do { s = await step(page, 1000 / 60); ams.push(s.am) } while (s.phase === 'land')
  const dv = ams.slice(1).map((a, i) => a - ams[i])
  const brakes = dv.every(v => v >= -1e-9) && dv.slice(1).every((v, i) => v <= dv[i] + .05)
  add('the minute hand only ever slows down as it lands', brakes && dv.length > 50, `${dv.length} frames, ${dv[0].toFixed(2)} degrees a frame at first, ${dv[dv.length - 1].toFixed(3)} at the end`)
  const rest = await page.js(`(() => { const s = __demo.state; return { t: s.t, restAt: s.restAt } })()`)
  await step(page, rest.restAt - rest.t)
  const turns = await page.js('__demo.turns()'), base = await page.js('__demo.base')
  const handsOk = near(turns['Minute hand'], -TAU * DIAL0 / 3600, 1e-4) && near(turns['Hour hand'], -TAU * DIAL0 / 43200, 1e-4)
  add('both hands land on 10:08:37', handsOk, `minute hand at ${(wrap(-turns['Minute hand']) / TAU * 60).toFixed(3)} min, hour hand at ${(wrap(-turns['Hour hand']) / TAU * 12).toFixed(4)} h`)
  const wheels = ['Barrel', 'Centre wheel', 'Third wheel', 'Fourth wheel', 'Escape wheel']
  const wheelsOk = wheels.every(n => near(turns[n], base[n], 1e-4))
  add('every wheel lands where the watch has it at rest (whole turns per turn of the hand)', wheelsOk,
    wheels.map(n => `${n.split(' ')[0].toLowerCase()} ${((turns[n] - base[n]) / TAU).toFixed(4)} turns off`).join(', '))

  // 5. The light and the pullback, on a fresh replay.
  await page.js('__demo.replay()')
  const st0 = await stepUntil(page, `s.lightAt !== null`, 'the light')
  const pullStart = st0.pull
  const lit = [await page.js('__demo.darkCleared()')], dist = [st0.distance]
  for (let k = 0; k < 24; k++) { const st = await step(page, 100); dist.push(st.distance); lit.push(st.phase === 'light' || st.phase === 'land' ? await page.js('__demo.darkCleared()') : 1) }
  const steps = lit.slice(1).map((v, i) => v - lit[i])
  const t05 = lit.findIndex(v => v >= .05), t95 = lit.findIndex(v => v >= .95)
  add('the lit area grows smoothly over about 2.2 s, with no jump', lit[0] < .03 && steps.every(v => v > -.01) && Math.max(...steps) < .12 && t95 - t05 >= 12 && t95 <= 23,
    `cleared ${lit.filter((_, i) => i % 4 === 0).map(v => Math.round(v * 100) + '%').join(' ')} every 0.4 s, at most ${(Math.max(...steps) * 100).toFixed(1)}% in 0.1 s, 5% to 95% in ${((t95 - t05) / 10).toFixed(1)} s`)
  const grows = dist.slice(1).every((d, i) => d >= dist[i] - 1e-6) && dist[dist.length - 1] > dist[0] * 1.5
  add('the camera pulls back as the light spreads, in one move', pullStart < .02 && grows, `distance ${dist[0].toFixed(2)} to ${dist[dist.length - 1].toFixed(2)} units over 2.4 s, never back`)

  // 6. The first try against the approved handover, from the landing to the page, sampled every 0.1 s:
  //    - how much of the frame's light arrives while nothing moves (Sam, c05: "the hero screen just loads"),
  //    - while the camera moves, how far the frame is from the live watch alone, at most (two images of the watch on
  //      screen at once: "two sequences stitched together"). Over the dial, with the loader's pictures peeled off.
  const series = {}
  const dialCircle = await page.js(`(() => { const d = __demo.dialRect(), k = 1 / 4 * (__lh.shots.after.width / innerWidth) * 2; return { cx: (d.x + d.w / 2) * k, cy: (d.y + d.h / 2) * k, r: d.w * .455 * k } })()`)
  for (const mode of ['dark', 'first']) {
    await page.js(`__demo.setMode('${mode}'); __demo.replay()`)
    await stepUntil(page, `s.landAt !== null`, mode + ' landing')
    const L = [], still = [], ghost = []
    for (let k = 0; k <= 36; k++) {
      await grab(page, 'f' + k, .25)
      const st = await page.js('__demo.state')
      L.push(await page.js(`__lh.lum('f${k}')`)); still.push(st.pull === 0)
      if (st.pull > 0 && st.phase !== 'done') {   // while the camera moves and the loader is still on screen
        await page.js('__demo.peel(true)'); await grab(page, 'p', .25); await page.js('__demo.peel(false)')
        ghost.push(await page.js(`__lh.diff('f${k}', 'p', ${JSON.stringify(dialCircle)}).inside`))
      }
      await step(page, 100)
    }
    const rise = Math.max(...L) - L[0] || 1
    let stillRise = 0
    for (let k = 1; k < L.length; k++) if (still[k - 1] && still[k] && L[k] > L[k - 1]) stillRise += L[k] - L[k - 1]
    series[mode] = { still: stillRise / rise, ghost: Math.max(...ghost) }
  }
  const D = series.dark, F = series.first
  add('the first try shows a jump the approved handover does not', F.still > .3 && D.still < .1 && F.ghost > 3 * D.ghost && D.ghost < 3,
    `light arriving before anything moves: ${Math.round(D.still * 100)}% in the dark, ${Math.round(F.still * 100)}% in the first try; ` +
    `a second image of the watch while the camera moves: at most ${D.ghost.toFixed(1)} of 255 over the dial in the dark, ${F.ghost.toFixed(1)} in the first try`)
  await page.js(`__demo.setMode('dark')`)

  // 7. Controls.
  await page.js(`document.getElementById('xray').click(); __demo.replay()`)
  await stepUntil(page, `s.phase === 'spin'`, 'the swap in X-ray')
  const xr = await page.js(`(() => { const d = document.getElementById('dark').getContext('2d').getImageData(3, 3, 1, 1).data
    return { pressed: document.getElementById('xray').getAttribute('aria-pressed') === 'true', cls: document.documentElement.classList.contains('xray'),
      violet: d[2] > d[1] + 20, legend: getComputedStyle(document.getElementById('legend')).display !== 'none', flag: document.getElementById('swapflag').classList.contains('on') } })()`)
  add('X-ray tints the dark layer, rims the pictures and flags the swap', Object.values(xr).every(Boolean), JSON.stringify(xr))
  await page.js(`document.getElementById('xray').click()`)
  await page.js(`document.getElementById('hold').click()`)
  await step(page, 4000)
  const held = await page.js('__demo.state.phase')
  await page.js(`document.getElementById('hold').click()`)
  await step(page, 1500)
  const released = await page.js('__demo.state.phase')
  add('Hold keeps the loader turning, and releasing it hands over', held === 'loader' && released !== 'loader' && released !== 'under', `held: ${held}, released: ${released}`)
  await page.js(`document.getElementById('slow').click()`)
  const slow = await page.js('__demo.state.rate')
  await page.js(`document.getElementById('slow').click()`)
  await page.js(`document.getElementById('replay').click()`)
  const rep = await page.js('__demo.state.phase')
  add('Slow motion runs the clock four times slower, Replay goes back to the loader', slow === .25 && rep === 'loader', `rate ${slow}, phase after Replay ${rep}`)
  return r
}

export async function reduced({ page }) {
  await page.until('window.__demo && window.__demo.built', 'watch built', 60000)
  const s = await page.js(`({ loader: document.getElementById('loader').classList.contains('is-done'),
    running: document.getAnimations().filter(a => a.playState === 'running').length, copy: +getComputedStyle(document.querySelector('.hero')).opacity,
    pull: __demo.state.pull, phase: __demo.state.phase, turns: __demo.turns() })`)
  return [
    { name: 'no loader motion: the composed still', ok: s.loader && s.running === 0, detail: `${s.running} animations running` },
    { name: 'the watch at the hero framing with the copy', ok: s.pull === 1 && s.copy === 1 },
    { name: 'the hands at rest on 10:08:37', ok: near(s.turns['Minute hand'], -TAU * DIAL0 / 3600, 1e-4) && near(s.turns['Hour hand'], -TAU * DIAL0 / 43200, 1e-4) },
  ]
}
