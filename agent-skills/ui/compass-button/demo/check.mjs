// Compass Button: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// A sampler installed before the page's own scripts reads the button's needle angle from the DOM on every frame
// (the needle's transform relative to its parent), and counts every requestAnimationFrame the page asks for.
// 1. Picked up: the needle opens 140° off north and swings back as a damped oscillation: the swings alternate,
//    each one about 0.42 of the one before, one full swing every 1.12 s, inside 1° of north by about 3 s.
// 2. At rest it stops: no animation frame is requested once it has settled (Drift off).
// 3. A real hover swings it past 90° and settles it on 90°, leaving brings it back. Keyboard focus does the same.
//    A wheel scroll pushes it. The plate leans toward the pointer.
// 4. The shadow sits on a group that never turns. Slow motion, the flat first try and the controls do what they say.

const SAMPLER = `(() => { if (window.__probe) return
  const P = window.__probe = { raf: 0, samples: [] }
  const raf = window.requestAnimationFrame.bind(window)
  window.requestAnimationFrame = cb => { P.raf++; return raf(cb) }
  const deg = el => {
    if (el instanceof SVGGraphicsElement && el.parentNode instanceof SVGGraphicsElement) {
      const m = el.parentNode.getCTM().inverse().multiply(el.getCTM()); return Math.atan2(m.b, m.a) * 180 / Math.PI }
    const s = getComputedStyle(el); let a = 0
    if (s.transform && s.transform !== 'none') { const m = new DOMMatrix(s.transform); a += Math.atan2(m.b, m.a) * 180 / Math.PI }
    if (s.rotate && s.rotate !== 'none') a += parseFloat(s.rotate.split(' ').pop()) || 0
    return a
  }
  P.deg = deg
  let prev = null
  const tick = () => {
    const n = [...document.querySelectorAll('[data-compass] [data-needle]')].find(e => e.getClientRects().length)
    if (n) { let a = deg(n); if (prev !== null) { while (a - prev > 180) a -= 360; while (a - prev < -180) a += 360 } prev = a; P.samples.push([performance.now(), a]) }
    raf(tick)
  }
  raf(tick)
})()`
let installed = false

async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo && !!window.__probe', 'demo started')
}
const since = page => page.js('(performance.now() - window.__demo.ready) / 1000')
async function at(page, wait, s) { const now = await since(page); if (s > now) await wait((s - now) * 1000) }
// The samples since a moment (performance.now ms), as [seconds after it, angle].
const take = (page, from) => page.js(`window.__probe.samples.filter(s => s[0] >= ${from}).map(s => [(s[0] - ${from}) / 1000, s[1]])`)
function extrema(s, min = .3) {
  const out = []
  for (let i = 1; i < s.length - 1; i++) {
    const [t, a] = s[i], p = s[i - 1][1], n = s[i + 1][1]
    if (Math.abs(a) > min && ((a > p && a >= n) || (a < p && a <= n))) out.push([t, a])
  }
  return out
}
const after = (s, t) => s.filter(x => x[0] >= t)
const near = (s, t) => s.reduce((b, x) => Math.abs(x[0] - t) < Math.abs(b[0] - t) ? x : b, s[0])
async function mouse(page, x, y) { await page.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x, y, pointerType: 'mouse' }) }
async function key(page, k = 'Tab') {
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code: k, windowsVirtualKeyCode: 9 })
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code: k, windowsVirtualKeyCode: 9 })
}

export async function check({ page, url, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  if (!installed) { await page.send('Page.addScriptToEvaluateOnNewDocument', { source: SAMPLER }); installed = true }
  const base = url.split('?')[0]

  // 1. Picked up: the free settle from 140°, Drift off and no autoplay so the oscillation is the spring alone.
  await load(page, base + '?drift=0&auto=0')
  const ready = await page.js('window.__demo.ready')
  await at(page, wait, 6.2)
  const s = await take(page, ready)
  const a0 = s.find(x => x[0] > 0)
  add('opens 140° off north', !!a0 && Math.abs(a0[1] - 140) < 3, a0 ? `${a0[1].toFixed(1)}° at ${a0[0].toFixed(2)} s` : 'no samples')
  const pk = extrema(s).slice(0, 6)
  const alt = pk.length >= 5 && pk.every((p, i) => !i || Math.sign(p[1]) !== Math.sign(pk[i - 1][1]))
  const ratios = pk.slice(1).map((p, i) => Math.abs(p[1] / pk[i][1]))
  const shrink = ratios.length >= 4 && ratios.every(q => q > .34 && q < .5)
  add('damped oscillation: the swings alternate and shrink', alt && shrink,
    `peaks ${pk.map(p => `${p[1].toFixed(1)}° at ${p[0].toFixed(2)} s`).join(', ')} · each ${ratios.map(q => q.toFixed(2)).join(' / ')} of the last`)
  const periods = pk.slice(2).map((p, i) => p[0] - pk[i][0])
  const mean = periods.reduce((a, b) => a + b, 0) / (periods.length || 1), spread = periods.length ? Math.max(...periods) - Math.min(...periods) : 9
  add('a stable period of 1.12 s', periods.length >= 3 && Math.abs(mean - 1.118) < .07 && spread < .07, `${periods.map(p => p.toFixed(3)).join(' / ')} s`)
  const out1 = s.filter(x => x[0] > 0 && Math.abs(x[1]) > 1).pop()
  add('settles inside 1° of north by 3.2 s', !!out1 && out1[0] < 3.2, out1 ? `last outside 1° at ${out1[0].toFixed(2)} s` : '')
  // 2. Rest: nothing asks for a frame.
  const rest = await page.js('({ n: window.__probe.raf, run: window.__demo.compass.running, a: document.querySelector("[data-compass] [data-needle]").getAttribute("transform") })')
  await wait(700)
  const rest2 = await page.js('window.__probe.raf')
  add('at rest it stops asking for animation frames', !rest.run && rest2 === rest.n && rest.a === 'rotate(0.00)', `${rest2 - rest.n} frames requested in 0.7 s, needle ${rest.a}`)

  // 3. Hover, then leave, with real mouse events. Starts at rest on north.
  await load(page, base + '?drift=0&auto=0&start=0')
  await wait(300)
  const box = await page.js(`(() => { const b = document.querySelector('#book .bl').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2, l: b.left, t: b.top } })()`)
  let t0 = await page.js('performance.now()')
  await mouse(page, box.x, box.y)
  await wait(2800)
  const hv = await take(page, t0)
  const hp = extrema(hv)[0], h26 = near(hv, 2.6)
  add('hover swings it past 90° and settles it on 90°', !!hp && hp[1] > 115 && hp[1] < 140 && Math.abs(h26[1] - 90) < 3,
    hp ? `first swing to ${hp[1].toFixed(1)}° at ${hp[0].toFixed(2)} s, ${h26[1].toFixed(1)}° at 2.6 s` : 'no swing')
  await mouse(page, box.l + 2, box.t + 1)   // the label's top left corner: the plate leans that way
  await wait(80)
  const tilt = await page.js(`(() => { const b = document.getElementById('book'); return [parseFloat(b.style.getPropertyValue('--rx')), parseFloat(b.style.getPropertyValue('--ry'))] })()`)
  add('the plate leans toward the pointer, at most 5° and 3.5°', Math.abs(tilt[0]) > .5 && Math.abs(tilt[0]) <= 5 && Math.abs(tilt[1]) <= 3.5, `rotateX ${tilt[0]}°, rotateY ${tilt[1]}°`)
  t0 = await page.js('performance.now()')
  await mouse(page, 20, 420)
  await wait(2800)
  const lv = await take(page, t0)
  const lp = extrema(lv)[0], l26 = near(lv, 2.6)
  add('leaving swings it back past north and settles it there', !!lp && lp[1] < -20 && Math.abs(l26[1]) < 3,
    lp ? `swing to ${lp[1].toFixed(1)}° at ${lp[0].toFixed(2)} s, ${l26[1].toFixed(1)}° at 2.6 s` : 'no swing')

  // Keyboard focus points it in, focus moving on lets it go.
  for (let i = 0; i < 14 && !(await page.js(`document.activeElement?.id === 'book'`)); i++) await key(page)
  t0 = await page.js('performance.now()')
  await wait(1200)
  const fv = await take(page, t0)
  await key(page)
  const t1 = await page.js('performance.now()')
  await wait(2800)
  const bv = await take(page, t1)
  add('keyboard focus points it in, moving on lets it go', Math.max(...fv.map(x => x[1])) > 80 && Math.abs(near(bv, 2.6)[1]) < 3,
    `max ${Math.max(...fv.map(x => x[1])).toFixed(1)}° while focused, ${near(bv, 2.6)[1].toFixed(1)}° 2.6 s after`)

  // A wheel scroll pushes it.
  t0 = await page.js('performance.now()')
  for (let i = 0; i < 4; i++) { await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: 300, y: 500, deltaX: 0, deltaY: 120 }); await wait(30) }
  await wait(900)
  const sv = await take(page, t0)
  const smax = Math.max(...sv.map(x => Math.abs(x[1])))
  add('a scroll pushes the needle', smax > 5, `swung ${smax.toFixed(1)}° after four wheel ticks (scrolled to ${await page.js('scrollY')} px)`)
  await page.js('scrollTo(0, 0)')

  // 4. The shadow, the flat first try, slow motion, the controls.
  const sh = await page.js(`(() => { const n = document.querySelector('#book .cp [data-needle]'); return { own: getComputedStyle(n).filter, parent: getComputedStyle(n.parentNode).filter } })()`)
  add('the shadow sits on a group that never turns', sh.own === 'none' && /drop-shadow/.test(sh.parent), `needle: ${sh.own}, its parent: ${sh.parent.slice(0, 40)}`)

  await page.js(`document.querySelector('input[value=flat]').click()`)
  await page.js(`window.__demo.compass.kick(200)`)   // this page started at rest on north: push it so there is a swing to compare
  await wait(250)
  const flat = await page.js(`(() => { const f = document.querySelector('#book .flat [data-needle]'), d = document.querySelector('#book .cp [data-needle]')
    return { shown: f.getClientRects().length > 0 && d.getClientRects().length === 0, f: f.getAttribute('transform'), d: d.getAttribute('transform') } })()`)
  add('Flat (the first try) swaps the face, the same spring drives it', flat.shown && flat.f === flat.d && flat.f !== 'rotate(0.00)', `flat ${flat.f}, depth ${flat.d}`)

  await load(page, base + '?drift=0&auto=0&slow=1')
  const ready2 = await page.js('window.__demo.ready')
  await at(page, wait, 2.7)
  const sl = await take(page, ready2)
  const first = extrema(sl)[0]
  add('Slow motion stretches the swing four times', !!first && Math.abs(first[0] - 4 * .558) < .15, first ? `first swing back at ${first[0].toFixed(2)} s (1x: 0.56 s)` : 'no swing')

  await page.js(`document.getElementById('xray').click()`)
  const xr = await page.js(`document.getElementById('xray').getAttribute('aria-pressed') === 'true' && getComputedStyle(document.querySelector('.xr')).display !== 'none'`)
  add('X-ray shows the target line', xr)
  await page.js(`document.getElementById('replay').click()`)
  await wait(150)
  const rp = await page.js(`Math.abs(window.__demo.compass.angle) > 100`)
  add('Replay picks the compass up again (back to 140°)', rp)
  return r
}

export async function reduced({ page, wait }) {
  const a = await page.js(`(() => { const n = document.querySelector('[data-compass] [data-needle]'); return { t: n.getAttribute('transform'), raf: window.__probe ? window.__probe.raf : 0 } })()`)
  await wait(600)
  const b = await page.js(`window.__probe ? window.__probe.raf : 0`)
  return [
    { name: 'the needle rests on north', ok: a.t === 'rotate(0)', detail: a.t },
    { name: 'no animation frames', ok: b === a.raf, detail: `${b - a.raf} in 0.6 s` },
  ]
}
