// Quarter-Turn Maquette: the mechanism, measured on the demo (run by scripts/check-demo.mjs).
// 1. It plays on load: the turn is already under way on the first screen, no click needed.
// 2. A waiting cabin is fully hidden at the first view: not one of its pixels reaches the screen (a flat mask render
//    with the same scan test as the real shaders). The walls alone would not do it, which is why the scan hides it.
// 3. The turn follows the scroll and never goes back: 0 to 360 degrees, resting at 90, 270 and 360.
// 4. The camera and the sun turn by the same angle all the way round.
// 5. At each cabin's rest the camera sees it the way it sees the 50 (the same direction in the cabin's own frame, a
//    screen box in the same place at about the same height) and the sun lights it the same way (the same direction in
//    its frame, and the same brightness on the paper and the deck, measured in the drawn frame).
// 6. Sun fixed (the contrast): the 80 comes round in the section wall's shadow and the 30 turns its shaded side.
// 7. Each cabin is built by its own scan: before it nothing, during it the highest pixel of the cabin sits at the scan
//    height, after it the whole cabin. The 80's scan ends as the camera lands on it, the 30's starts past the trees.
// 8. The first try (the waiting cabins built with the 50) shows them past the wall ends at the first view.
// 9. The captions name the cabin at its rest. X-ray, Replay and Slow motion do what they say.

async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo', 'demo built', 40000)
}
const bearing = (a, b) => Math.abs(((Math.atan2(a[0], a[2]) - Math.atan2(b[0], b[2])) * 180 / Math.PI % 360 + 540) % 360 - 180)
const angle = (a, b) => Math.acos(Math.min(1, Math.max(-1, a.reduce((s, v, i) => s + v * b[i], 0) / Math.hypot(...a) / Math.hypot(...b)))) * 180 / Math.PI
const REST = { m50: 0, m80: 0.25, m30: 0.62 }

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const phone = label === 'phone'
  await load(page, url)

  // 1. Autoplay.
  const a0 = await page.js('__demo.state()')
  await wait(2200)
  const a1 = await page.js('__demo.state()')
  add('the turn plays on load (no click needed)', a0.auto && a1.turnDeg > 3 && a1.s > a0.s + 15, `scroll ${a0.s.toFixed(0)} to ${a1.s.toFixed(0)} vh, turn ${a1.turnDeg.toFixed(1)}° after 2.2 s`)
  await page.js('__demo.hold()')

  // 2. Hidden at the first view.
  const h = await page.js(`(() => { const d = __demo; d.setTurn(0)
    return { m80: d.pixels('m80', { scale: 1 }).px, m30: d.pixels('m30', { scale: 1 }).px,
      w80: d.pixels('m80', { hide: false, scale: 1 }).px, w30: d.pixels('m30', { hide: false, scale: 1 }).px } })()`)
  add('a waiting cabin is fully hidden at the first view (not one pixel)', h.m80 === 0 && h.m30 === 0, `80: ${h.m80} px, 30: ${h.m30} px`)
  // the wall ends are inside the wide frame only: a phone's tall frame never reaches them
  if (!phone) add('the walls alone would leave them showing (why the scan hides them until their turn)', h.w80 + h.w30 > 0, `with nothing but the walls: 80 ${h.w80} px, 30 ${h.w30} px`)

  // 3. Monotonic, with its rests.
  const tr = await page.js(`(() => { const t = __demo.track(880); let back = 0, prev = -1
    for (const [, d] of t) { if (d < prev - 1e-9) back = Math.max(back, prev - d); prev = Math.max(prev, d) }
    const flat = (deg) => { const s = t.filter(([, d]) => Math.abs(d - deg) < 1e-6).map(([s]) => s); return s.length ? Math.max(...s) - Math.min(...s) : 0 }
    return { back, end: t[t.length - 1][1], start: t[0][1], r90: flat(90), r270: flat(270), r360: flat(360) } })()`)
  add('the turn follows the scroll and never goes back', tr.back === 0 && tr.start === 0 && tr.end === 360, `0 to ${tr.end}°, largest step back ${tr.back}`)
  add('it rests on the 80 (90°), the 30 (270°) and the 50 again (360°)', tr.r90 >= 15 && tr.r270 >= 15 && tr.r360 >= 15, `rests of ${tr.r90.toFixed(0)}, ${tr.r270.toFixed(0)} and ${tr.r360.toFixed(0)} vh`)

  // 4. One angle for both.
  const tg = await page.js(`(() => { const t = __demo.together(72); const d = t.map(([, c, s]) => ((c - s) % 360 + 540) % 360 - 180); return { min: Math.min(...d), max: Math.max(...d) } })()`)
  add('the camera and the sun turn by the same angle all the way round', tg.max - tg.min < 0.01, `camera heading minus sun bearing: ${tg.min.toFixed(3)}° to ${tg.max.toFixed(3)}°`)

  // 5. Same view, same light, at each rest.
  const rest = await page.js(`(() => { const d = __demo, out = {}
    for (const [k, f] of Object.entries(${JSON.stringify(REST)})) { d.setTurn(f); const p = d.pixels(k, { scale: 1 })
      out[k] = { box: p.box, view: d.view(k), sun: d.localSun(k), sheet: d.lum(k, 'sheet').median, deck: d.lum(k, 'wood').median, clad: d.lum(k, 'clad').median, roof: d.lum(k, 'roof').median } }
    return out })()`)
  const W = await page.js('innerWidth'), Hh = await page.js('innerHeight')
  const c = (b) => [(b[0] + b[2]) / 2, (b[1] + b[3]) / 2], ref = rest.m50
  for (const k of ['m80', 'm30']) {
    const o = rest[k], dv = angle(o.view.fwd, ref.view.fwd), ds = angle(o.sun, ref.sun)
    const [cx, cy] = c(o.box), [rx, ry] = c(ref.box), hr = (o.box[3] - o.box[1]) / (ref.box[3] - ref.box[1])
    const off = Math.max(Math.abs(cx - rx) / W, Math.abs(cy - ry) / Hh), inside = o.box[0] >= 0 && o.box[2] <= W && o.box[1] >= 0 && o.box[3] <= Hh
    // on a phone the 80 is dollied out 40 % so its length fits the narrow frame: whole on screen, smaller than the 50
    add(`the ${k.slice(1)} at its rest is seen the way the 50 is`, dv < 0.05 && off < 0.08 && (phone ? inside : hr > 0.82 && hr < 1.18),
      `view ${dv.toFixed(3)}° from the 50's in its own frame, box centre ${(off * 100).toFixed(1)} % of the screen away, height ${hr.toFixed(2)} of the 50's${inside ? ', whole on screen' : ''}`)
    const dl = Math.abs(o.sheet - ref.sheet) / ref.sheet, dd = Math.abs(o.deck - ref.deck) / ref.deck
    add(`the ${k.slice(1)} at its rest is in the 50's light`, ds < 0.05 && dl < 0.03 && dd < 0.05,
      `sun ${ds.toFixed(3)}° from the 50's in its own frame, paper ${o.sheet.toFixed(0)} against ${ref.sheet.toFixed(0)}, deck ${o.deck.toFixed(0)} against ${ref.deck.toFixed(0)}`)
  }

  // 6. Sun fixed, for contrast.
  const fx = await page.js(`(() => { const d = __demo; d.setMode('sunfixed'); const out = {}
    d.setTurn(${REST.m80}); out.clad80 = d.lum('m80', 'clad').median; out.sun80 = d.localSun('m80')
    d.setTurn(${REST.m30}); out.roof30 = d.lum('m30', 'roof').median
    d.setMode('turn'); return out })()`)
  add('sun fixed: the 80 comes round in the section wall\'s shadow', fx.clad80 < rest.m80.clad * 0.85 && Math.abs(bearing(fx.sun80, ref.sun) - 90) < 0.05,
    `its larch ${fx.clad80.toFixed(0)} against ${rest.m80.clad.toFixed(0)} with the sun turning, the sun a quarter turn (${bearing(fx.sun80, ref.sun).toFixed(1)}°) off in its frame`)
  add('sun fixed: the 30 turns its shaded side to the camera', fx.roof30 < rest.m30.roof * 0.85, `its roof ${fx.roof30.toFixed(0)} against ${rest.m30.roof.toFixed(0)}`)

  // 7. The scans.
  const sc = await page.js(`(() => { const d = __demo, row = (key, f) => { const s = d.setTurn(f), p = d.pixels(key, { scale: 1 }); return { f, y: s.scan['cabin-' + key.slice(1)], px: p.px, top: p.top, deg: s.turnDeg, plane: s.planes[key] } }
    return { m80: [0.07, 0.11, 0.13, 0.15, 0.17, 0.19, 0.2, 0.25].map((f) => row('m80', f)), m30: [0.45, 0.47, 0.5, 0.53, 0.56, 0.59, 0.6, 0.62].map((f) => row('m30', f)) } })()`)
  for (const k of ['m80', 'm30']) {
    const rows = sc[k], before = rows[0], mid = rows.slice(1, 5), after = rows[rows.length - 1]
    const follows = mid.every((m) => m.px > 0 && Math.abs(m.top - m.y) < 0.1)
    add(`the ${k.slice(1)}'s visible height follows its scan`, before.px === 0 && follows && after.px > Math.max(...mid.map((m) => m.px)) * 0.8,
      `before ${before.px} px, then top of the cabin against the scan: ${mid.map((m) => `${m.top.toFixed(2)}/${m.y.toFixed(2)} m`).join(', ')}, after ${after.px} px`)
    const plane = mid[1].plane
    add(`a red scan plane rides the ${k.slice(1)}'s scan height and is gone at the rest`, plane.on && Math.abs(plane.y - mid[1].y) < 1e-6 && plane.a > 0.9 && !after.plane.on, `at ${plane.y.toFixed(2)} m, opacity ${plane.a.toFixed(2)}`)
  }
  const l80 = sc.m80.find((x) => x.f === 0.19), e80 = sc.m80.find((x) => x.f === 0.2)
  add('the 80 is finished as the camera lands on it', l80.y < 9e3 && e80.y === 9e3 && e80.deg === 90, `still scanning at ${l80.deg.toFixed(1)}°, whole at ${e80.deg}°`)
  const s30 = sc.m30.find((x) => x.f === 0.47), e30 = sc.m30.find((x) => x.f === 0.6), b30 = sc.m30[0]
  add('the 30\'s scan starts past the trees and ends inside its rest', b30.px === 0 && b30.deg > 180 && s30.px > 0 && e30.y === 9e3 && e30.deg === 270,
    `nothing at ${b30.deg.toFixed(0)}°, rising at ${s30.deg.toFixed(0)}°, whole by ${e30.deg}°`)

  // 8. The first try.
  const ft = await page.js(`(() => { const d = __demo; d.setMode('first'); d.setTurn(0); const n = d.pixels('m80', { scale: 1 }).px + d.pixels('m30', { scale: 1 }).px; d.setMode('turn'); d.setTurn(0); return n })()`)
  if (!phone) add('first try: the waiting cabins, built with the 50, show past the wall ends', ft > 500, `${ft} px of the 30 and the 80 at the first view`)

  // 9. Captions and controls.
  const cp = await page.js(`(() => { const d = __demo, at = (f) => { d.setTurn(f); return { o: +getComputedStyle(document.getElementById('cap')).opacity, t: document.querySelector('#cap .k').textContent } }
    return { r80: at(0.25), mid: at(0.37), r30: at(0.62), r50: at(0.94), start: at(0) } })()`)
  add('a caption names each cabin at its rest and none between', cp.r80.o === 1 && cp.r80.t === 'Ferrow 80' && cp.r30.t === 'Ferrow 30' && cp.r50.t === 'Ferrow 50' && cp.r30.o === 1 && cp.mid.o === 0 && cp.start.o === 0,
    `80 ${cp.r80.o}, between ${cp.mid.o}, 30 ${cp.r30.o}, 50 ${cp.r50.o}, at the start ${cp.start.o}`)
  await page.js(`document.getElementById('xray').click()`)
  await wait(250)
  const x = await page.js('__demo.xrayInfo()')
  await page.js(`document.getElementById('xray').click()`)
  add('X-ray shows the director\'s view: the quarters, the camera and the sun', x.visible && x.tags >= 6, `${x.tags} tags on screen`)
  await page.js(`document.getElementById('slow').click()`)
  const k = await page.js('__demo.state().k')
  await page.js(`document.getElementById('slow').click()`)
  await page.js(`document.getElementById('replay').click()`)
  const rp0 = await page.js('__demo.state()')
  await wait(1500)
  const rp1 = await page.js('__demo.state()')
  add('Slow motion runs at a quarter speed, Replay plays the turn again from the 50', k === 0.25 && rp0.auto && rp0.f === 0 && rp1.s > 4, `k ${k}, from f ${rp0.f} to ${rp1.s.toFixed(1)} vh in 1.5 s`)
  await page.js('__demo.hold()')
  return r
}

export async function reduced({ page }) {
  await page.until('!!window.__demo', 'demo built', 40000)
  const s = await page.js(`(() => { const st = __demo.state(); return { st, cap: +getComputedStyle(document.getElementById('cap')).opacity, px: __demo.pixels('m80', { scale: 1 }).px } })()`)
  return [
    { name: 'no autoplay, the scroll cuts to a rest', ok: !s.st.auto && s.st.turnDeg === 90, detail: `${s.st.turnDeg}°` },
    { name: 'the cabin there is already built, no scan plane', ok: s.st.scan['cabin-80'] === 9e3 && !s.st.planes.m80.on && s.px > 0, detail: `${s.px} px of the 80` },
    { name: 'its caption is on', ok: s.cap === 1 },
  ]
}
