// Running Hourglass: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// The sand is measured from what is drawn: each sand path's `d` is parsed, its transform attribute applied, and its
// area taken with the shoelace formula, every frame inside the page (the glass's rotation doesn't change an area).
// 1. While it runs, the sand on top and in the heap add up to a constant (the full top bulb).
// 2. The run takes the set time: the top's area falls in a straight line (constant flow), full to empty in `run`.
// 3. Hover (CDP mouseMoved) turns the glass over in 1.7 s, and the sand carries on from where it was: what was in the
//    heap is on top afterwards, and it runs on. "Starts over" (the page's version) fills the top instead.
// 4. Keyboard focus turns it too. Reduced motion shows a still that doesn't run or turn.

const TURN = 1.7, REST = 1.6

const MEASURE = `(() => {
  const area = p => {
    const m = p.transform.baseVal.consolidate()?.matrix, pts = []
    let x = 0, y = 0
    for (const [, c, args] of p.getAttribute('d').matchAll(/([MLHV])([^MLHVZ]*)/g)) {
      const n = args.trim().split(/[\\s,]+/).map(Number)
      if (c === 'H') x = n[0]; else if (c === 'V') y = n[0]; else { x = n[0]; y = n[1] }
      pts.push(m ? [m.a * x + m.c * y + m.e, m.b * x + m.d * y + m.f] : [x, y])
    }
    let s = 0
    for (let i = 0; i < pts.length; i++) { const [x1, y1] = pts[i], [x2, y2] = pts[(i + 1) % pts.length]; s += x1 * y2 - x2 * y1 }
    return Math.abs(s) / 2
  }
  const svg = document.querySelector('#logo svg'), g = svg.querySelector('.glass')
  const deg = g.transform.baseVal.length ? g.transform.baseVal.getItem(0).angle : 0
  return { top: area(svg.querySelector('.sand--top')), heap: area(svg.querySelector('.sand--heap')), deg,
    stream: +svg.querySelector('.stream').getAttribute('opacity') }
})()`
async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo', 'demo started')
  await page.js(`(() => { const l = document.getElementById('logo'); window.__ev = { ready: window.__demo.ready }
    for (const n of ['pointerenter', 'focus']) l.addEventListener(n, () => { window.__ev[n] = performance.now() }) })()`)
}
// Every frame for `ms`: { t: seconds since the named event, top, heap, deg, stream }.
const sample = (page, ms, ev) => page.js(`new Promise(res => { const out = [], t0 = performance.now()
  const f = () => { const now = performance.now(); out.push({ now, ...${MEASURE} }); if (now - t0 < ${ms}) requestAnimationFrame(f); else res(out) }; f() })`)
  .then(async s => { const at = await page.js(`window.__ev[${JSON.stringify(ev)}]`); return s.map(r => ({ ...r, t: (r.now - at) / 1000 })) })
const mouse = (page, x, y) => page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y })
const box = (page, sel) => page.js(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })()`)
// Least squares line through (t, v): slope and the largest distance of a point from the line.
function fit(pts) {
  const n = pts.length, mt = pts.reduce((s, p) => s + p[0], 0) / n, mv = pts.reduce((s, p) => s + p[1], 0) / n
  let stv = 0, stt = 0
  for (const [t, v] of pts) { stv += (t - mt) * (v - mv); stt += (t - mt) ** 2 }
  const slope = stv / stt
  return { slope, off: Math.max(...pts.map(([t, v]) => Math.abs(v - (mv + slope * (t - mt))))) }
}
const pct = (v, full) => `${(v / full * 100).toFixed(2)}%`

export async function check({ page, url, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // 1. A constant amount while it runs (the default: a minute, 38% gone at the start).
  await load(page, base)
  const FULL = await page.js('window.__demo.FULL')
  const running = await sample(page, 3000, 'ready')
  const totals = running.map(s => s.top + s.heap)
  const spread = (Math.max(...totals) - Math.min(...totals)) / FULL
  add('while it runs, top and heap add up to a constant', spread < .002 && Math.abs(totals[0] / FULL - 1) < .002,
    `total ${pct(Math.min(...totals), FULL)} to ${pct(Math.max(...totals), FULL)} of a full bulb over 3 s`)
  const minute = fit(running.map(s => [s.t, s.top]))
  add('a run lasts a minute (the default)', Math.abs(FULL / -minute.slope - 60) < 1.5 && running.every(s => s.stream === 1),
    `the top loses ${pct(-minute.slope, FULL)} a second, so full to empty in ${(FULL / -minute.slope).toFixed(1)} s, grains falling`)

  // 2. The set time, start to finish: a 6 s run from full, then the rest, then the glass turns itself over.
  await load(page, base + '?run=6&at=0')
  const whole = await sample(page, 8400, 'ready')
  const flow = whole.filter(s => s.t > .2 && s.t < 5.8)
  const line = fit(flow.map(s => [s.t, s.top]))
  const empty = whole.find(s => s.top < FULL * .001)?.t ?? Infinity
  add('the run takes the set time (6 s here)', Math.abs(FULL / -line.slope - 6) < .12 && Math.abs(empty - 6) < .12,
    `straight-line run time ${(FULL / -line.slope).toFixed(2)} s, top empty at ${empty.toFixed(2)} s, heap ${pct(whole.find(s => s.t > 6.3).heap, FULL)}`)
  add('constant flow: the top\'s area falls in a straight line', line.off < FULL * .01, `furthest point ${pct(line.off, FULL)} of a bulb off the line`)
  const auto = whole.find(s => s.deg !== 0)?.t ?? Infinity
  add(`run out, it turns itself over after a ${REST} s rest`, Math.abs(auto - (6 + REST)) < .12, `starts turning at ${auto.toFixed(2)} s`)

  // 3. Hover turns it over, and the sand carries on.
  await load(page, base)
  await wait(1200)
  const mark = await box(page, '#logo svg')
  await mouse(page, mark.x, mark.y)
  const turn = await sample(page, 3200, 'pointerenter')
  const before = turn[0], half = turn.filter(s => s.t < TURN / 2 - .05), late = turn.filter(s => s.t > TURN + .1)
  const done = turn.find(s => s.t > TURN / 2 && s.deg === 0)?.t ?? Infinity
  // Travel, frame to frame. Past halfway the glass is drawn 180 degrees back (the outline is the same upside down),
  // so that one jump is not travel.
  const travel = turn.slice(1).reduce((sum, s, i) => { const d = Math.abs(s.deg - turn[i].deg); return sum + (d < 100 ? d : Math.abs(d - 180)) }, 0)
  add(`hover turns the glass over in ${TURN} s`, Math.abs(done - TURN) < .1 && Math.abs(travel - 180) < 3, `upright again at ${done.toFixed(2)} s after ${travel.toFixed(1)} degrees of turning`)
  const after = late[0]
  add('the sand carries on: what was in the heap is on top after the turn', Math.abs(after.top - before.heap) < FULL * .006 && Math.abs(after.heap - before.top) < FULL * .006,
    `before: top ${pct(before.top, FULL)} heap ${pct(before.heap, FULL)}, after: top ${pct(after.top, FULL)} heap ${pct(after.heap, FULL)}`)
  const all = turn.map(s => s.top + s.heap)
  add('the amount stays the same through the turn', (Math.max(...all) - Math.min(...all)) / FULL < .003 && half.every(s => s.stream === 0),
    `total ${pct(Math.min(...all), FULL)} to ${pct(Math.max(...all), FULL)}, no stream while it turns`)
  add('then it runs on from there', late[late.length - 1].top < after.top - FULL * .005 && late[late.length - 1].stream === 1,
    `top ${pct(after.top, FULL)} to ${pct(late[late.length - 1].top, FULL)}`)
  await mouse(page, 8, Math.round(mark.y + 400))

  // The page's version, behind the switch: the top fills again.
  await load(page, base + '?mode=reset')
  await wait(1200)
  await mouse(page, mark.x, mark.y)
  const reset = await sample(page, 2200, 'pointerenter')
  const filled = reset.find(s => s.t > TURN + .1)
  add('Starts over (Chronos) fills the top bulb at the turn instead', filled && filled.top > FULL * .99 && filled.heap < FULL * .01,
    `after: top ${pct(filled?.top ?? 0, FULL)} heap ${pct(filled?.heap ?? 0, FULL)}`)
  await mouse(page, 8, Math.round(mark.y + 400))

  // 4. Keyboard focus turns it too.
  await load(page, base)
  for (let i = 0; i < 6 && !await page.js(`document.activeElement?.id === 'logo'`); i++) {
    const p = { key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 }
    await page.send('Input.dispatchKeyEvent', { type: 'keyDown', ...p }); await page.send('Input.dispatchKeyEvent', { type: 'keyUp', ...p })
  }
  const kb = await sample(page, 1000, 'focus')
  add('Tab to the logo turns the glass over', Math.max(...kb.map(s => Math.abs(s.deg))) > 30)

  // X-ray.
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`({ layer: getComputedStyle(document.querySelector('#loupe .xr')).display !== 'none', vol: getComputedStyle(document.querySelector('.vol')).display !== 'none',
    total: document.getElementById('vTot').textContent })`)
  add('X-ray shows the full shapes, the neck and floor, and the two volumes', x.layer && x.vol && x.total === '100.0%', `total reads ${x.total}`)
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__demo', 'demo started')
  const FULL = await page.js('window.__demo.FULL')
  const a = await page.js(MEASURE)
  const p = await box(page, '#logo svg')
  await mouse(page, p.x, p.y)
  await wait(1200)
  const b = await page.js(MEASURE)
  await mouse(page, 8, 8)
  return [
    { name: 'a still: the glass part-way through, no stream', ok: Math.abs(a.top / FULL - .6) < .005 && Math.abs(a.heap / FULL - .4) < .005 && a.stream === 0, detail: `top ${pct(a.top, FULL)} heap ${pct(a.heap, FULL)}` },
    { name: 'it neither runs nor turns on hover', ok: b.top === a.top && b.heap === a.heap && b.deg === 0 },
  ]
}
