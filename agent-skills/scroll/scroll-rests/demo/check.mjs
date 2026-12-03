// Scroll Rests: the mechanism, measured on the page with real wheel input (run by scripts/check-demo.mjs).
// The wheel is Chrome's own (Input.dispatchMouseEvent, type mouseWheel), 240 px every 30 ms: a hard, continuous flick.
// 1. Rests on, scrolling down: the scroll stops on each of the four rests (within 3 px), stays there while the wheel
//    keeps coming (that input is swallowed), lets go once the edition's story has been up for its stay (1.9 s on the
//    first, 1.5 s on the others) and then moves on.
// 2. Scrolling back up through the collection never rests.
// 3. Rests off (the first try): the same wheel flies through the collection and the middle stories barely show.
// 4. The page's own jump (Reserve) glides past every rest. Keys never rest and can't move a held page. X-ray and
//    Slow motion do what they say.
// Reduced motion: no rests at all, and the story on screen is simply there.

const DY = 240, EVERY = 30

async function load(page, url, wait) {
  await page.goto(url)
  await page.until('!!window.__rests', 'demo started')
  await wait(500)
}
const now = page => page.js('performance.now()')
// Real wheel ticks until `stop` is true on the page (or `max` ms).
async function wheel(page, wait, dy, stop, max = 16000) {
  const size = await page.js('[innerWidth, innerHeight]')
  const t0 = Date.now()
  while (Date.now() - t0 < max) {
    await page.send('Input.dispatchMouseEvent', { type: 'mouseWheel', x: Math.round(size[0] * .25), y: Math.round(size[1] * .3), deltaX: 0, deltaY: dy })
    await wait(EVERY)
    if (await page.js(stop)) return true
  }
  return false
}
const key = async (page, k, vk) => {
  const code = k === ' ' ? 'Space' : k
  await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: k, code, windowsVirtualKeyCode: vk })
  await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: k, code, windowsVirtualKeyCode: vk })
}
const AT_END = '(scrollY >= innerHeight / 100 * 295)'
const AT_TOP = '(scrollY <= 2)'
// Everything the page logged since `t` (ms, page clock): events, the per-frame trace [t, y, holding rest, story], the rests in px.
const since = (page, t) => page.js(`(() => { const R = __rests
  return { ev: R.events.filter(e => e.t >= ${t}), tr: R.trace.filter(f => f[0] >= ${t}), rests: R.restPx(), stay: R.STAY, slow: R.slow } })()`)

// How long each story was on screen, from the story events (k = -1 means none).
function storyTimes(ev, end) {
  const s = ev.filter(e => e.type === 'story'), out = {}
  s.forEach((e, i) => { if (e.k >= 0) out[e.k] = (out[e.k] || 0) + ((s[i + 1]?.t ?? end) - e.t) })
  return out
}

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // 1. Rests on, a hard wheel all the way down.
  await load(page, base, wait)
  let t = await now(page)
  const reached = await wheel(page, wait, DY, AT_END, 20000)
  let d = await since(page, t)
  const per = d.rests.map((rest, k) => {
    const c = d.ev.find(e => e.type === 'catch' && e.k === k), a = d.ev.find(e => e.type === 'arrive' && e.k === k)
    const rel = d.ev.find(e => e.type === 'release' && e.k === k)
    const story = c && d.ev.find(e => e.type === 'story' && e.k === k && e.t >= c.t - 1)
    const held = a && rel ? d.tr.filter(f => f[0] >= a.t && f[0] <= rel.t) : []
    const drift = held.length ? Math.max(...held.map(f => Math.abs(f[1] - rest))) : Infinity
    const after = rel && d.tr.find(f => f[0] > rel.t && f[1] > rest + 20)
    return { k, rest, c, a, rel, story, drift, held: held.length,
      off: a ? Math.abs(a.y - rest) : Infinity, up: story && rel ? rel.t - story.t : 0,
      hold: c && rel ? rel.t - c.t : 0, moved: after ? after[0] - rel.t : Infinity, eaten: rel?.swallowed ?? 0 }
  })
  const onThrough = per[3].rel && per[0].c ? per[3].rel.t - per[0].c.t : NaN   // from the first catch to the last release
  add('a hard wheel reaches the end of the page', reached, `${d.ev.filter(e => e.type === 'catch').length} rests caught on the way`)
  add('the scroll stops on each of the four rests, within 3 px', per.every(p => p.a && p.off <= 3),
    per.map(p => `rest ${p.k + 1}: ${p.a ? p.off.toFixed(1) + ' px off' : 'not reached'}`).join(', '))
  add('it stays there while the wheel keeps coming (within 3 px, the input swallowed)', per.every(p => p.drift <= 3 && p.held > 20 && p.eaten > 500),
    per.map(p => `rest ${p.k + 1}: ${Number.isFinite(p.drift) ? p.drift.toFixed(1) : '-'} px over ${p.held} frames, ${Math.round(p.eaten)} px of wheel swallowed`).join('; '))
  add("it lets go once that edition's story has been up for its stay (1.9 s, then 1.5 s)",
    per.every(p => p.rel?.why === 'stay' && p.story && p.up >= d.stay[p.k] - 20 && p.up <= d.stay[p.k] + 250),
    per.map(p => `rest ${p.k + 1}: story up ${(p.up / 1000).toFixed(2)} s of ${(d.stay[p.k] / 1000).toFixed(1)}, held ${(p.hold / 1000).toFixed(2)} s in all`).join('; '))
  add('then it moves on (20 px past the rest within a second)', per.every(p => p.moved < 1000),
    per.map(p => `rest ${p.k + 1}: ${Number.isFinite(p.moved) ? Math.round(p.moved) + ' ms' : 'stuck'}`).join(', '))

  add('with rests on, the collection takes about 8 s at this wheel (four holds of about 2 s)', onThrough > 6500 && onThrough < 10000,
    `first catch to the last release in ${(onThrough / 1000).toFixed(2)} s`)

  // 2. Back up, as hard: nothing catches.
  t = await now(page)
  const top = await wheel(page, wait, -DY, AT_TOP, 12000)
  d = await since(page, t)
  const upCatches = d.ev.filter(e => e.type === 'catch').length
  add('scrolling back up through the collection never rests', top && upCatches === 0, `${upCatches} catches, back at the top: ${top}`)

  // 3. Rests off, the first try: the same wheel blows through.
  await load(page, base + '?rests=off', wait)
  t = await now(page)
  await wheel(page, wait, DY, AT_END, 12000)
  const end = await now(page)
  d = await since(page, t)
  const cross = y => d.tr.find(f => f[1] >= y)?.[0]
  const through = cross(d.rests[3] + 1) - cross(d.rests[0] - 10 * await page.js('innerHeight / 100'))   // the first catch zone to past the last rest
  const st = storyTimes(d.ev, end)
  add('rests off: no catches, and the wheel flies through the collection', d.ev.every(e => e.type !== 'catch') && through < 1500,
    `first catch zone to past the last rest in ${(through / 1000).toFixed(2)} s, against ${(onThrough / 1000).toFixed(2)} s with rests on`)
  add('rests off: the middle stories barely show (the complaint)', (st[1] || 0) < 700 && (st[2] || 0) < 700,
    `Glacier ${((st[1] || 0) / 1000).toFixed(2)} s, Verde ${((st[2] || 0) / 1000).toFixed(2)} s on screen`)

  // 4. The page's own jump passes every rest. X-ray. Slow motion.
  await load(page, base, wait)
  t = await now(page)
  await page.js(`document.getElementById('reserve').click()`)
  await wait(3700)
  d = await since(page, t)
  const yJump = await page.js('scrollY / innerHeight * 100')
  add("the page's own jump (Reserve) glides past every rest", d.ev.every(e => e.type !== 'catch') && yJump > 250, `landed at ${yJump.toFixed(0)} vh, ${d.ev.filter(e => e.type === 'catch').length} catches`)
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed'), lines: document.querySelectorAll('.xr-rest').length,
    zones: document.querySelectorAll('.xr-zone').length, hud: getComputedStyle(document.querySelector('.xr-hud')).display,
    marker: getComputedStyle(document.querySelector('.xr-marker')).display })`)
  add('X-ray shows the four rests, their catch zones, the scroll position and the hold readout',
    x.pressed === 'true' && x.lines === 4 && x.zones === 4 && x.hud === 'grid' && x.marker === 'block', JSON.stringify(x))
  if (label === 'desktop') {
    // Keys scroll natively: they never rest, and during a hold they can't move the page (Lenis's stopped rule).
    await load(page, base, wait)
    t = await now(page)
    for (let i = 0; i < 6; i++) { await key(page, 'PageDown', 34); await wait(350) }
    d = await since(page, t)
    const yKeys = await page.js('scrollY / innerHeight * 100')
    add('keys alone (six PageDowns through the collection) never rest', yKeys > 250 && d.ev.every(e => e.type !== 'catch'), `at ${yKeys.toFixed(0)} vh, ${d.ev.filter(e => e.type === 'catch').length} catches`)
    await load(page, base, wait)
    await wheel(page, wait, DY, '__rests.lenis.isStopped', 6000)
    const y0 = await page.js('scrollY')
    await key(page, 'PageDown', 34); await key(page, ' ', 32); await key(page, 'ArrowDown', 40)
    await wait(300)
    const kept = await page.js(`({ dy: scrollY - ${y0}, holding: __rests.rests.holding })`)
    add('PageDown, Space and ArrowDown during a hold do not move the page', kept.holding && Math.abs(kept.dy) < 1, `moved ${kept.dy} px, still holding: ${kept.holding}`)

    // Slow motion stretches the rest with everything else: the first hold waits 4 x 1.9 s once its story is up.
    await load(page, base + '?slow=1', wait)
    t = await now(page)
    await wheel(page, wait, DY, `__rests.events.some(e => e.type === 'ready' && e.t >= ${t})`, 8000)
    await page.until(`__rests.events.some(e => e.type === 'release' && e.t >= ${t})`, 'slow release', 12000)
    d = await since(page, t)
    const rd = d.ev.find(e => e.type === 'ready'), rl = d.ev.find(e => e.type === 'release')
    const k = await page.js(`getComputedStyle(document.documentElement).getPropertyValue('--k').trim()`)
    add('Slow motion stretches the hold with the story (4 x 1.9 s)', d.slow === 4 && k === '4' && rl.t - rd.t >= 7580 && rl.t - rd.t < 8000,
      `held ${((rl.t - rd.t) / 1000).toFixed(2)} s after the story came up`)
  }
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__rests', 'demo started')
  await wait(300)
  const t = await page.js('performance.now()')
  const target = await page.js('__rests.restPx()[1] - innerHeight * .02')
  await wheel(page, wait, DY, `scrollY >= ${target}`, 8000)
  await wait(400)
  const s = await page.js(`(() => {
    const R = __rests, cur = document.querySelectorAll('.story')[R.storyOn]
    return {
      on: R.on, catches: R.events.filter(e => e.type === 'catch' && e.t >= ${t}).length, story: R.storyOn,
      letters: cur ? [...cur.querySelectorAll('.dc')].every(c => +getComputedStyle(c).opacity === 1) : false,
      others: [...document.querySelectorAll('.story')].filter(p => p !== cur).every(p => getComputedStyle(p).visibility === 'hidden'),
    } })()`)
  return [
    { name: 'no rests: the scroll is never caught', ok: !s.on && s.catches === 0, detail: `${s.catches} catches` },
    { name: "the edition's story is simply there, the others hidden", ok: s.story >= 0 && s.letters && s.others, detail: `story ${s.story}` },
  ]
}
