// Lift-Off: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. Through the lead screen the cabins stage is already pinned and in place (its rect stays at top 0) while About's
//    lower edge travels up the screen, and About really covers it (hit-testing finds About above the edge).
// 2. The run's own progress stays 0 through the lead and starts once About has gone.
// 3. The shade on the stage falls with the reveal, 0.55 to 0 on a smoothstep.
// 4. The title waits hidden under About and plays the frame About's edge passes 45% of the way down it.
// 5. The Cabins link lands where the section was composed (the pin plus the lead), not at the section's top.
// 6. The nav marks About while About still holds the 40% line, and Cabins after.
// 7. Backwards: About comes back over the pinned run, the shade returns, the title re-arms and plays again.
// 8. A control under About reached by focus brings the section out first. The shadow sits on About's lower edge only.
// 9. One after another (the old way): nothing waits underneath. The autoplay hands over to the first wheel.

const frames = 'new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))'
async function load(page, url) {
  await page.goto(url)
  await page.until('window.__demo && __demo.ready != null', 'demo ready')
  await page.js(frames)
}
const to = async (page, y) => { await page.js(`scrollTo({ top: ${Math.round(y)}, behavior: 'instant' })`); await page.js(frames) }
const D = page => page.js('({ ...__demo, log: __demo.log.slice(), title: __demo.title })')
const words = `[...document.querySelectorAll('#cab-title .w')].map(w => +getComputedStyle(w).opacity)`
const shadeNow = `+getComputedStyle(document.querySelector('#cabins .shade')).opacity`
// wait until the scroll has stopped moving (a smooth scroll from a link)
async function settle(page, wait, ms = 5000) {
  let last = -1, still = 0
  for (let t = 0; t < ms; t += 100) { const y = await page.js('scrollY'); still = y === last ? still + 1 : 0; last = y; if (still >= 3) break; await wait(100) }
  await page.js(frames)
}
const ss = f => f * f * (3 - 2 * f)

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // 1 to 3. The lead screen, sampled.
  await load(page, base + '?autoplay=0')
  let d = await D(page)
  const vh = await page.js('innerHeight'), vw = await page.js('innerWidth')
  add('the lead is one screen, the run pulled up under About by it', d.lead === vh && Math.abs(d.liftStart + d.lead - (await page.js(`document.querySelector('#about').getBoundingClientRect().bottom + scrollY`))) < 1.5,
    `lead ${d.lead}px, run pins at ${d.liftStart}, About ends at ${d.liftEnd}`)
  const rows = []
  for (const f of [0, .25, .5, .75, .99]) {
    await to(page, d.liftStart + f * d.lead)
    const s = await D(page)
    const hit = await page.js(`(() => { const a = document.elementFromPoint(${vw / 2}, ${Math.max(70, s.aboutBottom - 40)}), b = document.elementFromPoint(${vw * .3}, ${Math.min(vh - 2, s.aboutBottom + 60)})
      return { above: !!a && !!a.closest('#about'), below: !!b && !!b.closest('#cabins') } })()`)
    rows.push({ f, stageTop: s.stageTop, aboutBottom: s.aboutBottom, p: s.p, shade: await page.js(shadeNow), words: Math.max(...await page.js(words)), title: s.title, ...hit })
  }
  add('through the lead the run is pinned and in place (its rect stays put while About moves up)', rows.every(x => Math.abs(x.stageTop) < 1) && rows.every((x, i) => Math.abs(x.aboutBottom - vh * (1 - x.f)) < 2),
    rows.map(x => `About edge ${x.aboutBottom.toFixed(0)} / stage ${x.stageTop.toFixed(1)}`).join(', '))
  add('About covers the pinned run above its edge, the run shows below it', rows.slice(1, 4).every(x => x.above && x.below), rows.slice(1, 4).map(x => `${x.above ? 'About' : '?'} over ${x.below ? 'cabins' : '?'}`).join(', '))
  add('the run\'s progress stays 0 through the lead screen', rows.every(x => x.p === 0), rows.map(x => x.p.toFixed(3)).join(' / '))
  await to(page, d.liftEnd + .1 * vh)
  const after = await D(page)
  add('...and starts once About has gone', after.p > .05 && after.p < .12, `p ${after.p.toFixed(3)} a tenth of a screen after the reveal`)
  const want = rows.map(x => .55 * (1 - ss(x.f)))
  add('the shade falls with the reveal (0.55 to 0 on a smoothstep)', rows.every((x, i) => Math.abs(x.shade - want[i]) < .01) && rows.every((x, i) => !i || x.shade < rows[i - 1].shade),
    rows.map(x => x.shade.toFixed(3)).join(' / '))
  await to(page, d.liftEnd)
  add('the shade is gone once About has gone', await page.js(shadeNow) === 0)

  // 4. The title: hidden while covered, played the step About's edge passes 45% of it.
  await to(page, d.liftStart + .3 * d.lead)
  add('the title waits hidden while About covers it', rows.slice(0, 3).every(x => x.words === 0 && x.title === 'armed'), rows.map(x => `${x.title} ${x.words.toFixed(2)}`).join(', '))
  const n0 = (await D(page)).log.filter(e => e.type === 'play').length
  let prev = null, hit = null
  for (let y = d.liftStart + .3 * d.lead; y <= d.liftEnd; y += 12) {
    await to(page, y)
    const s = await D(page)
    if (s.log.filter(e => e.type === 'play').length > n0) { hit = { s, prev }; break }
    prev = { edge: s.edge, line: s.line, words: Math.max(...await page.js(words)) }
  }
  const play = hit && hit.s.log.filter(e => e.type === 'play').pop()
  add('it plays the frame About\'s edge passes 45% of the way down it', !!play && play.edge < play.line && hit.prev && hit.prev.edge >= hit.prev.line && hit.prev.words === 0,
    play ? `played with the edge at ${play.edge.toFixed(0)}, line ${play.line.toFixed(0)}, a step before: edge ${hit.prev.edge.toFixed(0)}, words ${hit.prev.words}` : 'never played')
  await wait(2400)
  const settled = await page.js(words)
  add('...and settles (every word in, the rule drawn) about 2 s later', settled.every(o => o === 1) && (await D(page)).title === 'done', `title ${(await D(page)).title}`)

  // 6. The nav marks the section the visitor sees.
  await to(page, d.liftStart + .5 * d.lead); const navA = await D(page)
  await to(page, d.liftStart + .7 * d.lead); const navB = await D(page)
  const navOn = await page.js(`[...document.querySelectorAll('.nav a')].findIndex(a => a.classList.contains('on'))`)
  add('the nav marks About while About holds the 40% line, Cabins after (the section counts from top plus lead)', navA.active === 0 && navB.active === 1 && navOn === 1, `${navA.active} at half the reveal, ${navB.active} at 0.7`)

  // 5. The Cabins link.
  await to(page, 0)
  await page.js(`document.querySelector('.nav a[href="#cabins"]').click()`)
  await settle(page, wait)
  const land = await D(page), y = await page.js('scrollY'), secTop = await page.js(`Math.round(document.querySelector('#cabins').getBoundingClientRect().top + scrollY)`)
  add('the Cabins link lands after the reveal (the pin plus the lead), not at the section\'s top', Math.abs(y - land.liftEnd) <= 2 && land.aboutBottom <= 1 && land.aboutBottom > -3 && land.p < .005 && Math.abs(secTop - land.liftStart) < 2,
    `landed at ${y}, reveal ends at ${land.liftEnd}, the section's top is ${secTop}, About's edge ${land.aboutBottom.toFixed(1)}, p ${land.p.toFixed(3)}`)

  // 7. Backwards.
  const plays0 = (await D(page)).log.filter(e => e.type === 'play').length
  await to(page, land.runEnd - 10); await wait(150)
  await to(page, d.liftStart + .5 * d.lead); await wait(150)
  const back = await D(page), backShade = await page.js(shadeNow), backWords = Math.max(...await page.js(words))
  await to(page, d.liftEnd); await wait(150)
  const plays1 = (await D(page)).log.filter(e => e.type === 'play').length
  add('backwards: About comes back over the pinned run, the shade returns, the title re-arms and plays again',
    Math.abs(back.stageTop) < 1 && Math.abs(back.aboutBottom - vh / 2) < 2 && Math.abs(backShade - .275) < .01 && back.title === 'armed' && backWords === 0 && plays1 === plays0 + 1,
    `stage ${back.stageTop.toFixed(1)}, About edge ${back.aboutBottom.toFixed(0)}, shade ${backShade.toFixed(3)}, title ${back.title}, plays ${plays0} then ${plays1}`)

  // 8. Focus under About, and the shadow.
  // (headless Chrome sends no focus events to a page without window focus: emulate it, then Tab for real from the nav)
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: true })
  await to(page, d.liftStart + .3 * d.lead)
  await page.js(`document.querySelector('.nav a[href="#stays"]').focus()`)
  for (const type of ['keyDown', 'keyUp']) await page.send('Input.dispatchKeyEvent', { type, key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
  await wait(150)
  await settle(page, wait)
  const fy = await page.js('scrollY'), fe = await page.js(`!!document.activeElement.closest('.index')`)
  add('a control under About reached with Tab brings the section out first', fe && Math.abs(fy - d.liftEnd) <= 2, `focus on ${fe ? 'the 30' : 'something else'}, scrolled to ${fy}, reveal ends at ${d.liftEnd}`)
  await page.send('Emulation.setFocusEmulationEnabled', { enabled: false })
  await page.js('document.activeElement.blur()')
  const sh = await page.js(`(() => { const s = getComputedStyle(document.querySelector('#about'), '::before'), a = getComputedStyle(document.querySelector('#about'))
    return { shadow: s.boxShadow, clip: s.clipPath, bg: s.backgroundColor, z: a.zIndex } })()`)
  add('the shadow falls from About\'s lower edge only (0 40px 80px .35, clipped above and at the sides)', /0px 40px 80px/.test(sh.shadow) && /0\.35/.test(sh.shadow) && /inset\(0px 0px -240px/.test(sh.clip) && sh.z === '2', `${sh.shadow} · ${sh.clip} · z ${sh.z}`)

  // 9. One after another, the old way.
  await load(page, base + '?mode=plain&autoplay=0')
  const pd = await D(page)
  const aboutEnd = await page.js(`document.querySelector('#about').getBoundingClientRect().bottom + scrollY`)
  await to(page, aboutEnd - vh * .5)
  const pl = await D(page), plShade = await page.js(shadeNow)
  add('one after another (the old way): the run follows About up, nothing waits under it', pd.lead === 0 && pl.stageTop > vh * .45 && plShade === 0 && Math.abs(pd.liftStart - aboutEnd) < 2,
    `stage top ${pl.stageTop.toFixed(0)} with About's edge at ${pl.aboutBottom.toFixed(0)}, shade ${plShade}`)

  // The autoplay, and the controls.
  await load(page, base)
  await wait(1900)
  const a1 = await D(page), ay1 = await page.js('scrollY')
  await page.js(`window.dispatchEvent(new WheelEvent('wheel', { deltaY: 1 }))`)
  await wait(500)
  const a2 = await D(page), ay2 = await page.js('scrollY')
  add('the autoplay scrolls into the lift on its own, the first wheel takes over', a1.autoplay && ay1 > 0 && ay1 < a1.liftEnd && !a2.autoplay && Math.abs(ay2 - ay1) < 60,
    `at 1.9 s scroll ${ay1} of ${a1.liftEnd}, after the wheel ${ay2}`)
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`({ pressed: document.getElementById('xray').getAttribute('aria-pressed') === 'true', map: !document.getElementById('xr').hidden,
    tags: [...document.querySelectorAll('.xt')].filter(t => getComputedStyle(t).display !== 'none').length, see: +getComputedStyle(document.querySelector('#about'), '::before').opacity })`)
  add('X-ray turns About see-through and labels the edge, the pin, the shade and the title line', x.pressed && x.map && x.tags >= 4 && x.see < .5, `${x.tags} labels, About's paper at ${x.see}`)
  await page.js(`document.getElementById('xray').click()`)
  await page.js(`document.getElementById('replay').click()`)
  await wait(1500)
  const rp = await D(page)
  add('Replay goes back to the top and plays the lift again', rp.autoplay && (await page.js('scrollY')) < rp.liftEnd, `scroll ${await page.js('scrollY')}`)
  return r
}

export async function reduced({ page, url, wait }) {
  await wait(800)
  const d = await D(page), y0 = await page.js('scrollY')
  await to(page, d.liftStart + .5 * d.lead)
  const mid = await D(page)
  await to(page, d.liftEnd)
  const w = await page.js(words), end = await D(page)
  return [
    { name: 'no autoplay', ok: y0 === 0, detail: `scroll ${y0}` },
    { name: 'the lift still follows the visitor\'s own scroll (the run pinned under About)', ok: Math.abs(mid.stageTop) < 1 && mid.p === 0 },
    { name: 'the title is simply there once uncovered, no entrance', ok: w.every(o => o === 1) && end.title === 'still', detail: `title ${end.title}` },
  ]
}
