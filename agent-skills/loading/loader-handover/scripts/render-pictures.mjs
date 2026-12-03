#!/usr/bin/env node
// Renders the loader's pictures from the demo's own 3D watch, at the exact framing the page opens on and at the time
// the hands come to rest (10:08:37), on transparent backgrounds. Chronos did the same with tools/v2-loader-sprites.mjs.
//   node agent-skills/loading/loader-handover/scripts/render-pictures.mjs      (from the repo root)
//   then: node scripts/bundle-demo.mjs agent-skills/loading/loader-handover
// Writes demo/src/pictures.js: the face without its hands and without the turning wheels (1200 px), each wheel alone
// cropped to itself with its pivot (the rest of the watch drawing depth only, so the bridges still hide it where they
// cover it), and each hand alone (1600 px, they are shown at full brightness). WebP from Chrome itself, inlined as
// data URLs so the demo stays one file. The face is only ever shown at 22% brightness, so it takes a low quality.
// Re-run it whenever the watch changes its dial, hands or wheels, or the opening framing changes.
// Headless Chrome only through the repo's scripts/cdp.mjs, which closes it on every way out.
import { writeFileSync } from 'node:fs'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { dirname, join, resolve } from 'node:path'
import { openChrome, wait } from '../../../../scripts/cdp.mjs'

const skill = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const url = pathToFileURL(join(skill, 'demo', 'index.html')).href + '?pictures'
const SIDE = 800   // CSS pixels of the square window (over 760, so the stage does not treat it as a phone)
const GEARS = ['Barrel', 'Centre wheel', 'Third wheel', 'Fourth wheel', 'Escape wheel']
const PASSES = [
  { dsf: 1.5, quality: 58, names: ['face', ...GEARS] },   // 1200 px: the face and the wheels, seen at 22%
  { dsf: 2, quality: 86, names: ['hour', 'minute'] },     // 1600 px: the hands, seen at full brightness
]

const page = await openChrome({ timeout: 300000 })
const out = { side: SIDE, gears: [] }
let bytes = 0
try {
  for (const pass of PASSES) {
    await page.send('Emulation.setDeviceMetricsOverride', { width: SIDE, height: SIDE, deviceScaleFactor: pass.dsf, mobile: false, screenWidth: SIDE, screenHeight: SIDE })
    await page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } })
    await page.goto(url)
    await page.until('!!window.__pictures', 'watch built', 60000)
    for (const name of pass.names) {
      const box = await page.js(`__pictures.pose(${JSON.stringify(name)})`)
      await page.js('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))')
      await wait(250)
      let clip
      if (box) {
        const x = Math.max(0, Math.floor(box.cx - box.R)), y = Math.max(0, Math.floor(box.cy - box.R))
        const w = Math.min(SIDE, Math.ceil(box.cx + box.R)) - x, h = Math.min(SIDE, Math.ceil(box.cy + box.R)) - y
        if (w < 8 || h < 8) { console.log('skip', name, 'off frame'); continue }
        clip = { x, y, width: w, height: h, scale: 1 }
        out.gears.push({ name, x: x / SIDE, y: y / SIDE, w: w / SIDE, h: h / SIDE, ox: (box.cx - x) / w, oy: (box.cy - y) / h })
      }
      const data = (await page.send('Page.captureScreenshot', { format: 'webp', quality: pass.quality, ...(clip ? { clip } : {}) })).data
      bytes += data.length
      const src = 'data:image/webp;base64,' + data
      if (box) out.gears[out.gears.length - 1].src = src
      else out[name] = src
      console.log(`${name}: ${(data.length * .75 / 1024).toFixed(0)} KB${clip ? ` (${clip.width} x ${clip.height} CSS px)` : ''}`)
    }
  }
  if (page.errors.length) throw Error([...new Set(page.errors)].join('\n'))
} finally {
  page.close()
}
const file = join(skill, 'demo', 'src', 'pictures.js')
writeFileSync(file, `// The loader's pictures, rendered by scripts/render-pictures.mjs from this demo's own stage: the opening framing,\n` +
  `// the hands at rest on 10:08:37, transparent backgrounds. The face and wheels at 1200 px, the hands at 1600 px.\n` +
  `// Wheel boxes and pivots are shares of the square picture. Generated, do not edit by hand.\n` +
  `export const PICTURES = ${JSON.stringify(out, null, 1)};\n`)
console.log(`wrote demo/src/pictures.js (${(bytes / 1024).toFixed(0)} KB of base64). Now: node scripts/bundle-demo.mjs agent-skills/loading/loader-handover`)
