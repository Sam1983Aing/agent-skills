// Procedural Watch: the mechanism, measured on the demo (run by scripts/check-demo.mjs).
// 1. The watch builds in code, in time, with every part, and no NaN anywhere in its buffers.
// 2. The layout really comes from tooth counts: the fourth wheel turns once a minute, the centre wheel once an hour,
//    the escape wheel steps half a tooth per beat, and the hands start at 10:08:37.
// 3. The exploded study moves every layer along the watch's axis only, in assembly order, the bracelet out sideways.
// 4. A colourway swap keeps every geometry (same uuids) and changes every material, and coming back reuses the first set.
// 5. A frame has a dark ground, the watch, and real specular highlights (some near-white pixels, but only a few).
// 6. The first try (no occlusion of the studio's reflections) is measurably brighter in the recesses.
// 7. X-ray names the layers without any two names overlapping or leaving the screen. Frame time is reported.

const since = 'performance.now() - window.__demo.ready'
async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo', 'watch built', 40000)
}
async function at(page, wait, seconds) {
  const now = await page.js(since) / 1000
  if (seconds > now) await wait((seconds - now) * 1000)
}
const TAU = Math.PI * 2
const wrap = a => ((a % TAU) + TAU) % TAU
const near = (a, b, tol = 1e-4) => Math.abs(wrap(a - b + Math.PI) - Math.PI) < tol

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const desktop = label === 'desktop'
  await load(page, url)

  // 1. The build.
  const b = await page.js(`({ ms: __demo.buildMs, parts: __demo.parts, info: __demo.watch.info(), bad: __demo.badNumbers() })`)
  add('the watch builds in code in under 15 s', b.ms < 15000, `${(b.ms / 1000).toFixed(1)} s for ${b.info.meshes} meshes, ${Math.round(b.info.uniqueTriangles / 1000)}k triangles`)
  add('all 29 parts are there', b.parts === 29, `${b.parts} parts`)
  add('no NaN or infinite number in any position, normal or tangent', b.bad.bad === 0, `${b.bad.bad} bad of ${(b.bad.n / 1e6).toFixed(2)} million floats`)

  // The opening: the watch arrives opened and closes by about 3.4 s.
  if (desktop) {
    const first = await page.js('__demo.state')
    await at(page, wait, 3.6)
    const later = await page.js('__demo.state')
    add('it opens as the exploded study and assembles by 3.6 s', first.explode > .95 && later.explode < .01 && !later.intro, `explode ${first.explode.toFixed(2)} at ${(first.clock).toFixed(1)} s, ${later.explode.toFixed(2)} at 3.6 s`)
  }
  await page.js('__demo.hold(); __demo.setExplode(0); __demo.setView(-46, -24)')

  // 2. Time through the real train.
  const t0 = await page.js('(__demo.setClock(0), __demo.turns())')
  const dial = 10 * 3600 + 8 * 60 + 37
  const handsOk = near(t0['Hour hand'], -TAU * dial / 43200) && near(t0['Minute hand'], -TAU * dial / 3600) && near(t0['Small seconds hand'], -TAU * 37 / 60)
  add('the hands start at 10:08:37', handsOk, `hour ${(wrap(-t0['Hour hand']) / TAU * 12).toFixed(3)} h, minute ${(wrap(-t0['Minute hand']) / TAU * 60).toFixed(2)} min, seconds ${(wrap(-t0['Small seconds hand']) / TAU * 60).toFixed(1)} s`)
  const t1 = await page.js('(__demo.setClock(.2), __demo.turns())')
  add('the escape wheel steps half a tooth per beat (12 degrees at 5 beats a second)', Math.abs((t1['Escape wheel'] - t0['Escape wheel']) * 180 / Math.PI - 12) < 1e-6, `${((t1['Escape wheel'] - t0['Escape wheel']) * 180 / Math.PI).toFixed(4)} degrees in 0.2 s`)
  const t60 = await page.js('(__demo.setClock(60), __demo.turns())')
  const fourth = (t0['Fourth wheel'] - t60['Fourth wheel']) / TAU, centre = (t0['Centre wheel'] - t60['Centre wheel']) / TAU
  add('the fourth wheel turns once a minute and the centre wheel once an hour', Math.abs(fourth - 1) < 1e-9 && Math.abs(centre * 60 - 1) < 1e-9, `in 60 s: fourth ${fourth.toFixed(6)} turns, centre ${(centre * 60).toFixed(6)} / 60`)
  await page.js('__demo.setClock(0)')

  // 3. The exploded study.
  const off = await page.js('(__demo.setExplode(1), __demo.offsets())')
  const ORDER = ['backScrews', 'back', 'case', 'plate', 'barrel', 'train', 'balance', 'bridges', 'motion', 'dial', 'hands', 'crystal', 'bezel', 'bezelScrews']
  const group = l => l === 'handMinute' || l === 'handSeconds' ? 'hands' : l
  const axisOnly = off.filter(o => o.layer !== 'bracelet' && o.layer !== 'crown').every(o => Math.hypot(o.d[0], o.d[1]) < 1e-6)
  const zOf = ORDER.map(l => { const z = off.filter(o => group(o.layer) === l).map(o => o.d[2]); return { l, lo: Math.min(...z), hi: Math.max(...z) } })
  const ordered = zOf.every((g, i) => i === 0 || g.lo > zOf[i - 1].hi - 1e-6)
  add('opened, every layer moves along the watch axis only', axisOnly, `${off.filter(o => o.layer !== 'bracelet' && o.layer !== 'crown').length} parts, no sideways move`)
  add('the layers stand in assembly order, back to crystal', ordered, zOf.map(g => `${g.l} ${g.hi.toFixed(0)}`).join(', ') + ' mm')
  const br = off.filter(o => o.layer === 'bracelet')
  add('the bracelet leaves sideways, out of the shot, and stops drawing', br.every(o => Math.abs(o.d[1]) > 250 && Math.abs(o.d[2]) < 1e-6 && !o.visible), br.map(o => `${o.name} y ${o.d[1].toFixed(0)}`).join(', '))
  await page.js('__demo.setExplode(0)')

  // 4. Colourways swap materials, never geometry.
  const sw = await page.js(`(() => { const a = __demo.ids(); __demo.setEdition('glacier'); const b = __demo.ids(); __demo.setEdition('midnight'); const c = __demo.ids()
    return { n: a.length, geo: a.every((x, i) => x[0] === b[i][0] && x[0] === c[i][0]), mat: a.filter((x, i) => x[1] !== b[i][1]).length, back: a.every((x, i) => x[1] === c[i][1]) } })()`)
  add('a colourway swap keeps every geometry (same uuids)', sw.geo, `${sw.n} meshes`)
  add('and changes the materials, reusing the first set on the way back', sw.mat === sw.n && sw.back, `${sw.mat} of ${sw.n} materials changed for Glacier, Midnight's own came back`)

  // 5. The render.
  const s = await page.js('__demo.sample()')
  add('a dark ground', s.corner < .05 && s.dark > .6, `corners at luminance ${s.corner.toFixed(3)}, ${(s.dark * 100).toFixed(0)}% of the frame below 0.08`)
  add('real specular highlights: some near-white pixels, but only a few', s.white >= 40 && s.whiteShare < .02, `${s.white} near-white pixels, ${(s.whiteShare * 100).toFixed(2)}% of the watch's ${(s.watch * 100).toFixed(0)}% of the frame`)

  // 6. The first try.
  const off6 = await page.js('(__demo.applyOcclusion(false), __demo.sample())')
  await page.js('__demo.applyOcclusion(true)')
  add('the first try (nothing occludes the studio) lifts the watch, recesses included', off6.watchLum > s.watchLum * 1.15, `mean watch luminance ${s.watchLum.toFixed(3)} occluded, ${off6.watchLum.toFixed(3)} not (+${((off6.watchLum / s.watchLum - 1) * 100).toFixed(0)}%)`)

  // Frame time, back to back, each frame waited for.
  const p = await page.js('__demo.perf(30)')
  add('frame time', p.median < 40, `${p.median} ms median, ${p.p90} ms p90 at ${p.w} x ${p.h}, ${p.calls} draw calls, ${Math.round(p.triangles / 1000)}k triangles (headless, this machine)`)

  // 7. X-ray.
  await page.js('__demo.hold(false); __demo.applyXray(true)')
  await wait(2600)
  const L = await page.js(`({ labels: __demo.labels(), W: innerWidth, H: innerHeight, mat: (() => { let n = 0; __demo.watch.root.traverse(o => { if (o.isMesh && o.visible && o.material.isMeshStandardMaterial && !o.material.isMeshPhysicalMaterial) n++ }); return n })() })`)
  const overlap = L.labels.some((a, i) => L.labels.some((c, j) => j > i && a.l < c.r && c.l < a.r && a.t < c.b && c.t < a.b))
  const inside = L.labels.every(a => a.l >= 0 && a.r <= L.W && a.t >= 0 && a.b <= L.H)
  add('X-ray colours the parts by layer and names them', L.mat > 100 && L.labels.length >= (desktop ? 11 : 9) && new Set(L.labels.map(a => a.c)).size === L.labels.length, `${L.labels.length} names: ${L.labels.map(a => a.text).join(', ')}`)
  add('no two names overlap and none leaves the screen', !overlap && inside, overlap ? 'overlap' : inside ? 'clear' : 'off screen')
  await page.js('__demo.applyXray(false)')

  // Controls.
  if (desktop) {
    await page.js(`document.getElementById('replay').click()`)
    await wait(150)
    const rep = await page.js('__demo.state')
    await page.js(`document.getElementById('slow').click()`)
    const slow = await page.js('__demo.state.k')
    add('Replay opens the watch and plays the assembly again, Slow motion runs at one eighth', rep.intro && rep.explode > .95 && slow === .125, `explode ${rep.explode.toFixed(2)}, time scale ${slow}`)
  }
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__demo', 'watch built', 40000)
  const a = await page.js('({ s: __demo.state, t: __demo.turns() })')
  await wait(1200)
  const b = await page.js('({ s: __demo.state, t: __demo.turns() })')
  const dial = 10 * 3600 + 8 * 60 + 37
  return [
    { name: 'assembled at once, no opening', ok: a.s.explode === 0 && !a.s.intro },
    { name: 'standing still: no turntable, no ticking', ok: !a.s.turning && a.s.yaw === b.s.yaw && a.t['Balance'] === b.t['Balance'] && a.t['Escape wheel'] === b.t['Escape wheel'] },
    { name: 'the hands at 10:08:37', ok: near(a.t['Minute hand'], -TAU * dial / 3600) && near(a.t['Small seconds hand'], -TAU * 37 / 60) },
  ]
}
