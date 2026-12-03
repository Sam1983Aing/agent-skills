// Light Pass: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. Starting a pass compiles nothing: the program count after the warm-up is the count during a pass, and the bar
//    switches each material between two programs that both already exist. Without the bar's warm-up (?nowarm) the
//    first pass does compile, which shows the measurement can see it.
// 2. Passes only start after the rest time: none while you drag, any motion ends a pass at once, and the next one starts
//    0.6 s after the camera comes to rest (300 ms after the last input at the earliest).
// 3. The highlight travels: the light the bar adds moves from left to right across the watch.
// 4. Between passes the frame costs what it costs with no light at all, and the first try (the bar always there at
//    intensity 0) costs more. Interleaved and compared by median, since other headless Chromes share the GPU.
// 5. The controls do what they say.

const STARTED = '!!window.__demo'
async function load(page, url) {
  await page.goto(url)
  await page.until(STARTED, 'demo started (the watch builds in 4 to 6 s)', 90000)
}
const mouse = (page, type, x, y, buttons = 0) => page.send('Input.dispatchMouseEvent', { type, x, y, button: type === 'mouseMoved' ? 'none' : 'left', buttons, clickCount: 1 })
const rank = a => { const s = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = Array(a.length); s.forEach(([, i], k) => { r[i] = k }); return r }
const corr = (a, b) => { const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n
  let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2 }
  return sa && sb ? sab / Math.sqrt(sa * sb) : 0 }

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]
  const desktop = label === 'desktop'

  // 1. No compile when a pass starts. The visitor is at rest on load, so the first pass comes on its own.
  await load(page, base)
  await page.until('__demo.state.on', 'the first pass', 10000)
  await wait(500)
  const s = await page.js(`({ now: __demo.state.programs, warm: __demo.programsAfterWarmUp, passes: __demo.log.filter(e => e.e === 'pass') })`)
  add('no new shader program appears when a pass starts', s.passes.length > 0 && s.now === s.warm && s.passes.every(p => p.programs === s.warm),
    `${s.warm} programs after the warm-up, ${s.passes.map(p => p.programs).join(', ')} on the frame the pass started, its draw ${s.passes.map(p => p.ms.toFixed(1)).join(', ')} ms`)
  const swap = await page.js('__demo.programSwap()')
  add('the bar swaps each material between two programs built behind the loader', swap.withBar !== swap.without && swap.cached >= 2 && swap.programs === s.warm,
    `program ${swap.withBar} with the bar, ${swap.without} without, ${swap.cached} held by the material, ${swap.programs} in all`)

  // 2. Rest. Drag the watch for 1.2 s: no pass while it moves, then one 0.6 s after it comes to rest.
  const [x, y] = desktop ? [1010, 430] : [200, 330]
  await page.js('__demo.pass.restart()')
  await page.until('__demo.state.on', 'a pass to interrupt', 3000)
  await mouse(page, 'mousePressed', x, y, 1)
  await mouse(page, 'mouseMoved', x + 6, y + 2, 1)
  await wait(60)
  const cut = await page.js('__demo.state.inScene')
  let litWhileMoving = 0
  for (let i = 1; i <= 12; i++) {
    await mouse(page, 'mouseMoved', x + 6 + i * 7, y + 2 + (i % 3), 1)
    await wait(100)
    if (await page.js('__demo.state.inScene')) litWhileMoving++
  }
  await mouse(page, 'mouseReleased', x + 90, y + 2, 0)
  add('any motion ends a pass at once', cut === false)
  add('no pass while the watch is being turned', litWhileMoving === 0, `bar in the scene on ${litWhileMoving} of 12 samples during a 1.2 s drag`)
  await page.until(`__demo.log.some(e => e.e === 'pass' && e.t > __demo.state.restAt && __demo.state.restAt > __demo.state.inputAt)`, 'the pass after the drag', 8000)
  const gap = await page.js(`(() => { const L = __demo.log, pass = L.filter(e => e.e === 'pass').pop(), rest = L.filter(e => e.e === 'rest' && e.t <= pass.t).pop(),
    input = L.filter(e => e.e === 'input' && e.t <= pass.t).pop(); return { afterRest: (pass.t - rest.t) / 1000, afterInput: (pass.t - input.t) / 1000 } })()`)
  // 0.6 s of stillness, counted in frames of at most 50 ms, so a busy machine can only make it later, never sooner.
  add('the next pass starts 0.6 s after the watch comes to rest', gap.afterRest >= .58 && gap.afterRest < 1.2 && gap.afterInput >= .88,
    `${gap.afterRest.toFixed(2)} s after rest, ${gap.afterInput.toFixed(2)} s after the last input`)

  // 3. The highlight travels. Drawn with and without the bar at fixed phases of a pass, same instant.
  await page.js('__demo.freeze(true); __demo.home()')
  const approach = [.05, .125, .2, .275, .35, .425], leave = [.8, .875, .95]
  const samples = []
  for (const p of [...approach, ...leave]) samples.push(await page.js(`__demo.sampleAt(${p})`))
  const across = v => (v - samples[0].watch[0]) / (samples[0].watch[1] - samples[0].watch[0])
  const a = samples.slice(0, approach.length), l = samples.slice(approach.length)
  const rho = corr(rank(approach), rank(a.map(s => s.x)))
  add('as the bar comes round, the light it adds moves across the watch', rho > .8 && across(a.at(-1).x) - across(a[0].x) > .2,
    `centroid of the added light at ${a.map(s => across(s.x).toFixed(2)).join(' ')} of the watch's width (rank correlation with the phase ${rho.toFixed(2)})`)
  const early = across(a[0].top), late = l.reduce((t, s) => t + across(s.top), 0) / l.length
  add('the brightest reflection starts on the left and leaves on the right', early < .35 && late > early + .3,
    `brightest 2% at ${early.toFixed(2)} at the start, ${late.toFixed(2)} at the end`)

  // 4. Frame cost (desktop only: one measurement is enough, and it is the slow part).
  if (desktop) {
    const f = await page.js('__demo.perf(16, 5)')
    const off = f.off / f.none, zero = f.zero / f.none
    add('between passes the frame costs what it costs with no light', Math.abs(off - 1) < .15,
      `no light ${f.none} ms, between passes ${f.off} ms (${((off - 1) * 100).toFixed(0)}%)`)
    add('the first try (always there at intensity 0) costs more', f.zero > f.off * 1.02,
      `always there ${f.zero} ms (+${((zero - 1) * 100).toFixed(0)}%), mid-pass ${f.on} ms`)
  }
  await page.js('__demo.freeze(false)')

  // 5. Controls.
  await page.js(`document.getElementById('xray').click()`)
  await page.js('__demo.pass.restart()')
  await page.until('__demo.state.on', 'a pass with X-ray on', 3000)
  const xr = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed'), outline: __demo.bar.children[0].visible,
    plan: getComputedStyle(document.querySelector('.plan')).display, bar: document.querySelector('#pBar').getAttribute('stroke') })`)
  add('X-ray draws the bar and the plan seen from above', xr.pressed === 'true' && xr.outline && xr.plan !== 'none' && xr.bar === '#fff1dc')
  await page.js(`document.getElementById('xray').click()`)
  await page.js(`document.querySelector('input[name="mode"][value="always"]').click()`)
  await page.until('__demo.state.phase === 1 || __demo.state.phase < 0', 'between passes', 6000)
  const always = await page.js('({ inScene: __demo.state.inScene, on: __demo.state.on, programs: __demo.state.programs, warm: __demo.programsAfterWarmUp })')
  add('the first try keeps the bar in the scene between passes, at intensity 0', always.inScene && !always.on && always.programs === always.warm)
  await page.js(`document.querySelector('input[name="mode"][value="pass"]').click()`)
  const off = await page.js('__demo.state.inScene')
  add('back to "only during a pass" takes it out again', off === false)
  await page.js(`document.getElementById('slow').click()`)
  await page.js(`document.getElementById('replay').click()`)
  await wait(900)
  const slow = await page.js('({ k: __demo.state.k, phase: __demo.state.phase, on: __demo.state.on })')
  add('Replay starts a pass, Slow motion runs it at a quarter speed', slow.on && slow.k === .25 && slow.phase > .05 && slow.phase < .3, `phase ${slow.phase.toFixed(2)} 0.9 s after Replay (0.5 at full speed)`)
  await page.js(`document.getElementById('slow').click()`)

  // 1b. Without the warm-up of the bar's version, the first pass compiles (desktop only).
  if (desktop) {
    await load(page, base + '?nowarm')
    await page.until('__demo.state.on', 'the first pass without the warm-up', 10000)
    await wait(300)
    const n = await page.js(`({ warm: __demo.programsAfterWarmUp, pass: __demo.log.find(e => e.e === 'pass') })`)
    add('without the warm-up the first pass compiles mid-page (what the warm-up prevents)', n.pass.programs > n.warm,
      `${n.warm} programs before, ${n.pass.programs} after the first pass, its frame took ${n.pass.ms.toFixed(0)} ms to draw`)
  }
  return r
}

export async function reduced({ page, wait }) {
  await page.until(STARTED, 'demo started', 90000)
  await wait(1500)
  const s = await page.js('({ passes: __demo.state.passes, inScene: __demo.state.inScene, programs: __demo.state.programs, note: document.getElementById("note").textContent })')
  return [
    { name: 'no pass, even at rest', ok: s.passes === 0 && !s.inScene },
    { name: 'the note says why', ok: /no passes/i.test(s.note), detail: s.note },
  ]
}
