// Frozen Burst: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// The page records every frame in window.__frozen.trace, so nothing here depends on hitting a moment with a timer
// (other headless Chromes may be running and frames can be late).
// 1. At the freeze every part sits at the end of its own travel (home + dir × speed) and stays still.
// 2. The rewind starts from exactly that pose: the next watch, before it moves, matches the frozen hero part for part,
//    position and rotation, each in its own watch's frame.
// 3. During the rewind every part only ever gets closer to home.
// 4. It ends assembled: every part home within 0.001 mm and 0.001 rad.
// 5. The lens stays clear: over the whole take the camera never comes within its near plane of any part.
// 6. Real time drives the burst: with the scroll held still past the trigger, the burst plays on to the freeze.
//    Scrolled back above the trigger, it plays back faster (2.5×).
// 7. The first try: the next watch is whole when the camera gets there, while the timecode still says Frozen.
// 8. The controls do what they say.

const until = (page, expr, label, ms = 60000) => page.until(expr, label, ms)
async function load(page, url) {
  await page.goto(url)
  await until(page, '!!window.__frozen?.ready', 'demo built')
}
const fmt = (x, d = 4) => Number.isFinite(x) ? x.toFixed(d) : String(x)

export async function check({ page, url, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // The whole take, as a visitor sees it: whole, burst, freeze, rewind into the next stop.
  await load(page, base)
  await until(page, 'window.__frozen.state.phase === "whole" && !window.__frozen.state.auto', 'the take to finish', 90000)
  const t = await page.js('window.__frozen.trace')
  const P = await page.js('window.__frozen.PLAY')
  add('the burst plays, freezes and the next watch rewinds, in that order', t.phases.map(p => p[0]).join(' ') === 'running burst frozen rewind whole', t.phases.map(p => `${p[0]} at ${p[1]}`).join(', '))
  add('at the freeze every part sits at the end of its own burst travel', t.frozen && t.frozenErr < 1e-3, `largest gap from home + dir × speed: ${fmt(t.frozenErr)} mm`)
  add('and stays still while frozen', t.frozenFrames > 20 && t.frozenMove < 1e-6, `${t.frozenFrames} frozen frames, largest move ${fmt(t.frozenMove, 6)} mm`)
  add('the rewind starts from exactly the frozen pose', !!t.rewindGap && t.rewindGap.mm < 1e-3 && t.rewindGap.rad < 1e-3,
    t.rewindGap ? `next watch vs frozen hero, part for part: ${fmt(t.rewindGap.mm, 6)} mm, ${fmt(t.rewindGap.rad, 6)} rad` : 'no rewind recorded')
  add('every part moves only toward home during the rewind', t.rewindFrames > 10 && t.maxBack <= 1e-6, `${t.rewindFrames} frames, largest step away from home ${fmt(t.maxBack, 6)} mm`)
  add('it ends assembled', !!t.endErr && t.endErr.mm < 1e-3 && t.endErr.rad < 1e-3, t.endErr ? `${fmt(t.endErr.mm, 6)} mm, ${fmt(t.endErr.rad, 6)} rad from home` : 'never assembled')
  add('the burst keeps every part clear of the lens', t.minClear > t.near * 2, `closest part ${fmt(t.minClear, 2)} units from the camera (near plane ${fmt(t.near, 2)}), ${t.minClearAt?.part} on the ${t.minClearAt?.copy} watch at scroll ${t.minClearAt?.s}`)

  // Real time drives the burst, scroll drives the camera.
  await load(page, base + '?auto=0&first=1')
  await page.js('window.__frozen.scrollTo(.16)')
  await until(page, 'Math.abs(window.__frozen.state.s - window.__frozen.state.sD) < 1e-3', 'the scroll to settle', 20000)
  const settled = await page.js('window.__frozen.state')
  await until(page, `window.__frozen.state.burst >= ${P}`, 'the burst to freeze', 30000)
  const held = await page.js('window.__frozen.state')
  add('real time drives the burst: it plays on with the scroll held still', settled.burst < P * .8 && held.burst >= P && Math.abs(held.sD - settled.sD) < 2e-3,
    `the scroll moved ${fmt(Math.abs(held.sD - settled.sD), 4)} while the burst went from ${fmt(settled.burst, 2)} s to ${fmt(held.burst, 2)} s`)

  // The first try: the next watch simply whole, the timecode still frozen.
  await page.js('window.__frozen.scrollTo(.76)')
  await until(page, 'window.__frozen.state.sD > .7', 'the camera to reach the next stop', 20000)
  const first = await page.js('({ mm: Math.max(...window.__frozen.pose("next").map(p => p.mm)), clock: window.__frozen.clock.state, phase: window.__frozen.state.phase })')
  add('the first try: the next watch is already whole while the timecode says Frozen', first.mm < 1e-6 && first.clock === 'Frozen' && first.phase === 'first',
    `largest offset from home ${fmt(first.mm, 6)} mm, timecode ${first.clock}`)

  // Scrolled back above the trigger, the burst plays back 2.5 times faster.
  await page.js('window.__frozen.scrollTo(0)')
  await until(page, `window.__frozen.state.sD < ${await page.js('window.__frozen.BURST_AT')}`, 'the scroll to pass back over the trigger', 20000)
  const t0 = Date.now()
  await until(page, 'window.__frozen.state.burst === 0', 'the burst to play back', 20000)
  const back = (Date.now() - t0) / 1000
  add('scrolled back, the burst plays back faster than it played', back < P / 1.5, `${fmt(back, 2)} s to play back ${P} s`)

  // Controls.
  await page.js('document.getElementById("xray").click()')
  await wait(300)
  const x = await page.js('({ pressed: document.getElementById("xray").getAttribute("aria-pressed"), drawn: window.__frozen.state.xrayDrawn, ink: window.__frozen.xrayInk(), parts: window.__frozen.parts })')
  add('X-ray draws a home and a burst path for every moving part of both watches', x.pressed === 'true' && x.drawn >= 2 * (x.parts - 2) && x.ink > 0, `${x.drawn} paths drawn`)
  await page.js('document.getElementById("slow").click()')
  const k = await page.js('window.__frozen.state.k')
  add('Slow motion runs everything at a quarter', k === .25, `k = ${k}`)
  await page.js('document.getElementById("replay").click()')
  const rp = await page.js('window.__frozen.state')
  add('Replay goes back to the whole watch and plays the take again', rp.auto && rp.burst === 0 && rp.sD < .01)
  return r
}

export async function reduced({ page, wait }) {
  await page.until('!!window.__frozen?.ready', 'demo built', 60000)
  const read = () => page.js(`(() => {
    const f = window.__frozen, hero = f.pose('hero'), ends = f.ends()
    let gap = 0
    hero.forEach((p, i) => { const e = ends[i].end; gap = Math.max(gap, Math.hypot(p.p[0] - e[0], p.p[1] - e[1], p.p[2] - e[2])) })
    return { gap, hero: hero.map(p => p.p.join()), next: Math.max(...f.pose('next').map(p => p.mm)), clock: f.clock.state, a: f.state.a }
  })()`)
  const a = await read()
  await wait(1000)
  const b = await read()
  return [
    { name: 'the frozen burst shows at once, every part at the end of its travel', ok: a.gap < 1e-3 && a.clock === 'Frozen', detail: `largest gap ${a.gap.toFixed(4)} mm, timecode ${a.clock}` },
    { name: 'nothing moves', ok: a.hero.every((p, i) => p === b.hero[i]) },
    { name: 'the next watch is simply whole (no rewind)', ok: b.next < 1e-6 && b.a === 1, detail: `largest offset ${b.next.toFixed(6)} mm` },
  ]
}
