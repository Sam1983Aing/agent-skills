#!/usr/bin/env node
// Shoot a skill's demo: the gallery preview, or a clip.
//   node scripts/shoot.mjs <skill> --at 2.85                     demo/preview.jpg, 1280 x 720, at 2.85 s
//   node scripts/shoot.mjs <skill> --clip out.mp4 --seconds 5.5  a 1440 x 900 clip of the first 5.5 s
//   options: --query "?xray=1"  --phone (390 x 844 at 2x)  --size 1440x900  --fps 30  --rate 0.2
//            --html path/to/page.html   shoot any page instead of the skill's demo (for transfer tests)
// "--at" counts from the moment the demo starts its animation. A demo marks that moment by setting
// window.__frozen (or any window.__demo) with a `ready` time from performance.now(); without one, from page load.
// Clips are shot slowed down (Animation.setPlaybackRate) and stitched at full speed, so every frame lands on time
// even though a screenshot takes longer than a frame. Only CSS animations, transitions and Web Animations slow
// down: a demo driven by requestAnimationFrame or timers needs its own clock for this.
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { pathToFileURL } from 'node:url'
import { openChrome, wait } from './cdp.mjs'

const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : (args[i + 1] ?? true) }
const dir = resolve(args[0] || '.')
const phone = args.includes('--phone')
const [W, H] = String(opt('size', phone ? '390x844' : opt('clip') ? '1440x900' : '1280x720')).split('x').map(Number)
const url = pathToFileURL(opt('html') ? resolve(String(opt('html'))) : join(dir, 'demo', 'index.html')).href + (opt('query', '') || '')
const started = '(window.__demo || window.__frozen) ? (window.__demo || window.__frozen).ready : null'
// A 3D demo may set its hook only after an await (the watch takes seconds to build), so wait for it, and count from
// page load only when no hook shows up at all.
async function waitStart() {
  try { await page.until(`(${started}) != null`, 'demo start', 30000) }
  catch { await page.js('window.__demo = window.__demo || { ready: 0 }') }
}

const page = await openChrome({ timeout: 600000 })
try {
  await page.viewport(W, H, phone)
  const clip = opt('clip')
  if (!clip) {
    await page.goto(url)
    await waitStart()
    const at = Number(opt('at', 3))
    const now = await page.js(`(performance.now() - (${started})) / 1000`)
    if (at > now) await wait((at - now) * 1000)
    const file = resolve(String(opt('out', join(dir, 'demo', 'preview.jpg'))))
    writeFileSync(file, await page.shot({ quality: 88 }))
    console.log('wrote ' + file)
  } else {
    const fps = Number(opt('fps', 30)), seconds = Number(opt('seconds', 5)), rate = Number(opt('rate', .2))
    await page.send('Animation.enable')
    await page.send('Animation.setPlaybackRate', { playbackRate: rate })
    await page.goto(url)
    await waitStart()
    const t0 = Date.now(), frames = []
    for (;;) {
      const t = (Date.now() - t0) / 1000 * rate
      frames.push({ t, img: await page.shot({ quality: 92 }) })
      if (t > seconds) break
    }
    page.close()
    const tmp = mkdtempSync(join(tmpdir(), 'skills-clip-'))
    let n = 0
    for (let k = 0; k * (1 / fps) <= seconds; k++) {
      const want = k / fps
      const best = frames.reduce((a, b) => Math.abs(b.t - want) < Math.abs(a.t - want) ? b : a)
      writeFileSync(join(tmp, String(n++).padStart(5, '0') + '.jpg'), best.img)
    }
    const file = resolve(String(clip))
    mkdirSync(resolve(file, '..'), { recursive: true })
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(tmp, '%05d.jpg'),
      '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', file])
    rmSync(tmp, { recursive: true, force: true })
    console.log(`wrote ${file}: ${n} frames from ${frames.length} shots (${(frames.length / seconds).toFixed(0)} shots per second of page time)`)
  }
} finally {
  page.close()
}
