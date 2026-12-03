// Chronograph Button: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// The hand's angle is read from the computed `rotate` of the button's own hand (the animated value, mid-transition),
// sampled on every frame inside the page and timed from the real pointer or focus event.
// 1. At rest the hand stands at 0.
// 2. A real hover (CDP mouseMoved): the sweep reaches 360 degrees in the set time (1.1 s), moving all the way.
// 3. Then it advances 6 degrees a second in steps: plateaus 6 degrees apart, one a second, the first 2 s after arrival.
// 4. Leaving flies back to twelve (the last whole turn) within the set time (0.55 s), backwards.
// 5. Keyboard focus does the same as hover, blur the same as leaving. A tap gives one sweep and no ticks.
// 6. The controls do what they say. Reduced motion keeps the hand still.

const SWEEP = 1.1, FLY = .55, TICK = 1, STEP = 6, FIRST = 2

async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo', 'demo started')
  await page.js(`(() => { const b = document.getElementById('reserve'); window.__ev = {}
    for (const n of ['pointerenter', 'pointerleave', 'pointerdown', 'focus', 'blur']) b.addEventListener(n, () => { window.__ev[n] = performance.now() }) })()`)
}
const box = (page, sel) => page.js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
const mouse = (page, x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
const key = async (page, shift = false) => {
  const p = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9, modifiers: shift ? 8 : 0 }
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...p }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...p })
}
// Every frame for `ms`: [time since the named event in s, angle].
const sample = (page, ms, ev) => page.js(`new Promise(res => { const out = [], t0 = performance.now()
  const f = () => { const now = performance.now(); out.push([now, window.__demo.angle()]); if (now - t0 < ${ms}) requestAnimationFrame(f); else res(out) }; f() })`)
  .then(async s => { const at = await page.js(`window.__ev[${JSON.stringify(ev)}]`); return s.map(([t, a]) => [(t - at) / 1000, a]) })

// Plateaus: runs of frames where the angle holds still for at least 0.25 s. Each with its level and start time.
function plateaus(s, from) {
  const out = []
  let i = s.findIndex(([t]) => t >= from)
  while (i >= 0 && i < s.length) {
    let j = i
    while (j + 1 < s.length && Math.abs(s[j + 1][1] - s[i][1]) < .05) j++
    if (s[j][0] - s[i][0] >= .25) out.push({ level: s[i][1], start: s[i][0], end: s[j][0] })
    i = j + 1
  }
  return out
}
const reach = (s, target, from = 0) => s.find(([t, a]) => t >= from && Math.abs(a - target) < .5)?.[0] ?? Infinity

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // 1. Rest.
  await load(page, base + '?auto=0')
  await wait(1200)
  const rest = await page.js(`({ a: window.__demo.angle(), m: document.querySelector('#reserve .sub__hand').dataset.m || '' })`)
  add('at rest the hand stands at 0', rest.a === 0 && !rest.m, `${rest.a} degrees`)

  // 2 and 3. A real hover, held for 4.6 s.
  const pill = await box(page, '#reserve')
  await mouse(page, pill.x, pill.y)
  const held = await sample(page, 4700, 'pointerenter')
  const swept = reach(held, 360)
  const mid = held.find(([t]) => t >= SWEEP / 2)?.[1] ?? 0
  add(`hover: the sweep reaches 360 degrees in ${SWEEP} s`, Math.abs(swept - SWEEP) < .12, `360 at ${swept.toFixed(2)} s, ${mid.toFixed(0)} degrees halfway`)
  add('hover: the sweep moves all the way round (not a jump)', mid > 40 && mid < 320, `${mid.toFixed(1)} degrees at ${SWEEP / 2} s`)
  const steps = plateaus(held, swept)
  const levels = steps.map(p => p.level), gaps = levels.slice(1).map((v, i) => v - levels[i])
  const onsets = steps.slice(1).map(p => p.start), firsts = steps.slice(0, -1).map(p => p.end)
  add(`hover: then ${STEP} degrees a step`, levels.length >= 4 && gaps.every(g => Math.abs(g - STEP) < .1),
    `plateaus at ${levels.map(v => v.toFixed(1)).join(', ')}`)
  const leaves = firsts.map(t => t + 1 / 60)   // a step starts the frame after its plateau ends
  const intervals = leaves.slice(1).map((t, i) => t - leaves[i])
  add(`hover: one step a second, the first ${FIRST} s after arrival`, leaves.length >= 3 && Math.abs(leaves[0] - FIRST) < .1 && intervals.every(d => Math.abs(d - TICK) < .08),
    `steps at ${leaves.map(t => t.toFixed(2)).join(', ')} s`)
  const still = held.filter(([t, a]) => t > swept + .05 && levels.some(v => Math.abs(a - v) < .05)).length / held.filter(([t]) => t > swept + .05).length
  add('hover: the hand rests between steps (stepped, not creeping)', still > .6, `${Math.round(still * 100)}% of frames on a plateau`)

  // 4. Leave: back to the last whole turn.
  const top = held[held.length - 1][1], zero = Math.floor(top / 360) * 360
  await mouse(page, 8, Math.round(pill.y + 220))
  const fly = await sample(page, 1000, 'pointerleave')
  const back = reach(fly, zero)
  const backwards = fly.every(([, a], i) => i === 0 || a <= fly[i - 1][1] + .05)
  add(`leave: flies back to twelve within ${FLY} s`, back <= FLY + .1 && backwards, `${top.toFixed(0)} to ${zero} degrees in ${back.toFixed(2)} s, ${backwards ? 'always backwards' : 'not monotonic'}`)

  // 5. Keyboard focus, then blur.
  for (let i = 0; i < 8 && !await page.js(`document.activeElement?.id === 'reserve'`); i++) await key(page)
  const focused = await sample(page, 2300, 'focus')
  const swept2 = reach(focused, zero + 360)
  const tick2 = focused.find(([t, a]) => t > swept2 && a > zero + 360.05)?.[0] ?? Infinity
  add('focus: Tab to the button sweeps and ticks like hover', Math.abs(swept2 - SWEEP) < .12 && Math.abs(tick2 - FIRST) < .1,
    `${zero + 360} at ${swept2.toFixed(2)} s, first tick at ${tick2.toFixed(2)} s`)
  await key(page)
  const blur = await sample(page, 900, 'blur')
  const back2 = reach(blur, zero + 360)
  add('blur: Tab away flies back to twelve', back2 <= FLY + .1, `in ${back2.toFixed(2)} s`)

  // A tap (phone pass): one sweep, no ticks, nothing to fly back from.
  if (label === 'phone') {
    await load(page, base + '?auto=0')
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 })
    const p = await box(page, '#reserve')
    await page.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x: p.x, y: p.y }] })
    await page.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
    const tap = await sample(page, 3400, 'pointerdown')
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: false })
    const tapped = reach(tap, 360)
    const after = tap.filter(([t]) => t > 1.3).map(([, a]) => a)
    add('tap: one sweep, then it stays at twelve (no ticks)', Math.abs(tapped - SWEEP) < .15 && after.every(a => Math.abs(a - 360) < .05), `360 at ${tapped.toFixed(2)} s, ${after.length} frames after at ${[...new Set(after.map(a => a.toFixed(1)))].join('/')}`)
  }

  // 6. The demo: plays the story once on its own, and the controls.
  await load(page, base)
  await wait(2300)
  const ghost = await page.js(`({ a: window.__demo.angle(), on: document.getElementById('reserve').classList.contains('is-reach') })`)
  add('on load it plays the story once on its own', ghost.a === 360 && ghost.on, `${ghost.a} degrees at 2.3 s`)
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`({ marks: document.querySelectorAll('#track line').length, shown: getComputedStyle(document.getElementById('track')).display !== 'none',
    pressed: document.getElementById('xray').getAttribute('aria-pressed') === 'true' })`)
  add('X-ray shows the 60-mark seconds track and the pivot', x.marks === 60 && x.shown && x.pressed)
  await load(page, base + '?icon=arrow&auto=0')
  const a = await box(page, '#reserve')
  await mouse(page, a.x, a.y)
  await wait(700)
  const arrow = await page.js(`({ tx: parseFloat(getComputedStyle(document.querySelector('#reserve .arrow')).translate) || 0,
    dial: getComputedStyle(document.querySelector('#reserve .sub')).display })`)
  add('Arrow (c01) brings back the arrow that slides on hover', arrow.tx === 4 && arrow.dial === 'none', `translate ${arrow.tx}px`)
  await mouse(page, 8, 8)
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__demo', 'demo started')
  const p = await box(page, '#reserve')
  await mouse(page, p.x, p.y)
  await wait(1600)
  const s = await page.js(`({ a: window.__demo.angle(), m: document.querySelector('#reserve .sub__hand').dataset.m || '', dial: window.__demo.dial })`)
  await mouse(page, 8, 8)
  return [
    { name: 'the hand stays at twelve on hover', ok: s.a === 0 && !s.m, detail: `${s.a} degrees` },
    { name: 'no dial script runs', ok: s.dial === null },
  ]
}
