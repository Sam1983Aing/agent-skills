// Scroll-Reactive Light Blades: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// The demo's clock is stopped and stepped by hand (1/60 s), so the numbers do not depend on how busy the GPU is.
// 1. The blades follow the scroll's speed with the set lag: a sudden full-speed scroll reaches 63% in 0.17 s.
// 2. On screen, the pulses run up the blades while scrolling down, down them while scrolling up, about 13 units a
//    second at full speed against a 0.45 unit drift at rest, and brighter. Measured from the glow beside one tube, with
//    the same instant drawn without the response subtracted, so only the scroll's bands are left.
// 3. It settles back when the scroll stops: half the energy after 0.5 s, under a tenth after 2 s, the drift again.
// 4. A real wheel scroll drives it through Lenis and the eased camera, and scrolling back reverses the flow.
// 5. Budget: 22 blades in 4 draw calls, the response adds none and costs nothing measurable, the signal is
//    a few nanoseconds of JavaScript a frame.
// 6. The controls do what they say.

const STARTED = '!!window.__demo'
async function load(page, url) {
  await page.goto(url)
  await page.until(STARTED, 'demo started (the watch builds in 4 to 6 s)', 120000)
}
// The shift (in samples, sub-sample) that best lines profile a up with profile b: positive means b moved upward.
function shift(a, b, max) {
  const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n, c = {}
  for (let s = -max - 1; s <= max + 1; s++) {
    let sum = 0, k = 0
    for (let i = Math.max(0, -s); i < n && i + s < n; i++) { sum += (a[i] - ma) * (b[i + s] - mb); k++ }
    c[s] = sum / Math.max(1, k)
  }
  let best = 0
  for (let s = -max; s <= max; s++) if (c[s] > c[best]) best = s
  const d = c[best - 1] - 2 * c[best] + c[best + 1]
  return d < 0 ? best + .5 * (c[best - 1] - c[best + 1]) / d : best
}
const N = 400

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]
  await load(page, base)

  // 1. The lag. From rest, full speed from one frame to the next, stepped at 60 frames a second.
  await page.js('__demo.freeze(true); __demo.at(.5)')
  const rise = await page.js('Array.from({ length: 30 }, () => __demo.step(1, 1 / 60, 1).vel)')
  const t63 = (rise.findIndex(v => v >= 1 - Math.exp(-1)) + 1) / 60
  add('the blades follow the scroll speed 0.17 s behind (63% of a step)', t63 > .13 && t63 < .21, `${t63.toFixed(3)} s to 63%, ${rise[29].toFixed(2)} after 0.5 s`)

  // 2. The pulses on screen: at rest, scrolling down at full speed, scrolling up.
  const unitsPerSample = await page.js(`(() => { const p = __demo.profile(${N}, { bandOnly: true }); return p ? p.units / (${N} - 1) : 0 })()`)
  async function bandSpeed(speed, settle, dt) {
    await page.js(`__demo.step(${Math.round(settle * 60)}, 1 / 60, ${speed})`)
    const a = await page.js(`__demo.profile(${N}, { bandOnly: true })`)
    await page.js(`__demo.step(${Math.round(dt * 60)}, 1 / 60, ${speed})`)
    const b = await page.js(`__demo.profile(${N}, { bandOnly: true })`)
    if (!a || !b) return { speed: NaN, peak: NaN, blade: [NaN, NaN], pixels: 0 }
    return { speed: shift(a.lum, b.lum, 70) * unitsPerSample / dt, peak: Math.max(...b.lum), blade: a.blade, pixels: a.pixels }
  }
  const rest = await bandSpeed(0, 3, 2)
  const down = await bandSpeed(1, 1.5, .1)
  const up = await bandSpeed(-1, 1.5, .1)
  add('scrolling down, the pulses run up the blades many times faster than at rest', down.speed > 8 && Math.abs(rest.speed) < 1.5 && down.speed > 8 * Math.max(.3, Math.abs(rest.speed)),
    `${down.speed.toFixed(1)} units/s at full speed, ${rest.speed.toFixed(2)} at rest (set: 13 and 0.45), blade at ${down.blade.map(v => v.toFixed(1)).join(', ')}, ${down.pixels} px tall`)
  add('scrolling up, they run down', up.speed < -6, `${up.speed.toFixed(1)} units/s (set: -12)`)
  add('and the pulses are brighter while scrolling', down.peak > rest.peak * 1.4, `band peak ${down.peak.toFixed(0)} against ${rest.peak.toFixed(0)} at rest (4.1 times before tone mapping)`)

  // 3. Settling: a 1.5 s full-speed scroll, then nothing.
  await page.js('__demo.step(90, 1 / 60, 1)')
  const half = await page.js('__demo.step(30, 1 / 60, 0).energy')
  const late = await page.js('__demo.step(90, 1 / 60, 0).energy')
  add('it settles back when the scroll stops', half > .35 && half < .65 && late < .1, `energy ${half.toFixed(2)} 0.5 s after the stop, ${late.toFixed(3)} after 2 s`)
  const after = await bandSpeed(0, 1, 2)
  add('and the pulses go back to their slow drift', Math.abs(after.speed) < 1.5, `${after.speed.toFixed(2)} units/s 5 s after the stop`)
  const off = await page.js(`(() => { __demo.setCurrent(false); const p = __demo.profile(${N}, { bandOnly: true }); __demo.setCurrent(true); return Math.max(...p.lum.map(Math.abs)) })()`)
  add('the first try has no bands at all', off < 2, `largest difference ${off.toFixed(1)}`)

  // 4. The real path: wheel events through Lenis and the eased camera.
  await page.js('__demo.freeze(false); __demo.at(.3)')
  await wait(300)
  const before = await page.js('__demo.state')
  const [x, y] = label === 'desktop' ? [980, 450] : [200, 300]
  let peak = 0
  for (let i = 0; i < 10; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: 90 })
    await wait(70)
    peak = Math.max(peak, await page.js('__demo.state.energy'))
  }
  await wait(500)
  const mid = await page.js('__demo.state')
  peak = Math.max(peak, mid.energy)
  for (let i = 0; i < 10; i++) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y, deltaX: 0, deltaY: -90 })
    await wait(70)
  }
  await wait(900)
  const back = await page.js('__demo.state')
  add('a real wheel scroll drives it, and scrolling back reverses the flow', mid.sD > before.sD + 5 && peak > .2 && mid.flow > before.flow + .3 && back.flow < mid.flow - .3,
    `camera ${before.sD.toFixed(0)} to ${mid.sD.toFixed(0)} vh, energy peak ${peak.toFixed(2)}, flow ${before.flow.toFixed(1)} to ${mid.flow.toFixed(1)} and back to ${back.flow.toFixed(1)}`)

  // 5. Budget (desktop only).
  if (label === 'desktop') {
    await page.js('__demo.freeze(true); __demo.at(.5); __demo.step(60, 1 / 60, 1)')
    const f = await page.js('__demo.perf(14, 5)')
    add(`${await page.js('__demo.blades')} blades in 4 draw calls, and the response adds none`, f.calls.current - f.calls.none === 4 && f.calls.current === f.calls.static,
      `${f.calls.none} calls without blades, ${f.calls.static} static, ${f.calls.current} reactive`)
    add('the response costs nothing measurable over the static blades', f.current <= f.static * 1.12 + .25 && f.current - f.none < 3,
      `reactive ${f.current} ms, static ${f.static} ms, no blades ${f.none} ms, the signal ${(f.signalUs * 1000).toFixed(0)} ns a frame`)
    await page.js('__demo.freeze(false)')
  }

  // 6. Controls.
  await page.js(`document.getElementById('xray').click()`)
  await wait(300)
  const xr = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed'), chart: getComputedStyle(document.querySelector('.signal')).display,
    tint: __demo.uniforms.xray.value, drawn: document.getElementById('chart').width > 0 })`)
  add('X-ray shows the scroll signal and tints the bands', xr.pressed === 'true' && xr.chart !== 'none' && xr.tint === 1 && xr.drawn)
  await page.js(`document.getElementById('xray').click()`)
  await page.js(`document.querySelector('input[name="mode"][value="static"]').click()`)
  const st = await page.js('__demo.uniforms.current.value')
  await page.js(`document.querySelector('input[name="mode"][value="current"]').click()`)
  add('the first-try switch turns the response off and on', st === 0 && await page.js('__demo.uniforms.current.value') === 1)
  await page.js(`document.getElementById('slow').click(); document.getElementById('replay').click()`)
  await wait(1200)
  const rp = await page.js('__demo.state')
  add('Replay walks the hall, Slow motion slows it to a quarter', rp.walking && rp.k === .25 && rp.scroll > 0, `scroll ${rp.scroll.toFixed(1)} vh 1.2 s into the walk`)
  await page.js(`document.getElementById('slow').click()`)
  return r
}

export async function reduced({ page, wait }) {
  await page.until(STARTED, 'demo started', 120000)
  await wait(800)
  await page.js('scrollTo(0, innerHeight * 1.2)')
  await wait(700)
  const s = await page.js('({ walking: __demo.state.walking, energy: __demo.state.energy, sD: __demo.state.sD, scroll: __demo.state.scroll, note: document.getElementById("note").textContent })')
  return [
    { name: 'no walk on load', ok: !s.walking },
    { name: 'scroll moves the camera, the blades hold still', ok: Math.abs(s.sD - s.scroll) < .5 && s.energy === 0, detail: `camera at ${s.sD.toFixed(0)} vh, energy ${s.energy}` },
    { name: 'the note says why', ok: /reduced motion/i.test(s.note), detail: s.note },
  ]
}
