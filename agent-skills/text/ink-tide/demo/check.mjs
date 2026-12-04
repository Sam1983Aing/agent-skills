// Ink Tide and Wind: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. The copies of "wild places." sit exactly on the kerned letters they stand for.
// 2. Ink tide: mid-pass, every heavy word of a line puts the band's centre on the same point of that line (the whole
//    trick, as in Frozen Letters), where the approved timing says it should be. The heavy ink dips to 28% there and the
//    light letters show only on a line the band is crossing.
// 3. The timeline (desktop): line 1 starts, line 2 follows 0.49 s later, each pass takes 2.94 s, and the next pass
//    comes 7 s after the first. Read from the masks on the page, frame by frame.
// 4. Wind: every letter turns at most 2° and leans with it (skew = -turn / 2), and each letter's phase is 0.45 rad
//    behind the one on its left, so the sway runs along the word.
// 5. The Idle switch, X-ray and Replay do what they say.

async function load(page, url) {
  await page.goto(url)
  await page.until('!!window.__demo && window.__demo.lines && window.__demo.lines.length > 0', 'demo started')
}
const tNow = page => page.js('(performance.now() - window.__demo.ready) / 1000 - window.__demo.idleAt')
async function at(page, wait, s) { const now = await tNow(page); if (s > now) await wait((s - now) * 1000) }

// Each heavy word's band centre in line coordinates, read from its computed mask: word.offsetLeft + the middle stop.
const BANDS = `(() => {
  const D = window.__demo, bw = D.TIDE.band * D.fs, out = { t: D.state.t, bw, lines: D.lines.map(L => ({ x0: L.x0, x1: L.x1, c: [], a: [], lt: [] })) }
  for (const w of document.querySelectorAll('.h .w')) {
    const hv = w.querySelector('.hv'), m = getComputedStyle(hv).maskImage || getComputedStyle(hv).webkitMaskImage
    const n = D.lines.findIndex(L => Math.abs(L.top - w.offsetTop) < L.h / 2)
    const lt = +getComputedStyle(w.querySelector('.lt')).opacity
    if (n < 0) continue
    out.lines[n].lt.push(lt)
    if (!m || m === 'none') continue
    const px = [...m.matchAll(/(-?[\\d.]+)px/g)].map(x => +x[1]), al = m.match(/rgba\\(0, 0, 0, ([\\d.]+)\\)/)
    out.lines[n].c.push(w.offsetLeft + px[1]); if (al) out.lines[n].a.push(+al[1])
  }
  return out })()`
const eio = t => { t = Math.min(Math.max(t, 0), 1); return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2 }
const expectX = (L, bw, t, n) => { const ph = Math.min(Math.max((((t / 7) - n * .07) % 1) / .42, 0), 1); return L.x0 - bw + (L.x1 - L.x0 + 2 * bw) * eio(ph) }

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })
  const base = url.split('?')[0]

  // 1. The copies, at rest (Still).
  await load(page, base + '?idle=still')
  await wait(300)
  const fit = await page.js(`(() => {
    const em = document.querySelector('.h em'), tn = em.querySelector('.et').firstChild, rg = document.createRange(), copies = [...em.querySelectorAll('.lc > span')]
    const pb = () => { const i = document.createElement('i'); i.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline'; return i }
    const p = pb(); em.querySelector('.et').append(p); const base = p.getBoundingClientRect().top; p.remove()
    let k = 0, dx = 0, dy = 0
    for (let i = 0; i < tn.length; i++) { if (/\\s/.test(tn.data[i])) continue
      rg.setStart(tn, i); rg.setEnd(tn, i + 1); const c = rg.getBoundingClientRect(), l = copies[k++]
      const q = pb(); l.append(q); const lb = q.getBoundingClientRect().top; q.remove()
      dx = Math.max(dx, Math.abs(l.getBoundingClientRect().left - c.left)); dy = Math.max(dy, Math.abs(lb - base)) }
    return { n: k, dx, dy, transforms: copies.every(l => getComputedStyle(l).transform === 'none') } })()`)
  add('the copies of "wild places." sit on the kerned letters', fit.n >= 10 && fit.dx < .6 && fit.dy < .6 && fit.transforms, `${fit.n} letters, at most ${fit.dx.toFixed(2)} px across and ${fit.dy.toFixed(2)} px off the baseline`)

  // 2. Mid-pass: line 1 at 58%, line 2 at 41% of their passes.
  await load(page, base)
  await at(page, wait, 1.7)
  const b = await page.js(BANDS)
  const per = b.lines.map((L, n) => ({ n, count: L.c.length, spread: L.c.length ? Math.max(...L.c) - Math.min(...L.c) : NaN,
    off: L.c.length ? Math.max(...L.c.map(c => Math.abs(c - expectX(L, b.bw, b.t, n)))) : NaN, at: L.c.length ? (L.c[0] - L.x0) / (L.x1 - L.x0) : NaN }))
  add('one band across every word of a line', per.length >= 2 && per.every(p => p.count >= 2 && p.spread < 1),
    per.map(p => `line ${p.n + 1}: ${p.count} words within ${p.spread.toFixed(2)} px`).join('; '))
  add('the band is where the approved timing puts it (eased across in 2.94 s, a line every 0.49 s)', per.every(p => p.off < .5) && per[0].at > per[1].at,
    per.map(p => `line ${p.n + 1} at ${(p.at * 100).toFixed(0)}% of its width, ${p.off.toFixed(2)} px from the formula`).join('; ') + ` (t = ${b.t.toFixed(2)} s)`)
  const alphas = b.lines.flatMap(L => L.a)
  add('the heavy ink dips to 28% under the band', alphas.length > 0 && alphas.every(a => Math.abs(a - .28) < .01), `alpha ${[...new Set(alphas.map(a => a.toFixed(3)))].join(', ')}`)
  add('the light letters show only on a line the band is crossing', b.lines.every(L => L.lt.every(o => o === (L.c.length ? 1 : 0))), b.lines.map((L, n) => `line ${n + 1}: ${L.lt.join(' ')}`).join('; '))

  // 3. The timeline, frame by frame from the page's masks (desktop only: it takes one whole period).
  if (label === 'desktop') {
    await load(page, base)
    await page.js(`(() => { const D = window.__demo, rec = window.__tl = []
      const tick = () => { const t = (performance.now() - D.ready) / 1000 - D.idleAt, on = D.lines.map(() => false)
        for (const w of document.querySelectorAll('.h .w')) { const m = w.querySelector('.hv').style.maskImage
          if (m) { const n = D.lines.findIndex(L => Math.abs(L.top - w.offsetTop) < L.h / 2); if (n >= 0) on[n] = true } }
        rec.push([t, ...on]); if (t < 8.2) requestAnimationFrame(tick) }
      requestAnimationFrame(tick) })()`)
    await at(page, wait, 8.3)
    const tl = await page.js('window.__tl')
    const passes = [1, 2].map(n => { const out = []; let s = null
      for (let i = 0; i < tl.length; i++) { const on = tl[i][n]; if (on && s === null) s = tl[i][0]; if (!on && s !== null) { out.push([s, tl[i][0]]); s = null } }
      if (s !== null) out.push([s, null]); return out })
    const p1 = passes[0], p2 = passes[1]
    const ok = p1.length >= 2 && p2.length >= 1 && Math.abs(p1[0][0]) < .05 && Math.abs(p1[1][0] - 7) < .05 && Math.abs(p2[0][0] - .49) < .05
      && Math.abs(p1[0][1] - p1[0][0] - 2.94) < .06 && Math.abs(p2[0][1] - p2[0][0] - 2.94) < .06
    add('line 1 crosses in 2.94 s, line 2 follows 0.49 s later, the next pass comes 7 s after the first', ok,
      passes.map((ps, n) => `line ${n + 1}: ` + ps.map(p => `${p[0].toFixed(2)} to ${p[1] === null ? '…' : p[1].toFixed(2)} s`).join(', ')).join('; '))
  }

  // 4. Wind: sample every letter's turn for one sway period (4.83 s) once it has eased in.
  await load(page, base + '?idle=wind')
  await at(page, wait, 1.7)
  await page.js(`(() => { const D = window.__demo, L = [...document.querySelectorAll('.h .lc > span')], rec = window.__wind = []
    const t0 = performance.now()
    const tick = () => { const t = (performance.now() - D.ready) / 1000 - D.idleAt
      rec.push([t, ...L.map(l => { const s = getComputedStyle(l).transform; if (s === 'none') return [0, 0]
        const m = new DOMMatrix(s), a = Math.atan2(m.b, m.a), sk = Math.atan((m.c + Math.sin(a)) / Math.cos(a))
        return [a * 180 / Math.PI, sk * 180 / Math.PI] })])
      if (performance.now() - t0 < 4834) requestAnimationFrame(tick) }
    requestAnimationFrame(tick) })()`)
  await wait(5000)
  const wv = await page.js('window.__wind')
  const n = wv[0].length - 1
  const turns = Array.from({ length: n }, (_, i) => wv.map(s => s[1 + i][0]))
  const most = Math.max(...turns.flat().map(Math.abs))
  const lean = Math.max(...wv.flatMap(s => s.slice(1).map(([a, k]) => Math.abs(k + a / 2))))
  add('each letter turns at most 2° and leans with its turn', most <= 2.02 && most > .6 && lean < .05, `largest turn ${most.toFixed(2)}°, skew off -turn/2 by at most ${lean.toFixed(3)}°`)
  const w = 1.3, ph = turns.map(a => { let S = 0, C = 0; a.forEach((v, j) => { S += v * Math.sin(w * wv[j][0]); C += v * Math.cos(w * wv[j][0]) }); return Math.atan2(-C, S) })
  const steps = ph.slice(1).map((p, i) => { let d = p - ph[i]; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d })
  const mean = steps.reduce((a, b) => a + b, 0) / steps.length
  add('each letter is 0.45 rad behind the one on its left (the sway runs along the word)', steps.every(d => d > .35 && d < .55) && Math.abs(mean - .45) < .03,
    `${n} letters, steps ${steps.map(d => d.toFixed(2)).join(' ')} rad`)
  const tideOff = await page.js(`[...document.querySelectorAll('.h .hv')].every(e => !e.style.maskImage)`)
  add('Idle: Wind leaves the capitals alone', tideOff)

  // 5. The other controls.
  await page.js(`document.querySelector('input[value=tide]').click()`)
  await wait(2400)
  const tideOnly = await page.js(`({ masks: [...document.querySelectorAll('.h .hv')].some(e => !!e.style.maskImage), still: [...document.querySelectorAll('.h .lc > span')].every(l => getComputedStyle(l).transform === 'none') })`)
  add('Idle: Tide runs the band and holds the accent still', tideOnly.masks && tideOnly.still, JSON.stringify(tideOnly))
  await page.js(`document.querySelector('input[value=still]').click()`)
  await wait(1800)
  const still = await page.js(`[...document.querySelectorAll('.h .hv')].every(e => !e.style.maskImage) && [...document.querySelectorAll('.h .lc > span')].every(l => getComputedStyle(l).transform === 'none')`)
  add('Idle: Still is the headline before', still)
  await page.js(`document.querySelector('input[value=both]').click(); document.getElementById('xray').click()`)
  await wait(1500)
  const xr = await page.js(`document.getElementById('xray').getAttribute('aria-pressed') === 'true' && [...document.querySelectorAll('.xr-band')].some(b => getComputedStyle(b).display === 'block')
    && getComputedStyle(document.querySelector('.h .lt > span')).outlineStyle === 'dashed'`)
  add('X-ray shows the band on each line and outlines the light letters', xr)
  await page.js(`document.getElementById('replay').click()`)
  await wait(100)
  const rp = await page.js(`window.__demo.state.t < 0`)
  add('Replay starts the idle again (it eases back in)', rp)
  return r
}

export async function reduced({ page, wait }) {
  const snap = `[...document.querySelectorAll('.h *')].map(e => getComputedStyle(e).transform + '|' + (getComputedStyle(e).maskImage || '')).join(';')`
  const a = await page.js(snap)
  await wait(1200)
  const b = await page.js(snap)
  const s = await page.js(`({ masks: [...document.querySelectorAll('.h *')].every(e => { const m = getComputedStyle(e).maskImage; return !m || m === 'none' }),
    turns: [...document.querySelectorAll('.h *')].every(e => getComputedStyle(e).transform === 'none') })`)
  return [
    { name: 'no band on the capitals', ok: s.masks },
    { name: 'no letter turned', ok: s.turns },
    { name: 'nothing changes over 1.2 s', ok: a === b },
  ]
}
