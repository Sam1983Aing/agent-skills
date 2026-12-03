// Frozen Letters: the mechanism, measured on the page (run by scripts/check-demo.mjs).
// 1. The letters start scattered and have all set by 2.2 s.
// 2. The light band sits at the same point of the line for every letter of that line while it moves (the whole trick).
// 3. Line pass: inside a paragraph line, letters further left are further in (rank correlation of x and opacity is
//    strongly negative), and the first line is ahead of the second. Scattered (the first try) shows no such order.
// 4. The controls do what they say.

const elapsed = 'performance.now() - window.__frozen.ready'
async function load(page, url, wait) {
  await page.goto(url)
  await page.until('!!window.__frozen', 'demo started')
}
async function at(page, wait, seconds) {
  const now = await page.js(elapsed) / 1000
  if (seconds > now) await wait((seconds - now) * 1000)
}

// Rank correlation of x against opacity for the letters of one paragraph line (n), plus each line's mean opacity.
const ORDER = p => `(() => {
  const el = document.querySelector(${JSON.stringify(p)})
  const lines = []; let top = -Infinity
  for (const w of el.querySelectorAll('.dw')) {
    if (w.offsetTop > top + w.offsetHeight / 2) { lines.push([]); top = w.offsetTop }
    for (const c of w.querySelectorAll('.dc')) lines[lines.length - 1].push({ x: c.getBoundingClientRect().left, o: +getComputedStyle(c).opacity })
  }
  const rank = a => { const s = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]), r = Array(a.length)
    for (let i = 0; i < s.length;) { let j = i; while (j + 1 < s.length && s[j + 1][0] === s[i][0]) j++
      for (let k = i; k <= j; k++) r[s[k][1]] = (i + j) / 2; i = j + 1 } return r }
  const corr = (a, b) => { const n = a.length, ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n
    let sab = 0, sa = 0, sb = 0; for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2 }
    return sa && sb ? sab / Math.sqrt(sa * sb) : 0 }
  const l = lines[0]
  return { rho: corr(rank(l.map(c => c.x)), rank(l.map(c => c.o))), means: lines.map(l => l.reduce((s, c) => s + c.o, 0) / l.length) }
})()`

export async function check({ page, url, label, wait }) {
  const r = []
  const add = (name, ok, detail) => r.push({ name, ok, detail })

  // 1. Scatter, then set.
  await load(page, url, wait)
  const early = await page.js(`[...document.querySelectorAll('.h .ch')].filter(c => +getComputedStyle(c).opacity < .5).length / document.querySelectorAll('.h .ch').length`)
  add('headline letters start scattered', early > .8, `${Math.round(early * 100)}% hidden at the start`)
  const rest = await page.js(`['.eyebrow', '.cta'].map(s => +getComputedStyle(document.querySelector(s)).opacity)`)
  add('the eyebrow and the button start hidden (no fade-out first)', rest.every(o => o < .15), `opacity ${rest.map(o => o.toFixed(2)).join(' / ')}`)
  await at(page, wait, 2.25)
  const set = await page.js(`[...document.querySelectorAll('.h .ch')].every(c => { const s = getComputedStyle(c); return +s.opacity > .99 && s.transform === 'none' })`)
  add('headline letters have all set by 2.25 s', set)

  // 2. One band per line: band centre = letter offset in the line - 0.3em + mask x + mask width / 2.
  await at(page, wait, 2.85)
  const band = await page.js(`(() => {
    const per = {}
    for (const c of document.querySelectorAll('.h .ch')) {
      const s = getComputedStyle(c, '::after'), fs = parseFloat(getComputedStyle(c).fontSize)
      const x = parseFloat(s.maskPosition || s.webkitMaskPosition), w = parseFloat(s.maskSize || s.webkitMaskSize)
      const bx = parseFloat(c.style.getPropertyValue('--bx')), lw = parseFloat(c.style.getPropertyValue('--lw')), n = c.style.getPropertyValue('--ln')
      ;(per[n] ||= { lw, xs: [] }).xs.push(bx - .3 * fs + x + w / 2)
    }
    return Object.entries(per).map(([n, { lw, xs }]) => ({ n, lw, min: Math.min(...xs), max: Math.max(...xs), count: xs.length }))
  })()`)
  const aligned = band.length > 0 && band.every(b => b.max - b.min < 1.5)
  add('the light band is one band across every letter of a line', aligned,
    band.map(b => `line ${b.n}: ${b.count} letters within ${(b.max - b.min).toFixed(2)}px, band at ${b.min.toFixed(0)} of ${b.lw}px`).join('; '))
  const first = band.find(b => b.n === '0')
  add('the band is crossing the first line at 2.85 s (the second follows 0.34 s later)', !!first && first.min > 0 && first.min < first.lw)

  // 3. Line pass against scattered, in slow motion so the sample is easy to hit (k = 4: the lede starts at 3.0 s).
  const base = url.split('?')[0]
  await load(page, base + '?slow=1', wait)
  await at(page, wait, 3.9)
  const line = await page.js(ORDER('.lede'))
  add('line pass: each line comes in from left to right', line.rho < -.7, `rank correlation x vs opacity ${line.rho.toFixed(2)}`)
  add('line pass: line by line (first line ahead of the second)', line.means[0] > line.means[1] + .05, `mean opacity per line ${line.means.map(m => m.toFixed(2)).join(' / ')}`)
  await load(page, base + '?slow=1&mode=scatter', wait)
  await at(page, wait, 4.4)
  const scat = await page.js(ORDER('.lede'))
  add('scattered (the first try) has no left-to-right order', Math.abs(scat.rho) < .4, `rank correlation ${scat.rho.toFixed(2)}`)

  // 4. Controls.
  await load(page, base, wait)
  await page.js(`document.getElementById('xray').click()`)
  const x = await page.js(`document.getElementById('xray').getAttribute('aria-pressed') === 'true'
    && ['.h .ch', '.dust .dw'].every(s => getComputedStyle(document.querySelector(s)).outlineStyle === 'solid')`)
  add('X-ray outlines the headline letters and the paragraph words', x)
  await page.js(`document.getElementById('replay').click()`)
  const out = await page.js(`!document.querySelector('.hero').classList.contains('is-in')`)
  await wait(1100)
  const back = await page.js(`document.querySelector('.hero').classList.contains('is-in')`)
  add('Replay drifts the letters apart and sets them again', out && back)
  return r
}

export async function reduced({ page }) {
  const s = await page.js(`({
    letters: [...document.querySelectorAll('.h .ch')].every(c => +getComputedStyle(c).opacity === 1 && getComputedStyle(c).transform === 'none'),
    dust: [...document.querySelectorAll('.dc')].every(c => +getComputedStyle(c).opacity === 1),
    light: [...document.querySelectorAll('.h .ch')].every(c => getComputedStyle(c, '::after').display === 'none'),
  })`)
  return [
    { name: 'headline in place at once', ok: s.letters },
    { name: 'paragraphs in place at once', ok: s.dust },
    { name: 'no light sweep', ok: s.light },
  ]
}
