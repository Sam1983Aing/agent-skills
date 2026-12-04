// Page-Flip Book: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// Everything is read off the leaves' own vertices in world space (__demo.section), not off the numbers that drove them.
// 1. The first leaf turns by itself on load: flat at the start, mid-turn about a second in, flat on the left by 3.2 s.
// 2. The bent sheet keeps its length (arc length within 1% of the page width) at every point of a turn, never dips
//    below its own spine, and its free edge trails where a rigid board would be by more than 0.3 rad at mid-turn.
// 3. A turned leaf lands flat, on the left, on top of the stack.
// 4. The turn follows the scroll both ways: scrolled to mid-turn, past it and back, and with real wheel events.
// 5. The camera reads one spread at a time: its target is on the open book at every rest and turn, on the left page as
//    a rest begins and on the right as it ends, and the spread shown is the one that rest belongs to.
// 6. The two shortcuts fail where the skill says: the rigid board has no trailing edge, the hinge and bulge stretches.
// 7. Every note fits its page (no line past the margin, the signature above the foot).
// 8. On a wide screen the open book stays clear of the heading and the panel. The pull back shows the whole book.
// 9. X-ray shows the rig, Replay turns the first leaf again, Slow motion slows it.

async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo', 'book built', 40000)
}
const elapsed = (page) => page.js('(performance.now() - __demo.ready) / 1000')
async function until(page, wait, s) { const now = await elapsed(page); if (s > now) await wait((s - now) * 1000) }

// In the page: angles of a leaf's tail edge in the plane across the spine (r: toward the right page, y: up).
const GEOM = `(() => {
  const d = __demo
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
  const len = (a) => Math.hypot(...a)
  window.__g = {
    right: null,
    // the direction toward the right page, from a leaf lying flat on the right
    calibrate(i) { const s = d.section(i), v = sub(s[s.length - 1], s[0]); v[1] = 0; const l = len(v); this.right = v.map((x) => x / l) },
    ang(v) { return Math.atan2(v[1], dot(v, this.right)) },
    read(i) {
      const s = d.section(i), n = s.length - 1
      let arc = 0; for (let k = 0; k < n; k++) arc += len(sub(s[k + 1], s[k]))
      const spine = this.ang(sub(s[1], s[0])), edge = this.ang(sub(s[n], s[n - 1])), chord = this.ang(sub(s[n], s[0]))
      const ys = s.map((p) => p[1]), theta = d.angle(i)
      return { theta, arc, width: d.pageWidth, spine, edge, chord, trail: theta - chord, minRise: Math.min(...ys) - s[0][1], ySpread: Math.max(...ys) - Math.min(...ys), y0: s[0][1] }
    },
  }
})()`

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]
  const desktop = label === 'desktop'

  // 1. The first leaf turns on load.
  await load(page, base)
  const samples = []
  for (const t of [0.15, 0.9, 1.4, 1.9, 3.2]) { await until(page, wait, t); samples.push({ t, a: await page.js('__demo.angle(0)') }) }
  const s = Object.fromEntries(samples.map((x) => [x.t, x.a]))
  const mid = samples.some((x) => x.t > 0.8 && x.t < 2 && x.a > 0.4 && x.a < Math.PI - 0.4)
  add('the first leaf turns by itself on load (flat, mid-turn, flat on the left)', s[0.15] < 0.05 && mid && s[3.2] > Math.PI - 0.002,
    samples.map((x) => `${x.t}s ${(x.a * 180 / Math.PI).toFixed(0)}°`).join(', '))

  await page.js(GEOM)
  const P = async (i, t) => (await page.js(`__demo.scrollFor(${i}, ${t})`)) / (await page.js('innerHeight'))
  const at = async (p) => page.js(`__demo.at(${p})`)
  const read = (i) => page.js(`__g.read(${i})`)

  // 2. Length, no dip, the trailing edge, across a whole turn of leaf 1.
  await at(await P(1, 0)); await page.js('__g.calibrate(1)')
  let worstArc = 0, worstDip = 0, midRead = null
  for (let t = 0.05; t < 1; t += 0.1) {
    await at(await P(1, t))
    const m = await read(1)
    worstArc = Math.max(worstArc, Math.abs(m.arc / m.width - 1)); worstDip = Math.min(worstDip, m.minRise)
    if (Math.abs(t - 0.45) < 0.01) midRead = m
  }
  await at(await P(1, 0.5)); const half = await read(1)
  add('the sheet keeps its length through the whole turn (arc within 1% of the page width)', worstArc < 0.01, `worst ${(worstArc * 100).toFixed(3)}% of ${(half.width * 1000).toFixed(1)} mm`)
  add('the leaf never dips below its spine on the way over', worstDip > -0.0001, `lowest point ${(worstDip * 1000).toFixed(3)} mm relative to the spine`)
  add('mid-turn the free edge trails where a rigid board would be (> 0.3 rad)', half.trail > 0.3 && Math.abs(half.spine - half.theta) < 0.03,
    `spine ${(half.spine * 57.3).toFixed(1)}° (angle ${(half.theta * 57.3).toFixed(1)}°), chord ${(half.chord * 57.3).toFixed(1)}°, free edge ${(half.edge * 57.3).toFixed(1)}°, trails ${(half.trail * 57.3).toFixed(1)}°`)
  add('and the free edge is the flattest part of the sheet (it curls over)', half.edge < half.chord && half.chord < half.spine, `edge ${(half.edge * 57.3).toFixed(1)}° < chord < spine`)

  // 3. Lands flat, on the left, on top of the stack.
  await at(await P(1, 1)); const landed = await read(1)
  const restL = await page.js('__demo.restY(1, true)'), under = await page.js('__demo.restY(0, true)')
  add('a turned leaf lands flat on the left, on top of the leaf turned before it', landed.ySpread < 0.00005 && Math.abs(landed.chord - Math.PI) < 0.002 && Math.abs(landed.y0 - restL) < 0.00005 && restL > under,
    `heights within ${(landed.ySpread * 1000).toFixed(3)} mm, chord ${(landed.chord * 57.3).toFixed(2)}°, at ${(landed.y0 * 1000).toFixed(2)} mm over ${(under * 1000).toFixed(2)} mm`)

  // 4. Follows the scroll, both ways. Real scroll positions, then the weight settles.
  const px = (i, t) => page.js(`__demo.scrollFor(${i}, ${t})`)
  const go = async (y) => { await page.js(`__demo.scrollTo(${y})`); await wait(800); return page.js('__demo.angles()') }
  const seq = []
  for (const t of [0.5, 1, 0.5, 0]) seq.push({ t, a: await go(await px(2, t)) })
  const ok4 = Math.abs(seq[0].a[2] - Math.PI / 2) < 0.06 && seq[1].a[2] > Math.PI - 0.002 && Math.abs(seq[2].a[2] - Math.PI / 2) < 0.06 && seq[3].a[2] < 0.002 && seq.every((x) => x.a[1] > Math.PI - 0.002 && x.a[3] < 0.002)
  add('the turn follows the scroll both ways (leaf 3: mid, over, mid, back)', ok4, seq.map((x) => `t ${x.t} → ${(x.a[2] * 57.3).toFixed(0)}°`).join(', ') + ' (the leaves either side untouched)')
  // the same with the wheel, through Lenis
  await go((await px(2, 0)) - 20)
  const cx = await page.js('innerWidth / 3'), cy = await page.js('innerHeight / 2')
  const wheel = async (dy, n) => { for (let k = 0; k < n; k++) { await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: cx, y: cy, deltaX: 0, deltaY: dy }); await wait(40) } await wait(1400) }
  const w0 = await page.js('__demo.angle(2)'); await wheel(120, 5); const w1 = await page.js('__demo.angle(2)'); await wheel(-120, 5); const w2 = await page.js('__demo.angle(2)')
  add('wheel down turns the leaf over, wheel up turns it back', w0 < 0.01 && w1 > 0.2 && w2 < w1 - 0.2, `${(w0 * 57.3).toFixed(0)}° → wheel down ${(w1 * 57.3).toFixed(0)}° → wheel up ${(w2 * 57.3).toFixed(0)}°`)

  // 5. The camera reads one spread at a time.
  const cam = await page.js(`(() => {
    const d = __demo, segs = d.reader.segs.filter((s) => s.type === 'rest' || (s.type === 'turn' && !s.intro)), out = []
    const box = d.spreadBox(), m = 0.002
    for (const s of segs) for (const t of s.type === 'rest' ? [0.05, 0.5, 0.95] : [0.5]) {
      d.at(s.from + (s.to - s.from) * t)
      const g = d.target(), loc = d.targetLocal(), st = d.state
      const inside = g[0] >= box.min[0] - m && g[0] <= box.max[0] + m && g[2] >= box.min[2] - m && g[2] <= box.max[2] + m && g[1] >= d.top - 0.001 && g[1] <= d.top + 0.004
      out.push({ type: s.type, spread: s.spread, t, inside, x: loc[0], shown: st.spread })
    }
    return out
  })()`)
  const rests = cam.filter((c) => c.type === 'rest')
  add('the camera\'s target stays on the open book at every rest and turn', cam.every((c) => c.inside), `${cam.filter((c) => c.inside).length} of ${cam.length} positions`)
  add('each rest shows its own spread and reads it left page to right page', rests.every((c) => c.shown === c.spread) && rests.filter((c) => c.t === 0.05).every((c) => c.x < 0) && rests.filter((c) => c.t === 0.95).every((c) => c.x > 0),
    rests.filter((c) => c.t !== 0.5).map((c) => `spread ${c.spread + 1} ${c.t < 0.5 ? 'starts' : 'ends'} at x ${(c.x * 1000).toFixed(0)} mm`).join(', '))

  // 6. The shortcuts.
  const cmp = {}
  for (const mode of ['rigid', 'bulge', 'bent']) { await page.js(`__demo.setMode('${mode}')`); await at(await P(1, 0.5)); cmp[mode] = await read(1) }
  add('the rigid board keeps its width but its edge never trails', Math.abs(cmp.rigid.arc / cmp.rigid.width - 1) < 0.001 && Math.abs(cmp.rigid.trail) < 0.01, `trails ${(cmp.rigid.trail * 57.3).toFixed(2)}°`)
  add('the hinge and bulge stretches the page and its edge never trails', cmp.bulge.arc / cmp.bulge.width > 1.03 && Math.abs(cmp.bulge.trail) < 0.01, `width ${(cmp.bulge.arc * 1000).toFixed(1)} mm (${((cmp.bulge.arc / cmp.bulge.width - 1) * 100).toFixed(1)}% longer), trails ${(cmp.bulge.trail * 57.3).toFixed(2)}°`)

  // 7. The notes fit their pages.
  const lay = await page.js('__demo.layouts()')
  add('every note fits its page (lines inside the margin, signature above the foot)', lay.length >= 5 && lay.every((l) => l.maxRight <= l.limit + 0.5 && l.foot <= l.footLimit && l.size >= 60),
    lay.map((l) => `p${l.page} ${l.lines} lines at ${l.size}px`).join(', '))

  // 7b. The page writer takes a theme: another paper, another hand size, another stamp colour, Ferrow's back after.
  const th = await page.js(`(() => {
    const P = __demo.pages
    P.setTheme({ paper: '#14213d', hand: { size: 60 }, stamp: { color: '#e0662c' } })
    const cv = P.paperCanvas(false, 3, 256, 1.35), px = cv.getContext('2d').getImageData(128, 170, 1, 1).data
    const big = document.createElement('canvas'); big.width = 1024; big.height = 1384
    const lay = P.writeEntry(big, { text: 'Wind north-west, a reef in by noon.', ink: '#14213d' }, 1)
    const t = P.getTheme(), out = { px: [...px].slice(0, 3), size: lay.size, stamp: t.stamp.color, keptFamily: t.hand.family }
    P.setTheme({}); out.back = P.getTheme().paper
    return out
  })()`)
  add('the page writer takes a theme (paper, hand, stamp) over Ferrow\'s defaults, and goes back', th.px[2] > th.px[0] && th.px[0] < 70 && th.size === 60 && th.stamp === '#e0662c' && th.keptFamily === 'Edu SA Beginner' && th.back === '#f0e9d6',
    `paper rgb(${th.px.join(', ')}), hand ${th.size} px in ${th.keptFamily}, stamp ${th.stamp}, then ${th.back} again`)

  // 8. Framing.
  const frame = await page.js(`(() => {
    const d = __demo, b = d.spreadBox(), pts = []
    for (const x of [b.min[0], b.max[0]]) for (const z of [b.min[2], b.max[2]]) pts.push([x, b.min[1], z])
    const rect = (s) => document.querySelector(s).getBoundingClientRect()
    const overlap = (a, r) => a.l < r.right && a.r > r.left && a.t < r.bottom && a.b > r.top
    const rests = d.reader.segs.filter((s) => s.type === 'rest'), res = []
    const panel = rect('.panel'), head = rect('h1')
    for (const s of rests) for (const t of [0.05, 0.95]) {
      d.at(s.from + (s.to - s.from) * t); const q = d.project(pts)
      const bb = { l: Math.min(...q.map((p) => p[0])), r: Math.max(...q.map((p) => p[0])), t: Math.min(...q.map((p) => p[1])), b: Math.max(...q.map((p) => p[1])) }
      res.push({ spread: s.spread, inView: bb.l >= 0 && bb.r <= innerWidth && bb.t >= 0 && bb.b <= innerHeight, clear: !overlap(bb, panel) && !overlap(bb, head), x: [bb.l, bb.r].map(Math.round), gap: Math.round(panel.left - bb.r) })
    }
    d.at(d.reader.total - 0.05); const end = d.project(pts).every((p) => p[0] >= 0 && p[0] <= innerWidth && p[1] >= 0 && p[1] <= innerHeight)
    return { res, end }
  })()`)
  if (desktop) add('on a wide screen every spread is whole on screen, clear of the heading and the panel', frame.res.every((f) => f.inView && f.clear), `book from x ${Math.min(...frame.res.map((f) => f.x[0]))} to ${Math.max(...frame.res.map((f) => f.x[1]))} px, at least ${Math.min(...frame.res.map((f) => f.gap))} px clear of the panel`)
  add('the pull back at the end shows the whole book', frame.end)

  // 9. Controls.
  await load(page, base)
  await until(page, wait, 3)
  await page.js(`__demo.at(${await P(1, 0.5)}); document.getElementById('xray').click()`)
  await wait(200)
  const x = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed'), info: __demo.xrayInfo(), m: __demo.measure(1) })`)
  add('X-ray draws the bend rig on the turning leaf (the spine line, 33 nodes, the rigid ghost)', x.pressed === 'true' && x.info.visible && x.info.nodes === 33 && x.info.leaf === 1, `leaf ${x.info.leaf + 1}, ${x.info.nodes} nodes, ghost ${(x.m.lag * 57.3).toFixed(0)}° ahead of the free edge`)
  await page.js(`document.getElementById('xray').click(); document.getElementById('replay').click()`)
  await wait(250)
  const rp = await page.js('({ intro: __demo.state.intro, a: __demo.angle(0), scroll: scrollY })')
  await wait(1500)
  const rp2 = await page.js('__demo.angle(0)')
  add('Replay goes back to the title page and turns the first leaf again', rp.intro && rp.a < 0.05 && rp.scroll < 2 && rp2 > 0.3, `${(rp.a * 57.3).toFixed(0)}° then ${(rp2 * 57.3).toFixed(0)}° 1.5 s later`)
  await wait(1500)
  await page.js(`document.getElementById('slow').click(); document.getElementById('replay').click()`)
  await wait(1650)
  const slow = await page.js('({ a: __demo.angle(0), k: __demo.state.k })')
  await page.js(`document.getElementById('slow').click()`)
  add('Slow motion: the first leaf has barely started at 1.65 s (it is half over at full speed)', slow.k === 0.25 && slow.a < 0.3, `${(slow.a * 57.3).toFixed(0)}° at 1.65 s`)
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__demo', 'book built', 40000)
  const a = await page.js('({ st: __demo.state, angles: __demo.angles(), eye: __demo.eye() })')
  await wait(700)
  const b = await page.js('__demo.eye()')
  const y = async (i, t) => { await page.js(`scrollTo(0, __demo.scrollFor(${i}, ${t}))`); await wait(300); return page.js(`__demo.angle(${i})`) }
  const after = await y(2, 0.6), before = await y(2, 0.4)
  const flat = (v) => v < 1e-6 || Math.abs(v - Math.PI) < 1e-6
  return [
    { name: 'opens on the first guests, the first leaf already over, nothing turning', ok: !a.st.intro && a.st.spread === 1 && a.angles.every(flat) && a.angles[0] > 3, detail: a.angles.map((v) => (v * 57.3).toFixed(0) + '°').join(' ') },
    { name: 'a composed still: the camera does not move', ok: a.eye.every((v, i) => Math.abs(v - b[i]) < 1e-9) },
    { name: 'the scroll cuts from spread to spread at mid-turn, no curl', ok: after > Math.PI - 1e-6 && before < 1e-6, detail: `past the middle ${(after * 57.3).toFixed(0)}°, before it ${(before * 57.3).toFixed(0)}°` },
  ]
}
