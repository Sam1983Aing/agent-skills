#!/usr/bin/env node
// Film a page from the compositor, so what happens inside a long task is on the recording.
//   node agent-skills/loading/honest-loader/scripts/film.mjs --clip out.mp4 --seconds 12 [--query "?xray=1"] [--size 1440x900]
//   node agent-skills/loading/honest-loader/scripts/film.mjs --still demo/preview.jpg --at 1.5 --size 1280x720 --query "?xray=1"
//   options: --html page.html (any page instead of this skill's demo)  --phone (390 x 844 at 2x)
//            --actions '[{"at": 6, "js": "scrollTo({ top: 900, behavior: \"smooth\" })"}]'   (seconds from the start)
// Why not scripts/shoot.mjs: Page.captureScreenshot waits for the page's main thread, so every shot asked for during a
// build step lands after it, and a clip shows the boot screen frozen exactly where its point is that it keeps moving.
// Page.startScreencast sends the compositor's frames as they are drawn, in real time, blocked main thread or not. They
// arrive only when something changes, so each one is held until the next. No slow motion is needed, or possible: the
// blocking work runs in real time. Chrome comes from scripts/cdp.mjs (closed on every way out). This file attaches a
// second DevTools client to that tab for the frames, because cdp.mjs doesn't pass events on.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { openChrome, wait } from '../../../../scripts/cdp.mjs'

const here = dirname(fileURLToPath(import.meta.url))
const args = process.argv.slice(2)
const opt = (name, fallback) => { const i = args.indexOf('--' + name); return i < 0 ? fallback : (args[i + 1] ?? true) }
const phone = args.includes('--phone')
const [W, H] = String(opt('size', phone ? '390x844' : '1440x900')).split('x').map(Number), dsf = phone ? 2 : 1
const page0 = opt('html') ? resolve(String(opt('html'))) : join(here, '..', 'demo', 'index.html')
const url = pathToFileURL(page0).href + (opt('query', '') || '')
const seconds = Number(opt('seconds', opt('still') ? Number(opt('at', 1.5)) + .5 : 10)), fps = Number(opt('fps', 30))
const actions = JSON.parse(String(opt('actions', '[]')))

async function attach(prefix) {
  for (const d of readdirSync(tmpdir()).filter(d => d.startsWith('skills-shoot-'))) {
    let port
    try { port = readFileSync(join(tmpdir(), d, 'DevToolsActivePort'), 'utf8').split('\n')[0] } catch { continue }
    try {
      const t = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find(t => t.type === 'page' && t.url.startsWith(prefix))
      if (!t) continue
      const ws = new WebSocket(t.webSocketDebuggerUrl)
      await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no })
      let id = 9e5
      const frames = [], send = (method, params = {}) => ws.send(JSON.stringify({ id: ++id, method, params }))
      ws.onmessage = e => { const m = JSON.parse(e.data); if (m.method === 'Page.screencastFrame') { frames.push({ ts: m.params.metadata.timestamp * 1000, data: m.params.data }); send('Page.screencastFrameAck', { sessionId: m.params.sessionId }) } }
      return { frames, send, close: () => { try { ws.close() } catch {} } }
    } catch {}
  }
  throw Error('could not attach to the Chrome that scripts/cdp.mjs started')
}

const page = await openChrome({ timeout: 300000 })
let frames, origin, ready
try {
  await page.viewport(W, H, phone)
  const marker = 'about:blank#film-' + process.pid
  await page.goto(marker)
  const cast = await attach(marker)
  cast.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * dsf, maxHeight: H * dsf, everyNthFrame: 1 })
  await wait(200)
  const t0 = Date.now()
  page.send('Page.navigate', { url })
  for (const a of actions.sort((p, q) => p.at - q.at)) { const left = t0 + a.at * 1000 - Date.now(); if (left > 0) await wait(left); page.js(a.js).catch(() => {}) }
  const left = t0 + seconds * 1000 + 300 - Date.now(); if (left > 0) await wait(left)
  cast.send('Page.stopScreencast'); await wait(150)
  ;({ origin, ready } = await page.js(`({ origin: performance.timeOrigin, ready: (window.__demo || {}).ready || 0 })`))
  frames = cast.frames.filter(f => f.ts >= origin).map(f => ({ t: (f.ts - origin - ready) / 1000, data: f.data }))
  cast.close()
} finally {
  page.close()
}
if (!frames.length) { console.error('no frames'); process.exit(1) }
const at = t => frames.reduce((best, f) => (f.t <= t && f.t > best.t ? f : best), frames[0])   // the frame on screen at t

if (opt('still')) {
  const file = resolve(String(opt('still')))
  writeFileSync(file, Buffer.from(at(Number(opt('at', 1.5))).data, 'base64'))
  console.log(`wrote ${file} (${frames.length} frames filmed)`)
} else {
  const tmp = mkdtempSync(join(tmpdir(), 'film-'))
  let n = 0
  for (let k = 0; k / fps <= seconds; k++) writeFileSync(join(tmp, String(n++).padStart(5, '0') + '.jpg'), Buffer.from(at(k / fps).data, 'base64'))
  const file = resolve(String(opt('clip', 'film.mp4')))
  mkdirSync(dirname(file), { recursive: true })
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', join(tmp, '%05d.jpg'),
    '-vf', 'scale=trunc(iw/2)*2:trunc(ih/2)*2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-crf', '18', '-movflags', '+faststart', file])
  rmSync(tmp, { recursive: true, force: true })
  console.log(`wrote ${file}: ${n} frames at ${fps} fps from ${frames.length} compositor frames`)
}
