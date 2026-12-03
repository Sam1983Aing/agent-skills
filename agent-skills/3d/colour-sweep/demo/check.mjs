// Colour Sweep: the mechanism, measured on the demo (run by scripts/check-demo.mjs).
// 1. On its own, the first pan starts within a couple of seconds and the next edition sweeps in.
// 2. Mid-sweep, on every pan, the frame is read back and compared with each edition drawn whole from the same camera:
//    pixels whose surface lies ahead of the plane match the old edition, pixels behind it the new one.
// 3. The seam: the pixels it brightens lie on the plane (within 0.06 units, about 1.3 mm) and on the line where the
//    plane cuts the watch on screen.
// 4. The plane's normal runs the way the camera travels, in the world and on the screen.
// 5. Only the two editions involved draw during a sweep (counted per mesh by onBeforeRender), one at rest.
// 6. The cost stays near one watch: draw calls averaged over a pan, against both editions drawn whole.
// 7. The first try (a crossfade) is two watches through each other: most pixels are a mix of both editions and the
//    background shows through. The wipe keeps every pixel one edition and solid.
// 8. The controls do what they say. Frame time is reported, not judged (other Chrome sessions may share the GPU).

const ready = '!!(window.__demo && window.__demo.ready)'
async function load(page, url) {
  await page.goto(url)
  await page.until(ready, 'watch built and warmed up', 90000)
}
const smoother = t => t * t * t * (t * (t * 6 - 15) + 10)

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const desktop = label === 'desktop'

  // 1. The first screen: one edition, then a pan with a sweep, without a click.
  await load(page, url)
  const s0 = await page.js('__demo.state')
  const t0 = Date.now()
  let started = null
  while (Date.now() - t0 < 12000) {
    const s = await page.js('__demo.state')
    if (s.sweep.sweeping) { started = s; break }
    await wait(40)
  }
  add('the first pan starts on its own and the next edition sweeps in', s0.visible.filter(Boolean).length === 1 && !!started,
    started ? `one edition drawn at load, sweeping at ${started.clock.toFixed(2)} s on the demo's clock (${started.visible.filter(Boolean).length} drawn)` : 'no sweep within 12 s')

  // 2 and 3. Pixels against each edition whole, on every pan.
  const probes = []
  for (const pan of [0, 1, 2, 3]) probes.push({ pan, ...(await page.js(`__demo.probe(${pan}, .5)`)) })
  const pct = x => (x * 100).toFixed(2) + '%'
  add('mid-sweep, pixels ahead of the plane match the old edition, pixels behind it the new one (all four pans)',
    probes.every(p => p.aheadMatchA > .97 && p.behindMatchB > .97 && p.ahead > p.w * p.h * .02 && p.behind > p.w * p.h * .02),
    probes.map(p => `pan ${p.pan + 1}: ${pct(p.aheadMatchA)} of ${p.ahead} / ${pct(p.behindMatchB)} of ${p.behind}`).join('; '))
  add('the seam sits on the plane, on the incoming side (within 0.06 units, about 1.3 mm)',
    probes.every(p => p.glow > 200 && p.glowOnPlane > .9 && p.glowBehind > .9),
    probes.map(p => `pan ${p.pan + 1}: ${p.glow} px, ${pct(p.glowOnPlane)} on the plane, ${pct(p.glowBehind)} behind it`).join('; '))
  add('the seam sits on the line where the plane cuts the watch on screen (95% within 14 px)',
    probes.every(p => p.glowToLine && p.glowToLine.p95 < 14),
    probes.map(p => `pan ${p.pan + 1}: median ${p.glowToLine?.median.toFixed(1)} px, 95% within ${p.glowToLine?.p95.toFixed(1)} px`).join('; '))

  // 4. Direction.
  const dirs = await page.js('[0, 1, 2, 3].map(i => __demo.direction(i))')
  add('the sweep runs the way the camera travels (cosine over 0.7 in the world and on screen, every pan)',
    dirs.every(d => d.world > .7 && d.screen > .7),
    dirs.map((d, i) => `pan ${i + 1}${d.auto ? ' (from the camera)' : ''}: world ${d.world.toFixed(2)}, screen ${d.screen.toFixed(2)}`).join('; '))

  // 5. Which editions draw.
  const draws = await page.js('[0, 1, 2, 3].map(p => __demo.draws(p, .5))')
  const rest = await page.js('[0, 1, 2, 3].map(p => __demo.draws(p, 0))')
  const two = draws.every((n, p) => n.every((c, e) => (e === p || e === (p + 1) % 4) ? c > 0 : c === 0))
  const one = rest.every((n, p) => n.every((c, e) => e === p ? c > 0 : c === 0))
  add('only the two editions involved draw during a sweep, one at rest', two && one,
    `mid-sweep meshes drawn per edition: ${draws.map(n => n.join('/')).join(', ')}; at rest: ${rest.map(n => n.join('/')).join(', ')}`)

  // 6. Cost: draw calls over a whole pan (sampled at even steps of time, as the camera eases), against both whole.
  const cost = await page.js(`(() => {
    const out = []
    for (const pan of [0, 1, 2, 3]) {
      const calls = []
      for (let i = 0; i <= 24; i++) { const u = i / 24; calls.push(__demo.cost(pan, (${smoother})(u))) }
      out.push({ mean: calls.reduce((s, c) => s + c, 0) / calls.length, peak: Math.max(...calls) })
    }
    return { out, one: __demo.oneWatch, both: __demo.bothWhole, uncut: __demo.cost(0, .5, { cull: false }) }
  })()`)
  const worst = Math.max(...cost.out.map(c => c.mean / cost.one))
  add('the cost stays near one watch: draw calls averaged over a pan within 1.3x, every frame below both drawn whole',
    worst < 1.3 && cost.out.every(c => c.peak < cost.both),
    `one watch ${cost.one}, both whole ${cost.both} (the first wipe: ${cost.uncut}); per pan mean ${cost.out.map(c => (c.mean / cost.one).toFixed(2) + 'x').join(', ')}, peak ${cost.out.map(c => c.peak).join(', ')} as the plane crosses the middle`)

  // 7. The first try.
  await page.js('__demo.setMode("fade")')
  const fade = await page.js('__demo.probe(0, .5)')
  await page.js('__demo.setMode("wipe")')
  const wipe = probes[0]
  add('the crossfade (the first try) is two watches through each other, the wipe stays solid',
    fade.solid < .6 && fade.watchAlpha < .97 && wipe.solid > .97 && wipe.watchAlpha > .99,
    `pixels clearly one edition: crossfade ${pct(fade.solid)}, wipe ${pct(wipe.solid)}; coverage: crossfade ${fade.watchAlpha.toFixed(3)}, wipe ${wipe.watchAlpha.toFixed(3)}`)

  // 8. Controls.
  await page.js(`document.getElementById('xray').click(); __demo.hold(2, .5)`)
  const x = await page.js('({ pressed: document.getElementById("xray").getAttribute("aria-pressed"), ...__demo.xrayShown() })')
  add('X-ray draws the plane, its path, a dot on each part drawn twice and which edition each side keeps',
    x.pressed === 'true' && x.plane && x.arrow && x.dots > 0 && x.tags.length === 2, `${x.dots} parts dotted; ${x.tags.join(' | ')}`)
  await page.js(`document.getElementById('xray').click(); __demo.release(); document.getElementById('replay').click()`)
  const rp = await page.js('__demo.state')
  await page.js(`document.getElementById('next').click()`)
  const nx = await page.js('__demo.state')
  add('Replay goes back to the first rest, Next edition starts the pan at once', rp.rest === 0 && !rp.pan && !rp.held && !!nx.pan && nx.pan.from === 0)
  await page.js(`document.getElementById('slow').click()`)
  const sl = await page.js('__demo.state.k')
  await page.js(`document.getElementById('slow').click()`)
  add('Slow motion runs the clock five times slower', Math.abs(sl - .2) < 1e-9, `rate ${sl}`)

  if (desktop) {
    const pr = await page.js('({ rest: __demo.perf(0, 0), mid: __demo.perf(0, .5), edge: __demo.perf(0, .38) })')
    add('frame time (reported, not judged: other Chrome sessions may share the GPU)', true,
      `median at rest ${pr.rest.median} ms, as the seam enters ${pr.edge.median} ms, mid-sweep ${pr.mid.median} ms`)
  }
  await page.js('__demo.release()')
  return r
}

export async function reduced({ page, wait }) {
  await page.until(ready, 'watch built and warmed up', 90000)
  const a = await page.js('__demo.state')
  await wait(800)
  const b = await page.js('__demo.state')
  await page.js(`document.getElementById('next').click()`)
  const c = await page.js('__demo.state')
  await page.js(`document.getElementById('xray').click()`)
  const d = await page.js('__demo.state')
  await page.js(`document.getElementById('xray').click()`)
  return [
    { name: 'a still at rest: one edition, no clock running', ok: a.clock === 0 && b.clock === 0 && !b.pan && b.visible.filter(Boolean).length === 1 },
    { name: 'Next edition cuts to the next rest and edition, with no sweep', ok: c.rest === 1 && !c.pan && !c.sweep.sweeping && c.visible.filter(Boolean).length === 1 && c.visible[1] },
    { name: 'X-ray shows the next pan frozen halfway, as a still diagram', ok: d.held && d.sweep.sweeping && Math.abs(d.sweep.f - .5) < 1e-9 },
  ]
}
