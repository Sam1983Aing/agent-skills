#!/usr/bin/env node
// Drive a skill's demo in headless Chrome and check it, instead of trusting a screenshot.
//   node scripts/check-demo.mjs agent-skills/web-design/frozen-letters
//   OUT=teach/shots/check node scripts/check-demo.mjs <skill>     also saves a still per size
// Generic checks at desktop (1440 x 900) and phone (390 x 844): one h1, a title, no sideways scroll, a clean console,
// a reduced-motion load, and a visible focus ring on every control reached with Tab. Then, if the demo has a
// check.mjs, its own checks (the mechanism itself, measured on the page).
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { openChrome, wait } from './cdp.mjs'

const dir = resolve(process.argv[2] || '.')
const demo = join(dir, 'demo', 'index.html')
if (!existsSync(demo)) { console.error('No demo/index.html in ' + dir); process.exit(1) }
const url = pathToFileURL(demo).href
const out = process.env.OUT ? resolve(process.env.OUT) : null
if (out) mkdirSync(out, { recursive: true })
const own = existsSync(join(dir, 'demo', 'check.mjs')) ? await import(pathToFileURL(join(dir, 'demo', 'check.mjs')).href) : null

let failed = 0
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '   ' + detail : ''}`) }
const page = await openChrome()
try {
  for (const [label, w, h, mobile] of [['desktop', 1440, 900, false], ['phone', 390, 844, true]]) {
    page.errors.length = 0
    await page.viewport(w, h, mobile)
    await page.reducedMotion(false)
    await page.goto(url)
    await wait(4000)
    const g = await page.js(`({ h1: document.querySelectorAll('h1').length, title: document.title.trim(),
      overflow: document.documentElement.scrollWidth - innerWidth })`)
    check(`${label}: one h1`, g.h1 === 1, `found ${g.h1}`)
    check(`${label}: has a title`, !!g.title, g.title)
    check(`${label}: no sideways scroll`, g.overflow <= 0, `${g.overflow}px`)
    if (out) writeFileSync(join(out, `${label}.jpg`), await page.shot())

    // Keyboard: Tab through every control and check each shows a focus ring.
    const seen = []
    for (let i = 0; i < 12; i++) {
      await page.send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
      await page.send('Input.dispatchKeyEvent', { type: 'keyUp', key: 'Tab', code: 'Tab', windowsVirtualKeyCode: 9 })
      const f = await page.js(`(() => { const a = document.activeElement; if (!a || a === document.body) return null
        const ring = el => { const s = getComputedStyle(el); return s.outlineStyle !== 'none' && parseFloat(s.outlineWidth) > 0 }
        return { name: (a.id || a.value || a.textContent.trim()).slice(0, 20), ring: ring(a) || (a.nextElementSibling ? ring(a.nextElementSibling) : false) } })()`)
      if (!f || seen.some(s => s.name === f.name)) break
      seen.push(f)
    }
    check(`${label}: every control reached with Tab shows a focus ring`, seen.length > 0 && seen.every(s => s.ring), seen.map(s => s.name + (s.ring ? '' : ' (no ring)')).join(', '))

    if (own) for (const r of await own.check({ page, url, label, wait })) check(`${label}: ${r.name}`, r.ok, r.detail)
    check(`${label}: clean console`, page.errors.length === 0, page.errors.join(' | '))
  }

  // Reduced motion: a composed still, everything in place at once.
  page.errors.length = 0
  await page.viewport(1440, 900)
  await page.reducedMotion(true)
  await page.goto(url)
  await wait(1500)
  if (out) writeFileSync(join(out, 'reduced-motion.jpg'), await page.shot())
  if (own?.reduced) for (const r of await own.reduced({ page, url, wait })) check(`reduced motion: ${r.name}`, r.ok, r.detail)
  check('reduced motion: clean console', page.errors.length === 0, page.errors.join(' | '))
} finally {
  page.close()
}
console.log(failed ? `\n${failed} check(s) failed` : '\nAll checks passed')
process.exit(failed ? 1 : 0)
